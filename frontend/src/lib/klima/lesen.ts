/** Klimadiagramme lesen, vergleichen und zeichnen: Antworten prüfen (Blatt »Klimadiagramme«). */
import { arid, aride, hauptklima, mittelT, regenzeit, spanne, summeP, MONATE, REGEN, type Haupt, type Regen, type Werte } from "./diagramm";
import { STATIONEN, type Station } from "./stationen";
import { z } from "@/lib/bausteine/zahlen";

const EPS = 1e-9;
/** Fast gleich warme Monate (bis 0,3 °C Unterschied) zählen auch als richtig. */
export const istWaermster = (w: Werte, m: number) => w.t[m] >= Math.max(...w.t) - 0.3 - EPS;
export const istKaeltester = (w: Werte, m: number) => w.t[m] <= Math.min(...w.t) + 0.3 + EPS;

export type Bereich = { von: number; bis: number; ok: boolean };
/** Drei Bereiche, der richtige Wert liegt nie am Rand. `nr` verschiebt, welcher davon stimmt. */
export function bereiche(w: Werte, nr: number): Bereich[] {
  const mitte = Math.round(spanne(w));
  let platz = nr % 3;
  while (platz > 0 && mitte - 4 - 8 * platz < 0) platz--;
  const start = Math.max(0, mitte - 4 - 8 * platz);
  return [0, 1, 2].map(i => ({ von: start + 8 * i, bis: start + 8 * (i + 1), ok: i === platz }));
}

/** Monate, in denen die Säule fast genau an die rote Linie reicht (bis 4 mm) */
const knapp = (w: Werte, m: number) => w.t[m] > 0 && Math.abs(w.p[m] - 2 * w.t[m]) <= 4 + EPS;
export function trockenZahlOk(w: Werte, n: number): boolean {
  const sicher = w.t.map((_, m) => m).filter(m => arid(w, m) && !knapp(w, m)).length;
  const moeglich = w.t.map((_, m) => m).filter(m => arid(w, m) || knapp(w, m)).length;
  return n >= sicher && n <= moeglich;
}

/**
 * Wann fällt der meiste Regen? In den Tropen rechnet `regenzeit` mit den Halbjahren; wer die sechs warmen
 * Monate vergleicht, liest das Diagramm auch richtig (in Bamako liegt der Regen in den etwas kühleren).
 */
export function regenOk(w: Werte, r: Regen): boolean {
  if (r === regenzeit(w)) return true;
  if (spanne(w) >= 9 || Math.min(...w.t) <= 15) return false;
  const warm = w.t.map((t, m) => [t, m]).sort((a, b) => b[0] - a[0]).slice(0, 6).reduce((s, [, m]) => s + w.p[m], 0) / summeP(w);
  return r === (warm > 0.7 ? "sommer" : warm < 0.36 ? "winter" : "ganzjaehrig");
}

/** `warm` und `kalt`: die angetippten Monate, damit der Text zu den Antworten passt */
export function steckbrief(s: Station, warm: number, kalt: number): string {
  const max = s.t[warm], min = s.t[kalt], trocken = aride(s).length;
  return `Am wärmsten ist es im ${MONATE[warm]} (${z(max, 1)} °C), am kältesten im ${MONATE[kalt]} (${z(min, 1)} °C). `
    + `Dazwischen liegen ${z(max - min, 1)} °C. Regen fällt ${REGEN[regenzeit(s)]}. `
    + (trocken === 0 ? "Kein Monat ist trocken." : trocken === 1 ? "Ein Monat ist trocken." : `${trocken} Monate sind trocken.`);
}

/** Erlaubter Fehler beim Zeichnen */
export const DARF_T = 1;
export const darfP = (soll: number) => (soll > 100 ? 20 : 4);
export type Fehler = { monat: number; text: string };
export function zeichenFehler(ist: Werte, soll: Werte): Fehler[] {
  return MONATE.flatMap((_, m) => {
    const teile: string[] = [];
    const dt = ist.t[m] - soll.t[m], dp = ist.p[m] - soll.p[m];
    if (Math.abs(dt) > DARF_T + EPS) teile.push(`der rote Punkt liegt zu ${dt > 0 ? "hoch" : "tief"}`);
    if (Math.abs(dp) > darfP(soll.p[m]) + EPS) teile.push(`die blaue Säule ist zu ${dp > 0 ? "hoch" : "niedrig"}`);
    return teile.length ? [{ monat: m, text: teile.join(", ") }] : [];
  });
}

/** Mittlerer Unterschied je Monat: 1 °C zählt so viel wie 10 mm. */
export const abstand = (a: Werte, b: Werte) => a.t.reduce((s, t, m) => s + Math.abs(t - b.t[m]) + Math.abs(a.p[m] - b.p[m]) / 10, 0) / 12;
export const aehnliche = (w: Werte, n = 3): Station[] => [...STATIONEN].sort((a, b) => abstand(w, a) - abstand(w, b)).slice(0, n);

const HAUPT: Record<Haupt, string> = {
  A: "Es ist das ganze Jahr heiß: ein Klima der Tropen.",
  B: "Es fällt wenig Regen für diese Wärme: ein trockenes Klima.",
  C: "Die Winter sind mild: ein gemäßigtes Klima.",
  D: "Die Sommer sind warm, die Winter richtig kalt: ein kühles Klima mit Frostwintern.",
  E: "Selbst der wärmste Monat bleibt unter 10 °C: ein kaltes Klima ohne Bäume.",
};
export function auswertung(w: Werte): string {
  const trocken = aride(w).length;
  return `Im Mittel ist es ${z(mittelT(w), 1)} °C warm, im Jahr fallen ${z(summeP(w), 0)} mm Niederschlag. `
    + `Am wärmsten ist der ${MONATE[w.t.indexOf(Math.max(...w.t))]}, am kältesten der ${MONATE[w.t.indexOf(Math.min(...w.t))]}. `
    + `Dazwischen liegen ${z(spanne(w), 1)} °C. Regen fällt ${REGEN[regenzeit(w)]}. Trockene Monate: ${trocken}. ${HAUPT[hauptklima(w)]}`;
}


export type Paar = { id: string; a: string; b: string; frage: string; antworten: string[]; richtig: number; /** nach einer falschen Antwort */ hinweis: string; erklaerung: string };
export const PAARE: Paar[] = [
  { id: "see-land", a: "dublin", b: "moskau", frage: "Welcher Ort hat Landklima, liegt also weit weg vom Meer?", antworten: ["Dublin", "Moskau"], richtig: 1,
    hinweis: "Vergleiche Sommer und Winter: Wo liegen wärmster und kältester Monat weiter auseinander?",
    erklaerung: "Land wird schnell warm und schnell kalt. Darum hat Moskau heiße Sommer und kalte Winter: Kontinentalität. Am Meer gleicht das Wasser aus: Maritimität, das Seeklima von Dublin." },
  { id: "halbkugel", a: "athen", b: "kapstadt", frage: "Warum ist es in Kapstadt im Januar warm?", antworten: ["Kapstadt liegt näher am Nordpol.", "Kapstadt liegt auf der Südhalbkugel. Dort ist im Januar Sommer.", "In Kapstadt scheint die Sonne nur im Januar."], richtig: 1,
    hinweis: "Sieh dir beide roten Linien an: In welchen Monaten ist es in Athen warm, in welchen in Kapstadt?",
    erklaerung: "Südlich vom Äquator sind die Jahreszeiten vertauscht. Wenn wir Winter haben, ist in Kapstadt Sommer." },
  { id: "hoehe", a: "manaus", b: "quito", frage: "Beide liegen nahe am Äquator. Warum ist Quito viel kühler?", antworten: ["Quito liegt 2820 m hoch in den Bergen.", "Quito liegt viel weiter im Norden.", "In Quito regnet es nie."], richtig: 0,
    hinweis: "Beide liegen fast am Äquator. Was ist an der Lage von Quito noch besonders?",
    erklaerung: "Je höher du kommst, desto kühler wird es: etwa 6 °C je 1000 m." },
  { id: "berge", a: "bergen", b: "erfurt", frage: "Warum fällt in Bergen viel mehr Regen als in Erfurt?", antworten: ["In Bergen ist es viel heißer.", "Bergen liegt weiter weg vom Meer.", "Feuchte Meeresluft steigt in Bergen an den Bergen auf und regnet sich aus."], richtig: 2,
    hinweis: "Die Temperaturen sind ähnlich. Denk an das Meer und an die Berge.",
    erklaerung: "Steigt Luft auf, kühlt sie ab und es regnet. Bergen liegt am Meer vor hohen Bergen. Erfurt liegt hinter Bergen, im Regenschatten." },
  { id: "kueste", a: "mumbai", b: "lima", frage: "Beide liegen am Meer. Warum ist Lima so trocken?", antworten: ["Vor Lima fließt kaltes Wasser. Die kalte Luft steigt nicht auf.", "Lima liegt mitten im Land.", "In Lima ist es zu kalt zum Regnen."], richtig: 0,
    hinweis: "Beide liegen an der Küste und in Lima ist es warm genug für Regen. Was für Wasser ist vor der Küste?",
    erklaerung: "Kalte Luft bleibt unten, es bilden sich kaum Regenwolken. In Mumbai weht im Sommer der Monsun: ein Wind, der mit den Jahreszeiten die Richtung wechselt und dann viel Regen vom Meer bringt." },
];
