/**
 * Grille agents × modules en pastilles (09/12/2026, question 118, choix a) :
 * une ligne par agent actif, une colonne par module du périmètre choisi —
 * filière ou bloc, l'un des deux obligatoire, pour borner la largeur —, la
 * pastille d'état de la question 106 dans chaque case.
 *
 * L'état d'une case est celui de la fiche de l'agent (`avancementParModule`) :
 * la dernière trace conservée, verdict brut de la dernière évaluation — avant
 * arbitrage, ce n'est pas une habilitation —, sinon entraîné, sinon lu.
 *
 * Agent non rattaché : ses évaluations n'ont pas laissé de trace, mais il a pu
 * émettre des rapports. Faute de toute évaluation conservée sur le module, la
 * case prend le verdict brut scellé de son dernier rapport non annulé et le
 * dit (« rapport émis ») : elle ne le montre jamais « pas commencé » à tort.
 *
 * Module pur : les lectures sont dans `lib/grille-db.ts`.
 */
import { avancementParModule, LIBELLES_AVANCEMENT, type TraceAvancement } from "./avancement-agent";
import { pastilleDeLAvancement, type Pastille } from "./pastille-etat";
import type { Module } from "./types";

export interface TraceAgent extends TraceAvancement {
  agent_id: number;
}

/** Dernier rapport non annulé d'un agent sur un module, réduit au verdict brut scellé. */
export interface RapportAgent {
  agent_id: number;
  module_id: string;
  verdict: string | null;
  score: number | null;
  emis_le: string;
}

export interface CaseGrille {
  pastille: Pastille;
  /** L'état vient d'un rapport émis, faute d'évaluation conservée. */
  depuisRapport: boolean;
}

/** Mention de la grille (question 118), toujours visible. */
export const MENTION_GRILLE = "Avant arbitrage : ne vaut pas habilitation.";

/** Ce qu'ajoute une case tirée d'un rapport, faute de trace. */
export const DETAIL_RAPPORT = "rapport émis";

export interface PerimetreGrille {
  filiere: string;
  /** Numéro du bloc, en texte ; vide : aucun. */
  bloc: string;
}

/** Un périmètre au moins : sans filière ni bloc, pas de grille. */
export function perimetreChoisi(p: PerimetreGrille): boolean {
  return Boolean(p.filiere || p.bloc);
}

/**
 * Les colonnes : modules au programme (du code, ou déposés et publiés), de la
 * filière — un module de tronc commun concerne chacune, comme au Pilotage —
 * et du bloc, s'ils sont choisis ; dans l'ordre reçu.
 */
export function modulesDeLaGrille<M extends Pick<Module, "id" | "affectation" | "postes" | "bloc" | "origine" | "statut">>(
  modules: readonly M[],
  p: PerimetreGrille,
): M[] {
  if (!perimetreChoisi(p)) return [];
  return modules.filter(
    (m) =>
      (m.origine !== "base" || m.statut === "publie") &&
      (!p.filiere || m.affectation === "tronc-commun" || m.postes.includes(p.filiere)) &&
      (!p.bloc || String(m.bloc) === p.bloc),
  );
}

/**
 * Les cases d'une grille : par agent, par module des colonnes. Une case sans
 * trace ni rapport est « à faire, pas commencé ».
 */
export function casesGrille(
  agents: readonly number[],
  modules: readonly string[],
  traces: readonly TraceAgent[],
  rapports: readonly RapportAgent[],
): Map<number, Map<string, CaseGrille>> {
  const dansGrille = new Set(modules);
  const parAgent = new Map<number, TraceAvancement[]>();
  for (const t of traces) {
    if (!dansGrille.has(t.module_id)) continue;
    const l = parAgent.get(t.agent_id) ?? [];
    l.push(t);
    parAgent.set(t.agent_id, l);
  }
  const dernierRapport = new Map<string, RapportAgent>();
  for (const r of rapports) {
    const cle = `${r.agent_id}\u0000${r.module_id}`;
    const prec = dernierRapport.get(cle);
    if (!prec || r.emis_le > prec.emis_le) dernierRapport.set(cle, r);
  }
  const out = new Map<number, Map<string, CaseGrille>>();
  for (const a of agents) {
    const siennes = parAgent.get(a) ?? [];
    const evaluees = new Set(siennes.filter((t) => t.nature === "evaluation").map((t) => t.module_id));
    const ajouts: TraceAvancement[] = [];
    const depuisRapport = new Set<string>();
    for (const m of modules) {
      const r = dernierRapport.get(`${a}\u0000${m}`);
      if (r && !evaluees.has(m)) {
        ajouts.push({ module_id: m, nature: "evaluation", verdict: r.verdict, score: r.score, cree_le: r.emis_le });
        depuisRapport.add(m);
      }
    }
    const avancement = avancementParModule([...siennes, ...ajouts]);
    const ligne = new Map<string, CaseGrille>();
    for (const m of modules) {
      const etat = avancement.get(m)?.etat ?? "vierge";
      const p = pastilleDeLAvancement(etat, LIBELLES_AVANCEMENT[etat]);
      const rapport = depuisRapport.has(m);
      ligne.set(m, {
        pastille: rapport ? { etat: p.etat, detail: [p.detail, DETAIL_RAPPORT].filter(Boolean).join(", ") } : p,
        depuisRapport: rapport,
      });
    }
    out.set(a, ligne);
  }
  return out;
}
