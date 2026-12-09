import Link from "next/link";
import { Fragment } from "react";
import { BarreFiltres } from "@/components/BarreFiltres";
import { LienModule } from "@/components/LienModule";
import { getSession } from "@/lib/auth";
import { conservationActive } from "@/lib/config";
import { getReferentiel } from "@/content/referentiel-db";
import { getTousModulesAvecDeposes } from "@/content/store";
import { criteres, maintien } from "@/content/habilitation";
import { listeBlocs } from "@/content/blocs-db";
import { compterSignalementsOuverts, totauxQuestions } from "@/content/banque-db";
import { LIBELLES_ATTENTE, PERIODES, attenteDe, classerCriteres, libelleAnciennete, moisContinus, part, questionsDifficiles, quizAnciens, tranchesScores } from "@/lib/pilotage";
import {
  anciennetesQuiz,
  bilanParCritere,
  comptesPilotage,
  effectifAgents,
  questionsManquees,
  rapportsEnAttente,
  scoresPilotage,
  serieMensuelle,
  type FiltrePilotage,
} from "@/lib/pilotage-db";
import { comptesParEtape } from "@/lib/rapports";
import { ETAPES_RAPPORT, type EtapeRapport } from "@/content/filtres-listes";
import { adresseFiltree } from "@/content/filtres";
import {
  AnneauVerdicts,
  BarreVerdicts,
  Cartouche,
  CourbeMensuelle,
  HistogrammeScores,
  LegendeVerdicts,
  TONS_VERDICT,
} from "@/components/Graphiques";

export const dynamic = "force-dynamic";

/**
 * Tableau de bord de pilotage — tuteurs et administrateurs.
 *
 * Il répond à trois questions, dans cet ordre : où en est-on, qu'est-ce qui
 * attend quelqu'un, et où ça coince. Le classement par critère est donc
 * croissant : le plus bas taux d'acquis en tête, puisque c'est là qu'il y a
 * quelque chose à faire.
 *
 * Tous les blocs se filtrent ensemble (filière, niveau, bloc de compétence,
 * module, période) : un indicateur et son graphique portent toujours sur le
 * même périmètre, affiché en clair au-dessus.
 *
 * Aucun nom n'y paraît : les rapports sont rattachés à un identifiant d'agent
 * (question 6, choix a), et la correspondance se tient hors du site.
 *
 * Pilotage resserré pour l'administration (09/12/2026, question 132, choix
 * a) : chiffres-clés, verdicts, évolution, répartition des scores et
 * classement par critère gardés ; « Questions les plus manquées » renvoie aux
 * Statistiques ; la liste « En attente d'un acte » devient des liens chiffrés
 * vers Rapports filtré ; l'ancienneté des quiz passe dans Personnel. Ses
 * notices sont retirées (question 123). Le tutorat garde son Pilotage.
 */

/** Étapes en attente d'un acte, dans l'ordre du circuit. */
const ETAPES_EN_ATTENTE: EtapeRapport[] = ["a_arbitrer", "a_viser_tuteur", "a_viser_pharmacien"];

export default async function Pilotage({
  searchParams,
}: {
  searchParams: Promise<{ filiere?: string; niveau?: string; bloc?: string; module?: string; periode?: string }>;
}) {
  const p = await searchParams;
  const session = await getSession();
  const [{ filieres, niveaux }, modules, totalBanque, signalements, blocs] = await Promise.all([
    getReferentiel(),
    getTousModulesAvecDeposes({ publiesSeulement: false }),
    // Chaque question une fois, même posée dans plusieurs modules (question 74).
    totauxQuestions().catch(() => ({ valides: 0, aVerifier: 0 })),
    compterSignalementsOuverts().catch(() => 0),
    listeBlocs(),
  ]);

  const filiere = filieres.some((f) => f.id === p.filiere) ? p.filiere! : "";
  const niveau = niveaux.some((n) => n.code === p.niveau) ? p.niveau! : "";
  const bloc = blocs.some((b) => String(b.numero) === p.bloc) ? Number(p.bloc) : null;
  const moduleId = modules.some((m) => m.id === p.module) ? p.module! : "";
  const periode = PERIODES.find((x) => x.cle === p.periode) ?? PERIODES[3];

  // Filière et niveau portent sur le module, pas sur le rapport : un module de
  // tronc commun concerne toutes les filières, un module sans niveau tous les
  // niveaux. La résolution se fait ici, sur la liste fusionnée code + base.
  const retenus = modules.filter(
    (m) =>
      (!filiere || m.affectation === "tronc-commun" || m.postes.includes(filiere)) &&
      (!niveau || m.niveaux.length === 0 || (m.niveaux as string[]).includes(niveau)),
  );
  const filtre: FiltrePilotage = {
    modules: moduleId ? [moduleId] : filiere || niveau ? retenus.map((m) => m.id) : null,
    criteres: bloc === null ? null : criteres.filter((c) => c.bloc === bloc).map((c) => c.id),
    depuis: periode.jours === null ? null : new Date(Date.now() - periode.jours * 86_400_000).toISOString(),
  };

  const conservation = conservationActive();
  const admin = session?.role === "admin";
  // Liens chiffrés de l'administration (question 132) : chacun mène à Rapports sous l'étape, et sous le module et
  // le début de la période s'ils sont choisis — filière, niveau et bloc n'y ont pas de filtre — ; son nombre est
  // celui que cette liste montre.
  const duRapports = filtre.depuis
    ? new Date(filtre.depuis).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })
    : undefined;
  const [comptes, parCritere, serie, scores, manquees, attentes, effectif, anciennetes, parEtape] = conservation
    ? await Promise.all([
        comptesPilotage(filtre),
        bilanParCritere(filtre),
        serieMensuelle(filtre),
        scoresPilotage(filtre),
        admin ? Promise.resolve([]) : questionsManquees(filtre),
        rapportsEnAttente(filtre),
        effectifAgents(),
        admin ? Promise.resolve([]) : anciennetesQuiz(filtre),
        admin ? comptesParEtape({ moduleId: moduleId || undefined, du: duRapports }) : Promise.resolve(null),
      ])
    : [null, [], [], [], [], [], { actifs: 0, total: 0 }, [], null];
  // Question 49, choix b : l'ancienneté du dernier quiz validé, jamais une échéance.
  const depasses = quizAnciens(anciennetes, maintien.periodiciteMois);

  const publies = modules.filter((m) => m.origine !== "base" || m.statut === "publie");
  const { couverts } = classerCriteres(parCritere);
  const difficiles = questionsDifficiles(manquees);
  // Seuil le plus courant parmi les modules retenus : repère de lecture de
  // l'histogramme, pas une règle — chaque rapport a scellé le sien.
  const seuils = (moduleId ? modules.filter((m) => m.id === moduleId) : retenus).map((m) => m.seuilReussite);
  const seuilRepere = seuils.length > 0 ? seuils.sort((a, b) => seuils.filter((s) => s === a).length - seuils.filter((s) => s === b).length)[seuils.length - 1] : null;
  const titreModule = moduleId ? modules.find((m) => m.id === moduleId)?.titre : null;
  // Un module encore connu s'ouvre depuis la ligne qui le cite (tâche 69).
  const ouvrable = (id: string) => (modules.some((m) => m.id === id) ? id : null);
  const perimetre = [
    filiere ? filieres.find((f) => f.id === filiere)?.libelle : null,
    niveau ? `niveau ${niveaux.find((n) => n.code === niveau)?.libelle ?? niveau}` : null,
    bloc !== null ? `bloc ${bloc}` : null,
    titreModule && moduleId ? <LienModule id={moduleId}>{titreModule}</LienModule> : null,
    periode.libelle.toLowerCase(),
  ].filter(Boolean);
  // Modules que lit le tableau, pour le compte de la barre : le module choisi l'emporte sur filière et niveau,
  // le bloc retient ceux dont le critère en relève, comme la lecture des rapports.
  const dansPerimetre = (moduleId ? modules.filter((m) => m.id === moduleId) : retenus).filter(
    (m) => filtre.criteres === null || filtre.criteres.includes(String(m.critereId)),
  );

  return (
    <>
      <section className="panneau-titre">
        <h1>Pilotage des résultats</h1>
        {!admin && (
          <p>
            Où en est l&apos;unité, ce qui attend une signature, où les résultats accrochent, sans aucun nom.
            {conservation && (
              <>
                {" "}
                La réussite au premier essai, question par question, est aux{" "}
                <Link href="/admin/statistiques">Statistiques</Link>.
              </>
            )}
          </p>
        )}
      </section>

      {/* La barre de la banque (question 91, choix a, lot 3) ; le périmètre en clair dessous. */}
      <BarreFiltres
        adresse="/admin/pilotage"
        classe="filtres-pilotage"
        champs={[
          {
            nom: "filiere",
            libelle: "Filière",
            tous: "Toutes",
            options: filieres.map((f) => ({ valeur: f.id, libelle: f.libelle })),
            valeur: filiere,
          },
          {
            nom: "niveau",
            libelle: "Niveau",
            options: niveaux.map((n) => ({ valeur: n.code, libelle: n.libelle })),
            valeur: niveau,
          },
          {
            nom: "bloc",
            libelle: "Bloc",
            options: blocs.map((b) => ({ valeur: String(b.numero), libelle: `${b.numero} — ${b.titre.slice(0, 50)}`, puce: String(b.numero) })),
            valeur: bloc === null ? "" : String(bloc),
            large: true,
          },
        ]}
        plus={[
          {
            nom: "module",
            libelle: "Module",
            options: modules.map((m) => ({ valeur: m.id, libelle: m.titre })),
            valeur: moduleId,
          },
          {
            nom: "periode",
            libelle: "Période",
            tous: "Depuis le début",
            options: PERIODES.filter((x) => x.jours !== null).map((x) => ({ valeur: x.cle, libelle: x.libelle })),
            valeur: periode.jours === null ? "" : periode.cle,
          },
        ]}
        retenus={dansPerimetre.length}
        total={modules.length}
        unite={["module", "modules"]}
      >
        <p className="legende" style={{ margin: 0 }}>
          Périmètre :{" "}
          {perimetre.map((x, i) => (
            <Fragment key={i}>
              {i > 0 ? " · " : ""}
              {x}
            </Fragment>
          ))}
          {/* Venu de l'introduction (question 91) : ce que lit le tableau, sous le choix du périmètre. */}
          {conservation && !admin && ". Lu sur les rapports émis, d'ordinaire l'essai qui réussit."}
        </p>
      </BarreFiltres>

      <div className="grille-cartouches">
        <Cartouche valeur={publies.length} libelle="Modules au programme" precision={`${modules.length} au total`} />
        <Cartouche
          valeur={totalBanque.valides}
          libelle="Questions validées"
          precision={totalBanque.aVerifier > 0 ? `${totalBanque.aVerifier} à vérifier` : "rien en attente"}
        />
        <Cartouche
          valeur={signalements}
          libelle="Signalements ouverts"
          ton={signalements > 0 ? "var(--alerte)" : undefined}
          precision={signalements > 0 ? "ils verrouillent les visas" : "aucun verrou"}
        />
        {conservation && comptes && (
          <>
            <Cartouche valeur={comptes.n} libelle="Rapports au périmètre" precision={`${comptes.clos} clos`} />
            <Cartouche
              valeur={comptes.n > 0 ? part(comptes.acquis, comptes.n) : "—"}
              unite={comptes.n > 0 ? " %" : undefined}
              libelle="Critères acquis"
              ton={TONS_VERDICT.acquis}
              precision={`${comptes.acquis} sur ${comptes.n}`}
            />
            <Cartouche
              valeur={comptes.score_moyen ?? "—"}
              unite={comptes.score_moyen === null ? undefined : " %"}
              libelle="Score moyen"
              precision={`${comptes.agents} agent${comptes.agents > 1 ? "s" : ""} évalué${comptes.agents > 1 ? "s" : ""}`}
            />
            <Cartouche
              valeur={effectif.actifs}
              libelle="Agents au répertoire"
              precision={
                effectif.total > effectif.actifs
                  ? `${effectif.total - effectif.actifs} identifiant(s) clos`
                  : "aucun identifiant clos"
              }
            />
            <Cartouche
              valeur={attentes.length}
              libelle="En attente d'un acte"
              ton={attentes.length > 0 ? "var(--alerte)" : undefined}
              precision={attentes.length > 0 ? "arbitrage ou visa" : "rien ne bloque"}
            />
          </>
        )}
      </div>

      {!conservation ? (
        admin ? null : (
        <p className="encart encart--attention">
          <strong>Les résultats ne sont pas enregistrés.</strong> Avec{" "}
          <code>CONSERVATION_RAPPORTS=aucune</code>, le rapport est construit sur le poste de
          l&apos;apprenant et rien n&apos;entre en base : ni rapport, ni visa, ni identifiant
          d&apos;agent. Ce tableau de bord ne montre donc que l&apos;état de la banque. Passer la
          variable à <code>pseudonyme</code> ouvre tout le reste — voir <code>docs/RGPD.md</code>.
        </p>
        )
      ) : (
        <>
          <div className="duo-graphiques">
            <section className="carte">
              <h2>Verdicts</h2>
              <AnneauVerdicts r={comptes!} />
              <LegendeVerdicts r={comptes!} />
              <p className="legende" style={{ margin: 0 }}>
                Verdict retenu : celui de l&apos;arbitrage du tuteur quand le verdict brut était
                indéterminé, sinon le verdict brut.
              </p>
            </section>
            <section className="carte">
              <h2>Évolution mensuelle</h2>
              <CourbeMensuelle points={moisContinus(serie)} />
            </section>
          </div>

          <section className="carte">
            <h2>Répartition des scores</h2>
            <HistogrammeScores tranches={tranchesScores(scores)} seuil={seuilRepere} />
          </section>

          <section className="carte">
            <div className="section-titre">
              <h2>Par critère — le plus bas d&apos;abord</h2>
              <span className="compte">{couverts.length} critère(s) évalué(s)</span>
            </div>
            {couverts.length === 0 ? (
              <p className="legende">Aucun rapport sur ce périmètre.</p>
            ) : (
              <ul className="liste-nue liste-criteres">
                {couverts.map((c) => (
                  <li key={c.cle}>
                    <div className="etape-tete">
                      {c.critere_id && <span className="etiquette etiquette--code">{c.critere_id}</span>}
                      <Link href={`/admin/pilotage?module=${encodeURIComponent(c.cle)}`}>{c.libelle}</Link>
                      <span className="legende" style={{ marginLeft: "auto" }}>
                        {c.taux} % acquis · {c.n} rapport{c.n > 1 ? "s" : ""}
                        {c.score_moyen !== null ? ` · score moyen ${c.score_moyen} %` : ""}
                        {c.module_id && (
                          <>
                            {" · "}
                            <Link href={`/admin/statistiques/${encodeURIComponent(c.module_id)}`}>Analyse</Link>
                          </>
                        )}
                      </span>
                    </div>
                    <BarreVerdicts r={c} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {admin ? (
            <>
              {/* Question 132 : les questions les plus manquées sont lues aux Statistiques, sur tous les essais. */}
              <p className="liens-renvoi">
                <Link href="/admin/statistiques">Questions les plus manquées : les Statistiques</Link>
              </p>
              <section className="carte">
                <div className="section-titre">
                  <h2>En attente d&apos;un acte</h2>
                  <span className="compte">{attentes.length} rapport(s)</span>
                </div>
                <ul className="liens-attente">
                  {ETAPES_EN_ATTENTE.map((e) => {
                    const n = parEtape?.[e] ?? 0;
                    const libelle = ETAPES_RAPPORT.find((x) => x.valeur === e)?.libelle.toLowerCase() ?? e;
                    const params: [string, string][] = [["etape", e]];
                    if (moduleId) params.push(["module", moduleId]);
                    if (duRapports) params.push(["du", duRapports]);
                    return (
                      <li key={e}>
                        <Link href={adresseFiltree("/admin/rapports", params)}>
                          {n} {libelle}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </>
          ) : (
            <>
            <section className="carte">
              <div className="section-titre">
                <h2>Questions les plus manquées</h2>
                <span className="compte">{difficiles.length} question(s)</span>
              </div>
              <p className="legende">
                Posées au moins 5 fois, réussies 60 % du temps ou moins. Conventions de lecture, pas
                des normes : en dessous de cinq passages, un taux ne veut rien dire. Une question
                massivement manquée interroge autant la formation que la question elle-même.
              </p>
              {difficiles.length === 0 ? (
                <p className="legende">Aucune question ne ressort sur ce périmètre.</p>
              ) : (
                <ul className="liste-nue liste-questions-dures">
                  {difficiles.map((q) => (
                    <li key={q.question_id}>
                      <div className="etape-tete">
                        <span className="etiquette etiquette--important">{q.taux} %</span>
                        <span>{q.enonce || q.question_id}</span>
                        <span className="legende" style={{ marginLeft: "auto" }}>
                          {q.reussies} / {q.posees}
                          {q.statut === null ? " · hors banque" : q.statut === "retire" ? " · retirée" : ""}
                        </span>
                      </div>
                      <div className="barre-verdicts" style={{ height: 6 }} aria-hidden="true">
                        <span style={{ width: `${q.taux}%`, background: TONS_VERDICT.acquis }} />
                        <span style={{ width: `${100 - q.taux}%`, background: TONS_VERDICT.non_acquis }} />
                      </div>
                      {q.module_id && (
                        <p className="legende" style={{ margin: ".25rem 0 0" }}>
                          <Link href={`/admin/questions?module=${encodeURIComponent(q.module_id)}`}>
                            Voir dans la banque
                          </Link>
                          {" · "}
                          <Link href={`/admin/statistiques/${encodeURIComponent(q.module_id)}#q-${encodeURIComponent(q.question_id)}`}>
                            Analyse de la question
                          </Link>
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="carte">
              <div className="section-titre">
                <h2>En attente d&apos;un acte</h2>
                <span className="compte">{attentes.length} rapport(s)</span>
              </div>
              {attentes.length === 0 ? (
                <p className="legende">Rien n&apos;attend de signature sur ce périmètre.</p>
              ) : (
                <ul className="liste-nue">
                  {attentes.map((r) => {
                    const a = attenteDe(r.statut, r.verdict_brut, r.arbitre);
                    return (
                      <li key={r.id} className="ligne-attente">
                        <span className={"etiquette etiquette--important"}>
                          {r.verrouille ? "Verrouillé" : a ? LIBELLES_ATTENTE[a] : "—"}
                        </span>
                        <Link href={`/admin/rapports/${r.id}`}>{r.numero}</Link>
                        <span className="legende">
                          <LienModule id={ouvrable(r.module_id)}>{r.module_titre}</LienModule>
                        </span>
                        <span className="legende" style={{ marginLeft: "auto" }}>
                          {r.agent_identifiant} · émis le {r.emis_le.slice(0, 10)}
                          {r.verrouille ? " · signalement ouvert sur le tirage" : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="carte" id="anciennete">
              <div className="section-titre">
                <h2>Ancienneté des quiz validés</h2>
                <span className="compte">
                  {depasses.length} de plus de {maintien.periodiciteMois} mois
                </span>
              </div>
              <p className="legende">
                Dernier rapport <strong>clos</strong> de chaque agent sur chaque module, et le temps
                écoulé depuis. {maintien.activiteMinimale} Réévaluation de l&apos;habilitation tous les{" "}
                {maintien.periodiciteMois / 12} ans.
              </p>
              <p className="legende">
                <strong>Aucune échéance n&apos;est prononcée ici</strong> : les deux ans courent depuis
                l&apos;habilitation prononcée par le pharmacien — étape 5, hors du site. Ce tableau dit
                depuis combien de temps le quiz a été validé, rien de plus.
              </p>
              {anciennetes.length === 0 ? (
                <p className="legende">Aucun quiz validé sur ce périmètre.</p>
              ) : (
                <ul className="liste-nue">
                  {[...anciennetes]
                    .sort((a, b) => b.mois - a.mois)
                    .map((l) => (
                      <li key={`${l.agent_identifiant}-${l.module_id}`} className="ligne-attente">
                        <span
                          className={`etiquette ${l.mois >= maintien.periodiciteMois ? "etiquette--important" : "etiquette--neutre"}`}
                        >
                          {libelleAnciennete(l.mois)}
                        </span>
                        <code>{l.agent_identifiant}</code>
                        <span className="legende">
                          <LienModule id={ouvrable(l.module_id)}>{l.module_titre}</LienModule>
                        </span>
                        <span className="legende" style={{ marginLeft: "auto" }}>
                          {l.critere_id ?? "—"} · validé le {l.dernier_le.slice(0, 10)}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </section>

            <p className="legende">
              Le détail par agent et par critère est sur <Link href="/admin/personnel">Personnel</Link> ;
              les rapports eux-mêmes sur <Link href="/admin/rapports">Rapports</Link>.
              {session?.role !== "admin" && " La purge et le journal sont réservés à l'administration."}
            </p>
            </>
          )}
        </>
      )}
    </>
  );
}
