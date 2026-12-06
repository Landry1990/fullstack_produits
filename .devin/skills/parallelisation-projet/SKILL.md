---
name: parallelisation-projet
description: Use when a task in this repo is long, multi-step, or touches several independent areas (backend + frontend + i18n + tests) — project-specific rules for decomposing into run_subagent calls and running the mandatory final control agent (build, backend tests, fr/en translations, CHANGELOG entry). Complements the generic superpowers dispatch skills.
---

# Parallélisation — Fullstack Produits

> Référence complète : lire `docs/agent/parallelisation.md`.
> Complète `superpowers:dispatching-parallel-agents` avec les conventions du repo.

## Quand déléguer

- Exploration large (plusieurs fichiers/couches : backend, serializers, routes, store).
- Étapes self-contained sur des zones **disjointes** (pas de conflit de fichiers).
- Tâche multi-étapes type « fix backend + fix frontend + traductions + build ».

## Quand NE PAS déléguer

- Tâche triviale (1 fichier, 1-2 lignes) → faire soi-même.
- Besoin d'interaction utilisateur (clarification, choix de design).
- Dépendances séquentielles strictes.

## Comment

1. Découper en sous-tâches indépendantes.
2. `run_subagent` avec `is_background: true` en parallèle si fichiers disjoints,
   sinon en séquence.
3. Profils : `subagent_explore` (lecture seule) / `subagent_general` (écriture,
   commandes).
4. **Front-loader le contexte** — sous-agent stateless : chemins de fichiers,
   fonctions/classes/endpoints, ce qui est connu, livrable attendu, format de
   réponse.

## Agent de contrôle final (obligatoire)

Après les sous-agents, un dernier passage (sous-agent ou soi-même) :

- Cohérence contrat backend ↔ frontend.
- `npm run build` frontend.
- Tests backend pertinents : `docker exec fullstack_produits-backend-1 python
  manage.py test api.tests.test_<module> -v 2 --noinput`.
- Gardes-fous : `check_stock_boundaries`, `check_index_migrations`,
  `makemigrations --check` si modèles touchés.
- Traductions fr **et** en présentes.
- Entrée `CHANGELOG.md` rédigée.
