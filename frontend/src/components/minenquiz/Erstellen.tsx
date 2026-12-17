"use client";
/**
 * Lehrkraft: die Fragen eines Satzes bearbeiten. Im Formular, als Text (eine
 * Frage je Zeile) oder direkt als JSON; JSON lässt sich auch als Datei importieren
 * und exportieren. Gespeichert wird erst mit »Speichern« (`onSpeichern`);
 * Feldgröße und Startform sind Sache der Sitzung (Optionen.tsx).
 */
import { useEffect, useRef, useState } from "react";
import {
  STANDARD, STUFEN, alsJson, alsText, ausJson, ausText, neueId,
  type Einstellungen, type Frage, type Stufe,
} from "@/lib/minenquiz/fragen";

type Ansicht = "formular" | "text" | "json";

const teile = (s: string) => s.split(";").map(t => t.trim()).filter(Boolean);

function FrageZeile({ frage, nr, aendern, loeschen, schieben }: {
  frage: Frage; nr: number;
  aendern: (f: Frage) => void; loeschen: () => void; schieben: (um: -1 | 1) => void;
}) {
  // Die Listen roh halten, solange getippt wird — sonst verschluckt das Aufteilen das »; «
  const [richtig, setRichtig] = useState(frage.richtig.join("; "));
  const [falsch, setFalsch] = useState(frage.falsch.join("; "));
  useEffect(() => { setRichtig(frage.richtig.join("; ")); setFalsch(frage.falsch.join("; ")); }, [frage.richtig, frage.falsch]);
  return (
    <li className="card p-3 flex flex-col gap-2" aria-label={`Frage ${nr}`}>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-black text-sm w-6">{nr}.</span>
        {([1, 2, 3] as Stufe[]).map(s => (
          <button key={s} type="button" className={`chip ${frage.stufe === s ? "chip-on" : ""}`}
            onClick={() => aendern({ ...frage, stufe: s })}>{STUFEN[s]}</button>
        ))}
        <span className="ml-auto flex gap-1">
          <button type="button" className="btn-secondary px-2" title="nach oben" onClick={() => schieben(-1)}>↑</button>
          <button type="button" className="btn-secondary px-2" title="nach unten" onClick={() => schieben(1)}>↓</button>
          <button type="button" className="btn-danger px-2" title="Frage löschen" onClick={loeschen}>✕</button>
        </span>
      </div>
      <textarea className="input min-h-[2.5rem]" rows={1} value={frage.text} placeholder="Frage" aria-label="Frage"
        onChange={e => aendern({ ...frage, text: e.target.value })} />
      <div className="grid sm:grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs text-muted">
          Richtige Antwort(en), mit ; trennen
          <input className="input" value={richtig} aria-label="Richtige Antworten"
            onChange={e => setRichtig(e.target.value)} onBlur={() => aendern({ ...frage, richtig: teile(richtig) })} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Falsche Antworten (leer = Freitext)
          <input className="input" value={falsch} aria-label="Falsche Antworten"
            onChange={e => setFalsch(e.target.value)} onBlur={() => aendern({ ...frage, falsch: teile(falsch) })} />
        </label>
      </div>
      {(!frage.text.trim() || frage.richtig.length === 0) && (
        <p className="text-xs text-bad">Frage und mindestens eine richtige Antwort fehlen noch — so wird sie nicht gespeichert.</p>
      )}
    </li>
  );
}

/** Zahl erst beim Verlassen begrenzen — sonst wird aus »1« beim Tippen von »12« sofort 5. */
export function ZahlFeld({ wert, setze, grenzen, label }: { wert: number; setze: (n: number) => void; grenzen: readonly [number, number]; label: string }) {
  const [roh, setRoh] = useState(String(wert));
  useEffect(() => { setRoh(String(wert)); }, [wert]);
  const fertig = () => {
    const n = Number(roh);
    if (roh.trim() !== "" && Number.isFinite(n) && n !== wert) setze(n);
    else setRoh(String(wert));
  };
  return (
    <label className="label flex flex-col gap-1">
      {label} ({grenzen[0]}–{grenzen[1]})
      <input type="number" className="input w-24" min={grenzen[0]} max={grenzen[1]} value={roh}
        onChange={e => setRoh(e.target.value)} onBlur={fertig} onKeyDown={e => { if (e.key === "Enter") fertig(); }} />
    </label>
  );
}

export function Erstellen({ start, onSpeichern, dateiname = "minenquiz", speichernText = "💾 Speichern" }: {
  /** die gespeicherten Fragen des Satzes */
  start: Frage[];
  /** speichert die geprüften Fragen; wirft bei Fehlern (der Text erscheint unter dem Knopf) */
  onSpeichern: (fragen: Frage[]) => Promise<void>;
  /** Name der Exportdatei ohne Endung */
  dateiname?: string;
  /** Beschriftung des Knopfs, z. B. bei einem fremden Satz »Als Kopie speichern« */
  speichernText?: string;
}) {
  const [entwurf, setEntwurf] = useState<Einstellungen>({ ...STANDARD, fragen: start });
  const [ansicht, setAnsicht] = useState<Ansicht>("formular");
  const [roh, setRoh] = useState("");
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  const [geaendert, setGeaendert] = useState(false);
  const datei = useRef<HTMLInputElement>(null);

  const setze = (e: Einstellungen) => { setEntwurf(e); setGeaendert(true); setMeldung(null); };
  const wechsle = (a: Ansicht) => {
    if (a === ansicht) return;
    if (ansicht !== "formular" && !uebernehmen()) return;
    setRoh(a === "text" ? alsText(entwurf.fragen) : a === "json" ? alsJson(entwurf) : "");
    setAnsicht(a);
  };
  /** Text- oder JSON-Feld in den Entwurf holen; false bei Fehlern. */
  function uebernehmen(): boolean {
    if (ansicht === "text") {
      const { fragen, fehler } = ausText(roh);
      if (fehler.length || fragen.length === 0) {
        setMeldung({ ok: false, text: fehler.join(" ") || "Keine Frage gefunden." });
        return false;
      }
      uebernimm({ ...entwurf, fragen });
    } else if (ansicht === "json") {
      const r = ausJson(roh, entwurf);
      if ("fehler" in r) { setMeldung({ ok: false, text: r.fehler }); return false; }
      uebernimm(r.einstellungen);
    }
    return true;
  }
  /** Nur wenn sich inhaltlich etwas ändert — bloßes Umschalten der Ansicht ist keine Änderung. */
  function uebernimm(neu: Einstellungen) {
    if (alsJson(neu) !== alsJson(entwurf)) setze(neu);
  }

  const speichern = async () => {
    if (ansicht !== "formular" && !uebernehmen()) return;
    // nach uebernehmen() ist der State erst im nächsten Rendern da — darum neu lesen
    let e = entwurf;
    if (ansicht === "text") e = { ...entwurf, fragen: ausText(roh).fragen };
    if (ansicht === "json") { const r = ausJson(roh, entwurf); if ("einstellungen" in r) e = r.einstellungen; }
    const fragen = e.fragen.filter(f => f.text.trim() && f.richtig.length);
    if (fragen.length === 0) { setMeldung({ ok: false, text: "Mindestens eine vollständige Frage ist nötig." }); return; }
    try {
      await onSpeichern(fragen);
      setEntwurf({ ...entwurf, fragen });
      setGeaendert(false);
      setMeldung({ ok: true, text: `Gespeichert: ${fragen.length} Fragen. Wer gerade spielt, bekommt sie beim nächsten Laden.` });
    } catch (err) {
      setMeldung({ ok: false, text: (err as Error).message || "Speichern ging nicht." });
    }
  };

  const exportieren = () => {
    const e = ansicht === "formular" ? entwurf : (() => { const r = ausJson(roh, entwurf); return "einstellungen" in r ? r.einstellungen : entwurf; })();
    const blob = new Blob([alsJson(e)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${dateiname}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importieren = async (f: File) => {
    const r = ausJson(await f.text(), entwurf);
    if ("fehler" in r) { setMeldung({ ok: false, text: `${f.name}: ${r.fehler}` }); return; }
    setze(r.einstellungen);
    if (ansicht === "text") setRoh(alsText(r.einstellungen.fragen));
    if (ansicht === "json") setRoh(alsJson(r.einstellungen));
    setMeldung({ ok: true, text: `${r.einstellungen.fragen.length} Fragen aus ${f.name} geladen — noch nicht gespeichert.` });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface" role="tablist" aria-label="Bearbeiten als">
          {([["formular", "🧾 Formular"], ["text", "📄 Text"], ["json", "{ } JSON"]] as const).map(([id, text]) => (
            <button key={id} type="button" role="tab" aria-selected={ansicht === id} onClick={() => wechsle(id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold ${ansicht === id ? "bg-accent text-accent-fg" : "text-muted hover:bg-surface-hover"}`}>
              {text}
            </button>
          ))}
        </div>
        <button type="button" className="btn-secondary" onClick={() => datei.current?.click()}>⬆ JSON importieren</button>
        <button type="button" className="btn-secondary" onClick={exportieren}>⬇ JSON exportieren</button>
        <input ref={datei} type="file" accept="application/json,.json" className="hidden" aria-label="JSON-Datei wählen"
          onChange={e => { const f = e.target.files?.[0]; if (f) importieren(f); e.target.value = ""; }} />
        <span className="ml-auto flex gap-2">
          {geaendert && (
            <button type="button" className="btn-secondary" onClick={() => {
              const e = { ...STANDARD, fragen: start };
              setEntwurf(e); setGeaendert(false); setMeldung(null);
              if (ansicht === "text") setRoh(alsText(e.fragen));
              if (ansicht === "json") setRoh(alsJson(e));
            }}>Verwerfen</button>
          )}
          <button type="button" className="btn-primary" onClick={speichern}>{speichernText}{geaendert ? " *" : ""}</button>
        </span>
      </div>

      {meldung && <p className={`text-sm ${meldung.ok ? "text-ok" : "text-bad"}`} role="status">{meldung.text}</p>}

      {ansicht === "formular" && (
        <>
          <ol className="flex flex-col gap-2">
            {entwurf.fragen.map((f, i) => (
              <FrageZeile key={f.id} frage={f} nr={i + 1}
                aendern={neu => setze({ ...entwurf, fragen: entwurf.fragen.map(x => (x.id === f.id ? neu : x)) })}
                loeschen={() => setze({ ...entwurf, fragen: entwurf.fragen.filter(x => x.id !== f.id) })}
                schieben={um => {
                  const j = i + um;
                  if (j < 0 || j >= entwurf.fragen.length) return;
                  const fragen = [...entwurf.fragen];
                  [fragen[i], fragen[j]] = [fragen[j], fragen[i]];
                  setze({ ...entwurf, fragen });
                }} />
            ))}
          </ol>
          <button type="button" className="btn-secondary self-start"
            onClick={() => setze({ ...entwurf, fragen: [...entwurf.fragen, { id: neueId(), text: "", richtig: [], falsch: [], stufe: 2 }] })}>
            + Frage
          </button>
        </>
      )}

      {ansicht !== "formular" && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted">
            {ansicht === "text"
              ? <>Eine Frage je Zeile: <code>Stufe: Frage | richtig | falsch | falsch</code>. Mehrere richtige Antworten mit <code>;</code> trennen, ohne falsche wird es Freitext. Stufe 1 = leicht, 2 = mittel, 3 = schwer (ohne Angabe mittel). Zeilen mit # sind Kommentare.</>
              : <>Der ganze Fragensatz als JSON: <code>fragen</code> mit <code>text</code>, <code>richtig</code>, <code>falsch</code> (Listen) und <code>stufe</code> (1–3). Eine bloße Liste von Fragen geht auch.</>}
          </p>
          <textarea className="input font-mono text-xs min-h-[24rem]" spellCheck={false} value={roh}
            aria-label={ansicht === "text" ? "Fragen als Text" : "Quiz als JSON"}
            onChange={e => { setRoh(e.target.value); setGeaendert(true); setMeldung(null); }} />
          <button type="button" className="btn-secondary self-start" onClick={() => {
            if (uebernehmen()) setMeldung({ ok: true, text: "Übernommen — noch nicht gespeichert." });
          }}>Prüfen und übernehmen</button>
        </div>
      )}
    </div>
  );
}
