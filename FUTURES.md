# Fonctionnalités futures / Pistes d'évolution

> Ce fichier sert de bac à sable pour les idées à creuser et implémenter plus tard.
> Chaque entrée doit être suffisamment détaillée pour pouvoir être reprise sans perdre le contexte.

---

## Serveur auxiliaire (haute disponibilité / failover automatique)

**Date d'idéation :** 2026-08-16

**Auteur :** User

### Besoin
Disposer d'un serveur auxiliaire dans le réseau local de la pharmacie qui prend le relais automatiquement en cas de perte du serveur principal, puis reconstitue / resynchronise les données une fois le serveur principal de retour.

### Objectifs
- Basculement automatique (failover) si le serveur principal tombe.
- Le serveur auxiliaire devient le primary temporaire.
- Une fois le principal de retour, bascule inverse et resynchronisation des données.
- Continuité de la caisse et des ventes pendant la panne.

### Pistes techniques
- PostgreSQL **streaming replication** (replica hot-standby).
- Promotion via `pg_promote()`.
- Surveillance + switch automatique (`repmgr`, `pg_auto_failover` ou script maison).
- VIP flottante avec **Keepalived** / **HAProxy** pour diriger le frontend/backend sans modification du client.
- Gestion du **split-brain** (quorum, witness, timeout conservateur).

### Points de vigilance
- Matériel secondaire à installer chez le client (mini-PC, NAS, poste secondaire).
- Nécessité d'un LAN stable, idéalement lien dédié principal ↔ auxiliaire.
- Resynchronisation : un primary repassé en secondary nécessite un `pg_basebackup` / `pg_rewind`.
- Ne pas remplacer le système PITR/WAL déjà en place, mais le compléter.

### Statut
Idée en discussion. À revenir pour un **POC minimal** en test interne.


---

## Bot WhatsApp — réponse auto aux demandes de médicaments dans les groupes

**Date d'idéation :** 2026-11-30

**Auteur :** User

### Besoin
Dans les groupes WhatsApp entre pharmacies circulent des demandes de médicaments
spécifiques ou rares (« Qui a Augmentin 1g ? »). Un bot qui surveille ces groupes,
interroge le catalogue et répond automatiquement quand le produit est disponible
chez nous.

### Pourquoi la vitrine colle
- `is_public` = liste blanche explicite des produits annonçables par le bot
  (contrôle pharmacien sur ce qui est divulgué) — enfin un vrai consommateur du flag.
- `public_price` = prix à citer dans les réponses (fallback `selling_price`).

### Architecture envisagée
- **Lecture des groupes** : l'API officielle Meta Cloud (déjà intégrée,
  `whatsapp_service.py` — envoi tickets/rappels) ne supporte PAS les groupes.
  Il faut une librairie non officielle émulant WhatsApp Web :
  **Evolution API** (conteneur Docker, REST API) ou Baileys / whatsapp-web.js.
- **Matching** : le bot envoie le texte brut du message à un endpoint Django
  dédié (`produits/vitrine_match/?q=...`, auth par token) qui score les tokens
  contre les produits `is_public` (normalisation accents/casse, seuil de
  confiance) et retourne {nom canonique, prix public, dispo}.
- **Réponse** : « ✅ Disponible chez Pharmacie X : Augmentin 1g — 2500 F ».
  Variante prudente : suggestion envoyée en privé au pharmacien qui valide.

### Sécurités prévues
- Jamais la quantité exacte — juste disponible/rupture (ou « stock limité »).
- Cooldown anti-spam (1 réponse/produit/groupe/heure), whitelist de groupes,
  seuil de confiance minimum avant de répondre.

### Points de vigilance
- **Contre les ToS WhatsApp** → risque de ban. Utiliser un **numéro dédié** au
  bot, pas la ligne principale de la pharmacie.
- Session multi-device à maintenir (pairing QR, reconnections).
- Faux positifs de matching = réponses embarrassantes dans un groupe pro.
- Aspect réglementaire : groupe B2B pharmaciens OK, ne pas transformer en
  pub médicaments grand public.

### Statut
Faisabilité confirmée 2026-11-30. L'utilisateur reviendra dessus —
estimation : endpoint + matching ~1 j, bot Evolution API = service Docker
séparé à configurer.
