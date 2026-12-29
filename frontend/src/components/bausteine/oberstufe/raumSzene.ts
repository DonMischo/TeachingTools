/**
 * three.js-Szene des Vektorraums: Achsen wie in der Schule (x₁ nach vorn, x₂ nach rechts, x₃ nach oben),
 * Pfeile, Geraden, Ebenen, Drehkörper und die Figuren der Spiele. Bekommt eine Liste von Dingen
 * (lib/bausteine/oberstufe/raum.ts) und zeichnet sie; Beschriftungen sind HTML über der Leinwand.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ebeneImKasten, imKasten, type Ding, type V3 } from "@/lib/bausteine/oberstufe/raum";

export type Stil = "labor" | "nacht";
const v3 = (p: V3) => new THREE.Vector3(p[1], p[2], p[0]);
const OBEN = new THREE.Vector3(0, 1, 0);

const ACHSE = ["#e11d48", "#16a34a", "#2563eb"];

function verlauf(farben: [number, string][]): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 4; c.height = 256;
  const g = c.getContext("2d")!, l = g.createLinearGradient(0, 0, 0, 256);
  farben.forEach(([s, f]) => l.addColorStop(s, f));
  g.fillStyle = l; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function schein(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d")!, l = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  l.addColorStop(0, "rgba(255,255,255,1)"); l.addColorStop(0.35, "rgba(255,255,255,.35)"); l.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = l; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function fenster(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 64; c.height = 128;
  const g = c.getContext("2d")!; g.fillStyle = "#05070d"; g.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 124; y += 10) for (let x = 5; x < 60; x += 11) {
    const r = (Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1, an = Math.abs(r);
    g.fillStyle = an > 0.6 ? "#ffd58a" : an > 0.45 ? "#8fd3ff" : "#141b2b"; g.fillRect(x, y, 6, 5);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; return t;
}

/** b: Breite in Pixeln, 0 bei den kleinen Achsenzahlen */
type Schild = { el: HTMLDivElement; pos: THREE.Vector3; b: number };
/** Was sich zusammen austauscht: die ruhende und die bewegte Schicht */
type Schicht = { g: THREE.Group; einmal: THREE.BufferGeometry[]; schilder: Schild[]; rotoren: THREE.Object3D[] };
const neueSchicht = (): Schicht => ({ g: new THREE.Group(), einmal: [], schilder: [], rotoren: [] });

export class RaumSzene {
  private renderer: THREE.WebGLRenderer;
  private szene = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
  private steuerung: OrbitControls;
  private ro: ResizeObserver;
  private fest = new THREE.Group();
  private schichten = [neueSchicht(), neueSchicht()];
  /** Schicht, in die gerade gezeichnet wird */
  private s = this.schichten[0];
  private festSchilder: Schild[] = [];
  private ebene = document.createElement("div");
  private stoffe = new Map<string, THREE.Material>();
  private schwebt: THREE.Points | null = null;
  private laeuft = true;
  private id = 0;
  private scheinT = schein();
  private fensterT = fenster();
  private zyl = new THREE.CylinderGeometry(1, 1, 1, 14);
  private kegel = new THREE.ConeGeometry(1, 1, 20);
  private kugel = new THREE.SphereGeometry(1, 24, 16);
  private kasten = new THREE.BoxGeometry(1, 1, 1);

  constructor(private halter: HTMLElement, private dunkel: boolean, private stil: Stil, private w: number, private unten: number, private namen: readonly string[]) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: stil === "labor" });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    halter.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100%", height: "100%", touchAction: "none" });
    Object.assign(this.ebene.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden" });
    halter.appendChild(this.ebene);
    this.szene.add(this.fest, ...this.schichten.map(x => x.g));
    const nacht = stil === "nacht";
    const haupt = new THREE.DirectionalLight(nacht ? 0x9db8ff : 0xffffff, nacht ? 1.4 : 2.6); haupt.position.set(6, 12, 8);
    const gegen = new THREE.DirectionalLight(nacht ? 0xff7ac8 : 0xbfdcff, nacht ? 0.8 : 1); gegen.position.set(-8, 3, -6);
    this.szene.add(haupt, gegen, new THREE.HemisphereLight(nacht ? 0x3b4d8f : 0xffffff, nacht ? 0x0a0d1c : 0xaab4c4, nacht ? 1.6 : 1.5));
    if (nacht) {
      // Himmel als Kuppel, damit das Abendrot am Horizont bleibt, wenn man dreht
      const kuppel = new THREE.Mesh(new THREE.SphereGeometry(w * 18, 32, 32), new THREE.MeshBasicMaterial({ map: verlauf([[0, "#050714"], [0.3, "#101638"], [0.43, "#3a2b63"], [0.485, "#8d4a6c"], [0.5, "#241d47"], [1, "#0a0e22"]]), side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
      kuppel.renderOrder = -1; this.szene.add(kuppel);
      this.szene.fog = new THREE.Fog(0x241d47, w * 3, w * 7.5);
      this.sterne();
    }
    this.boden();
    this.kamera.position.copy(v3([w * 2.75, w * 1.3, w * 1.7]));
    this.steuerung = new OrbitControls(this.kamera, this.renderer.domElement);
    Object.assign(this.steuerung, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: w, maxDistance: w * 6 });
    this.steuerung.target.set(0, (w + unten) * 0.3, 0);
    this.ro = new ResizeObserver(() => this.groesse());
    this.ro.observe(halter);
    this.groesse();
    this.schleife();
  }

  blick(von: V3) { this.kamera.position.copy(v3(von)); this.steuerung.update(); this.bild(); }

  private sterne() {
    const n = 260, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = i * 2.399, h = 0.12 + 0.85 * ((i * 0.618) % 1), r = Math.sqrt(1 - h * h); p.set([Math.cos(a) * r * this.w * 9, h * this.w * 9, Math.sin(a) * r * this.w * 9], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    this.szene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: this.w * 0.05, map: this.scheinT, transparent: true, depthWrite: false, fog: false })));
    const m = 70, q = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) q.set([((i * 0.754) % 1 - 0.5) * 2.4 * this.w, ((i * 0.569) % 1) * this.w * 1.2, ((i * 0.317) % 1 - 0.5) * 2.4 * this.w], i * 3);
    const s = new THREE.BufferGeometry(); s.setAttribute("position", new THREE.BufferAttribute(q, 3));
    this.schwebt = new THREE.Points(s, new THREE.PointsMaterial({ color: 0xffc98a, size: this.w * 0.035, map: this.scheinT, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.szene.add(this.schwebt);
  }

  private boden() {
    const w = this.w, nacht = this.stil === "nacht", linie = nacht ? "#4f63c9" : this.dunkel ? "#475569" : "#cbd5e1";
    const pkt: number[] = [], stark: number[] = [];
    const k = w > 12 ? 2 : 1;
    for (let i = -w; i <= w; i += k) { const z = i % (5 * k) === 0 ? stark : pkt; z.push(i, 0, -w, i, 0, w, -w, 0, i, w, 0, i); }
    for (const [p, o] of [[pkt, 0.35], [stark, 0.7]] as const) {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      this.fest.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: linie, transparent: true, opacity: o })));
    }
    if (nacht) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(w * 7, 48), new THREE.MeshLambertMaterial({ color: 0x141a3a }));
      m.rotation.x = -Math.PI / 2; m.position.y = -0.03; this.fest.add(m);
    }
    const lo: V3 = [-w, -w, this.unten], d = w * 0.006;
    for (let a = 0; a < 3; a++) {
      const von: V3 = [0, 0, 0], nach: V3 = [0, 0, 0]; von[a] = lo[a]; nach[a] = w * 1.08;
      this.pfeil(this.fest, von, nach, ACHSE[a], d, d * 3.4);
      nach[a] = w * 1.16; this.schild(this.festSchilder, this.namen[a], nach, ACHSE[a]);
      for (let i = Math.ceil(lo[a]); i <= w; i += k) if (i) {
        const p: V3 = [0, 0, 0]; p[a] = i;
        const t = new THREE.Mesh(this.kugel, this.stoff(ACHSE[a])); t.position.copy(v3(p)); t.scale.setScalar(d * 1.7); this.fest.add(t);
        if (i % (w > 6 ? 5 : 2) === 0) this.schild(this.festSchilder, String(i).replace("-", "−"), p, ACHSE[a], true);
      }
    }
  }

  private stoff(farbe: string, deckkraft = 1, glimmen = 0.12): THREE.Material {
    const k = `${farbe}|${deckkraft}|${glimmen}`, da = this.stoffe.get(k);
    if (da) return da;
    const m = new THREE.MeshStandardMaterial({ color: farbe, emissive: farbe, emissiveIntensity: this.stil === "nacht" ? glimmen * 5 : glimmen, roughness: 0.38, metalness: 0.08,
      transparent: deckkraft < 1, opacity: deckkraft, side: deckkraft < 1 ? THREE.DoubleSide : THREE.FrontSide, depthWrite: deckkraft >= 1 });
    this.stoffe.set(k, m);
    return m;
  }

  private stab(g: THREE.Group, a: V3, b: V3, farbe: string, dicke: number) {
    const A = v3(a), B = v3(b), l = A.distanceTo(B);
    if (l < 1e-6) return;
    const m = new THREE.Mesh(this.zyl, this.stoff(farbe));
    m.position.copy(A).lerp(B, 0.5); m.scale.set(dicke, l, dicke); m.quaternion.setFromUnitVectors(OBEN, B.sub(A).normalize());
    g.add(m);
  }
  private pfeil(g: THREE.Group, a: V3, b: V3, farbe: string, dicke: number, spitze: number) {
    const A = v3(a), B = v3(b), l = A.distanceTo(B);
    if (l < 1e-6) return;
    const r = B.clone().sub(A).normalize(), h = Math.min(l * 0.5, spitze * 2.6), M = B.clone().addScaledVector(r, -h);
    this.stab(g, a, [M.z, M.x, M.y], farbe, dicke);
    const k = new THREE.Mesh(this.kegel, this.stoff(farbe));
    k.position.copy(B).addScaledVector(r, -h / 2); k.scale.set(spitze, h, spitze); k.quaternion.setFromUnitVectors(OBEN, r);
    g.add(k);
  }
  private leuchte(g: THREE.Object3D, p: THREE.Vector3, farbe: string, gr: number) {
    const s = new THREE.Sprite(this.leuchtStoff(farbe)); s.position.copy(p); s.scale.setScalar(gr); g.add(s);
  }
  private leuchtStoff(farbe: string): THREE.SpriteMaterial {
    const k = `s${farbe}`, da = this.stoffe.get(k) as unknown as THREE.SpriteMaterial | undefined;
    if (da) return da;
    const m = new THREE.SpriteMaterial({ map: this.scheinT, color: farbe, transparent: true, opacity: 0.75, depthWrite: false, blending: this.stil === "nacht" ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.stoffe.set(k, m as unknown as THREE.Material);
    return m;
  }

  private schild(liste: Schild[], text: string, p: V3, farbe: string, klein = false) {
    const el = document.createElement("div"), d = this.dunkel || this.stil === "nacht";
    el.textContent = text;
    Object.assign(el.style, { position: "absolute", transform: klein ? "translate(4px,2px)" : "translate(-50%,-140%)", whiteSpace: "nowrap", font: `${klein ? 500 : 700} ${klein ? 11 : 13}px system-ui,sans-serif`,
      color: klein ? (d ? "#cbd5e1" : "#475569") : d ? "#f8fafc" : "#0f172a", ...(klein ? {} : { background: d ? "rgba(15,23,42,.78)" : "rgba(255,255,255,.88)", padding: "0 6px", borderRadius: "6px", border: `1.5px solid ${farbe}` }) });
    this.ebene.appendChild(el);
    liste.push({ el, pos: v3(p), b: klein ? 0 : el.offsetWidth });
  }

  private netz(g: THREE.BufferGeometry, stoff: THREE.Material) { this.s.einmal.push(g); const m = new THREE.Mesh(g, stoff); this.s.g.add(m); return m; }

  zeige(dinge: readonly Ding[], nr = 0) {
    const alt = this.s = this.schichten[nr];
    alt.g.clear(); alt.einmal.forEach(g => g.dispose()); alt.schilder.forEach(s => s.el.remove());
    Object.assign(alt, { einmal: [], schilder: [], rotoren: [] });
    const w = this.w, d = w * 0.011, sch = (t: string | undefined, p: V3, f: string) => t && this.schild(this.s.schilder, t, p, f);
    for (const x of dinge) {
      if (x.art === "punkt") {
        const m = new THREE.Mesh(this.kugel, this.stoff(x.farbe, 1, 0.3)); m.position.copy(v3(x.p)); m.scale.setScalar(x.r ?? d * 2); this.s.g.add(m);
        if (x.lot) { const [a, b, c] = x.p; const e = "#94a3b8"; this.strichel([a, b, c], [a, b, 0], e); this.strichel([a, b, 0], [a, 0, 0], e); this.strichel([a, b, 0], [0, b, 0], e); }
        sch(x.name, x.p, x.farbe);
      } else if (x.art === "pfeil") {
        this.pfeil(this.s.g, x.von, x.nach, x.farbe, d, d * 3); sch(x.name, x.von.map((a, i) => (a + x.nach[i]) / 2) as V3, x.farbe);
      } else if (x.art === "strecke") {
        if (x.gestrichelt) this.strichel(x.von, x.nach, x.farbe); else this.stab(this.s.g, x.von, x.nach, x.farbe, x.dick ?? d * 0.7);
        sch(x.name, x.von.map((a, i) => (a + x.nach[i]) / 2) as V3, x.farbe);
      } else if (x.art === "gerade") {
        const s = imKasten(x.g, w, this.unten); if (s) { this.stab(this.s.g, s[0], s[1], x.farbe, d * 0.8); sch(x.name, s[1], x.farbe); }
      } else if (x.art === "ebene" || x.art === "flaeche") {
        const e = x.art === "ebene" ? ebeneImKasten(x.e, w, this.unten) : x.ecken;
        if (e.length < 3) continue;
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(e.flatMap(p => v3(p).toArray()), 3));
        g.setIndex(e.slice(2).flatMap((_, i) => [0, i + 1, i + 2])); g.computeVertexNormals();
        this.netz(g, this.stoff(x.farbe, x.art === "ebene" ? 0.3 : x.deckkraft ?? 0.4));
        e.forEach((p, i) => this.stab(this.s.g, p, e[(i + 1) % e.length], x.farbe, d * 0.35));
        if (x.art === "ebene") sch(x.name, e[0], x.farbe);
      } else if (x.art === "dreh") {
        const p = x.profil.map(([a, r]) => new THREE.Vector2(Math.max(r, 0), a));
        // Ein Stück je Kante: Sonst rundet LatheGeometry die Normalen über die Stufen hinweg
        for (const stueck of x.eckig ? p.slice(1).map((q, i) => [p[i], q]) : [p]) {
          const g = new THREE.LatheGeometry(stueck, 56);
          g.rotateZ(-Math.PI / 2); // Drehachse y → x₂
          this.netz(g, this.stoff(x.farbe, Math.min(0.99, x.deckkraft ?? 0.75)));
        }
      } else if (x.art === "turm") this.turm(x.p, x.b, x.h, !!x.hell);
      else { this.figur(x.typ, x.p, x.richtung, x.farbe); sch(x.name, x.p, x.farbe); }
    }
    this.bild();
  }

  private strichel(a: V3, b: V3, farbe: string) {
    const l = Math.hypot(...a.map((x, i) => x - b[i])), k = Math.min(60, Math.max(1, Math.round(l / (this.w * 0.05))));
    for (let i = 0; i < k; i++) { const t = (s: number) => a.map((x, j) => x + (b[j] - x) * s) as V3; this.stab(this.s.g, t(i / k), t((i + 0.55) / k), farbe, this.w * 0.004); }
  }

  private turm(p: V3, b: number, h: number, hell: boolean) {
    const da = this.stoffe.get("turm") ?? new THREE.MeshStandardMaterial({ color: 0x2a3358, roughness: 0.6, metalness: 0.2, emissive: 0xffffff, emissiveMap: this.fensterT, emissiveIntensity: 0.75 });
    this.stoffe.set("turm", da);
    const g = new THREE.BoxGeometry(b, h, b), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * b * 0.6, uv.getY(i) * h * 0.35);
    // Dach und Boden ohne Fenster
    for (let i = 8; i < 16; i++) uv.setXY(i, 0.01, 0.01);
    this.netz(g, da).position.copy(v3([p[0], p[1], p[2] + h / 2]));
    const f = hell ? "#fb7185" : "#38bdf8", o = p[2] + h, r = b / 2;
    const e: V3[] = [[-r, -r, o], [r, -r, o], [r, r, o], [-r, r, o]].map(q => [q[0] + p[0], q[1] + p[1], q[2]]);
    e.forEach((q, i) => this.stab(this.s.g, q, e[(i + 1) % 4], f, this.w * 0.004));
    this.stab(this.s.g, [p[0], p[1], o], [p[0], p[1], o + b * 0.5], "#94a3b8", this.w * 0.003);
    this.leuchte(this.s.g, v3([p[0], p[1], o + b * 0.5]), f, this.w * 0.14);
  }

  private figur(typ: "drohne" | "paket" | "flugzeug" | "laser" | "ziel", p: V3, richtung: V3 | undefined, farbe: string) {
    const g = new THREE.Group(), s = this.w * (typ === "drohne" ? 0.105 : typ === "flugzeug" ? 0.1 : 0.075);
    const teil = (geo: THREE.BufferGeometry, f: string, x: number, y: number, z: number, a: number, b: number, c: number, o = 1) => { const m = new THREE.Mesh(geo, this.stoff(f, o)); m.position.set(x, y, z); m.scale.set(a, b, c); g.add(m); return m; };
    if (typ === "drohne") {
      teil(this.kugel, "#e2e8f0", 0, 0, 0, 0.6, 0.3, 0.6); teil(this.kugel, farbe, 0, -0.12, 0.42, 0.16, 0.16, 0.16);
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const arm = teil(this.zyl, "#334155", a * 0.5, 0.05, b * 0.5, 0.06, 1.2, 0.06); arm.quaternion.setFromUnitVectors(OBEN, new THREE.Vector3(a, 0, b).normalize());
        const rot = new THREE.Group(); rot.position.set(a * 0.92, 0.2, b * 0.92); g.add(rot); this.s.rotoren.push(rot);
        const blatt = new THREE.Mesh(this.kasten, this.stoff("#cbd5e1")); blatt.scale.set(1.05, 0.03, 0.1); rot.add(blatt);
        const scheibe = new THREE.Mesh(this.zyl, this.stoff(farbe, 0.22)); scheibe.scale.set(0.56, 0.02, 0.56); rot.add(scheibe);
        this.leuchte(g, new THREE.Vector3(a * 0.92, 0.05, b * 0.92), a > 0 ? "#22c55e" : "#ef4444", 0.6);
      }
    } else if (typ === "flugzeug") {
      teil(this.kugel, "#f1f5f9", 0, 0, 0, 0.24, 0.24, 1.35);
      teil(this.kasten, farbe, 0, -0.03, -0.05, 2.5, 0.06, 0.42);
      teil(this.kasten, farbe, 0, 0.05, -1.1, 0.95, 0.05, 0.26); teil(this.kasten, farbe, 0, 0.32, -1.13, 0.05, 0.6, 0.3); teil(this.kugel, "#0f172a", 0, 0.13, 0.85, 0.15, 0.12, 0.3);
      for (const a of [-1, 1]) { teil(this.zyl, "#64748b", a * 0.62, -0.17, 0.1, 0.12, 0.4, 0.12).rotation.x = Math.PI / 2; this.leuchte(g, new THREE.Vector3(a * 1.25, 0, 0), a > 0 ? "#22c55e" : "#ef4444", 0.7); }
      if (richtung) g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3(richtung).normalize());
    } else if (typ === "paket") {
      teil(this.kasten, "#c08a53", 0, 0, 0, 0.95, 0.75, 0.95); teil(this.kasten, farbe, 0, 0, 0, 0.98, 0.78, 0.2); teil(this.kasten, farbe, 0, 0, 0, 0.2, 0.78, 0.98);
      this.leuchte(g, new THREE.Vector3(0, 0, 0), farbe, 3.4);
    } else if (typ === "laser") {
      const m = teil(this.zyl, "#475569", 0, 0, 0, 0.3, 1.1, 0.3); if (richtung) m.quaternion.setFromUnitVectors(OBEN, v3(richtung).normalize());
      teil(this.kugel, "#1e293b", 0, 0, 0, 0.42, 0.42, 0.42); this.leuchte(g, new THREE.Vector3(0, 0, 0), farbe, 2.2);
    } else {
      for (const [r, f] of [[0.95, farbe], [0.55, "#f8fafc"]] as const) { const t = new THREE.TorusGeometry(r, 0.09, 10, 36); this.s.einmal.push(t); const m = new THREE.Mesh(t, this.stoff(f, 1, 0.4)); m.quaternion.copy(this.kamera.quaternion); g.add(m); }
      teil(this.kugel, farbe, 0, 0, 0, 0.24, 0.24, 0.24); this.leuchte(g, new THREE.Vector3(0, 0, 0), farbe, 3.2);
    }
    g.scale.setScalar(s); g.position.copy(v3(p)); this.s.g.add(g);
  }

  private groesse() {
    const b = this.halter.clientWidth, h = this.halter.clientHeight;
    if (!b || !h) return;
    this.renderer.setSize(b, h, false); this.kamera.aspect = b / h; this.kamera.fov = b / h < 1 ? 52 : 38; this.kamera.updateProjectionMatrix(); this.bild();
  }

  bild() {
    this.renderer.render(this.szene, this.kamera);
    const b = this.halter.clientWidth, h = this.halter.clientHeight, p = new THREE.Vector3(), belegt: [number, number, number][] = [];
    for (const s of [...this.festSchilder, ...this.schichten.flatMap(x => x.schilder)]) {
      p.copy(s.pos).project(this.kamera);
      s.el.style.display = p.z > 1 ? "none" : ""; if (p.z > 1) continue;
      let x = ((p.x + 1) / 2) * b, y = ((1 - p.y) / 2) * h;
      // Namen am Rand hereinrücken und übereinander stapeln, statt sich zu verdecken
      if (s.b && x > 0 && x < b) { x = Math.max(s.b / 2 + 4, Math.min(b - s.b / 2 - 4, x)); for (const [u, v, w] of belegt) if (Math.abs(x - u) < (s.b + w) / 2 && Math.abs(y - v) < 24) y = v - 24; belegt.push([x, y, s.b]); }
      s.el.style.left = `${x}px`; s.el.style.top = `${y}px`;
    }
  }
  private schleife = () => {
    if (!this.laeuft) return;
    this.id = requestAnimationFrame(this.schleife);
    this.steuerung.update();
    for (const x of this.schichten) for (const r of x.rotoren) r.rotation.y += 0.7;
    if (this.schwebt) this.schwebt.position.y = Math.sin(performance.now() / 2600) * this.w * 0.05;
    this.bild();
  };

  zerstoere() {
    this.laeuft = false; cancelAnimationFrame(this.id); this.ro.disconnect(); this.steuerung.dispose();
    this.szene.traverse(o => { (o as THREE.Mesh).geometry?.dispose?.(); });
    this.schichten.forEach(x => x.einmal.forEach(g => g.dispose())); this.stoffe.forEach(m => m.dispose()); this.scheinT.dispose(); this.fensterT.dispose();
    this.renderer.dispose(); this.renderer.domElement.remove(); this.ebene.remove();
  }
}
