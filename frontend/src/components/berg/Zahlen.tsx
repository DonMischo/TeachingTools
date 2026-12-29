"use client";
/** Blatt 5: Wasserstoffperoxid mit echten Aktivierungsenergien */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { dauer, faktor, PEROXID, PEROXID_DH, vielfaches, zehnGrad } from "@/lib/berg/faelle";
import { dazu, type BlattProps } from "@/lib/berg/sitzung";
import { Frage, Regler } from "@/components/bausteine/Lernteile";

const JAHR = 31557600, FARBE = ["var(--text)", "var(--info)", "var(--accent)", "var(--text-muted)", "var(--green)"];
export default function Zahlen({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [i, setI] = useState(0), [grad, setGrad] = useState(25), k = PEROXID[i], v = faktor(PEROXID[0].ea, k.ea, grad), Y = (e: number) => 28 + (80 - e) * 1.2, weg = (ea: number) => `M20 ${Y(0)}L90 ${Y(0)}C150 ${Y(0)} 160 ${Y(ea)} 215 ${Y(ea)}S290 ${Y(PEROXID_DH)} 350 ${Y(PEROXID_DH)}L450 ${Y(PEROXID_DH)}`;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="card flex min-w-0 flex-col gap-3 p-4">
        <p>Wasserstoffperoxid zerfällt in Wasser und Sauerstoff: <b className="whitespace-nowrap">H₂O₂ → H₂O + ½ O₂</b>. In der Flasche dauert das sehr lange. Auf einer Wunde schäumt es sofort, weil Blut das Enzym Katalase enthält.</p>
        <svg viewBox="0 0 480 270" className="w-full" role="img" aria-label={`Energiediagramm maßstäblich: ohne Katalysator 75, ${k.name} ${k.ea} Kilojoule pro Mol, Reaktionsenergie minus 98`}>
          <line x1={20} x2={450} y1={Y(0)} y2={Y(0)} strokeDasharray="3 5" style={{ stroke: "var(--border)" }} />{i > 0 && <path d={weg(75)} fill="none" strokeWidth={2.5} strokeDasharray="7 5" style={{ stroke: "var(--text-muted)" }} />}<path d={weg(k.ea)} fill="none" strokeWidth={4} style={{ stroke: FARBE[i] }} />
          <text x={215} y={Y(75) - 9} textAnchor="middle" fontSize={12} fontWeight={700} style={{ fill: "var(--text)" }}>75 kJ/mol{i ? " ohne" : ""}</text>{i > 0 && <text x={215} y={k.ea > 40 ? Y(0) + 18 : Y(k.ea) - 9} textAnchor="middle" fontSize={12} fontWeight={700} style={{ fill: "var(--text)" }}>{k.ea} kJ/mol</text>}
          <text x={55} y={Y(0) + 18} textAnchor="middle" fontSize={12} style={{ fill: "var(--text)" }}>H₂O₂</text><text x={400} y={Y(PEROXID_DH) + 18} textAnchor="middle" fontSize={12} style={{ fill: "var(--text)" }}>H₂O + ½ O₂</text><text x={400} y={Y(-46)} textAnchor="middle" fontSize={12} fontWeight={700} style={{ fill: "var(--text)" }}>ΔH = −98 kJ/mol</text>
        </svg>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Katalysator">{PEROXID.map((p, n) => <button key={p.id} type="button" aria-pressed={i === n} onClick={() => { setI(n); melden.erkundet(`Peroxid: ${p.name}`, "peroxid"); }} className={`chip ${i === n ? "chip-on" : ""}`}>{p.name}</button>)}</div>
        <Regler name="Temperatur" wert={grad} von={0} bis={80} schritt={5} sagt={`${grad} °C`} onChange={setGrad} />
      </section>
      <div className="flex min-w-0 flex-col gap-3">
        <section className="card flex flex-col gap-2 p-4" aria-live="polite">
          <h2 className="font-bold">{k.name}, {grad} °C</h2>
          {i ? <><p className="text-2xl font-bold tabular-nums">{vielfaches(v)}-mal so schnell</p><p className="text-sm">Bräuchte die Reaktion ohne Katalysator ein Jahr, wäre sie hiermit in <b>{dauer(JAHR / v)}</b> so weit.</p></> : <p className="text-sm">Das ist der Vergleichsweg. Wähle einen Katalysator.</p>}
          <p className="text-sm">10 °C mehr machen diesen Weg <b className="tabular-nums">{zehnGrad(k.ea, grad).toLocaleString("de-DE", { maximumFractionDigits: 1 })}-mal</b> so schnell. Je höher der Berg, desto mehr hilft Wärme.</p>
          <p className="text-xs text-muted">Gerechnet, als zählte nur die Höhe des Passes. In Wirklichkeit ändert ein Katalysator mehr, und es kommt darauf an, wie viel davon da ist. Andere Messungen nennen andere Werte: ohne Katalysator zum Beispiel 76 kJ/mol und mehr. Enzyme gehen bei großer Hitze kaputt.</p>
        </section>
        <section className="card p-4"><Frage erledigt={fortschritt.geloest.includes("zahlen")} frage="Iodid senkt den Pass nur um ein Viertel, von 75 auf 56. Was schätzt du: Wie viel schneller geht es dadurch bei 25 °C?" onAntwort={(ok, t) => { melden.geloest("zahlen", ok, `Iodid geschätzt: ${t}`); if (ok) aendere(x => ({ ...x, geloest: dazu(x.geloest, "zahlen") })); }} antworten={[
          { text: "um ein Viertel schneller", weil: "Weit gefehlt. Lies oben den Wert für Iodid ab." }, { text: "etwa 20-mal so schnell", weil: "Immer noch viel zu wenig. Lies oben den Wert für Iodid ab." },
          { text: "etwa 2000-mal so schnell", richtig: true, weil: "Ja. Energiereiche Teilchen sind sehr selten. Schon ein etwas niedrigerer Pass liegt für viel mehr von ihnen in Reichweite." }]} /></section>
      </div>
    </div>
  );
}
