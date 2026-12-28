/**
 * Die 3D-Bühne der Blätter Mond, Finsternisse und Jahreszeiten.
 *
 * Eine Zeichenfläche, darauf ein oder mehrere Ansichten (große Bühne und
 * Nahaufnahme) mit eigener Szene, Kamera und eigenen Schildern. Nur ein
 * WebGL-Kontext, denn mehr verkraften ältere Schulrechner schlecht.
 *
 * Gezeichnet wird nur, wenn sich etwas bewegt: `wecke` hält die Bühne für einen
 * Augenblick wach. Steht alles still, ruht auch die Grafikkarte.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Texturen, baueHimmel, entsorge, webglVerfuegbar } from "../szene";

export interface Feld { x: number; y: number; b: number; h: number }

export interface AnsichtWunsch {
  kamera: [number, number, number];
  ziel?: [number, number, number];
  oeffnung?: number;
  /** Seitenverhältnis, für das die Kamera steht; auf schmaleren Flächen öffnet sie weiter */
  quer?: number;
  /** kleinster und größter Abstand beim Zoomen */
  nah?: number;
  fern?: number;
  /** Platz auf der Fläche in Pixeln; null blendet die Ansicht aus */
  feld: (breite: number, hoehe: number) => Feld | null;
  drehbar?: boolean;
  /** heller Rahmen, für Nahaufnahmen */
  rahmen?: boolean;
}

export interface Schild {
  el: HTMLElement;
  /** Ort in der Szene; das Schild steht mittig darüber */
  ort: THREE.Vector3;
  sichtbar: boolean;
  /** halbe Breite in Pixeln, gemessen für den Text `gemessen` */
  halb?: number;
  gemessen?: string;
}

export interface Ansicht {
  szene: THREE.Scene;
  kamera: THREE.PerspectiveCamera;
  steuerung: OrbitControls;
  /** durchsichtige Fläche über der Ansicht: nimmt Maus und Finger an */
  flaeche: HTMLDivElement;
  schild: (text: string, klasse?: string) => Schild;
}

export interface Buehne {
  ansichten: Ansicht[];
  texturen: Texturen;
  wecke: (ms?: number) => void;
  entsorge: () => void;
}

const SCHILD = "absolute left-0 top-0 whitespace-nowrap pointer-events-none text-[11px] font-bold text-slate-200 [text-shadow:0_1px_3px_#000,0_0_6px_#000]";

/** Startet die Bühne in `el`. `bild` stellt vor jedem Zeichnen die Szenen und sagt, ob noch etwas in Bewegung ist. */
export function starteBuehne(
  el: HTMLElement, wuensche: AnsichtWunsch[], aufbau: (b: Buehne) => (dt: number) => boolean,
): Buehne | null {
  if (!webglVerfuegbar()) return null;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  let dichte = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(dichte);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setScissorTest(true);
  renderer.domElement.className = "absolute inset-0 w-full h-full";
  el.prepend(renderer.domElement);

  let wachBis = 0;
  const wecke = (ms = 700) => { wachBis = Math.max(wachBis, performance.now() + ms); };
  const manager = new THREE.LoadingManager();
  manager.onProgress = () => wecke();
  manager.onLoad = () => wecke();
  const texturen = new Texturen(manager);

  const schilder: { s: Schild; a: Ansicht }[] = [];
  const ansichten = wuensche.map((w): Ansicht & { wunsch: AnsichtWunsch; himmel: THREE.Mesh } => {
    const szene = new THREE.Scene();
    const kamera = new THREE.PerspectiveCamera(w.oeffnung ?? 42, 1, 0.05, 1_000);
    kamera.position.set(...w.kamera);
    const flaeche = document.createElement("div");
    flaeche.className = `absolute overflow-hidden touch-none ${w.rahmen ? "rounded-xl ring-1 ring-white/25" : ""}`;
    el.appendChild(flaeche);
    const steuerung = new OrbitControls(kamera, flaeche);
    steuerung.enableDamping = true;
    steuerung.enablePan = false;
    steuerung.minDistance = w.nah ?? 2;
    steuerung.maxDistance = w.fern ?? 80;
    steuerung.enabled = w.drehbar ?? true;
    if (w.ziel) steuerung.target.set(...w.ziel);
    steuerung.addEventListener("change", () => wecke());
    steuerung.update();
    const himmel = baueHimmel(500, texturen);
    // Der Himmel ist Hintergrund, nicht Hauptsache.
    (himmel.material as THREE.MeshBasicMaterial).color.setScalar(0.45);
    szene.add(himmel);
    const a = {
      szene, kamera, steuerung, flaeche, wunsch: w, himmel,
      schild(text: string, klasse = "") {
        const s: Schild = { el: document.createElement("div"), ort: new THREE.Vector3(), sichtbar: true };
        s.el.className = `${SCHILD} ${klasse}`;
        s.el.textContent = text;
        flaeche.appendChild(s.el);
        schilder.push({ s, a });
        return s;
      },
    };
    return a;
  });

  const b: Buehne = { ansichten, texturen, wecke, entsorge: () => {} };
  const stelle = aufbau(b);

  const v = new THREE.Vector3();
  let vor = performance.now(), lahm = 0;
  const zeichne = (dt: number) => {
    if (stelle(dt)) wecke();
    const B = el.clientWidth, H = el.clientHeight;
    const felder = ansichten.map(a => a.wunsch.feld(B, H));
    for (const [i, a] of ansichten.entries()) {
      const f = felder[i];
      a.flaeche.style.display = f ? "" : "none";
      if (!f || f.b < 2 || f.h < 2) continue;
      Object.assign(a.flaeche.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.b}px`, height: `${f.h}px` });
      a.kamera.aspect = f.b / f.h;
      const weiter = Math.max(1, (a.wunsch.quer ?? 0) / a.kamera.aspect);
      a.kamera.fov = (Math.atan(Math.tan(((a.wunsch.oeffnung ?? 42) * Math.PI) / 360) * weiter) * 360) / Math.PI;
      a.kamera.updateProjectionMatrix();
      if (a.steuerung.enabled) a.steuerung.update();
      a.himmel.position.copy(a.kamera.position);
      // WebGL zählt von unten
      renderer.setViewport(f.x, H - f.y - f.h, f.b, f.h);
      renderer.setScissor(f.x, H - f.y - f.h, f.b, f.h);
      renderer.render(a.szene, a.kamera);
      for (const { s, a: von } of schilder) {
        if (von !== a) continue;
        v.copy(s.ort).project(a.kamera);
        const px = ((v.x + 1) / 2) * f.b, py = ((1 - v.y) / 2) * f.h;
        // Unter einem Fenster, das darüber liegt, soll kein Schild durchscheinen.
        const verdeckt = felder.some((o, j) => j > i && o && f.x + px > o.x - 30 && f.x + px < o.x + o.b + 30 && f.y + py > o.y && f.y + py < o.y + o.h);
        const da = s.sichtbar && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && !verdeckt;
        s.el.style.display = da ? "" : "none";
        if (!da) continue;
        if (s.gemessen !== s.el.textContent) { s.gemessen = s.el.textContent ?? ""; s.halb = s.el.offsetWidth / 2; }
        // Am Rand rückt das Schild nach innen, statt abgeschnitten zu werden.
        const rand = Math.min((s.halb ?? 0) + 4, f.b / 2);
        s.el.style.transform = `translate(${Math.min(Math.max(px, rand), f.b - rand)}px, ${py}px) translate(-50%, -50%)`;
      }
    }
  };
  const bild = (jetzt: number, immer = false) => {
    const dt = Math.min((jetzt - vor) / 1000, 0.1);
    vor = jetzt;
    if (!immer && jetzt > wachBis) return;
    // Ruckelt es länger, reicht auch die einfache Auflösung.
    if (dt > 0.045 && dichte > 1 && ++lahm > 60) renderer.setPixelRatio((dichte = 1));
    zeichne(dt);
  };

  let id = 0;
  const schleife = (jetzt: number) => { id = requestAnimationFrame(schleife); bild(jetzt); };
  id = requestAnimationFrame(schleife);
  const passe = () => { renderer.setSize(el.clientWidth, el.clientHeight, false); wecke(); };
  const ro = new ResizeObserver(passe);
  ro.observe(el);
  passe();
  // ?takt: Bilder von Hand weiterschalten, wenn der Browser im Hintergrund keine zeichnet
  if (new URLSearchParams(window.location.search).has("takt"))
    (window as unknown as Record<string, unknown>).hpHimmel = { bild: (ms = 16) => bild(vor + ms, true), renderer, ansichten };

  b.entsorge = () => {
    cancelAnimationFrame(id);
    ro.disconnect();
    for (const a of ansichten) { a.steuerung.dispose(); entsorge(a.szene); a.flaeche.remove(); }
    texturen.entsorgen();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
  return b;
}

/**
 * Einen Körper auf einer waagerechten Kreisbahn mit Maus oder Finger ziehen.
 * `wo` nennt seinen Ort in der Szene, `onWinkel` bekommt den Winkel der Bahn
 * (Grad, von oben gesehen gegen den Uhrzeigersinn ab der x-Achse).
 */
export function ziehbar(b: Buehne, a: Ansicht, wo: () => THREE.Vector3, onWinkel: (grad: number) => void) {
  const strahl = new THREE.Raycaster(), ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const treffer = new THREE.Vector3(), p = new THREE.Vector3(), z = new THREE.Vector2();
  const nah = (e: PointerEvent) => {
    const r = a.flaeche.getBoundingClientRect();
    p.copy(wo()).project(a.kamera);
    const x = r.left + ((p.x + 1) / 2) * r.width, y = r.top + ((1 - p.y) / 2) * r.height;
    return Math.hypot(e.clientX - x, e.clientY - y) < (e.pointerType === "touch" ? 44 : 30);
  };
  let zieht = false;
  const runter = (e: PointerEvent) => {
    if (!nah(e)) return;
    zieht = true;
    a.steuerung.enabled = false;
    a.flaeche.setPointerCapture(e.pointerId);
    e.stopPropagation();
  };
  const weiter = (e: PointerEvent) => {
    if (!zieht) { a.flaeche.style.cursor = nah(e) ? "grab" : ""; return; }
    a.flaeche.style.cursor = "grabbing";
    const r = a.flaeche.getBoundingClientRect();
    strahl.setFromCamera(z.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), a.kamera);
    if (strahl.ray.intersectPlane(ebene, treffer)) onWinkel(THREE.MathUtils.radToDeg(Math.atan2(-treffer.z, treffer.x)));
    b.wecke();
  };
  const hoch = () => { if (zieht) { zieht = false; a.steuerung.enabled = true; } };
  // In der Einfangphase: sonst drehte OrbitControls gleichzeitig die Kamera.
  a.flaeche.addEventListener("pointerdown", runter, true);
  a.flaeche.addEventListener("pointermove", weiter);
  a.flaeche.addEventListener("pointerup", hoch);
  a.flaeche.addEventListener("pointercancel", hoch);
}

/** Die Sonne als ferne Leuchte: Richtungslicht plus Glanz am Rand der Bühne. */
export function sonnenlicht(szene: THREE.Scene, richtung: THREE.Vector3, umgebung = 0.1) {
  const licht = new THREE.DirectionalLight(0xfff4e0, 4.6);
  licht.position.copy(richtung);
  szene.add(licht, new THREE.AmbientLight(0x8fa8d8, umgebung));
}

/** Linie aus Punkten; `gestrichelt` in Szeneneinheiten. */
export function linie(punkte: THREE.Vector3[], farbe: number, deckung = 1, gestrichelt = 0): THREE.Line {
  const geo = new THREE.BufferGeometry().setFromPoints(punkte);
  const opt = { color: farbe, transparent: true, opacity: deckung };
  const l = new THREE.Line(geo, gestrichelt
    ? new THREE.LineDashedMaterial({ ...opt, dashSize: gestrichelt, gapSize: gestrichelt * 0.7 }) : new THREE.LineBasicMaterial(opt));
  if (gestrichelt) l.computeLineDistances();
  return l;
}

/** Punkte eines waagerechten Kreises, Winkel wie in der Ekliptik (gegen den Uhrzeigersinn). */
export const kreis = (r: number, n = 128, von = 0, bis = 360): THREE.Vector3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const w = THREE.MathUtils.degToRad(von + ((bis - von) * i) / n);
    return new THREE.Vector3(r * Math.cos(w), 0, -r * Math.sin(w));
  });

/** Sonnenstrahlen als leuchtende Pfeile, die bei x = `von` starten und nach links laufen. */
export function strahlen(von: number, laenge: number, reihen: number[], tiefen: number[]): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd873, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const stab = new THREE.CylinderGeometry(0.02, 0.02, laenge, 6), spitze = new THREE.ConeGeometry(0.09, 0.32, 10);
  for (const y of reihen) for (const z of tiefen) {
    const s = new THREE.Mesh(stab, mat), k = new THREE.Mesh(spitze, mat);
    s.rotation.z = k.rotation.z = Math.PI / 2;
    s.position.set(von - laenge / 2, y, z);
    k.position.set(von - laenge, y, z);
    g.add(s, k);
  }
  return g;
}

/** Nähert `ist` an `soll` an (in etwa einer halben Sekunde). */
export const naehere = (ist: number, soll: number, dt: number) => ist + (soll - ist) * (1 - Math.exp(-dt * 7));
