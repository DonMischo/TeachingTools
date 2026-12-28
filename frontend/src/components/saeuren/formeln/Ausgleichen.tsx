"use client";
/** Teil A von »Formeln«: so viele Einheiten Säure und Hydroxid wählen, dass kein H⁺ und kein OH⁻ übrig bleibt. */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import {
  BASEN, faelltAus, formelgleichung, gibtEs, neutralisation, SAEUREN, uebrig, wortgleichung, type BaseF, type SaeureF,
} from "@/lib/saeuren/formeln";
import { dazu, type BlattProps } from "@/lib/saeuren/sitzung";
import { PAARE, Raster } from "./Raster";
import { Szene } from "./Szene";

const MAX = 6;

function Zaehler({ titel, formel, wert, setze }: { titel: string; formel: string; wert: number; setze: (n: number) => void }) {
  return (
    <div role="group" aria-label={titel} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2">
      <span className="text-sm"><b>{formel}</b> <span className="text-muted">{titel}</span></span>
      <span className="flex items-center gap-2">
        <button type="button" className="btn-secondary size-10" aria-label={`Weniger ${titel}`} disabled={wert <= 1} onClick={() => setze(wert - 1)}>−</button>
        <output className="w-6 text-center text-lg font-extrabold">{wert}</output>
        <button type="button" className="btn-secondary size-10" aria-label={`Mehr ${titel}`} disabled={wert >= MAX} onClick={() => setze(wert + 1)}>+</button>
      </span>
    </div>
  );
}

/** Was nach dem Zusammengießen übrig ist */
export function restSatz(h: number, oh: number): string {
  if (h) return `${h} H⁺ ${h === 1 ? "bleibt" : "bleiben"} übrig: noch sauer`;
  if (oh) return `${oh} OH⁻ ${oh === 1 ? "bleibt" : "bleiben"} übrig: noch basisch`;
  return "Nichts bleibt übrig: neutral";
}

export function Ausgleichen({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [s, setS] = useState<SaeureF>(SAEUREN[0]);
  const [b, setB] = useState<BaseF>(BASEN[0]);
  const [menge, setMenge] = useState({ s: 1, b: 1 });
  const [gemischt, setGemischt] = useState(false);
  const rest = uebrig(s, b, menge.s, menge.b), n = neutralisation(s, b);
  const glatt = gemischt && !rest.h && !rest.oh;
  const faktor = glatt ? menge.s / n.saeuren : 1;
  const satz = restSatz(rest.h, rest.oh);

  const neu = (saeure: SaeureF, base: BaseF) => { setS(saeure); setB(base); setMenge({ s: 1, b: 1 }); setGemischt(false); };
  const setze = (teil: "s" | "b", wert: number) => { setMenge({ ...menge, [teil]: wert }); setGemischt(false); };
  const aufgabe = () => {
    const offen = PAARE.filter(p => !fortschritt.salze.includes(p.key) && p.key !== `${b.id}+${s.id}`);
    const topf = offen.length ? offen : PAARE;
    const p = topf[Math.floor(Math.random() * topf.length)];
    neu(p.s, p.b);
  };
  const giesse = () => {
    const ok = !rest.h && !rest.oh;
    setGemischt(true);
    melden.geloest("salz", ok, ok ? formelgleichung(s, b) : `${menge.s} ${s.formel} + ${menge.b} ${b.formel}: ${satz}`);
    if (ok) aendere(alt => ({ ...alt, salze: dazu(alt.salze, `${b.id}+${s.id}`) }));
  };
  const tipp = !gemischt || glatt ? null
    : rest.h ? `Jedes ${b.formel} bringt ${b.oh} OH⁻ mit. Nimm so viel Lauge, dass jedes H⁺ einen Partner hat.`
      : `Jedes ${s.formel} bringt ${s.h} H⁺ mit. Nimm so viel Säure, dass jedes OH⁻ einen Partner hat.`;
  const gesperrt = SAEUREN.some(x => !gibtEs(x, b)) || BASEN.some(x => !gibtEs(s, x));

  return (
    <div className="flex flex-col gap-4">
      <section className="card grid items-start gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-xl lg:order-1">
          <Szene s={s} b={b} saeuren={menge.s} basen={menge.b} gemischt={gemischt} faellt={faelltAus(s, b)}
            label={`${menge.s} mal ${s.formel} und ${menge.b} mal ${b.formel}.${gemischt ? ` ${satz}` : ""}`} />
        </div>
        <div className="flex flex-col gap-3 lg:order-2">
          <p className="text-sm">Wähle Säure und Lauge. Wie viel brauchst du von jeder, damit weder H⁺ noch OH⁻ übrig bleibt?</p>
          <div role="group" aria-label="Säure wählen" className="flex flex-wrap gap-1.5">
            {SAEUREN.map(x => (
              <button key={x.id} type="button" disabled={!gibtEs(x, b)} aria-pressed={x === s} onClick={() => neu(x, b)}
                className={`chip ${x === s ? "chip-on" : ""} disabled:opacity-40`}>{x.name} {x.formel}</button>
            ))}
          </div>
          <div role="group" aria-label="Hydroxid wählen" className="flex flex-wrap gap-1.5">
            {BASEN.map(x => (
              <button key={x.id} type="button" disabled={!gibtEs(s, x)} aria-pressed={x === b} onClick={() => neu(s, x)}
                className={`chip ${x === b ? "chip-on" : ""} disabled:opacity-40`}>{x.name} {x.formel}</button>
            ))}
          </div>
          {gesperrt && <p className="text-xs text-muted">Ausgegraut: Aluminiumcarbonat und Aluminiumsulfit gibt es in Wasser nicht, sie zerfallen gleich wieder.</p>}
          <div className="flex flex-col gap-2">
            <Zaehler titel={s.name} formel={s.formel} wert={menge.s} setze={w => setze("s", w)} />
            <Zaehler titel={b.name} formel={b.formel} wert={menge.b} setze={w => setze("b", w)} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary" disabled={gemischt} onClick={giesse}>Zusammengießen</button>
            <button type="button" className="btn-secondary" onClick={aufgabe}>Aufgabe geben</button>
          </div>
          {gemischt && <p role="status" className={`font-extrabold ${glatt ? "text-ok" : "text-warn"}`}>{satz}</p>}
          {glatt && (
            <div className="rounded-xl border border-ok/40 bg-ok/10 p-3 flex flex-col gap-1">
              <p className="text-lg font-extrabold">{formelgleichung(s, b)}</p>
              <p className="text-sm">{wortgleichung(s, b)}</p>
              <p className="text-sm text-muted">Der Kern jeder Neutralisation: <b>H⁺ + OH⁻ → H₂O</b></p>
              <p className="text-sm">{faelltAus(s, b)
                ? `${n.name} löst sich kaum: Es sinkt als weißer Feststoff zu Boden.`
                : `${n.name} (${n.formel}) bleibt als Ionen im Wasser gelöst. Dampft das Wasser ab, bleibt das Salz zurück.`}</p>
              {faktor > 1 && <p className="text-sm text-accent">Du hast das {faktor}-Fache genommen: Die Gleichung lässt sich durch {faktor} kürzen.</p>}
            </div>
          )}
          <Tipp text={tipp} titel="✋ Noch nicht" />
        </div>
      </section>
      <Raster geloest={fortschritt.salze} onWahl={neu} />
    </div>
  );
}
