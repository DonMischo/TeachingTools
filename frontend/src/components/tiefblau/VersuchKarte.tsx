/** Ein Versuch im Labor: vermuten, zusehen, erklären. Erst die passende Erklärung schaltet das Gerät frei. */
import { useState } from "react";
import type { Versuch } from "@/lib/tiefblau/versuche";
import { FrageKarte } from "./FrageKarte";
import { VersuchBild } from "./VersuchBild";

export function VersuchKarte({ versuch, fertig, onFertig, onZu }: {
  versuch: Versuch; fertig: boolean; onFertig: (ersteVermutung: string | null) => void; onZu: () => void;
}) {
  const [vermutet, setVermutet] = useState<string | null>(null);
  const [warum, setWarum] = useState<string | null>(null);
  const gesehen = vermutet !== null || fertig;
  const verstanden = warum === versuch.warum.richtig;
  const antwort = versuch.warum.wahl.find(w => w.id === warum);
  return (
    <section className="card p-4 flex flex-col gap-4" aria-label={`Versuch: ${versuch.titel}`}>
      <div className="flex items-start gap-2"><h2 className="text-lg font-black">🧪 {versuch.titel}</h2><button type="button" className="chip ml-auto" onClick={onZu}>Zurück zur Station</button></div>
      <div className="flex gap-4 items-center flex-wrap sm:flex-nowrap"><VersuchBild id={versuch.id} nachher={gesehen} /><p className="text-sm">{gesehen ? versuch.ergebnis : versuch.aufbau}</p></div>
      {!gesehen ? <FrageKarte frage={versuch.vorher} onWahl={setVermutet} /> : (
        <>
          {vermutet && <p className="text-sm text-muted">{versuch.vorher.wahl.find(w => w.id === vermutet)!.antwort}</p>}
          <FrageKarte frage={versuch.warum} gewaehlt={warum} gesperrt={verstanden}
            onWahl={id => { setWarum(id); if (id === versuch.warum.richtig) onFertig(vermutet); }} />
          {antwort && <p role="status" className={`text-sm font-semibold ${verstanden ? "text-ok" : "text-bad"}`}>{antwort.antwort}</p>}
          {verstanden && <div className="flex items-center gap-3 flex-wrap"><p className="font-bold">🔓 {versuch.schaltetFrei}</p><button type="button" className="btn-primary" onClick={onZu}>Weiter</button></div>}
        </>
      )}
    </section>
  );
}
