/**
 * Die »Reise eines Blutkörperchens«: Spielstand, Lage auf den Adern, Kamera und die beiden Bilder
 * (Ausschnitt um das Blutkörperchen, Übersicht mit gefahrenem Weg). Reine Funktionen.
 */
import { fenster } from "@/components/anatomie/ohr/fahrt";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild, TeilImBild } from "../typen";
import { ANFANG, KREUZUNGEN, LUNGENRUNDE, START, kreuzung, linie, route, ziel, type Strecke } from "./netz";

export type Punkt = [number, number];
type Phase = "kreuzung" | "unterwegs" | "nahbild" | "heim" | "lunge" | "fertig";
export type Stand = {
  phase: Phase; auftrag: string;
  /** Nächste oder erreichte Kreuzung, danach das erreichte Ziel */
  an: string;
  /** Alle Strecken dieser Runde; die letzte wird gerade gefahren */
  weg: Strecke[];
  /** Zurückgelegte Länge auf der letzten Strecke in Bildpunkten */
  s: number;
  runde: number;
};

const abstand = (a: Punkt, b: Punkt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const laenge = (p: Punkt[]) => p.reduce((l, q, i) => (i ? l + abstand(p[i - 1], q) : 0), 0);

/** Der Linienzug bis zur Länge `s` und sein Ende */
function bis(p: Punkt[], s: number): Punkt[] {
  const aus: Punkt[] = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const l = abstand(p[i - 1], p[i]);
    if (l >= s) {
      const t = l ? Math.max(0, s) / l : 0;
      aus.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]);
      return aus;
    }
    aus.push(p[i]);
    s -= l;
  }
  return aus;
}
export const bei = (p: Punkt[], s: number): Punkt => bis(p, s).at(-1)!;

/** Was die letzte Strecke zum Weg davor hinzufügt */
export function abschnitt(weg: Strecke[]): Punkt[] {
  const davor = linie(weg.slice(0, -1)).length;
  return linie(weg).slice(Math.max(0, davor - 1));
}

/** Sekunden für eine Strecke: kurze und lange Wege bleiben gut zu verfolgen. */
export const dauer = (p: Punkt[]) => Math.min(4, Math.max(1.5, laenge(p) / 45));

const ganz = (weg: Strecke[]) => laenge(abschnitt(weg));

export function start(auftrag: string): Stand {
  return { phase: "kreuzung", auftrag, an: START, weg: [...ANFANG], s: ganz(ANFANG), runde: 1 };
}

const los = (z: Stand, phase: Phase, strecke: Strecke): Stand => ({ ...z, phase, weg: [...z.weg, strecke], s: 0 });

export function waehle(z: Stand, n: number): Stand {
  const w = z.phase === "kreuzung" ? kreuzung(z.an)!.wahl[n] : undefined;
  return w ? { ...los(z, "unterwegs", w.strecke), an: w.zu } : z;
}

/** Nach dem Nahbild: durch die Venen zurück */
export const heimwaerts = (z: Stand): Stand => (z.phase === "nahbild" ? los(z, "heim", ziel(z.an)!.heim[0]) : z);

function angekommen(z: Stand): Stand {
  if (z.phase === "unterwegs") return { ...z, phase: kreuzung(z.an) ? "kreuzung" : "nahbild" };
  const jetzt = z.weg.at(-1)!;
  if (z.phase === "heim") {
    const heim = ziel(z.an)!.heim, weiter = heim[heim.indexOf(jetzt) + 1];
    return weiter ? los(z, "heim", weiter) : los(z, "lunge", LUNGENRUNDE[0]);
  }
  const weiter = LUNGENRUNDE[LUNGENRUNDE.indexOf(jetzt) + 1];
  if (weiter) return los(z, "lunge", weiter);
  if (z.an === z.auftrag) return { ...z, phase: "fertig" };
  // Falsch abgebogen: derselbe Auftrag noch einmal, wieder ab der linken Kammer
  return { ...z, phase: "unterwegs", an: START, weg: [...ANFANG], s: 0, runde: z.runde + 1 };
}

const faehrt = (z: Stand) => z.phase === "unterwegs" || z.phase === "heim" || z.phase === "lunge";

/** `sekunden` weiter; auf einer Strecke mit gleichbleibendem Tempo */
export function weiter(z: Stand, sekunden: number): Stand {
  if (!faehrt(z)) return z;
  const p = abschnitt(z.weg), l = laenge(p), s = z.s + (l / dauer(p)) * sekunden;
  return s < l ? { ...z, s } : angekommen({ ...z, s: l });
}

/** Vorspulen bis zur nächsten Kreuzung, zum Ziel oder ans Ende der Runde */
export function naechsterHalt(z: Stand): Stand {
  while (faehrt(z)) z = weiter(z, 10);
  return z;
}

/** In den Schlagadern schiebt jeder Herzschlag das Blut an. */
const inArterie = (z: Stand) => z.phase === "unterwegs" || z.weg.at(-1) === "a-pulmonalis";

/** Wo das Blutkörperchen gezeichnet wird: in Schlagadern in Schüben, sonst gleichmäßig */
export function lage(z: Stand): Punkt {
  const p = abschnitt(z.weg), l = laenge(p);
  let t = l ? z.s / l : 1;
  if (inArterie(z)) {
    const n = Math.round(dauer(p) * 1.3);
    t += (0.7 * Math.sin(2 * Math.PI * n * t)) / (2 * Math.PI * n);
  }
  return bei(p, t * l);
}

/** Sauerstoff an Bord? Abgegeben wird er am Ziel, neu geholt in der Lunge. */
export const hell = (z: Stand) => z.phase === "unterwegs" || z.phase === "kreuzung" || z.phase === "fertig"
  || z.weg.at(-1) === "v-pulmonalis";

/** Der gefahrene Weg: hin und zurück */
export function spur(z: Stand): { hin: Punkt[]; heim: Punkt[] } {
  const zurueck = ziel(z.an) && z.phase !== "unterwegs" ? z.weg.indexOf(ziel(z.an)!.heim[0]) : -1;
  const p = abschnitt(z.weg), davor = linie(z.weg.slice(0, -1));
  const alles = [...davor, ...bis(p, z.s).slice(davor.length ? 1 : 0)];
  if (zurueck < 0) return { hin: alles, heim: [] };
  const n = linie(z.weg.slice(0, zurueck)).length;
  return { hin: alles.slice(0, n), heim: alles.slice(n - 1) };
}

/** Die Ader, deren Name auf dem Rückweg angezeigt wird */
export const RUECKWEG: Partial<Record<Strecke, string>> = {
  "v-herzkranz": "venae-cordis", "v-arm-rechts": "vena-subclavia", "v-cava-superior": "vena-cava-superior",
  "v-jugularis": "vena-jugularis-interna", "v-gesicht": "vena-facialis", "v-brachiocephalica": "vena-brachiocephalica",
  "v-arm": "venae-brachiales", "v-unterarm": "venae-antebrachii", "v-leber": "venae-hepaticae",
  "v-cava-inferior": "vena-cava-inferior", "v-pfortader": "vena-portae-hepatis", "v-renalis": "vena-renalis",
  "v-bein-rechts": "vena-femoralis", "v-becken": "vena-iliaca-interna", "v-oberschenkel": "vena-femoralis",
  "v-unterschenkel": "vena-poplitea", "v-oberschenkel-oben": "vena-femoralis",
  "a-pulmonalis": "arteria-pulmonalis", "v-pulmonalis": "venae-pulmonales",
};

/** Sichtfeld des Ausschnitts in Bildschirmpunkten des Bildes; durch 2 und 3 teilbar */
export const SICHT = 198;

/** Linke obere Ecke des Ausschnitts um (x, y), so wie `fenster` sie wählt */
export function kamera([x, y]: Punkt, zoom: number, breite: number, hoehe: number): Punkt {
  const ab = (m: number, ganzes: number) => Math.max(0, Math.min(Math.round(m - SICHT / zoom / 2), ganzes - SICHT / zoom));
  return [ab(x, breite), ab(y, hoehe)];
}

/** Die Äste einer Kreuzung als Linienzüge */
export function aeste(an: string): Punkt[][] {
  const hin = an === START ? [] : route(an)!.map(w => w.strecke);
  return kreuzung(an)!.wahl.map(w => abschnitt([...ANFANG, ...hin, w.strecke]));
}

const zurStrecke = (q: Punkt, p: Punkt[]) => Math.min(...p.slice(1).map((b, i) => {
  const a = p[i], dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return abstand(q, [a[0] + dx * t, a[1] + dy * t]);
}));

/** Vergrößerung des Ausschnitts */
export const ZOOM = 3;

/**
 * Wo die Ziffern sitzen: auf dem eigenen Ast, so weit vom Anfang, dass sie weder einander noch die
 * anderen Äste verdecken.
 */
export function marken(an: string): Punkt[] {
  const zweige = aeste(an), orte: Punkt[] = [];
  for (const [i, p] of zweige.entries()) {
    let ort = p[0], guete = -1;
    for (let d = 14 / ZOOM; d <= Math.min(laenge(p), SICHT / ZOOM / 2 - 3) && guete < 1; d += 0.5) {
      const q = bei(p, d);
      // 1 heißt: genug Platz. Ziffern brauchen 14 Bildschirmpunkte, fremde Äste 9.
      const g = Math.min(1, ...orte.map(o => (abstand(o, q) * ZOOM) / 14), ...zweige.filter((_, k) => k !== i).map(a => (zurStrecke(q, a) * ZOOM) / 9));
      if (g > guete) { guete = g; ort = q; }
    }
    orte.push(ort);
  }
  return orte;
}

/** Pixelmuster 5 × 7 der Ziffern 1 bis 4 */
const ZIFFERN = [
  "..#...##....#....#....#....#...###.",
  ".###.#...#....#...#...#...#...#####",
  "####.....#....#.###.....#....#####.",
  "...#...##..#.#.#..#.#####...#....#.",
];

function punkt(farben: Uint8ClampedArray, breite: number, x: number, y: number, stoff: Rampenname, stufe: number) {
  const i = Math.round(x), j = Math.round(y);
  if (i >= 0 && j >= 0 && i < breite && j < farben.length / 4 / breite) tupfe(farben, j * breite + i, stoff, stufe);
}

function ziffer(farben: Uint8ClampedArray, breite: number, x: number, y: number, n: number) {
  for (let dy = -6; dy <= 6; dy++) for (let dx = -5; dx <= 5; dx++) {
    if (Math.abs(dx) === 5 && Math.abs(dy) === 6) continue;
    const rand = Math.abs(dx) === 5 || Math.abs(dy) === 6;
    punkt(farben, breite, x + dx, y + dy, rand ? "nerv" : "kern", rand ? 4 : 0);
  }
  for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) {
    if (ZIFFERN[n][j * 5 + i] === "#") punkt(farben, breite, x - 2 + i, y - 3 + j, "mark", 5);
  }
}

/** Das rote Blutkörperchen: eine kleine Scheibe mit Delle, die beim Treiben leicht taumelt */
const SCHEIBE = [
  ["..ooooo..", ".o43332o.", "o4322221o", "o3211121o", "o3223321o", ".o22221o.", "..ooooo.."],
  [".........", "..ooooo..", ".o43332o.", "o4211122o", "o3223321o", ".o22211o.", "..ooooo.."],
  ["...oooo..", ".oo4332o.", "o4432221o", "o321112o.", "o22332o..", ".o221o...", "..oo....."],
];
function zelle(farben: Uint8ClampedArray, breite: number, x: number, y: number, sauerstoff: boolean, takt: number) {
  const form = SCHEIBE[[0, 1, 0, 2][takt % 4]];
  const jeder = (f: (c: string, dx: number, dy: number) => void) =>
    form.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (c !== ".") f(c, x - 4 + i, y - 3 + j); }));
  // Heller Hof, damit sich die rote Scheibe von der roten Ader abhebt
  jeder((_, px, py) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) punkt(farben, breite, px + dx, py + dy, "mark", 5); });
  jeder((c, px, py) => punkt(farben, breite, px, py, "arterie", c === "o" ? 0 : sauerstoff ? +c + 1 : Math.max(1, +c - 2)));
}

/** Linienzug mit runder Feder, `r` ist der Halbmesser. */
function ziehe(farben: Uint8ClampedArray, breite: number, p: Punkt[], stoff: Rampenname, stufe: number, r: number, ids?: Uint16Array, nr = 0) {
  const f = Math.floor(r);
  for (let k = 1; k < p.length; k++) {
    const n = Math.ceil(abstand(p[k - 1], p[k])) || 1;
    for (let s = 0; s <= n; s++) {
      const x = Math.round(p[k - 1][0] + ((p[k][0] - p[k - 1][0]) * s) / n);
      const y = Math.round(p[k - 1][1] + ((p[k][1] - p[k - 1][1]) * s) / n);
      for (let dy = -f; dy <= f; dy++) for (let dx = -f; dx <= f; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        punkt(farben, breite, x + dx, y + dy, stoff, stufe);
        if (ids && x + dx >= 0 && x + dx < breite && y + dy >= 0 && y + dy < ids.length / breite) ids[(y + dy) * breite + x + dx] = nr;
      }
    }
  }
}

/** Alles etwas dunkler, damit der Weg heraussticht */
function dimmen(farben: Uint8ClampedArray, hell: number) {
  for (let i = 0; i < farben.length; i += 4) for (let k = 0; k < 3; k++) farben[i + k] *= hell;
}

/**
 * Der Ausschnitt um das Blutkörperchen. Die Ader, in der es treibt, ist nachgezeichnet (auch hinter
 * Knochen); an einer Kreuzung sind es alle Äste, jeder mit seiner Ziffer.
 */
export function ausschnitt(bild: PixelBild, z: Stand, takt: number): PixelBild {
  const kreuz = z.phase === "kreuzung" ? kreuzung(z.an)! : null;
  const hier = lage(z), jetzt = z.weg.at(-1)!;
  const [x0, y0] = kamera(hier, ZOOM, bild.breite, bild.hoehe);
  const aus = fenster(bild, SICHT, SICHT, ZOOM, x0 + SICHT / ZOOM / 2, y0 + SICHT / ZOOM / 2);
  const ort = ([x, y]: Punkt): Punkt => [(x - x0 + 0.5) * ZOOM, (y - y0 + 0.5) * ZOOM];
  dimmen(aus.farben, kreuz ? 0.55 : 0.75);
  const adern = (kreuz ? aeste(z.an) : [abschnitt(z.weg)]).map(a => a.map(ort));
  // Die nachgezeichneten Adern sind auch antippbar.
  const namen: TeilImBild[] = kreuz ? kreuz.wahl.map(w => ({ teil: w.ader, seite: w.seite })) : [{ teil: aderVon(jetzt) }];
  const stoff: Rampenname = hell(z) ? "arterie" : "vene";
  for (const a of adern) ziehe(aus.farben, SICHT, a, stoff, 0, 5);
  adern.forEach((a, n) => ziehe(aus.farben, SICHT, a, stoff, 3, 3.5, aus.ids, aus.teile.length + n + 1));
  for (const a of adern) ziehe(aus.farben, SICHT, a, stoff, 4, 1.5);
  zelle(aus.farben, SICHT, ...ort(hier), hell(z), takt);
  if (kreuz) marken(z.an).forEach((o, n) => ziffer(aus.farben, SICHT, ...ort(o), n));
  return { ...aus, teile: [...aus.teile, ...namen] };
}

/** Die Ader, die zu einer Strecke gehört */
export const aderVon = (s: Strecke): string =>
  RUECKWEG[s] ?? (s === "rechtes-herz" ? "cor" : KREUZUNGEN.flatMap(k => k.wahl).find(w => w.strecke === s)?.ader ?? "aorta-ascendens");

/** Der ganze Körper mit dem gefahrenen Weg (hin rot, zurück blau), dem Zielring und der jetzigen Stelle */
export function uebersicht(bild: PixelBild, z: Stand): PixelBild {
  const farben = bild.farben.slice(), B = bild.breite;
  const { hin, heim } = spur(z);
  dimmen(farben, 0.6);
  // Erst alle dunklen Ränder, dann die hellen Linien: So bleibt der Weg auf den Adern sichtbar.
  for (const p of [hin, heim]) ziehe(farben, B, p, "kern", 0, 2.9);
  ziehe(farben, B, hin, "arterie", 4, 1);
  ziehe(farben, B, heim, "vene", 5, 1);

  const [zx, zy] = linie([...ANFANG, ...route(z.auftrag)!.map(w => w.strecke)]).at(-1)!;
  for (let dy = -11; dy <= 11; dy++) for (let dx = -11; dx <= 11; dx++) {
    const r = Math.hypot(dx, dy);
    if (r >= 6.5 && r < 11) punkt(farben, B, zx + dx, zy + dy, r < 7.5 || r >= 9.5 ? "kern" : "nerv", r < 7.5 || r >= 9.5 ? 0 : 5);
  }
  const [x, y] = lage(z);
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const r = Math.abs(dx) + Math.abs(dy);
    if (r <= 4) punkt(farben, B, x + dx, y + dy, r <= 2 ? "arterie" : "mark", r <= 2 ? (hell(z) ? 4 : 2) : 5);
  }
  return { ...bild, farben };
}
