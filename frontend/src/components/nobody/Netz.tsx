/** Die Verdrahtung eines Wurms: Sinne links, Mitte, Muskeln rechts. Dicke = Stärke, gestrichelt = hält an. */
import { zellName, type NetzDaten, type Person, type ZellId } from "@/lib/nobody/live";

const ORT: Record<ZellId, [number, number]> = {
  licht: [70, 80], dunkel: [70, 200], m1: [260, 35], m2: [260, 105], m3: [260, 175], still: [260, 245], links: [450, 80], rechts: [450, 200],
};

export function Netz({ netz, nr, leute }: { netz: NetzDaten; nr: number; leute?: Person[] }) {
  return (
    <svg viewBox="0 0 520 290" className="w-full" role="img" aria-label={`Verdrahtung von Wurm ${nr + 1}`}>
      {netz.verbindungen.filter(v => v.von !== "welt").map(v => {
        const [x1, y1] = ORT[v.von as ZellId], [x2, y2] = ORT[v.nach];
        return (
          <line key={v.von + v.nach} x1={x1} y1={y1} x2={x2} y2={y2} strokeLinecap="round"
            strokeWidth={v.still ? 3 : 1 + v.staerke / 11} strokeDasharray={v.still ? "4 7" : undefined}
            style={{ stroke: v.still ? "var(--info)" : v.staerke >= 70 ? "var(--accent)" : "var(--text-muted)", opacity: v.still || v.staerke >= 70 ? 1 : 0.45 }}>
            <title>{v.still ? "hält an" : `Stärke ${v.staerke}`}</title>
          </line>
        );
      })}
      {(Object.keys(ORT) as ZellId[]).map(z => {
        const [x, y] = ORT[z];
        const wer = leute?.filter(p => p.zellen.some(c => c.wurm === nr && c.zelle === z)).map(p => p.name).join(", ");
        return (
          <g key={z}>
            <circle cx={x} cy={y} r="11" strokeWidth="3" style={{ fill: "var(--surface)", stroke: z === "still" ? "var(--info)" : "var(--accent)" }} />
            <text x={x} y={y + 27} textAnchor="middle" fontSize="13" fontWeight="700" style={{ fill: "var(--text)" }}>{wer || zellName(z, netz.spiegel)}</text>
            {wer && <text x={x} y={y + 41} textAnchor="middle" fontSize="11" style={{ fill: "var(--text-muted)" }}>{zellName(z, netz.spiegel)}</text>}
          </g>
        );
      })}
    </svg>
  );
}
