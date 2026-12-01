/**
 * Play-Along: die 3D-Bühne für den Beamer (three.js).
 *
 * Eine Neon-Fahrbahn mit einer Spur je Stimme. Die Einsätze fliegen als
 * leuchtende Plaketten auf die Trefferlinie zu; wenn eine Note die Linie
 * erreicht, leuchtet der Ring der Spur auf und Funken sprühen. Daneben pumpen
 * Equalizer-Säulen im Takt, Sterne ziehen mit dem Tempo vorbei.
 *
 * Die Szene rechnet nichts Musikalisches selbst: in jedem Bild fragt sie
 * `quelle()` nach Stück, Transport und Stelle `u` (zeit.ts) und zeichnet,
 * was `sichtbar()` liefert. Deshalb steht sie auf jedem Gerät an derselben
 * Stelle wie die gemeinsame Uhr.
 */
import * as THREE from "three";
import type { Stueck } from "@/lib/playalong/typen";
import { stimmFarbe, zeichenAnzeige } from "@/lib/playalong/typen";
import { sichtbar, taktstriche, type Index, type Transport } from "@/lib/playalong/zeit";

export interface BildZustand {
  stueck: Stueck | null;
  idx: Index;
  tr: Transport;
  /** Schläge seit Start (negativ beim Vorzählen) */
  u: number;
  laeuft: boolean;
  /** hervorgehobene Stimme (andere gedimmt) */
  hervor: number | null;
  stumm: ReadonlySet<number>;
}

export const webglDa = () => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
};

const VOR = 8;          // Schläge voraus sichtbar
const NACH = 0.75;      // Schläge zurück
const TEMPO_Z = 4.4;    // Weltlänge je Schlag
const SPUR_B = 1.6;
const SPUR_LUECKE = 0.14;
const NOTE_Y = 0.62;

function glowTextur(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,255,255,0.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function hintergrund(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 4; c.height = 512;
  const g = c.getContext("2d")!;
  const v = g.createLinearGradient(0, 0, 0, 512);
  v.addColorStop(0, "#05010f");
  v.addColorStop(0.45, "#1a0b3d");
  v.addColorStop(0.62, "#3b0f5c");
  v.addColorStop(0.7, "#120726");
  v.addColorStop(1, "#030108");
  g.fillStyle = v;
  g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Plakette einer Note: Leuchtscheibe in der Farbe, Zeichen in der Mitte. */
function plakette(icon: string, farbe: string): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const glow = g.createRadialGradient(128, 128, 60, 128, 128, 128);
  glow.addColorStop(0, farbe + "cc");
  glow.addColorStop(1, farbe + "00");
  g.fillStyle = glow;
  g.fillRect(0, 0, 256, 256);
  const disc = g.createRadialGradient(108, 100, 10, 128, 128, 86);
  disc.addColorStop(0, "#ffffff");
  disc.addColorStop(0.35, farbe);
  disc.addColorStop(1, shade(farbe, -0.45));
  g.beginPath(); g.arc(128, 128, 84, 0, Math.PI * 2);
  g.fillStyle = disc; g.fill();
  g.lineWidth = 7; g.strokeStyle = "rgba(255,255,255,0.9)"; g.stroke();
  const emoji = /\p{Extended_Pictographic}/u.test(icon);
  const groesse = emoji ? 96 : icon.length <= 2 ? 104 : icon.length <= 3 ? 80 : 58;
  g.font = `900 ${groesse}px system-ui, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  if (!emoji) {
    g.lineWidth = 10; g.strokeStyle = "rgba(0,0,0,0.45)";
    g.strokeText(icon, 128, 136);
    g.fillStyle = "#fff";
  }
  g.fillText(icon, 128, emoji ? 134 : 136);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const k = (x: number) => Math.round(Math.min(255, Math.max(0, f < 0 ? x * (1 + f) : x + (255 - x) * f)));
  const r = k(n >> 16), gg = k((n >> 8) & 255), b = k(n & 255);
  return `#${((r << 16) | (gg << 8) | b).toString(16).padStart(6, "0")}`;
}

interface SpurObj {
  boden: THREE.Mesh;
  kanten: THREE.Mesh[];
  ring: THREE.Mesh;
  ringGlow: THREE.Sprite;
  blitz: number;
  farbe: THREE.Color;
  x: number;
}

export class BuehneSzene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 300);
  private glow = glowTextur();
  private texturen = new Map<string, { tex: THREE.Texture; mat: THREE.SpriteMaterial; halo: THREE.SpriteMaterial }>();
  private spuren: SpurObj[] = [];
  private spurGruppe = new THREE.Group();
  private notenPool: { s: THREE.Sprite; halo: THREE.Sprite }[] = [];
  private schwanzPool: THREE.Mesh[] = [];
  private striche: THREE.Mesh[] = [];
  private trefferLinie: THREE.Mesh;
  private trefferGlow: THREE.Sprite;
  private funken: THREE.Points;
  private funkenV: Float32Array;
  private funkenLeben: Float32Array;
  private funkenNext = 0;
  private sterne: THREE.Points;
  private gitter: THREE.GridHelper;
  private saeulen: THREE.InstancedMesh;
  private saeulenH: Float32Array;
  private gezuendet = new Set<string>();
  private letzterSchlag = -999;
  private puls = 0;
  private stueck: Stueck | null = null;
  private breite = 1;
  private raf = 0;
  private uhr = new THREE.Timer();
  private beob: ResizeObserver;
  private dummy = new THREE.Object3D();
  /** Bildschirm-x jeder Spurmitte an der Trefferlinie (für Beschriftungen) */
  onLayout?: (spuren: { x: number; w: number }[], hoehe: number) => void;

  constructor(private box: HTMLElement, private quelle: () => BildZustand) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    box.appendChild(this.renderer.domElement);

    this.scene.background = hintergrund();
    this.scene.fog = new THREE.Fog(0x12072a, 26, 58);
    this.kamera.position.set(0, 4.6, 7.6);
    this.kamera.lookAt(0, 0, -11);

    // Boden-Gitter, das mit dem Takt auf uns zuläuft
    this.gitter = new THREE.GridHelper(120, 60, 0x7c3aed, 0x3b1d6e);
    (this.gitter.material as THREE.Material).transparent = true;
    (this.gitter.material as THREE.Material).opacity = 0.35;
    this.gitter.position.y = -0.02;
    this.scene.add(this.gitter);
    this.scene.add(this.spurGruppe);

    // Trefferlinie
    this.trefferLinie = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.trefferLinie.rotation.x = -Math.PI / 2;
    this.trefferLinie.position.set(0, 0.02, 0);
    this.scene.add(this.trefferLinie);
    this.trefferGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xc4b5fd, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.trefferGlow.position.set(0, 0.3, 0);
    this.scene.add(this.trefferGlow);

    // Taktstriche
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.05),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.012;
      this.striche.push(m);
      this.scene.add(m);
    }

    // Funken
    const N = 900;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3).fill(-999), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.funkenV = new Float32Array(N * 3);
    this.funkenLeben = new Float32Array(N);
    this.funken = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.32, map: this.glow, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.funken.frustumCulled = false;
    this.scene.add(this.funken);

    // Sterne
    const S = 700;
    const sp = new Float32Array(S * 3);
    for (let i = 0; i < S; i++) {
      sp[i * 3] = (Math.random() - 0.5) * 140;
      sp[i * 3 + 1] = 2 + Math.random() * 40;
      sp[i * 3 + 2] = -Math.random() * 120 + 10;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    this.sterne = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.35, map: this.glow, color: 0xe9d5ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.sterne);

    // Equalizer-Säulen links und rechts
    const proSeite = 18;
    this.saeulen = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 1, 0.55),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), proSeite * 2);
    this.saeulenH = new Float32Array(proSeite * 2).fill(0.2);
    const farbe = new THREE.Color();
    for (let i = 0; i < proSeite * 2; i++) {
      farbe.setHSL(0.72 + (i % proSeite) / proSeite * 0.25, 0.9, 0.55);
      this.saeulen.setColorAt(i, farbe);
    }
    this.scene.add(this.saeulen);

    this.beob = new ResizeObserver(() => this.groesse());
    this.beob.observe(box);
    this.groesse();
    this.uhr.connect(document);
    const schleife = (t: number) => {
      this.raf = requestAnimationFrame(schleife);
      this.bild(t);
    };
    this.raf = requestAnimationFrame(schleife);
  }

  private textur(icon: string, farbe: string) {
    const k = `${icon}|${farbe}`;
    let t = this.texturen.get(k);
    if (!t) {
      const tex = plakette(icon, farbe);
      t = {
        tex,
        mat: new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }),
        halo: new THREE.SpriteMaterial({ map: this.glow, color: new THREE.Color(farbe), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      };
      this.texturen.set(k, t);
    }
    return t;
  }

  private baueSpuren(s: Stueck | null) {
    for (const sp of this.spuren) {
      this.spurGruppe.remove(sp.boden, sp.ring, sp.ringGlow, ...sp.kanten);
      sp.boden.geometry.dispose();
    }
    this.spuren = [];
    if (!s) return;
    const n = s.stimmen.length;
    this.breite = n * SPUR_B + (n - 1) * SPUR_LUECKE;
    const laenge = VOR * TEMPO_Z + 6;
    s.stimmen.forEach((st, i) => {
      const farbe = new THREE.Color(stimmFarbe(st, i));
      const x = -this.breite / 2 + SPUR_B / 2 + i * (SPUR_B + SPUR_LUECKE);
      const boden = new THREE.Mesh(new THREE.PlaneGeometry(SPUR_B, laenge),
        new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.1, depthWrite: false }));
      boden.rotation.x = -Math.PI / 2;
      boden.position.set(x, 0, -laenge / 2 + 2);
      const kanten = [-1, 1].map(seite => {
        const k = new THREE.Mesh(new THREE.PlaneGeometry(0.05, laenge),
          new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
        k.rotation.x = -Math.PI / 2;
        k.position.set(x + seite * SPUR_B / 2, 0.01, -laenge / 2 + 2);
        return k;
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.6, 48),
        new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.03, 0);
      const ringGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: farbe, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      ringGlow.position.set(x, 0.5, 0);
      ringGlow.scale.setScalar(3);
      this.spurGruppe.add(boden, ring, ringGlow, ...kanten);
      this.spuren.push({ boden, kanten, ring, ringGlow, blitz: 0, farbe, x });
    });
    this.trefferLinie.scale.x = this.breite + 0.6;
    this.trefferGlow.scale.set(this.breite + 4, 1.6, 1);
    for (const m of this.striche) m.scale.x = this.breite;
    // Kamera so weit zurück, dass alle Spuren passen
    this.passeKamera();
    this.gezuendet.clear();
  }

  private passeKamera() {
    const aspekt = this.kamera.aspect || 16 / 9;
    const noetig = (this.breite + 1.5) / aspekt;
    const z = Math.max(7.6, noetig * 1.25 + 2.5);
    this.kamera.position.set(0, 4.6 * (z / 7.6) ** 0.8, z);
    this.kamera.lookAt(0, 0, -11);
    this.layout();
  }

  private groesse() {
    const w = Math.max(1, this.box.clientWidth), h = Math.max(1, this.box.clientHeight);
    this.renderer.setSize(w, h, false);
    this.kamera.aspect = w / h;
    this.kamera.updateProjectionMatrix();
    this.passeKamera();
  }

  private layout() {
    if (!this.onLayout) return;
    const w = this.box.clientWidth, h = this.box.clientHeight;
    this.kamera.updateMatrixWorld();
    const v = new THREE.Vector3();
    const px = (x: number) => { v.set(x, 0, 0.9).project(this.kamera); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }; };
    const lagen = this.spuren.map(s => {
      const l = px(s.x - SPUR_B / 2), r = px(s.x + SPUR_B / 2);
      return { x: (l.x + r.x) / 2, w: r.x - l.x };
    });
    const y = this.spuren.length ? px(0).y : h * 0.85;
    this.onLayout(lagen, y);
  }

  private funke(x: number, z: number, farbe: THREE.Color, n: number, kraft = 1) {
    const pos = this.funken.geometry.getAttribute("position") as THREE.BufferAttribute;
    const col = this.funken.geometry.getAttribute("color") as THREE.BufferAttribute;
    const N = this.funkenLeben.length;
    for (let i = 0; i < n; i++) {
      const k = this.funkenNext;
      this.funkenNext = (k + 1) % N;
      pos.setXYZ(k, x + (Math.random() - 0.5) * 0.5, NOTE_Y, z);
      const a = Math.random() * Math.PI * 2, s = (1.5 + Math.random() * 3.5) * kraft;
      this.funkenV[k * 3] = Math.cos(a) * s;
      this.funkenV[k * 3 + 1] = 2 + Math.random() * 5 * kraft;
      this.funkenV[k * 3 + 2] = Math.sin(a) * s * 0.6 + 1.2;
      this.funkenLeben[k] = 0.6 + Math.random() * 0.5;
      const c = farbe.clone().lerp(new THREE.Color(0xffffff), Math.random() * 0.5);
      col.setXYZ(k, c.r, c.g, c.b);
    }
  }

  private bild(zeit: number) {
    this.uhr.update(zeit);
    const dt = Math.min(0.05, this.uhr.getDelta());
    const z = this.quelle();
    if (z.stueck !== this.stueck) {
      this.stueck = z.stueck;
      this.baueSpuren(z.stueck);
    }
    const s = z.stueck;
    const tempo = z.tr.tempo ?? s?.tempo ?? 100;

    // Schlag erkannt → Puls (auch beim Vorzählen)
    const schlag = Math.floor(z.u + 1e-6);
    if (z.laeuft && schlag !== this.letzterSchlag) {
      this.letzterSchlag = schlag;
      this.puls = schlag >= 0 && s && schlag % s.zaehler === 0 ? 1 : 0.6;
      // Säulen bekommen neue Ziele
      for (let i = 0; i < this.saeulenH.length; i++) this.saeulenH[i] = 0.6 + Math.random() * (schlag >= 0 ? 4.5 : 1.5) * this.puls;
    }
    this.puls = Math.max(0, this.puls - dt * 3.2);

    // Bewegung des Hintergrunds mit dem Tempo
    const fahrt = z.laeuft ? (tempo / 60) * TEMPO_Z * dt : dt * 0.6;
    this.gitter.position.z = (this.gitter.position.z + fahrt) % 2;
    const sp = this.sterne.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) {
      let zz = sp.getZ(i) + fahrt * 0.5;
      if (zz > 12) zz -= 130;
      sp.setZ(i, zz);
    }
    sp.needsUpdate = true;

    // Trefferlinie pulsiert
    (this.trefferLinie.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.45 * this.puls;
    this.trefferGlow.material.opacity = 0.25 + 0.55 * this.puls;

    // Säulen
    const proSeite = this.saeulenH.length / 2;
    for (let i = 0; i < this.saeulenH.length; i++) {
      const seite = i < proSeite ? -1 : 1, j = i % proSeite;
      const ziel = this.saeulenH[i];
      this.saeulenH[i] = ziel + (0.3 - ziel) * Math.min(1, dt * 2.2);
      const h = Math.max(0.15, this.saeulenH[i]);
      this.dummy.position.set(seite * (this.breite / 2 + 1.6 + (j % 2) * 0.9), h / 2, 2 - j * 2.6);
      this.dummy.scale.set(1, h, 1);
      this.dummy.updateMatrix();
      this.saeulen.setMatrixAt(i, this.dummy.matrix);
    }
    this.saeulen.instanceMatrix.needsUpdate = true;

    // Taktstriche
    if (s) {
      const st = taktstriche(s, z.tr, z.u, VOR, NACH);
      this.striche.forEach((m, i) => {
        const t = st[i];
        m.visible = !!t;
        if (!t) return;
        m.position.z = -t.du * TEMPO_Z;
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.opacity = t.schlag === 0 ? 0.55 : 0.14;
        m.scale.y = t.schlag === 0 ? 1.8 : 1;
      });
    } else this.striche.forEach(m => (m.visible = false));

    // Noten
    let ni = 0, si = 0;
    if (s) {
      const sicht = sichtbar(s, z.idx, z.tr, Math.max(z.u, 0), VOR, NACH);
      for (const n of sicht) {
        const spur = this.spuren[n.stimme];
        if (!spur) continue;
        const stimme = s.stimmen[n.stimme];
        const anz = zeichenAnzeige(stimme.art, n.note[1]);
        const gedimmt = (z.hervor != null && z.hervor !== n.stimme) || z.stumm.has(n.stimme);
        // beim Vorzählen liefert sichtbar() ab Schlag 0 — der Abstand von jetzt ist größer
        const du = z.u < 0 ? n.du - z.u : n.du;
        const zPos = -du * TEMPO_Z;
        // lange Noten: Schweif
        if (n.laenge > 0.6) {
          let m = this.schwanzPool[si];
          if (!m) {
            m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
              new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
            m.rotation.x = -Math.PI / 2;
            this.scene.add(m);
            this.schwanzPool[si] = m;
          }
          si++;
          const l = n.laenge * TEMPO_Z;
          const anfang = Math.min(0, zPos);
          const rest = zPos - l;
          m.visible = rest < 0.0;
          m.scale.set(SPUR_B * 0.42, Math.max(0.01, anfang - rest), 1);
          m.position.set(spur.x, 0.04, (anfang + rest) / 2);
          (m.material as THREE.MeshBasicMaterial).color.set(anz.farbe);
          (m.material as THREE.MeshBasicMaterial).opacity = gedimmt ? 0.1 : 0.4;
        }
        if (du < -NACH) continue;
        let p = this.notenPool[ni];
        if (!p) {
          p = { s: new THREE.Sprite(), halo: new THREE.Sprite() };
          this.scene.add(p.halo, p.s);
          this.notenPool[ni] = p;
        }
        ni++;
        const t = this.textur(anz.icon, anz.farbe);
        p.s.material = t.mat;
        p.halo.material = t.halo;
        const vorbei = du < 0;
        const nah = Math.max(0, 1 - Math.abs(du) / 1.2);
        const groesse = (vorbei ? 1.25 * (1 + -du * 1.5) : 1.15 + nah * 0.35) * (gedimmt ? 0.8 : 1);
        p.s.scale.setScalar(groesse);
        p.s.position.set(spur.x, NOTE_Y + (vorbei ? -du * 1.4 : 0), zPos);
        p.s.material.opacity = gedimmt ? 0.35 : vorbei ? Math.max(0, 1 + du / NACH) : 1;
        p.halo.scale.setScalar(groesse * (2.1 + nah * 1.4));
        p.halo.position.copy(p.s.position);
        p.halo.material.opacity = gedimmt ? 0.08 : 0.25 + nah * 0.55;
        p.s.visible = p.halo.visible = true;

        // Treffer
        const schluessel = `${n.stimme}:${(z.u + n.du).toFixed(3)}`;
        if (z.laeuft && z.u >= 0 && du <= 0 && du > -0.3 && !this.gezuendet.has(schluessel)) {
          this.gezuendet.add(schluessel);
          if (!gedimmt) {
            spur.blitz = 1;
            this.funke(spur.x, 0, new THREE.Color(anz.farbe), 26, 1);
          }
        }
      }
    }
    for (let i = ni; i < this.notenPool.length; i++) this.notenPool[i].s.visible = this.notenPool[i].halo.visible = false;
    for (let i = si; i < this.schwanzPool.length; i++) this.schwanzPool[i].visible = false;
    if (this.gezuendet.size > 400) this.gezuendet = new Set([...this.gezuendet].slice(-100));

    // Ringe der Spuren
    this.spuren.forEach((sp2, i) => {
      sp2.blitz = Math.max(0, sp2.blitz - dt * 4);
      const gedimmt = (z.hervor != null && z.hervor !== i) || z.stumm.has(i);
      sp2.ring.scale.setScalar(1 + sp2.blitz * 0.5 + this.puls * 0.08);
      (sp2.ring.material as THREE.MeshBasicMaterial).opacity = (gedimmt ? 0.25 : 0.7) + sp2.blitz * 0.3;
      sp2.ringGlow.material.opacity = sp2.blitz * 0.9;
      (sp2.boden.material as THREE.MeshBasicMaterial).opacity = (gedimmt ? 0.03 : 0.08) + sp2.blitz * 0.18 + (z.hervor === i ? 0.08 : 0);
      for (const k of sp2.kanten) (k.material as THREE.MeshBasicMaterial).opacity = (gedimmt ? 0.2 : 0.6) + sp2.blitz * 0.4;
    });

    // Funken bewegen
    const pos = this.funken.geometry.getAttribute("position") as THREE.BufferAttribute;
    const col = this.funken.geometry.getAttribute("color") as THREE.BufferAttribute;
    for (let k = 0; k < this.funkenLeben.length; k++) {
      if (this.funkenLeben[k] <= 0) continue;
      this.funkenLeben[k] -= dt;
      if (this.funkenLeben[k] <= 0) { pos.setXYZ(k, 0, -999, 0); continue; }
      this.funkenV[k * 3 + 1] -= 9.5 * dt;
      pos.setXYZ(k, pos.getX(k) + this.funkenV[k * 3] * dt, Math.max(0.02, pos.getY(k) + this.funkenV[k * 3 + 1] * dt), pos.getZ(k) + this.funkenV[k * 3 + 2] * dt);
      const f = 1 - dt * 1.6;
      col.setXYZ(k, col.getX(k) * f, col.getY(k) * f, col.getZ(k) * f);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;

    // Kamera atmet leicht und nickt im Takt
    const t = zeit / 1000;
    this.kamera.position.x = Math.sin(t * 0.23) * 0.35;
    this.kamera.fov = 48 - this.puls * 0.9;
    this.kamera.updateProjectionMatrix();
    this.kamera.lookAt(0, -this.puls * 0.08, -11);

    this.renderer.render(this.scene, this.kamera);
  }

  /** Großes Feuerwerk über allen Spuren (Stückende). */
  feuerwerk() {
    for (const sp of this.spuren) this.funke(sp.x, -2, sp.farbe, 60, 1.8);
  }

  zu() {
    cancelAnimationFrame(this.raf);
    this.beob.disconnect();
    this.uhr.dispose();
    for (const t of this.texturen.values()) { t.tex.dispose(); t.mat.dispose(); t.halo.dispose(); }
    this.scene.traverse(o => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach(x => x.dispose()); else mat?.dispose?.();
    });
    this.glow.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
