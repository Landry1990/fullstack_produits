# Haute disponibilité — Serveur auxiliaire (failover)

> **Statut : plan prévisionnel — pas encore implémenté.**
> Objectif : si le serveur principal ne démarre pas le matin ou tombe en panne,
> un auxiliaire prend le relais ; le principal récupère la priorité à son retour.

## État existant (déjà propice à la réplication)

`docker-compose.prod.yml`, service `db` (PostgreSQL 15) :

- `wal_level=replica` + `archive_mode=on` + `archive_timeout=60` → réplication
  streaming et archivage WAL **déjà actifs**, rien à changer pour brancher un réplica.
- Volume `wal_archive` dédié → utilisable pour la resync / PITR.
- Redis = cache reconstruisible (sessions/notifications perdues brièvement, OK).
- Backend/frontend = images stateless, déployables identiques sur l'auxiliaire.

## Le vrai problème : split-brain

Scénario à éviter absolument : l'auxiliaire est promu principal (écritures),
puis le principal revient et accepte aussi des écritures → **deux bases divergentes**.

Règles d'or :

1. L'auxiliaire ne promeut que si le principal est **vraiment** down (pas juste lent).
2. Le principal qui redémarre après une promotion **ne doit jamais accepter
   d'écritures** avant d'avoir été resynchronisé (`pg_rewind`) en standby.
3. Le retour du principal en rôle principal (switchback) est **toujours manuel**,
   en heure creuse — jamais automatique.

## Options (du plus simple au plus complet)

## Cible produit (modèle Winpharma)

Référence : Winpharma fait déjà ça — on **configure un serveur auxiliaire au
choix**, on le laisse fonctionner (réplication permanente), et **la bascule
se fait en un clic**. C'est la cible UX à retenir, plus flexible que
l'option C enterprise.

Vision concrète pour zenith-pharma :

- **Écran admin « Serveur auxiliaire »** (settings) : saisie de l'hôte
  (IP/nom), test de connexion, activation de la réplication, voyant
  d'état en temps réel (connecté, lag de réplication, `pg_is_in_recovery`).
- **Bouton « Basculer sur l'auxiliaire »** (sudo) : promotion du réplica
  + bascule des postes (fallback IP côté clients) + notification.
- **Bouton « Rendre la priorité au principal »** : quand le principal est
  de retour — `pg_rewind` auto, repromotion, retour des postes. Tout en
  un clic aussi, en heure creuse choisie par le pharmacien.
- **Bandeau d'état** dans l'app : « fonctionne en mode auxiliaire » quand
  la bascule est active — visible par tous les postes.
- Sécurité : les deux actions derrière `can_manage_perimes`-style sudo
  (permission dédiée `can_manage_failover`), audit-traçées.
- Implémentation côté backend : endpoints `failover/status`,
  `failover/promote`, `failover/switchback` qui pilotent le conteneur
  db (socket proxy déjà présent : `tecnativa/docker-socket-proxy`) —
  pas besoin d'agent externe sur l'auxiliaire, juste un second
  docker-compose « rôle standby ».

Cette cible transforme l'option A en produit : la mécanique est la même,
mais promotion et resync deviennent des **actions d'interface** plutôt
que des commandes à connaître.

## Options (du plus simple au plus complet)

### Option A — Standby manuel (recommandée pour démarrer)

- Réplica streaming permanent sur le poste auxiliaire (asynchrone).
- Panne : `pg_ctl promote` manuel + postes repointés sur l'IP auxiliaire.
- Retour principal : `pg_rewind` depuis l'auxiliaire → il redevient réplica,
  puis switchback manuel en heure creuse.
- **Effort** : faible (scripts + procédure). **Coupure** : 5-15 min, zéro perte.

### Option B — Failover semi-automatique

- Watchdog sur l'auxiliaire : principal down > N min (ex. 5 min, 3 sondes)
  → promotion auto + bascule réseau.
- Garde-fou obligatoire : l'auxiliaire refuse de promouvoir tant que le
  principal répond (anti-split-brain).
- Le principal, au boot, démarre en standby seulement (jamais en primary direct).

### Option C — Patroni/repmgr + etcd

HA automatisée éprouvée (élection, fencing, switchback propre). Lourde
(3e service etcd/consul) — pertinente seulement si déployée chez plusieurs
clients à grande échelle.

## Checklist de mise en place (Option A)

### 1. Auxiliaire

- Machine modeste (le service DB tient sur peu de ressources), même LAN.
- Déployer `docker-compose.prod.yml` adapté : service `db` en **réplica**
  (`primary_conninfo` vers le principal, `hot_standby=on`), backend/frontend
  démarrables à la demande (ou running en lecture seule).
- Slot de réplication dédié sur le principal :
  `SELECT pg_create_physical_replication_slot('standby1');`
- Rôle de réplication :
  `CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD '…';`
- `pg_hba.conf` du principal : autoriser `replicator` depuis l'IP auxiliaire.
- Bootstrap : `pg_basebackup -h <principal> -U replicator -D data -R -S standby1 -P`.

### 2. Bascule réseau

Simple et robuste : les postes clients connaissent **2 IPs serveur**
(principal puis auxiliaire en fallback) — évite keepalived/VRRP/multicast.

### 3. Promotion (procédure « matin sans serveur »)

1. Vérifier que le principal est bien down (pas de réponse ping/SSH/port 5432).
2. `docker exec zenith-pharma-db pg_ctl promote -D /var/lib/postgresql/data`
3. Démarrer backend/frontend sur l'auxiliaire.
4. Les postes basculent sur l'IP auxiliaire (fallback automatique ou DNS local).

### 4. Retour du principal

1. **Ne pas le laisser démarrer en primaire** (risque d'écritures divergentes).
2. `pg_rewind --target-pgdata=data --source-server='host=<auxiliaire> …'`
3. Le principal devient réplica de l'auxiliaire.
4. Switchback **manuel en heure creuse** : promote le principal, l'auxiliaire
   repasse réplica (`pg_rewind` sens inverse), postes repointés.

### 5. Points spécifiques Zenith

- **Licence/keyday** : si la licence est liée au hardware, l'auxiliaire a
  besoin de sa propre licence ou d'un mode failover — sinon écran licence
  chez les postes. À clarifier avec `docs/agent/securite-licence.md`.
- **wal_archive** : shipper l'archive vers l'auxiliaire (rsync/rclone régulier)
  pour permettre le `pg_rewind` et garder une archive continue.
- **Backups** : continuer à tourner sur l'auxiliaire pendant qu'il est principal.
- **Cython/.so** : l'auxiliaire doit être déployé en image prod compilée
  (comme le principal), pas en volume-monté dev.

### 6. RPO / latence

- Streaming **asynchrone** : perte max quelques secondes — choix retenu.
- Synchrone = zéro perte, mais la caisse se bloque si l'auxiliaire tombe → non.

## Scénario : disque du principal mort (réinstallation complète)

Le principal est reconstruit à neuf — `pg_rewind` impossible (pas de
données à resynchroniser). L'**auxiliaire devient alors la source de
vérité** : c'est lui qui détient toute la base à quelques secondes près.

### Déroulement

1. **Bascule** : promotion de l'auxiliaire (un clic ou manuel) — la
   pharmacie travaille dessus. La réplication continue de s'alimenter
   en WAL sur l'auxiliaire (son propre archivage reprend le relais).
2. **Réinstallation du principal** : OS + Docker + image prod zenith,
   puis bootstrap en **standby de l'auxiliaire** :
   `pg_basebackup -h <auxiliaire> -U replicator -D data -R -P`
   (copie complète de la base, pas un delta — quelques minutes sur LAN
   pour une base de plusieurs GB).
3. **Période transitoire** : le principal tourne en réplica — la
   pharmacie est déjà en mode dégradé couvert (si l'auxiliaire tombe
   maintenant, le principal peut à son tour être promu).
4. **Switchback (un clic, heure creuse)** : promote principal →
   l'auxiliaire est re-bootstrappé en standby (nouveau `pg_basebackup`
   sens inverse, ou `pg_rewind` si son historique WAL le permet) →
   postes repointés. Retour à l'état nominal.

### Conséquences sur la conception

- **L'auxiliaire = la sauvegarde la plus fraîche.** Sans lui, un disque
  mort = perte de tout ce qui n'est pas dans le backup cloud (`backup-cloud`,
  voir `sauvegarde-cloud.md` — aujourd'hui la rétention, pas le point-in-time).
  La réplication permanente transforme le RPO « dernière sauvegarde
  quotidienne » en **quelques secondes**.
- Le rôle `replicator` + le slot doivent exister **des deux côtés**
  (chaque serveur peut être source de l'autre selon qui est primaire).
- Après réinstallation, le principal ne redevient source qu'au
  switchback — entre-temps c'est l'auxiliaire qui archive et backuppe
  : les jobs `backup-db`/`backup-cloud` doivent donc tourner **sur les
  deux machines** (celle qui est primaire fait le backup).
- Durée de coupure : promotion ≈ secondes ; la **réinstallation n'a
  aucune urgence** — elle se fait calmement pendant que l'auxiliaire tient.

## Risques restants

- Panne **pendant** une bascule (double panne) → hors scope, PITR wal_archive en secours.
- Oubli de resync du principal revenu → le point 4 est LA règle non négociable ;
  envisager un flag `readonly` forcé au boot tant que le rôle n'est pas validé.
- Licence hardware non transférable → bloque la bascule si non résolu en amont.
