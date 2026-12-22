/**
 * Gradnetz der Erde — Rechnung und Inhalt für den Reiter »Gradnetz« im Kartentool.
 *
 * Achsen wie bei three.js' SphereGeometry (Textur beginnt bei 180° W): y zeigt zum
 * Nordpol, x zum Schnittpunkt von Äquator und Nullmeridian, −z nach 90° Ost.
 */
import type { KlimaStufe } from "./koeppen";

export type Vec = [number, number, number];
export type Ort = { breite: number; laenge: number };

export const WENDEKREIS = 23.5;
export const POLARKREIS = 66.5;

const RAD = Math.PI / 180;
export const zuVektor = (breite: number, laenge: number, r = 1): Vec => {
  const b = breite * RAD, l = laenge * RAD;
  return [r * Math.cos(b) * Math.cos(l), r * Math.sin(b), -r * Math.cos(b) * Math.sin(l)];
};
export const zuOrt = ([x, y, z]: Vec): Ort => {
  const r = Math.hypot(x, y, z) || 1;
  return { breite: Math.asin(Math.max(-1, Math.min(1, y / r))) / RAD, laenge: Math.atan2(-z, x) / RAD };
};
/** Länge auf −180 … 180 */
export const normLaenge = (l: number) => ((((l + 180) % 360) + 360) % 360) - 180;

const zahl = (x: number, stellen: number) => x.toLocaleString("de-DE", { maximumFractionDigits: stellen });
export function breiteText(b: number, stellen = 0): string {
  const t = zahl(Math.abs(b), stellen);
  return t === "0" ? "0°" : `${t}° ${b > 0 ? "N" : "S"}`;
}
export function laengeText(l: number, stellen = 0): string {
  const t = zahl(Math.abs(l), stellen);
  return t === "0" || t === "180" ? `${t}°` : `${t}° ${l > 0 ? "O" : "W"}`;
}
export const ortText = (o: Ort, stellen = 0) => `${breiteText(o.breite, stellen)}, ${laengeText(o.laenge, stellen)}`;

// ---------- Tag und Nacht ----------
export const TAGE = [
  { id: "maerz", name: "20. März", deklination: 0 },
  { id: "juni", name: "21. Juni", deklination: WENDEKREIS },
  { id: "september", name: "23. Sept.", deklination: 0 },
  { id: "dezember", name: "21. Dez.", deklination: -WENDEKREIS },
] as const;
export type TagId = (typeof TAGE)[number]["id"];

/** Wo die Sonne senkrecht steht. `mez`: Uhrzeit in Winterzeit (0–24); ohne Zeitgleichung (höchstens 4° Fehler). */
export function sonnenOrt(tag: TagId, mez: number): Ort {
  return { breite: TAGE.find((t) => t.id === tag)!.deklination, laenge: normLaenge((13 - mez) * 15) };
}
export function istTag(o: Ort, sonne: Ort): boolean {
  const a = zuVektor(o.breite, o.laenge), s = zuVektor(sonne.breite, sonne.laenge);
  return a[0] * s[0] + a[1] * s[1] + a[2] * s[2] > 0;
}
export function uhrText(mez: number): string {
  const min = Math.round(mez * 60) % 1440;
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

// ---------- Linien, Färbungen, Beschriftung ----------
export const LINIEN = [
  { id: "aequator", name: "Äquator", art: "breite", grad: 0, farbe: "#f87171" },
  { id: "nullmeridian", name: "Nullmeridian", art: "laenge", grad: 0, farbe: "#fde047" },
  { id: "datum", name: "180. Längengrad", art: "laenge", grad: 180, farbe: "#c084fc" },
  { id: "wende-n", name: "Nördlicher Wendekreis", art: "breite", grad: WENDEKREIS, farbe: "#fb923c" },
  { id: "wende-s", name: "Südlicher Wendekreis", art: "breite", grad: -WENDEKREIS, farbe: "#fb923c" },
  { id: "polar-n", name: "Nördlicher Polarkreis", art: "breite", grad: POLARKREIS, farbe: "#38bdf8" },
  { id: "polar-s", name: "Südlicher Polarkreis", art: "breite", grad: -POLARKREIS, farbe: "#38bdf8" },
] as const;
export type LinienId = (typeof LINIEN)[number]["id"];

export const FAERBUNGEN = [
  { id: "aus", name: "Aus" },
  { id: "nordsued", name: "Nord / Süd" },
  { id: "westost", name: "West / Ost" },
  { id: "klima", name: "Klimazonen" },
  { id: "tagnacht", name: "Tag / Nacht" },
  { id: "koeppen", name: "Köppen-Geiger" },
] as const;
export type Faerbung = (typeof FAERBUNGEN)[number]["id"];

export const FARBEN = {
  nord: "#2563eb", sued: "#f59e0b", west: "#a855f7", ost: "#10b981",
  tropen: "#ef4444", gemaessigt: "#22c55e", polar: "#7dd3fc",
};
export const LEGENDE: Partial<Record<Faerbung, { name: string; farbe: string }[]>> = {
  nordsued: [{ name: "Nordhalbkugel", farbe: FARBEN.nord }, { name: "Südhalbkugel", farbe: FARBEN.sued }],
  westost: [{ name: "Westhalbkugel", farbe: FARBEN.west }, { name: "Osthalbkugel", farbe: FARBEN.ost }],
  klima: [
    { name: "Tropen: zwischen den Wendekreisen", farbe: FARBEN.tropen },
    { name: "Gemäßigte Zonen: Wendekreis bis Polarkreis", farbe: FARBEN.gemaessigt },
    { name: "Polarzonen: Polarkreis bis Pol", farbe: FARBEN.polar },
  ],
};

export function zone(breite: number): string {
  const b = Math.abs(breite);
  if (b <= WENDEKREIS) return "Tropen";
  return `${breite > 0 ? "nördliche" : "südliche"} ${b < POLARKREIS ? "gemäßigte Zone" : "Polarzone"}`;
}

export type Schild = Ort & { name: string };
export const FLAECHEN_SCHILDER: Partial<Record<Faerbung, Schild[]>> = {
  // je Halbkugel mehrere, damit beim Drehen immer eines zu sehen ist
  nordsued: [-150, -60, 30, 120].flatMap((laenge) => [
    { name: "Nordhalbkugel", breite: 38, laenge }, { name: "Südhalbkugel", breite: -38, laenge }]),
  westost: [{ name: "Westhalbkugel", breite: 12, laenge: -90 }, { name: "Osthalbkugel", breite: 12, laenge: 90 }],
  klima: [-150, -60, 30, 120].flatMap((laenge) => [
    { name: "Tropen", breite: 8, laenge },
    { name: "Gemäßigte Zone", breite: 45, laenge }, { name: "Gemäßigte Zone", breite: -45, laenge },
    { name: "Polarzone", breite: 77, laenge }, { name: "Polarzone", breite: -77, laenge }]),
};

const s = (name: string, breite: number, laenge: number): Schild => ({ name, breite, laenge });
export const STAEDTE: Schild[] = [
  s("Erfurt", 50.98, 11.03), s("London", 51.51, -0.13), s("New York", 40.71, -74.01), s("Los Angeles", 34.05, -118.24),
  s("Mexiko-Stadt", 19.43, -99.13), s("Quito", -0.18, -78.47), s("Rio de Janeiro", -22.91, -43.17), s("Reykjavík", 64.15, -21.94),
  s("Kairo", 30.04, 31.24), s("Nairobi", -1.29, 36.82), s("Kapstadt", -33.92, 18.42), s("Moskau", 55.76, 37.62),
  s("Delhi", 28.61, 77.21), s("Singapur", 1.35, 103.82), s("Peking", 39.9, 116.41), s("Tokio", 35.68, 139.69), s("Sydney", -33.87, 151.21),
];
export const ERDTEILE: Schild[] = [
  s("Europa", 50, 20), s("Afrika", 5, 20), s("Asien", 48, 90), s("Nordamerika", 46, -102), s("Südamerika", -13, -58),
  s("Australien", -25, 134), s("Antarktika", -82, 60),
  s("Atlantischer Ozean", 22, -42), s("Pazifischer Ozean", 12, -155), s("Indischer Ozean", -22, 78), s("Arktischer Ozean", 85, 0),
];

// ---------- Einstellungen und Schritte ----------
export type Abstand = 10 | 15 | 30;
export type GradnetzStand = {
  linien: LinienId[];
  breitenkreise: boolean; laengenkreise: boolean; abstand: Abstand;
  eigeneBreite: number; eigeneBreiteAn: boolean; eigeneLaenge: number; eigeneLaengeAn: boolean;
  faerbung: Faerbung; klimaStufe: KlimaStufe; tag: TagId; uhrzeit: number;
  beschriftung: boolean; pole: boolean; staedte: boolean; erdteile: boolean;
};
export const START: GradnetzStand = {
  linien: ["aequator"], breitenkreise: false, laengenkreise: false, abstand: 15,
  eigeneBreite: 51, eigeneBreiteAn: false, eigeneLaenge: 11, eigeneLaengeAn: false,
  faerbung: "nordsued", klimaStufe: "haupt", tag: "dezember", uhrzeit: 12,
  beschriftung: true, pole: true, staedte: false, erdteile: false,
};
export const START_BLICK: Ort = { breite: 20, laenge: 15 };

export type Schritt = { id: string; name: string; titel: string; absaetze: string[]; blick: Ort; stand: Partial<GradnetzStand> };
const NETZ_AUS = { breitenkreise: false, laengenkreise: false, eigeneBreiteAn: false, eigeneLaengeAn: false };
export const SCHRITTE: Schritt[] = [
  { id: "aequator", name: "Äquator", titel: "Der Äquator", blick: START_BLICK,
    absaetze: ["Der Äquator ist eine gedachte Linie rund um die Mitte der Erde. Er teilt sie in die Nordhalbkugel und die Südhalbkugel.",
      "Er ist der längste Breitenkreis, etwa 40 000 km lang. Seine Breite ist 0°."],
    stand: { ...NETZ_AUS, linien: ["aequator"], faerbung: "nordsued" } },
  { id: "nullmeridian", name: "Nullmeridian", titel: "Der Nullmeridian", blick: { breite: 25, laenge: 0 },
    absaetze: ["Der Nullmeridian läuft vom Nordpol zum Südpol durch Greenwich in London. Von ihm aus zählt man die Längengrade bis 180° nach Westen und nach Osten.",
      "Auf der anderen Seite der Erde liegt der 180. Längengrad. Zusammen teilen beide die Erde in West- und Osthalbkugel."],
    stand: { ...NETZ_AUS, linien: ["nullmeridian", "datum"], faerbung: "westost" } },
  { id: "wendekreise", name: "Wendekreise", titel: "Die Wendekreise", blick: { breite: 5, laenge: 15 },
    absaetze: ["Die Wendekreise liegen bei 23,5° Nord und 23,5° Süd. Nur zwischen ihnen kann die Sonne mittags senkrecht stehen.",
      "Am 21. Juni steht sie über dem nördlichen, am 21. Dezember über dem südlichen Wendekreis. Dann »wendet« sie."],
    stand: { ...NETZ_AUS, linien: ["aequator", "wende-n", "wende-s"], faerbung: "aus" } },
  { id: "polarkreise", name: "Polarkreise", titel: "Die Polarkreise", blick: { breite: 50, laenge: 15 },
    absaetze: ["Die Polarkreise liegen bei 66,5° Nord und 66,5° Süd. Von dort bis zum Pol gibt es Tage, an denen die Sonne nicht aufgeht (Polarnacht) oder nicht untergeht (Polartag).",
      "Hier siehst du den 21. Dezember: Das Gebiet um den Nordpol bleibt den ganzen Tag dunkel. Lass den Tag ablaufen und prüfe es."],
    stand: { ...NETZ_AUS, linien: ["polar-n", "polar-s"], faerbung: "tagnacht", tag: "dezember", uhrzeit: 12 } },
  { id: "klimazonen", name: "Klimazonen", titel: "Die Klimazonen", blick: { breite: 25, laenge: 15 },
    absaetze: ["Wendekreise und Polarkreise teilen die Erde in Zonen: Tropen, gemäßigte Zonen und Polarzonen. Je steiler die Sonne steht, desto wärmer ist es.",
      "Das ist eine vereinfachte Einteilung nach der Sonne. Das wirkliche Klima hängt auch von Höhe, Meer und Wind ab. Vergleiche unter »Erde einfärben« mit »Köppen-Geiger«."],
    stand: { ...NETZ_AUS, linien: ["aequator", "wende-n", "wende-s", "polar-n", "polar-s"], faerbung: "klima" } },
  { id: "gradnetz", name: "Gradnetz", titel: "Das Gradnetz", blick: { breite: 35, laenge: 15 },
    absaetze: ["Breitenkreise laufen parallel zum Äquator und werden zu den Polen hin kleiner. Längenkreise (Meridiane) treffen sich an beiden Polen.",
      "Mit Breite und Länge findest du jeden Ort. Tippe auf die Erde: Zuerst nennt man die Breite, dann die Länge."],
    stand: { ...NETZ_AUS, linien: ["aequator", "nullmeridian"], breitenkreise: true, laengenkreise: true, abstand: 15, faerbung: "aus" } },
];

/** Trifft der Strahl von der Kamera zum Punkt vorher die Erde (Radius knapp unter 1)? */
export function verdeckt(kamera: Vec, punkt: Vec, radius = 0.995): boolean {
  const d: Vec = [punkt[0] - kamera[0], punkt[1] - kamera[1], punkt[2] - kamera[2]];
  const a = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const b = 2 * (kamera[0] * d[0] + kamera[1] * d[1] + kamera[2] * d[2]);
  const c = kamera[0] ** 2 + kamera[1] ** 2 + kamera[2] ** 2 - radius ** 2;
  const disk = b * b - 4 * a * c;
  if (disk <= 0) return false;
  const t = (-b - Math.sqrt(disk)) / (2 * a);
  return t > 0 && t < 1;
}
