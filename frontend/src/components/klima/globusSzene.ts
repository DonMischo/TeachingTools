/**
 * Der Globus der Klima-Sim (three.js): Eis je Breitengürtel, Maske zum Eingrenzen, Bogen zwischen zwei Orten.
 * Die Kamera dreht sich, die Erde steht still; so passen Orte, Maske und Marken immer zusammen (lib/karten/gradnetz.ts).
 * Gezeichnet wird nur auf Zuruf (`bild(dt)`), den Takt gibt useTakt.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { zuOrt, zuVektor, type Ort } from "@/lib/karten/gradnetz";
import { B as MB, H as MH } from "@/lib/klima/raster";
import { eisAnteilBei } from "@/lib/klima/eisplanet";

const erdMaterial = (tag: THREE.Texture, wolken: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: {
    tag: { value: tag }, wolken: { value: wolken }, eis: { value: null as THREE.Texture | null }, mitEis: { value: 0 },
    maske: { value: null as THREE.Texture | null }, mitMaske: { value: 0 }, sonne: { value: new THREE.Vector3(1, 0.4, 0.6) }, licht: { value: 1 }, zeit: { value: 0 }, wolkig: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv; varying vec3 vOrt;
    void main() { vUv = uv; vOrt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tag; uniform sampler2D wolken; uniform sampler2D eis; uniform sampler2D maske;
    uniform float mitEis; uniform float mitMaske; uniform vec3 sonne; uniform float licht; uniform float zeit; uniform float wolkig;
    varying vec2 vUv; varying vec3 vOrt;
    float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float rausch(vec3 x) {
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) { return 0.5 * rausch(p) + 0.27 * rausch(p * 2.1) + 0.15 * rausch(p * 4.3) + 0.08 * rausch(p * 8.7); }
    void main() {
      vec3 n = normalize(vOrt);
      vec3 c = texture2D(tag, vUv).rgb;
      float meer = smoothstep(0.02, 0.09, c.b - c.r);
      float hell = dot(c, vec3(0.3, 0.59, 0.11));
      if (mitEis > 0.5) {
        // Rand der Eisdecke ausfransen: Rauschen verschiebt die Breite, in der nachgeschlagen wird
        float f = fbm(n * 5.0), e = texture2D(eis, vec2(clamp(n.y * 0.5 + 0.5 + (f - 0.5) * 0.09, 0.0, 1.0), 0.5)).r;
        e = smoothstep(0.32, 0.68, e + (fbm(n * 14.0) - 0.5) * 0.35);
        // Weiß in der Aufnahme (Grönland, Antarktis) verschwindet, wo es zu warm für Eis ist
        float weiss = smoothstep(0.45, 0.7, hell) * smoothstep(0.75, 0.9, abs(n.y));
        c = mix(c, vec3(0.24, 0.22, 0.13) * (0.7 + 0.6 * f), weiss * (1.0 - e));
        float risse = smoothstep(0.47, 0.5, fbm(n * 26.0)) * (1.0 - smoothstep(0.5, 0.53, fbm(n * 26.0)));
        vec3 aufMeer = mix(vec3(0.55, 0.72, 0.84), vec3(0.8, 0.9, 0.96), f) - risse * vec3(0.3, 0.2, 0.12);
        vec3 aufLand = mix(vec3(0.78, 0.84, 0.9), vec3(0.97, 0.98, 1.0), smoothstep(0.05, 0.4, hell) * 0.5 + 0.5 * f);
        c = mix(c, mix(aufLand, aufMeer, meer), e);
      }
      float w = texture2D(wolken, vec2(vUv.x - zeit * 0.0016, vUv.y)).r * wolkig;
      c = mix(c, vec3(0.86, 0.89, 0.93), w * 0.62 * (1.0 - 0.75 * mitMaske));
      if (mitMaske > 0.5) {
        // 0 = ausgeschlossen, 0.5 = Meer, 1 = kommt in Frage
        float m = texture2D(maske, vUv).r, land = 1.0 - smoothstep(0.1, 0.25, abs(m - 0.5));
        float drin = smoothstep(0.7, 0.85, m), raus = 1.0 - smoothstep(0.15, 0.3, m);
        vec3 grau = vec3(dot(c, vec3(0.3, 0.59, 0.11)));
        c = mix(c, grau * vec3(0.16, 0.17, 0.22), raus);
        c = mix(c, c * vec3(0.5, 0.55, 0.7), land * 0.8);
        c = mix(c, c * 1.1 + vec3(0.07, 0.05, 0.0), drin);
      }
      float s = dot(n, normalize(sonne));
      float tagseite = mix(smoothstep(-0.25, 0.75, s), 1.0, 0.75 * mitMaske);
      c *= mix(0.13, 1.18 * licht, tagseite);
      // Glanz der Sonne auf offenem Wasser
      vec3 blick = normalize(cameraPosition - vOrt), halb = normalize(blick + normalize(sonne));
      c += vec3(1.0, 0.9, 0.7) * pow(max(dot(n, halb), 0.0), 60.0) * 0.35 * meer * (1.0 - w) * (1.0 - mitMaske) * step(hell, 0.4);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

const saumMaterial = () => new THREE.ShaderMaterial({
  uniforms: { farbe: { value: new THREE.Color(0.28, 0.6, 1) }, sonne: { value: new THREE.Vector3(1, 0.4, 0.6) } },
  vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vP; void main() { vN = normalize(position); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform vec3 farbe; uniform vec3 sonne; varying vec3 vN; varying vec3 vP;
    void main() {
      float a = pow(clamp(-dot(normalize(cameraPosition - vP), vN) * 2.6, 0.0, 1.0), 2.0) * (0.35 + 0.75 * smoothstep(-0.4, 0.7, dot(vN, normalize(sonne))));
      gl_FragColor = vec4(farbe * a, a);
    }`,
  side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});

const ABSTAND = 3.5;

export class GlobusSzene {
  private renderer: THREE.WebGLRenderer;
  private szene = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
  private steuerung: OrbitControls;
  private erde: THREE.Mesh<THREE.SphereGeometry, ReturnType<typeof erdMaterial>>;
  private saum: THREE.Mesh<THREE.SphereGeometry, ReturnType<typeof saumMaterial>>;
  private bogenNetz: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial> | null = null;
  private bogenTeil = 1;
  private flug: { von: THREE.Spherical; nach: THREE.Spherical; t: number } | null = null;
  private zeit = 0;
  private ab = new AbortController();
  private b = 1;
  private h = 1;
  /** Sonne wandert mit der Kamera: Der Blick liegt immer überwiegend auf der Tagseite. */
  private sonne = new THREE.Vector3();

  constructor(private flaeche: HTMLCanvasElement, melde: { klick?: (o: Ort) => void }, start: Ort = { breite: 20, laenge: 15 }) {
    this.renderer = new THREE.WebGLRenderer({ canvas: flaeche, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    const lader = new THREE.TextureLoader();
    const lade = (name: string, farbe: boolean) => {
      const t = lader.load(`/sonnensystem/texturen/${name}.webp`);
      if (farbe) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
      return t;
    };
    this.erde = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), erdMaterial(lade("erde", true), lade("erde-wolken", false)));
    this.saum = new THREE.Mesh(new THREE.SphereGeometry(1.08, 96, 48), saumMaterial());
    const ort = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) { // Sterne gleichmäßig auf der Kugel (Fibonacci), leicht versetzt
      const y = 1 - (2 * (i + 0.5)) / 700, r = Math.sqrt(1 - y * y), w = i * 2.399963 + Math.sin(i * 12.9) * 0.6;
      ort.set([20 * r * Math.cos(w), 20 * y, 20 * r * Math.sin(w)], i * 3);
    }
    const sterne = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(ort, 3)),
      new THREE.PointsMaterial({ color: "#cfe0ff", size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.75 }));
    this.szene.add(sterne, this.erde, this.saum);

    this.steuerung = new OrbitControls(this.kamera, flaeche);
    Object.assign(this.steuerung, { enablePan: false, enableDamping: true, minDistance: 1.7, maxDistance: 5, rotateSpeed: 0.55, autoRotateSpeed: -0.5 });
    this.steuerung.addEventListener("start", () => { this.flug = null; this.steuerung.autoRotate = false; });
    this.kamera.position.set(...zuVektor(start.breite, start.laenge, ABSTAND));

    let unten: { x: number; y: number; id: number } | null = null;
    const opt = { signal: this.ab.signal };
    // Zweiter Finger = Zoomen, kein Tippen
    flaeche.addEventListener("pointerdown", e => { unten = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; }, opt);
    flaeche.addEventListener("pointerup", e => {
      const u = unten; unten = null;
      if (!u || u.id !== e.pointerId || Math.hypot(e.clientX - u.x, e.clientY - u.y) > 6) return;
      const o = this.treffer(e.clientX, e.clientY);
      if (o) melde.klick?.(o);
    }, opt);
  }

  /** Temperatur je Breitengürtel (eisplanet.ts) oder null: Erde wie auf dem Foto */
  setzeEis(t: readonly number[] | null) {
    const u = this.erde.material.uniforms;
    u.mitEis.value = t ? 1 : 0;
    if (!t) return;
    const daten = new Uint8Array(t.map(v => Math.round(eisAnteilBei(v) * 255)));
    let bild = u.eis.value as THREE.DataTexture | null;
    if (!bild) {
      u.eis.value = bild = new THREE.DataTexture(daten, t.length, 1, THREE.RedFormat);
      bild.magFilter = bild.minFilter = THREE.LinearFilter;
    } else (bild.image.data as Uint8Array).set(daten);
    bild.needsUpdate = true;
    const zu = daten.reduce((a, b) => a + b, 0) / daten.length / 255;
    u.wolkig.value = 1 - 0.7 * Math.max(0, zu * 1.4 - 0.4); // über einer Eiswelt gibt es kaum Wolken
  }
  /** 1 je Feld, das noch in Frage kommt; `land` sagt, wo Land ist (raster.ts) */
  setzeMaske(maske: Uint8Array | null, land: Uint8Array | null) {
    const u = this.erde.material.uniforms;
    u.mitMaske.value = maske && land ? 1 : 0;
    if (!maske || !land) return;
    const daten = new Uint8Array(MB * MH);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MB; x++) { const i = y * MB + x; daten[(MH - 1 - y) * MB + x] = maske[i] ? 255 : land[i] ? 0 : 128; }
    (u.maske.value as THREE.Texture | null)?.dispose();
    const bild = new THREE.DataTexture(daten, MB, MH, THREE.RedFormat);
    bild.magFilter = bild.minFilter = THREE.LinearFilter; bild.wrapS = THREE.RepeatWrapping; bild.needsUpdate = true;
    u.maske.value = bild;
  }
  /** Sonnenstärke, 1 = heute (nur fürs Auge) */
  setzeLicht(x: number) { this.erde.material.uniforms.licht.value = x; }
  setzeSaum(farbe: string) { this.saum.material.uniforms.farbe.value.set(farbe); }

  setzeBogen(von: Ort | null, nach?: Ort | null) {
    if (this.bogenNetz) { this.szene.remove(this.bogenNetz); this.bogenNetz.geometry.dispose(); this.bogenNetz.material.dispose(); this.bogenNetz = null; }
    if (!von || !nach) return;
    const a = new THREE.Vector3(...zuVektor(von.breite, von.laenge)), b = new THREE.Vector3(...zuVektor(nach.breite, nach.laenge)), w = a.angleTo(b);
    if (w < 0.005) return;
    const achse = new THREE.Vector3().crossVectors(a, b); if (achse.lengthSq() < 1e-8) achse.set(0, 1, 0);
    achse.normalize();
    const p = Array.from({ length: 41 }, (_, i) => a.clone().applyAxisAngle(achse, (w * i) / 40).multiplyScalar(1.005 + 0.16 * Math.min(1, w) * Math.sin((Math.PI * i) / 40)));
    this.bogenNetz = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 90, 0.006, 6), new THREE.MeshBasicMaterial({ color: "#fbbf24" }));
    this.bogenNetz.geometry.setDrawRange(0, 0); this.bogenTeil = 0;
    this.szene.add(this.bogenNetz);
  }
  drehen(an: boolean) { this.steuerung.autoRotate = an && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches; }
  blicke(o: Ort) {
    const von = new THREE.Spherical().setFromVector3(this.kamera.position), nach = new THREE.Spherical().setFromVector3(new THREE.Vector3(...zuVektor(o.breite, o.laenge, ABSTAND)));
    nach.theta = von.theta + THREE.MathUtils.euclideanModulo(nach.theta - von.theta + Math.PI, 2 * Math.PI) - Math.PI; // kurzer Weg
    this.flug = { von, nach, t: 0 };
  }

  /** Lage eines Ortes auf der Zeichenfläche in CSS-Pixeln */
  lage(o: Ort): { x: number; y: number; vorn: boolean } {
    const v = new THREE.Vector3(...zuVektor(o.breite, o.laenge, 1.005)), vorn = v.dot(this.kamera.position) > 1.02;
    v.project(this.kamera);
    return { x: ((v.x + 1) / 2) * this.b, y: ((1 - v.y) / 2) * this.h, vorn };
  }
  treffer(x: number, y: number): Ort | null {
    const r = this.flaeche.getBoundingClientRect(), strahl = new THREE.Raycaster();
    strahl.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.kamera);
    const p = strahl.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1), new THREE.Vector3());
    return p && zuOrt([p.x, p.y, p.z]);
  }

  bild(dt: number) {
    const { clientWidth: b, clientHeight: h } = this.flaeche.parentElement!;
    if (!b || !h) return;
    if (b !== this.b || h !== this.h) {
      this.b = b; this.h = h;
      this.renderer.setSize(b, h, false);
      this.kamera.aspect = b / h;
      const halb = Math.tan((20 * Math.PI) / 180); // die Kugel passt auch in schmale Flächen
      this.kamera.fov = (2 * Math.atan(b < h ? (halb * h) / b : halb) * 180) / Math.PI;
      this.kamera.updateProjectionMatrix();
    }
    this.zeit += dt;
    if (this.flug) {
      this.flug.t = Math.min(1, this.flug.t + dt / 1.1);
      const { von, nach, t } = this.flug, e = t * t * (3 - 2 * t);
      this.kamera.position.setFromSpherical(new THREE.Spherical(von.radius + (nach.radius - von.radius) * e, von.phi + (nach.phi - von.phi) * e, von.theta + (nach.theta - von.theta) * e));
      if (t >= 1) this.flug = null;
    }
    this.steuerung.update(dt);
    this.kamera.updateMatrixWorld();
    // Sonne schräg links über der Kamera
    this.sonne.set(-0.75, 0.45, 0.9).applyQuaternion(this.kamera.quaternion);
    this.erde.material.uniforms.sonne.value.copy(this.sonne); this.saum.material.uniforms.sonne.value.copy(this.sonne);
    this.erde.material.uniforms.zeit.value = this.zeit;
    if (this.bogenNetz && this.bogenTeil < 1) {
      this.bogenTeil = Math.min(1, this.bogenTeil + dt / 1.2);
      this.bogenNetz.geometry.setDrawRange(0, Math.floor((90 * this.bogenTeil)) * 6 * 6);
    }
    this.renderer.render(this.szene, this.kamera);
  }
  entsorge() {
    this.ab.abort(); this.steuerung.dispose(); this.setzeBogen(null);
    this.szene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
    for (const u of ["tag", "wolken", "eis", "maske"] as const) (this.erde.material.uniforms[u].value as THREE.Texture | null)?.dispose();
    this.renderer.dispose();
  }
}
