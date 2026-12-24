/** Was sich auf den Hautblöcken bewegt: Blut, Wärme und Schweiß (Blatt 2), Reiz und Impulse (Blatt 3). */
import { punkt } from "@/components/anatomie/ohr/fahrt";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { glatt, zufall } from "../auge/formen";
import { bahn, BB, FUEHLER_ORT, gefaesse, oberkante, POREN, schlingen, TIEF_X, TIEF_Y, VORN } from "./bildHaut";
import { BEGINN, beruehrt, ENDE, feuert, REIZE, RUNDE, type Reiz } from "./fuehlen";
import type { Waerme } from "./waerme";

type Punkt = number[];

/** Punkt nach der Strecke s auf einem Linienzug; null dahinter. */
function lauf(p: Punkt[], s: number): Punkt | null {
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], l = Math.hypot(bx - ax, by - ay);
    if (s <= l) return [ax + ((bx - ax) * s) / l, ay + ((by - ay) * s) / l];
    s -= l;
  }
  return null;
}
const laenge = (p: Punkt[]) => p.reduce((n, q, i) => n + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

function maler(bild: PixelBild) {
  const farben = bild.farben.slice();
  /** ein Punkt; `nur`: nur auf diesen Teilen */
  const tupf = (x: number, y: number, rampe: Rampenname, stufe: number, nur?: string[]) => {
    const i = Math.round(x), j = Math.round(y);
    if (i < 0 || j < 0 || i >= bild.breite || j >= bild.hoehe) return;
    const k = j * bild.breite + i;
    if (nur && !nur.includes(bild.teile[bild.ids[k] - 1]?.teil)) return;
    tupfe(farben, k, rampe, stufe);
  };
  return { farben, tupf, fertig: (): PixelBild => ({ ...bild, farben }) };
}

const BLUT = ["arteriola-cutanea", "venula-cutanea", "vas-capillare"];

/** Blatt 2: t in Sekunden; weiter Gefäße heißt schnelleres Blut. */
export function mitWaerme(bild: PixelBild, w: Waerme, weite: number, schwuel: boolean, t: number): PixelBild {
  const m = maler(bild), g = gefaesse("warm"), weg = t * (10 + 34 * w.weite);
  const bahnen: [Punkt[], Rampenname, number][] = [
    [g.tiefA, "arterie", 2], [[...g.tiefV].reverse(), "vene", 2], [g.flachA, "arterie", weite > 1 ? 2 : 1], [[...g.flachV].reverse(), "vene", weite > 1 ? 2 : 1],
    ...schlingen("warm").flatMap(s => [[s.rot, "arterie", 1], [s.blau, "vene", 1]] as [Punkt[], Rampenname, number][]),
  ];
  for (const [eckig, rampe, gross] of bahnen) {
    const p = glatt(eckig), l = laenge(p), abstand = l > 100 ? 23 : l + 4;
    for (let s = weg % abstand; s < l; s += abstand) {
      const [x, y] = lauf(p, s)!;
      for (let k = 0; k < gross * gross; k++) m.tupf(x + (k % gross), y + Math.floor(k / gross), rampe, 5, BLUT);
    }
  }
  // Ort auf der Oberfläche: a quer, b nach hinten
  const flaeche = (a: number, b: number) => [a + TIEF_X * b, oberkante("warm", a, w.haareAuf) - TIEF_Y * b];
  // Wärme: warme Punkte steigen auf; ist die Luft heißer als die Haut, sinken sie in die Haut
  const waerme = Math.min(34, Math.round(Math.abs(w.trocken) / 14));
  for (let i = 0; i < waerme; i++) {
    const [x, y] = flaeche(8 + ((i * 89 + zufall(i, 1) * 40) % (VORN - 16)), zufall(i, 2));
    const p = (t * 0.55 + zufall(i, 3)) % 1, hoch = 24 * (w.trocken > 0 ? p : 1 - p);
    const wx = x + 2.4 * Math.sin(p * 9 + i), stufe = p < 0.6 ? 4 : 3;
    // kleine Schlangenlinie, 2 Punkte breit
    for (let k = 0; k < 7; k++) {
      const ox = wx + (k < 2 || k > 4 ? 0 : 1);
      m.tupf(ox, y - hoch - 1 - k, "arterie", k > 4 ? 5 : stufe);
      m.tupf(ox + 1, y - hoch - 1 - k, "arterie", k > 4 ? 5 : stufe);
    }
  }
  if (w.schweiss > 0) {
    const tropfen = (x: number, y: number, r: number) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const d = dx * dx + dy * dy;
        if (d <= r * r + 1) m.tupf(x + dx, y + dy, "hornhaut", d > r * r - r ? 1 : dx + dy < -1 ? 5 : 3);
      }
    };
    const px = POREN.warm[0], py = oberkante("warm", px, false) - 2;
    tropfen(px, py, 1 + Math.floor(((t * 0.9) % 1) * 3));
    const nass = schwuel && w.folge === "steigt";
    const mehr = Math.min(16, 3 + Math.round(w.schweiss * 14));
    for (let i = 0; i < mehr; i++) {
      const [x, y] = flaeche(14 + ((i * 67 + zufall(i, 5) * 30) % (VORN - 30)), 0.15 + 0.7 * zufall(i, 6));
      if (nass) {
        // Der Schweiß verdunstet nicht: Die Tropfen wachsen, laufen nach vorn und tropfen ab.
        const p = (t * 0.35 + zufall(i, 7)) % 1;
        const lauf = Math.max(0, p - 0.5) * 24;
        for (let k = 3; k < lauf + 3; k++) m.tupf(x - 6 * p, y + lauf - k, "hornhaut", 2);
        tropfen(x - 6 * p, y + lauf, p < 0.5 ? 2 : 3);
      } else tropfen(x, y, (t * 0.5 + zufall(i, 7)) % 1 < 0.6 ? 2 : 1);
    }
    // Dunst
    const dunst = Math.min(30, Math.round(w.verdunstet / 14));
    for (let i = 0; i < dunst; i++) {
      const [x, y] = flaeche(10 + ((i * 53 + zufall(i, 8) * 30) % (VORN - 20)), zufall(i, 9));
      const p = (t * 0.7 + zufall(i, 10)) % 1, wx = x + 3 * Math.sin(p * 7 + i);
      for (let k = 0; k < 4; k++) m.tupf(wx + (k % 2), y - 4 - 24 * p - (k >> 1), "hornhaut", p < 0.5 ? (k ? 4 : 5) : 2);
    }
  }
  return m.fertig();
}

/** Kleine Zeichen für die Reize: je Buchstabe eine Farbe, unten liegt die Spitze. */
const FARBEN: Record<string, [Rampenname, number]> = {
  o: ["pupille", 1], w: ["zahn", 5], g: ["zahn", 2], h: ["hornhaut", 4], b: ["hornhaut", 2], y: ["fett", 3], d: ["fett", 1],
  r: ["arterie", 3], n: ["haar", 2], k: ["pupille", 4], v: ["galle", 3], u: ["galle", 1],
};
const BILDCHEN: Record<Reiz, string[]> = {
  feder: ["........oo...", "......oowwo..", ".....owwgwo..", "....owwgwwo..", "...owwgwwo...", "..owwgwwgo...", "..owgwwoo....", "..ogwwo......", "..noo........", ".n...........", "n............"],
  druck: ["....oooo.....", "....orrro....", "....ogggo....", "....oyyyo....", "....oydyo....", "....oydyo....", "....oydyo....", "....oydyo....", "....oydyo....", "....ogggo....", ".....ooo....."],
  handy: ["..ooooooooo..", "..okkkkkkko..", "..okhhhhhko..", "..okhbbbhko..", "..okhhhhhko..", "..okhbbhhko..", "..okhhhhhko..", "..okhhhhhko..", "..okkkwkkko..", "..okkkkkkko..", "..ooooooooo.."],
  dehnung: [".............", "...o.....o...", "..oro...oro..", ".orro...orro.", "orrrooooorrro", "orrrrro.orrrrro", "orrrooooorrro", ".orro...orro.", "..oro...oro..", "...o.....o...", "............."],
  eis: ["...ooooooo...", "..owwwwwwbo..", ".owwwwwwbbo..", ".ohhhhhobbo..", ".ohwhhhobbo..", ".ohhhhhobbo..", ".ohhhhhobbo..", ".ohhhhhobo...", ".ohhhhhoo....", "..ooooo......"],
  kaktus: [".....ooo.....", "....ovvuo....", "..w.ovvuo.w..", "...wovvuow...", "....ovvuo....", "..w.ovvuo.w..", "...wovvuow...", "....ovvuo....", ".....ouo.....", "......g......", "......g......"],
};

/** Blatt 3: der Gegenstand über der Fingerkuppe, der Ring am Fühler und die Impulse auf seiner Faser. */
export function mitReiz(bild: PixelBild, reiz: Reiz, t: number): PixelBild {
  const m = maler(bild), fuehler = REIZE.find(r => r.id === reiz)!.fuehler;
  const [fx, fy, r] = FUEHLER_ORT.finger[fuehler], an = beruehrt(t);
  // Berührstelle auf der Oberfläche über dem Fühler
  const bx = fx + 7, by = oberkante("finger", fx) - 9;
  const weg = an ? 0 : t < BEGINN ? (BEGINN - t) * 24 : Math.min(14, (t - ENDE) * 24);
  const lauf3 = (t - BEGINN) / (ENDE - BEGINN);
  const dx = !an ? 0 : reiz === "feder" ? Math.round(lauf3 * 36 - 18) : reiz === "handy" ? (Math.floor(t * 15) % 2) * 2 - 1 : 0;
  if (an) {
    // Die Haut gibt nach: ein Schatten an der Stelle
    for (let a = 0; a < 40; a++) {
      const w = (a / 40) * Math.PI * 2, weit = reiz === "dehnung" ? 18 + 6 * Math.min(1, lauf3 * 3) : 13;
      m.tupf(bx + dx + weit * Math.cos(w), by + 4 * Math.sin(w), "haut", 0);
    }
  }
  const zeilen = BILDCHEN[reiz], auseinander = reiz === "dehnung" && an ? Math.round(Math.min(1, lauf3 * 3) * 5) : 0;
  zeilen.forEach((zeile, j) => [...zeile].forEach((c, i) => {
    if (!FARBEN[c]) return;
    const x = bx + dx + (i - 6.5) * 2 + (auseinander ? (i < 7 ? -auseinander : auseinander) : 0), y = by - weg - (zeilen.length - j) * 2 + 3;
    for (let k = 0; k < 4; k++) m.tupf(x + (k % 2), y + (k >> 1), ...FARBEN[c]);
  }));
  // Impulse: ausgesendet, solange der Fühler feuert, dann die Faser hinab zum Gehirn
  const takt = reiz === "handy" ? 0.12 : 0.28, pfad = glatt(bahn("finger", fuehler)), tempo = 80;
  for (let k = Math.floor(t / takt); k > (t - 3.5) / takt; k--) {
    const ab = k * takt;
    if (!feuert(reiz, ((ab % RUNDE) + RUNDE) % RUNDE)) continue;
    const p = lauf(pfad, (t - ab) * tempo);
    if (!p) continue;
    punkt(m.farben, BB, p[0] - 2, p[1] - 2, [61, 32, 35], 5);
    punkt(m.farben, BB, p[0] - 1, p[1] - 1, [255, 255, 255], 3);
  }
  if (feuert(reiz, t)) {
    for (let y = fy - r; y <= fy + r; y++) for (let x = fx - r - 3; x <= fx + r + 3; x++) {
      const i = y * BB + x;
      if (bild.teile[bild.ids[i] - 1]?.teil === fuehler) punkt(m.farben, BB, x, y, [255, 255, 255], 1, 0.45);
    }
    for (let a = 0; a < 48; a++) {
      const w = (a / 48) * Math.PI * 2, x = fx + (r + 4) * Math.cos(w), y = fy + (r + 1) * Math.sin(w);
      punkt(m.farben, BB, x, y, a % 6 < 3 ? [255, 255, 255] : [20, 24, 40], 2);
    }
  }
  return m.fertig();
}
