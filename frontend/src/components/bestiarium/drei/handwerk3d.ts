/**
 * 3D-Modelle der Handwerkshäuser der Hauptstadt: Schmiede, Handwerker (Fallen und Köder), Gerberei, Mühle, Bäckerei.
 * Sie entstehen im Browser aus einfachen Körpern (Quader, Walzen, Kegel, Prismen) mit Eckfarben und werden wie die Teile des
 * Bausatzes als »<Modell>_<Teil>« geführt (wand, dach, ding, licht, tuch). Maße in Feldern: Die Mitte steht auf der Mitte des
 * Grundrisses, vorn (z > 0) liegt die Tür. Das Dach bekommt seine Farbe vom Spiel (weiß hier), alles andere trägt seine Farbe.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Teil = "wand" | "dach" | "ding" | "licht" | "tuch";
const WEISS = 0xffffff;

export class Bauer {
  private liste: Record<Teil, THREE.BufferGeometry[]> = { wand: [], dach: [], ding: [], licht: [], tuch: [] };

  private faerbe(g: THREE.BufferGeometry, farbe: number): THREE.BufferGeometry {
    const c = new THREE.Color(farbe);
    const n = g.getAttribute("position").count;
    const f = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { f[i * 3] = c.r; f[i * 3 + 1] = c.g; f[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(f, 3));
    g.deleteAttribute("uv");
    return g;
  }
  /** Quader mit Mitte (x, y, z) und Maßen (b, h, t) */
  box(teil: Teil, b: number, h: number, t: number, x: number, y: number, z: number, farbe: number, ry = 0, rz = 0): this {
    const g = new THREE.BoxGeometry(b, h, t);
    if (ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz)));
    g.translate(x, y, z);
    this.liste[teil].push(this.faerbe(g, farbe));
    return this;
  }
  /** Walze (oder Kegelstumpf) mit Fuß auf y */
  zyl(teil: Teil, rOben: number, rUnten: number, h: number, x: number, y: number, z: number, farbe: number, seiten = 14): this {
    const g = new THREE.CylinderGeometry(rOben, rUnten, h, seiten, 1);
    g.translate(x, y + h / 2, z);
    this.liste[teil].push(this.faerbe(g, farbe));
    return this;
  }
  /** liegende Walze (Fass, Rolle) mit Achse in x-Richtung */
  rolle(teil: Teil, r: number, laenge: number, x: number, y: number, z: number, farbe: number): this {
    const g = new THREE.CylinderGeometry(r, r, laenge, 12, 1);
    g.rotateZ(Math.PI / 2);
    g.translate(x, y, z);
    this.liste[teil].push(this.faerbe(g, farbe));
    return this;
  }
  /** Satteldach: Traufe auf y, First entlang x; b × t Grundfläche, h hoch */
  satteldach(b: number, t: number, h: number, x: number, y: number, z: number, farbe: number = WEISS): this {
    const w = b / 2, d = t / 2;
    const g = new THREE.BufferGeometry();
    const fl: number[] = [];
    const quad = (a: number[], b2: number[], c: number[], d2: number[]) => fl.push(...a, ...c, ...b2, ...a, ...d2, ...c);
    // Dachflächen: links (von -w bis First) und rechts, beide über die ganze Tiefe, dabei ragt das Dach vorn und hinten 0.12 über
    const o = 0.12;
    const L = [[-w - 0.08, -0.04, d + o], [-w - 0.08, -0.04, -d - o], [0, h, -d - o], [0, h, d + o]];
    const R = [[w + 0.08, -0.04, -d - o], [w + 0.08, -0.04, d + o], [0, h, d + o], [0, h, -d - o]];
    quad(L[0], L[1], L[2], L[3]);
    quad(R[0], R[1], R[2], R[3]);
    g.setAttribute("position", new THREE.Float32BufferAttribute(fl, 3));
    g.computeVertexNormals();
    g.translate(x, y, z);
    this.liste.dach.push(this.faerbe(g, farbe));
    // Giebeldreiecke aus Wandfarbe schließen die Stirnseiten
    const gw = new THREE.BufferGeometry();
    gw.setAttribute("position", new THREE.Float32BufferAttribute([-w, 0, d, w, 0, d, 0, h, d, w, 0, -d, -w, 0, -d, 0, h, -d], 3));
    gw.setIndex([0, 1, 2, 3, 4, 5]);
    gw.computeVertexNormals();
    gw.translate(x, y, z);
    this.liste.wand.push(this.faerbe(gw, 0xe8d8b0));
    return this;
  }
  /**
   * Walmdach (alle vier Seiten geneigt) mit Überstand und leicht aufgebogenen Ecken, First entlang x; Traufe auf y.
   * b × t ist die Wandfläche, ueber der Überstand, hoch die Höhe bis zum First, schwung das Aufbiegen der Ecken.
   */
  walmdach(b: number, t: number, h: number, x: number, y: number, z: number, farbe: number = WEISS, ueber = 0.35, schwung = 0.12): this {
    const w = b / 2 + ueber, d = t / 2 + ueber;
    const r = Math.max(0.05, b / 2 - t / 2);
    const A = [-w, schwung, d], B = [w, schwung, d], C = [w, schwung, -d], D = [-w, schwung, -d];
    const mitteVorn = [0, 0, d], mitteHinten = [0, 0, -d];
    // Eckpunkte auf halber Länge der Traufe liegen etwas tiefer: Die Mitte hängt, die Ecken ragen hoch (geschwungene Traufe)
    mitteVorn[1] = 0; mitteHinten[1] = 0;
    const R1 = [-r, h, 0], R2 = [r, h, 0];
    const fl: number[] = [];
    const flaeche = (...p: number[][]) => {
      // Fächer aus dem ersten Punkt; zeigt die Fläche nach unten, wird die Reihenfolge gedreht (Dach ist von außen sichtbar)
      const n = new THREE.Vector3().crossVectors(new THREE.Vector3(...p[1]).sub(new THREE.Vector3(...p[0])), new THREE.Vector3(...p[2]).sub(new THREE.Vector3(...p[0])));
      const q = n.y < 0 ? [...p].reverse() : p;
      for (let i = 1; i < q.length - 1; i++) fl.push(...q[0], ...q[i], ...q[i + 1]);
    };
    // vorn und hinten: Trapez über die Traufe mit Mittelpunkt, damit die Traufe in der Mitte tiefer hängt als an den Ecken
    flaeche(A, mitteVorn, B, R2, R1);
    flaeche(C, mitteHinten, D, R1, R2);
    flaeche(D, A, R1);
    flaeche(B, C, R2);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(fl, 3));
    g.computeVertexNormals();
    g.translate(x, y, z);
    this.liste.dach.push(this.faerbe(g, farbe));
    return this;
  }
  /** Kugel (oder, mit halb = true, Kuppel: obere Hälfte) mit Mittelpunkt (x, y, z) */
  kugel(teil: Teil, r: number, x: number, y: number, z: number, farbe: number, halb = false, sy = 1): this {
    const g = halb ? new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2) : new THREE.SphereGeometry(r, 14, 10);
    if (sy !== 1) g.scale(1, sy, 1);
    g.translate(x, y, z);
    this.liste[teil].push(this.faerbe(g, farbe));
    return this;
  }
  /** Kegeldach mit Fuß auf y */
  kegel(r: number, h: number, x: number, y: number, z: number, farbe: number = WEISS, seiten = 14): this {
    const g = new THREE.ConeGeometry(r, h, seiten, 1);
    g.translate(x, y + h / 2, z);
    this.liste.dach.push(this.faerbe(g, farbe));
    return this;
  }
  teile(name: string): [string, THREE.BufferGeometry][] {
    const aus: [string, THREE.BufferGeometry][] = [];
    for (const teil of Object.keys(this.liste) as Teil[]) {
      const l = this.liste[teil].map(g => (g.index ? g.toNonIndexed() : g));
      if (l.length) aus.push([`${name}_${teil}`, mergeGeometries(l, false)!]);
    }
    return aus;
  }
}

// Farben
const STEIN = 0x8a8c9a, STEIN_DUNKEL = 0x4a4a58, PUTZ = 0xe6d6b0, PUTZ_GELB = 0xf0dc9c, HOLZ = 0x8a5e3a, HOLZ_HELL = 0xb88a58, BALKEN = 0x4a3222, ZIEGEL = 0xa85a42;
const EISEN = 0x5a5a68, GLUT = 0xff7a28, LEDER = 0xb88a58, LEDER_DUNKEL = 0x8a5a34, ROT = 0xd83030, MEHL = 0xe8dcc0;

/** Fachwerkkörper: Erdgeschoss und Obergeschoss, Balkenraster außen, Tür vorn, Fenster */
function koerper(h: Bauer, b: number, stock: number, grund: number, putz: number): void {
  const H = 1.05 * stock, D = 1.7;
  h.box("wand", b - 0.1, 1.05, D, 0, 0.525, 0, grund);
  for (let s = 1; s < stock; s++) h.box("wand", b, 1.05, D + 0.1, 0, 0.525 + 1.05 * s, 0, putz);
  for (let s = 0; s <= stock; s++) h.box("wand", b + 0.04, 0.07, D + 0.14, 0, 1.05 * s, 0, BALKEN);
  for (let i = 0; i <= Math.round(b) * 2; i++) {
    const x = -b / 2 + (i * b) / (Math.round(b) * 2);
    h.box("wand", 0.06, H, 0.05, x, H / 2, D / 2 + 0.07, BALKEN);
  }
  // Fenster (Glas leuchtet leicht) und Tür
  const n = Math.max(2, Math.round(b) - 1);
  for (let s = 0; s < stock; s++) for (let i = 0; i < n; i++) {
    const x = -b / 2 + (i + 0.5) * (b / n);
    if (s === 0 && Math.abs(x - (b % 2 === 0 ? 0.5 : 0)) < 0.55) continue;
    h.box("licht", 0.32, 0.4, 0.04, x, 0.6 + 1.05 * s, D / 2 + 0.07, 0x9fd0ee);
    h.box("wand", 0.42, 0.06, 0.07, x, 0.37 + 1.05 * s, D / 2 + 0.08, BALKEN);
  }
  const tx = b % 2 === 0 ? 0.5 : 0;
  h.box("wand", 0.56, 0.78, 0.07, tx, 0.39, D / 2 + 0.08, 0x6a4a30);
  h.box("wand", 0.66, 0.06, 0.1, tx, 0.81, D / 2 + 0.08, BALKEN);
}

function schmiede(): Bauer {
  const h = new Bauer(), b = 4;
  koerper(h, b, 2, STEIN_DUNKEL, PUTZ);
  h.satteldach(b + 0.2, 1.7, 1.15, 0, 2.1, 0);
  // Esse: Backsteinschornstein mit Glut und Kappe
  h.box("wand", 0.5, 2.3, 0.5, 1.5, 2.7, -0.2, ZIEGEL).box("wand", 0.66, 0.12, 0.66, 1.5, 3.9, -0.2, STEIN_DUNKEL).box("licht", 0.3, 0.05, 0.3, 1.5, 3.97, -0.2, GLUT);
  // offene Esse vorn links: dunkle Nische, Glut
  h.box("wand", 0.8, 0.8, 0.1, -1.2, 0.4, 0.95, 0x2a2430).box("licht", 0.6, 0.32, 0.06, -1.2, 0.28, 1.0, GLUT).box("licht", 0.36, 0.14, 0.06, -1.2, 0.3, 1.04, 0xffd060);
  // Amboss auf dem Klotz, Hammer
  h.zyl("ding", 0.2, 0.24, 0.34, 1.5, 0, 1.2, HOLZ);
  h.box("ding", 0.5, 0.14, 0.24, 1.5, 0.42, 1.2, EISEN).box("ding", 0.22, 0.12, 0.2, 1.5, 0.54, 1.2, EISEN).box("ding", 0.26, 0.07, 0.18, 1.75, 0.45, 1.2, EISEN);
  h.box("ding", 0.05, 0.4, 0.05, 1.2, 0.5, 1.28, HOLZ, 0, 0.9);
  // Hängeschild mit Amboss
  h.box("ding", 0.5, 0.05, 0.05, -1.7, 1.22, 0.98, EISEN).box("ding", 0.34, 0.34, 0.04, -1.5, 1.0, 1.0, 0x3a3a46).box("ding", 0.2, 0.08, 0.05, -1.5, 1.04, 1.03, 0xc8ccd8);
  // Fässer mit Wasser zum Abschrecken
  h.zyl("ding", 0.17, 0.2, 0.4, -1.75, 0, 1.15, HOLZ_HELL);
  return h;
}

function handwerker(): Bauer {
  const h = new Bauer(), b = 4;
  koerper(h, b, 2, HOLZ_HELL, 0xc8a878);
  h.satteldach(b + 0.2, 1.7, 1.15, 0, 2.1, 0);
  // Hakenbrett mit Bärenfalle und Netz
  h.box("ding", 0.8, 0.8, 0.05, -1.3, 0.55, 0.98, HOLZ);
  h.box("ding", 0.5, 0.06, 0.2, -1.3, 0.3, 1.05, EISEN).box("ding", 0.4, 0.05, 0.05, -1.3, 0.34, 1.05, 0xe8ecf4);
  h.box("ding", 0.6, 0.36, 0.03, -1.3, 0.72, 1.02, 0xc8b890);
  // Geweih über der Tür
  h.box("ding", 0.6, 0.05, 0.06, 0.5, 0.97, 1.0, 0xe8dcb8).box("ding", 0.05, 0.25, 0.05, 0.22, 1.1, 1.0, 0xe8dcb8).box("ding", 0.05, 0.25, 0.05, 0.78, 1.1, 1.0, 0xe8dcb8);
  // Angelruten und bunte Köder rechts
  h.box("ding", 0.04, 1.8, 0.04, 1.7, 1.0, 1.0, HOLZ, 0, -0.18).box("ding", 0.04, 1.7, 0.04, 1.45, 0.95, 1.0, BALKEN, 0, -0.2);
  for (const [x, y, c] of [[1.55, 0.9, 0xe04848], [1.6, 0.6, 0xf0d040], [1.4, 0.45, 0x48a8e0]] as [number, number, number][]) h.box("ding", 0.07, 0.1, 0.05, x, y, 1.05, c);
  // Fallenkäfig und Seilrolle
  h.box("ding", 0.45, 0.35, 0.35, 1.1, 0.18, 1.25, HOLZ);
  h.rolle("ding", 0.16, 0.2, -0.35, 0.16, 1.2, 0xc8b070);
  // Schild mit Fisch
  h.box("ding", 0.5, 0.05, 0.05, 1.5, 1.32, 0.98, EISEN).box("ding", 0.36, 0.3, 0.04, 1.58, 1.1, 1.0, HOLZ).box("ding", 0.2, 0.1, 0.05, 1.56, 1.1, 1.03, 0x78b8e8);
  return h;
}

function gerberei(): Bauer {
  const h = new Bauer(), b = 5;
  koerper(h, b, 2, PUTZ, 0xd8c098);
  h.satteldach(b + 0.2, 1.7, 1.0, 0, 2.1, 0);
  // Felle auf Spannrahmen links an der Wand
  for (const [x, c] of [[-1.9, LEDER], [-1.3, LEDER_DUNKEL]] as [number, number][]) {
    h.box("ding", 0.5, 0.78, 0.03, x, 0.5, 1.0, HOLZ).box("ding", 0.36, 0.66, 0.04, x, 0.5, 1.03, c);
  }
  // Trockenstange mit Lederstreifen rechts
  h.box("ding", 0.05, 1.1, 0.05, 0.9, 0.55, 1.2, HOLZ).box("ding", 0.05, 1.1, 0.05, 2.1, 0.55, 1.2, HOLZ).box("ding", 1.3, 0.05, 0.05, 1.5, 1.05, 1.2, HOLZ);
  for (const [x, l, c] of [[1.1, 0.55, 0xa8764a], [1.35, 0.7, 0xc89a68], [1.65, 0.45, 0x8a5a34], [1.9, 0.6, 0xb8864e]] as [number, number, number][]) h.box("ding", 0.1, l, 0.03, x, 1.02 - l / 2, 1.2, c);
  // Gerberfässer
  h.zyl("ding", 0.2, 0.22, 0.42, -0.4, 0, 1.2, 0x6a4a30).zyl("ding", 0.18, 0.2, 0.36, 0.1, 0, 1.25, 0x7a5234);
  h.zyl("licht", 0.17, 0.17, 0.02, -0.4, 0.42, 1.2, 0x8a5a24);
  // Schild mit Fell
  h.box("ding", 0.45, 0.05, 0.05, 0.4, 1.26, 0.98, EISEN).box("ding", 0.34, 0.3, 0.04, 0.5, 1.06, 1.0, HOLZ).box("ding", 0.22, 0.2, 0.05, 0.5, 1.06, 1.03, LEDER);
  return h;
}

function muehle(): Bauer {
  const h = new Bauer();
  // gemauerter Turm, nach oben schmaler, Holzkopf, Kegeldach
  h.zyl("wand", 0.85, 1.25, 3.4, 0, 0, 0, STEIN, 18);
  for (let i = 0; i < 5; i++) h.zyl("wand", 0.88 - i * 0.12, 0.93 - i * 0.12 + 0.34, 0.04, 0, 0.5 + i * 0.6, 0, 0x6a6c7c, 18);
  h.zyl("wand", 1.0, 0.92, 0.7, 0, 3.4, 0, HOLZ_HELL, 14);
  h.kegel(1.15, 1.5, 0, 4.1, 0, WEISS, 14);
  h.box("wand", 0.56, 0.95, 0.12, 0, 0.48, 1.22, 0x6a4a30).box("wand", 0.66, 0.06, 0.14, 0, 0.98, 1.22, BALKEN);
  h.box("licht", 0.28, 0.42, 0.06, 0, 2.0, 1.02, 0x9fd0ee);
  // Flügel vorn: vier Arme mit Segeltuch um die Nabe (liegt vorn am Kopf)
  const ny = 3.65, nz = 1.1;
  h.box("ding", 0.24, 0.24, 0.2, 0, ny, nz, EISEN);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const dx = Math.sin(a), dy = Math.cos(a);
    h.box("ding", 0.1, 2.5, 0.06, dx * 1.35, ny + dy * 1.35, nz + 0.02, HOLZ, 0, -a);
    // Segeltuch an der einen Seite des Arms
    const px = Math.cos(a) * 0.22, py = -Math.sin(a) * 0.22;
    h.box("tuch", 0.42, 1.6, 0.03, dx * 1.6 + px, ny + dy * 1.6 + py, nz + 0.06, MEHL, 0, -a);
  }
  // Mehlsäcke und ein Wagenrad
  for (const [x, z, c] of [[-0.75, 1.5, MEHL], [-0.45, 1.55, 0xd8c8a0], [0.8, 1.5, 0xe8dcb8]] as [number, number, number][]) {
    h.box("ding", 0.3, 0.38, 0.26, x, 0.19, z, c);
  }
  h.zyl("ding", 0.3, 0.3, 0.06, 1.4, 0.3, 1.45, HOLZ);
  return h;
}

function baeckerei(): Bauer {
  const h = new Bauer(), b = 5;
  koerper(h, b, 3, PUTZ_GELB, PUTZ_GELB);
  h.satteldach(b + 0.2, 1.7, 1.55, 0, 3.15, 0);
  // Backsteinkamin mit Rauchfang
  h.box("wand", 0.5, 2.4, 0.5, 1.7, 3.8, -0.3, ZIEGEL).box("wand", 0.66, 0.12, 0.66, 1.7, 5.05, -0.3, 0x7a6a62);
  // Markise rot-weiß über dem Erdgeschoss
  for (let i = 0; i < b * 2; i++) {
    const x = -b / 2 + 0.25 + i * 0.5;
    h.box("tuch", 0.5, 0.05, 0.62, x, 1.02, 1.2, i % 2 ? ROT : 0xf8f0e0, 0, i % 2 ? 0.0 : 0.0);
  }
  // Schaufenster mit Broten, die leuchten leicht
  h.box("licht", 0.9, 0.5, 0.04, -1.2, 0.5, 0.96, 0xfff0c0);
  for (const [x, c] of [[-1.5, 0xc8883c], [-1.2, 0xb0742c], [-0.9, 0xd8a050]] as [number, number][]) h.box("ding", 0.22, 0.14, 0.14, x, 0.34, 1.02, c);
  // Brotkörbe und Mehlsack vor der Tür
  for (const x of [1.0, 1.55]) {
    h.box("ding", 0.4, 0.22, 0.3, x, 0.11, 1.25, 0xc8a060);
    h.box("ding", 0.14, 0.12, 0.12, x - 0.1, 0.28, 1.25, 0xd8a050).box("ding", 0.14, 0.12, 0.12, x + 0.1, 0.28, 1.25, 0xd8a050);
  }
  h.box("ding", 0.3, 0.4, 0.26, -2.2, 0.2, 1.1, 0xf0ead0);
  // Schild mit Brezel
  h.box("ding", 0.5, 0.05, 0.05, 1.9, 1.2, 0.98, EISEN).box("ding", 0.36, 0.34, 0.04, 2.0, 0.98, 1.0, 0xa87848).box("ding", 0.2, 0.16, 0.05, 2.0, 0.98, 1.03, 0xc8883c);
  return h;
}

/** Alle Handwerkshäuser als Teile für den Bausatz: Name → Geometrie (»hw_schmiede_wand« …) */
export function handwerkTeile(): Map<string, THREE.BufferGeometry> {
  const m = new Map<string, THREE.BufferGeometry>();
  for (const [name, bau] of [["hw_schmiede", schmiede], ["hw_handwerker", handwerker], ["hw_gerberei", gerberei], ["hw_muehle", muehle], ["hw_baeckerei", baeckerei]] as const) {
    for (const [n, g] of bau().teile(name)) m.set(n, g);
  }
  return m;
}
