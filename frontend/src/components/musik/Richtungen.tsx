"use client";
/** Blatt »Richtungen«: Musikrichtungen der Welt, zu filtern nach Region und nach dem Instrument, das darin klingt. */
import { useMemo, useState } from "react";
import { INSTRUMENTE, STILE, inRegion, passt } from "@/lib/musik/daten";
import type { Region, Stil } from "@/lib/musik/typen";
import { HEUTE, platz } from "@/lib/musik/zeitleiste";
import { RegionWahl, Suchfeld } from "./Filter";
import { useAbspielen } from "./Hoerprobe";
import { Marken, useOeffnen } from "./Verweis";

type Folge = "alter" | "name";
const FOLGEN: Record<Folge, (a: Stil, b: Stil) => number> = {
  alter: (a, b) => (a.von ?? HEUTE) - (b.von ?? HEUTE) || a.name.localeCompare(b.name, "de"),
  name: (a, b) => a.name.localeCompare(b.name, "de"),
};
const genutzt = new Set(STILE.flatMap(s => s.instrumente));
const AUSWAHL = INSTRUMENTE.filter(i => genutzt.has(i.id)).sort((a, b) => a.name.localeCompare(b.name, "de"));

function Karte({ s, gehoert }: { s: Stil; gehoert: (name: string) => void }) {
  const oeffnen = useOeffnen(), { laeuft, umschalten } = useAbspielen(s.ton?.datei, () => gehoert(s.name));
  const a = platz(s.von ?? HEUTE) * 100, b = platz(s.bis ?? HEUTE) * 100;
  return (
    <article className="card flex flex-col gap-3 overflow-hidden p-0">
      <div className="flex gap-3">
        {s.bild && <img src={s.bild.datei.replace(".webp", "-k.webp")} alt="" loading="lazy" className="h-32 w-28 shrink-0 object-cover" />}
        <div className={`flex min-w-0 flex-1 flex-col gap-1 py-3 pr-3 ${s.bild ? "" : "pl-4"}`}>
          <button type="button" onClick={() => oeffnen(s.id)} lang="de" className="text-left text-lg font-bold leading-tight underline decoration-accent decoration-2 underline-offset-4 hyphens-auto">{s.name}</button>
          <p className="text-xs text-muted">{s.ort}, {s.zeit}</p>
          <p className="text-sm leading-snug">{s.kurz}</p>
        </div>
      </div>
      <div className="mt-auto flex flex-col gap-3 px-3 pb-3">
        <Marken ids={s.instrumente.slice(0, 3)} />
        <div className="flex items-center gap-3">
          {s.ton && <button type="button" onClick={umschalten} aria-pressed={laeuft} aria-label={`${s.name} ${laeuft ? "anhalten" : "anhören"}`} className={`${laeuft ? "btn-primary" : "btn-secondary"} min-h-11 shrink-0`}>{laeuft ? "Anhalten" : "Anhören"}</button>}
          <span className="relative h-1.5 flex-1 rounded-full bg-line" title={`Auf der Zeitachse: ${s.zeit}`}>
            <span className="absolute inset-y-0 rounded-full bg-accent" style={{ left: `${Math.min(a, 98)}%`, width: `${Math.max(2, b - a)}%` }} />
          </span>
        </div>
      </div>
    </article>
  );
}

export default function Richtungen({ gehoert }: { gehoert: (name: string) => void }) {
  const [region, setRegion] = useState<Region | null>(null);
  const [instrument, setInstrument] = useState("");
  const [suche, setSuche] = useState("");
  const [ton, setTon] = useState(false);
  const [folge, setFolge] = useState<Folge>("alter");
  const liste = useMemo(() => STILE.filter(s => inRegion(s, region) && passt(s.id, suche) && (!instrument || s.instrumente.includes(instrument)) && (!ton || s.ton)).sort(FOLGEN[folge]),
    [region, instrument, suche, ton, folge]);
  const alles = () => { setRegion(null); setInstrument(""); setSuche(""); setTon(false); };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 md:grid-cols-2">
        <Suchfeld wert={suche} setzen={setSuche} platzhalter="Richtung oder Land suchen" />
        <select className="input min-h-11 text-base" aria-label="Nur mit diesem Instrument" value={instrument} onChange={e => setInstrument(e.target.value)}>
          <option value="">mit jedem Instrument</option>
          {AUSWAHL.map(i => <option key={i.id} value={i.id}>mit {i.name}</option>)}
        </select>
        <div className="md:col-span-2"><RegionWahl wahl={region} setzen={setRegion} /></div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-bold" role="status">{liste.length === 1 ? "1 Richtung" : `${liste.length} Richtungen`}</p>
        {(region || instrument || suche || ton) && <button type="button" onClick={alles} className="btn-secondary">Alle zeigen</button>}
        <label className="flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" checked={ton} onChange={e => setTon(e.target.checked)} />nur mit Aufnahme</label>
        <label className="ml-auto flex items-center gap-2 text-sm text-muted">Reihenfolge
          <select className="input w-auto" value={folge} onChange={e => setFolge(e.target.value as Folge)}><option value="alter">die älteste zuerst</option><option value="name">nach Name</option></select>
        </label>
      </div>
      {liste.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(min(21rem,100%),1fr))] gap-3">{liste.map(s => <Karte key={s.id} s={s} gehoert={gehoert} />)}</div>
        : <p className="card p-6 text-center text-muted">Dazu gibt es hier noch keine Richtung. Nimm einen Filter weg oder suche nach einem anderen Wort.</p>}
    </div>
  );
}
