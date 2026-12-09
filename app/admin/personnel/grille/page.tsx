import Link from "next/link";
import { notFound } from "next/navigation";
import { sessionRequise } from "@/lib/auth";
import { conservationActive } from "@/lib/config";
import { agentsActifs, rapportsDeLaGrille, tracesDeLaGrille } from "@/lib/grille-db";
import { BarreFiltres } from "@/components/BarreFiltres";
import { OngletsPersonnel } from "@/components/OngletsPersonnel";
import { PastilleEtat } from "@/components/PastilleEtat";
import { getTousModulesAvecDeposes } from "@/content/store";
import { getReferentiel } from "@/content/referentiel-db";
import { listeBlocs } from "@/content/blocs-db";
import { lireChoix } from "@/content/filtres";
import { MENTION_GRILLE, casesGrille, modulesDeLaGrille, perimetreChoisi } from "@/content/grille-agents";
import { etiquetteModule } from "../../questions/commun";

export const dynamic = "force-dynamic";

/**
 * Grille agents × modules en pastilles (09/12/2026, question 118, choix a) :
 * une vue de Personnel à côté du Répertoire, réservée à l'administration — le
 * serveur la refuse au tutorat et au poste. Une ligne par agent actif, une
 * colonne par module de la filière ou du bloc choisi (l'un des deux est
 * obligatoire), la pastille d'état et son mot dans chaque case ; un clic ouvre
 * la fiche de l'agent. Les règles sont dans `content/grille-agents.ts`.
 */
export default async function Grille({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await sessionRequise("admin");
  if (!conservationActive()) notFound();
  const p = await searchParams;
  const [{ filieres }, blocs, tous] = await Promise.all([getReferentiel(), listeBlocs(), getTousModulesAvecDeposes()]);
  const filieresPostes = filieres.filter((f) => f.id !== "socle");
  const perimetre = {
    filiere: lireChoix(p.filiere, filieresPostes.map((f) => f.id)),
    bloc: lireChoix(p.bloc, blocs.map((b) => String(b.numero))),
  };
  const modules = modulesDeLaGrille(tous, perimetre);
  const ids = modules.map((m) => m.id);
  const [agents, traces, rapports] = perimetreChoisi(perimetre)
    ? await Promise.all([agentsActifs(), tracesDeLaGrille(ids), rapportsDeLaGrille(ids)])
    : [[], [], []];
  const cases = casesGrille(
    agents.map((a) => a.id),
    ids,
    traces,
    rapports,
  );
  const adresse = "/admin/personnel/grille";

  return (
    <>
      <p className="fil">
        <Link href="/admin/personnel">Personnel</Link> › Grille
      </p>
      <section className="panneau-titre">
        <h1>Grille agents × modules</h1>
        <p>
          <strong>{MENTION_GRILLE}</strong>
        </p>
      </section>
      <OngletsPersonnel courant={adresse} />

      <BarreFiltres
        adresse={adresse}
        champs={[
          {
            nom: "filiere",
            libelle: "Filière",
            tous: "Choisir",
            options: filieresPostes.map((f) => ({ valeur: f.id, libelle: f.libelle })),
            valeur: perimetre.filiere,
          },
          {
            nom: "bloc",
            libelle: "Bloc",
            tous: "Choisir",
            options: blocs.map((b) => ({ valeur: String(b.numero), libelle: `${b.numero} — ${b.titre.slice(0, 50)}`, puce: String(b.numero) })),
            valeur: perimetre.bloc,
            large: true,
          },
        ]}
        retenus={modules.length}
        total={tous.length}
        unite={["module", "modules"]}
      />

      {!perimetreChoisi(perimetre) ? (
        <p className="encart" role="status">
          Choisissez une filière ou un bloc.
        </p>
      ) : modules.length === 0 || agents.length === 0 ? (
        <p className="encart" role="status">
          {modules.length === 0 ? "Aucun module au programme sur ce périmètre." : "Aucun agent actif."}
        </p>
      ) : (
        <div className="carte grille-agents-cadre">
          <table className="tableau grille-agents">
            <thead>
              <tr>
                <th scope="col">Agent</th>
                {modules.map((m) => (
                  <th key={m.id} scope="col">
                    <span className="grille-agents-code">{etiquetteModule(m)}</span>
                    <span className="grille-agents-titre">{m.titre}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.id}>
                  <th scope="row">
                    <Link href={`/admin/personnel/${a.id}`}>
                      <code>{a.identifiant}</code>
                    </Link>
                  </th>
                  {modules.map((m) => {
                    const c = cases.get(a.id)?.get(m.id);
                    return (
                      <td key={m.id}>
                        {c ? (
                          <Link href={`/admin/personnel/${a.id}`} className="grille-agents-case">
                            <PastilleEtat pastille={c.pastille} />
                            <span className="lecture-seule">
                              {" "}— {a.identifiant}, {m.titre}
                            </span>
                          </Link>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
