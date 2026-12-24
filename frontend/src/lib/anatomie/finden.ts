/**
 * Spiel »Finde es!« der Sim »Anatomie«: welche Teile gefragt werden können und wie eine Runde
 * läuft. Reine Funktionen, ohne DOM; der Zufall (0 … 1) kommt von außen.
 */
import { flecken } from "./bild";
import { teil } from "./teile";
import type { Klasse, PixelBild } from "./typen";

/** `schicht`: Nummer der Schicht, in der das Teil am größten zu sehen ist. */
export type Frage = { teil: string; schicht: number };

export type Runde = {
  fragen: Frage[];
  /** Laufende Frage; gleich `fragen.length` = Runde zu Ende. */
  nr: number;
  /** Fehlversuche bei der laufenden Frage */
  fehler: number;
  stand: "offen" | "richtig" | "aufgeloest";
  punkte: number;
  /** Nach zwei Fehlversuchen aufgelöst, jedes Teil einmal */
  verfehlt: string[];
};

const RUNDE = 10;
/** Kleinere Flecken sind zu schwer zu treffen. */
const MINDESTENS = 12;

export function kandidaten(schichten: { bild: PixelBild; ohne?: string[] }[], klasse: Klasse): Frage[] {
  const beste = new Map<string, { schicht: number; punkte: number }>();
  schichten.forEach(({ bild, ohne }, schicht) => {
    for (const f of flecken(bild)) {
      const id = bild.teile[f.nr - 1].teil;
      if (teil(id).klasse <= klasse && !ohne?.includes(id) && f.punkte >= MINDESTENS && f.punkte > (beste.get(id)?.punkte ?? 0)) {
        beste.set(id, { schicht, punkte: f.punkte });
      }
    }
  });
  return [...beste].map(([id, b]) => ({ teil: id, schicht: b.schicht }));
}

export function beginne(alle: Frage[], zufall: () => number): Runde {
  const topf = [...alle];
  const fragen: Frage[] = [];
  while (topf.length && fragen.length < RUNDE) fragen.push(...topf.splice(Math.floor(zufall() * topf.length), 1));
  return { fragen, nr: 0, fehler: 0, stand: "offen", punkte: 0, verfehlt: [] };
}

/**
 * Ein verfehltes Teil kommt einmal wieder, 2 oder 3 Fragen später. Dafür fällt die letzte noch
 * nie verfehlte Frage weg, die Runde bleibt gleich lang. Ist dafür kein Platz mehr, entfällt es.
 */
function nochmal({ fragen, nr, verfehlt }: Runde, zufall: () => number): Frage[] {
  const frage = fragen[nr];
  const rest = fragen.length - 1 - nr;
  if (verfehlt.includes(frage.teil) || rest < 2) return fragen;
  const ziel = nr + Math.min(rest, 2 + Math.floor(zufall() * 2));
  const neu = [...fragen.slice(0, ziel), frage, ...fragen.slice(ziel)];
  for (let i = neu.length - 1; i > nr; i--) {
    // Zwischen beiden Malen nur wegnehmen, wenn danach noch eine andere Frage dazwischen liegt.
    if (i !== ziel && (i > ziel || ziel - nr > 2) && !verfehlt.includes(neu[i].teil)) {
      neu.splice(i, 1);
      return neu;
    }
  }
  return fragen;
}

/** Ein angetipptes Teil (die Seite ist egal). Erster Versuch 1 Punkt, zweiter ½, dann Auflösung. */
export function antworte(r: Runde, teilId: string, zufall: () => number): Runde {
  if (r.stand !== "offen" || r.nr >= r.fragen.length) return r;
  const gesucht = r.fragen[r.nr].teil;
  if (teilId === gesucht) return { ...r, stand: "richtig", punkte: r.punkte + (r.fehler ? 0.5 : 1) };
  if (!r.fehler) return { ...r, fehler: 1 };
  return {
    ...r, fehler: 2, stand: "aufgeloest", fragen: nochmal(r, zufall),
    verfehlt: r.verfehlt.includes(gesucht) ? r.verfehlt : [...r.verfehlt, gesucht],
  };
}

export function weiter(r: Runde): Runde {
  return r.stand === "offen" ? r : { ...r, nr: r.nr + 1, fehler: 0, stand: "offen" };
}
