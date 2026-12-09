# Déploiement — Render (service) et Supabase (base), Vercel (repli)

Le site est un projet Next.js 15 (App Router) qui parle à une base PostgreSQL
standard par `pg`. Il tourne sans changement de code sur Render (processus
Node) et sur Vercel (fonctions Node), avec une base PostgreSQL chez n'importe
quel fournisseur. Le schéma de la base est appliqué automatiquement au premier
accès ; il n'y a aucune migration à lancer.

**Hébergeur du service retenu le 18/09/2026 (question 8, choix a) : Render**,
région Francfort. **Base retenue le 18/09/2026 : Supabase** (PostgreSQL
managé), à la demande du pharmacien responsable, jointe **en IPv4** par le
pooler de session de Supabase : voir « Supabase (base) » ci-dessous. Le
statut opposable du dispositif (question 7, choix b) écarte les plans
gratuits pour la mise en service. Vercel reste documenté comme solution de
repli, non retenue. L'accord de la DSI et l'avis du DPO restent à obtenir
avant la mise en service : voir « Mise en service » ci-dessous et
`docs/RGPD.md`.

Avec une base, tout le site exige un code de rôle (`middleware.ts`,
décision du 18/09/2026, question 13) : seules `/connexion`,
`/donnees-personnelles` et `/api/sante` restent publiques, ce qui laisse le
contrôle de santé de Render fonctionner. Sans base, le site fonctionne en
**mode ouvert** : contenu consultable, contrôle d'accès inactif, écrans
d'administration remplacés par la marche à suivre. Cet état est signalé sur
la page de connexion et doit être levé avant tout usage du dispositif comme
preuve.

## Variables d'environnement

| Variable | Obligatoire | Rôle |
|---|---|---|
| `DATABASE_URL` | oui (hors mode ouvert) | chaîne PostgreSQL ; avec Supabase, la chaîne « Session pooler » (port 5432, utilisateur `postgres.<ref>`, hôte `*.pooler.supabase.com`) ; `POSTGRES_URL` (Vercel) est lue en repli |
| `DATABASE_IP` | non | famille d'adresses pour joindre la base : `4` (défaut), `6`, `auto` ; en `4`, l'hôte est résolu en IPv4 seulement, à chaque connexion, et un hôte sans adresse IPv4 échoue avec un message explicite |
| `ADMIN_INITIAL` | non | code du premier administrateur (`XXXXX-XXXXX`). Aucun bouton public ne crée ce compte (19/09/2026) : poser la variable, entrer ce code, créer ses propres codes, révoquer celui-ci, puis **supprimer la variable**. Sans effet s'il existe déjà un administrateur actif |
| `AUTH_SECRET` | oui | signature des sessions et des sceaux de résultats, ≥ 32 caractères (`openssl rand -base64 32`) |
| `BASE_ATTENDUE` | non | `service` ou `essai` : étiquette d'instance attendue de la base (question 23). Absente et base sans étiquette : aucun contrôle. Une base étiquetée n'est servie qu'à l'environnement qui la réclame |
| `DATABASE_SSL` | non | `disable` (défaut sur hôte local), `require` (défaut ailleurs : chiffre sans vérifier l'autorité), `verify` (+ `DATABASE_SSL_CA` ou `DATABASE_SSL_CA_FILE`, certificat de l'autorité de Supabase) |
| `DATABASE_POOL_MAX` | non | connexions simultanées, 5 par défaut ; 3 avec le pooler de session |
| `BLOB_READ_WRITE_TOKEN` | non | Vercel Blob pour les documents ; sans lui, les fichiers vont en base (15 Mo max). Les adresses Blob sont publiques : incompatible avec la réserve des documents aux sessions (question 13), à laisser vide |
| `CONSERVATION_RAPPORTS` | non | `aucune` (défaut du code) ou `pseudonyme` (rapports enregistrés sous le seul numéro d'anonymisation, sans nom). **`pseudonyme` en production depuis le 19/09/2026**, vu avec le DPO ; `aucune` désactive rapports, visas et identifiants d'agents — voir `docs/RGPD.md` |
| `RAPPORTS_CONSERVATION_MOIS` | non | durée annoncée sur les rapports enregistrés |
| `PROCEDURE_HABILITATION` | non | référence de la procédure interne portée sur les écrans et les rapports (preuve opposable de l'étape 2) ; vide = marqueur `[à compléter]` |
| `MISE_EN_SERVICE` | non | date (AAAA-MM-JJ) de mise en service comme preuve ; absente = phase d'essai, mention « Phase d'essai — ne vaut pas preuve » sur les écrans et les rapports ; renseignée, même à venir, tout rapport émis est scellé « en service » (question 158) |

Changer `AUTH_SECRET` déconnecte toutes les sessions et invalide les sceaux
des résultats non encore émis (ceux tenus en mémoire des onglets ouverts) ;
les rapports déjà enregistrés ne sont pas affectés (leur empreinte est un
SHA-256, pas un HMAC). Depuis la décision du 18/09/2026 (question 16, choix b), une session est
aussi fermée dès que son code d'accès est révoqué ou supprimé ; le premier
déploiement de cette version ferme une fois les sessions ouvertes avant elle.

## Supabase (base)

**Pourquoi IPv4.** L'hôte de connexion directe d'un projet Supabase
(`db.<ref>.supabase.co`, port 5432) ne porte qu'une adresse IPv6, sauf
option payante « IPv4 address » `[à vérifier]`. Mesuré le 19/09/2026 sur le
projet de l'établissement : cet hôte ne publie **aucun enregistrement A**
(`ENODATA`) et un seul `AAAA` ; l'hôte d'API `<ref>.supabase.co`, lui, est
bien en IPv4, mais il ne sert que l'API REST, pas PostgreSQL. Render ne sort pas en IPv6
`[à vérifier]` : depuis le service, cet hôte est injoignable (`ENETUNREACH`
sur une adresse IPv6). Le **pooler de session** de Supabase (Supavisor,
hôte `aws-<n>-<région>.pooler.supabase.com`, port 5432, utilisateur
`postgres.<ref>`) est joignable en IPv4, et une connexion y vaut une
connexion directe : c'est lui que `DATABASE_URL` désigne. Le code impose la
famille IPv4 (`DATABASE_IP=4` par défaut, `lib/reseau.ts`) : l'hôte est
résolu en IPv4 à chaque connexion, jamais figé, et un hôte sans adresse IPv4
échoue avec un message qui le dit. Le pooler de transaction (port 6543)
n'est pas retenu : conçu pour les fonctions éphémères, il ne conserve pas
l'état de session ; le service est un processus persistant.

**Créer le projet.**

1. Sur supabase.com : nouveau projet dans l'organisation de l'établissement,
   région **Union européenne** (Francfort, `eu-central-1`, comme le service) ;
   mot de passe de base fort, conservé dans le coffre de la DSI. Le projet de
   l'établissement, ouvert avant cette note, est en `eu-west-1` (Irlande) :
   Union européenne, donc conforme au registre RGPD, mais pas la région du
   service. L'écart coûte un aller-retour réseau de plus à chaque requête
   `[à vérifier]` ; il est accepté — la région d'un projet Supabase ne se
   change pas après coup `[à vérifier]`, il faudrait recréer et migrer.
2. Tableau de bord → **Connect** → **Session pooler** : copier l'URI et y
   remplacer `[YOUR-PASSWORD]` (caractères spéciaux encodés : `@` devient
   `%40`). `[à vérifier]` l'intitulé exact de l'onglet et le nom d'hôte, la
   documentation de Supabase n'étant pas joignable depuis l'environnement de
   travail.
3. **API de données à couper.** Supabase expose par défaut le schéma `public`
   par une API REST (PostgREST) avec une clé « anon » conçue pour être
   publique. Le site n'utilise ni l'une ni l'autre. Le schéma active la
   sécurité au niveau des lignes (RLS) sur chaque table, sans politique, et
   retire les droits des rôles de l'API (`anon`, `authenticated`) : les tables
   sont inaccessibles par l'API même si la clé circule. En plus, dans le
   tableau de bord, **Project Settings → Data API** : retirer `public` des
   schémas exposés, ou désactiver l'API (`[à vérifier]` l'intitulé). Le site
   se connecte avec le rôle `postgres` de l'URI, propriétaire des tables qu'il
   crée, qui n'est pas soumis à RLS ; un autre rôle ne verrait aucune ligne.
4. **TLS.** Voir « Chiffrement de la liaison » ci-dessous : constater avant
   d'exiger.

### Chiffrement de la liaison avec la base

Trois degrés, du plus faible au plus fort. Chacun a été **mesuré** le
19/09/2026 contre un PostgreSQL 16 local en TLS, pas seulement lu dans une
documentation :

| Réglage | Ce que cela fait | `base_tls` dans `/api/sante` |
|---|---|---|
| `DATABASE_SSL=disable` | liaison en clair | `absent` |
| `DATABASE_SSL=require` | chiffre, **ne vérifie pas** à qui l'on parle | `TLSv1.3` |
| `DATABASE_SSL=verify` + autorité | chiffre **et** authentifie le serveur | `TLSv1.3` |
| `DATABASE_SSL=verify` sans l'autorité | refuse de se connecter | base `injoignable`, `base_erreur: DEPTH_ZERO_SELF_SIGNED_CERT` |

La dernière ligne est la preuve que `verify` n'est pas un placebo : privé du
certificat de l'autorité, le service refuse la connexion au lieu de
l'accepter en silence.

`base_tls` est constaté sur **notre propre flux** à l'ouverture de chaque
connexion du pool (`lib/reseau.ts`, `protocoleTls`), et non lu dans la vue
`pg_stat_ssl` : la base est jointe par le pooler de session, et cette vue
décrirait la connexion du pooler vers PostgreSQL, pas la nôtre vers le
pooler.

**Ordre des opérations — l'inverse coupe le service de sa base.**

1. Lire `/api/sante`. Si `base_tls` vaut `TLSv1.3` (ou une autre version),
   la liaison est déjà chiffrée : l'interrupteur de Supabase ne changera rien
   pour le service. S'il vaut `absent`, poser `DATABASE_SSL=require` sur
   Render, attendre le redéploiement, relire.
2. Alors seulement, Supabase → Project Settings → Database → SSL
   configuration → **« Enforce SSL on incoming connections »**
   (`[à vérifier]` disponibilité selon le plan). Relire `/api/sante` : la base
   doit rester `joignable`. Sinon, désactiver l'interrupteur — il se retire
   aussi vite qu'il se pose.
3. **Reporté (décision du 19/09/2026, choix a)** — seul degré qui protège
   d'un interlocuteur substitué : `verify`. Télécharger le certificat de l'autorité (même écran, « Download
   certificate »), le coller dans `DATABASE_SSL_CA` sur Render — ou le
   déposer et pointer `DATABASE_SSL_CA_FILE` —, puis `DATABASE_SSL=verify`.
   `[à vérifier]` que ce certificat couvre bien l'hôte du pooler et pas
   seulement l'hôte direct : si ce n'est pas le cas, le service perd sa base
   au redéploiement. C'est ce risque qui fait reporter l'étape : à faire sur
   un créneau où une bascule en arrière est possible, avant la mise en
   service, jamais juste avant une session d'évaluation.

Ce que chaque degré protège : `require` empêche de lire la liaison ;
`verify` empêche en plus de se faire passer pour la base. Entre les deux, la
différence porte sur un attaquant capable de détourner le trafic entre Render
et Supabase — pas sur un simple écouteur.

**Brancher le service.** Tableau de bord Render → service `pharmatechx` →
Environment :

- `DATABASE_URL` : URI du pooler de session ;
- `AUTH_SECRET` : 32 caractères au moins (`openssl rand -base64 32`, ou la
  valeur générée par Render). **Sans lui, aucune session ne s'ouvre** : le
  site répond, mais aucun code d'accès ne fonctionne ;
- `DATABASE_SSL` : `require`, ou supprimer la variable (défaut pour un hôte
  non local) ; `disable`, posé pour la base interne de Render, ne convient
  plus ;
- `DATABASE_IP` : `4` (défaut du code ; le poser rend le choix visible) ;
- `DATABASE_POOL_MAX` : `3` ;
- `CONSERVATION_RAPPORTS` : `pseudonyme` (19/09/2026, vu avec le DPO) —
  identifiants d'agents, rapports enregistrés et circuit de visas n'existent
  qu'en `pseudonyme` (question 6) ; `aucune` les désactive tous ;
- `MISE_EN_SERVICE`, `PROCEDURE_HABILITATION`, `BASE_ATTENDUE` : vides en
  phase d'essai (voir « Mise en service »).

> **Un service créé à la main ne reçoit aucune variable du blueprint.**
> `render.yaml` ne s'applique qu'à un service créé ou mis à jour par
> « Apply » ; le service en ligne a été créé à la main le 18/09/2026. Sa
> signature dans `/api/sante` : `base: "non-configuree"` **et**
> `secret: "absent"` — constatée le 19/09/2026. Conséquences, à connaître :
> sans base, le filtre d'entrée **laisse tout le site ouvert** (il ne garde
> que si une base est configurée), aucun code d'accès n'existe, et les écrans
> d'administration affichent « Base de données non branchée ». Ce n'est pas
> une panne du site : ce sont les variables qui manquent.

Enregistrer : Render redéploie. Puis `/api/sante` doit répondre
`base: "joignable"`, `base_ip: "4"`, `base_erreur: null`. En cas d'échec,
`base_erreur` donne le code : `ENOTFOUND` = hôte sans adresse IPv4 (URI de
connexion directe au lieu du pooler), `28P01` = mot de passe, `ECONNREFUSED`,
`ETIMEDOUT` ou `DELAI_CONNEXION` = projet en pause ou port faux, `3D000` = nom
de base, `SSL_NON_SUPPORTE` = le serveur refuse TLS (`[à vérifier]` le réglage
SSL du pooler ; ne pas passer `DATABASE_SSL` à `disable` sur l'internet public).

**Le cas `28P01`.** Il ne survient qu'après une connexion établie : l'hôte, le
port, l'utilisateur et le nom de base sont donc justes, et seul le mot de passe
est en cause. Trois pièges, dans cet ordre de fréquence : un **caractère
spécial non encodé** — `#` et `?` tronquent la chaîne en silence, `@` et `/`
la coupent, `%` mal suivi fausse le décodage ; un **espace ou un saut de ligne**
collé au début ou à la fin de la valeur ; un mot de passe **antérieur à une
réinitialisation**. Le plus sûr est un mot de passe **alphanumérique** d'au
moins 24 caractères : aucun encodage n'est alors nécessaire, et l'entropie
dépasse encore 140 bits (62²⁴ ≈ 2¹⁴³).

## Amorçage du premier administrateur

Il n'existe **aucun bouton public** pour créer le premier administrateur
(décision du 19/09/2026). La page `/connexion` est ouverte à tous — le filtre
d'entrée l'exclut de la garde — et un bouton d'amorçage y offrait le rôle
d'administrateur au premier venu pendant toute la fenêtre séparant le
branchement de la base de la création du compte. Sur un dispositif destiné à
devenir opposable, cette porte dérobée n'était pas tenable.

L'amorçage est donc côté hébergeur, où seul l'exploitant entre :

1. poser `ADMIN_INITIAL` = un code au format `XXXXX-XXXXX` (dix caractères,
   l'alphabet exclut 0/O et 1/I/l) dans le tableau de bord ;
2. enregistrer : le service redéploie, et au premier accès à la base le code
   est haché (scrypt, sel par code) et inscrit comme « Administrateur
   initial ». L'opération est journalisée sous le rôle `systeme` ;
3. entrer ce code sur `/connexion` ;
4. créer ses propres codes de fonction, révoquer « Administrateur initial » ;
5. **supprimer la variable** `ADMIN_INITIAL`.

Deux garde-fous : l'insertion n'a lieu que s'il n'existe **aucun
administrateur actif**, donc laisser la variable en place ne crée pas de
second compte ; et elle se fait dans la transaction du schéma, sous le verrou
consultatif, donc deux instances qui démarrent ensemble n'en créent qu'un.
Conséquence à connaître : si l'unique administrateur est désactivé et que la
variable est encore posée, un redémarrage en recrée un — raison de plus pour
la supprimer.

**Reprendre les données de la base Render** (facultatif : en phase d'essai,
repartir d'une base vide est possible, le schéma se recrée au premier accès
et l'administrateur initial naît d'`ADMIN_INITIAL`). Depuis un poste avec
`pg_dump` et `pg_restore` (version 16 ou plus, réseau IPv4) :

```bash
# 1. exporter depuis Render (chaîne externe de la base Render, TLS requis)
pg_dump "$RENDER_EXTERNE" --format=custom --no-owner --no-privileges --file=formation_render.dump
# 2. restaurer dans Supabase par le pooler de session (jamais le port 6543)
pg_restore --no-owner --no-privileges --schema=public --dbname="$SUPABASE_SESSION" formation_render.dump
```

`--no-owner` : le rôle change (`formation` chez Render, `postgres` chez
Supabase). Le schéma se réapplique au premier accès, RLS comprise. Vérifier
depuis l'administration (banque, `/admin/rapports`, journal) avant de
supprimer la base Render.

**Plan gratuit.** État au 18/09/2026 (phase d'essai). Connu au 18/09/2026 et
non vérifiable depuis l'environnement de travail, `[à vérifier]` sur
supabase.com/pricing : un projet gratuit est **mis en pause après une
semaine sans activité** et ne repart que par le tableau de bord (« Restore
project »), alors que le service Render se réveille seul ; à la reprise, le
site répond `base: "injoignable"` (503), affiche des erreurs et un
déploiement Render échoue tant que le projet n'est pas restauré ; **aucune
sauvegarde** automatique ; base limitée à 500 Mo ; deux projets gratuits par
organisation ; sort d'un projet longtemps en pause `[à vérifier]` (délai de
restauration, suppression). Un `pg_dump` dès que du contenu compte, et le
plan Pro (sauvegardes quotidiennes `[à vérifier]`) avant la mise en service.

**Supprimer la base Render** une fois la migration vérifiée : tableau de
bord Render → base → Delete. La base gratuite de Render est de toute façon à
durée limitée `[à vérifier]`.

## Render (service)

**Service en ligne : <https://pharmatechx.onrender.com>**, créé à la main le
18/09/2026 (hors blueprint). Le dépôt porte deux branches depuis le
18/09/2026 (question 21, choix c) : la branche de travail
(`claude/relaxed-brahmagupta-hktyk5`), où tout se développe et se vérifie, et
`production`, qui porte la version en service — voir « Branche de production
et version en service » ci-dessous.

À vérifier dans le tableau de bord Render, et à consigner :

1. **Plan du service** : payant avant la mise en service (voir « Plans »
   ci-dessous) ; région Francfort.
2. **Base** : `DATABASE_URL` = chaîne du pooler de session Supabase ;
   `DATABASE_SSL=require` ; `DATABASE_IP=4` ; `DATABASE_POOL_MAX` petit.
3. **Variables** : `AUTH_SECRET` (≥ 32 caractères), `NODE_ENV=production`,
   `CONSERVATION_RAPPORTS`, `PROCEDURE_HABILITATION` — voir « Mise en
   service ».
4. **Contrôle de santé** : `healthCheckPath` = `/api/sante` ; auto-déploiement
   sur la branche voulue. Le contrôle répond 503 quand la base est
   injoignable (projet Supabase en pause) : Render tient alors le service
   pour défaillant, `[à vérifier]` les conséquences (redémarrages,
   déploiement refusé).
5. `https://pharmatechx.onrender.com/api/sante` : `base: "joignable"`,
   `base_ip: "4"`, `secret: "defini"`, `conservation` attendue, `commit` =
   commit déployé.
6. **Administrateur initial** : poser `ADMIN_INITIAL` (format `XXXXX-XXXXX`,
   dix caractères sans 0/O/1/I/l), enregistrer — Render redéploie —, puis
   entrer ce code sur `/connexion`. Créer ensuite ses propres codes, révoquer
   celui-ci et **supprimer la variable**. Aucun bouton public ne crée cet
   accès : voir « Amorçage » ci-dessous.

Pour recréer le service à partir du blueprint : **New → Blueprint** sur le
dépôt ; Render lit `render.yaml` (service `pharmatechx` seul, Francfort,
`AUTH_SECRET` généré, `DATABASE_URL` demandée à l'application du blueprint) ;
`[à vérifier]` le comportement de Render si un service du même nom existe
déjà (doublon ou refus).

**Branche de production et version en service** (question 21, choix c, du
18/09/2026). Render ne déploie qu'une branche. `production` porte la version
en service, la branche de travail porte tout le reste. Une mise en service se
fait en trois gestes, à consigner au dossier qualité :

```bash
git checkout production
git merge --no-ff claude/relaxed-brahmagupta-hktyk5 -m "Mise en service vN"
git tag -a vN -m "Mise en service du JJ/MM/AAAA"   # N = 1 à la première
git push -u origin production && git push origin vN
```

Créée le 18/09/2026 au commit de la branche de travail, `production` ne porte
encore aucune version en service : la première étiquette sera `v1`, à la
première mise en service.

L'étiquette fixe dans le dépôt ce qui était en service et depuis quand : un
rapport contesté se relit avec le code exact qui l'a produit (`git checkout
vN`), sans dépendre de l'historique des déploiements de l'hébergeur.
`/api/sante` renvoie le commit et la branche déployés (`RENDER_GIT_COMMIT`,
`RENDER_GIT_BRANCH`) ; `git tag --points-at <commit>` donne l'étiquette
correspondante. À consigner à chaque mise en service : date, étiquette,
commit.

**Le réglage de l'hébergeur reste à faire, et seulement à la mise en
service** : tableau de bord Render → service `pharmatechx` → Settings →
branche déployée = `production` (`[à vérifier]` le libellé exact du réglage,
la documentation de Render n'étant pas joignable depuis l'environnement de
travail). Tant qu'il n'est pas changé, c'est la branche de travail qui est en
ligne et le site suit chaque poussée : c'est ce qu'il faut pendant la phase
d'essai. Une fois changé, le site en ligne ne bouge plus qu'aux mises en
service, et la branche de travail ne se vérifie plus qu'en local — un second
service Render pour l'essai coûterait un second plan payant.

**L'étiquette de version ne dit rien de la base : celle-ci porte la sienne**
(question 23, choix b, du 18/09/2026). Le schéma s'applique de lui-même au
premier accès (`lib/schema.ts`) et il ne fait pas qu'ajouter : trois
instructions retirent des colonnes. Une version d'essai branchée sur la base
en service la ferait évoluer sans retour possible, et y écrirait ses rapports
d'essai, au milieu de ceux qui valent preuve.

La base porte donc une étiquette — table `parametres`, clé `instance`,
valeur `service` ou `essai` — et l'environnement déclare celle qu'il attend
(`BASE_ATTENDUE`). La règle est dirigée par l'étiquette inscrite, non par la
présence de la variable :

| Étiquette de la base | Environnement | Effet |
|---|---|---|
| aucune | ne déclare rien | rien n'est vérifié — développement local |
| aucune | `essai` ou `service` | l'étiquette s'inscrit au premier accès |
| `service` ou `essai` | la même | la base est servie |
| `service` ou `essai` | rien, ou une autre | **refus** |

Refus : le schéma n'est pas appliqué, aucune requête n'aboutit, le journal du
service porte `[base] refus d'instance : …`, et `/api/sante` répond 503 avec
`base: "refusee"`, `base_instance` et `base_refus`. Le contrôle de santé
échoue donc comme pour une base injoignable — `[à vérifier]` les conséquences
côté Render (point 4 plus haut). L'écran de connexion, lui, s'affiche encore :
il ne touche pas à la base ; toute action qui l'exige échoue.

**À la mise en service.** La base est aujourd'hui sans étiquette et le
service ne déclare rien : le contrôle est inactif, et il n'y a rien à
protéger. Poser `BASE_ATTENDUE=service` dans le tableau de bord au moment de
la mise en service suffit — l'étiquette s'inscrit au premier accès, et la
base n'est plus servie qu'à un environnement qui la réclame. Pour rétiqueter
une base déjà marquée (une base d'essai devenue base en service) :

```sql
UPDATE parametres SET valeur = to_jsonb('service'::text), modifie_par = 'mise en service'
 WHERE cle = 'instance';
```

Vérifier une fois : `/api/sante` doit donner `base_instance: "service"` et
`base_refus: null`.

**Plans.** Le blueprint demande le plus petit plan payant connu au
18/09/2026 (`starter`). La documentation de Render n'était pas joignable
depuis l'environnement de travail : `[à vérifier]` l'identifiant et le
contenu du plan (mise en veille absente) sur render.com au moment du
déploiement. Un identifiant inconnu est refusé par Render à « Apply ». Le
plan gratuit est exclu pour un dispositif qui sert de preuve : mise en
veille après inactivité.

**État au 18/09/2026.** Service Render et base Supabase sur les plans
gratuits : le site est en phase d'essai (`MISE_EN_SERVICE` absente), et
chaque écran et chaque rapport le dit. Exporter un `pg_dump` dès que du
contenu compte, et passer service et base sur plan payant avant la mise en
service.

**Réseau et TLS.** La base est hors du réseau de Render : TLS requis
(`DATABASE_SSL=require`, ou `verify` avec le certificat de Supabase), famille
IPv4 imposée (`DATABASE_IP=4`). Le service est servi en HTTPS par Render ;
un nom de domaine de l'établissement se déclare dans le tableau de bord
(enregistrement DNS à demander à la DSI). Restreindre l'accès à la base aux
adresses sortantes du service : Render publie les adresses sortantes d'un
service (« Outbound IPs ») et Supabase accepte une liste d'adresses
autorisées (« Network restrictions »), `[à vérifier]` l'un et l'autre, et la
disponibilité selon le plan.

**En-têtes de sécurité.** Toute réponse du service porte
`Content-Security-Policy: frame-ancestors 'self'` et
`X-Frame-Options: SAMEORIGIN` : aucun autre site ne peut enfermer une page
dans une iframe pour détourner un clic (révocation d'un code, visa d'un
rapport). `X-Powered-By` est retiré : la pile technique n'est plus annoncée.
Rien à régler dans le tableau de bord — c'est `next.config.ts`. À vérifier
après un déploiement :

```bash
curl -sSD - -o /dev/null https://pharmatechx.onrender.com/connexion \
  | grep -Ei 'x-powered-by|content-security-policy|x-frame-options'
# attendu : les deux en-têtes de cadrage, et aucune ligne x-powered-by
```

Les en-têtes ajoutés par le mandataire de Render (`Server`, identifiants de
requête) ne sont pas de notre ressort : `[à vérifier]` s'ils se désactivent
dans le tableau de bord. La politique ne couvre que l'encadrement : elle ne
déclare ni `script-src` ni `style-src`, donc ne protège pas de l'injection de
script — chantier à part, `[à préciser]`.

**Source de temps.** Les dates des rapports sont celles de l'horloge du
serveur. `/api/sante` renvoie `horloge` (ISO 8601, UTC) : la comparer à une
horloge de référence de l'établissement avant la mise en service, puis
périodiquement, et consigner l'écart. La source de temps de l'infrastructure
de Render est `[à vérifier]`.

## Mise en service comme preuve

À dérouler dans l'ordre, et à consigner au dossier qualité avec la date et le
commit déployé (`commit` dans `/api/sante`, ou `git rev-parse HEAD`) :

1. **DPO** : fiche de registre et texte d'information validés (`docs/RGPD.md`),
   base légale arrêtée, contrats de sous-traitance de Render et de Supabase
   et mécanismes de transfert vérifiés.
   Depuis le 09/12/2026 (lot 4, question 110) : avis du DPO sur l'écran
   « Tests » de l'administration (liste de tous les tests de tous les agents,
   entraînements compris, finalité 4) et correction avec lui de la ligne
   « Données jamais traitées » de `docs/RGPD.md`, avant sa mise en service.
2. **DSI** : accord sur l'hébergement externe (service chez Render, base chez
   Supabase), nom de domaine, accès depuis le réseau de l'établissement,
   restriction des adresses sortantes, responsable des sauvegardes.
3. **Service et base** sur plans payants, `/api/sante` joignable
   (`base_ip: "4"`), `commit` égal à la version validée, `horloge` comparée
   à une référence.
4. **Variables** : `CONSERVATION_RAPPORTS=pseudonyme`, `PROCEDURE_HABILITATION`
   renseignée (le marqueur `[à compléter]` disparaît des écrans et des
   rapports), `RAPPORTS_CONSERVATION_MOIS` si une durée est annoncée,
   `BASE_ATTENDUE=service` (étiquette d'instance : `/api/sante` doit ensuite
   donner `base_instance: "service"`), et branche déployée mise sur
   `production`.
5. **Présentation** — **fait le 19/09/2026, rien à reprendre ici** (question
   41, choix a, qui remplace la question 24, choix b). L'emblème du logo
   « Pharmacotechnie — unité de production des chimiothérapies » sert déjà
   d'en-tête au site, d'en-tête au rapport A4 et d'icône d'onglet, servi par
   `public/pharmaco-web.png` (192 px, 15 Ko) et `public/pharmaco-icone.png`
   (180 px). Le logo complet — emblème et signature typographique —
   reste déposé en `public/pharmaco-logo.jpg` (700 × 957), source et
   référence ; il n'entre dans aucun rendu. Ne pas reposer la question à la
   mise en service : le changement a eu lieu en phase d'essai, et le repère
   de version est l'étiquette `vN` de la mise en service elle-même.
6. **Comptes** : administrateur initial créé par `ADMIN_INITIAL` — variable
   supprimée aussitôt après — puis remplacé par des codes
   nominaux de fonction (jamais des noms), codes tuteur, signature du
   pharmacien déposée, identifiants d'agents créés et correspondance tenue hors
   du site (modèle : `docs/modeles/table-correspondance-agents.xlsx`,
   question 83).
7. **Sauvegarde** : un `pg_dump` réalisé par le pooler de session et restauré
   sur une base locale avant le premier rapport réel, puis un essai annuel
   (question 32 ; voir ci-dessous).
8. **Procédure interne** publiée, qui décrit le dispositif, le visa par clic,
   la signature incrustée, la correspondance des identifiants, la purge
   manuelle, la conservation, et le classement au dossier d'habilitation du
   rapport A4 **avec son paquet d'archivage** (question 33, choix b).
9. **Mise en service prononcée** : poser `MISE_EN_SERVICE` à sa date
   (AAAA-MM-JJ). **Renseigner la date vaut mise en service** (question 158,
   choix c, 09/12/2026) : dès qu'elle est posée, tout rapport émis est scellé
   « en service », quel que soit le jour d'émission, même si la date est à
   venir ; la phase d'essai se fait donc **sans date renseignée**, et la date
   ne se pose qu'au jour de la mise en service. La mention « Phase d'essai —
   ne vaut pas preuve » disparaît des écrans et des rapports, remplacée par
   « en service depuis le … » ; `/api/sante` renvoie la date. Les rapports
   émis pendant la phase d'essai restent marqués « phase d'essai » à
   l'impression : ils ne valent pas preuve. Ce statut est scellé à l'émission
   dans la colonne `rapports.mise_en_service` (question 136), ajoutée par la
   migration au démarrage, et le registre CSV et le JSON du paquet le portent
   (question 161). Un rapport émis avant ce scellement (colonne vide) garde la
   règle d'alors (question 165, choix a) : son statut se déduit au rendu de sa
   date d'émission comparée au jour de `MISE_EN_SERVICE`, sans écriture en
   base.
   Le lot 4 (09/12/2026, question 133) ajoute de même, au démarrage, l'index
   `rapports_emis` (`CREATE INDEX IF NOT EXISTS`, aucune ligne réécrite), qui
   sert les pages de la liste des rapports.

## Vercel (repli, non retenu)

1. Importer le dépôt sur vercel.com (framework détecté : Next.js).
2. **Settings → Environment Variables** : `DATABASE_URL` vers la base Supabase
   (pooler de session) et `AUTH_SECRET`. Ou **Storage → Create Database →
   Postgres** (Neon) → *Connect to project* : `POSTGRES_URL` est posée
   automatiquement.
3. Facultatif : **Storage → Blob** → *Connect* pour les documents
   (`BLOB_READ_WRITE_TOKEN`). Sans Blob, les fichiers vont en base.
4. Redéployer avec `ADMIN_INITIAL` posée, puis entrer ce code sur
   `/connexion` et supprimer la variable.

Le fichier `render.yaml` est ignoré par Vercel. Aucun `vercel.json` n'est
nécessaire.

## En local

```bash
cp .env.example .env         # renseigner DATABASE_URL et AUTH_SECRET
npm install
npm run dev                  # http://localhost:3000
npm run verifier             # typecheck + lint + tests unitaires
```

Une base locale : `docker run -e POSTGRES_USER=formation -e POSTGRES_PASSWORD=formation -e POSTGRES_DB=formation -p 5432:5432 postgres:16`
puis `DATABASE_URL=postgres://formation:formation@localhost:5432/formation`.

## Sauvegarde et restauration

Tout l'état du site est dans la base (codes hachés, banque de questions,
images, documents si stockés en base, rapports et visas, journal). Deux
niveaux :

- **Sauvegardes de Supabase** sur le plan Pro : quotidiennes, rétention
  `[à vérifier]` ; aucune sur le plan gratuit `[à vérifier]` ; elles restent
  chez l'hébergeur.
- **`pg_dump` conservé dans l'établissement**, depuis un poste de la DSI,
  avec la chaîne du pooler de session (port 5432, jamais 6543 ; TLS) :

  ```bash
  pg_dump "$DATABASE_URL" --format=custom --no-owner --no-privileges --file="formation_$(date +%F).dump"
  # essai de restauration sur une base locale vide
  pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DATABASE_URL_LOCALE" formation_2026-09-18.dump
  ```

  Le fichier contient des données pseudonymisées d'agents : il se conserve
  sur un support de l'établissement, à accès restreint, pour la durée de
  conservation des rapports.

**Ce que la sauvegarde protège** (décision du 19/09/2026, question 32) : la
pièce de référence est **le rapport visé, classé au dossier d'habilitation**,
non la base. La base est l'outil de travail : le registre, le suivi par agent
et la banque de questions. La sauvegarde protège donc la continuité du
service et la traçabilité d'ensemble, pas la preuve elle-même, qui vit au
dossier.

Le régime retenu suit de là : les **sauvegardes quotidiennes du plan Pro**
`[à vérifier]`, plus un **`pg_dump` conservé dans l'établissement avant
chaque mise en service**, c'est-à-dire à chaque version étiquetée. Essai de
restauration **annuel**, en plus de celui qui précède le premier rapport
réel. Responsable du dépôt et support de conservation : `[à préciser]`.

Réserve à connaître : le rapport imprimé porte son numéro et son empreinte,
mais recalculer cette empreinte suppose le résultat scellé, qui vit en base
ou dans le paquet d'archivage (JSON). Sans l'un ni l'autre, le document
classé vaut par ses visas, non par une vérification cryptographique.

Avec Vercel Blob, les fichiers déposés seraient à sauvegarder à part.

## Mise à jour

Chaque push sur la branche déployée reconstruit le site. Le schéma est
idempotent : une nouvelle version ajoute ses tables au premier accès. Une
migration destructive (renommer, supprimer une colonne) n'est pas prévue et se
ferait par un script à part, documenté dans `lib/schema.ts`.

**Correctif React #35494** (23/09/2026, `docs/DECISIONS.md`, « Erreur
d'hydratation #418 »). `npm ci` le pose dans le React de Next
(`postinstall`), et `npm run build` échoue si le code servi au navigateur ne
le porte pas ; un build échoué laisse la version précédente en ligne (Render,
« How Render handles deploy failures »,
<https://render.com/articles/how-render-handles-deploy-failures>). Selon le
message du journal de build :
- « Build refusé, correctif React #35494 » : cache de build périmé.
  Relancer en effaçant le cache de build (bouton « Clear Build Cache and
  Deploy » d'après le journal des modifications de Render ; emplacement et
  libellé exacts `[à vérifier]` dans le tableau de bord) ;
- « correctif React #35494 NON appliqué » : la version de Next a changé ;
  suivre la décision (à Next 16, le correctif est inclus et le script se
  retire).
