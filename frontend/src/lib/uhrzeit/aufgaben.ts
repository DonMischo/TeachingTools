/**
 * Übungen zur Uhrzeit. Alle Aufgaben sind Auswahl- oder Stell-Aufgaben: kein Tippen, keine Zeit, kein Abzug.
 * Jede Auswahl hat eine einzige richtige Antwort; die falschen unterscheiden sich von ihr auch dann,
 * wenn man AM/PM nicht beachtet (Zeiten gleich modulo 12 Stunden zählen nie als Ablenker).
 * `rng` ist austauschbar, damit Tests dieselben Aufgaben bekommen.
 */
import { MIT_FENSTER, aktivitaet, imFenster, type Aktivitaet } from "./aktivitaeten";
import {
  TAGESTEILE, abstandZurGrenze, ampm, dauerText, norm, teilVon, type TeilId,
} from "./zeit";

export type Rng = () => number;
export type Stufe = 1 | 2 | 3 | 4 | 5;

export const STUFEN: { id: Stufe; icon: string; label: string; schritt: number[] }[] = [
  { id: 1, icon: "🕐", label: "volle Stunden", schritt: [0] },
  { id: 2, icon: "🕧", label: "+ halbe", schritt: [0, 30] },
  { id: 3, icon: "🕒", label: "+ Viertel", schritt: [0, 15, 30, 45] },
  { id: 4, icon: "🕔", label: "5 Minuten", schritt: Array.from({ length: 12 }, (_, i) => i * 5) },
  { id: 5, icon: "🕕", label: "genau", schritt: Array.from({ length: 60 }, (_, i) => i) },
];

export type Art = "lesen" | "zuordnen" | "stellen" | "tagesteil" | "aktivitaet" | "ampm" | "spanne";
export const ARTEN: { id: Art; icon: string; label: string; hilfe: string }[] = [
  { id: "lesen", icon: "👀", label: "Uhr lesen", hilfe: "Die Uhr zeigt eine Zeit. Wähle die passende Digitalzeit." },
  { id: "zuordnen", icon: "🧩", label: "Uhr finden", hilfe: "Eine Digitalzeit ist gegeben. Wähle die Uhr, die sie zeigt." },
  { id: "stellen", icon: "🖐️", label: "Uhr stellen", hilfe: "Stelle die Zeiger so, dass die Uhr die Zeit zeigt." },
  { id: "tagesteil", icon: "🌗", label: "Tageszeit", hilfe: "Welcher Teil des Tages ist es?" },
  { id: "aktivitaet", icon: "🧸", label: "Was tust du?", hilfe: "Welches Bild passt zu dieser Zeit?" },
  { id: "ampm", icon: "🔤", label: "AM oder PM?", hilfe: "Vor 12 Uhr mittags ist es AM, danach PM." },
  { id: "spanne", icon: "⏳", label: "Wie spät dann?", hilfe: "Rechne weiter: Wie spät ist es nach der Wartezeit?" },
];

export const stufeVon = (id: Stufe) => STUFEN.find(s => s.id === id)!;
const wahl = <T>(liste: readonly T[], rng: Rng): T => liste[Math.floor(rng() * liste.length)];
const mischen = <T>(liste: T[], rng: Rng): T[] => {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** Eine Zeit passend zur Stufe, über den ganzen Tag. */
export const zufallsZeit = (stufe: Stufe, rng: Rng): number =>
  wahl([...Array(24).keys()], rng) * 60 + wahl(stufeVon(stufe).schritt, rng);

/** Gleiche Zifferblattstellung? (AM und PM sehen auf der Uhr gleich aus.) */
export const gleichAufDerUhr = (a: number, b: number) => norm(a) % 720 === norm(b) % 720;

/**
 * Falsche Zeiten, die Kinder wirklich verwechseln: Stunden- und Minutenzeiger vertauscht, eine Stunde daneben,
 * Viertel vor/nach vertauscht, bei den feinen Stufen kleine Schritte daneben.
 */
export function ablenker(zeit: number, stufe: Stufe, anzahl: number, rng: Rng): number[] {
  const h = Math.floor(norm(zeit) / 60) % 12, m = norm(zeit) % 60;
  const kandidaten: number[] = [];
  if (m % 5 === 0 && m !== h * 5) kandidaten.push(norm((m / 5 % 12) * 60 + h * 5 + (norm(zeit) >= 720 ? 720 : 0)));
  kandidaten.push(zeit + 60, zeit - 60);
  if (stufe >= 2) kandidaten.push(zeit + 30, zeit - 30);
  if (stufe >= 3) kandidaten.push(zeit + 15, zeit - 15, norm(zeit) - m + (60 - m) % 60);
  if (stufe >= 4) kandidaten.push(zeit + 5, zeit - 5, zeit + 10, zeit - 10, zeit + 55);
  if (stufe >= 5) kandidaten.push(zeit + 1, zeit - 1, zeit + 2, zeit - 2, zeit + 11, zeit - 11);
  const gueltig = stufeVon(stufe).schritt;
  const genommen: number[] = [];
  for (const k of mischen(kandidaten.map(norm), rng)) {
    if (genommen.length >= anzahl) break;
    if (gleichAufDerUhr(k, zeit) || genommen.some(g => gleichAufDerUhr(g, k))) continue;
    if (!gueltig.includes(k % 60)) continue;
    genommen.push(k);
  }
  // reicht der Vorrat nicht, mit beliebigen Zeiten auffüllen
  for (let i = 0; genommen.length < anzahl && i < 200; i++) {
    const k = zufallsZeit(stufe, rng);
    if (!gleichAufDerUhr(k, zeit) && !genommen.some(g => gleichAufDerUhr(g, k))) genommen.push(k);
  }
  return genommen;
}

type Optionen<T> = { optionen: T[]; loesung: T };

export type Aufgabe =
  | ({ art: "lesen"; zeit: number } & Optionen<number>)
  | ({ art: "zuordnen"; zeit: number } & Optionen<number>)
  | { art: "stellen"; zeit: number; start: number }
  | ({ art: "tagesteil"; zeit: number } & Optionen<TeilId>)
  | ({ art: "aktivitaet"; zeit: number } & Optionen<string>)
  | ({ art: "ampm"; zeit: number; akt: string } & Optionen<"AM" | "PM">)
  | ({ art: "spanne"; zeit: number; minuten: number } & Optionen<number>);

/** Wie viele Antworten zur Wahl stehen: auf Stufe 1 nur zwei, damit niemand erschlagen wird. */
const ANZAHL = (stufe: Stufe) => (stufe === 1 ? 3 : 4);

const mitLoesung = (loesung: number, falsch: number[], rng: Rng) => mischen([loesung, ...falsch], rng);

/** Zeit nahe der Mitte eines Fensters (mit Rand), auf dem Raster der Stufe. */
function zeitImFenster(a: Aktivitaet, stufe: Stufe, rng: Rng): number {
  const [von, bis] = a.fenster!;
  const raster = stufeVon(stufe).schritt;
  for (let rand = 20; rand >= 0; rand -= 20) {
    const treffer: number[] = [];
    for (let m = von + rand; m <= bis - rand; m++) if (raster.includes(m % 60)) treffer.push(m);
    if (treffer.length) return wahl(treffer, rng);
  }
  return von;
}

export function erzeuge(art: Art, stufe: Stufe, rng: Rng = Math.random): Aufgabe {
  const n = ANZAHL(stufe);
  switch (art) {
    case "lesen":
    case "zuordnen": {
      const zeit = zufallsZeit(stufe, rng);
      return { art, zeit, loesung: zeit, optionen: mitLoesung(zeit, ablenker(zeit, stufe, n - 1, rng), rng) };
    }
    case "stellen": {
      const zeit = zufallsZeit(stufe, rng);
      // Startstellung: nie schon richtig
      let start = norm(zufallsZeit(1, rng));
      if (gleichAufDerUhr(start, zeit)) start = norm(start + 180);
      return { art, zeit, start };
    }
    case "tagesteil": {
      let zeit = zufallsZeit(stufe, rng);
      for (let i = 0; i < 40 && abstandZurGrenze(zeit) < 30; i++) zeit = zufallsZeit(stufe, rng);
      const loesung = teilVon(zeit).id;
      const falsch = mischen(TAGESTEILE.map(t => t.id).filter(id => id !== loesung), rng).slice(0, n - 1);
      return { art, zeit, loesung, optionen: mischen([loesung, ...falsch], rng) };
    }
    case "aktivitaet": {
      const a = wahl(MIT_FENSTER, rng);
      const zeit = zeitImFenster(a, stufe, rng);
      const falsch = mischen(MIT_FENSTER.filter(x => !imFenster(x, zeit, 90)), rng).slice(0, n - 1);
      return { art, zeit, loesung: a.id, optionen: mischen([a.id, ...falsch.map(f => f.id)], rng) };
    }
    case "ampm": {
      const a = wahl(MIT_FENSTER, rng);
      const zeit = zeitImFenster(a, stufe, rng);
      return { art, zeit, akt: a.id, loesung: ampm(zeit), optionen: ["AM", "PM"] };
    }
    case "spanne": {
      // Wartezeit: Stufe 1 ganze Stunden, 2 halbe, 3 Viertel, danach 5 Minuten, genau
      const schritte = [60, 30, 15, 5, 1][stufe - 1];
      const minuten = schritte * (1 + Math.floor(rng() * (stufe === 1 ? 3 : stufe === 2 ? 4 : stufe === 3 ? 6 : 12)));
      const zeit = zufallsZeit(stufe, rng);
      const ziel = norm(zeit + minuten);
      const falsch = ablenker(ziel, stufe, n - 1, rng).filter(f => !gleichAufDerUhr(f, zeit));
      return { art, zeit, minuten, loesung: ziel, optionen: mitLoesung(ziel, falsch, rng) };
    }
  }
}

/** Stimmt die Antwort? Bei »stellen« zählt die Zifferblattstellung, sonst die gewählte Option. */
export function pruefe(a: Aufgabe, antwort: number | string): boolean {
  if (a.art === "stellen") return typeof antwort === "number" && gleichAufDerUhr(antwort, a.zeit);
  return antwort === a.loesung;
}

/** Ein Satz für den Lösungsweg und das Protokoll. */
export function frageText(a: Aufgabe): string {
  switch (a.art) {
    case "lesen": return "Wie spät ist es?";
    case "zuordnen": return "Welche Uhr zeigt diese Zeit?";
    case "stellen": return "Stelle die Uhr.";
    case "tagesteil": return "Welcher Teil des Tages ist es?";
    case "aktivitaet": return "Was passt zu dieser Zeit?";
    case "ampm": return `Du machst: ${aktivitaet(a.akt)?.name}. Ist das AM oder PM?`;
    case "spanne": return `In ${dauerText(a.minuten)}: Wie spät ist es dann?`;
  }
}

