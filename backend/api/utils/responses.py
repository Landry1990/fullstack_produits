"""Helpers de réponse DRF — conventions transverses.

`error_response` : retourner un Response d'erreur depuis un bloc
`@transaction.atomic` NE fait PAS échouer la transaction — les écritures
précédentes sont commitées avec un code 4xx/409. Ce helper pose
`transaction.set_rollback(True)` quand une transaction est active, ce qui
garantit qu'aucune écriture fantôme ne survit au retour d'erreur.
"""
import logging

from django.db import connection, transaction
from rest_framework.response import Response

logger = logging.getLogger(__name__)


def error_response(detail, http_status, **extra):
    """Construit un Response d'erreur et force le rollback de la transaction.

    À utiliser pour TOUT retour d'erreur émis depuis un bloc
    `@transaction.atomic` après des écritures (create/bulk_create/update).
    Hors transaction, `set_rollback` lèverait TransactionManagementError —
    on ne le pose donc que si le bloc atomique est actif.
    """
    if connection.in_atomic_block:
        transaction.set_rollback(True)
    payload = {'detail': detail} if isinstance(detail, str) else detail
    payload.update(extra)
    return Response(payload, status=http_status)
