# Formation & habilitation — Unité de pharmacotechnie, CHD Vendée

Application de formation et d'évaluation de l'équipe de production :
modules de formation théorique (étape 1 sur 6 de la chaîne d'habilitation),
évaluations QCM · QIM · schéma à compléter (étape 2), banque de questions
déposée par les tuteurs, rapports d'évaluation avec circuit de visas.

Next.js 15 (App Router), TypeScript, PostgreSQL standard (`pg`). Déployable
sur Render ou Vercel sans changement de code — voir `docs/DEPLOIEMENT.md`.

**Un module validé à l'écran ne vaut pas habilitation.** Les étapes 3 à 6
(compagnonnage, évaluation pratique, validation par le pharmacien
responsable, maintien) se déroulent au poste et sur la fiche d'habilitation.

---

## 1. Démarrer

```bash
npm install
cp .env.example .env    # DATABASE_URL, AUTH_SECRET
npm run dev             # http://localhost:3000
npm run verifier        # typecheck + lint + tests unitaires
```

Avec une base de données, **tout le site est derrière un code de rôle**
(décision du 18/09/2026, question 13) : modules, évaluations, documents et
administration exigent une session ouverte par un code de poste, de tuteur
ou d'administration ; seules la connexion, la page Données personnelles et
la page de santé restent publiques. Sans base, l'application tourne en
**mode ouvert** : tout le contenu est consultable, le contrôle d'accès est
inactif et les écrans d'administration affichent la marche à suivre. Cet état
est affiché sur la page de connexion et doit être levé avant tout usage comme
preuve.

## 2. Déployer

Hébergeur retenu le 18/09/2026 : **Render** pour le service, en ligne
<https://pharmatechx.onrender.com>, région Francfort ; **Supabase** pour la
base PostgreSQL depuis le 18/09/2026, jointe **en IPv4** par le pooler de
session de Supabase (l'hôte direct n'a qu'une adresse IPv6 ; le code impose
IPv4, `DATABASE_IP=4` par défaut). `docs/DEPLOIEMENT.md` détaille la création
du projet Supabase, l'API de données à couper, le branchement du service, la
reprise des données par `pg_dump`, le blueprint `render.yaml` pour recréer le
service, la **branche `production`** et les étiquettes de version (question
21, choix c : la version en service est fusionnée dans `production` et
étiquetée `vN`, la branche de travail restant celle de l'essai),
l'**étiquette d'instance de la base** (question 23, choix b : la base porte
`service` ou `essai`, l'environnement déclare celle qu'il attend par
`BASE_ATTENDUE`, et une base étiquetée n'est servie qu'à l'environnement qui
la réclame), les sauvegardes et la **liste de mise en service** (DPO, DSI, plans,
variables, comptes, essai de restauration, procédure) ; Vercel y reste
documenté en repli. Au 18/09/2026, service et base sont sur les plans
gratuits : phase d'essai, `MISE_EN_SERVICE` absente. Le schéma de la base est
appliqué automatiquement au premier accès. Le premier administrateur naît de
la variable `ADMIN_INITIAL` posée chez l'hébergeur, jamais d'un bouton public
(19/09/2026) : poser la variable, redéployer, entrer ce code sur `/connexion`,
créer ses propres codes, révoquer celui-ci, puis **supprimer la variable**.

## 3. Les trois rôles

| Rôle | Peut faire |
|---|---|
| **admin** | Tout : codes de tous rôles, banque de questions (valider aussi les siennes, validation tracée — 23/09/2026), modules déposés (**publication, retrait**), documents, ordonnancement, signalements, journal, **barème et seuils**, visa « pharmacien responsable », annulation et purge des rapports, purge d'une progression, signature. Pas de rôle « pharmacien » distinct (décision du 18/09/2026, question 9) : les codes d'administration sont réservés au pharmacien responsable ; le site n'en crée que de type Pharmacien (question 97) |
| **tuteur** | Banque de questions (créer, déposer, valider les questions d'un autre code, retirer), **modules déposés** (créer, modifier en brouillon), mises en situation, documents (par module ou par profil), ordonnancement, signalements, codes de poste, identifiants d'agents, code personnel d'un agent (réinitialisation), arbitrage et visa « tuteur » |
| **poste** | Suivre son programme, passer les évaluations et les entraînements, lire les documents, exporter ou émettre son rapport, rattacher sa progression. Code requis pour tout le site dès qu'une base est configurée |

Un code **ne désigne pas une personne** : il ouvre un profil. Les codes sont
stockés hachés (scrypt, sel par code). Cinq échecs de connexion bloquent
l'adresse un quart d'heure (adresse hachée, jamais stockée en clair). La
hiérarchie est appliquée côté serveur dans chaque action (`sessionRequise`),
jamais seulement par l'affichage.

## 4. Ce qui est stocké, et ce qui ne l'est pas

**Stocké** (configuration du site) : `acces` (codes hachés, nommés par type de
profil : PHARMACIEN-0…) et `numeros_codes` (dernier numéro donné par type,
question 95), `ordonnancement`
(ordre général) et `ordres_profil` (ordre d'un profil de poste à un niveau cible),
`depots` (index des documents, avec leurs profils ; fichiers en Blob ou dans
`fichiers`), `questions` / `questions_modules` / `situations` / `images` /
`depots_questions` (banque déposée), `modules_deposes` (modules ajoutés depuis
l'administration), `reglages_modules` (seuil réglé d'un module du code),
`parametres` (barème réglé), `progression` et `en_cours` (progression
rattachée à un identifiant d'agent, décision du 18/09/2026, question 11 :
évaluations scellées, entraînements, lectures, évaluation interrompue),
`ordres_agent` (ordre des modules fixé par le tutorat pour un apprenant,
question 56, purgé avec sa progression), `parcours_agent` (parcours fixé par
le tutorat à un agent : modules choisis dans l'ordre conseillé et modules
fermés, y compris hors du programme de son code, question 103, purgé avec sa
progression), `signalements` (sans identité), `journal` (rôle et libellé de profil),
`tentatives_connexion` (empreintes d'adresse). Chaque table porte la sécurité
au niveau des lignes sans politique et les rôles de l'API de données de
Supabase n'y ont aucun droit : la base n'est lisible que par le service.

**Jamais stocké sans décision de l'apprenant** : les réponses transmises
pour correction (identifiants de module et d'options seulement) et les
résultats vivent en mémoire de l'onglet, puis dans le rapport téléchargé.
**Sur rattachement** (« Ma progression », identifiant d'agent et code
personnel de 4 à 8 chiffres choisi par l'agent, conservé haché) : les
évaluations complètes, la fin des entraînements, les modules lus et
l'évaluation en cours sont conservés sous l'identifiant, relus à chaque
ouverture, et l'émission se fait sous cet identifiant. Un tuteur réinitialise
un code oublié ; l'administrateur purge une progression, journalisé. Un code
de poste peut être relié à un identifiant (question 99, choix a) : connecté
par ce code, l'agent ne saisit plus que son code personnel, et aucun autre
identifiant ne s'y rattache. **Pas d'agent non rattaché** (question 121) : en
mode `pseudonyme`, une session de poste passe d'abord par l'écran de
rattachement (`/rattachement`) ; sans rattachement, elle n'ouvre ni module, ni
quiz, ni lecture, et le serveur refuse évaluation, entraînement, trace, document
et émission. « Ce n'est pas moi : me détacher » y ramène. Le tutorat,
l'administration, le mode test et la conservation « aucune » ne changent pas. Un code de tutorat se relie de même
(question 104, choix b) : le tuteur bascule « En formation » vers une session
de son identifiant, où tout se conserve sous lui, et revient à son tutorat ;
le parcours, le code personnel et les rapports d'un tuteur relèvent des
pharmaciens.

**Sur décision seulement** (`CONSERVATION_RAPPORTS=pseudonyme`) : les
rapports que l'apprenant choisit d'**émettre** sont enregistrés sous son
identifiant d'agent (`agents`, `rapports`, `visas`). **Aucun nom n'entre en
base** : l'identifiant est généré par le site (`AG-001`…), la correspondance
avec la personne est tenue par le pharmacien hors du site, et le nom n'est
porté qu'à l'édition du rapport. Un identifiant reste une donnée pseudonymisée,
donc soumise au RGPD : fiche de registre et information des agents dans
`docs/RGPD.md` et sur `/donnees-personnelles`, à valider par le DPO.

**Invariant de confidentialité** : les bonnes réponses ne quittent jamais le
serveur avant soumission. Garanti par `import "server-only"` dans
`content/store.ts` et `content/banque-db.ts`.

## 5. Données de la fiche d'habilitation

7 blocs, 53 critères (40 obligatoires), transcrits sans réécriture depuis la
fiche d'habilitation préparateur de l'unité (`content/habilitation.ts`).
Socle N1a (blocs 1 et 3) ; préparatoire N1b (bloc 6) ; chimiothérapie N1c
(blocs 2, 4, 5) ; routine N2 ; référent N3 (bloc 7). Deux points restent en
attente d'arbitrage pharmacien (marquage « O », correspondance blocs ↔
niveaux) et sont affichés comme tels.

Quatre métiers coexistent dans l'unité, un par fiche d'habilitation ; le
vivier de critères est commun, chaque critère portant par métier son niveau,
son caractère obligatoire et le libellé de sa fiche (question 44, choix c).
Seul le préparateur est transcrit à ce jour.

## 6. Formats et barèmes

| Format | Notation par défaut |
|---|---|
| **QCM** | Tout ou rien : l'ensemble coché doit être exactement l'ensemble attendu |
| **QIM** | Le barème des quiz de Flore : chaque proposition juste rapporte sa part (1/n), chaque proposition fausse la retire, « je ne sais pas » ne rapporte ni ne retire rien ; plancher 0, plafond 1 pt. Posée en Vrai / Faux / Je ne sais pas, proposition par proposition |
| **Schéma à compléter** | La même règle, légende par légende : juste +1/n, fausse −1/n, vide 0 ; plancher 0, plafond 1 pt. Légende à écrire (accents, casse, articles ignorés ; variantes admises) ou à choisir dans une liste mélangée |
| **Séquence à ordonner** | Des étapes reçues mélangées, auxquelles l'apprenant donne un rang dans un menu déroulant. La même règle, étape par étape : à sa place +1/n, mal placée −1/n, sans rang 0. L'ordre juste vit dans `bonnesReponses` et ne quitte jamais le serveur |
| **Texte à trous** | Un texte dont les marques `{1}`, `{2}`… se remplissent avec des vignettes prises dans un menu déroulant commun (attendues et leurres mêlés). La même règle, trou par trou. La correction compare le **mot**, pas la vignette : deux vignettes peuvent porter le même mot |
| **Mise en situation** | Vignette + questions rattachées, tirées ensemble |

Une question **éliminatoire** invalide le critère quelle que soit la note, et
elle est toujours incluse dans le tirage.

Une question **réservée à l'évaluation** (décision du 18/09/2026, question 18,
choix c) n'est jamais posée en entraînement ni dans le tirage Découverte ; les
tirages Habilitation et Complet, en mode évaluation, la prennent en priorité.
Pour un agent rattaché, celles qu'il a déjà vues corrigées passent en dernier,
après les questions ordinaires (décision du 24/09/2026, question 71, choix b) :
la correction reste montrée, et l'évaluation suivante pose d'autres réservées
tant que la banque en compte assez.
Le serveur refuse à la correction un tirage qui ne respecte pas cette règle.
Le résultat scellé, le rapport et le registre portent le nombre de questions
réservées posées ; le résultat scellé et le rapport, celui des réservées déjà
vues par l'agent. Dans le code, `reservee: true` sur la question ; en base, la
case de l'éditeur ou la ligne « Réservée à l'évaluation : oui » à l'import.

Une question **obligatoire** (décision du 23/09/2026, question 63, choix a)
est posée à chaque évaluation Habilitation et Complet, sans effet sur la
note ; en base, la case de l'éditeur ou la ligne « Obligatoire : oui » à
l'import. Le **niveau cible** du profil fixe le niveau de question le plus
élevé tiré, et chaque tirage suit la répartition par niveau réglée pour ce
plafond (question 62, choix a) ; une question au signalement ouvert n'est
tirée nulle part. Le serveur refuse un tirage qui omet une éliminatoire ou
une obligatoire, ou qui pose une question au-dessus du niveau cible.

Une question peut être posée dans **plusieurs modules** et porter des
**étiquettes** (décision du 24/09/2026, question 74, choix c). Elle garde son
module d'origine, où elle se modifie et se valide, et entre aussi dans le
tirage des modules cochés « Aussi posée dans ». Ses blocs sont ceux de ses
modules et de ses étiquettes : ils classent la banque, sans effet sur le
tirage. Ses filières et niveaux d'habilitation cochés limitent son tirage
aux profils correspondants ; une liste vide ne limite rien, une filière ou
un niveau cible non précisé non plus. Le serveur refuse un tirage qui pose
une question étiquetée pour un autre profil. En base : table
`questions_modules`, colonnes `blocs`, `profil_filieres` et
`profil_niveaux`, réglées dans l'éditeur ; le format de dépôt ne les porte
pas.

**Barème harmonisé et réglable** (décisions du 18/09/2026, question 10, et du
19/09/2026, questions 34 et 35) : les **cinq** formats suivent **la même règle**
et se règlent avec **les six mêmes champs** depuis `/admin/bareme` — mode
(partiel ou tout ou rien), part d'un élément juste, part d'un élément faux,
part d'un élément sans réponse, plancher et plafond de la question. Un
« élément » est une proposition de QCM ou de QIM, une légende de schéma, une
étape de séquence, un trou de texte. Le
plafond vaut aussi poids de la question dans le total : un format peut peser
moins qu'un autre. L'administrateur règle en plus le seuil de réussite par
défaut, le minimum de questions pour
conclure, la taille des tirages Découverte et Habilitation et la bande de
garde (poids d'une question, d'une demi-question ou largeur fixe). Le seuil
d'un module du code se règle module par module depuis `/admin/rattachement`
(écran Modules jusqu'à la question 81), avec
désormais ses **filières**, ses **niveaux** et sa présence en **intégration**
ou en **maintien** (décision du 19/09/2026, question 36) : le texte du critère
reste versionné, son rattachement se règle. Tout écart à la fiche
d'habilitation est affiché sur la ligne du module et se retire d'un clic. Un
module déposé porte le sien. Le barème en vigueur est annoncé sur `/reperes`
et sous chaque question, **copié dans chaque résultat scellé** et porté sur
chaque rapport : une évaluation déjà passée se relit avec le barème de son
époque. Valeurs par défaut et règles dans `content/bareme.ts`.

Deux modes de passation : **évaluation** (correction à la fin, résultat porté
au rapport) et **entraînement** (une question à la fois, correction
immédiate avec justification et source, jamais porté au rapport ; sa fin est
notée pour l'agent rattaché). **Entraînement fermé par défaut** (questions
140 et 141) : pour un code de poste, il ne s'ouvre que sur les modules où le
tutorat ou l'administration a coché « entraînement permis » dans le parcours
de l'agent (fiche Équipe › Personnel, colonne `parcours_agent.entrainement`) ;
sans parcours, jamais. Le serveur refuse un entraînement non permis ; les
traces déjà enregistrées restent. L'écran « Régler l'évaluation » de l'agent
(question 115) tient en trois pastilles (questions, seuil, éliminatoires), une
phrase de règles, un bouton « M'évaluer » (tirage Habilitation) et, si
permis, « M'entraîner » (Découverte) ; tirage Complet, bande de garde,
réservées, répartition et niveau cible passent dans « Détails ». Le tutorat et
l'administration gardent le réglage complet ; le mode test montre celui de
l'agent (question 142), avec « M'entraîner » : l'entraînement y reste permis. Le corrigé de
l'agent (question 117) met le verdict et le score en grand, puis une pastille
par question (juste ou fausse, lien vers son détail), seules les ratées
dépliées, la fiche de synthèse et les boutons « Module suivant », « Rapport de
session », « Mes modules » et, si permis, « Refaire les ratées ».
Au corrigé, chaque proposition d'un QCM ou d'une QIM porte une pastille
verte « correct » (attendue ou vraie) ou rouge « incorrect » ; la QIM jugée
en Vrai/Faux garde, sous la question, « Vous : … · Attendu : … » par ligne.

**En fin de test** (transposé du Lecteur QIM · QCM, 18/09/2026) : le
**document de synthèse** du module s'affiche après la correction (fiche de
synthèse déposée par les tuteurs ; PDF et images en ligne, autres fichiers
par un lien), les **questions ratées se retravaillent** en entraînement sur
ces questions seulement, et le **module suivant du parcours** est proposé.
La page d'un module situe celui-ci dans sa liste (socle ou filière) avec le
précédent et le suivant. L'accueil d'un code de poste (question 109) est la
grille de ses modules en pastilles, dans l'ordre de son parcours : vignette,
titre court, pastille d'état ; toucher une pastille ouvre le quiz du
module (question 112), où « Revoir le module » mène au cours ; un module sans
question ou fermé par le tutorat y reste grisé, sans lien ; les six étapes se réduisent à une ligne
« Étapes 1 et 2 sur 6 » qui mène au dispositif. Pour lui, `/` devient
« Mes résultats » (question 127) : le rapport à télécharger ou à émettre
(mention « document qualité »), « Ma progression » et les documents de son
profil ; la mention « parcours dégradé » d'un programme à la carte et le choix
Intégration ou Maintien (tant qu'aucun parcours n'est fixé) restent ; tuiles,
recherche, carte « Mon programme » et liste des modules disparaissent. Sans
parcours fixé, l'accueil réunit les modules de l'intégration puis ceux du
seul maintien. Son menu (question 129) tient en quatre entrées : Accueil,
« Mes résultats », Repères et « Vos données », sans barre de recherche ni,
dans le tiroir, de champ de recherche (question 180) ; Quitter reste (le mode
zone est supprimé, question 169). **Le mode test** (« Tester en apprenant », question
142) montre cette vue de l'agent — accueil en pastilles sur le profil choisi au
départ du test (fiche de ce profil, intégration puis seul maintien), réglage et
corrigé réduits, « Mes résultats », menu en quatre entrées —, avec sa sortie
« Terminer le test » dans le bandeau de chaque page ; ses accès ne changent pas
(ni programme de code, ni parcours, ni refus d'entraînement). La présentation
suit `vueDeLAgent`, les contrôles `profilImpose` (`lib/profil-impose.ts`). Le
site sans base garde les anciens écrans. Un code de poste ouvre sur le programme de son
code — filière et niveau, ou programme à la carte, fixés par le tuteur ou
l'administrateur — sans pouvoir le changer, et n'ouvre que les modules de ce
programme : page, documents et évaluation (05/10/2026, question 101). Un
apprenant — code de poste, mode test, site sans base — n'ouvre qu'un module
qui compte au moins une question validée : les autres restent visibles dans
« Mes modules », grisés, et ne lui sont jamais proposés, ni en reprise ni en
module suivant (05/10/2026). Le tutorat et l'administration ouvrent tout.
L'état d'un module — carte de l'agent comme fiche de l'agent côté tutorat —
se lit sur une seule pastille à six états, **À faire**, **En cours**, **En
attente du tuteur**, **Acquis**, **À revoir**, **Fermé**, chacun avec son
pictogramme, son mot et sa couleur, le détail fin écrit à la suite (« non
concluant », « par le tutorat »…) ; « À rédiger » reste réservé au tutorat et
à l'administration (08/12/2026, questions 106 et 107, `content/pastille-etat.ts`).

## 7. Banque de questions, modules et documents déposés (profils tuteur et admin)

`/admin/questions` — création dans un formulaire (QCM, QIM, schéma avec
éditeur d'image : cliquer pour poser une légende, glisser pour déplacer,
caches réglables), **dépôt** d'un texte ou d'un fichier (`.txt`, `.md`,
`.docx`, `.json`) analysé sans IA avec aperçu avant ajout, chaque question
portant sa **justification** et ses sources, mises en situation,
signalements des apprenants.

Deux présentations de la même banque (23/09/2026, question 64, choix b) :
la **Liste**, précédée de la couverture (filière, niveau, module, avec les
comptes), repliée depuis le 02/10/2026 ; l'**Arborescence**, par défaut et repliée depuis le 24/09/2026,
qui prolonge cette couverture jusqu'aux questions, en `<details>`
repliables au clavier et sans script. Depuis le 01/10/2026, toutes les
entrées l'ouvrent, validation comprise ; la liste ne s'ouvre que par la
bascule. Un module rattaché à deux niveaux y
figure sous chacun et le dit ; les filtres valent pour les deux vues ;
après un geste (valider, retirer, modifier, supprimer), l'arborescence
rouvre la branche où il a été fait et y ramène.

**Gestes en lot** (02/10/2026, questions 88 et 89, choix a) : dans les deux
vues, une case par question et par module, « Tout sélectionner » et Maj +
clic ; une barre en bas de l'écran ouvre, pour les questions cochées, une
fenêtre par geste — classer dans un module, poser aussi dans d'autres
modules, retirer d'un module, niveau, statut — qui annonce l'effet avant
d'appliquer (« Actions… » sur téléphone). Règle de toute modification : une
validée repasse « à vérifier », celui qui agit devient l'auteur courant ; le
statut suit les boutons de chaque question, règle des quatre yeux question
par question. Chaque question changée va au journal. Calculs dans
`content/reclassement.ts` et `content/lot-questions.ts`, barre et fenêtre
dans `components/SelectionBanque.tsx`.

**Recherche et filtres** (02/10/2026, question 89, lot 2) : recherche dans
l'énoncé, les propositions et leurs justifications, la justification et
l'identifiant ; statut, niveau et module en vue, le reste sous « Plus de
filtres et tri » — dépôt, signalement ouvert, bloc, filière, niveau
d'habilitation, obligatoires, statistiques, tri dans chaque module ; les
filtres actifs en puces, chacune retire le sien. Au menu Questions : « À
vérifier », qui porte le compteur, et « Signalées » (pour l'administration,
« Signalées » ne reste que dans la recherche « Aller à » depuis la question
128). Calculs dans `content/filtres-banque.ts`.

`/admin/modules` — **modules déposés** (décision du 18/09/2026, question 10,
à la manière des dépôts du Lecteur QIM · QCM) : le texte des 53 critères
reste dans le code, mais un tuteur ou l'administrateur ajoute un module avec
titre, objectif, présentation courte, rattachement facultatif à un critère de
la fiche, **profils** (filières, niveaux, parcours) et seuil propre ; ses
questions se déposent depuis la banque, ses documents depuis Documents.
Cycle brouillon (visible des tuteurs et administrateurs) → publié (au
programme des profils choisis ; sans niveau coché, à tous les niveaux de ses
filières — question 86) → retiré. Publication, retrait, retour en
brouillon et modification d'un module publié : administration seulement
(question 12) ; suppression réservée à l'administrateur, refusée tant que
des questions ou des documents s'y rattachent.

`/admin/filieres` — une **page par filière** (25/09/2026, question 80,
choix a), depuis le menu Squelette ou la liste des filières : sa fiche, ses niveaux
(ajout d'un niveau déjà rattaché), son **programme** et ce qui la cite. Le
programme se compose en cochant les modules et, par module, les niveaux de la
filière ; il s'enregistre dans le réglage du module du code ou dans la ligne
du module déposé, comme depuis l'écran Modules, qui montre la même chose.
Administration seulement ; tout ou rien ; un module n'y perd jamais sa
dernière filière, et le tronc commun s'y lit sans s'y régler.

**Squelette de la formation** (26/09/2026, question 81, choix a) : un
sous-menu de l'Administration rassemble ce qui compose la formation, une page
par élément ; pour l'administration, il forme avec les Réglages le sous-menu
« Paramétrage » (question 128). Droits inchangés : le tutorat lit les filières et le rattachement
des questions, et garde l'ordre et les programmes ; le reste est réservé à
l'administration.
- `/admin/filieres` et `/admin/niveaux` : l'ancien Référentiel, scindé ; une
  filière se modifie sur sa carte ou sur sa page. `/admin/referentiel` renvoie
  aux filières.
- `/admin/blocs` : les **blocs de compétence** se corrigent ou s'ajoutent
  comme les filières ; un bloc de la fiche ne quitte pas les listes, un bloc
  ajouté reçoit des modules déposés (champ « Bloc » du module) et ne se
  supprime pas tant qu'il en porte. Les critères s'y lisent sous leur bloc,
  sans s'y modifier.
- `/admin/niveaux-questions` : les trois **niveaux des questions** se
  renomment (nom, définition) ; leur nombre reste trois. Un résultat scellé
  garde les noms de son époque ; le dépôt de questions garde les mots-clés
  initial, intermédiaire, avancé. Le **tirage selon le niveau cible**
  (plafond, répartition) s'y règle, venu de l'écran du barème, où il reste
  rangé.
- `/admin/rattachement` : le réglage des modules du code, venu de l'écran
  Modules, et les deux parcours en lecture.
- `/admin/rattachement-questions` (question 87, choix a) : deux schémas
  fixes, qui voit quelle question et où ranger une question qui recoupe un
  critère ; liée depuis le dépôt et la banque, ouverte au tutorat. Depuis le
  02/10/2026, elle s'appelle « Comment sont rattachées les questions ? » et
  son entrée a quitté Squelette pour les Repères, où seuls le tutorat et
  l'administration la voient.
- `/admin/ordonnancement` et `/admin/programmes` : l'ordre et les programmes
  à la carte, inchangés.

`/admin/documents` (au menu « Documents ») — documents rattachés à un module (du code ou déposé) ou
généraux ; un document général se lie à un ou plusieurs profils (filières,
niveaux) et apparaît sur le programme de ces profils. La nature **fiche de
synthèse**, rattachée à un module, s'affiche en fin de test une fois validée
(23/09/2026, questions 59 et 60) : elle se dépose aussi depuis la banque du
module, entre « à vérifier » et se valide aux quatre yeux, comme une
question ; le rapport cite la fiche montrée, et l'apprenant peut la signaler,
sans effet sur les visas. Les documents
déposés sont **réservés aux sessions ouvertes par un code** (décision du
18/09/2026, question 13) : sans session, la route répond 401 et les pages
n'en donnent que le nombre ; un store Blob, aux adresses publiques, est donc
exclu.

Cycle : `à vérifier` (hors tirage) → `validée` (posée) → `retirée`.
**Règle des quatre yeux** (décision du 18/09/2026, question 12) : une
question se valide par un autre code d'accès que celui qui l'a créée ou
modifiée en dernier ; une question modifiée repart « à vérifier ». Exception
(23/09/2026) : un code d'administration — le pharmacien responsable — valide
aussi les siennes ; la question porte alors « validée par son auteur », et le
journal `statut-question:valide-par-auteur`. Le tutorat reste aux quatre
yeux. Une
question déposée se rattache à n'importe quel critère, rédigé ou non : un
module « à rédiger » devient évaluable dès qu'il a des questions validées. La
banque versionnée avec le code (`content/modules/*.ts`) reste en place et se
fusionne à la lecture.

Format du texte déposé (repris du Lecteur QIM · QCM) : voir l'aide en ligne de
`/admin/questions/import` et `lib/import-questions.ts`. L'écran de dépôt porte
aussi un **prompt à copier** (`content/prompt-depot.ts`) pour faire mettre en
forme un texte brut — polycopié, questionnaire papier — par l'assistant de son
choix : il lui interdit d'inventer un corrigé, une justification ou une source,
et `test/prompt-depot.test.ts` passe son exemple dans l'analyseur réel, de
sorte que le prompt et le format ne puissent pas diverger. Le dépôt lui-même
n'appelle aucune IA.

**Un dépôt, plusieurs modules** (23/09/2026, questions 57 et 58) : une ligne
`Module : B1-05` vaut pour les questions qui la suivent ; sans elle, le
module choisi au formulaire ; sans choix, le site propose le module qui
partage le plus de mots avec la question, et montre ces mots — sans
proposition nette, la question est « à choisir ». Le format d'un QCM ou
d'une QIM vient du mot-clé, sinon d'un intertitre « QCM » / « QIM », sinon
de la consigne de l'énoncé, sinon du format par défaut. L'aperçu montre et
laisse changer le module et le format de chaque question, avec ce qui les a
décidés, et signale un QCM « lesquelles sont fausses ? » déposé en QIM
(corrigé à l'envers). Rien n'entre en base sans module.

**Images** : une question de n'importe quel format peut porter une
illustration (PNG ou JPEG, 2 Mo au plus), en plus de l'image d'un schéma à
compléter, qui reste obligatoire pour ce format. Au dépôt, la ligne
`Image : nom-du-fichier.png` l'attache au fichier déposé du même nom ; l'image
d'un schéma s'apparie à défaut par rang ou parce qu'elle est seule, jamais
celle d'une illustration. Dans l'éditeur, le champ « Illustration » est offert
pour les QCM et les QIM, avec sa description lue à la place de l'image.
L'illustration s'affiche avec sa question en entraînement et en évaluation,
puis au corrigé (depuis le 06/10/2026 pour les formats autres que le schéma).

## 8. Rapports et visas

Sans conservation : le rapport A4 est construit sur le poste de l'apprenant et
téléchargé ; il se signe sur papier.

**Mise en page du rapport A4** (lot 3, 09/12/2026, questions 111, 114, 119,
124, 125, 131 et 135) : une page 1 de synthèse — en-tête complet, phrase de
statut, verdict, score, seuil et bande, identification sur deux lignes, une
pastille par question avec sa légende, les trois visas et l'empreinte
complète ; puis, sur une page neuve, l'annexe sous un en-tête d'une ligne :
synthèse par question, détail compact, barème, sources numérotées. Au pied de
chaque page : statut, numéro, 12 caractères de l'empreinte. Un rapport de
session à plusieurs critères les réunit sur une synthèse commune, avec une
seule zone de visas, puis une annexe par critère.

Avec `CONSERVATION_RAPPORTS=pseudonyme` : l'apprenant **émet** son rapport
sous l'identifiant d'agent que son tuteur lui a remis ; le serveur vérifie
que l'identifiant existe et qu'il est actif, vérifie le sceau posé à la
correction, attribue un numéro `RAP-AAAA-NNNN`, calcule l'empreinte SHA-256 et
enregistre le visa apprenant. Le tuteur puis le pharmacien responsable visent
depuis `/admin/rapports` ; chaque visa porte le profil de session, la date et
l'empreinte — jamais un nom saisi. Le site n'exige pas que les deux visas
viennent de deux codes distincts (décision du 18/09/2026, question 14,
choix a) : un code d'administration satisfait aussi l'exigence « tutorat » ;
deux personnes distinctes relèvent de la procédure interne, le rapport
imprimant le profil de chaque acte. Un rapport ne se modifie pas : il s'annule
avec motif. Tout est journalisé. `/admin/rapports/[id]/imprimer` rend le
rapport A4 pseudonyme (GET) ; le même chemin en POST, depuis le formulaire
« Éditer avec le nom », imprime le nom et la fonction saisis avec la mention
« hors sceau, non enregistré », sans rien conserver.

**Décision** (`lib/decision.ts`, modèle de la console métrologique) : verdict
brut acquis / non acquis / **indéterminé** (score dans la bande de garde, soit
le seuil à plus ou moins le poids d'une question) / **non concluant** (moins
de 10 questions : pas de rapport). Un verdict indéterminé est tranché par un
**arbitrage motivé du tuteur** avant son visa ; le verdict brut reste imprimé
à côté. Un signalement ouvert sur une question du tirage **verrouille** visas
et arbitrage ; une question retirée de la banque est exclue du calcul. Un
retrait postérieur à la fixation des exclusions ne change rien au score : il
est signalé au pharmacien avant son visa et imprimé sur le rapport, avec le
score qu'aurait donné l'exclusion, à titre indicatif (décision du 18/09/2026,
question 19, choix b).

**Statut** (décision du 18/09/2026) : le rapport est un **document qualité,
preuve opposable de l'étape 2** en audit BPP 2023 / ISO 9001, jamais une
preuve d'habilitation. Chaque écran et chaque rapport portent la mention, la
référence de la procédure interne (`PROCEDURE_HABILITATION`, sinon
`[à compléter]`) et des dates à l'horloge du serveur ; `/api/sante` expose
cette horloge pour contrôler la source de temps de l'hébergeur. Tant que
`MISE_EN_SERVICE` (date) n'est pas posée, le site est en phase d'essai :
écrans et rapports portent « Phase d'essai — ne vaut pas preuve ».
Renseigner la date vaut mise en service (question 158) : dès qu'elle est
posée, même à venir, tout rapport émis est « en service » ; la phase d'essai
se fait sans date. Le statut d'un rapport émis est scellé à son émission
(`rapports.mise_en_service`, question 136) et porté au registre CSV et au JSON
du paquet (question 161) : émis en phase d'essai, il le reste à toute
réimpression ; un rapport émis avant ce scellement le déduit de sa date
d'émission comparée au jour de mise en service (question 165).

**Signature** : le pharmacien dépose une image depuis `/admin/signature`
(réduite à 600 px par le navigateur, rattachée à son code admin) ; elle est
incrustée dans le rapport à son visa, qui clôt le rapport. **Archivage** : sur
un rapport clos, « Paquet d'archivage » livre un zip avec le HTML signé
autoportant, la ligne CSV du registre et le JSON complet, pseudonyme en GET
ou avec le nom porté à l'édition en POST (HTML et JSON seulement, hors
sceau) ; le registre cumulatif s'exporte depuis `/admin/rapports`, et
`/admin/personnel` tient les identifiants d'agents (création, clôture) et le
répertoire par identifiant et par critère (export CSV).

**Administration** (lot 4, 09/12/2026, questions 105, 110, 113, 118, 123,
128, 132 et 133) : une variante propre aux codes d'administration ; le tutorat
garde ses écrans, sauf les notices retirées et la liste des rapports paginée,
qui valent pour lui aussi (question 143). Le pharmacien arrive sur son « Accueil » (question 149) : les
rapports qui attendent son visa, quatre chiffres sur 30 jours au verdict
retenu, le lien « Tous les tests », le circuit replié. Personnel porte quatre
onglets — Répertoire, Grille (agents × modules en pastilles, filière ou bloc
obligatoire), Tests (tous les tests réalisés, verdict brut ou retenu, étape)
et Ancienneté des quiz —, les trois derniers refusés au tutorat par le
serveur. Le Pilotage renvoie les questions manquées aux Statistiques et
compte les rapports en attente par des liens vers Rapports filtré. La liste
des rapports est paginée par 100, étape et verdict retenu filtrés en base
(`lib/verdict-sql.ts`). Menu allégé : sans Formation, Questions à quatre
liens, « Paramétrage » ; la recherche « Aller à » trouve encore tout. Les
notices des écrans de gestion sont retirées. L'écran « Tests » attend l'avis
du DPO avant sa mise en service.

**Statistiques de réussite** (décision du 25/09/2026, question 78, choix a) :
`/admin/statistiques`, pour le tutorat et l'administration, classe les
modules sur la réussite au premier essai, avec son intervalle de confiance à
95 %. La fiche d'un module détaille les questions (difficulté,
discrimination), les réponses manquées, les mauvaises réponses que personne ne
choisit et les sources du support ; elle compare la réussite avant et après
chaque action d'amélioration consignée. Elle lit les évaluations conservées
des agents rattachés et les rapports émis, sans double compte. Aucune donnée
individuelle, aucun taux sous cinq agents distincts ; tableurs agrégés depuis
les mêmes écrans.

## 9. Où éditer quoi

| Besoin | Fichier |
|---|---|
| Blocs, critères, niveaux, filières, étapes, maintien | `content/habilitation.ts` |
| Un module rédigé (texte + banque versionnée) | `content/modules/*.ts` |
| Formats, notation | `content/types.ts`, `content/schema.ts` |
| Barème (valeurs par défaut, règles, libellés) | `content/bareme.ts` ; réglage `/admin/bareme` (tirage par niveau cible : `/admin/niveaux-questions`), lecture `lib/bareme-db.ts` |
| Niveaux des questions (noms, phrases, copie scellée) | `content/niveaux-questions.ts` ; réglage `/admin/niveaux-questions`, lecture `lib/niveaux-questions-db.ts` |
| Blocs de compétence déposés | `content/blocs.ts` (fusion), `content/blocs-db.ts`, `app/admin/blocs` |
| Réglage des modules du code (seuil, filières, niveaux, parcours) | `app/admin/rattachement` ; action `app/admin/modules/actions.ts` |
| Schémas du rattachement des questions | `app/admin/rattachement-questions` ; styles `.logigramme` dans `app/globals.css` |
| Banque déposée (requêtes) | `content/banque-db.ts` |
| Modules déposés | `content/modules-db.ts`, `app/admin/modules` ; fusion `content/store.ts` |
| Page d'une filière (programme, ce qui la cite) | `app/admin/filieres` ; règles `content/programme-filiere.ts` ; formulaires communs aux Filières et aux Niveaux `app/admin/referentiel/formulaires.tsx` |
| Niveaux d'habilitation déposés | `app/admin/niveaux` ; actions `app/admin/referentiel/actions.ts`, base `content/referentiel-db.ts` |
| Analyseur d'import | `lib/import-questions.ts` (+ `lib/docx.ts`) |
| Rapport A4 | `lib/rapport.ts` ; enregistrement, décision et visas `lib/rapports.ts` |
| Identifiants d'agents | `lib/identifiant.ts` (format, saisie), `lib/agents.ts` (base), `app/admin/personnel` |
| Parcours d'un agent (question 103) : modules choisis, ordre conseillé, modules fermés | règles `content/parcours-agent.ts` ; base `content/parcours-agent-db.ts` ; application au programme du code `lib/programme-poste.ts` ; composeur `app/admin/personnel/[id]/parcours.tsx`, actions `app/admin/personnel/actions.ts` |
| Table de correspondance identifiant ↔ agent, tenue hors du site (modèle vierge) | `scripts/modele-correspondance.py` → `docs/modeles/table-correspondance-agents.xlsx` |
| Cadrage RGPD | `docs/RGPD.md`, `app/donnees-personnelles` |
| Règle de décision (bande de garde, non concluant) | `lib/decision.ts` |
| Registre, répertoire, JSON d'archive, zip | `lib/registre.ts`, `lib/zip.ts` |
| Signature du pharmacien | `lib/signatures.ts`, `app/admin/signature` |
| Statistiques de réussite (calculs, lecture, écrans) | `lib/statistiques.ts`, `lib/statistiques-db.ts`, `app/admin/statistiques` |
| Schéma de la base | `lib/schema.ts` (appliqué par `lib/db.ts`) |
| Stockage des documents | `lib/stockage.ts` ; images `lib/images.ts` |
| Rôles, codes, sessions, limiteur | `lib/auth.ts`, `lib/limiteur.ts` |
| Réglages d'exploitation | `lib/config.ts`, `.env.example` |
| Menu du tutorat et de l'administration (menu allégé, recherche seule) | `content/menu-gestion.ts` ; rendu `components/Navigation.tsx`, `components/AccesRapide.tsx` |
| Écran « Tests », grille agents × modules, ancienneté (administration) | `app/admin/personnel/{tests,grille,anciennete}` ; `lib/tests-db.ts`, `lib/grille-db.ts`, `content/grille-agents.ts` |
| Verdict et étape d'un rapport calculés en base (pages, filtres) | `lib/verdict-sql.ts` ; pages `lib/rapports.ts` (`pageRapports`), curseur `content/filtres-listes.ts` |
| Actions d'administration | `app/actions.ts`, `app/admin/**/actions.ts` |
| Accueil après la connexion : les modules de l'agent en pastilles (question 109), mode test compris (question 142), le chemin sur le site sans base, le circuit du tutorat (question 91), visas et résultats de l'administration (question 113, `content/administration.ts`) | `app/accueil/page.tsx` ; grille de l'agent `components/GrilleModules.tsx` ; étapes et arrêts `content/accueil.ts` ; chemin `components/CheminAgent.tsx` ; programme d'arrivée `lib/arrivee.ts`, à garder d'accord avec `app/page.tsx` |
| Barre de filtres des listes : recherche, listes, « Plus de filtres », puces (question 91, lot 3) | `components/BarreFiltres.tsx` ; lecture et compte `content/filtres.ts` ; ce que retient chaque liste `content/filtres-listes.ts` |
| Volet de navigation (barre latérale, tiroir) | `components/Menu.tsx`, `components/Navigation.tsx` ; liens composés dans `app/layout.tsx` |
| Repères (dispositif, barème, programme, niveaux, questions) | `app/reperes/page.tsx` |
| Couleurs et charte HdV | `app/globals.css` |

## 10. Tests

`npm test` — barème des trois formats, comparaison des légendes, analyseur
d'import (texte, JSON, sauts de ligne et images collées d'un .docx), justification par
proposition (composition, pièges, répartition d'un texte unique, retirée avant l'envoi au
navigateur), décision (bande de garde, non concluant,
exclusions, arbitrage, bande de garde réglable), barème réglable
(normalisation, QIM et schéma paramétrés, libellés), état d'une évaluation
en cours (contrôle de forme), identifiants d'agents,
famille d'adresses et socket IPv4 vers la base, schéma (RLS sur chaque
table), voisins du parcours, parcours d'un agent (composition, application
au programme du code et hors périmètre, motifs de fermeture), avancement par
module, pastille d'état à six états, constructeur de rapport (identifiant, nom hors
sceau, barème porté), registre CSV et JSON, archive zip, modèle vierge de
la table de correspondance.
`npm run verifier` enchaîne typecheck, lint et tests.

`npm run e2e` — parcours de bout en bout dans Chromium (Playwright) contre un
serveur construit lancé sur une base vide avec `CONSERVATION_RAPPORTS=pseudonyme`
et `MISE_EN_SERVICE` posée :
page de santé (base jointe en IPv4), introduction animée (jouée à l'ouverture, un clic montre le bouton qui la passe, pas rejouée, absente en mouvement réduit), absence de porte d'amorçage publique, entrée de l'administrateur initial, codes,
filière et niveau déposés au référentiel avec leur badge, arborescence de la banque, dépôt de la signature, création d'un identifiant d'agent,
création et import de dix questions avec image, images collées d'un fichier Word
et image ajoutée ou retirée dans l'aperçu du dépôt, justification sous chaque proposition
(dépôt, banque, correction, absente de la page avant la réponse, répartie dans l'éditeur),
pastilles « correct » / « incorrect » au corrigé,
éditeur de schéma, évaluation
à 80 % (verdict indéterminé), signalement qui verrouille les visas, émission
d'un rapport sous identifiant (identifiant inconnu refusé), arbitrage, visas
tuteur et pharmacien avec signature incrustée sans nom saisi, rapport A4
pseudonyme puis avec le nom porté à l'édition (page 1 de synthèse, annexe,
empreinte entière une fois), statut d'essai scellé à l'émission, paquet
d'archivage, registre et
répertoire CSV sans nom, journal sans nom, purge, clôture de l'identifiant,
dépôt de document, module déposé (brouillon invisible, publié au programme
d'une filière et d'un niveau, sans niveau coché proposé à tous les niveaux,
questions importées, seuil propre), barème
réglé puis rétabli, document général par profil, fin de test (document de
synthèse, question ratée rejouée, module suivant), progression rattachée
(code personnel, évaluation conservée et relue, évaluation interrompue
reprise, traces vues du tutorat, purge, code réinitialisé), parcours d'un
agent composé sur sa fiche (modules choisis parmi ceux de son code relié,
ordre conseillé, module fermé grisé et refusé, hors-parcours refusé, module
rouvert, avancement par module vu du tutorat, module hors périmètre ajouté
puis retiré, parcours retiré, purgé avec la progression), connexion
tuteur, mode entraînement, limiteur de connexion. Voir l'en-tête de
`e2e/parcours.e2e.js`.

## 11. Reste à faire et questions ouvertes

La liste complète, ordonnée par impact, est dans
`docs/QUESTIONS-OUVERTES.md` ; les choix d'intégration dans
`docs/DECISIONS.md`. En tête : la validation RGPD du mode pseudonyme par le
DPO (`docs/RGPD.md`), la procédure interne et la source de temps qu'exige le
statut opposable, l'accord DSI/DPO sur l'hébergement (Render pour le service,
Supabase pour la base), l'API de données de Supabase à couper et la
vérification des plans, les valeurs du barème à arrêter (réglables depuis
`/admin/bareme`, valeurs par défaut posées), les 51 modules à rédiger dans le
code (décision du 18/09/2026, question 10).

## 12. Limites connues

- L'ordonnancement se fixe par profil de poste, niveau cible et parcours
  (question 55), en glissant, aux flèches ou au numéro ; un apprenant peut
  avoir le sien sur un profil (question 56), suivi seulement quand il est
  rattaché.
- Pas de purge automatique des rapports (décision) : purge manuelle par
  l'administrateur, rapport par rapport ou par date, sur les rapports clos ou
  annulés seulement.
- Les sessions durent 12 h au plus, se ferment après 4 h sans activité
  (23/09/2026) et sont liées à leur code d'accès
  (décision du 18/09/2026, question 16, choix b) : révoquer ou supprimer un
  code ferme ses sessions à la requête suivante, réactiver ne rouvre pas
  celles d'avant. Pas d'interrupteur global ; changer `AUTH_SECRET` en tient
  lieu.
- Sans rattachement à un identifiant d'agent (gestion, mode test, conservation
  « aucune »), la progression vit dans l'onglet : ni reprise ni historique ;
  un code de poste, en mode `pseudonyme`, ne fait rien sans rattachement
  (question 121). Rattachée, elle se conserve en base ;
  courbes d'évolution non faites.
- Les logos sont incorporés dans chaque rendu du rapport, téléchargé, imprimé
  ou archivé (décision du 18/09/2026, question 20, choix c) : le fichier
  reste lisible hors du site.
- Une question de la banque versionnée signalée se corrige dans le code.
- Fichiers en base limités à 15 Mo ; les vidéos relèvent d'un store d'objets.
