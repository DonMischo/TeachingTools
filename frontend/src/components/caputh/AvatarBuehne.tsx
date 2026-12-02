"use client";
/**
 * 3D-Bühne für Caputh am Beamer, mit den Avatar-Modellen der Plattform.
 *
 * - »wiese«: Wer beitritt, läuft auf eine Wiese und bleibt dort stehen. Die
 *   Plätze kommen aus einer Poisson-Scheibe, damit sich niemand überlappt.
 * - »treppe«: Siegertreppe mit den ersten drei, die jubeln.
 *
 * Ohne WebGL (Tests, alte Geräte) zeichnet die Bühne nichts; die Seite zeigt
 * dann ihre 2D-Liste.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { baueAvatar, STANDARD_AVATAR } from "@/components/gebaeude/avatar";
import { beendeAvatar, bewegeAvatar, tickAvatare } from "@/components/gebaeude/avatarModell";
import { entsorge } from "@/components/gebaeude/szene";

export type BuehnenFigur = { id: number; name: string; avatar: string; zeile?: string };

/** Abstand, den zwei Figuren auf der Wiese mindestens halten */
const ABSTAND = 1.15;

/**
 * Nächster freier Platz auf der Scheibe (Poisson-Scheibe nach Bridson, einzeln
 * nachgelegt): Kandidaten rund um vorhandene Plätze, der erste mit genug
 * Abstand gewinnt. Der Radius wächst mit der Zahl der Figuren.
 */
export function freierPlatz(plaetze: { x: number; z: number }[], zufall: () => number = Math.random): { x: number; z: number } {
  if (plaetze.length === 0) return { x: 0, z: 0 };
  const rand = Math.sqrt(plaetze.length + 1) * ABSTAND * 0.75 + ABSTAND;
  const frei = (x: number, z: number) =>
    Math.hypot(x, z) <= rand && plaetze.every(p => Math.hypot(p.x - x, p.z - z) >= ABSTAND);
  for (let versuch = 0; versuch < 40; versuch++) {
    const um = plaetze[Math.floor(zufall() * plaetze.length)];
    const w = zufall() * Math.PI * 2;
    const r = ABSTAND * (1 + zufall());
    const x = um.x + Math.cos(w) * r, z = um.z + Math.sin(w) * r;
    if (frei(x, z)) return { x, z };
  }
  // Voll: auf einen Ring außen herum ausweichen
  for (let k = 0; ; k++) {
    const w = k * 2.399963;
    const r = rand + ABSTAND * (0.5 + k * 0.05);
    const x = Math.cos(w) * r, z = Math.sin(w) * r;
    if (plaetze.every(p => Math.hypot(p.x - x, p.z - z) >= ABSTAND) || k > 200) return { x, z };
  }
}

function namensschild(text: string, zeile?: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 512; c.height = zeile ? 160 : 96;
  const ctx = c.getContext("2d");
  if (!ctx) return new THREE.Sprite();
  ctx.font = "bold 52px system-ui, sans-serif";
  const b = Math.min(500, Math.max(ctx.measureText(text).width, zeile ? 200 : 0) + 48);
  const x0 = (512 - b) / 2;
  ctx.fillStyle = "rgba(15,20,35,0.78)";
  ctx.beginPath();
  ctx.roundRect(x0, 4, b, c.height - 8, 40);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, zeile ? 52 : 50, 480);
  if (zeile) {
    ctx.font = "bold 44px system-ui, sans-serif";
    ctx.fillStyle = "#ffd54a";
    ctx.fillText(zeile, 256, 118, 480);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(1.6, 1.6 * c.height / 512, 1);
  s.renderOrder = 10;
  return s;
}

function figurFuer(avatar: string): THREE.Group {
  // Die Caputh-Avatare (cat, dog, …) sind dieselben Ids wie die 3D-Tiere.
  return baueAvatar({ ...STANDARD_AVATAR, tier: avatar || "cat" });
}

/** Weicher Himmel, Licht, Wiese mit Rand aus Büschen und Steinen, schwebende Lichtpunkte. */
function baueWelt(szene: THREE.Scene, radius: number) {
  szene.background = new THREE.Color(0x9fd3f0);
  szene.fog = new THREE.Fog(0x9fd3f0, radius * 2.2, radius * 5);
  szene.add(new THREE.HemisphereLight(0xffffff, 0x5a7a3a, 1.6));
  const sonne = new THREE.DirectionalLight(0xfff1d6, 2.0);
  sonne.position.set(4, 8, 5);
  szene.add(sonne);

  const wiese = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 3, 64),
    new THREE.MeshLambertMaterial({ color: 0x7cc35a }),
  );
  wiese.rotation.x = -Math.PI / 2;
  szene.add(wiese);
  // hellerer Kreis in der Mitte: hier trifft man sich
  const platz = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 1.1, 48),
    new THREE.MeshLambertMaterial({ color: 0xa6db7a }),
  );
  platz.rotation.x = -Math.PI / 2;
  platz.position.y = 0.005;
  szene.add(platz);

  const busch = new THREE.IcosahedronGeometry(0.6, 1);
  const stein = new THREE.DodecahedronGeometry(0.35, 0);
  const gruen = [0x3f8f3a, 0x4fa244, 0x2f7a35].map(c => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  const grau = new THREE.MeshLambertMaterial({ color: 0xb8b2a6, flatShading: true });
  const blume = [0xffd54a, 0xff7aa8, 0xffffff].map(c => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.25 }));
  const bluete = new THREE.SphereGeometry(0.07, 6, 4);
  let zufall = 7;
  const z = () => ((zufall = (zufall * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const w = (i / 46) * Math.PI * 2 + z() * 0.2;
    const r = radius * (1.5 + z() * 0.9);
    const istStein = z() < 0.3;
    const m = new THREE.Mesh(istStein ? stein : busch, istStein ? grau : gruen[i % 3]);
    const s = 0.7 + z() * 1.1;
    m.scale.set(s, s * (istStein ? 0.7 : 0.9), s);
    m.position.set(Math.cos(w) * r, istStein ? 0.12 : 0.35 * s, Math.sin(w) * r);
    m.rotation.y = z() * 6;
    szene.add(m);
  }
  for (let i = 0; i < 90; i++) {
    const w = z() * Math.PI * 2, r = radius * (0.4 + z() * 1.3);
    const m = new THREE.Mesh(bluete, blume[i % 3]);
    m.position.set(Math.cos(w) * r, 0.06, Math.sin(w) * r);
    szene.add(m);
  }
  // schwebende Lichtpunkte
  const n = 70;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (z() - 0.5) * radius * 3;
    pos[i * 3 + 1] = 0.3 + z() * 2.5;
    pos[i * 3 + 2] = (z() - 0.5) * radius * 3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const funken = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff6b0, size: 0.07, transparent: true, opacity: 0.85 }));
  szene.add(funken);
  return funken;
}

function useRenderer(huelle: React.RefObject<HTMLDivElement | null>, aufbau: (r: THREE.WebGLRenderer, w: number, h: number) => (() => void) | void) {
  useEffect(() => {
    const el = huelle.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { return; } // ohne WebGL
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const w = el.clientWidth || 800, h = el.clientHeight || 400;
    renderer.setSize(w, h);
    renderer.domElement.style.display = "block";
    el.appendChild(renderer.domElement);
    const ab = aufbau(renderer, w, h);
    return () => {
      ab?.();
      renderer.dispose();
      renderer.domElement.remove();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

type Laeufer = { g: THREE.Group; ziel: THREE.Vector3; schild: THREE.Sprite; angekommen: boolean };

/** Lobby: jede beigetretene Figur läuft auf ihren Platz. */
export function TreffpunktWiese({ figuren, className = "" }: { figuren: BuehnenFigur[]; className?: string }) {
  const huelle = useRef<HTMLDivElement>(null);
  const stand = useRef<{ szene: THREE.Scene; leute: Map<number, Laeufer>; plaetze: Map<number, { x: number; z: number }> } | null>(null);
  const figurenRef = useRef(figuren);
  figurenRef.current = figuren;
  const abgleich = useRef<() => void>(() => {});

  useRenderer(huelle, (renderer, w, h) => {
    const szene = new THREE.Scene();
    const funken = baueWelt(szene, 6);
    const kamera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    const leute = new Map<number, Laeufer>();
    const plaetze = new Map<number, { x: number; z: number }>();
    stand.current = { szene, leute, plaetze };

    abgleich.current = () => {
      const jetzt = figurenRef.current;
      const ids = new Set(jetzt.map(f => f.id));
      for (const [id, l] of leute) {
        if (ids.has(id)) continue;
        szene.remove(l.g, l.schild);
        beendeAvatar(l.g);
        entsorge(l.g); entsorge(l.schild);
        leute.delete(id);
        plaetze.delete(id);
      }
      for (const f of jetzt) {
        const da = leute.get(f.id);
        if (da) continue;
        const p = freierPlatz([...plaetze.values()]);
        plaetze.set(f.id, p);
        const g = figurFuer(f.avatar);
        // Start am Rand, in Richtung des eigenen Platzes
        const w = Math.atan2(p.z, p.x) || Math.random() * Math.PI * 2;
        const start = new THREE.Vector3(Math.cos(w) * 11, 0, Math.sin(w) * 11);
        g.position.copy(start);
        szene.add(g);
        bewegeAvatar(g, "lauf");
        const schild = namensschild(f.name);
        szene.add(schild);
        leute.set(f.id, { g, ziel: new THREE.Vector3(p.x, 0, p.z), schild, angekommen: false });
      }
    };
    abgleich.current();

    const uhr = new THREE.Clock();
    let bild = 0;
    const takt = () => {
      // großzügig: auf langsamen Beamer-Rechnern sollen alle trotzdem ankommen
      const dt = Math.min(0.25, uhr.getDelta());
      const t = uhr.elapsedTime;
      tickAvatare();
      // Kamera passt sich der Größe der Runde an und schwenkt sanft
      let r = 3;
      for (const p of plaetze.values()) r = Math.max(r, Math.hypot(p.x, p.z) + 1.5);
      const ab = r * 1.9 + 2;
      kamera.position.set(Math.sin(t * 0.05) * ab * 0.35, ab * 0.62, ab * 0.95);
      kamera.lookAt(0, 0.6, 0);
      for (const l of leute.values()) {
        if (!l.angekommen) {
          const weg = l.ziel.clone().sub(l.g.position);
          const d = weg.length();
          if (d < 0.05) {
            l.angekommen = true;
            bewegeAvatar(l.g, "jubel");
            bewegeAvatar(l.g, "idle");
          } else {
            l.g.position.addScaledVector(weg.normalize(), Math.min(d, dt * 3.2));
            l.g.rotation.y = Math.atan2(weg.x, weg.z);
          }
        } else {
          // zur Mitte der Kamera drehen
          const zielW = Math.atan2(kamera.position.x - l.g.position.x, kamera.position.z - l.g.position.z);
          l.g.rotation.y += (zielW - l.g.rotation.y) * Math.min(1, dt * 3);
        }
        l.schild.position.set(l.g.position.x, l.g.position.y + 2.0, l.g.position.z);
      }
      funken.rotation.y = t * 0.03;
      funken.position.y = Math.sin(t * 0.7) * 0.1;
      renderer.render(szene, kamera);
      bild = requestAnimationFrame(takt);
    };
    bild = requestAnimationFrame(takt);

    const groesse = new ResizeObserver(() => {
      const el = huelle.current;
      if (!el) return;
      renderer.setSize(el.clientWidth, el.clientHeight);
      kamera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      kamera.updateProjectionMatrix();
    });
    if (huelle.current) groesse.observe(huelle.current);

    return () => {
      cancelAnimationFrame(bild);
      groesse.disconnect();
      for (const l of leute.values()) beendeAvatar(l.g);
      entsorge(szene);
      stand.current = null;
    };
  });

  useEffect(() => { abgleich.current(); }, [figuren]);

  return <div ref={huelle} className={`overflow-hidden rounded-2xl ${className}`} data-caputh-wiese />;
}

/** Siegertreppe: Platz 2 links, 1 in der Mitte, 3 rechts. */
export function Siegertreppe({ figuren, className = "" }: { figuren: BuehnenFigur[]; className?: string }) {
  // Neue Spitze → neue Szene (die Szene baut sich nur beim Einhängen auf)
  const oben = figuren.slice(0, 3);
  return <Treppe key={oben.map(f => `${f.id}:${f.avatar}`).join(",")} oben={oben} className={className} />;
}

function Treppe({ oben, className }: { oben: BuehnenFigur[]; className: string }) {
  const huelle = useRef<HTMLDivElement>(null);

  useRenderer(huelle, (renderer, w, h) => {
    const szene = new THREE.Scene();
    const funken = baueWelt(szene, 4);
    const kamera = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);

    const STUFEN = [
      { platz: 1, x: 0, h: 1.3, farbe: 0xf2c230 },
      { platz: 2, x: -1.7, h: 0.9, farbe: 0xc9ced6 },
      { platz: 3, x: 1.7, h: 0.6, farbe: 0xcd8a4a },
    ];
    const figurenAufTreppe: THREE.Group[] = [];
    for (const st of STUFEN) {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, st.h, 1.4),
        new THREE.MeshStandardMaterial({ color: st.farbe, metalness: 0.35, roughness: 0.45 }),
      );
      block.position.set(st.x, st.h / 2, 0);
      szene.add(block);
      const zahl = namensschild(String(st.platz));
      zahl.position.set(st.x, st.h / 2, 0.75);
      zahl.scale.multiplyScalar(0.8);
      szene.add(zahl);
      const f = oben[st.platz - 1];
      if (!f) continue;
      const g = figurFuer(f.avatar);
      g.position.set(st.x, st.h, 0);
      g.userData.platz = st.platz;
      szene.add(g);
      bewegeAvatar(g, "jubel");
      figurenAufTreppe.push(g);
      const schild = namensschild(f.name, f.zeile);
      schild.position.set(st.x, st.h + 2.15, 0);
      szene.add(schild);
    }
    // Lichtkegel auf Platz 1
    const spot = new THREE.SpotLight(0xfff3c0, 40, 12, 0.35, 0.6);
    spot.position.set(0, 7, 3);
    spot.target.position.set(0, 1.3, 0);
    szene.add(spot, spot.target);

    const uhr = new THREE.Clock();
    let bild = 0, naechsterJubel = 3;
    const takt = () => {
      const t = uhr.getElapsedTime();
      tickAvatare();
      if (t > naechsterJubel) {
        naechsterJubel = t + 2.5 + Math.random() * 2;
        const g = figurenAufTreppe[Math.floor(Math.random() * figurenAufTreppe.length)];
        if (g) bewegeAvatar(g, "jubel");
      }
      kamera.position.set(Math.sin(t * 0.15) * 1.6, 3.0, 7.2);
      kamera.lookAt(0, 1.5, 0);
      funken.rotation.y = t * 0.05;
      renderer.render(szene, kamera);
      bild = requestAnimationFrame(takt);
    };
    bild = requestAnimationFrame(takt);
    const groesse = new ResizeObserver(() => {
      const el = huelle.current;
      if (!el) return;
      renderer.setSize(el.clientWidth, el.clientHeight);
      kamera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      kamera.updateProjectionMatrix();
    });
    if (huelle.current) groesse.observe(huelle.current);
    return () => {
      cancelAnimationFrame(bild);
      groesse.disconnect();
      for (const g of figurenAufTreppe) beendeAvatar(g);
      entsorge(szene);
    };
  });

  return <div ref={huelle} className={`overflow-hidden rounded-2xl ${className}`} data-caputh-treppe />;
}

/** Schalter am Beamer: 3D an/aus (spart Ladezeit und Datenmenge auf schwachen Geräten). */
export const BUEHNE_3D = "hp_caputh_3d";
export function lies3D(): boolean {
  try { return localStorage.getItem(BUEHNE_3D) !== "0"; } catch { return true; }
}
export function merke3D(an: boolean) {
  try { localStorage.setItem(BUEHNE_3D, an ? "1" : "0"); } catch { /* nur Bequemlichkeit */ }
}
