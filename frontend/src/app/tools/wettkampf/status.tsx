/** Status-Pille eines Wettkampfs, im Stil der Sitzungsliste (live / wartet / aus). */
const STATUS: Record<string, { label: string; ton: string }> = {
  draft: { label: "entwurf", ton: "border-blue-400/40 text-blue-400" },
  active: { label: "läuft", ton: "border-green-500/40 text-green-500" },
  finished: { label: "beendet", ton: "border-line text-muted" },
};

export function StatusPille({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS.draft;
  return <span className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${s.ton}`}>{s.label}</span>;
}

export const TYP_LABEL: Record<string, string> = {
  knockout: "K.O.-System",
  round_robin: "Jeder gegen Jeden",
  pairing: "Paarungsturnier",
};
