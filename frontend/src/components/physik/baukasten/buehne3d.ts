/**
 * Die Bühne in three.js: dasselbe Bild wie `Buehne`, aber als Diorama auf dem
 * Labortisch — Tiefe, Licht, Schatten, Glühen, Strahlen mit Bloom.
 *
 * Gerechnet wird weiter in der Ebene (Box2D, x/y); die Tiefe ist nur Körper.
 * Die Kamera blickt senkrecht auf die Ebene z = 0, mit demselben Ausschnitt
 * (`Blick`) wie die 2D-Bühne: Pixel ↔ Meter stimmen dort exakt überein, also
 * bleiben Greifen, Zoomen und die Pins (`projiziere`) ohne Umrechnung richtig.
 * Was vor der Ebene ragt, wird durch die Perspektive ein wenig größer — das ist
 * der ganze Unterschied, und er sieht nach Tiefe aus.
 *
 * Nur zum Zuschauen: Bauen (Vorschau, Anschlüsse, Auswahl) bleibt in 2D.
 * Wie `Buehne` kommt three erst hier ins Spiel, weil es auf dem Server weder
 * Fenster noch WebGL gibt; ohne WebGL liefert `erzeuge` null.
 */
import type {
  BufferGeometry, Group, Light, LineSegments, Material, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera,
  PointLight, Scene, WebGLRenderer,
} from "three";
import type { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { verbinderWeg, zumBild } from "@/lib/physik/kern/bearbeiten";
import { istElektrisch, linsenDicke, oberflaeche, teilTyp, type Form } from "@/lib/physik/kern/teile";
import type { Teil, Verbinder } from "@/lib/physik/kern/modell";
import { TIEFE } from "@/lib/physik/material";
import type { Punkt } from "@/lib/physik/typen";
import type { Bild } from "./buehne";
import { osziSpuren, TEILUNGEN, TEILUNGEN_HOCH } from "@/lib/physik/kern/oszi";
import type { Ring } from "@/lib/physik/kern/echo";
import { CARNOT_B, CARNOT_H, zeichneCarnot } from "./carnotBild";

/** Wie viele Linienenden die Wellenberge einer Sirene höchstens haben. */
const WELLEN_KAPAZITAET = 24000;

type T3 = typeof import("three");

const BLICKFELD = 28; // Grad, senkrecht
const LAMPEN_MAX = 4;
const MAX_STRAHLEN = 80;

/** Glühfarbe nach Übertemperatur — absichtlich überhöht: 60 K genügen für Rotglut. */
export function gluehen(dT: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, dT / 60));
  return [x * 1.6, x * x * 0.7, x * x * x * 0.2];
}

interface TeilObjekt {
  gruppe: Group; schluessel: string; glut: MeshStandardMaterial[]; lampe?: MeshStandardMaterial; hebel?: Object3D;
  /** Die Wasserfläche der Wellenwanne: ein Gitter, dessen Höhe jeden Takt aus dem Feld kommt. */
  wasser?: { geo: BufferGeometry; sx: number; sy: number; schritt: number };
  /** Der Bildschirm des Oszilloskops: eine Leinwand, die jeden Takt neu gemalt wird. */
  schirm?: { tex: { needsUpdate: boolean }; ctx: CanvasRenderingContext2D };
  /** Die Wellenberge einer Sirene: Linien, getrennt nach direktem Schall und Echo, jeden Takt neu gefüllt. */
  wellen?: { direkt: LineSegments; echo: LineSegments };
  /** Die Leinwand der Carnot-Maschine: Zylinder und p-V-Diagramm, jeden Takt neu gemalt. */
  carnot?: { tex: { needsUpdate: boolean }; ctx: CanvasRenderingContext2D };
}
interface VerbinderObjekt { gruppe: Group; schluessel: string; kurve?: { getPointAt(u: number, p?: unknown): { x: number; y: number; z: number } }; pulse: Mesh[] }

const tiefeVon = (t: Teil): number => {
  const w = t.werte.tiefe;
  if (t.art === "brett" && w) return w;
  if (t.art === "klotz" && w) return w;
  if (istElektrisch(t.art)) return 0.04;
  if (t.art === "scheibe" || t.art === "zahnrad") return t.werte.dicke ?? 0.03;
  return TIEFE;
};

export class Buehne3D {
  private teile = new Map<string, TeilObjekt>();
  private verbinder = new Map<string, VerbinderObjekt>();
  private strahlenPool: Mesh[] = [];
  private lichter: PointLight[] = [];
  private blick: Bild["blick"] = { mitte: { x: 0, y: 0.7 }, skala: 320, breite: 800, hoehe: 520 };
  private zeit = 0;

  private constructor(
    private THREE: T3,
    private renderer: WebGLRenderer,
    private composer: EffectComposer | null,
    private scene: Scene,
    private kamera: PerspectiveCamera,
    private sonne: Light & { target: Object3D; shadow: { camera: { left: number; right: number; top: number; bottom: number; updateProjectionMatrix(): void } } },
  ) {}

  static async erzeuge(el: HTMLElement, breite: number, hoehe: number): Promise<Buehne3D | null> {
    try {
      const THREE = await import("three");
      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(Math.max(1, breite), Math.max(1, hoehe), false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      const c = renderer.domElement;
      c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
      el.appendChild(c);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0f1622);
      const kamera = new THREE.PerspectiveCamera(BLICKFELD, breite / Math.max(1, hoehe), 0.05, 60);

      scene.add(new THREE.HemisphereLight(0xaec4ff, 0x1a1f2c, 0.9));
      const sonne = new THREE.DirectionalLight(0xfff1dc, 2.4);
      sonne.castShadow = true;
      sonne.shadow.mapSize.set(2048, 2048);
      sonne.shadow.bias = -0.0004;
      sonne.shadow.radius = 4;
      scene.add(sonne, sonne.target);

      // Lochwand und Tisch.
      const tex = lochTextur(THREE);
      const wand = new THREE.Mesh(
        new THREE.PlaneGeometry(60, 30),
        new THREE.MeshStandardMaterial({ map: tex, color: 0x24324a, roughness: 0.85, metalness: 0.05 }),
      );
      wand.position.set(0, 12, -0.09);
      wand.receiveShadow = true;
      scene.add(wand);
      const tisch = new THREE.Mesh(
        new THREE.BoxGeometry(60, 0.6, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.6, metalness: 0.05 }),
      );
      tisch.position.set(0, -0.3, 0.5);
      tisch.receiveShadow = true;
      scene.add(tisch);

      // Glühen und Strahlen strahlen nach: Bloom, wenn die Grafikkarte es trägt.
      let composer: EffectComposer | null = null;
      try {
        const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
          import("three/examples/jsm/postprocessing/EffectComposer.js"),
          import("three/examples/jsm/postprocessing/RenderPass.js"),
          import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
          import("three/examples/jsm/postprocessing/OutputPass.js"),
        ]);
        composer = new EffectComposer(renderer);
        composer.setSize(breite, hoehe);
        composer.addPass(new RenderPass(scene, kamera));
        composer.addPass(new UnrealBloomPass(new THREE.Vector2(breite, hoehe), 0.4, 0.45, 0.95));
        composer.addPass(new OutputPass());
      } catch {
        composer = null;
      }

      const b = new Buehne3D(THREE, renderer, composer, scene, kamera, sonne);
      for (let i = 0; i < LAMPEN_MAX; i++) {
        const l = new THREE.PointLight(0xffe2a8, 0, 2.5, 1.6);
        l.position.z = 0.25;
        scene.add(l);
        b.lichter.push(l);
      }
      return b;
    } catch {
      return null;
    }
  }

  groesse(breite: number, hoehe: number) {
    const b = Math.max(1, breite), h = Math.max(1, hoehe);
    this.renderer.setSize(b, h, false);
    this.composer?.setSize(b, h);
    this.kamera.aspect = b / h;
    this.kamera.updateProjectionMatrix();
  }

  /** Weltpunkt → Pixel im Element. Auf der Ebene z = 0 exakt wie `zumBild`. */
  projiziere(p: Punkt): Punkt {
    return zumBild(p, this.blick);
  }

  zerstoere() {
    this.scene.traverse(o => {
      const m = o as Mesh;
      m.geometry?.dispose();
      const mat = m.material as Material | Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach(x => x.dispose()); else mat?.dispose();
    });
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private stellKamera(b: Bild["blick"]) {
    this.blick = b;
    const { kamera, THREE } = this;
    const halbeHoehe = b.hoehe / 2 / b.skala;
    const d = halbeHoehe / Math.tan(THREE.MathUtils.degToRad(BLICKFELD / 2));
    kamera.aspect = b.breite / Math.max(1, b.hoehe);
    kamera.position.set(b.mitte.x, b.mitte.y, d);
    kamera.lookAt(b.mitte.x, b.mitte.y, 0);
    kamera.updateProjectionMatrix();
    const s = this.sonne;
    s.position.set(b.mitte.x - 1.2, b.mitte.y + 2.6, 3.2);
    s.target.position.set(b.mitte.x, b.mitte.y, 0);
    const reichweite = Math.max(halbeHoehe * kamera.aspect, halbeHoehe) * 1.4;
    Object.assign(s.shadow.camera, { left: -reichweite, right: reichweite, top: reichweite, bottom: -reichweite });
    s.shadow.camera.updateProjectionMatrix();
  }

  zeichne(bild: Bild) {
    this.zeit += 1 / 60;
    this.stellKamera(bild.blick);
    this.zeichneTeile(bild);
    this.zeichneVerbinder(bild);
    this.zeichneStrahlen(bild);
    // Das Hervorheben der Auswahl bleibt der 2D-Bühne vorbehalten.
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.kamera);
  }

  // ── Teile ───────────────────────────────────────────────────────────────────

  private baueTeil(t: Teil): TeilObjekt {
    const { THREE } = this;
    const gruppe = new THREE.Group();
    const glut: MeshStandardMaterial[] = [];
    const typ = teilTyp(t.art);
    const f = oberflaeche(t);
    const farbe = new THREE.Color(f.farbe);
    const tiefe = tiefeVon(t);
    const stoff = (c: number | InstanceType<T3["Color"]>, rau = 0.55, metall = 0.2) => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: rau, metalness: metall, emissive: 0x000000 });
      glut.push(m);
      return m;
    };
    const hinzu = (geo: BufferGeometry, mat: Material, pos: [number, number, number] = [0, 0, 0], schatten = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...pos);
      m.castShadow = schatten;
      m.receiveShadow = true;
      gruppe.add(m);
      return m;
    };

    const objekt: TeilObjekt = { gruppe, schluessel: "", glut };
    const formen: Form[] = typ?.formen(t) ?? [];

    if (t.art === "oszilloskop") {
      const fo = formen[0];
      if (fo?.art === "kasten") {
        hinzu(new THREE.BoxGeometry(fo.b, fo.h, tiefe), stoff(farbe, 0.5, 0.3), [0, 0, 0]);
        const lein = document.createElement("canvas");
        lein.width = 320; lein.height = 256;
        const ctx = lein.getContext("2d")!;
        const tex = new THREE.CanvasTexture(lein);
        const mat = new THREE.MeshBasicMaterial({ map: tex });
        const bw = (TEILUNGEN * 0.03), bh = (TEILUNGEN_HOCH * 0.03);
        hinzu(new THREE.PlaneGeometry(bw, bh), mat, [0, 0, tiefe / 2 + 0.002], false);
        objekt.schirm = { tex, ctx };
      }
      return objekt;
    }
    if (t.art === "carnotmaschine") {
      hinzu(new THREE.BoxGeometry(CARNOT_B + 0.02, CARNOT_H + 0.02, tiefe), stoff(farbe, 0.5, 0.3), [0, 0, 0]);
      const lein = document.createElement("canvas");
      lein.width = 800; lein.height = Math.round((800 * CARNOT_H) / CARNOT_B);
      const ctx = lein.getContext("2d")!;
      const tex = new THREE.CanvasTexture(lein);
      hinzu(new THREE.PlaneGeometry(CARNOT_B, CARNOT_H), new THREE.MeshBasicMaterial({ map: tex }), [0, 0, tiefe / 2 + 0.002], false);
      objekt.carnot = { tex, ctx };
      return objekt;
    }
    if (t.art === "wellenwanne") {
      const B = t.werte.breite ?? 1.2, H = t.werte.hoehe ?? 0.8;
      // Wanne: flacher Kasten, darin eine Wasserfläche, die sich mit dem Feld hebt und senkt.
      hinzu(new THREE.BoxGeometry(B + 0.04, H + 0.04, 0.03), stoff(farbe, 0.6, 0.2), [0, 0, 0]);
      const schritt = 2;
      const sx = Math.round(B / 0.01 / schritt), sy = Math.round(H / 0.01 / schritt);
      const geo = new THREE.PlaneGeometry(B, H, sx, sy);
      const wasser = new THREE.MeshStandardMaterial({ color: 0x2b8fd0, roughness: 0.08, metalness: 0.25, emissive: 0x041a2c });
      hinzu(geo, wasser, [0, 0, 0.018], false);
      objekt.wasser = { geo, sx, sy, schritt };
      return objekt;
    }

    if (t.art === "linse") {
      const dicke = linsenDicke(t);
      const d = t.werte.durchmesser ?? 0.12;
      const glas = new THREE.MeshPhysicalMaterial({
        color: 0xbfe8ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.42, clearcoat: 1,
      });
      const m = hinzu(new THREE.SphereGeometry(1, 40, 24), glas, [0, 0, 0], false);
      m.scale.set(dicke / 2, d / 2, d / 2 * 0.35);
      const rand = hinzu(new THREE.TorusGeometry(d / 2, 0.004, 8, 40), stoff(0xb08d57, 0.4, 0.8), [0, 0, 0]);
      rand.rotation.y = Math.PI / 2;
      return objekt;
    }
    if (t.art === "spiegel") {
      for (const fo of formen) if (fo.art === "kasten") {
        hinzu(new THREE.BoxGeometry(fo.b, fo.h, 0.012), stoff(0xe2e8f0, 0.08, 1));
      }
      return objekt;
    }

    for (const fo of formen) {
      if (fo.art === "kasten") {
        const m = hinzu(new THREE.BoxGeometry(fo.b, fo.h, tiefe), stoff(farbe), [fo.mitte.x, fo.mitte.y, 0]);
        m.rotation.z = fo.winkel ?? 0;
      } else if (fo.art === "kreis") {
        if (t.art === "kugel") {
          hinzu(new THREE.SphereGeometry(fo.r, 32, 20), stoff(farbe, 0.25, 0.7), [fo.mitte.x, fo.mitte.y, 0]);
        } else {
          const m = hinzu(new THREE.CylinderGeometry(fo.r, fo.r, tiefe, 28), stoff(farbe, 0.45, 0.4), [fo.mitte.x, fo.mitte.y, 0]);
          m.rotation.x = Math.PI / 2;
        }
      } else {
        const laenge = Math.hypot(fo.b.x - fo.a.x, fo.b.y - fo.a.y);
        const m = hinzu(new THREE.CapsuleGeometry(fo.r, laenge, 6, 14), stoff(farbe, 0.5, 0.5),
          [(fo.a.x + fo.b.x) / 2, (fo.a.y + fo.b.y) / 2, 0]);
        m.rotation.z = Math.atan2(fo.b.y - fo.a.y, fo.b.x - fo.a.x) - Math.PI / 2;
      }
    }

    // Was ein elektrisches Teil von außen verrät.
    const k = formen[0]?.art === "kasten" ? formen[0] : null;
    if (k && t.art === "lampe") {
      const mat = stoff(0xfff0c8, 0.2, 0);
      objekt.lampe = mat;
      hinzu(new THREE.SphereGeometry(Math.min(k.h, k.b) * 0.5, 24, 16), mat, [0, 0, tiefe * 0.4], false);
    } else if (k && t.art === "strahler") {
      const mat = stoff(0xfff0c8, 0.2, 0);
      objekt.lampe = mat;
      hinzu(new THREE.CylinderGeometry(k.h * 0.38, k.h * 0.38, 0.01, 24), mat, [k.b * 0.5 + 0.004, 0, 0], false)
        .rotation.z = Math.PI / 2;
    } else if (k && (t.art === "batterie" || t.art === "wechselquelle")) {
      hinzu(new THREE.CylinderGeometry(k.h * 0.18, k.h * 0.18, 0.012, 16), stoff(0xd4d4d8, 0.3, 0.9), [k.b / 2 + 0.006, 0, 0])
        .rotation.z = Math.PI / 2;
    } else if (k && t.art === "schalter") {
      const hebel = hinzu(new THREE.BoxGeometry(k.b * 0.6, 0.008, 0.012), stoff(0xd4d4d8, 0.3, 0.9), [0, 0, tiefe / 2 + 0.006]);
      objekt.hebel = hebel;
    } else if (k && t.art === "motor") {
      hinzu(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 12), stoff(0xd4d4d8, 0.3, 0.9), [k.b / 2 + 0.03, 0, 0])
        .rotation.z = Math.PI / 2;
    } else if (k && (t.art === "kondensator" || t.art === "plattenkondensator")) {
      // Zwei Platten (beim Plattenkondensator mit echtem Abstand und echter Größe) und, wenn eines da ist, das Dielektrikum.
      const platte = t.art === "plattenkondensator";
      const hs = platte ? 0.012 + (((t.werte.abstand ?? 0.002) - 0.0005) / 0.0095) * (k.b * 0.31 - 0.012) : 0.014;
      const ph = platte ? k.h * 0.45 * (0.4 + (0.6 * (Math.sqrt(t.werte.flaeche ?? 0.01) - 0.0447)) / (0.2 - 0.0447)) : k.h * 0.375;
      for (const x of [-hs, hs]) hinzu(new THREE.BoxGeometry(0.004, ph * 2, 0.03), stoff(0xd4d4d8, 0.3, 0.9), [x, 0, tiefe / 2 + 0.015]);
      const er = t.werte.epsr ?? 1;
      if (platte && er > 1) {
        const mat = stoff(0x7dd3fc, 0.2, 0);
        mat.transparent = true; mat.opacity = 0.15 + 0.35 * (Math.log(er) / Math.log(80));
        hinzu(new THREE.BoxGeometry(hs * 2, ph * 2, 0.03), mat, [0, 0, tiefe / 2 + 0.015], false);
      }
    } else if (k && t.art === "schallquelle") {
      // Ein Trichter vorne, und die Wellenberge als Linien, die in der Wandebene liegen.
      hinzu(new THREE.CylinderGeometry(k.h * 0.45, k.h * 0.12, 0.05, 20), stoff(0xfca5a5, 0.4, 0.3), [k.b / 2 + 0.025, 0, 0])
        .rotation.z = -Math.PI / 2;
      const bau = () => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(WELLEN_KAPAZITAET * 3), 3));
        geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(WELLEN_KAPAZITAET * 3), 3));
        geo.setDrawRange(0, 0);
        const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        const l = new THREE.LineSegments(geo, mat);
        l.frustumCulled = false;
        gruppe.add(l);
        return l;
      };
      objekt.wellen = { direkt: bau(), echo: bau() };
    }
    return objekt;
  }

  /** Schreibt die Wellenberge einer Sirene in eine Linienmenge (in den Koordinaten des Teils, nicht der Welt). */
  private fuelleWellen(linien: LineSegments, ringe: Ring[], lage: { pos: Punkt; winkel: number }, farbe: [number, number, number]) {
    const geo = linien.geometry;
    const pos = geo.attributes.position, col = geo.attributes.color;
    const c = Math.cos(-lage.winkel), s = Math.sin(-lage.winkel);
    const z = 0.03;
    let n = 0;
    for (const r of ringe) {
      const hell = Math.max(0, 1 - r.alter) ** 1.4;
      for (const b of r.bogen) {
        for (let i = 1; i < b.length && n + 2 <= WELLEN_KAPAZITAET; i++) {
          for (const p of [b[i - 1], b[i]]) {
            const dx = p.x - lage.pos.x, dy = p.y - lage.pos.y;
            pos.setXYZ(n, dx * c - dy * s, dx * s + dy * c, z);
            col.setXYZ(n, farbe[0] * hell, farbe[1] * hell, farbe[2] * hell);
            n++;
          }
        }
      }
    }
    geo.setDrawRange(0, n);
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  private zeichneTeile(bild: Bild) {
    const gesehen = new Set<string>();
    const lampenLicht: { pos: Punkt; staerke: number }[] = [];
    for (const t of bild.aufbau.teile) {
      gesehen.add(t.id);
      const schluessel = `${t.art}|${JSON.stringify(t.werte)}`;
      let o = this.teile.get(t.id);
      if (!o || o.schluessel !== schluessel) {
        if (o) this.entferne(o.gruppe);
        o = this.baueTeil(t);
        o.schluessel = schluessel;
        this.scene.add(o.gruppe);
        this.teile.set(t.id, o);
      }
      const l = bild.lage(t);
      o.gruppe.position.set(l.pos.x, l.pos.y, 0);
      o.gruppe.rotation.z = l.winkel;

      const dT = bild.uebertemperatur?.(t.id) ?? 0;
      const [r, g, b] = gluehen(dT);
      for (const m of o.glut) m.emissive.setRGB(r, g, b);
      const hell = bild.leuchten?.(t.id) ?? 0;
      if (o.lampe) {
        const x = Math.min(2.5, hell * 1.4);
        o.lampe.emissive.setRGB(1.0 * x, 0.78 * x, 0.4 * x);
        if (hell > 0.02) lampenLicht.push({ pos: l.pos, staerke: Math.min(4, hell * 2.2) });
      }
      if (o.wellen) {
        const ringe = bild.schallwellen?.(t.id) ?? [];
        this.fuelleWellen(o.wellen.direkt, ringe.filter(r => !r.echo), l, [0.22, 0.74, 0.97]);
        this.fuelleWellen(o.wellen.echo, ringe.filter(r => r.echo), l, [0.98, 0.57, 0.24]);
      }
      if (o.carnot) {
        const { ctx, tex } = o.carnot;
        const px = ctx.canvas.width / CARNOT_B;
        const X = (x: number) => (x + CARNOT_B / 2) * px, Y = (y: number) => (CARNOT_H / 2 - y) * px;
        const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        zeichneCarnot({
          linie: (punkte, o2) => {
            if (punkte.length < 2) return;
            ctx.beginPath();
            punkte.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(X(x), Y(y)); else ctx.lineTo(X(x), Y(y)); });
            if (o2.zu) ctx.closePath();
            if (o2.fuell !== undefined) { ctx.globalAlpha = o2.fuellAlpha ?? 1; ctx.fillStyle = hex(o2.fuell); ctx.fill(); }
            if (o2.strich !== undefined) { ctx.globalAlpha = o2.alpha ?? 1; ctx.strokeStyle = hex(o2.strich); ctx.lineWidth = Math.max(1, (o2.breite ?? 0.003) * px); ctx.stroke(); }
            ctx.globalAlpha = 1;
          },
          kreis: (x, y, r, o2) => {
            ctx.beginPath(); ctx.arc(X(x), Y(y), r * px, 0, Math.PI * 2);
            if (o2.fuell !== undefined) { ctx.globalAlpha = o2.fuellAlpha ?? 1; ctx.fillStyle = hex(o2.fuell); ctx.fill(); }
            if (o2.strich !== undefined) { ctx.globalAlpha = 1; ctx.strokeStyle = hex(o2.strich); ctx.lineWidth = Math.max(1, (o2.breite ?? 0.003) * px); ctx.stroke(); }
            ctx.globalAlpha = 1;
          },
        }, bild.carnot?.(t.id));
        tex.needsUpdate = true;
      }
      const os = o.schirm && bild.oszi?.(t.id);
      if (o.schirm) {
        const { ctx, tex } = o.schirm;
        const bw = ctx.canvas.width, bh = ctx.canvas.height;
        ctx.fillStyle = "#03130a"; ctx.fillRect(0, 0, bw, bh);
        const px = bw / TEILUNGEN, py = bh / TEILUNGEN_HOCH;
        for (let i = 0; i <= TEILUNGEN; i++) { ctx.strokeStyle = i === TEILUNGEN / 2 ? "rgba(34,197,94,.55)" : "rgba(34,197,94,.2)"; ctx.beginPath(); ctx.moveTo(i * px, 0); ctx.lineTo(i * px, bh); ctx.stroke(); }
        for (let j = 0; j <= TEILUNGEN_HOCH; j++) { ctx.strokeStyle = j === TEILUNGEN_HOCH / 2 ? "rgba(34,197,94,.55)" : "rgba(34,197,94,.2)"; ctx.beginPath(); ctx.moveTo(0, j * py); ctx.lineTo(bw, j * py); ctx.stroke(); }
        if (os) {
          ctx.lineWidth = 2.5; ctx.lineJoin = "round";
          for (const s of osziSpuren(os)) {
            ctx.strokeStyle = s.kanal === 1 ? "#facc15" : "#38bdf8";
            ctx.beginPath();
            s.punkte.forEach(([x, y], i) => { const X = bw / 2 + x * px, Y = bh / 2 - y * py; if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); });
            ctx.stroke();
          }
        }
        tex.needsUpdate = true;
      }
      const wa = o.wasser && bild.wanne?.(t.id);
      if (o.wasser && wa) {
        const { geo, sx, sy, schritt } = o.wasser;
        const pos = geo.attributes.position;
        const MASSSTAB = 6;
        for (let iy = 0; iy <= sy; iy++) {
          const j = Math.min(wa.ny - 1, (sy - iy) * schritt);
          for (let ix = 0; ix <= sx; ix++) {
            const i = Math.min(wa.nx - 1, ix * schritt);
            const k = j * wa.nx + i;
            pos.setZ(iy * (sx + 1) + ix, wa.wand[k] ? 0.03 : wa.u[k] * MASSSTAB);
          }
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
      }
      if (o.hebel) {
        const zu = (bild.teilWert?.(t.id, "geschlossen") ?? t.werte.geschlossen ?? 1) >= 0.5;
        o.hebel.rotation.z = zu ? 0 : 0.5;
      }
    }
    for (const [id, o] of this.teile) {
      if (gesehen.has(id)) continue;
      this.entferne(o.gruppe);
      this.teile.delete(id);
    }
    this.lichter.forEach((l, i) => {
      const x = lampenLicht[i];
      l.intensity = x ? x.staerke : 0;
      if (x) l.position.set(x.pos.x, x.pos.y, 0.28);
    });
  }

  // ── Verbinder ───────────────────────────────────────────────────────────────

  private zeichneVerbinder(bild: Bild) {
    const { THREE } = this;
    const gesehen = new Set<string>();
    for (const v of bild.aufbau.verbinder) {
      if (bild.geloest.has(v.id)) continue;
      gesehen.add(v.id);
      const weg = (bild.seilBahn?.(v.id) ?? verbinderWeg(bild.aufbau, v, bild.lage)).map(p => new THREE.Vector3(p.x, p.y, 0.02));
      if (weg.length < 2) continue;
      const schluessel = `${v.art}|${weg.map(p => `${p.x.toFixed(4)},${p.y.toFixed(4)}`).join(";")}`;
      let o = this.verbinder.get(v.id);
      if (!o || o.schluessel !== schluessel) {
        if (o) this.entferne(o.gruppe);
        o = this.baueVerbinder(v, weg);
        o.schluessel = schluessel;
        this.scene.add(o.gruppe);
        this.verbinder.set(v.id, o);
      }
      if (v.art === "kabel" && o.kurve) {
        const strom = Math.max(bild.stromstaerke?.(v.a.teil ?? "") ?? 0, bild.stromstaerke?.(v.b.teil ?? "") ?? 0);
        const an = strom > 1e-3;
        o.pulse.forEach((p, i) => {
          p.visible = an;
          if (!an) return;
          const u = (this.zeit * Math.min(0.9, 0.12 + strom * 0.12) + i / o.pulse.length) % 1;
          const q = o.kurve!.getPointAt(u);
          p.position.set(q.x, q.y, q.z + 0.004);
        });
      }
    }
    for (const [id, o] of this.verbinder) {
      if (gesehen.has(id)) continue;
      this.entferne(o.gruppe);
      this.verbinder.delete(id);
    }
  }

  private baueVerbinder(v: Verbinder, weg: InstanceType<T3["Vector3"]>[]): VerbinderObjekt {
    const { THREE } = this;
    const gruppe = new THREE.Group();
    const o: VerbinderObjekt = { gruppe, schluessel: "", pulse: [] };
    const rohr = (punkte: InstanceType<T3["Vector3"]>[], r: number, farbe: number, rau = 0.7, metall = 0.1) => {
      const bahn = new THREE.CurvePath<InstanceType<T3["Vector3"]>>();
      for (let i = 1; i < punkte.length; i++) bahn.add(new THREE.LineCurve3(punkte[i - 1], punkte[i]));
      const geo = new THREE.TubeGeometry(bahn as unknown as import("three").Curve<import("three").Vector3>, Math.max(2, punkte.length * 12), r, 6, false);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: metall }));
      m.castShadow = true;
      gruppe.add(m);
      return bahn;
    };

    if (v.art === "seil") {
      rohr(weg, 0.0035, 0xd6b98c, 0.9, 0);
    } else if (v.art === "kabel") {
      const bahn = rohr(weg, 0.0045, 0xb91c1c, 0.5, 0.05);
      o.kurve = bahn as unknown as VerbinderObjekt["kurve"];
      const pulsMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 0.5) });
      for (let i = 0; i < 4; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 10, 8), pulsMat);
        p.visible = false;
        gruppe.add(p);
        o.pulse.push(p);
      }
    } else if (v.art === "feder") {
      const a = weg[0], b = weg[weg.length - 1];
      const laenge = a.distanceTo(b);
      const achse = b.clone().sub(a).normalize();
      const quer = new THREE.Vector3(-achse.y, achse.x, 0);
      const windungen = Math.max(4, Math.round(laenge / 0.02));
      const pts: InstanceType<T3["Vector3"]>[] = [];
      for (let i = 0; i <= windungen * 12; i++) {
        const u = i / (windungen * 12);
        const w = u * windungen * 2 * Math.PI;
        const r = 0.012 * Math.min(1, u * 12, (1 - u) * 12);
        pts.push(a.clone().lerp(b, u).addScaledVector(quer, Math.sin(w) * r).add(new THREE.Vector3(0, 0, Math.cos(w) * r)));
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, 0.0025, 5, false);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.9 }));
      m.castShadow = true;
      gruppe.add(m);
    } else {
      // Achse und Schraube: ein Kopf an jedem Ende.
      for (const p of [weg[0], weg[weg.length - 1]]) {
        const m = new THREE.Mesh(
          new THREE.CylinderGeometry(0.011, 0.011, 0.012, 18),
          new THREE.MeshStandardMaterial({ color: v.art === "achse" ? 0xb8c2d0 : 0x8a94a4, roughness: 0.3, metalness: 0.95 }),
        );
        m.rotation.x = Math.PI / 2;
        m.position.set(p.x, p.y, 0.035);
        m.castShadow = true;
        gruppe.add(m);
      }
    }
    return o;
  }

  // ── Strahlen ────────────────────────────────────────────────────────────────

  private zeichneStrahlen(bild: Bild) {
    const { THREE } = this;
    const liste = (bild.strahlen?.() ?? []).slice(0, MAX_STRAHLEN);
    while (this.strahlenPool.length < liste.length) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      this.scene.add(m);
      this.strahlenPool.push(m);
    }
    this.strahlenPool.forEach((m, i) => {
      const s = liste[i];
      m.visible = !!s;
      if (!s) return;
      const dx = s.nach.x - s.von.x, dy = s.nach.y - s.von.y;
      const laenge = Math.hypot(dx, dy);
      m.position.set((s.von.x + s.nach.x) / 2, (s.von.y + s.nach.y) / 2, 0.03);
      m.rotation.z = Math.atan2(dy, dx);
      const dicke = 0.006 + Math.min(0.012, Math.sqrt(s.leistung) * 0.0012);
      m.scale.set(Math.max(1e-4, laenge), dicke, 1);
      const hell = Math.min(1.3, 0.3 + Math.sqrt(s.leistung) * 0.16);
      (m.material as InstanceType<T3["MeshBasicMaterial"]>).color.setRGB(hell, hell * 0.86, hell * 0.5);
    });
  }

  private entferne(o: Object3D) {
    this.scene.remove(o);
    o.traverse(x => {
      const m = x as Mesh;
      m.geometry?.dispose();
      const mat = m.material as Material | Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach(y => y.dispose()); else mat?.dispose();
    });
  }
}

/** Lochwand: dunkle Platte mit Lochraster alle 5 cm, als Kachel. */
function lochTextur(THREE: T3) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#6b7a93";
    g.beginPath();
    g.arc(32, 32, 7, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(60 / 0.05, 30 / 0.05);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
