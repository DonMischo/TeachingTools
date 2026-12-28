"use client";
/** Blatt »Planetenwache«: das Spiel über lib/klima/wache.ts. */
import { useEffect, useRef, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { eisbedeckung, mittel, WARM, zustand } from "@/lib/klima/eisplanet";
import type { BlattProps } from "@/lib/klima/sitzung";
import {
  EREIGNISSE, HEBEL, KRAFT, neueSaat, neuesSpiel, RUNDEN, RUSS, sterne, warnung, wertung, wuerfel, ziehe, type Hebel, type Spiel, type Zug,
} from "@/lib/klima/wache";
import { Globus } from "./Globus";
import { useTakt } from "./useTakt";
import { analyse } from "./wache/analyse";
import { Kurve, Rohr, Thermometer } from "./wache/Instrumente";

const PULT = "rounded-2xl border border-white/15 bg-black/85 p-3 text-white shadow-xl";
const RAT = "Was du am CO₂ drehst, kommt erst nach und nach an. Steuere früh und schau, was noch nachwirkt.";
const stern = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);
const grund = (v: Zug) => v.zustand === "schneeball" ? "Die Erde ist ganz zugefroren."
  : v.punkte === 4 ? "Grüne Zone." : v.punkte === 2 ? "Nur im gelben Bereich." : v.temperatur < 5 ? "Viel zu kalt." : "Viel zu heiß.";

export default function Wache({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [spiel, setSpiel] = useState<Spiel | null>(null);
  const [saat, setSaat] = useState(0);
  const [hebel, setHebel] = useState<Hebel>(0);
  const [russ, setRuss] = useState(false);
  const [anim, setAnim] = useState<{ von: number[]; p: number } | null>(null);
  const [rat, setRat] = useState(false);
  const jetzt = useRef<Spiel | null>(null);

  useTakt(dt => setAnim(a => (a && a.p + dt < 1 ? { ...a, p: a.p + dt } : null)), !!anim);

  const beginne = (s: number) => {
    const neu = neuesSpiel(wuerfel(s));
    jetzt.current = neu;
    setSaat(s); setSpiel(neu); setHebel(0); setRuss(false); setAnim(null); setRat(false);
  };
  const neu = () => beginne(neueSaat(Math.random));
  const weiter = () => {
    const alt = jetzt.current;
    if (!alt || alt.vorbei) return;
    const neu = ziehe(alt, hebel, russ);
    jetzt.current = neu;
    setSpiel(neu); setHebel(0); setRuss(false);
    const still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setAnim(still ? null : { von: alt.t, p: 0 });
    if (neu.vorbei) {
      const p = wertung(neu);
      melden.gespielt("wache", p, `${p} von 100, ${sterne(p)} Sterne`);
      aendere(f => ({ ...f, wache: Math.max(f.wache, p) }));
    }
  };

  // Enter springt weiter: frei auf der Seite oder auf einem schon gewählten Hebel.
  const taste = useRef(weiter);
  useEffect(() => { taste.current = weiter; });
  const laeuft = !!spiel && !spiel.vorbei;
  useEffect(() => {
    if (!laeuft) return;
    const f = (e: KeyboardEvent) => {
      const ziel = e.target as HTMLElement;
      const gewaehlt = ziel.dataset?.enter !== undefined && ziel.getAttribute("aria-pressed") === "true";
      if (e.key !== "Enter" || e.repeat || (ziel !== document.body && !gewaehlt)) return;
      e.preventDefault();
      taste.current();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [laeuft]);

  const verlauf = spiel?.verlauf ?? [];
  const draussen = laeuft && verlauf.length >= 2 && verlauf.slice(-2).every(v => v.punkte < 4);
  useHilfeAngebot({
    wann: draussen, schluessel: `klima-wache-${saat}`, titel: "🛰️ Rat der Wache",
    text: "Zwei Runden außerhalb der grünen Zone. Magst du einen Rat?", ja: "Ja, einen Rat", onJa: () => setRat(true),
  });

  if (!spiel) {
    return (
      <div className="grid items-center gap-3 lg:grid-cols-2">
        <Globus eis={WARM} drehen licht={0.94} className="h-[18rem] sm:h-[26rem]" label="Die junge Erde" />
        <section className={`${PULT} flex flex-col gap-3 p-5`}>
          <h2 className="text-xl font-extrabold">🛰️ Planetenwache</h2>
          <p className="text-sm">Vor 700 Millionen Jahren scheint die Sonne schwächer als heute und wird langsam heller. Du wachst {RUNDEN} Sprünge zu je 10 Millionen Jahren über die Erde.</p>
          <p className="text-sm">Halte sie zwischen 10 und 18 °C, mit nur {KRAFT} Kraft, {RUSS} Ladungen Ruß und Hebeln, die erst mit Verspätung wirken.</p>
          <button type="button" className="btn-primary self-start" onClick={neu}>Wache beginnen</button>
          {fortschritt.wache > 0 && <p className="text-sm text-white/70">Bestwert: {fortschritt.wache} von 100 {stern(sterne(fortschritt.wache))}</p>}
        </section>
      </div>
    );
  }

  const t = anim ? anim.von.map((v, i) => v + (spiel.t[i] - v) * anim.p) : spiel.t;
  const letzter = verlauf[verlauf.length - 1];
  const globus = (
    <Globus eis={t} drehen licht={spiel.sonne / 100} className="h-[18rem] sm:h-[21rem] xl:h-[26rem]"
      label={`Erde mit ${z(eisbedeckung(t), 0)} % Eis`} />
  );

  if (spiel.vorbei) {
    const p = wertung(spiel);
    return (
      <div className="grid items-start gap-3 lg:grid-cols-2">
        <div className="min-w-0">{globus}</div>
        <section className={`${PULT} flex min-w-0 flex-col gap-3 p-5`}>
          <h2 className="text-lg font-extrabold">Ende der Wache</h2>
          <p role="status" className="text-3xl font-extrabold">{p} von 100 <span aria-label={`${sterne(p)} von 3 Sternen`}>{stern(sterne(p))}</span></p>
          <p className="text-sm">{analyse(verlauf)}</p>
          <Kurve verlauf={verlauf} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={neu}>Noch einmal</button>
            <button type="button" className="rounded-xl border border-white/40 px-4 py-2 text-sm font-bold hover:border-white" onClick={() => beginne(saat)}>Gleiche Ereignisse</button>
          </div>
        </section>
      </div>
    );
  }

  const faellig = EREIGNISSE[spiel.plan[spiel.runde]];
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)]">
      <section className={`${PULT} flex min-w-0 flex-col gap-2`} data-lexi="messwerte" aria-label="Messwerte">
        <p className="flex justify-between text-sm font-bold"><span>Sprung {spiel.runde + 1} von {RUNDEN}</span><span>{spiel.punkte} Punkte</span></p>
        <Thermometer grad={mittel(spiel.t)} />
        <dl className="grid grid-cols-3 gap-1 text-center">
          {[["Eis", `${z(eisbedeckung(spiel.t), 0)} %`], ["CO₂", `${z(spiel.co2, 0)} ppm`], ["Sonne", `${z(spiel.sonne, 1)} %`]].map(([name, wert]) => (
            <div key={name} className="rounded-lg border border-white/15 p-1">
              <dt className="text-xs text-white/60">{name}</dt>
              <dd className="text-sm font-bold tabular-nums">{wert}</dd>
            </div>
          ))}
        </dl>
        <div>
          <p className="text-xs font-bold text-white/70">Kraft: {spiel.kraft} von {KRAFT}</p>
          <div aria-hidden className="flex gap-px">
            {Array.from({ length: KRAFT }, (_, i) => <span key={i} className={`h-3 flex-1 rounded-sm ${i < spiel.kraft ? "bg-accent" : "bg-white/15"}`} />)}
          </div>
        </div>
        <Rohr unterwegs={spiel.unterwegs} />
      </section>

      <div className="order-3 flex min-w-0 flex-col gap-2 lg:order-2">
        {globus}
        {zustand(spiel.t) === "schneeball" && (
          <p role="status" className="card border-warn/50 p-2 text-sm font-bold text-warn">Schneeball-Erde! Es ist nicht vorbei: Ruß und viel CO₂ können sie retten.</p>
        )}
        <section className={PULT} aria-live="polite">
          {letzter ? (
            <div className="flex items-start gap-3">
              <span aria-hidden className="text-3xl">{EREIGNISSE[letzter.ereignis].icon}</span>
              <p className="min-w-0 flex-1 text-sm"><b>{EREIGNISSE[letzter.ereignis].name}.</b> {EREIGNISSE[letzter.ereignis].text} <span className="text-white/70">{grund(letzter)}</span></p>
              <b className="text-xl">+{letzter.punkte}</b>
            </div>
          ) : <p className="text-sm text-white/70">Noch ist nichts passiert.</p>}
          <Kurve verlauf={verlauf} />
        </section>
      </div>

      <section className={`${PULT} order-2 flex min-w-0 flex-col gap-2 lg:order-3`}>
        <div data-lexi="spaeher" className="rounded-lg border border-white/15 p-2 text-sm">
          <p><b>Jetzt fällig:</b> {faellig.warnung}</p>
          <p className="text-white/70"><b>Späher:</b> Für den Sprung danach: {warnung(spiel)}</p>
        </div>
        <div role="group" aria-label="Hebel" data-lexi="hebel" className="flex flex-col gap-1">
          {[...HEBEL].reverse().map(h => (
            <button key={h.wert} type="button" data-enter aria-pressed={hebel === h.wert} disabled={h.kosten > spiel.kraft} onClick={() => setHebel(h.wert)}
              className={`flex justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-sm font-bold disabled:opacity-35 ${hebel === h.wert ? "border-transparent bg-accent text-accent-fg" : "border-white/25 hover:border-white/60"}`}>
              <span>{h.name}</span><span className="opacity-70">{h.kosten ? `${h.kosten} Kraft` : "frei"}</span>
            </button>
          ))}
        </div>
        <button type="button" data-enter aria-pressed={russ} disabled={!spiel.russ} onClick={() => setRuss(!russ)}
          className={`flex justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-sm font-bold disabled:opacity-35 ${russ ? "border-transparent bg-accent text-accent-fg" : "border-white/25 hover:border-white/60"}`}>
          <span>Ruß auf das Eis streuen</span><span className="opacity-70">{spiel.russ} übrig</span>
        </button>
        <button type="button" className="btn-primary" data-lexi="weiter" onClick={weiter}>10 Millionen Jahre weiter</button>
        <Tipp text={rat && draussen ? RAT : null} titel="🛰️ Rat der Wache" />
      </section>
    </div>
  );
}
