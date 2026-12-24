/** Blatt »Skelett zusammensetzen«: Bildpunkte den Stücken zuordnen, das Brett malen, einen Wurf prüfen. */
import { umriss } from "../bild";
import type { IdBild, PixelBild } from "../typen";
import type { Kit } from "./kits";

/** Ein einzeln gerendertes Bild und seine linke obere Ecke auf dem Brett. */
export type Bild = { id: string; x: number; y: number; bild: PixelBild };

type Stueck = {
  id: string;
  /** Aussehen für Haufen und Ziehen. */
  bild: PixelBild;
  /** Wahre Umrissform in Brettgröße (1 = gehört dazu). */
  maske: IdBild;
  /** Mitte des Rahmens auf dem Brett. */
  mitte: { x: number; y: number };
};

export type Puzzle = {
  brett: PixelBild;
  stuecke: Map<string, Stueck>;
  /** Einzelbilder von hinten nach vorn, mit dem Stück, zu dem sie gehören. */
  lagen: (Bild & { stueck: string })[];
  /** Je Brettpunkt das Stück, dem er gehört. */
  eigner: (string | undefined)[];
};

/** Ruft `f` für jeden belegten Punkt eines Einzelbilds: Stelle auf dem Brett, Stelle im Bild, Nummer. */
function punkte({ x, y, bild }: Bild, breite: number, f: (brett: number, hier: number, nr: number) => void) {
  bild.ids.forEach((nr, i) => {
    if (nr) f((y + Math.floor(i / bild.breite)) * breite + x + (i % bild.breite), i, nr);
  });
}

export function baue(kit: Kit, brett: PixelBild, bilder: Bild[]): Puzzle {
  const { breite, hoehe } = brett;
  const gruppe = new Map(Object.entries(kit.gruppen ?? {}).flatMap(([g, ids]) => ids.map(id => [id, g])));
  const lagen = bilder.map(b => ({ ...b, stueck: gruppe.get(b.id) ?? b.id }));

  const stuecke = new Map<string, Stueck>();
  for (const id of new Set(lagen.map(l => l.stueck))) {
    const eigene = lagen.filter(l => l.stueck === id);
    const x0 = Math.min(...eigene.map(l => l.x)), y0 = Math.min(...eigene.map(l => l.y));
    const b = Math.max(...eigene.map(l => l.x + l.bild.breite)) - x0, h = Math.max(...eigene.map(l => l.y + l.bild.hoehe)) - y0;
    const farben = new Uint8ClampedArray(b * h * 4), ids = new Uint16Array(b * h), maske = new Uint16Array(breite * hoehe);
    for (const l of eigene) {
      punkte(l, breite, (p, i) => {
        const q = (Math.floor(p / breite) - y0) * b + (p % breite) - x0;
        farben.set(l.bild.farben.subarray(i * 4, i * 4 + 4), q * 4);
        ids[q] = 1;
        maske[p] = 1;
      });
    }
    stuecke.set(id, {
      id, bild: { breite: b, hoehe: h, ids, farben, teile: [] },
      maske: { breite, hoehe, ids: maske, teile: [] }, mitte: { x: x0 + b / 2, y: y0 + h / 2 },
    });
  }

  // Ein Brettpunkt gehört dem vordersten Bild, das dort dasselbe Teil derselben Seite zeigt.
  const schluessel = (t: { teil: string; seite?: string }) => `${t.teil} ${t.seite ?? ""}`;
  const wo = new Map<string, (string | undefined)[]>();
  for (const l of lagen) {
    punkte(l, breite, (p, _, nr) => {
      const k = schluessel(l.bild.teile[nr - 1]);
      let feld = wo.get(k);
      if (!feld) wo.set(k, feld = new Array<string | undefined>(breite * hoehe));
      feld[p] = l.stueck;
    });
  }
  // An den Rändern weicht die Verkleinerung um wenige Punkte ab: dann zählt der nächste Punkt daneben.
  const nah: [number, number][] = [];
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) nah.push([dx, dy]);
  nah.sort((a, b) => a[0] ** 2 + a[1] ** 2 - (b[0] ** 2 + b[1] ** 2));
  const eigner = Array.from(brett.ids, (nr, p) => {
    const feld = nr ? wo.get(schluessel(brett.teile[nr - 1])) : undefined;
    if (!feld) return undefined;
    for (const [dx, dy] of nah) {
      const s = feld[p + dy * breite + dx];
      if (s) return s;
    }
  });
  return { brett, stuecke, lagen, eigner };
}

type Farbe = [number, number, number, number];
const FLAECHE: Farbe = [52, 62, 90, 255], GRENZE: Farbe = [96, 112, 148, 255];
const LETZTES: Farbe = [235, 244, 255, 255], ZIEL: Farbe = [250, 204, 21, 255];

export function zusammensetzen(puzzle: Puzzle, gesetzt: ReadonlySet<string>, { vorlage = false, letztes, ziel }: {
  /** Schattenriss mit den Grenzen der Plätze. */
  vorlage?: boolean; letztes?: string; ziel?: string;
} = {}): Uint8ClampedArray {
  const { brett, stuecke, lagen, eigner } = puzzle;
  const { breite } = brett;
  let farben: Uint8ClampedArray;
  if (gesetzt.size === stuecke.size) farben = brett.farben.slice();
  else {
    farben = new Uint8ClampedArray(brett.farben.length);
    if (vorlage) {
      brett.ids.forEach((nr, p) => {
        if (!nr) return;
        const e = eigner[p];
        const grenze = !!e && [p % breite < breite - 1 ? p + 1 : p, p + breite].some(q => eigner[q] && eigner[q] !== e);
        farben.set(grenze ? GRENZE : FLAECHE, p * 4);
      });
    }
    for (const l of lagen) {
      if (!gesetzt.has(l.stueck)) continue;
      punkte(l, breite, (p, i) => farben.set(l.bild.farben.subarray(i * 4, i * 4 + 4), p * 4));
    }
    // Wo ein gesetztes Stück vorn liegt, zählt das fertige Bild (Umrisse und Schatten).
    eigner.forEach((e, p) => {
      if (e && gesetzt.has(e)) farben.set(brett.farben.subarray(p * 4, p * 4 + 4), p * 4);
    });
  }
  for (const [id, farbe] of [[letztes, LETZTES], [ziel, ZIEL]] as const) {
    if (!id) continue;
    for (const { x, y } of umriss(stuecke.get(id)!.maske, new Set([1]))) farben.set(farbe, (y * breite + x) * 4);
  }
  return farben;
}

export const toleranz = (schwer: boolean) => (schwer ? 18 : 14);
/** So nah an der wahren Form zählt ein Tipp. */
const NEBEN = 6;

/** Liegt (x, y) richtig für dieses Stück? Gezogen zählt die Mitte, getippt auch die Form. */
function passt(s: Stueck, x: number, y: number, schwer: boolean, getippt: boolean) {
  if (Math.hypot(x - s.mitte.x, y - s.mitte.y) <= toleranz(schwer)) return true;
  if (!getippt) return false;
  const { breite, ids } = s.maske;
  for (let dy = -NEBEN; dy <= NEBEN; dy++) {
    for (let dx = -NEBEN; dx <= NEBEN; dx++) {
      const px = Math.floor(x) + dx, py = Math.floor(y) + dy;
      if (dx * dx + dy * dy <= NEBEN * NEBEN && px >= 0 && px < breite && ids[py * breite + px]) return true;
    }
  }
  return false;
}

type Urteil = { art: "richtig" } | { art: "spiegel" } | { art: "daneben"; richtung: string };

/** `x`, `y`: Brettpunkt, auf dem die Mitte des gezogenen Stücks liegt oder auf den getippt wurde. */
export function versuch(puzzle: Puzzle, id: string, x: number, y: number, schwer: boolean, getippt: boolean): Urteil {
  const s = puzzle.stuecke.get(id)!;
  if (passt(s, x, y, schwer, getippt)) return { art: "richtig" };
  const gegen = puzzle.stuecke.get(id.replace(/-(links|rechts)$/, (_, seite) => (seite === "links" ? "-rechts" : "-links")));
  if (gegen && gegen !== s && passt(gegen, x, y, schwer, getippt)) return { art: "spiegel" };
  const dx = s.mitte.x - x, dy = s.mitte.y - y;
  const zaehlt = (a: number, b: number) => Math.abs(a) >= 0.4 * Math.abs(b) && Math.abs(a) > 4;
  const wege = [
    zaehlt(dy, dx) && (dy < 0 ? "weiter oben" : "weiter unten"),
    zaehlt(dx, dy) && (dx < 0 ? "weiter links im Bild" : "weiter rechts im Bild"),
  ].filter(Boolean);
  return { art: "daneben", richtung: wege.join(" und ") };
}
