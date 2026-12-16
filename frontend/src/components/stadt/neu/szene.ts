/**
 * 3D-Bild des neuen Aufbaus: Häuser mit Gärten, Straßen, Gebäude, Wald, Fußgänger und der Bau-Geist.
 * Die Modelle (scripts/stadt/sculta) tragen ihre Farben in den Ecken; je Fassung ein InstancedMesh.
 * Welt: x = Karte x − B/2, z = Karte y − B/2. Vorderseite der Modelle = +z.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Gelaende } from "@/lib/gelaende/gelaende";
import { waldMaske } from "@/lib/gelaende/wald";
import { zufallsquelle } from "@/lib/gelaende/rauschen";
import { bau, type BauArt } from "@/lib/stadt/neu/regeln";
import { BAU_GRUPPEN, BAU_ZEICHEN, STAND_FARBE } from "@/lib/stadt/neu/namen";
import { gebauteStrassen, type Gebaeude, type Welt } from "@/lib/stadt/neu/welt";
import type { Kasten } from "@/lib/stadt/neu/viertel";
import { baueGelaende, hoeheGlatt } from "../aufbau/gelaende";
import { Strassen } from "./strassen";

export const MODELL_URL = "/modelle/stadt/neu.glb";
export type Modelle = Record<string, THREE.BufferGeometry>;

let laden: Promise<Modelle> | null = null;
export function ladeModelle(): Promise<Modelle> {
  laden ??= new GLTFLoader().loadAsync(MODELL_URL).then(gltf => {
    const teile: Modelle = {};
    gltf.scene.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.computeBoundingBox();
      teile[m.name] = m.geometry;
    });
    return teile;
  }).catch(e => { laden = null; throw e; });
  return laden;
}

const HAUS_NAMEN = ["haus1_siedler", "haus2_handwerker", "haus3_buerger", "haus4_patrizier"];
const MAX_HAUS = 1500, MAX_BUSCH = 3000, MAX_SOCKEL = 1500, MAX_LAEUFER = 60;
/** Farbpuffer gleich anlegen, weiß: kommt er erst später dazu, zeichnet three die Instanzen schwarz */
function weissVor(netz: THREE.InstancedMesh, max: number) {
  netz.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
}
const BUSCH_FARBEN = ["#3f9a34", "#58b13c", "#2f7f3c", "#e8577a", "#f2c73d", "#4aa84a", "#f08a3c", "#7ab83f"];
const GRUPPEN_FARBE = ["#b9874f", "#c4574a", "#5a7fc0", "#3a9c8a"];

/** Wohin schaut die Vorderseite? Zur Seite mit den meisten Straßenfeldern (Drehung um die Hochachse) */
export function blickrichtung(strasse: Uint8Array, n: number, r: Kasten): number {
  const seiten: [number, (k: number) => number, number][] = [
    [r.w, k => (r.j + r.h) * n + r.i + k, 0], [r.h, k => (r.j + k) * n + r.i + r.w, Math.PI / 2],
    [r.w, k => (r.j - 1) * n + r.i + k, Math.PI], [r.h, k => (r.j + k) * n + r.i - 1, -Math.PI / 2],
  ];
  let beste = 0, meiste = 0;
  for (const [laenge, feld, dreh] of seiten) {
    let z = 0;
    for (let k = 0; k < laenge; k++) if (strasse[feld(k)]) z++;
    if (z / laenge > meiste) { meiste = z / laenge; beste = dreh; }
  }
  return beste;
}

interface Stellung { matrix: THREE.Matrix4; boden: number; tief: number; hoehe: number }

export class NeuSzene {
  gruppe = new THREE.Group();
  private gelaende: ReturnType<typeof baueGelaende>;
  private stoff = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private haeuser = new Map<string, { netz: THREE.InstancedMesh; ids: number[] }>();
  private bauten = new THREE.Group();
  private zeichen = new THREE.Group();
  private zeichenStoffe = new Map<string, THREE.SpriteMaterial>();
  private strassen: Strassen;
  private sockel: THREE.InstancedMesh;
  private buesche: THREE.InstancedMesh;
  private laeufer: THREE.InstancedMesh;
  private gaenger: { von: number; nach: number; t: number }[] = [];
  private gebaut: Uint8Array;
  private baeume: { netz: THREE.InstancedMesh; matrizen: THREE.Matrix4[]; zellen: number[] }[] = [];
  private geist = new THREE.Group();
  private geistNetz: THREE.Mesh | null = null;
  private geistBoden: THREE.Mesh;
  private geistStoff = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.7 });
  private marke: THREE.Mesh;
  private geos: THREE.BufferGeometry[] = [];
  private h2: number;
  private masken: { frei: Uint8Array; trocken: Uint8Array; acker: Uint8Array };

  constructor(private g: Gelaende, private modelle: Modelle, baumFormen: Modelle | null) {
    this.h2 = g.breite / 2;
    this.gebaut = new Uint8Array(g.n * g.n);
    this.masken = { frei: new Uint8Array(g.n * g.n).fill(1), trocken: new Uint8Array(g.n * g.n), acker: new Uint8Array(g.n * g.n) };
    this.gelaende = baueGelaende(g, this.masken);
    this.gruppe.add(this.gelaende.gruppe, this.bauten, this.zeichen, this.geist);
    const netz = (geo: THREE.BufferGeometry, farbe: number | null, max: number, schatten = true) => {
      const stoff = new THREE.MeshLambertMaterial({ color: farbe ?? 0xffffff });
      const im = new THREE.InstancedMesh(geo, stoff, max);
      im.count = 0; im.castShadow = schatten; im.receiveShadow = true; im.frustumCulled = false;
      this.geos.push(geo);
      weissVor(im, max);
      this.gruppe.add(im);
      return im;
    };
    this.strassen = new Strassen(g.n, g.zelle, this.gelaende.gruppe.children.filter(o => o.userData.gelaende));
    this.gruppe.add(this.strassen.gruppe);
    this.sockel = netz(new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0), 0x9b948b, MAX_SOCKEL);
    this.buesche = netz(new THREE.IcosahedronGeometry(1, 0).translate(0, 0.7, 0), null, MAX_BUSCH);
    this.laeufer = netz(new THREE.CylinderGeometry(0.45, 0.6, 2.2, 6).translate(0, 1.4, 0), null, MAX_LAEUFER);
    const boden = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.45, depthWrite: false });
    this.geistBoden = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, 1), boden);
    this.geist.add(this.geistBoden);
    this.geist.visible = false;
    this.marke = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.marke.visible = false;
    this.gruppe.add(this.marke);
    this.wald(baumFormen);
  }

  get raster() { return this.gelaende.uniforms.uRaster.value; }
  set raster(v: number) { this.gelaende.uniforms.uRaster.value = v; }
  /** Kreis auf dem Boden (nur grobe Orientierung, z. B. beim ersten Marktplatz) */
  kreis(x: number, z: number, r: number) { this.gelaende.uniforms.uKreis.value.set(x, z, r, r > 0 ? 1 : 0); }

  private wald(formen: Modelle | null) {
    const g = this.g, maske = waldMaske(g), z = zufallsquelle(g.wahl.seed + 3), n = g.n;
    const orte: { x: number; y: number; art: string; s: number; w: number; k: number }[] = [];
    for (let y = 5; y < g.breite; y += 10) for (let x = 5; x < g.breite; x += 10) {
      const px = x + (z() - 0.5) * 8, py = y + (z() - 0.5) * 8;
      const k = Math.min(n - 1, Math.floor(py / g.zelle)) * n + Math.min(n - 1, Math.floor(px / g.zelle));
      if (z() > maske[k] * 1.1 || g.wasser[k]) continue;
      const tanne = g.hoehe[k] > 400 || z() < 0.25;
      orte.push({ x: px, y: py, art: tanne ? `tanne${1 + Math.floor(z() * 2)}` : `laubbaum${1 + Math.floor(z() * 3)}`, s: 8 + z() * 8, w: z() * 6.28, k });
    }
    const q = new THREE.Quaternion(), achse = new THREE.Vector3(0, 1, 0);
    let kegel: THREE.BufferGeometry | null = null;
    for (const art of [...new Set(orte.map(o => o.art))]) {
      const hier = orte.filter(o => o.art === art), tanne = art.startsWith("tanne");
      const paare: [THREE.BufferGeometry | undefined, string][] = formen?.[`${art}_krone`]
        ? [[formen[`${art}_stamm`], "#7a5232"], [formen[`${art}_krone`], tanne ? "#2f6b45" : ["#4f9a35", "#68a832", "#3f8a44"][art.charCodeAt(art.length - 1) % 3]]]
        : [[(kegel ??= new THREE.ConeGeometry(0.3, 1, 7).translate(0, 0.5, 0)), tanne ? "#2f6b45" : "#4f9a35"]];
      for (const [geo, farbe] of paare) {
        if (!geo) continue;
        const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: farbe }), hier.length);
        im.castShadow = true;
        const matrizen = hier.map(o => new THREE.Matrix4().compose(new THREE.Vector3(o.x - this.h2, hoeheGlatt(g, o.x, o.y) - 0.3, o.y - this.h2), q.setFromAxisAngle(achse, o.w).clone(), new THREE.Vector3(o.s, o.s, o.s)));
        matrizen.forEach((m, i) => im.setMatrixAt(i, m));
        this.baeume.push({ netz: im, matrizen, zellen: hier.map(o => o.k) });
        this.gruppe.add(im);
      }
    }
  }

  private hoeheBei(x: number, y: number) { return hoeheGlatt(this.g, x, y); }

  /** Modell in ein Feldrechteck stellen: skaliert, zur Straße gedreht und an sie herangerückt */
  private stelle(geo: THREE.BufferGeometry, r: Kasten, dreh: number, hoechstens: number): Stellung {
    const z = this.g.zelle, box = geo.boundingBox!;
    const quer = Math.abs(Math.sin(dreh)) > 0.5;
    const platzX = (quer ? r.h : r.w) * z, platzZ = (quer ? r.w : r.h) * z;
    const bx = box.max.x - box.min.x, bz = box.max.z - box.min.z;
    const s = Math.min(hoechstens, (platzX / bx) * 0.92, (platzZ / bz) * 0.92);
    const vor = Math.max(0, (platzZ - bz * s) / 2 - 0.6);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dreh);
    const versatz = new THREE.Vector3(-((box.max.x + box.min.x) / 2) * s, 0, -((box.max.z + box.min.z) / 2) * s + vor).applyQuaternion(q);
    const mx = (r.i + r.w / 2) * z, my = (r.j + r.h / 2) * z;
    const ecken = [[r.i, r.j], [r.i + r.w, r.j], [r.i, r.j + r.h], [r.i + r.w, r.j + r.h]].map(([i, j]) => this.hoeheBei(i * z, j * z));
    const mitte = this.hoeheBei(mx, my), tief = Math.min(mitte, ...ecken);
    // am Hang etwas über der Mitte, darunter ein steinerner Sockel
    const boden = mitte + Math.max(0, Math.max(mitte, ...ecken) - mitte) * 0.35;
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(mx - this.h2 + versatz.x, boden, my - this.h2 + versatz.z), q, new THREE.Vector3(s, s, s));
    return { matrix, boden, tief, hoehe: box.max.y * s };
  }

  private hausNetz(name: string) {
    let h = this.haeuser.get(name);
    if (!h) {
      const netz = new THREE.InstancedMesh(this.modelle[name], this.stoff, MAX_HAUS);
      netz.castShadow = netz.receiveShadow = true;
      netz.frustumCulled = false;
      netz.userData.haus = name;
      netz.count = 0;
      weissVor(netz, MAX_HAUS);
      this.haeuser.set(name, h = { netz, ids: [] });
      this.gruppe.add(netz);
    }
    return h;
  }

  private zeichenSprite(art: BauArt) {
    let stoff = this.zeichenStoffe.get(art);
    if (!stoff) {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const x = c.getContext("2d")!;
      x.fillStyle = "rgba(255,255,255,0.92)";
      x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
      x.font = "36px serif"; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText(BAU_ZEICHEN[art], 32, 35);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.zeichenStoffe.set(art, stoff = new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true }));
    }
    const s = new THREE.Sprite(stoff);
    s.scale.setScalar(0.028);
    return s;
  }

  private modellName(b: { art: BauArt; fort?: number }) {
    return b.art === "dom" ? `dom${1 + Math.min(2, Math.floor((b.fort ?? 0) * 3))}` : b.art;
  }

  /** Platzhalter für Gebäude ohne Modell */
  private kiste(art: BauArt): THREE.BufferGeometry {
    const name = `kiste_${art}`;
    let geo = this.modelle[name];
    if (!geo) {
      const a = bau(art), farbe = new THREE.Color(GRUPPEN_FARBE[BAU_GRUPPEN.findIndex(x => x.bauten.includes(art))] ?? "#999999");
      geo = new THREE.BoxGeometry(a.w * this.g.zelle * 0.7, 5, a.h * this.g.zelle * 0.7).translate(0, 2.5, 0).toNonIndexed();
      const ecken = geo.attributes.position.count, f = new Float32Array(ecken * 3);
      for (let k = 0; k < ecken; k++) f.set([farbe.r, farbe.g, farbe.b], k * 3);
      geo.setAttribute("color", new THREE.BufferAttribute(f, 3));
      geo.computeBoundingBox();
      this.modelle[name] = geo;
    }
    return geo;
  }

  private form(b: { art: BauArt; fort?: number }) {
    return this.modelle[this.modellName(b)] ?? this.kiste(b.art);
  }

  /** alles nach dem Stand der Welt aufstellen (nur rufen, wenn sich Häuser oder Gebäude geändert haben) */
  aktualisiere(w: Welt) {
    const g = this.g, n = g.n, z = g.zelle;
    const strasse = gebauteStrassen(w);
    this.gebaut = strasse;
    const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color();
    const belegt = new Uint8Array(n * n);
    this.masken.acker.fill(0);

    this.strassen.setze(strasse);
    for (let k = 0; k < n * n; k++) if (strasse[k]) belegt[k] = 1;

    for (const h of this.haeuser.values()) { h.netz.count = 0; h.ids = []; }
    let bi = 0, so = 0;
    for (const [id, haus] of w.haeuser) {
      const p = w.nachId.get(id)!, r = p.haus;
      const varianten = Object.keys(this.modelle).filter(x => x === HAUS_NAMEN[haus.stand] || x.startsWith(`${HAUS_NAMEN[haus.stand]}-`));
      const netz = this.hausNetz(varianten[(id * 7 + 3) % varianten.length]);
      const st = this.stelle(this.modelle[netz.netz.userData.haus], r, blickrichtung(strasse, n, r), 1.7);
      // Farbe immer mitsetzen: sonst bliebe ein neues Haus nach einer Einzugs-Vorschau schwarz
      netz.netz.setColorAt(netz.netz.count, c.setRGB(1, 1, 1));
      netz.netz.setMatrixAt(netz.netz.count++, st.matrix);
      netz.ids.push(id);
      if (st.boden - st.tief > 0.6 && so < MAX_SOCKEL) {
        const x = (r.i + r.w / 2) * z, y = (r.j + r.h / 2) * z;
        m.compose(v.set(x - this.h2, st.boden + 0.1, y - this.h2), q.identity(), s.set(r.w * z * 0.8, st.boden - st.tief + 0.5, r.h * z * 0.8));
        this.sockel.setMatrixAt(so++, m);
      }
      // Garten: Beete in wechselnden Farben, Büsche und Blüten
      const beet = (id % 5) < 3 ? 2 : 3;
      for (const k of p.felder) {
        belegt[k] = 1;
        const x = k % n, y = Math.floor(k / n);
        if (x >= r.i && x < r.i + r.w && y >= r.j && y < r.j + r.h) continue;
        this.masken.acker[k] = beet;
        const t = (k * 2654435761) >>> 0;
        if (t % 3 === 0 && bi < MAX_BUSCH) {
          const px = (x + 0.2 + ((t >>> 8) % 60) / 100) * z, py = (y + 0.2 + ((t >>> 16) % 60) / 100) * z;
          m.compose(v.set(px - this.h2, this.hoeheBei(px, py) - 0.4, py - this.h2), q.identity(), s.setScalar(0.9 + ((t >>> 4) % 10) / 9));
          this.buesche.setMatrixAt(bi, m);
          this.buesche.setColorAt(bi, c.set(BUSCH_FARBEN[(t >>> 20) % BUSCH_FARBEN.length]));
          bi++;
        }
      }
    }
    this.buesche.count = bi;
    this.sockel.count = so;
    for (const h of this.haeuser.values()) { h.netz.instanceMatrix.needsUpdate = true; if (h.netz.instanceColor) h.netz.instanceColor.needsUpdate = true; }

    this.bauten.clear();
    this.zeichen.clear();
    for (const b of w.bauten) {
      const netz = new THREE.Mesh(this.form(b), this.stoff);
      const dreh = bau(b.art).draussen || b.art === "markt" ? 0 : blickrichtung(strasse, n, b);
      const st = this.stelle(netz.geometry, b, dreh, 2.1);
      netz.applyMatrix4(st.matrix);
      netz.castShadow = netz.receiveShadow = true;
      netz.userData.bau = b.id;
      this.bauten.add(netz);
      const x = (b.i + b.w / 2) * z, y = (b.j + b.h / 2) * z;
      const zeichen = this.zeichenSprite(b.art);
      zeichen.position.set(x - this.h2, st.boden + st.hoehe + 6, y - this.h2);
      this.zeichen.add(zeichen);
      for (let yy = b.j; yy < b.j + b.h; yy++) for (let xx = b.i; xx < b.i + b.w; xx++) belegt[yy * n + xx] = 1;
    }

    for (const im of [this.sockel, this.buesche]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    this.gelaende.setzeMasken(this.masken);
    // Bäume weichen allem Gebauten samt einem Feld Abstand
    const weg = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const b of this.baeume) {
      b.zellen.forEach((k, i) => b.netz.setMatrixAt(i, belegt[k] || belegt[k - 1] || belegt[k + 1] || belegt[k - n] || belegt[k + n] ? weg : b.matrizen[i]));
      b.netz.instanceMatrix.needsUpdate = true;
    }
    // Fußgänger: so viele, wie die Stadt hergibt
    const wege: number[] = [];
    for (let k = 0; k < n * n; k++) if (strasse[k]) wege.push(k);
    const soll = Math.min(MAX_LAEUFER, Math.floor(w.haeuser.size / 3));
    this.gaenger = this.gaenger.filter(x => strasse[x.von] && strasse[x.nach]).slice(0, soll);
    for (let i = this.gaenger.length; i < soll && wege.length; i++) {
      const k = wege[(i * 7919) % wege.length];
      this.gaenger.push({ von: k, nach: k, t: 1 });
    }
  }

  /** Fußgänger weiterbewegen; dt in Sekunden Spielzeit */
  bewege(dt: number) {
    const n = this.g.n, z = this.g.zelle, s = this.gebaut, m = new THREE.Matrix4(), c = new THREE.Color();
    this.gaenger.forEach((x, i) => {
      x.t += dt * 0.7;
      if (x.t >= 1) {
        const nachbarn = [x.nach - 1, x.nach + 1, x.nach - n, x.nach + n].filter(k => s[k]);
        const vorwaerts = nachbarn.filter(k => k !== x.von);
        const wahl = vorwaerts.length ? vorwaerts : nachbarn;
        x.von = x.nach;
        x.nach = wahl.length ? wahl[Math.floor(Math.random() * wahl.length)] : x.von;
        x.t = 0;
      }
      const px = ((x.von % n) + (x.nach % n - x.von % n) * x.t + 0.5) * z, py = (Math.floor(x.von / n) + (Math.floor(x.nach / n) - Math.floor(x.von / n)) * x.t + 0.5) * z;
      m.makeTranslation(px - this.h2, this.hoeheBei(px, py), py - this.h2);
      this.laeufer.setMatrixAt(i, m);
      this.laeufer.setColorAt(i, c.set(BUSCH_FARBEN[(i * 3 + 3) % BUSCH_FARBEN.length]).offsetHSL((i % 7) / 14, 0, 0));
    });
    this.laeufer.count = this.gaenger.length;
    this.laeufer.instanceMatrix.needsUpdate = true;
    if (this.laeufer.instanceColor) this.laeufer.instanceColor.needsUpdate = true;
  }

  /** was der Zeiger treffen kann: Haus (Parzellen-Kennung), Gebäude oder Boden */
  treffer(strahl: THREE.Raycaster): { haus?: number; bau?: number; punkt: THREE.Vector3 } | null {
    for (const h of this.haeuser.values()) { h.netz.computeBoundingSphere(); }
    const ziele = [...this.gelaende.gruppe.children.filter(o => o.userData.gelaende), ...[...this.haeuser.values()].map(h => h.netz), ...this.bauten.children];
    const t = strahl.intersectObjects(ziele, false)[0];
    if (!t) return null;
    const name = t.object.userData.haus as string | undefined;
    return { punkt: t.point, bau: t.object.userData.bau, haus: name && t.instanceId !== undefined ? this.haeuser.get(name)!.ids[t.instanceId] : undefined };
  }

  /** nur der Boden (für den Bauplatz, damit er nicht hinter Häuser springt) */
  boden(strahl: THREE.Raycaster): THREE.Vector3 | null {
    return strahl.intersectObjects(this.gelaende.gruppe.children.filter(o => o.userData.gelaende), false)[0]?.point ?? null;
  }

  zeigeGeist(ziel: { art: BauArt; i: number; j: number; ok: boolean } | null) {
    this.geist.visible = !!ziel;
    if (!ziel) return;
    const a = bau(ziel.art), k: Kasten = { i: ziel.i, j: ziel.j, w: a.w, h: a.h }, z = this.g.zelle;
    const form = this.form({ art: ziel.art, fort: ziel.art === "dom" ? 1 : 0 });
    if (!this.geistNetz || this.geistNetz.geometry !== form) {
      if (this.geistNetz) this.geist.remove(this.geistNetz);
      this.geistNetz = new THREE.Mesh(form, this.geistStoff);
      this.geistNetz.matrixAutoUpdate = false;
      this.geist.add(this.geistNetz);
    }
    const st = this.stelle(form, k, a.draussen || ziel.art === "markt" ? 0 : blickrichtung(this.gebaut, this.g.n, k), 2.1);
    this.geistNetz.matrix.copy(st.matrix);
    this.geistNetz.matrixWorldNeedsUpdate = true;
    this.geistBoden.position.set((ziel.i + a.w / 2) * z - this.h2, st.boden + 0.5, (ziel.j + a.h / 2) * z - this.h2);
    this.geistBoden.scale.set(a.w * z, 1, a.h * z);
    (this.geistBoden.material as THREE.MeshBasicMaterial).color.set(ziel.ok ? 0x22c55e : 0xef4444);
  }

  /** Häuser außerhalb eines Einzugsbereichs abdunkeln; `null` = alle normal */
  betone(w: Welt, reicht: Uint8Array | null) {
    const hell = new THREE.Color(1.15, 1.15, 1.15), matt = new THREE.Color(0.38, 0.38, 0.48), weiss = new THREE.Color(1, 1, 1);
    for (const h of this.haeuser.values()) {
      h.ids.forEach((id, i) => h.netz.setColorAt(i, !reicht ? weiss : w.nachId.get(id)?.front.some(k => reicht[k]) ? hell : matt));
      if (h.netz.instanceColor) h.netz.instanceColor.needsUpdate = true;
    }
  }

  /** Ring um das Gewählte */
  markiere(r: Kasten | null) {
    this.marke.visible = !!r;
    if (!r) return;
    const z = this.g.zelle, x = (r.i + r.w / 2) * z, y = (r.j + r.h / 2) * z;
    this.marke.position.set(x - this.h2, this.hoeheBei(x, y) + 1, y - this.h2);
    this.marke.scale.setScalar(Math.max(r.w, r.h) * z * 0.7);
  }

  /** Farbe des Stands für die Oberfläche */
  static farbe = (stand: number) => STAND_FARBE[stand];

  mitte(b: Gebaeude) {
    return { x: (b.i + b.w / 2) * this.g.zelle - this.h2, z: (b.j + b.h / 2) * this.g.zelle - this.h2 };
  }

  entsorge() {
    this.strassen.entsorge();
    this.gelaende.entsorge();
    this.geos.forEach(x => x.dispose());
    this.stoff.dispose(); this.geistStoff.dispose();
    for (const s of this.zeichenStoffe.values()) { s.map?.dispose(); s.dispose(); }
  }
}
