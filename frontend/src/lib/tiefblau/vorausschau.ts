/**
 * Die Vorausschau ist keine Schätzung: Sie rechnet die Station so weiter, wie
 * sie gerade geplant ist, mit derselben Rechnung wie das Spiel. Gerechnet wird
 * in Häppchen, damit das Bild dabei nicht stockt.
 */
import { TAG } from "./basis";
import { weiter } from "./lauf";
import type { Ereignis, Zustand } from "./typen";

export interface Vorausschau { t: number; ereignisse: Ereignis[]; /** Wann ein Vorhaben fertig ist */ fertig: Record<string, number> }
export const VORAUS = 6 * TAG;

/** Gibt eine Funktion zurück, die höchstens `takte` weiterrechnet und am Ende das Ergebnis liefert. */
export function vorausrechner(z: Zustand, dauer = VORAUS): (takte: number) => Vorausschau | null {
  const { verlauf, ...rest } = z;
  const s: Zustand = structuredClone({ ...rest, ereignisse: [], verlauf: Object.fromEntries(Object.keys(verlauf).map(k => [k, []])) });
  const start = z.t, ende = start + dauer, fertig: Record<string, number> = {};
  let offen = s.bau?.projekte.map(p => p.id) ?? [];
  return takte => {
    for (let i = 0; i < takte && s.t < ende && !s.ende; i++) {
      weiter(s, false);
      if (!s.bau || s.bau.projekte.length >= offen.length) continue;
      const da = new Set(s.bau.projekte.map(p => p.id));
      for (const id of offen) if (!da.has(id)) fertig[id] = s.t;
      offen = offen.filter(id => da.has(id));
    }
    if (s.t < ende && !s.ende) return null;
    return { t: start, ereignisse: s.ereignisse.filter(e => (e.schwere > 0 && e.art !== "boot" && e.art !== "bau") || e.schluessel === "hilfe"), fertig };
  };
}
export const vorausschau = (z: Zustand, dauer = VORAUS): Vorausschau => vorausrechner(z, dauer)(Infinity)!;
