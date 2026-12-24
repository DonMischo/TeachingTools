/** Vor der Geburt: die Stationen mit ihren Werten und das Teilchenmodell an einer Zotte des Mutterkuchens. */
import { band, glatt, klemme, zufall } from "../auge/formen";

export type Station = {
  /** Wochen nach der Befruchtung */
  woche: number;
  /** Scheitel bis Steiß in cm und Masse in g, soweit bekannt */
  cm?: number; g?: number;
  /** Bildpunkte je Zentimeter im Gebärmutterbild */
  px?: number;
  neu: string;
};

export const STATIONEN: Station[] = [
  { woche: 0, neu: "Eine Eizelle wird von einem Spermium befruchtet. Danach teilt sie sich: 2, 4, 8 Zellen." },
  { woche: 1, neu: "Aus den Zellen ist ein Bläschen geworden (Blastozyste). Etwa am 6. Tag beginnt es, sich in der Schleimhaut einzunisten." },
  { woche: 4, cm: 0.5, px: 24, neu: "Das Herz schlägt schon, etwa seit Tag 22. Arme und Beine sind erst kleine Knospen." },
  { woche: 8, cm: 3, px: 20, neu: "Alle Organe sind angelegt. Von jetzt an heißt das Kind Fetus." },
  { woche: 12, cm: 9, g: 45, px: 13, neu: "Die Organe wachsen und reifen. Das Kind bewegt sich, aber meist spürt man es noch nicht." },
  { woche: 20, cm: 19, g: 460, px: 9, neu: "Die Schwangere spürt die Bewegungen des Kindes (meist ab der 14. bis 18. Woche)." },
  { woche: 28, cm: 27, g: 1300, px: 7.6, neu: "Das Kind nimmt kräftig zu. Die Lunge ist noch nicht reif." },
  { woche: 38, cm: 36, g: 3400, px: 6.4, neu: "Geburtstermin: ausgestreckt etwa 50 cm. Die Lunge ist zuletzt reif geworden. Meist liegt der Kopf unten." },
];

/** Ärztinnen und Ärzte zählen ab dem ersten Tag der letzten Blutung. */
export const schwangerschaftswoche = (woche: number) => woche + 2;

// ---------------------------------------------------------------- Austausch an der Zotte (260 × 180)

export type Stoff = "o2" | "naehr" | "co2" | "harnstoff" | "alkohol";
/** Weg des Blutes der Mutter: aus der Arterie oben links um die Zotte herum in die Vene oben rechts. */
export const MUTTER = [[40, 8], [52, 50], [73, 128], [76, 90], [84, 50], [130, 33], [176, 50], [184, 90], [187, 128], [208, 50], [220, 8]];
/** Haargefäß des Kindes in der Zotte: links hinauf, rechts hinab. */
export const KIND = [[112, 188], [112, 150], [108, 122], [115, 100], [112, 82], [119, 69], [130, 65], [141, 69], [148, 82], [145, 100], [152, 122], [148, 150], [148, 188]];
/** Umriss der Zotte: Stamm und zwei Seitensprosse, je [x, y, halbe Breite]. */
const ZOTTE = [[[130, 190, 46], [130, 150, 33], [128, 112, 29], [130, 92, 31], [130, 80, 29]], [[118, 132, 13], [96, 146, 10], [90, 152, 8]], [[142, 128, 13], [162, 140, 10], [170, 146, 8]]].map(p => band(p));
export const inZotte = (x: number, y: number) => ZOTTE.some(f => f(x, y));
export const inGefaess = band(KIND.map(p => [...p, 7.5]));

function zug(punkte: number[][]) {
  const p = glatt(punkte, 8), l = [0];
  for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  /** Ort beim Anteil a der Länge, `quer` Bildpunkte neben der Mitte */
  return (a: number, quer = 0): [number, number] => {
    const s = klemme(a) * l[l.length - 1];
    let i = 1;
    while (i < p.length - 1 && l[i] < s) i++;
    const t = klemme((s - l[i - 1]) / (l[i] - l[i - 1] || 1)), dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], d = Math.hypot(dx, dy) || 1;
    return [p[i - 1][0] + dx * t - (dy / d) * quer, p[i - 1][1] + dy * t + (dx / d) * quer];
  };
}
const mutter = zug(MUTTER), kind = zug(KIND);

type Lauf = { art: Stoff; seite: "mutter" | "wand" | "kind"; x: number; y: number };
const ANZAHL: Record<Stoff, number> = { o2: 14, naehr: 10, co2: 14, harnstoff: 8, alkohol: 10 };

/**
 * Jedes Teilchen läuft im Kreis: ein Stück mit dem einen Blut, durch die Wand, weiter mit dem anderen.
 * Wo es das Bild verlässt, kommt es vorn wieder herein, darum bleibt die Anzahl gleich.
 */
export function teilchen(takt: number, alkohol: boolean): Lauf[] {
  return (Object.keys(ANZAHL) as Stoff[]).filter(art => alkohol || art !== "alkohol").flatMap((art, a) =>
    Array.from({ length: ANZAHL[art] }, (_, k): Lauf => {
      const p = (((takt / 130 + (k + zufall(k, a) * 0.6) / ANZAHL[art]) % 1) + 1) % 1;
      const zumKind = art !== "co2" && art !== "harnstoff";
      // Übertritt irgendwo an der Schlinge; auf der Seite der Mutter auf gleicher Höhe
      const u = 0.25 + 0.5 * zufall(k, a + 9), um = 0.3 + 0.4 * ((u - 0.25) / 0.5), quer = (zufall(k, a + 3) - 0.5) * 16, eng = (zufall(k, a + 5) - 0.5) * 6;
      const [von, nach] = zumKind ? [mutter, kind] : [kind, mutter];
      const [u0, u1, q0, q1] = zumKind ? [um, u, quer, eng] : [u, um, eng, quer];
      const seite = (vorn: boolean) => (vorn === zumKind ? "mutter" as const : "kind" as const);
      if (p < 0.42) { const [x, y] = von((p / 0.42) * u0, q0); return { art, seite: seite(true), x, y }; }
      if (p > 0.58) { const [x, y] = nach(u1 + ((p - 0.58) / 0.42) * (1 - u1), q1); return { art, seite: seite(false), x, y }; }
      const t = (p - 0.42) / 0.16, [ax, ay] = von(u0, q0), [bx, by] = nach(u1, q1);
      return { art, seite: "wand", x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
    }));
}

/** Rote Blutkörperchen: jedes bleibt in seinem Blut. */
export function blutzellen(takt: number): { seite: "mutter" | "kind"; x: number; y: number }[] {
  return (["mutter", "kind"] as const).flatMap(seite => Array.from({ length: seite === "mutter" ? 26 : 18 }, (_, k) => {
    const n = seite === "mutter" ? 26 : 18, p = (((takt / 170 + (k + zufall(k, 41) * 0.5) / n) % 1) + 1) % 1;
    const [x, y] = seite === "mutter" ? mutter(p, (zufall(k, 7) - 0.5) * 22) : kind(p, (zufall(k, 8) - 0.5) * 4);
    return { seite, x, y };
  }));
}
