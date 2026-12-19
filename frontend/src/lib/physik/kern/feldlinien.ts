/**
 * Elektrische Feldlinien von Punktladungen.
 *
 * Eine Feldlinie ist die Bahn, die eine kleine positive Probeladung ginge: an
 * jedem Punkt zeigt sie in Richtung von E. Sie beginnt auf einer positiven und
 * endet auf einer negativen Ladung (oder läuft aus dem Bild). Wie viele
 * Linien eine Ladung aussendet, ist reine Zeichnung, aber **das Verhältnis
 * muss stimmen**: doppelte Ladung, doppelt so viele Linien — dann ist die
 * Dichte der Linien ein Maß für die Feldstärke, wie im Schulbuch.
 *
 * Verfolgt wird mit dem Verfahren von Runge-Kutta (vierte Ordnung) auf dem
 * normierten Feld, in Schritten gleicher Länge.
 */
import type { Punkt } from "../typen";
import { feldDerLadungen, type Ladungspunkt } from "./elektrostatik";

export interface Feldlinie {
  punkte: Punkt[];
  /** Auf welcher Ladung sie beginnt (Plus) oder endet; null = läuft aus dem Bild. */
  von: string | null;
  nach: string | null;
}

export interface Grenzen { x0: number; y0: number; x1: number; y1: number }

/** Linien der größten Ladung; alle anderen im Verhältnis ihrer Beträge. */
export const LINIEN_JE_GROESSTER_LADUNG = 16;
const SCHRITT = 0.01;
const MAX_SCHRITTE = 1500;

export function feldlinien(quellen: Ladungspunkt[], grenzen: Grenzen): Feldlinie[] {
  const aktiv = quellen.filter(q => Math.abs(q.q) > 0);
  if (!aktiv.length) return [];
  const qmax = Math.max(...aktiv.map(q => Math.abs(q.q)));
  const plus = aktiv.filter(q => q.q > 0), minus = aktiv.filter(q => q.q < 0);
  const summe = aktiv.reduce((s, q) => s + q.q, 0);

  const aus: Feldlinie[] = [];
  // Von jeder positiven Ladung aus vorwärts.
  for (const q of plus) aus.push(...verfolge(q, 1, aktiv, qmax, grenzen));
  // Überwiegt das Minus, kommen die übrigen Linien von außen: rückwärts von den negativen Ladungen aus.
  // Nur die zählen, die nicht auf einer positiven enden — die sind schon gezeichnet.
  if (summe < 0 || !plus.length) {
    for (const q of minus) aus.push(...verfolge(q, -1, aktiv, qmax, grenzen).filter(l => l.von === null));
  }
  return aus;
}

function verfolge(q: Ladungspunkt, richtung: 1 | -1, alle: Ladungspunkt[], qmax: number, g: Grenzen): Feldlinie[] {
  const n = Math.max(3, Math.round((LINIEN_JE_GROESSTER_LADUNG * Math.abs(q.q)) / qmax));
  const start = Math.max(q.radius, 0.005) * 1.02;
  const linien: Feldlinie[] = [];
  for (let k = 0; k < n; k++) {
    const w = (2 * Math.PI * k) / n + Math.PI / n;
    let p: Punkt = { x: q.pos.x + start * Math.cos(w), y: q.pos.y + start * Math.sin(w) };
    const punkte: Punkt[] = [{ ...p }];
    let ende: string | null = null;
    for (let i = 0; i < MAX_SCHRITTE; i++) {
      const richt = (x: Punkt): Punkt => {
        const e = feldDerLadungen(alle, x);
        const b = Math.hypot(e.x, e.y) || 1;
        return { x: (richtung * e.x) / b, y: (richtung * e.y) / b };
      };
      const k1 = richt(p);
      const k2 = richt({ x: p.x + (SCHRITT / 2) * k1.x, y: p.y + (SCHRITT / 2) * k1.y });
      const k3 = richt({ x: p.x + (SCHRITT / 2) * k2.x, y: p.y + (SCHRITT / 2) * k2.y });
      const k4 = richt({ x: p.x + SCHRITT * k3.x, y: p.y + SCHRITT * k3.y });
      p = {
        x: p.x + (SCHRITT / 6) * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
        y: p.y + (SCHRITT / 6) * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
      };
      punkte.push({ ...p });
      const getroffen = alle.find(s => s.id !== q.id && Math.hypot(p.x - s.pos.x, p.y - s.pos.y) <= Math.max(s.radius, 0.005));
      if (getroffen) { ende = getroffen.id; break; }
      if (p.x < g.x0 || p.x > g.x1 || p.y < g.y0 || p.y > g.y1) break;
    }
    // Vorwärts beginnt die Linie auf q, rückwärts endet sie dort: die Punkte werden dann umgedreht.
    if (richtung === 1) linien.push({ punkte, von: q.id, nach: ende });
    else linien.push({ punkte: punkte.reverse(), von: ende, nach: q.id });
  }
  return linien;
}
