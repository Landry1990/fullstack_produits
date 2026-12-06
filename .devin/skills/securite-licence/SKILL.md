---
name: securite-licence
description: Use when working on licensing (keyday daily code, licence install/remove), Cython-protected files (settings.py, middleware_licence, utils_licence, views/licence.py, keyday.py), admin/superuser password resets on client servers, or anything touching licence enforcement, watchdog, or the zenith production mode.
---

# Sécurité & licence — Fullstack Produits

> Référence complète : lire `docs/agent/securite-licence.md`.
> Ce skill ne contient que les règles à ne jamais oublier.

## Règles rouges

- **Jamais contourner la compilation Cython** en production — le client ne reçoit
  que des `.so`. Modifier un fichier protégé = modifier le `.py` source +
  rebuild image prod (`docker compose -f docker-compose.prod.yml build backend`).
- Cython est une **barrière, pas un mur** : substitution `.so` → faux `.py`
  non bloquée (TODO : vérification SHA-256 au démarrage, cf. doc).
- Ne jamais logger/committer `DJANGO_SECRET_KEY` — elle sert à générer les
  codes keyday.

## Fichiers protégés (compilés en `.so` en prod)

`backend/backend/settings.py`, `api/middleware_licence.py`,
`api/utils_licence.py`, `api/views/licence.py`, `api/keyday.py`.

En dev le volume `./backend:/app` remet les `.py` — Cython n'affecte pas le dev.

## Mots de passe admin (serveur client)

```bash
# Interactif
docker exec -it zenith-pharma-backend python manage.py changepassword admin
# Non interactif / création superuser : voir doc (commandes complètes)
```

Dev : remplacer par `fullstack_produits-backend-1`.

## Keyday (code journalier 6 caractères, valide 24 h)

```bash
# Depuis le serveur du client (prod) ou le conteneur dev
docker exec zenith-pharma-backend python manage.py shell -c "from api.keyday import get_today_keyday; print(get_today_keyday())"

# Depuis le PC support (nécessite DJANGO_SECRET_KEY du client)
python backend/keyday_generator.py --secret="SECRET" [--date=YYYY-MM-DD]
```

Le pharmacien saisit le code dans « Mot de passe admin ou code journalier »
de l'écran d'activation — détection auto par le backend.
