"use client";
/** Spiel »Paare«: 60 Sekunden lang zu f den Graphen von f′ finden. */
import { useEffect, useState } from "react";
import Plot, { FARBE } from "@/components/bausteine/oberstufe/Plot";
import { usePfad } from "@/components/bausteine/oberstufe/Lernpfad";
import { paar, type Kurvenpaar } from "@/lib/analysis/spiele";
import { Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";

const neu = () => paar(new Wuerfel(Math.floor(Math.random() * 1e9)));
export default function Paare() {
  const { spielEnde, best } = usePfad();
  const [p, setP] = useState<Kurvenpaar | null>(null), [zeit, setZeit] = useState(60), [punkte, setPunkte] = useState(0), [wahl, setWahl] = useState<number | null>(null), [fertig, setFertig] = useState(false);
  const laeuft = p !== null && !fertig;
  useEffect(() => { if (!laeuft || wahl !== null) return; const t = setInterval(() => setZeit(z => Math.max(0, z - 1)), 1000); return () => clearInterval(t); }, [laeuft, wahl]);
  useEffect(() => { if (zeit === 0 && laeuft) { setFertig(true); spielEnde("paare", punkte, `Paare: ${punkte} Punkte`); } }, [zeit, laeuft, punkte, spielEnde]);
  const start = () => { setP(neu()); setZeit(60); setPunkte(0); setWahl(null); setFertig(false); };
  if (!p || fertig) return <div className="flex flex-col items-start gap-3">{fertig && <p className="text-lg font-bold" role="status">Zeit um: {punkte} Punkte. Bestwert: {Math.max(best.paare ?? 0, punkte)}</p>}<p className="text-sm">Richtig bringt 5 Punkte, falsch kostet 3. Während du die Erklärung liest, steht die Uhr.</p><button type="button" className="btn-primary" onClick={start}>{fertig ? "Noch einmal" : "Los"}</button></div>;
  const nimm = (i: number) => { if (wahl !== null) return; setWahl(i); setPunkte(q => Math.max(0, q + (i === p.richtig ? 5 : -3))); };
  return <div className="flex flex-col gap-3">
    <div className="flex items-center gap-4 font-bold tabular-nums"><span>⏱ {zeit} s</span><span>{punkte} Punkte</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-page"><div className="h-full bg-accent" style={{ width: `${(zeit / 60) * 100}%` }} /></div></div>
    <div className="mx-auto w-full max-w-md"><Plot label="Graph von f" breite={400} hoehe={220} x={[-3, 3]} y={[-3, 3]} yName="f" kurven={[{ f: p.f, breite: 4 }]} /></div>
    <p className="text-center font-bold">Welcher Graph ist f′?</p>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{p.wahl.map((g, i) => <button key={i} type="button" onClick={() => nimm(i)} disabled={wahl !== null} aria-label={`Graph ${"ABCD"[i]}`}
      className={`rounded-xl border-2 bg-surface p-1 ${wahl === null ? "border-line hover:border-accent" : i === p.richtig ? "border-ok bg-ok/10" : i === wahl ? "border-bad bg-bad/10" : "border-line opacity-50"}`}><Plot label={`Auswahl ${"ABCD"[i]}`} breite={260} hoehe={190} x={[-3, 3]} y={[-3, 3]} yName="" kurven={[{ f: g, farbe: FARBE.d }]} /><b>{"ABCD"[i]}</b></button>)}</div>
    {wahl !== null && <div className="flex flex-wrap items-center gap-3" role="status"><p className={`font-bold ${wahl === p.richtig ? "text-ok" : "text-bad"}`}>{wahl === p.richtig ? "Richtig!" : `Es war ${"ABCD"[p.richtig]}.`}</p><p className="text-sm">{p.warum}</p><button type="button" className="btn-primary" autoFocus onClick={() => { setP(neu()); setWahl(null); }}>Weiter</button></div>}
  </div>;
}
