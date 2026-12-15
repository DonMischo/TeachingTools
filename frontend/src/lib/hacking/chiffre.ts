/**
 * Chiffre-Knacker (Vorbild: Enigma und Kryptogramme): Caesar- und Vigenère-Texte mit Häufigkeitsanalyse knacken.
 * Texte nur aus A–Z und Leerzeichen (Umlaute ausgeschrieben), damit die Häufigkeiten sauber zählen.
 */
import { ganz, mische, type Zufall } from "./zufall";

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Relative Buchstabenhäufigkeit im Deutschen (Prozent, gerundet). */
export const DEUTSCH: Record<string, number> = {
  A: 6.5, B: 1.9, C: 3.1, D: 5.1, E: 17.4, F: 1.7, G: 3.0, H: 4.8, I: 7.6, J: 0.3, K: 1.2, L: 3.4, M: 2.5,
  N: 9.8, O: 2.5, P: 0.8, Q: 0.02, R: 7.0, S: 7.3, T: 6.2, U: 4.4, V: 0.7, W: 1.9, X: 0.03, Y: 0.04, Z: 1.1,
};

export const SAETZE = [
  "DER SCHATZ LIEGT UNTER DER ALTEN EICHE HINTER DER SCHULE",
  "MORGEN UM ZEHN TREFFEN WIR UNS AN DER BIBLIOTHEK",
  "DAS PASSWORT FUER DEN SERVER STEHT IN DER ROTEN MAPPE",
  "WER DIESE NACHRICHT LESEN KANN HAT DEN ERSTEN SCHLUESSEL",
  "DIE KATZE SCHLAEFT AUF DEM WARMEN RECHNER IM KELLER",
  "HEUTE ABEND GIBT ES PIZZA FUER DAS GANZE TEAM",
  "IM KELLER STEHT EIN SERVER DER NIE AUSGESCHALTET WIRD",
  "DIE GEHEIME TUER OEFFNET SICH NUR BEI VOLLMOND",
  "JULIUS CAESAR VERSCHOB JEDEN BUCHSTABEN UM DREI STELLEN",
  "EIN GUTER SCHLUESSEL IST LANG UND VOELLIG ZUFAELLIG",
  "DIE ROBOTER TANZEN NUR WENN NIEMAND ZUSIEHT",
  "IN DER DRITTEN SCHUBLADE LIEGT DER ERSATZSCHLUESSEL",
];

const zahl = (c: string) => c.charCodeAt(0) - 65;
const buchstabe = (n: number) => String.fromCharCode(65 + ((n % 26) + 26) % 26);

/** Verschiebt jeden Buchstaben um k Stellen (Leerzeichen bleiben). */
export const verschiebe = (text: string, k: number) => text.replace(/[A-Z]/g, c => buchstabe(zahl(c) + k));

/** Vigenère: der i-te Buchstabe (Leerzeichen zählen nicht) wird um schluessel[i mod n] verschoben; richtung −1 entschlüsselt. */
export function vigenere(text: string, schluessel: number[], richtung: 1 | -1 = 1): string {
  let i = 0;
  return text.replace(/[A-Z]/g, c => buchstabe(zahl(c) + richtung * schluessel[i++ % schluessel.length]));
}

/** Häufigkeit (Prozent) der Buchstaben; mit `spalte`/`von` nur jeder `von`-te Buchstabe ab `spalte`. */
export function haeufigkeit(text: string, spalte = 0, von = 1): Record<string, number> {
  const z: Record<string, number> = Object.fromEntries([...ALPHABET].map(c => [c, 0]));
  const b = [...text].filter(c => c >= "A" && c <= "Z").filter((_, i) => i % von === spalte);
  for (const c of b) z[c]++;
  for (const c of ALPHABET) z[c] = b.length ? (z[c] / b.length) * 100 : 0;
  return z;
}

/** Die Verschiebung, die den häufigsten Buchstaben auf E legt (der »E-Trick«). */
export function eTrick(text: string, spalte = 0, von = 1): number {
  const h = haeufigkeit(text, spalte, von);
  const top = [...ALPHABET].reduce((a, c) => (h[c] > h[a] ? c : a), "A");
  return ((zahl(top) - zahl("E")) + 26) % 26;
}

export type Runde = { art: "caesar" | "vigenere"; klar: string; geheim: string; schluessel: number[] };

/** Drei Runden: zwei Caesar (die zweite ohne Wortlücken-Hilfe), dann Vigenère mit drei Buchstaben. */
export function erzeuge(r: Zufall): Runde[] {
  const saetze = mische(r, SAETZE);
  const k1 = 3 + ganz(r, 20), k2 = 1 + ganz(r, 25);
  // Vigenère-Schlüssel: drei verschiedene, keine Null
  const v: number[] = [];
  while (v.length < 3) { const k = 1 + ganz(r, 25); if (!v.includes(k)) v.push(k); }
  const lang = `${saetze[2]} ${saetze[3]}`;
  return [
    { art: "caesar", klar: saetze[0], geheim: verschiebe(saetze[0], k1), schluessel: [k1] },
    { art: "caesar", klar: saetze[1], geheim: verschiebe(saetze[1], k2), schluessel: [k2] },
    { art: "vigenere", klar: lang, geheim: vigenere(lang, v), schluessel: v },
  ];
}

/** Stimmt die Entschlüsselung? (Bei Caesar zählt der Text – gleiche Verschiebung, gleicher Klartext.) */
export const richtig = (runde: Runde, versuch: number[]) =>
  (runde.art === "caesar" ? verschiebe(runde.geheim, -versuch[0]) : vigenere(runde.geheim, versuch, -1)) === runde.klar;

export const schluesselWort = (k: number[]) => k.map(n => buchstabe(n)).join("");

export const punkteRunde = (stufe: number, fehler: number, tipps: number) => Math.max(20, 100 + stufe * 50 - fehler * 20 - tipps * 25);
