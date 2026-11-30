/**
 * »Fraktales Wachstum« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 * Reines Erkunden: gemeldet wird, welche Haufen gewachsen sind und mit welchen
 * Einstellungen — keine Punkte.
 */
import { liste, objekt, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";
import type { Saat } from "./kern";

export interface DlaStand extends MitLog {
  /** Fertige Haufen je Reiter */
  haufen: { flaeche: number; raum: number };
  /** Zuletzt gemessene fraktale Dimension je Reiter */
  dim: { flaeche: number | null; raum: number | null };
}

export const leererDlaStand = (): DlaStand => ({ haufen: { flaeche: 0, raum: 0 }, dim: { flaeche: null, raum: null }, log: [] });

export interface FertigerHaufen { raum: boolean; anzahl: number; haftung: number; saat: Saat; d: number | null }

const SAAT: Record<Saat, string> = { punkt: "Punkt", linie: "Linie", kreis: "Kreis" };
const zahlText = (x: number, stellen = 0) => x.toLocaleString("de-DE", { maximumFractionDigits: stellen });

export function haufenFertig(s: DlaStand, h: FertigerHaufen): DlaStand {
  const k = h.raum ? "raum" : "flaeche";
  const d = h.d == null ? null : Math.round(h.d * 100) / 100;
  const text = `${h.raum ? "🪸 Raum (3D)" : "🌿 Fläche (2D)"}: ${zahlText(h.anzahl)} Teilchen, Haftung ${zahlText(h.haftung, 2)}, Keim ${SAAT[h.saat]}`
    + (d == null ? "" : ` → D = ${zahlText(d, 2)}`);
  return mitLog({ ...s, haufen: { ...s.haufen, [k]: s.haufen[k] + 1 }, dim: { ...s.dim, [k]: d } }, text);
}

const wert = (d: Daten, gruppe: string, k: string) => {
  const v = objekt(d, gruppe)[k];
  return typeof v === "number" ? v : null;
};

export function dlaAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "haufen-2d", titel: "Gewachsene Haufen 2D", icon: "🌿", art: "zahl", wert: d => wert(d, "haufen", "flaeche") },
      { id: "dim-2d", titel: "Letzte Dimension 2D", icon: "D₂", art: "zahl", wert: d => wert(d, "dim", "flaeche") },
      { id: "haufen-3d", titel: "Gewachsene Haufen 3D", icon: "🪸", art: "zahl", wert: d => wert(d, "haufen", "raum") },
      { id: "dim-3d", titel: "Letzte Dimension 3D", icon: "D₃", art: "zahl", wert: d => wert(d, "dim", "raum") },
    ],
    log: d => liste(d, "log") as LogEintrag[],
  };
}
