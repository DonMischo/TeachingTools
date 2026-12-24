/** Reize und die Fühler, die sich dabei melden, das Ratespiel dazu und der Zweipunkt-Test. */

export type Fuehler = "corpusculum-tactus" | "cellula-tactus" | "corpusculum-lamellosum" | "corpusculum-ruffini" | "terminatio-nervi-libera";
export const FUEHLER: Fuehler[] = ["corpusculum-tactus", "cellula-tactus", "corpusculum-lamellosum", "corpusculum-ruffini", "terminatio-nervi-libera"];

export type Reiz = "feder" | "druck" | "handy" | "dehnung" | "eis" | "kaktus";
export const REIZE: { id: Reiz; name: string; fuehler: Fuehler; text: string }[] = [
  { id: "feder", name: "Feder streicht", fuehler: "corpusculum-tactus", text: "Die Meissner-Körperchen melden sich: nur, wenn die Berührung beginnt und wenn sie endet." },
  { id: "druck", name: "Fester Druck", fuehler: "cellula-tactus", text: "Die Merkel-Zellen melden sich, und zwar so lange, wie der Druck anhält." },
  { id: "handy", name: "Handy brummt", fuehler: "corpusculum-lamellosum", text: "Die Vater-Pacini-Körperchen tief in der Haut melden das Zittern." },
  { id: "dehnung", name: "Haut wird gedehnt", fuehler: "corpusculum-ruffini", text: "Die Ruffini-Körperchen melden, dass die Haut gedehnt wird." },
  { id: "eis", name: "Eiswürfel", fuehler: "terminatio-nervi-libera", text: "Freie Nervenendigungen melden: kalt." },
  { id: "kaktus", name: "Kaktusstachel", fuehler: "terminatio-nervi-libera", text: "Freie Nervenendigungen melden: Schmerz." },
];

/** Ein Durchlauf: Der Gegenstand kommt, berührt von BEGINN bis ENDE und geht wieder (Sekunden). */
export const RUNDE = 4, BEGINN = 0.6, ENDE = 3.2;
export const beruehrt = (t: number) => t >= BEGINN && t < ENDE;
/** Sendet der Fühler zu diesem Reiz gerade Impulse? */
export const feuert = (reiz: Reiz, t: number) => beruehrt(t) && (reiz !== "feder" || t < BEGINN + 0.4 || t >= ENDE - 0.4);

export const RAETSEL: { text: string; fuehler: Fuehler }[] = [
  { text: "Eine Fliege landet auf deiner Hand und läuft los.", fuehler: "corpusculum-tactus" },
  { text: "Das Lineal wird auf den Tisch geklopft, und deine Hand auf der Platte spürt das feine Zittern.", fuehler: "corpusculum-lamellosum" },
  { text: "Du hältst still eine Münze zwischen den Fingern und spürst die ganze Zeit ihre Kante.", fuehler: "cellula-tactus" },
  { text: "Ein Dorn piekst dich.", fuehler: "terminatio-nervi-libera" },
  { text: "Du machst eine Faust, und die Haut auf dem Handrücken spannt sich.", fuehler: "corpusculum-ruffini" },
  { text: "Du fasst ein Glas mit eiskaltem Wasser an.", fuehler: "terminatio-nervi-libera" },
];

export type Stelle = "finger" | "lippe" | "handflaeche" | "unterarm" | "ruecken";
/** Abstand in mm, ab dem man etwa zwei Spitzen spürt. */
export const STELLEN: { id: Stelle; name: string; schwelle: number }[] = [
  { id: "finger", name: "Fingerkuppe", schwelle: 3 },
  { id: "lippe", name: "Lippe", schwelle: 3 },
  { id: "handflaeche", name: "Handfläche", schwelle: 10 },
  { id: "unterarm", name: "Unterarm", schwelle: 35 },
  { id: "ruecken", name: "Rücken", schwelle: 40 },
];
export const spuertZwei = (stelle: Stelle, mm: number) => mm >= STELLEN.find(s => s.id === stelle)!.schwelle;
