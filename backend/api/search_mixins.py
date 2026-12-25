from django.db.models import Q

# Lookups Django usuels. Si le dernier segment d'un champ (après __) n'est pas
# un lookup, c'est une traversée de relation (ex: fournisseur__name) et il faut
# ajouter le lookup de recherche — sinon le match devenait exact et la recherche
# par nom partiel ne retournait jamais rien.
KNOWN_LOOKUPS = {
    'exact', 'iexact', 'contains', 'icontains', 'in',
    'gt', 'gte', 'lt', 'lte', 'startswith', 'istartswith',
    'endswith', 'iendswith', 'range', 'isnull',
    'year', 'month', 'day', 'date', 'time',
    'unaccent', 'trigram_similar', 'trigram_word_similar',
    'regex', 'iregex', 'search',
}


def apply_multiterm_search(queryset, search_query, search_fields, force_icontains=False):
    """
    Applique une recherche multi-termes sur un queryset.
    
    Comportement:
    - Recherche simple (un mot, ex: "DOLI"): cherche les produits qui COMMENCENT par ce mot
    - Recherche multi-termes (ex: "DOLI 500"): cherche les produits qui CONTIENNENT tous les termes
    
    Args:
        queryset: Le queryset Django à filtrer
        search_query: La chaîne de recherche (ex: "doli 500")
        search_fields: Liste des champs sur lesquels chercher
        
    Returns:
        QuerySet: Le queryset filtré
    """
    if not search_query or not search_fields:
        return queryset
        
    search_query = search_query.strip()
    
    # --- CHEMIN RAPIDE : Code-barre (CIP) ---
    # Si la recherche est purement numérique et de longueur >= 7, 
    # c'est très probablement un scan de code-barre.
    if search_query.isdigit() and len(search_query) >= 7:
        barcode_query = Q(cip1=search_query) | Q(cip2=search_query) | Q(cip3=search_query) | Q(cip4=search_query)
        # On vérifie s'il y a un match exact avant de faire une recherche textuelle plus lourde
        if queryset.filter(barcode_query).exists():
            return queryset.filter(barcode_query)

    terms = search_query.split()
    
    for i, term in enumerate(terms):
        # Chaque terme doit matcher au moins un des champs (OR entre champs)
        # Mais tous les termes doivent être satisfaits (AND entre termes)
        term_query = Q()
        for field in search_fields:
            # Nettoyer les préfixes DRF (^=start, =exact, @search, $regex)
            clean_field = field.lstrip('^=@$')

            # Un champ se termine déjà par un lookup explicite (ex: __istartswith)
            # si son dernier segment est un lookup Django connu. Sinon (relation
            # traversée ex: fournisseur__name, ou champ simple) on ajoute le
            # lookup de recherche.
            last_part = clean_field.rsplit('__', 1)[-1]
            if '__' in clean_field and last_part in KNOWN_LOOKUPS:
                lookup = clean_field
            elif force_icontains:
                lookup = f"{clean_field}__icontains"
            else:
                # Premier terme d'une recherche commence par... (plus rapide avec index)
                # Sauf si c'est déjà une recherche au milieu d'un mot
                if i == 0 and not search_query.startswith(' '):
                    lookup = f"{clean_field}__istartswith"
                else:
                    lookup = f"{clean_field}__icontains"
                
            term_query |= Q(**{lookup: term})
        
        queryset = queryset.filter(term_query)
        
    return queryset

class MultiTermSearchMixin:
    """
    Mixin pour implémenter une recherche multi-termes (ET logique).
    Chaque terme séparé par un espace doit être présent dans au moins
    un des champs définis dans `multi_term_search_fields` ou `search_fields`.
    
    Exemple: "doli 500" trouvera les produits contenant "doli" ET "500"
    (dans n'importe quel ordre).
    
    Supporte les préfixes DRF standards (^, =, @, $) en les retirant automatiquement.
    """
    def get_queryset(self):
        queryset = super().get_queryset()
        
        # Récupérer le terme de recherche
        search = self.request.query_params.get('search', '').strip()
        
        # Déterminer les champs de recherche
        # Priorité à multi_term_search_fields pour compatibilité, sinon search_fields
        search_fields = getattr(self, 'multi_term_search_fields', None)
        if not search_fields:
            search_fields = getattr(self, 'search_fields', [])

        # search_all_icontains=True : tous les termes en __icontains (petites
        # tables, recherche fournisseur où le début du nom n'est pas connu).
        force_icontains = getattr(self, 'search_all_icontains', False)
        return apply_multiterm_search(
            queryset, search, search_fields, force_icontains=force_icontains
        )
