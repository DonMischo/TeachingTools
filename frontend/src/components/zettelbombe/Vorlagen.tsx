"use client";
/**
 * Zettelbombe: der Editor einer Vorlage (Sätze aus Frage-Antwort-Paaren).
 * Er prüft live mit denselben Regeln wie der Server (lib/zettelbombe/satz.ts,
 * api/zettelbombe_satz.py). Gespeichert wird in der Bibliothek (SatzSeite.tsx).
 */
import { useState } from "react";
import { vorlageSpeichern } from "@/components/vorlagen/VorlageDialog";
import { MAX_PAARE, dateiname, neuesPaar, pruefeEditor, zumExport } from "@/lib/zettelbombe/satz";
import type { Satz } from "@/lib/zettelbombe/typen";

export function Editor({ start, onAbbrechen, onSpeichern }: { start: Satz; onAbbrechen: () => void; onSpeichern: (s: Satz) => void }) {
  const [s, setS] = useState<Satz>(start);
  const pr = pruefeEditor(s);
  const ok = !pr.satz && !Object.keys(pr.paare).length;

  const paarSetzen = (i: number, f: Partial<Satz["paare"][number]>) =>
    setS(alt => ({ ...alt, paare: alt.paare.map((p, j) => (j === i ? { ...p, ...f } : p)) }));
  const verschieben = (i: number, d: number) => setS(alt => {
    const j = i + d;
    if (j < 0 || j >= alt.paare.length) return alt;
    const paare = [...alt.paare];
    [paare[i], paare[j]] = [paare[j], paare[i]];
    return { ...alt, paare };
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 grid gap-3 sm:grid-cols-[3fr_2fr]">
        <label className="flex flex-col gap-1">
          <span className="label">Titel</span>
          <input className="input" value={s.titel} maxLength={120} onChange={e => setS({ ...s, titel: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Fach (optional)</span>
          <input className="input" value={s.fach ?? ""} maxLength={60} onChange={e => setS({ ...s, fach: e.target.value || undefined })} />
        </label>
      </div>

      {s.paare.map((p, i) => (
        <div key={p.id} className="card p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="font-black text-muted w-8">{i + 1}.</span>
            <input className="input flex-1" value={p.frage} maxLength={300} placeholder="Frage (LaTeX zwischen $…$ geht)"
              aria-label={`Frage ${i + 1}`} onChange={e => paarSetzen(i, { frage: e.target.value })} />
            <button className="chip" disabled={i === 0} onClick={() => verschieben(i, -1)} aria-label="nach oben">↑</button>
            <button className="chip" disabled={i === s.paare.length - 1} onClick={() => verschieben(i, 1)} aria-label="nach unten">↓</button>
            <button className="chip text-bad" disabled={s.paare.length === 1} aria-label={`Paar ${i + 1} löschen`}
              onClick={() => setS({ ...s, paare: s.paare.filter((_, j) => j !== i) })}>🗑</button>
          </div>
          <div className="pl-10 flex items-center gap-2">
            <span aria-hidden>🧾</span>
            <input className="input flex-1" value={p.antwort} maxLength={200} placeholder="Antwort auf dem Zettel"
              aria-label={`Antwort ${i + 1}`} onChange={e => paarSetzen(i, { antwort: e.target.value })} />
            <span className="text-xs text-muted font-mono" title="ID des Paares">{p.id}</span>
          </div>
          {pr.paare[i] && <p className="pl-10 text-sm text-bad">⚠ {pr.paare[i]}</p>}
        </div>
      ))}

      <div className="flex flex-wrap gap-2 items-center sticky bottom-0 bg-page py-3 border-t border-line">
        <button className="btn-secondary" disabled={s.paare.length >= MAX_PAARE}
          onClick={() => setS({ ...s, paare: [...s.paare, neuesPaar(s.paare)] })}>＋ Paar</button>
        <span className="text-sm text-muted">{s.paare.length} Paare</span>
        <span className="flex-1" />
        {pr.satz && <span className="text-sm text-bad">⚠ {pr.satz}</span>}
        <button className="btn-secondary" disabled={!ok} onClick={() => vorlageSpeichern(zumExport(s), dateiname(s))}>⬇ Als Datei</button>
        <button className="btn-secondary" onClick={onAbbrechen}>Verwerfen</button>
        <button className="btn-primary" disabled={!ok} onClick={() => onSpeichern(zumExport(s))}>💾 Speichern</button>
      </div>
    </div>
  );
}
