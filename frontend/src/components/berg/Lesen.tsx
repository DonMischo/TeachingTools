"use client";
/** Blatt 4: Eₐ und ΔH aus wechselnden Diagrammen ablesen */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { antwort, LESEFRAGEN, lesefall, lesefehler, type Lesefall } from "@/lib/berg/faelle";
import { dazu, type BlattProps } from "@/lib/berg/sitzung";

const FOLGE: Lesefall["frage"][] = ["ea", "dh", "kat", "dh", "zurueck"];
const X = (t: number) => 52 + t * 420, Y = (e: number) => 252 - e * 1.16;
export function Kurve({ f }: { f: Lesefall }) {
  const weg = (h: number) => { const a = Y(f.start), b = Y(f.start + h), c = Y(f.start + f.dH); return `M${X(0)} ${a}L${X(.16)} ${a}C${X(.32)} ${a} ${X(.34)} ${b} ${X(.48)} ${b}S${X(.64)} ${c} ${X(.8)} ${c}L${X(1)} ${c}`; };
  return <svg viewBox="0 0 490 290" className="w-full" role="img" aria-label={`Energiediagramm. Achse in Kilojoule pro Mol. Ausgangsstoffe bei ${f.start}, höchster Punkt bei ${f.start + f.ea}, Produkte bei ${f.start + f.dH}${f.kat === null ? "" : `, mit Katalysator höchster Punkt bei ${f.start + f.kat}`}`}>
    {Array.from({ length: 21 }, (_, i) => i * 10).map(e => <g key={e}><line x1={X(0)} x2={X(1)} y1={Y(e)} y2={Y(e)} strokeWidth={e % 50 ? .5 : 1.2} style={{ stroke: "var(--border)" }} />{e % 20 === 0 && <text x={46} y={Y(e) + 4} textAnchor="end" fontSize={11} style={{ fill: "var(--text-muted)" }}>{e}</text>}</g>)}
    {f.kat !== null && <path d={weg(f.kat)} fill="none" strokeWidth={3} strokeDasharray="7 5" style={{ stroke: "var(--info)" }} />}<path d={weg(f.ea)} fill="none" strokeWidth={3.5} style={{ stroke: "var(--accent)" }} />
    <text x={X(0) + 5} y={Y(f.start) - 8} fontSize={12} fontWeight={700} style={{ fill: "var(--text)" }}>Ausgangsstoffe</text><text x={X(.91)} y={Y(f.start + f.dH) - 8} textAnchor="middle" fontSize={12} fontWeight={700} style={{ fill: "var(--text)" }}>Produkte</text>
    <text x={8} y={12} fontSize={11} style={{ fill: "var(--text-muted)" }}>Energie in kJ/mol</text><text x={X(1)} y={280} textAnchor="end" fontSize={11} style={{ fill: "var(--text-muted)" }}>Verlauf der Reaktion →</text></svg>;
}

export default function Lesen({ aendere }: BlattProps) {
  const melden = useSimMelden(), [nr, setNr] = useState(0), [f, setF] = useState<Lesefall>({ start: 60, ea: 80, dH: -40, kat: null, frage: "ea" }), [text, setText] = useState(""), [urteil, setUrteil] = useState<{ ok: boolean; text: string } | null>(null), [serie, setSerie] = useState(0);
  const pruefe = () => {
    const wert = Number(text.trim().replace(/[−–]/g, "-").replace(",", ".")); if (!text.trim() || Number.isNaN(wert)) { setUrteil({ ok: false, text: "Gib eine Zahl ein, zum Beispiel 40 oder −40." }); return; }
    const h = lesefehler(f, wert), ok = h === null; setUrteil({ ok, text: ok ? `Stimmt: ${antwort(f) < 0 ? "−" : ""}${Math.abs(antwort(f))} kJ/mol. ${f.dH < 0 ? "Diese Reaktion ist exotherm." : "Diese Reaktion ist endotherm."}` : h }); setSerie(ok ? serie + 1 : 0);
    melden.geloest("lesen", ok, `${LESEFRAGEN[f.frage]} ${wert} kJ/mol${ok ? "" : `, richtig ist ${antwort(f)}`}`); if (ok) aendere(x => ({ ...x, geloest: dazu(x.geloest, "lesen") }));
  };
  const weiter = () => { const n = nr + 1; setNr(n); setF(lesefall(Math.random, FOLGE[n % FOLGE.length])); setText(""); setUrteil(null); };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="card min-w-0 p-4"><Kurve f={f} /></section>
      <form className="card flex flex-col gap-3 p-4" onSubmit={e => { e.preventDefault(); if (urteil?.ok) weiter(); else pruefe(); }}>
        <label className="flex flex-col gap-2 font-bold">{LESEFRAGEN[f.frage]}<span className="flex items-center gap-2 font-normal"><input className="input w-28" value={text} onChange={e => { setText(e.target.value); if (!urteil?.ok) setUrteil(null); }} readOnly={!!urteil?.ok} inputMode="text" autoComplete="off" aria-label="Antwort in Kilojoule pro Mol" />kJ/mol</span></label>
        <button className="btn-primary self-start">{urteil?.ok ? "Nächstes Diagramm" : "Prüfen"}</button>
        <div role="status">{urteil?.ok ? <p className="text-sm text-ok">✓ {urteil.text}</p> : <Tipp text={urteil?.text ?? null} titel="✋ Noch nicht"><p className="text-sm text-warn">✋ {urteil?.text}</p></Tipp>}</div>
        <p className="text-sm text-muted">Hintereinander richtig: <b className="text-fg tabular-nums">{serie}</b></p>
        <p className="text-sm text-muted">Die Zahlen sind erfunden. So gehst du vor: Starthöhe ablesen, Zielhöhe ablesen, abziehen.</p>
      </form>
    </div>
  );
}
