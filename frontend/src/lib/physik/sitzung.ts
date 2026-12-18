/** »physik« in Dashboard und Auswertung (lib/sitzung/typen.ts). */
import { simAnsicht, type SimStand } from "@/lib/simStand";
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { AUFGABEN } from "./aufgaben";

/** Wo im Sitzungsstand die besten Sterne einer Aufgabe stehen (`zaehler`). */
export const sternSchluessel = (aufgabeId: string) => `stern-${aufgabeId}`;

/** Die Sterne insgesamt, wie sie im Stand stehen. */
export const sterneInsgesamt = (d: Daten): number =>
  Object.entries(objekt(d, "zaehler")).reduce((n, [k, v]) => n + (k.startsWith("stern-") && typeof v === "number" ? v : 0), 0);

/** Hält die besten Sterne einer Aufgabe im Stand fest — nie weniger als vorher. */
export function mitSternen(s: SimStand, aufgabeId: string, sterne: number): SimStand {
  const k = sternSchluessel(aufgabeId);
  return sterne > (s.zaehler[k] ?? 0) ? { ...s, zaehler: { ...s.zaehler, [k]: sterne } } : s;
}

export const physikAnsicht = () => simAnsicht({
  aufgaben: AUFGABEN.map(a => ({ id: a.id, titel: a.titel, icon: a.icon })),
  extra: [{ id: "sterne", titel: "Sterne", icon: "★", art: "zahl", wert: sterneInsgesamt }],
});
