/**
 * Bühne der PC-Werkstatt: Beim Bauen liegt der PC offen auf der Werkbank, Teile schweben über ihrem Platz und docken
 * senkrecht an. Eingeschaltet richtet er sich auf, die Glasscheibe schließt, Licht und Lüfter gehen an.
 *
 * Die Szene zeigt nur: Was eingebaut ist, steht im Bau-Stand (lib/pcbau/logik.ts). Gezeichnet wird nur, wenn sich
 * etwas bewegt; Schattenkarte und Kabel entstehen nur neu, wenn sich der Aufbau ändert.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Bild } from "@/lib/blockbild/bild";
import { teilDrin } from "@/lib/pcbau/logik";
import { KASTEN } from "@/lib/pcbau/raum/pc";
import type { GeraetRaum, V3 } from "@/lib/pcbau/raum";
import type { Bau, Geraet } from "@/lib/pcbau/typen";
import { bahn, stecker, strang } from "./kabel";
import { rechteck, Satz, Stoffe, type Guete } from "./kit";
import { pcModell, type Modell } from "./pcModell";

export type Stand = { bau: Bau; an: boolean; steht: boolean; schwebt: string | null; kabel: string | null; markiert: string | null };
export type SzeneOpt = { guete: Guete; vonHand?: boolean; onTeil: (id: string) => void; onZiel: (id: string) => void; onLangsam: () => void; onVerloren: () => void };

type Fahrt = { art: "schweben" | "rein" | "raus"; t: number; von: number };
type Blick = { ziel: THREE.Vector3; theta: number; phi: number; weit: number };

const GELB = new THREE.Color(1, .62, .06), CYAN = new THREE.Color(.1, .75, 1);
const glatt = (t: number) => t * t * (3 - 2 * t), klemm = THREE.MathUtils.clamp;
/** Rest des Weges beim Andocken: zügig heran, kurz verharren, dann zieht der Magnet */
export const andockWeg = (t: number) => t < .7 ? 1 - .86 * glatt(t / .7) : t < .84 ? .14 : t < 1 ? .14 * (1 - ((t - .84) / .16) ** 2) : 0;

export class PcSzene {
  readonly renderer: THREE.WebGLRenderer; readonly leinwand: HTMLCanvasElement;
  /** Knöpfe über dem Bild, gesetzt von Ansicht3D: Ziel (»ziel«) und Anschlüsse (Port-ID) */
  readonly marken = new Map<string, HTMLElement>();
  private szene = new THREE.Scene(); private kamera = new THREE.PerspectiveCamera(30, 1.5, 4, 600); private bild: Bild; private st: Stoffe; private modell: Modell; private steuer: OrbitControls;
  private wurzel = new THREE.Group(); private innen = new THREE.Group(); private kabel = new THREE.Group(); private kabelTeile = new Map<string, { g: THREE.Group; schluessel: string; wuchs: number }>(); private kabelStoffe = new Map<string, THREE.MeshStandardMaterial>();
  private stand: Stand | null = null; private fahrten = new Map<string, Fahrt>(); private aufrecht = 0; private strom = 0; private tempo = 0; private scheibe = 0; private zeit = 0;
  private sitz = new THREE.Group(); private sitzStoff: THREE.MeshBasicMaterial; private flaeche: THREE.MeshBasicMaterial; private durch: THREE.MeshBasicMaterial; private rahmen = new THREE.Group(); private rahmenStoff: THREE.MeshBasicMaterial; private welle: { o: THREE.Mesh; t: number } | null = null; private wellenStoff: THREE.MeshBasicMaterial;
  private lichter: { l: THREE.PointLight; voll: number }[] = []; private haupt: THREE.DirectionalLight; private himmel: THREE.HemisphereLight; private schein: THREE.MeshBasicMaterial;
  private gleiten: { von: Blick; nach: Blick; t: number; dauer: number } | null = null; private selbst = false; private weg: (() => void)[] = []; private beendet = false;
  private bildId = 0; private letzte = 0; private noetig = true; private schatten = true; private px = 1; private zeiten: number[] = []; private umgebung: THREE.WebGLRenderTarget;
  private readonly ruhig = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private box: HTMLElement, private g: Geraet, private raum: GeraetRaum, private opt: SzeneOpt) {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opt.vonHand });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    const c = this.leinwand = r.domElement; c.className = "pcb-leinwand"; c.tabIndex = 0; c.setAttribute("role", "img"); c.setAttribute("aria-label", `${g.name}, Realansicht in 3D: ziehen oder Pfeiltasten drehen, Plus und Minus vergrößern`); box.appendChild(c);
    this.bild = new Bild(r, opt.guete); this.bild.film.uKorn.value = .01; this.bild.film.uVignette.value = .34; this.bild.film.uSatt.value = 1.28; this.bild.film.uGlanzM.value = .11;
    this.st = new Stoffe(opt.guete); this.modell = pcModell(this.st); this.umgebung = this.studio(); this.szene.environment = this.umgebung.texture;

    // Aufbau: Drehpunkt in der Mitte des Gehäuses
    this.innen.position.set(-.7, -(KASTEN.oben + KASTEN.unten) / 2, -(KASTEN.tief + KASTEN.hinten) / 2); this.wurzel.add(this.innen); this.szene.add(this.wurzel);
    for (const [id, o] of Object.entries(this.modell.teile)) if (!o.parent) { this.innen.add(o); o.visible = !!raum.teile[id]?.fest; }
    this.innen.add(this.modell.glas, this.kabel, this.sitz, this.rahmen);
    const basis = (f: THREE.Color, o: number, tief = false) => this.st.fremd(new THREE.MeshBasicMaterial({ color: f, transparent: true, opacity: o, depthTest: tief, depthWrite: false, side: THREE.DoubleSide }));
    this.sitzStoff = basis(GELB.clone().multiplyScalar(1.7), .9, true); this.flaeche = basis(GELB, .1, true); this.durch = basis(GELB, .22); this.rahmenStoff = basis(GELB.clone().multiplyScalar(1.5), .85); this.wellenStoff = basis(CYAN.clone().multiplyScalar(2.6), 0);

    // Licht
    this.himmel = new THREE.HemisphereLight(0xb8cdf5, 0x3a2c20, .55); this.szene.add(this.himmel);
    const h = this.haupt = new THREE.DirectionalLight(0xfff1e0, 2.6); h.position.set(-46, 88, 34); h.castShadow = true; const q = [1024, 2048, 3072][opt.guete]; h.shadow.mapSize.set(q, q); const sc = h.shadow.camera; sc.left = -58; sc.right = 58; sc.top = 58; sc.bottom = -58; sc.near = 20; sc.far = 190; h.shadow.bias = -.0004; h.shadow.normalBias = .05; h.shadow.radius = 5; this.szene.add(h, h.target); h.target.position.set(0, 14, 0);
    const kante = new THREE.DirectionalLight(0x86b6ff, .8); kante.position.set(60, 40, -50); this.szene.add(kante);
    const lampe = (f: number, p: V3, voll: number) => { const l = new THREE.PointLight(f, 0, 90, 2); l.position.set(...p); this.innen.add(l); this.lichter.push({ l, voll }); };
    lampe(0x35c8ff, [13, 32, 12], 1500); lampe(0x9a4dff, [-14, 40, 16], 1100); if (opt.guete) { lampe(0x5a78ff, [-4, 17.5, 9], 420); lampe(0xbfd4ff, [-6, 30, 42], 3000); }
    this.schein = this.werkbank();
    this.bedienung(); this.steuer = new OrbitControls(this.kamera, c); Object.assign(this.steuer, { enableDamping: true, dampingFactor: .09, enablePan: false, minDistance: 22, maxDistance: 190, minPolarAngle: .02, maxPolarAngle: 1.53, rotateSpeed: .8 });
    this.steuer.addEventListener("change", () => this.wecke()); this.steuer.addEventListener("start", () => { this.gleiten = null; this.selbst = true; });
    this.groesse(); this.setzeBlick(this.blickAuf(false)); const ro = new ResizeObserver(() => { this.groesse(); this.wecke(); }); ro.observe(box); this.weg.push(() => ro.disconnect());
  }

  // ── Umgebung ───────────────────────────────────────────────────────────────
  /** Fotostudio aus Leuchtflächen: Nur daraus entstehen die Spiegelungen auf Metall und Glas */
  private studio(): THREE.WebGLRenderTarget {
    const s = new THREE.Scene(), geo = new THREE.PlaneGeometry(1, 1), l: THREE.MeshBasicMaterial[] = [], f = (farbe: number, k: number, b: number, h: number, p: V3) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(farbe).multiplyScalar(k), side: THREE.DoubleSide }), n = new THREE.Mesh(geo, m); n.scale.set(b, h, 1); n.position.set(...p); n.lookAt(0, 0, 0); s.add(n); l.push(m); };
    s.background = new THREE.Color(.05, .058, .075); f(0xfff4e6, 11, 7, 4, [-3, 9, 2]); f(0xdcebff, 7, 2, 9, [-10, 2, 1]); f(0x9ec4ff, 5, 1.6, 8, [9, 3, -5]); f(0xffffff, 3.4, 9, .7, [2, 4, 9]); f(0xb48cff, 2.4, 1.4, 6, [6, 1, 8]); f(0x3a332c, 1, 30, 30, [0, -8, 0]);
    const p = new THREE.PMREMGenerator(this.renderer), t = p.fromScene(s, .02, .1, 100); p.dispose(); geo.dispose(); for (const m of l) m.dispose(); return t;
  }
  /** Werkbank mit Schneidematte, Schraubendreher und Schraubenschale */
  private werkbank(): THREE.MeshBasicMaterial {
    const st = this.st, tisch = new THREE.Mesh(new THREE.CircleGeometry(230, 64).rotateX(-Math.PI / 2), st.gemalt(1024, 1024, x => { const v = x.createRadialGradient(512, 512, 40, 512, 512, 512); v.addColorStop(0, "#39404c"); v.addColorStop(.35, "#232833"); v.addColorStop(1, "#1a1f2a"); x.fillStyle = v; x.fillRect(0, 0, 1024, 1024); }, .55, .1)); tisch.receiveShadow = true; this.szene.add(tisch); this.szene.fog = new THREE.Fog("#1a2130", 130, 250);
    const wand = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), st.fremd(new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, map: st.textur(16, 512, x => { const v = x.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, "#0e1219"); v.addColorStop(.36, "#2a3447"); v.addColorStop(.5, "#1a2130"); v.addColorStop(1, "#1a2130"); x.fillStyle = v; x.fillRect(0, 0, 16, 512); }) }))); this.szene.add(wand);
    const s = new Satz(st.guete); s.platte(st.kunstGrau, rechteck(92, 66, 3), .3, 0, 0, 0, [-Math.PI / 2, 0, 0], .1);
    s.tafel(st.gemalt(1536, 1104, x => { x.fillStyle = "#1d3a45"; x.fillRect(0, 0, 1536, 1104); const v = x.createRadialGradient(768, 552, 100, 768, 552, 900); v.addColorStop(0, "rgba(120,190,205,.16)"); v.addColorStop(1, "rgba(0,0,0,.3)"); x.fillStyle = v; x.fillRect(0, 0, 1536, 1104); for (let i = 0; i <= 91; i++) { x.strokeStyle = `rgba(170,215,225,${i % 5 ? .07 : .2})`; x.lineWidth = i % 5 ? 1 : 1.6; const a = 8 + i * 16.7; x.beginPath(); x.moveTo(a, 20); x.lineTo(a, 1084); x.stroke(); if (i < 65) { x.beginPath(); x.moveTo(20, 8 + i * 16.7); x.lineTo(1516, 8 + i * 16.7); x.stroke(); } } x.strokeStyle = "rgba(190,230,238,.4)"; x.lineWidth = 3; x.strokeRect(24, 24, 1488, 1056); }, .82, 0), 91, 65, 0, .31, 0, [-Math.PI / 2, 0, 0]);
    // Schraubendreher
    const d: [number, number, number] = [0, .32, 0]; const w = new THREE.Group(), sd = new Satz(st.guete); sd.form(st.kunst, new THREE.LatheGeometry([[0, 0], [1, .1], [1.35, .8], [1.3, 5.5], [1, 6.6], [1.15, 8.6], [.8, 9.8], [0, 9.9]].map(p => new THREE.Vector2(p[0], p[1])), 24)).walze(st.led, 1.18, .5, 0, 8.4, 0, "y", 24).walze(st.chrom, .34, 12, 0, 15.6, 0, "y", 14).walze(st.aluDunkel, .3, 1.2, 0, 22, 0, "y", 6, .1); w.add(sd.bau()); w.rotation.set(Math.PI / 2, 0, .3); w.position.set(-36, 1.65, 8); this.szene.add(w);
    // Schale mit Schrauben
    s.form(st.aluMatt, new THREE.LatheGeometry([[0, .3], [4.4, .3], [5, .9], [5.2, 2], [4.9, 2], [4.6, 1], [0, .7]].map(p => new THREE.Vector2(p[0], p[1])), 40), 38, .3, 20); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .8 + (i * 7 % 10) * .28; s.walze(st.nickel, .36, .24, 38 + Math.cos(a) * r, 1.2, 20 + Math.sin(a) * r, "y", 14).walze(st.nickel, .15, .9, 38 + Math.cos(a) * r + .4, 1.15, 20 + Math.sin(a) * r, "x", 8); }
    const bank = s.bau(); bank.rotation.set(...d); bank.rotation.y = 0; this.szene.add(bank);
    // Lichtschein des laufenden PCs auf der Matte
    const m = st.fremd(new THREE.MeshBasicMaterial({ map: st.textur(256, 256, x => { const v = x.createRadialGradient(128, 128, 8, 128, 128, 128); v.addColorStop(0, "#5a8cff"); v.addColorStop(.35, "#24377a"); v.addColorStop(1, "#000"); x.fillStyle = v; x.fillRect(0, 0, 256, 256); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })), n = new THREE.Mesh(new THREE.PlaneGeometry(104, 74).rotateX(-Math.PI / 2), m); n.position.set(4, .36, 14); this.szene.add(n);
    return m;
  }

  // ── Bedienung ──────────────────────────────────────────────────────────────
  private bedienung() {
    const c = this.leinwand, hoere = (z: HTMLElement, n: string, f: (e: never) => void, o?: AddEventListenerOptions) => { z.addEventListener(n, f as EventListener, o); this.weg.push(() => z.removeEventListener(n, f as EventListener, o)); };
    let druck: [number, number] | null = null;
    hoere(c, "pointerdown", (e: PointerEvent) => { druck = e.isPrimary ? [e.clientX, e.clientY] : null; c.focus({ preventScroll: true }); });
    hoere(c, "pointerup", (e: PointerEvent) => { if (druck && Math.hypot(e.clientX - druck[0], e.clientY - druck[1]) < 6) this.tippe(e.clientX, e.clientY); druck = null; });
    // Das Mausrad gehört der Seite, bis jemand ins Bild geklickt hat
    hoere(this.box, "wheel", (e: WheelEvent) => { if (document.activeElement !== c && !e.ctrlKey && !document.fullscreenElement) e.stopPropagation(); }, { capture: true });
    hoere(c, "dblclick", () => this.zurueck());
    hoere(c, "keydown", (e: KeyboardEvent) => { const f: Record<string, () => void> = { ArrowLeft: () => this.drehe(-.16, 0), ArrowRight: () => this.drehe(.16, 0), ArrowUp: () => this.drehe(0, -.12), ArrowDown: () => this.drehe(0, .12), "+": () => this.naeher(.84), "-": () => this.naeher(1.19), "0": () => this.zurueck() }; if (f[e.key]) { e.preventDefault(); f[e.key](); } });
    hoere(c, "webglcontextlost", (e: Event) => { e.preventDefault(); if (!this.beendet) this.opt.onVerloren(); });
  }
  private tippe(px: number, py: number) {
    const s = this.stand; if (!s || s.kabel) return;
    const r = this.leinwand.getBoundingClientRect(), strahl = new THREE.Raycaster(); strahl.setFromCamera(new THREE.Vector2((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2), this.kamera);
    for (const t of strahl.intersectObjects(Object.values(this.modell.teile).filter(o => o.parent === this.innen && o.visible), true)) {
      let o: THREE.Object3D | null = t.object; while (o && !o.userData.teil) o = o.parent; const id = o?.userData.teil as string | undefined; if (!id) continue;
      if (s.schwebt) { if (id === s.schwebt) this.opt.onZiel(id); return; }
      this.opt.onTeil(id); return;
    }
  }
  private blick(): Blick { const o = this.kamera.position.clone().sub(this.steuer.target), s = new THREE.Spherical().setFromVector3(o); return { ziel: this.steuer.target.clone(), theta: s.theta, phi: s.phi, weit: s.radius }; }
  private setzeBlick(b: Blick) { this.steuer.target.copy(b.ziel); this.kamera.position.setFromSphericalCoords(b.weit, klemm(b.phi, .02, 1.53), b.theta).add(b.ziel); this.kamera.lookAt(b.ziel); this.noetig = true; }
  private weite(b: number, h: number) { const t = Math.tan(this.kamera.fov * Math.PI / 360); return Math.max(h / 2 / t, b / 2 / t / this.kamera.aspect); }
  /** Grundblick: liegend fast von oben, stehend schräg von vorn */
  private blickAuf(steht: boolean): Blick { return steht ? { ziel: new THREE.Vector3(0, 25, 0), theta: .4, phi: 1.33, weit: this.weite(56, 62) } : { ziel: new THREE.Vector3(0, 9, 1.5), theta: -.1, phi: .42, weit: this.weite(57, 59) }; }
  private fahre(nach: Blick, dauer = .9) { if (this.ruhig) { this.setzeBlick(nach); this.wecke(); return; } const von = this.blick(); nach.theta = von.theta + Math.atan2(Math.sin(nach.theta - von.theta), Math.cos(nach.theta - von.theta)); this.gleiten = { von, nach, t: 0, dauer }; this.wecke(); }
  private drehe(w: number, n: number) { const b = this.gleiten?.nach ?? this.blick(); this.selbst = true; this.fahre({ ...b, ziel: b.ziel.clone(), theta: b.theta + w, phi: klemm(b.phi + n, .05, 1.52) }, .25); }
  naeher(f: number) { const b = this.gleiten?.nach ?? this.blick(); this.selbst = true; this.fahre({ ...b, ziel: b.ziel.clone(), weit: klemm(b.weit * f, 22, 190) }, .25); }
  zurueck() { this.selbst = false; this.fahre(this.passend()); }
  /** Beim Einsetzen kleiner Teile etwas heran, sonst das ganze Gerät */
  private passend(): Blick {
    const s = this.stand, b = this.blickAuf(!!s?.steht), t = s?.schwebt ? this.raum.teile[s.schwebt] : null; if (!t?.sitz || s!.steht) return b;
    const n = t.naehe ?? 1, ort = this.welt(t.sitz.ort, 0); return { ...b, ziel: b.ziel.clone().lerp(ort.setY(9 + (1 - n) * 8), Math.min(1, (1 - n) * 1.9)), weit: b.weit * n };
  }
  /** Punkt im Gehäuse → Welt, für die Lage liegend (0) oder stehend (1) */
  private welt(p: V3, steht: number) { const v = new THREE.Vector3(...p).add(this.innen.position), w = -Math.PI / 2 * (1 - steht); return v.applyAxisAngle(new THREE.Vector3(1, 0, 0), w).setY(v.y + this.hoehe(w)); }
  private hoehe(w: number) { return 11.9 * Math.abs(Math.sin(w)) + 26.1 * Math.abs(Math.cos(w)) + .3; }

  // ── Stand übernehmen ───────────────────────────────────────────────────────
  stelle(neu: Stand) {
    const alt = this.stand, erst = !alt; this.stand = neu; const ruhig = erst || this.ruhig;
    for (const t of this.g.teile) {
      const R = this.raum.teile[t.id]; if (!R || R.fest) continue;
      const drin = teilDrin(this.g, neu.bau, t.id), war = !!alt && teilDrin(this.g, alt.bau, t.id), schwebt = neu.schwebt === t.id && !drin, f = this.fahrten.get(t.id), o = this.modell.teile[t.id];
      if (drin && !war) { if (ruhig) { this.fahrten.delete(t.id); if (!erst) this.ring(t.id); } else this.fahrten.set(t.id, { art: "rein", t: 0, von: 1 }); }
      else if (drin && war && R.stuecke && alt!.bau.antworten[t.id] !== neu.bau.antworten[t.id] && !ruhig) this.fahrten.set(t.id, { art: "rein", t: .25, von: 1 });
      else if (!drin && war && !schwebt && !ruhig) this.fahrten.set(t.id, { art: "raus", t: 0, von: 0 });
      else if (schwebt && f?.art !== "schweben") this.fahrten.set(t.id, { art: "schweben", t: ruhig ? 1 : 0, von: 1 });
      else if (!schwebt && !drin && f?.art === "schweben") this.fahrten.delete(t.id);
      o.visible = drin || schwebt || this.fahrten.get(t.id)?.art === "raus";
    }
    this.kabelStand(!ruhig);
    if (alt?.schwebt !== neu.schwebt) this.sitzMarke(neu.schwebt);
    if (alt?.markiert !== neu.markiert || alt?.bau !== neu.bau || alt?.schwebt !== neu.schwebt || alt?.kabel !== neu.kabel) this.hervorheben();
    if (erst) { this.aufrecht = neu.steht ? 1 : 0; this.strom = neu.an ? 1 : 0; this.scheibe = neu.an ? 1 : 0; this.tempo = this.strom; this.setzeBlick(this.passend()); }
    else if (alt!.steht !== neu.steht) { this.selbst = false; this.fahre(this.passend(), 1.7); }
    else if (alt!.schwebt !== neu.schwebt && !this.selbst) this.fahre(this.passend());
    if (this.ruhig) { this.aufrecht = neu.steht ? 1 : 0; this.strom = this.scheibe = neu.an ? 1 : 0; }
    this.schatten = true; this.wecke();
  }
  private kabelStand(wachsen: boolean) {
    const b = this.stand!.bau;
    for (const k of this.g.kabel) {
      const ps = b.stecker[k.id] ?? [], R = this.raum.kabel[k.id], schluessel = [...ps].sort().join(), da = this.kabelTeile.get(k.id); if (!R || da?.schluessel === schluessel) continue;
      if (da) { this.kabel.remove(da.g); da.g.traverse(o => (o as THREE.Mesh).geometry?.dispose()); this.kabelTeile.delete(k.id); } if (!ps.length) continue;
      const gr = new THREE.Group(), P = this.raum.ports; for (const p of ps) gr.add(stecker(this.st, R, P[p]));
      const a = ps.find(p => k.enden[0].includes(p)), e = ps.find(p => p !== a && k.enden[1].includes(p)); gr.add(strang(this.st, R, a ? bahn(P[a], R, e ? P[e] : null, false) : bahn(P[ps[0]], R, null, true), this.kabelStoffe, this.opt.guete));
      this.kabel.add(gr); this.kabelTeile.set(k.id, { g: gr, schluessel, wuchs: wachsen ? 0 : 1 });
    }
  }
  /** Eckwinkel um ein Rechteck, Mitte im Ursprung */
  private winkel(b: number, h: number, d: number, s = new Satz(0), m = this.sitzStoff, z = 0) { const l = Math.min(b, h) * .24; for (const x of [-1, 1]) for (const y of [-1, 1]) s.quader(m, l, d, d, x * (b / 2 - l / 2), y * h / 2, z).quader(m, d, l, d, x * b / 2, y * (h / 2 - l / 2), z); return s; }
  private leere(g: THREE.Group) { for (const o of [...g.children]) { g.remove(o); o.traverse(q => (q as THREE.Mesh).geometry?.dispose()); } }
  /** Leuchtender Platz mit Führungsstrahlen hinauf zum schwebenden Teil */
  private sitzMarke(id: string | null) {
    this.leere(this.sitz); const R = id ? this.raum.teile[id] : null; if (!R?.sitz) return; const { b, h } = R.sitz, hoch = (R.schwebt?.[2] ?? 10) - .5, d = .12 + Math.min(b, h) * .014, s = this.winkel(b + .5, h + .5, d); s.tafel(this.flaeche, b + .3, h + .3, 0, 0, 0);
    // Verdeckt etwas den Platz, scheint sein Umriss schwach hindurch
    this.winkel(b + .5, h + .5, d, s, this.durch);
    if (!R.kipp) for (const x of [-1, 1]) for (const y of [-1, 1]) for (let i = 0; i < 9; i++) s.quader(this.flaeche, d * .55, d * .55, hoch / 15, x * b / 2, y * h / 2, .6 + (i + .5) * hoch / 9);
    this.sitz.position.set(...R.sitz.ort); const g = s.bau(false); g.traverse(o => { o.renderOrder = 8; o.receiveShadow = false; }); this.sitz.add(g);
  }
  private hervorheben() {
    this.leere(this.rahmen); const s = this.stand!, id = s.markiert, k = id ? this.kabelTeile.get(id) : undefined, kabelFarbe = s.markiert && k ? k : null;
    for (const [i, t] of this.kabelTeile) t.g.traverse(o => { const n = o as THREE.Mesh; if (!n.userData.adern) return; const m = n.material as THREE.MeshStandardMaterial; if (t === kabelFarbe) { if (!n.userData.eigen) { n.userData.eigen = m; const c = m.clone(); c.emissive.set("#facc15"); c.emissiveIntensity = .35; n.material = c; } } else if (n.userData.eigen) { m.dispose(); n.material = n.userData.eigen; delete n.userData.eigen; } void i; });
    if (!id || id === "gehaeuse" || s.schwebt || s.kabel || !this.modell.teile[id]?.visible || !teilDrin(this.g, s.bau, id) || this.fahrten.has(id)) return;
    const o = this.modell.teile[id], inv = new THREE.Matrix4(), box = new THREE.Box3(), e = new THREE.Box3(); this.innen.updateWorldMatrix(true, true); inv.copy(this.innen.matrixWorld).invert();
    const lauf = (n: THREE.Object3D) => { if (n !== o && n.userData.teil) return; const m = n as THREE.Mesh; if (m.isMesh && m.visible) { m.geometry.computeBoundingBox(); box.union(e.copy(m.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))); } n.children.forEach(lauf); }; lauf(o);
    const g = new THREE.Vector3(), m = new THREE.Vector3(); box.getSize(g); box.getCenter(m); const d = .1 + Math.min(g.x, g.y, 12) * .012, sa = new Satz(0); this.winkel(g.x + .4, g.y + .4, d, sa, this.rahmenStoff, g.z / 2);
    const gr = sa.bau(false); gr.position.copy(m); gr.traverse(q => { q.renderOrder = 7; q.receiveShadow = false; }); this.rahmen.add(gr);
  }
  /** Lichtring beim Einrasten */
  private ring(id: string) {
    const s = this.raum.teile[id]?.sitz; if (!s) return; if (this.welle) { this.innen.remove(this.welle.o); this.welle.o.geometry.dispose(); }
    const f = rechteck(s.b + .6, s.h + .6, .5); f.holes.push(new THREE.Path(rechteck(s.b + .1, s.h + .1, .4).getPoints(6).reverse())); const o = new THREE.Mesh(new THREE.ShapeGeometry(f), this.wellenStoff); o.position.set(...s.ort); o.position.z += .3; o.renderOrder = 9; this.innen.add(o); this.welle = { o, t: 0 };
  }

  // ── Bewegen und zeichnen ───────────────────────────────────────────────────
  private teileBewegen(dt: number): boolean {
    let los = false, fertig: string | null = null; const s = this.stand!;
    for (const [id, R] of Object.entries(this.raum.teile)) {
      if (R.fest || !R.schwebt) continue; const f = this.fahrten.get(id), o = this.modell.teile[id]; let rest = 0, kipp = 0, fern = 0, schweb = 0;
      if (f) {
        los = true; if (f.art === "schweben") { f.t = Math.min(1, f.t + dt / .45); rest = 1 + (1 - glatt(f.t)) * .55; kipp = 1; schweb = this.ruhig ? 0 : Math.sin(this.zeit * 2.1) * .28; fern = 1; if (this.ruhig) los = false; }
        else if (f.art === "rein") { const vor = f.t; f.t += dt / (R.dauer ?? .8); rest = R.kipp ? andockWeg(Math.min(1, f.t / .82)) : andockWeg(f.t); kipp = R.kipp ? 1 - glatt(klemm((f.t - .8) / .2, 0, 1)) : 0; fern = 1 - glatt(klemm(f.t / .45, 0, 1)); if (vor < 1 && f.t >= 1) { this.fahrten.delete(id); this.ring(id); rest = kipp = fern = 0; fertig = id; } }
        else { f.t += dt / .42; rest = glatt(Math.min(1, f.t)) * 1.1; kipp = Math.min(1, f.t * 3); if (f.t >= 1) { this.fahrten.delete(id); o.visible = false; } }
        this.schatten = true;
      }
      o.position.set(R.ort[0] + R.schwebt[0] * rest, R.ort[1] + R.schwebt[1] * rest, R.ort[2] + R.schwebt[2] * rest + schweb); o.rotation.y = (R.kipp ?? 0) * kipp;
      if (R.stuecke) { const wahl = R.stuecke.antworten[s.bau.antworten[id]] ?? (f?.art === "schweben" ? R.stuecke.schwebend : R.stuecke.antworten[0]); wahl.forEach((x, i) => { const st = o.getObjectByName(`stueck-${i}`); if (st) st.position.x = x + (R.stuecke!.schwebend[i] - x) * fern; }); }
    }
    if (fertig && s.markiert) this.hervorheben();
    // Mechanik am Board: Hebel, Klammern, Paste
    const cpu = this.fahrten.get("cpu"), M = this.modell; M.hebel(cpu ? cpu.art === "rein" ? 1 - glatt(klemm((cpu.t - .8) / .2, 0, 1)) : 1 : teilDrin(this.g, s.bau, "cpu") ? 0 : .12);
    const ram = this.fahrten.get("ram"), plaetze = this.raum.teile.ram?.stuecke?.antworten[s.bau.antworten.ram] ?? []; M.klammern.forEach((k, i) => { const belegt = teilDrin(this.g, s.bau, "ram") && plaetze.some(x => Math.abs(x - (i - 1.5)) < .1); k(belegt ? ram?.art === "rein" ? 1 - glatt(klemm((ram.t - .84) / .16, 0, 1)) : 0 : ram ? 1 : .25); });
    const kue = this.fahrten.get("kuehler"); if (kue?.art === "rein") { const [r, h] = [[0, 0], [.42, .3], [1.45, .34]][s.bau.antworten.kuehler] ?? [0, 0]; const platt = klemm((kue.t - .84) / .16, 0, 1); M.paste(r * (1 + platt * .5), h * (1 - platt * .85)); } else M.paste(0, 0);
    return los;
  }
  /** Ein Bild weiter; true, solange sich noch etwas bewegt */
  schritt(dtRoh: number): boolean {
    if (this.beendet || !this.stand) return false; const dt = Math.min(dtRoh, .1), s = this.stand; this.zeit += dt; let los = this.teileBewegen(dt);
    const zu = (ist: number, soll: number, dauer: number) => { if (ist === soll) return ist; los = true; const d = dt / dauer; return Math.abs(soll - ist) <= d ? soll : ist + Math.sign(soll - ist) * d; };
    const auf = this.aufrecht; this.aufrecht = zu(this.aufrecht, s.steht ? 1 : 0, 1.5); if (auf !== this.aufrecht) this.schatten = true;
    const w = -Math.PI / 2 * (1 - glatt(this.aufrecht)); this.wurzel.rotation.x = w; this.wurzel.position.y = this.hoehe(w);
    const sch = this.scheibe; if (!s.an || this.aufrecht > .7) this.scheibe = zu(this.scheibe, s.an ? 1 : 0, .8); if (sch !== this.scheibe) this.schatten = true; const gl = this.modell.glas, e = glatt(this.scheibe); gl.visible = this.scheibe > 0; gl.position.z = KASTEN.tief + .3 + (1 - e) * 16; gl.position.y = 24 + (1 - e) * 7;
    this.strom = zu(this.strom, s.an ? 1 : 0, s.an ? 1.6 : .5); this.tempo = zu(this.tempo, s.an && !this.ruhig ? 1 : 0, s.an ? 2.2 : 1.4);
    if (this.tempo > 0) { los = true; for (const l of this.modell.laeufer) l.o.rotation.z += l.tempo * this.tempo * this.tempo * dt; this.st.led.uniforms.uZeit.value += dt * this.tempo; }
    // Licht: Beim Einschalten zündet es kurz an und die Werkstatt wird dunkler
    const p = this.strom, an = p <= 0 ? 0 : p >= 1 ? 1 : glatt(p) * (p < .35 && !this.ruhig ? .55 + .45 * Math.sign(Math.sin(p * 90)) : 1); this.st.led.uniforms.uAn.value = an; for (const [m, k] of this.st.gluehend) m.emissiveIntensity = k * an; for (const l of this.lichter) l.l.intensity = l.voll * an;
    this.haupt.intensity = 5.4 - 4.4 * p; this.himmel.intensity = 1 - .66 * p; this.szene.environmentIntensity = 1.05 - .4 * p; this.schein.opacity = .5 * an * this.aufrecht; this.bild.film.uBelichtung.value = 1.75;
    for (const k of this.kabelTeile.values()) if (k.wuchs < 1 || k.wuchs === 1) { if (k.wuchs < 1) { k.wuchs = Math.min(1, k.wuchs + dt / .7); los = true; this.schatten = true; } const u = glatt(k.wuchs); k.g.traverse(o => { const n = o as THREE.Mesh; if (n.userData.adern) n.geometry.setDrawRange(0, u >= 1 ? Infinity : Math.floor(n.geometry.index!.count * u / 3) * 3); if (o.userData.kamm) o.visible = u >= 1; }); if (k.wuchs === 1) k.wuchs = 2; }
    if (this.sitz.children.length) { const q = this.ruhig ? .8 : .5 + .5 * Math.sin(this.zeit * 4.2); this.sitzStoff.opacity = .55 + .45 * q; this.flaeche.opacity = .1 + .14 * q; }
    if (this.welle) { const W = this.welle; W.t += dt / .55; los = true; W.o.scale.setScalar(1 + W.t * .28); this.wellenStoff.opacity = Math.max(0, 1 - W.t) ** 2; if (W.t >= 1) { this.innen.remove(W.o); W.o.geometry.dispose(); this.welle = null; } }
    const G = this.gleiten; if (G) { los = true; G.t = Math.min(1, G.t + dt / G.dauer); const u = glatt(G.t); this.setzeBlick({ ziel: G.von.ziel.clone().lerp(G.nach.ziel, u), theta: G.von.theta + (G.nach.theta - G.von.theta) * u, phi: G.von.phi + (G.nach.phi - G.von.phi) * u, weit: G.von.weit + (G.nach.weit - G.von.weit) * u }); if (G.t >= 1) this.gleiten = null; }
    this.noetig = false; const dreht = this.steuer.update(dt); this.zeichne(); return los || dreht || this.noetig;
  }
  private zeichne() {
    const r = this.renderer, B = this.bild; if (this.schatten) { r.shadowMap.needsUpdate = true; this.schatten = false; }
    B.film.uZeit.value = 0; r.setRenderTarget(B.roh); r.render(this.szene, this.kamera); B.zeige(false); this.markenSetzen();
  }
  /** HTML-Knöpfe an ihre Stelle im Bild rücken; Anschlüsse, die sich verdecken würden, weichen einander aus */
  private markenSetzen() {
    if (!this.marken.size || !this.stand) return; const W = this.box.clientWidth, H = this.box.clientHeight, v = new THREE.Vector3(), liste: { el: HTMLElement; x: number; y: number; ox: number; oy: number; frei: boolean }[] = [];
    this.innen.updateWorldMatrix(true, false);
    for (const [id, el] of this.marken) { const p = id === "ziel" ? this.raum.teile[this.stand.schwebt ?? ""]?.sitz?.ort : this.raum.ports[id]?.ort; if (!p) { el.style.visibility = "hidden"; continue; } v.set(...p).applyMatrix4(this.innen.matrixWorld).project(this.kamera); const x = (v.x * .5 + .5) * W, y = (.5 - v.y * .5) * H; liste.push({ el, x: klemm(x, 18, W - 18), y: klemm(y, 18, H - 18), ox: x, oy: y, frei: el.dataset.frei === "1" }); }
    const ab = 29; for (let n = 0; n < 14; n++) for (let i = 0; i < liste.length; i++) for (let j = i + 1; j < liste.length; j++) { const a = liste[i], b = liste[j]; if (!a.frei || !b.frei) continue; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy); if (d >= ab) continue; if (d < .5) { dx = 0; dy = 1; } else { dx /= d; dy /= d; } const s = (ab - d) / 2; a.x = klemm(a.x - dx * s, 16, W - 16); a.y = klemm(a.y - dy * s, 16, H - 16); b.x = klemm(b.x + dx * s, 16, W - 16); b.y = klemm(b.y + dy * s, 16, H - 16); }
    for (const m of liste) { m.el.style.visibility = ""; m.el.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`; const dx = m.ox - m.x, dy = m.oy - m.y, l = Math.hypot(dx, dy); m.el.style.setProperty("--faden", `${l > 6 ? l.toFixed(0) : 0}px`); m.el.style.setProperty("--fadenwinkel", `${Math.atan2(dy, dx).toFixed(2)}rad`); }
  }
  wecke() { this.noetig = true; if (this.opt.vonHand || this.beendet || this.bildId) return; this.letzte = 0; this.bildId = requestAnimationFrame(this.lauf); }
  private lauf = (jetzt: number) => {
    this.bildId = 0; const dt = this.letzte ? (jetzt - this.letzte) / 1000 : .016;
    // Drehen sich nur noch die Lüfter, reichen 30 Bilder je Sekunde
    const nurLuefter = this.tempo === 1 && !this.gleiten && !this.fahrten.size && this.strom === 1 && this.aufrecht === 1; if (nurLuefter && this.letzte && dt < .03) { this.bildId = requestAnimationFrame(this.lauf); return; }
    if (this.letzte) this.miss(dt, nurLuefter); const weiter = this.schritt(dt); this.letzte = jetzt;
    if (weiter && !this.beendet) this.bildId = requestAnimationFrame(this.lauf); else this.letzte = 0;
  };
  /** Zu langsam? Erst weniger Bildpunkte, dann die nächstkleinere Güte */
  private miss(dt: number, gedrosselt: boolean) {
    if (document.hidden || (dt > .4 && !document.hasFocus())) return; const z = this.zeiten; z.push(dt); if (z.length < 45 && !(z.length > 9 && dt > .13)) return; const mitte = z.sort((a, b) => a - b)[z.length >> 1]; this.zeiten = [];
    if (mitte > (gedrosselt ? .045 : .028) && this.px > .62) { this.px *= .82; this.groesse(); } else if (mitte > .042 && !gedrosselt && this.opt.guete > 0) this.opt.onLangsam();
  }
  private groesse() {
    const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return; const px = Math.min(window.devicePixelRatio || 1, [1, 1.5, 2][this.opt.guete]) * this.px, b = Math.round(w * px), hh = Math.round(h * px);
    if (this.leinwand.width !== b || this.leinwand.height !== hh) { this.renderer.setSize(b, hh, false); this.bild.groesse(b, hh); } const alt = this.kamera.aspect; this.kamera.aspect = w / h; this.kamera.updateProjectionMatrix();
    if (this.stand && !this.selbst && !this.gleiten && Math.abs(alt - w / h) > .01) this.setzeBlick(this.passend()); this.noetig = true;
  }
  /** Shader übersetzen, bevor das erste Bild erscheint */
  async vorbereiten() { const r = this.renderer; r.setRenderTarget(this.bild.roh); try { await r.compileAsync(this.szene, this.kamera); } finally { if (!this.beendet) r.setRenderTarget(null); } }

  entsorge() {
    this.beendet = true; cancelAnimationFrame(this.bildId); for (const w of this.weg) w(); this.steuer.dispose(); this.szene.traverse(o => { const n = o as THREE.Mesh; n.geometry?.dispose(); if (n.userData.eigen) (n.material as THREE.Material).dispose(); }); this.haupt.shadow.dispose(); this.umgebung.dispose(); this.bild.entsorge(); this.st.entsorge(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.leinwand.remove();
  }
}
