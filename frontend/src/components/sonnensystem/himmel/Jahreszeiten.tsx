"use client";
/**
 * Blatt »Jahreszeiten«: Tag im Jahr, Neigung der Achse und Ort einstellen und
 * sehen, was das mit Tageslänge, Sonnenhöhe und Energie macht. Der Abstand zur
 * Sonne steht immer daneben: er ist gerade nicht der Grund.
 */
import { useEffect, useRef, useState } from "react";
import { ERFURT, ORTE } from "@/lib/sonnensystem/himmel";
import {
  NEIGUNG_ERDE, WENDEPUNKTE, datumsText, deklination, jahreszeit, mittag, sonnenabstand, tagAusDatum, tagesenergie, tageslaenge,
} from "@/lib/sonnensystem/jahreszeiten";
import { JAHRES_AUFGABEN, JAHRES_FRAGEN } from "@/lib/sonnensystem/himmelsaufgaben";
import { Schalter } from "../Bedienung";
import { Lichtbuendel } from "./Lichtbuendel";
import { KeinWebgl, type HimmelsProps } from "./Mond";
import { Sonnenlauf } from "./Sonnenlauf";
import { Sonnenpost } from "./Sonnenpost";
import { Tagesdiagramm } from "./Tagesdiagramm";
import { Aufgaben, Kasten, Messwert, Regler } from "./Teile";
import { baueJahresBuehne } from "./jahresszene";
import { useBuehne } from "./useBuehne";

const zahl = (x: number, stellen = 1) => x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const stunden = (h: number) => {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
};
const uhr = (h: number) => `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")} Uhr`;

export default function Jahreszeiten({ geloest, onGeloest }: HimmelsProps) {
  const [tag, setTag] = useState(() => tagAusDatum(1, 5));
  const [neigung, setNeigung] = useState(NEIGUNG_ERDE);
  const [ortId, setOrtId] = useState(ERFURT.id);
  const [stunde, setStunde] = useState(12);
  const [linien, setLinien] = useState(true);
  const [laeuft, setLaeuft] = useState(false);
  const ort = ORTE.find(o => o.id === ortId)!;
  const dekl = deklination(tag, neigung), laenge = tageslaenge(ort.breite, dekl), m = mittag(ort.breite, dekl);

  const { ref, fehlt } = useBuehne(baueJahresBuehne, { tag, neigung, ort, stunde, linien, onTag: (t: number) => { setLaeuft(false); setTag(t); } });

  // Ein Jahr dauert vierundzwanzig Sekunden; gezeigt werden ganze Tage.
  const genau = useRef(tag);
  useEffect(() => {
    if (!laeuft) return;
    let id = 0, vor = performance.now();
    const schritt = (jetzt: number) => {
      id = requestAnimationFrame(schritt);
      genau.current = ((genau.current - 1 + (Math.min((jetzt - vor) / 1000, 0.1) * 365) / 24) % 365) + 1;
      vor = jetzt;
      setTag(Math.floor(genau.current));
    };
    id = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(id);
  }, [laeuft]);
  const waehleTag = (t: number) => { setLaeuft(false); setTag(t); };

  return (
    <div className="h-full overflow-y-auto overscroll-contain p-3 text-slate-100 flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
        <div className="flex flex-col gap-3 min-w-0">
          <div ref={ref} className="relative h-[min(54dvh,540px)] min-h-96 sm:min-h-72 rounded-2xl overflow-hidden border border-white/10 bg-black" role="img"
            aria-label={`Die Erde auf ihrer Bahn am ${datumsText(tag)} und aus der Nähe; die Sonne steht senkrecht über ${zahl(Math.abs(dekl))} Grad ${dekl >= 0 ? "Nord" : "Süd"}`}>
            {fehlt && <KeinWebgl />}
            <p className="absolute left-2 top-2 z-10 text-[11px] text-slate-300 pointer-events-none max-w-[48%]">
              Zieh die Erde auf ihrer Bahn. Die Achse zeigt immer in dieselbe Richtung. Größen nicht maßstäblich.
            </p>
            <div className="absolute left-2 bottom-2 z-10 flex flex-wrap gap-1">
              <Schalter an={linien} onClick={() => setLinien(x => !x)}>Wende- und Polarkreise</Schalter>
            </div>
          </div>
          <Kasten>
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <button onClick={() => { genau.current = tag; setLaeuft(x => !x); }} className="px-3 py-1.5 rounded-lg text-sm font-black bg-sky-400 text-slate-950 hover:bg-sky-300">
                {laeuft ? "⏸ Anhalten" : "▶ Ein Jahr ansehen"}
              </button>
              {WENDEPUNKTE.map(w => <Schalter key={w.id} an={tag === w.tag} onClick={() => waehleTag(w.tag)}>{datumsText(w.tag)}</Schalter>)}
              <select
                value={ortId} onChange={e => setOrtId(e.target.value)} aria-label="Ort" data-lexi="jahr-ort"
                className="ml-auto rounded-lg bg-slate-900 border border-white/15 px-2 py-1.5 text-sm font-bold text-slate-100 max-w-full"
              >
                {ORTE.map(o => <option key={o.id} value={o.id}>📍 {o.name}</option>)}
              </select>
            </div>
            <div className="grid gap-x-5 gap-y-2 sm:grid-cols-3">
              <Regler name="Tag im Jahr" kennung="jahr-tag" min={1} max={365} wert={tag} anzeige={datumsText(tag)} onWert={waehleTag} />
              <Regler name="Neigung der Erdachse" kennung="jahr-neigung" min={0} max={90} schritt={0.5} wert={neigung} anzeige={`${zahl(neigung)}°`} onWert={setNeigung}>
                <button type="button" onClick={() => setNeigung(NEIGUNG_ERDE)} className="text-[11px] text-sky-300 hover:underline">echte Neigung: 23,4°</button>
              </Regler>
              <Regler name="Uhrzeit am Ort" kennung="jahr-uhrzeit" min={0} max={24} schritt={0.25} wert={stunde} anzeige={uhr(stunde)} onWert={setStunde} />
            </div>
          </Kasten>
          <div className="grid gap-2 grid-cols-2 md:grid-cols-4">
            <Messwert name={jahreszeit(tag, ort.breite)} wert={stunden(laenge)} zusatz={laenge >= 24 ? "Mitternachtssonne" : laenge <= 0 ? "Polarnacht" : "hell am Tag"} />
            <Messwert name="Sonne mittags" wert={m.hoehe > 0 ? `${zahl(m.hoehe)}° hoch` : "geht nicht auf"} zusatz={m.hoehe > 0 ? (m.richtung === "senkrecht" ? "genau senkrecht" : `im ${m.richtung}`) : undefined} />
            <Messwert name="Energie am Tag" wert={`${zahl(tagesenergie(ort.breite, tag, neigung))} kWh/m²`} zusatz="ohne Luft und Wolken" />
            <Messwert name="Abstand zur Sonne" wert={`${zahl(sonnenabstand(tag) / 1e6)} Mio. km`} zusatz="für alle Orte gleich" />
          </div>
        </div>
        <Aufgaben stellen={JAHRES_AUFGABEN} fragen={JAHRES_FRAGEN} zustand={{ tag, neigung, ort }} geloest={geloest} onGeloest={onGeloest} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2 items-start">
        <Kasten titel={`Der Weg der Sonne über ${ort.name.replace(/ \(.*/, "")}`}>
          <Sonnenlauf breite={ort.breite} dekl={dekl} stunde={stunde} name={ort.name} />
        </Kasten>
        <Kasten titel="Dasselbe Licht, mehr Boden">
          <Lichtbuendel hoehe={m.hoehe} />
        </Kasten>
      </div>
      <Kasten titel="Das ganze Jahr">
        <Tagesdiagramm breite={ort.breite} neigung={neigung} tag={tag} onTag={waehleTag} name={ort.name} />
      </Kasten>
      <Sonnenpost geloest={geloest} onGeloest={onGeloest} />
    </div>
  );
}
