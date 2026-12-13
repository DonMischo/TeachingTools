/** »Spielalgorithmen« in Dashboard und Auswertung: nur Erkunden, je Reiter die selbst angestoßenen Läufe (lib/simStand.ts). */
import { objekt, type Daten, type Spalte } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

const REITER = [
  { id: "labyrinth", icon: "🌀", label: "Labyrinthe" },
  { id: "bsp", icon: "🏢", label: "BSP-Räume" },
  { id: "hoehle", icon: "🕳️", label: "Höhlen" },
  { id: "verteilen", icon: "🌳", label: "Verteilen" },
  { id: "gelaende", icon: "🏔️", label: "Gelände" },
  { id: "wege", icon: "🧭", label: "Wegsuche" },
  { id: "zyklus", icon: "🔁", label: "Ablauf-Graph" },
  { id: "parallax", icon: "🏞️", label: "Parallax" },
  { id: "sprung", icon: "🦘", label: "Springen" },
];

const laeufe = (id: string) => (d: Daten) => (objekt(d, "zaehler")[id] as number | undefined) ?? null;

export const spielalgoAnsicht = () => simAnsicht({
  extra: REITER.map((r): Spalte => ({ id: r.id, titel: `${r.label}: eigene Läufe`, icon: r.icon, art: "zahl", wert: laeufe(r.id) })),
});
