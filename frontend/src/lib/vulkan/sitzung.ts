/**
 * »Vulkane« in Dashboard und Auswertung. Erkunden ohne Wertung: was ausgebrochen ist
 * (Typ, SiO₂, Gas, wie explosiv), Serien, Calderen — Zähler und Verlauf.
 */
import { objekt, type Daten, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import type { Magma } from "./modell";

const zahl = (x: number) => x.toLocaleString("de-DE", { maximumFractionDigits: 1 });

/** Art des Ausbruchs aus dem Anteil Asche (0–1). */
export const ausbruchsArt = (explosiv: number) => (explosiv >= 0.45 ? "explosiv" : explosiv < 0.1 ? "effusiv" : "gemischt");

/** Verlaufszeile, z. B. »Schichtvulkan, SiO₂ 65 %, Gas 4 % → explosiv (62 % Asche)« */
export function ausbruchText(typ: string, m: Pick<Magma, "sio2" | "gas">, explosiv: number): string {
  return `${typ}, SiO₂ ${zahl(m.sio2)} %, Gas ${zahl(m.gas)} % → ${ausbruchsArt(explosiv)} (${Math.round(explosiv * 100)} % Asche)`;
}

const zaehler = (d: Daten, id: string) => (objekt(d, "zaehler")[id] as number | undefined) ?? null;

export function vulkanAnsicht(): SitzungAnsicht {
  return simAnsicht({
    extra: [
      { id: "ausbrueche", titel: "Einzelne Ausbrüche", icon: "💥", art: "zahl", wert: d => zaehler(d, "ausbrueche") },
      { id: "serien", titel: "Ausbruchsserien", icon: "⏩", art: "zahl", wert: d => zaehler(d, "serien") },
      { id: "caldera", titel: "Calderen", icon: "🕳️", art: "zahl", wert: d => zaehler(d, "caldera") },
      { id: "typen", titel: "Vulkantypen ausprobiert", icon: "🌋", art: "zahl", wert: d => zaehler(d, "typen") },
    ],
  });
}
