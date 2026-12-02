"use client";
/** Formular für ein neues oder geändertes Ticket (Seite /tickets und ☰-Menü der Werkzeuge). */
import { useState } from "react";
import type { TicketIn } from "@/lib/api";
import { MarkdownFeld } from "@/components/MarkdownFeld";
import { ARTEN, PRIOS } from "./ticketArten";
import { FeatureWahl } from "./FeatureWahl";
import { BereichWahl } from "./BereichWahl";

export function TicketFormular({ start, onSpeichern, onAbbrechen, laeuft }: {
  start: TicketIn; onSpeichern: (t: TicketIn) => void; onAbbrechen: () => void; laeuft: boolean;
}) {
  const [t, setT] = useState<TicketIn>(start);
  return (
    <form className="card p-4 flex flex-col gap-3" onSubmit={e => { e.preventDefault(); if (t.titel.trim()) onSpeichern(t); }}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Art">
        {ARTEN.map(a => (
          <button key={a.id} type="button" onClick={() => setT({ ...t, art: a.id })}
            className={`chip ${t.art === a.id ? "chip-on" : ""}`}>{a.label}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Dringlichkeit">
        <span className="text-xs text-muted mr-1">Dringlichkeit:</span>
        {PRIOS.map(p => (
          <button key={p.id} type="button" onClick={() => setT({ ...t, prio: p.id })}
            className={`chip ${t.prio === p.id ? "chip-on" : ""}`}>{p.label}</button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <label className="label">Titel
          <input className="input" required maxLength={200} value={t.titel} onChange={e => setT({ ...t, titel: e.target.value })} />
        </label>
        <label className="label">{t.art === "wunsch" ? "Gehört zu (optional)" : "Betrifft"}
          <FeatureWahl wert={t.feature} onChange={feature => setT({ ...t, feature })} />
        </label>
      </div>
      <label className="label sm:max-w-[50%]">Bereich (optional)
        <BereichWahl wert={t.bereich} onChange={bereich => setT(v => ({ ...v, bereich }))} />
      </label>
      <div className="label">Beschreibung</div>
      <MarkdownFeld label="Beschreibung" wert={t.text} onChange={text => setT(v => ({ ...v, text }))} />
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn-secondary" onClick={onAbbrechen}>Abbrechen</button>
        <button type="submit" className="btn-primary" disabled={laeuft || !t.titel.trim()}>Speichern</button>
      </div>
    </form>
  );
}
