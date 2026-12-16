/**
 * Umland: Jede Regionskarte liegt in einer größeren, prozedural erzeugten Landschaft. Der handgebaute Kern bleibt, wie er ist;
 * rundherum wachsen Wiesen, Wälder, Teiche oder Stollen, durch die die Wege zum Kartenrand weiterlaufen.
 * Darin liegen Verstecke (»Kleinbiotope«: uralte Bäume, Wurzelhöhlen, Felsnadeln, Quellen …), an denen sich Wesen zeigen,
 * und Truhen. Alles hängt nur von der Saat ab: In einer Sitzung ist die Saat der Sitzungscode, den die Lehrkraft beim
 * Start bekommt — alle Spielerinnen und Spieler laufen also durch dieselbe Landschaft.
 *
 * Gerechnet wird nur mit ganzen Zahlen und +, −, ·: So kommt auf jedem Gerät dieselbe Karte heraus.
 */
import { erreichbar, OHNE_WEG, type Ausgang, type Punkt, type RegionKarte } from "./welt";

/** So viele Felder Umland liegen auf jeder Seite um den Kern */
export const RAND = 18;
/** Der äußerste Ring ist dichter Wald oder Fels: Man kommt nicht an den Kartenrand, außer auf den Wegen */
const WALL = 5;

export type BiotopArt = "uralt" | "baumhoehle" | "wurzelhoehle" | "hohlstamm" | "hoehleneingang" | "felsnadel" | "steinkreis"
  | "pilzring" | "quelle" | "dickicht" | "ruinenbogen" | "kristall" | "tropfstein";
/** Grundriss (Breite, Tiefe) und ob das Wesen davor oder in der Mitte steht */
export const BIOTOP: Record<BiotopArt, { b: number; t: number; mitte?: boolean; name: { de: string; en: string }; bei: { de: string; en: string } }> = {
  uralt: { b: 2, t: 2, name: { de: "Uralter Baum", en: "Ancient tree" }, bei: { de: "bei einem uralten Baum", en: "by an ancient tree" } },
  baumhoehle: { b: 1, t: 1, name: { de: "Baumhöhle", en: "Tree hollow" }, bei: { de: "an einer Baumhöhle", en: "at a tree hollow" } },
  wurzelhoehle: { b: 2, t: 2, name: { de: "Wurzelhöhle", en: "Root cave" }, bei: { de: "an einer Wurzelhöhle", en: "at a root cave" } },
  hohlstamm: { b: 3, t: 1, name: { de: "Hohler Stamm", en: "Hollow log" }, bei: { de: "bei einem hohlen Stamm", en: "by a hollow log" } },
  hoehleneingang: { b: 3, t: 2, name: { de: "Höhleneingang", en: "Cave mouth" }, bei: { de: "vor einem Höhleneingang", en: "at a cave mouth" } },
  felsnadel: { b: 2, t: 2, name: { de: "Felsnadel", en: "Crag" }, bei: { de: "an einer Felsnadel", en: "at a crag" } },
  steinkreis: { b: 3, t: 3, name: { de: "Steinkreis", en: "Stone circle" }, bei: { de: "an einem Steinkreis", en: "at a stone circle" } },
  pilzring: { b: 3, t: 3, mitte: true, name: { de: "Hexenring", en: "Fairy ring" }, bei: { de: "in einem Hexenring aus Pilzen", en: "in a fairy ring of mushrooms" } },
  quelle: { b: 2, t: 2, name: { de: "Quelle", en: "Spring" }, bei: { de: "an einer Quelle", en: "at a spring" } },
  dickicht: { b: 2, t: 2, name: { de: "Dickicht", en: "Thicket" }, bei: { de: "in einem Dickicht", en: "in a thicket" } },
  ruinenbogen: { b: 3, t: 1, name: { de: "Ruinenbogen", en: "Ruined arch" }, bei: { de: "an einem alten Ruinenbogen", en: "at an old ruined arch" } },
  kristall: { b: 2, t: 2, name: { de: "Kristallnest", en: "Crystal cluster" }, bei: { de: "bei leuchtenden Kristallen", en: "by glowing crystals" } },
  tropfstein: { b: 2, t: 2, name: { de: "Tropfsteine", en: "Stalagmites" }, bei: { de: "zwischen Tropfsteinen", en: "among stalagmites" } },
};

export interface Versteck { art: BiotopArt; /** linke obere Ecke des Grundrisses */ p: Punkt; /** hier steht das Wesen */ platz: Punkt }
export interface Umland {
  karte: RegionKarte;
  /** Versatz des Kerns: alter Punkt + (dx, dy) = neuer Punkt */
  dx: number; dy: number;
  verstecke: Versteck[];
  truhen: Punkt[];
  /** je Ausgang (Ziel): der Weg vom Kern zum neuen Kartenrand, vom Kern nach außen */
  pfade: Record<string, Punkt[]>;
}

interface Profil {
  /** Zeichen des Außenrings und des Grunds */
  wand: string; grund: string;
  /** ab diesem Rauschwert steht Wald (kleiner = mehr Wald), Teiche, Blumen, Felder; Anteil einzelner Bäume und Felsen */
  wald: number; teich: number; blumen: number; feld: number; einzeln: number; fels: number;
  /** Dickicht »D« statt Baum in diesem Anteil des Waldes */
  dickicht?: number;
  biotope: [BiotopArt, number][];
}
const WIESE: Profil = { wand: "T", grund: ".", wald: 0.6, teich: 0.8, blumen: 0.66, feld: 2, einzeln: 0.03, fels: 0.012,
  biotope: [["uralt", 2], ["baumhoehle", 2], ["wurzelhoehle", 3], ["hohlstamm", 2], ["steinkreis", 1], ["pilzring", 2], ["quelle", 2], ["dickicht", 2], ["felsnadel", 1], ["hoehleneingang", 1], ["ruinenbogen", 1]] };
const PROFILE: Record<string, Profil> = {
  village: { ...WIESE, feld: 0.7 },
  village_japan: { ...WIESE, feld: 0.7, wald: 0.56, biotope: [["quelle", 3], ["steinkreis", 3], ["uralt", 3], ["felsnadel", 2], ["wurzelhoehle", 2], ["dickicht", 2], ["hohlstamm", 1], ["pilzring", 1], ["baumhoehle", 1]] },
  waters: { ...WIESE, wald: 0.64, teich: 0.66, biotope: [["quelle", 4], ["wurzelhoehle", 2], ["hohlstamm", 2], ["uralt", 1], ["baumhoehle", 1], ["dickicht", 2], ["steinkreis", 1], ["pilzring", 1], ["felsnadel", 1]] },
  castle: { ...WIESE, wald: 0.55, fels: 0.03, biotope: [["ruinenbogen", 4], ["felsnadel", 3], ["hoehleneingang", 2], ["steinkreis", 2], ["uralt", 1], ["dickicht", 1], ["quelle", 1], ["wurzelhoehle", 1]] },
  forest: { ...WIESE, wald: 0.44, teich: 0.84, einzeln: 0.05, biotope: [["uralt", 3], ["baumhoehle", 4], ["wurzelhoehle", 4], ["hohlstamm", 3], ["pilzring", 2], ["dickicht", 2], ["quelle", 1], ["hoehleneingang", 1], ["steinkreis", 1]] },
  mythic_forest: { ...WIESE, wald: 0.5, blumen: 0.56, biotope: [["pilzring", 4], ["steinkreis", 3], ["uralt", 3], ["quelle", 3], ["baumhoehle", 2], ["kristall", 1], ["ruinenbogen", 1], ["wurzelhoehle", 1]] },
  dark_forest: { ...WIESE, wald: 0.4, teich: 0.86, blumen: 2, dickicht: 0.3, biotope: [["dickicht", 4], ["wurzelhoehle", 3], ["hoehleneingang", 2], ["uralt", 2], ["hohlstamm", 2], ["baumhoehle", 2], ["ruinenbogen", 1], ["pilzring", 1]] },
  graveyard: { ...WIESE, wald: 0.66, teich: 2, blumen: 2, einzeln: 0.05, fels: 0.02, biotope: [["ruinenbogen", 4], ["steinkreis", 3], ["dickicht", 3], ["uralt", 2], ["hoehleneingang", 2], ["wurzelhoehle", 1], ["baumhoehle", 1]] },
  moor: { ...WIESE, wald: 0.68, teich: 0.6, blumen: 0.8, biotope: [["quelle", 3], ["hohlstamm", 3], ["dickicht", 3], ["steinkreis", 2], ["wurzelhoehle", 2], ["felsnadel", 1], ["uralt", 1], ["pilzring", 2]] },
  mountains: { ...WIESE, wald: 0.62, teich: 2, feld: 2, blumen: 0.8, einzeln: 0.04, fels: 0.06,
    biotope: [["felsnadel", 4], ["hoehleneingang", 4], ["quelle", 2], ["kristall", 2], ["steinkreis", 1], ["uralt", 1], ["dickicht", 1], ["hohlstamm", 1]] },
  // Wüste: offener Sand, dürre Bäume am Rand, Felsen und alte Steine statt Wald
  desert: { wand: "T", grund: ".", wald: 1.5, teich: 0.9, blumen: 2, feld: 2, einzeln: 0.018, fels: 0.03,
    biotope: [["ruinenbogen", 2], ["steinkreis", 3], ["felsnadel", 3], ["quelle", 3], ["hoehleneingang", 1]] },
  // Regenwald: sehr dichter Wald, viele Tümpel; Meer: Palmen und Teiche am Strand; Eis: lichte Tundra, Findlinge; Himmel: offene Wolkenfelder
  rainforest: { ...WIESE, wald: 0.34, teich: 0.7, blumen: 2, feld: 2, einzeln: 0.05, dickicht: 0.35,
    biotope: [["uralt", 3], ["baumhoehle", 3], ["wurzelhoehle", 3], ["hohlstamm", 3], ["quelle", 2], ["dickicht", 2], ["ruinenbogen", 1], ["steinkreis", 1]] },
  sea: { wand: "T", grund: ".", wald: 1.2, teich: 0.9, blumen: 2, feld: 2, einzeln: 0.03, fels: 0.04,
    biotope: [["felsnadel", 4], ["quelle", 3], ["steinkreis", 3], ["ruinenbogen", 1]] },
  ice: { wand: "T", grund: ".", wald: 1.0, teich: 0.8, blumen: 2, feld: 2, einzeln: 0.03, fels: 0.05,
    biotope: [["felsnadel", 4], ["steinkreis", 3], ["quelle", 2], ["hoehleneingang", 1], ["kristall", 2], ["ruinenbogen", 1]] },
  sky: { wand: "T", grund: ".", wald: 1.1, teich: 2, blumen: 2, feld: 2, einzeln: 0.04, fels: 0.01,
    biotope: [["steinkreis", 4], ["kristall", 3], ["quelle", 3], ["ruinenbogen", 2], ["felsnadel", 1], ["hoehleneingang", 1]] },
  caves: { wand: "V", grund: "u", wald: 2, teich: 2, blumen: 2, feld: 2, einzeln: 0, fels: 0.02,
    biotope: [["kristall", 5], ["tropfstein", 5], ["quelle", 2], ["pilzring", 2], ["hoehleneingang", 2], ["ruinenbogen", 1]] },
  underworld: { wand: "V", grund: "u", wald: 2, teich: 2, blumen: 2, feld: 2, einzeln: 0, fels: 0.03,
    biotope: [["kristall", 4], ["tropfstein", 4], ["ruinenbogen", 3], ["steinkreis", 2], ["hoehleneingang", 1]] },
};

// ── fester Zufall und Rauschen (nur ganze Zahlen, damit jedes Gerät dasselbe rechnet) ──
function saatZahl(text: string): number {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
  return a >>> 0;
}
/** Zahl 0…65535 aus Gitterpunkt und Saat */
function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) & 0xffff;
}
/** Weiches Rauschen 0…1 auf einem Gitter der Weite `w` (Felder), gerechnet in Tausendsteln */
export function rausch(x: number, y: number, w: number, s: number): number {
  const fx = Math.floor((x * 1024) / w), fy = Math.floor((y * 1024) / w);
  const ix = fx >> 10, iy = fy >> 10;
  let tx = fx & 1023, ty = fy & 1023;
  tx = (tx * tx * (3072 - 2 * tx)) >> 20; ty = (ty * ty * (3072 - 2 * ty)) >> 20;   // weiche Stufe, 0…1024
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  const oben = a * (1024 - tx) + b * tx, unten = c * (1024 - tx) + d * tx;
  return (oben * (1024 - ty) + unten * ty) / (65535 * 1024 * 1024);
}
const zwei = (x: number, y: number, w: number, s: number) => rausch(x, y, w, s) * 0.67 + rausch(x, y, w / 2, s + 7) * 0.33;
function zufall(s: number): () => number {
  let a = s | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Abstand ohne Math.hypot (dessen letzte Stelle je Browser abweichen darf) */
const weite = (a: number, b: number) => Math.sqrt(a * a + b * b);
const GEHT = new Set([".", ",", "b", "f", ":", "*", "s", "x", "y", "u", "/"]);

/**
 * Baut die Landschaft um eine Regionskarte. `kern` bleibt unverändert in der Mitte; alle Punkte der neuen Karte
 * (Start, Stein, Türen, Gebiete, Objekte) sind um (RAND, RAND) verschoben, die Ausgänge liegen am neuen Rand.
 */
export function erweitere(kern: RegionKarte, region: string, saat: string): Umland {
  const P = PROFILE[region] ?? WIESE;
  const S = saatZahl(`${saat}:${region}`);
  const rnd = zufall(S);
  const dx = RAND, dy = RAND;
  const B = kern.breite + 2 * RAND, H = kern.hoehe + 2 * RAND;
  const R: string[][] = [];
  const imKern = (x: number, y: number) => x >= dx && y >= dy && x < dx + kern.breite && y < dy + kern.hoehe;
  /** Abstand zum Kern in Feldern (0 = im Kern) */
  const zumKern = (x: number, y: number) => Math.max(dx - x, x - (dx + kern.breite - 1), dy - y, y - (dy + kern.hoehe - 1), 0);
  const zumRand = (x: number, y: number) => Math.min(x, y, B - 1 - x, H - 1 - y);
  const hoehle = P.grund === "u";

  for (let y = 0; y < H; y++) {
    const zeile: string[] = [];
    for (let x = 0; x < B; x++) {
      if (imKern(x, y)) { zeile.push(kern.raster[y - dy][x - dx]); continue; }
      const rand = zumRand(x, y), kernweit = zumKern(x, y);
      // der Außenring franst nach innen aus, damit er nicht wie eine Mauer aussieht
      if (rand < WALL + Math.floor(rausch(x, y, 5, S + 1) * 3)) { zeile.push(P.wand); continue; }
      if (hoehle) { zeile.push("V"); continue; }
      const wald = zwei(x, y, 9, S + 2);
      let z = P.grund;
      if (wald > P.wald || hash(x, y, S + 3) < P.einzeln * 65536) z = P.dickicht && hash(x, y, S + 4) < P.dickicht * 65536 ? "D" : "T";
      else if (kernweit >= 3 && zwei(x, y, 10, S + 5) > P.teich) z = "~";
      else if (kernweit >= 3 && zwei(x, y, 12, S + 6) > P.feld) z = "f";
      else if (hash(x, y, S + 8) < P.fels * 65536) z = "O";
      else if (zwei(x, y, 7, S + 9) > P.blumen) z = "*";
      zeile.push(z);
    }
    R.push(zeile);
  }
  // Felswände an der Kernkante (die Berge) laufen draußen ein bis drei Felder weit als ausgefranster Fels weiter, statt gerade gegen die
  // Wiese zu enden. Nur vor Wandstücken, deren Nachbarn entlang der Kante auch Wand sind: Ausgänge bleiben frei. Wege, Verstecke und die
  // Erreichbarkeit kommen erst danach und öffnen, was nötig ist.
  if (!hoehle) {
    const wand = (x: number, y: number) => imKern(x, y) && R[y][x] === "V";
    const vorWand = (x: number, y: number): boolean => {
      const cx = Math.max(dx, Math.min(dx + kern.breite - 1, x)), cy = Math.max(dy, Math.min(dy + kern.hoehe - 1, y));
      if (!wand(cx, cy)) return false;
      if (cx !== x && cy !== y) return wand(cx + (cx === dx ? 1 : -1), cy) && wand(cx, cy + (cy === dy ? 1 : -1));   // schräg vor einer Ecke
      return cx === x ? wand(cx - 1, cy) && wand(cx + 1, cy) : wand(cx, cy - 1) && wand(cx, cy + 1);
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
      const d = zumKern(x, y);
      if (d === 0 || d > 3 || !vorWand(x, y)) continue;
      if (d <= 1 + Math.floor(rausch(x, y, 4, S + 60) * 3)) R[y][x] = "V";
    }
  }
  // Flüsse: Wasser, das an der Kernkante endet (die Flüsse der Dörfer), läuft draußen bis zum Rand weiter, statt an der Kante
  // abzubrechen. Die ersten zwei Felder gerade (dort schließt das gemalte Wasser des Kerns an), dann in sanften Bögen bis zu vier
  // Felder zur Seite; in einer Biegung wird er ein Feld breiter, so berühren sich die Reihen nie nur an der Ecke.
  const fluss = new Set<number>();
  const flussReihen: { quer: boolean; reihen: Map<number, [number, number]> }[] = [];   // je Fluss: Reihe (quer zur Kante) → erstes, letztes Feld
  if (!hoehle) {
    const KANTEN: [number, number, number][] = [[0, -1, kern.breite], [0, 1, kern.breite], [-1, 0, kern.hoehe], [1, 0, kern.hoehe]];
    KANTEN.forEach(([ox, oy, lang], e) => {
      const randFeld = (i: number): Punkt => ox ? [ox < 0 ? 0 : kern.breite - 1, i] : [i, oy < 0 ? 0 : kern.hoehe - 1];
      const nass = (i: number) => { const [x, y] = randFeld(i); return "~l".includes(kern.raster[y][x]); };
      for (let i = 0; i < lang; i++) {
        if (!nass(i) || (i > 0 && nass(i - 1))) continue;
        let w = 0;
        while (i + w < lang && nass(i + w)) w++;
        const reihen = new Map<number, [number, number]>();
        let alt = i;
        for (let n = 1; n <= RAND; n++) {
          const anlauf = Math.max(0, Math.min(1, (n - 2) / 5));
          const ziel = i + Math.round((rausch(n, e, 7, S + 70 + i) - 0.5) * 8 * anlauf);
          const links = Math.max(alt - 1, Math.min(alt + 1, ziel));
          const von = Math.min(alt, links), bis = Math.max(alt, links) + w - 1;
          // Reihe in Umlandkoordinaten: q quer zur Kante (wie weit draußen), j längs der Kante
          const q = ox ? (ox < 0 ? dx - n : dx + kern.breite - 1 + n) : (oy < 0 ? dy - n : dy + kern.hoehe - 1 + n);
          reihen.set(q, [(ox ? dy : dx) + von, (ox ? dy : dx) + bis]);
          for (let j = von; j <= bis; j++) {
            const [x, y] = ox ? [q, dy + j] : [dx + j, q];
            if (x < 0 || y < 0 || x >= B || y >= H || imKern(x, y)) continue;
            R[y][x] = "~";
            fluss.add(y * B + x);
          }
          alt = links;
        }
        flussReihen.push({ quer: !!ox, reihen });
      }
    });
  }
  const frei = (x: number, y: number) => x >= 0 && y >= 0 && x < B && y < H && GEHT.has(R[y][x]);
  const setze = (x: number, y: number, z: string) => { if (x >= 0 && y >= 0 && x < B && y < H && !imKern(x, y)) R[y][x] = z; };
  /** Über einen Fluss führt eine Brücke statt eines Damms */
  const oeffne = (x: number, y: number) => { if (!imKern(x, y) && !GEHT.has(R[y]?.[x] ?? "")) setze(x, y, fluss.has(y * B + x) ? "b" : P.grund); };

  // Wege: Jeder Ausgang des Kerns läuft in leichten Bögen weiter bis zum neuen Rand
  const pfade: Record<string, Punkt[]> = {};
  const ausgaenge: Ausgang[] = [];
  for (const a of kern.ausgaenge ?? []) {
    const [ax, ay] = [a.p[0] + dx, a.p[1] + dy];
    const r: Punkt = a.p[0] === 0 ? [-1, 0] : a.p[0] === kern.breite - 1 ? [1, 0] : a.p[1] === 0 ? [0, -1] : [0, 1];
    const pfad: Punkt[] = [];
    let x = ax, y = ay, n = 0;
    while (true) {
      x += r[0]; y += r[1]; n++;
      // Seitenschritt: der Weg schlängelt sich, bleibt aber in seinem Streifen und endet gerade
      const rest = r[0] ? (r[0] < 0 ? x : B - 1 - x) : r[1] < 0 ? y : H - 1 - y;
      if (rest > WALL + 1 && n > 2 && n % 3 === 0) {
        const quer = Math.round((rausch(n, 0, 6, S + 20 + ausgaenge.length) - 0.5) * 3.2);
        for (let i = 0; i < Math.abs(quer); i++) {
          const nx = x + (r[0] ? 0 : Math.sign(quer)), ny = y + (r[0] ? Math.sign(quer) : 0);
          if (imKern(nx, ny) || zumRand(nx, ny) < WALL + 2 || Math.abs(r[0] ? ny - ay : nx - ax) > 5) break;
          setze(x, y, hoehle ? "u" : fluss.has(y * B + x) ? "b" : ","); pfad.push([x, y]);
          x = nx; y = ny;
        }
      }
      setze(x, y, hoehle ? "u" : fluss.has(y * B + x) ? "b" : ",");
      pfad.push([x, y]);
      if (x <= 0 || y <= 0 || x >= B - 1 || y >= H - 1) break;
    }
    pfade[a.ziel] = pfad;
    ausgaenge.push({ p: [x, y], ziel: a.ziel, an: a.an });
  }

  // Rundweg: ein Trampelpfad in losem Abstand um den Kern, mit Lücken — er verbindet die Wege und führt an Verstecken vorbei
  if (!hoehle) {
    const nahFluss = (x: number, y: number) => {
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (fluss.has((y + j) * B + x + i)) return true;
      return false;
    };
    const lauf = (x: number, y: number) => {
      if (imKern(x, y) || "~b".includes(R[y]?.[x] ?? "~")) return;
      if (zwei(x, y, 14, S + 30) > 0.36 || nahFluss(x, y)) setze(x, y, ",");
    };
    const obenY = (x: number) => dy - 9 + Math.round((rausch(x, 1, 8, S + 31) - 0.5) * 5);
    const untenY = (x: number) => dy + kern.hoehe + 8 + Math.round((rausch(x, 2, 8, S + 32) - 0.5) * 5);
    const linksX = (y: number) => dx - 9 + Math.round((rausch(3, y, 8, S + 33) - 0.5) * 5);
    const rechtsX = (y: number) => dx + kern.breite + 8 + Math.round((rausch(4, y, 8, S + 34) - 0.5) * 5);
    // Brücken zuerst: Wo der Rundweg einen Fluss kreuzt, liegt eine Brücke über die ganze Breite, die Ufer daneben werden Weg
    for (const { quer, reihen } of flussReihen) {
      for (const linie of quer ? [linksX, rechtsX] : [obenY, untenY]) {
        for (const [q, [von, bis]] of reihen) {
          if (linie(Math.round((von + bis) / 2)) !== q) continue;
          for (let j = von; j <= bis; j++) { const [x, y] = quer ? [q, j] : [j, q]; if (R[y]?.[x] === "~") setze(x, y, "b"); }
          for (const j of [von - 2, von - 1, bis + 1, bis + 2]) { const [x, y] = quer ? [q, j] : [j, q]; if (!"~b".includes(R[y]?.[x] ?? "~")) setze(x, y, ","); }
          break;
        }
      }
    }
    for (let x = dx - 9; x < dx + kern.breite + 9; x++) { lauf(x, obenY(x)); lauf(x, untenY(x)); }
    for (let y = dy - 9; y < dy + kern.hoehe + 9; y++) { lauf(linksX(y), y); lauf(rechtsX(y), y); }
  }

  // Verstecke: locker verteilt (Poisson-Scheiben), mit Lichtung und einem Standplatz davor
  const verstecke: Versteck[] = [];
  const objekte = kern.objekte.map(o => ({ ...o, x: o.x + dx, y: o.y + dy }));
  const summe = P.biotope.reduce((n, [, g]) => n + g, 0);
  const wunsch = Math.round((B * H - kern.breite * kern.hoehe) / 210);
  for (let versuch = 0; versuch < 900 && verstecke.length < wunsch; versuch++) {
    let u = rnd() * summe, art = P.biotope[0][0];
    for (const [a, g] of P.biotope) { u -= g; if (u <= 0) { art = a; break; } }
    const { b, t, mitte } = BIOTOP[art];
    const x = WALL + 3 + Math.floor(rnd() * (B - 2 * WALL - 6 - b)), y = WALL + 3 + Math.floor(rnd() * (H - 2 * WALL - 7 - t));
    if (zumKern(x, y) < 4 || zumKern(x + b - 1, y + t) < 4 || imKern(x, y)) continue;
    const mx = x + (b - 1) / 2, my = y + (t - 1) / 2;
    if (verstecke.some(v => weite(v.p[0] - mx, v.p[1] - my) < 9)) continue;
    let amFluss = false;
    for (let j = y - 4; j <= y + t + 5 && !amFluss; j++) for (let i = x - 4; i <= x + b + 4; i++) if (fluss.has(j * B + i)) { amFluss = true; break; }
    if (amFluss) continue;
    let aufWeg = false;
    for (let j = -1; j <= t + 1 && !aufWeg; j++) for (let i = -1; i <= b; i++) if (",b".includes(R[y + j]?.[x + i] ?? "")) { aufWeg = true; break; }
    if (aufWeg) continue;
    // Lichtung (in der Höhle: eine Kammer)
    const r = Math.max(b, t) / 2 + (hoehle ? 1.6 + rnd() * 1.6 : 2.4);   // rundum mindestens zwei freie Felder, damit man am Versteck vorbeikommt
    for (let j = Math.floor(my - r); j <= Math.ceil(my + r + 1); j++) for (let i = Math.floor(mx - r); i <= Math.ceil(mx + r); i++) {
      if (weite(i - mx, j - my - 0.5) <= r && zumRand(i, j) >= WALL) oeffne(i, j);
    }
    const platz: Punkt = mitte ? [x + Math.floor(b / 2), y + Math.floor(t / 2)] : [x + Math.floor(b / 2), y + t];
    if (!mitte) for (let j = 0; j < t; j++) for (let i = 0; i < b; i++) setze(x + i, y + j, "o");
    else for (let j = 0; j < t; j++) for (let i = 0; i < b; i++) setze(x + i, y + j, P.grund);
    for (const i of [-1, 0, 1]) setze(platz[0] + i, platz[1], P.grund);
    objekte.push({ art, x, y });
    verstecke.push({ art, p: [x, y], platz });
  }

  // Erreichbarkeit: Was vom Start aus nicht zu erreichen ist, bekommt einen Durchgang zum nächsten erreichbaren Feld
  const start: Punkt = [kern.start[0] + dx, kern.start[1] + dy];
  const fuelle = () => {
    const da = new Uint8Array(B * H);
    const q: number[] = [start[1] * B + start[0]];
    da[q[0]] = 1;
    for (let n = 0; n < q.length; n++) {
      const x = q[n] % B, y = (q[n] - x) / B;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + i, ny = y + j;
        if (frei(nx, ny) && !da[ny * B + nx]) { da[ny * B + nx] = 1; q.push(ny * B + nx); }
      }
    }
    return da;
  };
  const verbinde = (ziel: Punkt, da: Uint8Array): boolean => {
    if (da[ziel[1] * B + ziel[0]]) return false;
    // Billigster Weg durch das Umland (nicht durch den Kern) zum nächsten erreichbaren Feld. Offenes Land kostet wenig,
    // Wald, Wasser und Fels mehr und je Feld verschieden viel: So winden sich Pfade und Stollen, statt schnurgerade zu laufen.
    const vor = new Int32Array(B * H).fill(-1), kosten = new Int32Array(B * H).fill(1 << 30);
    const eimer: number[][] = [[ziel[1] * B + ziel[0]]];
    vor[eimer[0][0]] = eimer[0][0]; kosten[eimer[0][0]] = 0;
    for (let c = 0; c < eimer.length; c++) {
      for (const hier of eimer[c] ?? []) {
        if (kosten[hier] !== c) continue;
        const x = hier % B, y = (hier - x) / B;
        if (da[hier]) {
          for (let f = hier; f !== vor[f]; f = vor[f]) { const fx = f % B; oeffne(fx, (f - fx) / B); }
          return true;
        }
        for (const [i, j] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
          const nx = x + i, ny = y + j, nk = ny * B + nx;
          if (nx < WALL - 1 || ny < WALL - 1 || nx > B - WALL || ny > H - WALL) continue;
          if (imKern(nx, ny) ? !da[nk] : R[ny][nx] === "o") continue;
          const neu = c + (GEHT.has(R[ny][nx]) ? 1 : 2 + Math.floor(rausch(nx, ny, 5, S + 40) * 14));
          if (neu >= kosten[nk]) continue;
          kosten[nk] = neu; vor[nk] = hier;
          (eimer[neu] ??= []).push(nk);
        }
      }
    }
    return false;
  };
  let da = fuelle();
  for (const v of verstecke) if (verbinde(v.platz, da)) da = fuelle();
  // Inseln: Auch freie Flecken ohne Versteck (von Wald oder Wasser eingeschlossen) bekommen einen Durchgang, sonst bleiben
  // Teile des Umlands (zum Beispiel am linken Rand) unerreichbar. Fehlt der Durchgang durch dicken Wald, wird er geschlagen.
  for (let runde = 0; runde < 400; runde++) {
    let ziel: Punkt | null = null;
    for (let y = 1; y < H - 1 && !ziel; y++) for (let x = 1; x < B - 1; x++) {
      if (!da[y * B + x] && frei(x, y) && !imKern(x, y)) { ziel = [x, y]; break; }
    }
    if (!ziel) break;
    if (!verbinde(ziel, da)) { setze(ziel[0], ziel[1], "T"); }   // gar nicht zu verbinden: wieder zuwachsen lassen
    da = fuelle();
  }

  // Höhle: Seitenstollen und Nischen, damit das Umland nicht nur aus Gängen zu den Verstecken besteht
  if (hoehle) {
    for (let n = 0; n < 26; n++) {
      let x = Math.floor(rnd() * B), y = Math.floor(rnd() * H);
      if (!da[y * B + x] || imKern(x, y)) continue;
      let r = Math.floor(rnd() * 4);
      for (let i = 0, lang = 6 + Math.floor(rnd() * 12); i < lang; i++) {
        if (rnd() < 0.3) r = (r + (rnd() < 0.5 ? 1 : 3)) % 4;
        x += [1, 0, -1, 0][r]; y += [0, 1, 0, -1][r];
        if (zumRand(x, y) < WALL + 1 || imKern(x, y) || R[y][x] === "o") break;
        oeffne(x, y);
        if (rnd() < 0.25) oeffne(x + 1, y);
      }
    }
    da = fuelle();
  }

  // Truhen: an erreichbaren, abgelegenen Stellen im Umland
  const truhen: Punkt[] = [];
  for (let versuch = 0; versuch < 2000 && truhen.length < 5; versuch++) {   // enge Umländer (Unterwelt) brauchen mehr Versuche
    const x = WALL + 1 + Math.floor(rnd() * (B - 2 * WALL - 2)), y = WALL + 1 + Math.floor(rnd() * (H - 2 * WALL - 2));
    if (!da[y * B + x] || zumKern(x, y) < 5 || ",b".includes(R[y][x]) || !frei(x, y + 1)) continue;
    if (truhen.some(p => weite(p[0] - x, p[1] - y) < 14) || verstecke.some(v => weite(v.platz[0] - x, v.platz[1] - y) < 5)) continue;
    truhen.push([x, y]);
  }

  const schiebe = (p: Punkt): Punkt => [p[0] + dx, p[1] + dy];
  // Geschlossene Wege (OHNE_WEG): Hinter dem Rundweg wäre der Pfad eine Sackgasse, dieses Stück wächst zu. Erst hier am Ende,
  // damit Wege, Verstecke und Truhen oben wie zuvor gewürfelt werden; spätere Plätze würfeln auf platzRaster (welt.ts platzKarte).
  const zu = Object.keys(pfade).filter(ziel => OHNE_WEG.has(region) || OHNE_WEG.has(ziel));
  const platzRaster = zu.length ? R.map(z => z.join("")) : undefined;
  /** Wie viele Felder man vom Start aus zu Fuß erreicht */
  const zuFuss = () => erreichbar({ breite: B, hoehe: H, raster: R.map(z => z.join("")), start: schiebe(kern.start) } as RegionKarte)
    .reduce((n, da) => n + da, 0);
  for (const pfad of zu.map(ziel => pfade[ziel])) {
    const eigen = new Set(pfad.map(p => p.join()));
    let vorher = zuFuss();
    for (let i = pfad.length - 1; i >= 0; i--) {
      const [x, y] = pfad[i];
      const nebenan: Punkt[] = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
      if (nebenan.some(([a, b]) => R[b]?.[a] === "," && !eigen.has(`${a},${b}`))) break;   // hier kreuzt der Rundweg
      // quer zum Weg: steht dort beidseits Wand, wächst sie zusammen, sonst wird es offener Boden
      const [vx] = pfad[i - 1] ?? pfad[i + 1];
      const [qx, qy] = vx === x ? [1, 0] : [0, 1];
      const alt = R[y][x], wand = R[y - qy]?.[x - qx] === "T" && R[y + qy]?.[x + qx] === "T";
      setze(x, y, wand ? "T" : P.grund);
      // Hängt an diesem Stück noch etwas anderes (Lücke im Rundweg, Trampelpfad zu einem Versteck), führt der Weg dorthin: er bleibt
      const jetzt = zuFuss();
      if (jetzt < vorher - (wand ? 1 : 0)) { setze(x, y, alt); break; }
      vorher = jetzt;
    }
  }
  // Himmel: Im Osten liegt der Kern über der sternklaren Leere (karte_malen.py LEERE_AB), dort ist der Ring ums Himmelreich gepflastert
  // statt Wolke. Nur Optik: »s« ist wie ».« Stellplatz und begehbar, Wesen, Truhen und Wege bleiben, wo sie sind.
  if (region === "sky") {
    for (let y = 0; y < H; y++) {
      const ab = dx + 31 + ((y * 7) % 5) - 2;   // die Grenze springt je Zeile um bis zu zwei Felder
      for (let x = Math.max(0, ab); x < B; x++) if (R[y][x] === ".") setze(x, y, "s");
    }
  }
  const karte: RegionKarte = {
    ...kern,
    breite: B, hoehe: H,
    raster: R.map(z => z.join("")),
    gebiete: Object.fromEntries(Object.entries(kern.gebiete).map(([g, [x0, y0, x1, y1]]) => [g, [x0 + dx, y0 + dy, x1 + dx, y1 + dy] as [number, number, number, number]])),
    objekte,
    start,
    stein: kern.stein && schiebe(kern.stein),
    tueren: kern.tueren?.map(t => ({ ...t, p: schiebe(t.p) })),
    ausgaenge,
    platzRaster,
    kern: [dx, dy, kern.breite, kern.hoehe],
    // Höhenstufen: Das Umland liegt auf Stufe 0 (der Rand des Kerns auch, topografie.py)
    stufen: kern.stufen && Array.from({ length: H }, (_, y) => y >= dy && y < dy + kern.hoehe ? "0".repeat(dx) + kern.stufen![y - dy] + "0".repeat(B - dx - kern.breite) : "0".repeat(B)),
    raster_eben: undefined,
  };
  return { karte, dx, dy, verstecke, truhen, pfade };
}
