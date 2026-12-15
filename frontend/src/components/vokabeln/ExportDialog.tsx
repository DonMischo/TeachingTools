"use client";
/**
 * Export von Wortschatz und Grammatik, vor allem für KI: Lehrwerk und Kapitel wählen, »kumulativ«
 * heißt alle bisher bekannten Wörter bis zum gewählten Kapitel (auch aus Vorgänger-Bänden).
 * Es gehen nur Inhalte in die Datei, nie Namen oder Lernstände.
 */
import { useMemo, useState } from "react";
import { herunterladen } from "@/lib/docx";
import { dateiname, exportieren, prompt, STANDARD_INHALT, type ExportOpt, type Format, type Inhalt } from "@/lib/vokabeln/export";
import { alsCaputh, alsKarteikarten, alsZettelbombe } from "@/lib/vokabeln/uebernahme";
import type { Richtung, Sprache } from "@/lib/vokabeln/typen";
import type { Band } from "@/lib/vokabeln/woerterbuch";

const FORMATE: [Format, string, string][] = [
  ["ki", "Wörterbuch für KI (JSON)", "Kompakt, mit Regeln für die KI"],
  ["text", "Wörterbuch als Textliste", "Eine Zeile je Wort, spart Platz"],
  ["voll", "Vollständig (JSON)", "Zum Wiedereinlesen in TT"],
  ["csv", "CSV", "Für Excel"],
  ["anki", "Anki / Quizlet (Tab)", "fremd, deutsch, Beispiel"],
];

export default function ExportDialog({ titel, jahrgang, sprache, baende, kapitelNummern, schliessen }: {
  titel: string;
  jahrgang: number | null;
  sprache: Sprache;
  /** Alle Bände bis zum eigenen, der eigene zuletzt. */
  baende: Band[];
  kapitelNummern: number[];
  schliessen: () => void;
}) {
  const letzte = kapitelNummern[kapitelNummern.length - 1];
  const [format, setFormat] = useState<Format>("ki");
  const [bis, setBis] = useState<number | undefined>(letzte);
  const [von, setVon] = useState<number | undefined>(kapitelNummern[0]);
  const [kumulativ, setKumulativ] = useState(true);
  const [inhalt, setInhalt] = useState<Inhalt>(STANDARD_INHALT);
  const [kopiert, setKopiert] = useState("");
  const [richtung, setRichtung] = useState<Richtung>("fd");
  const [mitSaetzen, setMitSaetzen] = useState(true);
  const andere = (wohin: "caputh" | "zettel" | "karten") => {
    const u = { bis, von, kumulativ, richtung, saetze: mitSaetzen };
    const daten = wohin === "caputh" ? alsCaputh(baende, titel, u) : wohin === "zettel" ? alsZettelbombe(baende, titel, u) : alsKarteikarten(baende, titel, u);
    herunterladen(new Blob([JSON.stringify(daten, null, 2)], { type: "application/json" }), `vokabeln_${wohin}${bis != null ? `_bis-kap${bis}` : ""}.json`);
  };

  const opt: ExportOpt = { format, bis, von, kumulativ, inhalt };
  const aus = useMemo(() => exportieren(baende, { titel, sprache: sprache.code, jahrgang }, sprache, opt),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baende, titel, sprache, jahrgang, format, bis, von, kumulativ, inhalt]);

  const kopieren = async (was: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setKopiert(was); setTimeout(() => setKopiert(""), 2000); } catch { setKopiert("Kopieren nicht möglich"); }
  };
  const schalter = (k: keyof Inhalt, text: string) => (
    <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={inhalt[k]} onChange={e => setInhalt(i => ({ ...i, [k]: e.target.checked }))} /> {text}</label>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Exportieren">
      <div className="card p-5 w-full max-w-3xl max-h-[90vh] overflow-auto flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">⬇ Exportieren: {titel}</h2>
          <button onClick={schliessen} aria-label="Schließen">✕</button>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="label">Umfang</legend>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label>Kapitel von <select className="input" disabled={kumulativ} value={von ?? ""} onChange={e => setVon(Number(e.target.value))} aria-label="von Kapitel">{kapitelNummern.map(n => <option key={n}>{n}</option>)}</select></label>
            <label>bis <select className="input" value={bis ?? ""} onChange={e => setBis(Number(e.target.value))} aria-label="bis Kapitel">{kapitelNummern.map(n => <option key={n}>{n}</option>)}</select></label>
          </div>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={kumulativ} onChange={e => setKumulativ(e.target.checked)} />
            Kumulativ: alle bisher bekannten Wörter bis hier{baende.length > 1 ? " (auch aus den Vorgänger-Bänden)" : ""}
          </label>
        </fieldset>

        <fieldset className="flex flex-wrap gap-4">
          <legend className="label">Inhalt</legend>
          {schalter("woerter", "Wörter")}{schalter("grammatik", "Grammatik")}{schalter("beispiele", "Beispielsätze")}{schalter("saetze", "Übungssätze")}{schalter("notizen", "Eselsbrücken")}
        </fieldset>

        <fieldset className="flex flex-wrap gap-2">
          <legend className="label">Format</legend>
          {FORMATE.map(([id, name, hinweis]) => (
            <button key={id} className={`chip ${format === id ? "chip-on" : ""}`} title={hinweis} aria-pressed={format === id} onClick={() => setFormat(id)}>{name}</button>
          ))}
        </fieldset>

        <div>
          <p className="text-sm"><b>{aus.anzahl}</b> Wörter · ca. <b>{aus.tokens.toLocaleString("de-DE")}</b> Tokens
            {aus.tokens > 12000 && <span className="text-amber-600"> · groß: für eine KI besser die Textliste oder weniger Kapitel nehmen</span>}</p>
          <pre className="mt-2 text-xs bg-surface-hover rounded-lg p-3 max-h-48 overflow-auto whitespace-pre-wrap" aria-label="Vorschau">{aus.text.slice(0, 1500)}{aus.text.length > 1500 ? "\n…" : ""}</pre>
          <p className="text-xs text-muted mt-1">Die Datei enthält nur Inhalt (Wörter, Grammatik), keine Namen und keine Lernstände. TT sendet nichts an eine KI; das machst du selbst.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => herunterladen(new Blob([aus.text], { type: aus.mime }), dateiname({ titel }, opt, aus.dateiendung))}>⬇ Datei</button>
          <button className="btn-secondary" onClick={() => kopieren("Wortschatz kopiert", aus.text)}>Wortschatz kopieren</button>
          {(format === "ki" || format === "text") && (
            <button className="btn-secondary" title="Auftrag mit Regeln und dem Format für den Rückimport" onClick={() => kopieren("Prompt kopiert", prompt(sprache, opt, bis))}>Prompt für die KI kopieren</button>
          )}
        </div>

        <div className="border-t border-line pt-3 flex flex-col gap-2">
          <p className="text-sm font-bold">In anderen Werkzeugen nutzen</p>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <select className="input" aria-label="Fragerichtung" value={richtung} onChange={e => setRichtung(e.target.value as Richtung)}>
              <option value="fd">{sprache.name} → Deutsch</option><option value="df">Deutsch → {sprache.name}</option>
            </select>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={mitSaetzen} onChange={e => setMitSaetzen(e.target.checked)} /> Lückensätze bei Caputh</label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={() => andere("caputh")} title="Quiz mit vier Antworten; falsche Antworten nur aus bekannten Wörtern">Caputh-Quiz (JSON)</button>
            <button className="btn-secondary" onClick={() => andere("zettel")}>Zettelbombe-Vorlage</button>
            <button className="btn-secondary" onClick={() => andere("karten")}>Karteikarten-Satz</button>
          </div>
          <p className="text-xs text-muted">Die Dateien lädst du dort über den JSON-Import.</p>
          {kopiert && <span className="text-sm text-ok self-center" role="status">{kopiert}</span>}
        </div>
      </div>
    </div>
  );
}
