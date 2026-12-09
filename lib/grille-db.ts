import "server-only";
import { requete } from "./db";
import type { RapportAgent, TraceAgent } from "@/content/grille-agents";

/**
 * Lectures de la grille agents × modules (question 118, choix a) : les agents
 * actifs, la dernière trace de chaque nature par agent et par module, et les
 * rapports non annulés des mêmes modules — ceux qui suppléent une évaluation
 * non conservée (`content/grille-agents.ts`). Les modules passent en
 * paramètre.
 */

export async function agentsActifs(): Promise<{ id: number; identifiant: string }[]> {
  const r = await requete<{ id: number; identifiant: string }>(
    `SELECT id, identifiant FROM agents WHERE actif ORDER BY id`,
  );
  return r.rows;
}

export async function tracesDeLaGrille(modules: string[]): Promise<TraceAgent[]> {
  if (modules.length === 0) return [];
  const r = await requete<TraceAgent>(
    `SELECT DISTINCT ON (p.agent_id, p.module_id, p.nature) p.agent_id, p.module_id, p.nature, p.verdict, p.score,
       p.cree_le::text
     FROM progression p JOIN agents a ON a.id = p.agent_id
     WHERE a.actif AND p.module_id = ANY($1::text[])
     ORDER BY p.agent_id, p.module_id, p.nature, p.cree_le DESC, p.id DESC`,
    [modules],
  );
  return r.rows;
}

export async function rapportsDeLaGrille(modules: string[]): Promise<RapportAgent[]> {
  if (modules.length === 0) return [];
  const r = await requete<RapportAgent>(
    `SELECT DISTINCT ON (r.agent_id, r.module_id) r.agent_id, r.module_id, r.resultat->>'verdict' AS verdict,
       ROUND(COALESCE((r.resultat->>'score')::numeric, 0))::int AS score, r.emis_le::text
     FROM rapports r JOIN agents a ON a.id = r.agent_id
     WHERE a.actif AND r.statut <> 'annule' AND r.module_id = ANY($1::text[])
     ORDER BY r.agent_id, r.module_id, r.emis_le DESC`,
    [modules],
  );
  return r.rows;
}
