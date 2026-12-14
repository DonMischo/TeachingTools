/**
 * Figur anpassen: Gesicht (Augenform, Augenfarbe, Mund), Haar (Frisur, Farbe), Kleidung (Farben) und Zubehör.
 *
 * Alles geschieht zur Laufzeit auf den fertigen Spielerfiguren (avatarModell.ersetzeDurchModell), ohne eigene Modelle je Kombination:
 *  - Haarfarbe: Material »Haar« umfärben (auch Zubehör wie Katzenohren)
 *  - Frisur: das eingebaute Haar ausblenden, eine kleine .glb an den Kopfknochen hängen (scripts/avatare/anpassen.py)
 *  - Gesicht: Ebenen (scripts/avatare/gesicht_ebenen.py) zu einer Textur zusammenlegen und auf das Material »Gesicht« setzen
 *  - Kleidung: Vertexfarben von Oberteil und Hose umschreiben (nur bei »Normal«, die anderen Klassen haben ihre Rüstung)
 *  - Zubehör: kleine .glb an Kopf (Kopfschmuck, Brille) oder Oberkörper (Schal, Rucksack, Umhang)
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as skelettKlon } from "three/examples/jsm/utils/SkeletonUtils.js";

export const AUGEN = [
  { id: "gross", name: "Groß" }, { id: "sanft", name: "Sanft" }, { id: "klein", name: "Scharf" },
  { id: "muede", name: "Müde" }, { id: "froh", name: "Froh" },
] as const;
export const MUND = [
  { id: "laecheln", name: "Lächeln" }, { id: "breit", name: "Grinsen" }, { id: "katze", name: "Kätzchen" }, { id: "ruhig", name: "Ruhig" },
] as const;
/** Augenfarben: hell = Mitte, dunkel = Rand der Iris */
export const AUGENFARBEN = [
  { name: "Blau", hell: 0x6fb3ff, dunkel: 0x1f4fb5 }, { name: "Grün", hell: 0x7ee89a, dunkel: 0x1f7a3a },
  { name: "Braun", hell: 0xe0a46a, dunkel: 0x7a3f12 }, { name: "Violett", hell: 0xc6a2ff, dunkel: 0x5a2bd6 },
  { name: "Rot", hell: 0xff8a8a, dunkel: 0xb01c2e }, { name: "Gold", hell: 0xffd966, dunkel: 0xb8791a },
  { name: "Türkis", hell: 0x7ef0e0, dunkel: 0x0e8f8f }, { name: "Grau", hell: 0xc3ccd8, dunkel: 0x4a5565 },
] as const;
export const HAARSTILE = [
  { id: "kurz", name: "Kurz" }, { id: "wuschel", name: "Wuschelig" }, { id: "spitz", name: "Spitz" }, { id: "schwung", name: "Schwung" },
  { id: "bob", name: "Bob" }, { id: "lang", name: "Lang" }, { id: "zopf", name: "Zopf" }, { id: "pferd", name: "Pferdeschwanz" },
  { id: "zwilling", name: "Zwillingszöpfe" }, { id: "dutts", name: "Dutts" }, { id: "seitenzopf", name: "Seitenzopf" },
] as const;
export const HAARFARBEN = [0x4a2c17, 0x1a1a22, 0xf0d264, 0xd2691e, 0xc2410c, 0xdfe6f2, 0xf8fafc, 0xff8fc7, 0x9b6bf2, 0x4a6fe0, 0x62e0c0, 0x4caf50] as const;
export const KLEIDERFARBEN = [0x2563eb, 0x10b981, 0xef4444, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x14b8a6, 0x1f2937, 0xf8fafc, 0x78716c] as const;
export const KOPFSCHMUCK = [{ id: "kopfhoerer", name: "Kopfhörer" }, { id: "katzenohren", name: "Katzenohren" }, { id: "blume", name: "Blume" }] as const;
export const BRILLEN = [{ id: "brille_rund", name: "Rund" }, { id: "brille_eckig", name: "Eckig" }] as const;
export const LEIBSCHMUCK = [{ id: "schal", name: "Schal" }, { id: "rucksack", name: "Rucksack" }, { id: "umhang", name: "Umhang" }] as const;

type Id<T extends readonly { id: string }[]> = T[number]["id"];
export interface Stil {
  augen?: Id<typeof AUGEN>; augenFarbe?: number; mund?: Id<typeof MUND>;
  haar?: Id<typeof HAARSTILE>; haarFarbe?: number;
  oben?: number; unten?: number;
  kopf?: Id<typeof KOPFSCHMUCK>; brille?: Id<typeof BRILLEN>; leib?: Id<typeof LEIBSCHMUCK>;
}

const hat = (liste: readonly { id: string }[], x: unknown) => x === undefined || liste.some(e => e.id === x);
const index = (n: number, x: unknown) => x === undefined || (Number.isInteger(x) && (x as number) >= 0 && (x as number) < n);
export function istStil(x: unknown): x is Stil {
  if (x === undefined) return true;
  if (!x || typeof x !== "object") return false;
  const s = x as Record<string, unknown>;
  return hat(AUGEN, s.augen) && index(AUGENFARBEN.length, s.augenFarbe) && hat(MUND, s.mund) && hat(HAARSTILE, s.haar) && index(HAARFARBEN.length, s.haarFarbe)
    && index(KLEIDERFARBEN.length, s.oben) && index(KLEIDERFARBEN.length, s.unten) && hat(KOPFSCHMUCK, s.kopf) && hat(BRILLEN, s.brille) && hat(LEIBSCHMUCK, s.leib);
}

/** Entfernt leere Felder; ohne Wahl bleibt kein Stil übrig */
export function bereinige(s: Stil): Stil | undefined {
  const e = Object.entries(s).filter(([, v]) => v !== undefined);
  return e.length ? (Object.fromEntries(e) as Stil) : undefined;
}

/** Klassen mit Hut oder Helm: Frisur und Kopfschmuck passen nicht darunter */
const MIT_HUT = ["krieger", "magier", "rapper"];
export const darfHaar = (klasse: string) => !MIT_HUT.includes(klasse);
export const darfKopfschmuck = (klasse: string) => !MIT_HUT.includes(klasse);
/** Nur »Normal« trägt Alltagskleidung, deren Farben sich wählen lassen */
export const darfKleidung = (klasse: string) => klasse === "normal";

/** Iris und Brauen der eingebauten Gesichter (scripts/avatare/menschen.py), solange nichts anderes gewählt ist */
const KLASSEN_AUGEN: Record<string, { hell: number; dunkel: number; braue: number }> = {
  normal: { hell: 0xe0a46a, dunkel: 0x7a3f12, braue: 0x3a2010 }, krieger: { hell: 0x7ee89a, dunkel: 0x1f7a3a, braue: 0x6a2a08 },
  magier: { hell: 0xc6a2ff, dunkel: 0x5a2bd6, braue: 0x8f7ad8 }, priester: { hell: 0x9ad0ff, dunkel: 0x2a5aa8, braue: 0x4a2a14 },
  rapper: { hell: 0xf0b36a, dunkel: 0x8a4a12, braue: 0x111111 }, rocker: { hell: 0xa8b8c8, dunkel: 0x3a4a5a, braue: 0x2a1010 },
  metalhead: { hell: 0x9fb8a0, dunkel: 0x3a4a3a, braue: 0x0a0a0a },
};

export interface Grund { klasse: string; form: string; stil?: Stil }
type Lader = (datei: string) => Promise<GLTF>;

const GESICHT = "/modelle/avatare/anpassen/gesicht/";
const bilder = new Map<string, Promise<HTMLImageElement>>();
function bild(name: string) {
  if (!bilder.has(name)) {
    bilder.set(name, new Promise((ok, fehl) => {
      const b = new Image();
      b.onload = () => ok(b);
      b.onerror = () => { bilder.delete(name); fehl(new Error(name)); };
      b.src = `${GESICHT}${name}.png`;
    }));
  }
  return bilder.get(name)!;
}

const rgb = (hex: number): [number, number, number] => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const mischen = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

/** Iris: die Ebene trägt Grauwerte (Pupille dunkel, Mitte hell); hier werden sie zwischen den gewählten Farben verteilt */
function faerbeIris(quelle: HTMLImageElement, hell: number, dunkel: number) {
  const c = document.createElement("canvas");
  c.width = c.height = quelle.width;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(quelle, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  const H = rgb(hell), D = rgb(dunkel);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const t = Math.pow(Math.max(0, Math.min(1, (p[i] / 255 - 0.38) / 0.62)), 1.2);
    for (let k = 0; k < 3; k++) p[i + k] = mischen(D[k] * 0.35, H[k], t);
  }
  x.putImageData(d, 0, 0);
  return c;
}

/** Weiße Ebene (Brauen) in einer Farbe: Deckkraft bleibt, Farbe wird ersetzt */
function faerbeFlaeche(quelle: HTMLImageElement, farbe: number) {
  const c = document.createElement("canvas");
  c.width = c.height = quelle.width;
  const x = c.getContext("2d")!;
  x.drawImage(quelle, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = `#${farbe.toString(16).padStart(6, "0")}`;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

const texturen = new Map<string, Promise<THREE.CanvasTexture>>();
/** Gesichtstextur aus den Ebenen; gleiche Wahl teilt sich eine Textur (userData.geteilt: wird nicht mitentsorgt) */
function gesichtsTextur(augen: string, hell: number, dunkel: number, mund: string, braue: number) {
  const key = `${augen}|${hell}|${dunkel}|${mund}|${braue}`;
  if (!texturen.has(key)) {
    texturen.set(key, Promise.all(["wange", `weiss_${augen}`, `iris_${augen}`, `ober_${augen}`, `braue_${augen}`, `mund_${mund}`].map(bild)).then(([wange, weiss, iris, ober, br, mu]) => {
      const c = document.createElement("canvas");
      c.width = c.height = 512;
      const x = c.getContext("2d")!;
      x.drawImage(wange, 0, 0);
      x.drawImage(weiss, 0, 0);
      x.drawImage(faerbeIris(iris, hell, dunkel), 0, 0);
      x.drawImage(ober, 0, 0);
      x.drawImage(faerbeFlaeche(br, braue), 0, 0);
      x.drawImage(mu, 0, 0);
      const t = new THREE.CanvasTexture(c);
      t.flipY = false;               // wie die Texturen aus glTF
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      t.userData.geteilt = true;
      return t;
    }));
    texturen.get(key)!.catch(() => texturen.delete(key));
  }
  return texturen.get(key)!;
}

const dunkler = (hex: number, f: number) => { const [r, g, b] = rgb(hex); return (Math.round(r * f) << 16) | (Math.round(g * f) << 8) | Math.round(b * f); };

/** Weicher Übergang 0 → 1 zwischen a und b */
const stufe = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Oberteil und Hose umfärben: Bereiche wie beim Bau (scripts/avatare/menschen.koerper): Schuhe unter 0,12, Hose bis zur Hüfte zwischen den Armen */
function faerbeKleidung(mesh: THREE.Mesh, form: string, oben?: number, unten?: number) {
  const geo = mesh.geometry.clone();
  geo.userData.geteilt = false;
  const pos = geo.getAttribute("position"), col = geo.getAttribute("color");
  if (!col) return;
  const hueft = form === "w" ? 0.47 : 0.5;
  const O = oben === undefined ? null : new THREE.Color(oben), U = unten === undefined ? null : new THREE.Color(unten);
  const farbe = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), x = Math.abs(pos.getX(i));
    let r = col.getX(i), g = col.getY(i), b = col.getZ(i);
    if (r > 0.6 && g > 0.3 && b < 0.1) continue;                      // gelbes Motiv bleibt
    const schuh = 1 - stufe(y, 0.1, 0.14);
    const hose = (1 - stufe(y, hueft - 0.02, hueft + 0.02)) * (1 - stufe(x, 0.17, 0.21)) * (1 - schuh);
    const hemd = (1 - hose) * (1 - schuh);
    if (O) { farbe.copy(O); r += (farbe.r - r) * hemd; g += (farbe.g - g) * hemd; b += (farbe.b - b) * hemd; }
    if (U) { farbe.copy(U); r += (farbe.r - r) * hose; g += (farbe.g - g) * hose; b += (farbe.b - b) * hose; }
    col.setXYZ(i, r, g, b);
  }
  col.needsUpdate = true;
  mesh.geometry = geo;
}

type Teil = THREE.Mesh & { material: THREE.Material };
const meshes = (w: THREE.Object3D) => { const l: Teil[] = []; w.traverse(o => { const m = o as Teil; if (m.isMesh && !o.userData.umriss) l.push(m); }); return l; };
const materialName = (m: Teil) => (m.material as THREE.Material).name;

/** Eigene Materialien (Farbe je Figur), die Umrisse behalten ihr geteiltes Material */
function eigene(w: THREE.Object3D) {
  for (const m of meshes(w)) m.material = m.material.clone();
}

function anKnochen(m: THREE.Object3D, knochen: string, obj: THREE.Object3D) {
  const b = m.getObjectByName(knochen);
  if (!b) return;
  m.add(obj);
  m.updateMatrixWorld(true);
  b.attach(obj);    // Ruhelage: die Lage in der Figur bleibt, ab jetzt bewegt es sich mit dem Knochen
}

async function teil(lade: Lader, name: string) {
  const g = await lade(`/modelle/avatare/anpassen/${name}.glb`);
  const w = skelettKlon(g.scene);
  eigene(w);
  return w;
}

/**
 * Wendet die Wahl auf eine frisch geklonte Figur an (vor dem Skalieren, in Ruhelage).
 * Einzelne Fehler (fehlende Datei) lassen den Rest stehen.
 */
export async function wendeStilAn(m: THREE.Object3D, a: Grund, lade: Lader) {
  const s = a.stil;
  if (!s) return;
  const frisur = s.haar && darfHaar(a.klasse) ? s.haar : undefined;
  const aufgaben: Promise<void>[] = [];

  if (frisur) {
    // eingebautes Haar samt Umriss ausblenden: beide benutzen dieselbe Geometrie
    const alt = new Set<THREE.BufferGeometry>();
    for (const t of meshes(m)) if (materialName(t) === "Haar") alt.add(t.geometry);
    m.traverse(o => { const t = o as THREE.Mesh; if (t.isMesh && alt.has(t.geometry)) t.visible = false; });
    aufgaben.push(teil(lade, `haar_${frisur}`).then(w => anKnochen(m, "head", w)));
  }
  const kopf = s.kopf && darfKopfschmuck(a.klasse) ? s.kopf : undefined;
  for (const [name, knochen] of [[kopf && `zubehoer_${kopf}`, "head"], [s.brille && `zubehoer_${s.brille}`, "head"], [s.leib && `zubehoer_${s.leib}`, "spine_02"]] as const) {
    if (name) aufgaben.push(teil(lade, name).then(w => anKnochen(m, knochen, w)));
  }
  await Promise.all(aufgaben.map(p => p.catch(() => { /* Datei fehlt: ohne dieses Teil */ })));

  if (s.haarFarbe !== undefined) {
    for (const t of meshes(m)) if (materialName(t) === "Haar") (t.material as THREE.MeshToonMaterial).color.set(HAARFARBEN[s.haarFarbe]);
  }
  if (s.augen || s.augenFarbe !== undefined || s.mund) {
    const grund = KLASSEN_AUGEN[a.klasse] ?? KLASSEN_AUGEN.normal;
    const farbe = s.augenFarbe === undefined ? grund : AUGENFARBEN[s.augenFarbe];
    const braue = s.haarFarbe === undefined ? grund.braue : dunkler(HAARFARBEN[s.haarFarbe], 0.55);
    try {
      const tex = await gesichtsTextur(s.augen ?? (a.form === "w" ? "gross" : "klein"), farbe.hell, farbe.dunkel, s.mund ?? (a.form === "w" ? "laecheln" : "breit"), braue);
      for (const t of meshes(m)) if (materialName(t) === "Gesicht") { (t.material as THREE.MeshToonMaterial).map = tex; t.material.needsUpdate = true; }
    } catch { /* Ebenen fehlen: das eingebaute Gesicht bleibt */ }
  }
  if (darfKleidung(a.klasse) && (s.oben !== undefined || s.unten !== undefined)) {
    for (const t of meshes(m)) if (materialName(t) === "Koerper") faerbeKleidung(t, a.form, s.oben === undefined ? undefined : KLEIDERFARBEN[s.oben], s.unten === undefined ? undefined : KLEIDERFARBEN[s.unten]);
  }
}
