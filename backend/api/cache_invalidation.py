"""
Cache Invalidation System for Product Stock Updates

This module uses Django signals to automatically invalidate the product cache
whenever stock levels change through:
- Order reception (Commande clôturée)
- Sales (Facture validée/payée)
- Manual stock adjustments
- Product modifications
"""

import logging

from django.core.cache import cache
from django.db import transaction
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .cache_utils import SearchCache
from .dashboard_cache import DashboardCache
from .models import (
    Commande, Facture, MouvementStock, Produit, StockAdjustment,
)

logger = logging.getLogger('api.cache')

# Debounce du flush produits : une vente/réception multi-lignes sauvegarde
# Produit.stock une fois par ligne → sans debounce, chaque save déclenche un
# invalidate_all_products (≈6 SCAN Redis). Le flag cache.add n'est posé qu'une
# fois par fenêtre → un seul flush, exécuté post-commit.
_INVALIDATE_PRODUCTS_FLAG = 'cache:debounce_invalidate_products'
_INVALIDATE_PRODUCTS_FLAG_TTL = 3  # secondes

# Caches dérivés du stock purgés en même temps que les listes/recherches
# produits : sans ça, le plan de commande expert et les suggestions restent
# périmés jusqu'au TTL (5 min) après une entrée/sortie de stock — un produit
# déjà réceptionné continue d'être suggéré → risque de double commande.
_STOCK_DERIVED_PATTERNS = (
    'stock_pilotage_v2:*',
    'suggestions:*',
)


def _delete_pattern(pattern):
    """delete_pattern n'existe que sur les backends type Redis (no-op ailleurs)."""
    try:
        cache.delete_pattern(pattern)
    except AttributeError:
        pass


def _flush_produit_cache():
    try:
        SearchCache.invalidate_all_products()
        for pattern in _STOCK_DERIVED_PATTERNS:
            _delete_pattern(pattern)
        DashboardCache.invalidate_on_sale()
        logger.info("Product and stock-derived caches invalidated successfully")
    except Exception as e:
        logger.error(f"Failed to invalidate product cache: {e}")


def invalidate_produit_cache():
    """
    Invalidate all product-related cache entries including search results and lists.
    Debounced : les appels dans la même fenêtre (≈3s) ne déclenchent qu'un
    seul flush, exécuté après commit de la transaction courante.
    """
    if cache.add(_INVALIDATE_PRODUCTS_FLAG, 1, timeout=_INVALIDATE_PRODUCTS_FLAG_TTL):
        transaction.on_commit(_flush_produit_cache)


@receiver(post_save, sender=Commande)
@receiver(post_delete, sender=Commande)
def invalidate_cache_on_commande_save(sender, instance, **kwargs):
    """
    Invalidate the cached order list on any order change, and the product
    cache when an order is closed (stock entry).

    'commandes_list' (SimpleListCacheMixin, TTL 120s) n'est vidé que via
    perform_* — les actions custom (cloturer, annuler la réception) et les
    suppressions hors viewset bypassent le mixin → statut périmé à l'écran.
    """
    transaction.on_commit(lambda: _delete_pattern('commandes_list:*'))
    if getattr(instance, 'status', None) == Commande.Status.CLOTUREE:
        invalidate_produit_cache()
        logger.debug(f"Cache invalidated after order {instance.id} closure")


@receiver(post_save, sender=MouvementStock)
@receiver(post_delete, sender=MouvementStock)
def invalidate_cache_on_mouvement(sender, instance, **kwargs):
    """
    Invalidate stock-derived caches on any stock movement.

    Filet de sécurité : couvre les chemins qui mettent Produit.stock à jour
    via .update() (sans post_save Produit) — réceptions, ventes, ajustements,
    avoirs, transferts, transformations, inventaires. Débouncé via
    invalidate_produit_cache (≈1 flush / 3s, exécuté post-commit).
    """
    invalidate_produit_cache()


@receiver(post_save, sender=Facture)
def invalidate_cache_on_facture_save(sender, instance, created, **kwargs):
    """
    Invalidate product cache when an invoice is validated or paid (stock exit).
    
    Triggers on VALIDEE and PAYEE statuses to ensure stock decreases are reflected.
    """
    if instance.status in [Facture.Status.VALIDEE, Facture.Status.PAYEE]:
        invalidate_produit_cache()
        DashboardCache.invalidate_on_sale()
        # Une facture validée/payée change la liste (statut, montant payé) mais
        # 'factures_list' du SimpleListCacheMixin n'est vidé que via perform_* —
        # les flux Caisse/SalesService (encaissement) n'y passent pas.
        try:
            cache.delete_pattern('factures_list:*')
        except AttributeError:
            pass
        logger.debug(f"Cache invalidated after invoice {instance.id} validation/payment")


@receiver(post_save, sender=StockAdjustment)
def invalidate_cache_on_adjustment(sender, instance, created, **kwargs):
    """
    Invalidate product cache after a manual stock adjustment.
    
    Ensures manual corrections are immediately visible in the product list.
    """
    invalidate_produit_cache()
    logger.debug(f"Cache invalidated after stock adjustment for product {instance.produit_id}")


@receiver(post_save, sender=Produit)
@receiver(post_delete, sender=Produit)
def invalidate_cache_on_produit_change(sender, instance, **kwargs):
    """
    Invalidate product cache when a product is created, modified, or deleted.
    
    Ensures product data changes are immediately reflected in lists and searches.
    """
    invalidate_produit_cache()
    logger.debug(f"Cache invalidated after product {instance.id} change")
