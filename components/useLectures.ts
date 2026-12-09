"use client";

import { useEffect, useState } from "react";

/**
 * Modules dont la lecture est entamée sur ce poste : les repères posés par
 * `LectureModule` (`fp-lecture-<module>`). Lus après le montage seulement :
 * premier rendu identique côté serveur et côté navigateur. Stockage refusé :
 * aucun, l'état se lit sur les seules évaluations.
 */
export function useLecturesEntamees(): Set<string> {
  const [lectures, setLectures] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    try {
      const ids = new Set<string>();
      for (let i = 0; i < localStorage.length; i++) {
        const cle = localStorage.key(i) ?? "";
        if (cle.startsWith("fp-lecture-") && cle !== "fp-lecture-dernier") ids.add(cle.slice("fp-lecture-".length));
      }
      setLectures(ids);
    } catch {
      /* stockage refusé : l'état se lit sur les seules évaluations */
    }
  }, []);
  return lectures;
}
