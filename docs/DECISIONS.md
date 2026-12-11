# Journal d'intégration — squelette avant déploiement (18/09/2026)

Ce document prolonge le « Journal d'intégration » de `docs/PASSATION-DESIGN.md`.
Il dit ce qui a été repris, d'où, et ce qui a été écarté et pourquoi.

## Repris du Lecteur QIM · QCM (dépôt `Quiz-Flore`)

| Fonction | Ce qui est repris | Où |
|---|---|---|
| Formats QIM / QCM / **schéma à compléter** | le format `SCH` : légendes à écrire de mémoire, repères et caches en % de l'image, barème 1 pt max · ±1/n · plancher 0 | `content/schema.ts`, `content/types.ts` |
| Comparaison des légendes | normalisation (accents, casse, tirets, articles), variantes après « \| » | `content/schema.ts` |
| Éditeur de schéma | clic pour poser, glisser pour déplacer, flèches au clavier, caches réglables, aperçu apprenant | `components/EditeurSchema.tsx` |
| Dépôt en deux temps | texte collé ou fichier (.txt, .md, .docx natif, .json), analyse sans IA, aperçu, ajout au statut « à vérifier » | `lib/import-questions.ts`, `lib/docx.ts`, `components/ImportQuestions.tsx` |
| Statuts | `a_verifier` (hors tirage) → `valide` → `retire` ; l'arbitre est un tuteur ou un administrateur | `content/banque-db.ts` |
| Images en base | PNG/JPEG, type réel lu dans les octets, dimensions lues dans l'entête, 2 Mo max, nettoyage des orphelines après 7 jours | `lib/images.ts` |
| Signalements | motif fermé + note libre, sans identité ; arbitrage depuis l'administration | `app/api/signalement/route.ts`, `app/admin/signalements` |
| Sécurité | limiteur d'échecs de connexion (en base, adresse hachée), cookie signé | `lib/limiteur.ts`, `lib/auth.ts` |
| Portabilité Render | `pg` + `DATABASE_URL` + `DATABASE_SSL`, `render.yaml`, page de santé | `lib/db.ts`, `render.yaml`, `app/api/sante` |

Non repris, à dessein : le barème PASS (+1/0/−1 par proposition), les badges,
poussins, confettis et courbes de progression (le brief exclut toute
gamification), la fusion multi-appareils d'un document d'état, la lecture de
PDF côté navigateur (pdf.js), la détection de figures dans les PDF.

## « Comme pour la métrologie »

La référence est la **console de vérification métrologique des enregistreurs
de température** (travail « Blocage série », dossier de portage
`README_portage.md` du 18/09/2026, fourni par le pharmacien). Ce qu'elle fait
pour la signature et les rapports, et ce qui en est transposé ici :

| Console métrologique | Site de formation |
|---|---|
| Une image de signature du pharmacien, déposée une fois (600 px), conservée sur le poste, incrustée dans chaque rapport HTML autoportant | Image déposée depuis `/admin/signature`, réduite à 600 px par le navigateur, **rattachée au code d'accès admin** et conservée en base ; incrustée au visa du pharmacien, qui clôt le rapport ; le visa référence l'image de l'instant (`visas.signature_id`) |
| « Enregistrer le rapport » (HTML, sans inscription au répertoire) puis « Valider et archiver » (datation, trois fichiers : CSV d'une ligne par appareil, JSON de la campagne, HTML du rapport) | Émission par l'apprenant (numéro, empreinte, visa apprenant), visa du tuteur, clôture par le pharmacien ; sur un rapport clos, **« Paquet d'archivage »** produit à la demande un zip avec le HTML signé, la ligne CSV du registre et le JSON complet (`/admin/rapports/[id]/paquet`). Rien n'est téléchargé automatiquement : le serveur tient le registre |
| Répertoire de traçabilité « Parc & historique », construit depuis les campagnes validées, export CSV | **« Personnel & historique »** (`/admin/personnel`) : une ligne par agent (identifiant `AG-NNN`) et par critère, dernier rapport non annulé, verdict, rapports clos ; gestion des identifiants ; export `repertoire_personnel_<date>.csv` ; registre cumulatif `registre_rapports_<date>.csv` (une ligne par rapport, tous statuts) |
| Verdict par bande de garde (\|b\| + U ≤ EMT conforme ; \|b\| − U > EMT non conforme ; sinon indéterminé), arbitrage pharmacien explicite et motivé, verdict brut conservé (`r.vMetro`) à côté du verdict arbitré | `lib/decision.ts` : la mesure est le score, la limite le seuil, l'incertitude le **poids d'une question** (100 / n). Acquis si score − bande ≥ seuil, non acquis si score + bande < seuil, sinon **indéterminé** : arbitrage motivé du **tuteur** avant son visa, verdict brut conservé et imprimé. Échec éliminatoire = non acquis sans arbitrage |
| « Non concluant » sous un taux d'appariement minimal : l'outil refuse de conclure | **Non concluant** sous 10 questions (taille du tirage d'habilitation) : aucun rapport ne peut être émis ; si la banque du critère n'atteint pas 10 questions validées, seul le tirage Découverte reste ouvert |
| Étape Rapport verrouillée tant qu'une décision pharmacien est en attente | Visas et arbitrage **verrouillés** tant qu'un signalement est ouvert sur une question du tirage ; une question retirée de la banque est **exclue du calcul**, les exclusions étant fixées au premier acte de décision (arbitrage ou visa du tuteur) et jamais modifiées ensuite |
| Rapport A4 au registre document, palette officielle, imprimé par le navigateur | Rapport A4 de la maquette, décision complète (verdict final, verdict brut, bande, arbitrage, exclusions), visas et signature incrustée, autoportant |

Décisions prises avec le pharmacien le 18/09/2026 : signature (question 2,
choix c : visas par clic conservés + image du pharmacien incrustée), gestion
des rapports (question 3, choix b : paquet à la demande, registre exportable,
écran Personnel), verrou et arbitrage (question 4, choix c : bande de garde,
arbitrage motivé, non concluant, verrou signalement). Paramètres posés et
marqués `[à préciser]` : largeur de la bande (une question), minimum de 10
questions, séparateur CSV « ; ».

Inchangé : un rapport **émis** reçoit un numéro (`RAP-AAAA-NNNN`) et une
empreinte SHA-256 de son contenu scellé ; il ne se modifie plus. Les **visas**
portent rôle et libellé de session, date et empreinte.
**Annulation motivée** au lieu de correction. **Journal** de chaque action
(dont `arbitrage-rapport`, `signature:depot`, `export:paquet`,
`export:registre`, `export:repertoire`). Le résultat est **scellé par le
serveur** à la correction (HMAC) et vérifié à l'émission.

Ni l'image incrustée ni le visa par clic ne valent signature électronique au
sens eIDAS, pas plus que dans la console : la valeur de preuve vient du
registre, de l'empreinte et du journal.

Tout cela n'existe que si `CONSERVATION_RAPPORTS=pseudonyme` — le choix c de
la question 2 le suppose, puisque les visas s'enregistrent. Par défaut, le
site reste dans l'état livré : rien d'enregistré, rapport téléchargé et signé
sur papier. Voir `docs/QUESTIONS-OUVERTES.md`.

**Conservation** (question 5, choix d, 18/09/2026) : aucune purge automatique.
Les rapports sont conservés jusqu'à purge manuelle par l'administrateur —
rapport par rapport (recopie du numéro) ou purge datée des rapports clos ou
annulés (recopie du mot PURGER), jamais un rapport en circuit ; les numéros
supprimés restent au journal. `RAPPORTS_CONSERVATION_MOIS`, facultatif,
annonce une durée cible sur les rapports sans rien déclencher.

**Pseudonymisation** (question 6, choix a, 18/09/2026) : plus aucun nom en
base. Un tuteur ou l'administrateur crée un identifiant d'agent généré par le
site (`AG-001`…, écran Personnel) ; la correspondance avec la personne est
tenue par le pharmacien hors du site. L'apprenant saisit cet identifiant pour
émettre ; le serveur vérifie qu'il existe et qu'il est actif. Visas et
arbitrage portent le rôle et le libellé du code de session, jamais un nom
saisi. Le nom et la fonction ne sont portés qu'à l'édition du rapport
(impression ou paquet d'archivage, formulaire POST, mention « hors sceau, non
enregistré ») et ne sont ni conservés, ni journalisés, ni transmis dans une
adresse. Conséquence assumée : le sceau ne couvre pas le nom ; le lien
identifiant ↔ personne repose sur la correspondance hors du site. Un
identifiant se clôt au départ de l'agent, ne se réattribue pas et survit à la
purge de ses rapports. Le mode `nominative` est retiré du code (l'historique
git le conserve) ; `CONSERVATION_RAPPORTS=pseudonyme` le remplace. Le
traitement reste pseudonymisé, donc soumis au RGPD : fiche de registre et
texte d'information dans `docs/RGPD.md` et sur la page `/donnees-personnelles`,
à valider par le DPO avant activation.

**Statut du dispositif** (question 7, choix b, 18/09/2026) : le rapport est une
**preuve opposable de l'étape 2** de l'habilitation en audit BPP 2023 /
ISO 9001 — jamais une preuve d'habilitation, qui se prononce hors du site. Le
marqueur `[à préciser]` du pied de page et des rapports est remplacé par la
mention « Document qualité — preuve de l'étape 2 », la référence de la
procédure interne (`PROCEDURE_HABILITATION`, marqueur `[à compléter]` tant
qu'elle n'est pas renseignée) et la mention des dates à l'horloge du serveur ;
la date de passation porte son horodatage ISO 8601 UTC, et `/api/sante` expose
l'horloge du serveur pour contrôler la source de temps. Sans conservation, la
preuve repose sur les signatures manuscrites du rapport téléchargé. Ce que le
code ne garantit pas reste consigné dans `docs/QUESTIONS-OUVERTES.md`, A.3 :
source de temps de l'hébergeur, durée de référence, sauvegardes, procédure.
Tant que `MISE_EN_SERVICE` (date) n'est pas posée, écrans et rapports portent
« Phase d'essai — ne vaut pas preuve » ; constat du 18/09/2026 : plans
gratuits, phase d'essai.

**Hébergeur** (question 8, choix a, 18/09/2026) : **Render** pour le service,
en ligne sur `pharmatechx.onrender.com`, créé à la main le 18/09/2026, région
Francfort, plan payant exigé par le statut opposable. **Base déplacée chez
Supabase** le 18/09/2026 à la demande du pharmacien responsable, **jointe en
IPv4** : l'hôte direct d'un projet Supabase n'a qu'une adresse IPv6, que
Render ne joint pas `[à vérifier]` ; `DATABASE_URL` désigne le pooler de
session de Supabase (port 5432, IPv4) et le code impose la famille IPv4
(`DATABASE_IP=4` par défaut, résolution à chaque connexion, message explicite
si l'hôte n'a pas d'adresse IPv4). Le schéma active la sécurité au niveau des
lignes sur chaque table et retire les droits des rôles de l'API de données de
Supabase, exposée par défaut avec une clé publique. Le blueprint `render.yaml`
ne décrit plus que le service ; la page de santé expose le commit, la branche,
la famille d'adresses et le code de la dernière erreur de connexion. Les
documentations de Render et de Supabase n'étaient pas joignables depuis
l'environnement de travail : plans, pause du projet gratuit, sauvegardes et
certificat du pooler marqués `[à vérifier]` dans `docs/DEPLOIEMENT.md`, qui
porte la création du projet, l'API de données à couper, la migration
`pg_dump` / `pg_restore` par le pooler de session, la liste de mise en
service (DPO, DSI, plans, variables, comptes, essai de restauration,
procédure) et la sauvegarde conservée dans l'établissement. Le cadrage RGPD
(`docs/RGPD.md`) nomme Render et Supabase comme sous-traitants, transferts
hors UE à vérifier par le DPO. Le dépôt n'a qu'une branche, déployée à chaque
poussée : une branche de production distincte est à décider. Vercel non
retenu, documentation conservée en repli ; hébergement interne écarté.

**Rôle du pharmacien responsable** (question 9, choix a, 18/09/2026) : pas
de rôle distinct. Le visa « pharmacien responsable », la signature,
l'annulation et la purge restent portés par tout code d'administration.
Conséquence à porter dans la procédure interne : les codes d'administration
sont réservés au pharmacien responsable et à son suppléant `[à préciser]` ;
un administrateur technique n'en détient pas, sans quoi son visa vaudrait
visa du pharmacien. Le journal et les visas portent le libellé du code, pas
la personne.

**Rédaction des modules et dépôt** (question 10, choix a complété,
18/09/2026) : le texte des 58 critères reste versionné avec le code, rédigé
par le pharmacien responsable ; aucun éditeur de texte en base. En
complément, à la manière des dépôts du Lecteur QIM · QCM : **modules
déposés** depuis l'administration (titre, objectif, présentation courte,
critère facultatif, profils par filières, niveaux et parcours, seuil propre,
cycle brouillon → publié → retiré), **documents** liés à un module ou à un ou
plusieurs profils et proposés sur le programme, **questions** QCM, QIM ou
schéma déposées avec leurs justifications sur tout module, du code ou
déposé. **Barème réglable** depuis `/admin/bareme` (QIM, schéma, seuil par
défaut, minimum de questions, tirages, bande de garde) et seuil par module ;
le barème en vigueur est copié dans chaque résultat scellé et porté sur
chaque rapport, les valeurs par défaut restant celles reprises du Lecteur
QIM · QCM. Les valeurs à retenir restent à arrêter (`docs/QUESTIONS-OUVERTES.md`,
B). L'ordonnancement enregistré est désormais appliqué au programme : il
était enregistré sans être lu.

## Transposé du Lecteur QIM · QCM pour le parcours de formation (18/09/2026)

Demande du pharmacien responsable : s'inspirer du site de Flore pour la
modularité et les fonctions, transposées à un e-learning à modules et
parcours, avec un document de synthèse en fin de test.

**Repris.**

- Le support de révision cité par le corrigé devient le **document de
  synthèse** du module : un document de nature « fiche de synthèse »
  (déposé, ou ressource du code), affiché en fin d'évaluation et
  d'entraînement, après la correction ; PDF et images en ligne
  (`lib/synthese.ts`, composant `Synthese`).
- « Rejouer les ratées » devient **retravailler les questions ratées** en
  entraînement, sur ces questions seulement, sans enregistrement
  (`sousEnsemble` dans `components/Evaluation.tsx`).
- L'enchaînement des sessions devient le **module suivant du parcours** :
  place du module dans sa liste (socle, puis chaque filière), précédent et
  suivant sur la page du module et en fin de test
  (`positionDansParcours`, `voisins`).
- Le profil de l'utilisateur devient la **filière et le niveau du code de
  poste**, présélectionnés sur le programme.
- Déjà repris avant : formats, schéma à compléter, dépôt en deux temps,
  statuts, signalements, limiteur, portabilité (voir plus haut).

**Non repris, et pourquoi.**

- Badges, poussins, confettis, série de réussites, salutation, avatar : le
  brief exclut toute gamification.
- Sessions passées, courbes d'évolution, historique par question, difficulté
  calculée, reprise d'une session interrompue, réglages mémorisés :
  demandent une **progression persistante** hors de l'onglet ; sur le poste,
  elle serait partagée entre les agents d'un même ordinateur ; en base, elle
  serait rattachée à l'identifiant d'agent et changerait la fiche RGPD.
  Décision à prendre : `docs/QUESTIONS-OUVERTES.md`, F.37.
- Session mixte : un rapport couvre un critère et un seul (décision
  d'origine) ; une évaluation transversale n'a pas de ligne dans la fiche.
- Ouverture du PDF à la page citée, lecture de PDF dans la page, détection
  de figures : la banque cite des références, pas des pages ; les documents
  s'ouvrent dans un onglet.
- Khôlles et examens blancs au format des sujets déposés : sans objet.

**Progression persistante** (question 11, choix c, 18/09/2026) : la
progression de l'apprenant est conservée en base sous son identifiant
d'agent, comme le mode serveur du site de Flore. L'agent se **rattache**
depuis « Ma progression » avec son identifiant et un code personnel de 4 à
8 chiffres qu'il choisit à la première fois (haché par scrypt, comme les
codes d'accès ; cinq échecs bloquent l'adresse un quart d'heure ; un tuteur
le réinitialise sans le lire) ; le rattachement est un cookie signé de douze
heures, distinct de la session de rôle. Rattaché : chaque évaluation complète
est conservée avec son résultat scellé (`progression`), la fin d'un
entraînement et la lecture d'un module sont notées, l'évaluation en cours
est sauvegardée pour la reprise (`en_cours`, questions par identifiant et
réponses, effacée à la correction ou à l'abandon), la mémoire de session du
navigateur repart des évaluations conservées à chaque ouverture, et
l'émission d'un rapport se fait sous l'identifiant rattaché sans le
ressaisir. Sans rattachement, rien ne change : l'onglet seul. Le tutorat lit
la progression d'un agent depuis Personnel ; l'administrateur la purge,
journalisé, sans toucher aux rapports émis. Fiche RGPD et page
d'information mises à jour (`docs/RGPD.md`) : nouvelle catégorie de données
pseudonymisées, durée `[à préciser]`. Non fait : courbes d'évolution et
historique par question (les données sont là ; le tracé attend une décision
d'affichage).

**Règle des quatre yeux** (question 12, 18/09/2026 ; choix c pour les
modules, b pour les questions) : un module déposé se publie, se retire ou
repasse en brouillon en administration seulement, et un module publié ne se
modifie qu'en administration ; une question se valide par un autre code
d'accès que son auteur courant, c'est-à-dire le dernier code qui l'a créée ou
modifiée (`cree_par_acces`, `edite_par`, `edite_par_acces`). Conséquences :
l'éditeur n'offre plus « validée », une question créée ou modifiée repart
« à vérifier », la liste n'affiche « Valider » qu'à un autre code et le
serveur refuse sinon, journalisé. Réserve rappelée : un code désigne un
profil, pas une personne ; deux codes distincts sont garantis par le site,
deux personnes par la procédure interne. L'arbitrage et les visas ne sont
pas couverts par cette question (`docs/QUESTIONS-OUVERTES.md`, D.33).
Amendée le 23/09/2026 : un code d'administration valide aussi ses propres
questions, validation tracée (section « Validation d'une question par son
auteur administrateur »).

**Accès aux documents déposés** (question 13, choix b, 18/09/2026) : les
documents déposés — procédures internes, fiches réflexes, référentiels,
vidéos, fiches de synthèse conservés en base — ne sont servis qu'aux
sessions ouvertes par un code (poste, tutorat, administration) : la route
`/api/fichiers` répond 401 sans session, les pages n'en listent que le
nombre aux visiteurs, avec l'invitation à se connecter, et la synthèse
déposée n'est montrée en fin de test qu'avec une session. Un store Blob,
dont les adresses sont publiques, est incompatible avec cette règle : le
stockage en base est requis. **Puis choix c, confirmé le même jour : tout le
site derrière un code.** Dès qu'une base est configurée, un filtre
(`middleware.ts`, vérification de la signature du cookie de session avec
les API Web, sans Node) exige une session de rôle sur chaque page et chaque
route d'API, sauf la connexion, la page Données personnelles et la page de
santé ; une page demandée sans session renvoie à la connexion et y ramène
après le code. Les pages continuent de vérifier le rôle de leur côté. Sans
base, le site reste en mode ouvert, signalé sur la page de connexion. Motif :
un outil interne d'une unité de production de cytotoxiques, dont les modules
porteront des données locales, ne se lit pas sans contrôle sur l'internet ;
la consigne « ne pas indexer » n'est pas une protection.

**Quatre yeux et circuit des rapports** (question 14, choix a, 18/09/2026) :
la règle des quatre yeux n'est pas étendue à l'arbitrage ni aux visas. Le
site laisse donc un code d'administration, qui satisfait l'exigence
« tutorat », arbitrer, viser comme tuteur puis viser comme pharmacien un même
rapport ; chaque visa et l'arbitrage portent le profil et le libellé du code
qui les a posés, imprimés sur le rapport, ce qui rend le cumul visible à la
lecture et en audit. Deux personnes distinctes pour les deux visas relèvent
de la procédure interne (`docs/QUESTIONS-OUVERTES.md`, D.33), pas du code.

**Conservation des traces de progression** (question 15, choix a,
18/09/2026) : aucune purge automatique ; la progression rattachée d'un agent
est conservée jusqu'à purge manuelle par l'administrateur depuis Personnel,
à la demande de l'agent ou à son départ, et la clôture de l'identifiant ne
l'entraîne pas. Même logique que les rapports (question 5, choix d) ; fiche
RGPD et page d'information mises à jour, le DPO vérifiant que ce critère de
durée suffit au registre. Le point C.17 (statut à l'import) est clos par
conséquence de la question 12 : une question importée ne peut pas être
validée d'office, aucun second code n'étant intervenu.

**Session liée à son code** (question 16, choix b, 18/09/2026) : dès qu'une
base est configurée, une session ne vaut que si le code d'accès qui l'a
ouverte existe encore, est actif et n'a pas été révoqué depuis son ouverture
(`acces.ferme_le`, `debut` dans le cookie). Révoquer ou supprimer un code
ferme donc ses sessions à la requête suivante ; réactiver un code ne rouvre
pas les sessions d'avant. Le filtre d'entrée, sans base, garde la seule
vérification de signature et marque les chemins gardés d'un en-tête interne ;
le gabarit racine renvoie une session fermée à la connexion, avec le motif et
la page demandée ; actions et routes d'API refusent (redirection ou 401).
Une base injoignable n'est pas prise pour une session fermée. Au premier
déploiement de cette version, les sessions ouvertes avant elle, sans date
d'ouverture, sont fermées une fois. Durée de douze heures inchangée ; pas
d'interrupteur global (choix c écarté), changer `AUTH_SECRET` en tient lieu.

**Éliminatoire sur un schéma** (question 17, choix a, 18/09/2026) : sur une
question éliminatoire de type schéma, toute légende fausse ou vide fait
échouer la question, donc le critère, quel que soit le score. Règle fixe :
une exigence de sécurité ne varie pas d'une campagne à l'autre (choix c,
réglable, écarté) ; ne pas savoir nommer l'élément vaut le nommer faux
(choix b écarté). Le barème réglable ne décide du sort des légendes vides
que pour la note des questions non éliminatoires.

**Questions réservées à l'évaluation** (question 18, choix c, 18/09/2026) :
entraînement et évaluation puisaient dans la même banque, avec correction
immédiate en entraînement, si bien qu'un agent pouvait apprendre la banque
avant l'évaluation. Chaque question porte désormais un marquage « réservée à
l'évaluation » (`reservee`, dans le code comme en base, case de l'éditeur,
ligne « Réservée à l'évaluation : oui » à l'import) : jamais posée en
entraînement ni dans le tirage Découverte, tirée en priorité dans les tirages
Habilitation et Complet en mode évaluation, après les éliminatoires. Le
tirage reste fait dans le navigateur (`content/tirage.ts`), mais le serveur
vérifie sa conformité à la correction et refuse (400) un entraînement ou une
Découverte qui contiendrait une réservée, ou une Habilitation qui en
contiendrait moins que le tirage prioritaire n'en aurait pris. Le rejeu des
questions ratées, en entraînement, écarte les réservées. Le résultat scellé
porte le nombre de réservées posées et disponibles, repris sur le rapport
(étiquette par question, ligne d'en-tête) et dans le registre
(`nb_reservees`) ; la banque affiche le compte par module. Écartés : b
(entraînement réservé aux modules déjà évalués, ordre pédagogique inversé) et
a (même banque, acceptable seulement avec des banques larges).

**Retrait d'une question après la décision** (question 19, choix b,
18/09/2026) : les exclusions d'un rapport restent fixées au premier acte de
décision, pour que la décision reste reproductible sur les éléments connus à
cet instant. Une question du tirage retirée de la banque après cette
fixation ne change ni le score ni le verdict, mais elle est signalée : encart
sur la page du rapport, avant le visa du pharmacien, et note sur le rapport
imprimé, avec la date du retrait et le score qu'aurait donné l'exclusion, à
titre indicatif (`retraitsPosterieurs`, `decisionSiExclues`, calculés à la
lecture, sans changement de schéma). Le visa n'est pas bloqué (choix c
écarté) : le pharmacien vise ou annule en connaissance de cause.

**Logos incorporés** (question 20, choix c, 18/09/2026) : un document
conservé comme preuve doit rester lisible pendant toute sa durée de
conservation sans dépendre du site. Les deux logos sont encodés en data URI
dans chaque rendu du rapport : lus une fois depuis `public/` côté serveur
(`lib/logos.ts`, impression et paquet d'archivage), récupérés depuis le site
au moment du téléchargement côté navigateur. Surcoût d'une trentaine de
kilo-octets par fichier ; à défaut de lecture, l'adresse du fichier sert,
comme avant. Écartés : a (logos par adresse) et b (deux chemins de rendu).

**Branche de production et étiquettes de version** (question 21, choix c,
18/09/2026) : un rapport opposable suppose de savoir quelle version du
dispositif l'a produit. Le dépôt porte désormais `production`, branche
déployée, distincte de la branche de travail ; chaque mise en service est une
fusion dans `production` et une étiquette `vN`, qui fixe dans le dépôt ce qui
était en service et depuis quand — indépendamment de l'historique des
déploiements de l'hébergeur. `/api/sante` donne le commit déployé,
`git tag --points-at` l'étiquette correspondante. Le réglage de la branche
déployée dans le tableau de bord de Render n'est fait qu'à la mise en
service : pendant la phase d'essai, le site en ligne doit continuer de suivre
chaque poussée. L'étiquette ne dit rien de la base, dont le schéma s'applique
de lui-même au premier accès : `[à préciser]` base d'essai distincte ou base
unique. Écartés : a (une seule branche déployée à chaque poussée, acceptable
en essai seulement) et b (déploiement manuel depuis le tableau de bord, qui
laisse la trace de la version en service chez le seul hébergeur).

**Étiquette d'instance de la base** (question 23, choix b, 18/09/2026) : la
branche de production garantit le code en service, pas les données. Le schéma
s'applique au premier accès et retire des colonnes ; une version d'essai
branchée par erreur sur la base en service la ferait évoluer et y écrirait ses
rapports d'essai. La base porte donc une étiquette (`parametres`, clé
`instance` : `service` ou `essai`) et l'environnement déclare celle qu'il
attend (`BASE_ATTENDUE`). La règle est dirigée par l'étiquette inscrite, non
par la présence de la variable — sans quoi le garde-fou manquerait justement
l'accident visé, un poste de développement branché sur la base en service.
Une base étiquetée n'est servie qu'à l'environnement qui la réclame : sinon
le schéma n'est pas appliqué, aucune requête n'aboutit, `/api/sante` répond
503 (`base: "refusee"`) et le journal porte le refus. Base sans étiquette et
environnement muet : rien n'est vérifié, le développement local ne change pas.
Le contrôle vit dans `garantirSchema()`, par où passe tout accès à la base ;
la règle est pure et testée (`lib/instance.ts`). Écartés : a (séparation par
l'usage seulement, qui n'interdit rien) et c (deux projets Supabase, qui
suppose un second service payant pour garder un site d'essai en ligne et
n'isole que des données fictives) — c reste possible plus tard, l'étiquette
le rendant sûr.

**Logo de l'unité** (question 24, choix b, 18/09/2026 — **remplacée le
19/09/2026 par la question 41, choix a** : le logo des rapports a changé en
phase d'essai, voir plus bas) : le logo
« Pharmacotechnie — unité de production des chimiothérapies » fourni ce jour
devient celui du dispositif. Son emblème circulaire, détouré carré et réduit
à 180 × 180 (`public/pharmaco-icone.png`), sert d'icône d'onglet
immédiatement : une icône ne vaut pas preuve. Sur les rapports, le changement
est reporté à la mise en service, en même temps que l'étiquette `v1` qui le
date : changer l'en-tête d'une pièce opposable en cours de route créerait
deux générations de rapports pour un même dispositif, sans rien qui explique
la différence. Le logo est déposé dès maintenant (`public/pharmaco-logo.jpg`)
et la liste de mise en service porte l'étape, avec ses deux contraintes : une
réduction, le logo étant incorporé en data URI dans chaque rapport, et une
reprise de la mise en page, ce logo étant en portrait quand l'ancien était
carré. Écartés : a (ne rien changer sur les rapports) et c (tout changer
maintenant, en pleine phase d'essai — recevable, mais le repère de version
manquerait).

**Signature du tuteur** (question 25, choix a, 18/09/2026) : une seule image
de signature, celle du pharmacien responsable, incrustée à la clôture du
rapport. Le visa du tuteur reste une mention en toutes lettres — profil,
libellé du code, horodatage. Ce qui fait la valeur probante du rapport est le
sceau du serveur, l'horodatage et l'identité du code, non un dessin
copiable ; l'image du pharmacien a été retenue parce que ce document sort de
l'unité et que l'usage attend la signature du responsable. L'étendre aux
tuteurs ajouterait une donnée personnelle par tuteur, à porter au registre,
sans rien ajouter à la preuve. Réserve assumée : un document où un visa est
signé et l'autre non peut surprendre un auditeur. Le mécanisme étant écrit,
le choix b reste ajoutable plus tard sans rien défaire ; c (aucune image,
pharmacien compris) est écarté, la signature du responsable étant attendue
sur la pièce qui clôt l'habilitation.

**Motif d'arbitrage** (question 26, choix a, 18/09/2026) : le motif reste un
**texte libre** obligatoire, de 10 à 1 000 caractères, saisi par le tuteur
quand le verdict est indéterminé, conservé dans `rapports.arbitrage` et au
journal, imprimé sur le rapport. Un arbitrage est un jugement : une liste
fermée seule (choix c) l'appauvrirait au point de le rendre difficile à
défendre, et une liste plus un commentaire (choix b) n'apporterait la
comparabilité qu'au prix d'une nomenclature à tenir. Réserve assumée, et
c'est le prix du choix : un champ libre sur un dispositif pseudonymisé peut
recevoir un nom, qui entrerait alors en base et s'imprimerait, alors que tout
le reste a été construit pour n'en porter aucun. Aucun contrôle technique ne
sait reconnaître un nom de façon fiable ; la garantie est donc procédurale :
`[à préciser]` la procédure interne doit interdire d'écrire un nom dans le
motif, et l'administrateur peut annuler un rapport dont le motif en porterait
un.

**Création des identifiants d'agents** (question 27, choix a, 18/09/2026) :
un tuteur ou l'administrateur crée et clôt les identifiants `AG-NNN`, comme
aujourd'hui. Réserver ces actes au pharmacien (choix b) aurait fait passer
chaque arrivée par lui sans rien protéger : le tuteur vise les rapports, où
l'agent n'apparaît que par son identifiant, et il doit donc déjà savoir de
qui il s'agit pour viser en connaissance de cause. Le partage (choix c)
ajoutait une asymétrie sans effet, un identifiant clos n'effaçant rien.
Conséquence à porter au registre, et c'est la contrepartie du choix : la
connaissance de la correspondance identifiant ↔ personne n'est pas confinée
au pharmacien responsable, les tuteurs connaissant de fait celle des agents
qu'ils créent et qu'ils suivent. Le support de la correspondance reste
`[à préciser]`.

**Correspondance identifiant ↔ personne** (question 28, choix a,
18/09/2026) : un fichier tenu par le pharmacien responsable sur le réseau de
l'établissement, dans un dossier à droits restreints, lisible par les tuteurs
qui visent ; chemin et droits `[à préciser]`. Le besoin qui décide est la
lecture inverse : l'administration liste les rapports par `AG-NNN` et le
registre exporté aussi, si bien que sans table, retrouver qui est `AG-017`
supposerait d'ouvrir les dossiers un à un — le choix b (aucune liste
centrale, identifiant porté sur le dossier d'habilitation) reste un bon
complément, pas un substitut. Le choix c (enregistrement du système qualité)
serait meilleur sur le papier, apportant ses règles d'accès et de
conservation, mais rien ne permet de vérifier d'ici qu'il restreint assez
l'accès à une liste nominative. Cette table est conservée aussi longtemps que
le dossier d'habilitation et détruite avec lui ; elle ne vit jamais sur le
site, dont c'est tout le principe.

**Fonction de l'agent sur le rapport** (question 29, choix a, 18/09/2026) :
la fonction reste portée à l'édition, à côté du nom, hors sceau et jamais
enregistrée — c'est déjà ce que fait le site, le formulaire d'édition d'un
rapport enregistré portant un champ « Fonction (facultatif) » repris dans la
ligne « Fonction et unité » du rapport et dans le JSON d'archive, marqué
`hors_sceau`. Le rapport téléchargé par l'apprenant, en conservation
pseudonyme, laisse les deux lignes à compléter à la main. La porter en base
sous forme de liste fermée (choix b) n'aurait ajouté qu'une chose : la
fonction sous le sceau, donc opposable — au prix d'une donnée personnelle de
plus dans une base hébergée hors de l'établissement, et d'un anonymat
rétréci, « interne » désignant une personne quand il n'y en a qu'une ou deux.
Le choix c (rien, même à l'édition) privait le rapport d'une mention que le
dossier d'habilitation attend. Si la procédure interne venait à exiger que la
qualité de l'évalué soit scellée, b reste ouvert et devra être porté au
registre.

**Qui peut signaler une question** (question 30, choix a, 18/09/2026) :
n'importe quelle session, y compris un code de poste. Le préparateur au poste
est celui qui repère une question ambiguë, périmée ou fautive ; réserver le
signalement au tutorat (choix b) reviendrait à demander aux auteurs des
questions de détecter seuls leurs propres défauts, ce que la règle des quatre
yeux cherche à éviter. Le contenu reste anonyme — motif dans une liste
fermée, note libre, aucun identifiant d'agent — et un signalement ouvert sur
une question du tirage continue de verrouiller les visas du rapport
concerné. Revers assumé : un apprenant peut signaler une question qu'il a
ratée et retarder le visa de son propre rapport. Le blocage est borné, le
tutorat tranchant et clôturant, et visible dans l'administration. Le choix c
— ouvert à tous, mais seul un signalement du tutorat verrouille — reste la
réponse mesurée si un tel usage se manifestait ; il n'est pas retenu faute de
problème constaté.

**Numérotation des rapports** (question 31, choix a, 19/09/2026) :
`RAP-AAAA-NNNN` conservé tel quel, `AAAA` étant l'année d'émission et `NNNN`
une séquence PostgreSQL globale (`rapports_numero_seq`), jamais remise à
zéro. Un numéro est un identifiant de pièce, non un compteur de production
annuelle : la séquence globale garantit qu'aucun numéro ne désigne deux
documents, y compris à cheval sur un changement d'année ou si l'horloge du
serveur se décale. Le prix est cosmétique et assumé — `RAP-2027-0123` peut
surprendre un lecteur qui attend un compteur annuel. La remise à zéro
annuelle (choix b) aurait suivi l'usage documentaire courant ; elle n'est pas
retenue, et si elle devait l'être, ce serait avant la mise en service : deux
conventions dans un même registre se défendraient mal.

**Sauvegarde** (question 32, 19/09/2026) : la pièce de référence est le
rapport visé, classé au dossier d'habilitation — pas la base. La base reste
l'outil de travail : registre, suivi par agent, banque de questions. La
sauvegarde protège donc la continuité du service et la traçabilité
d'ensemble, non la preuve, et le régime le plus léger des trois proposés
suffit : sauvegardes quotidiennes du plan Pro `[à vérifier]`, `pg_dump`
conservé dans l'établissement avant chaque mise en service, essai de
restauration annuel en plus de celui qui précède le premier rapport réel.
Écartés : un `pg_dump` hebdomadaire ou mensuel, qui borneraient la perte de
registre à une semaine ou un mois — protection sans objet dès lors que la
preuve est au dossier. Réserve consignée : le rapport imprimé porte son
numéro et son empreinte, mais recalculer l'empreinte suppose le résultat
scellé, en base ou dans le paquet d'archivage ; sans l'un ni l'autre, le
document classé vaut par ses visas et non par une vérification. Restent
`[à préciser]` le responsable du dépôt et le support de conservation.

**Ce qui se classe au dossier** (question 33, choix b, 19/09/2026) : le
rapport A4 **et** le paquet d'archivage — HTML autoportant, CSV, JSON scellé
— déposé en GED ou sur le réseau à côté du dossier d'habilitation. C'est la
suite logique de la question 32 : si la pièce de référence est le document
classé, le dossier doit être autonome, et le paquet est ce qui rend
l'empreinte vérifiable des années après, la base ou l'hébergeur
disparaîtraient-ils. Le coût est d'un clic à la clôture. Écartés : a (rapport
A4 seul, qui fait reposer la valeur du document sur les seuls visas) et c
(HTML seul, lisible mais invérifiable). Deux conséquences consignées : le
paquet produit depuis le formulaire d'édition porte le nom et la fonction
dans ses fichiers, marqués hors sceau, et un paquet classé hors du site est
un traitement de plus à déclarer, dont la conservation et l'accès suivent le
dossier d'habilitation.

**Barème harmonisé** (question 34, 19/09/2026) : un seul modèle pour les
trois formats, réglé au même endroit avec les mêmes champs. Les **éléments**
d'une question — propositions d'un QCM ou d'une QIM, légendes d'un schéma —
valent chacun une part de 1/n, et cette part compte pour `juste`, `faux` ou
`sansReponse` ; la note se range entre un **plancher** et un **plafond**, ce
dernier valant aussi poids de la question dans le total (`decider` somme les
plafonds au lieu de compter les questions). Une seule fonction applique la
règle, `noterElements`, et `/admin/bareme` affiche six champs identiques par
format. Ce qui disparaît : le barème QIM à la discordance (1 / 0,5 / 0 / 0),
qui n'avait d'équivalent nulle part ailleurs, et la case « légende vide »,
devenue la part « sans réponse » du schéma. Un barème de l'ancien modèle
scellé dans un résultat reste lisible : `libelleBaremeCourt` reconnaît sa
forme et imprime la règle qui a noté ce rapport, avec la mention « avant la
refonte du 19/09/2026 ». Aucun rapport de la phase d'essai ne vaut preuve,
c'est ce qui rend cette refonte possible ; après la mise en service, un
changement de modèle se traiterait comme une nouvelle version du dispositif.

**QIM : « je ne sais pas »** (question 35, 19/09/2026) : chaque proposition
se juge Vrai, Faux ou **Je ne sais pas**, et le barème par défaut est celui
des quiz de Flore — juste +1/n, faux −1/n, « je ne sais pas » 0, plancher 0.
Ce barème avait été écarté au portage (journal d'intégration) ; le pharmacien
responsable le rétablit, la pénalité de l'erreur étant ce qui décourage le
cochage au hasard, et le « je ne sais pas » ce qui rend la pénalité
acceptable. Le format d'échange ne change pas : une proposition « je ne sais
pas » est une proposition non jugée, comme une proposition laissée de côté.
Elle reste comptée en discordance — la question n'est pas juste, et une
question éliminatoire échoue — mais elle ne retire aucun point.

**Réglage des parcours** (question 36, choix a, 19/09/2026) : le rattachement
d'un critère — **filières**, **niveaux**, présence en **intégration** ou en
**maintien** — se règle depuis `/admin/modules`, comme pour un module déposé,
alors que son texte reste versionné avec le site. Le réglage vit dans
`reglages_modules` (colonnes JSONB, `NULL` = ce que dit la fiche) et
s'applique partout où un programme se compose : accueil, parcours, module
suivant, écrans d'administration. La règle est pure et testée
(`content/reglages.ts`) ; une filière hors socle fait passer le critère au
programme de poste, le socle seul le remet au tronc commun.

La fiche d'habilitation reste la source : un réglage est un **écart assumé**,
affiché comme tel sur la ligne du module (« écart à la fiche : parcours :
maintien »), journalisé, et retiré d'un clic par « Rétablir la fiche ». C'est
ce qui écarte le choix b comme règle générale : un parcours composé à la main
serait une seconde source, capable de contredire la fiche sans que rien ne le
signale, alors que le rapport se lit critère par critère en face d'elle.

**Reste à faire** : le **parcours dégradé** du choix b, demandé pour les cas
qui ne suivent pas la fiche — intérimaire, remplaçant. Il sera nommé, composé
à la main, marqué « dégradé » partout où il apparaît, et ne se confondra pas
avec les deux parcours de la fiche.

**Volet de navigation et accueil allégé** (question 37, choix c, 19/09/2026) :
le site n'avait ni barre latérale ni menu d'accès rapide — la navigation
tenait dans une barre de liens en en-tête, repliée sur deux lignes sous
1000 px, et l'administration répétait treize liens en tête de chaque écran.
Mesuré au navigateur avant la reprise : l'accueil faisait **10,6 écrans de
défilement sur poste (1280 × 800) et 19,5 sur téléphone (390 × 844)**, dont
38 % à 47 % pour la seule liste des critères et 38 % à 43 % pour les
explications.

Trois pièces, décidées ensemble :

1. **Un volet unique** (`components/Menu.tsx`, `components/Navigation.tsx`) :
   barre latérale permanente au-dessus de 62 rem, **tiroir ouvert par un
   bouton « Menu »** en deçà, fermé à Échap, au voile et au suivi d'un lien.
   Fermé, il est en `visibility: hidden` : ses liens sortent de l'ordre de
   tabulation. Il porte les sections de l'accueil, les repères, et — pour un
   profil de tutorat ou d'administration — les écrans d'administration, dans
   un repli ouvert de lui-même sur `/admin`. La barre `nav-admin` disparaît
   des écrans d'administration : elle y était la même treize fois.
2. **Les explications quittent l'accueil** pour `/reperes` : le dispositif en
   six étapes, les formats et leur barème, le programme complet des 58
   critères, les conditions des niveaux, les questions fréquentes. La page
   est en rendu dynamique — elle annonce le barème **en vigueur**, jamais
   celui figé à la construction. L'avertissement qui compte reste en tête
   d'accueil, hors défilement : « Valider un module à l'écran ne vaut pas
   habilitation ».
3. **Les critères se replient par grand module** (bloc de la fiche), un seul
   groupe ouvert à l'arrivée, avec « Tout déplier » / « Tout replier ». Le
   choix est gardé le temps de la session, sur le poste, dans le
   `sessionStorage` — rien de nominatif, rien de transmis.

Écart assumé par rapport à ce qui était annoncé : les groupes ne sont **pas**
un accordéon strict — plusieurs peuvent rester ouverts. Sur tablette, gants
aux mains, un repli refermé d'office à chaque ouverture coûte un appui de
plus à chaque fois.

Résultat mesuré, base vide, même méthode : accueil **4 032 px (5,0 écrans)
sur poste et 7 422 px (8,8 écrans) sur téléphone**, soit **−53 %** et
**−55 %**. Les écrans d'administration perdent leur barre de liens (−11 % à
−20 %). La page d'un module **s'allonge de 7 % sur poste** (5 462 → 5 833 px)
: le volet prend 232 px, la colonne de texte se resserre. Le sommaire d'un
module ne passe en colonne qu'au-delà de 75 rem — deux colonnes latérales ne
tiennent pas en deçà — et se replace au-dessus du texte en dessous.

Ce qui n'est pas fait : il n'existe **aucun tutoriel d'usage du site**. Les
repères portent le dispositif d'habilitation, pas le maniement de l'outil.
Destinataire et contenu restent `[à préciser]`.

**Dépôt de questions : prompt de mise en forme et illustrations** (19/09/2026,
demande du pharmacien responsable) : trois points, dont un qui n'était qu'un
défaut de visibilité.

1. **Le dépôt existait et ne se voyait pas.** Il est à
   `/admin/questions/import`, atteignable depuis la banque de questions et
   depuis chaque ligne de module, mais le volet l'appelait « Dépôt » dans un
   groupe « Administration » replié. Le groupe s'ouvre désormais de lui-même,
   et les entrées portent leur nom : « Banque de questions », « Déposer des
   questions », « Écrire une question ».
2. **Un prompt de mise en forme** (`content/prompt-depot.ts`), copiable depuis
   l'écran de dépôt, pour faire passer un texte brut au format attendu par
   l'assistant de son choix. Le site, lui, **n'appelle aucune IA** : aucun
   texte de l'unité ne sort par le serveur, et l'analyseur reste celui qui ne
   devine rien. Le prompt interdit explicitement d'inventer un corrigé, une
   justification ou une source — c'est le risque propre de l'exercice, une IA
   complétant volontiers ce qui manque — et impose `[à vérifier]` quand le
   texte source est muet. Deux garde-fous derrière : toute question déposée
   entre « à vérifier » et attend un autre code que son auteur (question 12) ;
   et `test/prompt-depot.test.ts` passe l'exemple du prompt dans l'analyseur
   réel, de sorte que le format décrit et le format lu ne puissent pas
   diverger en silence.
3. **Les illustrations** : jusqu'ici, seule une question de format schéma
   pouvait porter une image. N'importe quelle question peut désormais en
   porter une — photographie d'un sas, d'un plateau, d'une étiquette — dans
   l'éditeur comme au dépôt, avec sa description lue à la place de l'image.
   Au dépôt, l'illustration s'apparie **par son nom de fichier seulement** :
   l'appariement au rang ou à l'image unique reste réservé aux schémas, où
   l'image est la question ; l'étendre aux QCM collerait l'image d'un schéma
   voisin sur une question qui n'en demandait pas.

Ce qui n'est pas fait : le rendu d'une illustration sur le **rapport A4**. Le
rapport porte les verdicts, pas les énoncés ; y incruster les images
alourdirait un document qui se relit et s'archive.

**Deux formats de plus : séquence à ordonner et texte à trous** (19/09/2026,
demande du pharmacien responsable) : l'évaluation ne savait poser que des
QCM, des QIM et des schémas à compléter. S'y ajoutent :

- **la séquence à ordonner** (`ORD`) — des étapes reçues mélangées, auxquelles
  l'apprenant donne un rang. Un menu déroulant par étape, pas de
  glisser-déposer : l'usage se fait gants aux mains, sur tablette, et un menu
  natif s'ouvre en plein écran sur iPad comme sur téléphone. Un rang déjà pris
  est retiré à l'étape qui le portait — la réponse reste toujours une
  permutation lisible ;
- **le texte à trous** (`TAT`) — l'énoncé porte les marques `{1}`, `{2}`… et
  chaque trou se remplit avec une vignette prise dans une liste commune
  (attendues et leurres mêlés, mélangés par le serveur).

Les deux suivent **le barème harmonisé**, avec leurs six réglages propres dans
`/admin/bareme` : une étape à sa place ou un trou bien rempli vaut sa part,
une erreur la retire, une absence de réponse ne compte pas, plancher et
plafond bornent la note. Par défaut, le barème des quiz de Flore, comme les
autres formats.

Ce qui ne change pas : **la réponse ne quitte jamais le serveur**. L'ordre
juste et les vignettes attendues vivent dans `bonnesReponses`, retiré par
`sanitizeQuestion` ; pour ces deux formats, l'ordre de rangement des options
porterait la réponse à lui seul, il est donc mélangé avant l'envoi. La
correction d'un texte à trous compare le **mot** et non l'identifiant de la
vignette : deux vignettes peuvent porter le même mot, et l'apprenant ne
choisit que ce qu'il lit.

Dépôt et écriture : les deux formats s'écrivent dans l'éditeur et se déposent
en texte (« SÉQUENCE 1. » puis les étapes numérotées dans l'ordre juste ;
« TEXTE 1. » avec ses marques, ses vignettes attendues numérotées et une ligne
« Leurres : … | … »). Le prompt de mise en forme les décrit, et son exemple
est passé dans l'analyseur réel par `test/prompt-depot.test.ts`.

Deux points à connaître :

- la contrainte de format de la table `questions` a été refaite (`ORD` et
  `TAT` s'ajoutent à `QCM`, `QIM`, `SCH`) : une base déjà en service la reçoit
  au démarrage suivant, par les instructions idempotentes de `lib/schema.ts` ;
- un barème scellé **avant** cette date ne porte pas ces deux formats : son
  libellé ne les mentionne pas, et un rapport ancien se relit exactement comme
  il a été noté.

**Plus de porte d'amorçage publique** (19/09/2026, demandé par le pharmacien
responsable) : le bouton « Créer l'administrateur initial » de `/connexion` et
l'action serveur qui le servait sont supprimés, ainsi que l'encart qui
affichait le code sur l'écran d'administration.

Le motif est une faille, constatée en relisant le code au moment de brancher
la base de production. `/connexion` est une **page publique** — le filtre
d'entrée l'exclut de la garde, puisqu'il faut bien pouvoir entrer un code — et
le bouton s'y affichait dès qu'une base était configurée. Entre le branchement
de la base et la création du premier compte, **quiconque atteignait cette
adresse devenait administrateur en un clic**, avec session ouverte dans la
foulée. Sur un dispositif destiné à devenir opposable, cette fenêtre n'était
pas défendable, si étroite fût-elle.

L'amorçage passe donc là où seul l'exploitant entre : la variable
`ADMIN_INITIAL` du tableau de bord de l'hébergeur. Au premier accès à la base,
et **seulement s'il n'existe aucun administrateur actif**, le code est haché
(scrypt, sel par code) et inscrit sous le libellé « Administrateur initial » ;
l'opération est journalisée sous le rôle `systeme`. Elle se fait dans la
transaction du schéma, sous le verrou consultatif : deux instances qui
démarrent ensemble n'en créent qu'un. La marche à suivre — poser la variable,
entrer, créer ses codes, révoquer celui-ci, **supprimer la variable** — est
dans `docs/DEPLOIEMENT.md`, « Amorçage du premier administrateur ».

Deux conséquences assumées :

- une base neuve n'est plus installable depuis le seul site : il faut accéder
  au tableau de bord de l'hébergeur. C'est le prix de la fermeture, et c'est
  cohérent avec le fait que `DATABASE_URL` et `AUTH_SECRET` y vivent déjà ;
- si l'unique administrateur est désactivé alors que la variable est encore
  posée, un redémarrage en recrée un. D'où la consigne de la supprimer.

Au passage, la fabrication et le hachage des codes quittent `lib/auth.ts` pour
`lib/codes.ts`, module sans cookie ni base ni Next : `lib/db.ts` en a besoin
pour l'amorçage, et `lib/auth.ts` dépend déjà de `lib/db.ts`. Les appelants
continuent d'importer depuis `lib/auth.ts`, qui réexporte. Le parcours de bout
en bout vérifie désormais qu'**aucun bouton ni encart d'amorçage ne subsiste**
sur `/connexion`, puis entre avec le code d'`ADMIN_INITIAL`.

**Filières et niveaux ajoutables, référentiel scellé** (question 38, choix b,
19/09/2026) : l'unité peut créer ses propres filières et ses propres niveaux
depuis **Administration → Référentiel**, sans livraison de code. Une ligne
déposée qui reprend l'identifiant d'une filière de la fiche la **corrige**
(libellé, description, badge, blocs) ; un identifiant nouveau l'**ajoute**.
Un dépôt désactivé quitte les listes de rattachement sans rien effacer.

Le choix b a été préféré au choix a (filières seules) en connaissance de son
coût : la chaîne « niveau → prérequis → acquis → rapport » devient une donnée
modifiable après coup. **La contrepartie est le scellement.** Un résultat
d'évaluation recopie désormais, à côté du barème, le référentiel du module au
moment où il est passé — identifiants et libellés des filières et des niveaux,
avec la condition d'obtention (`ResultatEvaluation.referentiel`). Un rapport
se relit donc tel qu'il a été émis, même après un renommage, un retrait ou une
réorganisation. Le champ est facultatif : un rapport antérieur au 19/09/2026
s'affiche sans cette mention, il n'est pas réécrit.

Ce qui change dans le code :

- `content/referentiel-db.ts` sert les listes aux écrans (fiche versionnée
  corrigée et complétée par les dépôts actifs) ; sans base, ce sont les listes
  de la fiche, inchangées ;
- `NiveauHabilitation` n'est plus une union fermée : les codes de la fiche
  restent nommés — l'éditeur les propose toujours — et `string & {}` accepte
  les autres. `Niveau.filiere` s'ouvre de même ;
- `filtrerProfils` valide contre le référentiel **servi**, plus contre une
  liste figée : une filière déposée est acceptée au rattachement d'un module.
  À la **relecture** d'une ligne déjà enregistrée, en revanche, aucun filtrage
  n'est appliqué : une filière retirée depuis ne doit pas disparaître en
  silence du module qui la cite, elle doit rester visible pour être corrigée ;
- les écrans lisent le référentiel au lieu d'importer la constante.

**Banque de badges** (19/09/2026) : dix-sept pictogrammes dessinés dans
`components/Badge.tsx`, en SVG monochrome sur une grille de 24 — isolateur,
hotte, flacon, seringue, poche, gants, balance, sonde, filtre, déchets,
étiquette, contrôle, document, formation, sas, nettoyage, préparation,
stockage. Rien n'est téléchargé, aucune licence tierce n'entre dans le dépôt,
et le trait reste lisible en impression noir et blanc. Une filière porte le
sien ; le choix se fait sur une grille qui montre les pictogrammes, pas une
liste de noms.

**Arborescence de la banque de questions** (19/09/2026) : en tête de
**Banque de questions**, filière → niveau → module, avec le compte des
questions validées et à vérifier et une jauge par ligne. Elle ne remplace pas
la liste, elle la précède et sert à s'y rendre — un clic sur un module ouvre
la liste filtrée dessus. Sa valeur est autant dans ce qu'elle montre que dans
ce qu'elle laisse voir en creux : **un module sans question apparaît en grisé**,
et les trous de la banque sautent aux yeux.

Trois cas sont rendus fidèlement plutôt que masqués : un module rattaché à deux
niveaux figure sous chacun ; un module sans niveau est listé sous « tous
niveaux » ; une filière ou un niveau cité par un module mais absent du
référentiel apparaît sous une étiquette d'avertissement, au lieu de disparaître.
Le repli est en `<details>` : pas une ligne de script, et il fonctionne au
clavier comme le reste du site.

**Paquet A — navigation** (21/09/2026, demande « construis le paquet A
complet »). Six évolutions, livrées ensemble parce qu'elles règlent le même
défaut : les données existaient déjà en base, seul l'affichage manquait.

**A1. Accès rapide** (`components/AccesRapide.tsx`, spécifié par
`docs/ACCES-RAPIDE.md`). Le volet répond à « où puis-je aller ? » ; ce panneau
répond à « fais ce pour quoi je suis venu », et montre **avant** le clic s'il y
a quelque chose à y faire. Trois zones invariables — Reprendre, À faire, Aller
à — plus un champ de filtre. Déclenché par le hamburger, par `⌘K` / `Ctrl+K` et
par `/`.

Le hamburger change de rôle : il n'ouvre plus le volet — qui redevient une
barre latérale permanente, présente au-dessus de 62 rem et rien d'autre — mais
l'accès rapide, **une seule surface aux deux tailles** : tiroir à gauche sous
62 rem, panneau centré à 12 vh au-dessus. C'est la feuille de style qui décide ;
le balisage, les intitulés et l'ordre sont les mêmes.

Trois écarts assumés par rapport à la spécification du 19/09, tous mesurés ou
raisonnés sur pièce :

1. **« Identifiants d'agents » et « Codes d'accès » quittent la file.** Ce sont
   des écrans, pas des files d'attente : le nombre qu'on leur accolerait —
   l'effectif, le nombre de codes — n'appelle aucun acte, or c'est le compteur
   qui informe. Ils restent dans « Aller à ».
2. **« Verdicts à arbitrer » passe de l'administration au tutorat.** L'arbitrage
   est l'acte du tuteur (`peutArbitrer`, `app/admin/rapports/[id]/page.tsx`) ;
   l'administration l'exerce aussi. Les deux profils portent donc la même liste
   dans le même ordre ; seuls les compteurs diffèrent, le visa du pharmacien
   demandant un code d'administration.
3. **« Aller à » figure aussi dans le panneau de poste**, là où le § 5.2
   annonçait un panneau « qui ne répète pas la navigation ». Un lanceur dont la
   recherche n'atteint pas les écrans n'est pas un lanceur, et la main n'a pas
   à quitter le clavier pour rejoindre le volet.

Le § 9 de la spécification annonçait par ailleurs que le décompte « verdicts à
arbitrer » n'existait pas en base et serait à ajouter à `lib/pilotage-db.ts`.
**C'était faux** : `rapportsEnAttente()` renvoie déjà `verdict_brut` et
`arbitre` ; c'est un filtre, pas une requête.

**A2. Compteurs d'attente** (`lib/attente.ts`, `content/acces-rapide.ts`). Tous
viennent des fonctions qui alimentent déjà les écrans correspondants —
`compterSignalementsOuverts()`, `comptesParModule()`, `rapportsEnAttente()` :
c'est la seule façon qu'ils ne divergent pas, et le parcours de bout en bout
compare le chiffre du panneau à celui de l'écran de pilotage. **Un chiffre,
jamais une pastille de couleur seule**, et le compteur est dans le nom
accessible (« Signalements ouverts, 3 en attente »).

Distinction tenue entre les deux surfaces : **dans le panneau, un item à zéro
reste affiché** — on l'ouvre précisément pour savoir s'il y a quelque chose, et
« 0 » est le renseignement qui évite le déplacement ; **dans le volet, un
compte nul n'affiche rien** — le volet est la carte, pas la file, et un « 0 »
permanent sur chaque entrée serait du bruit. Le déclencheur, lui, ne porte
qu'une pastille de 6 px : de l'extérieur, la seule chose utile est qu'il y a
quelque chose.

**A3. « Reprendre ».** Deux sources, deux portées : l'évaluation laissée en plan
vient de la table `en_cours` (`dernierEnCours()`), donc seulement si la
progression est rattachée à un identifiant d'agent — sans rattachement, une
évaluation interrompue vit dans la page et meurt à la navigation, il n'y a rien
à reprendre et rien à annoncer ; le repère de lecture vient de `localStorage`,
local au poste. `LectureModule` écrit désormais un second repère
(`fp-lecture-dernier`) disant **quel** module a été lu en dernier : sans lui, il
faudrait balayer toutes les clés du stockage sans savoir laquelle est la plus
récente, aucune n'étant datée. La zone disparaît entièrement s'il n'y a rien à
reprendre : un cadre vide coûte une lecture pour un renseignement nul.

**A4. Fil d'habilitation** (`components/FilHabilitation.tsx`). Les six étapes de
`content/habilitation.ts`, les deux que le site couvre distinguées des quatre
qui se déroulent au poste et chez le pharmacien. Il n'est pas décoratif : il
corrige le malentendu « module validé = habilité ».

**Sur les écrans de module seulement.** L'accueil porte déjà la phrase deux
fois — en sur-titre (« étapes 1 et 2 sur 6 ») et dans l'encart « Valider un
module à l'écran ne vaut pas habilitation » ; une troisième occurrence n'aurait
rien ajouté qu'une bande de plus. C'est dans le module et dans l'évaluation que
rien ne le dit. Les pastilles ne sont pas cliquables : six cibles de 20 px
violeraient la règle de taille ; un seul lien, en fin de bande, mène aux repères.

**A5. Entrée de page** (`components/PageAnimee.tsx`). Un fondu de 160 ms à
chaque changement de chemin, coupé par `prefers-reduced-motion` comme le reste.

Ce n'est **pas** l'API *View Transitions*, qui fondrait l'ancienne page dans la
nouvelle : elle demanderait le drapeau `experimental.viewTransition` de Next —
un drapeau expérimental sur un site qui produit des documents opposables, pour
un fondu croisé au lieu d'un fondu simple. Le rapport n'y est pas.

**Deux écritures ont été retirées après mesure**, et la leçon vaut d'être
consignée : une animation d'entrée qui **déplace** le contenu est un défaut, pas
un détail.

1. La première posait `key={chemin}` sur `<main>` pour relancer l'animation.
   Jeter et reconstruire tout le sous-arbre à chaque navigation rendait le
   contenu momentanément absent : la chaîne de bout en bout est tombée trois
   fois, à trois endroits différents.
2. La seconde relançait l'animation depuis un effet, sans démontage, mais
   conservait la translation de 6 px. L'effet s'exécutant **après** la peinture,
   le contenu sautait de 6 px alors que la page était déjà cliquable — un clic
   parti pendant ces 160 ms pouvait manquer sa cible. La chaîne est retombée, à
   un quatrième endroit.

L'écriture retenue **ne joue que sur l'opacité** : la boîte ne bouge pas,
l'élément reste cliquable du premier au dernier millième, et la classe est
posée par un effet de mise en page (`useLayoutEffect`) donc avant la peinture,
sans clignotement. Deux passages complets de la chaîne, consécutifs, à
59 étapes et zéro erreur serveur.

**A6. Mode zone** (`components/ModeZone.tsx`). Interrupteur d'en-tête : cibles
portées de 44 à 52 px, corps de texte de 16 à 18 px. Ce n'est pas un réglage
d'accessibilité de plus, c'est le contexte d'usage réel de la tablette — zone
d'atmosphère contrôlée, double gantage, visière — sans pénaliser le poste de
bureau le reste du temps. Mémorisé dans `localStorage` sous une clé qui ne
désigne personne : c'est un réglage de poste, le site ne connaît pas
d'utilisateur.

S'y ajoute une correction générale, valable hors mode zone : sous
`@media (hover: none)`, les états de survol sont ramenés à leur aspect de repos.
Sans pointeur, le survol « colle » après un appui et désigne une cible que le
doigt a déjà quittée.

**Défaut de contraste trouvé en chemin, antérieur au paquet A.** Un bouton rendu
par un `<a>` héritait de `a:hover { color: var(--marque-fonce) }`, règle de
spécificité 0-1-1 qui l'emporte sur `.bouton { color: … }` (0-1-0). Sur la
variante pleine, dont le survol pose aussi `background: var(--marque-fonce)`, le
libellé passait donc à #003F65 sur un fond #003F65 : **contraste 1:1, texte
invisible au survol**. Mesuré le 21/09/2026 sur « Voir mes modules », corrigé
par `a.bouton:hover { color: var(--marque-contraste) }`, les variantes claires
gardant le bleu foncé, lisible sur `--marque-clair`.

## Inspiration PandaSuite (interactivité)

La page pandasuite.com/fr/logiciel-elearning n'était pas accessible depuis
l'environnement de travail ; les fonctions ont été relevées sur les pages
indexées (quiz, glisser-déposer, zones cliquables, vidéo, scénario, scores,
SCORM). Transposé dans les limites du brief :

| PandaSuite | Ici |
|---|---|
| quiz, scores | QCM / QIM / schéma avec barème annoncé |
| zones cliquables, glisser-déposer | schéma à compléter : repères numérotés sur l'image, légendes à écrire ou à attribuer ; éditeur au doigt et à la souris |
| retour immédiat | **mode entraînement** : correction après chaque question, justification et source, jamais enregistré |
| scénario | mises en situation (vignette + questions rattachées), désormais déposables en base |
| suivi de progression | avancement de session seulement — jamais un avancement d'habilitation |
| vidéo | ressources de nature « vidéo » rattachées aux modules |
| SCORM, gamification, embranchements | non retenus (pas de LMS ; brief ; à discuter) |

## Choix techniques

- `@vercel/postgres` (déprécié par Vercel) remplacé par `pg`. Le gabarit
  `sql\`…\`` paramètre toujours ; `requete()` sert aux listes de colonnes
  constantes.
- Stockage des documents : adaptateur `lib/stockage.ts` — Vercel Blob si un
  jeton est présent, sinon la table `fichiers`. Aucun service supplémentaire à
  provisionner sur Render.
- Schéma appliqué au premier accès sous verrou consultatif : pas d'étape de
  migration à oublier.
- Base jointe par un socket `pg` personnalisé (`lib/reseau.ts`) qui impose la
  famille d'adresses (`DATABASE_IP`, IPv4 par défaut) et complète les erreurs
  de résolution ; écouteur d'erreur sur le pool pour survivre à la coupure
  d'une connexion inactive (pause ou maintenance d'une base managée).
- Barème réglable (`content/bareme.ts`, pur) : valeurs par défaut, bornes,
  normalisation ; la notation (`noterQuestion`) et la décision (`decider`)
  reçoivent le barème en paramètre, et le résultat scellé le conserve
  (`ResultatEvaluation.bareme`) pour que rapports et registre se relisent
  avec le barème de l'époque.
- Modules déposés (`content/modules-db.ts`) lus comme des modules du modèle
  (`origine: "base"`) et fusionnés dans `content/store.ts` ; le seuil
  effectif d'un module du code est résolu à la lecture (réglage, sinon
  barème).
- Les modules restent versionnés avec le code ; la banque déposée s'y fusionne
  à la lecture (`getModuleComplet`). Un module « à rédiger » devient évaluable
  dès qu'il a des questions validées.
- Tests unitaires (`node --test` via `tsx`) sur le barème, la comparaison des
  légendes, l'analyseur d'import et le constructeur de rapport.
- Conservation des rapports activée le 19/09/2026 après examen du DPO
  (`CONSERVATION_RAPPORTS=pseudonyme`) : les résultats des agents sont
  conservés sous le seul numéro d'anonymisation (`AG-NNN`), le fichier de
  rapprochement numéro ↔ personne étant tenu hors du site (question 28,
  choix a). Le code ne change pas — ce mode existait depuis le 18/09/2026 ;
  c'est la variable d'exploitation qui bascule, et elle se pose dans le
  tableau de bord de Render, le service ayant été créé hors blueprint. Ce que
  l'examen du DPO ne tranche pas reste marqué dans `docs/RGPD.md`.
- Tableau de bord de pilotage (19/09/2026), `/admin/pilotage`, ouvert aux
  tuteurs et à l'administration. Il répond dans l'ordre à : où en est-on,
  qu'est-ce qui attend quelqu'un, où ça coince — d'où le classement des
  critères par taux d'acquis **croissant**, le plus bas en tête. Cinq filtres
  communs à tous les blocs (filière, niveau, bloc de compétence, module,
  période) : un indicateur et son graphique portent toujours sur le même
  périmètre, rappelé en clair sous le formulaire. Aucun nom n'y paraît.
  Graphiques tracés en SVG **côté serveur** — aucune bibliothèque, aucun
  script au navigateur, la page s'imprime telle quelle ; chaque figure porte
  un `aria-label` et les chiffres qu'elle résume restent écrits à côté d'elle.
  Agrégation faite **dans la base** (`lib/pilotage-db.ts`) : un rapport porte
  son résultat scellé en JSONB, détail des questions compris, et les charger
  tous pour compter en mémoire coûterait des dizaines de méga-octets par
  affichage. Le verdict compté est celui de `verdictFinal` — l'arbitrage du
  tuteur l'emporte sur un verdict brut indéterminé — transcrit une seule fois
  en SQL et vérifié de bout en bout par le parcours e2e, qui arbitre un
  rapport puis lit le tableau de bord.
  Deux conventions de lecture, nommées comme telles et non comme des normes :
  une question n'est signalée « manquée » qu'au-delà de cinq passages et
  jusqu'à 60 % de réussite ; un critère sans rapport est mis à part, comme non
  couvert, jamais classé comme mauvais. Sans conservation des rapports
  (`CONSERVATION_RAPPORTS=aucune`), la page ne montre que l'état de la banque
  et le dit.
- Illustrations de domaine (19/09/2026, images fournies par le pharmacien
  responsable) : 20 aquarelles rondes découpées des cinq planches, détourées en
  WebP 256 px (484 Ko au total), versionnées dans `public/badges/` plutôt que
  déposées en base — elles suivent le déploiement, survivent à une remise à
  zéro et se servent sans session. Deux familles cohabitent et ne se
  confondent pas : les pictogrammes SVG restent pour ce qui se rend en
  pastille (filière, 24 px), les illustrations pour la vignette d'un module
  (72 à 96 px). Mesuré : en dessous de ~72 px le dessin ne se lit plus, et
  leurs légendes internes ne se lisent à aucune taille d'écran — ce sont des
  ornements, sans valeur normative, jamais repris sur un rapport (certaines
  portent des mentions décoratives sans signification, ce qui n'a pas sa place
  sur une pièce opposable).
  Un module porte son badge (`modules_deposes.badge`) ; pour ceux déjà en
  place, une illustration est **proposée d'après le titre et l'objectif**
  (`badgeSuggere`, `content/badges.ts`) et se remplace dans le formulaire.
  Trois états distincts, sans quoi retirer un badge le ferait revenir à la
  lecture suivante : vide = jamais renseigné (proposition), `aucun` = retiré à
  la main, sinon l'identifiant choisi. Rien n'est proposé quand aucun mot ne
  correspond : une illustration fausse coûte plus cher qu'une case vide.
  Seconde série le 19/09/2026 : treize illustrations de plus, **trente-trois au
  total** (732 Ko). Quatre d'entre elles viennent d'une planche au dessin
  différent — aplats colorés, anneau plus fin — et se distinguent des autres
  dans la grille. Presque aucun texte interne cette fois, contrairement à la
  première série. Deux illustrations sont volontairement sans mot-clé de
  proposition, « Hotte à flux laminaire » et « Résultats conformes » : elles
  recouvrent un domaine déjà tenu, et inventer une distinction que les titres
  ne portent pas produirait de mauvaises propositions. L'ordre des règles est
  vérifié par des tests appariés — « tri des déchets » avant « déchet »,
  « HEPA » avant « flux d'air », « combinaison » avant « tenue »,
  « classification SGH » avant « classification ».
- Logo d'unité remplacé le 19/09/2026 (question 41, choix a) par le mandala
  « pharmacotechnie — unité de production des chimiothérapies », **partout** :
  en-tête du site, en-tête du rapport A4 et icône d'onglet, servis par les
  mêmes fichiers — `pharmaco-web.png` (192 px) et `pharmaco-icone.png`
  (180 px), palette de 160 couleurs, 15 Ko chacun, soit le poids de l'ancien,
  donc aucune page ni aucun rapport alourdi (le fichier est incrusté en
  adresse `data:` dans chaque rapport). Hauteurs de rendu portées de 44 à
  56 px à l'écran et de 36 à 48 px sur le rapport : mesuré aux trois tailles,
  ce dessin au trait fin est une tache colorée en dessous, là où l'ancien
  « P » restait lisible à 44. Mesuré aussi, la mise en page du rapport étant
  validée : la hauteur du bandeau ne bouge pas — 132 px que le logo fasse 36,
  44 ou 48 px, c'est le bloc de titre sur quatre lignes qui la fixe.
  L'empreinte SHA-256 d'un rapport porte sur la forme canonique du résultat et
  **ne couvre pas les logos** (vérifié dans `lib/sceau.ts`) : aucun rapport
  émis n'est invalidé ; seule une réimpression porte le nouveau logo.
  Cette décision **revient sur la question 24, choix b du 18/09/2026**, qui
  reportait le changement des rapports à la mise en service pour ne pas laisser
  deux générations d'une pièce opposable sans rien qui les explique. C'est
  l'empreinte qui l'a levée : les deux générations ne se distinguent que par
  l'illustration, jamais par ce qui est scellé, et le repère de version reste
  l'étiquette `vN`. La liste de mise en service (point 5) et le point 26 des
  questions ouvertes ne portent donc plus d'étape de logo.
  **Second logo d'unité ajouté le 19/09/2026** à l'opposé du premier, sur les
  écrans comme sur le rapport : le mandala et le logo HdV tiennent la gauche,
  le monogramme « P » (`public/pharmaco-p.png`, 192 px, 5,1 Ko, blanc rendu
  transparent) ferme le bandeau à droite. Taille retenue **56 px à l'écran et
  56 px sur le rapport**, par mesure et non par goût : la hauteur du bandeau
  vaut 77 px pour un logo de 48 ou 56 px, 85 px à 64 et 93 px à 72 — c'est le
  mandala à 56 px qui fixe le plancher, donc 56 ne coûte rien. Or la signature
  « pharmacotechnie » de ce disque, qui porte une large marge interne, ne
  devient lisible qu'à 72 px (mesuré à 48, 56 et 72) : payer 8 px de bandeau
  sur chaque écran pour une signature qui resterait illisible n'achète rien,
  et 72 px allongerait le bandeau de 21 %. La signature est donc assumée
  décorative, le nom de l'unité étant déjà écrit en toutes lettres à côté.
  Son `alt` est vide : le premier logo porte déjà ce nom, le répéter ferait
  entendre deux fois la même chose à un lecteur d'écran. Même mesure sur le
  rapport : en-tête de 115 px à 48 comme à 56 px, 132 px à 64.
  Logos d'unité versés dans la même banque le 19/09/2026 (question 40,
  choix b) : Préparation, Bionettoyage, Validation pharmacotechnique et
  Pharmacotechnie, **trente-sept illustrations** au total (796 Ko). Ils
  portent leur nom dans l'image, donc `forme: "libre"` — le rognage circulaire
  des autres en couperait les extrémités —, et **aucune proposition
  automatique** : un logo désigne une unité, pas un domaine ; un module
  « Bionettoyage des ZAC » reçoit l'illustration du nettoyage, pas le logo, et
  un test le vérifie. Réserve exprimée puis levée par le pharmacien
  responsable : leurs sous-titres ne se lisent pas en vignette de 96 px.
  La cohérence des deux fichiers est tenue par le type — `PICTOGRAMMES` est un
  `Record<NomPictogramme, …>`, donc une entrée oubliée ou inventée est une
  erreur de compilation, vérifié.
- TLS vers la base, degré retenu le 19/09/2026 (choix a) : `DATABASE_SSL=require`
  **et** « Enforce SSL on incoming connections » activé côté Supabase, une fois
  `base_tls` constaté chiffré. L'interrupteur n'ajoute pas de chiffrement — la
  liaison l'est déjà — il interdit d'en ouvrir une en clair, donc protège d'un
  `DATABASE_SSL=disable` posé un jour pour dépanner. `verify` (authentification
  du serveur) est reporté à un créneau avant la mise en service : le certificat
  de l'autorité de Supabase couvre-t-il l'hôte du pooler, `[à vérifier]`, et
  sinon le service perd sa base au redéploiement.
- Chiffrement de la liaison avec la base exposé dans `/api/sante`
  (`base_tls`, 19/09/2026) : le protocole est constaté à l'ouverture de chaque
  connexion du pool, sur notre propre flux (`protocoleTls`, `lib/reseau.ts`),
  pas dans la vue `pg_stat_ssl` — qui décrirait la connexion du pooler de
  session vers PostgreSQL et non la nôtre vers le pooler. Mesuré à
  l'ouverture et mémorisé, donc lu sans ouvrir de connexion : la page de
  santé sert de contrôle de santé à Render, elle ne doit pas ralentir. Sert à
  constater que la liaison est déjà chiffrée **avant** d'exiger TLS côté
  Supabase, un interrupteur posé sur une liaison en clair coupant le service
  de sa base.
- En-têtes de sécurité posés par `next.config.ts` (19/09/2026), donc sur
  toutes les réponses — pages, routes d'API, fichiers statiques, et jusqu'aux
  redirections et aux 401 du middleware, mesurés : `poweredByHeader: false`
  retire `X-Powered-By: Next.js` (défaut de Next, `config-shared.js`), qui
  annonçait la pile technique ; `Content-Security-Policy: frame-ancestors
  'self'`, doublé de `X-Frame-Options: SAMEORIGIN` pour les navigateurs
  anciens, interdit à toute autre origine d'enfermer une page dans une iframe
  (détournement de clic). `'self'` et non `'none'` : les documents de synthèse
  PDF s'affichent dans une iframe de même origine (`/api/fichiers/<id>`,
  `components/Evaluation.tsx`). Ce n'est pas une politique de sécurité du
  contenu complète : sans `script-src`, elle ne protège pas de l'injection de
  script — non fait, à décider.

## Suppression d'un code d'accès : confirmée par le code de l'administrateur (21/09/2026)

Demandé le 21/09/2026 : *« Pour la suppression des utilisateurs ne l'autorise
que par administrateur »*, puis *« Suppression avec saisi mot de passe par
administrateur de l'utilisateur »*.

**État avant.** La suppression était déjà réservée au rôle `admin`
(`sessionRequise("admin")`, `app/actions.ts`), et le bouton n'était affiché
qu'à lui. La première moitié de la consigne était donc déjà tenue ; c'est la
seconde qui manquait : l'acte partait au premier clic.

**Ce qui est posé.** Le formulaire est replié derrière « Supprimer… » et
demande le **code qui a ouvert la session en cours**, comparé à son empreinte
(`confirmerCodeDeSession`, `lib/auth.ts`). Le site n'a pas de mots de passe :
le code d'accès en tient lieu, et c'est lui qu'on retape.

**Pourquoi le code de *cette* session et non n'importe quel code
d'administration.** Confirmer, c'est prouver qu'on est le porteur de la
session ouverte, pas qu'on connaît un code d'administration quelconque. Si
n'importe quel code admin valait confirmation, un second administrateur
passant devant un écran laissé ouvert pourrait supprimer sous l'identité du
premier — et le journal porterait le mauvais profil.

**Deux barrières, deux questions.** Le rôle dit ce que la session a le droit
de faire ; la confirmation dit qui est devant l'écran. Sur une tablette
laissée ouverte en zone, seule la seconde tient.

**Échecs comptés par le limiteur de connexion** (`lib/limiteur.ts`), et une
confirmation juste efface le compteur, exactement comme une connexion. Sans
cela, la même devinette serait comptée d'un côté et libre de l'autre.
Conséquence assumée : cinq saisies fausses bloquent l'adresse un quart
d'heure, y compris pour se reconnecter — c'est le comportement de la
connexion, appliqué au même secret.

**Une normalisation unique** (`normaliserCode`, `lib/codes.ts`), partagée par
la connexion et la confirmation : sans elle, un code accepté à l'entrée
pouvait être refusé à la confirmation selon les espaces et la casse.

**Refus journalisé** sous `suppression-code-refusee`, avec son motif
(`code-invalide`, `bloque`, `indisponible`) : une tentative qui échoue est
précisément ce qu'on veut relire après coup. Vérifié de bout en bout.

**Son propre code ne se supprime pas** (tranché le 21/09/2026, question 41) :
supprimer le code de sa propre session, c'est se fermer la porte, et si
c'était le dernier code `admin` actif, la remise en service passerait par
l'hébergeur (`ADMIN_INITIAL` reposé puis redéploiement, l'amorçage ne
s'ouvrant qu'en l'absence d'administrateur actif).

Le refus tombe **avant** la confirmation, et aucun champ de code n'est même
présenté : la question n'est pas de savoir qui est devant l'écran, elle ne se
pose plus. Le contrôle reste affiché, inactif, avec le motif écrit — un
bouton qu'on retire sans rien dire laisse chercher ; un bouton inactif qui
s'explique clôt la question. Le serveur refuse quand même, indépendamment de
ce que l'écran présente : le parcours réactive le bouton dans la page et
vérifie que l'action est rejetée.

Pour supprimer ce code-là : ouvrir une session avec un autre code
d'administration.

**Révocation de son propre code : même confirmation** (tranché le 21/09/2026,
question 42, choix a). Elle ferme la session aussi sûrement que la
suppression, et un code révoqué ne permet plus de se reconnecter pour le
réactiver : même verrouillage, donc même barrière. Elle reste **possible** —
on peut vouloir couper son propre accès — mais elle cesse de partir au clic.
Révoquer le code d'un **autre** reste d'un clic, sans confirmation : c'est le
geste d'urgence quand un code circule, et le brider coûterait des secondes au
pire moment.

**Défaut corrigé au passage : l'action de bascule ne revérifiait pas le rôle
de la cible.** `actionBasculerCode` exigeait `sessionRequise("tuteur")` mais
n'appelait pas `peutGererRole` ; l'écran n'affichait les boutons qu'à qui
pouvait les actionner, et c'était la seule protection. Une requête forgée
depuis une session de tutorat révoquait donc un code d'administration. Cela
contredisait la règle écrite en tête de `app/actions.ts` — « la protection ne
repose jamais sur le fait que l'écran soit affiché ou non ». Le défaut
**précède** les travaux du 21/09/2026 ; il a été trouvé en posant la
confirmation de révocation. Corrigé, et le parcours le mesure : une session de
tutorat modifie l'identifiant caché d'un formulaire qui lui est offert pour
viser un code d'administration, et l'action est refusée puis journalisée
(`bascule-code-refusee`).

**Hors périmètre, inchangé.** La *révocation* d'un code reste au tuteur et
sans confirmation : elle est réversible, et c'est le geste d'urgence quand un
code circule. La clôture d'un identifiant d'agent n'est pas une suppression.
Aucun agent ne se supprime : les rapports s'y rattachent.

## Récapitulatif avant la validation d'une évaluation (21/09/2026)

Retenu d'une liste de propositions d'ergonomie soumise le 21/09/2026 ; c'est
la seule des huit qui protégeait un acte plutôt qu'un confort.

**Ce qui n'allait pas.** « Valider l'évaluation » était actif dès **une
seule** question renseignée et corrigeait au premier clic. La barre de
passation disait *combien* de questions étaient renseignées, jamais
*lesquelles* manquaient. Avec des gants, sur une tablette, c'est le geste
qu'on fait sans le vouloir.

**Ce qui est posé.** Un panneau modal s'ouvre : le compte renseignées sur
total, les questions sans réponse **nommées** et cliquables — chacune ramène
à la question, qui prend le focus —, ce que la validation engage, puis deux
actions. Le second geste est à une autre place et sous un autre libellé que le
premier : « Valider définitivement » n'est pas « Valider l'évaluation ».

Échap et « Revenir aux questions » sortent toujours, la tabulation ne quitte
pas le panneau : ce n'est donc pas un piège au clavier (WCAG 2.1.2).

**Portée, sans l'exagérer.** Le résultat n'est pas le rapport : l'émission
reste un geste distinct. Ce n'est donc pas une pièce opposable qui partait au
clic, c'est le score qui y sera porté.

**Défaut corrigé au passage : les traces de progression n'avaient pas
d'ordre.** La sauvegarde automatique de la session en cours (700 ms) et son
effacement après correction étaient deux requêtes concurrentes. Quand plus de
700 ms séparaient la dernière réponse de la validation, la sauvegarde partait
pendant la correction et pouvait être traitée **après** l'effacement : la
session en cours ressuscitait, et l'apprenant se voyait proposer de
« reprendre » une évaluation qu'il venait de valider. Le récapitulatif, qui
ajoute précisément cette seconde, a rendu le défaut systématique — la chaîne
de bout en bout l'a fait tomber. Les envois d'une même session sont désormais
mis à la file : ils gardent leur ordre. Le défaut **précède** ce travail ; il
se déclenchait dès qu'un apprenant marquait une pause avant de valider.

## Le dépôt passe en privé avant d'accueillir le contenu des portfolios (22/09/2026)

Huit documents de l'unité ont été fournis le 22/09/2026 : les quatre fiches
d'habilitation (pharmacien/interne, préparateur, aide en pharmacie, agent
d'entretien), la version de travail de la fiche pharmacien, et trois
portfolios (préparateur, pool de remplacement, interne).

**Ce qu'ils portent, au-delà des compétences.** Quatre-vingt-cinq références
de documents qualité internes distinctes, des numéros de poste téléphonique,
deux boîtes aux lettres fonctionnelles du service, les initiales des
intervenants, l'itinéraire d'accès badgé à la zone de production, les
effectifs et les horaires.

**L'état du dépôt à ce moment-là.** `zdmfcdpkn4-png/PharmaTechX` était
**public** depuis sa création le 18/09/2026 : aucun fork, aucune étoile, cinq
références internes réelles déjà poussées. Intégrer les portfolios et pousser
les aurait publiés sur github.com, et l'historique Git les aurait conservés
après suppression.

**Tranché (question 43, choix a).** Le dépôt passe en privé ; le contenu est
ensuite intégré sans contrainte de forme.

Les deux autres voies ont été écartées. Garder le dépôt public en n'y mettant
que les libellés de compétence aurait fait de la rédaction des 56 modules un
exercice de contournement permanent — ces textes citeront des références
internes — et contredit la décision du 19/09 (question 10, choix a : les
textes vivent dans le code). Tout intégrer en restant public revenait à
publier des adresses fonctionnelles et la description des accès d'une zone de
production de cytotoxiques.

**Ce que la bascule ne fait pas.** Elle n'efface pas ce qui a déjà été
public. Avec cinq références, trois jours d'existence et aucun fork,
l'exposition passée est faible — elle n'est pas nulle.

**Le geste appartient au titulaire du dépôt.** Aucun outil de cette session
ne change la visibilité d'un dépôt : GitHub → Settings → General → Danger
Zone → Change repository visibility. `[à vérifier]` la connexion Render
survit-elle au changement sans réautorisation de l'accès GitHub.

## Un vivier unique de critères, porté métier par métier (22/09/2026)

Quatre fiches d'habilitation coexistent dans l'unité — pharmacien/interne,
préparateur, aide en pharmacie, agent d'entretien — chacune avec sa propre
échelle de niveaux. Le site n'en connaissait qu'une, celle du préparateur.

**Tranché (question 44, choix c).** Un vivier unique de critères. Chaque
critère porte les métiers auxquels il s'applique et, **par métier**, son
niveau, son caractère obligatoire et le libellé de sa fiche d'origine. Un
même texte de formation sert les quatre.

**Pourquoi pas quatre référentiels séparés (choix b).** Le recouvrement est
réel : hygiène et habillage, sens de circulation, conduite à tenir en cas
d'incident, fonctionnement général de l'unité, décontamination des plateaux
et des containers figurent sur au moins trois des quatre fiches. Quatre
textes pour la même compétence, ce sont quatre révisions à tenir et quatre
occasions de divergence sur une pièce opposable.

**Pourquoi pas le préparateur seul (choix a).** D'après le portfolio interne
fourni, l'unité compte 4 pharmaciens et des internes, 16 préparateurs
formés, 9 aides de pharmacie et 3 agents d'entretien. Le préparateur est la
moitié de l'effectif ; s'en tenir à lui laissait l'autre moitié sans site.
Le portfolio du pool de remplacement donne des ETP et non des personnes
(7,5 / 1,5 / 1) : les deux comptes ne se mélangent pas.

**Le coût assumé.** Les quatre fiches sont quatre documents qualité
distincts, avec leurs références et leurs lettres de version. Un vivier
commun brouille cette frontière : si une fiche est révisée seule, le vivier
doit porter une version par métier. C'est pris en compte, pas écarté.

**Le libellé reste celui de la fiche.** Une même compétence ne s'écrit pas
pareil d'une fiche à l'autre. C'est le libellé du métier concerné qui est
rendu à l'écran et sur le rapport : autrement, la pièce produite ne
correspondrait plus au document opposable qu'elle prétend servir.

## L'échelle du préparateur corrigée, le bloc 7 ramené à sa source (22/09/2026)

Les quatre fiches d'habilitation officielles, fournies le 22/09/2026, ont
contredit le code sur trois points. Le document transcrit à l'ouverture du
projet — « onze pages A4 paysage, sept blocs thématiques » — était une
**refonte**, pas le document qualité. L'en-tête de `content/habilitation.ts`
ne signalait comme adaptations que le marquage « O » et la correspondance
blocs ↔ niveaux : les codes de niveaux venaient donc vraisemblablement de
cette refonte. Je ne peux pas le vérifier, et je ne prétends pas le savoir.

**Ce qui est corrigé, sans arbitrage — le document officiel fait foi.**

| Ce que portait le code | Ce que dit la fiche |
|---|---|
| Niveaux `P1` / `P2` au préparatoire | **`N1b`**. Les onze critères du bloc 6 y passent. |
| Un « référent préparatoire » (`P2`) | Il n'existe **qu'un** niveau référent, `N3`. |
| `N2` = « `N1c` + bloc 5 en autonomie » | « Habilitation acquise si niveau 1a + 1b + 1c » : les trois branches réunies. |
| `N1c` seule branche sous `N1a` | Deux branches : « Niveau 1 : 1a+1b **ou** 1a+1c ». |
| `N3` = « critères obligatoires des niveaux détenus » | **100 %** des critères de 1a+1b+1c, obligatoires *et* non obligatoires — la fiche le précise. |

**Tranché (question 45, choix b) : le bloc 7 ne porte plus qu'un critère.**

Des six critères d'« Encadrement et référent », un seul a une source : la
participation à la formation d'au moins un préparateur. Les cinq autres —
évaluer et tracer les compétences d'un apprenant, rédiger et réviser des
procédures, animer des groupes de travail, CAPA, veille — ne figurent dans
**aucune** des quatre fiches ; celui des non-conformités faisait de surcroît
doublon avec `B3-09`.

Et une objection de nature, pas seulement de source : une ancienneté ou un
parrainage **ne s'évalue pas par QCM**. Le site couvre les étapes 1 et 2,
théorie et connaissances. Ce que la fiche exige encore du niveau référent —
100 % des critères inférieurs, plus d'une année d'expérience — est une
condition d'éligibilité, et elle est portée par `niveaux[].condition`, lue
par le pharmacien à l'étape 5.

Écartés : garder les six en les marquant « hors fiche » (cinq taches durables
sur une pièce opposable, et cinq emplacements de module qui ne seraient
jamais écrits — « animer un groupe de travail » n'est pas un contenu de
formation) ; supprimer le bloc entier (cela effaçait le seul endroit où le
site nomme l'acte de tutorat).

**Le compte passe de 58 à 53 critères**, 40 obligatoires, 2 rédigés.

**Ce qui n'est pas corrigé, et pourquoi.** Le marquage « O ». La source
existe désormais — les quatre fiches le portent, 44 marques sur le
préparateur — mais les critères d'ici **agrègent** plusieurs lignes du
portfolio : le marquage ne se reporte pas ligne à ligne. `arbitrageEnAttente`
le dit maintenant en ces termes, au lieu de laisser croire qu'aucune source
n'existe.

**Les rattachements orphelins se signalent, ils ne s'effacent pas.**
`niveauxOrphelins()` (`content/referentiel-db.ts`) relit les modules déposés,
les réglages de modules, les documents déposés et les prérequis des niveaux
déposés, et liste ceux qui citent un code inconnu. `/admin/referentiel`
l'affiche en tête. Rien n'est supprimé sur ce constat : effacer en silence un
rattachement que quelqu'un a posé sciemment, sans qu'il l'apprenne, serait
pire que l'orphelin.

## Le site reste aux étapes 1 et 2 ; le portfolio reste papier (22/09/2026)

Les portfolios fournis le 22/09/2026 couvrent les **étapes 3 et 4** de la
chaîne d'habilitation — compagnonnage au poste et évaluation pratique — avec
trois états (Vu / En cours / Acquis), une double colonne « en doublon / en
autonomie », le formateur, la date, et une colonne « Documents supports »
portant 85 références de documents qualité internes.

**Tranché (question 47, choix a).** Le site ne les porte pas. Il reste aux
étapes 1 et 2 — formation théorique, évaluation des connaissances — et
continue de le dire sur chaque rapport. Ce qu'il produit, le rapport
numéroté, scellé et visé, alimente la colonne « Outils / Preuve de
compétence » ajoutée à la fiche pharmacien.

**Ce que cela ferme.** Porter le portfolio dans le site (choix b) aurait été
un module entier : une centaine de lignes, trois états, deux colonnes, par
agent. Cela aurait surtout changé la nature du site — il serait devenu le
dossier d'habilitation lui-même, et non la preuve d'une de ses étapes. La
frontière reste nette, et c'est elle qui rend le rapport lisible : il dit ce
qu'il prouve et ce qu'il ne prouve pas.

**Ce que cela coûte, et il faut le dire.** C'était l'argument contre ce
choix, et il tient : les 85 références n'entrent pas toutes dans le site.
Celles qui documentent un critère couvert par un module gardent leur place —
`/admin/documents` rattache un document à un module ou à un critère, et c'est
exactement l'étape 1. Celles qui ne documentent qu'une ligne de portfolio (un
geste, une mise en situation, une séquence de l'agenda) restent sur le
papier. La part exacte reste `[à préciser]` tant que le rattachement n'est
pas fait.

**Écarté aussi (choix c) :** afficher le portfolio sans l'enregistrer. Cela
donnait un emploi immédiat aux références, mais au prix de deux systèmes à
tenir — le programme à l'écran, la notation sur le papier — qui divergent à
la première révision du portfolio.

## Mention de preuve pour la fiche d'habilitation (22/09/2026)

Depuis la décision 47, la colonne « Outils / Preuve de compétence » de la
fiche est la **seule** interface entre le site et le dossier d'habilitation.
Elle se remplissait à la main, en recopiant depuis l'écran.

**Tranché (question 48, choix b).** Le site compose la mention et la donne à
copier :

    PharmaTechX — RAP-2026-0001 — 22/09/2026 — Comportement en ZAC — 92 % — acquis

Six segments : l'outil, le numéro, la date de passation, le module, le score,
le verdict. Un bouton « Copier la mention » sur la page du rapport et une
colonne dans la liste (`lib/mention.ts`, `components/CopierMention.tsx`).

**Deux règles font la valeur de la mention.**

*Seul un rapport clos en donne une.* Avant la clôture, l'arbitrage du tuteur
peut encore changer le verdict. Une cellule recopiée trop tôt dans un
document Word deviendrait fausse en silence, le Word ne se mettant pas à
jour. Un rapport annulé se refuse sur son propre motif.

*L'empreinte n'y figure pas.* Elle a sa place sur le rapport, pas sur le
renvoi : douze caractères hexadécimaux recopiés à la main sont une source
d'erreur de transcription, et une empreinte mal recopiée ferait passer un
rapport correct pour falsifié. Le chemin de vérification reste : retrouver le
rapport par son numéro, y lire l'empreinte. Un test l'impose — six segments,
aucune suite hexadécimale.

**Sans mise en service prononcée**, la mention est préfixée de « Phase
d'essai — ne vaut pas preuve » : elle ne peut pas dire le contraire du
rapport qu'elle cite.

Écarté : le numéro seul (`RAP-2026-0001` ne dit ni ce qui a été évalué, ni
quand, ni avec quel résultat, à qui n'a pas le site ouvert).

## La correction et la sauvegarde en cours, deuxième passe (22/09/2026)

Le 21/09/2026, la file `fileTraces` a été posée pour ordonner les écritures
de progression. **Elle ne suffisait pas**, et la chaîne de bout en bout l'a
montré : une passe sur quatre échouait encore sur « session en cours effacée
après correction ».

**Ce que la file ne couvrait pas.** Elle ordonne les écritures du client
entre elles. Or l'effacement réel n'est pas fait par le client :
`enregistrerEvaluation` (`lib/progression.ts`) supprime `en_cours` **côté
serveur**, dans la requête de correction, qui passe par une autre route et
n'entre donc pas dans la file. Une sauvegarde `en_cours` encore en attente ou
en vol arrivait après la correction et ressuscitait la ligne : l'apprenant se
voyait proposer de reprendre l'évaluation qu'il venait de valider.

**Corrigé** en annulant le minuteur de sauvegarde et en vidant la file avant
d'envoyer la correction.

**Une fausse piste, consignée parce qu'elle a coûté une passe.** J'ai d'abord
cru à une requête annulée par la navigation et posé `keepalive` sur
l'effacement. `keepalive` fait survivre une requête **déjà émise** au
déchargement de la page ; il ne fait rien pour une requête encore en file, qui
n'est jamais émise. La chaîne a continué d'échouer. L'option est conservée là
où elle sert vraiment — « Recommencer », seul chemin où le client est le seul
à effacer — avec un commentaire qui dit ce qu'elle ne couvre pas.

**Mesuré** : trois passes consécutives de la chaîne complète, 64 étapes
chacune, sans échec.

## Ancienneté des quiz validés, sans échéance prononcée (22/09/2026)

Les quatre fiches d'habilitation demandent une réévaluation tous les deux
ans, et la fiche pharmacien fait de « Validation ou réalisation des **quiz de
formation** » un critère **obligatoire** de son bloc Réhabilitation : c'est
la seule ligne des documents de l'unité qui désigne nommément ce que ce site
produit. Or le site affichait « revalidation 24 mois » sur la page d'un
module, et rien de plus : aucune échéance n'était calculée pour personne.

**Tranché (question 49, choix b).** Le site dit **l'ancienneté**, jamais
l'échéance. `/admin/pilotage#anciennete` liste, pour chaque agent et chaque
module, la date du dernier rapport **clos** et le temps écoulé depuis. Un
cinquième item entre dans la file d'attente du tutorat : « Quiz de plus de
24 mois ».

**Pourquoi pas l'échéance (choix c).** Les deux ans courent depuis
l'habilitation prononcée par le pharmacien — étape 5, hors du site. Une date
calculée à partir du dernier quiz serait un approchant, pas la date
réglementaire. L'afficher sur un outil adossé à un dossier qualité créerait
une assurance fausse, pire que pas de date du tout. La page le dit en toutes
lettres, et un test de bout en bout vérifie qu'aucune échéance n'y figure.

**Seuls les rapports clos comptent** : un rapport émis mais non visé n'est pas
une validation. L'âge se calcule avec `AGE()`, donc en mois de calendrier et
non en tranches de trente jours.

**L'item est ajouté en fin de file**, et c'est délibéré : les quatre
existants gardent leur rang, donc leur place sous la main. Réordonner
détruirait la mémoire spatiale qui fait tout le gain de vitesse (point 40 de
`QUESTIONS-OUVERTES.md`). Le plafond de cinq items est atteint.

## Prompt de génération de questions à partir d'un document (22/09/2026)

Demandé le 22/09/2026 : un prompt à copier, pour faire écrire à un assistant
dix questions QIM ou QCM à partir d'un document joint, sur un modèle fourni
par le pharmacien responsable — trois niveaux de difficulté, un extrait du
document recopié mot pour mot sous chaque proposition, les pièges déclarés.

**Ce qui est posé.** `promptGeneration("QIM" | "QCM")`
(`content/prompt-depot.ts`), copiable depuis l'écran de dépôt
(`components/PromptGeneration.tsx`), à côté du prompt de mise en forme qui
existait déjà. Deux variantes et non une : dans le modèle, chaque répartition
des propositions vraies totalise dix questions, donc un lot est d'un seul
type.

**Adapté au site sur quatre points que le code impose :**

1. **« (plusieurs réponses possibles) » sur tout QCM.** Le site affiche un QCM
   en boutons radio si son énoncé ne contient pas le mot « plusieurs »
   (`estUneSeule`, `components/Evaluation.tsx`). Avec la consigne du modèle,
   huit QCM sur dix auraient été impossibles à réussir, et les deux autres
   auraient révélé qu'ils n'avaient qu'une réponse.
2. **« Réponses : » liste les lettres à cocher**, « Réponses : aucune » le cas
   échéant. Pour un QCM « lesquelles sont fausses ? », ce sont donc les
   fausses.
3. **Ni « (V) » ni « (F) » en fin de proposition**, le corrigé étant sur sa
   ligne.
4. **Ni « Éliminatoire » ni « Réservée à l'évaluation »** : décisions du
   tuteur, pas d'une IA.

Adaptations de forme, réversibles : « sources jointes à cette conversation »
au lieu de « sources sélectionnées » ; exemples d'inversion pris en
pharmacotechnie (surpression/dépression, amont/aval, entrée/sortie,
propre/stérile) au lieu de la physiologie ; « éponyme » retiré ; « mauvaise
structure » devenu « mauvais équipement, local ou poste » ; une ligne
« Source » ajoutée, qui ne recopie que la référence portée par le document.
L'exemple de format n'utilise que des emplacements entre crochets : aucun
contenu pharmaceutique n'y est inventé.

**L'analyseur lit désormais trois lignes de plus.** « Extrait X », « Pièges »
et « Difficulté » sont versés dans la justification, affichée à l'apprenant
après la correction. Sans cela, un extrait placé sous sa proposition était
**collé au texte de la proposition** : l'apprenant aurait lu la phrase du
document qui donne la réponse. L'analyseur signale aussi un extrait sans
proposition, et une proposition sans extrait quand les autres en ont. « Réponses
vraies : aucune » est lu comme « Réponses : aucune ».

**Défaut préexistant corrigé au passage.** Le verdict en fin de proposition
était cherché sans exiger qu'il soit un mot séparé : la dernière lettre d'un
mot finissant par « f » ou « v » était prise pour un verdict. « Le test est
positif » devenait « Le test est positi », marqué Faux ; « curatif », « neuf »,
« actif », « négatif » de même — **sans aucun avertissement**, et quand une
ligne « Réponses » suivait, elle rétablissait le verdict mais pas la lettre
perdue. Le marqueur doit maintenant être un jeton séparé. Reste ambigu, et
lui seul : un « V » ou un « F » isolé qui ferait partie de la phrase
(« le facteur V »), d'où la règle 3 ci-dessus.

`[à vérifier]` : les questions déjà déposées dont une proposition finissait
par « f » ou « v » sans marqueur entre parenthèses ont pu être tronquées. Le
correctif ne les répare pas ; elles se retrouvent dans la banque, où la
règle des quatre yeux les a normalement fait relire.

## Trois niveaux de question, sous-menus de la barre (22/09/2026)

Demandé le 22/09/2026, avec deux autres points traités à part (schéma à caches
corrigé par le tuteur : question 52 ; format à remettre dans l'ordre : voir
plus bas).

**Niveau de question : initial, intermédiaire, avancé** — « pour toutes les
questions, en corrélation avec le prompt ». C'est la réponse à la question 51 :
le niveau devient un **champ** de la question, et non plus une mention dans la
justification.

- Colonne `questions.niveau_question`, contrainte aux trois valeurs ; `NULL`
  vaut « à préciser ». Nommé `niveauQuestion` dans le code, pour ne pas le
  confondre avec les niveaux d'habilitation N1a à N3.
- Éditeur : une liste « Niveau de la question », **sans valeur par défaut** —
  « À préciser » tant que personne n'a tranché.
- Banque : une étiquette par question (« Niveau à préciser » en orange quand il
  manque) et un filtre par niveau.
- Dépôt texte : ligne « Niveau : initial | intermédiaire | avancé », lue dans
  tous les formats (QCM, QIM, schéma, séquence, texte à trous). « Difficulté : »
  et « base » restent lus, pour les réponses produites avec le premier modèle.
  Dépôt JSON : champ `niveau` (ou `niveauQuestion`, ou `difficulte`).
- Les deux prompts emploient le même vocabulaire que le site. Celui de
  génération écrit « Niveau : initial » au lieu de « Difficulté : base » ;
  celui de mise en forme ne transcrit le niveau que si le texte source le
  donne.

Le niveau **ne change pas les tirages**. L'argument de la question 51 tient :
un tirage « Habilitation » qui écarterait les questions « avancé » retirerait
de l'évaluation opposable les questions de raisonnement, sur la foi d'une
étiquette. Le niveau sert à équilibrer la banque.

Les **14 questions des deux modules rédigés** (versionnées avec le code) n'ont
pas de niveau et restent « à préciser » : leur niveau est un jugement
pédagogique qui revient à leur auteur.

**Sous-menus de la barre principale** — « pour dédensifier la longueur de la
barre ». Les trois sous-parties de l'administration (Suivi, Contenu, Réglages)
existaient depuis le 19/09 mais ne se repliaient pas : groupe ouvert, les
seize liens s'affichaient d'un bloc. Elles deviennent des sous-menus
repliables, selon la règle des groupes : ouvert de lui-même s'il porte la page
courante, un choix fait à la main l'emporte ensuite. Replié, un sous-menu
montre la somme de ses comptes en attente — sans quoi « Rapports 3 »
disparaîtrait avec lui. La règle d'ouverture (`lib/rail.ts`) ne laisse pas la
page « Accès » (`/admin`) englober toute l'administration.

**Format « remettre dans l'ordre » : déjà en place.** La séquence à ordonner
existe depuis le 19/09/2026, avec un barème propre (`ordre`), identique à
celui des QIM par défaut et réglable séparément dans `/admin/bareme` : une
étape à sa place rapporte sa part, une étape mal placée la retire. Rien n'a
été reconstruit ; un test fixe désormais ces deux propriétés.

## Schéma à découvrir, jugé par le tuteur (22/09/2026)

Demandé le 22/09/2026 : « question type schéma avec des caches types Anki
posés par le créateur de la question, correction vrai ou faux à faire avec le
tuteur ». **Tranché (question 52, choix b)** : le tuteur, assis à côté de
l'apprenant, juge sur le même écran et confirme par son propre code ; le
résultat est scellé en une fois.

**Ce n'est pas un nouveau format, c'est un troisième mode du schéma.** Le
schéma à compléter avait déjà l'image, les caches posés par le créateur et le
mot sous chaque cache ; il se répondait en écrivant ou en choisissant. Le mode
« découvrir » (`modeReponse = 'decouvrir'`) garde tout cela et retire la
saisie : l'apprenant dit à voix haute ce que cache chaque numéro, lève le
cache — l'image apparaît dessous, le mot s'affiche — et la réponse est jugée
**juste** ou **fausse**, cache par cache. Même éditeur, même barème (`schema`),
même rapport. Le choix du mode se fait dans l'éditeur ; le dépôt texte crée,
comme avant, un schéma « à écrire ».

**Qui juge.**

- En **évaluation**, le tuteur. Il coche « Juste » ou « Faux » sous chaque
  cache levé, puis tape son code au récapitulatif qui précède la validation.
  Le serveur accepte n'importe quel code actif de **tutorat ou
  d'administration**, sauf celui qui a ouvert la session : il jugerait sa
  propre évaluation. Un code de poste ne juge pas. Les codes refusés passent
  par le limiteur de la connexion — sans quoi ce champ servirait à deviner
  les codes de tutorat sans limite. Le code est vérifié, jamais conservé,
  effacé de la page après chaque tentative ; refusé, il se retape sans que les
  réponses ni les jugements soient perdus.
- En **entraînement**, l'apprenant lui-même, à la manière d'Anki : « Je
  savais » / « Je ne savais pas ». Aucun code.

**Ce que le résultat scelle** : le jugement de chaque cache (juste, faux, non
jugé), et **qui a jugé** — « Tutorat · libellé du code », ou
« auto-évaluation » en entraînement. Le rapport imprimé, l'écran du rapport et
le résultat affiché portent la mention ; l'acte est journalisé
(`evaluation:jugement-tuteur`, nombre de caches et de questions).

**Un cache non jugé compte comme une légende vide** : la part « sans réponse »
du barème du schéma (0 par défaut). Conséquence voulue : se passer du tuteur
ne rapporte rien, mais ne bloque pas l'apprenant. S'il n'y a aucun cache
jugé, rien n'est à confirmer, et aucun code n'est demandé.

**Le mot part avec la question.** C'est la seule exception à la règle « les
réponses ne quittent pas le serveur avant la correction » : le cache doit se
lever sans aller-retour. Ce n'est pas un secret de plus livré au navigateur —
l'image servie porte déjà, sous chaque cache, le mot d'origine. Ce qui garde
l'épreuve, c'est la présence du tuteur.

**Un résultat d'entraînement ne s'émet plus en rapport** (règle ajoutée).
Elle valait dans les faits — l'entraînement corrige une question à la fois —
mais le serveur ne l'imposait pas : une requête forgée en mode entraînement
produisait un résultat scellé, et donc émissible, sans les questions
réservées. L'auto-évaluation l'aurait aggravé : un apprenant se serait jugé
lui-même, puis aurait porté ce jugement au rapport. Le mode est désormais
scellé dans chaque résultat, et l'émission refuse `entrainement`. Un résultat
scellé avant le 22/09/2026 n'a pas de mode : il reste émissible, comme avant.

**Limites, dites telles quelles.**

- Le code prouve qu'il a été tapé, pas que le tuteur a regardé chaque
  réponse. C'était l'argument contre le choix b ; il reste vrai.
- En évaluation, ce schéma ne se passe plus sans tuteur présent — sinon ses
  caches comptent sans réponse.
- Sans base (mode ouvert), aucun code n'est vérifiable : un cache jugé ne peut
  l'être qu'en entraînement, et le serveur le dit.

**Corrigé au passage, trois défauts préexistants** :

- « Nouveau tirage » et « Retravailler les questions ratées » ne remettaient
  pas à zéro les rangs des séquences ni les vignettes des textes à trous : une
  question retirée au tirage suivant revenait pré-remplie.
- Le rapport imprimé classait une séquence ou un texte à trous en « QCM
  multiple ».
- Le panneau de récapitulatif reprenait le focus à chaque rendu de la page ;
  sans conséquence tant que rien ne s'y tapait, bloquant pour le champ du code.

Et une attente fragile du parcours de bout en bout (suppression d'un code
refusée, étape 14c) : elle attendait une alerte déjà présente à l'écran, et
ouvrait parfois le journal avant que le refus y soit écrit. Elle attend
désormais la réponse de l'action.

## Programme à la carte : le parcours dégradé (22/09/2026)

**Tranché (question 50).** Réponse du pharmacien responsable : « pour un profil
dégradé, pouvoir faire un programme de modules à la carte validé par le tuteur
ou l'admin », puis « b » : le construire, comme décidé le 18/09/2026
(question 36, choix b — un parcours nommé, composé à la main, marqué
« dégradé » partout). Ma recommandation était de l'abandonner, la fiche
officielle portant déjà « Niveau 1 : 1a+1b ou 1a+1c » ; elle n'a pas été
retenue, et c'est consigné ici.

**Lecture retenue.** Un programme **nommé**, et non un programme par agent :
c'est ce que disait la décision du 18/09, et un profil, dans ce site, est un
code de poste. Le programme se rattache donc à un **code de poste** — le
« profil dégradé » — ou se choisit à l'accueil. Si « à la carte » voulait dire
un programme par identifiant d'agent, c'est une autre construction : à dire.

**Ce qui est construit.**

- `/admin/programmes` (tutorat et administration) : nom, destinataire, **motif
  de l'écart à la fiche**, et les modules cochés un à un, avec un rang pour
  l'ordre (sans rang : l'ordre de la fiche). Modules du code et modules
  déposés publiés.
- Un programme naît **brouillon**, invisible des postes. Il est **validé** par
  un code de tutorat ou d'administration, nommé sur le programme ; il faut un
  nom, un motif et un module. **Toute modification le renvoie en brouillon** :
  un programme validé ne change pas en silence. **Retiré**, il quitte les
  postes et reste lisible ; il ne se supprime pas.
- Accueil : chaque programme validé s'ajoute aux deux parcours de la fiche,
  étiqueté « dégradé ». Ouvert, il remplace la composition par filière et
  niveau par ses modules, **dans son ordre**, avec un bandeau : composé hors
  de la fiche, validé par qui et quand, « ne conduit pas, à lui seul, à un
  niveau de la fiche ».
- Un code de poste peut **s'ouvrir d'office** sur un programme validé (choix
  à la création du code). Si le programme n'est plus validé, le poste suit la
  fiche et l'écran le dit.
- Page de module et d'évaluation : entré par le programme, on enchaîne dans
  son ordre — « module suivant » est celui du programme, et chaque lien garde
  le programme.
- Rapport téléchargé : la ligne « Parcours » porte « Programme à la carte
  « … » — parcours dégradé, validé par … le … ». Le résultat scellé, lui, ne
  change pas : un critère évalué vaut ce qu'il vaut, quel que soit le chemin
  qui y mène. Le rapport enregistré n'imprime pas de parcours, comme avant.
- Journal : `programme:creation`, `programme:modification`,
  `programme:validation`, `programme:retrait` ; le code de poste créé sur un
  programme le porte dans ses détails.

**Non imposé, à dire si vous le voulez** : les quatre yeux. Le code qui
compose peut valider lui-même — « validé par le tuteur ou l'admin » ne
demandait pas deux codes. C'est une ligne à ajouter.

## Réinitialiser un code perdu ou corrompu (22/09/2026)

Demandé le 22/09/2026 : « la possibilité de réinitialiser les codes des
utilisateurs pour l'admin si perdu ou corrompu ».

Les codes sont hachés : perdu, un code ne se retrouve pas. Jusqu'ici, on en
créait un autre et on supprimait l'ancien — ce qui changeait de profil :
signature déposée du pharmacien, identité du code pour les quatre yeux,
programme à la carte d'un code de poste, tout était perdu avec lui.

**Construit** : « Réinitialiser… » sur chaque code, écran Accès,
**administration seule**. Même profil, nouvelle empreinte : l'ancien code
cesse de valoir à l'instant, les sessions ouvertes avec lui se ferment à la
requête suivante (comme une révocation), et le nouveau code s'affiche **une
fois**. L'état actif ou révoqué ne change pas.

**Deux barrières reprises de la suppression** :

- l'administrateur **retape son propre code** : l'acte ne part pas au clic,
  et les codes refusés comptent au limiteur de connexion ;
- **son propre code ne se réinitialise pas d'ici** : la session se fermerait
  avant d'afficher le nouveau code, et la porte avec elle. On passe par une
  session ouverte avec un autre code d'administration.

Journal : `reinitialisation-code`, ou `reinitialisation-code-refusee` avec
son motif.

Le **code personnel d'un agent** (rattachement de la progression, 4 à 8
chiffres) se réinitialisait déjà, depuis la fiche de l'agent, en tutorat et en
administration (question 11) : rien n'a changé de ce côté.

## Texte RGPD resserré (22/09/2026)

Demandé le 22/09/2026 : « simplifie tout le texte avec le RGPD pour le rendre
moins visible, synthétise drastiquement ».

**Ce qui a changé.**

- Pied de page : un paragraphe de neuf lignes devient une ligne et un lien
  (« Vos données »).
- Écran de connexion : l'encadré de trois puces devient une ligne ; la phrase
  d'introduction ne répète plus le titre.
- Accueil : la mention « Aucun compte nominatif · rapports enregistrés… » quitte
  le bandeau ; il ne reste que le nombre de critères évaluables.
- Rapport de session et progression : une phrase chacun, et un lien discret
  « Vos données » **là où l'identifiant se saisit** (émission, rattachement).
- Volet avant connexion et questions fréquentes : deux lignes au lieu de six.
- `/donnees-personnelles` : de cinq sections à une liste de six lignes.

**Ce qui n'a pas été retiré**, et pourquoi. La page d'information garde
chacun des éléments que l'article 13 du règlement (UE) 2016/679 impose de
fournir : responsable du traitement, contact du DPO, finalité, base légale,
destinataires, durée de conservation, droits, droit de réclamation auprès de
la CNIL — resserrés, pas supprimés, et toujours `[à compléter]` là où le DPO
n'a rien fourni. Le lien reste aux deux endroits où l'identifiant se saisit :
c'est l'information « en couches » que recommandent les lignes directrices
sur la transparence du groupe de l'article 29 (WP260 rév. 01, 11/04/2018,
reprises par le CEPD) — une première couche courte, la seconde à un clic.
Ces lignes directrices attendent de la première couche la finalité, le
responsable et l'existence des droits ; la ligne actuelle en dit moins : à
valider avec le DPO, comme la fiche de registre.

Corrigé au passage : la réponse « Les entraînements ne sont jamais
enregistrés » était fausse pour un agent rattaché (la fin d'un entraînement
est notée) ; la nouvelle réponse ne l'affirme plus.

## Barres de progression : badges du parcours, pastilles du test (22/09/2026)

Demandé le 22/09/2026 : « une signalétique de barre de progression dans le
parcours et dans le test », puis « pour la barre de progression du parcours,
utiliser les badges des modules validés ou grisés ».

**Parcours (accueil).** La barre fine — « n % des évaluations disponibles
passées » — est remplacée par une rangée de badges : un par module du
programme affiché (socle et filière choisie, ou programme à la carte), dans
son ordre, **en couleur quand le critère est acquis, grisé sinon**. Chaque
badge d'un module évaluable mène à ce module ; au-dessus, « x / N critères
acquis — M évaluables aujourd'hui ».

- « Acquis » : le verdict brut de la dernière évaluation du module dans la
  mémoire de session — l'onglet, ou l'historique d'un agent rattaché. Un
  verdict indéterminé en attente d'arbitrage reste grisé, et un arbitrage
  « acquis » porté au visa n'y paraît pas : le poste ne le connaît pas.
- Ce n'est pas un avancement d'habilitation, et la barre le dit.
- **Écart assumé à une règle du 19/09** : les illustrations ne se lisent pas
  sous ~72 px et ne devaient jamais servir de pastille (`content/badges.ts`).
  À 40 px, elles servent ici de repère de couleur ; le titre du module est
  dans l'infobulle et dans le nom lu par les lecteurs d'écran.

**Test.** Une pastille numérotée par question dans la barre de passation,
**grisée, puis en couleur une fois la question renseignée** — corrigée, en
entraînement, où la question en cours est cerclée. Au-delà de vingt
questions, les pastilles perdent leur numéro et rétrécissent, pour que la
barre garde sa hauteur sur une tablette. Les lecteurs d'écran lisent la
barre de progression et le décompte, pas les pastilles. C'est la consigne du
parcours étendue au test, que la demande ne précisait pas : à dire si vous
voulez autre chose.

## Tout le RGPD dans son onglet (22/09/2026)

Demandé le 22/09/2026 : « circonscrire tout le RGPD dans un onglet
spécifique ».

**L'onglet.** Une entrée « RGPD — Vos données et vos droits » ferme le volet,
après l'administration : un intitulé de groupe qui est un lien, sans repli.
Elle quitte le groupe « Repères ». Même entrée dans l'accès rapide (tablette,
téléphone, ⌘K) et, avant connexion, dans le volet d'accueil. La page
`/donnees-personnelles` est cet onglet ; son fil d'Ariane dit « RGPD ».

**Ce qui a quitté les autres écrans**, et où c'est repris :

- pied de page : la ligne « Aucun nom enregistré… » et son lien ;
- écran de connexion : la ligne « Aucun nom n'est enregistré » et son lien ;
- rapport de session et progression : les liens « Vos données », et la
  précision « le nom saisi ne quitte pas ce poste » (mode sans conservation),
  reprise dans l'onglet ;
- questions fréquentes (Repères) : « Mes résultats sont-ils enregistrés ? » et
  « Le site sait-il qui je suis ? » — leurs réponses sont les lignes
  « Enregistré » et l'introduction de l'onglet ;
- visite guidée : « il ne désigne personne et rien… ne portera votre nom »,
  « sans nom », « aucun nom n'entre en base », « jamais par nom » ;
- administration : « aucun nom en base » (Rapports), « rien de nominatif »
  (Signalements), « ni nom, ni fonction, ni champ libre » (Personnel), « sans
  nom » (état de la conservation, Accès).

**Ce qui reste hors de l'onglet**, parce que ce n'est pas de l'information des
agents : les libellés fonctionnels « rapport A4 sans nom » et « paquet
d'archivage sans nom » (ce qu'on ouvre), et, seulement quand la conservation
est coupée, le renvoi de l'administrateur à `docs/RGPD.md` avant de
l'activer (Rapports, Pilotage) — une précaution de mise en service, pas un
texte pour l'agent. À retirer aussi si vous le voulez.

**Réserve à valider avec le DPO.** La ligne du 22/09 qui restait « là où
l'identifiant se saisit » disparaît : l'information n'est plus au point de
collecte, mais à un geste de chaque écran. Les lignes directrices sur la
transparence (WP260 rév. 01, § 11) demandent que l'information soit
« facilement accessible » — un lien visible depuis chaque page, sous un
intitulé usuel ; l'onglet du volet y répond sur poste, l'accès rapide sur
tablette et téléphone (un geste de plus). L'information au moment de la
collecte (art. 13 § 1) repose alors sur la note de service à la remise de
l'identifiant, `[à compléter]` dans la fiche de registre.

## Audit d'affichage : PC, iPad, iPhone (22/09/2026)

Demandé le 22/09/2026 : « audit de fonctionnement du site et du design pour
optimisation ; regroupement en sous-menus pour réduire la barre latérale si
problème d'affichage ; amélioration des affichages PC, iPad et iPhone ».

**Méthode.** 28 pages (connexion, onglet RGPD, accueil, module, évaluation,
repères, 18 écrans d'administration), trois profils (poste, tuteur, admin),
six tailles : 1920 × 1080, 1366 × 768, iPad 7ᵉ génération en paysage
(1080 × 810) et en portrait (810 × 1080), iPhone 15 (393 × 659 utiles),
iPhone SE (375 × 667). Mesures prises dans la page : défilement horizontal,
cibles tactiles sous 24 et 44 px, champs écrits sous 16 px, hauteur de
l'en-tête, hauteur du volet replié et tout déplié. **Limite** : seul Chromium
est installé ici — l'iPhone et l'iPad sont émulés (taille, densité, tactile),
pas rendus par Safari ; le flou des surfaces de verre, la barre d'adresse
mobile et le clavier virtuel ne se vérifient que sur l'appareil.

**Fonctionnement.** Aucune erreur de console, aucune réponse en erreur, aucune
page en échec sur les 168 chargements ; la chaîne de bout en bout reste verte.

**Défauts relevés, et ce qui a été fait.**

| Défaut mesuré | Où | Correction |
|---|---|---|
| En-tête sur trois lignes : 193–197 px, **29 % de la hauteur** | iPhone | Une ligne : Menu en icône (libellé gardé pour les lecteurs d'écran), titre et monogramme P retirés de l'en-tête, « Quitter » seul ; sous 24 rem (iPhone SE), le mandala cède aussi sa place |
| En-tête sur deux lignes : 137 px | iPad portrait | Une ligne : monogramme P retiré, « Quitter » seul (le profil reste dans le nom accessible du bouton) |
| Liens du volet à 32 px, intitulés à 34 px : 210 + 52 cibles sous 44 px | iPad paysage | Sur écran tactile (`pointer: coarse`), quelle que soit la largeur, cibles de 44 px |
| Champ de seuil des modules écrit à 13,3 px : Safari iOS agrandit la page au focus | iPhone, iPad | Sur écran tactile, champs à 16 px au moins |
| Journal : tableau de 1 553 px, toute la page défile de côté | PC 1366, iPad | Les cellules se coupent n'importe où (JSON sans espace) |
| Repères, programme complet : lignes de critère coupées à droite (+112 px) | iPhone | Les étiquettes passent à la ligne |
| Programme à la carte : formulaire plus large que l'écran (+6 à +24 px) | iPhone | `fieldset` sans largeur minimale imposée |
| Fil d'habilitation sur quatre lignes au-dessus de chaque module | iPhone | Deux lignes : intitulé court et lien, puis les six pastilles |

**Barre latérale.** Mesurée repliée comme le veut la règle du 19/09 (seul le
groupe de la page ouvert), page par page : 564 px au plus pour
l'administration (pages de la banque, « Contenu » ouvert sur ses huit liens),
pour 637 px disponibles sur un écran 1366 × 768 — elle tenait, de peu. Elle ne
déborde que tout déplié à la main (1 192 px). Le plus long bloc ouvert était
« Contenu » : il est coupé en deux sous-menus, **Questions** (banque, dépôt,
écriture, mises en situation) et **Modules** (modules, documents, ordre,
programmes à la carte). L'administration compte désormais quatre
sous-menus : Suivi, Questions, Modules, Réglages ; le volet replié le plus
long passe à 544 px, onglet RGPD compris. Sur écran tactile, les lignes à
44 px le portaient à 692 px sur iPad en paysage, pour 679 disponibles (pages
des Réglages) : « Revoir la présentation » y quitte le volet pour le Menu,
comme sur iPad en portrait et sur téléphone — 658 px après. **Limite** : ces
hauteurs disponibles supposent la fenêtre entière ; les barres du navigateur
et du système en retirent sur un vrai poste ou un vrai iPad `[à vérifier sur
l'appareil]`. Au-delà, le volet défile en lui-même : rien n'est masqué.

**Mesures après corrections** (mêmes 28 pages, mêmes six tailles).

| Écran | En-tête | Pages qui débordent | Cibles < 24 px | Champs < 16 px | Erreurs |
|---|---|---|---|---|---|
| iPhone SE | 197 → 61 px (30 → 9 %) | 2 → 0 | 160 → 17 | 53 → 0 | 0 |
| iPhone 15 | 197 → 61 px (30 → 9 %) | 2 → 0 | 161 → 18 | 53 → 0 | 0 |
| iPad portrait | 137 → 77 px | 1 → 0 | 133 → 18 | 53 → 0 | 0 |
| iPad paysage | 77 px | 1 → 0 | 133 → 18 | 53 → 0 | 0 |
| PC 1366 × 768 | 77 px | 1 → 0 | sans objet | sans objet | 0 |
| PC 1920 × 1080 | 77 px | 0 | sans objet | sans objet | 0 |

Les cibles restées sous 24 px sont des liens isolés de 15 px de haut (fil
d'Ariane, « voir le module ») : exception d'espacement du critère WCAG 2.2
2.5.8. Les captures sont rendues ici en DejaVu Sans : ni Aptos ni Inter ne
sont disponibles dans l'environnement de mesure.

**Accessibilité automatique** (axe-core 4.13, règles WCAG 2.0 à 2.2, niveaux
A et AA ; dix pages clés, PC 1366 et iPhone SE). Trois défauts de contraste,
tous causés par une transparence posée sur du texte, corrigés par la couleur
à intention inchangée :

| Où | Mesuré | Correction |
|---|---|---|
| Accueil, barre de badges : numéros des modules non acquis | 2,15:1 | Numéro gris sur disque blanc cerclé, 6,15:1 |
| Accueil, cartes des modules à rédiger (transparence 0,66, héritée du projet importé) | 2,7 à 3,5:1 | Filet gris et cadre en tirets ; titre, objectif et étiquettes à pleine couleur (5,4:1 au moins) |
| Banque de questions : modules sans question (transparence 0,55) | 2,37 à 2,75:1 | Étiquette et titre en gris, 5,5:1 au moins |

Seuil de conformité AA pour ces textes : 4,5:1 (WCAG 2.2, critère 1.4.3).

**Non corrigé, signalé.** Textes de 11 px (étiquettes en capitales, pied de
page, en-têtes de tableau) : conformes à la charte, lisibles, aucune règle ne
fixe de minimum. Tableau des rapports vide sur téléphone : il défile de côté
sans rien qui prenne le focus, donc sans défilement au clavier (axe,
`scrollable-region-focusable`) — dès qu'une ligne existe, son lien le rend
atteignable. Champ de seuil des modules : 24 px de haut sur écran tactile,
conforme AA, sous les 44 px visés par le site. Vignette du titre d'un module
sur téléphone : 56 px depuis le 19/09, sous les 72 px fixés pour les
illustrations (`content/badges.ts`) — portée à 72 px le 23/09/2026 (choix b,
« Vignette du titre d'un module sur téléphone »).

## Tableau de bord de l'accueil : ce qui a été retenu du prompt de modernisation (22/09/2026)

Demandé le 22/09/2026 : « évalue la faisabilité de ces actions, si
pertinentes les mettre en place ; utilise les badges créés si besoin pour
améliorer les visuels », sur un prompt de modernisation générique (design,
accès aux modules, dynamisme, ergonomie, contraintes techniques).

**Ce qui existait déjà**, et n'a donc pas été refait : tableau de bord à
l'accueil (compteurs, barre de badges, grands modules repliables), accès
rapide avec recherche d'écrans (⌘K) et « Reprendre » dans le menu, compteurs
d'attente non intrusifs, fondu d'entrée de page, mouvement réduit respecté
partout, cibles tactiles, contrastes mesurés, mode zone.

**Ce qui a été mis en place.**

- **« Reprendre ma formation »** en tête de l'accueil, un seul bouton
  illustré du badge du module : l'évaluation laissée en plan (agent
  rattaché), sinon la lecture en cours sur ce poste si son module n'est pas
  acquis, sinon le premier module du programme, dans l'ordre de la fiche,
  qui se lit ou s'évalue et n'est pas acquis — pour un apprenant, depuis le
  05/10/2026, qui a des questions. Le programme de référence est
  celui qui s'affiche à l'arrivée (programme à la carte, ou socle et filière
  du code de poste). « Commencer ma formation » tant que rien n'est fait.
- **Modules consultés récemment** : trois au plus, sous le bouton. Trace
  locale au poste (`fp-consultes`), même statut que les repères de lecture :
  jamais transmise, effacée avec les données du navigateur.
- **État de chaque module** sur sa carte — Acquis, Arbitrage en attente, À
  revoir, Non concluant, Lecture en cours, À faire, À rédiger, Lecture seule
  (texte sans questions ; pour un apprenant, « Pas encore ouvert » depuis le
  05/10/2026) — et filet de couleur : vert terminé, jaune en cours. « Acquis » est le verdict brut,
  comme sur la barre de badges.
- **Badges en vignette** de 72 px sur chaque carte et sur « Reprendre », sur
  tous les écrans, téléphone compris : la taille à partir de laquelle les
  illustrations se lisent (`content/badges.ts`). Sans illustration, le numéro
  du critère. Les modules consultés récemment n'ont que leur titre : une
  illustration ne se réduit pas en pastille.
- **Avancement par grand module** : « x / y acquis » et une jauge dans
  l'intitulé de chaque bloc.
- **Recherche et filtres** dans le programme affiché : texte (titre,
  objectif, critère, bloc, niveau ; sans accents ni casse, chaque mot
  exigé), bloc, avancement (en cours, à venir, terminés). Filière et niveau
  restaient dans « Composer le programme ». Les résultats remplacent les
  grands modules le temps de la recherche ; « Effacer la recherche » les
  rend.
- **Retours visuels** : une barre fine en haut de l'écran entre le clic sur
  un lien et l'arrivée de la page ; les boutons d'envoi des quatre
  formulaires les plus fréquents (connexion, génération d'un code, création
  d'un identifiant, rattachement) se désactivent et tournent pendant le
  traitement — un second appui n'envoie rien.
- Le bouton « Comment fonctionne l'habilitation » quitte l'accueil : le lien
  « le dispositif en détail » de l'avertissement, juste en dessous, mène au
  même endroit.

**Ce qui n'a pas été fait, et pourquoi.**

- **Filtre par durée** : deux modules sur cinquante et un portent une durée
  (40 et 35 minutes), les autres `[à préciser]`. Filtrer sur ces données
  reviendrait à en inventer. À fournir, module par module, pour l'ouvrir.
- **Refonte graphique d'ensemble** (typographie, palette) : la charte des
  Hôpitaux de Vendée et la passation de design sont en place ; une refonte
  demande une maquette validée, pas un prompt générique.
- **Animations supplémentaires** : aucune translation ajoutée — un
  déplacement sous le pointeur a déjà fait tomber la chaîne de bout en bout
  quatre fois (`components/PageAnimee.tsx`). Ombres et bordures seulement.
- **Notifications** : pas de notification poussée ; les compteurs d'attente
  et les messages de statut existants suffisent, et rien n'est à notifier
  hors session.
- **`loading.tsx`** (squelettes de page) : il validerait la navigation avant
  que la page soit prête ; la barre de navigation donne le retour sans
  changer le rendu.

## Police Inter servie par le site, plus par Google (23/09/2026, choix b)

**Constat** (audit du 22/09/2026). Chaque page, connexion comprise, chargeait
la police Inter depuis `fonts.googleapis.com` et `fonts.gstatic.com` : le
navigateur de chaque poste transmettait ainsi son adresse IP à Google, alors
que l'onglet RGPD et `docs/RGPD.md` annoncent « aucun tiers ». Une adresse IP
dynamique peut être une donnée à caractère personnel (CJUE, 19/10/2016,
*Breyer*, C-582/14, ECLI:EU:C:2016:779). Décision de référence sur ce cas
précis : LG München I, 20/01/2022, 3 O 17493/20 — l'intérêt légitime ne
couvre pas l'appel à Google puisque la police peut être hébergée localement ;
juridiction allemande de première instance, sans autorité en France.

**Options.** a) retirer Inter (Aptos puis polices du système) ; b) héberger
Inter sur le site ; c) garder Google Fonts et le déclarer comme destinataire.

**Tranché : b.** Aucun tiers, rendu identique partout.

- Fichiers : `public/polices/inter/`, tirés du paquet npm
  `@fontsource-variable/inter` 5.3.0 (police Inter, licence SIL OFL 1.1,
  texte joint en `OFL.txt`) ; axe de graisse seul ; trois sous-ensembles :
  latin (48 Ko), latin étendu (85 Ko), grec (19 Ko — ΔP, β, γ peuvent venir
  d'une question déposée). Empreintes SHA-256 :
  `3100e775…4c62` (latin), `34b9c504…c956` (latin étendu),
  `1be3448e…b6f6` (grec).
- Déclaration : `@font-face` en tête de `app/globals.css`, graisses bornées
  à 400–700 comme le lien d'avant, `font-display: swap`, sans préchargement :
  le navigateur ne télécharge un fichier que si la page emploie un caractère
  de son sous-ensemble, et aucun quand Aptos, en tête de pile, est présente.
- Servis sans session : le middleware laisse passer les `.woff2`, la page de
  connexion a donc sa police.
- Garde-fou : la chaîne de bout en bout relève toute requête hors de
  l'origine du site, dans chacun de ses contextes, et échoue s'il y en a une
  — seule exception, la page « pirate » que le test d'encadrement sert
  lui-même depuis une autre origine.
- Vérifié le 23/09/2026 : fichier latin servi sans session (200,
  `font/woff2`) ; police chargée et rendue sur la connexion et l'accueil
  (PC 1366, iPhone SE émulé), latin étendu et grec non téléchargés ; aucune
  requête hors du site ; audit d'affichage refait en Inter (six tailles) :
  aucune page qui déborde, en-têtes et volet inchangés.
- Mise à jour : remplacer les trois fichiers par ceux d'une version plus
  récente du paquet (`npm pack`), avec leurs empreintes ici.
- Hors périmètre : les maquettes `docs/maquettes/*.dc.html` appellent encore
  Google Fonts ; ce sont des documents de conception, que le site ne sert pas.

**Effet réel** : au déploiement par Render. Pendant l'essai, le site en
ligne suit la branche de travail (question 21, `docs/DEPLOIEMENT.md`) et
prend donc ce changement à la poussée — sauf si la branche déployée a déjà été
mise sur `production` dans le tableau de bord `[à vérifier]`. Contrôle :
`/api/sante` donne le commit en ligne, qui doit être celui de cette version
ou un suivant.

## Illustrations et photos dans les questions, tout type (23/09/2026)

Demandé le 23/09/2026 : « comme pour l'application quiz Flore, vérifie la
possibilité d'intégrer des illustrations ou photos dans les questions (tout
type). Intégrer au format du prompt à copier-coller. »

**Ce que fait le quiz de Flore** (`/home/user/quiz-flore`, lu le
23/09/2026) : une figure par question, de tout type, PNG ou JPEG de 2 Mo au
plus, en base, servie derrière le code ; ajoutée ou remplacée dans
l'éditeur, avec sa description ; préparée sur l'appareil avant l'envoi
(2 000 px de côté, ré-encodée sous 2 Mo) ; affichée entre l'énoncé et les
propositions, agrandie d'un toucher ; figures repérées automatiquement dans
le PDF d'un sujet déposé. Son prompt de génération ne prévoit pas d'image.

**Ce qui existait ici depuis le 19/09** : une illustration par question dans
l'éditeur et au dépôt (ligne « Image : » du prompt de transcription), le
module d'images de Flore (`lib/images.ts`), l'affichage sous l'énoncé, en
question comme en correction.

**Ce qui manquait, et qui est fait.**

1. Les séquences et les textes à trous, venus le 19/09 après les
   illustrations, ne lisaient pas la ligne « Image » : elle se collait à
   l'énoncé. Ils la lisent.
2. Une ligne « Description de l'image : … » pour tout type : ce que montre
   l'image, sans donner la réponse. Elle devient le texte lu à la place de
   l'image — jusqu'ici, au dépôt, c'était le nom du fichier. Le libellé
   entier est exigé : un « Description : » seul continue l'énoncé, comme
   avant.
3. Le prompt de transcription l'annonce pour tout type, avec un exemple sur
   une séquence ; le prompt de génération peut désormais fonder une question
   sur une figure ou une photographie du document : « Image :
   figure-p12-1.png » (page, rang), description, et chaque proposition reste
   tranchée par une phrase des sources. Le tuteur dépose la capture sous ce
   nom. `test/prompt-depot.test.ts` passe ces lignes dans l'analyseur réel.
4. Une photo de téléphone (3 à 5 Mo) était refusée au-delà de 2 Mo. Elle est
   désormais préparée sur l'appareil dès son choix, au dépôt comme dans
   l'éditeur (`components/preparerImage.ts`, sur le modèle de Flore) :
   2 000 px de côté, ré-encodée en JPEG sous 2 Mo ; un PNG qui tient dans les
   limites reste tel quel. Le ré-encodage retire aussi les métadonnées de la
   photo — lieu de la prise de vue, appareil, date. Une image que le
   navigateur ne sait pas décoder part telle quelle et le serveur la refuse,
   comme avant.
5. Mises en garde, au dépôt, dans l'éditeur et sous les deux prompts : aucune
   donnée de patient (étiquette nominative, ordonnance, écran de logiciel),
   aucune personne reconnaissable sans son accord ; l'assistant qui met en
   forme ou génère est un service extérieur.

**Non fait, et pourquoi.**

- Agrandissement d'un toucher (Flore) : l'illustration occupe 34 rem au plus
  et la page se zoome au pincement ; à ajouter si l'usage le demande.
- Figures repérées automatiquement dans un PDF (Flore) : rendu des pages et
  détection des figures, un chantier à part ; ici, le tuteur dépose la
  capture.
- Images dans les propositions : ni Flore ni ce site ne le font.
- Rendu sur le rapport A4 : écarté le 19/09 (le rapport porte les verdicts,
  pas les énoncés).
- Mises en situation : la vignette reste un texte ; chacune de ses questions
  peut porter sa photo.
- Photo HEIC d'iPhone : le sélecteur d'iOS remet un JPEG quand le champ
  n'accepte que PNG et JPEG `[à vérifier sur iPhone]`.

## Menu en accordéon (23/09/2026, choix b)

Constat sur une capture d'iPhone : dans « Aller à », l'intitulé de groupe
(« FORMATION ») était en capitales grises de 11 px, plus petit que les liens
de 14 px qu'il coiffe — le niveau supérieur paraissait le moins important.
Mesures de la liste sur iPhone 15 : 656 px pour un poste (10 liens), 1 584 px
pour l'administration (27 liens, près de six hauteurs d'écran).

Retenu (b) : **accordéon, intitulés accentués**. Chaque groupe devient un
bandeau (fond `--marque-clair`, filet rose, texte `--marque` à 6,9:1) qui se
replie ; ses liens se rangent en retrait sous un filet gris. Seul le groupe de
la page courante s'ouvre de lui-même — la règle de la barre latérale du
19/09, désormais écrite une fois dans `lib/rail.ts` (`groupePorteLaPage`) et
testée, pour que la barre et le Menu ouvrent le même groupe. Un groupe ouvert
ou fermé à la main le reste jusqu'au rechargement. Pendant une recherche, tous
les groupes qui ont un résultat sont ouverts et leurs intitulés ne se replient
plus. L'onglet RGPD reste une entrée directe. Les flèches et Entrée ne
parcourent que les liens affichés ; Entrée sur un intitulé le replie, sur un
lien l'ouvre (auparavant, Entrée partait toujours vers le lien présélectionné,
quel que soit l'élément qui avait le focus). Cible de 44 px au doigt, 52 px en
mode zone. Mesuré sur iPhone 15 après réalisation : pour un poste, la liste
« Aller à » fait 365 px et tient sans défiler (zone de 549 px) ; pour
l'administration, elle passe de 1 584 à 643 px — six bandeaux, le groupe de la
page ouvert.

Corrigés en même temps, annoncés avec la question : sur écran tactile, le
survol restait « collé » après un appui et teintait le lien en bleu foncé
(règle `a:hover` du site, que le bloc `hover: none` ne neutralisait pas pour
`.ar-item`) ; et la présélection prévue pour le clavier surlignait le premier
lien sans qu'aucun clavier ne serve. Elle ne s'affiche plus qu'avec un
pointeur fin, ou dès qu'on tape ou qu'on use des flèches. Dans les deux cas,
un lien semblait être la page en cours sans l'être.

Écartés : (a) hiérarchie accentuée seule, tout déplié — un seul appui pour
tout, mais la liste s'allongeait encore (1 761 px pour l'administration) ;
(c) second niveau (les groupes, puis les liens du groupe touché) — toujours
deux appuis, plus de vue d'ensemble, et la solution la plus lourde (retour,
focus, recherche).

## Utilisateur test (23/09/2026, choix a)

Demande : que l'administrateur et le tuteur puissent tester le parcours
jusqu'au rapport « au travers de la création d'un utilisateur test qui ne
laisse pas de trace dans la base ».

Retenu (a) : **jusqu'au rapport émis, aucune écriture**. L'utilisateur test
n'est pas créé en base — ni code d'accès, ni identifiant d'agent : il n'existe
que dans la session. « Démarrer un test », sur la page Accès de
l'administration (tutorat et administration), remplace la session par une vue
d'apprenant — rôle de poste, libellé « Utilisateur test », sans filière ni
niveau — et garde l'identité du testeur dans le cookie signé (`lib/essai.ts`,
`remplacerSession` dans `lib/auth.ts`). L'ouverture et l'échéance de la
session ne changent pas : la révocation du code du testeur ferme toujours la
session, et entrer en test ne prolonge rien. « Terminer le test » rétablit
l'identité et ramène à l'administration ; « Quitter » ferme la session comme
d'ordinaire, et c'est le testeur qui est journalisé.

Neutralisé là où l'écriture se fait :
- **rattachement** : `rattachement()` ne rend rien pendant un test. Un
  rattachement laissé sur le poste par un apprenant survit à la déconnexion ;
  sans cette règle, le test écrirait dans sa progression (lecture,
  entraînement, évaluation en cours, évaluation corrigée). Le formulaire de
  rattachement n'est pas proposé, et ses deux actions refusent ;
- **émission** : mêmes contrôles qu'en vrai (sceau, module, entraînement
  refusé, tirage non concluant), puis retour sans écriture — ni rapport, ni
  visa, ni journal. Le numéro `ESSAI-AAAAMMJJ-HHMMSS` (heure de Paris) ne
  consomme aucun numéro RAP : une séquence PostgreSQL ne rend jamais un numéro
  pris ;
- **signalement** : non transmis, et l'écran le dit — un signalement ouvert
  bloquerait les visas de tous les rapports réels dont le tirage contient la
  question ;
- **jugement d'un schéma à découvrir** : le code d'un autre tuteur reste exigé
  et vérifié, limiteur compris, pour que le test montre le vrai
  comportement ; seule l'entrée au journal est omise.

Le rapport de test porte sur chaque page imprimée le filigrane « ESSAI — sans
valeur de preuve », un bandeau « Mode test », la mention « sans
enregistrement : l'application n'en conserve rien » et, en pied de page, la
même mention à la place de « Document qualité — preuve de l'étape 2 » : il ne
se dit jamais document qualité, y compris après la mise en service, quand le
bandeau de phase d'essai aura disparu.

Pendant le test, un bandeau « Mode test : rien n'est enregistré », avec
« Terminer le test », ouvre l'en-tête de chaque page. Il suit l'en-tête —
masqué au défilement descendant, rétabli au montant, comme le bouton
« Quitter » : c'est l'écart avec le « bandeau permanent » annoncé dans la
question. Un bandeau fixé en bas aurait couvert la barre de passation de
l'évaluation, fixée en bas elle aussi.

Mesuré en haut de page, hauteur de l'en-tête sans puis avec le bandeau :
77 → 130 px sur PC (1 366 px) et sur iPad en portrait, texte sur une ligne ;
61 → 116 px sur iPhone 15, où le texte se réduit à « Mode test : rien n'est
enregistré. » sur deux lignes, bouton à côté ; 61 → 141 px à 320 px de large
(iPhone SE de première génération), où le bouton passe sous le texte — un
quart d'un écran de 568 px, le temps du test. Le bandeau ne crée aucun
débordement horizontal. À 320 px, l'accueil déborde déjà de 6 px sans lui
(grille de cartes) : défaut antérieur, hors de ce changement.

Reste écrit, comme pour toute session, ce qui concerne le testeur et non
l'utilisateur test : sa connexion au journal, la date d'usage de son code, et
le limiteur s'il se trompe de code — garde-fou gardé exprès.

Vérifié de bout en bout (étape 14d bis de `e2e/parcours.e2e.js`) : un
apprenant, AG-002, est rattaché sur le poste, et une écriture de lecture est
acceptée pour lui hors test (témoin). Pendant le test, les écritures de
progression sont refusées, l'administration est fermée, l'évaluation est
corrigée, le signalement retenu, le rapport émis sous ESSAI-… et téléchargé
avec son filigrane. À la fin du test, l'empreinte de toute la base — contenu
de chaque table, ordonné, et état de chaque séquence — est identique à celle
d'avant. Le tutorat démarre et termine un test de la même façon.

Limites :
- le test ne couvre ni le rattachement, ni « Ma progression » et
  « Reprendre », ni l'arbitrage, les visas et la clôture, ni le registre et le
  pilotage. L'écriture elle-même n'est pas exercée par le test ; la chaîne de
  bout en bout l'exerce ;
- l'administration reste fermée pendant le test : le site la réserve au
  tutorat, et y aller mène à la page de connexion, où le bandeau demeure.
  Se reconnecter avec son code termine aussi le test ;
- « aucune trace » vaut pour la base. Le navigateur garde, comme après toute
  visite, ses repères locaux : visite guidée du profil apprenant marquée vue,
  dernière lecture, consultations. Mieux vaut tester depuis son propre poste
  que depuis celui d'un apprenant.

Écartés : (b) rapport visé et clos, sans écriture — une maquette de l'écran de
visa, dont les règles recodées à côté des vraies pourraient s'en écarter sans
que rien le montre ; (c) rapport visé et clos par les vrais écrans, avec un
agent de test effacé à la fin — « aucune trace » non tenu (lignes présentes
pendant le test, puis dans les sauvegardes jusqu'à leur rotation), et une
vingtaine de requêtes (registre, pilotage, personnel, compteurs, exports) à
filtrer, plus toutes celles à venir.

## Erreur d'hydratation #418 : correctif amont reporté (23/09/2026, choix a)

**Constat.** La chaîne de bout en bout relevait par intermittence, en
production, « Minified React error #418 » (échec d'hydratation) sur des pages
chargées — `/admin/modules`, `/admin/questions`, `/admin/programmes/1` — sans
échec fonctionnel : React se rétablit seul en abandonnant l'hydratation et en
reconstruisant toute la page dans le navigateur. Pour l'utilisateur : saut
visuel possible, perte d'une saisie commencée avant la fin de l'hydratation,
travail du navigateur doublé.

**Cause** (établie le 23/09/2026) : un bogue de React, pas du site. Le React
embarqué par Next 15.5.25 (`19.2.0-canary-0bdb9206-20250818`) ne rembobine
pas le curseur d'hydratation quand il rejoue un élément qui a suspendu sur un
morceau de données RSC pas encore arrivé : il compare alors l'élément à son
propre premier enfant et conclut à une divergence. Bogue décrit dans
react/react#37584, corrigé par react/react#35494 (« [Fiber] Correctly handle
replaying when hydrating », fusionné le 13/01/2026). Intermittent parce qu'il
dépend de l'ordre d'arrivée des données : plus probable sur un serveur lent
ou froid et sur les grandes pages.

- Sonde insérée dans React (copie de diagnostic hors dépôt) : chaque capture
  montre un élément comparé à son propre premier enfant ; le HTML reçu est
  toujours bien formé.
- Versions lues dans les paquets npm : Next 15.5.26, dernière 15.x, embarque
  le même React ; Next 16.3.6 embarque `19.3.0-canary-cbb046ab-20260731`,
  corrigé.

**Options.** a) reporter le correctif officiel dans la version actuelle ;
b) passer à Next 16.3.6, version majeure, tout le site à revalider pour un
seul bogue ; c) documenter seulement.

**Tranché : a.**

- `scripts/correctif-react-35494.mjs`, lancé par `postinstall` (`npm
  install`, `npm ci`, donc au build de Render), insère les huit lignes du
  correctif dans la branche « élément hôte » de `replaySuspendedUnitOfWork`,
  dans les quatre fichiers client de
  `node_modules/next/dist/compiled/react-dom/cjs/` (production,
  développement, deux de profilage). Le canal « experimental » de React
  embarqué par Next n'est pas employé — aucune des options `ppr`, `taint`,
  `viewTransition`, `routerBFCache` — et n'est pas touché.
- Garde-fous : version de React exacte, branche trouvée une seule fois, état
  d'hydratation présent ; sinon l'installation échoue avec la marche à
  suivre, et un build Render échoué laisse la version précédente en ligne
  (Render, « How Render handles deploy failures »). Un fichier déjà corrigé
  porte une marque en commentaire et n'est pas retouché.
- Contrôlé : une fois corrigée, la fonction de rejeu de chacun des quatre
  fichiers est identique, octet pour octet, à celle de React 19.3 (Next
  16.3.6), hors la ligne de marque ; le reste de chaque fichier est inchangé.
  Minifiée par `next build`, elle a la même forme que le correctif d'origine,
  que Next compile à partir de `react-dom` 19.3.0 pour ses pages d'erreur par
  défaut (routeur « pages ») : seuls les noms raccourcis diffèrent.
- **Piège constaté** : le cache de webpack tient `node_modules` pour immuable
  tant que la version du paquet ne change pas (`snapshot.managedPaths`, posé
  par Next). Après correction de `node_modules`, un build sur cache chaud a
  rendu le fichier React d'avant, à l'octet près (même empreinte
  `f785427dddbba9fb`) : le correctif était installé mais pas servi. D'où deux
  parades : le script efface `.next/cache/webpack` quand il vient de poser le
  correctif, et `npm run build` se termine par un contrôle du code servi
  (`--build`) — la fonction de rejeu minifiée doit porter le correctif dans
  chaque fichier de `.next/static/chunks` qui la contient, sinon le build
  échoue. Que Render conserve ou non `.next/cache` d'un build à l'autre
  `[à vérifier]`, le code servi est ainsi contrôlé à chaque déploiement ; la
  conduite à tenir en cas d'échec est dans `docs/DEPLOIEMENT.md`.
- `test/correctif-react.test.ts` vérifie que les quatre fichiers installés
  portent le correctif et restent valides, éprouve le script (insertion
  unique, seconde passe sans effet, refus d'une autre version de React ou
  d'une branche absente ou en double) et le contrôle du code servi, sur les
  formes minifiées relevées : sans correctif, report, correctif d'origine.
- **À retirer au passage à Next 16** : le script, ses deux appels dans
  `package.json` (`postinstall`, `build`) et le test. Le script échoue de
  lui-même dès que la version de React change, ce qui oblige à y penser.

**Vérifié le 23/09/2026.**

- Reproduction déterministe sur le build du dépôt. Un mandataire suspend
  800 ms le flux RSC de `/admin/modules` à chacune des 90 positions
  possibles. Sans correctif (build du commit `8c64a59`) : erreur #418 à 5
  positions sur 90 (73, 81, 86, 89, 90). Avec le correctif : aucune. Même
  page, même base, même méthode.
- Parcours de Render rejoué : `npm ci` (correctif posé, cache de webpack
  effacé), puis `npm run build` (contrôle du code servi réussi).
- `npm run verifier` : 239 tests. Deux passes de bout en bout de 77 étapes,
  sans erreur de page ni erreur serveur. Le même jour, avant le correctif,
  deux passes sur cinq avaient relevé une erreur #418. Deux passes propres ne
  prouveraient rien, à elles seules, d'un défaut intermittent : la preuve est
  le balayage.

**Limites.**

- Du code tiers est modifié à l'installation : c'est ce qu'un audit peut
  interroger. La trace est ici, dans l'en-tête du script et, par la marque,
  dans le fichier installé.
- Le correctif voisin pour `<head>` (react/react#37630, élément
  `HostSingleton`) n'est pas repris : il n'était pas fusionné à la
  consultation du 23/09/2026, et le cas — une suspension dans `<head>` — ne
  s'est pas présenté ici.
- `npm ci --ignore-scripts` installerait React sans le correctif : le test le
  signale ; le build Render n'emploie pas cette option.

## Vignette du titre d'un module sur téléphone : 72 px (23/09/2026, choix b)

**Constat** (audit du 22/09/2026). Sous 34rem (544 px), l'illustration à côté
du titre d'un module passait de 96 à 56 px, sous le seuil d'environ 72 px en
dessous duquel une illustration ne se lit plus (`content/badges.ts`).

**Options**, mesurées sur iPhone SE avec le titre long de B1-06 (« Principe
d'une ZAC ; surveillance des températures… ») : a) la masquer — titre de
296 px de large, 6 lignes ; b) 72 px — 212 px, 11 lignes ; c) garder 56 px —
228 px, 9 lignes, dessin illisible.

**Tranché : b.** `.titre-vignette .badge--illustration` passe à 72 px sous
34rem (`app/globals.css`) : page d'un module (vignette de 96 px au-delà) et
liste des modules déposés (vignette de 72 px, que la règle ne réduit plus).

Mesuré le 23/09/2026 (Chromium, appareils émulés), titre long de B1-06 et
titre moyen du module « Protection de l'opérateur… » :

| Largeur | Vignette | Colonne du titre | Titre long | Titre moyen |
|---|---|---|---|---|
| 320 px | 72 px | 157 px | 13 lignes, un mot dépasse de 35 px | 6 lignes |
| iPhone SE (375 px) | 72 px | 212 px | 11 lignes | 4 lignes |
| iPhone 15 (393 px) | 72 px | 230 px | 9 lignes | 4 lignes |
| 544 px | 72 px | 381 px | 6 lignes | 3 lignes |
| 560 px | 96 px | 369 px | 6 lignes | 3 lignes |

Aucune page ne défile de côté.

**Écrans étroits (23/09/2026, choix a).** Sous 360 px de large — vieux
téléphones, mais aussi écran de PC zoomé à 400 %, 320 px étant la largeur de
référence du critère WCAG 2.2 1.4.10 (*Reflow*) —, la colonne du titre à côté
de la vignette (largeur de l'écran moins 163 px) devenait plus étroite que
certains mots en 28 px : à 320 px, « réfrigérateurs, » (199 px) dépassait du
bloc de 35 px, contre 19 px à 56 px. Le défaut existait, le choix b
l'accentuait. Options : a) vignette au-dessus du titre sous 360 px
seulement ; b) au-dessus sur tous les téléphones (titre long de 11 à 6
lignes sur iPhone SE, mais la vignette ne flanque plus le titre) ; c) laisser
tel quel. Essayés sans les retenir : couper les mots trop longs
(`overflow-wrap`), qui les casse sans trait d'union (« surveillanc / e ») ;
la césure automatique (`hyphens: auto`), inopérante dans le Chromium de
test, faute de dictionnaire — sur iOS et Android `[à vérifier]`.

**Tranché : a.** Sous 22.49rem (moins de 360 px), `.titre-vignette` passe en
colonne (`app/globals.css`). Mesuré le 23/09/2026, titre long de B1-06 :

| Largeur | Disposition | Colonne du titre | Titre long | Titre moyen |
|---|---|---|---|---|
| 320 px | vignette au-dessus | 241 px | 9 lignes | 4 lignes |
| 344 px | vignette au-dessus | 265 px | 8 lignes | 3 lignes |
| 359 px | vignette au-dessus | 280 px | 6 lignes | 3 lignes |
| 360 px | vignette à côté | 197 px | 12 lignes | 4 lignes |
| iPhone SE (375 px) | vignette à côté | 212 px | 11 lignes | 4 lignes |

Plus aucun mot ne sort du bloc, à aucune de ces largeurs, et aucune page ne
défile de côté ; vignette à 72 px partout.

## Écrans reliés au référentiel déposé (23/09/2026)

**Demande.** « L'ajout de niveau doit corriger les écrans reliés. Vérifier
les correspondances entre les différents menus et fenêtres. » Point de
départ : N2RESTREINT, niveau déposé au Référentiel, manquait aux
« Conditions d'obtention des niveaux ».

**Contrôle** (base d'essai locale, 23/09/2026). Un niveau `ZT1` et une
filière « Filière témoin » déposés au Référentiel, puis chaque écran qui
liste niveaux ou filières ouvert, et chaque lien du menu suivi.

| Écran | Avant | Après |
|---|---|---|
| Référentiel : liste des niveaux, prérequis | présents | inchangé |
| Accueil, « Composer le programme » : filière, niveau visé | présents | inchangé |
| Accès, « Créer un code » : filière, niveau | présents | inchangé |
| Modules : dépôt d'un module | présents | inchangé |
| Documents : profil | présents | inchangé |
| Pilotage : filtres | présents | inchangé |
| Modules : réglage d'un module de la fiche | **proposés, puis écartés en silence** : validés contre la fiche seule, à l'enregistrement comme à la relecture | gardés |
| Repères : « Conditions d'obtention des niveaux » | **fiche seule** | référentiel servi ; « Ajouté par l'unité » ou « Modifié par l'unité » quand le libellé ou la condition ne sont plus ceux de la fiche |
| Banque : arborescence | N1a donné **« niveau absent du référentiel »** sous Chimiothérapie — B5-09, critère de chimiothérapie de niveau N1a : chaque filière ne recevait que ses propres niveaux | plus de faux « absent » |

Les identifiants reconnus d'un rattachement sont désormais ceux de la fiche
et de tous les dépôts, actifs ou non (`identifiantsConnus`,
`content/referentiel-db.ts`) : un dépôt désactivé quitte les listes, pas les
rattachements déjà posés, comme pour `niveauxOrphelins`. Le formulaire de
réglage affiche les filières par leur libellé, comme les autres écrans, et
non plus par leur identifiant (`chimiotherapie`). L'arborescence de la banque
ne montre que les filières et les niveaux qui portent des modules : c'est
voulu, elle mesure la couverture.

**Menu.** Les 27 liens — barre latérale et accès rapide, qui reçoivent la
même définition (`app/layout.tsx`) — mènent tous à une page existante, et
chaque ancre existe. Trois libellés courts diffèrent du titre de leur page,
sans ambiguïté : « Accès » → « Administration », « Ordre » →
« Ordonnancement des modules », « Écrire une question » → « Nouvelle
question ». Laissés tels quels.

**Ce qui reste, et n'est pas un défaut de report.**
- Les trois autres métiers — pharmacien/interne, aide en pharmacie, agent
  d'entretien — n'ont ni niveau ni filière dans le site. Leur échelle
  attendait la question 46, les codes qui se répètent d'un métier à l'autre,
  tranchée le même jour (ci-dessous) ; l'axe métier est défini dans
  `content/habilitation.ts`, mais aucun écran ne le lit.
- L'ordre des niveaux ne se règle pas : la fiche d'abord, les dépôts ensuite.
  Réglé le même jour (« Ordre des niveaux et renommage à la main », plus bas).
- Un code de niveau ne se renomme pas (N2RESTREINT → N2R, question posée le
  23/09/2026). Tranché le même jour : à la main, même section.
- « Programme complet », dans les Repères, reste la fiche — critères et
  niveau de la fiche, sans les réglages ni les modules déposés — et le dit.

**Vérifié le 23/09/2026.** `npm run verifier` (239 tests), `npm run build`,
deux passes de bout en bout de 78 étapes, sans erreur de page ni erreur
serveur. L'étape ajoutée — réglage d'un module de la fiche avec le niveau et
la filière déposés, niveau déposé lu et signalé dans les Repères, aucun
niveau du référentiel donné absent dans l'arborescence — reprend les trois
défauts constatés au contrôle ci-dessus.

## Codes de niveaux par métier : préfixe des seuls nouveaux métiers (23/09/2026, question 46, choix a)

**Constat.** Les quatre fiches d'habilitation fournies le 22/09/2026
réemploient les mêmes codes avec un autre sens, alors qu'un code de niveau
est un identifiant unique dans le site : `niveaux_deposes.code` est une clé
primaire, et modules, réglages, documents, codes d'accès et prérequis ne
citent que le code.

| Métier | Niveaux de la fiche |
|---|---|
| Préparateur | N1a général, N1b préparatoire, N1c chimiothérapie, N2 routine, N3 tuteur des nouveaux préparateurs |
| Pharmacien / interne | N1 base, N2 routine, N3 référent ; la version de travail ajoute N1a « CHIMIO 3 seulement », sous-catégorie du N1, et N1b (N1 = N1a + N1b) |
| Aide en pharmacie | N1 routine, N2 référent |
| Agent d'entretien | N1 routine, N2 référent |

N2 vaut « routine » chez le préparateur et le pharmacien, « référent » chez
l'aide et l'agent d'entretien ; N1a et N1b n'ont pas le même sens chez le
préparateur et dans la version de travail de la fiche pharmacien.

**Options.** a) préfixe sur les seuls nouveaux métiers, le préparateur
gardant ses codes ; b) préfixe sur tous, préparateur compris ; c) mêmes
codes dans chaque métier, le métier affiché à côté.

**Tranché : a.** Les niveaux des trois autres métiers portent un préfixe :
`PH-` pharmacien/interne, `AP-` aide en pharmacie, `AE-` agent d'entretien —
`PH-N1`, `AP-N2`… Le préparateur garde `N1a` à `N3`. Rien d'existant n'est
renommé : codes d'accès, modules, réglages, documents, prérequis et rapports
scellés restent valides. Le format tient dans celui des codes : majuscules,
chiffres et tirets, douze caractères au plus (`normaliserCode`).

**Coût assumé.** L'asymétrie — le préparateur, premier transcrit, est le seul
métier sans préfixe — et des codes un peu plus longs à l'écran.

**Écartés.** b) renommait partout les codes déjà cités — codes d'accès,
modules, réglages, documents, prérequis —, et les rapports déjà émis,
scellés, garderaient « N1a » : deux écritures du même niveau selon la date
du rapport. c) était le plus fidèle aux fiches, mais un code ne désignerait
plus un niveau à lui seul : chaque rattachement devrait porter le métier en
plus, la refonte la plus lourde, et une pièce opposable citant « N2 » seul
serait ambiguë.

**Reste à trancher, une question à la fois.** D'où viennent les échelles des
trois métiers — reprises des fiches ou saisies au Référentiel ; quelle
version de la fiche pharmacien fait foi ; les profils de poste (filières) de
chaque métier ; l'axe métier dans les écrans, qui ne le lisent pas encore.

## Échelles des autres métiers : saisies au Référentiel (23/09/2026, question 53, choix b)

**Question** (posée sous le libellé « 47 bis »). D'où viennent les niveaux du
pharmacien/interne, de l'aide en pharmacie et de l'agent d'entretien ? a)
repris des fiches, dans le code, comme ceux du préparateur ; b) saisis au
Référentiel, avec un champ « Métier ».

**Tranché : b**, après un premier choix a retiré le même jour, avant tout
travail. Rien des fiches n'entre dans le dépôt, toujours public (question
43), et l'unité garde la main sur le texte. Coût assumé : sept à neuf niveaux
et leurs conditions à saisir, une saisie tracée au journal seulement, et des
niveaux que les Repères disent « Ajouté par l'unité ». La version de la fiche
pharmacien qui fait foi se tranche à la saisie, par l'unité.

**Ce qui est fait.**
- Le métier est porté par la **filière** (`filieres_deposees.metier_id`,
  préparateur par défaut) ; un niveau prend celui de sa filière. Un seul
  champ, et non deux qui pourraient se contredire. Les quatre filières de la
  fiche restent au préparateur.
- Le code d'un niveau reçoit le préfixe du métier de sa filière s'il ne l'a
  pas : `n1` sous une filière de l'aide devient `AP-N1`. Le préfixe d'un
  autre métier est refusé. « Modifier » ne change pas un niveau de métier :
  sa liste de filières se limite au sien, et garde la sienne même inactive.
- Une filière qui porte des niveaux déposés garde son métier : le changer
  est refusé, leurs codes ayant le préfixe de l'ancien. Désactivée, elle
  laisse à ses niveaux leur métier.
- Référentiel : filières et niveaux rangés par métier ; un métier sans
  filière ou sans niveau le dit ; le champ « Code » rappelle les préfixes.
- Repères, « Conditions d'obtention des niveaux » : un intitulé par métier
  dès qu'un autre que le préparateur a des niveaux, leurs codes ne se
  comparant pas.
- Accueil : l'invite « Choisir une filière… » cite les filières du
  référentiel, et non plus trois noms écrits en dur.

**Défaut corrigé au passage** (constaté le 23/09/2026 sur la base d'essai).
Le Référentiel met les codes en capitales, et ceux de la fiche ont des
minuscules : « Modifier » N1a enregistrait un second niveau, « N1A », N1a
restant inchangé ; un prérequis N1a coché s'enregistrait « N1A », inconnu.
Le code retrouve désormais la casse du code connu (`codeConnu`,
`content/habilitation.ts`). Une base qui aurait déjà reçu de tels
enregistrements les garde : un niveau « N1A » s'y voit au Référentiel, à
supprimer ; un prérequis « N1A » figure dans l'encart des rattachements
orphelins, à recocher.

**Second défaut corrigé au passage** (relevé à la relecture, antérieur à
cette question). Une filière de la fiche désactivée ne sortait des listes
que si un autre dépôt de filière restait actif : seule déposée, elle restait
proposée. Le référentiel lit désormais tous les dépôts de filières en une
fois (`getReferentiel`, `content/referentiel-db.ts`). Contrôlé le 23/09/2026
sur une base neuve : « Parcours Préparatoire » désactivée, seul dépôt, ne
figure plus dans la liste des filières de l'accueil.

**Ce qui n'est pas fait.** Les listes des autres écrans — accueil, accès,
modules, documents, pilotage — restent à plat : les codes préfixés s'y
distinguent. Un agent d'un autre métier ne voit, à son niveau, que les
modules rattachés à ce niveau ; le réglage d'un module de la fiche accepte
désormais les niveaux déposés, mais les critères propres à chaque métier
restent à trancher.

**Vérifié le 23/09/2026.** `npm run verifier` (244 tests), `npm run build`,
deux passes de bout en bout de 79 étapes, sans erreur de page ni erreur
serveur. L'étape ajoutée dépose une filière de l'aide, y ajoute « n1 »
enregistré `AP-N1`, voit refuser `PH-N9`, modifie N1a sans créer « N1A »,
coche le prérequis N1a enregistré N1a sans rattachement orphelin, lit
l'intitulé du métier dans les Repères et la filière dans l'invite de
l'accueil, voit refuser le changement de métier de la filière, la
désactive, modifie AP-N1 sous son code et le retrouve sous l'intitulé de
l'aide dans les Repères, puis rend la base à son état d'avant.

## Signalement des questions : l'existant complété (23/09/2026, question 54, choix a + b)

**Demande.** « Créer un système de signalement comme pour le quiz si non
existant, pour signaler les questions erronées ou nécessitant une révision —
vérifier avant d'agir. » **Vérifié : il existe**, repris du Lecteur QIM · QCM
le 18/09/2026 (tableau en tête de ce journal ; qui peut signaler : question
30). Depuis la correction de chaque question, en entraînement comme en
évaluation, tout code signale — motif fermé, précision libre, rien de
nominatif ; le tutorat clôt ou rejette depuis Administration → Suivi →
Signalements ; un signalement ouvert sur une question tirée bloque l'arbitrage
et les visas des rapports en cours. En mode test, il n'est pas transmis.

**Tranché : a + b** — corriger l'écran du tutorat (a) et rendre le
signalement visible là où la question se révise (b).

**Ce qui est fait.**
- Motif « À mettre à jour (référence ou pratique périmée) » : la révision a
  le sien, à côté de l'erreur. « Ambigu » reste proposé d'abord, « Autre » en
  dernier. Aucune migration : la base ne contraint pas le motif.
- Écran Signalements : statut accentué (Ouvert, Traité, Rejeté, au lieu des
  valeurs brutes de la base) ; module désigné par son critère et son titre ;
  question de la banque versionnée lue dans le code, avec son énoncé et la
  mention qu'elle s'y corrige ; question disparue dite introuvable, et non
  plus « de la banque versionnée ».
- Banque de questions : étiquette « n signalement(s) ouvert(s) » sur la
  question signalée ; sur sa fiche, un encart détaille motif, précision et
  date, rappelle le blocage des rapports en cours et renvoie à l'écran
  Signalements. Une question de la banque versionnée n'a pas de fiche : son
  signalement se lit sur l'écran Signalements seulement.

**Défaut corrigé au passage** (révélé par l'étape de bout en bout ajoutée).
« Rejeter » enregistrait « traité », depuis toujours : la valeur du bouton
cliqué (`statut=rejete`) ne parvenait pas à l'action du formulaire — le
navigateur la connaît au moment de l'envoi, mais les champs transmis sont
`id` et `reponse` seulement ; la cause dans React n'est pas élucidée.
« Rejeter » porte désormais sa propre action (`formAction`,
`actionRejeterSignalement`). Les rejets antérieurs figurent donc « traité »,
au journal aussi (`signalement:traite`) ; seule une réponse saisie à la
clôture peut les distinguer, `[à vérifier]` sur la base réelle. Le seul autre
bouton qui transmet sa valeur, « Rétablir la fiche » du réglage des modules,
a été contrôlé : sa valeur part bien (`mode=defaut`).

**Vérifié le 23/09/2026.** `npm run verifier` (246 tests), `npm run build`,
deux passes de bout en bout de 80 étapes, sans erreur de page ni erreur
serveur. L'étape ajoutée lit le motif de révision proposé à l'apprenant, le
statut « Ouvert » puis « Traité », le module nommé, l'étiquette de la liste et
l'encart de la fiche ; elle dépose ensuite, par l'API, un signalement « À
mettre à jour » sur une question du code, en lit l'énoncé et le rejette.

## Déconnexion après quatre heures sans activité (23/09/2026)

**Demande.** « Prévoit une déconnexion auto de l'utilisateur avec resaisie de
mot de passe au bout de 4 h d'inactivité. » Sans question : le délai est dit,
et le mot de passe est ici le code — code d'accès pour la session, code
personnel pour l'apprenant rattaché.

**Ce qui est fait.**
- Quatre heures sans activité ferment la session de rôle **et** le
  rattachement de l'apprenant : il faut retaper son code d'accès, et
  l'apprenant son identifiant et son code personnel. Fermer la seule session
  laisserait au suivant l'identifiant de l'apprenant, puisque le rattachement
  survit à la déconnexion (section « Utilisateur test »). La limite de douze
  heures demeure.
- Activité : un clic, une touche, la molette, un toucher, l'ouverture d'une
  page. Le navigateur la signale au serveur au plus une fois par minute
  (`components/VeilleInactivite.tsx`, `/api/activite`). Le défilement seul
  n'est pas écouté : le site en produit lui-même.
- Le serveur tient l'activité dans un cookie signé à part, `fp_activite`, lié
  par un identifiant aléatoire (`sid`) à la session et au rattachement qu'il
  entretient (`lib/inactivite.ts`). Il ne réécrit jamais la session ni le
  rattachement : sa réponse, arrivée après celle d'un « quitter » ou d'un
  « Se détacher », les rétablirait. Une activité notée pour un autre jeton ne
  compte pas.
- Contrôle : le filtre d'entrée (`middleware.ts`) refuse une session
  inactive — page renvoyée à `/connexion?erreur=inactivite` avec la page
  demandée, API en 401 motivé — et efface les trois cookies. Pages, actions
  et API le revérifient (`etatSession`, `rattachement`).
- Onglet laissé ouvert : sans geste depuis quatre heures, il demande au
  serveur où en est la session ; fermée, il se remet de lui-même à la
  connexion, avec la page où il était — l'écran d'un poste abandonné ne reste
  pas affiché. Entretenue par un autre onglet, il reste.
- Le code retapé ramène à la page demandée. L'évaluation en cours d'un
  apprenant rattaché est sauvegardée au fil des réponses : elle se reprend
  une fois rattaché de nouveau. Sans rattachement, elle vivait dans la page
  et elle est perdue.
- Mode test : l'activité du testeur n'entretient pas le rattachement laissé
  sur le poste.

**Limites.**
- La fermeture pour inactivité n'est pas journalisée : le filtre d'entrée n'a
  pas la base. La reconnexion, elle, l'est.
- Au déploiement de cette version, les sessions et les rattachements ouverts
  avant elle, sans identifiant d'activité, tombent quatre heures après leur
  ouverture, même utilisés — une fois.
- Un geste que la mise en veille de l'ordinateur empêche d'envoyer, dans la
  minute et demie qui le suit, est signalé au réveil comme une activité
  présente.
- « Quitter » ferme la session sans lever le rattachement : comportement
  antérieur, inchangé ici.

**Vérifié le 23/09/2026.** `npm run verifier` (251 tests), `npm run build`,
deux passes de bout en bout de 81 étapes, sans erreur de page ni erreur
serveur. Quatre heures ne s'attendent pas : l'étape ajoutée signe, avec le
secret du serveur de test, des jetons datés d'avant — session et
rattachement portent leur identifiant et leur activité ; le cookie
d'activité se lie aux deux ; un rattachement inactif tombe seul, la session
restant ouverte ; une session ouverte il y a cinq heures et entretenue vaut ;
une activité notée pour une autre session ne compte pas — renvoi à la
connexion avec le motif et la page demandée, trois cookies effacés, retour à
la page après le code, apprenant à rattacher de nouveau ; refus motivé en
API. Dans un second navigateur, l'horloge avancée de quatre heures : l'onglet
dont la session est entretenue ailleurs reste, celui dont la session est
inactive se remet seul à la connexion.

## Ordonnancement par profil de poste et niveau cible (23/09/2026, question 55, choix a)

**Demande.** « Prévoir un ordonnancement par profil de poste et par niveau
cible. Possibilité de réaliser un ordonnancement à la carte pour un
utilisateur. Après sélection du profil et du type de parcours, choix limité
de modules accessibles pour ordonnancement, soit en glissant de haut en bas,
soit par numérotation chronologique. » Existant : un seul ordre par parcours
(Intégration, Maintien), pour toutes les filières et tous les niveaux, saisi
comme une liste d'identifiants séparés par des virgules ; à l'accueil, les
modules sont regroupés par bloc et l'ordre ne joue qu'à l'intérieur d'un
bloc.

**Tranché : a** — pour un profil qui a son ordre, l'accueil affiche une
chronologie unique numérotée, socle et filière mêlés, comme un programme à
la carte ; les profils sans ordre propre gardent le regroupement par bloc.
Écartés : les blocs conservés, l'ordre ne jouant qu'à l'intérieur de chacun
(b) ; les blocs numérotés, dont les numéros sautent d'un bloc à l'autre (c).
Accepté en contrepartie : plus de défilement sur téléphone pour ces profils
(le regroupement par bloc avait été choisi pour cela, question 37).

**Ce qui est fait.**
- Un ordre par filière, niveau cible et parcours (table `ordres_profil`). Il
  porte sur les seuls modules du profil : socle et filière, au niveau cible,
  exactement ceux que l'accueil montre pour ce choix.
- Écran Ordre (`/admin/ordonnancement`) : parcours, profil de poste, puis
  niveau cible, dont la liste suit la filière choisie ; tutorat et
  administration. Les modules se rangent en glissant la poignée (souris ou
  doigt : le glisser-déposer natif ne marche pas au doigt sur iPad), avec les
  flèches ↑ ↓ ou les touches fléchées, ou en tapant leur numéro
  (`components/ListeOrdonnable.tsx`). Chaque déplacement est annoncé aux
  lecteurs d'écran ; près d'un bord, la page défile sans animation, pour ne
  pas traîner derrière le doigt. « Revenir à l'ordre général » retire l'ordre propre. Les
  profils qui ont leur ordre sont listés, avec qui l'a fixé et quand.
- L'ordre général du parcours se range de la même façon : la saisie
  d'identifiants a disparu. Il vaut pour les profils sans ordre propre et
  sert de point de départ à l'ordre d'un profil.
- Accueil : le profil choisi qui a son ordre voit « Modules du profil »,
  numérotés dans cet ordre ; la barre de badges et « Reprendre » le suivent.
  L'adresse d'un module garde le profil (`?parcours=…&filiere=…&niveau=…`,
  comme `?programme=` pour un programme à la carte) : la page du module et la
  fin de test enchaînent sur le module suivant de la chronologie, et
  « Retour au programme » rouvre le même profil.
- Un ordre ne se périme pas en silence : un module entré depuis dans le
  profil se range après les autres, marqué « nouveau, à ranger » à l'écran ;
  un module qui en est sorti n'y paraît plus.
- Journal : `ordonnancement:profil`, `ordonnancement:profil-retire`.

**Suite.** L'ordre « à la carte pour un utilisateur » : question 56,
section suivante.

**Vérifié le 23/09/2026.** `npm run verifier` (257 tests), `npm run build`,
deux passes de bout en bout de 82 étapes, sans erreur de page ni erreur
serveur. L'étape ajoutée range l'ordre général au numéro, le relit, puis le
rétablit ; choisit Chimiothérapie, dont seuls les niveaux N1c et N2 sont
proposés ; range le profil N1c au numéro, à la flèche et au glisser, l'enregistre
et le relit ; retrouve à l'accueil les modules numérotés dans cet ordre, en
même nombre ; suit le module suivant et revient au profil ; trouve les blocs
pour N2, sans ordre ; retire l'ordre et lit le journal. Le glisser s'y joue
en mouvement réduit : le site défile en douceur, et un défilement encore en
cours après la mesure faisait saisir au robot la ligne voisine.

## Ordre propre à un apprenant (23/09/2026, question 56, choix a)

**Question.** Ce que veut dire « un ordonnancement à la carte pour un
utilisateur » (demande de la question 55).

**Tranché : a** — un ordre propre à un apprenant, attaché à son identifiant
(AG-…), sur les modules de son profil : même contenu, rangé autrement pour
lui ; pas de mention « dégradé ». Écartés : le programme à la carte de la
question 50 ouvert sur un identifiant (b), qui ferait d'un simple changement
d'ordre un parcours dégradé validé et motivé ; un code de poste par personne
(c), qui contredit « un code par profil de poste ».

**Ce qui est fait.**
- Table `ordres_agent` : un ordre par apprenant, filière, niveau cible et
  parcours.
- Écran Ordre : un champ « Apprenant » facultatif, à côté du profil ;
  identifiant inconnu ou clos refusé. La liste part de l'ordre de
  l'apprenant s'il en a un, sinon de celui du profil, sinon de l'ordre
  général. « Revenir à l'ordre du profil » retire l'ordre propre. Les
  apprenants qui ont le leur sont listés.
- Priorité (`ordreApplicable`, `content/ordres.ts`) : l'ordre de l'apprenant
  rattaché passe avant celui du profil, qui passe avant l'ordre général.
  Il ne vaut que rattaché — sur n'importe quel poste — et pas en mode test.
  À l'accueil, « dans votre ordre, fixé par le tutorat » ; le module suivant
  et « Reprendre » le suivent. L'adresse d'un module ne porte pas
  l'identifiant : la page le lit dans le rattachement.
- Personnel : la fiche de l'apprenant montre ses ordres propres ; la purge
  de sa progression les emporte (`purgerProgression`), et le bouton le dit.
- RGPD : l'ordre propre entre dans les données de la progression rattachée
  (`docs/RGPD.md`, page « Vos données »), purgé avec elle. Il peut exister
  sans que l'apprenant se soit jamais rattaché : c'est le tutorat qui le
  fixe.
- Journal : `ordonnancement:apprenant`, `ordonnancement:apprenant-retire`.

**Limite.** Détaché, ou sur un autre profil que celui de son ordre,
l'apprenant retrouve l'ordre du profil : l'ordre propre porte sur un profil,
pas sur la personne en général.

**Vérifié le 23/09/2026.** `npm run verifier` (258 tests), `npm run build`,
deux passes de bout en bout de 83 étapes, sans erreur de page ni erreur
serveur. L'étape ajoutée refuse un identifiant inconnu et un identifiant
clos, fixe l'ordre de AG-002 sur Chimiothérapie · N1c et le relit ;
rattaché, l'apprenant voit « dans votre ordre » et ses modules dans cet
ordre, et le module suivant le suit ; détaché, les blocs reviennent ; la
purge de sa progression emporte l'ordre ; le journal le trace.

## Validation d'une question par son auteur administrateur (23/09/2026)

**Demande.** « Permettre au même admin ou pharmacien de valider les
questions » : la banque refusait à un code d'administration de valider une
question qu'il avait écrite (« à valider par un autre code que admin ·
PHARMACIEN »).

**Lecture retenue.** Le code d'administration vaut pharmacien responsable
(question 9) : c'est lui qui valide désormais aussi ses propres questions.
Le tutorat reste aux quatre yeux : un code de tutorat ne valide toujours pas
ce qu'il a écrit ou modifié en dernier. `[à préciser]` la même exception pour
un code de tutorat détenu par un pharmacien : le site connaît des rôles, pas
des métiers.

**Ce qui est fait.**
- Règle (`content/quatre-yeux.ts`) : `peutValider` admet l'administration
  même quand elle est l'auteur courant ; `validationParAuteur` reconnaît ce
  cas. Testé.
- Trace : colonne `questions.valide_par_auteur`, posée à la validation,
  remise à faux par toute modification (la question repart « à vérifier »).
  Journal : `statut-question:valide-par-auteur` au lieu de
  `statut-question:valide`.
- Banque : « Valider » s'affiche à l'auteur administrateur, avec « vous en
  êtes l'auteur : validation tracée comme telle » ; une question ainsi
  validée porte l'étiquette « Validée par son auteur », et sa ligne comme sa
  fiche « validée par … (son auteur) ».
- Textes d'aide corrigés (éditeur, prompt de dépôt, refus à
  l'enregistrement) : ils disaient qu'un autre code validerait toujours.

**Ce que cela retire.** Pour les questions écrites par l'administration, le
contrôle par un second code disparaît ; reste la trace. Une question validée
ainsi entre dans les tirages, évaluations comprises, sans relecture par un
autre code. La réserve de la question 12 vaut toujours : un code désigne un
profil, pas une personne.

**Vérifié le 23/09/2026.** `npm run verifier` (259 tests), `npm run build`,
deux passes de bout en bout de 83 étapes, sans erreur de page ni erreur
serveur. L'étape de la banque montre à l'administrateur « Valider » et la
mention avant le geste ; il valide sa propre question, qui porte « Validée
par son auteur » et « (son auteur) », le journal
`statut-question:valide-par-auteur` ; la question repart ensuite « à
vérifier ». Le tutorat reste refusé sur la question qu'il a modifiée (étape
inchangée). Une passe antérieure avait échoué sur une étape sans lien : le
clic du tutorat sur « Terminer le test », dans l'en-tête masqué au
défilement ; le test remonte désormais en haut de page avant ce clic, comme
il le faisait déjà pour l'administrateur.

## Dépôt de questions : plusieurs modules, QCM et QIM mêlés (23/09/2026, questions 57 et 58, choix a)

**Demande.** « Ajout détection de module lors du dépôt, possibilité d'avoir
plusieurs modules concernés par le même dépôt (proposition) ; attention,
possibilité de mélange QIM / QCM. »

**Constaté avant le travail**, par un essai de l'analyseur :
- un dépôt se rattachait à un seul module, choisi dans une liste ; une ligne
  « Module : … » du texte était ignorée, sans avertissement ;
- sans mot-clé « QCM n. » ou « QIM n. », toutes les questions prenaient le
  format par défaut ; un intertitre « QCM » ou « QIM » était ignoré, ou
  collé au texte de la dernière proposition quand aucune ligne vide ne le
  précédait ;
- un QCM « lesquelles sont fausses ? » enregistré en QIM gardait pour vraies
  ses lettres à cocher, qui sont les propositions fausses : corrigé lu à
  l'envers, sans avertissement.

**Tranché.**
- Question 57, **a** : la ligne « Module : » d'abord, puis la proposition du
  site d'après les mots, confirmée dans l'aperçu ; « à choisir » sans
  proposition nette ; rien n'entre en base sans module. Écartés : la ligne
  seule, sinon un module par défaut (b) ; la proposition seule (c). Lecture
  retenue, sans objection : une question reste rattachée à un seul module,
  un dépôt en sert plusieurs.
- Question 58, **a** : dans tous les cas, le format de chaque question
  affiché et modifiable dans l'aperçu, et le mot-clé exigé par le prompt de
  mise en forme ; en plus, intertitre reconnu et énoncé lu — format proposé
  d'après la consigne quand ni mot-clé ni intertitre ne le disent,
  contradiction signalée sinon. Écartés : l'intertitre seul (b) ; rien de
  plus (c).

**Ce qui est fait.**
- Analyseur (`lib/import-questions.ts`). Le format d'un QCM ou d'une QIM
  vient, dans l'ordre, du mot-clé, du dernier intertitre (« QCM », « QIM »,
  « Questions à choix multiples »… seul sur sa ligne, numéroté ou non), de
  la consigne de l'énoncé, puis du format par défaut ; l'origine est gardée.
  Une ligne « Module : » vaut pour les questions qui la suivent ; écrite
  dans une question, sans ligne vide avant elle, elle vaut aussi pour cette
  question. Un JSON peut porter `module`. Un intertitre ne se colle plus à
  une proposition.
- Consigne (`lib/import-format.ts`). QIM : « vraies ou fausses »,
  « chaque proposition », « indépendamment », « indiquer la ou les
  propositions exactes » — la consigne des QIM des modules rédigés. QCM :
  « lesquelles », « laquelle », « plusieurs réponses », « cochez »… ; plus
  faiblement, un énoncé qui pose une question. Les 18 énoncés des deux
  modules rédigés sont lus dans leur format (test).
- Alertes recalculées à chaque changement de format dans l'aperçu : QCM à
  rebours enregistré en QIM (« corrigé à l'envers ») ; consigne qui
  contredit le format écrit ; QCM sans proposition vraie ; plusieurs vraies
  sans « plusieurs » dans l'énoncé. **Ajout hors de la lettre du choix a**,
  même danger : un QCM à rebours corrigé par (V) / (F) — le site fait
  cocher les (V), alors qu'un « (F) » posé par un humain dit en général
  « fausse ».
- Module (`lib/import-module.ts`). La ligne se résout par l'identifiant, qui
  décide seul, puis par le code du critère ou le titre exact, puis par un
  début de titre qui ne désigne qu'un module ; un nom inconnu ou porté par
  deux modules laisse « à choisir », raison affichée. La proposition compare
  la question — énoncé, propositions, légendes, justification — au titre,
  à l'objectif et aux questions validées de chaque module (code et base) :
  un mot pèse d'autant plus qu'il est rare parmi les modules, un mot du titre
  compte double. Elle n'est faite que nette : deux mots partagés au moins,
  un poids de 6 au moins, et le double au moins du module suivant. Les
  modules déposés retirés ne sont ni désignés ni proposés.
- Formulaire : la liste « Module » reste, devenue facultative. Choisie, elle
  vaut pour les questions sans ligne « Module : » — c'est le chemin d'avant,
  depuis la page d'un module ; laissée vide, le site propose.
- Aperçu : pour chaque question, un choix de module et, pour un QCM ou une
  QIM, un choix de format, avec ce qui les a décidés (ligne lue, mots
  partagés, hésitation, mot-clé, intertitre, consigne). Répartition par
  module ; « Appliquer aux questions à choisir » pour les questions sans
  module. L'ajout est refusé tant qu'une question retenue n'a pas de module,
  sur la page et par le serveur ; le format ne passe que de QCM à QIM ou
  l'inverse. Après l'ajout, un lien par module servi. Le formulaire de
  l'aperçu s'envoie sans la réinitialisation automatique de React : après
  un refus du serveur, l'écran garde les choix faits.
- Base : `depots_questions.module_id` accepte NULL — le module du dépôt s'il
  n'en sert qu'un ; chaque question porte le sien. Journal
  `import-questions` : la liste des modules servis.
- Prompt de mise en forme (`content/prompt-depot.ts`) : mot-clé exigé
  devant chaque question, « Q n. » quand rien ne dit le format ; ligne
  « Module : » avant chaque groupe, d'après la liste des modules du site
  (code du critère — titre, triée ; identifiant quand un code est porté par
  deux modules) ; exemple à deux modules. Le prompt de génération n'est pas
  modifié : il n'écrit pas de ligne « Module : ».

**Étalonnage de la proposition** (23/09/2026, avec les modules du code
seuls) :
- les 18 questions des deux modules rédigés, chacune retirée de son module
  avant l'essai : 12 bien rattachées, 6 à choisir, aucune erreur ;
- 22 questions d'essai visant chacune un module, qui reprennent des mots de
  son titre : 15 bien rattachées, 7 à choisir, aucune erreur ;
- 15 questions d'essai écrites pour piéger (vocabulaire absent des titres,
  cas ambigus) : 4 bien rattachées, 11 à choisir, aucune erreur. Avant la
  règle des deux mots, l'une d'elles partait à tort : « température »
  envoyait une question de stabilité vers la surveillance des
  températures.
Ces questions d'essai ont été rédigées pour l'étalonnage, pas tirées de
dépôts réels : elles montrent que la règle est prudente, pas ce qu'elle
rendra sur les textes de l'unité.

**Limites.**
- Tant que les modules n'ont qu'un titre, la proposition manque souvent :
  près d'une question d'essai sur deux (24 sur 55) est restée « à choisir ».
  Elle s'améliore à mesure que des questions sont validées.
- La consigne ne reconnaît que les tournures du site et leurs variantes
  proches : « Cochez la bonne réponse » est lu, « Vrai ou faux : » aussi,
  mais une consigne inhabituelle laisse le format par défaut — la colonne
  du format de l'aperçu est à lire.
- Une ligne « Module : » collée à la question suivante, sans ligne vide, est
  lue comme appartenant aussi à la question qui la précède ; le prompt
  demande la ligne vide.
- Une question n'appartient qu'à un module.

**Vérifié le 23/09/2026.** `npm run verifier` (284 tests, 25 de plus),
`npm run build`, deux passes de bout en bout de 84 étapes, sans erreur de
page ni erreur serveur. L'étape ajoutée dépose un texte sans mot-clé qui
sert trois modules : le module de la première question est proposé
(B1-05, mots partagés affichés), un intertitre « QIM » fixe le format de la
suivante, dont le corrigé à l'envers est signalé puis disparaît quand elle
passe en QCM ; une ligne « Module : B6-10 » est lue, une ligne
« Module : Z9-99 » laisse « à choisir » ; l'ajout est bloqué, et refusé par
le serveur quand on force l'envoi, l'écran gardant les choix faits ; après
« Appliquer aux questions à choisir », les quatre questions entrent dans
trois modules, chacune dans le format choisi. Aperçu vu à 1 280 et 360 px
de large, sans défilement horizontal.

## Fiche de synthèse validée, citée et signalable (23/09/2026, questions 59 et 60, choix a)

**Demandes.** « Pouvoir intégrer à la validation du module une fiche de
synthèse que l'on pourrait déposer dans la banque et relier à la validation
du module. » Puis : « idem pour les fiches de synthèse, pouvoir les signaler
si défaut. »

**Constaté avant le travail.**
- Une fiche de synthèse se déposait depuis Administration → Documents et
  s'affichait en fin de test dès son dépôt, sans relecture par un autre code.
- Le rapport d'évaluation ne la citait pas, et la banque n'offrait pas de
  dépôt de fiche.
- Le signalement ne portait que sur les questions.

**Tranché.**
- Question 59, **a** (réponse « À » lue comme a) : « validation du module »
  désigne la validation du contenu par le tutorat. Écartés : la lecture
  attestée par l'apprenant (b), parce qu'une case cochée atteste une
  déclaration, pas une lecture ; les deux (c).
- Question 60, **a** : le même circuit que les questions, sans effet sur les
  rapports. Écartés : le verrou des visas des rapports qui citent la fiche
  (b), disproportionné pour un document qui ne pèse pas sur la note ; le
  retrait de la fiche tant que le signalement est ouvert (c), qui laisserait
  un signalement infondé retirer à tous une fiche validée par deux codes.

**Ce qui est fait.**
- **Base.**
  - `depots.statut` : `a_verifier`, `valide` ou `retire`.
  - Auteur enregistré par son code (`depose_par` = rôle · libellé,
    `depose_par_acces`) ; dernier correcteur (`edite_*`) ; validation
    (`valide_*`, `valide_par_auteur`).
  - Les documents déjà déposés, et ceux des autres natures, sont « valide »
    d'office.
  - `signalements.question_id` accepte NULL ; `depot_id` désigne la fiche.
- **Banque** (`/admin/questions`, `app/admin/questions/fiches.tsx`).
  - Sur un module, une section « Fiches de synthèse » : statut, signalements
    ouverts, « Valider la fiche » aux quatre yeux (l'exception de
    l'administration tracée), « Retirer » ou « Remettre à vérifier »,
    « Déposer une version corrigée », dépôt d'une nouvelle fiche.
  - Sous le filtre « à vérifier », les fiches en attente de tous les modules.
- **Documents.** Une fiche exige un module et entre « à vérifier » ; son
  statut s'affiche, avec un lien vers la banque du module.
- **Apprenant.** Seules les fiches validées sont montrées : fin de test et
  d'entraînement, page du module, documents généraux. En fin d'évaluation, la
  fiche montrée est celle que le résultat scelle.
- **Rapport.**
  - Le résultat scelle les fiches montrées : titre, adresse, validation.
  - Le rapport imprimé et l'écran du rapport les citent : « Fiche de synthèse
    remise en fin de test : … (validée le … par …) ». Pour une fiche déposée
    avant la règle : « validée d'office : déposée le …, avant la règle du
    23/09/2026 ».
  - Un rapport antérieur ne porte aucune mention.
- **Signalement** (`/api/signalement`).
  - Un bouton sous chaque fiche déposée, avec des motifs propres : erreur de
    contenu, à mettre à jour, fichier illisible ou qui ne s'ouvre pas,
    autre ; note libre.
  - Seule une fiche validée du module peut être signalée ; en mode test, rien
    n'est écrit.
  - L'écran Signalements nomme la fiche et renvoie vers la banque ; la banque
    montre ses signalements ouverts.
  - Aucun verrou : les requêtes des verrous ne lisent que `question_id`.
- **File d'attente.**
  - « Questions à vérifier » devient « Questions et fiches à vérifier » ; même
    compteur sur la pastille de la banque.
  - Un signalement de fiche compte parmi les signalements ouverts.
- **Journal** : `depot-fiche`, `statut-fiche:valide`,
  `statut-fiche:valide-par-auteur`, `statut-fiche:retire`,
  `statut-fiche:a_verifier`, `fiche-corrigee`.
- **Version corrigée.** Le nouveau fichier remplace l'adresse de la fiche,
  qui repart « à vérifier ». L'ancien fichier est gardé : un rapport émis
  avant pointe encore sur lui.

**Conséquences et limites.**
- Les fiches déjà déposées restent montrées, « validées d'office » ; leur
  nombre en production est `[à vérifier]`.
- Tout document déposé enregistre désormais son auteur par son code, et plus
  par son rôle seul : la règle des quatre yeux compare des codes.
- Supprimer une fiche reste possible à l'écran Documents. Un rapport qui la
  citait garde la citation, mais son lien ne mène plus au fichier.
- Une fiche fausse reste montrée jusqu'à ce que le tutorat la retire ou la
  corrige : c'est le choix a de la question 60.

**Vérifié le 23/09/2026.** `npm run verifier` (289 tests, 5 de plus),
`npm run build`, deux passes de bout en bout de 85 étapes, sans erreur de
page ni erreur serveur.
- **Étape 12f, reprise.** La fiche déposée par l'administration est
  « à vérifier » et absente de la page du module. Validée par son auteur,
  elle s'affiche en fin de test. Elle s'y signale avec ses motifs propres.
- **Étape 12f bis, nouvelle.**
  - La fiche du tutorat n'offre pas « Valider » à son auteur ; elle attend
    sous le filtre « à vérifier ».
  - L'administration la valide, et le résultat scellé cite les deux fiches
    avec leur validation. Un motif de question est refusé pour une fiche.
  - L'écran Signalements nomme la fiche signalée ; la banque montre
    « 1 signalement ouvert ».
  - La version corrigée repart « à vérifier » et n'est plus citée, puis le
    signalement est clos.
- **Rendu.** Section vue à 1 280 et 360 px de large, sans défilement
  horizontal.

## Tirage selon le niveau cible, questions obligatoires et signalées (23/09/2026, questions 62 et 63, choix a)

**Demandes.** « Piocher dans les questions de la banque un nombre de questions
à définir dans le barème, piochées au hasard, correspondant à la cible du
niveau du profil et du module à valider ; exclure les questions de ce fait
signalées. » Puis, en réponse à la question 62 : « À mais définir un minimum
pour la validité du test avec des questions taggées obligatoires pour la
partie initiale et une part aléatoire pour permettre de répéter le test ;
pour les répétitions le classement par niveau vaut pour équivalence. Ces
tests sont un complément à la formation pratique et à l'évaluation du
tuteur. »

**Constaté avant le travail.**
- Le nombre de questions était déjà au barème : Découverte 5, Habilitation
  10, dix au moins pour conclure. Le tirage se faisait au hasard dans la
  banque du module ; les éliminatoires y étaient toujours posées, les
  réservées tirées en priorité.
- Le niveau de la question ne jouait pas (question 51, 22/09/2026). Une
  question signalée restait tirée.
- L'évaluation ne connaissait le niveau cible que si le profil avait son
  ordre propre (question 55).
- Le serveur ne contrôlait que la règle des réservées ; un tirage qui
  omettait une éliminatoire passait.

**Tranché.**
- Question 62, **a** (réponse « À » lue comme a) : un plafond de niveau de
  question selon le niveau cible, réglé au barème. Cela revient sur la
  question 51. Écartés : une répartition sans plafond (b) ; aucun filtre (c).
- Question 63, **a** (réponse « À ») : des questions obligatoires posées à
  chaque évaluation, et une part aléatoire de même composition par niveau
  d'une passation à l'autre. Écartés :
  - (b), les obligatoires à la première évaluation seulement : il fallait
    connaître l'historique de la personne, ce qui n'est sûr que pour un
    apprenant rattaché ; et la question de remplacement ne vérifie plus le
    point de l'obligatoire ;
  - (c), le plafond seul : deux passations pouvaient différer beaucoup en
    difficulté.

**Ce qui est fait.**
- **Tirage** (`content/tirage.ts`), dans cet ordre.
  1. Écarter les questions au signalement ouvert, celles au-dessus du
     plafond, et les réservées hors des tirages qui peuvent conclure. Une
     question sans niveau (« à préciser ») n'est écartée par aucun plafond.
  2. Imposer les éliminatoires, et les obligatoires en Habilitation et
     Complet.
  3. Remplacer une question toujours posée qu'un signalement écarte par une
     question du même niveau, si la banque admise en offre une.
  4. Répartir : chaque niveau est complété jusqu'à sa part du tirage, les
     réservées d'abord. Les places qu'un niveau ne peut pas remplir vont aux
     questions sans niveau, puis aux autres niveaux admis.
  - Complet : toute la banque admise.
  - Des questions imposées au-delà de la part de leur niveau sont toutes
    posées : le tirage s'allonge plutôt que d'en retirer une.
- **Barème** (`/admin/bareme`, section « Tirage selon le niveau cible »).
  - Un plafond par niveau d'habilitation : questions initiales seulement,
    initiales et intermédiaires, ou tous niveaux.
  - Une répartition par plafond, en parts relatives.
  - Valeurs par défaut :
    - N1a, N1b, N1c : initiales seulement ;
    - N2 : initiales et intermédiaires ;
    - N3, et tout autre niveau : tous niveaux ;
    - répartitions 100 % ; 43 / 57 % ; 30 / 40 / 30 %.
  - Les répartitions par défaut reprennent le « environ 3, 4 et 3 » du prompt
    de génération.
  - Un barème enregistré avant prend ces valeurs.
- **Étiquette « obligatoire »**, sans effet sur la note.
  - Colonne `questions.obligatoire`, case de l'éditeur, étiquette et filtre
    « Obligatoires seulement » dans la banque.
  - Au dépôt : ligne « Obligatoire : oui » en texte, champ `obligatoire` en
    JSON.
  - Le prompt de mise en forme la transcrit si le texte source le dit ; le
    prompt de génération ne l'écrit jamais.
- **Évaluation** (`components/Evaluation.tsx`).
  - Liste « Niveau cible » à l'écran de réglage. Elle est préremplie par le
    profil de la page, sinon par le niveau du code de session.
  - Le profil suit désormais dans l'adresse des modules, même sans ordre
    propre.
  - L'écran annonce :
    - les questions admises et celles au-dessus du plafond ;
    - celles écartées par un signalement ;
    - les obligatoires et leurs remplacements ;
    - la taille exacte de chaque tirage.
  - Une évaluation interrompue garde son niveau cible à la reprise.
  - Le rejeu des ratées écarte une question signalée depuis.
- **Serveur** (`/api/evaluation`).
  - Même règle que le navigateur.
  - Contrôle étendu : aucune question au-dessus du plafond ; toutes les
    éliminatoires et obligatoires admises posées ; réservées en priorité,
    niveau par niveau ; chaque niveau à sa part, ou à ce que la banque admise
    en offre.
  - Un signalement clos depuis moins de sept jours compte encore comme
    signalé au contrôle, pas au tirage : une clôture survenue pendant
    l'épreuve, ou avant une reprise, ne fait pas refuser le tirage.
  - Sans liste de questions, la correction porte sur la banque admise.
- **Résultat scellé et rapport** (`content/cible.ts`).
  - Ils portent :
    - le niveau cible et le plafond ;
    - les questions posées par niveau et les obligatoires ;
    - les questions toujours posées qu'un signalement a écartées, remplacées
      ou non ;
    - la mention « obligatoire » sur chaque question concernée.
  - Un rapport antérieur n'en porte rien.

**Conséquences et limites.**
- **Banques minces sous un plafond.** Avec la répartition du prompt, un
  module de dix questions renseignées n'en offre qu'environ trois au
  niveau 1. Sans questions « à préciser » pour compléter, le tirage
  Habilitation d'un N1 y reste fermé tant que dix questions ne sont pas
  admises ; l'écran de réglage le dit. Le plafond se règle au barème, jusqu'à
  « tous niveaux ».
- **Équivalence approchée.** « Même niveau » n'est pas « même difficulté » :
  le niveau est le jugement de l'auteur de la question, pas une difficulté
  mesurée. Fixer la part de chaque niveau revient à un plan de test, qui fixe
  le poids de chaque domaine d'un test (Raymond et Grande 2019 ; Coderre et
  al. 2009) ; aucune de ces sources ne traite d'un tirage par niveau dans la
  banque d'un établissement.
- **Obligatoires retenues.** Elles reviennent à chaque passation et leur
  correction est montrée : elles se retiennent. Wood (2009) ne trouve pas
  d'avantage aux candidats qui revoient des questions, mais dans un examen
  sans correction détaillée entre deux passations : pas transposable ici.
- **Questions versionnées sans niveau.** Tant que leur niveau n'est pas
  renseigné, la répartition ne compose rien dans ces modules : obligatoires
  et signalements mis à part, leur tirage reste celui d'avant.
- **Reprise refusée.** Le serveur refuse désormais un tirage qui omet une
  éliminatoire. Une évaluation reprise après l'ajout d'une éliminatoire ou
  d'une obligatoire au module est donc refusée (« Recommencez
  l'évaluation ») ; c'est rare.
- **Exemple corrigé.** L'exemple de la question 62 mettait N1b et N1c à des
  paliers différents ; ce sont les deux branches du même niveau 1, et les
  valeurs par défaut les alignent. `[à vérifier]` par le pharmacien
  responsable, au barème.
- **Même mot, deux objets.** L'étiquette « obligatoire » d'une question n'est
  pas le marquage « O » des critères obligatoires de la fiche d'habilitation.

**Références.**
1. Raymond MR, Grande JP. A practical guide to test blueprinting. Med Teach.
   2019;41(8):854-61. doi:10.1080/0142159X.2019.1595556
2. Coderre S, Woloschuk W, McLaughlin K. Twelve tips for blueprinting. Med
   Teach. 2009;31(4):322-4. doi:10.1080/01421590802225770
3. Wood TJ. The effect of reused questions on repeat examinees. Adv Health
   Sci Educ Theory Pract. 2009;14(4):465-73. doi:10.1007/s10459-008-9129-z

**Vérifié le 23/09/2026.** `npm run verifier` (308 tests, 19 de plus),
`npm run build`, deux passes de bout en bout de 86 étapes, sans erreur de
page ni erreur serveur.
- **Tirage** (`test/tirage.test.ts`) : 300 banques et réglages tirés au
  hasard, chaque tirage accepté par le contrôle du serveur ; même
  composition par niveau sur 200 passations ; remplacement d'une obligatoire
  signalée ; tirage faussé refusé.
- **Étape 14a bis, nouvelle.**
  - Une obligatoire de niveau avancé, créée par le tuteur et validée par
    l'administration, a son étiquette et son filtre dans la banque.
  - Le barème montre les plafonds par défaut.
  - À l'évaluation, N3 tire 11 questions et N2 en tire 10, l'avancée étant
    au-dessus du niveau cible. En Habilitation, l'obligatoire est posée et
    étiquetée ; le résultat dit « Niveau cible N3 … Posées : 1 avancée, 9 sans
    niveau ; 1 obligatoire ».
  - Le serveur refuse (400) une obligatoire omise et une question au-dessus
    du niveau cible.
  - Signalée, l'obligatoire n'est plus tirée, et l'écran comme le résultat
    scellé disent qu'elle reste sans remplaçante.
  - Fin de l'étape : le signalement est clos et la question retirée.
- **Rendu.** Réglage de l'évaluation, barème et filtres de la banque vus à
  1 280 et 360 px de large, sans défilement horizontal ; le niveau cible est
  prérempli par le profil de l'adresse. Les libellés des plafonds, tronqués
  dans les listes du barème à trois colonnes, ont été raccourcis.

## Banque en arborescence par profil (23/09/2026, question 64, choix b)

**Demande.** « Dans la présentation de la banque de questions, proposer
l'alternative d'une présentation en arbre dépliable comme le quiz de Flore —
Arborescence. »

**Constaté avant le travail** (base d'essai, 57 modules).
- En tête de la banque, l'arbre « Couverture » du 19/09/2026 rangeait les
  modules par filière, puis par niveau d'habilitation. Il était toujours
  déplié : seul l'étage filière se repliait. Il occupait environ 4 200 px
  sur poste et 8 800 px sur téléphone avant la première question ; la page
  entière faisait 11 855 px sur poste.
- Sous l'arbre, chaque question était une carte de 190 à 300 px de haut.
- Chez Flore, l'arborescence de l'écran « à la carte » suit le contenu :
  UE, matière, chapitre. Chaque rangée a son chevron et son décompte, et une
  bascule passe d'« Arborescence » à « Diagramme ».

**Tranché.** Question 64, **b** (réponse « B ») : une vue « Arborescence »
à côté de la vue « Liste », rangée par profil — filière, niveau
d'habilitation, module, question. Un module rattaché à deux niveaux figure
sous chacun, avec ses questions. Écartés : l'arbre par contenu, bloc de la
fiche puis module puis question (a), que je recommandais ; la seule
couverture rendue dépliable, sans seconde vue (c).

**Ce qui est fait.**
- **Bascule « Liste | Arborescence »** en tête de la banque. La liste reste
  la vue par défaut, inchangée. La vue tient dans l'adresse (`vue=arbre`) :
  un favori la rouvre.
- **Arborescence** (`content/arbre-banque.ts`, pur ;
  `app/admin/questions/arborescence.tsx`).
  - Ordre : tronc commun, puis les filières dans l'ordre du référentiel,
    puis celles qu'un module cite encore sans qu'elles y soient. Dans
    chacune : « Tous niveaux », puis les niveaux du référentiel, puis les
    niveaux absents. Ce sont les rattachements de la couverture de la
    liste : les deux vues ne se contredisent pas.
  - Chaque rangée a son chevron, à gauche, et le décompte de la banque
    entière : modules, validées, à vérifier, réservées, jauge. Un module sans
    question est grisé.
  - Une question repliée montre son format, son statut, ses étiquettes et
    deux lignes d'énoncé. Dépliée, elle montre ses propositions, sa trace et
    les mêmes boutons que dans la liste : l'affichage d'une question est
    désormais partagé par les deux vues (`question-banque.tsx`).
  - Un module qui figure sous plusieurs branches le dit (« figure aussi sous
    Parcours Chimiothérapie › N2 ») ; sur la base d'essai, B5-04 à B5-08,
    sous N1c et sous N2.
  - Chaque module offre « Voir le module » et « Nouvelle question ici ».
- **Repli.**
  - Par défaut, les filières sont ouvertes et le reste replié, comme les UE
    chez Flore.
  - « Tout déplier » ouvre jusqu'aux modules, jamais les questions ; « Tout
    replier » replie tout.
  - Sous un filtre (statut, niveau, obligatoires, module), l'arbre ne garde
    que les branches qui portent des questions retenues, ouvertes jusqu'aux
    modules. Chaque rangée dit combien de questions elle montre ; son
    décompte reste celui de la banque entière.
  - Aucun script : des `<details>`, repliables au clavier.
- **Retour à la branche après un geste.**
  - Valider, remettre à vérifier, retirer, supprimer, et l'enregistrement
    après « Modifier » ou « Nouvelle question ici » rouvrent la branche du
    geste, ancêtres compris (`ouvrir`).
  - La redirection d'une action serveur perd l'ancre de l'adresse, et la
    page restait là où le formulaire l'avait laissée : un petit composant
    (`components/RetourBranche.tsx`) y ramène la page et place le focus sur
    le titre de la branche. Sans script, la branche est rouverte quand même ;
    seul le défilement manque.
- **Adresse de retour contrôlée** (`retourBanque`). Les actions de la banque
  ne redirigent plus que vers la banque. En pratique, les formulaires ne leur
  en envoyaient pas d'autre, mais rien ne le vérifiait. L'erreur « quatre
  yeux » s'insère avant l'ancre, là où le serveur la lit.
- **Corrigé au passage.** Après un geste dans la liste, les filtres
  « Niveau » et « Obligatoires » se perdaient, faute d'être dans l'adresse
  de retour ; ils y sont, comme le module et le statut.

**Mesures** (même base, 57 modules). Hauteur de la page en vue
Arborescence :

| | Par défaut | Tout replié | Tout déplié |
|---|---|---|---|
| Poste, 1 280 px | 1 789 px | 1 390 px | 11 458 px |
| Téléphone, 360 px | 2 940 px | 2 231 px | 19 775 px |

En vue Liste, la page fait 11 855 px sur poste. Aucun défilement horizontal
à 360 px, question dépliée comprise.

**Conséquences et limites.**
- **Doublons voulus.** Une question d'un module rattaché à deux niveaux
  apparaît deux fois ; validée sous une branche, elle l'est sous l'autre. La
  mention « figure aussi sous » le rappelle.
- **Le rattachement, pas le contenu.** L'arbre suit les filières et niveaux
  des modules, pas les blocs de la fiche. Pour retrouver un critère par son
  bloc, restent la recherche de l'accueil et le filtre « Module ».
- **Questions en base seulement.** Comme la liste, l'arbre ne montre pas la
  banque versionnée avec le site.
- **Rien n'est retenu d'une visite à l'autre.** Le repli tient dans
  l'adresse : revenir à la banque par le menu la rouvre en vue Liste.
- **Sans JavaScript**, la branche du geste est rouverte, mais la page n'y
  défile pas.
- **Boutons du haut de la page.** « Nouvelle question » et « Déposer un
  texte ou un fichier » ramènent à la liste après l'enregistrement ; depuis
  l'arbre, « Nouvelle question ici » ramène à la branche du module.

**Vérifié le 23/09/2026.** `npm run verifier` (318 tests, 10 de plus),
`npm run build`, deux passes de bout en bout de 87 étapes, sans erreur de
page ni erreur serveur.
- **Arbre pur** (`test/arbre-banque.test.ts`) : ordre des branches ; la
  filière « socle » n'est jamais une branche ; niveaux et filières absents du
  référentiel visibles ; doublons et « aussi sous » ; chemins encodés ;
  élagage sans toucher l'arbre d'origine ; états de repli ; seule la branche
  du geste est rouverte ; adresse de retour refusée hors de la banque, erreur
  placée avant l'ancre ; ancres injectives.
- **Étape 14a ter, nouvelle.**
  - La liste reste la vue par défaut ; la bascule ouvre l'arborescence, sans
    la couverture.
  - Par défaut, filières ouvertes et niveaux repliés ; « Tout déplier »
    ouvre jusqu'aux modules, pas les questions ; « Tout replier » replie
    tout. Un module rattaché à deux niveaux le dit.
  - Une question déposée par « Nouvelle question ici », puis validée,
    modifiée, retirée et supprimée depuis l'arbre : à chaque geste, la
    branche est rouverte, en vue, avec le focus sur son titre. Le fil
    d'Ariane de l'éditeur ramène à l'arbre.
  - Un filtre garde la vue et ne laisse que les questions retenues, avec leur
    décompte.
  - À 360 px, arbre déplié et question ouverte, aucun défilement horizontal.
- **Relu entre deux passes.** Un geste sur une fiche de synthèse, depuis
  l'arbre, ramenait à la liste, comme le lien « fiches à vérifier » ; corrigé,
  puis la chaîne entière relancée. Ce retour est contrôlé sur la page
  (adresse de retour portant `vue=arbre`), pas par un geste de bout en bout.
- **Rendu.** Captures à 1 280 et 360 px : vue par défaut, tout déplié,
  question ouverte, branche après un geste. La branche du geste s'affiche à
  97 px du haut sur poste et à 81 px sur téléphone, l'en-tête s'étant
  effacé au défilement.

## Accès rapide en tiroir, à toutes les tailles (23/09/2026, question 61, choix a)

**Demande.** « Pour le menu d'accès rapide, revoit le positionnement et le
mode d'ouverture pour qu'il limite la gêne de la lecture de la fenêtre en
dessous. »

**Constaté avant le travail.**
- Sur poste (62 rem et plus), l'accès rapide s'ouvrait en panneau de
  `min(34rem, 92vw)`, centré à 12 vh du haut, sur un voile
  `rgba(16, 24, 32, 0.38)` qui assombrissait toute la page ; le panneau, en
  verre flouté, masquait le milieu de la colonne de lecture.
- Sous 62 rem, c'était déjà un tiroir à gauche de `min(19rem, 86vw)`, sur le
  même voile.

**Tranché.** Question 61, **a** (réponse « question 61 : a ») : un tiroir à
gauche partout ; sur poste, à la place de la barre latérale, sur toute la
hauteur ; la page de lecture découverte, ni assombrie ni floutée ; un clic sur
la page ferme ; Tab et Échap comme avant. Écartés : un panneau déroulant sous
le bouton Menu (b) ; le panneau centré gardé, sans voile ni flou (c).

**Ce qui est fait** (`app/globals.css` ; le balisage et le script de
`components/AccesRapide.tsx` sont inchangés, seuls leurs commentaires suivent).
- **Un seul tiroir.** Les règles du tiroir de téléphone deviennent celles de
  toutes les tailles : pleine hauteur, entrée par la gauche en 260 ms.
- **Sur poste, la place du volet.** Le tiroir part du bord de l'écran et
  s'arrête dans la gouttière, 12 px après le volet et 8 px avant la colonne
  de lecture ; son contenu s'aligne sur la colonne du volet. Sa largeur se
  calcule sur celles du cadre, du volet et de la barre rose : 273 px jusqu'à
  1 377 px de large, davantage au-delà, où il couvre aussi la marge gauche.
  Qu'une de ces largeurs change sans ce calcul, et le parcours e2e échoue.
- **Plus de voile visible, à aucune taille.** Le calque demeure, transparent :
  il reçoit le clic qui ferme, et ce clic ne suit pas le lien qui se trouvait
  dessous. Le bord du tiroir porte seul la séparation d'avec la page : un
  filet gris et une ombre courte, qui ne s'étend pas sur le texte.
- **Sur poste, la page défile sous le tiroir ouvert.** Le défilement du corps
  n'y a jamais été verrouillé ; il le reste sous 62 rem.
- **Inchangés** : tabulation enfermée ; Échap, puis focus rendu au bouton
  Menu ; focus posé sur le champ au pointeur, sur le tiroir au doigt ; zones
  et ordre des items.
- **Ajusté au passage.** Dans une colonne de 228 px, la réserve laissée au
  rappel « ⌘K » tronquait l'invite du champ (« Rechercher un écra ») : elle
  passe de 3,5 à 1,625 rem sur poste, et à 0,75 rem en mode zone, où le
  rappel est masqué. En mode zone, sur poste, l'invite en 18 px perd encore
  ses points de suspension : Chrome garde la place du bouton d'effacement du
  champ, même vide. Le bouton est conservé ; seule l'invite est rognée.
- **Spécification** (`docs/ACCES-RAPIDE.md`) révisée : § 4.1, 4.3, 5.2 et 7,
  critère 10 ajouté au § 8.

**Mesures** (un module ouvert, code d'administration) :

| Écran | Tiroir | Volet | Colonne de lecture | Page, tiroir ouvert |
|---|---|---|---|---|
| Poste 1 920 × 1 080 | 0 → 545 px | 301 → 533 px | dès 553 px | défile |
| Poste 1 280 × 900 | 0 → 273 px | 29 → 261 px | dès 281 px | défile |
| Poste 992 × 800 | 0 → 273 px | 29 → 261 px | dès 281 px | défile |
| iPad paysage 1 080 × 810 | 0 → 273 px | 29 → 261 px | dès 281 px | défile |
| iPad portrait 768 × 1 024 | 0 → 304 px | masqué | recouverte à gauche | figée |
| iPhone 390 × 664 | 0 → 304 px | masqué | recouverte à gauche | figée |

Partout, le calque est transparent et sans flou ; un clic, ou un appui, hors
du tiroir le ferme sans changer d'adresse, et le focus revient au bouton Menu.
Aucun défilement horizontal.

**Conséquences et limites.**
- **Sous 62 rem, le tiroir recouvre toujours la page** : il n'y a pas de
  colonne de volet à prendre. Sa largeur est celle d'avant ; seule la page
  visible à côté n'est plus assombrie — lecture littérale de « partout » et de
  « sans voile ». L'assombrissement se rétablirait en une ligne, sous 62 rem
  seulement, si l'usage le réclame.
- **Le calque est invisible mais présent** : tant que le tiroir est ouvert, un
  clic sur la page ne fait que le fermer.
- **Sur très grand écran**, le tiroir couvre aussi la marge gauche, vide ; le
  contenu reste dans la colonne du volet.
- **Le tiroir recouvre la gauche de l'en-tête**, bouton Menu compris, comme
  sur téléphone : on le ferme par ×, Échap ou un clic sur la page.

**Constaté, hors périmètre, non corrigé.**
- Sur iPad en paysage (pointeur tactile au-delà de 62 rem), les lignes du
  tiroir restent à 32 px, quand celles du volet passent à 44 px depuis le
  22/09 ; le panneau centré avait la même limite. 32 px satisfont le minimum
  AA de 24 px (WCAG 2.2, critère 2.5.8), pas la cible de 44 px retenue pour
  le tactile.
- Le § 4.1 de la spécification annonce, sous `prefers-reduced-motion`,
  « opacité seule, 90 ms » ; la règle générale du site ramène toute
  transition à 0,001 ms : le tiroir apparaît sans transition.

**Vérifié le 23/09/2026.** `npm run verifier` (318 tests), `npm run build`,
deux passes de bout en bout de 88 étapes, sans erreur de page ni erreur
serveur.
- **Critère 10, nouveau** (étape 12h bis, à 1 280 px) : tiroir collé au bord
  gauche sur toute la hauteur ; il recouvre le volet et s'arrête avant la
  colonne de lecture ; calque transparent, sans flou ; un clic sur un lien de
  la page ferme le tiroir, l'adresse ne change pas, le focus revient au
  bouton Menu.
- **À 390 px** (étape 12h) : calque transparent aussi.
- **Critères 5 et 6 inchangés** : Échap ferme et rend le focus au bouton
  Menu ; vingt-cinq tabulations restent dans le tiroir.
- **Mesures et captures** hors parcours, aux six tailles du tableau et à
  360 px : les bords ci-dessus, le défilement de la page tiroir ouvert sur
  poste, la fermeture au clic ou à l'appui. Sans processeur graphique, la
  transition démarre en retard sur grand écran (le flou se peint
  lentement) : les mesures attendent la fin de l'animation, pas un délai
  fixe.

## Contraste au survol des boutons clairs (23/09/2026)

**Constaté** (en marge de la question 64). Au survol, les boutons
secondaires et discrets prenaient le fond bleu foncé de la variante pleine :
sa règle, `.bouton:hover:not(:disabled)`, est plus spécifique (0-3-0) que les
leurs (0-2-0). Contraste mesuré : 1,00:1 sur un lien (« Déposer un texte ou un
fichier »), 1,39:1 sur un bouton (« Filtrer », « Supprimer ») ; le minimum
pour du texte est de 4,5:1 (WCAG 2.1, critère 1.4.3). Le défaut datait de
l'import du 18/09. J'avais écrit qu'il épargnait les écrans tactiles : c'est
faux dès que l'état de survol reste accroché après un appui, comme sur iPad.
En forçant cet état, on retrouve 1,00:1 et 1,39:1.

**Tranché.** La correction proposée, retenue par délégation (« Pour les 3
prends les recommandations »).

**Ce qui est fait** (`app/globals.css`). Les survols des variantes claires,
et leur neutralisation sur écran tactile, prennent `:not(:disabled)` : de même
spécificité que celui de la variante pleine, et écrits après lui, ils
l'emportent. Un bouton clair désactivé ne change plus d'aspect au survol, comme
la variante pleine.

**Mesures après correction** : au survol sur poste, 9,56:1 sur un lien et
6,86:1 sur un bouton ; sur tactile, l'état accroché garde l'aspect de repos,
10,83:1 et 7,78:1.

**Vérifié le 23/09/2026.** `npm run verifier` (318 tests), `npm run build`,
deux passes de bout en bout de 89 étapes, sans erreur de page ni erreur
serveur. Étape nouvelle, dans la banque : au survol, le lien et le bouton
secondaires gardent un texte à 4,5:1 au moins. Mesures hors parcours, survol
forcé par le protocole de Chrome, sur poste et en contexte tactile : liens et
boutons secondaires de la banque, lien discret de la liste des rapports.

## Ordre des niveaux et renommage à la main (23/09/2026, tâche 66, recommandations retenues)

**Demande.** « Revoir pour l'apparence des prérequis replace N2Restreint par
N2R (dépôt) — pouvoir organiser l'ordre des niveaux. » La capture montrait la
liste « Prérequis » du Référentiel, N2RESTREINT après N3.

**Constaté.**
- Un code de niveau est son identifiant. Modules, réglages, documents,
  prérequis, codes d'accès, ordres de profil et d'apprenant, plafonds du
  barème le citent tel quel. Le site ne sait pas le renommer, et la base en
  ligne n'est pas joignable d'ici.
- Les cinq niveaux de la fiche passaient toujours en tête, les niveaux
  ajoutés après, rangés entre eux : rien ne plaçait N2RESTREINT entre N2 et
  N3. Le champ « Rang » d'un niveau de la fiche était sans effet.
- L'encart « … citent un niveau inconnu » ne voyait ni les codes d'accès ni
  les plafonds du barème. Or un niveau cible sans plafond tombe sur
  « avancé » : renommé à la main, N2R aurait tiré des questions de tout
  niveau sans que rien ne le signale.
- L'ordre des niveaux ne joue aucun rôle dans le tirage : le plafond se lit
  au barème, code par code.

**Tranché** par délégation (« Pour les 3 prends les recommandations ») :
- renommage **à la main**, choix a de la question posée le 23/09 ; écarté,
  une fonction « Renommer le code » (b) ;
- ordre **par le rang, fiche comprise**. La question n'avait pas été posée :
  c'est la recommandation que je retiens ici. Écartés, des flèches ou un
  glisser-déposer, qui déplacent un niveau à la fois pour le même résultat.

**Ce qui est fait.**
- **Ordre** (`content/ordre-niveaux.ts`, pur, appliqué par `getReferentiel`).
  - Chaque métier range ses niveaux par rang croissant ; les métiers se
    suivent dans l'ordre de `metiers` (préparateur, pharmacien, aide, agent
    d'entretien), leurs rangs ne se mêlent pas.
  - Les niveaux de la fiche valent 10, 20, 30, 40 et 50 ; un rang déposé
    positif l'emporte, pour eux aussi.
  - Au rang 0, un niveau ajouté vient après ceux qui ont un rang : c'est la
    place qu'avaient tous les niveaux ajoutés, l'ordre existant ne bouge pas.
  - Tous les écrans qui lisent le référentiel suivent : prérequis, Repères,
    filtres, réglage des modules, codes d'accès, barème, ordonnancement,
    arborescence de la banque.
- **Référentiel.** Chaque niveau affiche son rang (« rang 40 », « sans
  rang ») ; le formulaire est prérempli du rang effectif, si bien que
  corriger un niveau de la fiche ne le déplace plus ; un paragraphe donne la
  clé de lecture (N1a 10 … N3 50, « 45 place un niveau entre N2 et N3 »).
- **Encart « niveau inconnu ».** Il couvre aussi les codes d'accès actifs et
  les plafonds du barème, et dit comment reprendre chaque ligne. Les ordres
  de profil et d'apprenant n'y figurent pas : l'écran d'ordonnancement les
  marque déjà « profil retiré du référentiel » et ne permet pas de les
  supprimer ; une ligne qu'on ne peut pas reprendre n'y serait qu'une alarme
  permanente.

**Renommer N2RESTREINT en N2R** — sur le site en ligne, avec un code
d'administration :
1. Référentiel, niveau N2RESTREINT, « Modifier » : noter le libellé, la
   filière, la condition d'obtention et les prérequis.
2. « Ajouter un niveau » : code N2R, mêmes champs, rang 45 pour le placer
   entre N2 et N3.
3. Revenir à N2RESTREINT : « Modifier », puis « Supprimer le dépôt ».
4. L'encart « … citent un niveau inconnu », en haut du Référentiel, liste
   tout ce qui citait N2RESTREINT. Reprendre chaque ligne :
   - module déposé, réglage de module, document, prérequis d'un niveau :
     cocher N2R à la place ;
   - barème : régler le plafond de N2R, puis « Enregistrer le barème » ;
     l'ancien code en sort ;
   - code d'accès : un code ne change pas de niveau. En créer un au niveau
     N2R, le remettre à la personne, révoquer l'ancien.
5. Ordonnancement : un ordre fixé pour N2RESTREINT y figure « profil retiré
   du référentiel » ; le refaire sous N2R.
6. L'encart disparaît quand plus rien ne cite N2RESTREINT. Les rapports déjà
   émis gardent N2RESTREINT : ils sont scellés.

**Fait le 26/09/2026**, par l'utilisateur, en base (réponse « N2R corrigé en
base »). Depuis la question 81, le Référentiel est devenu Squelette ›
Niveaux, et le plafond d'un niveau cible se règle dans Squelette › Niveaux
des questions. Restent à constater à l'écran : l'encart « niveau inconnu »
vide sur la page Niveaux, et le plafond de N2R, sans quoi N2R tire des
questions de tous niveaux.

**Limites.**
- Le renommage reste un geste manuel en plusieurs endroits ; le journal
  montrera un ajout puis une suppression, pas un renommage.
- Un code d'accès se remplace : la personne qui l'utilisait reçoit un
  nouveau code.
- Les ordres fixés sous l'ancien code restent en base, inertes.
- L'ordre des filières ne change pas : la fiche d'abord, les dépôts par rang.

**Vérifié le 23/09/2026.** `npm run verifier` (326 tests, 8 de plus :
`test/ordre-niveaux.test.ts`), `npm run build`, deux passes de bout en bout
de 90 étapes, sans erreur de page ni erreur serveur.
- **Tests purs** : rangs de la fiche, rang déposé ou nul, ordre existant
  inchangé sans rang, 45 entre N2 et N3, niveau de la fiche déplacé, métiers
  qui ne se mêlent pas, ordre d'arrivée à rang égal.
- **Étape 12k, prolongée** : N2 lu au rang 40, S1 sans rang ; S1 au rang 45
  s'affiche entre N2 et N3 dans les prérequis et dans les Repères. Un niveau
  témoin T9, cité par un code d'accès et par un plafond du barème, puis
  supprimé : l'encart signale les deux ; barème rétabli et code révoqué, il
  s'éteint. S1 revient ensuite sans rang.
- **Contrôle à l'écran** (1 280 px) : rangs affichés, rang prérempli à 40
  pour N2, paragraphe de lecture des rangs.

## Liens vers les modules (23/09/2026, tâche 69, recommandation retenue)

**Demande.** « Ajoute des liens entre les sections, pouvoir cliquer sur un
module pour l'ouvrir. »

**Constaté** (inventaire des écrans, 23/09/2026). Une douzaine d'endroits
ouvraient déjà un module : cartes et badges de l'accueil, « Reprendre »,
module suivant, « voir le module » de la banque, « Voir » d'un module déposé.
Environ vingt-quatre le nommaient sans lien : signalements, documents,
situations, fiches à vérifier, rapports, personnel, programmes, réglage des
modules, pilotage, Repères, résultats et progression de l'apprenant.

**Tranché** par délégation (« Pour les 3 prends les recommandations ») :
partout où un écran nomme un module, son nom l'ouvre, avec les exceptions
ci-dessous. La question du périmètre n'avait pas été posée : c'est la
recommandation que je retiens ici.

**Ce qui est fait.** Un composant, `components/LienModule.tsx` : le nom,
cliquable quand le module s'ouvre ; l'écran appelant décide s'il s'ouvre.
- **Tutorat et administration** — le module s'ouvre s'il existe encore,
  quel que soit son statut :
  - Signalements, Documents, Situations, fiches « à vérifier » de la banque ;
  - liste des rapports et titre d'un rapport (le titre scellé, le module
    actuel) ;
  - Personnel et progression d'un agent ;
  - modules d'un programme, avec le programme s'il est validé, pour que
    « Module suivant » suive son ordre ;
  - réglage des modules du code ;
  - Pilotage : rapports en attente — la requête lit désormais l'identifiant
    du module —, ancienneté des quiz, module du périmètre filtré.
- **Apprenant** — le module s'ouvre s'il lui est lisible, du code ou déposé
  et publié :
  - résultats de la session, à l'accueil, avec le programme ou le profil,
    comme les cartes ;
  - « Ma progression » ;
  - Repères, programme complet : un critère rédigé ouvre son module ;
  - barre de badges : un badge s'ouvre dès que son module est rédigé, comme
    sa carte ; il lui fallait jusqu'ici des questions.

**Laissés sans lien, et pourquoi.**
- Listes de choix, cases à cocher, titres repliables de l'arborescence,
  textes à copier (mention de preuve, prompt de dépôt) : un clic y fait déjà
  autre chose.
- La barre d'une évaluation en cours : le lien ferait abandonner la
  passation.
- La liste à ranger de l'ordonnancement et l'aperçu d'un dépôt : un clic
  perdrait ce qui n'est pas enregistré.
- Le rapport scellé et le journal : document archivé, trace d'audit.
- La couverture de la banque et la confirmation d'un dépôt : leurs lignes
  mènent déjà à la banque filtrée sur le module.
- Le bilan par critère du pilotage : il ne connaît que le code du critère,
  pas le module (défaut ci-dessous).
- Un module inconnu, retiré ou non publié pour l'apprenant, un critère « À
  rédiger » : le lien mènerait à une page vide ou introuvable.

**Constaté, hors périmètre, non corrigé.** Pilotage, « Par critère » : le
lien d'un critère porte son code (`/admin/pilotage?module=B1-01`), mais le
filtre n'accepte qu'un identifiant de module et l'écarte sans rien dire ; la
page se recharge sans filtre. Deux corrections possibles : résoudre le
critère en son module, ou ajouter un filtre par critère.

**Vérifié le 23/09/2026.** `npm run verifier` (326 tests), `npm run build`,
deux passes de bout en bout de 91 étapes, sans erreur de page ni erreur
serveur.
- **Étape 10f, prolongée** : la liste des rapports et le titre du rapport
  clos ouvrent le module évalué ; l'ancienneté des quiz du pilotage aussi.
  Vérifié là parce que le seul rapport du parcours est supprimé ensuite.
- **Étape 14d quinquies, nouvelle** : les signalements ouvrent le module de
  la question ; dans les Repères, un critère rédigé ouvre son module, et un
  clic y mène ; aucun critère « À rédiger » ne porte de lien.
- **Premier essai en échec, corrigé** : l'étape cliquait un critère resté
  dans un grand module replié des Repères ; elle le déplie d'abord. Défaut du
  test, pas du site.
- **Contrôle à l'écran**, sur la base laissée par la chaîne : liens présents
  dans les signalements, les documents, les fiches à vérifier, le réglage des
  modules et les Repères (51 critères « À rédiger », aucun lien).

## Trois écarts laissés en l'état (24/09/2026, question 67, choix c)

Relevés le 23/09/2026 et consignés plus haut : le lien « Par critère » du
pilotage, qui porte un code de critère que le filtre écarte ; les lignes du
tiroir d'accès rapide à 32 px au doigt sur iPad en paysage ; la
spécification du mouvement réduit, qui annonce une transition que le site
supprime. Réponse « C » : aucun n'est corrigé pour l'instant. Rien n'a été
modifié ; ils restent décrits dans les sections « Liens vers les modules »
et « Accès rapide en tiroir, à toutes les tailles ».

## « Plusieurs » quelle que soit la casse (24/09/2026, question 68, choix a)

**Constaté** (23/09/2026). Trois endroits lisaient le mot « plusieurs » dans
l'énoncé d'un QCM :
- le contrôle du dépôt, sans tenir compte de la casse (`lib/import-format.ts`) ;
- l'affichage de l'évaluation (`estUneSeule`, `components/Evaluation.tsx`) et
  le libellé du format (`libelleFormat`, `content/types.ts`), en minuscules
  seulement.

Un QCM à plusieurs réponses vraies dont l'énoncé commence par « Plusieurs
réponses… » passait donc le dépôt sans alerte, puis s'affichait en boutons
radio : une seule réponse cochable, une question impossible à réussir, en
évaluation d'habilitation comme en entraînement.

**Tranché.** Question 68, **a** (réponse « À ») : une seule règle, insensible
à la casse. Écartés : un choix explicite « une réponse / plusieurs
réponses » sur chaque QCM (b) ; laisser tel quel (c).

**Ce qui est fait.** `annoncePlusieurs` (`content/types.ts`) reconnaît
« plusieurs » quelle que soit la casse ; l'affichage, le libellé du format et
le contrôle du dépôt l'appellent tous trois. Deux tests : la règle et le
libellé (`test/jugement.test.ts`), le dépôt sans alerte
(`test/import-format.test.ts`).

**Limites.**
- La règle reste lexicale. Un QCM à plusieurs réponses dont l'énoncé ne
  contient pas « plusieurs » (« Cochez les réponses exactes ») s'affiche
  toujours en boutons radio. Le dépôt le signale ; l'éditeur de question ne
  fait que rappeler la consigne.
- À l'inverse, un QCM à une seule réponse dont l'énoncé contient
  « plusieurs » pour une autre raison s'affiche en cases à cocher : la
  question reste réussissable, il suffit de cocher sa seule bonne réponse.
- `[à vérifier]` en ligne, faute d'accès à la base : si un QCM « Plusieurs… »
  à plusieurs réponses vraies a été tiré avant cette correction, l'apprenant
  n'a pu en cocher qu'une, et les rapports déjà émis le gardent — ils sont
  scellés. Le site étant en phase d'essai, ces rapports portent la mention
  correspondante.

**Vérifié le 24/09/2026.** `npm run verifier` (328 tests, 2 de plus),
`npm run build`, deux passes de bout en bout de 91 étapes, sans erreur de
page ni erreur serveur. La règle elle-même n'est couverte que par les deux
tests purs : aucune étape de bout en bout ne tire de QCM « Plusieurs… » ;
les deux passes vérifient l'absence de régression.

## Lot 1 de l'audit : correction à l'écran, question dégagée, identifiant rappelé (24/09/2026, question 69, choix a)

**Tranché (question 69, choix a, réponse « À »).** Le lot 1 de l'audit
(`docs/AUDIT-ERGONOMIE.md`) passe en premier. Ce qui ne demandait aucune
décision est fait. Deux points appellent chacun une question, posée à part :
- « Quitter » détache-t-il aussi l'agent (Z1) ?
- que deviennent les réponses des questions réservées après l'évaluation
  (F1) ?

**Ce qui est fait.**
- **Correction amenée à l'écran (E1).** En entraînement, après « Vérifier »,
  la page défile au plus court pour que la correction tienne entre l'en-tête
  et la barre de passation. Si elle est plus haute que l'écran, c'est son
  haut qui s'affiche. Puis la correction reçoit le focus : `role="group"`,
  nommée par son en-tête (« Question 1 Réponse erronée 0 pt »), elle est lue
  par un lecteur d'écran. Le défilement est un saut immédiat, réajusté pendant
  400 ms si le navigateur recale la page, sauf geste de l'apprenant.
- **Correction lue sur les propositions (E1).**
  - QCM, et QIM en cases : « ✓ attendue » sur chaque bonne réponse, cochée ou
    non, et « ✗ non attendue » sur un choix erroné — depuis le 05/10/2026,
    une pastille « correct » ou « incorrect » sur chaque proposition.
  - QIM : « Vous : Vrai · Attendu : Faux » sur chaque ligne.
  - Schéma : légendes révélées sur la question même.
  - Le verdict est écrit ; la couleur ne fait que le doubler.
  - Sous la question, la correction ne répète plus l'énoncé ni l'image, ni
    « Votre réponse / Attendu » quand les propositions le disent déjà. La
    fin d'entraînement et le résultat d'évaluation, où la question n'est pas
    affichée, restent complets.
  - Le rapprochement se fait par le texte des propositions : le navigateur ne
    reçoit jamais les identifiants des bonnes réponses. Si deux propositions
    ont le même texte, il n'y a pas de marquage et la correction écrite reste
    (`content/marques.ts`, trois tests).
- **Question dégagée de l'en-tête (E2).** Au démarrage et à chaque question
  suivante, la question, ou sa mise en situation, vient se placer sous
  l'en-tête, une fois la page affichée. La cause avait deux faces :
  - le défilement vers le haut, lancé dans le clic avant l'affichage de la
    question suivante, était interrompu par la mise à jour de la page ;
  - au démarrage, la page raccourcie restait calée en bas, numéro et format
    de la question sous l'en-tête fixe.

  En évaluation, la page s'ouvre désormais sur la question 1. Elle s'ouvrait
  à la hauteur du bouton « Commencer », parfois au milieu du questionnaire.
- **Identifiant rappelé (Z1, affichage seulement).**
  - Écran de réglage : « Rattaché à l'identifiant AG-012… », avec « Ce n'est
    pas moi : me détacher ».
  - Barre de passation : « AG-012 · Question 3 / 10… ».
  - Récapitulatif : « Résultat enregistré sous l'identifiant AG-012. Ce
    n'est pas le vôtre ? Ne validez pas… ».
- **Pincement rendu aux schémas (Z2).** `touch-action: none` ne vaut plus que
  pour l'éditeur, qui en a besoin pour placer les repères. Côté apprenant, le
  pincement agrandit la figure, caches compris.

**Écarts à l'audit, et pourquoi.**
- **Z2 : pas de bouton « Agrandir » ouvrant l'image seule.** L'image porte
  les mots d'origine sous les caches (`components/SchemaQuestion.tsx`) :
  ouverte seule, elle donnerait les réponses. L'audit est corrigé.
- **Z1 : l'identifiant était déjà affiché, mais peu.** L'audit le disait
  affiché nulle part pendant l'évaluation. C'est inexact : le volet le porte
  déjà, en petit, en regard de « Ma progression », au-dessus de 62 rem. Il
  n'apparaît pas sur iPad en portrait, où le volet est un tiroir. Rien n'est
  ajouté à l'en-tête, qui tient sur une ligne depuis l'audit d'affichage du
  22/09 : le rappel est placé là où le résultat s'enregistre. L'audit est
  corrigé.
- **E1 : le focus plutôt que `role="status"`.** Porté sur la correction, le
  focus la fait lire ; un `role="status"` en plus la ferait annoncer deux
  fois.

**Limites.**
- Mesures faites sous Chromium, iPad émulé ; ni Safari ni gants
  `[à vérifier sur l'appareil]`.
- **Le réajustement de 400 ms est une parade, sans cause établie.** Sur un
  schéma « à découvrir », la figure raccourcit en se révélant, et la page
  était recalée au rendu suivant, après le calcul. La correction retombait
  alors sous la barre deux fois sur trois avant la parade, jamais en cinq
  essais après. L'ancrage du défilement a été testé et écarté : le coupé, le
  recalage persistait.
- **Évaluation : un cas non corrigé.** Le démarrage sur la question 1 a
  échoué en mesure quand un défilement doux lancé juste avant le clic était
  encore en cours. C'était un artefact du script de mesure : un défilement de
  test instantané donne la question 1 sous l'en-tête cinq fois sur cinq. Le
  même cas reste possible si l'apprenant clique pendant un défilement à la
  molette `[non corrigé]`.
- **Séquences et textes à trous** : pas de marquage sur place ; la correction
  écrite reste.

**Mesures après correction (base d'essai).** En entraînement, 20 questions sur
deux passes (QCM, QIM, schéma « à écrire »), sur PC 1366 × 768 et iPad
portrait en mode zone, plus cinq essais d'un schéma « à découvrir » sur iPad :
- la correction est entièrement visible à chaque fois (avant : 0 % pour les
  QIM et les schémas) ;
- le focus est porté sur la correction à chaque fois ;
- la question arrive sous l'en-tête à chaque fois (avant, sur PC : cadre à
  9 px du haut, sous un en-tête de 81 px).

**Vérifié le 24/09/2026.** `npm run verifier` : 331 tests, dont 3 nouveaux.
`npm run build`. Deux passes de bout en bout de 92 étapes, sans erreur de
page ni erreur serveur. Assertions ajoutées :
- correction à l'écran, au-dessus de la barre, avec le focus ;
- verdict porté sur les propositions ;
- énoncé non répété ;
- identifiant rappelé au réglage, dans la barre et au récapitulatif.

## « Quitter » détache aussi l'agent (24/09/2026, question 70, choix a)

**Constaté (audit, Z1).** Le code d'accès est commun à un profil de poste ;
chaque agent se rattache ensuite avec son identifiant et son code personnel.
« Quitter » fermait la session du code, mais pas le rattachement. Sur le même
poste, l'activité de la personne suivante entretenait ce rattachement, jusqu'à
quatre heures sans activité et douze heures au plus. La décision du 23/09 sur
la déconnexion après quatre heures l'avait noté comme un « comportement
antérieur, inchangé », sans le trancher.

**Tranché (question 70, choix a, réponse « À »).** « Quitter » détache aussi
l'agent.

**Écartés.**
- **b** : ajouter en plus un « Se détacher » permanent dans l'en-tête. Il
  couvrait l'agent qui part sans fermer la session du profil. Mais l'en-tête
  risquait de passer sur deux lignes sur iPad en portrait, et deux boutons de
  sortie voisins se confondent au gant.
- **c** : laisser tel quel, en comptant sur les rappels de la question 69. Un
  rappel ne protège que celui qui le lit.

**Ce qui est fait.**
- `actionDeconnexion` (`app/actions.ts`) lève le rattachement après la
  session, mode test compris. Un rattachement laissé sur le poste par un
  apprenant tombe donc aussi quand le testeur quitte.
- Le texte d'aide de « Ma progression » dit : « “Quitter” le fait aussi ».
- La fiche RGPD, rubrique des mesures de sécurité, mentionne que le cookie est
  levé à la sortie.

**Limites.**
- **L'agent qui part sans « Quitter »** reste rattaché, s'il laisse la session
  du profil ouverte pour le suivant. C'est l'écart que couvrait b, écarté. Les
  rappels de la question 69 (réglage, barre, récapitulatif) restent la parade.
- **L'agent qui revient après « Quitter »** ressaisit le code du profil, puis
  son identifiant et son code personnel.

**Vérifié le 24/09/2026.**
- `npm run verifier` : 331 tests.
- `npm run build`.
- Deux passes de bout en bout de 93 étapes, sans erreur de page ni erreur
  serveur. L'étape ajoutée vérifie que « Quitter » lève le rattachement, le
  volet compris, et que l'agent se rattache au retour avec son code personnel.

## Aide des champs d'une filière (24/09/2026, demande directe)

**Constaté.** Le formulaire « Ajouter une filière » présentait trois champs
sans explication : « Blocs », « Rang » et « Métier ». « Modifier » écrivait
déjà « Blocs de compétence ». Ce que fait chacun, lu dans le code :
- **Blocs** : enregistrés et fusionnés dans le référentiel servi, mais lus par
  aucun écran ni aucun calcul. Le programme d'une filière vient des modules
  qui la cochent dans leur réglage (question 36, choix a).
  `blocsDeLaFiliere` et `criteresDeLaFiliere` (`content/habilitation.ts`) ne
  sont appelées nulle part.
- **Rang** : ordonne les filières ajoutées (rang, puis libellé) après celles
  de la fiche, qui gardent leur ordre. Sans effet sur une filière de la fiche.
- **Métier** : range la filière sous ce métier au référentiel. Ses niveaux en
  prennent le métier, donc le préfixe de code et la place parmi les niveaux
  (questions 46 et 53). Le changement est refusé tant que la filière porte des
  niveaux déposés. Une filière de la fiche reste au préparateur.

**Ce qui est fait.**
- Sous la rangée de champs des deux formulaires, trois lignes d'aide
  (`AideFiliere`, `app/admin/referentiel/page.tsx`), reliées à leur champ par
  `aria-describedby`. Pour une filière de la fiche, elles disent le rang sans
  effet et le métier fixe.
- « Blocs » devient « Blocs de compétence » dans le formulaire d'ajout, comme
  dans « Modifier ».
- Le parcours de bout en bout vérifie que chaque champ du formulaire d'ajout
  désigne la ligne qui porte son nom, et que le rang d'une filière de la fiche
  est dit sans effet.

**Limites.**
- L'aide décrit le code sans le changer : « Blocs » reste une note, et
  « Rang » reste proposé sur une filière de la fiche, où il ne fait rien.
  Rendre les blocs agissants, les retirer ou masquer ce rang est une décision,
  à poser après la question 71.
- La plage « 1 à 7 » est lue dans la fiche. La saisie accepte toujours de 1 à
  99, sans contrôle contre la fiche.

**Vérifié le 24/09/2026.**
- `npm run verifier` : 331 tests.
- `npm run build`.
- Deux passes de bout en bout de 93 étapes, sans erreur de page ni erreur
  serveur.
- Captures PC 1366 et iPad portrait : aucun débordement horizontal, aucun
  identifiant en double, les 22 `aria-describedby` de la page trouvent leur
  cible.

## Réservées déjà vues : tirées en dernier (24/09/2026, question 71, choix b)

**Constaté (audit, F1).** L'apprenant voit la réponse attendue et la
justification des questions réservées après l'évaluation : à l'écran de
résultat et sur le rapport qu'il télécharge. Tirées en priorité, ces
questions revenaient à la tentative suivante, réponses connues.

**Tranché (question 71, choix b, réponse « b pour que l'apprenant puisse voir
la correction »).** La correction reste montrée. Au tirage suivant d'un agent
rattaché, les réservées qu'il a déjà vues corrigées passent en dernier.

**Écartés.**
- **a** : masquer à l'apprenant la réponse attendue et la justification des
  réservées. Il n'aurait plus vu sa correction.
- **c** : a et b.

**Ce qui est fait.**
- **Déjà vue** : une réservée qui figure dans une évaluation conservée de
  l'agent, tous modules confondus (`reserveesDejaVues`, `lib/progression.ts`).
  Une évaluation n'est conservée que corrigée sous rattachement : c'est là que
  la correction a été montrée à l'agent.
- **Tirage** (`content/tirage.ts`) : les questions libres se prennent dans cet
  ordre — réservées non vues, questions ordinaires, réservées déjà vues. La
  composition par niveau prime : une déjà vue comble la part de son niveau
  avant qu'une question d'un autre niveau ne la prenne. Éliminatoires et
  obligatoires restent posées à chaque évaluation, vues ou non.
- **Contrôle du serveur** : le nombre de réservées exigé se compte sur celles
  que l'agent n'a pas vues, et toute réservée posée y répond. Ainsi, un
  tirage fait avant qu'une autre évaluation n'allonge la liste, ou commencé
  sans rattachement puis corrigé rattaché, n'est pas refusé.
- **Annonce** avant l'épreuve, pour l'agent concerné : « En Habilitation,
  celle que vous avez déjà vue corrigée ne revient que si la banque n'offre
  pas assez d'autres questions » (au pluriel s'il y en a plusieurs).
- **Résultat scellé et rapport** : le nombre de réservées déjà vues
  (`reservees.dejaVues`, absent à zéro). La ligne de contexte du rapport
  porte « … sur N, dont K déjà vues par l'agent », même quand aucune réservée
  n'a été posée.
- **Textes alignés** : aide de l'éditeur de question, `README.md`, finalité 4
  du registre (`docs/RGPD.md`).

**Limites.**
- **Complet** pose toute la banque admise : les réservées déjà vues y
  reviennent.
- **Sans rattachement**, le site ne sait rien de l'apprenant : les réservées
  gardent leur priorité et peuvent revenir.
- **Rattachement perdu pendant l'épreuve** (douze heures atteintes) : à la
  correction, le serveur ne connaît plus les réservées vues. Un tirage qui en
  avait écarté peut alors être refusé (« Tirage non conforme… Recommencez
  l'évaluation »). Cas rare ; l'évaluation n'aurait pas non plus été
  conservée.
- **Le serveur vérifie combien de réservées sont posées, pas lesquelles.** Un
  navigateur modifié pourrait poser une réservée déjà vue à la place d'une
  non vue ; le contrôle d'avant ne les distinguait pas davantage. Exiger les
  non vues une à une aurait refusé les tirages honnêtes des deux cas
  ci-dessus (liste allongée entre-temps, rattachement en cours d'épreuve).
- **Une question ordinaire se voit en entraînement**, correction comprise :
  une réservée déjà vue n'est pas plus connue qu'elle. L'ordre suit la lettre
  du choix b ; seules les réservées non vues gardent leur intérêt.

**Vérifié le 24/09/2026.**
- `npm run verifier` : 338 tests, 7 de plus (six sur le tirage, un sur le
  rapport).
- `npm run build`.
- Deux passes de bout en bout de 94 étapes, sans erreur de page ni erreur
  serveur. Étape ajoutée (14a ter) : un agent neuf, AG-003, dont une
  évaluation conservée contient la réservée. L'annonce s'affiche et le
  résultat scellé compte la déjà vue. La banque de ce module n'offrant pas
  d'autre question, l'Habilitation la repose et la correction passe.
- Mesure hors parcours, tirage Habilitation réduit à 5 questions sur les 10
  du module : sans rattachement, la réservée sort 20 fois sur 20 ; rattaché à
  AG-003, 0 fois sur 20. La correction d'un tel tirage est acceptée, avec
  0 réservée posée sur 1, dont 1 déjà vue.

## Champs d'une filière laissés tels quels (24/09/2026, question 72, choix c)

« Blocs de compétence », que rien ne lit, et « Rang » sur une filière de la
fiche, sans effet, restent dans les formulaires du Référentiel. Réponse
« C » : l'aide ajoutée le même jour (« Aide des champs d'une filière », plus
haut) dit ce qu'ils font et ne font pas. Écartés : les retirer (a,
recommandé) ; rendre les blocs agissants (b), qui aurait fait décider le
programme à deux endroits. Rien n'a été modifié.

## Justification et extrait du document à la vérification des questions (24/09/2026, demande directe)

**Demande.** « Dans la vérification des questions je ne vois que vrai faux
mais pas l'extrait de la réponse du document d'origine ; corriger le prompt
et/ou le format des questions pour permettre d'avoir la justification de la
réponse. » La capture montrait la liste « à vérifier » sur iPhone.

**Constaté.**
- La liste de vérification ne montrait que l'énoncé et les propositions,
  marquées « (vrai) » ou « (faux) ». La justification et la source étaient
  chargées, mais pour les lire il fallait ouvrir « Modifier » (audit, D1).
- Base en ligne, lecture seule, comptes sans contenu : les 8 questions du
  module B2-01, toutes à vérifier et issues d'un même dépôt, ont une
  justification. Aucune ne porte d'extrait du document ; une seule a une
  source.
- Le prompt de mise en forme (« Faire mettre en forme ») ne demandait
  qu'une ligne « Justification ». Le prompt de génération (« Générer 10
  questions ») demandait déjà un « Extrait A » à « Extrait E » par
  proposition.
- Un extrait coupé sur deux lignes perdait sa fin à l'analyse.

**Ce qui est fait.**
- **Vérification** (liste et arborescence, `question-banque.tsx`) : sous les
  propositions, la justification puis la source. Elles sont visibles tant
  que la question est à vérifier, repliées ensuite (« Justification et
  source »). Sans justification : « aucune — à écrire dans l'éditeur,
  d'après le document ».
- **Format** : une ligne « Extrait : « … » » est lue pour tout format — QCM,
  QIM, séquence, texte à trous, schéma. Elle est versée dans la justification
  sous la forme « Extrait du document : « … ». », affichée au relecteur puis
  à l'apprenant après la correction. Les « Extrait A » par proposition sont
  inchangés. Une ligne sans libellé sous un extrait en est la suite.
- **Prompt de mise en forme** (`content/prompt-depot.ts`) : il fait recopier
  mot pour mot, sous chaque question, la phrase du document de référence qui
  donne la réponse ; pour un QCM ou une QIM, il peut le faire proposition par
  proposition. Le document de référence est le texte source lui-même, ou le
  document joint à la conversation (nouvelle rubrique « DOCUMENT DE
  RÉFÉRENCE »). La règle 1 interdit aussi d'inventer un extrait. Aucune
  phrase ne donne la réponse, ou pas de document : pas de ligne Extrait,
  jamais de phrase reformulée. L'exemple de format porte la ligne.
- Le prompt de génération est inchangé : il demandait déjà les extraits.

**Limites.**
- Les questions déjà déposées gardent leur justification sans extrait :
  l'extrait s'ajoute dans l'éditeur (« Modifier »), ou par un nouveau dépôt
  avec le prompt corrigé.
- Les extraits par proposition s'affichent en un paragraphe (« A : « … » ;
  B : « … » »), sous les propositions, et non en face de chacune.
- Le site ne vérifie pas qu'un extrait figure bien dans le document : c'est
  le rôle du relecteur, qui valide à quatre yeux.
- Les étapes d'une séquence et les vignettes d'un texte à trous portent
  toujours « (vrai) » dans la liste (audit, § 4, défaut 1) : laissé à la
  question 73.

**Vérifié le 24/09/2026.**
- `npm run verifier` : 340 tests, dont deux nouveaux sur l'analyse (extrait
  pour tout format, extrait coupé) ; les tests du prompt vérifient l'exemple
  et la règle.
- `npm run build`.
- Deux passes de bout en bout de 94 étapes, sans erreur de page ni erreur
  serveur. La séquence déposée porte un extrait ; le tuteur lit, avant de
  valider, « Justification : ordre de la procédure. Extrait du document :
  « L'habillage commence par l'hygiène des mains ». »
- Capture iPhone (390 px) d'un QCM déposé avec trois extraits et une
  source : tout est lisible, sans débordement horizontal.

## Après le lot 1 : rien d'engagé (24/09/2026, question 73, réponse « ne rien faire »)

Ni le lot 3 de l'audit (le temps des formateurs, D1 à D4), ni les trois
défauts relevés en passant (§ 4 de l'audit) : rien n'est engagé. Le test
avec des agents (lot 2) reste à organiser. Les étapes des séquences et les
vignettes des textes à trous gardent donc « (vrai) » dans la liste de la
banque.

## Tester en apprenant à un niveau choisi (24/09/2026, demande directe)

**Demande.** « Comment réaliser un test avec un agent test depuis le compte
admin ? Possibilité accès rapide permettant de réaliser un format
d'évaluation test pour un niveau. Sans inscrire en base. »

**Existant.** Le mode test (23/09/2026, choix a) : Administration › Accès ›
« Tester le parcours apprenant » › « Démarrer un test ». Le site se parcourt
en apprenant, sous « Utilisateur test », jusqu'au rapport émis (numéro
ESSAI, filigrane), sans rien écrire en base — le parcours de bout en bout
compare la base table par table avant et après. Le niveau cible se
choisissait sur l'écran d'évaluation.

**Ce qui est fait.**
- **Profil au départ** : sous « Démarrer un test », une filière et un niveau,
  facultatifs. La session d'essai les porte comme un code de poste :
  l'accueil ouvre ce programme, et chaque évaluation part de ce niveau
  cible, modifiable à l'écran. Sans choix, rien ne change. Le socle n'est
  pas proposé comme filière, comme sur l'accueil.
- **Accès rapide** : « Tester en apprenant », dans le menu Administration ›
  Questions, donc aussi dans « Aller à » de l'accès rapide ; il ouvre la
  section du test.
- Les deux champs ont leur propre nom (`essaiFiliere`, `essaiNiveau`) : la
  page porte aussi le formulaire des codes d'accès.

**Limites.**
- Deux gestes, pas un : le lien mène au formulaire, le bouton démarre le
  test. Changer de session demande un envoi de formulaire, pas un lien.
- Le profil vaut jusqu'à « Terminer le test ».

**Vérifié le 24/09/2026.** Voir la section suivante (même passe).

## Banque de questions : arborescence repliée par défaut (24/09/2026, demande directe)

**Demande.** « Prévoir par défaut le mode arborescence et replié pour la
banque de questions. » Elle revient sur la question 64 (choix b), où la
liste restait la vue par défaut et où l'arborescence ouvrait les filières.

**Ce qui est fait.**
- La banque s'ouvre en **arborescence, toute repliée**, filières comprises.
  Sous un filtre, l'arbre s'ouvre jusqu'aux modules, comme avant, les
  questions restant repliées. « Tout déplier » et « Tout replier » sont
  inchangés.
- La **liste** se demande par la bascule (`vue=liste`). Trois entrées faites
  pour valider l'ouvrent, parce qu'elle montre chaque question, sa
  justification et son bouton « Valider » sans rien déplier :
  - la tuile « à vérifier » de la page Accès ;
  - « Questions et fiches à vérifier », dans l'accès rapide ;
  - « Vérifier ces questions », après un dépôt.
- Dans la liste, un geste y ramène : « Valider », « Retirer », mais aussi
  « Modifier » et « Supprimer », qui portent désormais l'adresse de retour.
  Les liens de la couverture, affichée au-dessus de la liste, la gardent.
- « Nouvelle question », en tête de la banque, ramène à la vue d'où l'on
  part. Une création ou une suppression sans adresse de retour ramène à la
  liste du module, où la question se lit sans rien déplier.

**Limites.**
- « Banque de questions », dans le menu, ouvre l'arborescence même quand sa
  pastille compte des questions à vérifier ; l'entrée de l'accès rapide qui
  porte le même compte ouvre la liste.
- Une adresse enregistrée sans `vue` ouvre désormais l'arborescence.

**Vérifié le 24/09/2026** (avec la section précédente).
- `npm run verifier` : 341 tests. Le repli par défaut et la session d'essai
  à profil ont leurs tests.
- `npm run build`.
- Deux passes de bout en bout de 94 étapes, sans erreur de page ni erreur
  serveur :
  - l'étape de l'arborescence vérifie la vue par défaut, tout replié, et
    le lien vers la liste ;
  - les étapes qui travaillent sur la liste la demandent (`vue=liste`) ;
  - l'étape du mode test choisit « Parcours Chimiothérapie » et N2 : le
    programme s'ouvre dessus, l'évaluation part de N2, et la base reste
    identique avant et après.
  Deux premiers passages en échec, corrigés avant les deux passes vertes :
  un sélecteur du parcours attendait l'adresse exacte de « Modifier », qui
  porte désormais le retour ; et la page Accès portait deux listes
  « niveau », si bien que le parcours remplissait celle du test au lieu de
  celle du code d'accès — d'où les noms propres des champs du test.

## QIM sur téléphone : choix compacts, sur une ligne (24/09/2026, demande directe)

**Demande.** « Revoir pour réduire la dimension des bulles vrai faux ne sait
pas pour éviter les sauts de ligne et permettre de voir la question en
entier. » La capture montrait, sur iPhone, trois grands disques par
proposition.

**Constaté** (mesures à 390, 375 et 360 px, mode normal et mode zone). Sous
40 rem, les trois choix se partageaient la largeur à parts égales.
« Je ne sais pas » passait alors sur quatre lignes, et chaque choix
mesurait environ 100 × 101 px : un disque, les coins étant arrondis à
100 %. Le groupe débordait aussi de son cadre de 44 à 74 px, si bien que le
troisième choix était rogné. Une proposition occupait 211 à 235 px de haut.

**Ce qui est fait** (`app/globals.css`, sous 40 rem seulement).
- Trois pastilles sur une ligne, sans retour à la ligne, chacune à la
  largeur de son mot. Hauteur : la cible tactile, 44 px, et 52 px en mode
  zone.
- Le rond de la case n'est plus dessiné : le choix retenu se remplit de la
  couleur du site. La case, masquée mais présente, garde le clavier et le
  lecteur d'écran ; son focus se voit sur la pastille.
- Au-delà de 40 rem (PC, iPad), rien ne change.

**Mesuré après** : 62 × 44, 68 × 44 et 135 × 44 px à 390 px ; aucun
débordement, 360 px compris. Une proposition passe de 211 à 154 px, et la
question de cinq propositions de 1 512 à 1 251 px.

**Limite.** Sur téléphone, le choix se lit à la couleur de la pastille, et
non plus au rond coché ; le texte du choix reste écrit dans la pastille.

**Vérifié le 24/09/2026.**
- `npm run verifier` : 341 tests.
- `npm run build`.
- Deux passes de bout en bout de 94 étapes, sans erreur de page ni erreur
  serveur. Une vérification est ajoutée à l'étape de l'agent rattaché : à
  360 px, les choix de chaque proposition tiennent sur une ligne (48 px au
  plus) sans déborder.

## Une question dans plusieurs blocs et plusieurs profils (24/09/2026, question 74, choix c)

**Demande.** « Pouvoir positionner une question dans plusieurs blocs de
compétences et plusieurs profils. » Jusqu'ici, une question appartenait à
un seul module (`questions.module_id`) : un seul bloc, celui du critère du
module, et les profils cochés au réglage de ce module.

**Tranché (question 74, choix c, réponse « C »).** Les deux moyens proposés,
cumulés : rattacher une question à plusieurs modules (a) et lui donner des
étiquettes propres de blocs et de profils (b).

**Écartés.**
- **a seul** : aucune étiquette ; un profil ne se restreint qu'en réglant un
  module entier.
- **b seul** : la question n'entre dans l'évaluation d'aucun autre module ;
  « plusieurs blocs » n'y serait qu'un classement.

**Ce qui est fait.**
- **Base** : table `questions_modules` (question, module), effacée avec la
  question ; colonnes `blocs`, `profil_filieres` et `profil_niveaux` sur
  `questions`, vides par défaut. Les questions existantes ne changent pas.
- **Éditeur**, bloc « Autres modules, blocs et profils » :
  - « Aussi posée dans d'autres modules » : cases rangées par bloc, un repli
    par bloc qui dit combien de ses modules sont cochés. Le module d'origine
    y est coché d'office et grisé ;
  - « Blocs de compétence » : les sept blocs de la fiche ;
  - « Filières » et « Niveaux d'habilitation » : ceux du référentiel, le
    socle excepté.
  Seuls les identifiants connus sont enregistrés, et le journal les porte.
- **Module d'origine** : la question s'y modifie, s'y valide et y garde sa
  mise en situation. Posée ailleurs, elle entre dans le tirage du module et
  apporte sa vignette. Une seule validation, un seul signalement : elle est
  la même question partout, sous le même identifiant.
- **Blocs** : ceux de ses modules, origine et rattachements, plus ceux de ses
  étiquettes. Ils classent la banque et restent sans effet sur le tirage.
- **Profils** : les filières et les niveaux cochés limitent le tirage. La
  question n'est posée qu'à une filière cochée et à un niveau cible coché ;
  une liste vide ne limite rien, comme au réglage d'un module
  (`admiseAuProfil`, `content/tirage.ts`).
- **Profil de l'évaluation** : la filière du profil de la page, sinon celle
  du code de session, et le niveau cible choisi à l'écran. Le tirage du
  navigateur et le contrôle du serveur appliquent la même règle.
  - Le serveur refuse un tirage qui pose une question étiquetée pour un autre
    profil (« Tirage non conforme : N questions étiquetées pour d'autres
    profils »).
  - Une éliminatoire ou une obligatoire étiquetée pour un autre profil n'est
    ni posée ni exigée.
- **Annonces**
  - Avant l'épreuve : « … N étiquetées pour d'autres profils (filière ou
    niveau) ».
  - Résultat scellé et rapport, quand des questions ont été écartées :
    « N questions étiquetées pour d'autres profils non tirées (profil :
    filière, niveau) » (`cible.horsProfil`, `cible.filiere`).
- **Banque**
  - Nouveaux filtres « Bloc de compétence », « Filière » et « Niveau
    d'habilitation », gardés après chaque geste. « Niveau » devient « Niveau
    de question », pour ne pas le confondre avec le niveau d'habilitation.
  - La liste montre une question une fois, sous son module d'origine, ou
    sous le module filtré.
  - L'arborescence la montre sous chacun de ses modules, avec « Aussi posée
    ici » hors de son module d'origine. Sous une branche que ses étiquettes
    excluent, elle porte « Hors du profil de cette branche ».
  - Étiquettes « Posée dans N modules » et « Profils limités », et une ligne
    qui nomme le module d'origine, les autres modules, les blocs et les
    profils.
- **Comptes**
  - Par module : la banque du module, questions aussi posées ici comprises.
    Un module du code ou déposé qui n'a que des questions rattachées devient
    évaluable.
  - Branches de l'arborescence et de la couverture : chaque question une
    fois, même posée dans deux modules de la branche (`cumulDistinct`).
  - Totaux de la banque (page Accès, pilotage, file d'attente) : chaque
    question une fois (`totauxQuestions`).
- **Module déposé** : la suppression reste refusée tant que des questions y
  sont posées, rattachées comprises ; le message dit qu'une question
  seulement « aussi posée » se décoche dans son éditeur. Les rattachements
  des questions retirées partent avec le module.
- **Au passage** : `README.md` disait encore la liste « par défaut » ; c'est
  l'arborescence depuis ce matin.

**Choix d'interprétation, faits sans nouvelle question.**
- **Profils en deux listes**, filières et niveaux, et non en couples
  filière × niveau : c'est la forme du réglage d'un module, et elle tient en
  une dizaine de cases. En contrepartie, cocher Chimiothérapie et
  Préparatoire avec N1c et N1b admet aussi Chimiothérapie × N1b et
  Préparatoire × N1c.
- **Une dimension non précisée ne limite rien**, comme un niveau cible non
  précisé n'impose aucun plafond. Un code sans filière, ou le mode test
  « au choix », tire donc aussi les questions étiquetées pour une filière.
- **Filtres de profil** : un profil retient une question si l'un de ses
  modules couvre ce profil et si ses étiquettes l'admettent. Sous le filtre
  d'un module, seul ce module compte.

**Limites.**
- **Un agent peut retrouver la même question** dans l'évaluation de deux
  modules. Une réservée déjà vue passe en dernier partout, puisque « déjà
  vue » se lit tous modules confondus ; une question ordinaire peut revenir.
- **Le format de dépôt ne porte ni rattachements ni étiquettes** : ils se
  règlent dans l'éditeur. Comme toute modification, les changer remet la
  question « à vérifier » (règle des quatre yeux).
- **Le serveur fait confiance à la filière envoyée**, comme au niveau cible
  choisi à l'écran. Une filière absente ou inconnue ne limite rien ; le
  résultat scellé nomme la filière retenue quand des questions ont été
  écartées.
- **La filière ne se choisit pas à l'écran d'évaluation** : elle vient du
  profil ouvert à l'accueil ou du code de session.

**Vérifié le 24/09/2026.**
- `npm run verifier` : 353 tests, 12 de plus.
  - Six sur le tirage : admission par profil, dimension non précisée,
    tirage, bilan, contrôle du serveur, obligatoire d'un autre profil.
  - Six sur les rattachements : lecture des étiquettes, blocs d'une
    question, profils, libellés, ligne du rapport.
- `npm run build`.
- Deux passes de bout en bout de 95 étapes, sans erreur de page ni erreur
  serveur. Étape ajoutée (14a quater) : une question de comportement-zac
  (bloc 1), aussi posée dans B4-02 et B6-02, étiquetée bloc 7 et
  Chimiothérapie. Le parcours vérifie :
  - relue dans l'éditeur et comptée dans la banque de B4-02 ;
  - filtres : présente pour les blocs 4 et 7 et pour Chimiothérapie,
    absente pour le bloc 2 et pour Préparatoire ;
  - dans l'arborescence, sous ses trois modules, et hors profil sous la
    branche du préparatoire ;
  - tirée pour Chimiothérapie et non pour Préparatoire, à l'écran comme au
    serveur, avec la mention au résultat scellé ;
  - corrigée dans B4-02 et écartée de B6-02 par son étiquette ;
  - supprimée, elle quitte les trois modules.
- Mesures de l'éditeur :
  - aucun débordement horizontal à 1 280 et 360 px, bloc replié ou ouvert ;
  - un bloc de modules ouvert : 1 575 px de haut sur poste et 3 432 px à
    360 px. Avant le repli par bloc, la liste entière ouverte faisait
    4 087 px sur poste.

## « À faire » repliable dans le menu (25/09/2026, question 75, choix a)

**Demande.** « Sur bandeau de menu la zone de défilement est trop limitée :
pouvoir replier la partie À faire ou réduire l'espacement pour garder un
espace confortable pour le reste du menu. » La capture, sur iPhone, montrait
« Aller à » réduit à trois bandeaux sous « Reprendre » et « À faire ».

**Constaté** (gabarits, code d'administration, banque de questions ouverte).
- L'en-tête, la recherche, « Reprendre » et « À faire » ne défilent pas :
  497 px à eux quatre.
- « Aller à » disposait de 161 px sur un iPhone 15 dans Safari
  (393 × 659), de 55 px sur un iPhone SE (375 × 553), et d'aucune place sur
  ce dernier en mode zone : les 16 px mesurés sont la marge basse de la
  zone.
- Le titre repris s'étalait sur quatre lignes, sa mention « lecture,
  section 1 sur 5 » occupant la moitié droite du tiroir.

**Tranché (question 75, choix a, réponse « À »).** « À faire » repliable, son
intitulé portant le total de la file, l'état gardé sur l'appareil.

**Écartés.**
- **b, espacement resserré** (lignes de 32 px au lieu de 44) : « Aller à »
  n'aurait gagné qu'une centaine de pixels (244 px sur iPhone 15, 138 sur
  iPhone SE), rien en mode zone, et les lignes seraient passées sous les
  44 pt recommandés par Apple.
- **c, un seul défilement sur téléphone** : la zone qui défile passait à
  551 px, mais « Aller à » commençait au même endroit à l'ouverture ; il
  aurait fallu glisser à chaque ouverture.

**Ce qui est fait** (`components/AccesRapide.tsx`, `app/globals.css`,
`content/acces-rapide.ts`).
- **Intitulé** : « À faire » devient un bouton de toute la largeur, avec un
  chevron. Cible de 44 px au doigt, 52 px en mode zone, 32 px sur poste,
  comme les bandeaux d'« Aller à ».
- **Replié**, il porte le total de la file (`totalEnAttente`), en gris à
  zéro ; le lecteur d'écran entend « À faire, 8 en attente » ou « À faire,
  aucun ». La pastille du bouton Menu ne change pas.
- **État** : déplié par défaut ; le repli est gardé sur le poste
  (`fp-a-faire-replie`), comme le mode zone, et relu à chaque ouverture du
  menu. Il ne désigne personne et ne quitte pas l'appareil.
- **Recherche** : ses résultats s'affichent même repliée, et l'intitulé n'est
  plus qu'un titre, comme celui d'un groupe d'« Aller à ». Les flèches et
  Entrée ne parcourent que les lignes affichées.
- **« Reprendre »** : la mention passe sous le titre, qui tient en deux
  lignes (62 px au lieu de 83), à toutes les tailles.
- **Au passage**, annoncé avec la question : le commentaire de `--cible`
  attribuait les 44 px au niveau AA du WCAG 2.1. C'est le critère 2.5.5,
  niveau AAA ; le niveau AA (critère 2.5.8, WCAG 2.2) demande 24 px.

**Mesuré après** (mêmes gabarits, même écran), hauteur laissée à
« Aller à » :

| | Avant | Déplié | Replié |
|---|---|---|---|
| iPhone 15 | 161 px | 155 px | 395 px |
| iPhone 15, mode zone | 114 px | 100 px | 380 px |
| iPhone SE | 55 px | 49 px | 289 px |
| iPhone SE, mode zone | aucune | aucune | 274 px |
| Poste, 1 280 × 800 | — | 358 px | 550 px |

**Limites.**
- **Déplié, « Aller à » perd 6 px** (14 en mode zone) : l'intitulé devenu
  bouton prend la hauteur d'une cible, un peu plus que ce que rend la
  mention de « Reprendre ». Sur un iPhone SE en mode zone, déplié, « Aller
  à » reste sans place : il faut replier « À faire ».
- **Replié, on ne voit plus quelle file attend** sans rouvrir : le total
  additionne rapports, verdicts, signalements, questions et quiz anciens.
- **Le repli vaut pour un appareil** : le téléphone et le poste ne se le
  transmettent pas.
- Les hauteurs de Safari sont celles de gabarits `[à vérifier sur
  l'appareil]` ; la capture de la demande laissait environ 200 px à « Aller
  à », du même ordre.

**Vérifié le 25/09/2026.**
- `npm run verifier` : 354 tests, dont un nouveau sur le total de la file
  (avec et sans conservation, à zéro, nom accessible).
- `npm run build`.
- Deux passes de bout en bout de 96 étapes, sans erreur de page ni erreur
  serveur. Étape ajoutée à l'accès rapide (12h bis) : repli, total égal à la
  somme des compteurs et dit au lecteur d'écran, « Aller à » agrandi d'au
  moins 120 px, repli gardé après fermeture et réouverture, résultat de
  recherche affiché puis masqué, dépli sans rien garder sur le poste. Les
  sélecteurs de la zone passent par sa classe (`.ar-zone--faire`) : celui
  du texte de l'intitulé ne l'aurait plus trouvée, et le contrôle « aucune
  file pour un profil de poste » serait devenu vrai d'office.
- Mesures ci-dessus ; aucun débordement horizontal du tiroir.

## Sous-menus d'administration : un écusson à la place du mot répété (25/09/2026, question 76, choix a)

**Demande**, second point du message de la question 75 : « trouver un
synonyme pour les groupes de fonctions qui commencent tous par administrer,
ou supprimer administrer et le remplacer par une vignette ou une icône ».

**Constaté.** Dans « Aller à », quatre bandeaux commençaient par le même
mot : « Administration · Suivi », « · Questions », « · Modules »,
« · Réglages ». Le mot qui les distingue venait en dernier. Dans le tiroir de
poste (228 px utiles), trois passaient sur deux lignes : 55 px au lieu de 33.
Le volet de poste, lui, range ces sous-menus sous un seul groupe
« Administration ».

**Tranché (question 76, choix a, réponse « À »).** « Administration · »
retiré des bandeaux, remplacé par un pictogramme d'écusson.

**Écartés.**
- **b, synonyme « Gestion »** : le mot restait répété quatre fois, et le
  menu aurait dit « Gestion » quand le titre des pages et le nom du profil
  disent « Administration ».
- **c, « Administration » écrit une fois en sous-titre** : une ligne de plus
  sur téléphone, et l'onglet RGPD à déplacer pour ne pas passer pour un
  écran d'administration.

**Ce qui est fait** (`components/AccesRapide.tsx`, `app/globals.css`).
- Les quatre bandeaux s'intitulent « Suivi », « Questions », « Modules » et
  « Réglages », précédés de l'écusson : monochrome, à la couleur du bandeau,
  dessiné sur la grille des pictogrammes du site mais hors de leur banque,
  pour qu'il ne s'offre pas comme badge de module.
- Le lecteur d'écran entend toujours « Administration · Suivi » (texte
  réservé aux lecteurs d'écran) ; l'écusson lui est caché.
- La recherche porte toujours sur le nom complet : « administration »
  trouve les écrans des quatre sous-menus.
- Pendant une recherche, l'intitulé devenu simple titre garde l'écusson.
- Le volet de poste ne change pas : son groupe « Administration » est écrit
  une fois, au-dessus de ses sous-menus.
- Choix fait sans nouvelle question : l'écusson plutôt qu'une clé, qu'on
  aurait prise pour l'écran « Accès » (codes d'accès). Il figurait sur les
  maquettes soumises avec la question.

**Mesuré après** (hauteur d'« Aller à », groupes repliés, code
d'administration) :
- poste, 1 280 × 800 : 324 px au lieu de 389 ; les six bandeaux à 33 px ;
- iPhone 15 : 413 px, inchangé (les bandeaux tenaient déjà sur une ligne) ;
- aucun débordement horizontal, en mode normal comme en mode zone.

**Limite.** L'écusson s'apprend : rien, à l'écran, ne dit plus en toutes
lettres que ces quatre bandeaux sont ceux de l'administration. Le volet de
poste, les titres des pages et le nom du profil le disent toujours.

**Vérifié le 25/09/2026.**
- `npm run verifier` : 354 tests.
- `npm run build`.
- Deux passes de bout en bout de 97 étapes, sans erreur de page ni erreur
  serveur. Étape ajoutée à l'accès rapide, sur poste : les quatre bandeaux
  portent l'écusson et leur seul nom, le nom lu garde « Administration »,
  chaque bandeau tient sur une ligne (40 px au plus), la recherche
  « administration » ramène les quatre, et le volet garde son groupe
  « Administration ».

## Statistiques de réussite des modules (25/09/2026, question 78, choix a)

**Demande** : « ajouter un module de statistiques pour identifier les modules
les mieux et les moins bien répondus ; imaginer le meilleur système pour
analyser la réussite des apprenants et ajuster les formations relatives aux
modules ; l'intégrer au mieux au reste du site ».

**Constaté.** Le Pilotage agrège les rapports émis. Or un agent émet
d'ordinaire l'essai qui réussit : les rapports ne disent ni la réussite au
premier essai, ni le nombre d'essais. Les évaluations des agents rattachés
sont, elles, toutes conservées dans leur progression, avec le détail scellé
de chaque réponse.

**Tranché (question 78, choix a, réponse « À »).** Toutes les évaluations
conservées des agents rattachés, premiers essais compris, sans double compte
avec les rapports émis. La finalité est ajoutée à `docs/RGPD.md` et à la page
RGPD.

**Écartés.**
- **b, les rapports émis seulement** : une réussite surestimée, ni premier
  essai ni nombre d'essais.
- **c, les identifiants d'agents visibles** : l'écran servirait alors à
  juger des personnes, non des formations. Le suivi individuel reste sur
  « Personnel ».

**Ce qui compte comme essai** (`lib/statistiques-db.ts`) :
- toute évaluation conservée d'un agent rattaché, réussie ou non, émise ou
  non ;
- tout rapport émis dont l'évaluation n'est pas conservée (agent non
  rattaché qui émet sous son identifiant) ;
- une évaluation émise ne compte qu'une fois : l'horodatage scellé du
  résultat relie le rapport à l'évaluation ;
- un essai dont le seul rapport a été annulé est écarté ; réémis, il compte
  une fois.

Ni les entraînements, ni le mode test, ni une évaluation passée sans
identifiant, ni rattachée ni émise, n'y figurent.

**Ce qui est calculé** (`lib/statistiques.ts`, module pur, testé).
- Par module :
  - la réussite au premier essai de chaque agent, avec son intervalle de
    confiance à 95 % (score de Wilson) ;
  - la réussite finale (agents ayant atteint le seuil à un essai au moins) ;
  - les essais moyens jusqu'à la première réussite ;
  - le score médian au premier essai ;
  - « à revoir » sous 60 % au premier essai.
- Le classement va du plus faible au plus fort, ou l'inverse. Les modules
  sans taux (effectif insuffisant) viennent après : ils attendent.
- Sur la fiche d'un module :
  - la réussite au premier essai par trimestre et par niveau visé à
    l'évaluation ;
  - par question : la réussite, l'indice de discrimination (point-bisériale
    corrigée : la question contre le score de l'essai sans elle) et la part
    de « sans réponse » ;
  - ce qui accroche, élément par élément : proposition mal jugée, mauvaise
    réponse choisie, bonne réponse oubliée, légende, étape ou trou manqués ;
  - les mauvaises réponses que personne ne choisit ;
  - la réussite par source du support ;
  - les actions d'amélioration.
- Avant et après une action, la réussite au premier essai se compare sur des
  périodes bornées par les actions voisines : l'effet d'une action ne se mêle
  pas à celui de la suivante.

**Repères et leurs sources.**
- Intervalle de Wilson : les méthodes « score » sont celles que recommande
  la comparaison de Newcombe (Stat Med 1998;17(8):857-72,
  doi:10.1002/(sici)1097-0258(19980430)17:8<857::aid-sim777>3.0.co;2-e).
- Mauvaise réponse choisie par moins de 5 % des essais : définition du
  distracteur non fonctionnel chez Tarrant, Ware et Mohammed (BMC Med Educ
  2009;9:40, doi:10.1186/1472-6920-9-40). Leur second critère, un indice de
  discrimination de l'option positif, n'est pas appliqué.
- Indices de difficulté et de discrimination : Tavakol et Dennick (Med Teach
  2011;33(6):447-58, doi:10.3109/0142159X.2011.564682).
- Seuils vérifiés le 25/09/2026 (Consensus, PubMed). Ce sont des conventions
  de lecture, non des normes ; l'écran les dit tels.
  - 30 % (très difficile) et 0,2 (discrimine peu) sont les bornes usuelles de
    l'analyse d'items en éducation médicale : difficulté acceptable de 30 à
    70 %, discrimination faible sous 0,20 (Rao et al., Int J Educ Psychol Res
    2016, relevé par Consensus :
    <https://consensus.app/papers/details/81b96b7d668158d08bdf3d89b601bb49/>).
    Un item de qualité a une point-bisériale supérieure à 0,20 (Sunsundegui et
    al., Perspect Med Educ 2026;15(1):372-80, doi:10.5334/pme.2583).
  - 90 % (très facile) s'écarte de ces études, qui jugent un item « facile »
    dès 70 % : elles portent sur des examens qui classent des étudiants. Une
    évaluation d'habilitation vérifie une maîtrise, et une question réussie par
    presque tous n'y est pas un défaut. D'où le repère à 90 %, hors « à
    revoir » : choix du dispositif.
  - 60 % (module à revoir) : convention du dispositif, sans source.
  - Ces études calculent souvent la discrimination sur les groupes extrêmes
    (27 % supérieurs et inférieurs) ; le site, par la point-bisériale
    corrigée. Mêmes bornes d'usage, calculs différents.

**Garde-fous.**
- Aucune donnée individuelle : l'agent sert à reconnaître les essais d'une
  même personne, jamais à l'afficher. Les tableurs sont agrégés comme
  l'écran.
- Aucun taux sous cinq agents distincts, pour un module, une question, une
  réponse, une source, et pour la réussite globale du classement. En
  dessous, les effectifs restent lisibles.
- Tutorat et administration seulement. Le bandeau de la page du module ne
  paraît jamais à l'apprenant, ni en mode test.
- Une cellule de texte des tableurs qui commence par `=`, `+`, `-`, `@` ou
  leur variante pleine chasse, même après des blancs, est précédée d'une
  tabulation, entre guillemets : le tableur ne l'exécute pas comme formule.
  C'est la parade que l'OWASP donne pour résister à Excel même après un
  nouvel enregistrement du fichier (page « CSV Injection », source GitHub de
  l'OWASP, consultée le 25/09/2026).
  - La première version mettait une apostrophe. Selon cette page, l'apostrophe
    se perd à l'enregistrement ; elle oubliait aussi le saut de ligne et les
    variantes pleine chasse. Corrigé le même jour.
  - Pour cela, `csv` (`lib/registre.ts`) met désormais entre guillemets toute
    cellule qui contient une tabulation, registre et répertoire compris : un
    CSV valide, rien d'autre ne change.
  - Depuis la question 79 (choix a), la parade est dans `csv` lui-même, pour
    tous les tableurs ; `texteTableur` a disparu.

**Intégration.**
- Menu Suivi › Statistiques, quand la conservation est active.
- Pilotage : une phrase dit ce qu'il lit et renvoie aux Statistiques ;
  chaque ligne de critère a un lien « Analyse », chaque question manquée un
  lien « Analyse de la question ».
- Banque :
  - une ligne de statistiques par question déjà posée ;
  - l'étiquette « À revoir (statistiques) » ;
  - le filtre « À revoir d'après les essais ».

  Ces repères sont calculés dans la base, selon la même définition que la
  fiche.
- Page du module : un bandeau pour le tutorat et l'administration, avec le
  lien vers la fiche.
- Journal : `statistiques:action`, `statistiques:action-supprimee`,
  `export:statistiques`.

**Choix faits sans nouvelle question.**
- « Réussir » un essai, c'est atteindre le seuil du module sans échouer à
  une question éliminatoire, et non le verdict d'habilitation. La bande de
  garde et la règle du tirage concluant protègent une décision sur une
  personne ; pour juger une formation, le seuil suffit, et il vaut pour tout
  essai, même un tirage trop court pour conclure.
- Le seuil de cinq s'entend en agents distincts, partout. La première
  version comptait des essais pour une question : un agent qui repasse cinq
  fois aurait affiché son propre taux. La réussite globale du classement
  additionnait les premiers essais : un agent évalué sur cinq modules aussi.
  Les deux défauts ont été vus au rendu, corrigés et testés avant ce commit.
- Le trimestre plutôt que le mois pour l'évolution : à l'échelle d'une unité,
  un mois compte rarement cinq premiers essais sur un module. Les dates se
  rangent au jour de Paris : un essai à 0 h 30 le 1er octobre compte en
  octobre.
- Les « profils » de la proposition se lisent par les filtres filière, niveau
  et bloc du classement (même lecture que le Pilotage) et, sur la fiche, par
  niveau visé à l'évaluation.
- Les actions d'amélioration : le tutorat les consigne, l'administration
  seule en supprime une saisie par erreur. Table `actions_formation`, sans
  donnée d'agent, supprimée avec le module déposé.
- Le résultat scellé d'une évaluation porte désormais les propositions
  présentées (QCM, QIM) et celles laissées sans jugement (QIM). Pour un QIM
  plus ancien, une proposition non cochée a pu être jugée fausse ou laissée
  en « je ne sais pas » : elle est dite « non départagée ».
- Sur téléphone, le tableau des questions de la fiche s'empile : l'énoncé
  prend la largeur, les chiffres passent en dessous, deux par ligne, sous
  leur intitulé. À 390 px, l'énoncé tenait en une colonne de quelques
  lettres.

**Limites.**
- Une unité évalue peu : beaucoup de modules resteront longtemps sous cinq
  agents. L'écran le dit, effectifs à l'appui.
- Sur quelques dizaines d'essais, l'indice de discrimination est instable :
  un repère pour relire une question, pas un verdict sur elle.
- Avant et après une action ne prouve pas son effet : d'autres changements,
  ou d'autres agents, peuvent l'expliquer.
- Une évaluation passée sans rattachement et jamais émise échappe aux
  statistiques.
- Finalité ajoutée au registre : fondement (RGPD, art. 5 § 1 b et
  art. 89 § 1) `[à vérifier]`, finalité `[à valider avec le DPO]`.

**Vérifié le 25/09/2026.**
- `npm run verifier` : 375 tests, dont 21 pour les statistiques.
- `npm run build`.
- Requête des essais, sur données synthétiques dans un schéma jetable :
  évaluation conservée et émise comptée une fois ; seul rapport annulé,
  écartée ; annulée puis réémise, une fois ; émise sans rattachement,
  comptée ; deux rapports du même essai, une fois ; deux agents au même
  horodatage, deux essais.
- Deux passes de bout en bout de 98 étapes, sans erreur de page ni erreur
  serveur. Étape
  ajoutée (14d sexies) : un module dédié, trois questions, cinq agents, sept
  essais. Elle contrôle :
  - le classement : premier essai 40 % (IC 12–77), final 80 % ;
  - la fiche, la banque, la page du module, le Pilotage et les tableurs, qui
    donnent les mêmes chiffres ;
  - la question très difficile, le piège qui accroche, les mauvaises
    réponses que personne ne choisit ;
  - l'action consignée, comparée, puis supprimée par l'administration ; le
    tutorat n'en supprime pas ;
  - le journal.

## Un pictogramme par thème de menu (25/09/2026, question 77, choix a)

**Demande** : « prévoir des icônes différentes pour chaque tête de menu, en
lien avec le thème du menu ».

**Constaté.** Depuis la question 76, les quatre sous-menus d'administration
portaient le même écusson dans « Aller à » ; Formation, Repères et RGPD n'en
portaient aucun, et le volet de poste aucun non plus.

**Tranché (question 77, choix a, réponse « À »).** Un pictogramme sur chaque
tête de menu, dans le tiroir et dans le volet de poste, le même pour un même
thème.

**Écartés.**
- **b, le tiroir seulement** : les deux surfaces auraient divergé, alors
  qu'elles portent les mêmes intitulés, dans le même ordre (§ 2 d de
  `docs/ACCES-RAPIDE.md`).
- **c, sans pictogramme sur les sous-menus du volet** : les quatre
  sous-menus sont justement ceux que le tiroir montre avec un pictogramme.

**Ce qui est fait** (`components/PictoMenu.tsx`, `components/AccesRapide.tsx`,
`components/Navigation.tsx`, `components/VoletConnexion.tsx`,
`app/layout.tsx`, `app/globals.css`).
- Le jeu des maquettes soumises avec la question, monochrome, à la couleur
  de l'intitulé :
  - toque (Formation), boussole (Repères) ;
  - écusson (Administration), cadenas (RGPD) ;
  - courbe (Suivi), bulle et point d'interrogation (Questions) ;
  - couches (Modules), curseurs (Réglages).
- Un seul composant les dessine pour les deux surfaces : un pictogramme se
  remplace à un seul endroit.
- Tiroir « Aller à » : chaque bandeau porte le pictogramme de son thème ;
  l'entrée RGPD, le cadenas. L'écusson n'y paraît plus.
- Volet de poste : les groupes Formation, Repères et Administration (écusson),
  les quatre sous-menus d'administration et l'onglet RGPD.
- Volet d'avant connexion : l'onglet RGPD porte aussi le cadenas.
- Le thème d'un sous-menu est déclaré avec ses liens, dans le gabarit ;
  celui d'un groupe est son identifiant.
- Pictogrammes décoratifs : cachés au lecteur d'écran, qui entend les
  intitulés comme avant.

**Choix faits sans nouvelle question.**
- Le cadenas aussi sur l'onglet RGPD du volet d'avant connexion : c'est la
  même tête de menu.
- Tailles : 16 px dans le tiroir, 15 px sur les groupes du volet, 13 px sur
  ses sous-menus, celles des maquettes.
- Un trait de 2 plutôt que de 1,5 comme les badges de module : le trait fin
  se lisait mal à ces tailles.

**Mesuré** (avant → après, code d'administration, groupes repliés).
- Poste, 1 280 × 800 : « Aller à » 324 px, inchangé ; bandeaux à 33 px.
- Volet de poste, sur la banque : 544 → 545 px (onglet RGPD 40 → 41 px) ;
  groupes et sous-menus inchangés.
- iPhone 15, iPhone SE, 360 px : « Aller à » 413 px, 469 px en mode zone,
  inchangés.
- Mode zone sur poste : « Aller à » 455 px, volet 710 px, inchangés.
- Aucun débordement horizontal.

**Limite.** Un pictogramme s'apprend, et aucun n'est universel : la courbe du
Suivi ou les couches des Modules ne se devinent pas sans l'intitulé. Il
accompagne le mot et ne le remplace nulle part.

**Vérifié le 25/09/2026.**
- `npm run verifier` : 375 tests.
- `npm run build`.
- Deux passes de bout en bout de 98 étapes, sans erreur de page ni erreur
  serveur. L'étape de l'accès rapide sur poste contrôle le pictogramme de
  chaque bandeau, groupe, sous-menu et onglet RGPD, leur masquage au lecteur
  d'écran et la hauteur des bandeaux ; le volet de connexion, son cadenas.

## Tableurs : l'injection de formule parée partout (25/09/2026, question 79, choix a)

**Constaté** en vérifiant les tableurs des statistiques (question 78) : le
registre des rapports (`/admin/rapports`, et la ligne CSV du paquet
d'archivage) et le répertoire du personnel reprennent des saisies libres :
motifs d'arbitrage et d'annulation, titres de modules déposés, libellés des
codes (profils des visas). Un texte qui commençait par `=`, `+`, `-` ou `@` y
était écrit tel quel ; ouvert dans un tableur, il aurait été exécuté comme une
formule (page « CSV Injection » de l'OWASP). Le sceau des rapports n'est pas en
cause : le CSV est recomposé à chaque téléchargement, hors empreinte.

**Tranché (question 79, choix a, réponse « À »).** La parade des tableurs de
statistiques, dans `csv` lui-même, pour toute cellule de texte de tous les
tableurs.

**Écartés.**
- **b, colonne par colonne** (motifs, titres, profils) : une colonne ajoutée
  plus tard serait restée exposée si on l'oubliait.
- **c, risque accepté** : la parade ne coûte rien, et un motif tapé comme une
  liste, un tiret en tête, suffisait à produire une cellule-formule.

**Ce qui est fait** (`lib/registre.ts`).
- `champCsv` : un texte qui commence par `=`, `+`, `-`, `@` ou leur variante
  pleine chasse, même après des blancs, est précédé d'une tabulation, et la
  cellule est mise entre guillemets. C'est la parade que l'OWASP donne pour
  résister à Excel même après un nouvel enregistrement du fichier.
- Les nombres s'écrivent tels quels : « -1,5 » reste un nombre.
- Les colonnes produites par le site (numéros, dates, verdicts, empreintes) ne
  commencent jamais par l'un de ces signes : seules les saisies concernées
  changent.
- `texteTableur` (statistiques) a disparu : `csv` protège tous les tableurs,
  et toute colonne ajoutée plus tard.

**Limite.** La parade est donnée par l'OWASP pour Excel ; elle « peut différer
dans d'autres tableurs », selon la même page. Ouverture dans Excel et
LibreOffice non essayée ici. Contrôle fait sous Excel par l'utilisateur le
26/09/2026 (réponse « 79 Excel »), sans anomalie signalée ; LibreOffice non
essayé `[à vérifier]`.

**Vérifié le 25/09/2026.**
- `npm run verifier` : 375 tests, dont les cas de `champCsv` : variantes,
  blancs de tête, guillemets doublés, nombre négatif.
- `npm run build`.
- Deux passes de bout en bout de 98 étapes, sans erreur de page ni erreur
  serveur. Le motif d'arbitrage du parcours commence par un tiret, comme une
  liste tapée à la main ; le registre CSV le rend précédé d'une tabulation,
  entre guillemets.

## Une page par filière (25/09/2026, question 80, choix a)

**Demande.** « Créer la possibilité de créer et gérer et modifier les
filières. » Au Référentiel, une filière se créait, se modifiait, se
désactivait et son dépôt se supprimait déjà. Il manquait de la gérer depuis
elle-même : ses modules se cochaient module par module, son ordre et ses
niveaux se réglaient ailleurs, et rien ne disait ce qui la cite avant de la
retirer. Réponse « À question 80 », après une réponse qui élargit la
demande à tout le squelette de la formation (question 81, restée ouverte).

**Ce qui est fait.**
- `/admin/filieres` : les filières rangées par métier, désactivées
  comprises pour pouvoir les rouvrir, avec le nombre de modules au programme
  et leurs niveaux. « Ajouter une filière » y mène à la page de la nouvelle
  filière. Un lien « Filières » s'ajoute au menu Modules ; au Référentiel, le
  libellé d'une filière mène à sa page.
- `/admin/filieres/[id]`, en quatre parties :
  - **Fiche** : le formulaire du Référentiel (mêmes champs, même action) et
    « Supprimer le dépôt ».
  - **Niveaux** : ceux de la filière, avec un lien vers l'ordre à chaque
    niveau, et « Ajouter un niveau à cette filière », la filière étant
    donnée. Un niveau se modifie, se range et se supprime au Référentiel.
  - **Programme** : tous les modules du code et déposés, hors retirés,
    rangés par bloc. Ceux de la filière sont cochés ; ceux des autres
    filières attendent dans « Ajouter des modules d'autres filières » ; le
    tronc commun se lit à part, sans se régler. Chaque ligne porte les
    niveaux de la filière à cocher, et rappelle les autres filières et les
    autres niveaux du module. Un résumé dit, par niveau cible, combien de
    modules de la filière et du tronc commun y sont proposés.
  - **Ce qui la cite** : modules au programme, niveaux, documents déposés,
    codes d'accès actifs, ordres de profil et d'apprenants, questions
    étiquetées de ce profil. À lire avant de la désactiver ou de supprimer
    son dépôt.
- Le programme s'enregistre là où il l'était, et nulle part ailleurs :
  - module du code : son réglage (`reglages_modules`) ; seuil et parcours
    inchangés, filières et niveaux égaux à ceux de la fiche retombent sur
    elle ;
  - module déposé : sa ligne (`modules_deposes`), dont la version avance.

  L'écran Modules montre donc la même chose, et signale l'écart à la fiche
  comme avant. Journal : `filiere:programme`, une entrée par
  enregistrement, avec les modules changés.
- Règles, dans `content/programme-filiere.ts` et testées :
  - un module ne perd pas ici sa **dernière filière** : case grisée, et le
    serveur refuse aussi une case forcée. Sans filière, un module du code
    reprendrait celles de la fiche, et un module déposé passerait au tronc
    commun ;
  - un module du **tronc commun** ne se coche pas ici : le rattacher le
    retirerait de toutes les autres filières ;
  - retiré d'une filière, un module perd aussi les niveaux de cette
    filière, sauf s'il n'en a pas d'autre ;
  - un module resté garde au moins un niveau ;
  - **seules les cases changées comptent** : chaque ligne renvoie ce
    qu'elle a montré, et une case non touchée laisse le module tel qu'il est
    au moment de l'enregistrement. Une page restée ouverte ne défait donc pas
    ce qu'un autre onglet, ou un autre administrateur, a fait depuis ;
  - **tout ou rien** : une ligne refusée n'enregistre aucune ligne, et la
    page nomme chaque module refusé avec sa raison.
- Le socle transversal : son programme est le tronc commun, en lecture ; il
  se règle module par module, depuis l'écran Modules.
- Au passage :
  - les formulaires d'une filière et d'un niveau sont écrits une fois
    (`app/admin/referentiel/formulaires.tsx`), pour le Référentiel et pour
    la page d'une filière, avec leurs messages
    (`app/admin/referentiel/messages.ts`) ;
  - « Ajouter une filière » ne propose plus que les pictogrammes, comme
    « Modifier » : le badge d'une filière s'affiche en pastille de 24 px, où
    une illustration ne se lit pas (`components/ChoixBadge.tsx`).

**Limites.**
- Un profil de l'écran Ordre est une filière et l'un de ses niveaux ; les
  cases de niveau suivent cette définition. Un code d'accès peut pourtant
  viser un autre niveau, chimiothérapie · N1a par exemple, et un module de
  niveau N1a y reste proposé. La page dit donc « à aucun des niveaux de la
  filière », sans dire « à aucun profil ». Cas relevé : B5-09, de la
  chimiothérapie, au seul niveau N1a d'après la fiche.
- Les cases de niveau ne touchent que les niveaux de la filière ; les
  autres niveaux d'un module se règlent sur l'écran Modules.
- La question 81 — un sous-menu « Squelette de la formation », blocs
  créables — reste ouverte ; si elle est tranchée, cette page y prendra
  place.

**Vérifié le 25/09/2026.**
- `npm run verifier` : 386 tests, dont 11 pour le programme d'une filière.
- `npm run build`.
- Parcours de bout en bout, deux passes de 99 étapes, sans erreur de page
  ni erreur serveur. L'étape de la question 80 :
  - ajoute B6-01 au programme de la stérilisation, au niveau S1, et lit le
    même écart sur l'écran Modules ;
  - force la case grisée de B5-01 : le serveur refuse, et le niveau coché
    sur B5-09 dans le même envoi n'est pas enregistré ;
  - ajoute B6-10 depuis un second onglet : la première page, restée
    ouverte, ne le retire pas en enregistrant autre chose ;
  - retire B6-01 : il revient à la fiche, filière et niveau ensemble ;
  - ajoute un niveau depuis la page, crée une filière depuis la liste, puis
    supprime son dépôt depuis sa page.
- Mesures à 1366 et 390 px : aucun débordement, aucun identifiant en double,
  aucune aide orpheline ; sur téléphone, code et titre d'un module tiennent
  sur une ligne.

## Squelette de la formation : un sous-menu, blocs et niveaux des questions modifiables (26/09/2026, question 81, choix a)

**Demande.** « Rassembler dans un même menu la création modification pour
les filières, les niveaux, les blocs, les niveaux d'avancement… tout ce qui
est en lien avec le squelette de la formation. » Réponse « 81 À puis vérifie
le fonctionnement et ergonomie globale ». La question lisait « niveaux
d'avancement » comme les trois niveaux des questions et leurs paliers par
niveau cible, `[à confirmer]` ; la réponse ne l'a pas corrigé.

**Ce qui est fait.**
- Un sous-menu « Squelette » dans l'Administration, entre Modules et
  Réglages, sous son pictogramme (trois cadres reliés) :
  - Filières, pour le tutorat et l'administration ;
  - Niveaux, Blocs et critères, Niveaux des questions, Rattachement des
    modules, pour l'administration seule ;
  - Ordre et Programmes à la carte, pour le tutorat et l'administration,
    comme avant.

  Modules garde Modules et Documents ; Réglages garde Accès, Barème,
  Signature et Journal. Les droits ne changent pas.
- Le Référentiel se scinde :
  - `/admin/filieres` : chaque carte se modifie sur place (« Modifier »,
    « Supprimer le dépôt ») ; « Ajouter une filière » ouvre la page de la
    nouvelle filière ;
  - `/admin/niveaux` : les niveaux par métier, leur rang, « Modifier »,
    « Supprimer le dépôt », « Ajouter un niveau », et l'encart des
    rattachements qui citent un niveau inconnu ;
  - `/admin/referentiel` renvoie aux filières, pour les liens anciens.
- **Rattachement des modules** (`/admin/rattachement`) : le réglage des
  modules du code — seuil, filières, niveaux, parcours, « Rétablir la
  fiche » — quitte l'écran Modules, qui y renvoie. Les deux parcours s'y
  lisent, sans se modifier.
- **Blocs et critères** (`/admin/blocs`), comme les filières (table
  `blocs_deposes`, règle de fusion dans `content/blocs.ts`, testée) :
  - un dépôt au numéro d'un bloc de la fiche le corrige — titre, référence,
    filière. Un bloc de la fiche ne quitte pas les listes : ses critères en
    dépendent. « Supprimer le dépôt » lui rend ses valeurs d'origine ;
  - un numéro nouveau ajoute un bloc. Désactivé, il quitte les listes ; il
    ne se désactive ni ne se supprime tant qu'un module déposé s'y range ;
  - un module déposé sans critère reçoit un bloc (champ « Bloc » de son
    formulaire, colonne `modules_deposes.bloc`) ; avec un critère, c'est le
    bloc du critère ;
  - les critères se lisent sous leur bloc, versionnés avec le site, sans se
    modifier ;
  - la filière d'un bloc est pour mémoire, comme les blocs d'une filière :
    le programme d'une filière vient des modules qui la cochent ;
  - les écrans qui lisent les blocs passent sur la liste servie : accueil,
    Repères (un bloc ajouté s'y lit avec ses modules publiés), page d'un
    module, banque (filtre, étiquettes, éditeur), programmes à la carte,
    statistiques et leur export, pilotage, page d'une filière et aide de ses
    champs (plage des numéros).
- **Niveaux des questions** (`/admin/niveaux-questions`, règles dans
  `content/niveaux-questions.ts`, testées) :
  - les trois niveaux se renomment, nom et définition, rangés dans
    `parametres` (clé `niveaux_questions`). Leur nombre reste trois, et les
    valeurs rangées en base (`initial`, `intermediaire`, `avance`) ne
    changent pas. Deux noms égaux, casse et accents mis à part, sont
    refusés ; un champ vidé reprend sa valeur d'origine ;
  - les noms en vigueur s'affichent dans la banque (étiquette, filtre,
    arborescence), l'éditeur de question, l'aperçu d'un dépôt, l'écran
    d'évaluation, le barème en vigueur, les Repères et le message d'un
    tirage non conforme ;
  - les phrases gardent leur tournure tant que les trois noms sont ceux
    d'origine. Un nom changé, elles citent chaque niveau par son nom, entre
    guillemets (« 4 de niveau « Base » ») : aucun accord ne dépend d'un mot
    choisi à l'écran ;
  - un résultat d'évaluation copie les noms en vigueur quand ils ne sont
    plus ceux d'origine (`CibleScellee.noms`) : un rapport se relit avec les
    noms de son époque. Sans copie, il se lit avec ceux d'origine, ce qui
    vaut pour tous les résultats antérieurs ;
  - le dépôt de questions et le prompt de génération gardent les mots-clés
    d'origine — initial, intermédiaire, avancé — : un fichier préparé avant
    un renommage s'importe toujours ;
  - le **tirage selon le niveau cible** (questions 62 et 63) quitte l'écran
    du barème pour cette page, avec son enregistrement et son « Rétablir »
    propres. Il reste rangé dans le barème, copié dans chaque résultat
    scellé. Le formulaire du barème garde le réglage en vigueur, et son
    « Rétablir » ne touche plus au tirage ;
  - l'encart des niveaux inconnus nomme la ligne « Tirage selon le niveau
    cible (Niveaux des questions) ».
- Métiers, critères et parcours s'affichent en lecture : les métiers rangent
  filières et niveaux, avec leurs préfixes de code rappelés à l'ajout d'un
  niveau ; les critères sous leur bloc ; les parcours sur la page
  Rattachement des modules.

**Limites.**
- Un bloc ajouté reste vide tant qu'aucun module déposé ne s'y range ; les
  critères ne changent pas de bloc (choix c écarté).
- Les niveaux des questions restent trois.
- Les métiers n'ont pas de page à eux : ils ne se créent ni ne se modifient.

**Vérifié le 26/09/2026.**
- `npm run verifier` : 397 tests, dont 4 pour la fusion des blocs et 7 pour
  les niveaux des questions (noms, phrases, copie scellée), plus le message
  d'un tirage non conforme sous des noms changés.
- `npm run build`.
- Parcours de bout en bout, deux passes de 100 étapes, sans erreur de page
  ni erreur serveur ; en console, les trois lignes attendues (deux refus 403
  et le refus d'encadrement). Les étapes touchées suivent les écrans
  déplacés — Filières, Niveaux, Rattachement des modules, Niveaux des
  questions, sous-menu Squelette — et deux s'ajoutent :
  - blocs : bloc de la fiche corrigé puis rétabli, sans case pour le
    retirer ; bloc ajouté, numéro déjà pris refusé ; module déposé rangé
    dans le bloc ajouté, lu sur sa page et aux Repères ; suppression refusée
    tant qu'il porte un module, puis faite ;
  - niveaux des questions : « Avancé » renommé « Expert », nom en double
    refusé, nom lu dans le filtre de la banque et à l'évaluation, copié dans
    le résultat scellé ; noms d'origine rétablis, un résultat nouveau n'en
    porte plus de copie.
- Une première chaîne a échoué en passe 2 sur « quitter », après
  l'enregistrement d'une action d'amélioration (étape des statistiques,
  question 78) : la redirection vers `…#actions` fait défiler la page en
  douceur, ce défilement pouvait l'emporter sur le retour en haut, et
  l'en-tête, masqué à la descente, gardait le bouton hors de l'écran. La
  course est reproduite : sur six essais, 300 ms après le retour en haut
  demandé, la page n'y était qu'une fois ; le masquage de l'en-tête ne s'est
  pas reproduit à la taille d'écran de l'essai. Sans rapport avec cette
  question. L'étape quitte désormais depuis une page sans ancre, comme les
  autres changements de profil.
- Balayage des écrans : voir la vérification globale du même jour
  (`AUDIT-ERGONOMIE.md`, § 7).

## Introduction animée à l'ouverture (27/09/2026, demande directe)

**Demande.** « Applique ce prompt pour générer une animation à l'ouverture
avec le logo du site ». Prompt joint : « Make a dynamic 15-second motion
graphics video that shows what an incredible motion designer you are, like
it's your showreel for a résumé. Go all out ».

**Lecture retenue, sans question posée.** Elle est à revoir sur simple demande.
- « À l'ouverture » : au premier chargement d'une session de navigation. Ni à
  chaque page, ni une seule fois par poste.
- « Le logo du site » : l'emblème Pharmacotechnie, déjà icône d'onglet, avec
  son nom et sa ligne d'unité. Le logo HdV reste dans l'en-tête, où
  l'introduction se termine.
- Quinze secondes, comme le prompt, et passables à tout instant.
- Une animation du site (CSS et SVG), pas un fichier vidéo : un fichier
  pèserait plus lourd, serait flou en grand et ne pourrait pas finir sur le
  logo de l'en-tête. Une vidéo tirée de la même animation, image par image,
  a été remise à part ; elle n'est pas dans le dépôt.

**Fait** (`components/Introduction.tsx`, section « Introduction animée » de
`globals.css`).
- Cinq temps, sur le papier du logo (#F8F4EB) :
  1. une goutte tombe dans la fiole du centre de l'emblème ; les rayons et les
     circuits en partent, des gouttes de couleur éclosent en aquarelle ;
  2. le nom du site en typographie animée : « Formation » monte et prend sa
     graisse, l'esperluette se remplit comme la fiole, « habilitation »
     bascule en place ;
  3. le mandala se peint (ruban, pétales, anneau cuivre, flèches, barres,
     hexagones), puis le logo paraît à sa place, par un diaphragme, avec un
     reflet ;
  4. le logo entier : emblème, nom « pharmacotechnie » tracé de gauche à
     droite, ligne d'unité ;
  5. l'emblème rejoint le logo de l'en-tête pendant que le papier se replie
     sur lui. Sans logo visible dans l'en-tête (téléphone de moins de 24 rem),
     il s'élève et s'efface.
- Le logo n'est ni redessiné ni recoloré (charte). Trois images sont tirées
  du fichier fourni le 18/09/2026, `pharmaco-logo.jpg`, sans autre retouche :
  - `pharmaco-embleme.webp` : carré de 692 px centré sur l'anneau cuivre,
    ramené à 640 px et détouré en disque ;
  - `pharmaco-nom.webp` et `pharmaco-unite.webp` : le nom et la ligne d'unité,
    détourés du papier. L'opacité suit l'écart au papier (#F8F4EB) et la
    couleur est corrigée d'autant. Sur le papier, le rendu est celui du
    fichier.

  Ce qui se peint avant le logo en est une évocation, relevée sur l'emblème,
  qui s'efface quand il paraît.
- Quand elle est jouée :
  - le gabarit rend l'introduction tant que le cookie `fp_intro` manque ;
  - le composant pose ce cookie à son montage (valeur « 1 », session,
    `SameSite=Lax`, `Secure` en HTTPS), si bien que recharger pendant
    l'animation ne la rejoue pas ;
  - l'état est figé au premier rendu : un rendu serveur ultérieur (action,
    navigation) ne la coupe pas.
- Elle reste toujours passable :
  - par le bouton « Passer l'introduction », premier arrêt au clavier, avec
    un anneau qui montre l'avancée ;
  - par un clic ou un toucher n'importe où, ou par la molette ;
  - par une touche. La touche frappée n'est pas perdue : sur la page de
    connexion, le premier caractère du code entre dans le champ. Échap,
    Entrée et Espace font exception : ils ne servent qu'à passer.
  - Au clavier, aller au-delà du bouton la termine. Aucun élément ne prend
    ainsi le focus sous elle (WCAG 2.2, critère 2.4.11). Un focus posé par
    programme, comme l'ouverture de la visite guidée, ne la coupe pas.
- Elle n'est jamais jouée en mouvement réduit, en contraste forcé ni à
  l'impression. En mouvement réduit, la règle générale du site ramène les
  animations à leur fin mais laisse les délais : l'écran resterait figé
  quinze secondes.
- Le décor est `aria-hidden` : une aide technique n'entend que le bouton.
- Dans un onglet ouvert en arrière-plan, l'animation attend d'être vue.
- Rien ne clignote : aucune alternance de luminance plus de trois fois par
  seconde (critère 2.3.1). Le bouton « Passer » répond au critère 2.2.2.

**Cookie et RGPD.** `fp_intro` ne porte aucune donnée personnelle : la
valeur « 1 », pour la durée de la session. C'est un traceur de
fonctionnement, de la même nature que les réglages déjà gardés sur le poste
(visite guidée, mode zone). Lecture retenue : il est exempté de consentement
au titre de l'article 82 de la loi Informatique et Libertés.
- Source : lignes directrices de la CNIL, délibération n° 2020-091 du
  17/09/2020 (Légifrance, JORFTEXT000042388179). Parmi les exemples de
  traceurs exemptés, elles citent ceux qui personnalisent l'interface.
- Le libellé exact et le paragraphe n'ont pas été relus : les sites de la
  CNIL et de Légifrance étaient injoignables depuis l'environnement de
  développement `[à vérifier]`.
- À confirmer par le DPO, avec les autres traceurs du site `[à vérifier]`.

**Limites.**
- Quinze secondes, c'est long pour un outil de travail ouvert chaque jour ;
  le rythme d'une fois par session et le bouton « Passer » l'atténuent. Une
  version courte se ferait sans reprendre le reste.
- La « session » dépend du navigateur :
  - sur iPhone (Safari), ou dans un navigateur qui rouvre ses onglets, le
    cookie de session peut vivre des jours, et l'introduction reparaît
    rarement ;
  - sur un poste partagé dont on ferme le navigateur, elle se joue à chaque
    ouverture.
- La fluidité n'a pas pu être mesurée. Dans le conteneur de développement
  (Chromium sans carte graphique, 4 cœurs), la page tourne à 10 images par
  seconde avec l'introduction comme sans elle : la mesure ne dit rien des
  postes réels. Le rendu a été contrôlé image par image. Postes du CHD
  (bureaux virtualisés, s'il y en a), iPad, iPhone `[à vérifier]`.

**Vérifié le 27/09/2026.**
- `npm run verifier` (397 tests), `npm run build`.
- Parcours de bout en bout : deux passes de 101 étapes (une de plus que la
  veille, l'introduction), sans erreur de page ni erreur serveur. En console,
  les trois lignes attendues. L'étape « introduction » part de contextes
  neufs et vérifie :
  - que l'introduction couvre la page ;
  - que la touche frappée reste dans le champ du code ;
  - le toucher du bouton sur téléphone, sans rien activer dessous ;
  - la touche Échap ;
  - la fin naturelle (animations menées à leur terme), suivie d'un clic dans
    le champ ;
  - l'absence de rejeu après rechargement ;
  - l'absence d'introduction en mouvement réduit.
- Rendu contrôlé image par image sur poste (1280 × 800) et sur téléphone
  (390 × 844, tactile). Un défaut, corrigé : les tracés non encore dessinés
  peignaient un point à leur extrémité ronde (pointillé « 1 1 » décalé
  de 1). Le pointillé est passé à « 1 2 », avec un départ à 1,02.
- Une vidéo de 15,6 s en 1920 × 1080 (H.264) a été tirée du site local,
  image par image, et remise à part.

## Introduction : un clic floute le pourtour et montre « Passer l'introduction » (27/09/2026, demande directe)

**Demande.** « En cas de clic lors de la séquence met un effet de blur tout
autour de l'écran et affiche dans le coin inférieur droit un bouton passer
l'introduction (couleur du thème) ».

**Lecture retenue, sans question posée.** Elle est à revoir sur simple demande.
- Un clic ou un toucher pendant la séquence ne la passe plus : il montre le
  moyen de la passer, et c'est le bouton qui passe. Pour le clic et le
  toucher, ceci remplace la section précédente.
- « Tout autour de l'écran » : le pourtour. Le centre, où se joue
  l'animation, reste net.
- « Affiche … un bouton » : le bouton reste caché jusque-là. Il était
  auparavant visible dès 0,4 s, en blanc translucide.
- « Couleur du thème » : le bleu HdV `--marque` (#005586) des boutons
  principaux du site, texte blanc (contraste 7,9:1). Le libellé, la place et
  l'anneau d'avancée ne changent pas ; l'anneau passe en blanc.
- Une fois montrés, le flou et le bouton restent jusqu'au vol final. Un
  second clic hors du bouton ne fait rien.

**Fait** (`components/Introduction.tsx`, section « Introduction animée » de
`globals.css`).
- Un calque `.intro-flou` recouvre la scène : flou d'arrière-plan de 10 px,
  sous un masque en ellipse, net jusqu'à 45 % du rayon et plein aux coins.
- Sur le papier uni du pourtour, un flou seul ne se verrait pas. Le calque
  porte donc aussi un voile de l'encre du logo (#1A3C43 à 12 %), sous le même
  masque.
- Un premier essai assombrissait le pourtour par un filtre de luminosité. Il
  laissait au bord de l'écran une frange claire, relevée sur les captures ;
  il a été abandonné.
- Le bouton caché a une opacité nulle, pas `visibility: hidden`. Il reste
  ainsi dans l'ordre de tabulation et lisible par une aide technique. Il ne
  capte pas le clic tant qu'il est caché : un clic dans le coin montre le
  bouton au lieu de passer à l'aveugle.
- Au clavier, le bouton paraît avec le focus (WCAG 2.2, critère 2.4.7).
  - Sur une page sans champ focalisé d'avance, Tab y mène d'abord.
  - Sur la page de connexion, le focus est déjà dans le champ du code. Une
    touche passe l'introduction et entre dans le champ, comme avant.
- Pendant le vol final, à partir de 13 s, le bouton est déjà sorti. Un clic
  passe alors directement, comme avant. Le flou sort avec le bouton, pour
  que la page arrive nette.
- Inchangés :
  - une touche, Échap ou la molette passent l'introduction ;
  - il n'y a pas d'introduction en mouvement réduit, en contraste forcé ni à
    l'impression.

**Limites.**
- Sur téléphone, passer demande deux touchers au lieu d'un.
- Le bouton caché ne se découvre que par un clic, une tabulation ou une aide
  technique. Une touche passe toujours sans lui.
- Avec VoiceOver, la première activation du bouton caché risque de seulement
  le montrer `[à vérifier]`.
- Sous une animation, le flou d'arrière-plan (`backdrop-filter`) se
  recalcule à chaque image. Il n'est actif qu'après un clic. Sa tenue n'a pas
  été mesurée sur les postes du CHD, l'iPad ni l'iPhone `[à vérifier]`.

**Vérifié le 27/09/2026.**
- `npm run verifier` (397 tests), `npm run build`.
- Parcours de bout en bout : deux passes de 101 étapes, sans erreur de page
  ni erreur serveur, avec les trois lignes de console attendues.
- L'étape « introduction » vérifie en plus :
  - le bouton caché avant le clic ;
  - après un clic : le pourtour flouté, le bouton visible en bas à droite, en
    #005586 ;
  - qu'un second clic hors du bouton ne passe pas, et que le bouton passe ;
  - le toucher sur téléphone ;
  - le focus clavier, puis Entrée ;
  - le clic pendant le vol final.
- Captures avant et après clic, sur poste (1280 × 800) et sur téléphone
  (390 × 844), à 1,5, 3,3, 5,6, 8,2, 10,3 et 12,2 s.

## Introduction : un clic ne ferme jamais (27/09/2026, question 82, choix a)

**Demande.** « Mais ne quitte pas direct », en réponse à la section
précédente. La phrase pouvait viser le clic seul, aussi la molette, ou la
façon de sortir : question 82, tranchée « À » (choix a).

**Retenu.** Un clic ou un toucher ne ferme jamais l'introduction. Pour le
vol final, ceci remplace la section précédente : à partir de 13 s, le
bouton déjà sorti, un clic ne fait rien et l'introduction finit seule, à
15 s. Inchangés : le bouton, une touche, Échap et la molette la passent,
par un fondu de 0,4 s.

**Fait** (`components/Introduction.tsx`). Le clic du vol final ne montre
pas non plus le flou ni le bouton, qui sortent à 13 s avec le vol : rien ne
change à l'écran.

**Limites.**
- Qui clique dans les deux dernières secondes pour passer n'a aucun signe
  de prise en compte : il attend la fin, 2 s au plus.
- La molette ferme toujours directement : un défilement au pavé tactile
  passe encore l'introduction (le « contre » du choix a).

**Vérifié le 27/09/2026.**
- `npm run verifier` (397 tests), `npm run build`.
- Parcours de bout en bout : deux passes de 101 étapes, sans erreur de page
  ni erreur serveur, avec les trois lignes de console attendues.
- L'étape « introduction » vérifie qu'un clic pendant le vol final ne passe
  pas, ne montre ni flou ni bouton, et que l'introduction finit seule.
  - Le cas qu'il remplace ne distinguait pas un clic qui passe de la fin
    naturelle, 1,6 s plus tard.
  - Il attend l'événement par lequel le composant apprend la sortie du
    bouton. Sans cette attente, le clic le devançait 4 fois sur 5.
- Contrôles à part, sur un serveur local : clic à 13,05 s, pendant la sortie
  du bouton ; toucher sur téléphone à 13,4 s ; clic en temps réel, sans
  avance des animations, dès la sortie du bouton. Chaque fois, rien ne
  change et l'introduction finit seule. Échap passe toujours pendant le vol
  final.

## Table de correspondance identifiant ↔ agent : un classeur hors du site (28/09/2026, question 83, choix a)

**Demande.** « Crée une table de correspondance local pour la mise en
relation du N° anonymat et des données nominatives de l'agent (conservation
en local sur réseau sécurisé) ». Le support était tranché : un fichier sur
le réseau de l'établissement, jamais sur le site (question 28, choix a).
Restait ce que le site en fait : question 83, tranchée « a ».

**Retenu.** Un classeur Excel vierge, tenu hors du site ; le site ne change
pas. Écartés : le nom affiché et prérempli par le navigateur (choix b), qui
mettait les noms entre les mains du code du site, et le classeur prérempli
des identifiants (choix c), qui multipliait les copies.

**Fait.**
- `docs/modeles/table-correspondance-agents.xlsx`, fabriqué par
  `scripts/modele-correspondance.py` (Python, openpyxl). Aucun nom dans le
  modèle : le dépôt est public.
- Feuille « Correspondance » : un titre de confidentialité, puis une ligne
  par identifiant à partir de la ligne 3.
  - Colonnes : identifiant, nom, prénom, fonction, identifiant créé le,
    créé par, remis à l'agent le, clos le. Rien d'autre : ni matricule ni
    date de naissance (minimisation, RGPD art. 5 § 1 c).
  - En-têtes figés, filtre, dates au format jj/mm/aaaa, police Arial.
- Garde-fous sur la colonne Identifiant, lignes 3 à 2000.
  - Une saisie hors du format du site est refusée : `AG-` puis trois
    chiffres au moins, sans zéro de tête au-delà, `AG-000` exclu, comme
    `lib/identifiant.ts`. Un doublon aussi.
  - Une valeur collée échappe à ce refus : la même règle la met en rouge.
- Feuille « Mode d'emploi » :
  - à quoi sert la table, où elle est rangée, qui y écrit ;
  - les gestes : création d'un identifiant, édition d'un rapport, départ ;
  - conservation, contrôle, ce qu'on n'en fait jamais, ce qu'elle ne
    contient pas, droits des agents, sauvegarde ;
  - un exemple fictif (`AG-000`, que le site ne génère jamais), l'origine du
    modèle.
- `test/modele-correspondance.test.ts` : deux feuilles, les huit colonnes
  dans l'ordre, rien sous les en-têtes, règle présente dans la validation et
  dans la mise en forme. Il échoue si une ligne remplie entre dans le
  modèle.

**Laissé à l'établissement,** marqué dans le mode d'emploi :
- `[à compléter]` le chemin du dossier et qui attribue les droits ; la note
  d'information remise avec l'identifiant.
- `[à préciser]` si les tuteurs, qui créent aussi des identifiants
  (question 27), écrivent eux-mêmes la ligne ; la périodicité du contrôle
  avec l'écran Personnel.
- `[à vérifier]` la durée de conservation du dossier d'habilitation ; la
  sauvegarde du dossier réseau, auprès du service informatique.

**Limites.**
- Tout reste à la main (le « contre » du choix a) :
  - l'identifiant se recopie à sa création ;
  - un oubli ne se voit qu'en comparant avec l'écran Personnel ;
  - le nom se ressaisit à chaque édition.
- Le classeur n'est ni chiffré ni protégé par mot de passe : sa
  confidentialité tient aux droits du dossier (question 28).
- Contrôles faits sous LibreOffice seulement. `[à vérifier]` sous Excel :
  doublon refusé à la saisie, valeur collée mise en rouge, lignes du mode
  d'emploi à leur hauteur.

**Vérifié le 28/09/2026.**
- Le classeur, ses styles et ses deux feuilles sont conformes au schéma
  SpreadsheetML de la norme ISO/IEC 29500-4:2016.
- LibreOffice 24.2 ouvre le classeur et l'exporte en PDF. Le mode d'emploi
  tient sur une page A4.
- Règle d'identifiant recalculée par LibreOffice sur 24 cas, sans écart :
  - acceptés : `AG-001`, `AG-017`, `AG-999`, `AG-1000`, `AG-12345` ;
  - refusés : `AG-000`, `AG-0017`, `AG-17`, `ag-018`, `AG-`, espaces,
    exposant, virgule, point, signe, lettre, nombre nu, doublon ;
  - une cellule vide n'est pas mise en rouge.
- Dans une copie, un doublon et un identifiant mal formé collés virent au
  rouge.
- `npm run verifier` : 401 tests, dont les 4 du modèle. Le test « vierge »
  échoue sur une copie remplie, puis repasse sur le modèle régénéré.
- Compilation et parcours de bout en bout non relancés : le site ne change
  pas.

## Dépôt d'une banque Word : sauts de ligne, « QCM . » et en-têtes « Module 1 : » (01/10/2026, demande directe)

**Demande.** Intégrer au parcours du préparateur du pool de manipulation,
niveau N2R, une banque de QCM et de QIM fournie en .docx, rangée selon les
modules 1 à 9 du classeur de formation théorique du pool : « trouver des
solutions pour intégrer ces questions ».

**Constaté** en passant le fichier dans l'analyseur du site, sans rien écrire
en base. Le fichier compte 53 questions : 31 QCM et 22 QIM, réparties dans
les modules 1, 2, 3, 4 et 6 du classeur.
- 37 seulement étaient lues.
- Les 13 questions du module 6 étaient ignorées. Chacune tient dans un seul
  paragraphe Word, ses lignes séparées par des sauts de ligne (Maj + Entrée).
  `lib/docx.ts` lisait ces sauts comme des espaces : la question devenait une
  seule ligne, sans proposition. L'aperçu le disait (« Bloc … ignoré : moins
  de deux propositions »), sans dire pourquoi.
- Quatre QCM écrits « QCM . », sans numéro, n'étaient pas reconnus. Leurs
  lignes entraient dans la question précédente :
  - leurs propositions étaient perdues, leurs extraits collés à la
    justification ;
  - le corrigé, le niveau et la description d'image de la précédente étaient
    **remplacés par les leurs, sans aucun avertissement**.

  Deux questions en sortaient avec le corrigé et le niveau d'une autre.
- Les en-têtes « Module 1 : Présentation de l'unité et organisation » étaient
  ignorés sans avertissement, l'analyseur n'attendant que « Module : … ».
  Toutes les questions allaient au module du formulaire, ou à la proposition
  d'après les mots.

**Fait.**
- `lib/docx.ts` : un saut de ligne dans un paragraphe (`<w:br/>`, `<w:cr/>`)
  commence une ligne.
- `lib/import-questions.ts` :
  - « QCM . Énoncé » ou « QIM : Énoncé », le mot-clé sans numéro, ouvre une
    question ;
  - « Module 1 : Titre » est une ligne de module (« n° », tiret ou point
    admis), relue « Module 1 — Titre ». Elle vaut pour les questions qui
    suivent, jamais pour celle qui la précède. Dans le fichier, l'en-tête du
    module 2 suit la dernière question du module 1 sans ligne vide : la règle
    des lignes « Module : » écrites dans une question l'y aurait fait passer ;
  - une sixième proposition, ou une seconde ligne « Réponses » dans une même
    question, est signalée : c'est la trace d'un en-tête manqué. La sixième
    n'est plus collée à la proposition ou à l'extrait précédents. La seconde
    ligne « Réponses » remplace encore la première, mais plus en silence.
- `lib/import-module.ts` : le début d'un titre se compare en mots entiers.
  « Module 1 — … » ne désigne pas un titre « Module 10 — … ».
- Aide « Format attendu » du dépôt : numéro facultatif, en-tête numéroté.

**Le même fichier, relu après correction** : 53 questions, cinq en-têtes de
module lus, les corrigés et les niveaux attendus. Restent, et l'aperçu les
signale :
- une QIM du module 1 sans corrigé : sa ligne « Réponses » est collée à la fin
  de l'extrait E, dans le même paragraphe ;
- six questions illustrées, dont les images sont collées dans le fichier
  Word : le site ne les lit pas (question 84).

Simulé contre neuf modules déposés, sans la base : avec les titres du
classeur, l'en-tête du module 2 reste à choisir (« moyen » dans la banque,
« moyens » dans le classeur). Avec des titres « Module 2 — Risque cytotoxique
et moyens de protection », les cinq en-têtes trouvent leur module.

**Limites.**
- Une ligne qui commence par « a) » après la cinquième proposition est
  ignorée et signalée ; elle était collée à la cinquième. Sous une ligne
  « Justification : », une telle ligne reste dans la justification, comme
  avant : c'est une justification écrite lettre par lettre.
- Un verdict « (V) » rejeté seul à la ligne par un saut de ligne n'est plus lu
  sur sa proposition : elle reste sans verdict, et l'aperçu le signale. Un
  corrigé en ligne « Réponses : » n'est pas concerné.
- Seuls QCM et QIM ouvrent une question sans numéro : « Question . » reste du
  texte.

**Relevé au passage, non traité.**
- Un module déposé sans niveau coché : son formulaire annonce « tous
  niveaux », et le tirage comme la banque le lisent ainsi. Le programme d'un
  agent, filtré par son niveau, l'écarte pourtant (`components/TableauDeBord.tsx`,
  `app/page.tsx`, `content/ordres.ts`). Le corriger changerait le programme
  des agents si de tels modules existent déjà en base : à trancher, pas
  corrigé en passant. D'ici là, cocher le niveau.
- La justification d'une question déposée est un seul texte, affiché sous la
  correction : extraits A à E, puis pièges. Chez Flore, chaque proposition
  porte la sienne, avec l'extrait de son document. Question à poser après
  la 84 : posée (question 85), tranchée le 01/10/2026, choix a — voir
  « Justification par proposition, comme dans les quiz de Flore ».

**Vérifié le 01/10/2026.**
- `npm run verifier` : 407 tests, dont 6 nouveaux :
  - un saut de ligne d'un .docx ;
  - l'en-tête numéroté ;
  - « QCM . » sans toucher à la question précédente ;
  - une question avalée, signalée ;
  - une justification lettre par lettre sous cinq propositions, gardée ;
  - l'en-tête numéroté résolu, « Module 1 » distinct de « Module 10 ».
- `npm run build`.
- Parcours de bout en bout, deux passes de 102 étapes, sans erreur de page ni
  erreur serveur ; en console, les trois lignes attendues (deux refus 403 et
  le refus d'encadrement). L'étape ajoutée (4c bis) : un en-tête « Module 1 :
  Sécurité incendie », suivi sans ligne vide, mène les deux questions au
  critère B1-05, et « QCM . » garde ses propositions. Rien n'entre en base.

## Illustrations dès le dépôt : les images du fichier Word (01/10/2026, question 84, choix a)

**Demande.** « Permettre l'ajout d'illustration d'image dès le dépôt ». Une
image n'arrivait avec un dépôt que jointe à part et nommée par une ligne
« Image : » ; celles collées dans un fichier Word étaient ignorées. Réponse
« À » : choix a.

**Fait.**
- `lib/docx.ts`, `lireDocx` : chaque image collée devient, à sa place, une
  ligne « Image : image-collee-N.png », et l'analyseur la rattache à la
  question en cours.
  - La version de repli que Word joint pour les lecteurs anciens
    (`mc:Fallback`) n'est pas comptée.
  - Un dessin sans image (forme, graphique) ne donne rien.
  - Les relations sont lues dans `word/_rels/document.xml.rels` ; une image
    liée hors du document est écartée.
- Dépôt (`actionAnalyserImport`) :
  - seules les images qu'une question garde sont enregistrées, et une seule
    fois chacune, même collées deux fois ;
  - une image de plus de 2 Mo, ou ni PNG ni JPEG, est refusée et signalée.
    Elle s'ajoute alors dans l'aperçu : le serveur ne réduit rien.
- Analyseur : une question ne porte qu'une image. La première vaut, les
  suivantes sont signalées (« … est gardée, … écartée ») ; jusque-là, la
  dernière remplaçait les précédentes sans le dire. « Image : » seule ne se
  colle plus à l'énoncé ; sans image à la suite, elle est signalée.
- Aperçu, hors schéma :
  - chaque question montre sa vignette, et « Ajouter une image »,
    « Changer l'image », « Retirer l'image » ;
  - l'image choisie est préparée sur l'appareil (2 000 px, 2 Mo, sans
    métadonnées), puis enregistrée aussitôt (`actionImageApercu`) avec la
    description lue au dépôt ;
  - l'avertissement d'image manquante tombe dès qu'une image est ajoutée ;
  - l'ajout à la banque attend la fin des envois, retient l'image de
    l'aperçu (`image-i`) et refuse une image qui n'existe plus.
- Aide « Format attendu » du dépôt.

**La banque du pool, relue.** Ses 9 images collées sont lues. Les 6
questions illustrées reçoivent leur photographie et sa description, 805 ko
au plus. Sont signalés : les 3 tableaux des plages, seconds sur leur
question, et « figure-p15-1.png », nommée sans être jointe.

**Limites.**
- Une image collée avant l'en-tête de sa question revient à la précédente,
  comme une ligne « Image : » écrite à cet endroit.
- L'image d'un schéma ne se change pas dans l'aperçu : ses légendes sont
  placées sur elle. Elle se change dans l'éditeur.
- Une image enregistrée puis écartée (retirée, changée, dépôt abandonné)
  reste orpheline, et part au nettoyage après sept jours.
- Les images du Word ne sont pas réduites ; PNG et JPEG seulement, comme
  avant.

**Vérifié le 01/10/2026.**
- `npm run verifier` : 412 tests, dont 5 nouveaux :
  - les relations d'images, sans liens externes ni graphiques ;
  - les images collées, leur ligne à sa place, la version de repli écartée ;
  - l'analyseur sur ces images : la première de chaque question, les autres
    signalées ;
  - « Image : » seule, qui ne se colle pas à l'énoncé ;
  - deux images nommées : la première vaut, et le même nom en capitales
    n'est pas une seconde image.
- `npm run build`.
- Parcours de bout en bout, deux passes de 103 étapes, sans erreur de page ni
  erreur serveur ; en console, les trois lignes attendues (deux refus 403 et
  le refus d'encadrement). L'étape ajoutée (4c ter) dépose un .docx fabriqué
  par le test : deux questions reçoivent leur image collée et la seconde image est
  signalée ; une image s'ajoute à la troisième dans l'aperçu, celle de la
  première s'y retire ; la banque garde ces choix.

## Justification par proposition, comme dans les quiz de Flore (01/10/2026, question 85, choix a)

**Demande.** « Sur les 40 questions déposées en cours de vérification, y
a-t-il bien un rattachement entre la question et la justification de la
réponse ? Sinon, prévoir toujours ce rattachement comme pour les quiz de
Flore ». Le rattachement existait, à la question entière : extraits A à E et
pièges mis bout à bout en un seul texte, sous la correction. Chez Flore,
chaque proposition porte sa justification et son extrait (`Prop.j`,
`Prop.ref`, lus dans le dépôt Quiz-Flore). Réponse « À » : choix a.

**Fait.**
- `content/justifications.ts` (pur, testé) : la justification d'une
  proposition se compose, une ligne chacun, de la justification écrite
  lettre par lettre, de l'extrait (« Extrait : « … » ») et du piège
  (« Piège : inversion. »).
- Dépôt (`lib/import-questions.ts`), QCM et QIM :
  - « Extrait B », le piège de B (« Pièges : B mauvaise attribution, … ») et
    « B. Faux : … » sous « Justification : » vont à la proposition B ;
  - ne restent à la question que la justification libre, l'extrait du
    document, et ce qui ne se range sous aucune lettre (« Pièges : aucun ») ;
  - une ligne « X. … » sous « Justification : » ne devient plus une
    proposition de plus quand la question en compte moins de cinq. « E. coli
    est… » ou « D-dimères… » y restent du texte ;
  - un JSON au schéma 3.0 garde la justification de chaque proposition et
    l'extrait de sa première référence, avec fichier et page.
- Base : la justification d'une proposition est rangée avec elle, dans
  `options`. Aucune migration.
- Elle ne part pas au navigateur avant la réponse : `sanitizeQuestion` la
  retire, comme le corrigé. Le serveur la renvoie avec la correction
  (`justificationsPropositions`), dans l'ordre des propositions.
- Correction : sous chaque proposition marquée, à l'entraînement ; en liste,
  sous chaque proposition avec son verdict attendu, en fin de test et au
  résultat. Le rapport A4 l'imprime de même.
- Aperçu du dépôt et banque (écran de vérification) : sous chaque
  proposition. La banque dit « sous chaque proposition » quand la question
  n'a plus de justification propre.
- Éditeur : un champ sous chaque proposition. Pour une question au texte
  unique, « Répartir sous les propositions » remplit ces champs depuis ce
  texte, à relire avant d'enregistrer. Le bouton ne s'offre que tant
  qu'aucune proposition n'a la sienne.

**Les 40 questions déjà déposées.** Elles gardent leur texte unique jusqu'à
ce qu'on les répartisse, une par une, au moment de leur vérification :
« Modifier », « Répartir sous les propositions », relire, enregistrer.
Rien n'est récrit en base d'office. La répartition, essayée sur le texte que
l'ancien dépôt écrivait pour les 53 questions de la banque du pool, redonne
exactement ce que donne le nouveau dépôt : 53 sur 53, extrait et piège
compris, y compris l'extrait qui contient lui-même un « ; ».

**Limites.**
- La répartition suit la forme qu'écrivait le dépôt (« A : … ; B : … » en
  fin de texte, puis « Pièges : … »). Un texte retouché à la main peut s'en
  écarter : le bouton dit alors « Rien à répartir », ou la coupe se relit
  avant l'enregistrement.
- Une justification lettre par lettre déjà fondue dans le texte unique
  (« A. Vrai… B. Faux… ») n'est pas répartie : elle reste à la question.
- Séquence, texte à trous et schéma gardent une justification unique.
- Une question dont deux propositions ont le même texte n'affiche pas la
  justification sous ses propositions, comme le marquage de la correction
  (`content/marques.ts`) : elle s'affiche alors en liste.
- Rien n'empêche de valider une question sans justification : Flore le
  bloque, ce n'était pas dans la question posée.

**Vérifié le 01/10/2026.**
- Sur la banque du pool : les 265 propositions des 53 questions reçoivent
  leur justification ; ne restent à la question que deux « Pièges : aucun ».
- `npm run verifier` : 424 tests, dont 12 nouveaux ; 8 autres suivent la
  nouvelle place des extraits et des pièges. Les nouveaux :
  - composition, pièges, répartition (forme du dépôt, extrait contenant
    « ; », lettres dans le désordre, rien à répartir) ;
  - rapprochement des justifications à la correction ;
  - la justification des propositions retirée avant l'envoi au navigateur ;
  - au dépôt : extrait et piège par lettre, piège sans lettre, justification
    lettre par lettre sous trois et cinq propositions, « E. coli » laissé en
    texte ; JSON au schéma 3.0 ;
  - au rapport : sous chaque proposition, échappée ; rien pour un résultat
    antérieur.
- `npm run build`.
- Parcours de bout en bout, deux passes de 104 étapes, sans erreur de page
  ni erreur serveur ; en console, les trois lignes attendues (deux refus 403
  et le refus d'encadrement). L'étape ajoutée (4c quater) dépose une QIM à
  extraits et piège, la retrouve en banque, la valide, vérifie que la page de
  l'évaluation ne contient pas la justification avant la réponse, puis la lit
  sous chaque proposition à la correction ; une question au texte unique s'y
  répartit dans l'éditeur, et la répartition est enregistrée.

## Module déposé sans niveau coché : proposé à tous les niveaux (01/10/2026, question 86, choix a)

**Demande.** Relevé en préparant les modules 1 à 9 du pool de manipulation :
le formulaire d'un module dit « aucun coché : tous niveaux », la liste et la
page du module disent « tous niveaux », et le tirage comme la banque le
lisent ainsi. Le programme d'un agent, filtré par son niveau, l'écartait
pourtant : un tel module n'était proposé à aucun agent qui a un niveau.
Réponse « À » : choix a.

**Fait.**
- `content/ordres.ts`, `auNiveau` : un module sans niveau coché est proposé
  à tous les niveaux. Le programme s'en sert partout où il filtre par
  niveau :
  - l'accueil et « Reprendre » (`app/page.tsx`) ;
  - le tableau de bord (`components/TableauDeBord.tsx`) ;
  - les modules d'un profil, donc l'ordonnancement (`modulesDuProfil`) ;
  - le programme d'une filière par niveau cible (`programmeParNiveau`).
- Page d'une filière : un tel module se lit « tous niveaux » ; il n'y est
  plus signalé « à aucun des niveaux de la filière ».
- Inchangé : décocher depuis la page d'une filière le dernier niveau d'un
  module reste refusé : un module déposé passerait à tous les niveaux sans
  qu'on l'ait voulu, un module du code retrouverait ceux de sa fiche. Un
  module déposé passe à tous les niveaux depuis son propre formulaire.

**À regarder avant la mise en ligne.** Un module déjà déposé sans niveau
entre au programme des agents de tous les niveaux de ses filières. La liste
des modules (`/admin/modules`) les montre : « tous niveaux » sous leur titre.
Rien n'est récrit en base.

**Vérifié le 01/10/2026.**
- `npm run verifier` : 425 tests, dont un nouveau (un module sans
  niveau dans le profil de chaque niveau, même d'un niveau qu'aucun autre
  module ne porte) ; celui du programme d'une filière le compte désormais à
  chaque niveau cible.
- `npm run build`.
- Parcours de bout en bout, deux passes de 105 étapes, sans erreur de page
  ni erreur serveur ; en console, les trois lignes attendues. L'étape
  ajoutée (12b bis) publie un module sans niveau dans la filière
  Chimiothérapie, le trouve à l'accueil aux niveaux N1b et N1c — le module
  coché N1c restant à son niveau —, puis le supprime.

## Corrigé collé au bout d'un extrait : lu au dépôt, repris par « Répartir » (01/10/2026)

**Constat.** Capture du pharmacien responsable, sur le site en ligne : la QIM 1
du module 1 du pool a ses cinq propositions à « faux », et « Réponses : A D E »
se lit dans sa justification. Dans le Word, la ligne « Réponses » est collée
au paragraphe de l'extrait E : le dépôt l'avait laissée dans l'extrait, et la
question passait sans corrigé. Relevé dès l'analyse de la banque, signalé
mais pas traité jusqu'ici. La même capture montre l'ancienne justification
d'un seul tenant : cette question a été déposée avant la question 85, et
garde son texte unique tant qu'on ne l'a pas réparti.

**Fait.**
- `content/justifications.ts`, `separerCorrigeColle` : « … » Réponses : A D E
  » au bout d'une ligne d'extrait est un corrigé collé ; il exige le
  guillemet fermant de l'extrait, une phrase de l'extrait qui parlerait de
  réponses reste du texte.
- Dépôt : ce corrigé s'applique à la question, l'extrait n'en garde rien, même
  coupé sur deux lignes, et l'aperçu le signale (« Corrigé lu au bout d'une
  ligne d'extrait… : vérifier »).
- « Répartir sous les propositions » : le corrigé sort de l'extrait et, si
  aucune case n'est cochée, coche les propositions qu'il nomme ; sinon il est
  seulement signalé, pour comparaison. Le message le dit dans les deux cas ;
  rien n'est enregistré sans « Enregistrer ».

**Sur la banque du pool.** Les 53 questions ont désormais leur corrigé ; la QIM
1 du module 1 reçoit A, D et E vraies. La répartition du texte qu'écrivait
l'ancien dépôt redonne toujours exactement le nouveau dépôt, 53 sur 53, et
rend le corrigé A D E de cette question.

**Vérifié le 01/10/2026.**
- `npm run verifier` : 428 tests, dont 3 nouveaux (corrigé collé séparé, et
  rien sans guillemet fermant ; répartition qui le rend à part ; dépôt qui
  l'applique et le signale, extrait prolongé compris).
- `npm run build`.
- Parcours de bout en bout, deux passes de 105 étapes, sans erreur de page
  ni erreur serveur ; en console, les trois lignes attendues. L'étape
  4c quater répartit désormais un texte dont le corrigé est collé au dernier
  extrait, sans case cochée : la proposition A est cochée d'après lui, et le
  reste à la réouverture.

## Rattachement des questions : les deux schémas dans le site (01/10/2026, question 87, choix a)

**Demande.** « Je ne vois pas non plus apparaître les logigrammes sur
Rattachement des questions : peux-tu le rendre plus accessible ? » Les deux
schémas n'existaient que sur une page à part, privée, hébergée hors du site.
Sur iPhone, ils étaient en plus coupés à droite ; c'est corrigé le jour même
dans cette page (version 3). Réponse « À » : choix a.

**Fait.**
- `/admin/rattachement-questions`, au sous-menu Squelette, juste après
  « Rattachement des modules ». La page montre deux schémas :
  - « Qui voit quelle question » ;
  - « Une question qui recoupe un critère : trois rangements ».
- Accès : tutorat et administration, qui déposent tous deux des questions.
  Pour le tutorat, les écrans réservés à l'administration (Rattachement des
  modules, Niveaux des questions) sont nommés sans lien.
- Le dépôt (`/admin/questions/import`) et la banque (`/admin/questions`) y
  mènent, par un lien dans leur présentation.
- Chaque schéma est dessiné deux fois : en largeur, et en colonne. Le choix
  dépend de la largeur de son cadre, pas de celle de l'écran (requête de
  conteneur, `.logigramme` dans `app/globals.css`) :
  - à partir de 920 px de cadre, le dessin large, dont les plus petits
    libellés restent alors à 10,5 px au moins à l'écran ;
  - en dessous, la colonne : volet ouvert, tablette, téléphone.
- Couleurs du site ; le lien qui décide (module coché pour des filières et
  des niveaux) est en bleu.
- Les nombres et les codes tirés de la fiche suivent le code
  (`content/habilitation.ts`) : filières, blocs, critères (53, de B1-01 à
  B7-01), niveaux N1a à N3, et le libellé de B1-01.

**Écarts avec la page à part, voulus.**
- La question portait sur les schémas. La page n'a donc ni le tableau « Où se
  règle chaque lien », ni le pas à pas du pool, ni la correspondance entre le
  classeur et la fiche, ni la lecture de la banque. En tête, une phrase de
  liens mène aux écrans de réglage. La page à part garde le reste.
- Le second schéma décrit trois rangements possibles ; il ne présente plus un
  choix à faire. L'exemple du module 3 du classeur du pool reste.

**Corrigé au passage, ici et sur la page à part (version 5).**
- L'en-tête disait « Une question ne se coche jamais pour un niveau » :
  inexact, une question peut porter des étiquettes de profil. Il dit
  désormais que c'est le module qui ouvre un niveau, et que ces étiquettes ne
  font que réserver la question, dans son module, à certaines filières ou
  certains niveaux (`content/tirage.ts`, `admiseAuProfil`). Il nomme aussi le
  tronc commun, qu'il omettait.
- Les règles « sans filière : tronc commun » et « sans niveau : tous niveaux »
  sont précisées « module déposé ». Un module du code sans case cochée garde
  les filières et les niveaux de sa fiche (`content/reglages.ts`,
  `listeConnue`).

**Limite.** Les schémas sont fixes : ils décrivent le fonctionnement du site,
pas les réglages en base. Un changement de ce qui décide qu'un agent voit une
question se reporte à la main dans `app/admin/rattachement-questions/page.tsx`.

**Vérifié le 01/10/2026.**
- `npm run verifier` : 428 tests ; aucun nouveau, la page ne calcule rien.
- `npm run build`.
- Mesures de 320 à 1 440 px de large :
  - aucun débord de la page ;
  - aucun texte hors de sa boîte, hors du dessin, ni chevauché ;
  - dessin large à 1 280 et 1 440 px, en colonne en dessous ;
  - en colonne, les plus petits libellés font 10,7 px à 390 px de large,
    et 8,6 px à 320 px.
- Parcours de bout en bout, deux passes de 107 étapes, sans erreur de page
  ni erreur serveur ; en console, les trois lignes attendues. Deux étapes
  ajoutées :
  - 12g bis : du dépôt à la page, lien du menu, deux schémas ; en largeur à
    1 280 px, en colonne à 390 px, sans débord ; lien depuis la banque ;
  - à l'étape 13, le tutorat a la page dans son menu et l'ouvre, sans lien
    vers Rattachement des modules.

## Banque de questions : l'arborescence aussi depuis les entrées de validation (01/10/2026, demande directe)

**Demande.** Capture de la banque sur iPhone, en vue Liste : « Par défaut voir
l'arborescence dans la banque de question car liste trop longue dans le
déroulé. » L'arborescence est la vue par défaut depuis le 24/09/2026 (section
« Banque de questions : arborescence repliée par défaut »), et le site en
ligne porte cette règle : la capture montre le lien « Rattachement des
questions », ajouté ce jour. Mais toute adresse qui demandait la liste
(`vue=liste`) l'ouvrait encore : trois entrées faites pour valider, gardées
alors sur la liste, et trois retours.

**Fait.** Ouvrent désormais l'arborescence, filtres gardés :
- la tuile « questions à vérifier » de la page Accès, et « Questions et
  fiches à vérifier » dans l'accès rapide ;
- « Vérifier ces questions », et les liens par module, après un dépôt ;
- « Ses questions dans la banque », sur l'analyse d'un module (Statistiques) ;
- le retour sans adresse après une création (« Écrire une question » du menu,
  Mises en situation) ou une suppression : l'arborescence réduite au module.

Sous le filtre « à vérifier », l'arbre ne garde que les branches qui ont des
questions à vérifier, ouvertes jusqu'aux modules ; chaque question reste
repliée.

**Inchangé.** La liste s'ouvre par la bascule « Liste » et s'y garde : un
geste fait dans la liste y ramène, comme les liens de la couverture affichée
au-dessus d'elle.

**Contrepartie.** Valider depuis l'arborescence demande de déplier chaque
question, d'un toucher. C'est ce que la liste évitait, et la raison pour
laquelle ces entrées l'ouvraient. Après « Valider », sous le filtre « à
vérifier », la question sort de l'arbre ; la page ne revient pas en haut.
Mesuré à 390 px de large :
- la page reste au même endroit, ce qui suivait la question remontant à sa
  place ;
- si c'était la dernière question de son module, la branche disparaît aussi,
  et la page remonte de 754 px.

**Limite, non traitée.** Sur téléphone (390 px), la présentation, la bascule
et les huit filtres empilés occupent 1 667 px avant l'arbre, soit deux écrans.
La demande ne portait que sur la vue.

**Vérifié le 01/10/2026.**
- `npm run verifier` : 428 tests ; aucun nouveau, seuls des liens changent.
- `npm run build`.
- Parcours de bout en bout, deux passes de 107 étapes, sans erreur de page
  ni erreur serveur. Contrôles ajoutés dans des étapes existantes :
  - 3 et 14a quater : une création sans adresse de retour mène à
    l'arborescence réduite au module ;
  - 4 : « Vérifier ces questions » mène à l'arborescence ;
  - 14a ter : la tuile « à vérifier » ouvre l'arborescence, filtre gardé,
    branches ouvertes jusqu'aux modules, questions repliées ; l'accès rapide
    pointe sur la même adresse ;
  - 14d sexies : « Ses questions dans la banque » mène à l'arborescence.

## Schéma « Qui voit quelle question » complet sur téléphone (01/10/2026, demande directe)

**Demande.** Capture du schéma dessiné en largeur : « L'explication de
l'arborescence sur le site n'est pas aussi complète que celle que tu avais
faite dans le rattachement du module, avec un diagramme complet du
rattachement de tous les éléments de construction du site : filière,
module, niveau, bloc, critère, question… »

**Constat.** Le dessin large porte dix éléments. Sous 920 px de cadre
(téléphone, tablette en portrait, volet ouvert), le site passait à une
version en colonne réduite à cinq cases : code d'accès, programme, module,
questions, évaluation. Il n'y avait ni métier, ni filière, ni niveau, ni
bloc, ni critère. La page à part ne passe en colonne que sous 720 px
d'écran : un téléphone en paysage y voit encore le dessin complet, mais pas
dans le site.

**Fait.**
- La version en colonne montre les dix éléments, en trois bandes :
  - profil de l'agent : métier, filière, niveau, code d'accès ;
  - ce que l'agent reçoit : programme, évaluation ;
  - contenu de formation : bloc, critère, module, question.
- Les liens portent les mêmes mots que dans le dessin large.
- Le lien qui décide (module coché pour des filières et des niveaux) monte
  en couleur le long du bord droit, jusqu'à la filière et au niveau. Un
  trait gris mène le module au programme, « si publié et coché ».
- Les règles du module déposé sans filière ou sans niveau sont écrites
  dans la case du module.
- Dans la banque, l'explication de l'arborescence renvoie au schéma :
  « Ce qui relie métier, filière, niveau, bloc, critère, module et
  question : le schéma complet. »
- La page à part reçoit la même version en colonne (version 6), avec ses
  propres libellés.

**Écart voulu.** Deux flèches du dessin large ne sont pas reprises en
colonne, faute de place : « si validée » (de la question à l'évaluation) et
« plafond de son niveau » (du code à l'évaluation). La case de l'évaluation
les dit : « questions validées, sous le plafond ».

**Vérifié le 01/10/2026.**
- `npm run verifier` : 428 tests ; aucun nouveau, la page ne calcule rien.
- `npm run build`.
- Mesures de 320 à 1 440 px de large :
  - aucun débord ;
  - aucun texte hors de sa case, hors du dessin, ni chevauché ;
  - plus petit libellé : 10,7 px à 390 px et 8,6 px à 320 px, comme
    l'ancienne version en colonne.
- Parcours de bout en bout, deux passes de 107 étapes, sans erreur de page
  ni erreur serveur. L'étape 12g bis vérifie désormais :
  - les dix éléments de la version en colonne, mêmes titres que le dessin
    large ;
  - le renvoi depuis l'arborescence de la banque.

**Corrigé au passage : l'étape du limiteur de connexion.** Une première
passe a échoué à la dernière étape (cinq codes faux d'affilée) : un envoi
n'a reçu aucune réponse. La cause était dans le parcours, pas dans le site.
- L'étape attendait une alerte déjà à l'écran depuis l'envoi précédent.
- Elle tapait donc le code suivant pendant que la page se redessinait
  encore. Ce redessin vidait le champ, et le champ requis vide n'envoyait
  rien.
- Rejouée seule : 3 échecs sur 85, chaque fois avec le champ vidé.
- Correction : chaque envoi attend que le bouton « Entrer » ne soit plus
  occupé. Rejouée seule : aucun échec sur 150.

## Deux libellés : « Comment sont rattachées les questions ? » et « Dépôt documents » (02/10/2026, demande directe)

**Demande.** « Change le libellé « rattachement des questions » en
« comment sont rattachées les questions ? ». Changer le libellé
« documents » en « Dépôt documents ». »

**Fait.**
- « Comment sont rattachées les questions ? », avec une majuscule en tête
  comme les autres entrées du menu, partout où le site nomme cette page :
  - au menu Squelette : volet, tiroir et « Aller à » de l'accès rapide, qui
    en découle ;
  - en titre de la page ;
  - dans les liens de la banque et du dépôt.
- Une espace insécable tient le « ? » avec « questions » : le libellé
  passe sur deux lignes au volet comme au tiroir, et le point
  d'interrogation ne va pas seul à la ligne.
- « Dépôt documents » au menu Modules, et dans le texte de l'écran Modules
  qui renvoie à cet écran (« ses documents depuis Dépôt documents »).

**Inchangé.**
- Les adresses (`/admin/rattachement-questions`, `/admin/documents`) : les
  favoris et les liens déjà donnés restent bons.
- Le titre de l'écran des documents, « Documents rattachés ».
- Le bouton « Documents » de chaque module, sur l'écran Modules et sur la
  fiche d'un module : il ouvre les documents de ce module, il ne nomme pas
  l'écran du menu.
- La page à part garde son titre, « Rattachement des questions ». Son
  renvoi au menu du site prend le nouveau libellé (version 7).
- Les décisions passées gardent les noms de leur époque.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 428 tests.
- `npm run build`.
- Mesures, sans débord :
  - le libellé tient sur deux lignes au volet (1 280 px) et au tiroir
    (390 px) ;
  - le titre de la page tient sur une ligne à 1 280 px et sur trois à
    390 px.
- Parcours de bout en bout, deux passes de 107 étapes, sans erreur de page
  ni erreur serveur :
  - l'étape 12g bis lit les deux libellés au menu ;
  - les étapes 12g bis et 13 attendent le nouveau titre.

## Reclassement en lot, et en-têtes « Module N — … » reconnus au dépôt (02/10/2026, question 88, choix a)

**Demande.** « Change le libellé « rattachement des questions » en
« comment sont rattachées les questions ? » et le repositionner dans les
repères. A pour la question 88. Je viens de créer le module 6, peux-tu
reclasser les questions ? »

**Constaté le même jour, en lecture seule, dans la base en ligne.**
- Le module 6 existe : « Pool de manipulation (Module 6) », publié, filière
  du pool, N2R. Un module 5 a aussi été créé.
- Les 53 questions du pool n'ont pas bougé : 22 sont toujours dans le
  mauvais module (question 88).

**Non fait : déplacer moi-même les 22.** Aucune écriture dans la base en
ligne sans « fais-le dans la base », et le site en ligne m'est
inaccessible d'ici. Le choix a les fait reclasser depuis la banque, avec
l'outil construit ci-dessous.

**Fait.**
- Sélection dans la banque, arborescence comme liste :
  - une case par question, hors de son résumé : la cocher ne déplie rien ;
  - une case par module, qui coche ses questions affichées, et se montre à
    moitié cochée si une partie seulement l'est ;
  - « Tout sélectionner » : ce que montrent les filtres ;
  - Maj + clic : une plage, dans l'ordre de la page ;
  - une question posée dans plusieurs modules a une case sous chacun : elles
    bougent ensemble, et la question compte une fois.
- Une barre en bas de l'écran, sur poste comme sur téléphone :
  - « Classer dans » un module (tout module non retiré), puis « Classer… » ;
  - l'effet est dit avant d'appliquer : nombre de questions, celles déjà en
    place, les validées qui repasseront « à vérifier », l'auteur courant ;
  - « Confirmer » ou « Annuler » ; « Désélectionner ».
- Règle de toute modification, inchangée en attendant la question 89
  (questions 12 et 74) :
  - une validée repasse « à vérifier », et celui qui classe devient son
    auteur courant ;
  - le module choisi quitte les « aussi posée dans » de la question ;
    l'ancien module n'y entre pas ;
  - une question déjà dans le module choisi n'est pas touchée.
- Serveur : tutorat et administration ; une seule transaction ; une ligne
  au journal par question déplacée (`reclassement-question` : de, vers,
  statut avant et après) ; retour sur la même vue de la banque, avec le
  bilan.
- Dépôt (`lib/import-module.ts`) : en dernier recours, un en-tête
  « Module N — … » désigne le seul module dont le titre porte « Module N »
  en mots entiers, où que ce soit ; si plusieurs titres le portent, la
  question reste à choisir. Le Word du pool, rejoué contre les titres en
  ligne : 4, 13, 13, 10 et 13 questions vers les modules 1, 2, 3, 4 et 6,
  sans rien à choisir.
- Repères : l'entrée « Comment sont rattachées les questions ? » quitte le
  sous-menu Squelette pour les Repères. Elle n'y est montrée qu'au tutorat
  et à l'administration : la page leur reste réservée, et un agent ne voit
  pas de lien qu'il ne pourrait pas ouvrir. Le surtitre de la page devient
  « Repères ».
- Les deux défauts relevés le 01/10 (question 89) :
  - « Retirer l'illustration » retire l'image d'une question existante ;
    l'enregistrement gardait l'ancienne ;
  - « Nouvelle question » ne promet plus le statut « validée », que le
    serveur refuse depuis la question 12.

**Pour reclasser les 22, une fois le site redéployé.**
1. Banque, module 3 : cocher les 9 premières, de « règles d'hygiène et de
   tenue en ZAC » à la QIM « bris de flacon sous isolateur » (la première,
   puis Maj + clic sur la neuvième) ; « Classer dans » le module 2 ;
   « Classer… », relire l'annonce, « Confirmer ».
2. Module 4 : cocher les 13 dernières, de « classes de chimiothérapies
   cytotoxiques » à « expression de la posologie » ; « Classer dans » le
   module 6.

Elles sont « à vérifier » : leur statut ne change pas. Celui qui les classe
devient leur auteur courant ; un code d'administration qui les valide
ensuite est tracé « validée par son auteur ».

**Limites.**
- La sélection repart vide à chaque nouvelle page : un filtre, « Tout
  déplier », un geste.
- Sur téléphone, sans touche Maj : une à une, ou par la case du module.
- Restent, après la question 89 : « Poser aussi dans », le niveau et le
  statut en lot (lot 1), puis le lot 2.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 433 tests, dont 5 nouveaux (reclassement :
  identifiants, plan, annonce, bilan ; dépôt : « Module N — … »).
- `npm run build`.
- Mesures à 1 280 et 390 px : la barre tient dans l'écran, sans débord ; le
  bouton de retour en haut passe au-dessus d'elle, qu'elle annonce l'effet
  ou non.
- Parcours de bout en bout, deux passes de 108 étapes, sans erreur de page
  ni erreur serveur :
  - nouvelle étape 14a ter bis : trois questions créées, une validée ;
    « Tout sélectionner », case du module, Maj + clic ; annonce lue ;
    classées dans B1-02, la validée repassée « à vérifier », trois lignes
    au journal ; le tutorat les classe à son tour depuis la liste, une
    question déjà en place laissée ; barre dans l'écran à 390 px ;
    supprimées à la fin ;
  - étape 4c ter : « Retirer l'illustration » retire l'image ;
  - étapes 12g bis et 13 : l'entrée est dans les Repères, pour
    l'administration comme pour le tutorat ;
  - étape 14c : un agent ne la voit ni au volet ni à l'accès rapide.

## Gestes en lot, recherche et filtres de la banque (02/10/2026, question 89, choix a)

**Demande.** « 89 à », « à » valant « a » (correction automatique du
téléphone). La question disait : « Sauf réserve de votre part, une réponse
vaut accord pour la suite du lot 1 et pour le lot 2. Le lot 3 attend un
choix point par point. » Aucune réserve : les lots 1 et 2 sont faits, le
lot 3 fait l'objet de la question 90.

**Règle retenue (choix a) : elle ne change pas** (questions 12 et 74).
- Classer, poser aussi dans, retirer d'un module, changer le niveau
  modifient la question : une validée repasse « à vérifier », et celui qui
  agit devient son auteur courant.
- Changer le statut est un geste de relecture : ce que font les boutons de
  chaque question, question par question, sans changer l'auteur. Valider
  exige un autre code que l'auteur courant ; l'administration valide aussi
  les siennes, tracées « validée par son auteur » ; au tutorat, la question
  est refusée, et le refus va au journal.
- Une question que le geste ne change pas n'est pas touchée.
- Écartés : le statut gardé par les gestes en lot (b), deux règles selon le
  geste (c) ; contre-arguments à la question 89.

**Fait — suite du lot 1 : les gestes en lot.**
- La barre de sélection porte cinq gestes : « Classer dans un module… »,
  « Poser aussi dans… », « Retirer d'un module… », « Niveau… »,
  « Statut… ». Sur téléphone, « Actions… » ouvre d'abord la liste des
  gestes.
- Chaque geste s'ouvre dans une fenêtre (élément `dialog` natif : Échap la
  ferme, le reste de la page attend). Elle chiffre l'effet avant
  d'appliquer :
  - questions changées et inchangées ;
  - validées qui repasseront « à vérifier » ;
  - rattachements nouveaux ;
  - refus des quatre yeux et validations par l'auteur.
  Le bouton dit « Appliquer à N questions » ; il reste inactif quand rien
  ne changerait.
- Poser aussi dans : les modules non retirés, rangés par bloc, avec une
  recherche par titre ou par code ; le module d'origine et ceux où la
  question est déjà posée sont ignorés.
- Retirer d'un module : seuls sont proposés les modules où l'une des
  questions choisies est aussi posée. Le module d'origine ne se retire pas :
  il se change par « Classer ».
- Niveau : les niveaux en vigueur (question 81) et « À préciser ».
- Statut : valider, remettre à vérifier, retirer.
- Serveur (`actionLotQuestions`, tutorat et administration) :
  - une transaction par geste, les questions verrouillées le temps du geste ;
  - une ligne au journal par question changée : `reclassement-question`,
    `rattachement-question:ajout`, `rattachement-question:retrait`,
    `niveau-question`, `statut-question:…` ;
  - une ligne par validation refusée : `statut-question:refus-quatre-yeux` ;
  - retour sur la même vue de la banque, avec le bilan.
- La case de chaque question dit ce qu'il faut pour annoncer l'effet :
  module, statut, autres modules, niveau, et si la session en est l'auteur
  courant. Le serveur recalcule tout sur la base, avec les mêmes fonctions
  (`content/lot-questions.ts`).
- Non fait : la suppression en lot. Proposée à part le 01/10 pour la
  question 88, elle ne la sert plus ; une suppression reste un geste
  d'administration, question par question.

**Fait — lot 2 : filtres et menu.**
- Recherche dans l'énoncé, les propositions et leur justification, la
  justification de la question, les mots attendus d'un schéma et
  l'identifiant ; sans casse ni accents ; tous les mots cherchés doivent y
  être.
- En vue : statut, niveau de question, module. Sous « Plus de filtres et
  tri », avec le nombre de filtres actifs :
  - dépôt : ceux dont des questions sont encore en banque, avec leur nombre,
    et « écrites dans l'éditeur, sans dépôt » ;
  - signalement ouvert ;
  - bloc, filière, niveau d'habilitation, obligatoires, statistiques ;
  - tri, dans chaque module : ordre de dépôt (par défaut), plus récentes,
    dernières modifiées, énoncé de A à Z.
- Les filtres actifs en puces : chacune retire le sien ; « Tout effacer »
  à partir de deux.
- Présentation resserrée :
  - le titre, deux actions (« Nouvelle question », « Déposer des
    questions ») et une phrase ; « Mises en situation » reste au menu ;
  - la légende de l'arborescence en deux lignes, le schéma complet en lien ;
  - la couverture de la vue Liste repliée ;
  - la bascule Liste | Arborescence à côté de « Tout sélectionner », juste
    au-dessus des questions.
- Menu Questions :
  - « À vérifier », la banque filtrée, porte désormais le compteur des
    questions et fiches à vérifier, que portait « Banque de questions » ;
  - « Signalées » n'en porte pas : Suivi › Signalements compte déjà les
    signalements ouverts, et deux chiffres pour la même file se
    contrediraient.

**Écarts à la maquette du 01/10.**
- Les filtres en vue gardent leur intitulé, et le formulaire son bouton
  « Filtrer » : la page marche sans script, comme le reste de la banque.
- Sur téléphone, statut, niveau et module restent en vue sous la
  recherche ; la maquette les rangeait sous « Filtres et tri ». Les y
  ranger aurait demandé un script ou des champs en double.
- Le tri est sous « Plus de filtres et tri », pas sur la ligne de
  sélection : il doit partir avec le formulaire.

**Limites.**
- L'écran du journal ne montre que les 300 dernières actions ; un geste sur
  53 questions en écrit 53. Le filtre du journal est au lot 3 (question 90).
- La recherche lit la banque en base ; les questions versionnées avec le
  site (`content/modules/`) n'y sont pas, comme avant.
- Le tri range les questions dans chaque module. Dans la Liste, les modules
  suivent leur première question ; dans l'Arborescence, ils gardent leur
  place.
- Les étiquettes de blocs et de profils (question 74) ne se changent pas en
  lot : elles restent dans l'éditeur.
- Une question retirée reste retirée quand un geste la modifie, comme dans
  l'éditeur.

**Les 22 questions du pool (question 88).** Rien ne change pour elles : la
règle ne joue que sur les validées, elles sont « à vérifier ». Le mode
d'emploi de la section précédente change de boutons, une fois le site
redéployé : cocher les questions, « Classer dans un module… » dans la
barre, choisir le module, relire l'effet, « Appliquer à 9 questions » (puis
à 13 pour le module 6).

**Vérifié le 02/10/2026.**
- `npm run verifier` : 441 tests, dont 8 nouveaux (gestes en lot : lecture,
  plans, annonces, bilans ; recherche et tri).
- `npm run build`.
- Parcours de bout en bout, deux passes de 108 étapes, sans erreur de page
  ni erreur serveur. L'étape 14a ter bis, refaite :
  - classer, en administration puis au tutorat ; une question déjà en
    place laissée ;
  - recherche par un mot de l'énoncé tapé en majuscules, et sa puce ;
  - poser aussi dans deux modules cherchés par leur code, Entrée
    n'appliquant pas le geste ; retirer d'un module, seuls les modules
    concernés proposés ;
  - niveau posé par l'administration, puis changé par le tutorat, qui
    devient l'auteur courant ;
  - valider en lot au tutorat : la sienne refusée, l'autre validée ;
    l'administration valide les autres, puis une des siennes, tracée
    « validée par son auteur » ; remettre à vérifier, retirer ;
  - journal : une ligne par question changée et par refus ;
  - à 390 px : « Actions… », les cinq gestes, la fenêtre dans l'écran,
    sans défilement de côté ;
  - « Plus de filtres et tri » et son nombre, puces, tri de A à Z dans
    chaque module, filtre « Dépôt », « Tout effacer », menu.
- Ailleurs dans le parcours : la couverture repliée (étape de
  l'arborescence de la banque), le compteur sur « À vérifier » (accès
  rapide).
- Mesures à 1 280 et 390 px : la barre tient sur une ligne ; la recherche
  et les listes ont le même bas ; ni la page ni la fenêtre ne débordent.

## Journal : filtres et pages (02/10/2026, question 90, choix a)

**Demande.** « À », valant « a » : du lot 3, le filtre du journal seul. Les
gestes en lot écrivent une ligne par question, et l'écran n'en montrait
que les 300 dernières.

**Fait.**
- Filtres, sur tout le journal :
  - l'action, parmi celles qui y figurent, avec leur nombre ;
  - la période, du … au …, en jours de Paris ; une période donnée à
    l'envers est remise dans l'ordre ;
  - la cible, une partie de l'identifiant (question, module, dépôt…),
    sans casse.
- Le nombre de lignes retenues ; « Tout effacer ».
- 300 lignes par page, des plus récentes aux plus anciennes ; « Lignes
  plus anciennes → » et « ← Les plus récentes ».
- Dans le tableau, une action ou une cible filtre sur elle, les autres
  filtres gardés.
- Banque de questions : un lien « Journal » sous chaque question, pour
  l'administration seule (l'écran lui est réservé), mène à ses lignes.
- L'heure affichée est celle de Paris. Elle suivait le fuseau du serveur,
  UTC chez l'hébergeur : une ligne de 00 h 30 se lisait la veille, et le
  filtre par jour l'aurait contredite.
- Rien n'est effacé ni modifié dans le journal ; l'écran lit seulement.

**Non fait** : les points 1, 2, 3, 5 et 6 du lot 3 (pages d'erreur,
filtres de Pilotage et Statistiques, en-têtes sur téléphone, repli opaque,
jetons du CSS). Pas de filtre par profil, ni d'export du journal : non
demandés.

**Corrigé au passage (banque, question 89).** « Tout sélectionner » disait
« 0 affichée » jusqu'à ce que le script de la page ait compté les cases :
le serveur donne désormais le compte dès le premier affichage. Le parcours
de bout en bout, qui l'avait lu trop tôt une fois sur sept passes, attend
ce compte, et l'effet annoncé dans la fenêtre d'un geste, au lieu de les
lire une seule fois.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 445 tests, dont 4 nouveaux (lecture des filtres et
  des jours, motif de la cible, adresses des pages).
- `npm run build`.
- Parcours de bout en bout, deux passes de 108 étapes, sans erreur de page
  ni erreur serveur. À l'étape 14a ter bis, après les gestes en lot :
  - filtre par action ; filtre par jour de Paris ; une période de 2000
    vide ; « Tout effacer » ;
  - lien « Journal » d'une question de la banque : au moins 6 lignes, toutes
    sur elle ; action et cible ensemble.
- Pages : la base du parcours n'en a qu'une (226 lignes). Mesurées sur la
  base qu'il laisse, au-delà de 300 lignes : 300 puis 4 (et 300 puis 5),
  soit le total annoncé, avec le retour aux plus récentes.
- Mesures à 1 280 et 390 px : ni la page ni le tableau ne débordent ;
  l'heure et l'action ne se coupent plus.

## Arborescences repliées, introductions courtes (02/10/2026, question 91, choix a, lot 1)

**Demande.** « À », valant « a » : l'accueil prend la forme du chemin ; les
quatre autres points suivent la proposition, en trois lots. Ce premier lot :
les arborescences repliées et les introductions d'une ou deux phrases.

**Fait — arborescences.**
- Repliées à l'arrivée, filtre actif compris :
  - banque, vue Arborescence : un filtre ne l'ouvre plus jusqu'aux modules ;
    chaque branche dit combien de questions elle montre, ce qui dit où ouvrir ;
  - couverture de la banque : ses groupes aussi ;
  - Mes modules : tous les blocs, le premier compris ; la jauge « n / N
    acquis » reste lisible sur chacun ;
  - programme d'une filière : un repli par bloc, avec son nombre de modules ;
    le tronc commun aussi, page du socle comprise ;
  - programme à la carte : chaque bloc, avec le nombre de modules choisis,
    création comprise ;
  - éditeur d'une question : « Aussi posée dans » et ses blocs, avec leurs
    nombres.
- Une branche ouverte le reste le temps de la session de l'onglet : au retour
  sur la page, après un geste ou un filtre (`components/MemoirePlis.tsx`).
  Seules les clés des branches ouvertes sont gardées, dans le stockage de
  session du navigateur : rien de nominatif, rien de transmis, oublié à la
  fermeture de l'onglet. Le choix est retenu au clic sur l'intitulé, souris
  ou clavier : retenu à l'ouverture effective, il se perdait quand on
  quittait la page aussitôt (constaté au parcours de bout en bout). Mes
  modules gardait déjà ses replis ainsi.
- Banque : « Tout replier » efface ce souvenir ; « Tout déplier » ne le touche
  pas. Les deux referment ou ouvrent désormais aussi une branche ouverte à la
  main : l'arbre est refait.
- Au retour d'un geste dans la banque, la branche du geste se rouvre, comme
  avant.
- Non touchés : le menu ; les arborescences déjà repliées (Repères,
  Rattachement des modules, Blocs et critères, Niveaux, sources d'un module) ;
  la liste « Classer dans un module », qui s'ouvre sur la recherche.
- L'éditeur d'une question ne garde pas de souvenir : son repli vaut pour la
  question ouverte.

**Fait — introductions.** Les textes proposés, sur 22 écrans : programme
(intégration et maintien), évaluation, Repères, « Comment sont rattachées
les questions ? », Pilotage, Statistiques, Rapports, Signalements, Journal,
Personnel, Déposer des questions, Modules, Documents, Filières, Niveaux,
Blocs et critères, Niveaux des questions, Rattachement des modules, Ordre,
Programmes à la carte, Barème, Signature. Codes d'accès et « Tester en
apprenant » changent de page au lot 2 : leur texte viendra avec.
- « Valider un module à l'écran ne vaut pas habilitation » reste sur le
  programme, l'évaluation et les Repères ; sur le programme, « les étapes 3 à
  6 » mène au dispositif détaillé.
- Ce qui servait au moment d'agir passe sous le champ ou le lien concerné :
  - Personnel : la correspondance entre identifiants et personnes, tenue par
    le pharmacien responsable hors du site, sous « Identifiants d'agents » ;
  - Signalements : « corrigée, elle repart à vérifier », après le lien vers
    la fiche ;
  - Documents : « un document général apparaît sur le programme des profils
    cochés », sous ces cases ;
  - Filières et Niveaux : « déjà dans la fiche, le dépôt la corrige ; sinon,
    il l'étend », sous l'identifiant d'une filière et le code d'un niveau ;
  - Ordre : l'ordre propre d'un apprenant, sous son champ ;
  - Barème : où se règle le seuil d'un module, sous le seuil par défaut ;
  - Signature : le rattachement au code d'accès, au-dessus du dépôt ;
  - Pilotage : « lu sur les rapports émis, d'ordinaire l'essai qui réussit »,
    à la fin du périmètre.
- Retirés, parce que l'écran le dit déjà ou que c'est un renvoi historique :
  les renvois aux décisions (« décision du 18/09/2026 », « question 59 »…),
  « 300 par page » (la pagination le dit), le stockage des documents (un encart
  dit s'il manque), le remplacement d'un rapport annulé (son formulaire le
  dit), la publication réservée à l'administration (dite près des boutons).
- Liens gardés : « Comment sont rattachées les questions ? » au dépôt ; une
  ligne « Modules · Rattachement des modules · Niveaux des questions » sur la
  page des rattachements.
- Page d'un module : la ligne bloc · niveau · revalidation rejoint les
  pastilles (sections, questions, seuil) ; le texte de formation n'est pas
  touché.
- Le parcours de maintien se dit en une phrase, tirée des mêmes valeurs de la
  fiche (`maintien`, `content/habilitation.ts`).

**Corrigé au passage.** Les blocs repliables des programmes (filière, à la
carte) et les groupes de la couverture n'avaient aucun signe d'ouverture :
leur intitulé, mis en ligne, perd le triangle du navigateur. Ils prennent le
« + / – » des autres replis, et le chevron de l'arborescence pour la
couverture.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 445 tests ; celui du repli de la banque dit
  désormais qu'un filtre n'ouvre plus l'arbre.
- `npm run build`.
- Parcours de bout en bout, deux passes de 109 étapes, sans erreur de page
  ni erreur serveur. Une étape nouvelle : sous un filtre, l'arbre est
  replié ; une branche ouverte le reste au retour sur la page. Adaptées :
  la tuile « à vérifier » (arbre replié), la couverture (groupes repliés),
  Mes modules (aucun bloc ouvert dans un onglet neuf, la jauge sur chacun),
  le programme d'une filière et le programme à la carte (blocs repliés),
  le seuil de l'évaluation (« Seuil 70 % »).
- Mesures sur la base laissée par le parcours, à 1 280 et 390 px :
  - banque sous filtre (« à vérifier », un module) : aucune branche
    ouverte ; chaque filière dit « n questions affichées » ; 1,6 et 2,8
    écrans de haut ;
  - la filière ouverte le reste au retour sur la page ; « Tout replier »
    l'oublie ;
  - couverture : 0 groupe ouvert sur 4 ; filière Chimiothérapie : 0 bloc
    ouvert sur 9 ; programme à la carte : 0 sur 8 ; Mes modules : 0 sur 2 ;
  - programme de l'agent : 3,5 écrans de haut sur poste (4,9 avant) et 5,3
    sur téléphone (9,2 avant) ;
  - introductions : 635 mots affichés sur les 22 écrans (la proposition en
    comptait 1 440 avant, 639 après) ; aucune page ne déborde à 390 px ;
  - page d'un module : la ligne bloc · niveau · revalidation suit les
    pastilles.

## L'accueil « le chemin » et les menus reclassés (02/10/2026, question 91, choix a, lot 2)

**Demande.** « À », valant « a » : l'accueil prend la forme du chemin. Ce
deuxième lot : la page d'accueil et les menus, textes de la proposition.

**Fait — l'accueil (`/accueil`).**
- Après la connexion, tous les profils y arrivent ; avant, l'agent arrivait
  sur le programme et la gestion sur la page des codes. Une adresse demandée
  avant la connexion reste servie. Le programme garde son adresse (`/`).
- L'agent : « Mon habilitation », les six étapes de la fiche
  (`content/habilitation.ts`), de haut en bas, chacune avec son médaillon.
  - Les étapes 1 et 2, sur le site, sont des cartes ; les étapes 3 à 6 sont
    grisées, avec leur lieu : « Au poste », « Pharmacien », « Tous les
    2 ans » (tiré de `maintien`).
  - Étape 1 : modules acquis sur modules ouvrables, une jauge, et
    « Commencer » ou « Reprendre » sur le module que désigne « Reprendre »
    au programme (même calcul, `choisirReprise`) ; tout acquis, « Mes
    modules ».
  - Étape 2 : évaluations passées et réussies ; « Reprendre l'évaluation »
    pour une évaluation laissée en plan (agent rattaché).
  - « Vous êtes ici » sur l'étape en cours ; tout acquis à l'écran, l'étape
    3 porte « Prochaine étape ».
  - En tête : filière · niveau du code, et « Six étapes ; ce site couvre les
    deux premières. Valider un module à l'écran ne vaut pas habilitation. »
    Liens : Mon programme (programme à la carte ou ordre du profil compris),
    Le dispositif, Vos données.
  - Le programme d'arrivée vient de `lib/arrivee.ts` : mêmes règles que le
    programme (programme à la carte du code, sinon socle et filière au
    niveau du code, dans l'ordre du profil ou de l'apprenant). Les deux
    fichiers se renvoient l'un à l'autre : une règle changée dans l'un se
    change dans l'autre.
- Le tutorat et l'administration : « Le circuit », six arrêts dans l'ordre
  — Déposer, Vérifier, Publier, Former, Viser, Suivre —, chacun avec son
  médaillon, une ligne, un lien sur tout l'arrêt et ses écrans voisins.
  - Les pastilles sont les comptes de « À faire », répartis par arrêt :
    Vérifier (questions et fiches à vérifier), Viser (rapports à viser,
    verdicts à arbitrer), Suivre (signalements ouverts, quiz de plus de
    24 mois). Leur somme est le total de « À faire » : un test et le
    parcours de bout en bout le vérifient.
  - Sans conservation des rapports, « Viser » reste, sans lien : « Rapport
    téléchargé, signé sur papier ».
  - Publier : le nombre de modules en brouillon ; pour le tutorat,
    « Réservé à l'administration ».
  - « À côté du circuit », ce qui n'est pas une étape : Codes d'accès,
    Squelette, Réglages (administration seule), Repères.
  - En tête : le profil et le total en attente ; en légende : les étapes 1
    et 2, le stockage des documents et la conservation des rapports, venus
    de la page des codes.
- Les tuiles de la page des codes (à vérifier, validées, signalements,
  rapports en attente de visa) sont passées dans le circuit.
- Médaillons du site, toujours légendés ; le nom lu de chaque arrêt et de
  chaque étape dit son rang (« arrêt 2 sur 6 », « étape 1 sur 6 ») et ce
  qui attend.

**Fait — menus.**
- « Accueil » en tête du volet, du tiroir et de l'accès rapide, pour tous ;
  il se lit « Le circuit » ou « Mon habilitation ». Pictogramme : une
  maison. Le titre du bandeau, « Formation & habilitation », y ramène ; le
  fil de l'administration commence par « Accueil ».
- « Équipe », nouveau sous-menu (pictogramme : deux silhouettes) : Codes
  d'accès (l'ancien Réglages › Accès) et Personnel (venu de Suivi, quand la
  conservation est active).
- « Journal » passe de Réglages à Suivi, toujours réservé à
  l'administration.
- « Tester en apprenant » passe de Questions à Modules, sur sa page
  (`/admin/essai`) ; il était une section en bas de la page des codes. La
  fin d'un test y ramène.
- « Dépôt documents » devient « Documents ». Ce libellé avait été demandé
  le matin même (décision « Deux libellés », plus haut) ; la proposition
  annonçait son changement, et elle a été retenue.
- Réglages garde Barème et Signature, réservés à l'administration ; vide
  pour le tutorat, il quitte son menu.
- Ordre des sous-menus inchangé, Équipe insérée après Suivi : Suivi,
  Équipe, Questions, Modules, Squelette, Réglages.
- Visite guidée de l'administration : l'étape « Les codes d'accès » dit où
  ils sont (sous Équipe).

**Fait — les deux pages déplacées.**
- Codes d'accès (`/admin`, adresse inchangée) : titre « Codes d'accès » ;
  « Un code ouvre un profil, pas un compte ; il n'est montré qu'une fois, à
  sa création. » La phrase propre au tutorat (« Les codes d'administration
  et de tutorat ne vous sont pas accessibles ») passe sous le choix du rôle.
  La liste s'intitule « Les codes ».
- Tester en apprenant : « Parcourez le site comme un apprenant, jusqu'au
  rapport émis : rien n'est écrit en base. Le rapport porte un numéro
  ESSAI-… et le filigrane « ESSAI — sans valeur de preuve ». » Sous le
  bouton : « Testez depuis votre propre poste : le navigateur garde ses
  repères. » Retirées de l'introduction, parce que l'écran les dit au
  moment d'agir : le signalement non transmis pendant un test (dit à
  l'apprenant test quand il signale) ; le code d'un autre tuteur pour juger
  un schéma à découvrir (le serveur refuse celui de la session et le dit).

**Inchangé.**
- Les adresses : `/`, `/admin`, `/admin/documents` ; les favoris restent
  bons. L'ancien lien `/admin#t-essai` ouvre la page des codes.
- Le bandeau, l'accès rapide et sa file « À faire », Formation, Repères,
  RGPD, Squelette (question 81), « Signalées » (question 89).

**Corrigé en cours de route.** Le trait du chemin était d'un seul tenant,
plein sur ses premiers 30 % : il dépassait au-dessus du premier médaillon
et passait au pointillé avant l'étape 2 dès que la carte de l'étape 1
grandissait (téléphone). Chaque étape trace désormais son tronçon, du centre
de son médaillon à celui du suivant : plein vers une étape du site,
pointillé ensuite.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 451 tests, dont six pour l'accueil
  (`test/accueil.test.ts`) : les six étapes alignées sur la fiche, l'étape
  en cours, la somme des pastilles égale au total de « À faire » (deux
  profils, avec et sans conservation), le visa sur papier sans
  conservation, le tutorat sans réglages, les médaillons du site.
- `npm run build`.
- Parcours de bout en bout, deux passes de 112 étapes, sans erreur de page
  ni erreur serveur.
  - Nouveau : l'accueil de chaque profil — tutorat (six arrêts, sans
    réglages, publication réservée), agent (six étapes, quatre hors du
    site, une en cours, le seul tronçon plein de l'étape 1 à l'étape 2),
    administration (total du circuit égal à celui de « À faire », « à côté
    du circuit », bandeau qui y ramène, aucun débord à 390 px).
  - Adaptés : l'arrivée après chaque connexion, la page des codes, le
    libellé « Documents », six sous-menus avec Équipe, l'accueil en tête du
    volet et du tiroir, la recherche « administration », l'arrêt
    « Vérifier » à la place de la tuile, « Tester en apprenant » sur sa page
    et la fin d'un test qui y ramène.
- Mesures sur la base laissée par le parcours, à 1 280 et 390 px :
  - accueil de l'administration : 1,1 et 2,0 écrans de haut ; 14 en
    attente (12 à vérifier, 2 à viser), comme « À faire » ;
  - accueil du tutorat : 1,1 et 1,9 écrans ; « Réservé à
    l'administration » sous Publier ; Réglages ni au menu ni à côté du
    circuit ;
  - accueil de l'agent : 1,3 et 1,6 écrans, contre 3,5 et 5,3 pour le
    programme, où il arrivait (mesure du lot 1) ; l'étape 1 en cours, son
    bouton « Commencer » ouvre le module annoncé, « Mon programme » ouvre le
    programme ;
  - le trait du chemin part du centre de chaque médaillon et arrive au
    centre du suivant, à 0 px près, aux deux largeurs ;
  - Codes d'accès : 17 mots d'introduction, 2,2 et 3,4 écrans ; Tester en
    apprenant : 32 mots, 1,0 et 1,4 écran ;
  - aucune page ne déborde à 390 px.

## La barre de filtres sur cinq listes (02/10/2026, question 91, choix a, lot 3a)

**Demande.** « À », valant « a » : la barre de la banque sur les autres
listes, écran par écran, dans l'ordre de la proposition. Ce premier volet :
Codes d'accès, Rapports, Signalements, Modules, Documents.

**Fait — la barre commune.** Celle de la banque (question 89), reprise
telle quelle et partagée (`components/BarreFiltres.tsx`) :
- une recherche, deux ou trois listes en vue, les autres sous « Plus de
  filtres », qui dit combien y sont actifs ;
- « Filtrer », et le nombre de lignes retenues : « 3 codes sur 9 » sous un
  filtre, « 9 codes » sans ;
- une puce par filtre actif, qui le retire en gardant les autres ; « Tout
  effacer » dès deux ;
- formulaire en GET : les filtres restent dans l'adresse, le retour arrière
  et un lien envoyé les retrouvent.
- Lecture des paramètres et compte dans `content/filtres.ts` ; ce que
  retient chaque liste dans `content/filtres-listes.ts` ; testés à part
  (`test/filtres.test.ts`). Une valeur inconnue dans l'adresse est ignorée,
  pas une erreur.
- Filière et niveau suivent la règle de la banque : une liste vide ne
  limite rien. Un module du tronc commun, ou sans niveau coché, concerne
  donc chaque filière et chaque niveau.

**Fait — écran par écran.**
- Codes d'accès : recherche dans le libellé ; Profil, État (actifs,
  révoqués) ; plus : filière, niveau, programme à la carte (ou aucun). La
  proposition annonçait aussi l'identifiant d'agent : un code n'en porte
  pas — il ouvre un profil, pas un compte —, la recherche lit donc le seul
  libellé. Filière et niveau d'un code se retiennent exactement : un code
  sans filière n'est pas celui d'une filière.
- Rapports : recherche d'un numéro ou d'un identifiant d'agent ; Statut —
  à arbitrer, à viser par le tuteur, à viser par le pharmacien, clos,
  annulés —, chacun avec son nombre ; Module (ceux qui ont des rapports, avec
  le leur) ; plus : période (du, au, en jours de Paris), verdict retenu. La
  barre remplace les boutons de statut.
  - « À arbitrer » : émis, score dans la bande de garde, pas encore
    arbitré ; « à viser par le tuteur » : les autres émis.
  - Recherche, module, période et statut se filtrent dans la base, avant
    le plafond des 300 plus récents ; l'étape fine et le verdict se lisent
    ensuite sur la décision enregistrée. Quand la lecture atteint le
    plafond, la barre le dit et renvoie au registre, qui les donne tous.
- Signalements : État (ouverts ; clos, traités ou rejetés), Motif (ceux des
  deux formulaires, questions et fiches), Objet (question, fiche) ; plus :
  module. Pas de recherche, comme proposé. La lecture garde son plafond de
  200, les ouverts d'abord, et la barre le dit quand il est atteint.
- Modules : recherche dans le titre, l'objectif, le critère et
  l'identifiant ; Statut, Bloc (celui du critère de la fiche prime) ; plus :
  filière, niveau.
- Documents : recherche dans le titre ; Nature, Rattachement (documents
  généraux, ou un module) ; plus : filière, niveau — le profil d'un document
  général est le sien, celui d'un document rattaché, son module. Le bouton
  « Documents » d'un module ouvre désormais la liste filtrée sur lui ; le
  dépôt reste prérempli comme avant.
- Une liste sans aucune ligne n'a pas de barre ; une liste vidée par les
  filtres le dit (« Aucun module ne correspond à ces filtres »).

**Inchangé.** Les adresses ; les formulaires de création et de dépôt,
au-dessus des listes ; la purge des rapports ; la banque et le journal, qui
ont déjà leur barre.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 460 tests, dont neuf pour la barre et les cinq
  listes (`test/filtres.test.ts`).
- `npm run build`.
- Parcours de bout en bout, deux passes de 113 étapes, sans erreur de page
  ni erreur serveur. Une étape nouvelle contrôle les cinq listes : la liste
  compte ce que dit la barre, chaque étape des rapports retient le nombre
  que son option annonce, une puce retire son filtre, « Tout effacer »
  ramène à l'adresse nue.
  - Constaté en l'écrivant : les deux rapports émis par le parcours, sur
    trois questions, tombent dans la bande de garde ; ils sont « à
    arbitrer », pas « à viser par le tuteur ». Le contrôle lit donc
    l'étape à l'écran au lieu de la supposer.
- Mesures sur la base laissée par le parcours, à 1 280 et 390 px :
  - codes : 4 ; profil « poste » et état « actifs » : 1 code sur 4 ;
  - rapports : 2, tous deux à arbitrer ; « à viser par le tuteur » : 0
    rapport sur 2 ;
  - signalements : 4 ; clos et portant sur une question : 3 sur 4 ;
  - modules déposés : 5 ; publiés : 4 sur 5 ; documents : 4 ; généraux :
    1 sur 4 ;
  - la barre fait 225 px de haut sur poste (271 avec deux puces) ; sur
    téléphone, de 277 à 402 px, jusqu'à la moitié d'un écran, comme celle
    de la banque dont elle est la copie ;
  - aucune page ne déborde à 390 px, « Plus de filtres » ouvert compris.

## La barre de filtres sur neuf autres écrans (02/10/2026, question 91, choix a, lot 3b)

**Demande.** La suite du lot 3 : la barre de la banque sur Personnel,
Programmes à la carte, Mises en situation, Rattachement des modules,
Filières, Niveaux, le programme complet des Repères, Pilotage et
Statistiques. C'est la barre du premier volet (`components/BarreFiltres.tsx`),
sans CSS nouveau. Le point 2 de la question 90 (la même barre sur Pilotage
et Statistiques) est fait par ce volet.

**Fait — écran par écran.**
- Personnel : recherche d'un identifiant d'agent, qui garde son paramètre
  et sa lecture (« ag 1 » vaut AG-001) ; Critère (ceux du répertoire),
  Verdict retenu (l'arbitrage s'il y en a un, sinon le brut). La barre
  remplace l'ancien champ « Agent » et passe sous le titre « Répertoire ».
- Programmes à la carte : recherche dans le nom, le destinataire et le
  motif ; Statut.
- Mises en situation : recherche dans le titre et la vignette ; Module
  (ceux qui ont des situations). Le paramètre `module` préremplit toujours
  la création.
- Rattachement des modules (administration) : recherche dans le code et le
  titre du critère ; Bloc, Filière, Niveau, lus tels qu'ils sont réglés —
  le réglage s'il y en a un, sinon la fiche. La liste, repliée à l'arrivée,
  s'ouvre sous un filtre : on a filtré pour voir ces modules. Son résumé
  dit alors « 8 modules sur 53 · 0 réglé(s) ».
- Filières et Niveaux : recherche (libellé, identifiant et description ;
  code, libellé et filière) ; Métier. Sous un filtre, un métier sans entrée
  retenue ne se montre pas.
- Repères, programme complet : recherche d'un code ou d'un mot (libellé et
  sous-section d'un critère, titre d'un module hors fiche) ; Bloc ;
  « Obligatoires seulement ». Un bloc sans ligne retenue disparaît ; les
  autres restent repliés, leur résumé comptant ce qui est retenu. Le
  formulaire et les puces ramènent à la section (`#programme`).
- Pilotage : Filière, Niveau, Bloc ; plus : Module, Période (« Depuis le
  début » par défaut). Le compte dit combien de modules lit le tableau : le
  module choisi l'emporte sur filière et niveau, et le bloc retient ceux
  dont le critère en relève, comme la lecture des rapports. La phrase
  « Périmètre : … » reste, sous la barre. « Appliquer » et « Tout
  afficher » deviennent « Filtrer », les puces et « Tout effacer ».
- Statistiques : Filière, Niveau, Bloc ; sous « Plus de filtres et tri »,
  comme la banque : Période, Classement. Le compte dit « 1 module évalué
  sur 2 » ; sous un filtre, un second relevé des essais, sans filtre,
  donne le total. Le classement est un tri : il a sa puce, mais ne réduit
  pas la liste, et le compte reste entier (« 2 modules évalués »).

**Corrigé en cours de route.**
- Le socle seul vaut tronc commun, comme le lit le programme
  (`appliquerReglage`) : un module réglé sur le seul « Socle transversal »
  concerne chaque filière. Le premier volet l'écartait du filtre d'une
  filière sur Documents ; Documents, Modules et Rattachement l'y retiennent.
- Sous le seul tri des Statistiques, la barre disait « 2 modules évalués
  sur 2 », comme si un filtre retenait une partie. Un champ peut désormais
  se déclarer tri (`tri` dans `content/filtres.ts`) : il garde sa puce, et
  le compte ne passe pas à « n sur N ».

**Inchangé.** Les adresses ; les formulaires de création ; les options de
Pilotage et Statistiques, « Socle transversal » compris ; la fiche d'un
module aux Statistiques, qui n'a qu'un champ, la période.

**Limite.** Sur sept écrans des deux volets, une action faite sous un
filtre ramène à la liste entière, filtre perdu : Codes d'accès (révoquer,
réactiver, supprimer, réinitialiser), Signalements (traiter, rejeter),
Personnel (clore, rouvrir, réinitialiser), Rattachement (régler, rétablir),
Filières et Niveaux (modifier, supprimer), Mises en situation (modifier,
supprimer : le module reste, la recherche non). La banque revient à sa vue,
Documents aussi après une suppression ; les autres écrans n'ont pas
d'action dans la liste. Question 92.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 464 tests, dont quatre nouveaux pour les listes de
  ce volet (`test/filtres.test.ts`) ; celui du compte vérifie aussi qu'un
  tri garde sa puce sans réduire la liste.
- `npm run build`.
- Parcours de bout en bout, deux passes de 115 étapes, sans erreur de page
  ni erreur serveur. Deux étapes nouvelles :
  - Rattachement des modules, sous l'administration (étape 12g) : la
    recherche ouvre la liste sur les modules retenus, le bloc 1 ne montre
    que des critères B1, « Tout effacer » la replie ;
  - les huit autres écrans, sous le tutorat (étape 14d octies) : la liste
    compte ce que dit la barre ; chaque verdict du Personnel, chaque statut
    des programmes, chaque métier des Filières et des Niveaux retient ses
    lignes, et leur somme refait le total ; deux mises en situation créées
    dans deux modules se séparent ; les Repères ramènent à la section,
    blocs repliés ; le Pilotage compte ses deux filtres repliés ; aux
    Statistiques, le niveau N2 écarte le module évalué en N1c, et le tri
    seul laisse le compte entier.
- Mesures sur la base laissée par le parcours, à 1 280 et 390 px :
  - Personnel : 2 lignes ; « indéterminé » : 2 sur 2. Programmes : 1 ;
    « validé » : 0 sur 1. Situations : 2 ; module ZAC : 1 sur 2.
  - Rattachement : 53 modules ; bloc 1 et N1a : 8 sur 53. Filières : 5 ;
    métier préparateur : 5 sur 5. Niveaux : 6 ; « N1 » : 3 sur 6.
  - Repères : 53 critères ou modules ; bloc 2 et obligatoires : 2 sur 53.
  - Pilotage : 58 modules ; chimiothérapie et 30 jours : 46 sur 58.
    Statistiques : 2 modules évalués ; N1c : 1 sur 2.
  - La barre fait 166 px de haut sur poste quand elle tient sur une ligne,
    225 px aux Statistiques et 257 px au Pilotage, avec « Plus de filtres »
    et, au Pilotage, la phrase du périmètre ; 46 px de plus avec des
    puces. Sur téléphone, de 218 à 357 px, et jusqu'à 466 px au Pilotage
    avec deux puces : plus de la moitié d'un écran de 844 px.
  - L'ancien formulaire du Pilotage, reconstitué sous la même CSS pour
    comparer, faisait environ 248 px sur poste et 661 à 683 px sur
    téléphone : la barre est un peu plus haute sur poste, nettement plus
    basse sur téléphone, le module et la période étant repliés.
  - Aucune page ne déborde à 390 px, « Plus de filtres » ouvert compris.

## Le circuit : sous chaque arrêt, ce qui attend (02/10/2026, demande directe)

**Demande.** « Revoir les sous-titres pour les rendre plus pertinents », sur
une photo de l'accueil de l'administration, « Le circuit ». Lu comme les
lignes sous les six arrêts.

**Constat.** La page promet en tête « ce qui attend à chaque arrêt ». Les
six lignes ne le disaient pas, et mêlaient trois registres :
- des noms d'écrans déjà en liens sous l'arrêt : « Questions, modules,
  documents », « Pilotage, signalements » ;
- des verbes qui redisaient le titre : « Arbitrer, viser, clore » ;
- un compte sans lien avec la pastille, sous une règle devenue inexacte :
  « Quatre yeux · 4 validées » sous une pastille de 53. L'administration
  valide ses propres questions depuis le 23/09/2026 (section « Validation
  d'une question par son auteur administrateur »).

« Le programme, vu par l'apprenant » décrivait un lien, pas l'arrêt. Les
pastilles de Viser et de Suivre additionnaient deux choses sans dire
lesquelles.

**Fait.** Chaque ligne dit ce qui attend à l'arrêt, avec les mots de « À
faire » : la pastille dit combien, la ligne dit quoi. Sinon, elle dit ce
qui s'y trouve. Quand rien n'attend, elle le dit en toutes lettres.

| Arrêt | Avant | Après (exemples) | Rien en attente |
|---|---|---|---|
| Déposer | Questions, modules, documents | 41 modules sans question | Chaque module a des questions |
| Vérifier | Quatre yeux · 57 validées | 10 questions et 2 fiches à vérifier · 57 validées | Rien à vérifier · 57 questions validées |
| Publier, administration | 2 modules en brouillon | 2 modules en brouillon | Aucun module en brouillon |
| Publier, tutorat | Réservé à l'administration | 2 modules en brouillon · publication par l'administration | Publication réservée à l'administration |
| Former | Le programme, vu par l'apprenant | 9 modules évaluables sur 55 | Aucun module au programme |
| Viser | Arbitrer, viser, clore | 2 rapports à viser · 1 verdict à arbitrer | Aucun rapport en attente |
| Suivre | Pilotage, signalements | 3 signalements ouverts · 4 quiz de plus de 24 mois | Aucun signalement ouvert |

Une banque vide se lit « Aucune question en banque ». Sans conservation
des rapports, Viser garde « Rapport téléchargé, signé sur papier », et
Suivre ne compte que les signalements.

Les lignes s'équilibrent sur leurs rangs (`text-wrap: balance`, comme les
titres du site) : dans une colonne étroite, un « 57 » ne reste pas seul en
fin de ligne.

**Ce que comptent les deux lignes nouvelles** (`etatModules`,
`content/accueil.ts`) :
- Module sans question : un module ni retiré ni hors parcours qui n'a
  aucune question. On compte les questions écrites dans le code et celles
  de la banque, validées ou à vérifier, y compris une question posée dans
  plusieurs modules (`comptesParModule`).
- Module évaluable :
  - il est au programme : module du code, ou module déposé publié ;
  - il a une question au moins, écrite dans le code ou validée en banque ;
  - c'est la règle du programme (`evaluable`, `app/page.tsx`).
- Quiz de plus de 24 mois : la périodicité vient de la fiche (`maintien`),
  comme au Pilotage.

**Prudence.** Si une lecture de la base échoue, la ligne ne dit pas un
compte faux :
- état des modules illisible : Déposer et Former gardent leurs anciennes
  lignes ;
- banque illisible : Vérifier donne le compte de la pastille sans le
  partager entre questions et fiches.

**Inchangé.**
- Les pastilles et leur somme, égale au total de « À faire ».
- Les titres, liens, médaillons et « À côté du circuit ».
- L'accueil de l'agent.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 468 tests. Quatre sont nouveaux pour l'accueil :
  - les six lignes, au pluriel, au singulier et quand rien n'attend ;
  - Vérifier, avec questions et fiches séparées ;
  - sans conservation ni état des modules, aucun compte inventé ;
  - l'état des modules : retirés, hors parcours, brouillons, mises en
    situation.
- `npm run build`.
- Parcours de bout en bout : deux passes de 115 étapes, sans erreur de page
  ni erreur serveur.
  - Nouveau : sur l'accueil de l'administration, les lignes de Vérifier,
    Viser et Suivre redonnent chacune le total de leur pastille. Déposer,
    Publier et Former ont la forme attendue.
  - Adapté : la ligne Publier du tutorat.
- Mesures sur la base laissée par le parcours.
  - Les six lignes : « 47 modules sans question », « 11 questions et
    1 fiche à vérifier · 19 validées », « 1 module en brouillon »,
    « 8 modules évaluables sur 57 », « 2 verdicts à arbitrer », « Aucun
    signalement ouvert ».
  - Poste (1 280 px) : deux lignes au plus par arrêt ; l'accueil fait
    1,1 écran de haut, comme au lot 2.
  - iPad (1 024 px, six colonnes étroites) : trois lignes au plus. Sans
    l'équilibrage, « 57 » restait seul sur sa ligne.
  - Téléphone (390 px) : une ou deux lignes ; 2,0 écrans de haut, comme
    au lot 2. Aucun débord.

## À compléter : les encadrés jaunes se renseignent depuis le site (02/10/2026, demande directe)

**Demande.** « Dans ma partie administration du site, rendre accessible
l'ajout des données et des références en lien avec les encadrés jaunes du
site précisant à compléter, afin de pouvoir ajuster et renseigner ces
éléments directement depuis le site. »

**Inventaire.** Quinze encadrés jaunes attendaient une donnée ou une
référence :
- la procédure de référence, en pied de chaque page, sur la page RGPD et
  sur chaque rapport. Jusqu'ici, seule la variable Render
  `PROCEDURE_HABILITATION` la portait ;
- cinq mentions de la page RGPD : responsable du traitement, contact pour
  exercer ses droits, base légale, hébergement, durée de conservation de
  référence ;
- cinq données locales du texte des deux modules rédigés : classes des
  locaux et régime de pression ; tenue, sas et circulation ; configuration
  de l'unité ; fréquence de changement des gants ; kit de déversement,
  déclaration et référent ;
- quatre documents « à rattacher » des mêmes modules : deux procédures
  internes, une fiche réflexe, une séquence vidéo.

**Fait.**
- Réglages › À compléter (`/admin/complements`), réservé à
  l'administration :
  - les quinze éléments en quatre groupes, chacun avec l'endroit où il se
    voit, ce qu'il faut fournir et un champ ;
  - « Enregistrer » et « Effacer » ; en tête, combien sont renseignés ;
  - un document à rattacher reçoit sa référence, et au choix un document
    déposé du module.
- Renseigné, un élément remplace son encadré partout où il paraît ;
  effacé, l'encadré revient. Une donnée du texte prend la place exacte de
  son marqueur, dans la phrase.
- En session d'administration, chaque encadré jaune mène à son champ. Pour
  les autres profils, il reste un simple marqueur.
- Stockage : table `parametres`, une ligne par élément (`complement:…`),
  avec qui l'a posé et quand ; 500 caractères au plus. Un document choisi
  doit être un document validé du module.
- Journal : `complement:renseigne` et `complement:efface`, avec la valeur
  d'avant et d'après.
- La procédure renseignée sur le site prime sur `PROCEDURE_HABILITATION`,
  qui n'est plus qu'un repli.
- Sur la page d'un module, le document déposé choisi pour un document à
  rattacher quitte la liste des autres documents : il ne paraît pas deux
  fois.

**Le rapport garde la procédure de son émission.** Un rapport relisait
jusqu'ici la procédure à chaque impression : changer la variable Render
réécrivait les rapports déjà émis. Elle est désormais scellée à l'émission
(`rapports.procedure_reference`) :
- vide si aucune n'était en vigueur : le rapport imprime alors
  [à compléter] ;
- un rapport émis avant cette version garde l'ancienne lecture, la
  procédure en vigueur.

**Limite.** Chaque [à préciser] d'un module rédigé est compté dans l'ordre
de lecture (clé `texte:<module>:<n>`). Si le texte d'un module change dans
le code, une donnée renseignée peut changer de place : à vérifier dans
À compléter après chaque modification d'un texte.

**Ce qui reste hors du site.**
- `MISE_EN_SERVICE` : ce n'est pas un encadré, et la date change la nature
  de toutes les pièces produites ; elle reste dans Render.
- La fiche de registre (`docs/RGPD.md`) : un document du dépôt, pas une
  page du site.
- Les valeurs saisies vivent en base, pas dans le dépôt public : une
  référence interne ne s'y publie pas (question 43).

**Inchangé.**
- Les textes des modules restent dans le code (question 10, choix a) ;
  seuls leurs marqueurs se renseignent.
- Les variables Render restent lues, en repli.
- `docs/A-COMPLETER.md` dit, élément par élément, où chacun se renseigne
  désormais ; son relevé des données locales est corrigé (cinq, et non
  deux).

**Vérifié le 02/10/2026.**
- `npm run verifier` : 473 tests, dont cinq nouveaux
  (`test/complements.test.ts`) : le catalogue, les documents à rattacher,
  les données du texte dans l'ordre de lecture et leurs libellés, les
  valeurs bornées, la préséance site > Render, la procédure scellée du
  rapport.
- `npm run build`.
- Parcours de bout en bout, deux passes de 116 étapes, sans erreur de page
  ni erreur serveur. L'étape nouvelle :
  - renseigne la procédure, une mention RGPD, une donnée du texte et un
    document à rattacher, et les retrouve au pied, sur la page RGPD et sur
    le module ;
  - vérifie qu'un rapport émis avant garde « procédure [à compléter] » ;
  - vérifie que la donnée suivante du texte reste un encadré qui mène à son
    champ ;
  - refuse la page au tutorat, trouve les gestes au journal, efface, et
    les encadrés reviennent.
- Mesures sur la base laissée par le parcours : aucun débord à 1 280 ni à
  390 px. La page À compléter fait 5,9 écrans de haut sur poste et 8,9 sur
  téléphone, quinze formulaires compris. Pour l'administration, tous les
  encadrés de la page RGPD (7) et de la page du module ZAC (5) sont des
  liens vers leur champ.

## Garder le filtre après une action (02/10/2026, question 92, choix a)

**Question.** Sur les listes filtrées (question 91, lot 3), une action faite
sous un filtre ramenait à la liste entière. Choix a : ces actions reviennent
à la liste filtrée, comme la banque ; une création ramène à la liste
entière, où paraît ce qu'on vient de créer.

**Fait.**
- Chaque liste écrit son adresse filtrée dans les formulaires de ses lignes
  (champ `liste`, `adresseDuFiltre`). L'action y revient, son message
  ajouté aux filtres (`retourListe`, `content/filtres.ts`).
- L'adresse reçue n'est suivie que si c'est celle de la liste, au chemin
  près. Sinon, retour à la liste entière : une autre page, une autre origine
  ou une adresse de plus de 1 200 caractères n'y mènent jamais.
- Les refus (confirmation fausse, champ manquant, élément inconnu)
  reviennent aussi à la liste filtrée, avec leur message.

| Écran | Actions qui gardent le filtre |
|---|---|
| Codes d'accès | Réinitialiser, Supprimer ; les refus de Révoquer |
| Signalements | Clore — traité, Rejeter |
| Personnel | Clore, Rouvrir, Réinitialiser (code personnel) |
| Rattachement des modules | Régler, Rétablir la fiche |
| Filières | Enregistrer (Modifier), Supprimer le dépôt |
| Niveaux | Enregistrer (Modifier), Supprimer le dépôt |
| Mises en situation | Enregistrer (Modifier), Supprimer |
| Modules | Publier, Repasser en brouillon, Retirer, Supprimer |

Mises en situation : une modification fixait jusqu'ici le module de la
situation en filtre et perdait la recherche. Elle revient désormais à la
liste telle qu'elle était.

**Deux écarts avec la question posée.**
- Révoquer et Réactiver gardaient déjà le filtre : sans redirection, la
  page se recharge sur place (constaté sur le serveur de test avant
  correction). Seuls leurs refus le perdaient. Ils restent sur place.
- Modules manquait à l'inventaire de la question : Publier, Repasser en
  brouillon, Retirer et Supprimer perdaient aussi le filtre. Traité de
  même, au titre du choix a.

**Inchangé.**
- Les créations. Un code d'accès, un identifiant d'agent ou un niveau
  ajouté ramène à la liste entière. Une filière ajoutée s'ouvre sur sa
  page. Une mise en situation créée ramène à la liste de son module, où
  elle paraît.
- Depuis la page d'une filière ou d'un module, on revient à cette page.
- La banque et Documents, qui revenaient déjà à leur vue.
- La purge des rapports : geste de page, qui ne lit pas le filtre.

**Vérifié le 02/10/2026.**
- Avant correction, sur le serveur de test : Révoquer puis Réactiver sous
  `?q=…&profil=poste` gardaient l'adresse filtrée.
- `npm run verifier` : 474 tests, dont un nouveau (`test/filtres.test.ts`) :
  l'adresse écrite par la liste, le retour avec son message, et chaque
  adresse étrangère ramenée à la liste entière (autre page, chemin voisin,
  autre origine, adresse trop longue, champ absent).
- `npm run build`.
- Parcours de bout en bout : deux passes de 117 étapes, sans erreur de page
  ni erreur serveur. L'étape nouvelle fait, sous un filtre, au moins une
  action sur chacun des huit écrans et vérifie l'adresse de retour ; la
  création d'un code ramène à la liste entière ; chaque geste est défait.

## Les logos ramènent à l'accueil (02/10/2026, demande directe)

**Demande.** « La possibilité de retour à l'accueil par clic sur les logos
en haut de page. »

**Fait.**
- À gauche, les logos Hôpitaux de Vendée et Pharmacotechnie forment un lien
  vers l'accueil du profil (`/accueil`), comme le titre du site.
- Sur téléphone, le titre quitte l'en-tête (section « Audit d'affichage :
  PC, iPad, iPhone ») : ce lien y devient le seul retour à l'accueil de
  l'en-tête.
  C'est donc un vrai lien, atteint au clavier, nommé par les deux logos
  puis « accueil », mot réservé aux lecteurs d'écran.
- À droite, le monogramme P, décoratif, ramène aussi à l'accueil, au clic
  seulement. Il est hors de la tabulation et tu aux lecteurs d'écran : le
  premier logo et le titre y mènent déjà. Il n'est affiché qu'au-dessus de
  62 rem.
- Les logos ne changent ni de taille ni de couleur (« jamais recolorés ni
  déformés ») ; au survol, le pointeur signale le lien.

**Coût.** Sur poste et tablette, un arrêt de tabulation de plus en tête de
page : les logos, puis le titre. Sans ce lien, le téléphone n'avait aucun
retour à l'accueil dans l'en-tête.

**Suite.** La barre de recherche demandée avec les logos : question 93,
tranchée le même jour (section suivante).

**Vérifié le 02/10/2026.**
- Parcours de bout en bout, même chaîne :
  - depuis Personnel, le lien nommé « Hôpitaux de Vendée … — accueil »
    mène à l'accueil ;
  - depuis Signalements, le monogramme aussi ; il est hors tabulation et
    tu au lecteur d'écran ;
  - à 390 px, titre masqué, les logos ramènent à l'accueil, sans débord.
- Mesure, sous le code d'administration d'essai : l'en-tête tient sur une
  ligne, 77 px de haut sur poste (comme au 19/09/2026) et 61 px sur
  téléphone.

## La barre de recherche de l'en-tête (02/10/2026, question 93, choix b)

**Question.** « Ajoute une barre de recherche rapide en haut » : que
cherche-t-elle ? Choix b : les écrans seulement. C'est la recherche de
l'Accès rapide, mise en vue dans l'en-tête.

**Fait.**
- Dans l'en-tête, après le titre, une barre « Rechercher un écran… »
  (`BarreRecherche`, `components/Menu.tsx`), après la connexion seulement.
  - Un clic ouvre l'Accès rapide, curseur dans sa recherche, même sur écran
    tactile.
  - Au clavier, une lettre tapée sur la barre ouvre le panneau déjà filtré,
    et la frappe continue dans le panneau. « / », Entrée et Espace
    l'ouvrent sans filtre. Ctrl, ⌘, Alt et AltGr n'entrent pas dans la
    recherche (`caractereDeRecherche`, `content/acces-rapide.ts`).
  - Échap rend le focus à la barre. Ouvert au hamburger, le panneau le
    rend au hamburger, comme avant.
- La barre trouve ce que trouve le panneau : les écrans du menu, « À
  faire » et « Reprendre ». Aucun contenu (§ 3.4 de `ACCES-RAPIDE.md`).
- C'est un bouton qui a l'allure d'un champ, pas un second champ. Le
  panneau, boîte de dialogue modale, prend le focus : un champ hors de lui
  laisserait le curseur dehors. Écart avec l'énoncé de l'option b
  (« taper dans l'en-tête ») : à la souris, on tape dans le panneau, ouvert
  au clic.

**Sa forme suit la place.** La barre ne prend que l'espace que l'en-tête
laisse libre, et jamais plus : elle ne le fait pas passer sur deux lignes,
quel que soit le libellé du profil. Sous 44 px de place (52 en mode zone),
rien ; puis une loupe ; un champ dès 14 rem (224 px), jusqu'à 20 rem. Sur
téléphone (40 rem et moins), rien : la recherche y reste celle du bouton
Menu.

Mesuré sur le serveur de test, profils d'administration, de tutorat et de
poste, avec et sans mode zone :

| Largeur | Forme | Exemple |
|---|---|---|
| 390 px | rien | téléphone |
| 641 et 700 px | loupe | en-tête déjà sur deux lignes avant la barre ; inchangé |
| 744 et 768 px | rien | iPad mini en portrait |
| 800 à 900 px | loupe | iPad en portrait (810, 820, 834 px) |
| 950 et 991 px | champ | |
| 992 à 1 180 px | loupe ; champ dès 1 180 px pour le tutorat et le poste | portable 1 024 px, iPad en paysage (1 080 px) |
| 1 194 px et plus | champ, de 210 à 320 px | iPad Pro en paysage, portables 1 280 px et plus |

- Le monogramme P, décoratif, cède sa place à la loupe de 992 à 1 055 px :
  avec lui, il manquait de 20 à 50 px à 992–1 044 px. Avant la connexion,
  sans barre, il reste.
- En-tête inchangé partout : 77 px de haut (61 sur téléphone), aucun
  débord.
- Libellé de profil de 48 caractères : l'en-tête passait déjà sur deux
  lignes de 992 à 1 100 px, avec ou sans la barre (mesuré). La barre y
  prend la place libre de la première ligne.

**Coût.** Un arrêt de tabulation de plus dans l'en-tête, entre le titre et
« Mode zone ».

**À vérifier sur un iPad.** Au toucher de la loupe, le clavier virtuel
doit s'ouvrir. Vérifié en émulation tactile dans Chromium seulement, pas
dans Safari iOS `[à vérifier]`.

**Inchangé.** Le bouton Menu, `Ctrl+K` / `⌘K` et « / » ; le panneau, son
contenu et sa recherche.

**Vérifié le 02/10/2026.**
- Un défaut trouvé et corrigé avant envoi : tapé vite sur la barre,
  « journ » arrivait « ourn » dans le panneau. Le filtre initial, posé
  après l'ouverture, était écrasé par la lettre suivante. Il est désormais
  posé dans le même rendu que l'ouverture : trois essais sur trois intacts
  à la vitesse de frappe maximale du robot de test.
- `npm run verifier` : 475 tests, dont un nouveau
  (`test/acces-rapide.test.ts`) : les touches qui entrent dans la
  recherche, celles qui n'y entrent pas (commandes, raccourcis, AltGr,
  espace, « / »).
- `npm run build`.
- Parcours de bout en bout : deux passes de 118 étapes, sans erreur de page
  ni erreur serveur. L'étape nouvelle vérifie :
  - à 1 280 px, le champ ; le clic qui place le curseur dans la recherche
    du panneau ; Échap qui rend le focus à la barre ;
  - « journ » tapé sur la barre, qui ne montre que « Journal », puis
    Entrée qui y mène ;
  - le hamburger, qui reprend son focus comme avant ;
  - à 1 024 et 820 px, une loupe de 44 px, en-tête de 77 px, aucun débord,
    monogramme masqué ;
  - à 390 px, aucune barre, en-tête de 61 px.
- Émulation tactile à 820 px : la loupe vise le champ du panneau, le
  hamburger le panneau, comme avant.

## L'interrupteur de la vue apprenant (02/10/2026, question 94, choix a)

**Question.** « Peux-tu créer pour les administrateurs la possibilité
d'avoir une vue apprenant avec un accès rapide en haut à gauche pour
basculer rapidement avec un interrupteur d'une vue à l'autre ? » Où placer
l'interrupteur ? Choix a : en haut du volet de gauche sur poste ; sous
62 rem, où le volet n'existe pas, en tête de l'Accès rapide.

**Fait.**
- Un interrupteur « Vue apprenant » (`role="switch"`,
  `components/InterrupteurVue.tsx`), réservé à l'administration.
  - Sur poste, en haut du volet, au-dessus de l'Accueil. Éteint dans la
    vue d'administration ; allumé dans la vue apprenant, aux couleurs du
    bandeau « Mode test ».
  - Sous 62 rem, dans la ligne du titre de l'Accès rapide, entre le titre
    et la croix. Un clic ferme le panneau : on vient voir l'autre vue.
- Il entre dans le mode test existant et en sort : « Utilisateur test »,
  bandeau en tête de page, rien d'enregistré (`actionBasculerVue`,
  `app/actions-essai.ts` ; règle pure `basculerVue`, `lib/essai.ts`).
- Chaque vue reprend sa page. La session garde la page quittée de chaque
  côté (champ `vues`, `lib/auth.ts`).
  - Premier passage : le programme (« / »), profil à choisir à l'écran.
  - Le profil de l'apprenant (filière, niveau) est gardé au retour : celui
    que montre « Composer le programme » s'il est à l'écran, sinon celui de
    l'adresse (page d'un module), sinon celui du test. Il rouvre le test
    suivant comme un profil choisi d'avance : choisi une fois.
  - On reprend la page, pas l'endroit de la page : elle est gardée sans
    son ancre, et la vue d'arrivée s'affiche depuis le haut.
- Le tutorat n'a pas d'interrupteur. « Tester en apprenant » reste, pour
  tous, la façon de lancer un test sur un profil précis.
- « Terminer le test » ramène là d'où le test est parti : la page du test,
  comme avant, ou la page d'administration quittée par l'interrupteur. Il
  ne garde pas la page de l'apprenant : seul l'interrupteur la connaît.

**Sûreté.**
- Rien en base, journal compris, comme pour le test.
- Les pages gardées sont des adresses du site seulement
  (`adresseDuSite`) : ni `//hôte`, ni `/\hôte`, ni caractère hors de
  l'ASCII imprimable. Au-delà de 600 caractères, seul le chemin est gardé :
  la session est un cookie.
- Un profil gardé que le référentiel ne connaît plus redevient « à choisir
  à l'écran ».
- Basculer ne prolonge pas la session : ouverture et échéance restent
  celles de la connexion. Un code révoqué ferme la session dans l'une
  comme dans l'autre vue.

**Un comportement de Next contourné.** Next rend la redirection d'une
action serveur au formulaire qui l'a envoyée, sous forme d'erreur. Si ce
formulaire est encore affiché après la bascule, Next la rattrape à la
racine et reconstruit toute la page : en-tête, volet, page, pied. Le focus
est alors perdu, les menus se referment, et la mémoire de la session de
formation (les évaluations faites dans la vue apprenant) revient à son
état de départ. L'interrupteur est affiché dans les deux vues : c'était le
cas, constaté le 02/10/2026.

Le formulaire porte donc une clé par vue. Remplacé avec la vue, il ne
reçoit plus rien, comme le formulaire de « Terminer le test », qui
disparaît avec le bandeau. Par ce chemin, Next n'applique ni l'ancre ni le
retour en haut de page. L'interrupteur remet la page en haut et, s'il
avait le focus dans le volet, le reprend.

**Coût.**
- Sur poste, une ligne de 32 px en tête du volet, pour l'administration
  seulement.
- Sous 62 rem, deux gestes : Menu, puis l'interrupteur. Aucune hauteur
  prise à « Aller à » : la ligne du titre garde ses 54 px, et la cible de
  44 px (52 en mode zone) se loge dans son blanc. À 320 px de large, le
  libellé passe sur deux lignes.
- Un arrêt de tabulation de plus, dans le volet et dans le panneau.

**Vérifié le 02/10/2026.**
- Deux défauts trouvés et corrigés avant envoi : la page reconstruite à
  chaque bascule (ci-dessus) ; la vue d'arrivée affichée au défilement de
  la vue quittée, sans retour en haut.
- `npm run verifier` : 479 tests, dont 4 nouveaux (`test/essai.test.ts`) :
  - adresses refusées, ou réduites à leur chemin ;
  - aller-retour : page gardée sans son ancre, profil choisi à l'écran
    puis rouvert ;
  - profil de l'adresse, sinon celui du test ;
  - profil disparu du référentiel ; ni le tutorat ni un poste.
- `npm run build`.
- Parcours de bout en bout : deux passes de 118 étapes, sans erreur de
  page ni erreur serveur. L'étape du mode test vérifie en plus :
  - à 1 280 px, l'aller depuis une page d'administration défilée : le
    programme affiché depuis le haut, le volet de l'apprenant, « Utilisateur
    test » ;
  - le retour à la page d'administration quittée, filtre compris, le focus
    resté sur l'interrupteur ; puis le profil choisi à l'écran, retrouvé ;
  - les Repères repris tels quels ; un double clic qui ne bascule qu'une
    fois ;
  - à 390 px, l'interrupteur dans la ligne du titre de l'Accès rapide :
    ligne de 54 px, cible de 44 px, aucun débord ; un clic qui ferme le
    panneau et bascule ;
  - à 1 280 px, le panneau sans interrupteur, la tabulation enfermée ;
  - le tutorat, sans interrupteur dans l'une ou l'autre de ses vues ;
  - la base identique avant et après, table par table et séquence par
    séquence, bascules comprises.
- Mesures sur le serveur de test, ligne du titre de l'Accès rapide :
  54 px avec ou sans l'interrupteur, à 320, 360, 390, 768 et 991 px, en
  mode zone aussi. Libellé sur une ligne dès 360 px, sur deux à 320 px. La
  cible répond sur toute sa hauteur ; en mode zone, ses 2 derniers pixels
  cèdent au champ de recherche, qui la suit.
- Limite constatée en test : un défilement animé encore en cours au
  moment de la bascule (moins d'une demi-seconde) se poursuit dans Chromium
  après la remise en haut. Le parcours défile donc sans animation avant de
  basculer. Sans effet attendu à l'usage `[à vérifier sur iPad]`.

## Les codes d'accès nommés par leur type de profil (02/10/2026, question 95, choix a)

**Question.** « Interdire la création d'un code agent déjà donné et imposer
un format suivant le type de profil pharmacien - préparateur - OPQ -
ASH … ». « Code agent » désignait deux objets. Choix a : les codes d'accès.
Les identifiants d'agents (AG-001…) étaient déjà uniques et jamais
redonnés (question 6) ; ils ne changent pas.

**Fait.**
- Créer un code (Équipe › Codes d'accès) : le champ « Libellé du profil »
  disparaît. On choisit le type de profil dans une liste fermée
  (Pharmacien, Préparateur, OPQ, ASH, `TYPES_CODE`, `lib/codes.ts`), et le
  site nomme le code TYPE-n : PHARMACIEN-0, PHARMACIEN-1, PREPARATEUR-0…
  Le nom s'affiche avec le code, à la création. Rôle, filière, niveau et
  programme à la carte se choisissent comme avant.
- Le numéro est le premier jamais donné pour ce type, à partir de 0. La
  table `numeros_codes` garde le dernier numéro donné : supprimer un code
  ne libère pas le sien, le journal désignant un code par son libellé. Le
  numéro passe aussi tout nom déjà au format du type dans `acces`, casse
  ignorée : un code renommé dans la base n'est pas redoublé.
- Deux créations simultanées ne reçoivent pas le même numéro : la ligne du
  compteur reste verrouillée jusqu'à l'insertion du code (`creerAcces`,
  une transaction).
- Un type hors de la liste, même forgé dans la page, est refusé par le
  serveur. Rien n'est créé ; message « Choisissez le type de profil dans
  la liste ».
- La liste des codes suit l'ordre des numéros : PHARMACIEN-2 avant
  PHARMACIEN-10. L'ordre alphabétique d'avant plaçait 10 avant 2.

**Écart assumé.** Le libellé d'un code dit désormais une fonction. La
question 29 tenait la fonction hors de la table des agents. Le code reste
un profil, pas une personne, et l'identifiant d'agent ne porte toujours
aucune fonction. Un type qui ne compte qu'une ou deux personnes en désigne
presque une : c'est le « Contre » de la question 96.

**Inchangé.**
- Les codes déjà créés gardent leur libellé. Seul un renommage dans la
  base les met au format, et le compteur en tient compte.
- Le code d'amorçage « Administrateur initial » (`ADMIN_INITIAL`), créé
  par le site quand aucun administrateur actif n'existe. Il ne passe pas
  par le formulaire et se révoque dès les premiers codes créés.
- Réinitialiser un code garde son nom : même code, nouveau secret.
- Le type ne restreint ni la filière ni le niveau proposés.

**Limite.** La liste des types est celle de la demande. Son « … » est la
question 96 ; d'ici là, aucun autre type ne se crée.

**Vérifié le 02/10/2026.**
- `creerAcces` sur une base PostgreSQL 16 neuve :
  - les deux premiers codes d'un type reçoivent 0 puis 1 ;
  - le 1 supprimé, le code suivant reçoit 2 ;
  - un nom ASH-7 déjà en base fait donner ASH-8, et opq-4 fait donner OPQ-5 ;
  - 25 créations simultanées reçoivent 0 à 24, sans doublon ni trou ;
  - onze codes du même type sont listés dans l'ordre des numéros.
- `npm run verifier` : 483 tests, dont 4 nouveaux (`test/codes.test.ts`) :
  - la liste fermée ;
  - le refus de tout type hors liste : casse, espaces, nom complet, valeur
    non textuelle ;
  - le nom TYPE-n ;
  - le motif, qui relit les noms au format, et eux seuls.
- `npm run build`.
- Parcours de bout en bout : deux passes de 118 étapes, sans erreur de
  page ni erreur serveur. Les cinq créations de code passent par le type,
  et le parcours vérifie :
  - aucun champ libre, les quatre types dans l'ordre, type exigé ;
  - le premier code tuteur nommé PREPARATEUR-0, le suivant PREPARATEUR-1,
    le premier OPQ OPQ-0 ;
  - ASH-0 supprimé, le code ASH suivant nommé ASH-1 ;
  - un type forgé refusé, sans code créé.
- Captures du formulaire à 1 280 et 390 px, sans débordement horizontal.
  La légende du type sortait en gras (`.champ > span`) : elle est passée de
  `span` à `small` après la chaîne. `verifier`, `build` et captures
  relancés ; le parcours ne l'a pas été pour ce seul changement de balise.

## Le type INTERNE (02/10/2026, question 96, choix a)

**Question.** La liste des types de la question 95 reprenait la demande,
« pharmacien - préparateur - OPQ - ASH … », dont le « … » restait ouvert.
Choix a : ajouter INTERNE.

**Fait.** INTERNE (« Interne ») rejoint la liste, après Pharmacien :
PHARMACIEN, INTERNE, PREPARATEUR, OPQ, ASH (`TYPES_CODE`, `lib/codes.ts`).
Ses codes se nomment INTERNE-0, INTERNE-1…, numérotés comme les autres. Les
internes changent chaque semestre : leurs codes se retrouvent d'une
recherche « INTERNE » et se révoquent ensemble.

**Écartés.**
- Garder les quatre (b) : en fin de semestre, rien ne distinguait dans la
  liste les codes d'internes.
- Ajouter aussi CADRE et ETUDIANT (c) : un type qui ne compte qu'une ou
  deux personnes désigne presque quelqu'un.

**Inchangé.** Le type ne restreint ni le rôle, ni la filière, ni le niveau.
Les niveaux d'un interne restent ceux de la fiche commune « Pharmacien /
interne » (PH-). Le rôle est la question 97.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 483 tests ; ceux de `test/codes.test.ts` attendent
  la liste à cinq types et reçoivent INTERNE.
- `npm run build`.
- Parcours de bout en bout : deux passes de 118 étapes, sans erreur de
  page ni erreur serveur ; le formulaire propose les cinq types, dans cet
  ordre.

## L'administration réservée au type Pharmacien (02/10/2026, question 97, choix a)

**Question.** Tout code d'administration porte le visa « pharmacien
responsable », la signature, l'annulation et la purge (question 9). La
question 9 laissait à la procédure interne le soin de réserver ces codes au
pharmacien responsable et à son suppléant, le site ne connaissant pas la
fonction. Le type de profil (questions 95 et 96) la lui donne. Choix a :
l'administration seulement pour le type PHARMACIEN.

**Fait.**
- Le serveur refuse un code d'administration d'un autre type
  (`typeAdmisPour`, `lib/codes.ts`, appelé par `actionCreerCode`). Rien
  n'est créé ; message « Un code d'administration est de type
  Pharmacien… ».
- La légende du type le dit à l'administration, seule à pouvoir créer ces
  codes.
- Tutorat et poste restent ouverts à tous les types.

**Écartés.**
- PHARMACIEN et INTERNE (b) : un code d'administration d'interne
  signerait les rapports clos comme pharmacien responsable.
- Aucune restriction (c) : rien n'arrêtait un code d'administration ASH.

**Limites.**
- Le type dit « pharmacien », pas « pharmacien responsable ou
  suppléant » : la procédure interne garde cette part de la question 9.
- Les codes déjà créés et le code d'amorçage « Administrateur initial »
  ne passent pas par cette règle, qui ne vaut qu'à la création.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 484 tests, dont un nouveau (`test/codes.test.ts`) :
  chaque type face à chaque rôle, PHARMACIEN seul admis à l'administration.
- `npm run build`.
- Parcours de bout en bout : deux passes de 118 étapes, sans erreur de
  page ni erreur serveur. Un code d'administration de type OPQ y est
  refusé, message affiché, aucun code créé.

## Un code de poste suit le métier de son type (02/10/2026, question 98, choix a)

**Question.** Filières et niveaux appartiennent au métier de leur fiche
d'habilitation. Le type de profil (questions 95 et 96) n'y était pas
relié : un code de poste OPQ pouvait ouvrir le programme N1a d'un
préparateur. Choix a : pour les codes de poste, le type fixe le métier.

**Fait.**
- Chaque type a son métier (`METIER_DU_TYPE`, `lib/codes.ts`) :
  Préparateur → préparateur en pharmacie ; Pharmacien et Interne →
  pharmacien / interne ; OPQ → aide en pharmacie ; ASH → agent
  d'entretien.
- Le serveur refuse un code de poste dont la filière ou le niveau est d'un
  autre métier, ou inconnu du référentiel (`profilAdmisPour`, appelé par
  `actionCreerCode`). Rien n'est créé ; message « Un code de poste prend la
  filière et le niveau du métier de son type ». « Toutes » et « Tous »
  restent permis.
- Le formulaire range filières et niveaux par métier, un groupe par
  métier, et une légende dit le métier de chaque type.
- Tutorat et administration restent libres : un pharmacien peut être
  tuteur de préparateurs.

**Écartés.**
- Relier seulement Préparateur, Pharmacien et Interne (b) : un code de
  poste OPQ ou ASH pouvait encore ouvrir le programme d'un autre métier.
- Ne rien relier (c).

**Limites.**
- Le choix a vaut correspondance : OPQ ↔ aide en pharmacie, ASH ↔ agent
  d'entretien. Si l'unité en décide autrement, `METIER_DU_TYPE` se corrige
  en une ligne.
- Le programme à la carte n'a pas de métier : il reste au choix de qui
  crée le code.
- La règle ne vaut qu'à la création : les codes déjà créés ne sont pas
  repris.

**Vérifié le 02/10/2026.**
- `npm run verifier` : 486 tests, dont deux nouveaux (`test/codes.test.ts`) :
  - chaque type a le métier d'une fiche ;
  - les combinaisons de rôle, de filière et de niveau, profil inconnu
    compris.
- `npm run build`.
- Parcours de bout en bout : deux passes de 118 étapes, sans erreur de
  page ni erreur serveur. Il vérifie :
  - un code de poste OPQ sur le niveau N1a du préparateur, refusé sans code
    créé ;
  - un code de poste OPQ sur la filière et le niveau AP-N1 de l'aide en
    pharmacie, créé et nommé OPQ-0 (les refus d'avant n'ont pris aucun
    numéro), puis révoqué ;
  - le code témoin du niveau T9, de la filière stérilisation du
    préparateur, nommé PREPARATEUR-2 ;
  - les niveaux rangés sous le libellé de leur métier.

## Le tableau de bord des sessions Claude Code, rangé dans le dépôt (04/10/2026, demande directe)

**Demande.** Un tableau de bord « de voiture » dans la fenêtre de Claude
Code : saturation du contexte, conseil de compacter ou de préparer un
changement de conversation, plan simple des tâches, modèle et effort
conseillés avant chaque analyse, sous-agents utiles, boutons cliquables.
Le 04/10/2026, le garder pour les conversations suivantes : choix a, le
ranger dans le dépôt. Écartés : b, le garder pour une seule session ; c,
une archive à installer sur le poste.

**Fait.**
- Le mod est rangé dans `.claude/skills/tableau-de-bord/`. Claude Code
  charge de lui-même une extension placée dans `.claude/skills/<nom>` d'un
  projet (référence de création des mods livrée avec Claude Code 2.1.289),
  pourvu que l'espace de travail soit de confiance.
- Il ouvre le panneau « Tableau de bord » (commande `/tableau`) : jauge du
  contexte, voyants, consigne, boutons Compacter et Préparer le relais, à
  confirmer d'un second appui. Le panneau montre aussi le conseil de modèle
  et d'effort, appliqué d'un bouton, les sous-agents à lancer, l'itinéraire
  et un aide-mémoire. Une ligne au-dessus de la saisie reprend la jauge.
- Le site n'en dépend pas : l'application n'importe rien de ce dossier,
  `tsc --listFilesOnly` n'en liste aucun fichier et les tests du site ne
  lisent que `test/`.
- ESLint lisait le dossier et lui appliquait les règles de React : cinq
  erreurs (clés d'itération, apostrophe). Le JSX du mod n'est pas du React :
  `.claude/**` rejoint `docs/**` et `e2e/**` parmi les fichiers ignorés
  (`eslint.config.mjs`).
- Les types que Claude Code dépose à chaque chargement
  (`.claude-plugin/types/`) restent hors du dépôt (`.gitignore`) : ils
  suivent la version de l'outil et listent les connecteurs du compte.
- Dépôt public : ni le code ni les tests ne portent d'identifiant de modèle
  avec sa version ; les exemples des tests sont des gabarits. Restent les
  noms de famille que prend la commande `/model`.

**Coût.**
- Chaque session ouverte sur ce dépôt reçoit la consigne du mod dans son
  prompt système, et un outil de plus.
- La poussée relance un déploiement Render sans rien changer au site.

**À vérifier.** Le chargement à l'ouverture d'une nouvelle session en
ligne : la commande `/tableau` doit y répondre. Sinon, `/reload-plugins`
relit le dossier. Hors session, `claude plugin list` reconnaît le dossier
mais l'écarte tant que l'espace de travail n'est pas de confiance.

**Vérifié le 04/10/2026.**
- `claude plugin validate` : réussi ; seul avertissement, le manifeste ne
  nomme pas d'auteur.
- `claude plugin test`, sur la copie du dépôt : 17 tests réussis, aucun
  échec. Ils couvrent le panneau sur terminal, bureau, VS Code et
  téléphone, le bandeau, le compactage confirmé en deux appuis, le conseil
  appliqué par `/model` puis `/effort`, et le refus d'un conseil hors
  cadre.
- Types du mod, en mode strict : sans erreur.
- `npm run verifier` : types, ESLint et 486 tests unitaires.
- `npm run build`.
- Parcours de bout en bout non relancé : aucun fichier du site n'a changé,
  hors `eslint.config.mjs`.

## Un code de poste relié à un identifiant d'agent (05/10/2026, question 99, choix a)

**Question.** Un premier code de poste de préparateur et un premier
identifiant d'agent venaient d'être créés : faut-il les relier ? Ils étaient
séparés (questions 6 et 11) ; le lien se faisait à chaque session, dans
« Ma progression », par l'identifiant et le code personnel.

**Choix a.** Un code de poste peut porter l'identifiant de l'agent à qui il
est remis. Connecté par ce code, l'agent ne saisit plus que son code
personnel, choisi par lui la première fois. Un code non relié reste partagé,
comme avant. Écartés : b, le même lien sans code personnel (qui détient le
code compose sous l'identité de l'agent, y compris l'administrateur qui l'a
généré) ; c, ne rien relier.

**Fait.**
- Base : `acces.agent_id`, vide pour un code partagé. Seul un code de poste
  se relie, et seulement à un identifiant actif : la règle est pure
  (`lib/liaison.ts`) et redite dans la requête (`relierAcces`).
- Codes d'accès :
  - la case « Créer l'identifiant d'agent suivant et le relier à ce code »
    crée l'identifiant dans la même transaction que le code ;
  - la carte d'un code de poste dit « relié à AG-… » ; « Relier à un
    agent… » le relie, change l'agent ou le délie (panneau bleu, pas la
    couleur d'un acte irréversible) ;
  - un code de tutorat ou d'administration est refusé, à la création comme à
    la liaison, et le refus est au journal (`liaison-code-refusee`).
- Journal : `liaison-code`, `deliaison-code` ; `agent:creation` quand
  l'identifiant naît avec le code.
- Connexion par un code relié :
  - l'accueil « Mon habilitation » et « Ma progression » nomment
    l'identifiant et ne demandent que le code personnel, ou le font choisir
    la première fois ;
  - le serveur déduit l'identifiant du code. Un autre, glissé dans le
    formulaire, est refusé avant toute vérification de code, et le refus est
    au journal (`progression:rattachement-refuse`) ;
  - un rattachement posé pour un autre agent, ou avant la liaison, ne compte
    plus sous ce code (`rattachement()`).
- Personnel : colonne « Code de poste », les codes reliés à l'identifiant,
  sinon « partagé ». Le message de création renvoie à Codes d'accès.
- Le code personnel reste le seul secret de l'agent : l'administrateur, qui
  a généré le code de poste, ne le connaît pas.
- README, `RGPD.md` et la page « Vos données » citent le lien entre code et
  identifiant, sans nom.

**Coût.**
- Le code personnel reste à saisir à chaque session.
- Un code relié ne doit servir qu'à son agent ; sur un poste partagé, chacun
  garde le rattachement par identifiant.
- Au déploiement, la colonne `agent_id` s'ajoute à la table des codes, vide
  pour les codes existants : rien n'est relié d'office. Un code existant se
  relie depuis sa carte.

**Suite.** La même réponse demandait que les modules de formation soient
reliés par le formateur ou l'administrateur : question 100.

**Vérifié le 05/10/2026.**
- `npm run verifier` : types, ESLint, 491 tests dont cinq nouveaux
  (`test/liaison.test.ts`).
- `npm run build`.
- Parcours de bout en bout : deux passes de 119 étapes, sans erreur de page
  ni erreur serveur. L'étape ajoutée vérifie :
  - un code de tutorat coché « relier » refusé, sans code créé ;
  - un code de poste créé relié à l'identifiant suivant, qu'on retrouve sur
    sa carte et dans Personnel ;
  - à la première connexion par ce code, l'accueil ne demande aucun
    identifiant et fait choisir le code personnel ;
  - dans « Ma progression », un autre identifiant glissé dans le formulaire
    est refusé, puis le bon code personnel rattache l'agent ;
  - au retour, seul le code personnel est demandé ;
  - un code existant relié depuis sa carte, une requête forgée sur un code de
    tutorat refusée, puis le code délié.
- Serveur d'essai, profil pm · N2R :
  - captures de l'accueil (première connexion, puis retour) ;
  - captures de la carte du code et de Personnel ;
  - téléphone à 390 px, sans débordement ;
  - identifiant forgé (AG-002, puis une saisie illisible) refusé et
    journalisé. Le même identifiant écrit autrement (« ag 4 ») est admis :
    vérifié par le test unitaire seulement.

## Le profil d'un code de poste, fixé par son code (05/10/2026, demande directe)

**Demande.** « Un utilisateur non tuteur et non administrateur ne doit avoir
accès qu'à sa progression et ses données, pas d'accès à la gestion des
modules. » Elle précise la demande d'où vient la question 100 : que les
modules de formation soient reliés par le formateur ou l'administrateur.

**Constat.**
- Les écrans et les actions d'administration refusaient déjà un code de
  poste : la coque `/admin` le renvoie à la connexion, chaque action serveur
  revérifie le rôle, les exports répondent 403. Recensé action par action.
- En revanche, un code de poste composait lui-même son programme :
  - « Composer le programme » lui faisait choisir filière et niveau ;
  - l'adresse d'une page (`?filiere=…&niveau=…`, `?programme=…`) en
    faisait autant ;
  - l'écran d'évaluation lui laissait choisir le niveau cible du tirage, et
    le serveur prenait celui qu'envoyait la page ;
  - le choix des parcours lui montrait les programmes à la carte des autres
    codes, avec leur destinataire et le motif de l'écart à la fiche.
- Sous un code relié à un agent (question 99) mais pas encore rattaché, un
  rapport s'émettait sous n'importe quel identifiant actif saisi.

**Fait.**
- Règle pure `lib/profil-impose.ts` : un code de poste reçoit le profil de
  son code ; le tutorat, l'administration, le mode test et le site sans base
  choisissent encore le leur.
- Programme (`/`), pour un code de poste :
  - la carte « Mon programme » montre la filière et le niveau du code, sans
    sélecteur ; l'adresse ne les change pas ;
  - le programme à la carte est celui du code, et lui seul ; ceux des autres
    codes ne sont plus proposés ;
  - les documents généraux envoyés à la page sont ceux du profil.
- Page d'un module et page d'évaluation : profil et programme du code ;
  l'adresse ne garde que le parcours.
- Évaluation : le niveau cible est montré, « celui de votre code d'accès »,
  sans choix ; `/api/evaluation` reprend le niveau et la filière du code,
  quoi qu'envoie la page.
- Menu : plus d'entrée « Composer le programme » pour un code de poste. Sa
  visite guidée dit « Votre programme ».
- Rapport émis sous un code relié, sans rattachement : seul l'identifiant du
  code est accepté (`identifiantARattacher`, question 99).

**Inchangé.**
- Le tutorat et l'administration composent encore n'importe quel profil,
  pour voir ce que voit un agent ; le mode test aussi.
- Le choix Intégration / Maintien d'habilitation reste à l'agent : le code
  ne porte pas de parcours.
- Un code de poste ouvre encore tout module publié par son lien (Repères ›
  Programme complet, adresse) et peut l'évaluer, au niveau de son code :
  question 101 — fermé depuis, choix b (section suivante).
- Sous un code partagé, un rapport s'émet toujours sous l'identifiant saisi,
  sans preuve (questions 6 et 11) ; le visa du tuteur reste le contrôle.

**Coût.**
- Un code ne se modifie pas : changer la filière ou le niveau d'un agent
  demande un nouveau code de poste au nouveau profil, relié au même
  identifiant. Sa progression, attachée à l'identifiant, suit.
- Une évaluation commencée avant ce changement, à un autre niveau que celui
  du code, peut être refusée à la correction (tirage non conforme) : elle se
  recommence.
- Un code sans filière n'ouvre que le socle ; un code sans niveau, tous les
  niveaux.

**Suite.** Question 101 : un code de poste peut-il encore ouvrir et évaluer
un module hors de son programme ? La question 100 est précisée par cette
demande (voir son entrée).

**Vérifié le 05/10/2026.**
- `npm run verifier` : types, ESLint, 497 tests dont six nouveaux
  (`test/profil-impose.test.ts`, `test/tutoriel.test.ts`).
- `npm run build`.
- Parcours de bout en bout : deux passes de 120 étapes, sans erreur de page
  ni erreur serveur. L'étape ajoutée vérifie :
  - pour l'administration, les sélecteurs, le niveau de l'adresse et le
    programme à la carte validé, proposé ;
  - pour un code de poste chimiothérapie · N1c : aucune sélection, ni au
    programme ni à l'évaluation, et plus d'entrée « Composer le programme » ;
  - une adresse forgée (niveau N2, programme d'un autre code) ignorée ;
  - une correction demandée au niveau N3 scellée au niveau N1c du code ;
  - sous ce code relié, non rattaché, un rapport refusé sous un autre
    identifiant, puis émis sous celui du code.
- Serveur d'essai, code de poste chimiothérapie · N2 : captures de la carte
  « Mon programme » et du niveau cible, au bureau et sur téléphone à 390 px,
  sans débordement ni erreur de page.

## Les modules d'un code de poste réservés à son programme (05/10/2026, question 101, choix b)

**Question.** Un code de poste ne composait plus son programme, mais
ouvrait encore tout module publié par son lien (Repères › Programme
complet, une adresse) et pouvait l'évaluer : fallait-il le fermer ?

**Choix b.** Tout est réservé au programme du code : hors de ce programme,
la page d'un module, ses documents et son évaluation sont refusés ; le
Programme complet des Repères reste lisible, sans liens pour un code de
poste. Écartés : a, la lecture libre et l'évaluation réservée ; c, ne rien
fermer de plus.

**Le programme d'un code de poste** (`lib/programme-poste.ts`, lu une fois
par requête) : son programme à la carte s'il est validé ; sinon, la fiche à
son profil — le socle puis la filière du code, à son niveau, sur les deux
parcours. Sans niveau, tous les niveaux ; sans filière, le socle seul. C'est
ce que montre « Mes modules ». Règles pures dans `lib/profil-impose.ts`
(`modulesDuCode`, `profilConnu`, `fichierOuvert`), testées.

**Fait.** Hors de son programme, pour un code de poste :
- page d'un module et page d'évaluation : « Ce module n'est pas à votre
  programme », avec un lien vers ses modules ; rien du module n'est servi,
  hormis son titre ;
- correction (`/api/evaluation`), traces de progression (`/api/progression`)
  et signalements (`/api/signalement`) : refus 403 ;
- émission d'un rapport : refusée ;
- document déposé (`/api/fichiers`) : refus 403, sauf pour un document validé
  rattaché à un module ouvert, ou un document général de son profil.

Liens, pour un code de poste :
- Repères › Programme complet : plus aucun lien de module ;
- page d'un module : précédent et suivant pris dans son programme
  (« Parcours : Mon programme ») ;
- accueil, programme et Accès rapide : une évaluation laissée en plan, ou une
  lecture repérée sur l'appareil, peut-être par un autre agent, ne se
  reprend que dans son programme ;
- « Mes modules » ne reçoit plus les modules des autres filières ni des
  autres niveaux.

Le tutorat, l'administration et le mode test ne sont pas concernés.

**Coût.**
- Un code n'ouvre que les modules cochés à son niveau, ou sans niveau coché
  (question 86). Un module du socle coché N1a seulement est donc fermé à un
  code N1c ou N2R. Pour le rouvrir à ces niveaux, cochez-les aussi : dans
  Squelette › Rattachement des modules pour un module du site, sur la fiche
  du module pour un module déposé ; ou donnez au code un programme à la
  carte.
- Un agent ne lit plus d'avance les modules du niveau suivant : son tuteur
  lui remet le code du nouveau profil (un code ne se modifie pas).
- Le programme se recalcule à chaque page d'un code de poste : quelques
  lectures en base de plus.

**Limite.** Les images des questions restent servies à toute session
ouverte : leur adresse, aléatoire, n'est révélée que par une évaluation, que
le module fermé n'ouvre plus.

**Vérifié le 05/10/2026.**
- `npm run verifier` : types, ESLint, 501 tests dont quatre nouveaux
  (`test/profil-impose.test.ts`).
- `npm run build`.
- Parcours de bout en bout : deux passes de 120 étapes, sans erreur de page
  ni erreur serveur. L'étape du profil imposé, passée au code chimiothérapie
  · N1a dont le programme contient le socle, vérifie en plus :
  - pour le module déposé coché N1c : page et évaluation refusées, aucun
    document, correction 403, document refusé (l'administration l'ouvre) ;
  - une fois l'agent rattaché, trace refusée sur ce module, acceptée dans son
    programme ;
  - sur un module ouvert, son document servi et tous les liens de module dans
    son programme ;
  - Repères sans liens de module pour le poste, avec liens pour
    l'administration.
- Serveur d'essai, code chimiothérapie · N1a : un module coché N1c refusé
  (page, évaluation, correction 403), un module ouvert corrigé, « Parcours :
  Mon programme » ; captures de la page de refus au bureau et sur téléphone à
  390 px, sans débordement ni erreur de page.

## Un module ne s'ouvre à l'apprenant qu'avec des questions (05/10/2026, demande directe)

**Demande.** « Ne donne accès au module proposé que si il existe des
questions pour ce module. »

**Lecture retenue, à la lettre.** Un module a des questions s'il en compte au
moins une validée : du site (`content/modules/`), d'une mise en situation ou
de la banque, rattachements « aussi posée dans » compris (question 74). Une
question à vérifier ne compte pas : aucun tirage ne la pose. La règle vaut
pour l'apprenant : code de poste, mode test, visiteur du site sans base. Le
tutorat et l'administration, qui gèrent les modules, ouvrent tout. Le mode
test s'y plie, pour montrer ce que verra l'apprenant. Une lecture plus stricte
(les seules questions que l'agent peut recevoir) a été écartée : question
102, choix a, le 05/10/2026.

**Fait.** Pour l'apprenant, un module sans question :
- reste visible dans « Mes modules », grisé, sans lien, marqué « Pas encore
  ouvert » ; son badge, dans la barre du parcours, ne s'ouvre pas ;
- a sa page et sa page d'évaluation fermées : « Ce module n'est pas encore
  ouvert », avec un lien vers ses modules ; rien du module n'est servi,
  hormis son titre ;
- n'est jamais proposé : ni par « Reprendre ma formation » ou le chemin de
  l'accueil, ni comme précédent ou suivant sur la page d'un module, ni comme
  module suivant en fin de test. Une lecture repérée sur l'appareil ne s'y
  reprend pas.

Pour un code de poste, le serveur refuse aussi le document du module, la
correction, les traces et les signalements (403, motif « sans question
validée »). Règles pures dans `lib/profil-impose.ts` (`accesLibre`,
`aDesQuestions`, `motifFermeture`, `refusDuPoste`), `content/tableau.ts`
(`ouvrable`) et `content/parcours.ts` (`voisins`), testées.

**Inchangé.**
- Le tutorat et l'administration ouvrent tout module. Sur la page d'un
  module sans question, une ligne leur dit qu'il est fermé aux apprenants tant
  qu'aucune question n'est validée.
- Un rapport s'émet encore pour un module qui a perdu ses questions depuis
  l'évaluation : la règle ferme l'accès au module, pas la preuve scellée d'une
  évaluation passée.
- Le programme d'un code de poste (question 101) : un module sans question y
  figure toujours, visible.

**Coût.**
- Un module rédigé sans question, ouvert jusqu'ici en « Lecture seule », ne se
  lit plus : son texte attend ses questions. Il s'ouvre dès qu'une question
  est validée.
- Une lecture de plus en base par page d'apprenant, faite une fois par
  requête : le compte des questions validées par module.

**Limites.**
- Une question validée ouvre le module même si elle vise d'autres profils
  (étiquettes de filière ou de niveau, plafond du niveau cible) : l'évaluation
  peut alors n'avoir rien à poser à cet agent. Limite acceptée (question 102,
  choix a) : l'écran de réglage de l'évaluation compte, pour l'agent, les
  questions admises à son niveau cible et celles étiquetées pour d'autres
  profils.
- Une question au signalement ouvert compte encore : un module dont toutes
  les questions sont signalées reste ouvert, sans question à tirer jusqu'à la
  clôture des signalements.
- En mode test, la page et l'évaluation se ferment, pas le document du
  module : le testeur, du tutorat ou de l'administration, y a accès de toute
  façon.

**Vérifié le 05/10/2026.**
- `npm run verifier` : types, ESLint, 509 tests dont huit nouveaux
  (`test/profil-impose.test.ts`, `test/tableau.test.ts`,
  `test/parcours.test.ts`).
- `npm run build`.
- Parcours de bout en bout : deux passes de 120 étapes, sans erreur de page
  ni erreur serveur. L'étape du profil imposé publie un module rédigé sans
  question, coché N1a, avec un document, et vérifie :
  - administration : page ouverte, mention « Fermé aux apprenants », carte
    ouverte, document servi ;
  - mode test au même profil : carte visible sans lien, page fermée ;
  - code chimiothérapie · N1a : carte visible, « Pas encore ouvert », sans
    lien ; page et évaluation fermées ; document refusé (403) ; trace refusée
    (403, motif « sans question validée ») ;
  - sur chaque module ouvert de ce code, aucun lien vers un module fermé.
- Un premier lancement avait échoué sur deux étapes étrangères au
  changement (retrait d'une question après la décision ; introduction au
  toucher) : deux courses du test, sans erreur de l'application. Les deux
  lancements suivants, dont le dernier sur le code livré, sont passés en
  entier.
- Serveur d'essai, code chimiothérapie · N1a : « Reprendre » et le chemin de
  l'accueil proposent un module qui a des questions ; captures de la carte et
  de la page fermée au bureau et sur téléphone à 390 px, sans débordement ni
  erreur de page.

## Pastilles « correct » / « incorrect » au corrigé (05/10/2026, demande directe)

**Demande.** « Lors de la correction mettre mieux en évidence les éléments
corrects et incorrects avec des pastilles de couleur « correct »
« incorrect » », capture du corrigé sur téléphone à l'appui : chaque
proposition y était suivie de « (attendue) » en petit gris.

**Lecture retenue.** La pastille dit ce qu'est la proposition : « correct »
sur une proposition attendue (QCM, QIM en cases) ou vraie (QIM),
« incorrect » sur les autres. Elle ne juge pas la réponse de l'apprenant, qui
se lit à sa case cochée ou à « Votre réponse ».

**Fait.**
- Corrigé complet (résultat d'évaluation, fin d'entraînement) : chaque
  proposition d'un QCM ou d'une QIM est listée, ouverte par sa pastille —
  verte « ✓ correct », rouge « ✗ incorrect » — puis suivie de sa
  justification quand elle en a une. Jusqu'ici, seules les propositions
  justifiées étaient listées, suivies de « (attendue) », « (non attendue) »,
  « (vraie) » ou « (fausse) » en petit gris.
- Entraînement, sous la question (QCM, QIM en cases) : la pastille remplace
  « ✓ attendue » et « ✗ non attendue », et s'ajoute aux propositions laissées
  de côté, qui n'avaient pas de marque. Le fond de la ligne garde le verdict
  de la case : vert pour une attendue, rouge pour un choix erroné.
- Fond plein, texte blanc (6,5:1 sur le vert, 7,9:1 sur le rouge), même
  largeur pour les deux pastilles. Le mot porte le sens ; la couleur et la
  coche le doublent. Règle pure `pastille` dans `content/marques.ts`, testée.

**Inchangé.**
- QIM jugée en Vrai/Faux, sous la question : chaque ligne garde « Vous : … ·
  Attendu : … » sur le fond de son verdict. Une pastille « incorrect » sur
  une proposition fausse, que l'apprenant a justement jugée fausse, se lirait
  comme une erreur de sa part.
- « Votre réponse / Attendu » en tête du corrigé ; les schémas, séquences et
  textes à trous.
- Le rapport garde « (attendue) », « (non attendue) », « (vraie) » ou
  « (fausse) » après chaque proposition justifiée.

**Coût.** Le corrigé d'un QCM ou d'une QIM sans justification par
proposition s'allonge de la liste de ses propositions, que la ligne
« Attendu » redit en partie.

**Limite.** Au corrigé complet, deux propositions de même texte prennent la
même pastille : le navigateur ne reçoit que le texte des attendues. Sous la
question, le marquage est alors abandonné, comme avant.

**Vérifié le 05/10/2026.**
- `npm run verifier` : types, ESLint, 510 tests dont un nouveau
  (`test/marques.test.ts`).
- `npm run build`.
- Parcours de bout en bout : deux passes de 121 étapes, sans erreur de page
  ni erreur serveur. Contrôlés :
  - QIM jugée en Vrai/Faux à l'entraînement : aucune pastille sous la
    question ; au corrigé de fin d'entraînement, pastille verte « correct »
    puis rouge « incorrect » en tête de ligne, justification dessous ;
  - QCM à l'entraînement : une pastille sur chaque option, cochée ou non ;
  - résultat d'une évaluation de huit QCM et une QIM sans justification par
    proposition : toutes les propositions listées, chacune avec la pastille
    de son corrigé.
- Serveur d'essai : captures au bureau et sur téléphone à 390 px, sans
  débordement ni erreur de page ; les deux pastilles font 104 px de large.

## Le parcours d'un agent, composé sur sa fiche (05/10/2026, question 103, choix a)

**Demande.** « Faire en sorte que depuis la vue équipe en sélection de
l'agent on puisse sélectionner une sélection de module réalisable par l'agent
et autorisé par sa cible pour décrire un parcours par défaut de réalisation
sur cette vue organisation du parcours sur le même en utilisant les icônes de
module. Possibilité pour l'agent de les faire dans un ordre différent mais le
rendre accessible ou inaccessible par le tuteur ou l'admin et organiser une
séquence préférentiel », deux captures de téléphone à l'appui : l'Accès
rapide (Équipe › Codes d'accès, Personnel) et l'accueil « Le circuit » avec
ses médaillons.

**Lecture retenue.** Sur la fiche de l'agent (Équipe › Personnel), le tutorat
ou l'administration cochent, parmi les modules que son code de poste lui
ouvre (sa filière à son niveau, ou son programme à la carte — question 101),
ceux de son parcours, et les rangent ; l'ordre est conseillé à l'agent, qui
peut faire les modules autrement. « Le rendre accessible ou inaccessible »
est un verrou par module (question 103, choix a) : le tutorat ferme ou
rouvre chaque module du parcours ; fermé, il se voit, grisé, et ne s'ouvre
pas tant qu'il n'est pas rouvert. Un module du programme du code que le
parcours ne nomme pas ne lui est plus proposé. Le parcours passe avant le
programme à la carte du code et avant les ordres de profil (questions 55 et
56) ; sans parcours fixé, rien ne change. Écartés : l'interrupteur « ordre
libre / ordre imposé » (b), qui ne permettait pas de retenir un seul module
et supposait une évaluation réussie pour ouvrir le suivant ; les deux
mécanismes à la fois (c).

**Ce qui est fait.**
- Table `parcours_agent` : un parcours par identifiant — identifiants des
  modules dans l'ordre conseillé, modules tenus fermés, qui l'a fixé et
  quand ; supprimé avec l'identifiant, purgé avec la progression
  (`purgerProgression`, et le bouton de la fiche le dit).
- Fiche de l'agent, section « Parcours de l'agent » : les codes de poste
  reliés à l'identifiant (question 99) et les modules qu'ils lui ouvrent
  (`candidatsDuParcours`, `lib/programme-poste.ts`), chacun sur une ligne à
  ranger — glisser, flèches, numéro (`ListeOrdonnable`, qui porte désormais
  la vignette du module en tête de ligne et des commandes par ligne) — avec
  deux cases, « au parcours » et « fermé » (la seconde suppose la première) ;
  un module sans question est marqué « sans question : fermé à l'agent ».
  Un aperçu montre le parcours tel que l'agent le verra : les vignettes
  numérotées dans l'ordre, les fermés grisés. « Enregistrer le parcours de
  AG-… » ; « Retirer le parcours » rend le programme entier. Sans code de
  poste actif relié, la fiche le dit et ne propose rien : le parcours se
  compose parmi les modules d'un code. Un parcours vide ne s'enregistre pas.
  Les modules d'un parcours que le programme du code ne contient plus sont
  comptés sur la fiche et sortent au prochain enregistrement (revu le
  06/10/2026 : un module hors du programme du code peut être du parcours ;
  seul un module dépublié en sort — voir « La fiche de l'agent : avancement
  par module et modules hors périmètre »).
- Règles pures `content/parcours-agent.ts`, testées : composition depuis le
  formulaire (rien d'étranger aux candidats, sans doublon, fermés pris parmi
  les cochés), relecture tolérante, application au programme du code
  (présents dans l'ordre du parcours, absents comptés, ouverts = présents qui
  s'ouvraient déjà moins les fermés).
- L'agent que la session identifie : celui du code de poste relié (question
  99), sinon celui du rattachement ; rien sous un code partagé sans
  rattachement, rien en mode test. `programmeDuPoste` applique son parcours
  par-dessus le programme du code : `ouverts` se réduit aux modules du
  parcours ouverts, le précédent et le suivant se prennent dans son ordre
  (`parParcours`), le programme à la carte du code s'efface derrière lui.
- « Mes modules » : une section « Mon parcours », les cartes numérotées dans
  l'ordre conseillé, un encart « Votre tuteur a composé votre parcours le …
  : N modules, dans un ordre conseillé — vous pouvez les faire autrement »
  avec le compte des fermés ; une carte fermée porte l'état « Fermé par le
  tutorat » et n'a pas de lien ; plus de choix Intégration / Maintien ni de
  requête dans l'adresse des modules. Tuiles, barre de badges, « Reprendre »,
  chemin de l'accueil et évaluation en plan suivent le parcours et sautent
  les fermés (`ouvrable`, `etatModule`, `lib/arrivee.ts`).
- Pages du module et de l'évaluation : deux refus de plus, « Ce module n'est
  pas à votre parcours » et « Ce module est fermé pour le moment », sans rien
  servir du module ; le précédent et le suivant se prennent dans l'ordre du
  parcours (« Parcours : Mon parcours, module n sur N »), en sautant les
  fermés.
- Serveur : `refusDuPoste` rend `hors-parcours` et `ferme-tutorat` ; la
  correction, les traces et les signalements répondent 403 avec le motif,
  les documents d'un module fermé ou hors parcours ne sont plus servis
  (`ouverts`). L'émission d'un rapport reste permise sur tout module du
  programme du code : la preuve scellée d'une évaluation passée ne se ferme
  pas (règle du 05/10/2026).
- Journal : `parcours:agent` (nombre de modules, nombre de fermés),
  `parcours:agent-retire`.
- RGPD : le parcours entre dans les données de la progression
  (`docs/RGPD.md`, page « Vos données »), purgé avec elle ; il peut exister
  sans que l'agent se soit jamais rattaché, comme l'ordre propre.

**Limites.**
- Le parcours ne vaut que pour un agent identifié ; sous un code partagé,
  l'agent le retrouve en se rattachant.
- Un parcours dont tous les modules ont été dépubliés laisse l'agent sans
  module ouvert : « Mes modules » et la fiche le disent, plutôt que de
  rouvrir ce que le tutorat n'a pas choisi.
- Un module fermé compte « à venir » : il sort du compte des modules
  ouvrables du chemin de l'accueil tant qu'il est fermé ; son dernier
  résultat reste lisible sur sa carte.
- Rien n'enchaîne les modules (choix a) : pour une progression pas à pas,
  le tutorat revient rouvrir le suivant sur la fiche.

**Vérifié le 05/10/2026.**
- `npm run verifier` : types, ESLint, 522 tests dont 6 nouveaux
  (`test/parcours-agent.test.ts` : relecture, composition, application au
  programme du code) et 6 étendus (motifs de fermeture et refus d'une route
  avec un parcours, fermeture d'une page ; état « verrouillé », `ouvrable`,
  « Reprendre » qui saute un module fermé).
- `npm run build`.
- Parcours de bout en bout : deux passes de 122 étapes, sans erreur de page
  ni erreur serveur. L'étape ajoutée compose le parcours de l'agent du code
  relié de l'étape précédente — candidats au programme de son code (le socle
  N1a, le module sans question marqué, pas le module N1c), trois modules
  cochés, le socle passé en tête par le numéro saisi, le dernier fermé,
  aperçu dans l'ordre —, le relit ; l'agent, sous son code et sans
  rattachement, voit ses trois seuls modules numérotés, le fermé grisé sans
  lien, plus de choix de parcours ; page, évaluation et correction du module
  fermé refusées avec leur motif, un module hors parcours refusé, le suivant
  du premier module pris dans le parcours ; rattaché, aucune trace sur le
  fermé ni hors parcours, une trace sur un module ouvert ; rouvert, le module
  s'ouvre ; retiré, « Mon programme » et les blocs reviennent ; fixé de
  nouveau, le parcours part avec la purge ; le journal porte les deux
  actions. Une première passe avait révélé que le composeur gardait en
  mémoire les cases cochées après « Retirer le parcours » : il repart
  désormais de ce que la base contient à chaque enregistrement ou retrait.
- Serveur d'essai : captures de la fiche (composeur et aperçu) et de « Mes
  modules » au bureau et à 390 px, sans débordement horizontal ni erreur de
  page ; page du module fermé à 390 px.

## La coche de validation sur la vignette des modules acquis (06/10/2026, demande directe)

**Demande.** « L'apprenant peut voir la progression, les modules validés
avec une icône modifiée avec une validation dessus. »

**Lecture retenue.** « Validé » a le sens que la barre de badges donne déjà
à « acquis » : la dernière évaluation du module, dans la mémoire de session —
celle de l'onglet, ou l'historique conservé d'un agent rattaché —, a le
verdict brut « acquis ». Ce n'est pas un avancement d'habilitation, et la
légende le redit. La vignette d'un tel module porte une coche verte sur son
coin et, pour une illustration ronde, un liseré vert ; une vignette sans
illustration (numéro de critère, rang) porte la coche aussi.

**Ce qui est fait.**
- `components/VignetteModule.tsx` : la vignette d'un module (illustration,
  pictogramme ou secours) avec, s'il est acquis, la coche de validation —
  décorative, l'état se lisant à côté (pastille « Acquis », nom accessible du
  badge). Partout où l'apprenant voit ses modules : les cartes de « Mes
  modules » (72 px, toutes les présentations : parcours fixé, programme à la
  carte, ordre du profil, blocs, résultats de recherche), la barre de badges
  (40 px, dont la légende dit désormais « En couleur, avec la coche »), et
  le titre de la page du module (96 px, `VignetteTitre`, lue dans le
  navigateur comme les cartes : la page est rendue au serveur, qui ignore la
  mémoire de session).
- Un module fermé par le tutorat (question 103) mais acquis avant garde sa
  coche : elle dit ce qui a été validé, la pastille dit ce qui s'ouvre.
- Un module sans illustration ni secours — le titre d'un module déposé dont
  le badge a été retiré — ne reçoit rien : pas de coche orpheline (une
  première capture l'a montrée hors de son cadre).

**Inchangé.** « Reprendre » n'a pas de coche : il ne propose jamais un
module acquis. Les médaillons du chemin de l'accueil sont des étapes, pas des
modules. La fiche de l'agent, côté tutorat, marque depuis le même jour les
modules acquis dans l'aperçu du parcours (section suivante).

**Vérifié le 06/10/2026.**
- `npm run verifier` : types, ESLint, 522 tests.
- `npm run build`.
- Parcours de bout en bout : deux passes de 122 étapes, sans erreur de page
  ni erreur serveur. Le module d'essai « formats » reçoit désormais une
  illustration à sa création ; l'étape du tableau de bord vérifie la coche
  sur le badge du critère acquis et son absence sur les badges grisés, sur la
  carte « Acquis » et sur la vignette du titre de sa page, ouverte sans
  recharger. Les captures du parcours (`CAPTURES=`) montrent la coche aux
  trois tailles ; une capture d'avant, mal ciblée depuis « Ma progression »,
  est recadrée sur la section du rapport.

## La fiche de l'agent : avancement par module et modules hors périmètre (06/10/2026, demande directe)

**Demande.** « Pour l'agent 1 il faut que le tuteur et l'admin puisse voir en
cliquant dans la gestion du personnel les modules proposer et pouvoir voir son
avancement et réorganiser le module à faire en priorité voir ajouter des
modules hors périmètre si besoin et inactiver des modules si non nécessaire
ou non vu pour le moment. »

**Lecture retenue.** Tout se passe sur la fiche de l'agent (Équipe ›
Personnel › identifiant), section « Parcours de l'agent », déjà le lieu du
parcours (question 103, choix a) :
- *voir les modules proposés* : la liste des modules que son code de poste
  relié lui ouvre (question 101), inchangée ;
- *voir son avancement* : chaque ligne porte l'avancement de l'agent sur le
  module, lu dans ses traces conservées — le verdict brut de sa dernière
  évaluation, daté, avec son score ; sinon « Entraîné le … », sinon « Lu le
  … », sinon « Pas commencé » ; l'aperçu du parcours pose la coche de
  validation sur les vignettes acquises, comme l'apprenant la voit ; le
  résumé compte les acquis du parcours ;
- *réorganiser le module à faire en priorité* : le rangement existant
  (glisser, flèches, numéro), l'ordre restant conseillé à l'agent ;
- *ajouter des modules hors périmètre si besoin* : un volet « Ajouter un
  module hors du périmètre de son code » propose les autres modules publiés,
  avec une recherche ; ajouté, le module entre dans la liste, marqué « hors
  périmètre », coché, en fin d'ordre, et s'enregistre dans le parcours. Le
  parcours fait alors autorité : ce module est au programme de l'agent,
  s'ouvre, s'évalue, sert ses documents, laisse ses traces et permet
  l'émission d'un rapport, comme un module du programme du code ; retiré du
  parcours, il redevient « hors de votre programme » ;
- *inactiver des modules* : deux états déjà là, nommés sur la fiche — un
  module « non nécessaire » ne se coche pas « au parcours » et n'est plus
  proposé ; un module « non vu pour le moment » se coche « fermé » : visible
  grisé, refusé, rouvrable.

**Ce qui est fait.**
- `content/avancement-agent.ts` (pur, testé) : états (acquis, non acquis,
  indéterminé, non concluant, entraîné, lu, pas commencé), dernière trace de
  chaque nature par module, libellé daté ; `lib/progression.ts` :
  `dernieresTraces` (une ligne par module et par nature).
- `content/parcours-agent.ts` : `appliquerAuProgramme` prend le catalogue des
  modules publiés : un module du parcours hors du programme du code y est
  pris, compté `horsPerimetre`, ouvert s'il a des questions et n'est pas
  fermé ; « absent » veut désormais dire dépublié ou retiré.
  `composerParcours` reçoit comme candidats les modules du périmètre puis
  les autres modules publiés.
- `lib/programme-poste.ts` : avec un parcours, `auProgramme` s'étend aux
  modules du parcours — `refusDuPoste`, `fermetureDeLaPage`, les documents
  et l'émission d'un rapport suivent sans changer ; `candidatsDuParcours`
  rend aussi `horsPerimetre`, les modules publiés que les codes reliés
  n'ouvrent pas.
- Fiche : la liste à ranger porte l'avancement de chaque module (étiquette
  colorée par état), le volet d'ajout hors périmètre, l'aperçu avec la coche
  et la mention « hors périmètre » ; le résumé dit « dont N fermés et M hors
  périmètre » et « Avancement : K acquis sur N » ; le message
  d'enregistrement compte les hors périmètre ; le journal `parcours:agent`
  porte `horsPerimetre`. `ListeOrdonnable` accepte des éléments ajoutés en
  cours de route, rangés à la suite sans défaire l'ordre saisi.
- « Mes modules » : l'encart des modules absents parle désormais de modules
  « plus publiés ».

**Limites.**
- L'avancement vu du tutorat est celui des traces conservées : une
  évaluation passée sans rattachement n'y paraît pas (son rapport, s'il a été
  émis, est dans Rapports) ; le verdict est celui d'avant arbitrage.
- Un module hors périmètre s'évalue au niveau cible et à la filière du code
  de l'agent : les étiquettes de profil des questions (question 74) continuent
  de s'appliquer.
- Sans code de poste actif relié, la fiche ne compose toujours rien : le
  périmètre de départ est celui d'un code.
- Rien ne distingue, pour l'agent, un module ajouté hors périmètre d'un
  module de son programme.

**Vérifié le 06/10/2026.**
- `npm run verifier` : types, ESLint, 528 tests dont 4 nouveaux
  (`test/avancement-agent.test.ts`) et 2 ajoutés à
  `test/parcours-agent.test.ts` (catalogue et hors périmètre, candidats
  élargis).
- `npm run build`.
- Parcours de bout en bout : deux passes de 122 étapes, sans erreur de page
  ni erreur serveur. L'étape du parcours vérifie en plus l'avancement de la
  fiche (« Lu le … » hérité de l'étape précédente, « Pas commencé » sur un
  module jamais ouvert, puis le verdict daté et chiffré de l'évaluation que
  l'agent rattaché vient de passer, la coche de l'aperçu et le résumé suivant
  ce verdict), l'ajout du module N1c hors du programme N1a (recherché, ajouté,
  passé en tête, enregistré « dont 1 hors périmètre » ; l'agent le voit en
  première carte, ouvre sa page au rang 1, son document, son évaluation, sa
  correction, sa trace) et son retrait (hors programme de nouveau).
- Captures du parcours de bout en bout (`CAPTURES=`) : la section « Parcours
  de l'agent » avec les avancements et l'aperçu.

## Fiche de l'agent : atteinte depuis Personnel, parcours en tête (06/10/2026, retour d'usage)

**Retour.** « Sur le profil administrateur des pharmaciens on ne voit pas la
partie du parcours de l'agent pour pouvoir également le composer. »

**Constat.** En production, la table du parcours existe et l'identifiant en
service a bien un code de poste relié : la fiche de l'agent affichait la
section « Parcours de l'agent ». Mais cette fiche n'était atteignable, depuis
Personnel, que par le lien « N traces » de la colonne Progression — « 0
trace » pour un agent qui n'a encore rien fait —, et la section venait après
la table des traces. Rien ne manquait au profil administrateur : le chemin
n'était pas visible.

**Ce qui est fait.**
- Personnel : l'identifiant est le lien vers la fiche ; une colonne
  « Parcours » dit le parcours fixé (« 3 modules, dont 1 fermé ») ou « à
  composer » pour un identifiant relié à un code de poste (« — » sous un code
  partagé), et mène à la section ; la légende de la section le dit
  (`lib/agents.ts` compte le parcours sur chaque ligne).
- Codes d'accès : « relié à AG-001 » mène à la fiche et au parcours.
- Fiche : la section « Parcours de l'agent » vient avant la table des traces.
- Visite guidée (Personnel) : « chaque identifiant ouvre la fiche de l'agent,
  où se compose son parcours ».

**Vérifié le 06/10/2026.**
- `npm run verifier` : types, ESLint, 528 tests.
- `npm run build`.
- Parcours de bout en bout : deux passes de 122 étapes, sans erreur de page
  ni erreur serveur ; l'étape du parcours part désormais du lien « à
  composer » de Personnel, et y relit « 3 modules, dont 1 fermé » une fois
  le parcours enregistré.

## Parcours de l'agent : l'ordre conservé d'emblée, le glisser suivi jusqu'au bout (06/10/2026, retour d'usage)

**Retour.** « La modification de l'ordre du parcours n'est pas conservée
après enregistrement », capture à l'appui : la fiche d'un agent au code
PREPARATEUR N2R, six modules déposés proposés, aucun coché « au parcours »,
« Pas de parcours fixé ».

**Constat.** Deux causes, reproduites sur le serveur d'essai.
- Le parcours n'enregistre que les modules cochés « au parcours », dans
  l'ordre de la liste. Rien de coché, l'envoi était refusé (« Cochez au moins
  un module… »), la page se rechargeait et l'ordre saisi était perdu. Or la
  demande du matin lisait la liste comme le parcours lui-même — « réorganiser
  le module à faire en priorité… inactiver des modules si non nécessaire »
  suppose des modules actifs par défaut — et les cases partaient décochées.
  Modules cochés, l'ordre était bien conservé, par les trois gestes (numéro
  saisi puis Entrée, flèches, numéro saisi puis clic direct sur Enregistrer).
- Le glisser s'arrêtait au premier déplacement : la poignée capturait le
  pointeur, et le navigateur retire sa capture à un élément qui sort du
  document — ce que fait la ligne quand React la réinsère plus haut
  (`lostpointercapture` observé aussitôt après `gotpointercapture`). Le
  parcours de bout en bout ne le voyait pas : son glisser restait dans la
  colonne des poignées, dont chacune relaie le mouvement.

**Décision.** Sans parcours fixé, tout le périmètre du code est coché « au
parcours » : c'est ce que l'agent voit aujourd'hui, et le tutorat part de là.
Il range et enregistre : l'ordre est conservé. « Inactiver » un module, c'est
le décocher (plus proposé) ou le fermer (vu grisé, verrouillé). Le bouton
reste inactif tant que rien n'est coché, et le dit. Le glisser se suit sur la
fenêtre (`pointermove`, `pointerup`, `pointercancel`), sans capture : la ligne
suit le pointeur jusqu'au relâchement, où qu'il ait lieu — l'écran Ordre
(question 55) en profite aussi. Une fois le parcours fixé, la fiche dit
combien de modules du code restent hors du parcours.

**Conséquence à connaître.** Un parcours fixé fige la liste : un module
publié plus tard dans le programme du code n'est pas proposé à l'agent tant
que le tutorat ne le coche pas sur sa fiche — la légende le dit. Seul l'ordre
des modules cochés est conservé : la place d'un module décoché ne compte pas.

**Inchangé.** La règle pure (`composerParcours`), la table `parcours_agent`,
l'application au programme du code, l'écran de l'agent, le retrait du
parcours et sa purge.

**Vérifié le 06/10/2026.**
- `npm run verifier` : types, ESLint, 528 tests.
- `npm run build`.
- Parcours de bout en bout : deux passes de 122 étapes, sans erreur de page
  ni erreur serveur. L'étape du parcours constate le programme entier coché
  au départ, glisse une ligne en tête par la colonne des titres, passe le
  socle en tête au numéro, enregistre l'ordre seul et le relit, puis
  resserre le parcours à trois modules (les autres décochés, le dernier
  fermé), relit « N modules de son code restent hors du parcours ».
- Serveur d'essai, script de reproduction : les cinq gestes avant et après
  la correction.

## Aperçu du parcours : le nom des modules sous les vignettes (06/10/2026, retour d'usage)

**Retour.** « On ne voit pas le nom des modules sous le parcours », capture à
l'appui : six vignettes de modules déposés, toutes légendées « Dépôt ».

**Constat.** L'aperçu du parcours (fiche de l'agent) ne mettait sous chaque
vignette que le code du module — le critère pour un module de la fiche,
« Dépôt » pour un module déposé —, le titre n'étant donné qu'au survol et aux
lecteurs d'écran. Pour un parcours de modules déposés, l'aperçu ne disait
donc rien.

**Décision.** Le titre du module s'affiche sous la vignette, sur trois lignes
au plus (le titre entier reste au survol), puis le code et les marques
(« fermé », « hors périmètre ») en dessous ; la case s'élargit (7,25 rem), et
passe à trois par rangée sous 30 rem. Le module fermé garde sa vignette grisée
et son titre atténué.

**Vérifié le 06/10/2026.**
- `npm run verifier` : types, ESLint, 528 tests.
- `npm run build`.
- Serveur d'essai : aperçu d'un parcours de quatorze modules capturé au
  bureau et à 390 px, sans débordement horizontal, titres lisibles, module
  fermé grisé.
- Parcours de bout en bout : deux passes de 122 étapes, sans erreur de page
  ni erreur serveur ; l'étape du parcours lit le nom du premier module sous
  sa vignette.

## Un code de tutorat relié à un identifiant : le tuteur en formation, supervisé par les pharmaciens (06/10/2026, question 104, choix b)

**Question.** « Comment relier le tuteur à un agent : actuellement
PREPARATEUR-1 non relié, PREPARATEUR-0 bien relié » — un code de tutorat
créé pour un préparateur, sans bouton « Relier à un agent… » sur sa carte,
puisque seul un code de poste se reliait (question 99, choix a).

**Choix b.** Réponse : « b mais nécessite une bascule (interrupteur) pour
passer de formateur à agent en formation. Supervision des tuteurs par les
pharmaciens (Admin) ». Un code de tutorat se relie à un identifiant d'agent ;
le tuteur a deux sessions sous un seul code, et une bascule entre elles ;
tout ce qui le concerne comme agent relève des pharmaciens. Écartés : a (deux
codes par tuteur), c (deux codes créés d'un coup).

**Fait.**
- Liaison : un code de tutorat se relie — case « Créer l'identifiant d'agent
  suivant et le relier à ce code » à la création, « Relier à un agent… » sur
  sa carte —, depuis l'administration seulement (un tuteur ne gère pas les
  codes de tutorat). Un code d'administration ne se relie toujours pas
  (`refusLiaison`, `relierAcces`).
- Bascule : l'interrupteur du volet (celui de la vue apprenant de
  l'administration, question 94), libellé « En formation », apparaît au
  tuteur dont le code est relié. Allumé, la session devient celle d'un poste
  relié — même code, même libellé, filière et niveau du code, identité du
  formateur mise de côté (`sessionEnFormation`, `lib/formation.ts`) : la
  question 99 s'applique telle quelle (code personnel demandé dès l'accueil,
  seul l'agent du code se rattache), les traces, le parcours et les rapports
  sont ceux de l'identifiant, l'administration redirige vers l'accueil. Un
  bandeau le dit sur chaque page et ramène au tutorat. Éteint — ou par le
  bandeau —, la session de tutorat revient telle quelle. La bascule détache
  l'agent dans les deux sens et s'inscrit au journal (`formation:entree`,
  `formation:sortie`). En mode formateur, le code relié n'identifie personne
  (`agentRelieDeLaSession` ne vaut que pour une session de poste).
- Supervision par les pharmaciens (`supervisionAdmise`, `refusVisa`) :
  - Personnel marque l'identifiant d'un tuteur (« tutorat ») ; sa fiche se
    lit par le tutorat, mais son parcours se compose et se retire, et son
    code personnel se réinitialise, par un code d'administration (page et
    actions) ;
  - ses rapports ne se visent ni ne s'arbitrent par un tuteur ; nul ne vise
    ni n'arbitre le rapport de son propre identifiant (le code de la session
    est relié à l'identifiant du rapport) ; la page du rapport efface les
    formulaires et le dit, l'action revérifie et journalise le refus
    (`visa-refuse`, `arbitrage-refuse`).
- Candidats au parcours d'un tuteur : les modules que son code de tutorat lui
  ouvre (sa filière à son niveau ; le socle seul sans filière), puis le
  catalogue hors périmètre ; un code dont le périmètre est vide compose à
  partir du catalogue.
- Codes d'accès : messages et légendes revus (« Un code d'administration ne
  se relie pas… »). README et `RGPD.md` citent le lien et la bascule.

**Coût.**
- Un code de tutorat relié ne doit servir qu'à son tuteur, comme un code de
  poste relié : la légende le dit.
- La formation suit le profil du code de tutorat (filière et niveau du code,
  tous niveaux sans niveau) : un pharmacien compose le parcours du tuteur
  pour cibler autre chose.

**Vérifié le 06/10/2026.**
- `npm run verifier` : types, ESLint, 534 tests dont six nouveaux
  (`test/formation.test.ts` : session en formation et retour, bascule
  montrée au seul tuteur relié, supervision, refus de visa) et un revu
  (`test/liaison.test.ts`).
- `npm run build`.
- Parcours de bout en bout : deux passes de 123 étapes, sans erreur de page
  ni erreur serveur. L'étape ajoutée crée un code de tutorat relié depuis
  l'administration, voit l'identifiant marqué « tutorat » et le composeur
  ouvert au pharmacien ; le tuteur entre en tutorat (bascule éteinte, aucun
  code personnel demandé, Personnel ouvert), bascule en formation (bandeau,
  code personnel choisi dès l'accueil, lecture conservée, administration
  renvoyée à l'accueil, évaluation émise sous son identifiant), revient par
  le bandeau ; il lit la fiche d'un tuteur sans composer ; ni visa ni
  arbitrage pour lui sur son propre rapport, ni pour un autre tuteur ; le
  journal porte les bascules. L'étape de la question 99 refuse désormais un
  code d'administration là où elle refusait un code de tutorat.

## Illustrations en passation, numéro de la question dans la carte, en-tête gardé au démarrage (06/10/2026, retour d'usage)

**Demande.** « Ajuster la mise en page : Question 1/10 déborde de la fenêtre.
Vérifier que les illustrations, photos et schémas remontent bien dans les
questions des modules 1 à 6 du pool. »

**Constat sur les images du pool** (base de production, lecture seule). Les
cinq modules du pool de manipulation présents (1, 2, 3, 4 et 6 : ce dépôt n'a
pas de module 5) comptent 53 questions, toutes validées ; 6 portent une
image : cinq QCM du module 4 (manomètres KIMO) et une QIM du module 6
(Duoperf). Les six images sont, à l'octet près, la première image collée de
leur question dans le fichier Word, avec sa description. Trois secondes
images, le même tableau des plages de référence des KIMO, ont été écartées au
dépôt comme tranché à la question 84 (choix a) : une question ne porte qu'une
image ; pour les montrer ensemble, assembler photographie et tableau en une
seule image avant le dépôt, ou changer l'image dans l'éditeur.
« figure-p15-1.png », nommée dans la question sur la lecture de la réglette,
n'était pas jointe au fichier.

Mais aucune de ces images n'arrivait à l'écran, ni en entraînement ni en
évaluation : `versQuestion` (`content/banque-db.ts`), qui convertit une ligne
de la base en question, ne reprenait l'image que pour un schéma à compléter,
depuis le squelette du 18/09/2026. La question 58 (23/09/2026) avait ouvert
l'illustration à tout format : le dépôt, l'éditeur et la banque la lisaient
par un autre chemin, et les parcours de bout en bout ne vérifiaient qu'eux.
L'écran savait l'afficher (`illustration-question`) ; la question lui
arrivait sans image.

**Fait.**
- `content/image-question.ts` : règle pure `imageDeLaLigne`, l'image d'une
  ligne quel que soit le format ; `versQuestion` l'applique à toute question.
  Trois tests.
- Le numéro de la question (« Question 3 / 10 ») passe dans la carte, en tête
  de la ligne des étiquettes (`.question-numero`). La légende du fieldset
  reste, invisible, pour nommer le groupe aux lecteurs d'écran : posée par le
  navigateur sur le bord haut de la carte, hors de son fond, elle se coupait
  au bord de la fenêtre dès que la carte y touchait.
- Démarrage et question suivante : position calculée (`defilerSous`,
  `components/Evaluation.tsx`) plutôt que `scrollIntoView`, dont la prise en
  compte de `scroll-margin-top` varie selon les navigateurs et leurs
  versions ; l'en-tête, prévenu par l'événement `defilement-guide`
  (`components/Chrome.tsx`), reste affiché au lieu de se masquer comme à une
  descente de l'apprenant : la question arrive juste sous lui, sans bande
  vide au-dessus. Même défilement depuis le récapitulatif.
- Bout en bout (étape 12j) : la séquence du module des formats porte une
  image ; elle s'affiche en passation (servie et chargée, description en
  texte de remplacement) et au corrigé ; au démarrage, l'en-tête est affiché,
  la première carte commence sous lui, le numéro est dans la carte et la
  légende le dit.
- README : l'illustration s'affiche avec sa question en passation et au
  corrigé.

**Mesuré sur le serveur de mesure** (Chromium, seul moteur disponible ici).
Avant : au démarrage, la première carte se plaçait à 109 px du haut, l'en-tête
masqué par le saut lui-même ; en remontant de 40 px, l'en-tête revenait
au-dessus de la carte. Le débordement signalé ne s'y reproduisait pas : il
tient à la légende posée sur le bord de la carte et à un défilement sans
marge dans le navigateur de l'utilisateur, non mesuré ici ; les deux
corrections rendent la position du numéro indifférente au navigateur.

**Limites.**
- Le tableau des plages des trois questions KIMO reste hors du site tant que
  l'image n'est pas assemblée ou changée dans l'éditeur (question 84).
- Les rapports imprimés ne reproduisent pas les illustrations des questions ;
  inchangé.

**Vérifié le 06/10/2026.**
- `npm run verifier` : 537 tests, dont 3 nouveaux (`test/image-question.test.ts`).
- `npm run build`.
- Parcours de bout en bout, deux passes de 123 étapes, sans erreur de page ni
  erreur serveur ; en console, les trois lignes attendues. L'étape 12j vérifie
  la séquence illustrée en passation et au corrigé, l'en-tête affiché au
  démarrage, la première carte sous lui, le numéro dans la carte.
- Serveur de mesure, après correction (Chromium, 1280 × 800, 1098 × 543 et
  390 × 844) : au démarrage comme à la question suivante, l'en-tête reste
  affiché et la première carte commence 28 px sous lui (12 px sur téléphone) ;
  le numéro est dans la carte.

## Chantiers de l'administration : une variante propre, le tutorat inchangé (08/12/2026, question 105, choix a)

**Question.** L'accueil « Le circuit », le menu, le Pilotage, Personnel,
Rapports et la file « À faire » sont communs au tutorat et à l'administration
(question 91, lot 2). La demande du 08/12/2026 porte sur « les
administrateurs (pharmacien) » : simplifier leur vue et leur donner une vue
complète des tests réalisés. Le tutorat suit-il ? Choix a : non.

**Décidé.** Ce que les questions suivantes de l'audit des quatre chantiers
(`docs/AUDIT-QUATRE-CHANTIERS.md`) changent pour l'administration se fait en
variante propre aux codes d'administration. Le tutorat garde ses écrans
actuels. Partout où une donnée nouvelle apparaît — la vue de tous les tests
en premier —, le refus au tutorat est fait par le serveur, pas par le seul
masquage d'un lien.

**Fait.** ~~Rien dans le code : la décision cadre les questions de
l'administration qui en dépendent (écran « Tests », arrivée du pharmacien,
menu allégé, Pilotage, liste des rapports).~~ Correction (09/12/2026) : le
lot 4 l'a réalisée dans le code, voir « Fait (09/12/2026) » ci-dessous.

**Coût accepté.** Deux variantes à maintenir et à vérifier de bout en bout.

**Fait (09/12/2026, lot 4).** Chaque écran partagé tranche sur le rôle de la
session, jamais sur un lien masqué : `session.role === "admin"` choisit la
variante de l'administration (accueil, menu, Personnel, fiche de l'agent,
Rapports, fiche d'un rapport, Pilotage, codes d'accès) ; le tutorat suit
l'ancienne branche, inchangée. Correction (09/12/2026, question 143) : les
notices de la question 123 et la liste paginée de la question 133 valent
désormais pour le tutorat ; fiche de l'agent, fiche d'un rapport et codes
d'accès n'ont plus de variante, les autres écrans la gardent pour ce qui reste
à l'administration. Les trois écrans nouveaux (Tests, Grille,
Ancienneté, sous `/admin/personnel/…`) ouvrent par `sessionRequise("admin")`
avant toute lecture : sans session, renvoi à la connexion ; tutorat et poste,
renvoi à « / » — la porte des écrans réservés existants. Les lectures et règles
propres à la variante sont dans `content/administration.ts`,
`content/menu-gestion.ts`, `content/grille-agents.ts`, `lib/tests-db.ts`,
`lib/grille-db.ts` et `lib/verdict-sql.ts`. Les questions 123 et 133, qui ne
disent pas « administration seule », héritent de ce cadre (arbitrage de
l'audit : « les questions suivantes de l'administration en héritent ») : ~~le
tutorat garde ses notices et sa liste des 300 derniers rapports.~~ Correction
(09/12/2026) : la question 143 (choix b) les étend au tutorat.

**Vérifié.** Tests : chaque écran réservé appelle `sessionRequise("admin")` en
premier et disparaît sans conservation ; chaque écran partagé branche sur le
rôle ; menu, « À faire » et circuit du tutorat identiques, lien pour lien.
Parcours de bout en bout : les trois écrans répondent par une redirection
(307) au tutorat et à un code de poste, qui n'y arrivent jamais ; Personnel,
Pilotage, Rapports, menu, accueil et « À faire » du tutorat inchangés.
Correction (09/12/2026, question 143) : Personnel, Pilotage et Rapports du
tutorat perdent leurs notices, et sa liste des rapports est paginée ; pas
d'onglets réservés, Pilotage avec toutes ses sections, menu, accueil et « À
faire » inchangés.

## Un vocabulaire commun de pastilles d'état (08/12/2026, question 106, choix a)

**Question.** Un même module s'affiche avec dix états chez l'agent
(`content/tableau.ts`), sept sur la fiche de l'agent
(`content/avancement-agent.ts`) et quatre verdicts (`lib/decision.ts`).
« Non concluant » est gris chez l'agent et sur le rapport, ambre sur la fiche ;
« Non concluant » et « Fermé par le tutorat » ont le même rendu. Hors du
corrigé, seuls le texte et la couleur disent l'état : réduire le texte
laisserait la couleur seule. Choix a : une seule pastille à six états, servie
aux trois rôles.

**Décidé.** Six états, chacun avec un pictogramme, un mot court et une
couleur déjà présente dans les jetons :

| Pastille | Regroupe |
|---|---|
| À faire | à faire, pas commencé, lecture seule |
| En cours | lecture en cours, lu, entraîné, non concluant |
| En attente du tuteur | arbitrage en attente, indéterminé |
| Acquis | acquis |
| À revoir | non acquis |
| Fermé | pas encore ouvert, fermé par le tutorat (« par le tutorat » écrit en clair) |

Le détail s'écrit en texte court visible ou dans le nom accessible, jamais
dans une infobulle, qui ne s'ouvre pas au doigt. `lib/decision.ts` et le
rapport ne changent pas. « À rédiger » reste réservé au tutorat et à
l'administration.

**Coût accepté.** L'administration perd à l'œil une partie des nuances
(arbitrage, non concluant) ; « À revoir » a déjà un autre sens dans ses
statistiques. « Non concluant » sous « En cours » adoucit un résultat
d'évaluation : signalé à la pose de la question, retenu tel quel.

**Le mot de l'état réussi (question 107, choix a, même jour).** « Acquis »
reste, sur la pastille comme sur les verdicts et les rapports. « Validé »
écarté : il entretient l'idée que le site habilite, quand le message central
est « valider un module à l'écran ne vaut pas habilitation », et il désigne
déjà le statut d'une question de la banque.

**Fait (08/12/2026).** Règle pure `content/pastille-etat.ts` : table unique
des six mots, rangement exhaustif (vérifié par le type) des dix états de
l'écran de l'agent et des sept de la fiche ; « À rédiger » hors des six.
Composant unique `components/PastilleEtat.tsx` (pictogramme SVG distinct par
état, mot, détail écrit à la suite ; nom accessible « mot — détail », aucune
infobulle) et une seule définition CSS `.pastille-etat`, aux jetons
existants (contrastes de 5,4:1 à 14,7:1). Branchée sur la carte de l'agent
(`components/TableauDeBord.tsx`) et sur chaque ligne du parcours de la fiche
(`app/admin/personnel/[id]/parcours.tsx`) ; le nom accessible des badges de
la barre de progression dit le même état avec les mêmes mots. Relecture :
le détail ne se réduit plus à une lettre par ligne sur téléphone (il passe à
la ligne, entier), et la ligne du parcours ne sort plus de sa carte entre
641 et 1 100 px (choix et flèches passent à la ligne). « Non concluant » est
désormais « En cours » bleu des deux côtés.

**Vérifié.** `npm run verifier` : 544 tests (537 + 7 nouveaux), build, deux
passes du parcours de bout en bout à 123 étapes, 0 erreur de page ; le
parcours contrôle désormais chaque pastille (un état parmi les six,
pictogramme visible, nom accessible exact, pas de title, détail entier) et
l'absence de débord de la fiche à 1 024, 820, 768 et 390 px.

**Non fait.** Le rendu visuel de la barre de badges, le filet coloré des
cartes, les verdicts des traces et des rapports (inchangés par décision),
l'aperçu du parcours. Le texte de la pastille reste à 12 px, comme avant :
le plancher dépend de la question 126.

## Débord du tableau « Identifiants d'agents » (08/12/2026, correctif)

**Constat.** Le parcours de bout en bout échouait à l'étape « 1 024 px :
aucun débord » sur Personnel, sans changement de code depuis octobre : le
Chromium récent du conteneur mesure le texte un peu plus large. En cause, le
tableau « Identifiants d'agents » (neuf colonnes, affiché dès qu'un agent
existe) : ses en-têtes en capitales, que la règle de coupure des cellules ne
couvre pas, et le bouton « Rouvrir » fixent 722,88 px de largeur minimale
pour 677 px de carte à 1 024 px. Il sortait de sa carte de 46 px (78 px à
992 px) et la page défilait de côté.

**Corrigé.** `.carte:has(> table.tableau) { overflow-x: auto; }` : la carte
défile seule ; la largeur des tableaux et des colonnes est inchangée à toutes
les largeurs mesurées (1 920 à 390 px). La vérification du parcours n'a pas
été touchée. Variantes écartées : couper les en-têtes (mots coupés dès
1 280 px), tableau en bloc défilant (lignes plus courtes que le tableau).

**Reste.** ~~À 1 024 px ce tableau, contraint, garde des cellules broyées
(dates, étiquette « CLOS » et bouton « Rouvrir » coupés lettre par lettre) :
défaut antérieur, chantier d'affichage à ouvrir à part.~~ Correction
(09/12/2026) : corrigé par le lot 4 (question 118) — les cellules courtes ne
se coupent plus, la carte défile.

## Notices : une ligne visible, le reste replié (08/12/2026, question 108, choix a)

**Question.** Environ 330 légendes grises et 149 encarts ; aucun composant
d'aide repliable commun. Les chantiers agent et administration doivent
réduire le texte : sans règle commune, chacun le cacherait à sa façon.

**Décidé.** Une ligne d'aide visible au plus par bloc. Le reste passe dans un
composant « Aide » unique, replié par défaut, dont la cible fait au moins
44 px. Restent toujours visibles, jamais repliés : le bandeau « Mode test :
rien n'est enregistré », l'information RGPD de la connexion, l'explication du
verdict (`lib/decision.ts`), toute mention « document qualité », et la phrase
« valider un module à l'écran ne vaut pas habilitation » là où la question 91
l'a laissée, pied de page compris. La question 91 et la passation de design
sont maintenues.

**Coût accepté.** Une aide repliée est moins lue. Les étapes du parcours de
bout en bout qui attendent un texte visible devront ouvrir le repli ou viser
la ligne restée visible.

**Réalisation.** Le composant et la règle d'abord ; leur application écran
par écran suit les questions des chantiers agent et administration.

**Fait (08/12/2026).** Le composant `components/Aide.tsx` : un `details`
natif, replié par défaut, dont la ligne d'ouverture fait au moins 44 px
(`.aide-repliee`, `app/globals.css`), à la souris comme au doigt, ouvrable au
clavier et sans script. La règle est écrite avec lui et dans
`content/aide.ts` : une ligne d'aide visible au plus par bloc, le reste dans
l'aide repliée ; les cinq mentions qui ne se replient jamais y sont listées
(bandeau « Mode test : rien n'est enregistré », information RGPD de la
connexion, explication du verdict, « document qualité », « ne vaut pas
habilitation », pied de page compris). Aucun écran n'est encore modifié :
l'application aux écrans suit les chantiers agent et administration.

**Vérifié.** `test/aide.test.ts` (4 tests) : chaque mention est reconnue, et
aucun `<Aide>` des pages et composants n'en contient une ; le composant est
replié par défaut et sa cible fait `var(--cible)`. `npm run verifier` : 548
tests verts.

## Accueil de l'agent : ses modules en pastilles (08/12/2026, question 109, choix a)

**Question.** L'accueil du poste montre les six étapes de l'habilitation et
une seule action, « Commencer : <module> » ; les modules sont sur une autre
page (/), dans des blocs repliés. L'agent est à deux écrans de ses quiz.

**Décidé.** Pour le seul profil poste, l'accueil devient une grille de
pastilles, une par module ouvert, dans l'ordre du parcours (question 103) :
vignette de 72 px, titre court, pastille d'état (question 106). Le nom
accessible porte le titre et l'état. Les modules sans question restent grisés
et sans lien. Le chemin se réduit à une ligne « Étapes 1 et 2 sur 6 », avec
un lien vers le dispositif. Le tutorat et l'administration ne changent pas.

**Revient sur.** La question 91 (choix a, « le chemin »), pour le poste
seulement ; on se rapproche du choix b alors écarté (« les tuiles »).

**Coût accepté.** Les étapes 3 à 6 ne se voient plus d'un coup d'œil.
`test/accueil.test.ts` et les étapes de bout en bout sur les six étapes de
l'accueil sont à réécrire.

**Réalisation.** Après celle de la question 106, dont elle dépend.

**Fait (09/12/2026).** Pour une session de poste ~~hors mode test~~ (mode test
compris depuis la question 142 ; tuteur en formation compris), `/accueil` montre « Mes modules » : `components/
GrilleModules.tsx`, une pastille par module du programme d'arrivée
(`lib/arrivee.ts` : parcours de l'agent, sinon programme à la carte, sinon
fiche à son profil), vignette de 72 px, titre sur trois lignes au plus,
pastille d'état commune ; lien nommé « titre — état ». Un module sans question
ou fermé par le tutorat reste grisé, sans lien. En tête : « Étapes 1 et 2 sur
6 : le dispositif » et la phrase d'habilitation. Aucun encart de
rattachement (question 121). ~~Le mode test et le site sans base gardent le
chemin, comme le tutorat et l'administration leur circuit : lecture de
« pour le seul profil poste », à corriger si le mode test doit montrer la
grille.~~ Corrigé par la question 142 (09/12/2026) : le mode test montre la
grille ; seul le site sans base garde le chemin. `test/accueil.test.ts` reste
valable (le chemin sert encore au site sans base).

**Vérifié.** `npm run verifier` vert. Parcours de bout en bout : accueil de
l'intérimaire (trois pastilles dans l'ordre du programme à la carte, vignette
de 72 px, pastille et nom accessible de chacune), accueil du profil imposé
(module sans question grisé « Fermé — pas encore ouvert »), accueil du
parcours (ordre du parcours, module fermé grisé « Fermé — par le tutorat »,
détail entier et aucun débord à 320 et 390 px).

## Un écran « Tests » pour l'administration (08/12/2026, question 110, choix a)

**Question.** Aucun écran ne liste tous les tests. Rapports lit les 300 plus
récents ; la fiche de l'agent montre ses traces une à une, sans filtre, et
garde les 300 plus anciennes, si bien qu'au-delà les plus récentes manquent
sans signal. Un agent non rattaché n'apparaît que par ses rapports émis.

**Décidé.** Un onglet « Tests » dans Équipe › Personnel, réservé à
l'administration (question 105) ; le serveur le refuse au tutorat. Une ligne
par test : date, AG-NNN, module, nature, score, verdict (« brut » tant que le
test n'est pas émis, « retenu » après arbitrage), étape. Filtres : agent,
module, période, verdict, étape ; les entraînements n'apparaissent que sous
le filtre Nature. Chaque ligne ouvre le rapport ou la fiche de l'agent. La
requête complète la constante `ESSAIS` (`lib/statistiques-db.ts`) :
entraînements, annulés, verdict retenu. En mode de conservation « aucune »,
l'écran disparaît. Le suivi individuel reste sur la fiche de l'agent
(question 78).

**Préalable.** Avant mise en service : avis du DPO sur cet usage de la liste
de tous les agents (finalité 4 de `docs/RGPD.md`), et correction avec lui de
la contradiction de ce même document, qui range les entraînements parmi les
données « jamais traitées ».

**Coût accepté.** Un écran nouveau, le plus gros chantier de la série. Un
« acquis » brut voisine un « acquis » visé : le libellé « brut » et la
phrase d'habilitation restent visibles (question 108).

**Fait (09/12/2026, lot 4).** `/admin/personnel/tests`, onglet « Tests » de
Personnel (onglets Répertoire, Grille, Tests, Ancienneté, administration
seule, `components/OngletsPersonnel.tsx`) ; refusé au tutorat et au poste par
le serveur, absent sans conservation (`notFound`). Requête `lib/tests-db.ts` :
toutes les évaluations conservées — celles dont le rapport est annulé
comprises —, tous les rapports sans évaluation conservée (agent non
rattaché), annulés compris, et les entraînements sous le seul filtre Nature.
Une évaluation émise ne compte qu'une fois : l'horodatage scellé la relie à
son rapport en circuit, sinon au dernier annulé. Colonnes : date, AG-NNN,
module, nature, score, verdict avec l'étiquette « brut » (non émis) ou
« retenu » (verdict du rapport, après arbitrage), étape (« Non émis » ou
celle du rapport). La date et l'étape ouvrent le rapport, sinon la fiche de
l'agent ; l'identifiant ouvre la fiche. Filtres agent, module, étape, et sous
« Plus de filtres » période, verdict, nature ; tous en base, en paramètres.
Pages de 100, des plus récents aux plus anciens, sur le modèle du Journal.
La phrase « Un verdict brut n'est pas un verdict visé ; valider un module à
l'écran ne vaut pas habilitation » est en tête. Le score et le verdict d'un
test émis sont ceux du rapport, calculés comme la liste des rapports
(`lib/verdict-sql.ts`, question 133).

**Préalable toujours ouvert.** L'avis du DPO sur cet usage (finalité 4 de
`docs/RGPD.md`) et la correction, avec lui, de la ligne « Données jamais
traitées … entraînements » de ce document ne sont pas obtenus : l'écran
existe dans le code, il ne doit pas être mis en service avant eux.
`docs/RGPD.md` n'est pas modifié.

**Vérifié.** Tests : filtres lus de l'adresse (valeurs hors liste ignorées,
période remise dans l'ordre, étape « non émis »), colonnes, lien de la ligne,
étiquette brut / retenu, phrase d'habilitation ; sur la base locale, dans un
schéma jetable : une évaluation émise une fois (son rapport en circuit plutôt
que l'annulé), une non émise en « brut, non émis », un rapport seul annulé
montré, un rapport sans trace montré, les entraînements sous le seul filtre
Nature. Parcours de bout en bout : sur les sept essais du module des
statistiques, sept lignes (cinq brutes, deux retenues), étape « non émis »
5, « à arbitrer » 2, un agent 2, entraînements seuls sous Nature, curseur
forgé ignoré.

## Rapport imprimé : une page 1 de synthèse, le détail en annexe (08/12/2026, question 111, choix a)

**Question.** La décision, l'identification, le tableau par question et les
visas s'étalent sur trois pages ; les visas sont seuls en page 3 (7 à 10
pages pour 10 questions, mesuré sur données fictives).

**Décidé.** Page 1 : en-tête ; cadre de la décision (verdict, score, seuil,
bande ; verdict brut et motif seulement en cas d'arbitrage ; une ligne pour
les exclusions et retraits) ; identification sur deux lignes ; une rangée de
pastilles numérotées, une par question, chacune avec un mot court et un
symbole (« ✓ juste », « ½ partiel », « ✗ faux », « élim. », « exclue »
barrée) et une légende ; les trois visas avec signature ; l'empreinte. Les
lignes scellées des fiches remises, du niveau cible et du jugement des caches
(questions 59, 62-63, 52) passent en tête d'annexe. Saut de page forcé, puis
l'annexe : tableau de synthèse, détail, barème, sources. Le mot porte le
sens, le symbole et la couleur le doublent (règle du 05/10/2026). Aucun
contenu exigé par les questions 2, 4, 7, 19, 25 et 26 ne disparaît : il est
déplacé.

**Revient sur.** En partie, la décision du 05/10/2026 qui gardait le rapport
entièrement en texte.

**Coût accepté.** Les tests qui figent les phrases du rapport sont à
réécrire. La page 1 peut déborder (motif d'arbitrage jusqu'à 1 000
caractères, bandeau d'essai, nom porté hors sceau) : une règle de repli est
à définir à la réalisation. L'empreinte, portée par la forme canonique, ne
change pas avec la mise en page.

**Fait (09/12/2026).** `lib/rapport.ts` : la page 1 est un tableau à part
(`table.page1`), sans en-tête répété : bandeaux d'essai et de test, en-tête
complet, « Étape 2 sur 6 », titre du module, ligne de contexte (critère,
tirage, date de passation, seuil, réservées de la question 71), phrase de
statut et procédure (question 119), cadre de la décision — verdict à gauche ;
score, points, seuil et bande de garde à droite ; dessous, sur toute la
largeur et seulement s'il y a lieu : arbitrage et verdict brut, « Échec sur
une question éliminatoire : n° … », tirage non concluant, une ligne pour les
exclusions et les retraits (questions 4, 19, 26) —, identification sur deux
lignes (identifiant et nom ; fonction, unité et parcours), une pastille
numérotée par question (« ✓ juste », « ½ partiel », « ✗ faux », « ✗ élim. »,
« exclue » barrée ; marques E, R, O en exposant pour éliminatoire, réservée,
obligatoire) avec sa légende, les trois visas avec signature, l'empreinte
complète. La passation à l'horloge du serveur (ISO 8601, tentative) et les
lignes scellées des fiches remises, du niveau cible et du jugement des caches
ouvrent l'annexe. L'annexe commence sur une page neuve : tableau de synthèse,
détail, barème, sources. **Règle de repli** (à définir à la réalisation) : à
l'impression, la page 1 a la hauteur d'une page et son pied, porteur du
statut, tombe en bas ; si elle déborde, la synthèse continue sur la page
suivante sous le même pied, les visas et l'empreinte ne se séparent jamais,
l'annexe commence toujours sur une page neuve ; rien n'est tronqué. La phrase
d'explication du verdict brut (`expliquerVerdict`) n'est plus imprimée : la
bande de garde est rappelée dans le cadre et expliquée au barème de l'annexe,
l'échec éliminatoire est nommé dans le cadre ; l'écran de résultat la garde.
Le calcul du verdict et l'empreinte ne changent pas.

**Vérifié.** Impression A4 par Chromium (données fictives) : rapport
individuel de 12 questions, arbitré, avec un retrait postérieur, trois visas
et une signature incrustée — page 1 entière (visas et empreinte compris), pied
en bas de page, annexe dès la page 2, 6 pages ; mode test, même structure,
5 pages. Pire cas (phase d'essai, motif d'arbitrage de 1 000 caractères, nom
porté hors sceau, 40 questions, une exclusion, un retrait) : la page 1
déborde, la règle de repli joue (visas et empreinte ensemble en page 2 sous
le pied, annexe en page 3). `test/rapport-lot3.test.ts` fige l'ordre de la
page 1, le contenu déplacé en annexe et le saut de page.

## Entraînement fermé par défaut, permis module par module par le tutorat (08/12/2026, question 140, choix a)

**Question.** Demande de l'utilisateur : « Supprime les entraînements sauf si
permis pour les modules par le tuteur. » Aujourd'hui tout agent peut
s'entraîner sur tout module ouvert.

**Décidé.** Le mode entraînement disparaît par défaut. Dans le parcours de
l'agent (fiche Équipe › Personnel, `content/parcours-agent.ts`), une simple
case à cocher « entraînement permis » à côté de chaque module, décochée par
défaut, que le tutorat ou l'administration coche. L'agent ne voit le bouton
d'entraînement que sur les modules cochés ; le serveur refuse un
entraînement non permis. Un agent sans parcours, dont l'agent non identifié,
n'a jamais l'entraînement.

**Coût accepté.** Réglage agent par agent. Le parcours gagne une colonne en
base ; aucune écriture en base de production sans « fais-le dans la base ».
Le sort des traces existantes relève de la question 141.

**Les traces existantes (question 141, choix a, même jour).** Elles restent.
Les entraînements permis continuent d'être enregistrés pour l'agent rattaché,
comme aujourd'hui, et restent visibles du tutorat et, sous le filtre Nature,
de l'écran « Tests » (question 110). `docs/RGPD.md`, qui range les
entraînements parmi les données « jamais traitées », est à corriger avec le
DPO avant la mise en service. Aucune suppression en base.

**Fait (09/12/2026).** Colonne `parcours_agent.entrainement` (JSONB, vide
par défaut), ajoutée par la migration idempotente de `lib/schema.ts`. Règle
pure dans `content/parcours-agent.ts` (relue, saisie et appliquée parmi les
modules du parcours) et `entrainementPermis` (`lib/profil-impose.ts`). Sur la
fiche de l'agent, une case « entraînement permis » par ligne, décochée par
défaut, inactive hors du parcours ; le compte s'affiche à l'enregistrement et
sur la fiche. Pour un code de poste, le serveur refuse la correction d'un
entraînement non permis, la trace de sa fin et sa sauvegarde en cours ; la
page du quiz ne le propose pas, ni « Retravailler les ratées ». Le tutorat,
l'administration et le mode test gardent l'entraînement. Question 141 :
rien n'est supprimé ; un entraînement permis s'enregistre comme avant.

**Vérifié.** `npm run verifier` : 552 tests (trois nouveaux). Parcours de bout
en bout : agent sans parcours (réglage sans entraînement, 403 en correction et
en trace) ; agent au parcours, case décochée (refus), cochée sur sa fiche
(entraînement corrigé, trace conservée et listée sur la fiche), décochée de
nouveau (refus) ; case inactive hors du parcours.

## Toucher une pastille ouvre le quiz (08/12/2026, question 112, choix a)

**Question.** Une pastille ou une carte ouvre la page du module ; le bouton
« Passer l'évaluation » est tout en bas, après le cours et les documents.
Aucune règle n'exige la lecture avant le quiz.

**Décidé.** Chez l'agent, toucher la pastille d'un module ouvre directement
l'écran de lancement du quiz (`/module/<id>/evaluation`). Le bouton existant
« Revoir le module » y reste et mène au cours.

**Coût accepté.** L'agent n'a plus le cours sous les yeux. La lecture n'étant
notée qu'en atteignant la dernière section de la page du module, le compte
« modules lus » vu par le tutorat, l'administration et dans Ma progression
baissera : à lire désormais comme « cours ouverts », non comme une condition
du quiz. L'étape de bout en bout qui suit ce lien est à adapter.

**Fait (09/12/2026).** Chaque pastille ouverte de l'accueil de l'agent
(question 109) mène à `/module/<id>/evaluation` ; le bouton « Revoir le
module » de l'écran de lancement, inchangé, mène au cours. La consigne de la
grille le dit en une ligne. Les cartes du programme (/) ne sont pas
touchées : elles quittent la vue du poste avec la question 127.

**Vérifié.** `npm run verifier` vert. Parcours de bout en bout : lien de
chaque pastille vers le quiz de son module, toucher de la première, écran de
lancement atteint, « Revoir le module » ouvre la page du module.

## Arrivée du pharmacien : ses visas et ses résultats d'abord (08/12/2026, question 113, choix a)

**Question.** L'administration arrive sur « Le circuit » : six étapes
tournées vers le contenu, sans aucun résultat de test.

**Décidé.** Pour l'administration seulement (question 105), l'accueil
montre dans l'ordre : « À viser », les rapports en attente de son visa,
cliquables ; quatre chiffres sur 30 jours, lus sur les rapports avec le
verdict retenu après arbitrage, comme le Pilotage ; un lien « Tous les
tests » vers l'écran de la question 110. Le circuit passe dans un repli. La
phrase « valider un module ne vaut pas habilitation » reste sur l'accueil ;
seules les mentions de stockage et de conservation vont dans Réglages. En
mode de conservation « aucune », pas de chiffres. Le tutorat garde l'accueil
actuel.

**Revient sur.** La question 91 (lot 2) pour l'administration.

**Coût accepté.** Le test de l'accueil, le parcours de bout en bout et la
visite guidée (qui présente le Pilotage comme l'écran à ouvrir en premier)
sont à reprendre.

**Fait (09/12/2026, lot 4).** `app/accueil/page.tsx`, pour l'administration :
titre ~~« Visas et résultats » (le menu le reprend)~~ « Accueil » depuis la
question 149, au menu aussi, la phrase « Valider un
module à l'écran ne vaut pas habilitation » en tête ; « À viser » — les
rapports visés par le tuteur, du plus ancien au plus récent, numéro cliquable,
identifiant, module, date, « verrouillé par un signalement » s'il y a lieu ;
au-delà de dix, un lien vers Rapports filtré sur « À viser par le
pharmacien » ; puis quatre chiffres sur 30 jours lus par `comptesPilotage`
(verdict retenu après arbitrage, comme le Pilotage) : rapports émis, part des
critères acquis, score moyen, agents évalués (« — » sans rapport) ; puis le
lien « Tous les tests » ; puis le circuit et « À côté du circuit » dans un
repli fermé. Stockage et conservation sont dits en tête de Réglages › Barème
(`/admin/bareme`). Sans conservation : ni « À viser », ni chiffres, ni lien
vers les tests ; le circuit replié seul. Le tutorat garde son accueil. Visite
de l'administration (question 134) : l'étape « Le pilotage » ne le dit plus
« l'écran à ouvrir en premier » et annonce l'accueil des rapports à viser.

**Vérifié.** Tests : « À viser » ne retient que les rapports visés par le
tuteur, du plus ancien ; les quatre chiffres et leur « — » ; ordre des quatre
blocs dans la page, phrase d'habilitation, aucune mention du stockage sur
l'accueil, mention en tête du Barème. Parcours de bout en bout : visa du
tuteur posé, l'accueil montre « 1 rapport » à viser, cliquable, le circuit
replié ; plus loin, quatre chiffres, « Tous les tests », blocs dans l'ordre,
circuit déplié aux six arrêts aux mêmes comptes que « À faire ».

## Rapport imprimé : une annexe complète mais compacte (08/12/2026, question 114, choix a)

**Question.** Le détail par question occupe 4 à 7 pages pour 10 questions :
justifications par proposition (question 85), source répétée sous chaque
question, blocs jamais coupés entre deux pages.

**Décidé.** Tout est gardé, justifications comprises (question 85
maintenue ; réservées toujours montrées, questions 18 et 71 ; « (attendue) »
gardé, décision du 05/10/2026). Sous chaque question, la source devient un
numéro qui renvoie à la liste finale des sources. Le corps de l'annexe passe
de 11 à 9,5 pt. Les métadonnées des questions s'affichent sur deux colonnes.

**Coût accepté.** Il reste environ 5 à 6 pages pour 10 questions. Le 9,5 pt
se lit moins bien sur une photocopie classée en GED : à vérifier sur une
impression réelle à la réalisation. La page 1 (question 111) garde sa taille
de texte.

**Fait (09/12/2026).** Tout reste : énoncé, mise en situation, réponse
donnée et attendue, légendes et caches des schémas, justification de chaque
proposition avec « (attendue) » ou « (vraie) », justification, exclusion.
Chaque critère a sa liste « Sources citées », numérotée dans l'ordre
d'apparition ; sous chaque question, « Source : [n] ». Corps de l'annexe en
9,5 pt (`.annexe`), tableaux en 9 pt ; métadonnées (format et marques,
source, réponse donnée, attendu, exclusion) sur deux colonnes, une seule sous
600 px à l'écran. Choix de réalisation contre les fins de page vides : un
bloc de détail peut se couper entre deux pages ; son en-tête et son énoncé
restent avec la suite, chaque justification par proposition reste entière.
La page 1 garde son texte en 11 pt.

**Vérifié.** 12 questions avec justifications par proposition : annexe de
5 pages. Tests : un détail par question, renvois [1] et [2], chaque source
une fois dans la liste finale. L'impression réelle en 9,5 pt sur une
photocopie classée en GED reste à faire sur les postes.

## Écran « Régler l'évaluation » : un bouton et trois pastilles (08/12/2026, question 115, choix a)

**Question.** Une dizaine de blocs de texte, trois options de tirage et deux
de mode, toutes décrites, entre l'agent et sa première question.

**Décidé.** Trois pastilles : nombre de questions, seuil en %, nombre
d'éliminatoires. Une phrase de règles : « Une erreur à une éliminatoire =
non acquis ; sous N questions, non concluant ». Un grand bouton
« M'évaluer » (tirage Habilitation, mode évaluation). Un second bouton
« M'entraîner » (Découverte, entraînement) n'apparaît que si le tutorat a
permis l'entraînement sur ce module (question 140). Le reste (Complet, bande
de garde, réservées, répartition) va dans le repli « Détails » commun
(question 108). Restent visibles : l'encart d'évaluation interrompue
(Reprendre / Abandonner), l'encart d'identité (« Ce n'est pas moi : me
détacher ») et le schéma à découvrir jugé par le tuteur (question 52). Si la
banque est insuffisante, « M'évaluer » est grisé avec sa raison en une ligne.
Le seuil et la règle éliminatoire restent annoncés en clair avant de
commencer (docs/PASSATION-DESIGN.md:237).

**Coût accepté.** La bande de garde passe dans le repli : la phrase de la
visite guidée qui la promet (`content/tutoriel.ts:76`) est à corriger.
L'entraînement ne se fait plus que sur le tirage Découverte. Le parcours de
bout en bout, qui clique environ 25 fois sur « Commencer », est à adapter.

**Fait (09/12/2026).** Dans `components/Evaluation.tsx`, branche de réglage
propre à la vue de l'agent (session de poste ~~hors mode test~~, mode test
compris depuis la question 142, tuteur en formation compris) : trois pastilles calculées sur le tirage Habilitation
(nombre de questions, seuil, éliminatoires posées), la phrase « Réussite à
N %. Une erreur à une éliminatoire = non acquis ; sous N questions, non
concluant. », « M'évaluer » (Habilitation, évaluation), « M'entraîner »
(Découverte, entraînement) seulement si permis (question 140), « Revoir le
module ». Restent visibles : évaluation interrompue (Reprendre /
Abandonner), identité rattachée avec « Ce n'est pas moi : me détacher »,
schéma à découvrir jugé par le tuteur. Banque insuffisante : « M'évaluer »
grisé, raison en une ligne. « Détails » (composant `Aide`) : niveau cible du
code, banque admise et répartition, bande de garde, réservées et déjà vues,
écartées, et le tirage Complet (« M'évaluer sur toute la banque »). Phrase
de la visite corrigée (`content/tutoriel.ts`) : la bande de garde est dans
« Détails ». Le tutorat, l'administration ~~et le mode test~~ gardent le réglage
complet (question 105 et lecture de « l'agent ») ; depuis la question 142
(09/12/2026), le mode test montre le réglage de l'agent.

**Vérifié.** `npm run verifier` vert. Parcours de bout en bout, sous le profil
imposé : trois pastilles et leur libellé, phrase de règles, « M'évaluer »
ouvert, aucun choix de tirage ni de mode, « Détails » replié puis ouvert
(bande de garde, tirage Complet, niveau cible du code) ; « M'entraîner »
absent sans permission, présent et menant à l'entraînement une fois permis ;
banque insuffisante (module hors périmètre) : « M'évaluer » grisé et sa
raison. Les évaluations des codes de poste partent de « M'évaluer ».

**Relecture du lot 2 (09/12/2026).** Écrans de l'agent mesurés à 1366, 1024,
820, 768, 390 et 320 px, avec et sans mode zone (rattachement, accueil,
réglage avec et sans entraînement, « Détails » ouverts, passation, corrigé,
« Mes résultats », Repères, fiche de l'agent) : un seul débord, antérieur au
lot, corrigé — en mode zone à 320 px, « Je ne sais pas » d'une QIM sortait de
5 px de la page ; le libellé passe à la ligne dans sa pastille. Côté serveur,
aucun chemin du poste ne contourne le rattachement ni la permission
d'entraînement (correction, traces, sauvegarde en cours, documents, émission,
rejeu des ratées). Écarté : les images des questions (`/api/images`) restent
servies à toute session ; elles ne s'obtiennent que par le quiz, fermé sans
rattachement, et la vérification de session du parcours s'en sert.

## Cibles tactiles : 44 px dès que le pointeur est un doigt (08/12/2026, question 116, choix a)

**Question.** Sur iPad en paysage, les items du tiroir (32 px), les croix de
fermeture du tiroir et de la visite (32 px), les puces de filtre (36 px) et
l'interrupteur de vue du volet (32 px) restent sous la cible tactile ; le
balayage du 26/09 ne mesurait qu'au seuil AA de 24 px.

**Décidé.** Une seule règle `@media (pointer: coarse)` donne `var(--cible)`
(44 px) en hauteur minimale à toute commande hors du texte courant : liens de
navigation, boutons, summary, puces, croix de fermeture. Les liens dans une
phrase sont exclus (WCAG 2.5.8). Le 32 px resserré reste à la souris
(décision du 19/09 maintenue). Les deux points de rupture qui se chevauchent
à 992 px (62rem et 61,9375rem) sont alignés.

**Coût accepté.** Le tiroir peut de nouveau déborder d'un iPad en paysage
(692 px pour 679 mesurés le 22/09) : à mesurer à la réalisation ; s'il
déborde, il défile plutôt que de masquer d'autres entrées.

**Fait (08/12/2026).** Une seule règle `@media (pointer: coarse)` dans
`app/globals.css` donne `var(--cible)` en hauteur minimale aux boutons,
summary, listes déroulantes, rôles bouton / interrupteur / onglet, puces,
liens du volet, de l'accès rapide, du sommaire et des bascules de vue, et aux
croix de fermeture du Menu et de la visite (gardées carrées : 44 × 44). Les
liens dans une phrase n'y entrent pas ; à la souris, rien ne change. Elle
remplace les règles éparses du volet. Les deux requêtes `max-width: 62rem`
passent à `61.9375rem` : à 992 px, volet permanent et tiroir ne
s'appliquent plus ensemble. « Revoir la présentation » n'est plus masqué au
doigt : le volet, déjà borné à la hauteur de l'écran, défile.

**Vérifié.** `npm run verifier` : 548 tests verts. Avant la règle, le relevé
des garde-fous de la question 139 trouvait au doigt 128 commandes sous
44 px sur les écrans du parcours (interrupteur « Vue apprenant », entrées,
intitulés et croix du Menu, croix et « Passer » de la visite).

**Relecture (09/12/2026).** Le garde-fou corrigé (question 139) a relevé
d'autres liens qui se tiennent seuls, hors d'une phrase, sous 44 px au
doigt : fil d'Ariane, lien seul d'une cellule de tableau (journal :
673 relevés, personnel), d'un en-tête de carte, d'une légende ou d'une
rangée d'actions, liens annexes du circuit et de l'accueil, logo. Ils
entrent dans la même règle tactile. Mesuré à 1024 × 768 au doigt : le volet
d'administration montre 639 px pour 673 à 966 px de contenu selon l'écran,
et défile ; aucune entrée n'est masquée.

## Corrigé en pastilles (08/12/2026, question 117, choix a)

**Question.** Le corrigé empile un en-tête dense, un encart d'explication,
une légende, toutes les questions corrigées en entier, la fiche de synthèse,
l'encart « ne vaut pas habilitation » et 3 à 5 boutons : le résultat s'y
perd.

**Décidé.** En tête, le verdict et le score en grand. Puis une rangée de
pastilles, une par question, juste ou fausse, avec un texte lu, cliquable
vers son détail. Seules les questions ratées sont dépliées ; les justes se
déplient au besoin (justifications par proposition gardées, question 85).
La fiche de synthèse reste visible (question 59). Boutons : « Module
suivant », « Rapport de session », « Mes modules », et « Refaire les
ratées » seulement si le tutorat a permis l'entraînement sur ce module
(question 140). L'explication d'un verdict indéterminé ou non concluant et
la phrase « ne vaut pas habilitation » restent en clair (question 108). La
correction côté serveur et le rapport ne changent pas.

**Coût accepté.** Une question juste n'est plus relue d'emblée ; le barème
(bande, tirage) recule sous l'en-tête.

**Fait (09/12/2026).** Dans `components/Evaluation.tsx`, corrigé propre à la
vue de l'agent : verdict et score agrandis ; explication du verdict
(`expliquerVerdict`) en clair ; une rangée de pastilles numérotées, une par
question, « ✓ » ou « ✗ » et la couleur, nom lu « Question N : juste /
fausse », lien vers son détail (qu'il déplie) ; bande, tirage et réservées en
une légende sous l'en-tête ; chaque question dans un repli, seules les
ratées ouvertes, la correction détaillée inchangée (justifications par
proposition comprises) ; fiche de synthèse visible ; phrase « ne vaut pas
habilitation » ; boutons « Module suivant », « Rapport de session », « Mes
modules » (accueil) et « Refaire les ratées » si l'entraînement est permis.
« Nouveau tirage » et « Revoir le module » quittent ce corrigé (liste fermée
de la décision). Le serveur et le rapport ne changent pas ; la gestion ~~et le
mode test~~ garde son corrigé ; depuis la question 142 (09/12/2026), le mode
test montre celui de l'agent.

**Vérifié.** `npm run verifier` vert. Parcours de bout en bout : verdict,
score, une pastille par question avec nom lu et lien, ratées seules
dépliées, juste dépliée depuis sa pastille, explication et phrase
d'habilitation présentes, liens « Rapport de session » et « Mes modules »,
pas de rejeu sans permission ; permis, « Refaire les ratées » repasse les
ratées en entraînement.

## Une grille agents × modules en pastilles (08/12/2026, question 118, choix a)

**Question.** L'avancement par module est calculé
(`content/avancement-agent.ts`) mais affiché agent par agent, sur sa fiche ;
le Répertoire de Personnel ne donne que le dernier rapport émis par critère.

**Décidé.** Une vue « Grille » dans Personnel, à côté du Répertoire, qui
reste en place avec son export CSV (finalité 2 du registre). Une ligne par
agent actif, une colonne par module, avec un filtre obligatoire (filière ou
bloc) pour borner la largeur. Dans chaque case, la pastille d'état avec son
mot (question 106). La mention « avant arbitrage, ne vaut pas habilitation ».
Un clic ouvre la fiche de l'agent. Réservée à l'administration (question
105).

**Coût accepté.** Peu lisible sur téléphone. Un agent non rattaché n'a pas de
traces : la grille ne doit pas le montrer « pas commencé » s'il a des
rapports émis ; la façon de le signaler est à fixer à la réalisation.

**Fait (09/12/2026, lot 4).** `/admin/personnel/grille`, onglet « Grille » de
Personnel, refusé au tutorat et au poste par le serveur ; le Répertoire et son
export restent. Sans filière ni bloc choisi : « Choisissez une filière ou un
bloc. », pas de grille. Colonnes : les modules au programme (du code, ou
déposés et publiés) de la filière — tronc commun compris, comme au Pilotage —
et du bloc. Lignes : les agents actifs. Dans chaque case, la pastille de la
question 106 avec son mot, et le détail fin (« lu », « entraîné »,
« indéterminé », « pas commencé »…) ; lien vers la fiche de l'agent, cible
pleine ; la colonne des agents reste en vue quand la carte défile. Mention
« Avant arbitrage : ne vaut pas habilitation. » en tête. Agent non rattaché
(fixé à la réalisation) : faute de toute évaluation conservée sur le module,
la case prend le verdict brut scellé de son dernier rapport non annulé, avec
le détail « rapport émis » ; elle n'est donc jamais « pas commencé » quand un
rapport existe. Règles dans `content/grille-agents.ts`, lectures dans
`lib/grille-db.ts`.

Défaut connu du même écran corrigé : à 1 024 px, le tableau « Identifiants
d'agents » broyait ses cellules (dates, « clos », « Rouvrir » coupés lettre
par lettre). Ses cellules courtes ne se coupent plus (`.tableau-agents`) ; le
tableau prend sa largeur et la carte défile de côté (règle du 08/12/2026).

**Vérifié.** Tests : périmètre obligatoire, colonnes de la filière ou du bloc,
déposés non publiés écartés ; cases d'après la trace, puis d'après le rapport
émis le plus récent faute de trace, jamais remplacées par un rapport quand une
évaluation est conservée. Parcours de bout en bout : sans périmètre, l'avis ;
sous la filière Chimiothérapie, la colonne du module des statistiques, l'agent
non rattaché « rapport émis », l'agent rattaché d'après sa trace, chaque
pastille avec son mot, un clic vers la fiche.

## Rapport imprimé : une phrase de statut, des mentions non répétées (08/12/2026, question 119, choix a)

**Question.** Environ 250 mots d'explication par rapport : encadré « ne vaut
pas habilitation » (50 mots), note sous les visas (30), notice du détail
(55), objet de chaque visa (environ 15), phrase de conservation au pied de
chaque page, numéro écrit deux fois en tête.

**Décidé.** Une phrase de statut en page 1 : « Preuve de l'étape 2
seulement, ne vaut pas habilitation (chapitre IV de la fiche) » (question 7,
mention gardée en version courte). Objets des visas du tuteur et du
pharmacien en 3 ou 4 mots, le visa du pharmacien restant celui qui ne
prononce pas l'habilitation (question 9) ; l'attestation de l'apprenant
reste imprimée telle qu'elle est enregistrée. La notice du détail est
remplacée par la légende des pastilles de la page 1 (question 111), qui
explique aussi « éliminatoire », « réservée » et « obligatoire ». La phrase
de conservation est imprimée une fois, en annexe. Le numéro est écrit une
seule fois. Textes seulement, aucune logique touchée ; l'empreinte porte sur
la forme canonique et ne change pas.

**Coût accepté.** Trois tests de `test/rapport.test.ts` à adapter.

**Fait (09/12/2026).** Phrase de statut imprimée une fois, en page 1, telle
que décidée, suivie de la procédure. L'encadré « Ce rapport ne vaut pas
habilitation » et la note sous les visas sont retirés : la phrase de statut
dit l'une et l'autre (renvoi au chapitre IV). Corrigé (09/12/2026, question
160, choix b) : la note sous les visas est revenue entière, en page 1 ;
l'encadré reste retiré. Objets imprimés : tuteur
« Prend connaissance du résultat », pharmacien « Réception de la preuve » ;
l'attestation de l'apprenant telle qu'elle est enregistrée. L'écran de
l'administration garde les objets entiers (`objet` et `objetImprime` de
`QUALITES_VISA`). La notice du détail est remplacée par la légende des
pastilles, qui explique « éliminatoire », « réservée » et « obligatoire ».
La phrase de conservation est imprimée une fois, en fin d'annexe, avec le
statut complet (« en service depuis le … »), la procédure et « Dates à
l'horloge du serveur, heure de Paris » ; elle ne reprend plus le numéro. Le
numéro est écrit une fois en tête de page 1 (retiré de la ligne de
contexte) ; il reste au pied et sur la ligne d'annexe (question 125).

**Vérifié.** `test/rapport.test.ts` adapté (encadré, pied du mode test,
phrase de conservation) ; tests du lot : phrase de statut une fois, encadré,
note et notice absents, objets courts, légende, conservation une fois en
annexe, numéro une fois en tête.

## Quiz accessibles : propositions de QIM groupées, touche « suivant » (08/12/2026, question 120, choix a)

**Question.** Les boutons Vrai / Faux / Je ne sais pas d'une QIM ne sont pas
groupés avec leur proposition : un lecteur d'écran annonce « Vrai » cinq
fois sans dire pour laquelle (audit Z4). La touche « suivant » du clavier
virtuel, déclarée sur le schéma à écrire, ne mène pas au champ suivant
(audit Z3). L'audit du 24/09 les avait laissés sans décision.

**Décidé.** Chaque proposition de QIM forme un groupe (`role="radiogroup"`)
nommé par son texte, comme le schéma le fait déjà. Sur le schéma à écrire,
la touche « suivant » fait passer au champ suivant ; sur le dernier, elle
ne fait rien de trompeur.

**Coût accepté.** À contrôler au lecteur d'écran et sur iPad réel, où le
comportement de « suivant » reste [à vérifier].

**Fait (08/12/2026).** Dans `components/Evaluation.tsx`, les trois boutons
Vrai / Faux / Je ne sais pas de chaque proposition de QIM forment un groupe
`role="radiogroup"` nommé par le texte de la proposition
(`aria-labelledby`). Dans `components/SchemaQuestion.tsx`, chaque champ du
schéma à écrire annonce « suivant » et Entrée y passe au champ suivant ; le
dernier annonce « terminé » (`enterKeyHint="done"`) et Entrée n'y fait
rien : auparavant, Entrée soumettait le formulaire de l'évaluation et
ouvrait le récapitulatif.

**Vérifié.** `npm run verifier` : 548 tests verts. Le parcours de bout en
bout vérifie, sur l'évaluation complète, les cinq groupes nommés de la QIM
et leurs trois boutons, les indications « suivant » / « terminé », le
passage au champ suivant et l'absence de récapitulatif sur le dernier
champ. Le lecteur d'écran et l'iPad réels restent [à vérifier], comme la
décision le prévoit.

## Pas d'agent non rattaché (08/12/2026, question 121, réponse libre)

**Question.** Posée : où le geste de rattachement (identifiant d'agent et
code personnel) reste-t-il visible quand l'accueil passe en pastilles et que
les textes sont repliés ? Sans rattachement, évaluations, lectures et
reprises ne sont pas conservées (`lib/progression.ts`).

**Réponse.** « Pas de possibilité d'agent non rattaché. » Aucune des trois
options proposées : le rattachement n'est plus un encart à placer, c'est une
condition d'entrée.

**Décidé.** Quand la conservation est active (`CONSERVATION_RAPPORTS=
pseudonyme`), un apprenant (profil poste) ne peut ouvrir ni un module, ni un
quiz, ni une lecture sans être rattaché : la session de poste le mène d'abord
à l'écran de rattachement, et le serveur refuse une évaluation, une lecture
ou un entraînement sans rattachement. Un code de poste relié à un
identifiant (question 99) rattache d'office, comme aujourd'hui. L'encart
d'identité du réglage (« Ce n'est pas moi : me détacher ») reste : se
détacher ramène à l'écran de rattachement.

**Hors du champ, par lecture de la réponse (à corriger si besoin).** En mode
de conservation « aucune », il n'existe pas d'identifiant d'agent : rien ne
change. Le mode test du tutorat et de l'administration (« rien n'est
enregistré ») n'est pas concerné.

**Effets sur les décisions du jour.** Question 118 : le cas de l'agent non
rattaché disparaît pour les nouveaux tests ; les rapports émis avant, sans
rattachement, restent à signaler dans la grille. Question 109 : l'accueil du
poste ne porte plus d'encart de rattachement. Questions 140 et 141 : un
entraînement permis est toujours enregistré sous l'identifiant.

**Coût accepté.** Un agent qui a oublié son code personnel ne peut plus rien
faire avant qu'un tuteur le réinitialise. Le parcours de bout en bout, qui
passe aujourd'hui des évaluations sans rattachement, est à reprendre.

**Fait (09/12/2026).** Règle pure `rattachementExige` (`lib/liaison.ts`) :
session de poste (tuteur en formation compris), base, conservation
`pseudonyme`, hors mode test. Nouvel écran `/rattachement` (identifiant et
code personnel ; sous un code relié, le code personnel seul, choisi la
première fois) ; l'accueil, `/`, la page d'un module et celle de son quiz y
mènent tant que le rattachement manque (`exigerRattachement`). Le serveur
refuse alors la correction (évaluation comme entraînement), les traces
(lecture, entraînement, évaluation en cours), les documents déposés et
l'émission d'un rapport. Rattaché, l'agent arrive sur l'accueil ; « Se
détacher » et « Ce n'est pas moi : me détacher » ramènent à l'écran de
rattachement. L'encart de rattachement de l'accueil disparaît. Le code
personnel reste exigé sous un code relié (« d'office » lu comme
« identifiant pris du code », question 99 maintenue).

**Vérifié.** `npm run verifier` : 549 tests (un nouveau sur la règle). Le
parcours de bout en bout passe par l'écran de rattachement pour chaque code de
poste (intérimaire, code jetable, code relié, profil imposé, parcours, tuteur
en formation) ; il vérifie les renvois de l'accueil, du programme, d'un module
et d'un quiz, les refus du serveur (403) avant le rattachement, le retour au
rattachement après « me détacher ». Les évaluations que le profil imposé
passait sans rattachement portent désormais sur B1-02, rattaché.

## « Ne vaut pas habilitation » à l'écran : corrigé, accueil et pied de page (08/12/2026, question 122, choix b)

**Question.** La phrase figure à sept endroits côté agent : en-tête de
l'accueil, encart du module, en-tête de l'évaluation, corrigé, haut du
programme, pied de chaque page, et une variante dans la barre de passation
(« ce n'est pas un avancement d'habilitation »).

**Décidé.** Retirés : la variante de la barre de passation, l'encart du
module et l'en-tête de l'évaluation. Gardés : le corrigé, l'en-tête de
l'accueil et le pied de chaque page (question 108). Le haut du programme et
les Repères ne sont pas touchés par cette question. Le texte réglementaire
(questions 7 et 47) reste donc lu à l'arrivée, au résultat et sur chaque
page.

**Revient sur.** La question 91, qui maintenait la phrase sur l'écran
d'évaluation : l'agent ne la lit plus juste avant de commencer, mais au
corrigé et en pied de page.

**Coût accepté.** Les étapes du parcours de bout en bout qui attendent la
phrase sur l'évaluation sont à adapter.

**Fait (09/12/2026).** Dans la vue de l'agent (session de poste ~~hors mode
test~~, mode test compris depuis la question 142) : la barre de passation dit « Avancement de cette session. », l'en-tête
de l'évaluation garde le seuil et la règle éliminatoire sans la phrase,
l'encart de la page du module n'a plus la phrase. Gardés : le corrigé (« Ce
résultat ne vaut pas habilitation »), l'en-tête de l'accueil et le pied de
chaque page. La gestion ~~et le mode test~~ garde ses textes ; depuis la
question 142 (09/12/2026), le mode test a ceux de l'agent.

**Vérifié.** `npm run verifier` vert. Parcours de bout en bout, sous le profil
imposé : en-tête de l'évaluation et page du module sans la phrase, pied de
page avec elle, barre de passation « Avancement de cette session. » ; la
phrase au corrigé et sur l'accueil est vérifiée par les étapes des questions
117 et 109.

## Écrans de l'administration : notices supprimées (08/12/2026, question 123, choix b)

**Question.** Environ 220 mots au-dessus du composeur de parcours, environ
100 sous « Identifiants d'agents » (placés là par la question 91, lot 1),
18 légendes sur la fiche d'un rapport dont un long paragraphe d'aide au visa,
purges toujours visibles.

**Décidé.** Les notices explicatives des écrans de l'administration
(Personnel, fiche de l'agent, Rapports, fiche d'un rapport, Pilotage,
tableau d'administration) sont supprimées, sans repli. Seuls restent les
messages affichés au moment d'agir : confirmations, avertissements d'une
purge, refus, erreurs.

**Gardé, par lecture de la réponse (à corriger si besoin).** Ce que d'autres
décisions exigent à l'écran et qui n'est pas une notice : la phrase
« Aucune échéance n'est prononcée ici » sur l'ancienneté (question 49), la
mention de la table de correspondance tenue hors du site (question 28), et
les mentions toujours visibles de la question 108 (« document qualité »,
phrase d'habilitation, explication du verdict). Les purges gardent leur
avertissement, qui s'affiche au moment d'agir.

**Revient sur.** Le placement des aides de la question 91 (lot 1), qui
disparaissent.

**Coût accepté.** Les règles retirées de l'écran devront être redites
ailleurs : Repères et visite guidée, à reprendre à la réalisation. Les
étapes du parcours de bout en bout qui lisent ces notices sont à adapter.

**Fait (09/12/2026, lot 4).** Pour l'administration seule (question 105 ;
~~le tutorat garde ses notices~~ ; correction du 09/12/2026 : la question 143
les retire aussi pour le tutorat), sans repli ni texte de remplacement :
- Personnel : l'introduction ; sous « Identifiants d'agents », tout sauf la
  phrase de la correspondance tenue hors du site (question 28).
- Fiche de l'agent : l'introduction ; l'aide de 220 mots du composeur de
  parcours (restent les codes reliés et, pour un tuteur, la phrase de
  supervision).
- Rapports : l'introduction, la notice de la purge toujours visible (son
  avertissement s'affiche toujours après « Compter »), l'encart du mode sans
  conservation.
- Fiche d'un rapport : la note du paquet d'archivage, la consigne de la
  mention à recopier, l'aide de l'édition avec le nom (reste « Reportez-vous à
  la correspondance tenue par le pharmacien responsable »), la note du retrait
  postérieur, l'aide de l'arbitrage, l'aide du visa du tuteur (reste
  l'avertissement « Vérifiez que l'identifiant … est bien celui de l'agent
  évalué »), l'aide du visa du pharmacien (sauf « Il ne prononce pas
  l'habilitation. », revenue au bouton par la question 148), la note de
  l'annulation. Restent
  l'explication du verdict, les refus, verrous et avertissements.
- Pilotage : l'introduction, la phrase « Lu sur les rapports émis… », l'encart
  du mode sans conservation, la ligne de fin (l'ancienneté et les questions
  manquées sont traitées par la question 132).
- Codes d'accès (le « tableau d'administration ») : l'introduction et les cinq
  aides du formulaire de création et de la liste ; les avertissements des
  formulaires de révocation, de réinitialisation et de suppression restent.
Non fait : les règles retirées ne sont redites ni dans les Repères ni dans la
visite (coût accepté ci-dessus) — la consigne du lot excluait tout texte de
remplacement ; ~~à trancher, les Repères étant lus aussi par les postes~~
tranché par la question 144 : redites nulle part.

**Vérifié.** Tests : branches sur le rôle, ~~notices du tutorat présentes~~
(retirées depuis, question 143), mentions exigées (correspondance, ancienneté, explication du verdict) toujours
écrites, notice de purge retirée et avertissement gardé, aucun repli « Aide »
ajouté. Parcours de bout en bout : Personnel, fiche de l'agent, Rapports,
fiche d'un rapport, Pilotage et Codes d'accès sans les notices pour
l'administration ; ~~Personnel, Rapports et Pilotage du tutorat avec les
leurs~~ (sans, depuis la question 143).

## Empreinte : complète une fois en page 1, 12 caractères ailleurs (08/12/2026, question 124, choix a)

**Question.** Le rapport imprime 16 caractères de l'empreinte dans le pied
et 12 dans chaque visa ; elle n'est entière que sur l'écran
d'administration et dans le JSON du paquet (questions 32 et 33).

**Décidé.** L'empreinte complète (64 caractères hexadécimaux, chasse fixe,
8 pt) est imprimée une fois en page 1, sous les visas. Le pied de page et les
visas en portent les 12 premiers caractères, la même longueur partout. La
vérification reste celle de la question 48 : retrouver le rapport par son
numéro et comparer son empreinte au JSON du paquet, sans recopie à la main.

**Coût accepté.** Une ligne de plus sur une page 1 serrée (question 111). Le
jeu d'essai de `test/rapport.test.ts`, qui utilise une empreinte de 16
caractères, est à adapter. 12 caractères hexadécimaux font 48 bits : assez
pour repérer une pièce, la preuve d'intégrité étant le recalcul complet.

**Fait (09/12/2026).** `empreinteCourte` (12 caractères,
`LONGUEUR_EMPREINTE_COURTE`) dans chaque visa signé et au pied de chaque
page ; l'empreinte entière (64 caractères hexadécimaux, chasse fixe, 8 pt)
une fois, en page 1, sous les visas. Seul l'affichage change : le calcul
(`lib/sceau.ts`, SHA-256 de la forme canonique du résultat et de
l'identifiant) est intact, et les rapports déjà émis gardent leur empreinte.

**Vérifié.** Tests : empreinte entière une seule fois, sous les visas ;
toute autre occurrence fait 12 caractères, jamais 13. Parcours de bout en
bout : la même chose sur le rapport A4 servi, ses trois visas à 12
caractères.

## Rapport imprimé : en-tête complet en page 1, une ligne en annexe (08/12/2026, question 125, choix a)

**Question.** L'en-tête (28 mots) et le pied (51 mots) se répètent sur
chaque page par `thead` et `tfoot` : environ 790 mots sur 10 pages.

**Décidé.** En-tête complet (logos aux tailles de la question 41, titre,
référence) en page 1 seulement ; la référence peut y passer à la ligne. En
annexe, une ligne : logos réduits en hauteur, « Annexe — RAP-… », date. Le
pied de chaque page est ramené au statut court et au numéro ; la mention de
statut (Document qualité, Phase d'essai ou Mode test) reste sur chaque page
(question 7). L'empreinte de 12 caractères suit la question 124.

**Coût accepté.** Les logos réduits de l'annexe sont une variante à vérifier
sous la charte des Hôpitaux de Vendée (question 41). La page 1 sortant de la
structure `thead`/`tfoot`, il faut vérifier à l'impression réelle que le
pied, porteur du statut, y est toujours imprimé.

**Fait (09/12/2026).** En-tête complet en page 1 seulement, hors de toute
répétition ; la référence passe à la ligne (numéro, puis date d'édition).
L'annexe a son en-tête d'une ligne, répété par `thead` : ~~logo des Hôpitaux de
Vendée en 14 px, logo de l'unité en 22 px (le second logo d'unité n'y est
pas)~~ les trois logos de la page 1 à 22 px chacun depuis la question 163
(choix b, 09/12/2026), « Annexe — RAP-… » (le critère quand le rapport n'a pas de numéro), date
d'édition. Le pied (`tfoot`, en page 1 comme en annexe) porte le statut court
(Document qualité, Phase d'essai ou ESSAI), le numéro et les 12 caractères de
l'empreinte ; ce qu'il portait d'autre passe en fin d'annexe (question 119).
À l'impression, la page 1 a la hauteur d'une page : son pied tombe en bas.

**Vérifié.** PDF A4 : statut et numéro en bas de la page 1 et de chaque
page d'annexe, ligne d'annexe en tête de chacune. Les logos réduits restent à
vérifier sous la charte des Hôpitaux de Vendée (question 41).

## Une échelle de cinq tailles et un plancher à 14 px (08/12/2026, question 126, choix a)

**Question.** 33 tailles de texte à l'écran ; 86 déclarations sur 171 sous
14 px (jusqu'à 8 px). Lecture debout, à distance, sur iPad avec des gants.
Les jetons du CSS (point 6 de la question 90) n'avaient pas été retenus le
02/10.

**Décidé.** Cinq jetons de taille dans `app/globals.css` : 14, 16 et 19 px,
et deux tailles de titre (h2, h1). Plancher de 14 px pour tout texte à
l'écran ; ne sont pas concernées les graduations des schémas SVG et
l'impression (rapport, questions 111 et 114). La pastille d'état (question
106), à 12 px en attendant, passe à 14 px.

**Revient sur.** Le refus du point 6 de la question 90 (02/10) et le constat
laissé « non corrigé » le 22/09 pour les 11 px.

**Coût accepté.** Les écrans denses de l'administration et le volet
s'allongent : la hauteur du volet sur iPad en paysage est à remesurer avec
la question 116 (débord possible, alors il défile). Les étapes du parcours
de bout en bout qui lisent des étiquettes par innerText sont à vérifier.
Tous les écrans sont à revoir à l'œil.

**Fait (08/12/2026).** Cinq jetons dans `app/globals.css` : `--taille-14`
(plancher), `--taille-16`, `--taille-19`, `--taille-h2`, `--taille-h1`.
Toutes les tailles d'écran du fichier y sont ramenées (178 déclarations :
sous 15 px → 14, de 15 à 17 px → 16, de 18 à 20 px → 19, au-delà → h2 ou
h1), ainsi que les tailles écrites dans les pages (titres de
l'administration). La pastille d'état passe de 12 à 14 px. Hors échelle,
comme décidé : les graduations des graphiques SVG (`.graduation`), la
feuille d'impression et le rapport A4 ; restent aussi les 18 px du mode
zone, les 16 px imposés aux champs sur iOS et l'introduction animée. Les
deux petites vignettes de secours (aperçu du parcours, modules hors
périmètre), où le code tenait en 8 et 9 px, n'écrivent plus rien : le
code est déjà écrit à côté, à 14 px.

**Vérifié.** `npm run verifier` : 544 tests verts. Le plancher est
contrôlé dans le parcours de bout en bout par la question 139.

**Relecture (09/12/2026).** Mesure à 1366, 1024, 820, 768, 390 et 320 px
(et en mode zone) des écrans traversés : quatre débords de page, tous
antérieurs au lot sauf l'aggravation du dernier par le passage à 14 px,
corrigés — grille de cartes et colonnes de la connexion (`min(…, 100%)`) à
320 px, modules consultés à 390 et 320 px (titre coupé d'un « … » dans sa
puce), empreinte du rapport dans la légende de l'en-tête (191 px à 390 px).
Après correction : aucun débord aux six largeurs.

## La page programme devient « Mes résultats » pour le poste (08/12/2026, question 127, choix a)

**Question.** Pour le poste, / empile bandeau d'accueil, choix Intégration
ou Maintien, carte « Mon programme », 4 tuiles, barre de badges, recherche,
blocs repliés, documents, section rapport et « Ma progression » : 3,5 écrans
sur poste. Les modules passent sur l'accueil en pastilles (question 109).

**Décidé.** Pour le seul profil poste, / devient « Mes résultats » : le
rapport à télécharger ou à émettre, avec la mention « document qualité » ;
Ma progression ; les documents du profil. Le choix Intégration ou Maintien
reste tant que le tutorat n'a pas fixé de parcours (question 103). La
mention « parcours dégradé » reste visible pour un programme à la carte
(question 50). Les tuiles, la recherche et la carte « Mon programme » sont
retirées. Le tutorat et l'administration gardent la page actuelle.

**Revient sur.** La question 91 (lot 1, blocs repliés) pour le poste.

**Coût accepté.** La recherche par mot-clé disparaît pour le poste. Les liens
vers /#modules (menu, visite, chemin, corrigé) sont à réorienter vers
l'accueil ; `lib/arrivee.ts` et `app/page.tsx` doivent rester d'accord. Le
parcours de bout en bout est à reprendre.

**Fait (09/12/2026).** Pour une session de poste ~~hors mode test~~ (mode test
compris depuis la question 142), `/` montre
« Mes résultats » : en tête « Étapes 1 et 2 sur 6 », le programme suivi (le
programme à la carte avec « parcours dégradé », le parcours fixé, ou le
parcours de la fiche) et la phrase d'habilitation, laissée en place (« le
haut du programme », question 122) ; le choix Intégration / Maintien tant
qu'aucun parcours ni programme à la carte n'est fixé ; la carte du programme à
la carte ; le rapport (mention « document qualité ») ; « Ma progression »
(l'aide du détachement repliée, question 108) ; les documents du profil.
`TableauDeBord` y prend la variante `vueResultats` : ni tuiles, ni barre de
badges, ni recherche, ni carte « Mon programme », ni liste des modules. Liens
réorientés vers l'accueil pour le poste : « Mes modules » du menu, « Revenir à
mes modules » des Repères, « Voir mes modules » d'un module fermé, fil
d'Ariane et « Mes modules » (au lieu de « Retour au programme ») de la page
d'un module et de son quiz ; l'accueil mène à « Mes résultats ». Pour qu'aucun
module ouvert ne disparaisse, l'accueil d'un agent sans parcours ni programme
à la carte ajoute, après ceux de l'intégration, les modules du seul maintien
(`lib/arrivee.ts`, commentaires d'accord avec `app/page.tsx` mis à jour).

**Vérifié.** `npm run verifier` vert. Parcours de bout en bout : sous le profil
imposé, « Mes résultats » (rapport puis « Ma progression », mention « document
qualité », ni composition, ni modules, ni recherche, ni tuiles du programme,
choix Intégration / Maintien présent, adresse forgée sans effet), filière et
niveau lus sur l'accueil ; intérimaire (mention « parcours dégradé », rien à
choisir, aucun module) ; parcours fixé (plus de choix, sur-titre du
parcours). Les modules ouverts, relevés jusque-là sur `/`, le sont sur les
pastilles de l'accueil.

## Menu d'administration allégé (08/12/2026, question 128, choix a)

**Question.** 26 liens en 6 sous-menus pour l'administration ; deux doublons
réels (« Signalées » et Suivi › Signalements ; « Écrire une question » et le
bouton « Nouvelle question »).

**Décidé.** Pour l'administration (question 105) : le groupe Formation est
retiré ; Questions passe de 6 à 4 liens (Banque, À vérifier, Déposer, Mises
en situation) ; Squelette et Réglages fusionnent en un sous-menu
« Paramétrage ». La recherche « Aller à » trouve toujours tout. Le tutorat
garde son menu.

**Revient sur.** Les questions 81, 89 et 91 (lot 2) pour l'administration.

**Coût accepté.** Gain modeste (un intitulé, trois liens dans des sous-menus
déjà repliés). Le programme n'est plus accessible directement avec les
droits de gestion, seulement par la vue apprenant (mode test). Le parcours de
bout en bout et la visite guidée (`content/tutoriel.ts`) sont à reprendre.

**Fait (09/12/2026, lot 4).** Menu composé par `content/menu-gestion.ts`
(le gabarit racine lui passe la session). Pour l'administration : groupe
Formation hors du volet et du panneau ; Questions à quatre liens (Banque, À
vérifier, Déposer, Mises en situation) ; Squelette et Réglages fondus en
« Paramétrage » (pictogramme des réglages, dix liens). Les liens retirés
— Formation, « Signalées », « Écrire une question » — portent
`rechercheSeule` : ni le volet ni le panneau ne les montrent, la recherche
« Aller à » les trouve ; 26 liens d'administration avant, 26 trouvables
après. Le tutorat garde son menu lien pour lien. Visite de l'administration :
« le sous-menu Squelette » devient « le sous-menu Paramétrage ».

**Vérifié.** Tests : sous-menus et liens visibles de l'administration, liens
de la recherche seule, Paramétrage, menu du tutorat inchangé, volet et
panneau qui écartent ces liens hors d'une recherche. Parcours de bout en bout :
volet sans Formation, cinq sous-menus, Questions à quatre liens, Paramétrage
qui se déplie ; panneau sans Formation, « mes modules », « signalées » et
« écrire une question » trouvés par la recherche puis de nouveau absents ;
pictogrammes du volet et du tiroir ; menu du tutorat avec Formation,
« Signalées » et Squelette.

## Menu du poste : ce qui sert au quiz (08/12/2026, question 129, choix a)

**Question.** Pour le poste, le menu compte 9 à 11 entrées, surtout des
écrans de lecture ; l'en-tête porte la barre « Rechercher un écran », Mode
zone et Quitter.

**Décidé.** Pour le seul profil poste : Repères en une seule entrée (la page
/reperes) ; « Ma progression » et « Mes évaluations » fusionnées en « Mes
résultats » (question 127) ; pas de barre de recherche. Restent : Vos données
(à un geste de chaque écran, décision RGPD du 22/09), Mode zone et Quitter.
Les entrées suivent les nouvelles adresses de l'accueil (question 109) et de
« Mes résultats ».

**Revient sur.** La question 93 (barre de recherche pour tous) pour le poste.

**Coût accepté.** Moins de cibles pour la recherche, y compris par le bouton
Menu sur téléphone. La vérification des entrées du menu dans le parcours de
bout en bout est à adapter.

**Fait (09/12/2026).** Dans `app/layout.tsx`, pour une session de poste ~~hors
mode test~~ (mode test compris depuis la question 142), le volet et l'accès rapide ont quatre entrées directes : Accueil
(« Mon habilitation », /accueil, ses modules en pastilles), « Mes résultats »
(/, rapport et progression, avec l'identifiant rattaché), Repères (/reperes)
et l'onglet RGPD (« Vos données et vos droits »). La barre « Rechercher un
écran » de l'en-tête n'est pas rendue ; Mode zone et Quitter restent. Le
tutorat et l'administration gardent leur menu ~~, comme le mode test~~ ;
depuis la question 142 (09/12/2026), le mode test a celui de l'agent.

**Vérifié.** `npm run verifier` vert. Parcours de bout en bout, sous le profil
imposé : liens du volet (les quatre, dans l'ordre), identifiant porté par
« Mes résultats », mêmes entrées dans l'accès rapide, pas de barre de
recherche, Mode zone et Quitter présents.

## Mode zone : une liste de composants agrandis (08/12/2026, question 130, choix b)

**Question.** Le mode zone passe body à 18 px, mais les tailles en rem
restent sur une base de 16 px : propositions de quiz à 16 px, légendes à
13 px. Le bouton ne dit pas qu'il est activé (audit Z4).

**Décidé.** Le mode zone agrandit une liste explicite de composants, tenue à
un seul endroit de `app/globals.css` sous `html[data-zone="1"]` : au moins
les propositions de quiz, les pastilles (d'état et du corrigé) et les
légendes, avec les autres textes de l'évaluation repérés à la réalisation.
Le bouton affiche « Mode zone : activé » quand il l'est. La décision A6 du
21/09 est respectée : réglage par poste, sans effet sur le poste de bureau,
mise en page inchangée.

**Coût accepté.** Une liste à tenir à jour : un composant oublié reste
petit. Chaque nouveau composant de l'agent devra y être ajouté ; la
réalisation ajoute une vérification au parcours de bout en bout sur les
composants listés.

**Fait (08/12/2026).** Sous `html[data-zone="1"]`, un seul bloc
d'`app/globals.css` liste les composants agrandis : propositions de quiz
(choix, propositions de QIM, séquences, rangs, texte à trous), pastilles
(état d'un module, corrigé, questions de la barre), légendes (`.legende`,
légendes du schéma, barème, avertissement, numéro de question) et les autres
textes de l'évaluation (passation, énoncé, mise en situation, réglage du
tirage, barre de passation, récapitulatif, en-tête du résultat, corrigé,
justifications, signalement). Dans ces composants, les trois tailles de
texte montent d'un cran (14 → 16, 16 → 18, 19 → 21 px) ; titres et mise en
page inchangés, poste de bureau non touché tant que le mode est coupé. Le
bouton affiche « Mode zone : activé » quand il l'est (`aria-pressed`
gardé).

**Vérifié.** `npm run verifier` : 548 tests verts. Le parcours de bout en
bout contrôle le libellé du bouton dans les deux états, et la taille des
composants listés présents sur la page d'un module et sur le réglage d'une
évaluation (légendes, choix), un cran au-dessus en mode zone.

## Rapport de session à plusieurs critères : une synthèse commune (08/12/2026, question 131, choix c)

**Question.** Le rapport de session que l'apprenant télécharge
(`components/TableauDeBord.tsx`, « Télécharger le rapport de session ») peut
couvrir plusieurs critères ; avec une synthèse d'une page et une annexe
(question 111), l'ordre des pages était à fixer.

**Décidé.** Une seule page de synthèse commune, qui liste tous les critères
de la session (pour chacun : verdict, score, seuil, rangée de pastilles),
avec une seule zone de signatures ; puis les annexes, chacune titrée par son
critère.

**Portée, par lecture de la réponse (à corriger si besoin).** Cela vaut pour
le rapport de session téléchargé par l'apprenant. Les rapports émis et
scellés restent une pièce par critère, chacun avec sa page 1 et ses visas
(questions 7 et 111) : la question ne les visait pas.

**Coût accepté.** Une seule zone de signatures pour plusieurs critères :
quand ce document sert de pièce signée à la main (conservation désactivée),
une signature vaut pour tous les critères de la session ; un critère à
reprendre ne peut pas être signé à part. Une synthèse à beaucoup de critères
peut déborder la page : la règle de repli de la question 111 s'applique.

**Fait (09/12/2026).** Plusieurs critères : la page 1 porte « Rapport de
session — N critères », la phrase de statut, l'identification, puis, par
critère (A, B, C…), son titre, son tirage et sa date, son verdict, son score,
ses points, son seuil et sa bande, s'il y a lieu arbitrage, échec
éliminatoire et exclusions, sa rangée de pastilles ; une seule légende, une
seule zone de visas. Suivent les annexes « Annexe A — critère … », chacune
sur une page neuve ; ~~les réservées de chaque critère passent en tête de son
annexe~~ les réservées de chaque critère sont en page 1, sur la ligne de son
critère, depuis la question 164 (choix b, 09/12/2026). Un seul critère : la
page 1 individuelle. Les rapports émis restent
une pièce par critère, sans changement.

**Vérifié.** PDF A4 d'un rapport de session à trois critères (10, 12 et 15
questions, sans conservation, visas à signer à la main) : synthèse commune et
zone de visas sur la page 1, annexes dès la page 2, 16 pages. Tests : trois
blocs, trois rangées, une zone de visas, trois annexes titrées dans l'ordre.
Corrigé (09/12/2026) : avec la ligne des réservées par critère (question 164)
et la note sous les visas (question 160), ce même rapport déborde ; la règle
de repli joue (visas, note et pied en page 2, annexes dès la page 3, 17
pages).

## Pilotage resserré pour l'administration (08/12/2026, question 132, choix a)

**Question.** Le Pilotage compte 8 chiffres-clés et 7 sections, dont trois
répètent d'autres écrans : « Questions les plus manquées » (sur les rapports
émis, quand Statistiques lit tous les essais), « En attente d'un acte »
(recoupe Rapports et « À faire »), « Ancienneté des quiz » (liste agent ×
module).

**Décidé.** Pour l'administration (question 105) : gardés, les chiffres-clés
(dont « En attente d'un acte »), les verdicts, l'évolution, la répartition
des scores et le classement par critère. Retirée, « Questions les plus
manquées », avec un renvoi vers Statistiques. La liste « En attente d'un
acte » devient un lien chiffré vers Rapports filtré. « Ancienneté des quiz »
passe dans Personnel, toujours lue sur les seuls rapports clos et sans
échéance (question 49). Le Pilotage du tutorat (Suivi) ne change pas.

**Coût accepté.** Les liens « Quiz de plus de 24 mois » (`content/acces-
rapide.ts`), l'étape Suivre, la visite guidée et le parcours de bout en bout
sont à rediriger. La liste déplacée garde la phrase « Aucune échéance n'est
prononcée ici » (questions 49 et 123).

**Fait (09/12/2026, lot 4).** Pour l'administration : chiffres-clés (dont
« En attente d'un acte »), verdicts, évolution, répartition des scores et
classement par critère gardés ; « Questions les plus manquées » remplacé par
le lien « Questions les plus manquées : les Statistiques » (requête non lue) ;
la liste « En attente d'un acte » devient trois liens chiffrés — à arbitrer, à
viser par le tuteur, à viser par le pharmacien — vers Rapports filtré sur
l'étape, et sur le module et le début de la période s'ils sont choisis ;
chaque nombre est celui que montre la liste ouverte (même requête,
`comptesParEtape`). Filière, niveau et bloc n'ont pas de filtre dans
Rapports : sous eux, ces liens ~~comptent au-delà du périmètre du cartouche~~
s'affichent sans chiffre depuis la question 146.
« Ancienneté des quiz » passe dans Personnel, onglet « Ancienneté »
(`/admin/personnel/anciennete`), réservé à l'administration, toujours sur les seuls rapports clos, avec la
phrase « Aucune échéance n'est prononcée ici ». Redirigés pour
l'administration : « Quiz de plus de 24 mois » d'« À faire », et l'arrêt
Suivre du circuit (lien « Ancienneté des quiz »). Le Pilotage, « À faire » et
le circuit du tutorat ne changent pas ; sa visite non plus.

**Vérifié.** Tests : renvoi aux Statistiques, liens vers Rapports, requêtes
des questions manquées et de l'ancienneté non lues pour l'administration ;
« À faire » et arrêt Suivre redirigés pour elle seule ; visite de
l'administration corrigée, celle du tutorat intacte. Parcours de bout en bout :
le lien « 1 à viser par le pharmacien » ouvre Rapports filtré sur ce seul
rapport ; Pilotage de l'administration sans ancienneté ni questions manquées ;
ancienneté dans Personnel, datée, sans échéance ; Pilotage du tutorat intact.

## Liste des rapports : pagination, filtres en base (08/12/2026, question 133, choix b)

**Question.** La liste des rapports lit les 300 plus récents ; le verdict
retenu et l'étape fine sont filtrés ensuite par la page, si bien qu'au-delà
de 300 rapports ces filtres ne voient pas les plus anciens. Ni qui a visé ni
quand n'apparaissent dans la liste.

**Décidé.** La liste est paginée sur le modèle du Journal (question 90). Les
filtres verdict retenu et étape passent dans la requête en base : ils
portent sur tous les rapports, pas sur les 300 derniers. Pas de colonne
« Visas » : la colonne Statut dit déjà quel visa manque ; qui a visé et
quand restent sur la fiche du rapport et dans le registre CSV.

**Coût accepté.** Pour savoir qui a visé et quand, il faut ouvrir le rapport
ou le CSV. Le verdict retenu après arbitrage (`rapportRetenu`) doit être
calculable en SQL : à vérifier à la réalisation.

**Fait (09/12/2026, lot 4).** Pour l'administration (question 105 ; pour le
tutorat aussi depuis la question 143) :
`pageRapports` (`lib/rapports.ts`) lit une page de 100 rapports, des plus
récents aux plus anciens, sous tous les filtres en base — module, recherche,
période, et l'étape fine et le verdict retenu, qui portent donc sur tous les
rapports. Pages sur le modèle du Journal : « ← Les plus récents »,
« Rapports plus anciens → », curseur `suite` = instant d'émission à la
microseconde et identifiant, validé par `lireCurseur` (forme et date réelle)
puis passé en paramètres ; un curseur mal formé vaut la première page. Taille
bornée entre 1 et 100. Le compte retenu et les nombres du filtre Statut
(`comptesParEtape`) sortent de la même requête. Index ajouté de façon
idempotente dans `lib/schema.ts` : `CREATE INDEX IF NOT EXISTS rapports_emis
ON rapports (emis_le DESC, id DESC)`, sans réécriture de ligne. ~~Le tutorat
garde sa liste des 300 plus récents.~~ Correction (09/12/2026) : la question
143 (choix b) donne la liste paginée au tutorat aussi.

« Calculable en SQL » vérifié : le verdict retenu que la page affiche
(`decisionEnregistree`) recalcule `decider` sur le détail scellé moins les
exclusions fixées ; il est transcrit une fois dans `lib/verdict-sql.ts`
(points arrondis au centième, score arrondi comme `Math.round`, bande du
barème scellé, éliminatoire, tirage minimal, puis arbitrage), sans toucher
`lib/decision.ts`. Le Pilotage, lui, lit toujours le verdict brut scellé sans
exclusions (`lib/pilotage-db.ts`, inchangé).

**Vérifié.** Tests : curseur (aller-retour, formes et dates refusées, texte
injecté refusé), requêtes paginées sans autre interpolation que des fragments
constants, taille bornée, index idempotent avant la sécurité des lignes ; sur
la base locale, dans un schéma jetable, 400 rapports tirés au hasard
(barèmes, exclusions, éliminatoires, notes fractionnaires, arbitrages) : même
verdict brut, verdict retenu, score et étape en SQL que `decisionEnregistree`,
rapport par rapport, les quatre verdicts représentés ; pages de 7 sous cinq
combinaisons de filtres, chaque rapport retenu une fois, dans l'ordre, compte
égal ; curseur hors des lignes, page vide. Parcours de bout en bout : chaque
option du filtre Statut montre le nombre qu'elle annonce, étapes et verdicts
font le total, curseur forgé ignoré.

## Introduction et visite guidée inchangées (08/12/2026, question 134, choix c)

**Question.** L'introduction animée (15 s, une fois par session de
navigateur, avant la connexion, donc pour tous les profils) et la visite du
poste (5 étapes) précèdent le premier module.

**Décidé.** Rien ne change dans leur principe : l'introduction garde sa durée
et sa fréquence (question 82 et décision du 27/09 maintenues), la visite du
poste garde ses étapes. Seuls les textes de la visite que d'autres décisions
du jour rendent faux sont corrigés à la réalisation : modules sur l'accueil
en pastilles (109), pastille qui ouvre le quiz (112), « Mes résultats »
(127), identifiant exigé avant tout quiz (121), Pilotage (132).

**Coût accepté.** Jusqu'à 15 s et 5 clics avant de voir un module la
première fois ; sur un poste partagé, l'introduction se rejoue à chaque
nouvelle session de navigateur.

**Fait (09/12/2026, lot de l'agent).** Introduction intacte ; visite du poste
toujours en cinq étapes (`content/tutoriel.ts`, version ~~inchangée : rien ne la
fait reparaître~~ passée à 2 par la question 154, qui la fait reparaître une
fois). Textes corrigés : « Vos modules » mène à l'accueil et dit
les pastilles et le quiz ouvert par la pastille (109, 112) ; « Votre
programme » mène au programme des Repères (la carte « Mon programme » a
disparu, 127) et dit que « M'entraîner » n'apparaît que là où le tuteur l'a
permis — la phrase « Découverte sert à lire et à s'entraîner » était devenue
fausse avec les questions 115 et 140, du même jour ; « L'évaluation et son
rapport » range la bande de garde dans « Détails » (115) ; « Votre
progression » dit l'identifiant exigé avant tout module et mène à « Mes
résultats » (121, 127). La visite du tutorat et celle de l'administration ne
sont pas touchées (question 132 hors de ce lot).

**Vérifié.** `npm run verifier` vert (`test/tutoriel.test.ts` : adresses,
libellés, aucun écran d'administration, aucune invitation à composer). Le
parcours de bout en bout parcourt les cinq étapes à la première connexion d'un
code de poste et vérifie chaque texte corrigé.

## Version du modèle de rapport : aucune mention, un seul rendu (08/12/2026, question 135, choix c)

**Question.** L'empreinte ne couvre pas le rendu : la nouvelle mise en page
(questions 111 à 125) n'invalide aucun rapport ni visa. Mais le HTML est
recalculé à chaque impression et à chaque paquet : une réimpression sort au
nouveau modèle, différente de la copie classée.

**Décidé.** Un seul rendu, le nouveau, pour tous les rapports, y compris
ceux émis avant. Aucune mention de version de modèle sur le rapport. Le
repère reste l'étiquette vN du dépôt (questions 21 et 41) ; le JSON garde
« rapport/2 ».

**Coût accepté.** Un auditeur peut voir deux présentations d'une même pièce
(copie classée à l'ancien modèle, réimpression au nouveau) sans rien sur le
papier qui l'explique : la réserve de la question 24 reste ouverte. Le même
numéro, la même empreinte et les mêmes visas permettent de les rapprocher ;
la procédure qualité devra le dire. Un paquet reproduit contient un HTML
différent du paquet classé pour la même empreinte (question 33).

**Fait (09/12/2026).** Rien à retirer : le rapport n'a jamais porté de
version de modèle ; il n'en porte pas. Un seul constructeur
(`construireRapport`) rend tous les rapports, émis avant comme après ; aucun
chemin de rendu ne dépend de la date d'émission. Le JSON garde « rapport/2 ».

**Vérifié.** Tests : ni « modèle de rapport », ni « version », ni
« rapport/2 » dans le rendu d'un rapport actuel ni dans celui d'un rapport
ancien, qui sort au même modèle ; parcours de bout en bout : de même sur le
rapport A4 servi.

## Statut d'essai scellé à l'émission (08/12/2026, question 136, choix b)

**Question.** La procédure est scellée à l'émission depuis le 02/10/2026,
mais la mise en service est lue au rendu : un rapport émis en phase d'essai
et réimprimé après `MISE_EN_SERVICE` porte « Document qualité · en service
depuis le … », contrairement à `docs/DEPLOIEMENT.md`. La base est unique et
rétiquetable (question 23).

**Décidé.** Le statut du rapport (phase d'essai ou en service) est scellé à
l'émission dans une colonne, comme la procédure. Le rendu, la mention de
preuve (`lib/mention.ts`) et les écrans de l'administration lisent cette
valeur, jamais `MISE_EN_SERVICE` du moment. Un rapport émis en phase d'essai
reste « Phase d'essai — ne vaut pas preuve » à toute réimpression.

**Règle de repli pour les rapports déjà émis (sans valeur scellée).** Leur
statut se déduit de la date d'émission comparée au jour de `MISE_EN_SERVICE`
(heure de Paris). Cette déduction est faite au rendu, sans écrire en base ;
la remplir une fois pour toutes dans la colonne serait une écriture en
production, qui exige « fais-le dans la base ».

**Coût accepté.** Un changement de schéma (colonne ajoutée par la migration
au démarrage, à valider avant tout déploiement en production). Le repli
garde, pour l'existant seulement, la faiblesse d'une variable modifiable sans
trace.

**Fait (09/12/2026).** Colonne `rapports.mise_en_service` (TEXT), ajoutée
par la migration idempotente de `lib/schema.ts` : `ALTER TABLE rapports ADD
COLUMN IF NOT EXISTS mise_en_service TEXT DEFAULT NULL`. Comme
`procedure_reference` : la date de mise en service si le rapport est émis en
service, une chaîne vide en phase d'essai, NULL pour un rapport émis avant.
Le défaut est NULL, et non une valeur, à dessein : aucune ligne n'est
réécrite, et un rapport déjà émis reste reconnaissable pour la règle de
repli. À l'émission (`emettreRapport`), ~~la valeur est calculée en SQL sur
`NOW()`, l'instant même d'`emis_le` : `MISE_EN_SERVICE` si le jour
d'émission, à l'heure de Paris, est ce jour-là ou après, sinon vide~~ la
valeur scellée est, depuis la question 158 (choix c, 09/12/2026),
`MISE_EN_SERVICE` dès qu'elle est renseignée, quel que soit le jour
d'émission, sinon vide (`statutScelleAEmission`), sans comparaison de dates
ni conversion en date. Le rendu
(`app/admin/rapports/[id]/rendu.ts`, impression et paquet), la mention de
preuve de la fiche et de la liste des rapports lisent
`miseEnServiceDuRapport` (`lib/statut.ts`) : la valeur scellée, ou, pour NULL,
la règle de repli au rendu (`miseEnServiceAEmission` : date d'émission
comparée au jour de `MISE_EN_SERVICE`), sans écriture en base. Le statut
d'essai est une colonne, hors du contenu scellé : l'empreinte n'est pas
touchée, et les rapports déjà émis restent vérifiables par le chemin de la
question 48. Restent sur la valeur du moment, hors du champ de la décision :
le rapport de session téléchargé, qui n'est pas émis, et le mode test, qui
porte toujours « ESSAI ». ~~Le registre CSV et le JSON du paquet ne portent pas
le statut (inchangés).~~ Le registre CSV et le JSON du paquet portent le
statut depuis la question 161 (choix b, 09/12/2026). Aucune écriture dans la base de production : la
colonne y sera ajoutée par la migration au premier démarrage, à valider avant
tout déploiement.

**Vérifié.** Tests : règle d'émission et de repli à l'heure de Paris (heures
d'été et d'hiver, émission le jour même), valeur scellée prioritaire sur
`MISE_EN_SERVICE` dans les deux sens, rapport et mention lisant la même
valeur, rendu et écrans de l'administration sans lecture du moment, migration
présente une fois avant la sécurité au niveau des lignes. Sur la base locale,
dans un schéma jetable : un rapport inséré avant la migration, puis le schéma
rejoué deux fois — même emplacement de ligne, même fichier de table (pas de
réécriture), valeur NULL, empreinte intacte, une seule colonne ; la règle SQL
de l'émission, lue dans `lib/rapports.ts`, donne le même statut que la règle
du rendu sur cinq cas. Parcours de bout en bout : le rapport émis porte la
date de mise en service ; scellé vide, il s'imprime « Phase d'essai » et sa
mention commence par « Phase d'essai — ne vaut pas preuve » malgré
`MISE_EN_SERVICE` ; sans valeur, il se déduit de sa date d'émission ;
l'empreinte ne bouge pas.

## Étiquettes d'information : cinq rôles, une seule définition (08/12/2026, question 137, choix a)

**Question.** `.etiquette` compte 11 variantes définies à trois endroits de
`app/globals.css` ; « obligatoire » et « pharmacien » partagent une couleur ;
« poste » utilise une couleur écrite en dur ; `attention` sert à plusieurs
sens sans rapport.

**Décidé.** Une seule définition regroupée et cinq rôles : neutre ;
important (obligatoire, éliminatoire) ; code ; rôle (profil) ; corrigé
(correct / incorrect, décision du 05/10, couleurs inchangées). Les
étiquettes qui disent un état passent à la pastille commune (question 106),
appel par appel. `ok` et `site` restent pour l'origine base / site. Les
capitales sont retirées. Les couleurs viennent des jetons, aucune en dur.

**Coût accepté.** Une soixantaine d'appels et des sélecteurs du parcours de
bout en bout à reprendre ; la couleur exacte des pastilles du corrigé,
vérifiée par le parcours, doit rester intacte.

**Fait (08/12/2026).** Une seule définition regroupée dans `app/globals.css`
(« Étiquettes d'information ») : neutre (`.etiquette`, `--neutre`),
important (`--important`), code (`--code`), rôle (`--role`), corrigé
(`--correct`, `--incorrect`), plus `--ok` et `--site` pour la seule origine
base / site. Les variantes `--attention`, `--obligatoire`, `--pharmacien`,
`--poste` et `--echec` disparaissent ; capitales retirées ; couleurs par
jetons, dont deux nouveaux (`--marque-accent-fond`, `--turquoise-fond`, qui
remplace le turquoise écrit en dur). Les pastilles du corrigé gardent fond et
texte exacts. Appel par appel : obligatoire, éliminatoire et ce qui appelle
un geste (à vérifier, brouillon, révoqué, niveau à préciser, signalement
ouvert, à revoir, taux d'erreur, verrouillé, échéance de maintien, parcours
dégradé, texte à rédiger, image ou module à choisir, sans corrigé, verdict
non acquis ou indéterminé) → important ; publié, validé, retiré, clos,
actif, renseigné, défini, acquis → neutre ; formats (QCM, Schéma…) et codes
de module de la banque → code ; profils de la connexion, rôle d'un code,
tutorat et lieux des étapes des Repères → rôle. Un seul appel disait un état
de module au sens de la pastille : « À rédiger » du programme complet des
Repères, qui passe à la pastille commune. Restent étiquettes, faute d'état
de pastille qui leur corresponde : le statut éditorial d'un module (publié,
brouillon, retiré) et « Texte à rédiger » sur la carte de l'apprenant, qui
porte déjà sa pastille (une seule par carte, question 106).

**Vérifié.** `npm run verifier` : 548 tests verts. Le parcours de bout en
bout suit les nouvelles classes et contrôle désormais aussi la couleur du
texte des pastilles du corrigé (blanc), en plus de leur fond.

## Verre dépoli et fond animé gardés (08/12/2026, question 138, choix c)

**Question.** Environ 19 surfaces floutées et quatre formes floutées animées
en fond ; la passation de design demandait un repli opaque pour les postes
anciens, jamais fait (point 5 de la question 90, non retenu le 02/10).

**Décidé.** Rien ne change : le verre dépoli clair et le fond animé restent
(question 89 maintenue). Le texte y tient l'AA (6,09:1, calculé).

**Coût accepté.** Le coût sur les postes anciens n'a jamais été mesuré : à
observer lors des vérifications sur les postes et l'iPad réels ; un défaut
constaté rouvrirait la question.

## Garde-fous automatiques : cibles et taille minimale (08/12/2026, question 139, choix a)

**Question.** Le balayage du 26/09 ne mesure ni les contrastes ni les cibles
au-dessus de 24 px ; aucun outil de contraste n'est installé.

**Décidé.** Le parcours de bout en bout reçoit deux contrôles bloquants, sur
les écrans qu'il traverse déjà : au pointeur tactile, toute commande hors du
texte courant mesure au moins 44 px de haut (question 116) ; tout texte
affiché à l'écran mesure au moins 14 px (question 126). Exceptions tenues
dans le test, chacune motivée : graduations des schémas SVG, impression,
liens dans une phrase (WCAG 2.5.8). Le contraste reste mesuré à la main ;
aucune dépendance n'est ajoutée.

**Coût accepté.** Un parcours plus long et une liste d'exceptions à tenir.
Ces contrôles ne s'activent qu'une fois les questions 116 et 126 réalisées.

**Fait (08/12/2026).** `e2e/parcours.e2e.js` : à chaque étape réussie
(`ok`), avant de la compter, chaque écran ouvert du parcours est contrôlé tel
qu'il est (dépliés, corrigé, tiroir ouvert compris), à sa largeur. Son DOM,
sans scripts, est rendu dans un contexte tactile à part (`hasTouch` :
`pointer: coarse`, `hover: none`) — émuler le doigt sur la page du parcours
y laissait `hover: none` collé pour la suite. Deux contrôles bloquants : toute
commande hors du texte courant (liens, boutons, summary, listes, rôles
bouton / interrupteur / onglet) mesure au moins 44 px de haut ; tout texte
affiché mesure au moins 14 px. Exceptions tenues et motivées dans le test :
graduations des schémas SVG, impression (non appliquée à l'écran mesuré ;
le rapport A4 n'est pas un écran), liens dans une phrase (affichés en ligne
dans un bloc qui porte d'autre texte). Rien de masqué, replié, hors page ou
réservé aux lecteurs d'écran n'est mesuré. Aucune dépendance ajoutée.

**Vérifié.** Le relevé fait avant la question 116 trouvait 128 commandes
sous 44 px et aucun texte sous 14 px ; après elle, aucune faute sur les
écrans contrôlés. Une page d'essai prouve que le contrôle voit un texte de
12 px, un bouton de 30 px, un lien seul de 17 px et un texte SVG de 10 px,
et ignore un lien dans une phrase, une graduation et un texte réservé aux
lecteurs d'écran. `npm run verifier` : 548 tests verts.

**Relecture (09/12/2026).** Défaut trouvé et corrigé : dans la copie mesurée,
l'animation d'entrée des pages (`.entree-page`, opacité de 0 à 1) repartait
de zéro, si bien que tout le contenu principal passait pour masqué et
échappait au contrôle ; le « aucune faute » ci-dessus ne valait que pour
l'en-tête et le volet. Les animations finies sont désormais menées à leur
terme avant la mesure, `noscript` est retiré de la copie, un lien étiré
(`::after` couvrant son bloc, arrêts du circuit) est mesuré par le bloc
qu'il couvre, et chaque faute nomme son parent. Relevé alors : 867 fautes,
toutes des cibles (aucun texte sous 14 px), corrigées par la règle de la
question 116 ; relevé suivant : 0. Chaîne complète : voir le paragraphe
« Vérifié (fin du lot 1) » ci-dessous.

**Vérifié (fin du lot 1, 09/12/2026).** `chaine.sh` : `npm run verifier`
(548 tests verts), `npm run build`, deux passes du parcours de bout en bout
sur base vide, 123 étapes chacune, garde-fous actifs à chaque étape, 0 erreur
de page, les trois mêmes lignes de console qu'avant le lot (deux 403
attendus, un refus d'encadrement attendu) ; « fin 0 ».

**Vérifié (fin du lot 2, 09/12/2026).** Après les questions 121, 140-141,
109, 112, 115, 117, 122, 127, 129 et 134 et la relecture : `chaine.sh` —
`npm run verifier` (552 tests verts), `npm run build`, deux passes du parcours
de bout en bout sur base vide, 123 étapes chacune, garde-fous actifs, 0 erreur
de page, les trois mêmes lignes de console (deux 403 attendus, un refus
d'encadrement attendu) ; « fin 0 ».

**Vérifié (fin du lot 3, 09/12/2026).** Après les questions 111, 114, 119,
124, 125, 131, 135 et 136 : `chaine.sh` — `npm run verifier` (566 tests
verts), `npm run build`, deux passes du parcours de bout en bout sur base
vide, 124 étapes chacune (une de plus : le statut scellé de la question
136), garde-fous actifs, 0 erreur de page, les trois mêmes lignes de console
(deux 403 attendus, un refus d'encadrement attendu) ; « fin 0 ».

**Vérifié (fin du lot 4, 09/12/2026).** Après les questions 105, 110, 113,
118, 123, 128, 132 et 133 : `chaine.sh` — `npm run verifier` (583 tests, dont
17 nouveaux ; sans `DATABASE_URL`, 581 verts et 2 ignorés, les deux preuves sur
base locale), `npm run build`, deux passes du parcours de bout en bout sur
base vide, 129 étapes chacune (cinq de plus : arrivée du pharmacien et lien
chiffré, écran « Tests », grille, liste des rapports et notices, refus et
écrans du tutorat), garde-fous actifs, 0 erreur de page, les trois mêmes
lignes de console (deux 403 attendus, un refus d'encadrement attendu) ;
« fin 0 ». Sonde hors dépôt (base locale remplie de 130 rapports, 12 agents),
de 1 366 à 320 px, avec et sans mode zone : accueil de l'administration
(circuit replié et déplié), Tests, Grille (bloc, filière à 41 colonnes, sans
périmètre), Ancienneté, Personnel, fiche de l'agent, Rapports (pages 1 et 2,
filtres), fiche d'un rapport, Pilotage, Codes d'accès, Barème : aucun débord,
aucune cellule broyée, aucune erreur de page.

**Corrigé (revue du lot 4, 09/12/2026).** La sonde ne tenait pour broyée
qu'une cellule de moins de trois caractères de large et de plus de cinq lignes
de haut : elle laissait passer les mots coupés en deux lignes. Les captures
montraient « Évaluatio-n » dans l'écran « Tests » dès 1 280 px, « Ann-ulé-s »
et « Cl-os » dans sa colonne Étape à 1 024 px, et « RAP-/2026/-013/0 »,
« 17/11/20/26 » dans la liste des rapports à 1 024 px. Sonde durcie : tout mot
de quatre caractères ou plus sans tiret, rendu sur plus d'une ligne, est
signalé. Correctif dans `app/globals.css`, `app/admin/personnel/tests/page.tsx`
et `app/admin/rapports/page.tsx` : ces deux tableaux ne coupent plus qu'entre
les mots ; date, agent, nature et score (Tests), numéro, date, agent, statut
et mention (Rapports) ne se coupent pas ; chaque tableau défile de côté dans
son cadre, comme le répertoire du Personnel ; le lien de l'étape garde un seul
enfant, pour que libellé et numéro ne forment plus deux colonnes étroites. La
liste des rapports étant commune, le tutorat reçoit le même affichage. Après
correctif, la sonde durcie ne signale plus rien sur Tests et Rapports, de
1 366 à 320 px, avec et sans mode zone. Elle signale encore des mots coupés,
hors du périmètre du lot, sur la fiche de l'agent (dès 1 024 px), la fiche
d'un rapport (année du numéro à 1 024 px ; empreinte, coupable par nature) et
le Personnel à 390 et 320 px : laissés en l'état, signalés.

**Vérifié (questions 156 à 165, 09/12/2026).** Après les questions 156, 158,
160, 161, 163 et 164 : `chaine.sh` — `npm run verifier` (607 tests verts,
dont 12 nouveaux et une preuve sur base locale), `npm run build`, deux passes
du parcours de bout en bout sur base vide, 133 étapes chacune (une de plus :
les documents du mode test, question 156), garde-fous actifs, 0 erreur de
page, les trois mêmes lignes de console (deux 403 attendus, un refus
d'encadrement attendu) ; « fin 0 ». Sonde d'affichage (celle de la question
149, base locale vidée, 1 366 à 320 px, avec et sans mode zone) : aucun
débord ; seule différence avec le journal de référence, la liste des mots
coupés de la fiche de l'agent à 320 px, plafonnée à quatre, où « 2026 » cède
la place à « indéterminé » — page non touchée par ces questions, sonde jouée
après minuit à Paris, quand la date affichée change de largeur.

## Mode test : la vue de l'agent (09/12/2026, question 142, choix a)

**Question.** Le lot 2 réserve la vue de l'agent à une session de poste hors
mode test ; le mode test du tutorat et de l'administration garde les anciens
écrans et ne montre donc plus ce que voit l'agent.

**Décidé.** Le mode test bascule sur la vue de l'agent : accueil en
pastilles, réglage et corrigé réduits, « Mes résultats », menu réduit, textes
de l'agent. Les contrôles d'accès propres au poste (programme du code,
rattachement, permission d'entraînement) ne changent pas.

**Coût accepté.** En mode test, le tuteur n'a plus d'accès direct au
programme complet ni aux boutons « Nouveau tirage » et « Revoir le module » ;
il quitte le mode test pour les retrouver.

**Fait (09/12/2026).** Deux notions séparées dans `lib/profil-impose.ts` :
`vueDeLAgent(session, base)` — présentation de l'agent, vraie pour toute
session de poste avec base, mode test compris — et `profilImpose`, inchangé,
qui porte les contrôles (programme du code, filière et niveau imposés,
parcours, rattachement, permission d'entraînement, refus 403) et reste nul en
mode test. Toute session à profil imposé a la vue ; le mode test a la vue sans
aucun contrôle de plus ni de moins. Passent à `vueDeLAgent` :
`app/accueil/page.tsx` (grille en pastilles), `app/page.tsx` (« Mes
résultats », ~~documents montrés filtrés au profil~~ tous les documents
depuis la question 156 (choix b, 09/12/2026), pas de liens vers les
programmes à la carte des autres codes), `app/layout.tsx` (menu en quatre
entrées, pas de barre de recherche), `app/module/[id]/page.tsx` et
`app/module/[id]/evaluation/page.tsx` (fil d'Ariane et retour « Mes modules »,
phrase d'habilitation retirée de l'encart et de l'en-tête, `vueAgent` de
`components/Evaluation.tsx` : réglage en trois pastilles, corrigé en
pastilles, barre de passation), `app/reperes/page.tsx` (programme complet
sans liens, retour à l'accueil) et `Progression` (aide repliée). Restent sur
`profilImpose` : `niveauImpose`, `entrainementPermis`, les filtres servis du
programme, les routes `api/evaluation`, `api/progression`, `api/signalement`,
`api/fichiers` et l'émission.
- Accueil du mode test (`lib/arrivee.ts`) : sans parcours ni programme de code,
  la fiche du profil choisi au départ du test — intégration, puis les modules
  du seul maintien, par `programmeDuCodeDePoste(null, filière, niveau)`, comme
  pour un code de poste de ce profil ; les modules sans question grisés. Sans
  filière ou sans niveau, celle d'un code qui n'en porte pas (le socle), et un
  avis d'une ligne dit de terminer le test pour choisir un profil : la vue de
  l'agent n'a plus « Composer le programme ».
- Le test s'ouvre sur `/accueil` (`actionDemarrerEssai`, et l'interrupteur de
  l'administration sans page gardée, `basculerVue`) ; la page « Tester en
  apprenant » ne propose plus « au choix, à l'écran ». Le profil de
  l'interrupteur se garde encore depuis une adresse qui en porte un.
- Sortie : le bandeau « Mode test … Terminer le test » est hors du menu, dans
  l'en-tête de chaque page ; l'interrupteur « Vue apprenant » de
  l'administration reste en tête du volet et de l'accès rapide.
- Entraînement : `entrainementPermis` hors profil imposé vaut vrai (question
  140 : « le tutorat, l'administration et le mode test gardent
  l'entraînement ») ; inchangé, le mode test montre donc « M'entraîner » au
  réglage et « Refaire les ratées » au corrigé.
- Site sans base : anciens écrans (`vueDeLAgent` faux).

**Vérifié.** `npm run verifier` : 554 tests (deux nouveaux sur `vueDeLAgent` :
ses cas, et pour toute session, profil imposé ⇒ vue de l'agent, mode test ⇒
aucun contrôle, entraînement permis, seul le module sans question fermé ;
`test/essai.test.ts` suit l'arrivée sur `/accueil`). Chaîne complète verte,
deux passes de 123 étapes, aucune erreur de page, les trois lignes de
console connues (deux 403, un frame-ancestors). Le parcours de bout en bout
démarre le test de l'administration au profil Chimiothérapie N2 : arrivée sur
l'accueil en pastilles au profil choisi, liens vers le quiz, plus de chemin,
menu en quatre entrées, pas de barre de recherche, « Terminer le test »
visible ; « Mes résultats » sans composition ni modules ; réglage en trois
pastilles avec « M'entraîner », aucun choix de tirage, niveau cible du profil
dans « Détails » ; corrigé en pastilles, ni « Nouveau tirage » ni « Revoir le
module », phrase d'habilitation ; rapport ESSAI émis, base identique avant et
après. Interrupteur : arrivée sur l'accueil sans profil et son avis, menu de
l'agent, profil gardé depuis l'adresse d'un module puis repris. Tutorat : même
arrivée. Profil N1a : module sans question grisé, sans lien, et un module
ouvert menant à son quiz. Garde-fous 44 px et 14 px verts à chaque étape.
Sonde hors dépôt (base locale vidée, 1366 à 320 px, avec et sans mode zone) :
accueil avec et sans profil, réglage (Détails fermés et ouverts), corrigé,
« Mes résultats » et Repères du mode test sans aucun débord ; « Terminer le
test » dans l'écran à 390 et 320 px.

## Notices supprimées et liste des rapports paginée : aussi pour le tutorat (09/12/2026, question 143, choix b)

**Question.** Le lot 4 applique les questions 123 et 133 à l'administration
seule, au titre de la question 105 : le tutorat garde ses notices et sa liste
des 300 rapports les plus récents, dont les filtres verdict et étape ne voient
pas les plus anciens.

**Décidé.** Les deux valent aussi pour le tutorat : les notices retirées par
la question 123 (Personnel, fiche de l'agent, Rapports, fiche d'un rapport,
Pilotage, Codes d'accès) le sont pour les deux rôles, avec les mêmes
exceptions (correspondance tenue hors du site, phrase d'ancienneté,
explication du verdict, avertissements des purges et des visas, refus) ; la
liste des rapports est paginée par 100, filtres étape et verdict retenu en
base, pour les deux rôles. Le reste du chantier administration (questions
110, 113, 118, 128, 132) reste à l'administration seule : la question 105
tient pour lui.

**Coût accepté.** Les écrans du tutorat changent, ce que la question 105
évitait ; le tuteur perd les notices qui expliquaient ces écrans.

**Fait (09/12/2026).** Les branches « notice du tutorat » du lot 4 sont
retirées, sans texte de remplacement :
- Personnel (`app/admin/personnel/page.tsx`) : l'introduction ; sous
  « Identifiants d'agents », une seule phrase pour les deux rôles, celle de la
  correspondance tenue hors du site. Les onglets restent à l'administration.
- Fiche de l'agent (`app/admin/personnel/[id]/page.tsx`) : l'introduction et
  l'aide du composeur de parcours ; restent les codes reliés, la phrase de
  supervision d'un tuteur et l'encart qui dit au tutorat qu'il lit sans
  toucher le parcours d'un tuteur (un refus).
- Rapports (`app/admin/rapports/page.tsx`) : l'introduction et l'encart de
  la page « conservation non activée » ; la liste lit `pageRapports` et
  `comptesParEtape` pour les deux rôles, curseur `lireCurseur` /
  `ecrireCurseur` compris. La liste des 300 plus récents (`listerRapports`,
  `PLAFOND_RAPPORTS`, `lib/rapports.ts`) et le filtrage après lecture
  (`statutDeLEtape`, `rapportRetenu`, `content/filtres-listes.ts`) ne servaient
  qu'au tutorat : retirés. Le chargement de `rapportsEnAttente` sur cet écran
  ne servait qu'à compter les rapports « à arbitrer » du filtre Statut :
  `comptesParEtape`, qui sort de la même requête que la liste, le remplace. La
  purge reste à l'administration : section, compte des rapports purgeables et
  action (`sessionRequise("admin")`).
- Fiche d'un rapport (`app/admin/rapports/[id]/page.tsx`) : la variable
  `notices` disparaît avec les sept textes qu'elle gardait au tutorat ; restent
  l'explication du verdict, « Reportez-vous à la correspondance… »,
  l'avertissement « Vérifiez que l'identifiant … » au visa du tuteur, les
  verrous et les refus (dont « Le visa du pharmacien responsable demande un
  code d'administration »).
- Pilotage (`app/admin/pilotage/page.tsx`) : l'introduction (et son lien vers
  les Statistiques), la phrase « Lu sur les rapports émis… », l'encart du mode
  sans conservation, la ligne de fin (dont « La purge et le journal sont
  réservés à l'administration »). Le tutorat garde ses sections « Questions
  les plus manquées », « En attente d'un acte » et « Ancienneté des quiz
  validés », avec leurs légendes : elles relèvent de la question 132, que la
  question 143 laisse à l'administration seule.
- Codes d'accès (`app/admin/page.tsx`) : l'introduction et les cinq aides ;
  reste, au tutorat, « Les codes d'administration et de tutorat ne vous sont
  pas accessibles » (un refus).
Aucune restriction de rôle ni de périmètre dans `listerRapports` : la page
reste gardée par `app/admin/layout.tsx` (tutorat ou administration),
`pageRapports` ne reçoit pas la session et lit les mêmes rapports sous les
mêmes filtres. Tests : `test/administration-lot4.test.ts` (trois tests, et
dans la preuve sur base locale l'ancienne requête comparée aux pages),
`test/filtres.test.ts` ; parcours : étape « question 143 » de
`e2e/parcours.e2e.js`.

**Vérifié (09/12/2026).** `npm run verifier` : 586 tests, 586 réussis (583
avant ; trois tests ajoutés : notices retirées écran par écran pour les deux
rôles, mentions gardées, liste paginée pour les deux rôles et purge réservée).
Sur la base locale, l'ancienne requête de la liste des 300 et les pages de
`pageRapports` retiennent les mêmes rapports sous cinq combinaisons de filtres
(statut, module, recherche, période) ; sans filtre, les pages lisent les 400
rapports et gardent les 300 que lisait le tutorat. Chaîne complète (verifier,
build, deux passes du parcours sur base vide) : fin 0, 130 étapes par passe
(129 avant), aucune « ERREUR PAGE », les trois mêmes lignes de console (deux
403 attendus, un frame-ancestors). L'étape « question 143 », en session de
tutorat : six écrans sans leurs notices, mentions et refus gardés ; 105
rapports d'essai insérés dans la base locale puis retirés : page 1 de cent,
page 2 jusqu'au plus ancien, retour aux plus récents, quatre curseurs forgés
ramenés à la page 1, étape et verdict filtrés en base ; fiches à viser (avec
« Vérifiez que l'identifiant… »), à arbitrer et visée (refus du visa du
pharmacien) ; Tests, Grille et Ancienneté toujours refusés, aucun formulaire
de purge. Sonde d'affichage (1366 à 320 px, avec et sans mode zone) : écrans de
l'administration identiques à la sonde de la revue du lot 4 ; en session de
tutorat, Rapports pages 1 et 2, Personnel, fiche de l'agent, fiches d'un
rapport, Pilotage et Codes d'accès ne montrent que les écarts déjà connus
(fiche de l'agent, fiche d'un rapport, Personnel à 390 et 320 px), ligne pour
ligne, aucun débord de page.

## Notices supprimées : redites nulle part (09/12/2026, question 144, choix a)

**Question.** La question 123 prévoyait de redire les explications des notices
supprimées dans les Repères ou la visite guidée ; le lot 4 ne l'a pas fait, la
consigne étant de ne pas remplacer les notices. Depuis la question 143, le
choix vaut aussi pour le tutorat.

**Décidé.** Réponse « À » : rien nulle part. Les notices supprimées ne sont
redites ni dans les Repères ni dans la visite ; la formation des tuteurs et
des pharmaciens se fait de vive voix. Inchangé.

**Coût accepté.** Un nouveau tuteur ou pharmacien n'a plus d'explication
écrite de ces écrans.

## Grille : la case d'un rapport émis sans rattachement (09/12/2026, question 145, choix a)

**Question.** Depuis la question 121, aucun nouveau test ne se fait sans
rattachement ; restent les rapports émis avant, sans évaluation conservée sous
l'identifiant. Le lot 4 montre le verdict brut du dernier rapport non annulé,
avec « rapport émis ».

**Décidé.** Réponse « A » : ce verdict brut avec « rapport émis » est gardé.
Inchangé.

**Coût accepté.** Un rapport arbitré ensuite reste montré à son verdict brut.

## Pilotage : liens sans chiffre sous un filtre filière, niveau ou bloc (09/12/2026, question 146, choix a)

**Question.** « En attente d'un acte » donne trois liens chiffrés vers
Rapports ; chaque chiffre est celui de la liste ouverte. Rapports n'a pas de
filtre filière, niveau ni bloc : sous l'un d'eux, les liens comptaient
au-delà du périmètre du reste du Pilotage.

**Décidé.** Réponse « À » : sous un filtre filière, niveau ou bloc, les trois
liens gardent leur cible et s'affichent sans chiffre. Sans ces filtres, rien
ne change.

**Coût accepté.** Sous ces filtres, il faut ouvrir la liste pour le nombre.

**Fait (09/12/2026).** `lib/pilotage.ts` : `perimetreHorsRapports` (vrai dès
qu'une filière, un niveau ou un bloc est choisi) et `libelleLienAttente`
(« 1 à viser par le pharmacien » avec un nombre, « À viser par le
pharmacien » sans). `app/admin/pilotage/page.tsx`, pour l'administration :
sous ces filtres, `comptesParEtape` n'est pas lu et les trois liens portent le
seul libellé de l'étape — « À arbitrer », « À viser par le tuteur », « À
viser par le pharmacien » —, qui est aussi leur nom accessible ; leur cible
(étape, et module et début de la période s'ils sont choisis) ne change pas.
Le cartouche et le compte de la section, lus au périmètre du Pilotage, ne
changent pas. Le tutorat garde sa liste (question 132).

**Vérifié (09/12/2026).** Tests (`test/relecture-lot4.test.ts`) : les trois
filtres retirent le chiffre, son absence ne laisse aucun nombre dans le
libellé, la cible et les comptes sans filtre ne changent pas. Parcours de bout
en bout, étape « question 146 » : sous filière, niveau puis bloc, les trois
liens s'appellent « À arbitrer », « À viser par le tuteur », « À viser par le
pharmacien », par leur texte comme par leur nom accessible, sans aucun
chiffre ; le dernier ouvre Rapports filtré sur l'étape, où le rapport visé par
le tuteur paraît ; sans ces filtres, « 1 à viser par le pharmacien ». Chaîne
complète (verifier, build, deux passes du parcours sur base vide) : fin 0, 132
étapes par passe (130 avant : les étapes « question 146 » et « question
154 »), aucune « ERREUR PAGE », les trois mêmes lignes de console (deux 403
attendus, un frame-ancestors). `npm run verifier` : 595 tests, 595 réussis
(586 avant).

## Accueil du pharmacien : les quatre chiffres gardés (09/12/2026, question 147, choix a)

**Question.** La question 113 fixe quatre chiffres sur 30 jours ; le lot 4 a
retenu rapports émis, critères acquis (après arbitrage), score moyen, agents
évalués. Recommandé : remplacer « Score moyen » par « Non acquis ».

**Décidé.** Réponse « À », contre la recommandation (b) : les quatre chiffres
restent. Inchangé.

**Coût accepté.** La moyenne n'éclaire aucune décision et peut rassurer à
tort.

## « Il ne prononce pas l'habilitation » au visa du pharmacien (09/12/2026, question 148, choix a)

**Question.** Le lot 4 a retiré cette phrase de l'aide du visa du pharmacien
(fiche d'un rapport), comme une notice. Elle dit la portée du geste au moment
où le pharmacien clôt le rapport.

**Décidé.** Réponse « À » : la phrase revient, en une ligne, près du bouton du
visa du pharmacien.

**Coût accepté.** Une ligne de texte de plus.

**Fait (09/12/2026).** `app/admin/rapports/[id]/page.tsx` : « Il ne prononce
pas l'habilitation. » suit le bouton « Apposer le visa pharmacien et clore »,
dans la même rangée. C'est la phrase d'avant le lot 4, sans sa parenthèse
« (chapitre IV de la fiche) » ni le reste de l'aide, qui restent retirés. Elle
paraît là où paraît le formulaire du visa du pharmacien, donc pour
l'administration seule : le tutorat ne voit pas ce visa et lit toujours « Le
visa du pharmacien responsable demande un code d'administration ». Les
contrôles d'accès ne changent pas.

**Vérifié (09/12/2026).** Test : la phrase, une fois, dans la rangée du bouton
du visa du pharmacien ; ce visa toujours réservé à l'administration. Parcours
de bout en bout : la phrase au bouton avant le visa du pharmacien, une seule
fois ; absente de la fiche visée par le tuteur ouverte en session de tutorat
(étape « question 143 »). Sonde d'affichage : fiche d'un rapport visé par le
tuteur sans écart nouveau, de 1 366 à 320 px. Captures à 1 280 et 390 px : la
phrase à droite du bouton, puis dessous sur téléphone. Chaîne complète : voir
la question 146.

## Libellés du lot 4 : l'accueil du pharmacien s'appelle « Accueil » (09/12/2026, question 149, choix b)

**Question.** Accueil du pharmacien « Visas et résultats », onglet
« Ancienneté » de Personnel, mention de stockage et de conservation en tête
du Barème (sous-menu Paramétrage).

**Décidé.** Réponse « B » : l'accueil du pharmacien s'appelle « Accueil »
(titre de la page et menu). « Ancienneté » et la place de la mention dans le
Barème restent.

**Coût accepté.** Le libellé n'annonce plus le nouveau contenu.

**Fait (09/12/2026).** `app/accueil/page.tsx` : titre `h1` « Accueil » ; le
reste de la page ne change pas (« À viser », les quatre chiffres, « Tous les
tests », le circuit replié). `content/menu-gestion.ts` : le lien de l'accueil
de l'administration s'appelle « Accueil », que la recherche « Aller à »
trouve. Sous-titre du menu : aucun. Les autres rôles montrent « Le circuit »
(tutorat) et « Mon habilitation » (poste), qui ne disent pas cet accueil, et
« Visas et résultats » est écarté ; un sous-titre égal à l'intitulé du groupe
n'est pas répété (`sousTitreOnglet`, `lib/rail.ts`, lu par le volet et par
« Aller à ») : le menu montre « Accueil » seul. La visite de l'administration
ne nommait pas cet écran : son texte et sa version ne changent pas.

**Vérifié (09/12/2026).** Tests : titre, libellé du menu, aucun sous-titre
répété, le tutorat garde « Le circuit », « Visas et résultats » écrit nulle
part dans `app`, `components`, `content` et `lib`. Parcours de bout en bout :
`h1` « Accueil » aux deux passages de l'accueil de l'administration, onglet du
volet « Accueil » seul, sans sous-titre. Sonde d'affichage (copie de celle de
la question 143 attendant ce titre) : journal identique ligne pour ligne.
Chaîne complète : voir la question 146.

## Code de poste relié : le code personnel encore demandé (09/12/2026, question 150, choix a)

**Question.** Le lot 2 a lu « rattache d'office » (question 99) comme
« identifiant pris du code » : sous un code relié, le code personnel reste
exigé, choisi la première fois.

**Décidé.** Réponse « À » : le code personnel reste exigé. Inchangé.

**Coût accepté.** Un code de plus ; un oubli bloque l'agent jusqu'à
réinitialisation.

## Accueil de l'agent : les modules du seul maintien gardés (09/12/2026, question 151, choix a)

**Question.** Pour un agent sans parcours ni programme à la carte, le lot 2
ajoute sur l'accueil, après l'intégration, les modules du seul maintien, faute
d'autre liste.

**Décidé.** Réponse « À » : ils restent, après l'intégration. Inchangé.

**Coût accepté.** Une grille plus longue en intégration.

## Verdict d'échec : la consigne en mots de l'agent dans sa vue (09/12/2026, question 152, choix b)

**Question.** Le corrigé de l'agent n'a plus de bouton « Nouveau tirage » ; la
phrase « Reprise du module puis nouveau tirage » vient de `lib/decision.ts` et
n'est plus imprimée sur le rapport depuis le lot 3.

**Décidé.** Réponse « B » : dans la vue de l'agent seule, « Reprenez le
module, puis repassez le quiz. », sans toucher `lib/decision.ts`.

**Coût accepté.** Deux formulations de la même consigne.

**Fait (09/12/2026).** `lib/verdict-agent.ts` : `expliquerVerdictAgent`
reprend `expliquerVerdict` de `lib/decision.ts` et, pour un verdict brut non
acquis seulement (échec éliminatoire, score sous la bande de garde), remplace
la fin exacte « Reprise du module puis nouveau tirage. » par « Reprenez le
module, puis repassez le quiz. ». Si la phrase de `lib/decision.ts` changeait,
rien ne serait remplacé : l'explication d'origine s'afficherait, et le test le
signalerait. `components/Evaluation.tsx` : le corrigé de la vue de l'agent
(`vueAgent`, mode test compris, question 142) l'affiche ; le corrigé de la
gestion et la fiche d'un rapport gardent `expliquerVerdict`. `lib/decision.ts`
n'est pas touché.

**Vérifié (09/12/2026).** Tests (`test/verdict-agent.test.ts`) : les deux
échecs donnent la consigne de l'agent, mot pour mot, sans « tirage » ; la
gestion garde « Reprise du module puis nouveau tirage. » ; acquis, indéterminé
et non concluant inchangés ; un seul affichage remplacé, celui de la vue de
l'agent. Parcours de bout en bout : corrigé d'un échec du profil imposé (une
réponse sur dix) qui finit par « Reprenez le module, puis repassez le quiz. »
; corrigé d'un échec de l'administration hors mode test qui finit par «
Reprise du module puis nouveau tirage. ». Capture du mode test à 1 280 et 390
px : échec éliminatoire, nouvelle consigne. Chaîne complète : voir la question
146.

## Retraits de la question 122 : la vue de l'agent seule (09/12/2026, question 153, choix a)

**Question.** La question 122 retire la phrase d'habilitation de la barre de
passation, de l'encart du module et de l'en-tête de l'évaluation ; le lot 2
l'applique à la vue de l'agent seule (mode test compris).

**Décidé.** Réponse « À » : vue de l'agent seule. Inchangé.

**Coût accepté.** La phrase reste trois fois de plus pour la gestion.

## Visite guidée corrigée : remontrée une fois aux agents (09/12/2026, question 154, choix b)

**Question.** Le lot 2 a corrigé quatre étapes de la visite du poste sans
changer sa version : un agent qui l'avait déjà vue ne la revoyait pas.

**Décidé.** Réponse « B » : la version change ; la visite corrigée revient une
fois pour chaque agent.

**Coût accepté.** Une interruption à la prochaine connexion.

**Fait (09/12/2026).** `content/tutoriel.ts` : la version, unique jusque-là
(`VERSION_TUTORIEL`), devient une version par profil (`VERSIONS_TUTORIEL`) :
poste 2, tutorat 1, administration 1. La visite vue est notée dans le
`localStorage` du navigateur, sous une clé qui porte le profil et la version
(`cleTutoriel`) ; `components/Tutoriel.tsx` ouvre la visite quand la clé
manque et la pose à la fermeture. Celle du poste passe de
`fp-tutoriel-poste-v1` à `fp-tutoriel-poste-v2` : l'ancienne clé ne la masque
plus, elle revient une fois sur chaque navigateur. Celles du tutorat et de
l'administration gardent leur clé : leur visite ne reparaît pas, la question
149 n'ayant pas touché leur texte.

**Vérifié (09/12/2026).** Tests : clés `fp-tutoriel-poste-v2`,
`fp-tutoriel-tuteur-v1`, `fp-tutoriel-admin-v1`, lues et posées par le seul
composant de la visite. Parcours de bout en bout, étape « question 154 » :
après la visite du poste, les clés de version 2 pour le poste et de version 1
pour le tutorat et l'administration ; un navigateur qui ne garde que la clé de
version 1 du poste revoit la visite, une fois. Visite de l'administration :
clé de version 1 dès la première connexion. Chaîne complète : voir la question
146.

## Mode test sans filière ou sans niveau : socle et avis gardés (09/12/2026, question 155, choix a)

**Question.** Confirmation d'un choix d'interprétation de la question 142 :
l'accueil du mode test sans filière ou sans niveau montre le socle (les
modules d'un code sans filière ni niveau) et un avis d'une ligne, terminer le
test pour choisir un profil.

**Décidé.** Réponse « À » : socle et avis gardés. Inchangé.

**Coût accepté.** Une ligne de plus en mode test.

## Mode test : tous les documents dans « Mes résultats » (09/12/2026, question 156, choix b)

**Question.** Confirmation d'un choix d'interprétation de la question 142 :
en mode test, « Mes résultats » ne montrait que les documents qualité du
profil choisi au départ du test, comme pour un agent de ce profil.

**Décidé.** Réponse « B », contre la recommandation (a) : en mode test,
« Mes résultats » montre tous les documents ; une session de poste réelle
reste filtrée à son profil.

**Coût accepté.** Sur ce point, le mode test ne montre plus la vue de
l'agent : on n'y vérifie plus qu'un agent de ce profil trouve les siens, et
seulement les siens.

**Fait (09/12/2026).** `lib/profil-impose.ts` : `filtreDocuments(session,
base)` dit qui filtre les documents généraux — `profil` pour une vraie
session de poste (profil imposé : le serveur ne sert que ceux du profil du
code, comme avant), `tous` pour le mode test (vue de l'agent sans profil
imposé : ni le serveur ni l'écran ne filtrent), `choisi` pour la gestion et
le site sans base (tout est servi, l'écran filtre sur la filière et le
niveau choisis, comme avant). `app/page.tsx` filtre au serveur pour `profil`
seulement et passe `documentsTous` à `components/TableauDeBord.tsx`, qui ne
filtre plus à l'écran dans ce cas et titre la liste « Tous les documents »
au lieu de « Documents du profil ». Le reste du mode test ne change pas :
accueil au profil choisi, menu de l'agent, pas de liens vers les programmes à
la carte des autres codes, aucun contrôle d'accès de plus ni de moins.

**Vérifié (09/12/2026).** Test : les trois cas de `filtreDocuments` (poste
réel et code sans profil filtrés, mode test de l'administration et du
tutorat non filtrés, gestion et site sans base inchangés), la vue de l'agent
et l'absence de profil imposé en mode test gardées. Parcours de bout en
bout : en mode test ouvert au profil Chimiothérapie · N2, « Mes résultats »
titre « Tous les documents » et montre le document des profils
Chimiothérapie · N1c ; la session du code de poste Chimiothérapie · N1a ne
le montre pas et ne le reçoit pas même dans la page servie. Chaîne complète : voir la question 139.

## Repères : le programme sans liens dans la vue de l'agent (09/12/2026, question 157, choix a)

**Question.** Confirmation d'un choix d'interprétation de la question 142 :
dans la vue de l'agent (mode test compris), les Repères montrent le programme
complet sans lien vers les modules, avec un retour à l'accueil.

**Décidé.** Réponse « À » : sans liens. Inchangé.

**Coût accepté.** Revenir à l'accueil pour ouvrir un module.

## Mise en service : renseigner la date vaut mise en service (09/12/2026, question 158, choix c)

**Question.** Confirmation d'un choix d'interprétation du lot 3 : la question
136 scellait « phase d'essai » sur un rapport émis avant la date de
`MISE_EN_SERVICE`.

**Décidé.** Réponse « C », contre la recommandation (a) : dès que
`MISE_EN_SERVICE` est renseignée, un rapport émis est scellé « en service »,
quel que soit le jour d'émission ; sans date, il reste « phase d'essai ».
Renseigner la date vaut mise en service ; la phase d'essai se fait sans date.
Les rapports émis avant le lot 3 gardent leur règle (question 165). Le mode
test garde « ESSAI ».

**Coût accepté.** Des rapports d'essai auraient valeur opposable si la date
était posée trop tôt : elle ne se pose qu'au jour de la mise en service. Une
date à venir est imprimée telle quelle (« en service depuis le … » d'une date
future). Deux règles coexistent avec la question 165.

**Fait (09/12/2026).** `lib/statut.ts` : `statutScelleAEmission(enVigueur)`
rend la date renseignée telle quelle, sinon une chaîne vide.
`lib/rapports.ts` (`emettreRapport`) la passe en paramètre : le `CASE` SQL
qui comparait le jour d'émission (`NOW()` à l'heure de Paris) à
`MISE_EN_SERVICE` est supprimé, et avec lui la conversion `::date` qui faisait
échouer toute émission sous une valeur conforme au format mais impossible
(« 2026-13-45 ») ; une telle valeur est désormais scellée et imprimée telle
quelle. Aucune autre requête ne convertit la mise en service en date (la
règle de repli compare des chaînes ; les autres `::date` du site portent sur
les filtres de période). `miseEnServiceAEmission` ne sert plus qu'au repli
des rapports anciens. Textes mis à jour : section de la question 136
ci-dessus, `docs/DEPLOIEMENT.md` (variable et étape 9 de la mise en
service), `docs/A-COMPLETER.md` (A2), `README.md`, `.env.example`,
commentaires de `lib/config.ts`, `lib/statut.ts` et `lib/rapports.ts`. Le mode
test ne change pas : il n'émet rien et porte « ESSAI ». L'empreinte n'est pas
touchée : le statut est une colonne, hors du contenu scellé.

**Vérifié (09/12/2026).** Tests : date renseignée, future ou impossible
scellée telle quelle et lue « en service » ; sans date, chaîne vide lue
« phase d'essai » ; l'émission ne contient plus ni `CASE`, ni `NOW()`, ni
`::date`, et aucun fichier de `lib`, `app`, `components` et `content` ne
convertit la mise en service en date ; sous « 2026-13-45 », rendu, mention,
ligne de registre et JSON se construisent sans erreur. Sur la base locale,
dans un schéma jetable, l'instruction `INSERT` de `emettreRapport`, lue dans
le source et jouée telle quelle : « 2099-01-01 » scellé, chaîne vide sans
date, « 2026-13-45 » scellé sans erreur. Parcours de bout en bout : le
rapport émis porte la date de mise en service (la chaîne de vérification la
pose au 01/10/2026 ; une date à venir ne se rejoue pas sans redémarrer le
serveur, d'où la preuve sur base ci-dessus). Chaîne complète : voir la question 139.

## Rapport : la phrase d'explication du verdict non imprimée (09/12/2026, question 159, choix a)

**Question.** Confirmation d'un choix d'interprétation du lot 3 : la page 1
montre la bande de garde et nomme l'échec éliminatoire, l'annexe explique la
bande au barème ; l'écran de résultat garde `expliquerVerdict`.

**Décidé.** Réponse « À » : ne plus l'imprimer. Inchangé.

**Coût accepté.** Le lecteur relie lui-même score et bande.

## Rapport imprimé : la note entière sous les visas (09/12/2026, question 160, choix b)

**Question.** Confirmation d'un choix d'interprétation du lot 3, qui avait
retiré la note « Le visa du pharmacien responsable ne prononce pas
l'habilitation : il accuse réception de la preuve de l'étape 2.
L'habilitation finale se prononce au chapitre IV de la fiche
d'habilitation. » (question 119).

**Décidé.** Réponse « B », contre la recommandation (c) : la note revient en
entier sous les visas du rapport imprimé ; la règle de repli du lot 3
s'applique.

**Coût accepté.** Trente mots sur une page 1 pleine : un rapport de session
à trois critères qui tenait sur une page déborde désormais (voir la question
164).

**Fait (09/12/2026).** `lib/rapport.ts` : `NOTE_VISAS`, le texte d'avant le
lot 3 mot pour mot, est imprimé sous le tableau des visas et au-dessus de
l'empreinte complète, dans le bloc des visas, qui ne se coupe pas : visas,
note et empreinte restent ensemble ; si la page 1 déborde, ils passent
ensemble sur la page suivante, sous le pied, et l'annexe commence toujours
sur une page neuve. Corps en 8,5 pt, gris. Tous les rapports la portent :
enregistré, de session, de mode test. L'objet imprimé du visa du pharmacien
reste « Réception de la preuve » (question 119). `lib/sceau.ts` n'est pas
touché.

**Vérifié (09/12/2026).** Tests : texte identique à celui d'avant le lot 3,
une fois, en page 1, entre le tableau des visas et l'empreinte, dans le bloc
qui ne se coupe pas, sans hauteur bornée ; rapport de session compris.
Empreinte : le calcul du dépôt (`lib/sceau.ts`, chargé tel quel) donne pour
le résultat d'essai la même empreinte qu'avant le lot
(`7a2ceeb6…e9869`), et aucun rendu ne modifie le résultat. Parcours de bout
en bout : la note une fois, entre les visas et l'empreinte, sur le rapport
A4 servi. PDF A4 : voir la question 164. Chaîne complète : voir la question 139.

## Registre CSV et JSON du paquet : le statut essai / en service (09/12/2026, question 161, choix b)

**Question.** Confirmation d'un choix d'interprétation du lot 3 : le statut,
scellé à l'émission et imprimé depuis la question 136, n'était ni dans le
registre CSV ni dans le JSON du paquet.

**Décidé.** Réponse « B » : une colonne au CSV et un champ au JSON, lus sur
la valeur scellée ; l'empreinte n'est pas touchée.

**Coût accepté.** Le format du CSV change (une colonne de plus).

**Fait (09/12/2026).** `lib/registre.ts` : `statutServiceDuRapport` lit
`miseEnServiceDuRapport` (valeur scellée, ou repli pour une colonne vide,
question 165) et rend « en service » ou « phase d'essai ». Registre CSV
(`/admin/rapports/registre.csv`, et la ligne CSV du paquet) : colonne
`statut_service` **en dernière position**, après `empreinte`, pour ne décaler
aucune colonne des imports existants ; nommée `statut_service` et non
« Statut » parce que la colonne `statut` existe déjà (étape du circuit :
émis, visé tuteur, clos, annulé) et qu'un second en-tête identique rendrait
les imports par nom ambigus ; les en-têtes du registre sont tous en
minuscules sans espace. L'échappement existant (`champCsv`) s'applique ;
« phase d'essai » n'a rien à protéger. JSON du paquet : champ de premier
niveau `statut_service`, à côté de `statut`. Ce JSON n'est pas couvert par
l'empreinte, qui porte sur la forme canonique du résultat corrigé (sans son
jeton) et de l'identifiant d'agent (`app/actions-rapports.ts`,
`lib/sceau.ts`) : le champ est hors de `resultat`, et le format reste
« rapport/2 ». `MISE_EN_SERVICE` du moment n'est lue que par la règle de
repli.

**Vérifié (09/12/2026).** Tests : colonne en dernière position, `empreinte`
à sa place, un seul `statut` ; valeur scellée en service, scellée en essai
malgré la date du moment, repli avant et après le jour ; lignes CSV qui
finissent par l'empreinte puis le statut, autant de champs que de colonnes ;
JSON : champ au premier niveau, absent de `resultat`, résultat et empreinte
tels qu'émis ; paquet et registre passent par ces fonctions. Parcours de bout
en bout : registre téléchargé dont l'en-tête finit par
`;empreinte;statut_service` et la ligne du rapport par l'empreinte du rapport
imprimé puis `en service` ; paquet dont le JSON porte `"statut_service": "en
service"` après `"statut": "clos"` et dont le CSV porte la colonne ; rapport
ramené à une colonne vide et daté de la veille de la mise en service :
`phase d'essai` au registre. Chaîne complète : voir la question 139.

## Annexe du rapport : le détail coupé entre deux pages (09/12/2026, question 162, choix a)

**Question.** Confirmation d'un choix d'interprétation du lot 3 : un bloc de
détail peut continuer sur la page suivante ; rien n'est tronqué, visas et
empreinte jamais séparés.

**Décidé.** Réponse « À » : la coupure reste autorisée. Inchangé.

**Coût accepté.** Une question à cheval sur deux pages.

## Annexe du rapport : les trois logos dans l'en-tête (09/12/2026, question 163, choix b)

**Question.** Confirmation d'un choix d'interprétation du lot 3 : l'en-tête
d'une ligne des pages d'annexe portait le logo des Hôpitaux de Vendée
(14 px) et celui de l'unité (22 px), sans le second logo d'unité.

**Décidé.** Réponse « B », contre la recommandation (a) : les trois logos de
la page 1 reviennent dans l'en-tête de chaque page d'annexe, à une hauteur
réduite commune.

**Coût accepté.** Un en-tête plus chargé sur chaque page d'annexe. À 22 px,
le second logo d'unité, disque à large marge dont la signature ne se lit qu'à
partir de 72 px, n'est qu'une marque.

**Fait (09/12/2026).** `lib/rapport.ts` : l'en-tête d'annexe (`thead`, répété
sur chaque page) porte, dans l'ordre de la page 1, le logo des Hôpitaux de
Vendée, le logo de l'unité, « Annexe — RAP-… », la date d'édition, puis le
second logo d'unité à l'extrémité droite ; les trois incorporés en `data:`
comme en page 1 (question 20), sinon à l'adresse du site. Hauteur commune :
**22 px**, celle qu'avait déjà le logo de l'unité, si bien que l'en-tête ne
grandit pas (27 px avant comme après) ; le logo des Hôpitaux de Vendée passe
de 14 à 22 px (58 px de large). En A4, l'en-tête tient sur une ligne :
mesuré à la largeur utile de l'impression, logos, numéro (ou titre du
rapport de session) et date sur une même ligne, pour les quatre rapports
imprimés. Reste à faire : la validation de ces logos réduits sous la charte
des Hôpitaux de Vendée (questions 41 et 125).

**Vérifié (09/12/2026).** Tests : trois logos dans l'en-tête d'annexe, dans
l'ordre, les mêmes qu'en page 1, une seule règle de hauteur à 22 px, aucune
hauteur propre à un logo, adresses du site sans logos incorporés. Parcours de
bout en bout : les trois logos incorporés dans l'en-tête d'annexe du rapport
A4 servi. PDF A4 : trois images de logo sur chaque page d'annexe (relevé
`pdfimages`), en-tête sur une ligne (images des pages regardées). Chaîne complète : voir la question 139.

## Rapport de session : les réservées de chaque critère en page 1 (09/12/2026, question 164, choix b)

**Question.** Confirmation d'un choix d'interprétation du lot 3 : le rapport
individuel donne en page 1 le nombre de réservées (et celles déjà vues) ; le
rapport de session, à plusieurs critères, la renvoyait en tête d'annexe.

**Décidé.** Réponse « B », contre la recommandation (a) : le rapport de
session porte en page 1 la ligne des réservées de chaque critère ; la règle
de repli du lot 3 s'applique si la page 1 déborde.

**Coût accepté.** La page 1 s'allonge avec le nombre de critères.

**Fait (09/12/2026).** `lib/rapport.ts` : dans la synthèse commune, la ligne
de contexte de chaque critère (tirage, date de passation) porte ses
réservées, avec le texte du rapport individuel (« 2 questions réservées à
l'évaluation sur 5, dont 1 déjà vue par l'agent ») ; un critère sans réservée
posée ni vue n'a pas de ligne, comme au rapport individuel. La tête d'annexe
ne la reprend plus : elle n'y portait rien d'autre que ce nombre, ajouté en
fin de la ligne de passation, et la question 119 ne répète pas une mention ;
la ligne de passation (horloge du serveur, tentative) y reste. Le rapport
individuel ne change pas.

**Vérifié (09/12/2026).** Tests : chaque critère porte sa ligne sur sa ligne
de contexte, avant son cadre de décision ; rien pour un critère sans
réservée ; rien en tête d'annexe ; rapport individuel inchangé. PDF A4 sur
données fictives (Chromium), avant et après les questions 160, 163 et 164 :
rapport individuel de 12 questions, arbitré, trois visas dont une signature
incrustée, 6 pages avant comme après, page 1 entière (visas, note, empreinte
et pied en bas), annexe dès la page 2 ; mode test, 5 pages avant comme après,
même structure ; rapport de session à trois critères (10, 12 et 15
questions, 2 réservées sur 5 dont 1 vue, 1 sur 3, 3 sur 6 dont 2 vues,
visas à signer à la main) : 16 pages avant, 17 après — la synthèse et les
trois lignes des réservées tiennent en page 1, sous son pied en bas de page ;
la règle de repli joue : visas et note ensemble en page 2, sous le pied
repris, annexes dès la page 3 ; pire cas (phase d'essai, motif d'arbitrage de
1 000 caractères, nom long porté hors sceau, 40 questions, trois visas
signés) : 17 pages avant comme après, visas, note et empreinte ensemble en
page 2, annexe dès la page 3. Rien n'est tronqué ; l'annexe commence chaque
fois sur une page neuve, l'en-tête d'annexe sur une ligne avec ses trois
logos. Sur une page de repli, le pied suit les visas au lieu de tomber en bas
de la page : comportement du lot 3, inchangé. Chaîne complète : voir la question 139.

## Rapports émis avant le lot 3 : la comparaison de dates gardée (09/12/2026, question 165, choix a)

**Question.** Confirmation d'un choix d'interprétation du lot 3, sous la
question 158 : les rapports antérieurs au lot 3 n'ont pas de statut scellé
(colonne vide) ; il est recalculé à l'affichage en comparant leur date
d'émission à `MISE_EN_SERVICE`.

**Décidé.** Réponse « À » : les anciens gardent la comparaison de dates ;
seules les émissions nouvelles suivent la question 158. Inchangé : c'est une
contrainte pour la question 158.

**Coût accepté.** Deux règles coexistent.

**Vérifié (09/12/2026).** Rien n'est changé pour eux : `miseEnServiceDuRapport`
applique au seul NULL la règle de repli `miseEnServiceAEmission`, aucune
migration ne remplit la colonne. Tests : sous une date à venir, une émission
nouvelle est « en service » et un rapport ancien émis avant ce jour reste en
phase d'essai ; émis le jour même à Paris, en service ; rendu imprimé
identique à l'octet à celui de l'ancienne règle, sur quatre cas. Parcours de
bout en bout : le rapport ramené à une colonne vide et daté de la veille de
la mise en service s'imprime « Phase d'essai », sans « Document qualité », et
figure en `phase d'essai` au registre ; daté du jour, en service ; empreinte
inchangée ; sa date d'émission et sa valeur scellée sont rétablies ensuite. Chaîne complète : voir la question 139.

## Sous-session « design du site » : audit, deux points ouverts, charte (10/12/2026, question 166, réponse libre)

**Question.** Périmètre d'une sous-session de design : nouvel audit de tout
le site rendu en questions (a), les deux seuls points ouverts — visas du
rapport de session en page 2, mots coupés à petite largeur (b) — ou refonte
sur la charte des Hôpitaux de Vendée d'octobre 2025 (c).

**Réponse.** « L'ensemble de ces points, ainsi que commencer par revoir
l'apparence du menu hamburger, trop d'espace entre les items du menu À
faire. »

**Décidé.** Les trois volets : audit complet de design, rendu en questions
fermées validées une à une (questions 168 à 191, constats D1 à D24), puis
réalisées par lots ; les deux points ouverts y entrent (questions 176 et
177) ; la conformité à la charte aussi (questions 185 à 191). On commence
par l'espacement de « À faire » (question 167).

**Coût accepté.** Plusieurs dizaines de questions avant le premier
changement visible ; ce qui touche la charte est à faire valider par la
communication.

**Fait.** Lot A (questions 168 à 175, 179 à 183 et 192), réalisé le
11/12/2026 : voir ces sections. Lot B (questions 176 à 178 et 184 à 191) :
à réaliser.

## Accès rapide : « À faire » en pastilles sur écran tactile ou étroit (10/12/2026, question 167, choix c)

**Question.** Sur écran tactile, chaque ligne de « À faire » avait 44 px de
haut (question 139) et 4 px d'écart pour un libellé d'une ligne de 14 px :
environ 25 px de vide par ligne.

**Décidé.** Réponse « c », contre la recommandation (a, lignes de 36 px) :
sur écran tactile ou étroit (`(max-width: 61.9375rem), (pointer: coarse)`),
« À faire » devient une grille de pastilles sur deux colonnes, libellé
court et compteur, cibles de 44 px gardées ; le nom lu et la recherche
gardent le libellé entier. À la souris sur poste large, la liste resserrée
de 32 px reste.

**Coût accepté.** Libellés à raccourcir ; lecture moins linéaire.

**Fait (10/12/2026).** `content/acces-rapide.ts` : un libellé court par
item (`LIBELLES_COURTS` : « À viser », « À arbitrer », « Signalés »,
« À vérifier », « Quiz > 24 mois ») ; `components/AccesRapide.tsx` le pose
à côté du libellé entier, que l'écran masque dans la grille et que le nom
accessible garde ; `app/globals.css` : la grille, ses règles limitées à
« À faire ». Le réglage à 52 px du mode zone a disparu avec lui (question
169).

**Vérifié (10/12/2026).** Tests : libellé court de 16 caractères au plus,
distinct du libellé entier, nom lu entier ; règles de grille limitées à
« À faire », cible inchangée. Parcours de bout en bout à 390 px, mesuré dans
la même image après l'ouverture du tiroir : cinq pastilles, deux colonnes,
44 px au moins, libellé court « À viser », nom lu entier, aucun débord ;
liste inchangée sur poste à la souris. Chaîne complète du 10/12/2026 :
609 tests, deux passes de 134 étapes, aucune erreur de page.

## Accès rapide : « Aller à » sans détail (10/12/2026, question 168, choix b)

**Question.** Dans « Aller à », le détail d'une entrée (« Dispositif,
barème, questions », « Vos données et vos droits ») ne rétrécissait pas et
le libellé passait dessous : chez l'agent, trois entrées sur quatre
illisibles sur poste ; « RGPD » chez le tutorat et l'administration
(constat D1).

**Décidé.** Réponse « b », contre la recommandation (a, détail sous le
libellé) : le détail quitte l'accès rapide et ne reste que dans le volet.

**Coût accepté.** Sur téléphone, où le tiroir est le seul menu, l'agent n'y
lit plus « Rapport et progression · AG-… ».

**Fait (11/12/2026).** `components/AccesRapide.tsx` : les entrées directes
de « Aller à » ne portent plus de détail, et le tiroir ne lit plus
`sousTitreOnglet` ; la recherche trouve toujours l'entrée par le libellé
de sa page. « Reprendre » garde son détail, sous le titre (question 75).
Le volet (`components/Navigation.tsx`) ne change pas.

**Vérifié (11/12/2026).** Tests : plus de détail dans les liens de « Aller
à », un seul `ar-detail` (« Reprendre »), le volet garde le sien. Parcours
de bout en bout : tiroir du poste sans détail, entrées « Accueil », « Mes
résultats », « Repères », « RGPD ». Captures à 320, 390 et 1 280 px des
tiroirs de l'agent, du tutorat et de l'administration : plus de
chevauchement. Chaîne complète : voir la question 192.

## Mode zone supprimé (10/12/2026, question 169, réponse libre)

**Question.** À petite largeur, le bouton « Mode zone » recouvrait le logo
des Hôpitaux de Vendée à la connexion (40 px sur 68 à 320 px), le mandala de
l'unité à 390 px ; la charte demande 5 mm de blanc autour du logo (constat
D2). Proposé : bouton en icône sous 400 px, mode zone dans l'accès rapide,
ou en-tête sur deux lignes.

**Réponse.** « Supprimer le mode zone. »

**Décidé.** Le mode zone est supprimé : bouton, réglage du poste, règles
`html[data-zone]` et tests. Les cibles restent à 44 px sur écran tactile
(question 139). Revient sur la question 130 et sur la décision A6 du paquet
A.

**Coût accepté.** Plus d'agrandissement des cibles et du texte pour le
travail ganté en zone à atmosphère contrôlée.

**Fait (11/12/2026).** `components/ModeZone.tsx` supprimé, et son bouton de
l'en-tête (`app/layout.tsx`) ; `app/globals.css` : la cible de 52 px et le
corps de 18 px, la liste des composants agrandis (question 130), le bouton,
ses réglages de téléphone et d'impression, et les règles propres au mode
(barre de recherche, raccourci, propositions du QIM). La clé
`fp-mode-zone` déjà écrite sur un poste n'est plus lue. Documentation :
`docs/ACCES-RAPIDE.md` et les deux audits portent la mention de la
suppression.

**Vérifié (11/12/2026).** Tests : plus de composant, plus de `data-zone`,
de `fp-mode-zone`, de `bouton-zone` ni de `ModeZone` dans le site ; cible
de 44 px. Parcours de bout en bout : l'étape du mode zone remplacée par
l'absence de bouton et de réglage, cible de 44 px ; menu du poste sans
« Mode zone ». Captures de la connexion à 320 et 390 px : logos dégagés.
Chaîne complète : voir la question 192.

## Corrigé de l'agent : les actions reprises sous le verdict (10/12/2026, question 170, choix a)

**Question.** À 390 px, pour 10 questions dont 7 ratées, « Mes modules »
commençait à 9 758 px sur 10 190, le verdict à 538 px ; « « Mes
résultats » » se coupait avant son guillemet fermant (constat D3).

**Décidé.** Réponse « a » : la rangée d'actions est reprise sous le verdict
et les pastilles, et gardée en bas ; espace insécable avant le guillemet
fermant.

**Coût accepté.** Rangée en double ; l'agent peut quitter sans lire ses
erreurs.

**Fait (11/12/2026).** `components/Evaluation.tsx`, corrigé de l'agent :
une seule rangée (« Module suivant », « Rapport de session », « Mes
modules », « Refaire les ratées » si permis), rendue sous les pastilles,
avant les questions, et en bas. Espaces insécables dans « Mes résultats »
de l'encart d'habilitation. Le corrigé de la gestion ne change pas.

**Vérifié (11/12/2026).** Tests : pastilles, rangée, questions, rangée, dans
cet ordre ; guillemets à espaces insécables. Parcours de bout en bout : les
deux rangées portent « Rapport de session » et « Mes modules », la première
entre les pastilles et la première question ; espaces insécables lus dans
la page. Chaîne complète : voir la question 192.

## Barre de passation : une ligne sous 600 px (10/12/2026, question 171, choix a)

**Question.** La barre fixe du quiz prenait 215 px sur 844 (26 %) à 390 et
320 px (constat D4).

**Décidé.** Réponse « a » : sous 600 px, une ligne, « 3 / 10 » et le
bouton ; titre, pastilles et légende masqués à cette largeur.

**Coût accepté.** On ne voit plus quelles questions restent ; l'identifiant
rattaché quitte la barre à cette largeur (il reste au récapitulatif).

**Fait (11/12/2026).** `components/Evaluation.tsx` : la barre de
l'évaluation (`barre-passation--evaluation`) porte un compte court ;
`app/globals.css`, sous 37,4375 rem : une ligne sans retour, le compte à
gauche, le bouton à droite, son libellé entier ; le détail est masqué à
l'écran et reste lu par le lecteur d'écran, le compte court lui est tu ; le
bouton de retour en haut passe au-dessus de la barre, qu'il recouvrait. Interprétation retenue : la
barre de l'entraînement, une question à la fois, qui dit « rien n'est
enregistré », ne change pas.

**Vérifié (11/12/2026).** Tests : compte court, détail masqué à l'écran,
une ligne, rien hors de cette largeur. Parcours de bout en bout à 390 px,
mesuré dans la même image : « 1 / 10 », compte et bouton sur la même ligne,
détail masqué, barre de 80 px au plus ; sur poste, la barre entière. Chaîne
complète : voir la question 192.

## Réglage de l'évaluation : « M'évaluer » sous la phrase de règles (10/12/2026, question 172, choix a)

**Question.** Le haut du bouton « M'évaluer » était à 1 044 px à 390 px
(écran de 844), à 983 px à 1 024 px ; le seuil était écrit trois fois
au-dessus (constat D5).

**Décidé.** Réponse « a » : « M'évaluer » après la phrase de règles ;
encart d'identité en une ligne sous le bouton ; phrase de seuil de l'en-tête
retirée. Touche l'ordre de la question 115, pas son contenu.

**Coût accepté.** L'identifiant vient après le bouton.

**Fait (11/12/2026).** `components/Evaluation.tsx`, réglage de l'agent :
pastilles, phrase de règles, rangée « M'évaluer », raison d'un bouton
fermé, puis « Rattaché à AG-… · Ce n'est pas moi » en une ligne (le bouton
garde le nom « Ce n'est pas moi : me détacher »), puis l'encart du schéma à
découvrir et « Détails ». `app/module/[id]/evaluation/page.tsx` : la phrase
« Seuil … ; une erreur à une question éliminatoire… » n'est plus écrite
pour l'agent (mode test compris) ; la gestion la garde.

**Vérifié (11/12/2026).** Tests : règles, bouton, identité, schéma dans cet
ordre ; phrase de seuil seulement hors de la vue de l'agent. Parcours de
bout en bout : en-tête sans seuil, ordre mesuré, ligne d'identité lue,
détachement par son nom. Captures à 320, 390 et 1 280 px. Chaîne complète :
voir la question 192.

## Accueil de l'agent : « Fermé · banque en cours » (10/12/2026, question 173, choix a)

**Question.** La pastille disait « À faire » dès une question validée
(question 102) et menait au quiz (question 112), où « M'évaluer » pouvait
être grisé, par exemple 9 questions validées pour 10 requises (constat D6).

**Décidé.** Réponse « a » : si la banque est insuffisante au niveau de
l'agent, la pastille dit « Fermé · banque en cours », grisée, sans lien.
Accueil de l'agent seulement ; revient sur la question 102 pour lui ;
tirage calculé par module.

**Coût accepté.** Un calcul par module à l'accueil ; un module ouvert au
tutorat paraît fermé à l'agent.

**Fait (11/12/2026).** Règle pure `tirageHabilitationPossible`
(`content/tirage.ts`) : celle de « M'évaluer », la banque admise au profil
— plafond du niveau, étiquettes de filière et de niveau, sans les questions
au signalement ouvert — devant réunir le minimum concluant du barème.
`lib/arrivee.ts` (`modulesABanqueInsuffisante`) l'applique aux seuls
modules qui s'ouvriraient, au niveau et à la filière de la session, comme
la page du quiz ; une lecture en échec ne ferme rien. `components/GrilleModules.tsx`
écrit « Fermé · banque en cours » (le tutorat qui ferme un module passe
avant). Interprétations retenues : la règle l'emporte aussi sur un verdict
déjà obtenu, puisque la pastille n'a plus de lien ; l'accueil seul change —
le cours du module reste ouvert, et les liens « précédent » et « suivant »
des autres modules y mènent toujours.

**Coût mesuré.** Par module ouvert, la lecture du module complet (barème,
réglages, questions validées), puis une lecture des signalements pour tous.
Temps jusqu'au premier octet de l'accueil de l'agent, base locale, profil
Chimiothérapie N1a (2 modules ouverts sur 13), médiane de 12 chargements :
34 ms avant, 43 et 45 ms après (deux séries), soit une dizaine de
millisecondes de plus.

**Vérifié (11/12/2026).** Tests : 10 questions pour 10 requises ouvrent,
9 ferment ; une question au signalement ouvert, des questions d'un autre
niveau ou au-dessus du plafond sont écartées ; nom lu « Fermé — banque en
cours ». Parcours de bout en bout : le module hors périmètre ajouté au
parcours, dont « M'évaluer » est grisé, est « Fermé · banque en cours »,
sans lien, dans le repli, détail entier à 320 et 390 px. Chaîne complète :
voir la question 192.

## Accueil de l'agent : ouverts d'abord, fermés dans un repli (10/12/2026, question 174, choix a)

**Question.** Profil Chimiothérapie N1a : 13 modules, 2 ouverts ; à 390 px,
la première pastille à 669 px (écran de 844), aucun module entier au
premier écran (constat D7).

**Décidé.** Réponse « a » : les ouverts d'abord, dans l'ordre du parcours ;
les fermés dans un repli « Pas encore ouverts (N) », fermé par défaut.
Revient en partie sur la question 109.

**Coût accepté.** L'ordre complet du parcours ne se voit plus d'un coup.

**Fait (11/12/2026).** Règle pure `ouvertsPuisFermes` (`content/tableau.ts`) :
ouvrable pour un apprenant et banque suffisante (question 173), sinon fermé
; chaque liste garde l'ordre du parcours. `components/GrilleModules.tsx` :
la grille des ouverts, puis `details.modules-fermes`, fermé par défaut, au
chevron de « Le circuit ». Sans module fermé, pas de repli ; sans module
ouvert, le repli seul, fermé lui aussi (lecture littérale de la décision).

**Vérifié (11/12/2026).** Tests : ordre des deux listes, fermé par le
tutorat, sans question et banque en cours rangés dans le repli. Parcours de
bout en bout, à chaque accueil d'agent lu : ouverts d'abord, fermés dans le
repli, fermé par défaut, « Pas encore ouverts (N) », chaque liste dans
l'ordre du parcours. Chaîne complète : voir la question 192.

## Accueil de l'agent : vignette de secours au pictogramme (10/12/2026, question 175, choix a)

**Question.** Un module sans illustration montrait un cercle de 72 px
contenant un « · » ; 7 modules sur 13 du profil mesuré (constat D8).

**Décidé.** Réponse « a » : le pictogramme du thème (jeu de la question
77), à défaut le code du module.

**Coût accepté.** Pictogramme répété.

**Fait (11/12/2026).** `components/GrilleModules.tsx` : la vignette de
secours porte le pictogramme « Modules » du menu (couches, 32 px, gris
doux). Interprétation retenue : un module n'a pas de thème propre dans le
jeu de la question 77, dont les thèmes sont ceux du menu ; tous relèvent de
« Modules ». Le code du module n'est donc jamais employé. Un pictogramme
par bloc ou par domaine supposerait un jeu à dessiner : à trancher.

**Vérifié (11/12/2026).** Test : le secours est le pictogramme « Modules »,
plus le point. Parcours de bout en bout : vignettes de 72 px. Captures de
l'accueil de l'agent à 320, 390 et 1 280 px. Chaîne complète : voir la
question 192.

## Corrigé : le verdict à la couleur de son état (10/12/2026, question 179, choix a)

**Question.** Le titre du verdict était en couleur de marque, acquis ou
non ; seul le cadre était rouge. Le rapport imprimé colore le verdict
(constat D12).

**Décidé.** Réponse « a » : couleur et pictogramme de l'état (vert, rouge,
ambre), comme les pastilles (question 106).

**Coût accepté.** Un titre rouge peut paraître sévère.

**Fait (11/12/2026).** `content/pastille-etat.ts` (`etatDuVerdict`) :
acquis → « Acquis », non acquis → « À revoir », indéterminé → « En attente
du tuteur », non concluant → « En cours », comme la pastille d'un module.
`components/PastilleEtat.tsx` (`PictoEtat`) : le pictogramme seul, posé
devant le mot. `app/globals.css` : vert, rouge, ambre ; le non concluant
reste bleu (question 106). Au corrigé de l'agent et à celui de la gestion,
qui portaient le même titre bleu.

**Vérifié (11/12/2026).** Tests : correspondance des quatre verdicts,
couleurs des titres, deux titres porteurs du pictogramme. Parcours de bout
en bout : « Critère non acquis » en rouge (rgb 153, 39, 31), avec son
pictogramme. Chaîne complète : voir la question 192.

## Accès rapide de l'agent : ni recherche, ni « ⌘K » au doigt (10/12/2026, question 180, choix a)

**Question.** Le tiroir de l'agent (4 entrées) gardait « Rechercher un
écran… », qui prenait le focus sur poste ; « ⌘K » s'affichait sur téléphone.
La question 129 n'avait retiré que la recherche de l'en-tête (constat D13).

**Décidé.** Réponse « a » : pas de champ de recherche dans le tiroir du
poste ; « ⌘K » masqué au pointeur tactile pour tous. Prolonge la question
129.

**Coût accepté.** Plus de point d'entrée clavier dans le tiroir de l'agent ;
Tab suffit pour 4 entrées.

**Fait (11/12/2026).** `components/AccesRapide.tsx` : propriété `recherche`,
fausse pour la vue de l'agent (`app/layout.tsx`, mode test et tuteur en
formation compris) ; sans champ, le panneau prend le focus à l'ouverture.
`⌘K` et `/` ouvrent toujours le tiroir. `app/globals.css` : `.ar-raccourci`
masqué sous `(pointer: coarse)`, la réserve du champ ramenée à 0,75 rem.

**Vérifié (11/12/2026).** Tests : propriété posée dans le gabarit, champ
conditionnel, règle tactile. Parcours de bout en bout : tiroir du poste sans
champ ni « ⌘K », focus au panneau ; au doigt à 320 px, « ⌘K » masqué dans
le tiroir de l'administration. Chaîne complète : voir la question 192.

## « Mes résultats » de l'agent sans doublon (10/12/2026, question 181, choix a)

**Question.** À 390 px, 2 672 px de haut : « se détacher » trois fois, trois
boutons de rapport en trois styles, quatre tuiles empilées, « 1
évaluation(s) » (constat D14).

**Décidé.** Réponse « a » : un seul « Se détacher » (le bouton ; le repli
« en partant » gardé seulement s'il dit autre chose) ; tuiles en 2 × 2 sur
téléphone ; pluriel accordé ; « Télécharger le rapport de session » en
bouton secondaire sous les rapports. Retouche de la question 127.

**Coût accepté.** Retouche d'une page validée.

**Fait (11/12/2026).** `components/TableauDeBord.tsx`, vue « Mes résultats » :
le lien « Se détacher » de la phrase du rapport retiré ; « Télécharger le
rapport de session » en bouton secondaire, sous la liste ; « 1
évaluation », « 2 évaluations » (accord valable pour toutes les vues).
`components/Progression.tsx` : tuiles en 2 × 2 sous 40 rem, valeurs en
19 px, libellés accordés (« 1 module lu »). Le repli « Se détacher en
partant » reste : il dit que « Quitter » détache aussi et que le
rattachement tombe seul après quatre heures sans activité.

**Vérifié (11/12/2026).** Tests : pluriel, lien retiré dans la seule vue de
l'agent, bouton secondaire, tuiles. Parcours de bout en bout à 390 px,
mesuré dans la même image : un seul « Se détacher » (le bouton), compte
accordé, bouton secondaire, 4 tuiles sur 2 colonnes et 2 lignes, libellés
accordés, aucun débord. Chaîne complète : voir la question 192.

## Accès rapide, « Aller à » : bandeaux allégés et resserrés (10/12/2026, question 182, choix a)

**Question.** Bandeaux de groupe en capitales, graisse 800 ; 12 px d'écart
sur poste, 14 px sur téléphone (constat D15).

**Décidé.** Réponse « a » : 4 px entre bandeaux, casse normale, graisse 700.

**Coût accepté.** Groupes un peu moins distincts des liens.

**Fait (11/12/2026).** `app/globals.css`, `.ar-groupe` : ni capitales ni
espacement de lettres, graisse 700 ; marge haute de 2 px qui, avec l'écart
de 2 px de la zone, fait 4 px sur poste ; sous 62 rem, l'écart de la zone
(4 px) seul.

**Vérifié (11/12/2026).** Test : règle sans capitales, graisse et marges.
Parcours de bout en bout sur poste : casse normale, graisse 700, 4 px
mesurés entre chaque bandeau replié et le suivant. Captures des tiroirs à
320, 390 et 1 280 px. Chaîne complète : voir la question 192.

## Compteurs de visa : des libellés qui disent ce qu'ils comptent (10/12/2026, question 183, choix a)

**Question.** Administration : accueil « 52 en attente », carte « À viser »
26, « À faire » « Rapports à viser 38 » et « Verdicts à arbitrer 14 ». Les
chiffres sont justes (`lib/attente.ts`), les mots ne le disent pas (constat
D16).

**Décidé.** Réponse « À » (choix a) : « À viser par le pharmacien : 26 » ;
« Rapports à viser (tuteur et pharmacien) : 38 », la pastille courte restant
« À viser » ; « 52 en attente d'un visa ou d'un arbitrage ».

**Coût accepté.** Libellés plus longs.

**Fait (11/12/2026).** `content/acces-rapide.ts` : « Rapports à viser (tuteur
et pharmacien) » pour l'administration, nom lu et recherche compris ;
pastille courte « À viser ». `app/accueil/page.tsx`, accueil de
l'administration : « À viser par le pharmacien : N » en titre de la carte,
à la place de « À viser » et de « N rapports » ; sur-titre « N en attente
d'un visa ou d'un arbitrage » (« aucun visa ni arbitrage en attente » à
zéro). `lib/attente.ts` ne change pas. Interprétations retenues : le
sur-titre compte désormais les seuls visas et arbitrages (les deux premiers
comptes de « À faire ») et plus toute la file, faute de quoi il ne dirait
pas ce qu'il compte dès qu'un signalement ou une question attend ; le
tutorat, qui ne vise pas pour le pharmacien, garde « Rapports à viser » et
son sur-titre.

**Vérifié (11/12/2026).** Tests : libellé de l'administration, pastille
courte, nom lu, tutorat inchangé, titre et sur-titre de l'accueil. Parcours
de bout en bout : « À viser par le pharmacien : 1 » ; sur-titre égal à la
somme des items « Rapports à viser (tuteur et pharmacien) » et « Verdicts
à arbitrer » du tiroir ; nom lu de la pastille. Chaîne complète : voir la
question 192.

## Accès rapide à 320 px : l'interrupteur de vue sur sa propre ligne (11/12/2026, question 192, choix a)

**Question.** En-tête du tiroir à 320 px : libellé « Vue apprenant » sur
deux lignes, interrupteur posé sur la croix ×. Administration, et tuteur en
formation pour « En formation ».

**Décidé.** Réponse « À » (choix a) : sur écran étroit, l'interrupteur passe
sur sa propre ligne sous « Accès rapide », au-dessus de la recherche, pleine
largeur (libellé à gauche, curseur à droite, cible de 44 px) ; la croix
garde seule le coin.

**Coût accepté.** Environ 44 px de plus en tête du tiroir.

**Fait (11/12/2026).** `app/globals.css`, sous `(max-width: 61.9375rem),
(pointer: coarse)` : l'en-tête du tiroir passe à la ligne ; l'interrupteur
vient après le titre et la croix, sur toute la largeur, bordé comme celui
du volet, 44 px ; allumé (mode test), aux couleurs du bandeau. Sur poste,
le volet le porte toujours et le tiroir le masque.

**Vérifié (11/12/2026).** Test : règles de la requête étroite ou tactile.
Parcours de bout en bout, au doigt à 320 px (administration), mesuré en une
fois après l'animation d'ouverture : sous le titre et la croix, au-dessus
de la recherche, du bord du titre à celui de la croix, 44 px au moins,
libellé sur une ligne à gauche, curseur à droite, aucun débord ; à 390 px,
sous le titre, 44 px. Captures du tiroir de l'administration à 320, 390 et
1 280 px. Chaîne complète du 11/12/2026 : 623 tests, build, deux passes de
135 étapes (une de plus : questions 192 et 180 au doigt) sans erreur de
page, trois messages de console attendus (deux 403 et un
`frame-ancestors`).

## Tableaux : coupure entre les mots, cadre défilant (10/12/2026, question 176, choix a)

**Question.** `table.tableau td { overflow-wrap: anywhere; }` coupait entre deux
lettres quelconques : « Mes résultats » de l'agent (« Évaluatio-n »,
« cytotoxiq-ue » à 320 px), fiche de l'agent, fiche d'un rapport (tableau des
visas), Personnel, Journal (constat D9, point connu b).

**Décidé.** Réponse « a » : la règle du lot 4 pour tous les tableaux — coupure
entre les mots ; dates, identifiants, numéros, statuts et verdicts
insécables ; cadre défilant ; `anywhere` réservé aux « Détails » du Journal.

**Coût accepté.** Plus de défilement de côté sur téléphone.

**Fait (11/12/2026).** `app/globals.css` : `table.tableau td` en
`overflow-wrap: break-word` ; insécables, toute cellule `.insecable`, tout
`code` (identifiants, empreintes) et toute étiquette (statuts) ; `anywhere`
ne reste qu'à `.tableau-journal td.journal-details`. Le cadre qui défile est
celui qui existait : le tableau lui-même sous 48 rem, la carte au-delà
(`.carte:has(> table.tableau)`), `.tableau-tests-cadre` pour Rapports et
Tests. Cellules marquées `insecable` : date et résultat de « Ma
progression » (`components/Progression.tsx`) et de la fiche de l'agent ;
date, n° et points de la fiche d'un rapport ; dernier rapport, résultat et
compte de Personnel ; date du Journal.

**Vérifié (11/12/2026).** Tests : règle unique, `anywhere` au seul Journal,
cellules marquées. Parcours de bout en bout, « Mes résultats » de l'agent à
320 px : aucun mot coupé dans le tableau, date et résultat sur une ligne, le
tableau défile dans son cadre, la page ne déborde pas. Captures avant/après à
320, 390 et 1 280 px, mots coupés relevés sur chaque écran : avant, « Mes
résultats » (« Évaluation », « cytotoxique »), Personnel, fiche de l'agent,
fiche d'un rapport et Journal à 320 et 390 px, Journal encore à 1 280 px ;
après, aucun dans un tableau.

## Rapport de session : la page 1 compactée, jamais les visas seuls (10/12/2026, question 177, choix a)

**Question.** À trois critères, la page 1 demandait 1 032 px pour 1 000 ;
visas, note et pied partaient seuls en page 2, remplie au quart et sans
en-tête (constat D10, point connu a).

**Décidé.** Réponse « a » : compacter la page 1 (cases de visa 40 → 30 px,
légende sur 2 lignes, identification sur 1 ligne) ; au-delà de la marge, le
dernier critère accompagne les visas en page 2, jamais les visas seuls ; toute
page de repli reçoit l'en-tête d'une ligne de l'annexe. Revient sur la
question 111 ; touche les questions 160 et 164.

**Coût accepté.** Case de signature de 8 mm, à vérifier à l'impression.

**Fait (11/12/2026).** `lib/rapport.ts` :
- cases de visa vides à 30 px (7,9 mm) ;
- légende des pastilles en deux lignes, 8 pt : les états (« juste » et
  « faux » sans glose, « partiel », « élim. », « exclue » brièvement), puis
  les marques E, R, O (`LEGENDE_ETATS`, `LEGENDE_MARQUES`) ;
- identification sur une ligne : identifiant, nom et prénom, fonction et
  unité, intitulés à leur largeur minimale ;
- règle de repli : la fin de la synthèse — le dernier critère d'un rapport de
  session, la rangée de pastilles d'un rapport individuel — et sa légende
  sont dans le même bloc insécable que les visas (`.fin-page1`) ;
- page de repli : la table de la page 1 porte en `thead` l'en-tête d'une ligne
  de l'annexe (« RAP-… — suite de la synthèse ») ; sur la page 1 même,
  l'en-tête complet (`.tete-page1`, opaque) le recouvre, remonté de sa hauteur
  fixe (16 mm et 2 mm de marge).
La note sous les visas (question 160) et les réservées de chaque critère
(question 164) restent en page 1.

**Vérifié (11/12/2026).** Tests : cases, deux lignes de légende, une ligne
d'identification, bloc de fin (dernier critère seul pour un rapport de
session), en-tête de repli et sa hauteur. Rendus en PDF A4 (Chromium) : le
rapport de session à trois critères tient en page 1 avec ses visas (11 pages
avant, 10 après) ; à quatre critères, le quatrième passe en page 2 avec la
légende et les visas, sous l'en-tête d'une ligne ; le rapport individuel
tient en page 1. Parcours de bout en bout : identification sur une ligne,
cases de 30 px au plus. Chaîne complète : voir la question 191.

## Rythme vertical : un écart unique de 24 px (10/12/2026, question 178, choix a)

**Question.** À 1 366 px, de 2 px (deux cartes qui se touchent) à 74 px entre
deux blocs ; 72 px sous le fil d'habilitation du réglage (constat D11).

**Décidé.** Réponse « a » : un écart unique de 24 px entre blocs
(`--ecart-bloc`), fil d'habilitation à 12 px de la page.

**Coût accepté.** Écrans plus denses, tout le site à revoir à l'œil.

**Fait (11/12/2026).** `app/globals.css` : `--ecart-bloc` (24 px) et
`--ecart-titre` (12 px) ; écart de la page (`.page`, 56 px avant) ramené à
`--ecart-bloc` ; fil d'habilitation à 12 px de la page, par sa marge basse
(React peut glisser un élément masqué juste après lui). Articles de page
(administration, module, évaluation, RGPD, hors programme) : marges propres
des blocs neutralisées, 24 px entre deux blocs, 12 px sous un fil d'Ariane ou
un titre de section (`.section-titre`, `h2` seul) ; la connexion, en colonne,
prend `--ecart-bloc` pour écart. Marges posées dans le code et contraires à la
règle retirées : Codes d'accès (liste sous les filtres), fiche de l'agent
(quatre blocs), rattachement des questions. Interprétation retenue : le
« bloc » est l'enfant direct de la page ou d'un article de page ; l'intérieur
d'une carte ou d'une section garde ses écarts.

**Vérifié (11/12/2026).** Tests : jetons, écart de la page, fil, règles des
articles. Sonde à 1 280 px sur huit écrans de l'administration : 24 px entre
blocs, 12 px sous un fil ou un titre (un écart de 8 px, sur Codes d'accès,
corrigé). Parcours de bout en bout : Personnel, chaque écart mesuré ; réglage
de l'évaluation, fil d'habilitation à 12 px (72 avant) et 24 px entre l'en-tête
et la carte du réglage (2 avant). Captures à 320, 390 et 1 280 px.

## États vides : un composant, une phrase (10/12/2026, question 184, choix a)

**Question.** Base vide, administration : en-têtes de colonnes puis « Aucun
rapport. » / « Aucun test. » ; « Aucun signalement. » hors carte ; Pilotage à
tuiles nulles et graphiques vides. Seul l'agent sans module lisait quoi faire
(constat D17).

**Décidé.** Réponse « À » (choix a) : un composant « État vide » unique, une
phrase d'une ligne, pourquoi c'est vide et quoi faire, lien s'il y a lieu ;
en-têtes de tableau masqués sans ligne.

**Coût accepté.** Une phrase par écran, à garder sur une ligne (question 123).

**Fait (11/12/2026).** `components/EtatVide.tsx` (paragraphe, ou élément de
liste) et `content/etats-vides.ts` (phrases, 90 caractères au plus, lien
compris). Employé par : Rapports, Tests, Signalements, Journal, Personnel
(derniers rapports), fiche de l'agent, « Ma progression » de l'agent, accueil
de l'agent sans module, accueil de l'administration (« Aucun rapport n'attend
votre visa : rien à faire pour l'instant. ») et Pilotage. Un tableau sans
ligne n'est plus rendu : l'état vide prend sa place. Filtré à vide, la phrase
est suivie de « Tout afficher » (« Tout effacer » au Journal). Pilotage sans
rapport au périmètre : une phrase à la place des quatre graphiques ; les
tuiles restent, leurs zéros étant des faits. Interprétations retenues : les
listes de gestion hors audit (codes, modules, filières, niveaux, situations,
statistiques…) gardent leur ligne « Aucun … ne correspond à ces filtres » ;
les tuiles du Pilotage ne sont pas masquées.

**Vérifié (11/12/2026).** Tests : longueur et forme des phrases, composant
employé par les neuf écrans, plus de ligne vide sous des en-têtes. Parcours de
bout en bout : après la purge, « Aucun rapport émis… » sans tableau ni
en-têtes ; Journal filtré à vide, même forme. Captures de la base vide.

## Journal en mots simples (10/12/2026, question 185, choix a)

**Question.** Actions « progression:code-defini », cibles « agent:AG-020 »,
« acces:3 », détails en JSON brut, mots coupés dès 1 366 px (constat D18).

**Décidé.** Réponse « À » (choix a) : action en mots (« Code personnel
défini »), code technique en légende pour la recherche ; cible lisible
(« AG-020 ») ; détails en liste « clé : valeur » dans un repli.

**Coût accepté.** Une table de libellés à tenir par action.

**Fait (11/12/2026).** `content/journal-libelles.ts` : un libellé par action
écrite au journal (`LIBELLES_ACTIONS`, 102 actions), action inconnue lue par
son code ; `cibleLisible` (« agent: » et « rapport: » retirés, « acces:3 » →
« Code d'accès n° 3 », fiche, dépôt, signalement, programme, module) ;
`detailsLisibles` (oui/non, « — » pour le vide, objets imbriqués en
« clé : valeur » sur une ligne). `app/admin/journal/page.tsx` : l'action en
mots porte le lien de filtre, son code dessous en légende (`code`, insécable) ;
la cible lisible garde le filtre sur la valeur brute ; les détails dans un
repli « N détails », fermé ; le filtre « Action » propose les mots, sa valeur
reste le code. Les clés des détails restent celles du journal.

**Vérifié (11/12/2026).** Tests : toutes les actions passées à `journaliser`
relevées dans le code ont leur libellé ; cible, détails, page. Parcours de bout
en bout : « Rapport émis » en mots, code en légende, cible « RAP-… », détails
repliés puis ouverts en « clé : valeur », plus de JSON ; option du filtre en
mots.

## Rapport imprimé : logo HdV à 10 mm, 5 mm de blanc (10/12/2026, question 186, choix a)

**Question.** Charte : taille minimum 21 × 10 mm, 5 mm de blanc autour. Mesuré :
page 1, 6,9 mm de haut et 3,2 mm de blanc ; annexe 5,8 mm (constat D19).

**Décidé.** Réponse « À » (choix a) : rapport imprimé à 10 mm de haut
(≈ 38 px) en page 1 et en annexe, 5 mm de blanc autour ; écran inchangé tant
que la communication n'a pas dit que la règle vaut pour l'écran. Revient sur la
question 163 pour le seul logo HdV.

**Coût accepté.** En-tête d'annexe plus haut ; bandeau de page 1 en tension
avec la question 177.

**Fait (11/12/2026).** `lib/rapport.ts`. Page 1 : logo à 10 mm, calé en haut
du bandeau ; le blanc est fourni par la marge de la page au-dessus et à
gauche, par une marge de 5 mm jusqu'au filet rose et jusqu'au trait de
séparation. Arrangement qui tient avec la question 177 : le bandeau ne grandit
pas (64 px avant et après), sa hauteur étant fixée par le coin de droite
(nom de l'établissement et monogramme, question 187) ; le logo n'ajoute que
ses 5 mm de blanc à l'intérieur de cette hauteur. Annexe (et page de repli) :
logo à 10 mm, 5 mm jusqu'au filet et jusqu'au logo voisin ; les deux logos
d'unité gardent 22 px (question 163). L'en-tête d'annexe passe de 27 à 60 px
(16 mm et 2 mm de marge), plus que les ≈ 40 px estimés : les 5 mm sous le logo
s'y ajoutent. Interprétation retenue : « 21 × 10 » lu comme « au moins 10 mm
de haut » `[à confirmer par la communication]`. Écran inchangé (30 px).

**Vérifié (11/12/2026).** Tests : hauteurs, marges, écran inchangé. Parcours
de bout en bout, rapport rendu à l'impression : logo de 37,8 px (10 mm) en
page 1 et en annexe, 5 mm au moins jusqu'au filet, au trait et au logo voisin.
PDF A4, page 1 et annexe : captures.

## Logo de l'établissement : l'emplacement en haut à droite (10/12/2026, question 187, choix a)

**Question.** Charte : chaque établissement appose son logo, en haut à droite.
Site et rapport portaient à droite le monogramme « P » ; aucun fichier du logo
du CHD Vendée (constat D20).

**Décidé.** Réponse « À » (choix a) : logo CHD en haut à droite du rapport
(page 1) et de l'en-tête du site ; monogramme « P » dessous ; en attendant le
fichier, emplacement prêt avec le texte « CHD Vendée », sans imitation du
logo. Revient sur la question 41. Fichier à obtenir auprès de la
communication (action du demandeur).

**Coût accepté.** En-tête plus chargé ; dépend d'un fichier externe.

**Fait (11/12/2026).** `content/etablissement.ts` (`TEXTE_ETABLISSEMENT`,
l'endroit où poser le fichier reçu). Site (`app/layout.tsx`,
`app/globals.css`) : coin `.coin-etablissement`, le nom en texte (14 px, gras,
bleu) au-dessus du monogramme ; le bandeau garde ses 77 px, le monogramme
passant de 56 à 37 px. Le lien du monogramme (vers l'accueil, hors tabulation
et tu au lecteur d'écran) couvre tout le coin : 56 px au doigt, la cible de
44 px tenue ; le nom de l'établissement est déjà lu dans le bandeau. Rapport, page 1 : coin `.coin`, nom puis monogramme
(40 px). Interprétations retenues : « dessous » lu comme « en dessous, dans le
même coin » ; le coin suit la visibilité du monogramme — masqué sous 62 rem
et de 62 à 66 rem quand la loupe est là, faute de place (questions 129 et
130) : sur tablette et téléphone, l'en-tête du site ne porte donc pas
l'emplacement `[à trancher]`. Aucun fichier de logo inventé.

**Vérifié (11/12/2026).** Tests : ordre nom puis monogramme, au site comme au
rapport ; aucun fichier de logo. Parcours de bout en bout : à 1 280 px, « CHD
Vendée » à droite du bandeau, au-dessus du monogramme, en-tête de 77 px ;
rapport rendu à l'impression, même ordre, à droite du titre.

## Rapport imprimé : le pied laissé tel quel (10/12/2026, question 188, choix c)

**Question.** Charte : « CHD Vendée » et adresse en pied, Aptos 9 pt bleu,
barre de couleur. Le rapport n'a qu'un filet rose sous l'en-tête et un pied
gris (statut, numéro, empreinte) (constat D21).

**Décidé.** Réponse « C » : laisser. Le rapport est un enregistrement qualité,
pas un courrier.

**Coût accepté.** Seul support imprimé sans l'adresse.

**Fait.** Rien : le pied du rapport reste tel quel.

## Rapport : Inter embarquée (10/12/2026, question 189, choix a)

**Question.** Pile « Aptos, Inter, … » ; Aptos, police « cloud » de
Microsoft 365, sans doute pas vue du navigateur ; le rapport n'avait aucun
`@font-face` : hors du site, il s'imprimait en police système et sa mise en
page, mesurée en Inter, pouvait bouger (constat D22).

**Décidé.** Réponse « À » (choix a) : le rapport embarque Inter latin
(`inter-latin-wght-normal.woff2`, 48 Ko, ≈ 65 Ko en `data:`, toutes
graisses), comme les logos (question 20) ; Aptos garde la tête de pile.

**Coût accepté.** ≈ 65 Ko par rapport et par paquet d'archivage ; Inter n'est
pas une police de la charte.

**Fait (11/12/2026).** `lib/rapport.ts` : `@font-face` « Inter », graisse
variable 100 à 900, `font-display: block`, source l'option `police` (data URI)
ou, à défaut, l'adresse du fichier. `lib/logos.ts` (`policeIncorporee`, lue
une fois, comme les logos) pour le rendu enregistré
(`app/admin/rapports/[id]/rendu.ts`, impression et paquet d'archivage) ;
`telechargerRapport` la lit du site, comme les logos, pour le rapport
téléchargé sur le poste. Fichier de 48 256 octets, 64 344 caractères encodés.
Le sous-ensemble latin seul : ✓, ✗ et ½ des pastilles viennent de la police
de repli, comme avant.

**Vérifié (11/12/2026).** Tests : taille du fichier, règle `@font-face`, repli
sur l'adresse, rendu et téléchargement. Parcours de bout en bout : rapport
imprimé porteur d'Inter en data URI, police chargée au rendu.

## Sur-titres en police du texte (10/12/2026, question 190, choix a)

**Question.** Sur-titres de page, titres du tiroir, fil d'habilitation,
étiquettes de format du quiz, et sur-titre, référence et date du rapport en
`ui-monospace`, capitales espacées ; la charte ne connaît que Gilroy et Aptos
(constat D23).

**Décidé.** Réponse « À » (choix a) : police du corps, 14 px, demi-gras,
capitales légèrement espacées ; chasse fixe réservée à ce qui se recopie
(AG-001, RAP-…, empreinte, codes d'accès).

**Coût accepté.** Perte d'une signature visuelle ; tous les écrans changent
d'aspect.

**Fait (11/12/2026).** `app/globals.css` : `.sur-titre` (pages, tiroir, fil
d'habilitation, visite) en police du texte, 14 px, 600, capitales espacées de
0,06 em (0,12 avant) ; numéros d'étape du fil d'habilitation en police du
texte ; `.etiquette--format`, l'allure de l'étiquette de code sans la chasse
fixe, pour le format d'une question au quiz (`components/Evaluation.tsx`).
Rapport : sur-titre en police du texte, 9 pt, 600 ; référence et date aussi,
le numéro « RAP-… » seul en chasse fixe. Interprétation retenue : la liste du
constat seulement ; restent en chasse fixe, hors de cette liste, les compteurs
et numéros de pastilles, les signes « + » et « – » des replis, l'étiquette de
format de l'aperçu d'un dépôt (`ImportQuestions.tsx`) et les codes de module
(`etiquette--code`) `[à trancher]`.

**Vérifié (11/12/2026).** Tests : règles sans chasse fixe, étiquette du quiz,
rapport. Parcours de bout en bout : sur-titre à 1 280 px en police du texte,
14 px, 600, capitales ; rapport imprimé, sur-titre et référence en police du
texte, numéro en chasse fixe.

## Couleurs dérivées : le rose foncé pour le petit texte (10/12/2026, question 191, choix a)

**Question.** Charte : primaires « déclinées en modifiant l'opacité ». Le site
emploie aussi `#b41f4d`, `#003f65` et des couleurs d'état. Contrastes sur
blanc recalculés : `#e82a63` 4,25:1, sous l'AA pour un texte de moins de
24 px ; `#b41f4d` 6,47:1 ; `#005586` 7,94:1 (constat D24).

**Décidé.** Réponse « À » (choix a) : foncés gardés pour le petit texte,
soumis à la communication comme « déclinaisons accessibles » ; rose de la
charte pur pour aplats, filets et texte de 24 px et plus. Soumission à la
communication : action du demandeur.

**Coût accepté.** Deux roses à l'écran.

**Fait (11/12/2026).** `app/globals.css` : règle écrite avec les jetons ; le
filet de l'étiquette « important » passe au rose de la charte, son texte reste
rose foncé. Le reste suivait déjà la règle : aucun texte au rose pur, filets
et barres au rose pur, rose foncé pour les sur-titres, « obligatoire »,
l'avertissement d'une question et les fonds qui portent du petit texte blanc
(« Vous êtes ici », compteur du chemin). Rapport : filets au rose pur,
sur-titre au rose foncé, inchangés. Interprétation retenue : un fond qui
porte du petit texte blanc garde le rose foncé (le blanc sur le rose pur fait
4,25:1). `#003f65` et les couleurs d'état ne changent pas `[à vérifier]`.

**Vérifié (11/12/2026).** Tests : contrastes recalculés (4,25, 6,47, 7,94),
aucun texte ni filet de la mauvaise teinte, rapport. Chaîne complète du
11/12/2026 : 635 tests, build, deux passes de 136 étapes (une de plus : lot B
à 1 280 px) sans erreur de page, trois messages de console attendus (deux 403
et un `frame-ancestors`).

## Bilan de l'audit des quatre chantiers (08/12/2026)

Les 35 questions retenues par l'audit (105 à 139, `docs/AUDIT-QUATRE-
CHANTIERS.md`) et les deux questions ajoutées sur l'entraînement (140, 141)
sont tranchées le même jour. Réalisée : la question 106 (pastille d'état), et
le correctif du débord du tableau « Identifiants d'agents ». ~~Restent à
réaliser toutes les autres~~ ; plusieurs exigent une modification du schéma de
la base (questions 136 et 140), à valider avant tout déploiement en
production, et des avis extérieurs (DPO : questions 110 et 141).
Correction (09/12/2026) : les lots 1, 2, 3 et 4 en ont réalisé depuis la
plupart (voir « Fait » sous chaque question) ; l'avis du DPO sur l'écran
« Tests » (question 110) reste à obtenir avant sa mise en service ; les colonnes des questions
140 et 136 sont ajoutées par la migration, toujours à valider avant tout
déploiement en production.

## Non fait

- Éditeur du texte des modules en base : écarté (question 10, choix a) ; un
  module déposé porte une présentation courte seulement.
- Purge automatique des rapports à l'échéance de conservation.
- ~~Glisser-déposer pour l'ordonnancement des modules~~ — fait le
  23/09/2026 (question 55), au doigt comme à la souris.
- Mode sombre (décision antérieure : plus tard).
- ~~Test de bout en bout navigateur (Playwright)~~ — fait depuis :
  `e2e/parcours.e2e.js` couvre les parcours apprenant, tutorat et
  administration contre un serveur bâti et une base réelle. Cette ligne est
  restée périmée jusqu'au 21/09/2026.
