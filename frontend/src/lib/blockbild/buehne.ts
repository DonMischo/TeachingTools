/**
 * Bühne für ein Blockbild: Leinwand, Kamera, Bedienung, Bildkette, Schilder und das Anpassen an langsame Rechner.
 * Eine Szene (Wilson-Zyklus, Vulkan) erbt davon und sagt nur, was zu sehen ist und wohin die Kamera schaut.
 */
import * as THREE from "three";
import { Bild } from "./bild";
import { Himmel } from "./himmel";
import { klemm, neueUniforms, zieh, type Guete } from "./kit";
import type { Rauch } from "./rauch";

export interface Einstellung { ziel: THREE.Vector3; /** Bildhöhe in Einheiten */ sicht: number; winkel: number; neigung: number }
export interface SchildOpt { /** Länge des Fähnchenstiels in px, 0 = Schrift sitzt auf dem Punkt */ stiel?: number; art?: string; titel?: string }
export interface BuehnenOpt { guete: Guete; vonHand?: boolean; name: string }

export abstract class Buehne {
  readonly u = neueUniforms();
  readonly leinwand: HTMLCanvasElement; readonly renderer: THREE.WebGLRenderer;
  readonly kamera = new THREE.PerspectiveCamera(26, 1.6, .1, 200);
  readonly bild: Bild; readonly himmel: Himmel;
  /** Regler der Zuschauer: Drehung, Neigung, Vergrößerung, Verschiebung in Bildhöhen */
  winkel = 0; neigung = 0; zoom = 1; readonly schub = new THREE.Vector2();
  /** So weit lässt sich der Block drehen und kippen */
  protected grenzen = { winkel: 1.25, unten: .03, oben: 1.35 };
  onLangsam: (() => void) | null = null; onVerloren: (() => void) | null = null;
  protected szene = new THREE.Scene(); protected rauch: Rauch | null = null;
  protected erschuetterung = 0; protected bildNr = 0; protected ruhe = 9;
  protected readonly wenig = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  private k = { ziel: new THREE.Vector3(), sicht: 1, winkel: 0, neigung: .3 }; protected neu = true;
  private schicht: HTMLDivElement; private schilder = new Map<string, { el: HTMLElement; text: string; b: number; h: number; bild: number }>(); private belegt: [number, number, number, number][] = [];
  private px = 1; private b = 0; private h = 0; private weg: (() => void)[] = []; private beendet = false;
  private v = new THREE.Vector3(); private v2 = new THREE.Vector3();

  constructor(protected box: HTMLElement, protected opt: BuehnenOpt) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opt.vonHand });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.setClearColor(0x000000, 0);
    const c = this.leinwand = this.renderer.domElement; c.className = "bb-bild"; c.tabIndex = 0; c.setAttribute("role", "img"); c.setAttribute("aria-label", `${opt.name} in 3D: ziehen dreht, Mausrad oder Plus und Minus vergrößern, Pfeiltasten drehen`);
    box.appendChild(c); this.schicht = document.createElement("div"); this.schicht.className = "bb-schicht"; box.appendChild(this.schicht);
    this.himmel = new Himmel(this.u); this.szene.add(this.himmel.wand); this.bild = new Bild(this.renderer, opt.guete);
    this.bedienung(); this.groesse(); const ro = new ResizeObserver(() => this.groesse()); ro.observe(box); this.weg.push(() => ro.disconnect());
  }

  // ---------- Was die Szene liefert ----------
  protected abstract regie(): Einstellung;
  /** Inhalt weiterbewegen und Texturen rechnen, bevor gezeichnet wird */
  protected abstract bewege(dt: number): void;
  protected beschrifte(): void {}

  // ---------- Bedienung ----------
  private bedienung() {
    const c = this.leinwand, zeiger = new Map<number, [number, number]>(); let abstand = 0;
    const hoere = <K extends keyof HTMLElementEventMap>(n: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { c.addEventListener(n, f, o); this.weg.push(() => c.removeEventListener(n, f)); };
    const spanne = () => { const [a, b] = [...zeiger.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    hoere("contextmenu", e => e.preventDefault());
    hoere("pointerdown", e => { zeiger.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); if (zeiger.size === 2) abstand = spanne(); });
    hoere("pointermove", e => {
      const p = zeiger.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1], H = this.box.clientHeight || 1;
      if (zeiger.size === 1) { if (e.buttons & 2 || e.shiftKey) this.schiebe(-dx / H, dy / H); else this.drehe(-dx * .005, dy * .004); }
      zeiger.set(e.pointerId, [e.clientX, e.clientY]);
      if (zeiger.size === 2) { const s = spanne(), q = [...zeiger.values()]; this.naeher(abstand / Math.max(20, s), this.punkt((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2)); abstand = s; }
      this.ruhe = 0;
    });
    const los = (e: PointerEvent) => { zeiger.delete(e.pointerId); }; hoere("pointerup", los); hoere("pointercancel", los);
    // Mausrad erst nach einem Klick ins Bild: Sonst hinge die Seite beim Blättern fest
    hoere("wheel", e => { if (document.activeElement !== c && !e.ctrlKey && !document.fullscreenElement) return; e.preventDefault(); this.naeher(Math.exp(e.deltaY * .0011), this.punkt(e.clientX, e.clientY)); }, { passive: false });
    hoere("dblclick", () => this.zurueck());
    hoere("keydown", e => {
      const f: Record<string, () => void> = { ArrowLeft: () => this.drehe(-.1, 0), ArrowRight: () => this.drehe(.1, 0), ArrowUp: () => this.drehe(0, .07), ArrowDown: () => this.drehe(0, -.07), "+": () => this.naeher(.85), "-": () => this.naeher(1.18), "0": () => this.zurueck() };
      if (f[e.key]) { e.preventDefault(); f[e.key](); }
    });
    const verloren = (e: Event) => { e.preventDefault(); this.onVerloren?.(); }; c.addEventListener("webglcontextlost", verloren); this.weg.push(() => c.removeEventListener("webglcontextlost", verloren));
  }
  /** Bildpunkt → Abstand von der Bildmitte in Bildhöhen */
  private punkt(x: number, y: number) { const r = this.leinwand.getBoundingClientRect(); return new THREE.Vector2((x - r.left - r.width / 2) / r.height, -(y - r.top - r.height / 2) / r.height); }
  private drehe(w: number, n: number) { this.ruhe = 0; const g = this.grenzen; this.winkel = g.winkel >= 3 ? this.winkel + w : klemm(this.winkel + w, -g.winkel, g.winkel); this.neigung = klemm(this.neigung + n, -1.4, 1.4); }
  private schiebe(x: number, y: number) { this.schub.set(klemm(this.schub.x + x * this.zoom, -.9, .9), klemm(this.schub.y + y * this.zoom, -.6, .6)); }
  /** Heran oder weg; der Punkt unter der Maus bleibt, wo er ist */
  naeher(f: number, p?: THREE.Vector2) { const alt = this.zoom; this.zoom = klemm(this.zoom * f, .14, 1.35); this.ruhe = 0; if (p) this.schub.addScaledVector(p, alt - this.zoom); if (this.zoom >= 1) this.schub.multiplyScalar(.6); this.schiebe(0, 0); }
  zurueck() { this.zoom = 1; this.neigung = 0; this.winkel = 0; this.schub.set(0, 0); }

  groesse() {
    const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return;
    const px = Math.min(window.devicePixelRatio || 1, [1, 1.25, 1.6][this.opt.guete]) * this.px, b = Math.round(w * px), hh = Math.round(h * px);
    if (b === this.b && hh === this.h) return;
    this.b = b; this.h = hh; this.renderer.setPixelRatio(1); this.renderer.setSize(b, hh, false); this.bild.groesse(b, hh); this.kamera.aspect = w / h; this.himmel.eigen.uBreit.value = w / h;
  }
  get breit() { return this.kamera.aspect; }

  /**
   * Alle Shader übersetzen, bevor das erste Bild erscheint: Ein Probeschritt meldet sie nur an, der Browser übersetzt sie
   * nebenher. Ohne das stünde die Seite beim ersten Besuch sekundenlang still.
   */
  async vorbereiten() {
    const r = this.renderer, zeichne = r.render; this.leinwand.style.visibility = this.schicht.style.visibility = "hidden";
    r.render = (s, c) => { r.compile(s, c); };
    try { this.schritt(0, true); } finally { r.render = zeichne; }
    await new Promise<void>(fertig => {
      const schau = () => { if (this.beendet || r.getContext().isContextLost() || (r.info.programs as unknown as { isReady(): boolean }[]).every(p => p.isReady())) fertig(); else setTimeout(schau, 40); };
      schau();
    });
    if (this.beendet) return;
    this.neu = true; this.himmel.vergiss(); this.vergiss(); this.schritt(0); this.zeiten = [];
    if (r.getContext().isContextLost()) throw new Error("WebGL-Kontext beim Vorbereiten verloren");
    this.leinwand.style.visibility = this.schicht.style.visibility = "";
  }
  /** Gerechnete Texturen beim nächsten Schritt neu füllen */
  protected vergiss(): void {}

  schritt(dtRoh: number, probe = false) {
    if (!this.b || this.beendet) return;
    const dt = Math.min(dtRoh, .1), u = this.u, r = this.renderer, erst = this.neu; this.bildNr++; if (!probe) this.miss(dtRoh);
    u.uZeit.value += dt; this.ruhe += dt; this.himmel.rechne(r); this.bewege(dt); this.neu = false;
    // Kamera
    const e = this.regie(), k = this.k, z = erst ? 1e-6 : .38, g = this.grenzen;
    k.ziel.lerp(e.ziel, 1 - Math.exp(-dt / z)); if (erst) k.ziel.copy(e.ziel); const f = (a: number, b: number, t = z) => erst ? b : zieh(a, b, dt, t);
    k.sicht = f(k.sicht, e.sicht * this.zoom); k.winkel = f(k.winkel, e.winkel + this.winkel, .14); k.neigung = f(k.neigung, klemm(e.neigung + this.neigung, g.unten, g.oben), .14);
    const c = this.kamera, S = k.sicht, d = S / 2 / Math.tan(c.fov * Math.PI / 360), n = k.neigung;
    this.v.set(Math.sin(k.winkel) * Math.cos(n), Math.sin(n), Math.cos(k.winkel) * Math.cos(n)); this.v2.copy(k.ziel);
    const rechts = new THREE.Vector3(Math.cos(k.winkel), 0, -Math.sin(k.winkel)), hoch = new THREE.Vector3().crossVectors(this.v, rechts), voll = e.sicht;
    this.v2.addScaledVector(rechts, this.schub.x * voll).addScaledVector(hoch, this.schub.y * voll);
    if (this.erschuetterung > .001) { this.erschuetterung *= Math.exp(-dt * 2.4); if (!this.wenig) this.v2.addScaledVector(hoch, Math.sin(u.uZeit.value * 47) * this.erschuetterung * S * .006).addScaledVector(rechts, Math.sin(u.uZeit.value * 39) * this.erschuetterung * S * .005); }
    c.position.copy(this.v2).addScaledVector(this.v, d); c.up.set(0, 1, 0); c.lookAt(this.v2); c.near = Math.max(.05, d * .08); c.far = d * 3 + 60; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.himmel.eigen.uDreh.value = -Math.PI / 2 - k.winkel * .5;
    // Bild
    const B = this.bild, rauch = this.rauch, mit = probe || !!rauch && rauch.anzahl > 0; B.film.uZeit.value = u.uZeit.value;
    r.setRenderTarget(B.roh); r.render(this.szene, c);
    if (rauch && mit) { rauch.ordne(c, B.roh.depthTexture!, B.rauch.width, B.rauch.height); r.setRenderTarget(B.rauch); r.render(rauch.szene, c); }
    B.zeige(mit);
    this.schicht.toggleAttribute("data-nacht", u.uNacht.value > .5); this.belegt = []; this.beschrifte(); for (const s of this.schilder.values()) if (s.bild !== this.bildNr) s.el.hidden = true;
  }

  // ---------- Schilder ----------
  /** Schrift an einem Ort im Raum. Schilder mit Stiel weichen einander nach oben aus. */
  protected schild(id: string, text: string, ort: THREE.Vector3, o: SchildOpt = {}) {
    const p = this.v2.copy(ort).project(this.kamera), W = this.box.clientWidth, H = this.box.clientHeight; if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return;
    let s = this.schilder.get(id); if (!s) { const el = document.createElement("span"); el.appendChild(document.createElement("b")); this.schicht.appendChild(el); s = { el, text: "", b: 0, h: 0, bild: 0 }; this.schilder.set(id, s); }
    const art = "bb-schild " + (o.art ?? ""); if (s.el.className !== art) s.el.className = art; s.el.hidden = false; s.bild = this.bildNr;
    if (s.text !== text) { s.text = text; s.el.firstElementChild!.textContent = text; s.b = 0; } if (s.el.title !== (o.titel ?? "")) s.el.title = o.titel ?? "";
    if (!s.b) { s.b = (s.el.firstElementChild as HTMLElement).offsetWidth; s.h = (s.el.firstElementChild as HTMLElement).offsetHeight; }
    const x = (p.x * .5 + .5) * W, y = (.5 - p.y * .5) * H, mx = klemm(x, s.b / 2 + 4, W - s.b / 2 - 4); let stiel = o.stiel ?? 0;
    const frei = (t: number) => { const a = mx - s!.b / 2 - 3, b = mx + s!.b / 2 + 3, m = y - t - (t ? s!.h : s!.h / 2), u = m + s!.h + 2; return !this.belegt.some(q => a < q[2] && b > q[0] && m < q[3] && u > q[1]); };
    for (let i = 0; i < 6 && !frei(stiel); i++) stiel += (stiel ? 0 : 4) + s.h * .6;
    if (y - stiel - s.h < 2) stiel = Math.max(0, y - s.h - 2);
    const oben = y - stiel - (stiel ? s.h : s.h / 2); this.belegt.push([mx - s.b / 2, oben, mx + s.b / 2, oben + s.h]);
    s.el.style.transform = `translate(${mx.toFixed(1)}px, ${oben.toFixed(1)}px)`; s.el.style.setProperty("--stiel", `${stiel.toFixed(0)}px`); s.el.style.setProperty("--versatz", `${(x - mx).toFixed(0)}px`);
  }

  // ---------- Tempo ----------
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
    this.beendet = true; for (const w of this.weg) w(); this.himmel.entsorge(); this.bild.entsorge(); this.rauch?.entsorge(); (this.u.uRausch.value as THREE.Texture).dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.leinwand.remove(); this.schicht.remove();
  }
}
