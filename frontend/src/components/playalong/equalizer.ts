/**
 * Play-Along: die Equalizer-Türme links und rechts der Bühne.
 *
 * Jeder Turm ist ein Stapel einzelner LED-Segmente wie an einer Stereoanlage:
 * unten violett, über Pink und Orange bis hellgelb oben. Nicht leuchtende
 * Segmente bleiben als dunkles Glas stehen — so ist jeder Turm ein fester
 * Körper und nicht durchsichtig. Oben schwebt eine Spitzenkappe, die kurz
 * hält und dann fällt; dahinter glimmt ein Lichthof, auf dem Boden ein
 * schwacher Spiegel.
 *
 * Alles sind InstancedMeshes (ein Draw-Call je Ebene). Pegel kommen von der
 * Bühne: `schlag()` je Taktschlag, `treffer()` je gespielter Note.
 */
import * as THREE from "three";

const JE_SEITE = 18;
const SEGMENTE = 12;
const SEG_H = 0.17;
const SEG_LUECKE = 0.06;
const BREITE = 0.6;
const ABSTAND_Z = 2.1;

const VERLAUF = [
  { bei: 0, farbe: new THREE.Color("#6d28d9") },
  { bei: 0.45, farbe: new THREE.Color("#db2777") },
  { bei: 0.75, farbe: new THREE.Color("#f97316") },
  { bei: 1, farbe: new THREE.Color("#fde68a") },
];

function verlauf(t: number, ziel: THREE.Color) {
  for (let i = 1; i < VERLAUF.length; i++) {
    if (t <= VERLAUF[i].bei) {
      const a = VERLAUF[i - 1], b = VERLAUF[i];
      return ziel.copy(a.farbe).lerp(b.farbe, (t - a.bei) / (b.bei - a.bei));
    }
  }
  return ziel.copy(VERLAUF[VERLAUF.length - 1].farbe);
}

export class Equalizer {
  readonly gruppe = new THREE.Group();
  private segmente: THREE.InstancedMesh;
  private spiegel: THREE.InstancedMesh;
  private kappen: THREE.InstancedMesh;
  private hoefe: THREE.InstancedMesh;
  private sockel: THREE.InstancedMesh;
  private pegel = new Float32Array(JE_SEITE * 2);
  private ziel = new Float32Array(JE_SEITE * 2);
  private spitze = new Float32Array(JE_SEITE * 2);
  private spitzeHalt = new Float32Array(JE_SEITE * 2);
  private spitzeV = new Float32Array(JE_SEITE * 2);
  private hell: THREE.Color[] = [];
  private dunkel: THREE.Color[] = [];
  private breiteBuehne = 1;
  private m = new THREE.Object3D();
  private c = new THREE.Color();
  private zeit = 0;

  constructor(glow: THREE.Texture) {
    const n = JE_SEITE * 2;
    const segGeo = new THREE.BoxGeometry(BREITE, SEG_H, BREITE * 0.75);
    const opak = () => new THREE.MeshBasicMaterial({ toneMapped: false });
    this.segmente = new THREE.InstancedMesh(segGeo, opak(), n * SEGMENTE);
    this.spiegel = new THREE.InstancedMesh(segGeo, new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }), n * SEGMENTE);
    this.kappen = new THREE.InstancedMesh(new THREE.BoxGeometry(BREITE * 1.08, SEG_H * 0.45, BREITE * 0.8), opak(), n);
    this.hoefe = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }), n);
    this.sockel = new THREE.InstancedMesh(new THREE.BoxGeometry(BREITE * 1.3, 0.18, BREITE * 1.05),
      new THREE.MeshBasicMaterial({ color: 0x1a0b33 }), n);

    for (let k = 0; k < SEGMENTE; k++) {
      const h = verlauf(k / (SEGMENTE - 1), new THREE.Color());
      this.hell.push(h.clone().multiplyScalar(1.15));
      this.dunkel.push(h.clone().multiplyScalar(0.13));
    }
    for (let i = 0; i < n; i++) {
      this.kappen.setColorAt(i, new THREE.Color("#fff7d6"));
      this.ziel[i] = this.pegel[i] = 0.15;
    }
    this.segmente.frustumCulled = this.spiegel.frustumCulled = this.kappen.frustumCulled = this.hoefe.frustumCulled = false;
    this.gruppe.add(this.hoefe, this.spiegel, this.sockel, this.segmente, this.kappen);
  }

  setzeBreite(b: number) {
    this.breiteBuehne = b;
  }

  private lage(i: number) {
    const seite = i < JE_SEITE ? -1 : 1, j = i % JE_SEITE;
    // vorne erst an der Trefferlinie anfangen, damit kein Turm ins Bild ragt
    return { x: seite * (this.breiteBuehne / 2 + 2.3 + j * 0.06), z: -0.5 - j * ABSTAND_Z, j };
  }

  /** Neuer Taktschlag: frische Ziele, vorne (»Bass«) kräftiger. */
  schlag(staerke: number, imStueck: boolean) {
    for (let i = 0; i < this.ziel.length; i++) {
      const j = i % JE_SEITE;
      const bass = 1 - j / JE_SEITE * 0.45;
      const welle = 0.5 + 0.5 * Math.sin(j * 0.55 + this.zeit * 1.7);
      const roh = imStueck ? 0.2 + (0.4 * Math.random() + 0.25 * welle) * staerke * bass : 0.1 + 0.2 * Math.random() * staerke;
      this.ziel[i] = Math.max(this.ziel[i], Math.min(1, roh));
    }
  }

  /** Eine Note wurde gespielt: die Türme auf der Seite der Spur springen. */
  treffer(x: number) {
    const seite = x < 0 ? 0 : 1;
    for (let j = 0; j < JE_SEITE; j++) {
      const i = seite * JE_SEITE + j;
      this.ziel[i] = Math.min(0.95, this.ziel[i] + 0.08 + Math.random() * 0.14 * (1 - j / JE_SEITE));
    }
  }

  update(dt: number) {
    this.zeit += dt;
    const n = this.pegel.length;
    for (let i = 0; i < n; i++) {
      const { x, z, j } = this.lage(i);
      // schnell hoch, langsam runter; ein leises Atmen, damit nichts stillsteht
      const atmen = 0.03 * Math.sin(this.zeit * 2.3 + i * 1.7);
      const ziel = Math.max(0.06, this.ziel[i] + atmen);
      const p = this.pegel[i];
      this.pegel[i] = ziel > p ? p + (ziel - p) * Math.min(1, dt * 28) : p + (ziel - p) * Math.min(1, dt * 3.2);
      this.ziel[i] += (0.12 - this.ziel[i]) * Math.min(1, dt * 2.4);

      const an = Math.round(this.pegel[i] * SEGMENTE);
      // Spitzenkappe: hält kurz, fällt dann beschleunigt
      if (an / SEGMENTE >= this.spitze[i]) {
        this.spitze[i] = an / SEGMENTE;
        this.spitzeHalt[i] = 0.35;
        this.spitzeV[i] = 0;
      } else if ((this.spitzeHalt[i] -= dt) <= 0) {
        this.spitzeV[i] += dt * 2.2;
        this.spitze[i] = Math.max(an / SEGMENTE, this.spitze[i] - this.spitzeV[i] * dt);
      }

      const nebel = 1 - Math.min(0.55, j / JE_SEITE * 0.6);
      for (let k = 0; k < SEGMENTE; k++) {
        const y = 0.18 + SEG_H / 2 + k * (SEG_H + SEG_LUECKE);
        const idx = i * SEGMENTE + k;
        this.m.position.set(x, y, z);
        this.m.scale.set(1, 1, 1);
        this.m.updateMatrix();
        this.segmente.setMatrixAt(idx, this.m.matrix);
        const leuchtet = k < an;
        // das oberste leuchtende Segment etwas heller — wie ein Glühen an der Kante
        this.c.copy(leuchtet ? this.hell[k] : this.dunkel[k]);
        if (leuchtet && k === an - 1) this.c.multiplyScalar(1.25);
        this.segmente.setColorAt(idx, this.c.multiplyScalar(leuchtet ? 1 : nebel));
        // Spiegel unter dem Boden, nur leuchtende Segmente
        this.m.position.set(x, -y, z);
        this.m.updateMatrix();
        this.spiegel.setMatrixAt(idx, this.m.matrix);
        this.spiegel.setColorAt(idx, leuchtet ? this.c.copy(this.hell[k]).multiplyScalar(0.6 * (1 - k / SEGMENTE)) : this.c.setRGB(0, 0, 0));
      }
      const spitzeY = 0.18 + this.spitze[i] * SEGMENTE * (SEG_H + SEG_LUECKE) + SEG_H * 0.35;
      this.m.position.set(x, spitzeY, z);
      this.m.updateMatrix();
      this.kappen.setMatrixAt(i, this.m.matrix);

      this.m.position.set(x, 0.09, z);
      this.m.updateMatrix();
      this.sockel.setMatrixAt(i, this.m.matrix);

      const hoehe = 0.4 + this.pegel[i] * SEGMENTE * (SEG_H + SEG_LUECKE);
      this.m.position.set(x, hoehe * 0.55, z - 0.5);
      this.m.scale.set(BREITE * 4.2, hoehe * 1.5 + 1.2, 1);
      this.m.updateMatrix();
      this.hoefe.setMatrixAt(i, this.m.matrix);
      this.hoefe.setColorAt(i, verlauf(Math.min(1, this.pegel[i] * 1.1), this.c).multiplyScalar(0.18 + this.pegel[i] * 0.45));
    }
    for (const im of [this.segmente, this.spiegel, this.kappen, this.sockel, this.hoefe]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    for (const im of [this.segmente, this.spiegel, this.kappen, this.sockel, this.hoefe]) {
      im.geometry.dispose();
      (im.material as THREE.Material).dispose();
    }
  }
}
