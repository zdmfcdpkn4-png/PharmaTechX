import "server-only";
import { requete } from "./db";
import { motifCible } from "./journal-filtre";
import { DECISION_RAPPORT, ETAPE_RAPPORT, INSTANT_CURSEUR, VERDICT_RETENU_RAPPORT } from "./verdict-sql";
import { PAGE_TESTS, type Curseur, type EtapeTest, type FiltreTests } from "@/content/filtres-listes";

/**
 * Tous les tests réalisés, pour l'écran « Tests » de l'administration
 * (09/12/2026, question 110, choix a). La requête complète celle des
 * statistiques (`ESSAIS`, `lib/statistiques-db.ts`) :
 *  - toute évaluation conservée d'un agent rattaché (`progression`), émise en
 *    rapport ou non, celles dont le rapport a été annulé comprises ;
 *  - tout rapport émis dont l'évaluation n'est pas conservée (agent qui l'a
 *    émis sans s'être rattaché), annulés compris ;
 *  - les entraînements, qui ne paraissent que sous le filtre Nature.
 * Une évaluation émise ne compte qu'une fois : l'horodatage scellé de son
 * résultat la relie à son rapport — le rapport en circuit s'il y en a un,
 * sinon le dernier annulé. Son verdict est alors le verdict retenu après
 * arbitrage, son étape celle du rapport ; non émise, son verdict est brut.
 *
 * Données pseudonymisées (identifiant d'agent, jamais un nom) ; l'usage de la
 * liste de tous les agents attend l'avis du DPO (finalité 4, `docs/RGPD.md`).
 */

export interface LigneTest {
  /** `p` + identifiant de la trace, ou `r` + identifiant du rapport sans trace. */
  cle: string;
  le: string;
  agent_id: number;
  agent_identifiant: string;
  module_id: string;
  module_titre: string;
  nature: "evaluation" | "entrainement";
  score: number | null;
  verdict: string | null;
  /** `brut` : test non émis ; `retenu` : verdict du rapport, après arbitrage ; null : entraînement. */
  sorte_verdict: "brut" | "retenu" | null;
  etape: EtapeTest | null;
  rapport_id: string | null;
  numero: string | null;
}

/** `WITH` commun ; `$1` nature. */
const TESTS = `WITH rapp AS (
    SELECT r.id, r.numero, r.agent_id, r.agent_identifiant, r.module_id, r.module_titre, r.emis_le, r.statut,
      r.resultat->>'horodatageIso' AS horo, dr.score::int AS score,
      ${ETAPE_RAPPORT} AS etape, ${VERDICT_RETENU_RAPPORT} AS verdict_retenu
    FROM rapports r ${DECISION_RAPPORT}
  ), traces AS (
    SELECT p.id, p.agent_id, a.identifiant AS agent_identifiant, p.module_id,
      COALESCE(p.resultat->>'moduleTitre', p.module_id) AS module_titre, p.nature, p.cree_le, p.score, p.verdict,
      CASE WHEN jsonb_typeof(p.resultat) = 'object' THEN p.resultat->>'horodatageIso' END AS horo
    FROM progression p JOIN agents a ON a.id = p.agent_id
    WHERE (($1::text IS NULL AND p.nature = 'evaluation') OR p.nature = $1)
  ), tests AS (
    SELECT 'p' || t.id AS cle, t.cree_le AS le, t.agent_id, t.agent_identifiant, t.module_id, t.module_titre,
      t.nature, COALESCE(rr.score, t.score) AS score,
      CASE WHEN t.nature = 'entrainement' THEN NULL ELSE COALESCE(rr.verdict_retenu, t.verdict) END AS verdict,
      CASE WHEN t.nature = 'entrainement' THEN NULL WHEN rr.id IS NULL THEN 'brut' ELSE 'retenu' END AS sorte_verdict,
      CASE WHEN t.nature = 'entrainement' THEN NULL ELSE COALESCE(rr.etape, 'non_emis') END AS etape,
      rr.id AS rapport_id, rr.numero
    FROM traces t
    LEFT JOIN LATERAL (
      SELECT * FROM rapp
      WHERE t.nature = 'evaluation' AND t.horo IS NOT NULL AND rapp.agent_id = t.agent_id AND rapp.horo = t.horo
      ORDER BY (rapp.statut = 'annule'), rapp.emis_le DESC LIMIT 1
    ) rr ON TRUE
    UNION ALL
    SELECT 'r' || s.id, s.emis_le, s.agent_id, s.agent_identifiant, s.module_id, s.module_titre,
      'evaluation', s.score, s.verdict_retenu, 'retenu', s.etape, s.id, s.numero
    FROM (
      SELECT DISTINCT ON (rapp.agent_id, COALESCE(rapp.horo, rapp.id)) rapp.*
      FROM rapp
      WHERE NOT EXISTS (SELECT 1 FROM progression p WHERE p.nature = 'evaluation' AND p.agent_id = rapp.agent_id
                          AND jsonb_typeof(p.resultat) = 'object' AND p.resultat->>'horodatageIso' = rapp.horo)
      ORDER BY rapp.agent_id, COALESCE(rapp.horo, rapp.id), (rapp.statut = 'annule'), rapp.emis_le DESC
    ) s
    WHERE $1::text IS NULL
  ), retenus AS (
    SELECT * FROM tests
    WHERE ($2::text IS NULL OR agent_identifiant ILIKE $2)
      AND ($3::text IS NULL OR module_id = $3)
      AND ($4::date IS NULL OR le >= ($4::date::timestamp AT TIME ZONE 'Europe/Paris'))
      AND ($5::date IS NULL OR le < (($5::date + 1)::timestamp AT TIME ZONE 'Europe/Paris'))
      AND ($6::text IS NULL OR verdict = $6)
      AND ($7::text IS NULL OR etape = $7)
  )`;

function valeurs(f: FiltreTests): unknown[] {
  return [
    f.nature || null,
    f.agent ? motifCible(f.agent) : null,
    f.module || null,
    f.du || null,
    f.au || null,
    f.verdict || null,
    f.etape || null,
  ];
}

export interface PageTests {
  tests: LigneTest[];
  total: number;
  suite: Curseur | null;
}

/** Une page de tests, des plus récents aux plus anciens, sous les filtres ; toutes les valeurs en paramètres. */
export async function pageTests(filtre: FiltreTests, curseur: Curseur | null, taille: number = PAGE_TESTS): Promise<PageTests> {
  const n = Math.min(Math.max(1, Math.floor(taille) || 1), PAGE_TESTS);
  const v = valeurs(filtre);
  const [lignes, total] = await Promise.all([
    requete<LigneTest & { curseur: string }>(
      `${TESTS}
       SELECT cle, le::text, agent_id, agent_identifiant, module_id, module_titre, nature, score, verdict, sorte_verdict,
         etape, rapport_id, numero, ${INSTANT_CURSEUR("le")} AS curseur
       FROM retenus
       WHERE ($8::timestamptz IS NULL OR (le, cle) < ($8::timestamptz, $9::text))
       ORDER BY le DESC, cle DESC LIMIT $10`,
      [...v, curseur?.le ?? null, curseur?.cle ?? null, n + 1],
    ),
    requete<{ n: number }>(`${TESTS} SELECT COUNT(*)::int AS n FROM retenus`, v),
  ]);
  const page = lignes.rows.slice(0, n);
  const derniere = page[page.length - 1];
  return {
    tests: page,
    total: total.rows[0]?.n ?? 0,
    suite: lignes.rows.length > n && derniere ? { le: derniere.curseur, cle: derniere.cle } : null,
  };
}

/** Tests retenus par les filtres, sans les lire. */
export async function compterTests(filtre: FiltreTests): Promise<number> {
  const r = await requete<{ n: number }>(`${TESTS} SELECT COUNT(*)::int AS n FROM retenus`, valeurs(filtre));
  return r.rows[0]?.n ?? 0;
}

/** Les modules qui ont des tests (évaluations, rapports, entraînements) : la liste du filtre « Module ». */
export async function modulesDesTests(): Promise<{ module_id: string; titre: string }[]> {
  const r = await requete<{ module_id: string; titre: string }>(
    `SELECT module_id, MAX(titre) AS titre FROM (
       SELECT module_id, COALESCE(resultat->>'moduleTitre', module_id) AS titre FROM progression
       WHERE nature IN ('evaluation', 'entrainement')
       UNION ALL SELECT module_id, module_titre FROM rapports
     ) m GROUP BY module_id ORDER BY 2`,
  );
  return r.rows;
}
