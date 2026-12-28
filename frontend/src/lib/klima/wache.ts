/**
 * Spiel »Planetenwache«: eine Erde vor 700 Millionen Jahren, die Sonne ist schwächer und wird langsam heller.
 * 24 Runden zu 10 Millionen Jahren. Was man am CO₂ dreht, wirkt über drei Runden nach; Ereignisse kommen dazwischen.
 * Die Rechnung ist dieselbe wie im Blatt »Kippen« (eisplanet.ts): Ist die Erde einmal zugefroren, taut sie schwer wieder auf.
 */
import { eisbedeckung, mittel, ruhe, schritt, WARM, zustand, type Zustand } from "./eisplanet";

export const RUNDEN = 24;
export type EreignisId = "vulkane" | "algen" | "einschlag" | "gebirge" | "ruhig" | "verwitterung" | "methan";
export const EREIGNISSE: Record<EreignisId, { name: string; icon: string; warnung: string; text: string }> = {
  ruhig: { name: "Ruhige Zeit", icon: "🌤️", warnung: "Nichts in Sicht.", text: "Nichts Besonderes geschieht." },
  vulkane: { name: "Riesige Vulkane", icon: "🌋", warnung: "Unter dem Meeresboden steigt Magma auf.", text: "Lavafelder so groß wie ein Land: Das CO₂ steigt kräftig." },
  algen: { name: "Algenblüte", icon: "🦠", warnung: "Das Meer färbt sich grün.", text: "Algen binden CO₂ und nehmen es mit auf den Meeresgrund." },
  einschlag: { name: "Einschlag", icon: "☄️", warnung: "Ein Brocken von 12 km kreuzt die Bahn.", text: "Staub verdunkelt den Himmel, eine Runde lang kommt weniger Licht an." },
  gebirge: { name: "Neue Gebirge", icon: "⛰️", warnung: "Zwei Kontinente stoßen zusammen.", text: "Frisches Gestein verwittert und bindet zwei Runden lang CO₂." },
  verwitterung: { name: "Der Großkontinent zerbricht", icon: "🧩", warnung: "Risse ziehen sich durch den Großkontinent.", text: "Überall neue Küsten: Es regnet mehr, Regen bindet CO₂." },
  methan: { name: "Methan aus dem Meer", icon: "🫧", warnung: "Am Meeresgrund wird Eis mit Methan warm.", text: "Methan steigt auf. Eine Runde lang wird viel mehr Wärme zurückgehalten." },
};
export type Hebel = -2 | -1 | 0 | 1 | 2;
export const HEBEL: { wert: Hebel; name: string; kosten: number }[] = [
  { wert: -2, name: "viel CO₂ binden", kosten: 2 }, { wert: -1, name: "etwas CO₂ binden", kosten: 1 }, { wert: 0, name: "abwarten", kosten: 0 },
  { wert: 1, name: "etwas CO₂ freisetzen", kosten: 1 }, { wert: 2, name: "viel CO₂ freisetzen", kosten: 2 },
];
export const KRAFT = 22, RUSS = 2;
export type Zug = { runde: number; hebel: Hebel; russ: boolean; ereignis: EreignisId; temperatur: number; eis: number; co2: number; punkte: number; zustand: Zustand };
export type Spiel = {
  t: number[]; co2: number; sonne: number; runde: number; punkte: number; kraft: number; russ: number;
  /** ln CO₂, das in den nächsten Runden noch dazukommt */ unterwegs: number[];
  plan: EreignisId[]; verlauf: Zug[]; vorbei: boolean;
};
const SONNE_VON = 94, SONNE_BIS = 98;
export const sonneIn = (runde: number) => SONNE_VON + ((SONNE_BIS - SONNE_VON) * runde) / RUNDEN;

/** Ereignisse: jede dritte Runde ist ruhig, keines kommt zweimal hintereinander */
export function planeEreignisse(zufall: () => number): EreignisId[] {
  const art: EreignisId[] = ["vulkane", "algen", "einschlag", "gebirge", "verwitterung", "methan"], aus: EreignisId[] = [];
  let zuletzt: EreignisId = "ruhig";
  for (let i = 0; i < RUNDEN; i++) {
    if (i < 2 || i % 3 === 2) { aus.push("ruhig"); continue; }
    const wahl = art.filter(a => a !== zuletzt);
    aus.push(zuletzt = wahl[Math.floor(zufall() * wahl.length)]);
  }
  return aus;
}
export function neuesSpiel(zufall: () => number): Spiel {
  const co2 = 1800, sonne = sonneIn(0);
  return { t: ruhe(WARM, { sonne, co2 }), co2, sonne, runde: 0, punkte: 0, kraft: KRAFT, russ: RUSS, unterwegs: [0, 0, 0], plan: planeEreignisse(zufall), verlauf: [], vorbei: false };
}
/** Der Späher sieht das nächste Ereignis eine Runde vorher. */
export const warnung = (s: Spiel) => (s.runde + 1 < RUNDEN ? EREIGNISSE[s.plan[s.runde + 1]].warnung : "Das Ende der Wache naht.");
/** 4 Punkte, solange es Eis und offenes Wasser gibt und das Leben sich wohlfühlt */
export function punkteFuer(t: readonly number[]): number {
  const m = mittel(t), z = zustand(t);
  if (z === "schneeball") return 0;
  return m >= 10 && m <= 18 ? 4 : m >= 5 && m <= 23 ? 2 : 1;
}
/** Wie viel ln CO₂ eine Einheit Hebel je Runde bringt, drei Runden lang */
const JE_HEBEL = [0.11, 0.09, 0.06];
export function ziehe(s: Spiel, hebel: Hebel, russ = false): Spiel {
  if (s.vorbei) return s;
  const kosten = Math.abs(hebel), h = kosten <= s.kraft ? hebel : 0, mitRuss = russ && s.russ > 0;
  const e = s.plan[s.runde], u = [0, 1, 2].map(i => (s.unterwegs[i] ?? 0) + h * JE_HEBEL[i] * 2);
  let extra = mitRuss ? 14 : 0;
  if (e === "vulkane") { u[0] += 0.9; u[1] += 0.5; }
  if (e === "algen") u[0] -= 0.8;
  if (e === "gebirge") { u[0] -= 0.5; u[1] -= 0.5; }
  if (e === "verwitterung") { u[0] -= 0.4; u[1] -= 0.4; u[2] -= 0.3; }
  if (e === "einschlag") extra -= 14;
  if (e === "methan") extra += 11;
  // Der Thermostat der Erde: Wärme beschleunigt die Verwitterung; unter Eis sammelt sich das CO₂ der Vulkane.
  const eis = zustand(s.t) === "schneeball", thermostat = eis ? 0.55 : -0.012 * (mittel(s.t) - 14);
  const co2 = Math.min(400000, Math.max(20, s.co2 * Math.exp(u[0] + thermostat))), sonne = sonneIn(s.runde + 1);
  // 40 Jahre mit der Störung, dann klingt sie ab
  let t = s.t;
  if (extra) t = schritt(t, { sonne, co2, extra }, 40);
  t = schritt(t, { sonne, co2, extra: extra * 0.25 }, 60);
  const punkte = punkteFuer(t), runde = s.runde + 1;
  const zug: Zug = { runde, hebel: h, russ: mitRuss, ereignis: e, temperatur: mittel(t), eis: eisbedeckung(t), co2, punkte, zustand: zustand(t) };
  return { ...s, t, co2, sonne, runde, punkte: s.punkte + punkte, kraft: s.kraft - Math.abs(h), russ: s.russ - (mitRuss ? 1 : 0), unterwegs: [u[1], u[2], 0], verlauf: [...s.verlauf, zug], vorbei: runde >= RUNDEN };
}
export const HOECHST = RUNDEN * 4;
/** Punkte von 100 */
export const wertung = (s: Spiel) => Math.round((s.punkte / HOECHST) * 100);
export const sterne = (p: number) => (p >= 90 ? 3 : p >= 70 ? 2 : p >= 45 ? 1 : 0);
/** Fester Zufall je Startzahl, damit eine Klasse dieselben Ereignisse bekommen kann */
export function wuerfel(saat: number): () => number {
  let a = saat >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
/** Punkte für jemanden, der nur abwartet */
export function ohneEingriff(saat: number): number {
  let s = neuesSpiel(wuerfel(saat));
  while (!s.vorbei) s = ziehe(s, 0);
  return wertung(s);
}
/** Eine Startzahl, bei der Abwarten nicht reicht. Etwa jede dritte ist so, die übrigen wären zu leicht. */
export function neueSaat(zufall: () => number): number {
  let beste = 0, wenigste = Infinity;
  for (let i = 0; i < 15 && wenigste >= 45; i++) {
    const saat = Math.floor(zufall() * 1e9), p = ohneEingriff(saat);
    if (p < wenigste) { beste = saat; wenigste = p; }
  }
  return beste;
}
