/** Aufbruch in die Offene See: Seegang und Nummer der Seekarte wählen. */
import { useState } from "react";
import type { Auftrag } from "@/lib/tiefblau/auftraege";
import { SEEGANG } from "@/lib/tiefblau/see";
import type { Seegang } from "@/lib/tiefblau/typen";
import { bild } from "./bilder";

export const KARTEN = 9999;
export const neueKarte = () => 1 + Math.floor(Math.random() * KARTEN);

export function SeeStart({ auftrag, rekorde, onStart, onUebersicht }: { auftrag: Auftrag; rekorde: Record<string, number>; onStart: (saat: number, stufe: Seegang) => void; onUebersicht?: () => void }) {
  const [stufe, setStufe] = useState<Seegang>("rau"), [karte, setKarte] = useState(() => String(neueKarte()));
  const nr = Number(karte), ok = Number.isInteger(nr) && nr >= 1 && nr <= KARTEN;
  return (
    <section className="card p-0 overflow-hidden max-w-3xl" aria-label={auftrag.titel}>
      <img src={bild("auftrag-offen")} alt="" className="w-full h-44 sm:h-60 object-cover" />
      <div className="p-4 sm:p-6 flex flex-col gap-5">
        <h2 className="text-xl font-black">{auftrag.icon} {auftrag.titel}</h2>
        <div className="flex flex-col gap-2">{auftrag.lage.map(s => <p key={s}>{s}</p>)}<p className="font-bold">🎯 {auftrag.ziel}</p></div>
        <fieldset className="border-0 p-0 m-0 grid gap-2 sm:grid-cols-3">
          <legend className="font-bold mb-2">Wie rau soll es werden?</legend>
          {(Object.keys(SEEGANG) as Seegang[]).map(s => (
            <button key={s} type="button" aria-pressed={stufe === s} onClick={() => setStufe(s)} className={`text-left rounded-xl border px-3 py-2.5 flex flex-col gap-1 ${stufe === s ? "border-line-active bg-surface-hover" : "border-line bg-surface hover:bg-surface-hover"}`}>
              <span className="font-bold">{SEEGANG[s].name}</span><span className="text-sm text-muted">{SEEGANG[s].text}</span>
              {!!rekorde[s] && <span className="text-sm mt-auto">🏅 {rekorde[s]} Tage</span>}
            </button>
          ))}
        </fieldset>
        <div className="flex flex-col gap-2">
          <label htmlFor="seekarte" className="font-bold">Seekarte Nummer</label>
          <div className="flex gap-2"><input id="seekarte" inputMode="numeric" value={karte} onChange={e => setKarte(e.target.value.replace(/\D/g, "").slice(0, 4))} className="input w-28 tabular-nums" /><button type="button" className="btn-secondary" onClick={() => setKarte(String(neueKarte()))}>🎲 Andere</button></div>
          <p className="text-sm text-muted">Gleiche Nummer und gleicher Seegang, gleiches Wetter: So könnt ihr dieselbe See gegeneinander spielen.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={!ok} onClick={() => onStart(nr, stufe)}>Ablegen</button>
          {onUebersicht && <button type="button" className="btn-secondary" onClick={onUebersicht}>Zur Übersicht</button>}
        </div>
      </div>
    </section>
  );
}
