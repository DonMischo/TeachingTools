"use client";
import { useMemo, useState } from "react";
import { besterWeg, durch, erzeuge, GROESSEN, klickbar, MAX_ALARM, punkteBrett, type Zustand } from "@/lib/hacking/wette";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const prozent = (p: number) => `${Math.round(p * 100)} %`;

export default function Wette({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const wurf = useMemo(() => zufall(seed ^ 0x5eed), [seed]);
  const [stufe, setStufe] = useState(0);
  const brett = useMemo(() => erzeuge(zufall(seed + stufe * 17), ...GROESSEN[stufe]), [seed, stufe]);
  const [z, setZ] = useState<Zustand[]>(() => brett.knoten.map(() => "frei"));
  const [fehl, setFehl] = useState(0);
  const [alarm, setAlarm] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [tipp, setTipp] = useState(false);
  const [zuletzt, setZuletzt] = useState<{ i: number; ok: boolean } | null>(null);
  const [mutig, setMutig] = useState(false);
  const { erg, melde } = useEnde(onEnde);
  const bw = besterWeg(brett, z);

  const klick = (i: number) => {
    if (erg || !klickbar(brett, z, i)) return;
    const k = brett.knoten[i];
    const ok = wurf() < k.p;
    const neu = z.map((v, j) => (j === i ? (ok ? "meins" : "gesperrt") : v)) as Zustand[];
    setZ(neu); setZuletzt({ i, ok });
    if (ok && k.p <= 0.55) setMutig(true);
    let a = alarm;
    if (!ok) { setFehl(f => f + 1); if (k.alarm) { a = alarm + 1; setAlarm(a); } }
    if (a >= MAX_ALARM) { melde(false, 0, "Zweimal Alarm ausgelöst – die Verbindung ist gekappt."); return; }
    if (durch(brett, neu)) {
      const p = punkte + punkteBrett(stufe, fehl + (ok ? 0 : 1), a);
      setPunkte(p);
      if (stufe === GROESSEN.length - 1) { if (mutig || (ok && k.p <= 0.55)) markiere("wette-mutig"); melde(true, p, "Alle drei Netze durchquert."); return; }
      const s = stufe + 1;
      setStufe(s); setFehl(0); setAlarm(0); setZuletzt(null);
      setZ(erzeuge(zufall(seed + s * 17), ...GROESSEN[s]).knoten.map(() => "frei"));
      return;
    }
    if (besterWeg(brett, neu).chance === 0) melde(false, 0, "Kein Weg mehr frei – alle Verbindungen nach rechts sind gesperrt.");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>NETZ {stufe + 1}/3</span><span>FEHLSCHLÄGE {fehl}</span><span>ALARM {alarm}/{MAX_ALARM}</span><span>PUNKTE {punkte}</span></div>
      <div className="flex flex-wrap gap-5 items-start">
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${brett.w}, 3.6rem)` }} role="grid" aria-label="Knotennetz">
          {brett.knoten.map((k, i) => {
            const st = z[i], kann = klickbar(brett, z, i), aufWeg = tipp && bw.pfad.includes(i) && st === "frei";
            return (
              <button key={i} role="gridcell" className={`hx-feld h-[3.6rem] flex-col text-xs ${st === "meins" ? "an" : ""} ${zuletzt?.i === i ? "hx-treffer" : ""}`}
                onClick={() => klick(i)} disabled={!kann || !!erg}
                style={{ opacity: st === "gesperrt" ? 0.35 : kann || st === "meins" ? 1 : 0.6, outline: aufWeg ? "2px dashed #ffd166" : undefined, background: st === "gesperrt" ? "#3a0d16" : undefined }}
                aria-label={`Knoten Spalte ${(i % brett.w) + 1}, Zeile ${Math.floor(i / brett.w) + 1}: ${st === "frei" ? prozent(k.p) : st}${k.alarm ? ", Alarmknoten" : ""}`}>
                <span className="text-base">{st === "meins" ? "■" : st === "gesperrt" ? "✖" : k.alarm ? "⚠" : "◇"}</span>
                <span>{st === "frei" ? prozent(k.p) : ""}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2 max-w-72">
          <div className="hx-box p-3 text-sm flex flex-col gap-1">
            <span className="hx-mono text-xs opacity-70">BESTE WEG-CHANCE JETZT</span>
            <span className="hx-mono text-3xl font-black hx-glow">{prozent(bw.chance)}</span>
            <span className="text-xs opacity-80">= Produkt der Prozente auf dem besten Weg ({bw.pfad.filter(i => z[i] === "frei").map(i => prozent(brett.knoten[i].p)).join(" · ") || "schon fertig"}).</span>
            <button className="hx-btn self-start mt-1" onClick={() => setTipp(t => !t)}>{tipp ? "Weg ausblenden" : "Weg zeigen"}</button>
          </div>
          {zuletzt && <p className="hx-mono text-sm" role="status">{zuletzt.ok ? "✔ Knoten übernommen." : `✖ Fehlgeschlagen${brett.knoten[zuletzt.i].alarm ? " – Alarm!" : ""}.`}</p>}
          <p className="text-xs opacity-75">Beginne in der linken Spalte, danach nur neben eigenen Knoten. ⚠ Alarmknoten: Ein Fehlschlag dort löst Alarm aus. Ein Fehlschlag sperrt den Knoten für immer.</p>
        </div>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">Unabhängige Ereignisse multipliziert man: Viele »ziemlich sichere« Schritte hintereinander werden zusammen unsicher. Darum sind kurze Wege über sichere Knoten oft besser als lange über scheinbar gute.</p>} />}
    </div>
  );
}
