/** Knochen unter dem Mikroskop: ein Block dichter Knochen mit Säulchen; darüber der Umbau eines Säulchens. */
import { band, klemme, Maler, setze, straehnen, T, zellen, zufall, Z } from "../auge/formen";
import { rundung } from "../ohr/formenOhr";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { KANAL, umbau } from "./last";

/** Block: u = quer (außen links, innen rechts), w = Tiefe nach hinten. Die Deckfläche läuft schräg nach hinten. */
const X0 = 8, Y0 = 106, BREIT = 262, TIEF = 100, SX = 0.46, SY = 0.86, HOCH = 138;
/** Säulchen: [u, w, Radius] */
const SAEULEN = [[60, 26, 25], [63, 74, 23], [108, 53, 27], [152, 23, 24], [158, 77, 23], [197, 47, 23]];
/** Hier wird umgebaut: quer über drei alte Säulchen. */
export const NEU = { u: 130, w: 36, r: 25 };

/** Ein Säulchen von oben: Ringe um den Kanal, Knochenzellen als dunkle Linsen, haarfeine Kanälchen. */
function saeule(u: number, w: number, d: number, r: number, saat: number, alt = 0): { teil: string; stoff: Rampenname; h: number } {
  const winkel = Math.atan2(w, u), ring = d / 5.2;
  const nr = Math.floor(ring), im = ring - nr;
  if (d > r - 1.1) return { teil: "osteon", stoff: "knochen", h: 0.12 };
  if (d < r * KANAL + 1.6) {
    if (d > r * KANAL) return { teil: "canalis-centralis", stoff: "knochen", h: 0.22 };
    if ((u + 1.7) ** 2 + (w + 0.4) ** 2 < 4.4) return { teil: "canalis-centralis", stoff: "arterie", h: 0.65 };
    if ((u - 1.9) ** 2 + (w + 0.6) ** 2 < 4) return { teil: "canalis-centralis", stoff: "vene", h: 0.65 };
    if (u ** 2 + (w - 2.4) ** 2 < 2.2) return { teil: "canalis-centralis", stoff: "nerv", h: 0.8 };
    return { teil: "canalis-centralis", stoff: "herz", h: 0.05 };
  }
  // Zellen sitzen auf jeder Ringgrenze
  const bogen = winkel * d, teile = bogen / 11 + zufall(nr, saat) * 5;
  const zelle = nr >= 1 && Math.abs(im - 0.12) < 0.3 && Math.abs(teile - Math.floor(teile) - 0.5) < 0.2 && zufall(Math.floor(teile), nr + saat) < 0.8;
  if (zelle) return { teil: "osteocytus", stoff: "knochen", h: 0.06 };
  const haar = Math.abs(((winkel * 13 + zufall(saat, 3)) % 1 + 1) % 1 - 0.5) < 0.06 * (12 / d);
  const licht = (-0.5 * u - 0.6 * w) / (d || 1);
  const h = 0.6 + (nr % 2 ? 0.1 : -0.05) + (im < 0.24 ? -0.22 : 0) + (haar ? -0.2 : 0) + 0.07 * licht - alt;
  return { teil: "lamella-ossea", stoff: "knochen", h };
}

function deck(x: number, y: number) {
  const w = (Y0 - y) / SY;
  return { u: x - X0 - w * SX, w };
}

export function zeichneFein(): PixelBild {
  const m = new Maler(320, 260, 1, 0, 0);
  const quer = [
    band([[8, 150, 2.6], [24, 154, 2.6], [46, 165, 2.4], [70, 169, 2.4]]), band([[70, 207, 2.3], [100, 197, 2.3], [120, 190, 2.3]]),
    band([[120, 140, 2.2], [142, 147, 2.2], [160, 160, 2.2]]), band([[160, 216, 2.2], [182, 204, 2.2], [205, 196, 2.2]]), band([[8, 224, 2.4], [30, 218, 2.3], [70, 222, 2.2]]),
  ];
  /** Längskanäle in der vorderen Fläche: die Säulchen, die vorn liegen. */
  const laengs = [[X0 + 62, 26], [X0 + 112, 24], [X0 + 154, 25], [X0 + 197, 22]];
  const spongiosa = (x: number, y: number, dunkel: number) => {
    const wx = x + 2 * Math.sin(y * 0.17), wy = y + 2 * Math.sin(x * 0.19);
    zellen(wx, wy * 0.85, 17);
    if (Z.d2 - Z.d1 < 4) {
      const zelle = zufall(x >> 2, y >> 1) < 0.06;
      return setze("substantia-spongiosa", "knochen", zelle ? 0.1 : 0.62 + 0.02 * (Z.dx + Z.dy) + (Z.d2 - Z.d1 < 1.2 ? 0.14 : 0) - dunkel, 3);
    }
    return setze("medulla-ossium-rubra", "herz", 0.34 - 0.02 * (Z.dx + Z.dy) + 0.2 * (zufall(x | 0, y | 0) - 0.4) - dunkel, 1);
  };

  m.male((x, y) => {
    // Deckfläche (quer geschnitten)
    if (y < Y0) {
      const { u, w } = deck(x, y);
      if (w <= TIEF && u >= 0 && u <= BREIT) {
        if (u < 9) return setze("periosteum", "sehne", 0.55 + 0.3 * straehnen(w, u, 2, 9, 3) + (u < 2 ? 0.3 : 0), 4);
        if (u > 217 + 5 * Math.sin(w / 9)) return spongiosa(u + 7, w, 0);
        if (u < 35) {
          // äußere Ringlamellen: parallel zur Oberfläche
          const bahn = (u - 9) / 5.2, zelle = Math.abs((bahn % 1) - 0.5) < 0.2 && zufall(Math.floor(w / 6), Math.floor(bahn)) < 0.3 && Math.abs((w % 6) - 3) < 2;
          if (zelle) return setze("osteocytus", "knochen", 0.08, 3);
          return setze("lamella-ossea", "knochen", 0.66 + (Math.floor(bahn) % 2 ? 0.12 : -0.04) + (bahn % 1 < 0.22 ? -0.24 : 0), 3);
        }
        for (let i = 0; i < SAEULEN.length; i++) {
          const [su, sw, r] = SAEULEN[i], du = u - su, dw = w - sw, d = Math.sqrt(du * du + dw * dw);
          if (d > r) continue;
          const p = saeule(du, dw, d, r, i + 2, i % 2 ? 0.06 : 0);
          return setze(p.teil, p.stoff, p.h, 3);
        }
        // Reste alter Säulchen dazwischen
        zellen(u, w, 24);
        const rest = Math.hypot(Z.dx + 9, Z.dy + 7) / 4.6;
        if (rest % 1 < 0.2) return setze("lamella-ossea", "knochen", 0.3, 3);
        return setze("lamella-ossea", "knochen", zufall(x >> 1, y) < 0.05 ? 0.15 : 0.42 + 0.16 * Z.h, 3);
      }
    }
    // vordere Fläche (längs geschnitten)
    const u = x - X0, tief = y - Y0;
    if (u >= 0 && u <= BREIT && tief >= 0) {
      const unten = HOCH + 2 * Math.sin(u / 11) + 1.5 * Math.sin(u / 4);
      if (tief > unten) return false;
      if (u < 9) return setze("periosteum", "sehne", 0.45 + 0.35 * straehnen(y, u, 2, 14, 5) + (u < 2 ? 0.3 : 0), 4);
      for (const q of quer) if (q(x, y)) return Math.abs(T.v) < 0.38 ? setze("canalis-perforans", "arterie", 0.55, 4) : setze("canalis-perforans", "herz", 0.08 + 0.1 * rundung(), 4);
      if (u > 217 + 5 * Math.sin(y / 8)) return spongiosa(x, y, 0.08);
      const rand = tief < 2 ? 0.24 : 0;
      for (const [kx, r] of laengs) {
        const d = x - kx - 1.2 * Math.sin(y / 23 + kx), a = Math.abs(d);
        if (a > r) continue;
        if (a < 5.2) {
          if (a > 4) return setze("canalis-centralis", "knochen", 0.18, 3);
          const strang: [number, Rampenname][] = [[-2.3, "arterie"], [0.2, "vene"], [2.6, "nerv"]];
          for (const [wo, stoff] of strang) if (Math.abs(d - wo) < 1.1) return setze("canalis-centralis", stoff, stoff === "nerv" ? 0.75 : 0.62 - (d - wo) * 0.15, 3);
          return setze("canalis-centralis", "herz", 0.05, 3);
        }
        const bahn = (a - 5.2) / 5, lage = y / 12 + zufall(Math.floor(bahn) + (d > 0 ? 9 : 0), kx) * 7;
        if (a > r - 1.2) return setze("osteon", "knochen", 0.14, 3);
        if (Math.abs((bahn % 1) - 0.55) < 0.24 && Math.abs((lage % 1) - 0.5) < 0.22) return setze("osteocytus", "knochen", 0.08, 3);
        return setze("lamella-ossea", "knochen", rand + 0.52 + (Math.floor(bahn) % 2 ? 0.1 : -0.06) + (bahn % 1 < 0.22 ? -0.2 : 0) - d * 0.003 + 0.1 * straehnen(y, x, 1, 9, 2), 3);
      }
      const streif = u < 36 ? (u - 9) / 5.2 : (u + 2 * Math.sin(y / 17)) / 6;
      if (Math.abs((streif % 1) - 0.55) < 0.2 && zufall(Math.floor(y / 7), Math.floor(streif)) < 0.22) return setze("osteocytus", "knochen", 0.08, 3);
      return setze("lamella-ossea", "knochen", rand + 0.46 + (Math.floor(streif) % 2 ? 0.1 : -0.04) + (streif % 1 < 0.2 ? -0.18 : 0) + 0.14 * straehnen(y, x, 1.4, 13, 7), 3);
    }
    // rechte Seite, nach hinten
    const w = (x - X0 - BREIT) / SX;
    if (w > 0 && w <= TIEF) {
      const t = y - (Y0 - w * SY);
      return t >= 0 && t <= HOCH && spongiosa(x, t, 0.2);
    }
    return false;
  });
  return m.fertig([], ["substantia-spongiosa", "medulla-ossium-rubra", "lamella-ossea", "osteocytus", "canalis-centralis"]);
}

/** Legt den Umbau (Regler 0 … 100) über den Block: erst der Tunnel der Abbauzellen, dann neue Ringe von außen nach innen. */
export function mitUmbau(bild: PixelBild, regler: number): PixelBild {
  if (regler <= 0) return bild;
  const { bauen, loch } = umbau(regler);
  const farben = bild.farben.slice(), ids = bild.ids.slice(), teile = [...bild.teile];
  const nummer = (teil: string) => {
    const i = teile.findIndex(t => t.teil === teil);
    return i >= 0 ? i + 1 : teile.push({ teil });
  };
  const punkt = (x: number, y: number, teil: string, stoff: Rampenname, h: number) => {
    x = Math.round(x); y = Math.round(y);
    if (y >= Y0 || y < 0 || x < 0 || x >= bild.breite) return;
    ids[y * bild.breite + x] = nummer(teil);
    tupfe(farben, y * bild.breite + x, stoff, Math.max(0, Math.min(5, Math.round(1 + klemme(h) * 4))));
  };
  const R = NEU.r, rand = (a: number) => Math.sin(a * 9) * 1.3 + Math.sin(a * 4 + 1) * 1.1;
  for (let y = 0; y < Y0; y++) for (let x = 0; x < bild.breite; x++) {
    const { u, w } = deck(x + 0.5, y + 0.5), du = u - NEU.u, dw = w - NEU.w, d = Math.sqrt(du * du + dw * dw);
    if (d > R + 3 || w > TIEF) continue;
    const a = Math.atan2(dw, du), aussen = bauen ? R : R * loch + rand(a) * Math.min(1, loch * 3);
    if (d > aussen) continue;
    const innen = bauen ? R * loch : aussen;
    if (bauen && d >= innen) {
      // neuer Knochen: frisch und heller als der alte
      const p = saeule(du, dw, d, R, 31);
      if (p.teil !== "canalis-centralis") punkt(x, y, p.teil, p.stoff, p.h + (p.h > 0.3 ? 0.14 : 0));
    } else if (bauen && loch <= KANAL) {
      const p = saeule(du, dw, d, R, 31);
      punkt(x, y, p.teil, p.stoff, p.h);
    } else {
      // Höhle: am hinteren Rand sieht man die Wand, darunter wird es dunkel
      const wand = d > innen - 4.5 && dw > 0;
      punkt(x, y, "cavitas-medullaris", wand ? "knochen" : "herz", wand ? 0.2 : d > innen - 2 ? 0.2 : 0.02 + 0.1 * zufall(x, y));
      if (!bauen && d > innen - 1.3) punkt(x, y, "osteon", "knochen", 0.05);
    }
  }
  const zelle = (u: number, w: number, rx: number, ry: number, teil: string, stoff: Rampenname, kerne: [number, number][]) => {
    const cx = X0 + u + w * SX, cy = Y0 - w * SY;
    for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 1; x <= rx + 1; x++) {
      const q = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2) + 0.07 * Math.sin(Math.atan2(y, x) * 6) * (rx > 5 ? 1 : 0);
      if (q > 1.2) continue;
      const kern = kerne.some(([kx, ky]) => (x - kx) ** 2 + (y - ky) ** 2 <= (rx > 5 ? 3 : 1));
      punkt(cx + x, cy + y, teil, q > 0.92 ? "pupille" : kern ? "kern" : stoff, q > 0.92 ? 0.1 : kern ? 0.2 : 0.75 - (x + y) * 0.04);
    }
  };
  const platz = (a: number, d: number): [number, number] => [NEU.u + Math.cos(a) * d, NEU.w + Math.sin(a) * d];
  if (!bauen && loch > 0.04) {
    // große Abbauzellen mit mehreren Kernen an der Wand des Tunnels
    for (const [i, a] of [0.5, 2.6, 4.4].entries()) {
      if (i > 0 && loch < 0.25 * i) continue;
      zelle(...platz(a, Math.max(0, R * loch - 6)), 8, 6, "osteoclastus", "bindehaut", [[-4, -1], [1, -2], [4, 2], [-1, 2]]);
    }
  } else if (bauen && loch > KANAL) {
    // eine Reihe kleiner Aufbauzellen an der Innenwand
    const n = Math.max(5, Math.round(R * loch * 0.9));
    for (let i = 0; i < n; i++) zelle(...platz((i / n) * 2 * Math.PI, R * loch - 2.6), 3, 3, "osteoblastus", "lymphe", [[0, 0]]);
  }
  return { ...bild, ids, teile, farben };
}
