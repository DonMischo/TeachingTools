"use client";
import { useMemo, useState } from "react";
import { erzeuge, gleichstand, zeilen } from "@/lib/hacking/terminal";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const STUFEN = [5, 6, 7] as const;

export default function Terminal({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const [links, setLinks] = useState(4);
  const [log, setLog] = useState<string[]>([]);
  const [punkte, setPunkte] = useState(0);
  const { erg, melde } = useEnde(onEnde);
  const r = useMemo(() => erzeuge(zufall(seed + stufe), STUFEN[stufe]), [seed, stufe]);
  const stuecke = useMemo(() => zeilen(zufall(seed * 3 + stufe), r.woerter), [seed, stufe, r]);
  const versucht = new Set(log.map(l => l.split(" ")[1]));

  const rate = (w: string) => {
    if (erg || versucht.has(w)) return;
    const t = gleichstand(w, r.passwort);
    if (t === r.laenge) {
      const neu = punkte + 100 + links * 80;
      if (stufe === STUFEN.length - 1) { setPunkte(neu); melde(true, neu, `Alle drei Terminals geknackt – das letzte Passwort war ${r.passwort}.`); return; }
      setPunkte(neu); setStufe(s => s + 1); setLinks(4); setLog([]);
      return;
    }
    setLog(l => [...l, `> ${w} ${t}/${r.laenge}`]);
    if (links - 1 <= 0) melde(false, 0, `Terminal gesperrt. Das Passwort war ${r.passwort}.`);
    setLinks(x => x - 1);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>TERMINAL {stufe + 1}/{STUFEN.length}</span><span>VERSUCHE: {"▮".repeat(Math.max(0, links))}{"▯".repeat(Math.max(0, 4 - links))}</span><span>PUNKTE: {punkte}</span></div>
      <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
        <div className="hx-box p-3 hx-mono text-sm leading-7 overflow-x-auto" role="group" aria-label="Terminal mit Wörtern">
          {stuecke.map((z, i) => (
            <div key={i} className="whitespace-pre">
              <span className="opacity-40">0x{(0xf4a0 + i * 24).toString(16).toUpperCase()} </span>
              {z.map((s, k) => s.wort
                ? <button key={k} onClick={() => rate(s.wort!)} disabled={!!erg || versucht.has(s.wort)}
                    className="hx-glow font-black px-0.5 rounded hover:bg-[color:var(--hx-dim)] disabled:opacity-35 disabled:line-through">{s.text}</button>
                : <span key={k} className="opacity-55">{s.text}</span>)}
            </div>
          ))}
        </div>
        <div className="hx-box p-3 hx-mono text-sm flex flex-col gap-1 min-h-40">
          <div className="opacity-70 text-xs mb-1">PROTOKOLL</div>
          {log.length === 0 && <div className="opacity-50">Wähle ein Wort.</div>}
          {log.map((l, i) => <div key={i}>{l}</div>)}
          <p className="text-xs opacity-60 mt-auto pt-3">Zahl = Stellen, an denen das Wort mit dem Passwort übereinstimmt.</p>
        </div>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
