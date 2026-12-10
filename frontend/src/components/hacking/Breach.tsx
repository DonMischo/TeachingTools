"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { bestmoeglich, erlaubt, erzeuge, geknackt, punkteFuer, STUFEN, type Feld } from "@/lib/hacking/breach";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { markiere } from "@/lib/hacking/fortschritt";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

/** Wie viele Codes einer Folge stehen schon am Ende des Puffers? */
function stand(puffer: string[], codes: string[]): number {
  for (let k = Math.min(codes.length - 1, puffer.length); k > 0; k--) {
    if (codes.slice(0, k).every((c, i) => puffer[puffer.length - k + i] === c)) return k;
  }
  return 0;
}

export default function Breach({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const cfg = STUFEN[stufe];
  const ZEIT = cfg.zeit;
  const runde = useMemo(() => erzeuge(zufall(seed + stufe * 101), cfg.n, cfg.puffer), [seed, stufe, cfg]);
  const [pfad, setPfad] = useState<Feld[]>([]);
  const [rest, setRest] = useState<number>(ZEIT);
  const { erg, melde } = useEnde(onEnde);
  const puffer = pfad.map(f => runde.matrix[f.y][f.x]);
  const punkte = punkteFuer(puffer, runde.folgen);
  const alle = runde.folgen.every(f => geknackt(puffer, f.codes));
  const aus = useRef(false);

  const abschluss = (grund: string) => {
    if (aus.current) return;
    aus.current = true;
    const ok = punkte > 0;
    if (alle && stufe > 0) markiere(stufe === 1 ? "breach-mittel" : "breach-schwer");
    melde(ok, punkte + (alle ? 100 : 0), ok ? `${grund} – ${runde.folgen.filter(f => geknackt(puffer, f.codes)).length} von ${runde.folgen.length} Folgen geknackt.` : `${grund} – keine Folge geknackt. So wäre es gegangen: ${runde.loesung.map(f => runde.matrix[f.y][f.x]).join(" ")}.`);
  };
  const abschlussRef = useRef(abschluss);
  abschlussRef.current = abschluss;

  const gestartet = pfad.length > 0;
  useEffect(() => {
    // Die Zeit läuft erst ab dem ersten gewählten Feld, damit man in Ruhe planen kann
    if (erg || !gestartet) return;
    const t = setInterval(() => setRest(r => Math.max(0, r - 0.25)), 250);
    return () => clearInterval(t);
  }, [erg, gestartet]);
  useEffect(() => {
    if (erg) return;
    if (rest <= 0) abschlussRef.current("Zeit abgelaufen");
    else if (pfad.length >= runde.puffer) abschlussRef.current("Puffer voll");
    else if (alle) abschlussRef.current("Alle Folgen geknackt");
  }, [rest, pfad.length, alle, erg, runde.puffer]);

  const waehle = (f: Feld) => { if (!erg && erlaubt(pfad, f, runde.n)) setPfad(p => [...p, f]); };
  const beste = useMemo(() => bestmoeglich(runde.matrix, runde.folgen, runde.puffer, runde.loesung), [runde]);
  const waehleStufe = (i: number) => { if (gestartet || erg) return; setStufe(i); setRest(STUFEN[i].zeit); };
  const naechsteZeile = pfad.length % 2 === 1 ? "x" : "y";
  const letzt = pfad[pfad.length - 1];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 flex-wrap items-center" role="group" aria-label="Schwierigkeit">
        <span className="hx-mono text-xs opacity-70">SCHWIERIGKEIT</span>
        {STUFEN.map((s, i) => (
          <button key={s.name} className={`hx-btn ${stufe === i ? "hx-feld an" : ""}`} onClick={() => waehleStufe(i)} disabled={gestartet || !!erg} aria-pressed={stufe === i}>
            {s.name}: {s.n}×{s.n}, Puffer {s.puffer}
          </button>
        ))}
      </div>
      <div className="hx-zeit" aria-label={`Noch ${Math.ceil(rest)} Sekunden`}><i style={{ width: `${(rest / ZEIT) * 100}%` }} className={rest < 10 ? "gefahr" : ""} /></div>
      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <div className="hx-box p-3">
          <div className="hx-mono text-xs opacity-70 mb-2">CODE-MATRIX</div>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${runde.n}, minmax(0, 3.4rem))` }}>
            {runde.matrix.map((zeile, y) => zeile.map((c, x) => {
              const benutzt = pfad.some(p => p.x === x && p.y === y);
              const ok = !erg && !benutzt && erlaubt(pfad, { x, y }, runde.n);
              return (
                <button key={`${x}-${y}`} disabled={!ok} onClick={() => waehle({ x, y })} aria-label={`${c} Spalte ${x + 1} Zeile ${y + 1}`}
                  className={`hx-feld h-12 ${benutzt ? "an" : ""} ${ok ? "rand" : ""} ${!ok && !benutzt ? "weg" : ""}`}>{c}</button>
              );
            }))}
          </div>
          <p className="hx-mono text-xs opacity-70 mt-2">{pfad.length === 0 ? "Start: oberste Zeile" : `Weiter in ${naechsteZeile === "x" ? `Spalte ${letzt.x + 1}` : `Zeile ${letzt.y + 1}`}`}</p>
        </div>
        <div className="flex flex-col gap-4">
          <div className="hx-box p-3">
            <div className="hx-mono text-xs opacity-70 mb-2">PUFFER {pfad.length}/{runde.puffer}</div>
            <div className="flex gap-1.5 flex-wrap">
              {Array.from({ length: runde.puffer }, (_, i) => <div key={i} className={`hx-feld w-12 h-10 ${puffer[i] ? "an" : ""}`}>{puffer[i] ?? ""}</div>)}
            </div>
          </div>
          <div className="hx-box p-3 flex flex-col gap-2">
            <div className="hx-mono text-xs opacity-70">FOLGEN · {punkte} Punkte</div>
            {runde.folgen.map(f => {
              const fertig = geknackt(puffer, f.codes);
              const k = fertig ? f.codes.length : stand(puffer, f.codes);
              return (
                <div key={f.name} className={`flex items-center gap-3 flex-wrap ${fertig ? "" : "opacity-90"}`}>
                  <div className="flex gap-1">{f.codes.map((c, i) => <span key={i} className={`hx-feld w-9 h-8 text-sm ${i < k ? "an" : ""}`}>{c}</span>)}</div>
                  <span className="hx-mono text-xs">{fertig ? "✔ " : ""}{f.name} · {f.punkte}</span>
                </div>
              );
            })}
          </div>
          {!erg && (
            <div className="flex gap-2 flex-wrap">
              <button className="hx-btn" onClick={() => setPfad(p => p.slice(0, -1))} disabled={pfad.length === 0}>↶ Zug zurück</button>
              <button className="hx-btn" onClick={() => setPfad([])} disabled={pfad.length === 0}>Neu anfangen</button>
              <button className="hx-btn" onClick={() => abschluss("Abgeschickt")} disabled={pfad.length === 0}>Puffer abschicken</button>
            </div>
          )}
          {!erg && !gestartet && <p className="hx-mono text-xs opacity-70">Die Zeit startet mit deinem ersten Feld ({ZEIT} Sekunden). Alle drei Folgen lassen sich in einem Puffer unterbringen – die Folgen überlappen. Größere Raster haben längere Folgen und mehr Punkte.</p>}
        </div>
      </div>
      {erg && (
        <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={
          <div className="hx-mono text-xs flex flex-col gap-1">
            <span>MAXIMAL MÖGLICH: {beste.punkte} Punkte (alle drei Folgen)</span>
            {punkteFuer(puffer, runde.folgen) < beste.punkte && (
              <span>EINE LÖSUNG: {beste.pfad.map(f => `${runde.matrix[f.y][f.x]} (S${f.x + 1}/Z${f.y + 1})`).join(" → ")}</span>
            )}
          </div>
        } />
      )}
    </div>
  );
}
