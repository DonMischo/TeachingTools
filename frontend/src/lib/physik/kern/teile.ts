/**
 * Die Grundteile: wie sie heißen, was man an ihnen einstellt, welche Gestalt
 * sie haben und wie schwer sie sind.
 *
 * Die Gestalt steht hier einmal und wird von allen gelesen — vom Löser, von
 * der Zeichnung und vom Treffertest. Liefen die auseinander, rollte eine
 * Murmel sichtbar neben dem Brett entlang.
 *
 * Die Masse folgt aus Werkstoff und Volumen, nicht aus einer Zahl, die man
 * irgendwo einträgt: ein Brett aus Stahl ist schwerer als eines aus Holz,
 * ohne dass man es sagen muss. Wer eine bestimmte Masse braucht, gibt sie vor
 * — dann gilt die, und die Dichte richtet sich danach.
 */
import { bogen, formatiere } from "../einheiten";
import { DIELEKTRIKA } from "./kondensator";
import { GLAESER, prismaKasten } from "./prisma";
import { STAB_STOFFE, TUCH_STOFFE } from "./reibung";
import { FESTSTOFF_AUSWAHL, feststoff } from "../material";
import type { ParameterDef, Punkt } from "../typen";
import type { Teil, TeilArt } from "./modell";

/** Gestalt in Teilkoordinaten. Kasten und Kreis genügen fürs Erste, die Kapsel für Stangen. */
export type Form =
  | { art: "kasten"; mitte: Punkt; b: number; h: number; winkel?: number }
  | { art: "kreis"; mitte: Punkt; r: number }
  | { art: "kapsel"; a: Punkt; b: Punkt; r: number };

export interface TeilTyp {
  art: TeilArt;
  name: string;
  icon: string;
  parameter: ParameterDef[];
  /** Die Gestalt — eine oder mehrere Formen, alle starr verbunden. */
  formen: (t: Teil) => Form[];
  /** Das Volumen in m³, aus dem mit der Dichte die Masse wird. */
  volumen: (t: Teil) => number;
}

const STOFF = (standard: number): ParameterDef => ({
  schluessel: "stoff", name: "Werkstoff", einheit: "", standard, min: 0,
  max: FESTSTOFF_AUSWAHL.length - 1, optionen: FESTSTOFF_AUSWAHL,
});

/**
 * Welcher Anteil der aufgenommenen Leistung als Licht hinausgeht.
 *
 * Der Rest wird Wärme — bei einer Glühlampe ist das der größte Teil, und
 * genau das ist die Zahl, an der man im Unterricht sieht, warum sie verboten
 * wurde.
 */
const WIRKUNGSGRAD = (standard: number): ParameterDef => ({
  schluessel: "wirkungsgrad", name: "Anteil als Licht", einheit: "", anzeige: "%",
  standard, min: 0, max: 1,
});

/**
 * Wie dick eine Linse an ihrer dicksten Stelle ist.
 *
 * Eine kurze Brennweite heißt starke Krümmung heißt dickes Glas — das sieht
 * man einer Linse an, und deshalb folgt die Gestalt hier der Brennweite statt
 * einer eigenen Einstellung. Für eine Zerstreuungslinse ist es die Dicke des
 * Randes; ihre Mitte ist dünn.
 */
export function linsenDicke(t: Teil): number {
  const d = t.werte.durchmesser ?? 0.12;
  const f = Math.abs(t.werte.brennweite ?? 0.25);
  return Math.min(d * 0.4, Math.max(0.006, (d * 0.1 * 0.25) / Math.max(0.02, f)));
}

/** 0 heißt: aus dem Werkstoff berechnen. */
const MASSE_VORGABE: ParameterDef = {
  schluessel: "masseVorgabe", name: "Masse vorgeben", einheit: "kg", standard: 0, min: 0, max: 50,
};

const w = (t: Teil, k: string, ersatz: number) => t.werte[k] ?? ersatz;

/**
 * Ein Zahnrad: Nabe und Zähne.
 *
 * Box2D v3 hat kein Zahnradgelenk mehr — zwei Zahnräder greifen hier
 * wirklich ineinander, mit Zähnen, die sich berühren. Das ist ehrlicher als
 * eine erzwungene Kopplung: ein zu großer Abstand greift nicht, und bei zu
 * wenig Zähnen rutscht es durch, genau wie im Baukasten aus Blech.
 */
function zahnradFormen(t: Teil): Form[] {
  const r = Math.max(0.02, w(t, "durchmesser", 0.2)) / 2;
  const z = Math.max(6, Math.round(w(t, "zaehne", 12)));
  const teilung = (2 * Math.PI * r) / z;
  const hoehe = teilung * 0.5, breite = teilung * 0.45;
  const formen: Form[] = [{ art: "kreis", mitte: { x: 0, y: 0 }, r: r - hoehe / 2 }];
  for (let i = 0; i < z; i++) {
    const winkel = (i / z) * 2 * Math.PI;
    formen.push({
      art: "kasten",
      mitte: { x: r * Math.cos(winkel), y: r * Math.sin(winkel) },
      b: hoehe, h: breite, winkel,
    });
  }
  return formen;
}

/**
 * Ein elektrisches Bauteil: ein Kasten mit zwei Anschlüssen, links und rechts.
 *
 * Alle sehen gleich aus, weil alle dasselbe sind — zwei Klemmen und etwas
 * dazwischen. Welchen Anschluss man meint, sagt die Seite, auf die man tippt;
 * ein eigener Anschluss-Begriff im Modell wäre dafür zu viel.
 */
const ELEKTRISCH_TIEFE = 0.04;
function elektrisch(
  art: TeilArt, name: string, icon: string, b: number, h: number, masse: number, parameter: ParameterDef[],
): TeilTyp {
  return {
    art, name, icon,
    parameter: [...parameter, { ...MASSE_VORGABE, standard: masse }],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b, h }],
    volumen: () => b * h * ELEKTRISCH_TIEFE,
  };
}

/** Die elektrischen Bauteile — sie hängen am Stromkreis statt am Werkstoff. */
export const ELEKTRISCHE_ARTEN = new Set<TeilArt>(["batterie", "widerstand", "lampe", "schalter", "motor", "strahler", "spule", "diode", "led", "lautsprecher", "ldr", "solarzelle", "wechselquelle", "oszilloskop", "tastkopf", "kondensator", "plattenkondensator", "voltmeter", "amperemeter", "zaehler"]);
export const istElektrisch = (art: TeilArt | string) => ELEKTRISCHE_ARTEN.has(art as TeilArt);

/**
 * Die beiden Anschlüsse in Teilkoordinaten: 0 links, 1 rechts.
 *
 * Welcher gemeint ist, entscheidet allein das Vorzeichen von x — wer auf die
 * linke Hälfte tippt, meint den linken.
 */
export function pole(t: Teil): [Punkt, Punkt] {
  const form = teilTyp(t.art)?.formen(t)[0];
  const b = form?.art === "kasten" ? form.b : 0.1;
  return [{ x: -b / 2, y: 0 }, { x: b / 2, y: 0 }];
}

/** An welchem Anschluss ein Punkt des Teils sitzt. */
export const polAn = (lokal: Punkt): 0 | 1 => (lokal.x < 0 ? 0 : 1);

export const TEILE: TeilTyp[] = [
  {
    art: "brett",
    name: "Brett",
    icon: "🪵",
    parameter: [
      { schluessel: "laenge", name: "Länge", einheit: "m", standard: 0.6, min: 0.05, max: 3 },
      { schluessel: "dicke", name: "Dicke", einheit: "m", standard: 0.02, min: 0.005, max: 0.2 },
      { schluessel: "tiefe", name: "Breite (in die Tiefe)", einheit: "m", standard: 0.1, min: 0.01, max: 0.5 },
      STOFF(0),
      MASSE_VORGABE,
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "laenge", 0.6), h: w(t, "dicke", 0.02) }],
    volumen: t => w(t, "laenge", 0.6) * w(t, "dicke", 0.02) * w(t, "tiefe", 0.1),
  },
  {
    art: "stange",
    name: "Stange",
    icon: "🥢",
    parameter: [
      { schluessel: "laenge", name: "Länge", einheit: "m", standard: 0.5, min: 0.02, max: 3 },
      { schluessel: "durchmesser", name: "Durchmesser", einheit: "m", standard: 0.012, min: 0.002, max: 0.1 },
      {
        // Von vorn sieht man eine Stange, die aus der Wand ragt, nur als Kreis
        // — und genau so wirkt sie auch: ein Stift, gegen den etwas stößt, an
        // dem etwas hängt, um den sich etwas dreht.
        schluessel: "stirn", name: "Ansicht", einheit: "", standard: 0, min: 0, max: 1,
        optionen: [{ wert: 0, name: "längs" }, { wert: 1, name: "von vorn (Stift)" }],
      },
      STOFF(1),
      MASSE_VORGABE,
    ],
    formen: t => {
      const r = w(t, "durchmesser", 0.012) / 2;
      if (w(t, "stirn", 0) >= 0.5) return [{ art: "kreis", mitte: { x: 0, y: 0 }, r }];
      const halb = Math.max(0, w(t, "laenge", 0.5) / 2 - r);
      return [{ art: "kapsel", a: { x: -halb, y: 0 }, b: { x: halb, y: 0 }, r }];
    },
    // Dieselbe Stange wiegt gleich viel, ob man sie längs oder von vorn sieht.
    volumen: t => Math.PI * (w(t, "durchmesser", 0.012) / 2) ** 2 * w(t, "laenge", 0.5),
  },
  {
    art: "klotz",
    name: "Klotz",
    icon: "🧱",
    parameter: [
      { schluessel: "breite", name: "Breite", einheit: "m", standard: 0.1, min: 0.01, max: 1 },
      { schluessel: "hoehe", name: "Höhe", einheit: "m", standard: 0.1, min: 0.01, max: 1 },
      { schluessel: "tiefe", name: "Tiefe", einheit: "m", standard: 0.1, min: 0.01, max: 1 },
      STOFF(0),
      MASSE_VORGABE,
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "breite", 0.1), h: w(t, "hoehe", 0.1) }],
    volumen: t => w(t, "breite", 0.1) * w(t, "hoehe", 0.1) * w(t, "tiefe", 0.1),
  },
  {
    // Das Thermometer ist ein kleines Glasröhrchen: es hat die Temperatur dessen, woran es hängt (Schraube leitet Wärme).
    art: "thermometer",
    name: "Thermometer",
    icon: "🌡️",
    parameter: [STOFF(2), MASSE_VORGABE],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.03, h: 0.14 }],
    volumen: () => 3e-6,
  },
  {
    art: "kugel",
    name: "Murmel",
    icon: "🔵",
    parameter: [
      { schluessel: "durchmesser", name: "Durchmesser", einheit: "m", standard: 0.02, min: 0.004, max: 0.3 },
      STOFF(2),
      MASSE_VORGABE,
    ],
    formen: t => [{ art: "kreis", mitte: { x: 0, y: 0 }, r: w(t, "durchmesser", 0.02) / 2 }],
    volumen: t => (Math.PI / 6) * w(t, "durchmesser", 0.02) ** 3,
  },
  {
    art: "scheibe",
    name: "Scheibe",
    icon: "⚙️",
    parameter: [
      { schluessel: "durchmesser", name: "Durchmesser", einheit: "m", standard: 0.2, min: 0.01, max: 2 },
      { schluessel: "dicke", name: "Dicke", einheit: "m", standard: 0.02, min: 0.002, max: 0.3 },
      STOFF(0),
      MASSE_VORGABE,
    ],
    formen: t => [{ art: "kreis", mitte: { x: 0, y: 0 }, r: w(t, "durchmesser", 0.2) / 2 }],
    volumen: t => Math.PI * (w(t, "durchmesser", 0.2) / 2) ** 2 * w(t, "dicke", 0.02),
  },
  {
    art: "zahnrad",
    name: "Zahnrad",
    icon: "⚙️",
    parameter: [
      { schluessel: "durchmesser", name: "Teilkreis", einheit: "m", standard: 0.2, min: 0.04, max: 1 },
      { schluessel: "zaehne", name: "Zähne", einheit: "", standard: 12, min: 6, max: 40 },
      { schluessel: "dicke", name: "Dicke", einheit: "m", standard: 0.02, min: 0.002, max: 0.2 },
      STOFF(1),
      MASSE_VORGABE,
    ],
    formen: zahnradFormen,
    volumen: t => Math.PI * (w(t, "durchmesser", 0.2) / 2) ** 2 * w(t, "dicke", 0.02),
  },
  {
    art: "massestueck",
    name: "Massestück",
    icon: "🏋️",
    // Beim Massestück ist die Masse das Wesentliche — sie steht drauf. Die
    // Größe folgt ihr, wie bei einem Satz Gewichte aus Messing.
    parameter: [
      { schluessel: "masse", name: "Masse", einheit: "kg", standard: 0.1, min: 0.001, max: 50 },
    ],
    formen: t => {
      const s = massestueckKante(w(t, "masse", 0.1));
      return [{ art: "kasten", mitte: { x: 0, y: 0 }, b: s, h: s }];
    },
    volumen: t => massestueckKante(w(t, "masse", 0.1)) ** 3,
  },

  {
    art: "linse",
    name: "Linse",
    icon: "🔎",
    parameter: [
      { schluessel: "durchmesser", name: "Durchmesser", einheit: "m", standard: 0.12, min: 0.02, max: 0.6 },
      {
        // Die Brennweite steht am echten Glas auch drauf; sie aus Krümmung und
        // Brechzahl auszurechnen wäre genauer und für den Unterricht im Weg.
        schluessel: "brennweite", name: "Brennweite", einheit: "m", standard: 0.25, min: -2, max: 2,
      },
      MASSE_VORGABE,
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: linsenDicke(t), h: w(t, "durchmesser", 0.12) }],
    volumen: t => linsenDicke(t) * w(t, "durchmesser", 0.12) * 0.03,
  },
  {
    art: "spiegel",
    name: "Spiegel",
    icon: "🪞",
    parameter: [
      { schluessel: "durchmesser", name: "Länge", einheit: "m", standard: 0.2, min: 0.02, max: 1 },
      MASSE_VORGABE,
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.01, h: w(t, "durchmesser", 0.2) }],
    volumen: t => 0.01 * w(t, "durchmesser", 0.2) * 0.03,
  },

  {
    // Der Glasblock: ein Quader aus Glas. Das Licht wird an zwei parallelen Flächen gebrochen und seitlich versetzt.
    art: "glasblock",
    name: "Glasblock",
    icon: "🧊",
    parameter: [
      { schluessel: "dicke", name: "Dicke (in Strahlrichtung)", einheit: "m", standard: 0.12, min: 0.02, max: 0.4 },
      { schluessel: "hoehe", name: "Höhe", einheit: "m", standard: 0.3, min: 0.05, max: 0.6 },
      {
        schluessel: "glas", name: "Glas", einheit: "", standard: 0, min: 0, max: 2,
        optionen: GLAESER.map(g => ({ wert: g.wert, name: g.name })),
      },
      MASSE_VORGABE,
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "dicke", 0.12), h: w(t, "hoehe", 0.3) }],
    volumen: t => w(t, "dicke", 0.12) * w(t, "hoehe", 0.3) * 0.05,
  },
  {
    // Das Gitter: viele feine Spalte. Jeder Strahl wird in Ordnungen gebeugt; wo, rechnet `optik.ts`.
    art: "gitter",
    name: "Beugungsgitter",
    icon: "▤",
    parameter: [
      { schluessel: "durchmesser", name: "Breite", einheit: "m", standard: 0.1, min: 0.02, max: 0.4 },
      {
        schluessel: "striche", name: "Striche pro Millimeter", einheit: "", standard: 300, min: 50, max: 1000,
        optionen: [80, 100, 300, 600, 1000].map(wert => ({ wert, name: `${wert} / mm` })),
      },
      MASSE_VORGABE,
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.008, h: w(t, "durchmesser", 0.1) }],
    volumen: t => 0.008 * w(t, "durchmesser", 0.1) * 0.03,
  },
  {
    // Das Prisma: die Form ist ein Dreieck, der Kasten darunter nur der Rahmen für die Mechanik.
    // Den Strahl rechnet `optik.ts` an den drei echten Flächen.
    art: "prisma",
    name: "Prisma",
    icon: "🔺",
    parameter: [
      { schluessel: "winkel", name: "Brechender Winkel", einheit: "rad", anzeige: "grad", standard: bogen(60), min: bogen(20), max: bogen(90) },
      { schluessel: "seite", name: "Schenkellänge", einheit: "m", standard: 0.14, min: 0.05, max: 0.4 },
      {
        schluessel: "glas", name: "Glas", einheit: "", standard: 1, min: 0, max: 2,
        optionen: GLAESER.map(g => ({ wert: g.wert, name: g.name })),
      },
      MASSE_VORGABE,
    ],
    formen: t => { const k = prismaKasten(t.werte); return [{ art: "kasten", mitte: { x: 0, y: 0 }, b: k.b, h: k.h }]; },
    volumen: t => { const k = prismaKasten(t.werte); return 0.5 * k.b * k.h * 0.05; },
  },

  elektrisch("batterie", "Batterie", "🔋", 0.12, 0.07, 0.3, [
    { schluessel: "spannung", name: "Spannung", einheit: "V", standard: 4.5, min: 0, max: 24, bedienung: true },
    { schluessel: "innenwiderstand", name: "Innenwiderstand", einheit: "Ohm", standard: 0.5, min: 0, max: 20 },
  ]),
  // Die Steckdose im Zeitlupenmaß: Netzstrom schwingt mit 50 Hz, das könnte hier kein Auge verfolgen.
  // Mit 0,2 bis 5 Hz sieht man die Spannung steigen und fallen; die Formeln (X_L = 2πfL) sind dieselben.
  elektrisch("wechselquelle", "Wechselspannung", "∿", 0.12, 0.07, 0.3, [
    { schluessel: "spitze", name: "Spitzenspannung", einheit: "V", standard: 6, min: 0, max: 24, bedienung: true },
    { schluessel: "frequenz", name: "Frequenz (Zeitlupe)", einheit: "Hz", standard: 1, min: 0.2, max: 5, bedienung: true },
    { schluessel: "innenwiderstand", name: "Innenwiderstand", einheit: "Ohm", standard: 0.5, min: 0, max: 20 },
  ]),
  elektrisch("widerstand", "Widerstand", "🧱", 0.1, 0.04, 0.02, [
    { schluessel: "widerstand", name: "Widerstand", einheit: "Ohm", standard: 100, min: 0.1, max: 10000 },
  ]),
  elektrisch("lampe", "Lämpchen", "💡", 0.08, 0.08, 0.03, [
    { schluessel: "widerstand", name: "Widerstand", einheit: "Ohm", standard: 20, min: 0.5, max: 2000 },
    { schluessel: "nennleistung", name: "Nennleistung", einheit: "W", standard: 1, min: 0.05, max: 100 },
    WIRKUNGSGRAD(0.1),
  ]),
  // Halbleiter: ein Strom, der nur in einer Richtung fließt. Anode ist der rechte Anschluss
  // (das Dreieck zeigt nach links, zur Kathode), die Kennlinie steht in `halbleiter.ts`.
  elektrisch("diode", "Diode", "➡️", 0.08, 0.04, 0.01, [
    { schluessel: "fluss", name: "Flussspannung bei 10 mA", einheit: "V", standard: 0.7, min: 0.2, max: 4 },
  ]),
  // Licht und Halbleiter: der Fotowiderstand sinkt mit dem Licht, die Solarzelle liefert einen Photostrom.
  elektrisch("ldr", "Fotowiderstand (LDR)", "🌗", 0.06, 0.04, 0.01, [
    { schluessel: "r10", name: "Widerstand bei 10 lx", einheit: "Ohm", standard: 10000, min: 1000, max: 100000 },
    // Wer keinen Strahler aufstellen will, dreht hier das Licht auf — wie eine Lampe über dem Tisch.
    { schluessel: "zusatz", name: "Zusatzlicht", einheit: "lx", standard: 0, min: 0, max: 5000, bedienung: true },
  ]),
  elektrisch("solarzelle", "Solarzelle", "☀️", 0.1, 0.05, 0.03, [
    { schluessel: "flaeche", name: "Fläche des Moduls", einheit: "m^2", standard: 0.01, min: 0.002, max: 0.05 },
    { schluessel: "zellen", name: "Zellen in Reihe", einheit: "", standard: 4, min: 1, max: 8 },
    { schluessel: "fluss", name: "Flussspannung je Zelle bei 10 mA", einheit: "V", standard: 0.4, min: 0.25, max: 0.6 },
    { schluessel: "zusatz", name: "Zusatzlicht", einheit: "lx", standard: 0, min: 0, max: 120000, bedienung: true },
  ]),
  elektrisch("led", "Leuchtdiode", "🔴", 0.06, 0.06, 0.01, [
    { schluessel: "fluss", name: "Flussspannung bei 10 mA", einheit: "V", standard: 2, min: 0.5, max: 4 },
    { schluessel: "nennleistung", name: "Volle Helligkeit bei", einheit: "W", standard: 0.04, min: 0.005, max: 1 },
    WIRKUNGSGRAD(0.25),
  ]),
  // Kondensatoren: siehe `kondensator.ts`. Der Elko hat eine gewählte Kapazität, der Plattenkondensator
  // rechnet sie aus der Bauform — und lässt sich im Versuch verstellen.
  elektrisch("kondensator", "Kondensator (Elko)", "🥫", 0.1, 0.06, 0.03, [
    {
      schluessel: "kapazitaet", name: "Kapazität", einheit: "F", standard: 2.2e-3, min: 1e-5, max: 1e-2,
      optionen: [1e-5, 1e-4, 4.7e-4, 1e-3, 2.2e-3, 4.7e-3, 1e-2].map(wert => ({ wert, name: formatiere(wert, "F") })),
    },
    { schluessel: "vorspannung", name: "Anfangsspannung (vorgeladen)", einheit: "V", standard: 0, min: -24, max: 24 },
    {
      schluessel: "nennspannung", name: "Nennspannung (Durchschlag darüber)", einheit: "V", standard: 50, min: 3, max: 100,
      optionen: [6.3, 10, 16, 25, 50, 100].map(wert => ({ wert, name: formatiere(wert, "V") })),
    },
  ]),
  elektrisch("plattenkondensator", "Plattenkondensator", "▥", 0.14, 0.12, 0.2, [
    { schluessel: "flaeche", name: "Plattenfläche", einheit: "m^2", standard: 0.01, min: 0.002, max: 0.04 },
    { schluessel: "abstand", name: "Plattenabstand", einheit: "m", standard: 0.002, min: 0.0005, max: 0.01, bedienung: true },
    {
      schluessel: "epsr", name: "Dielektrikum", einheit: "", standard: 1, min: 1, max: 80, bedienung: true,
      optionen: DIELEKTRIKA,
    },
  ]),
  // Gas: siehe `gas.ts`. Das Gas hat die Temperatur des Teils; geheizt wird am Teil.
  {
    art: "gaszylinder",
    name: "Gaszylinder",
    icon: "🧯",
    parameter: [
      { schluessel: "durchmesser", name: "Durchmesser", einheit: "m", standard: 0.06, min: 0.02, max: 0.15 },
      { schluessel: "laenge", name: "Länge des Zylinders", einheit: "m", standard: 0.2, min: 0.05, max: 0.5 },
      { schluessel: "hoehe", name: "Anfangshöhe des Kolbens", einheit: "m", standard: 0.1, min: 0.01, max: 0.45 },
      { schluessel: "last", name: "Last auf dem Kolben", einheit: "kg", standard: 0.5, min: 0, max: 20, bedienung: true },
      { schluessel: "heizung", name: "Heizleistung", einheit: "W", standard: 0, min: 0, max: 200, bedienung: true },
      { ...MASSE_VORGABE, standard: 0.05 },
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "durchmesser", 0.06) + 0.02, h: w(t, "laenge", 0.2) + 0.02 }],
    volumen: t => (Math.PI / 4) * w(t, "durchmesser", 0.06) ** 2 * w(t, "laenge", 0.2),
  },
  // Dampf: wie der Gaszylinder, aber mit Wasser auf dem Boden. Siehe `gas.ts`.
  {
    art: "dampfzylinder",
    name: "Dampfzylinder",
    icon: "♨️",
    parameter: [
      { schluessel: "durchmesser", name: "Durchmesser", einheit: "m", standard: 0.08, min: 0.04, max: 0.15 },
      { schluessel: "laenge", name: "Länge des Zylinders", einheit: "m", standard: 0.4, min: 0.1, max: 0.6 },
      { schluessel: "wasser", name: "Wasser im Zylinder", einheit: "kg", standard: 0.001, min: 0.0002, max: 0.003 },
      { schluessel: "last", name: "Last auf dem Kolben", einheit: "kg", standard: 1, min: 0, max: 20, bedienung: true },
      { schluessel: "heizung", name: "Heizleistung", einheit: "W", standard: 0, min: 0, max: 300, bedienung: true },
      { ...MASSE_VORGABE, standard: 0.02 },
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "durchmesser", 0.08) + 0.02, h: w(t, "laenge", 0.4) + 0.02 }],
    volumen: t => (Math.PI / 4) * w(t, "durchmesser", 0.08) ** 2 * w(t, "laenge", 0.4),
  },
  // Wellen: siehe `welle.ts`. Das Seil ist langsam gewählt (c = 2 m/s), damit man die Welle laufen sieht.
  {
    art: "wellenseil",
    name: "Wellenseil",
    icon: "〰️",
    parameter: [
      { schluessel: "laenge", name: "Länge", einheit: "m", standard: 2, min: 0.5, max: 3 },
      { schluessel: "spannung", name: "Spannkraft", einheit: "N", standard: 0.2, min: 0.05, max: 2, bedienung: true },
      { schluessel: "belag", name: "Masse je Länge", einheit: "kg/m", standard: 0.05, min: 0.01, max: 0.2 },
      { schluessel: "frequenz", name: "Erreger links: Frequenz", einheit: "Hz", standard: 1, min: 0.1, max: 6, bedienung: true },
      { schluessel: "amplitude", name: "Erreger links: Auslenkung", einheit: "m", standard: 0.03, min: 0, max: 0.1, bedienung: true },
      { schluessel: "frequenz2", name: "Erreger rechts: Frequenz", einheit: "Hz", standard: 1, min: 0.1, max: 6, bedienung: true },
      { schluessel: "amplitude2", name: "Erreger rechts: Auslenkung", einheit: "m", standard: 0, min: 0, max: 0.1, bedienung: true },
      {
        schluessel: "ende", name: "Freie Enden", einheit: "", standard: 0, min: 0, max: 1, bedienung: true,
        optionen: [{ wert: 0, name: "fest" }, { wert: 1, name: "lose" }],
      },
      { schluessel: "perioden", name: "Perioden je Erreger (0 = dauernd)", einheit: "", standard: 0, min: 0, max: 6, bedienung: true },
      { ...MASSE_VORGABE, standard: 0.1 },
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "laenge", 2), h: 0.04 }],
    volumen: t => w(t, "laenge", 2) * 0.04 * 0.01,
  },
  // Die Wellenwanne: siehe `wanne.ts`. Das Becken ist 1,2 m × 0,8 m, c = 0,3 m/s.
  {
    art: "wellenwanne",
    name: "Wellenwanne",
    icon: "🌊",
    parameter: [
      { schluessel: "breite", name: "Breite", einheit: "m", standard: 1.2, min: 0.6, max: 1.6 },
      { schluessel: "hoehe", name: "Höhe", einheit: "m", standard: 0.8, min: 0.4, max: 1 },
      {
        schluessel: "quelle", name: "Erreger", einheit: "", standard: 0, min: 0, max: 2, bedienung: true,
        optionen: [{ wert: 0, name: "ein Punkt" }, { wert: 1, name: "zwei Punkte" }, { wert: 2, name: "Linie (ebene Wellen)" }],
      },
      { schluessel: "frequenz", name: "Frequenz", einheit: "Hz", standard: 2, min: 0.5, max: 4, bedienung: true },
      { schluessel: "amplitude", name: "Auslenkung", einheit: "m", standard: 0.004, min: 0, max: 0.01, bedienung: true },
      { schluessel: "abstand", name: "Abstand der zwei Erreger", einheit: "m", standard: 0.2, min: 0.04, max: 0.5, bedienung: true },
      { schluessel: "perioden", name: "Perioden (0 = dauernd)", einheit: "", standard: 0, min: 0, max: 6, bedienung: true },
      {
        schluessel: "hindernis", name: "Im Wasser", einheit: "", standard: 0, min: 0, max: 4, bedienung: true,
        optionen: [
          { wert: 0, name: "nichts" }, { wert: 1, name: "Spalt" }, { wert: 2, name: "Doppelspalt" },
          { wert: 3, name: "Spiegelwand" }, { wert: 4, name: "Flachwasser" },
        ],
      },
      { schluessel: "spalt", name: "Spaltbreite", einheit: "m", standard: 0.08, min: 0.02, max: 0.3, bedienung: true },
      { schluessel: "spaltabstand", name: "Abstand der Spalte (Mitte zu Mitte)", einheit: "m", standard: 0.2, min: 0.08, max: 0.5, bedienung: true },
      { schluessel: "winkel", name: "Schräge von Wand oder Grenze", einheit: "rad", anzeige: "grad", standard: bogen(30), min: 0, max: bogen(60), bedienung: true },
      { schluessel: "verhaeltnis", name: "Flachwasser: c₂ / c₁", einheit: "", standard: 0.5, min: 0.3, max: 1, bedienung: true },
      {
        schluessel: "rand", name: "Rand", einheit: "", standard: 0, min: 0, max: 1, bedienung: true,
        optionen: [{ wert: 0, name: "offen (Strand)" }, { wert: 1, name: "Wand" }],
      },
      {
        schluessel: "anzeige", name: "Anzeige", einheit: "", standard: 0, min: 0, max: 1, bedienung: true,
        optionen: [{ wert: 0, name: "Wellen" }, { wert: 1, name: "Intensität (Mittel)" }],
      },
      { ...MASSE_VORGABE, standard: 2 },
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "breite", 1.2), h: w(t, "hoehe", 0.8) }],
    volumen: t => w(t, "breite", 1.2) * w(t, "hoehe", 0.8) * 0.03,
  },
  // Messgeräte: siehe `oszi.ts`. Beide hängen mit 10 MΩ am Kreis und zeichnen die Spannung zwischen ihren Anschlüssen auf.
  elektrisch("oszilloskop", "Oszilloskop", "📺", 0.36, 0.3, 1.2, [
    {
      schluessel: "zeitbasis", name: "Zeitbasis", einheit: "", standard: 0.2, min: 0.02, max: 2, bedienung: true,
      optionen: [
        { wert: 0.02, name: "20 ms / Div" }, { wert: 0.05, name: "50 ms / Div" }, { wert: 0.1, name: "0,1 s / Div" },
        { wert: 0.2, name: "0,2 s / Div" }, { wert: 0.5, name: "0,5 s / Div" }, { wert: 1, name: "1 s / Div" }, { wert: 2, name: "2 s / Div" },
      ],
    },
    {
      schluessel: "volt", name: "Kanal 1: Spannung je Teilung", einheit: "", standard: 2, min: 0.1, max: 10, bedienung: true,
      optionen: [
        { wert: 0.1, name: "0,1 V / Div" }, { wert: 0.2, name: "0,2 V / Div" }, { wert: 0.5, name: "0,5 V / Div" },
        { wert: 1, name: "1 V / Div" }, { wert: 2, name: "2 V / Div" }, { wert: 5, name: "5 V / Div" }, { wert: 10, name: "10 V / Div" },
      ],
    },
    {
      schluessel: "volt2", name: "Kanal 2: Spannung je Teilung", einheit: "", standard: 2, min: 0.1, max: 10, bedienung: true,
      optionen: [
        { wert: 0.1, name: "0,1 V / Div" }, { wert: 0.2, name: "0,2 V / Div" }, { wert: 0.5, name: "0,5 V / Div" },
        { wert: 1, name: "1 V / Div" }, { wert: 2, name: "2 V / Div" }, { wert: 5, name: "5 V / Div" }, { wert: 10, name: "10 V / Div" },
      ],
    },
    { schluessel: "trigger", name: "Triggerpegel", einheit: "V", standard: 0, min: -10, max: 10, bedienung: true },
    {
      schluessel: "kopplung", name: "Kopplung", einheit: "", standard: 0, min: 0, max: 1, bedienung: true,
      optionen: [{ wert: 0, name: "DC (alles)" }, { wert: 1, name: "AC (ohne Gleichanteil)" }],
    },
    {
      schluessel: "modus", name: "Darstellung", einheit: "", standard: 0, min: 0, max: 1, bedienung: true,
      optionen: [{ wert: 0, name: "Spannung über der Zeit" }, { wert: 1, name: "XY (Kanal 1 gegen Kanal 2)" }],
    },
    {
      schluessel: "halt", name: "Bild", einheit: "", standard: 0, min: 0, max: 1, bedienung: true,
      optionen: [{ wert: 0, name: "läuft" }, { wert: 1, name: "Standbild" }],
    },
  ]),
  elektrisch("tastkopf", "Tastkopf (Kanal 2)", "🔬", 0.16, 0.06, 0.05, []),
  // Die Messgeräte der Mittelstufe: das Voltmeter liegt parallel (sehr hoher Widerstand), das Amperemeter in Reihe (fast keiner).
  elektrisch("voltmeter", "Voltmeter", "Ⓥ", 0.1, 0.07, 0.1, []),
  elektrisch("amperemeter", "Amperemeter", "Ⓐ", 0.1, 0.07, 0.1, []),
  // Der Stromzähler sitzt in der Zuleitung: er misst den Strom und kennt die Spannung der Batterie; Strom mal Spannung mal Zeit ist die Energie.
  elektrisch("zaehler", "Stromzähler", "🔢", 0.12, 0.08, 0.3, [
    {
      schluessel: "preis", name: "Strompreis in €/kWh", einheit: "", standard: 0.35, min: 0.1, max: 1,
      optionen: [0.25, 0.3, 0.35, 0.4, 0.5].map(wert => ({ wert, name: `${String(wert).replace(".", ",")} €/kWh` })),
    },
  ]),
  // Schall: siehe `schall.ts`.
  elektrisch("lautsprecher", "Lautsprecher", "🔊", 0.1, 0.1, 0.4, [
    { schluessel: "widerstand", name: "Widerstand", einheit: "Ohm", standard: 8, min: 1, max: 100 },
    // Die Tonhöhe stellt man im Versuch am Lautsprecher ein, wie am Funktionsgenerator.
    { schluessel: "frequenz", name: "Tonhöhe", einheit: "Hz", standard: 440, min: 100, max: 2000, bedienung: true },
    { schluessel: "wirkungsgrad", name: "Anteil als Schall", einheit: "", anzeige: "%", standard: 0.005, min: 0.001, max: 0.05 },
  ]),
  {
    art: "stimmgabel",
    name: "Stimmgabel",
    icon: "🎼",
    parameter: [
      { schluessel: "frequenz", name: "Eigenfrequenz", einheit: "Hz", standard: 440, min: 100, max: 2000 },
      { ...MASSE_VORGABE, standard: 0.1 },
    ],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.04, h: 0.14 }],
    volumen: () => 0.04 * 0.14 * 0.01,
  },
  {
    art: "mikrofon",
    name: "Mikrofon",
    icon: "🎤",
    parameter: [{ ...MASSE_VORGABE, standard: 0.05 }],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.04, h: 0.08 }],
    volumen: () => 0.04 * 0.08 * 0.04,
  },
  // Echo und Doppler: Schall in Zeitlupe, siehe `echo.ts`.
  {
    art: "schallquelle",
    name: "Sirene",
    icon: "🚨",
    parameter: [
      { schluessel: "an", name: "Sirene", einheit: "", standard: 1, min: 0, max: 1, bedienung: true, optionen: [{ wert: 1, name: "an" }, { wert: 0, name: "aus" }] },
      {
        schluessel: "modus", name: "Ton", einheit: "", standard: 0, min: 0, max: 1, bedienung: true,
        optionen: [{ wert: 0, name: "Dauerton" }, { wert: 1, name: "Knall (ein Berg in Abständen)" }],
      },
      { schluessel: "frequenz", name: "Tonhöhe (Zeitlupe)", einheit: "Hz", standard: 3, min: 0.5, max: 6, bedienung: true },
      { schluessel: "pause", name: "Pause zwischen Knallen", einheit: "s", standard: 2, min: 0.5, max: 5, bedienung: true },
      { ...MASSE_VORGABE, standard: 0.2 },
    ],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.08, h: 0.08 }],
    volumen: () => 0.08 * 0.08 * 0.05,
  },
  {
    art: "horcher",
    name: "Ohr",
    icon: "👂",
    parameter: [{ ...MASSE_VORGABE, standard: 0.1 }],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.07, h: 0.1 }],
    volumen: () => 0.07 * 0.1 * 0.04,
  },
  {
    art: "schallwand",
    name: "Echowand",
    icon: "🧱",
    parameter: [
      { schluessel: "laenge", name: "Länge", einheit: "m", standard: 0.8, min: 0.2, max: 2 },
      { ...MASSE_VORGABE, standard: 3 },
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.04, h: w(t, "laenge", 0.8) }],
    volumen: t => 0.04 * w(t, "laenge", 0.8) * 0.1,
  },
  // Carnot-Kreisprozess: siehe `carnot.ts`. Zwei Wärmebäder und ein Zylinder in einem Gehäuse.
  {
    art: "carnotmaschine",
    name: "Carnot-Maschine",
    icon: "♻️",
    parameter: [
      { schluessel: "an", name: "Betrieb", einheit: "", standard: 1, min: 0, max: 1, bedienung: true, optionen: [{ wert: 1, name: "läuft" }, { wert: 0, name: "steht" }] },
      {
        schluessel: "richtung", name: "Richtung", einheit: "", standard: 1, min: 0, max: 1, bedienung: true,
        optionen: [{ wert: 1, name: "Kraftmaschine (Wärme → Arbeit)" }, { wert: 0, name: "Wärmepumpe (Arbeit → Wärme)" }],
      },
      { schluessel: "heiss", name: "Heißes Bad", einheit: "K", anzeige: "°C", standard: 500, min: 320, max: 900, bedienung: true },
      { schluessel: "kalt", name: "Kaltes Bad", einheit: "K", anzeige: "°C", standard: 300, min: 250, max: 400, bedienung: true },
      { schluessel: "zeit", name: "Dauer eines Umlaufs", einheit: "s", standard: 8, min: 2, max: 40, bedienung: true },
      { schluessel: "leitwert", name: "Wärmeübergang (je Bad)", einheit: "", standard: 4, min: 0.5, max: 100, bedienung: true },
      { schluessel: "verhaeltnis", name: "Hubverhältnis V₂/V₁", einheit: "", standard: 2, min: 1.2, max: 5 },
      {
        schluessel: "gamma", name: "Gas", einheit: "", standard: 1.4, min: 1.3, max: 1.7,
        optionen: [{ wert: 1.4, name: "zweiatomig (Luft), γ = 1,4" }, { wert: 5 / 3, name: "einatomig (Helium), γ = 5/3" }],
      },
      { ...MASSE_VORGABE, standard: 2 },
    ],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.5, h: 0.34 }],
    volumen: () => 0.5 * 0.34 * 0.1,
  },
  // Elektrostatik: Ladungen in nC, siehe `elektrostatik.ts`.
  {
    art: "ladung",
    name: "Geladene Kugel",
    icon: "🟡",
    parameter: [
      { schluessel: "durchmesser", name: "Durchmesser", einheit: "m", standard: 0.04, min: 0.01, max: 0.2 },
      { schluessel: "ladung", name: "Ladung", einheit: "", standard: 100, min: -1000, max: 1000, bedienung: true },
      { ...MASSE_VORGABE, standard: 0.005 },
    ],
    formen: t => [{ art: "kreis", mitte: { x: 0, y: 0 }, r: w(t, "durchmesser", 0.04) / 2 }],
    volumen: t => (Math.PI / 6) * w(t, "durchmesser", 0.04) ** 3,
  },
  {
    art: "schnipsel",
    name: "Papierschnipsel",
    icon: "📄",
    parameter: [
      { schluessel: "breite", name: "Breite", einheit: "m", standard: 0.03, min: 0.01, max: 0.1 },
      { ...MASSE_VORGABE, standard: 0.0002 },
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "breite", 0.03), h: 0.003 }],
    volumen: t => w(t, "breite", 0.03) * 0.003 * 0.02,
  },
  // Reibungselektrizität: siehe `reibung.ts`. Stab und Tuch sind Isolatoren; die Ladung (nC) trägt das Teil selbst.
  {
    art: "reibstab",
    name: "Reibstab",
    icon: "🪄",
    parameter: [
      {
        schluessel: "material", name: "Stoff", einheit: "", standard: 0, min: 0, max: STAB_STOFFE.length - 1, bedienung: true,
        optionen: STAB_STOFFE.map(s => ({ wert: s.wert, name: s.name })),
      },
      { schluessel: "ladung", name: "Ladung", einheit: "", standard: 0, min: -1000, max: 1000, bedienung: true },
      { ...MASSE_VORGABE, standard: 0.15 },
    ],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.3, h: 0.02 }],
    volumen: () => 0.3 * 0.02 * 0.02,
  },
  {
    art: "reibtuch",
    name: "Reibtuch",
    icon: "🧣",
    parameter: [
      {
        schluessel: "material", name: "Stoff", einheit: "", standard: 0, min: 0, max: TUCH_STOFFE.length - 1, bedienung: true,
        optionen: TUCH_STOFFE.map(s => ({ wert: s.wert, name: s.name })),
      },
      { schluessel: "ladung", name: "Ladung", einheit: "", standard: 0, min: -1000, max: 1000, bedienung: true },
      { ...MASSE_VORGABE, standard: 0.02 },
    ],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.09, h: 0.014 }],
    volumen: () => 0.09 * 0.014 * 0.06,
  },
  {
    art: "elektroskop",
    name: "Elektroskop",
    icon: "🧪",
    parameter: [
      { schluessel: "ladung", name: "Eigene Ladung", einheit: "", standard: 0, min: -1000, max: 1000, bedienung: true },
      {
        schluessel: "geerdet", name: "Erdung", einheit: "", standard: 0, min: 0, max: 1, bedienung: true,
        optionen: [{ wert: 0, name: "frei" }, { wert: 1, name: "geerdet" }],
      },
      { ...MASSE_VORGABE, standard: 0.5 },
    ],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.1, h: 0.18 }],
    volumen: () => 0.1 * 0.18 * 0.06,
  },
  elektrisch("strahler", "Strahler", "🔦", 0.1, 0.06, 0.15, [
    { schluessel: "widerstand", name: "Widerstand", einheit: "Ohm", standard: 5, min: 0.5, max: 500 },
    WIRKUNGSGRAD(0.6),
    { schluessel: "breite", name: "Bündelbreite", einheit: "m", standard: 0.05, min: 0.001, max: 0.4 },
    { schluessel: "oeffnung", name: "Öffnungswinkel", einheit: "rad", anzeige: "grad", standard: 0, min: 0, max: bogen(120) },
    { schluessel: "strahlen", name: "Strahlen", einheit: "", standard: 5, min: 1, max: 15 },
    {
      // Weißes Licht ist ein Gemisch: im Prisma läuft jede Farbe ihren eigenen Weg.
      schluessel: "licht", name: "Licht", einheit: "", standard: 0, min: 0, max: 4,
      optionen: [
        { wert: 0, name: "weiß (ungeteilt)" }, { wert: 1, name: "Spektrum (7 Farben)" },
        { wert: 2, name: "rot (650 nm)" }, { wert: 3, name: "grün (530 nm)" }, { wert: 4, name: "blau (450 nm)" },
      ],
    },
  ]),
  elektrisch("schalter", "Schalter", "🔘", 0.1, 0.04, 0.05, [
    {
      schluessel: "geschlossen", name: "Schalter", einheit: "", standard: 1, min: 0, max: 1, bedienung: true,
      optionen: [{ wert: 0, name: "offen" }, { wert: 1, name: "geschlossen" }],
    },
    {
      // Als Taster schaltet ihn, was ihn berührt: eine Kugel, ein Hebel, ein
      // Gewicht. Die Stellung im Versuch folgt dann der Mechanik, nicht der Hand.
      schluessel: "betaetigung", name: "Betätigung", einheit: "", standard: 0, min: 0, max: 1,
      optionen: [{ wert: 0, name: "von Hand" }, { wert: 1, name: "durch Berührung" }],
    },
    {
      schluessel: "rastet", name: "Nach dem Drücken", einheit: "", standard: 0, min: 0, max: 1,
      optionen: [{ wert: 0, name: "springt zurück" }, { wert: 1, name: "bleibt geschlossen" }],
    },
  ]),
  {
    art: "bimetall",
    name: "Bimetall",
    icon: "🌡️",
    parameter: [
      { schluessel: "laenge", name: "Länge", einheit: "m", standard: 0.16, min: 0.04, max: 0.6 },
      { schluessel: "dicke", name: "Dicke", einheit: "m", standard: 0.004, min: 0.001, max: 0.02 },
      {
        // Zwei Metalle mit verschiedener Ausdehnung, aufeinandergewalzt: warm
        // wird der Streifen auf der einen Seite länger und krümmt sich. Hier
        // als starre Fahne, deren Winkel mit der Erwärmung wächst.
        schluessel: "biegung", name: "Biegung in rad je Kelvin", einheit: "", standard: 0.01, min: 0, max: 0.1,
      },
      {
        // Ein Thermostat schaltet nicht schleichend, sondern springt um.
        schluessel: "schwelle", name: "Springt um bei", einheit: "K", standard: 30, min: 2, max: 200,
      },
      { ...MASSE_VORGABE, standard: 0.012 },
      STOFF(1),
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "laenge", 0.16), h: w(t, "dicke", 0.004) }],
    volumen: t => w(t, "laenge", 0.16) * w(t, "dicke", 0.004) * 0.01,
  },
  {
    art: "glocke",
    name: "Glocke",
    icon: "🔔",
    parameter: [
      {
        // Die Tonhöhe steht an der Glocke: f = 880 Hz ist ein a″.
        schluessel: "frequenz", name: "Tonhöhe", einheit: "Hz", standard: 880, min: 100, max: 4000,
      },
      { ...MASSE_VORGABE, standard: 0.2 },
    ],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.06, h: 0.08 }],
    volumen: () => 0.06 * 0.08 * 0.04,
  },

  {
    // Ein Präparat strahlt von selbst — ohne Strom, ohne Stoß. Wie schnell es abklingt,
    // sagt die Halbwertszeit; im Labor ist sie auf Sekunden gekürzt, damit man zusehen kann.
    art: "praeparat",
    name: "Präparat",
    icon: "☢️",
    parameter: [
      { schluessel: "kerne", name: "Radioaktive Kerne", einheit: "", standard: 20000, min: 100, max: 100000 },
      { schluessel: "halbwertszeit", name: "Halbwertszeit", einheit: "s", standard: 8, min: 1, max: 60 },
      {
        schluessel: "art", name: "Strahlung", einheit: "", standard: 1, min: 0, max: 2,
        optionen: [{ wert: 0, name: "α (Alpha)" }, { wert: 1, name: "β (Beta)" }, { wert: 2, name: "γ (Gamma)" }],
      },
      { ...MASSE_VORGABE, standard: 0.05 },
    ],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.04, h: 0.04 }],
    volumen: () => 0.04 * 0.04 * 0.02,
  },
  {
    art: "zaehlrohr",
    name: "Zählrohr",
    icon: "📟",
    parameter: [{ ...MASSE_VORGABE, standard: 0.3 }],
    formen: () => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: 0.12, h: 0.03 }],
    volumen: () => 0.12 * 0.03 * 0.03,
  },
  {
    art: "magnet",
    name: "Magnet",
    icon: "🧲",
    parameter: [
      { schluessel: "laenge", name: "Länge", einheit: "m", standard: 0.1, min: 0.03, max: 0.4 },
      { schluessel: "dicke", name: "Dicke", einheit: "m", standard: 0.025, min: 0.01, max: 0.1 },
      {
        // Das magnetische Moment eines Stabmagneten aus Alnico oder Neodym: 1 bis 10 A·m².
        schluessel: "moment", name: "Magnetisches Moment", einheit: "", standard: 2, min: 0.1, max: 10,
      },
      { ...MASSE_VORGABE, standard: 0.08 },
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "laenge", 0.1), h: w(t, "dicke", 0.025) }],
    volumen: t => w(t, "laenge", 0.1) * w(t, "dicke", 0.025) * 0.02,
  },
  {
    // Eine Spule ist ein elektrisches Bauteil mit zwei Anschlüssen an den Enden
    // ihrer Achse — und ein magnetisches: Strom macht sie zum Magneten, ein
    // wechselnder Fluss macht sie zur Spannungsquelle.
    art: "spule",
    name: "Spule",
    icon: "🌀",
    parameter: [
      { schluessel: "windungen", name: "Windungen", einheit: "", standard: 200, min: 1, max: 5000 },
      { schluessel: "durchmesser", name: "Durchmesser", einheit: "m", standard: 0.05, min: 0.01, max: 0.3 },
      { schluessel: "laenge", name: "Länge", einheit: "m", standard: 0.08, min: 0.02, max: 0.4 },
      { schluessel: "widerstand", name: "Drahtwiderstand", einheit: "Ohm", standard: 8, min: 0.1, max: 500 },
      {
        schluessel: "kern", name: "Kern", einheit: "", standard: 0, min: 0, max: 1,
        optionen: [{ wert: 0, name: "Luft" }, { wert: 1, name: "Eisenkern" }],
      },
      {
        // Zwei Spulen auf demselben Joch sind ein Transformator: der Ring führt fast den ganzen Fluss von der einen zur anderen.
        schluessel: "joch", name: "Eisenjoch (geschlossener Ring)", einheit: "", standard: 0, min: 0, max: 2,
        optionen: [{ wert: 0, name: "keins" }, { wert: 1, name: "Joch A" }, { wert: 2, name: "Joch B" }],
      },
      { ...MASSE_VORGABE, standard: 0.15 },
    ],
    formen: t => [{ art: "kasten", mitte: { x: 0, y: 0 }, b: w(t, "laenge", 0.08), h: w(t, "durchmesser", 0.05) }],
    volumen: t => w(t, "laenge", 0.08) * w(t, "durchmesser", 0.05) * ELEKTRISCH_TIEFE,
  },

  elektrisch("motor", "Motor", "⚡", 0.14, 0.1, 0.4, [
    { schluessel: "widerstand", name: "Ankerwiderstand", einheit: "Ohm", standard: 2, min: 0.1, max: 200 },
    {
      // Dieselbe Zahl trägt beide Richtungen: M = k·I und U = k·ω. Daran liegt
      // es, dass ein Motor, den man dreht, zum Dynamo wird.
      schluessel: "konstante", name: "Maschinenkonstante", einheit: "Nm", standard: 0.2, min: 0.01, max: 4,
    },
  ]),
];

/** Kantenlänge eines Messingwürfels dieser Masse. */
export const massestueckKante = (masse: number) => Math.cbrt(Math.max(1e-6, masse) / 8500);

export const teilTyp = (art: TeilArt | string): TeilTyp | undefined => TEILE.find(t => t.art === art);

export function standardWerteTeil(art: TeilArt): Record<string, number> {
  return Object.fromEntries((teilTyp(art)?.parameter ?? []).map(p => [p.schluessel, p.standard]));
}

/**
 * Die Masse eines Teils in Kilogramm.
 *
 * Vorgegeben schlägt berechnet; beim Massestück ist die Masse selbst die
 * Einstellung.
 */
export function teilMasse(t: Teil): number {
  if (t.art === "massestueck") return Math.max(1e-6, w(t, "masse", 0.1));
  const vorgabe = w(t, "masseVorgabe", 0);
  if (vorgabe > 0) return vorgabe;
  const typ = teilTyp(t.art);
  return Math.max(1e-6, feststoff(w(t, "stoff", 0)).dichte * (typ?.volumen(t) ?? 0));
}

/** Die Fläche der Gestalt in der Ebene — daraus wird die Dichte für den Löser. */
export function formFlaeche(f: Form): number {
  if (f.art === "kasten") return f.b * f.h;
  if (f.art === "kreis") return Math.PI * f.r * f.r;
  return Math.PI * f.r * f.r + 2 * f.r * Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y);
}

/** Reibung und Sprung aus dem Werkstoff; das Massestück ist aus Messing. */
export function oberflaeche(t: Teil): { reibung: number; sprung: number; farbe: string } {
  if (t.art === "massestueck") return { reibung: 0.4, sprung: 0.1, farbe: "#c9a227" };
  // Elektrische Bauteile stecken in einem Gehäuse, nicht in einem Werkstoff,
  // den man einstellt — sie haben deshalb gar keine Werkstoffwahl.
  if (istElektrisch(t.art)) return { reibung: 0.5, sprung: 0.1, farbe: "#475569" };
  if (t.art === "linse") return { reibung: 0.2, sprung: 0.2, farbe: "#7dd3fc" };
  if (t.art === "prisma") return { reibung: 0.2, sprung: 0.2, farbe: "#bae6fd" };
  if (t.art === "gitter") return { reibung: 0.2, sprung: 0.2, farbe: "#a5b4fc" };
  if (t.art === "glasblock") return { reibung: 0.3, sprung: 0.1, farbe: "#bae6fd" };
  if (t.art === "ldr") return { reibung: 0.5, sprung: 0.1, farbe: "#b45309" };
  if (t.art === "solarzelle") return { reibung: 0.5, sprung: 0.1, farbe: "#1e3a8a" };
  if (t.art === "wellenseil") return { reibung: 0.5, sprung: 0.1, farbe: "#1e293b" };
  if (t.art === "wellenwanne") return { reibung: 0.5, sprung: 0.1, farbe: "#0c4a6e" };
  if (t.art === "gaszylinder" || t.art === "dampfzylinder") return { reibung: 0.5, sprung: 0.1, farbe: "#94a3b8" };
  if (t.art === "stimmgabel") return { reibung: 0.4, sprung: 0.1, farbe: "#cbd5e1" };
  if (t.art === "mikrofon") return { reibung: 0.5, sprung: 0.1, farbe: "#334155" };
  if (t.art === "carnotmaschine") return { reibung: 0.5, sprung: 0.1, farbe: "#1e293b" };
  if (t.art === "schallquelle") return { reibung: 0.5, sprung: 0.1, farbe: "#b91c1c" };
  if (t.art === "horcher") return { reibung: 0.5, sprung: 0.1, farbe: "#475569" };
  if (t.art === "schallwand") return { reibung: 0.6, sprung: 0.05, farbe: "#78716c" };
  if (t.art === "ladung") return { reibung: 0.3, sprung: 0.2, farbe: "#facc15" };
  if (t.art === "reibstab") return { reibung: 0.25, sprung: 0.05, farbe: ["#bae6fd", "#fde68a", "#44403c", "#a8a29e", "#d97706"][Math.round(t.werte.material ?? 0)] ?? "#bae6fd" };
  if (t.art === "reibtuch") return { reibung: 0.25, sprung: 0.02, farbe: ["#f9a8d4", "#a16207", "#fdba74", "#d6d3d1"][Math.round(t.werte.material ?? 0)] ?? "#f9a8d4" };
  if (t.art === "schnipsel") return { reibung: 0.6, sprung: 0.05, farbe: "#f5f5f4" };
  if (t.art === "elektroskop") return { reibung: 0.5, sprung: 0.1, farbe: "#94a3b8" };
  if (t.art === "praeparat") return { reibung: 0.5, sprung: 0.1, farbe: "#a3e635" };
  if (t.art === "zaehlrohr") return { reibung: 0.5, sprung: 0.1, farbe: "#64748b" };
  if (t.art === "glocke") return { reibung: 0.3, sprung: 0.3, farbe: "#fbbf24" };
  if (t.art === "magnet") return { reibung: 0.4, sprung: 0.1, farbe: "#94a3b8" };
  if (t.art === "spiegel") return { reibung: 0.2, sprung: 0.2, farbe: "#e2e8f0" };
  const s = feststoff(w(t, "stoff", 0));
  return { reibung: s.reibung, sprung: s.sprung, farbe: s.farbe };
}
