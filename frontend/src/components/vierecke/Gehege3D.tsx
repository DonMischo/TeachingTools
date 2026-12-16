"use client";
/**
 * »Gehege bauen« als kleine 3D-Weide (three.js) für den Bauhof.
 *
 * Gezogen wird direkt auf der Wiese (Strahl auf den Boden → Kästchen). Beim
 * Ziehen stehen die Zaunstücke als Geister rundum, darüber die Umfangsformel
 * und an den Kanten die Seitenlängen. Ist das Gehege gebaut, wächst der Zaun
 * Stück für Stück aus dem Boden (mitgezählt: das ist der Umfang), danach
 * blühen die Kästchen eins nach dem anderen auf (mitgezählt: die Fläche), die
 * Tiere hüpfen hinein und es regnet Konfetti. Ein Fehlversuch lässt den Zaun
 * wackeln. Bei »weniger Bewegung« springt alles gleich ans Ende.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { aufziehen, flaeche, passt, umfang, type GehegeLevel, type Rechteck } from "@/lib/vierecke-bauhof";
import { wenigerBewegung } from "@/lib/bausteine/bewegung";

type Anim = { start: number; f: (t: number) => boolean | void };
type Drei = {
  szene: THREE.Scene; kamera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer;
  statik: THREE.Group; dyn: THREE.Group; uhr: THREE.Clock;
  animStatik: Anim[]; animDyn: Anim[];
};

const HOLZ = 0xa86b3c, HOLZ_DUNKEL = 0x7c4a24, GEIST_OK = 0xf59e0b, GEIST_FALSCH = 0xef4444;
const BLUMEN = [0xf472b6, 0xfbbf24, 0xa78bfa, 0xffffff, 0xf87171];

/** Fester Zufall je Kästchen, damit Felsen beim Neuzeichnen nicht springen. */
const hash = (x: number, y: number, k = 0) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const easeOutBack = (t: number) => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
const klemm = (t: number) => Math.max(0, Math.min(1, t));

function entsorge(g: THREE.Object3D) {
  g.traverse(o => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    if (m.material) for (const x of ([] as THREE.Material[]).concat(m.material)) {
      (x as THREE.SpriteMaterial).map?.dispose();
      x.dispose();
    }
  });
  g.clear();
}

/** Schild mit Text als Sprite: weiße Pille, dunkle Schrift; `hoehe` in Weltmaß. */
function schild(text: string, hoehe = 0.5, farbe = "#1f2937", grund = "rgba(255,255,255,0.93)") {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const fs = 64, schrift = `900 ${fs}px system-ui, "Segoe UI", sans-serif`;
  ctx.font = schrift;
  c.width = Math.ceil(ctx.measureText(text).width) + 56;
  c.height = fs + 40;
  ctx.font = schrift;
  ctx.fillStyle = grund;
  ctx.beginPath();
  ctx.roundRect(4, 4, c.width - 8, c.height - 8, (c.height - 8) / 2);
  ctx.fill();
  ctx.fillStyle = farbe;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, c.width / 2, c.height / 2 + 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set((hoehe * c.width) / c.height, hoehe, 1);
  s.renderOrder = 10;
  return s;
}

/** Emoji als Sprite (Tiere, Ente). */
function emoji(e: string, groesse = 0.9) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.font = `100px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(e, 64, 72);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  s.scale.set(groesse, groesse, 1);
  s.center.set(0.5, 0.08); // steht mit den Füßen auf dem Boden
  return s;
}

/** Wiese als Textur: Kästchen im Schachbrett zweier Grüntöne, feine Linien. */
function wiesenTextur(w: number, h: number) {
  const k = 64, c = document.createElement("canvas");
  c.width = w * k; c.height = h * k;
  const ctx = c.getContext("2d")!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    ctx.fillStyle = (x + y) % 2 ? "#7cc35f" : "#86cc68";
    ctx.fillRect(x * k, y * k, k, k);
    for (let i = 0; i < 6; i++) { // Grashalme als Tupfen
      ctx.fillStyle = hash(x, y, i) > 0.5 ? "#6fb553" : "#94d677";
      ctx.fillRect(x * k + hash(x, y, i + 9) * (k - 6), y * k + hash(x, y, i + 19) * (k - 6), 3, 6);
    }
  }
  ctx.strokeStyle = "rgba(0,0,0,0.13)";
  ctx.lineWidth = 2;
  for (let x = 0; x <= w; x++) { ctx.beginPath(); ctx.moveTo(x * k, 0); ctx.lineTo(x * k, h * k); ctx.stroke(); }
  for (let y = 0; y <= h; y++) { ctx.beginPath(); ctx.moveTo(0, y * k); ctx.lineTo(w * k, y * k); ctx.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function baum(gr: number) {
  const g = new THREE.Group();
  const stamm = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * gr, 0.12 * gr, 0.6 * gr, 6), new THREE.MeshLambertMaterial({ color: 0x8b5a2b }));
  stamm.position.y = 0.3 * gr;
  const krone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 * gr, 0), new THREE.MeshLambertMaterial({ color: 0x3f9b4a, flatShading: true }));
  krone.position.y = 0.95 * gr;
  krone.scale.y = 1.15;
  stamm.castShadow = krone.castShadow = true;
  g.add(stamm, krone);
  return g;
}

function scheune() {
  const g = new THREE.Group();
  const rot = new THREE.MeshLambertMaterial({ color: 0xc0392b }), weiss = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const haus = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 1.9), rot);
  haus.position.y = 0.8;
  // Giebeldach: Dreieck im Querschnitt, entlang der Scheune ausgezogen
  const giebel = new THREE.Shape([new THREE.Vector2(-1.15, 0), new THREE.Vector2(1.15, 0), new THREE.Vector2(0, 0.95)]);
  const dachGeo = new THREE.ExtrudeGeometry(giebel, { depth: 2.9, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-1.45, 0, 0);
  const dach = new THREE.Mesh(dachGeo, new THREE.MeshLambertMaterial({ color: 0x7c2d12, flatShading: true }));
  dach.position.y = 1.6;
  const tor = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.05), weiss);
  tor.position.set(0, 0.55, 0.96);
  const kreuz1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.06), rot);
  kreuz1.position.set(0, 0.55, 0.99); kreuz1.rotation.z = 0.88;
  const kreuz2 = kreuz1.clone(); kreuz2.rotation.z = -0.88;
  haus.castShadow = dach.castShadow = true;
  g.add(haus, dach, tor, kreuz1, kreuz2);
  return g;
}

function wolke() {
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  for (const [x, y, r] of [[0, 0, 0.7], [0.7, 0.1, 0.55], [-0.7, 0, 0.5], [0.2, 0.35, 0.5]] as const) {
    const k = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m);
    k.position.set(x, y, 0);
    g.add(k);
  }
  return g;
}

/** Ein Zaunstück von Gitterpunkt a nach b: Pfosten am Anfang, zwei Latten. */
function zaunstueck(ax: number, az: number, bx: number, bz: number, mat: THREE.Material, pfostenMat: THREE.Material) {
  const g = new THREE.Group();
  const pfosten = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.75, 0.13), pfostenMat);
  pfosten.position.set(ax, 0.375, az);
  const kappe = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.12, 4), pfostenMat);
  kappe.position.set(ax, 0.81, az);
  kappe.rotation.y = Math.PI / 4;
  g.add(pfosten, kappe);
  const waagerecht = az === bz;
  for (const y of [0.28, 0.55]) {
    const latte = new THREE.Mesh(new THREE.BoxGeometry(waagerecht ? 1 : 0.06, 0.09, waagerecht ? 0.06 : 1), mat);
    latte.position.set((ax + bx) / 2, y, (az + bz) / 2);
    g.add(latte);
  }
  g.traverse(o => { o.castShadow = true; });
  return g;
}

/** Gitterpunkte rund um das Rechteck, im Uhrzeigersinn ab oben links; je zwei aufeinanderfolgende = ein Zaunstück. */
function umlauf(q: Rechteck): [number, number][] {
  const p: [number, number][] = [];
  for (let i = 0; i < q.b; i++) p.push([q.x + i, q.y]);
  for (let i = 0; i < q.h; i++) p.push([q.x + q.b, q.y + i]);
  for (let i = q.b; i > 0; i--) p.push([q.x + i, q.y + q.h]);
  for (let i = q.h; i > 0; i--) p.push([q.x, q.y + i]);
  return p;
}

export default function Gehege3D({ l, plan, fertig, wackel, gesperrt, onPlan }: {
  l: GehegeLevel; plan: Rechteck | null; fertig: boolean; /** zählt Fehlversuche hoch: Zaun wackelt */ wackel: number;
  gesperrt: boolean; onPlan: (r: Rechteck) => void;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  const zaehler = useRef<HTMLDivElement>(null);
  const drei = useRef<Drei | null>(null);
  const [start, setStart] = useState<[number, number] | null>(null);
  const [jetzt, setJetzt] = useState<Rechteck | null>(null);
  const [bereit, setBereit] = useState(0);

  // Weltkoordinaten: Kästchen (x, y) hat die linke obere Ecke bei (x − w/2, y − h/2).
  const wx = (x: number) => x - l.w / 2, wz = (y: number) => y - l.h / 2;

  /* ── Bühne: einmal aufbauen ── */
  useEffect(() => {
    const el = huelle.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    Object.assign(renderer.domElement.style, { display: "block", width: "100%", height: "100%" });
    el.prepend(renderer.domElement);

    const szene = new THREE.Scene();
    szene.background = new THREE.Color(0xbfe6ff);
    szene.fog = new THREE.Fog(0xbfe6ff, 22, 40);
    szene.add(new THREE.HemisphereLight(0xe0f2ff, 0x5a8a3a, 1.7));
    const sonne = new THREE.DirectionalLight(0xfff4d6, 2.2);
    sonne.position.set(-6, 12, 7);
    sonne.castShadow = true;
    sonne.shadow.mapSize.set(2048, 2048);
    Object.assign(sonne.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
    sonne.shadow.bias = -0.0005;
    szene.add(sonne);

    const kamera = new THREE.PerspectiveCamera(36, 4 / 3, 0.1, 100);
    const statik = new THREE.Group(), dyn = new THREE.Group();
    szene.add(statik, dyn);
    const d: Drei = { szene, kamera, renderer, statik, dyn, uhr: new THREE.Clock(), animStatik: [], animDyn: [] };
    drei.current = d;

    const groesse = () => {
      const w = el.clientWidth || 640, h = el.clientHeight || 480;
      renderer.setSize(w, h, false);
      kamera.aspect = w / h;
      // Auf schmalen Schirmen weiter weg, damit die ganze Weide ins Bild passt.
      const weite = Math.max(1, 1.25 / kamera.aspect);
      kamera.position.set(0, 13.5 * weite, 11.5 * weite);
      kamera.lookAt(0, 0, -0.2);
      kamera.updateProjectionMatrix();
    };
    groesse();
    const ro = new ResizeObserver(groesse);
    ro.observe(el);

    renderer.setAnimationLoop(() => {
      const t = d.uhr.getElapsedTime();
      for (const liste of [d.animStatik, d.animDyn]) {
        for (let i = liste.length - 1; i >= 0; i--) if (liste[i].f(t - liste[i].start)) liste.splice(i, 1);
      }
      renderer.render(szene, kamera);
    });
    setBereit(n => n + 1);

    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      entsorge(statik); entsorge(dyn);
      entsorge(szene);
      renderer.dispose();
      renderer.domElement.remove();
      drei.current = null;
    };
  }, []);

  /* ── Gelände: Wiese, Felsen, Teiche, Bäume, Scheune, Wolken ── */
  useEffect(() => {
    const d = drei.current;
    if (!d) return;
    entsorge(d.statik);
    d.animStatik.length = 0;
    const ruhig = wenigerBewegung(), t0 = d.uhr.getElapsedTime();
    const { w, h } = l;

    // Erdsockel unter der Wiese, dann die Wiese selbst
    const sockel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, h + 0.6), new THREE.MeshLambertMaterial({ color: 0x8b5e3c }));
    sockel.position.y = -0.26;
    sockel.receiveShadow = true;
    const wiese = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: wiesenTextur(w, h) }));
    wiese.receiveShadow = true;
    const umland = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9bd67a }));
    umland.position.y = -0.5;
    umland.receiveShadow = true;
    d.statik.add(sockel, wiese, umland);

    let ente = false;
    l.gitter.forEach((zeile, y) => zeile.split("").forEach((c, x) => {
      const cx = wx(x) + 0.5, cz = wz(y) + 0.5;
      if (c === "T") {
        const wasser = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
          new THREE.MeshPhongMaterial({ color: 0x3b9cf0, shininess: 90, emissive: 0x0b3a66, transparent: true, opacity: 0.92 }));
        wasser.position.set(cx, 0.015, cz);
        d.statik.add(wasser);
        const p = hash(x, y);
        if (!ruhig) d.animStatik.push({ start: t0, f: t => { (wasser.material as THREE.MeshPhongMaterial).emissiveIntensity = 0.8 + 0.4 * Math.sin(t * 2 + p * 6); } });
        if (!ente && hash(x, y, 3) > 0.4) {
          ente = true;
          const e = emoji("🦆", 0.85);
          e.position.set(cx, 0.02, cz);
          d.statik.add(e);
          if (!ruhig) d.animStatik.push({ start: t0, f: t => { e.position.x = cx + Math.sin(t * 0.7) * 0.18; e.position.y = 0.02 + Math.abs(Math.sin(t * 2)) * 0.03; } });
        }
      } else if (c !== ".") {
        for (let i = 0; i < 2; i++) {
          const r = 0.22 + hash(x, y, i) * 0.16;
          const stein = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0),
            new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(0.08, 0.05, 0.5 + hash(x, y, i + 5) * 0.2), flatShading: true }));
          stein.position.set(cx + (hash(x, y, i + 2) - 0.5) * 0.35, r * 0.55, cz + (hash(x, y, i + 4) - 0.5) * 0.35);
          stein.scale.y = 0.75;
          stein.rotation.set(hash(x, y, 7) * 3, hash(x, y, 8) * 3, 0);
          stein.castShadow = stein.receiveShadow = true;
          d.statik.add(stein);
        }
      }
    }));

    // Bäume rundherum, hinten die Scheune
    const scheuneX = w / 2 - 2.2, scheuneZ = -h / 2 - 2;
    for (let i = 0; i < 46; i++) {
      const winkel = (i / 46) * Math.PI * 2, rx = w / 2 + 1.4 + hash(i, 1) * 2.5, rz = h / 2 + 1.3 + hash(i, 2) * 2.5;
      const x = Math.cos(winkel) * rx, z = Math.sin(winkel) * rz;
      if (Math.abs(x - scheuneX) < 2.2 && Math.abs(z - scheuneZ) < 1.8) continue;
      if (z > h / 2 + 0.6 && Math.abs(x) < w / 2) continue; // vorne frei, sonst verdecken sie die Weide
      const b = baum(0.8 + hash(i, 3) * 0.6);
      b.position.set(x, -0.5, z);
      d.statik.add(b);
      const p = hash(i, 4) * 6;
      if (!ruhig) d.animStatik.push({ start: t0, f: t => { b.rotation.z = Math.sin(t * 1.3 + p) * 0.03; } });
    }
    const s = scheune();
    s.position.set(scheuneX, -0.5, scheuneZ);
    d.statik.add(s);
    for (let i = 0; i < 3; i++) {
      const wo = wolke();
      const y = 6 + i * 0.8, z = -h / 2 - 4 - i * 2, v = 0.25 + i * 0.1, x0 = -10 + i * 8;
      wo.position.set(x0, y, z);
      d.statik.add(wo);
      if (!ruhig) d.animStatik.push({ start: t0, f: t => { wo.position.x = ((x0 + t * v + 16) % 32) - 16; } });
    }
  }, [l, bereit]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Gehege: Vorschau beim Ziehen, Bau-Animation, Tiere ── */
  const q = jetzt ?? plan;
  const ok = !!q && passt(l.gitter, q) && umfang(q) <= l.zaun;
  useEffect(() => {
    const d = drei.current;
    if (!d) return;
    entsorge(d.dyn);
    d.dyn.position.set(0, 0, 0);
    d.animDyn.length = 0;
    if (zaehler.current) zaehler.current.style.opacity = "0";
    if (!q) return;
    const ruhig = wenigerBewegung(), t0 = d.uhr.getElapsedTime();
    const punkte = umlauf(q), n = punkte.length;
    const mitte = new THREE.Vector3(wx(q.x) + q.b / 2, 0, wz(q.y) + q.h / 2);

    if (!fertig) {
      // Geisterzaun und leuchtende Fläche
      const farbe = ok ? GEIST_OK : GEIST_FALSCH;
      const flaecheMesh = new THREE.Mesh(new THREE.PlaneGeometry(q.b, q.h).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: ok ? 0xfde68a : 0xfca5a5, transparent: true, opacity: 0.45, depthWrite: false }));
      flaecheMesh.position.set(mitte.x, 0.02, mitte.z);
      d.dyn.add(flaecheMesh);
      const geist = new THREE.MeshLambertMaterial({ color: farbe, transparent: true, opacity: 0.55, emissive: farbe, emissiveIntensity: 0.25 });
      for (let i = 0; i < n; i++) {
        const [ax, ay] = punkte[i], [bx, by] = punkte[(i + 1) % n];
        const stueck = zaunstueck(wx(ax), wz(ay), wx(bx), wz(by), geist, geist);
        stueck.traverse(o => { o.castShadow = false; });
        d.dyn.add(stueck);
      }
      if (!ruhig) d.animDyn.push({ start: t0, f: t => { geist.opacity = 0.45 + 0.2 * Math.sin(t * 5); } });

      // Seitenlängen an den Kanten, Formel darüber
      const oben = schild(String(q.b), 0.75);
      oben.position.set(mitte.x, 0.45, wz(q.y) - 0.55);
      const links = schild(String(q.h), 0.75);
      links.position.set(wx(q.x) - 0.6, 0.45, mitte.z);
      const formel = schild(`u = 2 · (${q.b} + ${q.h}) = ${umfang(q)}`, 0.9, ok ? "#92400e" : "#b91c1c");
      formel.position.set(mitte.x, 1.6, mitte.z);
      d.dyn.add(oben, links, formel);
      if (!ruhig) d.animDyn.push({ start: t0, f: t => { formel.position.y = 1.6 + Math.sin(t * 2.5) * 0.08; } });
      return;
    }

    // ── Gebaut: Zaun wächst Stück für Stück, dann blüht die Fläche auf, dann kommen die Tiere.
    const holz = new THREE.MeshLambertMaterial({ color: HOLZ }), holzDunkel = new THREE.MeshLambertMaterial({ color: HOLZ_DUNKEL });
    const takt = ruhig ? 0 : Math.min(0.12, 2 / n), dauer = ruhig ? 0 : 0.35;
    const stuecke: THREE.Group[] = [];
    for (let i = 0; i < n; i++) {
      const [ax, ay] = punkte[i], [bx, by] = punkte[(i + 1) % n];
      const st = zaunstueck(wx(ax), wz(ay), wx(bx), wz(by), holz, holzDunkel);
      st.position.y = ruhig ? 0 : -1;
      st.visible = ruhig;
      d.dyn.add(st);
      stuecke.push(st);
    }
    const zaunFertig = takt * n + dauer;
    const felder: [number, number][] = [];
    for (let y = 0; y < q.h; y++) for (let x = 0; x < q.b; x++) felder.push([q.x + x, q.y + y]);
    const blueteTakt = ruhig ? 0 : Math.min(0.09, 1.6 / felder.length);
    const flaecheFertig = zaunFertig + 0.2 + blueteTakt * felder.length + dauer;

    const zeig = (text: string) => {
      const z = zaehler.current;
      if (!z) return;
      z.style.opacity = "1";
      if (z.textContent !== text) z.textContent = text;
    };
    d.animDyn.push({
      start: t0, f: t => {
        let gezaehlt = 0;
        stuecke.forEach((st, i) => {
          const k = klemm((t - i * takt) / (dauer || 1));
          if (t >= i * takt) { st.visible = true; gezaehlt = i + 1; }
          st.position.y = ruhig ? 0 : -1 + easeOutBack(k);
        });
        if (t < zaunFertig + 0.2) zeig(`🚧 Zaunstück ${gezaehlt} von ${n}  →  u = ${gezaehlt}`);
        return t > zaunFertig + 0.2 && !ruhig;
      },
    });

    // Blumenbeete je Kästchen
    const beete: THREE.Group[] = felder.map(([x, y], i) => {
      const g = new THREE.Group();
      const platte = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xa3e07f }));
      platte.position.y = 0.02;
      platte.receiveShadow = true;
      g.add(platte);
      for (let k = 0; k < 4; k++) {
        const bl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshLambertMaterial({ color: BLUMEN[Math.floor(hash(x, y, k + 30) * BLUMEN.length)] }));
        bl.position.set((hash(x, y, k + 11) - 0.5) * 0.6, 0.09, (hash(x, y, k + 21) - 0.5) * 0.6);
        g.add(bl);
      }
      g.position.set(wx(x) + 0.5, 0, wz(y) + 0.5);
      g.scale.setScalar(ruhig ? 1 : 0.001);
      g.userData.i = i;
      d.dyn.add(g);
      return g;
    });
    const beetStart = zaunFertig + 0.2;
    d.animDyn.push({
      start: t0, f: t => {
        if (t < beetStart && !ruhig) return;
        let gezaehlt = 0;
        beete.forEach((g, i) => {
          const k = klemm((t - beetStart - i * blueteTakt) / (dauer || 1));
          if (t - beetStart >= i * blueteTakt) gezaehlt = i + 1;
          g.scale.setScalar(ruhig ? 1 : Math.max(0.001, easeOutBack(k)));
        });
        zeig(`🌼 ${gezaehlt} Kästchen  →  A = ${q.b} · ${q.h} = ${flaeche(q)}`);
        return t > flaecheFertig + 1.2 && !ruhig;
      },
    });

    // Tiere hüpfen hinein (von außen), danach Konfetti
    const anzahl = Math.min(6, Math.max(1, Math.floor(flaeche(q) / 3)));
    for (let i = 0; i < anzahl; i++) {
      const tier = emoji(l.tier.emoji, 1.25);
      const zx = mitte.x + (hash(i, q.x, 40) - 0.5) * Math.max(0, q.b - 1), zz = mitte.z + (hash(i, q.y, 41) - 0.5) * Math.max(0, q.h - 1);
      const vonX = zx + (hash(i, 9) - 0.5) * 3, vonZ = wz(l.h) + 1.5;
      tier.position.set(ruhig ? zx : vonX, 0, ruhig ? zz : vonZ);
      tier.visible = ruhig;
      d.dyn.add(tier);
      const los = flaecheFertig + i * 0.25, p = hash(i, 7) * 6;
      if (!ruhig) d.animDyn.push({
        start: t0, f: t => {
          if (t < los) return;
          tier.visible = true;
          const k = klemm((t - los) / 1.1);
          tier.position.x = vonX + (zx - vonX) * k;
          tier.position.z = vonZ + (zz - vonZ) * k;
          // drei große Sprünge über den Zaun, danach kleines Hüpfen am Platz
          tier.position.y = k < 1 ? Math.abs(Math.sin(k * Math.PI * 3)) * 1.1 : Math.abs(Math.sin((t - los) * 4 + p)) * 0.15;
        },
      });
    }

    if (!ruhig) {
      const konfetti: { m: THREE.Mesh; v: THREE.Vector3; r: THREE.Vector3 }[] = [];
      const kMat = BLUMEN.concat([0x34d399, 0x60a5fa]).map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      const kGeo = new THREE.PlaneGeometry(0.12, 0.07);
      const knall = flaecheFertig + 0.3;
      d.animDyn.push({
        start: t0, f: t => {
          if (t < knall) return;
          if (!konfetti.length) for (let i = 0; i < 140; i++) {
            const m = new THREE.Mesh(kGeo, kMat[i % kMat.length]);
            m.position.set(mitte.x, 0.6, mitte.z);
            d.dyn.add(m);
            const w = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 3;
            konfetti.push({ m, v: new THREE.Vector3(Math.cos(w) * s, 4 + Math.random() * 4, Math.sin(w) * s), r: new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0) });
          }
          const dt = 1 / 60, alter = t - knall;
          for (const k of konfetti) {
            k.v.y -= 9 * dt;
            k.v.multiplyScalar(0.985);
            k.m.position.addScaledVector(k.v, dt);
            if (k.m.position.y < 0.03) { k.m.position.y = 0.03; k.v.set(0, 0, 0); }
            k.m.rotation.x += k.r.x * dt; k.m.rotation.y += k.r.y * dt;
          }
          if (alter > 6) { for (const k of konfetti) d.dyn.remove(k.m); kGeo.dispose(); kMat.forEach(m => m.dispose()); return true; }
        },
      });
    }
  }, [q?.x, q?.y, q?.b, q?.h, ok, fertig, l, bereit]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Fehlversuch: Zaun wackelt ── */
  useEffect(() => {
    const d = drei.current;
    if (!d || !wackel || wenigerBewegung()) return;
    const t0 = d.uhr.getElapsedTime();
    d.animDyn.push({ start: t0, f: t => { d.dyn.position.x = Math.sin(t * 40) * 0.08 * Math.max(0, 1 - t / 0.5); return t > 0.5; } });
  }, [wackel]);

  /* ── Ziehen: Strahl von der Kamera auf den Boden ── */
  const zelle = (e: React.PointerEvent): [number, number] | null => {
    const d = drei.current;
    if (!d) return null;
    const r = d.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const strahl = new THREE.Raycaster();
    strahl.setFromCamera(ndc, d.kamera);
    const p = new THREE.Vector3();
    if (!strahl.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
    const x = Math.floor(p.x + l.w / 2), y = Math.floor(p.z + l.h / 2);
    return [Math.max(0, Math.min(l.w - 1, x)), Math.max(0, Math.min(l.h - 1, y))];
  };

  return (
    <div ref={huelle} className="relative w-full overflow-hidden rounded-xl select-none"
      style={{ aspectRatio: "4 / 3", maxHeight: "calc(100vh - 14rem)", touchAction: "none", cursor: gesperrt ? "default" : "crosshair" }}
      role="application" aria-label="Gelände: Gehege aufziehen (3D)"
      onPointerDown={e => {
        if (gesperrt) return;
        const c = zelle(e);
        if (!c) return;
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        setStart(c); setJetzt(aufziehen(c[0], c[1], c[0], c[1]));
      }}
      onPointerMove={e => {
        if (!start) return;
        const c = zelle(e);
        if (c) setJetzt(aufziehen(start[0], start[1], c[0], c[1]));
      }}
      onPointerUp={() => { if (start && jetzt) onPlan(jetzt); setStart(null); setJetzt(null); }}
      onPointerCancel={() => { setStart(null); setJetzt(null); }}>
      <div ref={zaehler} aria-live="polite"
        className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-white/90 whitespace-nowrap px-4 py-1.5 text-base font-black text-slate-800 shadow transition-opacity"
        style={{ opacity: 0 }} />
    </div>
  );
}
