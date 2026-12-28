/**
 * Wilson-Zyklus als Blockbild: oben die Landschaft, vorn der Schnitt durch die Erde bis 720 km Tiefe.
 * Alle Orte, Tiefen und Geschwindigkeiten kommen aus dem geprüften Modell (modell.ts, `spalten`); die Szene erfindet
 * nur, was das Modell nicht kennt: Flüsse im Relief, Farben, Wolken, Rauch.
 */
import * as THREE from "three";
import { Buehne, type BuehnenOpt, type Einstellung } from "@/lib/blockbild/buehne";
import { glatt, klemm, type Guete } from "@/lib/blockbild/kit";
import { Rauch, type Luftlage } from "@/lib/blockbild/rauch";
import {
  ANFANG_RIFT, AUFBRUCH, GIPFEL, KOLLISION, SUBDUKTION, ZYKLUS, abtauchendePlatte, bogenAbstand, gebirge, geschwindigkeit, kanteA, kanteB,
  normalGepolt, ozeanTiefe, plattenBahn, riftGrad, rinneAktiv, rueckenAktiv, rueckenX, verschiebung, type PlattenPunkt,
} from "@/lib/wilson/modell";
import { WilsonMantel } from "@/components/wilson/mantel";
import { X_MAX, X_MIN, spalten } from "@/components/wilson/zeichnen";
import { Block } from "./block";
import { BODEN, KM, TIEF, hoch, naht, raumX } from "./masse";
import { Relief, SPALTEN } from "./relief";

export interface Schalter { beschriftung: boolean; konvektion: boolean; magnet: boolean; beben: boolean }
const BOGEN = bogenAbstand();
/** Vulkane am Bogen und im Graben: Lage nach hinten (km), Radius, Höhe, seitlicher Versatz */
const BOGEN_KEGEL = [[60, 150, 2.9, 0], [560, 135, 2.5, 18], [1040, 160, 3.1, -14], [1540, 138, 2.6, 10], [2100, 155, 3.0, -8], [2760, 140, 2.6, 14]];
const GRABEN_KEGEL = [[70, 62, 2.3, -35], [1120, 74, 2.8, 58], [2100, 66, 2.4, -66]];
const INSEL_Z = 1900;

/** Tiefe des Plume-Kopfs und wie stark er ist (wie im Schema) */
export const plume = (t: number): [number, number] => [t < ANFANG_RIFT ? 700 - 520 * (t / ANFANG_RIFT) : 180, t < AUFBRUCH ? 1 : Math.max(0, 1 - (t - AUFBRUCH) / 50)];

/** Bebenherde [x km, Tiefe km] — dieselben Orte wie im Schema */
export function bebenHerde(t: number): [number, number][] {
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), aus: [number, number][] = [];
  if (t >= ANFANG_RIFT && t < AUFBRUCH + 10) for (let i = 0; i < 14; i++) aus.push([(r() - .5) * 260, 3 + r() * 15]);
  if (rueckenAktiv(t) && t > AUFBRUCH) for (let i = 0; i < 8; i++) aus.push([rueckenX(t) + (r() - .5) * 60, ozeanTiefe(0) + r() * 8]);
  if (rinneAktiv(t) && t < KOLLISION) { const xr = kanteB(t); for (let i = 0; i < 40; i++) { const p = plattenBahn(r() * 1100); if (p.z > 690) continue; aus.push([xr + p.dx - r() * 25, 8 + p.z + r() * 15]); } }
  if (t >= KOLLISION && t < GIPFEL + 30) for (let i = 0; i < 26; i++) aus.push([-250 + r() * 700, 5 + r() * 60]);
  return aus;
}
/** Tempo der Platten in km je Mio. Jahre (÷ 10 = cm im Jahr), 0 = kein Pfeil */
export function tempo(t: number): [number, number] {
  if (t < ANFANG_RIFT || t >= KOLLISION + 50) return [0, 0];
  if (t < AUFBRUCH) return [-3, 3];
  return t >= KOLLISION ? [8, -8] : [geschwindigkeit("A", t), geschwindigkeit("B", t)];
}

export class WilsonSzene extends Buehne {
  /** Zeit in Mio. Jahren */ t = 0;
  schalter: Schalter = { beschriftung: true, konvektion: true, magnet: true, beben: true };
  /** Von einem Film vorgegebene Einstellung; null = Übersicht */ blick: Einstellung | null = null;
  readonly block: Block; private relief: Relief; private mantel = new WilsonMantel(); private feld: THREE.DataTexture; private stand = -1; private warmStand = "";
  private oben: { oben: number; litho: number; kruste: number }[] = []; private schlote: { x: number; y: number; z: number; art: "asche" | "dampf"; warte: number }[] = []; private guete: Guete; private p = new THREE.Vector3();
  private luft: Luftlage = { wx: .085, wz: -.02, boden: () => -9 };

  constructor(box: HTMLElement, opt: BuehnenOpt) {
    super(box, opt); this.guete = opt.guete; this.kamera.fov = 17; this.bild.film.uBelichtung.value = 1.4; this.bild.film.uSatt.value = 1.35; this.himmel.sonne(.62, -.85); this.himmel.eigen.uWolken.value = .55;
    this.relief = new Relief(opt.guete, this.u.uSonne); this.block = new Block(this.u, this.relief, opt.guete, 700); this.szene.add(this.block.gruppe);
    this.rauch = new Rauch(this.u, opt.guete);
    const w = this.block.w, n = 2048, pol = new Uint8Array(n); for (let i = 0; i < n; i++) pol[i] = normalGepolt((i + .5) / n * ZYKLUS) ? 255 : 0;
    const tp = new THREE.DataTexture(pol, n, 1, THREE.RedFormat); tp.magFilter = tp.minFilter = THREE.LinearFilter; tp.needsUpdate = true; w.uPol.value = tp;
    this.feld = new THREE.DataTexture(new Uint16Array(241 * 25), 241, 25, THREE.RedFormat, THREE.HalfFloatType); this.feld.magFilter = this.feld.minFilter = THREE.LinearFilter; w.uMantel.value = this.feld;
    // Maßstab unter dem Block
    const m = new THREE.Mesh(new THREE.BoxGeometry(1000 / KM, .035, .035), new THREE.MeshBasicMaterial({ color: 0x5c6470 })); m.position.set(raumX(X_MAX) - 500 / KM, BODEN - .16, 0); this.szene.add(m);
  }
  protected override vergiss() { this.stand = -1; this.warmStand = ""; }

  // ---------- Kamera ----------
  protected regie(): Einstellung {
    const a = this.breit; if (this.blick) return { ...this.blick, sicht: this.blick.sicht * Math.max(1, 1.7 / a) };
    return { ziel: new THREE.Vector3(0, -2.05, -TIEF * .3), sicht: Math.max(10.5, 18.8 / a), winkel: -.27, neigung: .37 };
  }

  // ---------- Modell → Bild ----------
  /** Ort auf der Landschaft (km im Querschnitt, km nach hinten) → x im Raum; dieselbe Bruchlinie wie im Relief */
  private quer(x: number, z: number) { return (x + naht(z)) / KM; }
  private stelle() {
    const t = this.t, sp = spalten(t), R = this.relief, W = this.block.w, d = R.profil.image.data as Float32Array;
    // Zwischen zwei Streifen bleibt im Modell selten eine Spalte leer: dann gilt der Nachbar
    sp.forEach((s0, i) => { const s = s0.art === "ozean" && !s0.streifen ? [sp[i - 1], sp[i + 1]].find(n => n?.streifen) ?? s0 : s0, k = i * 4, q = (SPALTEN + i) * 4; d[k] = s.oben; d[k + 1] = s.sediment; d[k + 2] = s.kruste; d[k + 3] = s.litho; d[q] = s.art === "ozean" ? 1 : 0; d[q + 1] = s.streifen?.alter ?? 0; d[q + 2] = (s.streifen?.seite ?? s.art) === "B" ? 1 : 0; d[q + 3] = s.see ? 1 : 0; });
    // Passive Ränder: Im Modell springt die Dicke an der Kante, in echt läuft sie weich über
    if (t >= AUFBRUCH && t < KOLLISION) for (const [x, an] of [[kanteA(t), true], [kanteB(t), t < SUBDUKTION]] as const) if (an) this.glaette(d, Math.round((x - X_MIN) / 12), Math.min(1, (t - AUFBRUCH) / 12));
    this.oben = sp;
    const A = kanteA(t), B = kanteB(t), offen = t >= AUFBRUCH && t < KOLLISION, bogenAn = t >= SUBDUKTION + 8 && t < KOLLISION ? glatt(0, 15, t - SUBDUKTION - 8) : 0, rift = t < AUFBRUCH + 12 ? riftGrad(t) * (1 - glatt(AUFBRUCH, AUFBRUCH + 12, t)) : 0, r = offen && rueckenAktiv(t) ? rueckenX(t) : -1e5;
    R.orte.value.set(offen ? A : 0, offen ? B : 0, r, B + BOGEN); R.versatz.value.set(verschiebung("A", t), verschiebung("B", t), verschiebung("A", t), verschiebung("OB", t)); R.rift.value = rift; R.bogen.value = bogenAn; R.gebirge.value = gebirge(t);
    this.schlote = []; const K = R.kegel.value, G = R.kegelGlut.value;
    const setze = (i: number, x: number, z: number, radius: number, h: number, an: number, glut: number, art: "asche" | "dampf", raum = this.quer(x, z)) => {
      K[i].set(x, z, h * an, radius); G[i] = glut * an; const u = this.hoeheKm(x); if (an > .3) this.schlote.push({ x: raum, y: hoch(-(Math.max(u, 0) * .4 + Math.min(u, 0) * .6 + h * an * .8)), z: -z / KM, art, warte: Math.random() * .6 });
    };
    BOGEN_KEGEL.forEach(([z, ra, h, dx], i) => setze(i, B + BOGEN + dx, z, ra, h, bogenAn, 1, "asche"));
    GRABEN_KEGEL.forEach(([z, ra, h, dx], i) => setze(6 + i, dx, z, ra, h, t < AUFBRUCH ? glatt(.3, .8, rift) : 0, .8, "asche"));
    setze(9, r, INSEL_Z, 150, 3.5, r > -9e4 ? glatt(AUFBRUCH + 45, AUFBRUCH + 80, t) * (1 - glatt(285, 308, t)) : 0, .6, "dampf", (r + naht((Math.floor(INSEL_Z / 470 + .15) + .35) * 470)) / KM);
    W.uT.value = t; W.uOrt.value.copy(R.orte.value); W.uRiftG.value = rift; W.uFalten.value = gebirge(t); W.uNaht.value = t >= KOLLISION || t < AUFBRUCH ? 1 : 0; W.uBogenAn.value = bogenAn; W.uPlume.value.set(...plume(t));
    W.uTrocken.value = Math.max(1 - glatt(AUFBRUCH, 130, t), glatt(KOLLISION + 30, ZYKLUS, t)); R.rechne(this.renderer);
    this.platte(); this.pfeile(); if (this.schalter.beben) this.beben();
  }
  private glaette(d: Float32Array, i: number, an: number) {
    for (const [k, r] of [[2, 14], [3, 26]]) { const a = klemm(i - r, 0, SPALTEN - 1), b = klemm(i + r, 0, SPALTEN - 1), ya = d[a * 4 + k], yb = d[b * 4 + k]; for (let j = a; j <= b; j++) { const q = (j - a) / Math.max(1, b - a), y = ya + (yb - ya) * q * q * (3 - 2 * q); d[j * 4 + k] += (Math.max(y, d[j * 4 + 1] + d[j * 4] + .5) - d[j * 4 + k]) * an; } }
  }
  private hoeheKm(x: number) { return -(this.oben[klemm(Math.round((x - X_MIN) / 12), 0, this.oben.length - 1)]?.oben ?? 0); }

  private platte() {
    const n = this.block.platte, pl = abtauchendePlatte(this.t); n.visible = !!pl; if (!pl) return;
    const o = n.geometry.attributes.position as THREE.BufferAttribute, a = n.geometry.attributes.aP as THREE.BufferAttribute, blass = pl.abriss ? klemm(1.15 - pl.abriss / 700, .12, 1) : 1; let k = 0;
    const reihe = (teil: PlattenPunkt[], ab: number, deck: number) => teil.forEach((p, i) => { if (k >= 340) return; const s = ab + i * 10; o.setXYZ(k * 2, raumX(p.x), hoch(p.z), .012); o.setXYZ(k * 2 + 1, raumX(p.x - Math.sin(p.winkel) * p.dick), hoch(p.z + Math.cos(p.winkel) * p.dick), .012); a.setXYZW(k * 2, s, 0, p.dick, deck); a.setXYZW(k * 2 + 1, s, 1, p.dick, deck); k++; });
    reihe(pl.haengt, 0, 1); reihe(pl.sinkt, 400, blass); o.needsUpdate = a.needsUpdate = true; n.geometry.setDrawRange(0, Math.max(0, k - 1) * 6);
  }
  private pfeile() {
    const t = this.t, v = tempo(t), xs = t < AUFBRUCH ? [-1250, 1250] : [Math.max(X_MIN + 1300, kanteA(t) - 1250), Math.min(X_MAX - 1100, kanteB(t) + 1500)];
    this.block.pfeile.forEach((p, i) => { const l = Math.min(2.1, .55 + Math.abs(v[i]) * .055); p.visible = Math.abs(v[i]) >= .5; p.scale.set(l * Math.sign(v[i] || 1), .8 + l * .15, .8 + l * .3); p.position.set(raumX(xs[i]) - l * Math.sign(v[i] || 1) / 2, 1.02, -TIEF * .52); });
  }
  private beben() {
    const h = bebenHerde(this.t), o = this.block.beben.geometry.attributes.position as THREE.BufferAttribute; h.forEach(([x, z], i) => o.setXYZ(i, raumX(x), hoch(z), .03)); o.needsUpdate = true; this.block.beben.geometry.setDrawRange(0, h.length);
  }
  /** Temperatur und mitschwimmende Körnchen aus dem Strömungslöser */
  private stroemung() {
    const d = this.feld.image.data as Uint16Array, an = this.schalter.konvektion, S = this.block.strom; S.visible = an;
    if (!an) { if (this.warmStand === "ruhig") return; this.warmStand = "ruhig"; for (let j = 0; j < 25; j++) d.fill(THREE.DataUtils.toHalfFloat(.66 - .12 * (j / 24)), j * 241, (j + 1) * 241); this.feld.needsUpdate = true; return; }
    this.warmStand = "stroemt"; const m = this.mantel, k = m.k; m.schritt(this.t); for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(klemm(k.T[i], 0, 1.2)); this.feld.needsUpdate = true;
    const o = S.geometry.attributes.position as THREE.BufferAttribute, hell = S.geometry.attributes.aHell as THREE.BufferAttribute, zahl = [260, 450, 700][this.guete]; let n = 0;
    for (let i = 0; i < zahl; i++) {
      const p = m.teilchen[i], x = X_MIN + p.x * 720, z = (1 - p.z) * 720, s = this.oben[klemm(Math.round((x - X_MIN) / 12), 0, 800)]; if (!s || z < s.litho + 8 || z > 712) continue;
      const [u, w] = k.geschwindigkeit(p.x, p.z), v = Math.hypot(u, w); if (v < 1e-3) continue; const l = Math.min(130, 26 + v * .9) / v, T = k.T[k.idx(klemm(Math.round(p.x / k.dx), 0, 240), klemm(Math.round(p.z / k.dz), 0, 24))], h = T < .32 ? 0 : .28 + .3 * klemm(v / 90, 0, 1);
      o.setXYZ(n * 2, raumX(x), hoch(z), .008); o.setXYZ(n * 2 + 1, raumX(klemm(x - u * l, X_MIN, X_MAX)), hoch(klemm(z + w * l, s.litho, 719)), .008); hell.setX(n * 2, h); hell.setX(n * 2 + 1, 0); n++;
    }
    S.geometry.setDrawRange(0, n * 2); o.needsUpdate = hell.needsUpdate = true;
  }

  protected bewege(dt: number) {
    const W = this.block.w; W.uMagnet.value += ((this.schalter.magnet ? 1 : 0) - W.uMagnet.value) * Math.min(1, dt * 5); if (this.neu) W.uMagnet.value = this.schalter.magnet ? 1 : 0;
    // Auf schwachen Rechnern reicht jedes zweite Bild für Landschaft und Strömung
    const dran = this.guete > 0 || this.bildNr % 2 === 0;
    if (this.t !== this.stand && (dran || this.neu || Math.abs(this.t - this.stand) > 4)) { if (Math.abs(this.t - this.stand) > 12) this.rauch!.leer(); this.stand = this.t; this.stelle(); }
    if (this.bildNr % (this.guete ? 2 : 3) === 0 || this.neu) this.stroemung();
    this.block.beben.visible = this.schalter.beben; this.block.hochPx.value = this.leinwand.height;
    const R = this.rauch!; for (const s of this.schlote) {
      s.warte -= dt * R.anteil; if (s.warte > 0) continue; const asche = s.art === "asche"; s.warte = asche ? .34 : .6;
      R.neu({ x: s.x, y: s.y, z: s.z, vx: (Math.random() - .5) * .03, vy: asche ? .30 : .16, vz: (Math.random() - .5) * .03, gross: asche ? .035 : .03, wuchs: asche ? .042 : .03, dauer: asche ? 4.6 : 3.4, hell: asche ? .34 + Math.random() * .16 : .9, dicht: asche ? .8 : .5, glut: asche ? .35 : 0 });
    }
    R.schritt(dt, this.luft);
  }

  // ---------- Beschriftung ----------
  protected override beschrifte() {
    const t = this.t, A = kanteA(t), B = kanteB(t), P = (x: number, z: number, tief = 0) => this.p.clone().set(raumX(x), hoch(z), tief ? -tief / KM : .04), oben = (x: number) => -Math.max(0, this.hoeheKm(x));
    for (const [z, n] of [[0, "0 km"], [10, "10"], [50, "50"], [100, "100"], [410, "410"], [660, "660 km"]] as [number, string][]) this.schild("mass" + z, n, this.p.set(raumX(X_MIN) - .3, hoch(z), .02), { art: "mass" });
    this.schild("lang", "1000 km", this.p.set(raumX(X_MAX) - 500 / KM, BODEN - .36, 0), { art: "mass" });
    const v = tempo(t); this.block.pfeile.forEach((p, i) => { if (p.visible) this.schild("v" + i, `${(Math.abs(v[i]) / 10).toLocaleString("de-DE", { maximumFractionDigits: 1 })} cm/Jahr`, this.p.set(p.position.x + p.scale.x / 2, 1.1, p.position.z), { stiel: 12, art: "tempo" }); });
    if (!this.schalter.beschriftung) return;
    const flach = (id: string, x: number, z: number) => this.schild(id, id, P(x, z), { art: "gestein" }), fahne = (id: string, ort: THREE.Vector3, stiel = 34) => this.schild(id, id, ort, { stiel });
    flach("Asthenosphäre", X_MIN + 900, 260); flach("Lithosphäre", X_MIN + 900, 95); flach("Kontinentale Kruste", Math.max(X_MIN + 1050, Math.min(A, 0) - 1800), 19);
    if (t < ANFANG_RIFT) {
      fahne("Superkontinent", P(-1500, oben(-1500), 1500)); flach("alte Naht (Sutur)", 420, 24); if (t > 8) flach("Manteldiapir (Plume)", 1050, 700 - 520 * (t / ANFANG_RIFT)); if (t > 12) fahne("Aufwölbung", P(250, oben(250), 500)); return;
    }
    if (t < AUFBRUCH) { fahne("Grabenbruch", P(0, oben(0)), 60); fahne("Grabenschulter", P(-360, oben(-360))); flach("Plume", 620, 300); return; }
    if (t < KOLLISION) {
      fahne("Kontinent A", P(Math.max(X_MIN + 900, A - 1500), oben(A - 1500), 1500)); fahne("Kontinent B", P(Math.min(X_MAX - 700, B + 1700), oben(B + 1700), 1300));
      if (rueckenAktiv(t)) fahne(t < 90 ? "junger Ozeanboden" : "Mittelozeanischer Rücken", P(rueckenX(t), ozeanTiefe(0)), 78);
      if (B - A > 2000) { const m = (A + (rueckenAktiv(t) ? rueckenX(t) : B)) / 2; fahne("Tiefseeebene", P(m, -this.hoeheKm(m)), 60); }
      if (t > 80) fahne(t < SUBDUKTION ? "Schelf (passiver Rand)" : "Schelf", P(A - 60, Math.max(0, -this.hoeheKm(A - 60))), 40);
      if (t > AUFBRUCH + 20 && B - A > 900) { const m = Math.max(A + 350, (A + B) / 2 - 900); flach("Ozeanische Kruste", m, 13.5); }
      if (rinneAktiv(t)) { fahne("Tiefseerinne", P(B - 20, -this.hoeheKm(B - 20)), 74); if (t > SUBDUKTION + 10) fahne("Vulkanbogen", P(B + BOGEN, -this.hoeheKm(B + BOGEN) - 1), 40); if (t > SUBDUKTION + 15) { const p = plattenBahn(480); flach("abtauchende Platte", B + p.dx + 560, p.z - 20); } }
      return;
    }
    const g = gebirge(t); fahne(t < GIPFEL ? "Gebirge wächst" : g > .5 ? "Hochgebirge" : "Rumpfgebirge", P(120, oben(120) - 1), 40);
    if (g > .3) flach("Gebirgswurzel", 160, 35 + 35 * g + 14); flach("Sutur (alte Naht)", -560, 24); if (t < KOLLISION + 60) flach("abreißende Platte", 1000, 420);
  }
  override entsorge() { this.block.entsorge(); this.relief.entsorge(); super.entsorge(); }
}
