/**
 * »Stromkreise« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 * Gemeldet wird, was gebaut wurde: Schaltungen nach ihren Bauteilen, geöffnete
 * Beispiele und das Wassermodell — Erkunden ohne Punkte.
 */
import { liste, zahl, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";
import type { BauteilArt, Schaltung } from "./modell";
import { TEILE } from "./teile";
import { BEISPIELE } from "./beispiele";

export interface StromkreisStand extends MitLog {
  /** Wie oft eine neu zusammengesetzte Schaltung entstand */
  gebaut: number;
  /** Bauteile der größten Schaltung */
  groesste: number;
  /** Benutzte Bauteilarten */
  teile: BauteilArt[];
  /** Geöffnete Beispiele (Ids) */
  beispiele: string[];
  /** Zusammensetzung der zuletzt gemeldeten Schaltung */
  zuletzt: string;
}

export const leererStromkreisStand = (): StromkreisStand =>
  ({ gebaut: 0, groesste: 0, teile: [], beispiele: [], zuletzt: "", log: [] });

/** »2× Lämpchen, 1× Batterie« — häufigste zuerst. */
export function zusammensetzung(s: Schaltung): string {
  const n = new Map<BauteilArt, number>();
  for (const t of s.bauteile) n.set(t.art, (n.get(t.art) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || TEILE[a[0]].name.localeCompare(TEILE[b[0]].name))
    .map(([art, k]) => `${k}× ${TEILE[art].name}`).join(", ") || "leer";
}

/** Eine (fertig gezeichnete) Schaltung; gleiche Zusammensetzung wie zuletzt zählt nicht neu. */
export function schaltungGebaut(s: StromkreisStand, sch: Schaltung): StromkreisStand {
  const z = zusammensetzung(sch);
  if (z === s.zuletzt || !sch.bauteile.length) return s;
  const teile = [...new Set([...s.teile, ...sch.bauteile.map(t => t.art)])];
  return mitLog({ ...s, gebaut: s.gebaut + 1, groesste: Math.max(s.groesste, sch.bauteile.length), teile, zuletzt: z },
    `🔧 Schaltung: ${z}`);
}

export function beispielGeoeffnet(s: StromkreisStand, id: string): StromkreisStand {
  const b = BEISPIELE.find(x => x.id === id);
  if (!b) return s;
  // Die Zusammensetzung merken: das Beispiel selbst ist keine gebaute Schaltung.
  return mitLog({ ...s, beispiele: s.beispiele.includes(id) ? s.beispiele : [...s.beispiele, id], zuletzt: zusammensetzung(b.schaltung) },
    `📂 Beispiel »${b.name}« geöffnet`);
}

export const wassermodellGeoeffnet = (s: StromkreisStand) => mitLog(s, "💧 Wassermodell geöffnet");

export function stromkreisAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "gebaut", titel: "Gebaute Schaltungen", icon: "🔧", art: "zahl", wert: d => zahl(d, "gebaut") },
      { id: "groesste", titel: "Größte Schaltung (Bauteile)", icon: "📐", art: "zahl", wert: d => zahl(d, "groesste") },
      { id: "teile", titel: "Benutzte Bauteilarten", icon: "🧩", art: "anteil", max: Object.keys(TEILE).length, wert: d => liste(d, "teile").length },
    ],
    aufgaben: BEISPIELE.map(b => ({ id: b.id, titel: `Beispiel ${b.name}`, icon: "📂" })),
    geschafft: (d, id) => liste(d, "beispiele").includes(id),
    fortschritt: d => Math.min(1, liste(d, "teile").length / Object.keys(TEILE).length),
    log: d => liste(d, "log") as LogEintrag[],
  };
}
