/** Arten, Dringlichkeiten und Status der Tickets mit Beschriftung und Pillen-Farbe. */
import type { ReactNode } from "react";
import type { TicketArt, TicketPrio, TicketStatus } from "@/lib/api";

export const ARTEN: { id: TicketArt; label: string }[] = [
  { id: "fehler", label: "🐞 Fehler" },
  { id: "wunsch", label: "✨ Wunsch" },
  { id: "verbesserung", label: "🔧 Verbesserung" },
  { id: "frage", label: "❓ Frage" },
];
export const PRIOS: { id: TicketPrio; label: string; ton: string }[] = [
  { id: "dringend", label: "dringend", ton: "border-red-500/50 text-red-500" },
  { id: "hoch", label: "hoch", ton: "border-orange-400/50 text-orange-400" },
  { id: "normal", label: "normal", ton: "border-blue-400/40 text-blue-400" },
  { id: "nice", label: "nice to have", ton: "border-line text-muted" },
];
export const STATI: { id: TicketStatus; label: string; ton: string }[] = [
  { id: "offen", label: "offen", ton: "border-green-500/40 text-green-500" },
  { id: "in_arbeit", label: "in Arbeit", ton: "border-blue-400/40 text-blue-400" },
  { id: "erledigt", label: "erledigt", ton: "border-line text-muted" },
  { id: "abgelehnt", label: "abgelehnt", ton: "border-line text-muted" },
];
export const PRIO_RANG: Record<TicketPrio, number> = { dringend: 0, hoch: 1, normal: 2, nice: 3 };

export function Pille({ ton, children }: { ton: string; children: ReactNode }) {
  return <span className={`text-[11px] px-2 py-0.5 rounded-full border whitespace-nowrap ${ton}`}>{children}</span>;
}
