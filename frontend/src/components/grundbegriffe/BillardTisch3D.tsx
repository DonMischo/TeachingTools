"use client";
/**
 * Der Billardtisch in three.js: Filz mit Struktur, Holzbanden mit Diamanten,
 * Lampe mit weichen Schatten und glänzende Kugeln (Umgebungslicht aus
 * RoomEnvironment), die sichtbar rollen und in die Löcher fallen.
 *
 * Die Kamera schaut senkrecht von oben (orthografisch), damit das SVG darüber
 * — Ziellinie, Winkelbogen, Spiegeltrick — genau auf dem Tisch liegt. Die
 * Tischlogik kennt nur Punkte in Tisch-Einheiten (x nach rechts, y nach oben);
 * in der Szene ist x = x und z = h − y.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { KUGEL_FARBEN, KUGEL_R, type Pt, type Tisch } from "@/lib/grundbegriffe";

/** Kugeln für die Szene: nr 0 ist die Weiße, p = null heißt im Loch. */
export type Kugel3D = { nr: number; p: Pt | null };

export const webglDa = () => typeof window !== "undefined" && "WebGL2RenderingContext" in window;

const BANDE_H = 0.32;

/** Kugel-Textur: Farbe mit weißem Kreis und Nummer, die Weiße mit rotem Punkt — so sieht man sie rollen. */
function kugelTextur(nr: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = KUGEL_FARBEN[nr % KUGEL_FARBEN.length];
  g.fillRect(0, 0, 256, 128);
  for (const x of [64, 192]) {
    if (nr) {
      g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x, 64, 26, 30, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#111827"; g.font = "bold 34px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(nr), x, 66);
    } else {
      g.fillStyle = "#dc2626"; g.beginPath(); g.arc(x, 64, 9, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Filz: Grün mit feinem Rauschen und leichter Vignette. */
function filzTextur(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const v = g.createRadialGradient(128, 128, 20, 128, 128, 180);
  v.addColorStop(0, "#1c8f4a"); v.addColorStop(1, "#127038");
  g.fillStyle = v; g.fillRect(0, 0, 256, 256);
  const bild = g.getImageData(0, 0, 256, 256);
  for (let i = 0; i < bild.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 14;
    bild.data[i] += n; bild.data[i + 1] += n; bild.data[i + 2] += n;
  }
  g.putImageData(bild, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Holz mit Maserung für Banden und Hindernisse. */
function holzTextur(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#6b3410"; g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 70; i++) {
    const y = Math.random() * 64, a = 0.05 + Math.random() * 0.12;
    g.strokeStyle = Math.random() < 0.5 ? `rgba(40,16,4,${a})` : `rgba(160,90,40,${a})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 3);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Fester Aufbau des Tischs: Kennung, damit die Szene nur bei neuem Tisch neu entsteht. */
const aufbau = (t: Tisch, lochR: number) => JSON.stringify([t.w, t.h, t.klotze, t.loecher ?? [t.loch], lochR]);

export default function BillardTisch3D({ tisch, kugeln, rand, lochR, onFehler }: {
  tisch: Tisch; kugeln: Kugel3D[]; rand: number; lochR: number; onFehler?: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const aktuell = useRef(kugeln);
  const fehler = useRef(onFehler);
  useEffect(() => { aktuell.current = kugeln; fehler.current = onFehler; });
  const schluessel = aufbau(tisch, lochR);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const { w, h } = tisch;
    const z = (y: number) => h - y;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      fehler.current?.();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const umgebung = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = umgebung;

    const kamera = new THREE.OrthographicCamera(-w / 2 - rand, w / 2 + rand, h / 2 + rand, -h / 2 - rand, 0.1, 50);
    kamera.position.set(w / 2, 20, h / 2);
    kamera.up.set(0, 0, -1);
    kamera.lookAt(w / 2, 0, h / 2);

    // Licht: weiches Grundlicht und eine Tischlampe mit Schatten
    scene.add(new THREE.HemisphereLight(0xfff7e6, 0x1f2937, 0.55));
    const lampe = new THREE.DirectionalLight(0xfff1d6, 2.1);
    lampe.position.set(w / 2 - 2.5, 14, h / 2 - 3);
    lampe.target.position.set(w / 2, 0, h / 2);
    lampe.castShadow = true;
    lampe.shadow.mapSize.set(2048, 2048);
    lampe.shadow.radius = 4;
    lampe.shadow.bias = -0.0005;
    Object.assign(lampe.shadow.camera, { left: -w / 2 - 2, right: w / 2 + 2, top: h / 2 + 2, bottom: -h / 2 - 2, near: 1, far: 40 });
    scene.add(lampe, lampe.target);
    const glanz = new THREE.PointLight(0xffffff, 18, 30, 2);
    glanz.position.set(w * 0.7, 6, h * 0.35);
    scene.add(glanz);

    const weg: { dispose: () => void }[] = [umgebung, pmrem];
    const merke = <T extends { dispose: () => void }>(x: T) => { weg.push(x); return x; };

    // Filz
    const filzTex = merke(filzTextur());
    const filz = new THREE.Mesh(merke(new THREE.PlaneGeometry(w, h)), merke(new THREE.MeshStandardMaterial({ map: filzTex, roughness: 0.95, metalness: 0 })));
    filz.rotation.x = -Math.PI / 2;
    filz.position.set(w / 2, 0, h / 2);
    filz.receiveShadow = true;
    scene.add(filz);

    // Banden und Hindernisse aus Holz
    const holzTex = merke(holzTextur());
    const holz = merke(new THREE.MeshStandardMaterial({ map: holzTex, color: 0xc0804c, roughness: 0.6, metalness: 0, envMapIntensity: 0.4 }));
    const kiste = (x0: number, y0: number, x1: number, y1: number, hoehe = BANDE_H) => {
      const m = new THREE.Mesh(merke(new THREE.BoxGeometry(x1 - x0, hoehe, y1 - y0)), holz);
      m.position.set((x0 + x1) / 2, hoehe / 2, z((y0 + y1) / 2));
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
    };
    kiste(-rand, h, w + rand, h + rand);
    kiste(-rand, -rand, w + rand, 0);
    kiste(-rand, 0, 0, h);
    kiste(w, 0, w + rand, h);
    for (const k of tisch.klotze) kiste(k.x0, k.y0, k.x1, k.y1, 0.36);
    // Gummikante an der Innenseite
    const gummi = merke(new THREE.MeshStandardMaterial({ color: 0x0f5c2e, roughness: 0.8 }));
    for (const [x0, y0, x1, y1] of [[0, h - 0.06, w, h], [0, 0, w, 0.06], [0, 0, 0.06, h], [w - 0.06, 0, w, h]]) {
      const m = new THREE.Mesh(merke(new THREE.BoxGeometry(x1 - x0, 0.12, y1 - y0)), gummi);
      m.position.set((x0 + x1) / 2, 0.06, z((y0 + y1) / 2));
      scene.add(m);
    }
    // Diamanten auf den Banden
    const perlmutt = merke(new THREE.MeshStandardMaterial({ color: 0xfaf5e4, roughness: 0.3, metalness: 0.2 }));
    const raute = merke(new THREE.CircleGeometry(0.07, 4));
    const diamant = (x: number, y: number) => {
      const m = new THREE.Mesh(raute, perlmutt);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, BANDE_H + 0.002, z(y));
      scene.add(m);
    };
    for (let i = 1; i < 8; i++) if (i !== 4) { diamant((w * i) / 8, h + rand / 2); diamant((w * i) / 8, -rand / 2); }
    for (let i = 1; i < 4; i++) { diamant(-rand / 2, (h * i) / 4); diamant(w + rand / 2, (h * i) / 4); }

    // Löcher: schwarz mit Lederrand; an der Bande liegen sie über dem Holz
    const schwarz = merke(new THREE.MeshBasicMaterial({ color: 0x050505 }));
    const leder = merke(new THREE.MeshStandardMaterial({ color: 0x2b1a10, roughness: 0.6 }));
    for (const L of tisch.loecher ?? [tisch.loch]) {
      const amRand = L.x <= 0.01 || L.y <= 0.01 || L.x >= w - 0.01 || L.y >= h - 0.01;
      const y = amRand ? BANDE_H + 0.004 : 0.003;
      const ring = new THREE.Mesh(merke(new THREE.RingGeometry(lochR, lochR + 0.08, 40)), leder);
      ring.rotation.x = -Math.PI / 2; ring.position.set(L.x, y, z(L.y));
      const loch = new THREE.Mesh(merke(new THREE.CircleGeometry(lochR, 40)), schwarz);
      loch.rotation.x = -Math.PI / 2; loch.position.set(L.x, y + 0.001, z(L.y));
      scene.add(ring, loch);
    }

    // Kugeln: werden bei Bedarf angelegt, rollen und fallen
    const kugelGeo = merke(new THREE.SphereGeometry(KUGEL_R, 48, 32));
    type K = { mesh: THREE.Mesh; letzte: THREE.Vector3 | null; fall: number };
    const kugelMeshes = new Map<number, K>();
    const kugelFuer = (nr: number): K => {
      let k = kugelMeshes.get(nr);
      if (k) return k;
      const tex = merke(kugelTextur(nr));
      const mat = merke(new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 }));
      const mesh = new THREE.Mesh(kugelGeo, mat);
      mesh.castShadow = true;
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      scene.add(mesh);
      k = { mesh, letzte: null, fall: 0 };
      kugelMeshes.set(nr, k);
      return k;
    };

    const groesse = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) renderer.setSize(r.width, r.height, false);
    };
    groesse();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(groesse) : null;
    ro?.observe(el);

    const achse = new THREE.Vector3(), dreh = new THREE.Quaternion();
    let anim = 0, vorher = performance.now();
    const schritt = (jetzt: number) => {
      const dt = Math.min(0.05, (jetzt - vorher) / 1000);
      vorher = jetzt;
      const da = new Set<number>();
      for (const { nr, p } of aktuell.current) {
        da.add(nr);
        const k = kugelFuer(nr);
        if (p) {
          const ziel = new THREE.Vector3(p.x, KUGEL_R, z(p.y));
          if (k.letzte && k.fall === 0) {
            const dx = ziel.x - k.letzte.x, dz = ziel.z - k.letzte.z, s = Math.hypot(dx, dz);
            if (s > 1e-6 && s < 3) {
              achse.set(dz, 0, -dx).normalize();
              dreh.setFromAxisAngle(achse, s / KUGEL_R);
              k.mesh.quaternion.premultiply(dreh);
            }
          }
          k.fall = 0;
          k.mesh.visible = true;
          k.mesh.scale.setScalar(1);
          k.mesh.position.copy(ziel);
          k.letzte = ziel;
        } else if (k.letzte && k.fall < 1) {
          // ins Loch: kleiner werden und absinken
          k.fall = Math.min(1, k.fall + dt / 0.35);
          k.mesh.position.set(k.letzte.x, KUGEL_R * (1 - 1.6 * k.fall), k.letzte.z);
          k.mesh.scale.setScalar(1 - 0.6 * k.fall);
          k.mesh.visible = k.fall < 1;
        } else {
          k.mesh.visible = false;
        }
      }
      for (const [nr, k] of kugelMeshes) if (!da.has(nr)) { k.mesh.visible = false; k.letzte = null; }
      renderer.render(scene, kamera);
      anim = requestAnimationFrame(schritt);
    };
    anim = requestAnimationFrame(schritt);

    return () => {
      cancelAnimationFrame(anim);
      ro?.disconnect();
      for (const x of weg) x.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // Die Szene hängt nur am festen Aufbau des Tischs; Kugeln kommen über die Ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schluessel, rand]);

  return <div ref={box} className="absolute inset-0" aria-hidden />;
}
