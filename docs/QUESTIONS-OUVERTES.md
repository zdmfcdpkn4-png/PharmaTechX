# Questions ouvertes — à trancher par le pharmacien responsable

L'inventaire complet des marqueurs, avec pour chacun où il s'affiche, ce qui
le porte et ce qu'il faut fournir pour le fermer : `docs/A-COMPLETER.md`.

Chaque point est marqué `[à préciser]` dans le code ou l'interface à l'endroit
exact où la donnée manque. Rien n'a été comblé par défaut : quand une valeur
a dû être posée pour que le squelette fonctionne, elle est nommée ici comme
telle. Ordre : ce qui change le déploiement en premier.

## A. Avant le déploiement effectif

1. **Référence « métrologie »** — tranché le 18/09/2026 : la console de
   vérification des enregistreurs (« Blocage série », `README_portage.md`).
   Décisions prises : signature = visas par clic + image du pharmacien
   incrustée (choix c) ; rapports = paquet d'archivage à la demande, registre
   CSV, écran Personnel (choix b) ; verrou et arbitrage = bande de garde,
   arbitrage motivé, non concluant, verrou signalement (choix c). Voir
   `docs/DECISIONS.md`. Restent les paramètres du point D.31.
2. **Conservation des rapports** (`CONSERVATION_RAPPORTS`) — mode
   `pseudonyme` requis en production par le choix c de la question 2 (circuit
   de visas enregistré). Durée — tranché le 18/09/2026 (question 5, choix d) :
   **aucune purge automatique**, conservation jusqu'à purge manuelle par
   l'administrateur (rapport par rapport, ou purge datée des rapports clos ou
   annulés, depuis `/admin/rapports`) ; `RAPPORTS_CONSERVATION_MOIS` reste
   facultatif pour annoncer une durée cible. RGPD — tranché le 18/09/2026
   (question 6, choix a) : **aucun nom en base**, identifiant d'agent généré
   par le site, correspondance tenue par le pharmacien hors du site, nom porté
   à l'édition seulement. Le traitement reste pseudonymisé, donc soumis au
   RGPD : fiche de registre et texte d'information rédigés (`docs/RGPD.md`,
   page `/donnees-personnelles`). **DPO : examiné le 19/09/2026**, principe
   validé — résultats conservés sous le seul numéro d'anonymisation, fichier
   de rapprochement tenu hors du site ; `CONSERVATION_RAPPORTS=pseudonyme`
   activé en conséquence. Restent `[à vérifier]` par le DPO : base légale,
   rattachement à la fiche « gestion du personnel », hébergeur et
   sous-traitance, analyse d'impact ; `[à compléter]` responsable de
   traitement, contact du DPO, trace écrite de l'avis, chemin et droits du
   fichier de rapprochement ; `[à préciser]` durée de référence de
   conservation. Ces points sont à clore avant la mise en service comme
   preuve, pas avant l'essai.
3. **Statut du dispositif** — tranché le 18/09/2026 (question 7, choix b) :
   **preuve opposable de l'étape 2** de l'habilitation en audit BPP 2023 /
   ISO 9001, jamais preuve d'habilitation. Le code porte la mention « document
   qualité » sur chaque écran et chaque rapport, la référence de la procédure
   interne (`PROCEDURE_HABILITATION`), des dates à l'horloge du serveur
   (ISO 8601 UTC dans les archives), l'empreinte, le registre et le journal.
   Reste hors du code : `[à compléter]` la référence de la procédure interne
   qui décrit le dispositif, le mode de signature par clic et le circuit de
   visas ; `[à vérifier]` la source de temps de l'hébergeur (comparer
   `horloge` de `/api/sante` à une référence de temps, avant la mise en
   service puis périodiquement) ; `[à préciser]` la durée de référence de
   conservation, alignée sur celle du dossier d'habilitation (point 2) ;
   `[à préciser]` sauvegardes (point 9) ; `[à préciser]` la codification du
   modèle de rapport dans le système documentaire (version du modèle).
4. **Hébergeur** — tranché le 18/09/2026 (question 8, choix a) : **Render**
   pour le service Node, région Francfort, plan payant exigé par le statut
   opposable (point 3) ; service créé à la main le 18/09/2026
   (<https://pharmatechx.onrender.com>), hors blueprint. **Base chez
   Supabase** depuis le 18/09/2026 (demande du pharmacien responsable),
   jointe en IPv4 par le pooler de session (`docs/DEPLOIEMENT.md`,
   « Supabase (base) »). Restent : `[à préciser]` la région du projet
   Supabase (Union européenne, Francfort recommandé) ; `[à vérifier]` dans
   les tableaux de bord que plans, variables (`DATABASE_URL` du pooler de
   session, `DATABASE_SSL=require`, `DATABASE_IP=4`) et contrôle de santé
   suivent `render.yaml` et `docs/DEPLOIEMENT.md` ; `[à vérifier]` API de
   données de Supabase coupée dans le tableau de bord (le schéma active RLS
   et retire les droits des rôles de l'API en plus) ; `[à vérifier]`
   identifiant du plan Render, pause du projet Supabase gratuit après
   inactivité, sauvegardes, certificat du pooler, restriction des adresses
   sortantes, les documentations n'étant pas joignables depuis
   l'environnement de travail ; `[à vérifier]` par le DPO : contrats de
   sous-traitance de Render et de Supabase, sous-traitants ultérieurs,
   transferts hors UE ; `[à préciser]` accord de la DSI (hébergement externe
   chez deux fournisseurs, nom de domaine, accès réseau, responsable des
   sauvegardes, titulaire du compte Supabase). Branche de production tranchée le
   18/09/2026 (question 21, choix c) : `production` porte la version en
   service, la branche de travail le reste, chaque mise en service étant une
   fusion et une étiquette `vN` ; `[à vérifier]` dans le tableau de bord, à
   la mise en service seulement, la branche déployée mise sur `production`
   (pendant l'essai, le site suit la branche de travail). Base d'essai et base en
   service tranchées le 18/09/2026 (question 23, choix b) : un seul projet
   Supabase, la base portant une étiquette d'instance que l'environnement doit
   réclamer (`BASE_ATTENDUE`) ; `[à vérifier]` à la mise en service que
   `/api/sante` donne `base_instance: "service"`. Vercel reste documenté en repli, non retenu ; l'hébergement
   interne est écarté. Constat du 18/09/2026 : service et base sur plans
   gratuits, donc phase d'essai (`MISE_EN_SERVICE` absente) ; `pg_dump`
   pendant l'essai, plans payants avant la mise en service.
5. **Rôle « pharmacien »** — tranché le 18/09/2026 (question 9, choix a) :
   pas de rôle distinct ; le visa du pharmacien responsable, la signature,
   l'annulation et la purge restent portés par tout code d'administration.
   `[à préciser]` la procédure interne réserve les codes d'administration au
   pharmacien responsable et à son suppléant ; un administrateur technique
   n'en détient pas.
6. **Règle des quatre yeux** — tranché le 18/09/2026 (question 12) : une
   question se valide par un autre code d'accès que son auteur courant
   (créateur ou dernier éditeur) ; la publication, le retrait et la
   modification d'un module publié sont réservés à l'administration. Réserve :
   deux codes distincts ne font pas deux personnes si des codes sont partagés,
   `[à préciser]` dans la procédure interne (un code par tuteur). Amendé le
   23/09/2026, à la demande : un code d'administration valide aussi les
   questions qu'il a écrites, validation tracée (`valide_par_auteur`,
   journal) ; le tutorat reste aux quatre yeux. `[à préciser]` la même
   exception pour un code de tutorat détenu par un pharmacien : le site
   connaît des rôles, pas des métiers.
7. **Accès au site et aux documents déposés** — tranché le 18/09/2026
   (question 13, choix b puis c) : tout le site est derrière un code de rôle
   dès qu'une base est configurée, les documents déposés compris ; seules la
   connexion, la page Données personnelles et la page de santé restent
   publiques. `[à préciser]` un store Blob, aux adresses publiques, est exclu
   tant que cette règle vaut ; `[à préciser]` un code de poste par agent ou
   par poste de travail (la procédure interne tranche).
8. **Hachage des adresses pour le limiteur de connexion** (5 échecs → 15 min,
   doublement) : `[à préciser]` seuils acceptés ?
9. **Sauvegarde** : sauvegardes de Supabase sur le plan Pro `[à vérifier]`
   (quotidiennes, rétention), aucune sur le plan gratuit `[à vérifier]` ;
   `pg_dump` par le pooler de session conservé dans l'établissement
   (`docs/DEPLOIEMENT.md`) ; tranché le 19/09/2026 (question 32) : la
   pièce de référence est le rapport visé classé au dossier d'habilitation,
   non la base ; la sauvegarde protège la continuité du service et la
   traçabilité d'ensemble. Régime : sauvegardes quotidiennes du plan Pro plus
   un `pg_dump` avant chaque mise en service, essai de restauration annuel en
   plus de celui qui précède le premier rapport réel. `[à préciser]`
   responsable du dépôt et support de conservation.

## B. Barèmes et règles d'évaluation

10. **Barème QIM** — tranché le 19/09/2026 (questions 34 et 35) : le barème
    des quiz de Flore, par défaut. Chaque proposition juste rapporte sa part
    (1/n), chaque proposition fausse la retire, **« je ne sais pas »** ne
    rapporte ni ne retire rien ; plancher 0, plafond 1. Une proposition
    laissée de côté vaut « je ne sais pas », mais reste une discordance : la
    question n'est pas juste, et une éliminatoire échoue. Réglable depuis
    `/admin/bareme`, avec les mêmes champs que les deux autres formats.
11. **Barème du schéma à compléter** — tranché le 19/09/2026 (question 34) :
    la même règle que les deux autres formats, légende par légende — juste
    +1/n, fausse −1/n, vide 0, plancher 0, plafond 1. Réglable avec les mêmes
    six champs ; le mode tout ou rien reste disponible.
12. **Éliminatoire sur un schéma** — tranché le 18/09/2026 (question 17,
    choix a) : toute légende fausse *ou vide* rend le critère non acquis ;
    règle fixe, non réglable (choix c écarté).
13. **Présentation des QIM** : Vrai/Faux par proposition (défaut) ou cases à
    cocher — à trancher avec les préparateurs (hérité).
14. **Mode entraînement** — tranché le 18/09/2026 (question 18, choix c) :
    conservé avant l'évaluation, mais les questions marquées **réservées à
    l'évaluation** n'y sont jamais posées, ni dans le tirage Découverte ; les
    tirages Habilitation et Complet les prennent en priorité, et le serveur
    refuse un tirage non conforme. `[à préciser]` par critère, le nombre de
    questions à réserver pour que le tirage en contienne une part utile
    (travail de rédaction).
15. **Tirages** : Découverte 5, Habilitation 10 (toutes éliminatoires
    incluses), Complet — tailles par défaut, **réglables** depuis
    `/admin/bareme`, le tirage d'habilitation ne descendant pas sous le
    minimum de questions ; `[à préciser]` tailles à retenir.
16. **Schéma, mode de réponse par défaut** : `[à préciser]` écrire (défaut) ou
    choisir dans la liste mélangée.

## C. Banque de questions et modules

17. **Statut à l'import** — clos par conséquence de la question 12
    (18/09/2026) : toute question importée entre « à vérifier », même avec
    corrigé complet, car la validation exige un second code d'accès et aucun
    n'est intervenu à l'import.
18. **Rédaction des modules** (les 56 textes restants) — tranché le
    18/09/2026 (question 10, choix a) : dans le code, par le pharmacien
    responsable ; aucun éditeur de texte en base. En complément, modules
    déposés depuis `/admin/modules` (présentation courte, profils, seuil,
    questions et documents rattachés). Publication, retrait et modification
    d'un module publié réservés à l'administration (question 12, point 6) ;
    `[à préciser]` un module déposé rattaché à un
    critère de la fiche s'ajoute à l'emplacement du critère sans le
    remplacer (choix posé).
19. **Marquage « O » des critères obligatoires** et **correspondance blocs ↔
    niveaux** — deux arbitrages hérités, toujours en attente.
20. **Axe « poste de travail »** : la fiche raisonne en filières et niveaux ;
    `[à préciser]` fournir des postes (isolateur A/B, préparatoire, réception…)
    ou rester en filières.
21. **Données locales des modules B1-01 et B1-04** : classes ISO local par
    local, composition des sas, fréquence de changement des gants, emplacement
    du kit de déversement, circuit de déclaration — `[à préciser]` (hérité).
22. **Procédures internes à rattacher** : CHD-FT1647, CHD-FT1645, CHD-FT482,
    PHAR-FT160, DSN-FT001… (hérité) — via l'écran Documents.
23. **Signalements anonymes** : depuis la question 13 (choix c), tout le
    site exige une session par code, un signalement provient donc toujours
    d'une session (au moins un code de poste) ; son contenu reste anonyme
    (motif fermé, note libre, aucun identifiant d'agent). Tranché le
    18/09/2026 (question 30, choix a) : **conservé ainsi**, tout code peut
    signaler — le poste est la principale source de retour sur la banque. Un
    signalement ouvert sur une question du tirage verrouille toujours les
    visas ; si un apprenant en usait pour retarder le visa de son propre
    rapport, le choix c (seul un signalement du tutorat verrouille) est la
    réponse mesurée, en réserve.

## D. Rapports enregistrés (si mode nominatif)

24. **Numérotation** `RAP-AAAA-NNNN` avec une séquence globale (non remise à
    zéro chaque année) — tranché le 19/09/2026 (question 31, choix a) :
    conservée. Un numéro identifie une pièce et n'en désigne jamais deux ; il
    ne compte pas la production de l'année, et `RAP-2027-0123` peut suivre
    `RAP-2026-0122`. Une remise à zéro annuelle ne se poserait qu'avant la
    mise en service.
25. **Purge** — tranché le 18/09/2026 (question 5, choix d) : manuelle par
    l'administrateur, jamais automatique ; seuls les rapports clos ou annulés
    sont purgeables, confirmation par recopie du numéro ou du mot PURGER,
    numéros consignés au journal.
26. **Logos** — tranché le 18/09/2026 (question 20, choix c) : incorporés en
    data URI dans chaque rendu du rapport, téléchargé par l'apprenant, imprimé
    depuis l'administration ou archivé dans le paquet ; le fichier reste
    lisible sans le site. À défaut de lecture, l'adresse du fichier sert.
    Logo de l'unité : **clos le 19/09/2026** (question 41, choix a), qui
    revient sur la question 24, choix b du 18/09/2026. L'emblème sert
    l'en-tête du site, l'en-tête du rapport A4 et l'icône d'onglet, tout de
    suite et non à la mise en service : l'empreinte SHA-256 ne couvre pas les
    logos, donc aucun rapport déjà émis n'est invalidé, et le repère de
    version est l'étiquette `vN` de la mise en service. Rien à reprendre sur
    la liste de mise en service, point 5.
27. **Sessions** — tranché le 18/09/2026 (question 16, choix b) : douze heures
    au plus, liées à leur code d'accès ; révoquer ou supprimer le code ferme
    ses sessions à la requête suivante, réactiver ne rouvre pas celles
    d'avant. Pas d'interrupteur global « fermer toutes les sessions » (choix c
    écarté) ; changer `AUTH_SECRET` en tient lieu.
31. **Paramètres de la décision** (`lib/decision.ts`) — **réglables** depuis
    `/admin/bareme` (question 10) : largeur de la bande de garde égale au
    poids d'une question du tirage (défaut ; 70 à 89 % pour un seuil de 80 %
    sur dix questions), ou une demi-question, ou une largeur fixe en points ;
    minimum de questions pour conclure (défaut 10) ; seuil de réussite par
    défaut (80 %) et seuil par module. `[à préciser]` les valeurs à retenir ;
    chaque résultat scellé garde le barème de son époque.
32. **Exclusions** — tranché le 18/09/2026 (question 19, choix b) : une
    question retirée de la banque après signalement est exclue du calcul, les
    exclusions étant fixées au premier acte de décision (arbitrage ou visa du
    tuteur) et jamais modifiées ensuite. Un retrait postérieur est signalé au
    pharmacien avant son visa et sur le rapport, avec la date et le score
    qu'aurait donné l'exclusion, à titre indicatif ; il ne bloque pas le visa
    (choix c écarté), le pharmacien vise ou annule en connaissance de cause.
33. **Arbitrage et visas** — tranché le 18/09/2026 (question 14, choix a) :
    la règle des quatre yeux du point 6 n'est pas étendue à l'arbitrage ni
    aux visas. Le site laisse un code d'administration, qui satisfait aussi
    l'exigence « tutorat », arbitrer, viser comme tuteur puis viser comme
    pharmacien le même rapport ; le rapport imprime le profil et le libellé
    du code de chaque acte. `[à préciser]` la procédure interne exige deux
    personnes pour les deux visas, le site ne le garantissant pas.
    Motif d'arbitrage tranché le 18/09/2026 (question 26, choix a) : **texte
    libre** obligatoire, de 10 à 1 000 caractères, ni liste fermée ni
    nomenclature. `[à préciser]` la procédure interne doit interdire d'y
    écrire un nom : le champ est libre, le dispositif est pseudonymisé, et
    aucun contrôle technique ne sait reconnaître un nom.
34. **Signature** : une image par code d'accès admin, réduite à 600 px de large
    par le navigateur (comme dans la console), conservée en base et non sur le
    poste ; donnée personnelle de plus à déclarer. Tranché le 18/09/2026
    (question 25, choix a) : **une seule image de signature**, celle du
    pharmacien responsable. Le visa du tuteur reste une mention en toutes
    lettres ; aucune image n'est collectée pour les tuteurs, une donnée
    personnelle de moins. Ajoutable plus tard sans rien défaire.
35. **Fichiers d'archivage** : CSV au séparateur « ; », UTF-8 avec marque
    d'ordre, dates lisibles en heure de Paris ; JSON complet ; zip sans
    compression. Destination tranchée le 19/09/2026 (question 33, choix b) :
    le paquet se classe au dossier d'habilitation, en GED ou sur le réseau,
    avec le rapport A4 — le dossier devient autonome et l'empreinte reste
    vérifiable sans la base. `[à préciser]` si la GED impose un format autre
    que le zip, ou refuse les fichiers non indexables.
36. **Identifiants d'agents** (question 6, choix a) : format `AG-NNN` généré
    par le site sur une séquence globale, jamais saisi ni réattribué ; clôture
    sans suppression ; créés et clos par un tuteur ou l'administrateur,
    tranché le 18/09/2026 (question 27, choix a) : réserver ces actes au
    pharmacien n'aurait rien protégé, le tuteur devant déjà savoir qui est
    l'agent pour viser son rapport ; la correspondance n'est donc pas connue
    du seul pharmacien. Fonction de l'agent tranchée le 18/09/2026
    (question 29, choix a) : portée à l'édition seulement, comme le nom, hors
    sceau et jamais enregistrée (champ « Fonction (facultatif) » du
    formulaire d'édition, ligne « Fonction et unité » du rapport). Une liste
    fermée en base (choix b) reste ouverte si la procédure exige que la
    qualité de l'évalué soit scellée : donnée personnelle de plus, anonymat
    rétréci dans une petite équipe, à porter au registre. Le nom porté à l'édition n'est pas couvert par le sceau : le
    lien identifiant ↔ personne repose sur la correspondance tenue hors du
    site, tranchée le 18/09/2026 (question 28, choix a) : un fichier du
    pharmacien responsable sur le réseau de l'établissement, dossier à droits
    restreints, lisible par les tuteurs qui visent, conservé et détruit avec
    le dossier d'habilitation. `[à préciser]` chemin, droits et qui les
    attribue. Modèle du fichier fourni le 28/09/2026 (question 83, choix a) :
    `docs/modeles/table-correspondance-agents.xlsx`.

## F. Parcours de formation (transposition du Lecteur QIM · QCM)

37. **Progression persistante** — tranché le 18/09/2026 (question 11,
    choix c) : conservée en base sous l'identifiant d'agent, sur rattachement
    de l'agent par son identifiant et un code personnel (4 à 8 chiffres,
    choisi par lui, haché ; réinitialisable par un tuteur : choix posé).
    Durée — tranché le 18/09/2026 (question 15, choix a) : aucune purge
    automatique ; purge manuelle par l'administrateur depuis Personnel, à la
    demande de l'agent ou à son départ, la clôture de l'identifiant ne
    l'entraînant pas ; `[à vérifier]` par le DPO que ce critère de durée
    suffit au registre. Restent : `[à vérifier]` par le DPO
    la nouvelle catégorie de données (`docs/RGPD.md`) et l'information des
    agents ; `[à préciser]` si un tuteur peut rattacher un agent à sa place
    (non : l'agent seul connaît son code) ; `[à préciser]` courbes
    d'évolution et historique par question (données présentes, affichage non
    fait).
38. **Évaluation transversale** (« session mixte » du site de Flore) : non
    transposée, un rapport couvrant un critère et un seul. `[à préciser]` si
    un tirage sur plusieurs critères est voulu pour l'entraînement seulement.

## E. Présentation

28. **Mode sombre** : décision antérieure « plus tard » (hérité).
29. **Imagerie des modules** (photo d'habillage au sas, schéma de cascade de
    pression) : à produire en interne (hérité).
30. **PandaSuite** : la page de référence n'était pas accessible depuis
    l'environnement ; les fonctions ont été relevées sur les pages indexées.
    `[à préciser]` fonctions attendues qui manqueraient : embranchements de
    scénario, vidéo interactive, export SCORM.

39. **Tutoriel d'usage du site** (soulevé le 19/09/2026 avec la question 37) :
    il n'en existe aucun. `/reperes` explique le **dispositif d'habilitation**,
    pas le maniement de l'outil. `[à préciser]` destinataire (poste, tutorat,
    les deux) et contenu attendu : première connexion, passation d'une
    évaluation, dépôt d'une question, visa d'un rapport. Tant que rien n'est
    précisé, aucune page « tuto » n'est écrite — un tutoriel inventé serait
    faux dès la première capture.

40. **Accès rapide — deux points laissés ouverts à la construction** (paquet A,
    21/09/2026 ; détail au § 9.3 de `docs/ACCES-RAPIDE.md`).
    `[à préciser]` le raccourci `⌘K` / `Ctrl+K` entre-t-il en conflit avec un
    usage établi des postes du CHD ? Le hamburger et la touche `/` ouvrent le
    même panneau : le raccourci n'est pas une condition d'usage, il se retire
    en une ligne s'il gêne.
    `[à préciser]` **fréquence réelle des tâches.** L'ordre des quatre items de
    la file d'attente est un classement raisonné, pas une mesure. Une semaine
    de `/admin/journal`, qui enregistre déjà les actions par rôle, le
    confirmerait ou le corrigerait. L'ordre reste **invariant** dans
    l'intervalle : le réordonner au fil de l'usage détruirait la mémoire
    spatiale qui fait tout le gain de vitesse (Mitchell & Shneiderman 1989).

41. **Suppression de son propre code d'administration** — tranché le
    21/09/2026 : le code de la session en cours ne se supprime pas. Refus
    côté serveur avant toute confirmation, contrôle affiché mais inactif avec
    son motif. Pour supprimer ce code-là, ouvrir une session avec un autre
    code d'administration. La variante « refuser seulement le dernier
    administrateur actif » a été écartée : elle laisse le verrouillage
    possible dès qu'un second code admin existe mais n'est plus détenu par
    personne.

42. **Révocation de son propre code** — tranché le 21/09/2026 (choix a) :
    soumise à la même confirmation par code que la suppression, sans être
    interdite. Révoquer le code d'un autre reste d'un clic. Corrigé au
    passage : l'action de bascule ne revérifiait pas le rôle de la cible.

43. **Visibilité du dépôt** — tranché le 22/09/2026 (choix a) : le dépôt passe
    en privé avant d'accueillir le contenu des portfolios de l'unité (85
    références de documents qualité, numéros de poste, boîtes aux lettres du
    service, itinéraire d'accès à la zone de production, effectifs, horaires).
    Le geste appartient au titulaire du dépôt ; aucun outil de la session ne
    change une visibilité. `[à vérifier]` la connexion Render survit-elle au
    changement sans réautorisation de l'accès GitHub.

44. **Axe métier** — tranché le 22/09/2026 (choix c) : un vivier unique de
    critères, chacun portant les métiers auxquels il s'applique et, par
    métier, son niveau, son caractère obligatoire et le libellé de sa fiche
    d'origine. Un même texte de formation sert les quatre métiers. Le
    détail et les contre-arguments sont dans `DECISIONS.md`.

45. **Bloc « Encadrement et référent »** — tranché le 22/09/2026 (choix b) :
    ramené au seul critère que les fiches portent, la participation à la
    formation d'au moins un préparateur. Les cinq autres ne figuraient dans
    aucune des quatre fiches officielles, et l'un faisait doublon avec B3-09.
    Le reste de ce qu'exige le niveau référent (100 % des critères
    inférieurs, ancienneté) est une condition d'éligibilité, pas un critère
    évaluable : une ancienneté ne se mesure pas par QCM. 58 critères → 53.

46. **Codes de niveaux qui se répètent d'un métier à l'autre** — ouvert le
    22/09/2026, conséquence du choix c en question 44 ; tranché le
    23/09/2026 (choix a) : préfixe sur les seuls nouveaux métiers — `PH-`
    pharmacien/interne, `AP-` aide en pharmacie, `AE-` agent d'entretien —,
    le préparateur gardant `N1a` à `N3`. Rien d'existant n'est renommé.
    Écartés : le préfixe partout, qui renommait les codes déjà cités
    (codes d'accès, modules, réglages, documents, prérequis) quand les
    rapports scellés garderaient l'ancien ; les mêmes codes dans chaque
    métier, qui obligeait chaque rattachement à porter aussi le métier.
    Détail dans `DECISIONS.md`.

193. **Pictogramme des vignettes de module sans illustration** — posée le
    11/12/2026, relevée à la réalisation de la question 175.

    Le jeu de pictogrammes de la question 77 n'a pas de thème par module :
    la réalisation de la question 175 a mis le pictogramme « Modules »
    (couches) sur toutes les vignettes sans illustration ; le code du
    module n'est jamais affiché.
    - **a (recommandé)** : Garder « Modules » partout ; le titre et la
      pastille d'état distinguent les modules, l'illustration propre vient
      avec la banque. Contre : grille répétitive tant que les
      illustrations manquent.
    - **b** : Code court du module dans un médaillon. Contre : code
      technique, texte en plus.
    - **c** : Un pictogramme par thème, à dessiner. Contre : nouveau jeu à
      créer et à faire valider pour un état transitoire.

    Tranchée le 11/12/2026 (choix a, réponse « À »). Rien à réaliser : la
    réalisation de la question 175 est conservée telle quelle.

192. **Menu à 320 px : l'interrupteur « Vue apprenant » recouvre la croix
    de fermeture** — posée le 10/12/2026, relevée à la relecture des
    captures de la question 167 (hors audit).

    En-tête du tiroir à 320 px : libellé sur deux lignes, interrupteur
    posé sur la croix ×. Administration, et tuteur en formation pour la
    variante « En formation ».
    - **a (recommandé)** : Sur écran étroit, l'interrupteur passe sur sa
      propre ligne sous « Accès rapide », au-dessus de la recherche,
      pleine largeur (libellé à gauche, curseur à droite, cible 44 px) ;
      la croix garde seule le coin. Contre : environ 44 px de plus.
    - **b** : Curseur sans libellé visible sur écran étroit. Contre : un
      curseur sans mot ne dit pas qu'il change la session.
    - **c** : Laisser. Contre : croix masquée.

    Tranchée le 11/12/2026 (choix a, réponse « À »). Réalisée le 11/12/2026.

191. **Couleurs dérivées hors palette** — posée le 10/12/2026, audit de
    design (D24).

    Charte, p. 10 : primaires « déclinées en modifiant l'opacité ». Le site
    emploie aussi `#b41f4d` (sur-titres, « important »), `#003f65`
    (survol) et des couleurs d'état `#1f6b45`, `#8a5a00`, `#99271f`. Motif :
    le rose de la charte `#e82a63` fait 4,25:1 sur blanc, sous l'AA de
    4,5:1 pour un texte de moins de 24 px ; `#b41f4d` 6,47:1 ; `#005586`
    7,94:1 (recalculés). La charte ne dit rien des couleurs d'état
    `[à vérifier]`.
    - **a (recommandé)** : Foncés gardés pour le petit texte, soumis à la
      communication comme « déclinaisons accessibles » ; rose de la charte
      pur pour aplats, filets et texte de 24 px et plus. Contre : deux
      roses à l'écran.
    - **b** : Rose de la charte seul ; petit texte rose en bleu. Contre :
      sur-titres sans rose.
    - **c** : Rose de la charte partout. Contre : échec AA à 14 px.

    Tranchée le même jour (choix a, réponse « À »). Réalisée le 11/12/2026 ; soumission
    des déclinaisons à la communication (action du demandeur).

190. **Sur-titres et intitulés en chasse fixe** — posée le 10/12/2026,
    audit de design (D23).

    Sur-titres de page, titres du tiroir, fil d'habilitation, étiquettes
    de format du quiz, et sur-titre, référence et date du rapport en
    `ui-monospace` 14 px, capitales espacées, `#b41f4d`. La charte (p. 8
    et 9) ne connaît que Gilroy et Aptos.
    - **a (recommandé)** : Police du corps (Aptos ou Inter), 14 px,
      semi-gras, capitales légèrement espacées ; chasse fixe réservée à ce
      qui se recopie (AG-001, RAP-…, empreinte, codes d'accès). Contre :
      perte d'une signature visuelle ; tous les écrans changent d'aspect.
    - **b** : Chasse fixe en casse normale. Contre : écart maintenu.
    - **c** : Laisser. Contre : typographie la plus visible hors charte.

    Tranchée le même jour (choix a, réponse « À »). Réalisée le 11/12/2026.

189. **Police : Aptos peu probable dans le navigateur, rapport sans police
    embarquée** — posée le 10/12/2026, audit de design (D22).

    Charte : Gilroy pour la communication (p. 8), Aptos pour la
    bureautique (p. 9). Pile du site « Aptos, Inter, … », Inter servie par
    le site (décision du 23/09/2026). Aptos, police « cloud » de
    Microsoft 365, n'est sans doute pas vue du navigateur
    `[à vérifier sur un poste : document.fonts.check("16px Aptos")]`. Le
    rapport (`lib/rapport.ts`) n'a aucun `@font-face` : sur un poste sans
    Aptos ni Inter, il s'imprime en police système et sa mise en page,
    mesurée en Inter, peut bouger.
    - **a (recommandé)** : Le rapport embarque Inter latin
      (`inter-latin-wght-normal.woff2`, 48 Ko, ≈ 65 Ko en `data:`, toutes
      graisses), comme les logos (question 20) ; Aptos garde la tête de
      pile. Contre : ≈ 65 Ko par rapport et par paquet d'archivage ; Inter
      n'est pas une police de la charte.
    - **b** : Vérifier Aptos sur un poste d'abord. Contre : mise en page
      dépendante du poste.
    - **c** : Licence web Gilroy `[à vérifier]`. Contre : coût, délai,
      deux polices.

    Tranchée le même jour (choix a, réponse « À »). Réalisée le 11/12/2026.

188. **Rapport imprimé : bloc adresse et éléments d'identité** — posée le
    10/12/2026, audit de design (D21).

    Charte, p. 14 à 17 : « CHD Vendée » et adresse en pied, Aptos 9 pt
    bleu, plus une barre de couleur selon le modèle. Le rapport n'a qu'un
    filet rose sous l'en-tête et un pied gris (statut, numéro, empreinte).
    - **a (recommandé)** : Ligne d'adresse bleue 9 pt en pied de chaque
      page, sans barre pleine. Contre : une ligne de plus par page
      (question 177).
    - **b** : Adresse et barre verticale rose et bleue. Contre : encre ;
      barre rognée par les imprimantes `[à vérifier]`.
    - **c** : Laisser : le rapport est un enregistrement qualité, pas un
      courrier. Contre : seul support imprimé sans l'adresse.

    Tranchée le même jour (choix c, réponse « C »). Rien à réaliser : le
    pied du rapport reste tel quel.

187. **Logo de l'établissement (CHD Vendée) absent** — posée le
    10/12/2026, audit de design (D20).

    Charte : « Chaque établissement apposera son propre logo » (p. 7),
    « positionné en haut à droite » (p. 14 à 17). Site et rapport portent
    à droite le monogramme « P » ; « CHD Vendée » en texte seulement. Aucun
    fichier de logo CHD disponible : à demander à la Direction de la
    communication.
    - **a (recommandé)** : Logo CHD en haut à droite du rapport (page 1) et
      de l'en-tête du site ; monogramme « P » dessous. En attendant le
      fichier, emplacement prêt avec le texte « CHD Vendée », sans
      imitation du logo. Contre : en-tête plus chargé ; dépend d'un
      fichier externe ; revient sur la question 41.
    - **b** : Rapport imprimé seulement. Contre : écran et papier
      divergent.
    - **c** : Faire valider l'en-tête actuel. Contre : écart maintenu.

    Tranchée le même jour (choix a, réponse « À »). Réalisée le 11/12/2026 ; fichier
    du logo CHD à obtenir auprès de la communication (action du
    demandeur).

186. **Logo Hôpitaux de Vendée sous le minimum de la charte** — posée le
    10/12/2026, audit de design (D19).

    Charte (oct. 2025) : « Taille minimum du logo : 21x10 mm » (p. 12),
    « au moins 5 mm d'espace blanc autour de lui » (p. 13). Mesures :
    rapport page 1, 6,9 mm de haut et 3,2 mm de blanc ; en-tête d'annexe
    5,8 mm (question 163) ; écran 7 à 8 mm CSS. `[à vérifier]` : 21 × 10
    ne suit pas les proportions du fichier (2,6:1) ; lu comme « au moins
    10 mm de haut », à confirmer par la communication.
    - **a (recommandé)** : Rapport imprimé à 10 mm de haut (≈ 38 px) en
      page 1 et en annexe, 5 mm de blanc autour ; écran inchangé tant que
      la communication n'a pas dit que la règle vaut pour l'écran.
      Contre : en-tête d'annexe ≈ 27 → 40 px ; bandeau de page 1 plus
      haut, en tension avec la question 177 ; revient sur la 163.
    - **b** : Page 1 seulement. Contre : annexes sous le minimum.
    - **c** : Attendre l'avis de la communication. Contre : le rapport
      circule sous le minimum.

    Tranchée le même jour (choix a, réponse « À »). Réalisée le 11/12/2026.

185. **Journal : codes et JSON bruts** — posée le 10/12/2026, audit de
    design (D18).

    Actions « progression:code-defini » (tronqué), « creation-code » ;
    cibles « agent:AG-020 », « acces:3 » ; détails en JSON brut ; mots
    coupés dès 1366 px. Administration seulement
    (`app/admin/journal/page.tsx`).
    - **a (recommandé)** : Action en mots (« Code personnel défini »), code
      technique en légende pour la recherche ; cible lisible (« AG-020 ») ;
      détails en liste « clé : valeur » dans un repli. Contre : une table
      de libellés à tenir par action.
    - **b** : Action et cible insécables, détails repliés. Contre : jargon
      gardé.
    - **c** : Laisser. Contre : l'auditeur lit du JSON.

    Tranchée le même jour (choix a, réponse « À »). Réalisée le 11/12/2026.

184. **États vides : cinq façons de dire « rien »** — posée le 10/12/2026,
    audit de design (D17).

    Base vide, administration : en-têtes de colonnes puis « Aucun
    rapport. » / « Aucun test. » ; « Aucun signalement. » hors carte ;
    Pilotage à 9 tuiles « 0 » ou « — » et graphiques vides. Seul l'agent
    sans module lit quoi faire (« voyez votre tuteur »).
    - **a (recommandé)** : Un composant « État vide » unique : une phrase
      d'une ligne, pourquoi c'est vide et quoi faire, lien s'il y a lieu ;
      en-têtes de tableau masqués sans ligne. Contre : une phrase par
      écran, à garder sur une ligne (question 123).
    - **b** : En-têtes masqués seulement. Contre : forme incohérente.
    - **c** : Laisser. Contre : vide ou panne, on ne sait pas.

    Tranchée le même jour (choix a, réponse « À »). Réalisée le 11/12/2026.

183. **« Rapports à viser » : trois nombres sous les mêmes mots** — posée le
    10/12/2026, audit de design (D16).

    Administration : accueil « 52 en attente », carte « À viser » 26, menu
    « À faire » « Rapports à viser 38 » et « Verdicts à arbitrer 14 ». Les
    chiffres sont justes (`lib/attente.ts`) : 26 attendent le visa du
    pharmacien ; 38 y ajoutent les 12 qui attendent celui du tuteur ;
    52 = 38 + 14. Les mots ne le disent pas.
    - **a (recommandé)** : Libellés qui disent ce qu'ils comptent :
      « À viser par le pharmacien : 26 » ; « Rapports à viser (tuteur et
      pharmacien) : 38 », la pastille courte restant « À viser » ;
      « 52 en attente d'un visa ou d'un arbitrage ». Contre : libellés
      plus longs.
    - **b** : « À faire » ne compte, pour l'administration, que le visa du
      pharmacien. Contre : les 12 en attente du tuteur y disparaissent.
    - **c** : Laisser. Contre : deux chiffres sous le même mot.

    Tranchée le même jour (choix a, réponse « À »). Réalisée le 11/12/2026.

182. **Accès rapide, « Aller à » : bandeaux lourds et espacés** — posée le
    10/12/2026, audit de design (D15).

    Bandeaux de groupe en capitales, graisse 800 ; 35 px de haut et 12 px
    d'écart sur poste, 44 et 14 px sur téléphone ; 2 px entre les liens.
    - **a (recommandé)** : 4 px entre bandeaux, casse normale, graisse 700.
      Contre : groupes un peu moins distincts des liens.
    - **b** : Écart seul. Contre : capitales lourdes gardées.
    - **c** : Laisser. Contre : tiroir haut.

    Tranchée le même jour (choix a, réponse « À »). Réalisée le 11/12/2026.

181. **« Mes résultats » de l'agent : doublons et tuiles empilées** —
    posée le 10/12/2026, audit de design (D14).

    À 390 px, 2 672 px de haut : « se détacher » trois fois, trois boutons
    de rapport en trois styles, quatre tuiles empilées, « 1 évaluation(s) ».
    - **a (recommandé)** : Un seul « Se détacher » (le bouton ; le repli
      « en partant » gardé seulement s'il dit autre chose) ; tuiles en
      2 × 2 sur téléphone ; pluriel accordé ; « Télécharger le rapport de
      session » en bouton secondaire sous les rapports. Contre : retouche
      de la question 127.
    - **b** : Pluriel et tuiles seulement. Contre : doublons gardés.
    - **c** : Laisser. Contre : page chargée.

    Tranchée le même jour (choix a, réponse « a »). Réalisée le 11/12/2026.

180. **Menu de l'agent : champ de recherche et « ⌘K » inutiles** — posée
    le 10/12/2026, audit de design (D13).

    Le tiroir de l'agent (4 entrées) garde « Rechercher un écran… », qui
    prend le focus sur poste ; « ⌘K » s'affiche sur téléphone. La question
    129 n'a retiré que la recherche de l'en-tête.
    - **a (recommandé)** : Pas de champ de recherche dans le tiroir du
      poste ; « ⌘K » masqué au pointeur tactile pour tous. Contre : plus de
      point d'entrée clavier, Tab suffit pour 4 entrées.
    - **b** : Seulement « ⌘K » masqué au doigt. Contre : un champ pour 4
      liens.
    - **c** : Laisser. Contre : une aide clavier sur écran tactile.

    Tranchée le même jour (choix a, réponse « a »). Prolonge la question
    129. Réalisée le 11/12/2026.

179. **Corrigé : le verdict « Critère non acquis » écrit en bleu** —
    posée le 10/12/2026, audit de design (D12).

    Le titre du verdict est en couleur de marque, acquis ou non ; seul le
    cadre est rouge (`app/globals.css:843`). Le rapport imprimé colore le
    verdict.
    - **a (recommandé)** : Couleur et pictogramme de l'état (vert, rouge,
      ambre), comme les pastilles (question 106). Contre : un titre rouge
      peut paraître sévère.
    - **b** : Titre bleu précédé de la pastille. Contre : deux indications.
    - **c** : Laisser. Contre : écran et rapport divergent.

    Tranchée le même jour (choix a, réponse « a »). Réalisée le 11/12/2026.

178. **Rythme vertical : de 2 à 74 px entre deux blocs** — posée le
    10/12/2026, audit de design (D11).

    À 1366 px : 57 puis 71 px sur l'accueil de l'agent, 57 puis 74 px sur
    celui de l'administration, 72 px sous le fil d'habilitation du
    réglage, mais 2 px entre deux cartes qui se touchent.
    - **a (recommandé)** : Un écart unique de 24 px entre blocs
      (`--ecart-bloc`), fil d'habilitation à 12 px de la page. Contre :
      écrans plus denses, tout le site à revoir à l'œil.
    - **b** : 12 px dans un groupe, 32 px entre groupes. Contre : groupes à
      décider écran par écran.
    - **c** : Laisser. Contre : environ 140 px perdus par écran.

    Tranchée le même jour (choix a, réponse « a »). Réalisée le 11/12/2026.

177. **Rapport de session à trois critères : visas seuls en page 2** —
    posée le 10/12/2026, audit de design (D10, point connu a).

    La page 1 demande 1 032 px pour 1 000 ; visas, note et pied partent
    seuls en page 2, remplie au quart et sans aucun en-tête (ni logo, ni
    titre, ni numéro), comme la page de repli du pire cas individuel.
    - **a (recommandé)** : Compacter la page 1 (cases de visa 40 → 30 px,
      légende sur 2 lignes, identification sur 1 ligne) ; au-delà de la
      marge, le dernier critère accompagne les visas en page 2, jamais les
      visas seuls ; toute page de repli reçoit l'en-tête d'une ligne de
      l'annexe. Contre : revient sur la question 111 ; case de signature
      de 8 mm, à vérifier à l'impression.
    - **b** : Page 2 « Visas » assumée, avec récapitulatif. Contre : deux
      pages avant les annexes.
    - **c** : Règle actuelle et en-tête sur les pages de repli. Contre :
      signature toujours séparée de la synthèse.

    Tranchée le même jour (choix a, réponse « a »). Réalisée le 11/12/2026 ; touche
    les questions 160 et 164.

176. **Mots coupés dans les tableaux** — posée le 10/12/2026, audit de
    design (D9, point connu b).

    `table.tableau td { overflow-wrap: anywhere; }` coupe entre deux lettres
    quelconques : « Mes résultats » de l'agent, fiche de l'agent, fiche d'un
    rapport (tableau des visas), Personnel, Journal.
    - **a (recommandé)** : La règle du lot 4 pour tous les tableaux :
      coupure entre les mots, dates, identifiants, numéros, statuts et
      verdicts insécables, cadre défilant ; `anywhere` réservé aux
      « Détails » du Journal. Contre : plus de défilement de côté sur
      téléphone.
    - **b** : Lignes en cartes sous 600 px. Contre : un gabarit par
      tableau.
    - **c** : Césure française. Contre : mots toujours coupés.

    Tranchée le même jour (choix a, réponse « a »). Réalisée le 11/12/2026.

175. **Accueil de l'agent : vignette vide sur 7 modules sur 13** — posée
    le 10/12/2026, audit de design (D8).

    Un module sans illustration montre un cercle de 72 px qui ne contient
    qu'un « · » (`components/GrilleModules.tsx:43`).
    - **a (recommandé)** : Pictogramme du thème (jeu de la question 77), à
      défaut le code du module. Contre : pictogramme répété.
    - **b** : Pas de vignette. Contre : grille irrégulière (question 109).
    - **c** : Laisser le point. Contre : cartes qui paraissent cassées.

    Tranchée le même jour (choix a, réponse « a »). Réalisée le 11/12/2026.

174. **Accueil de l'agent : les modules fermés noient les ouverts** —
    posée le 10/12/2026, audit de design (D7).

    Profil Chimiothérapie N1a : 13 modules, 2 ouverts. À 390 px, la
    première pastille est à 669 px (écran de 844) ; aucun module entier au
    premier écran.
    - **a (recommandé)** : Ouverts d'abord, dans l'ordre du parcours ;
      fermés dans un repli « Pas encore ouverts (N) », fermé par défaut.
      Contre : revient en partie sur la question 109.
    - **b** : Fermés en lignes compactes sans vignette. Contre : deux
      gabarits.
    - **c** : Deux colonnes dès 340 px. Contre : cartes serrées.

    Tranchée le même jour (choix a, réponse « a »). Réalisée le 11/12/2026.

173. **Pastille « À faire » qui ouvre un quiz fermé** — posée le
    10/12/2026, audit de design (D6).

    La pastille dit « À faire » dès une question validée (question 102) et
    mène au quiz (question 112), où « M'évaluer » peut être grisé (par
    exemple 9 questions validées pour 10 requises).
    - **a (recommandé)** : Banque insuffisante au niveau de l'agent :
      « Fermé · banque en cours », grisé, sans lien. Contre : revient sur la
      question 102 pour l'accueil de l'agent ; tirage calculé par module.
    - **b** : « À faire » mène alors au cours. Contre : deux comportements.
    - **c** : En l'état. Contre : un toucher pour rien.

    Tranchée le même jour (choix a, réponse « a »). Accueil de l'agent
    seulement ; coût serveur à mesurer. Réalisée le 11/12/2026.

172. **Réglage de l'évaluation : « M'évaluer » sous la ligne de
    flottaison** — posée le 10/12/2026, audit de design (D5).

    Le haut du bouton est à 1 044 px à 390 px (écran de 844), à 983 px à
    1024 px (écran de 900) ; le seuil est écrit trois fois au-dessus.
    - **a (recommandé)** : « M'évaluer » après la phrase de règles ; encart
      d'identité en une ligne sous le bouton ; phrase de seuil de l'en-tête
      retirée. Contre : l'identifiant vient après le bouton.
    - **b** : Pastilles sur une ligne, phrase de seuil retirée. Contre :
      gain de 120 px seulement.
    - **c** : Fil d'habilitation masqué. Contre : contraire à la question
      122.

    Tranchée le même jour (choix a, réponse « a »). Touche l'ordre de la
    question 115, pas son contenu. Réalisée le 11/12/2026.

171. **Barre de passation : un quart de l'écran de téléphone** — posée le
    10/12/2026, audit de design (D4).

    La barre fixe du quiz fait 215 px sur 844 (26 %) à 390 et 320 px ; la
    légende « tout ou rien » est répétée sous 9 questions sur 10.
    - **a (recommandé)** : Sous 600 px, une ligne : « 3 / 10 » et le bouton ;
      titre, pastilles et légende masqués à cette largeur. Contre : on ne
      voit plus quelles questions restent.
    - **b** : Sous 600 px, barre non fixe en fin de questionnaire. Contre :
      compteur absent pendant la lecture.
    - **c** : En l'état. Contre : un quart de l'écran pris.

    Tranchée le même jour (choix a, réponse « a »). Réalisée le 11/12/2026.

170. **Corrigé de l'agent : les actions tout en bas** — posée le
    10/12/2026, audit de design (D3).

    À 390 px, 10 questions dont 7 ratées : « Mes modules » commence à
    9 758 px sur 10 190 ; le verdict est à 538 px. « « Mes résultats » »
    se coupe avant son guillemet fermant.
    - **a (recommandé)** : Rangée d'actions reprise sous le verdict et les
      pastilles, gardée en bas. Contre : rangée en double.
    - **b** : Toutes les questions repliées. Contre : revient sur la
      question 117.
    - **c** : Barre fixe en bas. Contre : une deuxième barre fixe.

    Tranchée le même jour (choix a, réponse « a »). Réalisée le 11/12/2026, avec
    l'espace insécable avant le guillemet fermant.

169. **Logos recouverts par le bouton « Mode zone » à petite largeur** —
    posée le 10/12/2026, audit de design (D2).

    À 320 px, le bouton couvre 40 px sur 68 du logo des Hôpitaux de Vendée
    à la connexion (6 à 14 px une fois connecté) ; à 390 px, le mandala de
    l'unité. La charte demande 5 mm de blanc autour du logo (p. 13).
    - **a (recommandé)** : Sous 400 px, mandala masqué et bouton en icône.
      Contre : revient sur la question 130.
    - **b** : Sous 400 px, « Mode zone » dans l'accès rapide. Contre : un
      geste de plus.
    - **c** : En-tête sur deux lignes sous 400 px. Contre : 50 px de moins
      pour le contenu.

    Tranchée le même jour (réponse libre : « supprimer le mode zone »).
    Le mode zone est supprimé : bouton, réglage du poste, règles
    `html[data-zone]` et tests. Les cibles restent à 44 px sur écran
    tactile (question 139). Revient sur la question 130 et sur la
    décision A6. Conséquence acceptée : plus d'agrandissement pour le
    travail ganté en zone à atmosphère contrôlée. Réalisée le 11/12/2026.

168. **Accès rapide : libellé et détail qui se chevauchent** — posée le
    10/12/2026, audit de design (D1).

    Dans « Aller à », le détail ne rétrécit pas et le libellé passe
    dessous : chez l'agent, trois entrées sur quatre illisibles sur poste
    (« Repères » × « Dispositif, barème, questions », 44 px) ; « RGPD »
    chez le tutorat et l'administration (`app/globals.css:1661-1662`).
    - **a (recommandé)** : Le détail toujours sous le libellé, en 14 px
      gris. Contre : une ligne de plus par entrée.
    - **b** : Le détail quitte l'accès rapide et ne reste que dans le
      volet. Contre : sur téléphone, l'agent perd « Rapport et progression
      · AG-… ».
    - **c** : Détail coupé d'un « … ». Contre : « Dispo… » à 320 px.

    Tranchée le même jour (choix b, réponse « b »), contre la
    recommandation. Réalisée le 11/12/2026.

167. **Accès rapide : resserrer « À faire » sur écran tactile** — posée le
    10/12/2026, première question de la sous-session de design.

    Sur écran tactile, chaque ligne de « À faire » a 44 px de haut
    (question 139) et 4 px d'écart, pour un libellé d'une ligne de 14 px :
    environ 25 px de vide par ligne.
    - **a (recommandé)** : Lignes de 36 px sans écart pour « À faire » et
      « Aller à », mode zone à 52 px. Contre : revient en partie sur la
      question 139.
    - **b** : 44 px gardés, écart supprimé, filet fin entre les lignes.
      Contre : gain d'environ 4 px par ligne.
    - **c** : « À faire » en grille de pastilles sur deux colonnes, libellé
      court et compteur, 44 px gardés. Contre : libellés à raccourcir,
      lecture moins linéaire.

    Tranchée le même jour (choix c, réponse « c »), contre la
    recommandation. Sur écran tactile ou étroit, « À faire » devient une
    grille de pastilles sur deux colonnes, cibles de 44 px (52 px en mode
    zone) ; le nom lu garde le libellé entier. Réalisée le 11/12/2026.

166. **Sous-session « design du site » : quel périmètre ?** — posée le
    09/12/2026, à la demande d'une sous-session de design.

    - **a (recommandé)** : Nouvel audit de design de tout le site, rendu en
      questions validées une à une, puis réalisées par lots. Contre :
      plusieurs dizaines de questions avant tout changement visible.
    - **b** : Corriger seulement les deux points ouverts (visas du rapport
      de session en page 2, mots coupés à petite largeur). Contre : aucune
      vue d'ensemble.
    - **c** : Refonte de l'identité visuelle sur la charte des Hôpitaux de
      Vendée (octobre 2025). Contre : changement visible partout, à faire
      valider par la communication.

    Tranchée le 10/12/2026 (réponse libre : « l'ensemble de ces points,
    ainsi que commencer par revoir l'apparence du menu hamburger, trop
    d'espace entre les items du menu À faire »). Les trois volets : audit
    complet, deux points ouverts, conformité à la charte. On commence par
    l'espacement de « À faire » dans l'accès rapide.

165. **Rapports émis avant le lot 3 : statut sous la règle de la question
    158** — posée le 09/12/2026, confirmation d'un choix d'interprétation
    du lot 3.

    Les rapports antérieurs au lot 3 n'ont pas de statut scellé (colonne
    vide) : il est recalculé à l'affichage en comparant la date d'émission
    à `MISE_EN_SERVICE`.
    - **a (recommandé)** : Les anciens gardent la comparaison de dates.
      Contre : deux règles coexistent.
    - **b** : La règle 158 pour les anciens aussi. Contre : des rapports
      d'essai deviennent rétroactivement opposables.
    - **c** : Sceller une fois en base le statut des anciens. Contre :
      écriture dans la base de production, migration à valider.

    Tranchée le même jour (choix a, réponse « À »). Seules les nouvelles
    émissions suivent la question 158 ; un rapport à colonne vide garde la
    comparaison de sa date d'émission au jour de mise en service.

164. **Rapport de session : la ligne des questions réservées** — posée le
    09/12/2026, confirmation d'un choix d'interprétation du lot 3.

    Le rapport individuel donne en page 1 le nombre de réservées (et celles
    déjà vues) ; le rapport de session, à plusieurs critères, la renvoie en
    tête d'annexe.
    - **a (recommandé)** : En tête d'annexe. Contre : absente de la page 1.
    - **b** : En page 1, une ligne par critère. Contre : la page 1 s'allonge
      avec le nombre de critères.
    - **c** : En page 1 si une réservée a déjà été vue. Contre : une règle de
      plus, information incomplète.

    Tranchée le même jour (choix b, réponse « B »), contre la
    recommandation. Le rapport de session porte en page 1 la ligne des
    réservées de chaque critère ; la règle de repli du lot 3 s'applique si
    la page 1 déborde. À réaliser.

163. **Annexe du rapport : quels logos dans l'en-tête ?** — posée le
    09/12/2026, confirmation d'un choix d'interprétation du lot 3.

    L'en-tête d'une ligne des pages d'annexe porte le logo des Hôpitaux de
    Vendée (14 px) et celui de l'unité (22 px), sans le second logo
    d'unité.
    - **a (recommandé)** : Les deux logos réduits. Contre : 14 px, à valider
      sous la charte.
    - **b** : Les trois logos, comme en page 1. Contre : un en-tête plus
      haut sur chaque page d'annexe.
    - **c** : Aucun logo. Contre : une page isolée n'est plus identifiable.

    Tranchée le même jour (choix b, réponse « B »), contre la
    recommandation. Les trois logos de la page 1 reviennent dans l'en-tête
    de chaque page d'annexe, à une hauteur réduite commune. À réaliser.

162. **Annexe du rapport : le détail d'une question coupé entre deux
    pages ?** — posée le 09/12/2026, confirmation d'un choix
    d'interprétation du lot 3.

    Le lot 3 laisse un bloc de détail continuer sur la page suivante ; rien
    n'est tronqué, visas et empreinte jamais séparés.
    - **a (recommandé)** : Autoriser la coupure. Contre : une question à
      cheval sur deux pages.
    - **b** : L'interdire. Contre : des blancs et des pages de plus.
    - **c** : L'interdire pour les questions courtes. Contre : une règle de
      mise en page de plus.

    Tranchée le même jour (choix a, réponse « À »). Inchangé.

161. **Registre CSV et JSON du paquet : le statut essai / en service** —
    posée le 09/12/2026, confirmation d'un choix d'interprétation du lot 3.

    Depuis la question 136, le statut est scellé à l'émission et imprimé ;
    le registre CSV et le JSON du paquet ne le portent pas.
    - **b (recommandé)** : Une colonne « Statut » au CSV et un champ au
      JSON, lus sur la valeur scellée. Contre : format du CSV changé.
    - **a** : Inchangé. Contre : essais et preuves mêlés sans distinction.
    - **c** : Exclure les essais du CSV. Contre : la trace des essais quitte
      l'export.

    Tranchée le même jour (choix b, réponse « B »). À réaliser ; l'empreinte
    n'est pas touchée.

160. **Rapport imprimé : la note sous les visas** — posée le 09/12/2026,
    confirmation d'un choix d'interprétation du lot 3.

    Le lot 3 a retiré la note « Le visa du pharmacien responsable ne
    prononce pas l'habilitation : il accuse réception de la preuve de
    l'étape 2. L'habilitation finale se prononce au chapitre IV de la fiche
    d'habilitation. » ; restent la phrase de statut et l'objet « Réception
    de la preuve ».
    - **c (recommandé)** : Objet imprimé « Réception de la preuve, sans
      habilitation ». Contre : plus de 3 ou 4 mots (question 119).
    - **a** : Laisser retirée. Contre : rien à l'endroit de la signature.
    - **b** : Remettre la note entière. Contre : 30 mots sur une page 1
      pleine.

    Tranchée le même jour (choix b, réponse « B »), contre la
    recommandation. La note revient en entier sous les visas du rapport
    imprimé ; la règle de repli du lot 3 (rien n'est tronqué, visas et
    empreinte jamais séparés) s'applique. À réaliser.

159. **Rapport : la phrase d'explication du verdict** — posée le
    09/12/2026, confirmation d'un choix d'interprétation du lot 3.

    Le lot 3 n'imprime plus `expliquerVerdict` : la page 1 montre la bande
    de garde et nomme l'échec éliminatoire, l'annexe explique la bande au
    barème ; l'écran de résultat garde la phrase.
    - **a (recommandé)** : Ne plus l'imprimer. Contre : le lecteur relie
      lui-même score et bande.
    - **b** : La remettre en page 1. Contre : une page déjà pleine.
    - **c** : En tête de l'annexe. Contre : séparée du verdict.

    Tranchée le même jour (choix a, réponse « À »). Inchangé.

158. **Mise en service datée dans le futur : statut d'un rapport émis
    avant** — posée le 09/12/2026, confirmation d'un choix
    d'interprétation du lot 3.

    Le lot 3 (question 136) scelle « phase d'essai » sur un rapport émis
    avant la date de `MISE_EN_SERVICE`.
    - **a (recommandé)** : « Phase d'essai » jusqu'au jour J. Contre : une
      date trop tardive par erreur scelle « essai » des rapports réels.
    - **b** : Refuser l'émission tant que la date est à venir. Contre : plus
      d'essai réel avant la mise en service.
    - **c** : En service dès qu'une date est renseignée. Contre : des
      rapports d'essai auraient valeur opposable.

    Tranchée le même jour (choix c, réponse « C »), contre la
    recommandation. Dès que `MISE_EN_SERVICE` est renseignée, un rapport
    émis est scellé « en service », quelle que soit la date ; sans date, il
    reste « phase d'essai ». À réaliser. Conséquence acceptée : la phase
    d'essai se fait sans date renseignée ; renseigner la date vaut mise en
    service.

157. **Repères : le programme cliquable dans la vue de l'agent ?** — posée
    le 09/12/2026, confirmation d'un choix d'interprétation de la question
    142.

    Dans la vue de l'agent (mode test compris), les Repères montrent le
    programme complet sans lien vers les modules, avec un retour à
    l'accueil.
    - **a (recommandé)** : Sans liens. Contre : revenir à l'accueil pour
      ouvrir un module.
    - **b** : Liens vers ses seuls modules ouverts. Contre : deux chemins
      et un mélange de lignes.
    - **c** : Liens vers tous les modules. Contre : des refus sur les
      modules fermés.

    Tranchée le même jour (choix a, réponse « À »). Inchangé.

156. **Mode test : les documents de « Mes résultats »** — posée le
    09/12/2026, confirmation d'un choix d'interprétation de la question 142.

    En mode test, « Mes résultats » ne montre que les documents qualité du
    profil choisi au départ du test, comme pour un agent de ce profil.
    - **a (recommandé)** : Ceux du profil seuls. Contre : un autre profil
      demande un autre test.
    - **b** : Tous les documents. Contre : sur ce point, le mode test ne
      montre plus la vue de l'agent.
    - **c** : Aucun document. Contre : on ne vérifie plus que l'agent trouve
      les siens.

    Tranchée le même jour (choix b, réponse « B »), contre la
    recommandation. En mode test, « Mes résultats » montre tous les
    documents ; une session de poste réelle reste filtrée à son profil. À
    réaliser.

155. **Mode test sans filière ou sans niveau** — posée le 09/12/2026,
    confirmation d'un choix d'interprétation de la question 142.

    L'accueil du mode test montre alors le socle (les modules d'un code
    sans filière ni niveau) et un avis d'une ligne : terminer le test pour
    choisir un profil.
    - **a (recommandé)** : Garder socle et avis. Contre : une ligne de plus
      en mode test.
    - **b** : Exiger filière et niveau au départ du test. Contre : le cas
      réel d'un code sans profil ne se teste plus.
    - **c** : Le socle sans avis. Contre : une grille courte prise pour une
      anomalie.

    Tranchée le même jour (choix a, réponse « À »). Inchangé.

154. **Visite guidée corrigée : la remontrer aux agents qui l'ont vue ?** —
    posée le 09/12/2026, confirmation d'un choix d'interprétation du lot 2.

    Le lot 2 a corrigé quatre étapes de la visite du poste sans changer sa
    version : un agent qui l'a déjà vue ne la revoit pas.
    - **b (recommandé)** : Changer la version ; la visite corrigée revient
      une fois pour chaque agent. Contre : une interruption à la prochaine
      connexion.
    - **a** : Garder la version. Contre : les agents formés gardent
      l'ancienne visite, dont une phrase devenue fausse.
    - **c** : La remontrer à ceux qui l'ont vue avant le lot 2. Contre :
      la même population que b, avec du code de plus.

    Tranchée le même jour (choix b, réponse « B »). À réaliser.

153. **Retraits de la question 122 hors de la vue de l'agent** — posée le
    09/12/2026, confirmation d'un choix d'interprétation du lot 2.

    La question 122 retire la phrase d'habilitation de la barre de
    passation, de l'encart du module et de l'en-tête de l'évaluation ; le
    lot 2 l'applique à la vue de l'agent seule (mode test compris).
    - **a (recommandé)** : Vue de l'agent seule. Contre : la phrase reste
      trois fois de plus pour la gestion.
    - **b** : Retirer aussi pour la gestion. Contre : écrans de gestion
      changés sans demande.
    - **c** : Pour la gestion, retirer la seule variante de la barre de
      passation. Contre : une règle de plus.

    Tranchée le même jour (choix a, réponse « À »). Inchangé.

152. **Verdict d'échec : « Reprise du module puis nouveau tirage »** —
    posée le 09/12/2026, confirmation d'un choix d'interprétation du lot 2.

    Le corrigé de l'agent n'a plus de bouton « Nouveau tirage » ; la phrase
    vient de `lib/decision.ts` et n'est plus imprimée sur le rapport depuis
    le lot 3.
    - **b (recommandé)** : Dans la vue de l'agent seule, « Reprenez le
      module, puis repassez le quiz. », sans toucher `lib/decision.ts`.
      Contre : deux formulations de la même consigne.
    - **a** : Garder la phrase. Contre : « tirage » est un mot de gestion ;
      l'agent cherche un bouton disparu.
    - **c** : Changer `lib/decision.ts` pour tous. Contre : toucher le
      fichier protégé du verdict pour un libellé.

    Tranchée le même jour (choix b, réponse « B »). À réaliser.

151. **Accueil de l'agent : les modules du seul maintien** — posée le
    09/12/2026, confirmation d'un choix d'interprétation du lot 2.

    Pour un agent sans parcours ni programme à la carte, le lot 2 ajoute
    sur l'accueil, après l'intégration, les modules du seul maintien, faute
    d'autre liste.
    - **a (recommandé)** : Les garder, après l'intégration. Contre : grille
      plus longue en intégration.
    - **b** : Intégration seule. Contre : le maintien n'a plus d'accès
      visible sans parcours ni programme.
    - **c** : Un repli « Maintien » fermé. Contre : un repli et un geste de
      plus.

    Tranchée le même jour (choix a, réponse « À »). Inchangé.

150. **Code de poste relié : le code personnel encore demandé ?** — posée
    le 09/12/2026, confirmation d'un choix d'interprétation du lot 2.

    Le lot 2 a lu « rattache d'office » (question 99) comme « identifiant
    pris du code » : sous un code relié, le code personnel reste exigé,
    choisi la première fois.
    - **a (recommandé)** : Garder le code personnel exigé. Contre : un code
      de plus ; un oubli bloque l'agent jusqu'à réinitialisation.
    - **b** : Rattacher d'office, sans code personnel. Contre : quiconque
      connaît le code de poste agit sous l'identifiant de l'agent.
    - **c** : Code personnel au seul moment d'émettre le rapport. Contre :
      lectures et entraînements non garantis comme les siens.

    Tranchée le même jour (choix a, réponse « À »). Inchangé.

149. **Libellés du lot 4** — posée le 09/12/2026, à la relecture du lot 4.

    Accueil du pharmacien « Visas et résultats », onglet « Ancienneté » de
    Personnel, mention de stockage et de conservation en tête du Barème
    (sous-menu Paramétrage).
    - **a (recommandé)** : Garder les trois. Contre : « Visas et
      résultats » diffère du mot « Accueil » des autres rôles.
    - **b** : Renommer l'accueil du pharmacien en « Accueil ». Contre : le
      libellé n'annonce plus le nouveau contenu.
    - **c** : Renommer l'onglet « Ancienneté » en « Maintien ». Contre :
      « Maintien » désigne déjà des modules.

    Tranchée le même jour (choix b, réponse « B »). L'accueil du pharmacien
    s'appelle « Accueil » (titre de la page et menu) ; « Ancienneté » et la
    place de la mention dans le Barème restent. À réaliser après la
    question 143.

148. **« Il ne prononce pas l'habilitation » au visa du pharmacien** —
    posée le 09/12/2026, à la relecture du lot 4.

    Le lot 4 a retiré cette phrase de l'aide du visa du pharmacien (fiche
    d'un rapport), comme une notice. Elle dit la portée du geste au moment
    où le pharmacien clôt le rapport.
    - **a (recommandé)** : La remettre, en une ligne, près du bouton du visa
      du pharmacien. Contre : une ligne de texte de plus.
    - **b** : La laisser retirée. Contre : le pied de page n'est pas lu au
      moment du visa.
    - **c** : La remettre dans la seule confirmation du visa. Contre : une
      confirmation à ajouter s'il n'y en a pas.

    Tranchée le même jour (choix a, réponse « À »). La phrase revient, en
    une ligne, près du bouton du visa du pharmacien, pour les deux rôles. À
    réaliser après la question 143.

147. **Accueil du pharmacien : quels quatre chiffres ?** — posée le
    09/12/2026, à la relecture du lot 4.

    La question 113 fixe quatre chiffres sur 30 jours ; le lot 4 a retenu
    rapports émis, critères acquis (après arbitrage), score moyen, agents
    évalués.
    - **b (recommandé)** : Remplacer « Score moyen » par « Non acquis ».
      Contre : un chiffre négatif en tête, une reprise de plus.
    - **a** : Garder les quatre. Contre : la moyenne n'éclaire aucune
      décision et peut rassurer à tort.
    - **c** : Remplacer « Agents évalués » par « Non acquis ». Contre : on
      perd l'étendue.

    Tranchée le même jour (choix a, réponse « À »), contre la
    recommandation. Les quatre chiffres restent.

146. **Pilotage : liens chiffrés sous un filtre filière, niveau ou bloc** —
    posée le 09/12/2026, à la relecture du lot 4.

    « En attente d'un acte » donne trois liens chiffrés vers Rapports ;
    chaque chiffre est celui de la liste ouverte. Rapports n'a pas de filtre
    filière, niveau ni bloc : sous l'un d'eux, les liens comptent au-delà du
    périmètre du reste du Pilotage.
    - **a (recommandé)** : Sous ces filtres, les liens gardent leur cible
      mais perdent leur chiffre. Contre : il faut ouvrir la liste pour le
      nombre.
    - **b** : Ajouter filière, niveau et bloc aux filtres de Rapports.
      Contre : trois filtres de plus sur un écran qu'on allège.
    - **c** : Inchangé. Contre : des nombres incohérents entre eux sous un
      filtre.

    Tranchée le même jour (choix a, réponse « À »). Sous un filtre filière,
    niveau ou bloc, les trois liens « En attente d'un acte » s'affichent sans
    chiffre. À réaliser après la question 143.

145. **Grille : la case d'un rapport émis sans rattachement** — posée le
    09/12/2026, à la relecture du lot 4.

    Depuis la question 121, aucun nouveau test ne se fait sans
    rattachement ; restent les rapports émis avant, sans évaluation
    conservée sous l'identifiant. Le lot 4 montre le verdict brut du dernier
    rapport non annulé, avec « rapport émis ».
    - **a (recommandé)** : Garder ce verdict brut avec « rapport émis ».
      Contre : un rapport arbitré ensuite reste montré à son verdict brut.
    - **b** : Montrer le verdict retenu (après arbitrage). Contre : deux
      règles dans une même grille.
    - **c** : Une pastille neutre « rapport émis », sans verdict, qui ouvre
      le rapport. Contre : il faut ouvrir le rapport pour le résultat.

    Tranchée le même jour (choix a, réponse « A »). Inchangé.

144. **Notices supprimées : les redire dans les Repères ou la visite ?** —
    posée le 09/12/2026, à la relecture du lot 4.

    La question 123 prévoyait de redire ces explications dans les Repères
    ou la visite guidée ; le lot 4 ne l'a pas fait, la consigne étant de ne
    pas remplacer les notices. Depuis la question 143, le choix vaut aussi
    pour le tutorat.
    - **a (recommandé)** : Rien nulle part. Contre : un nouveau tuteur ou
      pharmacien n'a plus d'explication écrite ; il faut le former de vive
      voix.
    - **b** : Une rubrique courte « Écrans de gestion » dans les Repères,
      visible du tutorat et de l'administration seulement. Contre : du
      texte en plus, à tenir à jour.
    - **c** : Une étape par écran dans la visite guidée du tutorat et de
      l'administration. Contre : visite plus longue, peu relisible.

    Tranchée le même jour (choix a, réponse « À »). Les notices supprimées
    ne sont redites nulle part ; la formation des tuteurs et pharmaciens se
    fait de vive voix.

143. **Notices supprimées et liste des rapports paginée : aussi pour le
    tutorat ?** — posée le 09/12/2026, à la relecture du lot 4.

    Le lot 4 applique les questions 123 (notices supprimées) et 133 (liste
    des rapports paginée, filtres verdict et étape en base) à
    l'administration seule, au titre de la question 105. Le tutorat garde ses
    notices et sa liste des 300 rapports les plus récents, dont les filtres
    ne voient pas les plus anciens.
    - **a (recommandé)** : Garder l'administration seule. Contre : la liste
      du tutorat reste limitée aux 300 plus récents.
    - **b** : Étendre les deux au tutorat. Contre : les écrans du tutorat
      changent, à rebours de la question 105.
    - **c** : Pagination pour le tutorat, notices gardées. Contre : une règle
      mixte, à documenter à part.

    Tranchée le même jour (choix b, réponse « B »). Les notices retirées par
    la question 123 et la liste paginée de la question 133 valent aussi pour
    le tutorat. Le reste du chantier administration (questions 110, 113,
    118, 128, 132) reste à l'administration seule.

142. **Mode test : montrer exactement la vue de l'agent ?** — posée le
    09/12/2026, à la relecture du lot 2.

    Le lot 2 réserve la vue de l'agent (accueil en pastilles, réglage et
    corrigé réduits, « Mes résultats », menu réduit) à une session de poste
    hors mode test. Le mode test du tutorat et de l'administration garde les
    anciens écrans.
    - **a (recommandé)** : Le mode test bascule sur la vue de l'agent.
      Contre : en mode test, le tuteur perd l'accès direct au programme
      complet et aux boutons du corrigé ; il quitte le mode test pour les
      retrouver.
    - **b** : Garder l'état actuel. Contre : le tuteur valide un écran que
      l'agent ne verra jamais.
    - **c** : Un sélecteur « vue agent / vue complète » en mode test.
      Contre : un réglage et du code en plus, à rebours de la simplification.

    Tranchée le même jour (choix a, réponse « 142a »). Le mode test montre
    la vue de l'agent.

139. **Garde-fous automatiques : cibles et taille minimale** — posée le
    08/12/2026, trente-cinquième et dernière question de l'audit des quatre
    chantiers, chantier design ; suit les questions 116 et 126.

    Le balayage du 26/09 ne mesure ni les contrastes ni les cibles au-dessus
    de 24 px. package.json ne contient ni axe-core ni outil de contraste,
    seulement playwright : les contrastes restent mesurés à la main, sauf à
    ajouter une dépendance ou à écrire le calcul.
    - **a (recommandé)** : Ajouter au parcours de bout en bout un contrôle
      bloquant des cibles de 44 px au doigt (question 116) et du plancher de
      14 px (question 126) ; le contraste reste mesuré à la main. Contre :
      des tests plus longs, et des exceptions à tenir (graduations SVG,
      impression, liens dans une phrase).
    - **b** : Documenter les règles seulement, sans contrôle automatique.
      Contre : les régressions reviendront sans être vues.
    - **c** : Ne rien faire. Contre : rien n'empêche les défauts corrigés de
      revenir.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »).
    Contrôle bloquant des cibles de 44 px au doigt et du plancher de 14 px
    dans le parcours de bout en bout ; contraste mesuré à la main.

138. **Verre dépoli et fond animé : les retirer ou leur donner un repli** —
    posée le 08/12/2026, trente-quatrième question de l'audit des quatre
    chantiers, chantier design.

    La feuille compte environ 19 surfaces floutées (39 déclarations,
    préfixe -webkit- compris) et quatre formes floutées animées en fond
    (app/globals.css:192-240). Le texte tient l'AA sur le verre (6,09:1,
    calculé). La passation signale le coût sur les postes anciens et
    demande un repli opaque, qui n'existe toujours pas. Le repli opaque
    était le point 5 de la question 90, non retenu le 02/10. La question 89
    garde le verre dépoli clair « tel quel ».
    - **a (recommandé)** : Surfaces opaques (--surface) et fond uni (--fond)
      partout. Le fond animé est retiré, les ombres sont gardées. Contre :
      revient sur la question 89 et abandonne le langage visuel de la
      refonte de septembre.
    - **b** : Garder le verre, avec un repli opaque sous
      prefers-reduced-transparency et en mode zone. Contre : repropose le
      point 5 de la question 90, non retenu ; la prise en charge par Safari
      sur iPad est [à vérifier] ; un repli partiel change les contrastes, à
      remesurer.
    - **c** : Ne rien changer. Contre : le coût sur les postes anciens n'a
      jamais été mesuré.

    Tranchée le même jour (choix c, réponse « C »). Verre dépoli et fond
    animé gardés tels quels (question 89 maintenue).

137. **Étiquettes d'information : des rôles, une seule définition** —
    posée le 08/12/2026, trente-troisième question de l'audit des quatre
    chantiers, chantier design ; suit la question 106.

    .etiquette compte 11 variantes, définies à trois endroits (app/
    globals.css:452-484, 2342, 2792). « obligatoire » et « pharmacien » ont
    la même couleur. « poste » utilise une couleur écrite en dur, partagée
    avec le bouton de reprise. ok et site distinguent l'origine « base » ou
    « site ». attention marque aussi un signalement ou l'administrateur
    initial. Le parcours de bout en bout vérifie la couleur exacte des
    pastilles du corrigé et cible .etiquette--attention dans des sens sans
    rapport avec l'état.
    - **a (recommandé)** : Une définition regroupée et cinq rôles : neutre,
      important (obligatoire, éliminatoire), code, rôle, et corrigé
      (correct/incorrect, décision du 05/10, inchangé). Les variantes d'état
      passent à la pastille commune (question 106), appel par appel. ok et
      site restent pour l'origine base/site. Les capitales sont retirées.
      Contre : une soixantaine d'appels et des sélecteurs de bout en bout à
      reprendre, en gardant intacte la couleur vérifiée du corrigé.
    - **b** : Regrouper les trois définitions dispersées sans toucher aux
      variantes. Contre : onze signaux restent à apprendre, dont deux
      identiques pour deux sens.
    - **c** : Ne rien changer. Contre : les doublons et les couleurs écrites
      en dur restent.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Une
    définition et cinq rôles ; les états passent à la pastille commune ;
    capitales retirées ; corrigé inchangé.

136. **Statut d'essai lu au moment de la réimpression** — posée le
    08/12/2026, trente-deuxième question de l'audit des quatre chantiers,
    chantier rapports. Corrige un écart plutôt qu'il ne réduit le texte.

    Depuis le 02/10/2026, la procédure est scellée à l'émission. La mise en
    service, elle, est encore lue au rendu (app/admin/rapports/[id]/
    rendu.ts:50). Un rapport émis en phase d'essai et réimprimé après
    MISE_EN_SERVICE porte donc « Document qualité · en service depuis le
    … », contrairement à docs/DEPLOIEMENT.md:462-465, qui annonce que ces
    rapports restent marqués « phase d'essai ». La base est unique et peut
    être rétiquetée (question 23) : le cas peut se produire. La mention de
    preuve (lib/mention.ts) lit la même valeur.
    - **a (recommandé)** : Au rendu, comparer la date d'émission (heure de
      Paris) au jour de MISE_EN_SERVICE : un rapport émis avant garde
      « Phase d'essai — ne vaut pas preuve ». Même règle pour la mention de
      preuve. La durée de conservation reste celle du moment. Contre :
      repose sur une variable d'environnement modifiable après coup sans
      trace en base.
    - **b** : Sceller le statut (essai ou service) à l'émission, dans une
      colonne, comme la procédure. Contre : un changement de schéma (« fais-
      le dans la base » pour la production) ; les rapports déjà émis n'ont
      pas de valeur scellée : il faut une règle de repli pour eux.
    - **c** : Ne rien changer : la séparation par l'étiquette d'instance
      (question 23) suffit. Contre : la base reste unique et rétiquetable :
      la documentation promet un comportement que le code n'a pas.

    Tranchée le même jour (choix b, réponse « B »). Le statut (essai ou
    service) est scellé à l'émission dans une colonne, comme la procédure ;
    règle de repli pour les rapports déjà émis ; aucune écriture en
    production sans « fais-le dans la base ».

135. **Version du modèle et réimpression des rapports déjà émis** — posée
    le 08/12/2026, trente et unième question de l'audit des quatre
    chantiers, chantier rapports ; suit les questions 111 à 125.

    L'empreinte porte sur le résultat scellé et l'identifiant de l'agent,
    pas sur le rendu : une nouvelle mise en page n'invalide aucun rapport ni
    aucun visa. Mais le HTML est recalculé à chaque impression et à chaque
    paquet : une réimpression sortira au nouveau modèle, différente de la
    copie classée. La question 41 l'avait accepté pour le logo seul ; ici la
    présentation du contenu change aussi, ce qui rouvre la réserve de la
    question 24. Le JSON porte « rapport/2 » ; la codification du modèle
    reste ouverte.
    - **a (recommandé)** : Un seul rendu, le nouveau, pour tous les
      rapports. Une version de modèle propre au rendu, distincte de la
      version du JSON, est imprimée dans le pied (« modèle de rapport 2 »).
      Une réimpression sort à ce modèle, avec le même numéro, la même
      empreinte et les mêmes visas. Contre : la réimpression ne ressemble
      plus à la copie classée ; un paquet reproduit contient un HTML
      différent du paquet classé pour la même empreinte (question 33), ce
      que la procédure doit expliquer ; le numéro choisi peut entrer en
      conflit avec la codification encore ouverte.
    - **b** : Sceller le numéro de modèle à l'émission (nouvelle colonne) et
      garder l'ancien rendu pour les rapports émis avant. Contre : deux
      chemins de rendu à maintenir, le motif qui avait fait écarter le
      choix b de la question 20 ; une colonne en base.
    - **c** : Aucune mention de version sur le rapport ; le repère reste
      l'étiquette vN du dépôt (question 41). Contre : un auditeur voit deux
      présentations d'une même pièce sans rien qui les explique (réserve de
      la question 24).

    Tranchée le même jour (choix c, réponse « C »). Aucune mention de
    version sur le rapport ; un seul rendu, le nouveau ; le repère reste
    l'étiquette vN du dépôt.

134. **Avant le premier quiz : introduction de 15 s et visite guidée (tous
    profils)** — posée le 08/12/2026, trentième question de l'audit des
    quatre chantiers, chantier agent ; tient compte de la question 121.

    L'introduction animée dure 15 s et se joue une fois par session de
    navigateur ; un clic ne la ferme pas (question 82). Elle se joue avant
    la connexion, selon le seul cookie fp_intro, sans rôle : une règle
    « pour le poste seulement » est impossible, la décision vaut pour tous
    les profils. La visite du poste compte 5 étapes et s'ouvre seule au
    premier passage (content/tutoriel.ts:52-88). test/tutoriel.test.ts:37
    exige plus d'étapes avec conservation que sans. La nouvelle visite ne
    reparaît que si VERSION_TUTORIEL est incrémentée.
    - **a (recommandé)** : L'introduction ne joue qu'une fois par appareil,
      pour tous les profils (repère local au lieu du cookie de session). La
      visite du poste passe à 2 cartes : « Touchez une pastille pour lancer
      un quiz » et, avec conservation seulement, une carte sur
      l'identifiant, désormais exigé avant tout quiz (question 121).
      VERSION_TUTORIEL passe à 2. Contre : revient sur la décision du 27/09
      (« ni une seule fois par poste ») et sur la question 82, pour tous les
      profils.
    - **b** : Garder l'introduction ; réduire la visite à 2 étapes
      (pastilles, résultats). Contre : sur un poste partagé, chaque nouvelle
      session de navigateur rejoue 15 s avant la connexion ; sans carte sur
      l'identifiant, test/tutoriel.test.ts:37 casse.
    - **c** : Ne rien changer. Contre : jusqu'à 15 s et 5 clics avant de
      voir un module la première fois.

    Tranchée le même jour (choix c, réponse « C »). L'introduction et la
    visite restent telles quelles ; seuls les textes de la visite que
    d'autres décisions rendent faux sont corrigés.

133. **Liste des rapports : visas visibles, au-delà de 300** — posée le
    08/12/2026, vingt-neuvième question de l'audit des quatre chantiers,
    chantier administration ; s'appuie sur la question 105.

    La liste des rapports lit les 300 plus récents (lib/rapports.ts:
    196-218) ; la barre le dit et renvoie au registre CSV. Elle montre
    score, verdict et statut (7 colonnes), mais ni qui a visé, ni quand :
    ces éléments sont dans le registre CSV et sur la fiche du rapport. La
    coupe à 300 se fait en base ; le verdict retenu et l'étape fine sont
    filtrés ensuite par la page : au-delà de 300 rapports, ces filtres ne
    voient pas les plus anciens. La colonne Statut dit déjà quel visa
    manque. Le Journal pagine déjà au-delà de 300 lignes (question 90).
    - **a (recommandé)** : Une colonne « Visas » (tuteur, pharmacien) dont
      la date et le profil sont écrits dans la cellule ou lus par un lecteur
      d'écran, pas seulement au survol. Plus une pagination, avec les
      filtres verdict et étape passés en base. Contre : 8 colonnes, serrées
      sur téléphone, et en partie redondantes avec Statut.
    - **b** : Paginer, avec les filtres passés en base, sans nouvelle
      colonne. Contre : pour savoir qui a visé et quand, il faut encore
      ouvrir le rapport ou le CSV.
    - **c** : Inchangé : le registre CSV suffit. Contre : la vue complète
      reste hors de l'écran, et les filtres manquent les rapports au-delà de
      300.

    Tranchée le même jour (choix b, réponse « B »). Pagination, avec les
    filtres verdict et étape passés en base ; pas de colonne « Visas ».

132. **Pilotage resserré** — posée le 08/12/2026, vingt-huitième question
    de l'audit des quatre chantiers, chantier administration ; s'appuie sur
    la question 105.

    Le Pilotage compte 8 chiffres-clés et 7 sections (app/admin/pilotage/
    page.tsx:206-428) ; il est partagé avec le tutorat (Suivi). « Questions
    les plus manquées » lit les rapports émis, alors que Statistiques lit
    tous les essais (question 78). « En attente d'un acte » recoupe Rapports
    et « À faire ». « Ancienneté des quiz » est une liste agent × module, lue
    sur les seuls rapports clos et sans échéance (question 49). La visite
    guidée annonce les « questions les plus manquées » et les « rapports en
    attente ».
    - **a (recommandé)** : Garder les chiffres-clés (dont « En attente d'un
      acte »), les verdicts, l'évolution, la répartition des scores et le
      classement par critère. Retirer « Questions les plus manquées » et
      renvoyer à Statistiques. Remplacer la liste « En attente d'un acte »
      par un lien chiffré vers Rapports filtré. Déplacer « Ancienneté » vers
      Personnel, toujours lue sur les seuls rapports clos et sans échéance.
      Pour l'administration ; le Pilotage du tutorat reste tel quel
      (question 105). Contre : liens « Quiz de plus de 24 mois », étape
      Suivre, parcours de bout en bout et visite à rediriger ; la liste
      déplacée ne doit pas se lire comme une échéance (question 49).
    - **b** : Fusionner Pilotage et Statistiques en une page à deux onglets.
      Contre : met sur une même page des listes avec AG-NNN et les
      statistiques, ce qui contredit la question 78 (aucun identifiant sur
      les statistiques).
    - **c** : Inchangé. Contre : une page longue qui répète trois autres
      écrans.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Pilotage
    de l'administration resserré ; « Questions les plus manquées » renvoie à
    Statistiques ; lien chiffré vers Rapports ; « Ancienneté » vers
    Personnel, sans échéance.

131. **Rapport de session à plusieurs critères : ordre des pages** — posée
    le 08/12/2026, vingt-septième question de l'audit des quatre chantiers,
    chantier rapports ; suit la question 111.

    Le rapport que l'apprenant télécharge peut couvrir plusieurs critères ;
    chaque critère commence alors une nouvelle page, avec tout son contenu
    (lib/rapport.ts:327, 535). Avec une synthèse d'une page suivie d'une
    annexe (question 111), il faut fixer l'ordre des pages. Sans
    conservation, les cellules de visa vides servent à la signature à la
    main.
    - **a (recommandé)** : Une page de synthèse par critère, à la suite,
      puis toutes les annexes regroupées à la fin, chacune titrée par son
      critère. Contre : pour un critère donné, la synthèse et son détail sont
      éloignés dans le fichier.
    - **b** : Pour chaque critère, sa synthèse suivie de son annexe. Contre :
      les pages à signer sont dispersées dans le document.
    - **c** : Une page de synthèse commune listant tous les critères, puis
      les annexes. Contre : une seule zone de signatures pour plusieurs
      critères, alors que le rapport compte une pièce par critère.

    Tranchée le même jour (choix c, réponse « C »). Rapport de session à
    plusieurs critères : une page de synthèse commune listant tous les
    critères, une seule zone de signatures, puis les annexes.

130. **Un mode zone qui agrandit vraiment** — posée le 08/12/2026, vingt-
    sixième question de l'audit des quatre chantiers, chantier design.

    Le mode zone passe body à 18 px (app/globals.css:3104), mais aucune
    taille n'est posée sur html : les tailles en rem restent sur une base de
    16 px (propositions de quiz à 16 px, légendes à 13 px). Le libellé du
    bouton ne change pas quand le mode est activé (audit Z4 ouvert). La
    décision A6 du 21/09 fixe le mode zone à « corps de texte de 16 à
    18 px », réglé par poste, « sans pénaliser le poste de bureau ».
    - **a (recommandé)** : En mode zone, poser la taille sur la racine (html
      à 112,5 %) au lieu de body, pour que tout le texte en rem grossisse. Le
      bouton affiche « Mode zone : activé ». Contre : élargit la décision
      A6 ; les marges et largeurs en rem grossissent aussi : mise en page de
      l'iPad en portrait, calcul du tiroir et mesures de bout en bout à
      refaire.
    - **b** : Une liste explicite de composants agrandis en mode zone
      (propositions, pastilles, légendes), plus le libellé « activé ».
      Contre : une liste à tenir à jour ; ce qu'elle oublie reste petit.
    - **c** : Mode zone automatique sur tout écran tactile, sans bouton.
      Contre : contredit la décision A6 ; ce n'est plus un réglage par poste,
      et le téléphone y passe aussi.

    Tranchée le même jour (choix b, réponse « B »). Une liste explicite de
    composants agrandis en mode zone (propositions, pastilles, légendes), et
    le libellé « Mode zone : activé ».

129. **Menu du poste : ce qui ne sert pas au quiz** — posée le 08/12/2026,
    vingt-cinquième question de l'audit des quatre chantiers, chantier
    agent ; suit les questions 109 et 127.

    Pour le poste, le menu compte 9 à 11 entrées selon le code (app/layout.
    tsx:136-145). L'en-tête porte la barre « Rechercher un écran », Mode
    zone et Quitter. L'entrée RGPD doit rester à un geste de chaque écran
    (décision du 22/09). La recherche ne trouve que les écrans du menu.
    - **a (recommandé)** : Repères en une seule entrée (la page /reperes,
      qui existe déjà). « Ma progression » et « Mes évaluations » fusionnées
      en « Mes résultats » (question 127). Pas de barre de recherche pour le
      poste. Vos données, Mode zone et Quitter restent. Les entrées suivent
      les nouvelles adresses de l'accueil et de la page programme. Contre :
      revient sur la question 93 (barre de recherche pour tous) pour le
      poste ; le parcours de bout en bout vérifie les entrées du menu.
    - **b** : Garder les groupes ; seulement réduire Repères à une entrée et
      fusionner « Ma progression » avec « Mes évaluations ». Contre : la
      barre de recherche et le menu restent presque aussi chargés.
    - **c** : Ne rien changer. Contre : le menu montre surtout des écrans de
      lecture, pas de quiz.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Repères
    en une entrée, « Mes résultats », pas de barre de recherche pour le
    poste ; Vos données, Mode zone et Quitter restent.

128. **Menu d'administration allégé** — posée le 08/12/2026, vingt-
    quatrième question de l'audit des quatre chantiers, chantier
    administration ; s'appuie sur la question 105.

    L'administration compte 26 liens en 6 sous-menus (app/layout.tsx:
    221-318). Le menu est un accordéon : seul le groupe de la page en cours
    s'ouvre. Le groupe Formation (4 liens) montre le programme avec les
    droits de gestion ; l'interrupteur « Vue apprenant » ouvre le mode test :
    ce n'est pas un doublon. Deux doublons réels : « Signalées » et Suivi ›
    Signalements ; « Écrire une question » et le bouton « Nouvelle question ».
    - **a (recommandé)** : Pour l'administration : retirer le groupe
      Formation. Questions passe de 6 à 4 liens (Banque, À vérifier, Déposer,
      Mises en situation). Squelette et Réglages fusionnent en un sous-menu
      « Paramétrage ». La recherche « Aller à » trouve toujours tout.
      Contre : revient sur les questions 81, 89 et 91, pour un gain réel
      modeste (un intitulé, 3 liens dans des sous-menus déjà repliés) ; le
      programme n'est plus accessible directement avec les droits de
      gestion, seulement en mode test ; parcours de bout en bout et visite
      guidée à reprendre.
    - **b** : Retirer seulement « Signalées » et « Écrire une question », les
      deux doublons réels. Contre : revient sur la question 89 (« Signalées »
      au menu) pour un gain minime.
    - **c** : Menu inchangé. Contre : six sous-menus à ouvrir un par un, et
      deux doublons.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Groupe
    Formation retiré, Questions à 4 liens, Squelette et Réglages fusionnés en
    « Paramétrage » ; la recherche « Aller à » trouve toujours tout.

127. **La page programme (/) pour l'agent : que garder ?** — posée le
    08/12/2026, vingt-troisième question de l'audit des quatre chantiers,
    chantier agent ; suit la question 109 (accueil en pastilles).

    Pour le poste, / empile : un bandeau d'accueil, le choix Intégration ou
    Maintien, la carte « Mon programme », 4 tuiles, la barre de badges, une
    recherche avec 2 filtres, les blocs repliés, les documents, la section
    rapport et « Ma progression ». La page fait 3,5 écrans sur poste. Le
    choix Intégration ou Maintien change le programme affiché quand le
    tutorat n'a pas fixé de parcours (question 103). Les liens /#modules,
    /#rapport et /#progression servent au menu, à la visite, au chemin et au
    corrigé.
    - **a (recommandé)** : Puisque l'accueil passe en pastilles (question
      109) : pour le poste, / devient « Mes résultats » (rapport à
      télécharger ou à émettre avec la mention « document qualité », Ma
      progression, documents du profil). Le choix Intégration ou Maintien
      reste tant que le tutorat n'a pas fixé de parcours. La mention
      « parcours dégradé » reste visible pour un programme à la carte
      (question 50). Les tuiles, la recherche et la carte « Mon programme »
      sont retirées. Contre : la recherche par mot-clé disparaît pour le
      poste ; tous les liens vers /#modules sont à réorienter ; le parcours
      de bout en bout est à reprendre.
    - **b** : Garder /, mais remplacer les blocs repliés par la même grille
      de pastilles, et retirer les tuiles et la recherche. Contre : deux
      pages montrent les mêmes pastilles.
    - **c** : Ne rien changer. Contre : le poste garde une page de 3,5
      écrans, surtout faite d'explications.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Pour le
    poste, / devient « Mes résultats » : rapport, Ma progression, documents
    du profil, choix Intégration ou Maintien sans parcours fixé, mention
    « parcours dégradé » ; tuiles, recherche et « Mon programme » retirés.

126. **Une échelle de 5 tailles et un plancher à 14 px** — posée le
    08/12/2026, vingt-deuxième question de l'audit des quatre chantiers,
    chantier design.

    On compte 33 tailles de texte à l'écran ; 86 déclarations sur 171 sont
    sous 14 px (13 px ×41, 11 px ×18, 12 px ×17, plus du 10, du 9 et du
    8 px). Le 22/09, les 11 px ont été laissés tels quels, faute de règle.
    Les jetons du CSS formaient le point 6 de la question 90, non retenu le
    02/10. La lecture se fait debout, à distance, sur un iPad manipulé avec
    des gants. Le volet replié mesure 544 px ; avec des lignes de 44 px
    (question 116), il atteint 692 px pour 679 disponibles sur iPad en
    paysage. La pastille d'état (question 106) est à 12 px en attendant
    cette question.
    - **a (recommandé)** : Cinq jetons de taille : 14, 16, 19 px, h2, h1.
      Plancher de 14 px à l'écran, hors graduations SVG et impression.
      Contre : les écrans denses de l'administration et le volet
      s'allongent (hauteur à remesurer) ; le parcours de bout en bout lit
      certaines étiquettes avec innerText et peut casser [à vérifier].
    - **b** : Six jetons, avec un plancher de 12 px. Contre : reste sous le
      confort visé pour une lecture debout, à distance ou avec des gants.
    - **c** : Ne rien changer et documenter l'échelle actuelle. Contre : 33
      tailles restent à choisir au cas par cas, et la moitié du texte reste
      sous 14 px.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Cinq
    jetons (14, 16, 19 px, h2, h1) ; plancher de 14 px à l'écran, hors
    graduations SVG et impression.

125. **Rapport imprimé : en-tête et pied répétés sur chaque page** — posée
    le 08/12/2026, vingt et unième question de l'audit des quatre chantiers,
    chantier rapports ; suit la question 124.

    L'en-tête (28 mots) et le pied (51 mots) se répètent sur chaque page par
    les balises thead et tfoot (lib/rapport.ts:517-533) : environ 790 mots
    sur 10 pages. La référence ne peut pas passer à la ligne. Sans les
    polices Aptos ni Inter, le bloc de titre se coupe sur une dizaine de
    lignes ; la mesure du 19/09/2026 en donnait quatre [à vérifier sur les
    postes]. Les tailles des logos sont fixées par la question 41.
    - **a (recommandé)** : En-tête complet en page 1 seulement. En annexe,
      une ligne : logos réduits en hauteur, « Annexe — RAP-… », date. Le pied
      est ramené au statut court et au numéro ; la mention de statut
      (Document qualité, Phase d'essai ou Mode test) reste sur chaque page
      (question 7). La référence de l'en-tête peut passer à la ligne.
      Contre : les logos de l'annexe sont plus petits qu'en page 1, variante
      à vérifier sous la charte (question 41) ; la page 1 sort de la
      structure thead et tfoot : il faut vérifier que le pied, porteur du
      statut, y est toujours imprimé.
    - **b** : Le même en-tête sur toutes les pages, mais sur 2 lignes au plus
      (titre raccourci, référence sous le titre) ; pied raccourci. Contre :
      il reste environ 40 mots répétés par page.
    - **c** : Inchangé. Contre : un en-tête de plusieurs lignes et un pied de
      4 lignes sur chaque page.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »).
    En-tête complet en page 1 seulement, une ligne en annexe ; pied réduit
    au statut et au numéro, le statut restant sur chaque page.

124. **Empreinte : quelle longueur imprimer ?** — posée le 08/12/2026,
    vingtième question de l'audit des quatre chantiers, chantier rapports.

    Le rapport imprime 16 caractères de l'empreinte dans le pied et 12 dans
    chaque visa (lib/rapport.ts:180 et 531). Elle n'apparaît en entier que
    sur l'écran d'administration. Le chemin de vérification retenu (question
    48) : retrouver le rapport par son numéro, lire l'empreinte, la comparer
    au JSON du paquet (questions 32 et 33), qui la porte déjà en entier. La
    question 48 tient l'empreinte recopiée à la main pour une source
    d'erreur.
    - **a (recommandé)** : Empreinte complète (64 caractères, chasse fixe,
      8 pt) une fois en page 1, sous les visas ; 12 caractères dans le pied
      et dans les visas. Contre : une ligne de plus sur une page serrée, que
      personne ne compare à l'œil : la vraie vérification reste le recalcul
      à partir du JSON du paquet.
    - **b** : Garder les longueurs actuelles. Contre : le pied (16) et les
      visas (12) n'ont pas la même longueur, ce qui trouble la comparaison,
      même si 64 bits suffisent contre une falsification.
    - **c** : Empreinte complète en annexe seulement. Contre : la page 1 ne
      se suffit plus pour un contrôle.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »).
    Empreinte complète une fois en page 1 sous les visas ; 12 caractères
    dans le pied et dans les visas.

123. **Écrans de l'administration : notices repliées, purges derrière un
    bouton** — posée le 08/12/2026, dix-neuvième question de l'audit des
    quatre chantiers, chantier administration ; applique la question 108.

    Environ 220 mots au-dessus du composeur de parcours
    (app/admin/personnel/[id]/page.tsx:187-202). Environ 100 mots sous
    « Identifiants d'agents » (app/admin/personnel/page.tsx:89-98), placés
    là par la question 91, lot 1. La purge des rapports et la purge de la
    progression restent toujours visibles. La fiche d'un rapport compte 18
    légendes, dont un long paragraphe d'aide au visa : aucun audit ne
    l'avait couverte. Sur l'ancienneté, la phrase « Aucune échéance n'est
    prononcée ici » est exigée par la question 49. Créer un code est un
    geste hebdomadaire : son formulaire reste déplié.
    - **a (recommandé)** : Une phrase visible par écran, le reste dans le
      repli « Aide » commun (question 108). Restent visibles la phrase
      d'ancienneté (question 49) et la correspondance tenue hors du site
      (question 28). « Purge manuelle des rapports » et « Purger la
      progression » s'ouvrent par un bouton au nom explicite, avec le focus
      envoyé dans le formulaire et l'avertissement affiché une fois ouvert.
      La fiche d'un rapport met verdict et visas en tête, détail et légendes
      repliés. Contre : revient sur le placement de la question 91 (lot 1) ;
      trois passages du parcours de bout en bout (confirmation et bouton de
      purge) sont à reprendre.
    - **b** : Supprimer les notices ; ne garder que les messages affichés au
      moment d'agir. Contre : des règles disparaissent de l'écran et devront
      être redites ailleurs (Repères, visite guidée).
    - **c** : Ne rien changer. Contre : les écrans du pharmacien restent
      longs à parcourir.

    Tranchée le même jour (choix b, réponse « B »). Les notices des écrans
    de l'administration sont supprimées ; seuls restent les messages
    affichés au moment d'agir. Gardées, parce qu'exigées par d'autres
    décisions : la phrase d'ancienneté (question 49), la correspondance
    tenue hors du site (question 28) et les mentions toujours visibles de
    la question 108.

122. **« Ne vaut pas habilitation » à l'écran : où la garder ?** — posée le
    08/12/2026, dix-huitième question de l'audit des quatre chantiers,
    chantier agent ; suit la question 108.

    La phrase figure dans l'en-tête de l'accueil (app/accueil/page.tsx:
    65-66), l'encart du module (app/module/[id]/page.tsx:231), l'en-tête de
    l'évaluation (app/module/[id]/evaluation/page.tsx:119-120), l'encart du
    corrigé (components/Evaluation.tsx:1508) et le haut du programme
    (app/page.tsx:284). Le pied de chaque page dit « Un rapport ne vaut pas
    habilitation » (app/layout.tsx:546). La barre de passation porte une
    variante : « ce n'est pas un avancement d'habilitation »
    (components/Evaluation.tsx:1678). C'est un texte réglementaire
    (questions 7 et 47) ; la question 91 l'a maintenu sur le programme,
    l'évaluation et les Repères ; la question 108 garde le pied de page.
    - **a (recommandé)** : Retirer la variante de la barre de passation et
      l'encart du module. Garder l'en-tête de l'évaluation, le corrigé,
      l'accueil et le pied. Contre : l'accueil garde la phrase deux fois
      (en-tête et pied) ; le parcours de bout en bout l'attend sur
      l'accueil.
    - **b** : Retirer aussi l'en-tête de l'évaluation. Contre : revient sur
      la question 91, qui maintenait la phrase sur l'évaluation.
    - **c** : Ne rien changer. Contre : la répétition use l'attention que la
      phrase doit retenir.

    Tranchée le même jour (choix b, réponse « B »). Retirées : la variante de
    la barre de passation, l'encart du module et l'en-tête de l'évaluation.
    Gardées : le corrigé, l'accueil et le pied de page. Revient sur la
    question 91 pour l'évaluation.

121. **Rattachement de la progression : où reste-t-il visible ?** — posée
    le 08/12/2026, dix-septième question de l'audit des quatre chantiers,
    chantier agent ; suit la question 109.

    Sans rattachement (identifiant d'agent et code personnel), les
    évaluations, les lectures et les reprises ne sont pas conservées, et
    l'émission du rapport passe par un autre chemin (lib/progression.ts:
    15-27). Ce geste passe par trois endroits : l'encart RattachementRelie
    de l'accueil, l'encart d'identité du réglage (« Ce n'est pas moi : me
    détacher ») et une étape de la visite. Aucune décision ne dit où il
    reste visible quand l'accueil passe en pastilles (question 109) et que
    les textes sont repliés (question 108). Le contenu exact de
    RattachementRelie n'a pas été relu [à vérifier].
    - **a (recommandé)** : Garder visibles, hors de tout repli : l'encart de
      rattachement sur l'accueil, au-dessus des pastilles, tant que l'agent
      n'est pas rattaché ; l'encart d'identité sur le réglage ; une carte de
      rattachement dans la visite quand la conservation est active. Contre :
      un bloc de texte reste au-dessus des pastilles pour un agent non
      rattaché.
    - **b** : Ne garder le rattachement que dans la visite et dans « Ma
      progression ». Contre : un agent qui saute la visite peut passer ses
      évaluations sans rattachement, et elles ne seront pas conservées.
    - **c** : Laisser les questions sur l'accueil, le réglage et la visite
      en décider chacune. Contre : le geste peut disparaître d'un écran sans
      que personne l'ait voulu.

    Tranchée le même jour, hors des options proposées (réponse « Pas de
    possibilité d'agent non rattaché ») : le rattachement devient
    obligatoire avant tout quiz ou lecture pour le profil poste, quand la
    conservation est active. Les trois options sont sans objet.

120. **Quiz accessibles : propositions de QIM groupées, touche « suivant »**
    — posée le 08/12/2026, seizième question de l'audit des quatre
    chantiers, chantier design.

    Les boutons Vrai / Faux / Je ne sais pas d'une QIM ne sont pas groupés
    avec leur proposition : pas de role=radiogroup
    (components/Evaluation.tsx:1379-1412), alors que le schéma l'est
    (components/SchemaQuestion.tsx:129). Un lecteur d'écran annonce donc
    « Vrai » cinq fois, sans dire pour quelle proposition (audit Z4). La
    touche « suivant » du clavier virtuel est toujours déclarée sur le
    schéma à écrire (components/SchemaQuestion.tsx:199 ; audit Z3). L'audit
    du 24/09 a laissé ces deux correctifs sans décision.
    - **a (recommandé)** : Grouper chaque proposition de QIM dans un
      radiogroup nommé par son texte, et faire passer la touche « suivant »
      au champ suivant du schéma. Contre : deux changements à contrôler au
      lecteur d'écran et sur iPad, où le comportement de « suivant » reste
      [à vérifier].
    - **b** : Seulement le groupement des propositions. Contre : la touche
      « suivant » reste trompeuse sur le schéma à écrire.
    - **c** : Ne rien faire. Contre : un lecteur d'écran continue d'annoncer
      « Vrai » sans dire à quelle proposition il se rapporte.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Chaque
    proposition de QIM groupée et nommée ; la touche « suivant » mène au
    champ suivant du schéma.

119. **Rapport imprimé : textes explicatifs et mentions répétées** —
    posée le 08/12/2026, quinzième question de l'audit des quatre chantiers,
    chantier rapports ; suit la question 111 (pastilles en page 1).

    Plusieurs textes se répètent ou expliquent : l'encadré « Ce rapport ne
    vaut pas habilitation » (50 mots, lib/rapport.ts:365-367), la note sous
    les visas (30 mots), la notice du détail (55 mots), l'objet de chaque
    visa (environ 15 mots), la phrase de conservation dans le pied de chaque
    page, le numéro écrit deux fois en tête. La question 7 n'impose que la
    mention de statut et la procédure. L'attestation de l'apprenant est
    enregistrée en base comme commentaire de son visa.
    - **a (recommandé)** : Une phrase de statut en page 1 : « Preuve de
      l'étape 2 seulement, ne vaut pas habilitation (chapitre IV de la
      fiche) ». Objets des visas du tuteur et du pharmacien en 3 ou 4 mots ;
      l'attestation de l'apprenant reste imprimée telle qu'elle est
      enregistrée. La notice du détail est remplacée par la légende des
      pastilles de la page 1. La phrase de conservation est imprimée une
      fois, en annexe. Le numéro est écrit une seule fois. Contre : trois
      tests de test/rapport.test.ts à adapter ; la légende doit expliquer
      aussi « éliminatoire », « réservée » et « obligatoire », que seule la
      notice expliquait.
    - **b** : Déplacer les textes intégraux dans une rubrique « Notes » en
      fin d'annexe ; la page 1 ne garde que des renvois. Contre : la page 1
      ne dit plus en toutes lettres ce que la pièce ne prouve pas, alors que
      c'est elle que lit l'auditeur.
    - **c** : Tout garder. Contre : environ 250 mots d'explication par
      rapport, dont une partie répétée sur chaque page.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Une
    phrase de statut en page 1, objets des visas courts, légende des
    pastilles au lieu de la notice, conservation et numéro une seule fois.

118. **Une grille agents × modules en pastilles** — posée le 08/12/2026,
    quatorzième question de l'audit des quatre chantiers, chantier
    administration ; s'appuie sur la question 106.

    L'avancement par module est déjà calculé (content/avancement-agent.ts),
    mais affiché seulement agent par agent, sur sa fiche. Le Répertoire de
    Personnel est une liste agent × critère, réduite au dernier rapport émis
    (app/admin/personnel/page.tsx:189-256), avec son export CSV, citée par la
    finalité 2 du registre (docs/RGPD.md:58). « Acquis » s'y lit avant
    arbitrage. Les traces ne se posent qu'après le rattachement. Le nombre
    réel de modules n'est pas connu (58 dans la base de test).
    - **a (recommandé)** : Ajouter à Personnel une vue « Grille » à côté du
      Répertoire, qui reste en place avec son export. Une ligne par agent
      actif, une colonne par module, avec un filtre obligatoire (filière ou
      bloc). Une pastille par état (question 106), avec son mot. La mention
      « avant arbitrage, ne vaut pas habilitation ». Un clic ouvre la fiche
      de l'agent. Contre : peu lisible sur téléphone, et un agent non
      rattaché y paraît « pas commencé » même s'il a des rapports émis :
      une fausse information sur un écran de suivi.
    - **b** : Une grille par module seulement : combien d'agents sont
      acquis, en cours ou pas commencés, sans identifiant. Contre : ne dit
      pas qui, et fait en partie double emploi avec Statistiques.
    - **c** : Garder le Répertoire en liste. Contre : la vue d'ensemble par
      agent reste à reconstituer fiche par fiche.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Vue
    « Grille » dans Personnel à côté du Répertoire, filtre obligatoire,
    pastilles avec leur mot, mention « avant arbitrage ». Le cas de l'agent
    non rattaché est à traiter à la réalisation.

117. **Corrigé en pastilles** — posée le 08/12/2026, treizième question de
    l'audit des quatre chantiers, chantier agent ; tient compte de la
    question 140.

    Le corrigé affiche un en-tête dense (points, seuil, bande, tirage), un
    encart d'explication, une légende de cible, toutes les questions
    corrigées en entier, la fiche de synthèse, un encart « ne vaut pas
    habilitation » et 3 à 5 boutons selon le cas
    (components/Evaluation.tsx:1457-1527). Les pastilles correct/incorrect
    existent déjà par proposition. « Rapport de session » est le chemin vers
    la preuve de l'étape 2.
    - **a (recommandé)** : En tête, le verdict et le score en grand. Puis une
      rangée de pastilles, une par question (juste ou fausse, avec un texte
      lu, cliquable vers son détail). Seules les questions ratées sont
      dépliées. La fiche de synthèse reste visible (question 59). Boutons :
      « Module suivant », « Rapport de session », « Mes modules », et
      « Refaire les ratées » seulement si le tutorat a permis l'entraînement
      sur ce module (question 140). L'explication d'un verdict indéterminé
      ou non concluant et la phrase d'habilitation restent en clair. Contre :
      une question juste n'est plus relue d'emblée, et le barème (bande,
      tirage) recule sous l'en-tête.
    - **b** : Garder le détail complet ; ramener l'en-tête au score et au
      verdict, et garder 3 boutons. Contre : le corrigé reste long à faire
      défiler sur tablette.
    - **c** : Ne rien changer. Contre : le résultat se perd parmi les blocs.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Verdict
    et score en grand, une pastille par question, seules les ratées
    dépliées, fiche de synthèse visible ; « Refaire les ratées » seulement
    si l'entraînement est permis.

116. **Cibles tactiles : 44 px dès que le pointeur est un doigt** — posée le
    08/12/2026, douzième question de l'audit des quatre chantiers, chantier
    design.

    La règle pointer: coarse (app/globals.css:3272-3279) couvre le volet,
    mais pas les items du tiroir : ils restent à 32 px au-dessus de 62rem,
    iPad en paysage compris. Sont aussi sous 44 px : les croix de fermeture
    du tiroir et de la visite (32 px), les puces de filtre (36 px) et
    l'interrupteur de vue du volet (32 px). Le balayage du 26/09 mesurait au
    seuil AA de 24 px. Deux points de rupture se chevauchent à 992 px (62rem
    et 61,9375rem) : on les aligne au passage.
    - **a (recommandé)** : Une seule règle pointer: coarse donne la cible de
      44 px en hauteur minimale à toute commande hors du texte courant :
      liens de navigation, boutons, summary, puces, croix de fermeture. Les
      liens dans une phrase sont exclus, comme le prévoit WCAG 2.5.8. Le
      32 px resserré reste à la souris. Les points de rupture sont alignés.
      Contre : le tiroir peut de nouveau déborder d'un iPad en paysage
      (692 px pour 679 mesurés le 22/09) ; « Revoir la présentation » a déjà
      été masqué pour cette raison, et d'autres entrées pourraient suivre.
    - **b** : Corriger seulement les cinq cas relevés. Contre : aucun
      garde-fou ; le prochain composant reprendra le défaut.
    - **c** : Ne rien faire : le seuil AA de 24 px est atteint. Contre :
      contredit le jeton --cible (« 44 en tactile ») et l'usage avec des
      gants.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Une
    seule règle pointer: coarse : 44 px pour toute commande hors du texte
    courant ; 32 px gardé à la souris ; points de rupture alignés.

115. **Écran « Régler l'évaluation » : un bouton et trois pastilles** —
    posée le 08/12/2026, onzième question de l'audit des quatre chantiers,
    chantier agent ; applique la question 108 et tient compte de la
    question 140 (entraînement permis par le tutorat).

    L'écran compte environ 9 blocs de texte, 3 options de tirage et 2
    options de mode, toutes décrites (components/Evaluation.tsx:1031-1212).
    Le niveau cible est déjà imposé au poste ; les valeurs par défaut sont
    déjà Habilitation et Évaluation. La règle écrite exige d'annoncer avant
    de commencer le seuil et la règle éliminatoire
    (docs/PASSATION-DESIGN.md:237). La bande de garde est annoncée
    aujourd'hui, et la visite du poste promet cette annonce
    (content/tutoriel.ts:76). La mention du schéma à découvrir jugé par le
    tuteur (question 52) conditionne la note.
    - **a (recommandé)** : Trois pastilles (nombre de questions, seuil en %,
      nombre d'éliminatoires), une phrase de règles (« Une erreur à une
      éliminatoire = non acquis ; sous N questions, non concluant ») et un
      grand bouton « M'évaluer » (Habilitation, évaluation). Un second bouton
      « M'entraîner » (Découverte, entraînement) n'apparaît que si le
      tutorat a permis l'entraînement sur ce module (question 140). Le reste
      (Complet, bande de garde, réservées, répartition) va dans un repli
      « Détails ». Restent visibles : l'encart d'évaluation interrompue
      (Reprendre / Abandonner), l'encart d'identité (« Ce n'est pas moi : me
      détacher ») et le schéma à découvrir. Si la banque est insuffisante,
      « M'évaluer » est grisé, avec sa raison en une ligne. Contre : il faut
      valider qu'un repli vaut encore annonce, et corriger la phrase de la
      visite sur la bande de garde ; le parcours de bout en bout clique
      environ 25 fois sur « Commencer » ; « M'entraîner » fixé sur
      Découverte retire l'entraînement sur le tirage Habilitation.
    - **b** : Garder l'écran et replier seulement les blocs Tirage et Mode
      sous « Options » ; les règles et le bouton « Commencer » restent
      visibles. Contre : le texte des règles reste long, et l'entraînement
      se cache derrière un repli.
    - **c** : Ne rien changer. Contre : une dizaine de blocs reste entre
      l'agent et sa première question.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Trois
    pastilles, une phrase de règles, « M'évaluer » ; « M'entraîner »
    seulement si le tutorat l'a permis sur le module ; le reste dans
    « Détails ».

114. **Rapport imprimé : volume de l'annexe** — posée le 08/12/2026,
    dixième question de l'audit des quatre chantiers, chantier rapports.

    Le détail représente environ 1 690 mots sur 3 230 et occupe 4 à 7 pages
    pour 10 questions. Les justifications par proposition (question 85 :
    « le rapport A4 l'imprime de même ») font passer l'échantillon de 7 à 10
    pages (lib/rapport.ts:272-322). La source est répétée sous chaque
    question (lib/rapport.ts:320), alors que les sources sont déjà
    regroupées en fin de rapport (lib/rapport.ts:375). Un bloc de détail ne
    se coupe jamais entre deux pages (lib/rapport.ts:495 et 507) : une
    longue QIM laisse une fin de page vide.
    - **a (recommandé)** : Annexe complète mais compacte : tout est gardé,
      justifications comprises. La source renvoie par un numéro à la liste
      finale. Le corps passe à 9,5 pt. Les métadonnées des questions
      s'affichent sur deux colonnes. Contre : il reste environ 5 à 6 pages
      pour 10 questions, et 9,5 pt (contre 11 pt aujourd'hui) se lit mal sur
      une photocopie classée en GED.
    - **b** : Détail complet seulement pour les questions fausses,
      partielles ou exclues ; une ligne par question juste (numéro, format,
      « exacte »). Contre : revient en partie sur la question 85 : un
      auditeur ne voit plus pourquoi une réponse juste l'était.
    - **c** : Annexe inchangée. Contre : 7 à 10 pages pour 10 questions,
      contraire à la demande.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »). Annexe
    complète mais compacte : justifications gardées, source par numéro
    renvoyant à la liste finale, corps en 9,5 pt, métadonnées sur deux
    colonnes.

113. **Arrivée du pharmacien : ses visas et ses résultats d'abord** —
    posée le 08/12/2026, neuvième question de l'audit des quatre chantiers,
    chantier administration ; s'appuie sur la question 105.

    Le pharmacien arrive sur « Le circuit » (app/accueil/page.tsx:96-190) :
    six étapes surtout tournées vers le contenu, sans aucun résultat de
    test, avec seulement des nombres en attente. La légende de fin parle du
    stockage et du mode de conservation, et porte la phrase « valider un
    module ne vaut pas habilitation » (question 91). Cet accueil a été
    tranché à la question 91 (lot 2) ; la visite guidée présente le Pilotage
    comme « l'écran à ouvrir en premier » (content/tutoriel.ts:141-146).
    - **a (recommandé)** : Pour l'administration seulement : « À viser » en
      tête (les rapports en attente de son visa, cliquables). Puis quatre
      chiffres sur 30 jours, lus sur les rapports avec le verdict retenu
      après arbitrage, comme le Pilotage. Puis un lien « Tous les tests »
      (question 110). Le circuit passe dans un repli. La phrase « ne vaut pas
      habilitation » reste sur l'accueil ; seuls stockage et conservation
      vont dans Réglages. En mode « aucune », pas de chiffres. Contre :
      revient sur la question 91 (lot 2) ; le test de l'accueil, le parcours
      de bout en bout et la visite guidée sont à reprendre.
    - **b** : Garder le circuit et ajouter au-dessus une bande « À viser ·
      5 derniers tests ». Contre : la page s'allonge (1,1 écran mesuré sur
      poste) et reste tournée vers le contenu.
    - **c** : Ne rien changer, sauf déplacer la mention du stockage et de la
      conservation dans Réglages. Contre : le pharmacien ne voit toujours
      aucun résultat à l'arrivée.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »).
    L'accueil de l'administration : « À viser », quatre chiffres sur 30
    jours, lien « Tous les tests » ; le circuit replié ; la phrase
    d'habilitation reste.

112. **Toucher une pastille : où arrive-t-on ?** — posée le 08/12/2026,
    huitième question de l'audit des quatre chantiers, chantier agent.

    Aujourd'hui, une pastille ou une carte ouvre la page du module. Le
    bouton « Passer l'évaluation » est tout en bas, après le cours et les
    documents (app/module/[id]/page.tsx:249). Aucune règle n'exige la
    lecture avant le quiz. L'écran de réglage a déjà un bouton secondaire
    « Revoir le module » (components/Evaluation.tsx:1206-1208). La lecture
    n'est notée que lorsque la dernière section de la page est atteinte
    (components/LectureModule.tsx:66-80) ; ce compte s'affiche en « modules
    lus » chez le tuteur et dans Ma progression.
    - **a (recommandé)** : La pastille ouvre directement l'écran de
      lancement du quiz (/module/<id>/evaluation) ; le bouton « Revoir le
      module » y reste. Contre : l'agent n'a plus le cours sous les yeux, et
      le compte « modules lus » vu par le tuteur et le pharmacien baisse,
      la page du module n'étant plus traversée.
    - **b** : La pastille ouvre toujours la page du module, mais « Passer
      l'évaluation » monte en tête, au-dessus du cours. Contre : un écran de
      plus reste sur le chemin du quiz.
    - **c** : La pastille ouvre un petit volet à deux gros boutons : « Quiz »
      et « Cours ». Contre : un geste de plus que a, et un volet à créer et
      à rendre accessible.

    Tranchée le même jour (choix a, réponse « 112 a »). La pastille ouvre
    directement l'écran de lancement du quiz ; « Revoir le module » y reste.

141. **Entraînement : le sort des traces déjà enregistrées** — posée le
    08/12/2026, suite de la question 140.

    Les entraînements d'un agent rattaché sont conservés comme traces
    (nature « entrainement », lib/schema.ts:283) ; docs/RGPD.md les range
    pourtant parmi les données « jamais traitées » (contradiction relevée
    à la question 110). La question 140 ferme l'entraînement par défaut.
    - **a (recommandé)** : Garder les traces existantes et continuer
      d'enregistrer les entraînements permis, comme aujourd'hui ; corriger
      docs/RGPD.md avec le DPO. Contre : la contradiction RGPD reste ouverte
      jusqu'à l'avis du DPO.
    - **b** : Ne plus enregistrer aucun entraînement (corrigé à l'écran
      seulement) ; les anciennes traces vont au bout de leur durée de
      conservation. Contre : le tuteur qui permet l'entraînement n'en voit
      plus rien.
    - **c** : Supprimer les traces d'entraînement existantes. Contre :
      irréversible ; écriture en base de production, qui exige « fais-le
      dans la base ».

    Tranchée le même jour (choix a ; réponse « 112 a », la 112 n'étant pas
    posée, puis confirmée « À » pour la 141). Les traces existantes restent,
    les entraînements permis continuent d'être enregistrés, docs/RGPD.md est
    à corriger avec le DPO.

140. **Entraînement : supprimé sauf permission du tuteur, réglée où ?** —
    posée le 08/12/2026, à la suite de la demande « Supprime les
    entraînements sauf si permis pour les modules par le tuteur ».

    Aujourd'hui, tout agent peut s'entraîner sur tout module ouvert ; rien
    ne permet de réserver l'entraînement. Le tutorat dispose déjà, sur la
    fiche de l'agent, d'un parcours où il coche, range et ferme les modules
    un par un (content/parcours-agent.ts). Une seconde question suivra : le
    sort des traces d'entraînement déjà enregistrées.
    - **a (recommandé)** : Dans le parcours de chaque agent : l'entraînement
      disparaît par défaut ; le tuteur ou l'administration coche
      « entraînement permis » module par module, à côté du « fermé »
      existant. Un agent sans parcours (dont l'agent non identifié) n'a
      jamais l'entraînement. Contre : réglage agent par agent ; une colonne
      de plus en base, qui exige « fais-le dans la base ».
    - **b** : Un réglage par module pour tout l'établissement. Contre : un
      tuteur décide pour les agents des autres ; un réglage nouveau en base.
    - **c** : Ne rien changer pour l'agent ; seul l'écran « Tests »
      (question 110) cache les entraînements hors modules permis. Contre :
      l'agent garde l'entraînement partout ; seule la vue de
      l'administration est simplifiée.

    Tranchée le même jour (choix a, réponse « 140 a simple cas a coche »,
    lue comme « a, une simple case à cocher »). Une case « entraînement
    permis » par module du parcours, décochée par défaut.

111. **Rapport imprimé : contenu de la page 1 (synthèse)** — posée le
    08/12/2026, septième question de l'audit des quatre chantiers, chantier
    rapports.

    Aujourd'hui, la décision, l'identification, le tableau par question et
    les visas tiennent sur 3 pages, et les visas sont seuls en page 3
    (lib/rapport.ts:327-371 ; mesure sur données fictives : 7 à 10 pages
    pour 10 questions). Pièce de l'étape 2 (question 7), la page 1 doit
    porter au minimum : en-tête et logos (questions 20 et 41), statut,
    identifiant AG et nom, module, critère, tirage, date, verdict final,
    score, seuil et bande, verdict brut et motif d'arbitrage (questions 4
    et 26), exclusions et retraits (question 19), trois visas avec la
    signature (questions 2 et 25), numéro et empreinte. La décision du
    05/10/2026 fixe la règle des pastilles (le mot porte le sens, la couleur
    et le symbole le doublent) et garde le rapport en texte. Sans
    conservation, l'identification est remplie à la main
    (lib/rapport.ts:260), dans des cellules de visa vides de 56 px.
    - **a (recommandé)** : Page 1 : en-tête ; cadre de la décision (verdict,
      score, seuil, bande ; verdict brut et motif seulement en cas
      d'arbitrage ; une ligne pour les exclusions et retraits) ;
      identification sur 2 lignes ; une rangée de pastilles numérotées par
      question, chacune avec un mot court et un symbole (« ✓ juste »,
      « ½ partiel », « ✗ faux », « élim. », « exclue » barrée) et une
      légende ; les 3 visas avec signature ; l'empreinte. Les lignes scellées
      des fiches remises, du niveau cible et du jugement des caches
      (questions 59, 62-63, 52) passent en tête d'annexe. Saut de page
      forcé, puis l'annexe : tableau de synthèse, détail, barème, sources.
      Contre : revient en partie sur la décision du 05/10/2026 (rapport
      gardé en texte) ; les tests qui figent les phrases sont à réécrire ;
      la page 1 peut déborder sans alerte (motif d'arbitrage jusqu'à 1 000
      caractères, bandeau d'essai, nom porté hors sceau) : il faut une règle
      de repli.
    - **b** : La même page 1, sans aucun résultat par question : seulement
      un renvoi « Détail par question : annexe A ». Contre : un auditeur
      doit tourner la page pour voir quelle question éliminatoire a fait
      échouer le critère.
    - **c** : Garder le tableau « Synthèse par question » en page 1 et
      resserrer le reste. Contre : la page déborde au-delà d'environ 10 à 12
      questions, donc toujours pour un tirage Complet.

    Tranchée le même jour (choix a, réponse « 111 a »). Page 1 de synthèse :
    décision, identification, rangée de pastilles par question (mot et
    symbole), trois visas, empreinte ; saut de page forcé, puis l'annexe.
    Une règle de repli est à prévoir si la page 1 déborde.

110. **Un écran « Tests » qui réunit tous les tests** — posée le
    08/12/2026, sixième question de l'audit des quatre chantiers, chantier
    administration ; s'appuie sur la question 105 (administration seule).

    Aucun écran ne liste tous les tests. Rapports lit les 300 plus récents
    (lib/rapports.ts:196-218). La fiche de l'agent montre ses traces, un
    agent à la fois, sans filtre (app/admin/personnel/[id]/page.tsx:236-264),
    et garde les 300 plus anciennes : au-delà, ce sont les plus récentes qui
    manquent, sans signal (lib/progression.ts:191-196). La constante ESSAIS
    (lib/statistiques-db.ts:18-38) réunit évaluations conservées et rapports
    émis sans double compte, mais écarte entraînements et annulés et donne
    le verdict brut des évaluations non émises : elle est à compléter. La
    question 78 garde le suivi individuel sur Personnel. Un agent non
    rattaché n'apparaît que par ses rapports émis. En mode « aucune »,
    l'écran disparaît.
    - **a (recommandé)** : Un onglet « Tests » dans Équipe › Personnel,
      réservé à l'administration (refus côté serveur pour le tutorat). Une
      ligne par test : date, AG-NNN, module, nature, score, verdict (« brut »
      tant que le test n'est pas émis, « retenu » après arbitrage), étape.
      Filtres : agent, module, période, verdict, étape ; les entraînements
      seulement sous le filtre Nature. Chaque ligne ouvre le rapport ou la
      fiche de l'agent. Contre : un écran nouveau (gros chantier) ; l'usage
      de la liste de tous les agents est à confirmer avec le DPO (finalité 4,
      docs/RGPD.md:58), qui range aussi les entraînements parmi les données
      « jamais traitées », contradiction à corriger avec lui ; un « acquis »
      brut à côté d'un « acquis » visé peut se lire comme une habilitation.
    - **b** : Étendre la page Rapports : y ajouter les évaluations non
      émises et les entraînements, marqués « non émis ». Contre : la page
      des visas mélange pièces scellées et simples traces, s'alourdit et
      atteint plus vite le plafond de 300.
    - **c** : Ne rien créer : sur la fiche de l'agent, ajouter des filtres
      (nature, module, période), un lien vers le rapport émis, et garder les
      300 traces les plus récentes au lieu des plus anciennes. Contre : la
      vue reste agent par agent, sans vue d'ensemble par module ou par date.

    Tranchée le même jour (choix a, réponse « A »). Un onglet « Tests » dans
    Équipe › Personnel, administration seule, refus côté serveur pour le
    tutorat. L'avis du DPO sur la finalité 4 et la contradiction de
    docs/RGPD.md sur les entraînements sont à obtenir avant la mise en
    service de l'écran.

109. **Accueil de l'agent : ses modules en pastilles** — posée le
    08/12/2026, cinquième question de l'audit des quatre chantiers, chantier
    agent ; dépend de la question 106.

    /accueil montre les 6 étapes de l'habilitation. Une seule action,
    « Commencer : <module> », ouvre la page du module
    (components/CheminAgent.tsx:95-111). Les modules sont sur une autre page
    (/), rangés dans des blocs repliés (components/TableauDeBord.tsx:263-300).
    La barre de badges existe déjà, mais en 40 px et sur /
    (components/BarreBadges.tsx:79). Cette proposition revient sur la
    question 91 (choix a, « le chemin ») pour le seul profil poste, et se
    rapproche du choix b, écarté (« les tuiles »).
    - **a (recommandé)** : L'accueil du poste devient une grille de
      pastilles, une par module ouvert : vignette de 72 px, titre court,
      pastille d'état (question 106), dans l'ordre du parcours. Le nom lu
      porte le titre et l'état. Les modules sans question restent grisés et
      sans lien. Le chemin se réduit à une ligne « Étapes 1 et 2 sur 6 »,
      avec un lien vers le dispositif. Contre : revient sur la question 91
      (choix a) pour le poste ; les étapes 3 à 6 ne se voient plus d'un coup
      d'œil ; test/accueil.test.ts et e2e/parcours.e2e.js:2899-2906 sont à
      réécrire.
    - **b** : Garder le chemin, et mettre la grille de pastilles dans
      l'étape 1 à la place de la jauge et du bouton « Commencer ». Contre :
      la page s'allonge, et les modules restent sous l'en-tête et le texte
      des étapes.
    - **c** : Ne pas toucher à l'accueil : seulement agrandir la barre de
      badges du programme et la placer en tête de /. Contre : l'agent reste
      à deux écrans de ses modules, et la page / garde toutes ses
      explications.

    Tranchée le même jour (choix a, réponse « À », lue comme « a »).
    L'accueil du poste devient une grille de pastilles, une par module
    ouvert, dans l'ordre du parcours ; le chemin se réduit à une ligne
    « Étapes 1 et 2 sur 6 » avec un lien vers le dispositif. Revient sur la
    question 91 (choix a) pour le seul profil poste.

108. **Notices : une ligne visible, le reste replié** — posée le 08/12/2026,
    quatrième question de l'audit des quatre chantiers, chantier design ;
    les questions sur l'écran de réglage de l'évaluation, sur « ne vaut pas
    habilitation » et sur les notices de l'administration en dépendent.

    On compte environ 330 légendes grises de 13 px (327 className=« legende
    » dans 60 fichiers) et 149 encarts. La question 91 a déjà ramené les
    introductions à 635 mots sur 22 écrans (docs/DECISIONS.md:6332). Elle
    garde la phrase « valider ≠ habilitation » sur le programme,
    l'évaluation et les Repères (docs/DECISIONS.md:6274). Le pied de page la
    répète sur chaque écran (app/layout.tsx:546-547). La passation de design
    demande la phrase « sur chaque écran de cette passation », c'est-à-dire
    accueil et programme, module, évaluation, connexion et rapport, mais pas
    l'administration (docs/PASSATION-DESIGN.md:13-19). Aucun composant
    d'aide repliable commun n'existe. Cette règle de système sera appliquée
    ensuite par les chantiers agent et administration.
    - **a (recommandé)** : Règle : une ligne d'aide visible au plus par bloc
      ; le reste passe dans un composant « Aide » commun, replié, avec une
      cible de 44 px. Restent toujours visibles : le bandeau « Mode test :
      rien n'est enregistré », l'information RGPD de la connexion,
      l'explication du verdict (lib/decision.ts:137-149), toute mention «
      document qualité », et la phrase d'habilitation là où la question 91
      l'a laissée, pied de page compris. Contre : Une aide repliée est moins
      lue, et les étapes de bout en bout qui attendent un texte visible
      échouent si ce texte passe dans un repli fermé (par exemple
      e2e/parcours.e2e.js:1722).
    - **b** : La même règle, avec en plus le retrait de la phrase du pied de
      page. Contre : La connexion, couverte par la passation et absente des
      trois écrans de la question 91, perdrait la phrase.
    - **c** : Pas de règle commune : chaque chantier réduit son texte à sa
      manière. Contre : Trois façons de cacher l'aide, sans cohérence d'un
      rôle à l'autre.

    Tranchée le même jour (choix a, réponse « 108 à », lue comme « a »). Une
    ligne d'aide visible au plus par bloc, le reste dans un composant « Aide »
    commun replié (cible de 44 px). Restent toujours visibles : le bandeau du
    mode test, l'information RGPD de la connexion, l'explication du verdict,
    les mentions « document qualité » et la phrase d'habilitation là où la
    question 91 l'a laissée, pied de page compris.

107. **Le mot de l'état réussi : « Acquis » ou « Validé »** — posée le
    08/12/2026, troisième question de l'audit des quatre chantiers, chantier
    design, suite de la question 106.

    Le propriétaire a écrit « badges des modules validés ou grisés »
    (docs/DECISIONS.md:1809). Le site dit partout « Acquis » : dans les
    états (content/tableau.ts:32), les verdicts (lib/decision.ts:130) et les
    rapports. Le brief pose un message central : « valider un module à
    l'écran ne vaut pas habilitation » (docs/BRIEF-DESIGN.md:16-18). La
    question 91 garde cette phrase sur trois écrans
    (docs/DECISIONS.md:6274). « Validée » désigne déjà le statut d'une
    question de la banque (docs/DECISIONS.md:2863). Les rapports sont rendus
    à l'affichage à partir de LIBELLES_VERDICT (lib/rapport.ts:214-219).
    - **a (recommandé)** : Garder « Acquis » sur la pastille, comme sur les
      verdicts et les rapports. Contre : Ce n'est pas le mot du propriétaire
      ni celui de l'usage courant (« module validé »).
    - **b** : « Validé » sur la pastille, « acquis » sur les verdicts et les
      rapports. Contre : Deux mots pour un même résultat ; « validé »
      entretient le malentendu que le site combat et se confond avec le
      statut « validée » des questions.
    - **c** : « Validé » partout, rapports compris. Contre : Les rapports
      déjà émis se liraient autrement à la réimpression (l'empreinte reste
      valide, lib/sceau.ts:13-14), la phrase centrale est à réécrire, et le
      mot se confond avec le statut des questions.
    Tranchée le même jour (choix a, réponse « a ») : « Acquis » reste le mot
    de la pastille, des verdicts et des rapports. Rien à changer.

106. **Un vocabulaire commun de pastilles d'état** — posée le 08/12/2026,
    deuxième question de l'audit des quatre chantiers (`docs/AUDIT-QUATRE-
    CHANTIERS.md`), chantier design ; l'accueil de l'agent, la grille de
    l'administration et les étiquettes en dépendent.

    Le même module s'affiche avec 10 états chez l'agent
    (content/tableau.ts:19-42), 7 sur la fiche de l'agent
    (content/avancement-agent.ts:41-47) et 4 verdicts
    (lib/decision.ts:129-134). Quatre familles CSS portent ces états
    (app/globals.css:3401-3418, 452-484, 4196-4199, 3420-3421). « Non
    concluant » est gris chez l'agent et sur le rapport
    (lib/rapport.ts:105), mais ambre sur la fiche de l'agent
    (app/admin/personnel/[id]/parcours.tsx:32). « Non concluant » et « Fermé
    par le tutorat » ont le même rendu (app/globals.css:3413, 4163). En
    dehors du corrigé, seuls le texte et la couleur disent l'état. Réduire
    le texte laisserait donc la couleur seule. « Lecture seule » désigne un
    texte sans questions, ouvert à la lecture (docs/DECISIONS.md:1997-1999).
    « Fermé par le tutorat » vient de la question 103, choix a
    (content/tableau.ts:67-71). Correspondance proposée, calée sur
    avancementDe (content/tableau.ts:93-97) : À faire (à faire, pas
    commencé, lecture seule) ; En cours (lecture en cours, lu, entraîné, non
    concluant) ; En attente du tuteur (arbitrage en attente, indéterminé) ;
    Acquis ; À revoir (non acquis) ; Fermé (pas encore ouvert, fermé par le
    tutorat, avec « par le tutorat » écrit en clair). « À rédiger » reste
    réservé au tuteur et à l'administration. L'accueil de l'agent, la grille
    de l'administration et les étiquettes dépendent de ce choix.
    - **a (recommandé)** : Un seul composant de pastille à 6 états, servi
      aux trois rôles. Chaque pastille porte un glyphe SVG (grille de 24 de
      components/Badge.tsx), un mot court et une couleur déjà présente dans
      les jetons. Le détail s'écrit en texte court visible ou dans le nom
      accessible, jamais dans une infobulle (elle ne s'ouvre pas au doigt).
      lib/decision.ts ne change pas, puisqu'il alimente le rapport. Contre :
      L'administration perd à l'œil une partie des nuances (arbitrage, non
      concluant), et « À revoir » a déjà un autre sens chez elle (« À revoir
      (statistiques) », docs/DECISIONS.md:4645-4646).
    - **b** : Les mêmes glyphes et les mêmes couleurs partout, avec les mots
      courts chez l'agent et les 7 libellés actuels côté tuteur et
      administration. Contre : Deux lexiques pour un même module : un
      pharmacien qui passe en vue apprenant lit d'autres mots.
    - **c** : Garder les libellés et seulement aligner les couleurs, à
      commencer par « non concluant ». Contre : Le texte ne diminue pas, et
      retirer des mots ramène à la couleur seule.
    Tranchée le même jour (choix a, réponse « a »). Une seule pastille à six
    états pour les trois rôles : À faire, En cours, En attente du tuteur,
    Acquis, À revoir, Fermé ; pictogramme, mot court et couleur ensemble. Le
    rapport ne change pas. « Non concluant » se range sous « En cours », le
    détail restant écrit. Détail dans `DECISIONS.md`.

105. **Périmètre des chantiers de l'administration : administration seule,
    ou aussi tutorat ?** — posée le 08/12/2026, première des 35 questions de
    l'audit des quatre chantiers (`docs/AUDIT-QUATRE-CHANTIERS.md`), demandé
    le même jour : « simplifier la vue » des administrateurs, « une vue
    complète sur les tests réalisés », vue de l'agent en pastilles, rapport
    en synthèse d'une page et annexe, design et ergonomie, « tout valider
    question pour question ».

    L'accueil « Le circuit », le menu Administration, le Pilotage,
    Personnel, Rapports et la file « À faire » sont communs à
    l'administration et au tutorat (app/layout.tsx:221, variable «
    gestionnaire » ; content/acces-rapide.ts:69-85, deux files identiques ;
    test/accueil.test.ts:43-48, deux profils testés). Les questions
    suivantes tranchent tantôt « administration seulement » (accueil, menu),
    tantôt rien (tests réalisés, grille, Pilotage, liste des rapports).
    Cette décision doit venir avant elles.
    - **a (recommandé)** : Une variante propre à l'administration, avec un
    refus côté serveur pour le tutorat partout où des données nouvelles
    apparaissent. Le tutorat garde ses écrans actuels. Contre : Deux
    variantes à maintenir et à tester de bout en bout.
    - **b** : Le même écran pour les deux profils. Contre : Le tutorat
    hérite d'une vue de tous les tests qui n'a pas été demandée pour lui.
    - **c** : Décider au cas par cas, question par question. Contre : Risque
    d'incohérences d'un écran à l'autre.
    Tranchée le même jour (choix a, réponse « a »). Les chantiers de
    l'administration produisent une variante propre aux codes
    d'administration ; le tutorat garde ses écrans actuels, et le serveur lui
    refuse les données nouvelles. Aucun code en soi : la décision cadre les
    questions suivantes de l'administration. Détail dans `DECISIONS.md`.

104. **Un code de tutorat peut-il être relié à un identifiant d'agent ?** —
    posée le 06/10/2026, après la question « Comment relier le tuteur à un
    agent : actuellement PREPARATEUR-1 non relié, PREPARATEUR-0 bien relié »,
    capture à l'appui (carte TUTEUR PREPARATEUR-1, toutes filières · N3, sans
    bouton « Relier à un agent… »).

    Aujourd'hui (question 99, choix a), seul un code de poste se relie à un
    identifiant d'agent : relié, la session est celle de l'agent apprenant —
    il ne saisit que son code personnel, sa progression se range sous son
    identifiant. Un code de tutorat supervise (Personnel, visas, parcours des
    agents) ; sa carte n'offre pas le lien. Un préparateur apprenant reçoit
    donc un code de poste relié — case « Créer l'identifiant d'agent suivant
    et le relier à ce code » à la création, ou « Relier à un agent… » sur la
    carte d'un code de poste —, et un tuteur qui suit lui-même des modules a
    deux codes, un par rôle.
    - **a (recommandé)** : rien ne change ; la carte d'un code de tutorat dit
      pourquoi elle ne se relie pas et renvoie à la création d'un code de
      poste relié. Contre : un tuteur qui se forme aussi garde deux codes.
    - **b** : un code de tutorat se relie aussi à un identifiant ; sa session
      supervise et apprend à la fois, sa progression sous cet identifiant.
      Contre : le même code ouvre Personnel et pose des traces d'apprenant ;
      la règle « un code relié ne sert qu'à cette personne » s'étend à un
      code que plusieurs tuteurs peuvent partager aujourd'hui ; menus,
      parcours et refus du serveur à revoir pour une session double.
    - **c** : à la création d'un code de tutorat, proposer de créer en même
      temps son code de poste relié : deux codes d'un coup, remis ensemble.
      Contre : deux codes à retenir quand même, un formulaire de plus à
      expliquer.

    Tranchée le 06/10/2026 (choix b, réponse « b mais nécessite une bascule
    (interrupteur) pour passer de formateur à agent en formation. Supervision
    des tuteurs par les pharmaciens (Admin) »). Un code de tutorat se relie à
    un identifiant depuis l'administration ; le tuteur garde sa session de
    tutorat, où rien ne s'enregistre sous l'identifiant, et bascule « En
    formation » — l'interrupteur du volet, là où l'administration a sa vue
    apprenant — vers une session de poste de son identifiant : code personnel
    demandé, lectures, entraînements, évaluations et rapports conservés sous
    lui, parcours appliqué, administration fermée ; le bandeau le dit et le
    ramène au tutorat. Supervision : Personnel marque l'identifiant
    « tutorat » ; son parcours et son code personnel relèvent d'un code
    d'administration ; ses rapports ne se visent ni ne s'arbitrent par un
    tuteur, et nul ne vise son propre rapport. Bascules et refus au journal.
    Détail dans `DECISIONS.md`.

103. **Parcours d'un agent : que règle « accessible ou inaccessible » ?** —
    posée le 05/10/2026, après la demande « Faire en sorte que depuis la vue
    équipe en sélection de l'agent on puisse sélectionner une sélection de
    module réalisable par l'agent et autorisé par sa cible pour décrire un
    parcours par défaut de réalisation sur cette vue organisation du
    parcours sur le même en utilisant les icônes de module. Possibilité pour
    l'agent de les faire dans un ordre différent mais le rendre accessible
    ou inaccessible par le tuteur ou l'admin et organiser une séquence
    préférentiel ».

    Lecture retenue pour le reste. Sur la fiche de l'agent (Équipe ›
    Personnel), le tutorat ou l'administration cochent, parmi les modules
    que son code de poste lui ouvre (sa filière à son niveau, ou son
    programme à la carte — question 101), ceux de son parcours, et les
    rangent, la vignette du module en tête de ligne. Rattaché, l'agent voit
    ce parcours dans cet ordre, qui reste un ordre conseillé : il peut faire
    les modules autrement. Un module de son profil que le tutorat n'a pas
    choisi ne lui est plus proposé. Ce parcours passe avant l'ordre propre
    de l'écran Ordre (question 56) ; sans parcours fixé, rien ne change.
    Reste à dire ce que « le rendre accessible ou inaccessible » gouverne.
    - **a (recommandé)** : chaque module du parcours, un à un : le tutorat
      l'ouvre ou le ferme. Fermé, le module se voit, grisé « fermé par le
      tutorat », et ne s'ouvre pas tant qu'il n'est pas rouvert ; la
      séquence reste un conseil. Contre : rien n'enchaîne les modules — pour
      une progression pas à pas, le tutorat revient ouvrir le suivant à la
      main.
    - **b** : la liberté d'ordre, par un interrupteur sur le parcours :
      « ordre libre » ou « ordre imposé », où un module ne s'ouvre qu'une
      fois le précédent acquis. Pas de verrou par module. Contre :
      impossible de retenir un seul module (en attendant une démonstration
      au poste, par exemple) sans toucher à tout l'ordre ; et « acquis »
      suppose une évaluation réussie sous l'identifiant.
    - **c** : les deux, verrou par module et interrupteur d'ordre imposé.
      Contre : deux mécanismes à expliquer à l'agent sur sa page comme au
      tutorat, deux fois plus de cas à vérifier.

    Tranchée le 05/10/2026 (choix a, réponse « À »). Sur la fiche de l'agent,
    le tutorat ou l'administration cochent, parmi les modules que son code de
    poste relié lui ouvre, ceux du parcours, les rangent — la vignette du
    module en tête de ligne, un aperçu des vignettes dans l'ordre — et
    ferment ceux qu'il ne doit pas encore ouvrir. L'agent que la session
    identifie (code relié, sinon rattachement) voit ses seuls modules, dans
    cet ordre conseillé ; un module fermé se voit, grisé « Fermé par le
    tutorat », et sa page, ses documents, son évaluation, sa correction et
    ses traces lui sont refusés jusqu'à réouverture ; un module de son
    programme hors du parcours l'est aussi. Le parcours passe avant le
    programme à la carte et les ordres de profil ; il est purgé avec la
    progression. Table `parcours_agent`, règles `content/parcours-agent.ts`.
    Détail dans `DECISIONS.md`.

102. **Un module s'ouvre-t-il dès une question validée, ou seulement si
    l'agent peut en recevoir une ?** — posée le 05/10/2026, après la demande
    « Ne donne accès au module proposé que si il existe des questions pour ce
    module ».

    Fait le même jour, à la lettre (`DECISIONS.md`) : un apprenant n'ouvre un
    module que s'il compte au moins une question validée, du site, d'une mise
    en situation ou de la banque. Or une question peut viser d'autres
    profils : étiquetée pour d'autres filières ou d'autres niveaux (question
    74), ou au-dessus du plafond du niveau cible (questions 62 et 63). Un
    module dont toutes les questions visent d'autres profils s'ouvre donc, et
    son évaluation n'a rien à poser à cet agent.
    - **a (recommandé)** : garder la règle : une question validée suffit,
      quel que soit le profil qu'elle vise. Simple à expliquer, et stable
      quand le tutorat règle le barème ou les étiquettes. Contre : le module
      décrit ci-dessus reste ouvert, avec une évaluation vide pour cet
      agent.
    - **b** : n'ouvrir un module qu'avec au moins une question que
      l'évaluation peut poser à l'agent, étiquettes et plafond de son niveau
      cible compris. Contre : un réglage du barème ou d'une étiquette ferme
      ou rouvre des modules sans que l'écran de gestion le montre, et chaque
      page d'apprenant calcule davantage.

    Tranchée le 05/10/2026 (choix a, réponse « À »). La règle reste : une
    question validée suffit à ouvrir un module à l'apprenant, quel que soit
    le profil qu'elle vise. Rien ne change dans le code. Le cas décrit est
    accepté : l'écran de réglage de l'évaluation l'annonce à l'agent, en
    comptant les questions admises à son niveau cible et celles étiquetées
    pour d'autres profils.

101. **Un code de poste peut-il encore ouvrir et évaluer un module hors de
    son programme ?** — posée le 05/10/2026, après la demande « un
    utilisateur non tuteur et non administrateur ne doit avoir accès qu'à sa
    progression et ses données, pas d'accès à la gestion des modules ».

    Depuis ce jour, un code de poste ne compose plus son programme : filière,
    niveau et programme à la carte sont ceux de son code, et le niveau cible
    de ses évaluations aussi (`DECISIONS.md`). Mais il ouvre encore tout
    module publié par son lien — Repères › Programme complet, une adresse
    tapée ou transmise —, en lit les documents et peut l'évaluer, au niveau
    de son code ; le rapport part au visa comme un autre.
    - **a (recommandé)** : lecture libre, évaluation réservée au programme
      du code. Tout module publié reste lisible (préparer le niveau suivant,
      relire une procédure d'un autre secteur) ; l'évaluation d'un module
      hors programme est refusée par le serveur, à la page comme à la
      correction. Le tutorat, l'administration et le mode test ne sont pas
      concernés. Contre : un agent qui change de niveau attend, pour
      s'évaluer, le code de son nouveau profil.
    - **b** : tout est réservé au programme du code : page du module,
      documents et évaluation hors programme refusés ; le Programme complet
      des Repères reste lisible, sans liens pour un code de poste. Contre :
      plus de lecture anticipée du niveau suivant, et une procédure d'un
      autre secteur ne se relit plus sur le site.
    - **c** : ne rien fermer de plus : lecture et évaluation de tout module
      publié, comme aujourd'hui. Contre : un rapport peut être émis sur un
      critère hors du profil de l'agent ; seul le visa du tuteur le repère.

    Tranchée le 05/10/2026 (choix b, réponse « B »). Hors de son programme —
    son programme à la carte validé, sinon le socle et la filière du code à
    son niveau, sur les deux parcours —, un code de poste n'ouvre ni la page
    d'un module, ni ses documents, ni son évaluation, et le serveur refuse
    correction, traces, signalements et rapport. Le Programme complet des
    Repères reste lisible, sans liens. Détail, coût et vérifications dans
    `DECISIONS.md`.

100. **Modules de formation reliés par le formateur ou l'administrateur : à
    quoi ?** — posée le 05/10/2026, avec la réponse à la question 99, qui
    demandait aussi que les modules de formation soient reliés par le
    formateur ou l'administrateur.

    Aujourd'hui, le tutorat et l'administration relient les modules à un
    profil, filière et niveau (Squelette › Rattachement des modules,
    question 81) : un code de poste ouvre sur les modules publiés de sa
    filière, à son niveau. Un programme à la carte (question 50) peut le
    remplacer, marqué « profil dégradé ». Rien ne relie un module à un
    agent. L'accueil ne propose que le prochain module ; les autres sont
    dans Mes modules, groupés par bloc et repliés.
    - **a (recommandé)** : des modules confiés à l'agent. Sur sa fiche
      (Personnel), le formateur ou l'administrateur coche les modules
      publiés à suivre maintenant ; l'accueil de l'agent les présente en
      tête, chacun avec son évaluation à un clic. Le programme du profil
      reste la référence, visible ensuite. Contre : un geste par agent et
      par étape, et l'agent peut toujours ouvrir les autres modules de son
      profil.
    - **b** : un programme propre à l'agent : les modules cochés remplacent
      le programme du profil, l'agent ne voit qu'eux. Contre : un module
      exigé par la fiche d'habilitation peut manquer sans que rien ne le
      signale, et chaque agent se compose à la main.
    - **c** : ne rien relier de plus ; l'étape « M'évaluer » de l'accueil
      liste seulement les modules évaluables du profil, chacun avec son
      bouton. Contre : le formateur ne choisit rien, agent par agent.

    Précisée le 05/10/2026 par l'utilisateur, sans choix entre a, b et c :
    « Un utilisateur non tuteur et non administrateur ne doit avoir accès
    qu'à sa progression et ses données, pas d'accès à la gestion des
    modules. » Lue comme le sens de la demande : les modules d'un code de
    poste sont ceux que le tutorat ou l'administration lui donnent — le
    profil et le programme à la carte du code —, et le poste ne les compose
    plus. Fait le même jour (`DECISIONS.md`, « Le profil d'un code de poste,
    fixé par son code »). Confier des modules agent par agent (a ou b) n'est
    pas fait : à rouvrir si l'utilisateur le demande. Suite : question 101.

99. **Code de poste et identifiant d'agent : faut-il les relier ?** — posée
    le 05/10/2026, après la création d'un premier code de poste de
    préparateur et d'un premier identifiant d'agent.

    Les deux sont séparés depuis les questions 6 et 11. Le code de poste,
    créé dans Codes d'accès, ouvre le site sur une filière et un niveau.
    L'identifiant d'agent (`AG-001`, `AG-002`…), créé dans Personnel, suit
    une personne et n'a pas de code de connexion. Créer l'un ne crée pas
    l'autre. Le lien se fait à chaque session : connecté par le code de
    poste, l'agent saisit son identifiant et son code personnel dans
    Formation › Ma progression ; la première fois, il choisit ce code, que
    lui seul connaît. L'accueil « Mon habilitation » ne montre pas ce
    formulaire.
    - **a (recommandé)** : à la création d'un code de poste, une case crée
      l'identifiant d'agent suivant et le relie au code ; un code existant
      peut aussi être relié à un identifiant existant. Connecté par un code
      relié, l'agent ne saisit plus que son code personnel, choisi la
      première fois, et sa progression est rattachée. Un code non relié
      reste partagé, comme aujourd'hui. Contre : le code personnel reste à
      saisir à chaque session, et un code relié ne doit servir qu'à cette
      personne.
    - **b** : le même lien, sans code personnel : le code de poste suffit et
      la session est rattachée d'office. Contre : qui détient le code, y
      compris l'administrateur qui l'a généré, compose sous l'identité de
      l'agent ; la preuve que l'agent a lui-même passé l'évaluation
      s'affaiblit, alors que le rapport est opposable en audit.
    - **c** : ne rien relier ; placer seulement le rattachement en tête de
      « Mon habilitation ». Contre : deux saisies à chaque session, et aucun
      lien enregistré entre le code et l'agent.

    Tranchée le 05/10/2026 (choix a, réponse « À », valant « a »). Un code
    de poste se crée relié à l'identifiant suivant, ou se relie depuis sa
    carte ; connecté par lui, l'agent ne saisit que son code personnel, dès
    l'accueil, et le serveur refuse tout autre identifiant. Détail dans
    `DECISIONS.md`.

98. **Type et programme : le type d'un code de poste suit-il le métier de
    sa filière et de son niveau ?** — posée le 02/10/2026, conséquence des
    questions 95 à 97.

    Filières et niveaux appartiennent à un métier, celui de leur fiche
    d'habilitation : préparateur ; pharmacien / interne (niveaux PH-) ; aide
    en pharmacie (AP-) ; agent d'entretien (AE-). Le type n'y est pas
    relié : rien n'empêche un code de poste OPQ d'ouvrir le programme N1a
    d'un préparateur.
    - **a (recommandé)** : pour les codes de poste, le type fixe le métier —
      PREPARATEUR → préparateur ; PHARMACIEN et INTERNE → pharmacien /
      interne ; OPQ → aide en pharmacie ; ASH → agent d'entretien. Le
      serveur refuse une filière ou un niveau d'un autre métier ; tutorat et
      administration restent libres. Contre : si, dans l'unité, un OPQ n'est
      pas aide en pharmacie ou un ASH pas agent d'entretien, leurs codes ne
      peuvent plus recevoir le bon programme.
    - **b** : relier seulement PREPARATEUR, PHARMACIEN et INTERNE ; OPQ et
      ASH restent libres. Contre : un code de poste OPQ ou ASH peut encore
      ouvrir le programme d'un autre métier.
    - **c** : ne rien relier, comme aujourd'hui. Contre : l'accord entre le
      type et le programme repose sur la seule attention de qui crée le
      code.

    Tranchée le 02/10/2026 (choix a, réponse « À », valant « a »). Un code
    de poste ne prend plus qu'une filière et un niveau du métier de son
    type ; le formulaire les range par métier. Tutorat et administration
    restent libres. Détail dans `DECISIONS.md`.

97. **Rôle et type : l'administration réservée au type PHARMACIEN ?** —
    posée le 02/10/2026, conséquence des questions 95 et 96.

    Tout code d'administration porte le visa « pharmacien responsable », la
    signature, l'annulation et la purge (question 9). La question 9
    laissait à la procédure interne le soin de réserver ces codes au
    pharmacien responsable et à son suppléant : le site ne connaissait pas
    la fonction. Le type la lui donne désormais, mais rien n'empêche encore
    un code d'administration INTERNE, PREPARATEUR, OPQ ou ASH.
    - **a (recommandé)** : réserver l'administration au type PHARMACIEN ;
      tutorat et poste restent ouverts à tous les types. Le serveur refuse
      le reste. Contre : un interne ou un préparateur ne reçoit plus de code
      d'administration ; il passe par le tutorat, qui ne publie pas les
      modules et ne signe pas en pharmacien.
    - **b** : PHARMACIEN et INTERNE. Contre : un code d'administration
      d'interne signerait les rapports clos comme pharmacien responsable.
    - **c** : aucune restriction, comme aujourd'hui ; la procédure interne
      seule en répond. Contre : un code d'administration ASH-0 signerait les
      rapports comme pharmacien responsable, sans que rien ne l'arrête.

    Tranchée le 02/10/2026 (choix a, réponse « À », valant « a »). Le site
    ne crée plus de code d'administration que de type PHARMACIEN ; tutorat
    et poste restent ouverts à tous les types. La procédure interne garde
    sa part : le type dit « pharmacien », pas « pharmacien responsable ou
    suppléant ». Détail dans `DECISIONS.md`.

96. **Types de profil des codes : faut-il compléter la liste ?** — posée
    le 02/10/2026, suite de la question 95 : le « … » de « pharmacien -
    préparateur - OPQ - ASH … ».

    Le site nomme désormais les codes d'accès d'après quatre types :
    PHARMACIEN, PREPARATEUR, OPQ, ASH. Ajouter un type tient en une ligne
    de code.
    - **a (recommandé)** : ajouter INTERNE. Les internes changent chaque
      semestre : leurs codes se retrouvent d'une recherche « INTERNE » et se
      révoquent ensemble. Contre : un élève préparateur ou un externe n'a
      toujours pas de type à lui.
    - **b** : garder les quatre ; les internes prennent PHARMACIEN, comme
      dans la fiche « Pharmacien / interne ». Contre : en fin de semestre,
      rien ne distingue dans la liste les codes d'internes à révoquer.
    - **c** : ajouter INTERNE, CADRE et ETUDIANT. Contre : un type qui ne
      compte qu'une ou deux personnes, le cadre surtout, désigne presque
      quelqu'un ; les questions 6 et 29 ont tenu ce genre d'indice hors de
      la base.

    Tranchée le 02/10/2026 (choix a, réponse « À », valant « a »). INTERNE
    rejoint la liste, après Pharmacien : ses codes se nomment INTERNE-0,
    INTERNE-1… Détail dans `DECISIONS.md`.

95. **Code agent : quels codes reçoivent un format par profil ?** —
    posée le 02/10/2026, sur « Interdire la création d'un code agent déjà
    donné et imposer un format suivant le type de profil pharmacien -
    préparateur - OPQ - ASH … ».

    Deux sortes de codes sont remises aux agents :
    - les codes d'accès (Équipe › Codes d'accès) : le libellé se saisit
      librement, et rien n'empêche deux codes de porter le même ;
    - les identifiants d'agents (Équipe › Personnel) : le site les génère
      (AG-001, AG-002…), uniques, et ne les redonne jamais, même clos
      (question 6). Un doublon y est déjà impossible.

    - **a (recommandé)** : les codes d'accès. Le libellé n'est plus saisi :
      on choisit le type (pharmacien, préparateur, OPQ, ASH…) et le site
      nomme le code TYPE-n, au premier numéro jamais donné pour ce type, à
      partir de 0 : PHARMACIEN-0, PHARMACIEN-1, PREPARATEUR-0… Un numéro
      n'est jamais redonné, même après suppression du code, car le journal
      désigne un code par son libellé. Plus de champ libre où glisser un
      nom ; le rôle se choisit comme aujourd'hui. Contre : le libellé ne dit
      plus le poste (« Isolateur A ») ; filière et niveau restent affichés
      à côté.
    - **b** : les identifiants d'agents. AG-001 devient, selon le profil,
      par exemple PH-001, PPH-001, OPQ-001, ASH-001. Contre : l'identifiant
      dit la fonction, que les questions 6 et 29 ont tenue hors de la
      base ; dans une petite équipe, « ASH-001 » désigne presque une
      personne.
    - **c** : les deux. Contre : celui de b.

    La liste fermée des types (le « … ») fera la question suivante.

    Tranchée le 02/10/2026 (choix a, réponse « à », valant « a »). Le champ
    libre disparaît : on choisit le type de profil — Pharmacien,
    Préparateur, OPQ, ASH — et le site nomme le code TYPE-n, au premier
    numéro jamais donné pour ce type, à partir de 0. Le numéro d'un code
    supprimé n'est pas redonné ; un type hors de la liste est refusé par le
    serveur. Les codes existants gardent leur libellé, sauf renommage dans
    la base. Détail dans `DECISIONS.md`.

94. **Vue apprenant de l'administration : où placer l'interrupteur ?** —
    posée le 02/10/2026, sur « Peux-tu créer pour les administrateurs la
    possibilité d'avoir une vue apprenant avec un accès rapide en haut à
    gauche pour basculer rapidement avec un interrupteur d'une vue à
    l'autre ? ».

    Dans les trois cas :
    - l'interrupteur est réservé à l'administration ;
    - il bascule dans le mode test existant, où rien n'est enregistré
      (« Utilisateur test », bandeau en tête de page), et il en revient ;
    - chaque vue reprend là où on l'a quittée : la page d'administration
      d'un côté, la page de l'apprenant de l'autre, filière et niveau
      compris ;
    - sans profil choisi d'avance, l'apprenant test choisit sa filière et
      son niveau à l'écran, une fois. La page « Tester en apprenant » reste
      là pour lancer un test sur un profil précis.

    L'en-tête n'a pas de place pour un interrupteur sur téléphone : 12 px
    libres à 390 px, mesurés.
    - **a (recommandé)** : sur poste, en haut du volet de gauche, toujours
      visible, un clic. Sous 62 rem (tablette, téléphone), le volet
      n'existe pas : l'interrupteur passe en tête de l'Accès rapide. Contre :
      deux emplacements selon l'écran, et deux gestes sur tablette et
      téléphone (Menu, puis l'interrupteur).
    - **b** : dans l'en-tête, à droite du bouton Menu, là où il tient (vers
      150 px avec son libellé, estimé). En dessous d'environ 1 120 px, il
      passe en tête de l'Accès rapide. Contre : il prend la place de la
      barre de recherche, qui redevient une loupe jusque vers 1 340 px, ou
      disparaît.
    - **c** : en tête de l'Accès rapide seulement, à toutes les tailles.
      Contre : deux gestes partout ; panneau fermé, rien ne le montre.

    Tranchée le 02/10/2026 (choix a, réponse « À pour 94 », « À » valant
    « a »). Sur poste, l'interrupteur « Vue apprenant » est en haut du
    volet ; sous 62 rem, dans la ligne du titre de l'Accès rapide, sans la
    hausser. Il entre dans le mode test et en sort. Chaque vue reprend sa
    page, affichée depuis le haut : la page, pas l'endroit de la page.
    L'apprenant test reprend son profil, choisi une fois. « Terminer le
    test » ramène désormais là d'où le test est parti. Détail dans
    `DECISIONS.md`.

93. **Barre de recherche rapide en haut : que cherche-t-elle ?** — posée
    le 02/10/2026, sur « Ajoute une barre de recherche rapide en haut et la
    possibilité de retour à l'accueil par clic sur les logos en haut de
    page ». Les logos sont faits ; la recherche attend cette réponse.

    Aujourd'hui, « Rechercher un écran… » est dans l'Accès rapide (bouton
    Menu, ⌘K ou « / ») : elle trouve les écrans du menu, « À faire » et
    « Reprendre », aucun contenu. Chaque liste a sa propre recherche
    (question 91, lot 3).

    Place libre dans l'en-tête, mesurée le 02/10/2026 sous le code
    d'administration d'essai : 324 px à 1 280 px de large, 68 px à 1 024,
    44 px à 768, 12 px à 390, aucune à 320. Dans les trois cas : un champ
    sur poste ; sur tablette, une loupe qui l'ouvre ; sur téléphone, rien
    sans retirer un élément de l'en-tête, la recherche y reste celle du
    bouton Menu.
    - **a (recommandé)** : écrans et contenus. Chaque profil n'y trouve
      que ce que ses pages lui montrent déjà : les modules (titre, code du
      critère) pour tous ; pour le tutorat et l'administration, aussi les
      questions (énoncé), les documents, les agents (AG-…), les rapports
      (numéro) et les codes d'accès (libellé). Résultats groupés par
      nature, chacun menant à sa page. Contre : le plus long à faire ; la
      recherche, côté serveur, doit revérifier le profil source par
      source, sans quoi elle montrerait à un poste ce que ses pages lui
      cachent.
    - **b** : écrans seulement. La recherche de l'Accès rapide mise en
      vue : taper dans l'en-tête ouvre le panneau déjà filtré. Contre :
      aucun contenu trouvé ; une question, un agent ou un rapport se
      cherchent toujours dans leur liste.
    - **c** : écrans et modules, les mêmes pour tous. Contre : questions,
      agents, rapports et documents restent à chercher dans leur liste,
      alors que le tutorat et l'administration en ont le plus besoin.

    Tranchée le 02/10/2026 (choix b, réponse « B »). Dans l'en-tête, une
    barre « Rechercher un écran… » ouvre l'Accès rapide, curseur dans sa
    recherche ; une lettre tapée sur elle l'ouvre déjà filtré. Sa forme suit
    la place : champ, loupe, ou rien ; elle ne fait jamais passer l'en-tête
    sur deux lignes. Écart avec l'énoncé : c'est un bouton qui a l'allure
    d'un champ, et à la souris on tape dans le panneau. Le monogramme P cède
    sa place à la loupe de 992 à 1 055 px. Détail dans `DECISIONS.md`.

92. **Garder le filtre après une action** — posée le 02/10/2026, à la fin
    du lot 3 de la question 91. Sur sept écrans, une action faite sous un
    filtre ramène à la liste entière, filtre perdu : Codes d'accès
    (révoquer, réactiver, supprimer, réinitialiser), Signalements (traiter,
    rejeter), Personnel (clore, rouvrir, réinitialiser), Rattachement
    (régler, rétablir), Filières et Niveaux (modifier, supprimer), Mises en
    situation (modifier, supprimer : le module reste, la recherche non). La
    banque revient à sa vue, Documents aussi après une suppression.
    - **a (recommandé)** : ces actions reviennent à la liste filtrée, comme
      la banque ; une création ramène toujours à la liste entière, où
      paraît ce qu'on vient de créer. Contre : une quinzaine d'actions à
      reprendre, chacune vérifiant que l'adresse de retour reste celle de
      sa liste.
    - **b** : seulement Rattachement, Filières et Niveaux, où l'on règle
      ligne après ligne. Contre : deux comportements selon l'écran.
    - **c** : rien. Contre : il faut refiltrer après chaque action.

    Tranchée le 02/10/2026 (choix a, réponse « à », valant « a »). Les
    actions de ces écrans reviennent à la liste filtrée, refus compris ;
    les créations, à la liste entière. Deux écarts avec l'énoncé :
    Révoquer et Réactiver gardaient déjà le filtre (seuls leurs refus le
    perdaient), et Modules, omis de l'inventaire, le perdait aussi
    (Publier, Repasser en brouillon, Retirer, Supprimer) : traité de même.
    Détail dans `DECISIONS.md`.

91. **Accueil après connexion : quelle forme** — posée le 02/10/2026, sur
    « Il manque une page d'accueil qui s'affiche après la connexion qui
    pourrait être centrale en une organisation schématique et ludique du
    site utilisant des images sans trop de texte pour appeler les grandes
    fonctionnalités du site ? Fais-moi des propositions (ne remplace pas le
    bandeau menu et l'accès rapide) », avec quatre autres demandes : les
    arborescences toujours repliées, des introductions d'une ou deux
    phrases, les fonctions stratégiques reclassées dans les menus, des
    filtres et des listes déroulantes sur toutes les listes.

    Constat, sur la base de test locale, à 390 et 1 280 px :
    - l'administration et le tutorat arrivent sur « Accès » (tuiles, mode
      test, codes), soit 4,2 écrans de haut sur téléphone ;
    - l'agent arrive sur le programme, 9,2 écrans ;
    - aucun écran ne montre d'un coup d'œil les grandes fonctions.

    Proposition publiée sur claude.ai, privée : maquettes, menus avant et
    après, introductions réécrites. Dans les trois formes :
    - une page nouvelle après la connexion, pour tous les profils, chacun
      la sienne ;
    - bandeau, menu et accès rapide inchangés ; le programme garde son
      adresse ;
    - les chiffres sont ceux de « À faire » ;
    - les images sont les médaillons du site, légendées ;
    - « valider un module ne vaut pas habilitation » reste dit.

    Les trois formes :
    - **a (recommandé)** : le chemin. L'agent suit ses six étapes
      d'habilitation, les étapes 3 à 6 grisées. Le tutorat et
      l'administration suivent le circuit d'une question et d'un rapport
      (déposer, vérifier, publier, former, viser, suivre), avec ce qui
      attend à chaque arrêt. Contre : plus haut qu'une grille ; codes
      d'accès, Squelette, Réglages et Repères, qui ne sont pas des étapes,
      vont dans une rangée à part.
    - **b** : les tuiles. Une grille d'images légendées, une par grande
      fonction, et en tête ce qui attend. Contre : ni l'ordre des étapes ni
      le « 2 sur 6 » ne s'y voient ; elle redit en partie l'accès rapide.
    - **c** : la carte. Les grandes parties du menu en étoile autour d'un
      centre. Contre : la plus gourmande en place ; sur téléphone, elle
      redevient une grille sans ses traits.

    Dans les trois cas, les quatre autres points suivent la proposition,
    sauf avis contraire, en trois lots : arborescences et introductions,
    puis accueil et menus, puis filtres.
    - **Menus.**
      - « Accueil » en tête.
      - « Accès » devient « Codes d'accès » et rejoint un sous-menu
        « Équipe », avec « Personnel ».
      - « Journal » passe à Suivi.
      - « Tester en apprenant » passe à Modules, sur sa propre page.
      - « Dépôt documents » devient « Documents ».
      - Réglages garde Barème et Signature ; vide pour le tutorat, il
        quitte son menu.

      Ne changent pas : l'ordre des sous-menus, Squelette (question 81) et
      « Signalées » (question 89).
    - **Introductions.**
      - Une ou deux phrases en tête de 24 écrans, de 1 440 à 639 mots
        comptés sur le texte affiché.
      - Une règle utile au moment d'agir passe sous son bouton.
      - « Valider un module à l'écran ne vaut pas habilitation » reste sur
        le programme, l'évaluation et les Repères.
      - Le texte de formation des modules n'est pas touché.
    - **Arborescences.**
      - Repliées à l'arrivée, filtre actif compris : banque, couverture,
        Mes modules, programme d'une filière, programme à la carte,
        « aussi posée dans ».
      - Une branche ouverte le reste pendant la session.
      - Au retour d'un geste, la branche où l'on travaillait se rouvre.
      - Le menu n'est pas touché.
    - **Filtres.** La barre de la banque (recherche, listes déroulantes,
      « Plus de filtres », nombre retenu, « Tout effacer », filtres gardés
      dans l'adresse) sur ces écrans :
      - Codes d'accès, Rapports, Signalements, Modules, Documents ;
      - Personnel, Programmes à la carte, Mises en situation ;
      - Rattachement des modules, Filières et Niveaux ;
      - le programme complet des Repères ;
      - Pilotage et Statistiques.

    Pour écarter ou changer un point (une entrée de menu, une phrase),
    dites lequel.

    Tranchée le 02/10/2026 (choix a, réponse « À », valant « a »), mise en
    œuvre en trois lots. Lot 1, fait : les six arborescences s'ouvrent
    repliées, filtre compris, et une branche ouverte le reste le temps de
    la session ; les introductions de 22 écrans tiennent en une ou deux
    phrases, et ce qui servait au moment d'agir est passé sous le champ
    concerné. Lot 2, fait : après la connexion, chaque profil arrive sur
    son accueil — le chemin de l'agent (six étapes, les quatre hors du site
    grisées), le circuit du tutorat et de l'administration (six arrêts,
    comptés comme « À faire ») ; « Accueil » ouvre le menu, « Équipe »
    réunit codes d'accès et personnel, le journal passe à Suivi, « Tester
    en apprenant » à Modules sur sa propre page, « Dépôt documents »
    devient « Documents », Réglages quitte le menu du tutorat. Lot 3, fait
    en deux volets : la barre de la banque sur Codes d'accès, Rapports,
    Signalements, Modules et Documents, puis sur Personnel, Programmes à la
    carte, Mises en situation, Rattachement des modules, Filières, Niveaux,
    le programme complet des Repères, Pilotage et Statistiques. Sur sept
    écrans, une action faite sous un filtre ramène encore à la liste
    entière : question 92. Détail dans `DECISIONS.md`.

90. **Lot 3 de la refonte de la banque : lesquels faire** — posée le
    02/10/2026, après la question 89 (choix a), qui laissait le lot 3 à un
    choix point par point. Six points, aucun commencé :
    1. pages d'erreur à la charte ;
    2. la même barre de filtres sur Pilotage et Statistiques ;
    3. en-têtes plus courts sur téléphone ;
    4. un filtre pour le journal ;
    5. un repli opaque quand le système demande moins de transparence ;
    6. une remise en ordre des jetons du CSS.

    Constaté depuis le lot 1 : un geste en lot écrit une ligne au journal
    par question, et l'écran du journal ne montre que les 300 dernières
    actions. Valider les 53 questions du pool en prend 53.
    - **a (recommandé)** : le filtre du journal seulement (point 4) : par
      action, par date, par question, au-delà des 300 dernières. Contre :
      les cinq autres restent en attente.
    - **b** : les points 2, 3 et 4, ceux qui se voient chaque semaine.
      Contre : trois chantiers d'un coup sur des écrans qui marchent ;
      Pilotage et Statistiques ont leurs propres filtres, à reprendre.
    - **c** : aucun pour l'instant. Contre : le journal se lira de plus en
      plus mal à mesure des gestes en lot.

    Pour un autre assortiment, donnez les numéros.

    Tranchée le 02/10/2026 (choix a, réponse « À », valant « a ») et mise
    en œuvre : le journal se filtre par action, par période en jours de
    Paris et par cible, et se lit page après page, 300 lignes par page,
    au-delà des 300 dernières. Une action ou une cible du tableau filtre
    sur elle ; chaque question de la banque mène à ses lignes, pour
    l'administration. Les points 1, 2, 3, 5 et 6 ne sont pas faits.
    Détail dans `DECISIONS.md`. Le point 2 l'est depuis, par la question 91
    (lot 3, 02/10/2026) : Pilotage et Statistiques ont la barre de la
    banque.

89. **Reclasser plusieurs questions d'un coup : que devient une question
    validée** — posée le 01/10/2026, sur « Faire en sorte dans la gestion des
    questions de pouvoir sélectionner plusieurs questions de la banque pour
    les reclasser simultanément et pour pouvoir les sélectionner pour
    plusieurs module. Améliore le système de filtre et le menu […] », avec
    un prompt de refonte de tableau de bord, à « proposer avant d'agir ».

    **Reposée le 02/10/2026**, après la question 88 (choix a). Le
    reclassement en lot existe désormais (« Classer dans un module »), avec
    la règle actuelle : une validée reclassée repasse « à vérifier », et
    celui qui la classe devient son auteur courant. Les 22 questions du pool
    sont « à vérifier » : la réponse ne change rien pour elles. Elle décide
    de la règle des questions validées, pour le reclassement déjà fait et
    pour les gestes qui restent au lot 1 (poser aussi dans, niveau, statut).
    - **a (recommandé)** : la règle ne change pas. Contre :
      - deux temps à chaque reclassement d'une validée ;
      - elle sort des tirages jusqu'à sa revalidation ;
      - un tuteur ne revalide pas ce qu'il a lui-même reclassé.
    - **b** : les gestes en lot gardent le statut, le contenu ne changeant
      pas ; chaque changement est tracé au journal, avant et après. Contre :
      cela déroge à la question 74, et une question validée pour un module
      peut être posée à d'autres agents, ailleurs, sans second regard.
    - **c** : le niveau et « aussi posée dans » gardent le statut ; changer le
      module d'origine, c'est-à-dire reclasser, remet « à vérifier ». Contre :
      deux règles à retenir, et ajouter un module expose quand même la
      question à d'autres agents sans second regard.

    Sauf réserve de votre part, une réponse vaut accord pour la suite du lot
    1 et pour le lot 2. Le lot 3 attend un choix point par point.

    Tranchée le 02/10/2026 (choix a, réponse « 89 à », « à » valant « a »)
    et mise en œuvre : la règle ne change pas. Classer, poser aussi dans,
    retirer d'un module et changer le niveau en lot remettent une validée
    « à vérifier », celui qui agit devenant son auteur courant ; le statut
    en lot suit les boutons de chaque question, quatre yeux question par
    question. Sans réserve, la suite du lot 1 et le lot 2 sont faits ; la
    suppression en lot, proposée à part, ne l'est pas. Le lot 3 fait
    l'objet de la question 90. Détail dans `DECISIONS.md`.

    **Première version, du 01/10/2026**, avec le détail des lots. Proposé le
    même jour ; rien n'est modifié avant accord.
    - **Lot 1, actions en lot.** Une case par question, dans l'arborescence
      et dans la liste, et une par module. « Tout sélectionner » ne prend que
      ce que montrent les filtres. Une barre d'actions :
      - classer dans un module (le module d'origine) ;
      - poser aussi dans plusieurs modules, ou retirer d'un module ;
      - changer le niveau ;
      - changer le statut, la règle des quatre yeux jouant question par
        question.

      L'effet est chiffré avant d'appliquer, et chaque question garde sa
      ligne au journal. La suppression en lot, réservée à l'administration,
      est proposée à part : elle servirait la question 88 a. (Note du
      02/10/2026 : la question 88, reposée, ne demande plus d'effacer ; c'est
      le reclassement en lot qui la servirait.)
    - **Lot 2, filtres et menu.**
      - Recherche dans l'énoncé, les propositions, la justification et
        l'identifiant.
      - Trois filtres visibles, les autres repliés ; deux filtres nouveaux,
        par dépôt et par signalement ; les filtres actifs en puces ; un tri.
      - Présentation resserrée, et couverture de la vue Liste repliée.
      - « À vérifier » et « Signalées » au menu.
    - **Lot 3, au choix, point par point.**
      - Pages d'erreur à la charte.
      - La même barre de filtres sur Pilotage et Statistiques.
      - En-têtes plus courts sur téléphone.
      - Un filtre pour le journal.
      - Un repli opaque quand le système demande moins de transparence.
      - Une remise en ordre des jetons du CSS.
    - **Écarté du prompt**, le verre dépoli clair aux couleurs de la charte
      restant tel quel : le fond sombre bleu nuit et violet, Tailwind, une
      bibliothèque de graphiques, la translation au survol, les squelettes de
      chargement et les données inventées.

    Constaté dans le code : toute modification d'une question, rattachements
    et niveau compris, la remet « à vérifier » et fait de celui qui
    enregistre son auteur courant (questions 12 et 74). Une action en lot
    suit cette règle, ou en change. Relevé en passant, à corriger avec le
    lot 1 :
    - « Retirer l'illustration » ne retire rien d'une question existante ;
    - « Nouvelle question » annonce un statut « validée » que le serveur
      refuse depuis la question 12.

    Trois lectures :
    - **a (recommandé)** : la règle ne change pas. Reclassée, la question
      repart « à vérifier ». « Valider » en lot la revalide d'un geste :
      par un autre code, ou par l'administration, tracé « validée par son
      auteur ». Contre :
      - deux temps à chaque reclassement ;
      - les questions reclassées sortent des tirages jusqu'à leur
        revalidation ;
      - un tuteur ne revalide pas ce qu'il a reclassé.
    - **b** : le reclassement garde le statut, puisque le contenu (énoncé,
      propositions, corrigé, justification) ne change pas. Chaque changement
      est tracé au journal, avant et après. Contre : cela déroge à la
      question 74, et une question validée pour un module peut être posée à
      d'autres agents, ailleurs, sans second regard.
    - **c** : le niveau et « aussi posée dans » gardent le statut ; changer
      le module d'origine remet la question « à vérifier ». Contre : deux
      règles à retenir, et ajouter un module expose quand même la question à
      d'autres agents sans second regard.

    Sauf réserve de votre part, une réponse vaut accord pour les lots 1 et
    2. Le lot 3 attend un choix point par point.

88. **Banque du pool en ligne : 22 questions dans le mauvais module** —
    posée le 01/10/2026, reposée le 02/10/2026 sur « Repose les questions 88
    et 89 une par une ».

    **Reposée le 02/10/2026.** La première version, plus bas, est dépassée :
    le 01/10 à 23 h 44, le Word a été redéposé et les 37 anciennes questions
    effacées. Constaté le 02/10, en lecture seule, dans la base en ligne :
    - Le contenu est juste :
      - 53 questions, toutes « à vérifier », jamais modifiées ;
      - corrigés, niveaux et formats identiques au Word ;
      - une justification sous chacune des 265 propositions ;
      - les 6 illustrations (5 KIMO et le Duoperf) ;
      - aucune n'est aussi posée ailleurs, ni signalée.
    - 22 questions sont dans le mauvais module :
      - les 9 dernières du module 2 (questions 9 à 17 du Word, de « règles
        d'hygiène et de tenue en ZAC » à la QIM « bris de flacon sous
        isolateur ») sont dans le module 3 ;
      - les 13 du module 6 (questions 41 à 53, circuit de la préparation)
        sont dans le module 4, le module 6 n'existant pas en ligne.
    - Cause : le dépôt ne reconnaît aucun en-tête « Module N — … » du Word,
      aucun titre de module en ligne ne commençant ainsi (« Pool de
      manipulation - (Module N) »). Les 53 questions arrivent « à choisir »,
      et l'aperçu fait choisir le module de chacune. Les modules 2 et 3
      parlent tous deux d'hygiène.
    - Validées en l'état, les 22 seraient tirées dans l'évaluation du
      mauvais module. Les 31 autres sont à leur place.

    Préalable commun : créer le module 6 à l'écran (filière du pool, N2R).
    - **a (recommandé)** : les reclasser en deux gestes avec la sélection
      multiple (question 89, lot 1), une fois en ligne : les 9 vers le module
      2, les 13 vers le module 6. Elles sont « à vérifier » : la règle que
      tranche la question 89 ne change rien pour elles. Contre : attendre que
      le lot 1 soit fait et redéployé.
    - **b** : les déplacer maintenant, une à une, dans l'éditeur
      (« Modifier », module, « Enregistrer »), 22 fois. Contre : 22 gestes,
      avec le risque d'erreur qui a produit la situation actuelle.
    - **c** : je les déplace dans la base par un script, d'après la
      correspondance établie le 02/10 : le module seul, et une ligne au
      journal pour chacune. Contre : écriture directe en production, hors de
      l'écran ; exige « fais-le dans la base ».

    Hors question, sauf avis contraire : le dépôt reliera « Module 2 — … » au
    seul module dont le titre contient « Module 2 » ; si plusieurs modules
    répondent, la question reste à choisir. Cela ne touche que les dépôts à
    venir.

    Tranchée le 02/10/2026 (choix a, réponse « A pour la question 88 ») et
    mise en œuvre : sélection multiple dans la banque et « Classer dans un
    module » ; dépôt qui relie « Module N — … » ; module 6 créé en ligne par
    le pharmacien responsable le même jour. Les 22 questions se reclassent
    depuis la banque une fois le site redéployé. Détail dans `DECISIONS.md`.

    **Première version, du 01/10/2026, dépassée le soir même** (« Banque du
    pool déjà en ligne : la redéposer, ou la corriger sur place »), posée sur
    « Peux-tu vérifier que toutes les questions du niveau N2R ont bien chaque
    justification rattachée aux propositions de la question ? […] Est-ce que
    les illustrations des KIMO ont été réintégrées ? ». Constaté le même jour,
    en lecture seule, dans la base en ligne :
    - 37 questions N2R, dans les modules 1 à 4 du pool, toutes « à vérifier ».
      Elles ont été déposées en une fois, le 01/10 à 18:49, par la version
      du site d'alors.
    - Aucune ne porte de justification sous ses propositions, ni d'image. La
      question 85 laisse son texte unique à une question déjà déposée, et la
      question 84 n'agit qu'au dépôt.
    - Comparées au Word relu par le dépôt actuel :
      - 34 sont identiques (corrigé et niveau) ;
      - 3 sont fausses : la QIM sur l'attribution des rôles aux postes de PPH
        est sans corrigé, et deux QCM KIMO du module 4 portent le corrigé et
        le niveau d'une autre question ;
      - 16 sont absentes : les 13 du module 6, qui n'existe pas en ligne, et
        3 QCM KIMO du module 4, avalées par la question précédente.
    - D'ici là, aucune n'est tirée, faute d'être validée. Les trois fausses
      ne doivent pas être validées.

    Un nouveau dépôt du Word ne trouverait pas les modules : « Module 1 : … »
    ne répond qu'à un titre qui commence par « Module 1 », et les modules en
    ligne s'appellent « Pool de manipulation - (Module 1) ».

    Trois lectures :
    - **a (recommandé)** : redéposer le Word, et effacer les 37. Trois
      préalables :
      - le site est redéployé ;
      - le module 6 est créé (filière du pool, N2R) ;
      - le dépôt apprend à relier « Module 1 : … » au seul module dont le
        titre contient « Module 1 ».

      Les 37 s'effacent depuis la banque, une à une. Elles peuvent aussi
      s'effacer d'un coup dans la base, sur « fais-le dans la base ». Résultat :
      53 questions, la justification sous chaque proposition, 6 illustrations,
      et les corrigés et niveaux du Word. Contre : 37 questions effacées puis
      recréées, sous de nouveaux identifiants (rien ne les cite aujourd'hui).
      Les 3 tableaux des plages restent hors du site, une question ne portant
      qu'une image.
    - **b** : corriger sur place, question par question :
      - « Répartir » sur chacune des 37 ;
      - les trois corrigés repris à la main ;
      - les images des deux questions KIMO présentes, ajoutées à la main ;
      - les 16 manquantes déposées à part, depuis un extrait du Word : elles
        arrivent avec leur image.

      Contre : une quarantaine de gestes. Les deux questions qui en ont avalé
      d'autres gardent leurs lignes dans leur texte, à nettoyer à la main.
    - **c** : je corrige directement dans la base, par un script, en gardant
      les 37 identifiants, et j'ajoute les 16 manquantes. Contre : une
      écriture directe en production, hors de l'aperçu du dépôt, que vous
      n'auriez pas relu ; exige « fais-le dans la base ».

87. **Schémas du rattachement des questions : dans le site, ou seulement sur
    la page à part** — posée le 01/10/2026, sur « Je ne vois pas non plus
    apparaître les logigrammes sur Rattachement des questions : peux-tu le
    rendre plus accessible ? ». Sur iPhone, les deux schémas de la page
    « Rattachement des questions » étaient coupés à droite : dessinés pour un
    écran large, ils défilaient de côté dans leur cadre. Fait le jour même :
    ils se redessinent en colonne sous 720 px de large, la page est
    republiée au même lien (version 3), et ses constats suivent les
    questions 85 et 86. Cette page reste hors du site, sur claude.ai, privée.

    Trois lectures :
    - **a (recommandé)** : les deux schémas entrent aussi dans le site, sur une
      page « Rattachement des questions » du menu Squelette, à côté de
      « Rattachement des modules ». Un lien y mène depuis le dépôt des
      questions et depuis la banque. Même dessin, en colonne sur téléphone.
      Contre : un écran de plus à tenir à jour quand le modèle change ; les
      schémas sont fixes, ils ne lisent pas la base.
    - **b** : la page à part suffit, et le site n'y renvoie pas. Contre : elle
      est sur claude.ai, privée : un tuteur ne l'ouvre pas sans partage, et il
      faut garder le lien.
    - **c** : comme a, et le schéma se remplit des réglages réels d'un profil
      choisi (filière et niveau) : ses modules, avec leurs questions validées
      et à vérifier. Contre : beaucoup plus de travail ; la page d'une filière
      en donne déjà une partie (programme par niveau cible).

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre : page
    « Rattachement des questions » du sous-menu Squelette
    (`/admin/rattachement-questions`), ouverte au tutorat et à
    l'administration, et liée depuis le dépôt et la banque. Elle porte les
    deux schémas, dessinés en colonne quand leur cadre fait moins de 920 px.
    Corrigé au passage, ici et sur la page à part : l'en-tête dit que c'est le
    module qui ouvre un niveau, les étiquettes de profil d'une question ne
    faisant que la restreindre ; les règles « sans filière » et « sans
    niveau » sont précisées « module déposé ». Détail dans `DECISIONS.md`.

86. **Module déposé sans niveau coché : proposé à tous les niveaux, ou à
    aucun** — posée le 01/10/2026, relevée en préparant les modules 1 à 9 du
    pool de manipulation (`DECISIONS.md`, « Relevé au passage, non traité »).
    Le formulaire d'un module dit « aucun coché : tous niveaux » ; la liste
    des modules et la page du module disent « tous niveaux » ; le tirage et la
    banque le lisent ainsi. Le programme d'un agent, filtré par son niveau,
    l'écarte pourtant : accueil (`app/page.tsx`), tableau de bord
    (`components/TableauDeBord.tsx`), ordre du parcours (`content/ordres.ts`).
    Un tel module n'est proposé à aucun agent qui a un niveau.

    Trois lectures :
    - **a (recommandé)** : le programme suit le formulaire. Sans niveau coché,
      le module est proposé à tous les niveaux de ses filières, comme au
      tirage et en banque. Contre : un module déjà déposé sans niveau entre,
      dès la mise en ligne, au programme des agents de tous les niveaux de
      ses filières. La liste des modules les montre (« tous niveaux ») : à
      regarder avant de déployer.
    - **b** : un module porte au moins un niveau. Le formulaire refuse
      l'enregistrement sans niveau, et la liste signale ceux qui n'en ont
      pas. Contre : un module pour tous les niveaux se coche niveau par
      niveau, et un niveau créé plus tard ne s'y ajoute pas.
    - **c** : le programme ne change pas. Les écrans disent « aucun niveau :
      proposé à aucun agent qui a un niveau », et le tirage et la banque s'y
      alignent. Contre : « aucun coché » ne sert plus à rien, et des
      questions tirées aujourd'hui ne le seraient plus.

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre : sans
    niveau coché, un module est proposé à tous les niveaux de ses filières —
    accueil, tableau de bord, ordre du parcours, programme d'une filière —,
    comme au tirage et en banque. La page d'une filière le lit « tous
    niveaux ». Les modules déjà déposés sans niveau sont à regarder dans la
    liste des modules avant la mise en ligne. Détail dans `DECISIONS.md`.

85. **Justification d'une question déposée : un seul texte, ou une par
    proposition comme chez Flore** — posée le 01/10/2026, sur « sur les 40
    questions déposées en cours de vérification, y a-t-il bien un
    rattachement entre la question et la justification de la réponse ? Sinon,
    prévoir toujours ce rattachement comme pour les quiz de Flore ».
    Aujourd'hui, le rattachement existe, mais à la question entière. Au
    dépôt, les lignes « Extrait A : … » à « Extrait E : … » et « Pièges : … »
    sont mises bout à bout en un seul texte. Ce texte s'affiche sous la
    correction, après « Votre réponse » et « Attendu ». La banque du pool
    porte un extrait pour chaque proposition de ses 53 questions ; 52 ont une
    ligne « Pièges », 41 une source. Chez Flore, chaque proposition porte sa
    justification et son extrait, affichés sous elle à la correction
    (`Prop.j` et `Prop.ref`, dépôt Quiz-Flore).

    Trois lectures :
    - **a (recommandé)** : comme chez Flore, la justification se range par
      proposition.
      - Au dépôt, « Extrait B : … » et le piège de B (« B mauvaise
        attribution ») vont à la proposition B. Une proposition sans extrait
        est signalée dans l'aperçu.
      - À la correction, chacun s'affiche sous sa proposition, marquée juste
        ou fausse. La justification libre de la question et sa source restent
        dessous, comme aujourd'hui.
      - Dans l'éditeur, un champ par proposition. Pour une question déjà en
        banque, un bouton « Répartir sous les propositions » remplit ces
        champs depuis son texte unique ; on vérifie, puis on enregistre.
      Contre : le modèle des questions, l'éditeur, la correction et l'écran
      de vérification changent. Ces justifications restent au serveur
      jusqu'à la réponse, comme le corrigé. Les 40 questions déposées
      demandent chacune ce clic et une relecture, au moment de leur
      vérification.
    - **b** : rien ne change en base. À l'affichage, le texte unique est
      découpé lettre par lettre (« A : … ; B : … »), et chaque morceau va
      sous sa proposition, y compris pour les 40 déjà déposées. Contre : le
      découpage devine les lettres dans un texte libre, que l'éditeur laisse
      réécrire. Un texte retouché à la main (« A et B : … ») serait mal
      coupé, sans que rien ne le signale, et personne ne relit la coupe :
      l'éditeur garde un seul texte.
    - **c** : le texte reste unique. Le dépôt signale, et l'écran de
      vérification marque, toute question sans justification, sans extrait
      pour l'une de ses propositions, ou sans source. Contre : l'agent lit
      toujours un bloc après la correction, pas l'explication sous chaque
      proposition.

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre : au
    dépôt, l'extrait, le piège et la justification écrite lettre par lettre
    vont à leur proposition ; ils s'affichent sous elle à la correction, au
    rapport, dans l'aperçu et en banque, et ne partent pas au navigateur
    avant la réponse. Dans l'éditeur, un champ par proposition, et « Répartir
    sous les propositions » pour une question au texte unique. Essayée sur
    les 53 questions de la banque du pool, la répartition redonne exactement
    le nouveau dépôt. Détail dans `DECISIONS.md`.

84. **Illustrations dès le dépôt : les images du fichier Word** — posée le
    01/10/2026, sur « Permettre l'ajout d'illustration d'image dès le
    dépôt ». Aujourd'hui, une image n'arrive avec un dépôt qu'à deux
    conditions : le fichier image est joint à part, dans le champ « Images »
    du dépôt, et une ligne « Image : nom-du-fichier.png » de la question le
    nomme. Les images collées dans un fichier Word sont ignorées. L'aperçu
    dit alors « l'image se choisit dans l'éditeur », c'est-à-dire après
    l'ajout, question par question. La banque du pool de manipulation compte
    six questions illustrées et neuf images collées. Trois questions en
    portent deux : la photographie d'un manomètre KIMO et le même tableau
    des plages de référence. Le site n'accepte qu'une image par question.

    Trois lectures :
    - **a (recommandé)** : le site reprend les images collées dans le fichier
      Word et rattache chacune à la question où elle se trouve, avec sa ligne
      « Description de l'image ». L'aperçu permet aussi d'ajouter, de changer
      ou de retirer l'image d'une question avant l'ajout à la banque. Une
      question à deux images garde la première, la photographie ; la seconde
      est signalée dans l'aperçu. Contre : le tableau des plages ne
      s'affiche pas avec les trois questions KIMO, sauf à le fondre à la main
      avec la photographie avant le dépôt ; leurs propositions citent déjà les
      plages utiles. Les images du Word ne sont pas réduites : au-delà de
      2 Mo, une image est refusée, et l'aperçu le dit.
    - **b** : a, et une question à deux images les reçoit toutes les deux,
      assemblées côte à côte en une seule image par le navigateur, à
      l'aperçu. Contre : plus de code et d'essais. Sur téléphone, deux images
      côte à côte deviennent petites ; l'agrandissement au toucher reste.
    - **c** : l'aperçu seulement. L'image de chaque question s'y ajoute avant
      l'ajout à la banque, sans lecture des images du Word. Contre : pour la
      banque du pool, six images à enregistrer depuis Word, puis à choisir
      une à une.

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre : les
    images collées dans un .docx arrivent sur leur question, avec leur
    description ; la première d'une question vaut, les suivantes sont
    signalées. Dans l'aperçu, hors schéma, une image s'ajoute, se change ou
    se retire avant l'ajout à la banque. Relue sur la banque du pool : six
    questions illustrées, les trois tableaux des plages signalés. Détail dans
    `DECISIONS.md`.

83. **Table de correspondance identifiant ↔ agent : le fichier seul, ou
    relié au site** — posée le 28/09/2026, sur « Crée une table de
    correspondance local pour la mise en relation du N° anonymat et des
    données nominatives de l'agent (conservation en local sur réseau
    sécurisé) ». Déjà tranché : la correspondance est un fichier tenu par le
    pharmacien responsable sur le réseau de l'établissement, dans un dossier
    à droits restreints, lisible par les tuteurs qui visent, jamais sur le
    site (question 28, choix a) ; le DPO en a validé le principe le
    19/09/2026. Aucun modèle n'existe encore : à la création d'un
    identifiant, le site dit seulement de noter la correspondance « dans la
    liste tenue hors du site », et le nom se saisit à la main à chaque
    édition de rapport.

    Trois lectures :
    - **a (recommandé)** : un classeur Excel vierge, que je fabrique et vous
      remets ; le site ne change pas. Une ligne par identifiant : identifiant
      (`AG-NNN`), nom, prénom, fonction, date de création de l'identifiant,
      créé par, remis à l'agent le, clos le. Rien d'autre, ni matricule ni
      date de naissance : le nom et le prénom suffisent à retrouver qui est
      `AG-017`. Une feuille « Mode d'emploi » dit où le classeur est rangé,
      qui y écrit, ce qu'on n'en fait jamais (l'envoyer par courriel, le
      déposer sur le site) et qu'il se détruit avec le dossier
      d'habilitation. Garde-fous : identifiant au format `AG-NNN`, doublon
      refusé. Contre : tout reste à la main. L'identifiant se recopie à sa
      création, un oubli ne se voit qu'en comparant avec l'écran Personnel,
      et le nom se ressaisit à chaque édition.
    - **b** : a, et le site lit le classeur dans le navigateur. Choisi dans
      le dossier réseau à chaque usage, jamais envoyé au serveur ni gardé
      par le navigateur, il affiche le nom à côté de l'identifiant dans
      l'administration et préremplit le nom à l'édition. Contre : le code du
      site manie alors les noms. Une version fautive ou compromise pourrait
      les transmettre : le principe validé par le DPO s'affaiblit et devrait
      lui être soumis à nouveau. Plus de code et d'essais.
    - **c** : a, mais le classeur se télécharge depuis l'écran Personnel,
      prérempli des identifiants existants (dates et état, aucun nom) ; les
      noms se complètent dans le dossier réseau. Contre : le site change, et
      chaque téléchargement fait une copie de plus. Deux versions peuvent
      coexister, et une copie complétée peut rester dans « Téléchargements »,
      hors du dossier protégé.

    Tranchée le même jour (choix a, réponse « a ») et mise en œuvre :
    `docs/modeles/table-correspondance-agents.xlsx`, fabriqué par
    `scripts/modele-correspondance.py`. Feuille « Correspondance » aux huit
    colonnes, identifiant contrôlé (format du site, doublon refusé, rouge si
    collé) ; feuille « Mode d'emploi ». Le site ne change pas ; un test
    garde le modèle vierge. Restent `[à compléter]` le chemin et les droits,
    `[à préciser]` si les tuteurs écrivent la ligne, `[à vérifier]` le
    comportement sous Excel. Détail dans `DECISIONS.md`.

82. **Introduction : ce que vise « ne quitte pas direct »** — posée le
    27/09/2026, sur la réponse « Mais ne quitte pas direct ». Aujourd'hui
    (commit 24a4ea6) :
    - un clic ou un toucher pendant la séquence ne ferme pas : il floute le
      pourtour et montre « Passer l'introduction ». Le bouton ferme, par un
      fondu de 0,4 s ;
    - dans les deux dernières secondes, pendant que le logo rejoint
      l'en-tête, le bouton est déjà sorti : un clic ferme directement ;
    - une touche, Échap ou la molette ferment directement, à tout moment.
      Sur la page de connexion, la touche frappée entre dans le champ du
      code.

    Trois lectures :
    - **a (recommandé)** : un clic ne ferme plus jamais, même dans les deux
      dernières secondes. Il n'y fait rien : l'introduction finit seule.
      Touches, Échap et molette ne changent pas. Contre : si la demande
      visait aussi la molette ou la sortie, elles restent telles quelles.
    - **b** : a, et la molette ne ferme plus : comme le clic, elle floute le
      pourtour et montre le bouton. Seules les touches ferment encore.
      Contre : un défilement au pavé tactile ne suffit plus ; il faut viser
      le bouton.
    - **c** : a, et passer ne coupe plus net. Le bouton ou une touche mènent
      à la fin de la séquence : le logo entier rejoint l'en-tête pendant que
      le papier se replie. La sortie dure 1,9 s au lieu d'un fondu de 0,4 s.
      Contre : passer prend 1,5 s de plus, et le saut vers le logo est une
      coupe.

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre : un
    clic ou un toucher ne ferme jamais l'introduction. Dans les deux
    dernières secondes, il ne fait rien, pas même montrer le flou ou le
    bouton : l'introduction finit seule. Bouton, touches, Échap et molette
    inchangés. Le parcours de bout en bout le vérifie. Détail dans
    `DECISIONS.md`.

81. **Squelette de la formation : un menu, et jusqu'où le rendre
    modifiable** — posée le 25/09/2026, sur la réponse à la question 80.
    Aujourd'hui :
    - se créent ou se règlent à l'écran : les filières et les niveaux
      (Réglages › Référentiel), le rattachement des modules du code
      (Modules › Modules), l'ordre (Modules › Ordre), les programmes à la
      carte, les paliers du tirage par niveau cible (Réglages › Barème) ;
    - sont écrits dans le code, sans écran : les quatre métiers, les sept
      blocs de compétence, les 53 critères, les trois niveaux des
      questions, les deux parcours et la périodicité de revalidation.

    Depuis la question 80 (choix a, même jour), chaque filière a sa page
    (Modules › Filières) : fiche, niveaux, programme. Elle prendrait place
    dans le sous-menu proposé ci-dessous.

    « Niveaux d'avancement » est lu comme les trois niveaux des questions —
    initial, intermédiaire, avancé — et leurs paliers par niveau cible : le
    seul autre jeu de niveaux du site `[à confirmer]`.

    Dans tous les cas : un sous-menu « Squelette de la formation » de
    l'Administration, une page par élément. Le Référentiel s'y scinde en
    Filières et Niveaux ; l'ordre, les programmes à la carte, le
    rattachement des modules et les paliers du tirage y passent. Les droits
    ne changent pas. Trois choix sur ce qui devient modifiable :
    - **a (recommandé)** : les blocs de compétence se créent et se
      modifient comme les filières — un dépôt corrige un bloc de la fiche
      ou en ajoute un —, et un module déposé reçoit un bloc. Les trois
      niveaux des questions se renomment ; leur nombre reste fixe, le
      tirage et le barème étant bâtis sur trois. Métiers, critères et
      parcours s'affichent en lecture. Contre : huit écrans lisent les blocs
      (accueil, repères, page d'un module, banque, programmes, statistiques,
      pilotage, référentiel) et passent sur la liste servie ; un bloc ajouté
      reste vide tant qu'aucun module ne s'y rattache.
    - **b** : rassembler seulement ; blocs, métiers, critères et niveaux
      des questions restent ceux du code, en lecture. Contre : les blocs ne
      se créent pas, contrairement à la demande.
    - **c** : a, et les critères et les métiers se créent et se modifient
      aussi (par métier : libellé, niveau, caractère obligatoire, bloc).
      Les fiches des trois autres métiers se saisiraient alors sur le site,
      sans attendre le passage du dépôt en privé. Contre : le plus gros
      changement depuis le début — les critères sont lus par presque tous
      les écrans, par les rapports et par les prompts —, la fiche transcrite
      cesse d'être la seule référence, et chaque critère ajouté ouvre un
      module à rédiger. Peut suivre a, dans un second temps.

    Tranchée le 26/09/2026 (choix a, réponse « 81 À ») et mise en œuvre :
    sous-menu Squelette ; Filières et Niveaux ; blocs créables et
    modifiables, un module déposé rangé dans un bloc ; niveaux des questions
    renommables, leurs noms copiés dans le résultat scellé, le tirage par
    niveau cible réglé sur leur page ; réglage des modules du code sur la
    page Rattachement des modules. La lecture de « niveaux d'avancement »
    n'a pas été corrigée par la réponse. Détail dans `DECISIONS.md`.

80. **Filières : les créer, les gérer, les modifier** — posée le
    25/09/2026, sur demande (« créer la possibilité de créer et gérer et
    modifier les filières »). Existant, Réglages › Référentiel,
    administration seule :
    - « Ajouter une filière » : libellé, identifiant (déduit du libellé),
      métier, description, pictogramme, rang, blocs de compétence ;
    - sur chaque filière, « Modifier » les mêmes champs, la désactiver
      (case « Proposée dans les listes de rattachement ») ou « Supprimer le
      dépôt » : une filière ajoutée disparaît, une filière de la fiche
      reprend son libellé d'origine.

    Ce qui ne se fait pas depuis la filière :
    - ses modules se cochent module par module, dans le réglage de chacun
      (Modules › Modules) ; son ordre se règle dans Modules › Ordre, ses
      niveaux dans la section Niveaux du Référentiel ;
    - avant de la désactiver ou de supprimer son dépôt, rien ne dit ce qui
      la cite : modules, documents, codes de poste, ordres, questions
      étiquetées ;
    - son identifiant ne change plus après la création ;
    - aucun lien des menus ne dit « Filières ».

    Trois choix :
    - **a (recommandé)** : une page par filière, ouverte depuis le
      Référentiel et depuis un lien « Filières » du menu Modules :
      - sa fiche : les champs actuels ;
      - ses niveaux, avec l'ajout d'un niveau déjà rattaché à elle ;
      - son programme : tous les modules, à cocher ou décocher ici, le
        tronc commun listé à part. Le rattachement reste enregistré dans le
        réglage du module, le même qu'à l'écran Modules ;
      - ce qui la cite, lu avant de la désactiver ou de la supprimer, et un
        lien vers son ordre.

      Contre : deux chemins mènent au même rattachement ; un module du
      code ainsi changé devient un écart à la fiche, signalé comme
      aujourd'hui ; un module ne peut pas y perdre sa dernière filière (il
      reviendrait à celles de la fiche, ou passerait au tronc commun) : la
      page le refuse et dit pourquoi.
    - **b** : rendre l'existant visible : le lien « Filières » ouvre la
      section du Référentiel, où chaque filière liste ses modules en
      lecture, avec un lien vers le réglage de chacun. Contre : composer
      une filière reste un aller-retour module par module.
    - **c** : a, et changer l'identifiant d'une filière, reporté dans tout
      ce qui le cite (réglages, modules et documents déposés, niveaux,
      ordres, codes de poste, questions). Contre : huit tables à reporter,
      des rapports émis qui gardent l'ancien, pour un identifiant que l'on
      ne lit guère — le libellé se modifie déjà. Le renommage d'un niveau
      (question 65) s'est fait à la main pour ces raisons.

    Réponse du même jour, qui élargit la demande : « Rassembler dans un
    même menu la création modification pour les filières, les niveaux, les
    blocs, les niveaux d'avancement… tout ce qui est en lien avec le
    squelette de la formation. » Suite : question 81.

    Puis tranchée (choix a, réponse « À question 80 ») et mise en œuvre :
    `/admin/filieres` et une page par filière — fiche, niveaux, programme,
    ce qui la cite —, le programme enregistré dans le réglage de chaque
    module, tout ou rien, sans jamais retirer la dernière filière d'un
    module. La question 81 reste ouverte. Détail dans `DECISIONS.md`.

79. **Tableurs du registre et du répertoire : l'injection de formule** —
    posée le 25/09/2026, sur un constat fait en vérifiant les tableurs des
    statistiques (question 78).
    - Le registre des rapports (`/admin/rapports`, et la ligne CSV du
      paquet d'archivage) et le répertoire du personnel reprennent des
      saisies libres : motifs d'arbitrage et d'annulation, titres de
      modules déposés, libellés des codes (profils des visas).
    - Un texte qui commence par `=`, `+`, `-` ou `@` y est écrit tel quel.
      Ouvert dans Excel ou LibreOffice, il serait exécuté comme une formule
      (page « CSV Injection » de l'OWASP).
    - Ces textes ne sont saisis que sous un code de tutorat ou
      d'administration.
    - Le sceau des rapports n'est pas en cause : le CSV est recomposé à
      chaque téléchargement, hors empreinte.

    Trois choix :
    - **a (recommandé)** : la parade des tableurs de statistiques, dans
      `csv` lui-même, pour toute cellule de texte de tous les tableurs. Une
      tabulation invisible précède les seuls textes qui commencent par ces
      signes, et la cellule est mise entre guillemets. Les colonnes produites
      par le site (numéros, dates, verdicts, empreintes) ne commencent
      jamais par l'un d'eux : seules les saisies concernées changent, et une
      colonne ajoutée plus tard est protégée d'office.
    - **b** : la même parade, sur les seules colonnes de saisie libre du
      registre et du répertoire (motifs, titres, profils), colonne par
      colonne.
    - **c** : ne rien changer, et consigner le risque comme accepté : textes
      saisis par des personnes habilitées, tableurs lus par elles.

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre : la
    parade est dans `csv` (`lib/registre.ts`), pour toute cellule de texte de
    tous les tableurs ; les nombres restent des nombres. Le parcours de bout
    en bout le vérifie sur le registre, avec un motif d'arbitrage qui commence
    par un tiret. Détail dans `DECISIONS.md`. Contrôlé sous Excel par
    l'utilisateur le 26/09/2026 (« 79 Excel ») ; LibreOffice non essayé.

78. **Statistiques de réussite : sur quelles données** — posée le
    25/09/2026, sur demande (« ajouter un module de statistiques pour
    identifier les modules les mieux et les moins bien répondus ; imaginer
    le meilleur système pour analyser la réussite des apprenants et ajuster
    les formations relatives aux modules ; l'intégrer au mieux au reste du
    site »). Existant : le Pilotage agrège les **rapports émis** (verdicts
    par critère, score moyen, questions les plus manquées). Or un agent
    émet d'ordinaire l'essai qui réussit : les rapports ne disent ni la
    réussite au premier essai, ni le nombre d'essais. Toutes les
    évaluations des agents rattachés sont, elles, conservées dans leur
    progression, avec le détail scellé de chaque réponse. Système proposé,
    écran « Statistiques » (Administration › Suivi) : classement des
    modules (réussite au premier essai, réussite finale, essais jusqu'à
    l'acquis, score médian, intervalle de confiance à 95 %) ; fiche par
    module (évolution, profils, questions avec difficulté, discrimination et
    « je ne sais pas », propositions, réponses, légendes, étapes et trous
    manqués, distracteurs jamais choisis, erreurs par source du support) ;
    actions d'amélioration datées et comparaison avant/après ; liens depuis
    le Pilotage, la banque et la page du module ; export tableur. Aucune
    donnée individuelle, aucun taux sous cinq agents. Trois choix :
    - **a (recommandé)** : toutes les évaluations conservées des agents
      rattachés, premiers essais compris, sans double compte avec les
      rapports émis. Finalité ajoutée à `docs/RGPD.md` et à la page RGPD :
      statistiques agrégées pour améliorer les formations, sans décision sur
      une personne `[à valider avec le DPO]`.
    - **b** : les rapports émis seulement, comme le Pilotage : aucun nouvel
      usage de la progression, mais une réussite surestimée et ni premier
      essai ni nombre d'essais.
    - **c** : a, et les identifiants d'agents visibles dans les
      statistiques, pour cibler un accompagnement individuel.

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre :
    - l'écran « Statistiques » (Suivi) et une fiche par module ;
    - des repères dans la banque et sur la page du module (tutorat et
      administration), des renvois depuis le Pilotage ;
    - des tableurs, et des actions d'amélioration datées.

    Ce qui compte comme essai :
    - les évaluations conservées des agents rattachés ;
    - les rapports émis sans évaluation conservée ;
    - une évaluation émise ne compte qu'une fois ;
    - un essai dont le seul rapport est annulé est écarté.

    Aucun taux sous cinq agents distincts, même pour une question, une
    réponse ou une source. Les « profils » de la proposition se lisent par
    les filtres filière, niveau et bloc du classement, et, sur la fiche, par
    niveau visé à l'évaluation. Détail dans `DECISIONS.md` ; finalité RGPD
    `[à valider avec le DPO]`.

77. **Menu : un pictogramme par thème** — posée le 25/09/2026, sur demande
    (« prévoir des icônes différentes pour chaque tête de menu, en lien
    avec le thème du menu »). Depuis la question 76, les quatre sous-menus
    d'administration portent le même écusson ; Formation, Repères et RGPD
    n'en portent aucun. Jeu proposé, dessiné sur la grille des pictogrammes
    du site (monochrome, couleur du bandeau) : toque (Formation), boussole
    (Repères), courbe (Suivi), bulle « ? » (Questions), couches (Modules),
    curseurs (Réglages), cadenas (RGPD) ; l'écusson ne resterait que sur le
    groupe « Administration » du volet de poste, seul endroit où ce groupe
    a un intitulé. Chaque pictogramme reste remplaçable. Trois choix :
    - **a (recommandé)** : les pictogrammes sur chaque tête de menu, dans le
      tiroir et dans le volet de poste, le même pour un même thème.
    - **b** : dans le tiroir seulement ; le volet de poste garde ses
      intitulés sans pictogramme.
    - **c** : dans le tiroir, et dans le volet sur les seuls groupes de
      premier niveau (Formation, Repères, Administration, RGPD), sans
      pictogramme sur les sous-menus.

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre : le jeu
    proposé, tel que sur les maquettes.
    - Chaque bandeau d'« Aller à » porte le pictogramme de son thème, et
      l'entrée RGPD un cadenas.
    - Dans le volet de poste : les groupes, les sous-menus d'administration
      et l'onglet RGPD, y compris avant connexion.
    - L'écusson ne reste que sur le groupe « Administration » du volet.

    Pictogrammes décoratifs, cachés au lecteur d'écran. Hauteurs inchangées,
    sauf l'onglet RGPD du volet (+1 px). Détail dans `DECISIONS.md`.

76. **Menu : les quatre intitulés « Administration · … »** — posée le
    25/09/2026, second point de la demande de la question 75 (« trouver un
    synonyme pour les groupes de fonctions qui commencent tous par
    administrer, ou supprimer administrer et le remplacer par une vignette
    ou une icône »). Dans « Aller à », quatre bandeaux commencent par le
    même mot — « Administration · Suivi », « · Questions », « · Modules »,
    « · Réglages » — et le mot qui les distingue vient en dernier. Sur
    poste, trois d'entre eux passent sur deux lignes. Le volet de poste range
    ces quatre sous-menus dans un seul groupe « Administration ». Maquettes
    mesurées (hauteur d'« Aller à », groupes repliés) : 414 px sur iPhone 15
    et 389 px sur poste aujourd'hui. Trois choix :
    - **a (recommandé)** : « Administration · » retiré des quatre bandeaux
      et remplacé par un pictogramme d'écusson, dessiné comme ceux du site
      (monochrome, couleur du bandeau). Le lecteur d'écran et la recherche
      gardent « Administration » ; le volet de poste ne change pas. Une
      ligne par bandeau sur poste : 325 px.
    - **b** : un synonyme plus court, « Gestion · Suivi », « Gestion ·
      Questions »…, et « Gestion » pour le groupe du volet de poste, pour
      que les deux surfaces gardent les mêmes mots. Une ligne sur poste
      aussi : 325 px. Le titre des pages et le nom du rôle restent
      « Administration ».
    - **c** : « Administration » écrit une seule fois, en sous-titre
      au-dessus des quatre bandeaux, comme « À faire » et « Aller à » ;
      l'onglet RGPD remonte au-dessus de ce sous-titre pour ne pas passer
      pour un écran d'administration. 352 px sur poste, 443 px sur
      iPhone 15 (une ligne de plus).

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre : les
    bandeaux s'intitulent « Suivi », « Questions », « Modules » et
    « Réglages », précédés de l'écusson ; le lecteur d'écran entend toujours
    « Administration · Suivi », et la recherche « administration » trouve
    leurs écrans. Sur poste, chaque bandeau tient sur une ligne : « Aller
    à » passe de 389 à 324 px. Le volet de poste ne change pas. Détail dans
    `DECISIONS.md`.

75. **Menu sur téléphone : la place laissée à « Aller à »** — posée le
    25/09/2026, sur demande (« sur bandeau de menu la zone de défilement est
    trop limitée : pouvoir replier la partie À faire ou réduire l'espacement
    pour garder un espace confortable pour le reste du menu »). Mesuré sur
    gabarit, en administration, banque de questions ouverte : l'en-tête, la
    recherche, « Reprendre » et « À faire » ne défilent pas et prennent
    497 px ; il reste à « Aller à » 161 px sur un iPhone 15 dans Safari
    (gabarit 393 × 659), 55 px sur un iPhone SE (375 × 553), 16 px sur ce
    dernier en mode zone. Le titre repris s'étale sur quatre lignes, sa
    mention « lecture, section 1 sur 5 » occupant la moitié droite : dans
    les trois choix, elle passe sous le titre, qui tient en deux lignes
    (21 px de gagnés). Trois choix :
    - **a (recommandé)** : « À faire » repliable. Son intitulé devient un
      bouton ; replié, il porte le total en attente ; l'état est gardé sur
      l'appareil. « Aller à » disposerait de 391 px sur iPhone 15, de
      285 px sur iPhone SE, de 278 px en mode zone. Cibles inchangées
      (44 px, 52 px en mode zone).
    - **b** : espacement resserré : lignes de « À faire » de 32 px au lieu
      de 44, hors mode zone, qui garde ses 52 px pour les gants. « Aller
      à » : 244 px sur iPhone 15, 138 px sur iPhone SE, 41 px en mode zone.
    - **c** : un seul défilement sur téléphone : sous la recherche, tout le
      tiroir défile d'un tenant, sans rien replier ni resserrer. Zone qui
      défile : 551 px sur iPhone 15, 445 px sur iPhone SE, 437 px en mode
      zone ; à l'ouverture, « Aller à » commence au même endroit
      qu'aujourd'hui.

    Second point du même message, posé ensuite en question 76 : les quatre
    intitulés « Administration · … » d'« Aller à » (synonyme, ou mot
    remplacé par une vignette ou une icône).

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre :
    l'intitulé « À faire » est un bouton qui replie la zone ; replié, il
    porte le total de la file ; l'état est gardé sur le poste ; une
    recherche montre quand même ses résultats. Mesuré après : « Aller à »
    passe de 155 à 395 px sur iPhone 15, de 49 à 289 px sur iPhone SE, de
    16 à 274 px sur ce dernier en mode zone. Détail dans `DECISIONS.md`.

74. **Une question dans plusieurs blocs et plusieurs profils** — posée le
    24/09/2026, sur demande (« pouvoir positionner une question dans
    plusieurs blocs de compétences et plusieurs profils »). Aujourd'hui, une
    question appartient à un seul module (`questions.module_id`). Son bloc
    est celui du critère de ce module ; ses profils sont les filières et
    niveaux cochés dans le réglage du module, qui peut déjà en porter
    plusieurs (question 36, choix a). Trois choix :
    - **a (recommandé)** : rattacher une question à plusieurs modules. Elle
      garde son module d'origine, où elle se modifie et se valide, et peut
      être « aussi posée dans » d'autres modules, choisis dans l'éditeur.
      Bloc et profils suivent les modules : rattachée à un module du bloc 1
      et à un du bloc 3, elle est dans les deux blocs, et dans les profils
      de chacun. Elle entre dans le tirage de chaque module et figure sous
      chacun dans l'arborescence. Une seule validation, un seul
      signalement : corrigée une fois, elle l'est partout.
    - **b** : des étiquettes propres à la question — blocs (1 à 7) et
      profils (filière × niveau) — à côté de son module unique. Elles
      filtrent la banque et limitent le tirage aux profils cochés ; la
      question n'entre dans l'évaluation d'aucun autre module.
    - **c** : a et b.

    Tranchée le même jour (choix c, réponse « C ») et mise en œuvre : une
    question garde son module d'origine et peut être aussi posée dans
    d'autres modules ; ses blocs sont ceux de ses modules et de ses
    étiquettes ; ses filières et niveaux cochés limitent son tirage, une
    liste vide ne limitant rien. Profils saisis en deux listes (filières,
    niveaux), comme au réglage d'un module. Détail et limites dans
    `DECISIONS.md`.

73. **Après le lot 1 de l'audit : la suite** — posée le 24/09/2026. Le lot 1
    est fait : correction à l'écran (E1), question dégagée de l'en-tête
    (E2), identifiant rappelé (Z1), pincement des schémas (Z2), réservées
    déjà vues (F1, question 71). L'audit place ensuite le test avec des
    agents (lot 2, § 5), puis le temps des formateurs (lot 3). Trois choix :
    - **a (recommandé)** : le lot 3 maintenant — relire et valider une
      question depuis un seul écran (D1), alertes du dépôt conservées (D2),
      relecture dépôt par dépôt (D3), contrôles de rédaction (D4) —, avec
      les trois défauts relevés en passant (§ 4), qui touchent les mêmes
      écrans. Le test avec trois à cinq agents s'organise en parallèle : le
      lot 3 ne change pas les écrans des apprenants.
    - **b** : l'ordre de l'audit : rien de plus avant le test avec les
      agents.
    - **c** : les trois défauts relevés en passant seuls, puis le test.

    Tranchée le même jour (réponse « ne rien faire ») : ni le lot 3, ni les
    trois défauts relevés en passant ; le test avec des agents reste à
    organiser. Deux demandes du même message — tester en apprenant à un
    niveau choisi, banque en arborescence repliée par défaut — sont
    consignées à part dans `DECISIONS.md`.

72. **Champs d'une filière sans effet** — posée le 24/09/2026, après l'aide
    ajoutée au Référentiel le même jour. « Blocs de compétence » est
    enregistré, mais aucun écran ni aucun calcul ne le lit : le programme
    d'une filière vient des modules qui la cochent dans leur réglage
    (question 36, choix a). « Rang » ne fait rien sur une filière de la
    fiche, qui garde sa place. Trois choix :
    - **a (recommandé)** : retirer ces deux champs des formulaires —
      « Blocs de compétence » partout, « Rang » sur une filière de la fiche.
      Les valeurs déjà enregistrées restent en base, sans usage.
    - **b** : rendre les blocs agissants : le programme d'une filière
      comprendrait aussi, par défaut, les modules de ses blocs, sauf réglage
      contraire du module.
    - **c** : laisser tel quel ; l'aide dit que ces champs ne servent pas.

    Tranchée le même jour (choix c, réponse « C ») : rien n'est modifié.
    Détail dans `DECISIONS.md`.

71. **Réponses des questions réservées montrées après l'évaluation** — posée
    le 24/09/2026 (audit, F1).

    La question 18 (choix c) a créé les questions réservées pour qu'un agent
    ne puisse pas apprendre la banque avant l'évaluation. Or ces réponses lui
    sont données après :
    - le résultat affiche, pour chacune, la réponse attendue, la
      justification et la source (`app/api/evaluation/route.ts`,
      `components/Evaluation.tsx`) ;
    - le rapport que l'apprenant télécharge depuis l'accueil les reprend
      (`lib/rapport.ts`).

    Tirées en priorité, ces questions reviennent à la tentative suivante.
    Trois choix :
    - **a (recommandé)** : l'apprenant ne voit plus, pour une réservée, ni la
      réponse attendue ni la justification. Cela vaut à l'écran et sur le
      rapport téléchargé ; il garde « juste » ou « faux ». Le rapport émis,
      que le pharmacien vise et imprime depuis l'administration, reste
      complet.
    - **b** : les réponses restent visibles, mais le tirage suivant de
      l'agent rattaché écarte les réservées qu'il a déjà vues, quand la banque
      en compte assez.
    - **c** : a et b.

    Tranchée le même jour (choix b, « b pour que l'apprenant puisse voir la
    correction ») et mise en œuvre : la correction reste montrée ; au tirage
    suivant d'un agent rattaché, les réservées déjà vues corrigées passent
    après les questions ordinaires. Détail dans `DECISIONS.md`.

70. **Poste partagé : « Quitter » détache-t-il aussi l'agent ?** — posée le
    24/09/2026 (audit, Z1). « Quitter » ferme la session du code de profil,
    mais pas le rattachement de l'agent (`lib/auth.ts`, `lib/progression.ts`).
    L'activité de la personne suivante, sur le même poste, entretient ce
    rattachement, jusqu'à 4 h sans activité et 12 h au plus. Depuis la
    question 69, l'identifiant est rappelé au réglage, dans la barre de
    passation et au récapitulatif. Trois choix :
    - **a (recommandé)** : « Quitter » détache aussi l'agent.
    - **b** : comme a, plus « Se détacher » en permanence dans l'en-tête tant
      qu'un agent est rattaché.
    - **c** : laisser tel quel ; les rappels de la question 69 suffisent.

    Tranchée le même jour (choix a, réponse « À ») et mise en œuvre :
    « Quitter » lève le rattachement après la session. Détail dans
    `DECISIONS.md`.

69. **Audit ergonomique : par quoi commencer** — posée le 24/09/2026,
    après l'audit du même jour (`docs/AUDIT-ERGONOMIE.md`). Trois choix :
    - **a (recommandé)** : le lot 1 d'abord. Il amène la correction
      d'entraînement à l'écran, dégage de l'en-tête le numéro et le format
      de la question, garde l'identité de l'agent visible sur un poste
      partagé, rend le zoom aux schémas, puis règle le sort des réponses des
      questions réservées.
    - **b** : le temps des formateurs d'abord. Les questions se relisent et
      se valident depuis un seul écran, les alertes du dépôt sont conservées,
      la relecture se fait dépôt par dépôt et des contrôles de rédaction
      sont ajoutés.
    - **c** : un test avec trois à cinq agents d'abord, sur la version
      actuelle.

    Tranchée le même jour (choix a, réponse « À »).
    - **Faits** : la correction amenée à l'écran et reportée sur les
      propositions (E1), la question dégagée de l'en-tête (E2), l'identifiant
      rappelé au réglage, dans la barre et au récapitulatif (Z1, affichage),
      et le pincement rendu aux schémas (Z2).
    - **Posés à part** : « Quitter » qui détacherait l'agent, et les réponses
      des questions réservées (F1).

    Détail dans `DECISIONS.md`.

68. **QCM : « Plusieurs » avec une majuscule** — constaté le 23/09/2026,
    non corrigé. Un QCM ne s'affiche en cases à cocher que si son énoncé
    contient « plusieurs » en minuscules (`estUneSeule`,
    `components/Evaluation.tsx` ; même test pour le libellé du format,
    `content/types.ts`). Le contrôle du dépôt, lui, ignore la casse
    (`lib/import-format.ts`). Un QCM à plusieurs réponses vraies dont
    l'énoncé commence par « Plusieurs » passe donc le dépôt sans alerte,
    puis s'affiche en boutons radio : une seule réponse cochable, la question
    ne peut pas être réussie. Posée le 24/09/2026 : une seule règle, sans
    tenir compte de la casse, à l'affichage comme au libellé (a,
    recommandé) ; remplacer le mot par un choix explicite « une réponse /
    plusieurs réponses » sur chaque QCM (b) ; laisser tel quel, la consigne
    d'écrire « plusieurs » en minuscules étant rappelée à l'éditeur et au
    prompt (c). Tranchée le même jour (choix a, réponse « À ») et mise en
    œuvre : une seule règle, `annoncePlusieurs` (`content/types.ts`), pour
    l'affichage, le libellé du format et le contrôle du dépôt. Détail dans
    `DECISIONS.md`.

67. **Trois écarts relevés en marge des questions 61 et 66** — constatés le
    23/09/2026, non corrigés. (1) Pilotage, « Par critère » : le lien d'un
    critère porte son code (`?module=B1-01`), que le filtre, qui n'accepte
    qu'un identifiant de module, écarte sans rien dire ; la page se recharge
    sans filtre. (2) Sur iPad en paysage, les lignes du tiroir d'accès
    rapide restent à 32 px au doigt, quand celles du volet passent à 44 px
    depuis le 22/09. (3) La spécification de l'accès rapide annonce, sous
    mouvement réduit, « opacité seule, 90 ms » ; le site supprime toute
    transition. Posée le 24/09/2026 : corriger les trois — filtre par
    critère au pilotage, lignes du tiroir à 44 px au doigt, spécification
    alignée sur le site (a, recommandé) ; le pilotage seul (b) ; aucun pour
    l'instant (c). Tranchée le même jour (choix c, réponse « C ») : aucun
    n'est corrigé ; les trois restent consignés dans `DECISIONS.md`.

66. **Liens vers les modules : périmètre** — demandé le 23/09/2026 :
    « Ajoute des liens entre les sections, pouvoir cliquer sur un module
    pour l'ouvrir. » Existant : une douzaine d'endroits ouvraient déjà un
    module (cartes et badges de l'accueil, « Reprendre », module suivant,
    banque) ; environ vingt-quatre le nommaient sans lien. La question du
    périmètre n'avait pas été posée. Tranchée par délégation le même jour
    (« Pour les 3 prends les recommandations ») : partout où un écran nomme
    un module, son nom l'ouvre, sauf là où un clic ferait déjà autre chose,
    perdrait un travail non enregistré ou mènerait à une page vide.
    Détail dans `DECISIONS.md`.

65. **Niveaux : renommer un code, régler l'ordre** — demandé le 23/09/2026 :
    « Revoir pour l'apparence des prérequis replace N2Restreint par N2R
    (dépôt) — pouvoir organiser l'ordre des niveaux. » Existant : un code de
    niveau sert d'identifiant et ne se renomme pas ; les cinq niveaux de la
    fiche passaient toujours en tête, les niveaux ajoutés après, par leur
    rang entre eux. Posée le 23/09/2026 pour le renommage, sans numéro :
    à la main — ajouter N2R, supprimer le dépôt N2RESTREINT, reprendre ce
    que liste l'encart « niveau inconnu » (a, recommandé si le niveau est
    récent et peu cité) ; une fonction « Renommer le code », reportée
    partout, codes d'accès compris (b). La question de l'ordre n'avait pas
    été posée. Tranchée par délégation le même jour (« Pour les 3 prends
    les recommandations ») : renommage à la main (a), l'encart couvrant
    désormais les codes d'accès actifs et les plafonds du barème ; ordre
    par le rang, fiche comprise (10, 20…), métier par métier. Détail et
    procédure dans `DECISIONS.md`. Renommage N2RESTREINT → N2R fait par
    l'utilisateur, en base, le 26/09/2026.

64. **Banque en arborescence** — demandé le 23/09/2026 : « dans la
    présentation de la banque de questions, proposer l'alternative d'une
    présentation en arbre dépliable comme le quiz de Flore — Arborescence ».
    Existant, mesuré sur la base d'essai (57 modules) : en tête de la
    banque, l'arbre « Couverture » range les modules par filière puis par
    niveau d'habilitation ; il est toujours déplié — seul l'étage filière se
    replie, jamais celui du niveau — et occupe environ 4 200 px sur poste
    (près de cinq écrans) et 8 800 px sur téléphone ; un module rattaché à
    deux niveaux y figure deux fois (5 sur 57). Il mène à la liste, où
    chaque question est une carte de 190 à 300 px (énoncé, propositions,
    boutons), groupée par module. Chez Flore, l'arborescence de l'écran
    « à la carte » suit le contenu — UE, matière, chapitre —, chaque rangée
    avec son chevron et son décompte, et une bascule « Arborescence |
    Diagramme ». Posée le 23/09/2026. Dans tous les cas : chevrons, décompte
    à chaque rangée, « Tout déplier / Tout replier », mêmes filtres (statut,
    niveau, obligatoires), branche rouverte après un geste (Valider,
    Retirer). Vue « Arborescence » à côté de la vue « Liste », par le
    contenu : grand module de la fiche (blocs 1 à 7, modules déposés à
    part), module, question — chaque question une fois, dépliée pour ses
    propositions et ses boutons, la répartition par niveau de question à la
    rangée du module ; la couverture par filière et niveau reste dans la vue
    Liste (a) ; même bascule, par le profil : filière, niveau
    d'habilitation, module, question — un module rattaché à deux niveaux, et
    ses questions, sous chacun (b) ; pas de seconde vue : la couverture
    actuelle devient dépliable à chaque étage, repliée par défaut, la liste
    inchangée (c). Tranchée le même jour (choix b, réponse « B ») et mise en
    œuvre : bascule « Liste | Arborescence », la liste restant la vue par
    défaut ; arbre filière, niveau, module, question, filières ouvertes et
    le reste replié par défaut ; un module rattaché à deux niveaux dit sous
    quelles autres branches il figure ; sous un filtre, l'arbre ne garde que
    les branches qui portent des questions retenues ; après chaque geste,
    la branche est rouverte, et la page y revient. Détail dans
    `DECISIONS.md`.

63. **Tirage : questions obligatoires, part aléatoire et répétitions** — suite
    de la question 62. Réponse du 23/09/2026 : « À mais définir un minimum
    pour la validité du test avec des questions taggées obligatoires pour la
    partie initiale et une part aléatoire pour permettre de répéter le test ;
    pour les répétitions le classement par niveau vaut pour équivalence. Ces
    tests sont un complément à la formation pratique et à l'évaluation du
    tuteur ». Existant :
    - le minimum pour conclure est au barème, 10 questions par défaut ; en
      dessous, le résultat ne peut pas être porté à un rapport ;
    - deux étiquettes seulement : éliminatoire (toujours posée, une erreur
      invalide le module) et réservée (jamais en entraînement ni en
      Découverte, tirée en priorité) ; aucune ne rend une question
      obligatoire sans effet sur la note ;
    - l'application ne sait qu'une évaluation est une répétition que pour un
      apprenant rattaché par son identifiant d'agent (mode pseudonyme) ;
    - les questions versionnées avec le code n'ont pas de niveau : tant qu'il
      n'est pas renseigné, une composition par niveau n'a rien à composer.
    Posée le 23/09/2026. Dans tous les cas : étiquette « obligatoire » dans
    l'éditeur, la banque et le dépôt, sans effet sur la note ; les
    obligatoires sont posées dans les tirages qui peuvent conclure, sous le
    plafond de niveau ; elles comptent dans le minimum du barème, et une
    évaluation qui ne l'atteint pas reste non concluante ; une obligatoire au
    signalement ouvert est remplacée par une question du même niveau, et le
    rapport le dit. Socle d'obligatoires à chaque évaluation, part aléatoire
    de même composition par niveau à chaque passation, réglée au barème selon
    le niveau cible (a) ; socle à la première évaluation seulement, chaque
    obligatoire remplacée aux répétitions par une question du même niveau
    tirée au hasard, même composition par niveau (b) ; socle à chaque
    évaluation, part aléatoire sous le seul plafond, sans composition par
    niveau (c). Tranchée le même jour (choix a, réponse « À » lue comme a)
    et mise en œuvre avec la question 62 : étiquette « obligatoire »,
    plafond et répartition au barème, niveau cible choisi à l'écran de
    réglage, questions signalées écartées, contrôle du serveur, tirage cité
    par le rapport. `[à vérifier]` les plafonds par défaut (N1a, N1b, N1c :
    initiales ; N2 : jusqu'aux intermédiaires ; N3 : tous niveaux). Détail
    dans `DECISIONS.md`.

62. **Tirage : niveau cible du profil et questions signalées** — demandé le
    23/09/2026 : « piocher dans les questions de la banque un nombre de
    questions à définir dans le barème, piochées au hasard, correspondant à
    la cible du niveau du profil et du module à valider ; exclure les
    questions de ce fait signalées ». Existant : le nombre est déjà réglé au
    barème (Tirages : Découverte 5, Habilitation 10 par défaut, jamais sous
    le minimum pour conclure ; Complet : toute la banque) ; le tirage se fait
    au hasard dans la banque du module à valider — celui que le niveau cible
    du profil met au programme —, les éliminatoires toujours posées, les
    réservées en priorité ; une question signalée n'en est pas écartée ; le
    niveau de la question (initial, intermédiaire, avancé) ne joue pas,
    décision du 22/09/2026 (question 51). Posée le 23/09/2026. Dans tous les
    cas : une question au signalement ouvert est écartée de tout tirage,
    évaluation et entraînement, jusqu'à la clôture du signalement, le
    serveur appliquant la même règle. En plus : plafond de niveau selon le
    niveau cible, réglé au barème, les questions « à préciser » tirées pour
    tous (a) ; répartition des niveaux selon le niveau cible, réglée au
    barème (b) ; aucun filtre de niveau, décision du 22/09 maintenue (c).
    Tranchée le même jour (choix a, réponse « À » lue comme a), ce qui revient
    sur la décision du 22/09/2026 (question 51), avec des compléments —
    minimum de validité, questions obligatoires, part aléatoire, équivalence
    des répétitions par niveau — qui font l'objet de la question 63. Mise en
    œuvre avec elle, le même jour.

61. **Accès rapide : position et ouverture** — demandé le 23/09/2026 :
    « pour le menu d'accès rapide, revoit le positionnement et le mode
    d'ouverture pour qu'il limite la gêne de la lecture de la fenêtre en
    dessous ». Existant : sur poste (à partir de 62 rem de large), panneau
    de 34 rem centré en haut de l'écran, sur un voile qui assombrit toute la
    page (38 %), le panneau lui-même en verre flouté ; sur téléphone, tiroir
    à gauche. Dans les deux cas, la tabulation reste dans le panneau et
    Échap le ferme (`docs/ACCES-RAPIDE.md`). Posée le 23/09/2026 : tiroir à
    gauche partout, à la place du volet, sans voile sur la colonne de
    lecture (a) ; panneau déroulant sous le bouton Menu, sans voile, fermé
    au clic dehors (b) ; panneau centré gardé, sans voile ni flou (c).
    Tranchée le même jour (choix a, réponse « question 61 : a ») et mise en
    œuvre : sur poste, le tiroir couvre la colonne du volet sur toute la
    hauteur et s'arrête 8 px avant la colonne de lecture ; le voile ne voile
    plus rien, à aucune taille ; un clic sur la page ferme le tiroir sans
    suivre le lien qu'il touche ; Tab et Échap inchangés. Détail dans
    `DECISIONS.md`.

60. **Signalement d'une fiche de synthèse défectueuse** — demandé le
    23/09/2026 : « idem pour les fiches de synthèse, pouvoir les signaler si
    défaut ». Existant : le signalement ne porte que sur une question — motif
    fermé, note libre, rien qui désigne la personne ; il se traite dans
    l'écran Signalements ; un signalement ouvert sur une question du tirage
    verrouille les visas du rapport, parce que la note peut en dépendre. Une
    fiche, elle, est montrée après la correction : elle ne pèse pas sur la
    note. Posée le 23/09/2026 : même circuit que les questions, sans effet
    sur les rapports — bouton sous chaque fiche, motifs propres, écran
    Signalements, mention sur la fiche (a) ; a, et un signalement ouvert
    verrouille les visas des rapports qui citent la fiche (b) ; a, et la
    fiche est retirée aux apprenants tant que le signalement est ouvert (c).
    Tranchée le même jour (choix a, réponse « À » lue comme a) et mise en
    œuvre : motifs propres, écran Signalements, signalements ouverts sur la
    fiche dans la banque, version corrigée repartie « à vérifier ». Détail
    dans `DECISIONS.md`.

59. **Fiche de synthèse et validation du module** — demandé le 23/09/2026 :
    « pouvoir intégrer à la validation du module une fiche de synthèse que
    l'on pourrait déposer dans la banque et relier à la validation du
    module ». Existant : une fiche de synthèse est un document de nature
    « Fiche de synthèse », déposé depuis Administration → Documents et
    rattaché à un module ; elle s'affiche en fin de test et en fin
    d'entraînement, dès son dépôt, sans validation par un autre code ; le
    rapport d'évaluation ne la cite pas ; la banque de questions n'offre pas
    de dépôt de fiche. Posée le 23/09/2026 — ce que « validation du module »
    désigne : la validation du contenu par le tutorat — fiche déposée depuis
    la banque du module, « à vérifier », montrée seulement une fois validée,
    citée par le rapport (a) ; la validation par l'apprenant — fiche montrée
    dès le dépôt, lecture attestée par l'apprenant, citée par le rapport avec
    l'attestation (b) ; les deux (c). Le signalement d'une fiche défectueuse
    viendra ensuite. Tranchée le même jour (choix a, réponse « À » lue
    comme a) ; mise en œuvre avec la question 60 : dépôt et validation aux
    quatre yeux depuis la banque, seules les fiches validées montrées, fiche
    citée par le résultat scellé et le rapport. `[à vérifier]` le nombre de
    fiches déjà déposées en production, restées montrées « validées
    d'office ». Détail dans `DECISIONS.md`.

58. **Dépôt de questions : QIM et QCM mêlés** — suite de la question 57,
    même demande (« attention, possibilité de mélange QIM / QCM »). Vérifié
    par un essai le 23/09/2026 :
    - un dépôt écrit au format — mot-clé « QCM n. » ou « QIM n. » devant
      chaque question, comme l'écrivent les deux prompts — est déjà lu
      question par question ;
    - sans mot-clé, toutes les questions prennent le format par défaut ; les
      intertitres « QCM » et « QIM » sont ignorés ;
    - un QCM « lesquelles sont fausses ? » déposé en QIM garde pour vraies
      ses lettres à cocher, qui sont les propositions fausses : son corrigé
      est lu à l'envers, sans avertissement ;
    - une QIM déposée en QCM est notée tout ou rien, et s'affiche en boutons
      radio si son énoncé ne dit pas « plusieurs » ; l'analyse n'avertit que
      si elle a plusieurs propositions vraies, ou aucune ;
    - un intertitre collé à la dernière proposition, sans ligne vide,
      s'ajoute au texte de cette proposition.
    Posée le 23/09/2026. Dans tous les cas : format de chaque question
    affiché et modifiable dans l'aperçu, mot-clé exigé sur chaque question
    par le prompt de mise en forme. En plus : intertitre reconnu et énoncé
    lu — format proposé d'après l'énoncé quand ni mot-clé ni intertitre ne
    le disent, contradiction signalée sinon (a) ; intertitre seulement (b) ;
    rien de plus (c). Tranchée le même jour (choix a) et mise en œuvre avec
    la question 57 : intertitres lus et plus jamais collés à une
    proposition, format proposé d'après la consigne, alertes recalculées à
    chaque changement de format dans l'aperçu — dont le corrigé à l'envers.
    Détail dans `DECISIONS.md`.

57. **Dépôt de questions : module de chaque question, plusieurs modules par
    dépôt** — demandé le 23/09/2026 : « détection de module lors du dépôt,
    possibilité d'avoir plusieurs modules concernés par le même dépôt
    (proposition) ; attention, possibilité de mélange QIM / QCM ». Existant :
    un dépôt se rattache à un seul module, choisi dans une liste ; une ligne
    « Module : … » dans le texte est ignorée sans avertissement ; le format
    vient du mot-clé « QCM n. » ou « QIM n. » de chaque question, sinon du
    format par défaut, appliqué à toutes — un intertitre « QIM » ne change
    rien. Sur les 53 modules du code, 2 sont rédigés ; les autres n'ont qu'un
    titre et un objectif générique. Posée le 23/09/2026 : comment le module
    de chaque question est reconnu — ligne « Module : » écrite dans le texte,
    puis proposition du site d'après les mots du titre, confirmée dans
    l'aperçu (a) ; ligne seulement, sinon module par défaut (b) ; proposition
    seulement (c). Le mélange QIM / QCM viendra ensuite. Tranchée le même
    jour (choix a) ; mise en œuvre avec la question 58. Lecture retenue,
    sans objection : une question reste rattachée à un seul module, un dépôt
    en sert plusieurs. La proposition est prudente : aucune erreur sur 55
    questions d'essai, mais 24 laissées « à choisir » tant que les modules
    n'ont qu'un titre. Détail dans `DECISIONS.md`.

56. **Ordre « à la carte pour un utilisateur »** — suite de la question 55,
    posée et tranchée le 23/09/2026 (choix a) : un ordre propre à un
    apprenant, attaché à son identifiant, sur les modules de son profil, sans
    mention « dégradé » ; il passe avant l'ordre du profil quand l'apprenant
    est rattaché, et se purge avec sa progression. Écartés : le programme à
    la carte ouvert sur un identifiant (b), un code de poste par personne
    (c). Détail dans `DECISIONS.md`.

55. **Ordonnancement par profil de poste et niveau cible** — demandé le
    23/09/2026 : « un ordonnancement par profil de poste et par niveau cible ;
    à la carte pour un utilisateur ; après sélection du profil et du type de
    parcours, choix limité aux modules accessibles, rangés en glissant ou par
    numérotation chronologique ». Existant : un seul ordre par parcours
    (Intégration, Maintien), saisi en liste d'identifiants ; à l'accueil, les
    modules sont regroupés par bloc de la fiche et l'ordre ne joue qu'à
    l'intérieur d'un bloc ; les programmes à la carte (question 50) sont
    affichés en liste numérotée. Posée et tranchée le 23/09/2026 (choix a) :
    un profil qui a son ordre voit à l'accueil une chronologie unique
    numérotée, socle et filière mêlés ; les autres gardent les blocs. Ordre
    fixé par filière, niveau cible et parcours, en glissant, aux flèches ou
    au numéro. Détail dans `DECISIONS.md`. L'ordre « pour un utilisateur » :
    question 56.

54. **Signalement des questions erronées ou à réviser** — demandé le
    23/09/2026 « s'il n'existe pas » ; vérifié : il existe (question 30).
    Tranché le même jour (choix a + b) : écran du tutorat corrigé (statut
    accentué, module nommé, énoncé des questions du code), motif « À mettre à
    jour (référence ou pratique périmée) », signalements ouverts marqués sur
    la liste et la fiche de la question. « Rejeter », qui enregistrait
    « traité », corrigé au passage. Détail dans `DECISIONS.md`.

53. **Source des échelles des trois autres métiers** — posée le 23/09/2026
    sous le libellé « 47 bis », tranchée le même jour (choix b, après un
    premier choix a retiré avant tout travail) : saisies au Référentiel. Le
    métier est porté par la filière déposée et hérité par ses niveaux, dont
    le code reçoit le préfixe du métier (question 46). Rien des fiches
    n'entre dans le dépôt. Détail dans `DECISIONS.md`.

47. **Périmètre du site dans la chaîne d'habilitation** — tranché le
    22/09/2026 (choix a) : le site reste aux étapes 1 et 2. Le portfolio —
    étapes 3 et 4, trois états Vu / En cours / Acquis, double colonne
    doublon / autonomie — reste sur le papier. Le rapport du site alimente la
    colonne « Outils / Preuve de compétence » de la fiche. Conséquence
    assumée : les références de documents qui ne servent qu'une ligne de
    portfolio n'entrent pas dans le site ; celles qui documentent un critère
    couvert par un module se rattachent depuis `/admin/documents`.
    `[à préciser]` la part des 85 références concernée, tant que le
    rattachement n'est pas fait.

48. **Mention de preuve pour la colonne « Outils / Preuve de compétence »** —
    tranché le 22/09/2026 (choix b) : mention composée de six segments
    (outil, numéro, date, module, score, verdict), bouton de copie sur la
    page du rapport et dans la liste. Seul un rapport clos en donne une ;
    l'empreinte n'y figure pas, elle se lit sur le rapport. Sans mise en
    service, la mention porte d'abord « Phase d'essai — ne vaut pas preuve ».

49. **Réévaluation à 24 mois** — tranché le 22/09/2026 (choix b) : le site
    affiche l'**ancienneté** du dernier quiz validé (rapport clos) par agent
    et par module, et une file « Quiz de plus de 24 mois » dans le volet du
    tutorat. Il ne prononce **aucune échéance** : les deux ans courent depuis
    l'habilitation du pharmacien, étape 5, hors du site.

50. **Parcours dégradé** — tranché le 22/09/2026 : le construire (choix b),
    sous la forme demandée — « pour un profil dégradé, un programme de modules
    à la carte validé par le tuteur ou l'admin ». Programmes nommés,
    composés module par module dans l'ordre voulu, avec un motif, validés par
    un code de tutorat ou d'administration, marqués « parcours dégradé »
    partout ; un code de poste peut s'ouvrir dessus. Modifié, un programme
    repasse en brouillon. Ma recommandation (abandonner, la fiche portant déjà
    « 1a+1b ou 1a+1c ») n'a pas été retenue. Détail dans `DECISIONS.md`.

51. **Niveau des questions** — tranché le 22/09/2026 : trois niveaux, initial,
    intermédiaire et avancé, pour toutes les questions, en champ de la banque
    (étiquette, filtre, éditeur, dépôt), dans le vocabulaire des prompts.
    Sans effet sur les tirages. Les questions sans niveau restent « à
    préciser », y compris les 14 des deux modules rédigés.

52. **Schéma à caches corrigé par le tuteur** — tranché le 22/09/2026 (choix
    b) : troisième mode du schéma, « découvrir ». En évaluation, le tuteur
    présent juge chaque cache et confirme par son propre code (tutorat ou
    administration, jamais le code de la session) ; le résultat est scellé en
    une fois avec la mention du code qui a jugé. En entraînement,
    l'apprenant se juge seul, sans code. Un cache non jugé compte sans
    réponse. Un résultat d'entraînement ne s'émet plus en rapport. Détail
    dans `DECISIONS.md`.
