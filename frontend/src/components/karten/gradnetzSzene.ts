/**
 * Der Globus zum Reiter »Gradnetz« — die three.js-Szene.
 *
 * Die Erde steht fest im Raum, gedreht wird die Kamera. So liegen Linien, Punkte,
 * Schilder und Schattengrenze immer im selben Koordinatensystem (lib/karten/gradnetz.ts).
 * Beim Tagesablauf läuft die Kamera mit der Sonne mit: Der Schatten bleibt im Bild
 * stehen, und die Erde dreht sich darunter nach Osten.
 * Schilder sind HTML über der Zeichenfläche; überdecken sie sich, gewinnt das wichtigere.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import {
  breiteText, ERDTEILE, FAERBUNGEN, FARBEN, FLAECHEN_SCHILDER, laengeText, LINIEN, normLaenge, ortText, POLARKREIS, sonnenOrt, STAEDTE,
  START_BLICK, verdeckt, WENDEKREIS, zuOrt, zuVektor, type GradnetzStand, type Ort, type Vec,
} from "@/lib/karten/gradnetz";
import { KLIMA_BILD, klimaVon, pixelBei, type Klima, type KlimaStufe } from "@/lib/karten/koeppen";

const ABSTAND = 4;
const LINIE_R = 1.003;
const EIGENE_FARBE = "#2dd4bf";
const NETZ_FARBE = "#e2e8f0";
/** Stunden je Sekunde beim Tagesablauf */
const TEMPO = 2;

type Marke = {
  el: HTMLElement; text: HTMLElement;
  ort: (blick: Ort) => Vec;
  punkt: boolean; breit: number; hoch: number;
};

export type SzeneMeldungen = {
  onZeiger: (o: Ort | null) => void;
  onKlick: (o: Ort) => void;
  onUhrzeit: (mez: number) => void;
};

const erdMaterial = (tag: THREE.Texture, nacht: THREE.Texture) => {
  const farbe = (f: string) => ({ value: new THREE.Color(f) });
  return new THREE.ShaderMaterial({
    uniforms: {
      tag: { value: tag }, nacht: { value: nacht }, klima: { value: null as THREE.Texture | null }, modus: { value: 0 }, sonne: { value: new THREE.Vector3(1, 0, 0) },
      wende: { value: Math.sin((WENDEKREIS * Math.PI) / 180) }, polar: { value: Math.sin((POLARKREIS * Math.PI) / 180) },
      nord: farbe(FARBEN.nord), sued: farbe(FARBEN.sued), west: farbe(FARBEN.west), ost: farbe(FARBEN.ost),
      tropen: farbe(FARBEN.tropen), gemaessigt: farbe(FARBEN.gemaessigt), polarF: farbe(FARBEN.polar),
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vOrt;
      void main() { vUv = uv; vOrt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tag; uniform sampler2D nacht; uniform sampler2D klima; uniform int modus; uniform vec3 sonne;
      uniform float wende; uniform float polar;
      uniform vec3 nord; uniform vec3 sued; uniform vec3 west; uniform vec3 ost;
      uniform vec3 tropen; uniform vec3 gemaessigt; uniform vec3 polarF;
      varying vec2 vUv; varying vec3 vOrt;
      void main() {
        vec3 n = normalize(vOrt);
        vec3 c = texture2D(tag, vUv).rgb;
        if (modus == 4) {
          vec3 dunkel = c * vec3(0.05, 0.07, 0.14) + texture2D(nacht, vUv).rgb * 0.8;
          c = mix(dunkel, c, smoothstep(-0.025, 0.025, dot(n, sonne)));
        } else if (modus == 5) {
          // Meer hat Deckkraft 0 und Farbe 0, die Farbe ist also schon mit der Deckkraft malgenommen
          vec4 k = texture2D(klima, vUv);
          c = c * (1.0 - 0.85 * k.a) + k.rgb * 0.85 * (0.75 + 0.6 * dot(c, vec3(0.3, 0.59, 0.11)));
        } else if (modus > 0) {
          float b = abs(n.y);
          vec3 f = modus == 1 ? (n.y > 0.0 ? nord : sued)
            : modus == 2 ? (n.z < 0.0 ? ost : west)
            : (b < wende ? tropen : b < polar ? gemaessigt : polarF);
          // Helligkeit der Erde durchscheinen lassen, damit die Küsten erkennbar bleiben
          float h = dot(c, vec3(0.3, 0.59, 0.11));
          c = mix(c, f * (0.55 + 1.3 * h), 0.62);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
};

const saumMaterial = () => new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec3 vN; varying vec3 vP;
    void main() { vN = normalize(position); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec3 vN; varying vec3 vP;
    void main() {
      float a = pow(clamp(-dot(normalize(cameraPosition - vP), vN) * 2.6, 0.0, 1.0), 2.0);
      gl_FragColor = vec4(vec3(0.25, 0.6, 1.0) * a, a);
    }`,
  side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});

/** Stützpunkte eines Breiten- oder Längenkreises als Streckenpaare */
function strecken(art: "breite" | "laenge", grad: number): number[] {
  const p: number[] = [];
  const an = (i: number) => (art === "breite" ? zuVektor(grad, i, LINIE_R) : zuVektor(i, grad, LINIE_R));
  const [von, bis] = art === "breite" ? [-180, 180] : [-90, 90];
  for (let i = von; i < bis; i += 2) p.push(...an(i), ...an(i + 2));
  return p;
}

export class GradnetzSzene {
  private renderer: THREE.WebGLRenderer;
  private szene = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(40, 1, 0.05, 50);
  private steuerung: OrbitControls;
  private erde: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private linien = new THREE.Group();
  private achse: LineSegments2;
  private marken: Marke[] = [];
  private stand: GradnetzStand | null = null;
  private punkte: Ort[] = [];
  private klima: { nummern: Uint8Array; b: number; h: number; stufe: KlimaStufe | null } | null = null;
  private klimaLaedt = false;
  private laeuft = false;
  private uhrzeit = 12;
  private flug: { von: THREE.Spherical; nach: THREE.Spherical; t: number } | null = null;
  private bild = 0;
  private zuletzt = performance.now();
  private gemeldet = 0;
  private neu = true;
  private beobachter: ResizeObserver;
  private unten: { x: number; y: number; id: number } | null = null;
  private ab = new AbortController();

  constructor(private flaeche: HTMLCanvasElement, private schilder: HTMLElement, private melde: SzeneMeldungen) {
    this.renderer = new THREE.WebGLRenderer({ canvas: flaeche, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const lader = new THREE.TextureLoader();
    const lade = (name: string) => {
      const t = lader.load(`/sonnensystem/texturen/${name}.webp`, () => { this.neu = true; });
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    this.erde = new THREE.Mesh(new THREE.SphereGeometry(1, 180, 90), erdMaterial(lade("erde"), lade("erde-nacht")));
    const saum = new THREE.Mesh(new THREE.SphereGeometry(1.07, 96, 48), saumMaterial());
    this.achse = this.linie([0, 1, 0, 0, 1.2, 0, 0, -1, 0, 0, -1.2, 0], "#ffffff", 3);
    this.szene.add(this.erde, saum, this.linien, this.achse);

    this.steuerung = new OrbitControls(this.kamera, flaeche);
    Object.assign(this.steuerung, { enablePan: false, enableDamping: true, minDistance: 1.6, maxDistance: 6, rotateSpeed: 0.6, autoRotateSpeed: 0.8 });
    this.steuerung.addEventListener("change", () => { this.neu = true; });
    this.steuerung.addEventListener("start", () => { this.flug = null; });
    this.kamera.position.set(...zuVektor(START_BLICK.breite, START_BLICK.laenge, ABSTAND));

    const opt = { signal: this.ab.signal };
    flaeche.addEventListener("pointermove", (e) => melde.onZeiger(this.treffer(e)), opt);
    flaeche.addEventListener("pointerleave", () => melde.onZeiger(null), opt);
    // Zweiter Finger = Zoomen, kein Tippen
    flaeche.addEventListener("pointerdown", (e) => { this.unten = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; }, opt);
    flaeche.addEventListener("pointerup", (e) => {
      const u = this.unten;
      this.unten = null;
      if (!u || u.id !== e.pointerId || Math.hypot(e.clientX - u.x, e.clientY - u.y) > 6) return;
      const o = this.treffer(e);
      if (o) { melde.onZeiger(o); melde.onKlick(o); }
    }, opt);

    this.beobachter = new ResizeObserver(() => this.groesse());
    this.beobachter.observe(flaeche.parentElement!);
    this.groesse();
    this.bild = requestAnimationFrame(this.schleife);
  }

  /** Einstellungen übernehmen; während der Tag abläuft, führt die Szene die Uhr. */
  setze(stand: GradnetzStand, punkte: Ort[]) {
    this.stand = stand;
    this.punkte = punkte;
    if (!this.laeuft) this.uhrzeit = stand.uhrzeit;
    this.erde.material.uniforms.modus.value = FAERBUNGEN.findIndex((f) => f.id === stand.faerbung);
    this.achse.visible = stand.pole;
    if (stand.faerbung === "koeppen") this.zeigeKlima();
    this.setzeSonne();
    this.baueLinien();
    this.baueSchilder();
    this.neu = true;
  }

  /** Klima nach Köppen-Geiger an diesem Ort; null auf Wasser oder solange das Bild lädt */
  klimaBei(o: Ort, stufe: KlimaStufe): Klima | null {
    const k = this.klima;
    return k && klimaVon(k.nummern[pixelBei(o.breite, o.laenge, k.b, k.h)], stufe);
  }

  drehen(an: boolean) { this.steuerung.autoRotate = an; }

  tagAblaufen(an: boolean) {
    if (this.laeuft && !an) this.melde.onUhrzeit(this.uhrzeit);
    this.laeuft = an;
  }

  /** Kamera über diesen Ort schwenken, im Ausgangsabstand */
  blicke(o: Ort) {
    const von = new THREE.Spherical().setFromVector3(this.kamera.position);
    const nach = new THREE.Spherical().setFromVector3(new THREE.Vector3(...zuVektor(o.breite, o.laenge, ABSTAND)));
    // auf dem kurzen Weg
    nach.theta = von.theta + THREE.MathUtils.euclideanModulo(nach.theta - von.theta + Math.PI, 2 * Math.PI) - Math.PI;
    this.flug = { von, nach, t: 0 };
  }

  entsorge() {
    cancelAnimationFrame(this.bild);
    this.ab.abort();
    this.beobachter.disconnect();
    this.steuerung.dispose();
    this.szene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
    this.erde.material.uniforms.tag.value.dispose();
    this.erde.material.uniforms.nacht.value.dispose();
    this.erde.material.uniforms.klima.value?.dispose();
    this.schilder.replaceChildren();
    this.renderer.dispose();
  }

  // ---------- innen ----------
  /** Klimabild erst laden, wenn es gebraucht wird, und für die gewählte Stufe einfärben */
  private zeigeKlima() {
    const stufe = this.stand!.klimaStufe;
    if (!this.klima) {
      if (this.klimaLaedt) return;
      this.klimaLaedt = true;
      const bild = new Image();
      bild.onload = () => {
        if (this.ab.signal.aborted) return;
        const c = document.createElement("canvas");
        const b = (c.width = bild.naturalWidth), h = (c.height = bild.naturalHeight);
        const g = c.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(bild, 0, 0);
        const roh = g.getImageData(0, 0, b, h).data, nummern = new Uint8Array(b * h);
        for (let i = 0; i < nummern.length; i++) nummern[i] = roh[i * 4];
        this.klima = { nummern, b, h, stufe: null };
        this.zeigeKlima();
        this.neu = true;
      };
      bild.onerror = () => { this.klimaLaedt = false; console.error("Gradnetz: Klimabild fehlt", KLIMA_BILD); };
      bild.src = KLIMA_BILD;
      return;
    }
    const k = this.klima;
    if (k.stufe === stufe) return;
    k.stufe = stufe;
    const farben = Array.from({ length: 31 }, (_, n) => (klimaVon(n, stufe)?.farbe.match(/\d+/g) ?? [0, 0, 0]).map(Number));
    // Texturen beginnen unten: Zeile 0 ist der Südpol
    const pixel = new Uint8Array(k.b * k.h * 4);
    for (let y = 0; y < k.h; y++) for (let x = 0; x < k.b; x++) {
      const n = k.nummern[(k.h - 1 - y) * k.b + x];
      if (n) { const o = (y * k.b + x) * 4, f = farben[n]; pixel[o] = f[0]; pixel[o + 1] = f[1]; pixel[o + 2] = f[2]; pixel[o + 3] = 255; }
    }
    const t = new THREE.DataTexture(pixel, k.b, k.h);
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    this.erde.material.uniforms.klima.value?.dispose();
    this.erde.material.uniforms.klima.value = t;
  }

  private groesse() {
    const { clientWidth: b, clientHeight: h } = this.flaeche.parentElement!;
    if (!b || !h) return;
    this.renderer.setSize(b, h, false);
    this.kamera.aspect = b / h;
    // Die Kugel passt auch in schmale Flächen: 40° gelten für die kürzere Seite
    const halb = Math.tan((20 * Math.PI) / 180);
    this.kamera.fov = (2 * Math.atan(b < h ? (halb * h) / b : halb) * 180) / Math.PI;
    this.kamera.updateProjectionMatrix();
    this.neu = true;
  }

  private treffer(e: PointerEvent): Ort | null {
    const r = this.flaeche.getBoundingClientRect();
    const strahl = new THREE.Raycaster();
    strahl.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.kamera);
    const p = strahl.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1), new THREE.Vector3());
    return p && zuOrt([p.x, p.y, p.z]);
  }

  private linie(punkte: number[], farbe: string, breite: number, deckkraft = 1): LineSegments2 {
    const g = new LineSegmentsGeometry().setPositions(punkte);
    return new LineSegments2(g, new LineMaterial({ color: farbe, linewidth: breite, transparent: deckkraft < 1, opacity: deckkraft }));
  }

  private baueLinien() {
    const s = this.stand!;
    for (const l of [...this.linien.children] as LineSegments2[]) { this.linien.remove(l); l.geometry.dispose(); l.material.dispose(); }
    const netz: number[] = [];
    if (s.breitenkreise) for (let b = -90 + s.abstand; b < 90; b += s.abstand) netz.push(...strecken("breite", b));
    if (s.laengenkreise) for (let l = -180; l < 180; l += s.abstand) netz.push(...strecken("laenge", l));
    if (netz.length) this.linien.add(this.linie(netz, NETZ_FARBE, 1.2, 0.6));
    // Besondere und eigene Linien liegen auf dem Netz: später zeichnen, ohne Tiefenstreit
    const oben = (art: "breite" | "laenge", grad: number, farbe: string) => {
      const l = this.linie(strecken(art, grad), farbe, 3.5);
      l.scale.setScalar(1.001);
      this.linien.add(l);
    };
    for (const l of LINIEN) if (s.linien.includes(l.id)) oben(l.art, l.grad, l.farbe);
    if (s.eigeneBreiteAn) oben("breite", s.eigeneBreite, EIGENE_FARBE);
    if (s.eigeneLaengeAn) oben("laenge", s.eigeneLaenge, EIGENE_FARBE);
  }

  /** Reihenfolge = Vorrang, wenn sich Schilder überdecken */
  private baueSchilder() {
    const s = this.stand!;
    this.schilder.replaceChildren();
    this.marken = [];
    const fest = (o: Ort, r = 1.01) => { const v = zuVektor(o.breite, o.laenge, r); return () => v; };
    if (s.faerbung === "tagnacht") {
      this.marke("Sonne senkrecht", () => { const o = sonnenOrt(s.tag, this.uhrzeit); return zuVektor(o.breite, o.laenge, 1.01); }, "#fde047", 13, s.beschriftung, 16);
    }
    for (const p of this.punkte) this.marke(ortText(p), fest(p), "#fb7185", 13, true, 11);
    if (s.pole) {
      this.marke("Nordpol", () => [0, 1.27, 0], "#ffffff", 13, s.beschriftung);
      this.marke("Südpol", () => [0, -1.27, 0], "#ffffff", 13, s.beschriftung);
    }
    if (s.eigeneBreiteAn) this.breitenSchild(breiteText(s.eigeneBreite), s.eigeneBreite, EIGENE_FARBE, 22);
    if (s.eigeneLaengeAn) this.laengenSchild(laengeText(s.eigeneLaenge), s.eigeneLaenge, EIGENE_FARBE, 14);
    if (s.beschriftung) {
      for (const l of LINIEN) if (s.linien.includes(l.id)) {
        if (l.art === "breite") this.breitenSchild(l.name, l.grad, l.farbe, 22);
        else this.laengenSchild(l.name, l.grad, l.farbe, 14);
      }
      for (const f of FLAECHEN_SCHILDER[s.faerbung] ?? []) this.marke(f.name, fest(f), "#ffffff", 16);
    }
    if (s.staedte) for (const o of STAEDTE) this.marke(o.name, fest(o), "#ffffff", 12, true, 7);
    if (s.erdteile) for (const o of ERDTEILE) this.marke(o.name, fest(o), o.name.includes("Ozean") ? "#bae6fd" : "#fef3c7", 14);
    if (s.beschriftung) {
      if (s.breitenkreise) for (let b = -90 + s.abstand; b < 90; b += s.abstand) this.breitenSchild(breiteText(b), b, NETZ_FARBE, -28, 11);
      if (s.laengenkreise) for (let l = -180; l < 180; l += s.abstand) this.laengenSchild(laengeText(l), l, NETZ_FARBE, -10, 11);
    }
  }

  /** Schild auf einem Breitenkreis, immer `versatz` Grad neben der Bildmitte */
  private breitenSchild(text: string, breite: number, farbe: string, versatz: number, px = 13) {
    this.marke(text, (blick) => zuVektor(breite, blick.laenge + versatz, 1.01), farbe, px);
  }
  private laengenSchild(text: string, laenge: number, farbe: string, versatz: number, px = 13) {
    this.marke(text, (blick) => zuVektor(Math.max(-60, Math.min(60, blick.breite)) + versatz, laenge, 1.01), farbe, px);
  }

  private marke(name: string, ort: Marke["ort"], farbe: string, px: number, mitText = true, punkt = 0) {
    const el = document.createElement("div"), text = document.createElement("span");
    el.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;will-change:transform";
    if (punkt) {
      const p = document.createElement("i");
      p.style.cssText = `position:absolute;width:${punkt}px;height:${punkt}px;left:${-punkt / 2}px;top:${-punkt / 2}px;border-radius:50%;background:${farbe};border:1.5px solid #0f172a`;
      el.append(p);
    }
    text.textContent = name;
    text.style.cssText = `position:absolute;white-space:nowrap;font-weight:700;font-size:${px}px;line-height:1.2;color:${farbe};`
      + "text-shadow:0 0 3px #020617,0 0 3px #020617,0 1px 4px #020617;"
      + (punkt ? `left:${punkt / 2 + 4}px;top:0;transform:translateY(-50%)` : "transform:translate(-50%,-50%)");
    if (!mitText) text.style.display = "none";
    el.append(text);
    this.schilder.append(el);
    this.marken.push({ el, text, ort, punkt: punkt > 0, breit: text.offsetWidth, hoch: text.offsetHeight });
  }

  private setzeSonne() {
    const o = sonnenOrt(this.stand!.tag, this.uhrzeit);
    this.erde.material.uniforms.sonne.value.set(...zuVektor(o.breite, o.laenge));
  }

  private legeSchilder() {
    const { clientWidth: b, clientHeight: h } = this.flaeche;
    const k = this.kamera.position, kam: Vec = [k.x, k.y, k.z], blick = zuOrt(kam);
    const belegt: [number, number, number, number][] = [];
    const v = new THREE.Vector3();
    for (const m of this.marken) {
      const p = m.ort(blick);
      // Schilder auf der Kugel (nicht die Pole) schon kurz vor dem Rand ausblenden, sonst hängen sie ins Leere
      const r = Math.hypot(...p), schraeg = (p[0] * k.x + p[1] * k.y + p[2] * k.z) / (r * k.length());
      const weg = verdeckt(kam, p) || (r < 1.1 && !m.punkt && schraeg < 0.5);
      m.el.style.visibility = weg ? "hidden" : "visible";
      if (weg) continue;
      v.set(...p).project(this.kamera);
      const x = ((v.x + 1) / 2) * b, y = ((1 - v.y) / 2) * h;
      m.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      const x0 = m.punkt ? x : x - m.breit / 2;
      const kasten: [number, number, number, number] = [x0 - 3, y - m.hoch / 2 - 1, x0 + m.breit + (m.punkt ? 14 : 3), y + m.hoch / 2 + 1];
      const frei = !belegt.some((q) => kasten[0] < q[2] && kasten[2] > q[0] && kasten[1] < q[3] && kasten[3] > q[1]);
      m.text.style.visibility = frei ? "inherit" : "hidden";
      if (frei && m.breit) belegt.push(kasten);
    }
  }

  private schleife = (jetzt: number) => {
    this.bild = requestAnimationFrame(this.schleife);
    const dt = Math.min(0.1, Math.max(0, (jetzt - this.zuletzt) / 1000));
    this.zuletzt = jetzt;
    if (this.flug) {
      const f = this.flug;
      f.t = Math.min(1, f.t + dt / 0.9);
      const w = f.t * f.t * (3 - 2 * f.t), misch = THREE.MathUtils.lerp;
      this.kamera.position.setFromSpherical(new THREE.Spherical(misch(f.von.radius, f.nach.radius, w), misch(f.von.phi, f.nach.phi, w), misch(f.von.theta, f.nach.theta, w)));
      if (f.t === 1) this.flug = null;
      this.neu = true;
    }
    if (this.laeuft && this.stand) {
      const stunden = dt * TEMPO;
      this.uhrzeit = (this.uhrzeit + stunden) % 24;
      this.setzeSonne();
      // Kamera wandert mit der Sonne nach Westen
      if (!this.flug) this.kamera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(normLaenge(-15 * stunden)));
      if (jetzt - this.gemeldet > 100) { this.gemeldet = jetzt; this.melde.onUhrzeit(this.uhrzeit); }
      this.neu = true;
    }
    this.steuerung.update(dt);
    if (!this.neu) return;
    this.neu = false;
    this.renderer.render(this.szene, this.kamera);
    this.legeSchilder();
  };
}
