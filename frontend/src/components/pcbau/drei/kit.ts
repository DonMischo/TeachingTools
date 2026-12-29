/**
 * Baukasten der PC-Bühne: Stoffe, gezeichnete Texturen und ein Sammler, der viele kleine Formen je Stoff zu einem
 * Netz verschmilzt. So kostet ein Mainboard mit hunderten Bauteilen nur eine Handvoll Zeichenbefehle.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Guete = 0 | 1 | 2;

/** Leuchtbalken und Lüfterringe: Verlauf von Cyan nach Violett, der bei Betrieb langsam wandert */
const LED_FS = /* glsl */ `
uniform float uAn, uZeit; varying vec3 vOrt; varying vec3 vN;
void main() {
  float w = .5 + .5 * sin( vOrt.x * .11 + vOrt.y * .13 - uZeit * .9 );
  vec3 c = mix( vec3( .02, .62, 1. ), vec3( .52, .1, 1. ), smoothstep( .1, .9, w ) );
  float rand = .75 + .25 * abs( vN.z );
  gl_FragColor = vec4( mix( vec3( .16, .18, .22 ) * ( .5 + .5 * rand ), c * 3.1, uAn ), 1. );
}`;
const LED_VS = /* glsl */ `
varying vec3 vOrt; varying vec3 vN;
void main() { vec4 w = modelMatrix * vec4( position, 1. ); vOrt = w.xyz; vN = normalize( normalMatrix * normal ); gl_Position = projectionMatrix * viewMatrix * w; }`;

export class Stoffe {
  readonly led: THREE.ShaderMaterial;
  private alle: THREE.Material[] = [];
  private bilder: THREE.Texture[] = [];
  /** Leuchtet mit, wenn der PC läuft: Stoff und Stärke bei vollem Licht */
  readonly gluehend: [THREE.MeshStandardMaterial, number][] = [];
  constructor(readonly guete: Guete) {
    this.led = new THREE.ShaderMaterial({ uniforms: { uAn: { value: 0 }, uZeit: { value: 0 } }, vertexShader: LED_VS, fragmentShader: LED_FS });
    this.alle.push(this.led);
  }
  private neu(farbe: string, rau: number, metall: number, mehr: THREE.MeshStandardMaterialParameters = {}) {
    const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: metall, ...mehr });
    this.alle.push(m); return m;
  }
  readonly blech = this.neu("#3b404b", .5, .45);
  readonly blechDunkel = this.neu("#1d2027", .6, .35);
  readonly alu = this.neu("#c3cad3", .3, 1);
  readonly aluMatt = this.neu("#8d96a3", .42, .95);
  readonly aluDunkel = this.neu("#59616e", .36, .9);
  readonly chrom = this.neu("#e6ebf1", .12, 1);
  readonly nickel = this.neu("#d6d3cd", .2, 1);
  readonly kunst = this.neu("#1a1d23", .42, .05);
  readonly kunstGrau = this.neu("#343a46", .5, .1);
  readonly gummi = this.neu("#0a0b0d", .85, 0);
  readonly weiss = this.neu("#dfe4ea", .45, 0);
  readonly deckel = this.neu("#d3d6da", .44, .7);
  readonly gold = this.neu("#e9b850", .26, 1);
  readonly kupfer = this.neu("#d08048", .24, 1);
  readonly chip = this.neu("#15171c", .3, .1);
  readonly keramik = this.neu("#a08a6a", .6, 0);
  readonly platine = this.neu("#0c1118", .5, .12);
  readonly gruen = this.neu("#12503a", .45, .1);
  readonly paste = this.neu("#8d939b", .55, .25);
  readonly fluegel = this.neu("#3b4252", .32, .1, { side: THREE.DoubleSide, transparent: true, opacity: .86 });

  /** Bild aus Zeichenbefehlen als Stoff */
  gemalt(b: number, h: number, male: (x: CanvasRenderingContext2D) => void, rau = .5, metall = .1, mehr: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
    const t = this.textur(b, h, male);
    const m = this.neu("#ffffff", rau, metall, { map: t, ...mehr });
    return m;
  }
  textur(b: number, h: number, male: (x: CanvasRenderingContext2D) => void, farbe = true): THREE.CanvasTexture {
    const f = [.5, .75, 1][this.guete], c = document.createElement("canvas"); c.width = Math.round(b * f); c.height = Math.round(h * f);
    const x = c.getContext("2d")!; x.scale(f, f); male(x);
    const t = new THREE.CanvasTexture(c); if (farbe) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.guete ? 8 : 2;
    this.bilder.push(t); return t;
  }
  /** Gelochtes Blech: Sechsecklöcher, die der Alphatest ausstanzt */
  lochblech(b: number, h: number, weite = .5): THREE.MeshStandardMaterial {
    const t = this.textur(128, 222, x => {
      x.fillStyle = "#fff"; x.fillRect(0, 0, 128, 222); x.fillStyle = "#000";
      const loch = (cx: number, cy: number) => { x.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; x.lineTo(cx + Math.cos(a) * 54, cy + Math.sin(a) * 54); } x.fill(); };
      loch(64, 55.5); for (const px of [0, 128]) loch(px, 166.5);
    }, false);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(b / weite, h / (weite * 1.734));
    return this.neu("#2a2e37", .5, .6, { alphaMap: t, alphaTest: .5, side: THREE.DoubleSide });
  }
  glueht(m: THREE.MeshStandardMaterial, staerke: number) { this.gluehend.push([m, staerke]); return m; }
  fremd<M extends THREE.Material>(m: M): M { this.alle.push(m); return m; }
  entsorge() { for (const m of this.alle) m.dispose(); for (const b of this.bilder) b.dispose(); }
}

const HILF = new THREE.Object3D();
type Dreh = [number, number, number];

/** Sammelt Formen und verschmilzt sie je Stoff */
export class Satz {
  private lager = new Map<THREE.Material, THREE.BufferGeometry[]>();
  constructor(private guete: Guete = 2) {}
  form(m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, d: Dreh = [0, 0, 0], s = 1): this {
    const e = g.index ? g.toNonIndexed() : g; if (e !== g) g.dispose();
    for (const n of Object.keys(e.attributes)) if (n !== "position" && n !== "normal" && n !== "uv") e.deleteAttribute(n);
    if (!e.attributes.uv) e.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(e.attributes.position.count * 2), 2));
    e.clearGroups();
    HILF.position.set(x, y, z); HILF.rotation.set(...d); HILF.scale.setScalar(s); HILF.updateMatrix(); e.applyMatrix4(HILF.matrix);
    const l = this.lager.get(m); if (l) l.push(e); else this.lager.set(m, [e]);
    return this;
  }
  /** Quader mit gerundeten Kanten; r = 0 bleibt scharf (kleine Teile) */
  quader(m: THREE.Material, b: number, h: number, t: number, x = 0, y = 0, z = 0, r = 0, d?: Dreh): this {
    const rr = Math.min(r, b / 2.05, h / 2.05, t / 2.05);
    return this.form(m, rr > .02 ? new RoundedBoxGeometry(b, h, t, this.guete ? 2 : 1, rr) : new THREE.BoxGeometry(b, h, t), x, y, z, d);
  }
  /** Zylinder entlang einer Achse */
  walze(m: THREE.Material, r: number, l: number, x = 0, y = 0, z = 0, achse: "x" | "y" | "z" = "z", seiten = 20, r2 = r): this {
    return this.form(m, new THREE.CylinderGeometry(r2, r, l, seiten), x, y, z, achse === "z" ? [Math.PI / 2, 0, 0] : achse === "x" ? [0, 0, -Math.PI / 2] : [0, 0, 0]);
  }
  /** Fläche in der xy-Ebene, Blick nach +z */
  tafel(m: THREE.Material, b: number, h: number, x: number, y: number, z: number, d?: Dreh): this { return this.form(m, new THREE.PlaneGeometry(b, h), x, y, z, d); }
  /** Umriss in xy, nach +z ausgezogen, mit kleiner Fase */
  platte(m: THREE.Material, s: THREE.Shape, dicke: number, x = 0, y = 0, z = 0, d?: Dreh, fase = .05): this {
    return this.form(m, new THREE.ExtrudeGeometry(s, { depth: dicke - 2 * fase, bevelEnabled: fase > 0, bevelSize: fase, bevelThickness: fase, bevelOffset: -fase, bevelSegments: 1, curveSegments: [8, 14, 20][this.guete] }).translate(0, 0, fase), x, y, z, d);
  }
  schraube(m: THREE.Material, x: number, y: number, z: number, r = .32, d?: Dreh): this {
    this.form(m, new THREE.CylinderGeometry(r * .8, r, .18, 14).rotateX(Math.PI / 2), x, y, z, d);
    return this;
  }
  /** Fertige Gruppe mit einem Netz je Stoff */
  bau(schatten = true): THREE.Group {
    const g = new THREE.Group();
    for (const [m, l] of this.lager) {
      const geo = mergeGeometries(l, false)!; for (const e of l) e.dispose();
      const n = new THREE.Mesh(geo, m); n.castShadow = schatten && m.type !== "ShaderMaterial"; n.receiveShadow = true; g.add(n);
    }
    this.lager.clear();
    return g;
  }
}

export function rechteck(b: number, h: number, r: number, x = 0, y = 0): THREE.Shape {
  const s = new THREE.Shape(), l = x - b / 2, u = y - h / 2;
  s.moveTo(l + r, u); s.lineTo(l + b - r, u); s.absarc(l + b - r, u + r, r, -Math.PI / 2, 0, false); s.lineTo(l + b, u + h - r); s.absarc(l + b - r, u + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(l + r, u + h); s.absarc(l + r, u + h - r, r, Math.PI / 2, Math.PI, false); s.lineTo(l, u + r); s.absarc(l + r, u + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
export function loch(s: THREE.Shape, b: number, h: number, r: number, x: number, y: number) { s.holes.push(new THREE.Path(rechteck(b, h, r, x, y).getPoints(6).reverse())); }
export function rundloch(s: THREE.Shape, r: number, x: number, y: number) { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(p); }
export function vieleck(p: [number, number][]): THREE.Shape { const s = new THREE.Shape(); p.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }

/** Rohr durch Punkte */
export const rohr = (p: THREE.Vector3[], r: number, stuecke: number, seiten = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, "centripetal"), stuecke, r, seiten, false);

/** Lüfter mit Achse z: Rahmen mit rundem Durchlass, Leuchtring, Streben, gebogene Flügel. Gibt den Läufer getrennt zurück. */
export function luefter(st: Stoffe, groesse: number, tief: number, opt: { rahmen?: boolean; ring?: boolean; fluegel?: number } = {}): { gruppe: THREE.Group; laeufer: THREE.Group } {
  const { rahmen = true, ring = true, fluegel = 9 } = opt, R = groesse / 2, ri = R * .94, s = new Satz(st.guete), kreis = [32, 48, 72][st.guete];
  if (rahmen) {
    const f = rechteck(groesse, groesse, groesse * .09); rundloch(f, ri, 0, 0);
    for (const x of [-1, 1]) for (const y of [-1, 1]) rundloch(f, .22, x * R * .87, y * R * .87);
    s.platte(st.kunst, f, tief, 0, 0, -tief / 2, undefined, .08);
    for (const x of [-1, 1]) for (const y of [-1, 1]) s.walze(st.gummi, .42, tief + .12, x * R * .87, y * R * .87, 0, "z", 12);
  }
  if (ring) for (const z of [-1, 1]) s.form(st.led, new THREE.TorusGeometry(ri - .1, groesse * .0125, 6, kreis), 0, 0, z * (tief / 2 - .02));
  s.walze(st.kunst, R * .27, tief * .3, 0, 0, -tief * .34, "z", 28);
  for (let i = 0; i < 4; i++) s.quader(st.kunst, ri, .28, .22, Math.cos(i * Math.PI / 2 + .5) * ri / 2, Math.sin(i * Math.PI / 2 + .5) * ri / 2, -tief * .42, 0, [0, 0, i * Math.PI / 2 + .5]);
  const l = new Satz(st.guete);
  l.walze(st.kunstGrau, R * .29, tief * .55, 0, 0, tief * .08, "z", 28); l.walze(st.aluMatt, R * .2, .04, 0, 0, tief * .37, "z", 28);
  for (let i = 0; i < fluegel; i++) l.form(st.fluegel, blatt(R * .27, ri * .955, tief * .62), 0, 0, 0, [0, 0, i / fluegel * Math.PI * 2]);
  const gruppe = s.bau(), laeufer = l.bau(); for (const n of laeufer.children) n.castShadow = false;
  gruppe.add(laeufer); return { gruppe, laeufer };
}
/** Ein Flügel: nach außen breiter, gepfeilt und verdreht */
function blatt(ri: number, ra: number, tief: number): THREE.BufferGeometry {
  const NR = 6, NW = 5, p: number[] = [], idx: number[] = [], uv: number[] = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NW; j++) {
    const a = i / NR, w = j / NW, r = ri + (ra - ri) * a, sichel = -.42 * a * a, breit = .5 + .16 * a, phi = sichel + (w - .5) * breit;
    p.push(Math.cos(phi) * r, Math.sin(phi) * r, (w - .5) * tief * (1 - .35 * a) + Math.sin(w * Math.PI) * tief * .12); uv.push(a, w);
    if (i < NR && j < NW) { const k = i * (NW + 1) + j; idx.push(k, k + NW + 1, k + 1, k + 1, k + NW + 1, k + NW + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
