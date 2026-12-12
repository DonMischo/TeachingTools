/**
 * 3D-Modelle des Bergdorfs in Japan (Region village_japan), im Browser aus einfachen Körpern gebaut wie die Handwerkshäuser
 * (handwerk3d.ts): Minka (Bauernhaus), Schrein, Teehaus, Pagode, dazu Torii und Steinlaterne. Namen »jp_<modell>_<teil>«.
 * Maße in Feldern, Mitte im Grundriss, Tür nach +z. Das Dach bekommt seine Farbe vom Spiel (Schiefer, Blau oder Reet), alles andere trägt seine.
 */
import type * as THREE from "three";
import { Bauer } from "./handwerk3d";

const HOLZ = 0x5a3a28, HOLZ_HELL = 0x8a5e3e, KALK = 0xefe8d4, PAPIER = 0xf4efdc, ROT = 0xb8302a, ROT_DUNKEL = 0x7a1e1a, STEIN = 0x8e909c, STEIN_HELL = 0xb4b6c0, SCHWARZ = 0x22262f;

/** Minka: breites Bauernhaus auf Steinsockel, Lehmwände mit dunklen Pfosten, Schiebetüren aus Papier, Veranda, Walmdach */
function minka(b = 4.6, t = 3): Bauer {
  const h = new Bauer(), wand = 1.5;
  h.box("ding", b + 0.3, 0.22, t + 0.3, 0, 0.11, 0, STEIN);
  h.box("wand", b, wand, t, 0, 0.22 + wand / 2, 0, KALK);
  // Pfosten und Balken an der Vorderseite
  const n = Math.round(b);
  for (let i = 0; i <= n; i++) h.box("ding", 0.12, wand, 0.14, -b / 2 + (i * b) / n, 0.22 + wand / 2, t / 2 + 0.02, HOLZ);
  h.box("ding", b + 0.1, 0.14, 0.16, 0, 0.22 + wand - 0.07, t / 2 + 0.02, HOLZ);
  // Schiebetüren (Papier, leuchten ein wenig) und Wand mit Kreuzstreben abwechselnd
  for (let i = 0; i < n; i++) {
    const x = -b / 2 + ((i + 0.5) * b) / n;
    if ((i + Math.floor(n / 2)) % 2 === 0) h.box("licht", b / n - 0.22, wand - 0.4, 0.05, x, 0.22 + wand / 2 - 0.05, t / 2 + 0.04, PAPIER);
  }
  // Veranda (Engawa)
  h.box("ding", b + 0.2, 0.1, 0.55, 0, 0.3, t / 2 + 0.3, HOLZ_HELL);
  h.walmdach(b, t, 1.35, 0, 0.22 + wand, 0, 0xffffff, 0.55, 0.16);
  return h;
}

/** Schrein: Steinsockel mit Treppe, rote Pfosten, weiße Wand, dunkles Walmdach, Seil über dem Eingang */
function schrein(b = 4.6, t = 3): Bauer {
  const h = new Bauer(), wand = 1.8;
  h.box("ding", b + 0.5, 0.4, t + 0.5, 0, 0.2, 0, STEIN_HELL);
  for (let i = 0; i < 3; i++) h.box("ding", 1.6 + i * 0.3, 0.13, 0.28, 0, 0.07 + i * 0.13, t / 2 + 0.45 + (2 - i) * 0.0 + (2 - i) * 0.28, STEIN);
  h.box("wand", b, wand, t, 0, 0.4 + wand / 2, 0, KALK);
  const n = Math.max(3, Math.round(b));
  for (let i = 0; i <= n; i++) h.zyl("ding", 0.09, 0.09, wand, -b / 2 + (i * b) / n, 0.4, t / 2 + 0.05, ROT, 10);
  h.box("ding", b + 0.2, 0.18, 0.2, 0, 0.4 + wand - 0.09, t / 2 + 0.05, ROT).box("ding", b + 0.2, 0.1, 0.2, 0, 0.4 + wand - 0.45, t / 2 + 0.05, ROT_DUNKEL);
  h.box("ding", b / n - 0.25, wand - 0.7, 0.05, 0, 0.4 + (wand - 0.7) / 2, t / 2 + 0.06, 0x2a1a1a);
  h.box("tuch", b / n, 0.06, 0.06, 0, 0.4 + wand - 0.7, t / 2 + 0.16, 0xe8d8a0);
  h.walmdach(b, t, 1.5, 0, 0.4 + wand, 0, 0xffffff, 0.65, 0.2);
  return h;
}

/** Teehaus: offener Holzpavillon auf Pfählen mit Reetdach und Laterne */
function teehaus(b = 3.6, t = 2.6): Bauer {
  const h = new Bauer(), pf = 0.35, hoehe = 1.3;
  h.box("ding", b, 0.1, t, 0, pf, 0, HOLZ_HELL);
  for (const x of [-b / 2 + 0.15, b / 2 - 0.15]) for (const z of [-t / 2 + 0.15, t / 2 - 0.15]) h.box("ding", 0.14, pf, 0.14, x, pf / 2, z, HOLZ);
  h.box("ding", b - 0.4, 0.03, t - 0.4, 0, pf + 0.07, 0, 0xd8c88a);
  for (const x of [-b / 2 + 0.12, 0, b / 2 - 0.12]) for (const z of [-t / 2 + 0.12, t / 2 - 0.12]) h.box("ding", 0.12, hoehe, 0.12, x, pf + 0.05 + hoehe / 2, z, HOLZ);
  h.box("ding", 0.7, 0.18, 0.5, -b / 4, pf + 0.2, 0, HOLZ_HELL);
  h.walmdach(b, t, 1.2, 0, pf + 0.05 + hoehe, 0, 0xffffff, 0.5, 0.14);
  h.box("licht", 0.2, 0.28, 0.2, b / 2 - 0.1, pf + hoehe - 0.3, t / 2 + 0.2, 0xe0584a);
  return h;
}

/** Pagode: fünf Stockwerke, jedes schmaler, rote Pfosten, weit ausladende Dächer, Spitze mit Ringen */
function pagode(b = 2.7): Bauer {
  const h = new Bauer(), sockel = 0.3;
  h.box("ding", b + 0.8, sockel, b + 0.8, 0, sockel / 2, 0, STEIN_HELL);
  let y = sockel;
  for (let e = 0; e < 5; e++) {
    const w = b * (1 - 0.13 * e), wh = 0.62;
    h.box("wand", w, wh, w, 0, y + wh / 2, 0, KALK);
    for (const x of [-w / 2, w / 2]) for (const z of [-w / 2, w / 2]) h.box("ding", 0.1, wh, 0.1, x, y + wh / 2, z, ROT);
    h.box("ding", w * 0.2, wh * 0.6, 0.04, 0, y + wh * 0.38, w / 2 + 0.01, 0x2a1a1a);
    h.walmdach(w, w, 0.4, 0, y + wh, 0, 0xffffff, 0.5 - e * 0.03, 0.12);
    y += wh + 0.32;
  }
  h.zyl("ding", 0.04, 0.05, 1.0, 0, y - 0.18, 0, STEIN);
  for (let i = 0; i < 5; i++) h.zyl("ding", 0.14 - i * 0.015, 0.14 - i * 0.015, 0.05, 0, y - 0.05 + i * 0.16, 0, 0xe8c850, 12);
  return h;
}

/** Torii: zwei rote Pfosten, oben der gebogene Querbalken mit schwarzer Kappe, darunter ein zweiter Balken (3 Felder breit) */
function torii(): Bauer {
  const h = new Bauer(), breit = 2.4, hoch = 2.6;
  for (const x of [-breit / 2, breit / 2]) { h.zyl("ding", 0.11, 0.13, hoch, x, 0, 0, ROT, 12); h.box("ding", 0.3, 0.12, 0.3, x, 0.06, 0, SCHWARZ); }
  h.box("ding", breit + 0.2, 0.14, 0.18, 0, hoch - 0.7, 0, ROT);
  h.box("ding", breit + 0.9, 0.2, 0.3, 0, hoch + 0.1, 0, ROT);
  h.box("ding", breit + 1.1, 0.12, 0.34, 0, hoch + 0.26, 0, SCHWARZ);
  h.box("ding", breit + 0.6, 0.1, 0.34, -0.0, hoch + 0.34, 0, SCHWARZ, 0, 0);
  h.box("ding", 0.35, 0.5, 0.1, 0, hoch - 0.36, 0, SCHWARZ);
  return h;
}

/** Steinlaterne (Tōrō): Sockel, Schaft, Lichtkammer, Hut mit Knauf */
function laterne(): Bauer {
  const h = new Bauer();
  h.box("ding", 0.34, 0.1, 0.34, 0, 0.05, 0, STEIN).zyl("ding", 0.07, 0.09, 0.45, 0, 0.1, 0, STEIN_HELL, 8).box("ding", 0.34, 0.08, 0.34, 0, 0.55, 0, STEIN);
  h.box("licht", 0.2, 0.2, 0.2, 0, 0.67, 0, 0xffd86a);
  h.kegel(0.3, 0.2, 0, 0.8, 0, 0xffffff, 4);
  h.box("ding", 0.07, 0.07, 0.07, 0, 1.0, 0, STEIN_HELL);
  return h;
}

/** Alle Modelle des Dorfs als Teile für den Bausatz: Name → Geometrie (»jp_minka_wand« …) */
export function japanTeile(): Map<string, THREE.BufferGeometry> {
  const m = new Map<string, THREE.BufferGeometry>();
  for (const [name, bau] of [["jp_minka", () => minka()], ["jp_minka4", () => minka(3.6, 2.6)], ["jp_schrein", () => schrein()], ["jp_schrein4", () => schrein(3.6, 2.4)],
    ["jp_teehaus", () => teehaus()], ["jp_pagode", () => pagode()], ["jp_torii", () => torii()], ["jp_laterne", () => laterne()]] as const) {
    for (const [n, g] of bau().teile(name)) m.set(n, g);
  }
  return m;
}
