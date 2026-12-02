"""
Garde-fou d'écriture pour les inventaires.

`lock_inventaire_for_write` : tout endpoint qui ajoute / modifie / supprime
des lignes d'un inventaire DOIT verrouiller la ligne Inventaire AVANT de
toucher les lignes. Le même verrou est pris par `validate_inventaire`
(select_for_update sur l'Inventaire), donc :

- les écritures se sérialisent entre elles et avec la validation ;
- une écriture qui attend le verrou pendant une validation voit le statut
  VALIDEE au déblocage → rejetée au lieu d'écrire sur un inventaire clos ;
- la validation lit `inventaire.lignes` après avoir acquis le verrou → son
  instantané inclut toutes les écritures commitées (pas de ligne perdue).
"""
from rest_framework import status
from rest_framework.response import Response

from api.models import Inventaire
from api.utils.responses import error_response


def lock_inventaire_for_write(inventaire_id: int) -> tuple[Inventaire | None, Response | None]:
    """Verrouille l'inventaire et refuse l'écriture s'il est déjà validé.

    Doit être appelé dans un bloc `@transaction.atomic`.

    Returns:
        (inventaire verrouillé, None) si l'écriture est autorisée,
        (None, Response 400) si l'inventaire est déjà VALIDEE.
    """
    inventaire = Inventaire.objects.select_for_update().get(pk=inventaire_id)
    if inventaire.status == Inventaire.Status.VALIDEE:
        return None, error_response(
            'Cet inventaire est déjà validé — les lignes ne sont plus modifiables.',
            status.HTTP_400_BAD_REQUEST,
        )
    return inventaire, None
