import { NextResponse } from "next/server";
import { getSession, refusApiSansSession } from "@/lib/auth";
import { baseConfiguree } from "@/lib/db";
import { moduleExiste } from "@/content/store";
import { LIBELLES_FERMETURE, entrainementPermis, profilImpose, refusDuPoste } from "@/lib/profil-impose";
import { programmeDuPoste } from "@/lib/programme-poste";
import {
  effacerEnCours,
  enregistrerEntrainement,
  enregistrerLecture,
  rattachement,
  rattachementManquant,
  sauverEnCours,
} from "@/lib/progression";

export const dynamic = "force-dynamic";

/**
 * Traces de progression envoyées par le navigateur quand l'apprenant est
 * rattaché à son identifiant (question 11, choix c) : fin d'un entraînement,
 * lecture d'un module, sauvegarde ou effacement de l'évaluation en cours.
 * Sans rattachement, rien n'est écrit et la réponse le dit ; pour un apprenant,
 * à qui le rattachement est exigé (question 121), c'est un refus. Les
 * évaluations, elles, sont conservées par la route de correction, avec leur
 * sceau.
 */
export async function POST(request: Request) {
  const refus = await refusApiSansSession();
  if (refus) return refus;
  if (await rattachementManquant()) {
    return NextResponse.json(
      { erreur: "Rattachez-vous à votre identifiant d'agent : rien ne s'enregistre sans lui.", raison: "non-rattache" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const r = await rattachement();
  if (!r) return NextResponse.json({ ok: false, raison: "non-rattache" }, { headers: { "Cache-Control": "no-store" } });
  let corps: { nature?: unknown; moduleId?: unknown; etat?: unknown; justes?: unknown; total?: unknown; points?: unknown; tirage?: unknown };
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ erreur: "Requête illisible." }, { status: 400 });
  }
  const moduleId = typeof corps.moduleId === "string" ? corps.moduleId.slice(0, 80) : "";
  if (!moduleId || !(await moduleExiste(moduleId))) {
    return NextResponse.json({ erreur: "Module inconnu." }, { status: 404 });
  }
  // Question 101 (choix b) : un code de poste ne laisse de traces que sur les modules de son programme qui
  // lui sont ouverts — ceux qui ont des questions (05/10/2026) —, dans le parcours que le tutorat lui a
  // fixé et hors des modules qu'il tient fermés (question 103, choix a).
  const session = await getSession();
  const impose = profilImpose(session, baseConfiguree());
  const duPoste = impose && session ? await programmeDuPoste(session, impose) : null;
  const fermeture = duPoste ? refusDuPoste(duPoste, moduleId) : null;
  if (fermeture) {
    return NextResponse.json({ erreur: LIBELLES_FERMETURE[fermeture] }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  // Entraînement fermé par défaut (question 140) : ni fin d'entraînement ni entraînement en cours là où le
  // tuteur ne l'a pas permis.
  const entrainement =
    corps.nature === "entrainement" ||
    (corps.nature === "en_cours" && corps.etat !== null && typeof corps.etat === "object" && (corps.etat as { mode?: unknown }).mode === "entrainement");
  if (entrainement && !entrainementPermis(Boolean(impose), duPoste?.parcours, moduleId)) {
    return NextResponse.json(
      { erreur: "Entraînement non permis sur ce module." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const nombre = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0);
  let ok = false;
  if (corps.nature === "entrainement") {
    ok = await enregistrerEntrainement(r.agentId, moduleId, {
      justes: Math.round(nombre(corps.justes, 500)),
      total: Math.round(nombre(corps.total, 500)),
      points: Math.round(nombre(corps.points, 500) * 100) / 100,
      tirage: typeof corps.tirage === "string" ? corps.tirage.slice(0, 80) : "",
    });
  } else if (corps.nature === "lecture") {
    ok = await enregistrerLecture(r.agentId, moduleId);
  } else if (corps.nature === "en_cours") {
    if (corps.etat === null) {
      await effacerEnCours(r.agentId, moduleId);
      ok = true;
    } else {
      ok = await sauverEnCours(r.agentId, moduleId, corps.etat);
      if (!ok) return NextResponse.json({ erreur: "État illisible." }, { status: 400 });
    }
  } else {
    return NextResponse.json({ erreur: "Nature inconnue." }, { status: 400 });
  }
  return NextResponse.json({ ok }, { headers: { "Cache-Control": "no-store" } });
}
