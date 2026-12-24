/** Standbilder des Herzens je Stellung (gemerkt) und die Tröpfchen darüber. */
import { tupfe } from "../stil";
import { BREITE, zeichneHerz, type Herzbild, type Stellung } from "./bildHerz";
import type { Tropfen } from "./fluss";
import { dauern, phase, type Zustand } from "./schlag";

/** Stellungen in wenigen Stufen, damit nur eine Handvoll Bilder entsteht. */
export const stufen = (z: Pick<Zustand, "vorhof" | "kammer" | "segel" | "taschen">): Stellung => ({
  vorhof: Math.round(z.vorhof * 2) / 2, kammer: Math.round(z.kammer * 4) / 4,
  segel: Math.round(z.segel * 2) / 2, taschen: Math.round(z.taschen * 2) / 2,
});

const fertig = new Map<string, Herzbild>();
export function herzbild(st: Stellung): Herzbild {
  const k = `${st.vorhof} ${st.kammer} ${st.segel} ${st.taschen}`;
  let b = fertig.get(k);
  if (!b) fertig.set(k, b = zeichneHerz(st));
  return b;
}

/** Alle Stellungen, die in einem Schlag vorkommen (zum Vorzeichnen). */
export function stellungen(hf: number): Stellung[] {
  const alle = new Map<string, Stellung>();
  for (let t = 0; t < dauern(hf).gesamt; t += 4) {
    const s = stufen(phase(t, hf));
    alle.set(JSON.stringify(s), s);
  }
  return [...alle.values()];
}

/** Tröpfchen als helle Punkte, nur auf Blut der eigenen Seite. */
export function mitTropfen(bild: Herzbild, liste: Tropfen[]): Herzbild {
  const farben = bild.farben.slice();
  for (const t of liste) {
    const rampe = t.seite === "rechts" ? "vene" : "arterie";
    // kleine Scheibe mit dunklem Rand, wie auf der Karte des Kreislaufs
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 3) continue;
      const ton = Math.max(Math.abs(dx), Math.abs(dy)) === 2 ? 0 : dx + dy < 0 ? 5 : 4;
      const x = Math.round(t.x) + dx, y = Math.round(t.y) + dy;
      if (x < 0 || x >= BREITE || y < 0 || y >= bild.hoehe) continue;
      const i = y * BREITE + x;
      // Rot auf Rot, Blau auf Blau: An Kreuzungen liegt das vordere Gefäß darüber.
      const rot = bild.farben[i * 4] > bild.farben[i * 4 + 2];
      if (bild.blut[i] && rot === (t.seite === "links")) tupfe(farben, i, rampe, ton);
    }
  }
  return { ...bild, farben };
}
