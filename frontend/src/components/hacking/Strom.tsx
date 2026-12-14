"use client";
import { useEffect, useState } from "react";
import { pruefe, punkteStation, STATIONEN, verbrauch } from "@/lib/hacking/strom";
import { ebeneGeschafft, lade, markiere } from "@/lib/hacking/fortschritt";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Strom({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const [nr, setNr] = useState(0);
  const st = STATIONEN[nr];
  const [an, setAn] = useState<Set<string>>(new Set());
  const [fehl, setFehl] = useState(0);
  const [fehlGesamt, setFehlGesamt] = useState(0);
  const [gebrochen, setGebrochen] = useState<number[] | null>(null);
  const [geschafft, setGeschafft] = useState(false);
  const [punkte, setPunkte] = useState(0);
  const [gespeichert, setGespeichert] = useState<number[]>([]);
  const { erg, melde } = useEnde(onEnde);
  const v = verbrauch(st, an);

  useEffect(() => { setGespeichert(lade().ebenen.strom ?? []); }, []);

  const schalte = (id: string) => {
    if (geschafft || erg) return;
    setAn(a => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    setGebrochen(null);
  };
  const ausfuehren = () => {
    const g = pruefe(st, an);
    setGebrochen(g);
    if (g.length) { setFehl(f => f + 1); setFehlGesamt(f => f + 1); return; }
    const pkt = punkteStation(fehl);
    setPunkte(p => p + pkt); setGeschafft(true);
    ebeneGeschafft("strom", nr, pkt);
    setGespeichert(x => { const n = [...x]; while (n.length <= nr) n.push(0); n[nr] = Math.max(n[nr], pkt); return n; });
  };
  const weiter = () => {
    if (nr === STATIONEN.length - 1) {
      if (fehlGesamt === 0) markiere("strom-fehlerlos");
      melde(true, punkte, `Alle ${STATIONEN.length} Stationen mit Strom versorgt.`);
      return;
    }
    setNr(nr + 1); setAn(new Set()); setFehl(0); setGebrochen(null); setGeschafft(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1.5 flex-wrap" aria-label="Stationen">
        {STATIONEN.map((x, k) => <span key={x.titel} className={`hx-mono text-xs px-2 py-1 rounded ${k === nr ? "hx-feld an" : "opacity-70"}`}>{gespeichert[k] > 0 ? "✔ " : ""}{k + 1}. {x.titel}</span>)}
      </div>
      <div className="hx-box p-3 flex flex-col gap-1">
        <div className="hx-mono font-black hx-glow">⚡ {st.titel}</div>
        <p className="text-sm">{st.ziel}</p>
      </div>
      <div className="flex items-center gap-2 flex-wrap" aria-label={`Energie ${v} von ${st.budget}`}>
        <span className="hx-mono text-sm">ENERGIE</span>
        {Array.from({ length: Math.max(st.budget, v) }, (_, i) => (
          <span key={i} className="inline-block w-6 h-8 rounded-sm" style={{ background: i < v ? (i < st.budget ? "var(--hx)" : "#ff3b5c") : "#0a2a30", boxShadow: i < v ? "0 0 10px var(--hx)" : undefined, border: i >= st.budget ? "1px dashed #ff3b5c" : "1px solid #12424a" }} />
        ))}
        <span className="hx-mono text-sm">{v}/{st.budget}</span>
      </div>
      <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
        {st.systeme.map(x => {
          const ein = an.has(x.id);
          return (
            <button key={x.id} className={`hx-feld p-3 flex-col gap-1 h-24 ${ein ? "an" : ""}`} onClick={() => schalte(x.id)} aria-pressed={ein} disabled={geschafft || !!erg}>
              <span className="text-2xl">{x.icon}</span>
              <span className="text-xs font-bold">{x.name}</span>
              <span className="text-xs opacity-75">{"▮".repeat(x.kosten)} · {ein ? "AN" : "aus"}</span>
            </button>
          );
        })}
      </div>
      <ul className="hx-box p-3 flex flex-col gap-1 list-none m-0 text-sm" aria-label="Regeln">
        {st.regeln.map((r, i) => {
          const kaputt = gebrochen?.includes(i);
          return <li key={i} style={{ color: kaputt ? "#ff8a9a" : gebrochen && !kaputt ? "#7dff9a" : undefined }}>{kaputt ? "✖" : gebrochen ? "✔" : "•"} {r.text}</li>;
        })}
        {gebrochen?.includes(-1) && <li style={{ color: "#ff8a9a" }}>✖ Zu viel Last: Das Netzteil liefert nur {st.budget} Einheiten.</li>}
      </ul>
      {!geschafft && !erg && <div className="flex gap-2 items-center"><button className="hx-btn" onClick={ausfuehren}>▶ Strom schalten</button><span className="hx-mono text-xs opacity-70">Fehlversuche: {fehl}</span></div>}
      {geschafft && !erg && (
        <div className="hx-box p-3 flex gap-3 items-center flex-wrap" role="status">
          <span className="hx-mono font-black hx-glow">✔ Alles läuft – der Weg ist frei.</span>
          <button className="hx-btn ml-auto" onClick={weiter}>{nr === STATIONEN.length - 1 ? "Fertig" : "Nächste Station →"}</button>
        </div>
      )}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">Jede Regel ist eine Aussage, die wahr sein muss – »braucht« ist ein »wenn … dann«, »nicht beide« ein NAND. Genau solche Bedingungen prüfen Rechner, wenn sie Stundenpläne oder Stromnetze planen.</p>} />}
    </div>
  );
}
