/** Kabel aus einzelnen gummierten Adern: Sie laufen nebeneinander her und drehen sich von der einen Buchse zur anderen. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { KabelRaum, PortRaum, V3 } from "@/lib/pcbau/raum";
import { Satz, type Guete, type Stoffe } from "./kit";

const v = (p: V3) => new THREE.Vector3(...p);
/** Länge des Steckers vor der Buchse */
const STECKER = 1.5;
export const steckerBreite = (k: KabelRaum) => k.adern.spalten * k.adern.abstand + .3;

export function stecker(st: Stoffe, k: KabelRaum, p: PortRaum): THREE.Group {
  const b = steckerBreite(k), h = k.adern.reihen * k.adern.abstand + .28, s = new Satz(st.guete);
  s.quader(st.kunst, b, h, STECKER, 0, 0, STECKER / 2 - .25, .09).quader(st.kunstGrau, b * .3, .12, .8, 0, h / 2 + .06, .55, .04);
  for (let i = 0; i < k.adern.spalten; i++) s.quader(st.kunstGrau, .05, h * .9, .5, (i - (k.adern.spalten - 1) / 2) * k.adern.abstand + k.adern.abstand / 2, 0, STECKER - .3);
  const g = s.bau(), z = v(p.raus), x = v(p.quer); g.position.copy(v(p.ort)); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
  return g;
}

/** Bahn vom ersten zum zweiten Stecker, oder ein loses Ende, das auf der Abdeckung ausläuft */
export function bahn(a: PortRaum, k: KabelRaum, b: PortRaum | null, vomEnde: boolean): { kurve: THREE.CatmullRomCurve3; quer: [THREE.Vector3, THREE.Vector3] } {
  const start = v(a.ort).addScaledVector(v(a.raus), STECKER - .3), los = start.clone().addScaledVector(v(a.raus), 1.1);
  if (b) {
    const ziel = v(b.ort).addScaledVector(v(b.raus), STECKER - .3);
    return { kurve: new THREE.CatmullRomCurve3([start, los, ...k.ueber.map(v), ziel.clone().addScaledVector(v(b.raus), 1.1), ziel], false, "centripetal"), quer: [v(a.quer), v(b.quer)] };
  }
  // Loses Ende: ein Stück Weg Richtung Ziel, dann hebt es sich dem Bauenden entgegen
  const weg = (vomEnde ? [...k.ueber].reverse() : k.ueber).slice(0, 1).map(v), letzt = (weg[0] ?? los).clone();
  return { kurve: new THREE.CatmullRomCurve3([start, los, letzt.clone().add(new THREE.Vector3(.6, 0, 2.2)), letzt.clone().add(new THREE.Vector3(2.4, -.8, 5.2))], false, "centripetal"), quer: [v(a.quer), v(a.quer)] };
}

/** Verschmolzene Adern samt Kämmen. Die Dreiecke liegen der Länge nach, damit das Kabel von vorn nach hinten wachsen kann. */
export function strang(st: Stoffe, k: KabelRaum, w: ReturnType<typeof bahn>, stoffe: Map<string, THREE.MeshStandardMaterial>, guete: Guete): THREE.Group {
  const { spalten, reihen, abstand, r } = k.adern, laenge = w.kurve.getLength(), n = Math.max(12, Math.round(laenge * [1, 1.6, 2.2][guete])), ecken = [5, 6, 8][guete];
  const mitte = w.kurve.getSpacedPoints(n), quer: THREE.Vector3[] = [], hoch: THREE.Vector3[] = [], q = w.quer[0].clone(), dreh = new THREE.Quaternion(), vor = new THREE.Vector3(), tangenten: THREE.Vector3[] = [];
  // Die Querachse wandert ohne Eigendrehung mit dem Verlauf; was am Ziel an Winkel fehlt, verteilt sich über die ganze Länge
  for (let i = 0; i <= n; i++) {
    const t = mitte[Math.min(n, i + 1)].clone().sub(mitte[Math.max(0, i - 1)]).normalize(); if (i) q.applyQuaternion(dreh.setFromUnitVectors(vor, t));
    q.addScaledVector(t, -q.dot(t)).normalize(); vor.copy(t); tangenten.push(t); quer.push(q.clone());
  }
  const ende = tangenten[n], soll = w.quer[1].clone().addScaledVector(ende, -w.quer[1].dot(ende)).normalize(); let fehlt = Math.atan2(new THREE.Vector3().crossVectors(quer[n], soll).dot(ende), quer[n].dot(soll));
  if (fehlt > Math.PI / 2) fehlt -= Math.PI; else if (fehlt < -Math.PI / 2) fehlt += Math.PI;
  for (let i = 0; i <= n; i++) { quer[i].applyAxisAngle(tangenten[i], fehlt * THREE.MathUtils.smoothstep(i / n, .02, .5)); hoch.push(new THREE.Vector3().crossVectors(tangenten[i], quer[i])); }
  const g = new THREE.Group(), je = new Map<string, THREE.BufferGeometry[]>();
  for (let s = 0; s < spalten; s++) for (let z = 0; z < reihen; z++) {
    const farbe = k.farben[(s + z) % k.farben.length], dx = (s - (spalten - 1) / 2) * abstand, dy = (z - (reihen - 1) / 2) * abstand, pos: number[] = [], nor: number[] = [], idx: number[] = [], zufall = s * 1.7 + z * 2.9;
    for (let i = 0; i <= n; i++) {
      // Zwischen den Steckern bündeln sich die Adern ein wenig, nie ganz gleich
      const u = i / n, enge = 1 - .22 * Math.sin(Math.PI * u), wackel = Math.sin(u * 9 + zufall) * abstand * .1 * Math.sin(Math.PI * u);
      const c = mitte[i].clone().addScaledVector(quer[i], dx * enge + wackel).addScaledVector(hoch[i], dy * enge + wackel);
      for (let e = 0; e < ecken; e++) { const a = e / ecken * Math.PI * 2, N = quer[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(hoch[i], Math.sin(a)); pos.push(c.x + N.x * r, c.y + N.y * r, c.z + N.z * r); nor.push(N.x, N.y, N.z); if (i < n) { const A = i * ecken + e, B = i * ecken + (e + 1) % ecken; idx.push(A, B, A + ecken, B, B + ecken, A + ecken); } }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
    je.set(farbe, [...(je.get(farbe) ?? []), geo]);
  }
  for (const [f, l] of je) {
    let m = stoffe.get(f); if (!m) { m = st.fremd(new THREE.MeshStandardMaterial({ color: f, roughness: .62, metalness: .05 })); stoffe.set(f, m); }
    // Reihenfolge der Dreiecke: erst alle Adern am Anfang, zuletzt alle am Ende
    const ganz = mergeGeometries(l, false)!, ein = [...l[0].index!.array].length, je1 = ein / n, alt = ganz.index!.array, neu = new Uint32Array(alt.length); let p = 0;
    for (let i = 0; i < n; i++) for (let a = 0; a < l.length; a++) for (let q = 0; q < je1; q++) neu[p++] = alt[a * ein + i * je1 + q];
    ganz.setIndex(new THREE.BufferAttribute(neu, 1)); for (const e of l) e.dispose();
    const netz = new THREE.Mesh(ganz, m); netz.castShadow = netz.receiveShadow = true; netz.userData.adern = true; g.add(netz);
  }
  // Kämme halten dicke Bündel in Form
  if (reihen > 1 && laenge > 14) {
    const s = new Satz(guete), kamm = (i: number) => {
      const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(quer[i], hoch[i], new THREE.Vector3().crossVectors(quer[i], hoch[i])));
      s.quader(st.aluDunkel, spalten * abstand * .9 + .3, reihen * abstand + .3, .28, mitte[i].x, mitte[i].y, mitte[i].z, .1, [e.x, e.y, e.z]);
    };
    kamm(Math.round(n * .93)); kamm(Math.round(n * .07)); const kg = s.bau(); kg.userData.kamm = true; g.add(kg);
  }
  return g;
}
