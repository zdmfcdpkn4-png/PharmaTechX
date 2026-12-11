import Link from "next/link";
import { notFound } from "next/navigation";
import { sessionRequise } from "@/lib/auth";
import { conservationActive } from "@/lib/config";
import { LIBELLES_COURTS_VERDICT, type Verdict } from "@/lib/decision";
import { compterTests, modulesDesTests, pageTests } from "@/lib/tests-db";
import { BarreFiltres } from "@/components/BarreFiltres";
import { OngletsPersonnel } from "@/components/OngletsPersonnel";
import { adresseFiltree } from "@/content/filtres";
import { EtatVide } from "@/components/EtatVide";
import { ETATS_VIDES, LIEN_TOUT_AFFICHER } from "@/content/etats-vides";
import {
  ETAPES_TEST,
  NATURES_TEST,
  VERDICTS_RAPPORT,
  ecrireCurseur,
  lireCurseur,
  lireFiltreTests,
  type FiltreTests,
} from "@/content/filtres-listes";

export const dynamic = "force-dynamic";

const LIBELLE_ETAPE = Object.fromEntries(ETAPES_TEST.map((e) => [e.valeur, e.libelle])) as Record<string, string>;

function date(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
}

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Paramètres de l'adresse d'un filtre, la page mise à part. */
function parametres(f: FiltreTests): [string, string][] {
  return (["agent", "module", "du", "au", "verdict", "etape", "nature"] as const)
    .filter((k) => f[k] !== "")
    .map((k) => [k, f[k]]);
}

/**
 * Tous les tests réalisés (09/12/2026, question 110, choix a) : un onglet de
 * Personnel réservé à l'administration — le serveur le refuse au tutorat et au
 * poste (`sessionRequise("admin")`). Une ligne par test, des plus récents aux
 * plus anciens, par pages ; chaque ligne ouvre le rapport émis, sinon la fiche
 * de l'agent. Sans conservation des rapports, l'écran n'existe pas.
 */
export default async function Tests({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await sessionRequise("admin");
  if (!conservationActive()) notFound();
  const p = await searchParams;
  const modules = await modulesDesTests();
  const filtre = lireFiltreTests(p, modules.map((m) => m.module_id));
  const curseur = lireCurseur(p.suite);
  const [{ tests, total, suite }, tout] = await Promise.all([
    pageTests(filtre, curseur),
    compterTests({ agent: "", module: "", du: "", au: "", verdict: "", etape: "", nature: filtre.nature }),
  ]);
  const adresse = "/admin/personnel/tests";
  const params = parametres(filtre);

  return (
    <>
      <p className="fil">
        <Link href="/admin/personnel">Personnel</Link> › Tests
      </p>
      <section className="panneau-titre">
        <h1>Tests réalisés</h1>
        <p>
          <strong>Un verdict brut n&apos;est pas un verdict visé ; valider un module à l&apos;écran ne vaut pas habilitation.</strong>
        </p>
      </section>
      <OngletsPersonnel courant={adresse} />

      <BarreFiltres
        adresse={adresse}
        recherche={{ nom: "agent", valeur: filtre.agent, placeholder: "Identifiant d'agent : AG-001" }}
        champs={[
          {
            nom: "module",
            libelle: "Module",
            options: modules.map((m) => ({ valeur: m.module_id, libelle: m.titre.slice(0, 60) })),
            valeur: filtre.module,
            large: true,
          },
          {
            nom: "etape",
            libelle: "Étape",
            options: ETAPES_TEST.map((e) => ({ valeur: e.valeur, libelle: e.libelle })),
            valeur: filtre.etape,
            minuscule: true,
          },
        ]}
        plus={[
          { nom: "du", libelle: "Du", type: "jour", valeur: filtre.du },
          { nom: "au", libelle: "Au", type: "jour", valeur: filtre.au },
          {
            nom: "verdict",
            libelle: "Verdict",
            options: VERDICTS_RAPPORT.map((v) => ({ valeur: v, libelle: majuscule(LIBELLES_COURTS_VERDICT[v]) })),
            valeur: filtre.verdict,
            minuscule: true,
          },
          {
            nom: "nature",
            libelle: "Nature",
            tous: "Évaluations",
            options: NATURES_TEST.map((n) => ({ valeur: n.valeur, libelle: n.libelle })),
            valeur: filtre.nature,
            minuscule: true,
          },
        ]}
        retenus={total}
        total={tout}
        unite={filtre.nature ? ["entraînement", "entraînements"] : ["test", "tests"]}
        plafond={tests.length > 0 && total > tests.length ? `· ${tests.length} sur cette page` : undefined}
      />

      {/* Question 184 (choix a) : sans ligne, ni tableau ni en-têtes — l'état vide à leur place. */}
      {tests.length === 0 ? (
        tout === 0 ? (
          <EtatVide phrase={ETATS_VIDES.tests} />
        ) : (
          <EtatVide phrase={ETATS_VIDES.testsFiltres} lien={{ href: adresse, texte: LIEN_TOUT_AFFICHER }} />
        )
      ) : (
      <div className="tableau-tests-cadre">
      <table className="tableau tableau-tests">
        <thead>
          <tr>
            <th>Date</th>
            <th>Agent</th>
            <th>Module</th>
            <th>Nature</th>
            <th>Score</th>
            <th>Verdict</th>
            <th>Étape</th>
          </tr>
        </thead>
        <tbody>
          {tests.map((t) => {
            const lien = t.rapport_id ? `/admin/rapports/${t.rapport_id}` : `/admin/personnel/${t.agent_id}`;
            return (
              <tr key={t.cle}>
                <td>
                  <Link href={lien}>{date(t.le)}</Link>
                </td>
                <td>
                  <Link href={`/admin/personnel/${t.agent_id}`}>
                    <code>{t.agent_identifiant}</code>
                  </Link>
                </td>
                <td>{t.module_titre.slice(0, 60)}</td>
                <td>{t.nature === "entrainement" ? "Entraînement" : "Évaluation"}</td>
                <td>{t.score === null ? "—" : `${t.score} %`}</td>
                <td>
                  {t.verdict ? (
                    <>
                      {LIBELLES_COURTS_VERDICT[t.verdict as Verdict] ?? t.verdict}{" "}
                      <span className="etiquette etiquette--neutre">{t.sorte_verdict}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  {t.etape ? (
                    t.rapport_id ? (
                      <Link href={lien}>
                        <span>
                          {LIBELLE_ETAPE[t.etape] ?? t.etape}
                          {t.numero ? <span className="legende"> · {t.numero}</span> : null}
                        </span>
                      </Link>
                    ) : (
                      LIBELLE_ETAPE[t.etape] ?? t.etape
                    )
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      )}

      {(curseur || suite) && (
        <nav className="pages-journal" aria-label="Pages des tests">
          {curseur ? <Link href={adresseFiltree(adresse, params)}>← Les plus récents</Link> : <span />}
          {suite ? <Link href={adresseFiltree(adresse, [...params, ["suite", ecrireCurseur(suite)]])}>Tests plus anciens →</Link> : null}
        </nav>
      )}
    </>
  );
}
