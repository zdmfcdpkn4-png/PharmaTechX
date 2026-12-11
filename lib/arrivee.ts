import "server-only";
import { composerProgramme, comptesQuestionsBase, getModule, getModuleComplet, getTousModulesAvecDeposes } from "@/content/store";
import { modeConservation } from "./config";
import { baseConfiguree } from "./db";
import { dernierEnCours, rattachement } from "./progression";
import type { Session } from "./auth";
import { questionsRenseignees } from "@/content/en-cours";
import { lireModuleDepose } from "@/content/modules-db";
import { getReferentiel } from "@/content/referentiel-db";
import { listerProgrammes, programmeDuCode } from "@/content/programmes-db";
import { modulesDuProgramme, type Programme } from "@/content/programmes";
import { auNiveau, chronologie, cleProfil, ordreApplicable, requeteProfil } from "@/content/ordres";
import { ordresDeLAgent, ordresDuParcours } from "@/content/ordres-db";
import type { Module } from "@/content/types";
import type { EtapeReprise } from "@/components/Reprendre";
import { badgeEffectif } from "@/content/badges";
import { accesLibre, profilImpose, vueDeLAgent } from "./profil-impose";
import { programmeDuCodeDePoste, programmeDuPoste } from "./programme-poste";
import { lireBareme } from "./bareme-db";
import { banquePublique } from "@/content/types";
import { questionsSignalees } from "@/content/banque-db";
import { plafondDuNiveau } from "@/content/bareme";
import { tirageHabilitationPossible } from "@/content/tirage";

/**
 * Modules dont le tirage Habilitation ne peut pas conclure au niveau de l'agent
 * (question 173, choix a, 10/12/2026) : son accueil les dit « Fermé · banque en
 * cours », grisés et sans lien, au lieu d'une pastille « À faire » qui menait
 * à « M'évaluer » grisé. Même règle et même profil que la page du quiz : la
 * banque du module sans les questions au signalement ouvert, au plafond du
 * niveau de la session, étiquetée pour sa filière (`tirageHabilitationPossible`).
 *
 * Coût : par module ouvert, la lecture du module complet (barème, réglages,
 * questions validées), puis une lecture des signalements pour tous. Une lecture
 * qui échoue ne ferme rien : la page du quiz refuse d'elle-même.
 */
export async function modulesABanqueInsuffisante(session: Session | null, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const [bareme, { filieres, niveaux }, modules] = await Promise.all([
    lireBareme(),
    getReferentiel(),
    Promise.all(ids.map((id) => getModuleComplet(id).catch(() => undefined))),
  ]);
  const banques = modules.map((m) => (m ? banquePublique(m) : null));
  const signalees = baseConfiguree()
    ? (
        await questionsSignalees(banques.flatMap((b) => (b ?? []).map((q) => q.id))).catch(() => ({ ouvertes: [] as string[] }))
      ).ouvertes
    : [];
  // Niveau et filière : ceux du code de session, ramenés au référentiel, comme à la page du quiz.
  const niveau = session?.niveau
    ? (niveaux.map((n) => String(n.code)).find((c) => c.toUpperCase() === session.niveau!.toUpperCase()) ?? null)
    : null;
  const filiere = filieres.find((f) => f.id !== "socle" && f.id === session?.filiere)?.id ?? null;
  const plafond = plafondDuNiveau(bareme, niveau);
  const insuffisants = new Set<string>();
  ids.forEach((id, i) => {
    const banque = banques[i];
    if (!banque) return;
    const possible = tirageHabilitationPossible(banque, {
      nb: bareme.tirages.habilitation,
      minQuestions: bareme.minQuestions,
      plafond,
      repartition: bareme.repartitions[plafond],
      signalees,
      profil: { filiere, niveau },
    });
    if (!possible) insuffisants.add(id);
  });
  return insuffisants;
}

/**
 * Programme d'arrivée d'un poste, pour l'accueil (question 91, choix a) : le
 * parcours fixé à l'agent, sinon le programme à la carte du code de poste,
 * sinon le socle et la filière du code, au niveau du code, dans l'ordre de la
 * fiche, du profil (question 55) ou de l'apprenant rattaché (question 56).
 * Pour l'agent, c'est la grille de ses modules en pastilles (question 109) :
 * depuis la question 127, `/` lui montre « Mes résultats » et plus ses
 * modules. Le mode test montre la même grille (question 142) : sans parcours ni
 * programme de code, celle d'un agent au profil choisi pour le test. Le programme de `/` (tutorat, administration, mode test) suit la
 * même règle sans paramètre d'adresse, pour son « Reprendre » : une règle
 * changée ici se change aussi dans `app/page.tsx`, et réciproquement.
 */
export async function arriveeDuPoste(session: Session | null): Promise<{
  programme: EtapeReprise[];
  evaluation: { moduleId: string; titre: string; detail: string } | null;
  requete: string;
  /** Apprenant : seul un module qui a des questions s'ouvre et se propose (05/10/2026, demande directe). */
  questionsRequises: boolean;
}> {
  const parcours = "integration";
  const conservation = modeConservation();
  const { filieres, niveaux } = await getReferentiel();
  const [enBase, composition, ratt, valides] = await Promise.all([
    comptesQuestionsBase(),
    composerProgramme(parcours),
    conservation === "pseudonyme" ? rattachement() : Promise.resolve(null),
    baseConfiguree() ? listerProgrammes("valide").catch((): Programme[] => []) : Promise.resolve<Programme[]>([]),
  ]);
  const etape = (m: Module): EtapeReprise => ({
    id: m.id,
    titre: m.titre,
    evaluable:
      m.questions.length + m.misesEnSituation.reduce((s, x) => s + x.questions.length, 0) + (enBase[m.id] ?? 0) > 0,
    redige: m.redige,
    badge: badgeEffectif(m.badge, m.titre, m.objectif),
  });

  const questionsRequises = !accesLibre(session);
  const enCoursLu = ratt ? await dernierEnCours(ratt.agentId).catch(() => null) : null;
  // Question 101 (choix b) : une évaluation laissée en plan sur un module hors du programme du code ne se
  // reprend pas d'ici ; sa page le refuserait. Même chose hors du parcours de l'agent (question 103).
  const impose = profilImpose(session, baseConfiguree());
  const duPoste = impose && session ? await programmeDuPoste(session, impose).catch(() => null) : null;
  const enCours = enCoursLu && duPoste && !duPoste.ouverts.has(enCoursLu.moduleId) ? null : enCoursLu;
  const evaluation = enCours
    ? {
        moduleId: enCours.moduleId,
        titre:
          getModule(enCours.moduleId)?.titre ??
          (await lireModuleDepose(enCours.moduleId).catch(() => null))?.titre ??
          enCours.moduleId,
        detail: `${questionsRenseignees(enCours.etat)} sur ${enCours.etat.questionIds.length} questions`,
      }
    : null;

  // Parcours fixé à l'agent par le tutorat (question 103, choix a) : il passe avant tout — programme à la
  // carte, ordre du profil, ordre propre —, dans son ordre, les modules fermés grisés.
  if (duPoste?.parcours) {
    const { modules, fermes } = duPoste.parcours;
    return {
      programme: modules.map((m) => ({ ...etape(m), ferme: fermes.has(m.id) })),
      evaluation,
      requete: "",
      questionsRequises,
    };
  }

  // Programme à la carte du code de poste, s'il est validé.
  const idDuCode = session?.acces && baseConfiguree() ? await programmeDuCode(session.acces).catch(() => null) : null;
  const ouvert = idDuCode ? (valides.find((x) => x.id === idDuCode) ?? null) : null;
  if (ouvert) {
    const catalogue = await getTousModulesAvecDeposes({ publiesSeulement: true });
    return {
      programme: modulesDuProgramme(ouvert, catalogue).presents.map(etape),
      evaluation,
      requete: `?programme=${ouvert.id}`,
      questionsRequises,
    };
  }

  // Socle et filière du code, au niveau du code.
  const filiere = filieres.some((f) => f.id !== "socle" && f.id === session?.filiere) ? session!.filiere! : "";
  const niveau = niveaux.some((n) => n.code === session?.niveau) ? session!.niveau! : "";
  const auNiveauCible = (liste: Module[]) => (niveau ? liste.filter((m) => auNiveau(m, niveau)) : liste);
  const profil = [...auNiveauCible(composition.troncCommun), ...auNiveauCible(filiere ? (composition.parFiliere[filiere] ?? []) : [])];
  const cle = filiere && niveau ? cleProfil(filiere, niveau) : "";
  const [ordresProfil, ordresApprenant]: Record<string, string[]>[] =
    cle && baseConfiguree()
      ? await Promise.all([
          ordresDuParcours(parcours).catch(() => ({})),
          ratt ? ordresDeLAgent(ratt.agentId, parcours).catch(() => ({})) : Promise.resolve({}),
        ])
      : [{}, {}];
  const ordre = cle ? ordreApplicable(ordresApprenant[cle], ordresProfil[cle]) : null;
  const integration = ordre ? chronologie(profil, ordre.ordre) : profil;
  // Accueil de l'agent (question 109) : une pastille par module qu'il peut ouvrir. Sans parcours fixé, son code lui
  // ouvre les deux parcours de la fiche (question 101) : les modules du seul maintien suivent ceux de l'intégration,
  // faute de quoi ils ne seraient plus nulle part depuis que / montre « Mes résultats » (question 127).
  // Le mode test (question 142) prend la fiche du profil choisi pour le test, comme un code de poste qui le porterait :
  // présentation seule, ses accès restent ceux du mode test (`vueDeLAgent`, `lib/profil-impose.ts`).
  const dejaLa = new Set(integration.map((m) => m.id));
  const fiche = duPoste
    ? duPoste.modules
    : session?.essai && vueDeLAgent(session, baseConfiguree())
      ? (await programmeDuCodeDePoste(null, session.filiere, session.niveau).catch(() => null))?.modules ?? []
      : [];
  const maintienSeul = fiche.filter((m) => !dejaLa.has(m.id));
  return {
    programme: [...integration, ...maintienSeul].map(etape),
    evaluation,
    requete: ordre ? requeteProfil({ parcours, filiere, niveau }) : "",
    questionsRequises,
  };
}
