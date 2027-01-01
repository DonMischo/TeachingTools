/** Die Übersicht: oben die eigene Station, darunter die kurzen Aufträge. Jeder geschaffte Auftrag öffnet den nächsten. */
import { AUFTRAEGE, oeffnetNach, type Auftrag } from "@/lib/tiefblau/auftraege";
import { etappen } from "@/lib/tiefblau/etappen";
import { SEEGANG } from "@/lib/tiefblau/see";
import type { Seegang } from "@/lib/tiefblau/typen";
import { bild } from "./bilder";

export function Auswahl({ sterne, rekorde, laeuft, onWahl }: { sterne: Record<string, boolean[]>; rekorde: Record<string, number>; laeuft: (id: string) => boolean; onWahl: (a: Auftrag) => void }) {
  const station = AUFTRAEGE.find(a => a.frei && !a.see)!, see = AUFTRAEGE.find(a => a.see)!, meine = sterne[station.id] ?? [], an = laeuft(station.id);
  return (
    <div className="flex flex-col gap-6">
      <section className="card p-0 overflow-hidden" aria-label={station.titel}>
        <img src={bild("titel")} alt="Die Schule Tiefblau mit leuchtenden Fenstern auf dem Meeresgrund" className="w-full h-44 sm:h-64 object-cover" />
        <div className="p-4 sm:p-6 flex flex-col gap-3">
          <h2 className="text-xl font-black">{station.icon} {station.titel}</h2>
          <p>Drei Räume, drei Leute, eine Werkbank: Bau daraus in acht Etappen eine Schule, die sich selbst versorgt.</p>
          {meine.length > 0 && <p className="text-sm text-muted">Geschafft: {meine.length / 2} von {etappen().length} Etappen · ★ {meine.filter(Boolean).length} von {etappen().length * 2}</p>}
          <button type="button" className="btn-primary self-start" onClick={() => onWahl(station)}>{an ? "Weiterbauen" : "Station bauen"}</button>
        </div>
      </section>

      <section className="card p-0 overflow-hidden grid sm:grid-cols-[18rem_minmax(0,1fr)]" aria-label={see.titel}>
        <img src={bild(`auftrag-${see.id}`)} alt="" className="w-full h-40 sm:h-full object-cover" />
        <div className="p-4 sm:p-6 flex flex-col gap-3">
          <h2 className="text-xl font-black">{see.icon} {see.titel}: Wie lange haltet ihr durch?</h2>
          <p>Stürme, Flauten, Funksprüche und immer weniger Hilfe vom Festland. Neue Maschinen müsst ihr erst erforschen. Am besten, wenn du deine Station schon kennst.</p>
          {Object.keys(rekorde).length > 0 && <p className="text-sm text-muted">{(Object.keys(SEEGANG) as Seegang[]).filter(s => rekorde[s]).map(s => `🏅 ${SEEGANG[s].name}: ${rekorde[s]} Tage`).join(" · ")}</p>}
          <button type="button" className="btn-primary self-start" onClick={() => onWahl(see)}>{laeuft(see.id) ? "Weiterspielen" : "Auf die Offene See"}</button>
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-label="Kurze Aufträge">
        <div><h2 className="text-lg font-black">Kurze Aufträge</h2><p className="text-sm text-muted">Sieben Rätsel für zwischendurch. Hier gibt es fertige Bauteile, und jedes Gerät steht sofort.</p></div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 list-none p-0 m-0">
          {AUFTRAEGE.filter(a => !a.frei).map(a => {
            const vor = oeffnetNach(a), offen = !vor || !!sterne[vor.id]?.[0] || !!sterne[a.id]?.[0] || laeuft(a.id), s = sterne[a.id] ?? [];
            return (
              <li key={a.id} className="flex">
                <button type="button" disabled={!offen} onClick={() => onWahl(a)} className="card p-0 overflow-hidden text-left w-full flex flex-col hover:border-line-active disabled:cursor-not-allowed">
                  <img src={bild(`auftrag-${a.id}`)} alt="" className={`w-full h-28 object-cover ${offen ? "" : "grayscale opacity-40"}`} />
                  <span className="p-3 flex flex-col gap-1 flex-1">
                    <span className="text-xs text-muted">Auftrag {a.nr} · {a.thema}</span>
                    <span className="font-black">{a.icon} {a.titel}</span>
                    <span className="mt-auto text-sm">
                      {offen ? <><span aria-hidden>{[0, 1, 2].map(i => (s[i] ? "★" : "☆")).join(" ")}</span><span className="sr-only">{s.filter(Boolean).length} Sterne</span>{laeuft(a.id) && <span className="text-muted"> · läuft</span>}</>
                        : <span className="text-muted">🔒 nach »{vor!.titel}«</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
