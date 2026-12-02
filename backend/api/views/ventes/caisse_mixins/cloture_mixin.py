"""Mixin pour l'action de clôture de caisse (cloturer).
"""
import logging
import math
from decimal import Decimal, InvalidOperation

from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import DecimalField, F, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from ....audit_helpers import log_audit
from ....idempotency import idempotent_action
from ....models import AuditLog, Caisse, ClotureCaisse, MouvementCaisse
from ....utils.responses import error_response
from ...rapports.tz_utils import parse_api_datetime as _parse_iso_datetime

logger = logging.getLogger(__name__)


class CaisseClotureMixin:
    """Action de clôture de caisse pour CaisseViewSet."""

    @action(detail=False, methods=['post'], url_path='cloturer')
    @idempotent_action
    @transaction.atomic
    def cloturer(self, request):
        if not request.user.is_superuser and not getattr(getattr(request.user, 'profile', None), 'can_close_cash', False):
            return Response({'detail': 'Seul le superuser ou un utilisateur disposant d’une délégation nominative peut clôturer une caisse.'}, status=status.HTTP_403_FORBIDDEN)
        montant_reel = request.data.get('montant_reel')
        if montant_reel is None:
            return Response({'detail': 'Le montant réel est requis.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            montant_reel = Decimal(str(montant_reel))
        except (ValueError, TypeError, InvalidOperation):
            return Response({'detail': 'Montant invalide.'}, status=status.HTTP_400_BAD_REQUEST)
        # Decimal('NaN')/Infinity passent le cast mais font planter les calculs
        # (InvalidOperation) et les montants négatifs n'ont pas de sens métier.
        # La borne haute correspond au DecimalField(12, 2) de ClotureCaisse.
        if not montant_reel.is_finite() or montant_reel < 0 or montant_reel > Decimal('9999999999.99'):
            return Response({'detail': 'Montant invalide.'}, status=status.HTTP_400_BAD_REQUEST)

        # Billetage (détail des coupures comptées) — optionnel
        billetage = request.data.get('billetage')
        if billetage is not None and not self._est_billetage_valide(billetage):
            billetage = None

        date_debut = request.data.get('date_debut')
        date_fin = request.data.get('date_fin')
        user_id = request.data.get('user_id')
        poste_caisse_id = request.data.get('poste_caisse_id')

        # user_id / poste_caisse_id doivent être numériques : un string arbitraire
        # lèverait ValueError dans les requêtes ORM (get/filter) → 500.
        try:
            user_id = self._parse_id_ou_none(user_id)
        except (ValueError, TypeError):
            return Response({'detail': 'Identifiant de caissier invalide.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            poste_caisse_id = self._parse_id_ou_none(poste_caisse_id)
        except (ValueError, TypeError):
            return Response({'detail': 'Identifiant de poste de caisse invalide.'}, status=status.HTTP_400_BAD_REQUEST)

        start_date = None
        end_date = None

        if date_debut:
            start_date = _parse_iso_datetime(date_debut)
            if start_date is None:
                logger.error(f"Error parsing date_debut {date_debut}")
                return Response({'detail': 'Date de début invalide.'}, status=status.HTTP_400_BAD_REQUEST)

        if date_fin:
            # end_of_day=True : une date seule (YYYY-MM-DD) borne à 23:59:59 —
            # une borne à 00:00 exclurait tout le jour de fin des filtres __lte.
            end_date = _parse_iso_datetime(date_fin, end_of_day=True)
            if end_date is None:
                logger.error(f"Error parsing date_fin {date_fin}")
                return Response({'detail': 'Date de fin invalide.'}, status=status.HTTP_400_BAD_REQUEST)

        # Une clôture ne peut pas s'étendre dans le futur : si date_fin est
        # absente (clôture « maintenant ») ou dépasse l'instant présent (jour
        # en cours borné à 23:59:59 par toApiDateEnd côté frontend), on retient
        # l'instant réel de la clôture. Une journée passée garde son 23:59:59
        # (fin de période légitime).
        now_local = timezone.now()
        if end_date is None or end_date > now_local:
            end_date = now_local

        transactions = Caisse.objects.filter(statut='completee').exclude(mode_paiement__in=['en_compte', 'depot'])
        if not user_id:
            return Response({'detail': 'Veuillez sélectionner un caissier spécifique pour clôturer.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            # select_for_update : sérialise les clôtures d'un même caissier —
            # deux appels concurrents ne peuvent plus passer ensemble le check
            # de doublon et créer deux ClotureCaisse sur la même période.
            # Toutes les lectures dépendantes (last_cloture → start_date,
            # agrégats) doivent se faire APRÈS le verrou : sinon le second
            # appel travaillerait sur l'état d'avant la clôture concurrente.
            target_user = User.objects.select_for_update().get(id=user_id)
        except User.DoesNotExist:
            return Response({'detail': 'Caissier introuvable.'}, status=status.HTTP_400_BAD_REQUEST)

        if not start_date:
            # FIX: Filtrer la dernière clôture par user_id pour éviter de mélanger les caissiers
            last_cloture = ClotureCaisse.objects.filter(user_id=user_id).order_by('-date').first()
            # Repartir de date_fin (borne haute des paiements comptés) et non de
            # `date` (timestamp de création, légèrement postérieur) : un paiement
            # encaissé entre end_date et le commit de la clôture précédente
            # retomberait sinon dans un trou permanent entre les deux périodes.
            start_date = (last_cloture.date_fin or last_cloture.date) if last_cloture else None

        # Vérifier qu'il n'existe pas déjà une clôture couvrant cette même période
        # AVANT toute écriture (mouvements manuels) : un retour d'erreur dans le
        # bloc @transaction.atomic commiterait sinon les mouvements créés.
        # On utilise des inégalités strictes pour ne pas bloquer deux clôtures
        # journalières contiguës (fin de J = début de J+1 à 00:00).
        # NULL côté borne basse = -infini (clôture « depuis le début ») :
        # l'ignorer raterait les doublons sur les premières clôtures créées
        # sans date_debut. À l'inverse, un date_fin NULL ne bloque rien —
        # des enregistrements historiques peuvent en porter un, et le
        # traiter comme +infini bloquerait toute clôture future du caissier.
        doublon_qs = ClotureCaisse.objects.filter(user=target_user)
        if start_date:
            doublon_qs = doublon_qs.filter(date_fin__gt=start_date)
        if end_date:
            doublon_qs = doublon_qs.filter(Q(date_debut__lt=end_date) | Q(date_debut__isnull=True))
        else:
            doublon_qs = doublon_qs.filter(Q(date_debut__lt=timezone.now()) | Q(date_debut__isnull=True))
        existing = doublon_qs.order_by('-date').first()
        if existing:
            return error_response({
                'detail': f'Une clôture existe déjà pour cette période (#{existing.pk} du {existing.date.strftime("%d/%m/%Y %H:%M")}). Veuillez choisir une autre plage de dates.',
                'existing_cloture_id': existing.pk,
            }, status.HTTP_409_CONFLICT)

        transactions = transactions.filter(user_id=user_id)
        # Fenêtre ]start, end] : la borne basse est exclusive — un paiement
        # tombant exactement sur date_fin d'une clôture appartient à celle-ci
        # et ne doit pas être recompté dans la suivante.
        if start_date:
            transactions = transactions.filter(date_paiement__gt=start_date)
        if end_date:
            transactions = transactions.filter(date_paiement__lte=end_date)
        if poste_caisse_id:
            transactions = transactions.filter(facture__poste_caisse_id=poste_caisse_id)

        # Filtre pour exclure les montants de recouvrement du calcul de clôture journalière
        # NOTE : On n'exclut PLUS le type PROFESSIONNEL ici, car s'ils paient en espèces,
        # l'argent est bien dans la caisse physique du vendeur.
        recouvrement_q = Q(mode_paiement='recouvrement') | Q(reference__icontains='[RECOUV]')
        paiements_sales = transactions.exclude(recouvrement_q)

        # OPTIMISATION : ventes + recouvrement en UNE seule requête agrégée
        ventes_recouv_agg = transactions.aggregate(
            total_ventes=Coalesce(Sum('montant', filter=~recouvrement_q), Value(0, output_field=DecimalField())),
            total_recouv=Coalesce(Sum('montant', filter=recouvrement_q), Value(0, output_field=DecimalField())),
        )
        total_ventes = ventes_recouv_agg['total_ventes']
        # Global breakdown par mode (Ventes + Recouvrements)
        modes_globaux = transactions.exclude(mode_paiement__in=['en_compte', 'depot']).values('mode_paiement').annotate(total=Sum('montant'))
        details = {item['mode_paiement']: float(-item['total'] if item['mode_paiement'] == 'coupon' else item['total']) for item in modes_globaux}

        # FIX: Filtrer les mouvements par user_id pour éviter de mélanger les caissiers
        mouvements = MouvementCaisse.objects.all()
        # Même convention ]start, end] que pour les paiements — les mouvements
        # manuels datés end_date d'une clôture ne sont pas recomptés ensuite.
        if start_date:
            mouvements = mouvements.filter(date__gt=start_date)
        if end_date:
            mouvements = mouvements.filter(date__lte=end_date)
        if user_id:
            mouvements = mouvements.filter(user_id=user_id)
        # FIX: scoper par poste de caisse quand il est fourni — sinon une
        # sortie saisie sur la caisse B se retrouve dans la clôture de la
        # caisse A. Les mouvements sans poste (dépôts client, écritures
        # antérieures au champ) restent comptés : ils ne sont attribuables
        # à aucune autre caisse.
        if poste_caisse_id:
            mouvements = mouvements.filter(
                Q(poste_caisse_id=poste_caisse_id) | Q(poste_caisse__isnull=True)
            )

        # OPTIMISATION : ENTREE + SORTIE en UNE seule requête agrégée
        moves_agg = mouvements.aggregate(
            entrees=Coalesce(Sum('montant', filter=Q(type='ENTREE')), Value(0, output_field=DecimalField())),
            sorties=Coalesce(Sum('montant', filter=Q(type='SORTIE')), Value(0, output_field=DecimalField())),
        )
        total_entrees = moves_agg['entrees']
        total_sorties = moves_agg['sorties']
        # total_ventes inclut déjà tous les modes (espèces, carte, mobile...) hors recouvrement

        # Calcul du CA Divers
        from ....models import FactureProduitAllocation
        facture_ids = paiements_sales.values('facture_id')
        allocations_diverses = FactureProduitAllocation.objects.filter(
            facture_produit__facture_id__in=facture_ids,
            stock_lot__is_divers=True
        )
        total_ca_divers = allocations_diverses.aggregate(
            ca_div=Sum(F('quantity') * F('selling_price'), output_field=DecimalField())
        )['ca_div'] or Decimal('0.00')
        total_ca_pharmacie = total_ventes - total_ca_divers

        # Récupérer le fond de caisse du dernier poste de vente du caissier
        from ....models import PosteVente
        poste_qs = PosteVente.objects.filter(vendeur=target_user)
        if poste_caisse_id:
            poste_qs = poste_qs.filter(caisse_id=poste_caisse_id)
        last_poste = poste_qs.order_by('-date_ouverture').first()
        fond_de_caisse = Decimal(str(last_poste.fond_de_caisse)) if last_poste and last_poste.fond_de_caisse else Decimal('0.00')

        # Créer les mouvements manuels envoyés par le frontend
        # Chaque item est validé strictement : le frontend n'envoie que des items
        # complets ({motif, montant > 0, type ENTREE|SORTIE}) — toute donnée
        # non conforme est donc suspecte et rejetée en 400.
        mouvements_manuels_data = request.data.get('mouvements_manuels', [])
        if not isinstance(mouvements_manuels_data, list):
            return Response({'detail': 'Format des mouvements manuels invalide.'}, status=status.HTTP_400_BAD_REQUEST)
        logger.info(f"[CLOTURE] Mouvements manuels reçus pour user={user_id}: {mouvements_manuels_data}")
        mouvements_crees = []
        mouvements_to_create = []
        for mv in mouvements_manuels_data:
            if not isinstance(mv, dict):
                return Response({'detail': 'Mouvement manuel invalide.'}, status=status.HTTP_400_BAD_REQUEST)
            try:
                montant_mv = Decimal(str(mv.get('montant', 0)))
            except (ValueError, TypeError, InvalidOperation):
                return Response({'detail': 'Montant de mouvement manuel invalide.'}, status=status.HTTP_400_BAD_REQUEST)
            if not montant_mv.is_finite() or montant_mv <= 0 or montant_mv > Decimal('9999999999.99'):
                return Response({'detail': 'Montant de mouvement manuel invalide.'}, status=status.HTTP_400_BAD_REQUEST)
            type_mv = mv.get('type', 'SORTIE')
            if type_mv not in ('ENTREE', 'SORTIE'):
                return Response({'detail': 'Type de mouvement manuel invalide.'}, status=status.HTTP_400_BAD_REQUEST)
            motif_mv = mv.get('motif')
            if not isinstance(motif_mv, str) or not motif_mv.strip():
                return Response({'detail': 'Motif de mouvement manuel requis.'}, status=status.HTTP_400_BAD_REQUEST)
            motif_mv = motif_mv.strip()[:200]
            logger.info(f"[CLOTURE] Traitement mouvement: montant={montant_mv}, motif={motif_mv}, type={type_mv}")
            mouvements_to_create.append(MouvementCaisse(
                type=type_mv,
                montant=montant_mv,
                motif=motif_mv,
                user=target_user,
                poste_caisse_id=poste_caisse_id,
                date=end_date or timezone.now()
            ))
        # OPTIMISATION : bulk_create au lieu de N create() individuels
        if mouvements_to_create:
            mouvements_crees = MouvementCaisse.objects.bulk_create(mouvements_to_create)
            for m in mouvements_crees:
                logger.info(f"[CLOTURE] Mouvement créé id={m.pk}, type={m.type}, montant={m.montant}, user={m.user_id}")

        # Recalculer les totaux avec les mouvements manuels créés
        if mouvements_crees:
            mouvements = MouvementCaisse.objects.all()
            if start_date:
                mouvements = mouvements.filter(date__gt=start_date)
            if end_date:
                mouvements = mouvements.filter(date__lte=end_date)
            if user_id:
                mouvements = mouvements.filter(user_id=user_id)
            if poste_caisse_id:
                mouvements = mouvements.filter(
                    Q(poste_caisse_id=poste_caisse_id) | Q(poste_caisse__isnull=True)
                )
            moves_agg = mouvements.aggregate(
                entrees=Coalesce(Sum('montant', filter=Q(type='ENTREE')), Value(0, output_field=DecimalField())),
                sorties=Coalesce(Sum('montant', filter=Q(type='SORTIE')), Value(0, output_field=DecimalField())),
            )
            total_entrees = moves_agg['entrees']
            total_sorties = moves_agg['sorties']

        # Vérifier s'il y a au moins un mouvement (ventes, mouvements existants ou manuels)
        # NB : ce retour ne peut arriver qu'avec mouvements_crees vide — les
        # éventuels mouvements manuels ne sont donc jamais commités en vain.
        if total_ventes == 0 and total_entrees == 0 and total_sorties == 0 and not mouvements_crees:
             return error_response('Impossible de clôturer : aucun mouvement détecté depuis la dernière clôture.', status.HTTP_400_BAD_REQUEST)

        # recouv_total déjà calculé via ventes_recouv_agg (1 requête au lieu de 2)
        recouv_total = ventes_recouv_agg['total_recouv']

        # Le montant théorique est TOUJOURS calculé côté serveur.
        # 'montant_theorique_frontend' envoyé par le client est volontairement
        # ignoré : sinon un caissier pourrait envoyer montant_theorique = montant_reel
        # et masquer un écart de caisse (vol).
        total_theorique = fond_de_caisse + total_ventes + total_entrees - total_sorties
        ecart = montant_reel - total_theorique

        # type: ignore[index] - details is a mixed dict[str, Any] for API response
        details['__meta__'] = {  # type: ignore[index]
            'total_ventes': float(total_ventes),
            'total_recouvrement_especes': float(recouv_total),
            'total_entrees': float(total_entrees),
            'total_sorties': float(total_sorties),
            'total_ca_divers': float(total_ca_divers),
            'total_ca_pharmacie': float(total_ca_pharmacie),
            'fond_de_caisse': float(fond_de_caisse)
        }

        mouvements_list = []
        for m in mouvements.select_related('user'):
            mouvements_list.append({'type': m.type, 'montant': float(m.montant), 'motif': m.motif, 'user_nom': m.user.get_full_name() or m.user.username if m.user else "Inconnu", 'date': m.date.isoformat()})
        # type: ignore[index] - details is a mixed dict[str, Any] for API response
        details['mouvements_audit'] = mouvements_list  # type: ignore[index]

        cloture = ClotureCaisse.objects.create(
            montant_reel=montant_reel, montant_theorique=total_theorique, ecart_caisse=ecart,
            total_ventes=total_ventes, total_entrees=total_entrees, total_sorties=total_sorties,
            details_paiement=details, date_debut=start_date, date_fin=end_date,
            user=target_user, cloture_par=request.user if request.user.is_authenticated else None,
            poste_caisse_id=poste_caisse_id,
            billetage=billetage if billetage is not None else {}
        )

        # Archive immuable du relevé des ventes : figée maintenant pour que les
        # réimpressions restent identiques même si les factures/produits sont
        # modifiés ensuite. Ne doit jamais bloquer la clôture (build_snapshot
        # retourne None en cas d'échec — repli sur le calcul en direct).
        from ..cloture_ventes_report import build_snapshot
        snapshot = build_snapshot(cloture)
        if snapshot is not None:
            cloture.ventes_snapshot = snapshot
            cloture.save(update_fields=['ventes_snapshot'])
        else:
            logger.warning('[CLOTURE] Snapshot des ventes non construit pour la clôture %s', cloture.pk)

        # Fermer le poste de vente s'il est encore actif
        if last_poste and not last_poste.date_fermeture:
            last_poste.date_fermeture = timezone.now()
            last_poste.est_actif = False
            last_poste.save(update_fields=['date_fermeture', 'est_actif'])

        log_audit(user=request.user, action=AuditLog.Action.CLOTURE_CAISSE, model_name='ClotureCaisse', object_id=cloture.pk,  # type: ignore[attr-defined]
            description=f"Clôture de caisse: Théorique={total_theorique:.0f}F, Réel={montant_reel:.0f}F, Écart={ecart:+.0f}F (tous modes)",
            details={'theorique': float(total_theorique), 'reel': float(montant_reel), 'ecart': float(ecart), 'ventes': float(total_ventes), 'entrees': float(total_entrees), 'sorties': float(total_sorties), 'fond_de_caisse': float(fond_de_caisse)},
            request=request
        )

        # Réponse structurée pour matcher l'attente du frontend
        cloture_data = {
            'id': cloture.pk,
            'date': cloture.date.isoformat(),
            'montant_reel': float(montant_reel),
            'montant_theorique': float(total_theorique),
            'ecart_caisse': float(ecart),
            'total_ventes': float(total_ventes),
            'total_entrees': float(total_entrees),
            'total_sorties': float(total_sorties),
            'total_ca_divers': float(total_ca_divers),
            'total_ca_pharmacie': float(total_ca_pharmacie),
            'fond_de_caisse': float(fond_de_caisse),
            'date_debut': start_date.isoformat() if start_date else None,
            'date_fin': end_date.isoformat() if end_date else None,
            'details': details,
            'billetage': cloture.billetage or {},
            'user': target_user.get_full_name() or target_user.username,
            'mouvements_manuels': [
                {'type': m.type, 'montant': float(m.montant), 'motif': m.motif}
                for m in mouvements_crees
            ]
        }

        return Response({'status': 'success', 'cloture': cloture_data})  # type: ignore[attr-defined]

    @staticmethod
    def _parse_id_ou_none(value):
        """Cast un identifiant en int. Retourne None si absent/vide,
        lève ValueError/TypeError si non numérique (→ 400 côté appelant)."""
        if value in (None, ''):
            return None
        if isinstance(value, bool):
            raise ValueError('Identifiant booléen non accepté')
        return int(value)

    @staticmethod
    def _est_billetage_valide(data):
        """Valide le billetage (descriptif des coupures) : dict ≤ 50 clés dont
        les valeurs sont des nombres finis ≥ 0, ou des dicts imbriqués
        (1 niveau, ex: billets/pièces) respectant la même règle."""
        def _nombre_ok(v):
            return (
                isinstance(v, (int, float))
                and not isinstance(v, bool)
                and math.isfinite(v)
                and v >= 0
            )
        if not isinstance(data, dict) or len(data) > 50:
            return False
        return all(
            _nombre_ok(v)
            or (isinstance(v, dict) and len(v) <= 50 and all(_nombre_ok(x) for x in v.values()))
            for v in data.values()
        )
