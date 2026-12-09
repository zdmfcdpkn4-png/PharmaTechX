/**
 * Verdict d'un rapport calculé dans la base (09/12/2026, questions 110 et 133).
 *
 * La liste des rapports filtre désormais le verdict retenu et l'étape dans la
 * requête, sur tous les rapports et non plus sur les 300 derniers lus
 * (question 133, choix b) ; l'écran « Tests » (question 110) lit le même
 * verdict. Ce verdict doit être celui que la page affiche :
 * `decisionEnregistree` (`lib/registre.ts`), c'est-à-dire `decider`
 * (`lib/decision.ts`) appliqué au détail scellé, après les exclusions fixées,
 * puis `verdictFinal` (l'arbitrage ne vaut que pour un verdict brut
 * indéterminé). La règle est transcrite ici une seule fois, en SQL, sans
 * toucher `lib/decision.ts` ; un test la confronte à `decisionEnregistree`
 * sur une base locale (`test/administration-lot4.test.ts`).
 *
 * Arithmétique : les nombres du navigateur sont des doubles, d'où `float8`
 * partout ; `Math.round(x)` s'écrit `floor(x + 0.5)` (arrondi au supérieur à
 * la demi-unité, comme en JavaScript, quand `round()` de PostgreSQL arrondit
 * les doubles au pair). Les sommes se font dans l'ordre du détail.
 *
 * Module pur (aucun accès à la base) : des fragments à insérer dans une
 * requête où la table `rapports` porte l'alias `r`. Aucune valeur n'y est
 * concaténée : les filtres passent en paramètres (`$1`…) chez l'appelant.
 */

/** Taille minimale d'un tirage concluant quand le résultat scellé ne la porte pas (`MIN_QUESTIONS_HABILITATION`). */
const MIN_QUESTIONS_DEFAUT = 10;

/**
 * Jointure qui ajoute `dr.verdict_brut` et `dr.score` à chaque rapport `r` :
 * questions retenues (détail moins exclusions fixées), points arrondis au
 * centième, score arrondi à l'entier, bande de garde du barème scellé (par
 * défaut le poids d'une question), puis la règle de `decider`.
 */
export const DECISION_RAPPORT = `LEFT JOIN LATERAL (
    SELECT dx.score,
      CASE
        WHEN NOT (dx.n >= dx.min_questions) THEN 'non_concluant'
        WHEN dx.echec THEN 'non_acquis'
        WHEN dx.score - dx.bande >= dx.seuil THEN 'acquis'
        WHEN dx.score + dx.bande < dx.seuil THEN 'non_acquis'
        ELSE 'indetermine'
      END AS verdict_brut
    FROM (
      SELECT a.n, a.echec,
        COALESCE((r.resultat->>'minQuestions')::int, ${MIN_QUESTIONS_DEFAUT}) AS min_questions,
        (r.resultat->>'seuilReussite')::float8 AS seuil,
        CASE WHEN a.total = 0 THEN 0::float8 ELSE floor((a.obtenus / a.total) * 100 + 0.5) END AS score,
        CASE
          WHEN a.n <= 0 THEN 0::float8
          WHEN r.resultat->'bareme'->'bande'->>'mode' = 'fixe' THEN (r.resultat->'bareme'->'bande'->>'points')::float8
          WHEN r.resultat->'bareme'->'bande'->>'mode' = 'demi_question' THEN 50::float8 / a.n
          ELSE 100::float8 / a.n
        END AS bande
      FROM (
        SELECT COUNT(*)::int AS n,
          floor(COALESCE(SUM(COALESCE((d->>'max')::float8, 1)), 0) * 100 + 0.5) / 100 AS total,
          floor(COALESCE(SUM(COALESCE((d->>'note')::float8, 0)), 0) * 100 + 0.5) / 100 AS obtenus,
          COALESCE(BOOL_OR(COALESCE((d->>'eliminatoire')::boolean, FALSE)
                           AND NOT COALESCE((d->>'correct')::boolean, FALSE)), FALSE) AS echec
        FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.resultat->'detail') = 'array'
                                       THEN r.resultat->'detail' ELSE '[]'::jsonb END) AS d
        WHERE NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.exclusions) = 'array'
                                                  THEN r.exclusions ELSE '[]'::jsonb END) AS e
          WHERE e->>'questionId' = d->>'questionId')
      ) a
    ) dx
  ) dr ON TRUE`;

/** Verdict retenu (`verdictFinal`) : l'arbitrage du tuteur ne s'applique qu'à un verdict brut indéterminé. */
export const VERDICT_RETENU_RAPPORT = `CASE
    WHEN dr.verdict_brut = 'indetermine' AND jsonb_typeof(r.arbitrage) = 'object' THEN r.arbitrage->>'verdict'
    ELSE dr.verdict_brut END`;

/**
 * Étape du circuit (`etapeRapport`, `content/filtres-listes.ts`) : pour un
 * rapport émis, « à arbitrer » tant que son verdict brut est indéterminé et
 * qu'aucun arbitrage n'est posé, sinon « à viser par le tuteur ».
 */
export const ETAPE_RAPPORT = `CASE
    WHEN r.statut = 'emis' THEN
      CASE WHEN dr.verdict_brut = 'indetermine' AND r.arbitrage IS NULL THEN 'a_arbitrer' ELSE 'a_viser_tuteur' END
    WHEN r.statut = 'vise_tuteur' THEN 'a_viser_pharmacien'
    ELSE r.statut END`;

/** Curseur de page (`lireCurseur`) : l'instant, à la microseconde, en UTC. */
export const INSTANT_CURSEUR = (colonne: string) =>
  `to_char(${colonne} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
