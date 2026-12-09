import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SessionFormation } from "@/components/SessionFormation";
import { Chrome } from "@/components/Chrome";
import { MenuProvider, BoutonMenu, BarreRecherche, VoletMenu } from "@/components/Menu";
import { Navigation, type GroupeRail } from "@/components/Navigation";
import { AccesRapide, type ReprisePossible } from "@/components/AccesRapide";
import { FilHabilitation } from "@/components/FilHabilitation";
import { ModeZone } from "@/components/ModeZone";
import { PageAnimee } from "@/components/PageAnimee";
import { VoletConnexion } from "@/components/VoletConnexion";
import { IndicateurNavigation } from "@/components/IndicateurNavigation";
import { InterrupteurVue } from "@/components/InterrupteurVue";
import { Introduction } from "@/components/Introduction";
import { VeilleInactivite } from "@/components/VeilleInactivite";
import { TutorielProvider } from "@/components/Tutoriel";
import { etapesTutoriel } from "@/content/tutoriel";
import { fileNonVide, itemsAFaire, AUCUN_COMPTE } from "@/content/acces-rapide";
import { etapes as etapesHabilitation } from "@/content/habilitation";
import { questionsRenseignees } from "@/content/en-cours";
import { getModule, modulesAvecQuestions } from "@/content/store";
import { lireModuleDepose } from "@/content/modules-db";
import { comptesAttente } from "@/lib/attente";
import { agentDuCodeDeLaSession, etatSession } from "@/lib/auth";
import { baseConfiguree } from "@/lib/db";
import { dernierEnCours, emissionsDeLAgent, evaluationsDeLAgent, rattachement } from "@/lib/progression";
import { conservationActive, miseEnService } from "@/lib/config";
import { procedureEnVigueur } from "@/lib/complements-db";
import { ACompleter } from "@/components/ACompleter";
import { STATUT_DISPOSITIF, dateMiseEnServiceLisible } from "@/lib/statut";
import { actionDeconnexion } from "@/app/actions";
import { actionTerminerEssai } from "@/app/actions-essai";
import { actionBasculerFormation } from "@/app/actions-formation";
import { etatBascule } from "@/lib/formation";
import { LIBELLE_ESSAI } from "@/lib/essai";
import { accesLibre, profilImpose, vueDeLAgent } from "@/lib/profil-impose";
import { programmeDuPoste } from "@/lib/programme-poste";
import "./globals.css";

export const metadata: Metadata = {
  title: "Formation et habilitation — Pharmacotechnie",
  description:
    "Parcours de formation initiale et de maintien d'habilitation de l'équipe de production de pharmacotechnie, CHD Vendée.",
  // Icône d'onglet et de favori : l'emblème du logo « Pharmacotechnie — unité
  // de production des chimiothérapies » fourni le 18/09/2026, détouré carré
  // (180 × 180). Le texte du logo n'y figure pas : illisible à la taille d'un
  // onglet. Le logo porté par les rapports (`lib/logos.ts`) reste distinct.
  // Servi sans session : le filtre d'entrée laisse passer les fichiers `.png`
  // (`middleware.ts`), l'icône s'affiche donc aussi sur `/connexion`.
  icons: { icon: "/pharmaco-icone.png" },
  robots: { index: false, follow: false },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const etat = baseConfiguree() ? await etatSession() : { session: null, fermee: false };
  const session = etat.session;
  if (etat.fermee) {
    // Session liée à son code (question 16, choix b) : le filtre d'entrée n'a
    // vérifié que la signature, le code a été retiré depuis. Retour à la
    // connexion sur les pages gardées, que le filtre marque de la page demandée ;
    // les pages publiques (connexion, données personnelles) restent servies.
    const chemin = (await headers()).get("x-fp-chemin");
    if (chemin) {
      redirect(`/connexion?erreur=session-fermee${chemin === "/" ? "" : `&suite=${encodeURIComponent(chemin)}`}`);
    }
  }
  const gestionnaire = session && session.role !== "poste";
  const conservation = conservationActive();
  // Progression rattachée (question 11, choix c) : la mémoire de session du
  // navigateur part des évaluations conservées sous l'identifiant.
  const ratt = conservation ? await rattachement() : null;
  const [evaluations, emissions] = ratt
    ? await Promise.all([
        evaluationsDeLAgent(ratt.agentId).catch(() => []),
        emissionsDeLAgent(ratt.agentId).catch(() => []),
      ])
    : [[], []];
  // Renseignée dans Réglages › À compléter, sinon posée dans Render (02/10/2026).
  const procedure = await procedureEnVigueur();
  const enService = miseEnService();
  // Introduction animée (27/09/2026) : une fois par session de navigation,
  // tant que le cookie de session posé par le composant manque.
  const introVue = (await cookies()).get("fp_intro")?.value === "1";

  // Visite guidée du premier passage (19/09/2026). `session.role` est de type
  // `Role` ; l'indexation échoue à la compilation si les trois profils de
  // `content/tutoriel.ts` cessent de recouvrir ceux de `lib/db.ts`.
  const profilVisite = session?.role ?? null;
  const etapesVisite = profilVisite ? etapesTutoriel(profilVisite, conservation) : [];

  // Interrupteur de la vue apprenant (question 94, choix a), réservé à l'administration : éteint dans sa
  // vue, allumé dans le test qu'il a ouvert. Le tutorat teste par la page « Tester en apprenant ».
  const vueApprenant: boolean | null =
    session?.essai?.role === "admin" ? true : session?.role === "admin" && !session.essai ? false : null;
  // Bascule d'un tuteur en formation (06/10/2026, question 104, choix b) : son code de tutorat est relié à un
  // identifiant ; le même interrupteur, libellé « En formation », le fait passer d'une session à l'autre.
  const agentDuCode =
    session && session.role !== "admin" && !session.essai && baseConfiguree() ? await agentDuCodeDeLaSession().catch(() => null) : null;
  const bascule = etatBascule(session, agentDuCode !== null);
  const interrupteur = (lieu: "volet" | "acces-rapide") =>
    vueApprenant !== null ? (
      <InterrupteurVue apprenant={vueApprenant} lieu={lieu} />
    ) : bascule ? (
      <InterrupteurVue apprenant={bascule === "formation"} lieu={lieu} variante="formation" />
    ) : undefined;

  // Volet d'avant-connexion : le filtre d'entrée garde tout le site, donc
  // chaque raccourci ramènerait ici. Sans base, le site reste ouvert et les
  // raccourcis fonctionnent : le volet habituel est alors le bon.
  const avantConnexion = baseConfiguree() && !session;

  // Volet de navigation (question 37, choix c) : les liens sont composés ici,
  // seul endroit qui connaisse la session, la conservation et la base.
  const progressionVisible = conservation && baseConfiguree();
  // Profil imposé (05/10/2026, `lib/profil-impose.ts`) : un code de poste ne compose pas son programme.
  const impose = profilImpose(session, baseConfiguree());
  // Menu du poste (question 129, choix a, 08/12/2026) : ce qui sert au quiz. L'accueil (ses modules en pastilles,
  // question 109), « Mes résultats » (/, qui réunit « Ma progression » et « Mes évaluations », question 127),
  // les Repères en une entrée, et « Vos données », à un geste de chaque écran (décision RGPD du 22/09/2026). Pas de
  // barre de recherche ; Mode zone et Quitter restent. Le mode test a le même menu (question 142, choix a) : sa
  // sortie, « Terminer le test », est dans le bandeau de chaque page, et l'interrupteur de l'administration en
  // tête du volet. Le tutorat et l'administration gardent le leur.
  const vue = vueDeLAgent(session, baseConfiguree());
  const groupesPoste: GroupeRail[] = [
    { id: "accueil", titre: "Accueil", tete: true, liens: [{ href: "/accueil", libelle: "Mon habilitation" }] },
    {
      id: "formation",
      titre: "Mes résultats",
      tete: true,
      liens: [{ href: "/", libelle: conservation ? "Rapport et progression" : "Rapport de session", indice: ratt?.identifiant }],
    },
    { id: "reperes", titre: "Repères", tete: true, liens: [{ href: "/reperes", libelle: "Dispositif, barème, questions" }] },
    { id: "rgpd", titre: "RGPD", onglet: true, liens: [{ href: "/donnees-personnelles", libelle: "Vos données et vos droits" }] },
  ];
  const groupes: GroupeRail[] = vue ? groupesPoste : [
    // Accueil en tête du menu (question 91, choix a) : le chemin de l'agent, le circuit de la gestion.
    {
      id: "accueil",
      titre: "Accueil",
      tete: true,
      liens: [{ href: "/accueil", libelle: gestionnaire ? "Le circuit" : "Mon habilitation" }],
    },
    {
      id: "formation",
      titre: "Formation",
      liens: [
        { href: "/#modules", libelle: "Mes modules" },
        // Hors de la vue de l'agent, la session compose son programme.
        { href: "/#composer", libelle: "Composer le programme" },
        ...(progressionVisible
          ? [{ href: "/#progression", libelle: "Ma progression", indice: ratt?.identifiant }]
          : []),
        { href: "/#rapport", libelle: conservation ? "Mes évaluations" : "Rapport de session" },
      ],
    },
    {
      id: "reperes",
      titre: "Repères",
      liens: [
        { href: "/reperes#dispositif", libelle: "Le dispositif" },
        { href: "/reperes#evaluation", libelle: "L'évaluation et son barème" },
        { href: "/reperes#programme", libelle: "Programme complet" },
        { href: "/reperes#niveaux", libelle: "Conditions des niveaux" },
        // Schémas du rattachement des questions (question 87, choix a), rangés dans les Repères
        // le 02/10/2026 : la page reste réservée au tutorat et à l'administration, l'entrée aussi.
        // Espace insécable : le « ? » ne passe pas seul à la ligne.
        ...(gestionnaire
          ? [{ href: "/admin/rattachement-questions", libelle: "Comment sont rattachées les questions\u00a0?" }]
          : []),
        { href: "/reperes#questions", libelle: "Questions fréquentes" },
      ],
    },
    // Onglet RGPD (22/09/2026, « circonscrire tout le RGPD dans un onglet
    // spécifique ») : toute l'information sur les données tient dans cette
    // page, et plus aucun écran n'en porte de ligne. Le volet et l'accès
    // rapide sont présents sur chaque page : l'information reste à un geste
    // (lignes directrices WP260 sur la transparence, § 11).
    {
      id: "rgpd",
      titre: "RGPD",
      onglet: true,
      liens: [{ href: "/donnees-personnelles", libelle: "Vos données et vos droits" }],
    },
  ];

  // ─────────────────────────────────────────── file d'attente (paquet A)
  // Les compteurs viennent des fonctions qui alimentent déjà les écrans
  // correspondants : c'est la seule façon qu'ils ne divergent pas.
  const comptes =
    gestionnaire && baseConfiguree() && session
      ? await comptesAttente(session.role, conservation).catch(() => AUCUN_COMPTE)
      : AUCUN_COMPTE;
  const signalementsOuverts = comptes.signalements;
  const itemsFile = session ? itemsAFaire(session.role, comptes, conservation) : [];
  // Les rapports portent deux actes distincts — arbitrer, viser — et un seul
  // écran : le volet en donne la somme, l'accès rapide les sépare.
  const actesRapports = comptes.rapportsAViser + comptes.verdictsAArbitrer;

  // ─────────────────────────────────────────── « Reprendre » (paquet A)
  // Sans rattachement, une évaluation interrompue vit dans la page et meurt à
  // la navigation : il n'y a rien à reprendre, et rien à annoncer.
  // Question 101 (choix b) : pour un code de poste, rien ne se reprend hors de son programme — ni l'évaluation
  // laissée en plan, ni la lecture repérée sur l'appareil, peut-être par un autre agent. Pour tout apprenant,
  // rien ne se reprend sur un module sans question (05/10/2026).
  // Un échec de lecture n'ôte que ce filtre : les pages et le serveur refusent d'eux-mêmes.
  const ouvertsPoste =
    impose && session
      ? await programmeDuPoste(session, impose).then((p) => [...p.ouverts], () => null)
      : !accesLibre(session) && !avantConnexion
        ? await modulesAvecQuestions().then((s) => [...s], () => null)
        : null;
  const reprises: ReprisePossible[] = [];
  if (ratt) {
    const enCours = await dernierEnCours(ratt.agentId).catch(() => null);
    if (enCours && (!ouvertsPoste || ouvertsPoste.includes(enCours.moduleId))) {
      const titre =
        getModule(enCours.moduleId)?.titre ??
        (await lireModuleDepose(enCours.moduleId).catch(() => null))?.titre ??
        enCours.moduleId;
      const total = enCours.etat.questionIds.length;
      const faites = questionsRenseignees(enCours.etat);
      reprises.push({
        nature: "evaluation",
        libelle: titre,
        detail: `${faites} sur ${total} questions`,
        href: `/module/${enCours.moduleId}/evaluation`,
      });
    }
  }
  // Sous-parties par usage (19/09/2026, choix b) : ce qu'on consulte, ce
  // qu'on fabrique — questions, puis modules —, ce qu'on règle. L'ordre suit la fréquence d'ouverture,
  // pas l'ordre d'écriture des écrans.
  const administration: GroupeRail | null = gestionnaire
    ? {
        id: "administration",
        titre: "Administration",
        sous: [
          {
            titre: "Suivi",
            // Pictogramme de l'intitulé, dans le volet et dans « Aller à » (question 77, choix a).
            picto: "suivi",
            liens: [
              { href: "/admin/pilotage", libelle: "Pilotage" },
              // Statistiques de réussite (question 78, choix a) : sans conservation, aucun essai à analyser.
              ...(conservation ? [{ href: "/admin/statistiques", libelle: "Statistiques" }] : []),
              ...(conservation
                ? [{ href: "/admin/rapports", libelle: "Rapports", compte: actesRapports }]
                : []),
              {
                href: "/admin/signalements",
                libelle: "Signalements",
                compte: signalementsOuverts,
              },
              // Le journal se lit comme le pilotage ; il ne règle rien (question 91, choix a).
              ...(session?.role === "admin" ? [{ href: "/admin/journal", libelle: "Journal" }] : []),
            ],
          },
          // Équipe (question 91, choix a) : créer le code d'un nouvel arrivant revient chaque semaine ;
          // il était sous Réglages, sous le nom « Accès ».
          {
            titre: "Équipe",
            picto: "equipe",
            liens: [
              { href: "/admin", libelle: "Codes d'accès" },
              ...(conservation ? [{ href: "/admin/personnel", libelle: "Personnel" }] : []),
            ],
          },
          // « Contenu » portait huit liens, le plus long bloc du volet ouvert :
          // coupé en deux sous-menus de quatre (audit du 22/09/2026).
          {
            titre: "Questions",
            picto: "questions",
            liens: [
              { href: "/admin/questions", libelle: "Banque de questions" },
              // La banque filtrée (question 89, lot 2) : le compteur va à ce qu'il compte, les questions
              // et fiches à vérifier. « Signalées » n'en porte pas : Suivi › Signalements compte déjà les
              // signalements ouverts, et deux chiffres pour la même file se contrediraient.
              {
                href: "/admin/questions?statut=a_verifier",
                libelle: "À vérifier",
                compte: comptes.contenusAVerifier,
              },
              { href: "/admin/questions?signalees=1", libelle: "Signalées" },
              { href: "/admin/questions/import", libelle: "Déposer des questions" },
              { href: "/admin/questions/nouvelle", libelle: "Écrire une question" },
              { href: "/admin/questions/situations", libelle: "Mises en situation" },
            ],
          },
          {
            titre: "Modules",
            picto: "modules",
            liens: [
              { href: "/admin/modules", libelle: "Modules" },
              { href: "/admin/documents", libelle: "Documents" },
              // Mode test (24/09/2026), sur sa page depuis la question 91 : il essaie le programme, pas une question.
              { href: "/admin/essai", libelle: "Tester en apprenant" },
            ],
          },
          // Squelette de la formation (question 81, choix a, 26/09/2026) : tout ce
          // qui compose la formation, en un sous-menu. Droits inchangés : le
          // tutorat garde l'ordre et les programmes, et lit les filières. Les
          // schémas du rattachement des questions sont passés aux Repères le 02/10/2026.
          {
            titre: "Squelette",
            picto: "squelette",
            liens: [
              { href: "/admin/filieres", libelle: "Filières" },
              ...(session?.role === "admin"
                ? [
                    { href: "/admin/niveaux", libelle: "Niveaux" },
                    { href: "/admin/blocs", libelle: "Blocs et critères" },
                    { href: "/admin/niveaux-questions", libelle: "Niveaux des questions" },
                    { href: "/admin/rattachement", libelle: "Rattachement des modules" },
                  ]
                : []),
              { href: "/admin/ordonnancement", libelle: "Ordre" },
              { href: "/admin/programmes", libelle: "Programmes à la carte" },
            ],
          },
          // Réglages garde le barème et la signature, réservés à l'administration : vide pour le tutorat, il
          // quitte son menu (question 91, choix a).
          ...(session?.role === "admin"
            ? [
                {
                  titre: "Réglages",
                  picto: "reglages" as const,
                  liens: [
                    { href: "/admin/bareme", libelle: "Barème" },
                    { href: "/admin/signature", libelle: "Signature" },
                    // Les encadrés jaunes du site, renseignés depuis le site (02/10/2026).
                    { href: "/admin/complements", libelle: "À compléter" },
                  ],
                },
              ]
            : []),
        ],
      }
    : null;

  return (
    <html lang="fr">
      {/* Aucune ressource tierce : Inter, en repli d'Aptos, est servie par le
          site lui-même (`@font-face` en tête de globals.css, décision du
          23/09/2026). */}
      <body>
        {/* Toujours rendue, jamais retirée par un rendu serveur ultérieur : le
            composant fige son état au premier rendu. Premier élément du corps :
            son bouton « Passer » est le premier arrêt au clavier. */}
        <Introduction afficher={!introVue} />
        {/* Décor : quatre formes floutées en dérive très lente, derrière tout. */}
        <div className="fond-organique" aria-hidden="true">
          <span className="forme-1" />
          <span className="forme-2" />
          <span className="forme-3" />
          <span className="forme-4" />
        </div>
        {/* `useSearchParams` exige sa frontière d'attente. */}
        <Suspense fallback={null}>
          <IndicateurNavigation />
        </Suspense>
        {/* Quatre heures sans activité ferment la session (23/09/2026). */}
        {session && <VeilleInactivite />}

        <SessionFormation
          initialResultats={evaluations}
          initialEmissions={emissions.map((e) => ({
            id: e.id,
            numero: e.numero,
            empreinte: e.empreinte,
            emisLe: new Date(e.emis_le).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" }),
            identifiant: e.identifiant,
            moduleId: e.module_id,
            horodatageIso: e.horodatage_iso,
          }))}
        >
          <TutorielProvider profil={profilVisite} etapes={etapesVisite}>
          <MenuProvider>
            <Chrome
              annonce={
                session?.essai ? (
                  // Mode test (23/09/2026, choix a) : sur chaque page tant que
                  // le test dure, avec sa sortie.
                  <div className="bandeau-essai">
                    <div className="bandeau-essai-interne">
                      <p>
                        <strong>Mode test</strong>
                        <span className="bandeau-essai-detail"> — vue apprenant sous « {LIBELLE_ESSAI} »</span>
                        &nbsp;: rien n&apos;est enregistré.
                      </p>
                      <form action={actionTerminerEssai}>
                        <button type="submit" className="bouton bouton--compact">
                          Terminer le test
                        </button>
                      </form>
                    </div>
                  </div>
                ) : session?.formation ? (
                  // Tuteur en formation (question 104, choix b) : sur chaque page, avec le retour au tutorat.
                  <div className="bandeau-essai bandeau-formation">
                    <div className="bandeau-essai-interne">
                      <p>
                        <strong>En formation</strong>
                        <span className="bandeau-essai-detail">
                          {" "}— vous êtes {agentDuCode ? <code>{agentDuCode.identifiant}</code> : "l'agent relié à votre code"}
                        </span>
                        &nbsp;: lectures, entraînements et évaluations se conservent sous cet identifiant.
                      </p>
                      <form action={actionBasculerFormation}>
                        <button type="submit" className="bouton bouton--compact">
                          Revenir au tutorat
                        </button>
                      </form>
                    </div>
                  </div>
                ) : null
              }
            >
              <BoutonMenu pastille={fileNonVide(itemsFile)} />

              {/* Les logos ramènent à l'accueil (02/10/2026, demande directe), comme le titre. Sur
                  téléphone, le titre quitte l'en-tête : ce lien y reste le seul retour à l'accueil,
                  d'où un vrai lien, au clavier, nommé par les deux logos puis sa destination. */}
              <Link href="/accueil" className="logos">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/hdv.png"
                  alt="Hôpitaux de Vendée"
                  className="hdv"
                  width={396}
                  height={120}
                />
                <span className="separateur-logo" aria-hidden="true" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/pharmaco-web.png"
                  alt="Pharmacotechnie — unité de production des chimiothérapies"
                  className="pharmaco"
                  width={192}
                  height={192}
                />
                <span className="lecture-seule"> — accueil</span>
              </Link>

              <div className="bandeau">
                <Link href="/accueil" className="bandeau-titre">
                  Formation &amp; habilitation
                </Link>
                <div className="bandeau-sous">
                  Unité de production — CHD Vendée
                </div>
              </div>

              {/* La recherche de l'accès rapide, mise en vue (question 93, choix b) : après la
                  connexion seulement — avant, le panneau ne mène à aucun écran. */}
              {/* Pas de barre de recherche pour le poste (question 129, choix a). */}
              {avantConnexion || vue ? null : <BarreRecherche />}

              {/* Second logo d'unité, à l'opposé du premier (19/09/2026) : le
                  mandala et le logo HdV tiennent la gauche, le monogramme P
                  ferme le bandeau à droite. `alt` vide — le premier logo porte
                  déjà le nom de l'unité, le répéter ferait entendre deux fois
                  la même chose à un lecteur d'écran. Il ramène aussi à
                  l'accueil, au clic seulement : hors tabulation et tu au
                  lecteur d'écran, le premier logo et le titre y menant déjà. */}
              <Link href="/accueil" className="logo-fin" tabIndex={-1} aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/pharmaco-p.png"
                  alt=""
                  className="pharmaco-p"
                  width={192}
                  height={192}
                />
              </Link>

              <div className="entete-actions">
                <ModeZone />
                {session ? (
                  <form action={actionDeconnexion}>
                    {/* Sous 62 rem, le bouton ne dit plus que « Quitter » : le
                        profil reste dans son nom accessible. */}
                    <button
                      type="submit"
                      className="bouton bouton--compact bouton-quitter"
                      aria-label={`${session.libelle} — quitter`}
                    >
                      {/* Une seule boîte dans le bouton, dont les enfants
                          sont espacés par `gap` : sans elle, l'espace
                          s'ajoutait au blanc du texte. */}
                      <span>
                        <span className="bouton-quitter-profil">{session.libelle} — </span>
                        <span className="bouton-quitter-verbe">quitter</span>
                      </span>
                    </button>
                  </form>
                ) : (
                  <Link href="/connexion" className="bouton bouton--compact">
                    Connexion
                  </Link>
                )}
              </div>
            </Chrome>

            <AccesRapide
              groupes={avantConnexion ? [] : groupes}
              administration={avantConnexion ? null : administration}
              items={itemsFile}
              reprises={reprises}
              modulesOuverts={ouvertsPoste}
              avant={avantConnexion ? <VoletConnexion /> : undefined}
              interrupteur={interrupteur("acces-rapide")}
            />

            <div className="cadre">
              <VoletMenu>
                {avantConnexion ? (
                  <VoletConnexion />
                ) : (
                  <>
                    {interrupteur("volet") ?? null}
                    <Navigation groupes={groupes} administration={administration} />
                  </>
                )}
              </VoletMenu>

              <PageAnimee>
                {avantConnexion ? null : (
                  <FilHabilitation
                    etapes={etapesHabilitation.map((e) => ({
                      numero: e.numero,
                      titre: e.titre,
                      lieu: e.lieu,
                    }))}
                  />
                )}
                {children}
              </PageAnimee>
            </div>
          </MenuProvider>
          </TutorielProvider>

          <footer className="pied">
            <div className="pied-interne">
              {/* La ligne sur les données a quitté le pied le 22/09/2026 : tout
                  le RGPD tient dans son onglet, en fin de volet. */}
              {/* La mention « phase d'essai » a quitté les écrans le 19/09/2026 :
                  elle ne disait rien d'utile à un apprenant et occupait le pied de
                  chaque page. Tant que la mise en service n'est pas prononcée, le
                  pied n'annonce donc aucun statut — il n'en affirme pas non plus
                  un faux. L'état réel reste lisible côté administration et sur le
                  rapport lui-même. */}
              <p>
                {enService ? (
                  <>
                    Statut du dispositif&nbsp;: {STATUT_DISPOSITIF.long}, décision du{" "}
                    {STATUT_DISPOSITIF.decideLe}, en service depuis le {dateMiseEnServiceLisible(enService)}.{" "}
                  </>
                ) : null}
                Un rapport ne vaut pas habilitation&nbsp;: les étapes suivantes se déroulent hors du
                site. Procédure de référence&nbsp;:{" "}
                {procedure ? <code>{procedure}</code> : <ACompleter cle="procedure" admin={session?.role === "admin"} />}
              </p>
            </div>
          </footer>

          <div className="bandeau-bleu">
            <div className="pied-interne">
              <strong>CHD Vendée —</strong> La Roche-sur-Yon 85925 • Luçon 85400
              • Montaigu 85600 — Pharmacie à usage intérieur, unité de
              pharmacotechnie
            </div>
          </div>
        </SessionFormation>
      </body>
    </html>
  );
}
