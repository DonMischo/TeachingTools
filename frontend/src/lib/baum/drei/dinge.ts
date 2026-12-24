/** Einzelne Gegenstände: Same und Keimling, Mensch als Maßstab, Stumpf, Pilze. Alle mit demselben kleinen Stoff. */
import * as THREE from "three";
import { LICHT, RAUSCHEN, stoff, type Uniforms } from "./kit";
import { wuerfel, type Baumart } from "./wuchs";

const VS = /* glsl */ `
attribute vec3 farbe; varying vec3 vP, vN, vC, vO;
void main() { vec4 p = modelMatrix * vec4( position, 1. ); vP = p.xyz; vO = position; vN = normalize( mat3( modelMatrix ) * normal ); vC = farbe; gl_Position = projectionMatrix * viewMatrix * p; }`;
const FS = /* glsl */ `
varying vec3 vP, vN, vC, vO; uniform float uDurch, uRau, uKorn, uKornMass, uHell;
${RAUSCHEN}
${LICHT}
void main() {
  vec3 n = normalize( vN ), v = normalize( cameraPosition - vP ); if ( dot( n, v ) < 0. ) n = -n;
  float k = ra3( vO * uKornMass ) * .6 + ra3( vO * uKornMass * 2.7 ) * .4; vec3 c = vC * ( 1. + ( k - .5 ) * uKorn );
  vec3 aus = beleuchte( c, uRau, .045, c * uDurch, 1., n, v, vP, 3. ) + c * uHell;
  gl_FragColor = vec4( aus, 1. );
}`;

export const dingstoff = (u: Uniforms, o: { durch?: number; rau?: number; korn?: number; mass?: number } = {}) =>
  stoff(u, { uDurch: { value: o.durch ?? 0 }, uRau: { value: o.rau ?? .6 }, uKorn: { value: o.korn ?? .3 }, uKornMass: { value: o.mass ?? 400 }, uHell: { value: 0 } }, VS, FS, { side: THREE.DoubleSide });

type Farbe = (t: number, w: number) => THREE.Color;
const farbe = (h: string): Farbe => { const c = new THREE.Color(h); return () => c; };

/** Schlauch entlang einer Punktreihe; radius(t, w): t = 0…1 entlang, w = Winkel */
export function rohr(p: THREE.Vector3[], radius: (t: number, w: number) => number, seiten: number, f: Farbe | string): THREE.BufferGeometry {
  const F = typeof f === "string" ? farbe(f) : f, pos: number[] = [], col: number[] = [], idx: number[] = [], t = new THREE.Vector3(), u = new THREE.Vector3(1, 0, 0), v = new THREE.Vector3(), q = new THREE.Vector3(), n = p.length;
  for (let i = 0; i < n; i++) {
    t.subVectors(p[Math.min(n - 1, i + 1)], p[Math.max(0, i - 1)]).normalize();
    if (!i && Math.abs(t.x) > .9) u.set(0, 0, 1);
    u.addScaledVector(t, -u.dot(t)).normalize(); v.crossVectors(t, u);
    for (let k = 0; k < seiten; k++) {
      const w = k / seiten * 6.28319, r = radius(i / (n - 1), w), c = F(i / (n - 1), w);
      q.copy(p[i]).addScaledVector(u, Math.cos(w) * r).addScaledVector(v, Math.sin(w) * r); pos.push(q.x, q.y, q.z); col.push(c.r, c.g, c.b);
      if (i) { const a = i * seiten + k, b = i * seiten + (k + 1) % seiten; idx.push(a - seiten, b - seiten, a, b - seiten, b, a); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("farbe", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Drehkörper entlang y: Umriss als [Höhe, Halbmesser] */
export const koerper = (umriss: [number, number][], f: Farbe | string, seiten = 20, kante: (w: number) => number = () => 1) =>
  rohr(umriss.map(([y]) => new THREE.Vector3(0, y, 0)), (t, w) => umriss[Math.round(t * (umriss.length - 1))][1] * kante(w), seiten, f);

const ei = (l: number, d: number, n = 12): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [t * l, Math.sin(Math.PI * Math.pow(t, .85)) * d / 2 + 1e-5]; });
const glatt = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const misch = (a: string, b: string) => { const x = new THREE.Color(a), y = new THREE.Color(b), z = new THREE.Color(); return (t: number) => z.copy(x).lerp(y, t); };

/** Same je Art: Länge, Dicke, Tiefe im Boden (m), Farbe; Keimblätter: Zahl, Länge, Breite. unten: Keimblätter bleiben im Samen */
export const SAMEN: Record<Baumart, { l: number; d: number; tief: number; f: string; blaetter: number; bl: number; bb: number; unten?: boolean; fluegel?: number; spross: number }> = {
  buche: { l: .016, d: .011, tief: .012, f: "#5a2f14", blaetter: 2, bl: .026, bb: .038, spross: .055 },
  // Die Keimblätter der Eiche bleiben im Boden: Oben stehen gleich die ersten Laubblätter
  stieleiche: { l: .029, d: .017, tief: .032, f: "#8a5a26", blaetter: 4, bl: .034, bb: .017, unten: true, spross: .05 },
  birke: { l: .0028, d: .0014, tief: .0012, f: "#8d6a3c", blaetter: 2, bl: .005, bb: .0036, fluegel: .0022, spross: .014 },
  waldkiefer: { l: .0045, d: .0026, tief: .004, f: "#3b2c22", blaetter: 6, bl: .021, bb: .0011, fluegel: .014, spross: .032 },
  fichte: { l: .0045, d: .0025, tief: .004, f: "#3a2216", blaetter: 8, bl: .017, bb: .001, fluegel: .012, spross: .03 },
};

/** Same, Keimwurzel, Keimstängel mit Haken und Keimblätter; t in Jahren (−0,6 … etwa 1,6) */
export class Keimling {
  readonly gruppe = new THREE.Group();
  private same: THREE.Group; private stiel: THREE.Mesh; private wurzel: THREE.Mesh; private krone = new THREE.Group(); private blatt: THREE.Mesh[] = [];
  private stoffe: THREE.ShaderMaterial[]; private stand = NaN;

  constructor(u: Uniforms, private art: Baumart) {
    const s = SAMEN[art], r = wuerfel(5), schale = dingstoff(u, { rau: .38, korn: .35, mass: 900 }), saft = dingstoff(u, { durch: .8, rau: .5, korn: .15, mass: 1500 });
    this.stoffe = [schale, saft];
    const netz = (g: THREE.BufferGeometry, m: THREE.Material) => { const n = new THREE.Mesh(g, m); n.frustumCulled = false; return n; };
    this.same = new THREE.Group();
    const f = misch(s.f, "#c79a5e");
    // Buchecker: dreikantige Nuss
    const nuss = netz(koerper(ei(s.l, s.d), t => f(Math.pow(1 - t, 3) * .8), art === "buche" ? 18 : 16, art === "buche" ? w => .72 + .34 * Math.pow(Math.abs(Math.cos(w * 1.5)), .8) : undefined), schale);
    this.same.add(nuss);
    if (art === "stieleiche") {
      const g = misch("#4b3a22", "#9a8a62"); // Fruchtbecher mit Schuppen
      this.same.add(netz(koerper([[-.004, .0015], [-.0028, .006], [0, .0094], [.004, .0101], [.0085, .0098], [.0088, .0086]], (t, w) => g(.5 + .5 * Math.sin(w * 12 + Math.floor(t * 6) * 2) * Math.cos(t * 30)), 26), schale));
    }
    if (s.fluegel) {
      const b = new THREE.Shape(); b.absellipse(0, s.fluegel * .5, s.fluegel * .28, s.fluegel * .55, 0, 6.283, false, 0);
      const g = new THREE.ShapeGeometry(b, 10), n = g.attributes.position.count, c = new THREE.Color("#b99a6a"); g.setAttribute("farbe", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
      const m = netz(g, saft); m.position.y = s.l * .5; this.same.add(m); if (art === "birke") { const m2 = netz(g, saft); m2.rotation.z = Math.PI; m2.position.y = s.l * .6; this.same.add(m2); }
    }
    this.stiel = netz(new THREE.BufferGeometry(), saft); this.wurzel = netz(new THREE.BufferGeometry(), saft);
    // Keimblätter: nierenförmig (Buche), rund (Birke) oder ein Kranz aus Nadeln
    for (let i = 0; i < s.blaetter; i++) {
      let g: THREE.BufferGeometry;
      if (s.blaetter > 2) { const c = misch("#5f8f3c", "#86b552"); g = rohr(Array.from({ length: 8 }, (_, j) => new THREE.Vector3(0, j / 7 * s.bl, j * j / 49 * s.bl * .12)), t => s.bb * .5 * (1 - Math.pow(t, 5) * .9), 6, t => c(t)); }
      else {
        g = new THREE.PlaneGeometry(1, 1, 14, 12); const p = g.attributes.position, c = misch("#4f8a36", "#8fbf5a"), col: number[] = [];
        for (let k = 0; k < p.count; k++) {
          const x = p.getX(k) * 2, y = p.getY(k) + .5, w = art === "buche" ? Math.pow(Math.sin(Math.PI * Math.min(1, .12 + y * .88)), .55) * (1 - .1 * y) : Math.sqrt(Math.max(0, 1 - (y * 2 - 1) ** 2));
          p.setXYZ(k, x * w * s.bb / 2, y * s.bl + (art === "buche" ? -Math.abs(x) * .16 * s.bl * (1 - y) + Math.abs(x) * .1 * s.bl * y : 0), Math.sin(x * 5 + y * 3) * s.bl * .03 + x * x * s.bl * .1);
          const q = c(.3 + .5 * Math.exp(-x * x * 40) + .1 * r()); col.push(q.r, q.g, q.b);
        }
        g.setAttribute("farbe", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      }
      const n = netz(g, saft), h = new THREE.Group(); h.rotation.y = i / s.blaetter * 6.283; h.add(n); this.krone.add(h); this.blatt.push(n);
    }
    this.gruppe.add(this.same, this.stiel, this.wurzel, this.krone);
  }

  /** Höhe der Keimblätter über dem Boden, wenn der Keimling steht */
  zeige(t: number) {
    this.gruppe.visible = t < 1.7;
    if (!this.gruppe.visible || t === this.stand) return;
    this.stand = t;
    const s = SAMEN[this.art], tief = s.tief;
    // Der Same fällt im Herbst, prallt auf und sinkt unter die Streu
    const fall = Math.max(0, Math.min(1, (t + .56) / .08)), hoch = (1 - fall * fall) * .5 + (fall >= 1 ? Math.max(0, Math.sin((t + .48) * 90)) * .02 * Math.exp(-(t + .48) * 80) : 0), sink = glatt(-.4, -.1, t);
    const push = glatt(.08, .3, t), auf = glatt(.22, .36, t), offen = glatt(.27, .42, t), welk = glatt(1.05, 1.6, t);
    const L = s.unten ? (s.spross + tief) * push : (s.spross + tief) * push, bogen = (1 - auf) * 2.7;
    const p: THREE.Vector3[] = []; let x = 0, y = -tief; const n = 22;
    for (let i = 0; i <= n; i++) { p.push(new THREE.Vector3(x, y, 0)); const w = bogen * glatt(.5, 1, i / n); x += Math.sin(w) * L / n; y += Math.cos(w) * L / n; }
    // Spitze bleibt über der Wurzel, wenn sich der Haken öffnet
    const d = s.d * .11 + s.spross * .012, c = misch("#efe6cf", this.art === "buche" || this.art === "waldkiefer" ? "#b8704e" : "#9dbb62");
    this.ersetze(this.stiel, L > .001 ? rohr(p, a => d * (1 - .2 * a), 10, a => c(glatt(tief / (s.spross + tief) * .7, 1, a))) : null);
    this.stiel.visible = t > .08 && t < .62;
    const wl = (s.spross * 1.5 + tief) * glatt(.02, .45, t), q: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) { const a = i / 16; q.push(new THREE.Vector3(Math.sin(a * 5) * wl * .05, -tief - a * wl, Math.cos(a * 4) * wl * .03)); }
    const wf = misch("#e8dcc0", "#f7f2e2"); this.ersetze(this.wurzel, wl > .001 ? rohr(q, a => d * .8 * (1 - .8 * a), 8, a => wf(a)) : null); this.wurzel.visible = t > .02 && t < 1.2;
    // Schale: erst unten, dann reitet sie auf den Keimblättern hinauf und fällt ab
    const e = p[n], ab = glatt(.3, .36, t);
    this.same.visible = t < 1.25;
    if (s.unten || t < .1) { this.same.position.set(s.unten ? -s.l * .5 : -s.l * .5, hoch + s.d * .4 * (1 - sink) - tief * sink, 0); this.same.rotation.set(0, .5, -Math.PI / 2 + hoch * 40); }
    else { this.same.position.set(e.x + ab * s.l * 2.4, e.y + (s.d * .4 - e.y) * ab * ab, s.l * ab); this.same.rotation.set(ab * 2, 0, -bogen - ab * 1.6); }
    this.krone.visible = t > .12 && t < 1.65 && s.blaetter > 0;
    // Nach dem Aufrichten sitzen die Keimblätter am Stängel, der als Baum weiterwächst
    this.krone.position.copy(e); this.krone.rotation.set(0, 0, -bogen);
    const g = (.45 + .55 * offen) * glatt(.1, .3, t) * (1 - .5 * welk);
    this.blatt.forEach(b => { b.rotation.x = (s.blaetter > 2 ? 1.05 : 1.32) * offen + welk * .7 + .04; b.scale.setScalar(g); });
    this.krone.visible &&= welk < .98;
  }
  private ersetze(m: THREE.Mesh, g: THREE.BufferGeometry | null) { m.geometry.dispose(); m.geometry = g ?? new THREE.BufferGeometry(); }

  entsorge() { this.gruppe.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const s of this.stoffe) s.dispose(); }
}

/** Mensch, 1,75 m: heller Umriss wie auf Architektenplänen, damit er Maßstab bleibt und nicht Figur wird */
export function mensch(u: Uniforms): { gruppe: THREE.Group; entsorge(): void } {
  const rechts: [number, number][] = [[.04, 1.53], [.052, 1.485], [.12, 1.45], [.185, 1.405], [.214, 1.32], [.232, 1.19], [.255, 1.06], [.272, .93], [.282, .83], [.272, .765], [.25, .79], [.243, .88], [.216, 1.03], [.182, 1.17], [.163, 1.26], [.15, 1.14], [.146, 1.05], [.168, .95], [.176, .84], [.166, .68], [.142, .5], [.138, .38], [.122, .22], [.096, .09], [.132, .035], [.142, .004], [.048, .004], [.044, .08], [.046, .24], [.04, .46], [.028, .64], [.008, .82]];
  const umriss = new THREE.SplineCurve([...rechts, ...rechts.slice().reverse().map(([x, y]): [number, number] => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(260), kopf = new THREE.Shape(); kopf.absellipse(0, 1.635, .076, .115, 0, Math.PI * 2, false, 0);
  const g = new THREE.ShapeGeometry([new THREE.Shape(umriss), kopf], 40), c = new THREE.Color("#a89f8f"); g.setAttribute("farbe", new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  const m = dingstoff(u, { rau: .9, korn: 0 }); m.uniforms.uHell.value = .1; const gruppe = new THREE.Group(); gruppe.add(new THREE.Mesh(g, m));
  return { gruppe, entsorge() { g.dispose(); m.dispose(); } };
}

/** Pilze am Totholz: Konsolen seitlich, kleine Hutpilze oben; Lage entlang des Stamms (Einheit: x 0…1, Winkel) */
export function pilze(u: Uniforms, art: Baumart, seed: number): { netze: THREE.InstancedMesh[]; lage: { l: number; w: number; g: number; hut: boolean; ab: number }[]; entsorge(): void } {
  const r = wuerfel(seed + 91), m = stoff(u, { uDurch: { value: .3 }, uRau: { value: .55 }, uKorn: { value: .3 }, uKornMass: { value: 60 }, uHell: { value: 0 } }, VS.replace("modelMatrix * vec4( position, 1. )", "modelMatrix * instanceMatrix * vec4( position, 1. )").replace("mat3( modelMatrix ) * normal", "mat3( modelMatrix ) * mat3( instanceMatrix ) * normal"), FS, { side: THREE.DoubleSide });
  const [a, b] = ({ buche: ["#6d6a63", "#c9b48e"], stieleiche: ["#e8872a", "#f6d14a"], birke: ["#8d7a64", "#efe6d6"], waldkiefer: ["#7c3f1e", "#e0a04a"], fichte: ["#5d2f1c", "#e8792e"] } as const)[art], c = misch(a, b), h = misch("#b07a3a", "#ead2a0");
  // Konsole: Halbkreis mit Zuwachsringen
  const k = koerper([[-.32, .3], [-.22, .72], [-.08, .97], [0, 1], [.1, .86], [.22, .5], [.27, .02]], t => c(t < .45 ? 1 : .5 + .5 * Math.sin(t * 26)), 22, w => Math.cos(w) > 0 ? 1 : .35);
  const hut = koerper([[0, .1], [.5, .1], [1, .11], [1, .5], [1.05, .62], [1.2, .55], [1.36, .3], [1.42, .02]], t => h(t < .35 ? 1 : t < .5 ? .7 : .1), 14);
  const lage = Array.from({ length: 46 }, (_, i) => ({ l: .04 + r() * .8, w: r(), g: .5 + r() * .8, hut: i % 2 === 1, ab: r() * .6 }));
  const netze = [k, hut].map(g => { const n = new THREE.InstancedMesh(g, m, 46); n.frustumCulled = false; n.count = 0; return n; });
  return { netze, lage, entsorge() { k.dispose(); hut.dispose(); m.dispose(); netze.forEach(n => n.dispose()); } };
}
