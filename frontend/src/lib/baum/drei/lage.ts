/** Vom gerechneten Baumleben (life.ts) zur Szene: Größe zwischen den Jahren, Wetter, Filmfahrplan. Ohne three.js. */
import type { Baumart } from "./wuchs";

export interface Lebensjahr { a: number; H: number; D: number; V: number; ev: string | null }
export interface Leben { years: Lebensjahr[]; deathAge: number; decay: number; end: number }

export interface Lage {
  art: Baumart; seed: number;
  /** 0 Freistand, 1 Waldrand, 2 im Wald */
  licht: number;
  /** größter Stammdurchmesser im Leben (m): legt Rindenmaßstab und Netz fest */
  endDurchmesser: number;
  /** Jahre seit der Keimung (negativ: Same) */
  t: number;
  hoehe: number; durchmesser: number; vital: number;
  /** Anteil des Zerfalls 0…1 und darüber (Humus); −1 = lebt */
  tot: number;
  saison: number; stunde: number; ereignis: string | null;
}

export const klemm = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const glatt = (a: number, b: number, x: number) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const KEIM_H = .045, KEIM_D = .0012;

/** Höhe und Durchmesser (m) zu jedem Zeitpunkt: Der Zuwachs eines Jahres liegt zwischen Austrieb und Hochsommer. */
export function groesseBei(l: Leben, t: number): { hoehe: number; durchmesser: number; vital: number } {
  const a = Math.min(l.deathAge, Math.max(0, Math.floor(t))), s = t >= l.deathAge + 1 ? 1 : t - Math.floor(t), zu = l.years[a], vor = l.years[a - 1];
  const h0 = vor ? vor.H : KEIM_H, d0 = vor ? vor.D / 100 : KEIM_D, k = t < 0 ? 0 : vor ? glatt(.05, .42, s) : glatt(.4, .72, s), kd = t < 0 ? 0 : vor ? glatt(.1, .6, s) : glatt(.4, .8, s);
  return { hoehe: Math.max(KEIM_H, h0 + (zu.H - h0) * k), durchmesser: Math.max(KEIM_D, d0 + (zu.D / 100 - d0) * kd), vital: zu.V };
}

export const totBei = (l: Leben, t: number) => t > l.deathAge + 1 ? (t - l.deathAge - 1) / Math.max(1, l.decay - 1) : -1;

export interface Wetter { wind: number; truebe: number; regen: number; schnee: number; schneeFall: number; duerre: number; nass: number; reif: number; wolken: number }
/** Wetter aus Jahreszeit und Ereignis; der Winterschnee schwankt von Jahr zu Jahr */
export function wetterBei(saison: number, jahr: number, ev: string | null): Wetter {
  const z = Math.abs(jahr * .618034 + .31) % 1, winter = glatt(.775, .82, saison) * (1 - glatt(.93, .985, saison)), viel = z < .15 ? .15 : .6 + .4 * z;
  const w: Wetter = { wind: .34 + .22 * glatt(.55, .72, saison), truebe: .1 + .25 * winter, regen: 0, schnee: winter * viel, schneeFall: glatt(.77, .79, saison) * (1 - glatt(.86, .89, saison)) * viel, duerre: 0, nass: 0, reif: 0, wolken: .34 + .3 * z };
  if (ev === "duerre" || ev === "kaefer") { w.duerre = glatt(.18, .32, saison) * (1 - glatt(.62, .74, saison)); w.wolken = .12; w.truebe *= 1 - w.duerre; }
  if (ev === "nass") { const r = glatt(.1, .16, saison) * (1 - glatt(.5, .58, saison)); w.regen = r * .8; w.truebe = Math.max(w.truebe, r * .75); w.nass = r; w.wolken = .75; }
  if (ev === "sturm") { const s = glatt(.5, .54, saison) * (1 - glatt(.68, .74, saison)); w.wind += s * 2.1; w.truebe = Math.max(w.truebe, s * .85); w.regen = Math.max(w.regen, s * .55); w.wolken = .8; }
  if (ev === "frost") w.reif = glatt(.075, .09, saison) * (1 - glatt(.12, .16, saison));
  return w;
}

export interface Ansicht { wurzeln: boolean; stroeme: boolean; pilze: boolean; fraktal: boolean; tiefe: number; bewohner: boolean; mass: boolean }
export const ansicht = (a: Partial<Ansicht> = {}): Ansicht => ({ wurzeln: false, stroeme: false, pilze: false, fraktal: false, tiefe: 0, bewohner: false, mass: false, ...a });

export interface Filmszene { dauer: number; t: [number, number]; saison: [number, number] | null; stunde: [number, number]; text: string; ansicht: Ansicht; kern?: string }
/** Ein Baumleben in gut zwei Minuten: Das Alter läuft schnell, die Jahreszeiten auf eigener Uhr. saison null = wie t */
export interface Hauptrolle { name: string; reif: number; nadel: boolean; grund: string }
const ENDE: [RegExp, string][] = [
  [/Borkenkäfer/, "Nach der Dürre kommen die Borkenkäfer. Der Baum kann sich nicht mehr wehren."],
  [/Windwurf/, "Ein Sturm reißt an den flachen Wurzeln. Davon erholt er sich nicht."],
  [/Sturm/, "Ein Sturm bricht Äste aus der Krone. Davon erholt er sich nicht."],
  [/Lichtmangel/, "Unter den großen Nachbarn fehlt das Licht. Die Krone wird immer dünner."],
  [/Trockenheit/, "Zu viele trockene Sommer. Die Krone lichtet sich."],
];
export function drehbuch(l: Leben, { reif, name, nadel, grund }: Hauptrolle): Filmszene[] {
  const d = l.deathAge, mitte = Math.min(reif * 1.5, d * .5), jung = Math.min(28, mitte * .5), nach = (s: number) => d + 1 + s * (l.decay - 1);
  const f = (dauer: number, t: [number, number], saison: [number, number] | null, stunde: [number, number], text: string, a: Partial<Ansicht> = {}): Filmszene => ({ dauer, t, saison, stunde, text, ansicht: ansicht(a) });
  return [
    f(8, [-.6, -.12], [.64, .75], [14.2, 15.4], `Herbst. Ein Same fällt: ${name}.`),
    f(9, [0, .3], null, [8, 10], "Frühling. Der Same quillt. Zuerst kommt die Wurzel, immer nach unten.", { wurzeln: true }),
    f(8, [.3, .7], null, [10, 14], "Der Spross findet das Licht. Ab jetzt lebt er von Fotosynthese.", { wurzeln: true }),
    f(9, [1, 5.4], [.02, 2.4], [9, 15], `Die ersten Jahre: jeden Sommer ein paar ${nadel ? "Nadeln" : "Blätter"} mehr, die Hauptarbeit steckt in den Wurzeln.`, { wurzeln: true, pilze: true }),
    f(13, [5.4, jung], [.1, 2.35], [8, 18], "Jugend. Jede Knospe wächst zum freien Licht, beschattete Äste sterben ab."),
    f(8, [jung, jung * 1.1], [.3, .4], [11, 13], "Wasser steigt im Holz nach oben, Zucker fließt in der Rinde nach unten.", { stroeme: true, wurzeln: true, pilze: true }),
    f(13, [jung * 1.1, mitte], [.4, 2.62], [7.5, 17.4], `${mitte > reif ? "Reife. " : ""}Der Stamm wird dicker, die Krone ${nadel ? "höher. Die Nadeln bleiben auch im Winter und halten mehrere Jahre." : "breiter. Jedes Frühjahr treiben alle Blätter neu."}`),
    f(5, [mitte, mitte], [.36, .38], [12, 12], "Und wie baut er das alles? Mit einer einzigen Regel.", { fraktal: true }),
    f(13, [mitte, mitte], [.38, .4], [12, 12], "Jeder Ast ist ein kleiner Baum. Und jeder Zweig daran wieder.", { fraktal: true, tiefe: 3 }),
    f(7, [mitte, mitte + (d - mitte) * .3], [.4, .62], [19.4, 24.5], `${d >= 200 ? "Jahrhundert um Jahrhundert" : d >= 40 ? "Jahrzehnt um Jahrzehnt" : "Jahr um Jahr"}, Tag und Nacht.`),
    f(11, [mitte + (d - mitte) * .3, d + .7], [.62, 2.88], [7, 16.4], ENDE.find(([r]) => r.test(grund))?.[1] ?? "Alter. Die Krone lichtet sich, Pilze und Spechte ziehen ein."),
    f(9, [nach(.0), nach(.27)], [.9, 1.5], [15.5, 16.6], "Der Baum ist tot und doch voller Leben."),
    f(6, [nach(.3), nach(.36)], [.55, .62], [15, 16], "Eines Tages fällt er."),
    f(11, [nach(.36), nach(.98)], [.62, 3.3], [9, 16], "Moose, Pilze und Käfer machen aus dem Stamm wieder Erde."),
    f(11, [nach(1.02), l.end], [.06, .28], [8.5, 11], "Und aus der Erde ein neuer Baum."),
  ];
}
export const filmlaenge = (f: Filmszene[]) => f.reduce((s, x) => s + x.dauer, 0);
/** Filmstunden rücken im Winter zur Mittagszeit zusammen, sonst spielte ein Dezembernachmittag im Dunkeln (51° Nord) */
function tagzeit(h: number, saison: number) {
  if (h > 18.5) return h % 24;
  const dek = .409 * Math.sin(saison * 2 * Math.PI), lang = 24 / Math.PI * Math.acos(klemm(-Math.tan(.89) * Math.tan(dek), -1, 1));
  return 12 + (h - 12) * Math.min(1, (lang - 2) / 11);
}
export interface Filmbild { nr: number; anteil: number; t: number; saison: number; stunde: number; szene: Filmszene; ende: boolean }
export function filmBei(f: Filmszene[], sek: number): Filmbild {
  let nr = 0, s = Math.max(0, sek);
  while (nr < f.length - 1 && s >= f[nr].dauer) s -= f[nr++].dauer;
  const x = f[nr], k = klemm(s / x.dauer, 0, 1), m = (a: [number, number]) => a[0] + (a[1] - a[0]) * k;
  // Große Zeitspannen gleichmäßig im Verhältnis, sonst raste der Jungbaum vorbei
  const t = x.t[0] > 1 && x.t[1] / x.t[0] > 1.6 ? x.t[0] * Math.pow(x.t[1] / x.t[0], k) : m(x.t), fr = (v: number) => ((v % 1) + 1) % 1;
  const saison = fr(x.saison ? m(x.saison) : t);
  return { nr, anteil: k, t, saison, stunde: tagzeit(m(x.stunde), saison), szene: x, ende: nr === f.length - 1 && s >= x.dauer };
}
