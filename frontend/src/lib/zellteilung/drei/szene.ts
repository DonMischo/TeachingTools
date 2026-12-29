/**
 * Glasbühne: zeigt eine Teilung (teilung.ts) und nimmt sie in die Hand. Jeder Strang ist ein kleines Seil: Der Knoten
 * zieht, die Arme schleifen nach. Die Bühne entscheidet nichts, sie meldet nur Handgriffe (`onZug`).
 */
import * as THREE from "three";
import { Buehne, type BuehnenOpt, type Einstellung } from "@/lib/blockbild/buehne";
import { glatt, klemm, zieh } from "@/lib/blockbild/kit";
import { GLAS, buchstabe, geneVon, knoten, laenge } from "../chromosom";
import { form, rahmen, STUECK, zellRaum, type Punkt } from "../form";
import { anteil, haengt, loslassen, perlen, type Griff } from "../griff";
import { kannTauschen, knotenOrt, neu, partner, type Faden, type Teilung, type Zug } from "../teilung";
import { gemeinsam, stoffFaden, stoffHaut, stoffPerle, stoffStab, stoffTisch, stoffZeichen, zeichenKarte, ZEICHEN } from "./glas";

const MAX = 28, FEIN = 4, DICK = .138, FASERN = 40, GLIEDER = 14;
interface Seil { p: Float32Array; v: Float32Array; n: number; licht: number }
interface Hand extends Griff { zeiger: number; glied: number; start: THREE.Vector3; d: THREE.Vector3; ort: THREE.Vector3 }
interface Treffer extends Griff { glied: number }

export class ZellSzene extends Buehne {
  t: Teilung = neu("mitose", []); onZug: ((z: Zug) => void) | null = null; onZelle: ((i: number) => void) | null = null;
  /** hervorgehobene Zelle und Text unter jeder Zelle */ wahl = -1; zellText: string[] = [];
  private g = gemeinsam(); private seile = new Map<number, Seil>(); private ziel = new Map<number, Punkt[]>(); private stand: Teilung | null = null;
  private griff: Hand | null = null; private schwebt: Treffer | null = null; private strahl = new THREE.Raycaster(); private ebene = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private stab: THREE.Mesh; private seiten: number; private perlen: THREE.InstancedMesh; private zeichen: THREE.InstancedMesh; private fasern: THREE.Mesh; private haut: THREE.ShaderMaterial; private raus: (() => void)[] = [];
  private kugeln = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 3.4)); private farben = GLAS.map(f => new THREE.Color(f)); private m4 = new THREE.Matrix4(); private f = new THREE.Color(); private a = new THREE.Vector3(); private b2 = new THREE.Vector3(); private puls = 0;

  constructor(box: HTMLElement, opt: BuehnenOpt) {
    super(box, opt); this.himmel.wand.visible = false; this.grenzen = { winkel: .7, unten: -.6, oben: .6 };
    const film = this.bild.film; film.uBelichtung.value = 1.32; film.uSatt.value = 1.4; film.uGlanzM.value = .11; film.uVignette.value = .12;
    this.leinwand.setAttribute("aria-label", `${opt.name} in 3D. Alle Griffe gibt es auch als Knöpfe unter dem Bild.`);
    this.g.uRausch = this.u.uRausch as never; this.g.uZeit = this.u.uZeit;
    const voll = new THREE.PlaneGeometry(2, 2), tisch = new THREE.Mesh(voll, stoffTisch(this.g)); tisch.frustumCulled = false; tisch.renderOrder = -9; this.szene.add(tisch);
    this.seiten = opt.guete ? 14 : 9; this.stab = new THREE.Mesh(this.stabNetz(), stoffStab(this.g)); this.stab.frustumCulled = false; this.szene.add(this.stab);
    this.perlen = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), stoffPerle(this.g), 48); this.perlen.setColorAt(0, this.f); this.perlen.frustumCulled = false; this.szene.add(this.perlen);
    const netz = new THREE.BufferGeometry(), punkte = FASERN * GLIEDER * 2, idx: number[] = [];
    netz.setAttribute("position", new THREE.BufferAttribute(new Float32Array(punkte * 3), 3)); netz.setAttribute("aWo", new THREE.BufferAttribute(new Float32Array(punkte * 3), 3));
    for (let i = 0; i < FASERN; i++) for (let j = 0; j < GLIEDER - 1; j++) { const k = (i * GLIEDER + j) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    netz.setIndex(idx); this.fasern = new THREE.Mesh(netz, stoffFaden(this.g)); this.fasern.frustumCulled = false; this.fasern.renderOrder = 2; this.szene.add(this.fasern);
    const platte = new THREE.PlaneGeometry(1, 1); platte.setAttribute("aFeld", new THREE.InstancedBufferAttribute(new Float32Array(48), 1)); platte.setAttribute("aBlass", new THREE.InstancedBufferAttribute(new Float32Array(48).fill(1), 1));
    this.zeichen = new THREE.InstancedMesh(platte, stoffZeichen(zeichenKarte()), 48); this.zeichen.frustumCulled = false; this.zeichen.renderOrder = 7; this.szene.add(this.zeichen);
    this.haut = stoffHaut(this.g, [26, 38, 52][opt.guete]); const h = new THREE.Mesh(voll, this.haut); h.frustumCulled = false; h.renderOrder = 6; this.szene.add(h);
    this.hand(box);
  }

  private stabNetz() {
    const ringe = 12 * FEIN + 1, s = this.seiten + 1, n = MAX * ringe * s, netz = new THREE.BufferGeometry(), idx: number[] = [];
    for (const [name, k] of [["position", 3], ["normal", 3], ["aFarbe", 3], ["aWo", 4]] as const) { const a = new THREE.BufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); netz.setAttribute(name, a); }
    // Ringe je Strang fest verdrahtet; kurze Stränge fallen am Ende zu einem Punkt zusammen
    for (let f = 0; f < MAX; f++) for (let r = 0; r < ringe - 1; r++) for (let i = 0; i < s - 1; i++) { const k = (f * ringe + r) * s + i; idx.push(k, k + 1, k + s, k + 1, k + s + 1, k + s); }
    netz.setIndex(idx); return netz;
  }

  // ---------- Von Hand ----------
  private hand(box: HTMLElement) {
    const auf = <K extends keyof HTMLElementEventMap>(n: K, f: (e: HTMLElementEventMap[K]) => void, o: AddEventListenerOptions = { capture: true }) => { box.addEventListener(n, f, o); this.raus.push(() => box.removeEventListener(n, f, o)); };
    // Vor der Kamerasteuerung zuhören: Wer einen Strang trifft, zieht ihn, sonst dreht er die Bühne
    auf("pointerdown", e => {
      if (e.target !== this.leinwand || e.button > 0 || this.griff) return;
      const x = this.treffer(e.clientX, e.clientY, e.pointerType === "touch");
      if (!x) { if (this.t.schritt === "fertig" && this.onZelle) { const p = this.raum(e.clientX, e.clientY), i = zellRaum(this.t).findIndex(r => Math.hypot(p.x - r.x, p.y - r.y) < r.r); if (i >= 0) this.onZelle(i); } return; }
      e.stopPropagation(); e.preventDefault();
      if (this.t.schritt === "tauschen") { const f = this.faden(x.faden)!; this.onZug?.({ art: "tausche", paar: f.strang.paar, k: klemm(x.glied, 1, laenge(f.strang) - 1) }); this.puls = 1; return; }
      const start = this.raum(e.clientX, e.clientY); this.leinwand.setPointerCapture(e.pointerId);
      this.griff = { zeiger: e.pointerId, ...x, start, d: new THREE.Vector3(), ort: start.clone() };
    });
    auf("pointermove", e => {
      if (this.griff) { if (e.pointerId === this.griff.zeiger) { e.stopPropagation(); this.griff.ort.copy(this.raum(e.clientX, e.clientY)); this.griff.d.subVectors(this.griff.ort, this.griff.start); } return; }
      if (e.buttons || e.pointerType === "touch") return;
      this.schwebt = this.treffer(e.clientX, e.clientY, false); this.leinwand.style.cursor = this.schwebt ? (this.t.schritt === "tauschen" ? "crosshair" : "pointer") : "";
    });
    const los = (e: PointerEvent) => { if (!this.griff || e.pointerId !== this.griff.zeiger) return; e.stopPropagation(); if (e.type === "pointerup") this.lassLos(this.griff); this.griff = null; };
    auf("pointerup", los); auf("pointercancel", los); auf("pointerleave", () => { this.schwebt = null; });
    // Sonst würde das Handy beim Ziehen nach oben die Seite rollen
    auf("touchstart", e => { const p = e.changedTouches[0]; if (p && e.target === this.leinwand && this.treffer(p.clientX, p.clientY, true)) e.preventDefault(); }, { capture: true, passive: false });
  }
  private faden(id: number) { return this.t.faeden.find(f => f.id === id); }
  private raum(x: number, y: number) {
    const r = this.leinwand.getBoundingClientRect(), p = new THREE.Vector3(); this.strahl.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), this.kamera);
    return this.strahl.ray.intersectPlane(this.ebene, p) ?? p;
  }
  /** Perlen halten zwei zusammen: Wer sie greift, zieht beide. [Ort, ein Faden davon] */
  private knotenPerlen(): [THREE.Vector3, Faden][] {
    return perlen(this.t).flatMap(([a, b]) => { const p = this.ort(a), q = this.ort(b); return p && q ? [[p.lerp(q, .5), this.faden(a)!] as [THREE.Vector3, Faden]] : []; });
  }
  /** Knoten eines Strangs im Raum */
  private ort(id: number): THREE.Vector3 | null { const s = this.seile.get(id), f = this.faden(id); if (!s || !f) return null; const k = knoten(f.strang) * 3; return new THREE.Vector3((s.p[k] + s.p[k + 3]) / 2, (s.p[k + 1] + s.p[k + 4]) / 2, (s.p[k + 2] + s.p[k + 5]) / 2); }
  private aufSchirm(v: THREE.Vector3) { const p = this.a.copy(v).project(this.kamera), r = this.leinwand.getBoundingClientRect(); return [r.left + (p.x * .5 + .5) * r.width, r.top + (.5 - p.y * .5) * r.height] as const; }
  private treffer(x: number, y: number, finger: boolean): Treffer | null {
    const t = this.t, s = t.schritt; if (s === "anfang" || s === "fertig" || !this.onZug) return null;
    for (const [o, f] of this.knotenPerlen()) { const [px, py] = this.aufSchirm(o); if (Math.hypot(px - x, py - y) < (finger ? 17 : 12)) return { faden: f.id, glied: knoten(f.strang), beide: true }; }
    let best = finger ? 34 : 17, aus: Treffer | null = null;
    for (const f of t.faeden) {
      if (f.weg || (s === "reihen" && t.chroms.find(c => c.id === f.chrom)!.mitte) || (s === "tauschen" && !kannTauschen(t, f.strang.paar))) continue;
      const q = this.seile.get(f.id); if (!q) continue;
      for (let i = 0; i < q.n; i++) { const [px, py] = this.aufSchirm(this.b2.set(q.p[3 * i], q.p[3 * i + 1], q.p[3 * i + 2])), d = Math.hypot(px - x, py - y); if (d < best) { best = d; aus = { faden: f.id, glied: i, beide: false }; } }
    }
    return aus;
  }
  private lassLos(g: Hand) {
    const f = this.faden(g.faden); if (!f) return;
    const z = loslassen(this.t, g, this.ziel.get(f.id)![knoten(f.strang)], g.d.x, g.d.y); if (z) this.onZug?.(z);
  }

  // ---------- Bild für Bild ----------
  protected regie(): Einstellung {
    const r = rahmen(this.t), sway = this.wenig || this.griff ? 0 : Math.sin(this.u.uZeit.value * .23) * .05;
    return { ziel: this.a.set(0, 0, 0).clone(), sicht: Math.max(r.h, r.b / this.breit), winkel: sway, neigung: 0 };
  }

  protected bewege(dt: number) {
    const t = this.t, zeit = this.u.uZeit.value; this.g.uPx.value.set(this.bild.roh.width, this.bild.roh.height);
    if (t !== this.stand) {
      this.ziel = form(t); this.stand = t; this.schwebt = null; const da = new Set(t.faeden.map(f => f.id));
      for (const id of [...this.seile.keys()]) if (!da.has(id)) this.seile.delete(id);
      for (const f of t.faeden) {
        const n = laenge(f.strang) + 1, alt = this.seile.get(f.id); if (alt?.n === n) continue;
        // Eine neue Kopie löst sich aus ihrer Vorlage
        const v = this.seile.get(f.id - 1), z = this.ziel.get(f.id)!, p = v?.n === n ? v.p.slice() : new Float32Array(z.flatMap(([x, y]) => [x, y, 0])); this.seile.set(f.id, { p, v: new Float32Array(n * 3), n, licht: v ? 1 : 0 });
      }
    }
    const g = this.griff, quer = t.schritt === "ziehen2", still = this.wenig ? 0 : 1; this.puls = Math.max(0, this.puls - dt * 1.4);
    for (const f of t.faeden) {
      const s = this.seile.get(f.id)!, z = this.ziel.get(f.id)!, k = knotenOrt(f.strang), a = g ? anteil(t, g, f) : 0, tief = t.schritt === "fertig" ? 0 : (f.chrom % 2 ? -.26 : .26) + (f.id % 2 ? .1 : -.1);
      let dx = 0, dy = 0;
      if (a && g) { // Solange der Knoten hält, geht es zäh; der Partner macht die Bewegung gespiegelt mit
        const l = quer ? Math.abs(g.d.y) : Math.abs(g.d.x), zaeh = haengt(t, g.faden) && !g.beide && !f.pol && t.schritt !== "reihen" ? .45 + .55 * glatt(.25, .75, l) : 1;
        dx = g.d.x * zaeh * (a < 0 ? (quer ? 1 : -1) : 1); dy = g.d.y * zaeh * (a < 0 ? (quer ? -1 : 1) : 1); if (a < 0) { if (quer) dx = 0; else dy = 0; }
      }
      const h = Math.min(dt, .033), mal = Math.max(1, Math.ceil(dt / h));
      for (let u = 0; u < mal; u++) {
        for (let i = 0; i < s.n; i++) {
          const w = Math.abs(i - k), fest = 62 / (1 + w * .42), wx = still * .035 * Math.sin(zeit * .9 + f.id * 1.7 + i * .35), wy = still * .03 * Math.sin(zeit * .7 + f.id * 2.3 + i * .3), wz = still * .1 * Math.sin(zeit * .6 + f.id + i * .5);
          const q = [z[i][0] + dx + wx, z[i][1] + dy + wy, tief + wz];
          for (let c = 0; c < 3; c++) { const o = 3 * i + c; s.v[o] = (s.v[o] + (q[c] - s.p[o]) * fest * h) * Math.exp(-h * 8.5); s.p[o] += s.v[o] * h; }
        }
        if (g && a > 0 && g.faden === f.id && !g.beide) { const o = 3 * g.glied; s.p[o] += (g.ort.x - s.p[o]) * .5; s.p[o + 1] += (g.ort.y - s.p[o + 1]) * .5; }
        for (let r = 0; r < 5; r++) for (let i = 0; i < s.n - 1; i++) { // Glas dehnt sich nicht
          const o = 3 * i, x = s.p[o + 3] - s.p[o], y = s.p[o + 4] - s.p[o + 1], zz = s.p[o + 5] - s.p[o + 2], l = Math.hypot(x, y, zz) || 1, e = (l - STUECK) / l * .5;
          s.p[o] += x * e; s.p[o + 1] += y * e; s.p[o + 2] += zz * e; s.p[o + 3] -= x * e; s.p[o + 4] -= y * e; s.p[o + 5] -= zz * e;
        }
      }
      const nah = g ? a > 0 : !!this.schwebt && anteil(t, this.schwebt, f) > 0 && t.schritt !== "tauschen";
      s.licht = zieh(s.licht, nah ? 1 : 0, dt, .12);
    }
    this.staebe(); this.kleinteile(); this.zelle(dt);
  }

  private staebe() {
    const netz = this.stab.geometry, P = netz.attributes.position.array as Float32Array, N = netz.attributes.normal.array as Float32Array, F = netz.attributes.aFarbe.array as Float32Array, W = netz.attributes.aWo.array as Float32Array;
    const S = this.seiten, ringe = 12 * FEIN + 1, je = ringe * (S + 1); P.fill(0);
    const p = [0, 0, 0], tan = [0, 0, 0], u = [0, 0, 1];
    this.t.faeden.slice(0, MAX).forEach((f, nr) => {
      const s = this.seile.get(f.id)!, L = s.n - 1, letzte = L * FEIN; u[0] = 0; u[1] = 0; u[2] = 1;
      for (let r = 0; r < ringe; r++) {
        const rr = Math.min(r, letzte), i = Math.min(L - 1, Math.floor(rr / FEIN)), x = rr / FEIN - i, x2 = x * x, x3 = x2 * x, A = 3 * Math.max(0, i - 1), B = 3 * i, C = 3 * (i + 1), D = 3 * Math.min(L, i + 2);
        for (let c = 0; c < 3; c++) {
          const a = s.p[A + c], b = s.p[B + c], cc = s.p[C + c], d = s.p[D + c];
          p[c] = .5 * (2 * b + (cc - a) * x + (2 * a - 5 * b + 4 * cc - d) * x2 + (3 * b - a - 3 * cc + d) * x3); tan[c] = .5 * (cc - a + 2 * (2 * a - 5 * b + 4 * cc - d) * x + 3 * (3 * b - a - 3 * cc + d) * x2);
        }
        const l = Math.hypot(...(tan as [number, number, number])) || 1; tan[0] /= l; tan[1] /= l; tan[2] /= l;
        // Querachse mitführen, damit sich die Fäden im Glas nicht verdrehen
        const e = u[0] * tan[0] + u[1] * tan[1] + u[2] * tan[2]; for (let c = 0; c < 3; c++) u[c] -= e * tan[c]; const lu = Math.hypot(...(u as [number, number, number])) || 1; for (let c = 0; c < 3; c++) u[c] /= lu;
        const w = [tan[1] * u[2] - tan[2] * u[1], tan[2] * u[0] - tan[0] * u[2], tan[0] * u[1] - tan[1] * u[0]];
        const lang = rr / FEIN, rand = Math.min(lang, L - lang), kn = Math.abs(lang - knotenOrt(f.strang)), kappe = rand < .7 ? Math.sqrt(Math.max(0, 1 - (1 - rand / .7) ** 2)) : 1, dick = DICK * kappe * (1 - .26 * Math.exp(-kn * kn * 1.6)), schief = rand < .7 ? (1 - rand / .7) * (lang < L / 2 ? -1 : 1) : 0;
        const st = Math.min(L - 1, Math.floor(lang)), nx = Math.min(L - 1, st + 1), mix = glatt(.72, 1, lang - st), c1 = this.farben[f.strang.glas[st]], c2 = this.farben[f.strang.glas[nx]];
        for (let j = 0; j <= S; j++) {
          const o = nr * je + r * (S + 1) + j, a = j / S * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), o3 = o * 3, o4 = o * 4;
          let n0 = u[0] * ca + w[0] * sa, n1 = u[1] * ca + w[1] * sa, n2 = u[2] * ca + w[2] * sa;
          P[o3] = p[0] + n0 * dick; P[o3 + 1] = p[1] + n1 * dick; P[o3 + 2] = p[2] + n2 * dick;
          n0 += tan[0] * schief * 1.6; n1 += tan[1] * schief * 1.6; n2 += tan[2] * schief * 1.6; const ln = Math.hypot(n0, n1, n2); N[o3] = n0 / ln; N[o3 + 1] = n1 / ln; N[o3 + 2] = n2 / ln;
          F[o3] = c1.r + (c2.r - c1.r) * mix; F[o3 + 1] = c1.g + (c2.g - c1.g) * mix; F[o3 + 2] = c1.b + (c2.b - c1.b) * mix;
          W[o4] = lang; W[o4 + 1] = a; W[o4 + 2] = s.licht; W[o4 + 3] = f.weg ? 1 : 0;
        }
      }
    });
    for (const a of Object.values(netz.attributes)) (a as THREE.BufferAttribute).needsUpdate = true;
    netz.setDrawRange(0, Math.min(MAX, this.t.faeden.length) * (ringe - 1) * S * 6);
  }

  /** Pole der Spindel; leer, wenn gerade keine da ist */
  private pole(): [number, number][] {
    const t = this.t; if (t.schritt === "ziehen" || t.schritt === "tauschen" || (t.schritt === "reihen" && t.chroms.some(c => c.mitte))) return [[-2.75, 0], [2.75, 0]];
    return t.schritt === "ziehen2" ? zellRaum(t).flatMap(r => [[r.x, -2.2], [r.x, 2.2]] as [number, number][]) : [];
  }
  private kleinteile() {
    const t = this.t, pole = this.pole(); let n = 0;
    const perle = (o: THREE.Vector3, r: number, f: string) => { if (n >= 48) return; this.m4.makeScale(r, r, r).setPosition(o); this.perlen.setMatrixAt(n, this.m4); this.perlen.setColorAt(n++, this.f.set(f)); };
    for (const [x, y] of pole) perle(this.b2.set(x, y, 0), .12, "#fff1cf");
    for (const [o, f] of this.knotenPerlen()) perle(o.setZ(o.z + .16), this.schwebt?.beide && this.schwebt.faden === f.id ? .19 : .14, "#ffc23d");
    // Tauschstellen: gesetzte und die unter der Maus
    if (t.schritt === "tauschen") {
      const h = this.schwebt && this.faden(this.schwebt.faden); const wo = (p: number, k: number, r: number) => { const q = partner(t, p); if (!q) return; for (const id of [2 * q[0].id + 1, 2 * q[1].id]) { const s = this.seile.get(id); if (s) perle(this.b2.set(s.p[3 * k], s.p[3 * k + 1], s.p[3 * k + 2] + .12), r, "#ffb35c"); } };
      if (h) wo(h.strang.paar, klemm(this.schwebt!.glied, 1, laenge(h.strang) - 1), .1); t.tausch.forEach((k, p) => { if (k !== null) wo(p, k, .085 + this.puls * .12); });
    }
    this.perlen.count = n; this.perlen.instanceMatrix.needsUpdate = true; this.perlen.instanceColor!.needsUpdate = true;
    // Buchstaben: auch bei wenigen Bildpunkten (Handy, langsamer Rechner) mindestens 15 davon hoch
    const r = rahmen(t), gr = klemm(15 * Math.max(r.h, r.b / this.breit) / (this.bild.roh.height || 600), .31, .44);
    let b = 0; const feld = this.zeichen.geometry.attributes.aFeld as THREE.InstancedBufferAttribute, blass = this.zeichen.geometry.attributes.aBlass as THREE.InstancedBufferAttribute;
    const setze = (f: Faden, st: number, z: string) => { const s = this.seile.get(f.id)!, o = 3 * st; if (b >= 48) return; this.m4.makeScale(gr, gr, gr).setPosition((s.p[o] + s.p[o + 3]) / 2, (s.p[o + 1] + s.p[o + 4]) / 2, (s.p[o + 2] + s.p[o + 5]) / 2); this.zeichen.setMatrixAt(b, this.m4); blass.setX(b, f.weg ? .4 : 1); feld.setX(b++, ZEICHEN.indexOf(z as "D")); };
    for (const f of t.faeden) { for (const x of geneVon(f.strang)) setze(f, x.stueck, buchstabe(x.gen, x.dominant)); if (f.strang.art !== "a") setze(f, laenge(f.strang) - 1, f.strang.art); }
    this.zeichen.count = b; this.zeichen.instanceMatrix.needsUpdate = true; feld.needsUpdate = blass.needsUpdate = true;
    // Spindelfäden
    const P = this.fasern.geometry.attributes.position.array as Float32Array, W = this.fasern.geometry.attributes.aWo.array as Float32Array; let i = 0;
    const faser = (ax: number, ay: number, bx: number, by: number, bz: number, bauch: number, kraft: number) => {
      if (i >= FASERN) return; const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      for (let j = 0; j < GLIEDER; j++) { const s = j / (GLIEDER - 1), q = Math.sin(s * Math.PI) * bauch, x = ax + (bx - ax) * s + nx * q, y = ay + (by - ay) * s + ny * q; for (const v of [0, 1]) { const o = ((i * GLIEDER + j) * 2 + v) * 3, d = (v * 2 - 1) * .022; P[o] = x + nx * d; P[o + 1] = y + ny * d; P[o + 2] = bz * s; W[o] = s; W[o + 1] = v * 2 - 1; W[o + 2] = kraft; } } i++;
    };
    if (pole.length) for (const f of t.faeden) {
      if (f.weg || (t.schritt === "reihen" && !t.chroms.find(c => c.id === f.chrom)!.mitte)) continue; const o = this.ort(f.id); if (!o) continue;
      const seite = f.pol || (t.art === "meiose" && t.schritt !== "ziehen2" ? (partner(t, f.strang.paar)?.[1].id === f.chrom ? 1 : -1) : f.id % 2 ? 1 : -1), p = t.schritt === "ziehen2" ? pole[2 * f.zelle + (seite > 0 ? 1 : 0)] : pole[seite > 0 ? 1 : 0];
      if (t.art === "meiose" && t.schritt !== "ziehen2" && f.id % 2) continue;
      faser(p[0], p[1], o.x, o.y, o.z, 0, .55);
    }
    for (let k = 0; k < pole.length; k += 2) for (const w of [-1.5, -.85, .85, 1.5]) faser(pole[k][0], pole[k][1], pole[k + 1][0], pole[k + 1][1], -.6, w * (pole.length > 2 ? .8 : 1.15), .2);
    this.fasern.geometry.setDrawRange(0, i * (GLIEDER - 1) * 6); this.fasern.geometry.attributes.position.needsUpdate = this.fasern.geometry.attributes.aWo.needsUpdate = true;
  }

  private zelle(dt: number) {
    const t = this.t, r = zellRaum(t), K = this.kugeln, erst = this.neu, f = t.faeden.filter(x => !x.weg), gezogen = f.length ? f.filter(x => x.pol).length / f.length : 0;
    // Kugeln 0 und 1 bilden die linke, 2 und 3 die rechte Hälfte; je Hälfte erst unten, dann oben
    const dehn = t.schritt === "ziehen" ? .85 * gezogen : 0, dy = t.schritt === "ziehen2" ? .5 * gezogen : 0;
    for (let i = 0; i < 4; i++) {
      const links = i < 2, oben = i % 2; let x: number, y: number, q: number;
      if (r.length === 1) { x = links ? -dehn : dehn; y = 0; q = r[0].r - dehn * .3; } else if (r.length === 2) { const c = r[links ? 0 : 1]; x = c.x; y = oben ? dy : -dy; q = c.r - dy * .25; } else { x = r[i].x; y = r[i].y; q = r[i].r; }
      const k = K[i], z = erst ? 1e-6 : .55; k.set(zieh(k.x, x, dt, z), zieh(k.y, y, dt, z), 0, zieh(k.w, q, dt, z));
    }
    const h = this.haut.uniforms, lr = K[2].x - K[0].x, ou = K[1].y - K[0].y, r1 = K[0].w; (h.uKugel.value as THREE.Vector4[]).forEach((v, i) => v.copy(K[i]));
    const zu = (d: number) => glatt(.1, 1.4, d) * (1 - glatt(2 * r1 - .3, 2 * r1 + .2, d)); h.uWeich.value.set(1.0 * zu(ou), 1.5 * zu(lr));
    const glut = (d: number) => glatt(1.2 * r1, 1.75 * r1, d) * (1 - glatt(2 * r1 - .25, 2 * r1 + .22, d)); h.uGlut.value.set(glut(lr), glut(ou)); h.uWahl.value = t.schritt !== "fertig" ? -1 : t.art === "meiose" ? this.wahl : this.wahl < 0 ? -1 : this.wahl * 2 + 1;
  }
  // Die Haut braucht die fertige Kamera; beschrifte läuft nach dem Zeichnen, der eine Schritt Rückstand ist nicht zu sehen
  protected beschrifte() {
    this.haut.uniforms.uInv.value.multiplyMatrices(this.kamera.matrixWorld, this.kamera.projectionMatrixInverse);
    const r = zellRaum(this.t); this.zellText.forEach((s, i) => { if (r[i]) this.schild(`z${i}`, s, this.b2.set(r[i].x, r[i].y - r[i].r * .87, 0), { art: "zt-zahl" }); });
    const g = this.griff ?? this.schwebt, f = g && this.faden(g.faden); if (!g || !f) return;
    const o = this.ort(f.id)!, text = this.t.schritt === "tauschen" ? "hier tauschen" : g.beide ? "hält beide zusammen" : null; if (text) this.schild("griff", text, o.add(this.b2.set(0, .25, 0)), { stiel: 22 });
  }

  entsorge() {
    for (const w of this.raus) w(); super.entsorge();
    for (const m of [this.stab, this.perlen, this.zeichen, this.fasern]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } (this.zeichen.material as THREE.ShaderMaterial).uniforms.uKarte.value.dispose(); this.haut.dispose();
  }
}
