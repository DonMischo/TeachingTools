"use client";
import { useEffect, useState } from "react";
import { AUFGABEN, benutzt, EINSTELLIG, geloest, MAX_GATTER, punkteFuer, SYMBOL, tabelle, type Gatter as G, type Schaltung, type Typ } from "@/lib/hacking/gatter";
import { ebeneGeschafft, lade, markiere } from "@/lib/hacking/fortschritt";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const leer = (n: number): Schaltung => ({ gatter: [], ausgaenge: Array(n).fill("") });
const bit = (b: boolean | null) => (b === null ? "?" : b ? "1" : "0");

export default function Gatter({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const [nr, setNr] = useState(0);
  const auf = AUFGABEN[nr];
  const [s, setS] = useState<Schaltung>(() => leer(auf.ausgaenge.length));
  const [gespeichert, setGespeichert] = useState<number[]>([]);
  const [punkte, setPunkte] = useState(0);
  const [tipp, setTipp] = useState(false);
  const [geschafft, setGeschafft] = useState(false);
  const { erg, melde } = useEnde(onEnde);

  useEffect(() => {
    const g = lade().ebenen.gatter ?? [];
    setGespeichert(g);
    const erste = AUFGABEN.findIndex((_, k) => !(g[k] > 0));
    if (erste > 0) { setNr(erste); setS(leer(AUFGABEN[erste].ausgaenge.length)); }
  }, []);
  const frei = (k: number) => k === 0 || gespeichert[k - 1] > 0;
  const waehle = (k: number) => { setNr(k); setS(leer(AUFGABEN[k].ausgaenge.length)); setTipp(false); setGeschafft(false); };

  const signale = (bis: number) => [...auf.eingaenge, ...Array.from({ length: bis }, (_, i) => `g${i}`)];
  const name = (sig: string) => (sig.startsWith("g") ? `G${Number(sig.slice(1)) + 1}` : sig);
  const setzeGatter = (i: number, g: Partial<G>) => { setS(x => ({ ...x, gatter: x.gatter.map((q, k) => (k === i ? { ...q, ...g } : q)) })); setGeschafft(false); };
  const neuGatter = () => {
    if (s.gatter.length >= MAX_GATTER) return;
    setS(x => ({ ...x, gatter: [...x.gatter, { typ: auf.erlaubt[0], a: auf.eingaenge[0], b: auf.eingaenge[auf.eingaenge.length > 1 ? 1 : 0] }] }));
    setGeschafft(false);
  };
  // Löschen: Verweise auf spätere Gatter rücken nach, Verweise auf das gelöschte werden leer
  const loesche = (i: number) => {
    const um = (sig: string) => { if (!sig.startsWith("g")) return sig; const k = Number(sig.slice(1)); return k === i ? "" : k > i ? `g${k - 1}` : sig; };
    setS(x => ({ gatter: x.gatter.filter((_, k) => k !== i).map(g => ({ ...g, a: um(g.a), b: um(g.b) })), ausgaenge: x.ausgaenge.map(um) }));
    setGeschafft(false);
  };

  const tab = tabelle(auf, s);
  const ok = geloest(auf, s);

  useEffect(() => {
    if (!ok || geschafft || erg) return;
    setGeschafft(true);
    const pkt = punkteFuer(auf, s);
    setPunkte(p => p + pkt);
    ebeneGeschafft("gatter", nr, pkt);
    if (benutzt(s) <= auf.minimal) markiere(`gatter-kurz:${auf.id}`);
    setGespeichert(g => { const n = [...g]; while (n.length <= nr) n.push(0); n[nr] = Math.max(n[nr], pkt); return n; });
  }, [ok, geschafft, erg, auf, s, nr]);

  const weiter = () => {
    if (nr === AUFGABEN.length - 1) { melde(true, punkte, `Alle ${AUFGABEN.length} Schaltungen gebaut – vom NAND bis zum Volladdierer.`); return; }
    waehle(nr + 1);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Aufgaben">
        {AUFGABEN.map((a, k) => (
          <button key={a.id} className={`hx-btn ${k === nr ? "hx-glow" : ""}`} disabled={!frei(k) || !!erg} onClick={() => waehle(k)}>
            {gespeichert[k] > 0 ? "✔ " : frei(k) ? "" : "🔒 "}{a.titel}
          </button>
        ))}
      </div>
      <div className="hx-box p-3 flex flex-col gap-1">
        <div className="hx-mono font-black hx-glow">{auf.titel}</div>
        <p className="text-sm">{auf.text}</p>
        <p className="text-xs opacity-75">Erlaubt: {auf.erlaubt.map(t => `${t} ${SYMBOL[t]}`).join(" · ")} · bestmöglich mit {auf.minimal} Gatter{auf.minimal > 1 ? "n" : ""}</p>
        {tipp ? <p className="text-xs">💡 {auf.tipp}</p> : <button className="hx-btn self-start mt-1" onClick={() => setTipp(true)}>💡 Tipp</button>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-2">
          {s.gatter.map((g, i) => (
            <div key={i} className="hx-box p-2 flex flex-wrap items-center gap-2">
              <span className="hx-mono font-black w-8">G{i + 1}</span>
              <select className="hx-btn" value={g.typ} onChange={e => setzeGatter(i, { typ: e.target.value as Typ })} aria-label={`Art von G${i + 1}`}>
                {auf.erlaubt.map(t => <option key={t} value={t}>{t} {SYMBOL[t]}</option>)}
              </select>
              <span className="hx-mono opacity-70">(</span>
              <select className="hx-btn" value={g.a} onChange={e => setzeGatter(i, { a: e.target.value })} aria-label={`Erster Eingang von G${i + 1}`}>
                <option value="">–</option>{signale(i).map(x => <option key={x} value={x}>{name(x)}</option>)}
              </select>
              {!EINSTELLIG.includes(g.typ) && <>
                <span className="hx-mono opacity-70">,</span>
                <select className="hx-btn" value={g.b} onChange={e => setzeGatter(i, { b: e.target.value })} aria-label={`Zweiter Eingang von G${i + 1}`}>
                  <option value="">–</option>{signale(i).map(x => <option key={x} value={x}>{name(x)}</option>)}
                </select>
              </>}
              <span className="hx-mono opacity-70">)</span>
              <button className="hx-btn ml-auto" onClick={() => loesche(i)} aria-label={`G${i + 1} entfernen`}>✕</button>
            </div>
          ))}
          <button className="hx-btn self-start" onClick={neuGatter} disabled={s.gatter.length >= MAX_GATTER || !!erg}>+ Gatter</button>
          <div className="hx-box p-2 flex flex-wrap gap-3 items-center">
            {auf.ausgaenge.map((a, k) => (
              <label key={a.name} className="hx-mono flex items-center gap-2">Ausgang {a.name} =
                <select className="hx-btn" value={s.ausgaenge[k] ?? ""} onChange={e => { setS(x => ({ ...x, ausgaenge: x.ausgaenge.map((q, j) => (j === k ? e.target.value : q)) })); setGeschafft(false); }}>
                  <option value="">–</option>{signale(s.gatter.length).map(x => <option key={x} value={x}>{name(x)}</option>)}
                </select>
              </label>
            ))}
          </div>
        </div>

        <table className="hx-mono text-sm self-start border-separate border-spacing-x-2" aria-label="Wahrheitstabelle">
          <thead><tr>{auf.eingaenge.map(e => <th key={e}>{e}</th>)}{auf.ausgaenge.map(a => <th key={a.name} className="opacity-70">soll {a.name}</th>)}{auf.ausgaenge.map(a => <th key={a.name}>dein {a.name}</th>)}<th /></tr></thead>
          <tbody>
            {tab.map((z, i) => (
              <tr key={i} style={{ color: z.ok ? "#7dff9a" : "#ff8a9a" }}>
                {auf.eingaenge.map(e => <td key={e} className="text-center">{bit(z.ein[e])}</td>)}
                {z.soll.map((x, k) => <td key={k} className="text-center opacity-70">{bit(x)}</td>)}
                {z.ist.map((x, k) => <td key={k} className="text-center font-black">{bit(x)}</td>)}
                <td>{z.ok ? "✔" : "✖"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {ok && !erg && (
        <div className="hx-box p-3 flex flex-wrap gap-3 items-center" role="status">
          <span className="hx-mono font-black hx-glow">✔ {auf.titel} funktioniert mit {benutzt(s)} Gatter{benutzt(s) > 1 ? "n" : ""}!</span>
          {nr < 4 && <span className="text-xs opacity-80">Ab jetzt steht dir {auf.titel} als fertiges Gatter zur Verfügung.</span>}
          <button className="hx-btn ml-auto" onClick={weiter}>{nr === AUFGABEN.length - 1 ? "Fertig" : "Nächste Schaltung →"}</button>
        </div>
      )}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">Aus genau solchen Volladdierern, 64 nebeneinander, besteht das Rechenwerk eines Prozessors. Alles lässt sich aus NAND bauen – darum heißt es »universelles Gatter«.</p>} />}
    </div>
  );
}
