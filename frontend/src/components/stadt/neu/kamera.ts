/**
 * Kamera wie im Aufbauspiel: ziehen oder W/A/S/D verschiebt, rechte Taste oder Q/E dreht, Mausrad zoomt
 * (nah kippt die Kamera flacher). Touch: ein Finger verschiebt, zwei zoomen und drehen.
 * Meldet Zeigen und Klicken in Bildschirmkoordinaten nach außen.
 */
import * as THREE from "three";

export const NAH = 40, FERN = 2200;
const neigung = (d: number) => 0.55 + 0.55 * Math.max(0, Math.min(1, Math.log(d / NAH) / Math.log(FERN / NAH)));

export interface Rig { x: number; z: number; yaw: number; d: number }

export interface Steuerung {
  ziel: Rig;
  /** je Bild: weich nachführen und Kamera stellen; `hoehe` = Gelände unter dem Blickpunkt */
  bild(dt: number, hoehe: (x: number, z: number) => number): void;
  springe(r: Partial<Rig>): void;
  ende(): void;
}

export function steuerung(el: HTMLElement, kamera: THREE.PerspectiveCamera, an: {
  zeigen(x: number, y: number): void;
  klick(x: number, y: number, touch: boolean): void;
  rechtsklick(): void;
  taste(k: string): boolean;
  /** Bodenpunkt unter dem Zeiger (Welt) — zum Hineinzoomen */
  boden(x: number, y: number): THREE.Vector3 | null;
}): Steuerung {
  const rig: Rig = { x: 0, z: 0, yaw: 0.5, d: 420 };
  const ziel: Rig = { ...rig };
  const tasten = new Set<string>();
  const finger = new Map<number, { x: number; y: number }>();
  let griff: { x: number; y: number; knopf: number; weit: number } | null = null;
  let zwei: { abst: number; winkel: number; mx: number; my: number } | null = null;
  const messen = () => {
    const [a, b] = [...finger.values()];
    return { abst: Math.hypot(b.x - a.x, b.y - a.y), winkel: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };
  const schieben = (dx: number, dy: number) => {
    const f = rig.d / 750, s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
    ziel.x -= (dx * c + dy * s) * f;
    ziel.z -= (-dx * s + dy * c) * f;
  };
  const zoomen = (faktor: number) => { ziel.d = Math.max(NAH, Math.min(FERN, ziel.d * faktor)); };

  const druck = (e: PointerEvent) => {
    el.focus();
    try { el.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
    finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (finger.size === 2) { zwei = messen(); if (griff) griff.weit = 99; return; }
    griff = { x: e.clientX, y: e.clientY, knopf: e.button, weit: 0 };
  };
  const zug = (e: PointerEvent) => {
    if (finger.has(e.pointerId)) finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (finger.size >= 2 && zwei) {
      const n = messen();
      zoomen(zwei.abst / Math.max(1, n.abst));
      ziel.yaw -= Math.atan2(Math.sin(n.winkel - zwei.winkel), Math.cos(n.winkel - zwei.winkel));
      schieben(n.mx - zwei.mx, n.my - zwei.my);
      zwei = n;
      return;
    }
    if (griff) {
      const dx = e.clientX - griff.x, dy = e.clientY - griff.y;
      griff.weit += Math.abs(dx) + Math.abs(dy);
      griff.x = e.clientX; griff.y = e.clientY;
      if (griff.knopf === 2 || griff.knopf === 1) ziel.yaw -= dx * 0.006;
      else if (griff.weit > 5) schieben(dx, dy);
      return;
    }
    an.zeigen(e.clientX, e.clientY);
  };
  const los = (e: PointerEvent) => {
    finger.delete(e.pointerId);
    if (finger.size < 2) zwei = null;
    const g = griff;
    if (!finger.size) griff = null;
    if (!g || g.weit > 5 || finger.size) return;
    if (g.knopf === 2) an.rechtsklick();
    else if (g.knopf === 0) an.klick(e.clientX, e.clientY, e.pointerType === "touch");
  };
  const rad = (e: WheelEvent) => {
    e.preventDefault();
    const alt = ziel.d;
    zoomen(e.deltaY > 0 ? 1.18 : 1 / 1.18);
    const p = ziel.d < alt ? an.boden(e.clientX, e.clientY) : null;
    if (p) { const f = 1 - ziel.d / alt; ziel.x += (p.x - ziel.x) * f; ziel.z += (p.z - ziel.z) * f; }
  };
  const runter = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (an.taste(k)) { e.preventDefault(); return; }
    if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright", "+", "-"].includes(k)) { e.preventDefault(); tasten.add(k); }
  };
  const hoch = (e: KeyboardEvent) => tasten.delete(e.key.toLowerCase());
  const menue = (e: Event) => e.preventDefault();
  const leeren = () => tasten.clear();
  el.addEventListener("pointerdown", druck);
  el.addEventListener("pointermove", zug);
  el.addEventListener("pointerup", los);
  el.addEventListener("pointercancel", los);
  el.addEventListener("wheel", rad, { passive: false });
  el.addEventListener("keydown", runter);
  el.addEventListener("keyup", hoch);
  el.addEventListener("blur", leeren);
  el.addEventListener("contextmenu", menue);

  return {
    ziel,
    bild(dt, hoehe) {
      const v = dt * rig.d * 0.9;
      const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
      const vor = (tasten.has("w") || tasten.has("arrowup") ? 1 : 0) - (tasten.has("s") || tasten.has("arrowdown") ? 1 : 0);
      const seit = (tasten.has("d") || tasten.has("arrowright") ? 1 : 0) - (tasten.has("a") || tasten.has("arrowleft") ? 1 : 0);
      ziel.x += (-s * vor + c * seit) * v;
      ziel.z += (-c * vor - s * seit) * v;
      if (tasten.has("q")) ziel.yaw += dt * 1.6;
      if (tasten.has("e")) ziel.yaw -= dt * 1.6;
      if (tasten.has("+")) zoomen(1 - dt);
      if (tasten.has("-")) zoomen(1 + dt);
      const f = Math.min(1, dt * 12);
      rig.x += (ziel.x - rig.x) * f; rig.z += (ziel.z - rig.z) * f;
      rig.yaw += (ziel.yaw - rig.yaw) * f; rig.d += (ziel.d - rig.d) * f;
      const n = neigung(rig.d), y = hoehe(rig.x, rig.z);
      kamera.position.set(rig.x + Math.sin(rig.yaw) * Math.cos(n) * rig.d, y + Math.sin(n) * rig.d, rig.z + Math.cos(rig.yaw) * Math.cos(n) * rig.d);
      kamera.lookAt(rig.x, y, rig.z);
    },
    springe(r) { Object.assign(ziel, r); Object.assign(rig, r); },
    ende() {
      el.removeEventListener("pointerdown", druck);
      el.removeEventListener("pointermove", zug);
      el.removeEventListener("pointerup", los);
      el.removeEventListener("pointercancel", los);
      el.removeEventListener("wheel", rad);
      el.removeEventListener("keydown", runter);
      el.removeEventListener("keyup", hoch);
      el.removeEventListener("blur", leeren);
      el.removeEventListener("contextmenu", menue);
    },
  };
}
