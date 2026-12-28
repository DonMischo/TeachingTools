"use client";
/**
 * Gemeinsame Teile der Blätter Mond, Finsternisse und Jahreszeiten.
 * Alles liegt auf der dunklen Weltraumbühne, deshalb feste Farben (wie Bedienung.tsx).
 */
import { useMemo, useState, type ReactNode } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import type { Frage, Stellaufgabe } from "@/lib/sonnensystem/himmelsaufgaben";

/** Fläche für einen Abschnitt; `titel` steht als Überschrift darüber. */
export function Kasten({ titel, children, className = "" }: { titel?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-white/10 bg-slate-950/60 p-3 ${className}`}>
      {titel && <h3 className="text-sm font-black text-slate-100 mb-2">{titel}</h3>}
      {children}
    </section>
  );
}

/** Ein Regler mit Namen links und Wert rechts. `kennung` hört Lexi (geaendert:<kennung>). */
export function Regler({ name, kennung, wert, min, max, schritt = 1, anzeige, onWert, children }: {
  name: string; kennung: string; wert: number; min: number; max: number; schritt?: number;
  anzeige: ReactNode; onWert: (w: number) => void;
  /** Marken unter dem Regler */
  children?: ReactNode;
}) {
  return (
    <label className="block text-xs text-slate-300">
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-bold">{name}</span>
        <span className="text-slate-100 font-black tabular-nums">{anzeige}</span>
      </span>
      <input
        type="range" min={min} max={max} step={schritt} value={wert} data-lexi={kennung} aria-label={name}
        onChange={e => onWert(Number(e.target.value))} className="w-full accent-sky-400"
      />
      {children}
    </label>
  );
}

/** Eine große Zahl mit Beschriftung. */
export function Messwert({ name, wert, zusatz }: { name: string; wert: ReactNode; zusatz?: ReactNode }) {
  return (
    <div className="rounded-xl bg-white/5 px-3 py-2 min-w-0">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{name}</div>
      <div className="text-lg font-black text-slate-50 leading-tight tabular-nums">{wert}</div>
      {zusatz && <div className="text-[11px] text-slate-400">{zusatz}</div>}
    </div>
  );
}

/** Immer dieselbe, aber nicht verräterische Reihenfolge je Frage. */
function gemischt(f: Frage): string[] {
  let s = [...f.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const l = [...f.antworten];
  for (let i = l.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1_103_515_245) + 12_345) >>> 0;
    const j = Math.floor((s / 4_294_967_296) * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/**
 * Die Aufgaben eines Blatts: oben je ein Symbol, darunter die gewählte.
 * Stell-Aufgaben prüfen die Bühne auf Knopfdruck — nicht von selbst, sonst
 * löst sie, wer nur den Regler einmal durchzieht.
 */
export function Aufgaben<Z>({ stellen, fragen, zustand, geloest, onGeloest }: {
  stellen: Stellaufgabe<Z>[];
  fragen: Frage[];
  zustand: Z;
  geloest: readonly string[];
  onGeloest: (id: string) => void;
}) {
  const alle = useMemo(() => [...stellen, ...fragen], [stellen, fragen]);
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [tipp, setTipp] = useState<string | null>(null);
  const [falsch, setFalsch] = useState<string[]>([]);
  // Ohne eigene Wahl die erste offene; ist alles gelöst, die erste.
  const aktiv = alle.find(a => a.id === gewaehlt) ?? alle.find(a => !geloest.includes(a.id)) ?? alle[0];
  const fertig = geloest.includes(aktiv.id);
  const naechste = alle.find(a => a.id !== aktiv.id && !geloest.includes(a.id));
  const waehle = (id: string) => { setGewaehlt(id); setTipp(null); setFalsch([]); };
  const loese = () => { setGewaehlt(aktiv.id); setTipp(null); onGeloest(aktiv.id); };

  return (
    <Kasten titel={<>Aufgaben <span className="text-slate-400 font-bold">{alle.filter(a => geloest.includes(a.id)).length} von {alle.length}</span></>}>
      <div className="flex flex-wrap gap-1 mb-2">
        {alle.map(a => (
          <button
            key={a.id} onClick={() => waehle(a.id)} title={a.titel} aria-label={`Aufgabe ${a.titel}${geloest.includes(a.id) ? " (gelöst)" : ""}`}
            aria-pressed={a.id === aktiv.id}
            className={`relative w-9 h-9 rounded-lg text-lg ${a.id === aktiv.id ? "bg-sky-400/25 ring-1 ring-sky-300/60" : "bg-white/5 hover:bg-white/10"}`}
          >
            {a.icon}
            {geloest.includes(a.id) && <span className="absolute -right-0.5 -top-1 text-xs text-emerald-300 font-black">✓</span>}
          </button>
        ))}
      </div>

      {aktiv.art === "stellen" ? (
        <>
          <p className="text-sm text-slate-100 font-bold">{aktiv.auftrag}</p>
          {!fertig && (
            <button
              className="mt-2 px-3 py-1.5 rounded-lg text-sm font-black bg-sky-400 text-slate-950 hover:bg-sky-300"
              onClick={() => (aktiv.pruefe(zustand) ? loese() : setTipp(aktiv.tipp))}
            >Prüfen</button>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-slate-100 font-bold">{aktiv.frage}</p>
          <div className="mt-2 flex flex-col gap-1">
            {gemischt(aktiv).map(a => {
              const richtig = a === aktiv.antworten[0], daneben = falsch.includes(a);
              return (
                <button
                  key={a} disabled={fertig || daneben}
                  onClick={() => (richtig ? loese() : (setFalsch(f => [...f, a]), setTipp("Das ist es nicht. Schau noch einmal auf die Bühne und probier eine andere Antwort.")))}
                  className={`text-left text-sm px-3 py-2 rounded-lg border ${
                    fertig && richtig ? "border-emerald-400/70 bg-emerald-400/15 text-emerald-100"
                      : daneben ? "border-rose-400/50 bg-rose-400/10 text-rose-200 line-through"
                        : "border-white/10 bg-white/5 text-slate-200 enabled:hover:bg-white/10 disabled:opacity-60"
                  }`}
                >{a}</button>
              );
            })}
          </div>
        </>
      )}
      <Tipp text={fertig ? null : tipp}><p className="mt-2 text-sm text-amber-200">💡 {tipp}</p></Tipp>
      {fertig && (
        <div className="mt-2 rounded-lg bg-emerald-400/10 border border-emerald-400/30 px-3 py-2 text-sm text-emerald-50" role="status">
          <b>✓ Gelöst.</b> {aktiv.erklaerung}
          {naechste && (
            <button className="block mt-1.5 text-xs font-black text-sky-200 hover:underline" onClick={() => waehle(naechste.id)}>Nächste Aufgabe →</button>
          )}
        </div>
      )}
    </Kasten>
  );
}
