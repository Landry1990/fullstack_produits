# Changelog — Fullstack Produits

> 📚 Archives mensuelles : `docs/changelog/YYYY-MM.md` (juin → septembre 2026).

## 2026-12-28 — Avoirs : motif par ligne en liste fermée

- Le champ `motif` des lignes d'avoir était un texte libre sans lien avec
  `type_avoir` de l'en-tête (on pouvait déclarer « Périmé » en haut et taper
  « cassé » sur une ligne). Sur décision utilisateur (option B), la colonne
  MOTIF du formulaire devient un `Select` fermé : Périmé, Avarié, Cassé,
  Non facturé, Erreur de livraison, Autre (`LINE_MOTIF_OPTIONS` dans
  `avoirs/utils.ts`). Une ligne nouvelle hérite du motif de l'en-tête —
  les retours mixtes se font en changeant uniquement les lignes concernées.
- Les anciens motifs texte libre restent affichés (option de secours dans
  le select + `getTypeAvoirLabel` qui passe les valeurs inconnues telles
  quelles) ; les affichages (détails, modale, impression) traduisent
  désormais les codes via `getTypeAvoirLabel`. Aucune migration (le champ
  `LigneAvoir.motif` reste un CharField, les codes y tiennent).
- Correctif revue : l'en-tête utilise `ERREUR_LIVRAISON` mais les motifs de
  ligne `ERREUR` (code backend `TYPE_CHOICES`) — une ligne héritée d'un
  avoir « Erreur de livraison » affichait la valeur brute dans le select.
  Le défaut est normalisé (`ERREUR_LIVRAISON` → `ERREUR`) et l'option de
  secours passe par `getTypeAvoirLabel` pour traduire les codes inconnus.
- Fichiers : `AvoirsForm.tsx`, `useAvoirsData.ts` (défaut `motif: typeAvoir`),
  `avoirs/utils.ts`, `AvoirsDetails.tsx`, `AvoirDetailsModal.tsx`,
  `AvoirPrintTemplate.tsx`.
- Vérifications : ESLint OK, build Vite OK.
- Alignements du détail (`AvoirsDetails.tsx`) : l'en-tête « STATUT » débordait
  sa colonne `w-12` — passé en `sr-only` (convention des colonnes icône,
  comme `AvoirsTable`) ; la quantité n'est plus dans une pilule grise
  (padding qui décalait visuellement la valeur vs « QTÉ ») mais en texte
  gras centré comme les autres cellules.

## 2026-12-28 — Avoirs : blocage des lots d'autres fournisseurs

- Un avoir n'a qu'un seul fournisseur au niveau document, mais la modale de
  sélection permettait de choisir des lots d'autres provenances (estompés
  mais cliquables) — retour envoyé au mauvais fournisseur. Sur décision
  utilisateur (option « bloquer »), le bouton « Choisir » est désormais
  désactivé sur ces lots avec infobulle, et l'en-tête de section rappelle
  « créez un avoir séparé pour ce fournisseur ». Pas de garde-fou backend
  ajouté (option non retenue) — à faire si besoin.
- Fichiers : `AvoirsLotModal.tsx`, locales `stock.json` fr/en
  (clé `other_suppliers_hint`).
- Compléments : chaque lot de la modale affiche son fournisseur sous le
  numéro de lot (gris discret / ambre si autre provenance) ; à la sélection
  d'un lot, le fournisseur de l'avoir est **auto-rempli** depuis le lot si le
  champ est vide, et le nom du fournisseur du lot s'affiche sur la ligne
  (`lot_fournisseur_nom`, affichage seul — non persisté).
- Vérifications : ESLint OK, JSON valides.

## 2026-12-28 — Modale sélection de lot : barre de défilement horizontale

- Effet de bord de l'harmonisation des polices : le tableau de la modale
  `AvoirsLotModal` (max-w-lg, cellules `px-4`) débordait horizontalement.
  Modale élargie à `max-w-xl`, padding cellules réduit à `px-2` et en-tête
  « PRIX ACHAT » en `whitespace-nowrap`.
- Fichier : `AvoirsLotModal.tsx`. Vérifications : ESLint OK, build Vite OK.

## 2026-12-28 — Harmonisation polices : cellules de données trop petites

- Audit global `text-xs` (~10,5 px sur racine 14 px) : sur choix utilisateur,
  périmètre limité aux écrans métier (caisse, stock, commandes, avoirs +
  divers). Les **cellules de données** (`td`/`TableCell`, inputs de ligne)
  passent à `text-label` (13 px) ; les **en-têtes** de tableaux à `text-sm`
  (12,25 px). Badges, labels secondaires, toggles et méta conservés à
  l'échelle compacte.
- Fichiers : `FacturesTable`, `JournalCaisseTable`, `BulkCancelModal`,
  `ClotureDetailDialog`, `StockAnalysisTable`, `StockPilotagePanel`,
  `Cadencier`, `TraceurLots`, `CommandeDetails`, `CommandeList`,
  `ExportCommandeModal`, `SuggestionCommandeModal`, `CommandeProductRow`,
  `AvoirsTable`, `AvoirsDetails`, `AvoirsLotModal`, `AvoirDetailsModal`,
  `Transformations`, `AjustementsTable`, `ProductTabsContent`.
- Non traités (volontairement) : rapports/dashboards (`ModuleFinancier`,
  `StatistiquesFournisseur`, `RapportMensuel`, `PerformanceOverview`…),
  écran POS caisse, templates d'impression — à signaler si besoin.
- Vérifications : ESLint ciblé sur 20 fichiers OK, `npm run build` OK.

## 2026-12-28 — Périmés « lots à risque » : polices trop petites

- Même problème que le détail inventaire : les tableaux « Liste » et
  « Étagère » affichaient les données à ~10,5 px (`text-xs`). Base des deux
  tables en `text-label` (13 px), nom produit `text-base` (14 px), en-têtes
  et séparateurs de groupe `text-sm`.
- Fichier : `Perimes.tsx`. Vérifications : ESLint ciblé OK.

## 2026-12-28 — Détail inventaire : polices trop petites

- Les données du tableau de saisie s'affichaient à ~10,5 px (`text-xs` sur
  racine 14 px). Les colonnes desktop CIP/lot/péremption/rayon/PMP/théo./
  phys./écart passent à `text-label` (13 px), le nom produit et l'input de
  quantité à `text-base` (14 px), l'en-tête à `text-sm`. Mobile conservé
  compact (nom produit `text-sm`).
- Fichiers : `InventaireLineRow.tsx`, `InventaireDataTab.tsx`.
- Vérifications : 11 tests `InventaireDataTab` OK, ESLint ciblé OK.

## 2026-12-28 — Alerte péremption démarrage : « dans quelques jours »

- Les alertes de péremption à ≤ 7 jours forment désormais leur propre toast au
  démarrage (« … perime(ent) dans quelques jours ») au lieu d'être noyées dans
  le message « ce mois » du bucket 0-29 jours. Le reste du découpage mensuel est
  inchangé ; niveau `critical` (toast persistant + son) aligné sur ce seuil.
- Fichiers : `ExpirationAlertToast.tsx`, locales `stock.json` fr/en
  (clé `perimes.toasts.days`).
- Vérifications : JSON valides, ESLint ciblé OK.

## 2026-12-27 — PDA : bloc catalogue lisible sur petit écran

- Correction de la compression du titre/compteur du catalogue : les boutons
  à largeur non réductible prenaient toute la place dans la disposition en ligne.
- Bloc désormais vertical : informations en pleine largeur, puis actions empilées
  et étirées ; boutons d’au moins 44 points de haut et textes centrés.
  Le bouton de nettoyage des scans profite aussi de cette hauteur tactile.
- Fichier : `pda-inventaire/src/screens/HomeScreen.tsx` (styles uniquement).
- Vérifications : export Expo Web OK et `git diff --check` OK.
  Contrôle visuel sur le PDA physique restant à effectuer.

## 2026-12-27 — Recomptage Excel : choix rayon/forme et colonnes compactes

- Les exports des écarts et de la sélection ouvrent désormais un dialogue
  shadcn/ui « Par Rayon » / « Par Forme », annulable sans téléchargement.
  Un seul onglet est généré, trié par catégorie puis par nom ; la colonne de
  catégorie reflète le choix, avec « Sans rayon »/« Sans forme » si absent.
- Colonnes de quantités à largeurs fixes compactes (9/9/8/11 caractères),
  en-têtes sur plusieurs lignes et hauteur adaptée. Options Excel facultatives,
  sans changer la mise en page des autres exports.
- Ajout de `produit_forme` en lecture seule au serializer des lignes et
  préchargement `produit__forme` sur les trois chemins de lecture ; aucune migration.
  Repli sur l’objet produit pour les lignes locales non encore synchronisées.
- Raccourcis de suppression/saisie suspendus pendant le dialogue d’export.
- Fichiers : `serializers/inventory.py`, `views/stocks/inventaire_main.py`,
  `test_inventaire_bulk.py`, types inventaire, `InventaireDataTab{,.test}.tsx`,
  `excelExport.ts` et ses tests, locales stock fr/en.
- Vérifications : 665 tests Web OK (7 ignorés), 25 tests backend inventaire OK,
  dont exposition de la forme et absence de N+1 ; ESLint ciblé et build Vite OK.
  Typecheck global toujours bloqué par le setup de tests et les imports de types PDA.

## 2026-12-27 — Inventaire Web : exports Excel de recomptage

- Ajout dans le tableau de saisie de « Excel — Écarts » (tous les écarts
  non nuls) et « Excel — Sélection » (lignes cochées, même à écart nul).
- Export selon le tri courant, sur toute la liste y compris les lignes
  virtualisées : produit, CIP, lot, péremption, rayon, théorique, quantité
  comptée, écart recalculé et colonnes vides « Quantité recomptée »/« Observation ».
- Réutilisation de l’export Excel existant avec en-tête pharmacie et numéro
  d’inventaire ; langue du document indépendante de l’interface. Aucune écriture
  serveur ni modification de stock. Export des écarts disponible en lecture seule.
- Fichiers : `InventaireDataTab.tsx`, `InventaireDataTab.test.tsx`,
  `public/locales/{fr,en}/stock.json`.
- Vérifications : 660 tests OK (7 ignorés), dont 7 tests de recomptage
  (contenu Excel réel, sélection, tri, absence d’écarts, lecture seule/langue,
  erreur de téléchargement et virtualisation), ESLint ciblé et build Vite OK.
  Typecheck global bloqué par `src/test/setup.ts` (`cancelAnimationFrame`) et
  les imports de types PDA (`verbatimModuleSyntax`) exposés par le test de
  nettoyage local ajouté plus haut dans cette session.
- Déploiement frontend local via `pwsh -File ./deploy.ps1 -Target frontend` :
  build/postbuild OK, rechargement nginx OK ; accueil HTTP 200, configuration nginx
  valide et traductions de recomptage vérifiées via HTTP. Backend/DB/PDA non déployés.

## 2026-12-27 — PDA : nettoyage local des scans envoyés

- Ajout sur l’accueil de « Vider les scans déjà envoyés » avec confirmation :
  nettoyage uniquement des lignes locales marquées synchronisées, sans appel
  serveur, sans effacer le catalogue, les périmètres ou les scans en attente.
- Retour du nombre de lignes nettoyées ; message explicatif si la synchronisation
  les a déjà effacées automatiquement. Les inventaires du serveur restent visibles.
- « Purger » renommé « Réinitialiser le cache » et confirmations de suppression
  d’inventaire explicites sur leur effet PDA **et Web** ; traductions fr/en.
- Fichiers : `pda-inventaire/src/screens/HomeScreen.tsx`, `services/localStorage.ts`,
  `i18n/{fr,en}.ts`, test Web `pdaLocalCleanup.test.ts`.
- Vérifications : 2 tests ciblés OK ; suite Web 653 tests OK (7 ignorés).
  Typecheck PDA bloqué par les erreurs
  `TextInputType`/refs et `null` dans `ProductCard`, `ScannerInput` et
  `useScannerController` (fichiers non modifiés). Validation sur appareil restante.

## 2026-12-26 — Inventaire PDA : comptage à l’aveugle par inventaire

- Ajout de `Inventaire.blind_counting` (défaut `False`) et migration additive
  `0316_inventaire_blind_counting` : les inventaires existants restent standard.
  Le mode est fixé dès la création pour éviter les changements pendant un
  comptage hors ligne ; rejet explicite de sa modification par l’API.
- Option à la création sur PDA et Web, traductions fr/en. Le mode est renvoyé
  dans la liste et le détail puis porté par l’inventaire sélectionné sur le PDA.
  Badge de comptage à l’aveugle sur l’accueil et dans le scanner.
- Après scan : lots et dates conservés, stocks théoriques/globaux et écarts
  masqués ; quantités initialement vides, jamais préremplies avec le théorique.
  Les raccourcis de scan continu/rapide sont désactivés dans ce mode afin que
  la modale s’ouvre systématiquement. Masquage aussi dans les restants à compter.
- Les clients annoncent `inventory_client=pda-v1|web-v1`. Les anciens clients
  ne voient pas les inventaires aveugles et ne peuvent pas les créer/ouvrir.
  Le théorique et les écarts restent calculés côté serveur pour le rapprochement
  Web. Ce mode est une aide au comptage, pas une restriction d’accès : le
  catalogue hors ligne conserve ses stocks et les droits produits ne changent pas.
- Fichiers : modèle/serializers inventaire, `serializers_optimized.py`,
  `views/stocks/inventaire_main.py`, migration 0316, tests inventaire ;
  formulaire de création Web, hook éditeur, clients API et locales stock ;
  services PDA, HomeScreen, ScannerScreen, ProductCard, RestantsSheet,
  contrôleur de scan, utilitaire `countingMode.ts` et locales PDA.
- Vérifications : 44 tests backend ciblés inventaire OK ; suite frontend
  651 tests OK (7 ignorés), dont 6 tests des quantités initiales PDA ;
  typecheck Web/PDA, ESLint ciblé et export Expo Web OK.
  Test sur appareil Android physique restant à effectuer.

## 2026-12-26 — Tâches planifiées : exécution asynchrone + verrou anti-concurrence

Correctifs issus de la revue du commit `becadaf6` :

- **Backups en tâche de fond** — `POST system-admin/run_scheduled_task`
  exécutait `backup_database` (pg_dump) et `base_backup` (pg_basebackup)
  **synchronement** dans la requête : un dump dépassant le
  `proxy_read_timeout` nginx (300 s) renvoyait un 504 pendant que le backup
  continuait en silence. Les deux tâches partent désormais dans un
  `threading.Thread` (pattern `stock_levels_recalc`) : réponse **202** +
  `poll_url`, état publié en cache et exposé via le nouvel endpoint
  **`GET system-admin/scheduled_task_status/?task=<id>`** (états
  `idle|running|done|error` ; « running » sans verrou vivant → `error`,
  process mort détecté). `monthly_report` et `order_schedules` restent
  synchrones (commandes bornées). `RUNNABLE_TASKS` restructuré :
  `{cmd, audit, async, marker}`.
- **Verrou Redis par tâche** (`systemadmin_task_lock_<id>`, `cache.add`
  atomique, TTL 10 min sync / 2 h async, libéré en `finally` + expire seul
  si le process meurt) : double-clic, double admin ou chevauchement avec la
  sauvegarde planifiée → **409** au lieu de deux `pg_dump` concurrents.
- **`monthly_report.can_run`** = `enabled and has_channel` : le bouton
  « Exécuter » disparaît quand le rapport est désactivé ou sans canal —
  `send_monthly_report` sortait en WARNING (exit 0) → faux « succès ».
- **Front** : `DiagnosticsTab` poll `scheduled_task_status` (2,5 s) sur
  réponse 202, toast à la fin, timer nettoyé au démontage ; slash manquant
  corrigé sur `maintenance/stock_levels_recalc/` ; attributs ARIA
  combobox/listbox ajoutés au dropdown `SettingsSearch`.

Fichiers : `views/system_admin.py`, `tests/test_system_admin_exploitation.py`
(11 tests réécrits/ajoutés, `cache.clear()` au setUp — verrous persistants
entre tests), `systemadmin/DiagnosticsTab.tsx`, `settings/SettingsSearch.tsx`.
Vérif : 54 tests `test_system_admin_exploitation` OK, tsc + eslint propres.
Revue : l'état `running` du job est désormais posé par la vue **avant**
`t.start()` — un poll arrivant avant le premier `cache.set` du thread
lisait `idle` → faux échec côté front.

## 2026-12-26 — Recherche de paramètres dans le formulaire Pharmacie

~70 champs répartis sur 8 onglets → impossible de retrouver un réglage sans
connaître son onglet. Champ de recherche ajouté dans l'en-tête du
formulaire Paramètres :

- **`settings/searchIndex.ts`** — registre de 69 entrées `{field, tab,
  section, labelKey, sectionKey}` couvrant PharmacySettings +
  InvoiceSettings ; aucune clé i18n créée pour les libellés (réutilisation
  des `labels.*`, `sections.*`, `report_items.*` existants — 90 clés
  vérifiées présentes fr + en). `filterSettingsEntries()` : recherche sur
  libellé traduit + clé technique + titre de section, insensible casse et
  accents, ≥ 2 caractères.
- **`SettingsSearch.tsx`** — input avec dropdown : résultats groupés
  (libellé + `Onglet · Section` + clé technique en `code`), navigation
  clavier (flèches/Entrée/Échap), fermeture au blur.
- **Navigation** : clic → bascule l'onglet, `scrollIntoView` sur l'ancre
  `data-settings-section="<tab>:<section>"` posée sur chaque carte de
  section (18 ancres dans les 8 fichiers de tabs) + flash `ring-emerald`
  2,2 s.

Fichiers : `settings/{searchIndex.ts,SettingsSearch.tsx,searchIndex.test.ts}`
(nouveaux), `PharmacySettingsForm.tsx`, `*Tab.tsx` (ancres),
`locales/{fr,en}/pharmacy_settings.json` (`search.*`).
Vérif : 6 tests vitest OK, tsc + eslint propres.

**Correctifs post-test** :
- `scrollIntoView({block:'center'})` scrollait **tous** les ancêtres
  scrollables → l'en-tête de page sortait de l'écran après navigation.
  Remplacé par un `scrollTo` ciblé sur le conteneur interne
  (`data-settings-scroll`) + passe de correction à 800 ms (les animations
  de montage décalent la cible après la 1re mesure).
- `HeaderClock` : la date n'était masquée que sous `md` — en tablette
  (768–1024 px) la colonne droite (date + badge licence + user) débordait
  sur l'omnisearch → masquage étendu à `lg`.

## 2026-12-26 — Avertissements de cohérence à l'enregistrement des paramètres

Suite de l'onglet Diagnostic : les configs « activées mais incomplètes »
sont maintenant signalées **au moment de la sauvegarde**, pas seulement
dans le panneau diagnostic.

- **Helper partagé** `services/settings_validation.py` —
  `validate_pharmacy_settings(ps)` : source unique des règles de cohérence
  (rapport sans canal, SMTP vide, canal rapport coché mais désactivé,
  WhatsApp rapport sans numéro pharmacien, Telegram/WhatsApp incomplets,
  cloud S3 incomplet, destinations backup injoignables, rétention à 0 qui
  retombait silencieusement sur 30). Chaque alerte : `{code, check_id,
  category, severity, message, params}`.
- **PUT `/api/pharmacy-settings/`** retourne `warnings: [{code, message,
  params}]` — non bloquant : la sauvegarde réussit, le front affiche un
  toast warning par alerte (10 s), traduit via `settings:warnings.<code>`
  avec le message serveur en fallback.
- **Diagnostic refactorisé** : les checks Telegram/WhatsApp/SMTP/rapport/
  cloud/destinations consomment le helper (une seule source de vérité,
  plus de risque de dérive entre les deux listes) ; les zones saines
  gardent leur check « ok ».
- **Constat** : `monthly_report_enabled=True` par défaut sans destinataire
  → une install neuve déclenche `report_no_channel` — c'est exactement la
  config cassée historique, désormais visible dès le premier
  enregistrement.

Fichiers : `services/settings_validation.py` (nouveau),
`views/settings.py`, `views/system_admin.py`,
`context/PharmacySettingsContext.tsx`, `locales/{fr,en}/settings.json`,
`tests/test_settings.py` (14 nouveaux tests).
Vérif : 148 tests settings+system_admin OK, tsc + eslint propres.

## 2026-12-26 — Onglet « Diagnostic » : tâches automatiques + vérifications config

Objectif : fini les configurations silencieusement cassées (rapport mensuel
jamais envoyé, backup en faux succès, planification MAJ en échec — bugs
récurrents du changelog). Nouvel onglet **Diagnostic** dans Administration
Système (`/app/systeme`, admins) :

- **Panneau « Tâches automatiques »** (`GET/POST /api/system-admin/
  scheduled_tasks/` + `run_scheduled_task/`) : 7 tâches suivies — backup DB,
  base backup PITR, recalcul seuils min/max, rapport mensuel, rétention,
  commandes planifiées, MAJ auto. Chacune affiche planification, dernière
  exécution, prochaine et un statut (`ok` / `pending` / `late` / `never` /
  `disabled` / `misconfigured` / `info`). Rapport activé sans canal
  d'envoi → `misconfigured` (le bug « email jamais envoyé » serait visible
  immédiatement). Bouton « Exécuter » : backup, base backup, rapport
  (force), commandes planifiées — synchrones via `call_command` ; seuils
  via l'endpoint async existant `maintenance/stock_levels_recalc/` ;
  rétention et MAJ en lecture seule (destructif / onglet dédié).
  `late_count` remonté en badge rouge sur l'onglet.
- **Vérifications système** (`GET /api/system-admin/diagnostics/`) : DB
  (SELECT 1 + latence), Redis (roundtrip cache), disque (seuils 15 %/5 Go),
  licence, dossier backup accessible, destinations externes configurées
  (warning si injoignable), cloud S3 (error si activé incomplet), canal
  rapport mensuel, **SMTP manquant quand un destinataire email est
  renseigné** (error — cause exacte du bug historique), Telegram/WhatsApp
  activés mais incomplets.
- **Périphériques (ce poste)** : QZ Tray connecté, imprimante
  tickets/étiquettes configurée et détectée, tiroir activé — boutons
  test ticket/étiquette/tiroir réutilisant `qzPrinter.ts`.
- **Fix** : `backup_time` peut être une `str` (défaut non normalisé après
  `get_or_create`) — accepté time ET "HH:MM[:SS]".

Fichiers : `views/system_admin.py`, `tests/test_system_admin_exploitation.py`,
`systemadmin/{DiagnosticsTab,types}.ts(x)`, `SystemAdmin.tsx`,
`locales/{fr,en}/system_admin.json`.
Vérif : 46 tests system_admin OK (12 nouveaux), tsc + eslint propres.

## 2026-12-26 — Plan de commande expert : états stock frais après mouvement

Bug remonté : après une entrée de stock, le plan de commande expert restait
périmé jusqu'à 5 min (TTL) — un produit déjà réceptionné continuait d'être
suggéré → risque de double commande.

- **Backend** (`cache_invalidation.py`) : le flush produit débouncé
  (post-commit) purge désormais aussi `stock_pilotage_v2:*` (plan expert) et
  `suggestions:*` (moteur de suggestions — même bug potentiel), et rafraîchit
  les stats dashboard (`invalidate_on_sale` — la valorisation stock bouge à
  chaque mouvement). Nouveau receiver `MouvementStock` post_save/post_delete
  → filet de sécurité couvrant les écritures stock via `.update()` qui
  n'émettent pas de `post_save` Produit (réceptions, ventes, ajustements,
  avoirs, transferts, transformations, inventaires). `commandes_list:*` purgé
  à chaque save/delete de `Commande` (la clôture/annulation passe par des
  actions custom qui bypassent `perform_update` du `SimpleListCacheMixin` →
  statut périmé 120 s dans la liste).
- **Frontend** : `useStockPilotage` converti en React Query
  (`['stock-pilotage']`, staleTime 60 s) et ajouté à `INVALIDATED_KEYS` de
  `useStockRealtime` → refetch auto du panneau à chaque broadcast
  `stock_update` (déjà émis par réceptions, ajustements, inventaires).
  `loading` = `isPending` → pas de skeleton pendant les refetches en fond.
- **Tests** : 2 nouveaux dans `test_dashboard` (purge `stock_pilotage_v2:*` +
  `suggestions:*` sur `MouvementStock`, purge `commandes_list:*` sur save
  `Commande` — vérifiés via mock `delete_pattern` car LocMem en tests).

Fichiers : `cache_invalidation.py`, `tests/test_dashboard.py`,
`hooks/useStockPilotage.ts`, `hooks/useStockRealtime.ts`.
Vérif : 28 tests dashboard + 42 tests mouvements/stock OK, tsc + eslint propres.

## 2026-12-26 — Cache : libération du verrou anti-stampede en cas d'exception

- **`CacheGuard.__del__`** (cache_utils) : filet de sécurité qui libère le
  verrou quand le guard est garbage-collecté sans `publish()`. Couvre le cas
  où une exception est levée entre `get_or_wait` et `publish` dans les appels
  manuels (`commandes.list`, dashboard `stats`, `stats_heavy`,
  `manager_stats`, `hourly_traffic`, `revenue_chart`). Avant : verrou retenu
  jusqu'à `lock_ttl` (30s) → +3s de latence (`wait_timeout`) pour chaque
  requête sur la clé — répétable avec un paramètre invalide (ex.
  `fournisseur` non parsable dans `commandes.list`). `release()` reste
  idempotent et token-guarded ; no-op après `publish()`.
- Rappel périmètre : le commit `4953d75c` ("modale de clôture de caisse")
  embarquait aussi les étapes 2–3 du refactor cache ci-dessous — son message
  ne le mentionnait pas.

Fichier : `cache_utils.py`.

## 2026-12-26 — Cache : nettoyage du code mort (étape 3)

Suppression de ~330 lignes de code mort/no-op autour du cache (vérifiées par
grep sur tout `backend/` — aucun appelant, aucun test) :

- **`SearchCache`** : `get/set_search_results`, `get/set_product_list`,
  `get/set_product_detail`, `invalidate_product`, `get_cache_stats`,
  `DEFAULT_TTL`, `PREFIX_PRODUCT_DETAIL`. La clé `prod_detail:*` n'était
  jamais écrite → `invalidate_product` était un no-op appelé par les signaux
  `StockLot`/`CommandeProduit`/`FactureProduit` (1 DEL Redis inutile par save)
  → signaux supprimés de `cache_signals.py`, appels retirés des
  `perform_update`/`perform_destroy` du `CachedSearchMixin` (le flush global
  `invalidate_all_products` + le debounce font déjà le travail).
- **`CacheInvalidator`** (cache_utils) : classe entière supprimée —
  `invalidate_on_product_change` jamais connecté, `invalidate_on_stock_change`
  no-op.
- **`ClientDebtCache`** : `get/set_client_debt`, `get/set_unpaid_invoices_count`,
  `invalidate_all_clients`, `INVOICE_LIST_TTL` et les préfixes
  `UNPAID_COUNT`/`INVOICES` (clés jamais écrites) supprimés ;
  `invalidate_client` réduit à la seule clé réellement écrite.
- **`DashboardCache`** : les 18 helpers `get_*/set_*` (remplacés par
  `get_or_wait` dans les vues), `invalidate_user`, `invalidate_all`,
  `invalidate_on_stock_change` (purgeait des préfixes jamais écrits), le
  décorateur `cache_dashboard_stats`, les préfixes `LOW_STOCK`/`EXPIRING`/
  `PROMIS`/`ALERTS`, `STATS_TTL`. Bonus : `invalidate_on_sale` purge aussi
  `PREFIX_MANAGER_STATS` (les KPIs manager bougent à chaque vente).
- **`CacheMonitor`** (cache_signals) : supprimé, jamais instancié.

Fichiers : `cache_utils.py`, `dashboard_cache.py`, `cache_signals.py`,
`cache_invalidation.py`, `cache_mixins.py`. Vérif : `manage.py check` propre,
32 tests dashboard + stock_levels OK, smoke imports/invalidations en shell.

## 2026-12-26 — Cache : clés dashboard partagées + staleTime produits (étape 2)

- **Clés `DashboardCache` recléées en global (user_id=0)** pour les 4 endpoints
  aux données strictement globales : `heavy_stats` (marge + stock dormant),
  `manager_stats` (KPIs/objectifs/alertes), `hourly_traffic`, `revenue_chart`.
  Avant : N utilisateurs = N entrées Redis identiques + N calculs (5–60s de
  TTL). Après : 1 seule entrée et 1 seul calcul partagés. `stats` garde sa clé
  par utilisateur — sa payload contient `user_ca_today`/`user_sales_today`
  (CA personnel du jour), recléer par rôle aurait fait fuiter les chiffres d'un
  utilisateur vers les autres. Invalidation inchangée (purge par préfixe
  `PREFIX:*` qui couvre déjà `:0:`).
- **`staleTime` des queries produits 0 → 30s** (`useProduits`, `useProduit`) :
  React Query refetchait à chaque montage/navigation alors que le WebSocket
  `ws/stock/` patche déjà le cache et l'invalide (debounce 500ms), et que les
  listes backend sont déjà cachées 60s — 30s reste donc plus frais que le
  backend. `refetchOnWindowFocus` conservé.
- **Tests** : `cache.clear()` ajouté aux `setUp` de
  `DashboardManagerStatsTestCase` et `DashboardRevenueChartTestCase` — la clé
  partagée rendait visible le cache entre tests (et avec le Redis de dev).

Fichiers : `views/dashboard/core.py`, `tests/test_dashboard.py`,
`hooks/useProduits.ts`. Vérif : 28 tests dashboard OK, clé Redis
`dashboard_revenue:0:*` confirmée partagée, tsc + eslint propres.

## 2026-12-26 — Cache : 3 correctifs de cohérence (étape 1)

Analyse du système de cache (le WebSocket `ws/stock/` reste la source de
vérité temps réel — non touché) :

- **`CommandeViewSet.perform_create` n'invalidait pas `commandes_list:*`** :
  une commande créée restait invisible dans la liste jusqu'au TTL (120s).
  Ajout de `self._invalidate_cache()` (update/destroy/clôture le faisaient
  déjà).
- **Flush produits en rafale → debounced** : `post_save(Produit)` déclenchait
  `invalidate_all_products` (≈6 SCAN Redis) à chaque ligne vendue
  (`produit.save(update_fields=['stock'])` par ligne → ~30 flushs par vente
  de 30 lignes). `invalidate_produit_cache()` pose désormais un flag
  `cache.add` (3s) et n'exécute qu'un flush via `transaction.on_commit`.
- **`factures_list` non invalidée sur paiement** : le signal `Caisse`
  n'invaliait que la dette client → `montant_regle` pouvait rester périmé 60s
  pour les règlements partiels/recouvrements. Ajout de
  `cache.delete_pattern('factures_list:*')`.

Fichiers : `views/commandes/commandes.py`, `cache_invalidation.py`,
`cache_signals.py`. Vérif : flush debounced testé en shell, POST commande →
clé `commandes_list` purgée, 15 tests commandes OK.

## 2026-12-26 — UX : modal « Clôture de Caisse » allégé

Le modal était trop touffu (6 cartes empilées + 2 rangées de boutons pour une
seule tâche : saisir le montant compté). Version légère, structure conservée :

- **Cartes « Répartition » + « Ventes par mode » fusionnées** en une seule
  carte : lignes pharmacie/divers, total des ventes proéminent, et le détail
  par mode de paiement (Espèces/MTN/Orange) **replié par défaut** derrière un
  chevron « Ventes par mode ».
- **Formulaire « Ajouter un mouvement » sur une seule ligne** (type, motif,
  montant, bouton +) au lieu de deux.
- **Footer sur une ligne** : Confirmer (flex-1) + ticket (icône) + Annuler ;
  bannière d'état amincie.
- Espacement vertical resserré (`space-y-2`).

Fichier : `src/components/caisse/JournalCaisseClosingModal.tsx`.
Vérif : `tsc` + `eslint` propres, rendu contrôlé en navigateur (repli OK).

+ `JournalCaisseTable.tsx` : `whitespace-nowrap` sur les badges de mode de
  paiement (colonne MODE) — « MTN MOBILE MONEY » ne passe plus sur 2 lignes.

## 2026-12-26 — Fix : recherche par fournisseur dans Commandes

Le champ recherche de `/app/commandes/locales` ne trouvait jamais les
fournisseurs : le filtre était 100 % local (page courante uniquement) et ne
testait que `numero_facture`/`id`, pas le nom du fournisseur.

- **`search_mixins.apply_multiterm_search`** : `fournisseur__name` était pris
  pour un lookup explicite → filtre `name=<terme>` exact, aucun résultat pour
  un nom partiel. On distingue désormais lookup Django connu vs traversée de
  relation (`KNOWN_LOOKUPS`) et on ajoute `__istartswith`/`__icontains` comme
  prévu. Corrige la recherche de tous les viewsets qui traversent une relation
  (stock_lots, factures, paiements, avoirs, ruptures…).
- **`search_all_icontains`** (nouveau flag, activé sur `CommandeViewSet`) :
  tous les termes en `__icontains` — « cameroun » trouve « LABOREX CAMEROUN ».
- **`useCommandes`/`useCommandesState`** : `searchQuery` (debounce 350 ms)
  envoyé au backend via `?search=`, reset page 1 à chaque nouvelle recherche ;
  filtre local étendu au nom du fournisseur (`fournisseurNameMap` +
  `fournisseur_nom`).
- Placeholder fr/en mis à jour (« fournisseur, N° facture, ID »).

Vérif : `?search=labo` → 27, `ubipharm` → 18, `cameroun` → 45, `FAC` → 2.
`tsc` + `eslint` propres.

## 2026-12-25 — Filtres de dates : picker natif + calendrier react-datepicker sombre

Le calendrier des filtres de rapports était illisible en mode nuit : la popup
react-datepicker a `role="dialog"` → elle se prenait l'override sombre des
modales shadcn (fond #0f172a + texte clair) pendant que la lib gardait du
texte #000 → jours invisibles, liste « Time » blanche sur blanc.

- **`ReportFilters` : react-datepicker → inputs natifs** (`LocalizedDateInput`
  étendu à `date`/`month`/`datetime-local`), même picker que `SalesFilters`
  (popup OS sombre, week-ends rouges). Format des params inchangé
  (`YYYY-MM-DD`, `YYYY-MM`, `YYYY-MM-DDTHH:mm`). Bonus : l'ancien code passait
  par `toISOString()` (décalage UTC possible d'un jour) — réglé de fait.
  `safeDate` retiré du hook (inutilisé).
- **`index.css` : thème sombre react-datepicker complet** (jours, en-tête,
  hover, sélection primaire, navigation, colonne time, dropdowns mois/année,
  triangle) — corrige les pickers restants : JournalCaisse, Clotures.
- **`color-scheme: dark`** sur les inputs `date`/`month`/`datetime-local`/
  `time`/`week` en `.theme-midnight` (icône calendrier claire).

Vérif : `tsc` + `eslint` propres, build OK, calendrier visible en navigateur.

## 2026-12-25 — Fix : rapport « Ventes par Opérateur (Lots) » (dates Excel + remises)

Deux problèmes remontés sur l'export Excel du centre de rapports :

- **Colonne « Date/Heure » brute** : l'export Excel recopiait les chaînes ISO
  (`2026-12-17T21:29:28.018463`) sans formatage. Les valeurs texte passent
  désormais par `formatValue` avec la locale documentaire (dates lisibles,
  mois/statuts traduits) — bénéficie à tous les rapports tabulaires
  (`useCentreRapports.ts`, `formatValue` accepte un param `locale`).
- **« Remise (F) » à 0 alors qu'une remise était autorisée** : la colonne
  lisait `FactureProduit.discount` (remise ligne unitaire) alors que les
  remises sont le plus souvent globales (`Facture.remise`). `remise` affiche
  désormais le total ligne (`discount × quantité`, cohérent avec
  `remise_lignes` du rapport remises) et nouvelle colonne
  **`remise_facture`** = remise globale de la facture, affichée une seule
  fois par facture (sous-requête min(id), juste aussi à travers la
  pagination) pour que la somme reste correcte. `montant` devient le net
  `(prix_vente − discount) × quantité`, comme `ttc_ligne`.
  Labels `column_labels.remise_facture` fr/en.

Vérif : 12/12 tests rapports OK, endpoint testé en shell (FAC-026187 →
`remise_facture: 5.0`), `tsc` + `eslint` propres, locales JSON valides.

## 2026-12-22 — Revue de code + correctifs (caisse tactile, échéances, périmes)

Revue complète des changements non commités (2 sous-agents) puis corrections :

- **Fix réel « Échéancier »** : les hooks `useCommandes.ts` corrigés
  précédemment sont du code mort — la page Commandes passe par
  `useCommandeActions.ts`. Ajout de l'invalidation
  `['dashboard','echeances']` dans `handleCloturerCommande` et
  `handleAnnulerReception` (le widget se rafraîchit désormais
  vraiment après réception/annulation).
- `CaisseTouchGrid` : borne de pagination ajoutée (retour page 1 si la
  liste rétrécit — même logique que `FacturesTable`) ; `part_client`
  `!== null` → `!= null` (évite `NaN F` si `undefined`), idem
  `FacturesTable`.
- `Numpad` : la touche ⏎ n'est plus rendue quand `onEnter` est absent
  (ex. `CouponGenerateModal`) ; `0`/`00` s'élargissent à `col-span-2`.
- `useIsTouchDevice` : état initial paresseux (`maxTouchPoints` /
  `pointer:coarse`) — supprime le flash du tableau dense sur tactile.
- `Perimes` : sélecteur de période pour « Pertes par mois » (6/12/24 mois,
  `periode_mois` n'est plus en dur à 24) + clé `perimes.monthly.period`
  fr/en.
- Backend : suppression des instructions mortes laissées par la passe
  ruff F841 (`bulk_actions_mixin.py` bloc queryset inutilisé +
  `import Max`, `test_mise_en_place.py` `date.today()` nu,
  `test_inventory_consistency.py` `sum(...)` nu).

Vérif : `eslint` + `tsc --noEmit` propres, locales JSON valides,
`py_compile` OK, tests `test_mise_en_place` + `test_inventory_consistency`
**15/15 OK**.

## 2026-12-22 — Doc : plan haute disponibilité (serveur auxiliaire)

Nouveau `docs/agent/haute-disponibilite.md` : failover d'un serveur
auxiliaire si le principal ne démarre pas / tombe en panne, avec
priorité rendue au retour. La config PG actuelle (`wal_level=replica`,
`archive_mode=on`) permet déjà le streaming. Options A (standby
manuel, recommandée) / B (semi-auto watchdog) / C (Patroni) +
checklist promotion, `pg_rewind`, bascule réseau 2 IPs, points zenith
(licence hardware, wal_archive à shipper). Statut : **prévisionnel**.

## 2026-12-22 — Postgres : cache dimensionné pour la croissance

Contexte : 10 postes simultanés visés, la DB pharma grossit vite
(MouvementStock, Facture, AuditLog). Limite conteneur inchangée (2G).

- `shared_buffers` 256MB → **512MB** (~25 % de la limite, couvre une
  DB jusqu'à ~1-2 GB en cache partagé ; mesuré : 287 MB aujourd'hui).
- `effective_cache_size` 1GB → **1,5GB** (cohérent avec la limite 2G).
- `maintenance_work_mem` 64MB → **128MB** (VACUUM/CREATE INDEX plus
  rapides sur les grosses tables).
- `work_mem=16MB` et `max_connections=300` inchangés — 10 postes ≈
  20-50 connexions réelles, très loin du plafond.
- Fichiers : `docker-compose.yml` + `docker-compose.prod.yml`.
  Dev appliqué (db recréée) ; **prod : pris au prochain déploiement client**.

## 2026-12-22 — Fix : « Échéancier prioritaire » pas rafraîchi après un règlement

Symptôme : après un règlement fournisseur, le widget dashboard gardait
les anciennes échéances (cache React Query `['dashboard','echeances']`,
staleTime 5 min, jamais invalidé).

- `useInvalidateSupplierDashboard` (`hooks/useSupplierDashboard.ts`)
  invalide désormais aussi `['dashboard','echeances']` — couvre
  `createPaiement` et `deletePaiement` (`useFinanceFournisseurs`).
- `useClotureCommande` et `useAnnulerReception`
  (`hooks/useCommandes.ts`) : même invalidation (une réception crée la
  dette, son annulation la supprime).

## 2026-12-22 — Backend : passe ruff ciblée (95 problèmes → 0)

`ruff check` (0.17.6, venv `backend/my_env01`) sur règles ciblées
`F401,F841,F811,F541,RUF100,S112` — ~52 fichiers, diffs minimaux :

- **F401/F811** : imports inutilisés ou redéfinis supprimés (~70 sites).
  Exception : `apps.py` `ready()` — imports signals à effet de bord
  marqués `# noqa: F401` (les retirer casserait l'enregistrement des
  handlers).
- **F841** : variables assignées jamais utilisées (`--unsafe-fixes`,
  l'expression à effet de bord est conservée) — ex. `latest_cp_dates`
  dans `bulk_actions_mixin.py`.
- **S112** (`try/except: continue`) : 8 sites volontaires (smoke tests,
  catégories optionnelles purge/audit_indexes) → `# noqa: S112` avec
  justification.
- **F541/RUF100** : f-string sans placeholder, directives noqa mortes.
- Vérif : `py_compile` OK, `manage.py test` smoke (crash/routes/post/
  documents) **13/13 OK**.

## 2026-12-21 — Frontend : lint et typecheck à zéro

- **3 erreurs `tsc --noEmit`** corrigées : `aria-label`/`title` en
  `string | null` (`CaisseTouchGrid`, `PageTitle` → `?? undefined`),
  `decode_range(ws['!ref'])` → fallback `'A1'` (`excelExport.ts`).
- **12 warnings eslint** corrigés : deps `react-hooks/exhaustive-deps`
  (`useCallback` pour fetchEcheances/fetchTVAs, `useMemo` pour
  allProducts, deps `t`/`user`/`pendingSales`, suppression deps
  inutiles `clientsHook`/`ui`), directive disable inutilisée
  (`usePrint`), `react-refresh/only-export-components` (export nommé
  dans `ErrorBoundary`, helper `admin()` étendu dans `routes.tsx`).
- `eslint.config.js` : `coverage/` ajouté aux ignores (fichiers générés).
- Résultat : `npm run lint` 0 problème, `tsc` exit 0.

## 2026-12-20 — Périmés : pertes par mois dans le Dashboard

Objectif : voir le montant des périmés sortis du stock par mois, avec le
détail produits et un export Excel.

- Backend : action `stock-adjustments/perimes_par_mois/`
  (`api/views/stocks/adjustments.py`) — ajustements `PERIME` groupés par
  mois de **péremption du lot** (`stock_lot__date_expiration`), pas de
  sortie : un lot expiré en nov. destocké en déc. compte en novembre.
  Valorisés au **prix d'achat** du lot
  (`-quantity_change × price_cost` : sorties en positif, remises en stock
  « Annulation sortie périmée » en déduction du mois). Param
  `?periode_mois=` (défaut 12, max 120), items détaillés inline par mois.
- Frontend `Perimes.tsx`, onglet Dashboard : carte « Pertes par mois »
  entre Prévisions et Top Produits — tableau des mois (opérations, qté
  nette, valeur coût), ligne cliquable → toggle affichant le détail
  (produit cliquable, lot, date, badge « Remise en stock », qté, valeur).
  Bouton Excel : export de toutes les lignes (mois, date, produit, lot,
  expiration, type, qté, valeur) + ligne TOTAL, via `exportToExcel`
  existant.
- i18n `perimes.monthly.*` en fr et en (`locales/{fr,en}/stock.json`).

## 2026-12-18 — Caisse centralisée : adaptation écrans tactiles

Objectif : rendre la caisse centralisée utilisable au doigt sur tout
terminal tactile (borne POS, PC tactile, tablette — toute taille).

- `src/hooks/useIsTouchDevice.ts` : détection `navigator.maxTouchPoints
  > 0 || pointer:coarse` (couvre les portables tactiles hybrides dont le
  pointeur principal reste la souris).
- `src/components/ui/Numpad.tsx` : pavé numérique tactile (chiffres,
  `00`, `.`, C, ⌫, ⏎=ajouter), clés 48 px, état contrôlé par `value`/
  `onChange`.
- `PaymentModal` (caisse) + `CouponGenerateModal` : numpad affiché sous
  le champ montant quand `isTouch` ; `inputMode="none"` sur le champ pour
  supprimer le clavier virtuel OS en doublon (le clavier physique/scanner
  reste fonctionnel). La touche ⏎ reproduit la logique Entrée
  (montant < reste → choix du mode ; sinon ajout direct).
- `FacturesTable` : sur écran tactile, lignes `py-4` (~56 px), bouton
  « Encaisser » `h-11`, menu actions `size-11`, suppression coupon
  `size-8` — cibles ≥ 44 px. Rien ne change sur écran non tactile.

## 2026-12-18 — Rollout pharmaco MQ chez les clients installés

Objectif : activer monographies/contre-indications/interactions chez les
clients prod (l'app était déjà codée — `ClinicalService`, `clinical/check`,
`ClinicalAlerts` en caisse, panneau pharma — mais les données ne
partaient pas).

- `backend/dci/export/mq_*.csv` (~75 Mo) désormais **versionnés** : le
  `.gitignore` n'exclut plus que les binaires MyISAM (`*.MYD/MYI/FRM`).
  Les CSV servent au runtime du panneau pharma ET à l'import en base.
- `deploy.ps1` (`all-full`/`backend-full`) : après `setup_dci_prod`,
  lance `import_mq_data` **uniquement si `DrugInteraction` est vide**
  (one-shot — l'idempotence existe mais la boucle d'update coûte des
  minutes), puis `match_mq_by_name` + `link_dci_produits` à chaque
  release (safe, ne touche que les produits non liés). Étape ignorée si
  `dci/export/` absent de l'image.
- Doc : procédure ajoutée à `docs/agent/deploiement.md`.

## 2026-12-18 — Fix : recherche client sans effet dans le Journal des Ventes

Symptôme : taper un nom client dans la recherche ne retournait rien.

Cause : le nom affiché en liste vient de `Facture.client_name_override`
(nom saisi manuellement à la vente — ex. « HAPPI ANDRE » alors que le
client lié est « CLIENTS DIVERS »), or `FactureSearchFilter` ne cherchait
que sur `client__name`, `numero_facture` et produits.

Fix : critères étendus à `client_name_override__icontains` et
`ayant_droit__nom__icontains` (le nom du bénéficiaire assurance est
aussi affiché/recherchable). Vérifié : `?search=HAPPI` → FAC-026190.
Fichier : `backend/api/views/ventes/factures.py`.

## 2026-12-18 — Facture A4 : QR code, icônes, police Inter, filigrane

- **QR code de vérification** dans l'en-tête à gauche du badge FACTURE
  (composant `InvoiceQrCode`, `bwip-js` `toSVG` `bcid: qrcode` en import
  dynamique, 64 px) — contenu `numero_facture|date|total_ttc`.
- **Icônes lucide** dans l'en-tête et les boîtes : `MapPin`/`Phone`/`Mail`
  dans `PharmacyContactBlock` (partagé — bénéficie à tous les documents),
  `User`/`Phone` boîte client, `Calendar`/`User`/`CreditCard` détails.
- **Police Inter** pour le texte du document (montants conservés en
  `font-mono`/Zenith Numeric).
- **Filigrane** : `settings.logo` centré à 6% d'opacité derrière le
  contenu, repli sur `/logo.png` (logo appli) si la pharmacie n'a pas
  de logo — s'ajuste automatiquement dès qu'un logo est configuré.
- Fichiers : `InvoiceTemplate.tsx`, `PharmacyContactBlock.tsx`.
  Build Vite OK, rendu vérifié sur FAC-026190.

## 2026-12-17 — Facture A4 : template densifié (trop de blanc)

- Conteneur `p-4` → `px-4 py-2`, en-tête `mb-4/pb-3` → `mb-3/pb-2`,
  logo `w-20` → `w-16`, titre `text-2xl` → `text-xl`, badge
  FACTURE `px-6 py-2` → `px-5 py-1`.
- Boîtes Client/Détails `gap-4 mb-4 p-3` → `gap-3 mb-3 p-2.5`.
- Table produits : en-tête `py-2` → `py-1.5`, lignes `py-1.5` → `py-1`,
  `mb-4` → `mb-2`, barre récap `py-2` → `py-1.5`.
- Pied : `mt-4/pt-3` → `mt-3/pt-2`, analyse TVA `p-3 mb-4` → `p-2 mb-2`,
  montant en lettres `p-3` → `p-2`, totaux `mt-4` → `mt-1`.
- **Bloc cachet** (principal blanc) : `mt-4 pt-4` + label `mb-6` +
  cadre `h-20` → `mt-2 pt-2` + `mb-1` + `h-10`.
- **Pied fusionné** : « Analyse TVA » et « Montant en lettres » regroupés
  en un seul cadre (titre intégré, montant en ligne `label + valeur`,
  lignes TVA `py-0.5`) — 2 boîtes et ~50 px de gagnés.
- **Suppressions demandées** : ligne « Validé par » des détails de
  facturation, mention « Document système certifié » de la barre récap,
  et **bloc « Cachet & Signature » entièrement retiré** (label + cadre
  pointillé) sur demande utilisateur.
- **Totaux sur une ligne** : `TOTAL HT | TAXES (TVA) | NET À PAYER`
  (segments inline ; tiers-payant patient/assurance passe sur une 2e
  ligne seulement si présent). Helper `TotalRow` supprimé.
- **« Montant en toutes lettres »** sorti du cadre TVA → bandeau pleine
  largeur sous le pied, une seule ligne (`whitespace-nowrap` + ellipsis).
- **QR code de vérification** dans l'en-tête, à gauche du badge FACTURE
  (composant `InvoiceQrCode`, `bwip-js` `toSVG` `bcid: qrcode` en import
  dynamique, 64 px) — contenu `numero_facture|date|total_ttc`.
- Fichier : `frontend/frontend/src/components/printing/InvoiceTemplate.tsx`.
  Build Vite OK, rendu vérifié sur FAC-026190.

## 2026-12-17 — Fix : le bouton Imprimer déconnectait l'utilisateur

Symptôme : cliquer « Imprimer » (modale nom client → fenêtre A4) tuait la
session — le user était renvoyé au login et déconnecté partout.

Cause racine : `useAutoLogout` ne rafraîchissait `lastActivityTime`
(localStorage partagé entre onglets) que lorsque le timeout était actif.
Or avec un poste/caisse ouvert (`activePoste`), le timeout est désactivé
→ les listeners d'activité n'étaient jamais attachés → le timestamp
vieillissait indéfiniment. La fenêtre d'impression (`PrintPage` sous
`ProtectedRoute` → même hook) charge sans `POS_TAB_KEY` → `activePoste`
null → timeout actif (30 min) → `checkAndLogout()` immédiat lisait le
timestamp périmé → `logout()` → `POST /api/auth/logout/` révoque le
token côté serveur (`users.py` `Token.objects.filter(user).delete()`)
→ 401 sur l'onglet principal. Reproductible dès que le poste était
ouvert depuis plus longtemps que le timeout configuré.

Fix : `lastActivityTime` est désormais mis à jour sur toute activité
**même quand l'auto-logout est désactivé** (listeners attachés dès qu'un
user est connecté ; seul le déclenchement du logout reste conditionné au
timeout). Le timestamp partagé reste frais → plus de logout parasite
dans les fenêtres d'impression.

- Fichier : `frontend/frontend/src/hooks/useAutoLogout.ts`.
- Vérif : tsc + ESLint propres, 18/18 tests `RouteGuards` OK ; endpoints
  PATCH `factures/{id}/`, `print_data`, `invoice-settings`,
  `pharmacy-settings` testés en 200.

## 2026-12-17 — Restauration des graisses typographiques (revert c293a0d4)

Le commit d'harmonisation `c293a0d4` (14/12) avait aplatit toutes les
graisses (`font-bold`/`font-semibold` → `font-normal`) sur ~320 fichiers :
noms de produits, quantités en stock, montants, titres — l'UI perdait
toute hiérarchie visuelle (plainte : « beaucoup d'éléments devenus moches »).

- Restauration mécanique de **3542 poids** via script d'analyse du diff
  (alignement des lignes avant/après, remise du poids le plus fort quand
  il avait été réduit). 33 lignes ignorées dans `CreancesTable.tsx`
  (fichier déjà modifié localement).
- Conserve tous les autres changements du commit (sudo, audit, prints) —
  seuls les poids `font-*` sont restaurés.
- Exemples : recherche produit → nom `font-bold`, stock `font-semibold`
  émeraude, prix `font-bold` ; montants et totaux re-gras partout.

## 2026-12-16 — POS partagé : n'importe quel vendeur facture sur un POS ouvert

Besoin : user1 ouvre un point de vente (comptoir physique) ; user2/3/4
doivent pouvoir facturer dessus — le sudo (`validation_user` →
`Facture.created_by`/`validated_by` + `paiement.user`) identifie le
vendeur réel, le poste n'est qu'un comptoir partagé.

- **`SaleFinalizer._validate_poste_vente`** : suppression du blocage
  propriétaire sur les postes **sans caisse** en mode non-centralisé
  (« Seul X peut encaisser ici ») — un POS est désormais utilisable par
  tous dans les deux modes. Les postes rattachés à une caisse restent
  réservés à leur caissière (totaux de clôture mélangés sinon).
- **Fallback `poste_vente_id` absent** : poste du vendeur → sinon
  n'importe quel POS ouvert (`caisse__isnull=True`), couvre aussi
  `sync_mobile` et les clients n'envoyant pas le poste.
- **Web (`useFacturationState`)** : `poste_vente_id` = poste du user, sinon
  un POS partagé ouvert — un vendeur sans poste peut vendre sur le
  comptoir. Jamais un poste rattaché à une caisse (refusé backend).
- **`CaisseViewSet._check_poste_vente`** (encaissement) : accepte tout
  POS partagé ouvert, pas seulement le poste du user.
- Tests : `test_validate_poste_vente_wrong_user_non_centralized` adapté
  (un autre vendeur peut vendre sur un POS), +1 cas. 29/29 OK.
- Fichiers : `backend/api/services/sale_finalizer.py`,
  `backend/api/views/ventes/caisse.py`,
  `backend/api/tests/test_sale_finalizer.py`,
  `frontend/frontend/src/hooks/useFacturationState.ts`.

## 2026-12-16 — Audit routage vente → caisse : 3 trous corrigés

Vérification demandée après observation d'un autre logiciel où des ventes
n'arrivaient pas à la caisse. Audit du chemin `Facture.poste_caisse` /
`poste_vente` — trois défauts trouvés et corrigés :

- **Web centralisé bloqué pour les vendeurs non-superuser** : le frontend
  envoyait le `poste_vente_id` de la caissière (sans `poste_caisse_id`) ;
  `_validate_poste_vente` refuse un poste rattaché à la caisse d'un autre
  user → 400, la vente n'arrivait jamais. Désormais le web envoie le
  poste du **vendeur** + `poste_caisse_id` explicite (la caisse affichée
  comme sélectionnée dans PaymentModal, même fallback « 1er poste avec
  caisse ») — attribution correcte au poste vendeur au passage (les
  ventes superuser étaient créditées au poste de la caissière).
- **Fallback « dernière caisse ouverte » supprimé en multi-caisses**
  (`SaleFinalizer._resolve_poste_caisse`) : sans caisse explicite ni
  poste rattaché à une caisse, >1 caisse ouverte → 400 « préciser la
  caisse destinataire » au lieu de router silencieusement vers la plus
  récente. Mono-caisse : fallback conservé.
- **`sync_mobile` (`POST /factures/mobile/`)** : `poste_vente_id` et
  `poste_caisse_id` étaient ignorés du payload → toujours le fallback.
  Ils sont maintenant transmis.

- Tests : +3 dans `test_sale_finalizer.py` (multi-caisses sans choix →
  refus ; caissière sur son poste en multi-caisses ; flux web complet
  vendeur non-superuser). 28/28 OK, Facturation vitest OK.
- ⚠️ `test_facturation.test_totals_with_tva` échoue aussi sans ces
  changements (1195 vs 1193, arrondi) — échec pré-existant non lié.
- Fichiers : `backend/api/services/sale_finalizer.py`,
  `backend/api/views/ventes/facture_mixins/sales_actions.py`,
  `backend/api/tests/test_sale_finalizer.py`,
  `frontend/frontend/src/hooks/{useFacturationState,useSaleCompletion}.ts`,
  `frontend/frontend/src/types/finance.ts`.

## 2026-12-16 — Nouveaux logos (normal / Noël / Pâques) + icônes

- Remplacement de `public/logo.png` par le nouveau logo croix+feuille et
  ajout des variantes saisonnières détourées : `logo-christmas.png`
  (bonnet) et `logo-easter.png` (œufs). Fond blanc retiré (flood-fill
  depuis les bords) pour rester propre sur la sidebar sombre.
- `ZenithLogo` sélectionne l'image via `useSeason()` (décembre = Noël,
  semaine pascale = Pâques, override `?season=` inchangé) — les overlays
  SVG bonnet et emoji 🐰 sont supprimés.
- `favicon.png`, `apple-touch-icon.png` (fond blanc : iOS remplit la
  transparence en noir) et `pwa-icon-{192,512}` régénérés depuis le logo
  normal ; `?v=` passé à `20261216` dans `index.html` et `manifest.json`.
- Fichiers : `frontend/frontend/public/{logo,logo-christmas,logo-easter,
  favicon,apple-touch-icon,pwa-icon-*}.png`,
  `frontend/frontend/src/components/ZenithLogo.tsx`,
  `frontend/frontend/{index.html,public/manifest.json}`.

## 2026-12-14 — Perf frontend : virtualisation Créances + code mort Promis

- Audit perf : les grands écrans paginent déjà côté serveur (produits 50,
  ventes 31, audit 50, clients) et l'éditeur d'inventaire est déjà
  virtualisé — les deux seules cibles réelles étaient Créances et Promis.
- **Créances** (`page_size: 1000`) : nouveau hook réutilisable
  `hooks/useVirtualRows.ts` (fenêtrage + spacers, pattern de
  `InventaireDataTab`) appliqué aux deux modes de `CreancesTable`
  (clients groupés rowHeight 64, factures rowHeight 56, seuil 200).
  Bonus : `selectedSet` (Set) hoisted hors du map — O(n) au lieu de O(n²).
- **Promis** : suppression de `fetchFormData` dans `usePromisData` — code
  mort qui chargeait jusqu'à 1000 clients + 1000 produits à chaque
  ouverture de page sans être jamais consommé par `Promis.tsx`.
- `tsc --noEmit` + ESLint propres ; 639/639 tests vitest passent.
- Fichiers : `hooks/useVirtualRows.ts` (nouveau),
  `components/creances/CreancesTable.tsx`, `hooks/usePromisData.ts`.

## 2026-12-14 — Ventilation : total affiché en devise + export 404

- Colonne `total` renommée `qte_total` : `formatValue` traitait tout
  champ contenant « total » comme une devise (« 5 F ») — les quantités
  (`qte_total` + colonnes `YYYY-MM`) sont désormais formatées en nombre.
- Export Excel : `pagination.next` (`/api/...`) passé brut à axios dont
  le `baseURL` contient déjà `/api` → URL `/api/api/...` en 404. Le
  préfixe est retiré avant la requête. Même correction dans
  `executeQuery`/`urlOverride` — la navigation de pagination du centre
  de rapports (next/previous) avait le même bug latent.
- Fichiers : `backend/api/views/rapports/sales.py`,
  `backend/api/tests/test_ventilation_produits.py`,
  `frontend/frontend/src/hooks/{useCentreRapports.ts,reports/utils.ts}`,
  `frontend/frontend/public/locales/{fr,en}/reports.json`.

## 2026-12-14 — Ventilation des Produits : en-têtes compacts + export Excel complet

- En-têtes de colonnes `YYYY-MM` affichés en format compact `jan-26`
  (3 lettres localisées + année courte) pour gagner en largeur.
- Export Excel des rapports paginés : `downloadExcel` suit désormais
  les liens `next` et récupère toutes les pages — avant, seule la page
  courante (20 lignes) était exportée. Vaut pour tous les rapports
  paginés du centre de rapports.
- Fichiers : `frontend/frontend/src/hooks/useCentreRapports.ts`,
  `frontend/frontend/src/hooks/reports/utils.ts`.

## 2026-12-14 — Centre de rapports : « Ventilation des Produits »

- Nouveau rapport : quantités vendues par produit (vendues + unités
  gratuites) ventilées par mois, sur une période en mois entiers —
  paramètres `mois_debut` (YYYY-MM) + `nb_mois` borné 1–12 côté API
  (400 sinon : pas de 13 mois ni de mois à cheval).
- Lignes : uniquement les produits vendus sur la période, triées par ID ;
  colonnes dynamiques `YYYY-MM` + ID interne, nom, total, rotation
  (`rotation_moyenne`), stock instantané (rayon + réserve), dernier
  achat et dernière vente.
- Ventes collectées via `services.ventes_lots.collect_sales_records`
  (règles centralisées : factures validées/payées, allocations lots).
- Frontend : les colonnes `YYYY-MM` sont traduites (« Décembre 2025 »),
  alignées à droite et sommées en pied de tableau ; `stock`/`rotation`
  passées en colonnes numériques ; `formatValue` formate désormais les
  dates seules `YYYY-MM-DD` (améliore aussi `dernier_vente` & co dans
  les autres rapports).
- i18n fr + en (requête, params, options 1–12 mois, nouveaux libellés
  de colonnes) ; export Excel réutilise les mêmes colonnes.
- 8 tests `test_ventilation_produits` : validations 400 (mois invalide,
  `nb_mois` hors 1–12), ventilation mensuelle avec UG, période à cheval
  sur 2 années, produits non vendus et factures annulées exclus,
  dernier achat/vente. Garde-fous stock/index OK, build Vite OK.
- Fichiers : `backend/api/views/rapports/sales.py`,
  `backend/api/tests/test_ventilation_produits.py`,
  `frontend/frontend/src/hooks/reports/{queries,utils}.ts`,
  `frontend/frontend/public/locales/{fr,en}/reports.json`.

## 2026-12-14 — Journal d'audit : libellés métier pour les validations Sudo

- Les entrées `SUDO_VAL` affichent désormais un libellé court et lisible
  (`"Validation vente — accordée à admin"`, `"Encaissement — accordée à …"`)
  au lieu de `"Validation Sudo accordée à X - Action nécessitant privilège
  d'encaissement/modification - Route: /api/…"` ou `"Privilèges: can_…"`.
- Ajout de `SUDO_ACTION_LABELS` (permission → libellé métier) dans
  `sudo_utils.py` et d'un paramètre optionnel `action_label` pour les appels
  sans permission (purge/vidage corbeille, remise à zéro du stock).
- La route reste tracée dans `details.path` du log (déjà le cas) ; aucun
  changement de schéma ni de flux de validation.
- Fichiers : `backend/api/sudo_utils.py`, `backend/api/views/corbeille.py`,
  `backend/api/views/produit_actions/stock.py`.

## 2026-12-13 — Sécurité : premier lot de corrections de l’audit

- Vérification sudo limitée à 5 appels/minute par utilisateur connecté et par IP,
  avec réponse 429 et délai Retry-After ; changement d’IP ou de compte insuffisant
  pour contourner les compteurs correspondants.
- Suppression des commandes soumise à `can_delete_commande`, y compris en lot
  et lors d’une fusion supprimant la source ; validation sudo conservée et
  validateur enregistré dans `deleted_by` pour les mises en corbeille.
- Filtrage récursif des champs sensibles dans les nouvelles métadonnées d’audit
  (tokens, mots de passe, clés et en-têtes sensibles), sans altérer les réglages
  ni les anciens journaux.
- 14 nouveaux tests ciblés de non-régression réussis après reproduction des
  défauts ; 53 tests sécurité/commandes/suppression groupée réussis.
- Vérification élargie : 173/176 tests réussis ; échecs persistants, également
  reproduits avec les corrections neutralisées dans le seul processus de test :
  `test_create_user_with_profile`, `test_update_user_profile_role`,
  `test_create_doublon_taux_400`.
- Suite backend complète exécutée : 1 389 tests, 92 échecs, 44 erreurs et 1 ignoré
  (notamment compteurs documentaires absents, singletons de test et WebSockets) ;
  suite globale non validée, anomalies restantes à qualifier séparément.
- Build Vite réussi sans les hooks pre/postbuild pour préserver la version locale ;
  garde-fous stock/index et `git diff --check` réussis. Ruff indisponible.
- Fichiers : `backend/api/views/users.py`, `backend/api/audit_helpers.py`,
  `backend/api/views/commandes/{commandes,bulk_actions_mixin}.py`,
  `backend/api/tests/test_sensitive_permissions.py`.
- Aucun changement de modèle, migration, purge historique ou déploiement.

## 2026-12-13 — Rétablissement ciblé du gras : montants et titres de modales

- `font-semibold` rétabli sur tous les affichages de montants : lignes
  contenant `formatCurrency`/`formatMoney`/`formatFCFA`/`fmt(`/`formatNumber`,
  `tabular-nums`, `montant`, `solde`, `currency_symbol` (~220+ lignes).
- Titres de modales : base `DialogTitle` (shadcn `dialog.tsx`) repassée en
  `font-semibold` + `font-normal` retiré des `DialogTitle className` (33) ;
  titres `h2/h3/h4` des fichiers `*Modal*`/`*Dialog*`/`*Drawer*` en semibold.

## 2026-12-13 — Suppression du gras sur toute l'application (passe globale)

- Généralisation du traitement validé sur le Journal des Clôtures :
  `font-bold`/`font-black`/`font-semibold`/`font-extrabold` → `font-normal`
  partout dans `frontend/frontend/src` — ~3500 occurrences, 312 fichiers
  `.tsx`/`.ts`. Aucun test ni CSS impacté.
- ESLint + `tsc --noEmit` : OK.

## 2026-12-13 — Journal des Clôtures : suppression du gras sur toute la page

- Toutes les graisses (`font-bold`, `font-black`, `font-semibold`,
  `font-extrabold`) remplacées par `font-normal` : libellés, valeurs,
  en-têtes de tableaux, titres de sections (Performance par caissier,
  Totaux de la période, tableaux, dialogs de détail).
- Fichiers : `src/components/HistoriqueClotures.tsx` et tout
  `src/components/caisse/clotures/` (Header, Stats, Table, SessionsPanel,
  ClotureDetailDialog, SessionDetailDialog). Première étape avant
  généralisation à l'ensemble de l'app.

## 2026-12-13 — Harmonisation des en-têtes de pages sur le style Journal des Ventes

- 16 en-têtes alignés sur le style Ventes : carte `rounded-2xl` `px-6 py-4`,
  titre `text-xl font-bold text-slate-900`, sous-titre `text-sm text-slate-500`
  (plus d'uppercase tracking-widest), chip icône `bg-emerald-100 p-2.5`,
  bouton principal en `Button` shadcn emerald.
- `Creances.tsx`, `divers/GestionDivers.tsx` : ancien style « Rappels » supprimé
  (icône emerald-50, titre text-2xl, sous-titre uppercase).
- `HistoriqueVentes.tsx`, `Promotions/PromotionList.tsx` : ajout d'une chip
  icône (History / Tag) et titre `text-xl`.
- `caisse/CaisseHeader.tsx`, `caisse/clotures/CloturesHeader.tsx`,
  `Organisation.tsx`, `Ordonnancier.tsx`, `PlanningOperateurs.tsx` :
  titres `text-2xl` → `text-xl`, chip Clôtures `rounded-lg` → `rounded-xl`.
- `AnalyseABC.tsx`, `AnalyseTemporelle.tsx` (emoji ⏱️ → icône Lucide `Timer`),
  `SystemAdmin.tsx`, `Maintenance.tsx`, `StatistiquesFournisseur.tsx`,
  `users/GestionUtilisateurs.tsx`, `settings/PharmacySettingsForm.tsx`,
  `inventaire/editor/InventaireEditor.tsx` : typographie + chips harmonisées,
  classes DaisyUI (`text-base-content`) remplacées par slate.
- Aucune logique métier modifiée ; vérifié via ESLint et `tsc --noEmit`.

## 2026-12-13 — Rappels Traitement : en-tête harmonisé sur le style Journal des Ventes

- Carte d'en-tête passée en `rounded-2xl` / `px-6 py-4`, titre `text-xl`,
  sous-titre en casse normale (au lieu d'uppercase), icône `bg-emerald-100`.
- Bouton « Nouveau rappel » converti en `Button` shadcn (style Ventes).
- Ajout du bouton « Masquer » pour replier l'en-tête (comme Journal des Ventes).
- Fond de page `bg-slate-50`, espacements `p-4 sm:p-6`. Barre Paramètres
  alignée sur le même style de carte.
- Fichier : `src/components/RappelsTraitement.tsx`.

## 2026-12-13 — Audit authentification et autorisations des actions sensibles

- Audit du code backend, frontend web, sessions mobiles, WebSockets et configuration
  de déploiement ; aucune correction applicative ni modification de données métier.
- Écarts relevés : permissions métier absentes sur certaines routes CRUD, throttle
  sudo inopérant pour les comptes connectés, politique de mots de passe faible,
  durée/révocation des sessions incomplète, contrôles WebSocket insuffisants,
  journalisation des paramètres sensibles et exposition directe du backend à vérifier.
- Vérifications : 109 tests utilisateurs/permissions/prix/messagerie réussis ;
  seconde série de 33 tests stock/inventaire/WebSocket : 30 réussis, 1 échec et
  2 erreurs dans les tests WebSocket qui attendent encore des connexions anonymes.
- Contrôles ponctuels sans mutation : throttle sudo authentifié sans clé de
  limitation ; permissions de base CRUD ouvertes aux utilisateurs connectés ;
  administration système accessible au staff non-superuser ; dépendance des
  limites par IP à la fiabilité du proxy confirmée.

## 2026-12-12 — Bon de réception : numéro de commande sous la référence

- Ajout du numéro d'ordre interne de la commande sous la référence fournisseur,
  aligné à droite, pour retrouver facilement la commande dans la liste.
- Affichage sur le PDF et la version imprimable, libellés français et anglais.
- Fichiers : `utils/print/receptionPdfDraft.ts`, `utils/print/printHelpers.ts`,
  `public/locales/{fr,en}/printing.json`, test `receptionOrderNumber.test.ts`.

## 2026-12-11 — ProduitFormModal : ordre des champs tarification + prix entiers

- Réorganisation : PA HT → PV TTC → TVA → Coeff → % Marge → Marge HT
  (le prix de vente et son régime fiscal avant les indicateurs dérivés).
- Champ « date de péremption » retiré de cette section (la valeur stockée
  est conservée telle quelle dans le payload).
- PV TTC sans décimales (FCFA, pas de centimes) : `step="1"`, arrondi à
  l'entier au blur, au submit (`Math.round`) et via coeff/% marge
  (déjà arrondis). Aide « HT : … F » et « Marge HT » affichées en entiers.

## 2026-12-11 — Correctifs post-revue de code (sécurité + régressions)

- `install.sh` — SÉCURITÉ : le résumé final affichait le mot de passe admin
  (`DEFAULT_ADMIN_PASSWORD`) → capturé par le journal `tee` dans
  `/tmp` puis `logs/`. Le résumé ne montre plus que l'identifiant (renvoi
  vers `.env`), les extraits de `SECRET_KEY`/`DEPLOY_SECRET` à l'étape 5
  sont retirés, et le journal est en `chmod 600` (ainsi que `.env` créé).
- `ProduitFormModal` — BUG : `margeHT` valait `PV TTC − PA HT` alors qu'il
  pilote l'alerte « vente à perte » : PA HT=100, PV TTC=110, TVA 19,25 %
  (PV HT≈92 → perte) passait sans warning. `margeHT` = `PV HT − PA HT`
  (vraie marge fiscale) ; le % marge reste sur la convention MarginService
  `(PV TTC−PA)/PV TTC`.
- `QuickCreateProductModal` — même classe de bug : le blocage
  `sell < cost` comparait TTC à HT → compare désormais `sell/(1+tva)` à cost.
- `useCommandeCsv` — BUG matching : l'index `Map` exact prenait le pas sur
  un match « zéros supprimés » plus tôt dans la liste (ex. `00123` avant
  `123` → autre produit importé). Les Maps stockent l'index d'origine et
  le candidat le plus tôt gagne — parité avec l'ancien `find()`.
- `receptionPdfDraft` — les totaux dessinés à `finalY+7` pouvaient sortir
  de la page (marge basse autotable 20 mm, pas de `addPage`). Ajout d'une
  page si le bloc récap+totaux ne rentre pas ; la note suit le même calcul.
- Garde-fou TVA (`ProduitFormModal`, `QuickCreateProductModal`) : un taux
  stocké absent de la liste n'est plus substitué silencieusement par
  l'option active/première — en édition il est conservé via une option
  temporaire affichée dans le select. La canonisation numérique reste
  appliquée quand le taux correspond à une option.
- Fichiers : `install.sh`, `ProduitFormModal.tsx`,
  `QuickCreateProductModal.tsx`, `useCommandeCsv.tsx`,
  `utils/print/receptionPdfDraft.ts`. tsc + eslint OK, `bash -n` OK.

## 2026-12-11 — install.sh : correctifs fiabilité & sécurité (revue externe)

- `install.sh` — BUG : `gray` non défini à l'étape Portainer → `set -e`
  arrêtait le script avant le résumé. Remplacé par `echo`.
- `install.sh` — BUG : `exec newgrp docker "$0" "$@"` se déclenchait à
  chaque install neuve (groupe docker pas encore actif) et ouvrait un shell
  interactif (newgrp n'accepte pas de commande) → install bloquée ; cassé
  aussi en `curl | bash`. Supprimé (le script utilise déjà `sudo docker`).
- `install.sh` — apt via `apt_get()` : `DEBIAN_FRONTEND` repassé
  explicitement (effacé par `sudo`), `NEEDRESTART_MODE=a`,
  `DPkg::Lock::Timeout=300`, `--force-confold`, `</dev/null` (protège
  `curl | bash`). `apt-get upgrade` désormais opt-in (`UPGRADE=1`).
- `install.sh` — Portainer : écoute sur `127.0.0.1:9001` uniquement (socket
  Docker = root, ne doit pas être exposé au LAN), image figée
  `portainer-ce:2.45.4` au lieu de `:latest`, `ok` affiché seulement si succès.
  Les installations existantes ne sont pas modifiées (conteneur déjà présent).
- `install.sh` — `trap EXIT` (arrêt spinner + boucle sudo keepalive, chemin
  du journal en cas d'échec), journal d'install `tee` dans
  `/tmp/zenith-install-*.log` copié dans `logs/`, contrôle disque (<5 Go =
  arrêt, <15 Go = alerte) et RAM (<2 Go = alerte), résumé admin lu depuis
  `.env`, en-tête corrigé.
- `install.sh` — BUG : `install-desktop-shortcut.sh` lancé sans `sudo`
  échouait silencieusement (écrit dans `/usr/share/applications`) → lancé
  avec `sudo`, avertissement si échec.
- `install-desktop-shortcut.sh` — copie aussi dans `~/Bureau` (Ubuntu FR).

## 2026-12-11 — Suppression de 2 imports produits morts (audit sur-ingénierie)

- Audit code mort (vulture backend, knip frontend, croisement endpoints↔appels) :
  3 implémentations d'import produits coexistaient, 1 seule utilisée
  (`maintenance/import_produits/` → commande `import_excel_csv`, qui matche
  sur cip1/cip2 uniquement — cip3 = référence partagée Ubipharm).
- Supprimé `ProductImportView` (`api/views/import_views.py`, endpoint
  `products/import/` monté mais jamais appelé ; il matchait aussi sur cip3,
  comportement divergent) + route et export dans `urls.py` / `views/__init__.py`.
- Supprimé `ProduitImportViewSet` (`api/views/produit_import.py`) : jamais
  enregistré dans `urls.py`, mais appelé par le frontend → 404 garanti.
- Supprimé la chaîne morte frontend : `produitService.importCsv` +
  `useImportCsv` (hook inutilisé) + mock dans `Commandes.test.tsx`.
- Vérifié : `manage.py check` OK, eslint OK sur fichiers touchés ; les 2
  erreurs tsc restantes sont hors périmètre (WIP en cours).

## 2026-12-11 — Harmonisation prix/marge/TVA : selling_price = PV TTC partout

- Vérité terrain (données réelles) : `Produit.selling_price` est stocké
  **TTC** (prix caisse/rayon, propagé tel quel par `bulk_sync` et affiché
  brut par le POS) et `taux_marge` = **coeff commercial** `PV TTC / PA HT`
  (≈1.6/1.9 en base). La TVA est indicative : elle sert à déduire le HT.
- `ProduitFormModal` — BUG corrigé : la modale reconvertissait le prix
  stocké (×(1+tva) à l'ouverture, ÷(1+tva) au submit) → TTC affiché gonflé
  de 19.25 % et prix stocké dégonflé pour tout produit édité avec tva>0.
  Désormais affichage/envoi directs ; coeff = `PV TTC / PA HT` ; saisie
  coeff → `PV TTC = PA×coeff` ; % marge aligné sur `MarginService`
  ((PV TTC−PA)/PV TTC) ; changement de TVA ne touche plus le TTC.
- `ProductDetailHeader` — affichage du prix TTC brut (avant : ×(1+tva)
  → prix gonflé dans la fiche produit).
- Lignes de commande harmonisées sur le coeff commercial :
  `useCommandeProductLines` (marge → `PV TTC = coût×marge`, PV saisi →
  `marge = PV TTC/coût`, changement de TVA sans effet sur le TTC, init DIR),
  `useCommandeRecalc` (recalcul DIR idem), `useCommandeNavigation`
  (marge de repli = PV TTC/PA), `CommandeProductRow` (marge effective
  affichée = coeff TTC).
- Inchangés (déjà corrects) : totaux commande (`useCommandeTotals`),
  déductions TTC→HT des factures (`InvoiceTemplate`, `finance.ts`,
  `printHelpers`), contrôle « vente à perte » en HT, `bulk_sync` backend.
- ⚠️ Données : les produits précédemment édités via `ProduitFormModal`
  avec tva>0 ont pu voir leur `selling_price` divisé par 1+tva — à
  vérifier/corriger à la réouverture de la fiche.
- Fichiers : `ProduitFormModal.tsx`, `ProductDetailHeader.tsx`,
  `CommandeProductRow.tsx`, `useCommandeProductLines.tsx`,
  `useCommandeRecalc.ts`, `useCommandeNavigation.tsx`.
  tsc + eslint OK, vitest 22/22.

## 2026-12-11 — Fix ProduitFormModal : HT affiché égal au TTC malgré la TVA

- Quand `form.tva` ne correspondait à aucune option du select TVA (ex.
  produit avec `tva='0.00'` sans taux 0 dans la liste), le select affichait
  la première option (19.25 %) mais `tvaRate` retombait à 0 → « HT » affiché
  = TTC et coeff/marge calculés sur le TTC.
- Nouvel effet de garde : `form.tva` est aligné sur l'option de la liste de
  même valeur numérique (adopte sa chaîne canonique), sinon sur l'option
  `is_active`, sinon la première — select affiché et calculs toujours
  cohérents.
- Fichier : `src/components/ProduitFormModal.tsx`. tsc + eslint OK.
- Audit complet des calculs HT↔TVA : tous les autres sites (lignes de
  commande, totaux, facture, reçus) calculent depuis la valeur donnée —
  valeur affichée = valeur utilisée, pas de mismatch. `tva=0 → HT=TTC`
  y est un fallback correct (produit réellement à 0 %).
- Même garde-fou appliqué à `QuickCreateProductModal.tsx` : en édition, un
  `tva` produit ne correspondant à aucune option est aligné sur l'option de
  même valeur numérique (sinon `is_active`, sinon 1ʳᵉ) ; en création, le
  défaut retombe sur `is_active`/1ʳᵉ option si aucun taux `0` n'existe —
  sinon le select affichait une option mais sauvegardait une autre valeur.

## 2026-12-11 — Produits : bouton d'effacement du champ recherche

- `ProductListPanel.tsx` (écran Produits shadcn) : icône × à droite du champ
  « Nom ou CIP », visible uniquement quand la recherche est non vide ; clic →
  `onSearchChange('')`. Libellé `common:clear` (fr/en déjà existants).

## 2026-12-11 — Import CSV commandes : matching CIP O(n) + requête by-cips allégée

- Un CSV de ~1500 lignes prenait plusieurs dizaines de secondes :
  `matchProduct` refaisait `find()` + 4 normalisations regex par ligne
  (~9 M d'appels, UI gelée) et `by-cips` générait ~12 000 clauses OR SQL.
- Frontend `useCommandeCsv.tsx` : index `Map<cip normalisé, produit>` et
  `Map<cip sans zéros, produit>` construits une seule fois → lookup O(1) ;
  `Map<produitId, index>` remplace `findIndex` par ligne sur la liste en cours.
- Backend `bulk_ops.py` `by_cips` : `Upper('cipN')` annotés + 4 listes `IN`
  (variantes numériques en `IN` exact) — sémantique `iexact` identique,
  ~12 000 OR → 8 `IN`. Vérifié en shell Docker (vrai cip1 matché).
- Fichiers : `src/hooks/commandes/useCommandeCsv.tsx`,
  `backend/api/views/produit_actions/bulk_ops.py`. tsc + eslint OK.

## 2026-12-11 — Clôture de commande : bon de livraison auto (PDF + affichage)

- Après « Clôturer » + validation sudo, le bon de livraison (bon de réception)
  est maintenant enregistré automatiquement en PDF puis affiché dans la
  fenêtre d'impression. Aucun bouton existant supprimé.
- Nouveau `utils/print/receptionPdfDraft.ts` : générateur jsPDF + autotable
  miroir du template HTML `buildReceptionPrintHtml` (mêmes colonnes, stock
  avant/après, totaux HT/TVA/TTC/marge), langue du document respectée.
- `useCommandeActions.ts` : `handleCloturerCommande` génère
  `bon_livraison_<ref>.pdf` puis ouvre la fenêtre d'impression standard
  (toast si popup bloquée ; échecs non bloquants). Infos société factorisées
  dans `getReceptionCompanyInfo()`, réutilisées par `handleImprimerReception`.
- `printHelpers.ts` : `_computeReceptionTotals` renommé/exporté
  `computeReceptionTotals` pour partage avec le draft PDF.
- Fichiers : `src/hooks/useCommandeActions.ts`,
  `src/utils/print/receptionPdfDraft.ts`, `src/utils/print/printHelpers.ts`.
  tsc + eslint OK.

## 2026-12-07 — Telegram : récupération Chat ID robuste

- Le bouton « Récupérer Chat ID » échouait dans plusieurs cas réels : token
  copié avec espaces, valeur masquée `••••` renvoyée à la place du token en
  base, dernier update Telegram sans `chat`, et bot déjà consommé par un
  webhook ou un autre processus.
- `TelegramGetChatIdView` nettoie le token, ignore le masque du serializer,
  scanne les 100 derniers updates (`message`, `edited_message`,
  `my_chat_member`, `chat_member`, `chat_join_request`, `callback_query`) et
  diagnostique `getWebhookInfo`/409 au lieu du vague « aucun message ». Les
  erreurs renvoient aussi `detail` (contrat attendu par les toasts frontend),
  fini le générique « Erreur inconnue ».
- Fichiers : `backend/api/views/settings.py`, `backend/api/tests/test_settings.py`.
  Suite `test_settings` : 88 tests OK.

## 2026-12-06 — Centre de rapports : refonte du panneau droit

- La section paramètres/résultats mélangé bleu, indigo et émeraude avec une
  typographie `font-black uppercase tracking-widest` différente du reste de
  l'app. Harmonisation sur les conventions shadcn : accent émeraude unique,
  titres en casse normale (`font-semibold`), labels `11px uppercase` sobres.
- `CentreRapports.tsx` : en-tête restructuré (tuile icône émeraude, titre
  tronqué, description `text-slate-500`), bouton Exécuter → `Button` shadcn,
  Imprimer/Excel → `Button variant="outline" size="icon"`, toggle
  lot/produit → segmented control, état vide allégé.
- `ReportFilters.tsx` : classe d'input commune `INPUT_CLASS` (h-10, fond
  blanc, focus émeraude) appliquée aux dates, textes, selects et recherches ;
  indigo→émeraude partout ; barre « Mes configurations » affinée ; checkbox
  et boutons du constructeur dynamique alignés sur h-10.
- `ReportResults.tsx` : état vide via `EmptyState` standard (nouvelle clé
  `results.execute_hint` fr/en), titre « Résultats » et titre d'export en
  casse normale, `font-black`/`tracking-[0.2em]` supprimés, compteur de
  pagination i18n (`results.total_items`, était en dur « Total: X éléments »).
- `MonthlyReportView.tsx` : cartes KPI recolorées indigo/bleu/ambre → cartes
  blanches neutres (icône sémantique uniquement), titres de sections en
  `font-semibold` casse normale, lignes `font-medium`/`font-semibold`,
  `rounded-2xl` → `rounded-xl`.
- `SupplierLotsReport.tsx` : en-tête et ligne de total allégés.
- `StockValuationReport.tsx` : boutons Imprimer/PDF → `Button` shadcn.
- Impression (Ctrl+P / icône) : l'ancien CSS `@media print` supprimait toutes
  les couleurs, fonds et poids de police (`color:#000`, `background:transparent`)
  → PDF nu et illisible. Nouvelles règles : `print-color-adjust: exact`
  (couleurs/fonds conservés), scroll déroulé, ombres off, `break-inside:
  avoid` sur cartes/lignes, `thead` répété sur chaque page.
- Fichiers : `CentreRapports.tsx`, `dashboard/reports/{ReportFilters,
  ReportResults,MonthlyReportView,SupplierLotsReport,StockValuationReport}.tsx`,
  `locales/{fr,en}/reports.json`. Build + lint OK.

## 2026-12-06 — Exports Excel : bordures et en-tête bleu automatiques

- Les tableaux Excel sortaient sans bordures ni mise en forme — bordures
  ajoutées à la main après génération. Tous les exports clés produisent
  maintenant un tableau prêt à l'emploi : en-tête bleu `1F4E79` texte blanc
  gras + bordures fines `BFBFBF` sur chaque cellule.
- Backend (openpyxl) : helpers `apply_table_borders` + `style_header_row`
  dans `api/utils/excel.py` (les lignes vides sont ignorées — séparateurs
  du livre de caisse). Appliqués aux exports remises détaillées, remises
  par utilisateur, livre de caisse (synthèse + détail) et balance des stocks
  (`views/rapports/finance.py`, `inventory.py`). `excel_general.py` avait
  déjà ce style.
- Frontend : `exportToExcel` passe de `xlsx` (CE, ne sait pas écrire les
  styles) à `xlsx-js-style` (fork SheetJS même API, styles cellules).
  Bordures fines sur le tableau, ligne d'en-tête bleu/blanc gras centrée,
  nom de pharmacie en gras. Auto-fit des colonnes et métadonnées inchangés.
- Fichiers : `api/utils/excel.py`, `views/rapports/{finance,inventory}.py`,
  `utils/excelExport.ts`, `package.json` (+`xlsx-js-style`), test
  `excelExport.test.ts` (mock rebasé). Build, lint, vitest et
  `test_excel_layout` OK.

## 2026-12-06 — Balance des stocks Excel : en-tête pharmacie, PMP et totaux

- L'export n'avait ni en-tête pharmacie ni date d'édition, et les colonnes
  étaient trop larges (titres longs type « Stock Initial »). Il reprend
  maintenant l'en-tête standard (`write_pharma_header` déplacé dans
  `api/utils/excel.py`, partagé avec les exports finance), en-têtes
  raccourcis (« Initial », « Achats », « Ajust. », « Final ») et colonnes
  resserrées au contenu.
- `fit_excel_columns` tient compte du `wrap_text` : pour une cellule en
  retour à la ligne, la largeur est calculée sur le mot le plus long et
  non le texte entier → colonnes numériques compactes.
- Nouvelle colonne `PMP` (format `#,##0.00`) + ligne `TOTAL` (somme des
  quantités Initial/Achats/Ventes/Ajust./Final) + ligne `Valeur totale
  (PMP)` (Σ quantité × PMP par colonne), les deux en gras et bordées.
- Fichiers : `api/utils/excel.py`, `views/rapports/{finance,inventory}.py`.
  78 tests backend OK (`test_excel_layout`, `test_document_language`,
  `test_finance`).

## 2026-12-06 — Fiche de stock : heure affichée dans les mouvements

- La colonne DATE de l'onglet Mouvements (fiche produit) n'affichait que la
  date alors que l'API renvoie l'heure exacte (`MouvementStock.date` est un
  datetime). Passage à `formatDateTime` dans le tableau et dans l'export
  Excel de la fiche de stock ; colonne élargie `w-28` → `w-36`.
- Fichier : `products/ProductTabsContent.tsx`. Build + lint OK.

## 2026-12-06 — Seuils de stock : couverture en jours affichée

- Les seuils min/max sont correctement calculés (seuil = VMD × délai+marge,
  max ≈ 1 mois de couverture) mais incompréhensibles pour le pharmacien —
  « seuil 2, max 14 » pour une rotation de 11,7/mois semblait faux.
- La fiche produit affiche maintenant la couverture en jours de vente :
  ligne « Stock Min / Max » de l'onglet Général (ex. « 2 / 14 ≈ 4 / 36 j de
  vente ») et sous le KPI « Seuil d'alerte » de l'en-tête. Masqué si la
  rotation est nulle. Clés `coverage_days`/`coverage_min_max` fr+en.
- Fichiers : `products/ProductTabsContent.tsx`, `products/ProductDetailHeader.tsx`,
  `locales/{fr,en}/products.json`. Build + lint OK.

## 2026-12-06 — Export Excel historique des achats : ligne TOTAL

- L'export (résumé par jour et détail par produit) n'avait aucune ligne de
  total — le pharmacien additionnait à la main. Ajout d'une ligne finale
  `TOTAL` : décompte des commandes (et quantités pour le détail) + grand
  total des achats.
- `exportToExcel` gagne une option `totalRow` : la dernière ligne de données
  est mise en gras sur fond bleu clair `BDD7EE` (même palette que les
  exports backend) avec bordures conservées. Réutilisable par les autres
  exports frontend.
- Clé `history.total_row` fr/en. Fichiers : `HistoriqueAchats.tsx`,
  `utils/excelExport.ts`, `locales/{fr,en}/orders.json`. Build + lint OK.

## 2026-12-06 — Exports Excel : séparateurs de milliers + titres explicites

- `exportToExcel` formate désormais les cellules numériques (`#,##0` /
  `#,##0.00`) : 2136975 s'affiche « 2 136 975 » — format Excel natif, pas
  du texte, donc les formules restent possibles. Auto-fit des colonnes
  déplacé après l'application des formats pour compter les séparateurs.
- Historique des achats : nom d'onglet explicite (« Achats par Jour » /
  « Achats par Produit », clés `history.sheet_*` fr/en) au lieu du simple
  « Résumé par Jour », et titre enrichi : « Historique des Achats — Résumé
  par Jour (01/01/2026 - 06/12/2026) » avec la période filtrée.
- Fichiers : `utils/excelExport.ts`, `HistoriqueAchats.tsx`,
  `locales/{fr,en}/orders.json`. Build, lint, vitest 13/13 OK.

## 2026-12-06 — Historique des achats Excel : précompte 2 % et grand total

- Le « précompte » attendu est la retenue fiscale de 2 % sur les achats
  (pratique grossistes Cameroun), pas le décompte des commandes. Le pied
  de tableau compte maintenant trois lignes stylées : `TOTAL ACHATS`
  (montant + décompte des commandes), `PRÉCOMPTE 2%` (montant × 0,02
  arrondi) et `GRAND TOTAL` (total + précompte) — sur les deux onglets
  (résumé par jour, détail par produit).
- `exportToExcel` : nouvelle option `totalRows` (nombre de lignes de fin
  stylées en totaux, prime sur `totalRow`).
- Clés `history.total_row`/`precompte_row`/`grand_total_row` fr/en.
- Fichiers : `HistoriqueAchats.tsx`, `utils/excelExport.ts`,
  `locales/{fr,en}/orders.json`. Build + lint OK.

## 2026-12-06 — Fix impression PDF vide de l'historique des achats

- Le PDF sortait vide (pages blanches) : le CSS print déroulait `.overflow-auto`
  mais pas `.overflow-y-auto` / `.overflow-x-hidden` / `.h-dvh` utilisés par le
  shell de l'app — le contenu restait clippé par les conteneurs à hauteur fixe.
- Bloc `@media print` réécrit : déroule toute la chaîne (h-dvh/h-screen/h-full,
  tous les overflow-*, flex-1), `print-color-adjust: exact`, thead répété,
  lignes non coupées.
- Fichier : `HistoriqueAchats.tsx`. Build + lint OK, déployé.

## 2026-12-06 — Historique des achats : totaux/précompte aussi en PDF

- Le PDF étant l'impression de la page elle-même, le tableau écran n'avait
  pas de pied de totaux. Ajout d'un `<tfoot>` avec trois lignes (visibles
  écran + impression) : `TOTAL ACHATS` (+ décompte des commandes sur
  l'onglet résumé), `PRÉCOMPTE 2%`, `GRAND TOTAL` en bleu — montants
  globaux toutes pages confondues (extras backend), pas seulement la page
  courante. Mêmes clés i18n que l'export Excel.
- Fichier : `HistoriqueAchats.tsx`. Build + lint OK.

## 2026-12-06 — Docs `.md` retirées du suivi git (sauf liste blanche)

- `*.md` ajouté à `.gitignore` : 70 fichiers docs internes (audits, guides,
  rapports, README) ne sont plus poussés. Ils restent sur disque en local.
- Liste blanche conservée : `CHANGELOG.md` (requis en prod — endpoint
  `maintenance/changelog` + montage `./CHANGELOG.md` dans docker-compose),
  `AGENTS.md`, `docs/agent/`, `docs/changelog/`, `.devin/`, `.windsurf/`,
  `.github/`, `mobile-facturation/SUIVI.md`.
- Effet de bord positif : les `SKILL.md` des skills `.devin/` (deploiement,
  migrations-prod, operations…) sont désormais versionnés.
- ⚠️ Au prochain `git pull` sur un serveur, les `.md` hors liste blanche y
  seront supprimés — sans impact runtime (seul `CHANGELOG.md` racine est lu).
- Convention documentée dans `AGENTS.md` (section Conventions).

## 2026-12-06 — Fiche produit : prix non retouché renvoyé tel quel

- `ProduitFormModal` : le `selling_price` affiché en TTC est arrondi à
  l'entier ; reconverti en HT à la soumission, l'aller-retour pouvait
  dériver (ex. HT 97, TVA 18 % → TTC 114 → HT 96,61). Depuis le garde-fou
  `can_modify_price` sur `perform_update`, une simple édition de nom/rayon
  déclenchait alors un 403 — et réécrivait silencieusement le tarif pour
  les comptes autorisés.
- Fix : à l'ouverture on mémorise le TTC affiché + le HT d'origine
  (`pristinePriceRef`) ; si le champ est inchangé à la soumission, le HT
  d'origine est renvoyé tel quel — aucune mutation de prix détectée.
- Vitrine : `placeholderData: (prev) => prev` sur la query paginée —
  fini le flash de tableau vide (« Page 1 sur 1 ») entre deux pages.

## 2026-12-06 — Rotation : plancher d'observation porté à 28 j

- `MIN_JOURS_OBSERVATION` 7 → 28 (`replenishment_service.py`) : une VMD
  extrapolée sur quelques jours gonflait la rotation affichée — cas réel :
  1 seule boîte vendue → rotation 4,3/mois dans le pilotage (1/7 × 30).
  Avec le plancher 28 j, l'extrapolation est bornée à ×1 : 1 vente → ~1/mois.
- Effet de bord accepté : un vrai fast-mover neuf est sous-estimé pendant
  ses premières semaines (10 ventes en 10 j → 10,7/mois au lieu de 43) puis
  se corrige seul à mesure que l'historique grandit. Aucun effet sur les
  produits ou installations > 28 j — la VMD y est déjà la moyenne brute.
- Impacte tout ce qui lit `compute_jours_dispo` : `rotation_moyenne`,
  `stock_minimum`/`maximum` persistés, pilotage (`jours_base`), suggestions
  de commande mode `intelligent`.
- Tests ajustés : `test_dashboard.py` (pilotage : `jours_base` 28, vmd 30/28),
  `test_rotation_moyenne.py` (plancher `get_jours_donnees` 28).
- Vérif Docker : `test_rotation_moyenne` + `StockPilotageTestCase` +
  `test_commande_suggestions` → 27/28 OK. Échec restant =
  `test_reponse_mise_en_cache`, **pré-existant** (vérifié sur le code
  d'origine) : `invalidate_all_products` fait `cache.clear()` sur
  LocMemCache — le cache `suggestions:*` est vidé entre les 2 appels du
  test. Sur Redis (`delete_pattern`) le test passe.

## 2026-12-04 — Relevé clôture « par produit » : regroupement par rayon ou forme

- Le select « Contenu du relevé » gagne **Produits — par rayon** et
  **Produits — par forme** — pensé pour l'inventaire après la clôture.
- Backend (`ventes` dans `caisse.py`) : chaque ligne produit est enrichie
  **en direct** avec `rayon` (« Parent › Enfant » pour les sous-rayons),
  `rayon_ordre` (hérite de l'`ordre` du parent) et `forme` — même mécanisme
  que `stock`, fonctionne avec le snapshot comme avec le calcul live.
- **Impression A4** : sections par groupe (ligne d'en-tête `.group`) avec
  **sous-total de quantité et montant par groupe** + totaux généraux en
  pied ; ligne « Regroupé par … » dans l'en-tête. Groupes triés par l'`ordre`
  physique du rayon (puis alphabétique), « Sans rayon/forme » en dernier ;
  produits alphabétiques dans chaque groupe.
- **Excel** : colonne initiale « Rayon »/« Forme » et lignes triées par
  groupe ; fichier `Produits_par_{rayon,forme}_Ventes_Cloture_N.xlsx`.
- Fichiers : `backend/api/views/ventes/caisse.py`, `clotures/{types,utils}.ts`,
  `useHistoriqueClotures.ts`, `ClotureDetailDialog.tsx`,
  `locales/{fr,en}/cash_closings.json` (8 clés nouvelles).
- Tests : nouveau test backend (enrichissement, sous-rayon, sans rayon/forme)
  — 13/13 OK ; nouveau test vitest (tri, sous-totaux, fr/en) — 6/6 OK.
  Build vert.

## 2026-12-04 — Décorations saisonnières (Noël & Pâques)

- L'app s'habille automatiquement selon la date, 100 % front, zéro backend :
  - **Noël (1er–31 déc.)** : ~12 flocons ❄ en chute CSS. Le père Noël en
    traîneau SVG (coin bas-droite, salut du bras) est prêt mais **désactivé** :
    `src/components/seasonal/SantaSleigh.tsx` exporte `SantaCorner`, à remonter
    dans `SeasonalOverlay` pour le réactiver.
  - **Pâques** (semaine calculée par l'algorithme de Gauss, du lundi avant le
    dimanche au lundi de Pâques) : œufs pastel rebondissants + un 🐰 qui
    traverse en sautillant toutes les ~60 s.
  - Bonnet de Noël SVG accroché au coin du `ZenithLogo` (🐰 à Pâques) + icône 🎄/🐣 à
    côté du titre de page avec tooltip i18n « Joyeuses fêtes / Happy holidays ».
- `src/utils/season.ts` (`getSeason`, `getEasterSunday`) + hook `useSeason()`
  avec override dev `?season=christmas|easter`. Overlay unique
  `SeasonalOverlay` monté dans `Layout.tsx` : `pointer-events: none`, z-30
  (sous header/modales), **rend null si `prefers-reduced-motion`**.
- Fichiers : `src/utils/season.ts`, `src/hooks/useSeason.ts`,
  `src/components/seasonal/SeasonalOverlay.tsx`, `ZenithLogo.tsx`,
  `common/PageTitle.tsx`, `Layout.tsx`, `index.css`,
  `locales/{fr,en}/common.json`. 25 tests vitest sur `season.ts`
  (dates bornes Noël, Pâques 2025–2030, override). Build + lint verts.
- Design : `docs/superpowers/specs/2026-12-04-seasonal-decorations-design.md`,
  plan : `docs/superpowers/plans/2026-12-04-seasonal-decorations.md`.

## 2026-12-04 — Relevé clôture « par produit » : colonne Stock actuel

- Le relevé produits d'une clôture (impression A4 + Excel) gagne une colonne
  **Stock actuel** entre Qté vendue et Prix unitaire — utile pour un
  inventaire après la clôture.
- Backend : `ventes` enrichit chaque ligne avec `produit__stock` via
  `ligne_id`, **en direct** (snapshot ou calcul live) — le stock affiché est
  celui du moment de la consultation, pas figé à la clôture. Note de bas de
  page mise à jour fr+en pour le préciser.
- Fichiers : `backend/api/views/ventes/caisse.py`,
  `clotures/{types,utils}.ts`, `locales/{fr,en}/cash_closings.json`.
  Test vitest ajusté (6→7 colonnes), 5/5 verts. Déployé.

## 2026-12-04 — Dashboard Fournisseurs : densification (~25 % de hauteur)

- Vue trop « blanche » : en-têtes de cartes `px-6 py-5` → `px-4 py-3`,
  icônes `p-2.5 rounded-2xl` → `p-2 rounded-xl`, lignes échéancier
  `py-3.5` → `py-2.5`.
- Donut réorganisé en horizontal : graphe à gauche (170px), légende à droite
  (scrollable si >5 entrées) — supprime les grandes bandes vides autour du
  cercle.
- Fichier : `src/components/fournisseurs/SupplierDashboard.tsx`. Déployé.

## 2026-12-04 — Dashboard Fournisseurs : donut = achats de l'année

- Le camembert « Répartition par Fournisseur » affichait la **dette** par
  fournisseur ; il montre désormais les **achats de l'année en cours** (Top 5
  + Autres) : `Σ(quantity × price_cost)` sur commandes CLOTURÉES de l'année,
  groupé par fournisseur (`fournisseur__name`, fallback `fournisseur_nom` si
  supprimé). Nouveau champ `repartition_achats` dans `dashboard_stats`
  (`repartition_dette` conservée dans la réponse). Clé de cache bumpée en
  `_v2`.
- Libellés i18n fr+en : « Répartition des Achats — Année en cours ».
- Fichiers : `backend/api/views/fournisseurs.py`,
  `src/hooks/useSupplierDashboard.ts`,
  `src/components/fournisseurs/SupplierDashboard.tsx`,
  `public/locales/{fr,en}/providers.json`, mock test. Agrégat validé en shell.

## 2026-12-04 — Vue d'ensemble Fournisseurs : graisses de police alignées

- `SupplierDashboard` utilisait `font-black` (900) partout — or le bundle ne
  charge que Inter 400/500/600/700 → le navigateur synthétisait le gras,
  rendu « bizarre » vs onglets Liste/Gestion. `font-black` → `font-bold`,
  titres de cartes `tracking-tight uppercase` → `uppercase tracking-wide`.
- Fichier : `src/components/fournisseurs/SupplierDashboard.tsx`. Déployé.

## 2026-12-04 — Règlement fournisseur : précompte affiché et ajouté au total

- `FinanceFournisseurModal` ne montrait que le champ `montant` — le précompte
  (déjà calculé côté backend : `montant × fournisseur.taux_precompte/100`,
  payé en sus du règlement) était invisible à la saisie.
- Sous le champ montant : encart rose « Précompte (x %) +Y » + « Total à
  débourser = montant + précompte », affiché si `taux_precompte > 0` et
  montant > 0 (même code couleur rose que le récap précompte de
  `CommandeDetails`).
- Historique des règlements : sous chaque montant, ligne `+précompte (x %)`
  (champs `precompte`/`taux_precompte` déjà sérialisés).
- Historique : badges de factures liées limités à 2 + badge `+N` (liste
  complète au survol via `title`) — un pointage de 10-15 factures ne fait plus
  exploser la hauteur de ligne.
- Sens de saisie inversé (retour terrain) : le champ unique = « Total à
  débourser » (cumul factures + précompte), pré-rempli avec
  `reste dû × (1 + taux/100)`. Le règlement net envoyé au backend se déduit
  (`total / (1 + taux/100)`, arrondi) ; l'encart rose affiche précompte +
  règlement net. Répartition sur les échéances basée sur le net.
- Champ montant : `onFocus` → `select()` (la valeur pré-remplie s'efface dès la
  première frappe). Placeholder `0.00` → `0`.
- Clés i18n fr+en : `providers:finance.precompte`, `total_to_pay`.
- Fichiers : `src/components/FinanceFournisseurModal.tsx`,
  `public/locales/{fr,en}/providers.json`. tsc + ESLint propres, déployé.

## 2026-12-04 — UI : modale de clôture de caisse compactée (plus de scroll)

- La modale dépassait `max-h-[90vh]` et affichait une scrollbar. Compaction
  globale : header `p-5/text-xl` → `px-4 py-3/text-lg`, contenu
  `p-5 space-y-4` → `p-4 space-y-2.5`, en-têtes de sections
  `px-4 py-2 text-xs` → `px-3 py-1.5 text-caption`, carte montant théorique
  `p-4 text-2xl` → `py-2 text-xl`, saisie montant réel + bouton billetage
  `h-12 text-2xl` → `h-10 text-xl`, footer `p-5 space-y-3` → `px-4 py-3
  space-y-2`, boutons footer `lg` → `h-10`/`h-9`.
- Aucun changement fonctionnel (logique, états, sous-modale billetage
  inchangés). tsc + ESLint propres.
- Fichier : `src/components/caisse/JournalCaisseClosingModal.tsx`.

## 2026-12-04 — Fix : onglet Commandes de Gestion Divers rebasculait sur « CA »

- Ouvrir un détail/édition/création de commande dans « Gestion Divers »
  renvoyait sur l'onglet Chiffre d'affaires. Cause :
  `useCommandeNavigation` et `Commandes.tsx` appellent
  `navigate(location.pathname, …)` — `pathname` seul supprime le
  `?tab=commandes` de l'URL → l'effet de synchro URL de `GestionDivers`
  rebasculait sur 'ca'.
- Fix : `location.pathname + location.search` dans les 10 appels
  (6 dans le hook, 4 dans le composant) — la query de l'onglet est
  préservée ; sans effet sur les pages Commandes autonomes (pas de query).
- Fichiers : `src/hooks/commandes/useCommandeNavigation.tsx`,
  `src/components/Commandes.tsx`. tsc + ESLint propres.

## 2026-12-04 — UI : « Gestion Divers » alignée sur le pattern standard des pages

- La page utilisait des onglets-cartes colorés (border-2 emerald/amber + hints),
  un en-tête isolé et des KPI plein `bg-emerald-600` — complètement à part du
  reste de l'app. Alignée sur le pattern `Creances.tsx` : carte d'en-tête
  blanche unique (icône `Shapes` + titre fixe « Gestion Divers » +
  description d'onglet active) avec `TabsList bg-slate-100` compacte intégrée
  (déclencheurs uppercase, actif `bg-white text-emerald-700`).
- Cartes KPI emerald → neutres (montant en `text-emerald-600`, libellés muted) ;
  boutons filtre/export/valorisation neutralisés (outline/default standard) ;
  fond page `bg-slate-100` + `max-w-[1600px]` ; variants `dark:` conservés.
- Aucun changement fonctionnel (données, exports, pagination, routes `?tab=`).
  Les clés `divers.*_tab_hint` deviennent inutilisées (conservées, inoffensives).
- Fichier : `src/components/divers/GestionDivers.tsx`. tsc + ESLint propres.

## 2026-12-04 — Skills `.devin/skills/` : docs/agent auto-déclenchés

- Les 7 références `docs/agent/` sont désormais exposées comme skills
  (déclenchement automatique selon la tâche, au lieu de dépendre de la
  lecture de l'index AGENTS.md) : `deploiement`, `migrations-prod`,
  `securite-licence`, `import-produits`, `operations`, `sauvegarde-cloud`,
  `parallelisation-projet`.
- Chaque SKILL.md = frontmatter (description « Use when… ») + règles rouges +
  pointeur vers le doc — **le doc reste la source de vérité** (pas de
  duplication, pas de risque de dérive).
- `AGENTS.md` : note ajoutée sous l'index des références.
- `ui-ux-pro-max` (déjà présent, sans frontmatter → jamais déclenché) :
  frontmatter `name`/`description` ajouté + section « Adaptation projet »
  (`py` au lieu de `python3`, `--stack shadcn`/`react-native`, design system
  `zenith-pharma` existant, conventions repo prioritaires). Script vérifié
  fonctionnel — preset « Pharmacy/Drug Store » disponible.
- Fichiers : `.devin/skills/*/SKILL.md` (7 nouveaux + frontmatter ui-ux-pro-max),
  `AGENTS.md`.

## 2026-12-03 — Vitrine : pagination serveur sur l'onglet gestion

- L'onglet « gestion » chargeait **tout** le catalogue en boucle (jusqu'à
  50 pages × 500) : lent et inutilisable sur gros catalogues.
- Pagination serveur standard (`page`/`page_size` = 50, `PaginationControls`
  + `common:pagination_info`, même pattern que `Clients.tsx`) — retour à la
  page 1 sur changement de recherche/filtre, sélection vidée au changement
  de page (limitée aux lignes affichées).
- Clés de requête enrichies de `currentPage` (optimistic update du toggle
  de visibilité adapté — `count` préservé).
- Bonus : erreur tsc pré-existante corrigée (`formatCurrency(selling_price)`
  typé `string | number` → `normalizeNumberInput`).
- Fichier : `src/components/Vitrine.tsx`. ESLint et tsc propres.

## 2026-12-03 — Fix : mode nuit du login synchronisé avec l'app

- Le toggle soleil/lune de `LoginShadcn` ne modifiait que son état local
  `isDark` — il n'écrivait ni `theme-preference` (localStorage) ni les
  classes `theme-midnight`/`data-theme` du document. Résultat : mode nuit
  sur le login, mode jour après connexion.
- `SidebarContext.tsx` : helpers exportés `applyThemeToDocument(dark)` et
  `persistThemePreference(pref)` (factorisent la logique du provider).
- `LoginShadcn.tsx` : le toggle écrit désormais la préférence + applique les
  classes du document (modals/SweetAlerts du login aussi thémés) — même
  sémantique que `toggleMidnightTheme` (basculer quitte le mode 'system').
- Fichiers : `src/context/SidebarContext.tsx`, `src/components/LoginShadcn.tsx`.
- Lint eslint OK sur les 2 fichiers.

## 2026-12-02 — Sécurité (audit offensif) + fix CAS clôture commande

**Sécurité**

- `produits.py::perform_update` : garde `can_modify_price` (ou sudo) sur tout
  changement de `selling_price`/`cost_price`/`public_price` — avant, tout
  compte authentifié pouvait réécrire les prix du catalogue (trou trouvé en
  audit : PATCH 200 avec un profil à zéro permission).
- `auth.py::verify_password` : `PasswordChangeThrottle` ajouté (5/min) — un
  token volé permettait de bruteforcer le mot de passe du compte sans limite
  (les chemins sudo acceptant `sudo_password` seul).
- Nouveau `api/tests/test_price_modify_permission.py` : 7 tests verts.

**Bug CAS clôture commande (`commandes/cloture_mixin.py`)**

- `StockObligationService._add_product_stock` écrit `Produit.stock`/
  `stock_reserve` par `UPDATE F()` pendant `resolve_pending_obligations`
  (dette détachée, produit non-lot) — une auto-écriture invisible de la
  baseline CAS `initial_stocks` → échec déterministe du CAS → retry → 409
  `CONCURRENT_MODIFICATION` (2 tests `test_stock_management` en échec).
- Fix : `self_write_delta` mesure le delta des compteurs in-memory autour de
  l'appel (`_add_product_stock` miroirise l'UPDATE F() en mémoire) ; la
  baseline CAS de ces produits = `initial_stocks + delta`. La valeur
  in-memory ne peut pas servir de baseline (mutations non flushées : la
  réception).
- Vérifié : `test_stock_management` + `test_commande_concurrence` +
  `test_annulation_partielle_reception` → 46/46 verts.
- `check_stock_boundaries` : baseline régénérée (74→73, entrée obsolète du
  `bulk_update` remplacé par le CAS de la Phase 3).

## 2026-12-02 — Correctifs post-review robustesse

- `factures.py::destroy` : `@transaction.atomic` ajouté — le `select_for_update`
  introduit dans `SaleCanceller.cancel_invoice` (Phase 2) levait
  `TransactionManagementError` hors transaction → DELETE d'une facture
  `EN_COMPTE` (réintégration de stock) renvoyait 500.
- `inventaire/merge.py` : verrous des deux inventaires acquis par `.get()`
  séquentiels dans l'ordre des PK — `filter(id__in=...)` ne garantissait pas
  l'ordre d'acquisition (deadlock possible entre fusions croisées).
- Vérifié : `test_inventaire_validated_writes` + `test_double_cancel` 24/24 verts.

## 2026-12-02 — Robustesse caisse (Phase 0+1 de l'audit) : clôture, encaissement, sessions

Suite de l'audit robustesse transverse (caisse/facturation/commandes/inventaire).
Phase 0 (helper transverse) + Phase 1 (caisse, domaine le plus fragile).

**Transverse**

- Nouveau helper `api/utils/responses.py::error_response` : pose
  `transaction.set_rollback(True)` quand un Response d'erreur sort d'un bloc
  `@transaction.atomic` — supprime la classe de bugs « 4xx qui commit ».

**Backend — clôture de caisse (`caisse_mixins/cloture_mixin.py`)**

- `@idempotent_action` ajouté + `select_for_update` sur la ligne `User` du
  caissier : deux appels concurrents sont sérialisés — plus de double
  `ClotureCaisse` ni de mouvements manuels dupliqués sur la même période.
- Check de doublon de période déplacé **avant** le `bulk_create` des
  mouvements manuels : un 409 ne commit plus de SORTIE fantôme. `date_debut`
  NULL traité comme borne ouverte (−∞). `date_fin` NULL reste neutre
  (rétro-compat des anciens enregistrements).
- `MouvementCaisse.date` : `auto_now_add` → `default=timezone.now`
  (migration 0314). Les mouvements manuels saisis à la clôture sont datés
  `end_date` → comptés dans la bonne période, plus recomptés à la suivante.
- Fenêtres de clôture en `]start, end]` : la clôture suivante repart de
  `last_cloture.date_fin` (et non `.date`, timestamp de création postérieur)
  avec borne basse exclusive — un paiement encaissé pendant la clôture
  n'est plus ni perdu ni compté deux fois.
- `MouvementCaisse` filtré par `poste_caisse` quand fourni (les mouvements
  sans poste, ex. dépôts client, restent comptés).

**Backend — encaissements & sessions (`caisse.py`, `caisse_poste.py`, `billing.py`)**

- `_cap_montant` lit la facture sous `select_for_update` : deux postes ne
  peuvent plus lire le même reste à payer → plus de surpaiement concurrent.
- `bulk_create` : `montant_verse`/`montant_rendu` **cumulés** au lieu
  d'écrasés — un encaissement complémentaire n'efface plus le 1er versement.
- `PosteVente.ouvrir` : verrou sur la ligne `PosteCaisse` + index unique
  partiel `unique_active_poste_par_caisse` (UNIQUE(caisse) WHERE est_actif,
  migration 0314 avec `RunPython` de fermeture des doublons existants) —
  plus de double session active sur une même caisse physique.
- `PosteVente.fermer` : verrou `select_for_update` sur le poste.

**Frontend**

- `useCaissePayment` : clé d'idempotence **stable par payload**
  (facture + paiements + coupon) — un retry réseau après timeout envoie la
  même clé et est dédupliqué ; nouvelle clé seulement après succès complet
  ou changement du payload. Si le paiement est enregistré mais qu'une étape
  postérieure échoue (refetch/ticket/impression) → toast **warning** honnête
  (« paiement enregistré, vérifiez le journal ») au lieu d'une erreur qui
  poussait à re-encaisser, + fermeture modale et rafraîchissement best-effort.
- `useJournalCaisseClosing` : `Idempotency-Key` générée à l'ouverture de la
  modale de clôture et réutilisée par les retries ; verrou synchrone
  anti double-submit. Nouvelle clé i18n `payment_recorded_refresh_failed` (fr+en).

**Tests** : `test_cloture_concurrence.py` (6 cas : double clôture concurrente,
409 sans écriture fantôme, retry idempotent, mouvement rétroactif non
recompté, encaissements concurrents sans surpaiement, double ouverture
poste). 6/6 verts + 71 tests caisse de non-régression verts
(`cash_closure`, `cloture_sales`, `sensitive_permissions`,
`cash_payment_edges`, `caisse_integrity`). Gardes-fous stock/index OK,
makemigrations --check OK, tsc + ESLint OK.

## 2026-12-02 — Robustesse facturation (Phase 2) : annuler/modifier sous verrou + idempotence

**Backend**

- `cancel_invoice` / `modify_sale` : `select_for_update` sur la ligne
  `Facture` en entrée — deux annulations/modifications concurrentes sont
  sérialisées, la seconde relit le statut **après** le verrou (déjà ANNULEE
  → rejet propre au lieu d'une double restauration de stock). Sérialise
  aussi avec les encaissements qui verrouillent la même ligne.
- `@idempotent_action` sur les actions `annuler` et `modifier`
  (`sales_actions.py`) : un retry réseau portant la même clé rejoue la
  réponse d'origine au lieu d'un 400 « déjà annulée » ou d'une double
  application (le `bulk_cancel` en lots reste sans clé — déjà idempotent
  par nature via la garde de statut, et une clé casserait le traitement
  par lots identiques).
- `_cap_montant` (caisse) : re-check `is_active`/ANNULEE **sous** le verrou
  facture — une annulation commitée entre le check non verrouillé et
  l'acquisition du verrou ne laisse plus passer un paiement `completee`.
- `StockObligationService.resolve_for_promis` : verrous `select_for_update`
  sur le `Promis` puis le `Produit` — ordonne la délivrance de promis avec
  validation/annulation/modification (toutes verrouillent le Produit avant
  de toucher les lots) → fin des lost updates sur `StockLot`.
- `sale_finalizer` : `montant_verse`/`montant_rendu` illisibles → warning
  loggé (au lieu d'`except: pass` silencieux).

**Frontend**

- `useSaleCompletion.completeExistingInvoicePayment` : Idempotency-Key
  stable par (facture + paiements) — un retry après échec post-paiement est
  dédupliqué. Échec promis/ordonnancier après encaissement réussi → toast
  **warning** honnête (au lieu du succès silencieux : promis jamais créé).
  Nouvelles clés i18n `promis_record_failed` / `prescription_record_failed`.
- Clés d'idempotence déterministes sur les appels `annuler`/`modifier` :
  `cancel-recall-{id}` (rappel facturation), `cancel-reload-{id}`,
  `cancel-caisse-{id}` (caisse centrale), `modify-{id}-{hash payload}`.
- `stableContentHash` extrait dans `utils/uuid.ts` (partagé).

**Tests** : `test_double_cancel.py` (7 cas : double annuler séquentiel +
concurrent, replay idempotent annuler/modifier, course annuler↔encaisser,
re-check sous verrou `_cap_montant`). 7/7 verts + 132 tests de non-régression
verts (`cash_payment_edges`, `caisse_integrity`, `sale_double_finalization`,
`sale_modification_stock`, `invariants_smoke`, `sale_finalizer`,
`facturation`, `facturation_contract`, `avoir_promis_conflicts`,
`sales_robustness`, `forced_sale`, `cloture_sales`). NB : 1 échec
préexistant non lié — `test_totals_with_tva` attend 1193 alors que
l'arrondi 5F (feature 2026-11-23) donne 1195.

## 2026-12-02 — Robustesse commandes (Phase 3) : clôture/annulation de réception

**Backend — `commandes/cloture_mixin.py`, `commande_produits.py`, `serializers/orders.py`**

- Nouveau champ `CommandeProduit.reception_annulee` (Boolean, migration
  **0315**) : une ligne dont la réception est annulée passe désormais à
  `quantity_received=NULL` + `reception_annulee=True`. Auparavant elle était
  forcée à `0` — indiscernable d'une vraie réception de 0, et la re-clôture
  ne reprenait plus rien. Le flag distingue « reçu puis annulé » du NULL
  legacy « reçu » (le repli `quantity_received or quantity` reste correct
  partout ailleurs) ; le reset du flag à la clôture suit la réception.
- `cloturer` : chaque `Produit` est écrit via **CAS** sur
  `(stock, stock_reserve)` capturés en entrée (`initial_stocks`) — une vente
  concurrente qui décrémente via `F()` **sans bumper `version`** est enfin
  détectée (un check de version l'aurait ratée) → `ConcurrentModificationError`
  → retry du bloc via la boucle à savepoints existante.
- `annuler_reception` : mode `update` (annulation partielle) traite
  `quantity_reserved` pour les produits à réserve et décrémente
  `quantity_paid` au prorata — auparavant seul `quantity_remaining` était
  réduit → réserves et soldes payés restants incohérents après réduction
  de lots.
- `bulk_sync` (ajout/suppression de lignes de commande) : `select_for_update`
  sur la `Commande` — sérialisé avec `cloturer` qui verrouille la même ligne.
- `CommandeProduitSerializer.validate` : borne `quantity_received <=
  quantity` (uniquement quand `quantity_received` est dans le payload — un
  PATCH anodin sur une ligne legacy déjà gonflée reste accepté).

**Tests** : `test_commande_concurrence.py` — 11 cas (annulation complète/
partielle puis re-clôture qui reprend la quantité commandée, borne
`quantity_received`, réduction de lots en mode `update` sur produit à
réserve, double clôture concurrente, vente `F()` pendant la clôture
détectée par le CAS). **11/11 verts** + 97 tests de non-régression
commandes/stock verts (`annulation_partielle_reception` — 1 assertion
alignée sur la nouvelle sémantique NULL+flag —, `cloture_concurrence`,
`cloture_sales`, `commande_cloture_status`, `commande_produits`,
`commande_suggestions`, `expired_lot_handling`, `lot_allocation_service`,
`order_management`, `order_stock_edges`). Gardes-fous stock/index OK,
`makemigrations --check` OK. Pas de changement frontend dans cette phase.

## 2026-12-02 — Robustesse inventaire (Phase 4) : verrous VALIDEE, fusion corrigée, sync web/PDA

**Backend — `stocks/inventaire/`**

- Nouveau garde-fou `guards.lock_inventaire_for_write` : `select_for_update`
  sur la ligne `Inventaire` + rejet si VALIDEE. Appliqué à **tous** les
  endpoints d'écriture de lignes : `lignes` POST, `lignes/bulk`,
  `lignes/bulk-delete`, `import-csv`, `pre_populate`, `merge-duplicates`,
  et `LigneInventaireViewSet` (create/update/destroy via le verrou parent).
  Comme `validate` verrouille la même ligne avant de lire `lignes`, une
  écriture pendant la validation attend le verrou puis voit VALIDEE —
  plus aucune ligne ne peut s'écrire sur un inventaire clos (flush PDA
  tardif, PATCH web en vol, merge) : c'est aussi le verrou de `validate`
  (4.2, sans lock séparé sur chaque ligne).
- `merge_inventaires` : les deux inventaires verrouillés dans l'ordre des
  PK (anti-deadlock entre fusions croisées) ; **EN_COURS exigé des deux
  côtés** (le check « même statut » laissait passer VALIDEE+VALIDEE !) ;
  `stock_theorique` n'est **plus sommé** — c'est une référence système,
  pas un comptage : l'additionner doublait la base de l'écart sur toute
  ligne fusionnée ; source **soft-deletée** (is_active/deleted_by/at) au
  lieu du `delete()` dur qui effaçait toute trace.
- `bulk_lignes` : `mode: 'replace'` traité aussi sur ligne existante
  (déjà géré) — le web envoie désormais `mode: 'replace'` partout
  (saisie absolue, un envoi rejoué ne sur-compte plus).

**Frontend web — `useInventaireEditor`**

- `syncLocalOnlyLines` : flag in-flight (un seul vol bulk à la fois — deux
  POST identiques en parallèle doublaient les quantités) + replanification
  si une demande arrive pendant le vol.
- `applyBulkResponse` : seules les lignes réellement persistées côté
  serveur (match produit+lot) sont marquées synced ; les rejetées restent
  locales avec `syncFailed: true` (ligne rouge, exclue des retries auto
  jusqu'à nouvelle saisie) + toast warning avec `errors[]`. La validation
  est bloquée si un flush partiel échoue (plus de ligne perdue à la clôture).
- `flushPendingChanges` : `Promise.allSettled` + réinjection des entrées
  en échec dans `pendingChanges` (la map vidée en amont perdait la saisie).
- `InventaireEditor` : verrou `doc_lock` détenu par un autre utilisateur →
  `effectiveReadOnly` (recherche, quantités, import CSV, validation tous
  désactivés — la bannière existante ne bloquait rien).

**PDA — `useOfflineSync` / `useScannerController`**

- `syncAll` : refetch du statut inventaire avant envoi — VALIDEE → abandon
  propre avec message (les lignes restent en attente).
- `isPreloaded` : détermination bloquante (scope local + premier fetch
  lignes) via `preloadReadyRef`/`preloadedRef` — un scan pendant la
  fenêtre de détection choisit désormais le bon mode add/replace.
- Édition pendant le vol : `updateOffline`/`removeOffline` refusées (false)
  sur un tempId en cours d'envoi ; `saveOffline` exclut les tempIds en vol
  du matching de fusion (sinon la quantité fusionnée était marquée synced
  sans avoir été envoyée). Alertes explicites (`scanner.sync_in_progress`,
  `scanner.sync_validated` — fr+en).

**Tests** : `test_inventaire_validated_writes.py` — 17 cas (écritures → 400
sur VALIDEE, GET toujours libre, fusion EN_COURS physique sommé/théorique
conservé/source soft-deletée, bulk replace vs add, écriture bloquée par le
verrou pendant validation → rejetée au déblocage). **17/17 verts** + 43
tests inventaire de non-régression verts (`inventaire_bulk`,
`inventory_validation_lock`, `inventory_consistency`, `stock_inventory`,
`stock_history_global`, `compta_inventaire`) + 20 vitest verts. Gardes-fous
stock/index OK, makemigrations --check OK, tsc web + PDA OK, ESLint OK.

## 2026-12-01 — Tickets longs : envoi ESC/POS découpé en blocs (anti-troncature)

- Symptôme terrain : sur une facturation longue, le ticket thermique pouvait
  s'arrêter au milieu (totaux/pied/code-barres/coupe absents, pas de coupe).
  Cause structurelle : tout le flux ESC/POS partait en **un seul job RAW**
  (`qz.print` unique) — un buffer de réception fragile côté imprimante perd
  la fin du flux.
- `qzPrinter.ts` : `printEscposInternal` découpe désormais le flux en blocs de
  **2048 octets** envoyés en jobs séparés, avec **100 ms** de pause entre blocs
  (l'imprimante vide son buffer entre deux envois). La série de blocs reste
  atomique vis-à-vis des autres impressions grâce à `enqueueQzOperation`.
- Le timeout `qz.print` s'applique **par bloc** (10 s chacun) : un ticket long
  ne déclenche plus le fallback HTML pendant que la file se vide encore.
- Découpage autorisé en plein milieu d'une séquence ESC/POS : l'imprimante ne
  voit qu'un flux d'octets continu (RAW n'a pas de notion de page).
- Tests `qzPrinter.test.ts` : 4 nouveaux cas (ticket court = 1 job, découpage
  ordonné 2048/2048/reste, commande de coupe dans le dernier bloc, arrêt de la
  série si un bloc échoue). 16/16 verts, tsc + ESLint OK.

## 2026-11-30 — Fix planification MAJ auto (bouton Enregistrer en échec)

- **Cause client (serveur djadeu)** : `zenith-nightly-update.service` absent de
  `/etc/systemd/system/` (copie silencieuse `|| true` à l'install) →
  `systemctl restart zenith-nightly-update.timer` → « Job failed » → l'API
  renvoyait 500.
- `set-update-time.sh` : **auto-réparation** — restaure le `.service` depuis
  `$APP_DIR` s'il manque, et `systemctl enable` le timer (était jamais fait
  ici → timer non armé au boot).
- `system_admin.set_update_schedule` : helper `_run_nsenter_on_host` —
  réutilise l'**image du backend** (`docker inspect` + `--entrypoint /bin/sh`,
  `util-linux/nsenter` déjà présent) au lieu de puller `alpine:latest` +
  `apk add` **à chaque enregistrement** : fonctionne hors-ligne, instantané,
  sans le timeout 90 s. Fallback alpine conservé si l'image est introuvable.
  Appliqué aux chemins activer **et** désactiver.
- À creuser séparément : conteneur `zenith-pharma-tailscale` en crash-loop
  sur ce serveur (restartCount 200, exitCode 1) vu dans journalctl.

## 2026-11-30 — Réparation « Ma Vitrine » (audit + correctifs)

Audit de la feature créée janv. 2026 (commit `a62c9992`), jamais revue
fonctionnellement depuis — plusieurs dysfonctionnements trouvés et corrigés.

- **Toggles aveugles réparés** : `is_public` et `public_price` ajoutés à
  `ProduitListSerializer` — la liste ne les renvoyait pas, tous les switches
  « En ligne ? » affichaient OFF en permanence.
- **`public_price` réintroduit** dans le modèle (migration `0313`, retiré par
  `0074` puis jamais recréé) — le PATCH était ignoré silencieusement avec un
  toast « Prix mis à jour » mensonger. `getUnitPrice` utilise désormais le
  vrai prix public (fallback `selling_price` si vide).
- **Catalogue complet dans l'onglet Gestion** : boucle multi-pages
  (`page_size=500` jusqu'à `next=null`, plafond 50 pages — pattern
  `creanceService`) ; avant, seuls 20 produits étaient affichés/gérables.
- Switch custom → composant `Switch` shadcn ; input prix natif → `Input`
  shadcn avec `key` de remount (valeur fraîche après refetch) et comparaison
  numérique (Decimal DRF sérialisé en chaîne).
- `useStockRealtime` : `vitrine-simulation` ajouté aux clés patchées/invalidées
  — les badges stock du simulateur ne se rafraîchissaient pas en temps réel.
- Impression de la liste : `handlePrint` pose `body.vitrine-printing`, CSS
  `@media print` scopé dans `index.css` n'affiche que `.vitrine-print-area`
  (nouveau tableau imprimé : produit/qté/PU/montant + total) — avant,
  `window.print()` imprimait toute l'app, sidebar incluse. Sans effet sur
  l'impression des factures/tickets.
- UX : Enter sélectionne le 1er résultat sans navigation fléchée préalable ;
  toast `already_in_list` (clé i18n morte) quand le produit est déjà dans la
  liste ; toast sorti de l'updater `setCart` (double toast potentiel en
  StrictMode) ; rollback optimiste `toggleVisibility` sur la bonne clé de cache.
- Tests : `test_vitrine.py` (6 tests) — champs exposés en liste, PATCH
  `public_price` persiste/null, `toggle_public`, `bulk_toggle_public`, filtre
  `is_public`. Gardes-fous stock/index verts, `makemigrations --check` OK,
  tsc + ESLint + build OK, migration appliquée en dev.
- Reste en suspens (décision produit) : aucune vitrine publique n'existe
  (tout derrière `IsAuthenticated`) — `is_public` prépare un catalogue web
  qui n'est diffusé nulle part.

## 2026-11-30 — Précompte sur les règlements fournisseurs

- `Fournisseur.taux_precompte` (migration `0312`) : taux de précompte (%) propre à
  chaque fournisseur, **2% par défaut**, 0 = aucun — éditable dans le formulaire
  fournisseur (section « Conditions de paiement », `FournisseurFormModals`).
- `PaiementFournisseur.precompte`/`taux_precompte` : propriétés calculées
  (montant × taux fournisseur) — calcul dynamique choisi (l'historique suit le
  taux courant du fournisseur), exposées par le serializer
  (`precompte` en entier arrondi HALF_UP, style `CommandeSerializer`).
- `views/paiements.py` : `totaux` retourne `total_precompte` agrégé en ORM
  (`Σ montant × taux / 100`, tous filtres actifs dont période) ;
  `recap_journalier` ajoute `total_precompte` par ligne.
- Onglet Paiements (`StatistiquesFournisseur`) : colonne « Précompte » avec le
  taux en sous-texte, carte « Total Précompte (période filtrée) » (3 cartes),
  colonne dans l'export Excel. i18n fr/en (`precompte`/`withholding`).
- Tests : `test_paiement_precompte.py` (6 tests) — taux par défaut/personnalisé/
  zéro, serializer, total sur période, recap journalier. Gardes-fous stock/index
  verts, typecheck + ESLint OK. Migration appliquée à la base de dev.
- À noter : `test_mise_en_place.test_idempotence_pas_de_doublon` échouait déjà
  avant ce chantier (échec pré-existant, vérifié sans les changements).
- `PointageReleveModal.tsx` : titres de colonnes désalignés des valeurs — les
  `<th>` natifs étaient centrés par défaut vs cellules alignées à gauche ;
  `text-left`/`text-right` + padding explicites par colonne. Correction au
  passage de la classe invalide `bg-success/10/50` (double opacité, ignorée).
- Fix MAJ via le web : `git` refusait le repo `/opt/zenith-pharma` avec
  « dubious ownership » (script lancé en root dans le conteneur vs repo
  appartenant à l'utilisateur hôte) → `git config --global --add
  safe.directory "$APP_DIR"` ajouté dans `update-app.sh`, `nightly-update.sh`
  et `check_update` (`system_admin.py`) — auto-cicatrisant à chaque run.
- `update-app.sh` : le bouton web couvre maintenant le **frontend** — si le
  `git pull` a modifié `frontend/frontend/` (dist/ gitignored = buildé dans
  l'image), le script délègue à `nightly-update.sh` pour un rebuild complet
  (même mécanisme que pour `requirements.txt` : rebuild + basculement helper
  détaché + healthcheck/rollback). Auparavant le frontend n'arrivait chez le
  client que via le timer nocturne (~24h de retard, ou jamais si désactivé).
  Ajout du flag `--force-rebuild` à `nightly-update.sh` : sans lui, appelé
  après le pull il sortait sur « Déjà à jour » sans rebuild (bug latent de
  la délégation requirements.txt, statut bloqué sur « running »).
- Ownership `.git` mixte root/utilisateur : un `git pull` fait par root
  (conteneur backend, timer systemd) écrit des objets `.git` inaccessibles
  à l'utilisateur → « droits insuffisants … .git/objects » au pull manuel
  suivant. `install.sh` configure désormais `core.sharedRepository=group` +
  `chgrp`/`g+rwX`/`setgid` sur le repo ; `update.sh` auto-répare le `.git`
  root-owned (chown + sharedRepository) avant de puller.

## 2026-11-29 — Sauvegarde cloud off-site (rclone)

- `backup-cloud.ps1` (racine) + `scripts/backup-cloud.sh` : envoi des dumps
  `./backups/` vers Google Drive ET OneDrive via rclone (`copy`, jamais
  `sync`), rétention indépendante par remote = N fichiers les plus récents
  (`-KeepCount`, défaut 10), option `-DryRun`.
- `restore-cloud.ps1` + `scripts/restore-cloud.sh` : liste des backups
  distants, téléchargement (dernier ou `-File`), restauration en une commande
  via `manage.py restore_database /backups/<f>` avec confirmation « OUI »
  (destructif). `-Container` pour la prod (`zenith-pharma-backend`).
- `docs/agent/sauvegarde-cloud.md` : prérequis rclone (`winget install` +
  `rclone config` remotes `gdrive`/`onedrive`), planification Task Scheduler
  (midi + fermeture) / cron, limites (pas de chiffrement — choix utilisateur,
  quotas Drive 15 Go / OneDrive 5 Go), **runbook testé sur Linux Mint**
  (remote `zenith`, scope corrigé `drive.readonly`→`drive`, pièges : nom
  remote sans `:` dans `config update`, `config show` expose le token).

## 2026-11-29 — UX T8/T10 : icônes Lucide et thème Système

- Emojis-icônes → Lucide dans 18 fichiers (Perimes, SimplePrintLabelsModal,
  CreanceDetailsModal, ClotureDetailDialog, SessionDetailDialog, AnalyseABC,
  ClassementVendeurs, ClientCreateModal, CashMovementModal, FacturationModals,
  App, CouponDetailsModal, CatalogDCIAddModal, SessionsPanel, CloturesHeader,
  JournalCaisseFilters, JournalAjustements, caisse). Médailles 🥇🥈🥉 → `Medal`
  colorée. Emojis retirés des `<option>` (ne peuvent pas rendre de SVG).
  Reste en backlog : `config/paymentModes.ts` (contrat chaîne → ReactNode),
  ModuleFinancier, RapportMensuel, AnalyseTemporelle et ~8 fichiers mineurs.
- Thème Clair/Sombre/Système : nouvelle clé `theme-preference`
  (`light|dark|system`, migration depuis `theme-midnight`), matchMedia écouté
  en direct, script pre-paint dans `index.html` anti-flash. Segmented control
  Sun/Moon/Monitor dans `UserHeader`, bouton cyclique dans `FacturationHeader`,
  init du login alignée. Clés i18n `theme.*` fr/en ajoutées.
- Typecheck et ESLint OK (1 warning useMemo corrigé dans `SidebarContext`).

## 2026-11-29 — UX T7/T9 : graphiques thématisés et contrastes ciblés

- `lib/chartTheme.ts` : neutres Recharts sur les variables CSS du thème
  (résolution native SVG/HTML, changement de thème immédiat sans observer JS).
  Grilles, axes, tooltips, curseurs et textes de légende adaptés ; couleurs
  métier conservées. Appliqué à `PerformanceOverview`, `StatistiquesFournisseur`,
  `AnalyseTemporelle`, `ClassementVendeurs` et aux consommateurs du thème partagé.
- Contrastes : rangs de `PurchaseHistoryDrawer`, répartition CA dans
  `AnalyseMargesProduit`, badges actifs de `ProductSearch`, compteur de
  `StockIntelligence`, compteurs de `PosteVenteSettingsSection` et état d'impression
  de `PrintPage` (texte foncé ou fond 600 à la place de 300/400).
- Aucun changement de chaîne, de logique métier ni de tokens globaux.
  Typecheck et contrôle visuel clair/sombre délégués au contrôle final.

## 2026-11-29 — UX T4/T6 : table caisse épurée, reduced-motion global

- `FacturesTable.tsx` : Modifier / Annuler / Coupon regroupés dans un menu
  DropdownMenu « ⋯ » (MoreHorizontal, permissions et conditions inchangées) ;
  « Encaisser » reste l'action visible. Table `min-w` 1180→1080px, colonne
  actions 190→170px. `CaisseStatsCards.tsx` : « en attente » rouge → amber
  (le rouge est réservé aux anomalies).
- Reduced motion : règle `@media (prefers-reduced-motion: reduce)` globale
  dans `index.css` (animations/transitions neutralisées) ; `MotionConfig`
  ajouté à la branche poste de vente de `Layout.tsx` ; Recharts respecte la
  préférence via `isAnimationActive={!reducedMotion}` dans
  `PerformanceOverview.tsx` (4 séries).
- Typecheck et ESLint OK. À vérifier en 1366×768 : menu ⋯ en bas de table,
  wraps post-P0 dans les écrans denses.

## 2026-11-29 — UX T5 : repérage dans la sidebar

- Bug lien Dashboard jamais actif : l'entrée pointait `/app` (redirecteur par
  rôle) avec `end` → jamais actif sur `/app/dashboard`. `navConfig.tsx` pointe
  désormais directement `/app/dashboard` (route existante, perm `dashboard`) ;
  `end` ajusté en conséquence. Effet bonus : le prefetch et le clic vont
  directement à la vraie route au lieu de passer par `HomeRedirector`.
- « Ouvert » ≠ « actif » : un groupe déplié hors page courante affichait le
  même accent vert que le parent actif. Désormais parent-d'actif = accent
  émeraude, groupe simplement ouvert = fond `slate-800/80` + bordure neutre.
- Mode collapsé : le panneau de sous-menus `absolute left-full` était clippé
  par le `overflow-y-auto` de la nav (overflow-x forcé à auto) et le gap
  `ml-3` perdait le hover. Remplacé par `CollapsedFlyoutMenu` : panneau
  `fixed` via portal `document.body`, hover/focus gérés avec délai de
  fermeture 150ms, `max-h-[80vh]`, `role="menu"`.
- Contraste : sous-groupes `text-slate-500` → `slate-400` (modes étendu et
  flyout), pied de menu `white/40` → `/60` et `white/30` → `/50`. La taille
  `text-caption` (12px réels) était déjà correcte.
- Fichiers : `Sidebar.tsx`, `navConfig.tsx`. À vérifier visuellement en
  1366px : flyout collapsé non clippé, états ouvert/actif distincts.

## 2026-11-29 — UX fatigue : phase P0 (lisibilité) appliquée

- Typographie : `text-micro`/`caption`/`label` revalorisés à **11/12/13px réels**
  dans `index.css` (affichaient 7,9/8,75/9,6px à cause de la racine 14px) ;
  `text-[9px]`/`text-[10px]`/`text-[11px]` résiduels migrés vers les tokens
  (`CreancesTable`, `RelevesReglement`, `PendingSalesDrawer`, `MorningRecapPanel`) ;
  scrollbar du panier de facturation visible (6px).
- Panier facturation : `title` = nom complet du produit, noms en `line-clamp-2`,
  quantité/prix/remise en `text-sm`, total TTC tiers payant lisible
  (`TotalsSection`), suppression de ligne accessible au clavier
  (`group-focus-within`), panier `lg` élargi à 360px.
- Mouvements permanents supprimés : spinner continu du header caisse, pings
  péremptions/seuil fidélité, pulses échéances/ruptures/promis/alertes —
  remplacés par signaux statiques (couleur/icône conservées). Conservés : flash
  600ms ajout panier, skeletons et spins de chargement réel.
- Suivi : `docs/AUDIT_UX_2026-11-29.md` (T1-T3 cochés). Typecheck, ESLint et
  build Vite OK. À vérifier visuellement : wraps dans les écrans denses.

## 2026-11-29 — Audit UX fatigue & confort

- `docs/AUDIT_UX_2026-11-29.md` : audit complet de la fatigue visuelle/cognitive
  (deux audits parallèles, lecture seule). Constat majeur : `text-micro`/
  `caption`/`label` affichent 7,9/8,75/9,6px réels (racine 14px vs 16px supposée).
  Autres causes : spinner permanent caisse, pings/pulses d'alertes, table caisse
  `min-w-[1180px]` + 4 actions colorées/ligne, panier facturation tronqué,
  lien Dashboard jamais actif, mode sombre maintenu par ~1240 lignes de
  rattrapages `!important`, 116 emojis comme icônes, `prefers-reduced-motion`
  non couvert pour CSS/Recharts. Plan d'action T1-T11 en 3 phases avec
  checklist de suivi dans le fichier.

## 2026-11-29 — Correctifs de revue (langue documentaire, rétention backups)

- `BackupsTab.tsx` : vider le champ rétention renvoie 30 (défaut backend
  `backup_retention_count or 30`) au lieu de 1 — un effacement suivi d'un
  enregistrement ne réduit plus silencieusement la rétention à une seule
  sauvegarde.
- `utils_doclang.payment_mode_label` : le repli pour les modes inconnus
  retrouve la casse titre (`.title()`) comme avant la refonte — les modes
  personnalisés ne s'affichent plus en bas de casse dans le rapport journalier.
- `excel_general_extra.py` : type de promotion inconnu → libellé réel
  (`get_discount_type_display()`) au lieu d'un « Pourcentage » masquant.
- Tests : `test_promis_ticket_pdf_uses_english_status` prouve désormais que
  `promis_status_label` est appelée avec `'en'` (avant : simple `%PDF` + 200) ;
  nom trompeur corrigé dans `useSidebarShortcut.test.tsx`. 26 tests backend et
  6/6 hook verts, typecheck OK.

## 2026-11-28 — Langue documentaire FR/EN généralisée

- `api/utils_doclang.py` devient le catalogue central des documents générés :
  statuts facture/promis/coupon, modes de paiement, motifs d'ajustement,
  exports stock/ventes/compta, livre de caisse, régime fiscal, promotions et
  libellés de caisse. Test de parité FR/EN des clés ajouté.
- Montants en toutes lettres : `pdf_utils.number_to_words(number, lang)`
  ajoute la conversion anglaise sans casser la conversion française ;
  `serializers/billing.py` produit `total_lettres` selon `PharmacySettings.locale`.
- Backend : factures PDF, tickets promis/coupons, reçus de créances, exports
  ajustements/périmés/historique des ventes, exports comptables et liasse OHADA,
  rapport général Excel, livre de caisse et synthèse fiscale utilisent la langue
  documentaire. Les exports normés FEC/SAGE restent volontairement inchangés.
- Frontend : tickets ESC/POS et exports/tables documentaires (inventaire,
  analyse stock, historique achats, périmés, pilotage, centre de rapports,
  dates Excel) utilisent `useDocumentLocale` au lieu de la langue d'interface.
- Tests : tickets ESC/POS FR↔EN, statuts coupon/promis, livre de caisse anglais,
  exports stock/compta/liasse, conversion montants et parité des catalogues.
  Validation finale : 26 tests `test_document_language`, 103 tests finance/
  rapports ciblés, 597 tests frontend, typecheck TypeScript, ESLint et gardes-fous
  stock/index réussis.

## 2026-11-28 — Raccourci Ctrl+B pour réduire / restaurer la sidebar

- `hooks/useSidebarShortcut.ts` : nouveau hook global Ctrl+B basculant
  `toggleCollapse`, même pattern que `useLogoutShortcut` — ignoré dans les
  champs de saisie, `preventDefault` neutralise la barre de favoris, alt/shift
  exclus. Choix de B (convention VS Code) après essai de H : Ctrl+H ouvre
  réellement l'historique navigateur malgré `preventDefault` sur certains
  navigateurs, Cmd+H est système macOS (masquer l'app, non interceptable),
  et Ctrl+F était déjà pris par la recherche client en facturation.
- `components/Layout.tsx` : câblé dans `LayoutContent` (donc uniquement en zone
  authentifiée, à l'intérieur du `SidebarProvider`).
- Tests `useSidebarShortcut.test.tsx` : déclenchement, preventDefault, champs
  de saisie ignorés, modificateurs exclus, désactivation, nettoyage du listener.
  6/6 verts, typecheck et lint OK.

## 2026-11-28 — Tests de bascule documentaire FR/EN

- `backend/api/tests/test_document_language.py` : les tests du rapport Excel et de la
  facture PDF ne forcent plus `lang='en'` ; ils reproduisent le comportement réel où
  `PharmacySettings.locale='en-US'` pilote la génération. Assertions renforcées sur
  les textes anglais (`Summary`, `Sales & Margins`, `INVOICE`, `Invoice No.`,
  `Description`) et absence du titre français.
- `frontend/frontend/src/utils/escpos/ticketEscpos.test.ts` : nouveau test de bascule
  dynamique `en-US` ↔ `fr-FR` du ticket ESC/POS avec les vraies ressources i18n
  (`Ticket No.`, `CUSTOMER`, `NET TO PAY (CFA)` puis retour aux libellés français).
- Vérifications : 8 tests backend `test_document_language`, 2 tests frontend
  `ticketEscpos`, typecheck TypeScript et ESLint ciblé réussis.
- Constat d'exploration documenté pour un chantier séparé : certains exports restent
  partiellement français (comptabilité hors EBE, ajustements/périmés, historique des
  ventes, montants en toutes lettres et statuts Django) ; aucun code métier modifié ici.

## 2026-11-28 — Test matériel du tiroir-caisse depuis les paramètres

- `services/qzPrinter.ts` : `printTestTicket` envoie désormais l'impulsion
  tiroir (`ESC p`) avant la coupe quand l'option « Ouvrir le tiroir-caisse »
  est active — même ordre feed → impulsion → coupe qu'un vrai ticket de caisse.
  Avant, aucun test du tiroir n'était possible sans encaisser une vraie vente.
- `components/settings/PrintingTab.tsx` : bouton « Tester le tiroir » à côté de
  la case tiroir — envoie l'impulsion seule (`openCashDrawer`, existante mais
  jamais câblée à l'UI) pour isoler un problème matériel sans gaspiller de
  papier ; hint explicite sous « Tester l'impression » quand l'option est active.
- i18n fr/en : `buttons.test_drawer`, `messages.drawer_test_sent`,
  `hints.test_drawer`, `hints.test_print_drawer`.
- Tests `qzPrinter.test.ts` : impulsion présente/absente selon l'option, ordre
  impulsion < coupe, contenu exact de `openCashDrawer` (init + page de code +
  impulsion). 12/12 verts, typecheck et lint OK.

## 2026-11-28 — Archivage immuable des relevés de clôture

- `models/billing.py` + migration `0311_cloturecaisse_ventes_snapshot` : champ
  JSON `ventes_snapshot` sur `ClotureCaisse` figeant à la clôture le relevé des
  ventes (numéro, heure, vendeur, caissier, montant/réglé/en compte) et le
  détail chronologique des lignes produits. Additif, `null` par défaut.
- `views/ventes/cloture_ventes_report.py` : calcul du relevé extrait dans un
  module partagé entre la création de clôture (archivage) et l'action `ventes`
  (lecture). `build_snapshot` retourne `None` en cas d'échec — l'archivage ne
  bloque jamais la clôture.
- `cloture_mixin` : snapshot figé juste après création de la clôture.
- `caisse.py` : l'action `ventes` sert le snapshot quand il existe — une
  réimpression reste identique même si les factures, lignes produits ou
  vendeurs sont modifiés ensuite. Les clôtures antérieures (sans snapshot)
  conservent le calcul en direct, inchangé. Contrat de l'API identique :
  aucun changement frontend nécessaire.
- Tests : immutabilité prouvée (modification montant facture, lignes, vendeur
  → relevé inchangé), clôture sans ventes archivée correctement, comportement
  historique vérifié pour les clôtures sans snapshot. **41 tests backend
  réussis**, gardes-fous index et stock verts. Migration non encore appliquée
  à la base de dev — le sera au prochain déploiement.

## 2026-11-28 — TypeScript CI : 262 erreurs résorbées + garde-fou stock stabilisé

- **Typecheck réel** : les erreurs révélées par la correction de la commande CI
  (`tsc -p tsconfig.app.json`) sont toutes corrigées — de 262 à **0**, configs
  application et Node vertes. Aucun contrôle désactivé, aucun calcul modifié.
- Contrats corrigés à la racine : doublon d'interface `Paiement` fusionné dans
  `types/finance.ts`, `PharmacySettings` complété (11 champs optionnels manquants),
  `CommandeProduit.id` devenu optionnel (les lignes nouvelles/dupliquées n'ont
  pas d'id backend — le code le traitait déjà comme tel), types `qz-tray`
  complétés (`setClosedCallbacks`/`setErrorCallbacks`, `find()` → tableau).
- Props `t` harmonisées sur `TFunction` (rows du panier, `useCartRowState`,
  `useLotDisplay`) au lieu de signatures manuelles incompatibles entre elles.
- Corrections de vrais bugs révélés par le typage : libellé « date d'expiration »
  jamais affiché dans la modale d'ajustement de stock (prop `label` inexistante
  sur `LocalizedDateInput`), cache produit optimiste qui pouvait écrire un
  produit partiel `{stock}` dans un cache vide (`useProduits`), `handleSendTelegram`
  non ré-exporté par `useFacturationState` alors que la modale l'attendait,
  `handleExportExcel` des créances accepte désormais `exclude_transmis`.
- Tests : fixtures complétées pour refléter les contrats réels (16 fichiers de
  test), `showCaisseHelp` ajouté au fixture clavier, `low_stock.change` ajouté
  au fixture dashboard. **590 tests frontend, 44 tests backend, build et
  typecheck réussis.**
- **Garde-fou stock** (`check_stock_boundaries`) : baseline re-cléée sur le
  contenu des lignes au lieu des numéros de ligne — un import ajouté en tête de
  fichier ne casse plus la baseline ; modifier une ligne incriminée la fait
  ressortir comme nouvelle violation (re-revue forcée, voulu). Test négatif
  vérifié : une nouvelle écriture directe fait toujours échouer le check.

## 2026-11-28 — Présentation du détail de clôture

- `frontend/frontend/src/components/caisse/clotures/ClotureDetailDialog.tsx` :
  modale élargie, date/période responsive et regroupement des montants théorique,
  réel et écart sur une ligne sur grand écran. Contraste des flux renforcé et
  ventilation des paiements plus aérée.
- Sélecteur de contenu et actions A4/Excel réunis dans un bloc dédié défilant ;
  réimpression du ticket et fermeture conservées dans le pied de modale fixe.
  Libellés FR/EN existants réutilisés, calculs et actions métier inchangés.
- Vérifications : ESLint ciblé, 5 tests `clotureSales.test.ts` et build Vite
  réussis. Validation visuelle dans l'application restant à effectuer.

## 2026-11-28 — Sécurité caisse : délégation nominative de clôture

- `models/users.py`, `serializers/users.py`, `views/users.py` et migration
  `0310_profile_can_close_cash` : droit individuel `can_close_cash`, désactivé
  par défaut, accordé/révoqué uniquement par un superuser. Indépendant des groupes
  et rôles ; refus dans les dérogations et l'application en masse à un rôle.
  Attribution et révocation tracées dans l'audit utilisateur.
- `caisse_mixins/cloture_mixin.py` : contrôle serveur avant toute écriture ; seuls
  le superuser et les délégataires peuvent clôturer. Auteur réel conservé dans
  `cloture_par`. Aucun calcul de clôture modifié.
- `views/ventes/caisse.py` : lecture des clôtures, relevés et performances soumise
  au droit de voir les totaux ; périmètre limité à soi sans droit de voir les
  autres sessions. Filtres de requête non utilisables pour élargir ce périmètre.
- Interface utilisateurs : case nominative FR/EN réservée au superuser, exclue
  des copies de droits et des préréglages de groupe/rôle. Connexion/session et
  bouton de clôture prennent en charge le nouveau droit ; masquage des totaux
  transmis correctement à la connexion.
- Vérifications : 80 tests backend ciblés et 28 tests frontend réussis, ESLint
  ciblé et build Vite réussis ; cohérence modèles/migrations vérifiée. Migration
  appliquée uniquement à la base de tests à ce stade ; aucun déploiement lancé.

## 2026-11-28 — Revue de code : corrections post-review

- `compta_exports._build_excel(wrap=True)` : la note fusionnée (B:D) est exclue
  de la mesure des colonnes → largeur minimale de 24 restaurée sur D, sinon le
  texte long était tronqué (hauteur de ligne fixe de 90).
- `excel_general` : les titres de section « Remises »/« Avoirs » sont fusionnés
  sur la largeur de leur tableau — non mesurés, ils ne gonflent plus la colonne A.
- `listing_excel`, `creances` : largeurs mortes retirées des définitions de
  colonnes (tuples `(libellé, largeur)` → libellés simples ; les largeurs sont
  mesurées par `fit_excel_columns`). Commentaire obsolète corrigé dans
  `historique_ventes`.
- `LigneInventaireViewSet.perform_update` : `is_counted=True` posé uniquement si
  le PATCH écrit `quantite_physique` (et jamais repassé à False).
- PDA : champs de lots vides uniquement si *ce produit* a des lignes pré-remplies
  non comptées (un produit déjà compté ou hors périmètre garde le pré-remplissage
  théorique) ; le périmètre n'est mémorisé que si `pre_populate` réussit ;
  type `GROUPE` inutilisé supprimé.

## 2026-11-28 — Caisse : journal chronologique des produits par clôture

- `api/views/ventes/caisse.py` : option de lecture `detail=produits` sur le relevé
  des ventes de clôture. Chaque ligne de facture est conservée, dans l'ordre
  chronologique du premier encaissement puis dans l'ordre des lignes de vente.
  Aucun regroupement par produit, ni duplication liée aux paiements mixtes.
- Numéro et heure répétés sur chaque ligne ; produit, quantité vendue, prix
  unitaire net et montant net. Remise globale et arrondi répartis au prorata
  avec cumul arrondi pour conserver le total de la facture. Totaux des quantités
  et montants en bas. Les unités gratuites sont hors quantité vendue.
- `clotures/{types,utils,ClotureDetailDialog}`, `useHistoriqueClotures` et
  `cash_closings.json` FR/EN : choix « Par vente » ou « Produits — ordre
  chronologique » commun aux impressions A4 et exports Excel ; fond blanc
  conservé. Aucun calcul de caisse, écriture de vente ou schéma modifié.
- Tests `test_cloture_sales.py` et `clotureSales.test.ts` : occurrences répétées,
  ordre chronologique, totaux/remises/arrondi, sorties A4/Excel. Le relevé refuse
  d'omettre silencieusement une vente dont les lignes produit manquent.

## 2026-11-28 — Caisse : fond blanc du relevé imprimable

- `clotures/utils.ts` : le relevé A4 impose un schéma clair et un fond blanc
  explicite pour éviter le texte sombre sur fond sombre dans la fenêtre
  d'impression. Couleurs du tableau et des totaux conservées.
- `clotureSales.test.ts` : régression sur le schéma clair et le fond blanc.

## 2026-11-28 — Caisse : ventes d'une clôture en A4 et Excel

- Action en lecture seule `clotures-caisse/{id}/ventes/` dans
  `api/views/ventes/caisse.py` : une ligne par facture avec encaissement réel,
  filtrée sur le caissier, le poste éventuel et la période de la clôture.
  Paiements mixtes regroupés ; recouvrements, dépôts seuls et crédit intégral
  exclus. Totaux calculés en Decimal côté serveur.
- Colonnes : numéro, heure du premier encaissement de la vente dans la clôture,
  vendeur, caissier, montant facture, réglé dans la période, reste en compte à la
  fin de la clôture (paiements postérieurs ignorés).
  Les règlements antérieurs éventuels sont déduits du reste, sans être ajoutés
  aux encaissements de cette clôture. Aucun calcul de clôture modifié.
- Détail de clôture : boutons « Imprimer les ventes (A4) » et « Exporter les
  ventes en Excel », source/tableau communs et totaux en bas. Impression avec
  en-têtes répétés, HTML échappé ; export via l'utilitaire Excel centralisé.
  Fichiers frontend : `clotures/{types,utils,ClotureDetailDialog}`,
  `useHistoriqueClotures`, traductions `cash_closings.json` FR/EN.
- Tests : `test_cloture_sales.py` (périmètre, règlements mixtes/ultérieurs,
  exclusions, permissions) et `clotureSales.test.ts` (A4, Excel, totaux, XSS).

## 2026-11-28 — Inventaire : listes d'écarts compactes

- `InventaireAnalysisTab.tsx` : produit, écart quantité et montant alignés sur
  une seule ligne dans les listes pertes/surplus, avec espacement vertical réduit
  pour afficher davantage de résultats à hauteur égale. Colonnes numériques
  non compressibles, nom tronqué avec libellé complet au survol.

## 2026-11-28 — Excel : dimensionnement des colonnes centralisé

- Règle commune frontend/backend : largeur calculée sur les en-têtes de colonnes
  et toutes les données (totaux inclus), marge de 2 caractères, plafond de 50,
  sans largeur minimale fixe. Les titres/pharmacies et cellules fusionnées
  ne gonflent plus les colonnes ; textes multilignes mesurés ligne par ligne.
- Frontend : `fitExcelColumns` dans `src/utils/excelExport.ts`, réutilisé par
  `exportToExcel`, les paiements fournisseurs et les clôtures de caisse.
- Backend : `api/utils/excel.py` partagé par les exports comptables/OHADA,
  rapports généraux et financiers, historique des ventes, balance et ajustements
  de stock, listings d'inventaire, avoirs clients, créances/relevés, catalogue
  et rapports de la commande `import_excel_csv`. Formats et valeurs conservés.
- Tests de régression : largeurs compactes, métadonnées exclues, cellules
  fusionnées, formats numériques, lignes au-delà de 200, plafonds et classeurs
  sérialisés (`excelExport.test.ts`, `test_excel_layout.py`).

## 2026-11-28 — Web : export Excel de la feuille de saisie d'inventaire

- Ajout de « Exporter en Excel » au menu « Exporter / Partager » dans
  `InventaireEditor.tsx`, via l'utilitaire `exportToExcel` existant.
- Export de toutes les lignes actuellement saisies, y compris les modifications
  en attente d'autosauvegarde : produit, CIP, lot, péremption, rayon, PMP,
  quantités théorique/physique, écart recalculé et indicateur de comptage.
- En-tête pharmacie, fichier identifié par l'inventaire, traductions FR/EN
  (`public/locales/{fr,en}/stock.json`). Export désactivé sans lignes.

## 2026-11-28 — PDA : clavier numérique auto à l'ouverture du formulaire lots

- Le champ du premier lot est focusé programmatiquement (`ref` + `focus()`
  différé 350 ms) : `autoFocus` posait le focus mais ne déclenchait pas le
  clavier dans une `Modal` sur certains Android. `keyboardType="number-pad"`,
  `showSoftInputOnFocus` explicite.

## 2026-11-28 — PDA : lots pré-remplis → champs vides = « non compté »

- Produit à lots sur inventaire à périmètre : les champs de quantité ne sont
  plus pré-remplis au théorique mais **vides** — valider marquait chaque lot
  « compté conforme » même absent (stock fantôme + invisible aux restants).
- Saisir seulement ce qui est compté ; un lot vide reste `is_counted=false`
  → traité en masse par le « Mettre à 0 » de fin. Taper `0` = absent explicite.
- `ProductCard` : champ vide affiche « — » au lieu d'un écart -N trompeur.
- Détection par produit (`lignes serveur is_counted=false`), robuste au
  chargement asynchrone du scope local.

## 2026-11-28 — PDA : saisie du zéro — message clarifié + fix état lots

- Le 0 était accepté (formulaire manuel, par lot, édition, backend) mais
  le message « au moins une quantité positive » laissait croire le contraire
  → rewordé « 0 accepté ». Reste impossible par design : modes continu/rapide
  (pas de formulaire → contournement : mode manuel ou éditer la ligne) et
  produit à lots sans aucun lot listé.
- **Fix** : `lotQuantities`/`newLotNumber`/`newLotExpiration` n'étaient pas
  réinitialisés au scan d'un produit non-lot après un produit à lots → les
  anciennes quantités auraient été enregistrées comme lignes du produit
  courant à la validation.

## 2026-11-28 — PDA : numérotation d'inventaire harmonisée avec le web

- Le PDA n'envoie plus `reference` à la création : le backend génère
  `INV-YYYYMM-XXXX` comme pour le web (avant : saisie manuelle obligatoire
  + pré-remplissage `INV-DDMMYYYY-HHMM` côté client = 2 formats divergents).
- Le champ de la modale devient un **nom optionnel** stocké en `description`
  (sémantique identique au web) ; `reference_required` supprimé.
- `createInventaire(description?, opts)` — payload `{description,
  inventory_type}` seulement.

## 2026-11-28 — PDA : inventaire à périmètre, étape 2 (restants + fin de comptage)

- **« Restants à compter »** : lignes serveur `is_counted=false` non couvertes
  par une saisie offline. Chip `done/total` dans le header (ambre si incomplet,
  tap → `RestantsSheet` : liste nom/lot/théo + bouton « Tout mettre à 0 »).
- **Choix de fin** : au téléversement ET à la sortie, si des lignes restent
  non comptées → « Voir la liste / Laisser conforme / Mettre à 0 ».
  « Mettre à 0 » envoie un bulk `quantite_physique=0` + `mode:'replace'`
  par ligne (idempotent) — le stock fantôme est corrigé à la validation
  au lieu de rester conforme silencieusement. Hors ligne : simple rappel.
- **Hors périmètre** : scan d'un produit absent des lignes attendues →
  bannière d'avertissement non bloquante (accepté : peut être mal classé).
- **Migration 0309 complétée** : backfill `is_counted=TRUE` sur les lignes
  legacy — le `DEFAULT false` les marquait toutes « jamais comptées » →
  faux avertissements/risque de mise à 0 sur les inventaires en cours
  pré-feature (appliqué manuellement en dev : 427 lignes, inventaires
  post-feature exclus).

## 2026-11-28 — PDA : fix race AsyncStorage sur le marquage « synchronisé »

- **`useOfflineSync.syncAll`** appelait `Promise.all(markAsSynced)` par
  batch : chaque `markAsSynced` faisait un read-modify-write complet
  d'AsyncStorage → ~50 lectures concurrentes du même snapshot, le dernier
  write écrasait tout → 1 seule ligne restée `synced` → les autres
  reproposées à la sortie (et re-envoyées = double en `mode: 'add'`).
- Nouveau `localStorageService.markAllAsSynced(tempIds)` : une seule
  lecture + une seule écriture pour tout le batch (les 2 branches :
  import complet et partiel). `markAsSynced` délègue.
- **Erreurs remontées à l'utilisateur** : `onSyncComplete(count,
  errorMessage?)` — premier message d'erreur du batch ou message API en
  cas d'échec → alerte « Synchronisation incomplète » au lieu du toast
  succès trompeur. i18n `scanner.sync_error_*` fr/en.

## 2026-11-28 — PDA : inventaire par rayon/forme (étape 1) + flag `is_counted`

- **Backend `LigneInventaire.is_counted`** (migration 0309, `RunSQL`
  + `SeparateDatabaseAndState`, défaut `false` metadata-only) :
  `false` pour `pre_populate`, `True` dès qu'une quantité est écrite
  (bulk `lignes/bulk/`, POST ligne, PATCH `lignes-inventaire/`, merge
  propagé en `OR`). Sérialisé en lecture seule. Distingue « pré-rempli
  jamais compté » de « compté pile au théorique ».
- **PDA création filtrée** : la modale propose `Tout / Rayon / Forme`
  (+ picker `/rayons/` `/formes/`), crée l'inventaire en `inventory_type=RAYON`,
  appelle `pre_populate`, mémorise le périmètre en AsyncStorage
  (`pda_inventaire_scopes`, badge « Rayon : X » sur la carte).
- **`useScannerController`** : détecte l'inventaire pré-rempli (scope local
  OU ligne serveur `is_counted=false`) → uploads en `mode: 'replace'`
  (sinon `théorique + compté` = double). Lignes serveur couvertes par une
  saisie offline masquées (produit + lot) pour éviter les doublons
  d'affichage.
- i18n fr/en PDA. Backend : migration appliquée + 20 tests inventaire OK ;
  `tsc` PDA OK.
- À venir (étape 2) : compteur X/Y, écran « restants », choix de fin
  (mettre à 0 / laisser / revoir), avertissement hors périmètre.

## 2026-11-28 — Inventaire : bouton « purge écarts nuls »

- Feuille de saisie (`InventaireDataTab`) : nouveau bouton à gauche de la
  barre de tri « Écarts nuls (N) » qui supprime en une action toutes les
  lignes dont `quantite_physique − stock_theorique = 0` (confirm. danger,
  compteur live, désactivé s'il n'y en a aucune ou en lecture seule).
- `useInventaireEditor` : logique de suppression groupée extraite dans
  `deleteLinesByIds` (bulk-delete distant + retrait local + nettoyage
  sélection/dirty), partagée entre `handleBulkDelete` et le nouveau
  `handleDeleteZeroEcart`.
- Garde-fou métier : `isPurgeableZeroEcart` (`types/inventory.ts`) exclut
  de la purge les lignes à écart nul portant `pending_promis`/`pending_force`
  — la validation détache ces obligations du compteur physique
  (`mark_unapplied_after_absolute_stock_reset`) ; supprimer la ligne
  sauterait ce reset → pénurie fantôme en caisse.
- i18n fr/en (`inventaire.detail.delete_zero_ecart*`). tsc + eslint +
  vitest Inventaire (12 tests) OK.

## 2026-11-27 — CI : vitest réparé, ruff pinné

- La CI GitHub était rouge depuis sa création (runs #89→#148) — 3 jobs
  en échec : `Backend Lint (ruff)`, `Backend Tests (migrate)`,
  `Frontend Tests (vitest)`.
- **Vitest corrigé (14 tests, 8 fichiers)** : les assertions attendaient
  l'ancien format montant « 10 000 F » alors que `formatters.ts` impose
  désormais le point comme séparateur fr (« 10.000 F ») ; regex/chaînes
  mises à jour (TotalsSection, CartTable, PaymentModal, Dashboard,
  JournalCaisse, StockAnalysis). `validation.test.ts` attendait les
  chaînes FR en dur alors que `validation.ts` retourne des clés i18n →
  assertions sur les clés. `creanceService.test.ts` complété des params
  `page`/`page_size` envoyés par `getAll`.
- **Ruff pinné** : `pip install ruff` → `ruff==0.17.6` dans `ci.yml`
  (les nouvelles règles type FURB157 ne casseront plus la CI au fil
  des releases). Le job reste rouge : ~827 violations préexistantes
  (~700 auto-fixables via `ruff check --fix`) — à traiter en dédié.
- `manage.py migrate` échoue en CI mais passe en local sur BDD vierge
  (308 migrations OK) — cause non déterminée (logs GH protégés).
- Fichier local `facture_mixins/__init__.py` retrouvé corrompu (NUL
  bytes, même taille → git ne le voyait pas modifié) : restauré depuis
  HEAD ; jamais poussé.

## 2026-11-27 — Étiquettes TSPL : layout aligné sur l'aperçu

- `LabelTsplItem` ne portait que nom + code-barres + prix → l'impression
  thermique (QZ Tray) sortait une étiquette vide de tout le reste : pharmacie,
  rayon/lot, dates, EXP, fournisseur, commande/facture — alors que l'aperçu
  et le fallback navigateur les affichaient.
- `labelTspl.ts` : nouveau layout (203 dpi, coordonnées en dots) — pharmacie
  centrée en tête, nom produit, code-barres avec CIP lisible, colonne méta à
  gauche (≤5 lignes en 40×20, ≤3 en 30×15), prix à droite. Troncatures
  adaptées à la largeur réelle de l'étiquette.
- Calage validé sur Hoin physique (rouleau 40×20) : code-barres centré par
  estimation de largeur CODE128, CIP imprimé en TEXT sous les barres (le
  texte natif `human_readable` se décalait), prix suffixe « F » en ×2
  (≤10 car., sinon ×1 sans troncature).
- Nom produit : 3 paliers de taille selon la longueur (fonte 1 ×2 ≤19 car.
  → fonte 2 ≤25 → fonte 1 ≤38) ; au-delà le nom passe sur **2 lignes**
  (coupure au dernier espace, ~76 car. lisibles) plutôt que troncature —
  le code-barres est alors raccourci de 12 dots pour préserver la zone méta.
  Lisibilité scanner inchangée : dimension X (2 dots/module) et quiet zones
  préservés, la hauteur ne sert qu'à la tolérance d'angle laser.
- Lignes méta (lot, EXP, fournisseur…) en faux-gras : double impression
  décalée d'1 dot — plus lisible que la fonte 1 seule, sans prendre la
  largeur de la fonte 2.
- `SimplePrintLabelsModal` : `header` + `meta` construits depuis les champs
  cochés, dans l'ordre de l'aperçu (R:/L:, date entrée, EXP:, fournisseur,
  C:/F:). La fusion de copies identiques compare désormais header+meta aussi.
- `printTestLabel()` enrichi : l'étiquette de test exerce le nouveau layout.
- `tsc --noEmit` + ESLint OK ; itérations validées par tirages réels.

## 2026-11-26 — Fournisseurs : catalogue paginé (charge progressive)

- `GET fournisseurs/{id}/catalogue/` accepte `?page=&page_size=` (≤200) :
  réponse enrichie de `page`, `page_size`, `has_more`, `total_produits` =
  total réel. Sans paramètre → liste complète comme avant (compat).
- `useFournisseurs` : pages de 50 accumulées dans `catalogue` via
  `loadMoreCatalogue` (bouton « Charger plus » + compteur « X sur Y » dans
  `FournisseurDetails`) ; la recherche filtre les pages déjà chargées
  (approche hybride demandée). Annulation requête conservée par provider.
- i18n fr/en : `providers:catalogue.load_more`, `loaded_count`.
- Vérifié : fournisseur à 303 produits → page 1 de 5 items, `has_more=true`,
  mode non paginé inchangé ; `tsc --noEmit` + ESLint OK.

## 2026-11-26 — Utilisateurs : badge d'accès imprimé (QR ou code-barres)

- `UserBadgeDialog` + bouton « Badge » par utilisateur (`UserListItem`) :
  l'admin ressaisit le mot de passe (haché, non relisible), choisit le format
  **QR Code** ou **CODE128**, et le badge s'imprime sur l'imprimante ticket
  (id + username + nom complet + code) — scannable au login au lieu de taper.
- `encoder.ts` : nouveau `qrCode()` — QR natif ESC/POS (`GS ( k`, modèle 2,
  ECC L, module 6 dots) ; le code-barres réutilise `barcodeCODE128`.
- Avertissement affiché : le badge est un accès direct au compte, à
  conserver en lieu sûr et réimprimer après changement de mot de passe.
  Le champ de saisie est masqué (type=password). i18n fr/en (`users:badge.*`).
  NB : le code contient le mot de passe par design — le login accepte le
  mot de passe seul (`CustomAuthToken`, scan badge = login direct).

## 2026-11-26 — Paramètres : bouton « Tester » pour l'imprimante étiquettes

- `qzPrinter.ts` : nouveau `printTestLabel()` — envoie une vraie étiquette
  TSPL de test (`TEST IMPRESSION` + CODE128 `0123456789`, format 40x20) via
  `buildLabelsTspl` sur l'imprimante étiquettes configurée ; refuse si aucune
  n'est choisie (mode navigateur).
- `PrintingTab.tsx` : bouton « Tester » à côté du sélecteur d'imprimante
  étiquettes — désactivé tant qu'aucune imprimante dédiée n'est sélectionnée,
  avec hint explicite. Toasts succès/échec, i18n fr/en
  (`messages.label_print_test_sent`, `hints.label_printer_test_disabled`).

## 2026-11-26 — Commandes : blocs d'en-tête repliables (gain de place)

- `CommandeDetails.tsx` : l'état masqué de la barre prix/marge gardait le
  conteneur `p-3` → le bloc restait une ligne entière. Repliée, c'est
  désormais une fine barre (`px-3 py-1`) avec le bouton « Afficher ».
- La carte « Grid Info » (id, n° facture, fournisseur, date, statut,
  clôturée par) est elle aussi repliable (œil barré en haut à droite) —
  même fine barre une fois masquée. Les deux replis sont indépendants,
  préférences persistées (`commande_recap_hidden`, `commande_info_hidden`).
  i18n fr/en : `orders:details.info.show/hide`.

## 2026-11-26 — Récap caisse : ventes mobile-facturation comptées

- `recap_session` (ruban « Récap caisse ») filtrait les encaissements par
  `facture.poste_vente` : une vente prise sur PDA garde `poste_vente` = poste
  du vendeur et `poste_caisse` = caisse qui encaisse → jamais comptée, alors
  que la clôture (qui filtre sur `poste_caisse`) la comptait.
- Le filtre prend désormais `poste_vente = poste` (uniquement si le paiement
  n'est pas routé vers une caisse) OU `poste_caisse = caisse du poste` —
  aligné sur la clôture et attribution unique : la vente PDA est comptée dans
  le ruban de la caisse, pas dans celui du vendeur. Appliqué aux branches
  mono-poste et multi-postes.
- Tests : `RecapSessionMobileSalesTests` — vente PDA + vente directe, total et
  détail espèces corrects, et la vente PDA absente du ruban vendeur.
  `test_cash_payment_edges` : 17/17 OK.

## 2026-11-26 — WebSocket stock : broadcast après import produits

- `import_views.py` : l'import Excel/CSV de produits ne déclenchait aucun
  `stock_update` — un caissier sur un autre poste gardait l'ancien stock
  jusqu'au rafraîchissement. Les produits dont le stock a bougé (branche lots
  et branche compteur direct) sont désormais diffusés en un seul message.
- Vérifié en conditions réelles : handshake `ws/stock/` OK depuis le
  navigateur (ping→pong), `notify_stock_changed` livré au frontend
  ({type:stock_update, produits:[…]}) via Redis channel layer + nginx /ws/.
- Les ids ne sont ajoutés au broadcast qu'après `savepoint_commit` : une ligne
  importée en erreur (rollback) ne déclenche pas de rafraîchissement fantôme.

## 2026-11-26 — Concurrence : numérotation, split billing, virement

- `EcritureComptable._generer_numero_piece` : l'ancien `Max()+1` non verrouillé
  finissait en IntegrityError sous charge (deux écritures concurrentes du même
  journal). La séquence vit désormais dans `DocumentCounter` (select_for_update),
  amorcée sur le max déjà émis à sa création. Migration 0308 : `name` élargi
  10 → 20 (préfixes `EX2026-JOURNAL`). Compteur + insert atomiques dans
  `save()` : hors transaction appelante, un échec de l'insert ne laisse pas
  de trou dans la séquence.
- `PaymentService.process_payment` : la facture est verrouillée
  (`select_for_update`) pendant le traitement — deux encaissements simultanés
  ne peuvent plus créer un double `en_compte` AUTO-CREDIT (check `deja_traite`
  sérialisé).
- `POST compta/ecritures/virement-tresorerie/` : `@idempotent_action` + envoi
  d'une `Idempotency-Key` stable par contenu soumis dans
  `VirementTresorerieDialog` — un retry/double-clic renvoie la même clé
  (pas de doublon d'OD), un virement différent repart avec une nouvelle clé.
- Tests : +4 régressions dans `test_compta_inventaire.py` (séquence compteur,
  amorce sur max existant, pas de double AUTO-CREDIT, virement idempotent) —
  20/20 OK ; `test_cash_payment_edges` 15/15 OK ; makemigrations --check OK ;
  check_index_migrations OK.

## 2026-11-26 — Revue compta : points mineurs traités

- `CreanceDouteuseViewSet` : clients prefetchés avec `current_debt_annotated`
  (même sous-requête que `ClientViewSet`) — fin du calcul de dette par ligne (N+1).
- Comptes 481000/486000 seedés dans 0305 avec leurs vrais libellés ; le service
  utilise `reg.get_type_display()` au lieu du libellé générique « Régularisation »
  (le seed corrige aussi les lignes déjà créées avec l'ancien libellé).
- Clé `compta_resultat_v2` scopée par base (`alias:nom`), comme les clés de
  réappro — les tests ou une autre base ne partagent plus le résultat mis en cache.
- Vérifié : 16/16 tests `test_compta_inventaire` OK, queryset annotée exécutée
  sans erreur sur la base de dev.

## 2026-11-25 — Revue compta : 3 correctifs avant merge

- `RegularisationViewSet.perform_update` : une modification (montant, date,
  compte) laissait l'OD initiale inchangée — divergence silencieuse suivi/compta.
  Désormais l'OD est supprimée puis régénérée dans la même transaction
  (toujours bloquée si extourne faite).
- `virement_tresorerie` : `Decimal(str(montant))` levait `InvalidDecimal`
  (HTTP 500) sur une valeur invalide — converti en `ValidationError` (400).
- `comptabiliser_paie` : une paie entièrement nulle créait une écriture sans
  lignes marquée « comptabilisée » — refusée désormais.
- `cloturer_exercice` : choix de l'exercice N+1 rendu déterministe
  (`order_by('date_debut')`).
- Tests : +4 régressions dans `test_compta_inventaire.py` (PATCH régénère l'OD,
  montant invalide → 400, paie nulle refusée, virement caisse→banque) —
  16/16 OK en Docker.

## 2026-11-25 — QZ Tray : récupération automatique de la détection

- `qzPrinter.ts` : recherche complète de l’imprimante enregistrée avant envoi,
  délai de détection limité à 5 s et une seule reconnexion/redétection si
  la connexion ne répond plus ou si l’imprimante est introuvable.
- Aucun renvoi automatique après soumission d’un job ; aucune bascule vers
  une autre imprimante si une imprimante est configurée. Choix ticket et
  étiquettes conservés. Détection manuelle et impressions partagent la file
  pour ne pas interrompre un travail en cours.
- `qzPrinter.test.ts` : 9 tests (connexion muette, liste vide, nom exact,
  imprimante dédiée, timeout, file et absence de renvoi après erreur).
  Avec les tests du ticket : 12 tests OK ; TypeScript et ESLint ciblé OK.
- Frontend déployé en Docker local via `deploy.ps1 -Target frontend` ; build
  OK. Comportement après veille/redémarrage QZ à confirmer sur le poste réel.

## 2026-11-25 — Impression double : synchronisation des paramètres de caisse

- Le choix `ticket_copies=2` était enregistré en base mais les instances du
  hook `useInvoiceSettings` conservaient chacune leur ancien état, et l’API
  autorisait un cache HTTP public de cinq minutes.
- `useInvoiceSettings.ts` : diffusion du résultat sauvegardé aux écrans ouverts,
  relecture au retour sur l’onglet, paramètre anti-cache HTTP et protection
  contre une ancienne réponse GET écrasant le choix nouvellement sauvegardé.
- `middleware_cache.py` : `invoice-settings` passe en `Cache-Control: no-store`.
  Aucun changement aux paiements ni aux commandes ESC/POS.
- Tests : `useInvoiceSettings.test.ts` (4 régressions), tests ESC/POS et
  multi-caisse : 13 OK ; `test_settings.InvoiceConfigurationViewTest` : 7 OK.
  TypeScript et ESLint ciblé OK. Déploiement Docker local frontend/backend
  réussi via `deploy.ps1 -Target all`, build et healthcheck OK. Impression
  physique à confirmer après Ctrl+F5 et réimpression d’un ticket existant.

## 2026-11-25 — Plan expert : correction du cache d’historique contaminé

- Diagnostic reproduit : ancienne clé `stock_jours_donnees` à 7 alors que
  l’historique réel atteint le plafond de 90 jours ; le plan expert affichait
  112 produits / 3 888 555 F HT. Les tests partageaient Redis avec l’application.
- `backend/settings.py` : Django test et pytest utilisent désormais un
  `LocMemCache` dédié au processus ; Redis de l’application reste inchangé.
- `replenishment_service.py`, `stock_pilotage.py` : clés versionnées v2,
  isolées par alias/base et date locale. Le recalcul des rotations invalide
  la nouvelle clé d’historique du jour. Aucune formule de réapprovisionnement
  ni aucun seuil produit n’a été modifié.
- `test_rotation_moyenne.py` : régressions sur ancienne valeur 7, ancien plan
  en cache, changement de date/base, réutilisation du cache et isolation tests.
  35 tests `test_dashboard` + `test_rotation_moyenne` OK ; `manage.py check` OK.
  Ruff non disponible dans l’environnement local/conteneur.
- Backend Docker local redémarré, healthcheck HTTP 200. Suppression ciblée des
  deux anciennes clés uniquement (aucun flush Redis). Vérification finale :
  historique 90 jours, 77 produits / 297 587 F à commander immédiatement et
  22 produits / 87 554 F à prévoir bientôt, identiques au recalcul sans cache.
  Le cadencier donne alors 94 produits / 373 693 F ; l’écart résiduel provient
  des règles distinctes, dont l’harmonisation reste une étape séparée.

## 2026-11-25 — Impression : un ou deux exemplaires du ticket de caisse

- Paramètres → Impression : choix de 1 ou 2 exemplaires, enregistré dans
  `InvoiceSettings.ticket_copies` (défaut 1, valeurs limitées à 1/2), migration
  additive `0307_invoice_ticket_copies` ; traductions fr/en.
- Impression automatique après encaissement et impressions manuelles : deux
  tickets dans un seul job ESC/POS (tiroir ouvert une seule fois), ou deux
  exemplaires séparés par un saut de page dans le flux navigateur. Coupons
  de monnaie et factures A4 inchangés ; aucune opération de paiement ajoutée.
- Fichiers : `models/settings.py`, migration 0307, `useInvoiceSettings.ts`,
  `PrintingTab.tsx`, locales `pharmacy_settings.json`, `printTicketSmart.ts`,
  `useCaissePayment.ts`, modales `CaisseTicketPreviewModal.tsx` et
  `TicketPreviewModal.tsx`, test `printTicketSmart.test.ts`.
- Vérifications : 3 tests Vitest OK, TypeScript et ESLint ciblé OK,
  validation serializer 1/2 et défaut OK, `makemigrations --check` OK.
  Migration 0307 appliquée en Docker local ; déploiement frontend/backend
  via `pwsh -File ./deploy.ps1 -Target all` réussi (build et healthcheck OK).
  Impression matérielle à vérifier sur site.

## 2026-11-25 — Index : audit + garde-fou migrations

- **`check_index_migrations`** (nouveau, sur le modèle de
  `check_stock_boundaries`) : échoue si une migration crée un index sans
  `CONCURRENTLY` sur une grosse table (`AddIndex`, `AddField db_index`,
  `CREATE INDEX` RunSQL). Ignore les `state_operations` (state-only) ;
  baseline `api/checks/index_migrations_baseline.txt` (62 violations
  historiques revues, essentiellement le squash 0001 + migrations
  d'index pré-2026-11). Branché dans `ci.yml` (job backend-lint).
- **`audit_indexes`** (nouveau, lecture seule) : index attendus par les
  modèles absents en base, index en base non déclarés, **inutilisés**
  (`idx_scan = 0`, hors uniques/PK, triés par taille — 326 index / 58 Mo
  en dev), doublons par préfixe de colonnes, index auto-nommés.
  Corrections de faux positifs : `managed=False`, contraintes uniques,
  champs `-date`, index compagnons `*_like`.
- Doc : `docs/agent/migrations-prod.md` (garde-fou, audit, convention de
  nommage explicite pour éviter les doublons type 0263).
- **Migration 0306 — nettoyage des doublons** : `audit_indexes` a confirmé
  34 index dont les colonnes sont un préfixe strict d'un index plus large
  sur la même table (FK absorbées par composites/uniques, index Meta
  absorbés). Suppression en `DROP INDEX CONCURRENTLY` (`atomic = False`)
  via `SeparateDatabaseAndState`. Déclarations alignées : retrait de 3
  `Meta.indexes` redondants (`caisse -date_paiement`, `produit stock`,
  `stocklot produit+quantity_remaining`) et `db_index=False` sur
  `commande.is_active` (couvert par `commande_active_date_idx`). Les index
  FK implicites restent `db_index=True` — le drop est purement
  opérationnel, l'index couvrant sert les lookups FK et les cascades
  DELETE. Audit post-migration : 0 doublon, 0 index manquant.
- `audit_indexes` : exclusion des index partiels (indpred) de la détection
  de doublons — un `WHERE`-index n'est pas substituable par un index complet.
- Baseline `stock_writes_baseline.txt` régénérée : les écritures tolérées de
  `views/stocks/stock_lots.py` avaient glissé de ~145 lignes au commit
  0f161124 sans régénération (check CI rouge). Mêmes écritures revues.
- `test_commands_smoke` : `audit_indexes`, `check_index_migrations` →
  SAFE_RUN ; `reclasser_charges_syscohada` (non classée depuis sa création)
  → ARG_GUARDED (`--ligne` requis).

## 2026-11-25 — Revue code : correctifs compta inventaire

- `cloturer_exercice` : `get_or_create` sur `date_debut` remplacé par recherche
  d'exercice existant couvrant le lendemain de la clôture (évite un doublon
  chevauchant si N+1 existe déjà avec une autre borne) ; erreur claire si
  l'exercice suivant est déjà clôturé.
- `test_compta_inventaire` : l'exercice de test couvre désormais aussi l'année
  courante (`date.today()`), sinon les services postant à la date du jour
  (créances douteuses, dépréciation stock) échoueraient hors de 2026 ;
  l'assertion sur `exercice_n1.date_debut` est relative à `date_fin`.
- Vérifié : 12/12 tests `test_compta_inventaire` OK dans Docker.

## 2026-11-24 — Comptabilité : travaux d'inventaire (clôture, régularisations, provisions, paie)

- **Clôture d'exercice** : `POST compta/exercices/<id>/cloturer/` génère l'OD de
  détermination du résultat (soldes comptes 6/7 → 120000 bénéfice / 129000
  déficit, journal CL daté `date_fin`), crée l'exercice N+1 si absent et poste
  les à-nouveaux des comptes de bilan 1–5 (journal AN). `est_cloture` bloque
  toute nouvelle écriture via validation au niveau du modèle.
- **Régularisations** (CCA/PCA/CAP/PAR) : OD automatique en 481/486/482/487
  contre le compte de charge/produit choisi, avec garde-fou sur le type de
  compte. Extourne automatique `EXT-REG-<pk>` datée du jour 1 de N+1 générée
  lors de la clôture. Suppression possible tant que non extournée.
- **Provisions** : créances douteuses (marquage manuel par client —
  dotation 691/491, reprise 781 au recouvrement, perte 651/411100 à
  l'irrécouvrabilité) et dépréciation du stock périmé (dotation 691/391,
  endpoint `estimation/` valorisant les lots périmés au coût).
- **Paie** : modèles `Employe` + `PaieMois` (unique employé/mois), brouillon
  sans écriture puis `comptabiliser` → OD journal PA : D 661 brut, D 664
  patronales / C 422 net, C 431 cotisations totales, C 447 IRPP.
- Migration additive 0305 : nouveaux comptes 129000/482000/487000, journaux
  CL/AN/PA, modèles Regularisation, CreanceDouteuse, DepreciationStock,
  Employe, PaieMois.
- Frontend : 3 nouveaux onglets Comptabilité (Régularisations, Provisions,
  Paie) + bouton « Clôturer » avec confirmation dans l'en-tête exercice ;
  traductions fr/en complètes.
- Fichiers : `models/comptabilite.py`, `services/compta_inventaire.py`,
  `serializers/accounting.py`, `views/comptabilite.py`, `urls.py`, migration
  0305, `tests/test_compta_inventaire.py` (12 tests) ; frontend
  `RegularisationsTab.tsx`, `ProvisionsTab.tsx`, `PaieTab.tsx`,
  `Comptabilite.tsx`, locales `accounting.json` fr/en.
- Vérifications : 12/12 tests `test_compta_inventaire`, `manage.py check` +
  `makemigrations --check` propres, tsc + eslint sans erreur.
- Correctifs post-déploiement : callback `cloturer` déplacé après
  `useAccounting()` (TDZ), prop `comptes` passée à `RegularisationsTab`,
  barre d'onglets regroupée (8 visibles + menu « Plus » : EBE, immos,
  régularisations, provisions, paie, plan).
- Tableau de bord : nouvelle carte « Trésorerie disponible » (solde 52+57
  cumulé jusqu'à `date_fin`, détail caisse/banque) renvoyée par
  `compte-resultat` (clé de cache bumpée en `_v2`) ; bouton « Virement
  caisse ↔ banque » sur la carte → `POST compta/ecritures/virement-tresorerie/`
  génère l'OD `D 521100/C 571100` (dépôt) ou inverse (retrait), référence
  `VIR-TRESO-<id>`, auditée.
- Créances : bouton « Contrôle » (client sélectionné) → modale de pointage
  physique des factures impayées de la période (checkbox, tout cocher,
  totaux de sélection), génération du relevé PDF **des seules factures
  cochées** en groupé ou détaillé (produits par ayant droit).
  `creances/releve/` accepte `facture_ids` (CSV, ≤500) et renvoie `id`
  par ligne ; `getReleve`/`handleImprimerReleve` véhiculent le filtre.

## 2026-11-23 — Facturation : arrondi du net client au multiple de 5 F

- Nouvelles factures : après remise et calcul du tiers payant, arrondi HALF_UP du
  montant final dû par le patient au multiple de 5 F le plus proche (4 566 →
  4 565 F ; 4 568 → 4 570 F). La part assurance calculée avant arrondi, y compris
  ses centimes, reste inchangée. Le TTC est ajusté du seul écart signé.
- Champs serveur `arrondi_5f` et `ecart_arrondi`, exposés en lecture seule dans
  l’API. Migration additive 0304 : anciennes lignes marquées sans arrondi,
  écart nul ; aucun recalcul historique. Recalcul idempotent depuis les lignes.
- Génération comptable existante : écart créditeur en 758000 ou débiteur en
  658000, sans modification des bases HT/TVA. Écritures de vente équilibrées.
  Aucun branchement global supplémentaire des signaux comptables.
- Aperçus web, chargement des anciens devis, encaissement, factures A4/HTML,
  tickets HTML/ESC-POS et PDF serveur fr/en alignés. Écart explicite et précision
  conservée sur l’assurance ; net patient arrondi mis en avant sur les tickets.
  Aucun nouvel arrondi sur les acomptes ou la valeur des coupons existants.
- Mobile facturation : répartition et payload alignés, aperçu, scan et historique
  local cohérents ; pas d’encaissement ajouté. Mise à jour de l’app nécessaire
  pour que les terminaux installés affichent ces nouveaux aperçus.
- Fichiers : `models/billing.py`, migration 0304, `serializers/billing.py`,
  `signals_comptabilite.py`, `services/invoice_pdf.py`, `utils_doclang.py` ;
  utilitaires finance/formatters et types web, hooks de facturation, totaux,
  caisse, templates et ESC-POS ; calcul mobile, API, écrans et traductions fr/en.
- Déploiement local backend/frontend effectué après sauvegarde SQL sans purge
  des sauvegardes précédentes et migration additive 0304. Empreinte financière
  des 3 200 anciennes factures inchangée ; arrondi inactif et écart nul sur ces
  lignes. Santé via nginx, configuration nginx et vérification Django OK.
- Vérifications : 91 tests backend (dont encaissements réels en base de test,
  remises fractionnaires/TVA et PDF fr/en), 60 tests frontend, TypeScript
  web/mobile, ESLint ciblé et cohérence
  migrations OK. Garde-fou stock en échec sur quatre écritures préexistantes de
  `views/stocks/stock_lots.py`, hors périmètre ; baseline non modifiée.

## 2026-11-23 — Caisse : aide facultative au rendu de monnaie

- Case « Aide au rendu de monnaie » dans la fenêtre d’encaissement en espèces,
  cochée par défaut (2026-11-24 : passage d’opt-in à actif sauf refus) ;
  préférence mémorisée sur le navigateur via safeStorage.
  Aucune modification du prix de facture, des règles d’encaissement ou du backend.
  2026-11-24 : boutons de montants rapides (500/1 000/5 000/10 000/20 000)
  retirés de la modale d’encaissement.
- Suggestions calculées à partir du reste à payer et du montant saisi réellement
  remis : privilégier moins de pièces/billets à rendre, puis le plus petit
  complément à gain égal. Exemples : 400 F → demander 100 F et rendre 500 F ;
  3 500 F → demander 1 500 F et rendre 5 000 F.
- Complément plafonné à 2 500 F et au montant initialement remis, représentable
  en trois coupures maximum. Pas de proposition sur paiement insuffisant, exact,
  saisie non entière ou rendu non multiple de 25 F ; les rendus déjà simples
  en un/deux billets de 1 000 F ou plus sont conservés.
- Confirmation explicite « supplémentaires effectivement reçus » : seul le
  champ de saisie est augmenté ; le règlement doit toujours être ajouté puis
  validé normalement. Refus du complément sans changement de montant ; protection
  contre le double clic et contre une deuxième demande après confirmation.
- Calcul tenant compte des acomptes de la saisie en cours, de la part patient et
  du coupon via le reste existant. Aide masquée hors espèces ou si ce mode est
  désactivé. Estimation théorique des coupures, sans inventaire du tiroir.
- Fichiers : `src/utils/{cashChange.ts,__tests__/cashChange.test.ts}`,
  `src/components/caisse/{CashChangeAssistant.tsx,CashChangeAssistant.test.tsx,
  PaymentModal.tsx,PaymentModal.test.tsx}`, `public/locales/{fr,en}/caisse.json`.
- Vérifications : 37 tests ciblés OK (calculs, conservation du net à payer,
  préférence, confirmation/refus, versements partiels, coupon/tiers payant et
  non-espèces), TypeScript, ESLint ciblé et parité des traductions fr/en OK.
- Frontend local reconstruit et déployé via `deploy.ps1 -Target frontend` ;
  nginx et réponse HTTP OK. Avertissement habituel de taille de bundle conservé.
  Aucune migration, intervention sur le backend ou opération de caisse réelle.
- Contrôle complémentaire : les tests existants de la modale de facturation,
  inchangée et sans dépendance à cette aide, ont 8 succès et 3 échecs reproduits
  isolément sur le séparateur de milliers (`5.000 F` au lieu de `5 000 F`).

## 2026-11-23 — Immobilisations : création, modification encadrée et archivage

- Onglet dédié en shadcn : formulaires de création/modification, confirmation
  d’archivage, filtres actives/archivées/toutes et pagination. Actions visibles
  selon les droits renvoyés par le serveur ; traductions fr/en.
- Acquisition atomique avec écriture équilibrée obligatoire et exercice ouvert
  correspondant à la date d’acquisition (plus de rattachement automatique à
  l’exercice courant pour une acquisition historique). Validation des valeurs,
  durée et comptes actifs compatibles 21/281, 23/283, 24/284.
- Données financières verrouillées après comptabilisation ; nom modifiable et
  archivage via PATCH conservant écritures et dotations. DELETE interdit.
  L’archivage n’est ni une cession ni une mise au rebut comptable.
- Dotations : traitement groupé corrigé, verrouillage transactionnel par fiche,
  exclusion des fiches archivées, années futures/invalides refusées, exercice
  ouvert au 31 décembre exigé. Prorata de dernière année et arrondis cumulés
  corrigés pour ne pas dépasser la base amortissable. Historique non réécrit.
- Migration 0303 additive : comptes d’amortissement 281000, 283000 et 284000
  créés seulement s’ils manquent, sans écraser les comptes personnalisés.
- Fichiers : `api/{models/comptabilite.py,serializers/accounting.py,views/comptabilite.py,
  signals_comptabilite.py}`, `api/migrations/0303_seed_amortissement_accounts.py`,
  `api/tests/test_immobilisations.py`,
  `src/components/compta/{Comptabilite,ImmobilisationsTab,ImmobilisationsTab.test}.tsx`,
  `public/locales/{fr,en}/accounting.json`.
- Vérifications : 29 tests backend (immobilisations/charges/EBE) et 8 tests
  frontend ciblés OK ; TypeScript, ESLint ciblé, build Vite et parité des clés
  de traduction OK ; `makemigrations --check` sans changement manquant.
- Sauvegarde locale `backups/avant-immobilisations-20261123-195943.dump`
  (format PostgreSQL vérifié), migration 0303 appliquée et déploiement local
  frontend/backend effectué ; nginx et contrôle `/api/health/` OK.
  Aucune création, modification ou suppression de fiche réelle pendant le déploiement.

## 2026-11-23 — Charges : correction des catégories SYSCOHADA et reclassements locaux

- Saisie simplifiée : loyers → 622200, télécommunications → 628000,
  fournitures de bureau non stockées → 605500, salaires du personnel national
  → 661000, autres impôts et taxes → 648000. Eau/électricité conservées dans
  le regroupement 605000, sans inventer de ventilation historique.
- Précisions de périmètre fr/en (pas de double comptabilisation des dettes de
  paie, impôt sur le bénéfice exclu de la catégorie des autres taxes).
  Comptes inactifs ou de type incorrect refusés dans le formulaire.
- Migration 0302 : création idempotente des comptes de charges appropriés ;
  correction de quelques libellés initiaux uniquement s’ils sont inchangés et
  sans écritures. Comptes personnalisés et comptes utilisés préservés.
- Commande `reclasser_charges_syscohada --ligne <id>` en simulation par défaut,
  `--apply` après sauvegarde et validation : OD datées comme les originaux,
  transaction atomique, audit obligatoire, refus des exercices clôturés et
  des pièces liées/déséquilibrées, contrôle des corrections déjà présentes.
  Les OD générées sont protégées contre la modification/suppression ordinaire.
- Après sauvegarde locale `backups/avant-reclassement-charges-20261123-185434.dump`
  (format PostgreSQL vérifié), migration 0302 appliquée et lignes 111, 3839,
  8917 reclassées : 3 450 000 F de loyers vers 622200, 15 000 F de télécoms vers
  628000. Anciens comptes mal affectés désactivés après solde nul.
- Contrôles transactionnels sur la base locale : lignes originales et trésorerie
  inchangées, EBE 2026 identique, transports 0 F, services extérieurs
  −3 465 000 F. Aucun reclassement de la dépense d’eau de 25 000 F.
- Fichiers : `src/components/compta/{Comptabilite.tsx,chargeAccounts.ts,chargeAccounts.test.ts}`,
  `locales/{fr,en}/accounting.json`, `api/models/comptabilite.py`,
  `api/migrations/0302_seed_charge_accounts_syscohada.py`,
  `api/management/commands/reclasser_charges_syscohada.py`,
  `api/tests/test_compta_charges.py`.
- Vérifications : 16 tests backend et 3 tests frontend OK, TypeScript et lint
  ciblé OK, aucune migration de schéma manquante (`makemigrations --check`).
- Déploiement local frontend/backend effectué via `deploy.ps1 -Target all` :
  build OK (avertissement de taille de bundle), nginx et `/api/health/` OK.

## 2026-11-23 — Comptabilité : rapport EBE SYSCOHADA révisé séparé

- Ajout d’un onglet EBE (fr/en) et de l’endpoint GET `compta/ecritures/ebe/` :
  cascade XA marge commerciale, XB chiffre d’affaires, XC valeur ajoutée,
  XD excédent brut d’exploitation, sur les écritures datées de la période.
- Correspondances SYSCOHADA révisé : stocks 6031/6032/6033, production 73/72,
  subventions 71, transferts d’exploitation 781, personnel 66 ; charges
  financières, amortissements et impôts sur le résultat exclus de l’EBE.
- Rapport explicitement provisoire : variation des stocks et exhaustivité des
  charges à valider, aucun ajout du stock physique actuel. Aucun changement
  des écritures, du stock, de la caisse ou des états comptables existants.
- Exports Excel/PDF dédiés avec avertissement conservé ; langue des documents
  selon les paramètres pharmacie. Affichage des charges en montants signés.
- Fichiers : `backend/api/services/compta_{liasse,exports}.py`,
  `backend/api/views/comptabilite.py`, `backend/api/tests/test_compta_ebe.py`,
  `src/components/compta/{Comptabilite,EbeTab}.tsx`,
  `public/locales/{fr,en}/accounting.json`.
- Vérifications : 7 tests backend OK (`--noinput`), TypeScript et ESLint ciblé OK,
  build Vite OK (avertissement de taille de bundle).
- Déploiement local effectué via `pwsh -File ./deploy.ps1 -Target all` :
  frontend reconstruit, nginx rechargé, backend redémarré ; smoke test
  `/api/health/` OK. Aucune migration ni déploiement distant.

## 2026-11-21 — Rapport « Produits Annulés » : intègre les avoirs clients

- Le rapport ne listait que les lignes de factures au statut `ANNULEE` ;
  les retours produits via avoirs clients validés (réintégration stock
  identique) n'y apparaissaient pas. `/api/rapports/produits_annules/`
  fusionne désormais `FactureProduit` (factures annulées actives) et
  `LigneAvoirClient` (avoirs `VALIDEE` uniquement — brouillons et avoirs
  annulés exclus), tri desc par date (`date_annulation` / `date` de l'avoir).
- Lignes d'avoir : `numero_facture` = n° d'avoir (AVC-…), motif = type_motif,
  source `AVOIR_CLIENT` (traduit « Avoir client » / « Client credit ») ;
  descriptions du rapport mises à jour fr/en.
- Fichiers : `api/views/rapports/sales.py`, `locales/{fr,en}/reports.json`,
  `src/hooks/reports/queries.ts`.
- Vérif : endpoint testé en conteneur — AVC-202611-0001 (ARCOXIA ×1)
  remonte bien en tête de liste avec `source=AVOIR_CLIENT`.

## 2026-11-21 — React Doctor : 77 findings traités (LazyMotion + micro-fixes)

- Scan `react-doctor` à la racine : 77 warnings, dont 67 `use-lazy-motion`.
  `LazyMotion` + `domAnimation` ajoutés à la racine (`main.tsx`) et les 63
  fichiers composants convertis de `motion.*` vers `m.*` (AnimatePresence,
  MotionConfig et variants `lib/motion` préservés) → bundle allégé.
- Fixes ciblés : clés stables sans index (`RappelsTraitement`, `TraceurLots`),
  `AnimatePresence` déplacé hors du conditionnel qui le démontait (`Sidebar`),
  `.find()` en boucle remplacé par une `Map` (`SimplePrintLabelsModal`),
  lookups en boucle en `Set.has` (`ConversationsPanel`, `MessageList`),
  awaits sériels parallélisés (`MessagingCenter`), `Intl.NumberFormat`
  hoisté au module (`Comptabilite`), `revokeObjectURL` ajouté
  (`usePromisData`, via `finally` + délai pour laisser l'onglet charger).
- Restants après re-scan (2) : le `createObjectURL` ci-dessus (faux positif —
  le revoke existe mais non détecté dans `setTimeout`) et
  `duplicate-jsx-subtree` entre `mobile-facturation` et `pda-inventaire`
  (LoginScreen, hors périmètre).
- Vérifs : `tsc --noEmit` OK, ESLint fichiers modifiés OK, build Vite OK,
  vitest StockAnalysis 10/11 (échec format devise pré-existant).

## 2026-11-20 — Avoirs clients : montants affichés en négatif

- Une note de crédit représente une sortie d'argent : les montants affichés
  passent en négatif rouge — colonne Montant de la liste, modale de détail
  (montant + totaux de lignes), formulaire de création (totaux de ligne et
  total général) et export Excel (valeur `-montant`). Prix unitaires et
  quantités restent positifs (composition de l'avoir).
- Le stockage reste positif : `AvoirClient.montant_total` impose
  `MinValueValidator(0)` et alimente `MouvementCaisse SORTIE` / `DepotClient
  DEPOT`, qui attendent des montants positifs. Changement d'affichage
  uniquement, aucune migration.
- Rappel métier : la validation crée un `MouvementCaisse SORTIE` pour un
  remboursement monétaire ; `refund_method='credit'` crée un `DepotClient`
  à la place (pas de ligne au journal de caisse).
- Fichiers : `ClientCreditsList.tsx`, `ClientCreditsPage.tsx`,
  `ClientCreditForm.tsx`, `api/views/ventes/client_credit.py`.

## 2026-11-20 — Badge « Stock faible » masqué pour les invendus (rotation nulle)

- Dans la recherche produit (`ProductSearch`), le badge s'affichait dès que
  `stock <= stock_minimum`, même pour un produit qui ne se vend jamais :
  un invendu avec `stock_minimum` hérité de l'import se retrouvait flaggé.
  La condition exige désormais une rotation > 0 (`rotation_moyenne`, présent
  dans `ProduitListSerializer` donc dispo en caisse, omnisearch, récents) ;
  si le champ est absent du payload, le comportement précédent est conservé.
- Fichiers : `src/components/common/ProductSearch/index.tsx`,
  `src/components/common/ProductSearch/types.ts`.
- Vérifs : `tsc --noEmit`, ESLint ciblé.

## 2026-11-20 — Export Excel Analyse Stock : toutes les pages, pas seulement la page affichée

- Le bouton Excel des onglets Invendus / Surstock / Ruptures n'exportait que les
  50 items de la page courante (`data.items` paginé). Nouvel action
  `fetchAllItems` dans `useStockAnalysis` qui appelle `stock-analysis/<tab>/`
  avec `page_size=500` (plafond backend) puis boucle sur `total_pages` en
  parallèle ; `handleExportExcel` est devenu async avec spinner et toast
  d'erreur (`common:export_error`). Le bug était identique sur les 3 onglets
  (même code partagé) — corrigé d'un coup ; « Pilotage Expert » n'a pas
  d'export.
- Fichiers : `src/hooks/useStockAnalysis.ts`, `src/components/StockAnalysis.tsx`,
  `src/components/__tests__/StockAnalysis.test.tsx` (+1 test couvrant
  l'export multi-pages).
- Vérifs : `tsc --noEmit`, ESLint ciblé, vitest StockAnalysis (10/11 — le
  seul échec est préexistant : regex du test « valeur totale » qui attend
  `1,400` alors que `formatCurrency` produit `1.400`).

## 2026-11-20 — Tests stock : restauration périmée et modification de vente

- Deux opérations qui mouvementent le stock n'étaient couvertes par aucun test :
  - **Restauration d'une sortie périmée** (`stockadjustment-restaurer-sortie-perimee`) :
    lot et produit réintégrés, `MouvementStock RETOUR` créé, double restauration → 409.
  - **Modification de vente** (`facture-modifier`) : baisse de quantité →
    réintégration du delta exact en stock + `MouvementStock RETOUR` lié à la facture.
- Fichier : `api/tests/test_stock_movements_comprehensive.py` (17 → 19 tests,
  tous verts). Modales utilisateurs alignées (header/footer/hauteur) dans
  `GroupePermissionsModal.tsx` et `UserFormDialog.tsx`.

## 2026-11-20 — Boutons sensibles masqués selon les droits + suppression client protégée

- **Fusion et suppression client réservées aux superusers** : `merge`,
  `destroy`, `bulk_delete` et `toggle_active` renvoient 403 côté API
  (auparavant `IsAuthenticated` seul — n'importe quel vendeur pouvait
  supprimer ou masquer un client). Boutons Fusionner, Supprimer,
  Masquer/Réactiver et suppression en masse masqués dans `Clients.tsx` ;
  les options de fusion de la modale « doublon détecté » deviennent
  informatives seules pour les non-superusers.
- **Boutons sudo masqués sans la permission** au lieu d'ouvrir la modale :
  périmés (sorties/restauration → `can_manage_perimes`), corbeille (purge →
  superuser), créances (règlements/paiements → `can_cash_out`), commandes
  (clôture/suppression/annulation réception → `can_close_commande` /
  `can_delete_commande`), inventaire (validation → `can_adjust_stock`).
- Nouveau hook `usePermissions` : `hasPerm('can_x')` via `users/me/` (React
  Query, 5 min) — le localStorage ne persiste qu'un sous-ensemble des flags,
  insuffisant après un F5.
- Fichiers : `api/views/clients.py`, `src/hooks/usePermissions.ts`,
  `Clients.tsx`, `ClientMergeModal.tsx`, `Perimes.tsx`, `Corbeille.tsx`,
  `Creances.tsx`, `CreancesTable.tsx`, `RelevesReglement.tsx`,
  `CommandeDetails.tsx`, `CommandeList.tsx`, `InventaireEditor.tsx`.
- Vérifications : ESLint ciblé, `manage.py check`, `test_client_merge` (5/5).

## 2026-11-20 — Fusion complète des doublons clients avec ventes

- `merge_clients()` transfère désormais tout l'historique métier du client
  source vers la cible : factures, relevés de paiement, promis, avoirs,
  dépôts, historique fidélité, journaux SMS/WhatsApp/Telegram et rappels de
  traitement. Les ayants droit sont déplacés ou dédupliqués par matricule,
  avec réaffectation des factures qui les référencent.
- La fusion est limitée à deux clients actifs du même type ; le client source
  est masqué (`is_active=False`), pointé par `merged_into` et ses soldes
  opérationnels sont remis à zéro. La dette dénormalisée de la cible est
  recalculée et les caches dette des deux clients sont invalidés après commit.
- La détection de doublons ignore les clients masqués et peut filtrer sur le
  type pour éviter une proposition particulier ↔ professionnel.
- Fiche client : nouveau bouton « Fusionner » ouvrant une recherche du client
  cible du même type, avec avertissement détaillé et confirmation avant
  transfert irréversible. Traductions fr/en ajoutées.
- Fichiers : `api/services/client_merger.py`, `api/views/clients.py`,
  `api/tests/test_client_merge.py`,
  `src/components/Clients.tsx`,
  `src/components/clients/ClientMergeTargetModal.tsx`,
  `src/services/clientService.ts`, `public/locales/{fr,en}/clients.json`.
- Vérifications : 5 tests `test_client_merge`, `manage.py check`, ESLint
  ciblé et `npm run build` — tous verts.

## 2026-11-20 — Rotation moyenne : recalcul réel après vente et formule unifiée

- `signals_rotation` est maintenant chargé au démarrage. Le recalcul se
  déclenche au changement de statut de facture (validation, paiement,
  annulation), après commit : il couvre les lignes créées en `bulk_create`
  sans exécuter de calcul sur une transaction annulée.
- Nouveau recalcul groupé `recalculate_products_rotation()` aligné sur les
  métriques de réapprovisionnement : ventes 90 jours, VMD ajustée et tendance.
  Il met aussi à jour `date_premiere_vente`.
- L'action `produits/recalculate_rotation/` utilise désormais cette même
  formule que le plan de commande expert, au lieu de l'ancienne moyenne depuis
  la création du produit.
- Le recalcul force maintenant la lecture réelle de `jours_donnees` : un
  cache obsolète à 7 jours avait extrapolé les rotations au lieu d'utiliser
  l'âge réel des ventes. Recalcul global relancé après correction : 283
  produits synchronisés ; popup matinal = 26 ruptures et plan expert = 26
  ruptures.
- Fichiers : `api/apps.py`, `api/signals_rotation.py`,
  `api/services/replenishment_service.py`,
  `api/views/produit_actions/stats.py`,
  `api/tests/test_rotation_moyenne.py`.
- Tests : `test_rotation_moyenne` (3 tests), `test_sale_double_finalization`,
  `test_stock_level_automation` — tous verts.

## 2026-11-19 — Formulaire avoirs clients : hiérarchie et ajout de ligne

- Formulaire restructuré en cartes : informations générales dans un bloc,
  lignes dans un bloc dédié avec en-tête, compteur de lignes et total dans
  le pied de carte. Actions finales regroupées dans un bloc séparé.
- Champs portés à 44 px de haut ; libellés renforcés ; lignes reçues sur
  fond léger avec bouton de suppression dédié et total par ligne.
- L'ajout devient visible à deux endroits : bouton dans l'en-tête des lignes
  et bouton central dans l'état vide. Références du motif corrigées vers les
  clés existantes `motifs.*` ; aucune nouvelle clé i18n ni règle métier.
  Calcul du total factorisé en `getLineTotal`.
- Fichier : `src/components/avoirs-client/ClientCreditForm.tsx`.
  Vérifications : ESLint ciblé et `npm run build` sans erreur.

## 2026-11-19 — Échéancier prioritaire fournisseurs : lisibilité renforcée

- Tableau du dashboard fournisseurs : passage des textes secondaires de
  9–11 px (`micro/caption/label`) à 12 px minimum ; fournisseur et montant
  portés à 16 px ; date, référence, statut et lien « Voir tout » restent à
  12 px ou plus.
- En-têtes rendus plus visibles (12 px, gras, fond plus marqué, séparateur) ;
  lignes et badges agrandis avec bordures sémantiques, espacement ajusté et
  largeur minimale pour préserver l'alignement horizontal.
- Aucune donnée, requête, route ou clé i18n modifiée. Fichier :
  `src/components/fournisseurs/SupplierDashboard.tsx`. Vérification :
  ESLint ciblé sans erreur.

## 2026-11-19 — Simulation de 4 validations simultanées à la facturation

- Contrôle HTTP `users/verify_password/`, permission `can_validate_sales`,
  utilisé par `PaymentModal` avant la finalisation ; aucune vente créée.
- Même configuration : 4 workers, nginx, 5 comptes existants + 10 comptes
  temporaires Argon2. Sélection de 4 comptes temporaires (positions 1, 4,
  7, 10) pour répartir les positions dans la recherche des utilisateurs.
- Référence séquentielle : 4/4 succès, moyenne 939 ms, de 573 à 1281 ms.
- Trois vagues de 4 simultanées : 12/12 succès HTTP 200 ; moyennes par vague
  2,63 / 2,73 / 2,66 s, réponses entre 1,80 et 3,24 s. Lenteur perceptible
  dès quatre validations concurrentes dans ces conditions.
- Limites : contrôle du mot de passe uniquement, trafic interne Docker,
  sans réseau client ni traitement métier de finalisation de facture.
- Nettoyage vérifié : 10 comptes, 10 profils et 10 jetons supprimés ; aucun
  audit généré par ce contrôle ; aucun reliquat de ces éléments, retour à
  5 comptes actifs. Clés de throttle utilisateur du test supprimées,
  journaux techniques conservés. Secrets uniquement en mémoire.
- Aucun code applicatif modifié. Fichier touché : `CHANGELOG.md`.

## 2026-11-19 — Simulation HTTP de 10 validations de mot de passe simultanées

- Test sur les conteneurs dev actifs via nginx → backend (4 workers), sans
  changement de configuration ni opération métier. 10 comptes temporaires
  Argon2 ajoutés aux 5 comptes actifs existants ; jetons créés uniquement
  pour ces comptes, secrets aléatoires conservés en mémoire, jamais affichés.
- Pour chaque endpoint : 10 requêtes séquentielles puis 2 vagues de 10
  requêtes simultanées. 60/60 validations réussies (HTTP 200).
- `verify-password/` : moyenne séquentielle 142 ms ; moyennes concurrentes
  859 et 910 ms, maximum 981 ms.
- `users/verify_password/` avec permission `can_validate_sales` : moyenne
  séquentielle 974 ms ; moyennes concurrentes 6,05 et 6,07 s ; réponses
  concurrentes entre 3,89 et 7,45 s. La recherche parcourt les comptes et
  vérifie successivement les hashes, contrairement au contrôle personnel.
- Limites : 15 comptes actifs pendant le test, comptes temporaires ajoutés
  après les comptes existants ; mesure HTTP interne au réseau Docker,
  sans navigateur ni latence réseau des postes clients. Ni test du login
  ni exécution des actions métier après validation.
- Nettoyage vérifié : 10 comptes, 10 profils, 10 jetons et 30 audits de test
  supprimés ; aucun reliquat de ces éléments. Clés de throttle utilisateur
  du test supprimées ; journaux techniques nginx/Docker conservés.
- Aucun code applicatif modifié. Fichier touché : `CHANGELOG.md`.

## 2026-11-19 — Formulaire utilisateur : le select « Rôle » devient « Groupe »

- `UserInfoTab` : le menu déroulant « Rôles » est renommé « Groupe » et
  liste désormais les vrais `GroupePermissions` (endpoint
  `groupe-permissions/`) au lieu des 4 rôles figés.
- `useUserForm.applyGroupe(g)` : choisir un groupe applique ses droits
  (can_*, max_discount_rate, menus si le groupe les gère) et synchronise
  `role` avec `g.role_metier` pour la compatibilité du payload. `groupe=null`
  = droits personnalisés.
- `GroupePerm.role_metier` ajouté au type ; i18n fr/en
  (`groupes.select_placeholder`). Fichiers : `UserInfoTab.tsx`,
  `useUserForm.ts`, `usersMeta.ts`, `users.json` (fr/en).

## 2026-11-19 — Unification rôle/groupe : le groupe devient source de vérité

- Problème : `Profile.role` (enum figé) et `Profile.groupe` (FK vers
  `GroupePermissions`) coexistaient sans garantie de cohérence — un user
  pouvait être `role=VENDEUR` + `groupe=Pharmacien`.
- Solution (option A) : suppression de la colonne `Profile.role`. Nouveau
  champ `GroupePermissions.role_metier` (PHARMACIEN/VENDEUR/CAISSIER/
  COMPTABLE, défaut PHARMACIEN = vue manager) qui pilote la vue dashboard,
  les accès métier (compta, audit, stats) et les filtres planning.
- `Profile.role` reste disponible en **property** : lecture = `groupe.role_metier`
  (fallback VENDEUR sans groupe) ; écriture = réaffecte au groupe système au
  libellé canonique — sauf si le rôle demandé égale déjà celui du groupe
  courant (préserve les groupes personnalisés). Compat : login, dashboard,
  audit, compta, tests inchangés.
- Migration `0301_role_to_groupe` : AddField → RunPython (role_metier des
  groupes système par nom + profils sans groupe réaffectés par ancien rôle)
  → RemoveField.
- Filtres queryset adaptés : `groupe__role_metier=` (planning, apply_to_role,
  list_filter admin). `role` déclaré ChoiceField dans ProfileSerializer.
- Fichiers : `api/models/users.py`, `api/serializers/users.py`,
  `api/views/{users,planning}.py`, `api/admin.py`,
  `api/migrations/0301_role_to_groupe.py`. Frontend inchangé (l'API garde
  le même contrat `role`).
- Tests : 159 tests verts (user_management, dashboard, planning,
  finance_marges, stats_discrepancy).

## 2026-11-19 — Dashboard configurable par utilisateur (widgets masquables)

- Demande : permettre à chaque utilisateur de choisir les éléments affichés
  sur son tableau de bord, persistés en base (pas localStorage) pour les
  pharmacies multi-postes.
- Backend : nouveau champ `Profile.dashboard_prefs` (JSONField, migration
  `0300_profile_dashboard_prefs`) + endpoint `GET/PATCH users/dashboard-prefs/`
  dans `UserViewSet`. Convention : clé absente = visible ; le PATCH fusionne,
  ne garde que les `false`, valide les clés (`[a-z0-9_.]{1,50}`) et ignore
  les valeurs non booléennes. `{"reset": true}` réinitialise.
- Frontend : hook `useDashboardPrefs` (React Query, maj optimiste + rollback)
  avec le registre `DASHBOARD_WIDGET_GROUPS` (14 widgets en 3 groupes :
  Vue d'ensemble, Stock, Finances) ; `DashboardCustomizeDialog` (Dialog +
  Switch shadcn) ouvert depuis le menu ⋯ du dashboard.
- Widgets masquables : KPIs, alerte réappro, graphique CA, trafic horaire,
  historique P&L, ruptures fréquentes (overview) ; périssables, dormant,
  surstock, promis, réappro, alertes stock (stock) ; UG, échéances (finance).
- i18n : bloc `customize` ajouté dans `dashboard.json` (fr + en).
- Fichiers : `backend/api/models/users.py`, `backend/api/views/users.py`,
  `backend/api/migrations/0300_profile_dashboard_prefs.py`,
  `src/hooks/useDashboardPrefs.ts` (nouveau),
  `src/components/dashboard/DashboardCustomizeDialog.tsx` (nouveau),
  `src/components/{DashboardShadcn,dashboard/StockIntelligence,dashboard/PerformanceOverview,dashboard/FinancialSummary}.tsx`,
  `public/locales/{fr,en}/dashboard.json`.

## 2026-11-19 — Dashboard : refonte visuelle des cartes stock (StockIntelligence)

- Avant : 5 cartes en fond pastel saturé (rouge/indigo/orange/émeraude/cyan)
  côte à côte — effet « guirlande », hiérarchie noyée, items colorés illisibles
  dans leur carte de même teinte, footers incohérents.
- Après : cartes blanches unifiées (`bg-white` + `border-slate-200`) avec une
  barre de couleur en gradient en haut de chaque carte ; la couleur sémantique
  vit désormais dans l'icône, le point d'urgence et les badges uniquement.
- Items passés en `bg-slate-50` neutre (sauf urgence : rouge ≤ 7 jours,
  amber ≤ 30 jours) ; suppression du `hover:scale` qui décalait le layout.
- Footers harmonisés (`bg-slate-50` + `text-micro uppercase`) sur les 5 cartes
  (périssables, dormant, surstock, promis, réappro rayon, alertes stock).
- Zéro changement de logique, de routes ou de clés i18n.
- Fichier : `frontend/frontend/src/components/dashboard/StockIntelligence.tsx`.

## 2026-11-18 — Ticket de clôture : échec silencieux du fallback rendu visible

- Symptôme : « Journal de caisse → Clôturer » réussissait mais aucun
  ticket n'était produit. Chaîne : `printEscpos` (QZ Tray) → en cas
  d'échec, fallback `window.open` + impression HTML. Or ce `window.open`
  arrive ~15 s après le clic (POST clôture + timeout connexion QZ) —
  hors « user activation », le navigateur bloque le popup, `win` est
  `null` et le code retournait **en silence** : ni ticket, ni message.
- Fix (`useJournalCaissePrinting.ts`) : quand la fenêtre est bloquée, un
  toast `gooeyToast.error` explicite s'affiche (« fenêtre bloquée par le
  navigateur — autorisez les popups ou vérifiez QZ Tray ») + `logger.warn`.
  La cause probable reste QZ Tray arrêté sur le poste : le toast rend
  désormais l'échec actionnable au lieu d'être invisible.
- Clés i18n `cash_journal:print.popup_blocked` ajoutées (fr + en).
- Fichiers : `src/hooks/caisse/useJournalCaissePrinting.ts`,
  `public/locales/{fr,en}/cash_journal.json`.

## 2026-11-18 — Clôture caisse : heure réelle au lieu de 23:59

- Symptôme : la « fin de période » d'une clôture affichait parfois 23:59
  au lieu de l'heure réelle. Cause : le frontend borne `date_fin` du jour
  à 23:59:59 (`toApiDateEnd`, pertinent pour un **filtre** journalier) et
  le backend la stockait telle quelle dans `ClotureCaisse.date_fin`.
- Fix backend (`caisse_mixins/cloture_mixin.py`) : `date_fin` est bornée à
  `timezone.now()` quand elle est absente (clôture « maintenant ») ou dans
  le futur (jour en cours) — une clôture ne peut pas s'étendre dans le
  futur. Une clôture d'un **jour passé** garde son 23:59:59 (fin de
  période légitime).
- Effets : `date_fin` reflète l'instant réel de clôture (table, dialog,
  ticket ESC/POS) ; les mouvements manuels de clôture sont datés de
  l'instant réel ; les clôtures passées en base restent à 23:59 (l'heure
  réelle d'origine n'est pas récupérable rétroactivement).
- Fichier : `backend/api/views/ventes/caisse_mixins/cloture_mixin.py`.

## 2026-11-18 — Encaissement : mot de passe validateur saisi en ligne

- Avant : « Valider la vente » sur la modale Encaissement ouvrait une
  **seconde modale** sudo (mot de passe → confirmer) quand le poste est une
  caisse active ou en mode caisse centralisée — deux modales, deux Enter.
- La modale Encaissement affiche désormais le champ « Mot de passe » en
  ligne (icône cadenas, hint contextuel vendeur/caisse centrale) quand le
  sudo sera exigé : **une seule modale, un seul Enter** — focus direct sur
  le champ, `verify_password` appelé avant `handleCompleteSale(creds)`,
  erreur inline + re-focus en cas de mot de passe invalide, verrou
  anti-double-soumission pendant la vérification.
- Condition partagée `paymentSudoRequired`/`paymentSudoPermission`/
  `paymentSudoHint` dans `useFacturationState` — la modale sudo séparée
  reste le repli pour les autres chemins (montant nul, raccourcis…).
- Bonus : clé `common:sudo.invalid_password` ajoutée (fr/en) — elle était
  référencée par `SudoValidationModal` mais absente des locales.
- Fichiers : `facturation/PaymentModal.tsx`,
  `facturation/FacturationModals.tsx`, `hooks/useFacturationState.ts`,
  locales fr/en `common.json`.

## 2026-11-18 — Vente suspendue : re-vérification des lots à la reprise

- Suspendre une vente conserve `lotId`/`lotAllocations` (localStorage) mais
  ne réserve pas le stock : si le lot choisi a été vendu entre-temps,
  l'encaissement échouait en 400 « Stock insuffisant dans le lot » sans
  indication préalable.
- À la restauration (`_flagStaleLots`), chaque ligne avec lot explicite est
  re-contrôlée via `GET stock-lots/?produit=` (lots non vides uniquement) :
  lot absent ou `quantity_remaining` insuffisant → flag `lotStale` sur la
  ligne, bouton lot passé en **rouge** (table + sidebar), tooltip
  « ⚠ Lot indisponible ou insuffisant — cliquez pour choisir un autre lot »
  + toast d'avertissement. Multi-lots : flag si **une** allocation dépasse
  le reliquat de son lot.
- Robuste : un produit dont le fetch échoue n'est jamais flagué ; les lignes
  dont le lot redevient suffisant sont dé-flaguées (le flag persiste en
  localStorage si la vente est re-suspendue) ; une nouvelle sélection via le
  sélecteur de lot efface le flag.
- Fichiers : `hooks/useFacturationActions.ts`, `hooks/useLotDisplay.ts`,
  `types/finance.ts` (`LigneFacture.lotStale`),
  `facturation/TableCartRow.tsx`, `facturation/SidebarCartRow.tsx`,
  locales fr/en (`pending_lots_stale`, `cart_extra.lot_stale`).

## 2026-11-18 — Dashboard : toutes les cards harmonisées façon Créances

- Convention appliquée partout : cards **stats** = fond pastel +
  bordure teintée `{tone}-50/{tone}-200` + tuile icône blanche ;
  cards **contenu** (charts, tableaux, listes) = blanches
  `border-slate-200` + en-tête avec tuile icône `bg-{tone}-100`.
- **PerformanceOverview** : les 5 KPI (CA, marge, créances, dettes,
  valeur stock) en emerald/indigo/amber/rose/blue ; montants uniformisés
  « F FCFA » (`formatCurrency` + `common:currency`) — la card
  « Créances client » n'affichait avant que « F ».
- **StockIntelligence** : 6 panneaux teintés sémantiquement (périssables
  → red, stock dormant → indigo, surstock → orange, promis → emerald,
  réappro → cyan, alertes stock → amber), tuiles d'icônes alignées.
- **DashboardVendeur** : 4 KPI en pastel (CA sem. → emerald, CA mois →
  blue, panier → indigo, classement → amber) ; card objectif non atteint
  → indigo-50 (était blanche), ≥100 % reste emerald.
- **FinancialSummary** : dernières classes DaisyUI éliminées
  (`bg-base-100`, `text-warning`, `bg-error/10`…) → Tailwind standard ;
  cards UG (purple) et échéances (amber) harmonisées.
- Fichiers : `dashboard/PerformanceOverview.tsx`,
  `dashboard/StockIntelligence.tsx`, `dashboard/DashboardVendeur.tsx`,
  `dashboard/FinancialSummary.tsx`.

## 2026-11-18 — Ouverture de session : premier poste/caisse disponible pré-sélectionné

- Les modales « Ouvrir un point de vente » et « Ouvrir une session de
  caisse » ne pré-sélectionnaient un poste que si l'utilisateur avait déjà
  une session active ou s'il n'y avait qu'un seul choix disponible — avec
  plusieurs postes libres, il fallait cliquer ou naviguer aux flèches
  avant que **Entrée** ne valide.
- Le **premier poste disponible** (ordre d'affichage) est désormais
  pré-sélectionné : la carte est focusée et **Entrée** ouvre la session
  immédiatement. Le poste actif de l'utilisateur garde la priorité
  (réactivation), et `autoOpen` (un seul poste → ouverture directe) est
  inchangé.
- `OpenCashSessionModal` reçoit au passage la navigation clavier qui
  manquait : flèches entre les caisses disponibles, **Entrée** ouvre la
  session (aussi depuis le champ fond de caisse, où les flèches restent
  intactes) et sur une carte focusée.
- Fichiers : `components/caisse/OpenPointDeVenteModal.tsx`,
  `components/caisse/OpenCashSessionModal.tsx`.

## 2026-11-18 — Caisse : suppression du toast redondant à l'encaissement

- La validation d'un encaissement (`CaisseCentralisee`) affichait **3 toasts** :
  « Ticket envoyé à l'imprimante », « Paiement enregistré » et
  « Facture modifiée avec succès » — ce dernier à la fois redondant et
  trompeur (un encaissement n'est pas une modification de facture).
- Le param `onSuccess` de `useCaissePayment` (un seul appelant, il ne
  servait qu'à ce toast) est supprimé. Restent 2 toasts distincts :
  paiement enregistré + confirmation d'impression.
- Fichiers : `hooks/useCaissePayment.ts`, `components/CaisseCentralisee.tsx`.

## 2026-11-18 — Refacto : helpers `produit: number | ProduitModel` + conversion date→MM/YY

- L'union `produit: number | ProduitModel` était dépliée à la main
  (`typeof p.produit === 'object' ? p.produit.id : p.produit`) dans ~48
  endroits et ~20 fichiers. Tous utilisent désormais les helpers
  canoniques de `types/inventory.ts` : `isProduitObject`, `getProduitId`,
  `getProduitName` et le nouveau `getProduitObject` (objet ou null).
- Fichiers touchés : module Commandes (`useCommandeProductLines`,
  `useCommandeCsv`, `useCommandeNavigation`, `useCommandeHandlers`,
  `useCommandeActions`, `useCommandes`, `Commandes.tsx`,
  `CommandeDetails`, `CommandeForm`, `CommandeProductTable`,
  `CommandeProductExpandedRow`, `DuplicateLotModal`,
  `TransferCommandeModal`, `productTableUtils`, `SimplePrintLabelsModal`)
  et hors module (`useAvoirsData`, `AvoirsForm`, `ClientCreditsPage`,
  `FacturesTable`, `OrdonnanceModal`, `TicketTemplate`, `ticketEscpos`,
  `printHelpers`, `useDevisLoader`, `useFacturationState`).
- 3 convertisseurs date→MM/YY divergents (`useCommandeNavigation`,
  `CommandeDetails`, `SimplePrintLabelsModal`) remplacés par
  `dateToMMYY` dans `utils/expiry.ts` : accepte `MM/YY`, ISO
  (`YYYY-MM-DD`, sans décalage fuseau) et formats Date-parsables.
- Comportement inchangé. `tsc --noEmit`, ESLint et Vitest (7 fichiers,
  42 tests) OK.

## 2026-11-18 — Refacto : construction de TicketCaisse mutualisée

- Nouvel utilitaire `utils/ticketCaisse.ts` (`buildTicketCaisse`) qui
  centralise la fabrication de l'objet ticket : nom client (override →
  client_name → noms supplémentaires → repli), mode de paiement (`Mixte`
  si multi-paiements, validation contre `PAYMENT_MODES`), conversion
  `mode_paiement` → `mode` des `paiements_details`, replis
  `montant_verse`/`rendu`, `user_details`, `is_duplicate`.
- Remplace les 4 constructions manuelles divergentes : encaissement
  caisse (`useCaissePayment`), vente directe et complétion de facture
  existante (`useSaleCompletion`), réimpression (`useInvoiceActions`) —
  chaque variante est couverte par des options explicites.
- Sémantique inchangée sauf un détail : `montant_verse`/`rendu` de la
  réimpression sont désormais normalisés numériquement comme ailleurs.
- Test : `utils/__tests__/ticketCaisse.test.ts` (7 cas). TypeScript,
  ESLint et `Facturation.test.tsx` OK.

## 2026-11-18 — Commandes : interception des péremptions antérieures au mois en cours

- À la saisie d'une ligne de commande, une date de péremption `MM/YY`
  antérieure au mois en cours déclenche le toast « Produit déjà périmé »
  et le champ reste marqué en rouge (même pattern que le format invalide).
  Le mois en cours reste accepté.
- Le remplissage par scan DataMatrix est couvert : un lot périmé est
  quand même renseigné mais la barre de scan affiche l'avertissement
  « Produit déjà périmé » au lieu du succès.
- Fichiers : `utils/parseDataMatrix.ts` (helper `isExpiryMMYYExpired`),
  `Commandes/CommandeProductRow.tsx`, `hooks/useDataMatrixScanner.ts`
  (flag `expired` sur `ScanResult`), `Commandes/DataMatrixScanBar.tsx`,
  locales `orders.json` fr/en (`product_table.expired_product`),
  test `utils/__tests__/parseDataMatrix.test.ts`.

## 2026-11-17 — Ticket clients professionnels : identification de l'ayant droit

- Ajout du nom de l'ayant droit et de son matricule sous le client sur les
  tickets professionnels, uniquement lorsque ces informations sont renseignées.
- Aperçu/impression HTML et impression thermique ESC/POS alignés ; données
  existantes `facture.ayant_droit_details`, sans changement backend ni migration.
- Fichiers : `TicketTemplate.tsx`, `utils/escpos/ticketEscpos.ts`, locales
  `printing.json` fr/en. Vérification : TypeScript et ESLint ciblé sans erreur.

## 2026-11-17 — Traceur de lots (page /app/lots)

- Nouvelle page **Stock → Traceur de lots** : page vierge avec un seul
  champ de recherche — taper un n° de lot (ou produit/fournisseur) affiche
  les lots correspondants (produit, n° lot, fournisseur, date/qté d'entrée,
  qté restante, expiration, valeur ; lots épuisés inclus).
- Clic sur un lot → dialog **timeline des mouvements** : nouvel endpoint
  `GET /api/stock-lots/{id}/mouvements/` qui agrège entrée (réception),
  ventes (`FactureProduitAllocation`), ajustements (`StockAdjustment`),
  retours fournisseurs (`LigneAvoir`), retours clients (`LigneAvoirClient`)
  et résolutions de dettes (`StockObligationResolution`), avec solde du
  lot recalculé en cascade.
- Backend : `SearchFilter` + `search_fields` sur `StockLotViewSet` ;
  clé de permission `inventaire_lots` ajoutée à `menu_hierarchy.py`.
- Frontend : `components/stock/TraceurLots.tsx`, route `/app/lots`,
  entrée sidebar `navConfig.tsx` + `appPages.ts`, i18n fr/en
  (`sidebar.json`, `stock.json` → section `lot_tracer`).

## 2026-11-17 — Créances : relevés transmis pour règlement (onglets Facturation/Règlements)

- La page **Créances** est scindée en deux onglets : **Facturation**
  (contenu existant : filtres, stats, créances en cours triées par client)
  et **Règlements** (nouveau suivi des relevés transmis pour règlement).
- `RelevePaiement` étendu : `date_debut`, `date_fin`, `montant_du`,
  `statut` (`EMIS`/`PARTIEL`/`SOLDE`), M2M `factures`. Migration `0299`.
- `POST /creances/transmettre_releves/` : crée un relevé `EMIS` par client
  sélectionné (référence `REL-<client>-<AAAAMMJJ>`, montant dû et factures
  figés à l'émission). Générer l'Excel seul **ne transmet rien** — la
  transmission est une action explicite (bouton « Générer + transmettre »
  de `RelevesExcelModal`).
- `GET /creances/releves_emis/` : liste des relevés (émis + anciens
  regroupements de paiement affichés soldés), payé/reste **recalculés**
  depuis les factures réelles — le solde bouge si des factures sont
  réglées hors relevé.
- `bulk_paiement` accepte `releve_id` : les paiements `recouvrement` se
  rattachent au relevé existant (au lieu d'en créer un nouveau) et son
  statut est mis à jour. **Fix** : `values_list('client').distinct()` sur
  un queryset trié par `date` renvoyait plusieurs « clients » pour un
  même client (Postgres inclut `date` dans le DISTINCT) → 400 systématique
  en multi-factures. Un `releve_id` pointant un regroupement historique
  (montant_du null) est rejeté en 400 — y rattacher un règlement
  écraserait son `total_amount`. Un `releve_id` émis exige que toutes
  les `facture_ids` appartiennent au relevé (sinon 400) — des factures
  étrangères gonfleraient `total_amount` hors du périmètre du statut.
- Onglet Règlements (`creances/reglements/RelevesReglement.tsx`) : table
  référence/client/date/nb factures/dû/payé/reste/statut, filtres par
  statut, badge « hérité » pour les anciens regroupements, actions
  « Régler » (total ou partiel via `BulkPaiementModal` + sudo
  `can_cash_out`) et « Réimprimer » (export Excel du client/période).
- Relevé PDF client (`releve` endpoint + `relevePdfDraft`) : colonne
  « Société » ajoutée — même présentation que le relevé Excel.
- Relevés Excel : encadrés pré-dessinés façon facture — bordures moyennes
  sur le bloc relevé (haut droit), le bloc client, le tableau des
  factures, la zone « montant en lettres » et le contour extérieur de la
  feuille. **Fix** : l'en-tête du tableau n'avait pas la colonne
  « Société » alors que les lignes si → décalage des colonnes corrigé.
- Fichiers : `models/billing.py`, `views/ventes/creances.py`,
  `creanceService.ts`, `Creances.tsx`, `RelevesExcelModal.tsx`,
  `relevePdfDraft.ts`, locales `creances`/`printing` fr/en.
- Tests : `test_creances.py` **39/39 verts** (transmission, listing,
  règlement total/partiel, statuts, anciens regroupements, multi-factures
  même client, rejets client incohérent/entrée invalide/facture hors
  relevé) ; tsc + ESLint propres.
- **Suivi des créances amélioré** :
  - Facture : champs `delai_paiement_jours` (délai client) et
    `releve_transmis` (référence du relevé émis ouvert) exposés par
    `CreanceSerializer` (prefetch `open_releves` dans `get_queryset`) →
    badge indigo « Transmis REL-… » sur les factures couvertes et badge
    « En retard » par facture même sans délai pré-chargé.
  - `releves_emis` **persiste** le statut recalculé (`bulk_update`) : le
    statut stocké sert au badge « Transmis » et se resynchronise même
    après un encaissement hors relevé. Réponse enrichie :
    `delai_paiement_jours` + `jours_retard` (émission + délai dépassé).
  - Onglet Règlements : badge rouge « Retard N j » + filtre « En retard »,
    bouton « Relancer » (réutilise `RelanceModal`), montant du règlement
    pré-rempli avec le reste à payer.
- **Règlement des relevés = back-office, hors tiroir** : les paiements
  rattachés à un relevé (releve_id / regroupement) sont exclus du
  `total_theorique` du rapport de session caisse — virement, chèque ou
  retenue n'apparaissent plus comme de l'argent attendu dans le tiroir.
  Nouveau champ `total_recouvrement_bo` dans la réponse. Les recouvrements
  comptoir (facture seule, sans relevé) restent comptés. La clôture les
  excluait déjà.
- **Mode « Retenue sur salaire »** : nouveau `mode_paiement` `retenue`
  (`Caisse.MODES_PAIEMENT`), proposé dans la modale de règlement groupé,
  libellé impression (`getModeLabel`), i18n fr/en. La modale relevé
  pré-sélectionne désormais « Virement » (back-office par défaut).
- **Transmission des relevés clarifiée** : un seul bouton « Générer +
  envoyer en règlement » dans `RelevesExcelModal` (l'export transmet
  toujours — plus de bouton Excel-seul), texte d'explication visible sous
  le bouton, ligne d'aide en haut de l'onglet Règlements. Clés i18n
  `generate`/`success` orphelines retirées (fr/en).
- **Facturation masque les factures transmises** : param API
  `exclude_transmis` (liste `GET /creances/`, `synthese_clients`, `aging`)
  excluant les factures couvertes par un relevé EMIS/PARTIEL — utilisé par
  tout l'onglet Facturation (liste, synthèse débiteurs, stats, export
  Excel). Leur suivi se fait dans l'onglet Règlements.
- **Anti-doublon de relevés** : `transmettre_releves` ignore les factures
  déjà couvertes par un relevé ouvert — une retransmission à l'identique
  ne crée plus de relevé ; une nouvelle facture donne un relevé ne
  couvrant qu'elle. Test `test_transmettre_dedouble_reference` adapté.
- **Onglet Règlements harmonisé avec Facturation** : barre de filtres
  dans une carte blanche (même habillage que `CreancesFilters`), chips
  arrondies `rounded-xl`, et rangée de 4 cartes stats façon
  `CreancesQuickStats` (relevés émis, à encaisser, réglé, en retard).
  Clés `reglements.stats.*` fr/en. Typographie des cellules alignée sur
  `CreancesTable` : `text-sm` gras (montants non-mono), pill ardoise pour
  le nb de factures, pill ambre pour le reste à payer.
- **Créances — bascule « En attente / Historique » supprimée** : l'onglet
  Facturation n'affiche plus que les créances en cours (retrait de
  `showHistory` dans `useCreancesData`, `CreancesFilters`, `CreancesTable`,
  `Creances.tsx`, `creanceService`/`useCreanceActions`, clé i18n
  `history_toggle`). Le param `history` de `GET /creances/` reste dispo côté
  API si besoin.
- **Fix impression ticket** (`services/qzPrinter.ts`) : après une première
  connexion QZ Tray réussie, `connectionPromise` restait résolue à vie —
  si la socket mourait ensuite (redémarrage QZ, veille), plus aucune
  reconnexion n'était tentée et `qz.print()` sur socket morte pouvait
  pendre indéfiniment → ticket jamais imprimé, sans fallback. Correctifs :
  promesse remise à `null` après succès, callbacks close/error logués,
  timeouts 15 s (connexion) / 10 s (print) — au-delà, rejet → le fallback
  aperçu/impression navigateur se déclenche toujours.

## 2026-11-16 — UX : sélecteur de caisse de destination (vente centralisée)

- `PaymentModal` (facturation) : le choix « Envoyer vers (poste de caisse) »
  devient des **cartes radio** lisibles — indicateur à cocher, badge
  « Sélectionnée », nom de caisse + caissier, texte d'aide
  « Choisissez la caisse qui encaissera cette vente »
  (`send_to_cash_register_hint`, `selected_badge` fr/en). L'état sélectionné
  était auparavant peu lisible (simple remplissage de bouton).
- **Fix sélection invisible** : `selectedPosteVenteId` était branché sur
  `myActivePoste` (poste du vendeur, jamais modifié au clic) — en mode
  centralisé aucune carte n'apparaissait cochée. La sélection reflète
  désormais `selectedPosteCaisseId` avec le même fallback que
  `handleCompleteSale` (1er poste avec caisse) : la carte cochée = la
  caisse réellement utilisée.
- Fichier : `components/facturation/PaymentModal.tsx`.

## 2026-11-16 — Encaissement tiers payant : montant réclamé = part patient

- **Bug** : `reste_a_payer` (serializer facture) = `total_ttc − encaissé`,
  il **inclut la part assurance `en_compte`**. Sur les factures à tiers
  payant (pro 80 %…), `useCaissePayment.montantAEncaisser` visait le total
  entier alors que la modale n'encaisse que `part_client` →
  `montant_rendu` négatif → rejet `caisse/bulk_create`
  (« montants du ticket positifs et finis ») à **chaque** vente pro.
- `montantAEncaisser` = `ceil(reste_total − part_assurance)` = part
  patient restante. `montant_rendu` tient compte du coupon
  (`verse + coupon − aEncaisser`, planché à 0) **cappé au dû**
  (`min(coupon, aEncaisser)`, comme `buildPaymentPayloads`) — sinon un
  coupon > reste dû gonflait le rendu espèces (surplus coupon rendu en
  cash).
- Fichier : `hooks/useCaissePayment.ts`.

## 2026-11-16 — Encaissement : arrondi par excès des montants dus

- **Bug** : `PaymentModal` calculait le montant dû avec `Math.round` —
  quand le total a des décimales (majoration client pro, ex. 12 340,4 F →
  12 340 F affiché), le caissier encaissait moins que le reste à payer
  exact → `montant_rendu` négatif → rejet `caisse/bulk_create`
  (« montants du ticket positifs et finis »).
- `PaymentModal.montantDu`, `useCaissePayment.montantAEncaisser` et la
  pré-saisie `ouvrirModalPaiement` (`useFacturationActions`) passent en
  `Math.ceil` : le montant réclamé n'est jamais inférieur au dû exact ;
  le backend cappe au reste à payer exact (`_cap_montant`) → encaissement
  complet, rendu cohérent avec l'affichage.
- Fichiers : `components/caisse/PaymentModal.tsx`,
  `hooks/useCaissePayment.ts`, `hooks/useFacturationActions.ts`.

## 2026-11-16 — Annulation de réception partielle (par ligne)

- `POST /commandes/{id}/annuler_reception/` accepte désormais un payload
  optionnel (sans paramètre = annulation totale inchangée) :
  - `item_ids: [...]` : annule toute la réception des lignes cochées
    (`quantity_received=0`, `unites_gratuites=0`, lots supprimés) — la
    commande **reste clôturée** tant qu'une ligne garde du stock reçu ;
    tout annuler repasse en `PREP`.
  - `updates: [{id, quantity_received}]` : ramène la réception d'une ligne
    à cette quantité — le delta est retiré des lots (du plus récent au plus
    ancien, jamais supprimés). Augmenter la quantité est refusé ; retirer
    plus que le stock restant est refusé.
  - `delete_item_ids: [...]` : annule la réception puis supprime la ligne.
- Garde-fous : vente déjà allouée sur un lot sélectionné → 400 avec les
  noms des produits ; commande avec **paiement automatique** (achat au
  comptant / mise en place) → annulation partielle refusée (le paiement
  global n'est pas ventilable ; l'annulation totale reste possible et le
  supprime) ; lignes étrangères à la commande, chevauchement
  annuler+modifier → 400.
- Réouverture des dettes promis **scopée** aux lignes annulées
  (`_reopen_obligation_allocations`, `_reopen_orphan_resolutions` avec
  filtre `item_ids`) — les résolutions des autres lignes restent valides.
- Frontend `CommandeDetails` : les cases à cocher existantes pilotent
  l'annulation partielle (bouton « Annuler réception (n) ») ; menu « ⋮ »
  par ligne clôturée → *Corriger la quantité reçue* (input inline) et
  *Annuler et supprimer la ligne* ; même sudo `can_close_commande` et
  confirmations. La colonne Qté affiche `reçu /commandé` quand ils diffèrent.
- Fichiers : `views/commandes/cloture_mixin.py`,
  `commandeService.ts`, `useCommandeActions.ts`, `useCommandeHandlers.ts`,
  `useCommandesState.tsx`, `CommandeDetails.tsx`, locales `orders` fr/en.
- Tests : `test_annulation_partielle_reception.py` — 13/13 verts
  (sélection partielle, ligne intacte, blocage vente, update delta,
  suppression, paiement auto, compat totale) ; ESLint + tsc propres.

## 2026-11-16 — Sudo : annulation de réception commande + purge corbeille

- `POST /commandes/{id}/annuler_reception/` exige désormais
  `can_close_commande` via `validate_sudo_mode` — symétrique à `cloturer`
  (l'action supprime des lots, retire du stock, rouvre des dettes promis).
  Le frontend envoyait déjà les identifiants sudo : aucun changement UI.
- `POST /corbeille/purge/` et `/empty/` : validation sudo **+ superuser
  obligatoire** sur le validateur (même garde-fou que `reset_all_stock`) —
  suppression définitive irréversible.
- Frontend `Corbeille.tsx` : modale `SudoValidationModal` (sans permission →
  superusers seuls éligibles) après la confirmation, envoi
  `validated_by_id`/`sudo_password`. Clés i18n `corbeille.json` fr/en.
- **Fix opportuniste** : `produit_actions/stock.py` `adjust_stock` plantait
  en `NameError: today` lors de la création d'un lot `ADJ-…` (bug
  pré-existant, 500 en prod possible) → `timezone.now()`.
- Tests : `test_stock_movements_comprehensive` + `test_sensitive_permissions`
  37/37 verts ; ESLint propre sur `Corbeille.tsx`.



## 2026-11-16 — Relevés créanciers Excel : mise en page façon facture

- Chaque feuille du classeur `releves_excel` ressemble désormais à un document
  commercial : en-tête pharmacie à gauche, bloc relevé à droite
  (**RELEVÉ DE COMPTE** + **numéro de relevé** `REL-<client>-<AAAAMMJJ>`,
  date d'édition, période).
- **Bloc client encadré** « CLIENT » : nom en gras, adresse, téléphone,
  email, NIU et RC (tous les champs renseignés de la fiche).
- **Montant en lettres** sous le total : « Arrêté le présent relevé à la
  somme de : … Francs CFA » via `number_to_french` (reste à payer, comme
  `total_lettres` des factures).
- **Colonne « Société »** dans le relevé par client (et l'export créances
  multi-clients) : `ayant_droit.societe`, insérée après « Bénéficiaire ».
- Nouvelles clés `utils_doclang` fr/en (`cre_releve_num`, `cre_lbl_period`,
  `cre_period_*_v`, `cre_client_lbl`, `cre_amount_words`, `cre_col_societe`).
- Fichiers : `views/ventes/creances.py`, `utils_doclang.py`.
  Tests `test_creances.py` : 29/29 verts.

## 2026-11-14 — Relevés créanciers Excel multi-clients (une feuille par client)

- Nouvelle modale « Relevés Excel » dans la page Créances : choix de la
  période (mêmes presets que le relevé PDF : mois courant/précédent, tranches,
  libre) → chargement des créanciers de la période avec cases à cocher
  (tous cochés par défaut, tout sélectionner/désélectionner) → génération
  d'un classeur `.xlsx` avec **une feuille par client**.
- Backend : `GET creances/releves_excel/?date_debut=&date_fin=&client_ids=1,2,3`
  génère le classeur : en-tête pharmacie, infos client, lignes
  (date, n° facture, ayant droit, TTC, payé, reste) + total. Noms d'onglets
  nettoyés (≤31 car., caractères Excel interdits), audit `EXPORT`, nom de
  fichier `releves_creanciers_*.xlsx`. `client_ids` invalide/vide → 400.
- Frontend : bouton dans `CreancesFilters`, modale
  `RelevesExcelModal.tsx` (shadcn, gooeyToast, traductions fr/en dans
  `creances.json`) ; liste des créanciers via `getSynthese()`
  (`creances/synthese_clients/`), export via `exportRelevesExcel()` (blob).
- L'export Excel existant (une seule feuille mélangée) et le relevé PDF
  individuel sont inchangés.
- Tests `test_creances.py` : +4 (feuille par client, client sans créance
  ignoré, filtre période, paramètres invalides) — 29/29 verts. ESLint
  propre ; erreurs `tsc` signalées dans les fichiers créances sont
  pré-existantes (hors zones modifiées).


## 2026-11-14 — Rapport mensuel : canal WhatsApp implémenté

- La case « Envoyer via WhatsApp » (`report_send_whatsapp`) et le numéro
  titulaire existaient dans les paramètres mais `send_monthly_report` ne
  faisait rien avec. Le rapport part désormais via `WhatsAppService` vers
  `pharmacist_whatsapp_number` quand WhatsApp est activé.
- Message : le contenu Telegram (HTML) est converti en markup WhatsApp
  (`<b>`→`*`, `<i>`→`_`, `<code>`→`` ` ``) via `format_whatsapp_message()` —
  mêmes sections, émojis conservés (natifs WhatsApp).
- Le message Telegram/WhatsApp gagne la section **PÉRIMÉS EN STOCK** (lots +
  valeur PA) qui n'existait que dans l'email.
- Nouveau type `WhatsAppLog.Type.RAPPORT` (migration `0298`, choices-only)
  pour l'anti-doublon mensuel, identique à celui de Telegram ; un échec
  WhatsApp laisse `last_monthly_report_sent` vide → retry le lendemain.
- Si la case est cochée mais l'API désactivée ou le numéro absent, la
  commande l'indique sans bloquer les autres canaux.
- Tests `test_monthly_report.py` : +4 (envoi, échec non marqué, anti-doublon,
  flag sans config) — 10/10 verts.


## 2026-11-14 — Option : convention de péremption des lots (1er vs dernier jour du mois)

- **Nouveau réglage** `PharmacySettings.expiry_cutoff` (`LAST_DAY` par défaut,
  `FIRST_DAY` en alternative) — migration `0297`. La saisie reste toujours
  MM/AA (stockée au dernier jour du mois, inchangé).
  - `LAST_DAY` : le lot est vendable jusqu'à la fin de son mois d'expiration
    (comportement historique, aucun changement pour les clients existants).
  - `FIRST_DAY` : le lot est considéré périmé dès le 1er jour de son mois
    d'expiration — certains titulaires excluent un produit « 11/26 » dès le 01/11.
- **Source unique** : nouveau helper `api/utils/expiry.py`
  (`expired_before()` / `is_expired()`). Un lot est périmé ⇔
  `date_expiration < expired_before()` ; miroir frontend
  `src/utils/expiry.ts` (`isLotExpired`, `expiredBeforeDate`) alimenté par
  `expiry_cutoff` du contexte paramètres.
- **Appliqué partout** (demande explicite) : allocation FEFO de vente
  (`sale_validator`, `lot_allocation_service`), lot cible d'ajustement rayon
  (`produit_actions/stock`), transformations de stock, alertes péremption et
  stats périmés (`stock_lots`), récap matinal dashboard, fenêtres « expire
  bientôt » (challenges, `check_expiring_products`, export Excel mensuel),
  rapport mensuel email (section périmés), réintégration avoirs clients.
- **Frontend** : badge/calcul « périmé » alignés sur le réglage dans
  `ProductTabsContent` (onglet lots), `ClientCreditForm`, `Perimes`
  (filtre « périmés seulement » + badges), `useExpiringLots` (dashboard).
- **UI** : Paramètres → Stocks → section Alertes, liste déroulante
  « Péremption des lots (MM/AA) » (fr/en traduits).
- Tests `test_expiry_cutoff.py` (7 verts) : helper, FEFO dans les deux modes,
  stats périmés ; `test_expired_lot_handling` + `test_monthly_report`
  (16 verts) sans régression.


## 2026-11-14 — Fix : le rapport mensuel par email n'était jamais envoyé

- **Cause** : `send_monthly_report` contenait un `# TODO: Implémenter l'envoi
  d'email` et n'était appelée par **aucune** tâche planifiée — le scheduler
  n'appelait que `send_monthly_telegram_report`, en dur le 1er avant 6h, en
  ignorant `monthly_report_day` et les destinataires email.
- `send_monthly_report` envoie désormais l'email (`report_recipients_email`,
  séparateurs `, ; retour ligne`), message texte brut (balises HTML du format
  Telegram retirées) via `send_mail` / `DEFAULT_FROM_EMAIL`.
- Anti-doublon Telegram : si un `TelegramLog` RAPPORT/SENT existe déjà pour le
  mois, pas de second envoi. Nouveau champ persistant
  `PharmacySettings.last_monthly_report_sent` (migration `0296`) : marque le
  mois envoyé uniquement si tous les canaux configurés ont réussi, sinon le
  scheduler retente le lendemain (rattrapage serveur éteint / SMTP en panne).
- `scheduler.py` : le déclencheur « 1er du mois, Telegram » est remplacé par
  un appel quotidien à `send_monthly_report` dès `jour >= monthly_report_day`
  (commande `send_monthly_telegram_report` conservée, non planifiée).
- Config email requise en prod : `EMAIL_HOST_USER`/`EMAIL_HOST_PASSWORD`
  (Gmail = mot de passe d'application), sinon échec journalisé et retry.
- Email en **texte brut sans emoji ni balise** : `format_email_message()`
  dédié (colonnes alignées), le message HTML/emoji de Telegram n'est pas
  recyclé pour le mail.
- Contenu email : **Top 5 produits retiré** ; nouvelle section **PÉRIMÉS EN
  STOCK** (lots expirés portant encore du stock, valeur au PA — sous la case
  `report_include_expiration`, qui existait mais n'était pas utilisée) ;
  **score santé réel** réutilisé depuis `StatistiquesViewSet.stock_health`
  via `APIRequestFactory` au lieu du pseudo-score « % non en rupture ».
- Fichiers : `management/commands/send_monthly_report.py`, `scheduler.py`,
  `models/settings.py`, migration `0296`. Tests `test_monthly_report.py`
  (6 verts, backend locmem). Smoke commands : +4 commandes classées
  (`check_stock_boundaries`, `import_mq_data`, `match_mq_by_name`,
  `resolve_mq_stubs`) ; baseline stock régénérée (écritures justifiées
  produits sans lots dans `produit_import.py`).


## 2026-11-14 — Options : masquer PV TTC et marge dans la synthèse des commandes

- Début du chantier « paramétrage par pharmacie » (options ajoutées une par une).
- Nouveau paramètre `PharmacySettings.show_order_sale_margin` (défaut `True` =
  comportement inchangé) : décoché, masque les cases **Prix V TTC** et **Marge**
  de la barre de synthèse en saisie de commande et dans le détail commande.
  La case **Coeff** reste toujours visible (contrôle de cohérence des PV).
- Réglage : Paramètres → onglet Stocks → section Commandes.
- Fichiers : `models/settings.py`, migration `0295_pharmacysettings_show_order_sale_margin`
  (AddField sur table singleton, sans risque), `CommandeForm.tsx`,
  `CommandeDetails.tsx`, `StocksTab.tsx`, `PharmacySettingsContext.tsx`,
  locales `pharmacy_settings` fr/en. ESLint propre ; Vitest commandes 9/9.

## 2026-11-14 — Déploiement : dry-run des migrations + check migrations oubliées en CI

- `deploy.ps1` (cibles `*-full`) affiche désormais `migrate --plan` **avant**
  d'appliquer, et **bloque** toute migration contenant `RemoveField`,
  `RenameField` ou `DeleteModel` — ces opérations "contract" cassent le code
  encore en cours pendant `migrate` ; elles doivent partir dans une release
  dédiée (expand/contract). Bypass explicite via nouveau paramètre `-Force`.
  `AlterField`/`RenameModel`/`RemoveConstraint`/`RemoveIndex` = warning seul.
- CI `backend-lint` : `makemigrations --check --noinput` échoue si les modèles
  ont dérivé des migrations versionnées (migration oubliée → découverte avant
  prod, plus jamais de `makemigrations` sur la cible).
- Fichiers : `deploy.ps1`, `.github/workflows/ci.yml`.

## 2026-11-14 — CI : check_stock_boundaries (compteurs de stock = services only)

- Nouvelle commande `manage.py check_stock_boundaries` : scanne `api/` et
  échoue (exit 1) si un fichier **hors `services/`, `models/`, `tests/` et
  `migrations/`** écrit directement `Produit.stock`, `Produit.stock_reserve`
  ou `StockLot.quantity_*` (assignation, `update()`, `bulk_update()` — ce
  dernier bypass le signal de recalcul). Commandes one-shot `generate_*`,
  `fix_*`, `debug_*`, `check_*` tolérées (rôle = réparer des données).
- Les 81 écritures existantes auditées sont consignées dans
  `api/checks/stock_writes_baseline.txt` — le check ne bloque que les
  **nouvelles** violations ; `--write-baseline` régénère après revue.
  Avertit aussi quand une entrée de baseline devient obsolète (code corrigé).
- Branché dans `.github/workflows/ci.yml` (job `backend-lint`) — une PR qui
  écrit un compteur hors services échoue en CI.
- Objectif : empêcher la réapparition du « stock fantôme » corrigé sur les
  imports (voir entrée ci-dessous).

## 2026-11-14 — Fix : imports produits et recalculate_stocks créaient du stock incohérent

- **Trou #1 — « stock fantôme » à l'import** : les trois chemins d'import
  (`maintenance/import_produits` → commande `import_excel_csv`,
  `ProductImportView`, `ProduitImportViewSet`) écrivaient `Produit.stock`
  directement **sans créer de StockLot**. Pour un produit géré par lots
  (défaut), la quantité était vendable à l'écran mais sans lot physique —
  puis **évaporée** au prochain `lot.save()` qui recalcule le compteur
  depuis les lots.
- Fix : nouveau `LotAllocationService.apply_imported_stock()` — pour un
  produit à lots, la valeur du fichier est appliquée aux lots (création
  d'un lot `IMP…` si delta positif, déduction FIFO sinon) ; le signal
  recalcule le compteur, déduction faite des promis en attente. Produits
  sans gestion de lots : comportement inchangé (compteur direct).
- **Trou #2 — `recalculate_stocks`** : la commande faisait `stock = Σlots`
  brut, ignorant les dettes promis (`stock_applied`) et `stock_reserve` →
  un promis en attente aurait re-rendu ses unités vendables. Elle appelle
  désormais `calculate_stock_from_lots()` (uniquement produits à lots).
- Fichiers : `services/lot_allocation_service.py`,
  `management/commands/import_excel_csv.py` + `recalculate_stocks.py`,
  `views/import_views.py`, `views/produit_import.py`. Tests
  `test_import_stock.py` (5 verts) + non-régression lots/avoirs : 31 verts.

## 2026-11-14 — Récap du matin + interrupteur global des popups bas-droite

- Nouveau `GET /api/dashboard/morning_recap/` : une seule requête pour trois
  alertes quotidiennes — **promis dormants** (>3 j, argent encaissé non
  délivré), **lots périmés encore en rayon** (quantité > 0, jamais retirés de
  l'étagère), **ruptures critiques** (produits actifs à rotation, stock ≤ 0).
- `MorningRecapPanel` : carte dans le conteneur bas-droite mutualisé, affichée
  **une fois par jour** (clé localStorage datée), réservée aux admins ; chaque
  ligne cliquable ouvre la page concernée (promis / périmés / analyse stock).
- **Désactivation des popups bas-droite** : préférence par poste
  `popup_alerts_enabled` (`utils/popupPrefs.ts`, `useSyncExternalStore` +
  événement custom) — interrupteur Bell/BellOff dans le menu utilisateur.
  Coupe tout le conteneur (récap, rappels traitement, objectifs) sans toucher
  aux toasts système. Activé par défaut.
- Fichiers : `views/dashboard/core.py`, `MorningRecapPanel.tsx`,
  `popupPrefs.ts`, `Layout.tsx`, `UserHeader.tsx`, locales `dashboard`/`common`
  fr/en. Tests `test_dashboard.MorningRecapTestCase` : 4 verts ; ESLint propre.

## 2026-11-14 — Avoirs : garde-fou promis sur la décharge de stock

- Un promis réserve des unités qui restent physiquement dans les lots (le
  vendable `Produit.stock` les exclut déjà). Une décharge d'avoir fournisseur
  supérieure au vendable prélevait silencieusement des unités promises → le
  client payé restait indélivrable jusqu'au réappro.
- Nouveau `GET /api/avoirs/{id}/promis_conflicts/` : par produit, quantité
  demandée vs vendable vs promis en attente vs unités promises qui seraient
  consommées (`min(promis, demandé − vendable)`).
- `decharger_stock` bloque désormais en **409** (`requires_confirmation` +
  détail des conflits) sauf `force_discharge: true` — tracé dans l'audit.
- Frontend : pré-contrôle avant la modale sudo ; en cas de conflit,
  avertissement ⚠️ injecté dans le message (produits + unités) et
  `force_discharge` envoyé — un seul mot de passe. i18n `stock:` fr/en.
- Fichiers : `views/commandes/avoirs.py`, `avoirService.ts`,
  `useAvoirsData.ts`, locales `stock.json` fr/en, tests
  `test_avoir_promis_conflicts.py` (5 tests : conflit, pas de conflit, blocage
  409, force OK, décharge normale OK — tous verts).

## 2026-11-13 — Fix : dashboard parfois tout blanc, F5 obligatoire

- Cause principale : l'erreur `module_timeout` de `lazyWithRetry` n'était pas
  reconnue comme erreur de chunk par les error boundaries → pas de reload auto ;
  et `RouteErrorBoundary`/`ErrorBoundary`/`BackendHealthCheck` utilisaient encore
  des classes DaisyUI mortes (`bg-base-200`, `text-base-content`…) → carte
  d'erreur invisible sur fond blanc = "page blanche".
- `lazyWithRetry` : timeout porté à 20 s et l'erreur de timeout est nommée
  `ChunkLoadError` → rechargement automatique de la page (jusqu'à 3×).
- Boundaries et écrans de démarrage migrés vers des classes Tailwind réelles
  (slate/emerald) — la carte d'erreur redevient visible au lieu d'un écran blanc.
- `DashboardShadcn` : réponse `dashboard/init/` résolue sans `stats` → état
  d'erreur avec bouton « Rafraîchir » au lieu d'un crash du sous-composant.
- Fichiers : `routes.tsx`, `RouteErrorBoundary.tsx`, `ErrorBoundary.tsx`,
  `App.tsx`, `DashboardShadcn.tsx`. ESLint ciblé propre (2 warnings préexistants).

## 2026-11-13 — Fix : nom client du promis perdu à l'enregistrement

- Le nom saisi dans la modale de résolution de stock n'arrivait jamais jusqu'au
  `Promis` : le `SaleFinalizer` créait le promis avec seulement
  `client_name_override`, et le `bulk_create` suivant (idempotent) retrouvait le
  promis existant sans le mettre à jour → ticket et liste affichaient
  « Client divers ». `promis_phone` perdait aussi le fallback `params.promisPhone`.
- Le payload de vente envoie désormais `promis_client_name` par ligne +
  fallback `promis_phone` ; `_handle_promis` et `SaleModifier` l'utilisent en
  priorité. `_get_or_create_for_facture` backfill `client_name`/`client_phone`/
  `client` sur le promis existant si vide (couvre retry/mobile). Ticket promis :
  `promisClientName` prioritaire.
- `Promis.client_display` / `client_phone_display` préfèrent désormais les champs
  saisis pour le promis (`client_name`/`client_phone`) avec repli sur la fiche
  client — le numéro saisi à la modale s'affiche même si un client enregistré
  est lié.
- Fichiers : `useSaleCompletion.ts`, `sale_finalizer.py`, `sale_modifier.py`,
  `views/commandes/promis.py`, `models/billing.py`. Tests `test_sale_finalizer` +
  `test_sale_modification_stock` : 32 OK, ESLint propre.

## 2026-11-13 — Messagerie : conversations individuelles paginées

- Nouvel onglet Conversations par défaut : collègues triés par dernier message,
  aperçu/date et compteur non lu ; fil chronologique en bulles, réponse intégrée
  et pièces jointes via le composeur existant. Un nouvel envoi individuel ouvre
  la conversation. Reçus/Envoyés/Archivés/Supervision et nettoyage restent présents.
- `InternalMessageViewSet` : actions `conversations` (20 collègues par page),
  `conversation` (30 messages, curseur `before` stable) et `conversation_read`
  (30 identifiants explicites maximum). Fil limité aux deux participants même
  pour le staff ; annonces collectives et archives personnelles exclues du fil.
- Aucun modèle ni migration : l'historique existant est regroupé directement.
  Rafraîchissement des messages récents à 3 secondes ; anciens chargés sur demande,
  dédupliqués et non repollés. Marquage lu suspendu quand l'onglet navigateur est caché.
- Fichiers : `views/communication.py`, `test_internal_messaging_security.py`,
  `ConversationsPanel.tsx`, `MessageComposer.tsx`, `MessagingCenter.tsx`,
  `MessagingNav.tsx`, `types.ts`, `communicationService.ts`, locales fr/en,
  tests frontend `conversations.test.tsx` et `messagingBulk.test.tsx`.
- Vérification : 38 tests backend et 10 tests frontend passants, ESLint ciblé propre,
  build Vite réussi. TypeScript global toujours bloqué par des erreurs dans le
  reste du projet ; aucune erreur signalée dans les fichiers de cette évolution.

## 2026-11-13 — Messagerie : sélection et nettoyage groupés

- Cases de sélection indépendantes de la lecture et sélection de la page courante.
  Archivage groupé des messages reçus pour tous ; suppression définitive pour
  les administrateurs avec confirmation précisant l'effet pour tous les participants.
- Réutilisation des endpoints et permissions existants, sans modification backend.
  Requêtes séquentielles, notification récapitulative et conservation des seuls
  échecs dans la sélection pour réessayer ; sélection liée aux filtres et à la page.
- Fichiers : `MessagingCenter.tsx`, `MessageList.tsx`, locales `messaging.json`
  fr/en, `hooks/__tests__/messagingBulk.test.tsx`.
- Vérification : 8 tests messagerie passants, ESLint ciblé propre, build Vite réussi
  (avertissement de taille de chunks uniquement).

## 2026-11-13 — Popup « objectif atteint » (CA jour/semaine/mois) pour les admins

- Nouveau `SalesGoalNotifications` : cartes trophée en bas à droite quand le CA
  atteint un objectif du tableau de bord manager (jour, semaine, mois — `rate ≥ 100`).
  Réutilise `useManagerStats` (React Query 5 min, cache backend 60 s) — aucun
  calcul ni endpoint supplémentaire ; `enabled` ajouté au hook pour ne pas
  fetcher chez les non-admins (superuser/PHARMACIEN uniquement).
- Clé de masquage = période + date de début → la carte réapparaît au nouveau
  jour/lundi/1er du mois, jamais deux fois pour la même période dans la session.
- Le conteneur `fixed bottom-4 right-4` de `TreatmentReminderNotifications` est
  sorti du composant et mutualisé dans `Layout` — les deux panneaux s'empilent
  proprement au lieu de se superposer. Bouton « Dashboard » → `/app/manager-dashboard`.
- i18n : `dashboard:manager_dashboard.goal_popup.*` fr/en. `tsc` + ESLint propres.

## 2026-11-13 — Revue : relance créance rendue idempotente

- `@idempotent_action` ajouté sur `POST /api/creances/relancer/` : le frontend
  envoyait déjà `Idempotency-Key` (UUID par envoi) mais sans le décorateur la clé
  était ignorée → double-clic/retry réseau = SMS/email en double. Désormais le
  résultat est dédupliqué comme `ajouter_paiement`.

## 2026-11-13 — Messagerie interne : réduction du délai de notification

- Le compteur des messages non lus était interrogé toutes les 30 secondes,
  ce qui retardait le badge, le son et la notification chez le destinataire.
- `frontend/frontend/src/components/common/messaging/useMessaging.ts` :
  vérification toutes les 3 secondes pour le compteur et la liste ouverte ;
  compteur maintenu en arrière-plan lorsque le navigateur le permet.
  Aucun changement backend ni migration ; il s'agit de polling, pas de push.
- `frontend/frontend/src/hooks/__tests__/useMessaging.test.tsx` : 3 tests
  passants (réception à 3 secondes, fenêtre sans focus, utilisateur absent).
  ESLint ciblé propre. Vérification TypeScript globale bloquée par des erreurs
  dans du code non modifié (dont le typage de la mutation d'envoi).

## 2026-11-13 — Rappels de traitement : alertes internes pour médicaments spécifiques

- **Besoin** : prévenir l'équipe quand le traitement d'un client (médicament
  spécifique) se termine bientôt, pour **anticiper la commande fournisseur**
  avant le passage du patient.
- **`TreatmentReminder`** (migration `0292`, `models/communication.py`) :
  client + produit (+ `produit_nom` sauvegardé), `date_debut`, `duree_jours`
  — saisie directe **ou dérivée** de `quantite` × `doses_par_jour` (ex :
  60 cpr à 2/j → 30 j) — `date_fin_prevue` calculée au save, statut
  EN_ATTENTE/TRAITE/IGNORE + traçabilité `traite_par`/`traite_le`.
- **Réglages** (`PharmacySettings`, mêmes migration) :
  `rappel_traitement_actif` (on/off popups) +
  `rappel_traitement_jours_avant` (défaut 7 j — anticipation commande).
- **`/api/rappels-traitement/`** : CRUD + `due` (rappels dans la fenêtre)
  + `traiter`/`ignorer`. Écritures réservées aux admins
  (superuser/staff/rôle PHARMACIEN via `_is_reminder_admin`).
- **Frontend** : page `/app/rappels-traitement` (menu Clients → « Rappels
  traitement », clé `clients_rappels`) — liste filtrable par statut,
  posologie, J restants, **stock actuel** ; modale de création (recherche
  client/produit, durée directe ou quantité × doses, fin prévue live) ;
  carte paramètres inline (actif + jours). Composant
  `TreatmentReminderNotifications` dans `Layout` : popups persistants
  (orange à J-N, rouge infini si dépassé) avec actions Traité/Ignorer —
  anti-spam par session.
- Tests : `test_rappels_traitement` — **11/11 verts** (+ régression
  créances 25/25). `tsc` + ESLint propres.
- **Correctif UX (même jour)** : les popups de rappel sont sortis de
  `gooeyToast` (ils se mélangeaient aux alertes péremption et le style
  custom rognait le contenu) → **panneau de cartes dédié en bas à droite**
  : titre + produit/client + stock + boutons Traité/Ignorer/Ouvrir tout
  visibles, croix = masquage de session, réduction « N rappels » quand
  plusieurs. Édition d'un rappel (PATCH, recalcul `date_fin_prevue`,
  synchro `produit_nom`, purge de la posologie obsolète) + navigation
  clavier ↑↓/Entrée/Échap dans les recherches client/produit de la
  modale — déjà livrés dans la foulée.
- **Promis `PRET` + déclencheur stock (même jour, migration `0294`)** :
  le statut `DELIVRE` n'est plus posé automatiquement à la couverture
  du stock — nouveau statut **`PRET` (« Prêt à retirer »)** ; `DELIVRE`
  = retrait physique (`delivrer`/`resolve_for_promis`, `date_livraison`
  posée à ce moment). `client_informe_par/le` trace l'appel au client
  (action `promis/{id}/client_informe/`). `annuler_et_reintegrer` et
  l'annulation de facture traitent PRET comme DELIVRE (couverture déjà
  consommée — pas de remise stock ; remboursement via flux avoir).
  `bulk_delivrer` accepte PRET. Endpoint `due` renvoie aussi les promis
  PRET non informés → cartes bleues « ×N arrivé (promis) » dans le
  panneau de rappels. **Auto-flip** : `notify_stock_changed` fait passer
  les `TreatmentReminder` EN_ATTENTE → TRAITE dès que le produit a du
  stock (toutes les entrées : réception, ajustement, transformation,
  inventaire, avoir). Frontend : filtre/badge « Prêts à retirer »,
  bouton « Client informé » (Phone) + « informé le … », stat QuickStats.
  Tests : 51/51 (rappels 22 + stock_management + invariants).
- **Workflow « informer le patient » (même jour, migration `0293`)** :
  « Traité » signifie désormais *médicament arrivé* — le rappel reste
  dans `due` sous forme de carte verte « X est arrivé → informer le
  patient » (téléphone cliquable `tel:`) jusqu'à l'action **Patient
  informé** (statut `PATIENT_INFORME`, traçabilité `informe_par`/`le`).
  `ignorer` accepte aussi l'étape TRAITE (patient injoignable).
  Onglets liste : En attente / Patients à informer / informés / ignorés.
  Tests : 16/16 verts.

## 2026-11-13 — Créances : impression du relevé par période

- Le relevé client ne contient **que les factures non réglées** (règle
  déjà garantie par `remainder > 0` côté endpoint `releve`) — c'est le
  document envoyé au débiteur (assurance, entreprise) pour règlement.
- **Nouvelle modale `RelevePeriodeModal`** : le clic sur « Imprimer le
  relevé » n'hérite plus des filtres de la page — l'utilisateur choisit
  explicitement la période : presets **Mois en cours / Mois précédent /
  Tranches 1–10, 11–20, 21–fin** (mêmes tranches que l'échéancier
  fournisseurs RELEVE), **Toutes périodes**, ou dates libres.
- Choix du format (simple / détaillé produits) déplacé dans la modale.
- Fichiers : `creances/modals/RelevePeriodeModal.tsx` (nouveau),
  `CreancesFilters.tsx` (dropdown → bouton unique), `Creances.tsx`,
  locales fr/en. `tsc` + ESLint propres.

## 2026-11-13 — Créances : relance client SMS / WhatsApp avec traçabilité

- **`SmsLog.Type.RELANCE`** (migration `0291`, choices seuls) — marqueur
  unifié de relance quel que soit le canal.
- **`GET /api/creances/relance_preview/`** : solde + nb factures du client,
  numéro `phone_wa` (préfixe 237 auto pour numéros 6XXXXXXXX), flag
  `whatsapp_configured`, message pré-rempli serveur (nom pharmacie réel).
- **`POST /api/creances/relancer/`** : canaux `email` (`send_mail` SMTP —
  canal principal), `sms` (SmsService, loggé), `whatsapp` (Meta Cloud API
  si credentials), `whatsapp_link` (wa.me — ouvre le WhatsApp de
  l'utilisateur, log de traçabilité seul). 400 si contact manquant selon
  le canal (email/phone). Audit `OTHER` systématique.
  `relance_preview` renvoie aussi `email` + `email_configured`.
- **`synthese_clients`** : + `phone`, `derniere_relance` (Max SmsLog
  RELANCE par client) → caption « Rel. le JJ/MM » sous le dernier
  paiement.
- Frontend : bouton 💬 « Relancer » sur chaque ligne débiteur →
  `RelanceModal` (solde, nb factures, téléphone, message éditable,
  3 canaux — WhatsApp Auto masqué si non configuré). Toasts + refresh.
- Tests : preview + envoi SMS + `derniere_relance` + refus sans téléphone
  → **23/23 verts**.

## 2026-11-13 — Créances : échéances, badges « En retard », barre d'aging (lot P1)

- **`Client.delai_paiement_jours`** (migration `0290`, AddField défaut 0 —
  0 = pas d'échéance définie → rétro-compatible, aucun badge parasite sur
  l'existant). Échéance = date facture + délai. Champ exposé via
  `ClientSerializer` + saisi dans `ClientFormModal` (bloc client pro).
- **`GET /api/creances/aging/`** : répartition des impayés en tranches
  0-30/30-60/60-90/90+ j (montant + nb), mêmes filtres client/date que la
  liste. Barre d'aging segmentée sous les QuickStats.
- **Badges « EN RETARD »** : ligne débiteur (dette la + ancienne > délai)
  et statut facture (âge > délai du client sélectionné) — remplace le
  badge « EN ATTENTE » ; le badge âge passe rouge. Badge « Plafond
  dépassé » recoloré orange pour distinguer les deux alertes.
- **Filtre « En retard »** sur la liste des débiteurs (toggle dédié).
- `synthese_clients` renvoie aussi `delai_paiement_jours`.
- Tests : `test_aging_buckets` (tranches, facture soldée exclue) +
  assertion `delai` dans le test pilotage → **21/21 verts**.
- i18n fr+en (`creances:` + `clients:finance.payment_delay`).

## 2026-11-13 — Créances : ancienneté, plafond, dernier règlement + fix troncature (lot P0)

Premier lot des améliorations de pilotage des créances (analyse demandée
pour usage « pharmacie sérieuse ») :

- **Bug troncature** : `creanceService.getAll` ne lisait que la page 1
  (20 factures) — les clients à >20 impayées avaient des factures
  invisibles/non payables. Désormais boucle sur toutes les pages
  (`page_size=1000`, garde-fou 50 pages).
- **`synthese_clients`** (backend) : + `plafond` (values), `plus_ancienne`
  (`Min(date)`), `dernier_paiement` (`Max(date_paiement)` hors `en_compte`,
  requête séparée pour ne pas dupliquer les lignes dans les sommes).
- **Table débiteurs** : colonnes « Ancienneté » (badge jours, coloré
  <30/30-60/>60) et « Dernier paiement » ; badge rouge « Plafond dépassé »
  sous le nom quand reste > plafond (sentinelle -1 = illimité respectée).
- **Table factures** : colonne « Âge » triable (tri = date inversée via
  clé de tri pseudo `'age'`).
- **Recherche** débiteurs instantanée (client-side) + select client enfin
  peuplé par la synthèse (avant : seulement les clients déjà visités).
- Fix type `Paiement` : `date_paiement`/`created_at` ajoutés (les vrais
  champs API — `date` était fictif).
- Test backend `test_synthese_clients_champs_pilotage` (plafond,
  ancienneté 90 j, `en_compte` exclu du dernier règlement). 20/20 verts.
- i18n fr+en (8 nouvelles clés `creances:`).

## 2026-11-12 — Erreurs : timeout axios traduit au lieu du message brut anglais

- Audit UX des erreurs (couverture globale bonne : retry + toasts
  online/offline persistants, 401 → login avec retour à la page, 403 licence,
  chunk reload auto, `BackendHealthCheck`, `maintenance.html`, handler
  `ProtectedError` en FR). Seul trou : un **timeout axios (15 s,
  `ECONNABORTED`)** affichait le message brut `timeout of 15000ms exceeded`.
- `utils/errorHandling.ts` : cas `ECONNABORTED` → nouvelle clé
  `common:errors.timeout` traduite fr (« Délai dépassé : le serveur met trop
  de temps à répondre… ») / en.
- `__tests__/errorHandling.test.ts` : initialisation d'i18next avec les
  ressources FR en ligne — l'instance `i18n` (hors `useTranslation` mockée)
  n'était jamais chargée en test → les 7 tests existants sur les messages
  traduits échouaient depuis toujours. Désormais **23/23 verts** (dont le
  nouveau test timeout).

## 2026-11-12 — Perf : warm-up imports backend + cache immutable des locales

- **`backend/backend/asgi.py`** : `get_resolver().url_patterns` au démarrage
  du worker — les ~2 s d'import paresseux du URLconf (toutes les
  vues/serializers) sont désormais payés au boot, avant d'accepter du trafic.
  Avant, le premier hit de chaque worker Uvicorn (boot + recycle
  `--limit-max-requests 10000`) infligeait ~2 s à un utilisateur réel
  (`/api/produits/` 2,67 s, `dashboard/init` 2,2 s, `commandes` 2,1 s mesurés).
  Après fix, premier hit sur worker neuf : 60–270 ms.
- **`src/i18n.ts`** : `loadPath` des traductions suffixé par
  `?v=${BUILD_VERSION.number}` — chaque build produit une URL nouvelle.
- **`nginx.conf`** : `location /locales/` en `Cache-Control: public,
  max-age=31536000, immutable`. Avant, les ~40 namespaces i18next chargés au
  boot étaient revalidés par ETag à chaque rechargement (40 round-trips HTTP
  de 304). Désormais zéro requête locale au reload ; les traductions restent
  fraîches à chaque déploiement grâce au `?v=`.
- Diagnostic complet mené : endpoints récurrents tous < 160 ms, SQL propre
  (pas de N+1), bundle déjà optimisé (lazy routes, vendor chunks, SW
  precache, gzip précompressé) — les deux seuls vrais goulots corrigés.
- Vérifié : `nginx -t` OK, `tsc --noEmit` 0 erreur, build déployé (dist
  bind-mounté), premier hit post-restart 149 ms sur `/api/produits/`.

## 2026-11-10 — Échéancier fournisseurs : décade stricte (21-fin) + tranches dashboard corrigées

- **`statement_periods` en décade stricte** (`supplier_finance.py`) : la
  dernière tranche absorbe désormais le reste du mois — 10j → 1-10, 11-20,
  **21-fin** ; 15j → 1-15, 16-fin. Avant, un mois de 31 jours produisait une
  mini-tranche `31-31` et les factures du 21-30 étaient échues le 9 au lieu
  du 10. Nombre de tranches = blocs complets d'un mois de référence 30 j
  (10j → 3 tranches, 15j → 2, ≥30j → mensuel). Impacte échéancier,
  échéances détaillées et dashboard de façon cohérente.
- **`supplier_debts` (widget dettes fournisseurs)** calculait ses tranches
  RELEVE différemment de l'échéancier :
  - regroupement par `order.date` (création) au lieu de `date_cloture` → une
    commande créée et clôturée dans des tranches différentes était rangée
    dans la mauvaise ;
  - `period_end = start + periode - 1` jamais capé au dernier jour du mois
    (le `min(... + 32 j)` au-dessus était écrasé plus bas) → tranche 21-28
    de février finissait le 02/03.
  - Fix : réutilisation de `statement_periods()` (source de vérité unique)
    + `date_cloture`, comme `supplier_finance`. Dashboard et échéancier
    affichent désormais exactement les mêmes échéances.
- Test de régression `test_supplier_debts_releve_tranche_end_of_month`
  (tranche `date_cloture` ≠ `date`, 21-31 en octobre, cap fin de mois en
  février).
- Note : l'échec `test_supplier_debt_uses_price_cost` observé en cours de
  route venait du cache Redis dev partagé (`supplier_dashboard_stats` TTL
  120 s) — purger la clé avant les tests.
- Vérifié : `test_dashboard` + `test_mise_en_place` = 35/35 dans Docker.

## 2026-11-10 — Bon de réception PDF : ligne produit coupée sous l'en-tête en page 2+

- Une ligne produit (`<tr>` à deux lignes : nom + `LOT/EXP`) pouvait être
  scindée au saut de page → la ligne `LOT: … | EXP: …` se retrouvait orpheline
  juste sous l'en-tête `<thead>` répété, donnant l'impression d'un
  chevauchement. Ajout dans `@media print` de `buildReceptionPrintHtml` :
  `tr/td { break-inside: avoid; page-break-inside: avoid }`,
  `thead { display: table-header-group }`, `tr.group-row { break-after: avoid }`
  (un en-tête de groupe rayon/forme ne reste plus seul en bas de page), et
  `break-inside: avoid` sur `.summary`/`.footer-note`/`.print-footer`.
- Vérifié : `tsc --noEmit` + eslint ciblés 0 erreur.

## 2026-11-10 — Journal de caisse : calendrier sous le tableau + badges MODE vides

- **Chevauchement du DatePicker** : `.react-datepicker-popper` est en
  `z-index: 1` dans la CSS de la lib → le calendrier passait *sous* l'en-tête
  sticky du tableau (`z-30`). Override global dans `index.css` : `z-index: 40
  !important` (au-dessus des sticky, sous les modales shadcn `z-50`). Corrige
  tous les DatePicker de l'app (journal, clôtures, rapports).
- **Colonne MODE n'affichait que l'icône** : `CaisseSerializer` utilise
  `fields='__all__'` mais `Caisse.mode_paiement` est un `CharField` **sans**
  `choices` (modes custom possibles) → DRF ne génère jamais
  `mode_paiement_display` et le badge restait vide. Le tableau utilise
  désormais `getPaymentModeLabel(mode, t, custom_payment_modes)` — comme les
  lignes mouvements — : labels traduits fr/en + modes personnalisés, en vue
  desktop et mobile. `CaisseTransaction.mode_paiement_display` passé en
  optionnel (jamais renvoyé par l'API).
- Vérifié : `tsc --noEmit` + eslint ciblés 0 erreur ; vitest JournalCaisse
  4/5 (le test « totals » échouait déjà avant — formatage montants en env de
  test, hors sujet).

## 2026-11-10 — Revue du commit précédent : corrections groupes, backups, suggestions

- **Affectation de groupe applique les droits** : changer le sélecteur de
  groupe dans `UserPermissionsTab` recopie désormais les `can_*`,
  `max_discount_rate` et `allowed_menus` (si défini) du groupe dans le
  formulaire — avant, les anciens droits étaient envoyés tels quels et se
  transformaient tous en dérogations (l'affectation était un no-op sur les
  droits effectifs). Badge « dérogation » ajouté aussi sur le taux de remise.
- **Piège `allowed_menus` corrigé** : tableau vide → `null` (« le groupe ne
  gère pas les menus ») au toggle et à la sauvegarde dans
  `GroupePermissionsModal` — un `[]` persisté vidait les menus de tous les
  membres à la save sans moyen de revenir à `null`.
- **i18n** : clés `groupes.*` ajoutées dans `locales/{fr,en}/users.json`
  (elles ne vivaient que dans les `defaultValue`).
- **Backups** : `cleanup_old_backups` déplacé avant le `raise CommandError`
  sur destination en échec — une destination configurée injoignable en
  permanence ne bloque plus la rétention. `system-admin/run_backup`
  intercepte `CommandError` explicitement (les anciens contrôles textuels
  étaient du code mort depuis que la commande lève).
- **Suggestions** : détection de rush sur **factures distinctes**
  (`Count(facture, distinct=True)`) au lieu de lignes — un pic d'un jour
  éclaté en 3+ lignes d'une même facture est désormais bien amorti.
- **Divers** : pk `groupe` invalide → `ValidationError` (au lieu d'un
  détachement silencieux) ; imports de `GroupePermissionsViewSet` remontés
  au niveau module ; `<select>` DaisyUI remplacé par le composant `Select`
  shadcn.
- Vérifié : `test_user_management` + `test_backup_views` + `test_dashboard`
  + `test_commande_produits` = 137/137 verts dans Docker, `tsc --noEmit`
  et eslint ciblés 0 erreur.

## 2026-11-09 — Bon de réception : colonne CIP remplacée par l'ID produit

- Les CIP1 à 13 chiffres débordaient de la colonne CIP (`nowrap`,
  `table-layout: fixed`) et se collaient visuellement à « Stock avant » —
  illisible. La colonne affiche désormais l'**ID produit** (court), en-tête
  « ID », colonne réduite à 9,5 % au profit du nom produit (42,5 %).
- `tsc` + eslint ciblés : 0 erreur.

## 2026-11-10 — Gestion des droits par groupes de permissions + dérogations

- **Nouveau modèle `GroupePermissions`** : mêmes droits `can_*` +
  `max_discount_rate` + `allowed_menus` que `Profile`. 5 groupes seedés :
  Pharmacien, Vendeur, Caissier, Comptable, **Commandes** (nouveau).
- **`Profile.groupe` + `derogations` (JSON)** : les champs `can_*` du profil
  restent les valeurs **effectives** lues par tout le code existant — aucun
  contrôle de permission à modifier. `recompute_permissions()` réécrit
  effectif = groupe + dérogations ; `GroupePermissions.save()` le propage à
  tous les membres.
- **Migration 0289** : chaque profil affecté au groupe de son rôle ; ses
  droits actuels qui diffèrent du groupe deviennent des **dérogations**
  (option 1 — préservation). Menus intouchés (`allowed_menus` groupe =
  `null` = pas de contribution). **Superusers → groupe Pharmacien**
  quel que soit leur rôle stocké.
- **API** : `groupe-permissions/` (admin, `is_system` non supprimable) +
  `ProfileSerializer` expose `groupe`/`groupe_detail`/`derogations`. Le
  sérializer convertit un `can_*` envoyé différent du groupe en dérogation.
- **Frontend** : onglet Permissions → sélecteur de groupe + badge
  « dérogation » sur les écarts ; bouton **Groupes** dans Utilisateurs →
  modal CRUD (`GroupePermissionsModal`, ratio 16:9) : modifier un groupe
  recalcule tous ses membres — y compris les **pages accessibles**
  (`allowed_menus` du groupe appliqué aux membres, dérogations par
  utilisateur toujours possibles).
- Vérifié : migration appliquée (5/5 profils affectés, dérogations
  préservées), propagation groupe→membres testée, PATCH utilisateur avec
  groupe+dérogation OK, `test_user_management` 35/35 verts, `tsc` 0 erreur.

## 2026-11-10 — Suggestions de commande : amortissement des pics de ventes fictifs

- Contexte : actions de délégués médicaux / rush isolés gonflaient la VMD via
  la tendance 4 sem./8 sem. (jusqu'à ×2) → commandes surdimensionnées pour un
  produit qui retourne dormir.
- `generer-suggestions` (mode intelligent) applique désormais 3 protections :
  1. **Rush isolé** : hausse sur < 3 sorties distinctes en 4 semaines →
     tendance ramenée à 1,0 ;
  2. **Retombée** : rythme des 2 dernières semaines < 60 % du rythme des 4
     semaines (pic d'un mois qui s'effondre) → tendance amortie (≤1,0) ;
  3. **Plafond haussier** : tendance limitée à ×1,5 même si réelle.
- La suggestion expose `pic_detecte: true` et ajoute « ⚠ PIC RÉCENT (tendance
  amortie) » à `raison` — le pharmacien voit la suspicion avant de valider.
- `compute_vmd_tendance` (service partagé) inchangé : l'amortissement est
  propre aux suggestions de commande.
- Tests `SuggestionPicAmortiTestCase` : rush isolé → 1,0 ; pic retombé → ≤1,0 ;
  hausse répartie → plafond 1,5. `test_dashboard` 21/21 verts.

## 2026-11-09 — Tickets sans en-tête pharmacie : fallback settings supprimé + retry

- Cause : tout échec de `GET pharmacy-settings/` (redémarrage backend,
  coupure réseau) remplaçait les settings par `DEFAULT_SETTINGS` (nom
  « ZENITH », adresse/NIU vides) sans retry → tickets imprimés sans
  informations pharmacie jusqu'à la prochaine connexion.
- `PharmacySettingsContext` : ne remet plus les valeurs par défaut en cas
  d'échec — les derniers settings connus sont conservés.
- Retry automatique toutes les 20 s tant que le chargement est en erreur et
  que l'utilisateur est authentifié : l'en-tête revient seul, sans
  déconnexion/reconnexion.
- `tsc` + eslint ciblés : 0 erreur.

## 2026-11-09 — Raccourci clavier de déconnexion : Ctrl+D

- `useLogoutShortcut` + `<LogoutShortcut />` dans `App.tsx` (sous `AuthProvider`)
  : **Ctrl+D déconnecte** l'utilisateur authentifié (appelle `logout()` qui
  révoque le token serveur). Ignoré quand le focus est dans un champ de saisie
  (input/textarea/select/contentEditable).
- Ctrl+D = « Ajouter aux favoris » du navigateur, neutralisé par
  `preventDefault`. Ctrl+Q écarté : quitte le navigateur, non interceptable.
- `tsc` + eslint ciblés : 0 erreur.

## 2026-11-09 — Création produit : TVA à 0 % par défaut

- `ProduitFormModal` (création + réinitialisation du formulaire + fallback de
  soumission), `QuickCreateProductModal` (création rapide depuis une commande)
  et `useProduitPage` passent le défaut de `19.25` à `0` — les produits sont
  créés non soumis à la TVA sauf choix explicite.
- Fallback d'affichage du taux dans `ProductTabsContent` aligné à `0` %.
- Produits existants et leurs taux inchangés ; `tsc` + eslint ciblés : 0 erreur.

## 2026-11-09 — Fiche produit : prix affiché en TTC pour les produits avec TVA

- `ProductDetailHeader` affichait `selling_price` brut (stocké en HT en base,
  le formulaire convertit la saisie TTC → HT). La carte « Prix de Vente »
  applique désormais `selling_price × (1 + tva/100)` quand `tva > 0`, sinon le
  prix brut — cohérent avec ce que le pharmacien saisit dans le formulaire.
- Vérifié : `tsc --noEmit` 0 erreur, eslint ciblé 0 erreur.

## 2026-11-09 — Audit : fin des lignes « Modification de la commande »

- `CommandeViewSet.perform_update` ne loggue plus d'entrée UPDATE à chaque
  PATCH : chaque ajout de produit ou sauvegarde automatique du brouillon
  créait une ligne « Modification de la commande #N » qui noyait le journal
  (plusieurs dizaines par commande en usage réel).
- Restent tracés : **création**, **clôture / annulation de réception**
  (`ORDER_RECEIVE`/`ORDER_CANCEL`), **suppression** et fusion de commandes.
  La correction de lot (`correct_lot`, même sur commande clôturée) garde son
  tracé — modification d'une commande validée.
- Commentaires `NOTE` de `commande_produits.py` alignés sur le nouveau
  périmètre (les logs par ligne étaient déjà retirés).
- Tests : `CommandeAuditNoiseTest` — un PATCH ne crée plus de ligne UPDATE,
  un POST crée bien une ligne CREATE. `test_commande_produits` 43/43 verts,
  `test_commande_cloture_status` inclus dans le lot précédent (45 verts).

## 2026-11-09 — Score santé stock : 35 pts offerts sur base vide corrigés

- `statistiques/stock_health` : sur une installation fraîche (aucun produit avec
  rotation, aucun stock), les composantes **fluidité** (25 pts) et
  **immobilisation** (10 pts) renvoyaient leur score maximal via les fallbacks
  `or 1` anti-division-par-zéro → score de **35/100 sur base vide**.
  Désormais : 0 produit avec rotation → fluidité 0 pt ; valeur de stock nulle →
  immobilisation 0 pt. `total_stock_value` ne tombe plus à `Decimal(1)`.
- Les 4 509 produits à stock 0 sans activité < 90 j restent exclus du calcul
  (comportement inchangé — ce n'est pas eux qui faussaient le score).
- Test : `StockHealthEmptyBaseTestCase` (produit à stock 0, jamais vendu →
  `health_score == 0`, fluidité et immobilisation à 0). `test_dashboard`
  18/18 verts dans Docker.

## 2026-11-09 — Sauvegarde : faux succès corrigés + tables réelles des modèles

- `CreateBackupView` (`/api/backups/create/`) : la liste des tables est dérivée
  des modèles Django (`_meta.db_table`) — les 7 noms obsolètes (ex. `api_lignefacture`,
  `api_journalcaisse`, `api_paiement`) remplacés par les tables réelles
  (`api_factureproduit`, `api_sessioncaisse`, `api_mouvementcaisse`,
  `api_ecriturecomptable`, `api_ligneecriture`, `api_commandeproduit`,
  `api_caisse`). Export réel : **16/16 tables** au lieu de 9.
- Export en zone de staging (`tempfile` dans `BACKUP_DIR`) puis publication
  atomique : si une seule table échoue, **aucun groupe de sauvegarde n'est
  publié** et la réponse est `500` avec `failed_tables` — fin du faux succès
  « 0 tables sauvegardées ».
- `backup_database` : `CommandError` désormais levée si pg_dump absent, si le
  dump échoue ou produit un fichier vide, et si une destination **configurée**
  échoue (secondaire, externes, Drive, S3) — message explicite « sauvegarde
  locale créée, mais échec de copie : … ». Les helpers retournent
  `True`/`False`/`None` (non configuré = pas d'échec).
- `system-admin/run_backup` : le succès exige désormais la présence du marqueur
  « Backup created » dans la sortie **et** l'absence d'erreur — plus de succès
  sur exception `CommandError`, erreur interne ou sortie vide.
- `test_backup_views.py` : 46 tests verts dans Docker — régressions sur export
  partiel non publié, exception commande, sortie vide, erreurs de copie,
  checksum, rétention, planification automatique, S3 simulé et dump réel.

## 2026-11-09 — Tests des options de sauvegarde : deux faux succès détectés

- Extension de `backend/api/tests/test_backup_views.py` : copies réelles de
  fichiers synthétiques dans des répertoires temporaires (secondaire, trois
  destinations externes, dossier Google Drive), checksum, rétention isolée,
  erreurs de permissions et destination absente. S3 testé avec client simulé,
  sans appel réseau ni utilisation des paramètres cloud réels.
- Tests de planification automatique : désactivation, intervalle atteint ou
  récent, fenêtre quotidienne et absence de répétition le même jour.
- Dump PostgreSQL complet réel de la base de test avec vérification du
  checksum ; commande de base backup et création d'archive testées avec
  pg_basebackup simulé. Aucune restauration réelle ni purge de sauvegardes
  existantes. La synchronisation Drive, les supports physiques et PITR de
  bout en bout restent à valider sur une installation dédiée.
- Exécution Docker : 43 tests, 41 réussis, 2 échecs de régression conservés :
  ancienne API `backup-create` renvoyant un succès même avec zéro table,
  et `system-admin/run_backup` annonçant un succès pour certaines erreurs
  internes remontées en texte par la commande. Logique métier non modifiée.
- L'export réel par table ne produit que 9 fichiers sur 16 tables demandées.
  Vérification SQL en lecture seule : 7 noms de tables de cette liste sont
  absents du schéma courant. Ce parcours ne doit pas être considéré comme
  une sauvegarde complète validée.
- Syntaxe Bash de `backup-db.sh` et `setup-backup-cron.sh` vérifiée ; exécution
  complète de ces scripts et de leur rétention non effectuée. `git diff --check` OK.

## 2026-11-09 — Sécurité : connexion et réinitialisation des mots de passe

- `backend/api/views/users.py` : protection progressive indépendante de django-axes,
  compatible avec le login par mot de passe seul. Compteur d'échecs par IP dans
  le cache partagé (expiration 1 h), blocage dès le 10e échec : 30 s, 60 s,
  120 s, puis doublement jusqu'à 15 min. Réponse 429 avec `Retry-After` ;
  aucun mot de passe vérifié pendant le blocage. Succès : remise à zéro.
  Le nom du poste et le username ne permettent pas de changer la clé du blocage.
  La limite existante de 5 requêtes/min/IP reste active.
- Protection fermée si le cache est désactivé (`DummyCache`) ou échoue dans
  le garde de connexion : réponse 503. Redis, déjà prévu dans le Compose
  production, est nécessaire ; hors Docker, configurer `REDIS_URL`.
  Les postes partageant une IP partagent les limites. Aucune modification
  de configuration, de politique de mots de passe ou de durée des sessions.
- `backend/api/serializers/users.py` : une réinitialisation administrative du
  mot de passe révoque immédiatement le jeton existant. Une modification
  du profil sans changement de mot de passe conserve le jeton.
- `frontend/frontend/src/components/LoginShadcn.tsx` : le journal d'échec ne
  reçoit plus l'objet Axios susceptible de contenir le mot de passe ; seul
  le statut HTTP ou un marqueur réseau est journalisé. Écran inchangé.
- `backend/api/tests/test_user_management.py` : régressions verrouillage,
  expiration, plafond, isolation IP, absence de contournement via poste/username,
  panne de cache, identifiants mal typés, révocation et conservation des jetons.
  Vérifié : 35 tests réussis via le venv local (`--noinput --keepdb`),
  `tsc --noEmit`, ESLint ciblé et `git diff --check` sans erreur.

## 2026-11-09 — 🏅 Fidélité : nouveaux clients non membres par défaut

- `Client.is_loyalty_member` passe de `default=True` à `default=False`
  (migration `0288`) — un client créé au comptoir n'accumule plus de points
  tant que l'adhésion n'est pas activée explicitement sur sa fiche.
- Frontend aligné : `ClientFormModal` (switch + badge pts, `?? false`),
  création rapide en facturation (`useFacturationClients` ×2,
  `clientSchema.default(false)`). `emptyForm` de la page Clients était déjà
  à `false`.
- Mobile : la création rapide de `mobile-facturation` envoie désormais
  `is_loyalty_member: false` (elle forçait `true`, contraire au nouveau
  défaut).
- Les clients existants conservent leur statut (`AlterField` ne touche pas
  les lignes). Vérifié : `makemigrations --check` « No changes »,
  `tsc --noEmit` 0 erreur, eslint ciblé 0 erreur. Tests backend non lancés
  (Docker arrêté).

## 2026-11-08 — 🖨️ Planning : export PDF généré côté front (N&B)

- Le bouton « Imprimer » devient **« Exporter PDF »** : `utils/print/planningPdfDraft.ts`
  (jsPDF + autoTable, même convention que les autres `*PdfDraft`) produit un
  document A4 **paysage** avec : nom/adresse/tél de la pharmacie, **titre +
  mois en clair** (le manque n°1 de l'impression navigateur), date de
  génération, **légende** `M = Matin • N = Nuit • G = Garde • R = Repos •
  C = Congé`, tableau grille avec lettres code par cellule (pensé imprimante
  noir & blanc), week-ends grisés légers, 2 lignes d'en-tête (jour de
  semaine + numéro). Fonctionne en vue mois et semaine.
- Suppression du hack CSS `@media print` (`window.print()` n'est plus utilisé).

## 2026-11-08 — 📅 Planning : duplication d'une journée type + fix toasts

- **`copy_day`** (`POST shift-schedules/{id}/copy_day/`, admin) : duplique les
  affectations d'un jour source vers des dates cibles du même mois — plus
  besoin de saisir opérateur par opérateur, jour par jour. Les utilisateurs
  en **congé approuvé** sur une date cible y restent `CONGE` (le shift copié
  n'écrase pas l'absence). Retourne `copied_days/created/updated/leave_marked`
  + audit log.
- **UI** : icône « dupliquer » sous chaque en-tête de jour (admin) → dialog
  avec presets : *jours restants du mois / tout le mois / 7 jours suivants /
  même jour de semaine / plage personnalisée* + compteur de cibles.
  Retouche cellule par cellule ensuite inchangée.
- **Fix** : bloc `"toast"` → `"gooeyToast"` renommé dans `planning.json`
  fr/en — les 26 toasts du module affichaient leurs clés brutes au lieu du
  message traduit.
- Tests : 7 cas `copy_day` (82/82 test_planning verts).

## 2026-11-08 — 🧭 Sidebar : `shrink-0` anti-compression

- L'`aside` (`lg:sticky`, `w-[260px]`) n'avait pas `shrink-0` : le conteneur
  flex la compressait sous sa largeur quand le contenu principal était large
  → libellés tronqués, alignement « faux ». Fix : `shrink-0` sur l'aside.

## 2026-11-08 — 🛡️ Stabilité : healthcheck backend en dev + audit config

- `docker-compose.yml` : healthcheck sur le service `backend`
  (`/api/health/`, 30 s/10 s/3 retries/40 s start_period) — dev aligné sur
  prod qui en avait déjà un.
- Audit : `CONN_HEALTH_CHECKS=True`, `CONN_MAX_AGE=600`, `statement_timeout`,
  `lock_timeout` et `restart` (always prod / unless-stopped dev) déjà en
  place — rien à corriger côté settings.

## 2026-11-08 — ⚡ Navigation : fin du « double clic » sur la sidebar

- `routePrefetch` différait l'import via `requestIdleCallback` — le chunk lazy
  partait souvent **après** le clic (écran de chargement perçu comme un clic
  mort). Désormais immédiat. `warmupRoutes()` précharge toutes les routes par
  lots de 4 à idle au montage de la sidebar → 1re navigation instantanée.
  `onPointerDown` ajouté sur les liens (tactile/clics rapides).
- `navConfig` : `getAllRouteLoaders()` exposé.

## 2026-11-07 — 🧭 Sidebar : alignement des icônes corrigé

- Parents de menus : icône `size-4` → `size-5` en mode réduit (comme les
  liens directs) et `border-l-4 border-l-transparent` ajoutée dans les deux
  modes — les `NavLink` portaient déjà cette bordure (état actif), ce qui
  décalait les icônes des liens de 4 px vs les parents (2 px en centré).
  Les parents actifs héritent du liseré `border-l-emerald-300`.

## 2026-11-07 — 📦 Analyse Stock : plan de commande expert (quoi / quand / combien / ne plus commander)

- **Backend** : nouvel endpoint `GET statistiques/stock_pilotage/` (service
  `services/stock_pilotage.py`, cache 5 min) qui reprend les formules du moteur
  « optimise » (VMD 90 j ajustée par tendance 4 s/8 s, seuils min/max via délais
  fournisseur) et retourne 3 listes : `commander` (couverture ≤ délai + marge →
  urgence rupture/critique/alerte, quantité = stock max − stock, date de rupture),
  `bientot` (date limite de commande = rupture − délais, dans l'horizon
  `periode` = 30 j) et `ne_pas_commander` (dormants quel que soit le stock —
  un dormant en rupture n'est plus jamais suggéré à la commande, contrairement
  au moteur de suggestions qui le proposait). Paramètres `periode`,
  `fournisseur_id`. Choix validé : quantités brutes, sans déduire les
  commandes en cours.
- **VMD proratisée sur l'âge réel des données** : la VMD n'est plus divisée
  par 90 d'office mais par `min(90, âge des ventes du système, âge du produit)`
  avec plancher 7 j d'observation — fiable dès les premières semaines
  d'utilisation au lieu de sous-estimer les quantités pendant 3 mois. La
  tendance 4 s/8 s compare des taux/j proratisés (identique à l'ancien calcul
  à fenêtre pleine). Champ `jours_donnees` en réponse + badge ambre
  « estimation sur X j de données » dans le panneau quand < 90 j,
  `jours_base` par ligne.
- **Formule proratisée généralisée à tout le système** : helpers partagés
  `get_jours_donnees` (cache 1 h), `compute_jours_dispo`, `compute_vmd_tendance`
  dans `services/replenishment_service.py` — utilisés par `stock_pilotage`,
  le **Mode Intelligent** de la modale de suggestions (`generer-suggestions`,
  y compris les commandes auto-planifiées) et `get_replenishment_metrics`
  qui alimente `rotation_moyenne` en temps réel (signaux vente) et les seuils
  `stock_minimum`/`stock_maximum` produits. Le score santé, l'onglet ruptures
  et la réappro rayon bénéficient ainsi de la même VMD corrigée.
- **Colonnes justifiant la quantité** : les tableaux « À commander » et
  « Commander d'ici » remplacent Fournisseur et VMD par **CIP, Rotation/mois,
  Stock min, Stock max** (nouveaux champs `rotation_mois`, `stock_minimum`,
  `stock_maximum` exposés par l'endpoint) — le pharmacien voit directement
  pourquoi la quantité est proposée. Export Excel aligné.
  `stock_minimum`/`stock_maximum` renvoyés en **entiers arrondis au
  supérieur** (`math.ceil`).
- **Cohérence listes modale ↔ pilotage** : le Mode Intelligent faisait
  `round(besoin_net)` → tout besoin < 0,5 u était écarté (produits à très
  faible rotation invisibles dans la modale mais présents en « À commander »).
  Passage à `ceil` comme le pilotage — les deux listes convergent.
- **Case « Tout sélectionner »** dans les onglets commande du panneau
  pilotage (état indéterminé si sélection partielle, clé `select_all`).
- **Onglets du panneau à largeur fixe** : les 3 boutons passent en
  `grid-cols-3` (largeur égale constante, contenu tronqué, montant masqué
  sous 1280 px) — plus de redimensionnement lors du changement d'onglet.
- **`ne_pas_commander` restreint aux produits actifs** : le queryset dormant
  exige désormais `dernier_vente` OU `dernier_achat` OU un `MouvementStock`
  existant — les fiches catalogue jamais utilisées (importées, jamais vendues
  ni achetées) n'apparaissent plus dans l'onglet « Ne plus commander ».
- **`stock_health`** : bloc mort `commandes_en_cours` supprimé (requête
  exécutée puis jetée) ; nouveau champ `matrix_counts` avec les compteurs
  réels des 4 quadrants — MOTEUR et NEUTRE n'affichent plus « 0 ».
- **Frontend** : `StockPilotagePanel` sous la matrice du tab Pilotage —
  3 onglets compteur + montant, top 10 + « voir tout » en ligne, cases à
  cocher → « Créer la commande » (`createFromStockAlert` honore désormais
  `quantity` fournie, avant réservé au cadencier), export Excel par onglet,
  hook `useStockPilotage`, types `matrix_counts` dans `useStockHealth`.
- i18n `stock:pilotage.*` fr/en. Tests : `StockPilotageTestCase` (rupture →
  commander, dormant → ne_pas_commander, 401) — `cache.clear()` en setUp car
  le cache Redis persiste entre tests.
- Vérifié : `tsc --noEmit` 0 erreur, `eslint --quiet` ciblé 0 erreur,
  `vite build` OK (25,5 s), `test_dashboard` 17/17.

## 2026-11-07 — 🏷️ Badge « +N sous-rayons » sur les filtres rayon

- Les filtres rayon passant `include_children=1` au backend affichaient des
  produits d'autres rayons sans l'indiquer — nouveau composant
  `components/common/SubRayonsBadge.tsx` (icône `Layers`, variante `secondary`,
  tooltip explicatif) rendu quand le rayon sélectionné a des enfants, sinon null.
- Intégré dans : `ProductListPanel` (chip des filtres actifs), `Cadencier`,
  `ReapproRayon`, `AnalyseABC` (à côté du `<select>` rayon).
- `utils/rayon.tsx` : type `RayonLike` exporté (props du badge tolèrent les
  listes partielles type `AnalyseABC`).
- i18n `common` fr/en : `sub_rayons_included_{one,other}` + `..._title`.
- Vérifié : `tsc --noEmit` 0 erreur, `eslint --quiet` 0 erreur.

## 2026-11-06 — 🎨 Migration `ui/*` → `shadcn/*` : 12 composants, 91 fichiers

- **12 composants legacy supprimés** de `components/ui/` : Button, Badge, Card,
  Checkbox, Dialog, Input, Select, Tabs, Textarea, Switch, Label, Skeleton —
  leurs ~250 imports dans 91 fichiers pointent désormais vers `components/shadcn/`.
- **Nouvelles primitives shadcn** : `skeleton.tsx`, `switch.tsx`, `label.tsx`
  (reprises des implémentations legacy, déjà conformes). `shadcn/badge.tsx`
  étendu des variantes `success`, `warning`, `ghost` (existantes côté legacy).
- **Conversions d'API** appliquées aux call sites : Button `primary/danger/glass`
  → `default/destructive/outline` + `isLoading`→`disabled`+`Loader2`,
  `leftIcon`/`rightIcon`→icônes inline, `fullWidth`→`w-full` ; Input/Select
  `label`/`error`/`icon`/`size`/`containerClassName`→markup explicite (label
  htmlFor, `<p>` d'erreur, wrapper `relative group` + `pl-10`, `h-9`/`h-12`) ;
  Checkbox `onChange`→`onCheckedChange`, `indeterminate`→`checked="indeterminate"`,
  `label`→`<label>` adjacent ; Card `variant`/`padding`→className ;
  Badge `accent/error`→`destructive`, `size`→classes.
- **Conservés dans `ui/`** (composants métier sans équivalent) : EmptyState,
  ErrorState, PaginationControls, PageContainer, SkeletonTable, SelectionHeader,
  ActionIcon. `SelectionHeader` repointé sur `shadcn/badge`.
- Détails notables : `disableUppercase` sur l'input username (`UserInfoTab`) ;
  `onClick stopPropagation` sur checkboxes dans lignes cliquables
  (Corbeille/Vitrine) ; `variant="warning"` invalide préexistant corrigé en
  ambre explicite (`UserPermissionsTab`) ; indeterminate des menus
  parent/enfant désormais réellement passé (`UserMenusTab`).
- Vérifié (agent de contrôle) : `tsc --noEmit` 0 erreur, `eslint --quiet`
  0 erreur, `vite build` OK (21,9 s), aucun import résiduel des fichiers
  supprimés. Migration exécutée par 4 sous-agents parallèles sur zones
  disjointes (`docs/agent/parallelisation.md`).

## 2026-11-06 — 🧹 CSS : purge des reliquats DaisyUI dans `index.css`

- DaisyUI est totalement sorti (absent de `package.json`, aucune classe DaisyUI
  dans les composants) — il ne restait que du CSS mort dans `src/index.css`.
- **Sélecteurs `.theme-midnight` morts supprimés** : `.card`, `.modal-box`,
  `.dropdown-content`, `.menu`, `.popover-content`, `.tooltip-content`,
  `.toast`, `.alert`, `.notification`, `.card-header`, `.modal-header`,
  `.dropdown-header`, `.table` (+ thead/tbody zebra/hover) — 0 usage dans `src/`.
  `.pharma-card` conservé (utilisé par `BMICalculator`).
- **Utilitaires morts supprimés** : `.page-header-compact` (bloc dupliqué ×2),
  `.table-container-optimized`, `.table-scrollable`, `.table-compact`,
  `.scrollbar-hide`, `.sticky-header`, `.pos-glass-input-container` (+ ses
  overrides midnight), `.pharma-sidebar`, `.pharma-sidebar-header`,
  `.pharma-menu-item`, `.zl-page` (exception uppercase — plus utilisée),
  `.animate-fade-in-up`, `.animate-float` et les `@keyframes` orphelins
  `fade-in-up`, `float`, `shimmer`, `border-glow`. ~230 lignes retirées.
- Vérifié : `vite build` OK (25,9 s).

## 2026-11-05 — 🗂️ Sous-rayons : hiérarchie consolidée + ordre physique + code emplacement

- **Backend** : `Rayon` gagne `code` (emplacement physique, ex. « A3 ») et
  `ordre` (tri manuel) — migration `0287`. `RayonSerializer` verrouille la
  hiérarchie à **2 niveaux** : refuse un parent qui a lui-même un parent,
  l'auto-parentage, et le rattachement d'un rayon ayant des sous-rayons
  (boucles orphelines invisibles en UI désormais impossibles).
  `produits_count_total` = produits directs + sous-rayons (annotation).
  Nouveau param `include_children=1` sur `produits/?rayon=`, `analyse_abc`,
  `cadencier` et `export_csv` — même sémantique que `imprimer_etat_stock` /
  `etat_inventaire` partout.
- **Frontend** : helper `utils/rayon.tsx` (`renderRayonOptions` optgroup,
  `orderedRayons`, `rayonLabel`) — appliqué à tous les sélecteurs plats
  (liste produits, réappro, cadencier, ABC, bulk, fiches produit). Les
  filtres par rayon parent incluent désormais les sous-rayons ; la fiche
  produit et les lignes de recherche affichent `rayon_path`
  (« PARENT › SOUS-RAYON »).
- **Organisation > Rayons** : arbre repliable façon sidebar (chevron ▸/▾,
  sous-rayons masqués par défaut, dépliage auto après création et pendant
  la recherche) ; bouton « Rangement Intelligent » dans le panneau détail ;
  entrée « Ajouter un sous-rayon » dans le
  menu ⋯ de chaque rayon racine (modale pré-remplie avec le parent) ;
  la liste d'un parent agrège les produits de
  ses sous-rayons (colonne « Rayon » de provenance), le badge compte le
  total récursif, suppression d'un parent = avertissement explicite,
  **drag & drop** entre éléments de même niveau persisté via `ordre`,
  champ `code` (chip ambre) dans la liste et le modal création/édition.
- **Exports Excel/CSV** : `export_csv` produits gagne les colonnes `Rayon`
  (chemin « PARENT › SOUS-RAYON ») et `Code Rayon` ; le rapport Excel
  général affiche le chemin rayon dans « Top Produits » et une colonne
  `Code` dans la feuille « Stock par rayon » (`col_code` fr/en).
- **Détail rayon (tableau produits)** : la colonne « Rayon » affiche
  `rayon_path` (« PARENT › SOUS-RAYON ») — chip bleu ciel pour les produits
  rangés dans un sous-rayon, vert pour les produits directs du rayon.

## 2026-11-05 — ✨ Boutons : effet « slide de couleur » au survol

- `components/shadcn/button.tsx` et `components/ui/Button.tsx` (legacy) : la
  couleur de hover ne fond plus, elle **glisse de gauche à droite** via un
  `::before` animé en `translate-x` (`-101%` → `0`, 300 ms ease-out), placé
  derrière le contenu (`isolate` + `before:-z-10`). Couleur finale identique
  à l'ancien hover par variante (default→emerald-700, destructive→red-600,
  outline→emerald-50, ghost→slate-100, primary→emerald-500…). La variante
  `link` est exclue (pas de fond). `motion-reduce` désactive l'animation.
  Impact visuel uniquement, aucun changement d'API.

## 2026-11-04 — 🛡️ Journal de caisse : totaux masqués aux profils non autorisés

- `Profile.can_view_cash_totals` passé à `False` pour les rôles CAISSIER et
  VENDEUR (4 profils) — la migration `0252` l'avait activé partout par défaut.
  Le garde existant (`canViewCashTotals` → `JournalCaisseStats` → `null`) masque
  désormais les cartes Ventes nettes / Espèces à justifier / Paiements mobiles /
  Banque pour ces comptes. Effet à la prochaine connexion (flag lu au login).

## 2026-11-04 — 🧾 Journal de caisse : colonnes décalées corrigées

- `JournalCaisseTable` : le wrapper `overflow-x-auto overflow-y-clip` du `Table`
  shadcn créait un second conteneur scrollable imbriqué — Chrome mettait alors
  en page le `<thead>` sticky dans un contexte de largeur différent du `<tbody>`
  (titres décalés à droite des cellules). Wrapper neutralisé
  (`overflow-x/y-visible`, scroll sur le conteneur parent comme avant la
  standardisation) + `sticky top-0 bg-slate-100` sur chaque `<th>` (pattern
  `SalesTable`).

## 2026-11-04 — 🧹 Consultation ventes : section tranche horaire supprimée

- Bloc « Vérification par Tranche Horaire » retiré de la page Ventes, avec le
  `SalesQuickStats` qu'il alimentait (composants supprimés, clés i18n fr/en
  retirées). La carte du tableau passe en `flex-1 min-h-0 flex-col` : le tableau
  remplit la hauteur, défile en interne (en-tête sticky) et la pagination reste
  épinglée en bas. L'endpoint `caisse_par_tranche_horaire/` est conservé — il
  sert au rapport « CA par Période » du Centre de Rapports.

## 2026-11-04 — Étiquettes produits : impression native TSPL via QZ Tray

- Frontend uniquement : `qzPrinter.ts` conserve une imprimante étiquettes dédiée
  (`qz_label_printer_name`). Un override ne se replie jamais sur l'imprimante
  ticket ni sur celle par défaut ; le comportement ESC/POS sans override reste inchangé.
- `utils/escpos/labelTspl.ts` génère SIZE/GAP/TEXT/BARCODE CODE128 ou DMATRIX
  natif (ECC200), formats 40×20 et 30×15 mm à 203 dpi et copies PRINT natives.
- `utils/print/printLabelSmart.ts` et `SimplePrintLabelsModal.tsx` réutilisent
  la queue finale (quantités et sélection), avec secours sur le flux HTML existant.
  Sans imprimante dédiée configurée, le navigateur s'ouvre toujours sans attente QZ.
- `settings/PrintingTab.tsx` : second sélecteur persistant, liste QZ partagée,
  désactivation explicite pour revenir au navigateur ; traductions fr/en dans
  `pharmacy_settings.json` et `labels.json` (clé plate `print.tspl_success`
  pour préserver la chaîne historique `print`). Aucun changement backend/caisse.
- Validation automatisée à lancer par l'agent principal : commande TypeScript
  refusée par les permissions du sous-agent. Test matériel Hoin restant nécessaire.

## 2026-11-04 — 🔒 Sudo : session désactivée sur la facturation

- `useSudo` ignore la session silencieuse sur `/app/facturation*` : le compte
  y est parfois partagé entre vendeurs — le 2e vendeur aurait hérité de la
  validation du 1er (fausse attribution). La modale revient donc à chaque
  action protégée au comptoir (hash filtré ~300ms conservé) ; les autres
  modules (caisse, stock, avoirs…) gardent la fenêtre silencieuse.

## 2026-11-04 — 🔒 Sudo : session liée à l'opérateur (fix attribution)

- La clé de cache devient `sudo_ok:{opérateur}:{validateur}:{perms}` — sur un
  poste partagé, les validations d'un opérateur ne profitent plus au suivant
  après changement de compte (fini l'attribution croisée d'audit). La map
  frontend est pareillement scopée par `user.id`. Le mot de passe n'est
  toujours jamais stocké.

## 2026-11-04 — ⚙️ Sudo : TTL de session configurable

- `InvoiceSettings.sudo_session_minutes` (IntegerField, défaut 10, `0` =
  session désactivée) — migration `0286`. Le backend lit le réglage à chaque
  appel ; `useSudo` applique le même TTL côté client (marge 30 s). Réglage
  dans Paramètres → Impression → bloc Multi-POS, sous « Mot de passe
  validateur ». i18n fr/en.

## 2026-11-04 — ⚡ Sudo : « session validateur » de 10 minutes

- `sudo_utils.py` : après une validation réussie, `sudo_ok:{user}:{perms}` est
  posé en cache Redis (TTL 10 min). Un nouvel appel portant le même
  `validated_by_id` **sans mot de passe** passe sur hit de cache — la
  vérification granulaire de permission reste appliquée à chaque fois.
- `useSudo.ts` : mémorise le `validatorId` par permission (9 min côté client,
  jamais le mot de passe) → `requireSudo` tente l'action directement ; si le
  backend répond « Mot de passe requis » (session expirée), la modale s'ouvre
  en repli transparent. Effet : 1 mot de passe par fenêtre de 10 min au lieu
  d'un par action protégée.

## 2026-11-04 — ⚡ Sudo : fin du « moulinage » à la validation

- `sudo_utils.py` : la validation par mot de passe seul testait `check_password`
  (~300ms) sur **chaque utilisateur actif** avant de trouver le validateur —
  plusieurs secondes sur les postes à beaucoup d'utilisateurs. Les candidats
  sont désormais pré-filtrés côté ORM : superusers + utilisateurs dont le
  profil porte la permission requise (`profile__<perm>`). Identique au
  comportement (un validateur sans la perm échouait ensuite de toute façon),
  mais une seule requête SQL + ~1 hash au lieu de N.

## 2026-11-04 — 📊 Dashboard : taux de marge incohérent corrigé

- La carte « Marge brute (jour) » affichait `marge(HT) / CA(TTC)` = 29,8%
  pendant que le tableau P&L affichait `marge / CA(HT)` = 33,7% pour la même
  journée. Le backend expose désormais `margin_today_pct` (convention HT, comme
  `marges_pct` du chart) dans `stats` et `stats_heavy` ; la carte l'utilise
  (repli sur l'ancien calcul si absent). `useDashboard.ts` : champ typé.

## 2026-11-04 — 🖨️ Caisse : impression ticket sans modale

- `useCaissePayment.ts` : quand `auto_print_ticket` est actif, le ticket part
  directement via `printTicketSmart` (ESC/POS/QZ Tray) — **plus de modale**
  d'aperçu après encaissement. La modale ne s'ouvre que si l'impression
  silencieuse échoue (secours : l'auto-print de la modale retente alors le
  flux navigateur/iframe avec le DOM du ticket). Toast « Ticket envoyé à
  l'imprimante » sur succès. Réglage désactivé → aperçu inchangé.

## 2026-11-04 — 🧹 i18n : nettoyage fallbacks FR + namespaces dupliqués

- **~580 `defaultValue` FR supprimés** dans `t()` sur tout `src/` (facturation,
  caisse, commandes, produits, dashboard, avoirs, hooks, settings, printing,
  sales, users, challenges, loyalty, utils, services…). Divergences conservées
  volontairement : quand la valeur JSON diffère du fallback, le JSON gagnait
  déjà l'affichage — retirer le fallback aurait changé le texte visible.
- **~90 clés i18n ajoutées** fr+en (cas où le `defaultValue` était la seule
  traduction) : facturation, cash_closings, stock (avoirs.details, inventaire
  .merge), caisse (bulk_cancel_sudo, load_pending_error), common, products,
  dashboard, reports, pharmacy_settings (postes_vente.*, labels/placeholders
  phone2), labels, sales, providers, auth (licence.sudo_*), monthly_report.
- **Déduplication namespaces** : 16 remplacements vers `common:*` (challenges
  delete/loading, maintenance/labels cancel, telegram refresh, facturation
  common.pay/receipt…) ; 4 clés EN manquantes ajoutées (common messages.
  load_error, pagination.page/of, facturation payment.point_de_vente_label).
  Doublons/orphelins inventoriés, non supprimés par prudence.
- **Namespace `clinical` réparé** : déclaré dans `i18n.ts` mais `clinical.json`
  absent → 404 au chargement et alertes d'interaction en clés brutes. Créé
  `fr/en/clinical.json` (alerts.gravities.*, products_label, to_watch) +
  `ClinicalAlerts.tsx` pointe désormais sur `clinical:`.
- **Namespace `inventory` fantôme** : `t('inventory:messages.delete_confirm')`
  (ns jamais déclaré) → raccordé à `stock:inventaire.delete_confirm_named`
  (clé créée fr/en, conserve l'interpolation du nom).
- **Divergences notables conservées** (à revoir un jour) : `common:actions`
  (clé = objet JSON dans common — le code l'utilise comme chaîne dans
  Transformations), `common:currency_symbol` ('F' vs 'FCFA' ×~15), labels
  orphelins `common:messages.internal.*` et `clients:hints.*` (fr seul,
  inutilisés), `translation.json` vide non référencé.
- Vérifié : JSON 100% valides fr/en, `tsc --noEmit` 0 erreur, eslint ciblé
  propre. Reste ~145 `defaultValue` = gardes volontaires (divergences +
  templates dynamiques + paramètres non-i18n).

## 2026-11-03 — Nettoyage des fallbacks i18n de facturation

- `frontend/frontend/src/components/facturation/` : suppression de 21 fallbacks
  redondants avec les traductions FR existantes (en-tête, paiement, confirmation,
  ventes en attente et dialogue de stock), paramètres d'interpolation conservés.
- `public/locales/{fr,en}/facturation.json` : ajout de six clés manquantes
  (mode Zenith, thèmes et confirmation de vente hors stock), puis suppression
  de leurs six fallbacks dans `FacturationHeader` et `FacturationLeftPanel`.
- Le fallback divergent `client.apply_reward_button` et le fallback vide de
  description des ventes en attente sont conservés. Validation automatisée
  à relancer : commande Node refusée par les permissions du sous-agent.

## 2026-11-03 — 🔧 Correctifs post-revue + nettoyage lint

- `commande-produits/cheaper-suppliers` : repli sur `commande__fournisseur_nom`
  quand le fournisseur lié est NULL (le badge affichait un prix sans nom).
- `useCaisseSession` : `sessionInitialized` en `finally` — une erreur
  `mes_actives/` ne bloque plus l'UI sur un chargement infini, et le prompt
  « ouvrir une caisse » n'apparaît toujours pas sur des données incomplètes.
- `StockAdjustmentModal` : basculer entre « Valeur » et « Écart ± » réinitialise
  les saisies (fini le submit bloqué par une valeur stale de l'autre mode).
- `AUDIT_UX.md` déplacé vers `docs/AUDIT_UX_2026-11-03.md` (nommage daté).
- Lint : 22 erreurs préexistantes corrigées (imports/vars/args inutilisés dans
  `ReconditionnementModal`, `UserSessionsShadcn`, `CashForceClosePanel`,
  `ChallengeFormModal`, `ClientMergeModal`, `MessagingCenter`, `ClientSection`,
  `HelpFaq`, `HelpOverview`, `HelpVideos`, `PromisTable`, `useMultiCaisse.test`,
  `useCommandeTotals` (`selectedCommande` → `_selectedCommande`),
  `loyaltyService`, `recentProducts` (fonction morte), `printHelpers.test`
  (espaces irréguliers → escapes unicode identiques), `responsive.spec`).
  `npx eslint .` : **0 erreur** ; tsc OK ; 38 tests vitest ciblés OK.

## 2026-11-03 — ⚡ Audit UX P2 : commandes & produits

- **Commandes** : bouton « Marquer envoyée » (export CSV + passage PREP→ATT en
  une action, `CommandeForm`) ; export désactivé tant que la commande n'est
  pas sauvegardée (le modal retournait `null` → clic mort) ; sélecteur
  fournisseur remplacé par un combobox avec recherche (F4 focalise l'input).
- **Ajustement stock** : mode « Écart ± » dans `StockAdjustmentModal` —
  saisie d'un delta avec résultat calculé avant validation (payload absolu
  inchangé, résultat < 0 bloqué).
- **Fiche produit** : sections repliables dans `ProduitFormModal` — sections
  avancées fermées par défaut, auto-ouverture en édition si renseignées.

## 2026-11-03 — Réception : écarts commandé/reçu (`quantity_received`)

- `CommandeProduit.quantity_received` (IntegerField null/blank, ≥ 0, migration
  `0285`) : quantité réellement reçue par ligne ; `null` = non saisi → la
  clôture retombe sur `quantity` (comportement inchangé).
- `cloture_mixin.py` : lots `StockLot`, PMP/coûts, `received_qty_by_product`,
  mouvements de stock, paiement auto « paye_a_la_cloture » et
  `transformations_disponibles` utilisent `quantity_received ?? quantity`.
  Ligne à `quantity_received=0` sans UG : aucun lot ni mouvement créé.
  `annuler_reception` applique le même repli pour retirer ce qui fut reçu.
- `quantity_received` exposé en PATCH via `commande-produits/{id}/`
  (serializer `__all__`, `partial_update` existant). Type TS ajouté dans
  `src/types/procurement.ts`.

## 2026-11-03 — Dialogues natifs : génériques et configurations des rapports

- `frontend/frontend/src/components/GenericsManager.tsx` : trois confirmations
  navigateur remplacées par `useConfirm` (association et forçage en warning,
  suppression de lien en danger), sans changer les requêtes métier.
- `frontend/frontend/src/components/dashboard/reports/ReportFilters.tsx` : saisie
  du nom de configuration dans une modale shadcn Dialog + Input, validation par
  Entrée et annulation sans sauvegarde. Réutilisation exclusive des clés i18n
  existantes ; aucun fichier de traduction ni test modifié.
- Audit : deux prompts WhatsApp restent dans `CaisseCentralisee.tsx` et
  `hooks/useFacturationActions.ts` ; ils demandent une saisie, pas un oui/non,
  et nécessitent un câblage dédié aux modales de ticket.

## 2026-11-03 — ✨ Avoirs : lots d'une autre provenance signalés

- `AvoirsLotModal` : les lots sont désormais partitionnés — lots du fournisseur
  choisi (match `fournisseur` id ou `fournisseur_nom`) en premier, lots d'une
  autre provenance dans une section ambrée « Lots d'une autre provenance »,
  lignes grisées avec le nom du fournisseur d'origine (ou « Provenance
  inconnue »). Restent sélectionnables (lots legacy sans lien fournisseur)
  mais visuellement distingués — fini le retour silencieux au mauvais
  fournisseur. Props `fournisseurId`/`fournisseurName` depuis `Avoirs.tsx`.
- i18n `stock:avoirs.avoirs_lot_modal.{other_suppliers,unknown_supplier}` fr/en.

## 2026-11-03 — ⚡ Audit UX P1 : câblage réglages + corrections diverses

- **`centralized_cash_register` désormais réel** : `useMultiCaisse` lit le réglage
  `invoice-settings` (était forcé `true` en dur). Migration `0284` : défaut `True`
  + `RunPython` alignant les bases existantes (elles tournaient déjà en centralisé
  forcé) — comportement préservé, l'admin peut désormais opter pour le mode
  « vendeur encaisse au comptoir ». Sudo non-centralisé : la modale demande
  désormais `can_cash_out` (exigé backend) au lieu de `can_validate_sales`.
- **Avoirs fournisseur** : sélecteur `type_avoir` (PERIME/AVARIE/NON_FACTURE/
  ERREUR/AUTRE) dans `AvoirsForm` — avant : toujours `AUTRE` dans le payload
  malgré le défaut PERIME du store. Les 7 `window.confirm` natifs remplacés par
  `useConfirm`/`ConfirmDialog` + confirm danger avant annulation de déchargement.
  `Avoirs.test.tsx` enveloppé dans `ConfirmProvider`.
- **`auto_print_ticket`** : champ `InvoiceSettings` (défaut False) + toggle
  Paramètres → Impression ; impression auto à l'ouverture du ticket caisse.
- **Fermeture de poste caisse** : bouton Imprimer (iframe du récap) + billetage
  facultatif via `CashBreakdownModal` avec écart dans `ClosingReportModal`.
- **Ouverture caisse** : proposition de la modale de choix une fois par
  utilisateur/onglet à l'arrivée sur `/app/caisse-centralisee` (la prop
  `autoOpen` existante ouvrait le poste sans confirmation — non utilisée).
- **Réception rapide commandes** : toggle Zap dans `CommandeProductToolbar` —
  Enter traverse qté → lot → péremption → recherche (persisté localStorage).
- **`bulk_refresh` dédupliqué** : le refresh F9 horodaté (< 15 s) saute le
  second appel dans `completeSale` (`useSaleCompletion.ts`, `stockCheckedAt`).
- **Import produits** : le mot de passe est demandé au clic « Importer » de la
  modale (après choix du fichier) au lieu d'avant l'écran
  (`ImportProductsModal.requireConfirm`, `ProduitShadcn`, `ProduitPageModals`).
- Vérifié : eslint 0 erreur, `tsc --noEmit` 0 erreur, vitest Avoirs/Commandes/
  useMultiCaisse 14/14, migrations 0284 appliquée, `makemigrations --check`
  propre, locales JSON valides.

## 2026-11-03 — Caisse : ticket automatique, rapport imprimable et proposition de session

- `InvoiceSettings.auto_print_ticket` (défaut `False`) et toggle dédié dans
  `PrintingTab.tsx` ; `useInvoiceSettings.ts` et `CaisseTicketPreviewModal.tsx`
  déclenchent le flux QZ/fallback existant une seule fois à l'ouverture du ticket,
  sans masquer l'aperçu.
- `ClosingReportModal.tsx` : impression du récap visible via le helper iframe,
  billetage facultatif via `CashBreakdownModal`, total compté et écart si le
  théorique est disponible et non masqué. Comptage indicatif, non enregistré ;
  aucune modification du flux de fermeture.
- `CaisseCentralisee.tsx` / `hooks/caisse/useCaisseSession.ts` : proposition du
  choix de caisse après initialisation, une fois par utilisateur/onglet (sessionStorage),
  sans ouvrir le poste avant confirmation. La prop `autoOpen` existante n'est pas
  utilisée car elle ouvrait directement le poste lorsqu'une seule caisse était libre.
- Traductions `caisse` et `pharmacy_settings` fr/en.
- À terminer par l'agent principal : génération/application de migration Docker,
  validation JSON et contrôles TypeScript/tests (commandes refusées au sous-agent
  en arrière-plan faute de préautorisation).

## 2026-11-03 — Réception rapide des commandes fournisseur

- Toggle shadcn avec icône Zap dans `CommandeProductToolbar.tsx`, état actif et
  infobulle traduits (`orders:product_table.quick_reception` et
  `quick_reception_tooltip`, fr/en).
- Préférence `quickReceptionMode` dans `useCommandesStore.ts`, persistée sous
  `zenith_cmd_quick_reception` (stockage indisponible toléré).
- `useCommandeProductLines.tsx` : navigation rapide quantité → lot → péremption
  → recherche ; Tab et Ctrl+flèches suivent également ce parcours (retour inverse
  cohérent). Prix/UG restent modifiables, parcours complet et focus initial conservés.

## 2026-11-03 — ⚡ Audit UX P0 : 6 frictions corrigées

- **Sudo à chaque vente → réglable** : `InvoiceSettings.require_validator_password`
  (Boolean, défaut `True` = comportement inchangé) — migration `0283`.
  Quand désactivé, la modale sudo d'identité est sautée en caisse centralisée
  (`useFacturationState.ts`) ; le backend n'exigeait de toute façon aucune
  permission pour une vente standard — remise/prix/retour/stock négatif/montant
  nul gardent leurs validations dédiées. Toggle dans Paramètres → Impression
  (visible si caisse centralisée cochée), i18n `pharmacy_settings` fr/en.
- **`Enter` = 1er résultat** en recherche produit facturation : sans sélection
  active, Enter ajoute le premier résultat au lieu de ne rien faire
  (`useFacturationSearch.ts`).
- **Clôture commande : 3 modales → 1** : warnings péremption + vente à perte +
  confirmation regroupés en une seule modale listant les deux problèmes
  (`useCommandeHandlers.ts`). Clés `messages.close_warnings_*`/`section_*` fr/en.
- **Annulation de réception** : ajout d'une confirmation `danger` avant le sudo
  (l'action supprime les lots créés — `useCommandeHandlers.ts`).
- **Raccourcis commandes implémentés** : les hints F2/F4/Ctrl+A affichés dans
  `CommandeForm` n'avaient aucun handler — `useCommandeKeyboard.ts` câble
  F2 → focus recherche produit, F4 → focus fournisseur (ref désormais branchée
  sur le Select), Ctrl+A → sélection des lignes (hors champs texte).
- **Transfert de lignes** : toast de succès (`orders:messages.transfer_success`)
  + ouverture automatique de la commande créée en édition
  (`useCommandeProductLines.tsx`, `useCommandesState.tsx`,
  `TransferCommandeModal.tsx` — fallback prix catalogue sur lignes à 0).
- Vérifié : eslint propre, `tsc --noEmit` 0 erreur, vitest Commandes 6/6,
  migration appliquée, `makemigrations --check` propre, locales JSON valides.

## 2026-11-03 — 🔍 Audit UX « simplicité / praticité / fiabilité » (lecture seule)

- Cartographie des parcours vente/caisse, commande fournisseur, inventaire/stock
  (comptage des clics). Rapport complet : **`AUDIT_UX.md`** (recommandations P0/P1/P2).
  Verdict : fiabilité forte (idempotence, verrous, audit,
  autosave, PDA offline), praticité correcte (clavier POS, Ctrl+K, hubs),
  **simplicité = maillon faible** (cascades de modales, sudo systématique).
- Frictions majeures relevées : sudo `can_validate_sales` à chaque vente ;
  clôture commande = jusqu'à 4-5 modales ; réglage `centralized_cash_register`
  mort (`useMultiCaisse.ts:25` forcé `true`) ; hints F2/F4/Ctrl+A affichés sans
  handlers (`CommandeForm.tsx:228-233`) ; annulation de réception sans confirm ;
  `Enter` ne sélectionne pas le 1er résultat en facturation ; avoir fournisseur
  sans sélecteur de type ; ajustement stock = 3 modales ; pas de billetage ni
  d'impression à la fermeture de poste caisse.

## 2026-11-03 — ✨ Dupliquer une ligne de commande (multi-lots)

- `duplicateCommandeProduit` (hook) : clone la ligne sans `id` ni
  `lot`/`date_expiration`, insérée juste en dessous, focus+scroll sur le
  champ lot — cas d'usage : même produit reçu en plusieurs lots.
- Bouton `Copy` (émeraude) dans les actions de ligne (hover), chaîne
  props hook → useCommandesState → CommandeForm → Table → Row.
- i18n `orders:product_table.duplicate_line` fr/en.

## 2026-11-03 — ✨ Numéros de ligne stables au tri (rang chronologique)

- `CommandeProductTable` : `chronoRank` = rang par id (ordre de saisie),
  passé en prop `lineNumber` à la row — le n° suit la ligne, pas la
  position affichée. Tri par nom/stock : `03` reste `03`.

## 2026-11-03 — ✨ Badge « moins cher ailleurs » en saisie commande

- `commande-produits/cheaper-suppliers/?ids=` : nouveau GET — pour chaque
  produit, le fournisseur au min(`price_cost`) sur les commandes CLOT.
- `CommandeProductTable` : fetch par lot d'ids + `cheaperFor()` (badge
  seulement si autre fournisseur ET prix < prix saisi).
- `CommandeProductRow` : badge émeraude « ↓ Fournisseur prix » devant le
  nom. i18n `product_table.cheaper_tooltip` fr/en.

## 2026-11-03 — ✨ Numéros de ligne dans la saisie commande

- `CommandeProductRow` : badge `01`, `02`… devant le nom produit —
  repère de position stable (ordre chronologique garanti par
  `ordering=['id']`).

## 2026-11-03 — ✨ Reprise de saisie commande : repère sur la dernière ligne

- `useCommandeProductLines` : chaque édition mémorise la ligne
  (`localStorage` par commande, clé `zenith_cmd_last_line_{id}`).
  À la réouverture du brouillon : scroll fluide sur cette ligne + flash
  ambre ~2,6s (classes existantes du scanner). Fallback produit-id pour
  les lignes non encore sauvegardées.

## 2026-11-03 — 🐛 Prix d'achat édité à la commande non propagé au lot/PMP

- `useCommandeProductLines` : `price_cost` (coût réel lu par le lot et le
  PMP à la clôture) restait figé au `cost_price` produit initial — éditer le
  champ "prix d'achat" (`price`) ne le mettait jamais à jour. Désormais
  `field === 'price'` → `price_cost = price`. Constat commande #112 :
  lignes avec price≠price_cost → lots créés au vieux coût.

## 2026-11-02 — 🐛 Transfert fournisseur : prix de vente perdu + risque d'écrasement

- `commande_produits.py` `perform_create` : `selling_price` était
  `.pop()`é du validated_data → la ligne créée via POST unitaire (transfert,
  quick-add) gardait 0. Maintenant `.get()` : la ligne conserve son prix.
  Et garde `> 0` : une ligne à 0 envoyée n'écrase plus le prix catalogue
  du produit (bug latent : transfert d'une ligne à 0 → produit.selling_price=0).
- `TransferCommandeModal` : fallback sur le prix catalogue produit quand la
  ligne source n'a pas de prix de vente.

## 2026-11-02 — 🐛 Lignes de commande ET d'inventaire : ordre chronologique

- `LigneInventaire` idem : ajout de `ordering = ['id']` dans Meta.

## 2026-11-02 — 🐛 Lignes de commande : ordre chronologique garanti

- `CommandeProduit` n'avait pas de `Meta.ordering` → à la réouverture d'un
  brouillon, les lignes revenaient dans l'ordre interne de la DB, pas
  chronologique — perte de position dans les longues saisies. Ajout de
  `ordering = ['id']` (l'id auto-incrémenté = ordre de saisie).
- Tri « chrono » du frontend : les lignes sans id (non sauvegardées)
  passaient en tête `(a.id || 0)` ; elles vont désormais en fin de liste
  (`?? MAX_SAFE_INTEGER`) — ce sont les plus récentes.

## 2026-11-02 — 🐛 Audit sudo : 2 autres `*_by` enregistraient l'opérateur

- Revue des ~30 sites `validate_sudo_mode` : suppression produit
  (`produits.py` `perform_destroy`) et suppression groupée
  (`produit_actions/bulk_ops.py` `bulk_delete`) enregistraient
  `deleted_by = request.user` au lieu du `validation_user` retourné —
  corrigés (validateur sudo, repli user connecté sans sudo).
- Déjà corrects : `fournisseurs.deleted_by`, `avoirs.stock_decharge_by`/
  `cancelled_by`, `inventaire.validated_by`, annulation facture
  (`sales_actions`, `bulk_actions`) qui loguent le validateur.
- Volontairement inchangés : `MouvementStock.user`, `MouvementCaisse.user`,
  logs d'audit = l'opérateur qui saisit (le validateur est déjà tracé par
  l'audit sudo de `sudo_utils`).

## 2026-11-02 — 🐛 Clôture commande : `closed_by` = validateur sudo

- `cloture_mixin.py` : `closed_by` enregistrait toujours `request.user`
  (opérateur connecté) même quand un tiers validait la clôture via sudo
  (ex. pharmacien). Désormais `closed_by = _validation_user` retourné par
  `validate_sudo_mode` (repli sur request.user sans sudo). Le validateur
  réel est l'autorisant — la trace doit le refléter. Les logs sudo/audit
  des deux rôles existaient déjà via sudo_utils.

## 2026-11-02 — ✏️ Prix des lots éditables (correction d'erreur de saisie)

- `serializers/products.py` : `StockLotUpdateSerializer` débloque
  `price_cost` + `selling_price` en PATCH (quantités toujours figées —
  un écart se corrige par ajustement). Les champs modifiés sont déjà tracés
  par log_audit.
- Onglet Lots de ProduitShadcn : nouvelle colonne « Prix Vente », et en mode
  édition les prix achat/vente deviennent des inputs (à côté du n° de lot et
  de la péremption déjà éditables). i18n `lots.selling_price` fr/en.
- Permet de corriger un prix saisi par erreur à la réception avant la vente.

## 2026-11-02 — 🐛 Prix de vente du lot ignoré à la clôture de commande

- `views/commandes/cloture_mixin.py` : le `StockLot` créé prenait toujours
  `produit.selling_price` — le `selling_price` saisi sur la ligne de commande
  était ignoré (seuls `price_cost` effectif et `date_expiration` étaient
  propagés). Le lot utilise désormais `item.selling_price` (fallback produit
  si vide/0). Ne s'applique qu'aux nouvelles réceptions — les lots existants
  conservent leur prix.
- Rappel : `price_cost` du lot = coût effectif (payé dilué par les UG), pas
  le prix brut saisi — voulu pour le calcul de marge/PMP.

## 2026-11-02 — 🏷️ Numéros de lot plus courts : `CMD{id}-{position}`

- Clôture de commande : le lot auto passait de `CMD{commande.id}-{item.id}`
  (ex. `CMD1542-8934`, jusqu'à ~17 car.) à `CMD{commande.id}-{position:02d}`
  (ex. `CMD1542-03`) — position de la ligne dans la commande. Court pour
  tickets/étiquettes, toujours unique (id commande + rang), trace commande
  conservée. Uniquement les nouvelles réceptions — les lots existants
  gardent leur numéro. `views/commandes/cloture_mixin.py`.

## 2026-11-02 — 🔒 Écritures liées : modification/suppression bloquées

- Risque : modifier une écriture générée (achat commandes, vente, caisse,
  mouvement stock, dotation immo…) créait une discordance avec le document
  source. `EcritureComptable.est_liee` : FK métier (`facture`, `commande`,
  `paiement`, `paiement_fournisseur`, `avoir_client`, `mouvement_caisse`),
  `dotations_amortissement`, ou référence auto `MST-`/`IMMO-` (générées par
  signal sans FK dédiée).
- Backend : `validate()` du serializer refuse PATCH/PUT sur écriture liée
  (400) ; `perform_destroy` idem pour DELETE ; `est_liee` exposé en lecture
  + prefetch `dotations_amortissement`.
- Frontend : tableau « Dernières charges » — cadenas + tooltip au lieu du
  crayon pour les écritures liées. i18n `locked_title` fr/en.
- Vérifié en shell : écriture `MST-` → PATCH 400 / DELETE 400 ; manuelle
  `PIECE_` → PATCH 200. Déployé `all`.

## 2026-11-02 — ✏️ Charges : édition des écritures + fix alignement

- Backend `serializers/accounting.py` : `EcritureComptableSerializer.update()`
  ajouté — en PATCH, les lignes sont remplacées (delete + recreate, même
  pattern que les avoirs) ; `validate()` tolère un PATCH sans `lignes`.
- `useAccounting` : mutation `updateEcriture` (PATCH `compta/ecritures/:id`).
- `ChargesTab` : crayon d'édition sur chaque ligne de « Dernières charges » →
  recharge l'écriture dans le formulaire (catégorie ou « autre », paiement,
  date, libellé, montant), bandeau ambre « Modification en cours » + bouton
  annuler, bouton submit passe en « Mettre à jour » (ambre).
- Fix décalage : libellés paiement raccourcis (« Espèces »/« Banque ») +
  `whitespace-nowrap` — le bouton ne passe plus sur 2 lignes.
- i18n fr+en : `charges_simple.{editing_banner,cancel_edit,edit_title,update}`.
- Vérifié : PATCH écriture OK en shell (lignes remplacées, totaux recalculés),
  eslint/JSON ok. Déployé `all`.

## 2026-11-02 — 💄 Refonte UI/UX onglet « Charges » (Comptabilité)

- `components/compta/Comptabilite.tsx` (`ChargesTab`) :
  - Emojis remplacés par des icônes Lucide (Building2, Zap, Users, Receipt,
    Wifi, Paperclip, Ellipsis ; Banknote/Landmark pour le paiement).
  - Moyen de paiement : boutons segmentés avec `role="radiogroup"`/`radio`
    au lieu d'un `<select>` avec emojis.
  - Récap comptable avant validation : « Débit 613000 Loyer • Crédit
    571100 Caisse » — l'utilisateur voit l'écriture qui sera créée.
  - Nouveau tableau « Dernières charges enregistrées » (6 dernières
    écritures débitant un compte 6x : date, libellé, compte, journal,
    montant) — feedback visuel immédiat des saisies.
  - État sélectionné des catégories enrichi (tuile icône + check),
    `cursor-pointer`, `aria-pressed`, `min="0"` sur le montant.
- i18n `accounting.json` fr+en : `charges_simple.{recap_debit,recap_credit,
  recent,recent_empty,col_account,col_journal}` ; emojis retirés de
  `payment_cash`/`payment_bank`.
- Fix accessoire : guard `tresoCompte`/`targetJournal` (2 erreurs tsc).

## 2026-11-02 — 🐛 Nom du logiciel (« ZENITH ») dans l'en-tête des exports

- Cause : beaucoup d'exports lisaient `PharmacySettings.pharmacy_name` en base
  (défaut `'ZENITH'`) alors que la source de vérité est la licence
  (`pharmacie_nom`, cf. `PharmacySettingsSerializer.get_pharmacy_name`).
- `utils/currency.py::get_pharmacy_name` devient licence-aware :
  `valider_licence_systeme().pharmacie_nom` > champ BDD (si ≠ 'ZENITH') >
  `DEFAULT_PHARMACY_NAME` / 'Ma Pharmacie'.
- Routés sur le helper : exports Excel compta (`services/compta_exports.py`),
  listing inventaire/stock (`stocks/inventaire/listing_excel.py`), créances
  (`ventes/creances.py`), rapport général mensuel (`rapports/excel_general.py`),
  en-têtes Telegram (`views/settings.py` ×5), rappels chroniques WhatsApp
  (`chronic_reminder_service.py`), rapports mensuels email/Telegram
  (`send_monthly_report.py`, `send_monthly_telegram_report.py`). Déjà OK
  via le helper : `rapports/finance.py`, `stocks/adjustments.py`,
  `telegram_service.py`, `email_service.py`.
- Test `test_settings.TelegramTestViewTest` : patch licence `NO_LICENCE`
  (le cache Redis partagé injecte la licence de dev dans les tests).

## 2026-11-02 — ✨ Compta étape 3c : immobilisations + amortissements

- `models/comptabilite.py` : `Immobilisation` (compte immo 2x + compte
  amortissement 28x, valeur/durée/résiduelle/mode de paiement, `montant_dotation`
  avec prorata temporis l'année 1) et `DotationAmortissement` (unique
  immo+année, lien écriture). Migration `0282_immobilisations`.
- Signal `generer_ecriture_acquisition_immo` (journal `IM`) : D compte_immo /
  C 571100 espèces, 521100 banque ou 404100 crédit fournisseur.
- `compta/immobilisations/` ViewSet : CRUD + `generer_dotation` (D 681100 /
  C compte_amortissement, anti-doublon unique_together, log_audit) +
  `generer_dotations_annee` en masse.
- Frontend : onglet « Immobilisations » dans Comptabilité — tableau
  valeur/dotation/cumul/VNC, bouton « Doter » par ligne + « Doter tout ».
  i18n `immos.*` fr/en.
- Vérifié : acquisition 12 M banque → D 245100 / C 521100 ; dotation prorata
  10/12 = 2 M → D 681100 / C 284510 ; migration appliquée, eslint/JSON ok.
- Reste : formulaire de création d'immobilisation UI (CRUD API seul pour
  l'instant), TAFIRE, validation expert-comptable de la liasse.

## 2026-11-02 — ✨ Compta étape 3a/3b : écritures avoirs, caisse, stock

- Migration `0281_ecriture_avoir_mouvement_links` : `EcritureComptable` gagne
  `avoir_client` + `mouvement_caisse` (SET_NULL, traçabilité).
- `signals_comptabilite.py` (tout tolérant aux erreurs, jamais bloquant) :
  - **AvoirClient validé** → journal `AV` : D 701100 (HT) + D 443100 (TVA) /
    C 411100 (TTC) — HT/TVA recalculés par ligne au taux de chaque ligne.
  - **MouvementCaisse** (création) → journal `CA`/`BQ` selon `mode_paiement` :
    remboursement d'avoir (motif « Remboursement avoir client ») → D 411100 /
    C trésorerie ; entrée diverse → D trésorerie / C 758100 ; sortie diverse →
    D 658100 / C trésorerie (571100 espèces, 521100 autres canaux).
  - **MouvementStock** (création) : `AJUSTEMENT` ± → 311000 ↔ 603100 au coût
    (pmp/cost_price) ; `RETOUR` lié à un avoir client → rentrée stock D 311000 /
    C 603100 ; `AVOIR` (retour fournisseur) → journal `AC` D 401100 / C 601100.
    ENTREE/SORTIE ventes-achats non doublonnées (déjà couvertes), 
    transformations non comptabilisées (v1). Helpers `_compte`/`_ecriture`
    factorisés.
- Vérifié en conteneur : avoir 119,25 → D 701100 100,00 + D 443100 19,25 /
  C 411100 119,25 ; remboursement espèces → D 411100 / C 571100 ; sortie OM →
  D 658100 / C 521100 ; ajustements ± et retour fournisseur OK. Migration
  appliquée, `makemigrations --check` propre, objets de test purgés.
- Reste étape 3c : immobilisations + dotations aux amortissements (nouveau
  modèle + UI).

## 2026-11-02 — ✨ Exports comptables étape 2b : Liasse OHADA

- `services/compta_liasse.py` : mapping comptes → lignes SYSCOHADA
  (bilan actif AD…BQ, passif CA…DR, compte de résultat TA…XE), soldes
  agrégés par préfixes, injection du stock physique (311000) et du résultat
  au passif (13) — cohérent avec l'action `bilan`.
- `type=liasse` sur `/api/compta/ecritures/export/` : Excel = 3 feuilles
  (ACTIF / PASSIF / COMPTE DE RÉSULTAT), PDF = 3 tableaux (A4 paysage).
  Bouton « Liasse » violet sur les onglets Bilan/Résultat. i18n fr/en.
- ⚠️ **Mapping v1 approximatif — à faire valider par un expert-comptable
  avant usage fiscal** ; écart actif≠passif possible tant que le périmètre
  des écritures n'est pas complet (étape 3 : avoirs, stock, amortissements).
- Vérifié : compute_liasse sur base dev (9/14/19 lignes, totaux calculés),
  endpoint 200 xlsx+pdf, eslint/JSON ok. TAFIRE : non implémenté (flux,
  chantier dédié).

## 2026-11-02 — 🐛 Export compta 404 : `format` est réservé par DRF

- `GET .../export/?format=excel` retournait 404 : `format` est le paramètre
  de négociation de contenu de DRF (`FORMAT_QUERY_PARAM`) → DRF cherchait un
  renderer « excel » et levait `Http404` avant d'atteindre l'action.
- Param renommé **`fmt`** côté endpoint et frontend (`useAccounting`).
- Vérifié via pipeline complet `as_view` : ecritures/grand_livre/fec/balance
  → 200 + `Content-Disposition`. Redéployé dev (backend + frontend rebuild).

## 2026-11-02 — ✨ Exports comptables étape 2 : FEC + grand livre général

- **`grand_livre`** (Excel/PDF) : toutes les lignes triées compte → date → pièce,
  solde progressif recalculé par compte, totaux débit/crédit. Onglet
  « Grand livre » l'exporte désormais à la place du journal à plat.
- **`fec`** : fichier des écritures comptables au format normalisé (texte plat,
  séparateur `|`, 18 colonnes, dates AAAAMMJJ, montants à virgule, CRLF —
  convention DGFIP adaptée OHADA ; comptes auxiliaires/devise vides car non
  gérés par le modèle). Nommé `FEC_<date_fin>.txt`, bouton « FEC » sur les
  onglets Grand livre / Achats / Charges.
- View : `_lignes_filters` mutualisé (dates + `journal_code`) ; collecteurs
  `_grand_livre_export_data` et `_fec_export_data` (lettrage préchargé).
  `type=fec` ignore le param format. Type/format invalides → 400.
- Vérifié : specs + fichiers générés en conteneur (FEC conforme à l'ordre des
  colonnes), endpoint 200 sur les 2 types, 400 sur type invalide, eslint ok.
- Reste : liasse OHADA/DSF + TAFIRE (nécessite le mapping comptes → lignes
  officielles), périmètre écritures étape 3 (avoirs, stock, amortissements).

## 2026-11-02 — ✨ Exports Excel/PDF des états comptables (étape 1)

- `services/compta_exports.py` : spec tabulaire commune (title/headers/rows/
  total) + rendu openpyxl et reportlab (paysage A4, en-tête pharmacie).
- `GET /api/compta/ecritures/export/?type=&format=&date_debut=&date_fin=&
  journal_code=` : 5 documents — `balance`, `resultat`, `bilan`, `tva`,
  `ecritures` (journal à plat, non paginé, filtrable par `journal_code`).
  Les données sont réutilisées depuis les actions existantes (`Response.data`).
- Frontend : `exportDocument` dans `useAccounting` (blob → `downloadBlob`),
  boutons Excel/PDF dans le header Comptabilité, onglet actif → type de doc
  (dashboard → compte de résultat, grand-livre/achats/charges → journal
  filtré). Masqué sur l'onglet Plan comptable. i18n `accounting:export.*`.
- Vérifié : génération des 5 docs × 2 formats en conteneur + appel méthode
  200, route résolue, eslint propre. tsc : erreurs pré-existantes inchangées.
- Reste (étapes suivantes) : FEC/export normalisé, liasse OHADA, TAFIRE,
  périmètre écritures (avoirs, stock, amortissements).

## 2026-11-02 — ♻️ Désindexation des artefacts non essentiels + purge historique

- **Cause racine des blocages de pull en pré-prod** : `frontend/frontend/dist/`
  (546 fichiers, build Vite) était versionné pour le hot-deploy `update.sh`
  → modifié localement sur les serveurs, il cassait chaque `git pull`.
- **Désindexés** (`git rm --cached`, fichiers locaux conservés) :
  `frontend/frontend/dist/`, `video-formation/out/` (mp4 214 Mo — sources
  Remotion conservées), `.gemini/` (doublon de `.devin/skills/`).
- **Conservés** : `backend/donnees mysql/` (154 Mo MyISAM — requis par
  `import_supplier_data.py` / seed base MQ via `SUPPLIER_DATA`), listings
  fournisseurs xlsx.
- `.gitignore` : exception `!dist/` retirée de `frontend/frontend/.gitignore`,
  ajout `video-formation/out/` et `.gemini/` à la racine.
- **`update.sh`** : le frontend n'est plus hot-deployé par `docker cp dist/` —
  rebuild de l'image via `docker compose -f docker-compose.prod.yml build
  frontend && up -d frontend` **uniquement si `frontend/` a changé** dans le
  pull (npm dans le builder Docker, serveur sans npm ; besoin d'accès registry
  npm le temps du build). `docs/agent/deploiement.md` mis à jour.
- **Purge de l'historique** (git filter-repo, `--invert-paths`) : les 3 chemins
  supprimés de tous les commits → force-push requis, et `git fetch && git
  reset --hard origin/main` sur CHAQUE checkout (serveurs, postes dev).

## 2026-11-02 — 🐛 Mises à jour pré-prod bloquées par dist/ (fix définitif)

## 2026-11-02 — 🐛 Mises à jour pré-prod bloquées par dist/ (fix définitif)

- Cause : `frontend/frontend/dist/` est un artefact de build **tracké** (copié
  en hot-deploy par `update.sh` → ne pas le désindexer). Sur le serveur il est
  souvent modifié localement (rebuild, fins de ligne, assets hashés non
  trackés) → tout `git pull` en merge avorte (« modifications locales
  seraient écrasées »). `update.sh` avait déjà le garde-fou, pas les autres.
- `update-app.sh`, `zenith-update.sh`, `update-client.sh`, `auto-deploy.sh` :
  ajout de `git checkout -- frontend/frontend/dist/` +
  `git clean -fdq frontend/frontend/dist/` avant le pull (même pattern que
  `update.sh`). `update-client.sh` gagne aussi `core.fileMode false`.
- `zenith-update.sh` : le `git pull … || true` qui masquait l'échec (mise à
  jour partielle silencieuse) affiche désormais l'erreur, conseille
  `git status` + `git checkout -- <fichier>` et sort en 1.
- Sur la pré-prod (une fois) : `git checkout -- frontend/frontend/dist/ &&
  git clean -fdq frontend/frontend/dist/ && git pull` pour débloquer et
  récupérer les scripts corrigés. `bash -n` OK sur les 5 scripts.

## 2026-11-01 — Liste utilisateurs compacte

- `UserListItem.tsx` : réduction des marges verticales et de l'avatar ; nom et email regroupés sur une ligne. Actions et droits inchangés.

## 2026-11-01 — Récap TVA DGI + onglet TVA

- `GET /api/compta/ecritures/rapport_tva/` : TVA collectée (443*) vs déductible
  (445*) par mois + net à reverser/crédit reportable. Vérifié sur dev.
- UI : onglet « TVA » dans Comptabilité (3 cartes totaux + tableau mensuel),
  query `rapportTva` dans useAccounting, i18n accounting.json fr/en.
  Backend + frontend déployés.

- `GET /api/compta/ecritures/rapport_tva/` : TVA collectée (443*) vs déductible
  (445*) par mois + net à reverser/crédit reportable. Vérifié sur dev.

## 2026-11-01 — Plan comptable SYSCOHADA complet

- Migration `0280_seed_plan_comptable_syscohada` : seed de 80 comptes
  SYSCOHADA révisés (classes 1-7, périmètre officine) — 91 comptes au total
  avec les 11 existants. Idempotent (`get_or_create`), reverse no-op.
  Déployé en dev ; appliqué automatiquement en prod via `migrate`.

## 2026-11-01 — Tableau commande responsive iPad : colonnes CIP/Stock/Rotation/PrixDev/TVA masquées sous lg (~400px gagnés). Frontend déployé.

## 2026-11-01 — 🐛 Date de péremption : propagation produit ↔ lots

- Bug : le statut « périmé » est calculé sur `StockLot.date_expiration` alors
  que la fiche produit édite `Produit.expire_date` — corriger la fiche laissait
  le lot périmé (stats, page Périmés, blocage transformations).
- `views/produits.py perform_update` : modifier `expire_date` du produit met à
  jour les lots qui avaient la même ancienne date (saisie erronée en réception) —
  les autres lots ne sont pas touchés ; compteur logué en audit.
- `views/stocks/stock_lots.py perform_update` : modifier `date_expiration` d'un
  lot resynchronise `Produit.expire_date` depuis le lot rayon le plus ancien
  (même règle que `transfer_to_shelf`).
- 3 lots à dates aberrantes repérés sur la base dev (2002, 2016, 2023) : à
  corriger via l'onglet Lots de la fiche produit — la resync est désormais
  automatique. Backend redéployé ; non committé.
- Extension : `CommandeProduit.date_expiration` (détail de commande) porte sa
  propre copie de la date — propagée dans les deux chemins de correction
  (`stock_lot__id__in` depuis la fiche produit, `commande_produit_id` depuis
  le lot). `LigneAvoir.date_expiration` volontairement non réécrite
  (historique d'un retour effectué). Backend redéployé.

## 2026-10-31 — Permissions sudo : regroupement UI + 2 trous de sécurité corrigés

- **Regroupement** (`usersMeta.ts`, `UserPermissionsTab.tsx`) : les 7 permissions
  protégées par un sudo (`can_cash_out`, `can_do_returns`,
  `can_sell_negative_stock`, `can_modify_price`, `can_do_remise`,
  `can_modify_invoice`, `can_validate_sales`) déplacées de la carte
  « Permissions spéciales » vers « Sécurité / Sudo » — toutes les actions sudo
  sont désormais visibles au même endroit. Rendu spécial `can_cash_out`
  (description + blocage rôle VENDEUR) factorisé via `renderPermission` commun.
- **`can_delete_product` appliqué côté serveur** : `perform_destroy`
  (`views/produits.py`, `PermissionDenied` si droit absent) et `bulk_delete`
  (`produit_actions/bulk_ops.py`) passent désormais par
  `validate_sudo_mode(..., permission_attr='can_delete_product')` — auparavant
  seul un gate client + modale mot de passe existait.
- **`can_cancel_promis` appliqué côté serveur** : `annuler_et_reintegrer` et
  `bulk_annuler` (`views/commandes/promis.py`) exigent la permission via
  `validate_sudo_mode` (auparavant aucun contrôle).
- **Promis.tsx** : `PasswordConfirmModal` (mot de passe propre seul) remplacé
  par `SudoValidationModal` avec `permission="can_cancel_promis"` — un
  superviseur peut autoriser l'annulation pour un autre utilisateur.
  `promisService` transmet `validated_by_id` + `sudo_password` ;
  `usePromisData.handleSudoConfirm(validatorId, password)` propage les erreurs
  au modal (détail serveur affiché) + état `sudoSaving`.
- Vérifié : py_compile conteneur, eslint/tsc OK, 45 tests
  (`test_sensitive_permissions` + `test_user_management`) OK. Non committé.
- `users/UserFormDialog.tsx` : hauteur fixe `h-[60vh]` sur la zone d'onglets
  (taille identique Informations/Menus/Permissions) et titre « Modifier
  l'Utilisateur — username » en édition. Frontend redéployé.

## 2026-10-31 — Client « CLIENTS DIVERS » créé à l'installation

- Migration `0279_seed_client_divers` : crée le client `CLIENTS DIVERS`
  (PARTICULIER, `is_loyalty_member=False`) une seule fois par base — il est le
  client sélectionné par défaut en facturation (`useFacturationClients`
  cherche « CLIENTS DIVERS » / « CLIENT DIVERS »).
- Contrôle `name__iexact` incluant les fiches soft-deletées (comme
  `0260_seed_defauts`) : une suppression par l'utilisateur reste définitive.
- Déjà présent sur la base dev (id 1) → migration appliquée en no-op ;
  `makemigrations --check` propre. Non committé.

## 2026-10-31 — ForcePasswordChange : bouton « Ignorer » en dev/local

- `auth/ForcePasswordChangeGuard.tsx` : bouton ghost « Ignorer (dev) » visible
  uniquement en `import.meta.env.DEV` ou sur localhost/127.0.0.1 (le frontend
  Docker est un build production). Efface le flag `must_change_password` du
  sessionStorage et recharge — couvre le cas du flag périmé après re-login ;
  sans effet si le flag backend est encore posé (le middleware continue de
  bloquer l'API). i18n `auth:force_change.skip_dev` fr/en.
- Frontend redéployé ; non committé.

## 2026-10-31 — Remise à zéro globale du stock (post-formation)

- `views/produit_actions/stock.py` : nouvelle action `POST /api/produits/reset_all_stock/`
  (détail=False, atomique). `validate_sudo_mode` + `is_superuser` exigé sur le
  validateur ; remise à zéro en masse des compteurs `Produit.stock` /
  `stock_reserve` (+ `version`) et des lots (`quantity_remaining` /
  `quantity_reserved` / `quantity_free_remaining`), obligations promis repassées
  en `stock_applied=False` (même logique qu'un ajustement absolu), une entrée
  `AuditLog` globale (produits/lots/unités, validateur) et broadcast
  `notify_stock_changed`.
- `ProduitShadcn.tsx` : bouton danger « Remise à zéro » dans le header →
  `useConfirm` (variant danger) puis `SudoValidationModal` via `useSudo`
  (sans `permission` → `verify_password` n'accepte que les superusers).
- `useProduitPage.ts` : `handleResetAllStock` (confirm → sudo → appel →
  invalidation `produits` + toast) ; `produitService.resetAllStock` envoie
  `validated_by_id` + `sudo_password`.
- i18n `products:reset_stock.*` fr/en.
- Vérifié : py_compile dans le conteneur, route résolue, requêtes d'agrégat
  OK sur la base dev (382 produits / 433 lots concernés), eslint + tsc OK.
  Non committé.

## 2026-10-31 — Coordonnées pharmacie : boîte postale, ville imprimée et RC à 25 caractères

- `models/settings.py`, migration `0278_pharmacy_post_box_and_register_length` :
  ajout de `post_box` facultatif (100 caractères) et registre de commerce porté
  de 20 à 25 caractères ; le champ `city` existant est conservé.
- `settings/GeneralTab.tsx`, contexte/types et traductions fr/en : saisie de la
  boîte postale dans les coordonnées et limite RC alignée sur le backend.
- `printing/PharmacyContactBlock.tsx`, `InvoiceTemplate.tsx`, `TicketTemplate.tsx`,
  `utils/escpos/ticketEscpos.ts`, `hooks/usePrint.ts`, `services/invoice_pdf.py` :
  boîte postale et ville sur tickets navigateur/ESC-POS et factures HTML/PDF ;
  valeurs absentes masquées, contenu PDF échappé et libellés BP/PO Box.
- Tests : `test_settings.py`, `test_document_language.py`,
  `PharmacyContactBlock.test.tsx` ; 22 tests backend et 5 tests frontend OK.
  Migration cohérente (`makemigrations --check --dry-run`), build Vite OK,
  assets `dist/` régénérés. ESLint ciblé : aucune erreur, un avertissement
  sur une directive existante dans `usePrint.ts`.
- Déployé sur Docker local uniquement : sauvegarde
  `backups/backup-20261031-074957.sql` (29,64 Mo), migration 0278 appliquée,
  frontend reconstruit et nginx rechargé, backend redémarré ; smoke test
  `/api/health/` OK. Aucun déploiement distant ; non committé.

## 2026-10-31 — Paramètres > Impression : imprimantes QZ Tray en menu déroulant

- `settings/PrintingTab.tsx` : le champ imprimante (input + datalist)
  devient un `<Select>` peuplé par `listPrinters()` après « Détecter ».
  Option vide = imprimante par défaut (fallback QZ `getDefault`) ; le nom
  sauvegardé reste sélectionnable même non détecté (imprimante éteinte).
- i18n : `labels.qz_printer_auto` fr/en ; `placeholders.qz_printer` retiré.
- Non committé ; eslint OK.

## 2026-10-31 — Avoirs clients : remboursement par canal (OM/MoMo…) + choix à la validation

- `models/audit.py` : nouveau champ `MouvementCaisse.mode_paiement`
  (défaut `especes`, migration 0277) — la sortie de caisse d'un avoir
  enregistre désormais le canal réel du remboursement.
- `views/ventes/client_credit.py` : `valider` accepte tout mode monétaire
  (`especes`, `om`, `momo`, `cheque`, `carte`, `virement` + modes
  personnalisés) ou `credit` (dépôt client, aucun mouvement) ; alias
  historique `cash` → `especes`. Avant : `'cash'` hardcodé côté UI —
  tout remboursement passait en espèces, donc décalage quand la vente
  avait été encaissée en OM (l'encaissement OM restait, la sortie
  tapait les espèces).
- `serializers/client_credit.py` : `suggested_refund_method` = mode le
  plus encaissé sur la facture d'origine (agrégé en Python via prefetch
  `facture_origine__paiements`, pas de N+1).
- Frontend : modale de validation avec select du mode pré-rempli
  (`ClientCreditsPage`) ; sélecteur « mort » retiré du formulaire de
  création (jamais envoyé au backend) ; journal de caisse filtre et
  affiche le vrai mode des mouvements (`MOUV-n` : `SORTIE · OM`).
- `tests/test_client_credit.py` : +4 tests (canal OM, dépôt crédit sans
  mouvement, mode invalide 400, mode suggéré dominant).
- Limites : la ventilation `details` du journal/clôture reste en brut
  encaissé (choix utilisateur) ; les mouvements manuels restent en
  espèces ; `refund_method` ne se splitte pas sur les paiements mixtes.
- Vérification : 11 tests backend OK (client_credit + caisse_integrity),
  eslint OK. `JournalCaisse.test.tsx` « displays totals » en échec
  pré-existant (identique avec les fichiers stashés). Non committé.

## 2026-10-29 — Alignement résiduel « sans lot » : dashboard + rapport mensuel

- `views/dashboard/core.py` : `stats` (CA/ventes/créances/top produits),
  `manager_stats` (CA mois) et `revenue_chart` basculés sur
  `factures_retenues()` — `is_active` + paiement complété pour VAL,
  cohérent avec les marges de l'étape 4.
- `views/rapports/base.py` : `_calculate_ca_stats`, `_calculate_ca_par_tva`,
  `_calculate_creances` et `_calculate_clients_pro` ventilent le divers via
  `collect_sales_records()` (lot `is_divers` OU fournisseur produit en repli)
  au lieu des seules allocations `stock_lot__is_divers`. CA TVA désormais
  net des remises ligne+globale, comme le module financier et l'Excel.
- `services/ventes_lots.py` : libellé fournisseur « Stock Inventaire »
  restauré pour les lots `LOT-INV*` sans aucun fournisseur (régression du
  camembert `repartition_ca`).
- `views/finance_stats.py` : `evolution_categories` exclut à nouveau la
  catégorie nulle (« Inconnu », id 0) comme avant.
- `rapport_mensuel` : 32 → 48 requêtes (~200 ms) — plusieurs collectes
  partagées mais périmètres différents ; inchangé côté contenu visible.
- Vérification : 75 tests backend OK (1 skip), tous les endpoints
  dashboard/finance/rapports en 200 via `measure_queries.py`. Backend
  redéployé ; non committé.

## 2026-10-29 — Perf : rapport général Excel sans N+1

- `views/rapports/excel_general.py` : stock par rayon et créances clients
  passés de boucles par ligne à des agrégats `GROUP BY` (2 requêtes chacun).
  `_collect_data` : 114 → 31 requêtes ; classeur complet : 155 → 59 requêtes
  (~0,6 s sur la base dev, profilé via `backend/profile_excel.py`).
- Résiduel connu : ~8 lookups PK `PharmacySettings` (locale/propriétés de
  modèles) et 2 requêtes Avoir — négligeables.
- Outils de mesure conservés : `backend/measure_queries.py` (requêtes/temps
  par endpoint) et `backend/profile_excel.py` (patterns SQL du rapport).
- Vérification : 75 tests backend OK (1 skip préexistant), classeur regénéré
  sans erreur. Non committé ; backend redéployé en dev.

## 2026-10-26 — Ventes « sans lot » : étape 4/4 (MarginService : dashboard + rapports mensuels)

- `services/margin_service.py` : `calculate_period_margin`,
  `calculate_period_margin_with_discounts` et
  `calculate_daily_margin_with_discounts` rebasées sur
  `collect_sales_records()` / `factures_retenues()` — signatures et clés de
  retour inchangées. Alignés automatiquement : dashboard (`stats`,
  `stats_heavy`, `manager_stats`, `revenue_chart`), `rapports/base.py`
  (`_calculate_margin`) et `margin_views` (`period_margin`, variance).
- Changements de périmètre assumés : factures `is_active` uniquement, paiement
  **complété** requis pour VAL (avant : tout paiement comptait), exclusion
  `is_divers` désormais par ligne de vente (avant : la facture entière pouvait
  être écartée), marge calculée sur le **CA HT net** de remises (avant : CA TTC
  × ratio global de remise). `ca_ttc_total`/`ca_ttc_net` = TTC net de remises ;
  `ratio_remise` conservé pour compatibilité.
- `tests/test_margin_service.py` : test réel de `calculate_period_margin`
  (alloué + sans lot au PMP, VAL sans paiement exclu) et dé-skip de
  `test_get_margin_variance_analysis` (lookup ORM obsolète supprimé).
- Hotfix post-déploiement : `total_remise` converti en `Decimal` (le Coalesce
  renvoyait un `int` sur queryset vide → 500 sur `stats_heavy`).
- Vérification : 75 tests backend exécutés (OK, 1 skip préexistant sur
  `get_products_with_anomalous_margins`, hors périmètre).
- Aucune migration ni modification des données métier ; non committé, non
  déployé. Les libellés dashboard (« Marge du jour ») affichent désormais la
  marge HT comme le module financier et le rapport Excel.

## 2026-10-26 — Ventes « sans lot » : étape 3/3 (Rapport général Excel)

- `views/rapports/excel_general.py` : synthèse, CA/marges journaliers et Top
  Produits basés sur `collect_sales_records()` : ventes sans allocation au PMP,
  allocations au coût du lot, remises ligne/globale et TVA par ligne. Factures
  actives VAL/PAY uniquement ; paiement complété requis pour VAL.
- CA conservé en TTC, marges et taux sur le HT (y compris le taux pondéré de la
  ligne total journalière et le taux pharmacie). Remises lignes désormais
  incluses dans les remises journalières. Top 50 : métadonnées produit chargées
  en une requête, plus de requête CIP par ligne.
- `services/ventes_lots.py` : indicateur `is_divers` (priorité au lot ; sans lot,
  repli sur le fournisseur du produit) pour ventiler pharmacie/divers sans
  perdre les ventes sans allocation.
- `views/rapports/excel_general_extra.py` : comparaison mois courant/précédent
  alignée sur les mêmes ventes, marges HT et filtres de factures.
- Base fiscale « marge administrée » alignée sur la marge HT calculée depuis
  les lots/PMP ; mode « droit commun » sur le CA HT net. Taux fiscaux et règles
  d'arrondi existants inchangés. Aucun changement des calculs achats, stock,
  dettes et clôtures de caisse.
- `utils_doclang.py` : libellés de synthèse et taux explicitement sur CA HT,
  en français et en anglais.
- `tests/test_finance.py` : ventes mixtes allouées/sans lot, coût lot distinct
  du prix produit, TVA, remises, factures exclues, paiements multiples,
  ventilation divers, cellules des classeurs fr/en, comparaison mensuelle,
  bornes de mois exclusives, période vide et bases fiscales marge/CA.
- Vérification : 90 tests backend exécutés (OK, 3 skips préexistants). Octobre
  dev : CA TTC 673 871 F, CA HT 652 935,44 F, marge HT 180 237,99 F, identique
  dans la synthèse, le détail journalier et la comparaison mensuelle. Classeur
  de 19 feuilles généré et relu sans erreur (~1,06 s pour collecte + génération
  + relecture sur la base dev).
- Les 3 étapes sont terminées. Aucune migration ni modification des données
  métier ; non committé, non déployé.

## 2026-10-26 — Ventes « sans lot » : étape 2/3 (Module financier)

- `services/finance_marges.py` : collecte et regroupements financiers basés sur
  `collect_sales_records()` (allocations au coût du lot, lignes sans allocation
  au PMP, remises ligne et globale, TVA par ligne). Bornes de journées complètes
  et regroupement mensuel dans le fuseau local.
- `services/ventes_lots.py` : filtre optionnel par queryset de factures et remise
  ligne exposée aux calculs de promotions ; appels existants inchangés.
- `services/finance_base_queries.py` : filtres communs des rapports (factures
  actives VAL/PAY, paiement complété obligatoire pour VAL), sans multiplication
  des lignes lorsqu'une facture possède plusieurs paiements.
- `views/finance_stats.py` : harmonisation des marges mensuelles/KPI, top produits,
  répartitions et évolutions par catégorie/fournisseur, analyses avancées,
  variation de marge, marge par produit et promotions. Taux sur CA HT, taux moyen
  annuel pondéré par le CA HT ; répartitions/évolutions de CA conservées en TTC.
  Cache KPI versionné pour ne pas réutiliser les anciens calculs.
- i18n `public/locales/{fr,en}/finance.json` : précision HT/TTC et coût moyen
  lots/PMP. `ModuleFinancier.test.tsx` : assertions de montants compatibles avec
  le séparateur de milliers affiché (point ou espace).
- Tests `test_finance_marges.py` : remises globales, sans lot, TVA simple/mixte,
  factures inactives, paiements non complétés/multiples, catégories rayon/groupe/
  forme, promotions, variations, fin de journée, période vide et requêtes bornées.
  Fixtures existantes : paiements explicitement complétés.
- Vérification : 80 tests backend exécutés (OK, 3 skips préexistants), 3 tests
  frontend OK. Octobre dev : CA TTC 673 871 F, CA HT 652 935,44 F, marge HT
  180 237,99 F ; collecte/regroupement 12 mois : 741 enregistrements, 6 requêtes,
  ~0,05 s (mesure dev, non représentative d'une grosse base de production).
- Aucun changement des données métier ni migration. Reste : étape 3 (Rapport
  général Excel).

## 2026-10-26 — ♻️ Ventes « sans lot » : étape 1/3 (rapports + stats fournisseur)

- Nouveau `api/services/ventes_lots.py` : collecte unique des ventes (allocations
  + lignes sans allocation au PMP, remises ligne et globale, CA HT, marge HT) —
  `collect_sales_records()`, `factures_retenues()`.
- Branché sur : `rapports/ventes_fournisseur_lots`, `rapports/top_selling_products`
  (« Produits les plus vendus » : ventes sans lot désormais incluses, filtre
  fournisseur avec repli sur le fournisseur du produit) et
  `statistiques/ca_par_fournisseur` (coût des ventes sans lot au PMP au lieu de
  0, marge = CA HT − coût HT, nouveau champ `ca_ht`).
- `MarginService.calculate_facture_margin` : coût des lignes sans lot au PMP.
- Frontend `StatistiquesFournisseur.tsx` : % de marge calculé sur `ca_ht`
  (repli `ca_ttc`), libellé « % du CA HT » (fr/en).
- Octobre (dev) : les 3 écrans = CA 673 871 / 175 u. / marge 180 238 (27,6 % HT).
  Avant (stats fournisseur) : coût 462 214, marge 211 657 (31,4 % du TTC).
- Tests : `test_rapport_ventes_fournisseur.py` (stats, top produits,
  `calculate_facture_margin`) ; 81 tests backend OK.
- Restent : étape 2 (Module financier), étape 3 (Rapport général Excel).

## 2026-10-25 — 🐛 Ventes par fournisseur ≠ stats fournisseur (écart 14 711 F)

- Cause : `ventes_fournisseur_lots` partait des seules allocations → les lignes
  vendues sans aucune allocation (6 lignes / 15 050 F en oct. dev) étaient
  absentes, et la remise globale facture (339 F) n'était pas appliquée.
- `views/rapports/sales.py` : rapport réécrit en 2 sources fusionnées en Python
  (allocations + lignes sans allocation → « Sans lot », fournisseur par défaut
  du produit, coût au PMP) ; remise globale répartie au prorata du brut des
  lignes (comme `ca_par_fournisseur`). Vue détail paginée sur la liste.
- `views/dashboard/statistiques.py` (`ca_par_fournisseur`) : n'excluait pas les
  factures supprimées (`is_active=False`, corbeille) → filtre ajouté.
- Vérifié sur dev, octobre : 673 871 F / 175 unités des deux côtés.
- Test : `test_lignes_sans_allocation_et_remise_globale` (égalité des totaux
  avec `ca_par_fournisseur`).

## 2026-10-25 — 🐛 Marges des rapports : CA HT vs coût HT

- Bug : marge = CA **TTC** − coût d'achat **HT** → TVA comptée comme marge
  (produits taxés, ex. parapharmacie 19,25 %). Le modèle
  (`FactureProduitAllocation.margin`) calcule pourtant bien en HT.
- `ventes_fournisseur_lots` : nouvelle colonne `montant_vente_ht` (CA TTC ÷
  (1 + TVA ligne)) ; `marge` et `taux_marge` calculés sur le HT. Libellés
  « CA TTC (F) » / « CA HT (F) » (fr/en). Frontend : taux total des sous-totaux
  fournisseur pondéré par le CA HT (`supplierGroups.ts`).
- `top_selling_products` (« Produits les plus vendus ») : même correction de
  marge + le CA ignorait la remise ligne (prix brut de l'allocation) → CA TTC
  désormais net de la remise ligne.
- Tests : `test_rapport_ventes_fournisseur.py` (+2 : marge HT, top_selling).

## 2026-10-25 — 📊 Rapport « Ventes par Fournisseur (Lots) »

- Manquait : aucun rapport ne donnait les lots vendus par fournisseur sur une
  période (`top_selling_products` agrège par produit sans lot ; le rapport à la
  carte « ventes » ignorait `fournisseur_id`).
- `views/rapports/sales.py` : nouvelle action `ventes_fournisseur_lots` basée sur
  `FactureProduitAllocation` (mêmes règles d'inclusion que `top_selling_products`).
  Fournisseur = celui du lot, sinon fournisseur par défaut du produit. `vue=groupe`
  (1 ligne fournisseur+produit+lot, non paginé) ou `vue=detail` (1 ligne par vente
  et par lot, paginé). Ventes sans lot → « Sans lot » / « Sans lot (en attente) ».
  Montants nets de la remise ligne (hors remise globale).
- `utils_doclang.py` : clés `fournisseur_inconnu`, `sans_lot`, `sans_lot_attente` (fr/en).
- Frontend : définition dans `hooks/reports/queries.ts` ; i18n `reports.json`
  fr/en (nom, param `vue`, options, libellés de colonnes).
- Tests : `api/tests/test_rapport_ventes_fournisseur.py` (4 tests).
- **Vue groupée : sous-totaux par fournisseur** — nouveau composant
  `dashboard/reports/SupplierLotsReport.tsx` (en-tête fournisseur, lots, ligne
  « Total » + « Moyenne par lot » après chaque fournisseur, total général). Le
  tableau générique limitait à 100 lignes et calculait mal marge/taux (moyenne
  de marge, taux basé sur `mt_vente` absent). Logique dans
  `hooks/reports/supplierGroups.ts` (taux total pondéré par le CA, moyenne =
  moyenne simple par lot), réutilisée par l'export Excel (`useCentreRapports.ts`).
  i18n `reports:supplier_lots.*` fr/en. Test vitest `supplierGroups.test.ts`.
  Ligne de moyenne limitée à la marge et au taux de marge (« Marge moyenne par
  lot ») — les moyennes de CA/quantités n'apportaient rien.
- `utils/excelExport.ts` : largeur auto des colonnes = contenu + 2 (au lieu de
  +4, trop d'espace) et plafonnée à 50 caractères. Concerne tous les exports
  Excel du Centre de Rapports.

## 2026-10-25 — 🧾 Ticket QZ (ESC/POS) : « Net à payer » sur une seule ligne

- `utils/escpos/encoder.ts` : nouveau `totalLine()` — libellé gras double hauteur
  à gauche, montant double taille à droite (repli en double hauteur seule si ça
  ne tient pas en 58 mm).
- `utils/escpos/ticketEscpos.ts` : « NET À PAYER » + montant passent de 2 lignes
  centrées à 1 ligne (comme l'aperçu HTML).
- Bug corrigé : `esc.doubleSize()` était appelé sans argument → taille normale
  (nom pharmacie ticket + `clotureEscpos.ts`) ; désormais `doubleSize(true)`.
- Ticket plus court (~25 %) : interligne compact 26 pts (`ESC 3`, défaut
  rétabli autour des lignes double hauteur) ; Tél|Email et NIU|RC regroupés
  s'ils tiennent ; « Ticket N° … / date » et « Vendeur: … / Caissier: … » sur une
  ligne (repli 2 lignes en 58 mm) ; sauts réduits autour du code-barres et avant
  la coupe (`GS V B` avance déjà jusqu'au couteau).
- `encoder.ts` : ajout `lineSpacing()` / `defaultLineSpacing()` / `joinedLines()`.
- **Coupon de monnaie via QZ Tray** : nouveau `utils/escpos/couponEscpos.ts`
  (même contenu que le HTML, style compact du ticket, pas d'ouverture tiroir) +
  `printCouponSmart()` dans `printTicketSmart.ts`. `CouponDetailsModal.tsx` tente
  QZ puis retombe sur le HTML, désormais imprimé en iframe (`printHtmlInIframe`)
  au lieu d'une popup (bloquée après un `await`). Toast i18n
  `caisse:coupons.details_modal.print_error` (fr/en). `PharmacySettings` :
  ajout `city?` / `country?` (déjà renvoyés par le backend).
- **Ticket promis via QZ Tray** : nouveau `utils/escpos/promisEscpos.ts`
  (exemplaire pharmacie + client, coupe partielle entre les deux au lieu du
  « découper ici ») + `printPromisTicketSmart()` dans `promisPdfDraft.ts`
  (fallback : PDF jsPDF comme avant). Branché sur les 2 flux de fin de vente
  (`useSaleCompletion.ts`, sans `await` pour ne pas retarder le ticket de caisse)
  et sur le bouton Imprimer de la page Promis (`usePromisData.ts`, fallback PDF
  backend ; si popup bloquée → téléchargement). `PromisTicketData` : ajout
  `status_label?` / `date?`.

## 2026-10-25 — 🎬 PoC vidéo formation motion design (Remotion)

- `video-formation/` (nouveau, hors app) : projet Remotion 4.0.355 — exemple
  16 s / 1080p « Réaliser une vente — Caisse » (intro cinétique, maquette
  stylisée du panier caisse avec scan animé + total compteur, outro check).
- `remotion.config.ts` : `setBrowserExecutable` vers Chrome local —
  storage.googleapis.com bloqué → téléchargement du Chrome Headless Shell
  impossible.
- Rendu : `npx remotion render FormationVente out/formation-vente.mp4` (1,9 Mo).

## 2026-10-25 — 🧹 Audit react-doctor : 16 des 17 findings corrigés (score 82/100)

- **Frontend** : `Set`/`Map` hors boucle (`useOmnisearch`, `SuggestionCommandeModal`) ;
  `.get()!` → accès sûr (`Perimes`, `printHelpers`) ; `AnimatePresence` restructuré
  pour survivre au child (`Transformations`) ; `key={index}` → clés stables
  (`ProductPharmaPanel` ×5) ; button imbriqué supprimé (`GenericsManager` — sélection
  portée par le `<li role="option">`).
- **Mobile-facturation** : détails dans `mobile-facturation/SUIVI.md`.
- **`use-lazy-motion` ×65 ignorés** : arbitrage déjà acté (cf. entrée du 2026-10-23)
  — conversion `motion`→`m`+`LazyMotion` refusée (risque crash strict, ~25 Ko gagnés).
- `react-doctor-report.json` (rapport JSON du scan) versionné pour baseline.

## 2026-10-24 — 🐛 Correctifs revue : reload boot + recalcul seuils

- `main.tsx` : le filet « reload au boot » (chunk raté / binding non
  initialisé) retire ses écouteurs `error`/`unhandledrejection` après la
  fenêtre de 30 s. Avant, ils restaient actifs toute la session : un
  `import()` raté plus tard (jsPDF/xlsx à l'impression, relevé PDF) rechargeait
  la page → panier caisse perdu, et boucle de reloads si l'erreur persistait.
- `views/purge.py` (recalcul manuel des seuils) :
  - Verrou atomique `stock_levels_recalc_lock` via `cache.add` dans la vue
    (avant : lecture cache puis thread → double-clic = 2 jobs). TTL 30 min
    rafraîchi par le thread, supprimé en `finally`.
  - `stock_levels_status` : job `running` sans verrou → passé en `error`
    (« Recalcul interrompu ») — un redémarrage Daphne ne bloque plus les
    relances pendant 2 h.
  - `connection.close()` en fin de thread (connexion DB fuitée sinon).
  - Progression écrite tous les 50 produits (+ le dernier) au lieu de
    2 allers-retours Redis par produit.
- Tests `test_purge.StockLevelsRecalcTest` : double POST → 409, interruption
  détectée, progression throttlée + verrou libéré (48 tests OK).

## 2026-10-23 — ✨ Tableaux : en-têtes sticky au scroll

- `shadcn/table.tsx` : `TableHeader` reçoit `sticky top-0 z-10` — l'en-tête
  reste visible au scroll dans tous les tableaux utilisant le composant
  partagé (~49 fichiers : commandes, produits, historiques, rapports…).
- Sticky appliqué sur le `<thead>` (et non chaque `<th>`) pour supporter les
  en-têtes multi-lignes (Perimes, StatistiquesFournisseur, GestionDivers…)
  — le bloc entier colle sans chevauchement.
- Non couvert : les rares `<table>` natifs hors composant partagé (prints,
  cas particuliers) — migration au fur et à mesure si besoin.

## 2026-10-23 — ⚡ Perf réseau : assets précompressés gzip au build

- `scripts/precompress.mjs` (postbuild) : génère les `.gz` niveau max pour
  js/css/html/svg/json (240 fichiers, ~8,6 Mo de transfert gagné).
- `nginx.conf` : `gzip_static on` — nginx sert le `.gz` précompressé au lieu
  de gzipper à la volée niveau 1 à chaque requête (module `http_gzip_static`
  présent dans nginx:alpine). Fallback on-the-fly inchangé.
- Vérifié live : `index-*.js` servi `content-encoding: gzip`, 10 Ko → 3,2 Ko.
- Brotli non retenu : pas de module dans nginx:alpine, et sur LAN le
  transfert n'est pas le goulot — gain réel trop faible pour une image custom.
- LazyMotion non retenu : 1257 appels `motion.*` à convertir pour ~25 Ko
  gzip — mauvais rapport risque/gain (un oubli = crash strict).

## 2026-10-23 — ⚡ Perf boot (2e passe) : Dashboard lazy + precache allégé

- **Dashboard lazy** : `DashboardShadcn` n'est plus eager dans `routes.tsx`
  → chunk dédié `isDynamicEntry`, chargé comme les autres pages. L'entrée
  perd aussi `vendor-dates` (plus rien d'eager ne l'utilisait) — imports de
  boot réduits aux vendors core (react, i18n, router, query, http, radix, ui).
- **Precache allégé** : les grosses libs lazy sortent du precache SW
  (vendor-pdf 417 Ko, vendor-xlsx 500 Ko, bwip-js 963 Ko, html2canvas,
  canvg `index.es`, dompurify, react-datepicker, JsBarcode, coerce, qz-tray,
  worker tesseract) → récupérées à la demande puis gardées par un nouveau
  runtime cache `CacheFirst` `/assets/*` (hashés → immutables, 30 j).
  Precache SW : ~8,06 Mo → ~5,5 Mo.
- **jsPDF lazy au point d'appel** : les 5 utilitaires PDF étaient importés
  statiquement par leurs pages (Créances, RapportMensuel, ReapproRayon,
  ReapproHistory, StockValuationReport) → chaque ouverture de page tirait
  vendor-pdf. Convertis en `await import()` dans les handlers (pattern déjà
  utilisé dans `useSaleCompletion`).

## 2026-10-23 — ⚡ Perf boot : jsPDF hors du chemin critique + fonts latin only

- **`__vitePreload` dans `vendor-pdf`** : le helper injecté par Vite dans
  chaque `import()` dynamique avait été placé par Rollup dans `vendor-pdf`
  → toutes les pages lazy l'importaient statiquement → **417 Ko de jsPDF
  (136 Ko gzip) téléchargés à chaque boot**. Fix : `\0vite/*` helpers
  épinglés dans `vendor-core` (toujours chargé en premier). Vérifié via
  manifest : `vendor-pdf` ne figure plus dans les imports de l'entrée.
- **Fonts** : `@fontsource/inter/*.css` → `latin-*.css` — les subsets
  vietnamese/cyrillic/greek/ext n'étaient jamais utilisés (UI fr/en).
  71 → 11 fichiers de polices, precache SW 257 → 197 entrées.

## 2026-10-23 — 🚑 Fix : page blanche intermittente au boot (chunks circulaires, bis)

- **Symptôme** : dashboard parfois entièrement blanc, surtout au premier
  démarrage ; un refresh le fait revenir.
- **Cause** : rechute du bug du 12/10. Les groupes `feature-*` du
  `manualChunks` créaient 11 imports circulaires entre chunks — vérifié dans
  `dist/` : `feature-dashboard` ↔ `feature-caisse` (11 symboles dans un
  sens, 22 dans l'autre). `DashboardShadcn` étant eager, un binding en TDZ
  crashait avant le montage React → blanc total, intermittent selon l'ordre
  d'évaluation réseau/cache.
- **Fix** : suppression de tous les groupes `feature-*` de `CHUNK_GROUPS` —
  seuls les vendors `node_modules` restent en chunks manuels (acycliques par
  construction). Rollup découpe les routes lazy et mutualise le code partagé
  automatiquement → impossible de créer un cycle.
- **Filet de sécurité** (`main.tsx`) : handler global `error` +
  `unhandledrejection` qui recharge la page (max 3×, compteur reset après
  30 s de boot sain) sur erreur de chunk/TDZ — plus jamais de blanc muet.
- Build vérifié : **0 warning « Circular chunk »**, 167 chunks propres.

## 2026-10-22 — Créances : allègement typographique (font-black → bold)

- La page Créances utilisait `font-black` (900) partout — ~63 occurrences
  (table, filtres, modals, KPI) alors que les autres pages plafonnent à
  `font-bold`/`semibold`. Depuis le chargement des vraies graisses Inter
  800/900 (entrée du 22/10), le rendu était devenu très lourd.
- `font-black` → `font-bold` dans `Creances.tsx` + tout `components/creances/`
  (table, filtres, quick stats, modals paiement/détails/bulk).

## 2026-10-22 — Périmés : la sortie de stock retire le lot de l'étagère

- `stock_lots.py` : `sortir_perimes` et `bulk_sortir_perimes` effacent
  `deplace_peremption_le` quand le lot est vidé — un lot sorti du stock
  quitte l'étagère « proches péremption ». Avant, le flag survivait et un
  lot restauré (`restaurer_sortie_perimee`) réapparaissait sur l'étagère.
  Sortie partielle → flag conservé (unités restantes encore sur l'étagère).
- `Perimes.tsx` : bouton **« Sortir »** ajouté à la barre de sélection de
  l'onglet Étagère (même endpoint `bulk_sortir_perimes` + sudo, extrait en
  helper `bulkSortirLots` partagé avec l'onglet Liste) — on peut sortir les
  lots directement depuis l'étagère. `fetchShelf()` appelé après chaque
  sortie pour garder le badge/compteur à jour.
- Tests : 3 cas dans `test_expired_lot_handling` (sortie totale → flag
  effacé, partielle → conservé, groupée → effacé).

## 2026-10-22 — Maintenance : déclencheur manuel du recalcul des seuils min/max

- `signals_stock_levels.py` : `progress_callback` optionnel sur
  `calculate_and_apply_stock_levels()` / `monthly_stock_levels_update()`
  (appelé `(traités, total)` à chaque produit) — comportement inchangé sinon.
- `views/purge.py` (`PurgeViewSet`, admin only) : 2 nouveaux endpoints —
  `POST maintenance/stock_levels_recalc/` lance en thread la même séquence
  que le job mensuel du scheduler (seuils + `recalculate_analytics` +
  `last_stock_analytics_run`), progression stockée dans le cache
  (`stock_levels_recalc_job`, 409 si déjà en cours) ; `GET
  maintenance/stock_levels_status/` retourne l'état pour le polling.
- Frontend : `useStockLevelsRecalc.ts` (lancement + polling 2 s, reprise si
  un job tourne déjà) et `StockLevelsCard.tsx` (bouton, barre `Progress`,
  étape `n/N produits`, résultat) ajoutés à l'onglet Nettoyage de la page
  Maintenance. Clés i18n `stock_levels.*` fr + en.
- Tests : `test_purge.py::StockLevelsRecalcTest` (idle, état cache, lancement
  202, conflit 409) + `test_progress_callback_invoked_per_product`.

## 2026-10-22 — Review working changes : correctifs post-motion

- `JournalAudit.tsx` : `onRetry={fetchAll}` référençait une fonction inexistante
  (ReferenceError → crash dès que la query échouait). Destructure `refetch`
  de `useAuditLogs` et passe `onRetry={() => refetch()}`.
- `common/AnimatedNumber.tsx` : la boucle `requestAnimationFrame` n'était
  jamais annulée (fuite au démontage + double animation quand `value` change
  pendant l'animation). Ajout de `cancelAnimationFrame` dans le cleanup.
- ⚠️ Vérification TypeScript : le `tsconfig.json` racine n'a que `"files": []`
  (références) → `tsc -p tsconfig.json` ne vérifie rien. La vraie config est
  `tsconfig.app.json` ; `tsc --noEmit -p tsconfig.app.json` remonte ~276
  erreurs préexistantes dans 81 fichiers (casts `as unknown` dans les tests,
  signatures `doubleSize()` dans `escpos/`, etc.) — aucune introduite par la
  passe motion. Les deux fichiers corrigés sont propres (tsc + ESLint).

## 2026-10-22 — Motion design : uniformisation de toutes les pages

- Passe globale (3 lots parallèles) : ~40 pages reçoivent le pattern
  `staggerContainer`/`fadeInUp` (+ `staggerGrid` sur grilles de stats,
  crossfade `AnimatePresence`/`tabContent` quand un switch d'onglets propre
  existe). Jamais sur `<tr>`.
- Rapports/finance : StatistiquesFournisseur, RapportMensuel,
  TelegramHistory, CentreRapports, AnalyseABC, AnalyseMargesProduit,
  AnalyseTemporelle, StockUGReport, ClassementVendeurs, TeamReportsPage,
  RecapClient, Ordonnancier, compta/Comptabilite.
- Stock/divers : ReapproRayon, ReapproHistory, Cadencier, Transformations
  (+ crossfade d'onglets), Promis, Avoirs, ClientCreditsPage (+ crossfade
  liste/formulaire), PromotionList, GestionDivers, PlanningOperateurs,
  LoyaltyPage.
- Admin/paramètres : UtilisateursPage, JournalAudit, JournalAjustements,
  CatalogDCI, BMICalculator, GuideFinancier, HelpTraining,
  PharmacySettingsForm, Maintenance, Corbeille, ImportDCIPage, SystemAdmin,
  FeatureHub (`motion.header`/`motion.section` sémantiques), Vitrine,
  Organisation.
- `Commandes.tsx` (orchestrateur) : crossfade entre vues liste/détail/
  formulaire re-keyé par `viewMode`/`activeTab`.
- Exclus volontairement : Facturation, Caisse*, Ventes, Inventaire*,
  PrintPage (postes de saisie — doivent rester instantanés).
- Nettoyage lint préexistant : imports inutilisés retirés (Button dans
  HelpTraining/TeamReportsPage, Input/CardHeader/CardTitle/CardDescription
  dans Cadencier, useMemo/totalAmount dans ClientCreditsPage).
- Bug préexistant corrigé (voir entrée du jour ci-dessus) : `JournalAudit.tsx`
  référençait `fetchAll` dans `onRetry`.
- Vérification : ESLint sur les ~40 fichiers + `tsc --noEmit` sans erreur
  (⚠️ voir entrée ci-dessus : `tsconfig.json` racine vide — la vraie config
  est `tsconfig.app.json`).

## 2026-10-22 — Motion design : finance, challenges, périmés, analyse stock

- Suite du même pattern (`staggerContainer`/`fadeInUp` + crossfade
  `AnimatePresence`/`tabContent` sur les onglets, pas d'animation sur `<tr>`).
- `ModuleFinancier.tsx` : header + 7 sections (variance, charts, répartition,
  catégories, marges, fournisseurs, résumé) en cascade ; 4 cartes KPI en
  `staggerGrid`.
- `challenges/ChallengesPage.tsx` : header, filtres et carte table en cascade.
- `Perimes.tsx` : header en `fadeInUp` + crossfade entre les 4 vues
  (dashboard, liste, étagère, historique) re-keyées par `activeTab`.
- `StockAnalysis.tsx` : header + barre d'onglets en cascade + crossfade
  entre pilotage/unsold/overstock/shortage.
- Vérification : TypeScript + ESLint sans erreur.

## 2026-10-22 — Motion design : historiques, listes tiers et commandes

- Même pattern que le dashboard : cascade de sections
  (`staggerContainer`/`fadeInUp` de `lib/motion`) + crossfade d'onglets
  (`AnimatePresence` mode="wait" + `tabContent`). Aucune animation sur les
  `<tr>` (transforms non fiables sur `display: table-row`).
- `HistoriqueVentes.tsx` : header, filtres, carte table et footer en cascade.
- `HistoriqueAchats.tsx` : cascade + crossfade entre onglets
  résumé/détail (table re-keyée par `activeTab`), cartes résumé en
  `staggerGrid`.
- `HistoriqueClotures.tsx` : crossfade entre onglets sessions/clôtures ;
  `caisse/clotures/CloturesStats.tsx` : barre repliée, section perf et
  cartes totaux en cascade (`staggerGrid`).
- `Clients.tsx` : panneaux liste/détail en cascade + crossfade du panneau
  détail re-keyé par client sélectionné.
- `Fournisseurs.tsx` : crossfade entre onglets dashboard/management.
- `Creances.tsx` : header, quick stats et carte table en cascade.
- `Commandes/CommandeList.tsx` : header, barre filtres, table et footer
  pagination en cascade.
- `Commandes/CommandeDetails.tsx` : header, grille infos, barre synthèse,
  bannière UG et carte produits en cascade.
- Vérification : TypeScript + ESLint sans erreur.

## 2026-10-22 — Motion design : dashboard manager animé

- `DashboardManagerShadcn.tsx` : entrée en cascade des sections
  (`staggerContainer`/`fadeInUp` de `lib/motion`), cartes KPI en
  `staggerGrid` + `whileHover` (-3px), compteurs `AnimatedNumber`
  (montant + % du badge), alertes et lignes d'objectifs en cascade,
  badges "Atteint"/critiques en `animate-scale-in`.
- `common/AnimatedProgress.tsx` (nouveau) : barre Radix animée 0 → valeur
  au montage via `transition-transform` existante ; `useReducedMotion`
  → valeur affichée immédiatement. Utilisée pour les barres de
  progression KPI, "prochain palier" et challenges.
- `ChallengesSummary.tsx` : cartes challenges en cascade + `whileHover`
  + `AnimatedProgress`.
- Vérification : TypeScript + ESLint sans erreur.

## 2026-10-22 — Diagnostic (non corrigé) : remise déduite 2× dans les marges

- `margin_service.py` (`calculate_period_margin_with_discounts` +
  `calculate_daily_margin_with_discounts`) : `ca_ttc_net = ca_ttc_total ×
  total_ttc/(total_ttc+remise)` — or `Facture.total_ttc` est déjà net de
  remise (`billing.py` recalc : `total_ttc = brut − remise`) → la remise
  est soustraite une 2e fois, marge et marge_pct sous-estimés de ≈ remise.
- Correctif envisagé (à valider — impacte dashboard marges jour/sem/mois,
  `margin_today`, rapports `excel_general`/`base`) : `ca_ttc_net = ca_ttc_total`
  + widget `PerformanceOverview.tsx` : dénominateur = `Σ data` au lieu de
  `Σ(coûts+marges)`. Réf. `rapports/finance.py:1060` pour le ratio correct
  (net/brut appliqué au brut).
- Reporté à une prochaine occasion à la demande de l'utilisateur.

## 2026-10-22 — Sidebar : vraie graisse Inter 800/900 + plancher 10px

- `index.css` : `@font-face` Inter 800/900 déclarés depuis `public/fonts/`
  (fichiers déjà présents, utilisés par le print) — `font-black` du titre
  rend une vraie graisse au lieu de retomber sur 700 (fontsource ne charge
  que 300-700).
- `Sidebar.tsx` : `text-micro` (9px) → `text-caption` (10px) sur les labels
  de groupes de sous-menus, le sous-titre "PHARMA" (tracking 0.2em → 0.15em)
  et la version du footer — lisibilité plancher remontée.

## 2026-10-22 — Messagerie : polling unread_count unifié (12 req/min → 2)

- `UserHeader.tsx` : polling manuel `setInterval(5 s)` remplacé par
  `useUnreadMessageCount` (React Query) — partage la même queryKey que
  `MessagingCenter` → une seule requête commune, en pause quand l'onglet
  n'est pas focus. Corrige aussi un fetch à chaque re-render (`fetchUnread`
  recréée dans les deps du useEffect) et le toast/son joué au chargement
  de la page quand des non-lus existaient déjà (premier fetch ignoré).
- `useMessaging.ts` : `refetchInterval` 5 s → 30 s, `staleTime` 15 s.
- Vérification : TypeScript + ESLint sans erreur.

## 2026-10-22 — Seuils stock : dormants n'ont plus max forcé à min+1

- `replenishment_service.py` : `stock_maximum` arrondi au plus proche
  (ROUND_HALF_UP) au lieu de `ceil` — un produit à rotation 0,3/mois avait
  max=2 (~7 mois de stock). Si `consommation_mensuelle < 1`, le plancher
  devient `stock_min` au lieu de `stock_min + 1` → max = 1.
- `signals_stock_levels.py` : garde `max >= min` au lieu de
  `max = min + max(1, min)` (qui doublait le min pour les dormants).
- Vérifié : rotation 0,3/mois → min 1 / max 1 ; rotation 30/mois → min 4 /
  max 34 (inchangé). Seuils stockés recalculés au prochain cycle
  (vente/clôture ou `monthly_stock_levels_update`).

## 2026-10-22 — Audit prix TTC : 2 fiches corrigées (HT enregistré à la place)

- Analyse des 1.101 produits à TVA 19,25 % : croisement fiche / lots /
  commandes clôturées → 2 fiches contenant le prix HT au lieu du TTC :
  - A CERUMEN UNIDOSE 2ML (15412) : 3.069 → **3.660 F** (+ ligne commande
    PREP 5275 alignée, commande 102)
  - BIOFAR MAGNES+VIT B6 CP B/20 (16182) : 4.200,42 → **5.009 F**
- Marges recalculées via `Produit.save()` (taux_marge 1,91), cache produits
  invalidé. Reste 1.038 fiches à prix 0 (prix jamais saisis, pas corrompus).
- Cause probable : une commande en préparation portant le HT a réécrit la
  fiche via la sync `commande_produits.py` — à surveiller.

## 2026-10-22 — Ticket caisse : raccourci Entrée dans l'aperçu

- `CaisseTicketPreviewModal.tsx` : Entrée dans l'aperçu déclenche le bouton
  Imprimer, sans dépendre exclusivement de son focus. Les autres actions et
  champs conservent leur comportement ; répétition clavier et chargement ignorés.
- Le contour du bouton apparaît aussi lors d'un focus programmatique.
- Vérification : TypeScript sans erreur.

## 2026-10-21 — Ticket caisse : focus sur Imprimer à l'ouverture

- `PremiumModal.tsx` : transmet le callback optionnel `onOpenAutoFocus` à Radix.
- `CaisseTicketPreviewModal.tsx` : cible Imprimer lors de l'ouverture réelle
  du dialogue et après chargement du ticket ; Entrée active le bouton natif.
- Vérification : TypeScript sans erreur.

## 2026-10-21 — Rangement intelligent : « Contient » en début de mot pour codes courts

- `SmartOrganizerModal.tsx` : terme « Contient » ≤ 3 car. → match en début
  de mot (`cp` → « DOLIPRANE CP », « 500CP » ; plus DA**CP**RIL ni
  A**SP**EGIC) — pensé pour repérer les formes CP/SP/GEL. Termes longs :
  `%terme%` inchangé. Chiffres = frontière de mot, sauf si le terme débute
  par un chiffre (`500` ne matche pas `1500`).

## 2026-10-21 — Rangement intelligent : sélection « uniquement en stock »

- `SmartOrganizerModal.tsx` : bouton « Uniquement en stock » dans la barre
  d'actions de l'aperçu — exclut d'un clic tous les produits à `stock <= 0`
  (le champ `stock` était déjà renvoyé par `produits/for_import/`).
- Chaque ligne de l'aperçu affiche désormais un badge quantité (`×N` vert si
  stock > 0, `×0` gris sinon) pour voir d'un coup ce qui sera exclu.
- i18n `only_in_stock` ajouté en fr + en.

## 2026-10-21 — 500 nginx sur routes SPA : dist/ tronqué, rebuild complet

- Symptôme : `GET /app/caisse-centralisee` → 500 `rewrite or internal
  redirection cycle ... /index.html` + chunks JS en 404.
- Cause : `frontend/frontend/dist/` (bind-monté sur `/usr/share/nginx/html`,
  compose.yml) ne contenait plus que `assets/` — `index.html`, `sw.js`,
  `locales/`… absents (build interrompu ?). Le fallback SPA nginx bouclait.
- Fix : `npm run build` complet — dist restauré, routes SPA en 200 sans
  redémarrage (bind mount).

## 2026-10-21 — Correctifs revue de code (listing réserve, génériques, scan, N+1 pharma)

- `listing_excel.py` : filtre « Stocks nuls en réserve » corrigé — le combo
  `quantity_reserved__gt=0` + `=0` vidait le queryset lots et le fallback
  affichait **tous** les produits à réserve avec mouvement (même approvisionnés).
  Désormais le compteur produit fait foi (`stock_reserve`/`stock` = 0 selon
  l'emplacement) sur les lignes lot ET le fallback — un produit approvisionné
  avec un lot vide n'apparaît plus comme rupture. `non_zero` en réserve filtre
  sur `quantity_reserved` (un lot réserve pleine / rayon vide n'est plus masqué) ;
  en `tous`, un lot avec stock à l'un des deux emplacements suffit.
- `dci_admin.py` `unlink_generic` : ne retire que les substances réellement
  ajoutées par `link_generic` — nouvelle colonne `Produit.generic_link_substances`
  (migration 0276, JSONField). Avant, toutes les substances communes étaient
  retirées, y compris celles liées par import/liaison manuelle.
- `useProductSearch.ts` : terminateur de douchette (Entrée/Tab) pendant un scan
  DataMatrix → exécute le scan en attente au lieu de l'annuler (la chaîne GS1
  brute ne partait plus en recherche illisible).
- `product_pharma_service.py` / `clinical_service.py` : N+1 `_resolve_other_name`
  corrigé — cache process par code CIP + pré-résolution batch (`_prewarm_local_names`,
  une requête `cip1/cip2 IN`) avant les boucles d'alertes du check d'interactions.
- Cache `pharma_data:{id}` invalidé après `manual_link`/`link_generic`/`unlink_generic`
  (`invalidate_pharma_cache`).
- `GenericsManager.tsx` : `busyId` restait libéré pendant le retry `force=true`
  (double-clic possible) — libéré seulement à la fin de la requête finale.
- Tests : `test_listing_excel_reserve.py` (3 cas filtres réserve/zero) +
  2 tests régression `unlink_generic` dans `test_dci_admin_generics.py`.

## 2026-10-21 — Séparateur de milliers : point (fr) / virgule (en)

- `Intl.NumberFormat('fr-FR')` groupe avec espace fine insécable (U+202F,
  rendu trop large à côté des chiffres Roboto Mono).
- `formatters.ts` : `formatNumberString` remplace les séparateurs de groupe
  par **`.` en fr** (comme `31.250 F`) ; en garde la virgule native.
  Appliqué à `formatPrice`, `formatCurrency`, `formatCompact`, `formatNumber`.
- Chemins non-navigateur : encodeur ESC/POS `encoder.ts` normalise la plage
  U+2000–U+200F → espace (ticket + clôture QZ) ; sanitisations jsPDF
  (`relevePdfDraft`, `reportPdfDraft`, `stockValuationPdf`) étendues.
- Tests `formatters`/`printHelpers`/`Dashboard`/`StatistiquesFournisseur`
  mis à jour (séparateur `.` accepté).

## 2026-10-21 — Police dédiée aux chiffres (Roboto Mono via unicode-range)

- Nouveau `public/fonts/roboto-mono-var.woff2` (variable 100-900, ~33 Ko).
- `index.css` : `@font-face "Zenith Numeric"` limité à `U+0030-0039`, ajouté
  en tête de `--font-sans`/`--font-heading` → **tous les chiffres de l'app**
  (montants, CIP, quantités, dates) rendus en Roboto Mono automatiquement,
  sans classe à poser. `font-mono` (horloge, badges) et le print inchangés.

## 2026-10-21 — HeaderClock : rendu affiné + fix chevauchement omnisearch

- `HeaderClock` : police affinée (`font-mono`, `text-xs`→`sm`, `font-medium`,
  `tabular-nums` conservé pour les chiffres stables).
- La **date est masquée sous `md`** (seule l'heure reste) — le texte long
  `JJ/MM/AAAA · HH:MM` chevauchait le bouton omnisearch sur petits écrans.
  La date complète reste au survol (title).

## 2026-10-20 — Organisation : messages de suppression corrigés (pas de corbeille)

- Les catégories (rayon/forme/groupe) sont supprimées en **hard delete** —
  les textes parlaient de « corbeille/restauration » à tort.
- `trash_confirm_msg` : précise « supprimé définitivement, produits dérangés ».
- `delete_all_confirm_msg` : avertissement explicite « ATTENTION : tous les
  X (N) seront supprimés définitivement, produits dérangés, irréversible » ;
  bouton « Tout supprimer définitivement ».

## 2026-10-20 — Organisation : suppression de catégorie avec déplacement des produits

- Suppression d'un rayon/forme/groupe contenant des produits : nouveau modal
  proposant une **catégorie de destination** (`produits/bulk-categorize/`)
  ou « laisser les produits dérangés » (comportement SET_NULL existant).
- Catégorie vide → suppression directe comme avant.
- Clés i18n `delete_move_*` (fr/en) dans `stock.json`.

## 2026-10-20 — Impression état de stock par rayon : route front /app/printing

- `CategoryManager.handleConfirmPrint` ouvrait l'URL PDF via `window.open`
  direct → pas de header `Authorization` → **401 Unauthorized**.
- Rayons : désormais routés via `/app/printing/0?type=INVENTAIRE&group_by=RAYON
  &filter_id=<id>&stock_display=…` → rendu `InventairePrintTemplate`, aperçu
  print natif, choix du format papier. `exclude_zero` → `stock_display=NON_ZERO`.
- « Sans rayon » (id -1, non exprimable côté etat-inventaire) : fetch
  authentifié blob + `createObjectURL` conservé.
- `etat_inventaire.py` : filtre RAYON inclut désormais les sous-rayons
  (`rayon__parent_id`), cohérent avec `imprimer_etat_stock`.
- `PrintPage.tsx` : forwarde `stock_location` à l'API (param ajouté hier à
  `EtatsInventaire` mais jamais propagé).

## 2026-10-20 — Organisation : rangement intelligent enchaînable + fix fermeture intempestive

- **Bug** : la boîte de confirmation était un *sibling* de `PremiumModal`
  (pas dans sa couche Radix) → tout clic dedans (dont « Confirmer ») était
  vu comme interact-outside → le modal principal se fermait systématiquement.
  Déplacée **à l'intérieur** de `PremiumModal` (nested layer) → plus de
  fermeture parasite.
- `SmartOrganizerModal` : après validation réussie, le modal **reste ouvert**
  au lieu de se fermer — les champs De/À/Contient et les exclusions sont
  réinitialisés et les produits rechargés (nouvelles catégories visibles).
  Permet d'enchaîner plusieurs plages sans rouvrir le modal.

## 2026-10-20 — États d'inventaire : filtre « Stock réservé » limité aux produits à réserve activée

- Bug : le filtre emplacement `reserve` ne s'appliquait qu'aux lots
  (`StockLot.quantity_reserved`), mais les lignes synthétiques de fallback
  (produits sans lot visible en mode `tous`, `zero`, `negatif`) réinjectaient
  tous les produits → le listing affichait tout le catalogue.
- `listing_excel.py` : fallback `tous`/`zero`/`negatif` filtrés sur
  `has_reserve_storage=True` quand `stock_location='reserve'` ; queryset
  lots aussi restreint ; `stock_reserve` réel exposé (au lieu de 0 en dur) ;
  `valeur_stock` calculée sur la réserve ; mode `negatif` compare
  `stock_reserve__lt=0` au lieu de `stock__lt=0`.
- Filtre `zero` (« Stocks nuls ») : les lignes synthétiques produits-sans-lot
  sont désormais limitées aux produits ayant eu au moins un mouvement
  ENTREE/SORTIE (avant : tout le catalogue actif apparaissait). Une seule
  ligne par produit, sans N° de lot ni date de péremption ; en mode
  `reserve`, le critère porte sur `quantity_reserved=0`.
- `etat_inventaire.py` (PDF/impression) : nouveau param `stock_location`
  (`reserve` → `has_reserve_storage=True`, lots `quantity_reserved>0`,
  colonne stock = `quantity_reserved`/`stock_reserve`) — le frontend
  `EtatsInventaire.tsx` le transmet désormais à l'impression.

## 2026-10-20 — Facturation : scan DataMatrix fusionné dans le champ de recherche

- Le champ de recherche produit intercepte désormais les scans DataMatrix GS1
  complets (CIP + lot) : `useProductSearch` bufferise la chaîne 250 ms (le lot
  arrive après le GTIN dans la rafale du scanner), puis délègue au nouveau
  callback `onDatamatrixScan` qui appelle `useDatamatrixScan.processScan`
  (résolution `stock-lots/by-datamatrix/`, lot + expiration forcés sur la ligne).
  DataMatrix sans lot → fallback recherche CIP classique (comportement inchangé).
- Champ dédié `DatamatrixScanField.tsx` supprimé, ainsi que le toggle
  `datamatrixEnabled` du header (le scan est toujours actif, déjà le cas via
  la détection CIP). `useDatamatrixScan` expose désormais `processScan` et est
  instancié dans `useFacturationState`.
- Fichiers : `useProductSearch.ts`, `useDatamatrixScan.ts`,
  `useFacturationState.ts`, `Facturation.tsx`, `FacturationHeader.tsx`,
  `FacturationLeftPanel.tsx`, `ProductSearchSection.tsx` ; clés i18n
  `facturation:datamatrix.*` et `enable/disable_datamatrix` retirées (fr/en),
  placeholder recherche mis à jour (« …ou scan datamatrix »).
- Inchangé : le scan DataMatrix des Commandes (`DataMatrixScanBar`,
  `useDataMatrixScanner`) reste autonome.
- Correctif impression étiquettes (`SimplePrintLabelsModal`) : l'AI 17 était
  encodé avec `new Date("MM/YY")` → Invalid Date → « NaN » dans l'aperçu et
  péremption absente à l'impression. Nouveau helper `buildGs1DatamatrixText`
  (MM/YY → `YYMM00`, convention GS1 fin de mois ; ISO supporté) partagé entre
  aperçu canvas et impression SVG. Rendu DM passé de scale 1→3, taille
  7/9 mm → 8/10 mm (lisibilité douchette sur thermique 203 dpi).
- `useProductSearch` : scan datamatrix non parsable → `logger.warn` du brut +
  toast `datamatrix_unrecognized` (aide au diagnostic terrain).

## 2026-10-19 — Bon de réception : regroupement alpha/rayon/forme pour le contrôle des entrées

- Bouton « Imprimer Reçu » devient un bouton split : clic = ordre de saisie,
  chevron ▼ = menu « Regroupement » (Ordre de saisie / Alphabétique /
  Par rayon / Par forme) — `CommandeDetails.tsx`, chaîne `onImprimer` →
  `handleImprimerReception` → `buildReceptionPrintHtml(…, groupBy)`.
- `buildReceptionPrintHtml` : nouveau param `groupBy`
  (`none|alpha|rayon|forme`) ; modes rayon/forme insèrent des lignes
  d'en-tête de groupe (`RAYON : …` / `FORME : …`, « Sans rayon/forme »
  en dernier), tri alpha à l'intérieur de chaque groupe.
- Backend : `CommandeProduitSerializer` expose `produit_rayon`
  (`produit.rayon.name`) et `produit_forme` (`produit.forme.nom`) ;
  prefetch `produits__produit__rayon/__forme` dans `CommandeViewSet`.
- Types `CommandeProduit` + clés i18n fr/en (`orders.print_group_*`,
  `printing.reception.group_*/no_*`).

## 2026-10-19 — Bon de réception commande : lignes compactes et sans retour à la ligne

- `buildReceptionPrintHtml` (`frontend/src/utils/print/printHelpers.ts`) :
  tableau produits en `table-layout: fixed` + `colgroup` (désignation 37 %,
  colonnes chiffrées en largeurs fixes), padding vertical des cellules
  8 px → 4 px (en-têtes 5 px) et `line-height` 1,4 → 1,2 — lignes nettement
  plus resserrées.
- `white-space: nowrap` sur toutes les cellules : fini les coupures dans les
  nombres ou CIP. Le suffixe `(TVA %)` à côté du PA HT est retiré (la TVA
  figure déjà dans les totaux) → colonne PA HT 14 % → 10 %, désignation
  37 % → 41 %. La cellule produit est en 2 lignes : nom pleine largeur en
  ligne 1 (ellipse si vraiment trop long, `title` = nom complet), LOT/EXP
  en 7 pt en ligne 2 — la date de péremption n'est plus jamais tronquée.
- Bloc « Détails de réception » allégé : suppression des lignes « Date
  d'émission » et « Saisie par » (restent « Imprimé le » et « Clôturée
  par ») ; marges du haut resserrées (header 16 px → 8 px, info-grid
  16 px → 8 px, table 12 px → 8 px).

## 2026-10-18 — Résolution massive des stubs MQ via les libellés produits

- `resolve_mq_stubs` reçoit une **passe de résolution directe** : l'id d'un
  stub `MQ-<id>` est un id `MQ_FORM` → renommage avec le vrai libellé produit
  du catalogue MQ (~18 500 stubs), avant la passe d'inférence existante.
- **Passe de nettoyage** : les noms renommés précédemment avec des suffixes
  `(mq-…) (mq-…)` multiples sont consolidés en `base (MQ-<id>)` (779 noms).
  Les partenaires d'interaction ont leurs suffixes de provenance retirés
  avant inférence (finit les noms concaténés illisibles).
- Tronquage propre à 255 car. (max_length) : coupe au dernier espace, le
  suffixe `(MQ-…)` est préservé — `clinical_service` le masque à l'affichage.
- Nettoyage `form_by_id` dans `product_pharma_service` : le nom s'arrête au
  padding fixe (3+ espaces), ce qui élimine les métadonnées binaires en queue.
- Résultat : 37 856 → **17 903 stubs** (~20k résolus : ABILIFY, HUMALOG,
  HARVONI, Lorazépam, Ciclosporine…). Le reste = entités-familles sans
  libellé dans MQ → renommage manuel via l'onglet Substances.

## 2026-10-18 — Renommage manuel des substances MQ (onglet « Substances »)

- Nouvel onglet **Substances** dans `ImportDCIPage` (`SubstancesManager.tsx`) :
  recherche, filtre « non résolues (MQ-…) », renommage inline — pour corriger
  progressivement les ~37 800 stubs `MQ-…` que `resolve_mq_stubs` n'a pas pu
  résoudre automatiquement (le nom pilote les libellés d'alertes en caisse).
- `SubstanceViewSet` : filtre `?unresolved=1` (stubs `MQ-…`), `produits_count`
  exposé dans le serializer, et **écriture restreinte à `IsAdminUser`** (la
  lecture reste accessible à tout utilisateur authentifié). Le `nom` unique
  rejette les doublons en 400 ; chaque renommage est audité.
- `dci-admin/stats` expose `mq_stub_substances` pour suivre la progression.
- Premier onglet renommé « Liaison produits-DCI » pour lever l'ambiguïté.
- 6 tests ajoutés (`SubstanceRenameTest`) : permission staff, filtre, audit,
  rejet des doublons. 30/30 verts.

## 2026-10-18 — Fusion Import DCI + base MQ & gestion manuelle des génériques

- **`ImportDCIPage`** : le menu « Import DCI » intègre désormais la base
  médicamenteuse MQ — carte d'actions lançant en tâche de fond les commandes
  existantes (`import_mq_data` relink CIP, `match_mq_by_name`, `resolve_mq_stubs`)
  via `dci-admin/mq_run` + suivi `mq_job` (polling, sortie affichable).
  `stats` expose `mq_interactions` et `products_with_atc`.
- **Nouvel onglet « Génériques »** (`GenericsManager.tsx`) : sélection d'un
  produit de référence, liste des génériques déclarés (`produit_reference`)
  et des produits partageant une substance/DCI, ajout/retrait de liens.
- **`dci-admin/link_generic` / `unlink_generic` / `generiques`** :
  - le lien est **déclaré** via `produit_reference` + `is_generic` (provenance,
    pas de nouveau modèle/migration) et les substances sont **ajoutées en union** ;
  - refus : auto-lien, produit inactif, lien déjà déclaré vers un autre produit,
    circularité, référence sans substance ;
  - **garde-fou mismatch** : si le générique a déjà des substances et aucune
    ne coïncide avec la référence → 409 `requires_confirmation` (force requis) ;
  - `unlink_generic` n'agit **que** sur les liens déclarés — jamais sur des
    substances issues d'import/liaison manuelle (données cliniques protégées) ;
  - tout est audité (substances ajoutées/retirées, dci copiée/purgée).
- **Sécurité données** : `manual_link` passe de `substances.set()` (écrasement
  silencieux des liens MQ/ANSM) à une union additive ; ids de substances
  validés (404 au lieu de 500). Suggestions `unlinked` ne scannent plus les
  200 premières substances en Python (pré-filtre SQL sur mot le plus long).
- Tests `test_dci_admin_generics` : 24 cas (validation, réversibilité, audit,
  accès staff). Pas de migration requise.

## 2026-10-18 — Détecteur d'interactions dans le panier enrichi (MQ)

- `ClinicalService.check_interactions` prend désormais en compte les entités MQ
  des produits du panier, pas seulement les `Substance` liées :
  - stubs `MQ-<CIP7>` dérivés de `cip1`/`cip2` (CIP13 supporté) ;
  - **groupes d'interaction MQ** (lignes `intxt_id=0` de `MQ_INTER`, ids
    `0xFF…`) : deux produits de la même famille d'effets déclenchent une alerte
    « produits à effets similaires ».
- Déduplication des alertes par paire de produits (gravité la plus sévère
  conservée) ; les libellés d'interaction résolvent les stubs `MQ-…` vers les
  noms de produits `MQ_FORM` / substances renommées.
- Exemple vérifié : AKINETON + TUSSISEDAL → `A_PRENDRE_EN_COMPTE` avec noms
  lisibles ; DUPHASTON + LUTENYL → alerte famille d'effets similaires.

## 2026-10-18 — Support CIP13 pour le matching MQ

- `_extract_cip7` : extrait le CIP7 d'un code `34009`+CIP7+clé ; utilisé par
  `product_pharma_service` (cip1 **et** cip2), `import_mq_data` et
  `match_mq_by_name`. Exemple : LOXEN 20 mg (cip2 `3400932781736`) résout
  désormais `MQ_FORM` + ATC `C08CA04`.
- `match_mq_by_name` : précharge `MQ_CLASS` une seule fois (au lieu de recharger
  le CSV à chaque produit) et tente l'ATC via cip2/CIP13.

## 2026-10-18 — Posologie & noms des substances dans les interactions

- Extraction des textes Mémo pointés par le tail binaire de `MQ_FORM.MYD`
  (`mq_form_tail_memos.csv`) pour récupérer la posologie max / CI de certains
  produits.
- Commande `resolve_mq_stubs` : renomme les stubs `MQ-…` des interactions en
  noms de substances lorsque le principe actif des produits concernés est
  clair (ex. `MQ-428…` → `Bisoprolol`).
- Corrigé `_resolve_other_name` : retournait `None` quand un stub n'était ni un
  produit local ni un MQ_FORM.

## 2026-10-17 — Performance du panneau pharmaco

- Suppression du chargement massif de tous les produits à chaque appel de
  `pharma_data` ; résolution du nom MQ via requête indexée ciblée.
- Mise en cache Redis des réponses `pharma_data` pendant 5 minutes (passage
  d'environ 90 ms à < 1 ms sur les appels suivants).
- Frontend : debounce 120 ms + annulation des requêtes obsolètes dans
  `useProductPharmaData` pour éviter les appels en rafale lors de la navigation
  au clavier dans le panier.

## 2026-10-17 — Amélioration de l'affichage du panneau pharmaco

- `ProductPharmaPanel` revu : header avec principes actifs, badges, onglets
  plus lisibles, regroupement des interactions par gravité, libellés i18n
  des champs posologie.
- Backend : nettoyage des noms `MQ_FORM` (suppression des métadonnées
  binaires), parsing propre des listes d'indications, ajout de `Durée de
  traitement` dans les blocs posologie.

## 2026-10-17 — Matching par nom des produits non reconnus au CIP7

- Nouvelle commande `match_mq_by_name` : pour les produits sans liaison
  substance, elle tente un appariement par tokens du nom (marque + dosage)
  avec `MQ_FORM`. 306 produits supplémentaires ont été liés à leurs
  substances/ATC, portant le total à ~1 037 produits avec données
  médicamenteuses.

## 2026-10-17 — Fix traductions du panneau pharmaco

- Les clés `products:pharma.*` étaient placées à tort sous `detail.pharma` dans
  les fichiers de traduction ; elles sont maintenant au bon endroit
  (`public/locales/{fr,en}/products.json`). Les onglets affichent désormais
  les libellés FR/EN au lieu des clés brutes.

## 2026-10-17 — Panneau pharmaco : auto-sélection du dernier produit ajouté

- `FacturationLeftPanel` : si aucune ligne du panier n'est explicitement
  sélectionnée, le panneau pharmaco affiche automatiquement le **dernier produit
  ajouté**. Avant, il fallait cliquer sur une ligne du panier pour voir le
  panneau.

## 2026-10-17 — Panneau pharmaco en facturation et fiche produit

- Nouvelle API `GET /api/produits/{id}/pharma_data/` (`api/product_pharma_service.py` +
  action `pharma_data` dans `ProduitViewSet`) : posologie (depuis `MQ_MEMO` via
  `MQ_MONOG`/DCI), interactions, principes actifs, classes ATC, génériques.
- Nouveau composant `ProductPharmaPanel` avec onglets Posologie / Interactions /
  Principes actifs / Classes / Génériques.
- Intégration dans `FacturationLeftPanel` : quand une ligne du panier est
  sélectionnée (clavier/souris), le panneau pharmaco remplace l'état vide
  "Prêt pour la vente".
- Intégration dans la fiche produit : nouvel onglet "Pharmaco" dans
  `ProductTabsContent`/`ProductDetailsModal`.
- Hook `useProductPharmaData` + traductions `products:pharma.*` FR/EN.
- Les CSV exportés MQ sont copiés dans `backend/dci/export` (non versionné) pour
  être accessibles au conteneur backend via le volume `./backend:/app`.

## 2026-10-17 — Données médicamenteuses MQ importées (interactions, substances, ATC)

- Analyse de la base MyISAM livrée avec l'ancien logiciel (`dci/*.MYD/.frm`) :
  extraction des schémas records fixes (`analyze_myd.py`) et export CSV
  (`export_dci.py`) des 9 tables (`MQ_FORM`, `MQ_MONOG`, `MQ_INTER`, `MQ_INTXT`,
  `MQ_CLASS`, `MQ_COMMN`, `MQ_EQUIV`, `MQ_MEMO`).
- Nouvelle commande `import_mq_data` (`api/management/commands/import_mq_data.py`)
  qui importe dans l'app existante :
  - substances depuis `MQ_MONOG` (noms + stubs `MQ-{id}` pour les IDs anonymes) ;
  - interactions `MQ_INTER` → `DrugInteraction` avec gravité mappée depuis
    `MQ_INTXT` (P1* → `A_PRENDRE_EN_COMPTE`, P2* → `PRECAUTION`,
    D3* → `DECONSEILLE`, `CONTRE INDICATION` → `CONTRE_INDIQUE`) ;
  - liaison `Produit.substances` via **CIP7** (`Produit.cip1` = `MQ_FORM.id` =
    `MQ_CLASS.class_id`), avec fallback par nom normalisé ;
  - peuplement de `Produit.code_atc` depuis `MQ_CLASS`.
- En dev : 58 704 substances, 206 621 interactions, 702 produits liés, 765 codes
  ATC ajoutés. Vérification de `ClinicalService.check_interactions` : alerte
  `A_PRENDRE_EN_COMPTE` déclenchée entre `AKINETON LP 4MG CP B/30` et
  `TUSSISEDAL SP FL/125ML`.
- Limite / prochaine itération : les substances stubs `MQ-{id}` affichent des noms
  techniques ; à mapper avec les noms de produits/molécules pour des libellés
  utilisateur plus lisibles.

## 2026-10-17 — Journal d'audit : doublon « Signature QZ Tray » supprimé

- `api/views/qz.py` : le `log_audit` de `QzSignView` retiré. Chaque impression de
  ticket via QZ Tray générait 2 à 3 entrées identiques « Signature d'une requête
  QZ Tray (impression) » — QZ Tray signe **chaque** appel (`printers.find`,
  `print`, voire `connect`), pas seulement l'impression. La signature est un
  mécanisme interne d'authentification, pas une action utilisateur ; la
  traçabilité réelle reste assurée par les logs métier (`imprimer_facture` →
  EXPORT, `imprimer_recu`, etc.). Aucun test ne couvrait cette entrée.

## 2026-10-17 — Inventaire Phase 2 : import CSV serveur, sans bouton Enregistrer, tableau virtualisé

- `api/views/stocks/inventaire/csv_import.py` : réécriture complète. L'endpoint
  `import-csv` fait désormais le parsing + matching CIP côté serveur —
  normalisation identique au frontend (espaces/tirets/points, majuscules,
  variante sans zéros de tête), index des CIP construit en **une** requête
  (avant : 1 requête SQL par ligne CSV). Support des fichiers avec en-têtes
  (`cip|code|barcode|ean` + `quantite|qte|qty`) **et** positionnels sans en-tête
  (`cip;quantite`) — l'ancienne version exigeait des en-têtes et perdait la 1ʳᵉ
  ligne des fichiers sans. La persistance est déléguée à `bulk_lignes_inventaire`
  : **fusion avec les lignes existantes** (avant : `bulk_create` brut →
  doublons possibles) et retour des lignes sérialisées. La réponse ajoute
  `not_found` (CIP inconnus) pour le rapport téléchargeable côté client.
- `useInventaireEditor.ts` : `handleImportCSV` envoie le fichier en multipart à
  `import-csv` (fini le chargement de tout le catalogue `produits/for_import/`
  et le parsing client) ; toasts not_found/errors/success + téléchargement du
  rapport conservés ; merge via `applyBulkResponse`.
- Bouton **« Enregistrer » supprimé** (`InventaireEditor.tsx`) — redondant avec
  l'autosave (quantités : debounce 1,5 s + intervalle 30 s ; en-tête : `onBlur`).
  `handleManualSave` retiré du hook. Le cleanup au démontage flushe désormais
  les changements en attente (`flushPendingChanges` + `syncLocalOnlyLines(true)`)
  avant d'annuler les timers — auparavant les modifications en cours étaient
  perdues silencieusement.
- Virtualisation du tableau d'inventaire au-delà de **500 lignes**
  (`InventaireDataTab.tsx`) : fenêtre de rendu par spacers (hauteur fixe 44 px,
  overscan 8), le DOM ne monte plus que ~40 lignes au lieu de tout l'inventaire.
  Ligne extraite en composant mémoïsé `InventaireLineRow.tsx` ; handlers du hook
  stabilisés (`useCallback`) pour que la saisie/scroll ne re-render que les
  lignes concernées.
- i18n : `inventaire.import.errors_count_{one,other}` ajouté (fr + en) pour les
  lignes CSV ignorées.
- `api/tests/test_inventaire_bulk.py` : +6 tests `import-csv` (headers,
  positionnel sans en-tête, normalisation CIP, not_found + fusion, inventaire
  validé rejeté, aucun produit valide).

## 2026-10-17 — Perf inventaire : N+1 pre_populate/bulk + lignes renvoyées

- `api/views/stocks/inventaire_main.py` : `pre_populate` utilisait
  `produit.stock_lots.filter(...)` dans la boucle — le `.filter()` court-circuitait
  le `prefetch_related('stock_lots')` et refaisait une requête par produit à lots.
  Remplacé par un `Prefetch` avec queryset filtré (`quantity_remaining>0` ou
  `quantity_reserved>0`) ; la boucle itère désormais sur le cache prefetch.
- `api/views/stocks/inventaire/bulk.py` : correction du N+1 de
  `lignes/bulk/`. Les lignes existantes de l'inventaire sont pré-chargées en une
  requête (`select_related produit/rayon/stock_lot`) indexées par
  `(produit_id, stock_lot_id)` ; les fusions sont collectées puis appliquées via
  `bulk_update` au lieu d'un `.filter().first()` + `.save()` par ligne. Bonus :
  `existing_lots_by_num` restreint au `lot__in` utile, `produits_map` avec
  `select_related('rayon')`.
- `lignes/bulk/` renvoie désormais `lignes` : les lignes créées/fusionnées
  sérialisées (`LigneInventaireSerializer`). Rétrocompatible (clé ajoutée).
- `frontend/src/hooks/inventaire/useInventaireEditor.ts` : nouveau helper
  `mergeBulkLignes` + `applyBulkResponse` — les 4 appels bulk (sync auto des
  lignes locales, save manuel, pré-validation, import CSV) fusionnent les lignes
  renvoyées au lieu de re-GET toutes les lignes. Fallback refetch si `lignes`
  absent. Effet de bord positif : l'import CSV ne perd plus les lignes
  `isLocalOnly` non encore synchronisées.
- `api/tests/test_inventaire_bulk.py` : 5 tests — retour des lignes sérialisées,
  fusion des lignes existantes, merge intra-payload, et bornes de requêtes SQL
  (anti-N+1) pour `lignes/bulk/` et `pre_populate`.

## 2026-10-17 — Fix clôture commande : éviter lots orphelins

- `api/serializers/orders.py` : `validate_status` bloque désormais le passage
  d'une commande `CLOTURÉE` vers `PREP`/`ATT` via l'API standard. Seule
  l'action `/annuler_reception/` peut ressortir une commande de l'état clôturé.
- `api/views/commandes/commandes.py` : `perform_update` verrouille la commande
  avec `select_for_update()` et interdit toute modification (`PATCH`) d'une
  commande déjà `CLOTURÉE` (correction du lost update à l'origine du bug #104).
- `api/views/commandes/cloture_mixin.py` : `cloturer` détecte les lots déjà
  présents pour une commande non clôturée et renvoie un message métier clair
  au lieu d'une erreur 500 `unique_produit_lot`.
- `frontend/frontend/src/hooks/commandes/useCommandeNavigation.tsx` :
  `openEditView` refuse désormais d'ouvrir une commande `CLOTURÉE` en mode
  édition et bascule sur les détails.
- `frontend/frontend/src/hooks/commandes/useCommandeAutosave.tsx` : l'auto-save
  ne déclenche plus sur une commande `CLOTURÉE`.
- `frontend/frontend/src/components/Commandes/CommandeForm.tsx` : sécurité
  défensive — le formulaire passe en lecture seule si une commande `CLOTURÉE`
  y parvient (champs et tableau désactivés, sauvegarde bloquée).
- `api/tests/test_commande_cloture_status.py` : tests de non-régression pour
  `PATCH status` et `PATCH` autre champ sur commande `CLOTURÉE`.
- `frontend/frontend/src/hooks/commandes/useCommandeCsv.tsx` : l'import CSV est
  bloqué sur une commande `CLOTURÉE`, limité aux modes `CREATE`/`EDIT`, limité
  à 2 Mo, et protégé par un `try/catch` global pour éviter les plantages silencieux.
- `frontend/frontend/src/utils/commandes/csvImportHelpers.ts` : suppression de
  `calculateNameScore` (dead code non utilisé).
- `frontend/frontend/public/locales/{fr,en}/orders.json` : nouvelles traductions
  pour les erreurs d'import CSV (commande clôturée, mode invalide, taille, erreur
  inattendue).
- Correction de l'affichage des taux de marge en orange après import CSV :
  `taux_marge` stocké avec une virgule (ex. `"1,5"`) n'était pas reconnu par
  `Number()` → `NaN`. Tous les points de création/édition de lignes normalisent
  désormais la valeur avec `normalizeNumberInput` ; `CommandeProductRow` utilise
  aussi cette normalisation pour la comparaison au seuil.
- `frontend/frontend/src/routes.tsx` : suppression de la route `/app/commandes`
  générique. Elle redirige désormais vers `/app/commandes/locales`.
- `frontend/frontend/src/config/appPages.ts` : retrait de l'entrée `/app/commandes`
  de la recherche globale.
- Mise à jour des liens internes (`useOmnisearch`, `useProduitPage`,
  `StockHealthDashboard`) pour pointer sur `/app/commandes/locales`.
- Correction du rafraîchissement de la liste des commandes : le cache backend
  liste (`SimpleListCacheMixin`, TTL 120s) n'était pas invalidé lors des
  modifications car `CommandeViewSet.perform_update` avait été surchargé sans
  appeler `self._invalidate_cache()`. Ajout de l'invalidation dans
  `perform_update`, `bulk_sync`, `cloturer` et `annuler_reception`.
- Allègement du journal d'audit lors de la validation/édition d'une commande :
  suppression des logs `CREATE`/`UPDATE`/`DELETE` `CommandeProduit` et des
  `PRICE_CHANGE` individuels dans `bulk_sync`. Le journal conserve la
  création, la modification d'en-tête et la clôture au niveau `Commande`.
- Correction du rafraîchissement après suppression groupée et fusion de
  commandes : invalidation du cache liste `commandes_list:*` dans
  `CommandeBulkActionsMixin.bulk_delete` et `merge`.
- Impression des rapports de clôture via QZ Tray : création d’un générateur
  ESC/POS (`clotureEscpos.ts`) et d’une fonction `printClotureSmart` qui
  essaie QZ Tray en priorité puis fallback HTML. Branché sur le journal de
  caisse et l’historique des clôtures. Les duplicatas de tickets de caisse
  utilisaient déjà QZ Tray via `printTicketSmart`.
- Commande #104 : statut remis en `CLOTURÉE` (lots déjà créés, stock cohérent,
  aucune vente).

## 2026-10-16 — UI/impression : stats ventes 1 ligne + fixes modals & ticket

- **Ventes.tsx — `SalesQuickStats` en une ligne** : les 5 cartes (CA, encaissé,
  dettes, top vendeur, top produit) deviennent une bande compacte
  `flex`/`divide-x` avec défilement horizontal sur petit écran.
- **Formule corrigée** : CA = `total_ttc` (avant : `total_regle +
  total_en_compte` → sous-estimé sur les ventes partiellement réglées) ;
  dettes = `total_ttc - total_regle` (avant : `total_en_compte` seul, qui
  ne compte que les paiements explicitement tagués `en_compte`).
- **Bouton « Facture A4 » cassé** : `ClientNameModal` (div inline z-50)
  s'ouvrait derrière le Dialog Radix du ticket et était incliquable
  (pointer-events lock). Converti en `PremiumModal` (portail Radix).
- **Ticket ESC/POS** : numéro en clair + « ZENITH POS SYSTEM » imprimés
  après le code-barres (HRI reste désactivé), espacement.
- **QZ Tray** : retry ×3 sur le fetch certificat — un échec transitoire ne
  dégrade plus la connexion en « anonymous » (Remember/Allow grisé).
- **stats_jour : top vendeur/produit gonflés** — `annotate(Count('paiements'))`
  créait un JOIN qui multipliait les lignes → `Sum(montant_regle)` comptait
  chaque facture × son nombre de paiements (mesuré : 510 697 F affichés vs
  359 662 F réels, 55 « ventes » vs 42). Remplacé par `exclude(paiements
  __isnull=True)` — NOT EXISTS, aucune multiplication.

## 2026-10-16 — Fix vendeur sudo ignoré en caisse centralisée

- **Régression corrigée** : depuis le commit POS mobile (`2dc17d18`),
  `validate_sudo_mode` n'était appelé dans `finaliser` que si
  `required_permissions` était non vide — or en caisse centralisée il est
  vide pour une vente normale. Les credentials sudo envoyés par le frontend
  (le vendeur confirme son identité à chaque vente) étaient donc ignorés →
  `created_by` = compte connecté au lieu du vendeur.
- `sales_actions.py` : `validate_sudo_mode` est maintenant aussi appelé
  quand des credentials sudo sont fournis sans permission requise —
  vendeur = validateur sudo à nouveau ; sans credentials (mobile), le
  vendeur reste le compte connecté.
- 3 tests de non-régression ajoutés (`test_facturation.py`) : sudo →
  vendeur = validateur, mauvais mot de passe → 403, sans sudo → vendeur =
  compte connecté. 11/11 OK.

## 2026-10-16 — Audit : derniers items + fix actions hors choices

- `AUDIT_JOURNAL.md` intégralement traité — 5 items restants bouclés.
- **Bug silencieux corrigé** : `avoirs.py` loguait `'AUTO_VALIDATE'` (13
  caractères) dans un champ `max_length=10` → les lignes étaient rejetées
  par PostgreSQL en silence (log_audit avale l'erreur). Choices
  `VALIDATE`/`AUTO_VAL` ajoutés à `AuditLog.Action` + migration 0275.
- Nouveaux tracés : `feedback` post (CREATE), `licence` dismiss
  (UPDATE), `qz` sign (OTHER — usage clé privée serveur), `auth`
  verify_password (OTHER succès **et** échec — signal de sécurité),
  tests WhatsApp/Telegram (OTHER sur envoi réel).
- `lock`/`unlock` commandes/inventaires **exclus volontairement** :
  verrous Redis éphémères 30 s sur ouverture de formulaire, aucune
  donnée modifiée — documenté dans `AUDIT_JOURNAL.md`.
- Pattern sudo : convention désormais systématique — log métier +
  `SUDO_VAL` distincts.

## 2026-10-16 — UI : horloge permanente dans la barre du haut

- Nouveau `components/common/HeaderClock.tsx` : date complète + heure
  (`16/10/2026 · 14:32`, `formatDate`/`formatTime`, locale fr/en),
  `text-base font-semibold`, tick aligné sur le changement de minute
  (pas de polling), `tabular-nums` anti-jitter, tooltip `title`.
- Affichée dans le header principal (avant le badge licence) et dans la
  barre du mode POS (emerald).
- `GlobalSearchTrigger` légèrement réduit (h-9→h-8, sm:w-80→w-64,
  lg:w-96→w-80) pour laisser la place sans chevauchement sur petit écran.
- `UserHeader` : tout regroupé dans le dropdown utilisateur — la barre
  ne garde que l'avatar (badge de messages non lus déplacé sur l'avatar).
  Dropdown : Messages (badge), Mode sombre, Feedback (admins), FR/EN,
  Licence (admins), Déconnexion.

## 2026-10-16 — Audit : instrumentation massive des endpoints (`views/`)

- Tracé `AuditLog` ajouté sur quasiment tous les endpoints d'écriture et
  d'export du backend — suivi détaillé dans `AUDIT_JOURNAL.md`.
- Nouveau `backend/api/audit_mixins.py` : `AuditedViewSetMixin` journalise
  create/update/destroy automatiquement sur les ViewSets sans `perform_*`
  custom ; logs explicites `log_audit` dans les méthodes existantes sinon.
- **Ventes / caisse** : `marquer_payee`, `perform_create`/`perform_update`
  factures, `creances/vider`, `facture-produits`, cycle de vie des postes
  (`PosteVenteViewSet` activer/ouvrir/fermer/forcer-fermeture +
  `PosteCaisseViewSet` CRUD via mixin), `AvoirClientViewSet` update/destroy.
- **Stock / inventaire** : `StockLotViewSet` CRUD, `PromisViewSet`
  (create/delivrer/annuler+réintégration en `STOCK_ADJ`/bulk/destroy),
  `InventaireViewSet` create → **`INVENTORY_CREATE` enfin utilisé** +
  destroy/pre_populate/lignes/import-csv/merge-duplicates,
  `LigneInventaireViewSet`, `RelationTransformationViewSet`, ruptures,
  signalements besoins, `bulk_transfer_to_shelf`, toggles actif/public,
  `recalculate_rotation`.
- **Commandes / prix** : `CommandeViewSet` CRUD + merge + ajout produits,
  `CommandeProduitViewSet` (create/`bulk_sync` → **`PRICE_CHG` quand
  `selling_price`/`cost_price`/`tva` réécrits**), `correct_lot`,
  `OrderScheduleViewSet` + trigger-now, `AvoirViewSet`/`LigneAvoirViewSet`.
- **Produit** : `perform_update` (→ `PRICE_CHG` si prix modifié) et
  `perform_destroy` (soft-delete) tracés — complète le `perform_create`.
- **Financier / admin** : `paiements.py` (montant+mode en détails),
  `comptabilite.py` (4 ViewSets CRUD + `initialiser_historique` +
  `creer_lettrage`), `system_admin.py` (restore, pitr_restore, run_update,
  schedules, backups, check_update), `licence.py` (install/delete),
  `code_backup.py` (restore tracé AVANT extraction du ZIP sur le code source),
  `purge.py` (purge produits en masse, import, maj, exports).
- **Imports / prix** : `import_views.py`, `produit_import.py` (CREATE BULK +
  compteurs), `margin_views.py` (`PRICE_CHG` sur recalcul marges).
- **Métier** : `clients.py` (CRUD + `add_depot` argent + `merge` + bulk_delete),
  `users.py` (`LOGIN` sur connexion réussie + logout + TeamViewSet),
  `fournisseurs.py` (create/update + toggle_active), `coupons.py` (utiliser),
  `promotions.py`, `objectifs.py`, `configuration_objectifs.py`,
  `categories.py`, `formes.py`, `groupes.py`, `substances.py`,
  `planning.py` (shifts + congés approve/reject), `dci_admin.py`,
  `interactions.py`, `settings.py`, `communication.py` (envoi SMS tracé).
- **Exports** (`Action.EXPORT`) : `etat_inventaire.py` (PDF),
  `historique_ventes.py` (xlsx), `rapports/inventory.py` (stocks morts CSV,
  balance stock xlsx, valeur stock pdf), `categories.py` (2 PDF),
  `code_backup.py` (ZIP code source), `purge.py` (3 exports).
- Convention : `AuditedViewSetMixin` pour les ViewSets sans `perform_*` custom,
  logs explicites sinon ; `object_id='BULK'` + compteurs pour les opérations
  en masse ; tracé AVANT suppression ; `log_audit` ne bloque jamais la requête.

## 2026-10-16 — Audit : création produit tracée dans le journal

- `ProduitViewSet.perform_create` ajouté : `POST /produits/` écrit
  désormais un `AuditLog` `CREATE` (utilisateur, IP, nom, type, prix de
  vente) — avant, seules les actions bulk étaient tracées, la création
  unitaire passait sous le radar.
- Bonus : `SearchCache.invalidate_all_products()` appelé à la création
  (comme update/delete) — un nouveau produit apparaît immédiatement dans
  les recherches au lieu d'attendre le TTL du cache.
- ✅ `perform_update` (avec `PRICE_CHG` si le prix change) et
  `perform_destroy` tracés depuis — voir entrée « instrumentation massive ».
- Vérifié : création via API → 201 + `AuditLog` CREATE écrit ; déployé.

## 2026-10-16 — Perf backend : correction de 19 N+1 sur les listes

- Audit ORM des ViewSets les plus consultés ; ajouts de `select_related` /
  `prefetch_related` (avec `Prefetch` filtré + `to_attr` quand le serializer
  applique son propre filtre) :
  - `GET /factures/` : + `remise_validated_by`/`prix_validated_by`, prefetch
    `avoirs_clients` filtré `VALIDEE` consommé par `get_avoirs_clients`
    (fallback intact).
  - Layout `omnisearch` factures/commandes : `get_produits_details` n'appelle
    plus `.select_related()` sur un manager préfetché (clonait le queryset →
    1 requête/facture).
  - `GET /clients/` : `prefetch ayants_droit` en list (COUNT par client avant).
  - `GET /clotures-caisse/` : `user`/`cloture_par`/`poste_caisse`.
  - `GET /creances/` : `get_montant_paye` consomme l'annotation `paid_amount`.
  - `GET /commande-produits/` : prefetch `stock_lot` ; `GET /facture-produits/` :
    prefetch `allocations__stock_lot`.
  - `GET /fournisseurs/{id}/catalogue/` : `.only()` complété (`cip4` manquant →
    requête deferred par produit).
  - `GET /produits/{id}/` + `bulk-detail` : prefetch `stock_lots` avec
    `select_related('produit','fournisseur')` ; `get_stock_lots` consomme
    `active_lots` (tri Python équivalent, NULLS LAST préservé).
  - `GET /inventaires/{id}/` + `/lignes-inventaire/` : prefetch `lignes` +
    `produit`/`rayon`/`stock_lot` (N+1 massif sur gros inventaires).
  - `GET /avoirs/`, `/promotions/`, `/coupons/`, `/reappro-sessions/` :
    relations sérialisées couvertes.
  - `stock-adjustments` : mémoïsation des motifs custom `ConfigurationOption`.
- Suspects restants documentés pour plus tard : `sessions-caisses`
  (agrégat ventilation/session), export Excel `historique-ventes` (1 requête
  paiements/jour), `bulk_check_unpaid` (boucle métier POST).
- Zones sensibles non touchées : `caisse/bulk_create`, `ventes/finaliser`,
  validateurs de vente. 0 migration.
- Vérifié : `manage.py check` OK, 202 tests backend Docker OK (facturation,
  créances, clôtures, inventaires, promotions, mouvements…).

## 2026-10-16 — Découpage god components (Maintenance, HistoriqueClotures)

- `Maintenance.tsx` : 1919 → 176 lignes. Nouveau dossier
  `components/maintenance/` (24 fichiers : hooks `usePurgeTables`,
  `usePharmacySettings`, `useRetention`, `useProductsMaintenance`,
  `useBackupRestore`, `useManualUpdate` + cartes/onglets/dialogues typés).
- `HistoriqueClotures.tsx` : 1456 → 43 lignes. Nouveau dossier
  `components/caisse/clotures/` (types, utils, header, sessions, stats,
  tables, 2 dialogues) + hook `hooks/caisse/useHistoriqueClotures.ts`
  (pattern identique à `useJournalCaisse`).
- Comportement identique (JSX verbatim, même ordre d'effets de mount, clés
  localStorage inchangées), API publique inchangée (lazy routes OK).
- `utils/formatters.ts` : nouveau `formatCompact` (notation compacte via le
  cache `getFormatter`) utilisé dans `ClassementVendeurs` et
  `StatistiquesFournisseur` — fin des `Intl.NumberFormat` recréés par tick.
- Vérifié : `tsc --noEmit` OK, ESLint OK, build prod OK (53 s), tests
  JournalCaisse 5/5 + routes 66/66.
- Hygiène repo : suppression `NUL` (artefact `> nul`), `temp_check_syntax*.py`,
  `temp_edit_hook.py`, branches mortes `feature/vitrine-publique` (mergée) et
  `fix-crashes-*` (ancien historique pré-rewrite).

## 2026-10-16 — Étagère « proches péremption » (marquage par lot)

- Nouveau workflow terrain : le pharmacien déplace physiquement les lots
  en fin de vie sur une étagère dédiée devant pour qu'ils partent en
  premier — la fréquence de collecte reste libre (filtre existant par
  période). Choix de modèle : marquage **au niveau du lot**
  (`StockLot.deplace_peremption_le`, DateTime nullable — NULL = en rayon
  normal, timestamp = moment du déplacement), PAS un rayon produit :
  seule une partie du stock d'un produit est déplacée.
- Backend : `POST /stock-lots/marquer_rayon_peremption/`
  `{lot_ids: [...], deplace: bool}` — bulk, non destructif (quantités
  inchangées) → pas de sudo, tracé en `AuditLog`. Filtre de liste
  `?en_rayon_peremption=true/false` + `ordering_fields` étendu. Champ
  exposé dans `StockLotListSerializer`. Migration 0274 : `AddField`
  sans index + `CREATE INDEX CONCURRENTLY` (`atomic=False`, convention
  prod).
- Web `Perimes.tsx` : 4ᵉ onglet « Étagère » (compteur, colonne
  « Déplacé le », retrait unitaire ou groupé via sélection), dans la
  liste de collecte les lots marqués **restent visibles** avec badge
  ambre « Étagère » sous le produit, bouton épingle par ligne
  (marquer/retirer), actions groupées dans le menu de sélection,
  colonne « Étagère » (✓) dans l'export Excel.
- Mobile `PeremptionScreen` : puce « Étagère » → liste dédiée
  alpha/FEFO, bouton épingle par ligne (marquer/retirer, mise à jour
  locale immédiate), badge ambre sur les lots marqués en vue collecte.
- i18n fr/en : `stock.perimes.shelf.*` + `peremption.shelf_*` (mobile).
- Vérifié en Docker : migration OK, marquage/démarquage OK, lot marqué
  toujours présent dans `expiring_within_days`, quantité inchangée,
  filtre dédié OK. Builds web + typecheck mobile propres.

## 2026-10-15 — Web produits : création pré-remplie depuis la recherche

- Page « Gestion des produits » : le bouton « Créer un produit » de
  l'état vide (aucun résultat) ouvre désormais le modal de création avec
  le champ **Nom** pré-rempli par le texte recherché — plus besoin de
  retaper le libellé d'un produit absent. `useProduitPage` expose
  `handleOpenCreate(name?)` + `createInitialData` (passé en
  `initialData` à `ProduitFormModal`, déjà supporté) ; le bouton
  « Nouveau » de l'en-tête ouvre un formulaire vierge comme avant.
- `ProduitFormModal` : le champ « Stock initial » passe à **0 grisé**
  (non saisissable, hint « mis à jour via les entrées en stock »,
  i18n fr/en) — le stock initial se saisit par les entrées en stock,
  pas par la fiche produit.

## 2026-10-15 — Mobile : stock temps réel via ws/stock/

- `mobile-facturation` se connecte au broadcast Channels `stock_updates`
  (endpoint backend déjà en place — aucun changement backend) : à chaque
  `{type:'stock_update', produits:[...]}` le stock affiché se met à jour
  en direct — fini le « je dis au client c'est dispo → à l'envoi c'est
  parti » quand une vente passe sur un autre poste entre-temps.
- Nouveau `useStockStore` (overrides par produit, cap 2000) + hook
  `useStockRealtime` (port du web : ping 30 s, reconnect 3 s, pas de
  boucle sur 4001/4401, cleanup au logout, monté dans `App.tsx`).
- `useCartStore.patchStocks` met à jour `product.stock` des lignes du
  panier → pré-check promis/forçage sur du frais ; les lots des lignes
  concernées sont re-fetchés en débouncé 500 ms (badge FEFO exact,
  `quantity_remaining` absent du broadcast). `addProduct` applique
  l'override (`effectiveStock`).
- `ProductRow` (les 4 écrans), fiches produit ajustement/signalement et
  méta `EntreeStockLineModal` affichent l'override temps réel.
- `CartItemRow` affiche désormais « Stock: X » par ligne (masqué pour
  les services) — vert / ambre < 5 / rouge ≤ 0 comme le web, et rouge
  aussi quand la quantité demandée dépasse le stock disponible.
- Exactitude renforcée : resync des produits du panier à chaque
  (re)connexion WS (comble les updates ratées + brouillon restauré),
  relecture du stock de chaque ligne avant le modal promis quand le
  flux est coupé (`refreshCartStocks`), indicateur `StockLiveIndicator`
  (Wifi/WifiOff) dans l'en-tête de tous les écrans.
- Nouvel écran `PeremptionScreen` (carte accueil) : lots proches de la
  péremption via `GET /stock-lots/?expiring_within_days=N` (backend
  existant), horizons 30/60/90/180 j, synthèse « N lots · valeur en
  jeu », badge J-N coloré par urgence, périmés inclus en tête de liste.
- Péremptions mobile : puces d'horizon affichées en **mois** (1/2/3/6)
  au lieu de jours — `expiring_within_days` reste le paramètre API ;
  badge des lignes en mois aussi (« Expiré » / « J-N » ≤ 30 j /
  « N mois » au-delà).
- Logout mobile : libération des postes POS actifs du vendeur
  (`mes_actives` → `fermer` pour chaque `mode_pos` sans caisse,
  fire-and-forget avant de vider la session). Limite : `fermer` refuse
  s'il reste des ventes impayées sur le poste → assouplissement backend
  à évaluer selon les tests terrain.
- Ajustement mobile : déblocage du bouton « Appliquer » — 1er lot FEFO
  pré-coché, mode « nouveau lot » auto quand aucun lot, ligne d'aide
  expliquant ce qui manque sous le bouton, motifs custom dédupliqués,
  lots resynchronisés après envoi. Édition rayon/forme depuis la fiche
  produit (`OptionPickerModal` + `PATCH /produits/{id}/`).
- Péremptions : classement Date / Rayon / Forme (mobile + web
  `Perimes.tsx`) pour la collecte physique — groupes alpha avec
  en-têtes, lots alpha + FEFO, « Non classé » en dernier. Backend :
  `StockLotListSerializer` expose `produit_rayon`/`produit_forme`
  (select_related élargi, pas de N+1). Redémarrage backend requis.
- Périmés web : bouton « Excel » dans l'onglet Liste — export via
  `exportToExcel` (en-tête pharmacie) des lots dans l'ordre affiché,
  colonnes Rayon/Forme/Produit/Lot/Expiration/Fournisseur/Qté/Valeur —
  feuille de collecte prête à imprimer.

## 2026-10-14 — Thème visuel unifié pour tous les graphiques Recharts

- Nouveau `src/lib/chartTheme.ts` : props partagés (tooltip carte blanche
  arrondie + ombre, axes épurés sans lignes, grille horizontale discrète,
  barres arrondies `radius 6` + `maxBarSize`, donut `cornerRadius` +
  séparation blanche, légende uppercase, curseurs barres/lignes).
- `StatistiquesFournisseur` : histogramme CA/marge avec dégradés, axe Y en
  notation compacte (`1,2 M`), noms tronqués ; donut avec `nameKey` +
  segments arrondis.
- `ModuleFinancier` (4 graphiques), `ClassementVendeurs` (2), `AnalyseTemporelle`
  (3), `SupplierDashboard` (donut répartition dette, `nameKey` ajouté),
  `InventaireAudit` (barres horizontales) : même thème appliqué.
- Fichiers contenant uniquement des icônes lucide `PieChart`/`BarChart`
  identifiés et exclus du scan.

## 2026-10-14 — Nettoyage du repo git + réécriture d'historique

- `git rm --cached` sur 1951 fichiers non essentiels : `postgres_data/`
  (données PostgreSQL brutes, 81 MB), `backend/rapports/`, `db.sqlite3`,
  `.coverage`, `.idea/`, `*.so` compilés, `frontend/.env`,
  `eslint_errors.json`, `tests.rest` — tous conservés sur disque.
- `.gitignore` complété : `postgres_data/`, `postgres_wal_archive/`, `pg_wal/`,
  `.coverage`, `coverage.xml`, `backend/rapports/`, `*.rest`,
  `eslint_errors.json`.
- Historique réécrit via `git filter-repo` : purge de `postgres_data/`,
  `backups/*.sql` (~80 MB × 15 dumps), `node_modules/`, `lint_report.json`,
  `unified_meds.txt` et des artefacts ci-dessus dans **tous** les commits.
  `.git` : 199 MB → 152 MB (le reste = `donnees mysql`, `fic_cis_cip`,
  `dci_data.json`, fixtures — conservés volontairement).
- ⚠️ Après réécriture : `git push --force-with-lease origin main` requis ;
  les autres clones doivent être re-clonés ; les branches distantes
  `feature/vitrine-publique` et `fix-crashes-*` gardent l'ancien historique
  tant qu'elles ne sont pas supprimées/rewrites.

## 2026-10-14 — Motion design subtil sur le dashboard (framer-motion)

- Première utilisation de `framer-motion` (déjà installé) : variants partagés
  créés dans `src/lib/motion.ts` (`fadeInUp`, `staggerContainer`,
  `staggerFadeContainer`, `tabContent`, `popover`) — fade + slide-up ~300 ms,
  stagger ~50-60 ms, style discret adapté à une app métier.
- `DashboardShadcn` : `MotionConfig reducedMotion="user"` (respecte
  `prefers-reduced-motion`), transition `AnimatePresence` entre les onglets,
  menu d'actions animé (pop).
- `PerformanceOverview` : cascade d'entrée sur les cartes KPI, alerte réappro,
  graphiques et tables. `DashboardVendeur` : même traitement (header, objectif,
  KPI, sparkline, top produits). `FinancialSummary` et `StockIntelligence` :
  fade-in échelonné des cartes.
- Navigation globale : `Layout` enveloppe l'app dans `MotionConfig
  reducedMotion="user"` + fondu (`pageFade`, 200 ms, sans déplacement) à chaque
  changement de route ; `Sidebar` anime les groupes/items en cascade au
  chargement ; dropdown de `UserHeader` animé (remplace les classes
  `animate-in` mortes — `tailwindcss-animate` n'est pas installé).
- Page Produits : entrée échelonnée header + panneaux liste/détail, fondu à la
  sélection d'un produit (clé `selectedProduit.id`) et au changement d'onglet
  de la fiche (`ProductTabsContent`).
- Fix : le mock `requestAnimationFrame` synchrone de `src/test/setup.ts`
  provoquait une récursion infinie avec le frameloop de framer-motion →
  passé en `setTimeout(..., 0)`.
- Fix au passage : imports `TFunction` déplacés de `react-i18next` vers
  `i18next` (v16 ne ré-exporte plus les types) et cast `as unknown as` pour
  l'interop `bwip-js` dans `SimplePrintLabelsModal.tsx`.
- Vérifié : `tsc --noEmit` OK, ESLint OK, build prod OK, tests frontend
  463/463 (Ventes skippés hors scope).

## 2026-10-14 — Étiquettes fiche produit unifiées avec le module commandes

- La fiche produit ouvre désormais `SimplePrintLabelsModal` (même modale que les
  commandes) au lieu de télécharger un PDF A4 basique : formats 40×20/30×15 mm,
  champs configurables, CODE128 ou GS1 Datamatrix, aperçu fidèle.
- Mode « produit » de la modale : prop `produits` sans `commande` ; quantité
  fixe par produit (pas d'unités reçues) ; champs N° commande/facture masqués ;
  lot/péremption/date d'entrée/fournisseur remplis depuis le lot FEFO
  (`stock_lots`) ou la fiche produit ; sous-titre = nom du produit.
- Formateurs de dates mutualisés (`toMMYY`, `toShortDate`) entre les deux modes.
- Endpoint backend `POST produits/generate_labels/` (PDF reportlab) supprimé ;
  dialogue quantité et clés i18n orphelines retirés.
- Fichiers : `SimplePrintLabelsModal.tsx`, `ProduitShadcn.tsx`,
  `useProduitPage.ts`, `produit_actions/export.py`, locales `labels`/`products`
  fr/en.
- Vérifié : TypeScript OK, ESLint ciblé OK, `manage.py check` OK, Commandes 6/6
  et routes 66/66, build production OK.

## 2026-10-14 — Fiabilité Lot 4D : encaissement atomique et idempotent

- Idempotence renforcée : clé scopée utilisateur + endpoint, empreinte du payload,
  conflit `409` si une clé est réutilisée avec un contenu différent.
- Cache de succès publié après la transaction SQL (ordre des décorateurs corrigé).
- Caisse centralisée : coupon + paiements mixtes + statut + montants ticket dans
  une seule transaction `caisse/bulk_create`; validation complète avant écriture.
- Idempotence ajoutée à validation facture, marquage payé, sync mobile (UUID),
  paiements caisse unitaires/groupés et recouvrements de créances.
- Correction : `_check_poste_vente` était décoré par erreur à la place des
  endpoints caisse.
- Frontend : une requête groupée remplace la chaîne de POST partiellement
  validables ; clés ajoutées aux paiements de créances.
- Tests : backend financier 33/33, TypeScript/ESLint, frontend 462 + routes 66/66.
- 4B/4C abandonnés définitivement à la demande produit.

## 2026-10-14 — UX Lot 5C : tables prioritaires standardisées

- `shadcn/table.tsx` accepte `containerClassName` pour les zones scrollables et
  en-têtes fixes sans conteneur ou bordure en double.
- Journal de caisse, Produits et Ventes migrés sur le même socle sémantique
  `Table` / `TableHeader` / `TableBody`, sans modifier la logique métier.
- En-tête Produits désormais fixe ; vue mobile, clavier, sélection, états et
  pagination existants préservés.
- Inventaires et Fournisseurs sont déjà des listes/cartes responsives, donc ne
  nécessitent pas de conversion artificielle en tableau.
- Vérifié : TypeScript, ESLint, JournalCaisse 5/5, build production OK.

## 2026-10-14 — UX Lots 5B/5D : états standardisés, DaisyUI confirmé absent

- `JournalAudit` : bannière d’erreur ad hoc remplacée par `ErrorState` + Réessayer.
- Audit précis : aucune classe DaisyUI réelle en JSX ; dépendance déjà retirée de
  `package.json`. Il ne reste que des sélecteurs morts dans le thème
  `.theme-midnight` (`index.css`), sans impact.
- Reste 5C (standardisation des ~55 tables) : à traiter écran par écran.
- Fichier : `JournalAudit.tsx`.
- Vérifié : TypeScript, ESLint, 18 tests ciblés OK.

## 2026-10-13 — UX : « Détails flux » replié par défaut

- La barre Détails flux (puces par mode, activité intervalle, solde opérationnel)
  est repliée derrière un bouton bascule — contenu redondant avec les cartes KPI
  et la ventilation déjà visible dans la modale de clôture.
- Choix persisté (`localStorage journal_caisse_show_flow`).
- Fichier : `caisse/JournalCaisseStats.tsx`.
- Vérifié : TypeScript, ESLint, JournalCaisse.test 5/5, déploiement OK.

## 2026-10-13 — UX : en-tête compact du Journal de caisse

- Réorganisation en **2 lignes** au lieu de 3 : titre + statut de clôture +
  actions sur la première ; segment Tout/Entrées/Sorties + recherche + mode +
  caissier + dates sur la seconde.
- Le bandeau de statut de clôture devient une **pastille compacte** (icône +
  texte tronqué, détail au survol) — le blocage reste visible en permanence.
- Libellés des boutons masqués sous `md` (icônes + tooltip) pour les petits
  écrans type iPad.
- Fichier : `caisse/JournalCaisseFilters.tsx`.
- Vérifié : TypeScript OK, ESLint OK, JournalCaisse.test 5/5, build + déploiement
  frontend OK (HTTP 200).

## 2026-10-13 — UX Lot 5A : modales de caisse standardisées

- **Clôture du Journal de caisse** : remplacement du `<dialog>` natif et de
  l’écouteur clavier manuel par le `Dialog` shadcn/Radix (focus trap, Escape,
  overlay, blocage du scroll et attributs ARIA natifs).
- **Historique des clôtures** : migration des modales Détail de clôture et Détail
  de session vers le même composant shadcn, avec `DialogTitle` et
  `DialogDescription` sémantiques.
- Aucun `<dialog>` HTML natif ne subsiste dans `src/`.
- Le test Journal de caisse vérifie désormais le rôle `dialog` et la fermeture
  par Escape.
- Fichiers : `JournalCaisseClosingModal.tsx`, `HistoriqueClotures.tsx`,
  `JournalCaisse.test.tsx`.
- Vérifié : TypeScript OK, ESLint ciblé OK, test Journal de caisse 5/5 OK ;
  suite complète 462/463 avec un timeout ponctuel de `ProduitShadcn`, puis test
  de routes relancé seul 66/66 OK.

## 2026-10-13 — UX Lot 4A : contraintes de caisse visibles

- **Facturation** : l’action Encaisser affiche maintenant en permanence pourquoi
  elle est indisponible (vérification en cours, aucun poste sélectionné ou aucune
  caisse ouverte) et reste désactivée tant que la contrainte n’est pas levée.
- **Clôture** : le Journal de caisse indique avant l’ouverture du dialogue si un
  caissier doit être sélectionné, si sa session active bloque la clôture ou si la
  clôture est disponible.
- **Dialogue de clôture** : la raison bloquante reste visible près de l’action de
  confirmation (session active ou montant réel/billetage manquant), avec un état
  positif lorsque toutes les informations requises sont présentes.
- Traductions fr/en ajoutées dans `facturation.json` et `cash_journal.json`.
- Fichiers principaux : `useFacturationState.ts`, `ActionButtons.tsx`,
  `FacturationRightPanel.tsx`, `JournalCaisseFilters.tsx` et
  `JournalCaisseClosingModal.tsx`.
- Vérifié : TypeScript OK, ESLint ciblé OK, 13 tests ciblés OK et 463 tests
  Vitest OK.

## 2026-10-13 — 🗂️ UX Lot 3C : hubs Stock et Rapports

- **Pages hub** : `hubs/FeatureHub.tsx` affiche les fonctionnalités d’un domaine
  en tuiles regroupées par sous-section, filtrées selon les permissions.
- **Nouvelles routes** : `/app/stock` (Centre Stock) et `/app/rapports`
  (Centre de Rapports), protégées par `PermissionRoute`.
- **Entrées « Vue d’ensemble »** en tête des sous-menus Stock et Statistiques.
- **Logique partagée** : `filterNavItemsForUser` et `groupNavSubMenus` exportés
  de `navConfig.tsx` — sidebar et hubs utilisent la même source.
- Hubs indexés dans `APP_PAGES` (Omnisearch + titre de page) et traduits fr/en.
- Fichiers : `hubs/FeatureHub.tsx`, `navConfig.tsx`, `routes.tsx`,
  `appPages.ts`, `Sidebar.tsx`, locales `sidebar` fr/en.
- Vérifié : TypeScript OK, ESLint ciblé OK, 462 tests Vitest OK, build
  production OK, déploiement frontend OK (HTTP 200).

## 2026-10-13 — 🧭 UX Lot 3A/3B : navigation centralisée et regroupée

- **Config unique** : `src/config/navConfig.tsx` centralise les entrées de la
  sidebar (chemin, clé i18n, permission, catégorie, icône, alias hérités,
  groupes). `Sidebar.tsx` consomme cette carte au lieu d’une liste inline.
- **Permissions data-driven** : `aliasPermissions` et `adminOnly` remplacent les
  cas codés en dur ; le comportement d’accès existant est préservé.
- **Commandes fusionnées** : « Commandes Locales » et « Commandes Directes »
  deviennent un parent unique **Commandes** avec sous-sections
  « Locales (Grossistes) » et « Directes (Étranger) ». Chemins et clés de
  permission inchangés.
- **Regroupement des sous-menus** : Stock (12 entrées) en « Opérations » /
  « Pilotage & Analyse », Statistiques (10 entrées) en « Ventes & Performance » /
  « Finance & Produits ». En-têtes affichés en mode étendu et dans les menus
  flottants du mode réduit.
- Fichiers : `navConfig.tsx`, `Sidebar.tsx`, locales `sidebar` fr/en.
- Vérifié : TypeScript OK, ESLint ciblé OK, 461 tests Vitest OK, build
  production OK, déploiement frontend OK (HTTP 200). Reste 3C : hubs
  Stock/Rapports.

## 2026-10-13 — 🔗 UX Lot 2B : alertes actionnables et liens 360°

- **Deep-link produit fiable** : une fiche produit demandée depuis un autre module
  est chargée directement par identifiant, même hors page courante. Les actions
  `edit`, `adjust` et `movements` sont exécutées après ouverture.
- **Commandes** : les actions Modifier, Ajuster et Mouvements de la modale produit
  renvoient maintenant vers la fiche Produits au lieu de rester sans effet.
- **Alertes dashboard** : ruptures, stock dormant, surstock, lots expirants et
  promis ouvrent le produit ou l’écran métier correspondant.
- **Péremption** : les toasts gagnent une action « Voir », les alertes ouvrent
  produit/fournisseur, et les tables Périmés proposent les mêmes liens contextuels.
- **Fournisseurs** : le catalogue fournisseur permet d’ouvrir directement chaque
  fiche produit.
- **API** : `stock-lots/alerts_expiration` retourne `fournisseur_id` pour éviter
  une recherche supplémentaire.
- **Correctif runtime** : les toasts de péremption sont montés dans `Layout`,
  à l’intérieur du routeur, pour conserver la navigation SPA. Le bouton « Voir »
  ouvre directement `/app/perimes?tab=list&expired=false&days=30` (Lots à risque,
  « Déjà périmés » décoché).
- Fichiers principaux : `useProduitPage.ts`, `Commandes.tsx`,
  `StockIntelligence.tsx`, `ExpirationAlertsWidget.tsx`, `ExpirationAlertToast.tsx`,
  `Perimes.tsx`, `FournisseurDetails.tsx`, `stock_lots.py` et locales `dashboard`,
  `stock`, `providers`.
- Vérifié : TypeScript OK, ESLint ciblé OK, 7 tests Django périmés OK, assertion
  Vitest de lien produit ajoutée, 461 tests Vitest OK, déploiement frontend + backend OK.

## 2026-10-13 — ✨ UX Lot 2A : accès rapide à l’information

- **Recherche globale** : le header affiche maintenant un déclencheur visible
  « Rechercher produits, clients, pages… Ctrl K », partagé avec l’Omnisearch via
  `OmnisearchContext`.
- **Contexte de page** : le header indique la catégorie et le titre de l’écran
  courant, avec affichage compact sur petit écran.
- **Pages recherchables** : `APP_PAGES` centralise chemin, titre, catégorie,
  permissions et synonymes ; l’Omnisearch filtre les fonctionnalités accessibles
  et ajoute un aperçu de page.
- Traductions FR/EN ajoutées pour la recherche, les pages et les nouveaux titres.
- Fichiers principaux : `Layout.tsx`, `OmnisearchContext.tsx`, `appPages.ts`,
  `GlobalSearchTrigger.tsx`, `PageTitle.tsx`, `useOmnisearch.ts`,
  `OmnisearchResults.tsx`, `OmnisearchPreview.tsx`, locales `common`/`sidebar`.

## 2026-10-13 — 🛠️ UX Lot 1 complément : périmés et fournisseurs

- **Stock périmé** : la sortie individuelle conserve le dialogue quantité ; la sortie
  groupée demande maintenant une confirmation récapitulant lots et quantité totale
  avant validation sudo `can_manage_perimes`.
- **Restauration périmée** : nouvel endpoint `stock-adjustments/{id}/restaurer_sortie_perimee/`
  et action Historique **Ramener en stock**. L’opération est transactionnelle,
  verrouillée, limitée aux sorties `PERIME`, idempotente (409 au second essai) et
  trace un ajustement inverse + un mouvement `RETOUR` + audit sudo.
- **Fournisseurs** : `include_inactive=false` exclut réellement les fournisseurs
  inactifs/supprimés ; une fiche devenue inactive disparaît de la sélection ; la
  suppression individuelle et groupée ignorent les enregistrements déjà supprimés.
- **Produits** : le filtre de rangement **Fournisseur** est remplacé par **Forme** ;
  Rayon et Forme peuvent être combinés selon l’organisation de la pharmacie.
- Vérifié : `manage.py check` OK, 11 tests Django ciblés OK, TypeScript et ESLint
  ciblés OK, 461 tests Vitest OK, build production OK.
- Fichiers principaux : `Perimes.tsx`, `adjustments.py`, `inventory.py`,
  `fournisseurs.py`, `ProductListPanel.tsx`, `produitService.ts`,
  `test_expired_lot_handling.py`, `test_fournisseur_visibility.py`,
  `catalog.ts`, locales `stock`/`products`, rapport UX.

## 2026-10-13 — ✨ UX Lot 1 : confiance, cohérence et accès sécurisé

- **Produits** : suppression de la sélection multiple sans action ; filtres Rayon et
  Fournisseur rendus accessibles ; dialogues shadcn validés à la place des `prompt()`
  pour les étiquettes et le transfert réserve→rayon.
- **Stock périmé** : sortie de lot via le même dialogue quantité accessible avant la
  validation sudo, avec borne maximale visible.
- **Commandes / Facturation** : action Imprimer inopérante retirée ; faux raccourci
  `Esc` retiré d’Annuler (Escape conserve son rôle de fermeture contextuelle).
- **Omnisearch** : fournisseur → fiche Fournisseur ; actions, liens et groupes de
  résultats filtrés selon les permissions ; `Ctrl/Cmd+K` fonctionne depuis un champ.
- **Sidebar** : permissions Planning/Maintenance/Corbeille alignées avec les routes ;
  sous-menus avec états ARIA et accès clavier en mode réduit ; traductions fr/en.
- Vérifié : TypeScript et ESLint ciblé OK, build production OK, 461 tests Vitest OK.
  Lint global : 29 erreurs préexistantes hors périmètre.
- Fichiers principaux : `ProductListPanel.tsx`, `useProduitPage.ts`,
  `QuantityInputDialog.tsx`, `Perimes.tsx`, `CommandeList.tsx`,
  `OmnisearchResults.tsx`, `useOmnisearch.ts`, `ActionButtons.tsx`, `Sidebar.tsx`,
  locales `products`/`sidebar`, rapport UX.

## 2026-10-13 — 🔍 Audit UX des workflows et de l’accès à l’information

- Audit en lecture seule mené en parallèle sur quatre axes : vente/caisse,
  produits-stock-commandes, navigation globale et cohérence transversale.
- Principaux constats : navigation trop dense (~50 destinations), recherche globale
  peu découvrable, ventes suspendues locales au navigateur, encaissement caisse non
  atomique, actions/filtres visibles mais inopérants, dialogues natifs dans des flux
  métier et liens contextuels incomplets entre entités.
- Priorisation P0/P1/P2, architecture cible, workflows cibles et feuille de route
  enregistrés dans `docs/AUDIT_UX_2026-10-13.md` ; aucune modification fonctionnelle.
- Fichiers touchés : `docs/AUDIT_UX_2026-10-13.md`, `CHANGELOG.md`.

## 2026-10-12 — 🐛 Fix : les services déclenchaient le modal promis

- **Symptôme** : vendre un service (`type_produit = SERVICE`, stock non géré)
  ouvrait le modal de résolution de stock (Promis/Réduire/Forcer) dès que
  `quantite > stock` — un service a typiquement `stock = 0`.
- **Frontend web** : 3 checks de stock ignoraient le flag service —
  `problematicLines` de `useFacturationState` (ouverture du modal), le
  contrôle temps réel de `useSaleCompletion` (toast « stock insuffisant »
  bloquant la vente) et `hasForceSale` de `StockResolutionHandler` (sudo
  inutile si un service cohabite avec un produit en rupture). Tous excluent
  désormais `is_service`/`type_produit === 'SERVICE'`, comme le fait déjà
  `addProduit` (pas de prompt force/substitution) et le backend
  (`_check_stock`, `_allocate_lots`).
- **Backend** : `bulk_refresh` renvoie `is_service` (le check temps réel se
  base sur la donnée fraîche, pas seulement sur le panier ; `.only()`
  étendu à `type_produit`, 0 requête en plus — propriété dérivée).
- **Mobile** : même bug corrigé — `lineDeficit` de `useSendSale` ignore les
  services ; type `Product` complété (`type_produit`, `is_service`, déjà
  présents dans les serializers liste/détail).
- Vérifié : `manage.py check` OK, `is_service` sur queryset `.only()`
  (requête unique), tsc + eslint OK (web + mobile), 73 tests vitest.

## 2026-10-12 — 🔧 update.sh : pull bloqué par dist/ + avertissement rebuild

- `git checkout -- frontend/frontend/dist/` avant `git pull` : `dist/` est
  un artefact tracké souvent "modifié" sur le serveur et `--autostash` ne
  couvre que les rebases → chaque pull échouait sur le merge.
- Détection post-pull des fichiers exigeant un rebuild d'image
  (`middleware_licence`, `utils_licence`, `entrypoint.sh`, `requirements.txt`,
  `Dockerfile`) → bannière "REBUILD D'IMAGE REQUIS" avec les commandes,
  car le hot-deploy `docker cp` est ignoré pour les fichiers Cythonisés.
- Audit races stock : tous les chemins d'écriture en exploitation sont
  verrouillés ; imports Excel classés risque accepté (one-shot install) ;
  convention `recalculate_stock_from_lots` sous verrou documentée dans
  `docs/ANALYSE_PROJET_2026-10-12.md` §6.

## 2026-10-12 — 🐛 Fix 500 sur produit inexistant (adjust_stock / transfer_to_shelf)

- `ProduitStockMixin.adjust_stock` et `transfer_to_shelf` récupéraient le
  produit via `Produit.objects.select_for_update().get(pk=...)` — un pk
  inexistant levait `DoesNotExist` → **HTTP 500 au lieu de 404**.
  Remplacé par `get_object_or_404(...)` (`api/views/produit_actions/stock.py`).
- Détecté par `test_post_smoke` : le balayage générique est maintenant
  **308/308 routes POST < 500** (était 304 + 4 échecs).

## 2026-10-12 — ✅ Renfort de la chaîne de tests (CI + vigile licence + double finalisation)

- **CI** : nouveau job `frontend-test` dans `.github/workflows/ci.yml`
  (`npm ci` + `npm run test:run`, node 20, cache npm) — les ~432 tests
  Vitest ne tournaient jamais en CI (`npm test` = mode watch).
  Script `test:run: vitest run` ajouté à `frontend/frontend/package.json`.
- **`LicenceMiddleware`** : bypass test `sys.argv` remplacé par
  `getattr(settings, 'DISABLE_LICENCE_MIDDLEWARE', …)` — comportement
  inchangé par défaut, mais le vigile devient testable via
  `override_settings(DISABLE_LICENCE_MIDDLEWARE=False)`. Fix au passage :
  `sys.argv[0]` pouvait lever `IndexError` (argv vide) → `any(... for a in sys.argv)`.
- **Nouveau `test_licence_middleware.py`** : licence valide (cache signé
  HMAC `_sign_cache_value`) → 200 ; expirée → 403 `LICENCE_INVALIDE` ;
  clé corrompue en base → 403 ; cache forgé non signé → rejeté ;
  whitelist (`/api/health/`) et kill switch `DISABLE_LICENCE_MIDDLEWARE=True`.
- **Nouveau `test_sale_double_finalization.py`** : `POST /api/factures/finaliser/`
  sur le même devis deux fois (séquentiel + 2 threads via
  `TransactionTestCase`) → {201, 400}, une seule facture, stock décrémenté
  une fois ; même `Idempotency-Key` → réponse rejouée, une seule facture.

## 2026-10-12 — 🛡️ P0 sécurité & infra : 12 correctifs d'audit

Suite de l'audit `docs/ANALYSE_PROJET_2026-10-12.md` — correctifs P0
vérifiés (manage.py check, 19 tests OK, tsc/eslint/build OK, smoke E2E).

**Sécurité backend** :
- `CategoriesListView`/`CategoriesDetailView` : `AllowAny` →
  `IsAuthenticated` + audit log sur POST/PUT/DELETE ; `cache_page(300)`
  retiré sur `categories/` (bypass d'auth — GET caché resservi aux
  non-authentifiés). Vérifié : 401 sans token, frontend inchangé.
- WebSockets : auth obligatoire dans `CashierConsumer`, `PDAConsumer`,
  `CaisseCentraliseeConsumer` (close 4001) — `useCaisseRealtime.ts`
  envoie désormais `?token=` + `wss` en HTTPS. ⚠️ Aucun client WS pour
  `ws/cashier/`/`ws/pda/` n'existe dans le repo — des PDA terrain non
  versionnés sans token seraient refusés.
- `/api/licence/` : `LicenceSudoThrottle` (20/jour) sur POST/DELETE —
  fin de l'oracle de bruteforce `sudo_password`/keyday.
- `PharmacySettingsSerializer` : tokens Telegram/WhatsApp/clés cloud
  masqués `'••••'` pour les non-staff ; `pharmacy-settings` passé en
  `no-store` (retiré du cache public 300s).
- `NUM_PROXIES=1` + `AXES_IPWARE_PROXY_COUNT` (était `AXES_PROXY_COUNT`,
  déprécié) → X-Forwarded-For non spoofable, lockout axes effectif ;
  `audit_helpers` lit l'IP à droite du XFF.
- `init-db.sh` : lignes `replication … trust 0.0.0.0/0` supprimées.

**Infrastructure / déploiement** :
- `command:` supprimé des 2 compose (mort — ENTRYPOINT l'ignorait) ;
  `DB_STATEMENT_TIMEOUT`/`DB_LOCK_TIMEOUT` déplacés vers `environment:`
  → les timeouts de migration prod (300s/30s) s'appliquent réellement.
- `watchdog.sh`/`rollback.sh` : noms de conteneurs/images paramétrables
  (défauts `zenith-pharma-*`), conteneur introuvable ≠ unhealthy
  (fin des faux rollbacks), rollback aligné sur les `:previous` réels.
- `zenith-nightly-update.service` : `TimeoutStartSec=600` → `1800`
  (> `BUILD_TIMEOUT=900`). `nightly-update.sh` : statut `"done"` après
  healthcheck `/api/health/` seulement ; échec → `"failed"` + rollback
  ; helper compose au bon `project name` (bug "app" vs "zenith-pharma").
- `update-app.sh` : hot-deploy backend uniquement — le frontend est
  géré par rebuild image (le `dist/` copié n'existait jamais).
- `deploy.ps1` : `all-full` géré + `default` explicite, warning
  `makemigrations` sur cible, smoke test `/api/health/` post-restart.
- `vite.config.ts` : `maintenance.html` exclu du precache PWA
  (l'`internal` nginx le rendait 404 → install SW cassée).

**Vérifié en live** : `/api/categories/` → 401 sans auth ; compte
flaggé `must_change_password` → 403 partout sauf whitelist → changement
→ flag retombé + token rotaté → 200. Migration `0273` appliquée.

## 2026-10-12 — 🔐 Changement de mot de passe obligatoire au 1er login

- **Problème** : les comptes admin auto-créés (`admin`/`admin123`,
  `sysadmin`, `admin`/`admin` en essai) gardaient leur mot de passe public.
- **`Profile.must_change_password`** (BooleanField, défaut False) +
  migration `0273_profile_must_change_password`.
- **Flag posé à l'attribution du mot de passe**, pas à la recréation des
  privilèges : `entrypoint.sh` (compte admin par défaut, uniquement si
  créé), `ensure_emergency_admin.py` (uniquement à la création — jamais
  au boot suivant), `utils_licence.py` (superuser `admin/admin` essai),
  `UserSerializer.create/update` (tout mot de passe attribué par un
  admin via l'API).
- **Endpoint self-service** `POST /api/users/change-my-password/`
  (`UserViewSet.change_my_password`) : vérifie `old_password`, réutilise
  `UserSerializer.validate_password` (longueur + unicité inter-comptes),
  refuse `new == old`, retombe le flag, révoque les tokens et retourne
  un token frais `{token, detail}`. Throttle `PasswordChangeRateThrottle`
  (`UserRateThrottle`, scope `password_change`, 5/min).
- **Login** : `CustomAuthToken` renvoie `must_change_password` (bool).
- **Enforcement serveur** : `api/middleware/force_password_change.py`
  — pour un user authentifié (session ou token résolu via le header
  Authorization) dont le flag est True, seuls les chemins whitelistés
  passent (change-my-password, logout, GET me/pharmacy-settings/licence/
  version/health) ; sinon 403 `{detail, code_erreur: PASSWORD_CHANGE_REQUIRED}`.
  Enregistré après `LicenceMiddleware` dans `settings.MIDDLEWARE`.
- **Frontend** : flag propagé (login → sessionStorage → `AuthContext`),
  dialogue shadcn **non dismissible** `ForcePasswordChangeGuard` monté
  dans `App.tsx` (ancien/nouveau/confirmation, i18n `auth:force_change`
  fr+en), nouveau token stocké puis reload ; le 403
  `PASSWORD_CHANGE_REQUIRED` n'affiche pas de toast parasite.
- Vérifications (`manage.py check`, `makemigrations --check`, tests,
  `tsc`/`eslint`) non exécutées — environnement sans exec.

## 2026-10-12 — 🔒 Correctifs intégrité : validation inventaire + verrous document

- **`validate_inventaire`** (`api/views/stocks/inventaire/validation.py`) :
  le 409 conflit de versions ne committe plus les écritures partielles —
  tout return d'erreur depuis le bloc `atomic` est désormais précédé de
  `transaction.set_rollback(True)` (inventaire vide, quantités invalides,
  conflits lots/produits).
  - Check de statut `VALIDEE` refait sous `select_for_update()` dans la
    transaction → deux validations concurrentes ne passent plus toutes
    les deux (double réécriture du stock).
  - Versions des `StockLot` désormais vérifiées avant `bulk_update`
    (le dict `{l.id: l.version}` était calculé puis ignoré) → 409 +
    rollback en cas de modification concurrente.
  - N+1 supprimé : le recalcul des stocks consolidés utilise un seul
    `values('produit_id').annotate(Sum...)` groupé au lieu d'un aggregate
    `StockLot` par produit.
- **Verrous document** (transitions de statut) :
  - `cloturer` et `annuler_reception` (`api/views/commandes/cloture_mixin.py`)
    re-fetch la `Commande` via `select_for_update()` avant le check de
    statut → plus de double réception / double retrait de stock.
  - `SaleValidator.validate_invoice` (`api/services/sale_validator.py`)
    verrouille la `Facture` via `select_for_update()` puis
    `refresh_from_db()` (même instance conservée pour les appelants).
- **Test de non-régression** : `api/tests/test_inventory_validation_lock.py`
  — double validation → erreur propre sans écriture partielle ;
  inventaire vide → 400 sans écriture.
- Vérifications `manage.py check` / tests non exécutées dans l'environnement
  du correctif (pas d'accès Docker) — à lancer par l'agent de contrôle.

## 2026-10-12 — 🔍 Audit complet du projet (5 sous-agents)

- **Rapport** : `docs/ANALYSE_PROJET_2026-10-12.md` — analyse complète
  (backend, frontend, sécurité, infra/déploiement, tests) avec références
  `fichier:ligne`, matrice de risque et plan d'action priorisé (P0→P2).
- **Constats critiques principaux** :
  - Sécurité : comptes admin à mots de passe publics recréés au boot,
    CRUD rayons `AllowAny` (categories.py:208-258), 3 WebSockets sans
    auth (injection d'articles en caisse), réplication Postgres `trust`
    0.0.0.0/0, throttle login contournable par XFF + axes contourné,
    licence qui n'expire pas (`verify_exp=False`), secrets métier
    (tokens Telegram/WhatsApp) lisibles par tout authentifié.
  - Intégrité : `validate_inventaire` commit les écritures malgré le 409
    ; transitions de statut (`cloturer`, `validate_invoice`) sans verrou
    document → double validation/réception possible.
  - Infra : `command:` compose ignoré par l'ENTRYPOINT (timeouts
    migration jamais appliqués), watchdog surveille les conteneurs dev
    en prod → boucle de faux rollbacks, rollback automatique incapable
    de fonctionner, hot-deploy frontend jamais appliqué, timeout
    systemd < timeout du build.
  - Frontend : `ws://` hardcodé → WebSockets morts en HTTPS ; tunnel de
    vente sans couverture + Vitest absent de la CI ; middleware licence
    auto-désactivé sous test.
- **Verdict** : cœur métier solide (vente/stock/caisse bien testés),
  périphérie fragile — P0 = ~10 correctifs circonscrits, non structurels.
- Aucune modification de code — audit en lecture seule.

## 2026-10-11 — 🎯 Fiche produit : seuil d'alerte = stock minimum

- **Alignement métier** : le backend n'utilise `stock_alert` (champ
  manuel historique) nulle part — les vraies alertes se basent sur
  `stock_minimum` (dashboard ruptures `stock <= stock_minimum`,
  suggestions de commande idem). L'UI affichait `stock_alert`, souvent
  0 → seuil affiché incohérent avec les alertes réelles.
- **Fix** :
  - KPI « Seuil d'alerte » du header → affiche `stock_minimum`.
  - Couleur ambre du KPI stock → basée sur `stock_minimum` (rouge ≤ 0
    inchangé).
  - Compteur « stock bas » du footer liste → même règle que le backend
    (`min > 0 && stock <= min && stock > 0`) au lieu de `stock_alert`.
  - Ligne « Seuil d'alerte » retirée de l'onglet Général — redondante
    avec « Stock Min / Max » et affichait l'ancien champ.
- Le champ `stock_alert` reste présent en base et éditable dans le
  formulaire (pas de migration) — simplement plus affiché comme seuil.
- Fichiers : `ProductDetailHeader.tsx`, `useProduitPage.ts`,
  `ProductTabsContent.tsx`.

## 2026-10-11 — ♻️ Refactor `ProduitShadcn.tsx` (810 → ~200 lignes)

- Découpage de la page Produits en 4 unités à responsabilité unique,
  **sans changement de comportement** :
  - **`hooks/useProduitPage.ts`** : tout l'état, les queries
    (produits/lots/stats/achats/historique + référentiels), les
    handlers (delete, ajustement, toggle, étiquettes, transfert rayon,
    mouvements, édition), la nav clavier et le debounce de recherche.
    Exporte `ActiveTab` + `AdjustForm`.
  - **`products/ProductListPanel.tsx`** : panneau gauche (recherche,
    filtres + chips, table, footer stats, pagination).
  - **`products/ProductDetailHeader.tsx`** : header fiche en 3 zones
    (nom/méta, KPI strip, actions + menu ⋯).
  - **`products/ProduitPageModals.tsx`** : les 6 modals regroupés.
- **`ProduitShadcn.tsx`** = orchestrateur : header page, grille
  master-detail (mobile inclus), composition des 3 sous-composants.
- **Code mort supprimé** : sous-composant `_PriceRow` inutilisé,
  `console.log` de debug (`[Filter Change]`, `[Pagination Debug]`),
  effet `setPage(1)` débarrassé de son log.
- Micro-perf : `new Set(selectedIds)` sorti de la boucle `.map` des
  lignes (était recréé par produit).
- Typecheck + eslint OK sur les 5 fichiers.

## 2026-10-11 — 🧩 Fiche produit : harmonisation shadcn/ui des onglets

- **`ProductTabsContent.tsx`** : la partie « fiche » était mixte — table
  déjà shadcn mais onglets en `Button` custom (`ui/Button`, deprecated)
  et puces en `<span>` maison.
- **Barre d'onglets** → `Tabs`/`TabsList`/`TabsTrigger` shadcn (Radix) :
  look identique (actif indigo, inactif slate, scroll horizontal) +
  navigation clavier roving-tabindex et rôles ARIA corrects en bonus.
- **Puces** → `Badge` shadcn `variant="outline"` + teinte : rayon (bleu),
  fournisseur (slate), seuil d'alerte (ambre), numéros de lot (achats +
  lots), type de mouvement (ambre AJUSTEMENT / vert entrée / rouge
  sortie), n° commande/avoir dans MVMTS, badge de variation du graphe
  prix achat.
- **Boutons du fichier** → `Button` shadcn (`outline`/`ghost`/`sm`) :
  « lots épuisés », édition inline lot/péremption, export Excel MVMTS
  (icône `Download` inline, plus de `leftIcon`).
- Aucune nouvelle clé i18n. Typecheck + eslint OK.

## 2026-10-12 — 🚑 Fix critique : page blanche globale (chunks circulaires)

- **Symptôme** : app entièrement blanche après le build UI/UX —
  `TypeError: can't access property "displayName" of undefined` dans
  `feature-inventory-states`.
- **Cause** : l'import de `@radix-ui/react-dropdown-menu` a déplacé les
  modules internes Radix partagés (`primitive`, `context`…) entre chunks.
  Le binding `DialogPrimitive.Overlay` vivait dans `feature-caisse` en
  import circulaire avec `feature-inventory-states` → non initialisé à
  l'évaluation → crash au chargement.
- **Fix** : `manualChunks` converti en fonction dans `vite.config.ts` — tous
  les `@radix-ui/*` + dépendances proches (`aria-hidden`, `react-remove-scroll`,
  `react-style-singleton`…) vont dans un chunk `vendor-radix` feuille
  (aucun import vers les features → plus de binding partagé non initialisé).
  Les groupes existants sont préservés à l'identique.
- Build vérifié : `feature-inventory-states` n'importe plus Radix depuis
  `feature-caisse`, bundle déployé et servi par nginx.

## 2026-10-12 — ✨ Organisation : relooking UI/UX de la page

- **Recherche catégories** : l'input de recherche de la sidebar était mort
  (pas de `onChange`) — il filtre désormais la liste, sous-rayons inclus
  (un parent remonte si un enfant matche).
- **Badges de comptage** : chaque catégorie affiche son nombre de produits.
  Backend : `produits_count` annoté (`Count`) sur les querysets des 3 viewsets
  + `SerializerMethodField` avec fallback ; `parent_name` exposé sur
  `RayonSerializer` (était référencé côté front mais jamais renvoyé).
- **Actions de ligne** : les 4–5 icônes cryptiques au survol sont regroupées
  dans un menu `⋯` (shadcn DropdownMenu) avec libellés explicites. Les
  sous-rayons gagnent l'action « Modifier » qui leur manquait.
- **Modal « Ajouter des produits »** : chaque résultat affiche un chip de son
  assignation actuelle — gris « Non classé », vert « nom de la catégorie »
  (déjà ici), ambre « nom · sera migré » (autre catégorie).
- **Modal de fusion** : refait — flux visuel source → cible, liste de cibles
  recherchable avec badges de comptage et chemin parent (`parent › enfant`),
  sélection radio, récapitulatif d'impact conservé.
- `cursor-pointer` ajouté sur les éléments cliquables (reset Tailwind 4).
- i18n fr/en (`assignment_none`, `will_move_tag`, `will_move_tooltip`).
- Vérifié live : `produits_count` sur rayons/formes/groupes (ex. COLLYRES=117).
  Typecheck + eslint + build OK.

## 2026-10-11 — 🔀 Organisation : fusion de rayons / formes / groupes

- **Demande** : pouvoir fusionner deux catégories dans le menu Organisation.
- **Backend** : nouvel endpoint `POST /api/{rayons|formes|groupes}/{id}/merge/`
  (body `{target_id}`). Atomique : produits de la source réassignés à la cible,
  sous-rayons rattachés à la cible (choix utilisateur), source supprimée.
  Rejets : cible = source, cible = descendant de la source (cycle), cible
  inexistante. Audit log DELETE + `SearchCache.invalidate_all_products()`.
  - `api/views/category_merge.py` (helper partagé `merge_category` +
    `rayon_descendant_ids`)
  - Actions `merge` dans `CategorieViewSet`, `FormeViewSet`, `GroupeViewSet`.
- **Frontend** (`CategoryManager.tsx`) : icône fusion (ambre) sur chaque
  catégorie (parent, enfant, en-tête détail) → modal de sélection de la cible
  (exclut la source + ses descendants), affiche le nb de produits et de
  sous-rayons concernés + avertissement d'irréversibilité avant confirmation.
  Après fusion : rafraîchissement liste, sélection basculée sur la cible.
- i18n fr/en (`category_manager.merge_*`).
- Vérifié en live : produit déplacé (forme 5→6), sous-rayon rattaché
  (parent 10→12), rejet cycle et auto-fusion, sources supprimées.
  Données `[TEST]` purgées. Typecheck + eslint + build OK.

## 2026-10-11 — 🔄 Organisation : confirmation de migration rayon/forme/groupe

- **Demande** : dans Organisation, l'ajout d'un produit à un rayon écrasait
  silencieusement son rayon actuel (FK unique). Idem formes et groupes.
- **Ajout simple** (`CategoryManager.handleAddProduct`) : si le produit a déjà
  un autre rayon/forme/groupe → dialog de confirmation « appartient déjà à
  « X » — migrer vers « Y » ? » (Oui/Non). S'il est déjà dans la catégorie
  cible → toast info + skip (évite le doublon d'affichage).
- **Rangement intelligent** (`SmartOrganizerModal`) : le dialog de
  confirmation affiche « N produit(s) déjà classé(s) ailleurs seront migrés ».
- **Backend** : `ProduitListSerializer` expose désormais les FK `rayon`,
  `forme`, `groupe` + `groupe_nom` (avant : seuls `rayon_name`/`forme_nom`) ;
  `for_import` renvoie aussi `rayon`/`rayon__name`/`forme`/`forme__nom`/
  `groupe`/`groupe__nom` ; `select_related` + `groupe`. Additif, pas de
  cassure de contrat.
- i18n fr/en (`category_manager.migration_*`, `already_in_category`,
  `smart_organizer.migration_note`). Typecheck + eslint + JSON OK, endpoint
  vérifié en live.

## 2026-10-11 — 🧪 Test de charge : plafond réel ~30 users actifs (écriture sérialisée)

- **Méthode** : `backend/scripts/load_test_api.py --stress` (recherche produits /
  liste factures / `finaliser` vente), 60 users `lt_*` avec tokens (throttle
  réaliste par user), produits/clients `[TEST]` dédiés (catalogue intact),
  backend limité à 1.5 CPU comme la prod.
- **Résultat** : sain jusqu'à **~30 clients simultanés** (P95 < 3 s), rupture
  à 50 (P95 3,9 s ; `finaliser` P95 ~10 s). 0 % d'erreurs, 0 crash — le serveur
  *ralentit* mais ne tombe pas.
- **Goulots identifiés** :
  1. **Écriture** : `next_document_number` verrouille la ligne `DocumentCounter`
     via `select_for_update` pendant TOUTE la transaction de vente
     (`billing.py:895`) → toutes les ventes se sérialisent (~2–4 ventes/s max).
     Avec 8 workers : aucune amélioration → le verrou est le plafond, pas les
     workers.
  2. **Concurrence** : chaque worker uvicorn exécute tout le code sync (vues +
     ORM) sur UN thread (`thread_sensitive`) → 4 workers = ~4 requêtes
     parallèles réelles ; le reste queute (CPU restant bas).
  3. `UVICORN_WORKERS` en env est défini mais jamais utilisé (`--workers 4`
     en dur dans les commandes compose).
- **Conclusion** : ~30–40 users actifs simultanés OK ; au-delà, les lectures
  restent bonnes mais les ventes queuent. Leviers : réduire la fenêtre du
  verrou DocumentCounter, `BACKEND_CPUS` > 1.5, câbler `UVICORN_WORKERS`.
- Cleanup intégral : 469 factures `[TEST]` purgées, 60 users `lt_*`, postes/
  caisse `[TEST]`, 469 AuditLog — compteurs restaurés (4951 produits,
  17 clients). Fichier `loadtest_tokens.txt` supprimé.

## 2026-10-11 — 🔧 Fix typecheck : `cn()` local refusait `null`

- Erreur TS dans `ProduitShadcn.tsx` (l. 427) :
  `selectedProduit && 'max-lg:hidden'` produit `null | string` car
  `selectedProduit` est `ProduitModel | null`, mais le `cn()` local
  n'acceptait que `string | false | undefined`.
- Fix : suppression du `cn()` local dupliqué, utilisation du `cn()`
  standard shadcn de `src/lib/utils.ts` (clsx + tailwind-merge, accepte
  `ClassValue` dont `null`). Aucun changement visuel. Typecheck +
  eslint OK.

## 2026-10-11 — 💄 Fiche produit : refonte header + adaptation petit écran

- **Problème mobile corrigé** : sous `lg`, les deux panneaux (liste +
  détail) faisaient `h-full` dans une grille `overflow-hidden` → la
  fiche produit était poussée hors écran, quasi inaccessible.
- **Navigation maître-détail (< lg)** : la liste occupe tout l'écran ;
  la sélection d'un produit affiche la fiche en plein écran avec un
  bouton « ← Retour » (`lg:hidden`, reset de `selectedProduit`). La
  fiche devient enfin utilisable sur tablette/téléphone.
- **Header restructuré en 3 zones** (`ProduitShadcn.tsx`) :
  - **Nom + méta** : `truncate` supprimé → `break-words` (les noms
    pharma longs ne sont plus coupés) ; badges inactif/exclusif/service
    et ligne CIP regroupés.
  - **KPI strip** : cartes `flex-wrap` — Stock (code couleur
    rouge/ambre/vert), Réserve (si `has_reserve_storage`), Seuil
    d'alerte, Prix de vente — contexte complet en un coup d'œil.
    Service → carte violette « Service » à la place du stock.
  - **Actions** : 2 primaires visibles (Ajuster stock, Modifier) +
    menu `⋯` `DropdownMenu` shadcn (Réappro rayon, Étiquettes,
    Activer/Désactiver, Supprimer en destructif) — fini les 6 boutons
    concurrents.
- i18n : `common:back` réutilisé, `common:actions_title` pour l'aria
  du menu ; aucune nouvelle clé. Typecheck + eslint OK.

## 2026-10-11 — 👁️ Fiche produit : stock beaucoup plus visible

- **Demande** : l'info du stock dans la fiche produit (panneau droit de la
  page Produits) était un badge `text-xs` — trop petit pour être lu
  rapidement en caisse/magasin.
- **Fix** : la quantité passe en `text-2xl font-black tabular-nums` avec
  libellé en capitales discrètes + bordure assortie au code couleur
  existant (rouge rupture / ambre sous seuil d'alerte / vert OK).
  En mode réserve : « RAYON n | RÉSERVE n » avec séparateur vertical.
- Fichiers : `ProduitShadcn.tsx` (en-tête fiche), `products/modals/
  ProductDetailsModal.tsx` (stock total `text-xl` → `text-3xl`),
  `products/ProductDetailPanel.tsx` (même traitement — composant
  actuellement non importé, harmonisé par cohérence).
- Aucune nouvelle clé i18n (réutilise `common:stock`, `common:rayon`,
  `products:detail.reserve_label`).

## 2026-10-11 — 🌐 Fix clé i18n manquante `matrix.penalties.days_short`

- Le tableau « Top 5 — Pénalités de score » (matrice santé du stock)
  affichait la clé brute `95matrix.penalties.days_short` au lieu de
  « 95 j » — la clé n'existait ni en `fr` ni en `en`.
- Ajout : `days_short` = « j » (fr) / « d » (en) sous `matrix.penalties`
  + espace ajoutée côté template dans `StockMatrixPanel.tsx`.

## 2026-10-11 — 🗜️ Analyse stock : bloc filtres repliable (iPad)

- **UX** : le bloc « filtres + statistiques » de l'Analyse de stock occupait
  ~40 % de la hauteur d'un iPad 6 avant d'atteindre le tableau.
  Ajout d'un toggle chevron dans l'en-tête de la carte filtre qui replie
  les filtres **et** les cartes de stats (compteurs déjà présents dans le
  badge d'en-tête : nb articles + valeur).
- En mode replié, la description affiche un résumé compact des filtres
  actifs (ex. « Tous les fournisseurs · 90 jours »).
- Choix persisté en `localStorage` (`stock-analysis-filters-collapsed`) —
  reste replié entre les pages/onglets.
- Accessibilité : `aria-expanded`, `aria-controls`, label bilingue
  « Masquer/Afficher les filtres ».
- Couvre les 3 onglets partageant le bloc : invendus, surstock, ruptures.
- Fichiers : `components/StockAnalysis.tsx`, locales `stock.json` (fr/en),
  test du toggle ajouté dans `StockAnalysis.test.tsx` (10/10 verts, lint
  + build OK).

## 2026-10-11 — 🧪 Smoke test invariants métier : la dérive de stock

- **Nouveau** : `api/tests/test_invariants_smoke.py` — 7 tests vérifiant
  après chaque flux critique que les compteurs dénormalisés ne dérivent
  pas (pire crash possible en prod : stock affiché ≠ stock réel).
  Invariant contrôlé (même formule que `Produit.calculate_stock_from_lots`) :
  `stock == Σ lots.quantity_remaining − obligations RAYON`,
  `stock_reserve == Σ reserved − obligations RESERVE`, aucun lot négatif.
  - Vente : stock −3, allocations couvrent 100 % de la quantité vendue.
  - Annulation : restauration intégrale (lots + compteur), retour à 100.
  - Ajustement : `adjust-stock` resynchronise les lots + trace
    `StockAdjustment`.
  - Réception commande : clôture incrémente stock et lots de façon
    cohérente (+5).
  - Livraison promis et sortie périmés : compteurs toujours cohérents.
  - Scan global : aucune dérive sur tous les produits lot-gérés.
- Résultat : **0 dérive détectée** — les compensations `F('stock')` des
  `bulk_update` (qui contournent le signal de resynchro) sont correctes
  sur les 6 chemins de mutation testés.

## 2026-10-11 — 🧪 Smoke test WebSocket (5 endpoints Channels)

- **Nouveau** : `api/tests/test_websocket_smoke.py` — 7 tests sur les
  consumers (`api/consumers.py`), avec `InMemoryChannelLayer` pour ne pas
  polluer le Redis réel :
  - Connexion + ping→pong sur les 5 endpoints (`cashier`, `pda`,
    `caisse_centralisee`, `stock`, `lock/<model>/<pk>`).
  - Rejets : `ws/stock` et `ws/lock` refusent l'anonyme et les tokens
    invalides (close 4001 via `TokenAuthMiddleware`).
  - Relais PDA↔caisse : `cashier_item_new` arrive à la caisse,
    `cashier_item_status` revient au PDA.
  - Broadcasts `facture_update` (caisse centralisée) et `stock_update`
    reçus au bon format.
  - Protocole de verrou document de bout en bout : acquire →
    `lock_acquired`, second client → `lock_denied`, release → broadcast
    `lock_update`, heartbeat sans casse.
  - Entrées malformées : JSON cassé → `error` explicite (cashier/pda) ou
    ignoré, connexion toujours vivante après.
- **Observation sécurité documentée** : `ws/cashier/`, `ws/pda/` et
  `ws/caisse_centralisee/` acceptent les clients non authentifiés — tout
  appareil du réseau peut injecter des articles ou écouter les factures.
  OK en LAN de confiance, à durcir si le serveur est exposé.
- Détails d'implémentation : `TransactionTestCase` (le token doit être
  commité pour la lookup DB du middleware async) + `_fixture_teardown`
  désactivé (`TRUNCATE` impossible : `api_sessioncaisse` référence
  `auth_user` hors du flush) + seed en `setUpClass`.

## 2026-10-11 — 🧪 Smoke test management commands (crons) + 🐛 crash `cleanup_silk`

- **Nouveau** : `api/tests/test_commands_smoke.py` — un cron qui crash est
  invisible en prod (aucune erreur côté utilisateur). 4 tests :
  - **Import** : les 45 commandes de `api/management/commands` s'importent
    et s'instancient → détecte les erreurs d'import qui tuent un cron.
  - **Exécution sûre** : 31 commandes lancées réellement (ou `--dry-run`)
    sur la DB de test — crons du scheduler (`run_order_schedules`,
    `recalculate_analytics`, rapports mensuels, rappels chroniques,
    `auto_backup`), `check_integrity` (entrypoint conteneur), diagnostics
    et mutations inoffensives → fin ou `CommandError` contrôlée, jamais
    d'exception non rattrapée.
  - **Garde-fous** : `restore_database`, `pitr_restore`, imports → échec
    bruyant exigé sans argument requis.
  - **Classification exhaustive** : toute nouvelle commande doit être
    classée SAFE_RUN / ARG_GUARDED / IMPORT_ONLY → test auto-alimenté.
- **Bug trouvé et corrigé** : `cleanup_silk` crashait à l'import
  (`RuntimeError: silk.models.Request ... isn't in INSTALLED_APPS`) dès que
  `ENABLE_SILK` est désactivé — c'est-à-dire la config par défaut prod.
  Import `silk.models` déplacé dans `handle()` avec `CommandError` claire
  (`api/management/commands/cleanup_silk.py` + même fix dans
  `scripts/cleanup_silk.py`).
- Bonus : le test exerce le pipeline de commandes automatiques de bout en
  bout (schedule seedé → `Commande AUTO` réellement créée).

## 2026-10-11 — 🧪 Smoke test anti-crash (mutations + rôle + entrées corrompues) + 🐛 2 bugs

- **Nouveau** : `api/tests/test_crash_smoke.py` — trois balayages :
  - **PATCH/PUT/DELETE** : PUT{}/PATCH{}/DELETE sur toutes les routes
    (55/57/56 testées) → jamais 5xx. Auto-alimenté via `urls.py`.
  - **Utilisateur non privilégié** : un compte "caissière" sans permissions
    sudo balaie 345 GET + 152 POST → les refus doivent être 401/403/404,
    jamais 5xx. Détecte les crashs de contrôle d'accès.
  - **Entrées malformées** : `pk='abc'` sur 17 routes de détail, dates
    invalides/inversées sur les rapports, `page_size` exotique, JSON
    malformé → 400 explicite, jamais 500.
- **Bugs trouvés et corrigés** :
  - `stock-lots/{id}/sortir_perimes/` → 500 `StockLot.DoesNotExist` si le
    lot n'existe pas (et `pk='abc'` → `ValueError`) → `parse_id` + 404
    (`views/stocks/stock_lots.py`).
  - `promis/{id}/annuler_et_reintegrer/` → 500 `Promis.DoesNotExist` idem
    → `parse_id` + 404 (`views/commandes/promis.py`).
- Résultat : 3 tests verts, 0 régression sur `test_post_smoke` +
  `test_routes_smoke`.

## 2026-10-11 — 🧪 Smoke test POST métier + 🐛 2 bugs trouvés et corrigés

- **Nouveau** : `api/tests/test_post_smoke.py` — deux niveaux :
  - **14 flux métier critiques** avec vraies données + payloads valides →
    2xx obligatoire : ouvrir/fermer/activer poste de vente, encaisser
    (caisse), valider/payer/annuler facture, paiement de créance,
    lock/unlock/clôturer commande, ajuster stock, valider avoir, livrer
    promis. Une 400/500 ici = vrai bug.
  - **Balayage générique** : POST {} sur toutes les routes POST (298
    testées) → 400/403/404 attendus, jamais 5xx. Auto-alimenté : tout
    nouveau POST ajouté à `urls.py` est couvert. Exclusions documentées :
    purges, backups, mises à jour système, envois externes
    (WhatsApp/Telegram/SMS), uploads de fichiers.
  - Vérifie aussi qu'aucun flux métier n'est accessible sans auth.
- **Bugs trouvés par le balayage et corrigés** :
  - `inventaires/{id}/lignes/` POST → 500 `KeyError: 'produit'` si le champ
    `produit` est absent → garde-fou en début de handler, 400 explicite
    (`views/stocks/inventaire_main.py`).
  - `ligne-inventaire/` POST → 500 `KeyError: 'produit'` idem dans
    `LigneInventaireViewSet.create` → 400 explicite.
- Résultat : 3 tests, 14/14 flux critiques OK, 298/298 POST sans 5xx.

## 2026-10-11 — 🧪 Smoke test des endpoints de génération de documents

- **Nouveau** : `api/tests/test_documents_smoke.py` — vérifie que chaque
  endpoint produisant un document renvoie un fichier **valide**, pas juste
  un 200 : signature `%PDF` pour les PDF, classeur ouvrable via `openpyxl`
  pour les XLSX, corps décodable non vide pour les CSV, JSON parsable pour
  les `print-data`/relevés. 40 endpoints couverts (38 GET + 2 POST).
- **Couverture** : factures PDF, tickets promis (simple + groupé), reçus de
  créances, états d'inventaire/écarts, états de stock par rayon, ordonnancier,
  rapports mensuel/par dates/valeur stock, exports Excel (remises, livre de
  caisse, balance stock, rapport général, ajustements, historique ventes,
  avoirs clients, maintenance), CSV (comptable, Sage i7, audit, telegram,
  fréquence ruptures, commandes, produits), print-data, étiquettes PDF.
- **Tests complémentaires** : paramètres requis absents → 400/404 propre,
  jamais 5xx (12 endpoints) ; aucun endpoint document accessible sans auth.
- **Détails d'implémentation** : décompression gzip (`GZipMiddleware`),
  dates dynamiques couvrant les fixtures, seed créance avec paiement
  partiel (`remainder > 0` requis par `CreanceViewSet`), collision
  `self.client` APIClient évitée via `cls.customer`.
- Résultat : 4 tests, 40 endpoints documents OK, 0 régression.

## 2026-10-10 — 🧪 Smoke test de toutes les routes + 🐛 4 bugs trouvés et corrigés

- **Nouveau** : `api/tests/test_routes_smoke.py` — parcourt dynamiquement
  `api/urls.py` (router DRF + paths explicites, 495 routes nommées, 349 GET)
  et vérifie qu'aucun GET authentifié ne renvoie 5xx, que les routes protégées
  exigent l'auth (whitelist `KNOWN_PUBLIC_ROUTES`) et que l'inventaire reste
  cohérent. Auto-alimenté : toute nouvelle route est couverte.
- **Nouveau** : `frontend/src/routes.test.tsx` — parse `routes.tsx` et charge
  chaque composant lazy (65 tests) : module existant + export par défaut requis
  par `React.lazy`, imports eager résolus, aucun path dupliqué.
- **Bugs trouvés par le smoke test et corrigés** :
  - `margins/anomalous_margins/` → 500 : `FieldError`, filtre `cost_price` sur
    `FactureProduit` (champ inexistant) → `produit__cost_price`
    (`services/margin_service.py`).
  - `rapports/rapport_remises_excel/` + `_details_excel/` → 500 : `TypeError`,
    les exports itéraient `.data` sans vérifier que la réponse interne est une
    liste (dict `{error}` en cas de 400) → propagation de la réponse d'erreur
    (`views/rapports/finance.py`).
  - `postes-ventes/recap_session/` → 500 latent : `date_paiement__gte=None`
    quand un PosteVente actif n'a pas `date_ouverture` → filtres conditionnels
    dans les deux branches (`views/ventes/caisse_poste.py`).
  - `maintenance/changelog/` → 404 systématique : `CHANGELOG.md` hors des
    chemins candidats — ajout de `/opt/zenith-pharma/CHANGELOG.md` (prod) et
    montage `./CHANGELOG.md:/app/CHANGELOG.md:ro` en dev (`purge.py`,
    `docker-compose.yml`).
- Nettoyage : suppression du fichier parasite `frontend/src/nul` (piège
  `> nul` Git Bash qui casse `git add`).

## 2026-10-10 — 🐛 `git pull` bloqué en prod par les chmod des scripts

- **Symptôme** : `update.sh` échoue chez le client —
  `Vos modifications locales aux fichiers suivants seraient écrasées par la
  fusion : update-app.sh`.
- **Cause** : tous les scripts `.sh` étaient commités en mode `644`, mais
  `install.sh`, `zenith-update.sh`, `update-app.sh` et `system_admin.py`
  (`os.chmod(script_path, 0o755)` à chaque update depuis l'app) font des
  `chmod +x`. Avec `core.fileMode=true` (défaut Linux), git voyait un
  changement de mode comme une modification locale → merge refusé dès qu'un
  script changeait en upstream.
- **Fix** :
  - Tous les `*.sh` + `webhook-deploy.py` passés en `100755` dans l'index
    (40 fichiers, changement de mode seul — les chmod côté client deviennent
    des no-op pour git).
  - `update.sh`, `update-app.sh`, `zenith-update.sh` : `git config --local
    core.fileMode false` + `git pull --autostash` (une éventuelle retouche
    locale est stashée puis réappliquée au lieu de bloquer).
  - `install.sh` : `core.fileMode false` ajouté en section 7 pour les
    futures installations.
- **Déblocage ponctuel chez un client déjà bloqué** :
  `cd /opt/zenith-pharma && git config core.fileMode false &&
   git checkout -- update-app.sh && git pull && ./update.sh`

## 2026-10-10 — 🐛 Le devis ne se rattache plus à la caisse

- **Symptôme** : un devis enregistré apparaissait dans la caisse centralisée
  (ventes à encaisser) et se faisait rattacher au poste de vente à chaque
  activation/ouverture de poste.
- **Fix** : un devis est un document commercial, pas une vente en attente.
  - `CaisseCentralisee.tsx` : filtre `status__in` `BROU,VAL,PROF` → `BROU,VAL`
    (les PROF n'apparaissent plus dans la file d'encaissement).
  - `caisse_poste.py` : suppression du rattachement automatique des PROF sans
    poste dans `activer` et `ouvrir` (le champ
    `factures_en_attente_rattachees` de la réponse, inutilisé, est retiré).
    Le devis reste `poste_vente=NULL` ; la conversion `existing_id` assigne
    le poste actif au moment de la validation (`_update_existing_facture`).
  - `bulk_actions.py` : la vidange `all_pending` (annulation en masse des
    ventes en attente caisse) n'inclut plus les PROF — évite d'annuler des
    devis clients par erreur. Annulation d'un devis toujours possible via
    `facture_ids` explicite.
- Tests backend : 38/38 (`test_facturation_contract` + `test_sale_finalizer`).

## 2026-10-09 — 🐛 Rappel devis effacé à l'ouverture du point de vente

- **Symptôme** : devis chargé en facturation (« Charger en facturation »),
  panier rempli en mode modification → à la sélection du point de vente
  (modal forcé quand aucun poste actif), tout s'effaçait.
- **Fix (ordre garanti)** : `useDevisLoader` n'hydrate plus le panier tant
  qu'aucun poste de vente n'est actif (`isPosteActive`). Le devis se charge
  **après** la fermeture du modal d'ouverture → plus rien ne peut l'écraser.
  Cas inchangé : poste déjà actif → hydratation immédiate au montage. Si
  l'utilisateur quitte sans choisir de poste, `devis_to_load` reste en
  stockage → re-proposé à la prochaine visite.
- Fichiers : `hooks/useDevisLoader.ts` (option `isPosteActive`, effet
  re-déclenché sur activation), `hooks/useFacturationState.ts` (passe
  `Boolean(multiCaisse.myActivePoste)`).
- Test : `hooks/__tests__/useDevisLoaderPosteWipe.test.tsx` — vérifie que
  sans poste le panier reste vide et `devis_to_load` conservé, puis que
  l'hydratation se fait après `openPoste` (panier + mode modification).

## 2026-10-09 — 🐛 Crash `gooeyToast.loading` (méthode supprimée de goey-toast)

- **Symptôme** : « Charger en facturation » (rappel devis depuis Ventes) ne
  faisait rien — `TypeError: (intermediate value).loading is not a function`
  avant `navigate`. Idem pour ticket/duplication/avoir depuis Ventes, relevé/
  export Excel créances, import pack/CSV en facturation.
- **Cause** : `goey-toast` n'exporte plus `.loading()` ; seuls
  `success/error/warning/info/promise/dismiss/update` existent.
- **Fix** : les 8 appels `gooeyToast.loading(msg)` → `gooeyToast.info(msg,
  { duration: Infinity })` — l'id retourné permet toujours
  `gooeyToast.dismiss(id)` et le remplacement via `{ id: toastId }` sur
  `success`/`error`.
- Fichiers : `useInvoiceActions.tsx` (×4), `useCreanceActions.ts` (×2),
  `useFacturationImport.ts` (×2).

## 2026-10-09 — 💄 Menu d'actions de sélection migré vers shadcn DropdownMenu

- **Avant** : dropdown « Actions » des sélections en masse = `<ul><li><a>`
  custom (click-outside et clavier gérés à la main, items plats, pas de
  portal → risque de clipping dans les `overflow`, look DaisyUI).
- **`ui/SelectionHeader.tsx`** : le `<ul>` maison est remplacé par
  `DropdownMenu`/`DropdownMenuTrigger`/`DropdownMenuContent` shadcn
  (Radix) — focus trap, navigation clavier, fermeture Échap/clic extérieur
  et positionnement via portal gérés nativement. Le composant attend
  désormais des primitives `DropdownMenuItem` en `actions`.
- **`sales/SalesTable.tsx`** (`BulkActionsMenu`) : items convertis en
  `DropdownMenuItem`/`DropdownMenuLabel`/`DropdownMenuSeparator`
  (`onSelect` Radix au lieu de `onClick` + keydown maison), classes
  mutualisées (`menuItemClass`, `menuItemDangerClass`).
- **`Clients.tsx`** : item bulk-delete converti de la même façon.
- Le séparateur avant « Supprimer » passe par `DropdownMenuSeparator`.

## 2026-10-09 — 🔢 Numérotations DEV- / FAC- indépendantes (séquences dédiées)

- **Problème** : `DEV-XXXXXX` et `FAC-XXXXXX` étaient dérivés de l'`id` de
  la facture → un devis jamais converti laissait un **trou** dans la
  numérotation FAC, et un devis converti tardivement recevait un numéro
  **antérieur** aux factures validées entre-temps (ordre chronologique
  cassé — problème fiscal de numérotation séquentielle).
- **Nouveau** `DocumentCounter` (modèle + migration `0271`) : compteur par
  préfixe, verrouillé `select_for_update` → incréments sérialisés, pas de
  doublon (renforcé par `numero_facture unique=True`). Amorcé sur le max
  des numéros existants (`DEV=25489`, `FAC=25488` en dev).
- **`next_document_number(prefix)`** dans `models/billing.py` —
  `transaction.atomic` intégré (utilisable depuis un signal post_save hors
  transaction comme dans `finalize_sale`).
- **Devis** : signal `auto_generate_devis_number` → prochain `DEV-` de la
  séquence devis (au lieu de `DEV-{id}`).
- **Factures** : `sale_validator` → prochain `FAC-` de la séquence factures
  à la validation (au lieu de `FAC-{id}`). Un devis converti prend le
  numéro **suivant** en date réelle — chronologie respectée.
- **Tests** `test_facturation_contract.py` : conversion vérifie
  FAC-converti > FAC émise entre-temps ; nouveau test
  `test_devis_and_facture_have_own_numbering` (DEV-000001/2, FAC-000001
  indépendants des ids). 45/45 OK (contract + facturation).

## 2026-10-09 — ✨ Devis sans gestion de lots + conversion devis → facture sécurisée

- **Décision métier** : un devis ne gère **pas** les lots — aucun déstockage
  n'a lieu à sa création, le lot sera choisi (ou alloué en FEFO) lors de la
  conversion en facture. Plus simple et évite le problème des lots qui
  bougent entre le devis et le retour du client.
- **`useFacturationActions.handleProforma`** : `stock_lot`/`lot_allocations`
  retirés du payload `facture-produits/bulk_create/` — les lignes de devis
  ne portent plus de lot.
- **`useDevisLoader.ts`** : au rappel d'un **devis** (PROF), les lots ne sont
  plus restaurés (`lotId: null` → AUTO/FEFO à la conversion). La restauration
  ne concerne plus que le rappel d'une **facture validée** (VAL/PAY), avec
  contrôle de disponibilité — lot encore présent, `quantity_remaining`
  suffisant, non expiré — sinon AUTO + toast `messages.devis_lots_unavailable`
  (fr/en) au lieu d'échouer sur « Stock insuffisant dans le lot » (400).
  Le fallback `p.lot` (nom mis dans `lotId`, champ qui attend un id) supprimé.
- **`sale_finalizer._update_existing_facture`** :
  `select_for_update()` + garde de statut — seuls `BROUILLON` et `PROFORMA`
  peuvent être re-finalisés. Avant, un `existing_id` forgé sur une facture
  validée aurait supprimé/recréé ses lignes et décrémenté le stock une
  seconde fois ; et deux conversions simultanées du même devis pouvaient
  se chevaucher (race).
- **Tests** `test_facturation_contract.py` (+4, 12/12 OK) :
  conversion en place DEV→FAC (lignes remplacées pas dupliquées, stock
  décrémenté une fois, quantité modifiée au retour), lot explicite réalloué
  à la conversion, double conversion rejetée, `existing_id` sur facture
  validée rejeté (400).

## 2026-10-09 — ✨ Résultats de recherche produit unifiés (style mobile)

- **Objectif** : reproduire partout le rendu compact des résultats de recherche
  de `mobile-facturation` (`ProductRow`) : nom lisible selon stock
  (gras / gris si 0 / rouge si <0) + **une seule ligne meta**
  `CIP · rayon · stock coloré · prix`.
- **Nouveau** `components/common/ProductSearch/ProductResultRow.tsx` :
  - `ProductResultContent` : nom + ligne meta compacte (stock en vert si >0,
    rouge si <0, « Épuisé » gris si 0, prix en gras émeraude) ; slots
    `badges`, `extraMeta`, `showPrice`.
  - `ProductResultRow` : ligne complète cliquable (wrapper + slot `right`,
    `itemProps` de navigation clavier, états `active`/`blocked`).
- **`ProductSearch` partagé** (`index.tsx`) : `renderProductItem` délégué à
  `ProductResultRow` → nouveau rendu propagé d'un coup à **Facturation,
  Commandes, Promotions, Inventaire, Avoirs** (badges conservés).
- **Dropdowns custom migrés** :
  - `Transformations.tsx` (autocomplete source/destination) — avatar et
    séparateurs remplacés par `ProductResultRow` (+ chevron en `right`).
  - `ClientCreditForm.tsx` (avoirs clients) — `<li>` texte seul →
    `ProductResultRow` (stock + prix désormais visibles).
  - `CatalogDCIAddModal.tsx` — lignes checkbox → `ProductResultContent`
    (forme galénique en `extraMeta`, badge « déjà lié » conservé).
  - `OmnisearchResults.tsx` — section produits → `ProductResultContent`
    (`showPrice=false`, badge prix à droite conservé, stock maintenant
    affiché).
- **i18n** : clé `facturation:search.out_of_stock` ajoutée fr (« Épuisé ») /
  en (« Out of stock ») — elle était utilisée avec `defaultValue` mais absente
  des locales.
- **Bonus lint** : 3 erreurs pré-existantes corrigées dans
  `ClientCreditForm.tsx` (import `cn`, `err` et `index` inutilisés).
- Vérifs : `tsc --noEmit` propre, eslint propre sur les 6 fichiers,
  vitest 20/20 (Facturation, Commandes, Avoirs, useProductSearchIndex).

## 2026-10-09 — 🐛 Toast « connexion perdue » ne disparaissait pas au retour réseau

- **Symptôme** : coupure réseau → toast rouge persistant « Connexion réseau
  perdue » ; au retour du réseau, le toast vert « rétablie » s'affichait mais
  le rouge restait collé à l'écran.
- **Cause** (`services/api.ts`) : le toast `'offline-warning'` est créé avec
  `duration: Infinity` mais le handler `online` ne le fermait jamais (il ne
  resettait que le flag + affichait le toast de succès).
- **Fix** : `gooeyToast.dismiss('offline-warning')` +
  `gooeyToast.dismiss('network-error')` dans le listener `online`
  (le toast `'network-error'` de l'intercepteur est déjà fermé au premier
  succès de requête — le dismiss couvre le cas `offline`→`online` direct).
- ESLint propre. Déployé via `deploy.ps1 -Target frontend`.

## 2026-10-09 — ⚡ Cache : verrou anti-stampede (SET NX) sur les endpoints chauds

- **Nouveau helper `cache_get_or_wait` / `cache_get_or_compute` /
  `CacheGuard`** (`cache_utils.py`) : sur miss, le premier worker prend un
  verrou atomique `cache.add` (SET NX, token UUID) et calcule ; les autres
  attendent le remplissage (backoff exponentiel + jitter, 3s max) puis
  relisent le cache. À timeout → calcul quand même (le service prime sur la
  déduplication). Release token-guarded (pas de double-release après
  expiration du verrou). Testé : 8 threads concurrents → 1 calcul, 7 hits.
- **Recâblage** : `SimpleListCacheMixin.list` (factures, clients, commandes),
  `CachedSearchMixin.list` (produits — 3 branches fusionnées en 1),
  `ClientDebtCache.get_cached_debt_or_compute` (+ `check_unpaid_invoices`),
  `DashboardCache.get_or_wait` sur les 5 endpoints lourds (stats,
  stats_heavy, manager_stats, hourly_traffic, revenue_chart),
  `CommandeViewSet.list` (cache inline).
- **Bug bonus corrigé** : la clé du cache de recherche produits ignorait la
  pagination — la page 2+ d'une recherche renvoyait les résultats cachés de
  la page 1 pendant 60s.
- Fichiers : `cache_utils.py`, `cache_mixins.py`, `dashboard_cache.py`,
  `views/clients.py`, `views/dashboard/core.py`,
  `views/commandes/commandes.py`. Backend redémarré en dev.
- Tests : 51/51 (`test_facturation` + `test_creances`) et 46/46
  (`test_dashboard` + `test_dashboard_optimization` + `test_client_financials`).

## 2026-10-09 — ⚡ Cache : correctifs hit-rate et trous d'invalidation

- **`CachedSearchMixin` — clé `product_filters` non déterministe** : la clé
  utilisait `hash(frozenset(...))`, randomisé par processus → les 4 workers
  uvicorn généraient 4 clés différentes pour les mêmes filtres (~25% de hit
  rate + clés mortes dans Redis). Remplacé par
  `SearchCache._generate_cache_key` (md5 déterministe).
- **Trou d'invalidation `product_filters:*`** : `invalidate_all_products`
  (appelé par les signaux vente/commande/ajustement) ne vidait pas le cache
  des listes filtrées → stock périmé servi jusqu'à 60s. Ajout du pattern
  dans `invalidate_all_products` (`cache_utils.py`).
- **`SimpleListCacheMixin._build_cache_key`** : clé = path + query string
  brute → `?a=1&b=2` et `?b=2&a=1` créaient 2 entrées. Params désormais
  triés + hash md5 (clé stable et bornée).
- **`factures_list:*` jamais invalidé hors `perform_*`** : les flux
  Caisse/SalesService (validation, encaissement) ne passaient pas par le
  mixin → liste des factures périmée jusqu'à 60s après paiement. Ajout de
  `delete_pattern('factures_list:*')` dans `invalidate_cache_on_facture_save`
  (VAL/PAY).
- Fichiers : `api/cache_mixins.py`, `api/cache_utils.py`,
  `api/cache_invalidation.py`. Backend redémarré en dev.
- Tests : 32/32 `test_facturation` OK. Reste à faire (non urgent) :
  `transaction.on_commit` pour les invalidations, versioned keys (INCR au
  lieu de SCAN), anti-stampede, code mort (`prod_detail`, `CacheMonitor`).

## 2026-10-09 — 🐛 Devis/proforma : 500 sur `POST /api/factures/` (float − Decimal)

- **Symptôme** : création d'un devis (proforma) → `TypeError: unsupported
  operand type(s) for -: 'float' and 'decimal.Decimal'` dans
  `get_reste_a_payer` → HTTP 500. La facture était quand même créée en base
  (risque de doublons si l'utilisateur retente).
- **Cause** : les `DecimalField` de `Facture`/`FactureProduit` avaient des
  défauts Python `float` (`default=0.00`). Sur une instance fraîchement
  créée (avant rechargement BDD), `total_ttc` restait `0.0` — le serializer
  faisait `0.0 - Decimal('0.00')`.
- **Fix** :
  - `models/billing.py` : défauts passés en `Decimal('0.00')` / `Decimal('19.25')`
    (remise, tva, montant_fidelite, total_ht/tva/ttc, montant_verse,
    montant_rendu, discount). Pas de migration : valeurs identiques pour
    l'autodétecteur (`0.00 == Decimal('0.00')`).
  - `serializers/billing.py` : `get_reste_a_payer` (×2 : FactureSerializer,
    CreanceSerializer) et `get_part_assurance` coercent `total_ttc` via
    `Decimal(str(...))` — défensif pour toute autre source de float.
- **Passe globale** : même correction des défauts `float` → `Decimal` sur tous
  les `DecimalField` restants : `stock.py` (1), `products.py` (5),
  `settings.py` (10), `orders.py` (4), `comptabilite.py` (2),
  `inventory.py` (1), `clients.py` (6).
- Migration `0270` générée : 5 `AlterField` **no-op SQL** (uniquement les
  défauts non représentables en binaire : `655.957`, `1.35`, `1.34`, `0.70` ;
  `0.00 == Decimal('0.00')` pour l'autodétecteur). Vérifié via `sqlmigrate`.
- Vérifié en shell Docker : `Facture(status='PROF')` sérialisée sans erreur,
  `reste_a_payer` correct aussi avec `total_ttc` float forcé.
  Tests : 23/23 (`test_creances`, `test_caisse_multi_payment`).

## 2026-10-08 — 🧠 Facturation : re-saisie d'un même libellé — fusion FEFO au lieu de N lignes

- **Symptôme** : saisir/scanner le même produit plusieurs fois affichait N lignes
  sur le **même lot** dès que le produit avait des prix par lot.
- **Cause** : `useCart.addProduit` ne fusionnait que les lignes **sans lot** ;
  chaque ajout créait une ligne neuve sur `autoAllocations[0]` (1er lot FEFO).
- **Nouveau comportement** (`useCart.ts`) : l'unité va au 1er lot FEFO ayant
  encore de la capacité compte tenu du panier (`inCartByLot` agrège
  `lotAllocations`/`lotId` des lignes du produit) :
  - ligne existante sur ce lot → **+1** (avec resync de `lotAllocations[0].quantity`) ;
  - lot saturé → nouvelle ligne sur le **lot suivant** (prix de lot propre) ;
  - sans prix de lot → +1 sur la ligne existante, lot manuel éventuel conservé
    (avant : créait une ligne sans lot dupliquée) ;
  - lignes `isPromis` et répartitions multi-lots jamais fusionnées ;
  - tous les lots engagés → +1 quand même, le flux promis/force au checkout
    reste l'autorité finale.
- Le modal de répartition auto (`needsLotModal`/`onMultiLotDetected`) est
  supprimé : la bascule de lot se fait désormais en silence pendant le scan.
  Le modal reste disponible via le bouton lot de la ligne et le dépassement
  de quantité en édition manuelle.
- Bonus : suppression de la prop `position` invalide dans les options
  `gooeyToast` (`useCart.ts`, `LicenceNotifications.tsx` ×3) — ignorée par la
  lib (position = prop du `<GooeyToaster>` global, déjà top-center) ;
  remplacé `style` par les options réelles (`borderColor`/`borderWidth`/
  `fillColor`) pour le toast d'interaction.
- Fichiers : `hooks/useCart.ts`, `hooks/useFacturationState.ts`,
  `components/LicenceNotifications.tsx`,
  `hooks/__tests__/useCart.test.tsx` (+5 tests : fusion même lot, bascule
  lot suivant, sans prix de lot, lot manuel, ligne promis).
- Tests : 11/11 useCart, 13 Facturation/CartTable OK, eslint propre.

## 2026-10-08 — 🐛 Vente doublée à la caisse par double-Entrée dans le modal sudo

- **Symptôme** : deux Entrées rapides dans « Validation vendeur » (envoi à la
  caisse) créaient deux factures identiques en caisse — reproduit 2× en test.
- **Chaîne causale** : `SudoValidationModal.handleConfirm` n'avait aucune
  garde → 2 `verify_password` en vol ; `verify_password` étant coûteux (hash
  PBKDF2), le 2ᵉ pouvait résoudre **après** la fin de la vente #1 → tous les
  verrous relâchés (`validatingRef`, `inFlightRef`, `saleInProgressRef`) ; le
  callback `sudoState.onValidate` capturait `handleCompleteSale` d'une render
  passée → panier figé non vide → `completeSale` avec **nouvelle clé UUID**
  → doublon (la clé étant régénérée par appel, le backend ne dédoublonnait pas).
- **Fix — 4 couches** :
  1. `SudoValidationModal` : verrou synchrone `confirmInFlightRef` dès le haut
     de `handleConfirm` (+ check `saving`) — le 2ᵉ Enter ne lance même plus
     `verify_password`. Couvre tous les écrans (facturation, inventaire,
     commandes, avoirs, périmés, fournisseurs, créances, caisse…).
  2. `useFacturationState` : `requestInFlightRef` couvrant aussi les appels
     **avec** credentials (le verrou existant ne filtrait que les appels sans).
  3. Clé d'idempotence **déterministe** = hash du contenu du panier
     (`lineId` = UUID par ligne + quantités/prix/remises/total/client) — une
     re-soumission du même panier réutilise la même clé → le backend renvoie
     la réponse en cache ; une vraie vente suivante a d'autres `lineId`.
  4. `idempotency.py` : verrou atomique `cache.add` (SETNX) + sentinel
     « en cours » (TTL 60 s) — deux requêtes concurrentes à même clé ne
     s'exécutent plus en parallèle (fenêtre TOCTOU fermée) ; le sentinel est
     libéré sur échec/exception pour autoriser le retry.
- Fichiers : `SudoValidationModal.tsx`, `useFacturationState.ts`,
  `useSaleCompletion.ts`, `types/finance.ts`, `backend/api/idempotency.py`.
- Tests : 23/23 backend OK (cash_payment_edges, facturation_contract,
  stock_realtime), lint/tsc propres, Facturation.test 3/3.

## 2026-10-08 — 📡 Stock temps réel : « recharge invisible » via WebSocket

- **Problème** : le stock affiché ne se mettait jamais à jour sans F5 —
  l'index de recherche en mémoire (`useProductSearchIndex`, préchargé ~5 min)
  alimente caisse, commandes, transformations, avoirs et inventaire ; React
  Query ne se rafraîchit qu'au montage/focus. Conséquence terrain : « stock
  OK à la recherche, rupture à la validation » sur un autre poste.
- **Backend** : nouveau `ws/stock/` (`StockUpdateConsumer`, groupe
  `stock_updates`, auth requise → close 4001) + helper
  `services/realtime.py::notify_stock_changed(ids)` qui diffuse en
  `transaction.on_commit` les compteurs post-commit
  `{type:'stock_update', produits:[{id,stock,stock_reserve}]}` — jamais
  bloquant (try/except).
- **Câblage** : ~15 points d'écriture du compteur — vente
  (`sale_validator`, chaud : caisse web + mobile + POS), annulation/
  modification, réception + annulation (`cloture_mixin`), ajustements et
  transferts (`produit_actions/stock.py`), réappro groupée, transformations,
  avoirs (décharge + annulation + avoir client), promis (delivrer/annuler/
  bulk + réservation), périmés, inventaire, import produits, obligations
  (`resolve`/`cancel`/`reapply`), `lot_allocation_service`.
- **Frontend** : `useStockRealtime` (monté en zone authentifiée de
  `App.tsx`, token DRF en query string, ping 30s, reconnexion 3s, pas de
  boucle sur refus 4001). Sur `stock_update` : (a) `patchSearchIndexStock`
  mute en place les entrées de l'index + `indexVersion`
  (`useSyncExternalStore`) → les résultats affichés se rafraîchissent sans
  recharger l'index ; (b) patch instantané des caches React Query
  (détail `['produit',id]` + listes) ; (c) invalidations debouncées 500ms →
  refetch silencieux des queries actives.
- **Limite** : la fenêtre de course tombe à ~1s ; le contrôle à la
  validation reste l'autorité finale. Non couvert : stocks des proforma
  en attente d'encaissement (quantités non encore engagées).
- **Mobile** : souscription `ws/stock/` notée en P1 dans
  `mobile-facturation/SUIVI.md` (périmètre ultérieur).
- **Tests** : `test_stock_realtime.py` (3 tests : broadcast vente,
  broadcast ajustement, ids vides ignorés). 90 tests backend OK,
  9 tests vitest index OK, `tsc`/`eslint`/`build` propres.
- Fichiers : `backend/api/{consumers.py,routing.py,services/realtime.py,
  tests/test_stock_realtime.py}` + ~15 sites d'émission ;
  `frontend/frontend/src/{hooks/useStockRealtime.ts,
  hooks/useProductSearchIndex.ts, hooks/useProductSearch.ts, App.tsx,
  hooks/useProductSearchIndex.test.ts}` ; `mobile-facturation/SUIVI.md`.

## 2026-10-08 — 🧹 Historique produit : suppression de la ligne « Résolution dette » parasite

- Constaté en test réel (PROLIFE MAGNESIUM) : la résolution d'une dette
  PROMIS/FORCE à la réception créait un `MouvementStock` AJUSTEMENT de
  **quantité 0** dont le snapshot `stock_apres` cassait la lecture chaînée
  de l'onglet MVMTS (ligne intercalée entre l'ENTREE et la vente).
- `resolve_pending_obligations` ne crée désormais un mouvement que si la
  résolution fait réellement baisser le compteur — dette **détachée**
  (`stock_applied=False`, comptage brut) : quantité `-résolu`, y compris en
  gestion par lots où le retrait passe par le recalcul depuis les lots.
  La trace métier reste assurée par `StockObligationResolution` +
  `FactureProduitAllocation`.
- Migration `0269` : purge des lignes AJUSTEMENT qty=0 « … - Promis|Vente
  forcée #N (x unité(s)) » déjà en base (dev : 1 ligne supprimée).
- Tests : `test_reception_applied_debt_creates_no_noise_movement` et
  `test_reception_detached_debt_creates_real_movement`. 105 tests
  stock/facturation OK.
- Fichiers : `backend/api/services/stock_obligation_service.py`,
  `backend/api/migrations/0269_drop_zero_qty_resolution_movements.py`,
  `backend/api/tests/test_stock_management.py`.

## 2026-10-08 — 🏷️ Commandes : signal « F » pour les ventes forcées en attente

- Le signalement promis existait déjà (`active_promis_count` → badge « P » sur
  les lignes de commande et « PROMIS (n) » dans la recherche produit), mais une
  vente forcée sans fiche Promis n'affichait rien — cas réel : produit servi
  depuis la table avant sa réception, l'entrée en stock le compense ensuite.
- Nouvelle annotation `has_pending_force` (Exists sur `StockObligation` FORCE
  EN_ATTENTE) exposée dans `ProduitListSerializer`.
- Affichage (signal simple, sans quantité, validé par le métier) : badge rose
  « F » à côté du « P » sur les lignes de commande (`CommandeProductRow`),
  badge « FORCÉ » dans les résultats de `ProductSearch`. Tooltips FR/EN.
- Vérifié : annotation OK en shell (EREKTA → True, DOLIPRANE → False), 48
  tests commandes/produits OK, `tsc` et `git diff --check` propres.
- Fichiers : `backend/api/views/produits.py`,
  `backend/api/serializers_optimized.py`,
  `frontend/frontend/src/{types/catalog.ts,components/Commandes/productTableUtils.ts,
  components/Commandes/CommandeProductRow.tsx,components/common/ProductSearch/*}`,
  `frontend/frontend/public/locales/{fr,en}/{orders,facturation}.json`.

## 2026-10-08 — ⚠️ Inventaire : alerte sur les produits avec promis/ventes forcées en attente

- L'inventaire reste « physique brut » (les dettes de stock sont détachées du
  compteur via `stock_applied=False`), mais une dette invisible pouvait être
  comptée comme vendable sans que l'opérateur s'en rende compte.
- `LigneInventaireSerializer` expose désormais `pending_promis` et
  `pending_force` (agrégat unique par requête, sans N+1) depuis
  `StockObligation` EN_ATTENTE.
- Écran d'édition d'inventaire (`InventaireDataTab`) : bandeau d'alerte ambre
  récapitulatif + badges par ligne « Promis ×N » (ambre) et « Forcée ×N »
  (rose), affichés aussi en lecture seule. Traductions FR/EN.
- Cas couvert : produit servi « sur la table » avant sa réception (FORCE) ou
  promis en attente — l'opérateur sait que ces unités comptées sont déjà dues.
- Test : `test_lignes_serializer_exposes_pending_obligations` (PROMIS+FORCE
  visibles, RESOLUE exclue). 9/9 tests inventaire OK, `tsc` propre.
- Fichiers : `backend/api/serializers/inventory.py`,
  `backend/api/tests/test_stock_inventory.py`,
  `frontend/frontend/src/types/inventory.ts`,
  `frontend/frontend/src/components/inventaire/editor/InventaireDataTab.tsx`,
  `frontend/frontend/public/locales/{fr,en}/stock.json`.

## 2026-10-08 — 🏗️ Dettes de stock explicites (`StockObligation`) : promis, ventes forcées et stock négatif

- **Règle métier validée** : un promis = quantité **payée** non remise. La
  facture porte la quantité totale, les lots ne couvrent que la part livrée,
  et `Produit.stock` descend de la quantité totale → le stock passe **négatif
  dès la validation** pour signaler visuellement le promis.
  Ex. stock 1, facture 2, promis 1 → facture 2, lot 0, stock −1, promis 1.
  Réception +2 → 1 unité couvre le promis, stock final 1.
- **Nouveau modèle `StockObligation`** (`PROMIS` / `FORCE`, quantité initiale et
  restante, `stock_applied`, emplacement `RAYON`/`RESERVE`, coût estimé) +
  `StockObligationResolution` (historique de résolution par réception/lot) +
  `FactureProduitAllocation.{stock_obligation,is_pending,resolved_commande}` +
  `Promis.quantite_livree`. Migrations `0266`, `0267`, `0268` (backfill
  prudent : promis existants rattachés ; déficit négatif inexpliqué → dette
  `FORCE` au lieu d'être effacé).
- **Service central** `services/stock_obligation_service.py` : création,
  annulation, résolution partielle (PROMIS avant FORCE, ordre chronologique),
  `reapply_pending_obligations` (ré-applique au compteur une dette détachée
  par un comptage brut avant toute vente/consommation).
- **Opérations revues** :
  - Vente (`sale_validator`) : décrément total, allocations livrées + dettes ;
    `sale_finalizer` refuse `promis_quantity > quantity`.
  - Annulation/modification (`sale_canceller`, `sale_modifier`,
    `restore_allocations`) : distinction lot livré / dette en attente / dette
    résolue, plus de double restauration.
  - Réception (`cloture_mixin`) : résout PROMIS puis FORCE puis déficit
    historique ; réception partielle réduit le reste dû ; produits sans lots
    traités ; annulation de réception rouvre exactement les obligations
    résolues par cette commande (y compris lot externe non restauré à tort).
  - Promis manuels (`promis.py`) : réservation basée sur le stock vendable,
    `delivrer` via le service, annulation réintègre rayon/réserve correctement.
  - Transferts réserve→rayon, réappro groupée : couvrent d'abord les dettes.
  - Avoir fournisseur (annulation de déchargement) : recrée un lot traçable
    pour les lignes FEFO et résout les dettes ; avoirs clients, périmés,
    transformations (la destination couvre d'abord ses dettes) et annulation
    de transformation ré-appliquent les dettes avant d'agir.
  - Signaux lots / `calculate_stock_from_lots` / `recalculate_stock_from_lots`
    : ne recalculent plus `stock = Σ lots` aveuglément — les dettes appliquées
    sont préservées. Inventaire et ajustement absolu restent « physique brut »
    et détachent les dettes (`stock_applied=False`) au lieu de les perdre.
- **Frontend/mobile** : `PromisTable` affiche livré/restant ;
  `useSaleCompletion` et le flux mobile envoient `is_promis/promis_quantity/
  promis_phone` ; badge Promis.
- **Tests** : `test_stock_management` (réception partielle, PROMIS avant FORCE,
  sans lots, annulation de réception, lot externe, promis manuel avec dette
  détachée), `test_stock_transformations` (destination avec dette),
  `test_facturation_contract`, `test_lot_allocation_service` convertis au
  nouveau contrat. Suite élargie : **281 tests OK**. `makemigrations --check` :
  aucun changement.
- **Données** : `EREKTA 50MG CP B/4` → stock −1 cohérent avec une dette `FORCE`
  de 1 (résorbée à la prochaine réception). `Dbg` (stock 102, aucun lot,
  gestion par lots activée) reste à corriger après décision métier.
- Fichiers principaux : `backend/api/models/{stock,billing,products}.py`,
  `backend/api/migrations/026{6,7,8}_*.py`,
  `backend/api/services/{stock_obligation_service,lot_allocation_service,
  sale_validator,sale_canceller,sale_modifier,sale_finalizer}.py`,
  `backend/api/views/commandes/{cloture_mixin,promis,avoirs}.py`,
  `backend/api/views/produit_actions/stock.py`,
  `backend/api/views/stocks/{stock_lots,transformations,inventaire/validation}.py`,
  `backend/api/views/ventes/client_credit.py`,
  `backend/api/management/commands/recalculate_stock_from_lots.py`,
  `backend/api/serializers/promis.py`, `backend/api/tests/*`.

## 2026-10-08 — 💄 Périmés : harmonisation UI des onglets Liste et Historique

- Les trois onglets de la page Périmés avaient des styles différents :
  seul le Dashboard utilisait les composants `Card`/`CardHeader`/`CardContent`.
- **Liste** : conteneur `div` blanc brut remplacé par une `Card` avec
  `CardHeader` (toolbar titre + filtres / actions groupées) et
  `CardContent` scrollable pour le tableau.
- **Historique** : barre de filtres `bg-slate-50` remplacée par une `Card` ;
  la carte « valorisation totale » reprend le style KPI du dashboard
  (gradient rouge + pastille icône) ; le tableau reçoit un `CardHeader`
  avec titre comme « Top produits périmés ».
- Fichier : `frontend/frontend/src/components/Perimes.tsx` (+ retrait
  d'un import `Input` inutilisé). Lint + tsc OK.

## 2026-10-08 — 🐛 Fix 500 sur la sortie groupée des périmés

- **Symptôme** : erreur 500 à la sortie groupée de lots périmés
  (`POST /api/stock-lots/bulk_sortir_perimes/`).
- **Cause** : la requête combinait `select_for_update()` et
  `select_related('produit')`. `StockLot.produit` étant un FK nullable,
  Django génère un `LEFT OUTER JOIN` et PostgreSQL refuse
  `FOR UPDATE` sur le côté nullable (`NotSupportedError`).
- **Fix** : retrait du `select_related` (inutile — seul `lot.produit_id`
  est lu, les produits sont chargés/verrouillés via `locked_products`)
  et verrou limité à la table des lots via `select_for_update(of=('self',))`.
- **Test** : nouveau test de régression `test_bulk_disposal_of_expired_lots`
  (2 lots périmés → 200, lots à 0, stock décrémenté, StockAdjustment PERIME
  et MouvementStock AVOIR créés par lot). 4/4 tests du module OK.
- Fichiers : `backend/api/views/stocks/stock_lots.py`,
  `backend/api/tests/test_expired_lot_handling.py`.

## 2026-10-08 — 🐛 Réception après découvert : cohérence stock ↔ lots

- Lorsqu'une vente sans allocation ni promis avait créé un stock négatif, la
  réception suivante calculait désormais correctement le stock global
  (`-1 + 2 = 1`), mais le nouveau lot conservait encore 2 unités disponibles.
  Le stock et la somme des lots divergeaient, permettant une future allocation
  supérieure au stock physique.
- La clôture absorbe maintenant le déficit historique non couvert par un
  `Promis` directement dans les lots nouvellement reçus, après satisfaction
  des vrais promis. Les quantités gratuites et la réserve suivent la même
  décrémentation. Les promis en attente sont déduits du déficit à absorber pour
  éviter toute double consommation.
- Test renforcé : stock `-1`, réception `2` → stock `1`, lot initial `2`,
  `quantity_remaining=1`, PMP au coût unitaire.
- Donnée corrigée : CIP `3499879` (DOLIPRANE 150MG ENF SACH/12), lot
  `CMD100-5158` : quantité restante `2 → 1`; stock global conservé à `1`.
- Vérification : 52 tests stock, commandes, facturation et finalisation réussis.
- Fichiers : `backend/api/views/commandes/cloture_mixin.py`,
  `backend/api/tests/test_stock_management.py`.

## 2026-10-07 — 📱 Promis sur mobile + déstockage réel corrigé

- `mobile-facturation` propose désormais **Promis / Réduire / Forcer** par
  produit lorsque la quantité dépasse le stock. Promis est sélectionné par
  défaut ; le téléphone est prérempli depuis le client et envoyé avec
  `is_promis`, `promis_quantity`, `promis_phone`. Forcer conserve la validation
  superviseur `can_sell_negative_stock` ; Réduire ramène la ligne au stock.
- Badge `Promis ×N` dans le panier et remise en résolution automatique après
  toute modification de quantité. Traductions FR/EN et suivi mobile mis à jour.
- Correction du backend commun web/mobile : la facture conserve la quantité
  totale, tandis que lots, stock et mouvements ne consomment que la quantité
  réellement livrée (`quantity - promis_quantity`). Avant, le contrôle de
  stock excluait le promis mais le déstockage utilisait encore la quantité
  totale, pouvant recréer un stock négatif.
- Tests de contrat ajoutés avec et sans gestion par lots (facturé 2, stock 1,
  promis 1 → facture 2, Promis 1, allocation/mouvement/stock −1 seulement).
- Fichiers : `mobile-facturation/src/{components/StockResolutionModal.tsx,
  components/CartItemRow.tsx,hooks/useSendSale.ts,services/api.ts,
  stores/useCartStore.ts,types/index.ts,i18n/fr.ts,i18n/en.ts}`,
  `backend/api/services/{sale_validator.py,lot_allocation_service.py}`,
  `backend/api/tests/test_facturation_contract.py`,
  `mobile-facturation/SUIVI.md`.

## 2026-10-07 — 🐛 Fix PMP corrompu par ventes à découvert (marge 04/10 : 14% → 26%)

- **Symptôme** : marge dashboard du 04/10 affichée à 13,5 % alors que les prix
  d'achat/vente étaient corrects — réelle : ~26 %.
- **Cause** : `CommandeClotureMixin.cloturer` calculait
  `new_pmp = (old_stock × old_pmp + cout_total) / (old_stock + qté_reçue)`.
  Après une **vente à découvert sans promis** (ex. vente mobile, qui ne gère
  pas les promis) `old_stock` est négatif : `(-1 × 0 + 2 × 1567) / (-1 + 2)`
  donnait un PMP de **3134 au lieu de 1567** (coût total de ligne au lieu du
  coût unitaire). Les ventes sans allocation lot retombent sur le PMP → marges
  écrasées (−49 % sur SPASFON, SMECTA, PAIDOFEBRIL le 04/10).
- **Fix PMP** (`cloture_mixin.py`, 2 branches) : quand le stock pré-réception est
  ≤ 0, le reliquat provient entièrement de la réception → `pmp = effective_cost`.
- **Fix resync stock** (`cloture_mixin.py`) : le recalcul
  `stock = somme(quantity_remaining des lots)` écrasait le découvert
  (vente à stock négatif sans promis) : stock −1 + réception 2 donnait 2.
  Désormais `stock = min(compteur incrémental, somme lots)` — le déficit
  persiste (et les satisfactions de promis restent gérées via `qr` des lots).
  Même garde pour `stock_reserve`.
- **Données corrigées** : 4 PMP doublés → `cost_price` (SPASFON B/30, SMECTA
  B/30, PAIDOFEBRIL, DOLOWIN 100MG) ; 4591 produits `pmp=0` avec `cost_price>0`
  → `pmp = cost_price` (dont EREKTA, qui gonflait la marge à +100 %/ligne) ;
  stock 2→1 + `quantity_remaining` du lot 2→1 sur SPASFON/SMECTA/PAIDOFEBRIL
  (unité du 04/10 déjà livrée au client, confirmé pharmacien) + mouvement
  AJUSTEMENT de traçabilité.
- **Tests** : 3 tests de régression dans `PMPCalculationTestCase`
  (`test_pmp_correct_with_negative_stock`,
  `test_pmp_correct_second_line_still_negative`,
  `test_negative_stock_preserved_by_lot_resync`).
- Fichiers : `api/views/commandes/cloture_mixin.py`,
  `api/tests/test_stock_management.py`, données `Produit.pmp`.

## 2026-10-07 — 📱 PDA Inventaire : login au modèle mobile-facturation

- **PDA Inventaire** : refonte du login sur le modèle `mobile-facturation`.
  Connexion par **URL serveur + mot de passe seul** (le backend identifie
  l'utilisateur via `/api/auth/token/` avec `workstation: 'PDA Inventaire'`).
- Nouveau store Zustand `useAuthStore` : persistance du token, username et
  `serverUrl` dans `expo-secure-store` ; `restoreSession` au boot.
- `api.ts` : `baseURL` et token lus depuis le store à chaque requête ;
  déconnexion automatique sur 401 via le store (plus de callback global).
- `src/services/inventaire.ts` : retrait du préfixe `/api` des endpoints
  (déjà présent dans `baseURL` du store), corrige les 404 au chargement
  des inventaires après connexion.
- **Sync par batches** : `useOfflineSync` envoie désormais les lignes
  offline par paquets de 50 (`BATCH_SIZE`) pour éviter les timeouts sur
  les gros inventaires. `SyncBanner` affiche la progression
  (`current/total`) pendant l'envoi.
- **Retry réseau** : chaque batch est retenté jusqu'à 3 fois (1 s, 2 s)
  en cas d'erreur réseau/timeout ou 5xx ; les erreurs 4xx n'ont pas de
  retry.
- **Sync partielle** : si un batch importe partiellement, les lignes
  sans erreur sont marquées synchronisées et seules les lignes en échec
  (indexées par le backend) restent en attente.
- **Catalogue incrémental** : `GET /api/produits/?updated_since=<ISO>`
  (nouveau filtre viewset) + nouvel endpoint `GET /api/produits/stocks/`
  renvoyant `{stocks: [{id, stock, stock_reserve}], server_time}`.
  `produitService.syncCatalog()` : produits modifiés depuis le curseur
  serveur + snapshot stocks (couvre les changements de stock qui ne
  bumpent pas `updated_at` via `save(update_fields)`, et purge du cache
  les produits désactivés). Le curseur de sync est le `server_time`
  backend, pas l'horloge PDA. Fallback : download complet au premier
  appel.
- **Changement de pharmacie** : le login compare l'URL saisie à
  `pda.session.lastServerUrl` (écrite uniquement au login réussi) ; si
  différente → purge du cache produits (`productCacheService.clear()`)
  et des lignes offline (`localStorageService.clearAll()`), sinon les
  `id` produits des deux serveurs seraient mélangés. Alerte de
  confirmation si des lignes non synchronisées vont être perdues
  (`Alert` natif, `window.confirm` sur web).
- **Bouton « Purger »** sur l'accueil (barre catalogue) : vide le cache
  produits + lignes offline manuellement — couvre le cas (rare mais
  réel) de deux pharmacies à IP identique, et sert de reset debug.
  Utilitaire partagé `src/utils/confirmDialog.ts`.
- **Fix faux positif changement de serveur** : `normalizeServerUrl`
  (casse, slash, scheme, port par défaut) pour toutes les comparaisons
  d'URL ; `restoreSession` initialise `lastServerUrl` depuis la session
  restaurée (sinon premier login après migration = fausse purge). Le
  cache produits est désormais lié à l'URL (`synced_server_url`) :
  `syncCatalog` force un download complet si l'URL courante diffère.
- **Suppression d'inventaire** : long-press sur une carte de l'accueil →
  confirmation (mention des lignes locales non envoyées) → `DELETE
  /inventaires/{id}/` (soft-delete existant) + purge des lignes offline
  locales de cet inventaire.
- **Bouton « Téléverser »** dans le header du scanner (visible quand des
  lignes sont en attente) : envoie les lignes offline sans quitter
  l'écran. Le bouton « Terminer » est renommé « Retour » — quitter est
  déjà une « pause » (l'inventaire reste EN_COURS, lignes conservées).
- **Export CSV retiré** : bouton, `handleExport`, `services/export.ts`,
  clés i18n `export_*` et dépendance `expo-sharing` (package.json +
  plugin app.json) supprimés — non utilisé sur le PDA.
- **Idempotence téléversement offline** : `@idempotent_action` sur
  `POST /inventaires/{id}/lignes/bulk/` (décorateur existant, header
  `Idempotency-Key`, réponse cachée 24 h dans Redis). Le PDA génère un
  `batch_id` par batch AVANT la boucle retry → une coupure réseau après
  traitement serveur mais avant réception rejoue la réponse au lieu de
  doubler les quantités (`mode: 'add'` non idempotent sinon). Testé en
  conteneur : même clé → quantité inchangée, sans clé → doublon.
- Internationalisation FR/EN avec `i18next` + `react-i18next` +
  `expo-localization` : traduction complète du login, Home, Scanner et
  composants associés. Sélecteur de langue sur l'écran de connexion,
  langue persistée dans `secureStore`.
- UI alignée sur le design system existant (`theme.ts`) : fond slate,
  accents emerald, cartes arrondies.
- Fix Home : bouton déconnexion remplacé par un label texte "Déco"
  (l'icône unicode ne s'affichait pas sur certains appareils) ; padding
  haut du header augmenté pour éviter que le contenu touche le status bar.
- Suppression de `src/services/auth.ts` et nettoyage des clés de stockage
  obsolètes (`STORAGE_KEYS.AUTH_TOKEN`, `STORAGE_KEYS.USER_INFO`).
- Fichiers : `package.json`, `App.tsx`, `src/screens/LoginScreen.tsx`,
  `src/screens/HomeScreen.tsx`, `src/screens/ScannerScreen.tsx`,
  `src/services/api.ts`, `src/config/index.ts`,
  `src/stores/useAuthStore.ts`, `src/stores/useSettingsStore.ts`,
  `src/i18n/{index.ts,fr.ts,en.ts}`,
  `src/components/scanner/{Header,ScannerInput,ProductCard,EditLineModal,RecentScans,ScanModeToggles,SyncBanner}.tsx`.

## 2026-10-06 — 📱 Mobile : entrée en stock (liste → clôture web)

- **Mobile-facturation** : nouvel écran `EntreeStockScreen` (carte
  « Entrée en stock » sur l'accueil). Le mobile prépare la **liste de
  réception** ; l'entrée en stock effective reste la **clôture web**
  (inchangée). Fournisseur **obligatoire** avant téléversement, choisi
  dans un **menu déroulant** (`FournisseurPickerModal` — liste complète
  `/fournisseurs/` + filtre local).
- Saisie **produit par produit** comme pda-inventaire : recherche
  débouncée ou scan (caméra/douchette). Scan **datamatrix GS1** aligné
  sur le web (`useDataMatrixScanner`) : lot + expiration extraits du
  code remplissent la **ligne existante sans lot** du produit ; même
  produit + même lot → incrémente ; nouveau lot → ligne préremplie
  (pas via `/stock-lots/by-datamatrix/` — le lot reçu n'existe pas
  encore en stock) ; résolution produit par CIP (`by-cip`) + détail.
- `EntreeStockLineModal` : fiche ligne préremplie au dernier prix
  d'achat (`cost_price`), TVA, coefficient de marge et prix de vente ;
  **champs liés** identiques au web (`useCommandeProductLines`, type
  LOC) : achat/marge/TVA → `PV TTC = round(achat × marge × (1+tva/100))`,
  vente → marge recalculée. **TVA en menu déroulant** (taux configurés
  `GET /tva/`, ex. 0 / 19.25). Quantité, unités gratuites, lot et
  expiration MM/AA éditables ; produits `use_lot_management` signalés.
- Store `useEntreeStockStore` + brouillon persisté par vendeur
  (`draft.entree.<user>`, kv-store) : une longue réception survit à la
  fermeture de l'app.
- **Réceptions en attente** (`usePendingEntreeStore` +
  `PendingEntreeModal`, kv-store `pending.entree.<user>`, max 30) :
  icône pause en en-tête pour mettre de côté la réception courante,
  icône horloge + badge pour rouvrir la liste — **reprendre** (remplace,
  avec confirmation si la liste courante est remplie) ou **fusionner**
  (quantités additionnées par couple produit+lot, fournisseur/commande
  courants conservés). L'id de commande déjà créée est conservé dans la
  mise en attente → la reprise re-synchronise sur la même commande.
- **Téléversement** : `POST /commandes/` (LOC, `PREP`) puis
  `POST /commande-produits/bulk_sync/` — endpoint existant, **aucun
  changement backend**. La commande apparaît « En préparation » sur le
  web pour vérification puis clôture (stocks, lots, PMP inchangés).
  Retry sûr : l'id de commande est conservé — un second envoi
  re-synchronise la même commande (bulk_sync = remplacement total).
- **Mobile — produit manquant : purge de la liste** : bouton « Vider »
  dans l'en-tête « Derniers signalements » (visible dès qu'un signalement
  traité existe, confirmation système) → nouveau endpoint
  `DELETE /signalements-besoins/vider/` qui supprime les signalements
  `INTÉGRÉ`/`IGNORÉ` et conserve les `NOUVEAU` en attente.
  `besoins.py`, `api.ts`, `SignalementScreen.tsx`, fr/en.
- **Fix web (stocks avant/après réception — bon + onglet MVMTS)** :
  la clôture resynchronise `stock = somme(lots)` pour les produits
  gérés par lot, ce qui **corrige silencieusement un stock négatif
  dérivé** (ex. vente forcée → stock -1, lots à 0 → réception de 2
  affichait `0→2` au lieu de `-1→+2→1`). Trois corrections :
  - **Bon de réception** (`printHelpers.ts`) : « avant » = vrai stock
    pré-réception (nouveau champ `produit_stock_avant_reception` =
    dernier `MouvementStock` avant clôture, négatif affiché tel quel) ;
    « stock actuel » = formule demandée `avant + reçu + UG` (fallback
    déduit du snapshot si pas d'historique).
  - **Serializer** (`orders.py`) : `CommandeSerializer.to_representation`
    injecte `produit_stock_avant_reception` par ligne pour les commandes
    `CLOT` (une sous-requête corrélée indexée, pas de N+1).
  - **Onglet MVMTS produit** (`produit_actions/stock.py`) : l'historique
    n'écrase plus `stock_apres` avec la chaîne recalculée depuis le
    stock actuel — le **snapshot réel** du mouvement est affiché quand
    il existe (les ventes forcées affichent désormais leur vrai
    `0 → -1`). Lignes sans snapshot (pseudo-lignes VENTE, vieilles
    données) : recalcul chaîné conservé.
- Fichiers : `src/screens/EntreeStockScreen.tsx`,
  `src/components/EntreeStockLineModal.tsx`,
  `src/stores/useEntreeStockStore.ts`, `src/services/api.ts`
  (`searchFournisseurs`, `createEntreeCommande`, `syncCommandeProduits`),
  `types/index.ts` (`Fournisseur`, `EntreeStockLine`, `cost_price`/
  `taux_marge` produit), `App.tsx`, `HomeScreen.tsx`, `theme.ts`
  (accent `info`), i18n FR/EN (`entree.*`, `home.menu_entree*`).

## 2026-10-06 — 📱🖥️ Signalement « produit manquant » (terrain → commande)

- **Backend** : nouveau modèle `SignalementBesoin` (produit, quantité,
  note, utilisateur, statut NOUVEAU/INTEGRE/IGNORE) + migration `0265`
  + `SignalementBesoinViewSet` (`/api/signalements-besoins/`, actions
  `integrer/`/`ignorer/`). Distinct volontairement de
  `RuptureFournisseur` (indisponibilité chez le grossiste ≠ manque en
  rayon).
- **Mobile** : écran `SignalementScreen` (carte « Produit manquant » sur
  l'accueil) — scan/recherche, quantité + note optionnelles, liste des
  derniers signalements avec badge de statut.
- **Web** : `SuggestionCommandeModal` charge les signalements NOUVEAU —
  badge violet « DEMANDÉ TERRAIN » sur les produits déjà suggérés,
  lignes ajoutées en fin de liste pour ceux que l'analyse n'a pas
  recommandés ; les signalements des produits partant en commande
  passent `INTEGRE` automatiquement.
- Traductions FR/EN (mobile `signalement.*`, web `orders:suggestion_modal`).

## 2026-10-06 — 📱 Mobile : écran d'accueil avec menu

- Nouveau `HomeScreen` = point d'entrée post-login : bascule FR/EN,
  déconnexion (avec confirmation), nom du vendeur + poste actif, et
  menu en cartes : **Vente** / **Ajustement de stock** / **Tableau de
  bord**.
- `FacturationScreen` allégé : langue, ajustement, dashboard et
  déconnexion déplacés vers l'accueil ; l'en-tête ne garde que les
  actions de vente (en attente, historique, PIN, mise en attente,
  annuler) + retour accueil.

## 2026-10-06 — 📱 Mobile : ajustement de stock par lot

- Nouvel écran `AjustementScreen` : recherche ou scan (caméra/datamatrix,
  `resolveBarcode` réutilisé), retrait/ajout avec motif (standards +
  personnalisés `configuration-options?type=STOCK_ADJ`), détail libre.
- **Ajustement par lot** : pour les produits `use_lot_management`, la
  sélection du lot est **obligatoire** — le stock global est reconstitué
  depuis le delta du lot (parité backend : produit et lot bougent de la
  même quantité), jamais corrigé globalement. Création d'un nouveau lot
  possible (n° + expiration MM/AA → `new_lot_number`/`new_lot_expiration`).
  Produits non gérés par lot : ajustement global classique.
- `api.ts` : `getStockAdjustmentReasons()`, `adjustStock()` →
  `POST /produits/{id}/adjust_stock/` (endpoint existant, aucun
  changement backend). Stock **et** lot relus juste avant l'envoi pour
  calculer les quantités cibles + `Idempotency-Key`.
- Permission `can_adjust_stock` : si le vendeur ne l'a pas → `SudoModal`
  existant puis rejeu avec `validated_by_id` + `sudo_password`
  (`validate_sudo_mode`).
- Traductions FR/EN (`ajustement.*`).

## 2026-10-06 — 📱 Mobile : tableau de bord de poche

- Nouvel écran `DashboardScreen` (`mobile-facturation/src/screens/`) :
  CA du jour + variation vs veille, nombre de ventes, top 5 produits,
  stats personnelles (mes ventes, panier moyen). Accès via bouton
  graphique dans l'en-tête de `FacturationScreen`, pull-to-refresh.
- `getDashboardStats()` ajouté dans `src/services/api.ts` — consomme
  `GET /dashboard/stats/` (endpoint backend existant, aucun changement
  backend). Rôles VENDEUR/CAISSIER : stats personnelles uniquement
  (restriction backend conservée volontairement — pas de CA global
  pour les vendeurs).
- Traductions FR/EN (`dashboard.*`).

## 2026-10-06 — Documentation : évaluation terrain des suggestions de commandes

- Formalisation du mode d’observation automatique (« shadow mode ») pour comparer les suggestions, les décisions du pharmacien et la consommation réelle sans déclencher de commande automatique.
- Définition des instantanés, événements perturbateurs, indicateurs, niveaux de déploiement et critères préalables à une automatisation encadrée.
- Consolidation des failles identifiées et de la formule cible de réapprovisionnement.
- Fichier : `docs/evaluation-terrain-suggestions-commandes.md`.

## 2026-10-06 — 📱🖥️ Multi-caisses : choix de la caisse destinataire

- **Backend** (`sale_finalizer.py`) : nouveau `_resolve_poste_caisse` —
  `poste_caisse_id` explicite dans le payload `/factures/finaliser/`
  route la vente vers la caisse choisie (validée ouverte), sinon la
  caisse du `poste_vente` transmis (le web envoie le poste de la
  caissière — son sélecteur de caisse influence désormais réellement
  `poste_caisse`), sinon la dernière caisse ouverte (comportement
  historique inchangé). Avant : tout partait sur la caisse ouverte le
  plus récemment, sans choix possible.
- **Mobile** : `CaissePickerModal` à l'envoi quand ≥2 caisses sont
  ouvertes (`/postes-ventes/actives/` filtré `caisse != null`) — nom de
  la caisse + caissière ; choix conservé pour les ré-envois internes.
- **Caisse web** : le sélecteur de caisse (filtre de vue) est masqué
  pour une caissière dont le poste de caisse est ouvert — vue verrouillée
  sur sa propre caisse (`useCaisseSession` recale `selectedPosteCaisseId`
  à l'ouverture). Le sélecteur reste disponible sans poste ouvert et
  pour les superusers (supervision).
- **Tests** : `test_sale_finalizer.py` — choix honoré + caisse fermée
  refusée (25 tests OK).
- **iOS** : `app.json` reçoit `bundleIdentifier` + exception ATS
  (HTTP local) ; `eas.json` ajouté — l'app est prête pour un build iOS.

## 2026-10-06 — 📱 Mobile : facturation des clients professionnels (parité web)

- **Parité complète de la vente « client pro »** sur mobile-facturation :
  - **Fix ayant droit** : `GET /clients/<id>/` fetché à la sélection
    (`getClient`) — la liste `/clients/` ne renvoie ni `ayants_droit`
    ni `message_alerte`, les chips AD n'apparaissaient jamais et le
    matching matricule pouvait créer des doublons.
  - **Majoration pro** (`majoration_pro_pourcentage`) : prix =
    `selling_price × (1+p/100)` à l'ajout et recalcul de tout le panier
    au changement de client (`applyMarkupToCart` web ; écrase les prix
    manuels). Le backend exige `can_modify_price` à l'envoi — couvert
    par le flux Sudo existant.
  - **Remise automatique** (`remise_automatique`) appliquée en remise
    globale % à la sélection (sans Sudo, comme le web).
  - **Tiers payant** (`taux_couverture`) : ligne « Part Assurance X F ·
    Part Patient Y F » au footer + `paiements` envoyés comme le web
    (`especes` part patient + `en_compte` part mutuelle). Corrige un
    bug : `paiements: []` faisait compter tout le TTC comme nouvelle
    dette dans le contrôle plafond backend → vente pro bloquée à tort.
  - **Plafond crédit** : blocage avant envoi si `dette + part mutuelle
    > plafond` (-1 = illimité) + alertes à la sélection (atteint/>80 %).
  - **Alertes de sélection regroupées** : message_alerte + dépôt +
    remise fidélité + plafond en une `Alert` ; badge « PRO » sur la
    carte client et dans les résultats de recherche client.
- Fichiers : `types/index.ts`, `services/api.ts` (getClient,
  tiersPayantSplit, paiements), `stores/useCartStore.ts` (majoration),
  `screens/FacturationScreen.tsx` (+ styles), `components/ClientModal.tsx`,
  `hooks/useSendSale.ts`, `i18n/{fr,en}.ts`.
- Détails : `mobile-facturation/SUIVI.md` (P5).

## 2026-10-05 — 📱 Mobile : suivi encaissement en caisse + verrouillage PIN

- **Statut d'encaissement dans l'historique mobile** : chaque vente
  envoyée affiche un badge remonté du backend — « En caisse » (VALIDEE),
  « Encaissée » (PAYEE), « Annulée » — via
  `GET /factures/?include_pending=true&created_by=<id>&page_size=100`
  (`getFactureStatuses`, une requête pour tout l'historique, match par
  `numero_facture`). `include_pending` réaffiche les ventes en attente
  masquées par la liste par défaut et court-circuite le cache 60 s →
  statut temps réel. Le vendeur terrain voit si la caissière a encaissé
  sans l'appeler. `useAuthStore.userId` ajouté (rempli par `getMe` au
  login et au boot) pour le filtre `created_by`.
- **Verrouillage PIN (sans biométrie, décision demandeur)** : code 4-6
  chiffres par vendeur en SecureStore (`lock.pin.<username>`), délai par
  appareil (immédiat/1 min/5 min). Verrou au boot sur session restaurée,
  au retour de veille après délai, ou via le cadenas de l'en-tête
  (appui long = réglage PIN/délai/désactivation). Porte de sortie « PIN
  oublié » : déconnexion + suppression du PIN depuis l'écran verrouillé.
- **Remise globale dans le détail historique** : `remise_globale`
  (montant F) stockée à l'envoi et affichée dans le détail déplié
  (la remise par ligne était déjà visible en %). Rappel : historique
  par vendeur (`historique.<username>`), pas par appareil.
- **Résultats de recherche : distinction stock renforcée** — le gras
  seul passait inaperçu → en stock = nom extra-gras + compteur vert ;
  stock nul = nom atténué gris ; négatif = rouge (inchangé).
- **Résultats : infos regroupées** — CIP, « Stock: X » et prix sur une
  seule ligne sous le nom (plus de balayage gauche↔droite).
- **Badge lot lisible** — « AUTO » remplacé par « SANS LOT » (aucun lot
  prélevable) et « FEFO · … » quand un lot sera prélevé auto.
- **i18n fr/en** — `i18next`/`react-i18next`/`expo-localization`,
  ressources `src/i18n/fr.ts`+`en.ts`, langue = locale de l'appareil
  (fallback fr). Toutes les chaînes visibles migrées (écrans, modals,
  hooks, alertes). Bascule manuelle FR/EN persistée par appareil
  (chip dans l'en-tête de vente + segmenté au login).
- Fichiers : `stores/useLockStore.ts`, `components/LockScreen.tsx`,
  `components/PinLockModal.tsx`, `services/api.ts` (getFactureStatuses),
  `stores/useAuthStore.ts` (userId), `screens/HistoriqueScreen.tsx`,
  `FacturationScreen.tsx`, `LoginScreen.tsx`, `App.tsx`.
- Détails complets : `mobile-facturation/SUIVI.md` (P2, P3, P4).

## 2026-10-05 — 🔧 Nginx : correction de 6 bugs de configuration

- **Headers de sécurité absents sur HTML/assets** : `add_header` dans
  `location /` et `/assets/` écrasait tous les `add_header` du server
  (piège classique nginx) → CSP, X-Frame-Options, nosniff jamais envoyés
  sur le HTML. Headers extraits dans `security-headers.conf`, inclus via
  `include` partout où nécessaire. CSP enrichie (`worker-src`/`frame-src
  blob:`).
- **`location /django_static/` remplacée par `/static/`** proxifié vers le
  backend (Whitenoise) : le chemin ne correspondait pas à `STATIC_URL` et
  l'alias pointait vers un volume non monté → admin non stylé via :80.
- **`/media/` en whitelist stricte** : seul `/media/pharmacy_logos/` est
  servi (logo sur tickets/factures, `alias` vers `media_volume` désormais
  monté `:ro` dans le service frontend des deux compose). Le reste
  (`ordonnances/`, `internal_messages/`, `feedback/` = données sensibles)
  → 404, reste servi via API authentifiée.
- **`client_max_body_size 25m`** : fin des 413 sur imports Excel/uploads
  > 1 Mo.
- **`X-Forwarded-Proto` transmis** (fallback `$scheme`) : Django voit enfin
  HTTPS via Tailscale Funnel → `is_secure()` correct, URLs absolues en
  `https://`. ⚠️ Exige `CSRF_TRUSTED_ORIGINS=https://<domaine>.ts.net`
  en prod pour les POST session-auth via funnel.
- **`proxy_read_timeout 300s` sur `/api/`** : fin des 504 sur exports/
  rapports lourds (le backend continuait de traiter → doubles retries).
- **Divers** : `server_tokens off`, `Cache-Control` HTML `no-store` →
  `no-cache` (revalidation ETag → 304), `gzip_types` + `text/csv`,
  `resolver_timeout`.
- **`deployment/nginx_staging.conf` synchronisé** (version bare-metal,
  socket Unix) : mêmes correctifs + ajout du bloc `/ws/` WebSocket qui
  manquait + `error_page` maintenance.
- **CSP `<meta>` dans `index.html` alignée** sur `security-headers.conf`
  (avait dérivé : `object-src 'none'`, pas de `worker-src`/`frame-src`) —
  commentaire ajouté pour garder les deux synchronisées.
- **Bind mounts dev (anti-régression de version)** : `dist/`, `nginx.conf`
  et `security-headers.conf` montés `:ro` dans le conteneur frontend —
  un recreate ne peut plus resservir le code baké dans une vieille image.
  `npm run build` hôte = déployé instantanément. `deploy.ps1` adapté :
  skip `docker cp` si bind-monté (un cp sur mount `:ro` échouerait).
- **Testé en dev** : `nginx -t` OK (docker + staging), headers vérifiés
  par curl, logo media servi (200), chemins sensibles 404, admin
  `/static/` 200, POST 2 Mo OK.

## 2026-10-05 — 📱 Mobile : refonte FacturationScreen + caméra scan

- **Refonte `FacturationScreen` (1366 → 737 lignes, sans changement de
  comportement)** : extractions — `components/ClientModal.tsx`
  (sélection/création client autonomes), `components/AyantDroitSection.tsx`
  (chips + formulaire), `hooks/useProductSearch.ts` (recherche + scan +
  FEFO à la demande), `hooks/useSendSale.ts` (flux envoi caisse complet :
  sudo, stock, ayant droit, poste, retries), `screens/
  FacturationScreen.styles.ts`, `utils/drfError.ts` partagé.
- **Caméra scan** : `ratio="16:9"` → aperçu FIT (lettrebox) au lieu de
  FILL — supprime l'effet zoom excessif sur tablettes paysage.
- **Notes** : `softwareKeyboardLayoutMode: "pan"` dans app.json (clavier
  flottant, effet au prochain build natif) ; compat Android 7 → 16
  (Expo SDK 57).

## 2026-10-05 — 📱 Mobile : retours test terrain (recherche, clavier, densité, historique)

Correctifs issus des tests sur appareil réel après la transposition
« Vente tablette » (détail complet dans `mobile-facturation/SUIVI.md`) :

- **Aperçu FEFO après ajout manuel** : le serializer liste ne renvoie
  pas `stock_lots` → badge lot vide. Lots chargés à la demande
  (`getLots`) + action store `setProductLots` → lot + expiration
  affichés comme après un scan.
- **Tailles proportionnelles à l'écran** : nouvel utilitaire
  `utils/scale.ts` (`moderateScale`, réf. 375dp, borné ×1→×1.5) appliqué
  aux 11 fichiers avec styles — tablettes agrandies, jamais de
  rétrécissement sur petits écrans.
- **Clavier & recherche** : résultats affichés dans un overlay flottant
  ancré au-dessus du clavier (hauteur mesurée, compatible
  pan/resize/nothing) ; sections basses masquées en mode recherche ;
  `Keyboard.dismiss()` à l'ajout ; `softwareKeyboardLayoutMode: "pan"`.
- **Densité compacte** (< 720dp de hauteur) : sections fixes resserrées,
  ~60dp gagnés pour la liste panier.
- **Confirmation « Annuler »** : vider le panier exige une confirmation ;
  bouton grisé à vide.
- **`ProductRow`** : nom gras si stock > 0, normal si 0, rouge si < 0.
- **Historique** : détail produits (nom, qté, prix, remise, total ligne)
  stocké à l'envoi et affiché au toucher sur l'entrée.

## 2026-10-04 — 📉 États/Inventaires : filtre « Stocks négatifs » + négatifs masqués à 0

### Pourquoi

Le listing ne proposait pas de filtre dédié aux stocks négatifs : les lots
négatifs étaient mélangés aux « Stocks nuls » (`quantity_remaining__lte=0`)
et, pire, un produit dont `Produit.stock` est négatif sans lot négatif
(vente forcée sans écriture lot, divergence produit/lots) s'affichait à
**0** en « Tous les produits » — anomalie invisible.

### Changements backend

- `api/views/stocks/inventaire/listing_excel.py` :
  - `stock_filter='negatif'` : lots `quantity_remaining < 0` (ou
    `quantity_reserved < 0` en emplacement Réserve) **+** produits
    `stock < 0` sans lot négatif → ligne synthétique avec la vraie valeur
    négative (et `valeur_stock` négative).
  - `'tous'` : la ligne synthétique des produits sans lot visible affiche
    désormais `Produit.stock` réel (au lieu de 0 en dur) — le négatif
    apparaît.
  - `'zero'` : strictement `= 0` (les négatifs ont leur filtre) ; même
    alignement dans `_get_rows_from_inventaire` (`quantite_physique`).
  - Libellé `lx_flt_negatif` (fr/en) ajouté.
- `api/views/etat_inventaire.py` : `stock_display=NEGATIF` supporté
  (`stock__lt=0`, valeur affichée) pour le bouton « Imprimer » ;
  libellé `einv_stock_negatif` (fr/en).
- `inventaire_main.py` : docstring `stock_filter` mise à jour.

### Changements frontend

- `EtatsInventaire.tsx` : option « Stocks négatifs (< 0) » (pilule rose,
  icône `TrendingDown`) ; `handlePrint` mappe `negatif` → `NEGATIF`.
- `locales/{fr,en}/stock.json` : `filter_negative` + `filter_negative_desc`.

### Vérifications

- `test_stock_inventory` + `test_inventory_consistency` : 8/8 OK.
- `tsc --noEmit` : aucune erreur sur `EtatsInventaire.tsx`.

## 2026-10-04 — 📱 Mobile : disposition « Vente tablette » sur l'écran de vente

### Pourquoi

L'ancienne page web « Vente tablette » (supprimée) avait une disposition
appréciée : recherche en haut, grande zone panier centrale, client +
remise + total/envoi en bas. Transposée sur `mobile-facturation` qui la
remplace — sans retirer aucune fonction mobile.

### Changements (`mobile-facturation/`)

- `src/screens/FacturationScreen.tsx` : split recherche|panier remplacé
  par une colonne verticale unique — en-tête « Vente » + sous-titre
  « {poste} • N article(s) » (poste touchable = retry `ensurePosteVente`,
  ex-badge), recherche pleine largeur (scan conservé), zone centrale à
  bordure pointillée affichant les résultats de recherche pendant la
  saisie puis les lignes du panier (état vide : icône panier +
  « Ajoutez des produits pour commencer »), carte client compacte avec
  « Modifier », bloc ayant droit inchangé, remise globale %/F inchangée,
  footer « TOTAL » (sous-total + badge superviseur) + « Envoyer en
  caisse » (désactivé quand le panier est vide, style grisé).
- Fonctions déplacées, pas supprimées : ventes en attente, historique,
  mise en attente et déconnexion en icônes d'en-tête ; « Annuler » vide
  le panier (icône seule < 560 px de large) ; la déselection du client
  reste possible via « Client de passage » dans le modal.
- `SUIVI.md` : entrée ajoutée en section P1.

### Vérifications

- `tsc --noEmit` (mobile-facturation) : OK.

## 2026-10-04 — 🗑️ Suppression des écrans « Caisse tablette » et « Vente tablette » web

### Pourquoi

Redondants avec l'app **mobile-facturation**, désormais plus complète
(scan caméra/douchette, brouillon persisté, mise en attente, historique,
poste épinglé par appareil) pour le même cas d'usage : prise de vente
mobile → caisse centralisée.

### Changements frontend (`frontend/frontend/`)

- `src/components/VenteTablette.tsx` et `src/components/CaisseTablette.tsx`
  supprimés.
- `src/routes.tsx` : routes `/app/vente-tablette` et `/app/caisse-tablette`
  retirées (+ imports lazy).
- `src/components/Sidebar.tsx` : entrées de menu et prefetch retirés.
- `src/hooks/caisse/useCaisseSession.ts` : option `autoActivatePoste`
  supprimée (n'avait plus d'appelant).
- `src/services/cashSessionService.ts` : `ensurePosPoste`,
  `getPostesVenteDisponibles`, `isPosteComptoir`, `DEVICE_POSTE_KEY`
  supprimés — la convention « Comptoir » n'a plus de consommateur web ;
  seuls les postes « Mobile… » restent utilisés (par l'app).
- `src/components/settings/PosteVenteSettingsSection.tsx` : placeholder
  « Comptoir 1 » → « Mobile 1 ».
- `public/locales/{fr,en}/` : clés `ventes.caisse_tablette` /
  `ventes.vente_tablette` (sidebar.json) et section `tablet`
  (sales.json) retirées.

### Backend — inchangé

Aucun endpoint supprimé : `postes-ventes/*` (`mes_actives/`,
`disponibles/`, `activer/`, …) et `factures/finaliser/` centralisé sont
partagés avec mobile-facturation et la caisse centralisée.

### Vérifications

- `npm run build` : OK (4803 modules, 0 erreur).
- `npm run lint` : aucune erreur nouvelle (35 erreurs préexistantes
  hors périmètre).

## 2026-10-04 — 📛 Postes de vente : convention de nommage Mobile/Comptoir

Chaque canal ne voit désormais que ses postes, par préfixe de nom
(insensible à la casse et aux espaces) :
- **Mobile-facturation** : postes « Mobile… » uniquement —
  `isPosteMobile` filtre la réutilisation, le poste épinglé et la liste
  du sélecteur ; les alertes « aucun poste » précisent la convention.
- **Vente web** (`ensurePosPoste`) : postes « Comptoir… » uniquement —
  `useCaisseSession` délègue toute la résolution à `ensurePosPoste`
  (réutilisation + épinglage + activation).

Un poste épinglé à un appareil qui ne respecte plus la convention est
simplement ignoré → re-choix dans le bon pool. Pas de migration : la
séparation repose sur les noms existants des définitions.

## 2026-10-04 — 🏷️ Postes de vente : épinglage par appareil + gardes anti-mélange

### Pourquoi

Le pool de définitions de postes était partagé et aveugle : mobile et
tablette web activaient chacun le 1er poste libre (`disponibles[0]`) →
un poste web pouvait prendre le poste mobile et inversement. Pire, le
fallback `actifs[0]`/`myActive[0]` pouvait réutiliser un poste de
**caisse centrale** (`mode_pos=false`) du même compte → ventes vendeur
mélangées avec les encaissements dans les stats/journal par poste.

### Changements backend (`backend/api/`)

- `caisse_poste.py` : `disponibles/` inclut désormais les postes fermés
  du user courant (`Q(vendeur__isnull) | Q(vendeur=request.user)`) —
  nécessaire pour qu'un appareil épinglé retrouve son poste après
  fermeture. `activer/` refuse un poste rattaché à une caisse physique
  (réservé à `ouvrir/`).
- `sale_finalizer.py` : en mode centralisé, un `poste_vente_id` rattaché
  à une caisse n'appartenant pas au vendeur est refusé ; les postes POS
  purs restent partageables entre vendeurs (comptoir partagé, test
  existant préservé).

### Changements mobile (`mobile-facturation/`)

- `useSettingsStore` : `posteVenteId` persisté (`pos.posteVenteId`,
  par appareil — pas par vendeur).
- `api.ts` : `ensurePosteVente` ne réutilise que les postes `mode_pos`,
  réactive le poste épinglé directement via `activer/`, sinon lève
  `PosteChoiceRequired` avec la liste des disponibles.
- `PostePickerModal` (nouveau) : sélecteur affiché au 1er démarrage ou
  quand le poste épinglé est pris — choix mémorisé sur l'appareil.
- `FacturationScreen` : résolution auto au montage + badge existant.
- `LoginScreen` : `PosteChoiceRequired` toléré en silence (le sélecteur
  s'ouvre sur l'écran de facturation).

### Changements web (`frontend/frontend/`)

- `cashSessionService.ensurePosPoste()` (nouveau) : poste POS épinglé
  par appareil (`pos_device_poste_vente_id` en localStorage) — même
  logique que le mobile.
- `useCaisseSession` : la branche `autoActivatePoste` (VenteTablette)
  ne retient que les postes `mode_pos` et passe par `ensurePosPoste` ;
  `setSelectedPosteCaisseId` ne s'applique que si le poste a une caisse.
- `VenteTablette.retryPosteVente` : même logique via `ensurePosPoste`.

### Vérifications

- `npx tsc --noEmit` propre (mobile + web).
- Backend : `test_sale_finalizer` + `test_sensitive_permissions` 43/43
  (4 nouveaux tests : activation poste-caisse refusée, disponibles,
  finaliser centralisé sur caisse d'autrui / propre).
- À tester : 2 appareils gardent chacun leur poste ; mobile ne prend
  jamais le poste de la caisse centrale ; fermeture → réactivation du
  même poste.

## 2026-10-04 — 📱 Mobile-facturation : safe area edge-to-edge

### Pourquoi

`edgeToEdgeEnabled: true` (app.json Android) sans aucune gestion des
insets : l'en-tête de l'app dessinait sous la barre de statut de la
tablette, et le footer sous la barre de navigation gestuelle.

### Changements (`mobile-facturation/`)

- `index.ts` : racine wrappée dans `SafeAreaProvider` (pattern repris
  de `pda-inventaire/index.ts`).
- `App.tsx` : `<StatusBar style="dark" />` (thème clair).
- `useSafeAreaInsets` appliqué : en-têtes `paddingTop` (Facturation,
  Historique, ScanBarcodeModal), conteneurs `paddingBottom`
  (cap 24) + `paddingLeft/Right` (découpes latérales en landscape),
  overlays des modals centrées (`Math.max(insets, 24)` : Sudo, Lot,
  LineEdit, PendingSales), écran Login.

### Vérifications

- `npx tsc --noEmit` propre. À vérifier sur appareil : en-tête nette
  sous la barre de statut, boutons du footer hors barre de nav.

## 2026-10-04 — 🔐 Mobile-facturation : forçage stock supervisé + client divers

### Pourquoi

Deux écarts de parité relevés à la revue des droits : le mobile ne
demandait jamais de validation pour vendre au-delà du stock (403 brut,
aucun moyen de faire valider par un superviseur), et une vente sans
client partait en « Client de passage » non rattachée au lieu du client
« Clients divers » auto-sélectionné sur le web.

### Changements (`mobile-facturation/`)

- `src/services/clientDivers.ts` (nouveau) : `ensureClientDivers` résout
  « CLIENTS DIVERS »/« CLIENT DIVERS » via `searchClients('divers')` une
  fois par session (cache `useAuthStore.clientDivers`, reset au logout)
  et le sélectionne si le panier n'a pas de client.
- `App.tsx` : après hydratation du brouillon (session restaurée ou
  login frais) → `ensureClientDivers()`.
- `FacturationScreen` : après chaque envoi réussi, `cart.clear()` puis
  re-sélection du client divers (comme `_resetSaleDataOnly` du web).
- Forçage de stock : `ensureStockSudo` avant l'envoi — une ligne dont la
  quantité dépasse le stock connu déclenche `SudoModal`
  `can_sell_negative_stock` ; les creds (`stockSudoCreds`, mémoire
  seule, reset à clear/hydrate) partent dans le bloc `sudo` du payload
  `finaliser`. Retry sur 403 `can_sell_negative_stock` si le stock
  local était périmé.
- Rappel : l'autorité reste `_compute_required_permissions` côté
  backend (`can_sell_negative_stock`, `can_do_remise`,
  `can_modify_price`, `can_validate_zero_amount`…) et chaque validation
  superviseur écrit un `AuditLog` SUDO_VAL.

### Vérifications

- `npx tsc --noEmit` propre. À tester sur appareil : vente qté > stock
  (modal + retry 403), vente sans client → facture rattachée « Clients
  divers ».

## 2026-10-04 — 🔁 Web : transpositions du mobile (retry idempotent + poste auto)

### Pourquoi

Deux patterns fiabilisés sur `mobile-facturation` manquaient au web :
un POST `finaliser` interrompu (WiFi coupé, timeout) renvoyait une erreur
alors que la facture avait pu être créée côté backend, et la vente
tablette se bloquait sur « Point de vente fermé » sans tenter
d'activation.

### Changements (`frontend/frontend/`)

- `src/services/api.ts` : l'intercepteur retry réseau (MAX 3, backoff
  1 s→3 s) n'exclut plus que les POST **sans** `Idempotency-Key` —
  `venteService.finaliser` (et tout POST idempotent) retombe donc en
  retry automatique, la même clé permettant au backend de dédoublonner.
- `src/hooks/caisse/useCaisseSession.ts` : option
  `{ autoActivatePoste: true }` — si aucun poste actif au chargement,
  active le 1er poste disponible (`disponibles/` → `activer/`), port
  du `ensurePosteVente` mobile. Désactivée par défaut : CaisseTablette /
  CaisseCentralisee inchangés.
- `src/components/VenteTablette.tsx` : `autoActivatePoste` activé ;
  écran « Point de vente fermé » gagne un bouton **Réessayer**
  (spinner) relançant `mes_actives` → `disponibles` → `activer`.
- Locales `sales` fr/en : nouvelle section `tablet` (title, items,
  no_session, open_session_first, retry, no_poste_available,
  poste_retry_failed) — jusque-là portées par les `defaultValue`.

### Vérifications

- `npx tsc --noEmit` propre, JSON locales valides.

## 2026-10-04 — 🏷️ Mobile-facturation : badge lot = aperçu FEFO

### Pourquoi

Le badge lot du panier affichait juste « AUTO » quand aucun lot n'était
choisi manuellement — le vendeur ne voyait pas quel lot partirait.

### Changements (`mobile-facturation/`)

- `src/utils/fefo.ts` (nouveau) : `getFEFOPreview` porté du web —
  répartition de la quantité sur les lots triés par expiration
  croissante (indicatif ; l'allocation réelle reste faite par le backend
  à la finalisation).
- `CartItemRow` : badge lot = lot choisi (`LOT-X · 12/26`) ou aperçu
  FEFO (`AUTO · LOT-A · 12/26`, `AUTO · LOT-A +2` si plusieurs lots),
  comme la facturation web. `product.stock_lots` est déjà renvoyé par le
  `ProduitSerializer` (5 premiers lots non vides) — aucun appel en plus.
- `CartLine.lotExp` + `setLot` : l'expiration du lot choisi est
  mémorisée pour l'affichage (scan datamatrix inclus).

### Vérifications

- `npx tsc --noEmit` propre.

## 2026-10-04 — ⏸️ Mobile-facturation : mise en attente des ventes

### Pourquoi

Parité avec la vente web : le vendeur doit pouvoir suspendre un panier
(client qui cherche sa monnaie, interruption) et le reprendre plus tard.
Comme le web (`usePendingSales` / `ventesEnAttente` en localStorage),
c'est **100 % local** — aucun appel backend.

### Changements (`mobile-facturation/`)

- `src/stores/usePendingStore.ts` (nouveau) : ventes en attente dans
  kv-store `pending.<username>` (par vendeur, cap 50) — chargées au boot
  en même temps que le brouillon (`App.tsx`).
- `src/components/PendingSalesModal.tsx` (nouveau) : liste des ventes
  (client, heure, nb articles/lignes, aperçu produits, total net) avec
  actions **Reprendre** / **Fusionner** (si panier non vide) /
  **Supprimer**.
- `FacturationScreen` : bouton pause dans le footer (met le panier en
  attente et le vide), icône horloge + badge compteur en en-tête.
- `useCartStore` : action `addLine` (fusion d'une ligne existante).
- Reprendre = `cart.hydrate()` (remplace le panier après confirmation si
  non vide) ; fusionner = quantités cumulées par produit, client/remise
  du panier actuel conservés. Creds Sudo jamais persistés → une vente
  restaurée avec remise/prix modifié repasse par la revalidation à
  l'envoi (`ensureSudoCreds`).

### Vérifications

- `npx tsc --noEmit` propre. Reste à tester sur appareil : mise en
  attente → kill app → reprise, fusion avec panier non vide.

## 2026-10-04 — 🎨 Mobile-facturation : historique local + thème clair + finition (P3)

### Pourquoi

P3 du suivi `mobile-facturation/SUIVI.md` : historique des envois,
alignement visuel sur l'app web / pda-inventaire, code mort, et
robustesse d'envoi.

### Changements (`mobile-facturation/`)

- **Historique local** : `src/services/historique.ts` (nouveau) —
  kv-store `historique.<username>` (par vendeur, cap 200 entrées).
  Chaque envoi réussi enregistre n° facture, heure, nb articles, total,
  client. `HistoriqueScreen` réécrit : liste + pull-to-refresh, entrée
  par l'icône horloge en en-tête de `FacturationScreen`.
- **Thème clair/emerald** : `src/config/theme.ts` (nouveau, palette
  identique à `pda-inventaire`) ; tous les écrans/composants re-stylés
  (fini le dark indigo) ; `app.json` → `userInterfaceStyle: light`,
  splash + icône adaptative fond clair.
- **Ménage** : `src/services/websocket.ts` supprimé (code mort depuis le
  passage en REST) + types `CashierPayload`/`CashierArticle` ; deps
  inutilisées retirées (`@react-native-community/netinfo`,
  `expo-device`, `uuid`, `@types/uuid`).
- **Retry d'envoi** : `sendSaleToCaisse` réessaie **une fois** avec la
  même `Idempotency-Key` sur timeout/erreur réseau (pas de réponse
  HTTP) — dédoublonnage côté backend, pas une file offline.

### Vérifications

- `npx tsc --noEmit` propre. Reste à tester sur appareil : historique
  après envois, lisibilité du thème clair, retry sur coupure réseau.

## 2026-10-04 — 🐛 Backend : ventes POS rattachées à la caisse ouverte

### Pourquoi

Les ventes envoyées depuis un poste **POS** (mobile-facturation, ou poste POS
web) étaient créées avec `poste_caisse = poste_vente.caisse` = **NULL** (un
poste POS n'a pas de caisse). Conséquences :

- la notif WS `caisse_centralisee` (`poste_caisse_id: null`) ne passait pas
  le filtre de la caisse sélectionnée → la vente n'apparaissait pas en
  temps réel (uniquement au polling 30 s, ou jamais si une caisse précise
  était sélectionnée) ;
- l'encaissement de ces factures était **exclu des totaux par caisse et de
  la clôture** (`poste_caisse` n'est jamais réécrit à l'encaissement).

### Changement

- `api/services/sale_finalizer.py` : en mode `centralized`,
  `poste_caisse_id = caisse_ouverte.caisse_id` (le poste actif rattaché à
  une caisse — déjà récupéré pour le contrôle « aucun point de caisse
  ouvert »). Mode non centralisé inchangé. Multi-caisse : la vente est
  routée vers la **première** caisse ouverte trouvée.
- `api/tests/test_sale_finalizer.py` : 2 tests — vente centralisée POS →
  `poste_caisse` = caisse ouverte ; vente directe → `poste_caisse` du poste
  vendeur inchangé.

### Vérifications

- `test_sale_finalizer` : 21/21 OK ; `test_facturation` +
  `test_sales_robustness` : 32/32 OK.
- ⚠️ Données historiques : les anciennes factures `poste_caisse=NULL`
  restent exclues des totaux par caisse (à corriger en prod si besoin via
  requête de rattachement sur la caisse qui a encaissé).

## 2026-10-04 — 💾 Mobile-facturation : session persistée + brouillon panier (P2)

### Pourquoi

- Kill de l'app = perte de la session (re-login complet, poste à réactiver)
  et du panier en cours — inacceptable sur un terminal de vente en rayon.

### Changements (`mobile-facturation/`)

- `src/utils/secureStore.ts` (nouveau) : shim `expo-secure-store` +
  fallback `localStorage` sur web (identique à `pda-inventaire`).
- `stores/useAuthStore.ts` : `setAuth` persiste `session.token` /
  `session.username` / `session.serverUrl` ; `restoreSession()` au boot ;
  `logout` purge les 3 clés.
- `services/api.ts` : intercepteur réponse — **401 → `logout()`** immédiat
  (token révoqué par un autre login, session unique côté backend).
- `App.tsx` : réécrit — `isAuthenticated` du store (plus de `useState`),
  spinner de restauration, boot = `settings.load()` → `restoreSession()` →
  `hydrateDraft` → `getMe()` (plafond remise + `ensurePosteVente`
  silencieux ; réseau KO → session conservée + alerte).
- `stores/useCartStore.ts` : brouillon `draft.cart.<username>` dans
  `expo-sqlite/kv-store`, sauvegarde débouncée (400 ms) à chaque mutation,
  `hydrate()` qui recalcule `total_ttc`. **Creds Sudo jamais persistés.**
- `screens/FacturationScreen.tsx` : `ensureSudoCreds()` avant l'envoi —
  si le brouillon restauré contient remise ou prix modifié sans creds
  (perdus au kill), validation superviseur redemandée.

### Vérifications

- `npx tsc --noEmit` propre. Reste à tester sur appareil : kill + restore,
  token révoqué → login, brouillon avec remise → Sudo à l'envoi.

## 2026-10-04 — 🔁 Mobile-facturation : scan — anti-doublon « sortie de champ »

### Pourquoi

Un code-barre maintenu dans le champ était ré-ajouté toutes les 1,5 s, et
deux codes visibles ensemble s'ajoutaient en ping-pong (A, B, A, B…).

### Changement

- `components/ScanBarcodeModal.tsx` : `lastSeenRef` = `Map<code, instant>`
  — chaque détection rafraîchit l'horodatage **du code** ; un code visé en
  continu n'est jamais ré-ajouté, il faut le retirer >1,5 s puis le
  re-scanner pour +1. Purge des entrées >5 s. Comportement identique en
  modes confirmation et automatique.

### Vérifications

- `npx tsc --noEmit` propre.

## 2026-10-04 — 🔑 Mobile-facturation : login par mot de passe seul

### Pourquoi

Demande client : connexion avec adresse serveur + mot de passe uniquement.
Le backend le supportait déjà (`CustomAuthToken` : sans `username`, il
identifie l'utilisateur actif dont le mot de passe correspond — unicité des
mots de passe garantie par `UserSerializer.validate_password`, throttle
5/min/IP). **Aucun changement backend.**

### Changements (`mobile-facturation/src/`)

- `services/api.ts` : `login(serverUrl, password)` → body
  `{ password, workstation: 'Mobile facturation' }`, retourne
  `{ token, username }`.
- `screens/LoginScreen.tsx` : champ nom d'utilisateur supprimé ; `username`
  pris dans la réponse serveur ; erreurs explicites (400 « Mot de passe
  incorrect », 429 « Trop de tentatives… », sinon « Serveur injoignable… »).

### Vérifications

- `npx tsc --noEmit` propre.

## 2026-10-04 — 🏪 Mobile-facturation : point de vente assigné automatiquement

### Pourquoi

`finaliser` refusait l'envoi (« Vous n'avez aucun point de vente actif ») :
le mobile envoyait `poste_vente_id: null` et le vendeur n'avait pas de
`PosteVente` actif. Choix : reprendre le flux web côté mobile, **sans
changement backend** (traçabilité identique, poste visible en caisse).

### Changements (`mobile-facturation/src/`)

- `services/api.ts` : `getMesPostesActifs`, `getPostesDisponibles`,
  `activerPosteVente`, et `ensurePosteVente()` — réutilise un poste déjà actif
  du vendeur (préfère `mode_pos`), sinon active la 1re définition
  disponible ; `NO_POSTE_DISPONIBLE` si aucune ; course inter-terminaux
  (400 « déjà actif ») → relecture. `sendSaleToCaisse(cart, posteVenteId)`.
- `stores/useAuthStore.ts` : `posteVente` (reset au logout).
- `screens/LoginScreen.tsx` : `ensurePosteVente()` après login ; alertes
  explicites (« Demandez à l'administrateur d'en créer un dans Paramètres →
  Points de vente ») mais le login n'est jamais bloqué.
- `screens/FacturationScreen.tsx` : badge « point de vente » dans l'en-tête
  (vert/gris, tap = réessayer avec spinner) ; à l'envoi, tentative
  silencieuse si aucun poste ; si 400 « point de vente » (poste fermé depuis
  le web) → réouverture + **un seul** renvoi.
- `types/index.ts` : `PosteVente`.

### Vérifications

- `npx tsc --noEmit` propre. Contrat vérifié dans `caisse_poste.py`
  (`mes_actives`, `disponibles`, `activer`) et `sale_finalizer.py`.

## 2026-10-04 — 📷 Mobile-facturation : scan en mode confirmation / automatique

### Pourquoi

Retour terrain : le scan ajoutait bien au panier mais le vendeur ne le voyait
pas (modal plein écran, feedback 1,8 s). Décision : deux modes, réglage
mémorisé sur l'appareil, **défaut = confirmation**.

### Changements (`mobile-facturation/`)

- **Nouveau** `src/stores/useSettingsStore.ts` : `autoAddScan` persisté via
  `expo-sqlite/kv-store` (déjà installé, pas de nouvelle dépendance), chargé
  au boot dans `App.tsx`.
- `src/components/ScanBarcodeModal.tsx` : interrupteur « Ajout automatique »
  dans l'en-tête. **Confirmation** : la caméra se fige, carte produit (nom,
  prix, stock, lot + péremption si datamatrix), quantité 1–99, « Annuler » /
  « Ajouter au panier ». **Automatique** : comportement précédent + footer
  live (dernier ajout, nb articles, total, « Terminer »).
- `FacturationScreen.tsx` : `handleBarcode` scindé en `resolveBarcode`
  (résolution pure) + `addScanResult` (ajout, lot, prix de lot sans Sudo).
  Douchette clavier : toujours ajout direct ×1.
- `src/utils/format.ts` : `expiryInfo` extrait de `LotModal` (partagé).
- `src/types/index.ts` : `ScanResult`.

### Vérifications

- `npx tsc --noEmit` propre.

## 2026-10-04 — 🧾 Mobile-facturation : parité vente tablette (P1)

### Pourquoi

P1 du suivi `mobile-facturation/SUIVI.md` : le mobile ne savait ni remiser,
ni modifier un prix, ni désigner un ayant droit, ni créer un client — et toute
remise saisie aurait été rejetée par le backend (`sudo` toujours `null`).
Contrat strictement aligné sur `VenteTablette.tsx` / `useSecureCartOperations`
/ `useSaleCompletion` côté web et `finaliser` / `validate_sudo_mode` /
`verify_password` côté backend. **Aucun changement backend ni web.**

### Changements (`mobile-facturation/src/`)

- **Nouveau** `hooks/useSudo.ts` + `components/SudoModal.tsx` : port du flux
  web — mot de passe d'un compte ayant la permission →
  `POST /users/verify_password/ {password, permission}` → creds
  `{validatorId, password}` conservés dans le panier. `requestId` pour
  enchaîner deux validations (prix puis remise) sans fermer la seconde.
- **Nouveau** `components/LineEditModal.tsx` : prix unitaire + remise % par
  ligne (prix tappable dans `CartItemRow`, icône crayon). Sudo
  `can_modify_price` si prix ≠ actuel, `can_do_remise` si remise > 0.
- `stores/useCartStore.ts` : `remiseGlobale`/`remiseMode` (%/F),
  `remiseSudoCreds`/`prixSudoCreds`, `sousTotal()`, `remiseGlobaleMontant()`
  (arrondi au F), `totalTTC()` net ; `setClient` réinitialise l'ayant droit ;
  `clear()` remet tout à zéro.
- `screens/FacturationScreen.tsx` : remise globale dans le footer (commit au
  blur, plafond `max_discount_rate` avec alerte « Remise plafonnée »), badge
  « Validé par superviseur », bouton « Client de passage » + désélection,
  modal client avec « + Nouveau client » (nom ≥ 2, téléphone validé comme le
  web) → `POST /clients/` ; bloc **Ayant droit** pour client `PROFESSIONNEL`
  (chips existants + « + Nouveau », matching matricule anti-doublon, création
  `POST /ayants-droit/` avant l'envoi, blocage si absent).
- `services/api.ts` : `verifySudoPassword`, `getMe`, `createClient`,
  `createAyantDroit` ; payload `finaliser` : `remise` (montant F),
  `totals.totalTtc` net, `remise_validated_by_id/password`,
  `prix_validated_by_id/password` (top-level).
- `stores/useAuthStore.ts` + `LoginScreen.tsx` : `maxDiscountRate` chargé via
  `GET /users/me/` après login (superuser → 100).
- `types/index.ts` : `Client.client_type`, `SudoCreds`, `CurrentUser`.

### Vérifications

- `npx tsc --noEmit` propre. Revue : enchaînement Sudo prix→remise,
  resynchronisation du champ remise après annulation, cohérence
  `remise`/`totalTtc` au F près.

## 2026-10-04 — 📉 AGENTS.md condensé (22 Ko → 5 Ko) + docs/agent/

### Pourquoi

`AGENTS.md` (502 lignes, ~22 Ko) est injecté à chaque message de l'agent — coût
en tokens à chaque requête. L'essentiel tient en 96 lignes ; le reste est de la
procédure consultée rarement.

### Changements

- `AGENTS.md` : réécrit — mémoire/CHANGELOG, règle d'avertissement, stack
  (apps mobiles ajoutées), conventions, commandes clés, tableau conteneurs
  dev/prod, règles rouges, index des références.
- **Nouveau** `docs/agent/` (contenu déplacé verbatim) : `deploiement.md`,
  `migrations-prod.md`, `securite-licence.md` (mots de passe, Cython, keyday),
  `import-produits.md`, `operations.md` (backup/restore, erreurs fréquentes),
  `parallelisation.md`. À lire à la demande.

## 2026-10-04 — 📷 Mobile-facturation : scan code-barres + fix contrat API

### Pourquoi

P0 du suivi : le scan était le plus gros gap de création rapide. En creusant,
les types mobile (`designation`, `code_barre`, `prix_vente`, `nom`/`prenom`/
`telephone`) ne correspondaient **pas du tout** au contrat API réel
(`name`, `cip1-4`, `selling_price`, `tva` ; `name`/`phone` pour Client) :
recherche produit affichait des lignes vides/NaN, et `getProductByBarcode`
appelait `?code_barre=` (param inexistant → ignoré → renvoyait le 1er
produit de la liste).

### Changements

- **Nouveau** `src/components/ScanBarcodeModal.tsx` : caméra expo-camera en
  scan continu, permission gérée, anti-doublon 1,5 s (re-scanner = +1 unité),
  vibration + feedback inline, cadre de visée.
- **Nouveau** `src/utils/gs1Parser.ts` : porté tel quel du frontend web —
  parse les datamatrix GS1 (AI 01 GTIN → CIP13, 17 exp, 10 lot, 21 série).
- `src/services/api.ts` : `getProductByBarcode` → `GET /produits/by-cip/<c>/`
  (endpoint réel, 404→null) ; nouvelles `getProductById` et
  `getLotByDatamatrix` (`GET /stock-lots/by-datamatrix/`, même flux que le
  scan datamatrix de la facturation web) ; `limit` → `page_size`.
- `src/types/index.ts` : types réalignés sur les serializers réels
  (`Product.name/cip1-4/selling_price/tva`, `Client.name/phone`,
  `AyantDroit.nom/matricule/societe`).
- `src/screens/FacturationScreen.tsx` : bouton scan dans la barre de
  recherche (natif uniquement) ; `onSubmitEditing` → même traitement que la
  caméra (couvre les douchettes clavier qui envoient Enter) ; scan
  datamatrix → produit + **lot exact** + prix du lot.
- `ProductRow`, `CartItemRow`, `LotModal`, `useCartStore` : champs renommés.

### Vérifications

- `tsc --noEmit` propre. Contrat vérifié contre `ProduitSerializer`,
  `ProduitListSerializer`, `ClientSerializer`, `by_cip` et `by_datamatrix`
  côté backend.

## 2026-10-04 — 📋 Mobile-facturation : périmètre acté + fichier de suivi

### Pourquoi

Tri d'une checklist générique « app de facturation » (venue d'un autre modèle)
adaptée au contexte réel de `mobile-facturation/`. Périmètre acté avec le
client : **pas de mode hors ligne, pas d'encaissement mobile** — tout part en
caisse centralisée.

### Changements

- `mobile-facturation/SUIVI.md` : fichier de suivi des chantiers créé
  (déjà en place, à faire priorisé P0→P3, hors périmètre, tableau d'avancement).
- Prochaines priorités identifiées : scan code-barres (deps déjà présentes,
  UI absente), parité vente tablette (ayant droit, remise/prix + Sudo,
  création client), session persistée + brouillon panier, historique SQLite
  + thème emerald + code mort WebSocket.

## 2026-10-03 — 🧾 Mobile-facturation : envoi réel vers la caisse centrale + SDK 57

### Pourquoi

L'app `mobile-facturation/` (POS mobile, distincte du PDA inventaire) n'avait
aucun backend derrière son bouton « Envoyer à la caisse » : elle expédiait le
panier via WebSocket `ws/pda/` (protocole `cashier_item_new`) — un consumer qui
n'existe pas dans le backend. L'envoi ne pouvait jamais fonctionner.

### Changements

- `src/services/api.ts` : nouvelle fonction `sendSaleToCaisse()` — POST
  `/factures/finaliser/` avec le même contrat que la vente tablette web :
  `centralized_cash_register: true`, `paiements: []`, `montant_verse`/`montant_rendu`
  `= '0'`, remise ligne convertie % → montant par unité (`discount`), `lot_id`,
  en-tête `Idempotency-Key` + champ `idempotency_key`. Le poste de vente actif
  du vendeur est résolu côté backend.
- `src/services/api.ts` : login corrigé `/api-token-auth/` → `/api/auth/token/`
  (seul path proxyfié par nginx).
- `src/screens/LoginScreen.tsx` + `src/stores/useAuthStore.ts` : suppression
  du forçage du port `:8000` sur l'URL serveur — Django n'est pas exposé
  directement sur l'hôte, seul nginx (:80) l'est. L'URL saisie est utilisée
  telle quelle (schéma `http://` ajouté si absent).
- `src/screens/FacturationScreen.tsx` : `handleSendToCashier` utilise l'API REST ;
  le badge WebSocket (canal inexistant) est retiré. Les erreurs backend
  (`detail` : point de vente non ouvert, permissions, stock) sont affichées dans
  l'alerte.
- SDK aligné sur Expo 57 : expo `^57`, RN `0.86.3`, React `19.2.3`, modules
  expo (`camera`, `sqlite`, `secure-store`, `device`, `status-bar`, `netinfo`)
  en versions `~57`.
- `App.tsx` : écran `Historique` rendu via fonction (prop `onBack` requise).

### Vérifications

- `tsc --noEmit` propre ; bundle Android OK (HTTP 200) sur Metro `:8083`.

## 2026-10-03 — 📱 PDA Inventaire : thème clair/emerald + compatibilité web

### Pourquoi

L'app PDA (`pda-inventaire/`, Expo/React Native) utilisait un thème sombre
bleu nuit (`#0f0f1a`, accent indigo) totalement déconnecté de l'app web
(slate clair + emerald). Et en preview web, le login échouait silencieusement
(`expo-secure-store` et `Alert.alert` n'existent pas sur web).

### Changements

- `pda-inventaire/src/config/theme.ts` : nouvelle palette centralisée
  (fond slate-50, cartes blanches, primary emerald `#059669`, accents
  sémantiques adoucis).
- Restyle : `HomeScreen` (fond bleu nuit → clair/emerald), `EditLineModal`
  (bordure ambre vif → emerald), `SyncBanner` (bloc orange → outline ambre),
  `Header` (badge offline), `RecentScans` (bouton suppression discret).
- `src/utils/secureStore.ts` : shim cross-platform — `localStorage` sur web
  (preview/dev), SecureStore natif sur device.
- `src/utils/alert.ts` : `showAlert()` — `window.alert`/`confirm` sur web,
  `Alert.alert` natif ailleurs.
- `src/services/api.ts`, `src/services/auth.ts`, `src/screens/LoginScreen.tsx`,
  `src/screens/HomeScreen.tsx`, `src/components/scanner/useScannerController.ts`
  branchés sur les shims (tous les `Alert.alert` migrés vers `showAlert`).

### Vérifications

- `tsc --noEmit` propre ; login fonctionnel en preview web
  (`expo start --web`).

## 2026-10-03 — ⬆️ PDA Inventaire : upgrade Expo SDK 54 → 57

### Pourquoi

L'app Expo Go installée sur les appareils est SDK 57 — le projet en SDK 54
refusait de charger (« incompatible »).

### Changements

- `pda-inventaire/package.json` : `expo ^57.0.0`, `react-native 0.86.3`,
  `react 19.2.3`, `typescript ~6.0.3`, tous les modules Expo alignés
  (`expo-camera ~57`, `expo-file-system ~57`, `expo-secure-store ~57`,
  `expo-sharing ~57`, `expo-status-bar ~57`, `safe-area-context ~5.7`,
  `screens ~4.26`, `netinfo 12`).
- `src/services/productCache.ts` : `expo-file-system` indisponible sur web →
  fallback `localStorage` pour la preview (natif inchangé).
- **`expo-av` supprimé → `expo-audio ~57.0.5`** : `ExponentAV` n'existe plus
  dans Expo Go SDK 57 (écran rouge « Cannot find native module »).
  `useScannerController.playSound` migré vers `createAudioPlayer()`.

### Vérifications

- `tsc --noEmit` propre (TS 6), bundle web OK sous SDK 57, app chargée et
  testée dans Expo Go SDK 57 sur le PDA réel.

### À faire plus tard

- `expo-sharing` / sons : comportement dégradé sur web (export CSV, beeps)
  — try/catch en place, erreurs visibles via `showAlert`.

## 2026-10-03 — 💰 Vente tablette : prix modifiable + remise globale avec validation Sudo

### Pourquoi

Le vendeur mobile doit pouvoir ajuster un prix de ligne ou appliquer une remise
globale sur tablette, mais sans contourner le contrôle de permissions : les
actions sensibles passent par la validation d'un superviseur (Sudo), comme sur le web.

### Changements

- `frontend/frontend/src/components/VenteTablette.tsx` :
  - **Prix de ligne modifiable** : tap sur le prix d'une ligne → champ numérique
    inline (Enter/blur pour valider, Échap pour annuler).
  - **Remise globale** : champ dans le footer avec bascule % / F, montant de
    remise affiché en temps réel.
  - **Sudo** : réutilise `useSudo` + `useSecureCartOperations` +
    `SudoValidationModal` (le même chemin que la facturation web). Le mot de passe
    d'un compte autorisé (`can_modify_price` / `can_do_remise`) est exigé à la
    saisie ; les credentials sont envoyés à `finaliser` via
    `remise_validated_by_id`/`prix_validated_by_id` (audit préservé).
  - Plafond de remise `max_discount_rate` du profil respecté (même logique web).
  - **Fix latent** : `gooeyToast` était utilisé sans import → crash au premier
    toast ; import ajouté.
  - Réinitialisation de la remise et des credentials sudo après chaque vente.

### Sécurité préservée

- Aucun bypass : les edits sont bloqués côté backend sans permission ni sudo
  valide (`sales_actions.py` vérifie `can_modify_price`/`can_do_remise`).
- La tablette reste sans encaissement — envoi en caisse centrale uniquement.

### Vérifications

- Build frontend OK (4805 modules), `tsc --noEmit` propre, déployé nginx.

## 2026-10-03 — 🔐 Vente centralisée sans sudo : `can_cash_out` non requis

### Pourquoi

Sur la tablette/POS mobile, un vendeur sans permission `can_cash_out` ne pouvait pas
envoyer une vente en caisse (`finaliser` exigeait le sudo). Or envoyer une facture
**impayée** à la caisse centrale n'est pas un encaissement — le compte connecté
suffit comme validateur (`validated_by = user`).

### Changements

- `backend/api/views/ventes/facture_mixins/sales_actions.py` :
  `_compute_required_permissions` n'exige `can_cash_out` que si
  `centralized=False` (encaissement direct). Bonus : corrige un trou — un encaissement
  direct sans `poste_vente_id` dans le payload contournait la permission.
- `backend/api/tests/test_facturation.py` : nouvelle classe
  `FinaliserCentralizedPermissionTests` — vendeur sans `can_cash_out` envoie en
  caisse (201, `validated_by = user`, aucun paiement enregistré) / encaissement
  direct refusé (403).
- `frontend/frontend/src/hooks/useSaleCompletion.ts` : en mode centralisé,
  `montant_verse`/`montant_rendu` envoyés à 0 — sinon la facture impayée
  arrivait en caisse avec `montant_verse = total` (trompeur pour la caissière).

### Sécurité préservée

- `can_cash_out` reste requis dans `CaisseViewSet` (encaissement réel).
- `can_do_remise`, `can_modify_price`, `can_sell_negative_stock`, `can_do_returns`,
  `can_validate_zero_amount` inchangés.

### Vérifications

- 44 tests facturation/robustesse/caisse verts, `check` 0 issue.

## 2026-10-03 — 📱 Vente tablette : route `/app/vente-tablette` POS mobile

### Pourquoi

L'utilisateur se déplace entre les clients pour accélérer la facturation. La caisse
tablette ne fait qu'encaisser des factures existantes — il fallait un écran de création
de vente optimisé tablette, sans paiement (envoi à la caisse centrale).

### Changements

- `frontend/frontend/src/components/VenteTablette.tsx` : nouvel écran de vente mobile :
  - recherche produit tactile (nom / CIP / code-barres via `useProductSearch`),
  - panier avec +/- quantité, suppression, total par ligne (`useCart`),
  - FEFO automatique (prix de lot si configuré, sinon allocation backend),
  - sélection client rapide (passage par défaut, recherche nom/téléphone,
    ayant droit pour clients PRO via `useFacturationClients`),
  - bouton "Envoyer en caisse" → `useSaleCompletion.completeSale` avec
    `centralizedCashRegister: true` + `poste_vente_id` du poste actif
    → facture `VAL` visible instantanément dans la caisse centralisée.
- `frontend/frontend/src/routes.tsx` : lazy import + route protégée
  `/app/vente-tablette` (permissions `ventes` + `facturation`).
- `frontend/frontend/src/components/Sidebar.tsx` : entrée "Vente tablette"
  dans le sous-menu Ventes + prefetch.
- `frontend/frontend/public/locales/fr/sidebar.json` et `en/sidebar.json` :
  clé `ventes.vente_tablette`.

### Vérifications

- `npm run build` : OK (4805 modules, 0 erreur).
- Frontend déployé (docker cp → nginx).

## 2026-10-02 — 📱 Caisse tablette : route `/app/caisse-tablette` POS tactile

### Pourquoi

Besoin d'un écran de caisse optimisé pour tablette / POS mobile : gros boutons,
affichage plein écran, connexion directe à la caisse centrale sans logique locale.

### Changements

- `frontend/frontend/src/components/CaisseTablette.tsx` : nouvel écran POS
  tablette avec :
  - grille de cartes tactiles pour les factures en attente (BROU/VAL/PROF),
  - affichage client + total TTC en grand,
  - filtrage par poste de caisse actif,
  - mise à jour temps réel via WebSocket `caisse_centralisee`,
  - modale de paiement réutilisant `PaymentModal` + `useCaissePayment`,
  - message bloquant si aucune session caisse active.
- `frontend/frontend/src/routes.tsx` : lazy import + route protégée
  `/app/caisse-tablette` (permissions `ventes` + `caisse`).
- `frontend/frontend/src/components/Sidebar.tsx` : entrée "Caisse tablette"
  dans le sous-menu Ventes + prefetch.
- `frontend/frontend/public/locales/fr/sidebar.json` et `en/sidebar.json` :
  clé `ventes.caisse_tablette`.

### Vérifications

- `npm run build` : OK (4804 modules, 0 erreur).
- Frontend déployé (docker cp → nginx).

## 2026-10-02 — 📱 PDA inventaire : design épuré (clair + emerald)

### Pourquoi

L'écran d'accueil PDA était en thème sombre bleu nuit / accent indigo, tandis que
le reste de l'app était déjà passé en clair/slate/emerald. Le "fond bleu" et les
couleurs vives (ambre massif, rouge flashy, indigo) détonnaient et fatiguaient en
usage PDA prolongé.

### Changements

- `pda-inventaire/src/config/theme.ts` : nouvelle palette centralisée
  (fond slate-50, surfaces blanches, emerald primary, accents sémantiques
  adoucis).
- `pda-inventaire/src/screens/HomeScreen.tsx` : fond clair, cartes blanches,
  accents emerald, pastilles de statut discrètes.
- `pda-inventaire/src/components/scanner/Header.tsx` : badge offline en
  ambre-outline au lieu du bloc ambre plein.
- `pda-inventaire/src/components/scanner/SyncBanner.tsx` : bannière en
  outline ambre/blanc (plus de rectangle orange massif) ; état désactivé en
  gris clair.
- `pda-inventaire/src/components/scanner/EditLineModal.tsx` : bordure/titre
  emerald au lieu de l'ambre/orange vif.
- `pda-inventaire/src/components/scanner/RecentScans.tsx` : bouton × en gris
  neutre avec icône rouge discrète au lieu du carré rouge plein.

### Vérifications

- `npx tsc --noEmit` : OK (0 erreur) dans `pda-inventaire/`.

## 2026-10-02 — 👤 Masquage clients : corrigé + filtre Actifs/Masqués/Tous

### Pourquoi

- Le bouton "masquer" (œil) basculait bien `is_active` mais `toggle_active`
  n'invalidait **pas** le cache de liste (`SimpleListCacheMixin`, TTL 5 min) →
  le client masqué restait affiché : fonction jugée "cassée".
- `include_inactive=true` affichait actifs + inactifs mélangés — impossible
  de voir uniquement les masqués pour les réactiver.
- L'omnisearch ne filtrait pas `is_active` : un client masqué restait
  trouvable et sélectionnable via la recherche globale.

### Changements

- `backend/api/views/clients.py` :
  - `toggle_active` → `self._invalidate_cache()` après save (liste fraîche
    immédiate).
  - `filterset_fields` += `is_active` ; `get_queryset` n'applique plus le
    filtre actifs par défaut quand `?is_active=` est explicite →
    `?is_active=false` renvoie **uniquement** les masqués.
- `backend/api/views/omnisearch.py` : recherche clients limitée à
  `is_active=True` (un client masqué n'est plus sélectionnable nulle part —
  facturation filtrait déjà via `clients/`).
- `frontend/frontend/src/components/Clients.tsx` :
  - Filtre statut 3 états **Actifs / Masqués / Tous** (groupe segmenté sous
    le filtre type) remplaçant le bouton œil ambigu de la toolbar.
  - Bouton œil du panneau détail : libellés corrects "Masquer le client" /
    "Réactiver le client" (tooltip + aria-label).
- `locales/fr|en/clients.json` : `filters.status_active|status_masked|status_all`,
  `actions.mask_client|reactivate_client`.
- Retouche UX : filtres type + statut regroupés en **deux menus déroulants**
  (`shadcn/select`) sur une seule ligne — fini les deux rangées de boutons.
- Bug restauration F5 : quand le client sélectionné était hors page courante,
  l'ID (ex. "2016") était injecté dans le champ recherche → remplacé par un
  chargement direct `getById` (champ recherche jamais pollué).

### Vérifications

- `manage.py check` : 0 issue · tests `test_client_merge` + `test_client_financials` : 31/31 OK.
- Build frontend OK · backend redémarré · frontend déployé (docker cp → nginx).

## 2026-10-02 — 🎨 Omnisearch aligné sur le design system

### Pourquoi

La palette de recherche globale était stylée "à part" (accent bleu, chips
multicolores, typographie font-black uppercase très espacée, rayons mixtes,
placeholder "God Mode") — visuellement étrangère au reste de l'app dont la
primary est le vert pharmacie (#059669).

### Changements (`Omnisearch.tsx`, `OmnisearchResults.tsx`, `OmnisearchPreview.tsx`)

- Accent emerald partout : sélection (`aria-selected`), focus de l'input,
  spinner, badges prix, icônes, panneau aperçu (gradient `to-emerald-50/40`).
- Chips actions rapides sobres : emerald pour "Nouvelle vente" (action
  principale), slate pour le reste, rouge conservé pour "Périmés" (sémantique).
- Typographie : `font-black`/`tracking-[0.15em]`/`tracking-widest` →
  `font-semibold`/`font-bold`/`tracking-wider` — cohérent avec les autres
  fenêtres (`tracking-tight` des DialogTitle).
- Rayons unifiés : fenêtre `rounded-2xl`, tuiles `rounded-xl`, items
  `rounded-lg`, icônes preview `rounded-2xl` (fini le mix
  `rounded-none`/`xl`/`2xl`/`3xl`).
- Placeholder aperçu : "God Mode Omnisearch" → "Aperçu" / "Preview" (fr/en).
- Retouche UX : actions rapides en liste (chip + libellé + description inline,
  comme "Navigation rapide") au lieu de la grille de tuiles ; focus de l'input
  = bordure emerald + `ring-2` épousant le `rounded-xl` (fini le halo `ring-4`
  débordant en cadre rectangulaire).

## 2026-10-02 — 🔒 Rappel de vente : la facture disparaît vraiment de la caisse centrale

### Bug

Rappeler une vente en facturation ne la retirait pas de la file de la caisse
centralisée : la caissière pouvait encaisser une vente en cours de modification
(→ paiement `completee` sur facture ANNULEE = écart de caisse).

### Causes corrigées (3 couches)

- **Brouillons jamais annulés** (`useFacturationState.ts`) : le rappel sautait
  `annuler/` pour les `BROU` → ils restaient payables et orphelins. Toute
  facture rappelée est désormais annulée (statut `ANN`, audit log).
- **Pas de notification temps réel** : `SaleCanceller.cancel_invoice` broadcast
  `facture_update`/`'cancelled'` sur le groupe WS `caisse_centralisee` (via
  `on_commit`) → disparition instantanée au lieu du polling 30 s. L'action
  `modifier/` émet aussi `'updated'` (évite d'encaisser l'ancien montant).
- **Backend sans garde-fou** (`caisse.py`) : `CaisseViewSet.create` et
  `bulk_create` refusent (400) tout paiement sur facture `ANNULEE` ou
  `is_active=False` — les `PAYEE` restent acceptées (recouvrement).

### Tests

`test_cash_payment_edges.py` + `CancelledInvoicePaymentGuardTests` (4 tests :
annulée→400, inactive→400, bulk→400, en attente→201). 12/12 + 28/28 caisse.

## 2026-10-02 — 🧩 Pagination centralisée : un seul composant `PaginationControls`

### Pourquoi

Chaque écran avait sa propre pagination (25 variantes inline + le composant
`ui/Pagination` déprécié) — maintenance impossible et look hétérogène.

### Changements

- **Nouveau `components/ui/PaginationControls.tsx`** : cluster canonique
  `⏮ ◀ ▶ ⏭` avec API unique `{page, totalPages?, hasNext?, onPageChange,
  isLoading?, size}` ; `hasNext` pour les paginations sans total.
- **`utils/pagination.ts`** : `buildPageUrl` / `extractPageSize` / `pageCount`
  pour les paginations URL-DRF (Inventaires, ReportResults).
- **~30 fichiers migrés** : sites inline + 6 consommateurs de `ui/Pagination`
  (supprimé) — un seul composant de pagination dans toute l'app.
- `size="xs"` pour les tables denses ; textes "Page X sur Y" conservés ;
  la numérotation de FournisseursList est remplacée par le contrôle standard.

## 2026-10-02 — ⏮ Pagination : boutons première/dernière page partout

- `ui/Pagination` : nouvelles props `onFirst`/`onLast` + icônes
  `ChevronsLeft`/`ChevronsRight` (tooltip "Première page"/"Dernière page",
  i18n fr/en).
- **31 sites de pagination** couverts (composant partagé + inline) :
  historiques ventes/achats/clôtures, journal caisse/audit, factures caisse,
  avoirs, produits, commandes, cadencier, fournisseurs, ajustements, analyses
  stock, challenges, fidélité, interactions, Telegram, CatalogDCI, rapports.
- Boutons désactivés aux bornes ; mécanisme adapté par site (`setPage`,
  callback, URL DRF reconstruite, `count/page_size` pour CatalogDCI).

## 2026-10-02 — 🔍 Audit paramètres ignorés : ~15 bugs filtres frontend↔backend

### Pourquoi

django-filter **ignore silencieusement** les paramètres inconnus — le bug
`created_at__date__gte` de Périmés n'était pas isolé.

### Backend

- `avoirs-clients/exporter_excel/` : `filter_queryset()` jamais appelé →
  l'export ignorait tous les filtres ; `search` implémenté (SearchFilter).
- `produits/` : bug `include_inactive=false` évalué truthy → les produits
  supprimés apparaissaient dans la recherche ; `is_public`, `stock_gt`,
  `rotation_moyenne`, `tva_gt`, `ordering=-tva` implémentés (rapports vitrine /
  non-vendus / TVA filtrent réellement).
- `stock-lots/?expiring_within_days` implémenté (rapport périmés).
- `historique-achats` : `no_pagination` honoré sur la liste.
- `user-sessions` : `date_after`/`date_before` implémentés.
- `creances/synthese_clients` : `date_fin` rendue inclusive.
- `settings.py` : clés DRF fantômes `PAGE_SIZE_QUERY_PARAM`/`MAX_PAGE_SIZE`
  retirées ; `ProduitFilter` (code mort) nettoyé.

### Frontend

- `Perimes.tsx` : `limit=100` → `page_size=100` (historique tronqué à 20).
- `useCaisseSession` : routes mortes réparées — `postes-ventes/recap_session`
  (récap session pollé en 404 toutes les 10 s) et `pharmacy-settings/`
  (**`hide_cash_totals` fonctionne enfin**).
- `venteService` : `supprimer_brouillons` (le bouton 404ait).
- `EtatsInventaire` : `stock_display` correct + fallback `RAYON` pour
  `group_by=fournisseur` (400).
- `useCentreRapports` : dates en heure locale au lieu d'UTC (+1 h).

## 2026-10-02 — 🗑️ Rétention des données : scaffold safe + UI Maintenance + garde-fous purge

### Pourquoi

`api_auditlog` = 110 MB en dev (plus grosse table) ; les tables de logs
grossissent sans borne. La purge existante avait des failles.

### Rétention (désactivée par défaut, `retention_enabled=False`)

- **Migration 0264** : champs `retention_*_days` dans `PharmacySettings`
  (audit 730 j, activity/messages 365 j, sessions/corbeille 90 j,
  brouillons 30 j, mouvements stock 1095 j) + `last_retention_run`.
- **`services/retention.py`** : plan de comptage/suppression partagé
  (commande + API, comportement identique).
- **`manage.py run_retention`** : `--dry-run` par défaut, `--confirm` requis,
  `--force` si désactivé, suppression par lots de 5000, trace `AuditLog`.
- **Scheduler** : hook quotidien (inerte tant que le flag est OFF).
- **`MouvementStock` exclu** sauf `--include-stock-movements`
  (`balance_stock_excel` reconstruit le stock en sommant les mouvements).
- **Jamais touché** : factures VAL/PAY/ANN, ordonnancier, écritures
  comptables, clôtures caisse, relevés, mouvements caisse.

### UI Maintenance → "Rétention automatique" (admin/superuser)

- Toggle activation + durées éditables (`PUT pharmacy-settings/`),
  tableau preview (`GET maintenance/retention_preview/`),
  bouton "Purger maintenant" protégé par mot de passe
  (`POST maintenance/retention_run/` → `run_retention --confirm --force`).
- i18n fr/en ; contexte `PharmacySettingsContext` aligné sur les defaults.

### Garde-fous sur la purge existante (`purge.py`)

- Whitelist `factures` limitée à `BROU`/`PROF` — la purge **bypassait** la
  protection `destroy` (VAL/PAY/ANN supprimables en masse). Les ANNULEE sont
  désormais conservées (traçabilité anti-fraude) ; test non-régression 37/37.
- `ordonnancier` retiré du registry (registre réglementé).
- `whatsapp_logs`/`telegram_logs` ajoutés ; `ProtectedError` respecté sur la
  corbeille.
- Bug bonus : `clean_draft_invoices` + `send_monthly_report` filtraient
  `'BROUILLON'` au lieu de `'BROU'` → matchaient 0 ligne ; + accès invalide
  `facture.client_name` corrigé.

## 2026-10-02 — ⚡ Performance SQL : index réactivés + migrations 0262/0263 + filtres dates

### Pourquoi

Les casts `__date` neutralisaient les index btree PostgreSQL sur les colonnes
datetime ; plusieurs filtres/joins manquaient d'index ; 3 index Meta étaient
des doublons des index FK automatiques.

### Changements backend

- **~60 casts `__date` supprimés** → bornes datetime `[jour 00:00, lendemain
  00:00)` via le nouveau `utils/dates.py` (`day_start`, `day_bounds`) —
  les index `date` sont de nouveau utilisables.
- **Bug `__lte=<date>` corrigé** sur 6 sites : le jour de fin était exclu
  (borne à 00:00) → borne exclusive lendemain partout.
- **Migration `0262`** : 26 index ajoutés via `CREATE INDEX CONCURRENTLY`
  (`atomic=False` + `SeparateDatabaseAndState`) — déployable sans lock sur
  une base en service.
- **Migration `0263`** : 3 index redondants supprimés (`FactureProduit.produit`,
  `FactureProduit.facture`, `Produit.fournisseur` — doublons des index FK auto).

### Frontend

- `CommandeProductRow` : Rotation affiche `toFixed(1)` (les valeurs < 0,5
  s'affichaient `0`, confondues avec "pas de rotation" `-`).
- `Perimes.tsx` : filtre date réparé (`created_at__gte/lte` au lieu de
  `__date__gte/lte` silencieusement ignoré).

## 2026-10-01 — 🛡️ Remédiation P2 : validation des query params + robustesse frontend

### Pourquoi

Troisième vague de l'audit des entrées (`AUDIT_INPUTS.md`) : les paramètres de
requête GET et listes d'IDs n'étaient presque jamais validés. Une date, un ID
ou un nombre mal formé finissait soit en HTTP 500 (`ValueError`/`ValidationError`
dans les filtres ORM), soit — pire — en **filtre silencieusement ignoré**
renvoyant des résultats non filtrés, trompeurs pour l'utilisateur.

### Helpers centralisés (`backend/api/utils/validation.py`)

- `parse_id` : entier ≥ 1 ou `ValidationError` (400) — fin des `ValueError → 500`
  sur `id__in=['abc']`, `get(pk='x')`, `filter(user_id='...')`.
- `parse_date_param` : date ISO ou 400 — fin des chaînes brutes dans les
  filtres `__date__gte`/`__gte`.
- Règle uniforme : **paramètre absent → comportement par défaut inchangé ;
  paramètre fourni mais invalide → 400 explicite**.

### Backend — query params & payloads validés (~35 fichiers)

- **Stock/inventaire** : `analysis`, `cadencier`, `ruptures`, `stock_lots`
  (dates expiration, `lot_ids` bulk), `etat_inventaire`, `inventaire_main`
  (`filter_id`/`inventaire_id`), `inventaire/bulk` (liste `ids`), `stats`.
- **Ventes/caisse** : `caisse` (dates, `user`, `poste_caisse`), `caisse_poste`
  (`pk` détail, `poste_caisse`, `hide_amounts` via `parse_bool` — fin du piège
  `bool("false") == True`), `creances` (dates, `client_id`, `paiement_id`,
  bornes `mode_paiement`/`reference` contre `DataError`), `mouvements`,
  `client_credit`, `bulk_actions`, `historique_*`, `comptabilite` (dates
  OHADA, `ligne_ids`).
- **Commandes/divers** : `suggestions` (`periode`, `fournisseur_id`,
  `budget_max`, dates ISO ventes horaire), `bulk_actions_mixin` (`ids`,
  `source_commande_id`), `paiements`, `interactions` (`substance`),
  `planning` (`from_day` → 400 au lieu d'être ignoré ; >nb_jours toujours
  clampé), `produits` (filtres numériques + IDs relation), `users`,
  `dci_admin`, `fournisseurs`, `schedules`.
- **Stats/rapports/dashboard** : `finance_stats`, `temporal_analysis`,
  `margin_views`, `challenges`, `dashboard/*`, `omnisearch` (`limit`),
  `ordonnancier_view`, `rapports/*` (`poste_caisse_id`, IDs filtres,
  `conditions` JSON invalide → 400, `limit` borné), `audit`.
- **Divers** : `purge` (`sans_ventes` via `parse_bool`), `sales_actions`
  (`mode_paiement` borné, `sync_mobile` accepte `produit` **ou** `product_id`),
  `serializers/billing` (`client_name_override` borné à 100 car.).

### Frontend

- `maxLength` alignés aux `CharField` des modèles, `isFinite`/`min`/`required`
  sur les champs montants, bug de concaténation `'2'+'3'='23'` corrigé dans la
  fusion de lots commandes, `QuickCreateProductModal` envoie des valeurs
  normalisées, `OrdonnanceModal` champs morts retirés, traductions fr+en.

### Tests mis à jour (contrat volontairement changé)

4 tests figeaient le fallback silencieux — alignés sur le nouveau contrat 400 :
`test_creances` (dates), `test_integration_recent_fixes` (omnisearch `limit`),
`test_planning` (`from_day='abc'`), `test_rapport_dynamique_robustness`
(`conditions` JSON).

### Vérification

- Compilation Python OK · `manage.py check` : 0 issue.
- Suite complète `api.tests` : 857 tests → 4 échecs (tests obsolètes, corrigés)
  puis **OK** sur les modules touchés (146 + 74 tests relancés, 0 échec).
- Build frontend `npm run build` : OK.

## 2026-10-01 — 🗓️ Couverture tests : planning.py + settings.py (153 tests) + fixes prod

### Pourquoi

Suite de la campagne de couverture backend : `planning.py` (16%) et `settings.py`
(24%) étaient parmi les modules critiques les moins testés (planning opérateurs,
congés, configuration pharmacie, rapports Telegram/WhatsApp). Deux sous-agents
en parallèle ont produit les tests ; la passe de contrôle a débusqué et corrigé
des bugs réels.

### Bugs production corrigés

- **`planning.py`** : `ShiftScheduleViewSet.generate` plantait en 500 si
  `from_day` dépassait le nombre de jours du mois (`datetime.date` ValueError) —
  la valeur est maintenant bornée `[1, nb_jours_du_mois]`.
- **`settings.py`** : le rapport flash Telegram utilisait `status='VALIDEE'`
  (inexistant — la valeur DB est `'VAL'`) et les champs `stock_quantity` /
  `est_actif` qui n'existent pas sur `Produit` → fallback de statistiques
  silencieusement faux. Corrigé avec `Facture.Status.VALIDEE`,
  `stock__lte=0`, `is_active=True`.
- **`serializers/planning.py`** : `LeaveRequestSerializer.user` était requis en
  entrée alors que `perform_create()` assigne toujours `request.user` → toute
  création de congé sans champ `user` retournait 400. Le champ est maintenant
  `read_only`.

### Nouveaux tests

- `api/tests/test_planning.py` (**75 tests**) : `ShiftConfigViewSet` (singleton,
  upsert, régénération du mois), `ShiftScheduleViewSet` (CRUD, normalisation
  mois, doublons, assignments imbriqués, filtres, publish, stats, envoi aux
  opérateurs), algorithme `_build_assignments` (cycle travail/repos, rotation
  matin/nuit, gardes réservées aux pharmaciens, repos post-garde, congés
  approuvés → `CONGE`, modes équipe fixe/tournante, régénération partielle
  `from_day`, staffing minimal), `LeaveRequestViewSet` (visibilité
  user/admin, approbation/rejet, solde de congés).
- `api/tests/test_settings.py` (**78 tests**) : `PharmacySettingsView`
  (singleton auto-créé, PUT admin-only, validations email/régime fiscal/TVA/
  largeur ticket, JSON payment modes, audit), `InvoiceConfigurationView`,
  `LoyaltySettingViewSet`, `ConfigurationOptionViewSet` (pagination, filtres,
  unicité type+code), `TVAViewSet` (CRUD, tri décroissant, doublons),
  endpoints WhatsApp/Telegram/rapports (credentials manquants, erreurs Meta/
  Telegram, timeouts, mocks HTTP).

### Vérification

- Ciblé : **153/153 OK** (1 skipped — endpoint WhatsApp non implémenté).
- Régression complète `api.tests` : **857 tests OK** (run validé sur la base
  consolidée incluant les remédiations P0/P1).
- ⚠️ Incident de run : une suite lancée en parallèle sans `--keepdb` a détruit
  `test_fullstack_db` en plein run → les tests doivent toujours passer
  `--keepdb` et ne jamais tourner en double.

### Fichiers touchés

- `backend/api/views/planning.py` (clamp `from_day`)
- `backend/api/views/settings.py` (statuts/champs réels)
- `backend/api/serializers/planning.py` (`user` read-only)
- `backend/api/tests/test_planning.py` (nouveau), `backend/api/tests/test_settings.py` (nouveau)
- Corrections lint accessoires : `creances.py`, `client_credit.py`,
  `historique_achats.py`, `rapports/inventory.py`, `historique_ventes.py`,
  `dashboard/statistiques.py`, `dashboard/fournisseurs.py` (`remaining or 0` —
  évite un 500 si `total_annotated` est `None`).

## 2026-10-01 — 📏 Remédiation P1 : bornes de valeurs, parsing centralisé, imports durcis

### Pourquoi

Deuxième vague du plan `AUDIT_INPUTS.md` §9 : P0 a bloqué les falsifications
(permissions/mass assignment) ; P1 ajoute les **bornes de valeurs** — négatifs,
NaN/infini, hors plage — au niveau des modèles (validators → auto-appliqués par
les ModelSerializers) et des endpoints d'écriture, plus un module de parsing
centralisé qui transforme les ~44 casts non protégés en 400 propres.

### Nouveau module `backend/api/utils/validation.py`

- `parse_decimal` / `parse_positive_decimal` / `parse_int` / `parse_bool` :
  rejettent bool, `None`, NaN, ±infini, non-entiers → `ValidationError` (400,
  messages français). `parse_bool` corrige le piège `bool("false") == True`.
- Constantes `MAX_DECIMAL_12_2` / `MAX_DECIMAL_10_2` / `MAX_DECIMAL_5_2` /
  `MAX_INT32` calées sur les champs du schéma → fini les `DataError` overflow → 500.
- `validation_error_message` : re-extrait le message pour les services qui
  remontent `ValueError` → 400 (`SaleFinalizer`, `SaleModifier`).

### Validators sur les modèles (migration `0261`, AlterField sans impact DB)

- **≥ 0** : `Produit` prix/pmp/seuils/réserve, `StockLot` quantités & prix,
  `Facture` remise/montant_verse/rendu/part_client/fidélité, `FactureProduit`
  prix/discount/free_qty, `LigneInventaire.quantite_physique`,
  `Client.plafond` (borne `-1` : sentinel « illimité »), `taux_couverture`,
  `PosteVente`/`SessionCaisse` fonds, `ClotureCaisse` réel/entrées/sorties,
  `PharmacySettings` (~30 champs numériques), `AvoirClient`, `LigneAvoirClient`…
- **0–100** : tous les taux (`Produit.tva`, `TVA.taux`, `Facture.tva`,
  `PharmacySettings` taux fiscaux, `LoyaltySetting.auto_reward_percent`…).
- **> 0** : `CouponMonnaie.montant`, `PaiementFournisseur.montant`,
  `Promis.quantite`, `CommandeProduit.quantity`, `LigneAvoir.quantity`,
  `RelationTransformation.ratio`, `Commande.taux_change`.
- **Non bornés volontairement** (documenté dans le code) : `Caisse.montant`
  (ajustements négatifs légitimes de `sale_modifier`), `FactureProduit.quantity`
  (retours `can_do_returns`), `Produit.stock` (négatif possible post-vente),
  `MouvementStock`, `solde_depot`/`solde_factures`, `Promotion.value` (montants
  fixes/packs).

⚠️ Les validators n'agissent que via les serializers (aucun `full_clean()` dans
le codebase) — c'est voulu : filet sans risque de migration bloquée par des
données existantes.

### Endpoints d'écriture durcis (400 au lieu de 500 / corruption)

- **Stock** : `sortir_perimes` (quantity entier >0 ≤ remaining — corrige
  l'inflation `-5` → `+5`), `adjust_stock` (new_quantity ≥0 fini),
  `transformations` (quantité + ratio >0 vérifié **avant** le bloc atomique),
  `inventaire_main` + `inventaire/bulk` + `csv_import` (`quantite_physique`
  entier ≥0, ids produit/lot assainis), `inventaire/validation` (garde-fou
  sur lignes héritées corrompues).
- **Commandes** : `bulk_sync` strict (`'abc'` n'est plus ramené à 0, erreurs
  collectées par ligne → 400 tout-ou-rien, prix négatifs non propagés à la
  fiche produit ; `quantity` négative rejetée, 0 toléré pour l'autosave),
  `bulk_actions_mixin`, `avoirs` (`quantity ≤ 0` → 400, corrige le retour
  de stock inversé), `promis` (`quantite > 0` — corrige `-500` → `+500` stock),
  `suggestions` (`abc_a_only` : `"false"` string n'est plus truthy).
- **Ventes/caisse** : `creances` `ajouter_paiement`/`bulk_paiement`/`vider`
  (montant >0 fini, `mode_paiement` doit être une string, ids normalisés),
  `caisse_poste` `fond_de_caisse` (décimal ≥0 fini), `coupons` (`facture_id`
  entier), `sale_finalizer`/`sale_modifier` (remise, prix, quantités,
  paiements, ids — tous bornés ; lignes de paiement ≤0 ignorées comme avant),
  `sale_validator` (`paiement_immediat` NaN → 400, `points_to_use` protégé),
  `comptabilite` `creer_lettrage` (`compte_id`/`ligne_ids` typés).
- **Clients** : `add_depot` rejette `Infinity`, `update_alerte` parse les
  booléens proprement.
- **Imports** : `produit_import`, `import_views`, `import_excel_csv`,
  `purge.import_produits` — rejet NaN/±infini, prix négatifs, TVA hors 0-100,
  stock négatif ; **limite 20 Mo** sur les uploads ; `purge` dates
  `date_from`/`date_to` invalides → 400 propre (était 500 ORM).

### Permissions résiduelles colmatées

- `StockAdjustmentViewSet` : `AllowAny` → `IsAuthenticated` (le journal
  d'ajustements était lisible anonymement).
- Les 7 endpoints Telegram/WhatsApp (`test`, `get-chat-id`, rapports flash/
  inventaire/mensuel) : `IsAuthenticated` → `IsAdminOrMenuAllowed` avec les
  clés menu des écrans appelants réels (settings, dashboard, ventes_historique,
  inventaire, statistiques) — tout compte connecté pouvait envoyer des messages
  avec les credentials de la pharmacie.

### Compatibilité préservée

- `bulk_sync` : `quantity=0` toléré (frontend envoie `parseInt()||0` sur lignes
  vides en autosave) ; seuls négatifs/valeurs invalides → 400.
- `_handle_payments` : lignes de paiement `montant ≤ 0` ignorées (contrat
  existant — lignes par mode inutilisé) ; `'abc'`/`NaN` → 400.
- `Client.is_loyalty_member`/`is_deposit_enabled` restent éditables (switches
  légitimes du formulaire client).

### Vérification

- `manage.py check` : OK. `makemigrations` : `0261` (validators uniquement).
- **Suite complète `api.tests` : 857 tests — OK** (2 écarts de contrat détectés
  et résolus : message « hors limites » prix vente, paiements ≤0 ignorés ;
  `test_commande_produits` mis à jour : `'abc'` → 400 au lieu du 0 silencieux).

### Reste P2

- Validation des query params GET (~20 endpoints → 500 aujourd'hui).
- `maxLength` frontend alignés aux `max_length` modèles ; `Number.isFinite`
  dans `validateSaleData` ; `mode_paiement` → `choices` ; concaténation
  `'2'+'3'='23'` fusion de lots ; `_cap_montant` silencieux → signaler.
- `hide_amounts` (caisse_poste) : `"false"` string masque les montants —
  sens inverse du safe, à trancher métier.

## 2026-10-01 — 🛡️ Remédiation P0 : blocage des falsifications financières et de permissions

### Pourquoi

Suite de `AUDIT_INPUTS.md` : les findings critiques (mass assignment sur les champs
financiers, PATCH/DELETE libres sur les enregistrements historiques, bypass sudo,
clôture de caisse falsifiable, configuration ouverte à tout compte authentifié)
sont exploitables par n'importe quel utilisateur connecté via un simple appel API.
Vague P0 = bloquer la falsification, sans toucher encore aux bornes de valeurs (P1)
ni à la robustesse 500/UX (P2).

### Backend — whitelists et méthodes HTTP restreintes

- **`FactureUpdateSerializer`** (`serializers/billing.py`) : seuls
  `client_name_override`, `montant_verse`, `montant_rendu`, `notes`, `date_document`,
  `client`, `ayant_droit`, `status` restent écritables en PATCH — la réponse garde
  la représentation complète (compatibilité frontend). `FactureViewSet.perform_update`
  n'accepte plus la transition `status → PAY` que si les paiements enregistrés
  couvrent le total TTC (kill le « marquer payé sans encaisser »).
- **PATCH/PUT/DELETE désactivés** (`http_method_names`) sur `CaisseViewSet`,
  `MouvementCaisseViewSet`, `FactureProduitViewSet`, `CouponMonnaieViewSet`,
  `PromisViewSet`. `PaiementFournisseurViewSet` garde DELETE (utilisé par l'UI)
  mais bloque PATCH/PUT.
- **Serializers d'update** : `StockLotUpdateSerializer` (seuls `lot` +
  `date_expiration`), `ProduitUpdateSerializer` (`stock`/`stock_reserve`/`pmp`
  read-only), `ClientSerializer` (`solde_depot`, `points_fidelite`,
  `solde_factures`, `pending_discount` read-only = fin de la monnaie fictive),
  `LigneInventaireUpdateSerializer` (seule `quantite_physique`),
  `InventaireSerializer` (`status`, `validated_by` read-only),
  `LigneAvoirUpdateSerializer`, `AvoirSerializer`, `AvoirClientUpdateSerializer`
  (statuts, totaux, audit read-only), `PromisSerializer` (`status` read-only).
- **`CaisseViewSet`** : création/bulk_create rejettent décimaux invalides, NaN,
  ±infini et montants ≤ 0.

### Backend — finalisation de vente (`sales_actions.py`)

- Rejet JSON mal formé / payload non-objet (400 au lieu de 500).
- Quantités, prix, remises : rejet NaN/infini, quantités non entières, prix et
  remises négatifs ; `int()` protégé.
- `quantity < 0` exige `can_do_returns` ; `is_avoir_client` ne contourne plus
  `can_validate_zero_amount`.
- `remise_validated_by_id` / `prix_validated_by_id` : l'ID client ne suffit plus —
  le mot de passe du validateur est re-vérifié via `validate_sudo_mode` (le
  frontend envoyait déjà `*_validated_password`).

### Backend — clôture de caisse (`cloture_mixin.py`)

- `montant_theorique_frontend` ignoré : théorique toujours recalculé serveur.
- `montant_reel` : rejet négatif, non fini, surdimensionné ; `user_id` /
  `poste_caisse_id` typés ; dates invalides → 400.
- `mouvements_manuels` schématisés (type `ENTREE`/`SORTIE`, montant positif fini,
  motif tronqué à 200 cars) ; `billetage` validé en profondeur.

### Backend — permissions configuration (`settings.py`, `promotions.py`)

- Nouvelle permission `IsAdminOrMenuAllowed` (pattern existant `CanAccessReports`) :
  écriture = staff/superuser OU `allowed_menus` contenant la clé —
  `ConfigurationOptionViewSet` (`inventaire`/`inventaire_organisation`),
  `LoyaltySettingViewSet` (`clients`), `TVAViewSet` (`settings`/`settings_pharmacie`),
  `PromotionViewSet` (`ventes`/`ventes_promotions`). La délégation existante par
  menus est préservée ; le compte lambda connecté est bloqué.
- `PharmacySettingsView` / `InvoiceConfigurationView` : restent `IsAdminUser`
  en écriture (comportement déjà admin-only — le trou PATCH contournant le
  `permission_classes` sur PUT seul est colmaté).

### Frontend

- `useSaleCompletion.ts` : les paiements (`bulk_create`, avoirs client, dépôts)
  sont créés **avant** le PATCH `status: 'PAY'` — requis par le contrôle serveur
  de couverture des paiements (était en parallèle → course aléatoire).

### Vérification

- `manage.py check` : OK. Compilation Python des fichiers touchés : OK.
- Tests backend ciblés : **340 passés, 0 échec** (sale_finalizer, facturation,
  sales_robustness, sensitive_permissions, caisse integrity/multi-payment/
  overpayment, settings, promotions, client_credit, commandes, creances,
  stock_inventory/management/loophole, client_financials/merge,
  facturation_contract, forced_sale, sale_modification_stock, purge,
  produit_filtering).
- Build frontend `npm run build` : OK.

### Reste à faire (P1/P2)

- Validators de bornes au niveau modèles (MinValueValidator/CheckConstraint).
- Helper `parse_decimal` centralisé contre les ~44 casts non protégés (500 → 400).
- Telegram/WhatsApp test endpoints encore `IsAuthenticated` simple.
- UX frontend : masquer les boutons d'écriture config sans permission (aujourd'hui → 403).

## 2026-10-01 — 🔍 Audit de validation des inputs (frontend + backend)

### Pourquoi

Demande utilisateur : vérifier que les inputs rejettent les données invalides
(ex : texte dans un champ numérique). Audit statique complet via 5 sous-agents
parallèles (facturation, caisse, stock/commandes/inventaire, produits/clients/
maintenance, validation backend transversale).

### Livrable

- **`AUDIT_INPUTS.md`** (nouveau, racine) — rapport complet classé par risque.

### Findings majeurs (aucune correction appliquée)

- 🔴 **Mass assignment** : ~12 `ModelViewSet` exposent `PATCH/DELETE` avec
  `fields='__all__'` et sans `read_only_fields` — `Facture` (status, validated_by),
  `Caisse` (montant d'encaissements passés), `MouvementCaisse`, `FactureProduit`,
  `CouponMonnaie`, `PaiementFournisseur`, `Client` (`solde_depot`, `points_fidelite` !),
  `Produit` (stock/prix/pmp), `StockLot`, `Inventaire` (status), `Avoirs`, `Promis`.
- 🔴 **Valeurs négatives acceptées** → corruption stock/finance : `sortir_perimes`
  (-5 → +5 stock), `adjust_stock`, `promis` (création de stock), lignes commandes/
  avoirs/inventaire, paiements créances/fournisseurs négatifs, coupons négatifs.
- 🔴 **Bypass sudo** : `remise_validated_by_id`/`prix_validated_by_id` =
  n'importe quel user_id sans preuve (`sales_actions.py:189-218`) ;
  `is_avoir_client` flag client contourne `can_validate_zero_amount` ;
  `montant_theorique_frontend` falsifie l'écart de clôture ;
  `LoyaltySetting`/`ConfigurationOption`/`Promotion`/`TVA` en `IsAuthenticated` écriture.
- 🔴 **NaN/Infinity** → `InvalidOperation` → 500 (caisse, créances, clôture) ou
  `Decimal('NaN')` persisté en `numeric` (imports produits, bulk_sync).
- 🟠 ~44 casts `int()/Decimal()` non protégés → 500 au lieu de 400 ;
  ~8 champs texte > `max_length` → `DataError` → 500.
- 🟡 Frontend : `normalizeNumberInput` → 0 silencieux ; filtres `[^0-9.]` acceptent
  `'1.2.3'` ; nombreux `type="number"` sans `min` ; concaténation `'2'+'3'='23'`
  dans la fusion de lots de commandes.

### Recommandations

Plan de remédiation P0/P1/P2 dans `AUDIT_INPUTS.md` §9 — en attente de décision
utilisateur avant toute modification.

## 2026-10-01 — 🧪 Tests commande-produits/interactions + 5 bugs production corrigés

### Pourquoi

Suite de la campagne de couverture backend (2 sous-agents en parallèle) :
`commandes/commande_produits.py` (18%) et `interactions.py` (24%).

### Bugs production corrigés

- **`commande_produits.py` — création de ligne possible sur commande
  clôturée** : `perform_create` ne vérifiait pas `commande.status`
  (contrairement à update/destroy/bulk_sync). → `PermissionDenied` (403).
- **`commande_produits.py` — crash 500 si `selling_price` fourni sans
  produit** : accès à `commande_produit.produit` sans garde → ajout du
  test `produit_id`.
- **`commande_produits.py` — `bulk_sync` crashe (500) sur données non
  numériques** : `int()` sur `quantity`/`unites_gratuites`/`id`/`produit`
  non parsables → helper `to_int()` avec défaut sûr.
- **`commande_produits.py` — `parse_expiration` crashe (500) sur dates
  malformées** (`a-b-c`, `2026-13-01` → `ValueError`/`IllegalMonthError`) :
  wrappé en try/except → retourne `None` (date ignorée).
- **`interactions.py` — `?search=` ignoré silencieusement** : la vue
  définissait une méthode `get_search_fields()` orpheline alors que DRF
  `SearchFilter` lit l'attribut `search_fields` → la recherche texte ne
  filtrait jamais. Remplacé par l'attribut.
- **`interactions.py` — paire inversée → 500 au lieu de 400** : la
  normalisation de paire (substance_a < substance_b) se fait après le
  `UniqueTogetherValidator`, qui valide l'ordre soumis. Une paire
  inversée d'une interaction existante passait puis levait un
  `IntegrityError` → garde-fou `ValidationError` ajouté dans
  `perform_create`/`perform_update` (`views/interactions.py`).

### Nouveaux tests (78)

- **`tests/test_commande_produits.py`** (41) : CRUD complet, blocage
  création/update/partial/destroy sur commande `CLOT`, filtre `?produit=`
  (uniquement commandes réceptionnées), `bulk_sync` (création, update,
  suppression des lignes absentes, payload vide, parsing dates `MM/YY`
  et ISO, warnings marge négative / prix de vente manquant, sync fiche
  produit TVA/prix/marge, commande clôturée/inexistante), `correct_lot`
  (correction lot+date même sur commande clôturée, date invalide/effacée,
  mise à jour du `StockLot` associé).
- **`tests/test_interactions.py`** (38) : CRUD interactions
  médicamenteuses, normalisation automatique des paires, rejet doublon
  même ordre **et ordre inversé** (400), filtres `gravity`/`substance`
  (a OU b)/`search`/`ordering`, endpoint `stats`, `upload_csv`
  (auto-création des substances, update existant, lignes invalides
  skippées, encodages utf-8/latin-1/cp1252, compteurs), fonction
  `_normalize` (accents/casse/ponctuation).

### Vérification

- 78/78 tests ciblés verts, régression complète **704 tests OK**
  (3 skipped), `manage.py check` propre.
- Déployé via `deploy.ps1 -Target backend`.

## 2026-10-01 — 🧪 Tests maintenance/purge/backups + 3 bugs production corrigés

### Pourquoi

Suite de la campagne de couverture backend : `purge.py` (13%, destructif)
et `backup_views.py` (16%, sauvegardes) non couverts.

### Bugs production corrigés

- **`purge_produits` et `run_update` crasheaient (500)** sur tout appel :
  `authenticate(username=..., password=...)` appelé **sans `request`** →
  `AxesBackendRequestParameterRequired` car `axes.backends.AxesBackend`
  est le premier backend d'auth. Passage de `request` dans les 2 appels
  (`views/purge.py`).
- **Restauration/suppression de backup groupé impossible**
  (`backup_views.py`) : le frontend envoie `group_YYYY-MM-DD HH:MM:SS`
  (timestamp formaté) mais le `glob` cherchait ce format littéral alors
  que les fichiers sont nommés `YYYYMMDD_HHMMSS_<table>.sql.gz` →
  aucun match. Conversion du timestamp ajoutée (restore + delete).
- **Restore incrémental inexistant renvoyait `success: true`** : avec
  `backup_files=[]`, rien n'était restauré mais la réponse affichait un
  succès trompeur. → 404 si aucun fichier ne correspond.

### Nouveaux tests (48)

- **`tests/test_purge.py`** (37) : liste des tables, preview (comptes
  parents + enfants, filtre dates, table inconnue), export ZIP/CSV,
  purge (400 sans password, 403 mauvais password, 403 staff non-superuser
  même avec bon password, suppression réelle + CASCADE + AuditLog,
  respect de la plage de dates), `produits_count`, `import_produits`
  (400 sans fichier, 400 extension, 409 import en cours),
  `import_status` (idle/404), `export_produits` (xlsx), `purge_produits`
  (validation + `sans_ventes` conserve les produits liés à des ventes),
  `download_rapport` (400 traversal `../`, 404), `changelog` (404/200),
  `update_status`, `run_update` (403/404), `restore` (validations),
  `backup` (erreur commande → 500).
- **`tests/test_backup_views.py`** (11) : listage incrémental/complet/
  groupé (2 fichiers même timestamp → groupés), tailles formatées,
  création réelle via `docker exec pg_dump` (dans un répertoire
  temporaire), restore (400 sans filename, 404 full incrémental ou
  groupe absent), delete (fichier + groupe).

### Vérification

- 48/48 nouveaux tests OK, régression **172/172** (purge + backups +
  finance + créances + suggestions + rapports + user management),
  `manage.py check` propre.

### Note technique

Le socket Docker est accessible depuis le conteneur backend
(`DOCKER_HOST=tcp://docker-socket-proxy:2375`) — `CreateBackupView`
exécute réellement `docker exec <db> pg_dump` en dev. Les tests restore
retournent 400/404 **avant** `docker stop` donc le conteneur n'est
jamais arrêté pendant les tests.

### Reste à couvrir

`commandes/commande_produits.py` (18%), `interactions.py` (24%),
`consumers.py`/signals (0%), `planning.py` (16%), `settings.py` (24%).

## 2026-10-01 — 🧪 Tests rapports financiers + bug export comptable corrigé

### Pourquoi

`rapports/finance.py` était le plus gros trou de couverture mesuré (7%,
891 lignes non testées) — endpoints servant les chiffres financiers au
pharmacien. L'audit a aussi révélé que plusieurs fichiers de tests
« existants » ne tournaient jamais.

### Bug production corrigé

- **`export_comptable_csv` crashait (500)** dès qu'une facture existait dans
  la période : `format_doc_date` était utilisé mais jamais importé
  (`views/rapports/finance.py` ligne ~476). Ajout de l'import depuis
  `api.utils_doclang`.

### Nouveaux tests — `tests/test_finance.py` (43 tests)

Couvre les 18 endpoints du mixin finance :
- **JSON** : `rapport_mensuel`, `rapport_par_dates`, `rapport_ca_multi_annuel`
  (structure 13 lignes + totaux annuels), `rapport_tva_vendus` (calcul TVA
  19.25% vérifié), `rapport_remises`, `rapport_remises_details`,
  `rapport_detail_marges` (lot alloué, fallback PMP "SANS LOT", filtre marge
  négative, groupement par produit avec statut PERTE/FAIBLE/OK),
  `stats_marges` (lignes jour + TOTAL).
- **Rapport dynamique** : sources `ventes`/`achats`/`stock`, `group_by`,
  `sort_by`, conditions.
- **Exports** : `export_comptable_csv` (contenu CSV, montants format FR),
  `export_sage_i7` (journaux VT/CA, comptes 411100/701100/571100, libellé
  `Regl Espèces` — régression du fix `get_mode_paiement_display`),
  `livre_caisse_excel` (2 feuilles, solde jour = espèces + entrées − sorties),
  `rapport_remises_excel`, `rapport_remises_details_excel`,
  `rapport_general_excel`, `rapport_mensuel_pdf`, `rapport_par_dates_pdf`.
- **Fiscal** : `rapport_fiscal_mensuel` — accompte droit commun réel
  (CA HT × 2% + CAC 10%), marge administrée (marge brute × 14%), erreurs
  sans settings/dates.
- **Sécurité** : 401 non authentifié, 403 sans menu `statistiques`.

### Tests morts réactivés (13 de plus)

- `test_rapport_modular.py` + `test_rapport_dynamique_robustness.py` :
  classes pytest pures sans `TestCase` → **jamais découvertes par le runner
  Django** (ni erreur ni exécution). Converties en `TestCase` — 9 tests.
- `test_stats_discrepancy.py` : 2 échecs 403 pré-existants — le test créait
  un pharmacien sans `allowed_menus`, refusé à juste titre par
  `CanAccessReports`. Ajout du menu `statistiques` dans le setup.

### Vérification

- 99/99 tests rapports passent (43 finance + 9 réactivés + marges +
  créances + suggestions + discrepancy), `manage.py check` propre.

### Reste à couvrir

`purge.py` (13%), `backup_views.py` (16%), `commandes/commande_produits.py`
(18%), `interactions.py` (24%), `consumers.py`/signals (0%).

  `Regl Espèces` — régression du fix `get_mode_paiement_display`),
  `livre_caisse_excel` (2 feuilles, solde jour = espèces + entrées − sorties),
  `rapport_remises_excel`, `rapport_remises_details_excel`,
  `rapport_general_excel`, `rapport_mensuel_pdf`, `rapport_par_dates_pdf`.
- **Fiscal** : `rapport_fiscal_mensuel` — accompte droit commun réel
  (CA HT × 2% + CAC 10%), marge administrée (marge brute × 14%), erreurs
  sans settings/dates.
- **Sécurité** : 401 non authentifié, 403 sans menu `statistiques`.

### Tests morts réactivés (13 de plus)

- `test_rapport_modular.py` + `test_rapport_dynamique_robustness.py` :
  classes pytest pures sans `TestCase` → **jamais découvertes par le runner
  Django** (ni erreur ni exécution). Converties en `TestCase` — 9 tests.
- `test_stats_discrepancy.py` : 2 échecs 403 pré-existants — le test créait
  un pharmacien sans `allowed_menus`, refusé à juste titre par
  `CanAccessReports`. Ajout du menu `statistiques` dans le setup.

### Vérification

- 99/99 tests rapports passent (43 finance + 9 réactivés + marges +
  créances + suggestions + discrepancy), `manage.py check` propre.

### Reste à couvrir

`purge.py` (13%), `backup_views.py` (16%), `commandes/commande_produits.py`
(18%), `interactions.py` (24%), `consumers.py`/signals (0%).

