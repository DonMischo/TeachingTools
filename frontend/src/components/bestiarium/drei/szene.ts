/**
 * 3D-Ansicht einer Karte des Bestiariums im Bilderbuch-Stil (ohne React).
 *
 * Dieselben Daten wie das Kachelbild: Das Raster sagt, was wo steht, die Objektliste nennt Gebäude. Der Boden ist ein
 * gemaltes Bild (scripts/bestiarium/karte_malen.py → <ort>_boden.jpg), alles Hohe kommt aus dem Bausatz
 * scripts/bestiarium/modelle/baue.py (bestiarium.glb) und wird als Instanzen gesetzt: ein Zeichenaufruf je Bauteil-Art.
 *
 * Gegen die Fehler der alten 3D-Welten:
 *  - Die Kamera steht fest schräg über der Figur und außerhalb aller Körper: Sie kann nie durch eine Wand sehen.
 *  - Keine zwei Flächen liegen in derselben Ebene (Wasser, Wege und Schatten haben eigene Höhen), dazu ein enger
 *    Tiefenbereich: nichts flimmert.
 *  - Die Figur steht logisch immer auf einem Feld (lauf.ts) und gleitet nur in der Darstellung: Sie bleibt nirgends hängen.
 */
import * as THREE from "three";
import { KULTURDOERFER } from "@/lib/bestiarium/kulturdaten";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { baueAvatar, ladeAvatar, type Avatar } from "@/components/gebaeude/avatar";
import { beendeAvatar, bewegeAvatar, tickAvatare } from "@/components/gebaeude/avatarModell";
import { STREIF_MS } from "@/lib/bestiarium/weltbau";
import { entsorge } from "@/components/gebaeude/szene";
import { begehbar, zufallAus, type Punkt, type RegionKarte } from "@/lib/bestiarium/welt";
import { BIOTOP, rausch, type BiotopArt } from "@/lib/bestiarium/umland";
import { maleBoden3D } from "../umlandBild";

export const MODELL_URL = "/modelle/bestiarium/bestiarium.glb";
import type { Lage } from "../lauf";
import { webglDa, type Detail } from "./leicht";
import { handwerkTeile } from "./handwerk3d";
import { japanTeile } from "./japan3d";
import { kulturDach, kulturHaus, kulturName, kulturTeile, type KulturBau } from "./kultur3d";

export { webglDa };
export type { Detail, Lage };

type Teile = Map<string, THREE.BufferGeometry>;
let teile: Promise<Teile> | null = null;

export function ladeTeile(): Promise<Teile> {
  if (teile) return teile;
  const draco = new DRACOLoader();
  draco.setDecoderPath("/draco/");
  const lader = new GLTFLoader();
  lader.setDRACOLoader(draco);
  teile = lader.loadAsync(MODELL_URL).then(gltf => {
    const m: Teile = new Map();
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const g = mesh.geometry.clone();
      g.applyMatrix4(mesh.matrixWorld);
      m.set(o.name, g);
    });
    return m;
  });
  teile.catch(() => { teile = null; });
  return teile;
}


// Farben, die das Spiel den hellen Teilen gibt
const DACH: Record<string, number> = { rot: 0xc9523c, orange: 0xe58f3e, blau: 0x4d77bd, gruen: 0x41936c, schiefer: 0x5d6480, violett: 0x8d5aa9, kupfer: 0x4daa92, braun: 0x9c6b45, stroh: 0xd9b45a };
const KRONE: Record<string, number> = { eiche: 0x4fae4a, linde: 0x72c452, birke: 0xb9dc52, tanne: 0x2f8d5c, dunkeltanne: 0x1f6450, dunkel: 0x2c7453, kirsche: 0xf5a0c8, herbst: 0xf2a434, weide: 0xa2d05c, silber: 0xaee4d4, busch: 0x5ab44a, buschdunkel: 0x2a6a4c };
/** Baumarten je Region (hell, dunkel) wie in karte_malen.py */
const ARTEN: Record<string, [Record<string, number>, Record<string, number>]> = {
  village: [{ eiche: 4, linde: 4, birke: 2, tanne: 1, herbst: 0.4 }, {}],
  village_japan: [{ kirsche: 4, tanne: 4, herbst: 2, birke: 1, linde: 1 }, {}],
  ...Object.fromEntries(KULTURDOERFER.map(d => [d.region, [d.baeume, {}] as [Record<string, number>, Record<string, number>]])),
  city: [{ linde: 5, eiche: 3, birke: 2, kirsche: 1 }, {}],
  waters: [{ weide: 3, birke: 3, linde: 3, eiche: 2, tanne: 1 }, {}],
  castle: [{ eiche: 4, tanne: 3, linde: 2, birke: 1, tot: 0.5 }, {}],
  forest: [{ eiche: 4, linde: 3, birke: 2, tanne: 3, herbst: 0.6 }, { dunkeltanne: 5, eiche: 3, dunkel: 3, tot: 0.6 }],
  mythic_forest: [{ silber: 3, kirsche: 3, linde: 3, birke: 2, eiche: 2 }, {}],
  dark_forest: [{}, { dunkeltanne: 6, dunkel: 4, tot: 2 }],
  graveyard: [{}, { dunkeltanne: 4, dunkel: 3, tot: 3 }],
  moor: [{ birke: 4, eiche: 1, herbst: 1, tanne: 1 }, { tot: 4, weide: 3, birke: 2, dunkel: 2 }],
  caves: [{ tanne: 3, birke: 1 }, {}],
  mountains: [{ tanne: 5, dunkeltanne: 2, birke: 1 }, {}],
};
const DUNKEL_AB: Record<string, number> = { forest: 30, dark_forest: 0, graveyard: 0, moor: 26 };

interface Stimmung { himmel: number; boden: number; hemi: number; sonne: number; staerke: number; nebel?: [number, number, number]; grund: number }
const STIMMUNG: Record<string, Stimmung> = {
  tag: { himmel: 0xd6e9ff, boden: 0xcfae7c, hemi: 1.2, sonne: 0xffe6b8, staerke: 2.9, grund: 0x4f8f45 },
  // Mythischer Wald: blaue Dämmerung wie ein Nachtelfenwald: kühles Mondlicht, violetter Dunst, kein Sonnenschein
  mythic_forest: { himmel: 0x4a4fb0, boden: 0x182238, hemi: 0.85, sonne: 0xa8bcff, staerke: 1.15, nebel: [0x20266a, 7, 28], grund: 0x0c1130 },
  moor: { himmel: 0xc4d4c8, boden: 0x5a6a48, hemi: 1.0, sonne: 0xe8e4c0, staerke: 1.6, nebel: [0x7c9080, 16, 40], grund: 0x35483a },
  mountains: { himmel: 0xdcecff, boden: 0xb4aca4, hemi: 1.3, sonne: 0xfff2dc, staerke: 2.8, grund: 0x6c8c60 },
  caves: { himmel: 0x8a7a9a, boden: 0x3a2c30, hemi: 0.85, sonne: 0xffc890, staerke: 1.3, nebel: [0x1a1420, 14, 38], grund: 0x120e16 },
  dark_forest: { himmel: 0xa8c0b0, boden: 0x34503c, hemi: 0.85, sonne: 0xd4e4cc, staerke: 1.2, nebel: [0x55756a, 13, 36], grund: 0x21382c },
  graveyard: { himmel: 0x8298dc, boden: 0x2a3050, hemi: 0.9, sonne: 0xbccaff, staerke: 1.3, nebel: [0x242c4c, 15, 40], grund: 0x171c30 },
  innen: { himmel: 0xffe9cc, boden: 0x8a6a50, hemi: 1.05, sonne: 0xffe0b0, staerke: 1.3, grund: 0x120e16 },
};

/** Grundriss der Möbel (Breite, Tiefe) wie in welt_verbinden.py, und ihr Modell */
const MOEBEL: Record<string, [number, number, string]> = {
  kamin: [2, 1, "m_kamin"], schrank: [3, 1, "m_schrank"], bett: [1, 2, "m_bett"], tisch: [2, 2, "m_tisch"], stuhl: [1, 1, "m_stuhl"],
  pflanze: [1, 1, "m_pflanze"], kommode: [3, 1, "m_kommode"], regal: [3, 1, "m_regal"], theke: [3, 2, "m_theke"], ofen: [2, 1, "m_ofen"],
  fass: [1, 1, "fass"], kiste: [1, 1, "kiste"], sack: [1, 1, "sack"], muehlstein: [2, 2, "m_muehlstein"], saeule: [1, 1, "m_saeule"],
  pult: [1, 1, "m_pult"], tafel: [3, 1, "m_tafel"], thron: [1, 1, "m_thron"], altar: [3, 2, "m_altar"], kirchenbank: [3, 1, "m_kirchenbank"],
  sarkophag: [2, 2, "m_sarkophag"],
};
const RAUMHOEHE: Record<string, number> = { kathedrale: 7, bibliothek: 4.4, rittersaal: 4.4, rathaus: 3.4, kapelle: 3.8, gruft: 3, gildenhaus: 3.2, ratssaal: 3.2, lesesaal: 3.4, dachboden: 2.1, turm: 3, wachstube: 3, turmkammer: 3 };
/** Modelle der Region Gebirge (baue.py, gebirge()): Grundriss (Breite, Tiefe) wie in gebirge_hoehlen_raster.py */
const GEBIRGSDING: Record<string, [number, number]> = {
  gipfel1: [4, 4], gipfel2: [3, 3], findling: [2, 2], berghoehle: [3, 2], stollen: [3, 2], berghuette: [3, 2], steinmann: [1, 1], wegweiser: [1, 1],
  bergkiefer: [2, 2], schneetanne: [2, 2], gipfelkreuz: [1, 1], lagerfeuer: [1, 1],
};
const WANDFARBE: Record<string, number> = { putz: 0xf1e5c9, holz: 0x9c6c46, stein: 0xbab5a9 };

interface Platz { modell: string; x: number; z: number; y?: number; s?: number; sy?: number; r?: number; farbe?: number; /** eigene Farbe für Fahnen und Tücher */ tuch?: number }
interface Innen { vorlage: string; boden: string; wand: string; raum: [number, number, number, number]; wand_deko: [string, number][]; boden_deko: [string, number, number][] }
type Bau = { art: string; x: number; y: number; typ?: string; b?: number; t?: number; stock?: number; dach?: string; giebel?: boolean; laden?: string[] };

/** Wo steht welches Modell? Rein aus Raster und Objektliste, fest je Ort. */
export function plaetze(ort: string, k: RegionKarte, detail: Detail): Platz[] {
  const out: Platz[] = [];
  const rnd = zufallAus(ort + ":3d");
  const R = k.raster;
  const z = (x: number, y: number, aussen = "T") => R[y]?.[x] ?? aussen;
  const region = k.region ?? ort;
  const [hell, dkl] = ARTEN[region] ?? ARTEN.village;
  const kernX = k.kern?.[0] ?? 0;
  const ab = DUNKEL_AB[region] === undefined ? undefined : DUNKEL_AB[region] + kernX;
  const feld = (x: number, y: number) => (Math.sin(x * 0.21 + 1.3) * Math.cos(y * 0.17 + 0.7) + Math.sin((x + y) * 0.11) + 2) / 4;
  const baumart = (x: number, y: number) => {
    const dunkel = ab !== undefined && x >= ab;
    const wahl = dunkel ? (Object.keys(dkl).length ? dkl : hell) : Object.keys(hell).length ? hell : dkl;
    const namen = Object.keys(wahl);
    let u = Math.min(0.999, feld(x, y) * 0.75 + rnd() * 0.25) * namen.reduce((s, n) => s + wahl[n], 0);
    for (const n of namen) { u -= wahl[n]; if (u <= 0) return n; }
    return namen[namen.length - 1];
  };
  const nahWasser = (x: number, y: number) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if ("~l".includes(z(x + dx, y + dy, "."))) return true; return false; };
  const baum = (art: string, x: number, zz: number, gross: number) => {
    const s = 0.9 + rnd() * 0.3, r = rnd() * 6.28;
    if (art === "tot") { out.push({ modell: gross > 1 ? "tot2" : "tot1", x, z: zz, s, r }); return; }
    if (art === "tanne" || art === "dunkeltanne") { out.push({ modell: `tanne${Math.min(3, gross + 1)}`, x, z: zz, s, r, farbe: KRONE[art] }); return; }
    if (art === "weide") { out.push({ modell: "weide1", x, z: zz, s: s * (0.8 + gross * 0.15), r, farbe: KRONE.weide }); return; }
    if (art === "birke") { out.push({ modell: `schlank${Math.min(2, gross + 1)}`, x, z: zz, s, r, farbe: KRONE.birke }); return; }
    out.push({ modell: `rund${Math.min(3, gross + 1)}`, x, z: zz, s, r, farbe: KRONE[art] ?? KRONE.eiche });
  };
  const istWand = (x: number, y: number) => z(x, y, ".") === "#";
  for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) {
    const c = R[y][x];
    const cx = x + 0.5, cz = y + 0.5;
    if (c === "T") {
      let rundum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ("TD".includes(z(x + dx, y + dy))) rundum++;
      if (detail === 0 && rundum >= 9 && (x + y) % 2) continue;   // sparsam: im dichten Wald jeden zweiten Baum weglassen
      let art = baumart(x, y);
      if (art === "weide" && !nahWasser(x, y)) art = "linde";
      const jx = (rnd() - 0.5) * 0.45, jz = (rnd() - 0.5) * 0.35;
      const gross = rundum >= 8 ? (rnd() < 0.5 ? 2 : 1) : rundum >= 5 ? (rnd() < 0.4 ? 1 : 0) : 0;
      if (rundum < 5 && rnd() < 0.4) out.push({ modell: rnd() < 0.5 ? "busch1" : "busch2", x: cx + jx, z: cz + jz, s: 1 + rnd() * 0.5, r: rnd() * 6.28, farbe: ab !== undefined && x >= ab ? KRONE.buschdunkel : KRONE.busch });
      else baum(art, cx + jx, cz + jz, gross);
    } else if (c === "D") {
      out.push({ modell: "busch1", x: cx, z: cz + 0.2, s: 1.3, r: rnd() * 6.28, farbe: KRONE.buschdunkel });
      baum(rnd() < 0.7 ? "dunkeltanne" : "dunkel", cx + (rnd() - 0.5) * 0.4, cz - 0.1, rnd() < 0.5 ? 1 : 0);
    } else if (c === "g") {
      const w = rnd();
      if (w < 0.09) out.push({ modell: rnd() < 0.5 ? "busch1" : "busch2", x: cx, z: cz, s: 0.9 + rnd() * 0.5, r: rnd() * 6.28, farbe: KRONE.busch });
      else if (w < 0.13 && detail === 1) baum(baumart(x, y), cx, cz, 0);
    } else if (c === "#" && !k.innen) {
      const l = istWand(x - 1, y), r = istWand(x + 1, y), o = istWand(x, y - 1), u = istWand(x, y + 1);
      const quer = l || r, laengs = o || u, ecke = quer && laengs;
      // In Ecken und Abzweigen rücken die Stücke zu ihrem Nachbarn und ein Eckpfeiler schließt die Lücke (statt eines Kreuzes)
      const zu = (a: boolean, b: boolean) => (a && !b ? -0.2 : b && !a ? 0.2 : 0);
      if (quer || !laengs) out.push({ modell: "mauer", x: cx + (ecke ? zu(l, r) : 0), z: cz });
      if (laengs) out.push({ modell: "mauer", x: cx, z: cz + (ecke ? zu(o, u) : 0), r: Math.PI / 2 });
      if (ecke) out.push({ modell: "mauerecke", x: cx, z: cz });
      // Anschluss an einen Turm (»Y«): ein Mauerstück reicht ins Turmfeld hinein, sonst bleibt zwischen Rundung und Mauer ein Spalt
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (z(x + dx, y + dy, ".") === "Y") out.push({ modell: "mauer", x: cx + dx, z: cz + dy, r: dx ? 0 : Math.PI / 2 });
    } else if (c === "%") out.push({ modell: "ruine", x: cx, z: cz, r: Math.floor(rnd() * 4) * Math.PI / 2 });
    else if (c === "|") {
      const quer = z(x - 1, y, ".") === "|" || z(x + 1, y, ".") === "|";
      out.push({ modell: "zaun", x: cx, z: cz, r: quer ? 0 : Math.PI / 2 });
    } else if (c === "f" && !k.innen) {
      // Kornfeld: Halme, durch die man läuft (sparsam: jedes zweite Feld)
      if (detail === 1 || (x + y) % 2 === 0) out.push({ modell: "kornfeld", x: cx + (rnd() - 0.5) * 0.3, z: cz + (rnd() - 0.5) * 0.3, s: 0.95 + rnd() * 0.25, r: rnd() * 6.28, farbe: rnd() < 0.5 ? 0xe9b949 : 0xdca63a });
    } else if (c === "s" && !k.innen) {
      // Kaimauer, wo Pflaster ans Wasser grenzt
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if ("~l".includes(z(x + dx, y + dy, "."))) out.push({ modell: "kai", x: cx + dx * 0.45, z: cz + dy * 0.45, r: dx ? Math.PI / 2 : 0 });
    } else if (c === "O") out.push({ modell: rnd() < 0.5 ? "fels1" : "fels2", x: cx, z: cz, s: 1.1 + rnd() * 0.4, r: rnd() * 6.28 });
    else if (c === "b") {
      const quer = ",bs.:".includes(z(x - 1, y, "~")) || ",bs.:".includes(z(x + 1, y, "~"));
      const ueberWasser = "~l".includes(z(x, y - 1, ".")) || "~l".includes(z(x, y + 1, "."));
      const laengs = !(quer && ueberWasser);
      out.push({ modell: "bruecke", x: cx, z: cz, r: laengs ? Math.PI / 2 : 0 });
      // Brückenköpfe: wo die Brücke aufs Land trifft, liegt sie auf einem steinernen Widerlager
      const [dx, dy] = laengs ? [0, 1] : [1, 0];
      if (z(x + dx, y + dy, ".") !== "b") out.push({ modell: "brueckenkopf", x: cx + dx * 0.5, z: cz + dy * 0.5, r: laengs ? -Math.PI / 2 : 0 });
      if (z(x - dx, y - dy, ".") !== "b") out.push({ modell: "brueckenkopf", x: cx - dx * 0.5, z: cz - dy * 0.5, r: laengs ? Math.PI / 2 : Math.PI });
    }
  }
  if (k.stein) out.push({ modell: "stein", x: k.stein[0] + 0.5, z: k.stein[1] + 0.5, s: 0.86 });

  if (k.innen) {
    const I = k.innen as Innen;
    const h = RAUMHOEHE[I.vorlage] ?? 2.6;
    const saeulen = k.objekte.filter(o => o.art === "saeule");
    const mitBogen = (o: { x: number; y: number }) => saeulen.some(s => s.x === o.x && Math.abs(s.y - o.y) === 3);
    for (const o of k.objekte) {
      const m = MOEBEL[o.art];
      if (!m) continue;
      const cx = o.x + m[0] / 2, cz = o.y + m[1] / 2;
      if (o.art === "saeule") {
        // Pfeiler in einer Reihe tragen Spitzbögen (Arkade zwischen Mittel- und Seitenschiff), freie Pfeiler reichen bis zur Decke
        const kaempfer = mitBogen(o) ? h - 1.5 : h;
        out.push({ modell: m[2], x: cx, z: cz, sy: kaempfer / 1.14 });
        if (saeulen.some(s => s.x === o.x && s.y === o.y + 3)) out.push({ modell: "m_bogen", x: cx, z: cz + 1.5, y: h - 1.5 });
        continue;
      }
      // Tische sind kleiner als ihr Modell: in der Breite zwei Drittel, die Höhe bleibt
      out.push({ modell: m[2], x: cx, z: cz, ...(o.art === "tisch" ? { s: 0.67, sy: 1 / 0.67 } : {}) });
      const hoehe = ({ tisch: 0.72, tafel: 0.7, theke: 1.03, kommode: 1.02 } as Record<string, number>)[o.art];
      if (hoehe) {
        const vorn = o.art === "theke" ? 0.5 : 0;   // die Theke steht in der vorderen Hälfte ihres Grundrisses
        out.push({ modell: rnd() < 0.5 ? "m_buecher" : "m_geschirr", x: cx - 0.6 + rnd() * 0.3, z: cz + vorn + (rnd() - 0.5) * 0.3, y: hoehe, r: rnd() * 6.28 });
        if (rnd() < 0.7) out.push({ modell: "m_kerze", x: cx + 0.5 + rnd() * 0.3, z: cz + vorn + (rnd() - 0.5) * 0.2, y: hoehe });
      }
    }
    for (const [art, x, y] of I.boden_deko ?? []) {
      if (art === "treppe_auf") out.push({ modell: "m_treppe", x: x + 0.5, z: y + 0.5 });
      else if (art === "treppe_ab") out.push({ modell: "m_treppe_ab", x: x + 0.5, z: y + 0.5 });
    }
    const [ox, oy, rb, rh] = I.raum;
    if (rb >= 11) {   // große Räume: Kronleuchter
      const n = rh >= 10 ? 2 : 1;
      for (let i = 0; i < n; i++) out.push({ modell: "m_leuchter", x: ox + rb / 2, z: oy + (rh * (i + 1)) / (n + 1), y: Math.min(h - 1.7, 3.4) });
    }
    return out;
  }
  let haus = 0;
  for (const o of k.objekte as Bau[]) {
    const { x, y } = o;
    switch (o.art) {
      case "bau": {
        const b = o.b ?? 4, mx = x + b / 2, vorn = y + 2;
        if (o.typ === "burg" || o.typ === "wehrturm") out.push({ modell: o.typ, x: mx, z: y + (o.t ?? 2) / 2, farbe: o.typ === "burg" ? DACH.schiefer : DACH.blau, tuch: 0xc0392b });
        else if (o.typ === "fachwerk") {
          const name = `fw${Math.max(3, Math.min(5, b))}${Math.max(2, Math.min(4, o.stock ?? 3))}${o.giebel ? 1 : 0}`;
          out.push({ modell: name, x: mx, z: vorn - 1.0, farbe: DACH[o.dach ?? "rot"] });
          if (o.laden) out.push({ modell: `markise${Math.max(3, Math.min(5, b))}`, x: mx, z: vorn - 1.0, farbe: new THREE.Color(o.laden[0]).getHex() });
        } else if (o.typ && ["schmiede", "handwerker", "gerberei", "muehle", "baeckerei"].includes(o.typ)) {
          // Mitte des Grundrisses; Mühle und Bäckerei haben ihr Dach in der Farbe aus der Karte
          const farbe = o.typ === "muehle" ? DACH.rot : o.typ === "schmiede" ? DACH.schiefer : o.typ === "handwerker" ? DACH.gruen : o.typ === "gerberei" ? DACH.orange : DACH.orange;
          out.push({ modell: `hw_${o.typ}`, x: mx, z: vorn - 1.0, farbe });
        } else if (o.typ === "minka") out.push({ modell: b <= 4 ? "jp_minka4" : "jp_minka", x: mx, z: y + (b <= 4 ? 1.4 : 1.65), farbe: DACH[o.dach ?? "schiefer"] });
        else if (o.typ === "schrein") out.push({ modell: b <= 4 ? "jp_schrein4" : "jp_schrein", x: mx, z: y + (b <= 4 ? 1.3 : 1.7), farbe: DACH.schiefer });
        else if (o.typ === "teehaus") out.push({ modell: "jp_teehaus", x: mx, z: y + 1.5, farbe: DACH.stroh });
        else if (o.typ === "pagode") out.push({ modell: "jp_pagode", x: mx, z: y + 1.5, farbe: o.dach ? kulturDach(o as KulturBau) : DACH.schiefer });
        else if (kulturHaus(o.typ)) out.push({ modell: kulturName(o as KulturBau), x: mx, z: y + (o.t ?? 3) / 2 - 0.2, farbe: kulturDach(o as KulturBau) });
        else if (o.typ === "stadttor") out.push({ modell: "stadttor", x: mx, z: y + 1.5, farbe: DACH.rot });
        else if (o.typ === "kathedrale") out.push({ modell: "kathedrale", x: mx, z: vorn - 1.0, farbe: DACH.schiefer });
        else if (o.typ === "bibliothek") out.push({ modell: "bibliothek", x: mx, z: vorn - 1.5, farbe: DACH.kupfer });
        else out.push({ modell: o.typ === "rathaus" ? "rathaus" : "gildenhaus", x: mx, z: vorn - 1.0, farbe: DACH[o.dach ?? "blau"] });
        break;
      }
      case "haus": out.push({ modell: `fw5${haus % 3 === 2 ? 3 : 2}${haus % 2}`, x: x + 2.5, z: y + 2.9, farbe: [DACH.braun, DACH.rot, DACH.stroh, DACH.orange][haus % 4] }); haus++; break;
      case "hof": out.push({ modell: "scheune", x: x + 2.5, z: y + 2.2, farbe: DACH.braun }); break;
      case "bibliothek": out.push({ modell: "steinhaus", x: x + 2, z: y + 1.4, farbe: DACH.blau }); break;
      case "muehle": out.push({ modell: "muehle", x: x + 1.5, z: y + 2.5, farbe: DACH.orange }); break;
      case "brunnen": out.push({ modell: "brunnen", x: x + 1.5, z: y + 1 }); break;
      case "stand": out.push({ modell: "stand", x: x + 2.5, z: y + 2.6, farbe: 0x3f86da }); break;
      case "turm": out.push({ modell: "turm", x: x + 1.5, z: y + 2.5 }); break;
      case "baum": {
        let art = baumart(x, y);
        if (art === "weide" && !nahWasser(x, y)) art = "eiche";
        baum(art, x + 1, y + 1.4, 2);
        break;
      }
      case "stumpf": out.push({ modell: "stumpf", x: x + 1, z: y + 1, s: 1.6, r: rnd() * 6.28 }); break;
      case "fels": out.push({ modell: "fels1", x: x + 1, z: y + 1, s: 2.4, r: rnd() * 6.28 }); break;
      case "stamm": out.push({ modell: "stamm", x: x + 1.5, z: y + 0.5, s: 1.6 }); break;
      case "fass": case "kiste": out.push({ modell: o.art, x: x + 0.5, z: y + 0.5, s: 1.3 }); break;
      case "grab": case "grab2": out.push({ modell: o.art === "grab" ? "grab1" : "grab2", x: x + 1, z: y + 1.2, s: 1.7 }); break;
      case "gruft": out.push({ modell: "gruft", x: x + 1, z: y + 1.1, farbe: DACH.schiefer }); break;
      case "falltuer": out.push({ modell: "falltuer", x: x + 1, z: y + 1 }); break;
      case "statue": case "statue2": out.push({ modell: "statue", x: x + 0.5, z: y + 0.5, s: 1.3 }); break;
      case "laterne": case "heu":
        out.push({ modell: o.art, x: x + 0.5, z: y + 0.5 });
        // Eine Laterne am Wasser steht auf einem Feld ohne Kaimauer: Die Mauer kommt dazu, damit sie nicht am blanken Rand steht
        if (o.art === "laterne" && z(x, y) !== "s") for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if ("~l".includes(z(x + dx, y + dy, "."))) out.push({ modell: "kai", x: x + 0.5 + dx * 0.45, z: y + 0.5 + dy * 0.45, r: dx ? Math.PI / 2 : 0 });
        break;
      case "fahne": out.push({ modell: "fahne", x: x + 0.5, z: y + 0.5, tuch: [0xc0392b, 0x2f6fb5, 0xe0a82e][(x + y) % 3] }); break;
      case "karren": out.push({ modell: "karren", x: x + 1, z: y + 0.5 }); break;
      case "torii": out.push({ modell: "jp_torii", x: x + 1.5, z: y + 0.5 }); break;
      case "totem": out.push({ modell: kulturName({ typ: "totem" }), x: x + 0.5, z: y + 0.5 }); break;
      case "pailou": out.push({ modell: kulturName({ typ: "pailou" }), x: x + 2, z: y + 0.5, farbe: 0x2f7a5a }); break;
      case "baobab": out.push({ modell: kulturName({ typ: "baobab" }), x: x + 2, z: y + 2.6 }); break;
      case "stufenbrunnen": out.push({ modell: kulturName({ typ: "stufenbrunnen" }), x: x + 1.5, z: y + 1 }); break;
      case "steinlaterne": out.push({ modell: "jp_laterne", x: x + 0.5, z: y + 0.5 }); break;
      default: {
        // Verstecke im Umland: uralter Baum, Wurzelhöhle, Quelle …
        const berg = GEBIRGSDING[o.art];
        if (berg) {
          out.push({ modell: o.art, x: x + berg[0] / 2, z: y + berg[1] / 2, farbe: o.art === "berghuette" ? DACH.braun : o.art === "schneetanne" ? KRONE.dunkeltanne : KRONE.tanne });
          break;
        }
        const bio = BIOTOP[o.art as BiotopArt];
        if (bio) out.push({ modell: o.art, x: x + bio.b / 2, z: y + bio.t / 2, farbe: o.art === "dickicht" ? KRONE.buschdunkel : ab !== undefined && x >= ab ? KRONE.dunkel : KRONE.eiche });
      }
    }
  }
  // Jenseits des Kartenrands geht der Wald weiter: Kommt der Rand doch einmal ins Bild, ist dort nichts leer
  if ((k.stimmung ?? region) !== "caves") {
    const aussen = zufallAus(ort + ":aussen");
    for (let y = -8; y < k.hoehe + 8; y++) for (let x = -9; x < k.breite + 9; x++) {
      if (x >= 0 && y >= 0 && x < k.breite && y < k.hoehe) continue;
      const w = aussen();
      if (w < (detail ? 0.46 : 0.22)) baum(baumart(x, y), x + 0.5 + (aussen() - 0.5) * 0.5, y + 0.5, w < 0.18 ? 2 : 1);
    }
  }
  return out;
}

/** Eine Person als 3D-Figur: Lexi (eigenes Modell) oder eine der animierten Figuren aus dem TaskCrawler */
/** Kamera: fest schräg von oben (Bilderbuch) oder hinter der Figur (Dritte Person; drinnen bleibt es schräg, damit die Kamera nie in Wänden steht) */
export type KameraArt = "schraeg" | "hinter";
export interface Person3D { id: string; p: Punkt; figur: "lexi" | "truhe" | "mimik" | Avatar }

export interface Welt3DSzene {
  /** Bildschirmort eines Punktes der Karte und Größe eines Feldes in Pixeln */
  aufSchirm(x: number, y: number, hoehe?: number): { x: number; y: number; feld: number; sichtbar: boolean };
  /** Punkt der Karte unter dem Mauszeiger (Kommazahlen), null außerhalb */
  punktBei(clientX: number, clientY: number): [number, number] | null;
  /** Steht zwischen Kamera und diesem Punkt etwas Hohes? */
  verdeckt(x: number, y: number): boolean;
  /** Radius der Durchsicht um die Figur in Pixeln */
  durchsicht(): number;
  /** je Bild aufgerufen, nachdem Kamera und Figur stehen */
  beiBild(cb: (() => void) | null): void;
  /** Woher die Szene den Ort der Spielfigur liest (bei jedem Wiederaufnehmen neu: Lauflogik und Szene leben verschieden lang) */
  bindeLage(lage: () => Lage): void;
  /** Spielfigur tauschen, ohne die Welt neu zu bauen */
  setzeFigur(avatar: Avatar | undefined): void;
  /** Wohin die Leute gehen sollen: Sie schreiten dorthin, die Welt wird dafür nicht neu gebaut */
  setzeLeute(personen: { id: string; p: Punkt }[]): void;
  /** Nacht: kein Sonnenlicht, kalte dunkle Farben, schwacher Mondschatten, Laternen leuchten (nur draußen) */
  setzeNacht(grad: number): void;
  /** Lager in der Wildnis aufstellen (Feld) oder abbauen (null): Bettrolle, Steinkranz, Feuer mit Licht */
  setzeLager(p: Punkt | null): void;
  /** Fackel der Spielfigur: warmes, flackerndes Licht rund um sie (nachts) */
  setzeFackel(an: boolean): void;
  setzeKamera(art: KameraArt): void;
  /** Kamera um die Figur drehen: -1 links, 0 still, 1 rechts (Hinter-Kamera) */
  dreheKamera(richtung: number): void;
  /** Winkel der Kamera um die Figur (0: Kamera im Süden); Lauflogik dreht die Tasten damit */
  kameraWinkel(): number;
  /** Zeichnen anhalten; die Szene bleibt im Speicher und kann mit weiter() sofort wieder laufen */
  pause(): void;
  weiter(): void;
  /** Alles freigeben (Texturen, Geometrien, Figuren); der gemeinsame Renderer bleibt */
  verwerfen(): void;
}

/** Ein WebGL-Kontext für alle Szenen: Shader und hochgeladene Daten bleiben beim Ortswechsel erhalten */
export interface Buehne { canvas: HTMLCanvasElement; renderer: THREE.WebGLRenderer; detail: Detail }

const GLSL_MUSTER = /* glsl */ `
uniform vec3 uSicht; uniform float uSichtR; uniform float uArt; uniform float uStoff;
varying vec3 vWelt; varying vec3 vWeltN;
float bHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bRausch(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bHash(i), bHash(i + vec2(1.0, 0.0)), f.x), mix(bHash(i + vec2(0.0, 1.0)), bHash(i + vec2(1.0, 1.0)), f.x), f.y); }
// Oberfläche je Stoff: Dachziegel in Reihen, Laubbüschel, Quadermauerwerk, Holzmaserung, fleckiger Putz, Glasglanz
float bMuster(vec3 w, vec3 n, float stoff){
  float h = abs(n.x) > abs(n.z) ? w.z : w.x;
  vec2 q = abs(n.y) > 0.85 ? w.xz : vec2(h, w.y);
  if (uArt > 0.5 && uArt < 1.5) {
    float reihe = floor(w.y * 5.5);
    vec2 z = vec2(h * 4.2 + mod(reihe, 2.0) * 0.5, w.y * 5.5);
    vec2 c = fract(z) - vec2(0.5, 0.0);
    float fuge = smoothstep(0.0, 0.22, c.y + 0.16 * (1.0 - 4.0 * c.x * c.x));
    return (0.82 + 0.26 * c.y) * (0.88 + 0.22 * bHash(floor(z))) * mix(0.6, 1.0, fuge);
  }
  if (uArt > 1.5 && uArt < 2.5) {
    float m = bRausch(w.xz * 4.6 + w.y * 1.3) * 0.6 + bRausch(w.xy * 9.0 + w.z * 2.0) * 0.4;
    return 0.80 + 0.40 * smoothstep(0.25, 0.75, m);
  }
  if (uArt > 2.5) return 0.95 + 0.10 * bRausch(w.xz * 7.0) + 0.06 * bRausch(w.xz * 31.0);
  if (stoff < 0.3) return 0.92 + 0.3 * smoothstep(0.35, 0.65, fract(q.x * 2.6 + q.y * 2.6));
  if (stoff < 0.5) return 0.93 + 0.11 * bRausch(q * 4.0) + 0.05 * bRausch(q * 21.0);
  if (stoff < 0.7) return 0.86 + 0.16 * bRausch(q * vec2(5.0, 9.0)) + 0.10 * bRausch(q * vec2(34.0, 6.0));
  if (stoff < 0.9) {
    float r = floor(q.y * 3.8);
    vec2 z = vec2(q.x * 2.1 + mod(r, 2.0) * 0.5, q.y * 3.8);
    vec2 c = fract(z);
    float fuge = smoothstep(0.0, 0.05, c.x) * smoothstep(1.0, 0.95, c.x) * smoothstep(0.0, 0.09, c.y) * smoothstep(1.0, 0.91, c.y);
    return (0.86 + 0.24 * bHash(floor(z))) * mix(0.64, 1.0, fuge) * (0.95 + 0.1 * bRausch(q * 13.0));
  }
  return 1.0;
}`;

type Sicht = { ort: { value: THREE.Vector3 }; r: { value: number } };

/** Wasser in Becken und Schalen: wandernde Lichtflecken und ein heller Rand, damit es nicht wie blaue Farbe aussieht */
function wasserStoff(zeit: { value: number }) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const hell = { value: 1 };   // Glanzlichter: nachts gedämpft (setzeNachtIntern über userData.hell)
  m.userData.hell = hell;
  m.onBeforeCompile = sh => {
    sh.uniforms.uZeit = zeit;
    sh.uniforms.uHell = hell;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWelt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n{ vec4 wp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp;\n#endif\n vWelt = (modelMatrix * wp).xyz; }");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uZeit; uniform float uHell; varying vec3 vWelt;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 p = vWelt.xz * 7.0;
          float w = sin(p.x + uZeit * 1.7 + sin(p.y * 1.3 + uZeit) * 1.6) * sin(p.y - uZeit * 1.3 + sin(p.x * 1.1) * 1.4);
          float ring = sin(length(fract(vWelt.xz * 0.5) - 0.5) * 40.0 - uZeit * 3.0);
          diffuseColor.rgb *= 0.86 + 0.16 * w + 0.05 * ring;
          diffuseColor.rgb += vec3(0.5) * smoothstep(0.78, 1.0, w) * uHell; }`);
  };
  m.customProgramCacheKey = () => "bestiarium-wasser";
  return m;
}

/** Stoff mit gemalter Oberflächenstruktur und Durchsicht um die Spielfigur. art: 0 Bauteil, 1 Dach, 2 Laub, 3 Boden */
function stoff(art: number, sicht: Sicht | null, opt: THREE.MeshLambertMaterialParameters & { stoff?: number } = {}) {
  const { stoff: fest = 1, ...rest } = opt;
  const m = new THREE.MeshLambertMaterial(rest);
  m.onBeforeCompile = sh => {
    sh.uniforms.uArt = { value: art };
    sh.uniforms.uStoff = { value: fest };
    sh.uniforms.uSicht = sicht ? sicht.ort : { value: new THREE.Vector3() };
    sh.uniforms.uSichtR = sicht ? sicht.r : { value: 0 };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWelt; varying vec3 vWeltN;")
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n{ vec3 wn = objectNormal;\n#ifdef USE_INSTANCING\n wn = mat3(instanceMatrix) * wn;\n#endif\n vWeltN = normalize(mat3(modelMatrix) * wn); }")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n{ vec4 wp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp;\n#endif\n vWelt = (modelMatrix * wp).xyz; }");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\n" + GLSL_MUSTER)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { float st = uStoff;
        #ifdef USE_COLOR_ALPHA
          st = vColor.a;
        #endif
          diffuseColor.a = 1.0;
          diffuseColor.rgb *= bMuster(vWelt, normalize(vWeltN), st);
          if (uSichtR > 0.0 && gl_FragCoord.z < uSicht.z - 0.0004) {
            float d = distance(gl_FragCoord.xy, uSicht.xy) / uSichtR;
            float b = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
            if (d < 1.0 && b > 0.12 + 0.88 * smoothstep(0.55, 1.0, d)) discard;
          } }`);
  };
  m.customProgramCacheKey = () => `bestiarium-${art}-${sicht ? 1 : 0}`;
  return m;
}

async function baueSzene(buehne: Buehne, ort: string, k: RegionKarte,
  opts: { detail: Detail; ruhig: boolean; lage: () => Lage; personen: Person3D[]; saat?: string; /** Spielfigur (sonst die gespeicherte Figur) */ avatar?: Avatar; kamera?: KameraArt }): Promise<Welt3DSzene> {
  const geo = new Map(await ladeTeile());
  // Handwerkshäuser entstehen im Browser (handwerk3d.ts) und stehen wie die Teile des Bausatzes im Verzeichnis
  for (const [n, g] of handwerkTeile()) geo.set(n, g);
  if ((k.stimmung ?? k.region ?? ort).startsWith("village_")) {   // Kulturdörfer: Pagode und Minka (japan3d.ts), übrige Bauformen je nach Karte (kultur3d.ts)
    for (const [n, g] of japanTeile()) geo.set(n, g);
    for (const [n, g] of kulturTeile(k.objekte as never)) geo.set(n, g);
  }
  const innen = k.innen as Innen | undefined;
  const region = k.stimmung ?? k.region ?? ort;   // Höhlen im Gebirge: Licht, Funken und Felsfarbe wie in »caves«
  const st = innen ? STIMMUNG.innen : STIMMUNG[region] ?? STIMMUNG.tag;
  const fein = opts.detail === 1;
  const { canvas, renderer } = buehne;
  let lageFn = opts.lage;
  const pr = Math.min(window.devicePixelRatio || 1, fein ? 2 : 1.25);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = fein;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const szene = new THREE.Scene();
  szene.background = new THREE.Color(st.grund);
  if (st.nebel) szene.fog = new THREE.Fog(st.nebel[0], st.nebel[1] + 16, st.nebel[2] + 16);
  const kamera = new THREE.PerspectiveCamera(30, 1, 6, 80);
  const VERSATZ = innen ? new THREE.Vector3(0, 13.5, 10.2) : new THREE.Vector3(0, 17.5, 14.5);
  // Dritte Person: nur draußen. Winkel und Drehgeschwindigkeit sind Sache der Szene, die Lauflogik liest den Winkel
  let kameraArt: KameraArt = innen ? "schraeg" : opts.kamera ?? "schraeg";
  let kameraYaw = 0, kameraDreh = 0;
  const waehleKamera = () => {
    const hinter = kameraArt === "hinter";
    kamera.fov = hinter ? 52 : 30; kamera.near = hinter ? 0.4 : 6; kamera.far = hinter ? 90 : 80;
    kamera.updateProjectionMatrix();
  };
  waehleKamera();

  const hemi = new THREE.HemisphereLight(st.himmel, st.boden, st.hemi);
  szene.add(hemi);
  const sonne = new THREE.DirectionalLight(st.sonne, st.staerke);
  sonne.castShadow = fein;
  sonne.shadow.mapSize.set(2048, 2048);
  const sk = sonne.shadow.camera;
  sk.left = -16; sk.right = 16; sk.top = 16; sk.bottom = -16; sk.near = 1; sk.far = 60;
  sonne.shadow.bias = -0.0008; sonne.shadow.normalBias = 0.06;
  szene.add(sonne, sonne.target);

  const entsorgen: { dispose(): void }[] = [];
  const sicht: Sicht = { ort: { value: new THREE.Vector3() }, r: { value: 0 } };
  const lader = new THREE.TextureLoader();
  const bildPfad = k.bild.replace(/\.png$/, "");
  const boden = await lader.loadAsync(`${bildPfad}_boden.jpg`);
  boden.colorSpace = THREE.SRGBColorSpace;
  boden.anisotropy = 8;
  entsorgen.push(boden);
  // Karte mit Umland: Den Boden der ganzen Landschaft malt der Browser, das feine Bild des Kerns liegt mit weichem Rand darüber
  const [kx, ky, kb, kh] = k.kern ?? [0, 0, k.breite, k.hoehe];
  let rand: THREE.Texture | null = null, umlandWasser: HTMLCanvasElement | null = null;
  if (k.kern) {
    const gemalt = maleBoden3D(k, region, opts.saat ?? "");
    umlandWasser = gemalt.wasser;
    const weit = new THREE.CanvasTexture(gemalt.boden);
    weit.colorSpace = THREE.SRGBColorSpace;
    weit.anisotropy = 4;
    const weitStoff = stoff(3, null, { map: weit });
    const umland = new THREE.Mesh(new THREE.PlaneGeometry(k.breite, k.hoehe), weitStoff);
    umland.rotation.x = -Math.PI / 2;
    umland.position.set(k.breite / 2, -0.02, k.hoehe / 2);
    umland.receiveShadow = true;
    szene.add(umland);
    entsorgen.push(weit, weitStoff, umland.geometry);
    // weicher Rand des Kernbilds (Deckkraft als kleines Bild)
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const cx = c.getContext("2d")!;
    cx.fillStyle = "#000"; cx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 6; i++) { const v = Math.round(((i + 1) / 6) * 255); cx.fillStyle = `rgb(${v},${v},${v})`; cx.fillRect(i + 1, i + 1, 126 - 2 * i, 126 - 2 * i); }
    rand = new THREE.CanvasTexture(c);
    entsorgen.push(rand);
  }
  const bodenStoff = stoff(3, null, rand ? { map: boden, alphaMap: rand, transparent: true } : { map: boden });
  const flaeche = new THREE.Mesh(new THREE.PlaneGeometry(kb, kh), bodenStoff);
  flaeche.rotation.x = -Math.PI / 2;
  flaeche.position.set(kx + kb / 2, 0, ky + kh / 2);
  flaeche.receiveShadow = true;
  flaeche.renderOrder = -3;
  szene.add(flaeche);
  entsorgen.push(flaeche.geometry, bodenStoff);
  if (!innen) {   // Umland jenseits des Kartenrands, tiefer als der Boden: keine zwei Flächen in einer Ebene
    const um = new THREE.Mesh(new THREE.PlaneGeometry(k.breite + 120, k.hoehe + 120), new THREE.MeshLambertMaterial({ color: st.grund }));
    um.rotation.x = -Math.PI / 2;
    um.position.set(k.breite / 2, -0.06, k.hoehe / 2);
    szene.add(um);
    entsorgen.push(um.geometry, um.material as THREE.Material);
  }

  // Wasser: bewegte Lichtreflexe über der gemalten Fläche, nur wo die Maske Wasser zeigt
  const zeit = { value: 0 };
  const wasserflaechen: { maske: THREE.Texture; x: number; z: number; b: number; h: number }[] = [];
  const kernRaster = k.kern ? k.raster.slice(ky, ky + kh).map(zeile => zeile.slice(kx, kx + kb)) : k.raster;
  if (!innen && kernRaster.some(zeile => /[~l]/.test(zeile))) wasserflaechen.push({ maske: await lader.loadAsync(`${bildPfad}_wasser.png`), x: kx, z: ky, b: kb, h: kh });
  if (umlandWasser) {
    // im Kern gilt die feine Maske: dort die grobe löschen
    const u = umlandWasser.getContext("2d")!, q = umlandWasser.width / k.breite;
    u.fillStyle = "#000"; u.fillRect(kx * q, ky * q, kb * q, kh * q);
    wasserflaechen.push({ maske: new THREE.CanvasTexture(umlandWasser), x: 0, z: 0, b: k.breite, h: k.hoehe });
  }
  const glanzStoffe: THREE.ShaderMaterial[] = [];   // Wasserglanz und Schaum: nachts gedämpft (setzeNachtIntern)
  for (const wf of wasserflaechen) {
    const maske = wf.maske;
    entsorgen.push(maske);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { maske: { value: maske }, zeit, mass: { value: new THREE.Vector2(wf.b, wf.h) }, hell: { value: 1 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D maske; uniform float zeit; uniform vec2 mass; uniform float hell; varying vec2 vUv;
        void main(){
          float m = texture2D(maske, vUv).r;
          vec2 p = vUv * mass;
          float w = sin(p.x * 3.1 + zeit * 0.9 + sin(p.y * 2.3 + zeit * 0.5) * 1.4) * sin(p.y * 3.7 - zeit * 0.7 + sin(p.x * 1.9) * 1.2);
          float glanz = smoothstep(0.82, 1.0, w) * 0.55 + smoothstep(0.2, 0.9, w) * 0.08;
          float ufer = smoothstep(0.25, 0.6, m) * (1.0 - smoothstep(0.6, 0.95, m));
          float schaum = ufer * (0.25 + 0.25 * sin(zeit * 1.3 + p.x * 4.0 + p.y * 3.0));
          gl_FragColor = vec4(vec3(1.0), (glanz * smoothstep(0.6, 0.9, m) + schaum) * 0.9 * hell);
        }`,
    });
    const wasser = new THREE.Mesh(new THREE.PlaneGeometry(wf.b, wf.h), mat);
    wasser.rotation.x = -Math.PI / 2;
    wasser.position.set(wf.x + wf.b / 2, 0.03, wf.z + wf.h / 2);
    wasser.renderOrder = -1;
    szene.add(wasser);
    entsorgen.push(wasser.geometry, mat);
    glanzStoffe.push(mat);
  }

  // Glühwürmchen und Feenlichter: schwebende Leuchtpunkte in Nacht- und Zauberregionen (nicht sparsam, nicht bei »weniger Bewegung«)
  const FUNKEN: Record<string, [number, number]> = { mythic_forest: [0xfff0a0, 160], graveyard: [0xa8d8ff, 90], dark_forest: [0xc8ffb0, 70], moor: [0xb8ffd0, 110], caves: [0xffd890, 60] };
  if (!innen && FUNKEN[region] && fein && !opts.ruhig) {
    const [ton, anzahl] = FUNKEN[region];
    const rnd = zufallAus(ort + ":funken");
    const orte: number[] = [], phase: number[] = [];
    for (let n = 0; n < anzahl * 6 && orte.length < anzahl * 3; n++) {
      const x = rnd() * k.breite, y = rnd() * k.hoehe;
      if (!begehbar(k, [Math.floor(x), Math.floor(y)])) continue;
      orte.push(x, 0.5 + rnd() * 1.6, y);
      phase.push(rnd() * 6.28);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(orte, 3));
    g.setAttribute("phase", new THREE.Float32BufferAttribute(phase, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { zeit, farbe: { value: new THREE.Color(ton) } },
      vertexShader: `uniform float zeit; attribute float phase; varying float vHell;
        void main(){
          vec3 p = position + vec3(sin(zeit * 0.5 + phase) * 0.35, sin(zeit * 0.8 + phase * 1.7) * 0.25, cos(zeit * 0.4 + phase * 1.3) * 0.35);
          vHell = 0.55 + 0.45 * sin(zeit * 1.6 + phase * 3.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 150.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 farbe; varying float vHell;
        void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(farbe, smoothstep(0.5, 0.05, d) * vHell); }`,
    });
    const funken = new THREE.Points(g, m);
    funken.frustumCulled = false;
    szene.add(funken);
    entsorgen.push(g, m);
  }

  // Bausatz als Instanzen; je Teil-Art ein Stoff mit eigener Oberflächenstruktur
  const STOFF: Record<string, THREE.Material> = {
    wand: stoff(0, sicht, { vertexColors: true }), ding: stoff(0, sicht, { vertexColors: true }), stamm: stoff(0, sicht, { vertexColors: true }),
    dach: stoff(1, sicht, { vertexColors: true }), krone: stoff(2, sicht, { vertexColors: true }), tuch: stoff(0, sicht, { vertexColors: true, side: THREE.DoubleSide }),
    licht: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    wasser: wasserStoff(zeit),
  };
  entsorgen.push(...Object.values(STOFF));
  const hindernisse: THREE.Object3D[] = [];
  const alle = plaetze(ort, k, opts.detail);
  // Je Modell und Kartenstück (16 × 16 Felder) eine Gruppe von Instanzen: Was außerhalb des Bildes liegt, wird nicht gezeichnet
  const nachModell = new Map<string, Platz[]>();
  for (const p of alle) {
    const key = `${p.modell}|${Math.floor(p.x / 16)},${Math.floor(p.z / 16)}`;
    (nachModell.get(key) ?? nachModell.set(key, []).get(key)!).push(p);
  }
  const teileVon = new Map<string, [string, THREE.BufferGeometry][]>();
  for (const [name, g] of geo) {
    const i = name.lastIndexOf("_");
    const m = name.slice(0, i);
    (teileVon.get(m) ?? teileVon.set(m, []).get(m)!).push([name.slice(i + 1), g]);
  }
  const hilfe = new THREE.Object3D(), farbe = new THREE.Color();
  for (const [key, liste] of nachModell) {
    const modell = key.slice(0, key.indexOf("|"));
    for (const [teil, g] of teileVon.get(modell) ?? []) {
      {
      const mesh = new THREE.InstancedMesh(g, STOFF[teil] ?? STOFF.wand, liste.length);
      const gefaerbt = teil === "dach" || teil === "krone" || teil === "tuch";
      // Nachbarhäuser, deren Dächer und Wände sich überlappen (Traufe, Giebel), liegen sonst genau in einer Ebene und flackern (Z-Fighting):
      // Jedes Gebäude sitzt deshalb um einen winzigen, festen Betrag höher oder tiefer, je nach Platz
      const gebaeude = /^(kb_|jp_minka|jp_schrein|jp_teehaus|jp_pagode|fw|steinhaus|gildenhaus|rathaus|kathedrale|bibliothek|scheune|muehle|burg|wehrturm|stadttor|turm|markise)/.test(modell);
      liste.forEach((p, n) => {
        const versatz = gebaeude ? (((Math.round(p.x * 7) * 31 + Math.round(p.z * 7) * 17) >>> 0) % 11) * 0.006 : 0;
        hilfe.position.set(p.x, (p.y ?? 0) + versatz, p.z);
        hilfe.rotation.set(0, p.r ?? 0, 0);
        hilfe.scale.set(p.s ?? 1, (p.s ?? 1) * (p.sy ?? 1), p.s ?? 1);
        hilfe.updateMatrix();
        mesh.setMatrixAt(n, hilfe.matrix);
        if (gefaerbt) mesh.setColorAt(n, farbe.setHex((teil === "tuch" ? p.tuch : undefined) ?? p.farbe ?? 0xffffff));
      });
      mesh.castShadow = teil !== "licht" && teil !== "wasser" && modell !== "kornfeld";
      mesh.receiveShadow = teil !== "licht" && teil !== "krone";
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      szene.add(mesh);
      entsorgen.push(mesh);
      if (teil !== "licht" && teil !== "wasser" && teil !== "tuch" && !/^(brueckenkopf|m_kerze|m_buecher|m_geschirr|m_leuchter|m_treppe|bruecke|zaun|falltuer|stein|stumpf|stamm|busch|kornfeld|kai|pilzring|heu|laterne|jp_laterne|jp_torii|kb_totem|kb_pailou|kb_stufenbrunnen|fahne)/.test(modell)) hindernisse.push(mesh);
      }
    }
  }

  // Fels »V« als Gelände: Wände steigen in Stufen an (vorn niedrig, damit sie den Gang nicht verdecken), oben eine Hochfläche.
  // So sieht eine Schlucht wie eine Schlucht aus, und zwischen den Felsen bleiben keine schwarzen Löcher.
  let felsHoehe: (x: number, z: number) => number = () => 0;
  if (!innen && k.raster.some(zeile => zeile.includes("V"))) {
    const B = k.breite, H = k.hoehe, N = 3;
    // Abstand jedes Felsfelds zum nächsten Feld, das kein Fels ist (in Feldern, über acht Nachbarn)
    const weit = new Float32Array(B * H).fill(99);
    const q: number[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) if (k.raster[y][x] !== "V") { weit[y * B + x] = 0; q.push(y * B + x); }
    for (let n = 0; n < q.length; n++) {
      const x = q[n] % B, y = (q[n] - x) / B;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= B || ny >= H) continue;
        const d = weit[q[n]] + (dx && dy ? 1.41 : 1);
        if (d < weit[ny * B + nx]) { weit[ny * B + nx] = d; q.push(ny * B + nx); }
      }
    }
    const tiefe = (x: number, y: number) => weit[Math.max(0, Math.min(H - 1, y)) * B + Math.max(0, Math.min(B - 1, x))];
    const stufe = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const S = 7 + ort.length;
    felsHoehe = (wx, wz) => {
      // Abstand zum Felsrand an dieser Stelle: zwischen den Feldmitten gemittelt
      const fx = wx - 0.5, fz = wz - 0.5, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
      const d = (tiefe(x0, z0) * (1 - tx) + tiefe(x0 + 1, z0) * tx) * (1 - tz) + (tiefe(x0, z0 + 1) * (1 - tx) + tiefe(x0 + 1, z0 + 1) * tx) * tz - 0.5;
      if (d <= 0) return 0;
      const wild = rausch(Math.round(wx * 16), Math.round(wz * 16), 34, S) - 0.5;
      return 0.95 * stufe(0, 0.4, d) + 1.3 * stufe(1.0 + wild * 0.6, 1.7 + wild * 0.6, d) + 0.9 * stufe(2.6, 3.6, d) + wild * 0.7 * stufe(0.3, 1.2, d);
    };
    const orte: number[] = [], farben: number[] = [];
    const grund = new THREE.Color(region === "caves" ? 0x8a7a92 : region === "graveyard" ? 0x7c7f96 : 0x9a8f80), hell = new THREE.Color(region === "caves" ? 0xb8a8b4 : region === "graveyard" ? 0xa8acc0 : 0xc4b8a2);
    const c = new THREE.Color();
    const ecke = (gx: number, gz: number) => {
      const wx = gx / N, wz = gz / N, h = felsHoehe(wx, wz);
      orte.push(wx, h, wz);
      c.copy(grund).lerp(hell, Math.min(1, h / 3) * 0.7 + (rausch(gx, gz, 9, S + 1) - 0.5) * 0.5);
      farben.push(c.r, c.g, c.b);
      return h;
    };
    for (let gz = 0; gz < H * N; gz++) for (let gx = 0; gx < B * N; gx++) {
      // nur dort Dreiecke, wo Fels ist (mit einem Feld Rand)
      let fels = false;
      for (let dy = -1; dy <= 1 && !fels; dy++) for (let dx = -1; dx <= 1; dx++) if (k.raster[Math.floor(gz / N) + dy]?.[Math.floor(gx / N) + dx] === "V") { fels = true; break; }
      if (!fels) continue;
      const n0 = orte.length;
      const h = [ecke(gx, gz), ecke(gx + 1, gz), ecke(gx, gz + 1), ecke(gx + 1, gz + 1), ecke(gx + 1, gz), ecke(gx, gz + 1)];
      if (Math.max(...h) <= 0.001) { orte.length = n0; farben.length = n0; continue; }
      // Reihenfolge der Ecken: zwei Dreiecke mit der Oberseite nach oben
      const [a, b2, c2, d2] = [orte.slice(n0, n0 + 3), orte.slice(n0 + 3, n0 + 6), orte.slice(n0 + 6, n0 + 9), orte.slice(n0 + 9, n0 + 12)];
      const fa = farben.slice(n0, n0 + 3), fb = farben.slice(n0 + 3, n0 + 6), fc = farben.slice(n0 + 6, n0 + 9), fd = farben.slice(n0 + 9, n0 + 12);
      orte.length = n0; farben.length = n0;
      orte.push(...a, ...c2, ...b2, ...b2, ...c2, ...d2);
      farben.push(...fa, ...fc, ...fb, ...fb, ...fc, ...fd);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(orte, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(farben, 3));
    g.computeVertexNormals();
    const m = stoff(0, sicht, { vertexColors: true, flatShading: true, stoff: 0.45 });
    const fels = new THREE.Mesh(g, m);
    fels.castShadow = fels.receiveShadow = true;
    szene.add(fels);
    entsorgen.push(g, m);
  }

  // Bodennebel: eine dünne, ziehende Schicht knapp über dem Boden; Grabsteine, Bäume und Figuren ragen heraus
  const NEBEL: Record<string, [number, number]> = { graveyard: [0xb4c0e8, 0.2], moor: [0xc8d8cc, 0.17], dark_forest: [0xa8c4b4, 0.12] };
  // Der Bodennebel ist unbeleuchtet (eigener Shader): Nachts wird seine Farbe in setzeNachtIntern abgedunkelt, sonst leuchtet er hell durch die Nacht
  let bodenNebel: { m: THREE.ShaderMaterial; ton: THREE.Color; dichte: number } | null = null;
  if (!innen && NEBEL[region]) {
    const [ton, dichte] = NEBEL[region];
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { zeit, farbe: { value: new THREE.Color(ton) }, dichte: { value: dichte }, mass: { value: new THREE.Vector2(k.breite, k.hoehe) } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float zeit; uniform vec3 farbe; uniform float dichte; uniform vec2 mass; varying vec2 vUv;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main(){
          vec2 p = vUv * mass;
          float a = n(p * 0.16 + vec2(zeit * 0.05, 0.0)) * 0.6 + n(p * 0.45 - vec2(zeit * 0.08, zeit * 0.03)) * 0.4;
          gl_FragColor = vec4(farbe, smoothstep(0.5, 0.85, a) * dichte);
        }`,
    });
    for (const y of [0.34, 0.62]) {
      const nebel = new THREE.Mesh(new THREE.PlaneGeometry(k.breite, k.hoehe), m);
      nebel.rotation.x = -Math.PI / 2;
      nebel.position.set(k.breite / 2, y, k.hoehe / 2);
      nebel.renderOrder = 2;
      szene.add(nebel);
      entsorgen.push(nebel.geometry);
    }
    entsorgen.push(m);
    bodenNebel = { m, ton: new THREE.Color(ton), dichte };
  }

  // Innenraum: Rückwand und Seitenwände in voller Höhe, die Vorderwand niedrig — man sieht hinein wie in ein Puppenhaus
  let lampen = 0;
  const lampe = (x: number, y: number, z: number, c = 0xffb060, kraft = 9) => {
    if (lampen++ >= 6) return;
    const l = new THREE.PointLight(c, kraft, 8, 1.5);
    l.position.set(x, y, z);
    szene.add(l);
  };
  if (innen) {
    const [ox, oy, b, h] = innen.raum;
    const hoch = RAUMHOEHE[innen.vorlage] ?? 2.6;
    const stein = innen.wand === "stein";
    const wand = stoff(0, sicht, { color: WANDFARBE[innen.wand] ?? WANDFARBE.putz, stoff: stein ? 0.8 : innen.wand === "holz" ? 0.6 : 0.4 });
    const balken = stoff(0, sicht, { color: 0x5a3e2c, stoff: 0.6 });
    const sims = stoff(0, sicht, { color: stein ? 0xd9d3c4 : 0x7a563a, stoff: stein ? 1 : 0.6 });
    entsorgen.push(wand, balken, sims);
    const kiste = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, m: THREE.Material) => {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      mesh.receiveShadow = true;   // Wände werfen keinen Schatten: Sonst läge der halbe Raum im Dunkeln
      szene.add(mesh);
      entsorgen.push(g);
      return mesh;
    };
    kiste(ox - 0.5, oy - 0.5, ox + b + 0.5, oy, 0, hoch, wand);
    kiste(ox - 0.5, oy - 0.5, ox, oy + h + 0.3, 0, hoch, wand);
    kiste(ox + b, oy - 0.5, ox + b + 0.5, oy + h + 0.3, 0, hoch, wand);
    const ausgang = k.tueren?.find(tu => !tu.treppe);
    if (ausgang) {
      kiste(ox - 0.5, oy + h, ausgang.p[0], oy + h + 0.3, 0, 0.45, wand);
      kiste(ausgang.p[0] + 1, oy + h, ox + b + 0.5, oy + h + 0.3, 0, 0.45, wand);
    } else kiste(ox - 0.5, oy + h, ox + b + 0.5, oy + h + 0.3, 0, 0.45, wand);
    // Sockelleiste, Gesims und Mauerkrone gliedern die Wand, statt sie als glatte Kiste stehen zu lassen
    kiste(ox, oy, ox + b, oy + 0.06, 0, 0.32, sims);
    kiste(ox, oy, ox + 0.06, oy + h, 0, 0.32, sims);
    kiste(ox + b - 0.06, oy, ox + b, oy + h, 0, 0.32, sims);
    kiste(ox - 0.56, oy - 0.56, ox + b + 0.56, oy + 0.06, hoch - 0.16, hoch + 0.06, sims);
    kiste(ox - 0.56, oy, ox + 0.06, oy + h + 0.36, hoch - 0.16, hoch + 0.06, sims);
    kiste(ox + b - 0.06, oy, ox + b + 0.56, oy + h + 0.36, hoch - 0.16, hoch + 0.06, sims);
    if (!stein) {
      for (let x = ox; x <= ox + b; x += 2) kiste(x - 0.08, oy - 0.04, x + 0.08, oy + 0.05, 0.32, hoch - 0.16, balken);
      kiste(ox, oy - 0.04, ox + b, oy + 0.05, hoch * 0.55, hoch * 0.55 + 0.14, balken);
      for (let z = oy + 2; z < oy + h; z += 2) { kiste(ox - 0.02, z - 0.08, ox + 0.05, z + 0.08, 0.32, hoch - 0.16, balken); kiste(ox + b - 0.05, z - 0.08, ox + b + 0.02, z + 0.08, 0.32, hoch - 0.16, balken); }
    } else {
      for (let x = ox + 2; x < ox + b; x += 3) kiste(x - 0.16, oy, x + 0.16, oy + 0.14, 0.32, hoch - 0.16, sims);
    }
    const BUNT = [0xe04848, 0xf0b838, 0x48a8e0, 0x58c878, 0xa868d8];
    const rnd = zufallAus(ort + ":wand");
    const hell = (g: THREE.BufferGeometry, x: number, y: number, c: number, tiefe = 0.07) => {
      const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, oy + tiefe);
      szene.add(mesh);
      entsorgen.push(g, m);
    };
    // Bogenfenster: Rechteck mit Rund- oder Spitzbogen darüber, in einem Rahmen
    const bogenfenster = (x: number, y0: number, w: number, hh: number, c: number, spitz = false) => {
      const f = new THREE.Shape();
      f.moveTo(-w / 2, 0); f.lineTo(w / 2, 0); f.lineTo(w / 2, hh);
      if (spitz) f.lineTo(0, hh + w * 0.9); else f.absarc(0, hh, w / 2, 0, Math.PI, false);
      f.lineTo(-w / 2, hh); f.closePath();
      const rahmen = new THREE.Mesh(new THREE.ShapeGeometry(f, 10), sims);
      rahmen.scale.set(1 + 0.22 / w, 1 + 0.16 / (hh + w), 1);
      rahmen.position.set(x, y0 - 0.08, oy + 0.062);
      szene.add(rahmen);
      entsorgen.push(rahmen.geometry);
      hell(new THREE.ShapeGeometry(f, 10), x, y0, c, 0.075);
    };
    for (const [art, x] of innen.wand_deko) {
      const mx = x + 0.5;
      if (art === "fenster") { bogenfenster(mx, 1.0, 0.8, 0.85, 0xcfeaff); kiste(mx - 0.03, oy + 0.07, mx + 0.03, oy + 0.1, 1.0, 2.2, balken); kiste(mx - 0.4, oy + 0.07, mx + 0.4, oy + 0.1, 1.5, 1.56, balken); lampe(mx, 1.6, oy + 1.4, 0xdff0ff, 5); }
      else if (art === "buntglas") {
        bogenfenster(mx, hoch * 0.24, 0.74, hoch * 0.42, BUNT[Math.floor(rnd() * 5)], true);
        for (let i = 0; i < 3; i++) hell(new THREE.PlaneGeometry(0.5, hoch * 0.09), mx, hoch * 0.3 + i * hoch * 0.13, BUNT[Math.floor(rnd() * 5)], 0.08);
        lampe(mx, hoch * 0.5, oy + 1.6, BUNT[Math.floor(rnd() * 5)], 6);
      } else if (art === "rosette") {
        // Zehneck aus Steinrahmen, Bleigrund und Glasfeldern: Die Felder liegen nebeneinander (keine Überlappung), und jede
        // Schicht hat deutlichen Abstand zur nächsten, damit nichts flackert (z-fighting)
        const my = hoch * 0.7, N = 10, schritt = (Math.PI * 2) / N, start = Math.PI / 2;
        const eck = (r: number) => { const g = new THREE.CircleGeometry(r, N); g.rotateZ(start); return g; };
        hell(eck(1.15), mx, my, 0xd9d3c4, 0.07);
        hell(eck(1.0), mx, my, 0x3b3430, 0.09);
        for (let i = 0; i < N; i++) {
          const a0 = start + i * schritt + 0.035, a1 = start + (i + 1) * schritt - 0.035;
          const feld = new THREE.Shape();
          feld.moveTo(Math.cos(a0) * 0.4, Math.sin(a0) * 0.4);
          feld.lineTo(Math.cos(a0) * 0.93, Math.sin(a0) * 0.93);
          feld.lineTo(Math.cos(a1) * 0.93, Math.sin(a1) * 0.93);
          feld.lineTo(Math.cos(a1) * 0.4, Math.sin(a1) * 0.4);
          feld.closePath();
          hell(new THREE.ShapeGeometry(feld), mx, my, BUNT[i % 5], 0.11);
        }
        hell(eck(0.33), mx, my, 0xffe08a, 0.11);
      } else if (art === "banner") { hell(new THREE.PlaneGeometry(0.56, hoch * 0.42), mx, hoch * 0.52, 0xb83a3a); hell(new THREE.CircleGeometry(0.14, 10), mx, hoch * 0.56, 0xf0c850, 0.08); }
      else if (art === "bild") { kiste(mx - 0.36, oy + 0.06, mx + 0.36, oy + 0.11, 1.25, 1.95, balken); hell(new THREE.PlaneGeometry(0.56, 0.5), mx, 1.6, 0x9cc8a0, 0.115); }
      else if (art === "fackel") { hell(new THREE.ConeGeometry(0.09, 0.3, 8), mx, 1.72, 0xffb040, 0.2); kiste(mx - 0.04, oy + 0.06, mx + 0.04, oy + 0.24, 1.2, 1.56, balken); lampe(mx, 1.9, oy + 0.7); }
    }
    for (const p of alle) if (p.modell === "m_leuchter") lampe(p.x, (p.y ?? 2) - 0.3, p.z, 0xffc070, 14);
  }

  // Nacht (draußen): Die Laternen der Karte bekommen ein warmes Licht, das nur nachts brennt
  const laternen: THREE.PointLight[] = [];
  if (!innen && fein) {
    for (const p of alle) {
      if ((p.modell !== "laterne" && p.modell !== "jp_laterne") || laternen.length >= 10) continue;
      const l = new THREE.PointLight(0xffb45a, 0, 10, 1.3);
      l.position.set(p.x, 1.9, p.z);
      l.visible = false;
      szene.add(l);
      laternen.push(l);
    }
  }
  let nachtGrad = 0;
  // Mythischer Wald: treibende Nebelschwaden knapp über dem Boden und Mondlicht, das in Bahnen durch die Kronen fällt
  const wald: { schwaden: THREE.Mesh[]; strahlen: { m: THREE.Mesh; t0: number; basis: number }[] } = { schwaden: [], strahlen: [] };
  if (region === "mythic_forest" && !innen && !opts.ruhig && fein) {
    const weich = (r: number, g: number, b: number, a: number) => {
      const c = document.createElement("canvas"); c.width = c.height = 128;
      const x = c.getContext("2d")!, v = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      v.addColorStop(0, `rgba(${r},${g},${b},${a})`); v.addColorStop(0.55, `rgba(${r},${g},${b},${a * 0.4})`); v.addColorStop(1, `rgba(${r},${g},${b},0)`);
      x.fillStyle = v; x.fillRect(0, 0, 128, 128);
      const tx = new THREE.CanvasTexture(c); entsorgen.push(tx); return tx;
    };
    const nebelTex = weich(190, 200, 255, 0.5);
    const strahlTex = (() => {   // senkrecht: oben hell, unten auslaufend, seitlich weich
      const c = document.createElement("canvas"); c.width = 64; c.height = 256;
      const x = c.getContext("2d")!, v = x.createLinearGradient(0, 0, 0, 256);
      v.addColorStop(0, "rgba(200,220,255,0.55)"); v.addColorStop(1, "rgba(200,220,255,0)");
      x.fillStyle = v; x.fillRect(0, 0, 64, 256);
      x.globalCompositeOperation = "destination-in";
      const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, "rgba(0,0,0,0)"); h.addColorStop(0.5, "rgba(0,0,0,1)"); h.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = h; x.fillRect(0, 0, 64, 256);
      const tx = new THREE.CanvasTexture(c); entsorgen.push(tx); return tx;
    })();
    const nebelGeo = new THREE.PlaneGeometry(7, 7), strahlGeo = new THREE.PlaneGeometry(1.1, 7);
    entsorgen.push(nebelGeo, strahlGeo);
    const zuf = zufallAus(ort + ":mondwald");
    for (let i = 0; i < 26; i++) {
      const m = new THREE.MeshBasicMaterial({ map: nebelTex, transparent: true, opacity: 0.32 + zuf() * 0.2, depthWrite: false, fog: false, blending: THREE.NormalBlending });
      entsorgen.push(m);
      const s = new THREE.Mesh(nebelGeo, m);
      s.rotation.x = -Math.PI / 2; s.scale.setScalar(0.8 + zuf() * 1.1);
      s.position.set(zuf() * k.breite, 0.35 + zuf() * 0.9, zuf() * k.hoehe); s.renderOrder = 3;
      szene.add(s); wald.schwaden.push(s);
    }
    for (let i = 0; i < 16; i++) {
      const basis = 0.3 + zuf() * 0.22;
      const m = new THREE.MeshBasicMaterial({ map: strahlTex, transparent: true, opacity: basis, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      entsorgen.push(m);
      const s = new THREE.Mesh(strahlGeo, m);
      s.position.set(2 + zuf() * (k.breite - 4), 3.4, 2 + zuf() * (k.hoehe - 4));
      s.rotation.set(0, zuf() * Math.PI, 0.32);   // alle Bahnen fallen schräg in dieselbe Richtung
      s.renderOrder = 4; szene.add(s); wald.strahlen.push({ m: s, t0: zuf() * 6.28, basis });
    }
  }
  let lager: { gruppe: THREE.Group; frei: { dispose(): void }[]; flamme: THREE.Mesh; kern: THREE.Mesh; licht: THREE.PointLight } | null = null;
  // Jede Laterne bekommt nachts einen sichtbaren Lichtkegel und eine Lichtlache am Boden (schwach, additiv), auch die ohne echtes Licht
  const kegel: THREE.Mesh[] = [];
  if (!innen) {
    const lache = (() => {
      const c = document.createElement("canvas"); c.width = c.height = 64;
      const g = c.getContext("2d")!, v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      v.addColorStop(0, "rgba(255,190,90,0.85)"); v.addColorStop(0.5, "rgba(255,160,60,0.3)"); v.addColorStop(1, "rgba(255,140,40,0)");
      g.fillStyle = v; g.fillRect(0, 0, 64, 64);
      const tx = new THREE.CanvasTexture(c); entsorgen.push(tx); return tx;
    })();
    const kegelGeo = new THREE.ConeGeometry(1.5, 1.8, 24, 1, true), lacheGeo = new THREE.CircleGeometry(1.7, 24);
    entsorgen.push(kegelGeo, lacheGeo);
    const kegelMat = new THREE.MeshBasicMaterial({ color: 0xffb860, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const lacheMat = new THREE.MeshBasicMaterial({ map: lache, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    entsorgen.push(kegelMat, lacheMat);
    for (const p of alle) {
      if (p.modell !== "laterne" && p.modell !== "jp_laterne") continue;
      const kg = new THREE.Mesh(kegelGeo, kegelMat);
      kg.position.set(p.x, 1.0, p.z);   // Spitze oben an der Lampe, Öffnung unten am Boden
      kg.visible = false; kg.renderOrder = 5;
      const lc = new THREE.Mesh(lacheGeo, lacheMat);
      lc.rotation.x = -Math.PI / 2; lc.position.set(p.x, 0.04, p.z); lc.visible = false; lc.renderOrder = 4;
      szene.add(kg, lc);
      kegel.push(kg, lc);
    }
  }
  const tagFarben = { himmel: new THREE.Color(st.himmel), boden: new THREE.Color(st.boden), sonne: new THREE.Color(st.sonne), grund: new THREE.Color(st.grund) };
  const nachtFarben = { himmel: new THREE.Color(0x2c3452), boden: new THREE.Color(0x14171f), sonne: new THREE.Color(0x9db4ff), grund: new THREE.Color(0x070a12) };
  const mischen = (a: THREE.Color, b: THREE.Color, t: number, ziel: THREE.Color) => ziel.copy(a).lerp(b, t);
  const nebelTag = st.nebel ? new THREE.Color(st.nebel[0]) : null;
  const setzeNachtIntern = (grad: number) => {
    if (innen) return;
    // Der Mythische Wald liegt immer in der Dämmerung: Er ist nie heller als ein Viertel Nacht, auch am Tag
    const g = Math.max(region === "mythic_forest" ? 0.3 : 0, Math.min(1, grad));
    // Dämmerung: Tag und Nacht blenden stufenlos über; Laternen gehen an, sobald es merklich dunkelt (an/aus löst nur einmal Shader aus)
    nachtGrad = g;
    mischen(tagFarben.himmel, nachtFarben.himmel, g, hemi.color); mischen(tagFarben.boden, nachtFarben.boden, g, hemi.groundColor);
    hemi.intensity = st.hemi + (0.5 - st.hemi) * g;
    // Kein Sonnenlicht in der Nacht: nur noch ein schwacher, kühler Mond mit weichem, hellem Schatten
    mischen(tagFarben.sonne, nachtFarben.sonne, g, sonne.color); sonne.intensity = st.staerke + (0.5 - st.staerke) * g;
    mischen(tagFarben.grund, nachtFarben.grund, g, szene.background as THREE.Color);
    if (szene.fog && nebelTag) mischen(nebelTag, nachtFarben.grund, g, (szene.fog as THREE.Fog).color);
    // Wasser ist unbeleuchtet: nachts dunkler und mit blassen Glanzlichtern, sonst leuchtet es hell durch die Nacht
    for (const gm of glanzStoffe) gm.uniforms.hell.value = 1 - 0.85 * g;
    const wasser = STOFF.wasser as THREE.MeshBasicMaterial;
    wasser.color.setScalar(1 - 0.7 * g);
    (wasser.userData.hell as { value: number }).value = 1 - 0.85 * g;
    if (bodenNebel) {   // Bodennebel nachts dunkel und dünner: kaum noch ein heller Schleier
      bodenNebel.m.uniforms.farbe.value.copy(bodenNebel.ton).lerp(new THREE.Color(0x0d111c), 0.93 * g);
      bodenNebel.m.uniforms.dichte.value = bodenNebel.dichte * (1 - 0.3 * g);
    }
    const brennt = g > 0.35;
    for (const m of kegel) { m.visible = g > 0.1; ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (m.geometry.type === "ConeGeometry" ? 0.12 : 0.5) * Math.min(1, g * 1.3); }
    for (const l of laternen) { l.visible = brennt; l.intensity = 26 * Math.max(0, Math.min(1, (g - 0.35) / 0.4)); }
    renderer.toneMappingExposure = 1.08 + (0.85 - 1.08) * g;
    canvas.style.filter = g > 0.02 ? `saturate(${(1 - 0.58 * g).toFixed(2)}) contrast(${(1 + 0.05 * g).toFixed(2)})` : "";   // bis ins Dunkelgraue entsättigt; das warme Laternenlicht bleibt kräftig
  };
  if (k.stein && fein) {   // der Teleportstein wirft blaues Licht auf seine Umgebung
    const schein = new THREE.PointLight(0x68c0ff, 10, 5.5, 1.6);
    schein.position.set(k.stein[0] + 0.5, 1.1, k.stein[1] + 0.5);
    szene.add(schein);
  }

  // Leute als 3D-Figuren: stehen in der Szene, werfen Schatten und verschwinden richtig hinter Häusern
  const leute: THREE.Object3D[] = [];
  /** Figuren nach Kennung und wohin sie gerade gehen (Feldmitte) */
  const leuteNach = new Map<string, { g: THREE.Object3D; x: number; z: number; avatar: boolean; art: "idle" | "lauf" }>();
  const aufHoehe = (g: THREE.Object3D, hoehe: number) => {
    g.scale.setScalar(1);
    const kasten = new THREE.Box3().setFromObject(g);
    const hh = kasten.max.y - kasten.min.y;
    if (hh > 0.01) g.scale.setScalar(hoehe / hh);
    g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
  };
  for (const person of opts.personen) {
    let g: THREE.Object3D;
    if (person.figur === "lexi" || person.figur === "truhe" || person.figur === "mimik") {
      const gg = geo.get(`${person.figur}_ding`);
      if (!gg) continue;
      g = new THREE.Mesh(gg, STOFF.ding);
      g.castShadow = true;
      if (person.figur !== "truhe") g.userData.wippt = person.p[0] * 1.7;
    } else {
      const a = baueAvatar(person.figur);
      aufHoehe(a, 1.15);
      a.userData.beiModell = () => aufHoehe(a, 1.15);
      g = a;
    }
    g.position.set(person.p[0] + 0.5, 0, person.p[1] + 0.5);
    szene.add(g);
    leute.push(g);
    leuteNach.set(person.id, { g, x: person.p[0] + 0.5, z: person.p[1] + 0.5, avatar: typeof person.figur !== "string", art: "idle" });
  }

  // Figur: die animierte 3D-Figur aus dem TaskCrawler, auf Feldgröße gebracht
  const baueFigur = (a: Avatar) => {
    const f = baueAvatar(a);
    aufHoehe(f, 1.15);
    f.userData.beiModell = () => aufHoehe(f, 1.15);
    return f;
  };
  let figurAvatar = opts.avatar ?? ladeAvatar();
  let figur = baueFigur(figurAvatar);
  const halter = new THREE.Group();
  let fackelLicht: THREE.PointLight | null = null;
  halter.add(figur);
  szene.add(halter);
  // weicher Bodenschatten unter der Figur, auch ohne Schattenkarte
  const fleckG = new THREE.CircleGeometry(0.34, 20);
  const fleckM = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
  const fleck = new THREE.Mesh(fleckG, fleckM);
  fleck.rotation.x = -Math.PI / 2;
  fleck.position.y = 0.045;
  halter.add(fleck);
  entsorgen.push(fleckG, fleckM);

  const l0 = lageFn();
  halter.position.set(l0.x, 0, l0.y);
  // Blickpunkt: draußen im Kartenrand gehalten, drinnen auf den Raum (kleine Räume stehen still in der Bildmitte)
  const raum = innen?.raum;
  const mitte = (w: number, lo: number, hi: number, rand: number) => (hi - lo > 2 * rand ? Math.max(lo + rand, Math.min(hi - rand, w)) : (lo + hi) / 2);
  // Draußen bleibt der Bildausschnitt ganz auf der Karte: Das leere Umland jenseits des Rands kommt nie ins Bild.
  // Dazu der Fußabdruck des Bildes auf dem Boden (halbe Breite am fernen Rand, Reichweite nach Norden und Süden).
  const abdruck = { halb: 9, nord: 9, sued: 6, mitte: 7 };
  const messeAbdruck = () => {
    const probe = kamera.clone();
    probe.position.copy(VERSATZ);
    probe.lookAt(0, 0.7, 0);
    probe.updateMatrixWorld();
    const r = new THREE.Raycaster(), e = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p = new THREE.Vector3();
    let halb = 0, nord = 0, sued = 0;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      r.setFromCamera(new THREE.Vector2(x, y), probe);
      if (!r.ray.intersectPlane(e, p)) continue;
      halb = Math.max(halb, Math.abs(p.x)); nord = Math.max(nord, -p.z); sued = Math.max(sued, p.z);
    }
    abdruck.halb = halb; abdruck.nord = nord; abdruck.sued = sued;
    r.setFromCamera(new THREE.Vector2(1, 0), probe);
    if (r.ray.intersectPlane(e, p)) abdruck.mitte = Math.abs(p.x);
  };
  const innenKlemme = (v: number, lo: number, hi: number) => (hi > lo ? Math.max(lo, Math.min(hi, v)) : (lo + hi) / 2);
  // … aber die Figur bleibt immer im Bild: Am Kartenrand geht das vor (dort stehen jenseits der Karte Bäume)
  const klemmX = (x: number) => {
    if (raum) return mitte(x, raum[0], raum[0] + raum[2], 6.5);
    const b = innenKlemme(x, abdruck.halb, k.breite - abdruck.halb), frei = Math.max(1, abdruck.mitte - 2.5);
    return Math.max(x - frei, Math.min(x + frei, b));
  };
  const klemmZ = (z: number) => {
    if (raum) return mitte(z, raum[1] - 2.5, raum[1] + raum[3] + 0.5, 4);
    const b = innenKlemme(z, abdruck.nord, k.hoehe - abdruck.sued);
    return Math.max(z - Math.max(1, abdruck.sued - 2.5), Math.min(z + Math.max(1, abdruck.nord - 4), b));
  };
  const blick = new THREE.Vector3(klemmX(l0.x), 0, klemmZ(l0.y));
  let winkel = 0, art: "idle" | "lauf" | null = null, grundmass = 0;

  // Nachbearbeitung (nur »fein«): Miniatur-Unschärfe oben und unten, warme Farben, weicher Rand — der Bilderbuch-Eindruck
  let ziel: THREE.WebGLRenderTarget | null = null;
  const nachSzene = new THREE.Scene();
  const nachKamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const nach = new THREE.ShaderMaterial({
    uniforms: { tBild: { value: null }, uPixel: { value: new THREE.Vector2() }, uFokus: { value: 0.5 }, uStaerke: { value: 2.4 }, uNacht: { value: st.nebel ? 1 : 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D tBild; uniform vec2 uPixel; uniform float uFokus; uniform float uStaerke; uniform float uNacht; varying vec2 vUv;
      void main(){
        float a = smoothstep(0.22, 0.62, abs(vUv.y - uFokus)) * uStaerke;
        vec3 c = texture2D(tBild, vUv).rgb * 0.2;
        for (int i = 0; i < 8; i++) {
          float w = float(i) * 0.7854 + 0.4;
          float r = mod(float(i), 2.0) < 0.5 ? 1.0 : 0.55;
          c += texture2D(tBild, vUv + vec2(cos(w), sin(w)) * uPixel * a * r).rgb * 0.1;
        }
        float grau = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(grau), c, 1.16);
        c *= mix(vec3(1.05, 1.0, 0.92), vec3(0.94, 0.98, 1.08), uNacht);
        c += vec3(0.05, 0.03, 0.0) * smoothstep(0.5, 1.4, grau) * (1.0 - uNacht);
        vec2 v = vUv - 0.5;
        c *= 1.0 - dot(v, v) * 0.55;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const nachG = new THREE.PlaneGeometry(2, 2);
  nachSzene.add(new THREE.Mesh(nachG, nach));
  entsorgen.push(nach, nachG);

  let beiBild: (() => void) | null = null;
  let an = true, zuletzt = performance.now(), anfrage = 0, neuMessen = false;
  const groesse = () => {
    // Der Canvas gehört allen Szenen gemeinsam: Maßgeblich ist, was der Renderer jetzt wirklich hat, nicht was diese Szene zuletzt
    // gesehen hat. Sonst malt eine aus dem Speicher geholte Szene nach einem Wechsel (zum Beispiel aus einem Duell zurück) in eine
    // Ecke des Canvas. Ist der Canvas noch nicht im Layout (Größe 0), wird nicht gemalt, statt eine Ersatzgröße zu nehmen.
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    const bw = Math.floor(w * pr), bh = Math.floor(h * pr);
    if (renderer.getPixelRatio() !== pr) renderer.setPixelRatio(pr);
    if (canvas.width !== bw || canvas.height !== bh) renderer.setSize(w, h, false);
    if (Math.abs(kamera.aspect - w / h) > 1e-6 || neuMessen) {
      neuMessen = false;
      kamera.aspect = w / h;
      kamera.updateProjectionMatrix();
      messeAbdruck();
    }
    if (fein && (!ziel || ziel.width !== bw || ziel.height !== bh)) {
      ziel?.dispose();
      ziel = new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType, samples: 4 });
      nach.uniforms.tBild.value = ziel.texture;
      nach.uniforms.uPixel.value.set(1 / w, 1 / h);
    }
    return true;
  };
  const v = new THREE.Vector3();
  const bild = () => {
    if (!an) return;
    anfrage = requestAnimationFrame(bild);
    const jetzt = performance.now(), dt = Math.min(0.05, (jetzt - zuletzt) / 1000);
    zuletzt = jetzt;
    if (!groesse()) return;   // noch kein Layout: nächstes Bild
    // Die Figur steht, wo die Lauflogik sie hat; sie dreht sich in Laufrichtung
    const l = lageFn();
    const dx = l.x - halter.position.x, dz = l.y - halter.position.z;
    if (Math.hypot(dx, dz) > 3) blick.set(klemmX(l.x), 0, klemmZ(l.y));
    else if (Math.hypot(dx, dz) > 0.0005) {
      let d = Math.atan2(dx, dz) - winkel;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      winkel += d * Math.min(1, dt * 14);
      figur.rotation.y = winkel;
    }
    halter.position.set(l.x, 0, l.y);
    const neu = l.bewegt ? "lauf" : "idle";
    if (neu !== art) { bewegeAvatar(figur, neu); art = neu; }
    if (!grundmass || Math.abs(figur.scale.x - grundmass) > 0.001) grundmass = figur.scale.x;
    figur.scale.y = grundmass * (l.schleicht ? 0.8 : 1);   // geduckt beim Schleichen
    tickAvatare();
    // Leute schreiten zu ihrem Ziel (langsam, ohne Sprung); weit weg: gleich dort
    for (const l of leuteNach.values()) {
      const dx = l.x - l.g.position.x, dz = l.z - l.g.position.z;
      const lang = Math.hypot(dx, dz);
      let geht = false;
      if (lang > 3 || opts.ruhig) { l.g.position.x = l.x; l.g.position.z = l.z; }
      else if (lang > 0.001) {
        // gleichmäßig wie die Spielfigur: feste Geschwindigkeit zum Ziel, dabei in Gehrichtung blicken und die Gehbewegung zeigen
        const schritt = Math.min(lang, (1000 / STREIF_MS) * 1.1 * dt);
        l.g.position.x += (dx / lang) * schritt; l.g.position.z += (dz / lang) * schritt;
        l.g.rotation.y = Math.atan2(dx, dz);
        geht = true;
      }
      const art = geht ? "lauf" : "idle";
      if (l.avatar && art !== l.art) { bewegeAvatar(l.g, art); l.art = art; }
    }
    if (!opts.ruhig) for (const g of leute) if (g.userData.wippt !== undefined) g.position.y = Math.sin(zeit.value * 1.8 + g.userData.wippt) * 0.025 + 0.025;
    const f = opts.ruhig ? 1 : 1 - Math.exp(-dt * 7);
    if (kameraArt !== "hinter") {
      blick.x += (klemmX(halter.position.x) - blick.x) * f;
      blick.z += (klemmZ(halter.position.z) - blick.z) * f;
    }
    if (kameraArt === "hinter") {
      // Folgekamera: Läuft die Figur im Wesentlichen von der Kamera weg, schwenkt die Kamera sacht hinter sie (nicht beim Drehen von Hand,
      // nicht beim Seitwärts- oder Rückwärtsgehen: sonst kreist die Kamera mit). Die Tasten gehen relativ zur Kamera, die Richtung bleibt stabil.
      if (kameraDreh === 0 && l.bewegt) {
        let dw = winkel + Math.PI - kameraYaw;
        dw = Math.atan2(Math.sin(dw), Math.cos(dw));
        if (Math.abs(dw) < 1.75) kameraYaw += dw * Math.min(1, dt * 1.3);
      }
      kameraYaw += kameraDreh * dt * 1.9;
      const ax = Math.max(0, Math.min(k.breite, halter.position.x)), az = Math.max(0, Math.min(k.hoehe, halter.position.z));
      blick.x += (ax - blick.x) * f; blick.z += (az - blick.z) * f;
      kamera.position.set(blick.x + Math.sin(kameraYaw) * 8.2, 5.2, blick.z + Math.cos(kameraYaw) * 8.2);
      kamera.lookAt(blick.x, 1.25, blick.z);
    } else {
      kamera.position.copy(blick).add(VERSATZ);
      kamera.lookAt(blick.x, 0.7, blick.z);
    }
    kamera.updateMatrixWorld();
    sonne.target.position.copy(blick);
    sonne.position.set(blick.x - 11, 16, blick.z + 9);
    if (wald.schwaden.length) {   // Nebel treibt langsam nach Osten und wickelt am Rand um; die Mondbahnen atmen
      for (let i = 0; i < wald.schwaden.length; i++) { const s = wald.schwaden[i]; s.position.x += dt * (0.12 + (i % 5) * 0.03); if (s.position.x > k.breite + 4) s.position.x = -4; s.position.y = 0.5 + Math.sin(zeit.value * 0.3 + i) * 0.25; }
      for (const b of wald.strahlen) (b.m.material as THREE.MeshBasicMaterial).opacity = b.basis * (0.65 + 0.35 * Math.sin(zeit.value * 0.5 + b.t0));
    }
    if (fackelLicht) {   // Die Fackel brennt nachts hell (am Tag kaum zu sehen) und flackert
      const flackern = 1 + 0.16 * Math.sin(zeit.value * 13) + 0.1 * Math.sin(zeit.value * 21.7);
      fackelLicht.intensity = fackelLicht.userData.an ? (3 + 17 * nachtGrad) * flackern : 0;
    }
    if (lager && !opts.ruhig) {   // Flackern des Feuers
      const f = 1 + 0.18 * Math.sin(zeit.value * 11) + 0.1 * Math.sin(zeit.value * 17.3);
      lager.flamme.scale.set(1, f, 1); lager.kern.scale.set(1, 1 / f * 1.05, 1); lager.licht.intensity = 6 + 2.2 * f;
    }
    if (!opts.ruhig) zeit.value += dt;
    // Durchsicht um die Figur: Bildschirmort und Tiefe der Figur (Brusthöhe)
    v.set(halter.position.x, 0.7, halter.position.z).project(kamera);
    sicht.ort.value.set((v.x + 1) / 2 * canvas.width, (v.y + 1) / 2 * canvas.height, (v.z + 1) / 2);
    sicht.r.value = canvas.height * (kameraArt === "hinter" ? 0.12 : 0.085);
    if (fein && ziel) {
      nach.uniforms.uFokus.value = (v.y + 1) / 2;
      renderer.setRenderTarget(ziel);
      renderer.render(szene, kamera);
      renderer.setRenderTarget(null);
      renderer.render(nachSzene, nachKamera);
    } else renderer.render(szene, kamera);
    beiBild?.();
  };
  bild();

  const strahl = new THREE.Raycaster();
  const ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const punkt = new THREE.Vector3();
  return {
    aufSchirm(x, y, hoehe = 0) {
      v.set(x, hoehe, y).project(kamera);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const abstand = kamera.position.distanceTo(punkt.set(x, hoehe, y));
      const feld = h / (2 * Math.tan((kamera.fov * Math.PI) / 360) * abstand);
      return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, feld, sichtbar: v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.25 };
    },
    punktBei(cx, cy) {
      const r = canvas.getBoundingClientRect();
      strahl.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), kamera);
      strahl.far = Infinity;
      const p = strahl.ray.intersectPlane(ebene, new THREE.Vector3());
      return p && p.x >= 0 && p.z >= 0 && p.x < k.breite && p.z < k.hoehe ? [p.x, p.z] : null;
    },
    verdeckt(x, y) {
      punkt.set(x, 0.6, y);
      const richtung = punkt.clone().sub(kamera.position);
      const weite = richtung.length();
      strahl.set(kamera.position, richtung.normalize());
      strahl.far = weite - 0.4;
      // Felswände: entlang der Sichtlinie prüfen, ob das Gelände höher ist als der Strahl
      for (let t = 0.5; t < 7; t += 0.5) if (felsHoehe(x - richtung.x * t, y - richtung.z * t) > 0.6 - richtung.y * t + 0.15) return true;
      return strahl.intersectObjects(hindernisse, false).length > 0;
    },
    durchsicht: () => sicht.r.value / pr,
    setzeKamera(a) { const neu: KameraArt = innen ? "schraeg" : a; if (neu === kameraArt) return; kameraArt = neu; waehleKamera(); neuMessen = true; },
    dreheKamera(r) { kameraDreh = r; },
    kameraWinkel: () => (kameraArt === "hinter" ? kameraYaw : 0),
    beiBild(cb) { beiBild = cb; },
    bindeLage(f) { lageFn = f; },
    setzeLeute(personen) {
      for (const p of personen) { const l = leuteNach.get(p.id); if (l) { l.x = p.p[0] + 0.5; l.z = p.p[1] + 0.5; } }
    },
    setzeFigur(a) {
      if (!a || JSON.stringify(a) === JSON.stringify(figurAvatar)) return;
      figurAvatar = a;
      halter.remove(figur);
      beendeAvatar(figur);
      entsorge(figur);
      figur = baueFigur(a);
      figur.rotation.y = winkel;
      halter.add(figur);
      art = null; grundmass = 0;
    },
    pause() {
      an = false;
      cancelAnimationFrame(anfrage);
    },
    setzeNacht(g) { setzeNachtIntern(g); },
    setzeFackel(an) {
      if (an && !fackelLicht && !innen) {
        fackelLicht = new THREE.PointLight(0xffa550, 0, 8, 1.3);
        fackelLicht.position.set(0.15, 1.35, 0.1);
        halter.add(fackelLicht);
      }
      if (fackelLicht) fackelLicht.userData.an = an;
    },
    setzeLager(p) {
      if (lager) { szene.remove(lager.gruppe); for (const e of lager.frei) e.dispose(); lager = null; }
      if (!p || innen) return;
      const frei: { dispose(): void }[] = [], gruppe = new THREE.Group();
      const stoff = (c: number, rau = 0.9) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: rau }); frei.push(m); return m; };
      const geo = <T extends THREE.BufferGeometry>(g: T) => { frei.push(g); return g; };
      const teil = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
        const me = new THREE.Mesh(geo(g), m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); me.castShadow = fein; me.receiveShadow = fein; gruppe.add(me); return me;
      };
      // Bettrolle: Decke, gerollter Wulst am Fußende, Kissen
      const decke = stoff(0x2f6a8a), rand = stoff(0x4a8fb2), holz = stoff(0x7a5230), kissen = stoff(0xf0e6d0, 0.7);
      teil(new THREE.BoxGeometry(0.55, 0.1, 0.95), decke, -0.3, 0.07, 0.05);
      teil(new THREE.BoxGeometry(0.57, 0.03, 0.2), rand, -0.3, 0.125, 0.3);
      teil(new THREE.CylinderGeometry(0.09, 0.09, 0.57, 12), stoff(0x6b4a2b), -0.3, 0.1, -0.5, 0, 0, Math.PI / 2);
      teil(new THREE.BoxGeometry(0.4, 0.09, 0.22), kissen, -0.3, 0.16, 0.34);
      // Feuerstelle: Steinkranz, Scheite
      const stein = stoff(0x8e939c, 0.95);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; teil(new THREE.DodecahedronGeometry(0.075, 0), stein, 0.45 + Math.cos(a) * 0.2, 0.06, 0.1 + Math.sin(a) * 0.2); }
      teil(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8), holz, 0.45, 0.07, 0.1, 0, 0.7, Math.PI / 2);
      teil(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8), holz, 0.45, 0.07, 0.1, 0, -0.7, Math.PI / 2);
      // Flamme (leuchtet, wirft kein Schatten) und warmes Licht
      const flammeMat = new THREE.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: 0.92, fog: false }); frei.push(flammeMat);
      const flamme = new THREE.Mesh(geo(new THREE.ConeGeometry(0.11, 0.34, 10)), flammeMat);
      flamme.position.set(0.45, 0.27, 0.1);
      const kern = new THREE.Mesh(geo(new THREE.ConeGeometry(0.06, 0.2, 8)), (() => { const m = new THREE.MeshBasicMaterial({ color: 0xffe98a, fog: false }); frei.push(m); return m; })());
      kern.position.set(0.45, 0.2, 0.1);
      gruppe.add(flamme, kern);
      const licht = new THREE.PointLight(0xff9a40, 7, 6, 1.5);
      licht.position.set(0.45, 0.5, 0.1);
      gruppe.add(licht);
      gruppe.position.set(p[0] + 0.5, 0, p[1] + 0.5);
      szene.add(gruppe);
      lager = { gruppe, frei, flamme, kern, licht };
    },
    weiter() {
      // Belichtung und Filter gehören dem gemeinsamen Renderer: jede Szene setzt ihre eigenen Werte wieder
      renderer.toneMappingExposure = 1.08 + (0.85 - 1.08) * nachtGrad;
      canvas.style.filter = nachtGrad > 0.02 ? `saturate(${(1 - 0.58 * nachtGrad).toFixed(2)}) contrast(${(1 + 0.05 * nachtGrad).toFixed(2)})` : "";
      if (an) return;
      an = true;
      zuletzt = performance.now();
      neuMessen = true;   // der Canvas kann inzwischen woanders hängen oder eine andere Größe haben
      bild();
    },
    verwerfen() {
      an = false;
      cancelAnimationFrame(anfrage);
      beendeAvatar(figur);
      for (const g of leute) beendeAvatar(g);
      if (lager) for (const e of lager.frei) e.dispose();
      for (const e of entsorgen) e.dispose();
      ziel?.dispose();
    },
  };
}

// ── Bühne und Szenen-Speicher ─────────────────────────────────────────────────
// Ortswechsel (ins Haus und wieder heraus, in die Nachbarregion) baute früher Renderer, Shader und die ganze Welt neu.
// Jetzt gibt es einen Canvas mit einem WebGL-Kontext; die zuletzt gebauten Szenen bleiben angehalten im Speicher.
// Wer aus einem Haus kommt, sieht die Straße sofort wieder, und neue Szenen finden ihre Shader schon übersetzt.
let buehne: Buehne | null = null;
const SZENEN = new Map<string, Promise<Welt3DSzene>>();   // Einfügereihenfolge = zuletzt benutzt
const MAX_SZENEN = 3;

function verwerfeSzenen() {
  for (const p of SZENEN.values()) p.then(s => s.verwerfen()).catch(() => { /* nie fertig geworden */ });
  SZENEN.clear();
}

/** Alles freigeben (beim Verlassen der Welt-Ansicht und bei Wechsel der Detailstufe) */
export function verwerfeBuehne() {
  verwerfeSzenen();
  if (buehne) {
    buehne.renderer.dispose();
    buehne.canvas.remove();
    buehne = null;
  }
}

function neueBuehne(detail: Detail): Buehne {
  const canvas = document.createElement("canvas");
  canvas.className = "absolute inset-0 h-full w-full";
  canvas.style.cursor = "pointer";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: detail !== 1, powerPreference: "high-performance" });
  return { canvas, renderer, detail };
}

/** Szene für diesen Ort: aus dem Speicher (sofort) oder neu gebaut. `host` nimmt den gemeinsamen Canvas auf. */
export function holeSzene(host: HTMLElement, ort: string, k: RegionKarte, opts: Parameters<typeof baueSzene>[3]): Promise<Welt3DSzene> {
  if (!buehne || buehne.detail !== opts.detail) {
    verwerfeBuehne();
    buehne = neueBuehne(opts.detail);
  }
  const b = buehne;
  host.appendChild(b.canvas);
  // Der Schlüssel kennt die Leute, aber nicht ihre Plätze: Wer nur ein Stück weitergeht, baut die Welt nicht neu
  const key = `${ort}|${opts.saat ?? ""}|${opts.ruhig ? 1 : 0}|${opts.personen.map(p => `${p.id}:${typeof p.figur === "string" ? p.figur : "m"}`).join(",")}`;
  const da = SZENEN.get(key);
  if (da) {
    SZENEN.delete(key);
    SZENEN.set(key, da);
    return da.then(s => { s.bindeLage(opts.lage); s.setzeFigur(opts.avatar); s.setzeLeute(opts.personen); s.weiter(); return s; });
  }
  const neu = baueSzene(b, ort, k, opts);
  SZENEN.set(key, neu);
  neu.catch(() => { if (SZENEN.get(key) === neu) SZENEN.delete(key); });
  while (SZENEN.size > MAX_SZENEN) {
    const [altKey, alt] = SZENEN.entries().next().value!;
    if (altKey === key) break;
    SZENEN.delete(altKey);
    alt.then(s => s.verwerfen()).catch(() => { /* nie fertig geworden */ });
  }
  return neu;
}

/** Nur für Tests und Werkzeuge: steht auf jedem begehbaren Feld wirklich nichts Hohes? */
export const stehtFrei = (k: RegionKarte, p: Punkt) => begehbar(k, p);
