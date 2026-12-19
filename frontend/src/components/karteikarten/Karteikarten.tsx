"use client";
/**
 * Karteikarten-Builder: Karten mit Thema und Fakten bauen, als JSON importieren/exportieren/bearbeiten
 * und als PDF oder Word drucken (sechs Karten je A4-Seite, Druckdesign wie die Digitalen Bilder).
 * Ohne `start` (Lernende, Gäste): alles läuft im Browser, der Entwurf bleibt in diesem Browser.
 * Mit `start` (Lehrkraft, Satz aus der Bibliothek): die Seite speichert auf dem Server; hier
 * wird nur bearbeitet und jede Änderung über `onAendern` gemeldet.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { Tex } from "@/components/Tex";
import { teile } from "@/lib/karteikarten/formel";
import { herunterladen } from "@/lib/docx";
import { KiDirekt } from "@/components/kidirekt/KiDirekt";
import {
  BEISPIEL, MAX_FAKT, MAX_FAKTEN, MAX_THEMA, MAX_UEBERSCHRIFT, alsText, ausText, bereinigt, dateiname, farbe,
  kiVorlage, kuerzen, neueKarte, pruefeEditor, seiten, themenFarben, type Karte, type Kartensatz,
} from "@/lib/karteikarten/satz";

const SCHLUESSEL = "tt-karteikarten-satz";
type Reiter = "karten" | "vorschau" | "lernen" | "json";
const REITER: [Reiter, string][] = [["karten", "✏️ Karten"], ["vorschau", "👀 Vorschau"], ["lernen", "🎓 Lernen"], ["json", "{ } JSON"]];

const rgb = (c: number[]) => `rgb(${c.join(",")})`;

function laden(): Kartensatz {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    if (roh) { const p = ausText(roh); if (p.satz) return p.satz; }
  } catch { /* dann das Beispiel */ }
  return BEISPIEL;
}

export default function Karteikarten({ action, start, onAendern, knoepfe }: {
  action?: ReactNode;
  /** Satz aus der Bibliothek; ohne: lokaler Entwurf im Browser */
  start?: Kartensatz;
  onAendern?: (s: Kartensatz) => void;
  /** Weitere Knöpfe in der Leiste (Speichern, Teilen …) */
  knoepfe?: ReactNode;
}) {
  const [satz, setSatz] = useState<Kartensatz>(start ?? BEISPIEL);
  const [bereit, setBereit] = useState(!!start);
  const [reiter, setReiter] = useState<Reiter>("karten");
  const [meldung, setMeldung] = useState<string | null>(null);
  const [arbeitet, setArbeitet] = useState(false);

  // Laden im Effekt, Schreiben nur beim Ändern (StrictMode löscht sonst den Stand).
  useEffect(() => { if (!start) { setSatz(laden()); setBereit(true); } }, [start]);
  const aendern = (f: (s: Kartensatz) => Kartensatz) => setSatz(s => {
    const n = f(s);
    if (!start) { try { localStorage.setItem(SCHLUESSEL, alsText(n)); } catch { /* voll oder gesperrt */ } }
    return n;
  });
  // Der Seite den Stand melden (nicht im Updater: der läuft im StrictMode doppelt)
  const melde = useRef(onAendern);
  melde.current = onAendern;
  useEffect(() => { if (start) melde.current?.(satz); }, [satz, start]);

  const pruefung = useMemo(() => pruefeEditor(satz), [satz]);
  const offen = (pruefung.satz ? 1 : 0) + Object.keys(pruefung.karten).length;

  async function ausgeben(art: "pdf" | "pdf2" | "docx" | "html") {
    const sauber = bereinigt(satz);
    if (!sauber) { setMeldung("Erst die markierten Angaben ergänzen (Titel, Thema, mindestens ein Fakt je Karte)."); setReiter("karten"); return; }
    setMeldung(null); setArbeitet(true);
    try {
      if (art === "html") herunterladen(new Blob([(await import("@/lib/karteikarten/html")).kartenHtml(sauber)], { type: "text/html" }), dateiname(sauber, "html"));
      else if (art === "pdf2") await (await import("@/lib/karteikarten/pdf")).kartenPdfDoppelseitig(sauber);
      else if (art === "pdf") await (await import("@/lib/karteikarten/pdf")).kartenPdf(sauber);
      else herunterladen(await (await import("@/lib/karteikarten/docx")).kartenDocx(sauber), dateiname(sauber, "docx"));
    } catch (e) { setMeldung(`Export fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`); }
    finally { setArbeitet(false); }
  }

  const seitenZahl = Math.max(1, Math.ceil(satz.karten.length / 6));
  return (
    <div className="max-w-seite mx-auto p-4 space-y-4">
      <SimKopf titel="🗂️ Karteikarten-Builder" action={action}>
        Karten mit Thema und Fakten zum Lernen bauen, als JSON importieren oder exportieren und ausdrucken: sechs Karten je A4-Seite, als PDF oder Word. Formeln in LaTeX zwischen $…$.
      </SimKopf>

      <div className="card p-3 flex flex-wrap items-end gap-3">
        <label className="flex-1 min-w-52">
          <span className="label">Titel des Satzes</span>
          <input className="input w-full" value={satz.titel} maxLength={120} onChange={e => aendern(s => ({ ...s, titel: e.target.value }))} />
        </label>
        <label className="w-48">
          <span className="label">Fach (optional)</span>
          <input className="input w-full" value={satz.fach} maxLength={60} onChange={e => aendern(s => ({ ...s, fach: e.target.value }))} />
        </label>
        <div className="flex gap-2 flex-wrap">
          {knoepfe}
          <button className="btn-primary" disabled={arbeitet} onClick={() => ausgeben("pdf")}>⬇ PDF</button>
          <button className="btn-secondary" disabled={arbeitet} title="Vorderseite (Thema, Überschrift) und Rückseite (Fakten) zum beidseitigen Drucken" onClick={() => ausgeben("pdf2")}>⬇ PDF Vor-/Rückseite</button>
          <button className="btn-secondary" disabled={arbeitet} onClick={() => ausgeben("docx")}>⬇ Word</button>
          <button className="btn-secondary" disabled={arbeitet} title="Eine HTML-Datei zum Lernen, läuft ohne Internet auf jedem Gerät" onClick={() => ausgeben("html")}>⬇ Lern-HTML</button>
        </div>
        <p className="w-full text-xs text-muted">
          {satz.karten.length} Karten · {seitenZahl} A4-{seitenZahl === 1 ? "Seite" : "Seiten"}
          {offen > 0 && <span className="text-bad font-bold"> · {offen} Angabe{offen === 1 ? "" : "n"} fehlen</span>}
        </p>
        {meldung && <p className="w-full text-sm font-bold text-bad" role="alert">{meldung}</p>}
      </div>

      <div className="inline-flex rounded-xl border border-line p-1 bg-surface" role="tablist">
        {REITER.map(([id, name]) => (
          <button key={id} role="tab" aria-selected={reiter === id} onClick={() => setReiter(id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-bold ${reiter === id ? "bg-accent text-accent-fg" : "text-muted hover:bg-surface-hover"}`}>{name}</button>
        ))}
      </div>

      {bereit && reiter === "karten" && <Editor satz={satz} fehler={pruefung.karten} aendern={aendern} />}
      {reiter === "vorschau" && <Vorschau satz={satz} />}
      {bereit && reiter === "lernen" && <Lernen satz={satz} />}
      {bereit && reiter === "json" && <JsonTab satz={satz} uebernehmen={s => { aendern(() => s); setReiter("karten"); }} />}
    </div>
  );
}

// ── Editor ───────────────────────────────────────────────────────────────────

function Editor({ satz, fehler, aendern }: { satz: Kartensatz; fehler: Record<number, string>; aendern: (f: (s: Kartensatz) => Kartensatz) => void }) {
  const themen = [...new Set(satz.karten.map(k => k.thema.trim()).filter(Boolean))];
  const farben = themenFarben(satz.karten);
  const setKarte = (i: number, teil: Partial<Karte>) => aendern(s => ({ ...s, karten: s.karten.map((k, j) => (j === i ? { ...k, ...teil } : k)) }));
  const verschieben = (i: number, d: number) => aendern(s => {
    const k = [...s.karten], j = i + d;
    if (j < 0 || j >= k.length) return s;
    [k[i], k[j]] = [k[j], k[i]];
    return { ...s, karten: k };
  });
  const neu = () => aendern(s => ({ ...s, karten: [...s.karten, neueKarte(s.karten, s.karten.at(-1)?.thema ?? "")] }));
  const doppeln = (i: number) => aendern(s => {
    const k = s.karten[i], kopie = { ...neueKarte(s.karten, k.thema), titel: k.titel, icon: k.icon, fakten: [...k.fakten] };
    return { ...s, karten: [...s.karten.slice(0, i + 1), kopie, ...s.karten.slice(i + 1)] };
  });
  const loeschen = (i: number) => aendern(s => ({ ...s, karten: s.karten.filter((_, j) => j !== i) }));

  return (
    <div className="space-y-3">
      <datalist id="karteikarten-themen">{themen.map(t => <option key={t} value={t} />)}</datalist>
      <div className="grid gap-3 md:grid-cols-2">
        {satz.karten.map((k, i) => {
          const c = farbe(farben, k);
          return (
            <div key={k.id} className="card p-3 space-y-2 border-l-4" style={{ borderLeftColor: rgb(c) }}>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-muted w-6">{i + 1}</span>
                <input className="input w-14 text-center" aria-label="Symbol" placeholder="🙂" value={k.icon} onChange={e => setKarte(i, { icon: [...e.target.value].slice(-2).join("") })} />
                <input className="input flex-1" aria-label="Thema" placeholder="Thema" list="karteikarten-themen" maxLength={MAX_THEMA} value={k.thema} onChange={e => setKarte(i, { thema: e.target.value })} />
                <div className="flex gap-1">
                  <button className="btn-secondary px-2" title="Nach oben" aria-label="Nach oben" disabled={i === 0} onClick={() => verschieben(i, -1)}>↑</button>
                  <button className="btn-secondary px-2" title="Nach unten" aria-label="Nach unten" disabled={i === satz.karten.length - 1} onClick={() => verschieben(i, 1)}>↓</button>
                  <button className="btn-secondary px-2" title="Duplizieren" aria-label="Duplizieren" onClick={() => doppeln(i)}>⧉</button>
                  <button className="btn-danger px-2" title="Löschen" aria-label="Löschen" onClick={() => loeschen(i)}>✕</button>
                </div>
              </div>
              <input className="input w-full" aria-label="Überschrift" placeholder="Überschrift (optional)" value={k.titel} onChange={e => setKarte(i, { titel: kuerzen(e.target.value, MAX_UEBERSCHRIFT) })} />
              <textarea className="input w-full min-h-24" aria-label="Fakten" placeholder={`Ein Fakt pro Zeile (höchstens ${MAX_FAKTEN}, je ${MAX_FAKT} Zeichen). Formeln: $x^2$`}
                value={k.fakten.join("\n")} onChange={e => setKarte(i, { fakten: e.target.value.split("\n").slice(0, MAX_FAKTEN).map(f => kuerzen(f, MAX_FAKT)) })} />
              {fehler[i] && <p className="text-xs font-bold text-bad">{fehler[i]}</p>}
            </div>
          );
        })}
      </div>
      <button className="btn-secondary" onClick={neu}>＋ Karte hinzufügen</button>
    </div>
  );
}

// ── Vorschau ─────────────────────────────────────────────────────────────────

/** Kartentext mit LaTeX zwischen $…$. `normal-case`, damit Versalien keine Formel verändern. */
function Formeltext({ text }: { text: string }) {
  return <>{teile(text).map((t, i) => ("text" in t ? t.text : <Tex key={i} tex={t.tex} display={t.block} className="normal-case" />))}</>;
}

function KartenAnsicht({ k, c, nr, gesamt, satzTitel }: { k: Karte; c: number[]; nr: number; gesamt: number; satzTitel: string }) {
  return (
    <div className="rounded-xl border border-line bg-white text-slate-800 overflow-hidden flex flex-col h-full text-[0.62rem] leading-snug shadow-sm">
      <div className="flex items-center gap-1.5 px-2 py-1.5 text-white font-black tracking-wider uppercase" style={{ background: rgb(c) }}>
        <span className="bg-white rounded-md w-5 h-5 grid place-items-center text-xs">{k.icon || ""}</span>
        <span className="truncate">{k.thema || "Thema"}</span>
      </div>
      <div className="px-2.5 pt-2 flex-1 overflow-hidden">
        {k.titel && <><h3 className="font-black text-[0.8rem] text-[#1a3060]"><Formeltext text={k.titel} /></h3><div className="h-0.5 w-6 my-1" style={{ background: rgb(c) }} /></>}
        <ul className="space-y-0.5">
          {k.fakten.filter(f => f.trim()).map((f, i) => (
            <li key={i} className="flex gap-1.5"><span className="mt-1 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: rgb(c) }} /><span className="flex-1 min-w-0"><Formeltext text={f} /></span></li>
          ))}
        </ul>
      </div>
      <div className="flex justify-between px-2.5 py-1 text-[0.5rem] text-slate-500"><span className="truncate">{satzTitel}</span><span>{nr} / {gesamt}</span></div>
    </div>
  );
}

function Vorschau({ satz }: { satz: Kartensatz }) {
  const farben = themenFarben(satz.karten);
  let nr = 0;
  if (!satz.karten.length) return <p className="text-muted">Noch keine Karten.</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">So werden die Seiten gedruckt (leicht abweichende Schriftgröße; das PDF passt sie je Karte an).</p>
      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {seiten(satz.karten).map((karten, s) => (
          <div key={s} className="rounded-lg p-3 shadow-md" style={{ background: "rgb(244,240,234)", aspectRatio: "210 / 297" }}>
            <div className="grid grid-cols-2 grid-rows-3 gap-2 h-full">
              {karten.map(k => <KartenAnsicht key={k.id} k={k} c={farbe(farben, k)} nr={++nr} gesamt={satz.karten.length} satzTitel={satz.titel} />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Lernen ───────────────────────────────────────────────────────────────────

/** Dieselbe Datei wie der Download »Lern-HTML«, hier im iframe. Auch die Spielansicht der Sitzung. */
export function Lernen({ satz }: { satz: Kartensatz }) {
  const sauber = useMemo(() => bereinigt(satz), [satz]);
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let weg = false;
    if (sauber) import("@/lib/karteikarten/html").then(m => { if (!weg) setHtml(m.kartenHtml(sauber)); });
    return () => { weg = true; };
  }, [sauber]);
  if (!sauber) return <p className="text-bad font-bold">Erst die markierten Angaben unter »Karten« ergänzen.</p>;
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">Karten durchklicken: Tippen deckt die Fakten auf, »Gewusst« und »Nochmal« sortieren. Mit »⬇ Lern-HTML« bekommen Lernende dasselbe als Datei für zu Hause.</p>
      {html && <iframe title="Karten lernen" srcDoc={html} sandbox="allow-scripts" className="w-full h-[78vh] rounded-xl border border-line bg-white" />}
    </div>
  );
}

// ── JSON ─────────────────────────────────────────────────────────────────────

function JsonTab({ satz, uebernehmen }: { satz: Kartensatz; uebernehmen: (s: Kartensatz) => void }) {
  const [json, setJson] = useState(() => alsText(satz));
  const [fehler, setFehler] = useState<string[]>([]);
  const datei = useRef<HTMLInputElement>(null);

  function pruefen(t: string) {
    const p = ausText(t);
    if (p.satz) { setFehler([]); uebernehmen(p.satz); } else setFehler(p.fehler);
  }
  const speichern = (inhalt: unknown, name: string) =>
    herunterladen(new Blob([JSON.stringify(inhalt, null, 2)], { type: "application/json" }), name);

  return (
    <div className="space-y-3">
      <div className="flex gap-2 flex-wrap">
        <button className="btn-primary" onClick={() => pruefen(json)}>✔ Übernehmen</button>
        <button className="btn-secondary" onClick={() => datei.current?.click()}>⬆ Datei importieren</button>
        <input ref={datei} type="file" accept=".json,application/json" hidden onChange={async e => {
          const f = e.target.files?.[0]; e.target.value = "";
          if (!f) return;
          const t = await f.text(); setJson(t); pruefen(t);
        }} />
        <button className="btn-secondary" onClick={() => speichern(JSON.parse(alsText(satz)), dateiname(satz))}>⬇ Als JSON sichern</button>
        <button className="btn-secondary" title="Beispiel mit Anleitung, das man einer KI geben kann" onClick={() => speichern(kiVorlage(), "karteikarten_vorlage.json")}>📄 Vorlage für die KI</button>
        <KiDirekt titel="Kartensatz mit KI erstellen" werkzeug="karteikarten"
          anweisung={`Erstelle einen Kartensatz nach dieser Vorlage mit Anleitung:\n${JSON.stringify(kiVorlage(), null, 2)}`}
          platzhalter="Thema, Klassenstufe und Anzahl der Karten, z. B. »Vulkane, Klasse 6, 12 Karten«. Oder Text einfügen bzw. ein Foto der Buchseite hochladen."
          onErgebnis={j => { const t = JSON.stringify(j, null, 2); setJson(t); pruefen(t); }} />
        <button className="btn-secondary" onClick={() => { setJson(alsText(BEISPIEL)); setFehler([]); }}>Beispiel einsetzen</button>
      </div>
      <textarea className="input w-full font-mono text-xs min-h-96" spellCheck={false} aria-label="JSON" value={json} onChange={e => setJson(e.target.value)} />
      {fehler.length > 0 && (
        <ul className="card p-3 text-sm text-bad space-y-1" role="alert">
          {fehler.map((f, i) => <li key={i}>• {f}</li>)}
          <li className="text-muted">Es wurde nichts übernommen.</li>
        </ul>
      )}
    </div>
  );
}
