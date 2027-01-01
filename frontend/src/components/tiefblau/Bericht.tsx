/** Nach dem Auftrag: was geschah, warum, und von wo man es anders machen kann. */
import { useState } from "react";
import { zahl } from "@/lib/tiefblau/anzeige";
import { sternTexte, sterne, type Auftrag } from "@/lib/tiefblau/auftraege";
import { molmasse } from "@/lib/tiefblau/stoffe";
import { anteil, celsius, TAG } from "@/lib/tiefblau/schritt";
import { SEEGANG } from "@/lib/tiefblau/see";
import type { Raum, Zustand } from "@/lib/tiefblau/typen";
import { bild } from "./bilder";
import { FrageKarte } from "./FrageKarte";
import { LuftKurven } from "./Kurve";
import { Logbuch } from "./Logbuch";

/** Der Raum, in dem es am Ende am schlimmsten war: an den Grenzwerten gemessen. */
function schlimmster(z: Zustand): string {
  const not = (r: Raum) => Math.max(anteil(r, "CO2") / 0.04, (celsius(r.temperatur) - 20) / 14, (0.21 - anteil(r, "O2")) / 0.06);
  return [...z.raeume].sort((a, b) => not(b) - not(a))[0].id;
}

export function Bericht({ z, auftrag, naechster, vorhersage, erklaert, rekord, gespult, onErklaert, onSpulen, onNeu, onNochmal, onUebersicht, onNaechster }: {
  z: Zustand; auftrag: Auftrag; naechster: Auftrag | null; vorhersage: string | null; erklaert: boolean; rekord: number; gespult: boolean;
  /** Nur in der Offenen See: dieselbe Seekarte noch einmal oder eine andere */
  onNochmal?: (andere: boolean) => void;
  onErklaert: (id: string) => void; onSpulen: (t: number) => void; onNeu: () => void; onUebersicht?: () => void; onNaechster?: () => void;
}) {
  const [wahl, setWahl] = useState<string | null>(erklaert ? auftrag.erklaerung.richtig : null);
  const [raum, setRaum] = useState(() => schlimmster(z));
  const tage = Math.floor(z.t / TAG);
  const geschafft = z.ende === "geschafft";
  const s = sterne(auftrag, z, erklaert), text = sternTexte(auftrag);
  const antwort = auftrag.erklaerung.wahl.find(w => w.id === wahl);
  const tipp = auftrag.vorhersage.wahl.find(w => w.id === vorhersage), traf = vorhersage === auftrag.vorhersage.richtig;
  return (
    <section className="card p-0 overflow-hidden flex flex-col" aria-label="Bericht">
      <img src={bild(geschafft ? "ende-geschafft" : "ende-kapsel")} alt="" className="w-full h-36 sm:h-52 object-cover" />
      <div className="p-4 sm:p-6 flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-black">{z.see ? `🌊 ${tage} Tage auf offener See` : geschafft ? "⛴️ Das Boot ist da" : "🛟 Störfallbericht"}</h2>
          <p>{z.ereignisse.at(-1)?.text}</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 list-none p-0 m-0">
            {s.map((an, i) => <li key={text[i]} className={an ? "font-bold" : "text-muted"}><span aria-hidden>{an ? "★" : "☆"}</span> {text[i]}<span className="sr-only">: {an ? "erreicht" : "noch nicht"}</span></li>)}
          </ul>
          <p className="text-sm text-muted">Crew: {z.crew.length} · Lernstunden bei guter Luft: {zahl(z.lernstunden, 0)}{z.ernte > 0 && ` · Algenernte: ${zahl(z.ernte * molmasse("Nahrung"))} kg`} · Strom: {zahl(z.energie.geliefert / 3.6e6, 0)} kWh</p>
          {z.see && <p className="text-sm">{SEEGANG[z.see.stufe].name}, Seekarte {z.see.saat}: Mit derselben Nummer bekommen andere dieselbe See. {gespult ? "Nach dem Zurückspulen zählt ein Lauf nicht für den Rekord." : tage >= rekord ? "🏅 Das ist euer Rekord!" : `Euer Rekord: ${rekord} Tage.`}</p>}
          <div className="flex flex-wrap gap-2">
            {onNochmal && <><button type="button" className="btn-primary" onClick={() => onNochmal(false)}>Dieselbe See noch einmal</button><button type="button" className="btn-secondary" onClick={() => onNochmal(true)}>Andere Seekarte</button></>}
            {geschafft && naechster && onNaechster && <button type="button" className="btn-primary" onClick={onNaechster}>Weiter: {naechster.titel}</button>}
            <button type="button" className="btn-secondary" onClick={onNeu}>{z.see ? "Seegang wählen" : "Von vorn beginnen"}</button>
            {onUebersicht && <button type="button" className="btn-secondary" onClick={onUebersicht}>Zur Übersicht</button>}
          </div>
        </div>

        {!auftrag.frei && (
          <div className="flex flex-col gap-3 max-w-3xl">
            <FrageKarte frage={auftrag.erklaerung} gewaehlt={wahl} gesperrt={erklaert} onWahl={id => { setWahl(id); onErklaert(id); }} />
            {antwort && <p role="status" className={`text-sm font-semibold ${erklaert ? "text-ok" : "text-bad"}`}>{antwort.antwort}</p>}
            {erklaert && <div className="rounded-xl bg-page p-3 flex flex-col gap-1"><p className="font-bold">Merke: {auftrag.merke}</p><p className="text-sm text-muted">{auftrag.ausblick}</p></div>}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-3 min-w-0">
            <h3 className="font-bold">Was geschah</h3>
            <Logbuch ereignisse={z.ereignisse} onSpulen={onSpulen} neuestes={!!z.see} />
          </div>
          <div className="flex flex-col gap-3 min-w-0">
            <h3 className="font-bold">Das Logbuch zeigt jetzt alle Werte</h3>
            <div className="flex flex-wrap gap-2">{z.raeume.map(r => <button key={r.id} type="button" aria-pressed={raum === r.id} className={`chip ${raum === r.id ? "chip-on" : ""}`} onClick={() => setRaum(r.id)}>{r.name}</button>)}</div>
            <LuftKurven daten={z.verlauf[raum]} tage={z.see ? Math.max(6, Math.ceil(z.t / TAG)) : auftrag.tage} schmal />
            {tipp && <p className="text-sm">🔮 {tipp.antwort} {traf ? "Das passt." : "Vergleiche mit dem, was geschah."}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
