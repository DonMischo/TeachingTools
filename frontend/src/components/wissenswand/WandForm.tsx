"use client";
/**
 * Editor einer Wissenswand im Upload-Format (GET /api/capuths/{id}/export).
 *
 * Die Wand steht als Raster da: Spalten = Kategorien, Felder = Werte. Ein Klick
 * auf ein Feld öffnet darunter die Frage — dasselbe Formular wie in Caputh
 * (alle Fragetypen, Bilder, Szenen, Werkzeuge). Fragen aus einem Caputh lassen
 * sich übernehmen. Roh-JSON, Herunterladen und Speichern macht der
 * `VorlagenEditor` drumherum.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Feld, KLEIN_BTN, ListenFeld, StufenFeld, ZahlFeld } from "@/components/vorlagen/felder";
import { FRAGE_TYPEN, FrageForm, type CaputhFrage, type Upload } from "@/components/vorlagen/CaputhForm";
import type { Katalog } from "@/components/vorlagen/SimFelder";
import {
  alsFeld, fehler, kategorieEntfernen, kategorieVerschieben, MAX_JE_KATEGORIE, MAX_KATEGORIEN, MAX_WERT,
  naechsterWert, neueFrage, neueKategorie, spalten, umbenennen, type WandFrage, type WandJson,
} from "@/lib/wissenswand/raster";

const WAND_TYPEN = FRAGE_TYPEN.filter(([t]) => t !== "survey");

export function WandForm({ value, onChange, upload, katalog }: { value: WandJson; onChange: (v: WandJson) => void; upload?: Upload; katalog?: Katalog }) {
  const set = (patch: Partial<WandJson>) => onChange({ ...value, ...patch });
  const fragen = value.questions;
  const setFragen = (questions: WandFrage[]) => set({ questions });
  const [auswahl, setAuswahl] = useState<number | null>(null);
  const [holen, setHolen] = useState(false);
  const raster = spalten(fragen);
  const probleme = fehler(fragen);
  const gewaehlt = auswahl !== null ? fragen[auswahl] : undefined;

  function feldNeu(kategorie: string) {
    setFragen([...fragen, neueFrage(kategorie, naechsterWert(fragen, kategorie))]);
    setAuswahl(fragen.length);
  }

  function aendern(i: number, q: WandFrage) {
    setFragen(fragen.map((x, j) => (j === i ? q : x)));
  }

  function entfernen(i: number) {
    if (!confirm("Dieses Feld löschen?")) return;
    setFragen(fragen.filter((_, j) => j !== i));
    setAuswahl(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="grid gap-3 sm:grid-cols-2">
        <Feld label="Titel *" className="sm:col-span-2">
          <input className="input" value={value.title} onChange={e => set({ title: e.target.value })} />
        </Feld>
        <Feld label="Beschreibung" className="sm:col-span-2">
          <input className="input" value={value.description ?? ""} onChange={e => set({ description: e.target.value || null })} />
        </Feld>
        <Feld label="Klassenstufen"><StufenFeld value={value.grades ?? []} onChange={grades => set({ grades })} /></Feld>
        <Feld label="Schlagwörter" hint="durch Kommas getrennt">
          <ListenFeld value={value.tags ?? []} onChange={tags => set({ tags })} placeholder="z. B. erdkunde, planeten" />
        </Feld>
        <Feld label="Hauspunkte für die Klasse (bei 100 %)" hint="höchstens 2 je Feld">
          <ZahlFeld value={value.max_points} onChange={v => set({ max_points: v ?? 0 })} />
        </Feld>
        <Feld label="Antwortzeit je Frage (Sekunden)">
          <ZahlFeld value={value.time_limit_default} onChange={v => set({ time_limit_default: v ?? 30 })} />
        </Feld>
        <Feld label="Vorschauzeit vor den Antworten (Sekunden)" hint="0 = du schaltest selbst weiter">
          <ZahlFeld value={value.preview_time_default} onChange={v => set({ preview_time_default: v ?? 3 })} />
        </Feld>
        <div className="flex flex-col gap-2 justify-end">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!value.settings?.minuspunkte}
              onChange={e => set({ settings: { ...value.settings, minuspunkte: e.target.checked } })} />
            Minuspunkte: eine ganz falsche Antwort kostet den Feldwert
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!value.settings?.randomize_answer_order}
              onChange={e => set({ settings: { ...value.settings, randomize_answer_order: e.target.checked } })} />
            Antworten in zufälliger Reihenfolge zeigen
          </label>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-semibold text-sm flex-1">Die Wand ({raster.length} Kategorien, {fragen.length} Felder)</h3>
          <button type="button" className={KLEIN_BTN} onClick={() => setHolen(h => !h)}>📥 Frage aus Caputh übernehmen</button>
          <button type="button" className={KLEIN_BTN} disabled={raster.length >= MAX_KATEGORIEN}
            onClick={() => feldNeu(neueKategorie(fragen))}>+ Kategorie</button>
        </div>

        {holen && (
          <CaputhHolen kategorien={raster.map(s => s.name)} onHolen={(q, kategorie) => {
            setFragen([...fragen, alsFeld(q, kategorie, naechsterWert(fragen, kategorie))]);
            setAuswahl(fragen.length);
          }} />
        )}

        <div className="grid gap-2 overflow-x-auto" style={{ gridTemplateColumns: `repeat(${Math.max(1, raster.length)}, minmax(9rem, 1fr))` }}>
          {raster.map((s, si) => (
            <div key={si} className="flex flex-col gap-1.5 min-w-0">
              <SpaltenKopf name={s.name} erste={si === 0} letzte={si === raster.length - 1}
                onUmbenennen={neu => setFragen(umbenennen(fragen, s.name, neu))}
                onVerschieben={r => setFragen(kategorieVerschieben(fragen, s.name, r))}
                onEntfernen={() => {
                  if (confirm(`Kategorie »${s.name}« mit allen ${s.indizes.length} Feldern löschen?`)) {
                    setFragen(kategorieEntfernen(fragen, s.name));
                    setAuswahl(null);
                  }
                }} />
              {s.indizes.map(i => {
                const q = fragen[i];
                return (
                  <button key={i} type="button" onClick={() => setAuswahl(auswahl === i ? null : i)}
                    className={`rounded-lg border-2 px-2 py-1.5 text-left transition-colors ${auswahl === i ? "border-accent bg-surface-hover" : "border-line bg-page hover:border-accent"}`}>
                    <span className="flex items-center gap-1 font-black tabular-nums">{q.wert}{q.joker && <span title="Joker">🃏</span>}</span>
                    <span className={`block text-xs truncate ${q.question ? "text-muted" : "text-bad italic"}`}>{q.question || "ohne Frage"}</span>
                  </button>
                );
              })}
              <button type="button" className={KLEIN_BTN} disabled={s.indizes.length >= MAX_JE_KATEGORIE}
                onClick={() => feldNeu(s.name)}>+ Feld</button>
            </div>
          ))}
        </div>
        {raster.length === 0 && (
          <button type="button" className="btn-primary text-sm self-start" onClick={() => feldNeu("Kategorie 1")}>+ Erste Kategorie</button>
        )}
      </section>

      {gewaehlt && auswahl !== null && (
        <section className="flex flex-col gap-3 rounded-xl border-2 border-accent/50 bg-page p-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] items-end">
            <Feld label="Kategorie">
              <select className="input" value={gewaehlt.kategorie} onChange={e => aendern(auswahl, { ...gewaehlt, kategorie: e.target.value })}>
                {raster.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            </Feld>
            <Feld label="Wert" hint={`1 – ${MAX_WERT}`}>
              <ZahlFeld className="input w-28" value={gewaehlt.wert} onChange={v => aendern(auswahl, { ...gewaehlt, wert: v ?? 0 })} />
            </Feld>
            <label className="flex items-center gap-2 text-sm pb-2" title="Zählt doppelt; erst beim Aufdecken sichtbar">
              <input type="checkbox" checked={!!gewaehlt.joker}
                onChange={e => {
                  // eslint-disable-next-line @typescript-eslint/no-unused-vars
                  const { joker: _j, ...rest } = gewaehlt;
                  aendern(auswahl, e.target.checked ? { ...rest, joker: true } : rest);
                }} />
              🃏 Joker
            </label>
            <button type="button" className={`${KLEIN_BTN} mb-1.5 hover:border-bad hover:text-bad`} onClick={() => entfernen(auswahl)}>🗑 Feld löschen</button>
          </div>
          <FrageForm q={gewaehlt} i={auswahl} upload={upload} katalog={katalog} typen={WAND_TYPEN}
            onChange={nq => aendern(auswahl, { ...(nq as WandFrage), kategorie: gewaehlt.kategorie, wert: gewaehlt.wert, ...(gewaehlt.joker ? { joker: true } : {}) })} />
        </section>
      )}

      {probleme.length > 0 && (
        <ul className="text-xs text-bad list-disc pl-5">{probleme.map((p, i) => <li key={i}>{p}</li>)}</ul>
      )}
    </div>
  );
}

function SpaltenKopf({ name, erste, letzte, onUmbenennen, onVerschieben, onEntfernen }: {
  name: string; erste: boolean; letzte: boolean;
  onUmbenennen: (neu: string) => void; onVerschieben: (r: -1 | 1) => void; onEntfernen: () => void;
}) {
  return (
    <div className="rounded-lg bg-accent text-accent-fg p-1.5 flex flex-col gap-1">
      <input key={name} defaultValue={name} aria-label="Name der Kategorie"
        className="bg-transparent font-bold text-sm text-center outline-none border-b border-accent-fg/30 focus:border-accent-fg"
        onBlur={e => { const neu = e.target.value.trim(); if (neu && neu !== name) onUmbenennen(neu); else e.target.value = name; }}
        onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      <div className="flex justify-center gap-1 text-xs">
        <button type="button" disabled={erste} onClick={() => onVerschieben(-1)} className="px-1.5 rounded hover:bg-black/15 disabled:opacity-30" title="nach links">←</button>
        <button type="button" onClick={onEntfernen} className="px-1.5 rounded hover:bg-black/15" title="Kategorie löschen">🗑</button>
        <button type="button" disabled={letzte} onClick={() => onVerschieben(1)} className="px-1.5 rounded hover:bg-black/15 disabled:opacity-30" title="nach rechts">→</button>
      </div>
    </div>
  );
}

/** Eine Frage aus einem bestehenden Caputh auf die Wand holen — samt Werkzeug und Szene. */
function CaputhHolen({ kategorien, onHolen }: { kategorien: string[]; onHolen: (q: CaputhFrage, kategorie: string) => void }) {
  const { data: alle = [] } = useQuery({ queryKey: ["capuths"], queryFn: api.capuths.list });
  const [quizId, setQuizId] = useState<number | null>(null);
  const [ziel, setZiel] = useState(kategorien[0] ?? "Kategorie 1");
  const { data: quiz } = useQuery({
    queryKey: ["caputh-export", quizId], enabled: quizId !== null,
    queryFn: () => api.capuths.exportJson(quizId!) as Promise<{ questions: CaputhFrage[] }>,
  });
  const quellen = alle.filter(q => q.quiz_type !== "wissenswand");
  const passend = (quiz?.questions ?? []).filter(q => q.type !== "survey");

  return (
    <div className="rounded-xl border border-line bg-page p-3 flex flex-col gap-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Feld label="Aus welchem Caputh?">
          <select className="input" value={quizId ?? ""} onChange={e => setQuizId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">— wählen —</option>
            {quellen.map(q => <option key={q.id} value={q.id}>{q.title} ({q.question_count})</option>)}
          </select>
        </Feld>
        <Feld label="In welche Kategorie?">
          <select className="input" value={ziel} onChange={e => setZiel(e.target.value)}>
            {(kategorien.length ? kategorien : [ziel]).map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        </Feld>
      </div>
      {quizId !== null && (
        <ul className="flex flex-col gap-1 max-h-60 overflow-y-auto">
          {passend.map((q, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              <span className="flex-1 truncate">{q.question}</span>
              {q.sim && <span title="mit Werkzeug">🧪</span>}
              <button type="button" className={KLEIN_BTN} onClick={() => onHolen(q, ziel)}>+ auf die Wand</button>
            </li>
          ))}
          {quiz && passend.length === 0 && <li className="text-xs text-muted">Keine passenden Fragen (Umfragen passen nicht auf die Wand).</li>}
        </ul>
      )}
    </div>
  );
}
