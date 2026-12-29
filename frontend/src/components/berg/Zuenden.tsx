"use client";
/** Blatt 2: Die Wärme bleibt bei den Kugeln. Ein Streichholz genügt, wenn genug davon übrig bleibt. */
import { useMemo, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { FEUER, HOELZER, KAELTE, stufe, TEMPO, VERLUSTE, waermeWort } from "@/lib/berg/faelle";
import { dazu, type BlattProps } from "@/lib/berg/sitzung";
import { Schar } from "@/lib/berg/teilchen";
import { Frage } from "@/components/bausteine/Lernteile";
import { Bergbild } from "./Aufbau";

type Punkt = { t: number; T: number; d: number };
export default function Zuenden({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [art, setArt] = useState<"feuer" | "kalt">("feuer"), [ort, setOrt] = useState(1), [runde, setRunde] = useState(0), [seitlich, setSeitlich] = useState(false), [kurve, setKurve] = useState<Punkt[]>([]), [hoelzer, setHoelzer] = useState(0), fertig = useRef(false), wo = useRef(ort);
  const schar = useMemo(() => { const v = art === "feuer" ? FEUER : KAELTE; return new Schar({ ...v, waerme: { ...v.waerme!, verlust: art === "feuer" ? VERLUSTE[wo.current].verlust : v.waerme!.verlust }, seed: runde + 7 }); }, [art, runde]);
  const neu = () => { setKurve([]); setHoelzer(0); fertig.current = false; setRunde(r => r + 1); };
  const loesen = (id: string, ok: boolean, text: string) => { melden.geloest(id, ok, text); if (ok) aendere(f => ({ ...f, geloest: dazu(f.geloest, id) })); };
  const nachher = (s: Schar) => {
    const t = s.zeit / TEMPO, p = { t, T: s.T, d: s.drueben };
    setKurve(k => k.length && t - k[k.length - 1].t < .4 ? k : [...k, p].slice(-150));
    if (art === "feuer" && !fertig.current && s.drueben >= 200) { fertig.current = true; loesen("zuenden", true, `Feuer brennt ${VERLUSTE[wo.current].name}, ${hoelzer} × gezündet`); }
  };
  const j = kurve[kurve.length - 1] ?? { t: 0, T: schar.T, d: 0 }, t0 = kurve[0]?.t ?? 0, spanne = Math.max(20, j.t - t0), x = (t: number) => 34 + (t - t0) / spanne * 262, y = (T: number) => 108 - Math.min(3.6, T) / 3.6 * 96, zuend = (w: number) => { schar.erwaerme(w); setHoelzer(h => h + 1); };
  const linie = (f: (p: Punkt) => number) => kurve.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${f(p).toFixed(1)}`).join("");
  const lage = art === "kalt" ? "" : j.d >= 200 ? "🔥 Das meiste ist verbrannt." : j.T > 1.3 && hoelzer ? "Es brennt …" : hoelzer && j.T < .8 ? "Ausgegangen. Es ist mehr Wärme entwichen, als neue dazukam." : hoelzer ? "Es glimmt." : "Nichts passiert: Kaum eine Kugel hat genug Energie für den Pass.";
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-3">
        <Bergbild schar={schar} seitlich={seitlich} pause={false} nachher={nachher} leiste={<button type="button" className="btn-secondary self-start" aria-pressed={seitlich} onClick={() => setSeitlich(!seitlich)}>{seitlich ? "⛰️ Zurück ins Gebirge" : "📐 Von der Seite"}</button>} />
        <div className="flex flex-wrap gap-2">
          {art === "feuer" && <><button type="button" className="btn-primary" onClick={() => zuend(HOELZER.streichholz)}>🔥 Streichholz</button><button type="button" className="btn-secondary" onClick={() => zuend(HOELZER.funke)}>✨ kleiner Funke</button></>}
          <button type="button" className="btn-secondary" onClick={neu}>↺ Von vorn</button>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <section className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap gap-1.5">{([["feuer", "🪵 Feuer"], ["kalt", "🧊 Kältepackung"]] as const).map(([id, n]) => <button key={id} type="button" aria-pressed={art === id} onClick={() => { setArt(id); neu(); }} className={`chip ${art === id ? "chip-on" : ""}`}>{n}</button>)}</div>
          {art === "feuer" ? <>
            <p className="text-sm">Hier heizt niemand von außen. Jede Kugel, die rechts hinunterrollt, gibt ihre Energie an alle anderen ab. Zünde das Holz an und bring 200 Kugeln hinüber.</p>
            <div className="flex flex-col gap-1.5"><span className="text-sm font-bold">Wo brennt es?</span><div className="flex flex-wrap gap-1.5">{VERLUSTE.map((v, i) => <button key={v.id} type="button" aria-pressed={ort === i} onClick={() => { setOrt(i); wo.current = i; schar.waerme!.verlust = v.verlust; }} className={`chip ${ort === i ? "chip-on" : ""}`}>{v.name}</button>)}</div></div>
          </> : <p className="text-sm">Hier geht es bergauf: Jede Kugel, die drüben ankommt, hat den anderen Energie weggenommen. Schau zu, wie die Temperatur sinkt und die Reaktion sich dadurch selbst ausbremst.</p>}
          <figure className="flex flex-col gap-1"><figcaption className="flex justify-between text-sm"><b>Temperatur</b><span className="text-muted">Stufe {stufe(j.T).toLocaleString("de-DE", { maximumFractionDigits: 1 })}, {waermeWort(stufe(j.T))}</span></figcaption>
            <svg viewBox="0 0 304 118" className="w-full" role="img" aria-label="Verlauf: Temperatur und Kugeln im rechten Tal"><line x1={34} x2={300} y1={108} y2={108} style={{ stroke: "var(--border)" }} /><line x1={34} x2={34} y1={8} y2={108} style={{ stroke: "var(--border)" }} /><line x1={34} x2={300} y1={y(schar.umgebung)} y2={y(schar.umgebung)} strokeDasharray="3 4" style={{ stroke: "var(--text-muted)" }} />
              <path d={linie(p => 108 - p.d / 300 * 96)} fill="none" strokeWidth={2} strokeDasharray="5 3" style={{ stroke: "var(--info)" }} /><path d={linie(p => y(p.T))} fill="none" strokeWidth={2.5} style={{ stroke: "var(--accent)" }} /><text x={30} y={16} textAnchor="end" fontSize={9} style={{ fill: "var(--text-muted)" }}>heiß</text><text x={30} y={106} textAnchor="end" fontSize={9} style={{ fill: "var(--text-muted)" }}>kalt</text></svg>
            <p className="text-xs text-muted">Durchgezogen: Temperatur. Gestrichelt: Kugeln drüben, jetzt <b className="text-fg tabular-nums">{j.d}</b> von 300. Gepunktet: Umgebung.</p></figure>
          {lage && <p role="status" className="text-sm font-bold">{lage}</p>}
        </section>
        <section className="card p-4"><Frage erledigt={fortschritt.geloest.includes("weiter")} frage="Das Streichholz ist längst aus. Warum brennt das Holz weiter?" onAntwort={(ok, t) => loesen("weiter", ok, `Warum brennt es weiter: ${t}`)} antworten={[
          { text: "Die Reaktion macht selbst genug Wärme, um die nächsten Kugeln über den Pass zu bringen.", richtig: true, weil: "Ja. Das Streichholz bringt nur die ersten hinüber. Danach muss mehr Wärme frei werden, als entweicht." },
          { text: "Beim Brennen verschwindet der Berg.", weil: "Schau von der Seite: Der Pass bleibt genauso hoch. Nur die Kugeln haben mehr Energie." },
          { text: "Das Streichholz hat allen Kugeln genug Energie für immer gegeben.", weil: "Zünde bei Sturm: Die Wärme ist schnell wieder weg, und das Feuer geht aus." }]} /></section>
      </div>
    </div>
  );
}
