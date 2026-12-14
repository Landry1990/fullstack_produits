import hashlib
import math
import re
import time

from django.core.cache import caches
from django.core.cache.backends.dummy import DummyCache
from rest_framework.exceptions import APIException, Throttled
from rest_framework import filters, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle


class LoginRateThrottle(AnonRateThrottle):
    scope = 'login'
    THROTTLE_RATES = {'login': '5/min'}


class SudoRateThrottle(UserRateThrottle):
    """Throttle renforcé pour le mode sudo (verify_password)."""
    scope = 'sudo'
    THROTTLE_RATES = {'sudo': '5/min'}


class SudoIPRateThrottle(SudoRateThrottle):
    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': f'ip:{self.get_ident(request)}'}


class PasswordChangeRateThrottle(UserRateThrottle):
    """
    Anti-bruteforce sur change-my-password (on teste l'ancien mot de passe).
    UserRateThrottle (et non AnonRateThrottle) : l'endpoint exige un user
    authentifié, AnonRateThrottle ne s'appliquerait jamais.
    """
    scope = 'password_change'
    THROTTLE_RATES = {'password_change': '5/min'}


class LoginOptionsRateThrottle(AnonRateThrottle):
    """Throttle pour login_options : limite l'énumération de usernames."""
    scope = 'login_options'
    THROTTLE_RATES = {'login_options': '10/min'}

from django.contrib.auth.models import User
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend

from ..audit_helpers import log_audit
from ..audit_mixins import AuditedViewSetMixin
from ..centralized_configs import BaseViewSetConfig, StandardResultsSetPagination
from ..models import AuditLog, Facture, FactureProduit, GroupePermissions, Profile, Team, UserDailySession
from ..utils.dates import day_start
from ..utils.validation import parse_date_param, parse_int
from ..serializers import ProfileSerializer as UserProfileSerializer
from ..serializers import TeamSerializer, UserSerializer
from ..serializers.users import GroupePermissionsSerializer


def auto_close_old_sessions(user=None):
    """
    Closes any unclosed sessions from previous days.
    If user is provided, only closes sessions for that user.
    """
    import datetime
    today = datetime.date.today()
    
    # We use a separate import here to avoid circular dependencies if any
    from ..models import UserDailySession
    
    query = UserDailySession.objects.filter(date__lt=today, last_logout__isnull=True)
    if user:
        query = query.filter(user=user)
        
    for session in query:
        # Set logout to 23:59:59 of that day
        # Use naive datetime since USE_TZ is False
        end_of_day = datetime.datetime.combine(session.date, datetime.time.max)
        session.last_logout = end_of_day
        session.save()

class LoginProtectionUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = 'Connexion temporairement indisponible. Veuillez réessayer plus tard.'
    default_code = 'login_protection_unavailable'


def login_failure_guard(request, *, failed=False, reset=False):
    ident = LoginRateThrottle().get_ident(request)
    key = 'login_failures:' + hashlib.sha256(ident.encode()).hexdigest()
    try:
        backend = caches['default']
        if isinstance(backend, DummyCache):
            raise LoginProtectionUnavailable()
        if reset:
            backend.delete_many([key, key + ':until'])
            return
        if failed:
            if backend.add(key, 1, timeout=3600):
                failures = 1
            else:
                try:
                    failures = backend.incr(key)
                except ValueError:
                    if not backend.add(key, 1, timeout=3600):
                        raise LoginProtectionUnavailable()
                    failures = 1
            if failures >= 10:
                delay = min(900, 30 * 2 ** min(failures - 10, 5))
                backend.set(key + ':until', time.time() + delay, timeout=delay)
        until = backend.get(key + ':until', 0)
    except APIException:
        raise
    except Exception:
        raise LoginProtectionUnavailable() from None
    wait = math.ceil(until - time.time())
    if wait > 0:
        raise Throttled(wait=wait, detail='Trop de tentatives. Veuillez patienter avant de réessayer.')


class CustomAuthToken(ObtainAuthToken):
    """
    Custom auth token view that returns user details along with the token.
    """
    # Pas d'authentification requise : si un token périmé est envoyé, l'ignorer
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request, *args, **kwargs):
        login_failure_guard(request)
        username = request.data.get('username')
        password = request.data.get('password')
        if not isinstance(password, str) or (username is not None and not isinstance(username, str)):
            login_failure_guard(request, failed=True)
            return Response({'non_field_errors': ['Identifiants invalides.']}, status=status.HTTP_400_BAD_REQUEST)

        user = None
        if username and password:
            # Login classique : username + password
            user_obj = User.objects.filter(username__iexact=username).first()
            if user_obj and user_obj.check_password(password):
                user = user_obj
        elif password:
            # Login par mot de passe seul : on cherche l'utilisateur actif dont le
            # mot de passe correspond. La garantie d'unicité des mots de passe
            # (voir UserSerializer.validate_password) rend ce mode déterministe.
            # Sécurité : on ne teste que les comptes actifs, et le throttle
            # LoginRateThrottle (5/min par IP) limite le bruteforce.
            for candidate in User.objects.filter(is_active=True).order_by('id'):
                if candidate.check_password(password):
                    user = candidate
                    break

        if not user or not user.is_active:
            # Audit : tentative échouée (sans user identifié, on logge l'IP)
            try:
                log_audit(
                    user=None,
                    action=AuditLog.Action.OTHER,
                    model_name='Auth',
                    object_id=None,
                    description=f"Tentative de connexion échouée depuis {request.META.get('REMOTE_ADDR', '?')}",
                    details={'username_provided': bool(username), 'path': request.path},
                    request=request,
                )
            except Exception:
                pass
            login_failure_guard(request, failed=True)
            return Response({'non_field_errors': ['Impossible de se connecter avec les identifiants fournis.']}, status=status.HTTP_400_BAD_REQUEST)

        login_failure_guard(request, reset=True)

        # Method A: Delete existing tokens to ensure single session
        Token.objects.filter(user=user).delete()
        token = Token.objects.create(user=user)
        
        # Determine user role and profile data
        role = 'vendeur'
        allowed_menus = []
        can_do_returns = False
        can_sell_negative_stock = False
        can_cash_out = True
        can_view_cash_totals = True
        is_terminal_account = False
        
        if user.is_superuser:
            role = 'admin'
            # Superuser gets all menus
            allowed_menus = [
                'dashboard', 'manager_sidebar', 'facturation', 'produits', 'commandes', 
                'clients', 'fournisseurs', 'inventaire', 'rapports',
                'parametres', 'utilisateurs', 'avoirs', 'promis',
                'ordonnancier', 'statistiques', 'audit', 'stock-analysis'
            ]
            can_do_returns = True
            can_sell_negative_stock = True
            can_cash_out = True
            can_view_cash_totals = True
        elif hasattr(user, 'profile') and user.profile:
            role = user.profile.role
            allowed_menus = user.profile.allowed_menus or []
            can_do_returns = user.profile.can_do_returns
            can_sell_negative_stock = user.profile.can_sell_negative_stock
            can_cash_out = user.profile.can_cash_out
            can_view_cash_totals = user.profile.can_view_cash_totals
            is_terminal_account = user.profile.is_terminal_account
            
        # Record daily session (login)
        import datetime
        today = datetime.date.today()
        
        # 1. Auto-close old unclosed sessions for THIS user
        auto_close_old_sessions(user=user)

        # 2. Get or create today's session
        # get_or_create handles the "first login of the day" logic naturally
        workstation = request.data.get('workstation')
        session, created = UserDailySession.objects.get_or_create(
            user=user, 
            date=today
        )
        
        # Update workstation and reset last_logout if user reconnects the same day
        session.workstation = workstation
        if not created and session.last_logout:
            session.last_logout = None
        session.save()

        # Flag lu pour superuser et non-superuser : les comptes auto-créés
        # (entrypoint, secours, essai) sont tous superusers avec un profil.
        profile = getattr(user, 'profile', None)
        must_change_password = bool(profile and profile.must_change_password)

        # Audit : connexion réussie (les échecs sont loggés plus haut)
        log_audit(
            user=user,
            action=AuditLog.Action.LOGIN,
            model_name='Auth',
            object_id=user.pk,
            description=f"Connexion réussie : {user.username}",
            details={'username': user.username, 'workstation': workstation, 'path': request.path},
            request=request,
        )

        return Response({
            'token': token.key,
            'user_id': user.pk,
            'username': user.username,
            'email': user.email,
            'role': role,
            'is_superuser': user.is_superuser,
            'must_change_password': must_change_password,
            'allowed_menus': allowed_menus,
            'can_do_returns': can_do_returns,
            'can_sell_negative_stock': can_sell_negative_stock,
            'can_cash_out': can_cash_out,
            'can_view_cash_totals': can_view_cash_totals,
            'can_close_cash': bool(user.is_superuser or (profile and profile.can_close_cash)),
            'is_terminal_account': is_terminal_account,
            'server_time': timezone.now().isoformat(),
            'permissions': {
                'can_delete_invoice': user.is_superuser,
                'can_view_stats': user.is_superuser or (hasattr(user, 'profile') and user.profile.role == 'manager'),
            }
        })

class UserViewSet(BaseViewSetConfig, viewsets.ModelViewSet):
    """
    API endpoint for users.
    """
    queryset = User.objects.all().order_by('username')
    serializer_class = UserSerializer
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def dispatch(self, request, *args, **kwargs):
        # self.action n'est pas encore défini quand get_authenticators est appelé.
        # On détermine l'action via action_map (initialisée par as_view).
        self._pending_action = getattr(self, 'action_map', {}).get(request.method.lower())
        return super().dispatch(request, *args, **kwargs)

    def get_authenticators(self):
        # Page de connexion : ignorer un token périmé encore stocké dans le navigateur
        if getattr(self, '_pending_action', None) == 'login_options':
            return []
        return super().get_authenticators()

    def get_permissions(self):
        # Page de connexion : login_options est ouvert à tous
        if self.action == 'login_options':
            return [AllowAny()]
        # CRUD utilisateur réservé aux admins; endpoints utilitaires pour utilisateurs authentifiés.
        admin_actions = {'list', 'retrieve', 'create', 'update', 'partial_update', 'destroy', 'apply_to_role'}
        if self.action in admin_actions:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def get_throttles(self):
        # Throttle renforcé pour verify_password (mode sudo)
        if self.action == 'verify_password':
            return [SudoRateThrottle(), SudoIPRateThrottle()]
        # Throttle pour login_options : limite l'énumération de usernames
        if self.action == 'login_options':
            return [LoginOptionsRateThrottle()]
        # Throttle pour change_my_password : l'endpoint teste l'ancien mot de passe
        if self.action == 'change_my_password':
            return [PasswordChangeRateThrottle()]
        return super().get_throttles()

    def partial_update(self, request, *args, **kwargs):
        # Sécurité : seul un superuser peut modifier le flag is_superuser
        if 'is_superuser' in request.data:
            if not getattr(request.user, 'is_superuser', False):
                return Response(
                    {'detail': 'Seul un superuser peut modifier le flag is_superuser.'},
                    status=status.HTTP_403_FORBIDDEN
                )
        # Sécurité : un superuser ne peut pas être désactivé via l'API
        if request.data.get('is_active') is False:
            target = self.get_object()
            if target.is_superuser:
                return Response(
                    {'detail': 'Un superutilisateur ne peut pas être désactivé.'},
                    status=status.HTTP_403_FORBIDDEN
                )
        response = super().partial_update(request, *args, **kwargs)
        return response
    
    def get_queryset(self):
        user = self.request.user
        if not getattr(user, 'is_authenticated', False):
            return User.objects.none()
        if getattr(user, 'is_superuser', False):
            return User.objects.all().order_by('username')
        return User.objects.filter(id=user.id)

    @action(detail=False, methods=['get'], url_path='server-time')
    def server_time(self, request):
        """Retourne l'heure précise du serveur pour synchronisation des postes clients."""
        return Response({
            'server_time': timezone.now().isoformat(),
            'timestamp': timezone.now().timestamp(),
        })

    @action(detail=False, methods=['get', 'patch'], url_path='dashboard-prefs')
    def dashboard_prefs(self, request):
        """
        Préférences d'affichage du tableau de bord de l'utilisateur courant.
        GET → {"stock.expiring": false, ...} (clé absente = widget visible).
        PATCH → fusionne un dict {clé: bool} ; seules les valeurs booléennes
        et les clés "section.widget" (alphanum, points, underscores) sont
        acceptées. PATCH {"reset": true} réinitialise tout.
        """
        profile, _ = Profile.objects.get_or_create(user=request.user)
        if request.method == 'GET':
            return Response(profile.dashboard_prefs or {})

        if request.data.get('reset') is True:
            profile.dashboard_prefs = {}
            profile.save(update_fields=['dashboard_prefs'])
            return Response(profile.dashboard_prefs)

        incoming = request.data.get('prefs', request.data)
        if not isinstance(incoming, dict):
            return Response(
                {'detail': 'Un objet {clé_widget: bool} est attendu.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        cleaned = {}
        for key, value in incoming.items():
            if isinstance(value, bool) and isinstance(key, str) \
                    and re.fullmatch(r'[a-z0-9_.]{1,50}', key):
                cleaned[key] = value
        prefs = dict(profile.dashboard_prefs or {})
        prefs.update(cleaned)
        # Purger les entrées à True (défaut = visible) pour garder le JSON minimal.
        prefs = {k: v for k, v in prefs.items() if v is False}
        profile.dashboard_prefs = prefs
        profile.save(update_fields=['dashboard_prefs'])
        return Response(profile.dashboard_prefs)

    def perform_create(self, serializer):
        user = serializer.save()
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.CREATE,
            model_name='User',
            object_id=user.id,
            description=f"Création utilisateur: {user.username}",
            details={
                'username': user.username,
                'email': user.email,
                'is_staff': user.is_staff,
                'is_superuser': user.is_superuser,
                'can_close_cash': user.profile.can_close_cash,
            },
            request=self.request
        )

    def perform_update(self, serializer):
        previous_delegation = getattr(getattr(serializer.instance, 'profile', None), 'can_close_cash', False)
        try:
            user = serializer.save()
        except Exception:
            raise
            
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.UPDATE,
            model_name='User',
            object_id=user.id,
            description=f"Mise à jour utilisateur: {user.username}",
            details={
                'username': user.username,
                'email': user.email,
                'is_staff': user.is_staff,
                'is_superuser': user.is_superuser,
                'cash_closure_delegation': {
                    'before': previous_delegation,
                    'after': user.profile.can_close_cash,
                },
            },
            request=self.request
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.is_superuser:
            return Response(
                {'detail': 'Un superutilisateur ne peut pas être supprimé.'},
                status=status.HTTP_403_FORBIDDEN
            )
        user_id = instance.id
        username = instance.username
        
        response = super().destroy(request, *args, **kwargs)
        
        log_audit(
            user=request.user,
            action=AuditLog.Action.DELETE,
            model_name='User',
            object_id=user_id,
            description=f"Suppression utilisateur: {username}",
            details={'username': username},
            request=request
        )
        return response

    @action(detail=False, methods=['post'], url_path='apply-to-role')
    def apply_to_role(self, request):
        """
        Applique un profil de droits (permissions, menus autorisés, remise max)
        à tous les utilisateurs actifs portant un rôle donné.
        POST { "role": "VENDEUR", "profile": { ...champs ProfileSerializer... } }
        Le rôle des utilisateurs cibles n'est jamais modifié.
        """
        role = request.data.get('role')
        valid_roles = [choice[0] for choice in Profile.ROLE_CHOICES]
        if role not in valid_roles:
            return Response(
                {'detail': 'Rôle invalide.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        profile_data = request.data.get('profile') or {}
        if isinstance(profile_data, dict) and 'can_close_cash' in profile_data:
            return Response({'detail': 'La délégation de clôture doit être attribuée ou retirée individuellement.'}, status=status.HTTP_400_BAD_REQUEST)
        serializer = UserProfileSerializer(data=profile_data, partial=True)
        serializer.is_valid(raise_exception=True)
        updates = dict(serializer.validated_data)
        updates.pop('role', None)

        targets = Profile.objects.filter(groupe__role_metier=role, user__is_active=True)
        updated = targets.update(**updates) if updates else targets.count()

        log_audit(
            user=request.user,
            action=AuditLog.Action.UPDATE,
            model_name='Profile',
            object_id=None,
            description=f"Droits appliqués au rôle {role} ({updated} utilisateur(s))",
            details={'role': role, 'updated': updated, 'fields': sorted(updates.keys())},
            request=request
        )

        return Response({'updated': updated, 'role': role})

    @action(detail=False, methods=['post'])
    def verify_password(self, request):
        """
        Vérifie le mot de passe (mode sudo) et identifie automatiquement l'utilisateur.
        POST { "password": "xxx", "permission?": "can_validate_sales" }
        Retourne l'utilisateur correspondant si le mot de passe est valide.

        Si 'permission' est fourni, l'utilisateur doit être superuser ou posséder
        profile.<permission> pour être éligible. Sinon, seuls les superusers sont
        éligibles (compatibilité).
        """
        password = request.data.get('password')
        permission = request.data.get('permission') or request.query_params.get('permission')

        if not password:
            return Response({'valid': False, 'detail': 'password requis.'}, status=status.HTTP_400_BAD_REQUEST)

        if not permission:
            candidates = User.objects.filter(is_active=True, is_superuser=True)
        else:
            candidates = User.objects.filter(is_active=True)

        for target_user in candidates:
            if target_user.check_password(password):
                if not permission:
                    return Response({
                        'valid': True,
                        'user': {
                            'id': target_user.id,
                            'username': target_user.username,
                            'first_name': target_user.first_name,
                            'last_name': target_user.last_name,
                        }
                    })
                if target_user.is_superuser or (hasattr(target_user, 'profile') and getattr(target_user.profile, permission, False)):
                    return Response({
                        'valid': True,
                        'user': {
                            'id': target_user.id,
                            'username': target_user.username,
                            'first_name': target_user.first_name,
                            'last_name': target_user.last_name,
                        }
                    })

        return Response({'valid': False, 'detail': 'Mot de passe incorrect.'}, status=status.HTTP_403_FORBIDDEN)

    @action(detail=False, methods=['post'], url_path='change-my-password')
    def change_my_password(self, request):
        """
        Changement de mot de passe en self-service.
        POST { "old_password": "xxx", "new_password": "yyy" }

        Réutilise les règles de UserSerializer.validate_password (longueur mini
        + unicité inter-comptes). Retourne un NOUVEAU token : les anciens sont
        révoqués, sans quoi l'utilisateur serait déconnecté en plein écran forcé.
        """
        user = request.user
        old_password = request.data.get('old_password') or ''
        new_password = request.data.get('new_password') or ''

        if not old_password or not new_password:
            return Response(
                {'detail': 'Ancien et nouveau mot de passe requis.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user.check_password(old_password):
            return Response(
                {'detail': 'Ancien mot de passe incorrect.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_password == old_password:
            return Response(
                {'detail': 'Le nouveau mot de passe doit être différent de l’ancien.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Réutilise les règles métier de UserSerializer.validate_password
        serializer = self.get_serializer(instance=user)
        try:
            serializer.validate_password(new_password)
        except DRFValidationError as exc:
            return Response({'detail': exc.detail}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save(update_fields=['password'])

        profile = getattr(user, 'profile', None)
        if profile is not None:
            profile.must_change_password = False
            profile.save(update_fields=['must_change_password'])

        # Révoque toutes les sessions existantes et émet un token frais
        Token.objects.filter(user=user).delete()
        token = Token.objects.create(user=user)

        log_audit(
            user=user,
            action=AuditLog.Action.UPDATE,
            model_name='User',
            object_id=user.id,
            description=f"Changement de mot de passe (self-service): {user.username}",
            details={'username': user.username},
            request=request,
        )

        return Response({
            'token': token.key,
            'detail': 'Mot de passe modifié avec succès.',
        })

    @action(detail=False, methods=['get'])
    def login_options(self, request):
        """
        Liste des utilisateurs pour la page de connexion (accessible sans authentification).
        """
        users = User.objects.filter(is_active=True).order_by('username')
        return Response([
            {
                'username': u.username,
                'full_name': f"{u.first_name} {u.last_name}".strip() or u.username
            }
            for u in users
        ])

    @action(detail=False, methods=['get'])
    def operators(self, request):
        """
        Liste tous les utilisateurs actifs (pour le mode sudo / sélection d'opérateur).
        Retourne uniquement les champs nécessaires, accessible à tout utilisateur authentifié.
        """
        users = User.objects.filter(is_active=True).order_by('first_name', 'last_name')
        data = [
            {
                'id': u.id,
                'username': u.username,
                'first_name': u.first_name,
                'last_name': u.last_name,
            }
            for u in users
        ]
        return Response(data)

    @action(detail=False, methods=['get'])
    def me(self, request):
        serializer = self.get_serializer(request.user)
        data = serializer.data
        
        # Add profile info if exists
        if hasattr(request.user, 'profile'):
            profile_serializer = UserProfileSerializer(request.user.profile)
            data['profile'] = profile_serializer.data
            
        return Response(data)

    @action(detail=False, methods=['post'], permission_classes=[IsAuthenticated])
    def logout(self, request):
        """
        Record logout time for the current user and revoke auth tokens.
        """
        import datetime
        today = datetime.date.today()
        
        # Révocation explicite des tokens pour invalider immédiatement la session API.
        # Idempotent: delete() retourne 0 si aucun token n'existe, sans erreur.
        Token.objects.filter(user=request.user).delete()

        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='Auth',
            object_id=request.user.pk,
            description=f"Déconnexion de {request.user.username} — token révoqué",
            details={'username': request.user.username},
            request=request,
        )

        try:
            session = UserDailySession.objects.get(user=request.user, date=today)
            session.last_logout = datetime.datetime.now()
            # If workstation identifier is sent during logout, update it
            workstation = request.data.get('workstation')
            if workstation:
                session.workstation = workstation
            session.save()
            return Response({'status': 'Déconnexion enregistrée'})
        except UserDailySession.DoesNotExist:
            # If session doesn't exist, create it with last_logout=now
            workstation = request.data.get('workstation')
            UserDailySession.objects.create(
                user=request.user, 
                date=today, 
                last_logout=datetime.datetime.now(),
                workstation=workstation
            )
            return Response({'status': 'Déconnexion enregistrée (nouvelle session)'})

class UserDailySessionViewSet(viewsets.ReadOnlyModelViewSet):
    """
    API endpoint for viewing user daily sessions.
    """
    queryset = UserDailySession.objects.all().order_by('-date', '-first_login')
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['user', 'date']
    ordering_fields = ['first_login', 'last_logout', 'date']

    def get_queryset(self):
        user = self.request.user
        
        # Auto-close old sessions when viewing the list
        # If superuser, close ALL old sessions. If regular user, only close their own.
        if getattr(user, 'is_superuser', False):
            auto_close_old_sessions()
            queryset = UserDailySession.objects.all().order_by('-date', '-first_login')
        else:
            auto_close_old_sessions(user=user)
            queryset = UserDailySession.objects.filter(user=user).order_by('-date', '-first_login')

        # Filtres de plage envoyés par le frontend — parse_date_param → 400 si invalide.
        date_after = self.request.query_params.get('date_after')
        date_before = self.request.query_params.get('date_before')
        if date_after:
            queryset = queryset.filter(date__gte=parse_date_param(date_after, field='date_after'))
        if date_before:
            queryset = queryset.filter(date__lte=parse_date_param(date_before, field='date_before'))
        return queryset

    def get_serializer_class(self):
        from ..serializers_sessions import UserDailySessionSerializer
        return UserDailySessionSerializer
    @action(detail=True, methods=['post'])
    def force_logout(self, request, pk=None):
        """
        Forces a user logout by deleting their auth tokens and closing the session.
        Only superusers can perform this action.
        """
        if not request.user.is_superuser:
            return Response({'detail': 'Permission refusée.'}, status=status.HTTP_403_FORBIDDEN)
            
        session = self.get_object()
        user = session.user
        
        # 1. Delete all tokens for this user
        from rest_framework.authtoken.models import Token
        Token.objects.filter(user=user).delete()
        
        # 2. Update session logout time if not already set
        if not session.last_logout:
            import datetime
            session.last_logout = datetime.datetime.now()
            session.save()
            
        log_audit(
            user=request.user,
            action=AuditLog.Action.UPDATE,
            model_name='UserDailySession',
            object_id=session.id,
            description=f"Déconnexion forcée pour l'utilisateur: {user.username}",
            details={'user_id': user.id, 'username': user.username},
            request=request
        )
        
        return Response({'status': f'Utilisateur {user.username} déconnecté avec succès.'})

    @action(detail=False, methods=['get'])
    def recap_mensuel(self, request):
        """
        Returns a summary of hours worked per user for a specific month/year.
        Params: month (1-12), year (e.g. 2024)
        """
        import datetime

        from django.db.models import ExpressionWrapper, F, Sum, fields
        
        month = request.query_params.get('month')
        year = request.query_params.get('year')

        today = datetime.date.today()
        # Paramètre absent → mois/année courants ; fourni invalide → 400
        # (une chaîne brute en filtre date__month/date__year levait un 500)
        month = parse_int(month, field='month', min_value=1, max_value=12) if month else today.month
        year = parse_int(year, field='year', min_value=2000, max_value=2100) if year else today.year

        sessions = self.get_queryset().filter(
            date__month=month,
            date__year=year,
            last_logout__isnull=False
        ).annotate(
            session_duration=ExpressionWrapper(
                F('last_logout') - F('first_login'),
                output_field=fields.DurationField()
            )
        )
        
        # Aggregate by user
        from django.contrib.auth.models import User
        users_stats = []
        
        # Get all users (or only those with sessions)
        relevant_users = User.objects.filter(is_active=True)
        if not request.user.is_superuser:
            relevant_users = relevant_users.filter(id=request.user.id)
            
        for user in relevant_users:
            user_sessions = sessions.filter(user=user)
            total_duration = user_sessions.aggregate(total=Sum('session_duration'))['total']
            days_count = user_sessions.count()
            
            if days_count > 0 and total_duration:
                total_seconds = int(total_duration.total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                
                avg_seconds = total_seconds / days_count
                avg_hours = int(avg_seconds // 3600)
                avg_minutes = int((avg_seconds % 3600) // 60)
                
                users_stats.append({
                    'user_id': user.id,
                    'username': user.username,
                    'full_name': f"{user.first_name} {user.last_name}".strip() or user.username,
                    'days_count': days_count,
                    'total_hours': hours,
                    'total_minutes': minutes,
                    'total_duration_display': f"{hours}h {minutes}min",
                    'avg_duration_display': f"{avg_hours}h {avg_minutes}min" if days_count > 0 else "0min"
                })

        return Response(users_stats)


class GroupePermissionsViewSet(AuditedViewSetMixin, BaseViewSetConfig, viewsets.ModelViewSet):
    """CRUD des groupes de permissions — réservé aux administrateurs.

    Modifier un groupe réécrit les droits effectifs de tous ses membres
    (GroupePermissions.save → Profile.recompute_permissions).
    """
    queryset = GroupePermissions.objects.prefetch_related('membres')
    serializer_class = GroupePermissionsSerializer
    permission_classes = [IsAdminUser]

    def destroy(self, request, *args, **kwargs):
        groupe = self.get_object()
        if groupe.is_system:
            return Response(
                {'detail': 'Les groupes de base ne peuvent pas être supprimés.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


class TeamViewSet(AuditedViewSetMixin, BaseViewSetConfig, viewsets.ModelViewSet):
    """API endpoint pour les équipes d'opérateurs."""
    queryset = Team.objects.prefetch_related('members').order_by('ordering', 'name')
    serializer_class = TeamSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in {'list', 'retrieve', 'rapport'}:
            return [IsAuthenticated()]
        return [IsAdminUser()]

    @action(detail=False, methods=['get'], url_path='rapport')
    def rapport(self, request):
        """Génère un rapport de performance par équipe sur une période donnée.

        Paramètres query:
            date_debut (YYYY-MM-DD) — défaut: premier jour du mois courant
            date_fin   (YYYY-MM-DD) — défaut: aujourd'hui
        """
        from datetime import date, timedelta
        from django.db.models import Count, IntegerField, Sum, DecimalField
        from django.db.models.functions import Coalesce

        today = timezone.now().date()
        date_debut_str = request.query_params.get('date_debut')
        date_fin_str = request.query_params.get('date_fin')

        try:
            date_debut = (
                date.fromisoformat(date_debut_str)
                if date_debut_str
                else today.replace(day=1)
            )
            date_fin = date.fromisoformat(date_fin_str) if date_fin_str else today
        except ValueError:
            return Response(
                {'detail': 'Format de date invalide. Attendu: YYYY-MM-DD.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if date_debut > date_fin:
            return Response(
                {'detail': 'date_debut ne peut pas être postérieure à date_fin.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        statuts_valides = [Facture.Status.VALIDEE, Facture.Status.PAYEE]

        equipes_data = []
        equipes = Team.objects.prefetch_related('members').order_by('ordering', 'name')

        for equipe in equipes:
            membres = list(equipe.members.all())
            membre_ids = [m.id for m in membres]

            if not membre_ids:
                equipes_data.append({
                    'id': equipe.id,
                    'nom': equipe.name,
                    'membres_count': 0,
                    'ca_total': 0,
                    'nb_ventes': 0,
                    'nb_boites': 0,
                    'membres': [],
                })
                continue

            factures_membres = Facture.objects.filter(
                created_by_id__in=membre_ids,
                status__in=statuts_valides,
                is_active=True,
                date__gte=day_start(date_debut),
                date__lt=day_start(date_fin + timedelta(days=1)),
            )

            # Agrégations au niveau de l'équipe
            agg = factures_membres.aggregate(
                ca_total=Coalesce(Sum('total_ttc'), 0, output_field=DecimalField(max_digits=12, decimal_places=2)),
                nb_ventes=Count('id'),
            )
            ca_total = float(agg['ca_total'] or 0)
            nb_ventes = agg['nb_ventes']

            # Nombre de boîtes : somme des quantités des FactureProduit liés
            facture_ids = list(factures_membres.values_list('id', flat=True))
            nb_boites = 0
            if facture_ids:
                boites_agg = FactureProduit.objects.filter(
                    facture_id__in=facture_ids
                ).aggregate(
                    total=Coalesce(Sum('quantity'), 0, output_field=IntegerField())
                )
                nb_boites = int(boites_agg['total'] or 0)

            # Détail par vendeur
            membres_detail = []
            for membre in membres:
                factures_membre = factures_membres.filter(created_by_id=membre.id)
                m_agg = factures_membre.aggregate(
                    ca=Coalesce(Sum('total_ttc'), 0, output_field=DecimalField(max_digits=12, decimal_places=2)),
                    nb_ventes=Count('id'),
                )
                m_ca = float(m_agg['ca'] or 0)
                m_nb_ventes = m_agg['nb_ventes']

                m_facture_ids = list(factures_membre.values_list('id', flat=True))
                m_nb_boites = 0
                if m_facture_ids:
                    m_boites_agg = FactureProduit.objects.filter(
                        facture_id__in=m_facture_ids
                    ).aggregate(
                        total=Coalesce(Sum('quantity'), 0, output_field=IntegerField())
                    )
                    m_nb_boites = int(m_boites_agg['total'] or 0)

                membres_detail.append({
                    'id': membre.id,
                    'username': membre.username,
                    'full_name': membre.get_full_name() or membre.username,
                    'ca': m_ca,
                    'nb_ventes': m_nb_ventes,
                    'nb_boites': m_nb_boites,
                })

            # Trier les membres par CA descendant
            membres_detail.sort(key=lambda x: x['ca'], reverse=True)

            equipes_data.append({
                'id': equipe.id,
                'nom': equipe.name,
                'membres_count': len(membres),
                'ca_total': ca_total,
                'nb_ventes': nb_ventes,
                'nb_boites': nb_boites,
                'membres': membres_detail,
            })

        # Classement par CA total descendant
        classement = sorted(equipes_data, key=lambda x: x['ca_total'], reverse=True)
        classement = [
            {
                'rang': idx + 1,
                'equipe_id': e['id'],
                'nom': e['nom'],
                'ca_total': e['ca_total'],
                'nb_ventes': e['nb_ventes'],
                'nb_boites': e['nb_boites'],
            }
            for idx, e in enumerate(classement)
        ]

        return Response({
            'date_debut': date_debut.isoformat(),
            'date_fin': date_fin.isoformat(),
            'equipes': equipes_data,
            'classement': classement,
        })
