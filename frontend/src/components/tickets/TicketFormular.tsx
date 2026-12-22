"use client";
/** Formular für ein neues oder geändertes Ticket (Seite /tickets und ☰-Menü der Werkzeuge). */
import { useCallback, useEffect, useRef, useState } from "react";
import { api, type TicketIn } from "@/lib/api";
import { MarkdownFeld } from "@/components/MarkdownFeld";
import { ARTEN, PRIOS } from "./ticketArten";
import { FeatureWahl } from "./FeatureWahl";
import { BereichWahl } from "./BereichWahl";
import { TicketBilder } from "./TicketBilder";

const MAX_BILDER = 10;

export function TicketFormular({ start, onSpeichern, onAbbrechen, laeuft }: {
  start: TicketIn; onSpeichern: (t: TicketIn) => void; onAbbrechen: () => void; laeuft: boolean;
}) {
  const [t, setT] = useState<TicketIn>(start);
  const [laden, setLaden] = useState(0);
  const [fehler, setFehler] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const datei = useRef<HTMLInputElement>(null);

  const hochladen = useCallback((files: File[]) => {
    const bilder = files.filter(f => f.type.startsWith("image/"));
    if (bilder.length === 0) return;
    setFehler("");
    for (const f of bilder) {
      setLaden(n => n + 1);
      api.tickets.bildHochladen(f)
        .then(({ datei: d }) => setT(v => (v.bilder.length < MAX_BILDER ? { ...v, bilder: [...v.bilder, d] } : v)))
        .catch(() => setFehler("Ein Bild ließ sich nicht hochladen (PNG, JPEG, GIF oder WebP, höchstens 8 MB)."))
        .finally(() => setLaden(n => n - 1));
    }
  }, []);

  // Strg+V: Screenshot aus der Zwischenablage, wenn das Formular den Fokus hat
  // (oder gar nichts). Reiner Text geht weiter an das Feld darunter.
  useEffect(() => {
    const beimEinfuegen = (e: ClipboardEvent) => {
      const ziel = e.target as Node | null;
      if (ziel !== document.body && !form.current?.contains(ziel)) return;
      const bilder = Array.from(e.clipboardData?.files ?? []).filter(f => f.type.startsWith("image/"));
      if (bilder.length === 0 || e.clipboardData?.getData("text/plain")) return;
      e.preventDefault();
      e.stopPropagation();
      hochladen(bilder);
    };
    document.addEventListener("paste", beimEinfuegen, true);
    return () => document.removeEventListener("paste", beimEinfuegen, true);
  }, [hochladen]);

  return (
    <form ref={form} className="card p-4 flex flex-col gap-3" onSubmit={e => { e.preventDefault(); if (t.titel.trim()) onSpeichern(t); }}>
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
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="label">Screenshots</span>
          <button type="button" className="btn-secondary text-sm" disabled={t.bilder.length >= MAX_BILDER}
            onClick={() => datei.current?.click()}>📎 Bild hochladen</button>
          <span className="text-xs text-muted">oder mit <kbd>Strg</kbd>+<kbd>V</kbd> einfügen</span>
          {laden > 0 && <span className="text-xs text-muted">lädt hoch …</span>}
          <input ref={datei} type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden
            onChange={e => { hochladen(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
        </div>
        {fehler && <p className="text-sm text-bad">{fehler}</p>}
        <TicketBilder bilder={t.bilder} onEntfernen={d => setT(v => ({ ...v, bilder: v.bilder.filter(b => b !== d) }))} />
      </div>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn-secondary" onClick={onAbbrechen}>Abbrechen</button>
        <button type="submit" className="btn-primary" disabled={laeuft || laden > 0 || !t.titel.trim()}>Speichern</button>
      </div>
    </form>
  );
}
