"use client";
/**
 * Lehrkraft: Feldgröße, Startform und Fragen der Sitzung festlegen.
 * Bearbeiten im Formular, als Text (eine Frage je Zeile) oder direkt als
 * JSON; JSON lässt sich auch als Datei importieren und exportieren.
 * Gespeichert wird in den Sitzungs-Einstellungen (erst mit »Speichern«).
 */
import { useEffect, useRef, useState } from "react";
import { api, type ToolSessionOut } from "@/lib/api";
import {
  GRENZEN, STUFEN, alsJson, alsText, ausJson, ausText, einstellungenAus, hoechstensMinen, klemmeMass, minenZahl, neueId,
  type Einstellungen, type Frage, type Modus, type Stufe,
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
function ZahlFeld({ wert, setze, grenzen, label }: { wert: number; setze: (n: number) => void; grenzen: readonly [number, number]; label: string }) {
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

export function Erstellen({ sitzung, onGespeichert, onSpielen }: {
  /** die Sitzung aus der ToolSessionBar (Klasse/Kurs) — ohne sie kein Speichern */
  sitzung: ToolSessionOut | null;
  onGespeichert: (s: ToolSessionOut) => void;
  /** zum Spiel wechseln, um den gespeicherten Satz auszuprobieren */
  onSpielen: (modus: Modus) => void;
}) {
  const gespeichert = einstellungenAus(sitzung?.settings);
  const [entwurf, setEntwurf] = useState<Einstellungen>(gespeichert);
  const [ansicht, setAnsicht] = useState<Ansicht>("formular");
  const [roh, setRoh] = useState("");
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  const [geaendert, setGeaendert] = useState(false);
  const datei = useRef<HTMLInputElement>(null);

  // Andere Sitzung gewählt → deren Stand laden
  useEffect(() => {
    setEntwurf(einstellungenAus(sitzung?.settings));
    setGeaendert(false);
    setMeldung(null);
    // nur beim Wechsel der Sitzung, nicht bei jedem Speichern
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sitzung?.code]);

  if (!sitzung) {
    return (
      <div className="flex flex-col gap-3 text-sm">
        <p className="card p-4 text-muted">
          Für welche Klasse bzw. welchen Kurs sind die Fragen? Jede Sitzung hat ihren eigenen Fragensatz und Code.
          Wähle sie oben über <b>»📱 Zum Mitmachen«</b> oder im ☰-Menü unter <b>»Sitzung wechseln«</b>.
          Bis dahin kannst du das Spiel mit den Beispielfragen ausprobieren.
        </p>
      </div>
    );
  }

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

  const fertigeFragen = entwurf.fragen.filter(f => f.text.trim() && f.richtig.length);
  const speichern = async () => {
    if (ansicht !== "formular" && !uebernehmen()) return;
    // nach uebernehmen() ist der State erst im nächsten Rendern da — darum neu lesen
    let e = entwurf;
    if (ansicht === "text") e = { ...entwurf, fragen: ausText(roh).fragen };
    if (ansicht === "json") { const r = ausJson(roh, entwurf); if ("einstellungen" in r) e = r.einstellungen; }
    const fragen = e.fragen.filter(f => f.text.trim() && f.richtig.length);
    if (fragen.length === 0) { setMeldung({ ok: false, text: "Mindestens eine vollständige Frage ist nötig." }); return; }
    try {
      onGespeichert(await api.toolSessions.einstellungen(sitzung.code, {
        ...(sitzung.settings ?? {}), breite: e.breite, hoehe: e.hoehe, modus: e.modus, fragen,
      }));
      setGeaendert(false);
      setMeldung({ ok: true, text: `Gespeichert: ${fragen.length} Fragen, ${e.breite} × ${e.hoehe} Felder. Wer gerade spielt, bekommt sie beim nächsten Laden. Mit »▶ Ausprobieren« spielst du sie selbst.` });
    } catch (err) {
      setMeldung({ ok: false, text: (err as Error).message || "Speichern ging nicht." });
    }
  };

  const exportieren = () => {
    const e = ansicht === "formular" ? entwurf : (() => { const r = ausJson(roh, entwurf); return "einstellungen" in r ? r.einstellungen : entwurf; })();
    const blob = new Blob([alsJson(e)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `minenquiz-${sitzung.code.toLowerCase()}.json`;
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

  const minen = minenZahl({ ...entwurf, fragen: fertigeFragen.length ? fertigeFragen : entwurf.fragen });
  const passen = hoechstensMinen(entwurf.breite, entwurf.hoehe);

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 flex flex-wrap items-end gap-4 text-sm">
        <ZahlFeld label="Breite" grenzen={GRENZEN.breite} wert={entwurf.breite}
          setze={n => setze({ ...entwurf, ...klemmeMass(n, entwurf.hoehe) })} />
        <ZahlFeld label="Höhe" grenzen={GRENZEN.hoehe} wert={entwurf.hoehe}
          setze={n => setze({ ...entwurf, ...klemmeMass(entwurf.breite, n) })} />
        <fieldset className="flex flex-col gap-1">
          <legend className="label">Lernende starten mit</legend>
          <div className="flex gap-3">
            <label className="flex items-center gap-1.5">
              <input type="radio" name="minenquiz-modus" checked={entwurf.modus === "minen"} onChange={() => setze({ ...entwurf, modus: "minen" })} /> 💣 Minenfeld
            </label>
            <label className="flex items-center gap-1.5">
              <input type="radio" name="minenquiz-modus" checked={entwurf.modus === "quiz"} onChange={() => setze({ ...entwurf, modus: "quiz" })} /> 📝 Textquiz
            </label>
          </div>
        </fieldset>
        <p className="text-muted">
          💣 <b>{minen}</b> {minen === 1 ? "Mine" : "Minen"} = Anzahl der Fragen
          {entwurf.fragen.length > passen && <> · nur {passen} passen aufs Feld, die übrigen Fragen bleiben im Vorrat</>}
        </p>
      </div>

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
              const e = einstellungenAus(sitzung.settings);
              setEntwurf(e); setGeaendert(false); setMeldung(null);
              if (ansicht === "text") setRoh(alsText(e.fragen));
              if (ansicht === "json") setRoh(alsJson(e));
            }}>Verwerfen</button>
          )}
          {!geaendert && gespeichert.eigene && (
            <button type="button" className="btn-secondary" onClick={() => onSpielen(entwurf.modus)}>▶ Ausprobieren</button>
          )}
          <button type="button" className="btn-primary" onClick={speichern}>💾 Speichern{geaendert ? " *" : ""}</button>
        </span>
      </div>

      {meldung && <p className={`text-sm ${meldung.ok ? "text-ok" : "text-bad"}`} role="status">{meldung.text}</p>}
      {!gespeichert.eigene && !geaendert && (
        <p className="text-sm text-muted">Noch keine eigenen Fragen gespeichert — bis dahin spielen alle mit den Beispielfragen unten.</p>
      )}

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
              : <>Das ganze Quiz als JSON: <code>breite</code>, <code>hoehe</code>, <code>modus</code> (»minen« oder »quiz«) und <code>fragen</code> mit <code>text</code>, <code>richtig</code>, <code>falsch</code> (Listen) und <code>stufe</code> (1–3). Eine bloße Liste von Fragen geht auch.</>}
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
