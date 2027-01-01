/** Die Station im Querschnitt, auf dem Handy als Stockwerke übereinander. Jeder Raum ist ein Knopf, damit Finger, Maus und Tastatur gleich gut gehen. */
import type { CSSProperties } from "react";
import { AMPEL_TEXT, befinden, co2Ampel, leuteIn, o2Ampel, prozent, sensorIn, stillstand, tempAmpel, zahl, type Ampel } from "@/lib/tiefblau/anzeige";
import { RAEUME } from "@/lib/tiefblau/auftraege";
import { GERAETE } from "@/lib/tiefblau/geraete";
import { bauplaetze } from "@/lib/tiefblau/lauf";
import { anteil, celsius, einsaetze, stundeVon } from "@/lib/tiefblau/schritt";
import { komplett, stundenVon } from "@/lib/tiefblau/werkstatt";
import type { Geraet, Raum, Zustand } from "@/lib/tiefblau/typen";
import { bild } from "./bilder";
import "./tiefblau.css";

const AMPEL_KLASSE: Record<Ampel, string> = { gut: "bg-ok", achtung: "bg-warn", gefahr: "bg-bad" };
const AMPEL_ZEICHEN: Record<Ampel, string> = { gut: "✓", achtung: "!", gefahr: "✕" };

export function Lampe({ ampel, name }: { ampel: Ampel; name: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <span aria-hidden className={`inline-grid place-items-center size-4 rounded-full text-[10px] font-black text-black ${AMPEL_KLASSE[ampel]}`}>{AMPEL_ZEICHEN[ampel]}</span>
      {name}<span className="sr-only">: {AMPEL_TEXT[ampel]}</span>
    </span>
  );
}

const platz = (spalte: number, zeile: number) => ({ "--s": spalte + 1, "--z": zeile + 1 }) as CSSProperties;
const PLATZ = "sm:[grid-column:var(--s)] sm:[grid-row:var(--z)]";

function GeraetBild({ z, g }: { z: Zustand; g: Geraet }) {
  const steht = stillstand(z, g);
  return (
    <span title={`${GERAETE[g.art].name}${steht ? `: ${steht}` : ""}`} className="relative block">
      <img src={bild(`geraet-${g.art}`)} alt="" draggable={false} className={`tb-geraet w-12 h-14 sm:w-14 sm:h-16 object-contain object-bottom ${steht ? "tb-steht" : g.art === "sensor" ? "" : "tb-laeuft"}`} />
      {steht && <span aria-hidden className="absolute -right-0.5 bottom-0 grid place-items-center size-4 rounded-full bg-black/70 text-[9px]">{g.defekt ? "🔧" : "⏸"}</span>}
      {g.klappert && !g.defekt && <span title={`${GERAETE[g.art].name} klappert`} className="absolute -right-0.5 top-0 grid place-items-center size-4 rounded-full bg-amber-400 text-black text-[11px] font-black">!</span>}
    </span>
  );
}

function RaumBild({ z, r, an, nacht, mitWerten, onRaum }: { z: Zustand; r: Raum; an: boolean; nacht: boolean; mitWerten: boolean; onRaum: () => void }) {
  const wo = einsaetze(z), tut = new Map(z.crew.map((p, i) => [p.id, wo[i].arbeit?.was]));
  const plaene = (z.bau?.projekte ?? []).flatMap(p => (p.art === "geraet" && p.raum === r.id ? [p] : []));
  const leute = leuteIn(z, r.id), b = befinden(r), sensor = sensorIn(z, r.id), geraete = z.geraete.filter(g => g.raum === r.id);
  const grad = celsius(r.temperatur);
  const links = z.raeume.some(x => x.zeile === r.zeile && x.spalte === r.spalte - 1);
  const oben = z.raeume.some(x => x.spalte === r.spalte && x.zeile === r.zeile - 1);
  return (
    <div className={`relative flex ${PLATZ}`} style={platz(r.spalte, r.zeile)}>
      {links && <span aria-hidden className="hidden sm:block absolute -left-3 bottom-6 h-16 w-3" style={{ background: "#8fa9b5" }} />}
      {oben && <span aria-hidden className="hidden sm:block absolute -top-3 left-1/2 -ml-8 h-3 w-16" style={{ background: "#8fa9b5" }} />}
      <button type="button" onClick={onRaum} aria-pressed={an}
        aria-label={`${r.name}, ${leute.length ? `${leute.map(p => p.name).join(", ")}: ${b.text}` : "leer"}${geraete.length ? `, Geräte: ${geraete.map(g => GERAETE[g.art].name).join(", ")}` : ""}`}
        className="tb-raum relative w-full min-h-44 sm:min-h-72 rounded-2xl overflow-hidden text-left text-white border-4 flex"
        style={{ backgroundImage: `url(${bild(`raum-${r.art}`)})`, backgroundColor: "#2b5468", borderColor: an ? "var(--border-selected)" : "#8fa9b5" }}>
        <span className={`tb-schatten ${nacht ? "tb-nacht" : ""} flex-1 min-w-0 p-3 flex flex-col gap-1.5`}>
          <span className="font-bold text-base leading-tight">{r.name}</span>
          <span className="text-xs flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
            {!sensor ? <span className="opacity-90">keine Messwerte</span> : <>
              <Lampe ampel={co2Ampel(anteil(r, "CO2"))} name={mitWerten ? `CO₂ ${prozent(anteil(r, "CO2"))}` : "CO₂"} />
              <Lampe ampel={o2Ampel(anteil(r, "O2"))} name={mitWerten ? `O₂ ${prozent(anteil(r, "O2"))}` : "O₂"} />
              <Lampe ampel={tempAmpel(grad)} name={mitWerten ? `${zahl(grad, 0)} °C` : "Wärme"} />
            </>}
          </span>
          <span className="mt-auto flex flex-col gap-1">
            {leute.length > 0 && b.stufe > 0 && <span className="self-start rounded-lg px-2 py-0.5 text-xs font-bold bg-white text-black">{b.gesicht} {b.text}</span>}
            <span className="flex flex-wrap items-end gap-x-1 gap-y-1">
              {geraete.map(g => <GeraetBild key={g.id} z={z} g={g} />)}
              {plaene.map(p => (
                <span key={p.id} title={`${GERAETE[p.geraet].name}: im Bau`} className="relative block rounded-lg border-2 border-dashed border-white/60">
                  <img src={bild(`geraet-${p.geraet}`)} alt="" draggable={false} className="w-11 h-12 sm:w-12 sm:h-14 object-contain object-bottom opacity-40" />
                  <span aria-hidden className="absolute inset-x-0 bottom-0 h-1.5 bg-black/60"><span className="block h-full bg-amber-400" style={{ width: `${Math.min(1, p.getan / stundenVon(p)) * 100}%` }} /></span>
                </span>
              ))}
              <span className="ml-auto flex items-end">
                {leute.map((p, i) => (
                  <span key={p.id} title={p.name} className="relative block" style={{ marginLeft: i && leute.length > 3 ? -14 : 0 }}>
                    <img src={bild(`crew-${p.id}`)} alt="" draggable={false} className="tb-person h-20 sm:h-28 w-auto" style={{ animationDelay: `${-i * 0.9}s` }} />
                    {tut.get(p.id) && <span aria-hidden className="absolute -top-2 right-0 text-sm">{tut.get(p.id) === "bergen" ? "🦾" : "🔧"}</span>}
                    {nacht && r.art === "schlaf" && b.stufe < 2 && <span aria-hidden className="absolute -top-2 right-0 text-xs">💤</span>}
                  </span>
                ))}
              </span>
            </span>
          </span>
        </span>
      </button>
    </div>
  );
}

const BLASEN = [[6, 0, 5], [18, 3.5, 3], [33, 6, 4], [52, 1.8, 3], [67, 5, 5], [81, 2.6, 4], [94, 7, 3]];

export function Buehne({ z, gewaehlt, onRaum, mitWerten, onPlatz }: {
  z: Zustand; gewaehlt: string; onRaum: (id: string) => void; mitWerten: boolean;
  /** Nur wenn angebaut werden darf: wählt einen freien Platz. */
  onPlatz?: (p: { spalte: number; zeile: number }) => void;
}) {
  const h = stundeVon(z.t), nacht = h >= 21 || h < 7;
  const frei = onPlatz ? bauplaetze(z) : [], neubau = (z.bau?.projekte ?? []).flatMap(p => (p.art === "raum" ? [p] : []));
  const spalten = Math.max(...[...z.raeume, ...frei, ...neubau].map(r => r.spalte)) + 1;
  return (
    <div className="relative rounded-2xl p-3 sm:p-5 overflow-hidden" style={{ background: `#0b2f45 url(${bild("meer")}) center / cover` }}>
      {BLASEN.map(([x, s, g]) => <span key={x} aria-hidden className="tb-blase absolute bottom-0 rounded-full border border-white/60 opacity-0" style={{ left: `${x}%`, width: g * 2, height: g * 2, animationDelay: `${s}s` }} />)}
      <div className={`relative grid gap-3 ${z.raeume.length > 3 ? "grid-cols-2" : ""} sm:grid-cols-[repeat(var(--spalten),minmax(0,1fr))]`} style={{ "--spalten": spalten } as CSSProperties}>
        {z.raeume.map(r => <RaumBild key={r.id} z={z} r={r} an={gewaehlt === r.id} nacht={nacht} mitWerten={mitWerten} onRaum={() => onRaum(r.id)} />)}
        {neubau.map(p => (
          <div key={p.id} className={`${PLATZ} relative overflow-hidden min-h-20 sm:min-h-72 rounded-2xl border-4 border-dashed border-amber-400/80 text-white p-3 flex flex-col justify-end gap-1`} style={{ ...platz(p.spalte, p.zeile), background: `linear-gradient(rgb(4 18 30 / .7), rgb(4 18 30 / .7)), url(${bild(`raum-${p.raumart}`)}) center / cover` }}>
            <span className="font-bold">🏗️ {RAEUME[p.raumart].name}</span>
            <span className="text-xs">{komplett(p) ? `Aufbau ${Math.floor(Math.min(1, p.getan / stundenVon(p)) * 100)} %` : "wartet auf Teile"}</span>
          </div>
        ))}
        {frei.map(p => (
          <button key={`${p.spalte}-${p.zeile}`} type="button" onClick={() => onPlatz!(p)} aria-label={`Raum anbauen: ${p.zeile ? "unten" : "oben"}, Platz ${p.spalte + 1}`}
            className={`${PLATZ} min-h-14 sm:min-h-72 rounded-2xl border-2 border-dashed border-white/50 text-white/90 hover:bg-white/10 font-bold`} style={platz(p.spalte, p.zeile)}>
            ＋ Raum
          </button>
        ))}
      </div>
    </div>
  );
}
