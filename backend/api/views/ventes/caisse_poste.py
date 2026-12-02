import logging
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from ...audit_helpers import log_audit
from ...audit_mixins import AuditedViewSetMixin
from ...models import AuditLog, Caisse, Facture, PosteCaisse, PosteVente
from ...serializers import (
    PosteCaisseSerializer,
    PosteVenteSerializer,
    SessionCaisseSerializer,
)
from ...utils.validation import (
    MAX_DECIMAL_12_2,
    parse_bool,
    parse_decimal,
    parse_id,
)

logger = logging.getLogger(__name__)


class PosteCaisseViewSet(AuditedViewSetMixin, viewsets.ModelViewSet):
    """
    API endpoint pour la gestion des caisses physiques (matériel).
    """
    queryset = PosteCaisse.objects.all()
    serializer_class = PosteCaisseSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter]
    search_fields = ['nom', 'code']

    def get_permissions(self):
        permission_classes = [IsAdminUser] if self.action in {'create', 'update', 'partial_update', 'destroy'} else [IsAuthenticated]
        return [permission() for permission in permission_classes]

    def update(self, request, *args, **kwargs):
        """Empêche la désactivation d'une caisse ayant un point de vente actif,
        ainsi que la désactivation de la dernière caisse active."""
        caisse = self.get_object()
        actif = request.data.get('actif')
        if actif in (False, 'false', 'False', 0, '0'):
            if caisse.postes_vente.filter(est_actif=True).exists():
                return Response(
                    {"detail": f"La caisse {caisse.nom} a un point de vente actif. Fermez-le avant de la désactiver."},
                    status=status.HTTP_400_BAD_REQUEST
                )
            autres_actives = PosteCaisse.objects.filter(actif=True).exclude(id=caisse.id).exists()
            if not autres_actives:
                return Response(
                    {"detail": f"Impossible de désactiver la caisse {caisse.nom} : c'est la dernière caisse active. Créez ou réactivez d'abord une autre caisse."},
                    status=status.HTTP_400_BAD_REQUEST
                )
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        kwargs['partial'] = True
        return self.update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        """Bloque la suppression si la caisse est en cours d'utilisation ou si
        des sessions historiques lui sont liées (FK CASCADE sur SessionCaisse
        effacerait l'historique). Les autres FK (PosteVente, Facture, audit)
        sont en SET_NULL : les enregistrements sont conservés, seul le lien
        vers la caisse est retiré."""
        caisse = self.get_object()

        if caisse.postes_vente.filter(est_actif=True).exists():
            return Response(
                {"detail": f"La caisse {caisse.nom} est utilisée par un point de vente actif. Fermez-le d'abord."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # SessionCaisse est un modèle legacy (managed=False) avec FK CASCADE :
        # si la table existe encore et contient des lignes, on refuse plutôt
        # que de perdre l'historique.
        try:
            has_legacy_sessions = caisse.sessions.exists()
        except Exception:
            # Fail-safe : si la vérification échoue (table legacy absente ou
            # erreur DB), on refuse la suppression plutôt que de risquer de
            # perdre l'historique (FK CASCADE sur SessionCaisse).
            logger.exception(
                "[PosteCaisse] Échec de vérification des sessions legacy pour la caisse %s — suppression refusée",
                caisse.pk,
            )
            has_legacy_sessions = True
        if has_legacy_sessions:
            return Response(
                {"detail": f"La caisse {caisse.nom} possède un historique de sessions : suppression impossible."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Ne jamais permettre de supprimer la dernière caisse active.
        if caisse.actif and not PosteCaisse.objects.filter(actif=True).exclude(id=caisse.id).exists():
            return Response(
                {"detail": f"Impossible de supprimer la caisse {caisse.nom} : c'est la dernière caisse active."},
                status=status.HTTP_400_BAD_REQUEST
            )

        return super().destroy(request, *args, **kwargs)


class PosteVenteViewSet(AuditedViewSetMixin, viewsets.ModelViewSet):
    """
    API endpoint pour la gestion des postes de vente (sessions logiques).
    """
    queryset = PosteVente.objects.all().select_related('caisse', 'vendeur')
    serializer_class = PosteVenteSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        permission_classes = [IsAdminUser] if self.action in {'create', 'update', 'partial_update', 'destroy'} else [IsAuthenticated]
        return [permission() for permission in permission_classes]

    @action(detail=False, methods=['get'])
    def actives(self, request):
        """Retourne les postes de vente actifs."""
        postes = self.get_queryset().filter(est_actif=True)
        serializer = self.get_serializer(postes, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='mes_actives')
    def mes_actives(self, request):
        """Retourne les postes de vente actifs de l'utilisateur courant."""
        postes = self.get_queryset().filter(est_actif=True, vendeur=request.user)
        serializer = self.get_serializer(postes, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='postes_caisses_disponibles')
    def postes_caisses_disponibles(self, request):
        """Retourne les caisses physiques qui n'ont pas de poste de vente actif."""
        caisses_actives = PosteVente.objects.filter(est_actif=True).values_list('caisse_id', flat=True)
        caisses = PosteCaisse.objects.filter(actif=True).exclude(id__in=caisses_actives)
        serializer = PosteCaisseSerializer(caisses, many=True)
        return Response(serializer.data)

    def create(self, request, *args, **kwargs):
        """Crée un point de vente (définition simple avec juste un nom)."""
        nom = request.data.get('nom')
        if not nom:
            return Response(
                {"detail": "Le nom du point de vente est obligatoire."},
                status=status.HTTP_400_BAD_REQUEST
            )
        poste = PosteVente.objects.create(nom=nom, est_actif=False)
        log_audit(
            user=request.user,
            action=AuditLog.Action.CREATE,
            model_name='PosteVente',
            object_id=poste.id,
            description=f"Création du point de vente « {poste.nom} »",
            details={'nom': poste.nom},
            request=request,
        )
        serializer = self.get_serializer(poste)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'], url_path='disponibles')
    def disponibles(self, request):
        """Retourne les points de vente non actifs (disponibles à l'ouverture).
        Un point de vente POS n'a pas de caisse physique assignée.
        Inclut aussi les postes fermés du user courant : un appareil épinglé
        (mobile/tablette) doit pouvoir réactiver SON poste après fermeture
        sans le confondre avec les définitions des autres vendeurs."""
        postes = self.get_queryset().filter(
            Q(vendeur__isnull=True) | Q(vendeur=request.user),
            est_actif=False,
            caisse__isnull=True,
        )
        serializer = self.get_serializer(postes, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='tous_postes')
    def tous_postes(self, request):
        """Retourne tous les points de vente (définitions sans caisse physique).
        Exclut les sessions de caisse créées via ouvrir (qui ont une caisse)."""
        postes = self.get_queryset().filter(caisse__isnull=True)
        serializer = self.get_serializer(postes, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path='activer')
    @transaction.atomic
    def activer(self, request, pk=None):
        """Active un point de vente (mode POS) pour l'utilisateur courant.
        Aucune caisse physique n'est assignée — le POS envoie les ventes
        vers la caisse ouverte par la caissière."""
        poste = self.get_object()
        if poste.est_actif:
            return Response(
                {"detail": f"Le point de vente {poste.nom} est déjà actif."},
                status=status.HTTP_400_BAD_REQUEST
            )
        # Un poste rattaché à une caisse physique est ouvert via `ouvrir`
        # (fond de caisse, clôture). L'activer en mode POS détacherait la
        # caisse et mélangerait les ventes avec les encaissements.
        if poste.caisse_id is not None:
            return Response(
                {"detail": f"Le point de vente {poste.nom} est rattaché à une caisse physique. Ouvrez-le depuis la caisse centrale."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Fermer uniquement les anciens postes POS actifs de l'utilisateur
        PosteVente.objects.filter(
            vendeur=request.user, est_actif=True, mode_pos=True
        ).update(
            est_actif=False, date_fermeture=timezone.now()
        )

        fond = request.data.get('fond_de_caisse')
        # Lève ValidationError (400) si non numérique, NaN/infini, négatif
        # ou hors borne du DecimalField(12, 2) de PosteVente.fond_de_caisse.
        fond_decimal = (
            parse_decimal(fond, field='fond_de_caisse',
                          min_value=Decimal(0), max_value=MAX_DECIMAL_12_2)
            if fond else None
        )

        poste.vendeur = request.user
        poste.fond_de_caisse = fond_decimal
        poste.est_actif = True
        poste.mode_pos = True
        poste.caisse = None  # POS n'a pas de caisse physique
        poste.date_ouverture = timezone.now()
        poste.date_fermeture = None
        poste.montant_total_encaisse = None
        poste.save()

        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='PosteVente',
            object_id=poste.id,
            description=f"Activation du point de vente « {poste.nom} » (mode POS) par {request.user.username}",
            details={
                'fond_de_caisse': float(fond_decimal) if fond_decimal else None,
            },
            request=request,
        )

        return Response(self.get_serializer(poste).data)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def ouvrir(self, request, pk=None):
        """Ouvre un poste de vente sur une caisse physique."""
        # parse_id lève ValidationError (400) : pk='abc' dans le filtre ORM
        # lèverait ValueError → 500.
        # select_for_update sur la caisse : deux ouvertures concurrentes sur la
        # même caisse physique sont sérialisées (le check "déjà utilisée" +
        # l'index unique partiel unique_active_poste_par_caisse en backstop).
        caisse = PosteCaisse.objects.select_for_update().filter(pk=parse_id(pk, field='pk')).first()
        if not caisse:
            return Response({"detail": "Caisse introuvable."}, status=status.HTTP_404_NOT_FOUND)
        if not caisse.actif:
            return Response(
                {"detail": f"La caisse {caisse.nom} est désactivée."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Vérifier si la caisse est déjà utilisée par un poste de vente actif
        actif = PosteVente.objects.filter(caisse=caisse, est_actif=True).first()
        if actif:
            vendeur = actif.vendeur.username if actif.vendeur else 'un utilisateur'
            return Response({
                "detail": f"La caisse {caisse.nom} est déjà utilisée par {vendeur}."
            }, status=status.HTTP_400_BAD_REQUEST)

        fond = request.data.get('fond_de_caisse')
        # Lève ValidationError (400) si non numérique, NaN/infini, négatif
        # ou hors borne du DecimalField(12, 2) de PosteVente.fond_de_caisse.
        fond_decimal = (
            parse_decimal(fond, field='fond_de_caisse',
                          min_value=Decimal(0), max_value=MAX_DECIMAL_12_2)
            if fond else None
        )

        # Fermer uniquement les anciens postes de caisse centrale (non-POS) de l'utilisateur
        PosteVente.objects.filter(
            vendeur=request.user,
            est_actif=True,
            mode_pos=False
        ).update(
            est_actif=False,
            date_fermeture=timezone.now()
        )

        try:
            # Savepoint : sans lui, une IntegrityError de l'index unique
            # partiel empoisonnerait toute la transaction englobante.
            with transaction.atomic():
                poste = PosteVente.objects.create(
                    nom=caisse.nom,
                    caisse=caisse,
                    vendeur=request.user,
                    fond_de_caisse=fond_decimal,
                    date_ouverture=timezone.now(),
                    est_actif=True,
                    mode_pos=False
                )
        except IntegrityError:
            # L'index unique partiel (1 poste actif max par caisse) a rejeté
            # l'insert — race résiduelle si le check ci-dessus n'a pas vu un
            # poste encore non commité. Même message métier que le check.
            actif = PosteVente.objects.filter(caisse=caisse, est_actif=True).select_related('vendeur').first()
            vendeur = actif.vendeur.username if actif and actif.vendeur else 'un utilisateur'
            return Response({
                "detail": f"La caisse {caisse.nom} est déjà utilisée par {vendeur}."
            }, status=status.HTTP_400_BAD_REQUEST)

        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='PosteVente',
            object_id=poste.id,
            description=f"Ouverture de la caisse « {caisse.nom} » par {request.user.username}",
            details={
                'poste_caisse_id': caisse.id,
                'fond_de_caisse': float(fond_decimal) if fond_decimal else None,
            },
            request=request,
        )

        return Response(self.get_serializer(poste).data)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def fermer(self, request, pk=None):
        """Ferme un poste de vente."""
        poste = self.get_object()
        # Verrou sur le poste : sérialise les fermetures concurrentes et fige
        # l'état pendant le check des ventes en attente.
        poste = PosteVente.objects.select_for_update().get(pk=poste.pk)
        if poste.vendeur_id != request.user.id and not request.user.is_superuser:
            return Response(
                {"detail": "Vous ne pouvez fermer que votre propre point de vente."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not poste.est_actif:
            return Response({
                "detail": f"Le point de vente {poste.nom} est déjà fermé."
            }, status=status.HTTP_400_BAD_REQUEST)

        # Vérifier si des ventes non réglées sont présentes
        ventes_non_reglees = Facture.objects.filter(
            poste_vente=poste,
            status__in=[Facture.Status.BROUILLON, Facture.Status.VALIDEE],
            is_active=True
        )
        if ventes_non_reglees.exists():
            count = ventes_non_reglees.count()
            return Response({
                "detail": f"Impossible de fermer : {count} vente(s) en attente de règlement."
            }, status=status.HTTP_400_BAD_REQUEST)

        # OPTIMISATION : définir paiements_qs une seule fois (était dupliqué)
        session_start = poste.date_ouverture or poste.created_at
        paiements_qs = Caisse.objects.filter(
            facture__poste_vente=poste,
            date_paiement__gte=session_start,
            statut='completee'
        ).exclude(mode_paiement__in=['en_compte', 'depot'])

        # Calculer le montant total encaissé
        montant_encaisse = paiements_qs.aggregate(total=Sum('montant'))['total'] or Decimal(0)

        poste.est_actif = False
        poste.date_fermeture = timezone.now()
        poste.montant_total_encaisse = montant_encaisse
        poste.save()

        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='PosteVente',
            object_id=poste.id,
            description=f"Fermeture du point de vente « {poste.nom} » par {request.user.username}",
            details={
                'poste_caisse_id': poste.caisse_id,
                'montant_encaisse': float(montant_encaisse),
                'fond_de_caisse': float(poste.fond_de_caisse) if poste.fond_de_caisse else 0,
            },
            request=request,
        )

        from api.models import PharmacySettings
        pharmacy_settings = PharmacySettings.objects.first()
        pharmacy_hide_setting = pharmacy_settings.hide_cash_totals if pharmacy_settings else False
        # parse_bool évite le piège bool("false") == True : le frontend envoie
        # un vrai booléen. Paramètre absent ou chaîne exotique → on retombe sur
        # le réglage pharmacie (comportement par défaut).
        hide_amounts = parse_bool(
            request.data.get('hide_amounts'), default=bool(pharmacy_hide_setting)
        )

        # Détails par mode de paiement
        details_par_mode = {}
        if not hide_amounts:
            for item in paiements_qs.values('mode_paiement').annotate(total=Sum('montant')):
                if item['total']:
                    details_par_mode[item['mode_paiement']] = float(item['total'])

        rapport = {
            'detail': f'Point de vente {poste.nom} fermé avec succès',
            'poste': {
                'id': poste.id,
                'nom': poste.nom,
                'caisse': poste.caisse.nom if poste.caisse else None,
                'code': poste.caisse.code if poste.caisse else None
            },
            'session': {
                'date_ouverture': poste.date_ouverture,
                'date_fermeture': poste.date_fermeture,
                'fond_de_caisse': float(poste.fond_de_caisse) if poste.fond_de_caisse else 0,
                'montant_encaisse': float(montant_encaisse) if not hide_amounts else None,
                'montant_theorique': float((poste.fond_de_caisse or Decimal(0)) + montant_encaisse) if not hide_amounts else None,
                'montant_masque': hide_amounts
            },
            'transactions': {
                'total': paiements_qs.values('facture').distinct().count(),
                'montant_total': float(montant_encaisse) if not hide_amounts else None
            },
            'details_par_mode': details_par_mode if not hide_amounts else {},
            'hide_amounts': hide_amounts
        }

        return Response(rapport)

    @action(detail=False, methods=['get'], url_path='recap_session')
    def recap_session(self, request):
        """Retourne les totaux en temps réel par mode de paiement pour le poste de vente actif.
        
        Recherche dans l'ordre:
        1. PosteVente actif du user courant
        2. Si poste_caisse passé en paramètre, PosteVente actif lié à cette caisse
        3. Tous les PosteVente actifs avec caisse physique (la caissière)
        4. Si superuser, tous les PosteVente actifs
        """
        # Id invalide ('abc') → 400 au lieu de ValueError → 500 dans le filtre ORM.
        poste_caisse_id = parse_id(
            request.query_params.get('poste_caisse'),
            field='poste_caisse', required=False
        )

        # 1. PosteVente actif du user courant
        poste = PosteVente.objects.filter(
            vendeur=request.user,
            est_actif=True
        ).select_related('caisse').first()

        # 2. Si on a un poste_caisse spécifié, chercher le PosteVente actif sur cette caisse
        if not poste and poste_caisse_id:
            poste = PosteVente.objects.filter(
                caisse_id=poste_caisse_id,
                est_actif=True
            ).select_related('caisse').first()

        # 3. Si toujours rien, chercher tous les PosteVente actifs avec caisse physique
        if not poste:
            postes = list(PosteVente.objects.filter(
                est_actif=True,
                caisse__isnull=False
            ).select_related('caisse'))
            
            # 4. Fallback superuser: tous les postes actifs
            if not postes and request.user.is_superuser:
                postes = list(PosteVente.objects.filter(est_actif=True).select_related('caisse'))
            
            if not postes:
                return Response({'has_session': False})

            fond_total = sum(Decimal(str(p.fond_de_caisse)) for p in postes if p.fond_de_caisse)
            postes_noms = [p.nom for p in postes]

            filtre_postes = Q()
            for p in postes:
                # Même critère que la clôture : l'encaissement appartient à la
                # caisse via facture.poste_caisse (ventes envoyées depuis un
                # poste sans caisse — web centralisé, app mobile). Attribution
                # unique : le critère poste_vente ne retient que les paiements
                # non routés vers une caisse (sinon la vente PDA serait comptée
                # dans le ruban du vendeur ET dans celui de la caisse).
                q = Q(facture__poste_vente=p, facture__poste_caisse__isnull=True)
                if p.caisse_id:
                    q |= Q(facture__poste_caisse_id=p.caisse_id)
                if p.date_ouverture:
                    q &= Q(date_paiement__gte=p.date_ouverture)
                filtre_postes |= q

            paiements_qs = Caisse.objects.filter(
                filtre_postes,
                statut='completee'
            ).exclude(mode_paiement__in=['en_compte', 'depot'])

            agg = paiements_qs.aggregate(total=Sum('montant'), count=Count('facture', distinct=True))
            total_general = agg['total'] or Decimal(0)
            nb_transactions = agg['count'] or 0

            details = {}
            for item in paiements_qs.values('mode_paiement').annotate(total=Sum('montant')):
                if item['total']:
                    details[item['mode_paiement']] = float(item['total'])

            date_ouverture = min(
                (p.date_ouverture for p in postes if p.date_ouverture),
                default=None,
            )
            poste_nom = ' + '.join(postes_noms) if len(postes_noms) > 1 else postes_noms[0]

            return Response({
                'has_session': True,
                'poste_nom': poste_nom,
                'date_ouverture': date_ouverture,
                'fond_de_caisse': float(fond_total),
                'total_encaisse': float(total_general),
                'total_avec_fond': float(total_general + fond_total),
                'nb_transactions': nb_transactions,
                'details_par_mode': details,
            })

        if not poste:
            return Response({'has_session': False})

        # Attribution unique identique à la branche multi-postes : les ventes
        # routées vers une caisse (poste_caisse renseigné) ne sont comptées que
        # dans le ruban du poste propriétaire de cette caisse.
        filtre = Q(facture__poste_vente=poste, facture__poste_caisse__isnull=True)
        if poste.caisse_id:
            filtre |= Q(facture__poste_caisse_id=poste.caisse_id)
        paiements = Caisse.objects.filter(filtre, statut='completee')
        if poste.date_ouverture:
            paiements = paiements.filter(date_paiement__gte=poste.date_ouverture)
        paiements = paiements.exclude(mode_paiement__in=['en_compte', 'depot'])

        # OPTIMISATION : total + count en UNE seule requête agrégée
        agg = paiements.aggregate(total=Sum('montant'), count=Count('facture', distinct=True))
        total_general = agg['total'] or Decimal(0)
        nb_transactions = agg['count'] or 0

        modes_data = paiements.values('mode_paiement').annotate(total=Sum('montant'))
        details = {
            item['mode_paiement']: float(item['total'])
            for item in modes_data
            if item['total']
        }
        fond = Decimal(str(poste.fond_de_caisse)) if poste.fond_de_caisse else Decimal(0)

        return Response({
            'has_session': True,
            'poste_nom': poste.nom,
            'date_ouverture': poste.date_ouverture,
            'fond_de_caisse': float(fond),
            'total_encaisse': float(total_general),
            'total_avec_fond': float(total_general + fond),
            'nb_transactions': nb_transactions,
            'details_par_mode': details,
        })

    @action(detail=True, methods=['post'], url_path='forcer-fermeture')
    @transaction.atomic
    def forcer_fermeture(self, request, pk=None):
        """Force la fermeture d'un poste de vente bloqué (admin uniquement)."""
        if not (request.user.is_superuser or request.user.is_staff):
            return Response(
                {"detail": "Action réservée aux administrateurs."},
                status=status.HTTP_403_FORBIDDEN
            )

        poste = self.get_object()
        etait_actif = poste.est_actif
        montant_encaisse = Decimal(0)

        if poste.est_actif:
            if poste.date_ouverture:
                montant_encaisse = Caisse.objects.filter(
                    facture__poste_vente=poste,
                    date_paiement__gte=poste.date_ouverture
                ).aggregate(total=Sum('montant'))['total'] or Decimal(0)
            else:
                montant_encaisse = Decimal(0)
            poste.est_actif = False
            poste.date_fermeture = timezone.now()
            poste.montant_total_encaisse = montant_encaisse
            poste.save()

        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='PosteVente',
            object_id=poste.id,
            description=f"Fermeture forcée du point de vente « {poste.nom} » par {request.user.username} (admin)",
            details={
                'etait_actif': etait_actif,
                'vendeur_id': poste.vendeur_id,
                'montant_encaisse': float(poste.montant_total_encaisse or 0),
            },
            request=request,
        )

        return Response({
            'detail': f'Le point de vente {poste.nom} a été fermé forcément.',
        })


class SessionCaisseViewSet(viewsets.ReadOnlyModelViewSet):
    """
    API endpoint en lecture seule pour consulter l'historique des sessions de caisse.
    """
    queryset = PosteVente.objects.all().select_related('caisse', 'vendeur')
    serializer_class = SessionCaisseSerializer
    permission_classes = [IsAuthenticated]

    @action(detail=False, methods=['get'])
    def actives(self, request):
        sessions = self.get_queryset().filter(est_actif=True)
        serializer = self.get_serializer(sessions, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def mes_sessions(self, request):
        sessions = self.get_queryset().filter(vendeur=request.user)
        serializer = self.get_serializer(sessions, many=True)
        return Response(serializer.data)
