/**
 * Der Schulhof in 3D: eine Menge aus Figuren, gedruckt wie ein Risoplakat. Erst entstehen zwei Zwischenbilder
 * (Farbe + Licht, Kanten), dann setzt der letzte Schritt Papier, versetzte Farbe, Rasterpunkte und Umrisse zusammen.
 */
import * as THREE from "three";
import type { Choreo, Hof } from "./choreo";
import { DICHTE, maleBoden } from "./boden";
import { GOLD, HAAR, HAUT, KOPF_FARBE, KORALLE, PAPIER, SHIRT_FARBE, TINTE, UMFRAGE_FARBE, WIESE } from "./farben";
import { kulisse, stiefel, teileBauen } from "./figur";

export type Person = { id: number; groesse: number; shirt: string; kopf: string; /** ohne Gesicht: die Leute aus der Umfrage */ blank?: boolean };
export type Lage = { choreo: Choreo; leute: Person[]; frei: boolean; gewaehlt: number | null; falsch: readonly number[]; /** diese Person gibt sich zu erkennen */ ich: number | null; stiefel: boolean };
export type HofOpt = { guete: 0 | 1 | 2; vonHand?: boolean; ruhig?: boolean };

const farbe = (h: string) => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
const klemm = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), zieh = (a: number, b: number, dt: number, t: number) => b + (a - b) * Math.exp(-dt / t);
/** fester Zufall je Person */
const zufall = (id: number, k: number) => { const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

const LICHT = new THREE.Vector3(-.62, .74, .42).normalize();
const KOPF_VS = /* glsl */`uniform vec2 uSchatten; out vec3 vN; out vec4 vF; out vec3 vW;`;
const INST_VS = `in vec4 aFarbe; ${KOPF_VS} void main(){ mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position,1.); vN = normalize(mat3(m) * normal); vF = aFarbe; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FEST_VS = `uniform vec4 uFarbe; ${KOPF_VS} void main(){ vec4 w = modelMatrix * vec4(position,1.); vN = normalize(mat3(modelMatrix) * normal); vF = uFarbe; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const AUS = `layout(location=0) out vec4 oF; layout(location=1) out vec4 oN;`;
const FARB_FS = `precision highp float; uniform vec3 uLicht, uPapier; in vec3 vN; in vec4 vF; in vec3 vW; ${AUS}
void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float l = smoothstep(-.35, .75, dot(n, uLicht)); l = mix(1., l, .18 + .82 * vF.a); oF = vec4(mix(uPapier, vF.rgb, vF.a), l); oN = vec4(n * .5 + .5, mix(.34, 1., vF.a)); }`;
/** Schatten: dieselben Teile, flach auf den Boden gedrückt; sie machen dort nur das Licht dunkler */
const schatten = (vs: string) => vs.replace("vW = w.xyz;", "w.xz += w.y * uSchatten; w.y = .015; vW = w.xyz;");
const SCHATTEN_FS = `precision highp float; in vec4 vF; in vec3 vN; in vec3 vW; ${AUS} void main(){ oF = vec4(0., 0., 0., mix(.86, .42, vF.a)); oN = vec4(0., 0., 0., 1.); }`;
const BODEN_FS = `precision highp float; uniform vec3 uPapier, uWiese, uTinte; uniform sampler2D tBoden; uniform vec2 uHof; uniform float uAuf; in vec3 vW; ${AUS}
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec2 q = abs(vW.xz) - uHof * .5 + .8; float d = length(max(q, 0.)) - .8 + min(max(q.x, q.y), 0.);
  vec3 c = uWiese; float l = 1.; float a = fwidth(d);
  if (d < .5) { c = uPapier; vec2 u = vW.xz / uHof + .5; vec4 b = texture(tBoden, vec2(u.x, 1. - u.y));
    float weg = (uHof.x > uHof.y ? u.x : u.y) + (h(floor(vW.xz * 3.)) - .5) * .1; float da = smoothstep(0., .04, uAuf * 1.15 - weg); if (d < 0.) c = mix(c, b.rgb / max(b.a, .001), b.a * da); }
  c = mix(c, uTinte, smoothstep(a, -a, abs(d - .42) - .07));
  if (d > .5) { vec2 g = vW.xz * 1.4; float k = h(floor(g)); vec2 f = fract(g) - .5; if (k > .8) l = 1. - .55 * smoothstep(.13, .05, abs(f.x + f.y * .3)) * smoothstep(.3, .2, abs(f.y)); }
  oF = vec4(c, l); oN = vec4(.5, 1., .5, 0.); }`;
const DRUCK_FS = `precision highp float; uniform sampler2D tF, tN, tD; uniform vec2 uPx; uniform float uS; uniform vec3 uTinte; uniform vec2 uNahFern; in vec2 vUv; out vec4 o;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float tief(vec2 u){ float z = texture(tD, u).r * 2. - 1.; return 2. * uNahFern.x * uNahFern.y / (uNahFern.y + uNahFern.x - z * (uNahFern.y - uNahFern.x)); }
void main(){ vec2 px = vUv / uPx / uS; // in Bildschirmpunkten
  // Farbe: ein wenig neben den Umrissen, wie beim echten Riso
  vec2 v = vec2(1.5, -1.1) * uS * uPx; vec3 c = texture(tF, vUv + v).rgb;
  float korn = n(px * .9) * .6 + n(px * .33) * .4, satt = 1. - min(min(c.r, c.g), c.b); c = mix(c, vec3(.985, .955, .88), satt * smoothstep(.62, .9, korn) * .42); c *= .985 + .03 * n(px * .06);
  // Kanten aus Richtung und Tiefe, leicht zittrig
  vec2 w = (vec2(n(px * .07), n(px * .07 + 31.)) - .5) * 1.7 * uS * uPx, e = uPx * uS * .8, u = vUv + w;
  vec4 a = texture(tN, u + e), b = texture(tN, u - e), p = texture(tN, u + vec2(e.x, -e.y)), q = texture(tN, u + vec2(-e.x, e.y));
  float dz = tief(u), kn = length(a.xyz - b.xyz) + length(p.xyz - q.xyz), kt = abs(tief(u + e) - tief(u - e)) + abs(tief(u + vec2(e.x, -e.y)) - tief(u + vec2(-e.x, e.y)));
  float ink = max(max(a.a, b.a), max(p.a, q.a)), k = max(smoothstep(.55, .95, kn), smoothstep(.006, .014, kt / dz)) * ink;
  // Schatten als Rasterpunkte in der dunklen Tinte
  float dunkel = 1. - texture(tF, vUv).a; mat2 dreh = mat2(.7071, -.7071, .7071, .7071); vec2 z = fract(dreh * px / 4.6) - .5; float r = sqrt(max(0., dunkel)) * .68, raster = smoothstep(r + .11, r - .11, length(z)) * step(.02, dunkel);
  o = vec4(mix(c, uTinte, max(k, raster * .8)), 1.); }`;

type Figur = Person & {
  x: number; z: number; vx: number; vz: number; zx: number; zz: number; tore: [number, number][]; tempo: number; warte: number; dreh: number; phase: number; gang: number; druck: number; soll: number; stapel: number; stapelSoll: number;
  sprung: number; weg: boolean; wander: number; ruhe: number; farbe: THREE.Vector3; farbeSoll: THREE.Vector3; h: number; schuettel: number; gesicht: number;
};
type Satz = { mesh: THREE.InstancedMesh; schatten: THREE.InstancedMesh; aFarbe: THREE.InstancedBufferAttribute; n: number };
const PLATZ = 260, ZETTEL = 700;

export class HofBuehne {
  readonly renderer: THREE.WebGLRenderer; readonly leinwand: HTMLCanvasElement;
  onTipp: ((id: number | null) => void) | null = null; onZeig: ((id: number | null) => void) | null = null; onLangsam: (() => void) | null = null; onVerloren: (() => void) | null = null;
  winkel = 0; neigung = 0; zoom = 1;
  private kamera = new THREE.PerspectiveCamera(22, 2, .5, 300); private szene = new THREE.Scene(); private schluss = new THREE.Scene(); private flach = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private ziel!: THREE.WebGLRenderTarget; private u: Record<string, THREE.IUniform>; private druck: Record<string, THREE.IUniform>; private saetze: Record<string, Satz> = {};
  private figuren = new Map<number, Figur>(); private lage: Lage | null = null; private zeit = 0; private hof: Hof = { b: 0, t: 0 }; private bodenBild = document.createElement("canvas"); private bodenTex: THREE.CanvasTexture; private boden: THREE.Mesh | null = null;
  private feste: THREE.Object3D[] = []; private ring: THREE.Mesh; private pfeil: THREE.Mesh; private schuh: THREE.Mesh; private schuhS: THREE.Mesh; private b = 0; private h = 0; private px = 1; private beendet = false; private aufhoeren: (() => void)[] = []; private zeiten: number[] = [];
  private k = { x: 0, z: 0, d: 60, neu: true }; private grund = { x: 0, z: 0, d: 60 }; private wartet: Choreo | null = null;

  constructor(private box: HTMLElement, private opt: HofOpt) {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opt.vonHand }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false;
    const c = this.leinwand = r.domElement; c.className = "absolute inset-0 h-full w-full"; c.style.touchAction = "pan-y"; c.setAttribute("aria-hidden", "true"); box.appendChild(c);
    this.u = { uLicht: { value: LICHT }, uPapier: { value: farbe(PAPIER) }, uWiese: { value: farbe(WIESE) }, uTinte: { value: farbe(TINTE) }, uSchatten: { value: new THREE.Vector2(-LICHT.x / LICHT.y * 1.25, -LICHT.z / LICHT.y * 1.25) }, uHof: { value: new THREE.Vector2(1, 1) }, uAuf: { value: 0 }, tBoden: { value: null } };
    this.bodenTex = new THREE.CanvasTexture(this.bodenBild); this.bodenTex.premultiplyAlpha = true; this.bodenTex.colorSpace = THREE.NoColorSpace; this.bodenTex.anisotropy = opt.guete ? 8 : 2; this.u.tBoden.value = this.bodenTex;
    const teile = teileBauen(opt.guete > 0), art = (n: string, g: THREE.BufferGeometry, viele = PLATZ) => {
      const aFarbe = new THREE.InstancedBufferAttribute(new Float32Array(viele * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute("aFarbe", aFarbe);
      const mesh = new THREE.InstancedMesh(g, this.material(INST_VS, FARB_FS), viele), s = new THREE.InstancedMesh(g, this.schattenMaterial(INST_VS), viele); s.instanceMatrix = mesh.instanceMatrix; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = s.frustumCulled = false; mesh.renderOrder = 1; s.renderOrder = 3; this.szene.add(mesh, s); this.saetze[n] = { mesh, schatten: s, aFarbe, n: 0 };
    };
    for (const n of ["rumpf", "kopf", "haar", "zopf", "augen", "kappe", "hut", "krone", "ohren"] as const) art(n, teile[n]); art("bein", teile.bein, PLATZ * 2); art("arm", teile.arm, PLATZ * 2); art("zettel", teile.zettel, ZETTEL);
    const marke = (g: THREE.BufferGeometry, f: string) => { const m = new THREE.Mesh(g, this.fest(f)); m.renderOrder = 4; m.visible = false; this.szene.add(m); return m; };
    const rg = new THREE.RingGeometry(.5, .68, 36); rg.rotateX(-Math.PI / 2); this.ring = marke(rg, KORALLE); const pg = new THREE.ConeGeometry(.24, .46, 4); pg.rotateX(Math.PI); this.pfeil = marke(pg, KORALLE);
    const sg = stiefel(); sg.scale(1.15, 1.15, 1.15); this.schuh = marke(sg, GOLD); this.schuhS = new THREE.Mesh(sg, this.schattenMaterial(FEST_VS, GOLD)); this.schuhS.renderOrder = 3; this.schuhS.visible = false; this.szene.add(this.schuhS);
    this.druck = { tF: { value: null }, tN: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uS: { value: 1 }, uTinte: this.u.uTinte, uNahFern: { value: new THREE.Vector2(.5, 300) } };
    const voll = new THREE.BufferGeometry(); voll.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const bild = new THREE.Mesh(voll, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.druck, vertexShader: "out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: DRUCK_FS, depthTest: false, depthWrite: false })); bild.frustumCulled = false; this.schluss.add(bild);
    this.bedienung(); const ro = new ResizeObserver(() => this.groesse()); ro.observe(box); this.aufhoeren.push(() => ro.disconnect());
  }

  private material(vs: string, fs: string, mehr: Record<string, THREE.IUniform> = {}) { return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...this.u, ...mehr }, vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide }); }
  private fest(f: string) { const v = farbe(f); return this.material(FEST_VS, FARB_FS, { uFarbe: { value: new THREE.Vector4(v.x, v.y, v.z, 1) } }); }
  private schattenMaterial(vs: string, f?: string) {
    const m = this.material(schatten(vs), SCHATTEN_FS, f ? { uFarbe: { value: new THREE.Vector4(0, 0, 0, 1) } } : {}); m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.ZeroFactor; m.blendDst = THREE.OneFactor; m.blendEquationAlpha = THREE.MinEquation; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor; return m;
  }

  private bedienung() {
    const c = this.leinwand; let start: [number, number, number, number] | null = null, zog = false;
    const an = <K extends keyof HTMLElementEventMap>(n: K, f: (e: HTMLElementEventMap[K]) => void) => { c.addEventListener(n, f); this.aufhoeren.push(() => c.removeEventListener(n, f)); };
    an("pointerdown", e => { start = [e.clientX, e.clientY, this.winkel, this.neigung]; zog = false; });
    an("pointermove", e => {
      if (start && e.buttons) { const dx = e.clientX - start[0], dy = e.clientY - start[1]; if (Math.hypot(dx, dy) > 7 && !zog) { zog = true; c.setPointerCapture(e.pointerId); } if (zog) { this.winkel = klemm(start[2] - dx * .004, -.75, .75); this.neigung = klemm(start[3] + dy * .003, -.35, .5); } return; }
      if (e.pointerType === "mouse") { const id = this.treffer(e); c.style.cursor = id ? "pointer" : "grab"; this.onZeig?.(id); }
    });
    an("pointerup", e => { if (start && !zog) this.onTipp?.(this.treffer(e)); start = null; }); an("pointercancel", () => { start = null; }); an("pointerleave", () => this.onZeig?.(null)); an("dblclick", () => this.zurueck());
    const v = (e: Event) => { e.preventDefault(); this.onVerloren?.(); }; c.addEventListener("webglcontextlost", v); this.aufhoeren.push(() => c.removeEventListener("webglcontextlost", v));
  }
  naeher(f: number) { this.zoom = klemm(this.zoom * f, .4, 1.1); }
  zurueck() { this.winkel = this.neigung = 0; this.zoom = 1; }
  /** Bildschirmort über dem Kopf einer Person, in Bildpunkten der Bühne */
  ort(id: number): { x: number; y: number } | null { const f = this.figuren.get(id); if (!f) return null; const p = new THREE.Vector3(f.x, f.h * 1.1 + .75 + Math.min(14, f.stapel) * .19, f.z).project(this.kamera); return { x: (p.x * .5 + .5) * this.box.clientWidth, y: (.5 - p.y * .5) * this.box.clientHeight }; }
  private treffer(e: PointerEvent): number | null {
    const r = this.leinwand.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = new THREE.Vector3(); let best: number | null = null, nah = e.pointerType === "mouse" ? 20 : 30;
    for (const f of this.figuren.values()) { if (f.weg) continue; v.set(f.x, f.h * .6, f.z).project(this.kamera); const d = Math.hypot(((v.x * .5 + .5) * r.width - x) * 1.25, ((.5 - v.y * .5) * r.height - y) * .8); if (d < nah) { nah = d; best = f.id; } }
    return best;
  }

  groesse() {
    const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h || this.beendet) return; const s = Math.min(window.devicePixelRatio || 1, [1, 1.5, 2][this.opt.guete]) * this.px, b = Math.round(w * s), hh = Math.round(h * s);
    if (b === this.b && hh === this.h) return; this.b = b; this.h = hh; this.renderer.setPixelRatio(1); this.renderer.setSize(b, hh, false); this.ziel?.depthTexture?.dispose(); this.ziel?.dispose();
    const z = this.ziel = new THREE.WebGLRenderTarget(b, hh, { count: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, samples: this.opt.guete === 2 ? 4 : 0 }); z.depthTexture = new THREE.DepthTexture(b, hh, THREE.UnsignedIntType);
    this.druck.tF.value = z.textures[0]; this.druck.tN.value = z.textures[1]; this.druck.tD.value = z.depthTexture; (this.druck.uPx.value as THREE.Vector2).set(1 / b, 1 / hh); this.druck.uS.value = Math.max(.75, s); this.kamera.aspect = w / h; this.passe(); this.k.neu = true;
  }

  stelleHof(hof: Hof) {
    if (hof.b === this.hof.b && hof.t === this.hof.t) return; this.hof = hof; (this.u.uHof.value as THREE.Vector2).set(hof.b, hof.t); this.bodenBild.width = hof.b * DICHTE; this.bodenBild.height = hof.t * DICHTE; this.bodenTex.dispose();
    if (!this.boden) { const g = new THREE.PlaneGeometry(260, 260); g.rotateX(-Math.PI / 2); this.boden = new THREE.Mesh(g, this.material(FEST_VS, BODEN_FS, { uFarbe: { value: new THREE.Vector4() } })); this.boden.renderOrder = 2; this.szene.add(this.boden); }
    this.feste.forEach(o => { this.szene.remove(o); const m = o as THREE.Mesh; m.geometry.dispose(); (m.material as THREE.Material).dispose(); }); this.feste = [];
    for (const { geo, farbe: f } of kulisse(hof.b, hof.t)) { const m = new THREE.Mesh(geo, this.fest(f)), s = new THREE.Mesh(geo, this.schattenMaterial(FEST_VS, f)); m.renderOrder = 1; s.renderOrder = 3; this.szene.add(m, s); this.feste.push(m, s); }
    for (const m of [this.schuh, this.schuhS]) m.position.set(0, 1.25, -hof.t / 2 - 2.2); this.passe(); this.k.neu = true;
  }
  /** Abstand und Mitte so wählen, dass der ganze Hof ins Bild passt */
  private passe() {
    if (!this.hof.b || !this.b) return; const { b, t } = this.hof, g = this.grund, ecken = [[-b / 2 - .6, 0, t / 2 + .7], [b / 2 + .6, 0, t / 2 + .7], [-b / 2 - .6, 2.6, -t / 2 - 2], [b / 2 + .6, 2.6, -t / 2 - 2]], v = new THREE.Vector3(); g.x = 0; g.z = 0; g.d = 60;
    for (let i = 0; i < 24; i++) { this.richte(g.x, g.z, g.d, 0, 0); let x = 0, o = -9, un = 9; for (const e of ecken) { v.set(e[0], e[1], e[2]).project(this.kamera); x = Math.max(x, Math.abs(v.x)); o = Math.max(o, v.y); un = Math.min(un, v.y); } g.z -= (o + un) / 2 * g.d * .22; g.d *= 1 + (Math.max(x, (o - un) / 2) / .985 - 1) * .7; }
  }
  private richte(x: number, z: number, d: number, w: number, n: number) { const c = this.kamera, a = klemm((this.hof.b > this.hof.t ? .86 : 1.0) + n, .4, 1.35); c.position.set(x + Math.sin(w) * Math.cos(a) * d, Math.sin(a) * d, z + Math.cos(w) * Math.cos(a) * d); c.near = d * .3; c.far = d * 2.4; (this.druck.uNahFern.value as THREE.Vector2).set(c.near, c.far); c.lookAt(x, 0, z); c.updateProjectionMatrix(); c.updateMatrixWorld(); }

  setze(l: Lage) {
    const erst = !this.lage, neuerPlan = this.lage?.choreo !== l.choreo; this.lage = l;
    const da = new Set(l.leute.map(p => p.id));
    for (const p of l.leute) {
      const alt = this.figuren.get(p.id), f = farbe(p.blank ? (p.id === l.ich ? KORALLE : UMFRAGE_FARBE) : SHIRT_FARBE[p.shirt] ?? "#ffffff"), h = 1.12 + klemm((p.groesse - 130) / 62, -.2, 1.15) * 1.0;
      if (alt) { Object.assign(alt, p); alt.weg = false; alt.h = h; if (alt.farbeSoll.distanceTo(f) > .01) { alt.farbeSoll = f; alt.sprung = 1; } }
      else { const x = erst ? (zufall(p.id, 1) - .5) * this.hof.b * .92 : -this.hof.b / 2 - 3.5, z = erst ? (zufall(p.id, 2) - .5) * this.hof.t * .86 : 1; this.figuren.set(p.id, { ...p, x, z, vx: 0, vz: 0, zx: x, zz: z, tore: [], tempo: 3, warte: 0, dreh: (zufall(p.id, 3) - .5) * 3, phase: zufall(p.id, 4) * 9, gang: 0, druck: erst ? 1 : 0, soll: 1, stapel: 0, stapelSoll: 0, sprung: 0, weg: false, wander: 0, ruhe: 0, farbe: f.clone(), farbeSoll: f, h, schuettel: 0, gesicht: p.blank ? 0 : 1 }); }
    }
    for (const f of this.figuren.values()) if (!da.has(f.id) && !f.weg) { f.weg = true; f.zx = this.hof.b / 2 + 4; f.zz = f.z * .3; f.tore = []; f.tempo = 6; f.soll = 0; f.warte = zufall(f.id, 9) * .4; }
    for (const id of l.falsch) { const f = this.figuren.get(id); if (f) f.schuettel = 1.6; }
    if (neuerPlan) {
      for (const p of l.choreo.plaetze) {
        const f = this.figuren.get(p.id); if (!f || f.weg) continue; const quer = this.hof.b > this.hof.t;
        // Nur Tore, die auf dem Weg nach vorn liegen; zurück geht man außen herum
        f.tore = p.tore.filter(t => (quer ? t[0] > f.x + .3 && t[0] < p.x : t[1] > f.z + .3 && t[1] < p.z)); f.zx = p.x; f.zz = p.z; let w = 0, x = f.x, z = f.z; for (const [a, b] of [...f.tore, [p.x, p.z]]) { w += Math.hypot(a - x, b - z); x = a; z = b; }
        f.tempo = klemm(w / 1.9, 1.5, 11); f.warte = w < .3 ? 0 : zufall(p.id, 5) * .5; if (p.drin && !f.druck && f.soll < .5) f.sprung = 1; f.soll = p.drin ? 1 : 0; f.stapelSoll = p.stapel; f.wander = 2 + zufall(p.id, 6) * 5;
      }
      this.wartet = l.choreo;
    }
  }

  /** Ohne Laufen: gleich ankommen (wenig Bewegung gewünscht) */
  private springe() { for (const f of this.figuren.values()) { f.x = f.zx; f.z = f.zz; f.tore = []; f.vx = f.vz = 0; f.druck = f.soll; f.stapel = f.stapelSoll; f.farbe.copy(f.farbeSoll); } }

  private bewege(dt: number) {
    const L = this.lage!, ruhig = !!this.opt.ruhig; if (ruhig) this.springe(); const alle = [...this.figuren.values()], gehend: Figur[] = [];
    for (const f of alle) {
      if (f.warte > 0) { f.warte -= dt; } else {
        const [tx, tz] = f.tore[0] ?? [f.zx, f.zz], dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz), letzt = !f.tore.length; if (!letzt && d < .55) f.tore.shift();
        const v = letzt ? Math.min(f.tempo, d * 5) : f.tempo, k = 1 - Math.exp(-dt * 9); f.vx += ((d > .01 ? dx / d * v : 0) - f.vx) * k; f.vz += ((d > .01 ? dz / d * v : 0) - f.vz) * k; if (d > .5 || !letzt) gehend.push(f);
      }
      if (f.weg && Math.abs(f.x - f.zx) < .4) { this.figuren.delete(f.id); continue; }
      if (L.frei && !ruhig && (f.wander -= dt) < 0) { f.wander = 3 + Math.random() * 6; f.tempo = 1.1; f.zx = klemm(f.zx + (Math.random() - .5) * 3, -this.hof.b / 2 + 1, this.hof.b / 2 - 1); f.zz = klemm(f.zz + (Math.random() - .5) * 2.4, -this.hof.t / 2 + 1, this.hof.t / 2 - 1); }
      if (!L.frei && f.soll > .5 && !ruhig && (f.wander -= dt) < 0) { f.wander = 4 + Math.random() * 9; f.sprung = 1; }
    }
    // Wer läuft, weicht anderen aus
    for (const f of gehend) { let ax = 0, az = 0; for (const g of alle) { if (g === f) continue; const dx = f.x - g.x, dz = f.z - g.z, q = dx * dx + dz * dz; if (q < .42 && q > 1e-5) { const d = Math.sqrt(q), s = (.65 - d) / d; ax += dx * s; az += dz * s; } } f.x += klemm(ax * 5, -4, 4) * dt; f.z += klemm(az * 5, -4, 4) * dt; }
    for (const f of alle) {
      f.x += f.vx * dt; f.z += f.vz * dt; const v = Math.hypot(f.vx, f.vz), lauf = klemm(v / 2.2, 0, 1); f.gang = zieh(f.gang, lauf, dt, .08); f.phase += dt * (3 + Math.min(v, 7) * 2.1);
      const will = v > .5 ? Math.atan2(f.vx, f.vz) : f.soll > .5 ? Math.sin(this.zeit * .5 + f.id) * .25 : (zufall(f.id, 7) - .5) * 2.6 + Math.sin(this.zeit * .3 + f.id) * .2; let dw = (will - f.dreh) % (Math.PI * 2); if (dw > Math.PI) dw -= Math.PI * 2; if (dw < -Math.PI) dw += Math.PI * 2; f.dreh += dw * (1 - Math.exp(-dt * 9));
      const nah = Math.hypot(f.zx - f.x, f.zz - f.z) < 1.2; if (f.soll > f.druck ? nah || f.weg : true) f.druck = zieh(f.druck, f.soll, dt, f.soll > .5 ? .12 : .25); if (nah) f.stapel = Math.min(f.stapelSoll, f.stapel + dt * 9); else if (f.stapelSoll < f.stapel) f.stapel = f.stapelSoll;
      f.sprung = Math.max(0, f.sprung - dt * 1.9); f.schuettel = Math.max(0, f.schuettel - dt); f.farbe.lerp(f.farbeSoll, 1 - Math.exp(-dt * 6)); f.gesicht = zieh(f.gesicht, f.blank && f.id !== L.ich ? 0 : 1, dt, .15);
    }
  }

  private M = new THREE.Matrix4(); private B = new THREE.Matrix4(); private T = new THREE.Matrix4(); private E = new THREE.Euler(); private Q = new THREE.Quaternion(); private P = new THREE.Vector3(); private G = new THREE.Vector3();
  private lege(satz: string, basis: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number, f: THREE.Vector3, druck: number) {
    const s = this.saetze[satz], i = s.n; if (i >= s.aFarbe.count) return; s.n++; this.Q.setFromEuler(this.E.set(rx, ry, rz)); this.T.compose(this.P.set(x, y, z), this.Q, this.G.set(sx, sy, sz)); this.M.multiplyMatrices(basis, this.T).toArray(s.mesh.instanceMatrix.array, i * 16); const a = s.aFarbe.array as Float32Array; a[i * 4] = f.x; a[i * 4 + 1] = f.y; a[i * 4 + 2] = f.z; a[i * 4 + 3] = druck;
  }
  private static F = { tinte: farbe(TINTE), haut: HAUT.map(farbe), haar: HAAR.map(farbe), blass: farbe("#e9edfb"), zettel: [farbe("#fffaf0"), farbe("#ffcf5a")], hose: ["#2b3280", "#3f4a63", "#6a4a86"].map(farbe), kopf: Object.fromEntries(Object.entries(KOPF_FARBE).map(([k, v]) => [k, farbe(v)])) };
  private male() {
    const F = HofBuehne.F; for (const s of Object.values(this.saetze)) s.n = 0;
    for (const f of this.figuren.values()) {
      const q = f.h / 1.62, w = .86 + q * .16, s = Math.sin(f.phase), g = f.gang, sp = f.sprung > 0 ? Math.abs(Math.sin(f.sprung * Math.PI * 2)) * .34 * f.sprung : 0, atem = Math.sin(this.zeit * 2.2 + f.id) * .012 * (1 - g), y = Math.abs(Math.cos(f.phase)) * .1 * g + sp;
      this.Q.setFromEuler(this.E.set(g * .13, f.dreh, Math.sin(f.phase) * .05 * g, "YXZ")); this.B.compose(this.P.set(f.x, y, f.z), this.Q, this.G.set(1, 1, 1)); this.E.order = "XYZ"; const B = this.B, d = f.druck;
      const hose = f.blank ? f.farbe : F.hose[Math.floor(zufall(f.id, 10) * 3)], haut = f.blank ? F.blass : F.haut[Math.floor(zufall(f.id, 11) * 5)], jubel = sp > 0 ? 1 : 0;
      for (const k of [-1, 1]) { this.lege("bein", B, k * .12 * w, .44 * q, 0, s * k * .85 * g, 0, 0, w, q, w, hose, d); this.lege("arm", B, k * .25 * w, .93 * q, 0, -s * k * .8 * g, 0, k * (.22 + jubel * 2.3 * f.sprung), w, q * .95, w, f.blank ? f.farbe : haut, d); }
      this.lege("rumpf", B, 0, .38 * q, 0, 0, 0, 0, w, q * (1 + atem), w, f.farbe, d);
      const ky = 1.03 * q + .25 * w, nein = f.schuettel > 0 ? Math.sin(f.schuettel * 17) * .55 * Math.min(1, f.schuettel) : Math.sin(this.zeit * .7 + f.id * 3) * .22 * (1 - g), kx = 1.06 * w; this.lege("kopf", B, 0, ky, 0, 0, nein, 0, kx, kx, kx, haut, d);
      if (!f.blank) { const haar = F.haar[Math.floor(zufall(f.id, 12) * 5)]; this.lege("haar", B, 0, ky, 0, 0, nein, 0, kx, kx, kx, haar, d); if (zufall(f.id, 13) > .55) this.lege("zopf", B, 0, ky, 0, 0, nein, 0, kx, kx, kx, haar, d); }
      if (f.gesicht > .05) { const zu = (this.zeit * .31 + zufall(f.id, 14)) % 1 < .03 ? .12 : 1; this.lege("augen", B, 0, ky, 0, 0, nein, 0, kx, kx * zu * f.gesicht, kx, F.tinte, 1); }
      const hut = ({ Kappe: "kappe", Hut: "hut", Krone: "krone", Hasenohren: "ohren" } as Record<string, string>)[f.kopf]; if (hut) this.lege(hut, B, 0, ky, 0, 0, nein, 0, kx, kx, kx, F.kopf[f.kopf], d);
      const n = Math.min(14, Math.floor(f.stapel + .001)); for (let k = 0; k < n; k++) this.lege("zettel", B, Math.sin(k * 2.4 + f.id) * .03, ky + (hut ? .52 : .36) * kx + .1 + k * .19, 0, 0, Math.sin(k * 1.7 + f.id) * .3, 0, 1, 1, 1, F.zettel[k % 2], 1);
    }
    this.B.identity(); for (const s of this.lage!.choreo.saeulen) for (let k = 0; k < Math.min(s.n, 70); k++) this.lege("zettel", this.B, s.x + Math.sin(k * 2.1) * .04, .05 + k * .085, s.z, 0, Math.sin(k * 1.3 + s.x) * .22, 0, 1.7, .55, 1.7, F.zettel[k % 2], Math.min(1, Math.max(0, (this.u.uAuf.value as number) * 1.4 - .3 - k * .01)) > .02 ? 1 : 0);
    for (const s of Object.values(this.saetze)) { s.mesh.count = s.schatten.count = s.n; s.mesh.visible = s.schatten.visible = s.n > 0; s.mesh.instanceMatrix.needsUpdate = true; s.aFarbe.needsUpdate = true; }
    const l = this.lage!, m = this.figuren.get(l.ich ?? l.gewaehlt ?? -1); this.ring.visible = this.pfeil.visible = !!m; if (m) { const p = 1 + Math.sin(this.zeit * 5) * .07; this.ring.position.set(m.x, .03, m.z); this.ring.scale.set(p, 1, p); this.pfeil.position.set(m.x, m.h * 1.1 + 1.05 + Math.min(14, m.stapel) * .19 + Math.abs(Math.sin(this.zeit * 4)) * .22, m.z); this.pfeil.rotation.y = this.zeit * 2; }
    this.schuh.visible = this.schuhS.visible = l.stiefel; this.schuh.rotation.y = this.schuhS.rotation.y = this.opt.ruhig ? .5 : this.zeit * .8;
  }

  schritt(roh: number) {
    if (this.beendet || !this.lage) return; if (!this.b) this.groesse(); if (!this.b) return; const dt = Math.min(roh, .05), r = this.renderer; this.miss(roh); this.zeit += dt;
    // Boden: alte Farbe zieht sich zurück, dann läuft die neue Zeichnung ein
    const auf = this.u.uAuf; if (this.wartet) { auf.value = Math.max(0, (auf.value as number) - dt * 6); if (!(auf.value as number) || this.opt.ruhig) { const g = this.bodenBild.getContext("2d"); if (g) maleBoden(g, this.wartet, this.hof); this.bodenTex.needsUpdate = true; this.wartet = null; } } else auf.value = this.opt.ruhig ? 1 : Math.min(1, (auf.value as number) + dt * 1.5);
    this.bewege(dt); this.male();
    const k = this.k, g = this.grund, z = k.neu ? 1e-6 : .16; k.neu = false; k.d = zieh(k.d, g.d * this.zoom, dt, z); k.x = zieh(k.x, g.x, dt, z); k.z = zieh(k.z, g.z, dt, z);
    this.richte(k.x, k.z, k.d, this.wAkt = zieh(this.wAkt, this.winkel, dt, .1), this.nAkt = zieh(this.nAkt, this.neigung, dt, .1));
    r.setRenderTarget(this.ziel); r.setClearColor(0x8ccdb9, 1); r.clear(); r.render(this.szene, this.kamera); r.setRenderTarget(null); r.clear(); r.render(this.schluss, this.flach);
  }
  private wAkt = 0; private nAkt = 0;
  /** Hält etwa 40 Bilder je Sekunde: erst weniger Bildpunkte, dann die nächstkleinere Güte */
  private miss(dt: number) {
    if (this.opt.vonHand || document.hidden || (dt > .4 && !document.hasFocus())) return; const z = this.zeiten; z.push(dt); if (z.length < 50) return; const m = z.sort((a, b) => a - b)[z.length >> 1]; this.zeiten = [];
    if (m > .027 && this.px > .62) { this.px *= .82; this.groesse(); } else if (m > .036 && this.opt.guete > 0) this.onLangsam?.();
  }
  entsorge() {
    this.beendet = true; this.aufhoeren.forEach(f => f()); this.szene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.ziel?.depthTexture?.dispose(); this.ziel?.dispose(); this.bodenTex.dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.leinwand.remove();
  }
}
