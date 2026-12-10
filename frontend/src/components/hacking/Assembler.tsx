"use client";
import { useState } from "react";
import { ARGUMENTE, AUFGABEN, BEFEHLE, MAX_ZEILEN, MIT_ARG, pruefe, punkteFuer, type Aufgabe, type Zeile } from "@/lib/hacking/assembler";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const leer = (): Zeile[] => Array.from({ length: MAX_ZEILEN }, () => ({ op: "NOP" as const }));

export default function Assembler({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const [nr, setNr] = useState(0);
  const [prog, setProg] = useState<Zeile[]>(leer);
  const [punkte, setPunkte] = useState(0);
  const [bericht, setBericht] = useState<ReturnType<typeof pruefe> | null>(null);
  const { erg, melde } = useEnde(onEnde);
  const a: Aufgabe = AUFGABEN[nr];

  const setze = (i: number, z: Zeile) => { setProg(p => p.map((q, k) => (k === i ? z : q))); setBericht(null); };
  const lauf = () => {
    const b = pruefe(a, prog);
    setBericht(b);
    if (!b.ok) return;
    const p = punkte + punkteFuer(a, prog);
    setPunkte(p);
    if (nr === AUFGABEN.length - 1) { melde(true, p, `Alle ${AUFGABEN.length} Aufgaben gelöst.`); return; }
    setTimeout(() => { setNr(nr + 1); setProg(leer()); setBericht(null); }, 900);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>AUFGABE {nr + 1}/{AUFGABEN.length}: {a.name}</span><span>PUNKTE {punkte}</span></div>
      <p className="text-sm max-w-2xl">{a.text}</p>
      <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
        <div className="hx-box p-3 flex flex-col gap-1.5" role="group" aria-label="Programm">
          {prog.map((z, i) => (
            <div key={i} className="flex gap-1.5 items-center hx-mono text-sm">
              <span className="opacity-50 w-4">{i + 1}</span>
              <select className="hx-feld px-1 py-1" value={z.op} disabled={!!erg} aria-label={`Zeile ${i + 1} Befehl`}
                onChange={e => { const op = e.target.value as Zeile["op"]; setze(i, { op, arg: MIT_ARG.includes(op) ? "1" : undefined }); }}>
                {BEFEHLE.map(b => <option key={b}>{b}</option>)}
              </select>
              {MIT_ARG.includes(z.op) && (
                <select className="hx-feld px-1 py-1" value={z.arg} disabled={!!erg} aria-label={`Zeile ${i + 1} Wert`} onChange={e => setze(i, { ...z, arg: e.target.value })}>
                  {ARGUMENTE.map(x => <option key={x}>{x}</option>)}
                </select>
              )}
            </div>
          ))}
          <div className="flex gap-2 mt-2"><button className="hx-btn" onClick={lauf} disabled={!!erg}>▶ Ausführen</button><button className="hx-btn" onClick={() => { setProg(leer()); setBericht(null); }} disabled={!!erg}>Leeren</button></div>
        </div>
        <div className="hx-box p-3 hx-mono text-sm flex flex-col gap-2">
          <div className="opacity-70 text-xs">TESTS (das Programm läuft für jede Zahl von vorn)</div>
          {a.tests.map((te, i) => {
            const e = bericht?.ergebnisse[i];
            return (
              <div key={i}>
                <div>Eingabe: {te.ein.join(", ")}</div>
                <div>Soll: {te.aus.join(", ")}</div>
                {e && <div className={e.ok ? "hx-glow" : ""} style={e.ok ? undefined : { color: "#ff3b5c" }}>{e.ok ? "✔ stimmt" : `✖ Ist: ${e.ist.join(", ") || "–"}`}</div>}
              </div>
            );
          })}
          {bericht?.ok && nr < AUFGABEN.length - 1 && <div className="hx-glow">▣ Aufgabe gelöst – nächste …</div>}
          <p className="text-xs opacity-70 mt-auto">IN liest die nächste Zahl in ACC · OUT gibt ACC aus · SAV: BAK = ACC · SWP tauscht ACC und BAK · ADD/SUB mit Zahl oder BAK.</p>
        </div>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
