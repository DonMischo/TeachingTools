/** Die Körperteile der Figuren als Geometrie. Alle haben den Boden bei y = 0 oder ihren Drehpunkt im Ursprung. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const zusammen = (...g: THREE.BufferGeometry[]) => { const o = mergeGeometries(g.map(x => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute("uv"); return y; }))!; g.forEach(x => x.dispose()); return o; };
const kugel = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, fein = 14) => { const g = new THREE.SphereGeometry(r, fein, Math.round(fein * .7)); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
const kapsel = (r: number, l: number, x: number, y: number, z = 0) => { const g = new THREE.CapsuleGeometry(r, l, 4, 10); g.translate(x, y, z); return g; };

export function teileBauen(fein: boolean) {
  const n = fein ? 18 : 11;
  const profil = [[0, 0], [.25, .02], [.29, .12], [.27, .3], [.23, .48], [.17, .6], [.08, .66], [0, .67]].map(([x, y]) => new THREE.Vector2(x, y));
  const rumpf = zusammen(new THREE.LatheGeometry(profil, n));
  const bein = zusammen(kapsel(.085, .3, 0, -.2), kugel(.12, 0, -.38, .06, .85, .55, 1.35, 10));
  const arm = zusammen(kapsel(.066, .34, 0, -.2), kugel(.085, 0, -.42, 0, 1, 1, 1, 8));
  const kopf = zusammen(kugel(.28, 0, 0, 0, 1, .98, .95, n));
  const h = new THREE.SphereGeometry(.302, n, Math.round(n * .6), 0, Math.PI * 2, 0, 1.75); h.rotateX(-.55); const haar = zusammen(h);
  const zopf = zusammen(kugel(.13, 0, .1, -.33, 1, 1.05, 1, 10), kugel(.09, 0, -.06, -.36, 1, 1.3, 1, 8));
  const augen = zusammen(kugel(.036, -.1, .01, .252, 1, 1.35, .7, 8), kugel(.036, .1, .01, .252, 1, 1.35, .7, 8));
  const k1 = new THREE.SphereGeometry(.318, n, 8, 0, Math.PI * 2, 0, 1.45); k1.translate(0, .03, 0); const schirm = new THREE.CylinderGeometry(.27, .27, .045, n); schirm.scale(1, 1, 1.05); schirm.translate(0, .075, .24);
  const kappe = zusammen(k1, schirm, kugel(.045, 0, .35, 0, 1, .7, 1, 8));
  const krempe = new THREE.CylinderGeometry(.47, .47, .05, n); krempe.translate(0, .17, 0); const zyl = new THREE.CylinderGeometry(.235, .27, .36, n); zyl.translate(0, .36, 0); const hut = zusammen(krempe, zyl);
  // Papierkrone: Zacken als Fächer aus Dreiecken
  const p: number[] = [], Z = 7; for (let i = 0; i < Z * 2; i++) { const a = i / Z * Math.PI, b = (i + 1) / Z * Math.PI, ya = i % 2 ? .34 : .16, yb = i % 2 ? .16 : .34, r = .275, R = .31, P = (w: number, y: number, q: number) => [Math.sin(w) * q, y, Math.cos(w) * q]; p.push(...P(a, .1, r), ...P(b, .1, r), ...P(b, yb + .12, R), ...P(a, .1, r), ...P(b, yb + .12, R), ...P(a, ya + .12, R)); }
  const kr = new THREE.BufferGeometry(); kr.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); kr.computeVertexNormals(); const krone = kr;
  const ohr = (s: number) => { const g = new THREE.CapsuleGeometry(.075, .36, 4, 10); g.scale(1, 1, .55); g.translate(0, .24, 0); g.rotateZ(-s * .2); g.translate(s * .12, .22, 0); return g; }; const reif = new THREE.TorusGeometry(.295, .028, 6, n, Math.PI); const ohren = zusammen(ohr(-1), ohr(1), reif);
  const zettel = zusammen(new THREE.BoxGeometry(.66, .15, .48));
  return { rumpf, bein, arm, kopf, haar, zopf, augen, kappe, hut, krone, ohren, zettel };
}

/** Podest mit Stiefel, Buden und Wimpel hinter dem Hof: feste Teile mit je einer Farbe */
export function kulisse(b: number, t: number): { geo: THREE.BufferGeometry; farbe: string }[] {
  const nach = new Map<string, THREE.BufferGeometry[]>(), dazu = (f: string, g: THREE.BufferGeometry) => { const y = g.index ? g.toNonIndexed() : g; y.deleteAttribute("uv"); nach.set(f, [...(nach.get(f) ?? []), y]); };
  const kasten = (f: string, x: number, y: number, z: number, B: number, H: number, T: number) => { const g = new THREE.BoxGeometry(B, H, T); g.translate(x, y + H / 2, z); dazu(f, g); };
  const hinten = -t / 2 - 2.1, schmal = b < 20, buden = schmal ? [-5.6, 5.6] : [-13, -8.6, 8.6, 13], bunt = ["#ee4433", "#ffc528", "#3a7be0", "#1fa971"];
  buden.forEach((x, i) => {
    kasten("#fffaf0", x, 0, hinten, 3, 1.05, 1.1); kasten(bunt[i % 4], x, 1.05, hinten + .05, 3.2, .12, 1.3); for (const s of [-1.45, 1.45]) kasten("#22296b", x + s, 1.1, hinten + .5, .09, 1.35, .09);
    for (let k = 0; k < 6; k++) { const g = new THREE.BoxGeometry(.56, .1, 1.7); g.rotateX(.42); g.translate(x - 1.4 + k * .56, 2.55, hinten + .1); dazu(k % 2 ? "#ffffff" : bunt[i % 4], g); }
  });
  for (const [x, h, f] of [[-1.5, .75, "#fffaf0"], [0, 1.25, "#ffbf1f"], [1.5, .5, "#fffaf0"]] as const) kasten(f, x, 0, hinten - .1, 1.45, h, 1.3);
  // Wimpelketten
  const masten = schmal ? [-8.3, 0, 8.3] : [-15.6, -5.2, 5.2, 15.6]; for (const x of masten) if (schmal ? x : true) { const g = new THREE.CylinderGeometry(.05, .06, 3.9, 6); g.translate(x, 1.95, hinten + 1); dazu("#22296b", g); }
  for (let m = 0; m < masten.length - 1; m++) {
    const [a, c] = [masten[m], masten[m + 1]], N = Math.round((c - a) / .8);
    for (let i = 0; i < N; i++) { const q = (i + .5) / N, x = a + (c - a) * q, y = 3.8 - 3.2 * q * (1 - q), w = .3, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([x - w, y, hinten + 1, x, y - .62, hinten + 1.12, x + w, y, hinten + 1], 3)); g.computeVertexNormals(); dazu(bunt[(i + m) % 4], g); }
  }
  return [...nach].map(([farbe, g]) => { const geo = mergeGeometries(g)!; g.forEach(x => x.dispose()); return { geo, farbe }; });
}
export function stiefel(): THREE.BufferGeometry {
  const schaft = new THREE.CylinderGeometry(.27, .24, .8, 16); schaft.translate(0, .62, -.08); const rand = new THREE.TorusGeometry(.27, .05, 8, 16); rand.rotateX(Math.PI / 2); rand.translate(0, 1.02, -.08);
  return zusammen(schaft, rand, kugel(.25, 0, .2, .2, .95, .8, 1.5, 16), kugel(.24, 0, .2, -.08, 1, .85, 1, 12), (() => { const g = new THREE.BoxGeometry(.38, .09, .82); g.translate(0, .03, .12); return g; })());
}
