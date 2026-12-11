import Link from "next/link";
import { getSession } from "@/lib/auth";
import { conservationActive, miseEnService } from "@/lib/config";
import { CopierMention } from "@/components/CopierMention";
import { mentionDePreuve } from "@/lib/mention";
import { miseEnServiceDuRapport } from "@/lib/statut";
import { LIBELLES_COURTS_VERDICT } from "@/lib/decision";
import {
  LIBELLES_STATUT_RAPPORT,
  compterPurgeables,
  comptesParEtape,
  comptesRapports,
  modulesDesRapports,
  pageRapports,
  type LigneRapport,
} from "@/lib/rapports";
import { BarreFiltres } from "@/components/BarreFiltres";
import {
  ETAPES_RAPPORT,
  VERDICTS_RAPPORT,
  ecrireCurseur,
  lireCurseur,
  lireFiltreRapports,
} from "@/content/filtres-listes";
import { adresseFiltree } from "@/content/filtres";
import type { Verdict } from "@/lib/decision";
import { decisionEnregistree } from "@/lib/registre";
import { actionPurgerAvant } from "./actions";
import { getTousModulesAvecDeposes } from "@/content/store";
import { moduleOuvrable } from "../questions/commun";
import { LienModule } from "@/components/LienModule";
import { EtatVide } from "@/components/EtatVide";
import { ETATS_VIDES, LIEN_TOUT_AFFICHER } from "@/content/etats-vides";

export const dynamic = "force-dynamic";

const MESSAGES: Record<string, string> = {
  date: "Indiquez une date valide (AAAA-MM-JJ).",
  confirmation: "Recopiez le mot PURGER pour confirmer.",
};

export default async function Rapports({
  searchParams,
}: {
  /** Question 91 (lot 3) : recherche, étape, module, période et verdict, en plus de la purge (`avant`). */
  searchParams: Promise<{ ok?: string; n?: string; erreur?: string; avant?: string; [cle: string]: string | string[] | undefined }>;
}) {
  const p = await searchParams;
  if (!conservationActive()) {
    // Notice du mode sans conservation retirée, pour l'administration et le tutorat (questions 123 et 143).
    return (
      <>
        <section className="panneau-titre">
          <h1>Rapports d&apos;évaluation</h1>
          <p>La conservation des rapports n&apos;est pas activée.</p>
        </section>
      </>
    );
  }
  const [modulesRapports, session] = await Promise.all([modulesDesRapports(), getSession()]);
  const filtre = lireFiltreRapports(p, modulesRapports.map((m) => m.module_id));
  // Question 133 (choix b), pour l'administration et le tutorat (question 143, choix b) : la liste paginée, l'étape
  // fine et le verdict retenu filtrés dans la requête, sur tous les rapports. La même lecture pour les deux rôles :
  // `pageRapports` ne connaît pas la session, comme la liste des 300 qu'elle remplace (aucune restriction de rôle
  // ni de périmètre) ; seul l'accès à l'écran est gardé (`app/admin/layout.tsx`).
  const admin = session?.role === "admin";
  const curseur = lireCurseur(p.suite);
  const [lu, comptes, modules, parEtape] = await Promise.all([
    pageRapports(
      {
        moduleId: filtre.module || undefined,
        q: filtre.q || undefined,
        du: filtre.du || undefined,
        au: filtre.au || undefined,
        etape: filtre.etape || undefined,
        verdict: (filtre.verdict || undefined) as Verdict | undefined,
      },
      curseur,
    ),
    comptesRapports(),
    getTousModulesAvecDeposes(),
    // Combien à chaque étape, comme le disaient les boutons d'avant : la même lecture que la liste.
    comptesParEtape(),
  ]);
  const lus: LigneRapport[] = lu.rapports;
  // Le verdict retenu se lit sur la décision enregistrée ; la requête a déjà filtré l'étape fine et le verdict de la
  // même façon (`lib/verdict-sql.ts`).
  const rapports = lus.map((r) => ({ r, ...decisionEnregistree(r) }));
  const total = comptes.emis + comptes.vise_tuteur + comptes.clos + comptes.annule;
  // Pages : les filtres de l'adresse, sans le curseur ni les messages.
  const parametresPage: [string, string][] = (["q", "etape", "module", "du", "au", "verdict"] as const)
    .filter((k) => filtre[k] !== "")
    .map((k) => [k, filtre[k]]);
  const enService = miseEnService();
  const avant = p.avant && /^\d{4}-\d{2}-\d{2}$/.test(p.avant) ? p.avant : "";
  // Le compte de la purge ne se lit que pour l'administration, seule à la voir (question 143).
  const purgeables = avant && admin ? await compterPurgeables(new Date(`${avant}T00:00:00+02:00`)) : null;
  const message = p.ok === "purge"
    ? `${p.n ?? "0"} rapport${Number(p.n) > 1 ? "s" : ""} supprimé${Number(p.n) > 1 ? "s" : ""} définitivement ; les numéros sont au journal.`
    : p.erreur
      ? MESSAGES[p.erreur]
      : null;

  return (
    <>
      <section className="panneau-titre">
        <h1>Rapports d&apos;évaluation</h1>
        {/* Questions 123 et 143 : plus de notice, pour l'administration et le tutorat. */}
        <div className="actions" style={{ marginTop: 0 }}>
          <a href="/admin/rapports/registre.csv" className="bouton bouton--secondaire">Registre cumulatif (CSV)</a>
          <Link href="/admin/personnel" className="bouton bouton--secondaire">Personnel &amp; historique</Link>
        </div>
      </section>

      {message && (
        <p className={`encart ${p.ok ? "encart--ok" : "encart--attention"}`} role="status">{message}</p>
      )}

      {/* La barre de la banque (question 91, choix a, lot 3) : elle remplace les boutons de statut. */}
      <BarreFiltres
        adresse="/admin/rapports"
        recherche={{ valeur: filtre.q, placeholder: "Numéro ou identifiant d'agent" }}
        champs={[
          {
            nom: "etape",
            libelle: "Statut",
            options: ETAPES_RAPPORT.map((e) => ({ valeur: e.valeur, libelle: `${e.libelle} (${parEtape[e.valeur]})`, puce: e.libelle })),
            valeur: filtre.etape,
            minuscule: true,
          },
          {
            nom: "module",
            libelle: "Module",
            options: modulesRapports.map((m) => ({ valeur: m.module_id, libelle: `${m.titre.slice(0, 60)} (${m.n})`, puce: m.titre.slice(0, 60) })),
            valeur: filtre.module,
            large: true,
          },
        ]}
        plus={[
          { nom: "du", libelle: "Du", type: "jour", valeur: filtre.du },
          { nom: "au", libelle: "Au", type: "jour", valeur: filtre.au },
          {
            nom: "verdict",
            libelle: "Verdict",
            options: VERDICTS_RAPPORT.map((v) => ({ valeur: v, libelle: LIBELLES_COURTS_VERDICT[v].charAt(0).toUpperCase() + LIBELLES_COURTS_VERDICT[v].slice(1) })),
            valeur: filtre.verdict,
            minuscule: true,
          },
        ]}
        retenus={lu.total}
        total={total}
        unite={["rapport", "rapports"]}
        plafond={rapports.length > 0 && lu.total > rapports.length ? `· ${rapports.length} sur cette page` : undefined}
      />

      {/* Question 184 (choix a) : sans ligne, ni tableau ni en-têtes — l'état vide à leur place. */}
      {rapports.length === 0 ? (
        total === 0 ? (
          <EtatVide phrase={ETATS_VIDES.rapports} />
        ) : (
          <EtatVide phrase={ETATS_VIDES.rapportsFiltres} lien={{ href: "/admin/rapports", texte: LIEN_TOUT_AFFICHER }} />
        )
      ) : (
      <div className="tableau-tests-cadre">
      <table className="tableau tableau-rapports">
        <thead>
          <tr>
            <th>N°</th>
            <th>Émis le</th>
            <th>Agent</th>
            <th>Critère</th>
            <th>Résultat</th>
            <th>Statut</th>
            <th>Mention</th>
          </tr>
        </thead>
        <tbody>
          {rapports.map(({ r, decision, verdictFinal }) => {
            return (
              <tr key={r.id}>
                <td><Link href={`/admin/rapports/${r.id}`}>{r.numero}</Link></td>
                <td>{new Date(r.emis_le).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                <td><code>{r.agent_identifiant}</code></td>
                <td>
                  {r.critere_id ?? "—"}{" "}
                  <span className="legende">
                    <LienModule id={moduleOuvrable(modules, r.module_id)}>{r.module_titre.slice(0, 50)}</LienModule>
                  </span>
                </td>
                <td>
                  {decision.score} % · {LIBELLES_COURTS_VERDICT[verdictFinal]}
                  {r.arbitrage ? <span className="legende"> (arbitré)</span> : null}
                  {decision.verdictBrut === "indetermine" && !r.arbitrage && r.statut === "emis" ? <span className="legende"> — arbitrage attendu</span> : null}
                </td>
                <td><span className={`etiquette ${r.statut === "clos" || r.statut === "annule" ? "etiquette--neutre" : "etiquette--important"}`}>{LIBELLES_STATUT_RAPPORT[r.statut].split(" — ")[0]}</span></td>
                <td>
                  {(() => {
                    const m = mentionDePreuve(
                      {
                        numero: r.numero,
                        moduleTitre: r.module_titre,
                        emisLe: r.emis_le,
                        statut: r.statut,
                        score: decision.score,
                        verdict: LIBELLES_COURTS_VERDICT[verdictFinal],
                      },
                      // Statut scellé à l'émission (question 136), jamais celui du moment.
                      { miseEnService: miseEnServiceDuRapport(r.mise_en_service, r.emis_le, enService) },
                    );
                    return "texte" in m ? <CopierMention texte={m.texte} compact /> : <span className="legende">—</span>;
                  })()}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      )}

      {(curseur || lu.suite) && (
        <nav className="pages-journal" aria-label="Pages des rapports">
          {curseur ? <Link href={adresseFiltree("/admin/rapports", parametresPage)}>← Les plus récents</Link> : <span />}
          {lu.suite ? (
            <Link href={adresseFiltree("/admin/rapports", [...parametresPage, ["suite", ecrireCurseur(lu.suite)]])}>
              Rapports plus anciens →
            </Link>
          ) : null}
        </nav>
      )}

      {/* La purge reste à l'administration (question 143) ; l'action la revérifie côté serveur. */}
      {admin && (
        <section className="carte" style={{ marginTop: "1.5rem" }}>
          <h2 style={{ fontSize: "var(--taille-19)" }}>Purge manuelle</h2>
          <form method="get" action="/admin/rapports">
            <div className="rangee">
              <label className="champ">
                <span>Rapports émis avant le</span>
                <input type="date" name="avant" defaultValue={avant} required />
              </label>
            </div>
            <div className="actions">
              <button type="submit" className="bouton bouton--compact bouton--secondaire">Compter</button>
            </div>
          </form>
          {avant && purgeables !== null && (
            <form action={actionPurgerAvant} style={{ marginTop: "1rem" }}>
              <input type="hidden" name="avant" value={avant} />
              <p className="encart encart--attention" role="status">
                <strong>{purgeables}</strong> rapport{purgeables > 1 ? "s" : ""} clos ou annulé{purgeables > 1 ? "s" : ""} émis avant le{" "}
                {new Date(`${avant}T12:00:00`).toLocaleDateString("fr-FR")} {purgeables > 1 ? "seraient supprimés" : "serait supprimé"}.
                Téléchargez les paquets d&apos;archivage nécessaires avant.
              </p>
              <label className="champ">
                <span>Recopiez PURGER pour confirmer</span>
                <input type="text" name="confirmation" required maxLength={10} autoComplete="off" />
              </label>
              <div className="actions">
                <button type="submit" className="bouton bouton--secondaire" disabled={purgeables === 0}>
                  Supprimer définitivement
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </>
  );
}
