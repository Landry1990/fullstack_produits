"""
Cache spécifique pour les statistiques du Dashboard.
Optimise les performances des calculs lourds (CA, stock, ventes).
"""
import hashlib
import json
from datetime import datetime

from django.core.cache import cache


class DashboardCache:
    """
    Gestionnaire de cache pour les statistiques du Dashboard.
    TTL: 5 minutes (300s) pour les stats, 1 minute (60s) pour les alertes temps réel.
    """

    # TTL par type de donnée
    STATS_FAST_TTL = 30  # 30 secondes pour les stats temps réel (CA, ventes)
    HEAVY_STATS_TTL = 300  # 5 minutes pour dormant_stock + margin
    ALERTS_TTL = 60  # 1 minute pour les alertes
    CHARTS_TTL = 300  # 5 minutes pour les graphiques
    CHART_FAST_TTL = 45  # 45 secondes pour le graphique de revenus (fraîcheur sans surcharge)

    # Préfixes de clés
    PREFIX_STATS = "dashboard_stats"
    PREFIX_REVENUE_CHART = "dashboard_revenue"
    PREFIX_HOURLY_TRAFFIC = "dashboard_traffic"
    PREFIX_MANAGER_STATS = "dashboard_manager"
    PREFIX_HEAVY = "dashboard_heavy"
    
    @classmethod
    def _generate_key(cls, prefix: str, user_id: int = 0, date_str: str | None = None, **params) -> str:
        """Génère une clé de cache unique."""
        if date_str is None:
            date_str = datetime.now().strftime('%Y-%m-%d')
        
        sorted_params = json.dumps(params, sort_keys=True)
        param_hash = hashlib.md5(sorted_params.encode(), usedforsecurity=False).hexdigest()[:8]
        return f"{prefix}:{user_id}:{date_str}:{param_hash}"

    # === ANTI-STAMPEDE ===
    @classmethod
    def get_or_wait(cls, prefix: str, ttl: int, user_id: int = 0,
                    date_str: str | None = None, **params):
        """
        Cache-aside avec verrou anti-stampede : sur miss, un seul worker
        calcule, les autres attendent le remplissage puis relisent le cache.

        Usage:
            guard = DashboardCache.get_or_wait(PREFIX_STATS, ttl, user_id, role=role)
            if guard.hit:
                return Response(guard.data)
            response_data = ...  # calcul
            guard.publish(response_data)
        """
        from .cache_utils import cache_get_or_wait
        key = cls._generate_key(prefix, user_id, date_str, **params)
        return cache_get_or_wait(key, ttl)

    # === INVALIDATION ===
    @classmethod
    def invalidate_on_sale(cls) -> None:
        """
        Invalide les caches impactés par une vente.
        À appeler après chaque vente pour rafraîchir les stats temps réel.
        """
        try:
            # Invalider seulement les stats et graphiques (pas les stocks qui changent moins vite)
            cache.delete_pattern(f"{cls.PREFIX_STATS}:*")
            cache.delete_pattern(f"{cls.PREFIX_HEAVY}:*")
            cache.delete_pattern(f"{cls.PREFIX_MANAGER_STATS}:*")
            cache.delete_pattern(f"{cls.PREFIX_REVENUE_CHART}:*")
            cache.delete_pattern(f"{cls.PREFIX_HOURLY_TRAFFIC}:*")
        except AttributeError:
            pass
