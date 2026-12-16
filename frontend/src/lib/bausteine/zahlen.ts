/** Zahlen auf Deutsch schreiben und lesen — für alle Sims. */

const NNBSP = String.fromCharCode(0x202f); // schmales, festes Leerzeichen

/** Deutsche Schreibweise: 1 000 000 und 0,25 — ohne Exponent, ohne Rechenrauschen. */
export function zahl(x: number, stellen = 12): string {
  if (!Number.isFinite(x)) return "–";
  const r = Number(x.toPrecision(stellen));
  const neg = r < 0;
  // So viele Nachkommastellen, wie die gültigen Stellen hergeben — mehr wäre Rechenrauschen.
  const nk = r === 0 ? 0 : Math.max(0, Math.min(20, stellen - Math.floor(Math.log10(Math.abs(r))) - 1));
  let [ganz, nach = ""] = Math.abs(r).toFixed(nk).split(".");
  nach = nach.replace(/0+$/, "");
  ganz = ganz.replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
  return (neg ? "−" : "") + ganz + (nach ? "," + nach : "");
}

export const runde = (x: number, stellen = 2) => {
  const f = 10 ** stellen;
  return Math.round((x + Number.EPSILON) * f) / f;
};

/** Zahl auf Deutsch, höchstens `nk` Nachkommastellen, ohne Rechenrauschen. */
export const z = (x: number, nk = 2) => zahl(runde(x, nk));

/** Geldbetrag immer mit zwei Nachkommastellen. */
export function euro(x: number): string {
  const r = runde(x, 2);
  const [g, n] = Math.abs(r).toFixed(2).split(".");
  return (r < 0 ? "−" : "") + zahl(Number(g)) + "," + n + " €";
}

/** »12,5«, »12.5«, »1 200«, »48 €«, »15 %« → Zahl; sonst null. */
export function leseZahl(s: string): number | null {
  const t = s.replace(/[€%\s]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!/^-?\d*\.?\d+$/.test(t)) return null;
  return Number(t);
}
