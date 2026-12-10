"use client";
import { useEffect, useState } from "react";
import { anfang, punkteDialog, sichtbar, SZENEN, waehle, type Option, type Stand } from "@/lib/hacking/dialog";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const HINWEIS: Record<string, string> = {
  chef: "📌 Chef: Herr Vogel", frau: "📌 Brandt arbeitet in der Buchhaltung", ticket: "📌 Ticketnummer IT-4471 (aus dem Papiermüll)",
};

export default function Anruf({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const [s, setS] = useState<Stand>(anfang);
  const { erg, melde } = useEnde(onEnde);
  const szene = SZENEN[s.szene];

  useEffect(() => {
    if (szene.ende === "sieg") melde(true, punkteDialog(s), "Du hast den Reset-Code bekommen – ein Anruf hat gereicht.");
    else if (szene.ende === "verloren") melde(false, 0, "Frau Brandt hat aufgelegt.");
  }, [szene, s, melde]);

  const optionen = szene.optionen;
  const gesperrt = (o: Option) => !!o.braucht && !o.braucht.every(h => s.hinweise.includes(h));
  const warnungen = [...new Set(s.warnungen)];

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap items-center">
        <span>MISSTRAUEN {"▮".repeat(Math.min(3, s.verdacht))}{"▯".repeat(Math.max(0, 3 - s.verdacht))}</span>
        <span>VERTRAUEN {"▮".repeat(Math.min(2, s.vertrauen))}{"▯".repeat(Math.max(0, 2 - s.vertrauen))}</span>
      </div>
      {s.hinweise.length > 0 && <div className="flex gap-2 flex-wrap">{s.hinweise.map(h => <span key={h} className="hx-box px-2 py-1 text-xs hx-mono">{HINWEIS[h]}</span>)}</div>}
      <div className="hx-box p-3 flex flex-col gap-2 max-h-72 overflow-y-auto" aria-live="polite">
        {s.verlauf.filter(v => v.wer !== "Vorbereitung").map((v, i) => (
          <div key={i} className={`max-w-[85%] text-sm rounded-xl px-3 py-2 border ${v.wer === "Du" ? "self-end border-[color:var(--hx)] bg-[color:var(--hx-dim)]" : "self-start border-[color:var(--hx-dim)]"}`}>
            <div className="hx-mono text-[10px] opacity-60">{v.wer}</div>{v.text}
          </div>
        ))}
        {szene.text && <div className="self-start max-w-[85%] text-sm rounded-xl px-3 py-2 border border-[color:var(--hx)]"><div className="hx-mono text-[10px] opacity-60">{szene.wer}</div>{szene.text}</div>}
      </div>
      {!szene.ende && (
        <div className="flex flex-col gap-2">
          {optionen.filter(o => !o.nicht || !s.hinweise.includes(o.nicht)).map((o, i) => (
            <button key={i} disabled={gesperrt(o) || !sichtbar(s, o)} onClick={() => setS(x => waehle(x, o))} className="hx-btn text-left normal-case tracking-normal">
              {gesperrt(o) && "🔒 "}{o.text}{gesperrt(o) && <span className="opacity-60 text-xs"> – dafür fehlt dir ein Hinweis aus der Vorbereitung</span>}
            </button>
          ))}
        </div>
      )}
      {erg && (
        <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={warnungen.length > 0 && (
          <div>
            <div className="hx-mono text-xs opacity-70 mb-1">WORAN MAN SO EINEN ANRUF ERKENNT</div>
            <ul className="list-disc pl-5 text-sm flex flex-col gap-1">{warnungen.map(w => <li key={w}>{w}</li>)}</ul>
          </div>
        )} />
      )}
    </div>
  );
}
