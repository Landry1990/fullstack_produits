"""
Rapports financiers, comptables et analyse de TVA — RapportFinanceMixin.
"""
import csv
import json
import logging
from datetime import datetime, time, timedelta
from decimal import ROUND_HALF_UP, Decimal

import openpyxl
from django.db.models import Count, Exists, F, OuterRef, Prefetch, Q, Sum
from django.db.models.functions import Coalesce
from django.http import HttpResponse
from django.utils import timezone
from openpyxl.styles import Font
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from api.audit_helpers import log_audit
from api.models import (
    AuditLog,
    Caisse,
    Facture,
    FactureProduit,
    FactureProduitAllocation,
    MouvementCaisse,
    Produit,
    StockLot,
)
from api.utils.excel import apply_table_borders, style_table_header
from api.utils.validation import parse_id, parse_int
from api.utils_doclang import T, format_doc_date, get_document_language, payment_mode_label
from api.views.rapports.pdf_builders import build_rapport_pdf
from api.views.rapports.tz_utils import parse_api_datetime

logger = logging.getLogger(__name__)

# ── Helpers privés ────────────────────────────────────────────────────────────

def _write_pharma_header(ws, PharmacySettings, title: str, lang: str | None = None) -> None:
    """Écrit un en-tête pharmacie dans une feuille Excel."""
    from django.utils import timezone as tz

    from api.utils_doclang import format_doc_date
    if not lang:
        lang = get_document_language()
    try:
        pharmacy = PharmacySettings.objects.get(pk=1)
        from api.utils.currency import get_pharmacy_name
        pharma_name    = get_pharmacy_name()
        pharma_address = (
            f"{pharmacy.address} - {pharmacy.city}".strip(" -")
            if (pharmacy.address or pharmacy.city) else ""
        )
        pharma_phone = T(lang, 'doc_tel', v=pharmacy.phone) if pharmacy.phone else ""
    except Exception:
        from api.utils.currency import get_pharmacy_name
        pharma_name = get_pharmacy_name()
        pharma_address, pharma_phone = "", ""

    now_time = tz.now()
    if tz.is_aware(now_time):
        now_time = tz.localtime(now_time)
    now_str = format_doc_date(now_time, lang, with_time=True)
    for line in [pharma_name, pharma_address, pharma_phone, T(lang, 'doc_edited', d=now_str), "", title]:
        ws.append([line])
    ws.append([])


def _apply_auto_width(ws, min_row=8) -> None:
    """Ajuste la largeur des colonnes en ignorant les cellules fusionnées et l'en-tête."""
    from api.utils.excel import fit_excel_columns

    fit_excel_columns(ws, min_row=min_row)


def _parse_day_range(request):
    """
    Retourne (date_debut, date_fin_exclusive) depuis les query params
    date_debut / date_fin (format YYYY-MM-DD).
    Lève ValueError si les params sont absents ou mal formés.
    """
    db_s = request.query_params.get('date_debut')
    df_s = request.query_params.get('date_fin')
    if not db_s or not df_s:
        raise ValueError('date_debut et date_fin requis')
    date_debut = timezone.make_aware(
        datetime.combine(datetime.strptime(db_s, '%Y-%m-%d').date(), time.min)
    )
    date_fin_exclusive = timezone.make_aware(
        datetime.combine(
            datetime.strptime(df_s, '%Y-%m-%d').date() + timedelta(days=1),
            time.min,
        )
    )
    return db_s, df_s, date_debut, date_fin_exclusive


def _parse_day_range_inclusive(request):
    """
    Retourne (date_debut, date_fin inclusive à 23:59:59).
    Utilisé par rapport_remises et rapport_detail_marges.
    """
    db_s = request.query_params.get('date_debut')
    df_s = request.query_params.get('date_fin')
    if not db_s or not df_s:
        raise ValueError('date_debut et date_fin requis')
    date_debut = timezone.make_aware(datetime.combine(datetime.strptime(db_s, '%Y-%m-%d'), time.min))
    date_fin   = timezone.make_aware(datetime.combine(datetime.strptime(df_s, '%Y-%m-%d'), time.max))
    return db_s, df_s, date_debut, date_fin


def _group_results(rows: list, group_key: str) -> list:
    """
    Agrège une liste de dicts par la valeur de `group_key`.
    - Les colonnes numériques sont sommées.
    - Les colonnes textuelles (non-numériques) sont ignorées dans les lignes agrégées
      sauf `group_key` lui-même qui devient la clé de groupe.
    - Une colonne '_count' est ajoutée pour indiquer le nombre de lignes fusionnées.
    """
    from collections import defaultdict
    groups: dict = defaultdict(lambda: {'_count': 0})

    for row in rows:
        key_val = row.get(group_key, 'N/A')
        bucket  = groups[key_val]
        bucket['_count'] += 1
        bucket[group_key] = key_val
        for col, val in row.items():
            if col == group_key:
                continue
            try:
                num = float(val)
                bucket[col] = round(float(bucket.get(col, 0)) + num, 2)  # type: ignore[assignment]
            except (TypeError, ValueError):
                # colonne textuelle : on garde la valeur seulement si identique pour tout le groupe
                if col not in bucket:
                    bucket[col] = val
                elif bucket[col] != val:
                    bucket[col] = '—'  # type: ignore  # valeurs hétérogènes dans le groupe

    # Réordonner : group_key en premier, _count en dernier
    result = []
    for bucket in groups.values():
        ordered = {group_key: bucket[group_key]}
        for k, v in bucket.items():
            if k not in (group_key, '_count'):
                ordered[k] = v
        ordered['_count'] = bucket['_count']
        result.append(ordered)
    return result


# ── Mixin ─────────────────────────────────────────────────────────────────────

class RapportFinanceMixin:
    """Rapports financiers, comptables et analyse de TVA."""

    # ── Rapports JSON ─────────────────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def rapport_mensuel(self, request):
        mois = request.query_params.get('mois')
        if not mois:
            return Response({'detail': 'Mois requis'}, status=400)
        try:
            date_debut = timezone.make_aware(datetime.strptime(f"{mois}-01", '%Y-%m-%d'))
            date_fin   = (date_debut + timedelta(days=32)).replace(day=1)
        except ValueError:
            return Response({'detail': 'Format mois invalide (YYYY-MM)'}, status=400)
        return Response(self._get_rapport_data(date_debut, date_fin, mois))

    @action(detail=False, methods=['get'])
    def rapport_par_dates(self, request):
        """Rapport complet sur une tranche de dates arbitraire."""
        try:
            db_s, df_s, date_debut, date_fin_exclusive = _parse_day_range(request)
        except ValueError as e:
            return Response({'detail': str(e)}, status=400)
        data = self._get_rapport_data(date_debut, date_fin_exclusive, f"{db_s} → {df_s}")
        data['date_debut'] = db_s
        data['date_fin']   = df_s
        return Response(data)

    # ── Rapports PDF ──────────────────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def rapport_mensuel_pdf(self, request):
        mois = request.query_params.get('mois')
        if not mois:
            return Response({'detail': 'Mois requis'}, status=400)
        try:
            date_debut = timezone.make_aware(datetime.strptime(f"{mois}-01", '%Y-%m-%d'))
            date_fin   = (date_debut + timedelta(days=32)).replace(day=1)
        except ValueError:
            return Response({'error': 'Format de mois invalide (AAAA-MM attendu)'}, status=400)
        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.EXPORT,
                model_name='Rapport',
                object_id=0,
                description=f"Export PDF rapport mensuel — {mois}",
                details={'params': request.query_params.dict(), 'type': 'rapport_mensuel_pdf'},
                request=request,
            )
        except Exception:
            logger.exception("Échec de l'audit rapport_mensuel_pdf")
        data       = self._get_rapport_data(date_debut, date_fin, mois)
        lang       = get_document_language()
        return build_rapport_pdf(
            data,
            T(lang, 'title_rapport_mensuel', mois=mois),
            f"rapport_{mois}.pdf",
            lang=lang,
        )

    @action(detail=False, methods=['get'])
    def rapport_par_dates_pdf(self, request):
        """PDF du rapport sur une tranche de dates arbitraire."""
        try:
            db_s, df_s, date_debut, date_fin_exclusive = _parse_day_range(request)
        except ValueError as e:
            return Response({'detail': str(e)}, status=400)
        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.EXPORT,
                model_name='Rapport',
                object_id=0,
                description=f"Export PDF rapport par dates — {db_s} → {df_s}",
                details={'params': request.query_params.dict(), 'type': 'rapport_par_dates_pdf'},
                request=request,
            )
        except Exception:
            logger.exception("Échec de l'audit rapport_par_dates_pdf")
        data = self._get_rapport_data(date_debut, date_fin_exclusive, f"{db_s} → {df_s}")
        lang = get_document_language()
        return build_rapport_pdf(
            data,
            T(lang, 'title_rapport_activite', debut=db_s, fin=df_s),
            f"rapport_{db_s}_{df_s}.pdf",
            lang=lang,
        )

    # ── Rapport général Excel ─────────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def rapport_general_excel(self, request):
        """
        Génère le rapport général du mois passé (ou du mois demandé) en Excel multi-feuilles.
        Param optionnel : ?mois=YYYY-MM  (défaut : mois précédent)
        """

        from django.utils import timezone as tz

        from api.views.rapports.excel_general import build_rapport_general_excel

        mois = request.query_params.get('mois')
        if mois:
            try:
                date_debut = tz.make_aware(datetime.strptime(f"{mois}-01", '%Y-%m-%d'))
            except ValueError:
                return Response({'detail': 'Format mois invalide (YYYY-MM)'}, status=400)
        else:
            today = tz.localtime(tz.now()).date()
            first_of_month = today.replace(day=1)
            last_month_end = first_of_month - timedelta(days=1)
            date_debut = tz.make_aware(
                datetime(last_month_end.year, last_month_end.month, 1)
            )
            mois = date_debut.strftime('%Y-%m')

        date_fin = (date_debut + timedelta(days=32)).replace(day=1)
        mois_label = date_debut.strftime('%B %Y').capitalize()

        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.EXPORT,
                model_name='Rapport',
                object_id=0,
                description=f"Export Excel rapport général — {mois}",
                details={'params': request.query_params.dict(), 'type': 'rapport_general_excel'},
                request=request,
            )
        except Exception:
            logger.exception("Échec de l'audit rapport_general_excel")

        return build_rapport_general_excel(date_debut, date_fin, mois_label)

    # ── CA multi-annuel ───────────────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def rapport_ca_multi_annuel(self, request):
        # Récupérer toutes les années avec des factures (en excluant les lots is_divers)
        annees = [
            d.year for d in Facture.objects
            .filter(status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
                    is_active=True)
            .exclude(produits__allocations__stock_lot__is_divers=True)
            .dates('date', 'year', order='DESC')
        ]
        if not annees:
            return Response([])

        m_keys  = ['january', 'february', 'march', 'april', 'may', 'june',
                   'july', 'august', 'september', 'october', 'november', 'december']
        results = [{'Mois': k, '_index': i + 1} for i, k in enumerate(m_keys)]
        totaux  = {'Mois': 'total_general', '_index': 13}

        # NOTE: une agrégation TruncMonth globale n'est pas triviale ici car le
        # calcul du CA par taux de TVA repose sur la répartition de la remise
        # globale par facture et sur l'exclusion des lignes is_divers via
        # _calculate_ca_par_tva. On conserve donc une itération par mois.
        for annee in sorted(annees):
            at_tva = at_exo = Decimal('0.00')
            for m_idx in range(1, 13):
                date_debut = timezone.make_aware(datetime(annee, m_idx, 1))
                date_fin   = (date_debut + timedelta(days=32)).replace(day=1)
                ca_tva = ca_exo = Decimal('0.00')
                # Exclure les factures avec des produits is_divers
                factures = self._get_factures_periode(date_debut, date_fin).filter(
                    is_active=True
                ).exclude(
                    produits__allocations__stock_lot__is_divers=True
                )
                for item in self._calculate_ca_par_tva(factures):
                    if item['taux'] > 0:
                        ca_tva += item['ca_ttc']
                    else:
                        ca_exo += item['ca_ttc']
                row = results[m_idx - 1]
                row[f"{annee}_ca_tva"]  = ca_tva
                row[f"{annee}_ca_exo"]  = ca_exo
                row[f"{annee}_total"]   = ca_tva + ca_exo
                at_tva += ca_tva
                at_exo += ca_exo
            totaux[f"{annee}_ca_tva"] = at_tva
            totaux[f"{annee}_ca_exo"] = at_exo
            totaux[f"{annee}_total"]  = at_tva + at_exo

        results.append(totaux)
        results.sort(key=lambda x: x['_index'])
        for r in results:
            del r['_index']
        return Response(results)

    # ── TVA sur vendus ────────────────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def rapport_tva_vendus(self, request):
        db_str = request.query_params.get('date_debut')
        df_str = request.query_params.get('date_fin')
        if not db_str or not df_str:
            return Response({'error': 'Dates requises'}, status=400)
        date_debut = parse_api_datetime(db_str)
        date_fin   = parse_api_datetime(df_str, end_of_day=True)
        if date_debut is None or date_fin is None:
            return Response({'error': 'Format de date invalide'}, status=400)

        # Filtrer les lignes de facture - exclure uniquement les lignes avec is_divers, pas les factures entières
        lignes = (
            FactureProduit.objects
            .filter(
                facture__date__range=(date_debut, date_fin),
                facture__status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
                facture__is_active=True,
                tva__gt=0,
            )
            .exclude(allocations__stock_lot__is_divers=True)
            .values('produit__name', 'produit__cip1', 'tva')
            .annotate(
                total_qty=Sum('quantity'),
                total_ttc=Sum(F('quantity') * (F('selling_price') - F('discount'))),
            )
            .order_by('produit__name')
        )
        data = []
        for ligne in lignes:
            tva = ligne['tva'] or 0
            ttc = ligne['total_ttc'] or 0
            mt_tva = (ttc * tva) / (100 + tva) if tva > 0 else 0
            data.append({
                'produit':     ligne['produit__name'],
                'cip':         ligne['produit__cip1'],
                'quantite':    ligne['total_qty'],
                'taux_tva':    f"{float(tva)} %",
                'total_ttc':   round(ttc, 0),
                'montant_tva': round(mt_tva, 0),
            })
        return Response(data)

    # ── Export comptable CSV ──────────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def export_comptable_csv(self, request):
        db_str = request.query_params.get('date_debut')
        df_str = request.query_params.get('date_fin')
        date_debut = parse_api_datetime(db_str)
        date_fin   = parse_api_datetime(df_str, end_of_day=True)
        if date_debut is None or date_fin is None:
            return Response({'error': 'Date invalide'}, status=status.HTTP_400_BAD_REQUEST)

        # Limite de période pour éviter les exports trop lourds
        nb_mois = (date_fin.year - date_debut.year) * 12 + (date_fin.month - date_debut.month)
        if nb_mois > 24:
            return Response({'error': 'Période trop longue (max 24 mois)'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.EXPORT,
                model_name='Rapport',
                object_id=0,
                description="Export comptable CSV",
                details={'params': request.query_params.dict(), 'type': 'export_comptable_csv'},
                request=request,
            )
        except Exception:
            logger.exception("Échec de l'audit export_comptable_csv")

        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="export_comptable.csv"'
        response.write('\ufeff'.encode('utf8'))

        lang = get_document_language()

        writer = csv.writer(response, delimiter=';')
        writer.writerow([T(lang, 'col_date'), T(lang, 'col_heure'), T(lang, 'col_num_facture'),
                         T(lang, 'col_client'), T(lang, 'col_statut'),
                         T(lang, 'col_total_ht'), T(lang, 'col_total_tva'), T(lang, 'col_total_ttc'),
                         T(lang, 'col_remise'), T(lang, 'col_mode_paiement'), T(lang, 'col_caissier')])

        # OPTIMISATION: Prefetch des paiements complétés pour éviter N+1
        factures = (
            Facture.objects
            .filter(date__range=(date_debut, date_fin),
                    status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
                    is_active=True)
            .select_related('client', 'created_by')
            .prefetch_related(
                Prefetch(
                    'paiements',
                    queryset=Caisse.objects.filter(statut='completee').only('mode_paiement'),
                    to_attr='completed_paiements'
                )
            )
            .iterator(chunk_size=100)  # Streaming pour grandes exportations
        )
        status_keys = {
            Facture.Status.BROUILLON: 'st_brouillon',
            Facture.Status.VALIDEE:   'st_validee',
            Facture.Status.PAYEE:     'st_payee',
            Facture.Status.ANNULEE:   'st_annulee',
        }
        for f in factures:
            # Utilise les paiements préchargés
            modes = ", ".join(
                payment_mode_label(m, lang)
                for m in {p.mode_paiement for p in f.completed_paiements}
            )
            status_key = status_keys.get(f.status)
            writer.writerow([
                format_doc_date(f.date, lang),
                f.date.strftime('%H:%M'),
                f.numero_facture or f.id,
                f.client.name if f.client else T(lang, 'client_passage'),
                T(lang, status_key) if status_key else f.get_status_display(),
                str(f.total_ht).replace('.', ','),
                str(f.total_tva).replace('.', ','),
                str(f.total_ttc).replace('.', ','),
                str(f.remise).replace('.', ','),
                modes,
                f.created_by.get_full_name() if f.created_by else T(lang, 'user_systeme'),
            ])
        return response

    # ── Remises par vendeur ───────────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def rapport_remises(self, request):
        try:
            _, _, date_debut, date_fin = _parse_day_range_inclusive(request)
        except ValueError as e:
            return Response({"error": str(e)}, status=400)

        # Récupérer toutes les factures de la période (sans exclure celles avec produits divers)
        factures = (
            Facture.objects
            .filter(status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
                    date__gte=date_debut, date__lte=date_fin,
                    is_active=True)
            .select_related('validated_by')
        )
        stats = (
            factures
            .values('validated_by__id', 'validated_by__username',
                    'validated_by__first_name', 'validated_by__last_name')
            .annotate(
                remise_globale  = Coalesce(Sum('remise'),          Decimal('0.00')),
                remise_fidelite = Coalesce(Sum('montant_fidelite'), Decimal('0.00')),
                ca_ttc          = Coalesce(Sum('total_ttc'),        Decimal('0.00')),
                nb_factures     = Count('id'),
            )
            .order_by('-remise_globale')
        )
        line_remises = {
            s['facture__validated_by__id']: s['remise_lignes']
            for s in (
                FactureProduit.objects
                .filter(facture__in=factures)
                .values('facture__validated_by__id')
                .annotate(remise_lignes=Coalesce(Sum(F('discount') * F('quantity')), Decimal('0.00')))
            )
        }
        res = []
        for s in stats:
            uid = s['validated_by__id']
            rl  = line_remises.get(uid, Decimal('0.00'))
            total = s['remise_globale'] + s['remise_fidelite'] + rl
            res.append({
                'user_id':          uid,
                'username':         s['validated_by__username'],
                'full_name':        f"{s['validated_by__first_name'] or ''} {s['validated_by__last_name'] or ''}".strip(),
                'nb_factures':      s['nb_factures'],
                'ca_ttc':           s['ca_ttc'],
                'remise_globale':   s['remise_globale'],
                'remise_lignes':    rl,
                'remise_fidelite':  s['remise_fidelite'],
                'total_remise':     total,
                'ratio_remise_pct': float(total / s['ca_ttc'] * 100) if s['ca_ttc'] > 0 else 0,
            })
        return Response(res)

    @action(detail=False, methods=['get'])
    def rapport_remises_details(self, request):
        """Liste détaillée des factures avec remises sur la période."""
        try:
            _, _, date_debut, date_fin = _parse_day_range_inclusive(request)
        except ValueError as e:
            return Response({"error": str(e)}, status=400)

        # Récupérer toutes les factures de la période (sans exclure celles avec produits divers)
        factures = (
            Facture.objects
            .filter(status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
                    date__gte=date_debut, date__lte=date_fin,
                    is_active=True)
            .select_related('client', 'validated_by', 'remise_validated_by', 'prix_validated_by')
            .prefetch_related('produits')
        )
        results = []
        for f in factures:
            remise_globale  = float(f.remise or 0)
            remise_fidelite = float(f.montant_fidelite or 0)
            remise_lignes   = sum(float(l.discount or 0) * l.quantity for l in f.produits.all())
            total_remise    = remise_globale + remise_fidelite + remise_lignes
            if total_remise <= 0:
                continue
            results.append({
                'numero_facture':  f.numero_facture or f'#{f.id}',
                'date':            f.date.strftime('%d/%m/%Y %H:%M'),
                'client':          f.client.name if f.client else 'Passage',
                'total_ttc':       float(f.total_ttc or 0),
                'remise_globale':  remise_globale,
                'remise_lignes':   round(remise_lignes, 2),
                'remise_fidelite': remise_fidelite,
                'total_remise':    round(total_remise, 2),
                'ratio_remise_pct': (
                    round(total_remise / float(f.total_ttc) * 100, 2)
                    if f.total_ttc and f.total_ttc > 0 else 0
                ),
                'vendeur': (
                    f.validated_by.get_full_name() or f.validated_by.username
                    if f.validated_by else 'N/A'
                ),
                'remise_validated_by': (
                    f.remise_validated_by.get_full_name() or f.remise_validated_by.username
                    if f.remise_validated_by else None
                ),
                'prix_validated_by': (
                    f.prix_validated_by.get_full_name() or f.prix_validated_by.username
                    if f.prix_validated_by else None
                ),
            })
        results.sort(key=lambda x: -x['total_remise'])
        return Response(results)

    @action(detail=False, methods=['get'])
    def rapport_remises_details_excel(self, request):
        from api.models import PharmacySettings
        inner = self.rapport_remises_details(request)
        if inner.status_code != status.HTTP_200_OK:
            return inner
        data = inner.data or []
        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.EXPORT,
                model_name='Rapport',
                object_id=0,
                description="Export Excel détails remises",
                details={'params': request.query_params.dict(), 'type': 'rapport_remises_details_excel'},
                request=request,
            )
        except Exception:
            logger.exception("Échec de l'audit rapport_remises_details_excel")
        wb = openpyxl.Workbook()
        ws = wb.active
        assert ws is not None
        ws.title = "Détails Remises"
        _write_pharma_header(ws, PharmacySettings, "Détail des Remises par Facture")
        ws.append(["Facture", "Date", "Client", "Total TTC", "Remise Globale",
                   "Remise Lignes", "Remise Fidélité", "Total Remise", "% / CA", "Vendeur"])
        style_table_header(ws, 8)
        for item in data:
            ws.append([
                item['numero_facture'], item['date'], item['client'],
                item['total_ttc'], item['remise_globale'], item['remise_lignes'],
                item['remise_fidelite'], item['total_remise'],
                f"{item['ratio_remise_pct']:.2f}%", item['vendeur'],
            ])
        apply_table_borders(ws, min_row=8)
        _apply_auto_width(ws)
        response = HttpResponse(
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        response['Content-Disposition'] = 'attachment; filename="Details_Remises.xlsx"'
        wb.save(response)
        return response

    @action(detail=False, methods=['get'])
    def rapport_remises_excel(self, request):
        from api.models import PharmacySettings
        inner = self.rapport_remises(request)
        if inner.status_code != status.HTTP_200_OK:
            return inner
        data = inner.data or []
        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.EXPORT,
                model_name='Rapport',
                object_id=0,
                description="Export Excel remises par utilisateur",
                details={'params': request.query_params.dict(), 'type': 'rapport_remises_excel'},
                request=request,
            )
        except Exception:
            logger.exception("Échec de l'audit rapport_remises_excel")
        wb = openpyxl.Workbook()
        ws = wb.active
        assert ws is not None
        ws.title = "Remises"
        _write_pharma_header(ws, PharmacySettings, "Rapport des Remises par Utilisateur")
        ws.append(["Utilisateur", "Nb Factures", "CA TTC", "Remise Globale",
                   "Remise Lignes", "Remise Fidélité", "Total Remise", "% / CA"])
        style_table_header(ws, 8)
        for item in data:
            ws.append([
                item['full_name'], item['nb_factures'], item['ca_ttc'],
                item['remise_globale'], item['remise_lignes'], item['remise_fidelite'],
                item['total_remise'], f"{item['ratio_remise_pct']:.2f}%",
            ])
        apply_table_borders(ws, min_row=8)
        _apply_auto_width(ws)
        response = HttpResponse(
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        response['Content-Disposition'] = 'attachment; filename="Remises.xlsx"'
        wb.save(response)
        return response

    @action(detail=False, methods=['get'], url_path='livre_caisse_excel')
    def livre_caisse_excel(self, request):
        """Export Excel du livre de caisse sur une période."""
        from api.models import PharmacySettings

        db_str = request.query_params.get('date_debut')
        df_str = request.query_params.get('date_fin')
        if not db_str or not df_str:
            return Response({'detail': 'date_debut et date_fin requis'}, status=400)
        date_debut = parse_api_datetime(db_str)
        date_fin   = parse_api_datetime(df_str, end_of_day=True)
        if date_debut is None or date_fin is None:
            return Response({'detail': 'Format de date invalide'}, status=400)

        # Limite de période pour éviter les exports trop lourds
        nb_mois = (date_fin.year - date_debut.year) * 12 + (date_fin.month - date_debut.month)
        if nb_mois > 24:
            return Response({'detail': 'Période trop longue (max 24 mois)'}, status=400)

        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.EXPORT,
                model_name='Rapport',
                object_id=0,
                description=f"Export Excel livre de caisse — {db_str} → {df_str}",
                details={'params': request.query_params.dict(), 'type': 'livre_caisse_excel'},
                request=request,
            )
        except Exception:
            logger.exception("Échec de l'audit livre_caisse_excel")

        poste_caisse_id = parse_id(request.query_params.get('poste_caisse_id'), field='poste_caisse_id', required=False)

        modes = ['especes', 'cheque', 'carte', 'virement', 'om', 'momo',
                 'coupon', 'en_compte', 'depot', 'recouvrement']

        # ── Paiements Caisse (ventes + recouvrement) ──
        from api.views.rapports.tz_utils import local_trunc_date
        paiements_qs = (
            Caisse.objects
            .filter(statut='completee',
                    date_paiement__gte=date_debut, date_paiement__lte=date_fin)
        )
        if poste_caisse_id:
            paiements_qs = paiements_qs.filter(facture__poste_caisse_id=poste_caisse_id)

        paiements = (
            paiements_qs
            .annotate(jour=local_trunc_date('date_paiement'))
            .values('jour', 'mode_paiement')
            .annotate(total=Coalesce(Sum('montant'), Decimal('0.00')))
            .order_by('jour')
        )
        paiements_map: dict = {}
        for row in paiements:
            day = row['jour']
            mode = row['mode_paiement']
            paiements_map.setdefault(day, {})[mode] = float(row['total'])

        # ── MouvementsCaisse (entrées/sorties manuelles) ──
        mvt_qs = (
            MouvementCaisse.objects
            .filter(date__gte=date_debut, date__lte=date_fin)
        )
        if poste_caisse_id:
            mvt_qs = mvt_qs.filter(poste_caisse_id=poste_caisse_id)

        mouvements = (
            mvt_qs
            .annotate(jour=local_trunc_date('date'))
            .values('jour', 'type')
            .annotate(total=Coalesce(Sum('montant'), Decimal('0.00')))
            .order_by('jour')
        )
        mvt_map: dict = {}
        for row in mouvements:
            day = row['jour']
            typ = row['type']
            mvt_map.setdefault(day, {})[typ] = float(row['total'])

        # ── Liste des jours de la période ──
        all_days = sorted(set(paiements_map.keys()) | set(mvt_map.keys()))

        lang = get_document_language()
        db_label = format_doc_date(date_debut, lang)
        df_label = format_doc_date(date_fin, lang)

        wb = openpyxl.Workbook()
        ws = wb.active
        assert ws is not None
        ws.title = T(lang, 'lc_sheet')
        _write_pharma_header(
            ws, PharmacySettings,
            T(lang, 'lc_title', d=db_label, f=df_label),
        )
        ws.append([T(lang, 'lc_period', d=db_label, f=df_label)])
        ws.append([])

        headers = [T(lang, 'col_date'), payment_mode_label('especes', lang), payment_mode_label('cheque', lang),
                   payment_mode_label('carte', lang), payment_mode_label('virement', lang),
                   payment_mode_label('om', lang), payment_mode_label('momo', lang), payment_mode_label('coupon', lang),
                   payment_mode_label('en_compte', lang), payment_mode_label('depot', lang),
                   payment_mode_label('recouvrement', lang), T(lang, 'lc_manual_entries'),
                   T(lang, 'lc_manual_exits'), T(lang, 'lc_daily_balance')]
        ws.append(headers)
        style_table_header(ws, 10)

        totaux = {m: 0.0 for m in modes}
        total_entrees = 0.0
        total_sorties = 0.0
        total_solde = 0.0

        for day in all_days:
            day_paiements = paiements_map.get(day, {})
            day_mvt = mvt_map.get(day, {})
            valeurs = [day_paiements.get(m, 0.0) for m in modes]
            entrees = day_mvt.get('ENTREE', 0.0)
            sorties = day_mvt.get('SORTIE', 0.0)
            solde = sum(valeurs) + entrees - sorties
            ws.append([
                format_doc_date(day, lang),
                *valeurs,
                entrees,
                sorties,
                solde,
            ])
            for i, m in enumerate(modes):
                totaux[m] += valeurs[i]
            total_entrees += entrees
            total_sorties += sorties
            total_solde += solde

        ws.append([
            T(lang, 'lc_total_general'),
            *[totaux[m] for m in modes],
            total_entrees,
            total_sorties,
            total_solde,
        ])
        for cell in ws[ws.max_row]:
            cell.font = Font(bold=True)

        apply_table_borders(ws, min_row=10)
        _apply_auto_width(ws, min_row=10)

        # ── Feuille 2 : Détail des opérations (journal complet) ──
        ws2 = wb.create_sheet(T(lang, 'lc_detail_sheet'))
        _write_pharma_header(
            ws2, PharmacySettings,
            T(lang, 'lc_detail_title', d=db_label, f=df_label),
        )
        ws2.append([T(lang, 'lc_period', d=db_label, f=df_label)])
        ws2.append([])
        ws2.append([
            T(lang, 'col_date'), T(lang, 'col_heure'), T(lang, 'lc_col_invoice_ref'), T(lang, 'col_caissier'),
            T(lang, 'lc_col_operation_type'), T(lang, 'lc_col_category_mode'), T(lang, 'lc_col_motif_description'),
            T(lang, 'lc_col_direction'), T(lang, 'col_montant'),
        ])
        style_table_header(ws2, 10)

        # Construire une liste chronologique unifiée des opérations
        operations: list = []

        def operation_type_label(type_op):
            if type_op == 'Vente':
                return T(lang, 'lc_sale')
            if type_op == 'Entrée manuelle':
                return T(lang, 'lc_manual_entry')
            return T(lang, 'lc_manual_exit')

        def rubrique_label(rubrique, plural=False):
            if rubrique == 'ENTREE':
                return T(lang, 'lc_manual_entries' if plural else 'lc_manual_entry')
            if rubrique == 'SORTIE':
                return T(lang, 'lc_manual_exits' if plural else 'lc_manual_exit')
            return payment_mode_label(rubrique, lang)

        def sens_label(sens):
            return T(lang, 'cpta_col_credit') if sens == 'Crédit' else T(lang, 'cpta_col_debit')

        # Paiements Caisse (ventes)
        for p in paiements_qs.select_related('user', 'facture').order_by('date_paiement'):
            user_name = ""
            if p.user:
                user_name = p.user.get_full_name() or p.user.username
            num_fact = ""
            if p.facture_id:
                num_fact = p.facture.numero_facture or f"#{p.facture_id}"
            ref = p.reference or ""
            label_ref = num_fact if num_fact else (ref or f"#{p.id}")
            operations.append({
                'dt': p.date_paiement,
                'ref': label_ref,
                'user': user_name,
                'type_op': 'Vente',
                'rubrique': p.mode_paiement or '',
                'motif': ref,
                'sens': 'Crédit',
                'montant': float(p.montant),
            })

        # MouvementsCaisse (entrées/sorties manuelles)
        for m in mvt_qs.select_related('user').order_by('date'):
            user_name = ""
            if m.user:
                user_name = m.user.get_full_name() or m.user.username
            operations.append({
                'dt': m.date,
                'ref': f"MVT-{m.id}",
                'user': user_name,
                'type_op': 'Entrée manuelle' if m.type == 'ENTREE' else 'Sortie manuelle',
                'rubrique': m.type or '',
                'motif': m.motif or '',
                'sens': 'Crédit' if m.type == 'ENTREE' else 'Débit',
                'montant': float(m.montant),
            })

        # Trier chronologiquement
        operations.sort(key=lambda o: o['dt'])

        # Totaux par rubrique (mode_paiement pour les ventes, ENTREE/SORTIE pour les mvt)
        totaux_rubrique: dict = {}
        total_credit = 0.0
        total_debit = 0.0
        current_day = None
        day_credit = 0.0
        day_debit = 0.0
        for op in operations:
            op_day = op['dt'].date()
            # Sous-total du jour précédent quand on change de jour
            if current_day is not None and op_day != current_day:
                ws2.append([
                    T(lang, 'lc_subtotal', d=format_doc_date(current_day, lang)), "", "", "", "", "",
                    T(lang, 'cpta_col_credit'), "", day_credit,
                ])
                for cell in ws2[ws2.max_row]:
                    cell.font = Font(bold=True, italic=True)
                ws2.append([
                    "", "", "", "", "", "",
                    T(lang, 'cpta_col_debit'), "", day_debit,
                ])
                for cell in ws2[ws2.max_row]:
                    cell.font = Font(bold=True, italic=True)
                ws2.append([
                    "", "", "", "", "", "",
                    T(lang, 'lc_daily_balance'), "", day_credit - day_debit,
                ])
                for cell in ws2[ws2.max_row]:
                    cell.font = Font(bold=True, italic=True)
                ws2.append([])
                day_credit = 0.0
                day_debit = 0.0
            current_day = op_day
            ws2.append([
                format_doc_date(op['dt'], lang),
                op['dt'].strftime('%H:%M:%S'),
                op['ref'],
                op['user'],
                operation_type_label(op['type_op']),
                rubrique_label(op['rubrique']),
                op['motif'],
                sens_label(op['sens']),
                op['montant'],
            ])
            totaux_rubrique[op['rubrique']] = totaux_rubrique.get(op['rubrique'], 0.0) + op['montant']
            if op['sens'] == 'Crédit':
                total_credit += op['montant']
                day_credit += op['montant']
            else:
                total_debit += op['montant']
                day_debit += op['montant']

        # Sous-total du dernier jour
        if current_day is not None:
            ws2.append([
                T(lang, 'lc_subtotal', d=format_doc_date(current_day, lang)), "", "", "", "", "",
                T(lang, 'cpta_col_credit'), "", day_credit,
            ])
            for cell in ws2[ws2.max_row]:
                cell.font = Font(bold=True, italic=True)
            ws2.append([
                "", "", "", "", "", "",
                T(lang, 'cpta_col_debit'), "", day_debit,
            ])
            for cell in ws2[ws2.max_row]:
                cell.font = Font(bold=True, italic=True)
            ws2.append([
                "", "", "", "", "", "",
                T(lang, 'lc_daily_balance'), "", day_credit - day_debit,
            ])
            for cell in ws2[ws2.max_row]:
                cell.font = Font(bold=True, italic=True)
            ws2.append([])

        # ── Grand total par rubrique ──
        # Ordre canonique des rubriques
        ordre_rubriques = ['especes', 'cheque', 'carte', 'virement', 'om', 'momo',
                           'coupon', 'en_compte', 'depot', 'recouvrement',
                           'ENTREE', 'SORTIE']
        ws2.append([T(lang, 'lc_grand_total'), "", "", "", "", "", "", "", ""])
        for cell in ws2[ws2.max_row]:
            cell.font = Font(bold=True)
        for rub in ordre_rubriques:
            if rub in totaux_rubrique:
                ws2.append([
                    "", "", "", "", "", rubrique_label(rub, plural=True), "", "", totaux_rubrique[rub],
                ])
                for cell in ws2[ws2.max_row]:
                    cell.font = Font(bold=True)
        # Toute autre rubrique non prévue
        for rub, montant in totaux_rubrique.items():
            if rub not in ordre_rubriques:
                ws2.append([
                    "", "", "", "", "", rubrique_label(rub, plural=True), "", "", montant,
                ])
                for cell in ws2[ws2.max_row]:
                    cell.font = Font(bold=True)
        ws2.append([
            "", "", "", "", "", T(lang, 'lc_total_credit'), "", "", total_credit,
        ])
        for cell in ws2[ws2.max_row]:
            cell.font = Font(bold=True)
        ws2.append([
            "", "", "", "", "", T(lang, 'lc_total_debit'), "", "", total_debit,
        ])
        for cell in ws2[ws2.max_row]:
            cell.font = Font(bold=True)
        ws2.append([
            "", "", "", "", "", T(lang, 'lc_net_balance'), "", "", total_credit - total_debit,
        ])
        for cell in ws2[ws2.max_row]:
            cell.font = Font(bold=True)

        apply_table_borders(ws2, min_row=10)
        _apply_auto_width(ws2, min_row=10)

        filename = f"Livre_Caisse_{db_str}_{df_str}.xlsx"
        response = HttpResponse(
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        wb.save(response)
        return response

    # ── Marges détaillées ─────────────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def rapport_detail_marges(self, request):
        """
        Rapport détaillé des marges par produit et par lot.
        Utilise le coût exact du lot ou le PMP si non alloué.
        ?grouper_par=produit → agrège par produit (vue pertes/gains)
        """
        try:
            _, _, date_debut, date_fin = _parse_day_range_inclusive(request)
        except ValueError as e:
            return Response({"error": str(e)}, status=400)

        # Récupérer toutes les factures de la période (sans exclure celles avec produits divers)
        factures = Facture.objects.filter(
            date__range=(date_debut, date_fin),
            status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
            is_active=True,
        )
        results = []

        # 1. Lignes allouées (lot connu) - exclure uniquement les lignes is_divers
        allocations = (
            FactureProduitAllocation.objects
            .filter(facture_produit__facture__in=factures)
            .exclude(stock_lot__is_divers=True)
            .select_related(
                'facture_produit', 'facture_produit__facture',
                'facture_produit__produit', 'stock_lot',
            )
            .order_by('-facture_produit__facture__date')
        )
        for alloc in allocations:
            item     = alloc.facture_produit
            f        = item.facture
            p        = item.produit
            qty      = Decimal(str(alloc.quantity))
            price_ttc = item.selling_price - item.discount
            
            # Application au prorata de la remise globale de la facture
            ratio_remise = Decimal(1)
            if f.total_ttc and f.total_ttc > 0:
                # Ratio = TTC Net / TTC Brut
                total_brut = f.total_ttc + f.remise
                if total_brut > 0:
                    ratio_remise = f.total_ttc / total_brut
            
            # Prix TTC net (après remise ligne et remise globale)
            mt_vente_ttc_net = (price_ttc * qty) * ratio_remise
            
            cost     = Decimal(str(alloc.cost_price))
            mt_achat = (cost * qty).quantize(Decimal(1), rounding=ROUND_HALF_UP)
            marge    = mt_vente_ttc_net - mt_achat
            
            results.append({
                'date':           f.date.strftime('%d/%m/%Y'),
                'facture':        f.numero_facture or f'#{f.id}',
                'produit':        p.name,
                'lot':            alloc.stock_lot.lot if alloc.stock_lot else 'N/A',
                'quantite':       float(qty),
                'prix_vente_net': float((mt_vente_ttc_net / qty).quantize(Decimal('0.01'))) if qty > 0 else 0,
                'cout_achat':     float(cost),
                'mt_vente':       float(mt_vente_ttc_net.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'mt_achat':       float(mt_achat),
                'marge':          float(marge.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'taux_marge':     round(float(marge / mt_vente_ttc_net * 100), 1) if mt_vente_ttc_net > 0 else 0,
            })

        # 2. Lignes non allouées (fallback dernier lot reçu)
        # Exclure les produits qui ont des lots is_divers
        unallocated = (
            FactureProduit.objects
            .filter(facture__in=factures)
            .annotate(has_alloc=Exists(
                FactureProduitAllocation.objects.filter(facture_produit=OuterRef('pk'))
            ))
            .filter(has_alloc=False)
            .exclude(produit__stock_lots__is_divers=True)
            .select_related('facture', 'produit')
        )
        # Pré-charger le dernier lot reçu par produit pour éviter N+1
        produit_ids = list(unallocated.values_list('produit_id', flat=True).distinct())
        last_lot_cost: dict[int, float] = {}
        for lot in (
            StockLot.objects
            .filter(produit_id__in=produit_ids)
            .order_by('produit_id', '-date_reception')
            .distinct('produit_id')
            .values('produit_id', 'price_cost')
        ):
            last_lot_cost[lot['produit_id']] = float(lot['price_cost'])

        for item in unallocated:
            f        = item.facture
            p        = item.produit
            qty      = Decimal(str(item.quantity))
            price_ttc = item.selling_price - item.discount
            
            ratio_remise = Decimal(1)
            if f.total_ttc and f.total_ttc > 0:
                total_brut = f.total_ttc + f.remise
                if total_brut > 0:
                    ratio_remise = f.total_ttc / total_brut
            
            mt_vente_ttc_net = (price_ttc * qty) * ratio_remise
            
            cost_unit = Decimal(str(last_lot_cost.get(p.id, float(p.pmp or p.cost_price or 0))))
            mt_achat = (cost_unit * qty).quantize(Decimal(1), rounding=ROUND_HALF_UP)
            marge    = mt_vente_ttc_net - mt_achat
            
            results.append({
                'date':           f.date.strftime('%d/%m/%Y'),
                'facture':        f.numero_facture or f'#{f.id}',
                'produit':        p.name,
                'lot':            'SANS LOT',
                'quantite':       float(qty),
                'prix_vente_net': float((mt_vente_ttc_net / qty).quantize(Decimal('0.01'))) if qty > 0 else 0,
                'cout_achat':     float(cost_unit),
                'mt_vente':       float(mt_vente_ttc_net.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'mt_achat':       float(mt_achat),
                'marge':          float(marge.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'taux_marge':     round(float(marge / mt_vente_ttc_net * 100), 1) if mt_vente_ttc_net > 0 else 0,
            })
        # --- Filtre marge avant pagination ---
        filtre_marge = request.query_params.get('filtre_marge', '')
        if filtre_marge == 'negative':
            results = [r for r in results if r['taux_marge'] < 0]
        elif filtre_marge == 'low':
            results = [r for r in results if r['taux_marge'] < 25]

        # --- Regroupement par produit si demandé ---
        if request.query_params.get('grouper_par') == 'produit':
            grouped_map: dict[str, dict] = {}
            for r in results:
                key = r['produit']
                if key not in grouped_map:
                    grouped_map[key] = {'nb_ventes': 0, 'quantite': 0.0, 'mt_vente': 0.0, 'mt_achat': 0.0}
                grouped_map[key]['nb_ventes'] += 1
                grouped_map[key]['quantite']  += float(r['quantite'])
                grouped_map[key]['mt_vente']  += float(r['mt_vente'])
                grouped_map[key]['mt_achat']  += float(r['mt_achat'])

            aggregated = []
            for produit_name, g in grouped_map.items():
                mt_v  = round(g['mt_vente'], 2)
                mt_a  = round(g['mt_achat'], 2)
                marge = round(mt_v - mt_a, 2)
                aggregated.append({
                    'produit':    produit_name,
                    'nb_ventes':  g['nb_ventes'],
                    'quantite':   round(g['quantite'], 2),
                    'mt_vente':   mt_v,
                    'mt_achat':   mt_a,
                    'marge':      marge,
                    'taux_marge': round(marge / mt_v * 100, 1) if mt_v > 0 else 0,
                    'statut':     'PERTE' if marge < 0 else ('FAIBLE' if mt_v > 0 and marge / mt_v * 100 < 25 else 'OK'),
                })
            aggregated.sort(key=lambda x: float(x['marge']))
            page = self.paginator.paginate_queryset(aggregated, request)
            if page is not None:
                return self.paginator.get_paginated_response(page)
            return Response(aggregated)

        page = self.paginator.paginate_queryset(results, request)
        if page is not None:
            return self.paginator.get_paginated_response(page)
        return Response(results)

    # ── Stats Marges Journalières ─────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def stats_marges(self, request):
        """
        Résumé des marges par jour sur une période.
        Retourne pour chaque jour : CA TTC, coût des ventes, marge brute, taux de marge, nb ventes.
        """
        try:
            _, _, date_debut, date_fin = _parse_day_range_inclusive(request)
        except ValueError as e:
            return Response({"error": str(e)}, status=400)

        # 1. CA par jour (total_ttc des factures validées/payées)
        from api.views.rapports.tz_utils import local_trunc_date
        ca_by_day = (
            Facture.objects
            .filter(date__range=(date_debut, date_fin), status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
                    is_active=True)
            .annotate(day=local_trunc_date('date'))
            .values('day')
            .annotate(
                ca=Coalesce(Sum('total_ttc'), Decimal(0)),
                nb_ventes=Count('id'),
            )
            .order_by('day')
        )

        ca_map = {}
        for row in ca_by_day:
            day = row['day'].strftime('%d/%m/%Y')
            ca_map[day] = {
                'ca': Decimal(str(row['ca'])),
                'nb_ventes': row['nb_ventes'],
            }

        # 2. Coût des ventes par jour (allocations)
        alloc_by_day = (
            FactureProduitAllocation.objects
            .filter(facture_produit__facture__date__range=(date_debut, date_fin))
            .filter(facture_produit__facture__status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
                    facture_produit__facture__is_active=True)
            .exclude(stock_lot__is_divers=True)
            .annotate(day=local_trunc_date('facture_produit__facture__date'))
            .values('day')
            .annotate(
                cout=Coalesce(Sum(F('quantity') * F('cost_price')), Decimal(0))
            )
            .order_by('day')
        )

        cout_map = {}
        for row in alloc_by_day:
            day = row['day'].strftime('%d/%m/%Y')
            cout_map[day] = Decimal(str(row['cout']))

        # 3. Coût des lignes non allouées (fallback PMP)
        unalloc = (
            FactureProduit.objects
            .filter(facture__date__range=(date_debut, date_fin))
            .filter(facture__status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
                    facture__is_active=True)
            .annotate(has_alloc=Exists(FactureProduitAllocation.objects.filter(facture_produit=OuterRef('pk'))))
            .filter(has_alloc=False)
            .exclude(produit__stock_lots__is_divers=True)
            .select_related('produit')
        )
        # Précharger PMP
        produit_ids = list(unalloc.values_list('produit_id', flat=True).distinct())
        pmp_map = {p.id: Decimal(str(p.pmp or p.cost_price or 0)) for p in Produit.objects.filter(id__in=produit_ids)}

        for item in unalloc:
            day = item.facture.date.date().strftime('%d/%m/%Y')
            cost_unit = pmp_map.get(item.produit.id, Decimal(0))
            cout_map[day] = cout_map.get(day, Decimal(0)) + (Decimal(str(item.quantity)) * cost_unit)

        # 4. Assembler les résultats
        all_days = sorted(set(ca_map.keys()) | set(cout_map.keys()))
        results = []
        total_ca = Decimal(0)
        total_cout = Decimal(0)
        total_marge = Decimal(0)
        total_ventes = 0

        for day in all_days:
            ca = ca_map.get(day, {}).get('ca', Decimal(0))
            cout = cout_map.get(day, Decimal(0))
            marge = ca - cout
            nb = ca_map.get(day, {}).get('nb_ventes', 0)
            taux = round(float(marge / ca * 100), 1) if ca > 0 else 0

            results.append({
                'date': day,
                'ca': float(ca.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'cout_ventes': float(cout.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'marge': float(marge.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'taux_marge': taux,
                'nb_ventes': nb,
            })
            total_ca += ca
            total_cout += cout
            total_marge += marge
            total_ventes += nb

        if results:
            results.append({
                'date': 'TOTAL',
                'ca': float(total_ca.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'cout_ventes': float(total_cout.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'marge': float(total_marge.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'taux_marge': round(float(total_marge / total_ca * 100), 1) if total_ca > 0 else 0,
                'nb_ventes': total_ventes,
            })

        return Response(results)

    # ── Rapport dynamique ─────────────────────────────────────────────────────

    # Mapping champ logique → champ ORM par source
    _DYNAMIC_FIELD_MAP = {
        'quantite':      {'ventes': 'quantity',       'achats': 'quantity',    'stock': 'quantity_remaining', 'produits': 'stock'},
        'total_ht':      {'stock':  'price_cost'},
        'prix_vente':    {'ventes': 'selling_price',  'produits': 'selling_price'},
        # Le coût d'achat n'existe pas directement au niveau de la ligne de vente
        # (il est porté par les allocations de lot). On ne mappe donc pas 'ventes' ici.
        'cout_achat':    {'achats': 'price_cost',  'stock': 'price_cost',         'produits': 'pmp'},
        'tva':           {'ventes': 'produit__tva',   'achats': 'produit__tva','stock': 'produit__tva',       'produits': 'tva'},
        'stock_minimum': {'produits': 'stock_minimum'},
        'cip':           {'ventes': 'produit__cip1',  'achats': 'produit__cip1','stock': 'produit__cip1',     'produits': 'cip1'},
    }

    _DYNAMIC_LABEL_MAP = {
        'pourcentage_marge': ['Marge (%)'],
        'tva':               ['TVA (%)'],
        'quantite':          ['Quantité'],
        'total_ht':          ['Total HT'],
        'prix_vente':        ['Prix Vente'],
        'cout_achat':        ['Coût Achat', 'P.U Achat'],
    }

    @action(detail=False, methods=['get'])
    def rapport_dynamique(self, request):
        try:
            return self._rapport_dynamique(request)
        except Exception:
            logger.exception("Erreur lors de la génération du rapport dynamique")
            return Response({"error": "Erreur interne lors de la génération du rapport"}, status=500)

    def _rapport_dynamique(self, request):
        source         = request.query_params.get('source', 'ventes')
        db_s           = request.query_params.get('date_debut')
        df_s           = request.query_params.get('date_fin')
        vendeur_id     = parse_id(request.query_params.get('vendeur_id'), field='vendeur_id', required=False)
        client_id      = parse_id(request.query_params.get('client_id'), field='client_id', required=False)
        fournisseur_id = parse_id(request.query_params.get('fournisseur_id'), field='fournisseur_id', required=False)
        famille_id     = parse_id(request.query_params.get('famille_id'), field='famille_id', required=False)
        requested_fields = request.query_params.get('fields', '').split(',')
        logic          = request.query_params.get('logic', 'AND').upper()
        sort_by        = request.query_params.get('sort_by')          # label de colonne, ex: 'Total HT'
        sort_order     = request.query_params.get('sort_order', 'desc').lower()  # 'asc' | 'desc'
        group_by       = request.query_params.get('group_by')         # label de colonne, ex: 'Produit'

        try:
            conditions = json.loads(request.query_params.get('conditions', '[]'))
        except (ValueError, TypeError):
            return Response({"error": "Paramètre 'conditions' invalide (liste JSON attendue)"}, status=400)
        if not isinstance(conditions, list):
            return Response({"error": "Paramètre 'conditions' invalide (liste JSON attendue)"}, status=400)

        if source != 'produits' and (not db_s or not df_s):
            return Response({"error": "Dates requises"}, status=400)

        date_debut = date_fin = None
        if db_s and df_s:
            try:
                date_debut = timezone.make_aware(datetime.combine(datetime.strptime(db_s, '%Y-%m-%d'), time.min))
                date_fin   = timezone.make_aware(datetime.combine(datetime.strptime(df_s, '%Y-%m-%d'), time(23, 59, 59)))
            except ValueError:
                return Response({"error": "Format de date invalide (YYYY-MM-DD)"}, status=400)

        def _apply_conditions(qs, source_type):
            master_q = Q()
            for cond in conditions:
                field = cond.get('field')
                op    = cond.get('operator')
                val   = cond.get('value')
                if not field or not op:
                    continue
                db_field = self._DYNAMIC_FIELD_MAP.get(field, {}).get(source_type)
                if not db_field:
                    continue
                if op == 'isnull':
                    q_obj = Q(**{f"{db_field}__isnull": True})
                elif op == 'notnull':
                    q_obj = Q(**{f"{db_field}__isnull": False})
                else:
                    if val is None or val == '':
                        continue
                    try:
                        if field == 'cip':
                            q_obj = Q(**{db_field: val})
                        else:
                            n = float(val)
                            ops_map = {'gte': '__gte', 'lte': '__lte', 'gt': '__gt', 'lt': '__lt', 'eq': ''}
                            suffix = ops_map.get(op)
                            if suffix is None:
                                continue
                            q_obj = Q(**{f"{db_field}{suffix}": n})
                    except (ValueError, TypeError):
                        continue
                master_q = master_q | q_obj if logic == 'OR' else master_q & q_obj
            return qs.filter(master_q)

        def _check_row(row_data):
            if not conditions:
                return True
            checks = []
            for cond in conditions:
                field = cond.get('field')
                op    = cond.get('operator')
                val   = cond.get('value')
                if not field or not op:
                    continue
                labels = self._DYNAMIC_LABEL_MAP.get(field)
                if not labels:
                    continue
                row_val = next((v for k, v in row_data.items() if k in labels), None)
                if op == 'isnull':
                    checks.append(row_val is None)
                    continue
                if op == 'notnull':
                    checks.append(row_val is not None)
                    continue
                if row_val is None or val is None or val == '':
                    continue
                try:
                    n_row, n_cond = float(row_val), float(val)
                    res_map = {'gte': n_row >= n_cond, 'lte': n_row <= n_cond,
                               'gt':  n_row >  n_cond, 'lt':  n_row <  n_cond,
                               'eq':  n_row == n_cond}
                    if op in res_map:
                        checks.append(res_map[op])
                except (ValueError, TypeError):
                    continue
            if not checks:
                return True
            return any(checks) if logic == 'OR' else all(checks)

        results = []

        if source == 'ventes':
            from api.models.billing import FactureProduit as FP
            filters = {
                'facture__date__range': (date_debut, date_fin),
                'facture__status__in':  ['VAL', 'PAY'],
                'facture__is_active': True,
            }
            if vendeur_id: filters['facture__created_by_id'] = vendeur_id
            if client_id:  filters['facture__client_id']     = client_id
            if famille_id: filters['produit__famille_risque_id'] = famille_id
            qs = _apply_conditions(FP.objects.filter(**filters), 'ventes')
            qs = qs.select_related(
                'facture', 'facture__client', 'facture__created_by',
                'produit', 'produit__famille_risque', 'produit__rayon', 'produit__forme',
            ).prefetch_related('allocations')
            for item in qs:
                p = item.produit
                f = item.facture
                prix_net      = float((item.selling_price or 0) - (item.discount or 0))
                qty           = float(item.quantity or 0)
                total_ht_ligne = round(prix_net * qty, 2)
                row = {}
                if 'date'    in requested_fields: row['Date']    = f.date.strftime('%d/%m/%Y') if f.date else 'N/A'
                if 'facture' in requested_fields: row['Facture'] = f.numero_facture
                if 'client'  in requested_fields: row['Client']  = f.client.name if f.client else 'Passage'
                if 'vendeur' in requested_fields: row['Vendeur'] = f.created_by.username if f.created_by else 'N/A'
                if 'produit' in requested_fields: row['Produit'] = p.name if p else item.produit_nom
                if 'famille' in requested_fields: row['Famille'] = p.famille_risque.nom if p and p.famille_risque else 'N/A'
                if 'quantite'   in requested_fields: row['Quantité']  = int(qty)
                if 'prix_vente' in requested_fields: row['Prix Vente'] = round(prix_net, 2)
                if 'total_ht'   in requested_fields: row['Total HT']   = total_ht_ligne
                if 'tva'        in requested_fields: row['TVA (%)']    = float(p.tva or 0) if p else 0
                if 'rayon'      in requested_fields: row['Rayon']      = p.rayon.name if p and p.rayon else 'N/A'
                if 'forme'      in requested_fields: row['Forme']      = p.forme.name if p and p.forme else 'N/A'
                if 'cip'        in requested_fields: row['Code CIP']   = p.cip1 if p else 'N/A'
                if any(x in requested_fields for x in ['cout_achat', 'marge', 'pourcentage_marge']):
                    allocs     = list(item.allocations.all())
                    total_cost = sum(float(a.quantity or 0) * float(a.cost_price or 0) for a in allocs)
                    if not allocs and p:
                        total_cost = float(p.pmp or 0) * qty
                    if 'cout_achat'        in requested_fields: row['Coût Achat']  = round(total_cost / qty, 2) if qty > 0 else 0
                    if 'marge'             in requested_fields: row['Marge Brute'] = round(total_ht_ligne - total_cost, 2)
                    if 'pourcentage_marge' in requested_fields:
                        row['Marge (%)'] = round((total_ht_ligne - total_cost) / total_ht_ligne * 100, 2) if total_ht_ligne > 0 else 0
                if _check_row(row):
                    results.append(row)

        elif source == 'achats':
            from api.models.orders import CommandeProduit as CP
            filters = {
                'commande__date_cloture__range': (date_debut, date_fin),
                'commande__status': 'CLOT',
                'commande__is_active': True,
            }
            if fournisseur_id: filters['commande__fournisseur_id'] = fournisseur_id
            if famille_id:     filters['produit__famille_risque_id'] = famille_id
            qs = _apply_conditions(CP.objects.filter(**filters), 'achats')
            for cp in qs.select_related(
                'commande', 'commande__fournisseur',
                'produit', 'produit__rayon', 'produit__forme', 'produit__famille_risque',
            ):
                p   = cp.produit
                cmd = cp.commande
                qty = float(cp.quantity or 0)
                pu  = float(cp.price_cost or 0)
                row = {}
                if 'date'        in requested_fields: row['Réception']  = cmd.date_cloture.strftime('%d/%m/%Y') if cmd.date_cloture else 'N/A'
                if 'fournisseur' in requested_fields: row['Fournisseur'] = cmd.fournisseur.name if cmd.fournisseur else (cmd.fournisseur_nom or 'N/A')
                if 'produit'     in requested_fields: row['Produit']     = p.name if p else cp.produit_nom
                if 'famille'     in requested_fields: row['Famille']     = p.famille_risque.nom if p and p.famille_risque else 'N/A'
                if 'quantite'    in requested_fields: row['Quantité']    = int(qty)
                if 'cout_achat'  in requested_fields: row['P.U Achat']   = round(pu, 2)
                if 'total_ht'    in requested_fields: row['Total HT']    = round(pu * qty, 2)
                if 'tva'         in requested_fields: row['TVA (%)']     = float(p.tva or 0) if p else 0
                if 'cip'         in requested_fields: row['Code CIP']    = p.cip1 if p else 'N/A'
                if 'rayon'       in requested_fields: row['Rayon']       = p.rayon.name if p and p.rayon else 'N/A'
                if 'forme'       in requested_fields: row['Forme']       = p.forme.name if p and p.forme else 'N/A'
                if _check_row(row):
                    results.append(row)

        elif source == 'stock':
            from api.models.stock import StockLot
            filters = {'date_reception__range': (date_debut, date_fin)}
            if fournisseur_id: filters['fournisseur_id'] = fournisseur_id
            if famille_id:     filters['produit__famille_risque_id'] = famille_id
            qs = _apply_conditions(StockLot.objects.filter(**filters), 'stock')
            for lot in qs.select_related(
                'produit', 'produit__rayon', 'produit__forme',
                'produit__famille_risque', 'fournisseur',
            ):
                p = lot.produit
                row = {}
                if 'date'        in requested_fields: row['Réception']  = lot.date_reception.strftime('%d/%m/%Y') if lot.date_reception else 'N/A'
                if 'produit'     in requested_fields: row['Produit']     = p.name if p else lot.produit_nom
                if 'fournisseur' in requested_fields: row['Fournisseur'] = lot.fournisseur.name if lot.fournisseur else 'N/A'
                if 'famille'     in requested_fields: row['Famille']     = p.famille_risque.nom if p and p.famille_risque else 'N/A'
                if 'lot'         in requested_fields: row['Lot']         = lot.lot
                if 'quantite'    in requested_fields: row['Quantité']    = lot.quantity_remaining
                if 'cout_achat'  in requested_fields: row['P.U Achat']   = round(float(lot.price_cost or 0), 2)
                if 'total_ht'    in requested_fields: row['Total HT']    = round(float((lot.price_cost or 0) * (lot.quantity_remaining or 0)), 2)
                if 'tva'         in requested_fields: row['TVA (%)']     = float(p.tva or 0) if p else 0
                if 'rayon'       in requested_fields: row['Rayon']       = p.rayon.name if p and p.rayon else 'N/A'
                if 'forme'       in requested_fields: row['Forme']       = p.forme.name if p and p.forme else 'N/A'
                if 'cip'         in requested_fields: row['Code CIP']    = p.cip1 if p else 'N/A'
                if _check_row(row):
                    results.append(row)

        elif source == 'produits':
            from api.models.products import Produit
            filters = {}
            if famille_id: filters['famille_risque_id'] = famille_id
            qs = _apply_conditions(Produit.objects.filter(**filters), 'produits')
            for p in qs.select_related('rayon', 'forme', 'fournisseur', 'famille_risque'):
                row = {}
                if 'produit'         in requested_fields: row['Produit']     = p.name
                if 'famille'         in requested_fields: row['Famille']     = p.famille_risque.nom if p.famille_risque else 'N/A'
                if 'fournisseur'     in requested_fields: row['Fournisseur'] = p.fournisseur.name if p.fournisseur else 'N/A'
                if 'rayon'           in requested_fields: row['Rayon']       = p.rayon.name if p.rayon else 'N/A'
                if 'forme'           in requested_fields: row['Forme']       = p.forme.name if p.forme else 'N/A'
                if 'prix_vente'      in requested_fields: row['Prix Vente']  = round(float(p.selling_price or 0), 2)
                if 'cout_achat'      in requested_fields: row['Coût Achat']  = round(float(p.pmp or 0), 2)
                if 'quantite'        in requested_fields: row['Quantité']    = p.stock
                if 'total_ht'        in requested_fields: row['Total HT']    = round(float((p.stock or 0) * (p.pmp or 0)), 2)
                if 'tva'             in requested_fields: row['TVA (%)']     = float(p.tva or 0)
                if 'cip'             in requested_fields: row['Code CIP']    = p.cip1 or 'N/A'
                if 'stock_minimum'   in requested_fields: row['Stock Min']   = p.stock_minimum
                if 'pourcentage_marge' in requested_fields: row['Marge (%)'] = round(float(p.pourcentage_marge or 0), 2)
                if _check_row(row):
                    results.append(row)

        else:
            return Response({"error": f"Source inconnue: {source}"}, status=400)

        # ── Grouper par ───────────────────────────────────────────────────────
        if group_by and results:
            results = _group_results(results, group_by)

        # ── Trier par ─────────────────────────────────────────────────────────
        if results:
            reverse = (sort_order != 'asc')
            if sort_by and sort_by in results[0]:
                # Tri sur la colonne demandée (numérique ou texte)
                def _sort_key(row):
                    val = row.get(sort_by)
                    try:
                        return (0, float(val))
                    except (TypeError, ValueError):
                        return (1, str(val or ''))
                results.sort(key=_sort_key, reverse=reverse)
            else:
                # Tri par défaut : première colonne, alphabétique
                try:
                    first_key = next(iter(results[0].keys()))
                    results.sort(key=lambda x: str(x.get(first_key, '')), reverse=reverse)
                except (IndexError, KeyError, StopIteration):
                    pass

        # Limiter le volume renvoyé pour éviter les timeouts / OOM
        limit = parse_int(request.query_params.get('limit', 5000), field='limit', min_value=1, max_value=20000)
        results = results[:limit]

        return Response(results)

    @action(detail=False, methods=['get'])
    def export_sage_i7(self, request):
        """
        Export comptable au format Sage Sari i7 (Sage 100).
        Génère un fichier CSV (délimiteur ;) avec Journal, Date, CompteG, CompteT, Libellé, Débit, Crédit.
        Comptes par défaut (OHADA/Cameroun) :
        - Ventes : 701100
        - TVA Collectée : 443100
        - Clients : 411100
        - Caisse : 571100
        - Banque : 521100
        """
        db_str = request.query_params.get('date_debut')
        df_str = request.query_params.get('date_fin')
        try:
            # On attend des dates au format YYYY-MM-DD
            date_debut = timezone.make_aware(datetime.combine(datetime.strptime(db_str, '%Y-%m-%d').date(), time.min))
            date_fin   = timezone.make_aware(datetime.combine(datetime.strptime(df_str, '%Y-%m-%d').date(), time.max))
        except (ValueError, AttributeError, TypeError):
            return Response({'error': 'Dates invalides (format requis: YYYY-MM-DD)'}, status=status.HTTP_400_BAD_REQUEST)

        # Limite de période pour éviter les exports trop lourds
        nb_mois = (date_fin.year - date_debut.year) * 12 + (date_fin.month - date_debut.month)
        if nb_mois > 24:
            return Response({'error': 'Période trop longue (max 24 mois)'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            log_audit(
                user=request.user,
                action=AuditLog.Action.EXPORT,
                model_name='Rapport',
                object_id=0,
                description="Export Sage i7 CSV",
                details={'params': request.query_params.dict(), 'type': 'export_sage_i7'},
                request=request,
            )
        except Exception:
            logger.exception("Échec de l'audit export_sage_i7")

        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="export_sage_i7.csv"'

        # Encodage UTF-8 avec BOM pour une ouverture directe dans Excel sans soucis d'accents
        response.write('\ufeff'.encode('utf8'))
        writer = csv.writer(response, delimiter=';')

        # 1. Écritures de Ventes (Journal VT)
        factures = Facture.objects.filter(
            date__range=(date_debut, date_fin),
            status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
            is_active=True,
        ).exclude(produits__allocations__stock_lot__is_divers=True).select_related('client').order_by('date')

        for f in factures:
            date_sage = f.date.strftime('%d%m%y')
            num_fact = f.numero_facture or f"F{f.id}"
            libelle = f"Facture {num_fact}"
            if f.client:
                libelle += f" - {f.client.name}"

            # Débit Client (411100) - Total TTC
            writer.writerow(['VT', date_sage, '411100', f.client.id if f.client else '', libelle, str(f.total_ttc).replace('.', ','), '0'])

            # Crédit Ventes (701100) - Total HT
            writer.writerow(['VT', date_sage, '701100', '', libelle, '0', str(f.total_ht).replace('.', ',')])

            # Crédit TVA (443100) si applicable
            if f.total_tva > 0:
                writer.writerow(['VT', date_sage, '443100', '', libelle, '0', str(f.total_tva).replace('.', ',')])

        # 2. Écritures de Règlements (Journal CA / BQ)
        # Les paiements doivent être rattachés à une facture pour être exportés
        paiements = Caisse.objects.filter(
            date_paiement__range=(date_debut, date_fin),
            statut='completee',
            facture__isnull=False,
        ).select_related('facture', 'facture__client').order_by('date_paiement')

        for p in paiements:
            if not p.facture:
                continue
            date_sage = p.date_paiement.strftime('%d%m%y')
            # Mapping journal et compte de trésorerie
            is_cash = p.mode_paiement == 'especes'
            journal = 'CA' if is_cash else 'BQ'
            compte_t = '571100' if is_cash else '521100'

            num_fact = p.facture.numero_facture or p.facture.id
            libelle = f"Regl {p.get_mode_paiement_display()} Fact {num_fact}"

            # Débit Trésorerie (Caisse ou Banque)
            writer.writerow([journal, date_sage, compte_t, '', libelle, str(p.montant).replace('.', ','), '0'])

            # Crédit Client (411100)
            client_id = p.facture.client.id if (p.facture and p.facture.client) else ''
            writer.writerow([journal, date_sage, '411100', client_id, libelle, '0', str(p.montant).replace('.', ',')])

        return response

    # ── Rapport Fiscal Mensuel (Accompte + Précompte) ──────────────────────────

    @action(detail=False, methods=['get'])
    def rapport_fiscal_mensuel(self, request):
        """
        Rapport fiscal mensuel : calcule l'accompte sur CA et le précompte sur achats
        selon le régime fiscal (Réel ou Simplifié) et le mode d'imposition configuré.
        """
        from api.models import Commande, PharmacySettings

        db_str = request.query_params.get('date_debut')
        df_str = request.query_params.get('date_fin')

        if not db_str or not df_str:
            return Response({'error': 'Dates requises'}, status=400)

        date_debut = parse_api_datetime(db_str)
        date_fin = parse_api_datetime(df_str, end_of_day=True)
        if date_debut is None or date_fin is None:
            return Response({'error': 'Date invalide'}, status=400)

        if len(df_str.strip()) > 10:
            date_fin += timedelta(minutes=1)

        ps = PharmacySettings.objects.first()
        if not ps:
            return Response({'error': 'Paramètres pharmacie non configurés'}, status=400)

        regime = ps.regime_fiscal
        mode = ps.mode_imposition
        taux_cac = ps.taux_cac

        # --- 1. Chiffre d'affaires (factures validées/payées) ---
        factures = Facture.objects.filter(
            status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE],
            date__gte=date_debut,
            date__lt=date_fin,
            is_active=True,
        )
        ca_ttc = factures.aggregate(
            total=Coalesce(Sum('total_ttc'), Decimal('0.00'))
        )['total']
        ca_ht = factures.aggregate(
            total=Coalesce(Sum('total_ht'), Decimal('0.00'))
        )['total']
        tva_collectee = factures.aggregate(
            total=Coalesce(Sum('total_tva'), Decimal('0.00'))
        )['total']

        # --- 2. Achats (commandes clôturées) ---
        commandes = Commande.objects.filter(
            status=Commande.Status.CLOTUREE,
            date__gte=date_debut,
            date__lt=date_fin,
            is_active=True,
        )
        total_achats_ht = Decimal(0)
        total_precompte = Decimal(0)
        details_achats = []

        for cmd in commandes:
            ht = cmd.total_ht
            precompte = cmd.precompte
            total_achats_ht += ht
            total_precompte += precompte
            details_achats.append({
                'date': cmd.date.isoformat() if cmd.date else None,
                'fournisseur': cmd.fournisseur.name if cmd.fournisseur else (cmd.fournisseur_nom or 'N/A'),
                'numero_facture': cmd.numero_facture or f'#{cmd.id}',
                'total_ht': int(ht.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
                'taux_precompte': float(cmd.taux_precompte),
                'precompte': int(precompte.quantize(Decimal(1), rounding=ROUND_HALF_UP)),
            })

        # --- 3. Calcul de l'accompte ---
        if mode == 'MARGE_ADMINISTREE':
            # Marge brute = CA HT - Coût d'achat HT (sur les ventes de la période)
            # Pour la pharmacie : 14% sur la marge brute
            cout_ventes = Decimal(0)
            for fp in FactureProduit.objects.filter(
                facture__in=factures
            ).select_related('produit'):
                cout_ventes += Decimal(str(fp.produit.cost_price or 0)) * Decimal(str(fp.quantity))
            marge_brute = ca_ht - cout_ventes
            taux_imposition = ps.taux_marge_brute
            base_imposition = marge_brute
            base_label = 'Marge brute'
        else:
            # Droit commun : sur CA global
            if regime == 'REEL':
                taux_imposition = ps.taux_accompte_reel
            else:
                taux_imposition = ps.taux_accompte_simplifie
            base_imposition = ca_ht
            base_label = 'Chiffre d\'affaires HT'

        # Calcul en précision maximale, arrondi uniquement sur le montant final
        accompte_base = (base_imposition * taux_imposition / Decimal(100))
        accompte_cac = (accompte_base * taux_cac / Decimal(100))
        accompte_total = accompte_base + accompte_cac

        # --- 4. Taux de précompte (uniquement en Droit Commun) ---
        if mode == 'DROIT_COMMUN':
            if regime == 'REEL':
                taux_precompte = ps.taux_precompte_reel
            else:
                taux_precompte = ps.taux_precompte_simplifie
        else:
            taux_precompte = Decimal(0)

        def round_fcf(d):
            """Arrondit un Decimal à l'entier le plus proche (FCFA sans centimes)."""
            return int(d.quantize(Decimal(1), rounding=ROUND_HALF_UP))

        results = {
            'periode': {
                'date_debut': date_debut.date().isoformat(),
                'date_fin': date_fin.date().isoformat(),
            },
            'regime_fiscal': regime,
            'regime_fiscal_label': ps.get_regime_fiscal_display(),
            'mode_imposition': mode,
            'mode_imposition_label': ps.get_mode_imposition_display(),
            'chiffre_affaires': {
                'ca_ht': round_fcf(ca_ht),
                'ca_ttc': round_fcf(ca_ttc),
                'tva_collectee': round_fcf(tva_collectee),
            },
            'achats': {
                'total_achats_ht': round_fcf(total_achats_ht),
                'taux_precompte': float(taux_precompte),
                'total_precompte': round_fcf(total_precompte),
                'nb_commandes': commandes.count(),
            },
            'accompte': {
                'base_label': base_label,
                'base_imposition': round_fcf(base_imposition),
                'taux': float(taux_imposition),
                'accompte_base': round_fcf(accompte_base),
                'taux_cac': float(taux_cac),
                'accompte_cac': round_fcf(accompte_cac),
                'accompte_total': round_fcf(accompte_total),
            },
            'details_achats': details_achats,
        }

        return Response(results)
