/** Zahlwörter, Maßstab und die Antworten der Quizfrage für »Zehnmal mehr«. */
import { rng } from "@/lib/bausteine/rng";

const GROSS: [number, string, string][] = [
  [1e15, "Billiarde", "Billiarden"], [1e12, "Billion", "Billionen"], [1e9, "Milliarde", "Milliarden"], [1e6, "Million", "Millionen"],
];

/** »553 Millionen«, »5,53 Billiarden«, »55« */
export function zahlwort(n: number): string {
  const rund = Number(n.toPrecision(3));
  const stufe = GROSS.find(([ab]) => rund >= ab);
  if (!stufe) return rund.toLocaleString("de-DE", { maximumSignificantDigits: 3 });
  const [ab, eins, viele] = stufe, w = rund / ab;
  return `${w.toLocaleString("de-DE", { maximumSignificantDigits: 3 })} ${w === 1 ? eins : viele}`;
}

/** Größte runde Länge (1, 2 oder 5 mal Zehnerpotenz), die höchstens `max` ist */
export function rundeLaenge(max: number): number {
  const z = 10 ** Math.floor(Math.log10(max));
  return ([5, 2, 1].find(f => f * z <= max) ?? 1) * z;
}

export type Frage = { a: number; b: number };
export function frage(saat: number): Frage {
  const r = rng(saat), d = 1 + Math.floor(r() * 6), a = Math.floor(r() * (15 - d));
  return { a, b: a + d };
}

/** »1000«, »1 000«, »1.000«, »10^3«; sonst null */
export function lies(text: string): number | null {
  const s = text.replace(/\s/g, "");
  const hoch = /^10\^(\d{1,2})$/.exec(s);
  if (hoch) return 10 ** Number(hoch[1]);
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ""));
  return /^\d+$/.test(s) ? Number(s) : null;
}

export function hinweis(antwort: number | null, { a, b }: Frage): string {
  const d = b - a;
  if (antwort === null) return "Schreib eine Zahl, zum Beispiel 100 oder 10^2.";
  if (antwort === 10 ** d) return "";
  if (antwort === d) return `${d} ist der Unterschied der pH-Werte. Jeder Schritt bedeutet aber zehnmal so viel.`;
  if (antwort === 10 * d) return `Du hast ${d} mal 10 gerechnet. Die Zehner werden miteinander malgenommen, für jeden Schritt einmal.`;
  if (antwort === 10 ** (d + 1) || antwort === 10 ** (d - 1)) return `${antwort.toLocaleString("de-DE")} ist eine Zehnerstelle daneben. Zähle die Schritte von pH ${a} bis pH ${b}.`;
  return `${antwort.toLocaleString("de-DE")} passt nicht. Von pH ${a} bis pH ${b} sind es ${d} Schritte, jeder mal 10.`;
}
