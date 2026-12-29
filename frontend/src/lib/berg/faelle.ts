/** Reaktionen, Rennen und echte Zahlen. Höhen und Temperaturen der Modellblätter sind Stufen, keine Messwerte. */
import type { Reaktion } from "./landschaft";
import type { Vorgabe } from "./teilchen";

/** So viele Modellsekunden vergehen je Sekunde am Bildschirm */
export const TEMPO = 6;
export const STUFEN = 10;
/** Temperaturstufe 1…10 → Wärmeenergie im Modell */
export const waerme = (stufe: number) => .5 + .17 * (stufe - 1);
export const stufe = (T: number) => (T - .5) / .17 + 1;
export const waermeWort = (s: number) => s < 2.5 ? "kalt" : s < 5 ? "lauwarm" : s < 7.5 ? "warm" : s < 11 ? "heiß" : "glühend heiß";

export const REAKTIONEN: { id: string; name: string; text: string; r: Reaktion }[] = [
  { id: "exo", name: "⬇️ exotherm", text: "Das rechte Tal liegt tiefer: Beim Hinunterrollen wird Energie frei.", r: { ea: 6, dH: -4, eaKat: 3 } },
  { id: "endo", name: "⬆️ endotherm", text: "Das rechte Tal liegt höher: Ein Teil der Energie bleibt in den Produkten stecken.", r: { ea: 6, dH: 2, eaKat: 4 } },
  { id: "gleich", name: "⇄ hin und zurück", text: "Beide Täler liegen gleich hoch, und der Pass ist niedrig: Viele Kugeln kommen auch wieder zurück.", r: { ea: 4, dH: 0, eaKat: 2 } },
];

export const FEUER: Vorgabe = { reaktion: { ea: 4, dH: -5, eaKat: 2 }, anzahl: 300, temperatur: .5, waerme: { bleibt: true, kapazitaet: 1.8, verlust: .005 } };
export const KAELTE: Vorgabe = { reaktion: { ea: 2.5, dH: 1.5, eaKat: 2 }, anzahl: 300, temperatur: 1.2, waerme: { bleibt: true, kapazitaet: .5, verlust: .002 } };
export const HOELZER = { funke: .45, streichholz: 1.1 };
export const VERLUSTE = [{ id: "dicht", name: "🧱 im Ofen", verlust: .005 }, { id: "offen", name: "🌳 im Freien", verlust: .02 }, { id: "wind", name: "💨 bei Sturm", verlust: .06 }];

export const ZIEL = 60;
export interface Rennen { id: string; frage: string; a: Vorgabe & { name: string }; b: Vorgabe & { name: string }; warum: string }
const R5: Reaktion = { ea: 5, dH: -4, eaKat: 3 };
export const RENNEN: Rennen[] = [
  { id: "warm", frage: "Gleich viele Kugeln, gleicher Berg. Nur die Temperatur ist anders.", a: { name: "kühl", reaktion: R5, anzahl: 300, temperatur: 1.1 }, b: { name: "wärmer", reaktion: R5, anzahl: 300, temperatur: 1.7 },
    warum: "Beim wärmeren Gemisch springen die Kugeln höher. Dadurch haben nicht nur ein paar mehr, sondern um ein Vielfaches mehr von ihnen genug Energie für den Pass." },
  { id: "viele", frage: "Gleich warm, gleicher Berg. Ein Gemisch ist verdünnt, das andere konzentriert.", a: { name: "150 Kugeln", reaktion: R5, anzahl: 150, temperatur: 1.5 }, b: { name: "500 Kugeln", reaktion: R5, anzahl: 500, temperatur: 1.5 },
    warum: "Jede einzelne Kugel hat dieselbe Chance. Sind es mehr, schaffen es in derselben Zeit auch mehr. In einem echten Gemisch treffen sich die Teilchen außerdem öfter." },
  { id: "korn", frage: "Gleich viel Stoff, gleich warm. Einmal als Klumpen, einmal als Pulver.", a: { name: "Klumpen", reaktion: R5, anzahl: 300, temperatur: 1.5, korn: 300 }, b: { name: "Pulver", reaktion: R5, anzahl: 300, temperatur: 1.5 },
    warum: "Im Klumpen kann nur reagieren, was außen liegt. Die grauen Kugeln müssen warten. Pulver hat viel mehr Oberfläche, deshalb verbrennt Mehlstaub blitzschnell und ein Mehlsack nicht." },
  { id: "kat", frage: "Ein Gemisch wird kräftig geheizt. Das andere bleibt kühl, hat aber einen Katalysator.", a: { name: "warm", reaktion: { ea: 6, dH: -4, eaKat: 2 }, anzahl: 300, temperatur: 1.4 }, b: { name: "kühl + Katalysator", reaktion: { ea: 6, dH: -4, eaKat: 2 }, anzahl: 300, temperatur: 1, katalysator: true },
    warum: "Der Katalysator öffnet einen niedrigeren Pass. Dafür reicht auch bei Kälte der Schwung vieler Kugeln. So arbeiten Enzyme in deinem Körper: bei 37 °C statt im Feuer." },
  { id: "tief", frage: "Bei einer Reaktion wird viel mehr Energie frei, ihr Tal ist tief. Bei der anderen ist das Tal flach, aber auch der Pass niedriger.", a: { name: "tiefes Tal", reaktion: { ea: 6, dH: -7, eaKat: 3 }, anzahl: 300, temperatur: 1.4 }, b: { name: "niedriger Pass", reaktion: { ea: 3.5, dH: -1.5, eaKat: 2 }, anzahl: 300, temperatur: 1.4 },
    warum: "Wie tief das Tal liegt, verrät nichts über das Tempo. Es entscheidet der Pass. Papier könnte beim Verbrennen viel Energie abgeben und liegt trotzdem jahrelang ruhig im Schrank." },
  { id: "falle", frage: "Ein Gemisch hat viele Kugeln, ist aber kalt. Das andere hat wenige, ist aber heiß.", a: { name: "500, kalt", reaktion: R5, anzahl: 500, temperatur: .9 }, b: { name: "150, heiß", reaktion: R5, anzahl: 150, temperatur: 2.1 },
    warum: "Mehr Kugeln helfen im gleichen Verhältnis: dreimal so viele, dreimal so schnell. Die Temperatur wirkt viel stärker." },
];

// ---------- Echte Zahlen ----------
export const GAS = 8.314;
/** Wasserstoffperoxid H₂O₂ → H₂O + ½ O₂, Aktivierungsenergien in kJ/mol (Quelle im Register) */
export const PEROXID = [
  { id: "ohne", name: "ohne Katalysator", ea: 75 }, { id: "mno2", name: "Braunstein (MnO₂)", ea: 58 }, { id: "iodid", name: "Iodid (I⁻)", ea: 56 },
  { id: "platin", name: "Platin, fein verteilt", ea: 49 }, { id: "katalase", name: "Katalase (Enzym der Leber)", ea: 23 },
];
/** Bildungsenthalpien: H₂O(l) −285,8 und H₂O₂(l) −187,8 kJ/mol */
export const PEROXID_DH = -285.8 + 187.8;
/** Wievielmal so schnell, wenn nur die Passhöhe zählt */
export const faktor = (von: number, auf: number, celsius: number) => Math.exp((von - auf) * 1000 / (GAS * (celsius + 273.15)));
/** Wievielmal so schnell bei 10 °C mehr */
export const zehnGrad = (ea: number, celsius: number) => Math.exp(ea * 1000 / GAS * (1 / (celsius + 273.15) - 1 / (celsius + 283.15)));
const z = (n: number) => n.toLocaleString("de-DE", { maximumSignificantDigits: 2 });
export function vielfaches(f: number): string { return f >= 1e9 ? `${z(f / 1e9)} Milliarden` : f >= 1e6 ? `${z(f / 1e6)} Millionen` : z(f); }
export function dauer(s: number): string {
  for (const [w, name] of [[31557600, "Jahre"], [86400, "Tage"], [3600, "Stunden"], [60, "Minuten"], [1, "Sekunden"], [1e-3, "Millisekunden"]] as const) if (s >= w * .995) { const n = z(s / w); return n === "1" ? `1 ${({ Jahre: "Jahr", Tage: "Tag", Stunden: "Stunde", Minuten: "Minute", Sekunden: "Sekunde", Millisekunden: "Millisekunde" })[name]}` : `${n} ${name}`; }
  return "weniger als 1 Millisekunde";
}

// ---------- Diagramme zum Lesen ----------
export interface Lesefall { start: number; ea: number; dH: number; kat: number | null; frage: "ea" | "dh" | "kat" | "zurueck" }
export function lesefall(zufall: () => number, frage: Lesefall["frage"]): Lesefall {
  const w = (a: number, b: number) => 10 * Math.round((a + zufall() * (b - a)) / 10), exo = zufall() < .5, ea = w(50, 100), dH = exo ? -w(20, 60) : w(20, ea - 20), start = exo ? w(-dH + 10, 90) : w(20, 60);
  return { start, ea, dH, frage, kat: frage === "kat" ? Math.max(dH, 0) + 10 * Math.max(1, Math.round((ea - Math.max(dH, 0)) * (.3 + .3 * zufall()) / 10)) : null };
}
export const antwort = (f: Lesefall) => f.frage === "ea" ? f.ea : f.frage === "dh" ? f.dH : f.frage === "kat" ? f.kat! : f.ea - f.dH;
export const LESEFRAGEN: Record<Lesefall["frage"], string> = {
  ea: "Wie groß ist die Aktivierungsenergie Eₐ?", dh: "Wie groß ist die Reaktionsenergie ΔH? Achte auf das Vorzeichen.",
  kat: "Wie groß ist Eₐ auf dem Weg mit Katalysator (gestrichelt)?", zurueck: "Wie groß ist die Aktivierungsenergie der Rückreaktion, also von rechts nach links?",
};
/** Hinweis zum häufigsten Fehler, sonst null */
export function lesefehler(f: Lesefall, wert: number): string | null {
  const r = antwort(f); if (wert === r) return null;
  if (wert === -r) return f.frage === "dh" ? "Der Betrag stimmt, das Vorzeichen nicht. Geht es bergab, ist ΔH negativ." : "Eine Aktivierungsenergie ist immer positiv.";
  if (wert === f.start + f.ea || wert === f.start + f.dH || wert === f.start + (f.kat ?? NaN)) return "Das ist die Höhe an der Achse. Gesucht ist der Unterschied zwischen zwei Höhen.";
  if (f.frage === "zurueck" && wert === f.ea) return "Das ist der Weg von links. Zurück geht es vom rechten Tal aus hinauf.";
  if (f.frage !== "dh" && wert === f.dH) return "Das ist der Unterschied zwischen den beiden Tälern. Gesucht ist der Weg hinauf bis zum höchsten Punkt.";
  return "Lies zuerst ab, wie hoch du startest, und dann, wie hoch der gesuchte Punkt liegt. Zieh beides voneinander ab.";
}
