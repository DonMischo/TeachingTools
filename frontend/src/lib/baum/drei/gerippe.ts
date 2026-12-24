/**
 * Gerüst → Grafikkarte. Alle Daten der Knoten liegen in einer Textur, die Eckpunkte des Holzes und die Blätter
 * merken sich nur ihre Knotennummer. Der Shader rechnet daraus Ort und Dicke für jedes Alter.
 *
 * Texel je Knoten: 0 Ort, Geburt · 1 Eltern, Geburt der Eltern, Tod, Biegsamkeit · 2 Querachse, Weg entlang des
 * Astes · 3 Längsachse, Zufall je Ast · 4 und 5 Dicke zu acht Zeitpunkten · 6 Schaft, Rindenwiederholung · 7 frei
 */
import * as THREE from "three";
import { dicken, STUFEN, type Geruest } from "./wuchs";
import { datenTextur } from "./kit";

export interface Gerippe {
  knoten: THREE.DataTexture;
  geometrie: THREE.BufferGeometry;
  dicke: Float32Array;
}

/** stammR: größter Stammhalbmesser in m, für Seitenzahl und Rindenmaßstab; faktor: Wurzeln sind dünner als der Stamm */
export function baueGerippe(g: Geruest, stammR: number, seiten = 1): Gerippe {
  const d = dicken(g), voll = STUFEN - 1, daten = new Float32Array(g.n * 32);
  // Hauptkind: führt den Ast fort (Schaft vor Dicke vor Lebensdauer)
  const letzte = Float32Array.from(g.geburt);
  for (let i = g.n - 1; i > 0; i--) letzte[g.eltern[i]] = Math.max(letzte[g.eltern[i]], letzte[i]);
  const haupt = new Int32Array(g.n).fill(-1);
  for (let i = 0; i < g.n; i++) {
    let best = -1, wert = -1;
    for (const k of g.kinder[i]) {
      const w = (g.schaft[k] ? 100 : 0) + d[k * STUFEN + voll] * 3 + letzte[k] + Math.min(g.tod[k], 1);
      if (w > wert) { wert = w; best = k; }
    }
    haupt[i] = best;
  }
  const ketten: number[][] = [];
  const starts = [0];
  for (let i = 0; i < g.n; i++) for (const k of g.kinder[i]) if (k !== haupt[i]) starts.push(k);
  for (const s of starts) { const c: number[] = []; for (let i = s; i >= 0; i = haupt[i]) c.push(i); ketten.push(c); }
  // Dickste zuerst: Schwache Geräte lassen die letzten weg
  ketten.sort((a, b) => d[b[0] * STUFEN + voll] - d[a[0] * STUFEN + voll]);

  const aKnoten: number[] = [], aRing: number[] = [], aUv: number[] = [], aAnsatz: number[] = [], index: number[] = [];
  const T = new THREE.Vector3(), U = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), q = new THREE.Quaternion(), T0 = new THREE.Vector3();
  const punkt = (i: number, v: THREE.Vector3) => v.fromArray(g.ort, i * 3);
  let nr = 0;
  for (const c of ketten) {
    const R = d[c[0] * STUFEN + voll] * stammR, verh = d[c[0] * STUFEN + voll];
    const n = Math.max(3, Math.round((verh > .5 ? 30 : verh > .2 ? 14 : verh > .08 ? 8 : verh > .035 ? 5 : 3) * (verh > .035 ? seiten : 1)));
    const wieder = Math.max(1, Math.round(6.283 * R)), laenge = wieder / Math.max(.02, 6.283 * R), zufall = (Math.sin(++nr * 12.9898) * 43758.5453) % 1;
    let weg = 0;
    const ringe = c[0] === 0 ? c : [-1, ...c]; // -1 = Ansatz im Elternast
    ringe.forEach((i, j) => {
      const k = i < 0 ? c[0] : i;
      if (i >= 0) {
        const vor = g.eltern[i] >= 0 ? punkt(g.eltern[i], Q) : Q.set(0, -1, 0);
        punkt(haupt[i] >= 0 ? haupt[i] : i, T); punkt(i, P);
        if (g.eltern[i] >= 0) weg += P.distanceTo(vor);
        T.sub(g.eltern[i] >= 0 ? vor : P.clone().setY(P.y - .01));
        if (T.lengthSq() < 1e-14) T.set(0, 1, 0);
        T.normalize();
        // Querachse ohne Verdrehung mitführen
        if (j === 0 || (j === 1 && c[0] !== 0)) { U.set(1, 0, 0); if (Math.abs(T.x) > .85) U.set(0, 0, 1); }
        else U.applyQuaternion(q.setFromUnitVectors(T0, T));
        U.addScaledVector(T, -U.dot(T)).normalize();
        T0.copy(T);
        const o = i * 32, p = g.eltern[i];
        daten.set([P.x, P.y, P.z, g.geburt[i], p, p < 0 ? 0 : g.geburt[p], g.tod[i], Math.pow(1 - Math.min(1, d[i * STUFEN + voll]), 2.5),
          U.x, U.y, U.z, weg, T.x, T.y, T.z, Math.abs(zufall)], o);
        for (let s = 0; s < STUFEN; s++) daten[o + 16 + s] = d[i * STUFEN + s];
        daten[o + 24] = g.schaft[i]; daten[o + 25] = wieder;
      }
      for (let s = 0; s <= n; s++) {
        const w = s / n * Math.PI * 2;
        aKnoten.push(k); aRing.push(Math.cos(w), Math.sin(w)); aUv.push(s / n * wieder, (i < 0 ? 0 : weg) * laenge); aAnsatz.push(i < 0 ? 1 : 0);
      }
      if (j) {
        const a = aKnoten.length - 2 * (n + 1), b = a + n + 1;
        for (let s = 0; s < n; s++) index.push(a + s, a + s + 1, b + s, a + s + 1, b + s + 1, b + s);
      }
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(aKnoten.length * 3), 3));
  geo.setAttribute("aKnoten", new THREE.Float32BufferAttribute(aKnoten, 1));
  geo.setAttribute("aRing", new THREE.Float32BufferAttribute(aRing, 2));
  geo.setAttribute("aUv", new THREE.Float32BufferAttribute(aUv, 2));
  geo.setAttribute("aAnsatz", new THREE.Float32BufferAttribute(aAnsatz, 1));
  geo.setIndex(index);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return { knoten: datenTextur(daten), geometrie: geo, dicke: d };
}
