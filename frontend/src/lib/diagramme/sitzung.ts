/** »Diagramm-Werkstatt« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts). */
import { liste, zahl, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import type { MitLog } from "@/hooks/useSimStand";

/** Größe des offenen Diagramms (aus dem gezeichneten Bild), Zahl der Diagramme, Exporte. Kein D2-Code. */
export type DiagrammStand = MitLog & { diagramme: number; name: string; knoten: number; kanten: number; exporte: number };
export const leererDiagrammStand = (): DiagrammStand => ({ diagramme: 0, name: "", knoten: 0, kanten: 0, exporte: 0, log: [] });

export function diagrammeAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "name", titel: "Offenes Diagramm", icon: "🔀", art: "text", wert: d => (typeof d.name === "string" && d.name ? d.name : null) },
      { id: "knoten", titel: "Knoten im offenen Diagramm", icon: "▭", art: "zahl", wert: d => zahl(d, "knoten") },
      { id: "kanten", titel: "Verbindungen im offenen Diagramm", icon: "➝", art: "zahl", wert: d => zahl(d, "kanten") },
      { id: "diagramme", titel: "Diagramme angelegt", icon: "🗂️", art: "zahl", wert: d => zahl(d, "diagramme") },
      { id: "exporte", titel: "Exportiert (PNG/SVG/.d2)", icon: "⬇", art: "zahl", wert: d => zahl(d, "exporte") },
    ],
    log: d => liste(d, "log") as LogEintrag[],
  };
}
