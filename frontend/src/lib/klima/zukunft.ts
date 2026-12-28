/**
 * CO₂ und Temperatur von 1750 bis 2200.
 *
 * CO₂: vier Speicher, die ihren Anteil unterschiedlich schnell an Meer und Pflanzen abgeben (Joos u. a. 2013).
 * Temperatur: eine schnelle Meeresschicht und das tiefe Meer (Geoffroy u. a. 2013).
 * Vergangenheit: gemessene Konzentrationen (Eisbohrkerne, ab 1958 Mauna Loa); daraus rechnet das Modell die
 * Emissionen zurück. Die Zukunft hängt nur davon ab, wie sich die Emissionen ändern.
 */
export const VORINDUSTRIELL = 278;
/** Jahresmittel in ppm, gerundet */
export const CO2_MESSUNG: [number, number][] = [
  [1750, 278], [1800, 283], [1850, 285], [1880, 291], [1900, 296], [1920, 303], [1940, 311], [1950, 312], [1960, 316.9],
  [1970, 325.7], [1980, 338.8], [1990, 354.5], [2000, 369.7], [2010, 390.1], [2020, 414.2], [2025, 427.4],
];
/** letztes gemessenes Jahr, ab dem nächsten gilt der Plan */
export const JETZT = 2025;
/** CO₂-Ausstoß 2025 in Milliarden Tonnen, mit Abholzung (Global Carbon Budget 2026) */
export const AUSSTOSS_JETZT = 42.8;
/** 1 ppm in der Luft sind 7,8 Milliarden Tonnen CO₂ */
export const T_JE_PPM = 7.82;

export const co2Gemessen = (jahr: number) => zwischen(CO2_MESSUNG, jahr);
function zwischen(m: readonly [number, number][], jahr: number): number {
  const i = m.findIndex(([j]) => j >= jahr);
  if (i < 0) return m[m.length - 1][1];
  if (i === 0) return m[0][1];
  const [j0, c0] = m[i - 1], [j1, c1] = m[i];
  return c0 + ((c1 - c0) * (jahr - j0)) / (j1 - j0);
}

const TEIL = [0.2173, 0.224, 0.2824, 0.2763], DAUER = [Infinity, 394.4, 36.54, 4.304];
const ABGABE = DAUER.map(d => Math.exp(-1 / d));
/** W/m² und K: Rückstrahlung, Austausch mit der Tiefe, Kapazitäten in W·Jahr/(m²·K) */
const LAMBDA = 1.25, TAUSCH = 0.73, OBEN = 7.3, TIEFE = 106;
export const antrieb = (ppm: number) => (3.93 / Math.LN2) * Math.log(ppm / VORINDUSTRIELL);
/** Alles andere zusammen (Methan, Lachgas, Ozon, Ruß, Schwebstoffe) in W/m², gerundet: Lange hat der Dunst die übrigen Gase aufgewogen. Nach 2025 bleibt der Wert stehen. */
const ANDERES: [number, number][] = [[1750, 0], [1900, -0.05], [1950, -0.2], [1980, -0.3], [2000, -0.1], [2025, 0.35]];

export type Plan = {
  /** Jahr, in dem der Ausstoß sein Ziel erreicht */ bis: number;
  /** Ausstoß ab dann, in % von heute (negativ: es wird mehr entnommen als ausgestoßen) */ ziel: number;
};
export type Jahr = { jahr: number; ausstoss: number; co2: number; temperatur: number };
export const ENDE = 2200;

export function ausstossIn(jahr: number, plan: Plan): number {
  if (jahr <= JETZT) return AUSSTOSS_JETZT;
  const weg = plan.bis <= JETZT ? 1 : Math.min(1, (jahr - JETZT) / (plan.bis - JETZT));
  return AUSSTOSS_JETZT * (1 + (plan.ziel / 100 - 1) * weg);
}

export function verlauf(plan: Plan): Jahr[] {
  const speicher = [0, 0, 0, 0];
  let oben = 0, tief = 0;
  const aus: Jahr[] = [];
  for (let jahr = 1750; jahr <= ENDE; jahr++) {
    const rest = speicher.map((s, i) => s * ABGABE[i]), vorher = rest.reduce((a, b) => a + b, 0);
    // bis heute aus der Messung zurückgerechnet, danach nach Plan
    const e = jahr <= JETZT ? (co2Gemessen(jahr) - VORINDUSTRIELL - vorher) * T_JE_PPM : ausstossIn(jahr, plan);
    for (let i = 0; i < 4; i++) speicher[i] = rest[i] + (TEIL[i] * e) / T_JE_PPM;
    const co2 = VORINDUSTRIELL + speicher.reduce((a, b) => a + b, 0);
    const f = antrieb(co2) + zwischen(ANDERES, jahr);
    for (let k = 0; k < 4; k++) {
      const hinab = TAUSCH * (oben - tief);
      oben += (f - LAMBDA * oben - hinab) / OBEN / 4;
      tief += hinab / TIEFE / 4;
    }
    aus.push({ jahr, ausstoss: e, co2, temperatur: oben });
  }
  return aus;
}
export const bei = (v: readonly Jahr[], jahr: number) => v[Math.min(v.length - 1, Math.max(0, Math.round(jahr) - 1750))];
export const hoechste = (v: readonly Jahr[]) => v.reduce((a, b) => (b.temperatur > a.temperatur ? b : a));

/** Gemessene Erwärmung gegenüber 1850–1900 (°C, Zehnjahresmittel, gerundet; IPCC AR6 und WMO) */
export const T_MESSUNG: [number, number][] = [[1860, 0], [1900, 0], [1925, 0.1], [1950, 0.15], [1975, 0.25], [1985, 0.45], [1995, 0.65], [2005, 0.85], [2015, 1.1], [2020, 1.25]];

export const FRAGEN: { id: string; titel: string; frage: string; erfuellt: (p: Plan, v: readonly Jahr[]) => boolean; merke: string }[] = [
  { id: "halten", titel: "Gleich viel wie heute", frage: "Lass den Ausstoß bis 2200, wie er ist. Bleibt das CO₂ dann auch, wie es ist? Vermute zuerst.",
    erfuellt: p => p.ziel >= 95 && p.ziel <= 105, merke: "Nein. Gleich viel Ausstoß heißt: Jedes Jahr kommt gleich viel dazu. Eine Badewanne läuft auch über, wenn der Hahn nur halb offen ist." },
  { id: "null", titel: "Was heißt Null?", frage: "Bring den Ausstoß bis 2050 auf 0. Was machen CO₂ und Temperatur danach?",
    erfuellt: p => p.ziel <= 0 && p.ziel > -5 && p.bis <= 2052, merke: "Das CO₂ sinkt langsam, die Temperatur bleibt fast stehen: Das Meer gibt gespeicherte Wärme ab. Zurück geht es von allein kaum." },
  { id: "zwei", titel: "Unter zwei Grad", frage: "Finde den spätesten Zeitpunkt für Null, bei dem die Erwärmung bis 2200 unter 2 °C bleibt.",
    erfuellt: (p, v) => p.ziel === 0 && hoechste(v).temperatur < 2 && hoechste(v).temperatur > 1.93, merke: "Es zählt die Summe aller Tonnen. Wer später anfängt, muss schneller sein." },
];
