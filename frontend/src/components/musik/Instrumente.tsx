"use client";
/** Blatt »Instrumente«: Was schwingt? Woher? Karte und Bildwand zeigen immer dieselbe Auswahl. */
import { useMemo, useState } from "react";
import { INSTRUMENTE, inRegion, passt } from "@/lib/musik/daten";
import { KLASSEN, SPIELARTEN, type Instrument, type Klasse, type Region } from "@/lib/musik/typen";
import { RegionWahl, Suchfeld } from "./Filter";
import { Schwingung } from "./Schwingung";
import { useOeffnen } from "./Verweis";
import { Weltkarte } from "./Weltkarte";

type Folge = "name" | "alter";
const FOLGEN: Record<Folge, (a: Instrument, b: Instrument) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, "de"),
  alter: (a, b) => (a.jahr ?? 9999) - (b.jahr ?? 9999) || a.name.localeCompare(b.name, "de"),
};

function Karte({ i }: { i: Instrument }) {
  const oeffnen = useOeffnen();
  return (
    <button type="button" onClick={() => oeffnen(i.id)} className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface text-left hover:border-accent">
      <span className="relative block aspect-4/3 w-full overflow-hidden bg-page">
        {i.bild ? <img src={i.bild.datei.replace(".webp", "-k.webp")} alt="" loading="lazy" className={`h-full w-full ${i.bild.hoch ? "object-contain py-1.5" : "object-cover"}`} />
          : <span className="grid h-full place-items-center text-muted"><Schwingung klasse={i.klasse} className="h-20 w-20" /></span>}
        <span className="absolute bottom-1.5 left-1.5 grid h-9 w-9 place-items-center rounded-lg bg-surface text-fg group-hover:bg-accent group-hover:text-accent-fg"><Schwingung klasse={i.klasse} className="h-7 w-7" /></span>
        {i.ton && <span className="absolute bottom-1.5 right-1.5 rounded-lg bg-surface px-2 py-1 text-xs font-bold">Mit Ton</span>}
      </span>
      <span className="flex flex-1 flex-col gap-0.5 p-2.5">
        <span className="font-bold leading-tight hyphens-auto" lang="de">{i.name}</span>
        <span className="text-xs text-muted">{i.ort}</span>
      </span>
    </button>
  );
}

export default function Instrumente() {
  const oeffnen = useOeffnen();
  const [klasse, setKlasse] = useState<Klasse | null>(null);
  const [spielart, setSpielart] = useState<string | null>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const [suche, setSuche] = useState("");
  const [ton, setTon] = useState(false);
  const [folge, setFolge] = useState<Folge>("name");

  const ohneKlasse = useMemo(() => INSTRUMENTE.filter(i => inRegion(i, region) && passt(i.id, suche) && (!ton || i.ton)), [region, suche, ton]);
  const liste = useMemo(() => ohneKlasse.filter(i => (!klasse || i.klasse === klasse) && (!spielart || i.spielart === spielart)).sort(FOLGEN[folge]), [ohneKlasse, klasse, spielart, folge]);
  const treffer = new Set(liste.map(i => i.id));
  const spielarten = klasse ? [...new Set(INSTRUMENTE.filter(i => i.klasse === klasse).map(i => i.spielart))] : [];
  const gefiltert = !!(klasse || region || suche || ton);
  const alles = () => { setKlasse(null); setSpielart(null); setRegion(null); setSuche(""); setTon(false); };

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="was-schwingt" className="flex flex-col gap-2">
        <h2 id="was-schwingt" className="text-lg font-black">Was schwingt?</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {(Object.keys(KLASSEN) as Klasse[]).map(k => {
            const an = klasse === k, n = ohneKlasse.filter(i => i.klasse === k).length;
            return (
              <button key={k} type="button" aria-pressed={an} onClick={() => { setKlasse(an ? null : k); setSpielart(null); }}
                className={`flex items-center gap-3 rounded-xl border p-3 text-left ${an ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface hover:border-accent"}`}>
                <Schwingung klasse={k} className="h-12 w-12 shrink-0" />
                <span className="min-w-0"><span className="block font-bold leading-tight">{KLASSEN[k].schwingt}</span><span className={`block text-xs ${an ? "" : "text-muted"}`}>{KLASSEN[k].name} · {n}</span></span>
              </button>
            );
          })}
        </div>
        {klasse && <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-2 text-sm text-muted">{KLASSEN[klasse].text}</span>
          {spielarten.length > 1 && spielarten.map(s => (
            <button key={s} type="button" aria-pressed={spielart === s} onClick={() => setSpielart(spielart === s ? null : s)} className={`chip min-h-8 ${spielart === s ? "chip-on" : ""}`}>{SPIELARTEN[s]}</button>
          ))}
        </div>}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-center">
        <div className="card overflow-hidden p-2">
          <Weltkarte punkte={INSTRUMENTE.map(i => ({ id: i.id, name: i.name, lat: i.lat, lon: i.lon, an: treffer.has(i.id) }))} waehle={oeffnen} />
        </div>
        <div className="flex flex-col gap-3">
          <Suchfeld wert={suche} setzen={setSuche} platzhalter="Instrument oder Land suchen" />
          <RegionWahl wahl={region} setzen={setRegion} />
          <label className="flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" checked={ton} onChange={e => setTon(e.target.checked)} />nur mit Aufnahme</label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <p className="font-bold" role="status">{liste.length === 1 ? "1 Instrument" : `${liste.length} Instrumente`}</p>
        {gefiltert && <button type="button" onClick={alles} className="btn-secondary">Alle zeigen</button>}
        <label className="ml-auto flex items-center gap-2 text-sm text-muted">Reihenfolge
          <select className="input w-auto" value={folge} onChange={e => setFolge(e.target.value as Folge)}><option value="name">nach Name</option><option value="alter">das älteste zuerst</option></select>
        </label>
      </div>
      {liste.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(min(10rem,100%),1fr))] gap-3">{liste.map(i => <Karte key={i.id} i={i} />)}</div>
        : <p className="card p-6 text-center text-muted">Dazu gibt es hier noch kein Instrument. Nimm einen Filter weg oder suche nach einem anderen Wort.</p>}
    </div>
  );
}
