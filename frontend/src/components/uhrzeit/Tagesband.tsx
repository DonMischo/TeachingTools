"use client";
/**
 * Der ganze Tag als Streifen von 0 bis 24 Uhr: Himmel in den Farben der Tagesteile, darunter die Schritte
 * des Tagesplans als Farbbalken, und eine Marke für »jetzt«. Ein Klick oder Ziehen stellt die Zeit.
 */
import { TAGESTEILE, TAG, norm, type Anzeige } from "@/lib/uhrzeit/zeit";

export type BandBlock = { id: string; von: number; bis: number; farbe: string; icon: string; name?: string; stark?: boolean; warn?: boolean };

const segmente = [
  { id: "nacht-a", von: 0, bis: 300, t: TAGESTEILE.find(t => t.id === "nacht")! },
  ...TAGESTEILE.filter(t => t.id !== "nacht").map(t => ({ id: t.id, von: t.von, bis: t.bis, t })),
  { id: "nacht-b", von: 1260, bis: TAG, t: TAGESTEILE.find(t => t.id === "nacht")! },
];

const marke = (h: number, anzeige: Anzeige) =>
  anzeige === "24" ? String(h).padStart(2, "0") : `${h % 12 || 12}${h % 24 < 12 ? "a" : "p"}`;

export default function Tagesband({ minuten, onWaehlen, bloecke = [], anzeige = "24", markiert }: {
  minuten: number; onWaehlen?: (m: number) => void; bloecke?: BandBlock[]; anzeige?: Anzeige; markiert?: string;
}) {
  const t = norm(minuten);
  const setze = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onWaehlen) return;
    const r = e.currentTarget.getBoundingClientRect();
    onWaehlen(Math.max(0, Math.min(TAG - 1, Math.round(((e.clientX - r.left) / r.width) * TAG / 5) * 5)));
  };
  return (
    <div className="flex flex-col gap-1" role="group" aria-label="Der ganze Tag">
      <div className={`relative h-24 rounded-xl overflow-hidden border border-line touch-none select-none ${onWaehlen ? "cursor-pointer" : ""}`}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setze(e); }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setze(e); }}>
        {segmente.map(s => (
          <div key={s.id} className="absolute top-0 bottom-0 flex justify-center pt-1 text-xl overflow-hidden"
            style={{ left: `${(s.von / TAG) * 100}%`, width: `${((s.bis - s.von) / TAG) * 100}%`, background: `linear-gradient(${s.t.oben}, ${s.t.unten})` }}
            title={s.t.name}>
            <span aria-hidden>{s.t.icon}</span>
          </div>
        ))}
        {bloecke.map(b => (
          <div key={b.id} className="absolute rounded-md flex items-center justify-center text-sm leading-none overflow-hidden"
            title={b.name}
            style={{
              left: `${(b.von / TAG) * 100}%`, width: `max(${((b.bis - b.von) / TAG) * 100}%, 14px)`, bottom: 4, height: 30,
              background: b.farbe, outline: b.stark ? "3px solid #111827" : b.warn ? "2px dashed #dc2626" : "none",
            }}>
            <span aria-hidden>{b.icon}</span>
          </div>
        ))}
        <div className="absolute top-0 bottom-0 w-0.5 pointer-events-none" style={{ left: `${(t / TAG) * 100}%`, background: "#dc2626" }}>
          <span className="absolute -top-0.5 -left-[7px] text-xs" style={{ color: "#dc2626" }} aria-hidden>▼</span>
        </div>
      </div>
      <div className="relative h-4 text-[10px] text-muted font-mono" aria-hidden>
        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => (
          <span key={h} className="absolute -translate-x-1/2" style={{ left: `${(h / 24) * 100}%` }}>{marke(h, anzeige)}</span>
        ))}
      </div>
      {markiert && <p className="sr-only">{markiert}</p>}
    </div>
  );
}
