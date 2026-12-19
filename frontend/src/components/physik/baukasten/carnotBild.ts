/**
 * Das Bild der Carnot-Maschine: links der Zylinder zwischen den beiden Wärmebädern,
 * rechts das p-V-Diagramm. Es wird einmal beschrieben und von zwei Malern gezeichnet,
 * dem 2D-Bühnenbild (Pixi) und der Leinwand am 3D-Gerät (Canvas).
 *
 * Alles in Metern im Koordinatensystem des Teils (x nach rechts, y nach oben, Mitte = 0).
 */
import type { CarnotBild } from "@/lib/physik/kern/carnot";

export interface Strich { fuell?: number; fuellAlpha?: number; strich?: number; breite?: number; alpha?: number }

export interface Maler {
  /** Ein Linienzug (`zu`: geschlossen und gefüllt). Koordinaten in Metern, y nach oben. */
  linie(punkte: [number, number][], o: Strich & { zu?: boolean }): void;
  kreis(x: number, y: number, r: number, o: Strich): void;
}

/** Größe der Zeichenfläche (das Teil) in Metern. */
export const CARNOT_B = 0.5;
export const CARNOT_H = 0.34;

const mische = (a: number, b: number, t: number): number => {
  t = Math.max(0, Math.min(1, t));
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

const ROT = 0xef4444, BLAU = 0x38bdf8, GRUEN = 0x4ade80, GELB = 0xfacc15, HELL = 0xe2e8f0;

/** Zeichnet die Maschine; `c` ist ihr Zustand (oder `undefined` vor dem Start). */
export function zeichneCarnot(m: Maler, c: CarnotBild | undefined) {
  const b = CARNOT_B, h = CARNOT_H;
  const rahmen = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  // Grund.
  m.linie(rahmen(-b / 2, -h / 2, b / 2, h / 2), { zu: true, fuell: 0x0f172a, fuellAlpha: 1, strich: 0x64748b, breite: 0.004 });

  const yu = -0.135, yo = 0.135;
  // Heißes und kaltes Bad: zwei Blöcke an den Seiten des Zylinders, sie leuchten, wenn sie im Kontakt stehen.
  const kontakt = c?.laeuft ? c.kontakt : null;
  m.linie(rahmen(-0.245, yu, -0.205, yo), { zu: true, fuell: mische(0x7f1d1d, ROT, kontakt === "heiss" ? 1 : 0.3), fuellAlpha: 1, strich: HELL, breite: 0.002 });
  m.linie(rahmen(-0.095, yu, -0.055, yo), { zu: true, fuell: mische(0x0c4a6e, BLAU, kontakt === "kalt" ? 1 : 0.3), fuellAlpha: 1, strich: HELL, breite: 0.002 });

  // Der Zylinder: Gas unter dem Kolben, gefärbt nach der Gastemperatur.
  const xl = -0.2, xr = -0.1;
  const tk = c?.kalt ?? 300, th = c?.heiss ?? 500;
  // Der Kolben folgt dem Volumen, logarithmisch: der Hub reicht über mehr als eine Größenordnung.
  const vmin = c ? Math.min(...c.umriss.map(q => q[0])) : 1;
  const f = c ? Math.log(c.V / vmin) / Math.max(1e-9, Math.log(c.vmax / 1.08 / vmin)) : 0;
  const yk = yu + 0.02 + (yo - yu - 0.05) * Math.max(0, Math.min(1, f));
  const farbe = c ? mische(0x1e40af, 0xf97316, (c.T - tk) / Math.max(1, th - tk)) : 0x1e293b;
  m.linie(rahmen(xl, yu, xr, yk), { zu: true, fuell: farbe, fuellAlpha: 0.85 });
  // Wände und Kolben.
  m.linie([[xl, yo], [xl, yu], [xr, yu], [xr, yo]], { strich: HELL, breite: 0.004 });
  m.linie(rahmen(xl + 0.002, yk, xr - 0.002, yk + 0.012), { zu: true, fuell: 0x94a3b8, fuellAlpha: 1, strich: HELL, breite: 0.002 });
  m.linie([[(xl + xr) / 2, yk + 0.012], [(xl + xr) / 2, yo + 0.015]], { strich: 0x94a3b8, breite: 0.006 });
  // Wärmepfeile im Bad: wohin fließt die Wärme? Vorwärts nimmt das Gas sie am heißen Bad auf und gibt sie am kalten ab, rückwärts umgekehrt.
  if (c && kontakt) {
    const hinein = (kontakt === "heiss") === (c.richtung === 1);
    // Der Zylinder liegt rechts vom heißen und links vom kalten Bad.
    const zumZylinder = kontakt === "heiss" ? 1 : -1;
    const dir = hinein ? zumZylinder : -zumZylinder;
    const xm = kontakt === "heiss" ? -0.225 : -0.075;
    for (const y of [-0.06, 0, 0.06]) {
      const a = xm - dir * 0.012, e = xm + dir * 0.012;
      m.linie([[a, y], [e, y]], { strich: GELB, breite: 0.004 });
      m.linie([[e - dir * 0.007, y + 0.006], [e, y], [e - dir * 0.007, y - 0.006]], { strich: GELB, breite: 0.004 });
    }
  }

  // Das p-V-Diagramm.
  const x0 = -0.005, x1 = 0.225, y0 = -0.125, y1 = 0.125;
  const vmax = c?.vmax ?? 1, pmax = c?.pmax ?? 1;
  const X = (V: number) => x0 + (V / vmax) * (x1 - x0), Y = (p: number) => y0 + (p / pmax) * (y1 - y0);
  m.linie([[x0, y1], [x0, y0], [x1, y0]], { strich: HELL, breite: 0.003 });
  m.linie([[x0 - 0.006, y1 - 0.01], [x0, y1], [x0 + 0.006, y1 - 0.01]], { strich: HELL, breite: 0.003 });
  m.linie([[x1 - 0.01, y0 - 0.006], [x1, y0], [x1 - 0.01, y0 + 0.006]], { strich: HELL, breite: 0.003 });
  if (!c) return;
  const umriss = c.umriss.map(([V, p]) => [X(V), Y(p)] as [number, number]);
  // Die Fläche im Diagramm ist die Arbeit: grün beim Motor, gelb bei der Wärmepumpe.
  m.linie(umriss, { zu: true, fuell: c.richtung === 1 ? GRUEN : GELB, fuellAlpha: 0.16 });
  m.linie([...umriss, umriss[0]], { strich: 0x64748b, breite: 0.002, alpha: 0.9 });
  if (c.spurAlt.length > 1) m.linie(c.spurAlt.map(([V, p]) => [X(V), Y(p)] as [number, number]), { strich: HELL, breite: 0.002, alpha: 0.3 });
  if (c.spur.length > 1) m.linie(c.spur.map(([V, p]) => [X(V), Y(p)] as [number, number]), { strich: c.richtung === 1 ? GRUEN : GELB, breite: 0.004 });
  m.kreis(X(c.V), Y(c.p), 0.009, { fuell: mische(0x1e40af, ROT, (c.T - tk) / Math.max(1, th - tk)), fuellAlpha: 1, strich: 0xffffff, breite: 0.002 });
}
