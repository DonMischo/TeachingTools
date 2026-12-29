"use client";
/** Blatt 3: Welches Gemisch bringt zuerst 60 Kugeln hinüber? Erst tippen, dann zusehen. */
import { useMemo, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { RENNEN, TEMPO, ZIEL } from "@/lib/berg/faelle";
import { dazu, type BlattProps } from "@/lib/berg/sitzung";
import { Schar } from "@/lib/berg/teilchen";
import { useTakt } from "@/components/bausteine/useTakt";
import { zeichneBerg } from "./zeichne";

/** In den Daten steht der Sieger immer unter b; hier wechselt die Seite, sonst wäre rechts immer richtig */
export const TAUSCH = [false, true, true, false, true, false];

export default function Wettrennen({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [nr, setNr] = useState(0), [versuch, setVersuch] = useState(0), [tipp, setTipp] = useState<0 | 1 | null>(null), [laeuft, setLaeuft] = useState(false), [sieger, setSieger] = useState<0 | 1 | null>(null), [stand, setStand] = useState([0, 0]);
  const r = RENNEN[nr], f = useMemo(() => TAUSCH[nr] ? { ...r, a: r.b, b: r.a } : r, [r, nr]), paar = useMemo(() => [new Schar({ ...f.a, seed: versuch * 2 + 11 }), new Schar({ ...f.b, seed: versuch * 2 + 12 })], [f, versuch]), bilder = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)], seit = useRef(0);
  useTakt(dt => {
    if (laeuft) {
      // In kleinen Schritten abwechselnd, damit beim Ziel keine Bahn einen Vorsprung hat
      let ziel: 0 | 1 | null = null; for (let k = 0; k < 4 && ziel === null; k++) { paar[0].rechne(dt * TEMPO / 4); paar[1].rechne(dt * TEMPO / 4); const [a, b] = [paar[0].drueben, paar[1].drueben]; if (a >= ZIEL || b >= ZIEL) ziel = a > b ? 0 : 1; }
      seit.current += dt; if (seit.current > .15 || ziel !== null) { seit.current = 0; setStand([paar[0].drueben, paar[1].drueben]); }
      if (ziel !== null) { setLaeuft(false); setSieger(ziel); const ok = ziel === tipp; melden.geloest("rennen", ok, `${f.a.name} gegen ${f.b.name}: getippt auf ${[f.a, f.b][tipp ?? 0].name}, gewonnen hat ${[f.a, f.b][ziel].name}`); if (ok) aendere(x => ({ geloest: dazu(x.geloest, "rennen"), rennen: dazu(x.rennen, f.id) })); }
    }
    bilder.forEach((b, i) => zeichneBerg(b.current, paar[i], { beschriften: b.current ? b.current.clientWidth > 380 : false }));
  });
  const geh = (n: number) => { setNr(n); setVersuch(v => v + 1); setTipp(null); setSieger(null); setLaeuft(false); setStand([0, 0]); };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Rennen">{RENNEN.map((x, i) => <button key={x.id} type="button" aria-pressed={i === nr} onClick={() => geh(i)} className={`chip ${i === nr ? "chip-on" : ""}`}>{fortschritt.rennen.includes(x.id) ? "✓ " : ""}{i + 1}</button>)}</div>
      <p className="font-bold">{f.frage} Wer hat zuerst {ZIEL} Kugeln drüben?</p>
      <div className="grid gap-4 md:grid-cols-2">{([f.a, f.b] as const).map((v, i) => (
        <section key={i} className={`card flex min-w-0 flex-col gap-3 p-3 ${sieger === i ? "border-ok/40" : ""}`}>
          <h2 className="flex justify-between gap-2 font-bold"><span>{sieger === i ? "🏆 " : ""}{v.name}</span><span className="tabular-nums text-muted">{stand[i]} / {ZIEL}</span></h2>
          <canvas ref={bilder[i]} role="img" aria-label={`Energiediagramm mit Kugeln: ${v.name}`} className="w-full rounded-xl" style={{ aspectRatio: "16 / 9" }} />
          <div className="h-2.5 overflow-hidden rounded-full bg-page"><div className="h-full bg-accent" style={{ width: `${Math.min(100, stand[i] / ZIEL * 100)}%` }} /></div>
          <button type="button" disabled={laeuft || sieger !== null} aria-pressed={tipp === i} onClick={() => { setTipp(i as 0 | 1); setLaeuft(true); }} className={tipp === i ? "btn-primary" : "btn-secondary"}>{tipp === i ? "✓ Mein Tipp" : `Ich tippe auf »${v.name}«`}</button>
        </section>))}</div>
      <div role="status" className="min-h-12">{sieger !== null ? <div className="card flex flex-col gap-3 p-4"><p className={`font-bold ${sieger === tipp ? "text-ok" : "text-bad"}`}>{sieger === tipp ? "Richtig getippt!" : `Knapp daneben gedacht: »${[f.a, f.b][sieger].name}« war schneller.`}</p><p className="text-sm">{f.warum}</p>
        <div className="flex flex-wrap gap-2">{nr < RENNEN.length - 1 && <button type="button" className="btn-primary" onClick={() => geh(nr + 1)}>Nächstes Rennen</button>}<button type="button" className="btn-secondary" onClick={() => geh(nr)}>Noch einmal</button></div></div>
        : <p className="text-sm text-muted">{laeuft ? "Das Rennen läuft …" : "Mit deinem Tipp startet das Rennen. Der Ausgang steht nicht fest, die Kugeln bewegen sich wirklich zufällig."}</p>}</div>
    </div>
  );
}
