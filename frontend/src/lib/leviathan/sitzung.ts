/** »Leviathan« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts). Alles folgt aus dem Spielstand. */
import { liste, zahl, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { auswertung } from "./motor";
import { TYP } from "./laender";
import type { Zone, Zustand } from "./typen";

const ZONE: Record<Zone, string> = { abwesend: "abwesender Staat", gefesselt: "gefesselter Leviathan", despotisch: "despotischer Staat" };
const STATUS: Record<Zustand["status"], string> = {
  laeuft: "läuft", wiederaufbau: "Wiederaufbau", zusammengebrochen: "zusammengebrochen", fertig: "fertig",
};

/** Was an die Sitzung geht: Land, Runde, Lebensqualität, Ergebnis und je Runde ein Logeintrag. */
export function leviathanStand(z: Zustand): Daten {
  const vorbei = z.status === "fertig" || z.status === "zusammengebrochen";
  const log: LogEintrag[] = [{ text: `Spiel gestartet: ${z.land} (${TYP[z.typ]?.name ?? z.typ})` }];
  for (const v of z.verlauf.slice(1)) {
    log.push({ text: `Runde ${v.runde} (${v.jahr}): Lebensqualität ${Math.round(v.lq)}, ${ZONE[v.zone]}`, ok: v.zone === "gefesselt" });
  }
  const punkte = vorbei ? auswertung(z).punkte : null;
  if (z.status === "zusammengebrochen") log.push({ text: `Zusammenbruch in Runde ${z.zusammenbruch ?? z.runde}`, ok: false });
  if (z.status === "fertig") log.push({ text: `Geschafft: ${punkte} Punkte`, ok: true });
  return {
    land: z.land, typ: z.typ, runde: z.runde, runden: z.einst.runden, status: z.status,
    lq: Math.round(z.lq), punkte, log: log.slice(-50),
  };
}

export function leviathanAktuell(z: Zustand | null): string {
  return z ? `${z.land}: Runde ${z.runde}/${z.einst.runden} (${STATUS[z.status]})` : "Land wählen";
}

export function leviathanAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "land", titel: "Land", icon: "🗺️", art: "text", wert: d => (typeof d.land === "string" ? d.land : null) },
      { id: "runde", titel: "Runde", icon: "🔁", art: "text", wert: d => (zahl(d, "runde") == null ? null : `${zahl(d, "runde")}/${zahl(d, "runden") ?? "?"}`) },
      { id: "lq", titel: "Lebensqualität", icon: "💚", art: "zahl", wert: d => zahl(d, "lq") },
      { id: "status", titel: "Status", icon: "🏛️", art: "text", wert: d => (typeof d.status === "string" ? STATUS[d.status as Zustand["status"]] ?? d.status : null) },
      { id: "punkte", titel: "Punkte", icon: "🏆", art: "zahl", wert: d => zahl(d, "punkte") },
    ],
    rang: { titel: "Punkte", art: "zahl", richtung: "max", wert: d => zahl(d, "punkte") },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
