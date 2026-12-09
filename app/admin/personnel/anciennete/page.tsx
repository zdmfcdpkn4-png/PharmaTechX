import Link from "next/link";
import { notFound } from "next/navigation";
import { sessionRequise } from "@/lib/auth";
import { conservationActive } from "@/lib/config";
import { anciennetesQuiz, SANS_FILTRE } from "@/lib/pilotage-db";
import { libelleAnciennete, quizAnciens } from "@/lib/pilotage";
import { maintien } from "@/content/habilitation";
import { getTousModulesAvecDeposes } from "@/content/store";
import { LienModule } from "@/components/LienModule";
import { OngletsPersonnel } from "@/components/OngletsPersonnel";
import { moduleOuvrable } from "../../questions/commun";

export const dynamic = "force-dynamic";

/**
 * Ancienneté des quiz validés, passée du Pilotage à Personnel pour
 * l'administration (09/12/2026, question 132, choix a) ; le Pilotage du
 * tutorat garde la sienne. Toujours lue sur les seuls rapports clos, et sans
 * échéance (question 49, choix b) : la phrase qui le dit reste à l'écran
 * (questions 49 et 123). Réservée à l'administration côté serveur.
 */
export default async function Anciennete() {
  await sessionRequise("admin");
  if (!conservationActive()) notFound();
  const [anciennetes, modules] = await Promise.all([anciennetesQuiz(SANS_FILTRE), getTousModulesAvecDeposes()]);
  const depasses = quizAnciens(anciennetes, maintien.periodiciteMois);
  const adresse = "/admin/personnel/anciennete";

  return (
    <>
      <p className="fil">
        <Link href="/admin/personnel">Personnel</Link> › Ancienneté
      </p>
      <section className="panneau-titre">
        <h1>Ancienneté des quiz validés</h1>
      </section>
      <OngletsPersonnel courant={adresse} />

      <section className="carte" id="anciennete">
        <div className="section-titre">
          <h2>Dernier rapport clos, par agent et par module</h2>
          <span className="compte">
            {depasses.length} de plus de {maintien.periodiciteMois} mois
          </span>
        </div>
        <p className="legende">
          <strong>Aucune échéance n&apos;est prononcée ici</strong> : les deux ans courent depuis l&apos;habilitation
          prononcée par le pharmacien — étape 5, hors du site. Ce tableau dit depuis combien de temps le quiz a été
          validé, rien de plus.
        </p>
        {anciennetes.length === 0 ? (
          <p className="legende">Aucun quiz validé.</p>
        ) : (
          <ul className="liste-nue">
            {[...anciennetes]
              .sort((a, b) => b.mois - a.mois)
              .map((l) => (
                <li key={`${l.agent_identifiant}-${l.module_id}`} className="ligne-attente">
                  <span className={`etiquette ${l.mois >= maintien.periodiciteMois ? "etiquette--important" : "etiquette--neutre"}`}>
                    {libelleAnciennete(l.mois)}
                  </span>
                  <code>{l.agent_identifiant}</code>
                  <span className="legende">
                    <LienModule id={moduleOuvrable(modules, l.module_id)}>{l.module_titre}</LienModule>
                  </span>
                  <span className="legende" style={{ marginLeft: "auto" }}>
                    {l.critere_id ?? "—"} · validé le {l.dernier_le.slice(0, 10)}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </section>
    </>
  );
}
