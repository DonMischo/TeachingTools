/**
 * Wassermodell des Stromkreises: zwei gleich hohe Fässer, im linken eine
 * Schiffschraube (Quelle), weite Rohre (Leiter), Ventile als Engstellen
 * (Widerstände), im rechten Fass eine Turbine, die einen Bohrer antreibt
 * (Verbraucher), Rückrohr zurück zum ersten Fass.
 *
 * Die Fässer stehen gleich hoch: Ohne Schraube herrscht Gleichgewicht, nichts
 * fließt. Den Druckunterschied macht allein die Schraube — wie die Batterie die
 * Spannung. (Ein Höhenunterschied wäre selbst schon eine Last.)
 *
 * Gerechnet wird elektrisch, gezeigt wird beides. Maßstab der Analogie:
 * 0,1 bar Druck ≙ 1 V, 1 L/s Durchfluss ≙ 1 A, Druckverlust ≙ Spannungsfall.
 */

export type Aufbau = "einzeln" | "reihe" | "parallel";

export interface WasserEinstellung {
  aufbau: Aufbau;
  /** Druck, den die Schiffschraube erzeugt (in 0,1 bar) ≙ Spannung U in V. 0 = Schraube steht. */
  antrieb: number;
  /** Engstellen in Ω (Ventil 2 nur bei Reihe/Parallel). */
  ventil1: number;
  ventil2: number;
  /** Turbine mit Bohrer im zweiten Fass (Verbraucher) in Ω. */
  bohrer: number;
  /** Rohrdicke 1 (dünn) … 4 (dick). */
  rohr: number;
  /** Rückrohr offen (Kreis geschlossen) oder abgesperrt. */
  geschlossen: boolean;
}

/** Relative Länge der Leitungsstücke: Zuleitung, Ableitung, Rückrohr. */
export const LAENGEN = { zu: 1, ab: 1, rueck: 2 } as const;

/** Widerstand eines Leitungsstücks: R = ρ·l/A, mit A ∝ d². */
export function leitungsWiderstand(rohr: number, laenge: number): number {
  return (0.5 * laenge) / (rohr * rohr);
}

export interface WasserZustand {
  rZu: number; rAb: number; rRueck: number;
  /** Ersatzwiderstand der Ventile und des ganzen Kreises. */
  rVentile: number; rGesamt: number;
  /** Strom im Hauptkreis und in den Ventilen. */
  strom: number; i1: number; i2: number;
  /** Spannungsfälle. */
  u1: number; u2: number; uZu: number; uAb: number; uRueck: number; uBohrer: number;
  /**
   * Potenziale (Druck) entlang des Kreises, 0 = Ruhedruck in beiden Fässern.
   * fass = vor der Turbine, hinter = nach der Turbine.
   */
  phi: { quelle: number; vor: number; mitte: number; nach: number; fass: number; hinter: number };
  /** Leistungen in W: Quelle, Ventile, Bohrer. */
  pQuelle: number; p1: number; p2: number; pBohrer: number;
}

export function rechne(e: WasserEinstellung): WasserZustand {
  const U = e.antrieb;
  const rZu = leitungsWiderstand(e.rohr, LAENGEN.zu);
  const rAb = leitungsWiderstand(e.rohr, LAENGEN.ab);
  const rRueck = leitungsWiderstand(e.rohr, LAENGEN.rueck);
  const R1 = e.ventil1, R2 = e.ventil2;
  const rVentile = e.aufbau === "einzeln" ? R1 : e.aufbau === "reihe" ? R1 + R2 : (R1 * R2) / (R1 + R2);
  const rGesamt = rZu + rVentile + rAb + e.bohrer + rRueck;
  const strom = e.geschlossen ? U / rGesamt : 0;

  const uZu = strom * rZu, uAb = strom * rAb, uRueck = strom * rRueck, uBohrer = strom * e.bohrer;
  const uBlock = strom * rVentile;
  let i1 = strom, i2 = 0, u1 = uBlock, u2 = 0;
  if (e.aufbau === "reihe") { i2 = strom; u1 = strom * R1; u2 = strom * R2; }
  if (e.aufbau === "parallel") { i1 = uBlock / R1; i2 = uBlock / R2; u1 = uBlock; u2 = uBlock; }

  const vor = U - uZu;
  const nach = vor - uBlock;
  // Steht das Wasser (Hahn zu), ist strom = 0: bis zum Hahn überall der volle Druck U.
  const fass = nach - uAb;
  const hinter = fass - uBohrer;
  return {
    rZu, rAb, rRueck, rVentile, rGesamt,
    strom, i1, i2, u1, u2, uZu, uAb, uRueck, uBohrer,
    phi: { quelle: U, vor, mitte: vor - (e.aufbau === "reihe" ? u1 : uBlock / 2), nach, fass, hinter },
    pQuelle: U * strom, p1: u1 * i1, p2: u2 * i2, pBohrer: uBohrer * strom,
  };
}
