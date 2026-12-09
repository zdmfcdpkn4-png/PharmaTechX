import type { Metadata } from "next";
import Link from "next/link";
import { lireBareme } from "@/lib/bareme-db";
import { lireNomsNiveaux } from "@/lib/niveaux-questions-db";
import { libellesDe } from "@/content/niveaux-questions";
import {
  libelleCaches,
  libelleOrdre,
  libelleQim,
  libelleSchema,
  libelleTrous,
  resumeBareme,
  type Bareme,
} from "@/content/bareme";
import {
  arbitrageEnAttente,
  criteres,
  etapes,
  maintien,
  niveaux as niveauxFiche,
  parMetier,
} from "@/content/habilitation";
import { getReferentiel } from "@/content/referentiel-db";
import { listeBlocs, modulesDeposesParBloc } from "@/content/blocs-db";
import { LienModule } from "@/components/LienModule";
import { PastilleEtat } from "@/components/PastilleEtat";
import { getSession } from "@/lib/auth";
import { baseConfiguree } from "@/lib/db";
import { vueDeLAgent } from "@/lib/profil-impose";
import { BarreFiltres } from "@/components/BarreFiltres";
import { critereProgrammeRetenu, lireFiltreProgrammeComplet } from "@/content/filtres-listes";

// Le barème est lu à chaque requête : la page annonce les règles en vigueur,
// jamais celles figées à la construction. Les deux questions sur les données
// ont rejoint l'onglet RGPD le 22/09/2026.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Repères — Formation et habilitation",
};

const LIEUX: Record<string, { texte: string; classe: string }> = {
  site: { texte: "Dans ce site", classe: "etiquette etiquette--role" },
  terrain: { texte: "Au poste", classe: "etiquette etiquette--role" },
  pharmacien: {
    texte: "Pharmacien",
    classe: "etiquette etiquette--role",
  },
};

/** Les formats d'évaluation et leur barème en vigueur, annoncés avant toute question. */
const formats = (b: Bareme) => [
  {
    titre: "QCM — une seule réponse",
    regle: "1 point si la réponse est exacte, 0 sinon.",
  },
  {
    titre: "QCM — plusieurs réponses",
    regle:
      "Tout ou rien : l'ensemble coché doit être exactement l'ensemble attendu.",
  },
  {
    titre: "QIM — barème à la discordance",
    regle: libelleQim(b),
  },
  {
    titre: "Schéma à compléter",
    regle: libelleSchema(b),
  },
  {
    titre: "Schéma à découvrir — avec le tuteur",
    regle: `Rien à écrire : on dit ce que cache chaque numéro, puis on lève le cache. En évaluation, le tuteur assis à côté juge chaque réponse et confirme par son propre code ; en entraînement, on se juge soi-même. Barème du schéma : ${libelleCaches(b)}`,
  },
  {
    titre: "Séquence à ordonner",
    regle: libelleOrdre(b),
  },
  {
    titre: "Texte à trous",
    regle: libelleTrous(b),
  },
  {
    titre: "Mise en situation",
    regle:
      "Une vignette décrit un cas réel de l'unité ; plusieurs questions s'y rapportent et sont tirées ensemble.",
  },
  {
    titre: "Question éliminatoire",
    regle:
      "Une erreur ou une absence de réponse rend le critère non acquis, quel que soit le score global. Toujours incluse dans le tirage.",
  },
  {
    titre: "Correction sourcée",
    regle:
      "Chaque question corrigée affiche sa justification et la source réglementaire sur laquelle elle s'appuie.",
  },
];

const questionsFrequentes = [
  {
    q: "Si je valide le module, suis-je habilité ?",
    r: "Non. Ce site couvre les étapes 1 et 2 sur 6. L'habilitation est prononcée par le pharmacien responsable après le compagnonnage et l'évaluation pratique au poste, au vu des preuves réunies.",
  },
  {
    q: "Quelle différence entre évaluation et entraînement ?",
    r: "L'entraînement corrige chaque question dès la réponse, avec sa justification et sa source, et n'est ni enregistré ni comptabilisé. L'évaluation corrige à la fin et produit le résultat porté au rapport.",
  },
  {
    q: "Que se passe-t-il si je rate une question éliminatoire ?",
    r: "Le critère est non acquis, même si le reste est juste. Ces questions portent sur la sécurité de l'opérateur ou l'intégrité de la préparation : il n'y a pas de compensation possible.",
  },
  {
    q: "Puis-je refaire une évaluation ?",
    r: "Oui, autant de fois que vous le souhaitez, avec un nouveau tirage à chaque fois. Rien n'est comptabilisé : l'outil sert à apprendre, pas à sanctionner.",
  },
  {
    q: "Pourquoi certains critères sont-ils marqués « à rédiger » ?",
    r: "Les 53 critères de la fiche d'habilitation sont tous référencés, mais deux modules seulement sont écrits à ce jour. Les autres apparaissent pour que le programme complet soit visible ; les tuteurs peuvent déjà y déposer des questions.",
  },
];

export default async function Reperes({
  searchParams,
}: {
  /** Question 91 (lot 3) : recherche, bloc et obligatoires du programme complet. */
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Niveaux du référentiel servi, comme sur les autres écrans : un niveau
  // déposé ou corrigé au Référentiel doit s'y lire aussi (23/09/2026).
  // Blocs servis (question 81) : un bloc corrigé ou ajouté se lit ici aussi,
  // avec ses modules hors fiche publiés.
  const [bareme, { niveaux }, blocs, horsFiche, nomsNiveaux, session] = await Promise.all([
    lireBareme(),
    getReferentiel(),
    listeBlocs(),
    modulesDeposesParBloc(),
    lireNomsNiveaux(),
    getSession(),
  ]);
  // Question 101 (choix b) : pour un code de poste, le programme complet reste lisible, sans liens — un
  // module hors de son programme lui est fermé. Le mode test le lit de même, dans la vue de l'agent (question
  // 142) : présentation seule, les pages des modules lui restent ouvertes comme avant.
  const sansLiens = vueDeLAgent(session, baseConfiguree());
  const obligatoires = criteres.filter((x) => x.obligatoire).length;
  // Filtres du programme complet (question 91, choix a, lot 3) : un code ou un mot, un bloc, les
  // obligatoires. Un bloc sans critère retenu disparaît ; les blocs restent repliés, comme l'arbre de la banque.
  const filtrePrg = lireFiltreProgrammeComplet(await searchParams, blocs.map((b) => b.numero));
  const critereRetenu = (x: (typeof criteres)[number]) =>
    critereProgrammeRetenu({ code: x.id, libelle: x.libelle, sousSection: x.sousSection, bloc: x.bloc, obligatoire: x.obligatoire }, filtrePrg);
  const horsFicheRetenu = (titre: string, bloc: number) =>
    critereProgrammeRetenu({ code: "", libelle: titre, sousSection: null, bloc, obligatoire: false }, filtrePrg);
  const horsFichePublies = blocs.flatMap((b) => (horsFiche[b.numero] ?? []).filter((m) => m.statut === "publie").map((m) => ({ m, bloc: b.numero })));
  const totalPrg = criteres.length + horsFichePublies.length;
  const retenusPrg = criteres.filter(critereRetenu).length + horsFichePublies.filter((x) => horsFicheRetenu(x.m.titre, x.bloc)).length;
  const deLaFiche = new Map(niveauxFiche.map((n) => [String(n.code), n]));
  // Ce qui ne se lit plus tel que dans la fiche est dit : cette section cite le chapitre III.
  const ecartFiche = (n: (typeof niveaux)[number]): string | null => {
    const f = deLaFiche.get(String(n.code));
    if (!f) return "Ajouté par l'unité";
    return f.libelle !== n.libelle || f.condition !== n.condition ? "Modifié par l'unité" : null;
  };
  const groupesNiveaux = parMetier(niveaux, (n) => n.metier);

  return (
    <>
      <section className="panneau-titre">
        <p className="sur-titre">Repères</p>
        <h1>Comment l&apos;habilitation se conduit, et comment elle s&apos;évalue</h1>
        <p style={{ fontSize: "var(--taille-16)", maxWidth: "58ch" }}>
          Le dispositif, le barème, le programme, les niveaux et les questions fréquentes.{" "}
          <strong>Valider un module à l&apos;écran ne vaut pas habilitation</strong> : les étapes 3 à 6 se font au poste
          et devant le pharmacien.
        </p>
        <div className="actions" style={{ marginTop: 0 }}>
          {/* Pour l'agent, ses modules sont sur l'accueil (question 127). */}
          <Link href={sansLiens ? "/accueil" : "/#modules"} className="bouton">
            Revenir à mes modules
          </Link>
        </div>
      </section>

      {/* ───────────────────────────────────────────────── le dispositif */}
      <section id="dispositif" className="section">
        <h2>Le dispositif</h2>
        <p className="section-intro">
          Ce site couvre les deux premières étapes. Les quatre suivantes se
          déroulent au poste de travail et devant le pharmacien responsable :{" "}
          <strong>un module validé à l&apos;écran ne vaut pas habilitation</strong>.
        </p>
        <ol className="etapes">
          {etapes.map((e) => (
            <li key={e.numero} className="carte">
              <div className="etape-tete">
                <span className="etape-num">{e.numero}</span>
                <h3>{e.titre}</h3>
                <span className={LIEUX[e.lieu].classe}>
                  {LIEUX[e.lieu].texte}
                </span>
              </div>
              <p style={{ marginBottom: ".375rem" }}>{e.description}</p>
              <p className="etape-preuve">Preuve attendue : {e.preuve}</p>
            </li>
          ))}
        </ol>
        <p className="encart">
          <strong>Maintien de l&apos;habilitation.</strong>{" "}
          {maintien.activiteMinimale} Réévaluation tous les{" "}
          {maintien.periodiciteMois / 12} ans. {maintien.reserve}
        </p>
      </section>

      {/* ────────────────────────────────────────────────── l'évaluation */}
      <section id="evaluation" className="section">
        <h2>L&apos;évaluation</h2>
        <p className="section-intro">
          Chaque format a son barème, réglé par l&apos;administrateur. Ils sont
          annoncés ici pour qu&apos;aucune règle de notation ne soit découverte
          en cours d&apos;épreuve.
        </p>
        <div className="grille">
          {formats(bareme).map((f) => (
            <article key={f.titre} className="carte">
              <h3 style={{ fontSize: "var(--taille-16)" }}>{f.titre}</h3>
              <p className="legende" style={{ marginBottom: 0 }}>
                {f.regle}
              </p>
            </article>
          ))}
        </div>
        <p className="legende" style={{ marginTop: ".75rem" }}>
          {resumeBareme(bareme, libellesDe(nomsNiveaux)).slice(5).join(" ")}
        </p>
      </section>

      {/* ──────────────────────────────── programme complet, par bloc */}
      <section id="programme" className="section">
        <h2>Programme complet</h2>
        <p className="section-intro">
          {criteres.length} critères, dont {obligatoires} obligatoires, repris
          sans réécriture de la fiche d&apos;habilitation préparateur de
          l&apos;unité. Deux points y restent en attente d&apos;arbitrage
          pharmacien : {arbitrageEnAttente.marquageObligatoire}{" "}
          {arbitrageEnAttente.correspondanceBlocsNiveaux}
        </p>
        <BarreFiltres
          adresse="/reperes"
          ancre="programme"
          recherche={{ valeur: filtrePrg.q, placeholder: "Code ou mot d'un critère" }}
          champs={[
            {
              nom: "bloc",
              libelle: "Bloc",
              options: blocs.map((b) => ({ valeur: String(b.numero), libelle: `${b.numero} — ${b.titre.slice(0, 50)}`, puce: String(b.numero) })),
              valeur: filtrePrg.bloc,
              large: true,
            },
            {
              nom: "obligatoires",
              libelle: "Obligatoires",
              tous: "Tous les critères",
              options: [{ valeur: "1", libelle: "Obligatoires seulement", puce: "seulement" }],
              valeur: filtrePrg.obligatoires,
            },
          ]}
          retenus={retenusPrg}
          total={totalPrg}
          unite={["critère ou module", "critères ou modules"]}
        />
        {retenusPrg === 0 && <p className="legende">Aucun critère ne correspond à ces filtres.</p>}
        {blocs.map((b) => {
          const items = criteres.filter((x) => x.bloc === b.numero && critereRetenu(x));
          const publies = (horsFiche[b.numero] ?? []).filter((m) => m.statut === "publie" && horsFicheRetenu(m.titre, b.numero));
          if (items.length === 0 && publies.length === 0) return null;
          return (
            <details key={b.numero} className="bloc">
              <summary>
                Bloc {b.numero} — {b.titre}
                <span
                  className="etiquette etiquette--neutre"
                  style={{ marginLeft: ".5rem" }}
                >
                  {items.length} critère{items.length > 1 ? "s" : ""}
                  {publies.length > 0 ? ` · ${publies.length} hors fiche` : ""}
                </span>
              </summary>
              <div className="contenu-bloc">
                {b.reference && (
                  <p className="legende" style={{ margin: "0 0 .5rem" }}>
                    Réf. : {b.reference}
                  </p>
                )}
                {publies.map((m) => (
                  <div key={m.id} className="ligne-critere">
                    <span className="code">—</span>
                    <span className="libelle">
                      <LienModule id={sansLiens ? null : m.id}>{m.titre}</LienModule>
                    </span>
                    <span className="etiquette etiquette--neutre">hors fiche</span>
                  </div>
                ))}
                {items.map((x) => (
                  <div key={x.id} className="ligne-critere">
                    <span className="code">{x.id}</span>
                    <span className="libelle">
                      {/* Un critère rédigé ouvre son module (tâche 69) ; « À rédiger » reste du texte. */}
                      <LienModule id={sansLiens ? null : x.moduleId}>{x.libelle}</LienModule>
                      {x.sousSection ? ` — ${x.sousSection}` : ""}
                    </span>
                    <span className="etiquette etiquette--neutre">
                      {x.niveau}
                    </span>
                    {x.obligatoire && (
                      <span className="obligatoire">Obligatoire</span>
                    )}
                    {/* État du module : la pastille commune (question 137, choix a). */}
                    {!x.moduleId && <PastilleEtat pastille={{ etat: "a-rediger", detail: "" }} />}
                  </div>
                ))}
              </div>
            </details>
          );
        })}
      </section>

      {/* ───────────────────────────────────── conditions des niveaux */}
      <section id="niveaux" className="section">
        <h2>Conditions d&apos;obtention des niveaux</h2>
        <p className="section-intro">
          Chapitre III de la fiche d&apos;habilitation
          {niveaux.some((n) => ecartFiche(n))
            ? ", complété ou corrigé par l'unité : ce qui ne vient pas de la fiche est signalé."
            : "."}
        </p>
        {/* Un intitulé par métier dès qu'un autre que le préparateur a des
            niveaux (question 53, choix b) : leurs codes ne se comparent pas. */}
        {groupesNiveaux.map(({ metier, liste }) => (
          <div key={metier.id}>
            {groupesNiveaux.length > 1 && (
              <h3 style={{ fontSize: "var(--taille-16)", margin: "1rem 0 .5rem" }}>{metier.libelle}</h3>
            )}
            <ul className="liste-nue">
              {liste.map((n) => {
                const ecart = ecartFiche(n);
                return (
                  <li key={n.code} className="carte">
                    <span className="etiquette etiquette--code">{n.code}</span>{" "}
                    <strong>{n.libelle}</strong>
                    {ecart && (
                      <>
                        {" "}
                        <span className="etiquette etiquette--neutre">{ecart}</span>
                      </>
                    )}
                    {n.condition && (
                      <p className="legende" style={{ margin: ".375rem 0 0" }}>
                        {n.condition}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>

      {/* ────────────────────────────────────────────────────── questions */}
      <section id="questions" className="section">
        <h2>Questions</h2>
        <div style={{ display: "grid", gap: ".5rem" }}>
          {questionsFrequentes.map((x) => (
            <details key={x.q} className="bloc">
              <summary>{x.q}</summary>
              <div className="contenu-bloc">
                <p style={{ marginBottom: 0 }}>{x.r}</p>
              </div>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
