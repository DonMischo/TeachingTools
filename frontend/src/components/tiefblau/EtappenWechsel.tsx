/** Zwischen zwei Etappen: verstehen, was gerade gelungen ist, und vermuten, was kommt. */
import { useState } from "react";
import { etappen } from "@/lib/tiefblau/etappen";
import type { Zustand } from "@/lib/tiefblau/typen";
import { bild } from "./bilder";
import { FrageKarte } from "./FrageKarte";

export function EtappenWechsel({ z, nr, erklaert, vorhersage, lage, onErklaert, onWeiter, onUebersicht }: {
  z: Zustand;
  /** Die Etappe, die jetzt beginnt; die davor ist geschafft. */
  nr: number;
  erklaert: boolean; vorhersage?: string; lage: string[];
  onErklaert: (id: string) => void; onWeiter: (vorhersage: string | null) => void; onUebersicht?: () => void;
}) {
  const alt = etappen()[nr - 1], neu = etappen()[nr];
  const [warum, setWarum] = useState<string | null>(erklaert && alt ? alt.erklaerung.richtig : null);
  const [tipp, setTipp] = useState<string | null>(null);
  const antwort = alt?.erklaerung.wahl.find(w => w.id === warum), damals = alt?.vorhersage.wahl.find(w => w.id === vorhersage);
  const allein = !!alt && !z.bau!.hilfen.includes(nr - 1);
  return (
    <div className="flex flex-col gap-4 max-w-3xl">
      {alt && (
        <section className="card p-4 sm:p-6 flex flex-col gap-4" aria-label="Etappe geschafft">
          <h2 className="text-xl font-black">✓ Geschafft: {alt.titel}</h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 list-none p-0 m-0">
            {([[allein, "Ohne Hilfe vom Festland"], [erklaert, "Du kannst es erklären"]] as const).map(([an, text]) => <li key={text} className={an ? "font-bold" : "text-muted"}><span aria-hidden>{an ? "★" : "☆"}</span> {text}<span className="sr-only">: {an ? "erreicht" : "noch nicht"}</span></li>)}
          </ul>
          {damals && <p className="text-sm">🔮 {damals.antwort} {vorhersage === alt.vorhersage.richtig ? "Das passt." : "Vergleiche mit dem, was geschah."}</p>}
          <FrageKarte frage={alt.erklaerung} gewaehlt={warum} gesperrt={erklaert} onWahl={id => { setWarum(id); onErklaert(id); }} />
          {antwort && <p role="status" className={`text-sm font-semibold ${erklaert ? "text-ok" : "text-bad"}`}>{antwort.antwort}</p>}
          {erklaert && <p className="rounded-xl bg-page p-3 font-bold">Merke: {alt.merke}</p>}
        </section>
      )}
      <section className="card p-0 overflow-hidden" aria-label="Nächste Etappe">
        <img src={bild(neu ? `auftrag-${neu.bild}` : "ende-geschafft")} alt="" className="w-full h-44 sm:h-56 object-cover" />
        <div className="p-4 sm:p-6 flex flex-col gap-4">
          <h2 className="text-xl font-black">{neu ? `Etappe ${nr + 1}: ${neu.titel}` : "Deine Station steht auf eigenen Beinen"}</h2>
          {nr === 0 && lage.map(s => <p key={s}>{s}</p>)}
          {neu ? <>
            {neu.lage.map(s => <p key={s}>{s}</p>)}
            <FrageKarte frage={neu.vorhersage} gewaehlt={tipp} onWahl={setTipp} />
            <p className="text-sm text-muted">Eine falsche Vermutung kostet nichts. Am Ende der Etappe vergleichst du sie mit dem, was geschah.</p>
          </> : <p>Alle acht Etappen sind geschafft. Das Boot fährt wieder, und du kannst weiterbauen, solange du willst. Im Unterricht wird jetzt geforscht: Das bringt neue Maschinen.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" disabled={!!neu && !tipp} onClick={() => onWeiter(tipp)}>{nr ? "Weiterbauen" : "Station übernehmen"}</button>
            {onUebersicht && <button type="button" className="btn-secondary" onClick={onUebersicht}>Zur Übersicht</button>}
          </div>
        </div>
      </section>
    </div>
  );
}
