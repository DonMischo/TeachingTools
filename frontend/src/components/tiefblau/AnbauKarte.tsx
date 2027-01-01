import { RAEUME } from "@/lib/tiefblau/auftraege";
import type { RaumArt } from "@/lib/tiefblau/typen";
import { RAUM_STUNDEN, RAUM_TEILE } from "@/lib/tiefblau/werkstatt";
import { bild } from "./bilder";
import { Stueckliste } from "./Werkstatt";

const WOZU: Record<RaumArt, string> = {
  schlaf: "Vier Betten. Nur wo ein Bett frei ist, zieht jemand ein.",
  klasse: "Mehr Platz zum Lernen bei guter Luft.",
  technik: "Platz für Geräte. Die Abwärme verteilt sich.",
  garten: "Platz für Algenbecken, bis zu drei je Raum.",
};

export function AnbauKarte({ onWahl, onZu }: { onWahl: (a: RaumArt) => void; onZu: () => void }) {
  return (
    <section className="card p-4 flex flex-col gap-3" aria-label="Raum anbauen">
      <div className="flex items-start gap-2"><h2 className="text-lg font-black">Raum anbauen</h2><button type="button" className="chip ml-auto" onClick={onZu}>Abbrechen</button></div>
      <div className="text-sm flex flex-col gap-1"><p className="text-muted">Jeder Raum braucht dieselben Teile und {RAUM_STUNDEN} Arbeitsstunden für den Aufbau:</p><Stueckliste teile={RAUM_TEILE} /></div>
      {(Object.keys(RAEUME) as RaumArt[]).map(a => (
        <button key={a} type="button" onClick={() => onWahl(a)} className="text-left rounded-xl border border-line bg-surface hover:bg-surface-hover p-2 flex items-center gap-3">
          <img src={bild(`raum-${a}`)} alt="" className="w-20 h-14 object-cover rounded-lg shrink-0" />
          <span><span className="font-bold text-sm">{RAEUME[a].name}</span> <span className="text-xs text-muted">{RAEUME[a].volumen} m³</span><span className="block text-xs text-muted">{WOZU[a]}</span></span>
        </button>
      ))}
    </section>
  );
}
