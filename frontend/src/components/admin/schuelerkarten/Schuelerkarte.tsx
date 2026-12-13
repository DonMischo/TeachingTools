"use client";
/**
 * Schülerkarte (Vorschau) und Feldwahl — gemeinsam für die Seite
 * »Schülerkarten« und »Kärtchen drucken« in der Benutzerverwaltung.
 * Druckseite und Daten: lib/benutzer/karten.ts.
 */
import { useEffect, useRef, useState } from "react";
import { FELD_VORSCHLAEGE, neuesFeld, type Kartenfeld, type KartenDaten } from "@/lib/benutzer/karten";

export function Schuelerkarte({ karte, felder, fuss }: { karte: KartenDaten; felder: Kartenfeld[]; fuss?: string }) {
  const zeilen = felder.filter(f => karte.fields[f.dbKey]);
  // Ohne Nachnamen (Klassenkonto) steht der Vorname bzw. Benutzername groß im Kopf —
  // dann so geschrieben, wie er eingetippt wird (nicht in Großbuchstaben)
  const gross = karte.nachname || karte.vorname;
  const klein = karte.nachname ? karte.vorname : "";
  return (
    <div className="student-card rounded-xl border border-line bg-surface overflow-hidden"
      style={{ breakInside: "avoid", pageBreakInside: "avoid" }}>
      <div className="bg-accent px-4 pt-3 pb-2.5">
        <div className={`font-black text-accent-fg text-base leading-tight tracking-wide ${karte.nachname ? "uppercase" : "font-mono"}`}>{gross}</div>
        {klein && <div className="font-semibold text-accent-fg text-sm opacity-90">{klein}</div>}
        {karte.klasse && <div className="text-accent-fg text-xs opacity-70 mt-0.5 font-mono">{karte.klasse}</div>}
      </div>
      {zeilen.length > 0 && (
        <div className="px-4 py-2.5 flex flex-col gap-1.5">
          {zeilen.map(f => (
            <div key={f.id} className="flex gap-2 text-xs">
              <span className="text-muted shrink-0 w-28 truncate">{f.alias || f.dbKey}:</span>
              <span className="font-mono font-medium break-all">{karte.fields[f.dbKey]}</span>
            </div>
          ))}
        </div>
      )}
      {fuss && <div className="border-t border-dashed border-line px-4 py-1.5 text-[11px] text-muted">{fuss}</div>}
    </div>
  );
}

/** Felder wählen, beschriften und ordnen. */
export function FeldWahl({ felder, onChange, verfuegbar }: {
  felder: Kartenfeld[];
  onChange: (felder: Kartenfeld[]) => void;
  verfuegbar: string[];
}) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const knopf = useRef<HTMLButtonElement>(null);
  const liste = useRef<HTMLDivElement>(null);

  // Schließen bei Klick daneben
  useEffect(() => {
    if (!rect) return;
    function handler(e: MouseEvent) {
      if (!liste.current?.contains(e.target as Node) && !knopf.current?.contains(e.target as Node)) setRect(null);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [rect]);

  const benutzt = new Set(felder.map(f => f.dbKey));
  const frei = verfuegbar.filter(k => !benutzt.has(k));

  function verschieben(i: number, dir: -1 | 1) {
    const next = [...felder];
    const ziel = i + dir;
    if (ziel < 0 || ziel >= next.length) return;
    [next[i], next[ziel]] = [next[ziel], next[i]];
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-2">
      {felder.length === 0 ? (
        <p className="text-xs text-muted italic py-1">Noch keine Felder gewählt — unten hinzufügen.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {felder.map((f, i) => (
            <div key={f.id} className="flex items-center gap-2 bg-page rounded-lg px-2 py-1.5 border border-line">
              <div className="flex flex-col gap-0.5 shrink-0">
                <button type="button" onClick={() => verschieben(i, -1)} disabled={i === 0}
                  className="text-[8px] leading-none text-muted hover:text-fg disabled:opacity-20 px-0.5" title="Nach oben">▲</button>
                <button type="button" onClick={() => verschieben(i, 1)} disabled={i === felder.length - 1}
                  className="text-[8px] leading-none text-muted hover:text-fg disabled:opacity-20 px-0.5" title="Nach unten">▼</button>
              </div>
              <span className="text-xs font-mono text-muted w-32 shrink-0 truncate" title={f.dbKey}>{f.dbKey}</span>
              <input type="text" value={f.alias}
                onChange={e => onChange(felder.map(x => x.id === f.id ? { ...x, alias: e.target.value } : x))}
                placeholder={FELD_VORSCHLAEGE[f.dbKey] || f.dbKey}
                className="input text-xs py-1 flex-1 min-w-0" title="Bezeichnung auf der Karte"
                aria-label={`Bezeichnung für ${f.dbKey}`} />
              <button type="button" onClick={() => onChange(felder.filter(x => x.id !== f.id))}
                className="text-muted hover:text-bad transition-colors text-sm px-1 shrink-0" title="Entfernen"
                aria-label={`${f.dbKey} entfernen`}>×</button>
            </div>
          ))}
        </div>
      )}

      <button ref={knopf} type="button"
        onClick={() => setRect(r => (r ? null : knopf.current?.getBoundingClientRect() ?? null))}
        disabled={verfuegbar.length === 0}
        className={`self-start flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-dashed transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${rect ? "border-accent text-accent" : "border-line hover:border-accent hover:text-accent"}`}>
        <span className="text-base leading-none">+</span>
        Feld hinzufügen
        {frei.length > 0 && <span className="text-muted">({frei.length} verfügbar)</span>}
        {verfuegbar.length === 0 && <span className="text-muted">(Schüler laden…)</span>}
      </button>

      {/* Fest positioniert: entkommt jedem overflow:hidden darüber */}
      {rect && (
        <div ref={liste} role="listbox" aria-label="Verfügbare Felder"
          style={{ position: "fixed", top: rect.bottom + 6, left: rect.left, minWidth: Math.max(rect.width, 260), zIndex: 9999 }}
          className="bg-surface border border-line rounded-xl shadow-xl overflow-hidden">
          {frei.length === 0 ? (
            <div className="px-4 py-3 text-xs text-muted">Alle verfügbaren Felder bereits hinzugefügt.</div>
          ) : (
            <div className="max-h-64 overflow-y-auto">
              {frei.map(key => (
                <button key={key} type="button" role="option" aria-selected={false}
                  onClick={() => { onChange([...felder, neuesFeld(key)]); setRect(null); }}
                  className="w-full text-left px-4 py-2.5 text-sm hover:bg-surface-hover flex items-center gap-3 transition-colors">
                  <span className="font-mono text-xs text-muted w-36 shrink-0 truncate">{key}</span>
                  {FELD_VORSCHLAEGE[key] && <span className="text-muted text-xs">→ {FELD_VORSCHLAEGE[key]}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
