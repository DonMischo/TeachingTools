/** Ein Lebenslauf als Folge von Bildern: Aus Masse, Phase und Anteil wird die Ansicht für die Bühne (oder die Zeichnung). */
import { inPhase, rest, R_SONNE_KM, type Phase, type PhaseId } from "./modell";
import type { Ansicht, Koerper } from "./szene";

export const PHASEN: Record<PhaseId, { name: string; sek: number; text: string }> = {
  wolke: { name: "Gaswolke zieht sich zusammen", sek: 9, text: "Die Schwerkraft zieht Gas und Staub zusammen. In der Mitte wird es immer heißer, ringsum bleibt eine Scheibe, aus der Planeten werden können." },
  haupt: { name: "Hauptreihe", sek: 9, text: "Im Kern verschmilzt Wasserstoff zu Helium. Die Hitze drückt nach außen, die Schwerkraft nach innen: Gleichgewicht." },
  riese: { name: "Roter Riese", sek: 9, text: "Der Wasserstoff im Kern ist verbraucht. Der Kern schrumpft, die Hülle bläht sich auf und kühlt ab." },
  helium: { name: "Heliumbrennen", sek: 5, text: "Jetzt verschmilzt Helium zu Kohlenstoff und Sauerstoff. Der Stern wird wieder kleiner und heißer." },
  agb: { name: "Zweites Aufblähen", sek: 6, text: "Auch das Helium im Kern ist verbraucht. Der Stern wird ein letztes Mal riesig und verliert viel Gas." },
  nebel: { name: "Planetarischer Nebel", sek: 9, text: "Die Hülle fliegt davon und leuchtet, weil der heiße Kern sie bestrahlt. Das dauert nur einige zehntausend Jahre." },
  weiss: { name: "Weißer Zwerg", sek: 8, text: "Übrig bleibt der nackte Kern, nur noch so klein wie ein Planet. Er erzeugt keine Energie mehr und kühlt langsam aus." },
  ueber: { name: "Überriese", sek: 8, text: "Der Stern bläht sich gewaltig auf. Im Kern entstehen nacheinander immer schwerere Elemente, zuletzt Eisen. Damit ist Schluss, denn Eisen liefert keine Energie." },
  wolf: { name: "Wolf-Rayet-Stern", sek: 6, text: "Der Stern hat seine Hülle weggeblasen. Sein heißes Inneres liegt frei." },
  kollaps: { name: "Zusammenbruch", sek: 6, text: "Der Kern bricht zusammen, und nichts hält ihn auf. Vielleicht gibt es vorher noch eine Explosion, vielleicht verlischt der Stern einfach. Das wird gerade erforscht." },
  supernova: { name: "Supernova", sek: 10, text: "Der Eisenkern bricht in weniger als einer Sekunde zusammen. Die Hülle prallt zurück und explodiert, heller als Milliarden Sonnen. Dabei verteilen sich die Elemente, aus denen auch du bestehst." },
  neutron: { name: "Neutronenstern", sek: 8, text: "Mehr als eine Sonnenmasse in einer Kugel von etwa 24 Kilometern Breite. Er dreht sich rasend schnell und schickt zwei Strahlen durchs All, wie ein Leuchtturm." },
  loch: { name: "Schwarzes Loch", sek: 9, text: "Nicht einmal Licht kommt mehr heraus. Zu sehen ist nur, was darum kreist: hier eine Scheibe aus heißem Gas. Allein im All wäre es völlig dunkel." },
};
const glatt = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SONNE = (x: number): Koerper => ({ id: "sonne", name: "Sonne heute", R: 1, x, T: 5772, art: "stern" }), ERDE = (x: number): Koerper => ({ id: "erde", name: "Erde", R: 6371 / R_SONNE_KM, x, T: 288, art: "planet" });
/** Ringe zum Vergleich, sobald der Stern groß genug ist */
const ringe = (R: number) => R > 60 ? [{ R: 215, name: "Erdbahn" }, ...(R > 400 ? [{ R: 1118, name: "Jupiterbahn" }] : [])] : [];

export function ansichtVon(m: number, p: Phase, a: number): Ansicht {
  const z = inPhase(p, a), stern = (o: Partial<Koerper> = {}): Koerper => ({ id: "stern", name: "", R: z.R, x: 0, T: z.T, art: "stern", ...o }), r = z.R;
  switch (p.id) {
    case "wolke": { const r0 = p.R[1], an = glatt(.55, 1, a); return { koerper: an > 0 ? [stern({ R: r0 * (.12 + .88 * an ** 2), T: 3200 + (inPhase(p, 1).T - 3200) * an })] : [], blick: r0, mitte: 0, nebel: { art: 0, anteil: a, R: 1.7 * r0 }, neigung: .22 }; }
    case "nebel": { const F = 60; return { koerper: [stern({ R: F * .022, T: 60000, art: "weiss" })], blick: F, mitte: 0, nebel: { art: 1, anteil: a, R: 1.6 * F } }; }
    case "supernova": { const R1 = p.R[0], F = R1 * (1 + a), ein = glatt(.08, .02, a); return { koerper: a < .08 ? [stern({ R: R1 * (.55 + .45 * ein), T: 3600 + 9000 * (1 - ein) })] : a > .6 ? [stern({ R: F * .02, T: 60000, art: "weiss" })] : [], blick: F, mitte: 0, nebel: a < .07 ? null : { art: 2, anteil: (a - .07) / .93, R: 1.65 * F } }; }
    case "kollaps": { const s = 1 - glatt(.15, 1, a); return { koerper: s > .01 ? [stern({ R: p.R[0] * (.02 + .98 * s * s), T: 2200 + (inPhase(p, 0).T - 2200) * s })] : [], blick: p.R[0], mitte: 0 }; }
    case "loch": return { koerper: [stern({ art: "loch", R: rest(m).radius / R_SONNE_KM })], blick: rest(m).radius / R_SONNE_KM * 7.5, mitte: 0, neigung: .12 };
    case "neutron": return { koerper: [stern({ art: "neutron", T: 60000 })], blick: r * 4, mitte: 0 };
    case "weiss": return { koerper: [stern({ art: "weiss", name: "Dein Stern" }), ERDE(-(r + .0145))], blick: r, mitte: -.62 * r };
    default: { const b = Math.max(r, 1); return { koerper: [stern({ name: "Dein Stern" }), SONNE(-(r * 1.12 + 1.55))], blick: b, mitte: -(r > 1 ? .28 * r + .55 : 1.1), weite: r < 1 ? 3.4 : 3, ringe: ringe(r) }; }
  }
}
