/**
 * Falsche Antworten für Auswahlfragen.
 *
 * Gute Ablenker sind ähnlich, aber nicht richtig: gleiche Wortart, gleicher Artikel,
 * ähnliche Schreibweise, und was die Person schon verwechselt hat. Sie kommen nur aus dem
 * übergebenen Pool, also aus dem bekannten Wörterbuch bis zum aktuellen Kapitel
 * (kein Kind sieht ein unbekanntes Wort). Bei Lücken stehen die Fehlformen der Lehrkraft vorn.
 */
import { abstand, normal, richtige } from "./antwort";
import type { Eintrag, Luecke, Richtung, Satzaufgabe } from "./typen";

export type Zufall = () => number;

/** Kleiner deterministischer Zufall (für Tests und stabile Reihenfolgen). */
export function zufall(startwert: number): Zufall {
  let a = startwert >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mische<T>(liste: readonly T[], rng: Zufall): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export type AblenkerOpt = {
  n?: number;
  rng?: Zufall;
  /** Wort-ID → wie oft schon statt des Ziels gewählt. */
  verwechselt?: Record<string, number>;
  /** Kapitel des Ziels, nahe Kapitel sind plausibler. */
  kap?: number;
  kapitelVon?: (e: Eintrag) => number;
};

export function ablenkerFuer(ziel: Eintrag, richtung: Richtung, pool: Eintrag[], opt: AblenkerOpt = {}): Eintrag[] {
  const n = opt.n ?? 3;
  const rng = opt.rng ?? Math.random;
  const richtigeText = new Set(richtige(ziel, richtung).map(normal));
  const gesehen = new Set<string>();
  const bewertet = pool
    .filter(e => e.id !== ziel.id)
    // Ein Wort, das auch richtig wäre (gleiche Übersetzung), darf nie als falsch erscheinen
    .filter(e => !richtige(e, richtung).some(t => richtigeText.has(normal(t))))
    .map(e => {
      const zielText = richtung === "fd" ? ziel.deutsch[0] : ziel.fremd;
      const text = richtung === "fd" ? e.deutsch[0] : e.fremd;
      let p = rng() * 0.8;
      if (e.art === ziel.art) p += 2;
      if (e.art === "nomen" && e.artikel && e.artikel === ziel.artikel) p += 0.8;
      if (abstand(normal(text), normal(zielText), 3) <= 2) p += 1.5;
      p += Math.min(3, (opt.verwechselt?.[e.id] ?? 0)) * 1.2;
      if (opt.kap != null && opt.kapitelVon) p += Math.max(0, 1 - Math.abs(opt.kapitelVon(e) - opt.kap) * 0.25);
      return { e, p };
    })
    .sort((a, b) => b.p - a.p);
  const aus: Eintrag[] = [];
  for (const { e } of bewertet) {
    const text = normal(richtung === "fd" ? e.deutsch[0] : e.fremd);
    if (gesehen.has(text)) continue;
    gesehen.add(text);
    aus.push(e);
    if (aus.length >= n) break;
  }
  return aus;
}

/** Text, der in der Auswahl für ein Wort steht. */
export function anzeige(e: Eintrag, richtung: Richtung): string {
  return richtung === "fd" ? e.deutsch[0] : e.artikel ? `${e.artikel} ${e.fremd}` : e.fremd;
}

/** Fehlformen für eine Lücke: erst die der Lehrkraft, dann Antworten anderer Lücken des Themas. */
export function ablenkerLuecke(luecke: Luecke, alle: { satz: Satzaufgabe; luecke: Luecke }[], n = 3, rng: Zufall = Math.random): string[] {
  const richtig = new Set([luecke.antwort, ...luecke.alternativen].map(normal));
  const aus: string[] = [];
  const nimm = (t: string) => {
    const k = normal(t);
    if (!k || richtig.has(k) || aus.some(a => normal(a) === k)) return;
    aus.push(t);
  };
  mische(luecke.ablenker, rng).forEach(nimm);
  if (aus.length < n && luecke.lemma) nimm(luecke.lemma);
  const gleich = alle.filter(a => a.luecke !== luecke && a.luecke.kategorie && a.luecke.kategorie === luecke.kategorie);
  mische(gleich, rng).forEach(a => { if (aus.length < n) nimm(a.luecke.antwort); });
  return aus.slice(0, n);
}

/** Auswahlfeld: richtige und falsche gemischt, mit Index der richtigen. */
export function auswahl(richtig: string, falsch: string[], rng: Zufall = Math.random): { optionen: string[]; richtig: number } {
  const alle = mische([richtig, ...falsch], rng);
  return { optionen: alle, richtig: alle.indexOf(richtig) };
}
