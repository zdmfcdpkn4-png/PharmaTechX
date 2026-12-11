import { actionDetacher } from "@/app/actions-progression";
import { LIBELLES_COURTS_VERDICT, type Verdict } from "@/lib/decision";
import { historique, statistiquesAgent, type LigneProgression, type Rattachement, type ResumeEntrainement } from "@/lib/progression";
import { getTousModulesAvecDeposes } from "@/content/store";
import { LienModule } from "./LienModule";
import { EtatVide } from "./EtatVide";
import { ETATS_VIDES } from "@/content/etats-vides";
import { Aide } from "./Aide";
import { FormulaireIdentifiant, FormulairePremiere } from "./FormulaireRattachement";

/**
 * « Ma progression » (décision du 18/09/2026, question 11, choix c) :
 * rattachement par identifiant d'agent et code personnel, puis résumé et
 * historique des traces conservées sous cet identifiant. Composant serveur :
 * les formulaires sont de simples actions.
 */

const MESSAGES: Record<string, string> = {
  // Sous un code de poste relié (question 99, choix a).
  "autre-agent": "Ce code de poste est relié à un autre identifiant : seule la progression de son agent s'y rattache.",
  "a-definir": "Première connexion : choisissez votre code personnel.",
  ok: "Progression rattachée : vos évaluations, entraînements et lectures sont conservés sous votre identifiant.",
  inconnu: "Identifiant inconnu : vérifiez-le auprès de votre tuteur.",
  clos: "Cet identifiant est clos : aucune progression ne peut plus s'y rattacher.",
  code: "Code personnel incorrect. Oublié ? Votre tuteur peut le réinitialiser.",
  format: "Saisissez votre identifiant (AG-001, AG-002…).",
  "format-code": "Le code personnel compte 4 à 8 chiffres.",
  confirmation: "Les deux saisies du code ne concordent pas.",
  deja: "Un code personnel existe déjà pour cet identifiant : saisissez-le.",
  indisponible: "Le rattachement n'est pas disponible sur ce site.",
};

const NATURES: Record<LigneProgression["nature"], string> = {
  evaluation: "Évaluation",
  entrainement: "Entraînement",
  lecture: "Lecture",
};

/** « 1 module lu », « 0 module lu », « 2 modules lus » (question 181). */
function pluriel(n: number, un: string, plusieurs: string): string {
  return n > 1 ? plusieurs : un;
}

function date(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
}

/** Message d'une réponse au rattachement, lu dans l'adresse ; aussi pour l'accueil (question 99). */
export function texteProgression(message?: string, minutes?: string): string | null {
  if (!message) return null;
  return message === "bloque" ? `Trop de tentatives : réessayez dans ${minutes ?? "quelques"} minutes.` : (MESSAGES[message] ?? null);
}

export async function Progression({
  rattache,
  message,
  premiere,
  minutes,
  essai = false,
  agent = false,
}: {
  rattache: Rattachement | null;
  message?: string;
  premiere?: string;
  minutes?: string;
  /** Mode test (23/09/2026) : ni rattachement ni trace, le formulaire n'est pas proposé. */
  essai?: boolean;
  /** « Mes résultats » de l'agent (question 127) : l'aide du détachement repliée (question 108). */
  agent?: boolean;
}) {
  const texte = texteProgression(message, minutes);
  const classe = message === "ok" ? "encart encart--ok" : "encart encart--attention";

  if (essai) {
    return (
      <section id="progression" className="section">
        <h2>Ma progression</h2>
        <p className="encart encart--attention" role="status">
          Mode test : l&apos;utilisateur test n&apos;a pas d&apos;identifiant d&apos;agent. Rien n&apos;est conservé —
          ni évaluation, ni entraînement, ni lecture, ni évaluation en cours à reprendre.
        </p>
      </section>
    );
  }

  if (rattache) {
    const [stats, traces, modules] = await Promise.all([
      statistiquesAgent(rattache.agentId),
      historique(rattache.agentId),
      getTousModulesAvecDeposes(),
    ]);
    const titre = (id: string) => modules.find((m) => m.id === id)?.titre ?? id;
    // S'ouvre depuis le tableau le module que l'apprenant peut lire : du code, ou
    // déposé et publié (tâche 69). Un brouillon ou un module retiré reste du texte.
    const ouvrable = (id: string) =>
      modules.some((m) => m.id === id && (m.origine !== "base" || m.statut === "publie")) ? id : null;
    const recentes = [...traces].reverse().slice(0, 40);
    return (
      <section id="progression" className="section">
        <h2>Ma progression</h2>
        {texte && <p className={classe} role="status">{texte}</p>}
        <section className="carte">
          <p>
            Progression rattachée à <code>{rattache.identifiant}</code> : évaluations, entraînements et lectures y sont
            conservés ; une évaluation interrompue se reprend.
          </p>
          {/* Question 181 (choix a) : tuiles en 2 × 2 sur téléphone, pluriel accordé. */}
          <div className="tuiles tuiles--deux">
            <div className="tuile"><span className="valeur">{stats.evaluations}</span><span className="libelle">{pluriel(stats.evaluations, "évaluation conservée", "évaluations conservées")}</span></div>
            <div className="tuile"><span className="valeur">{stats.entrainements}</span><span className="libelle">{pluriel(stats.entrainements, "entraînement terminé", "entraînements terminés")}</span></div>
            <div className="tuile"><span className="valeur">{stats.lectures}</span><span className="libelle">{pluriel(stats.lectures, "module lu", "modules lus")}</span></div>
            <div className="tuile"><span className="valeur">{stats.derniere ? date(stats.derniere).split(" ")[0] : "—"}</span><span className="libelle">dernière activité</span></div>
          </div>
          {recentes.length > 0 ? (
            <table className="tableau" style={{ marginTop: "1rem" }}>
              <thead>
                <tr><th>Date</th><th>Nature</th><th>Module</th><th>Résultat</th></tr>
              </thead>
              <tbody>
                {recentes.map((t) => {
                  const e = t.nature === "entrainement" ? (t.resultat as ResumeEntrainement | null) : null;
                  return (
                    <tr key={t.id}>
                      <td className="insecable">{date(t.cree_le)}</td>
                      <td>{NATURES[t.nature]}</td>
                      <td>
                        <LienModule id={ouvrable(t.module_id)}>{titre(t.module_id)}</LienModule>
                      </td>
                      <td className="insecable">
                        {t.nature === "evaluation" && t.score !== null
                          ? `${t.score} % · ${t.verdict ? LIBELLES_COURTS_VERDICT[t.verdict as Verdict] ?? t.verdict : ""}`
                          : t.nature === "entrainement" && e
                            ? `${e.justes} / ${e.total} justes`
                            : "lu"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div style={{ marginTop: "1rem" }}>
              <EtatVide phrase={ETATS_VIDES.traces} />
            </div>
          )}
          <form action={actionDetacher} className="actions">
            <button type="submit" className="bouton bouton--compact bouton--secondaire">Se détacher</button>
            {agent ? null : (
              <span className="legende">Sur un poste partagé, détachez-vous en partant : « Quitter » le fait aussi. Sinon, le rattachement tombe seul après quatre heures sans activité, douze heures au plus.</span>
            )}
          </form>
          {/* « Mes résultats » de l'agent (questions 108 et 127) : une ligne d'aide visible, le reste replié. */}
          {agent && (
            <Aide titre="Se détacher en partant">
              Sur un poste partagé, détachez-vous en partant : « Quitter » le fait aussi. Sinon, le rattachement tombe seul
              après quatre heures sans activité, douze heures au plus.
            </Aide>
          )}
        </section>
      </section>
    );
  }

  if (premiere) {
    return (
      <section id="progression" className="section">
        <h2>Ma progression</h2>
        {texte && <p className={classe} role="status">{texte}</p>}
        <section className="carte">
          <p>
            <strong>Première fois pour {premiere}</strong> : choisissez un code personnel de 4 à 8 chiffres. Il protège votre
            progression sur un poste partagé ; ne le confiez à personne. Oublié, votre tuteur le réinitialise.
          </p>
          <FormulairePremiere identifiant={premiere} depuis="programme" />
        </section>
      </section>
    );
  }

  return (
    <section id="progression" className="section">
      <h2>Ma progression</h2>
      {texte && <p className={classe} role="status">{texte}</p>}
      <section className="carte">
        <p>
          Rattachez vos évaluations à votre identifiant pour les retrouver d&apos;une session à l&apos;autre. Première
          fois : saisissez-le, puis choisissez un code personnel.
        </p>
        <FormulaireIdentifiant depuis="programme" />
      </section>
    </section>
  );
}
