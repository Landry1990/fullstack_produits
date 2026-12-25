"""
Signaux Django pour invalider automatiquement le cache lors des modifications.
"""
from django.core.cache import cache
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .cache_utils import ClientDebtCache
from .models import Caisse

# Note: Les signaux pour Produit, Commande, Facture, StockAdjustment
# sont gérés dans cache_invalidation.py (importé dans apps.py).


# Invalidation du cache de dette client lors d'un paiement
@receiver(post_save, sender=Caisse)
@receiver(post_delete, sender=Caisse)
def invalidate_client_debt_on_payment(sender, instance, **kwargs):
    """
    Invalide le cache de dette client quand un paiement est enregistré.
    """
    if instance.facture and instance.facture.client_id:
        ClientDebtCache.invalidate_client(instance.facture.client_id)
    # Un paiement change montant_regle/statut affichés dans la liste des
    # factures — sans ça, la liste reste périmée jusqu'au TTL (60s) pour les
    # règlements partiels/recouvrements (le signal Facture ne couvre que
    # VALIDEE/PAYEE).
    try:
        cache.delete_pattern('factures_list:*')  # type: ignore[attr-defined]
    except AttributeError:
        pass
