import Link from "next/link";
import { composerProgramme, comptesQuestionsBase, getModule, getParcours, getTousModulesAvecDeposes } from "@/content/store";
import { miseEnService, modeConservation } from "@/lib/config";
import { procedureEnVigueur } from "@/lib/complements-db";
import { baseConfiguree, depotsGeneraux } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { dernierEnCours, exigerRattachement, rattachement } from "@/lib/progression";
import { questionsRenseignees } from "@/content/en-cours";
import { lireModuleDepose } from "@/content/modules-db";
import { Reprendre, type EtapeReprise } from "@/components/Reprendre";
import { Progression } from "@/components/Progression";
import { criteres } from "@/content/habilitation";
import { listeBlocs } from "@/content/blocs-db";
import { getReferentiel } from "@/content/referentiel-db";
import { badgeEffectif } from "@/content/badges";
import type { Module, TypeParcours } from "@/content/types";
import {
  TableauDeBord,
  type DocumentResume,
  type ModuleResume,
  type ParcoursAffiche,
  type ProgrammeALaCarte,
} from "@/components/TableauDeBord";
import { listerProgrammes, programmeDuCode } from "@/content/programmes-db";
import { MENTION_DEGRADE, lireIdProgramme, modulesDuProgramme, type Programme } from "@/content/programmes";
import { auNiveau as proposeAuNiveau, chronologie, cleProfil, lireProfilDemande, ordreApplicable, requeteProfil } from "@/content/ordres";
import { ordresDeLAgent, ordresDuParcours } from "@/content/ordres-db";
import { accesLibre, documentDuProfil, filtreDocuments, profilImpose, programmeVise, vueDeLAgent } from "@/lib/profil-impose";
import { programmeDuPoste } from "@/lib/programme-poste";

function resumer(m: Module, enBase: Record<string, number>): ModuleResume {
  return {
    id: m.id,
    titre: m.titre,
    objectif: m.objectif,
    bloc: typeof m.bloc === "number" ? String(m.bloc) : m.bloc,
    critereId: m.critereId,
    affectation: m.affectation,
    postes: m.postes,
    niveaux: m.niveaux,
    dureeMinutes:
      typeof m.dureeMinutes === "number" ? `${m.dureeMinutes}` : m.dureeMinutes,
    redige: m.redige,
    nbQuestions:
      m.questions.length +
      m.misesEnSituation.reduce((s, x) => s + x.questions.length, 0) +
      (enBase[m.id] ?? 0),
    nbSituations: m.misesEnSituation.length,
    periodiciteMois:
      typeof m.periodiciteMois === "number"
        ? `${m.periodiciteMois}`
        : m.periodiciteMois,
    origine: m.origine ?? "code",
    badge: badgeEffectif(m.badge, m.titre, m.objectif),
  };
}

export default async function Accueil({
  searchParams,
}: {
  searchParams: Promise<{
    parcours?: string;
    programme?: string;
    progression?: string;
    premiere?: string;
    minutes?: string;
    filiere?: string;
    niveau?: string;
  }>;
}) {
  // Pas d'agent non rattaché (question 121) : l'apprenant passe d'abord par l'écran de rattachement.
  await exigerRattachement();
  const params = await searchParams;
  const parcoursId: TypeParcours =
    params.parcours === "maintien" ? "maintien" : "integration";
  const parcours = getParcours(parcoursId)!;
  const conservation = modeConservation();
  const { filieres, niveaux } = await getReferentiel();
  const [enBase, programme, session, ratt, programmesValides, blocsServis] = await Promise.all([
    comptesQuestionsBase(),
    composerProgramme(parcoursId),
    getSession(),
    conservation === "pseudonyme" ? rattachement() : Promise.resolve(null),
    baseConfiguree() ? listerProgrammes("valide").catch((): Programme[] => []) : Promise.resolve<Programme[]>([]),
    // Blocs servis (question 81) : fiche corrigée et blocs ajoutés, pour grouper et filtrer.
    listeBlocs(),
  ]);

  // Profil imposé (05/10/2026, demande directe) : un code de poste ne compose pas son programme ; filière,
  // niveau et programme à la carte sont ceux de son code, et l'adresse ne les change pas (`lib/profil-impose.ts`).
  const impose = profilImpose(session, baseConfiguree());
  // Vue de l'agent (question 142, choix a) : la présentation de l'agent — « Mes résultats » —, mode test compris ;
  // les contrôles restent ceux d'`impose`.
  const vue = vueDeLAgent(session, baseConfiguree());
  // Programme du code, parcours de l'agent compris (questions 101 et 103) : lu une fois, pour l'évaluation
  // laissée en plan et pour le parcours affiché.
  const duPoste = impose && session ? await programmeDuPoste(session, impose).catch(() => null) : null;
  // Un apprenant — code de poste, mode test, site sans base — n'ouvre qu'un module qui a des questions
  // (05/10/2026, demande directe) : les autres se voient, grisés, sans lien, et ne lui sont jamais proposés.
  const questionsRequises = !accesLibre(session);
  // Programme à la carte (question 50) : demandé dans l'adresse, ou porté par
  // le code de poste de la session quand aucun parcours n'est demandé. Seul un
  // programme validé s'ouvre ; sinon le poste suit la fiche, et l'écran le dit.
  const idDemande = impose ? null : lireIdProgramme(params.programme);
  const idDuCode =
    (impose || (!idDemande && !params.parcours)) && session?.acces && baseConfiguree()
      ? await programmeDuCode(session.acces).catch(() => null)
      : null;
  const idVise = programmeVise(Boolean(impose), idDemande, idDuCode, Boolean(params.parcours));
  const programmeOuvert = idVise ? (programmesValides.find((x) => x.id === idVise) ?? null) : null;
  const programmeIndisponible = Boolean(idVise && !programmeOuvert);
  let aLaCarte: ProgrammeALaCarte | null = null;
  if (programmeOuvert) {
    const catalogue = await getTousModulesAvecDeposes({ publiesSeulement: true });
    const { presents, absents } = modulesDuProgramme(programmeOuvert, catalogue);
    aLaCarte = {
      id: programmeOuvert.id,
      nom: programmeOuvert.nom,
      destinataire: programmeOuvert.destinataire,
      motif: programmeOuvert.motif,
      validePar: programmeOuvert.validePar,
      valideLe: programmeOuvert.valideLe
        ? new Date(programmeOuvert.valideLe).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })
        : null,
      modules: presents.map((m) => resumer(m, enBase)),
      absents: absents.length,
    };
  }
  // Parcours fixé à l'agent par le tutorat (question 103, choix a) : ses seuls modules, dans son ordre, les
  // fermés grisés ; il passe avant le programme à la carte et les ordres de profil. L'agent est celui du
  // code relié (question 99), sinon celui du rattachement (`lib/programme-poste.ts`).
  const parcoursPoste = duPoste?.parcours ?? null;
  const parcoursAgent: ParcoursAffiche | null = parcoursPoste
    ? {
        modules: parcoursPoste.modules.map((m) => resumer(m, enBase)),
        fermes: [...parcoursPoste.fermes],
        absents: parcoursPoste.absents,
        fixeLe: new Date(parcoursPoste.modifieLe).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }),
      }
    : null;
  const fermesParcours = new Set(parcoursAgent?.fermes ?? []);
  // Un code de poste porte sa filière et son niveau : le programme s'ouvre dessus.
  // Au retour d'une page de module entrée par un profil (question 55), c'est ce
  // profil qui se rouvre.
  const demande = impose ? null : lireProfilDemande(params);
  const profilDemande =
    demande && filieres.some((f) => f.id !== "socle" && f.id === demande.filiere) && niveaux.some((n) => n.code === demande.niveau)
      ? demande
      : null;
  const filiereInitiale =
    profilDemande?.filiere ?? (filieres.some((f) => f.id !== "socle" && f.id === session?.filiere) ? session!.filiere! : "");
  const niveauInitial = profilDemande?.niveau ?? (niveaux.some((n) => n.code === session?.niveau) ? session!.niveau! : "");
  // Ordres des profils de ce parcours (question 55, choix a) : un profil qui a
  // le sien voit ses modules numérotés dans cet ordre.
  // L'apprenant rattaché suit son ordre propre sur un profil, s'il en a un
  // (question 56, choix a) : il passe avant celui du profil.
  const [ordresProfil, ordresApprenant]: Record<string, string[]>[] =
    baseConfiguree() && !programmeOuvert
      ? await Promise.all([
          ordresDuParcours(parcoursId).catch(() => ({})),
          ratt ? ordresDeLAgent(ratt.agentId, parcoursId).catch(() => ({})) : Promise.resolve({}),
        ])
      : [{}, {}];

  const troncCommun = programme.troncCommun.map((m) => resumer(m, enBase));
  const parPoste: Record<string, ModuleResume[]> = {};
  for (const f of filieres) {
    if (f.id === "socle") continue;
    parPoste[f.id] = (programme.parFiliere[f.id] ?? []).map((m) => resumer(m, enBase));
  }
  // Documents généraux, proposés par profil (filières, niveaux) — question 10 ;
  // réservés aux sessions ouvertes par un code — question 13, choix b.
  const generaux = baseConfiguree() ? await depotsGeneraux().catch(() => []) : [];
  // Un poste ne reçoit que les documents de son profil, même hors de l'écran. Le mode test, dans la vue de l'agent,
  // les montre tous (question 156, choix b) ; la gestion les reçoit tous et l'écran filtre sur le profil choisi.
  const filtreDocs = filtreDocuments(session, baseConfiguree());
  const documents: DocumentResume[] = session
    ? generaux.filter((d) => filtreDocs !== "profil" || documentDuProfil(d, filiereInitiale, niveauInitial)).map((d) => ({
        id: d.id,
        titre: d.titre,
        nature: d.nature,
        url: d.url,
        filieres: d.filieres,
        niveaux: d.niveaux,
      }))
    : [];
  const documentsReserves = session ? 0 : generaux.length;

  const rediges = [...troncCommun, ...Object.values(parPoste).flat()].filter(
    (m) => m.redige || m.nbQuestions > 0,
  );

  // « Reprendre ma formation » (22/09/2026) : le programme de référence est
  // celui qui s'affiche à l'arrivée — le programme à la carte, ou le socle et
  // la filière du code de poste, au niveau du code — dans l'ordre de la fiche,
  // ou dans celui du profil s'il en a un (question 55).
  // Un module sans niveau coché est proposé à tous les niveaux (question 86, choix a).
  // L'accueil refait ce calcul sans paramètre d'adresse, dans `lib/arrivee.ts` — pour l'agent, la grille de ses
  // modules (question 109), qui ne sont plus ici (question 127) : une règle changée ici se change aussi là-bas.
  const auNiveau = (liste: ModuleResume[]) =>
    niveauInitial ? liste.filter((m) => proposeAuNiveau(m, niveauInitial)) : liste;
  const etape = (m: ModuleResume): EtapeReprise => ({
    id: m.id,
    titre: m.titre,
    evaluable: m.nbQuestions > 0,
    redige: m.redige,
    badge: m.badge,
  });
  const profilArrivee = [...auNiveau(troncCommun), ...auNiveau(filiereInitiale ? (parPoste[filiereInitiale] ?? []) : [])];
  const cleArrivee = filiereInitiale && niveauInitial ? cleProfil(filiereInitiale, niveauInitial) : "";
  const ordreArrivee = cleArrivee ? ordreApplicable(ordresApprenant[cleArrivee], ordresProfil[cleArrivee]) : null;
  const programmeArrivee: EtapeReprise[] = parcoursAgent
    ? parcoursAgent.modules.map((m) => ({ ...etape(m), ferme: fermesParcours.has(m.id) }))
    : (aLaCarte ? aLaCarte.modules : ordreArrivee ? chronologie(profilArrivee, ordreArrivee.ordre) : profilArrivee).map(etape);
  // Question 101 (choix b) : un code de poste ne reçoit que les modules de son programme — sa filière à son
  // niveau, ou son seul programme à la carte —, ni les autres filières ni les autres niveaux.
  const troncCommunServi = !impose ? troncCommun : programmeOuvert ? [] : auNiveau(troncCommun);
  const parPosteServi: Record<string, ModuleResume[]> = !impose
    ? parPoste
    : programmeOuvert || !filiereInitiale
      ? {}
      : { [filiereInitiale]: auNiveau(parPoste[filiereInitiale] ?? []) };
  // Pour un apprenant, la lecture et les consultations à reprendre ne visent qu'un module qui a des questions,
  // ni un module fermé par le tutorat ; avec un parcours, ses seuls modules.
  const catalogue: EtapeReprise[] = (
    parcoursAgent
      ? programmeArrivee
      : [...troncCommunServi, ...Object.values(parPosteServi).flat(), ...(aLaCarte?.modules ?? [])].map(etape)
  ).filter((e) => !e.ferme && (!questionsRequises || e.evaluable));
  // Évaluation laissée en plan : seul un agent rattaché en a une, gardée en base ; celle d'un module hors de
  // son programme (question 101, choix b) ou de son parcours (question 103) ne se reprend pas d'ici.
  const enCoursLu = ratt ? await dernierEnCours(ratt.agentId).catch(() => null) : null;
  const enCours = enCoursLu && duPoste && !duPoste.ouverts.has(enCoursLu.moduleId) ? null : enCoursLu;
  const evaluationEnCours = enCours
    ? {
        moduleId: enCours.moduleId,
        titre:
          getModule(enCours.moduleId)?.titre ??
          (await lireModuleDepose(enCours.moduleId).catch(() => null))?.titre ??
          enCours.moduleId,
        detail: `${questionsRenseignees(enCours.etat)} sur ${enCours.etat.questionIds.length} questions`,
      }
    : null;
  // Renseignée dans Réglages › À compléter, sinon posée dans Render : le rapport téléchargé la porte.
  const procedure = await procedureEnVigueur();

  // Choix du parcours et avis d'un programme retiré : communs au programme et à « Mes résultats » (question 127).
  const choixEtAvis = (
    <>
      {/* Profil imposé (05/10/2026) : un poste ne voit pas les programmes à la carte des autres codes, et le
          sien, quand son code en porte un, ne se quitte pas pour un parcours de la fiche. Un parcours fixé par
          le tutorat (question 103) couvre les deux parcours de la fiche : rien à choisir non plus. */}
      {impose && (programmeOuvert || parcoursAgent) ? null : (
      <nav className="nav-sections" aria-label="Choix du parcours">
        <Link
          href="/?parcours=integration"
          className={`bouton bouton--compact ${!programmeOuvert && parcoursId === "integration" ? "" : "bouton--discret"}`}
        >
          Intégration
        </Link>
        <Link
          href="/?parcours=maintien"
          className={`bouton bouton--compact ${!programmeOuvert && parcoursId === "maintien" ? "" : "bouton--discret"}`}
        >
          Maintien d&apos;habilitation
        </Link>
        {/* La vue de l'agent (question 142) ne propose pas les programmes à la carte des autres codes. */}
        {(vue ? [] : programmesValides).map((x) => (
          <Link
            key={x.id}
            href={`/?programme=${x.id}`}
            className={`bouton bouton--compact ${programmeOuvert?.id === x.id ? "" : "bouton--discret"}`}
            aria-label={`${x.nom}, programme à la carte, ${MENTION_DEGRADE}`}
          >
            {x.nom} <span className="etiquette etiquette--important">dégradé</span>
          </Link>
        ))}
      </nav>
      )}
      {programmeIndisponible && (
        <p className="encart encart--attention" role="status">
          {idDemande
            ? "Ce programme à la carte n'est pas validé, ou a été retiré : le parcours de la fiche est affiché."
            : "Le programme à la carte de ce code de poste n'est plus validé : le parcours de la fiche est affiché. Signalez-le à votre tuteur."}
        </p>
      )}
    </>
  );
  const progression = conservation === "pseudonyme" && baseConfiguree() && (
    <Progression
      rattache={ratt}
      message={params.progression}
      premiere={params.premiere}
      minutes={params.minutes}
      essai={Boolean(session?.essai)}
      agent={vue}
    />
  );
  const tableau = (extra: { vueResultats?: boolean; apres?: React.ReactNode } = {}) => (
    <TableauDeBord
      troncCommun={troncCommunServi}
      parPoste={parPosteServi}
      postes={filieres
        .filter((f) => f.id !== "socle")
        .map((f) => ({
          id: f.id,
          libelle: f.libelle,
          niveauxRequis: f.niveaux,
        }))}
      niveaux={niveaux.map((n) => ({
        code: n.code,
        libelle: n.libelle,
        filiere: n.filiere,
      }))}
      blocs={blocsServis.map((b) => ({
        numero: String(b.numero),
        titre: b.titre,
      }))}
      parcoursTitre={programmeOuvert ? `Programme à la carte « ${programmeOuvert.nom} »` : parcours.titre}
      aLaCarte={aLaCarte}
      conservation={conservation}
      procedure={procedure}
      miseEnService={miseEnService()}
      documents={documents}
      documentsTous={filtreDocs === "tous"}
      filiereInitiale={filiereInitiale}
      niveauInitial={niveauInitial}
      parcours={parcoursId}
      ordresProfil={ordresProfil}
      ordresApprenant={ordresApprenant}
      identifiantRattache={ratt?.identifiant ?? null}
      documentsReserves={documentsReserves}
      essai={Boolean(session?.essai)}
      profilImpose={Boolean(impose)}
      questionsRequises={questionsRequises}
      parcoursAgent={parcoursAgent}
      {...extra}
    />
  );

  // « Mes résultats » (question 127, choix a, 08/12/2026) : pour l'agent, / montre le rapport à télécharger ou à
  // émettre, « Ma progression » et les documents de son profil ; ses modules sont sur l'accueil (question 109). Le
  // choix Intégration ou Maintien reste tant que le tutorat n'a pas fixé de parcours ; la mention « parcours
  // dégradé » reste pour un programme à la carte. Le mode test aussi (question 142, choix a) ; le tutorat et
  // l'administration gardent la page.
  if (vue) {
    return (
      <>
        <section className="panneau-titre">
          <p className="sur-titre">
            Étapes 1 et 2 sur 6 —{" "}
            {programmeOuvert
              ? `programme à la carte « ${programmeOuvert.nom} » · ${MENTION_DEGRADE}`
              : parcoursAgent
                ? "votre parcours, fixé par le tutorat"
                : parcours.titre.toLowerCase()}
          </p>
          <h1>Mes résultats</h1>
          <p className="avertissement-hero">
            <strong>Valider un module à l&apos;écran ne vaut pas habilitation</strong> :{" "}
            <Link href="/reperes#dispositif">les étapes 3 à 6</Link> se font au poste et devant le pharmacien.
          </p>
        </section>
        {choixEtAvis}
        <section id="resultats" className="section">
          {tableau({ vueResultats: true, apres: progression })}
        </section>
      </>
    );
  }

  return (
    <>
      {/* ───────────────────────────────────────────────────────── héros */}
      <section className="panneau-titre">
        <p className="sur-titre">
          Étapes 1 et 2 sur 6 —{" "}
          {programmeOuvert
            ? `programme à la carte « ${programmeOuvert.nom} » · ${MENTION_DEGRADE}`
            : parcours.titre.toLowerCase()}
        </p>
        <h1>Se former, puis prouver ce qu&apos;on sait faire</h1>
        <p style={{ fontSize: "var(--taille-16)", maxWidth: "58ch" }}>
          {programmeOuvert
            ? `Programme composé à la main pour un profil qui ne suit pas la fiche${programmeOuvert.destinataire ? ` : ${programmeOuvert.destinataire}` : ""}.`
            : parcours.description}
        </p>
        {/* Tableau de bord (22/09/2026) : reprendre là où l'on s'est arrêté,
            et les modules consultés sur ce poste. « Comment fonctionne
            l'habilitation » a quitté cette rangée : l'avertissement juste
            en dessous mène au même endroit. */}
        <Reprendre
          evaluation={evaluationEnCours}
          programme={programmeArrivee}
          catalogue={catalogue}
          questionsRequises={questionsRequises}
          requete={
            parcoursAgent
              ? ""
              : aLaCarte
                ? `?programme=${aLaCarte.id}`
                : ordreArrivee
                  ? requeteProfil({ parcours: parcoursId, filiere: filiereInitiale, niveau: niveauInitial })
                  : ""
          }
        />
        <div className="actions" style={{ marginTop: 0 }}>
          <a href="#modules" className="bouton bouton--secondaire">
            Voir mes modules
          </a>
        </div>
        <p className="avertissement-hero">
          <strong>Valider un module à l&apos;écran ne vaut pas habilitation</strong> :{" "}
          <Link href="/reperes#dispositif">les étapes 3 à 6</Link> se font au poste et devant le pharmacien.
        </p>
        <p className="mentions-hero">
          {rediges.length} critère{rediges.length > 1 ? "s" : ""} évaluable{rediges.length > 1 ? "s" : ""} sur {criteres.length}
        </p>
      </section>

      {choixEtAvis}

      {/* ──────────────────────────────────────────────────── mes modules */}
      <section id="modules" className="section">
        <h2>Mes modules</h2>
        <p className="section-intro">{programmeOuvert ? `Programme à la carte — ${MENTION_DEGRADE}.` : `${parcours.destinataire}.`}</p>
        {tableau()}
      </section>

      {progression}

    </>
  );
}
