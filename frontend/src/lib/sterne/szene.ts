/**
 * 3D-Bühne für »Sternenleben«: Körper in wahrer Größe (Einheit Sonnenradius), die Kamera hält den gewählten im Bild.
 * Damit 24 Kilometer und Milliarden Kilometer in dieselbe Szene passen, wird alles durch die Größe im Blick geteilt.
 */
import * as THREE from "three";
import { Buehne, type BuehnenOpt, type Einstellung } from "@/lib/blockbild/buehne";
import { klemm, stoff, VOLL_VS, wuerfel, zieh } from "@/lib/blockbild/kit";
import { farbe } from "./modell";
import { HOF_FS, HOF_VS, KUGEL_VS, LOCH_FS, NEBEL_FS, NEBEL_VS, raumRauschen, SCHNITT_FS, SCHNITT_VS, STERN_FS } from "./stoffe";

export interface Koerper {
  id: string; name: string; /** Radius und Ort in Sonnenradien */ R: number; x: number; y?: number; z?: number;
  T: number; art: "stern" | "weiss" | "neutron" | "planet" | "loch"; /** Oberfläche: wie viele Blasen passen nebeneinander */ blasen?: number; flecken?: number; /** Reichweite des Lichthofs in Radien */ hof?: number;
}
export interface Ansicht {
  koerper: Koerper[]; /** Größe im Blick (Sonnenradien) und Bildmitte. Ringe und Nebel liegen um x = 0 */ blick: number; mitte: number; /** Bildhöhe in Blickgrößen */ weite?: number;
  nebel?: { art: 0 | 1 | 2; anteil: number; R: number } | null; ringe?: { R: number; name: string }[]; /** Schnitt durch die Sonne, 0 = alles, 1..3 = Zone hervorheben */ schnitt?: number | null; sofort?: boolean; neigung?: number; winkel?: number;
}
interface Netz { kugel: THREE.Mesh; hof: THREE.Mesh; ks: Record<string, THREE.IUniform>; hs: Record<string, THREE.IUniform>; T: number }
const HINTEN = /* glsl */ `varying vec2 vUv; uniform float uBreit, uZeit; uniform sampler2D uRausch; uniform vec3 uTon; void main() { vec2 p = ( vUv - .5 ) * vec2( uBreit, 1. ); float n = texture2D( uRausch, p * .22 + .3 ).r, m = texture2D( uRausch, p * .6 - .1 ).r, b = exp( -pow( ( p.y + p.x * .35 ) * 2.1, 2. ) ); gl_FragColor = vec4( vec3( .0035, .0045, .010 ) + vec3( .020, .018, .034 ) * b * smoothstep( .35, .9, n * .7 + m * .4 ) + uTon * .010 * exp( -dot( p, p ) * 2.5 ), 1. ); }`;

/** Große kühle Sterne haben wenige riesige Blasen, die Sonne feine Körnung, heiße Sterne fast keine */
export const blasenVon = (R: number, T: number) => klemm(5 / Math.max(.6, R) ** .33, .42, 5.5) * (T > 8000 ? .8 : 1);

export class SternSzene extends Buehne {
  ansicht: Ansicht = { koerper: [], blick: 1, mitte: 0 };
  private netze = new Map<string, Netz>(); private raum: { uRaum: { value: THREE.Data3DTexture } }; private form = new THREE.SphereGeometry(1, 96, 64); private fein: THREE.SphereGeometry | null = null; private quad = new THREE.PlaneGeometry(2, 2);
  private F = 1; private M = 0; private W = 3; private nebel: THREE.Mesh; private ns: Record<string, THREE.IUniform>; private loch: THREE.Mesh; private ls: Record<string, THREE.IUniform>; private hinten: Record<string, THREE.IUniform>;
  private himmelspunkte: THREE.Points; private schnitte: THREE.Group; private ss: Record<string, THREE.IUniform>; private ringe: THREE.Mesh[] = []; private ringStoff: THREE.MeshBasicMaterial; private p = new THREE.Vector3();

  constructor(box: HTMLElement, opt: Omit<BuehnenOpt, "name">) {
    super(box, { ...opt, name: "Stern" }); this.himmel.wand.visible = false; this.himmel.sonne(-.3, 1); this.u.uNacht.value = 1; this.grenzen = { winkel: 9, unten: -1.2, oben: 1.35 };
    const film = this.bild.film; film.uBelichtung.value = 1.5; film.uGlanzM.value = .10; film.uVignette.value = .3; film.uSatt.value = 1.42; film.uKorn.value = .02;
    this.raum = { uRaum: { value: raumRauschen(opt.guete ? 48 : 32) } }; const an = { transparent: true, depthWrite: false } as const, s = [24, 38, 56][opt.guete];
    this.hinten = { uBreit: { value: 1.6 }, uTon: { value: new THREE.Color(1, .6, .3) } }; const wand = new THREE.Mesh(this.quad, stoff(this.u, this.hinten, VOLL_VS.replace("0., 1. )", "1., 1. )"), HINTEN, { depthTest: false, depthWrite: false })); wand.frustumCulled = false; wand.renderOrder = -9;
    this.ns = { ...this.raum, uArt: { value: 0 }, uAnteil: { value: 0 }, uSchritte: { value: s }, uLicht: { value: new THREE.Color(1, .6, .3) } }; this.nebel = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), stoff(this.u, this.ns, NEBEL_VS, NEBEL_FS, { ...an, side: THREE.BackSide, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.nebel.renderOrder = 5;
    this.ls = { ...this.raum, uWeite: { value: 15 }, uSchritte: { value: [1.5, 1.2, 1][opt.guete] }, uScheibe: { value: 1 }, uAnteil: { value: 0 }, uLicht: { value: new THREE.Color() }, uRechts: { value: new THREE.Vector3() }, uHoch: { value: new THREE.Vector3() }, uVor: { value: new THREE.Vector3() } }; this.loch = new THREE.Mesh(this.quad, stoff(this.u, this.ls, HOF_VS, LOCH_FS, { ...an, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.loch.frustumCulled = false; this.loch.renderOrder = 3;
    this.ss = { ...this.raum, uWahl: { value: 0 } }; const halb = new THREE.CircleGeometry(1, 96, -Math.PI / 2, Math.PI), ms = stoff(this.u, this.ss, SCHNITT_VS, SCHNITT_FS, { side: THREE.DoubleSide }), a = new THREE.Mesh(halb, ms), b = new THREE.Mesh(halb, ms); b.rotation.y = -Math.PI / 2; this.schnitte = new THREE.Group(); const innen = new THREE.Mesh(this.form, new THREE.MeshBasicMaterial({ color: new THREE.Color(.34, .10, .02), side: THREE.BackSide })); innen.scale.setScalar(.996); this.schnitte.add(a, b, innen);
    // Hintergrundsterne: Farben nach echter Temperatur, wenige helle
    const N = 1400, w = wuerfel(5), o = new Float32Array(N * 3), f = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const z = w() * 2 - 1, q = w() * 6.2832, r = Math.sqrt(1 - z * z), c = farbe(2800 + 16000 * w() ** 3), h = .25 + 3.5 * w() ** 8; o.set([r * Math.cos(q) * 40, z * 40, r * Math.sin(q) * 40], i * 3); f.set(c.map(v => v * h), i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(o, 3)); g.setAttribute("color", new THREE.BufferAttribute(f, 3)); this.himmelspunkte = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, depthWrite: false, depthTest: false })); this.himmelspunkte.frustumCulled = false; this.himmelspunkte.renderOrder = -8;
    this.ringStoff = new THREE.MeshBasicMaterial({ color: new THREE.Color(.42, .62, .95), transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false });
    this.szene.add(wand, this.himmelspunkte, this.nebel, this.loch, this.schnitte);
  }
  private netz(k: Koerper): Netz {
    let n = this.netze.get(k.id); if (n) return n;
    const ks = { ...this.raum, uKalt: { value: new THREE.Color() }, uMitte: { value: new THREE.Color() }, uHeiss: { value: new THREE.Color() }, uZellen: { value: 1 }, uKorn: { value: 1 }, uFleck: { value: 0 }, uHell: { value: 1 }, uKeil: { value: 0 } }, hs = { ...this.raum, uFarbe: { value: new THREE.Color() }, uAchse: { value: new THREE.Vector3(0, 1, 0) }, uWeite: { value: 3 }, uKorona: { value: 0 }, uStrahl: { value: 0 }, uStaerke: { value: 1 } };
    const kugel = new THREE.Mesh(this.form, stoff(this.u, ks, KUGEL_VS, STERN_FS)), hof = new THREE.Mesh(this.quad, stoff(this.u, hs, HOF_VS, HOF_FS, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); hof.frustumCulled = false; hof.renderOrder = 2; this.szene.add(kugel, hof);
    n = { kugel, hof, ks, hs, T: 0 }; this.netze.set(k.id, n); return n;
  }
  private faerbe(n: Netz, k: Koerper) {
    const setz = (u: THREE.IUniform, T: number, f = 1) => { const [r, g, b] = farbe(T).map(v => v ** 2.2); (u.value as THREE.Color).setRGB(r * f, g * f, b * f); };
    if (k.art === "planet") { (n.ks.uKalt.value as THREE.Color).setRGB(.01, .05, .14); (n.ks.uMitte.value as THREE.Color).setRGB(.05, .22, .42); (n.ks.uHeiss.value as THREE.Color).setRGB(.5, .6, .55); (n.hs.uFarbe.value as THREE.Color).setRGB(.10, .28, .6); n.ks.uZellen.value = 4; n.ks.uKorn.value = 1.5; n.ks.uFleck.value = 0; n.ks.uHell.value = 1; n.hs.uStaerke.value = .55; n.hs.uKorona.value = 0; n.hs.uStrahl.value = 0; return; }
    const T = Math.min(k.T, 60000), kuehl = T < 7500, ab = kuehl ? .74 : .92, F = kuehl ? .84 : 1; if (Math.abs(n.T / T - 1) > .004) { n.T = T; setz(n.ks.uKalt, T * F * ab, .8); setz(n.ks.uMitte, T * F); setz(n.ks.uHeiss, T * F * (kuehl ? 1.13 : 1.05)); setz(n.hs.uFarbe, T * F); }
    n.ks.uZellen.value = k.blasen ?? blasenVon(k.R, T); n.ks.uKorn.value = k.art !== "stern" ? .12 : T > 9000 ? .35 : T > 7000 ? .5 : k.R < 3 ? .8 : 1; n.ks.uFleck.value = k.flecken ?? (T > 4600 && T < 6500 && k.R < 3 ? .8 : k.R < 1 && T < 4600 ? 1 : 0); n.ks.uHell.value = k.art !== "stern" ? 5 : T > 8000 ? 4.2 : T > 7000 ? 3 : T > 5000 ? 2.3 : 1.15;
    n.hs.uStaerke.value = k.art === "stern" ? (T > 9000 ? 1.7 : 1.1) : 1.6; n.hs.uKorona.value = k.art === "stern" && T < 7500 ? (k.R > 8 ? .7 : .24) : 0; n.hs.uStrahl.value = k.art === "neutron" ? 1 : 0;
  }

  protected regie(): Einstellung { return { ziel: this.p.set(0, 0, 0).clone(), sicht: this.W * Math.max(1, 1.45 / this.breit), winkel: this.ansicht.winkel ?? .12, neigung: this.ansicht.neigung ?? .16 }; }
  protected bewege(dt: number) {
    const a = this.ansicht, erst = this.neu || a.sofort, F = this.F = erst ? a.blick : Math.exp(zieh(Math.log(this.F), Math.log(a.blick), dt, .55)); this.M = erst ? a.mitte : this.M + (a.mitte - this.M) * (1 - Math.exp(-dt / .4)); if (Math.abs(this.M - a.mitte) > F * 60) this.M = a.mitte; this.W = erst ? a.weite ?? 3 : zieh(this.W, a.weite ?? 3, dt, .4);
    this.hinten.uBreit.value = this.breit; this.himmelspunkte.position.copy(this.kamera.position); const da = new Set<string>(); let loch: Koerper | null = null;
    for (const k of a.koerper) {
      if (k.art === "loch") { loch = k; continue; } const n = this.netz(k), r = k.R / F, sicht = r > .0012 && r < 3000; n.kugel.visible = sicht; n.hof.visible = sicht && r < 45; da.add(k.id); if (!sicht) continue; this.faerbe(n, k);
      n.kugel.geometry = r > 12 ? (this.fein ??= new THREE.SphereGeometry(1, 512, 256)) : this.form; n.kugel.position.set((k.x - this.M) / F, (k.y ?? 0) / F, (k.z ?? 0) / F); n.kugel.scale.setScalar(r); n.kugel.rotation.y += this.wenig ? 0 : dt * (k.art === "neutron" ? 2.2 : k.art === "planet" ? .25 : .05 / Math.max(.5, Math.min(4, k.R)) + .012); n.hof.position.copy(n.kugel.position); n.hof.scale.setScalar(r);
      n.hs.uWeite.value = k.art === "neutron" ? 7 : k.hof ?? 3.2; if (k.art === "neutron") { const w = n.kugel.rotation.y * 1.1; this.p.set(Math.sin(w) * .62, .78, Math.cos(w) * .62).normalize().transformDirection(this.kamera.matrixWorldInverse); (n.hs.uAchse.value as THREE.Vector3).copy(this.p); }
      const keil = a.schnitt != null && k === a.koerper[0]; n.ks.uKeil.value = keil ? 1 : 0; if (keil) { n.kugel.rotation.y = -.62; this.schnitte.position.copy(n.kugel.position); this.schnitte.scale.setScalar(r); this.schnitte.rotation.y = -.62; }
      if (k === a.koerper[0]) (this.hinten.uTon.value as THREE.Color).copy(n.hs.uFarbe.value as THREE.Color);
    }
    for (const [id, n] of this.netze) if (!da.has(id)) n.kugel.visible = n.hof.visible = false;
    this.schnitte.visible = a.schnitt != null; this.ss.uWahl.value = a.schnitt ?? 0;
    this.loch.visible = !!loch; if (loch) { this.loch.position.set((loch.x - this.M) / F, 0, 0); this.loch.scale.setScalar(loch.R / F); const e = this.kamera.matrixWorld.elements; (this.ls.uRechts.value as THREE.Vector3).set(e[0], e[1], e[2]); (this.ls.uHoch.value as THREE.Vector3).set(e[4], e[5], e[6]); (this.ls.uVor.value as THREE.Vector3).set(-e[8], -e[9], -e[10]); }
    const n = a.nebel; this.nebel.visible = !!n; if (n) { this.ns.uArt.value = n.art; this.ns.uAnteil.value = n.anteil; this.nebel.position.set(-this.M / F, 0, 0); this.nebel.scale.setScalar(n.R / F); }
    const R = a.ringe ?? []; while (this.ringe.length < R.length) { const m = new THREE.Mesh(new THREE.RingGeometry(.997, 1.003, 220).rotateX(-Math.PI / 2), this.ringStoff); this.szene.add(m); this.ringe.push(m); } this.ringe.forEach((m, i) => { const r = R[i] ? R[i].R / F : 0; m.visible = r > .02 && r < 6; if (m.visible) { m.scale.setScalar(r); m.position.set(-this.M / F, 0, 0); } });
  }
  protected vergiss() { for (const n of this.netze.values()) n.T = 0; }
  protected beschrifte() {
    const a = this.ansicht, F = this.F, W = this.W; for (const k of a.koerper) { if (!k.name) continue; const r = k.R / F; if (r > 3 || r < 1e-7) continue; const x = (k.x - this.M) / F; if (Math.abs(x) > W * this.breit) continue; this.schild(k.id, k.name, this.p.set(x, (k.y ?? 0) / F + r * 1.03, (k.z ?? 0) / F), { stiel: r < .02 * W ? 26 : 10 }); }
    for (const q of a.ringe ?? []) { const r = q.R / F; if (r > .1 && r < W * .9) this.schild(`ring-${q.name}`, q.name, this.p.set(-this.M / F + r * .72, 0, r * .69), { art: "mass" }); }
    if (a.schnitt != null) for (const [id, n, q] of [["k", "Kern", .13], ["s", "Strahlungszone", .47], ["v", "Konvektionszone", .85]] as const) this.schild(id, n, this.p.set(Math.cos(.62) * .94, .34, Math.sin(.62) * .94).multiplyScalar(q), { stiel: 14 });
  }
  entsorge() { this.raum.uRaum.value.dispose(); super.entsorge(); }
}
