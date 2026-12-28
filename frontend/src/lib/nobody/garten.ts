/**
 * Der Nachtgarten auf dem Beamer: three.js mit eigenen Shadern (shader.ts) und Nachbearbeitung.
 *
 * Alle Würmer teilen sich einen Renderer und eine Szene: Je Wurm werden nur die Werte getauscht, das Bild wird
 * gerechnet und in dessen 2D-Leinwand kopiert. So reicht ein WebGL-Kontext auch für sechs Würmer.
 * Wird es zu langsam, sinkt die Güte von selbst; `?guete=0` bis `?guete=3` legt sie fest.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { wenigerBewegung } from "@/lib/bausteine/bewegung";
import { GLIEDER, GOLD_DAUER, SCHMERZ_DAUER, SPUR, type Koerper } from "./koerper";
import { BODEN, FILM, HALM, HOF, SPORE, SPUR_SHADER, WURM } from "./shader";

/** Pixel je CSS-Pixel, Anteil der Halme, Leuchten */
const GUETE = [
  { pixel: 0.6, halme: 0.25, leuchten: false },
  { pixel: 0.8, halme: 0.5, leuchten: true },
  { pixel: 1, halme: 0.8, leuchten: true },
  { pixel: 1.5, halme: 1, leuchten: true },
] as const;
const HALME = 9000, SPOREN = 260;
/** langsamer als das (ms je Bild, im Mittel) heißt: eine Stufe herunter. Bildschirme mit 30 Hz (33 ms) sind keine Überlast. */
const ZU_LANGSAM = 42;

export type Ansicht = { koerper: Koerper; leinwand: HTMLCanvasElement };

export class Garten {
  private renderer: THREE.WebGLRenderer;
  private szene = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(32, 4 / 3, 1, 90);
  private composer: EffectComposer;
  private leuchten: UnrealBloomPass;
  private film: ShaderPass;
  private halme: THREE.InstancedBufferGeometry;
  private spur = new THREE.BufferGeometry();
  private auge = new THREE.Group();
  private pupille: THREE.Mesh;
  private kern: THREE.Mesh;
  private ansichten = new Set<Ansicht>();
  private fest: number | null = null;
  guete = 3;
  private nr = 0; private vorher = 0; private mittel = 16; private bilder = 0; private breite = 0; private hoehe = 0;
  private u = {
    uZeit: { value: 0 }, uKraft: { value: 0 }, uZug: { value: 99 }, uRuhig: { value: 1 }, uSkala: { value: 1 }, uGroesse: { value: 5 },
    uWurm: { value: new THREE.Vector2() }, uKurs: { value: new THREE.Vector2(1, 0) }, uLicht: { value: new THREE.Vector2() },
    uGlieder: { value: Array.from({ length: GLIEDER }, () => new THREE.Vector3()) },
  };

  constructor(private beiAusfall: () => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.renderer.domElement.addEventListener("webglcontextlost", this.ausfall);
    const g = Number(new URLSearchParams(location.search).get("guete") ?? NaN);
    if (g >= 0 && g <= 3) this.fest = this.guete = Math.floor(g);
    this.u.uRuhig.value = wenigerBewegung() ? 0 : 1;

    this.szene.background = new THREE.Color(0x020607);
    this.kamera.position.set(0, 34, 25);
    this.kamera.lookAt(0, 0, 0.9);

    const stoff = (s: { vertex: string; fragment: string }, mehr: THREE.ShaderMaterialParameters = {}) =>
      new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: s.vertex, fragmentShader: s.fragment, ...mehr });
    const dazu = <T extends THREE.Object3D>(o: T) => { o.frustumCulled = false; this.szene.add(o); return o; };
    const hell = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

    dazu(new THREE.Mesh(new THREE.CircleGeometry(34, 64).rotateX(-Math.PI / 2), stoff(BODEN)));

    // Halme: auf der Wiese kurz, am Rand ein Dickicht. Es ist die Wand, an der sich der Wurm stößt.
    this.halme = new THREE.InstancedBufferGeometry();
    this.halme.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0.4, 0, 1, 0.4, 0, -1, 0.75, 0, 1, 0.75, 0, 0, 1, 0], 3));
    this.halme.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
    const ort = new Float32Array(HALME * 4);
    for (let i = 0; i < HALME; i++) {
      const wand = i % 2 === 0, w = Math.random() * Math.PI * 2;
      const r = wand ? 12.5 + 3.4 * Math.random() ** 1.6 : 12.3 * Math.sqrt(Math.random());
      ort.set([r * Math.cos(w), r * Math.sin(w), wand ? 0.9 + Math.random() * 1.3 : 0.22 + 0.5 * Math.random() ** 2, Math.random()], i * 4);
    }
    this.halme.setAttribute("aOrt", new THREE.InstancedBufferAttribute(ort, 4));
    dazu(new THREE.Mesh(this.halme, stoff(HALM, { side: THREE.DoubleSide })));

    // Schlauch: x = Ort entlang des Körpers, y = Winkel; die Form rechnet der Shader
    const schlauch = new THREE.PlaneGeometry(1, Math.PI * 2, 110, 20).translate(0.5, Math.PI, 0);
    dazu(new THREE.Mesh(schlauch, stoff(WURM, { side: THREE.DoubleSide })));
    const weiss = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.56, 0.5) }));
    this.pupille = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 12), new THREE.MeshBasicMaterial({ color: 0x03100e }));
    const glanz = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.35, 1.25) }));
    glanz.position.set(-0.1, 0.42, 0.04);
    this.auge.add(weiss, this.pupille, glanz);
    dazu(this.auge);

    this.kern = dazu(new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })));
    dazu(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), stoff(HOF, { ...hell, depthTest: false })));

    const sporen = new THREE.BufferGeometry();
    const orte = new Float32Array(SPOREN * 3), zufall = new Float32Array(SPOREN * 4).map(() => Math.random());
    for (let i = 0; i < SPOREN; i++) { const r = 14 * Math.sqrt(Math.random()), w = Math.random() * 7; orte.set([r * Math.cos(w), 0.5 + 3.5 * Math.random(), r * Math.sin(w)], i * 3); }
    sporen.setAttribute("position", new THREE.BufferAttribute(orte, 3));
    sporen.setAttribute("aZufall", new THREE.BufferAttribute(zufall, 4));
    dazu(new THREE.Points(sporen, stoff(SPORE, hell)));
    this.spur.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPUR * 3), 3));
    this.spur.setAttribute("aAlter", new THREE.BufferAttribute(new Float32Array(SPUR), 1));
    dazu(new THREE.Points(this.spur, stoff(SPUR_SHADER, hell)));

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.leuchten = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.65, 0.8);
    this.film = new ShaderPass(new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null }, uZeit: { value: 0 }, uGold: { value: 1 }, uSchmerz: { value: 1 }, uNebel: { value: 0 },
        uSeite: { value: 4 / 3 }, uRuhig: { value: this.u.uRuhig.value }, uOrt: { value: new THREE.Vector2(0.5, 0.5) },
      },
      vertexShader: FILM.vertex, fragmentShader: FILM.fragment,
    }));
    this.composer.addPass(new RenderPass(this.szene, this.kamera));
    this.composer.addPass(this.leuchten);
    this.composer.addPass(this.film);
    this.composer.addPass(new OutputPass());
    this.stelleGuete();
  }

  private ausfall = (e: Event) => { e.preventDefault(); this.beiAusfall(); };

  private stelleGuete() {
    const g = GUETE[this.guete];
    this.halme.instanceCount = Math.round(HALME * g.halme);
    this.leuchten.enabled = g.leuchten;
  }

  dazu(a: Ansicht) { this.ansichten.add(a); if (!this.nr) { this.vorher = performance.now(); this.nr = requestAnimationFrame(this.schleife); } }
  weg(a: Ansicht) { this.ansichten.delete(a); if (!this.ansichten.size) { cancelAnimationFrame(this.nr); this.nr = 0; } }

  private schleife = (jetzt: number) => {
    this.nr = requestAnimationFrame(this.schleife);
    const ms = jetzt - this.vorher;
    this.vorher = jetzt;
    this.bilder++;
    // Ab drei Würmern wechseln sie sich ab: jeder bekommt jedes zweite Bild.
    let i = 0;
    for (const a of this.ansichten) {
      a.koerper.tick(Math.min(0.1, ms / 1000));
      if (this.ansichten.size < 3 || (i++ + this.bilder) % 2 === 0) this.zeichne(a);
    }
    if (ms < 250) this.mittel += (ms - this.mittel) * 0.04;
    if (this.fest === null && this.bilder > 90 && this.mittel > ZU_LANGSAM && this.guete > 0) {
      this.guete--; this.bilder = 0; this.mittel = 16;
      this.stelleGuete();
    }
  };

  /** Millisekunden je Bild im gleitenden Mittel */
  get takt() { return this.mittel; }

  zeichne({ koerper: k, leinwand: c }: Ansicht) {
    const ziel = c.getContext("2d");
    if (!ziel) return;
    const p = Math.min(GUETE[this.guete].pixel, (window.devicePixelRatio || 1) * 1.25);
    const w = Math.max(160, Math.round((c.clientWidth || 480) * p)), h = Math.round(w * 0.75);
    if (w !== this.breite || h !== this.hoehe) {
      this.breite = w; this.hoehe = h;
      this.renderer.setSize(w, h, false);
      this.composer.setSize(w, h);
      this.u.uSkala.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(this.kamera.fov) / 2));
    }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }

    const u = this.u, kurs = (k.k * Math.PI) / 180, vx = Math.cos(kurs), vz = -Math.sin(kurs);
    u.uZeit.value = k.zeit; u.uKraft.value = k.kraft; u.uZug.value = k.zug;
    u.uWurm.value.set(k.x, -k.y); u.uKurs.value.set(vx, vz); u.uLicht.value.set(k.lx, -k.ly);
    k.glieder.forEach((g, i) => u.uGlieder.value[i].set(g.x, 0, -g.y));

    // Das Auge blickt zum Licht, wenn es im Blickfeld liegt, sonst geradeaus; ab und zu blinzelt es.
    const lx = k.lx - k.x, lz = -k.ly + k.y, ld = Math.hypot(lx, lz) || 1, sieht = (lx * vx + lz * vz) / ld > 0.5 && k.kraft > 0.5;
    const bx = sieht ? lx / ld : vx, bz = sieht ? lz / ld : vz;
    this.auge.position.set(k.x - vx * 0.4, 0.7, -k.y - vz * 0.4);
    this.pupille.position.set(bx * 0.15, 0.22, bz * 0.15 + 0.05);
    const lid = k.zeit % 4.3;
    this.auge.scale.set(1, 1, lid < 0.18 ? 0.15 : 1);
    this.kern.position.set(k.lx, 1.1 + 0.12 * Math.sin(k.zeit * 1.6), -k.ly);
    this.kern.scale.setScalar(Math.max(0.001, k.kraft));
    (this.kern.material as THREE.MeshBasicMaterial).color.setRGB(3.4, 2.3, 0.95);

    const orte = this.spur.getAttribute("position") as THREE.BufferAttribute, alter = this.spur.getAttribute("aAlter") as THREE.BufferAttribute;
    k.spur.forEach((s, i) => { orte.setXYZ(i, s.x, 0.04, -s.y); alter.setX(i, s.alter); });
    this.spur.setDrawRange(0, k.spur.length);
    orte.needsUpdate = alter.needsUpdate = true;

    const f = this.film.uniforms, ort = new THREE.Vector3(k.x, 0.4, -k.y).project(this.kamera);
    f.uZeit.value = k.zeit; f.uNebel.value = k.nebel;
    f.uGold.value = Math.min(1, k.gold / GOLD_DAUER); f.uSchmerz.value = Math.min(1, k.schmerz / SCHMERZ_DAUER);
    f.uOrt.value.set(ort.x / 2 + 0.5, ort.y / 2 + 0.5);
    this.composer.render();
    ziel.drawImage(this.renderer.domElement, 0, 0);
  }

  beende() {
    cancelAnimationFrame(this.nr);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.ausfall);
    this.szene.traverse(o => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material) (m.material as THREE.Material).dispose();
    });
    for (const p of this.composer.passes) p.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

let geteilt: Garten | null = null, nutzer = 0;
const ausfaelle = new Set<() => void>();

/** Der gemeinsame Garten, oder null ohne WebGL 2. Zu jedem Erfolg gehört ein `gibGartenZurueck`. */
export function holeGarten(beiAusfall: () => void): Garten | null {
  try {
    geteilt ??= new Garten(() => { for (const f of [...ausfaelle]) f(); });
  } catch { return null; }
  nutzer++;
  ausfaelle.add(beiAusfall);
  return geteilt;
}
export function gibGartenZurueck(beiAusfall: () => void) {
  ausfaelle.delete(beiAusfall);
  if (--nutzer === 0) { geteilt?.beende(); geteilt = null; }
}
