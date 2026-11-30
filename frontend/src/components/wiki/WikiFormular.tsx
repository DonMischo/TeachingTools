"use client";
import { useState } from "react";
import type { WikiSeiteIn } from "@/lib/api";
import { MarkdownFeld } from "@/components/MarkdownFeld";
import { FeatureWahl } from "@/components/tickets/FeatureWahl";

export function WikiFormular({ start, kategorien, onSpeichern, onAbbrechen, laeuft }: {
  start: WikiSeiteIn;
  kategorien: string[];
  onSpeichern: (s: WikiSeiteIn) => void;
  onAbbrechen: () => void;
  laeuft: boolean;
}) {
  const [s, setS] = useState<WikiSeiteIn>(start);
  return (
    <form className="card p-4 flex flex-col gap-3" onSubmit={e => { e.preventDefault(); if (s.titel.trim()) onSpeichern(s); }}>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <label className="label">Titel
          <input className="input" required maxLength={200} value={s.titel} onChange={e => setS({ ...s, titel: e.target.value })} />
        </label>
        <label className="label">Kategorie
          <input className="input" list="wiki-kategorien" maxLength={80} value={s.kategorie}
            onChange={e => setS({ ...s, kategorie: e.target.value })} />
          <datalist id="wiki-kategorien">{kategorien.map(k => <option key={k} value={k} />)}</datalist>
        </label>
      </div>
      <label className="label">Gehört zu Werkzeug (dann öffnet das ☰-Menü dort diese Seite)
        <FeatureWahl wert={s.feature ?? ""} onChange={feature => setS(v => ({ ...v, feature }))} />
      </label>
      <div className="label">Inhalt (Markdown)</div>
      <MarkdownFeld label="Inhalt" wert={s.inhalt} onChange={inhalt => setS(v => ({ ...v, inhalt }))} />
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn-secondary" onClick={onAbbrechen}>Abbrechen</button>
        <button type="submit" className="btn-primary" disabled={laeuft || !s.titel.trim()}>Speichern</button>
      </div>
    </form>
  );
}
