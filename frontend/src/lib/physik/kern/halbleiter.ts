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

const sperrstrom = (fluss: number) => I_REF / (Math.exp(fluss / UT) - 1);
/** e^x, aber nicht über das, was ein Double aushält. */
const ex = (x: number) => Math.exp(Math.min(x, 60));

/** Strom durch die Diode in Durchlassrichtung (Anode → Kathode) bei der Spannung u. */
export const diodenstrom = (u: number, fluss: number): number =>
  sperrstrom(fluss) * (ex(u / UT) - 1) + G_MIN * u;

/** Steigung der Kennlinie, dI/dU — der Leitwert der Tangente. */
export const diodenLeitwert = (u: number, fluss: number): number =>
  (sperrstrom(fluss) / UT) * ex(u / UT) + G_MIN;

/** Spannung bei gegebenem Strom (Umkehrung, nur Durchlass): U = UT · ln(I / I_S + 1). */
export const diodenspannung = (i: number, fluss: number): number =>
  UT * Math.log(i / sperrstrom(fluss) + 1);

/**
 * Wie weit ein Newton-Schritt gehen darf.
 *
 * Nach oben wächst die Kennlinie exponentiell: ein ungebremster Schritt von 0 V
 * mit 100 Ω und 9 V Quelle landet bei Spannungen, die es nicht geben kann. Darum
 * zählt oberhalb der Flussspannung nur ein logarithmisch gedämpfter Schritt;
 * nach unten (Sperren) darf die Spannung frei fallen.
 */
export function begrenze(alt: number, neu: number, fluss: number): number {
  if (neu <= alt) return neu;
  const grenze = fluss + 0.4;
  if (neu > grenze && alt > fluss - 0.3) return alt + UT * Math.log1p((neu - alt) / UT);
  return Math.min(neu, alt + 0.3);
}
