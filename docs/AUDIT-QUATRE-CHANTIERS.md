# Audit des quatre chantiers — questions à trancher (08/12/2026)

> Note du 11/12/2026 : le mode zone cité dans cet audit (question 130,
> notamment) a été supprimé (question 169, `docs/DECISIONS.md`).

Quatre audits en lecture seule (administration, vue de l'agent, rapports, design et ergonomie), chacun relu par un contradicteur, puis fusionnés. Rien n'a été modifié dans le code. Chaque proposition est une question fermée, posée une par une dans `docs/QUESTIONS-OUVERTES.md` à partir du numéro 105 ; l'ordre ci-dessous est celui de la pose, les décisions de système d'abord. La première option est la recommandation. Le site n'a pas été lancé pendant l'audit : les mesures à l'écran se font à la réalisation.

## Conflits entre chantiers

- **design (pastilles d'état) / agent (accueil en pastilles) / admin (grille agents × modules)** — Le design propose 6 états regroupés (À faire, En cours, En attente du tuteur, Acquis, À revoir, Fermé). La grille de l'administration en prévoit 7 (acquis, non acquis, indéterminé, non concluant, entraîné, lu, pas commencé). L'accueil de l'agent veut seulement « une couleur selon l'état ». Arbitrage proposé : Poser d'abord la question du vocabulaire commun. Si l'option a est retenue, la grille et l'accueil prennent les 6 pastilles, et le détail passe en texte court ou dans le nom accessible. Si l'option b est retenue, l'accueil prend les mots courts et la grille garde les 7 libellés.
- **design (notices) / agent (« ne vaut pas habilitation »)** — Le pied de page « Un rapport ne vaut pas habilitation » : l'option b du design le retire, l'option a de l'agent le garde. Arbitrage proposé : Le pied de page se décide une seule fois, dans la question sur les notices. La question de l'agent ne traite que des autres emplacements à l'écran. La phrase imprimée sur le rapport se décide à part (rapports, textes répétés).
- **design (notices) / admin (notices et purges) / agent (écran de réglage)** — Chaque chantier dresse sa propre liste de textes qui ne se replient pas. Arbitrage proposé : Une seule règle (question design) avec une liste commune d'exceptions : le bandeau Mode test, l'information RGPD, l'explication du verdict, la mention « document qualité », la phrase sur l'ancienneté (question 49), la correspondance tenue hors du site (question 28), les encarts de reprise et d'identité, et le schéma à découvrir. Les questions de l'administration et de l'agent l'appliquent ensuite.
- **agent (corrigé en pastilles) / rapports (page 1 en pastilles)** — Le corrigé à l'écran parle de questions « justes ou fausses ». La page 1 du rapport ajoute « ½ partiel », « élim. » et « exclue ». Arbitrage proposé : Les mêmes mots et les mêmes symboles à l'écran et sur le rapport, selon la règle du 05/10/2026 : le mot porte le sens, la couleur et le symbole le doublent.
- **rapports (question manquante) / admin** — Les écrans de gestion des rapports (liste, et fiche avec 18 légendes) ne relèvent d'aucun audit pour leur texte. Arbitrage proposé : Les confier au chantier administration. La fiche d'un rapport entre dans la question sur les notices de l'administration. La liste reste dans la question « Liste des rapports ».
- **admin (périmètre) / tous les écrans de gestion** — L'accueil, le menu, le Pilotage, Personnel et Rapports sont communs au tutorat et à l'administration. Selon la question, l'audit tranche « administration seulement » ou ne tranche rien. Arbitrage proposé : Poser la question du périmètre en premier. Les questions suivantes de l'administration en héritent.
- **agent (introduction et visite) / admin et tutorat** — L'introduction se joue avant la connexion : son réglage corrigé vaut pour tous les profils, pas seulement pour le poste. Arbitrage proposé : La question reste rangée dans le chantier agent, mais elle annonce clairement qu'elle touche aussi l'administration et le tutorat.
- **design (« Acquis » ou « Validé ») / rapports (version du modèle)** — L'option c du design changerait le mot imprimé sur les rapports déjà émis, puisque le texte est recalculé à chaque réimpression. Arbitrage proposé : Si l'option c est retenue, la question sur la version du modèle de rapport doit en tenir compte : ce changement de texte est une raison de plus d'imprimer une version de modèle.

## Questions

### 105. Périmètre : administration seule, ou aussi tutorat ? (Administration)

L'accueil « Le circuit », le menu Administration, le Pilotage, Personnel, Rapports et la file « À faire » sont communs à l'administration et au tutorat (app/layout.tsx:221, variable « gestionnaire » ; content/acces-rapide.ts:69-85, deux files identiques ; test/accueil.test.ts:43-48, deux profils testés). Les questions suivantes tranchent tantôt « administration seulement » (accueil, menu), tantôt rien (tests réalisés, grille, Pilotage, liste des rapports). Cette décision doit venir avant elles.

- **a** : Une variante propre à l'administration, avec un refus côté serveur pour le tutorat partout où des données nouvelles apparaissent. Le tutorat garde ses écrans actuels. Contre : Deux variantes à maintenir et à tester de bout en bout.
- **b** : Le même écran pour les deux profils. Contre : Le tutorat hérite d'une vue de tous les tests qui n'a pas été demandée pour lui.
- **c** : Décider au cas par cas, question par question. Contre : Risque d'incohérences d'un écran à l'autre.

Ampleur : aucun code en soi : la réponse fixe le cadre des questions suivantes de l'administration.
Décisions touchées : 91 (lot 2 : accueil commun au tutorat et à l'administration)

### 106. Un vocabulaire commun de pastilles d'état (Design et ergonomie)

Le même module s'affiche avec 10 états chez l'agent (content/tableau.ts:19-42), 7 sur la fiche de l'agent (content/avancement-agent.ts:41-47) et 4 verdicts (lib/decision.ts:129-134). Quatre familles CSS portent ces états (app/globals.css:3401-3418, 452-484, 4196-4199, 3420-3421). « Non concluant » est gris chez l'agent et sur le rapport (lib/rapport.ts:105), mais ambre sur la fiche de l'agent (app/admin/personnel/[id]/parcours.tsx:32). « Non concluant » et « Fermé par le tutorat » ont le même rendu (app/globals.css:3413, 4163). En dehors du corrigé, seuls le texte et la couleur disent l'état. Réduire le texte laisserait donc la couleur seule. « Lecture seule » désigne un texte sans questions, ouvert à la lecture (docs/DECISIONS.md:1997-1999). « Fermé par le tutorat » vient de la question 103, choix a (content/tableau.ts:67-71). Correspondance proposée, calée sur avancementDe (content/tableau.ts:93-97) : À faire (à faire, pas commencé, lecture seule) ; En cours (lecture en cours, lu, entraîné, non concluant) ; En attente du tuteur (arbitrage en attente, indéterminé) ; Acquis ; À revoir (non acquis) ; Fermé (pas encore ouvert, fermé par le tutorat, avec « par le tutorat » écrit en clair). « À rédiger » reste réservé au tuteur et à l'administration. L'accueil de l'agent, la grille de l'administration et les étiquettes dépendent de ce choix.

- **a** : Un seul composant de pastille à 6 états, servi aux trois rôles. Chaque pastille porte un glyphe SVG (grille de 24 de components/Badge.tsx), un mot court et une couleur déjà présente dans les jetons. Le détail s'écrit en texte court visible ou dans le nom accessible, jamais dans une infobulle (elle ne s'ouvre pas au doigt). lib/decision.ts ne change pas, puisqu'il alimente le rapport. Contre : L'administration perd à l'œil une partie des nuances (arbitrage, non concluant), et « À revoir » a déjà un autre sens chez elle (« À revoir (statistiques) », docs/DECISIONS.md:4645-4646).
- **b** : Les mêmes glyphes et les mêmes couleurs partout, avec les mots courts chez l'agent et les 7 libellés actuels côté tuteur et administration. Contre : Deux lexiques pour un même module : un pharmacien qui passe en vue apprenant lit d'autres mots.
- **c** : Garder les libellés et seulement aligner les couleurs, à commencer par « non concluant ». Contre : Le texte ne diminue pas, et retirer des mots ramène à la couleur seule.

Ampleur : moyen : un composant et une table de correspondance, trois écrans à brancher, environ 8 vérifications de bout en bout à adapter.
Décisions touchées : 103 (choix a, « Fermé par le tutorat » gardé en clair) ; 05/10/2026 (pastilles du corrigé) ; 06/10/2026 (coche des vignettes acquises)

### 107. Le mot de l'état réussi : « Acquis » ou « Validé » (Design et ergonomie)

Le propriétaire a écrit « badges des modules validés ou grisés » (docs/DECISIONS.md:1809). Le site dit partout « Acquis » : dans les états (content/tableau.ts:32), les verdicts (lib/decision.ts:130) et les rapports. Le brief pose un message central : « valider un module à l'écran ne vaut pas habilitation » (docs/BRIEF-DESIGN.md:16-18). La question 91 garde cette phrase sur trois écrans (docs/DECISIONS.md:6274). « Validée » désigne déjà le statut d'une question de la banque (docs/DECISIONS.md:2863). Les rapports sont rendus à l'affichage à partir de LIBELLES_VERDICT (lib/rapport.ts:214-219).

- **a** : Garder « Acquis » sur la pastille, comme sur les verdicts et les rapports. Contre : Ce n'est pas le mot du propriétaire ni celui de l'usage courant (« module validé »).
- **b** : « Validé » sur la pastille, « acquis » sur les verdicts et les rapports. Contre : Deux mots pour un même résultat ; « validé » entretient le malentendu que le site combat et se confond avec le statut « validée » des questions.
- **c** : « Validé » partout, rapports compris. Contre : Les rapports déjà émis se liraient autrement à la réimpression (l'empreinte reste valide, lib/sceau.ts:13-14), la phrase centrale est à réécrire, et le mot se confond avec le statut des questions.

Ampleur : petit : quelques libellés ; l'option c touche aussi le rendu des rapports.
Décisions touchées : 91 (phrase « valider ≠ habilitation ») à relire si c est retenue
Dépend de : « Un vocabulaire commun de pastilles d'état »

### 108. Notices : une ligne visible, le reste replié (Design et ergonomie)

On compte environ 330 légendes grises de 13 px (327 className=« legende » dans 60 fichiers) et 149 encarts. La question 91 a déjà ramené les introductions à 635 mots sur 22 écrans (docs/DECISIONS.md:6332). Elle garde la phrase « valider ≠ habilitation » sur le programme, l'évaluation et les Repères (docs/DECISIONS.md:6274). Le pied de page la répète sur chaque écran (app/layout.tsx:546-547). La passation de design demande la phrase « sur chaque écran de cette passation », c'est-à-dire accueil et programme, module, évaluation, connexion et rapport, mais pas l'administration (docs/PASSATION-DESIGN.md:13-19). Aucun composant d'aide repliable commun n'existe. Cette règle de système sera appliquée ensuite par les chantiers agent et administration.

- **a** : Règle : une ligne d'aide visible au plus par bloc ; le reste passe dans un composant « Aide » commun, replié, avec une cible de 44 px. Restent toujours visibles : le bandeau « Mode test : rien n'est enregistré », l'information RGPD de la connexion, l'explication du verdict (lib/decision.ts:137-149), toute mention « document qualité », et la phrase d'habilitation là où la question 91 l'a laissée, pied de page compris. Contre : Une aide repliée est moins lue, et les étapes de bout en bout qui attendent un texte visible échouent si ce texte passe dans un repli fermé (par exemple e2e/parcours.e2e.js:1722).
- **b** : La même règle, avec en plus le retrait de la phrase du pied de page. Contre : La connexion, couverte par la passation et absente des trois écrans de la question 91, perdrait la phrase.
- **c** : Pas de règle commune : chaque chantier réduit son texte à sa manière. Contre : Trois façons de cacher l'aide, sans cohérence d'un rôle à l'autre.

Ampleur : petit pour le composant et la règle ; moyen pour l'application, faite par les chantiers agent et administration.
Décisions touchées : 91 (maintenue par a ; b ne retire que la ligne du pied, que la question 91 ne visait pas) ; passation de design (b s'en écarte pour la connexion)

### 109. Accueil de l'agent : ses modules en pastilles (Vue de l'agent)

/accueil montre les 6 étapes de l'habilitation. Une seule action, « Commencer : <module> », ouvre la page du module (components/CheminAgent.tsx:95-111). Les modules sont sur une autre page (/), rangés dans des blocs repliés (components/TableauDeBord.tsx:263-300). La barre de badges existe déjà, mais en 40 px et sur / (components/BarreBadges.tsx:79). Cette proposition revient sur la question 91 (choix a, « le chemin ») pour le seul profil poste, et se rapproche du choix b, écarté (« les tuiles », docs/QUESTIONS-OUVERTES.md:866-868).

- **a** : L'accueil du poste devient une grille de pastilles, une par module ouvert : vignette de 72 px, titre court, pastille d'état (question du vocabulaire), dans l'ordre du parcours. Le nom lu porte le titre et l'état. Les modules sans question restent grisés et sans lien. Le chemin se réduit à une ligne « Étapes 1 et 2 sur 6 », avec un lien vers le dispositif. Contre : Revient sur la question 91 (choix a) pour le poste ; les étapes 3 à 6 ne se voient plus d'un coup d'œil ; test/accueil.test.ts et e2e/parcours.e2e.js:2899-2906 (six étapes, phrase de l'accueil) sont à réécrire.
- **b** : Garder le chemin, et mettre la grille de pastilles dans l'étape 1 à la place de la jauge et du bouton « Commencer ». Contre : La page s'allonge, et les modules restent sous l'en-tête et le texte des étapes.
- **c** : Ne pas toucher à l'accueil : seulement agrandir la barre de badges du programme et la placer en tête de /. Contre : L'agent reste à deux écrans de ses modules, et la page / garde toutes ses explications.

Ampleur : moyen : un nouveau composant de grille, construit avec les briques existantes (VignetteModule, choisirReprise, ouvrable).
Décisions touchées : 91 (choix a ; b écarté), 103 (ordre du parcours), 101, 05/10/2026 (modules sans question fermés)
Dépend de : « Un vocabulaire commun de pastilles d'état »

### 110. Un écran « Tests » qui réunit tous les tests (Administration)

Aucun écran ne liste tous les tests. Rapports lit les 300 plus récents (lib/rapports.ts:196-218). La fiche de l'agent montre ses traces, un agent à la fois, sans filtre (app/admin/personnel/[id]/page.tsx:236-264). Elle garde les 300 traces les plus anciennes : au-delà, ce sont les plus récentes qui manquent, sans signal (lib/progression.ts:191-196). La constante ESSAIS (lib/statistiques-db.ts:18-38) réunit évaluations conservées et rapports émis, sans double compte. Mais elle écarte les entraînements et les annulés, et donne le verdict brut des évaluations non émises : il faut la compléter. La question 78 (choix c écarté) garde le suivi individuel sur Personnel (docs/DECISIONS.md:4541-4545). Un agent non rattaché n'apparaît que par ses rapports émis. En mode « aucune », l'écran disparaît.

- **a** : Un onglet « Tests » dans Équipe › Personnel, réservé à l'administration (refus côté serveur pour le tutorat). Une ligne par test : date, AG-NNN, module, nature, score, verdict (« brut » tant que le test n'est pas émis, « retenu » après arbitrage), étape. Filtres : agent, module, période, verdict, étape ; les entraînements seulement sous le filtre Nature. Chaque ligne ouvre le rapport ou la fiche de l'agent. Contre : Un écran nouveau ; un usage de la liste de tous les agents à confirmer avec le DPO (finalité 4, docs/RGPD.md:58) ; un « acquis » brut à côté d'un « acquis » visé peut se lire comme une habilitation ; et docs/RGPD.md:58 range les entraînements parmi les données « jamais traitées », une contradiction à corriger avec le DPO.
- **b** : Étendre la page Rapports : y ajouter les évaluations non émises et les entraînements, marqués « non émis ». Contre : La page des visas mélange pièces scellées et simples traces, s'alourdit et atteint plus vite le plafond de 300.
- **c** : Ne rien créer : sur la fiche de l'agent, ajouter des filtres (nature, module, période), un lien vers le rapport émis, et garder les 300 traces les plus récentes au lieu des plus anciennes. Contre : La vue reste agent par agent, sans vue d'ensemble par module ou par date.

Ampleur : gros : nouvel écran, requête sur plusieurs agents à compléter (entraînements, annulés, verdict retenu), filtres, tests unitaires et de bout en bout.
Décisions touchées : 78 (choix c : suivi individuel sur Personnel, respecté par a), 6, 11
Dépend de : « Périmètre : administration seule, ou aussi tutorat ? »

### 111. Rapport imprimé : contenu de la page 1 (synthèse) (Rapports)

Aujourd'hui, la décision, l'identification, le tableau par question et les visas tiennent sur 3 pages, et les visas sont seuls en page 3 (lib/rapport.ts:327-371 ; mesure dans le bac à sable, données fictives : 7 à 10 pages pour 10 questions). Pièce de l'étape 2 (question 7), la page 1 doit porter au minimum : en-tête et logos (questions 20 et 41), statut, identifiant AG et nom, module, critère, tirage, date, verdict final, score, seuil et bande, verdict brut et motif d'arbitrage (questions 4 et 26), exclusions et retraits (question 19), trois visas avec la signature (questions 2 et 25), numéro et empreinte. La décision du 05/10/2026 fixe la règle des pastilles (le mot porte le sens, la couleur et le symbole le doublent) et garde le rapport en texte (docs/DECISIONS.md:7735-7766). Sans conservation, l'identification est remplie à la main (lib/rapport.ts:260), dans des cellules de visa vides de 56 px (lib/rapport.ts:472).

- **a** : Page 1 : en-tête ; cadre de la décision (verdict, score, seuil, bande ; verdict brut et motif seulement en cas d'arbitrage ; une ligne pour les exclusions et retraits) ; identification sur 2 lignes ; une rangée de pastilles numérotées par question, chacune avec un mot court et un symbole (« ✓ juste », « ½ partiel », « ✗ faux », « élim. », « exclue » barrée), et une légende ; les 3 visas avec signature ; l'empreinte. Les lignes scellées des fiches remises, du niveau cible et du jugement des caches (questions 59, 62-63, 52) passent en tête d'annexe. Saut de page forcé, puis l'annexe : tableau de synthèse, détail, barème, sources. Contre : Revient en partie sur la décision du 05/10/2026 (rapport gardé en texte) ; les tests qui figent les phrases sont à réécrire ; et la page 1 peut déborder sans alerte (motif d'arbitrage jusqu'à 1 000 caractères, bandeau d'essai, nom porté hors sceau) : il faut une règle de repli.
- **b** : La même page 1, sans aucun résultat par question : seulement un renvoi « Détail par question : annexe A ». Contre : Un auditeur doit tourner la page pour voir quelle question éliminatoire a fait échouer le critère.
- **c** : Garder le tableau « Synthèse par question » en page 1 et resserrer le reste. Contre : La page déborde au-delà d'environ 10 à 12 questions, donc toujours pour un tirage Complet.

Ampleur : moyen : réécriture de sectionCritere et du CSS d'impression, tests à mettre à jour ; aucune donnée ni schéma de base touché.
Décisions touchées : 7, 2, 4, 19, 25, 26 (contenus repris et déplacés) ; 05/10/2026 (rapport en texte : a y revient en partie)

### 112. Toucher une pastille : où arrive-t-on ? (Vue de l'agent)

Aujourd'hui, une pastille ou une carte ouvre la page du module. Le bouton « Passer l'évaluation » est tout en bas, après le cours et les documents (app/module/[id]/page.tsx:133-262, bouton ligne 249). Aucune règle n'exige la lecture avant le quiz (app/api/evaluation/route.ts). L'écran de réglage a déjà un bouton secondaire « Revoir le module » (components/Evaluation.tsx:1206-1208). La lecture d'un module n'est notée que lorsque la dernière section de sa page est atteinte (components/LectureModule.tsx:66-80). Ce compte s'affiche en « modules lus » chez le tuteur (app/admin/personnel/[id]/page.tsx:140) et dans Ma progression (components/Progression.tsx:104).

- **a** : La pastille ouvre directement l'écran de lancement du quiz (/module/<id>/evaluation) ; le bouton existant « Revoir le module » y reste. Contre : L'agent n'a plus le cours sous les yeux, et le compte « modules lus » vu par le tuteur et le pharmacien baisse, puisque la page du module n'est plus traversée.
- **b** : La pastille ouvre toujours la page du module, mais « Passer l'évaluation » monte en tête de page, au-dessus du cours. Contre : Un écran de plus reste sur le chemin du quiz.
- **c** : La pastille ouvre un petit volet à deux gros boutons : « Quiz » et « Cours ». Contre : Un geste de plus que a, et un volet à créer et à rendre accessible.

Ampleur : petit : changer des liens ou déplacer un bouton ; l'étape de bout en bout (e2e/parcours.e2e.js:1087-1092) est à adapter dans tous les cas.
Décisions touchées : aucune

### 113. Arrivée du pharmacien : ses visas et ses résultats d'abord (Administration)

Le pharmacien arrive sur « Le circuit » (app/accueil/page.tsx:96-190) : six étapes surtout tournées vers le contenu, sans aucun résultat de test, avec seulement des nombres en attente. La légende de fin (app/accueil/page.tsx:178-187) parle du stockage et du mode de conservation. Elle dit aussi : « Le site couvre les étapes 1 et 2 de l'habilitation : valider un module ne vaut pas habilitation ». La question 91 a apporté cette phrase depuis la page des codes (docs/DECISIONS.md:6385-6386). Cet accueil a été tranché à la question 91 (lot 2). Sont vérifiés : la somme des pastilles (test/accueil.test.ts) ; les six arrêts et « À côté du circuit » (e2e/parcours.e2e.js:4057-4097) ; la visite guidée, qui présente le Pilotage comme « l'écran à ouvrir en premier » (content/tutoriel.ts:141-146).

- **a** : Pour l'administration seulement : « À viser » en tête (les rapports en attente de son visa, cliquables). Puis quatre chiffres sur 30 jours, lus sur les rapports avec le verdict retenu après arbitrage, comme le Pilotage. Puis un lien « Tous les tests ». Le circuit passe dans un repli. La phrase « ne vaut pas habilitation » reste sur l'accueil ; seuls stockage et conservation vont dans Réglages. En mode « aucune », pas de chiffres. Contre : Revient sur la question 91 (lot 2) ; le test de l'accueil, le parcours de bout en bout et la visite guidée sont à reprendre.
- **b** : Garder le circuit et ajouter au-dessus une bande « À viser · 5 derniers tests ». Contre : La page s'allonge (1,1 écran mesuré sur poste) et reste tournée vers le contenu.
- **c** : Ne rien changer, sauf déplacer la mention du stockage et de la conservation dans Réglages. Contre : Le pharmacien ne voit toujours aucun résultat à l'arrivée.

Ampleur : moyen : une variante de l'accueil pour l'administration, qui réutilise les lectures existantes (rapportsEnAttente, comptesPilotage).
Décisions touchées : 91 (lot 2, accueil « le chemin »)
Dépend de : « Périmètre : administration seule, ou aussi tutorat ? »

### 114. Rapport imprimé : volume de l'annexe (Rapports)

Le détail représente environ 1 690 mots sur 3 230 et occupe 4 à 7 pages pour 10 questions. Les justifications par proposition (question 85 : « le rapport A4 l'imprime de même », docs/DECISIONS.md:5565-5566) font passer l'échantillon de 7 à 10 pages (lib/rapport.ts:272-322). La source est répétée sous chaque question (lib/rapport.ts:320), alors que les sources sont déjà regroupées en fin de rapport (lib/rapport.ts:375). Un bloc de détail ne se coupe jamais entre deux pages (break-inside: avoid, lib/rapport.ts:495 et 507) : une longue QIM laisse une fin de page vide.

- **a** : Annexe complète mais compacte : tout est gardé, justifications comprises. La source renvoie par un numéro à la liste finale. Le corps passe à 9,5 pt. Les métadonnées des questions s'affichent sur deux colonnes. Contre : Il reste environ 5 à 6 pages pour 10 questions, et 9,5 pt (contre 11 pt aujourd'hui) se lit mal sur une photocopie classée en GED.
- **b** : Détail complet seulement pour les questions fausses, partielles ou exclues ; une ligne par question juste (numéro, format, « exacte »). Contre : Revient en partie sur la question 85 : un auditeur ne voit plus pourquoi une réponse juste l'était, et le test d'échappement (test/rapport.test.ts:59-60) perd son objet.
- **c** : Annexe inchangée. Contre : 7 à 10 pages pour 10 questions, contraire à la demande.

Ampleur : petit pour a (gabarit et CSS) ; moyen pour b (règle d'affichage par question et tests).
Décisions touchées : 85 (b y revient en partie), 18 et 71 (réservées toujours montrées), 05/10/2026 (« (attendue) » gardé sur le rapport)

### 115. Écran « Régler l'évaluation » : un bouton et trois pastilles (Vue de l'agent)

L'écran compte environ 9 blocs de texte, 3 options de tirage et 2 options de mode, toutes décrites (components/Evaluation.tsx:1031-1212). Le niveau cible est déjà imposé au poste. Les valeurs par défaut sont déjà Habilitation et Évaluation (lignes 573-574). La règle écrite exige d'annoncer avant de commencer le seuil et la règle éliminatoire (docs/PASSATION-DESIGN.md:237). La bande de garde est annoncée aujourd'hui, et la visite du poste promet cette annonce (content/tutoriel.ts:76). La mention du schéma à découvrir jugé par le tuteur (question 52) conditionne la note.

- **a** : Trois pastilles (nombre de questions, seuil en %, nombre d'éliminatoires), une phrase de règles (« Une erreur à une éliminatoire = non acquis ; sous N questions, non concluant ») et deux grands boutons : « M'évaluer » (Habilitation, évaluation) et « M'entraîner » (Découverte, entraînement). Le reste (Complet, bande de garde, réservées, répartition) va dans un repli « Détails ». Restent visibles hors du repli : l'encart d'évaluation interrompue (Reprendre / Abandonner), l'encart d'identité (« Ce n'est pas moi : me détacher ») et le schéma à découvrir. Si la banque est insuffisante, « M'évaluer » est grisé, avec sa raison en une ligne. Contre : Il faut valider qu'un repli vaut encore annonce, et corriger la phrase de la visite sur la bande de garde. Le parcours de bout en bout clique environ 25 fois sur « Commencer ». Et « M'entraîner » fixé sur Découverte retire l'entraînement sur le tirage Habilitation.
- **b** : Garder l'écran et replier seulement les blocs Tirage et Mode sous « Options » ; les règles et le bouton « Commencer » restent visibles. Contre : Le texte des règles reste long, et l'entraînement se cache derrière un repli.
- **c** : Ne rien changer. Contre : Une dizaine de blocs reste entre l'agent et sa première question.

Ampleur : moyen : restructurer la branche « réglage » d'un composant de 1 700 lignes, sans toucher au tirage.
Décisions touchées : 52, 62, 63, 71 (textes des réservées), 91 (introductions courtes)
Dépend de : « Notices : une ligne visible, le reste replié »

### 116. Cibles tactiles : 44 px dès que le pointeur est un doigt (Design et ergonomie)

La règle pointer: coarse (app/globals.css:3272-3279) couvre le volet, mais pas les items du tiroir. Ils restent à 32 px au-dessus de 62rem, iPad en paysage compris (lignes 1473, 1501, 1540 ; rattrapage seulement sous 62rem, lignes 1594-1600, ou en mode zone). Sont aussi sous 44 px : les croix de fermeture du tiroir et de la visite (32 px, lignes 1420-1423 et 1207-1210), les puces de filtre (36 px, ligne 2712) et l'interrupteur de vue du volet (32 px, ligne 1130). Le balayage du 26/09 mesurait au seuil AA de 24 px (docs/AUDIT-ERGONOMIE.md:700-702). Deux points de rupture se chevauchent à 992 px, 62rem et 61,9375rem (lignes 998 et 4097 contre 1165 et 1579) : on les aligne au passage.

- **a** : Une seule règle pointer: coarse donne var(--cible) en hauteur minimale à toute commande hors du texte courant : liens de navigation, boutons, summary, puces, croix de fermeture. Les liens dans une phrase sont exclus, comme le prévoit WCAG 2.5.8. Le 32 px resserré reste à la souris. Les points de rupture sont alignés. Contre : Le tiroir peut de nouveau déborder d'un iPad en paysage (692 px pour 679 mesurés le 22/09) ; « Revoir la présentation » a déjà été masqué pour cette raison (app/globals.css:3281-3285), et d'autres entrées pourraient suivre.
- **b** : Corriger seulement les cinq cas relevés. Contre : Aucun garde-fou : le prochain composant reprendra le défaut.
- **c** : Ne rien faire : le seuil AA de 24 px est atteint. Contre : Contredit le jeton --cible (« 44 en tactile ») et l'usage avec des gants.

Ampleur : petit : une règle, puis des mesures sur iPad en paysage.
Décisions touchées : « Hauteur de ligne resserrée » (choix c, 19/09) gardée à la souris ; 61 (tiroir sur poste) inchangée

### 117. Corrigé en pastilles (Vue de l'agent)

Le corrigé affiche un en-tête dense (points, seuil, bande, tirage), un encart d'explication, une légende de cible, toutes les questions corrigées en entier, la fiche de synthèse, un encart « ne vaut pas habilitation » et 3 à 5 boutons selon le cas (components/Evaluation.tsx:1457-1527). Les pastilles correct/incorrect existent déjà par proposition (docs/DECISIONS.md:7735). « Rapport de session » est le chemin vers la preuve de l'étape 2.

- **a** : En tête, le verdict et le score en grand. Puis une rangée de pastilles, une par question (juste ou fausse, avec un texte lu, cliquable vers son détail). Seules les questions ratées sont dépliées. La fiche de synthèse reste visible (question 59). Quatre boutons : « Refaire les ratées », « Module suivant », « Rapport de session », « Mes modules ». L'explication d'un verdict indéterminé ou non concluant reste en clair. Contre : Une question juste n'est plus relue d'emblée, et le barème (bande, tirage) recule sous l'en-tête.
- **b** : Garder le détail complet ; ramener l'en-tête au score et au verdict, et garder 3 boutons. Contre : Le corrigé reste long à faire défiler sur tablette.
- **c** : Ne rien changer. Contre : Le résultat se perd parmi les blocs.

Ampleur : moyen : nouvelle présentation du résultat ; la correction côté serveur et le rapport ne changent pas.
Décisions touchées : 85 (justification par proposition), 59 (fiche de synthèse visible), 05/10/2026 (pastilles du corrigé)

### 118. Une grille agents × modules en pastilles (Administration)

L'avancement par module est déjà calculé (content/avancement-agent.ts:1-90), mais affiché seulement agent par agent, sur sa fiche. Le Répertoire de Personnel est une liste agent × critère, réduite au dernier rapport émis (app/admin/personnel/page.tsx:189-256). Il transpose le « Parc & historique » de la métrologie, avec son export CSV (app/admin/personnel/repertoire.csv). Il est cité par la finalité 2 du registre (docs/RGPD.md:58) et par docs/DECISIONS.md:36. « Acquis » s'y lit avant arbitrage. Les traces ne se posent qu'après le rattachement (content/avancement-agent.ts:12-13). Le nombre réel de modules n'est pas connu (le chiffre de 58 vient de la base de test).

- **a** : Ajouter à Personnel une vue « Grille » à côté du Répertoire, qui reste en place avec son export. Une ligne par agent actif, une colonne par module, avec un filtre obligatoire (filière ou bloc). Une pastille par état, avec un libellé lisible et pas seulement une couleur (vocabulaire commun). La mention « avant arbitrage, ne vaut pas habilitation ». Un clic ouvre la fiche de l'agent. Contre : Peu lisible sur téléphone, et un agent non rattaché y paraît « pas commencé » même s'il a des rapports émis : une fausse information sur un écran de suivi.
- **b** : Une grille par module seulement : combien d'agents sont acquis, en cours ou pas commencés, sans identifiant. Contre : Ne dit pas qui, et fait en partie double emploi avec Statistiques.
- **c** : Garder le Répertoire en liste. Contre : La vue d'ensemble par agent reste à reconstituer fiche par fiche.

Ampleur : moyen : lire les dernières traces de plusieurs agents, construire la grille et les filtres ; la règle d'avancement est déjà testée.
Décisions touchées : 6, 11, 103 (fiche de l'agent)
Dépend de : « Un vocabulaire commun de pastilles d'état »

### 119. Rapport imprimé : textes explicatifs et mentions répétées (Rapports)

Plusieurs textes se répètent ou expliquent. L'encadré « Ce rapport ne vaut pas habilitation » (50 mots, lib/rapport.ts:365-367). La note sous les visas (30 mots, ligne 194). La notice du détail (55 mots, ligne 373). L'objet de chaque visa (environ 15 mots, lignes 110-114). La phrase de conservation dans le pied de chaque page (lignes 396-409, 530). Le numéro écrit deux fois en tête (lignes 330 et 524). La question 7 n'impose que la mention de statut et la procédure. L'attestation de l'apprenant est enregistrée en base comme commentaire de son visa (lib/rapports.ts:186-188). Le rendu ne la masque que si elle est identique à l'objet (lib/rapport.ts:175).

- **a** : Une phrase de statut en page 1 : « Preuve de l'étape 2 seulement, ne vaut pas habilitation (chapitre IV de la fiche) ». Objets des visas du tuteur et du pharmacien en 3 ou 4 mots ; l'attestation de l'apprenant reste imprimée telle qu'elle est enregistrée. La notice du détail est remplacée par la légende des pastilles (si la page 1 les retient). La phrase de conservation est imprimée une fois, en annexe. Le numéro est écrit une seule fois. Contre : Il faut adapter test/rapport.test.ts:63, 77 et 95 ; et sans pastilles en page 1, supprimer la notice retire la seule explication des mentions « éliminatoire », « réservée » et « obligatoire ».
- **b** : Déplacer les textes intégraux dans une rubrique « Notes » en fin d'annexe ; la page 1 ne garde que des renvois. Contre : La page 1 ne dit plus en toutes lettres ce que la pièce ne prouve pas, alors que c'est elle que lit l'auditeur.
- **c** : Tout garder. Contre : Environ 250 mots d'explication par rapport, dont une partie répétée sur chaque page.

Ampleur : petit : textes et constantes, sans logique touchée.
Décisions touchées : 7 (mention gardée en version courte), 9 (visa du pharmacien qui ne prononce pas l'habilitation, gardé en une phrase)
Dépend de : « Rapport imprimé : contenu de la page 1 (synthèse) »

### 120. Quiz accessibles : propositions de QIM groupées, touche « suivant » (Design et ergonomie)

Les boutons Vrai / Faux / Je ne sais pas d'une QIM ne sont pas groupés avec leur proposition : il n'y a pas de role=radiogroup (components/Evaluation.tsx:1379-1412). Le schéma, lui, l'est (components/SchemaQuestion.tsx:129). Un lecteur d'écran annonce donc « Vrai » cinq fois, sans dire pour quelle proposition (audit Z4). La touche « suivant » du clavier virtuel est toujours déclarée sur le schéma à écrire (components/SchemaQuestion.tsx:199 ; audit Z3, « Décision : aucune »). L'audit du 24/09 a laissé ces deux correctifs sans décision.

- **a** : Grouper chaque proposition de QIM dans un radiogroup nommé par son texte, et faire passer la touche « suivant » au champ suivant du schéma. Contre : Deux changements à contrôler au lecteur d'écran et sur iPad, où le comportement de « suivant » reste [à vérifier].
- **b** : Seulement le groupement des propositions. Contre : La touche « suivant » reste trompeuse sur le schéma à écrire.
- **c** : Ne rien faire. Contre : Un lecteur d'écran continue d'annoncer « Vrai » sans dire à quelle proposition il se rapporte.

Ampleur : petit : deux correctifs locaux.
Décisions touchées : aucune (audit Z3 et Z4 laissés sans décision)

### 121. Rattachement de la progression : où reste-t-il visible ? (Vue de l'agent)

Sans rattachement (identifiant d'agent et code personnel), les évaluations, les lectures et les reprises ne sont pas conservées, et l'émission du rapport passe par un autre chemin (lib/progression.ts:15-27). Aujourd'hui, ce geste passe par trois endroits : l'encart RattachementRelie de l'accueil (app/accueil/page.tsx:69-78), l'encart d'identité du réglage (« Ce n'est pas moi : me détacher », components/Evaluation.tsx:1196-1203) et une étape de la visite. Aucune question ne dit où il reste visible quand l'accueil passe en pastilles et que les textes sont coupés. Le contenu exact de RattachementRelie n'a pas été lu [à vérifier].

- **a** : Garder visibles, hors de tout repli : l'encart de rattachement sur l'accueil, au-dessus des pastilles, tant que l'agent n'est pas rattaché ; l'encart d'identité sur le réglage ; une carte de rattachement dans la visite quand la conservation est active. Contre : Un bloc de texte reste au-dessus des pastilles pour un agent non rattaché.
- **b** : Ne garder le rattachement que dans la visite et dans « Ma progression ». Contre : Un agent qui saute la visite peut passer ses évaluations sans rattachement, et elles ne seront pas conservées.
- **c** : Laisser les questions sur l'accueil, le réglage et la visite en décider chacune. Contre : Le geste peut disparaître d'un écran sans que personne l'ait voulu.

Ampleur : petit : placement d'encarts existants.
Décisions touchées : aucune
Dépend de : « Accueil de l'agent : ses modules en pastilles »

### 122. « Ne vaut pas habilitation » à l'écran : où la garder ? (Vue de l'agent)

La phrase figure dans l'en-tête de l'accueil (app/accueil/page.tsx:65-66), l'encart du module (app/module/[id]/page.tsx:231), l'en-tête de l'évaluation (app/module/[id]/evaluation/page.tsx:119-120), l'encart du corrigé (components/Evaluation.tsx:1508) et le haut du programme (app/page.tsx:284). Le pied de chaque page dit « Un rapport ne vaut pas habilitation » (app/layout.tsx:546). La barre de passation porte une variante : « ce n'est pas un avancement d'habilitation » (components/Evaluation.tsx:1678). La bande du fil n'a volontairement aucune phrase (components/FilHabilitation.tsx:13). C'est un texte réglementaire (questions 7 et 47). La question 91 l'a maintenu sur le programme, l'évaluation et les Repères. Le pied de page se décide dans la question sur les notices.

- **a** : Retirer la variante de la barre de passation et l'encart du module. Garder l'en-tête de l'évaluation, le corrigé, l'accueil et le pied. Contre : L'accueil garde la phrase deux fois (en-tête et pied) ; le parcours de bout en bout l'attend sur l'accueil (e2e/parcours.e2e.js:2905).
- **b** : Retirer aussi l'en-tête de l'évaluation. Contre : Revient sur la question 91, qui maintenait la phrase sur l'évaluation.
- **c** : Ne rien changer. Contre : La répétition use l'attention que la phrase doit retenir.

Ampleur : petit : supprimer quelques phrases.
Décisions touchées : 7, 47, 91 (phrase gardée sur le programme, l'évaluation et les Repères)
Dépend de : « Notices : une ligne visible, le reste replié »

### 123. Écrans de l'administration : notices repliées, purges derrière un bouton (Administration)

Environ 220 mots au-dessus du composeur de parcours (app/admin/personnel/[id]/page.tsx:187-202). Environ 100 mots sous « Identifiants d'agents » (app/admin/personnel/page.tsx:89-98), placés là par la question 91, lot 1 (docs/DECISIONS.md:6277-6279). La purge des rapports (app/admin/rapports/page.tsx:214-252) et la purge de la progression restent toujours visibles. La fiche d'un rapport compte 18 légendes, dont un long paragraphe d'aide au visa (app/admin/rapports/[id]/page.tsx:320-322) : aucun audit ne l'avait couverte. Sur l'ancienneté, la phrase « Aucune échéance n'est prononcée ici » est exigée par la question 49 et vérifiée de bout en bout (e2e/parcours.e2e.js:1424-1427). Créer un code est un geste hebdomadaire (app/layout.tsx:244-245) : son formulaire reste déplié.

- **a** : Une phrase visible par écran, le reste dans « Comment ça marche ? » (composant commun). Restent visibles la phrase d'ancienneté (question 49) et la correspondance tenue hors du site (question 28). « Purge manuelle des rapports » et « Purger la progression » s'ouvrent par un bouton au nom explicite, avec le focus envoyé dans le formulaire et l'avertissement affiché une fois ouvert. La fiche d'un rapport met verdict et visas en tête, détail et légendes repliés. Contre : Revient sur le placement de la question 91 (lot 1) ; il faut reprendre e2e/parcours.e2e.js:3762-3763, 5521-5522 et 6839-6840 (champ de confirmation et bouton de purge à atteindre).
- **b** : Supprimer les notices ; ne garder que les messages affichés au moment d'agir. Contre : Des règles disparaissent de l'écran et devront être redites ailleurs (Repères, visite guidée).
- **c** : Ne rien changer. Contre : Les écrans du pharmacien restent longs à parcourir.

Ampleur : moyen : six écrans touchés, sans changer leur logique.
Décisions touchées : 91 (lot 1 : a revient sur le placement des aides), 28, 49
Dépend de : « Notices : une ligne visible, le reste replié »

### 124. Empreinte : quelle longueur imprimer ? (Rapports)

Le rapport imprime 16 caractères de l'empreinte dans le pied et 12 dans chaque visa (lib/rapport.ts:180 et 531). Elle n'apparaît en entier que sur l'écran d'administration (app/admin/rapports/[id]/page.tsx:121). Le chemin de vérification retenu (question 48) : retrouver le rapport par son numéro, lire l'empreinte, la comparer au JSON du paquet (questions 32 et 33). Ce JSON porte déjà l'empreinte en entier (lib/registre.ts:185). La question 48 tient l'empreinte recopiée à la main pour une source d'erreur (docs/DECISIONS.md:1420-1424). La longueur imprimée dans le pied se décide ici seulement.

- **a** : Empreinte complète (64 caractères, police à chasse fixe, 8 pt) une fois en page 1, sous les visas ; 12 caractères dans le pied et dans les visas. Contre : Une ligne de plus sur une page serrée, que personne ne compare à l'œil : la vraie vérification reste le recalcul à partir du JSON du paquet.
- **b** : Garder les longueurs actuelles. Contre : Le pied (16 caractères) et les visas (12) n'ont pas la même longueur, ce qui trouble la comparaison, même si 64 bits suffisent contre une falsification.
- **c** : Empreinte complète en annexe seulement. Contre : La page 1 ne se suffit plus pour un contrôle.

Ampleur : petit : une ligne de gabarit ; le jeu d'essai (test/rapport.test.ts:44 et 103) utilise une empreinte de 16 caractères.
Décisions touchées : 48 (mention sans empreinte), 32, 33

### 125. Rapport imprimé : en-tête et pied répétés sur chaque page (Rapports)

L'en-tête (28 mots) et le pied (51 mots) se répètent sur chaque page grâce aux balises thead et tfoot (lib/rapport.ts:517-533) : environ 790 mots sur 10 pages. La référence ne peut pas passer à la ligne (lib/rapport.ts:454). Dans le bac à sable, sans les polices Aptos ni Inter, le bloc de titre se coupe sur une dizaine de lignes. La mesure retenue le 19/09/2026 en donnait quatre (docs/DECISIONS.md:1036-1039) [à vérifier sur les postes]. Les tailles des logos sont fixées par la question 41.

- **a** : En-tête complet en page 1 seulement. En annexe, une ligne : logos réduits en hauteur, « Annexe — RAP-… », date. Le pied est ramené au statut court et au numéro ; la mention de statut (Document qualité, Phase d'essai ou Mode test) reste sur chaque page (question 7). La référence de l'en-tête peut passer à la ligne. Contre : Les logos de l'annexe sont plus petits qu'en page 1, une variante à vérifier sous la charte (question 41). Et la page 1 sort de la structure thead et tfoot : il faut vérifier que le pied, porteur du statut, y est toujours imprimé.
- **b** : Le même en-tête sur toutes les pages, mais sur 2 lignes au plus (titre raccourci, référence sous le titre) ; pied raccourci. Contre : Il reste environ 40 mots répétés par page.
- **c** : Inchangé. Contre : Un en-tête de plusieurs lignes et un pied de 4 lignes sur chaque page.

Ampleur : petit : gabarit et CSS d'impression, à contrôler à l'impression sur les postes.
Décisions touchées : 20 et 41 (logos incrustés en data:, tailles de la page 1 inchangées), 7 (statut sur chaque rapport)
Dépend de : « Empreinte : quelle longueur imprimer ? »

### 126. Une échelle de 5 tailles et un plancher à 14 px (Design et ergonomie)

On compte 33 tailles de texte à l'écran. 86 déclarations sur 171 sont sous 14 px : 13 px ×41, 11 px ×18, 12 px ×17, plus du 10, du 9 et du 8 px (app/globals.css:964, 3082, 4157, 4207). Le 22/09, les 11 px ont été laissés tels quels, faute de règle (docs/DECISIONS.md:1960-1962). Les jetons du CSS formaient le point 6 de la question 90 : non retenu le 02/10, ce point reste en attente (docs/QUESTIONS-OUVERTES.md:943 et 959-965 ; docs/DECISIONS.md:6201-6203). La lecture se fait debout, à distance, sur un iPad manipulé avec des gants. Le volet replié mesure 544 px. Avec des lignes de 44 px, il atteint 692 px pour 679 disponibles sur iPad en paysage (docs/DECISIONS.md:1923-1926). Le passage des capitales aux minuscules se décide dans la question sur les étiquettes.

- **a** : Cinq jetons de taille : 14, 16, 19 px, h2, h1. Plancher de 14 px à l'écran, hors graduations SVG et impression. Contre : Les écrans denses de l'administration et le volet s'allongent (hauteur à remesurer) ; le parcours de bout en bout lit certaines étiquettes avec innerText (e2e/parcours.e2e.js:788, 791) et peut casser [à vérifier].
- **b** : Six jetons, avec un plancher de 12 px. Contre : Reste sous le confort visé pour une lecture debout, à distance ou avec des gants.
- **c** : Ne rien changer et documenter l'échelle actuelle. Contre : 33 tailles restent à choisir au cas par cas, et la moitié du texte reste sous 14 px.

Ampleur : moyen : une seule feuille de style, mais tous les écrans à revoir à l'œil et le volet à remesurer.
Décisions touchées : 90 (point 6, jetons du CSS, non retenu le 02/10 : la question le repropose) ; constat « non corrigé » du 22/09

### 127. La page programme (/) pour l'agent : que garder ? (Vue de l'agent)

Pour le poste, / empile : un bandeau d'accueil (avertissement, nombre de critères), le choix Intégration ou Maintien, la carte « Mon programme », 4 tuiles, la barre de badges, une recherche avec 2 filtres, les blocs repliés, les documents, la section rapport et « Ma progression » (app/page.tsx:243-383 ; components/TableauDeBord.tsx:625-1129). La page fait 3,5 écrans sur poste. Le choix Intégration ou Maintien change le programme affiché quand le tutorat n'a pas fixé de parcours (app/page.tsx:293-321, question 103). Les liens /#modules, /#rapport et /#progression servent au menu, à la visite, au chemin et au corrigé (app/layout.tsx:136-145 ; content/tutoriel.ts:63 ; components/CheminAgent.tsx:107 ; components/Evaluation.tsx:1517).

- **a** : Si l'accueil passe en pastilles : pour le poste, / devient « Mes résultats » (rapport à télécharger ou à émettre avec la mention « document qualité », Ma progression, documents du profil). Le choix Intégration ou Maintien reste tant que le tutorat n'a pas fixé de parcours. La mention « parcours dégradé » reste visible pour un programme à la carte (question 50). Les tuiles, la recherche et la carte « Mon programme » sont retirées. Contre : La recherche par mot-clé disparaît pour le poste ; tous les liens vers /#modules sont à réorienter ; lib/arrivee.ts et app/page.tsx doivent rester d'accord ; le parcours de bout en bout (dépliage des blocs, « Mon programme ») est à reprendre.
- **b** : Garder /, mais remplacer les blocs repliés par la même grille de pastilles, et retirer les tuiles et la recherche. Contre : Deux pages montrent les mêmes pastilles.
- **c** : Ne rien changer. Contre : Le poste garde une page de 3,5 écrans, surtout faite d'explications.

Ampleur : moyen : une branche « poste » dans une page serveur et dans un composant de 1 100 lignes ; les profils tuteur et administration ne bougent pas.
Décisions touchées : 91 (lot 1, blocs repliés), 101, 103, 50, 55
Dépend de : « Accueil de l'agent : ses modules en pastilles »

### 128. Menu d'administration allégé (Administration)

L'administration compte 26 liens répartis en 6 sous-menus (app/layout.tsx:221-318). Le menu est un accordéon : seul le groupe de la page en cours s'ouvre, et les sous-menus sont repliés à l'arrivée (docs/DECISIONS.md:2156-2181). Le pharmacien voit donc des intitulés, pas 38 liens. Le groupe Formation (4 liens) montre le programme avec les droits de gestion : modules sans question ouverts, programme qu'on peut composer (e2e/parcours.e2e.js:6557). L'interrupteur « Vue apprenant », lui, ouvre le mode test (docs/DECISIONS.md:7062-7064) : ce n'est pas un doublon. Deux doublons réels : « Signalées » et Suivi › Signalements ; « Écrire une question » et le bouton « Nouvelle question » (app/admin/questions/page.tsx:376).

- **a** : Pour l'administration : retirer le groupe Formation. Questions passe de 6 à 4 liens (Banque, À vérifier, Déposer, Mises en situation). Squelette et Réglages fusionnent en un sous-menu « Paramétrage ». La recherche « Aller à » trouve toujours tout. Contre : Revient sur les questions 81, 89 et 91, pour un gain réel modeste (un intitulé, 3 liens dans des sous-menus déjà repliés). Le programme n'est plus accessible directement avec les droits de gestion, seulement en mode test. Il faut reprendre e2e/parcours.e2e.js:1979, 2224, 4096 et 4594, ainsi que la visite (content/tutoriel.ts:155-160).
- **b** : Retirer seulement « Signalées » et « Écrire une question », les deux doublons réels. Contre : Revient sur la question 89 (« Signalées » au menu) pour un gain minime.
- **c** : Menu inchangé. Contre : Six sous-menus à ouvrir un par un, et deux doublons.

Ampleur : petit : composition du menu dans app/layout.tsx, puis visite guidée et parcours de bout en bout à adapter.
Décisions touchées : 81, 89, 91 (lot 2), 94 ; accordéon du 23/09/2026
Dépend de : « Périmètre : administration seule, ou aussi tutorat ? »

### 129. Menu du poste : ce qui ne sert pas au quiz (Vue de l'agent)

Pour le poste, le menu compte 9 à 11 entrées selon le code. « Composer le programme » apparaît si le profil n'est pas imposé, « Ma progression » seulement avec conservation et base (app/layout.tsx:136-145). L'en-tête porte la barre « Rechercher un écran », Mode zone et Quitter (app/layout.tsx:450-482). L'entrée RGPD doit rester à un geste de chaque écran (docs/DECISIONS.md:1873-1880). La recherche ne trouve que les écrans du menu (docs/DECISIONS.md:6976-6978).

- **a** : Repères en une seule entrée (la page /reperes, qui existe déjà). « Ma progression » et « Mes évaluations » fusionnées en « Mes résultats » (ancre existante). Pas de barre de recherche pour le poste. Vos données, Mode zone et Quitter restent. Si l'accueil et la page programme changent, les entrées suivent leurs nouvelles adresses. Contre : Revient sur la question 93 (barre de recherche pour tous) pour le poste ; moins d'entrées, c'est moins de cibles pour la recherche, y compris par le bouton Menu sur téléphone ; le parcours de bout en bout vérifie les entrées du menu (e2e/parcours.e2e.js:401).
- **b** : Garder les groupes ; seulement réduire Repères à une entrée et fusionner « Ma progression » avec « Mes évaluations ». Contre : La barre de recherche et le menu restent presque aussi chargés.
- **c** : Ne rien changer. Contre : Le menu montre surtout des écrans de lecture, pas de quiz.

Ampleur : petit : la composition des groupes se fait à un seul endroit (app/layout.tsx).
Décisions touchées : 93 (choix b), 91 (menus), RGPD du 22/09/2026 (entrée gardée)

### 130. Un mode zone qui agrandit vraiment (Design et ergonomie)

Le mode zone passe body à 18 px (app/globals.css:3104), mais aucune taille n'est posée sur html (lignes 129-132). Le texte sans taille explicite passe bien à 18 px. En revanche, les tailles en rem restent sur une base de 16 px : les propositions de quiz restent à 16 px (ligne 683), les légendes à 13 px. Le libellé du bouton ne change pas quand le mode est activé (components/ModeZone.tsx:60, audit Z4 ouvert). La décision A6 du 21/09 fixe le mode zone à « corps de texte de 16 à 18 px », réglé par poste, « sans pénaliser le poste de bureau » (docs/DECISIONS.md:900-906).

- **a** : En mode zone, poser la taille sur la racine (html à 112,5 %) au lieu de body, pour que tout le texte en rem grossisse. Le bouton affiche « Mode zone : activé ». Contre : Élargit la décision A6. Les marges et largeurs en rem grossissent aussi : la mise en page de l'iPad en portrait, le calcul du tiroir et les mesures de bout en bout (e2e/parcours.e2e.js:2401, 2477) sont à refaire.
- **b** : Une liste explicite de composants agrandis en mode zone (propositions, pastilles, légendes), plus le libellé « activé ». Contre : Une liste à tenir à jour : ce qu'elle oublie reste petit, comme aujourd'hui.
- **c** : Mode zone automatique sur tout écran tactile, sans bouton. Contre : Contredit la décision A6 : ce n'est plus un réglage par poste, et le téléphone y passe aussi.

Ampleur : petit en code, moyen en vérifications sur iPad.
Décisions touchées : A6 du 21/09 (élargie par a, contredite par c)

### 131. Rapport de session à plusieurs critères : ordre des pages (Rapports)

Le rapport que l'apprenant télécharge peut couvrir plusieurs critères (components/TableauDeBord.tsx:1118). Chaque critère commence alors une nouvelle page, avec tout son contenu (lib/rapport.ts:327, 535). Avec une synthèse d'une page suivie d'une annexe, il faut fixer l'ordre des pages. Sans conservation, les cellules de visa vides servent à la signature à la main (lib/rapport.ts:183-188).

- **a** : Une page de synthèse par critère, à la suite, puis toutes les annexes regroupées à la fin, chacune titrée par son critère. Contre : Pour un critère donné, la synthèse et son détail sont éloignés dans le fichier.
- **b** : Pour chaque critère, sa synthèse suivie de son annexe. Contre : Les pages à signer sont dispersées dans le document.
- **c** : Une page de synthèse commune listant tous les critères, puis les annexes. Contre : Une seule zone de signatures pour plusieurs critères, alors que le rapport compte une pièce par critère.

Ampleur : petit : ordre d'assemblage des sections.
Décisions touchées : aucune
Dépend de : « Rapport imprimé : contenu de la page 1 (synthèse) »

### 132. Pilotage resserré (Administration)

Le Pilotage compte 8 chiffres-clés et 7 sections (app/admin/pilotage/page.tsx:206-428). Il est partagé avec le tutorat (Suivi). « Questions les plus manquées » lit les rapports émis, alors que Statistiques lit tous les essais (question 78). « En attente d'un acte » recoupe Rapports et « À faire ». « Ancienneté des quiz » est une liste agent × module, lue sur les seuls rapports clos et sans échéance (question 49, docs/DECISIONS.md:1472-1488). « À faire » et l'étape Suivre y renvoient (content/acces-rapide.ts:78, 85, 107). La visite guidée annonce les « questions les plus manquées » et les « rapports en attente » (content/tutoriel.ts:141-146).

- **a** : Garder les chiffres-clés (dont « En attente d'un acte »), les verdicts, l'évolution, la répartition des scores et le classement par critère. Retirer « Questions les plus manquées » et renvoyer à Statistiques. Remplacer la liste « En attente d'un acte » par un lien chiffré vers Rapports filtré. Déplacer « Ancienneté » vers Personnel, toujours lue sur les seuls rapports clos et sans échéance. Contre : Il faut rediriger les liens « Quiz de plus de 24 mois », l'étape Suivre, e2e/parcours.e2e.js:1416-1440 et la visite ; le tutorat est touché aussi ; et la liste déplacée ne doit pas se lire comme une échéance (question 49).
- **b** : Fusionner Pilotage et Statistiques en une page à deux onglets. Contre : Met sur une même page des listes avec AG-NNN et les statistiques, ce qui contredit la question 78 (choix c : aucun identifiant sur les statistiques).
- **c** : Inchangé. Contre : Une page longue qui répète trois autres écrans.

Ampleur : petit à moyen : retirer et déplacer des sections, puis corriger les liens et les tests.
Décisions touchées : 78, 49 (ancienneté sans échéance)
Dépend de : « Périmètre : administration seule, ou aussi tutorat ? »

### 133. Liste des rapports : visas visibles, au-delà de 300 (Administration)

La liste des rapports lit les 300 plus récents (lib/rapports.ts:196-218) ; la barre le dit et renvoie au registre CSV. Elle montre score, verdict et statut (7 colonnes), mais ni qui a visé, ni quand : ces éléments sont dans le registre CSV (lib/registre.ts:119-153) et sur la fiche du rapport. La coupe à 300 se fait en base (lib/rapports.ts:208-218). Le verdict retenu et l'étape fine sont filtrés ensuite par la page (app/admin/rapports/page.tsx:77-82, rapportRetenu). Au-delà de 300 rapports, ces filtres ne voient donc pas les plus anciens. La colonne Statut dit déjà quel visa manque. Le Journal pagine déjà au-delà de 300 lignes (question 90).

- **a** : Une colonne « Visas » (tuteur, pharmacien) dont la date et le profil sont écrits dans la cellule ou lus par un lecteur d'écran, pas seulement affichés au survol. Plus une pagination, avec les filtres verdict et étape passés en base. Contre : 8 colonnes, serrées sur téléphone, et en partie redondantes avec Statut.
- **b** : Paginer, avec les filtres passés en base, sans nouvelle colonne. Contre : Pour savoir qui a visé et quand, il faut encore ouvrir le rapport ou le CSV.
- **c** : Inchangé : le registre CSV suffit. Contre : La vue complète reste hors de l'écran, et les filtres manquent les rapports au-delà de 300.

Ampleur : petit à moyen : une colonne, des filtres en base et une pagination sur le modèle du Journal.
Décisions touchées : 90 (pagination du Journal, reprise)
Dépend de : « Périmètre : administration seule, ou aussi tutorat ? »

### 134. Avant le premier quiz : introduction de 15 s et visite guidée (tous profils) (Vue de l'agent)

L'introduction animée dure 15 s et se joue une fois par session de navigateur ; un clic ne la ferme pas (question 82 ; docs/DECISIONS.md:5251). Elle se joue avant la connexion : son affichage dépend du seul cookie fp_intro, lu dans le layout racine, sans aucun rôle (app/layout.tsx:90 et 337). Une règle « pour le poste seulement » est donc impossible, et la décision vaut pour tous les profils. La visite du poste compte 5 étapes et s'ouvre seule au premier passage (content/tutoriel.ts:52-88). test/tutoriel.test.ts:37 exige plus d'étapes avec conservation que sans. La nouvelle visite ne reparaît que si VERSION_TUTORIEL est incrémentée (content/tutoriel.ts:40-45).

- **a** : L'introduction ne joue qu'une fois par appareil, pour tous les profils (repère local au lieu du cookie de session). La visite du poste passe à 2 cartes : « Touchez une pastille pour lancer un quiz » et, avec conservation seulement, « Rattachez votre progression à votre identifiant ». VERSION_TUTORIEL passe à 2. Contre : Revient sur la décision du 27/09 (« ni une seule fois par poste », docs/DECISIONS.md:5066-5067) et sur la question 82, pour tous les profils.
- **b** : Garder l'introduction ; réduire la visite à 2 étapes (pastilles, résultats). Contre : Sur un poste partagé, chaque nouvelle session de navigateur rejoue 15 s avant la connexion ; sans carte de rattachement, l'appel à se rattacher disparaît et test/tutoriel.test.ts:37 casse.
- **c** : Ne rien changer. Contre : Jusqu'à 15 s et 5 clics avant de voir un module la première fois.

Ampleur : petit : un repère local et une liste d'étapes plus courte.
Décisions touchées : 82, introduction du 27/09/2026 (demande directe), 39 (tutoriel)

### 135. Version du modèle et réimpression des rapports déjà émis (Rapports)

L'empreinte porte sur le résultat scellé et l'identifiant de l'agent (app/actions-rapports.ts:113 ; lib/sceau.ts:51-53), pas sur le rendu. Une nouvelle mise en page n'invalide donc aucun rapport ni aucun visa. Mais le HTML est recalculé à chaque impression et à chaque paquet (app/admin/rapports/[id]/rendu.ts:21 ; imprimer/route.ts:25 ; paquet/route.ts:35). Une réimpression sortira donc au nouveau modèle, différente de la copie classée. La question 41 l'a accepté pour le logo seul, parce que les deux générations ne différaient que par l'illustration (docs/DECISIONS.md:1043-1048). Ici, la présentation du contenu change aussi : l'option a étend cette décision au-delà de son motif et rouvre la réserve de la question 24. Le JSON porte « rapport/2 » (lib/registre.ts:175) ; la codification du modèle reste ouverte (docs/QUESTIONS-OUVERTES.md:53-54).

- **a** : Un seul rendu, le nouveau, pour tous les rapports. Une version de modèle propre au rendu, distincte de la version du JSON, est imprimée dans le pied (« modèle de rapport 2 »). Une réimpression sort à ce modèle, avec le même numéro, la même empreinte et les mêmes visas. Contre : La réimpression ne ressemble plus à la copie classée ; un paquet reproduit contient un HTML différent du paquet classé pour la même empreinte (question 33), ce que la procédure doit expliquer ; et le numéro choisi par le site peut entrer en conflit avec la codification encore ouverte.
- **b** : Sceller le numéro de modèle à l'émission (nouvelle colonne) et garder l'ancien rendu pour les rapports émis avant. Contre : Deux chemins de rendu à maintenir, le motif qui avait fait écarter le choix b de la question 20.
- **c** : Aucune mention de version sur le rapport ; le repère reste l'étiquette vN du dépôt (question 41). Contre : Un auditeur voit deux présentations d'une même pièce sans rien qui les explique (réserve de la question 24).

Ampleur : petit pour a et c ; moyen pour b (schéma de base, double gabarit).
Décisions touchées : 41 (a l'étend au-delà de son motif), 24 (sa réserve revient), 20 (b rejoint le choix écarté), 21 (étiquettes vN), 33
Dépend de : « Rapport imprimé : contenu de la page 1 (synthèse) »

### 136. Statut d'essai lu au moment de la réimpression (Rapports)

Depuis le 02/10/2026, la procédure est scellée à l'émission (docs/DECISIONS.md:6806-6812). La mise en service, elle, est encore lue au rendu (app/admin/rapports/[id]/rendu.ts:50). Un rapport émis en phase d'essai et réimprimé après MISE_EN_SERVICE porte donc « Document qualité · en service depuis le … » (lib/rapport.ts:414-416). C'est contraire à docs/DEPLOIEMENT.md:462-465, qui annonce que ces rapports restent marqués « phase d'essai ». La base est unique et peut être rétiquetée (question 23 ; docs/DEPLOIEMENT.md:357-362) : le cas peut donc se produire. La mention de preuve (lib/mention.ts:75) lit la même valeur. Ce point corrige un écart plutôt qu'il ne réduit le texte.

- **a** : Au rendu, comparer la date d'émission (heure de Paris) au jour de MISE_EN_SERVICE : un rapport émis avant garde « Phase d'essai — ne vaut pas preuve ». Même règle pour la mention de preuve (lib/mention.ts, app/admin/rapports/[id]/page.tsx:102, app/admin/rapports/page.tsx:200). La durée de conservation reste celle du moment. Contre : Repose sur une variable d'environnement modifiable après coup sans trace en base ; e2e/parcours.e2e.js:1370 exige une MISE_EN_SERVICE antérieure ou égale au jour du test.
- **b** : Sceller le statut (essai ou service) à l'émission, dans une colonne, comme la procédure. Contre : Un changement de schéma, et les rapports déjà émis n'ont pas de valeur scellée : il faut une règle de repli pour eux.
- **c** : Ne rien changer : la séparation par l'étiquette d'instance (question 23) suffit. Contre : La base reste unique et rétiquetable : la documentation promet un comportement que le code n'a pas.

Ampleur : petit pour a (une comparaison et un test) ; moyen pour b (colonne et règle de repli).
Décisions touchées : 7 (mention de phase d'essai), 23, 21, 48 (la mention ne contredit pas le rapport), décision du 02/10/2026 (procédure scellée, même logique)

### 137. Étiquettes d'information : des rôles, une seule définition (Design et ergonomie)

.etiquette compte 11 variantes, définies à trois endroits (app/globals.css:452-484, 2342, 2792). « obligatoire » et « pharmacien » ont la même couleur (lignes 470 et 473). « poste » utilise une couleur écrite en dur, partagée avec le bouton de reprise (lignes 472 et 2414). ok et site distinguent l'origine « base » ou « site » (app/admin/niveaux/page.tsx:163 ; app/admin/blocs/page.tsx:88 ; app/admin/filieres/[id]/page.tsx:327). attention marque aussi un signalement ou l'administrateur initial. Le parcours de bout en bout vérifie la couleur exacte des pastilles du corrigé (e2e/parcours.e2e.js:946-951) et cible .etiquette--attention dans des sens sans rapport avec l'état (lignes 1253, 3628, 4912).

- **a** : Une définition regroupée et cinq rôles : neutre, important (obligatoire, éliminatoire), code, rôle, et corrigé (correct/incorrect, décision du 05/10, inchangé). Les variantes d'état passent à la pastille commune, appel par appel. ok et site restent pour l'origine base/site. Les capitales sont retirées. Contre : Une soixantaine d'appels et des sélecteurs de bout en bout sont à reprendre, et il faut garder intacte la couleur vérifiée du corrigé.
- **b** : Regrouper les trois définitions dispersées sans toucher aux variantes. Contre : Onze signaux restent à apprendre, dont deux identiques pour deux sens.
- **c** : Ne rien changer. Contre : Les doublons et les couleurs écrites en dur restent.

Ampleur : moyen : une feuille de style et des appels répartis dans de nombreux écrans.
Décisions touchées : 05/10/2026 (pastilles du corrigé, gardées)
Dépend de : « Un vocabulaire commun de pastilles d'état »

### 138. Verre dépoli et fond animé : les retirer ou leur donner un repli (Design et ergonomie)

La feuille compte environ 19 surfaces floutées (39 déclarations, préfixe -webkit- compris) et quatre formes floutées animées en fond (app/globals.css:192-240). Le texte tient l'AA sur le verre (6,09:1, calculé). La passation signale le coût sur les postes anciens et demande un repli opaque. Ce repli n'existe toujours pas (docs/PASSATION-DESIGN.md:139-142, 496-497). Le repli opaque était le point 5 de la question 90, non retenu le 02/10 (docs/QUESTIONS-OUVERTES.md:942, 959-965). La question 89 garde le verre dépoli clair « tel quel » (docs/QUESTIONS-OUVERTES.md:1038-1041).

- **a** : Surfaces opaques (--surface) et fond uni (--fond) partout. Le fond animé est retiré, les ombres sont gardées. Contre : Revient sur la question 89 et abandonne le langage visuel de la refonte de septembre.
- **b** : Garder le verre, avec un repli opaque sous prefers-reduced-transparency et en mode zone. Contre : Repropose le point 5 de la question 90, non retenu ; la prise en charge par Safari sur iPad est [à vérifier] ; et un repli partiel change les contrastes, à remesurer (docs/PASSATION-DESIGN.md:135-138).
- **c** : Ne rien changer. Contre : Le coût sur les postes anciens n'a jamais été mesuré.

Ampleur : petit : jetons de verre, une règle, et le bloc du fond à retirer du gabarit.
Décisions touchées : 89 (verre « tel quel » : a y revient), 90 (point 5 non retenu : b le repropose)

### 139. Garde-fous automatiques : cibles et taille minimale (Design et ergonomie)

Le balayage du 26/09 ne mesure ni les contrastes ni les cibles au-dessus de 24 px (docs/AUDIT-ERGONOMIE.md:722, 700-702). package.json ne contient ni axe-core ni outil de contraste, seulement playwright. Les contraste restent donc à mesurer à la main, sauf à ajouter une dépendance ou à écrire le calcul.

- **a** : Ajouter au parcours de bout en bout un contrôle bloquant des cibles de 44 px au doigt et du plancher de taille retenu ; le contraste reste mesuré à la main. Contre : Des tests plus longs, et des exceptions à tenir (graduations SVG, impression).
- **b** : Documenter les règles seulement, sans contrôle automatique. Contre : Les régressions reviendront sans être vues.
- **c** : Ne rien faire. Contre : Rien n'empêche les défauts corrigés de revenir.

Ampleur : moyen : deux contrôles dans le parcours de bout en bout.
Décisions touchées : aucune
Dépend de : « Une échelle de 5 tailles et un plancher à 14 px »

## Retiré après contrôle

- Design 9 (en partie) : remplacer le brief de design par une page « Système visuel » — Ce n'est pas une décision, c'est une tâche : ajouter en tête de docs/BRIEF-DESIGN.md une note « périmé » qui renvoie à app/globals.css.
- Design 9 (en partie) : unifier les points de rupture 62rem / 61,9375rem — Simple nettoyage (1 px de chevauchement) : ajouté à la question « Cibles tactiles ».
- Design 9 (en partie) : organiser le test avec 3 à 5 agents — Reste la question 73, inchangée : pas reposé.
- Rapports, question manquante : allègement des écrans de gestion des rapports — Confié au chantier administration : la fiche d'un rapport entre dans la question sur les notices de l'administration, la liste reste dans « Liste des rapports ».
- Constat retiré (admin) : 38 liens « à l'écran » pour le pharmacien — Le menu est un accordéon (décision du 23/09/2026) : les sous-menus sont repliés.
- Constat retiré (admin) : le groupe Formation double l'interrupteur « Vue apprenant » — L'interrupteur ouvre le mode test ; Formation montre le programme avec les droits de gestion.
- Constat retiré (admin) : créer un code est un formulaire « rare » — C'est un geste hebdomadaire (app/layout.tsx:244-245) : le formulaire reste déplié.
- Constat retiré (admin) : « 58 modules » comme chiffre réel — Mesuré sur la base laissée par le parcours de bout en bout, pas sur la base réelle.
- Constat retiré (agent) : la bande du fil, la barre de passation et le récapitulatif portent « ne vaut pas habilitation » — La bande ne porte aucune phrase, le récapitulatif non plus ; la barre de passation porte une variante.
- Constat retiré (agent) : la bande de garde et le non concluant sont exigés avant de commencer — docs/PASSATION-DESIGN.md:237 n'exige que le seuil et les éliminatoires.
- Constat retiré (rapports) : le parcours de bout en bout cherche les phrases longues (e2e 1367-1371) — Ces lignes vérifient d'autres chaînes ; seuls test/rapport.test.ts:63, 77 et 95 sont concernés.
- Constat retiré (design) : 39 backdrop-filter, 346 légendes, 27 sélecteurs de bout en bout, 637 px disponibles — Recomptés : environ 19 surfaces, 327 légendes, environ 8 assertions ; 637 px introuvable (679 px mesurés).

## Non vérifié

- Le site n'a pas été lancé (node_modules absent) : hauteurs, rendu sur téléphone et iPad, et contenu réel de la base non observés.
- Nombre de pages du rapport : mesuré dans le bac à sable sur des données fictives, sans les polices Aptos ni Inter ; rendu sur les postes de l'unité [à vérifier].
- Que la page 1 proposée tienne sur une A4 avec un bandeau « Phase d'essai » ou « Mode test » et un motif d'arbitrage long : il faudrait une maquette rendue [à vérifier].
- Que la finalité 4 du registre RGPD couvre une liste de tous les agents avec leurs AG-NNN, et la contradiction sur les entraînements (docs/RGPD.md:58) [à vérifier par le DPO].
- Qu'un repli (« Détails ») vaille encore annonce, avant la passation, des règles du barème au regard de la procédure interne [à trancher par le pharmacien responsable].
- Contenu exact de components/RattachementRelie.tsx : non lu [à vérifier].
- Ce que montre « Ma progression » à un code d'administration sans rattachement [à vérifier].
- Comportement de la touche « suivant » au schéma sur iPad (audit Z3) et prise en charge de prefers-reduced-transparency par Safari [à vérifier].
- Taille réelle d'un tirage Complet par module et nombre réel de modules en base [à vérifier].
- Acceptation par la GED d'une réimpression différente de la copie classée : affaire de procédure, hors du code [à vérifier].
- Mention « document qualité » : docs/QUESTIONS-OUVERTES.md A.3 dit « sur chaque écran », mais le code ne l'affiche que dans la section rapport [à clarifier].
- Fréquence réelle d'usage de Squelette et Réglages : aucune mesure dans le dépôt.
- Nombres de mots des notices : estimations à partir du JSX, pas des mesures à l'écran.
