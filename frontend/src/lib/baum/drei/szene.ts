/**
 * Bühne der 3D-Ansicht. Von außen kommt nur die Lage (Alter, Größe, Jahreszeit, Tageszeit, Ereignis) und die Ansicht
 * (Wurzeln, Stoffströme, Fraktal …). Alles Weitere entscheidet die Regie hier: Licht, Wetter, Kamerafahrt, Schärfe.
 */
import * as THREE from "three";
import { Baum3D, FARBEN, ORDNUNGSFARBEN } from "./baum3d";
import { Bild } from "./bild";
import { dingstoff, Keimling, koerper, mensch, pilze, SAMEN } from "./dinge";
import { boxDimension, strahler, tauchgang, type Ausschnitt, type Ordnungen } from "./fraktal";
import { Himmel, sonnenlicht } from "./himmel";
import { neueUniforms, type Guete } from "./kit";
import { Klang } from "./klang";
import { ansicht, glatt, klemm, wetterBei, type Ansicht, type Lage } from "./lage";
import { SCHICHTEN, Schnitt } from "./schnitt";
import { Luft, Stroeme } from "./teilchen";
import { Umwelt } from "./umwelt";
import { anteilFuer } from "./wuchs";

export type { Lage } from "./lage";
export interface Gast { e: string; n: string; z: "krone" | "stamm" | "hoehle" | "boden" | "wurzel" | "totholz" }
interface Einstellung { ziel: THREE.Vector3; sicht: number; neigung: number; hoch: THREE.Vector3 }

const Y = new THREE.Vector3(0, 1, 0);
/** weich nachziehen, unabhängig von der Bildrate */
const zieh = (ist: number, soll: number, dt: number, zeit: number) => soll + (ist - soll) * Math.exp(-dt / zeit);

export class BaumSzene {
  readonly u = neueUniforms();
  readonly leinwand: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly kamera = new THREE.PerspectiveCamera(34, 1.6, .1, 3000);
  readonly klang = new Klang();
  baum: Baum3D | null = null;
  gaeste: Gast[] = [];
  /** Ordnungen und Ausschnitte der Fraktal-Ansicht, für die Legende */
  ordnung: Ordnungen | null = null; ausschnitte: Ausschnitt[] = [];
  readonly farben = ORDNUNGSFARBEN;
  /** Regler der Zuschauer: Drehung, Neigung, Vergrößerung */
  winkel = .5; neigung = 0; zoom = 1; dreht = true; film = false;
  onLangsam: (() => void) | null = null; onVerloren: (() => void) | null = null;

  private szene = new THREE.Scene(); private himmel: Himmel; private umwelt: Umwelt; private bild: Bild; private luft: Luft;
  private schnitt: Schnitt | null = null; private stroeme: Stroeme | null = null; private keim: Keimling | null = null; private pilz: ReturnType<typeof pilze> | null = null; private mensch: ReturnType<typeof mensch>; private stumpf: THREE.Mesh; private stumpfStoff: THREE.ShaderMaterial;
  private sKam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200); private sZiel: THREE.WebGLRenderTarget; private sSzene = new THREE.Scene();
  private schluessel = ""; private lage: Lage | null = null; private an: Ansicht = ansicht();
  /** gezeigte Größe, zieht der gerechneten nach: Zeitsprünge werden zu schnellem Wachstum */
  private hoehe = 0; private dm = 0; private tief = .1; private weit = .2; private tiefBei = -1;
  private oeffnung = 0; private fraktal = 0; private strom = 0; private fallZeit = 0; private fallSoll = false; private erschuetterung = 0; private marke = "";
  private k: Einstellung & { q: THREE.Quaternion; w: number } = { ziel: new THREE.Vector3(), sicht: 1, neigung: 0, hoch: Y.clone(), q: new THREE.Quaternion(), w: .5 }; private neu = true; private ruhe = 9;
  private schicht: HTMLDivElement; private schilder = new Map<string, { el: HTMLElement; bild: number }>(); private bildNr = 0;
  private px = 1; private b = 0; private h = 0;
  private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion();
  private weg: (() => void)[] = [];
  private wenig = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private box: HTMLElement, private opt: { guete: Guete; vonHand?: boolean }) {
    const g = opt.guete;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opt.vonHand });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.leinwand = this.renderer.domElement; this.leinwand.className = "b3-bild"; this.leinwand.tabIndex = 0; this.leinwand.setAttribute("role", "img"); this.leinwand.setAttribute("aria-label", "Baum in 3D: ziehen dreht, Mausrad oder Plus und Minus vergrößern");
    box.appendChild(this.leinwand);
    this.schicht = document.createElement("div"); this.schicht.className = "b3-schicht"; box.appendChild(this.schicht);
    const px = [1024, 2048, 2048][g];
    this.sZiel = new THREE.WebGLRenderTarget(px, px, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const d = new THREE.DepthTexture(px, px, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.sZiel.depthTexture = d; this.u.uSchatten.value = d; this.u.uSchattenPx.value = 1 / px;
    this.himmel = new Himmel(this.u); this.umwelt = new Umwelt(this.u, g); this.luft = new Luft(this.u, g); this.mensch = mensch(this.u); this.mensch.gruppe.visible = false;
    this.stumpfStoff = dingstoff(this.u, { rau: .85, korn: .8, mass: 9 });
    const holz = new THREE.Color("#a5804f"), rinde = new THREE.Color("#4a4038"), f = new THREE.Color();
    this.stumpf = new THREE.Mesh(koerper([[-.4, 1.5], [0, 1.22], [.5, 1.02], [1.1, .98], [1.12, .9], [.98, .6], [1.06, .3], [.96, .01]], (t, w) => t < .5 ? rinde : f.copy(holz).multiplyScalar(.7 + .3 * Math.sin(t * 60) + .1 * Math.sin(w * 9)), 36, w => 1 + .06 * Math.sin(w * 5) + .04 * Math.sin(w * 11)), this.stumpfStoff); this.stumpf.visible = false;
    this.szene.add(this.himmel.kuppel, this.umwelt.gruppe, this.luft.gruppe, this.mensch.gruppe, this.stumpf);
    this.bild = new Bild(this.renderer, g, this.u.uHimmel.value!);
    this.bedienung();
    this.groesse();
    const ro = new ResizeObserver(() => this.groesse()); ro.observe(box); this.weg.push(() => ro.disconnect());
  }

  // ---------- Bedienung ----------
  private bedienung() {
    const c = this.leinwand, zeiger = new Map<number, [number, number]>(); let abstand = 0;
    const hoere = <K extends keyof HTMLElementEventMap>(n: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { c.addEventListener(n, f, o); this.weg.push(() => c.removeEventListener(n, f)); };
    const spanne = () => { const [a, b] = [...zeiger.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    hoere("pointerdown", e => { zeiger.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); if (zeiger.size === 2) abstand = spanne(); });
    hoere("pointermove", e => {
      const p = zeiger.get(e.pointerId); if (!p) return;
      if (zeiger.size === 1) { this.winkel -= (e.clientX - p[0]) * .006; this.neigung = klemm(this.neigung + (e.clientY - p[1]) * .004, -.35, 1.25); }
      zeiger.set(e.pointerId, [e.clientX, e.clientY]);
      if (zeiger.size === 2) { const s = spanne(); this.naeher(abstand / Math.max(20, s)); abstand = s; }
      this.ruhe = 0;
    });
    const weg = (e: PointerEvent) => { zeiger.delete(e.pointerId); }; hoere("pointerup", weg); hoere("pointercancel", weg);
    // Mausrad erst nach einem Klick ins Bild: Sonst hinge die Seite beim Blättern fest
    hoere("wheel", e => { if (document.activeElement !== c && !e.ctrlKey && !document.fullscreenElement) return; e.preventDefault(); this.naeher(Math.exp(e.deltaY * .0011)); this.ruhe = 0; }, { passive: false });
    hoere("dblclick", () => this.zurueck());
    hoere("keydown", e => {
      const f: Record<string, () => void> = { ArrowLeft: () => this.winkel -= .12, ArrowRight: () => this.winkel += .12, ArrowUp: () => this.neigung = klemm(this.neigung + .08, -.35, 1.25), ArrowDown: () => this.neigung = klemm(this.neigung - .08, -.35, 1.25), "+": () => this.naeher(.85), "-": () => this.naeher(1.18), "0": () => this.zurueck() };
      if (f[e.key]) { e.preventDefault(); f[e.key](); this.ruhe = 0; }
    });
    const verloren = (e: Event) => { e.preventDefault(); this.onVerloren?.(); }; c.addEventListener("webglcontextlost", verloren); this.weg.push(() => c.removeEventListener("webglcontextlost", verloren));
  }
  /**
   * Alle Shader übersetzen, bevor das erste Bild erscheint: Ein Probeschritt meldet sie nur an, der Browser übersetzt sie
   * nebenher. Ohne das stünde die Seite beim ersten Besuch sechs Sekunden still, und jedes neue Bauteil ruckelte im Film.
   */
  async vorbereiten() {
    const r = this.renderer, zeichne = r.render, w = { ...this.k }; this.leinwand.style.visibility = this.schicht.style.visibility = "hidden";
    r.render = (s, c) => { r.compile(s, c); };
    try { this.bildNr = 0; this.schritt(0); } finally { r.render = zeichne; }
    await new Promise<void>(fertig => {
      const schau = () => { if (this.beendet || r.getContext().isContextLost() || (r.info.programs as unknown as { isReady(): boolean }[]).every(p => p.isReady())) fertig(); else setTimeout(schau, 40); };
      schau();
    });
    if (this.beendet) return;
    Object.assign(this.k, w); this.neu = true; this.bildNr = 0; this.zeiten = []; this.himmel.vergiss(); this.umwelt.vergiss();
    this.schritt(0); // Das erste Bild dauert noch einmal länger, also vor dem Aufblenden
    if (r.getContext().isContextLost()) throw new Error("WebGL-Kontext beim Vorbereiten verloren"); // life.ts nimmt dann die Zeichnung
    this.leinwand.style.visibility = this.schicht.style.visibility = "";
  }
  private beendet = false;
  naeher(f: number) { this.zoom = klemm(this.zoom * f, .06, 2.6); }
  zurueck() { this.zoom = 1; this.neigung = 0; }

  groesse() {
    const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return;
    const px = Math.min(window.devicePixelRatio || 1, [1, 1.25, 1.6][this.opt.guete]) * this.px, b = Math.round(w * px), hh = Math.round(h * px);
    if (b === this.b && hh === this.h) return;
    this.b = b; this.h = hh; this.renderer.setPixelRatio(1); this.renderer.setSize(b, hh, false); this.bild.groesse(b, hh); this.kamera.aspect = w / h; this.luft.hochPx.value = hh;
  }

  // ---------- Inhalt ----------
  zeige(l: Lage, a: Ansicht = this.an) {
    this.an = a; const k = [l.art, l.seed, l.licht, this.passt(l.endDurchmesser)].join();
    if (k !== this.schluessel) {
      this.schluessel = k; this.raeume();
      const b = this.baum = new Baum3D(this.renderer, this.u, l.art, l.seed, l.licht, l.endDurchmesser, this.opt.guete);
      this.szene.add(b.gruppe); this.sSzene.add(b.schatten); b.wurzelnetz.visible = false;
      this.umwelt.art(b, FARBEN[l.art].herbst, b.blattmass); this.luft.baum(b, this.umwelt.erde.uFalb);
      this.schnitt = new Schnitt(this.u, b, l.seed); this.szene.add(this.schnitt.gruppe);
      this.stroeme = new Stroeme(this.u, b, this.luft.hochPx, this.opt.guete); this.szene.add(this.stroeme.netz);
      this.keim = new Keimling(this.u, l.art); this.szene.add(this.keim.gruppe);
      this.pilz = pilze(this.u, l.art, l.seed); this.szene.add(...this.pilz.netze);
      this.marke = ""; this.tiefBei = -1; this.hoehe = 0; this.neu = true;
    }
    this.lage = l;
  }
  /** Der Rindenmaßstab hängt am Enddurchmesser: neu bauen nur, wenn er deutlich abweicht */
  private passt(d: number) { if (!this.gebaut || Math.abs(Math.log(d / this.gebaut)) > .35) this.gebaut = d; return this.gebaut.toFixed(3); }
  private gebaut = 0;
  /** Fraktale Dimension der Krone (dauert einen Moment, deshalb nur auf Nachfrage) */
  dimension() { return this.baum ? boxDimension(this.baum.krone, this.u.uG.value) : 0; }
  private raeume() {
    for (const o of [this.baum?.gruppe, this.schnitt?.gruppe, this.stroeme?.netz, this.keim?.gruppe, ...(this.pilz?.netze ?? [])]) if (o) this.szene.remove(o);
    if (this.baum) this.sSzene.remove(this.baum.schatten);
    this.baum?.entsorge(); this.schnitt?.entsorge(); this.stroeme?.entsorge(); this.keim?.entsorge(); this.pilz?.entsorge();
  }

  /** Wo steht die Kamera? sicht = Bildhöhe in m */
  private regie(l: Lage): Einstellung {
    const a = this.an, H = this.hoehe, breit = Math.max(1, 1.15 / this.kamera.aspect), s = SAMEN[l.art], e: Einstellung = { ziel: new THREE.Vector3(), sicht: 1, neigung: .06, hoch: Y.clone() };
    if (this.fraktal > .4 && a.tiefe > 0 && this.ausschnitte.length > 1) {
      const x = this.ausschnitte[Math.min(a.tiefe, this.ausschnitte.length - 1)];
      e.ziel.fromArray(x.mitte); e.hoch.fromArray(x.hoch); e.sicht = x.laenge * 1.35 * breit; e.neigung = 0; return e;
    }
    if (l.tot >= 1) { const z = glatt(1, 1.05, l.tot), nah = Math.max(.1, (s.spross + s.bl) * 3); e.ziel.set(this.hoehe * .16, this.umwelt.erde.uMulm.value.y * .29 + nah * .26, this.dm * .2); e.sicht = 3.2 + (nah - 3.2) * z; e.neigung = .16; return e; }
    if (this.fallZeit > 0) { const L = H * .62, k = glatt(0, 1.6, this.fallZeit), nah = glatt(.4, .95, l.tot); e.sicht = (H * .95 * (1 - k) + (L * .62 + 1) * k) * (1 - nah * .3); e.ziel.set(L * (.5 - .06 * nah) * k, H * .4 * (1 - k) + this.dm * .6, 0); e.neigung = .1 + .08 * nah; return e; }
    if (l.tot >= 0) { e.ziel.y = H * .42; e.sicht = H * 1.05 * breit; e.neigung = -.13; return e; }
    if (l.t < .42) {
      const t = l.t, spross = glatt(.05, .4, t), w = glatt(-.1, .05, t), oben = s.l * 1.2 + s.spross * 1.7 * spross, unten = s.tief + s.l + (s.spross * 1.5 + s.tief) * glatt(.02, .42, t);
      e.sicht = Math.max(.04, s.l * 5, (oben + unten) * 1.35) * (1 + .6 * (1 - w)); e.ziel.y = (oben - unten) / 2 * w + s.l * .3 * (1 - w); e.neigung = .1 + .42 * (1 - w); return e;
    }
    const oben = H * 1.1 + .02 + .1 * glatt(1.2, .1, H), unten = this.tief * 1.2 + .015, gross = glatt(4, 16, H);
    if (a.wurzeln) {
      const nah = a.stroeme ? 0 : glatt(1.5, 9, H), top = oben + (this.tief * 1.7 - oben) * nah; e.sicht = Math.max((top + unten) * 1.04, nah * this.weit * 1.05) * breit; e.ziel.y = (top - unten) / 2; e.neigung = .05; return e;
    }
    e.sicht = (H * (this.film ? 1.42 : 1.24) + .05) * breit; e.ziel.y = H * .5; e.neigung = .1 + (-.17 - .1) * gross; return e;
  }

  schritt(dtRoh: number) {
    const l = this.lage, b = this.baum; if (!l || !b || !this.b) return;
    const dt = Math.min(dtRoh, .1), u = this.u, a = this.an, erst = this.neu; this.neu = false; this.bildNr++;
    this.miss(dtRoh); u.uZeit.value += dt;
    // Größe
    const f = (x: number, soll: number, z: number) => erst ? soll : zieh(x, soll, dt, z);
    this.hoehe = f(this.hoehe, l.hoehe, .28); this.dm = f(this.dm, l.durchmesser, .28);
    const H = this.hoehe, R = this.dm / 2, g = anteilFuer(b.tafel, H), lebt = l.tot < 0;
    u.uG.value = g; u.uHoehe.value = Math.max(H, .02); u.uStammR.value = R; u.uSaison.value = l.saison;
    if (Math.abs(g - this.tiefBei) > g * .03) { this.tiefBei = g; const W = b.wurzeln; let t = 0, w = 0; for (let i = 0; i < W.n; i++) if (W.geburt[i] <= g) { t = Math.max(t, -W.ort[i * 3 + 1]); w = Math.max(w, Math.hypot(W.ort[i * 3], W.ort[i * 3 + 2])); } this.tief = Math.max(.02, t); this.weit = Math.max(.04, w); }

    // Wetter und Licht
    const w = wetterBei(l.saison, Math.floor(l.t), lebt ? l.ereignis : null), e = this.umwelt.erde, h = this.himmel.eigen;
    u.uWind.value.z = zieh(u.uWind.value.z, w.wind * (this.wenig ? .3 : 1), dt, .8); u.uTrocken.value = w.duerre; u.uNass.value = zieh(u.uNass.value, Math.max(w.nass * .8, w.regen), dt, 1.2);
    u.uSchnee.value = f(u.uSchnee.value, Math.max(w.schnee, w.reif * .42), .5); h.uTrueb.value = f(h.uTrueb.value, w.truebe, .6); h.uWolken.value = f(h.uWolken.value, w.wolken, 1.5);
    const dek = .409 * Math.sin(l.saison * 2 * Math.PI), br = .89, st = (l.stunde - 12) / 24 * 2 * Math.PI;
    const tag = h.uTag.value.set(Math.cos(dek) * Math.sin(st), Math.sin(br) * Math.sin(dek) + Math.cos(br) * Math.cos(dek) * Math.cos(st), Math.sin(br) * Math.cos(dek) * Math.cos(st) - Math.cos(br) * Math.sin(dek)).normalize();
    const nacht = glatt(.0, -.16, tag.y), tief = glatt(.45, .02, tag.y), mw = l.stunde * .16;
    h.uMond.value.set(-.8 * Math.cos(mw), .5, .42 + .3 * Math.sin(mw)).normalize(); h.uNacht.value = nacht; h.uSterne.value = nacht * (1 - w.truebe * .8);
    h.uDunst.value = 1.1 + tief * 1.6 + w.duerre * 2.2 + w.truebe;
    if (tag.y > -.04) { u.uSonne.value.copy(tag); sonnenlicht(tag.y, h.uDunst.value, u.uSonnenfarbe.value).multiplyScalar(1 - w.truebe * .82); }
    else { u.uSonne.value.copy(h.uMond.value); u.uSonnenfarbe.value.setRGB(.30, .37, .52).multiplyScalar(glatt(-.04, -.14, tag.y) * (1 - w.truebe * .7)); }
    u.uFleck.value.x += dt * u.uWind.value.z * .1; u.uFleck.value.y += dt * u.uWind.value.z * .06 * Math.sin(u.uZeit.value * .7);
    u.uWald.value = [0, .4, 1][l.licht]; u.uDach.value = l.licht === 2 && lebt ? (l.ereignis === "nachbar" ? .25 : .92) * glatt(27, 15, H) * glatt(.02, .14, l.saison) * (1 - .8 * glatt(.66, .76, l.saison)) : 0;
    this.himmel.rechne(this.renderer);

    // Lebenszustand
    const nadel = l.art === "fichte" || l.art === "waldkiefer", keimt = l.t < .42;
    b.gruppe.visible = !keimt && l.tot < 1.02; b.schatten.visible = b.gruppe.visible;
    b.eigen.uAnteil.value = lebt ? .3 + .7 * glatt(.05, .75, l.vital) : 1; b.eigen.uKahl.value = lebt ? 0 : glatt(0, .06, l.tot); b.eigen.uWelk.value = (l.art === "buche" || l.art === "stieleiche") && H < 9 ? .6 * glatt(9, 4, H) : 0;
    u.uTot.value = lebt ? 0 : Math.max(.01, glatt(.03, .3, l.tot)); u.uBruch.value = l.tot > .14 || this.fallZeit > 0 ? H * .64 : 1e4;
    u.uMoos.value = klemm(.1 + H / 60 + (l.licht === 2 ? .25 : 0) + w.nass * .1, 0, 1); this.fallen(dt, l, erst, R);
    const zer = u.uZerfall.value;
    e.uKrone.value = Math.max(.08, H * .27) * (l.licht === 0 ? 1.15 : 1); e.uStreu.value = .42 + .25 * glatt(0, 3, H) + (keimt ? .2 : 0); e.uFall1.value = lebt || l.tot < .1 ? glatt(.57, .72, l.saison) * (nadel ? .25 : 1) * (keimt ? .35 : 1) : 0; e.uMulm.value.set(H * .64, Math.max(.12, R * 2.4), glatt(.35, 1, l.tot));

    // Keimling: am Anfang, und noch einmal im Humus des alten Baums
    const kreis = l.tot >= 1, kt = kreis ? .05 + (l.tot - 1) * 9 : l.t; this.keim!.zeige(kreis ? Math.min(kt, .6) : l.tot >= 0 ? 9 : kt); this.keim!.gruppe.position.set(kreis ? H * .16 : 0, kreis ? e.uMulm.value.y * .29 : 0, kreis ? this.dm * .2 : 0);

    // Fraktal-Ansicht
    this.fraktal = f(this.fraktal, a.fraktal ? 1 : 0, .45); if (this.fraktal < .004) this.fraktal = 0; u.uFraktal.value = this.fraktal;
    if (a.fraktal) this.faerbe(g, a.tiefe); u.uFokus.value = f(u.uFokus.value, a.fraktal && a.tiefe > 0 ? 1 : 0, .5);

    // Bodenprofil
    const offen = a.wurzeln && l.t >= -.1 && lebt && !a.fraktal; this.oeffnung = klemm(this.oeffnung + (offen ? 1 : -1) * dt / 1.1, 0, 1); if (erst) this.oeffnung = offen ? 1 : 0;

    // Kamera
    const r = this.regie(l); this.ruhe += dt; const k = this.k, z = erst ? 1e-6 : this.film ? .7 : .42;
    if (this.dreht && !this.wenig && this.ruhe > 5) this.winkel += dt * (this.film ? .07 : .03);
    if (this.fallZeit > 0 && this.ruhe > 3) this.winkel = zieh(this.winkel, Math.round(this.winkel / 6.283) * 6.283 + .22, dt, 1.1);
    k.ziel.lerp(r.ziel, 1 - Math.exp(-dt / z)); k.sicht = Math.exp(zieh(Math.log(k.sicht), Math.log(r.sicht * this.zoom), dt, z)); k.neigung = zieh(k.neigung, r.neigung + this.neigung, dt, z * .7); k.w = zieh(k.w, this.winkel, dt, erst ? 1e-6 : .16);
    k.q.slerp(this.q.setFromUnitVectors(Y, r.hoch), 1 - Math.exp(-dt / z));
    const S = k.sicht, d = S / 2 / Math.tan(this.kamera.fov * Math.PI / 360), c = this.kamera, n = klemm(k.neigung, -.5, 1.4);
    this.v.set(Math.sin(k.w) * Math.cos(n), Math.sin(n), Math.cos(k.w) * Math.cos(n)).applyQuaternion(k.q).multiplyScalar(d).add(k.ziel);
    if (!a.fraktal && this.oeffnung < .5) this.v.y = Math.max(this.v.y, S * .035 + (kreis ? .1 : 0));
    if (this.erschuetterung > .001) { this.erschuetterung *= Math.exp(-dt * 3.2); this.v.y += Math.sin(u.uZeit.value * 47) * this.erschuetterung * S * .012; this.v.x += Math.sin(u.uZeit.value * 39) * this.erschuetterung * S * .008; }
    c.position.copy(this.v); c.up.copy(Y).applyQuaternion(k.q); c.lookAt(k.ziel); c.near = d * .03; c.far = Math.max(3200, d * 4); c.updateProjectionMatrix(); c.updateMatrixWorld();
    u.uSicht.value = S; u.uPunkt.value = 2 * Math.tan(c.fov * Math.PI / 360) / this.h; this.umwelt.sicht(S);

    // Schnittwand folgt dem Blick
    const o = glatt(0, 1, this.oeffnung), vorn = R * 1.3 + Math.max(.004, SAMEN[l.art].d * (l.t < 1 ? .1 : 0)); u.uSchnittN.value.set(Math.sin(k.w), Math.cos(k.w)); u.uSchnittD.value = o > 0 ? vorn + (1 - o) * S * 1.3 : 1e4;
    // Keimling an die Schnittkante rücken, damit die Keimwurzel vor der Wand liegt
    if (o > .3 && !kreis) this.keim!.gruppe.position.set(u.uSchnittN.value.x, 0, u.uSchnittN.value.y).multiplyScalar(vorn);
    b.wurzelnetz.visible = o > .55 && !keimt; this.schnitt!.gruppe.visible = o > 0; this.schnitt!.faeden.visible = o > .9 && a.pilze && l.t >= 1;

    this.strom = f(this.strom, a.stroeme && lebt && l.t > .7 ? 1 : 0, .4); this.stroeme!.netz.visible = this.strom > .02;
    if (this.strom > .02) { const licht = glatt(-.05, .25, tag.y), gruen = nadel ? .35 + .65 * glatt(0, .1, l.saison) * (1 - glatt(.7, .8, l.saison)) : glatt(.04, .12, l.saison) * (1 - glatt(.6, .72, l.saison)); this.stroeme!.da.value = this.strom * (.25 + .75 * Math.max(.12, licht) * gruen); this.stroeme!.schritt(dt * (.15 + .85 * licht * gruen), g, H, o > .55 ? { nx: Math.sin(k.w), nz: Math.cos(k.w), d: u.uSchnittD.value } : null); }

    // Luft
    const m = this.luft.menge, klar = 1 - this.fraktal; this.luft.ziel.value.copy(k.ziel);
    m.schnee.value = w.schneeFall * klar; m.regen.value = w.regen * (1 - w.schnee) * klar; m.staub.value = (1 - nacht) * (1 - w.truebe) * glatt(.08, .2, l.saison) * (1 - glatt(.66, .74, l.saison)) * .8 * klar;
    m.glueh.value = nacht * glatt(.2, .3, l.saison) * (1 - glatt(.45, .52, l.saison)) * klar; m.vogel.value = (1 - nacht) * glatt(5, 9, H) * (l.tot < .3 ? 1 : 0) * (1 - w.truebe) * .8 * klar;
    m.laub.value = lebt && !keimt && !nadel ? glatt(.56, .62, l.saison) * (1 - glatt(.71, .75, l.saison)) * Math.min(1, .35 + w.wind * .4) * klar : 0; this.luft.schritt();
    this.klang.schritt(u.uWind.value.z * klar, nadel ? .6 : glatt(.05, .15, l.saison) * (1 - glatt(.6, .73, l.saison)) * glatt(.3, 6, H), m.regen.value, (1 - nacht) * (1 - w.truebe) * klar * glatt(.75, .5, Math.abs(l.saison - .25) * 2), m.glueh.value);
    this.setzePilze(l, H, R, zer); this.mensch.gruppe.visible = a.mass && H > 2.2 && l.tot < 1 && !a.fraktal; this.mensch.gruppe.position.set(Math.cos(k.w) * (R + 1.5) + Math.sin(k.w) * .3, 0, -Math.sin(k.w) * (R + 1.5) + Math.cos(k.w) * .3 + (this.fallZeit > 0 ? 1.6 : 0)); this.mensch.gruppe.rotation.y = k.w;

    // Nachbarn, Schatten, Bild
    const wa = this.umwelt.wald; wa.uDichte.value = [0, .3, 1][l.licht]; wa.uFrei.value = l.licht === 1 ? 20 : 0; wa.uBlick.value.set(Math.sin(k.w), Math.cos(k.w)); wa.uAbstand.value = d;
    const land = this.fraktal < .97; this.umwelt.gruppe.visible = land;
    if (land && this.bildNr % 3 === 1) { const dach = u.uDach.value, zf = u.uZerfall.value, tr = u.uTrocken.value, ka = b.eigen.uKahl.value, we = b.eigen.uWelk.value; b.eigen.uWelk.value = 0; u.uDach.value = 0; u.uZerfall.value = 0; u.uTrocken.value = tr * .4; b.eigen.uKahl.value = 0; b.schatten.visible = true; this.umwelt.nachbarn(this.renderer, b, k.w, x => this.schattenwurf(x)); u.uDach.value = dach; u.uZerfall.value = zf; u.uTrocken.value = tr; b.eigen.uKahl.value = ka; b.eigen.uWelk.value = we; b.schatten.visible = b.gruppe.visible; }
    this.schattenwurf(Math.max(H, .03));
    const B = this.bild, film = B.film; B.radius = S * .04; B.fokus = d; B.blende = this.fraktal > .5 ? 0 : klemm(.62 * Math.pow(S, -.45), .1, 1.5); B.fraktal = this.fraktal;
    B.dicht = (.0005 + .0011 * w.truebe + .0009 * w.regen + .0016 * tief * glatt(.5, .62, l.saison) * (1 - glatt(.8, .9, l.saison)) + .0006 * w.duerre) * (1 - .6 * nacht); B.dunstHoehe = 70;
    film.uZeit.value = u.uZeit.value; film.uBelichtung.value = (1 + .4 * glatt(.4, .1, S)) * (1.75 + 1.1 * tief * (1 - nacht) + w.truebe * .7) * (1 - nacht) + 7 * nacht; film.uWarm.value = .05 * tief * (1 - nacht) + .05 * w.duerre - .05 * nacht - .03 * w.schnee; film.uSatt.value = 1.22 - .22 * w.truebe - .15 * nacht + .15 * this.fraktal; film.uGlanzM.value = .055 + .05 * tief + .55 * this.fraktal; film.uStrahlM.value = .3 + .35 * tief;
    this.renderer.setRenderTarget(B.roh); this.renderer.render(this.szene, c);
    B.zeige(c, u.uSonne.value, u.uSonnenfarbe.value);
    this.beschrifte(l, H, R);
  }

  /** Der Sturz läuft in echter Zeit, sobald der Zerfall weit genug ist (rückwärts richtet er sich wieder auf) */
  private fallen(dt: number, l: Lage, erst: boolean, R: number) {
    const soll = l.tot >= .3; if (soll !== this.fallSoll) { this.fallSoll = soll; if (soll && !erst) this.klang.fall(false); }
    const vor = this.fallZeit; this.fallZeit = erst ? (soll ? 4 : 0) : klemm(this.fallZeit + (soll ? dt : -dt * 2.4), 0, 4);
    const x = Math.min(1, this.fallZeit / 1.75), w = Math.pow(x, 2.7), nach = this.fallZeit > 1.75 ? Math.abs(Math.sin((this.fallZeit - 1.75) * 8)) * Math.exp(-(this.fallZeit - 1.75) * 5) * .035 : 0;
    if (vor < 1.75 && this.fallZeit >= 1.75 && !erst && soll) { this.erschuetterung = 1; this.klang.fall(true); }
    const winkel = (w - nach) * Math.PI / 2, z = soll ? glatt(.34, 1, l.tot) : 0; this.u.uZerfall.value = z;
    this.u.uFall.value.makeRotationZ(-winkel).premultiply(this.m4.makeTranslation(R * 1.4 * w, R * (.8 - 1.3 * z * z) * w, 0));
    this.stumpf.visible = this.fallZeit > .1 && l.tot < 1.02; this.stumpf.scale.set(R, R * 1.1 * (1 - .75 * z), R); this.stumpfStoff.uniforms.uHell.value = -.02 * z;
  }

  private setzePilze(l: Lage, H: number, R: number, zer: number) {
    const p = this.pilz!, liegt = this.fallZeit > 1.7, da = l.tot > .06 && l.tot < 1.02 || (l.tot < 0 && l.vital < .55 && H > 8), n = [0, 0];
    if (da) p.lage.forEach(x => {
      const reif = l.tot < 0 ? .22 : liegt ? .35 + zer * .75 : .25 + l.tot, wuchs = glatt(x.ab, x.ab + .2, reif) * (1 - .8 * glatt(.85, 1, zer)); if (wuchs < .03 || (!liegt && (x.hut || x.l > .55))) return;
      const h = H * .62 * (liegt ? x.l : .04 + x.l * .7), r = this.baum!.schaft(h, this.v) * R, s = (x.hut ? .035 : .085 + R * .16) * x.g * wuchs, w = x.w * 6.283;
      if (liegt) { this.v.applyMatrix4(this.u.uFall.value); this.v.y *= 1 - .72 * zer; const seite = x.w < .5 ? 1 : -1, q = x.hut ? (x.w - .5) * 1.1 : seite; this.v.z += q * r * (x.hut ? 1 : .9); this.v.y += (x.hut ? Math.sqrt(Math.max(0, 1 - q * q)) * r : (x.g - .8) * r * .6) * (1 - .72 * zer); this.q.setFromAxisAngle(Y, x.hut ? w : -seite * Math.PI / 2); }
      else { this.v.x += Math.cos(w) * r * .95; this.v.z += Math.sin(w) * r * .95; this.q.setFromAxisAngle(Y, -w); }
      const i = x.hut ? 1 : 0; p.netze[i].setMatrixAt(n[i]++, this.m4.compose(this.v, this.q, this.v2.setScalar(s)));
    });
    p.netze.forEach((x, i) => { x.count = n[i]; x.visible = n[i] > 0; x.instanceMatrix.needsUpdate = true; });
  }

  private faerbe(g: number, tiefe: number) {
    const s = `${Math.round(Math.log(g) * 22)},${tiefe}`; if (s === this.marke) return; this.marke = s;
    const b = this.baum!; this.ordnung = strahler(b.krone, g); this.ausschnitte = tauchgang(b.krone, g, 4);
    const x = this.ausschnitte[Math.min(tiefe, this.ausschnitte.length - 1)], m = b.marke; for (let i = 0; i < b.krone.n; i++) { m[i * 4] = this.ordnung.je[i] * 10; m[i * 4 + 1] = x.drin[i] ? 255 : 0; }
    b.eigen.uMarke.value!.needsUpdate = true;
  }

  /** Tiefenbild aus Sicht der Sonne, eng um den Baum gelegt */
  private schattenwurf(hoehe: number) {
    const u = this.u, k = this.sKam, R = hoehe * .74 + .03, m = this.v2.set(this.fallZeit > .5 ? hoehe * .3 : 0, hoehe * .48, 0);
    k.position.copy(m).addScaledVector(u.uSonne.value, R * 3); k.lookAt(m); k.left = k.bottom = -R; k.right = k.top = R; k.near = R * .5; k.far = R * 7; k.updateProjectionMatrix(); k.updateMatrixWorld();
    u.uTexel.value = 2 * R * u.uSchattenPx.value; u.uSchattenM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
    this.renderer.setRenderTarget(this.sZiel); this.renderer.render(this.sSzene, k);
  }

  // ---------- Beschriftung ----------
  private schild(id: string, text: string, ort: THREE.Vector3, art: string, titel = "") {
    const p = ort.clone().project(this.kamera); if (p.z > 1 || Math.abs(p.x) > 1.02 || Math.abs(p.y) > 1.02) return;
    let s = this.schilder.get(id); if (!s) { const el = document.createElement("span"); this.schicht.appendChild(el); s = { el, bild: 0 }; this.schilder.set(id, s); }
    if (s.el.textContent !== text) s.el.textContent = text; s.el.className = "b3-schild " + art; s.el.title = titel; s.bild = this.bildNr; s.el.hidden = false;
    s.el.style.transform = `translate(${((p.x * .5 + .5) * this.box.clientWidth).toFixed(1)}px, ${((.5 - p.y * .5) * this.box.clientHeight).toFixed(1)}px)`;
  }
  private beschrifte(l: Lage, H: number, R: number) {
    const v = this.v, c = Math.cos(this.k.w), s = -Math.sin(this.k.w), S = this.k.sicht, n = this.u.uSchnittN.value, D = this.u.uSchnittD.value, halb = S * this.kamera.aspect / 2;
    if (this.oeffnung > .95) { let oben = 0; SCHICHTEN.forEach(([name, bis, info], i) => { const y = -(oben + Math.min(bis, this.tief * 1.6 + S * .1)) / 2; if (bis - oben > S * .035 && -y < S && (i === 0 || oben < this.tief * 1.4 + S * .12)) this.schild("s" + i, name, v.set(c * -halb * .93 + n.x * D, y, s * -halb * .93 + n.y * D), "b3-schicht-name", info); oben = bis; }); }
    if (this.mensch.gruppe.visible && 1.75 / S > .02) this.schild("mensch", "1,75 m", v.copy(this.mensch.gruppe.position).setY(1.98), "b3-klein");
    if (this.an.mass && l.tot < 0 && l.t >= .42 && !this.an.fraktal) this.schild("hoehe", H < 2 ? `${Math.round(H * 100)} cm` : `${H.toLocaleString("de-DE", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} m`, v.set(0, H * 1.035, 0), "b3-mass");
    if (this.strom > .5) {
      const nacht = this.himmel.eigen.uNacht.value > .5, w = Math.sin(this.u.uZeit.value * 1.6) * S * .008, kr = H * .3 + S * .03;
      const gas = (id: string, text: string, x: number, y: number, art: string) => this.schild(id, text, v.set(c * x, H * y + w, s * x), "b3-gas " + art);
      if (nacht) { gas("ein", "O₂ →", -kr - S * .08, .7, "links"); gas("aus", "→ CO₂ (nur Atmung)", kr, .7, ""); } else { gas("ein", "CO₂ →", -kr - S * .08, .7, "links"); gas("aus", "→ O₂", kr, .74, ""); gas("dampf", "→ H₂O", kr, .62, ""); }
    }
    if (this.an.bewohner && !this.an.fraktal) {
      const z: Record<string, number> = {}; const lage = l.tot >= .3;
      for (const g of this.gaeste) {
        const k = z[g.z] = (z[g.z] ?? 0) + 1, w = k * 2.1, kr = H * .24; if (g.z === "krone" && (lage || H < .4)) continue;
        if (g.z === "krone") v.set(c * Math.cos(w) * kr, H * (.66 + .14 * Math.sin(k * 1.7)), s * Math.cos(w) * kr);
        else if (g.z === "stamm" || g.z === "hoehle") { const x = lage ? H * (.08 + .1 * k) : (k % 2 ? 1 : -1) * (R + S * .03), y = lage ? R * 1.5 : H * (g.z === "hoehle" ? .42 : .08 + .075 * k); if (lage) v.set(x, y, 0); else v.set(c * x, y, s * x); }
        else if (g.z === "wurzel") { if (this.oeffnung < .9) continue; const x = (k % 2 ? 1 : -1) * S * (.1 + .07 * k); v.set(c * x + n.x * D, -Math.min(this.tief * .5, S * .16) - S * .05 * (k % 3), s * x + n.y * D); }
        else if (g.z === "totholz") v.set(H * (.12 + .11 * k), R * 1.2, R); else { const x = (k % 2 ? 1 : -1) * (R * 2 + S * (.12 + .09 * k)); v.set(c * x, S * .012, s * x); }
        this.schild("g" + g.n, g.e, v, "b3-gast", g.n);
      }
    }
    for (const x of this.schilder.values()) if (x.bild !== this.bildNr) x.el.hidden = true;
  }

  /** Bildrate beobachten: erst die Auflösung senken, dann um eine einfachere Fassung bitten */
  private zeiten: number[] = [];
  /** Hält etwa 40 Bilder je Sekunde: erst weniger Bildpunkte, dann die nächstkleinere Güte. Der Median überhört einzelne Hänger. */
  private miss(dt: number) {
    // Verdeckte Fenster drosselt der Browser auf ein bis zwei Bilder je Sekunde: Das sagt nichts über die Grafikkarte
    if (this.opt.vonHand || document.hidden || (dt > .4 && !document.hasFocus())) return;
    const z = this.zeiten; z.push(dt); if (z.length < 45 && !(z.length > 7 && dt > .12)) return;
    const mitte = z.sort((x, y) => x - y)[z.length >> 1]; this.zeiten = [];
    if (mitte > .027 && this.px > .62) { this.px *= .82; this.groesse(); }
    else if (mitte > .036 && this.opt.guete > 0) this.onLangsam?.();
  }

  entsorge() {
    this.beendet = true; for (const w of this.weg) w(); this.raeume(); this.klang.entsorge(); this.himmel.entsorge(); this.umwelt.entsorge(); this.luft.entsorge(); this.bild.entsorge(); this.mensch.entsorge(); this.stumpf.geometry.dispose(); this.stumpfStoff.dispose();
    this.sZiel.depthTexture?.dispose(); this.sZiel.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.leinwand.remove(); this.schicht.remove();
  }
}
