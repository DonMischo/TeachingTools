/**
 * Ebenen-Werkzeug der Sim »Anatomie«: reine Funktionen auf dem ID-Bild (kein DOM).
 * Packen, Antippen, Flecken mit Anker, Hervorheben, Linse und Beschriftungsspalten.
 */
import { tupfe, type Rampenname } from "./stil";
import type { IdBild, PixelBild, Seite, TeilImBild } from "./typen";

/**
 * Gepacktes ID-Bild. `laeufe` ist base64 über eine Folge von Läufen; je Lauf zwei LEB128-Zahlen
 * (7 Bit je Byte, niederwertige zuerst, oberstes Bit = es folgt noch eins): Nummer, dann Länge.
 * Die Läufe gehen zeilenweise von oben links und über Zeilenenden hinweg; ihre Längen ergeben
 * zusammen breite × hoehe. Ein Python-Skript (scripts/anatomie/) schreibt später dasselbe Format.
 *
 * Kein PNG: Manche Browser (Brave) verfälschen aus einem Canvas zurückgelesene Pixel leicht,
 * Nummern dürfen deshalb nie aus einem Bild kommen.
 */
export type GepacktesBild = { breite: number; hoehe: number; teile: TeilImBild[]; laeufe: string };

/** Punkte eines gerenderten Bildes (scripts/anatomie/pixeln.py): dazu je Teil die Farbrampe und je Pixel die Tonstufe. */
export type GerendertesBild = GepacktesBild & { gewebe: string[]; toene: string };

export function packe(bild: IdBild): GepacktesBild {
  const bytes: number[] = [];
  const zahl = (n: number) => {
    for (; n > 127; n >>>= 7) bytes.push((n & 127) | 128);
    bytes.push(n);
  };
  const { ids, breite, hoehe, teile } = bild;
  for (let i = 0, j = 0; i < ids.length; i = j) {
    for (j = i + 1; j < ids.length && ids[j] === ids[i]; j++);
    zahl(ids[i]);
    zahl(j - i);
  }
  return { breite, hoehe, teile, laeufe: btoa(bytes.map(b => String.fromCharCode(b)).join("")) };
}

export function entpacke(g: GepacktesBild): IdBild {
  const roh = atob(g.laeufe);
  let p = 0;
  const zahl = () => {
    let n = 0, b: number, stelle = 0;
    do { b = roh.charCodeAt(p++); n |= (b & 127) << stelle; stelle += 7; } while (b & 128);
    return n;
  };
  const ids = new Uint16Array(g.breite * g.hoehe);
  for (let i = 0; p < roh.length;) {
    const id = zahl(), laenge = zahl();
    ids.fill(id, i, i += laenge);
  }
  return { breite: g.breite, hoehe: g.hoehe, teile: g.teile, ids };
}

/** Gerendertes Bild mit Farben: `toene` hat zwei Pixel je Byte (der erste im oberen Halbbyte), 0 = Umriss, 5 = hellster Ton. */
export function entpackeFarbig(g: GerendertesBild): PixelBild {
  const bild = entpacke(g), roh = atob(g.toene);
  const farben = new Uint8ClampedArray(bild.ids.length * 4);
  bild.ids.forEach((id, i) => {
    if (!id) return;
    const ton = (roh.charCodeAt(i >> 1) >> (i % 2 ? 0 : 4)) & 15;
    tupfe(farben, i, g.gewebe[id - 1] as Rampenname, ton);
  });
  return { ...bild, farben };
}

export function idBei(bild: IdBild, x: number, y: number): number {
  return x >= 0 && y >= 0 && x < bild.breite && y < bild.hoehe ? bild.ids[y * bild.breite + x] : 0;
}

/** Teile mit weniger Punkten sind schwer zu treffen. */
const KLEIN = 60;
const groessen = new WeakMap<IdBild, Map<number, number>>();
function punktzahlen(bild: IdBild) {
  let m = groessen.get(bild);
  if (!m) {
    groessen.set(bild, m = new Map());
    for (const id of bild.ids) if (id) m.set(id, (m.get(id) ?? 0) + 1);
  }
  return m;
}

/**
 * Was wurde angetippt? Die Nummer unter dem Punkt, daneben die nächste innerhalb von `toleranz`
 * Bildpunkten. Ein winziges Teil gewinnt gegen ein großes, wenn es höchstens 2 Punkte entfernt liegt.
 */
export function treffer(bild: IdBild, x: number, y: number, toleranz: number): number {
  const genau = idBei(bild, x, y);
  const zahl = punktzahlen(bild);
  if (genau && zahl.get(genau)! < KLEIN) return genau;
  const weit = genau ? Math.min(2, toleranz) : toleranz;
  const r = Math.floor(weit);
  let beste = genau, abstand = Infinity;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = dx * dx + dy * dy;
      if (d > weit * weit || d >= abstand) continue;
      const id = idBei(bild, x + dx, y + dy);
      if (!id || (genau && zahl.get(id)! >= KLEIN)) continue;
      beste = id;
      abstand = d;
    }
  }
  return beste;
}

/** Zusammengehörige Punkte einer Nummer: Rahmen, Anzahl und ein Anker, der sicher im Teil liegt. */
export type Fleck = { nr: number; punkte: number; x0: number; y0: number; x1: number; y1: number; ankerX: number; ankerY: number };

export function flecken(bild: IdBild): Fleck[] {
  const { breite: b, hoehe: h, ids } = bild;
  // Abstand zum Rand des eigenen Teils (Chamfer 3/4, zwei Durchgänge); Randpunkte bekommen 3.
  const d = new Int32Array(ids.length);
  const gleich = (x: number, y: number, id: number) => x >= 0 && y >= 0 && x < b && y < h && ids[y * b + x] === id;
  const lauf = (i: number, s: 1 | -1) => {
    const id = ids[i];
    if (!id) return;
    const x = i % b, y = (i - x) / b;
    for (const [dx, dy, k] of [[-s, 0, 3], [0, -s, 3], [-s, -s, 4], [s, -s, 4]]) {
      const wert = gleich(x + dx, y + dy, id) ? d[i + dy * b + dx] + k : 3;
      if (wert < d[i]) d[i] = wert;
    }
  };
  d.fill(1 << 30);
  for (let i = 0; i < ids.length; i++) lauf(i, 1);
  for (let i = ids.length - 1; i >= 0; i--) lauf(i, -1);

  const alle = new Map<number, Fleck & { sx: number; sy: number; tief: number; nah: number }>();
  for (let i = 0; i < ids.length; i++) {
    const nr = ids[i];
    if (!nr) continue;
    const x = i % b, y = (i - x) / b;
    let f = alle.get(nr);
    if (!f) alle.set(nr, f = { nr, punkte: 0, x0: x, y0: y, x1: x, y1: y, ankerX: x, ankerY: y, sx: 0, sy: 0, tief: 0, nah: 0 });
    f.punkte++;
    f.sx += x;
    f.sy += y;
    f.x0 = Math.min(f.x0, x);
    f.x1 = Math.max(f.x1, x);
    f.y1 = y;
  }
  // Anker: der tiefste Punkt, bei Gleichstand der nächste am Schwerpunkt.
  for (let i = 0; i < ids.length; i++) {
    const f = alle.get(ids[i]);
    if (!f) continue;
    const x = i % b, y = (i - x) / b;
    const nah = (x - f.sx / f.punkte) ** 2 + (y - f.sy / f.punkte) ** 2;
    if (d[i] > f.tief || (d[i] === f.tief && nah < f.nah)) Object.assign(f, { tief: d[i], nah, ankerX: x, ankerY: y });
  }
  return [...alle.values()]
    .sort((p, q) => p.nr - q.nr)
    .map(({ nr, punkte, x0, y0, x1, y1, ankerX, ankerY }) => ({ nr, punkte, x0, y0, x1, y1, ankerX, ankerY }));
}

/** Alle Nummern, die dieses Teil zeigen; ohne `seite` beide Seiten. */
export function nummern(bild: IdBild, teilId: string, seite?: Seite): number[] {
  return bild.teile.flatMap((t, i) => (t.teil === teilId && (!seite || t.seite === seite) ? [i + 1] : []));
}

export function maske(bild: IdBild, nrs: Set<number>): Uint8Array {
  return Uint8Array.from(bild.ids, id => (nrs.has(id) ? 1 : 0));
}

/** Punkte direkt neben dem Teil (außen), für den Rahmen beim Hervorheben. */
export function umriss(bild: IdBild, nrs: Set<number>): { x: number; y: number }[] {
  const aus: { x: number; y: number }[] = [];
  const drin = (x: number, y: number) => nrs.has(idBei(bild, x, y));
  for (let y = 0; y < bild.hoehe; y++) {
    for (let x = 0; x < bild.breite; x++) {
      if (!drin(x, y) && (drin(x - 1, y) || drin(x + 1, y) || drin(x, y - 1) || drin(x, y + 1))) aus.push({ x, y });
    }
  }
  return aus;
}

export type Linse = { x: number; y: number; r: number };

export function inLinse(linse: Linse, x: number, y: number): boolean {
  return (x - linse.x) ** 2 + (y - linse.y) ** 2 <= linse.r ** 2;
}

/** Welche Schicht sieht man an dieser Stelle? In der Linse die nächste darunter, falls es sie gibt. */
export function sichtbar(ebenenZahl: number, aktiv: number, linse: Linse | null, x: number, y: number): number {
  return linse && inLinse(linse, x, y) ? Math.min(aktiv + 1, ebenenZahl - 1) : aktiv;
}

type Punkt = { x: number; y: number };
const seiteVon = (a: Punkt, b: Punkt, c: Punkt) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
const kreuzen = (a: Punkt, b: Punkt, c: Punkt, d: Punkt) =>
  seiteVon(a, b, c) * seiteVon(a, b, d) < 0 && seiteVon(c, d, a) * seiteVon(c, d, b) < 0;

/**
 * Verteilt Beschriftungen auf eine linke und eine rechte Spalte neben dem Bild. Die Führungslinien
 * laufen von der Bildkante (x = 0 bzw. `breite`) zum Anker und kreuzen sich innerhalb einer Spalte
 * nicht. Zeilenabstand mindestens `zeile`; passt das nicht in `hoehe`, rücken sie zusammen.
 */
export function beschrifte(
  eintraege: { nr: number; x: number; y: number }[], hoehe: number, zeile: number, breite: number,
): { nr: number; seite: "l" | "r"; y: number }[] {
  const nachX = [...eintraege].sort((a, b) => a.x - b.x);
  const halb = Math.ceil(nachX.length / 2);
  return (["l", "r"] as const).flatMap(seite => {
    const spalte = (seite === "l" ? nachX.slice(0, halb) : nachX.slice(halb)).sort((a, b) => a.y - b.y);
    const abstand = Math.min(zeile, hoehe / Math.max(1, spalte.length));
    const ys = spalte.map(e => Math.max(abstand / 2, Math.min(hoehe - abstand / 2, e.y)));
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + abstand);
    for (let i = ys.length - 1; i >= 0; i--) {
      ys[i] = Math.min(ys[i], i === ys.length - 1 ? hoehe - abstand / 2 : ys[i + 1] - abstand);
    }
    // Kreuzen sich zwei Linien, tauschen sie ihre Plätze. Die Linien werden dabei zusammen kürzer,
    // deshalb endet das.
    const kante = seite === "l" ? 0 : breite;
    for (let getauscht = true; getauscht;) {
      getauscht = false;
      for (let i = 0; i < spalte.length; i++) {
        for (let j = i + 1; j < spalte.length; j++) {
          if (kreuzen({ x: kante, y: ys[i] }, spalte[i], { x: kante, y: ys[j] }, spalte[j])) {
            [ys[i], ys[j]] = [ys[j], ys[i]];
            getauscht = true;
          }
        }
      }
    }
    return spalte.map((e, i) => ({ nr: e.nr, seite, y: ys[i] }));
  });
}
