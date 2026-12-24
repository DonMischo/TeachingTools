/**
 * Vulkan als Blockbild: Landschaft mit herausgeschnittenem Tortenstück, dazu der Ausbruch.
 * Berg, Lava, Asche und Schichten rechnet das Modell (lib/vulkan/modell.ts); hier entstehen daraus Bild und Rauch.
 */
import * as THREE from "three";
import { Buehne, type BuehnenOpt, type Einstellung } from "@/lib/blockbild/buehne";
import { klemm, zieh } from "@/lib/blockbild/kit";
import { Funken, Rauch, type Luftlage } from "@/lib/blockbild/rauch";
import { STOFFE, type Magma, type Vulkan } from "@/lib/vulkan/modell";
import type { Marke } from "@/lib/gelaende/formen";
import { GAENGE, Block } from "./block";
import { Gelaende } from "./gelaende";
import { BREIT, HALB, REIHEN, SPALTEN, STOFF_NR, bisRand, groessterSee, mass, ort, schichtFarbe, waende, wandSpalten, zelleBei, type Mass } from "./masse";

export type Tageszeit = "tag" | "abend" | "nacht";
export interface VulkanBild { v: Vulkan; magma: Magma; /** Schnittrichtung A–B in Grad */ winkel: number; /** Öffnung des Tortenstücks in Grad, 0 = zu */ oeffnung: number; schilder: boolean; marken: Marke[]; tageszeit: Tageszeit; seen: Uint8Array | null }
const LICHTER: Record<Tageszeit, [number, number, number, number]> = { tag: [.60, -.75, 1.35, .62], abend: [.13, -1.35, 1.75, .75], nacht: [-.3, -.8, 2.7, .4] };
const Z = () => Math.random() - .5;

export class VulkanSzene extends Buehne {
  bildstand: VulkanBild | null = null;
  readonly block: Block; readonly gelaende: Gelaende; private funken: Funken; private m: Mass | null = null; private zuletzt: Vulkan | null = null; private stand = ""; private wandStand = ""; private licht = ""; private offenIst = 0; private winkelIst = 0;
  private luft: Luftlage = { wx: 0, wz: 0, boden: () => 0 }; private aus = { asche: 0, bomben: 0, lava: 0, glut: 0, dampf: 0, kueste: 0 }; private naechsterBlitz = 3; private p = new THREE.Vector3(); private traege = .25; private calderen = 0; private gipfel = 0; private weite = 0;

  constructor(box: HTMLElement, opt: BuehnenOpt) {
    super(box, opt); this.kamera.fov = 20; this.grenzen = { winkel: 9, unten: .04, oben: 1.45 }; this.bild.film.uSatt.value = 1.32;
    this.gelaende = new Gelaende(opt.guete, 160, this.u.uSonne); this.block = new Block(this.u, this.gelaende, opt.guete); this.szene.add(this.block.gruppe);
    this.rauch = new Rauch(this.u, opt.guete); this.funken = new Funken(this.u, opt.guete); this.szene.add(this.funken.netz); this.luft.boden = (x, z) => this.hoehe(x, z);
  }
  protected override vergiss() { this.gelaende.neu = true; this.stand = this.wandStand = this.licht = ""; }

  /** Geländehöhe im Raum; −9 neben dem Block und im herausgeschnittenen Stück */
  hoehe(x: number, z: number): number {
    const v = this.zuletzt, m = this.m; if (!v || !m) return 0; if (Math.abs(x) > HALB || Math.abs(z) > HALB) return -9;
    if (this.imSchnitt(x, z)) return -9; return Math.max(this.gelaende.bei(zelleBei(v, x), zelleBei(v, z)) * m.hoch, v.meer !== null ? 0 : -9);
  }
  private imSchnitt(x: number, z: number) { const w = this.block.w, o = w.uOffen.value; if (o <= 0) return false; const dx = x - w.uMitte.value.x, dz = z - w.uMitte.value.y, a = w.uWandA.value, b = w.uWandB.value, p = dx * a.y - dz * a.x, q = dx * b.y - dz * b.x; return o < Math.PI ? p > 0 && q < 0 : p > 0; }

  // ---------- Kamera ----------
  protected regie(): Einstellung {
    const a = this.breit, w = this.block.w, ganz = (Math.abs(Math.cos(this.winkelIst)) + Math.abs(Math.sin(this.winkelIst))) * BREIT * .86, h = this.gipfel, m = w.uMitte.value;
    return { ziel: new THREE.Vector3(m.x * (this.zuletzt?.platte ? 0 : .2), h * .28 - .55 + this.weite * .46, m.y * .2), sicht: Math.max(8.6 + h * .5, ganz * (this.zuletzt?.platte ? 1.17 : 1.06) / a) + this.weite, winkel: -this.winkelIst - .16, neigung: .31 };
  }

  // ---------- Modell → Bild ----------
  protected bewege(dt: number) {
    const b = this.bildstand; if (!b) return; const { v } = b, W = this.block.w, m = mass(v), G = this.gelaende, erst = this.neu;
    if (v !== this.zuletzt) { const frisch = this.zuletzt === null || this.m?.quer !== m.quer; this.zuletzt = v; this.m = m; G.neu ||= frisch; this.rauch!.leer(); this.funken.leer(); this.calderen = v.calderen.length; this.stand = this.wandStand = ""; this.block.tief(m.boden); W.uKammer.value.set(...m.kammer); W.uSchnee.value = v.meer === null ? 1 : 0; W.uMeer.value = v.meer ?? -99; this.block.meer.visible = v.meer !== null; }
    // Tageszeit
    if (this.licht !== b.tageszeit) { this.licht = b.tageszeit; const [h, r, bel, wo] = LICHTER[b.tageszeit]; this.himmel.sonne(h, r); this.himmel.eigen.uWolken.value = wo; this.bild.film.uBelichtung.value = bel; this.bild.film.uGlanzM.value = b.tageszeit === "tag" ? .08 : .13; this.block.wolken.visible = b.tageszeit !== "nacht"; W.uWolkig.value = b.tageszeit === "nacht" ? 0 : .75; G.wecke(); }
    // Eine Caldera sackt in gut zwei Sekunden ein
    if (v.calderen.length > this.calderen) { this.traege = 1.1; this.erschuetterung = 1; } this.calderen = v.calderen.length; this.traege = zieh(this.traege, .25, dt, 3);
    const jetzt = `${v.nr}/${v.ausbruch?.schritt ?? -1}/${v.schichten.length}`, geaendert = jetzt !== this.stand; this.stand = jetzt; G.folge(v, dt, this.traege, this.renderer, m.hoch, geaendert || erst);
    // Schnitt: Öffnung und Richtung laufen weich nach
    const ow = b.oeffnung * Math.PI / 180, ww = b.winkel * Math.PI / 180; this.offenIst = erst ? ow : Math.abs(ow - this.offenIst) < .003 ? ow : zieh(this.offenIst, ow, dt, .18); this.winkelIst = erst ? ww : Math.abs(ww - this.winkelIst) < .003 ? ww : zieh(this.winkelIst, ww, dt, .18);
    const mx = ort(v, v.mitte % v.n + .5), mz = ort(v, Math.floor(v.mitte / v.n) + .5), [ra, rb] = waende(this.winkelIst, this.offenIst); W.uMitte.value.set(mx, mz); W.uBezug.value = v.B[v.mitte] * m.hoch; W.uWandA.value.set(...ra); W.uWandB.value.set(...rb); W.uOffen.value = this.offenIst < .02 ? 0 : this.offenIst; W.uLang.value.set(bisRand(mx, mz, ra), bisRand(mx, mz, rb));
    const taktWand = `${v.nr}/${v.schichten.length}/${v.ausbruch ? Math.floor(v.ausbruch.schritt / 6) : "r"}/${this.winkelIst.toFixed(3)}/${this.offenIst.toFixed(3)}`; if (taktWand !== this.wandStand && W.uOffen.value > 0) { this.wandStand = taktWand; this.waendeNeu(v, m, ra, rb); }
    const oben = G.bei(v.mitte % v.n + .5, Math.floor(v.mitte / v.n) + .5) * m.hoch; W.uSchlotOben.value = oben; this.gipfel = Math.max(0, oben);
    const a = v.ausbruch, gipfelAn = a?.schlot.art === "gipfel" && (a.asche || a.rest > 0) ? 1 : 0; W.uMagma.value.set(zieh(W.uMagma.value.x, gipfelAn, dt, .35), zieh(W.uMagma.value.y, a ? 1 : 0, dt, .8), v.calderen.length ? v.calderen[v.calderen.length - 1].r / v.n * BREIT : 0, v.platte ? 1 : 0);
    this.see(b, m); this.ausbruch(b, m, dt); this.weite = zieh(this.weite, a?.asche && a.wasser !== "tief" ? 2 + 2.6 * a.explosiv : 0, dt, 1.6);
  }

  private waendeNeu(v: Vulkan, m: Mass, ra: [number, number], rb: [number, number]) {
    const B = this.block, W = B.w, bezug = v.B[v.mitte], puffer = new Float32Array(SPALTEN * REIHEN); W.uAnzahl.value = Math.min(v.schichten.length, REIHEN - 2);
    [ra, rb].forEach((r, i) => { wandSpalten(v, r, i ? W.uLang.value.y : W.uLang.value.x, bezug, puffer); const ab = i * puffer.length; for (let k = 0; k < puffer.length; k++) B.grenzen[ab + k] = THREE.DataUtils.toHalfFloat(puffer[k] * m.hoch); });
    v.schichten.slice(0, REIHEN - 2).forEach((s, i) => { const f = schichtFarbe(s.stoff, i); for (let c = 0; c < 3; c++) B.arten[i * 4 + c] = Math.sqrt(Math.min(1, f[c])) * 255; B.arten[i * 4 + 3] = Math.round((STOFF_NR[s.stoff] + .3) / 8 * 255); }); B.schichtenNeu();
    // Gänge zu Schloten, die nahe an einer Wand liegen; die jüngsten zuerst
    const g = W.uGang.value; let n = 0; g.forEach(x => x.set(0, 0, 0, -1));
    for (const s of [...v.schlote].reverse()) {
      if (s.art === "gipfel" || n >= GAENGE) continue; const x = ort(v, s.i + .5) - W.uMitte.value.x, z = ort(v, s.j + .5) - W.uMitte.value.y, wand = [ra, rb].findIndex(r => Math.abs(x * r[1] - z * r[0]) < .32 && x * r[0] + z * r[1] > .3 && (!v.platte || Math.hypot(x, z) < 1)); if (wand < 0) continue;
      const r = wand ? rb : ra, weg = x * r[0] + z * r[1]; if (g.slice(0, n).some(q => q.w === wand && Math.abs(q.x - weg) < .35)) continue; g[n++].set(weg, this.gelaende.bei(s.i + .5, s.j + .5) * m.hoch, v.ausbruch?.schlot === s ? 1 : 0, wand);
    }
  }
  /** Kratersee: die größte zusammenhängende Senke, die Regen gefüllt hat */
  private see(b: VulkanBild, m: Mass) {
    const B = this.block, S = B.see, s = b.seen; if (!s) { S.visible = false; this.seeStand = null; return; } if (s === this.seeStand) return; this.seeStand = s;
    const { v } = b, n = v.n, g = groessterSee(s, v.G, n); S.visible = !!g; if (!g) return; let x = 0, y = 0, r = 0; for (const k of g.zellen) { x += k % n; y += Math.floor(k / n); } x /= g.zellen.length; y /= g.zellen.length;
    B.umriss.fill(0); for (const k of g.zellen) { const i = k % n, j = Math.floor(k / n); r = Math.max(r, Math.hypot(i - x, j - y)); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (i + di >= 0 && i + di < n && j + dj >= 0 && j + dj < n) B.umriss[k + dj * n + di] = 255; } B.umrissNeu();
    B.w.uSee.value.set(ort(v, x + .5), ort(v, y + .5), (r + 2) / n * BREIT, (g.spiegel - 4) * m.hoch);
  }
  private seeStand: Uint8Array | null = null;

  // ---------- Ausbruch ----------
  private ausbruch(b: VulkanBild, m: Mass, dt: number) {
    const { v, magma } = b, a = v.ausbruch, R = this.rauch!, A = this.aus, k = R.anteil, wr = (magma.windAus + 180) * Math.PI / 180, gross = !!v.wolke?.gross && v.wolke.alter < 60, klein = v.platte ? .5 : 1;
    this.luft.wx = Math.sin(wr) * magma.wind * .62; this.luft.wz = -Math.cos(wr) * magma.wind * .62;
    const sc = a?.schlot, sx = sc ? ort(v, sc.i + .5) : this.block.w.uMitte.value.x, sz = sc ? ort(v, sc.j + .5) : this.block.w.uMitte.value.y, boden = Math.max(this.gelaende.bei(zelleBei(v, sx), zelleBei(v, sz)) * m.hoch, v.meer !== null ? 0 : -9);
    const ex = a?.asche && a.wasser !== "tief" ? a.explosiv : gross ? 1 : 0, dampf = a?.wasser === "flach", takt = (n: keyof typeof A, je: number) => { A[n] += dt * je; const z = Math.floor(A[n]); A[n] -= z; return Math.min(z, 12); };
    if (ex > 0) {
      // Aschesäule: schießt heraus, steigt auf, breitet sich zum Schirm aus, der Wind zieht ihn fort
      const schirm = boden + (1.7 + 2.9 * ex) * klein;
      for (let i = takt("asche", (18 + 26 * ex) * k); i > 0; i--) R.neu({ x: sx + Z() * .2 * klein, y: boden + .02, z: sz + Z() * .2 * klein, vx: Z() * .5 * klein, vy: (2.3 + 2.6 * ex + Math.random()) * klein, vz: Z() * .5 * klein, gross: (.20 + .22 * ex) * klein, wuchs: (.20 + .14 * ex) * klein, dauer: 5 + 3 * ex, hell: dampf ? .62 + Math.random() * .25 : Math.random() * .10, glut: dampf ? .1 : .9, dicht: .96, schirm });
      for (let i = takt("bomben", 60 * ex * k); i > 0; i--) { const w = Math.random() * 6.283, s = (.4 + Math.random() * 1.5) * klein; this.funken.neu(sx, boden + .05, sz, Math.cos(w) * s, (2.2 + Math.random() * 3.2) * Math.sqrt(klein), Math.sin(w) * s, .55); }
      this.erschuetterung = Math.max(this.erschuetterung, .25 * ex);
      // Blitze in der Aschewolke
      const E = R.eigen; this.naechsterBlitz -= dt * ex; if (this.naechsterBlitz < 0) { this.naechsterBlitz = .9 + Math.random() * 3.4; E.uBlitz.value.set(sx + Z() * 1.2 * klein, boden + (.8 + Math.random() * 2) * klein, sz + Z() * 1.2 * klein); E.uBlitzStark.value = 5; }
    }
    R.eigen.uBlitzStark.value *= Math.exp(-dt * 9);
    // Glutwolke: rast die Hänge hinab (nicht in den Schnitt hinein)
    if (gross && magma.sio2 >= 54 || (a?.asche && a.explosiv > .45 && a.asche.rest < a.asche.proSchritt * 28)) for (let i = takt("glut", 80 * k); i > 0; i--) { const w = Math.random() * 6.283, x = sx + Math.cos(w) * .35, z = sz + Math.sin(w) * .35; if (this.imSchnitt(x, z)) continue; R.neu({ x, y: this.hoehe(x, z) + .1, z, vx: Math.cos(w) * 1.7, vz: Math.sin(w) * 1.7, gross: .26, wuchs: .30, dauer: 3.6, hell: .06 + Math.random() * .1, glut: .3, dicht: .96, hang: true }); }
    if (a && !a.asche && a.rest > 0 && a.wasser !== "tief") {
      // Lava tritt aus: bei Basalt Fontänen, sonst nur Dampf und Gas
      const basalt = a.stoff === "basalt"; for (let i = takt("lava", (basalt ? 85 : 9) * k); i > 0; i--) { const c = a.schlot.zellen[Math.floor(Math.random() * a.schlot.zellen.length)], x = ort(v, c % v.n + .5), z = ort(v, Math.floor(c / v.n) + .5); this.funken.neu(x + Z() * .06, this.gelaende.bei(c % v.n + .5, Math.floor(c / v.n) + .5) * m.hoch + .03, z + Z() * .06, Z() * .55 * klein, (.9 + Math.random() * (basalt ? 1.5 : .5)) * Math.sqrt(klein), Z() * .55 * klein, .7); }
      for (let i = takt("dampf", 5 * k); i > 0; i--) R.neu({ x: sx, y: boden + .04, z: sz, vy: .75 * klein, vx: Z() * .2, vz: Z() * .2, gross: .09 * klein, wuchs: .16 * klein, dauer: 4, hell: .28 + Math.random() * .2, glut: .5, dicht: .5 });
    } else if (!a && v.nr > 0 && boden > (v.meer ?? -1e9) + .03 && !v.platte) for (let i = takt("dampf", 1.6 * k); i > 0; i--) R.neu({ x: sx + Z() * .12, y: boden + .02, z: sz + Z() * .12, vy: .42, gross: .05, wuchs: .09, dauer: 4.2, hell: .92, dicht: .4 });
    // Lava erreicht das Meer: weiße Dampffahnen an der Küste
    if (a && v.meer !== null && !a.asche) for (let i = takt("kueste", 26 * k); i > 0; i--) { const [i0, i1, j0, j1] = v.box; if (i1 < i0) break; const x = i0 + Math.floor(Math.random() * (i1 - i0 + 1)), y = j0 + Math.floor(Math.random() * (j1 - j0 + 1)), q = y * v.n + x, h = v.G[q] + v.L[q]; if (v.L[q] < .2 || Math.abs(h * m.hoch) > .06) continue; R.neu({ x: ort(v, x + .5), y: .03, z: ort(v, y + .5), vy: .7 * klein, vx: Z() * .2, vz: Z() * .2, gross: .08 * klein, wuchs: .2 * klein, dauer: 3.4, hell: .97, dicht: .6 }); }
    R.schritt(dt, this.luft); this.funken.schritt(dt, this.luft);
  }

  // ---------- Beschriftung ----------
  protected override beschrifte() {
    const b = this.bildstand, m = this.m; if (!b || !m) return; const { v } = b, W = this.block.w, offen = W.uOffen.value > .35, mi = W.uMitte.value, n = this.p;
    // Höhenskala an der Außenkante der linken Schnittwand
    const [ra, rb] = [W.uWandA.value, W.uWandB.value], links = this.seite(rb, mi) < this.seite(ra, mi) ? 1 : 0, r = links ? rb : ra, l = links ? W.uLang.value.y : W.uLang.value.x, auf = (weg: number, y: number, wand = links) => { const d = wand ? rb : ra, nx = wand ? -d.y : d.y, nz = wand ? d.x : -d.x; return n.clone().set(mi.x + d.x * weg + nx * .02, y, mi.y + d.y * weg + nz * .02); };
    if (offen) for (const z of v.platte ? [0, -3000] : v.meer !== null ? [500, 0, -500, -1000] : [1000, 500, 0, -500, -1000]) this.schild("mass" + z, `${z.toLocaleString("de-DE")} m`, n.clone().set(mi.x + r.x * (l + .12), z * m.hoch, mi.y + r.y * (l + .12)), { art: "mass" });
    if (!b.schilder) return;
    if (offen) {
      const fest = (id: string, o: THREE.Vector3) => this.schild(id, id, o, { art: "gestein" }), rechts = links ? 0 : 1, S = v.schichten, K = W.uKammer.value;
      fest("Magmakammer", auf(K.y * .45, K.x - (v.platte ? .02 : 0), rechts)); if (v.platte) { fest("Mantelplume (Hotspot, ortsfest)", auf(1.5, m.boden + .55, rechts)); fest("Lithosphäre", auf(Math.min(l, 4) * .8, -2.55)); fest("← Pazifische Platte, 9 cm/Jahr", auf(Math.min(l, 9) * .55, -1.66)); } else fest("Grundgebirge", auf(l * .62, -1.5));
      if (this.gipfel - v.B[v.mitte] * m.hoch > .15) fest("Schlot", auf(.42, (W.uSchlotOben.value + K.x) * .42, rechts));
      // dickste Lava- und Ascheschicht dort, wo die Wand die Flanke schneidet
      const x = zelleBei(v, mi.x + r.x * 1.5), y = zelleBei(v, mi.y + r.y * 1.5), k = klemm(Math.floor(y), 0, v.n - 1) * v.n + klemm(Math.floor(x), 0, v.n - 1); let z = v.B[k], lava = [0, 0], asche = [0, 0];
      for (const s of S) { const d = s.d[k], t = STOFFE[s.stoff].locker ? asche : lava; if (d > t[1]) { t[0] = z + d / 2; t[1] = d; } z += d; } if (lava[1] * m.hoch > .03) fest("Lavaschicht", auf(1.5, lava[0] * m.hoch)); if (asche[1] * m.hoch > .03) fest("Ascheschicht", auf(1.5, asche[0] * m.hoch));
    }
    b.marken.forEach((x, i) => { const px = ort(v, x.x), pz = ort(v, x.y); if (this.imSchnitt(px, pz)) return; this.schild("marke" + i, x.text, n.clone().set(px, this.hoehe(px, pz), pz), { stiel: 30, titel: x.erklaerung }); });
  }
  /** Bildschirm-x einer Wandrichtung, um links und rechts zu unterscheiden */
  private seite(r: THREE.Vector2, m: THREE.Vector2) { return new THREE.Vector3(m.x + r.x * 3, 0, m.y + r.y * 3).project(this.kamera).x; }
  override entsorge() { this.funken.entsorge(); this.block.entsorge(); this.gelaende.entsorge(); super.entsorge(); }
}
