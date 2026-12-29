/**
 * Rechnung zum Harmonie-Labor. Rauheit nach Plomp und Levelt (1965) in der Form von
 * Sethares (1993): Zwei nah beieinander liegende Teiltöne reiben sich; die Rauheit eines
 * Klangs ist die Summe über alle Paare. Wo sie klein ist, hängt von den Teiltönen ab, also vom Instrument.
 */
export type Teilton = { f: number; a: number };
export type Farbe = "sinus" | "saite" | "stab" | "bonang";
const reihe = (v: number[], d: number): Teilton[] => v.map((f, i) => ({ f, a: d ** i }));
export const FARBEN: Record<Farbe, { name: string; text: string; teile: Teilton[] }> = {
  sinus: { name: "Reiner Ton", text: "Nur ein einziger Teilton, wie von einer Stimmgabel.", teile: [{ f: 1, a: 1 }] },
  saite: { name: "Saite oder Flöte", text: "Die Obertöne sind genau 2-, 3-, 4-mal … so schnell wie der Grundton.", teile: reihe([1, 2, 3, 4, 5, 6, 7], 0.88) },
  stab: { name: "Metallstab", text: "Ein frei schwingender Stab: Die Teiltöne liegen beim 1-, 2,76- und 5,4-Fachen.", teile: reihe([1, 2.756, 5.404], 0.88) },
  bonang: { name: "Bonang (kleiner Kesselgong)", text: "Teiltöne beim 1-, 1,52-, 3,46- und 3,92-Fachen, gemessen an Kesselgongs aus Java.", teile: reihe([1, 1.52, 3.46, 3.92], 0.88) },
};

export function reibung(f1: number, f2: number, a1: number, a2: number): number {
  const [tief, d] = [Math.min(f1, f2), Math.abs(f2 - f1)];
  const s = 0.24 / (0.0207 * tief + 18.96);
  return Math.min(a1, a2) * (Math.exp(-3.51 * s * d) - Math.exp(-5.75 * s * d)) * 5;
}
export const faktor = (cent: number) => 2 ** (cent / 1200);
export const cent = (verhaeltnis: number) => 1200 * Math.log2(verhaeltnis);

/** Rauheit eines Klangs aus mehreren Grundtönen (in Hz), alle mit derselben Klangfarbe. */
export function rauheit(toene: number[], farbe: Farbe): number {
  const teile = toene.flatMap(f => FARBEN[farbe].teile.map(t => ({ f: f * t.f, a: t.a })));
  let r = 0;
  for (let i = 0; i < teile.length; i++) for (let j = i + 1; j < teile.length; j++) r += reibung(teile[i].f, teile[j].f, teile[i].a, teile[j].a);
  return r;
}
/** Rauheit über dem Abstand 0 … bis Cent, auf 0 … 1 gestreckt. */
export function kurve(farbe: Farbe, f0 = 262, bis = 1300, schritt = 5): { c: number; r: number }[] {
  const roh = Array.from({ length: Math.floor(bis / schritt) + 1 }, (_, i) => ({ c: i * schritt, r: rauheit([f0, f0 * faktor(i * schritt)], farbe) }));
  const min = Math.min(...roh.map(p => p.r)), max = Math.max(...roh.map(p => p.r));
  return roh.map(p => ({ c: p.c, r: (p.r - min) / (max - min || 1) }));
}
/** Täler der Kurve: Abstände, die mit dieser Klangfarbe besonders glatt klingen. */
export const taeler = (k: { c: number; r: number }[], tiefe = 0.02) =>
  k.filter((p, i) => i > 3 && i < k.length - 3 && [1, 2, 3].every(d => k[i - d].r >= p.r && k[i + d].r > p.r) && Math.min(k[i - 3].r, k[i + 3].r) - p.r > tiefe * 0.5);

export const INTERVALLE = ["Prime", "kleine Sekunde", "große Sekunde", "kleine Terz", "große Terz", "Quarte", "Tritonus", "Quinte", "kleine Sexte", "große Sexte", "kleine Septime", "große Septime", "Oktave"];
/** Reine Verhältnisse zu den Intervallen (gebräuchliche einfache Brüche) */
export const REIN: [number, number][] = [[1, 1], [16, 15], [9, 8], [6, 5], [5, 4], [4, 3], [45, 32], [3, 2], [8, 5], [5, 3], [9, 5], [15, 8], [2, 1]];

/** Nächstes Intervall und wie weit der Abstand daneben liegt, zum Beispiel »Quinte, 2 Cent höher«. */
export function intervallBei(c: number): { name: string; daneben: number } {
  const h = Math.min(12, Math.round(c / 100));
  return { name: INTERVALLE[h], daneben: Math.round(c - h * 100) };
}

export type Akkord = "dur" | "moll" | "vermindert" | "uebermaessig" | "sus4" | "sept";
export const AKKORDE: Record<Akkord, { name: string; halbtoene: number[]; rein: number[]; text: string }> = {
  dur: { name: "Dur", halbtoene: [0, 4, 7], rein: [1, 5 / 4, 3 / 2], text: "Grundton, große Terz, Quinte. Reine Verhältnisse 4 : 5 : 6." },
  moll: { name: "Moll", halbtoene: [0, 3, 7], rein: [1, 6 / 5, 3 / 2], text: "Wie Dur, nur die Terz ist klein. Reine Verhältnisse 10 : 12 : 15." },
  sus4: { name: "Vorhalt (sus4)", halbtoene: [0, 5, 7], rein: [1, 4 / 3, 3 / 2], text: "Die Quarte hält die Terz auf. Viele hören: Da kommt noch etwas." },
  sept: { name: "Septakkord", halbtoene: [0, 4, 7, 10], rein: [1, 5 / 4, 3 / 2, 16 / 9], text: "Dur mit kleiner Septime. In Klassik ein Spannungsakkord, im Blues ein Ruheklang." },
  vermindert: { name: "Vermindert", halbtoene: [0, 3, 6], rein: [1, 6 / 5, 36 / 25], text: "Zwei kleine Terzen übereinander, außen ein Tritonus." },
  uebermaessig: { name: "Übermäßig", halbtoene: [0, 4, 8], rein: [1, 5 / 4, 25 / 16], text: "Zwei große Terzen übereinander. Er hat kein klares Ziel." },
};
export const akkordFrequenzen = (a: Akkord, rein: boolean, grund = 261.63) =>
  rein ? AKKORDE[a].rein.map(v => grund * v) : AKKORDE[a].halbtoene.map(h => grund * 2 ** (h / 12));

export const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Tonleitern der Welt in Cent über dem Grundton. `genau` sagt, wie die Zahlen gemeint sind. */
export type Leiter = { id: string; name: string; ort: string; cent: number[]; farbe: Farbe; text: string; genau: string };
export const LEITERN: Leiter[] = [
  { id: "gleich", name: "Dur, gleichstufig", ort: "Klavier, weltweit im Pop", cent: [0, 200, 400, 500, 700, 900, 1100, 1200], farbe: "saite",
    text: "Die Oktave ist in 12 gleiche Schritte geteilt. So klingt jede Tonart gleich, dafür ist außer der Oktave kein Abstand ganz rein.", genau: "genau so festgelegt" },
  { id: "rein", name: "Dur, rein", ort: "Chöre, die sich nach Gehör einstimmen", cent: [0, 204, 386, 498, 702, 884, 1088, 1200], farbe: "saite",
    text: "Alle Töne stehen in einfachen Zahlenverhältnissen zum Grundton. Akkorde klingen ruhig, aber beim Wechsel der Tonart passt es nicht mehr.", genau: "aus Verhältnissen gerechnet und gerundet" },
  { id: "pyth", name: "Dur, pythagoreisch", ort: "Europa im Mittelalter", cent: [0, 204, 408, 498, 702, 906, 1110, 1200], farbe: "saite",
    text: "Nur aus reinen Quinten gebaut. Die große Terz ist weit und rau: Gelehrte des Mittelalters zählten Terzen nicht zu den vollkommenen Zusammenklängen.", genau: "aus Verhältnissen gerechnet und gerundet" },
  { id: "rast", name: "Maqam Rast", ort: "Ägypten, Syrien, Irak", cent: [0, 200, 350, 500, 700, 900, 1050, 1200], farbe: "saite",
    text: "Der dritte und der siebte Ton liegen zwischen den Klaviertasten. Wie hoch genau, ist je nach Stadt und Lied verschieden.", genau: "vereinfacht auf Vierteltöne; gespielt wird feiner" },
  { id: "bhairav", name: "Raga Bhairav", ort: "Nordindien und Pakistan", cent: [0, 112, 386, 498, 702, 814, 1088, 1200], farbe: "saite",
    text: "Kleine Schritte neben großen. Zu einem Raga gehören außer den Tönen auch Verzierungen, wichtige Töne und eine Tageszeit, hier der Morgen.", genau: "gerechnete Näherung; Töne werden gezogen und verziert" },
  { id: "penta", name: "Fünftonleiter aus Quinten", ort: "China und viele andere Länder", cent: [0, 204, 408, 702, 906, 1200], farbe: "saite",
    text: "Fünf Töne aus aufeinanderfolgenden Quinten. In China ist diese Rechnung seit über 2000 Jahren aufgeschrieben.", genau: "aus Verhältnissen gerechnet und gerundet" },
  { id: "slendro", name: "Slendro", ort: "Java, Indonesien", cent: [0, 231, 474, 717, 955, 1208], farbe: "stab",
    text: "Fünf fast gleich große Schritte. Jedes Gamelan ist in sich gestimmt und klingt anders als das im Nachbardorf.", genau: "Mittelwert aus vielen javanischen Gamelans, gemessen von Surjodiningrat und anderen; jedes einzelne weicht ab" },
  { id: "pelog", name: "Pelog", ort: "Java, Indonesien", cent: [0, 120, 258, 539, 675, 785, 943, 1206], farbe: "stab",
    text: "Sieben sehr ungleiche Schritte, von denen ein Stück meist fünf benutzt. Die Oktave ist oft etwas weiter als 1200 Cent.", genau: "Mittelwert aus vielen javanischen Gamelans, gemessen von Surjodiningrat und anderen; jedes einzelne weicht ab" },
  { id: "thai", name: "Siebenstufig aus Thailand", ort: "Thailand", cent: [0, 171, 343, 514, 686, 857, 1029, 1200], farbe: "stab",
    text: "Sieben annähernd gleiche Schritte. Wie gleich sie wirklich sind, darüber streiten Forschende.", genau: "gerechnetes Modell, Messungen weichen ab" },
];

/** Schwebung: Zahl der Lautstärkestöße je Sekunde. */
export const schwebung = (f1: number, f2: number) => Math.abs(f1 - f2);
