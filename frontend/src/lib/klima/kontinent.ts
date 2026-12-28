/**
 * Ein erfundener Kontinent, auf dem man eine Wetterstation herumschiebt. Das Diagramm entsteht aus den
 * Klimafaktoren: Sonnenhöhe, Nähe zum Meer, Meeresströmung, Gebirge, Westwinde, Passat und Monsun.
 * Kein Wettermodell, sondern Faustformeln, geeicht an den echten Stationen.
 */
import { hauptklima, regenzeit, summeP, aride, type Werte } from "./diagramm";

export const NORDRAND = 78, SUEDRAND = -56;
/** Breite der Karte in km (West–Ost) */
export const KM = 9000;
export type Gebirge = "keins" | "west" | "ost";
export type Punkt = { breite: number; /** km vom linken Kartenrand */ km: number };

const zw = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const glocke = (x: number, m: number, w: number) => Math.exp(-(((x - m) / w) ** 2));
/** West- und Ostküste je Breite: im Norden breit, im Süden schmal, mit Buchten */
export function kuesten(b: number): [number, number] | null {
  if (b > NORDRAND - 3 || b < SUEDRAND + 3) return null;
  const buchten = 180 * Math.sin(b * 0.31) + 110 * Math.sin(b * 0.83 + 1);
  const breit = b > 0 ? 6200 + 900 * glocke(b, 50, 22) - 4200 * zw(b, 62, 76) ** 1.5 - 1500 * (1 - zw(b, 0, 28)) : 4700 - 3900 * zw(-b, 0, 55) ** 0.9;
  const mitte = 4500 + 300 * Math.sin(b * 0.045);
  return [mitte - breit / 2 + buchten, mitte + breit / 2 + 0.6 * buchten];
}
export type Lage = { /** km bis zur West- und Ostküste */ west: number; ost: number };
export function lage(p: Punkt): Lage | null {
  const k = kuesten(p.breite);
  return k && p.km >= k[0] && p.km <= k[1] ? { west: p.km - k[0], ost: k[1] - p.km } : null;
}
const KAMM = 450;
export function hoehe(p: Punkt, g: Gebirge): number {
  const l = lage(p);
  if (!l) return 0;
  const d = g === "west" ? l.west : g === "ost" ? l.ost : Infinity;
  const berge = d < 1600 ? 3300 * glocke(d, KAMM, 210) * (0.82 + 0.18 * Math.sin(p.breite * 1.9)) : 0;
  return Math.round(berge + 180 * zw(Math.min(l.west, l.ost), 50, 900));
}
/** Stand der Jahreszeit: +1 = Mitte Juli, −1 = Mitte Januar */
export const jahreszeit = (monat: number) => Math.cos((2 * Math.PI * (monat - 6.3)) / 12);
/** Breite, über der die Regenzone der Tropen steht (sie folgt dem Zenitstand der Sonne) */
export const regenzone = (monat: number) => 1 + 10 * jahreszeit(monat);

/** Monatswerte an einem Ort; null auf dem Meer */
export function werteBei(p: Punkt, g: Gebirge): Werte | null {
  const l = lage(p);
  if (!l) return null;
  const phi = Math.abs(p.breite), nord = p.breite >= 0 ? 1 : -1, h = hoehe(p, g);
  const westwind = zw(phi, 30, 42);
  // Wie weit weg wirkt das Meer? In der Westwindzone zählt vor allem die Westküste.
  const fern = westwind * (1 - Math.exp(-l.west / 1500)) * (0.6 + 0.4 * (1 - Math.exp(-l.ost / 700))) + (1 - westwind) * (1 - Math.exp(-Math.min(l.west, l.ost) / 900));
  const kalterStrom = glocke(phi, 21, 9) * Math.exp(-l.west / 280);
  const mittel = -18 + 45.5 * Math.cos((phi * Math.PI) / 180) ** 1.5 + westwind * ((6 + 5 * zw(phi, 50, 65)) * Math.exp(-l.west / 900) - 3 * Math.exp(-l.ost / 900)) - 5 * kalterStrom - 0.006 * h;
  const halb = (0.5 + 0.11 * phi) * (0.85 + 2.9 * fern ** 1.2);
  const lee = (d: number) => (d < KAMM ? 1 + 0.9 * zw(d, 0, KAMM) : 0.25 + 0.75 * zw(d, KAMM + 250, 3200));
  const west = g === "west" ? lee(l.west) : 1, ost = g === "ost" ? lee(l.ost) : 1;
  const t: number[] = [], n: number[] = [];
  for (let m = 0; m < 12; m++) {
    const s = jahreszeit(m) * nord, sommer = Math.max(0, s), temp = mittel + halb * s;
    const tropen = 270 * glocke(p.breite, regenzone(m), 11) * (0.6 + 0.4 * Math.exp(-Math.min(l.west, l.ost) / 1500));
    const passat = 120 * glocke(phi, 16, 8) * Math.exp(-l.ost / 700) * (1 + 0.3 * s) * ost;
    const monsun = 210 * glocke(phi, 28, 10) * Math.exp(-l.ost / 1400) * sommer * ost;
    const westen = (80 * Math.exp(-l.west / 4200) + 55 * Math.exp(-l.west / 250)) * glocke(phi, 50 + 9 * s, 13) * west * (1 + 0.15 * -s);
    const kuesteOst = 65 * Math.exp(-l.ost / 700) * glocke(phi, 46, 13) * (1 + 0.5 * s) * ost;
    const gewitter = 55 * glocke(phi, 52, 13) * sommer * (0.4 + 0.6 * fern) * Math.sqrt(west);
    const roh = (tropen + passat + monsun) * (1 - 0.97 * kalterStrom) + westen + kuesteOst + gewitter;
    t.push(Math.round(temp * 10) / 10);
    n.push(Math.round(roh * Math.min(1, Math.exp(temp / 18)) * 10) / 10);
  }
  return { t, p: n };
}

export type ZoneId = "eis" | "tundra" | "taiga" | "laubwald" | "hartlaub" | "lorbeer" | "steppe" | "wueste" | "savanne" | "regenwald" | "bergland";
export const ZONEN: Record<ZoneId, { name: string; icon: string; farbe: string; satz: string }> = {
  eis: { name: "Eiswüste", icon: "🧊", farbe: "#eef6fb", satz: "Kein Monat über 0 °C: Der Schnee bleibt liegen und wird zu Eis." },
  tundra: { name: "Tundra", icon: "🦌", farbe: "#a9b8a0", satz: "Moose, Flechten, Zwergsträucher. Kein Monat ist wärmer als 10 °C, darum wachsen keine Bäume." },
  taiga: { name: "Borealer Nadelwald", icon: "🌲", farbe: "#2f5d50", satz: "Fichten, Kiefern, Lärchen: Sie kommen mit kurzen Sommern und harten Wintern zurecht." },
  laubwald: { name: "Laub- und Mischwald", icon: "🌳", farbe: "#5f9a48", satz: "Genug Regen und mindestens vier warme Monate. Im Winter werfen die Bäume ihr Laub ab." },
  hartlaub: { name: "Hartlaubgehölze", icon: "🫒", farbe: "#a8a03c", satz: "Oliven und Korkeichen: kleine, harte Blätter sparen im trockenen Sommer Wasser." },
  lorbeer: { name: "Lorbeerwald", icon: "🍃", farbe: "#3f8f6b", satz: "Immergrün: milde Winter und im Sommer viel Regen." },
  steppe: { name: "Steppe und Halbwüste", icon: "🐎", farbe: "#d3b765", satz: "Zu trocken für Wald. Gräser treiben nach dem Regen aus und ruhen in der Trockenzeit." },
  wueste: { name: "Wüste", icon: "🌵", farbe: "#e6cf9a", satz: "Es verdunstet viel mehr, als Regen fällt. Pflanzen speichern Wasser oder warten als Samen." },
  savanne: { name: "Savanne", icon: "🦒", farbe: "#c0a23a", satz: "Gras mit einzelnen Bäumen. Regenzeit und Trockenzeit wechseln sich ab." },
  regenwald: { name: "Tropischer Regenwald", icon: "🦜", farbe: "#14693a", satz: "Immer warm, immer feucht: Die Bäume wachsen das ganze Jahr." },
  bergland: { name: "Tropisches Hochland", icon: "⛰️", farbe: "#7f8f6a", satz: "Gleichmäßig wie in den Tropen, aber kühl wegen der Höhe." },
};
export function vegetation(w: Werte, breite: number): ZoneId {
  const max = Math.max(...w.t), min = Math.min(...w.t), k = hauptklima(w), warm = w.t.filter(t => t >= 10).length;
  if (max < 0) return "eis";
  if (max < 10) return "tundra";
  if (k === "B") {
    const mitte = w.t.reduce((a, b) => a + b, 0) / 12;
    return summeP(w) < (20 * mitte + 140) / 2 ? "wueste" : "steppe";
  }
  if (k === "A") return aride(w).length <= 2 ? "regenwald" : "savanne";
  if (Math.abs(breite) < 20 && max - min < 9) return "bergland";
  if (warm < 4) return "taiga";
  if (regenzeit(w) === "winter" && max > 18) return "hartlaub";
  return min > 3 && max > 21 ? "lorbeer" : "laubwald";
}

export type Suche = { id: string; titel: string; frage: string; hilfe: string; gebirge?: Gebirge; passt: (w: Werte, p: Punkt, l: Lage, g: Gebirge) => boolean; merke: string; /** Ort auf der Erde, id aus stationen.ts */ echt: string };
const sp = (w: Werte) => Math.max(...w.t) - Math.min(...w.t);
export const SUCHEN: Suche[] = [
  { id: "wald", titel: "Immer warm, immer nass", frage: "Finde einen Ort, an dem jeder Monat mindestens 18 °C hat und kein Monat trocken ist.", hilfe: "Wo steht die Sonne das ganze Jahr hoch?",
    passt: w => Math.min(...w.t) >= 18 && aride(w).length === 0, merke: "Am Äquator steht die Sonne immer hoch. Warme Luft steigt auf, kühlt ab, es regnet: tropischer Regenwald.", echt: "manaus" },
  { id: "see", titel: "Mild am Meer", frage: "Finde nördlich von 45° Nord einen Ort, an dem der kälteste und der wärmste Monat höchstens 14 °C auseinanderliegen.", hilfe: "Von welcher Seite weht in unseren Breiten der Wind?",
    passt: (w, p) => p.breite >= 45 && sp(w) <= 14, merke: "Westwinde bringen Meeresluft an die Westküste: milde Winter, kühle Sommer. Das heißt Maritimität oder Seeklima.", echt: "dublin" },
  { id: "land", titel: "Heiß und bitterkalt", frage: "Finde einen Ort, an dem zwischen Sommer und Winter mindestens 45 °C liegen.", hilfe: "Weit im Norden, und wie weit weg vom Meer?",
    passt: w => sp(w) >= 45, merke: "Land erwärmt sich schnell und kühlt schnell ab. Ohne Meer in der Nähe fehlt der Ausgleich: Kontinentalität.", echt: "jakutsk" },
  { id: "winterregen", titel: "Regen nur im Winter", frage: "Finde einen Ort mit trockenem, warmem Sommer und Regen im Winter.", hilfe: "Suche an der Westküste zwischen 30° und 42°.",
    passt: w => regenzeit(w) === "winter" && Math.max(...w.t) > 18 && hauptklima(w) !== "B", merke: "Im Winter reichen die Westwinde bis hierher, im Sommer liegt trockene, absinkende Luft darüber. So ist es am Mittelmeer, bei Kapstadt und Perth.", echt: "athen" },
  { id: "kueste", titel: "Wüste am Meer", frage: "Finde eine Wüste, die höchstens 200 km vom Meer entfernt ist.", hilfe: "Kaltes Wasser vor der Küste, nahe am Wendekreis.",
    passt: (w, p, l) => vegetation(w, p.breite) === "wueste" && Math.min(l.west, l.ost) <= 200, merke: "Vor der Westküste fließt am Wendekreis kaltes Wasser. Kalte Luft steigt nicht auf, also regnet es kaum. So entstehen Atacama und Namib.", echt: "lima" },
  { id: "monsun", titel: "Sommermonsun", frage: "Finde nördlich von 20° Nord einen Ort, an dem im Juli mindestens siebenmal so viel Regen fällt wie im Januar und mindestens 150 mm.", hilfe: "Im Sommer strömt feuchte Luft vom Meer ins heiße Land. An welcher Küste?",
    passt: (w, p) => p.breite >= 20 && w.p[6] >= 150 && w.p[6] >= 7 * w.p[0], merke: "Im Sommer ist das Land wärmer als das Meer: Luft steigt auf und zieht feuchte Meeresluft nach. Im Winter weht es umgekehrt. Das ist der Monsun.", echt: "mumbai" },
  { id: "schatten", titel: "Im Regenschatten", frage: "Stell das Gebirge an die Westküste. Finde nördlich von 45° Nord einen Ort mit weniger als 350 mm Regen im Jahr, höchstens 1500 km von der Westküste entfernt.", hilfe: "Welche Seite der Berge bekommt den Regen, welche nicht?", gebirge: "west",
    passt: (w, p, l, g) => g === "west" && p.breite >= 45 && p.breite < 62 && summeP(w) < 350 && l.west <= 1500, merke: "Vor den Bergen steigt die Luft auf und regnet sich aus. Dahinter sinkt sie ab, wird wärmer und trocken: Regenschatten.", echt: "erfurt" },
  { id: "fruehling", titel: "Ewiger Frühling", frage: "Finde einen Ort, an dem jeder Monat zwischen 10 und 18 °C warm ist.", hilfe: "Gleich warm ist es am Äquator, aber wo wird es dort kühler?", gebirge: "west",
    passt: w => Math.min(...w.t) >= 10 && Math.max(...w.t) <= 18, merke: "Am Äquator gibt es keine Jahreszeiten, und mit jedem Kilometer Höhe wird es rund 6 °C kühler. So ist es in Quito.", echt: "quito" },
];
