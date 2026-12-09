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
 * Einspeisung: Eine Zusatzpumpe (Solar/Wind) pumpt beim Verbraucher Wasser vom
 * Rückrohr in die Zuleitung — elektrisch eine Stromquelle parallel zum Bohrer.
 * Speist sie mehr ein, als der Bohrer braucht, fließt der Überschuss zurück zur
 * Schraube, und der Druck am Anschlusspunkt steigt über den der Quelle
 * (Netzüberspannung). Grenze wie EN 50160: 110 % der Nennspannung.
 *
 * Gerechnet wird elektrisch, gezeigt wird beides. Maßstab der Analogie:
 * 0,1 bar Druck ≙ 1 V, 1 L/s Durchfluss ≙ 1 A, Druckverlust ≙ Spannungsfall.
 */

export type Aufbau = "einzeln" | "reihe" | "parallel";

export interface WasserEinstellung {
  aufbau: Aufbau;
  /** Druck, den die Schiffschraube erzeugt (in 0,1 bar) ≙ Spannung U in V. 0 = Schraube steht. */
  antrieb: number;
  /** Engstellen in Ω, 0 = ganz offen (Ventil 2 nur bei Reihe/Parallel). */
  ventil1: number;
  ventil2: number;
  /** Turbine mit Bohrer im zweiten Fass (Verbraucher) in Ω. */
  bohrer: number;
  /** Rohrdicke 1 (dünn) … 4 (dick). */
  rohr: number;
  /** Rückrohr offen (Kreis geschlossen) oder abgesperrt. */
  geschlossen: boolean;
  /** Einspeisung durch Solar/Wind beim Verbraucher in L/s ≙ A. */
  einspeisung?: number;
  /** Wechselrichter-Schutz: Einspeiser trennt sich bei Überspannung. */
  schutz?: boolean;
}

/** Relative Länge der Leitungsstücke: Zuleitung, Ableitung, Rückrohr. */
export const LAENGEN = { zu: 1, ab: 1, rueck: 2 } as const;
/** Höchstens 110 % der Nennspannung (EN 50160: 230 V + 10 % = 253 V). */
export const GRENZE = 1.1;

/** Widerstand eines Leitungsstücks: R = ρ·l/A, mit A ∝ d². */
export function leitungsWiderstand(rohr: number, laenge: number): number {
  return (0.5 * laenge) / (rohr * rohr);
}

export interface WasserZustand {
  rZu: number; rAb: number; rRueck: number;
  /** Ersatzwiderstand der Ventile und des ganzen Kreises (ohne Einspeisung). */
  rVentile: number; rGesamt: number;
  /** Strom in der Leitung (Schraube → Bohrer; negativ = Rückspeisung) und in den Ventilen. */
  strom: number; i1: number; i2: number;
  /** Strom durch den Bohrer = Leitung + Einspeisung. */
  iBohrer: number;
  /** Wirksame Einspeisung (0, wenn der Schutz getrennt hat). */
  iEinspeisung: number;
  /** Spannungsfälle (mit Vorzeichen in Flussrichtung Schraube → Bohrer). */
  u1: number; u2: number; uZu: number; uAb: number; uRueck: number; uBohrer: number;
  /**
   * Potenziale (Druck) entlang des Kreises, 0 = Ruhedruck in beiden Fässern.
   * fass = am Anschlusspunkt vor der Turbine, hinter = nach der Turbine.
   */
  phi: { quelle: number; vor: number; mitte: number; nach: number; fass: number; hinter: number };
  /** Leistungen in W: Quelle (negativ = nimmt auf), Ventile, Bohrer, Einspeiser. */
  pQuelle: number; p1: number; p2: number; pBohrer: number; pEinspeisung: number;
  /** Grenzwert am Anschlusspunkt (1,1·U) und die Einspeisung, ab der er überschritten wird. */
  uGrenze: number; iKritisch: number;
  ueberspannung: boolean; rueckspeisung: boolean; abgeschaltet: boolean;
}

/** Ersatzwiderstand und Stromteilung zweier Ventile; 0 Ω ist erlaubt (ganz offen). */
function ventilBlock(e: WasserEinstellung) {
  const R1 = e.ventil1, R2 = e.ventil2;
  if (e.aufbau === "einzeln") return { r: R1, teil1: 1 };
  if (e.aufbau === "reihe") return { r: R1 + R2, teil1: 1 };
  if (R1 === 0 || R2 === 0) return { r: 0, teil1: R1 === 0 && R2 === 0 ? 0.5 : R1 === 0 ? 1 : 0 };
  return { r: (R1 * R2) / (R1 + R2), teil1: R2 / (R1 + R2) };
}

export function rechne(e: WasserEinstellung): WasserZustand {
  const U = e.antrieb;
  const rZu = leitungsWiderstand(e.rohr, LAENGEN.zu);
  const rAb = leitungsWiderstand(e.rohr, LAENGEN.ab);
  const rRueck = leitungsWiderstand(e.rohr, LAENGEN.rueck);
  const block = ventilBlock(e);
  const rVentile = block.r;
  const rLeitung = rZu + rVentile + rAb;               // Schraube bis Anschlusspunkt
  const rGesamt = rLeitung + e.bohrer + rRueck;
  const uGrenze = GRENZE * U;

  // Knotenrechnung mit Stromquelle I_E parallel zum Bohrer:
  // I_L = (U − R_B·I_E) / R_ges,  φ_fass = U − I_L·R_Leitung.
  const leitung = (iE: number) => (e.geschlossen ? (U - e.bohrer * iE) / rGesamt : 0);
  const fassBei = (iE: number) => U - leitung(iE) * rLeitung;
  // φ_fass = 1,1·U  ⇔  I_E = U·(1 + 0,1·R_ges/R_Leitung) / R_B
  const iKritisch = e.geschlossen && U > 0 && e.bohrer > 0
    ? (U * (1 + (GRENZE - 1) * rGesamt / rLeitung)) / e.bohrer
    : Infinity;

  const gewuenscht = Math.max(0, e.einspeisung ?? 0);
  const abgeschaltet = !!e.schutz && gewuenscht > 0 && fassBei(gewuenscht) > uGrenze + 1e-9;
  const iE = abgeschaltet ? 0 : gewuenscht;

  const strom = leitung(iE);
  const iBohrer = strom + iE;
  const uZu = strom * rZu, uAb = strom * rAb, uRueck = strom * rRueck, uBohrer = iBohrer * e.bohrer;
  const uBlock = strom * rVentile;
  let i1 = strom, i2 = 0, u1 = uBlock, u2 = 0;
  if (e.aufbau === "reihe") { i2 = strom; u1 = strom * e.ventil1; u2 = strom * e.ventil2; }
  if (e.aufbau === "parallel") { i1 = strom * block.teil1; i2 = strom - i1; u1 = uBlock; u2 = uBlock; }

  const vor = U - uZu;
  const nach = vor - uBlock;
  // Steht das Wasser (Hahn zu), ist strom = 0: bis zum Anschlusspunkt überall der volle Druck U.
  const fass = nach - uAb;
  const hinter = fass - uBohrer;
  return {
    rZu, rAb, rRueck, rVentile, rGesamt,
    strom, i1, i2, iBohrer, iEinspeisung: iE,
    u1, u2, uZu, uAb, uRueck, uBohrer,
    phi: { quelle: U, vor, mitte: vor - (e.aufbau === "reihe" ? u1 : uBlock / 2), nach, fass, hinter },
    pQuelle: U * strom, p1: u1 * i1, p2: u2 * i2, pBohrer: uBohrer * iBohrer, pEinspeisung: iE * uBohrer,
    uGrenze, iKritisch,
    ueberspannung: fass > uGrenze + 1e-9 && U > 0,
    rueckspeisung: strom < -1e-9,
    abgeschaltet,
  };
}
