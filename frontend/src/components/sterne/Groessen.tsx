"use client";
/** Blatt 2: vom Neutronenstern bis zu den größten Sternen, maßstäblich neben der Sonne */
import { useMemo, useState } from "react";
import { Regler } from "@/components/bausteine/Lernteile";
import { useSimMelden } from "@/hooks/useSimStand";
import { dichte, KOERPER, RINGE, type Himmelskoerper } from "@/lib/sterne/koerper";
import { css, R_SONNE_KM, zahl } from "@/lib/sterne/modell";
import { dazu, type BlattProps } from "@/lib/sterne/sitzung";
import type { Ansicht, Koerper } from "@/lib/sterne/szene";
import { Sternbild } from "./Sternbild";

const RATEN = ["sirius", "arktur", "rigel", "beteigeuze"].map(id => KOERPER.find(k => k.id === id)!), SONNE = KOERPER.find(k => k.id === "sonne")!;
const alsKoerper = (k: Himmelskoerper, x: number, name = k.name): Koerper => ({ id: k.id, name, R: k.R, T: k.T, art: k.art, x });
/** Der gewählte Körper um x = 0, links die Sonne, dazu ein Nachbar aus der Reihe. `sonne`: Sonne statt Stern im Blick */
export function reihe(i: number, sonne: boolean): Ansicht {
  const k = KOERPER[i], l: Koerper[] = [alsKoerper(k, 0)], klein = k.R < .5; if (k !== SONNE) l.push(alsKoerper(SONNE, -(sonne && k.R > 1 ? k.R + 2.1 : k.R * 1.12 + 1 + Math.max(.25, Math.min(1, k.R) * .5))));
  if (klein) { const e = KOERPER[2]; if (k !== e && k.R > .001) l.push({ ...alsKoerper(e, k.R * 1.3 + e.R * 1.3), id: "erde" }); }
  const s = l.find(x => x.id === "sonne"); if (sonne && s) { if (k.R > 1) s.hof = 2; return { koerper: l, blick: 1, mitte: s.x + (k.R > 1 ? .9 : .3), weite: 3.4, neigung: .1, winkel: k.R > 1 ? -.42 : .12 }; }
  return { koerper: l, blick: k.R, mitte: k === SONNE ? 0 : k.R > .5 ? -(k.R > 4 ? .22 * k.R : .5 * k.R + .55) : k.id === "siriusb" ? .0085 : 0, weite: k.id === "siriusb" ? 4 : k.R < 4 && k.R > .5 && k !== SONNE ? 3.8 : 3, ringe: k.R > 100 ? RINGE : [], neigung: .14 };
}
const kommt = (n: number) => n >= 1 ? `${zahl(n, 3)}-mal so breit wie die Sonne` : `${zahl(1 / n, 3)} davon passen nebeneinander in die Sonne`;
export default function Groessen({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [i, setI] = useState(KOERPER.indexOf(SONNE)), [sonne, setSonne] = useState(false), k = KOERPER[i], a = useMemo(() => reihe(i, sonne), [i, sonne]);
  const [r, setR] = useState(0), [log, setLog] = useState(.5), [auf, setAuf] = useState(false), q = RATEN[r], tipp = Math.round(10 ** log), f = Math.max(tipp / q.R, q.R / tipp), geheim = !auf && fortschritt.geloest.indexOf("schaetzen") < 0;
  const geh = (n: number) => { setI(Math.max(0, Math.min(KOERPER.length - 1, n))); melden.erkundet(`Größe: ${KOERPER[Math.max(0, Math.min(KOERPER.length - 1, n))].name}`, "groessen"); };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-3">
        <Sternbild titel={`${k.name} neben der Sonne, maßstäblich`} ansicht={() => a} />
        <section className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2"><button type="button" className="btn" disabled={i === 0} onClick={() => geh(i - 1)}>← kleiner</button><button type="button" className="btn btn-primary" disabled={i === KOERPER.length - 1} onClick={() => geh(i + 1)}>größer →</button>
            <button type="button" className="btn" aria-pressed={sonne} disabled={k === SONNE} onClick={() => setSonne(!sonne)}>{sonne ? "⭐ Zurück zum Stern" : "☀️ Zur Sonne hinfliegen"}</button></div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Himmelskörper">{KOERPER.map((x, n) => <button key={x.id} type="button" aria-pressed={n === i} onClick={() => geh(n)} className={`chip ${n === i ? "chip-on" : ""}`}><span aria-hidden className="mr-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: x.art === "planet" ? "rgb(70 130 200)" : css(x.T) }} />{x.name.replace(/^(Neutronenstern|Weißer Zwerg) /, "")}</button>)}</div>
        </section>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <section className="card flex flex-col gap-2 p-4" aria-live="polite">
          <h2 className="font-bold">{k.name}</h2>{k === SONNE ? <p className="text-2xl font-bold">1 Sonnenradius</p> : <p className="text-xl font-bold tabular-nums">{kommt(k.R)}</p>}<p className="text-sm">{k.text}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm"><dt className="text-muted">Durchmesser</dt><dd className="tabular-nums">{zahl(k.R * 2 * R_SONNE_KM / (k.R > 720 ? 1e9 : k.R > .72 ? 1e6 : 1), 2)} {k.R > 720 ? "Milliarden km" : k.R > .72 ? "Millionen km" : "km"}</dd>
            {k.spanne && <><dt className="text-muted">Unsicher</dt><dd>{k.spanne}{/\d$/.test(k.spanne) && " Sonnenradien"}</dd></>}
            <dt className="text-muted">Masse</dt><dd className="tabular-nums">{k.M < .01 ? "1/333 000" : `etwa ${zahl(k.M)}-mal`} Sonne</dd><dt className="text-muted">Dichte</dt><dd className="tabular-nums">{dichte(k) < 1.2 ? `${zahl(1.2 / dichte(k), 1)}-mal dünner als Luft` : dichte(k) > 1e8 ? "ein Teelöffel wiegt " + (dichte(k) > 1e15 ? `${zahl(dichte(k) * 5e-6 / 1e12, 1)} Milliarden Tonnen` : `${zahl(dichte(k) * 5e-6 / 1000, 1)} Tonnen`) : `${zahl(dichte(k) / 1000)}-mal Wasser`}</dd></dl>
          {k.R > 200 && <p className="text-sm font-bold">Ein Riesenstern ist kein Riese an Gewicht: Er ist aufgebläht.</p>}
        </section>
        <section className="card flex flex-col gap-2 p-4">
          <h2 className="font-bold">Schätz mal: {q.name}</h2><p className="text-sm">{q.id === "beteigeuze" ? "Der rote Schulterstern im Orion." : q.text} Wie viele Sonnen passen nebeneinander hinein?</p>
          <Regler name="Dein Tipp" wert={log} von={0} bis={3.4} schritt={.02} sagt={`${zahl(tipp)} Sonnen`} onChange={x => { setLog(x); }} disabled={auf} />
          <div className="flex flex-wrap gap-2">{!auf ? <button type="button" className="btn btn-primary" onClick={() => { setAuf(true); setSonne(false); geh(KOERPER.indexOf(q)); const ok = f < 1.6; melden.geloest("schaetzen", ok, `${q.name}: ${tipp} statt ${Math.round(q.R)}`); if (ok) aendere(x => ({ ...x, geloest: dazu(x.geloest, "schaetzen") })); }}>Auflösen</button> : <button type="button" className="btn" onClick={() => { setAuf(false); setLog(.5); setR((r + 1) % RATEN.length); }}>Nächster Stern</button>}</div>
          <p role="status" className={`text-sm ${auf ? (f < 1.6 ? "text-ok" : "text-bad") : "text-muted"}`}>{auf ? `${f < 1.6 ? "✓ Gut geschätzt." : f < 4 ? "✗ Die Richtung stimmt." : "✗ Weit daneben, das geht fast allen so."} Es sind etwa ${zahl(q.R, 2)}.` : geheim ? "Erst schätzen, dann nachsehen." : ""}</p>
        </section>
        <p className="text-xs text-muted">Größen und Abstände zur Sonne sind maßstäblich, nur die Lücken nicht: In Wirklichkeit liegen Lichtjahre dazwischen. Je nach Messung nennen Fachleute andere Werte. Die Ringe zeigen, wie weit unsere Planetenbahnen reichen.</p>
      </div>
    </div>
  );
}
