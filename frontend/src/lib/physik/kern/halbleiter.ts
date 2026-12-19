/**
 * Die Kennlinie einer Diode — Shockley.
 *
 *     I(U) = I_S · (e^(U / UT) − 1)
 *
 * UT ist hier 52 mV (die Temperaturspannung von 26 mV mal ein Idealitätsfaktor 2,
 * wie ihn Silizium im Alltag zeigt). Statt I_S vorzugeben, legt man die
 * **Flussspannung bei 10 mA** fest — die Zahl, die im Datenblatt steht und die man
 * an der Leuchtdiode sieht: 0,7 V bei Silizium, rund 2 V bei einer roten LED.
 * Daraus folgt I_S = 10 mA / (e^(U_F / UT) − 1).
 *
 * Eine Diode ist kein Widerstand: die Spannung steigt nicht mit dem Strom,
 * sondern bleibt fast stehen — mit 10-mal so viel Strom wächst sie nur um
 * UT · ln 10 ≈ 120 mV. Darum braucht eine LED einen Vorwiderstand.
 */

/** Idealitätsfaktor mal Temperaturspannung, in Volt. */
export const UT = 0.052;
/** Der Strom, bei dem die Flussspannung angegeben ist. */
export const I_REF = 0.01;
/** Ein winziger Leitwert, damit eine gesperrte Diode die Matrix nicht singulär macht. */
const G_MIN = 1e-9;

/**
 * Sperrstrom: derselbe für eine Zelle und für n in Reihe, denn bei n Zellen verdoppelt sich
 * die Flussspannung wie die Temperaturspannung (n·U_F gegen n·UT).
 */
const sperrstrom = (fluss: number, n = 1) => I_REF / (Math.exp((fluss * n) / (UT * n)) - 1);
/** e^x, aber nicht über das, was ein Double aushält. */
const ex = (x: number) => Math.exp(Math.min(x, 60));

/**
 * Strom durch die Diode in Durchlassrichtung (Anode → Kathode) bei der Spannung u.
 * `n` ist die Zahl der Zellen in Reihe — nur die Solarzelle hat mehr als eine; `fluss` gilt je Zelle.
 */
export const diodenstrom = (u: number, fluss: number, n = 1): number =>
  sperrstrom(fluss, n) * (ex(u / (UT * n)) - 1) + G_MIN * u;

/** Steigung der Kennlinie, dI/dU — der Leitwert der Tangente. */
export const diodenLeitwert = (u: number, fluss: number, n = 1): number =>
  (sperrstrom(fluss, n) / (UT * n)) * ex(u / (UT * n)) + G_MIN;

/** Spannung bei gegebenem Strom (Umkehrung, nur Durchlass): U = n · UT · ln(I / I_S + 1). */
export const diodenspannung = (i: number, fluss: number, n = 1): number =>
  UT * n * Math.log(i / sperrstrom(fluss, n) + 1);

/**
 * Wie weit ein Newton-Schritt gehen darf.
 *
 * Nach oben wächst die Kennlinie exponentiell: ein ungebremster Schritt von 0 V
 * mit 100 Ω und 9 V Quelle landet bei Spannungen, die es nicht geben kann. Darum
 * zählt oberhalb der Flussspannung nur ein logarithmisch gedämpfter Schritt;
 * nach unten (Sperren) darf die Spannung frei fallen.
 */
export function begrenze(alt: number, neu: number, fluss: number, n = 1): number {
  if (neu <= alt) return neu;
  const ut = UT * n, f = fluss * n;
  const grenze = f + 0.4;
  if (neu > grenze && alt > f - 0.3) return alt + ut * Math.log1p((neu - alt) / ut);
  return Math.min(neu, alt + 0.3);
}

// ── Licht ────────────────────────────────────────────────────────────────────

/** Lichtausbeute weißen Lichts in lm/W: 1000 W/m² Sonne sind 100 000 lx. */
export const LICHTAUSBEUTE = 100;
/** Fläche der Lichtaufnahme eines Fotowiderstands in m² (3 cm × 3 cm). */
export const LDR_FLAECHE = 9e-4;
/** Wie steil der Fotowiderstand fällt: R ∝ E^−γ. */
export const LDR_GAMMA = 0.8;
/** Empfindlichkeit einer Siliziumzelle in A/W: 0,35 A je Watt Licht auf die Zelle. */
export const EMPFINDLICHKEIT = 0.35;

/** Beleuchtungsstärke in lx aus der aufgenommenen Lichtleistung P (W) auf der Fläche A (m²), plus Zusatzlicht. */
export const beleuchtungsstaerke = (p: number, flaeche: number, zusatz = 0): number =>
  (p / Math.max(1e-9, flaeche)) * LICHTAUSBEUTE + zusatz;

/** Widerstand eines LDR bei der Beleuchtungsstärke E (lx): R = R₁₀ · (E / 10 lx)^−γ, nach unten bei 50 Ω gedeckelt. */
export const ldrWiderstand = (e: number, r10: number): number =>
  Math.max(50, r10 * (Math.max(e, 1e-3) / 10) ** -LDR_GAMMA);

/**
 * Photostrom einer Solarzelle in A: I_ph = S · P_Licht / n.
 *
 * P_Licht ist die aufgenommene Leistung plus Zusatzlicht · Fläche / Ausbeute. Die Fläche
 * gehört dem ganzen Modul: bei n Zellen in Reihe fällt auf jede nur 1/n des Lichts, und
 * der Strom ist der einer Zelle. Dafür addieren sich die Spannungen.
 */
export const photostrom = (p: number, flaeche: number, zusatz = 0, n = 1): number =>
  (EMPFINDLICHKEIT * (p + (zusatz * flaeche) / LICHTAUSBEUTE)) / n;

/**
 * Der Arbeitspunkt größter Leistung (MPP) einer Solarzelle: das Maximum von U · (I_ph − I_D(U)),
 * gesucht durch Abtasten bis zur Leerlaufspannung.
 */
export function maximaleLeistung(iph: number, fluss: number, n: number): { u: number; i: number; p: number } {
  let best = { u: 0, i: 0, p: 0 };
  if (iph <= 0) return best;
  const uoc = UT * n * Math.log(iph / sperrstrom(fluss, n) + 1);
  for (let k = 1; k < 200; k++) {
    const u = (uoc * k) / 200, i = iph - diodenstrom(u, fluss, n);
    if (u * i > best.p) best = { u, i, p: u * i };
  }
  return best;
}

/** Leerlaufspannung: der Strom der Diode gleicht den Photostrom aus. */
export const leerlaufspannung = (iph: number, fluss: number, n: number): number =>
  iph <= 0 ? 0 : UT * n * Math.log(iph / sperrstrom(fluss, n) + 1);
