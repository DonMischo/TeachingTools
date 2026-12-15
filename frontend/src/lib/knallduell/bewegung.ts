/**
 * Knall-Duell: Bewegung wie im klassischen Vorbild des Genres — stufenlos in
 * Spuren, mit Ecken-Hilfe. Spiegel von `bewege` in api/knallduell_spiel.py:
 * das Gerät rechnet die eigene Figur damit vorweg, der Server prüft dieselbe
 * Regel. Koordinaten in Feldern, Feldmitte = ganze Zahl.
 */
import type { DuellStand, Richtung } from "./typen";

export const EPS = 1e-6;
export const RICHTUNGEN: Record<Richtung, [number, number]> = { o: [0, -1], u: [0, 1], l: [-1, 0], r: [1, 0] };

/** Feld unter einer Koordinate (0,5 rundet auf, wie `rund` auf dem Server). */
export const rund = (v: number) => Math.floor(v + 0.5);

export const ueberlappt = (x: number, y: number, cx: number, cy: number) =>
  Math.abs(x - cx) < 1 - EPS && Math.abs(y - cy) < 1 - EPS;

/** blockiert(feldX, feldY, figurX, figurY) */
export type Blockiert = (cx: number, cy: number, fx: number, fy: number) => boolean;

/** Mauern, Kisten und Knaller aus einem Duellstand; auf einem Knaller darf man stehen bleiben und herunter. */
export function blockiertAus(stand: Pick<DuellStand, "feld" | "knaller">): Blockiert {
  const knaller = new Set(stand.knaller.map(k => `${k[0]},${k[1]}`));
  return (cx, cy, fx, fy) => {
    const c = stand.feld[cy]?.[cx];
    if (c !== ".") return true;
    return knaller.has(`${cx},${cy}`) && !ueberlappt(fx, fy, cx, cy);
  };
}

export function teilschritt(x: number, y: number, dx: number, dy: number, s: number, blockiert: Blockiert): [number, number] {
  const quer = dx !== 0;
  const l = quer ? x : y, q = quer ? y : x, dl = quer ? dx : dy;
  const frei = (cl: number, cq: number) => !(quer ? blockiert(cl, cq, x, y) : blockiert(cq, cl, x, y));
  const zurueck = (l2: number, q2: number): [number, number] => (quer ? [l2, q2] : [q2, l2]);

  const cq = rund(q);
  const versatz = q - cq;
  if (Math.abs(versatz) > EPS) {
    // Quer nicht in der Spur: erst hineinrutschen (nähere Spur, sonst die andere)
    const cl = rund(l);
    let ziel: number | null = null;
    if (frei(cl + dl, cq)) ziel = cq;
    else {
      const andere = cq + (versatz > 0 ? 1 : -1);
      if (frei(cl + dl, andere) && frei(cl, andere)) ziel = andere;
    }
    if (ziel == null) return [x, y];
    const m = Math.abs(ziel - q);
    if (m >= s - EPS) return zurueck(l, q + (ziel > q ? s : -s));
    const [x2, y2] = zurueck(l, ziel);
    return teilschritt(x2, y2, dx, dy, s - m, blockiert);
  }
  const naechste = dl > 0 ? Math.floor(l + EPS) + 1 : Math.ceil(l - EPS) - 1;
  if (!frei(naechste, cq)) return [x, y];
  const neu = dl > 0 ? Math.min(l + s, naechste) : Math.max(l - s, naechste);
  return zurueck(neu, cq);
}

export function bewege(x: number, y: number, r: Richtung, d: number, blockiert: Blockiert): [number, number] {
  const [dx, dy] = RICHTUNGEN[r];
  while (d > EPS) {
    const s = Math.min(d, 0.25);
    d -= s;
    const [nx, ny] = teilschritt(x, y, dx, dy, s, blockiert);
    if (Math.abs(nx - x) < EPS && Math.abs(ny - y) < EPS) break;
    x = nx; y = ny;
  }
  return [x, y];
}

/**
 * Mehrere Richtungen gehalten (z. B. links + oben): die zuletzt gedrückte,
 * wenn sie gerade weiterkommt, sonst die davor. So läuft die Figur links
 * weiter und biegt an der nächsten Lücke nach oben ab — wie im Vorbild.
 */
export function laufe(x: number, y: number, gehalten: Richtung[], d: number, blockiert: Blockiert): [number, number] {
  for (let i = gehalten.length - 1; i >= 0; i--) {
    const [nx, ny] = bewege(x, y, gehalten[i], d, blockiert);
    if (Math.abs(nx - x) > EPS || Math.abs(ny - y) > EPS) return [nx, ny];
  }
  return [x, y];
}
