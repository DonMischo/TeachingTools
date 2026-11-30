/** »Pixel-Studio« in Dashboard und Auswertung: Projekt, Größe, letzte Änderung — keine Bilddaten. */
import { liste, objekt, zahl, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import type { MitLog } from "@/hooks/useSimStand";

export type PixelProjektStand = { name: string; breite: number; hoehe: number; bilder: number; zuletzt: string };
export type PixelStand = MitLog & { projekt: PixelProjektStand | null; angelegt: number; exporte: number };
export const leererPixelStand = (): PixelStand => ({ projekt: null, angelegt: 0, exporte: 0, log: [] });

const projekt = (d: Record<string, unknown>) => objekt(d, "projekt") as Partial<PixelProjektStand>;

export function pixelAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "projekt", titel: "Zuletzt bearbeitet", icon: "👾", art: "text", wert: d => projekt(d).name ?? null },
      { id: "groesse", titel: "Größe", icon: "📐", art: "text",
        wert: d => { const p = projekt(d); return p.breite ? `${p.breite}×${p.hoehe}${(p.bilder ?? 1) > 1 ? `, ${p.bilder} Bilder` : ""}` : null; } },
      { id: "zuletzt", titel: "Letzte Änderung", icon: "🕒", art: "text",
        wert: d => { const z = projekt(d).zuletzt; return z ? new Date(z).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : null; } },
      { id: "angelegt", titel: "Projekte angelegt", icon: "✨", art: "zahl", wert: d => zahl(d, "angelegt") },
      { id: "exporte", titel: "Exporte", icon: "⬇️", art: "zahl", wert: d => zahl(d, "exporte") },
    ],
    log: d => liste(d, "log") as LogEintrag[],
  };
}
