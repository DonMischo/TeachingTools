"use client";
/** Blatt 1: Masse wählen, Ende vorhersagen, das ganze Leben ansehen */
import { useCallback, useMemo, useRef, useState } from "react";
import { Regler } from "@/components/bausteine/Lernteile";
import { useSimMelden } from "@/hooks/useSimStand";
import { ansichtVon, PHASEN } from "@/lib/sterne/ablauf";
import { css, ende, farbwort, inPhase, leben, lebensdauer, radiuswort, rest, zahl, zeitwort } from "@/lib/sterne/modell";
import { dazu, type BlattProps } from "@/lib/sterne/sitzung";
import { Sternbild } from "./Sternbild";

const MASSEN = [.2, 1, 3, 15, 30, 60], ENDEN = [{ id: "weiss", name: "⚪ Weißer Zwerg" }, { id: "neutron", name: "🔵 Neutronenstern" }, { id: "loch", name: "⚫ Schwarzes Loch" }] as const;
export default function Leben({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [log, setLog] = useState(0), m = +(10 ** log).toPrecision(2), phasen = useMemo(() => leben(m), [m]), gesamt = lebensdauer(m), e = ende(m);
  const [tipp, setTipp] = useState<string | null>(null), [laeuft, setLaeuft] = useState(false), [los, setLos] = useState(false), [n, setN] = useState(1), [a, setA] = useState(.45), stand = useRef({ n: 1, a: .45, seit: 0 });
  const p = phasen[Math.min(n, phasen.length - 1)], z = inPhase(p, a), letzte = n >= phasen.length - 1, fertig = los && letzte;
  const stelle = useCallback((k: number, q: number) => { stand.current = { n: k, a: q, seit: 0 }; setN(k); setA(q); }, []);
  const waehle = (l: number) => { const k = +(10 ** l).toPrecision(2); if (k === m) return; setLog(l); setTipp(null); setLos(false); setLaeuft(false); stelle(1, .3); };
  /** Einmal je Lebenslauf, auch wenn jemand vorspringt */
  const gemeldet = useRef(false), ankunft = () => { if (gemeldet.current) return; gemeldet.current = true; const art = e === "unsicher" ? "neutron" : e, neu = dazu(fortschritt.enden, art); melden.erkundet(`${zahl(m)} Sonnenmassen: ${PHASEN[phasen[phasen.length - 1].id].name}`, "leben"); if (tipp) melden.geloest("vorhersage", e === "unsicher" ? tipp !== "weiss" : tipp === e, `${zahl(m)} Sonnenmassen, Tipp: ${ENDEN.find(x => x.id === tipp)!.name}`); if (neu.length === 3 && fortschritt.enden.length < 3) melden.geloest("enden", true, "Weißer Zwerg, Neutronenstern und Schwarzes Loch gesehen"); aendere(x => ({ ...x, enden: dazu(x.enden, art), geloest: tipp && (e === "unsicher" ? tipp !== "weiss" : tipp === e) ? dazu(x.geloest, "vorhersage") : x.geloest })); };
  const takt = (dt: number) => {
    const s = stand.current; if (!laeuft) return; s.a += dt / PHASEN[phasen[s.n].id].sek; s.seit += dt;
    if (s.a >= 1) { if (s.n < phasen.length - 1) { s.n++; s.a = 0; s.seit = 1; if (s.n === phasen.length - 1) ankunft(); } else { s.a = 1; setLaeuft(false); s.seit = 1; } }
    if (s.seit > .12) { s.seit = 0; setN(s.n); setA(s.a); }
  };
  const alter = p.von + (p.dauer === Infinity ? 0 : p.dauer * a), uhr = p.id === "wolke" ? "noch nicht gezündet" : p.dauer === Infinity ? "nach dem Leben als Stern" : `${zeitwort(alter)} alt`;
  const bild = <Sternbild titel={`${PHASEN[p.id].name}, ${zahl(m)} Sonnenmassen`} ansicht={() => ansichtVon(m, phasen[Math.min(stand.current.n, phasen.length - 1)], stand.current.a)} takt={takt} untertitel={los ? PHASEN[p.id].name : null} />;
  const zeit = phasen.filter(x => x.id !== "wolke" && x.dauer !== Infinity), balken = zeit.map(x => ({ ...x, teil: x.dauer / gesamt }));
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-3">
        {bild}
        <section className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-primary" disabled={!tipp && !los} onClick={() => { if (!los || fertig) { setLos(true); gemeldet.current = false; stelle(0, 0); setLaeuft(true); } else setLaeuft(!laeuft); }}>{!los ? "▶ Leben starten" : fertig ? "↺ Noch einmal" : laeuft ? "⏸ Anhalten" : "▶ Weiter"}</button>
            {!tipp && !los && <span className="text-sm text-muted">Sag zuerst voraus, was übrig bleibt.</span>}{los && <span className="text-sm font-bold tabular-nums">{uhr}</span>}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lebensabschnitte">{phasen.map((x, i) => <button key={x.id} type="button" disabled={!los} aria-pressed={los && i === n} onClick={() => { setLaeuft(false); stelle(i, i === 0 ? .8 : .5); if (i === phasen.length - 1) ankunft(); }} className={`chip ${los && i === n ? "chip-on" : ""} disabled:opacity-50`}>{los || i < 2 ? PHASEN[x.id].name : "?"}</button>)}</div>
          {los && <div><p className="mb-1 text-xs font-bold text-muted">So viel Zeit verbringt der Stern in jedem Abschnitt</p><div className="flex h-5 overflow-hidden rounded-lg border border-line" role="img" aria-label={balken.map(x => `${PHASEN[x.id].name}: ${zeitwort(x.dauer)}`).join(", ")}>{balken.map(x => <span key={x.id} title={`${PHASEN[x.id].name}: ${zeitwort(x.dauer)}`} style={{ width: `${Math.max(.4, x.teil * 100)}%`, background: css(inPhase(x, .6).T), opacity: x.id === p.id ? 1 : .55 }} />)}</div></div>}
        </section>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <section className="card flex flex-col gap-3 p-4">
          <h2 className="font-bold">Wie schwer soll dein Stern sein?</h2>
          <Regler name="Masse" wert={log} von={-1} bis={Math.log10(60)} schritt={.01} sagt={m === 1 ? "genau wie die Sonne" : `${zahl(m)} Sonnenmassen`} onChange={waehle} disabled={laeuft} />
          <div className="flex flex-wrap gap-1.5">{MASSEN.map(x => <button key={x} type="button" disabled={laeuft} aria-pressed={m === x} onClick={() => waehle(Math.log10(x))} className={`chip ${m === x ? "chip-on" : ""}`}>{x === 1 ? "Sonne" : `${zahl(x)}×`}</button>)}</div>
          <p className="text-sm">Was bleibt am Ende übrig?</p>
          <div className="flex flex-col gap-1.5" role="group" aria-label="Vorhersage">{ENDEN.map(x => <button key={x.id} type="button" disabled={los} aria-pressed={tipp === x.id} onClick={() => setTipp(x.id)} className={`rounded-xl border px-3 py-2 text-left text-sm ${tipp === x.id ? "border-accent bg-accent/10 font-bold" : "border-line bg-surface hover:bg-surface-hover"}`}>{x.name}</button>)}</div>
          {fertig && <p role="status" className={`text-sm font-bold ${e === "unsicher" ? "text-info" : tipp === e ? "text-ok" : "text-bad"}`}>{e === "unsicher" ? "Hier ist sich die Forschung nicht einig: Bei 20 bis 25 Sonnenmassen kann beides herauskommen." : `${tipp === e ? "✓ Richtig vorhergesagt." : "✗ Es kam anders."} ${e === "weiss" ? "Unter etwa 8 Sonnenmassen bleibt ein Weißer Zwerg." : e === "neutron" ? "Von etwa 8 bis 20 Sonnenmassen bleibt ein Neutronenstern." : "Ab etwa 25 Sonnenmassen entsteht wahrscheinlich ein Schwarzes Loch."}`}</p>}
        </section>
        <section className="card flex flex-col gap-2 p-4">
          <h2 className="font-bold">{los ? PHASEN[p.id].name : "Dein Stern jetzt"}</h2>{los && <p className="text-sm">{PHASEN[p.id].text}</p>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {!["wolke", "nebel", "supernova", "kollaps", "loch"].includes(p.id) && <><dt className="text-muted">Oberfläche</dt><dd className="tabular-nums"><span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-full align-[-1px]" style={{ background: css(z.T) }} />{p.id === "neutron" ? "um 1 Million °C, kühlt ab" : `${zahl(z.T - 273)} °C, ${farbwort(z.T)}`}</dd><dt className="text-muted">Leuchtkraft</dt><dd className="tabular-nums">{z.L < .01 ? "unter einem Hundertstel der Sonne" : `${zahl(z.L)}-mal Sonne`}</dd><dt className="text-muted">Radius</dt><dd className="tabular-nums">{radiuswort(z.R)}</dd></>}
            {p.dauer === Infinity && p.id !== "wolke" && <><dt className="text-muted">Masse</dt><dd className="tabular-nums">etwa {zahl(rest(m).masse)} Sonnenmassen</dd>{p.id === "loch" && <><dt className="text-muted">Radius</dt><dd className="tabular-nums">etwa {zahl(rest(m).radius)} km</dd></>}</>}
            {p.dauer !== Infinity && <><dt className="text-muted">Dieser Abschnitt</dt><dd className="tabular-nums">{p.id === "kollaps" ? "Sekunden" : p.id === "supernova" ? "Sekunden, der Nebel bleibt Jahrtausende" : `etwa ${zeitwort(p.dauer)}`}</dd></>}
            {los && <><dt className="text-muted">Ganzes Leben</dt><dd className="font-bold tabular-nums">etwa {zeitwort(gesamt)}</dd></>}
          </dl>
          {fertig && <p className="text-sm">{m > 1.2 ? `Dein Stern hatte ${zahl(m)}-mal so viel Brennstoff wie die Sonne und war trotzdem ${zahl(12300 / gesamt)}-mal so schnell fertig. Schwere Sterne verschwenden ihn: Sie leuchten viel heller.` : m < .8 ? "So ein Stern geht sparsam mit seinem Brennstoff um. Das Weltall ist erst 13,8 Milliarden Jahre alt. Noch kein einziger Stern dieser Masse ist am Ende." : "Fast wie die Sonne. Sie ist heute 4,6 Milliarden Jahre alt und hat noch gut die Hälfte vor sich."}</p>}
          <p className="text-xs text-muted">Alle drei Enden gesehen: {fortschritt.enden.length} von 3. Wolke, Nebel und Explosion sind nicht maßstäblich gezeichnet, und die Farben sind kräftiger als in Wirklichkeit.</p>
        </section>
      </div>
    </div>
  );
}
