/**
 * Straßen als Belag auf dem Gelände: aus den Straßenfeldern entsteht ein Abstandsfeld (Abstand jedes
 * Punkts zur Straßenmitte), das Gelände wird damit ein zweites Mal gezeichnet. So liegen die Wege ohne
 * Stufen auf dem Boden, Knicke werden zu Bögen, und Rand und Pflaster entstehen im Shader.
 */
import * as THREE from "three";

/** Bildpunkte je Feld */
export const FEIN = 6;

export interface Wegfeld { daten: Uint8Array; breite: number; hoehe: number; i0: number; j0: number }

/**
 * Abstandsfeld der Straßen, nur über ihrem Ausschnitt. Wert 255 = ein Feld oder mehr von der Mitte entfernt.
 * Gezeichnet werden je Feld halbe Stücke zu den Nachbarn; ein reiner Knick wird ein Bogen, vier
 * zusammenliegende Felder werden eine Fläche (Platz).
 */
export function wegFeld(strasse: Uint8Array, n: number): Wegfeld | null {
  let i0 = n, j0 = n, i1 = -1, j1 = -1;
  for (let k = 0; k < n * n; k++) if (strasse[k]) {
    const i = k % n, j = Math.floor(k / n);
    i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
  }
  if (i1 < 0) return null;
  i0 -= 1; j0 -= 1; i1 += 1; j1 += 1;
  const breite = (i1 - i0 + 1) * FEIN, hoehe = (j1 - j0 + 1) * FEIN;
  const daten = new Uint8Array(breite * hoehe).fill(255);
  const ist = (i: number, j: number) => i >= 0 && j >= 0 && i < n && j < n && strasse[j * n + i] === 1;

  const setze = (x: number, y: number, d: number) => {
    const k = y * breite + x, w = Math.round(Math.min(1, d) * 255);
    if (w < daten[k]) daten[k] = w;
  };
  // Stück von a nach b (in Feldern, Feldmitte = ganze Zahl + 0,5)
  const strich = (ax: number, ay: number, bx: number, by: number) => {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - 1 - i0) * FEIN)), x1 = Math.min(breite - 1, Math.ceil((Math.max(ax, bx) + 1 - i0) * FEIN));
    const y0 = Math.max(0, Math.floor((Math.min(ay, by) - 1 - j0) * FEIN)), y1 = Math.min(hoehe - 1, Math.ceil((Math.max(ay, by) + 1 - j0) * FEIN));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = i0 + (x + 0.5) / FEIN - ax, py = j0 + (y + 0.5) / FEIN - ay;
      const t = l2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / l2)) : 0;
      setze(x, y, Math.hypot(px - dx * t, py - dy * t));
    }
  };

  for (let k = 0; k < n * n; k++) if (strasse[k]) {
    const i = k % n, j = Math.floor(k / n), x = i + 0.5, y = j + 0.5;
    const arme = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => ist(i + a, j + b));
    const knick = arme.length === 2 && arme[0][0] * arme[1][0] + arme[0][1] * arme[1][1] === 0;
    if (knick) {
      // Bogen von der Mitte der einen Kante zur Mitte der anderen, das Feld ist der Stützpunkt
      const [[a, b], [c, d]] = arme;
      let vx = x + a / 2, vy = y + b / 2;
      for (let s = 1; s <= 8; s++) {
        const t = s / 8, u = 1 - t;
        const nx = u * u * (x + a / 2) + 2 * u * t * x + t * t * (x + c / 2), ny = u * u * (y + b / 2) + 2 * u * t * y + t * t * (y + d / 2);
        strich(vx, vy, nx, ny);
        vx = nx; vy = ny;
      }
    } else if (arme.length) for (const [a, b] of arme) strich(x, y, x + a / 2, y + b / 2);
    else strich(x, y, x, y);
    if (ist(i + 1, j) && ist(i, j + 1) && ist(i + 1, j + 1))
      for (let py = (j - j0) * FEIN + FEIN / 2; py < (j - j0 + 1) * FEIN + FEIN / 2; py++)
        for (let px = (i - i0) * FEIN + FEIN / 2; px < (i - i0 + 1) * FEIN + FEIN / 2; px++) setze(px, py, 0);
  }
  return { daten, breite, hoehe, i0, j0 };
}

export class Strassen {
  gruppe = new THREE.Group();
  private uniforms = { uWeg: { value: null as THREE.DataTexture | null }, uEcke: { value: new THREE.Vector2() }, uMass: { value: new THREE.Vector2(1, 1) } };
  private stoff = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  private stuecke: { netz: THREE.Mesh; box: THREE.Box3 }[] = [];
  private stand = "";

  /** `boden`: die Geländekacheln, deren Form der Belag übernimmt */
  constructor(private n: number, private zelle: number, boden: THREE.Object3D[]) {
    this.stoff.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWp;")
        .replace("#include <project_vertex>", "#include <project_vertex>\n  vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
varying vec3 vWp;
uniform sampler2D uWeg;
uniform vec2 uEcke;
uniform vec2 uMass;`)
        .replace("#include <color_fragment>", `#include <color_fragment>
  vec2 uvWeg = (vWp.xz - uEcke) / uMass;
  if (uvWeg.x < 0.0 || uvWeg.y < 0.0 || uvWeg.x > 1.0 || uvWeg.y > 1.0) discard;
  float d = texture2D(uWeg, uvWeg).r;
  float weich = max(fwidth(d), 0.015);
  float deck = 1.0 - smoothstep(0.47 - weich, 0.47 + weich, d);
  if (deck < 0.01) discard;
  // Kopfsteine in versetzten Reihen; aus der Ferne wird das Muster zur ruhigen Fläche
  vec2 p = vWp.xz / 1.3;
  p.x += 0.5 * mod(floor(p.y), 2.0);
  float stein = fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453);
  vec2 f = abs(fract(p) - 0.5);
  float fuge = smoothstep(0.38, 0.5, max(f.x, f.y));
  float nah = 1.0 - smoothstep(0.25, 0.7, fwidth(p.x));
  vec3 pflaster = vec3(0.50, 0.40, 0.25) * (1.0 + nah * (0.18 * (stein - 0.5) - 0.22 * fuge));
  vec3 rand = vec3(0.24, 0.18, 0.11);
  diffuseColor.rgb = mix(pflaster, rand, smoothstep(0.36 - weich, 0.36 + weich, d));
  diffuseColor.a = deck;`);
    };
    for (const k of boden) {
      const vorlage = k as THREE.Mesh;
      vorlage.geometry.computeBoundingBox();
      const netz = new THREE.Mesh(vorlage.geometry, this.stoff);
      netz.position.copy(vorlage.position);
      netz.receiveShadow = true;
      netz.visible = false;
      this.stuecke.push({ netz, box: vorlage.geometry.boundingBox!.clone().translate(vorlage.position) });
      this.gruppe.add(netz);
    }
  }

  setze(strasse: Uint8Array) {
    let summe = 0, anzahl = 0;
    for (let k = 0; k < strasse.length; k++) if (strasse[k]) { summe = (summe * 31 + k) % 1_000_000_007; anzahl++; }
    const stand = `${anzahl}.${summe}`;
    if (stand === this.stand) return;
    this.stand = stand;
    const feld = wegFeld(strasse, this.n);
    this.uniforms.uWeg.value?.dispose();
    this.uniforms.uWeg.value = null;
    if (!feld) { for (const s of this.stuecke) s.netz.visible = false; return; }
    const tex = new THREE.DataTexture(feld.daten, feld.breite, feld.hoehe, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    const h2 = (this.n * this.zelle) / 2;
    this.uniforms.uWeg.value = tex;
    this.uniforms.uEcke.value.set(feld.i0 * this.zelle - h2, feld.j0 * this.zelle - h2);
    this.uniforms.uMass.value.set((feld.breite / FEIN) * this.zelle, (feld.hoehe / FEIN) * this.zelle);
    const ecke = this.uniforms.uEcke.value, mass = this.uniforms.uMass.value;
    for (const s of this.stuecke)
      s.netz.visible = s.box.max.x > ecke.x && s.box.min.x < ecke.x + mass.x && s.box.max.z > ecke.y && s.box.min.z < ecke.y + mass.y;
  }

  entsorge() {
    this.uniforms.uWeg.value?.dispose();
    this.stoff.dispose();
  }
}
