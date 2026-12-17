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
import { istFinster } from "@/lib/bestiarium/licht";
import { entsorge } from "@/components/gebaeude/szene";
import { begehbar, regionVon, zufallAus, type Punkt, type RegionKarte } from "@/lib/bestiarium/welt";
import { BIOTOP, rausch, type BiotopArt } from "@/lib/bestiarium/umland";
import { amPflaster, himmelLand, himmelLuft, maleBoden3D, saatZahl } from "../umlandBild";
import { PLATZ, WAND, WEG, ZELLE, freieStrecke, schiebeHeraus, type FreiEbene } from "@/lib/gebaeude/frei";
import type { WaldArt } from "@/components/gebaeude/frei/pilzwald";
import type { Landschaft } from "@/components/gebaeude/frei/welt";
import type { HoehlenLicht, HoehlenTeil } from "@/components/gebaeude/frei/hoehlenwelt";
import { baueFerne } from "./ferne";
import { faerbe, streifenFuer } from "./fassung";
import { baueTreiben } from "./treiben";
import { baueMaler, type Bildton, type Guete, type Maler } from "@/components/gebaeude/frei/malfilter";
import { DURCHSICHT, durchsicht, durchsichtFuer } from "@/components/gebaeude/frei/durchsicht";
import { FASSUNGEN } from "@/components/gebaeude/frei/modelle";
import { DREHEN, SICHTFELD, neueSchulter, schwenkeHinter, stelleDraufsicht, stelleSchulter, zieheSchulter, zoomeSchulter } from "@/components/gebaeude/frei/schulter";

export const MODELL_URL = "/modelle/bestiarium/bestiarium.glb";
import type { Lage } from "../lauf";
import { webglDa, type Detail } from "./leicht";
import { handwerkTeile } from "./handwerk3d";
import { japanTeile } from "./japan3d";
import { FARBE, kulturDach, kulturHaus, kulturName, kulturTeile, type KulturBau } from "./kultur3d";
import type { Versteck3D } from "@/lib/bestiarium/mimik";
import { baueNexus, type Nexus } from "./nexus";

export { webglDa };
export type { Detail, Lage };

type Teile = Map<string, THREE.BufferGeometry>;
let teile: Promise<Teile> | null = null;

/** Spielart des Pilzwalds je Wald, nahe am Pilzwald des TaskCrawlers: Riesenpilze (nicht im Düsterwald) und Lichtbahnen; Himmel, Wasser und Brücken hat das Bestiarium selbst */
const WALD_ART: Record<string, WaldArt> = {
  forest: { pilze: true, steine: false, himmel: false, wasser: false, bahnen: false, pfade: true, glueh: 320, baeume: 0.34 },
  dark_forest: { pilze: false, steine: false, himmel: false, wasser: false, bahnen: false, pfade: true, glueh: 140, baeume: 0.5, hell: 0.7 },
  mythic_forest: { pilze: true, steine: false, himmel: false, wasser: false, bahnen: false, pfade: true, glueh: 320, baeume: 0.36, hell: 0.72 },
};
/** Die Karte des Bestiariums als Ebene des TaskCrawlers: Wald (T, D) wird Wand, Pfade Weg, Wasser Bachfeld. Breiter als hoch (tiefen() rechnet quadratisch) */
function waldEbene(k: RegionKarte): FreiEbene {
  const b = Math.max(k.breite, k.hoehe), h = k.hoehe;
  const art = new Uint8Array(b * h).fill(WAND), wasser = new Uint8Array(b * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < k.breite; x++) {
    const c = k.raster[y]?.[x] ?? "T";
    if ("TD".includes(c)) continue;
    art[y * b + x] = ",b".includes(c) ? WEG : PLATZ;   // »:« ist der dunkle Boden des Alten Walds, kein Weg
    if (c === "~") wasser[y * b + x] = 1;
  }
  const start = (k.start ?? [0, 0]) as [number, number];
  return { b, h, art, wasser, start, ziel: start, raeume: [] } as unknown as FreiEbene;
}
/**
 * Höhlen und Minen als Ebene der Tropfsteinhöhle des TaskCrawlers (hoehlenwelt.ts): Fels (V) und der Wald am Eingang (T) werden Wand,
 * alles andere Gang, der unterirdische See Wasser. Das Tor der Höhle steht am Eingang der Karte.
 */
function hoehlenEbene(k: RegionKarte): FreiEbene {
  const e = waldEbene(k) as FreiEbene & { art: Uint8Array };
  for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) if ((k.raster[y]?.[x] ?? "V") === "V") e.art[y * e.b + x] = WAND;
  // Unterwelt: Wasser östlich von glut_ab ist ein Lavasee (hoehlenwelt.ts)
  if (k.glut_ab !== undefined && e.wasser) {
    const glut = new Uint8Array(e.b * e.h);
    const ab = k.glut_ab + (k.kern?.[0] ?? 0);   // glut_ab zählt in der Kernkarte; mit Umland ist sie verschoben
    for (let y = 0; y < k.hoehe; y++) for (let x = ab; x < k.breite; x++) if (e.wasser[y * e.b + x]) glut[y * e.b + x] = 1;
    (e as FreiEbene & { glut?: Uint8Array }).glut = glut;
  }
  // Unterwelt: drei Reiche nach Spalten (griechisch, Hel, Hölle); zwischen hel_ab und glut_ab ist Wasser gefroren
  if (k.hel_ab !== undefined && k.glut_ab !== undefined) {
    const kx = k.kern?.[0] ?? 0, helAb = k.hel_ab + kx, glutAb = k.glut_ab + kx;
    (e as FreiEbene & { reiche?: [number, number] }).reiche = [helAb, glutAb];
    if (e.wasser) {
      const eis = new Uint8Array(e.b * e.h);
      for (let y = 0; y < k.hoehe; y++) for (let x = helAb; x < glutAb; x++) if (e.wasser[y * e.b + x]) eis[y * e.b + x] = 1;
      (e as FreiEbene & { eis?: Uint8Array }).eis = eis;
    }
  }
  return e;
}
/** Das Bergwerk der Karte mit den Teilen der Tropfsteinhöhle (Meter, 1 Feld = ZELLE): Gleise, Loren, Grubenlampen, Erzhaufen */
function bergwerk(k: RegionKarte, setze: HoehlenTeil, lichter: HoehlenLicht[]) {
  const Z = ZELLE, mitte = (x: number, y: number): [number, number] => [(x + 0.5) * Z, (y + 0.5) * Z];
  const gleis = new Set((k.gleise ?? []).map(([x, y]) => `${x},${y}`));
  const waag = (x: number, y: number) => gleis.has(`${x + 1},${y}`) || gleis.has(`${x - 1},${y}`);
  const senk = (x: number, y: number) => gleis.has(`${x},${y + 1}`) || gleis.has(`${x},${y - 1}`);
  // ein Gleisstück ist 2,8 m lang (zwei Felder): halb so lang je Feld, an Kreuzungen in beide Richtungen
  const stueck = new THREE.Vector3(0.5, 1, 1);
  for (const [x, y] of k.gleise ?? []) {
    const [mx, mz] = mitte(x, y);
    if (waag(x, y) || !senk(x, y)) setze("gleis1", mx, mz, 0, stueck, 0);
    if (senk(x, y)) setze("gleis1", mx, mz, Math.PI / 2, stueck, 0);
  }
  for (const o of k.objekte) {
    const [mx, mz] = mitte(o.x, o.y);
    // Lore: längs ihres Gleises, ihr eigenes Gleisstück knapp über dem gelegten (sonst flimmern die beiden)
    if (o.art === "lore") setze("lore1", mx, mz, senk(o.x, o.y) && !waag(o.x, o.y) ? Math.PI / 2 : 0, 1, 0.012);
    else if (o.art === "grubenlampe") {
      setze("laterne2", mx, mz, 0, 1);
      lichter.push({ p: new THREE.Vector3(mx, 1.8, mz), f: 0xffa050, staerke: 8 });
    } else if (o.art === "erzhaufen") {
      setze("geroell1", mx, mz, (o.x * 7 + o.y) % 6, 0.9);
      setze("quarz1", mx + 0.3, mz - 0.2, (o.x + o.y) % 6, 0.8);
      setze("kristallchen1", mx - 0.35, mz + 0.15, o.x % 6, 1.1);
      lichter.push({ p: new THREE.Vector3(mx, 0.8, mz), f: 0xa080f0, staerke: 3 });
    }
  }
}
/** Durchsicht des TaskCrawlers in Metern (durchsicht.ts); hier umgerechnet in Felder und nach der Szene wieder zurückgestellt */
const DS_RADIUS = DURCHSICHT.uDsRadius.value, DS_HOEHE = DURCHSICHT.uDsHoehe.value;
/** Spielfigur und Leute: kleiner als im TaskCrawler, damit Häuser, Bäume und Portal neben ihnen groß wirken (Welt3D.tsx misst damit Marken) */
export const FIGUR_MASS = 0.7;
/** Modelle der Gebietsbauten (gebietsbau): ducken sich wie Häuser, ihre Fenster leuchten abends */
const EIGENBAU = /^(wueste_turm|meer_leuchtturm|meer_mast|eis_iglu|eis_haus|himmel_turm|himmel_haus|regen_tempel)$/;
/** Kamera tiefer als im TaskCrawler: Ziel über dem Kopf (m), Neigung über der Schulter (Bogenmaß), Draufsicht (Höhe, Hang; schulter.ts) */
/** Kameraabstand über der Schulter (m); Mausrad zoomt von hier aus */
const ABSTAND = 9;
const KOPF_M = 2.1 * FIGUR_MASS, SCHULTER_NEIGUNG = 0.22, DRAUF_HOEHE = 2.8 * 6.5 / ABSTAND /* die Draufsicht bleibt so hoch wie bisher */, DRAUF_HANG = 0.8;
function durchsichtZurueck() {
  DURCHSICHT.uDsAn.value = 0;
  DURCHSICHT.uDsStrahl.value = 0;
  DURCHSICHT.uDsRadius.value = DS_RADIUS;
  DURCHSICHT.uDsHoehe.value = DS_HOEHE;
}
const saatVon = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 9973; };
/** Lichtbahnen je Wald: Farbe und Stärke (der Mythische Wald hat seine Mondstrahlen) */
const WALD_BAHN: Record<string, [number, number]> = { forest: [0xffe2a0, 0.1], dark_forest: [0xb4e4cc, 0.07], village: [0xffe8b4, 0.07], waters: [0xfff0c0, 0.06], castle: [0xffe2a0, 0.06], mythic_forest: [0xc8b8ff, 0.07] };
/** Baukasten der Weltenwerkstatt (Pilzwald aus dem TaskCrawler): uralte Bäume, Riesenpilze, Farne; Namen mit Vorsatz »pw« */
const PILZ_URL = "/modelle/welten/pilzwald.glb";
let pilzDa = false;
/** Baukasten der Wälder des TaskCrawlers (scripts/welten/baue.py): Laubbäume, Tannen, Büsche, Felsen, Stümpfe; Namen mit Vorsatz »tc«, Farbe je Teil */
const TC_URL = "/modelle/welten/welten.glb";
let tcDa = false;
/** dazu Birken, Trauerweiden, tote Bäume und Schilf im selben Stil (scripts/welten/baue_bestiarium.py) */
const NATUR_URL = "/modelle/welten/bestiarium_natur.glb";
const NATUR = { birke: 2, weide: 2, totbaum: 2, schilf: 2 } as const;
const TC_ARTEN = { ...FASSUNGEN, ...NATUR };
let naturDa = false;
/** Häuser im Stil des TaskCrawlers, Maße wie dort (Weltenwerkstatt blender/dorf.py → dorf.glb): Fachwerkhäuser der Stadt, Dorfhäuser, Markisen; Vorsatz »df« */
const DORF_URL = "/modelle/welten/dorf.glb";
/** Tiefe der Dorfhäuser in Metern (dorf.py, T_DORF): Ihre Vorderseite steht an der Vorderkante des Hausblocks */
let dorfDa = false;
/** Bauformen der Kulturdörfer im selben Stil (Weltenwerkstatt blender/kulturdorf.py → kulturdorf.glb): Rundhaus, Tipi, Hofhaus, Minka …; Vorsatz »kd« */
const KULTUR_URL = "/modelle/welten/kulturdorf.glb";
let kulturDa = false;
/** Teleportstein nach dem 2D-Bild (Weltenwerkstatt blender/portal.py → portal.glb, Meter): Sockel, Runenring, Becken, fünf Pfeiler; Vorsatz »pt« */
const PORTAL_URL = "/modelle/bestiarium/portal.glb";
let portalDa = false;

export function ladeTeile(): Promise<Teile> {
  if (teile) return teile;
  const draco = new DRACOLoader();
  draco.setDecoderPath("/draco/");
  const lader = new GLTFLoader();
  lader.setDRACOLoader(draco);
  teile = lader.loadAsync(MODELL_URL).then(async gltf => {
    const m: Teile = new Map();
    // Ohne den Pilzwald-Baukasten bleibt der Wald, wie er war
    try {
      const pw = await lader.loadAsync(PILZ_URL);
      pw.scene.updateMatrixWorld(true);
      pw.scene.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || /^(portalbecken|steinbruecke|kristallsockel|menhir|saeule)/.test(o.name)) return;
        const g = mesh.geometry.clone();
        g.applyMatrix4(mesh.matrixWorld);
        m.set(`pw${o.name}`, g);
      });
      pilzDa = m.has("pwuraltbaum1_stamm");
    } catch { pilzDa = false; }
    try {
      const tc = await lader.loadAsync(TC_URL);
      tc.scene.updateMatrixWorld(true);
      tc.scene.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const g = mesh.geometry.clone();
        g.applyMatrix4(mesh.matrixWorld);
        g.computeVertexNormals();
        m.set(`tc${o.name}`, g);
      });
      tcDa = m.has("tclaubbaum1_stamm");
      const na = await lader.loadAsync(NATUR_URL);
      na.scene.updateMatrixWorld(true);
      na.scene.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const g = mesh.geometry.clone();
        g.applyMatrix4(mesh.matrixWorld);
        g.computeVertexNormals();
        m.set(`tc${o.name}`, g);
      });
      naturDa = m.has("tcbirke1_stamm");
    } catch { naturDa = false; }
    try {
      const df = await lader.loadAsync(DORF_URL);
      df.scene.updateMatrixWorld(true);
      df.scene.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const g = mesh.geometry.clone();
        g.applyMatrix4(mesh.matrixWorld);
        if (!g.attributes.normal) g.computeVertexNormals();
        m.set(`df${o.name}`, g);
      });
      dorfDa = m.has("dffw320_wand");
    } catch { dorfDa = false; }
    try {
      const kd = await lader.loadAsync(KULTUR_URL);
      kd.scene.updateMatrixWorld(true);
      kd.scene.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const g = mesh.geometry.clone();
        g.applyMatrix4(mesh.matrixWorld);
        if (!g.attributes.normal) g.computeVertexNormals();
        m.set(`kd${o.name}`, g);
      });
      kulturDa = m.has("kdrundhaus1_putz");
    } catch { kulturDa = false; }
    try {
      const pt = await lader.loadAsync(PORTAL_URL);
      pt.scene.updateMatrixWorld(true);
      pt.scene.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const g = mesh.geometry.clone();
        g.applyMatrix4(mesh.matrixWorld);
        if (!g.attributes.normal) g.computeVertexNormals();
        m.set(`pt${o.name}`, g);
      });
      portalDa = m.has("ptportal1_ding");
    } catch { portalDa = false; }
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
const KRONE: Record<string, number> = { eiche: 0x4fae4a, linde: 0x72c452, birke: 0xb9dc52, tanne: 0x2f8d5c, dunkeltanne: 0x1f6450, dunkel: 0x2c7453, kirsche: 0xf5a0c8, herbst: 0xf2a434, weide: 0xa2d05c, silber: 0xaee4d4, palme: 0x7ccf4a, dschungel: 0x2fb35c, wolke: 0xf0f0ff, busch: 0x5ab44a, buschdunkel: 0x2a6a4c };
/** Buschfarbe der kahlen Landschaften (statt Grün) */
const BUSCH_REGION: Record<string, number> = { desert: 0xb09a58, ice: 0xdcecf6, sky: 0xf2f2ff, sea: 0x7ccf4a };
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
  desert: [{ tot: 2, palme: 3, kaktus: 3 }, {}],
  sea: [{ palme: 6, linde: 1, weide: 1 }, {}],
  ice: [{ tanne: 6, dunkeltanne: 1, birke: 1 }, {}],
  sky: [{ wolke: 5, silber: 3 }, {}],
  rainforest: [{}, { dschungel: 6, linde: 3, dunkel: 2, weide: 1 }],
};
const DUNKEL_AB: Record<string, number> = { forest: 30, dark_forest: 0, graveyard: 0, moor: 26, rainforest: 0 };

interface Stimmung {
  himmel: number; boden: number; hemi: number; sonne: number; staerke: number; nebel?: [number, number, number]; grund: number;
  /** Bildton im Malfilter des TaskCrawlers (Vorgabe: kühle Schatten, warmes Licht wie im Pilzwald) */
  bild?: Bildton;
  /** Belichtung im Malfilter (Vorgabe BELICHTUNG) */
  bel?: number;
}
/** Bildton wie im Pilzwald des TaskCrawlers */
const BILD_WALD: Bildton = { schatten: [0.9, 0.98, 1.1], licht: [1.08, 1.03, 0.9], leuchten: 0.75, schwelle: 1.1 };
/** Belichtung im Malfilter: wie bisher die Filmkurve von three.js mit 1,08 (die Näherung im Malfilter entspricht ihr) */
const BELICHTUNG = 1.08;
/** Stil der 3D-Ansicht (Malfilter): Tuschekanten 0 bis 1, Luftperspektive ab/bis in Weltmaß und größte Stärke */
/** ein Gebäude draußen: Grundriss und seine Instanzen (für das Ducken, wenn es die Figur verdeckt) */
interface Gebaeude3D { kasten: THREE.Box3; stuecke: [THREE.InstancedMesh, number, THREE.Matrix4, boolean][]; flach: number }

/** ob die Strecke a → b am Boden am Grundriss vorbeiführt; wer schon darin steht (Torbogen), zählt als frei */
function streckeFrei({ min, max }: THREE.Box3, ax: number, az: number, bx: number, bz: number, rand: number): boolean {
  let ein = 0, aus = 1, drin = true;
  for (const [a, d, u, o] of [[ax, bx - ax, min.x - rand, max.x + rand], [az, bz - az, min.z - rand, max.z + rand]]) {
    if (a < u || a > o) drin = false;
    if (Math.abs(d) < 1e-6) { if (a < u || a > o) return true; continue; }
    const t0 = (u - a) / d, t1 = (o - a) / d;
    ein = Math.max(ein, Math.min(t0, t1)); aus = Math.min(aus, Math.max(t0, t1));
  }
  return drin || ein > aus;
}

/** Nacht: hell genug, um Wege zu erkennen (Himmelslicht, Mond, Abdunkeln, Entfärben) und die Farben der Ferne */
const NACHT = { hemi: 1.0, mond: 0.75, dunkler: 0.06, farblos: 0.4, ferne: 0x2a3458, dunst: 0x26304e };
const STIL = { tusche: 0.15, pinsel: 0, dunstAb: 14, dunstBis: 70, dunst: 0.7 };
/** Helle Weiten (Sand, Schnee, Wolken, Meer): dort bleicht der Dunst die Ferne sonst bis zur Unkenntlichkeit */
const HELL = /^(desert|sea|ice|sky)$/;
const STIMMUNG: Record<string, Stimmung> = {
  tag: { himmel: 0xd6e9ff, boden: 0xcfae7c, hemi: 1.2, sonne: 0xffe6b8, staerke: 2.9, grund: 0x4f8f45 },
  // Mythischer Wald: blaue Dämmerung wie ein Nachtelfenwald: kühles Mondlicht, violetter Dunst, kein Sonnenschein
  mythic_forest: { himmel: 0x4a4fb0, boden: 0x182238, hemi: 0.85, sonne: 0xa8bcff, staerke: 1.15, nebel: [0x20266a, 7, 28], grund: 0x0c1130 },
  moor: { himmel: 0xc4d4c8, boden: 0x5a6a48, hemi: 1.0, sonne: 0xe8e4c0, staerke: 1.6, nebel: [0x7c9080, 16, 40], grund: 0x35483a },
  // Wald wie der Pilzwald im TaskCrawler: blaugrüne Luft, warmes Licht
  forest: { himmel: 0xa8d8d0, boden: 0xb09a68, hemi: 1.15, sonne: 0xffdc96, staerke: 3.0, nebel: [0x8cbcc0, 24, 62], grund: 0x4a6a30 },
  mountains: { himmel: 0xdcecff, boden: 0xb4aca4, hemi: 1.3, sonne: 0xfff2dc, staerke: 2.8, grund: 0x6c8c60 },
  // Wüste: heller, flimmernder Himmel, warmes hartes Licht, Hitzedunst am Horizont
  desert: { himmel: 0xf6e8c4, boden: 0xd8b888, hemi: 1.3, sonne: 0xfff0cc, staerke: 3.2, nebel: [0xf0dcb0, 30, 76], grund: 0xcfae78 },
  // Meer: klarer Himmel, Salzluft; Regenwald: dampfende grüne Luft; Eis: gleißend hell und kalt; Himmel: weiches Licht über den Wolken
  sea: { himmel: 0xbfe4ff, boden: 0xe8d6a0, hemi: 1.25, sonne: 0xfff4d8, staerke: 3.0, nebel: [0xcfe8f8, 34, 90], grund: 0x2a86c8 },
  rainforest: { himmel: 0x9cd8b8, boden: 0x3a6a38, hemi: 0.95, sonne: 0xf0f0b0, staerke: 1.8, nebel: [0x5c9c78, 14, 40], grund: 0x1c4a30 },
  ice: { himmel: 0xe4f0ff, boden: 0xe4ecf6, hemi: 1.4, sonne: 0xf4f8ff, staerke: 2.6, nebel: [0xdce8f6, 26, 66], grund: 0xdce6f2 },
  sky: { himmel: 0x7a84c8, boden: 0xf0eefc, hemi: 1.5, sonne: 0xfffaf0, staerke: 2.4, nebel: [0x9aa4dc, 34, 96], grund: 0x262a5a },
  caves: { himmel: 0x8a7a9a, boden: 0x3a2c30, hemi: 0.85, sonne: 0xffc890, staerke: 1.3, nebel: [0x1a1420, 14, 38], grund: 0x120e16 },
  underworld: { himmel: 0x7a4a5a, boden: 0x3a1c1c, hemi: 0.8, sonne: 0xff9a60, staerke: 1.2, nebel: [0x240e12, 12, 34], grund: 0x160a0c },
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

/**
 * Ein Gebäude eines Kulturdorfs aus kulturdorf.glb (Meter, Tür nach Süden): Modell nach Form und Größe des Blocks, Wand, Dach und Stoff
 * in den Farben der Karte. Der Block (b × t Felder) ist ganz belegt, das Haus steht in seiner Mitte. Ohne Baukasten: null.
 */
function kulturdorfBau(o: KulturBau & { bogen?: boolean }, x: number, y: number): Platz[] | null {
  if (!kulturDa) return null;
  const b = o.b ?? 4, t = o.t ?? 3, mx = x + b / 2, mz = y + t / 2, s = 1 / ZELLE;
  const fb = (n: string | undefined, vorgabe: string) => FARBE[n ?? vorgabe] ?? FARBE[vorgabe];
  const dach = kulturDach(o);
  switch (o.typ) {
    case "rundhaus": return [{ modell: b <= 3 ? "kdrundhaus1" : "kdrundhaus2", x: mx, z: mz, s, farbe: dach, tuch: o.muster === "band" ? 0x2a2420 : FARBE.tuch, farben: { putz: fb(o.wand, "lehm") } }];
    case "speicher": return [{ modell: "kdspeicher1", x: mx, z: mz, s, farbe: dach, farben: { putz: fb(o.wand, "lehm") } }];
    case "stelzenhaus": return [{ modell: o.lang ? "kdstelzenhaus3" : b >= 5 ? "kdstelzenhaus2" : "kdstelzenhaus1", x: mx, z: mz, s, farbe: dach }];
    case "flachhaus": {
      const st = o.stock ?? 1, tief = t >= 4 && st >= 2;
      const name = st < 2 ? (o.bogen ? "flach113" : "flach103") : tief ? (o.bogen ? "flach214" : "flach204") : "flach203";
      const teppich = [FARBE.rot, FARBE.blau, FARBE.gruen, FARBE.gold][(x + y) % 4];
      const out: Platz[] = [{ modell: `kd${name}`, x: mx, z: mz, s, tuch: o.markise ? fb(o.markise, "rot") : teppich, farben: { putz: fb(o.wand, "sand") } }];
      // Stoffdach vor der Tür: Ursprung an der Hauswand (Haus 2,9 bzw. 4,2 m tief)
      if (o.markise) out.push({ modell: "kdflachmarkise1", x: mx, z: mz + (tief ? 4.2 : 2.9) / 2 / ZELLE, s, tuch: fb(o.markise, "rot") });
      return out;
    }
    case "moschee": return [{ modell: "kdmoschee1", x: mx, z: mz, s, farbe: fb(o.kuppel, "blau"), farben: { putz: fb(o.wand, "kalk") } }];
    case "tempelturm": return [{ modell: b >= 5 ? "kdtempel1" : "kdtempel2", x: mx, z: mz, s: Math.min(1, b / 4) / ZELLE, tuch: FARBE.orange, farben: { putz: fb(o.wand, "sand") } }];
    case "jurte": return [{ modell: b <= 3 ? "kdjurte1" : "kdjurte2", x: mx, z: mz, s, tuch: fb(o.tuch, "tuch") }];
    case "blockhaus": return [{ modell: b >= 5 ? "kdblockhaus2" : "kdblockhaus1", x: mx, z: mz, s, farbe: dach }];
    case "tipi": return [{ modell: b >= 4 ? "kdtipi2" : "kdtipi1", x: mx, z: mz, s, tuch: fb(o.muster, "tuch") }];
    case "langhaus": return [{ modell: b >= 8 ? "kdlanghaus2" : "kdlanghaus1", x: mx, z: mz, s, farbe: dach }];
    case "hofhaus": return [{ modell: t >= 4 ? "kdhofhaus1" : "kdhofhaus2", x: mx, z: mz, s, farbe: dach }];
    case "minka": return [{ modell: t >= 4 ? "kdminka1" : "kdminka2", x: mx, z: mz, s, farbe: DACH[o.dach ?? "schiefer"] ?? DACH.schiefer }];
    case "schrein": return [{ modell: b >= 5 ? "kdschrein1" : "kdschrein2", x: mx, z: mz, s, farbe: DACH.schiefer }];
    case "teehaus": return [{ modell: "kdteehaus1", x: mx, z: mz, s, farbe: DACH.stroh }];
    case "pagode": return [{ modell: "kdpagode1", x: mx, z: mz, s: Math.min(1, (b * ZELLE) / 5.2) / ZELLE, farbe: o.dach ? dach : DACH.schiefer }];
  }
  return null;
}

interface Platz {
  modell: string; x: number; z: number; y?: number; s?: number; sy?: number; r?: number; farbe?: number; /** eigene Farbe für Fahnen und Tücher */ tuch?: number;
  /** Farbe je Teil (Modelle aus dem TaskCrawler: Stamm, Krone, Schnee, Stein) */
  farben?: Record<string, number>;
  /** Breite je Teil (Anteil): schlankere Stämme bei gleicher Krone, wie im TaskCrawler */
  schmal?: Record<string, number>;
}
interface Innen { vorlage: string; boden: string; wand: string; raum: [number, number, number, number]; wand_deko: [string, number][]; boden_deko: [string, number, number][] }
type Bau = { art: string; x: number; y: number; typ?: string; b?: number; t?: number; stock?: number; dach?: string; giebel?: boolean; laden?: string[] };

/** iso: Bewuchs für die isometrische Ansicht: kleinere Bäume, an den Wegen lichter, weniger Büsche (sonst wirkt es von schräg oben eng) */
export function plaetze(ort: string, k: RegionKarte, detail: Detail, iso = false): Platz[] {
  const out: Platz[] = [];
  const rnd = zufallAus(ort + ":3d");
  const aus = <T>(l: T[]): T => l[Math.floor(rnd() * l.length)];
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
  // Im Wald (Region »forest«) stehen die Bäume im Maßstab des Pilzwalds aus dem TaskCrawler: uralte Riesen bilden das Dach, die übrigen Bäume wachsen mit
  const wald = false;   // (alte Bauweise mit einzelnen Pilzwald-Modellen; ersetzt durch waldLandschaft)
  const waldBau = pilzDa && region in WALD_ART;
  // Bäume im Verhältnis zur Figur wie im TaskCrawler: deutlich höher als die Figur, die Stämme gestreckt
  const MASS = waldBau ? 1.4 : 1.5, HOCH = 1.25;
  // Bäume, Büsche und Stümpfe aus dem Baukasten des TaskCrawlers (welten.glb) in den Farben des Gebiets: so hoch wie dort (Laubbäume 7–11 m,
  // die Kronen über der Kamera), die Stämme schlank. Maße in Metern, ein Feld ist 1,4 m.
  const tc = tcDa && !k.innen;
  const STAMM = [0x6b4a32, 0x7a5638, 0x5a4034, 0x80624a, 0x6a5148];
  const ton = (f: number, von = 0.85, breit = 0.3) => new THREE.Color(f).multiplyScalar(von + rnd() * breit).getHex();
  const KLEIN = iso ? 0.6 : 1;
  const tcSetze = (art: keyof typeof TC_ARTEN, x: number, zz: number, h: number, w: number, farben: Record<string, number>, schmal?: Record<string, number>) =>
    out.push({ modell: `tc${art}${1 + Math.floor(rnd() * TC_ARTEN[art])}`, x, z: zz, s: (w * KLEIN) / ZELLE, sy: h / w, r: rnd() * 6.28, farben, schmal });
  const tcBaum = (art: string, x: number, zz: number, gross: number) => {
    const krone = ton(KRONE[art] ?? KRONE.eiche, 0.9, 0.2);
    if (art === "tanne" || art === "dunkeltanne") {
      // am Weg junge Tannen (die Äste der großen reichen bis auf Kopfhöhe), dahinter hohe
      const h = gross === 0 ? 2.8 + rnd() * 1.8 : 6 + rnd() * 4;
      tcSetze("tanne", x, zz, h, h * 0.58 * (0.9 + rnd() * 0.2), { stamm: ton(aus(STAMM)), krone, schnee: region === "mountains" || region === "ice" ? 0xf4f8fc : ton(krone, 1.05, 0.1) });
      return;
    }
    if (art === "palme") {
      const h = 5 + rnd() * 2.6 + gross * 0.4, w = h * (0.8 + rnd() * 0.2);
      tcSetze("palme", x, zz, h, w, { stamm: ton(0x9a7446, 0.85, 0.3), krone }, { stamm: 0.6 });
      return;
    }
    if (art === "kaktus") {
      const h = 2 + rnd() * 1.6 + gross * 0.3;
      tcSetze("kaktus", x, zz, h, h, { krone: ton(0x4c9a58, 0.9, 0.2) });
      return;
    }
    if (naturDa && art === "tot") {
      const h = 4.5 + rnd() * 3 + gross * 0.6;
      tcSetze("totbaum", x, zz, h, h * 0.75, { stamm: ton(aus([0x6a6058, 0x5c5048, 0x7a6e62]), 0.8, 0.3) });
      return;
    }
    if (naturDa && art === "birke") {
      const h = 7 + rnd() * 3.5 + gross * 0.6;
      tcSetze("birke", x, zz, h, h * 0.5 * (0.9 + rnd() * 0.2), { stamm: ton(0xe4ded2, 0.95, 0.1), krone });
      return;
    }
    if (naturDa && art === "weide") {
      const h = 6 + rnd() * 2.5;
      tcSetze("weide", x, zz, h, h * (1.05 + rnd() * 0.2), { stamm: ton(aus(STAMM)), krone });
      return;
    }
    const h = (art === "weide" ? 6 : 7) + rnd() * 4 + gross * 0.6;
    const birke = art === "birke";
    tcSetze("laubbaum", x, zz, h, h * (birke ? 0.6 : art === "weide" ? 0.95 : 0.85) * (0.9 + rnd() * 0.2),
      { stamm: birke ? ton(0xd8d2c4, 0.95, 0.1) : ton(aus(STAMM)), krone }, { stamm: birke ? 0.4 : 0.5 });
  };
  const baum = (art: string, x: number, zz: number, gross: number) => {
    if (tc && (art !== "tot" || naturDa)) { tcBaum(art, x, zz, gross); return; }
    const s = (0.9 + rnd() * 0.3) * MASS * (iso ? 0.75 : 1), r = rnd() * 6.28;
    if (art === "tot") { out.push({ modell: gross > 1 ? "tot2" : "tot1", x, z: zz, s, sy: HOCH, r }); return; }
    if (art === "tanne" || art === "dunkeltanne") { out.push({ modell: `tanne${Math.min(3, gross + 1)}`, x, z: zz, s, sy: HOCH, r, farbe: KRONE[art] }); return; }
    if (art === "weide") { out.push({ modell: "weide1", x, z: zz, s: s * (0.8 + gross * 0.15), sy: HOCH, r, farbe: KRONE.weide }); return; }
    if (art === "birke") { out.push({ modell: `schlank${Math.min(2, gross + 1)}`, x, z: zz, s, sy: HOCH, r, farbe: KRONE.birke }); return; }
    out.push({ modell: `rund${Math.min(3, gross + 1)}`, x, z: zz, s, sy: HOCH, r, farbe: KRONE[art] ?? KRONE.eiche });
  };
  const istWand = (x: number, y: number) => z(x, y, ".") === "#";
  const himmelFeld = region === "sky" ? himmelLand(k) : null;
  for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) {
    const c = R[y][x];
    const cx = x + 0.5, cz = y + 0.5;
    if (c === "T") {
      // Himmel: »T« ist Luft (scripts/bestiarium/regionen_raster.py himmel), nur am Rundweg im Umland stehen Wolkenbüsche (himmelLand)
      if (himmelFeld && !himmelFeld[y * k.breite + x]) continue;
      if (himmelFeld && amPflaster(k, x, y)) { out.push({ modell: rnd() < 0.5 ? "fels1" : "fels2", x: cx, z: cz, s: 1.1 + rnd() * 0.4, r: rnd() * 6.28 }); continue; }   // Osten: Fels statt Wolkenbusch
      let rundum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ("TD".includes(z(x + dx, y + dy))) rundum++;
      if (detail === 0 && rundum >= 9 && (x + y) % 2) continue;   // sparsam: im dichten Wald jeden zweiten Baum weglassen
      // isometrisch: an begehbaren Feldern lichter (jeder zweite Baum fehlt), damit die Wege offen und breit wirken
      if (iso && rundum < 9 && rnd() < 0.5) continue;
      // Wälder wie der Pilzwald des TaskCrawlers: Tief im Wald stehen dessen uralte Bäume (waldLandschaft), am Rand die Bäume und Büsche des Gebiets
      if (waldBau) {
        if (rundum >= 9) continue;
        if (rnd() < 0.15) continue;
        const a0 = baumart(x, y), w0 = rnd();
        const schlank = ["tanne", "dunkeltanne", "birke", "tot"].includes(a0);
        if (!schlank && w0 > 0.55) continue;   // dort wächst nur das Unterholz des Pilzwalds (Farne, Moossteine)
        if (w0 < 0.16) {   // Büsche klein und selten, damit die Wege zwischen den Bäumen offen wirken
          out.push({ modell: rnd() < 0.5 ? "busch1" : "busch2", x: cx + (rnd() - 0.5) * 0.2, z: cz + (rnd() - 0.5) * 0.2, s: 0.8 + rnd() * 0.35, r: rnd() * 6.28, farbe: ab !== undefined && x >= ab ? KRONE.buschdunkel : (BUSCH_REGION[region] ?? KRONE.busch) });
          continue;
        }
        baum(a0, cx + (rnd() - 0.5) * 0.4, cz + (rnd() - 0.5) * 0.3, schlank && rundum >= 6 ? 1 : 0);
        continue;
      }
      let art = baumart(x, y);
      if (art === "weide" && !nahWasser(x, y)) art = "linde";
      const jx = (rnd() - 0.5) * 0.45, jz = (rnd() - 0.5) * 0.35;
      const gross = rundum >= 8 ? (rnd() < 0.5 ? 2 : 1) : rundum >= 5 ? (rnd() < 0.4 ? 1 : 0) : 0;
      if (rundum < 5 && rnd() < 0.4) out.push({ modell: rnd() < 0.5 ? "busch1" : "busch2", x: cx + jx, z: cz + jz, s: 1 + rnd() * 0.5, r: rnd() * 6.28, farbe: ab !== undefined && x >= ab ? KRONE.buschdunkel : (BUSCH_REGION[region] ?? KRONE.busch) });
      else baum(art, cx + jx, cz + jz, gross);
    } else if (c === "D") {
      out.push({ modell: "busch1", x: cx, z: cz + 0.2, s: 1.3, r: rnd() * 6.28, farbe: KRONE.buschdunkel });
      baum(rnd() < 0.7 ? "dunkeltanne" : "dunkel", cx + (rnd() - 0.5) * 0.4, cz - 0.1, rnd() < 0.5 ? 1 : 0);
    } else if (c === "g") {
      const w = rnd();
      if (w < (iso ? 0.03 : 0.09)) out.push({ modell: rnd() < 0.5 ? "busch1" : "busch2", x: cx, z: cz, s: 0.9 + rnd() * 0.5, r: rnd() * 6.28, farbe: (BUSCH_REGION[region] ?? KRONE.busch) });
      else if (wald && w < 0.2) out.push({ modell: aus(region === "mythic_forest" ? ["pwfarn1", "pwfarn2", "pwpilzchen1", "pwpilzchen2", "pwpilzchen3", "pwmoosstein1", "pwfarnschnecke1"] : ["pwfarn1", "pwfarn2", "pwmoosstein1", "pwfarnschnecke1"]), x: cx + (rnd() - 0.5) * 0.6, z: cz + (rnd() - 0.5) * 0.6, s: 0.5 + rnd() * 0.3, r: rnd() * 6.28 });
      else if (w < 0.13 && detail === 1 && !iso) baum(baumart(x, y), cx, cz, 0);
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
  // Teleportstein: das Portal aus portal.glb (Meter, Pfeiler hinten wie im 2D-Bild), sonst der alte Stein aus dem Bausatz
  if (k.stein) out.push(portalDa ? { modell: "ptportal1", x: k.stein[0] + 0.5, z: k.stein[1] + 0.5, s: 1 / ZELLE } : { modell: "stein", x: k.stein[0] + 0.5, z: k.stein[1] + 0.5, s: 0.86 });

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
      // Der Ring hängt über Kopfhöhe (gut 2 m, knapp unter niedrigen Decken). Die Kette (1,6 m, baue.py) verschwindet dann in der Decke;
      // in hohen Sälen hängt er höher, höchstens 3,4 m, damit man ihn noch sieht
      const ring = Math.max(Math.min(h - 0.6, 2.3), Math.min(h - 1.65, 3.4));
      for (let i = 0; i < n; i++) out.push({ modell: "m_leuchter", x: ox + rb / 2, z: oy + (rh * (i + 1)) / (n + 1), y: ring });
    }
    return out;
  }
  let haus = 0;
  /** Eigene Bauten der neuen Gebiete (sculta/gebiet_*.sculta): Die Karte nennt weiter turm, haus, hof, gruft, das Gebiet wählt das Modell */
  const gebietsbau = (art: string, x: number, y: number): Platz | undefined => {
    if (region === "desert" && art === "turm") return { modell: "wueste_turm", x: x + 1.5, z: y + 2.5 };
    // Auf den Stegen liegt ein Schiff (vor dem Turmfeld Planken), auf der Insel steht der Leuchtturm
    if (region === "sea" && art === "turm") return z(x + 1, y + 4) === "b"
      ? { modell: "meer_mast", x: x + 1.5, z: y + 2.5, farbe: DACH.braun, tuch: 0xf2ead8 } : { modell: "meer_leuchtturm", x: x + 1.5, z: y + 2.5, farbe: DACH.rot };
    if (region === "ice" && art === "haus") return { modell: "eis_iglu", x: x + 2.5, z: y + 2.05 };   // der Eingang ragt sonst auf den Weg
    if (region === "ice" && art === "hof") return { modell: "eis_haus", x: x + 2.5, z: y + 2.2, farbe: DACH.braun };
    if (region === "sky" && art === "turm") return { modell: "himmel_turm", x: x + 1.5, z: y + 2.5 };
    if (region === "sky" && (art === "haus" || art === "hof")) return { modell: "himmel_haus", x: x + 2.5, z: y + 2.3, farbe: DACH.blau };
    if (region === "rainforest" && art === "gruft") return { modell: "regen_tempel", x: x + 1, z: y + 1.1, farbe: DACH.kupfer };
    return undefined;
  };
  for (const o of k.objekte as Bau[]) {
    // Himmel: Verstecke im Umland lägen in der Luft (dort ist kein Boden, umlandBild.ts malt sie auch nicht)
    if (region === "sky" && k.kern && (o.x < k.kern[0] || o.y < k.kern[1] || o.x >= k.kern[0] + k.kern[2] || o.y >= k.kern[1] + k.kern[3])) continue;
    const { x, y } = o;
    switch (o.art) {
      case "bau": {
        const b = o.b ?? 4, mx = x + b / 2, vorn = y + 2;
        if (o.typ === "burg" || o.typ === "wehrturm") out.push({ modell: o.typ, x: mx, z: y + (o.t ?? 2) / 2, farbe: o.typ === "burg" ? DACH.schiefer : DACH.blau, tuch: 0xc0392b });
        else if (o.typ === "fachwerk") {
          const name = `fw${Math.max(3, Math.min(5, b))}${Math.max(2, Math.min(4, o.stock ?? 3))}${o.giebel ? 1 : 0}`;
          // im Maß des TaskCrawlers (dorf.glb, Meter) oder aus dem alten Bausatz (Felder)
          const df = dorfDa && !k.innen;
          out.push({ modell: df ? `df${name}` : name, x: mx, z: vorn - 1.0, s: df ? 1 / ZELLE : undefined, farbe: DACH[o.dach ?? "rot"] });
          if (o.laden) out.push({ modell: `${df ? "df" : ""}markise${Math.max(3, Math.min(5, b))}`, x: mx, z: vorn - 1.0, s: df ? 1 / ZELLE : undefined, farbe: new THREE.Color(o.laden[0]).getHex() });
        } else if (o.typ && ["schmiede", "handwerker", "gerberei", "muehle", "baeckerei"].includes(o.typ)) {
          // Mitte des Grundrisses; Mühle und Bäckerei haben ihr Dach in der Farbe aus der Karte
          const farbe = o.typ === "muehle" ? DACH.rot : o.typ === "schmiede" ? DACH.schiefer : o.typ === "handwerker" ? DACH.gruen : o.typ === "gerberei" ? DACH.orange : DACH.orange;
          out.push({ modell: `hw_${o.typ}`, x: mx, z: vorn - 1.0, farbe });
        } else if (!k.innen && kulturdorfBau(o as KulturBau, x, y)) out.push(...kulturdorfBau(o as KulturBau, x, y)!);
        else if (o.typ === "minka") out.push({ modell: b <= 4 ? "jp_minka4" : "jp_minka", x: mx, z: y + (b <= 4 ? 1.4 : 1.65), farbe: DACH[o.dach ?? "schiefer"] });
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
      case "haus": {
        const eigen = gebietsbau(o.art, x, y);
        if (eigen) { out.push(eigen); break; }
        // Fachwerkhaus aus sculta/dorfhaus_s*.sculta (4,2 × 2,8 Felder): Vorderseite an der Vorderkante des Blocks (4 Felder tief), zwei Fassungen im Wechsel
        const farbe = [DACH.braun, DACH.rot, DACH.stroh, DACH.orange][haus % 4];
        out.push({ modell: `fachwerk${(haus % 2) + 1}`, x: x + 2.5, z: y + 2.3, farbe });
        haus++;
        break;
      }
      case "hof": out.push(gebietsbau(o.art, x, y) ?? { modell: "scheune", x: x + 2.5, z: y + 2.2, farbe: DACH.braun }); break;
      case "bibliothek": out.push({ modell: "steinhaus", x: x + 2, z: y + 1.4, farbe: DACH.blau }); break;
      case "muehle": out.push({ modell: "muehle", x: x + 1.5, z: y + 2.5, farbe: DACH.orange }); break;
      case "brunnen": out.push({ modell: "brunnen", x: x + 1.5, z: y + 1 }); break;
      case "stand":
        out.push({ modell: "stand", x: x + 2.5, z: y + 2.6, farbe: 0x3f86da });
        // Der Stand ist kaum zwei Felder tief, versperrt im Raster aber vier: Hinter ihm stehen Kisten und Fässer, damit die
        // gesperrten hinteren Felder nicht wie ein freier Weg aussehen
        out.push({ modell: "kiste", x: x + 0.7, z: y + 0.9, s: 1.3 }, { modell: "fass", x: x + 1.8, z: y + 0.7, s: 1.3 },
          { modell: "kiste", x: x + 3.1, z: y + 1.0, s: 1.3 }, { modell: "fass", x: x + 4.3, z: y + 0.8, s: 1.3 });
        break;
      case "turm": out.push(gebietsbau(o.art, x, y) ?? { modell: "turm", x: x + 1.5, z: y + 2.5 }); break;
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
      case "gruft": out.push(gebietsbau(o.art, x, y) ?? { modell: "gruft", x: x + 1, z: y + 1.1, farbe: DACH.schiefer }); break;
      case "falltuer": out.push({ modell: "falltuer", x: x + 1, z: y + 1 }); break;
      case "ritualkreis": out.push({ modell: "ritualkreis", x: x + 1.5, z: y + 1.5 }); break;
      case "statue": case "statue2": out.push({ modell: "statue", x: x + 0.5, z: y + 0.5, s: 1.3 }); break;
      case "laterne": case "heu":
        out.push({ modell: o.art, x: x + 0.5, z: y + 0.5 });
        // Eine Laterne am Wasser steht auf einem Feld ohne Kaimauer: Die Mauer kommt dazu, damit sie nicht am blanken Rand steht
        if (o.art === "laterne" && z(x, y) !== "s") for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if ("~l".includes(z(x + dx, y + dy, "."))) out.push({ modell: "kai", x: x + 0.5 + dx * 0.45, z: y + 0.5 + dy * 0.45, r: dx ? Math.PI / 2 : 0 });
        break;
      case "fahne": out.push({ modell: "fahne", x: x + 0.5, z: y + 0.5, tuch: [0xc0392b, 0x2f6fb5, 0xe0a82e][(x + y) % 3] }); break;
      case "karren": out.push({ modell: "karren", x: x + 1, z: y + 0.5 }); break;
      // Zubehör der Kulturdörfer: aus kulturdorf.glb (Meter), sonst wie bisher im Browser gebaut
      case "torii": out.push(kulturDa ? { modell: "kdtorii1", x: x + 1.5, z: y + 0.5, s: 1 / ZELLE } : { modell: "jp_torii", x: x + 1.5, z: y + 0.5 }); break;
      case "totem": out.push({ modell: kulturDa ? "kdtotem1" : kulturName({ typ: "totem" }), x: x + 0.5, z: y + 0.5, s: kulturDa ? 1 / ZELLE : undefined }); break;
      case "pailou": out.push({ modell: kulturDa ? "kdpailou1" : kulturName({ typ: "pailou" }), x: x + 2, z: y + 0.5, s: kulturDa ? 1 / ZELLE : undefined, farbe: 0x2f7a5a }); break;
      case "baobab": out.push(kulturDa ? { modell: "kdbaobab1", x: x + 2, z: y + 2.5, s: 1 / ZELLE, r: (x * 7 + y) % 6 } : { modell: kulturName({ typ: "baobab" }), x: x + 2, z: y + 2.6 }); break;
      case "stufenbrunnen": out.push({ modell: kulturDa ? "kdstufenbrunnen1" : kulturName({ typ: "stufenbrunnen" }), x: x + 1.5, z: y + 1, s: kulturDa ? 0.75 / ZELLE : undefined }); break;
      case "steinlaterne": out.push(kulturDa ? { modell: "kdsteinlaterne1", x: x + 0.5, z: y + 0.5, s: 1 / ZELLE } : { modell: "jp_laterne", x: x + 0.5, z: y + 0.5 }); break;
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
  if ((k.stimmung ?? region) !== "caves" && region !== "sky") {
    const aussen = zufallAus(ort + ":aussen");
    for (let y = -8; y < k.hoehe + 8; y++) for (let x = -9; x < k.breite + 9; x++) {
      if (x >= 0 && y >= 0 && x < k.breite && y < k.hoehe) continue;
      const w = aussen();
      if (w < (detail ? 0.46 : 0.22)) baum(baumart(x, y), x + 0.5 + (aussen() - 0.5) * 0.5, y + 0.5, w < 0.18 ? 2 : 1);
    }
  }
  // Schilf am Ufer: auf begehbaren Feldern neben Wasser, zum Wasser hin gerückt (man läuft hindurch)
  if (tc && naturDa) {
    const dicht = region === "moor" || region === "waters" ? 0.45 : 0.2;
    for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) {
      if (!".,g".includes(R[y][x])) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (z(x + dx, y + dy, ".") !== "~" || rnd() > dicht) continue;
        const h = 1.1 + rnd() * 0.7;
        tcSetze("schilf", x + 0.5 + dx * 0.42 + (rnd() - 0.5) * 0.5, y + 0.5 + dy * 0.42 + (rnd() - 0.5) * 0.5, h, h * 0.9,
          { krone: ton(aus([0x7d8a3c, 0x8f9a48, 0x6f7f36, 0xa39a52]), 0.85, 0.3), stamm: ton(0x6a4a2e, 0.85, 0.3) });
      }
    }
  }
  // Büsche und Stümpfe ebenfalls aus dem Baukasten des TaskCrawlers (Büsche 1,1–1,8 m breit)
  if (tc) for (const p of out) {
    if (p.modell === "busch1" || p.modell === "busch2") {
      const breit = 1.1 + rnd() * 0.7, hoch = 0.7 + rnd() * 0.5;
      Object.assign(p, { modell: `tcbusch${1 + Math.floor(rnd() * FASSUNGEN.busch)}`, s: breit / ZELLE, sy: hoch / breit, farben: { krone: ton(p.farbe ?? KRONE.busch, 0.85, 0.3) } });
    } else if (p.modell === "stumpf") {
      const h = 0.5 + rnd() * 0.4;
      Object.assign(p, { modell: "tcstumpf1", s: (h * 1.3) / ZELLE, sy: 1 / 1.3, farben: { stamm: ton(aus(STAMM), 0.75, 0.3) } });
    }
  }
  return out;
}

/** Eine Person als 3D-Figur: Lexi (eigenes Modell) oder eine der animierten Figuren aus dem TaskCrawler */
/** Kamera: fest schräg von oben (Bilderbuch) oder hinter der Figur wie im TaskCrawler (Dritte Person; drinnen mit Decke und voller Vorderwand) */
export type KameraArt = "schraeg" | "hinter" | "iso";
/**
 * Isometrisch wie Diablo 2: fern und mit engem Blickwinkel (fast parallel), um 45° gedreht und 30° geneigt (Rauten 2 : 1). Das Bild wird
 * klein gerechnet und mit scharfen Pixeln vergrößert, mit wenigen Farbstufen gestreut und dunkler getönt. Höhe des Ausschnitts in Feldern
 * (Mausrad zoomt), Kamera im Südosten: Pfeil hoch läuft auf dem Bildschirm nach oben, im Raster nach Nordwesten.
 */
const ISO = { gier: Math.PI / 4, neigung: (38 * Math.PI) / 180, sicht: 5, ausschnitt: 17, zeilen: 420 };
const isoAbstand = (ausschnitt: number) => ausschnitt / 2 / Math.tan((ISO.sicht * Math.PI) / 360);
export interface Person3D { id: string; p: Punkt; figur: "lexi" | Versteck3D | Avatar }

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
  /** Teleportstein berührt: der Wirbel über dem Becken leuchtet hell und dreht schnell (sonst dunkel und träge) */
  setzeStein(an: boolean): void;
  /** Wirbel in Ruinenbögen: Mitte des Bogens in Feldern (x, y), an = hell (sonst ruhend). Fehlende verschwinden. */
  setzeWirbel(liste: { x: number; y: number; an: boolean }[]): void;
  setzeKamera(art: KameraArt): void;
  /** Kamera um die Figur drehen: -1 links, 0 still, 1 rechts (Hinter-Kamera) */
  dreheKamera(richtung: number): void;
  /** Winkel der Kamera um die Figur (0: Kamera im Süden); Lauflogik dreht die Tasten damit */
  kameraWinkel(): number;
  /** Kamera über der Schulter (wie im TaskCrawler, schulter.ts): Blickrichtung und Drehen mit A/D; null in der Draufsicht und drinnen */
  schulter(): { blick: number; drehe(r: number): void } | null;
  /** Zeiger gezogen (Pixel): Kamera drehen und neigen (über der Schulter) */
  ziehe(dx: number, dy: number): void;
  /** Mausrad: näher heran oder weiter weg */
  zoome(deltaY: number): void;
  /** Zeichnen anhalten; die Szene bleibt im Speicher und kann mit weiter() sofort wieder laufen */
  pause(): void;
  weiter(): void;
  /** Alles freigeben (Texturen, Geometrien, Figuren); der gemeinsame Renderer bleibt */
  verwerfen(): void;
}

/** Ein WebGL-Kontext für alle Szenen: Shader und hochgeladene Daten bleiben beim Ortswechsel erhalten */
export interface Buehne {
  canvas: HTMLCanvasElement; renderer: THREE.WebGLRenderer; detail: Detail;
  /** Malfilter des TaskCrawlers: malt jedes Bild (Pinsel, Leinwandkorn, Bildton) in seiner eigenen Bildgröße */
  maler: Maler;
  /** zuletzt gemessene Größe der Fläche (CSS-Pixel) */
  mass: [number, number];
}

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
/** Kamera hinter der Figur: Was näher an der Kamera steht als so viele Felder, löst sich auf (Stämme und Kronen direkt vor der Linse); 0 = aus */
const NAH = { value: 0 };
const NAH_GLSL = `{ float nahD = distance(vWelt, cameraPosition);
  if (uNah > 0.0 && uArt < 2.5 && nahD < uNah) { float nb = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (nb > smoothstep(uNah * 0.8, uNah, nahD)) discard; } }`;
/** Dasselbe für fremde Stoffe (Pilzwald-Baukasten): Abstand im Blickraum */
function nahWeg(m: THREE.Material) {
  if (!(m as THREE.MeshLambertMaterial).isMeshLambertMaterial) return;
  m.onBeforeCompile = sh => {
    sh.uniforms.uNah = NAH;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNah;")
      .replace("void main() {", `void main() {
  { float nahD = length(vViewPosition);
    if (uNah > 0.0 && nahD < uNah) { float nb = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (nb > smoothstep(uNah * 0.8, uNah, nahD)) discard; } }`);
  };
  m.customProgramCacheKey = () => `nahweg-${(m as THREE.MeshLambertMaterial).side}`;
  m.needsUpdate = true;
}
function stoff(art: number, sicht: Sicht | null, opt: THREE.MeshLambertMaterialParameters & { stoff?: number } = {}) {
  const { stoff: fest = 1, ...rest } = opt;
  const m = new THREE.MeshLambertMaterial(rest);
  m.onBeforeCompile = sh => {
    sh.uniforms.uArt = { value: art };
    sh.uniforms.uStoff = { value: fest };
    sh.uniforms.uSicht = sicht ? sicht.ort : { value: new THREE.Vector3() };
    sh.uniforms.uSichtR = sicht ? sicht.r : { value: 0 };
    sh.uniforms.uNah = NAH;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWelt; varying vec3 vWeltN;")
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n{ vec3 wn = objectNormal;\n#ifdef USE_INSTANCING\n wn = mat3(instanceMatrix) * wn;\n#endif\n vWeltN = normalize(mat3(modelMatrix) * wn); }")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n{ vec4 wp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp;\n#endif\n vWelt = (modelMatrix * wp).xyz; }");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uNah;\n" + GLSL_MUSTER)
      .replace("#include <color_fragment>", `#include <color_fragment>
        ${NAH_GLSL}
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

/**
 * Höhe des Bodens (in Feldern) an der Stelle (x, z) der Karte samt Umland. Nur im Gebirge nicht null: Von den Almwiesen im Westen
 * steigt das Land zu den Gipfeln im Osten an, dazu sanfte Kuppen; zum Rand der Welt (im Waldring) läuft es auf null aus. Alles, was auf
 * dem Boden steht, steht auf dieser Höhe, die Felsen (felsHoehe) ragen noch darüber auf.
 */
export function gelaendeFuer(k: RegionKarte, region: string, innen: boolean): (x: number, z: number) => number {
  if (!innen && k.stufen) return stufenGelaende(k);
  if (innen || region !== "mountains" || !k.kern) return () => 0;
  const kx = k.kern[0], S = 911;
  return (x, z) => {
    const t = Math.max(0, Math.min(1, (x - kx - 3) / 30)), anstieg = t * t * (3 - 2 * t);
    const kuppen = rausch(x * 16, z * 16, 150, S) - 0.5 + (rausch(x * 16, z * 16, 60, S + 1) - 0.5) * 0.4;
    const r = Math.max(0, Math.min(1, (Math.min(x, z, k.breite - x, k.hoehe - z) - 2) / 6)), aus = r * r * (3 - 2 * r);
    return Math.max(0, 3.2 * anstieg + 1.1 * kuppen + 0.6) * aus;
  };
}


/**
 * Höhenstufen (topografie.py) als Gelände. Für jede Stufe L zählt der Abstand eines Punkts zum Rand der Fläche »Stufe ≥ L« (nach innen
 * gemessen): Am Rand beginnt der Anstieg, nach `breite` Feldern ist die Stufe erreicht. Die Breite wechselt mit einem weichen Rauschen
 * zwischen steil (eine Felswand, klippenWaende) und flach (eine Grasböschung über das ganze Kantenfeld); Treppen steigen über ihr ganzes
 * Feld an. Der tiefere Boden bleibt bis an den Rand eben, die Kante liegt ganz im Klippenfeld (das man nicht betritt).
 */
export const STUFEN_HOEHE = 0.8;
const STUFEN_TEIL = 4;   // Abstandsfeld: Punkte je Feld

export function hangBreite(k: RegionKarte): (x: number, z: number) => number {
  const S = 6113;
  return (x, z) => {
    const y = Math.floor(z), xx = Math.floor(x);
    if (k.raster[y]?.[xx] === "/") return 1;
    // weich zwischen 0,4 (Fels) und 0,95 Feldern (Böschung)
    const r = rausch(Math.round(x * 16), Math.round(z * 16), 70, S);
    return 0.4 + 0.55 * Math.max(0, Math.min(1, (r - 0.3) * 2.2));
  };
}

function stufenGelaende(k: RegionKarte): (x: number, z: number) => number {
  const B = k.breite, H = k.hoehe, st = k.stufen!, N = STUFEN_TEIL, GB = B * N, GH = H * N;
  const lv = (x: number, y: number) => +(st[y]?.[x] ?? 0);
  let max = 0;
  for (const z of st) for (const c of z) max = Math.max(max, +c);
  // je Stufe ein vorzeichenbehafteter Abstand (in Feldern) zum Rand der Fläche: innen positiv, außen negativ (Fasen-Abstand 1 / √2).
  // Danach weichgezeichnet: So werden die Umrisse rund, außen wie innen, statt den Feldern zu folgen.
  const abstand = (drin: (gx: number, gy: number) => boolean) => {
    const d = new Float32Array(GB * GH);
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GB; gx++) d[gy * GB + gx] = drin(gx, gy) ? 1e6 : 0;
    const D = 1 / N, Q = Math.SQRT2 / N;
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GB; gx++) {
      const i = gy * GB + gx;
      if (!d[i]) continue;
      let v = d[i];
      if (gx > 0) v = Math.min(v, d[i - 1] + D);
      if (gy > 0) { v = Math.min(v, d[i - GB] + D); if (gx > 0) v = Math.min(v, d[i - GB - 1] + Q); if (gx < GB - 1) v = Math.min(v, d[i - GB + 1] + Q); }
      d[i] = v;
    }
    for (let gy = GH - 1; gy >= 0; gy--) for (let gx = GB - 1; gx >= 0; gx--) {
      const i = gy * GB + gx;
      if (!d[i]) continue;
      let v = d[i];
      if (gx < GB - 1) v = Math.min(v, d[i + 1] + D);
      if (gy < GH - 1) { v = Math.min(v, d[i + GB] + D); if (gx < GB - 1) v = Math.min(v, d[i + GB + 1] + Q); if (gx > 0) v = Math.min(v, d[i + GB - 1] + Q); }
      d[i] = v;
    }
    // Gitterpunkte liegen in den Mitten der Teilfelder: Abstand bis zur Kante ist um ein halbes Teilfeld kleiner
    for (let i = 0; i < d.length; i++) if (d[i]) d[i] = Math.max(0, d[i] - 0.5 / N);
    return d;
  };
  const verwische = (d: Float32Array, r: number) => {
    const t = new Float32Array(d.length);
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GB; gx++) {
      let s = 0;
      for (let o = -r; o <= r; o++) s += d[gy * GB + Math.max(0, Math.min(GB - 1, gx + o))];
      t[gy * GB + gx] = s / (2 * r + 1);
    }
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GB; gx++) {
      let s = 0;
      for (let o = -r; o <= r; o++) s += t[Math.max(0, Math.min(GH - 1, gy + o)) * GB + gx];
      d[gy * GB + gx] = s / (2 * r + 1);
    }
  };
  const felder: Float32Array[] = [];
  for (let L = 1; L <= max; L++) {
    const drin = (gx: number, gy: number) => lv(Math.floor(gx / N), Math.floor(gy / N)) >= L;
    const innen = abstand(drin), aussen = abstand((gx, gy) => !drin(gx, gy));
    const d = new Float32Array(GB * GH);
    for (let i = 0; i < d.length; i++) d[i] = innen[i] - aussen[i];
    verwische(d, 2);
    verwische(d, 2);
    felder.push(d);
  }
  const breite = hangBreite(k);
  const glatt = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const probe = (d: Float32Array, x: number, z: number) => {
    const fx = x * N - 0.5, fz = z * N - 0.5, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const at = (a: number, b: number) => d[Math.max(0, Math.min(GH - 1, b)) * GB + Math.max(0, Math.min(GB - 1, a))];
    return (at(i, j) * (1 - tx) + at(i + 1, j) * tx) * (1 - tz) + (at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx) * tz;
  };
  return (x, z) => {
    if (!felder.length) return 0;
    const w = breite(x, z);
    let h = 0;
    for (const d of felder) h += glatt(probe(d, x, z) / w);
    return h * STUFEN_HOEHE;
  };
}

/**
 * Fels und Treppenstufen der Höhenstufen. Der Fels ist eine Haut über den steilen Stellen des Geländes: Wo der Hang steiler als etwa 45°
 * wird, tritt er aus dem Gras, buckelig, mit Gesteinsbändern und Moos an der Oberkante; zu den flacheren Stellen hin läuft er über die
 * Deckkraft (Alpha je Ecke) weich aus. Keine eigenen Wände auf den Feldgrenzen: Die Form ist ganz die des Geländes, also rund.
 * Treppen: vier Steinstufen auf der Rampe.
 */
function klippenWaende(k: RegionKarte, gelaende: (x: number, z: number) => number, region: string): { waende: THREE.BufferGeometry; stufen: THREE.BufferGeometry } {
  const B = k.breite, H = k.hoehe, S = 4711 + region.length;
  const lv = (x: number, y: number) => +(k.stufen![Math.max(0, Math.min(H - 1, y))]?.[Math.max(0, Math.min(B - 1, x))] ?? 0);
  const treppe = (x: number, y: number) => k.raster[y]?.[x] === "/";
  const kante = (x: number, y: number) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (lv(x + dx, y + dy) < lv(x, y)) return true; return false; };
  /** Richtung, in der die Treppe (x, y) hinabführt */
  const runter = (x: number, y: number): [number, number] => ([[0, 1], [0, -1], [1, 0], [-1, 0]] as [number, number][]).find(([dx, dy]) => lv(x + dx, y + dy) < lv(x, y) && !kante(x + dx, y + dy)) ?? [0, 1];
  // Gestein je Gegend (wie in karte_malen.py): Eis blaugrau, Friedhof grau, Wüste Sandstein, sonst brauner Fels
  const FELS: Record<string, [number, number, number]> = { mountains: [0x6c645a, 0xa49a88, 0x56702e], ice: [0x6a7684, 0xb4c4d4, 0xdfe8f0], graveyard: [0x4c4c52, 0x8a8a90, 0x4e5a3c], desert: [0x8a5a34, 0xd09a5c, 0xc8a066] };
  const [f0, f1, fm] = FELS[region] ?? [0x4a4036, 0x8a7d6a, 0x56702e];
  const fels = [f0, f1], moos = new THREE.Color(fm), band = new THREE.Color(f0).multiplyScalar(0.7);
  const unten = new THREE.Color(fels[0]), oben = new THREE.Color(fels[1]), c = new THREE.Color();
  const orte: number[] = [], farben: number[] = [];
  const T = 8, e = 0.05;
  const glatt = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  /** Ecke der Felshaut: Lage (verschoben nach außen, buckelig), Farbe und Deckkraft */
  const punkt = (px: number, pz: number): [number, number, number, number, number, number, number] => {
    const h = gelaende(px, pz);
    const sx = (gelaende(px + e, pz) - gelaende(px - e, pz)) / (2 * e), sz = (gelaende(px, pz + e) - gelaende(px, pz - e)) / (2 * e);
    const steil = Math.hypot(sx, sz);
    const wild = rausch(Math.round(px * 20), Math.round(pz * 20 + h * 25), 12, S) - 0.5, fein = rausch(Math.round(px * 55 + h * 30), Math.round(pz * 55), 6, S + 3) - 0.5;
    const fels = glatt((steil - 1.0 - wild * 0.6) / 1.1);
    // nach außen (bergab) gedrückt: Buckel und Rippen
    const aus = fels * (0.05 + wild * 0.12 + fein * 0.06), nx = steil > 1e-4 ? -sx / steil : 0, nz = steil > 1e-4 ? -sz / steil : 0;
    const y = h + 0.035 + fels * (0.03 + fein * 0.05);
    // Farbe: unten dunkler, Gesteinsbänder in der Höhe, Moos wo der Hang oben in die Fläche übergeht
    const stufe = (h / STUFEN_HOEHE) % 1;
    c.copy(unten).lerp(oben, Math.max(0, Math.min(1, stufe * 0.8 + 0.25 + wild * 0.6)));
    if ((h * 7 + wild * 0.8) % 1 < 0.3) c.lerp(band, 0.4);
    c.lerp(moos, glatt((1.9 - steil) / 0.8) * 0.55 * glatt(stufe * 3));
    return [px + nx * aus, y, pz + nz * aus, c.r, c.g, c.b, fels];
  };
  const naehe = (x: number, y: number) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (kante(x + dx, y + dy)) return true; return false; };
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    if (!naehe(x, y) || treppe(x, y)) continue;
    const reihe: ReturnType<typeof punkt>[][] = [];
    for (let j = 0; j <= T; j++) { reihe.push([]); for (let i = 0; i <= T; i++) reihe[j].push(punkt(x + i / T, y + j / T)); }
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const A = reihe[j][i], Bq = reihe[j][i + 1], C = reihe[j + 1][i], D = reihe[j + 1][i + 1];
      if (Math.max(A[6], Bq[6], C[6], D[6]) < 0.02) continue;
      for (const P of [A, C, Bq, Bq, C, D]) { orte.push(P[0], P[1], P[2]); farben.push(P[3], P[4], P[5], P[6]); }
    }
  }
  const waende = new THREE.BufferGeometry();
  waende.setAttribute("position", new THREE.Float32BufferAttribute(orte, 3));
  waende.setAttribute("color", new THREE.Float32BufferAttribute(farben, 4));
  waende.computeVertexNormals();
  // Treppenstufen: Quader quer zur Richtung, die Oberkante folgt der Rampe
  const so: number[] = [], sf: number[] = [];
  const stein = new THREE.Color(0x8f8676), fuge = new THREE.Color(0x4a433a);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    if (!treppe(x, y)) continue;
    const [rx, ry] = runter(x, y), N = 4;
    for (let i = 0; i < N; i++) {
      // von der unteren Kante (Seite rx, ry) nach innen
      const t0 = 0.5 - i / N, t1 = 0.5 - (i + 1) / N;
      const mx = x + 0.5 + rx * (t0 + t1) / 2, mz = y + 0.5 + ry * (t0 + t1) / 2;
      const oben2 = gelaende(mx, mz) + 0.07, unten2 = gelaende(x + 0.5 + rx * 0.5, y + 0.5 + ry * 0.5) - 0.1;
      const box = new THREE.BoxGeometry(rx ? 1 / N : 0.86, oben2 - unten2, ry ? 1 / N : 0.86).toNonIndexed();
      box.translate(mx, (oben2 + unten2) / 2, mz);
      const pos = box.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        so.push(pos.getX(v), pos.getY(v), pos.getZ(v));
        c.copy(pos.getY(v) > oben2 - 0.01 ? stein : fuge).lerp(stein, 0.35 * (i % 2));
        sf.push(c.r, c.g, c.b);
      }
      box.dispose();
    }
  }
  const stufen = new THREE.BufferGeometry();
  stufen.setAttribute("position", new THREE.Float32BufferAttribute(so, 3));
  stufen.setAttribute("color", new THREE.Float32BufferAttribute(sf, 3));
  stufen.computeVertexNormals();
  return { waende, stufen };
}

/** Ebene (vor der Drehung auf den Boden) mit Ecken je halbes Feld, deren Höhe dem Gelände folgt; mitte: Lage der Ebene in der Welt */
function bodenEbene(b: number, h: number, mitte: [number, number], gelaende: (x: number, z: number) => number, flach: boolean, teilung = 2): THREE.PlaneGeometry {
  if (flach) return new THREE.PlaneGeometry(b, h);
  const g = new THREE.PlaneGeometry(b, h, Math.round(b * teilung), Math.round(h * teilung));
  const p = g.attributes.position as THREE.BufferAttribute;
  // gedreht um -90° um x: lokal (x, y, z) liegt in der Welt bei (x, z, -y)
  for (let i = 0; i < p.count; i++) p.setZ(i, gelaende(mitte[0] + p.getX(i), mitte[1] - p.getY(i)));
  g.computeVertexNormals();
  return g;
}

/**
 * Himmel (3D): Die Felder »T« sind Luft. Liefert die Maske für den Boden des Kerns (Land deckend, Luft durchsichtig, ausgefranst wie im
 * Bild), Unterseiten unter den Kanten (Wolkenbausch im Westen, Fels im Osten, wie himmel_luft in karte_malen.py) und tief darunter die
 * Leere: Taghimmel im Westen, Sterne im Osten (umlandBild.ts himmelLuft).
 */
function himmelLeere(k: RegionKarte, saat: string, kx: number, ky: number, kb: number, kh: number) {
  const feld = himmelLand(k);
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < k.breite && y < k.hoehe && feld[y * k.breite + x] === 1;
  const entsorgen: { dispose(): void }[] = [];
  const gruppe = new THREE.Group();
  // Masken für den Kern und das ganze Umland: 8 Pixel je Feld, weich gezeichnet und mit alphaTest geschnitten, so werden die Kanten rund
  const Q = 8;
  const maskeVon = (x0: number, y0: number, b: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = b * Q; c.height = h * Q;
    const cx = c.getContext("2d")!;
    cx.fillStyle = "#000"; cx.fillRect(0, 0, c.width, c.height);
    cx.filter = "blur(3px)";
    cx.fillStyle = "#fff";
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) if (land(x0 + x, y0 + y)) cx.fillRect(x * Q - 1, y * Q - 1, Q + 2, Q + 2);
    const t = new THREE.CanvasTexture(c);
    entsorgen.push(t);
    return t;
  };
  const maske = maskeVon(kx, ky, kb, kh), umlandMaske = maskeVon(0, 0, k.breite, k.hoehe);
  // Unterseiten: an jeder Kante von Land zu Luft eine Schürze nach unten, im Westen hell und flach (Wolke), im Osten tief und dunkel (Fels)
  const pos: number[] = [], farbe: number[] = [];
  const rnd = zufallAus(saat + ":himmel");
  const osten = (x: number) => Math.max(0, Math.min(1, (x - kx - 25) / 13));
  const ecke = (x: number, y: number, t: number, unten: number, f: THREE.Color) => { pos.push(x, unten, y); farbe.push(f.r * t, f.g * t, f.b * t); };
  const WOLKE = new THREE.Color(0xe8ecfa), FELS = new THREE.Color(0x6a5e68), WOLKE_U = new THREE.Color(0xa8b4e0), FELS_U = new THREE.Color(0x2c2438);
  for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) {
    if (!land(x, y)) continue;
    const o = osten(x), tief = 1.4 + o * 2.2 + rnd() * 0.6;
    const oben = WOLKE.clone().lerp(FELS, o), unten = WOLKE_U.clone().lerp(FELS_U, o);
    for (const [dx, dy, ax, ay, bx, by] of [[0, 1, 0, 1, 1, 1], [0, -1, 1, 0, 0, 0], [1, 0, 1, 1, 1, 0], [-1, 0, 0, 0, 0, 1]] as const) {
      if (land(x + dx, y + dy)) continue;
      // zwei Dreiecke von der Kante (y = 0) bis zur Unterkante, leicht nach innen gezogen
      const ein = 0.25;
      const [x0, z0, x1, z1] = [x + ax, y + ay, x + bx, y + by];
      const [ix0, iz0, ix1, iz1] = [x0 - dx * ein, z0 - dy * ein, x1 - dx * ein, z1 - dy * ein];
      ecke(x0, z0, 1, -0.02, oben); ecke(ix1, iz1, 1, -tief, unten); ecke(x1, z1, 1, -0.02, oben);
      ecke(x0, z0, 1, -0.02, oben); ecke(ix0, iz0, 1, -tief, unten); ecke(ix1, iz1, 1, -tief, unten);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(farbe, 3));
  geo.computeVertexNormals();
  const schuerzeStoff = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  gruppe.add(new THREE.Mesh(geo, schuerzeStoff));
  entsorgen.push(geo, schuerzeStoff);
  // Die Leere tief unten: ein großes Bild, 2 Pixel je Feld (weit unten wirken die Schleier dadurch klein und fern), ohne Nebel und Licht (die Sterne bleiben klar)
  const W = k.breite + 400, H = k.hoehe + 400, P = 2;
  const l = document.createElement("canvas");
  l.width = W * P; l.height = H * P;
  const lx = l.getContext("2d")!, bild = lx.createImageData(l.width, l.height), S = saatZahl(saat + ":leere");
  for (let y = 0; y < l.height; y++) for (let x = 0; x < l.width; x++) {
    // tief unten ist auch der Taghimmel etwas dunkler: so hebt sich das Land ab
    const [r, g, b] = himmelLuft(x * 8, y * 8, x / P - 200 - kx, S), i = (y * l.width + x) * 4;
    bild.data[i] = r * 0.82; bild.data[i + 1] = g * 0.86; bild.data[i + 2] = b * 0.94; bild.data[i + 3] = 255;
  }
  lx.putImageData(bild, 0, 0);
  const leereBild = new THREE.CanvasTexture(l);
  leereBild.colorSpace = THREE.SRGBColorSpace;
  const leereStoff = new THREE.MeshBasicMaterial({ map: leereBild, fog: false });
  const leere = new THREE.Mesh(new THREE.PlaneGeometry(W, H), leereStoff);
  leere.rotation.x = -Math.PI / 2;
  leere.position.set(k.breite / 2, -24, k.hoehe / 2);   // die feste Kamera sieht 80 Felder weit
  gruppe.add(leere);
  entsorgen.push(leereBild, leereStoff, leere.geometry);
  return { maske, umlandMaske, gruppe, entsorgen, leereStoff };
}

async function baueSzene(buehne: Buehne, ort: string, k: RegionKarte,
  opts: { detail: Detail; ruhig: boolean; lage: () => Lage; personen: Person3D[]; saat?: string; /** Spielfigur (sonst die gespeicherte Figur) */ avatar?: Avatar; kamera?: KameraArt }): Promise<Welt3DSzene> {
  const geo = new Map(await ladeTeile());
  // Handwerkshäuser entstehen im Browser (handwerk3d.ts) und stehen wie die Teile des Bausatzes im Verzeichnis
  for (const [n, g] of handwerkTeile()) geo.set(n, g);
  if ((k.stimmung ?? k.region ?? ort).startsWith("village_") && (!kulturDa || k.innen)) {   // Kulturdörfer ohne kulturdorf.glb: Pagode und Minka (japan3d.ts), übrige Bauformen je nach Karte (kultur3d.ts)
    for (const [n, g] of japanTeile()) geo.set(n, g);
    for (const [n, g] of kulturTeile(k.objekte as never)) geo.set(n, g);
  }
  const innen = k.innen as Innen | undefined;
  const region = k.stimmung ?? k.region ?? ort;   // Höhlen im Gebirge: Licht, Funken und Felsfarbe wie in »caves«
  // Die Unterwelt ist gebaut wie eine Höhle, hat aber ihr eigenes Licht und ihre Funken (glühende Asche)
  const ton = (k.region ?? ort) === "underworld" ? "underworld" : region;
  const gelaende = gelaendeFuer(k, region, !!innen), eben = !!innen || !(k.stufen || (k.kern && region === "mountains"));
  const st = innen ? STIMMUNG.innen : STIMMUNG[ton] ?? STIMMUNG.tag;
  const fein = opts.detail === 1;
  const { canvas, renderer } = buehne;
  let lageFn = opts.lage;
  // Gemalt wie im TaskCrawler: Die Szene geht in ein Zwischenbild, der Malfilter macht daraus das Bild (Filmkurve, Bildton, Pinsel)
  const { maler } = buehne;
  /** Bildpunkte je CSS-Pixel: legt der Malfilter fest */
  let pr = 1;
  const tagBelichtung = st.bel ?? BELICHTUNG;
  // Neuer Stil (nach Shadowbloom und Ravenmoor): Tuschekanten und Luftperspektive; der Dunst hat die Farbe der Ferne
  const bildton: Bildton = {
    ...(st.bild ?? BILD_WALD),
    tusche: STIL.tusche,
    pinsel: STIL.pinsel,
    korn: 0,
    dunst: innen ? undefined : { farbe: st.nebel?.[0] ?? st.himmel, ab: HELL.test(region) ? STIL.dunstAb * 1.8 : STIL.dunstAb, bis: STIL.dunstBis, staerke: HELL.test(region) ? STIL.dunst * 0.4 : STIL.dunst },
  };
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  let kameraArt: KameraArt = opts.kamera ?? "schraeg";
  const isoJetzt = () => kameraArt === "iso" && !innen;
  /** Stoff der Felshaut: Art der Deckkraft hängt an der Kamera (isometrisch ohne Kantenglättung) */
  let felsStoff: THREE.Material | null = null;
  let isoAusschnitt = ISO.ausschnitt;
  /** Bildton für den Malfilter: isometrisch ohne Luftperspektive (alles ist gleich fern), mit Pixelkanten und dunkler, wärmer im Licht */
  const filterTon = (): Bildton => isoJetzt() ? {
    ...bildton, dunst: undefined, tusche: 0.4, tuscheMass: 0.22, leuchten: 0.35,
    schatten: (bildton.schatten ?? [1, 1, 1]).map((c, i) => c * [0.8, 0.82, 0.9][i]) as [number, number, number],
    licht: (bildton.licht ?? [1, 1, 1]).map((c, i) => c * [1.04, 0.98, 0.88][i]) as [number, number, number],
  } : bildton;
  maler.belichtung(tagBelichtung);
  maler.bildton(filterTon());
  renderer.shadowMap.enabled = fein;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const szene = new THREE.Scene();
  szene.background = new THREE.Color(st.grund);
  // Dunst: Von schräg oben wie bisher (nur wo die Stimmung Nebel hat); hinter der Figur liegt überall ein Schleier in der Ferne wie im TaskCrawler,
  // und der Himmel hat die Farbe des Dunstes
  const nebelFarbe = st.nebel?.[0] ?? st.himmel;
  const nebelSchraeg: [number, number] = st.nebel ? [st.nebel[1] + 16, st.nebel[2] + 16] : [999, 1000];
  const nebelHinter: [number, number] = HELL.test(region) ? [16, 62] : st.nebel ? [Math.min(6, st.nebel[1]), Math.min(36, st.nebel[2] + 8)] : [7, 40];
  if (!innen) szene.fog = new THREE.Fog(nebelFarbe, ...nebelSchraeg);
  const kamera = new THREE.PerspectiveCamera(30, 1, 6, 80);
  const VERSATZ = innen ? new THREE.Vector3(0, 13.5, 10.2) : new THREE.Vector3(0, 17.5, 14.5);
  // Dritte Person draußen und drinnen (drinnen mit Decke und voller Vorderwand); Winkel und Drehgeschwindigkeit sind Sache der Szene
  // Draußen dieselbe Kamera wie im TaskCrawler (schulter.ts): über der Schulter oder Draufsicht; zu Beginn Blick nach Norden.
  // Tiefer als im TaskCrawler: über der Schulter flacher und auf den Kopf der kleineren Figur gezielt, die Draufsicht niedriger und schräger
  const sch = neueSchulter();
  sch.blick = Math.PI;
  sch.neigung = SCHULTER_NEIGUNG;
  sch.abstand = ABSTAND;   // weiter weg als im TaskCrawler (6,5): die Welt wirkt größer, die Figur kleiner
  let kameraDreh = 0;
  const auge = new THREE.Vector3();
  let augeDa = false;
  // Kronen der Pilzwald-Bäume: von schräg oben verdecken sie den ganzen Wald, darum nur sichtbar, wenn die Kamera hinter der Figur steht (wie im TaskCrawler)
  const pwKronen: THREE.Object3D[] = [];
  // Höhle: Felswände von schräg oben halb so hoch (sonst sieht man nur Wand), hinter der Figur in voller Höhe bis zur Decke
  const hoehlenWaende: THREE.Object3D[] = [];
  // Drinnen: von schräg oben ein offenes Puppenhaus (niedrige Vorderwand, keine Decke), über der Schulter ein geschlossener Raum wie im TaskCrawler
  const innenHinter: THREE.Object3D[] = [], innenSchraeg: THREE.Object3D[] = [];
  /** Kamera über der Schulter: Wände und Decke, an denen sie heranrückt (draußen offen) */
  let schulterWelt: Parameters<typeof stelleSchulter>[7] = { m: ZELLE, wandHoehe: 0, decke: 0, kameraRand: 0.3, kopf: KOPF_M };
  const waehleKamera = () => {
    const hinter = kameraArt === "hinter";
    for (const m of pwKronen) m.visible = hinter;
    for (const m of hoehlenWaende) m.scale.y = hinter ? 1 : 0.5;
    for (const m of innenHinter) m.visible = hinter;
    for (const m of innenSchraeg) m.visible = !hinter;
    NAH.value = hinter ? 3.6 : 0;
    const nf = szene.fog as THREE.Fog | null, iso = isoJetzt();
    if (nf) [nf.near, nf.far] = hinter ? nebelHinter : iso ? [isoAbstand(isoAusschnitt) + 30, isoAbstand(isoAusschnitt) + 70] : nebelSchraeg;
    // draußen wie im TaskCrawler (55°, Maße in Feldern zu 1,4 m); drinnen die feste Schrägsicht auf den Raum; isometrisch fern und eng
    const fest = innen && !hinter;
    kamera.fov = iso ? ISO.sicht : fest ? 30 : SICHTFELD; kamera.near = iso ? isoAbstand(isoAusschnitt) - 45 : fest ? 6 : 0.2 / ZELLE; kamera.far = iso ? isoAbstand(isoAusschnitt) + 60 : fest ? 80 : 500 / ZELLE;
    maler.pixel(iso ? ISO.zeilen : 0);
    maler.bildton(filterTon());
    if (felsStoff && felsStoff.alphaToCoverage !== (fein && !iso)) {
      felsStoff.alphaToCoverage = fein && !iso; felsStoff.alphaHash = !felsStoff.alphaToCoverage; felsStoff.needsUpdate = true;
    }
    augeDa = false;
    kamera.updateProjectionMatrix();
  };
  waehleKamera();
  // Ferne: Himmelskuppel und Höhenzüge am Horizont für den Eindruck von Weite (nur draußen), folgt der Kamera
  const ferne = innen ? null : baueFerne(ton, { himmel: st.himmel, dunst: nebelFarbe, boden: st.grund }, 0.8 * 500 / ZELLE);
  if (ferne) szene.add(ferne);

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
  if (ferne) entsorgen.push(ferne.geometry, ferne.material as THREE.Material, (ferne.material as THREE.MeshBasicMaterial).map!);
  const sicht: Sicht = { ort: { value: new THREE.Vector3() }, r: { value: 0 } };
  const lader = new THREE.TextureLoader();
  const bildPfad = k.bild.replace(/\.png$/, "");
  const boden = await lader.loadAsync(`${bildPfad}_boden.jpg`);
  boden.colorSpace = THREE.SRGBColorSpace;
  boden.anisotropy = 8;
  entsorgen.push(boden);
  // Karte mit Umland: Den Boden der ganzen Landschaft malt der Browser, das feine Bild des Kerns liegt mit weichem Rand darüber
  const [kx, ky, kb, kh] = k.kern ?? [0, 0, k.breite, k.hoehe];
  let umlandFlaeche: THREE.Mesh | null = null;
  let rand: THREE.Texture | null = null, umlandWasser: HTMLCanvasElement | null = null;
  if (k.kern) {
    const gemalt = maleBoden3D(k, region, opts.saat ?? "");
    umlandWasser = gemalt.wasser;
    const weit = new THREE.CanvasTexture(gemalt.boden);
    weit.colorSpace = THREE.SRGBColorSpace;
    weit.anisotropy = 4;
    const weitStoff = stoff(3, null, { map: weit });
    const umland = (umlandFlaeche = new THREE.Mesh(bodenEbene(k.breite, k.hoehe, [k.breite / 2, k.hoehe / 2], gelaende, eben, k.stufen ? 5 : 2), weitStoff));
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
  /** Himmel: das Bild der Leere unten leuchtet ohne Licht, nachts wird es dunkler (setzeNachtIntern) */
  let himmelLeereStoff: THREE.MeshBasicMaterial | null = null;
  const flaeche = new THREE.Mesh(bodenEbene(kb, kh, [kx + kb / 2, ky + kh / 2], gelaende, eben, k.stufen ? 5 : 2), bodenStoff);
  flaeche.rotation.x = -Math.PI / 2;
  flaeche.position.set(kx + kb / 2, 0, ky + kh / 2);
  flaeche.receiveShadow = true;
  flaeche.renderOrder = -3;
  szene.add(flaeche);
  entsorgen.push(flaeche.geometry, bodenStoff);
  if (!innen && (k.region ?? ort) === "sky") {
    const luft = himmelLeere(k, opts.saat ?? "", kx, ky, kb, kh);
    himmelLeereStoff = luft.leereStoff;
    bodenStoff.alphaMap = luft.maske; bodenStoff.alphaTest = 0.5; bodenStoff.transparent = false; bodenStoff.needsUpdate = true;
    if (umlandFlaeche) {   // Umland: nur Rundweg und Wiesen daneben sind Boden, der Rest ist Luft
      const st3 = umlandFlaeche.material as THREE.MeshLambertMaterial;
      st3.alphaMap = luft.umlandMaske; st3.alphaTest = 0.5; st3.needsUpdate = true;
    }
    szene.add(luft.gruppe);
    entsorgen.push(...luft.entsorgen);
  } else if (!innen) {   // Umland jenseits des Kartenrands, tiefer als der Boden: keine zwei Flächen in einer Ebene
    const um = new THREE.Mesh(new THREE.PlaneGeometry(k.breite + 120, k.hoehe + 120), new THREE.MeshLambertMaterial({ color: st.grund }));
    um.rotation.x = -Math.PI / 2;
    um.position.set(k.breite / 2, -0.06, k.hoehe / 2);
    szene.add(um);
    entsorgen.push(um.geometry, um.material as THREE.Material);
  }

  // Wälder: gebaut wie der Pilzwald des TaskCrawlers (Boden, uralte Bäume, Unterholz, Glühwürmchen), 1 Feld = 1,4 m wie dort.
  // Der gemalte Boden des Bestiariums tritt dahinter zurück; Wasser, Brücken, Häuser und Wesen bleiben die des Bestiariums.
  let waldLand: Landschaft | null = null;
  const waldArt = innen || !pilzDa || !WALD_ART[region] ? undefined : { ...WALD_ART[region], hebung: k.stufen ? gelaende : undefined };
  if (waldArt) {
    const [{ pilzwaldLandschaft, PILZWALD }, { ladeKit }] = await Promise.all([import("@/components/gebaeude/frei/pilzwald"), import("@/components/gebaeude/frei/modelle")]);
    if (await ladeKit(PILZWALD)) waldLand = pilzwaldLandschaft(waldEbene(k), saatVon(ort), waldArt);
    if (waldLand) {
      waldLand.gruppe.scale.setScalar(1 / ZELLE);
      szene.add(waldLand.gruppe);
      flaeche.visible = false;
      if (umlandFlaeche) umlandFlaeche.visible = false;
      waldLand.gruppe.traverse(o => {
        if (/_(krone|flechten)$/.test(o.name)) { pwKronen.push(o); o.visible = kameraArt === "hinter"; }
        const m = o as THREE.Mesh;
        if (!m.isMesh && !(o as THREE.Points).isPoints) return;
        if (!m.geometry.userData.geteilt) entsorgen.push(m.geometry);
        for (const s of Array.isArray(m.material) ? m.material : [m.material]) { if ((o as THREE.InstancedMesh).isInstancedMesh) nahWeg(s); entsorgen.push(s); const map = (s as THREE.MeshLambertMaterial).map; if (map && !map.userData.geteilt) entsorgen.push(map); }
      });
      // Draufsicht: um die Figur verschwindet alles Hohe, wie im TaskCrawler (nach nahWeg: die Durchsicht hängt sich an)
      durchsichtFuer(waldLand.gruppe);
    }
  }

  // Höhlen und Minen (und die Höhlen im Gebirge): die Tropfsteinhöhle des TaskCrawlers mit Felswänden, Decke, Tropfsteinen, leuchtenden
  // Kristallen und See, dazu das Bergwerk der Karte. Der gemalte Boden und der Fels des Bestiariums treten dahinter zurück; Wesen, Leute,
  // Kisten und Stein bleiben die des Bestiariums. Die Decke mit ihren Zapfen sieht man nur hinter der Figur (von oben verdeckte sie alles).
  let hoehleLand: Landschaft | null = null;
  /** Lampen der Höhle: In finsteren Gebieten glimmen sie nur noch (siehe setzeNachtIntern und den Bildschritt) */
  const hoehlenLampen: THREE.PointLight[] = [];
  // Finstere Gebiete (licht.ts): immer volle Nacht und fast kein Umgebungslicht. Ohne Fackel sieht man dort nichts
  const finster = !innen && istFinster(k.region ?? regionVon(ort));
  if (!innen && region === "caves") {
    const [{ hoehlenLandschaft, HOEHLE }, { ladeKit }] = await Promise.all([import("@/components/gebaeude/frei/hoehlenwelt"), import("@/components/gebaeude/frei/modelle")]);
    if (await ladeKit(HOEHLE)) hoehleLand = hoehlenLandschaft(hoehlenEbene(k), saatVon(ort), (setze, lichter) => bergwerk(k, setze, lichter));
    if (hoehleLand) {
      hoehleLand.gruppe.scale.setScalar(1 / ZELLE);
      szene.add(hoehleLand.gruppe);
      flaeche.visible = false;
      hoehleLand.gruppe.traverse(o => {
        if (/^(decke|tropfstein\d|wurzeln)/.test(o.name)) { pwKronen.push(o); o.visible = kameraArt === "hinter"; }
        if (/^(wand|felsen)\d/.test(o.name)) { hoehlenWaende.push(o); o.scale.y = kameraArt === "hinter" ? 1 : 0.5; }
        const m = o as THREE.Mesh;
        if (!m.isMesh && !(o as THREE.Points).isPoints) return;
        if (!m.geometry.userData.geteilt) entsorgen.push(m.geometry);
        // Stoffe mit eigenem Shader (weltStoff: Felsen) sind zwischengespeichert und gehören auch dem TaskCrawler: Sie bleiben, wie sie sind
        for (const s of Array.isArray(m.material) ? m.material : [m.material]) { if ((o as THREE.InstancedMesh).isInstancedMesh && s.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) nahWeg(s); entsorgen.push(s); const map = (s as THREE.MeshLambertMaterial).map; if (map && !map.userData.geteilt) entsorgen.push(map); }
      });
      durchsichtFuer(hoehleLand.gruppe);
      hoehleLand.gruppe.traverse(o => { if ((o as THREE.PointLight).isPointLight) hoehlenLampen.push(o as THREE.PointLight); });
      // Über der Schulter: Die Felswände halten die Kamera im Gang, unter der Decke
      const ebene = hoehlenEbene(k);
      schulterWelt = {
        m: ZELLE, wandHoehe: 99, decke: 6.4, kameraRand: hoehleLand.kameraRand ?? 0.3, kopf: KOPF_M,
        frei: (ax, az, bx, bz, rand) => freieStrecke(ebene, ax * ZELLE, az * ZELLE, bx * ZELLE, bz * ZELLE, rand * ZELLE),
        schiebe: (x, z, r) => { const [a, c] = schiebeHeraus(ebene, x * ZELLE, z * ZELLE, r * ZELLE); return [a / ZELLE, c / ZELLE]; },
      };
    }
  }

  // Wasser: bewegte Lichtreflexe über der gemalten Fläche, nur wo die Maske Wasser zeigt (in der Höhle hat der See sein eigenes Wasser)
  const zeit = { value: 0 };
  const wasserflaechen: { maske: THREE.Texture; x: number; z: number; b: number; h: number }[] = [];
  const kernRaster = k.kern ? k.raster.slice(ky, ky + kh).map(zeile => zeile.slice(kx, kx + kb)) : k.raster;
  if (!innen && !hoehleLand && kernRaster.some(zeile => /[~l]/.test(zeile))) wasserflaechen.push({ maske: await lader.loadAsync(`${bildPfad}_wasser.png`), x: kx, z: ky, b: kb, h: kh });
  if (umlandWasser) {
    // im Kern gilt die feine Maske: dort die grobe löschen
    const u = umlandWasser.getContext("2d")!, q = umlandWasser.width / k.breite;
    u.fillStyle = "#000"; u.fillRect(kx * q, ky * q, kb * q, kh * q);
    // Himmel: Teiche des Umlands, die in der Luft lägen, glänzen nicht
    if ((k.region ?? ort) === "sky") {
      const land = himmelLand(k);
      for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) if (!land[y * k.breite + x]) u.fillRect(x * q, y * q, q, q);
    }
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
  let lichtbahnen: THREE.MeshBasicMaterial | null = null;
  const FUNKEN: Record<string, [number, number]> = { forest: [0xffe9a0, 120], mythic_forest: [0xfff0a0, 160], graveyard: [0xa8d8ff, 90], dark_forest: [0xc8ffb0, 70], moor: [0xb8ffd0, 110], caves: [0xffd890, 60], underworld: [0xff8a40, 90] };
  if (!innen && FUNKEN[ton] && fein && !opts.ruhig) {
    const [funkenTon, anzahl] = FUNKEN[ton];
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
      uniforms: { zeit, farbe: { value: new THREE.Color(funkenTon) } },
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

  // Lichtbahnen durchs Laub (wie im Pilzwald des TaskCrawler): schräge, weiche Bänder, die zur Sonne zeigen; nachts verschwinden sie
  if (!innen && WALD_BAHN[region] && fein && !opts.ruhig) {
    const rnd = zufallAus(ort + ":bahnen");
    const hochV = new THREE.Vector3(0, 1, 0);
    const zurSonne = new THREE.Quaternion().setFromUnitVectors(hochV, new THREE.Vector3(-0.45, 0.72, -0.5).normalize());
    const c = document.createElement("canvas");
    c.width = 64; c.height = 256;
    const cx = c.getContext("2d")!;
    const senk = cx.createLinearGradient(0, 256, 0, 0);
    senk.addColorStop(0, "#000"); senk.addColorStop(0.12, "#fff"); senk.addColorStop(0.6, "#bbb"); senk.addColorStop(1, "#000");
    cx.fillStyle = senk; cx.fillRect(0, 0, 64, 256);
    const quer = cx.createLinearGradient(0, 0, 64, 0);
    quer.addColorStop(0, "rgba(0,0,0,1)"); quer.addColorStop(0.5, "rgba(0,0,0,0)"); quer.addColorStop(1, "rgba(0,0,0,1)");
    cx.fillStyle = quer; cx.fillRect(0, 0, 64, 256);
    const verlauf = new THREE.CanvasTexture(c);
    const bahn = new THREE.PlaneGeometry(1, 1);
    bahn.translate(0, 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({ color: WALD_BAHN[region][0], transparent: true, opacity: WALD_BAHN[region][1], blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, alphaMap: verlauf });
    const stuecke: THREE.Matrix4[] = [];
    for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) {
      if (rnd() > 0.03) continue;
      const lang = 9 + rnd() * 5, breit = 0.6 + rnd() * 1.4;
      for (const d2 of [0, Math.PI / 2]) {
        const q = zurSonne.clone().multiply(new THREE.Quaternion().setFromAxisAngle(hochV, d2 + rnd()));
        stuecke.push(new THREE.Matrix4().compose(new THREE.Vector3(x + rnd(), 0, y + rnd()), q, new THREE.Vector3(breit, lang, 1)));
      }
    }
    if (stuecke.length) {
      const im = new THREE.InstancedMesh(bahn, mat, stuecke.length);
      stuecke.forEach((m4, i) => im.setMatrixAt(i, m4));
      im.frustumCulled = false;
      szene.add(im);
      entsorgen.push(bahn, mat, verlauf);
      lichtbahnen = mat;
    }
  }

  // Bausatz als Instanzen; je Teil-Art ein Stoff mit eigener Oberflächenstruktur
  const STOFF: Record<string, THREE.Material> = {
    wand: stoff(0, sicht, { vertexColors: true }), ding: stoff(0, sicht, { vertexColors: true }), stamm: stoff(0, sicht, { vertexColors: true }),
    dach: stoff(1, sicht, { vertexColors: true }), krone: stoff(2, sicht, { vertexColors: true }), tuch: stoff(0, sicht, { vertexColors: true, side: THREE.DoubleSide }),
    licht: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    wasser: wasserStoff(zeit),
    // Pilzwald-Baukasten: Flechten, Lamellen und Wedel sind Flächen ohne Dicke
    flechten: stoff(2, sicht, { vertexColors: true, side: THREE.DoubleSide }), lamellen: stoff(0, sicht, { vertexColors: true, side: THREE.DoubleSide }), wedel: stoff(2, sicht, { vertexColors: true, side: THREE.DoubleSide }),
  };
  entsorgen.push(...Object.values(STOFF));
  // Bäume: in der Draufsicht verschwindet um die Figur alles Hohe wie im TaskCrawler (durchsicht.ts); Häuser behalten den Kreis um die Figur
  if (!innen) for (const t of ["krone", "stamm", "flechten", "wedel", "lamellen"]) durchsicht(STOFF[t]);
  // Häuser werden nicht angeschnitten (sie sind innen hohl): Sie verdeckt der Sichtkreis um die Figur
  const hindernisse: THREE.Object3D[] = [];
  const alle = plaetze(ort, k, opts.detail, opts.kamera === "iso" && !k.innen);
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
  const bauten = new Map<string, Gebaeude3D>();   // Gebäude je Platz
  // Fenster der Fachwerkhäuser: am Tag gedämpftes Glas, in der Dämmerung gehen die Lichter an
  const fensterStoff = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: 0x808080 });
  entsorgen.push(fensterStoff);
  for (const [key, liste] of nachModell) {
    const modell = key.slice(0, key.indexOf("|"));
    for (const [teil, g] of teileVon.get(modell) ?? []) {
      {
      // Palmwedel sind flach und einseitig, ihre Normalen zeigen nach unten: von oben sähe man sie schwarz. Beidseitig wie die Wedel.
      const palmwedel = modell.startsWith("tcpalme") && teil === "krone";
      const gw = palmwedel ? g.clone() : g;
      if (palmwedel) { gw.computeVertexNormals(); entsorgen.push(gw); }   // Normalen aus der Drehrichtung, beidseitig zum Auge gedreht
      const mesh = new THREE.InstancedMesh(gw, palmwedel ? STOFF.wedel : teil === "licht" && (modell.startsWith("fachwerk") || EIGENBAU.test(modell)) ? fensterStoff : STOFF[teil] ?? STOFF.wand, liste.length);
      const fassung = streifenFuer(ton, teil);   // Farbfassung der Region (fassung.ts)
      const gefaerbt = teil === "dach" || teil === "krone" || palmwedel || teil === "tuch" || !!fassung || liste.some(p => p.farben?.[teil] !== undefined);
      // Nachbarhäuser, deren Dächer und Wände sich überlappen (Traufe, Giebel), liegen sonst genau in einer Ebene und flackern (Z-Fighting):
      // Jedes Gebäude sitzt deshalb um einen winzigen, festen Betrag höher oder tiefer, je nach Platz
      const gebaeude = /^(df|fachwerk|kd|kb_|jp_minka|jp_schrein|jp_teehaus|jp_pagode|fw|steinhaus|gildenhaus|rathaus|kathedrale|bibliothek|scheune|muehle|burg|wehrturm|stadttor|turm|markise|wueste_turm|meer_|eis_|himmel_|regen_tempel)/.test(modell);
      liste.forEach((p, n) => {
        const versatz = gebaeude ? (((Math.round(p.x * 7) * 31 + Math.round(p.z * 7) * 17) >>> 0) % 11) * 0.006 : 0;
        hilfe.position.set(p.x, gelaende(p.x, p.z) + (p.y ?? 0) + versatz, p.z);
        hilfe.rotation.set(0, p.r ?? 0, 0);
        const schmal = p.schmal?.[teil] ?? 1;
        hilfe.scale.set((p.s ?? 1) * schmal, (p.s ?? 1) * (p.sy ?? 1), (p.s ?? 1) * schmal);
        hilfe.updateMatrix();
        mesh.setMatrixAt(n, hilfe.matrix);
        if (!innen && (gebaeude || modell === "stand")) {
          const platz = `${p.x}|${p.z}`, bau = bauten.get(platz) ?? bauten.set(platz, { kasten: new THREE.Box3(), stuecke: [], flach: 0 }).get(platz)!;
          if (!g.boundingBox) g.computeBoundingBox();
          bau.kasten.union(g.boundingBox!.clone().applyMatrix4(hilfe.matrix));
          bau.stuecke.push([mesh, n, hilfe.matrix.clone(), teil === "dach"]);
        }
        if (gefaerbt) {
          const grund = p.farben?.[teil] ?? (teil === "tuch" ? p.tuch : undefined) ?? p.farbe ?? 0xffffff;
          mesh.setColorAt(n, farbe.setHex(fassung ? faerbe(grund, fassung) : grund));
        }
      });
      mesh.castShadow = teil !== "licht" && teil !== "wasser" && modell !== "kornfeld";
      mesh.receiveShadow = teil !== "licht" && teil !== "krone";
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      if (modell.startsWith("pw") && (teil === "krone" || teil === "flechten")) { pwKronen.push(mesh); mesh.visible = kameraArt === "hinter"; }
      szene.add(mesh);
      entsorgen.push(mesh);
      if (teil !== "licht" && teil !== "wasser" && teil !== "tuch" && !/^(brueckenkopf|m_kerze|m_buecher|m_geschirr|m_leuchter|m_treppe|bruecke|zaun|falltuer|stein|ptportal|stumpf|stamm|busch|kornfeld|kai|pilzring|heu|laterne|jp_laterne|jp_torii|kb_totem|kb_pailou|kb_stufenbrunnen|kdtotem|kdpailou|kdstufenbrunnen|kdtorii|kdsteinlaterne|kdtopf|kdflachmarkise|fahne|tcbusch|tcstumpf|tcfels|tcschilf)/.test(modell)) hindernisse.push(mesh);
      }
    }
  }
  // Was in der Luft treibt: Schnee, Blüten, Sand, Asche (treiben.ts)
  const treiben = !innen && fein && !opts.ruhig ? baueTreiben(ton, zufallAus(ort + ":treiben")) : null;
  if (treiben) { szene.add(treiben.objekt); entsorgen.push({ dispose: () => treiben.frei() }); }

  // Steht ein Haus zwischen Figur und Kamera, duckt es sich bis auf den Grundriss: Die Kamera bleibt, wo sie ist, und gerät nie hinein
  const geduckt = new THREE.Matrix4();
  const duckeHaeuser = (dt: number) => {
    const weit = (Math.cos(sch.neigung) * sch.abstand) / ZELLE;
    const kx = blick.x - Math.sin(sch.blick) * weit, kz = blick.z - Math.cos(sch.blick) * weit;
    for (const bau of bauten.values()) {
      const ziel = kameraArt === "hinter" && !streckeFrei(bau.kasten, blick.x, blick.z, kx, kz, 0.5) ? 1 : 0;
      if (bau.flach === ziel) continue;
      bau.flach = Math.abs(ziel - bau.flach) < 0.02 ? ziel : bau.flach + (ziel - bau.flach) * Math.min(1, dt * 8);
      const hoch = 1 - 0.92 * bau.flach;
      for (const [mesh, n, urspruenglich, dach] of bau.stuecke) {
        const e = geduckt.copy(urspruenglich).elements;
        // Wände sinken bis auf den Sockel, das Dach verschwindet ganz (als flache Platte läge es im Weg)
        const breit = dach ? 1 - bau.flach : 1;
        e[0] *= breit; e[1] *= breit; e[2] *= breit; e[8] *= breit; e[9] *= breit; e[10] *= breit;
        const h = dach ? 1 - bau.flach : hoch;
        e[4] *= h; e[5] *= h; e[6] *= h;
        mesh.setMatrixAt(n, geduckt);
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  };

  // Fels »V« als Gelände: Wände steigen in Stufen an (vorn niedrig, damit sie den Gang nicht verdecken), oben eine Hochfläche.
  // So sieht eine Schlucht wie eine Schlucht aus, und zwischen den Felsen bleiben keine schwarzen Löcher.
  let felsHoehe: (x: number, z: number) => number = () => 0;
  if (!innen && !hoehleLand && k.raster.some(zeile => zeile.includes("V"))) {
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
      orte.push(wx, h + gelaende(wx, wz), wz);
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

  // Höhenstufen (topografie.py): Felswände auf jeder Stufenkante, Steinstufen auf den Treppen
  if (!innen && k.stufen) {
    const g = klippenWaende(k, gelaende, region);
    // Deckkraft je Ecke: mit Kantenglättung weich (alphaToCoverage), ohne sie (sparsam, isometrisch) gestreut (alphaHash, wie ein Raster)
    const m = stoff(0, sicht, { vertexColors: true, flatShading: true, stoff: 0.45, alphaToCoverage: fein && !isoJetzt(), alphaHash: !fein || isoJetzt(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    felsStoff = m;
    const wand = new THREE.Mesh(g.waende, m);
    wand.receiveShadow = true;
    szene.add(wand);
    const sm = stoff(0, sicht, { vertexColors: true, flatShading: true, stoff: 0.6 });
    const stufen = new THREE.Mesh(g.stufen, sm);
    stufen.castShadow = stufen.receiveShadow = true;
    szene.add(stufen);
    entsorgen.push(g.waende, g.stufen, m, sm);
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
    const vorn = (y1: number, liste: THREE.Object3D[]) => {
      if (ausgang) {
        liste.push(kiste(ox - 0.5, oy + h, ausgang.p[0], oy + h + 0.3, 0, y1, wand));
        liste.push(kiste(ausgang.p[0] + 1, oy + h, ox + b + 0.5, oy + h + 0.3, 0, y1, wand));
        if (y1 > 1.8) liste.push(kiste(ausgang.p[0], oy + h, ausgang.p[0] + 1, oy + h + 0.3, 1.65, y1, wand));   // Sturz über der Tür
      } else liste.push(kiste(ox - 0.5, oy + h, ox + b + 0.5, oy + h + 0.3, 0, y1, wand));
    };
    vorn(0.45, innenSchraeg);
    vorn(hoch, innenHinter);
    // Decke mit Balken
    const decke = kiste(ox - 0.5, oy - 0.5, ox + b + 0.5, oy + h + 0.3, hoch, hoch + 0.12, wand);
    decke.receiveShadow = false;
    innenHinter.push(decke);
    for (let z = oy + 1; z < oy + h; z += 2) innenHinter.push(kiste(ox, z - 0.1, ox + b, z + 0.1, hoch - 0.18, hoch, balken));
    for (const m of innenHinter) m.visible = kameraArt === "hinter";
    for (const m of innenSchraeg) m.visible = kameraArt !== "hinter";
    // Wände für die Kamera: der Raum ist frei, alles ringsum Wand, die Tür ein Durchgang
    const eb = ox + b + 2, eh = oy + h + 2;
    const raumArt = new Uint8Array(eb * eh).fill(WAND);
    for (let y = oy; y < oy + h; y++) for (let x = ox; x < ox + b; x++) raumArt[y * eb + x] = PLATZ;
    if (ausgang) raumArt[(oy + h) * eb + ausgang.p[0]] = PLATZ;
    const raumEbene = { b: eb, h: eh, art: raumArt, wasser: new Uint8Array(eb * eh), start: [ox, oy], ziel: [ox, oy], raeume: [] } as unknown as FreiEbene;
    schulterWelt = {
      m: ZELLE, wandHoehe: 99, decke: hoch * ZELLE, kameraRand: 0.3, kopf: KOPF_M,
      frei: (ax, az, bx, bz, rand) => freieStrecke(raumEbene, ax * ZELLE, az * ZELLE, bx * ZELLE, bz * ZELLE, rand * ZELLE),
      schiebe: (x, z, r) => { const [a, c] = schiebeHeraus(raumEbene, x * ZELLE, z * ZELLE, r * ZELLE); return [a / ZELLE, c / ZELLE]; },
    };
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
      l.position.set(p.x, 1.9 + gelaende(p.x, p.z), p.z);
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
      kg.position.set(p.x, 1.0 + gelaende(p.x, p.z), p.z);   // Spitze oben an der Lampe, Öffnung unten am Boden
      kg.visible = false; kg.renderOrder = 5;
      const lc = new THREE.Mesh(lacheGeo, lacheMat);
      lc.rotation.x = -Math.PI / 2; lc.position.set(p.x, 0.04 + gelaende(p.x, p.z), p.z); lc.visible = false; lc.renderOrder = 4;
      szene.add(kg, lc);
      kegel.push(kg, lc);
    }
    // Vor den Fenstern der Häuser liegt nachts ein warmer Schein
    for (const p of alle) {
      if (!p.modell.startsWith("fachwerk") && !EIGENBAU.test(p.modell)) continue;
      for (const dx of [-1.3, 1.3]) {
        const lc = new THREE.Mesh(lacheGeo, lacheMat);
        lc.rotation.x = -Math.PI / 2; lc.scale.setScalar(0.65); lc.position.set(p.x + dx, 0.05 + gelaende(p.x + dx, p.z + 2), p.z + 2); lc.visible = false; lc.renderOrder = 4;
        szene.add(lc);
        kegel.push(lc);
      }
    }
  }
  const tagFarben = { himmel: new THREE.Color(st.himmel), boden: new THREE.Color(st.boden), sonne: new THREE.Color(st.sonne), grund: new THREE.Color(st.grund) };
  const nachtFarben = { himmel: new THREE.Color(0x6f86c4), boden: new THREE.Color(0x3a4660), sonne: new THREE.Color(0x9db4ff), grund: new THREE.Color(0x0c1220) };
  const mischen = (a: THREE.Color, b: THREE.Color, t: number, ziel: THREE.Color) => ziel.copy(a).lerp(b, t);
  const nebelTag = innen ? null : new THREE.Color(nebelFarbe);
  /** Belichtung und CSS-Filter zur Tageszeit: bis ins Dunkelgraue entsättigt (das warme Laternenlicht bleibt kräftig); Höhlen tiefer */
  const farbStimmung = () => {
    maler.belichtung(tagBelichtung * (finster ? 0.7 : 1 - NACHT.dunkler * nachtGrad));
    canvas.style.filter = finster ? "saturate(0.42) contrast(1.05)" : nachtGrad > 0.02 ? `saturate(${(1 - NACHT.farblos * nachtGrad).toFixed(2)}) contrast(${(1 + 0.05 * nachtGrad).toFixed(2)})` : "";
  };
  const setzeNachtIntern = (grad: number) => {
    if (innen) return;
    // Der Mythische Wald liegt immer in der Dämmerung: Er ist nie heller als ein Viertel Nacht, auch am Tag
    const g = finster ? 1 : Math.max(region === "mythic_forest" ? 0.3 : 0, Math.min(1, grad));
    // Dämmerung: Tag und Nacht blenden stufenlos über; Laternen gehen an, sobald es merklich dunkelt (an/aus löst nur einmal Shader aus)
    nachtGrad = g;
    fensterStoff.color.setScalar(0.5 + 0.5 * g);
    himmelLeereStoff?.color.setRGB(1 - 0.72 * g, 1 - 0.66 * g, 1 - 0.5 * g);
    treiben?.nacht(g);
    mischen(tagFarben.himmel, nachtFarben.himmel, g, hemi.color); mischen(tagFarben.boden, nachtFarben.boden, g, hemi.groundColor);
    hemi.intensity = st.hemi + (NACHT.hemi - st.hemi) * g;
    // Kein Sonnenlicht in der Nacht: nur noch ein schwacher, kühler Mond mit weichem, hellem Schatten
    mischen(tagFarben.sonne, nachtFarben.sonne, g, sonne.color); sonne.intensity = st.staerke + (NACHT.mond - st.staerke) * g;
    // Ferne und Dunst gehen mit in die Nacht
    if (ferne) (ferne.material as THREE.MeshBasicMaterial).color.setHex(0xffffff).lerp(new THREE.Color(NACHT.ferne), g);
    if (bildton.dunst) bildton.dunst.farbe = new THREE.Color(st.nebel?.[0] ?? st.himmel).lerp(new THREE.Color(NACHT.dunst), g).getHex();
    maler.bildton(filterTon());
    mischen(kameraArt === "hinter" && nebelTag ? nebelTag : tagFarben.grund, nachtFarben.grund, g, szene.background as THREE.Color);
    if (szene.fog && nebelTag) mischen(nebelTag, nachtFarben.grund, g, (szene.fog as THREE.Fog).color);
    // Wasser ist unbeleuchtet: nachts dunkler und mit blassen Glanzlichtern, sonst leuchtet es hell durch die Nacht
    for (const gm of glanzStoffe) gm.uniforms.hell.value = 1 - 0.85 * g;
    const wasser = STOFF.wasser as THREE.MeshBasicMaterial;
    wasser.color.setScalar(1 - 0.7 * g);
    (wasser.userData.hell as { value: number }).value = 1 - 0.85 * g;
    if (lichtbahnen) lichtbahnen.opacity = WALD_BAHN[region][1] * (1 - g);
    if (bodenNebel) {   // Bodennebel nachts dunkel und dünner: kaum noch ein heller Schleier
      bodenNebel.m.uniforms.farbe.value.copy(bodenNebel.ton).lerp(new THREE.Color(0x0d111c), 0.93 * g);
      bodenNebel.m.uniforms.dichte.value = bodenNebel.dichte * (1 - 0.3 * g);
    }
    const brennt = g > 0.35;
    for (const m of kegel) { m.visible = g > 0.1; ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (m.geometry.type === "ConeGeometry" ? 0.12 : 0.5) * Math.min(1, g * 1.3); }
    for (const l of laternen) { l.visible = brennt; l.intensity = 26 * Math.max(0, Math.min(1, (g - 0.35) / 0.4)); }
    farbStimmung();
    if (finster) {   // Höhle: Himmel und Mond fast aus, alles schwarz; die Fackel (und leuchtende Wesen) machen das einzige Licht
      // Höhlen behalten das alte, tiefe Dunkel (das hellere Nachtlicht gilt nur unter freiem Himmel)
      hemi.color.setHex(0x2c3452); hemi.groundColor.setHex(0x14171f);
      hemi.intensity = 0.025; sonne.intensity = 0.015;
      if (bildton.dunst) { bildton.dunst.farbe = 0x08080c; maler.bildton(filterTon()); }
      (szene.background as THREE.Color).setRGB(0.008, 0.008, 0.012);
      if (szene.fog) (szene.fog as THREE.Fog).color.setRGB(0.008, 0.008, 0.012);
    }
  };
  let steinSchein: THREE.PointLight | null = null;
  if (k.stein && fein) {   // der Teleportstein wirft blaues Licht auf seine Umgebung
    steinSchein = new THREE.PointLight(0x68c0ff, 10, 5.5, 1.6);
    steinSchein.position.set(k.stein[0] + 0.5, 1.1 + gelaende(k.stein[0] + 0.5, k.stein[1] + 0.5), k.stein[1] + 0.5);
    szene.add(steinSchein);
  }
  // Wirbel über dem Becken des Portals (nexus.ts): ein Körper im Raum statt des CSS-Wirbels, damit er aus jedem Blickwinkel auf dem Becken sitzt
  let nexus: Nexus | null = null;
  if (k.stein && portalDa) {
    nexus = baueNexus();
    nexus.gruppe.position.set(k.stein[0] + 0.5, gelaende(k.stein[0] + 0.5, k.stein[1] + 0.5), k.stein[1] + 0.5);
    nexus.gruppe.scale.setScalar(1 / ZELLE);
    szene.add(nexus.gruppe);
    entsorgen.push(...nexus.frei);
  }
  // Wirbel in den Ruinenbögen, die in ein Verlies führen (setzeWirbel): flach im Durchgang wie im 2D-Bild, ohne Splitter.
  // Das Bogenmodell (bestiarium.glb) misst in Feldern, sein Durchgang ist gut 1,3 Felder breit.
  const boegen = new Map<string, Nexus>();
  const BOGEN_MASS = 0.9;
  const gibFrei = (n: Nexus) => { for (const e of n.frei) e.dispose(); };

  // Leute als 3D-Figuren: stehen in der Szene, werfen Schatten und verschwinden richtig hinter Häusern
  const leute: THREE.Object3D[] = [];
  /** Figuren nach Kennung und wohin sie gerade gehen (Feldmitte) */
  const leuteNach = new Map<string, { g: THREE.Object3D; x: number; z: number; avatar: boolean; art: "idle" | "lauf" }>();
  /** Figuren wie im TaskCrawler (Maßstab 1,4 in Metern), hier etwas kleiner (FIGUR_MASS) und in Feldern zu 1,4 m */
  const aufMass = (g: THREE.Object3D) => {
    g.scale.setScalar((1.4 * FIGUR_MASS) / ZELLE);
    g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = !o.userData.umriss; });
  };
  for (const person of opts.personen) {
    let g: THREE.Object3D;
    if (typeof person.figur === "string") {
      // Verstecke (Truhe, Fass, Stumpf, Korb, Lore, Rucksack) und ihre Mimiken; fehlt ein Modell im Bausatz, steht die Truhe da
      const gg = geo.get(`${person.figur}_ding`) ?? geo.get(person.figur.startsWith("mimik") ? "mimik_ding" : "truhe_ding");
      if (!gg) continue;
      g = new THREE.Mesh(gg, STOFF.ding);
      g.castShadow = true;
      if (person.figur === "lexi") g.scale.setScalar(FIGUR_MASS);   // Lexi ist eine der Leute: so klein wie sie
      if (person.figur === "lexi" || person.figur.startsWith("mimik")) g.userData.wippt = person.p[0] * 1.7;
    } else {
      const a = baueAvatar(person.figur);
      aufMass(a);
      a.userData.beiModell = () => aufMass(a);
      g = a;
    }
    g.position.set(person.p[0] + 0.5, gelaende(person.p[0] + 0.5, person.p[1] + 0.5), person.p[1] + 0.5);
    szene.add(g);
    leute.push(g);
    leuteNach.set(person.id, { g, x: person.p[0] + 0.5, z: person.p[1] + 0.5, avatar: typeof person.figur !== "string", art: "idle" });
  }

  // Figur: die animierte 3D-Figur aus dem TaskCrawler, auf Feldgröße gebracht
  const baueFigur = (a: Avatar) => {
    const f = baueAvatar(a);
    aufMass(f);
    f.userData.beiModell = () => aufMass(f);
    return f;
  };
  let figurAvatar = opts.avatar ?? ladeAvatar();
  let figur = baueFigur(figurAvatar);
  const halter = new THREE.Group();
  let fackelLicht: THREE.PointLight | null = null;
  halter.add(figur);
  szene.add(halter);
  // weicher Bodenschatten unter der Figur, auch ohne Schattenkarte
  const fleckG = new THREE.CircleGeometry(0.34 * FIGUR_MASS, 20);
  const fleckM = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
  const fleck = new THREE.Mesh(fleckG, fleckM);
  fleck.rotation.x = -Math.PI / 2;
  fleck.position.y = 0.045;
  halter.add(fleck);
  entsorgen.push(fleckG, fleckM);

  const l0 = lageFn();
  halter.position.set(l0.x, gelaende(l0.x, l0.y), l0.y);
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
  let blickHoehe = gelaende(l0.x, l0.y);   // Höhe des Bodens unter dem Blickpunkt (Gebirge), der Figur sacht nachgeführt
  let winkel = 0, art: "idle" | "lauf" | null = null, grundmass = 0;

  // Die frühere Nachbearbeitung (Miniatur-Unschärfe, warme Farben, Rand) macht jetzt der Malfilter

  let beiBild: (() => void) | null = null;
  let an = true, zuletzt = performance.now(), anfrage = 0, neuMessen = false;
  const groesse = () => {
    // Der Canvas gehört allen Szenen gemeinsam: Maßgeblich ist, was der Renderer jetzt wirklich hat, nicht was diese Szene zuletzt
    // gesehen hat. Sonst malt eine aus dem Speicher geholte Szene nach einem Wechsel (zum Beispiel aus einem Duell zurück) in eine
    // Ecke des Canvas. Ist der Canvas noch nicht im Layout (Größe 0), wird nicht gemalt, statt eine Ersatzgröße zu nehmen.
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    // Der Malfilter wählt die Bildgröße (höchstens 720 Zeilen) und setzt sie am gemeinsamen Renderer
    if (buehne.mass[0] !== w || buehne.mass[1] !== h || neuMessen) { buehne.mass = [w, h]; maler.groesse(w, h); }
    pr = canvas.width / w;
    if (Math.abs(kamera.aspect - w / h) > 1e-6 || neuMessen) {
      neuMessen = false;
      kamera.aspect = w / h;
      kamera.updateProjectionMatrix();
      messeAbdruck();
    }
    return true;
  };
  const v = new THREE.Vector3();
  // Isometrisch: Abstand so, dass der Ausschnitt (in Feldern) die Bildhöhe füllt; der Blickpunkt rastet auf die Pixel des kleinen Bilds
  // ein, sonst flimmern die Kanten beim Laufen
  const isoRechts = new THREE.Vector3(Math.cos(ISO.gier), 0, -Math.sin(ISO.gier));
  const isoZurueck = new THREE.Vector3(Math.sin(ISO.gier) * Math.cos(ISO.neigung), Math.sin(ISO.neigung), Math.cos(ISO.gier) * Math.cos(ISO.neigung));
  const isoOben = new THREE.Vector3().crossVectors(isoZurueck, isoRechts);
  const isoDreh = new THREE.Quaternion().setFromEuler(new THREE.Euler(-ISO.neigung, ISO.gier, 0, "YXZ"));
  const stelleIso = (t: number) => {
    auge.lerp(blick, Math.min(1, t * 6));
    const abstand = isoAbstand(isoAusschnitt);
    const texel = isoAusschnitt / Math.max(1, canvas.height);
    const r = Math.round(auge.dot(isoRechts) / texel) * texel - auge.dot(isoRechts);
    const o = Math.round(auge.dot(isoOben) / texel) * texel - auge.dot(isoOben);
    kamera.position.copy(auge).addScaledVector(isoRechts, r).addScaledVector(isoOben, o).addScaledVector(isoZurueck, abstand);
    kamera.quaternion.copy(isoDreh);
    if (Math.abs(kamera.near - (abstand - 45)) > 0.5) {
      kamera.near = Math.max(1, abstand - 45); kamera.far = abstand + 60; kamera.updateProjectionMatrix();
      const nf = szene.fog as THREE.Fog | null;
      if (nf) [nf.near, nf.far] = [abstand + 30, abstand + 70];
    }
  };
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
    halter.position.set(l.x, gelaende(l.x, l.y), l.y);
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
      l.g.position.y = gelaende(l.g.position.x, l.g.position.z);
      const art = geht ? "lauf" : "idle";
      if (l.avatar && art !== l.art) { bewegeAvatar(l.g, art); l.art = art; }
    }
    if (!opts.ruhig) for (const g of leute) if (g.userData.wippt !== undefined) g.position.y = gelaende(g.position.x, g.position.z) + Math.sin(zeit.value * 1.8 + g.userData.wippt) * 0.025 + 0.025;
    const f = opts.ruhig ? 1 : 1 - Math.exp(-dt * 7);
    if (innen && kameraArt !== "hinter") {
      blick.x += (klemmX(halter.position.x) - blick.x) * f;
      blick.z += (klemmZ(halter.position.z) - blick.z) * f;
      kamera.position.copy(blick).add(VERSATZ);
      kamera.lookAt(blick.x, 0.7, blick.z);
    } else {
      // wie im TaskCrawler: A/D (bzw. Q/R) drehen, auf einem Weg schwenkt die Kamera sacht hinter die Figur
      if (kameraDreh) sch.blick += kameraDreh * DREHEN * dt;
      else if (kameraArt === "hinter" && l.folgt) schwenkeHinter(sch, Math.sin(winkel), Math.cos(winkel), dt);
      // im Gebirge folgt die Kamera der Höhe des Bodens, sacht, damit sie über Kuppen nicht wackelt
      blickHoehe += (halter.position.y - blickHoehe) * (opts.ruhig || !augeDa ? 1 : Math.min(1, dt * 5));
      blick.set(halter.position.x, blickHoehe, halter.position.z);
      if (!augeDa) { auge.copy(blick); augeDa = true; }
      const t = opts.ruhig || auge.distanceTo(blick) > 40 ? 1 : dt;
      if (kameraArt === "hinter") stelleSchulter(kamera, sch, auge, blick.x, blick.z, blickHoehe, t, schulterWelt);
      else if (kameraArt === "iso") stelleIso(t);
      else stelleDraufsicht(kamera, sch, auge, blick.x, blick.z, t, ZELLE, DRAUF_HOEHE, DRAUF_HANG, blickHoehe);
      duckeHaeuser(dt);
      treiben?.folge(zeit.value, blick.x, blick.z);
    }
    kamera.updateMatrixWorld();
    // Durchsicht des TaskCrawlers (durchsicht.ts) in der Draufsicht; die Sicht-Karte (nur Gesehenes hell) gibt es hier nicht
    DURCHSICHT.uDsAn.value = !innen && kameraArt !== "hinter" ? 1 : 0;
    DURCHSICHT.uDsSichtAn.value = 0;
    DURCHSICHT.uDsSpieler.value.set(blick.x, blick.y, blick.z);
    // Von hinten: Bäume zwischen Kamera und Figur werden durchsichtig (im Finsterwald und Forst steht sonst ein Stamm davor)
    const vonHinten = !innen && !finster && (kameraArt === "hinter" || kameraArt === "iso");   // isometrisch: Bäume vor der Figur (im Südosten)   // nicht in Höhlen: dort stünden sonst die Wände offen
    DURCHSICHT.uDsStrahl.value = vonHinten ? 1 : 0;
    DURCHSICHT.uDsRadius.value = vonHinten ? (kameraArt === "iso" ? 2.4 : 1.5) : DS_RADIUS / ZELLE;
    DURCHSICHT.uDsHoehe.value = (vonHinten ? 0.45 : DS_HOEHE / ZELLE) + halter.position.y;   // über dem Boden der Figur (im Gebirge nicht null)
    sonne.target.position.copy(blick);
    sonne.position.set(blick.x - 11, 16 + blick.y, blick.z + 9);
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
    waldLand?.takt?.(zeit.value);
    hoehleLand?.takt?.(zeit.value);
    hoehleLand?.lichter?.(halter.position.x * ZELLE, halter.position.z * ZELLE, zeit.value);
    if (finster) for (const l of hoehlenLampen) l.intensity *= 0.12;   // die Lampen der Höhle glimmen nur
    nexus?.takt(opts.ruhig ? 0 : dt);
    for (const b of boegen.values()) b.takt(opts.ruhig ? 0 : dt);
    // Durchsicht um die Figur: Bildschirmort und Tiefe der Figur (Brusthöhe)
    v.set(halter.position.x, 0.7, halter.position.z).project(kamera);
    sicht.ort.value.set((v.x + 1) / 2 * canvas.width, (v.y + 1) / 2 * canvas.height, (v.z + 1) / 2);
    sicht.r.value = canvas.height * (kameraArt === "hinter" ? 0.12 : 0.085);
    ferne?.position.copy(kamera.position);
    maler.male(szene, kamera);
    beiBild?.();
  };
  bild();

  const strahl = new THREE.Raycaster();
  const ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const punkt = new THREE.Vector3();
  return {
    aufSchirm(x, y, hoehe = 0) {
      const boden = gelaende(x, y);
      v.set(x, boden + hoehe, y).project(kamera);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const abstand = kamera.position.distanceTo(punkt.set(x, boden + hoehe, y));
      const feld = h / (2 * Math.tan((kamera.fov * Math.PI) / 360) * abstand);
      return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, feld, sichtbar: v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.25 };
    },
    punktBei(cx, cy) {
      const r = canvas.getBoundingClientRect();
      strahl.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), kamera);
      strahl.far = Infinity;
      // auf dem Gelände: die Ebene zweimal auf die Höhe des Bodens am Treffpunkt nachziehen
      ebene.constant = -halter.position.y;
      let p = strahl.ray.intersectPlane(ebene, new THREE.Vector3());
      for (let n = 0; n < 2 && p; n++) { ebene.constant = -gelaende(p.x, p.z); p = strahl.ray.intersectPlane(ebene, new THREE.Vector3()) ?? p; }
      ebene.constant = 0;
      return p && p.x >= 0 && p.z >= 0 && p.x < k.breite && p.z < k.hoehe ? [p.x, p.z] : null;
    },
    verdeckt(x, y) {
      const boden = gelaende(x, y);
      punkt.set(x, boden + 0.6, y);
      const richtung = punkt.clone().sub(kamera.position);
      const weite = richtung.length();
      strahl.set(kamera.position, richtung.normalize());
      strahl.far = weite - 0.4;
      // Felswände und Kuppen: entlang der Sichtlinie prüfen, ob das Gelände höher ist als der Strahl
      for (let t = 0.5; t < 7; t += 0.5) {
        const sx = x - richtung.x * t, sz = y - richtung.z * t;
        if (felsHoehe(sx, sz) + gelaende(sx, sz) > boden + 0.6 - richtung.y * t + 0.15) return true;
      }
      return strahl.intersectObjects(hindernisse, false).length > 0;
    },
    durchsicht: () => sicht.r.value / pr,
    setzeKamera(a) { const neu: KameraArt = a; if (neu === kameraArt) return; kameraArt = neu; waehleKamera(); setzeNachtIntern(nachtGrad); neuMessen = true; },
    dreheKamera(r) { kameraDreh = r; },
    kameraWinkel: () => (isoJetzt() ? ISO.gier : 0),
    schulter: () => (kameraArt === "hinter" ? { blick: sch.blick, drehe: (r: number) => { kameraDreh = r; } } : null),
    ziehe(dx, dy) { if (kameraArt === "hinter") zieheSchulter(sch, dx, dy); },
    zoome(deltaY) {
      if (isoJetzt()) { isoAusschnitt = Math.max(8, Math.min(22, isoAusschnitt * Math.exp(deltaY * 0.001))); return; }
      if (kameraArt === "hinter" || !innen) zoomeSchulter(sch, deltaY);
    },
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
      durchsichtZurueck();
    },
    setzeNacht(g) { setzeNachtIntern(g); },
    setzeWirbel(liste) {
      const da = new Set<string>();
      for (const w of liste) {
        const schluessel = `${w.x},${w.y}`;
        da.add(schluessel);
        let n = boegen.get(schluessel);
        if (!n) {
          n = baueNexus({ boden: 0.03, splitter: false, an: w.an });
          n.gruppe.position.set(w.x, gelaende(w.x, w.y), w.y);
          n.gruppe.scale.setScalar(BOGEN_MASS);
          szene.add(n.gruppe);
          boegen.set(schluessel, n);
        }
        n.setze(w.an);
      }
      for (const [schluessel, n] of boegen) if (!da.has(schluessel)) { szene.remove(n.gruppe); gibFrei(n); boegen.delete(schluessel); }
    },
    setzeStein(an) {
      nexus?.setze(an);
      if (steinSchein) steinSchein.intensity = an ? 10 : 4;
    },
    setzeFackel(an) {
      if (an && !fackelLicht && !innen) {
        fackelLicht = new THREE.PointLight(0xffa550, 0, 8, 1.3);
        fackelLicht.position.set(0.15, 1.35 * FIGUR_MASS, 0.1);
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
      gruppe.position.set(p[0] + 0.5, gelaende(p[0] + 0.5, p[1] + 0.5), p[1] + 0.5);
      szene.add(gruppe);
      lager = { gruppe, frei, flamme, kern, licht };
    },
    weiter() {
      // Belichtung und Filter gehören dem gemeinsamen Renderer: jede Szene setzt ihre eigenen Werte wieder
      renderer.toneMapping = THREE.NoToneMapping;
      farbStimmung();
      maler.bildton(filterTon());
      maler.pixel(isoJetzt() ? ISO.zeilen : 0);
      if (an) return;
      an = true;
      zuletzt = performance.now();
      neuMessen = true;   // der Canvas kann inzwischen woanders hängen oder eine andere Größe haben
      bild();
    },
    verwerfen() {
      an = false;
      cancelAnimationFrame(anfrage);
      durchsichtZurueck();
      beendeAvatar(figur);
      for (const g of leute) beendeAvatar(g);
      if (lager) for (const e of lager.frei) e.dispose();
      for (const e of entsorgen) e.dispose();
      for (const n of boegen.values()) gibFrei(n);
      boegen.clear();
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
    buehne.maler.entsorge();
    buehne.renderer.dispose();
    buehne.canvas.remove();
    buehne = null;
  }
}

function neueBuehne(detail: Detail): Buehne {
  const canvas = document.createElement("canvas");
  canvas.className = "absolute inset-0 h-full w-full";
  canvas.style.cursor = "pointer";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  // Ohne Pinsel und Leinwand (die Schüler mochten die verwaschenen Umrisse nicht): fein in voller Auflösung mit Kantenglättung,
  // sparsam in der kleinen Bildgröße
  const guete: Guete = 0;
  return { canvas, renderer, detail, maler: baueMaler(renderer, guete, detail === 1), mass: [0, 0] };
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
  const key = `${ort}|${opts.saat ?? ""}|${opts.ruhig ? 1 : 0}|${opts.kamera === "iso" ? "iso" : ""}|${opts.personen.map(p => `${p.id}:${typeof p.figur === "string" ? p.figur : "m"}`).join(",")}`;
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
