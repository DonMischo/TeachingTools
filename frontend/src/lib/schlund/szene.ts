/** Das Bild von »SCHLUND«: Arena in three.js mit Bildkette (Szene → Lichtablenkung → Löcher → Leuchten → Schlussbild). */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { Feld, Sichtbar } from "./feld";
import type { Klang } from "./klang";
import { FUNKE_FS, FUNKE_VS, GITTER_FS, GITTER_VS, HIMMEL_FS, LINSE_FS, LOCH_FS, LOCH_VS, LOECHER, SCHLUSS_FS, STERN_FS, STERN_VS, VOLL_VS, WELLEN } from "./stoffe";
import { radius, VORTEIL } from "./welt";

const FUNKEN = 3200, STERNE = 1900;
/** Farbe der Scheibe sagt, was ein Loch für dich ist */
const FARBE = { ich: [1.7, .78, .16], beute: [.14, 1.0, 1.55], gleich: [.85, .42, 1.7], gefahr: [1.9, .16, .20], schau: [[1.7, .78, .16], [.16, 1, 1.5], [1.6, .3, .9], [.75, .45, 1.8], [.35, 1.45, .6], [1.8, .4, .16]] } as const;
const STERNFARBE = [[1.5, .38, .13], [1.6, 1.02, .4], [.42, .78, 2.1], [.75, 1.6, 1.9], [1.1, .8, 1.3]];
type Blick = "ich" | "arena" | "spitze";
type Funke = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; dauer: number; r: number; g: number; b: number; gr: number; ziel: number; w: number; abstand: number };
export type Schild = { id: number; x: number; y: number; r: number; name: string; m: number; art: "ich" | "beute" | "gleich" | "gefahr" | "schau" };

const zieh = (a: number, b: number, dt: number, t: number) => b + (a - b) * Math.exp(-dt / t);

export class Szene {
  readonly leinwand: HTMLCanvasElement; blick: Blick = "ich"; schilder: Schild[] = [];
  /** Bildort des eigenen Lochs in CSS-Pixeln */ mitte: [number, number] = [0, 0];
  onVerloren: (() => void) | null = null;
  private r: THREE.WebGLRenderer; private kette: EffectComposer; private leuchten: UnrealBloomPass; private linse: ShaderPass; private schluss: ShaderPass;
  private szene = new THREE.Scene(); private vorn = new THREE.Scene(); private dunkel = new THREE.Scene(); private kamera = new THREE.PerspectiveCamera(42, 1, 1, 900);
  private u = { uZeit: { value: 0 }, uLoch: { value: Array.from({ length: LOECHER }, () => new THREE.Vector4()) }, uWelle: { value: Array.from({ length: WELLEN }, () => new THREE.Vector4(0, 0, -99, 0)) }, uZahl: { value: 0 }, uRechts: { value: new THREE.Vector3(1, 0, 0) }, uHoch: { value: new THREE.Vector3(0, 1, 0) }, uFern: { value: 50 }, uWeit: { value: 100 }, uBreit: { value: 1 }, uOrt: { value: new THREE.Vector2() }, uHoehe: { value: 800 } };
  private gitter: THREE.Mesh; private sterne: THREE.InstancedBufferGeometry; private aStern = new Float32Array(STERNE * 4); private aAlter = new Float32Array(STERNE); private geburt = new Map<number, number>();
  private funken: Funke[] = []; private fGeo = new THREE.BufferGeometry(); private fOrt = new Float32Array(FUNKEN * 3); private fFarbe = new Float32Array(FUNKEN * 4);
  private loch: THREE.InstancedBufferGeometry; private lOrt = new Float32Array(48 * 4); private lFarbe = new Float32Array(48 * 3); private lArt = new Float32Array(48 * 4); private lJet = new Float32Array(48 * 2);
  private je = new Map<number, { R: number; puls: number; jet: number; schutz: number; farbe: number[]; weg: number }>();
  private wellen: { x: number; y: number; r: number; kraft: number; tempo: number }[] = [];
  private kx = 0; private kz = 0; private fern = 90; private neig = .95; private beben = 0; private sog = 0; private bunt = 0; private grau = 0; private gefahr = 0; private blitz = 0; private erst = true;
  private b = 0; private h = 0; private punkte = 1; private zeiten: number[] = []; private ro: ResizeObserver; private wenig: boolean; private v = new THREE.Vector3();

  constructor(private box: HTMLElement, private feld: Feld, private klang: Klang | null, private fest = false) {
    this.wenig = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: fest }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.autoClear = false;
    this.leinwand = this.r.domElement; this.leinwand.className = "sl-bild"; this.leinwand.setAttribute("aria-hidden", "true"); box.prepend(this.leinwand);
    this.leinwand.addEventListener("webglcontextlost", e => { e.preventDefault(); this.onVerloren?.(); });
    const u = this.u, plus = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending } as const, stoff = (vertexShader: string, fragmentShader: string, mehr: THREE.ShaderMaterialParameters = plus) => new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, ...mehr });
    const dazu = (s: THREE.Scene, g: THREE.BufferGeometry, m: THREE.Material, nr: number, punkte = false) => { const o = punkte ? new THREE.Points(g, m) : new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = nr; s.add(o); return o; };
    dazu(this.szene, new THREE.PlaneGeometry(2, 2), stoff(VOLL_VS, HIMMEL_FS, { depthTest: false, depthWrite: false }), 0);
    const g = new THREE.PlaneGeometry(1, 1, 200, 200); g.rotateX(-Math.PI / 2); this.gitter = dazu(this.szene, g, stoff(GITTER_VS, GITTER_FS), 1) as THREE.Mesh;
    const quad = (attribute: [string, Float32Array, number][]) => { const q = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); q.index = p.index; q.setAttribute("position", p.getAttribute("position")); for (const [n, a, k] of attribute) q.setAttribute(n, new THREE.InstancedBufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage)); q.instanceCount = 0; return q; };
    this.sterne = quad([["aStern", this.aStern, 4], ["aAlter", this.aAlter, 1]]); dazu(this.szene, this.sterne, stoff(STERN_VS, STERN_FS, { ...plus, side: THREE.DoubleSide }), 2);
    this.fGeo.setAttribute("position", new THREE.BufferAttribute(this.fOrt, 3).setUsage(THREE.DynamicDrawUsage)); this.fGeo.setAttribute("aFarbe", new THREE.BufferAttribute(this.fFarbe, 4).setUsage(THREE.DynamicDrawUsage)); dazu(this.szene, this.fGeo, stoff(FUNKE_VS, FUNKE_FS), 3, true);
    this.loch = quad([["aOrt", this.lOrt, 4], ["aFarbe", this.lFarbe, 3], ["aArt", this.lArt, 4], ["aJet", this.lJet, 2]]);
    // Farbe kommt dazu, der Schatten deckt ab
    dazu(this.vorn, this.loch, stoff(LOCH_VS, LOCH_FS, { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true }), 0);
    this.kette = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); this.kette.addPass(new RenderPass(this.szene, this.kamera));
    this.linse = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uBreit: u.uBreit, uZahl: { value: 0 }, uSchirm: { value: Array.from({ length: LOECHER }, () => new THREE.Vector4()) }, uRing: { value: Array.from({ length: WELLEN }, () => new THREE.Vector4()) } }, vertexShader: VOLL_VS, fragmentShader: LINSE_FS })); this.kette.addPass(this.linse);
    const p = new RenderPass(this.vorn, this.kamera); p.clear = false; this.kette.addPass(p);
    this.leuchten = new UnrealBloomPass(new THREE.Vector2(4, 4), .30, .55, .75); this.kette.addPass(this.leuchten);
    // Das Leuchten läuft sonst in die Schatten: danach noch einmal schwarz decken
    dazu(this.dunkel, this.loch, stoff(LOCH_VS, LOCH_FS, { defines: { SCHATTEN: 1 }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }), 0); const p2 = new RenderPass(this.dunkel, this.kamera); p2.clear = false; this.kette.addPass(p2);
    this.schluss = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uZeit: u.uZeit, uSog: { value: 0 }, uBunt: { value: 0 }, uGrau: { value: 0 }, uGefahr: { value: 0 }, uBlitz: { value: 0 }, uMitte: { value: new THREE.Vector2(.5, .5) } }, vertexShader: VOLL_VS, fragmentShader: SCHLUSS_FS })); this.kette.addPass(this.schluss);
    this.groesse(); this.ro = new ResizeObserver(() => this.groesse()); this.ro.observe(box);
  }

  private groesse() {
    const b = this.box.clientWidth, h = this.box.clientHeight; if (!b || !h) return; this.b = b; this.h = h; const px = Math.min(window.devicePixelRatio || 1, 1.5) * this.punkte;
    this.r.setPixelRatio(px); this.r.setSize(b, h, false); this.kette.setPixelRatio(px); this.kette.setSize(b, h); this.kamera.aspect = b / h; this.u.uBreit.value = b / h; this.u.uHoehe.value = h * px * 1.3;
  }
  /** Zu langsam? Erst weniger Bildpunkte, dann ohne Leuchten. */
  private miss(dt: number) {
    if (this.fest || document.hidden) return; this.zeiten.push(dt); if (this.zeiten.length < 50) return; const m = this.zeiten.sort((a, b) => a - b)[25]; this.zeiten = [];
    if (m > .024 && this.punkte > .5) { this.punkte *= .8; this.groesse(); } else if (m > .03) this.leuchten.enabled = false;
  }

  // ---------- Wirkungen ----------
  private funke(f: Partial<Funke>) { if (this.funken.length >= FUNKEN) this.funken.splice(0, 40); this.funken.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, dauer: 1, r: 1, g: 1, b: 1, gr: .5, ziel: 0, w: 0, abstand: 0, ...f }); }
  /** Zerrissen und in den Schlund gewickelt */
  private strudel(ziel: number, x: number, z: number, farbe: number[], n: number, gr: number) {
    const q = this.feld.sichtbar.find(s => s.id === ziel); if (!q) return; const dx = x - q.x, dz = z + q.y, w = Math.atan2(dz, dx), a = Math.hypot(dx, dz);
    for (let i = 0; i < n; i++) { const k = i / n, hell = .5 + Math.random() * .9; this.funke({ ziel, w: w + (Math.random() - .5) * .25 - k * .35, abstand: a * (1 + (Math.random() - .3) * .3 + k * .25), dauer: .55 + k * .55 + Math.random() * .2, r: farbe[0] * hell, g: farbe[1] * hell, b: farbe[2] * hell, gr: gr * (.5 + Math.random() * .7) }); }
  }
  private sprueh(x: number, z: number, n: number, tempo: number, gr: number, farben: number[][]) {
    for (let i = 0; i < n; i++) { const w = Math.random() * 6.283, s = tempo * (.15 + Math.random() ** 2 * 1.1), f = farben[i % farben.length]; this.funke({ x, z, vx: Math.cos(w) * s, vz: Math.sin(w) * s, vy: (Math.random() - .3) * s * .4, dauer: .7 + Math.random() * 1.3, r: f[0], g: f[1], b: f[2], gr: gr * (.4 + Math.random()) }); }
  }
  private welle(x: number, y: number, kraft: number, tempo = 42) { this.wellen.push({ x, y, r: 0, kraft, tempo }); if (this.wellen.length > WELLEN) this.wellen.shift(); }
  /** 1 = direkt vor der Kamera, 0 = weit weg */
  private naehe(x: number, z: number) { return Math.max(0, 1 - Math.hypot(x - this.kx, z - this.kz) / (this.fern * 1.1)); }

  private wirke() {
    for (const e of this.feld.holeEreignisse()) {
      if (e[0] === "weg") { const [, wer, x, y, art] = e, j = this.je.get(wer); this.strudel(wer, x, -y, STERNFARBE[art], [7, 9, 22, 20, 4][art], [.6, .7, 1, .8, .45][art]); if (j) j.puls = Math.min(1, j.puls + [.16, .22, .6, .7, .08][art]); if (wer === this.feld.ich) this.klang?.happen(art); if (art === 3) this.welle(x, -y, .35, 30); }
      else if (e[0] === "f") {
        const [, a, b, x, y, m] = e, R = radius(m), j = this.je.get(a), alt = this.je.get(b), nah = this.naehe(x, -y), meins = a === this.feld.ich || b === this.feld.ich;
        this.strudel(a, x, -y, alt?.farbe ?? [1.6, .7, .3], Math.min(170, 50 + R * 14), 1.1); this.sprueh(x, -y, 50, 16 + R * 3, .7, [[1.8, 1.6, 1.4], alt?.farbe ?? [1.6, .7, .3]]); if (j) j.puls = 1.6;
        this.welle(x, -y, Math.min(1.7, .5 + R * .12)); setTimeout(() => this.welle(x, -y, Math.min(1.2, .3 + R * .09)), 170);
        if (!this.wenig) { this.beben = Math.max(this.beben, nah * (meins ? 1.3 : .5)); this.bunt = Math.max(this.bunt, nah * (meins ? 1.4 : .4)); } if (meins) this.blitz = this.wenig ? .1 : .35; this.klang?.verschmelzung(Math.max(meins ? 1 : 0, nah * .5));
      } else if (e[0] === "n") {
        const [, x, y] = e, nah = this.naehe(x, -y); this.welle(x, -y, 2, 60); this.welle(x, -y, 1.1, 34); this.sprueh(x, -y, 420, 46, 1.4, [[2.2, 1.5, .7], [.5, .9, 2.2], [2, .4, .7], [1.9, 1.9, 1.9]]);
        this.funke({ x, z: -y, dauer: .9, r: 3, g: 2.8, b: 2.6, gr: 60 }); this.blitz = Math.max(this.blitz, nah * (this.wenig ? .1 : .6)); if (!this.wenig) { this.beben = Math.max(this.beben, nah * 2); this.bunt = Math.max(this.bunt, nah * 2); } this.klang?.nova(.25 + nah * .75);
      } else if (e[0] === "r") { const q = this.feld.sichtbar.find(s => s.id === e[1]); if (q) this.welle(q.x, -q.y, .4, 26); if (e[1] === this.feld.ich) this.klang?.zurueck(); }
    }
  }

  // ---------- Bild ----------
  schritt(dtRoh: number) {
    if (!this.b) return; const dt = Math.min(dtRoh, .1), u = this.u, F = this.feld; this.miss(dtRoh); u.uZeit.value += dt; F.rechne(dt); this.wirke();
    const ich = F.sichtbar.find(q => q.id === F.ich), frass = F.frass !== null ? F.sichtbar.find(q => q.id === F.frass) : undefined;
    this.kameraVor(dt, ich ?? frass, ich); this.setzeLoecher(dt, ich); this.setzeSterne(); this.setzeFunken(dt); this.setzeWellen(dt); this.setzeSchilder(ich);
    const s = this.schluss.uniforms, vor = ich && this.blick === "ich" ? F.sichtbar.reduce((g, q) => q.id !== ich.id && q.m > ich.m * VORTEIL ? Math.max(g, 1 - (Math.hypot(q.x - ich.x, q.y - ich.y) - radius(q.m)) / (radius(q.m) * 1.6 + 7)) : g, 0) : 0;
    this.sog = zieh(this.sog, ich?.jet && !this.wenig ? 1 : 0, dt, .16); this.gefahr = zieh(this.gefahr, ich?.schutz ? 0 : vor, dt, .2); this.grau = zieh(this.grau, this.blick === "ich" && F.ich !== null && !ich && F.phase !== "ende" ? .85 : 0, dt, .25); this.bunt *= Math.exp(-dt * 3); this.blitz *= Math.exp(-dt * 6); this.klang?.jet(!!ich?.jet);
    s.uSog.value = this.sog; s.uGefahr.value = this.gefahr * (.75 + .25 * Math.sin(u.uZeit.value * 9)); s.uGrau.value = this.grau; s.uBunt.value = this.bunt; s.uBlitz.value = this.blitz; s.uMitte.value.set(this.mitte[0] / this.b, 1 - this.mitte[1] / this.h);
    this.kette.render(dt); this.erst = false;
  }

  private kameraVor(dt: number, q: Sichtbar | undefined, ich: Sichtbar | undefined) {
    const F = this.feld, c = this.kamera, schmal = Math.max(1, 1.15 / c.aspect), t = (u: number) => this.erst ? 1e-6 : u; let zx = 0, zz = 0, fern: number, neig = 1.02;
    const ziel = this.blick === "spitze" ? F.sichtbar.reduce<Sichtbar | undefined>((a, b) => (!a || b.m > a.m ? b : a), undefined) : this.blick === "ich" ? q : undefined;
    if (ziel) { zx = ziel.x + ziel.vx * .28; zz = -ziel.y - ziel.vy * .28; fern = (44 + radius(ziel.m) * 6.2) * schmal * (ziel.jet ? 1.1 : 1); neig = .93; } else if (this.blick === "ich") { zx = this.kx; zz = this.kz; fern = this.fern; } else { fern = F.weit * 2.62 * Math.max(1, 1.72 / c.aspect); zz = F.weit * .06; neig = 1.08; }
    this.kx = zieh(this.kx, zx, dt, t(.16)); this.kz = zieh(this.kz, zz, dt, t(.16)); this.fern = zieh(this.fern, fern, dt, t(ich ? .5 : .8)); this.neig = zieh(this.neig, neig, dt, t(.6)); this.beben *= Math.exp(-dt * 4);
    const z = this.u.uZeit.value, w = this.blick === "arena" && !this.wenig ? Math.sin(z * .06) * .16 : 0, B = this.beben * this.fern * .012, x = this.kx + Math.sin(z * 61) * B, zq = this.kz + Math.sin(z * 53 + 1) * B, d = this.fern, n = this.neig;
    c.position.set(x + Math.sin(w) * Math.cos(n) * d, Math.sin(n) * d, zq + Math.cos(w) * Math.cos(n) * d); c.near = d * .1; c.far = d * 4 + 100; c.lookAt(x, 0, zq); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const e = c.matrixWorld.elements; this.u.uRechts.value.set(e[0], e[1], e[2]); this.u.uHoch.value.set(e[4], e[5], e[6]); this.u.uFern.value = d; this.u.uWeit.value = F.weit; this.u.uOrt.value.set(this.kx, -this.kz);
    const g = Math.min(F.weit * 2 + 30, d * 3.4), feld = g / 200; this.gitter.scale.set(g, 1, g); const mx = g >= F.weit * 2 + 30 ? 0 : x, mz = g >= F.weit * 2 + 30 ? 0 : zq - d * .15; this.gitter.position.set(Math.round(mx / feld) * feld, 0, Math.round(mz / feld) * feld);
  }

  private art(q: Sichtbar, ich: Sichtbar | undefined): Schild["art"] { if (this.feld.ich === null || this.blick !== "ich") return "schau"; if (q.id === this.feld.ich) return "ich"; const m = ich?.m ?? 0; return m > q.m * VORTEIL ? "beute" : q.m > m * VORTEIL ? "gefahr" : "gleich"; }

  private setzeLoecher(dt: number, ich: Sichtbar | undefined) {
    const F = this.feld, alle = [...F.sichtbar].sort((a, b) => b.m - a.m).slice(0, 48), nah = [...alle].sort((a, b) => Math.hypot(a.x - this.kx, -a.y - this.kz) - radius(a.m) * 3 - Math.hypot(b.x - this.kx, -b.y - this.kz) + radius(b.m) * 3).slice(0, LOECHER), schirm = this.linse.uniforms.uSchirm.value as THREE.Vector4[];
    for (const [id, j] of this.je) if (!alle.some(q => q.id === id) && (j.weg += dt) > 2) this.je.delete(id);
    alle.forEach((q, i) => {
      let j = this.je.get(q.id); if (!j || j.weg > .2) { j = { R: .05, puls: 1, jet: 0, schutz: 1, farbe: [1, 1, 1], weg: 0 }; this.je.set(q.id, j); } j.weg = 0;
      const art = this.art(q, ich), soll = art === "schau" ? FARBE.schau[q.id % 6] : FARBE[art]; j.farbe = j.farbe.map((f, k) => zieh(f, soll[k], dt, .25)); j.R = zieh(j.R, radius(q.m), dt, .14); j.puls *= Math.exp(-dt * 3.2); j.jet = zieh(j.jet, q.jet ? 1 : 0, dt, .09); j.schutz = zieh(j.schutz, q.schutz ? 1 : 0, dt, .2);
      const R = j.R * (1 + j.puls * .07); this.lOrt.set([q.x, 0, -q.y, R], i * 4); this.lFarbe.set(j.farbe, i * 3); this.lArt.set([(q.id * .618) % 1, j.schutz, j.puls, j.jet], i * 4);
      const v = Math.hypot(q.vx, q.vy) || 1, vx = -q.vx / v, vz = q.vy / v, r = this.u.uRechts.value, h = this.u.uHoch.value, a = vx * r.x + vz * r.z, b = vx * h.x + vz * h.z, l = Math.hypot(a, b) || 1; this.lJet.set([a / l, b / l], i * 2);
      if (q.jet && Math.random() < dt * 45) for (let k = 0; k < 2; k++) this.funke({ x: q.x + vx * R * 1.3, z: -q.y + vz * R * 1.3, vx: vx * 26 + (Math.random() - .5) * 7, vz: vz * 26 + (Math.random() - .5) * 7, dauer: .45 + Math.random() * .4, r: .6, g: 1, b: 2.2, gr: .55 + R * .10 });
      const n = nah.indexOf(q); if (n >= 0) { this.u.uLoch.value[n].set(q.x, -q.y, R, 0); const p = this.v.set(q.x, 0, -q.y).project(this.kamera); schirm[n].set(p.x * .5 + .5, p.y * .5 + .5, R / this.tiefe(q.x, -q.y), this.vorne(q.x, -q.y)); }
    });
    this.u.uZahl.value = this.linse.uniforms.uZahl.value = nah.length; this.loch.instanceCount = alle.length; for (const n of ["aOrt", "aFarbe", "aArt", "aJet"]) this.loch.getAttribute(n).needsUpdate = true;
  }
  /** Bildhöhe in Welteinheiten an dieser Stelle */
  private tiefe(x: number, z: number) { return -this.v.clone().set(x, 0, z).applyMatrix4(this.kamera.matrixWorldInverse).z * 2 * Math.tan(this.kamera.fov * Math.PI / 360); }

  /** 0 für alles neben oder hinter der Kamera: Dort stimmt der Bildort nicht, und die Ablenkung risse das Bild auf. */
  private vorne(x: number, z: number) { const t = this.tiefe(x, z) / (2 * Math.tan(this.kamera.fov * Math.PI / 360)); return Math.min(1, Math.max(0, (t / this.fern - .35) * 5)); }

  private setzeSterne() {
    const F = this.feld, z = this.u.uZeit.value; let i = 0;
    if (F.geaendert) { for (const id of this.geburt.keys()) if (!F.sterne.has(id)) this.geburt.delete(id); for (const id of F.sterne.keys()) if (!this.geburt.has(id)) this.geburt.set(id, this.erst ? z - 9 : z); F.geaendert = false; }
    for (const [id, [x, y, art]] of F.sterne) { if (i >= STERNE - 1) break; this.aStern.set([x, -y, art, (id * .754877) % 1], i * 4); this.aAlter[i++] = z - (this.geburt.get(id) ?? 0); }
    if (F.nova) { this.aStern.set([F.nova[0], -F.nova[1], 5, .5], i * 4); this.aAlter[i++] = 9; }
    this.sterne.instanceCount = i; this.sterne.getAttribute("aStern").needsUpdate = this.sterne.getAttribute("aAlter").needsUpdate = true;
  }
  private setzeFunken(dt: number) {
    const orte = new Map(this.feld.sichtbar.map(q => [q.id, q])), gross = Math.max(1, this.fern / 95) ** .55; let n = 0;
    this.funken = this.funken.filter(f => (f.t += dt) < f.dauer);
    for (const f of this.funken) {
      const k = f.t / f.dauer; let x = f.x, y = f.y, z = f.z, hell = 1 - k;
      if (f.ziel) { const q = orte.get(f.ziel); if (!q) { f.t = f.dauer; continue; } const e = 1 - k * k, a = Math.max(radius(q.m) * .95, f.abstand * e), w = f.w + k * k * 7; x = q.x + Math.cos(w) * a; z = -q.y + Math.sin(w) * a * .9; y = 0; hell = .5 + k * .9; }
      else { const b = Math.exp(-dt * 1.7); f.vx *= b; f.vy *= b; f.vz *= b; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; x = f.x; y = f.y; z = f.z; hell *= hell; }
      this.fOrt.set([x, y, z], n * 3); this.fFarbe.set([f.r * hell, f.g * hell, f.b * hell, f.gr * gross * (1 - k * .5)], n * 4); n++;
    }
    this.fGeo.setDrawRange(0, n); this.fGeo.getAttribute("position").needsUpdate = this.fGeo.getAttribute("aFarbe").needsUpdate = true;
  }
  private setzeWellen(dt: number) {
    const ring = this.linse.uniforms.uRing.value as THREE.Vector4[]; this.wellen = this.wellen.filter(w => { w.r += w.tempo * dt; w.kraft *= Math.exp(-dt * 1.5); return w.kraft > .03; });
    for (let i = 0; i < WELLEN; i++) { const w = this.wellen[i]; if (!w) { this.u.uWelle.value[i].set(0, 0, -99, 0); ring[i].set(0, 0, 0, 0); continue; } this.u.uWelle.value[i].set(w.x, w.y, w.r, w.kraft); const p = this.v.set(w.x, 0, w.y).project(this.kamera); ring[i].set(p.x * .5 + .5, p.y * .5 + .5, w.r / this.tiefe(w.x, w.y), (this.wenig ? .3 : .7) * w.kraft * this.vorne(w.x, w.y)); }
  }
  private setzeSchilder(ich: Sichtbar | undefined) {
    this.schilder = this.feld.sichtbar.map(q => { const p = this.v.set(q.x, 0, -q.y).project(this.kamera), x = (p.x * .5 + .5) * this.b, y = (.5 - p.y * .5) * this.h, r = radius(q.m) / this.tiefe(q.x, -q.y) * this.h; if (q.id === this.feld.ich) this.mitte = [x, y]; return { id: q.id, x, y, r, name: this.feld.namen.get(q.id)?.[0] ?? "", m: q.m, art: this.art(q, ich) }; }).filter(s => s.x > -60 && s.x < this.b + 60 && s.y > -60 && s.y < this.h + 60);
  }
  /** neue Runde: Bild sofort umsetzen statt hinzufahren */
  vonVorn() { this.erst = true; this.je.clear(); this.funken = []; this.wellen = []; this.geburt.clear(); }
  weg() { this.ro.disconnect(); this.onVerloren = null; for (const s of [this.szene, this.vorn, this.dunkel]) s.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); this.kette.dispose(); this.leuchten.dispose(); this.r.dispose(); this.leinwand.remove(); }
}
