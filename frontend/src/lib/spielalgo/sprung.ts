/**
 * Springen in 2D-Spielen: einfache Schwerkraft wie früher und die Hilfen, mit
 * denen sich moderne Spiele »fair« anfühlen.
 *
 * - Sprung aus Höhe und Zeit: g = 2·h / t², v0 = 2·h / t (Kyle Pittman, GDC 2016)
 * - Fallen schwerer als Steigen (fallFaktor): kurze, harte Landung
 * - Sprunghöhe steuern (abbruch): Taste früh loslassen = mehr Schwerkraft
 * - Schweben am Scheitel (scheitel): weniger Schwerkraft, solange die Taste gehalten wird
 * - Coyote-Zeit: kurz nach der Kante darf man noch springen
 * - Sprungpuffer: zu früh gedrückt wird gemerkt und bei der Landung ausgeführt
 *
 * Einheiten: Kacheln und Sekunden, y zeigt nach unten (wie auf dem Bildschirm).
 * Die Figur steht mit den Füßen auf (x, y).
 */

export interface SprungRegeln {
  /** Sprunghöhe in Kacheln bei gehaltener Taste */
  hoehe: number;
  /** Sekunden bis zum Scheitel */
  zeitHoch: number;
  /** Schwerkraft × beim Fallen (1 = so schwer wie beim Steigen) */
  fallFaktor: number;
  /** Schwerkraft × beim Steigen ohne gehaltene Taste (1 = Sprung immer gleich hoch) */
  abbruch: number;
  /** Schwerkraft × nahe am Scheitel mit gehaltener Taste (1 = aus) */
  scheitel: number;
  /** höchste Fallgeschwindigkeit in Kacheln/s (0 = unbegrenzt) */
  maxFall: number;
  /** Sekunden nach der Kante, in denen der Sprung noch gilt */
  coyote: number;
  /** Sekunden, die ein zu früh gedrückter Sprung gemerkt wird */
  puffer: number;
  /** Laufgeschwindigkeit in Kacheln/s */
  lauf: number;
}

/** wie in frühen Spielen: eine Schwerkraft, feste Höhe, keine Hilfen */
export const ALT: SprungRegeln = { hoehe: 3.2, zeitHoch: 0.42, fallFaktor: 1, abbruch: 1, scheitel: 1, maxFall: 0, coyote: 0, puffer: 0, lauf: 6 };
/** wie in vielen heutigen Jump-'n'-Runs */
export const MODERN: SprungRegeln = { hoehe: 3.2, zeitHoch: 0.36, fallFaktor: 2, abbruch: 3, scheitel: 0.5, maxFall: 20, coyote: 0.1, puffer: 0.12, lauf: 6 };

/** Figurbox in Kacheln */
export const FIGUR_B = 0.6;
export const FIGUR_H = 1.15;
/** fester Rechenschritt: 120 Schritte je Sekunde, unabhängig von der Bildrate */
export const DT = 1 / 120;
/** unterhalb dieses Anteils von v0 zählt die Figur als »am Scheitel« */
export const SCHEITEL_ZONE = 0.18;

export function sprungWerte(r: Pick<SprungRegeln, "hoehe" | "zeitHoch">): { g: number; v0: number } {
  return { g: (2 * r.hoehe) / (r.zeitHoch * r.zeitHoch), v0: (2 * r.hoehe) / r.zeitHoch };
}

export interface Figur {
  x: number;
  y: number;
  vx: number;
  vy: number;
  amBoden: boolean;
  /** Sekunden seit dem letzten Bodenkontakt */
  seitBoden: number;
  /** Restzeit eines gemerkten Sprungs */
  puffer: number;
  /** seit dem letzten Bodenkontakt schon gesprungen (kein zweiter Coyote-Sprung) */
  gesprungen: boolean;
  blick: 1 | -1;
}

export function neueFigur(x: number, y: number): Figur {
  return { x, y, vx: 0, vy: 0, amBoden: true, seitBoden: 0, puffer: 0, gesprungen: false, blick: 1 };
}

export interface Eingabe {
  links: boolean;
  rechts: boolean;
  /** Sprungtaste gehalten */
  sprung: boolean;
  /** Sprungtaste in diesem Schritt neu gedrückt */
  gedrueckt: boolean;
}

export const KEINE_EINGABE: Eingabe = { links: false, rechts: false, sprung: false, gedrueckt: false };

export type SprungArt = "boden" | "coyote" | "puffer";
export type Ereignis =
  | { art: "sprung"; wie: SprungArt; x: number; y: number }
  | { art: "landung"; tempo: number; x: number; y: number }
  | { art: "kante"; x: number; y: number }
  | { art: "stoss"; x: number; y: number }
  | { art: "tod"; x: number; y: number };

export interface Welt {
  b: number;
  h: number;
  fest(x: number, y: number): boolean;
  /** berührt das Rechteck eine Gefahr (Stacheln)? */
  gefahr?(x0: number, y0: number, x1: number, y1: number): boolean;
}

const EPS = 1e-6;

function ueberlappt(w: Welt, x: number, y: number): boolean {
  const x0 = Math.floor(x - FIGUR_B / 2), x1 = Math.floor(x + FIGUR_B / 2 - EPS);
  const y0 = Math.floor(y - FIGUR_H), y1 = Math.floor(y - EPS);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (w.fest(i, j)) return true;
  return false;
}

/** ein Rechenschritt; verändert `f` und gibt zurück, was passiert ist */
export function schritt(f: Figur, e: Eingabe, r: SprungRegeln, w: Welt, dt = DT): Ereignis[] {
  const ev: Ereignis[] = [];
  const { g, v0 } = sprungWerte(r);

  // Laufen: zur Zielgeschwindigkeit hin beschleunigen, in der Luft träger
  const zielV = ((e.rechts ? 1 : 0) - (e.links ? 1 : 0)) * r.lauf;
  if (zielV !== 0) f.blick = zielV > 0 ? 1 : -1;
  const a = (f.amBoden ? 1 / 0.07 : 1 / 0.14) * r.lauf * dt;
  f.vx += Math.max(-a, Math.min(a, zielV - f.vx));

  // Springen: jetzt gedrückt oder gemerkt, und am Boden oder noch in der Coyote-Zeit
  const wunsch = e.gedrueckt || f.puffer > 0;
  const darf = f.amBoden || (!f.gesprungen && f.seitBoden <= r.coyote);
  let gesprungen = false;
  if (wunsch && darf) {
    const wie: SprungArt = !f.amBoden ? "coyote" : e.gedrueckt ? "boden" : "puffer";
    f.vy = -v0;
    f.amBoden = false;
    f.gesprungen = true;
    f.puffer = 0;
    f.seitBoden = Infinity;
    gesprungen = true;
    ev.push({ art: "sprung", wie, x: f.x, y: f.y });
  } else if (e.gedrueckt) f.puffer = r.puffer;
  else f.puffer = Math.max(0, f.puffer - dt);

  // Schwerkraft: am Scheitel leichter, beim Fallen und nach dem Loslassen schwerer
  let faktor = 1;
  if (r.scheitel !== 1 && f.gesprungen && e.sprung && Math.abs(f.vy) < v0 * SCHEITEL_ZONE) faktor = r.scheitel;
  else if (f.vy > 0) faktor = r.fallFaktor;
  else if (f.vy < 0 && !e.sprung) faktor = r.abbruch;
  f.vy += g * faktor * dt;
  if (r.maxFall > 0) f.vy = Math.min(f.vy, r.maxFall);

  // erst waagrecht, dann senkrecht bewegen und aus Wänden schieben
  f.x += f.vx * dt;
  if (ueberlappt(w, f.x, f.y)) {
    if (f.vx > 0) f.x = Math.floor(f.x + FIGUR_B / 2) - FIGUR_B / 2 - EPS;
    else if (f.vx < 0) f.x = Math.floor(f.x - FIGUR_B / 2) + 1 + FIGUR_B / 2 + EPS;
    f.vx = 0;
  }
  const warAmBoden = f.amBoden;
  f.amBoden = false;
  f.y += f.vy * dt;
  if (ueberlappt(w, f.x, f.y)) {
    if (f.vy > 0) {
      f.y = Math.floor(f.y - EPS);
      if (!warAmBoden) ev.push({ art: "landung", tempo: f.vy, x: f.x, y: f.y });
      f.amBoden = true;
    } else {
      f.y = Math.floor(f.y - FIGUR_H) + 1 + FIGUR_H + EPS;
      ev.push({ art: "stoss", x: f.x, y: f.y });
    }
    f.vy = 0;
  }
  if (warAmBoden && !f.amBoden && !gesprungen) ev.push({ art: "kante", x: f.x, y: f.y });
  if (f.amBoden) { f.seitBoden = 0; f.gesprungen = false; } else f.seitBoden += dt;

  const rand = 0.06;
  if (f.y > w.h + 1.5 || w.gefahr?.(f.x - FIGUR_B / 2 + rand, f.y - FIGUR_H + rand, f.x + FIGUR_B / 2 - rand, f.y - rand)) {
    ev.push({ art: "tod", x: f.x, y: f.y });
  }
  return ev;
}

// ───────────────────────── Sprungkurve ─────────────────────────

const flach: Welt = { b: 1e9, h: 1e9, fest: (_x, y) => y >= 0 };

/**
 * Ein Sprung auf flachem Boden, Taste `halten` Sekunden gedrückt.
 * Liefert Zeit und Höhe (in Kacheln über dem Boden) bis zur Landung.
 */
export function sprungKurve(r: SprungRegeln, halten = Infinity): { t: number; h: number }[] {
  const f = neueFigur(0, 0);
  const punkte = [{ t: 0, h: 0 }];
  for (let k = 0; k < 2400; k++) {
    const t = k * DT;
    schritt(f, { links: false, rechts: false, sprung: t < halten, gedrueckt: k === 0 }, r, flach);
    punkte.push({ t: (k + 1) * DT, h: -f.y });
    if (f.amBoden && k > 0) break;
  }
  return punkte;
}

export const scheitelHoehe = (kurve: { h: number }[]) => Math.max(...kurve.map(p => p.h));
export const flugZeit = (kurve: { t: number }[]) => kurve[kurve.length - 1].t;

// ───────────────────────── Übungsstrecke ─────────────────────────

export interface Schild { x: number; nr: number; titel: string; text: string }

export interface Level extends Welt {
  zeilen: string[];
  start: [number, number];
  /** x der Merkpunkte (Neustart nach Sturz am letzten erreichten) */
  merkpunkte: number[];
  ziel: [number, number];
  schilder: Schild[];
}

/**
 * Feldzeichen: `#` Erde (oben Gras), `=` Stein, `^` Stacheln am Boden,
 * `v` Stacheln an der Decke, `.` frei.
 */
export function sprungLevel(): Level {
  const B = 88, H = 11;
  const g = Array.from({ length: H }, () => Array<string>(B).fill("."));
  const fuell = (x0: number, x1: number, y0: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c;
  };
  // ① Lücken
  fuell(0, 12, 9, 10, "#");
  fuell(17, 22, 9, 10, "#");
  fuell(27, 40, 9, 10, "#");
  // ② Stacheln oben und unten: Ein kurzer Hüpfer passt überall dazwischen. Ein voller Sprung (feste
  //    Höhe wie früher) nur genau unter der Lücke in der Decke, dort stößt der Kopf an Stein statt Stacheln
  fuell(31, 39, 0, 4, "=");
  fuell(32, 33, 5, 5, "v");
  fuell(37, 38, 5, 5, "v");
  fuell(35, 35, 8, 8, "^");
  // ③ Hüpfkette über der Grube
  for (const x of [43, 47, 51, 55]) fuell(x, x + 1, 9, 10, "=");
  fuell(59, 67, 9, 10, "#");
  // ④ hoch hinaus: zwei Stufen
  fuell(64, 67, 7, 8, "=");
  fuell(68, 87, 5, 10, "#");
  fuell(87, 87, 0, 4, "=");
  const zeilen = g.map(z => z.join(""));
  const zeichen = (x: number, y: number) => (x < 0 || x >= B ? "=" : y < 0 || y >= H ? "." : zeilen[y][x]);
  return {
    b: B, h: H, zeilen,
    fest: (x, y) => { const c = zeichen(x, y); return c === "#" || c === "="; },
    gefahr: (x0, y0, x1, y1) => {
      for (let j = Math.floor(y0); j <= Math.floor(y1); j++) for (let i = Math.floor(x0); i <= Math.floor(x1); i++) {
        const c = zeichen(i, j);
        if (c !== "^" && c !== "v") continue;
        const [ky0, ky1] = c === "^" ? [j + 0.45, j + 1] : [j, j + 0.55];
        if (x1 > i + 0.15 && x0 < i + 0.85 && y1 > ky0 && y0 < ky1) return true;
      }
      return false;
    },
    start: [2.5, 9],
    merkpunkte: [2.5, 18.5, 28.5, 39.5, 60.5],
    ziel: [82, 5],
    schilder: [
      { x: 6, nr: 1, titel: "Lücken", text: "Spring an der Kante ab. Einen Tick zu spät? Mit Coyote-Zeit klappt es trotzdem." },
      { x: 29, nr: 2, titel: "Stacheln oben", text: "Tipp die Sprungtaste nur kurz an: Wer früh loslässt, springt niedriger. Ohne diese Hilfe bleibt nur ein voller Sprung genau unter die Lücke in der Decke." },
      { x: 40, nr: 3, titel: "Hüpfkette", text: "Drück schon kurz vor der Landung, der Sprungpuffer merkt es sich." },
      { x: 61, nr: 4, titel: "Hoch hinaus", text: "Taste lange halten: zwei Stufen, je zwei Kacheln hoch." },
    ],
  };
}

/** Merkpunkt, an dem man nach einem Sturz bei x wieder anfängt */
export function merkpunktVor(level: Level, x: number): number {
  let m = level.merkpunkte[0];
  for (const p of level.merkpunkte) if (p <= x) m = p;
  return m;
}

/** Schild, dessen Abschnitt gerade läuft */
export function abschnitt(level: Level, x: number): Schild | null {
  let s: Schild | null = null;
  for (const k of level.schilder) if (k.x - 3 <= x) s = k;
  return s;
}
