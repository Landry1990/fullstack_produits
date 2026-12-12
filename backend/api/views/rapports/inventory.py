from datetime import datetime, time, timedelta
from decimal import Decimal
from io import BytesIO

import openpyxl
from django.db.models import DecimalField, ExpressionWrapper, F, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce
from django.http import HttpResponse
from django.utils import timezone
from openpyxl.styles import Font
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm, mm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
)
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from api.audit_helpers import log_audit
from api.models import (
    AuditLog,
    CommandeProduit,
    Facture,
    FactureProduit,
    FactureProduitAllocation,
    MouvementStock,
    PharmacySettings,
    Produit,
    StockLot,
)
from api.utils.dates import day_start
from api.utils.excel import apply_table_borders, fit_excel_columns, style_table_header, write_pharma_header
from api.utils_doclang import format_doc_date
from api.utils.validation import parse_date_param, parse_decimal, parse_int
from api.views.rapports.tz_utils import local_trunc_date


class RapportInventoryMixin:
    """
    Rapports liés à la gestion des stocks et de l'inventaire.
    """
    
    @action(detail=False, methods=['get'])
    def valeur_stock_journalier(self, request):
        date_debut_str = request.query_params.get('date_debut')
        date_fin_str = request.query_params.get('date_fin')
        if not date_debut_str or not date_fin_str:
            return Response({'error': 'Dates requises'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            date_debut = datetime.fromisoformat(date_debut_str).date()
            date_fin = datetime.fromisoformat(date_fin_str).date()
        except ValueError:
            return Response({'error': 'Format de date invalide'}, status=status.HTTP_400_BAD_REQUEST)

        today = timezone.localtime(timezone.now()).date()
        if date_debut > date_fin:
            return Response({'error': 'La date de début doit être antérieure ou égale à la date de fin'}, status=status.HTTP_400_BAD_REQUEST)
        if date_fin > today:
            return Response({'error': 'La date de fin ne peut pas être dans le futur'}, status=status.HTTP_400_BAD_REQUEST)
        if (date_fin - date_debut).days > 731:
            return Response({'error': 'La période ne peut pas dépasser 2 ans'}, status=status.HTTP_400_BAD_REQUEST)

        stock_totals = Produit.objects.filter(stock__gt=0).aggregate(
            total_cost=Coalesce(Sum(F('stock') * F('pmp'), output_field=DecimalField()), Value(0, output_field=DecimalField())),
            total_ttc=Coalesce(Sum(F('stock') * F('selling_price'), output_field=DecimalField()), Value(0, output_field=DecimalField())),
        )
        current_stock_cost = stock_totals['total_cost']
        current_stock_ttc = stock_totals['total_ttc']

        # NB : pas de borne `date__lt=day_start(date_fin + 1j)` volontairement — la reconstruction
        # part du stock courant et remonte le temps : les mouvements postérieurs à
        # date_fin sont nécessaires pour reconstituer la valeur du stock à date_fin.
        date_debut_dt = day_start(date_debut)
        ventes_ca = Facture.objects.filter(is_active=True, date__gte=date_debut_dt, status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE]).annotate(jour=local_trunc_date('date')).values('jour').annotate(ca_net=Sum('total_ttc')).order_by('-jour')
        # Coût historique des ventes : on préfère le coût réel des allocations de lots
        # (cost_price figé au moment de la vente) ; repli sur le PMP actuel pour les
        # lignes sans allocation (ventes anciennes ou manuelles).
        alloc_cost_sq = FactureProduitAllocation.objects.filter(
            facture_produit=OuterRef('pk')
        ).values('facture_produit').annotate(
            c=Sum(F('quantity') * F('cost_price'), output_field=DecimalField())
        ).values('c')
        ventes_details = FactureProduit.objects.filter(facture__is_active=True, facture__date__gte=date_debut_dt, facture__status__in=[Facture.Status.VALIDEE, Facture.Status.PAYEE]).annotate(jour=local_trunc_date('facture__date')).values('jour').annotate(ventes_ttc_brut=Sum(F('quantity') * F('selling_price'), output_field=DecimalField()), cout_ventes=Sum(Coalesce(Subquery(alloc_cost_sq, output_field=DecimalField()), ExpressionWrapper(F('quantity') * F('produit__pmp'), output_field=DecimalField()), output_field=DecimalField()))).order_by('-jour')
        achats = CommandeProduit.objects.filter(commande__is_active=True, commande__date_cloture__gte=date_debut_dt, commande__status='CLOT').annotate(jour=local_trunc_date('commande__date_cloture')).values('jour').annotate(achats_cout=Sum((F('quantity') + F('unites_gratuites')) * F('price_cost'), output_field=DecimalField()), achats_ttc_virtuel=Sum((F('quantity') + F('unites_gratuites')) * F('produit__selling_price'), output_field=DecimalField())).order_by('-jour')

        mouvements_map = {}
        for v in ventes_ca:
            d = v['jour']
            if d not in mouvements_map: mouvements_map[d] = {'ventes_ttc_net': 0, 'ventes_ttc_brut': 0, 'cout_ventes': 0, 'achats_cout': 0, 'achats_ttc': 0}
            mouvements_map[d]['ventes_ttc_net'] = v['ca_net'] or 0
        for v in ventes_details:
            d = v['jour']
            if d not in mouvements_map: mouvements_map[d] = {'ventes_ttc_net': 0, 'ventes_ttc_brut': 0, 'cout_ventes': 0, 'achats_cout': 0, 'achats_ttc': 0}
            mouvements_map[d]['ventes_ttc_brut'] = v['ventes_ttc_brut'] or 0
            mouvements_map[d]['cout_ventes'] = v['cout_ventes'] or 0
        for a in achats:
            d = a['jour']
            if d not in mouvements_map: mouvements_map[d] = {'ventes_ttc_net': 0, 'ventes_ttc_brut': 0, 'cout_ventes': 0, 'achats_cout': 0, 'achats_ttc': 0}
            mouvements_map[d]['achats_cout'] = a['achats_cout'] or 0
            mouvements_map[d]['achats_ttc'] = a['achats_ttc_virtuel'] or 0
            
        resultats = []
        running_cost, running_ttc = float(current_stock_cost), float(current_stock_ttc)
        delta = (today - date_debut).days
        for i in range(delta + 1):
            current_day = today - timedelta(days=i)
            mops = mouvements_map.get(current_day, {'ventes_ttc_net': 0, 'ventes_ttc_brut': 0, 'cout_ventes': 0, 'achats_cout': 0, 'achats_ttc': 0})
            st_cost, st_ttc = running_cost - float(mops['achats_cout']) + float(mops['cout_ventes']), running_ttc - float(mops['achats_ttc']) + float(mops['ventes_ttc_brut'])
            if date_debut <= current_day <= date_fin:
                marge = float(mops['ventes_ttc_net']) - float(mops['cout_ventes'])
                resultats.append({'date': current_day.strftime('%Y-%m-%d'), 'valeur_stock_cout': round(running_cost, 0), 'valeur_stock_ttc': round(running_ttc, 0), 'achats_jour': round(float(mops['achats_cout']), 0), 'ventes_jour': round(float(mops['ventes_ttc_net']), 0), 'cout_ventes': round(float(mops['cout_ventes']), 0), 'marge': round(marge, 0), 'marge_pourcent': round((marge / float(mops['ventes_ttc_net']) * 100), 1) if mops['ventes_ttc_net'] > 0 else 0})
            running_cost, running_ttc = st_cost, st_ttc
        return Response(resultats)

    @action(detail=False, methods=['get'])
    def stocks_morts(self, request):
        # Decimal() lève InvalidOperation (ArithmeticError), pas ValueError —
        # parse_decimal/parse_int garantissent un 400 propre.
        min_value = parse_decimal(request.query_params.get('min_value', 100000), field='min_value', min_value=Decimal(0))
        months = parse_int(request.query_params.get('months', 6), field='months', min_value=1, max_value=1200)
        export_format = request.query_params.get('format')
        page = parse_int(request.query_params.get('page', 1), field='page', min_value=1, max_value=100000)
        page_size = parse_int(request.query_params.get('page_size', 50), field='page_size', min_value=1, max_value=200)

        limit_date = (timezone.now() - timedelta(days=months*30)).date()
        # Filtrage et tri en SQL : valeur du stock = stock * pmp, plus de vente depuis N mois
        produits = (
            Produit.objects
            .filter(stock__gt=0, is_active=True)
            .annotate(valeur_stock=ExpressionWrapper(
                Coalesce(F('pmp'), Value(0, output_field=DecimalField())) * F('stock'),
                output_field=DecimalField(max_digits=14, decimal_places=2),
            ))
            .filter(valeur_stock__gte=min_value)
            .filter(Q(dernier_vente__isnull=True) | Q(dernier_vente__lt=limit_date))
            .select_related('rayon', 'fournisseur')
            .order_by('-valeur_stock')
        )
        results = [
            {'id': p.id, 'name': p.name, 'cip': p.cip1, 'stock': p.stock, 'valeur': p.valeur_stock, 'pmp': p.pmp, 'dernier_vente': p.dernier_vente, 'rayon': p.rayon.name if p.rayon else '', 'fournisseur': p.fournisseur.name if p.fournisseur else ''}
            for p in produits
        ]

        if export_format == 'csv':
            import csv
            log_audit(
                user=request.user,
                action=AuditLog.Action.EXPORT,
                model_name='Rapport',
                object_id=0,
                description="Export CSV stocks morts",
                details={
                    'type': 'stocks_morts',
                    'params': request.query_params.dict(),
                    'count': len(results),
                },
                request=request,
            )
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="stocks_morts_{timezone.localtime(timezone.now()).date()}.csv"'
            response.write('\ufeff'.encode('utf8'))
            writer = csv.writer(response, delimiter=';')
            writer.writerow(['Produit', 'CIP', 'Rayon', 'Fournisseur', 'Stock', 'PMP', 'Valeur Stock', 'Dernière Vente'])
            for r in results: writer.writerow([r['name'], r['cip'], r['rayon'], r['fournisseur'], str(r['stock']).replace('.', ','), str(r['pmp']).replace('.', ','), str(r['valeur']).replace('.', ','), r['dernier_vente'].strftime('%d/%m/%Y') if r['dernier_vente'] else 'Jamais'])
            return response

        total = len(results)
        start = (page - 1) * page_size
        paginated = results[start:start + page_size]
        return Response({
            'count': total,
            'page': page,
            'page_size': page_size,
            'results': paginated
        })

    @action(detail=False, methods=['get'])
    def balance_stock_excel(self, request):
        db_param, df_param = request.query_params.get('date_debut'), request.query_params.get('date_fin')
        lang, exclude_zero = request.query_params.get('lang', 'fr'), request.query_params.get('exclude_zero') == 'true'
        if not db_param or not df_param: return Response({'error': 'Dates requises'}, status=400)
        # parse_date retourne None (pas d'exception) sur valeur invalide :
        # datetime.combine(None, ...) levait un TypeError → 500. parse_date_param → 400.
        date_debut = datetime.combine(parse_date_param(db_param, field='date_debut'), time.min)
        date_fin = datetime.combine(parse_date_param(df_param, field='date_fin'), time.max)

        log_audit(
            user=request.user,
            action=AuditLog.Action.EXPORT,
            model_name='Rapport',
            object_id=0,
            description=f"Export Excel balance des stocks — {db_param} → {df_param}",
            details={'type': 'balance_stock_excel', 'params': request.query_params.dict()},
            request=request,
        )

        produits = Produit.objects.filter(is_active=True).only('id', 'name', 'cip1', 'stock', 'stock_reserve', 'pmp')
        stock_initial_dict = {item['produit_id']: item['total'] or 0 for item in MouvementStock.objects.filter(date__lt=date_debut).values('produit_id').annotate(total=Sum('quantite'))}
        mouvements_dict = {}
        for item in MouvementStock.objects.filter(date__range=(date_debut, date_fin)).values('produit_id', 'type_mouvement').annotate(total=Sum('quantite')):
            pid, tm, val = item['produit_id'], item['type_mouvement'], item['total'] or 0
            if pid not in mouvements_dict: mouvements_dict[pid] = {}
            mouvements_dict[pid][tm] = val

        wb = openpyxl.Workbook()
        ws = wb.active
        assert ws is not None  # un Workbook() neuf a toujours une feuille
        h = {'fr': {'title': "Balance des Stocks", 'cip': "CIP", 'designation': "Désignation", 'pmp': "PMP", 'stock_initial': "Initial", 'achats': "Achats", 'ventes': "Ventes", 'ajustements': "Ajust.", 'stock_final': "Final", 'total': "TOTAL", 'total_value': "Valeur totale (PMP)"}, 'en': {'title': "Stock Balance", 'cip': "CIP", 'designation': "Designation", 'pmp': "PMP", 'stock_initial': "Initial", 'achats': "Purch.", 'ventes': "Sales", 'ajustements': "Adj.", 'stock_final': "Final", 'total': "TOTAL", 'total_value': "Total value (PMP)"}}.get(lang, 'fr')

        write_pharma_header(
            ws, PharmacySettings,
            f"{h['title']} - {format_doc_date(date_debut, lang)} - {format_doc_date(date_fin, lang)}",
            lang=lang,
        )
        ws.append([h['cip'], h['designation'], h['pmp'], h['stock_initial'], h['achats'], h['ventes'], h['ajustements'], h['stock_final']])
        style_table_header(ws, 8)

        tot_qty = [0, 0, 0, 0, 0]
        tot_val = [Decimal(0)] * 5
        for p in produits:
            si, pm = stock_initial_dict.get(p.id, 0), mouvements_dict.get(p.id, {})
            ac, vt = pm.get(MouvementStock.TypeMouvement.ENTREE, 0), pm.get(MouvementStock.TypeMouvement.SORTIE, 0)
            aj = sum(v for t, v in pm.items() if t not in [MouvementStock.TypeMouvement.ENTREE, MouvementStock.TypeMouvement.SORTIE])
            sf = si + sum(pm.values())
            if exclude_zero and si==0 and ac==0 and vt==0 and aj==0 and sf==0:
                continue
            pmp = p.pmp or 0
            ws.append([p.cip1 or "", p.name, pmp, si, ac, -vt, aj, sf])
            ws.cell(row=ws.max_row, column=3).number_format = '#,##0.00'
            for i, q in enumerate((si, ac, -vt, aj, sf)):
                tot_qty[i] += q
                tot_val[i] += q * pmp

        ws.append(['', h['total'], '', *tot_qty])
        ws.append(['', h['total_value'], '', *tot_val])
        for row in ws[ws.max_row - 1], ws[ws.max_row]:
            for cell in row:
                cell.font = Font(bold=True)
        for cell in ws[ws.max_row]:
            if cell.column >= 4:
                cell.number_format = '#,##0'

        apply_table_borders(ws, min_row=8)
        fit_excel_columns(ws, min_row=8)

        response = HttpResponse(content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        response['Content-Disposition'] = 'attachment; filename="Balance_Stocks.xlsx"'; wb.save(response)
        return response

    def _get_valeur_stock_summary_data(self, valorisation, group_by=None):
        """Méthode interne pour calculer les agrégats de valeur de stock avec option de groupement.
        Optimisé : calculs faits en SQL pur au lieu d'itérer sur tous les produits."""
        from django.db.models import ExpressionWrapper, F, Sum
        from django.db.models.functions import Coalesce

        is_pmp = valorisation == 'ACHAT'
        price_field = F('pmp') if is_pmp else F('selling_price')
        base_qs = Produit.objects.filter(stock__gt=0, is_active=True)

        # 1. Totaux globaux
        totals = base_qs.aggregate(
            ttc=Coalesce(Sum(ExpressionWrapper(F('stock') * price_field, output_field=DecimalField())), Decimal(0))
        )
        total_ttc_global = totals['ttc'] or Decimal(0)

        # 2. Répartition par taux de TVA (en SQL)
        tva_breakdown = []
        for row in base_qs.values('tva').annotate(
            ttc=Coalesce(Sum(ExpressionWrapper(F('stock') * price_field, output_field=DecimalField())), Decimal(0))
        ).order_by('tva'):
            tva_rate = row['tva'] or Decimal(0)
            ttc = row['ttc'] or Decimal(0)
            if tva_rate > 0:
                ht_line = (ttc / (1 + tva_rate / Decimal(100))).quantize(Decimal('0.01'))
                tva_line = ttc - ht_line
            else:
                ht_line = ttc
                tva_line = Decimal(0)
            tva_breakdown.append({'rate': float(tva_rate), 'ht': ht_line, 'tva': tva_line, 'ttc': ttc})

        total_ht_global = sum(item['ht'] for item in tva_breakdown)
        total_tva_global = sum(item['tva'] for item in tva_breakdown)

        res = {
            'is_pmp': is_pmp,
            'type_valorisation': 'PMP' if is_pmp else 'VENTE',
            'total_ht': total_ht_global,
            'total_tva': total_tva_global,
            'total_ttc': total_ttc_global,
            'tva_breakdown': sorted(tva_breakdown, key=lambda x: x['rate']),
            'date': timezone.now()
        }

        # 3. Groupement par catégorie (TTC uniquement ; HT/TVA par groupe conservé à 0 — logique métier inchangée car le frontend n'affiche généralement que le TTC)
        if group_by in ['rayon', 'forme', 'groupe']:
            group_field = 'rayon__name' if group_by == 'rayon' else 'forme__nom' if group_by == 'forme' else 'groupe__nom'
            group_breakdown = []
            for row in base_qs.values(group_field).annotate(
                ttc=Coalesce(Sum(ExpressionWrapper(F('stock') * price_field, output_field=DecimalField())), Decimal(0))
            ).order_by('-ttc'):
                name = row[group_field] or "Non classé"
                ttc = row['ttc'] or Decimal(0)
                group_breakdown.append({'name': name, 'ht': Decimal(0), 'tva': Decimal(0), 'ttc': ttc})
            res['group_by'] = group_by
            res['group_breakdown'] = group_breakdown

        return res

    def _get_valeur_stock_pharmacie_data(self, valorisation='ACHAT', group_by=None):
        """
        Méthode interne pour calculer les agrégats de valeur de stock PHARMACIE uniquement
        (exclut les lots divers - cadeaux, voyages, etc.). Optimisé en SQL pur.
        """
        from django.db.models import ExpressionWrapper, F, Sum
        from django.db.models.functions import Coalesce

        is_pmp = valorisation == 'ACHAT'
        price_field = F('price_cost') if is_pmp else F('produit__selling_price')
        base_qs = StockLot.objects.filter(is_divers=False, quantity_remaining__gt=0)

        # 1. Totaux globaux
        totals = base_qs.aggregate(
            ttc=Coalesce(Sum(ExpressionWrapper(F('quantity_remaining') * price_field, output_field=DecimalField())), Decimal(0))
        )
        total_ttc_global = totals['ttc'] or Decimal(0)

        # 2. Répartition par taux de TVA
        tva_breakdown = []
        for row in base_qs.values('produit__tva').annotate(
            ttc=Coalesce(Sum(ExpressionWrapper(F('quantity_remaining') * price_field, output_field=DecimalField())), Decimal(0))
        ).order_by('produit__tva'):
            tva_rate = row['produit__tva'] or Decimal(0)
            ttc = row['ttc'] or Decimal(0)
            if tva_rate > 0:
                ht_line = (ttc / (1 + tva_rate / Decimal(100))).quantize(Decimal('0.01'))
                tva_line = ttc - ht_line
            else:
                ht_line = ttc
                tva_line = Decimal(0)
            tva_breakdown.append({'rate': float(tva_rate), 'ht': ht_line, 'tva': tva_line, 'ttc': ttc})

        total_ht_global = sum(item['ht'] for item in tva_breakdown)
        total_tva_global = sum(item['tva'] for item in tva_breakdown)

        res = {
            'is_pmp': is_pmp,
            'type_valorisation': 'PMP' if is_pmp else 'VENTE',
            'total_ht': total_ht_global,
            'total_tva': total_tva_global,
            'total_ttc': total_ttc_global,
            'tva_breakdown': sorted(tva_breakdown, key=lambda x: x['rate']),
            'date': timezone.now()
        }

        if group_by in ['rayon', 'forme', 'groupe']:
            group_field = 'produit__rayon__name' if group_by == 'rayon' else 'produit__forme__nom' if group_by == 'forme' else 'produit__groupe__nom'
            group_breakdown = []
            for row in base_qs.values(group_field).annotate(
                ttc=Coalesce(Sum(ExpressionWrapper(F('quantity_remaining') * price_field, output_field=DecimalField())), Decimal(0))
            ).order_by('-ttc'):
                name = row[group_field] or "Non classé"
                ttc = row['ttc'] or Decimal(0)
                group_breakdown.append({'name': name, 'ht': Decimal(0), 'tva': Decimal(0), 'ttc': ttc})
            res['group_by'] = group_by
            res['group_breakdown'] = group_breakdown

        return res

    @action(detail=False, methods=['get'])
    def valeur_stock_json(self, request):
        """
        Retourne les données de valorisation au format JSON pour l'impression frontend.
        
        Paramètres:
        - valorisation: 'ACHAT' (PMP) ou 'VENTE' (prix de vente)
        - group_by: 'rayon', 'forme', 'groupe' (optionnel)
        - type: 'tous' (défaut), 'pharmacie' (sans divers), 'divers' (lots divers uniquement)
        """
        valorisation = request.query_params.get('valorisation', 'ACHAT')
        group_by = request.query_params.get('group_by')
        stock_type = request.query_params.get('type', 'tous')
        
        if stock_type == 'pharmacie':
            data = self._get_valeur_stock_pharmacie_data(valorisation, group_by=group_by)
        elif stock_type == 'divers':
            data = self._get_valeur_stock_divers_data(valorisation)
        else:
            # Type 'tous' - comportement historique (tous les produits)
            data = self._get_valeur_stock_summary_data(valorisation, group_by=group_by)
        
        return Response(data)

    @action(detail=False, methods=['get'])
    def valeur_stock_pdf(self, request):
        """
        Génère un récapitulatif PDF (Legacy/Direct) de la valeur du stock.
        
        Paramètres:
        - valorisation: 'ACHAT' (PMP) ou 'VENTE' (prix de vente)
        - type: 'tous' (défaut), 'pharmacie' (sans divers), 'divers' (lots divers uniquement)
        """
        from api.pdf_utils import (
            draw_pharma_footer,
            draw_pharma_header,
            format_currency,
            get_pharma_styles,
            get_pharma_summary_table_style,
            get_pharma_table_style,
        )
        from api.utils_doclang import T, get_document_language

        lang = get_document_language()
        valorisation = request.query_params.get('valorisation', 'ACHAT')
        stock_type = request.query_params.get('type', 'tous')

        # Sélectionner la méthode de calcul selon le type
        if stock_type == 'pharmacie':
            data = self._get_valeur_stock_pharmacie_data(valorisation)
            type_suffix = T(lang, 'stock_type_pharmacie')
        elif stock_type == 'divers':
            data = self._get_valeur_stock_divers_data(valorisation)
            type_suffix = ""
        else:
            data = self._get_valeur_stock_summary_data(valorisation)
            type_suffix = ""

        is_pmp = data['is_pmp']

        log_audit(
            user=request.user,
            action=AuditLog.Action.EXPORT,
            model_name='Rapport',
            object_id=0,
            description=f"Export PDF récapitulatif valeur du stock ({valorisation}, type {stock_type})",
            details={
                'type': 'valeur_stock_pdf',
                'valorisation': valorisation,
                'stock_type': stock_type,
            },
            request=request,
        )

        # 2. Construction du PDF
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer, pagesize=A4, rightMargin=15*mm, leftMargin=15*mm, topMargin=45*mm, bottomMargin=20*mm
        )
        story = []
        styles = get_pharma_styles()

        story.append(Spacer(1, 5*mm))

        # --- Section 1: Récapitulatif Global ---
        type_label = T(lang, 'stock_type_label_pmp' if is_pmp else 'stock_type_label_vente')
        valo_label = T(lang, 'stock_valo_pmp' if is_pmp else 'stock_valo_vente')
        if stock_type == 'divers':
            doc_title = T(lang, 'stock_doc_title_divers', valo=valo_label)
        else:
            doc_title = T(lang, 'stock_doc_title', suffix=type_suffix, valo=valo_label)

        story.append(Paragraph(T(lang, 'stock_recap_title', label=type_label), styles['PharmaSubtitle']))
        story.append(Spacer(1, 3*mm))

        summary_data = [
            [T(lang, 'stock_col_methode'), T(lang, 'stock_col_montant')],
            [T(lang, 'stock_row_ht'), format_currency(data['total_ht'])],
            [T(lang, 'stock_row_tva'), format_currency(data['total_tva'])],
            [T(lang, 'stock_row_total', valo=valo_label), format_currency(data['total_ttc'])]
        ]
        
        t_summary = Table(summary_data, colWidths=[9*cm, 7*cm])
        t_summary.setStyle(get_pharma_summary_table_style())
        story.append(t_summary)
        
        story.append(Spacer(1, 12*mm))
        
        # --- Section 2: Répartition par TVA ---
        story.append(Paragraph(T(lang, 'stock_tva_title'), styles['PharmaSubtitle']))
        story.append(Spacer(1, 3*mm))

        tva_header = [
            T(lang, 'stock_col_taux_tva'),
            T(lang, 'stock_col_base_ht'),
            T(lang, 'stock_col_montant_tva'),
            T(lang, 'stock_col_total_reconstitue'),
        ]
        tva_data = [tva_header]
        
        for item in data['tva_breakdown']:
            tva_data.append([
                f"{item['rate']}%",
                format_currency(item['ht']),
                format_currency(item['tva']),
                format_currency(item['ttc'])
            ])
            
        t_tva = Table(tva_data, colWidths=[3.5*cm, 4*cm, 4*cm, 4.5*cm])
        t_tva.setStyle(get_pharma_table_style())
        story.append(t_tva)
        
        # --- Section 3: Notes ---
        story.append(Spacer(1, 20*mm))
        methode_desc = T(lang, 'stock_desc_pmp' if is_pmp else 'stock_desc_vente')
        story.append(Paragraph(T(lang, 'stock_note', desc=methode_desc), styles['PharmaSmall']))

        doc.build(
            story,
            onFirstPage=lambda c, d: (draw_pharma_header(c, d, title=doc_title, lang=lang), draw_pharma_footer(c, d, lang=lang)),
            onLaterPages=lambda c, d: (draw_pharma_header(c, d, title=doc_title, lang=lang), draw_pharma_footer(c, d, lang=lang))
        )
        
        suffix = "pmp" if is_pmp else "vente"
        filename = f"recap_valeur_{suffix}_{timezone.now().strftime('%Y%m%d_%H%M')}.pdf"
        response = HttpResponse(content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        response.write(buffer.getvalue())
        return response

    def _get_valeur_stock_divers_data(self, valorisation='ACHAT'):
        """
        Méthode interne pour calculer les agrégats de valeur de stock pour les lots divers uniquement.
        """
        is_pmp = valorisation == 'ACHAT'
        # produit__isnull=False : un lot divers sans produit n'a pas de prix de vente ni de TVA
        lots_divers = StockLot.objects.filter(is_divers=True, quantity_remaining__gt=0, produit__isnull=False).select_related('produit', 'produit__rayon')

        tva_map = {}
        rayon_map = {}
        details = []
        total_ttc_global = Decimal(0)
        total_ht_global = Decimal(0)
        total_tva_global = Decimal(0)

        for lot in lots_divers:
            if not lot.produit:
                continue
            qty = Decimal(str(lot.quantity_remaining))
            price_ttc = (lot.price_cost if is_pmp else lot.produit.selling_price) or Decimal(0)
            tva_rate = lot.produit.tva or Decimal(0)

            ttc_line = qty * price_ttc
            if tva_rate > 0:
                ht_line = (ttc_line / (1 + tva_rate / Decimal(100))).quantize(Decimal('0.01'))
                tva_line = ttc_line - ht_line
            else:
                ht_line = ttc_line
                tva_line = Decimal(0)

            total_ttc_global += ttc_line
            total_ht_global += ht_line
            total_tva_global += tva_line

            details.append({
                'lot_id': lot.id,
                'lot': lot.lot or '',
                'produit_id': lot.produit_id,
                'produit': lot.produit.name or lot.produit_nom or '',
                'rayon': lot.produit.rayon.name if lot.produit.rayon else None,
                'quantity': lot.quantity_remaining,
                'unit_price': float(price_ttc),
                'tva_rate': float(tva_rate),
                'ht': float(ht_line),
                'tva': float(tva_line),
                'ttc': float(ttc_line),
                'date_expiration': lot.date_expiration.isoformat() if lot.date_expiration else None,
            })
            
            # Groupement par TVA
            rate_key = str(float(tva_rate))
            if rate_key not in tva_map:
                tva_map[rate_key] = {'rate': float(tva_rate), 'ht': Decimal(0), 'tva': Decimal(0), 'ttc': Decimal(0)}
            tva_map[rate_key]['ht'] += ht_line
            tva_map[rate_key]['tva'] += tva_line
            tva_map[rate_key]['ttc'] += ttc_line
            
            # Groupement par rayon
            rayon_name = lot.produit.rayon.name if lot.produit.rayon else "Non classé"
            if rayon_name not in rayon_map:
                rayon_map[rayon_name] = {'name': rayon_name, 'ht': Decimal(0), 'tva': Decimal(0), 'ttc': Decimal(0)}
            rayon_map[rayon_name]['ht'] += ht_line
            rayon_map[rayon_name]['tva'] += tva_line
            rayon_map[rayon_name]['ttc'] += ttc_line
        
        return {
            'is_pmp': is_pmp,
            'type_valorisation': 'PMP' if is_pmp else 'VENTE',
            'total_ht': total_ht_global,
            'total_tva': total_tva_global,
            'total_ttc': total_ttc_global,
            'tva_breakdown': sorted(tva_map.values(), key=lambda x: x['rate']),
            'rayon_breakdown': sorted(rayon_map.values(), key=lambda x: x['ttc'], reverse=True),
            'details': sorted(details, key=lambda x: x['ttc'], reverse=True),
            'date': timezone.now()
        }

    @action(detail=False, methods=['get'])
    def valeur_stock_divers_json(self, request):
        """Retourne les données de valorisation des lots divers au format JSON."""
        valorisation = request.query_params.get('valorisation', 'ACHAT')
        data = self._get_valeur_stock_divers_data(valorisation)
        return Response(data)
