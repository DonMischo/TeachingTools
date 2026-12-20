/**
 * Das Prisma: Licht wird gebrochen, und jede Farbe anders.
 *
 * Die Brechzahl hängt von der Wellenlänge ab (Dispersion). Gerechnet wird mit der Cauchy-Formel
 * n(λ) = A + B/λ²: Blau und Violett (kurze Wellen) sehen die größere Brechzahl und werden stärker
 * abgelenkt als Rot. An jeder Fläche gilt das Snelliussche Gesetz n₁·sin α = n₂·sin β; ist der
 * Austrittswinkel im Glas zu steil, wird das Licht ganz zurückgeworfen (Totalreflexion).
 */
import type { Punkt } from "../typen";

/** Die Gläser: Cauchy-Konstanten für λ in µm. */
export const GLAESER = [
  { wert: 0, name: "Kronglas", a: 1.5046, b: 0.0042 },
  { wert: 1, name: "Flintglas", a: 1.65, b: 0.0155 },
  { wert: 2, name: "Wasser", a: 1.3199, b: 0.0031 },
] as const;

/** Die Wellenlängen, in die weißes Licht zerlegt wird (nm), von Violett bis Rot. */
export const SPEKTRUM = [420, 463, 507, 550, 593, 637, 680] as const;
/** Die einfarbigen Lichtquellen des Strahlers (Werte der Einstellung »licht« ab 2). */
export const EINFARBIG = [650, 530, 450] as const;
/** Mit dieser Wellenlänge rechnet das Prisma für Licht ohne Farbangabe. */
export const MITTE_NM = 550;

export function brechzahl(glas: number, nm: number): number {
  const g = GLAESER[Math.max(0, Math.min(GLAESER.length - 1, Math.round(glas)))];
  const um = nm / 1000;
  return g.a + g.b / (um * um);
}

/** Die Ecken des Prismas in Teilkoordinaten: Spitze oben, Grundseite unten, Schwerpunkt auf halber Höhe. */
export function prismaEcken(werte: Record<string, number>): [Punkt, Punkt, Punkt] {
  const alpha = werte.winkel ?? Math.PI / 3;
  const l = werte.seite ?? 0.14;
  const hb = l * Math.sin(alpha / 2), h = l * Math.cos(alpha / 2);
  return [{ x: 0, y: h / 2 }, { x: -hb, y: -h / 2 }, { x: hb, y: -h / 2 }];
}

/** Teile aus Glas, an deren Flächen das Licht gebrochen wird. */
export const istGlas = (art: string) => art === "prisma" || art === "glasblock";

/** Die Ecken eines Glasteils (gegen den Uhrzeigersinn) in Teilkoordinaten. */
export function glasEcken(art: string, werte: Record<string, number>): Punkt[] {
  if (art === "glasblock") {
    const b = (werte.dicke ?? 0.12) / 2, h = (werte.hoehe ?? 0.3) / 2;
    return [{ x: -b, y: -h }, { x: b, y: -h }, { x: b, y: h }, { x: -b, y: h }];
  }
  return prismaEcken(werte);
}

/** Breite und Höhe des umschließenden Kastens. */
export function prismaKasten(werte: Record<string, number>): { b: number; h: number } {
  const e = prismaEcken(werte);
  return { b: e[2].x - e[1].x, h: e[0].y - e[1].y };
}

/**
 * Das gebrochene Licht an einer Fläche. `d` ist die Richtung des Strahls, `n` die Normale der Fläche,
 * die dem Strahl entgegenzeigt. `eta` = n₁/n₂. `null` heißt: Totalreflexion.
 */
export function bricht(d: Punkt, n: Punkt, eta: number): Punkt | null {
  const c = -(d.x * n.x + d.y * n.y);
  const k = 1 - eta * eta * (1 - c * c);
  if (k < 0) return null;
  const f = eta * c - Math.sqrt(k);
  return { x: eta * d.x + f * n.x, y: eta * d.y + f * n.y };
}

/** Wie sich die Leistung auf die Beugungsordnungen verteilt: 0., ±1., ±2. Ordnung (Summe 1). */
export const ORDNUNGEN: readonly { k: number; anteil: number }[] = [
  { k: 0, anteil: 0.5 }, { k: 1, anteil: 0.2 }, { k: -1, anteil: 0.2 }, { k: 2, anteil: 0.05 }, { k: -2, anteil: 0.05 },
];

/**
 * Das Beugungsgitter: Gangunterschied benachbarter Spalte k·λ gleich g·(sin θ_k − sin θ_ein), also
 * sin θ_k = sin θ_ein + k·λ/g. `null`, wenn es die Ordnung nicht gibt (sin über 1).
 */
export function gitterWinkel(einfall: number, k: number, nm: number, strichePromm: number): number | null {
  const g = 1e-3 / strichePromm;
  const s = Math.sin(einfall) + (k * nm * 1e-9) / g;
  return Math.abs(s) > 1 ? null : Math.asin(s);
}

/** Die Farbe einer Wellenlänge als 0xRRGGBB (380–750 nm). */
export function wellenlaengeFarbe(nm: number): number {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = (510 - nm) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = (645 - nm) / 65; }
  else { r = 1; }
  const k = (v: number) => Math.round(255 * Math.max(0, Math.min(1, v)));
  return (k(r) << 16) | (k(g) << 8) | k(b);
}
