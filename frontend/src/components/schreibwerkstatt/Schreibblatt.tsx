"use client";
/**
 * Das Schreibblatt: ein Dokument allein schreiben. Links die Gliederung, in der Mitte das Blatt (Text oder
 * Markdown dahinter), rechts die Formatvorlagen. Speichern und Öffnen laufen über echte Dateien
 * (lib/dateiSpeichern.ts), der Entwurf bleibt je Person im Browser (der Aufrufer nimmt useGemerkt).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { useSimMelden } from "@/hooks/useSimStand";
import { dateiname, speichereText } from "@/lib/dateiSpeichern";
import { herunterladen } from "@/lib/docx";
import { alsDatei, ausDatei, leeresDokument, normalText, titelVon, type Dokument } from "@/lib/schreibwerkstatt/datei";
import { gliederung } from "@/lib/schreibwerkstatt/gliederung";
import { markdownVon, schreibErweiterungen } from "@/lib/schreibwerkstatt/editor";
import { bildKlein, holeBilder, kuerzeBilder, MAX_BILDER, zaehleBilder } from "@/lib/schreibwerkstatt/bilder";
import { alsPdfDrucken, alsWord } from "@/lib/schreibwerkstatt/exporte";
import { konzeptDokument } from "@/lib/schreibwerkstatt/konzept";
import { FARBEN, GROESSEN, SCHRIFTEN, STANDARD_STILE, STIL_NAMEN, stilCss, type Stil, type StilId } from "@/lib/schreibwerkstatt/vorlagen";
import Leiste from "./Leiste";

export type SetzeDok = (f: (d: Dokument) => Dokument) => void;

/** Das Papier ist immer weiß, auch im dunklen Theme: So sieht man, wie gedruckt wird. */
const BLATT_CSS = `
.sw-blatt .ProseMirror{min-height:420px;padding:28px 36px;outline:none;background:#ffffff}
.sw-blatt table{border-collapse:collapse;width:100%;margin:.6em 0;table-layout:fixed}
.sw-blatt td,.sw-blatt th{border:1px solid #9ca3af;padding:4px 8px;vertical-align:top;min-width:3em}
.sw-blatt th{background:#f3f4f6;text-align:left}
.sw-blatt .selectedCell{background:#dbeafe}
.sw-blatt img{max-width:100%;height:auto}
.sw-blatt ul{list-style:disc;padding-left:1.6em}.sw-blatt ol{list-style:decimal;padding-left:1.6em}
.sw-blatt hr{border:0;border-top:1px solid #9ca3af;margin:1em 0}
.sw-blatt p{margin:0 0 .6em}.sw-blatt li p{margin:0}
`;

export default function Schreibblatt({ dok, setDok, uebung = false }: { dok: Dokument; setDok: SetzeDok; uebung?: boolean }) {
  const melden = useSimMelden();
  const [modus, setModus] = useState<"text" | "markdown">("text");
  const [meldung, setMeldung] = useState<string | null>(null);
  const datei = useRef<HTMLInputElement>(null);
  const letzter = useRef(dok.text); // Text, den der Editor zuletzt selbst gemeldet hat
  const dokRef = useRef(dok);
  dokRef.current = dok;

  async function bildEinfuegen(f: File) {
    if (zaehleBilder(dokRef.current.text) >= MAX_BILDER) { setMeldung(`Mehr als ${MAX_BILDER} Bilder passen nicht in eine Datei.`); return; }
    const r = await bildKlein(f);
    if ("fehler" in r) { setMeldung(r.fehler); return; }
    editorRef.current?.chain().focus().setImage({ src: r.src, alt: r.alt }).run();
    setMeldung(`»${r.alt}« ist eingefügt. Gib dem Bild eine Beschreibung (Alt-Text), wenn du magst.`);
    melden.erkundet(`Bild eingefügt: ${r.alt}`, "bild");
  }

  const editorRef = useRef<ReturnType<typeof useEditor>>(null);
  const editor = useEditor({
    extensions: useMemo(() => schreibErweiterungen(), []),
    content: dok.text,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: { spellcheck: "true", lang: "de", "aria-label": "Text", role: "textbox", "aria-multiline": "true" },
      handlePaste(_v, event) {
        const bild = Array.from(event.clipboardData?.files ?? []).find(f => f.type.startsWith("image/"));
        if (!bild) return false;
        event.preventDefault(); void bildEinfuegen(bild); return true;
      },
      handleDrop(_v, event) {
        const bild = Array.from((event as DragEvent).dataTransfer?.files ?? []).find(f => f.type.startsWith("image/"));
        if (!bild) return false;
        event.preventDefault(); void bildEinfuegen(bild); return true;
      },
    },
    onUpdate: ({ editor: e }) => {
      const md = markdownVon(e);
      letzter.current = md;
      setDok(d => (d.text === md ? d : { ...d, text: md }));
    },
  });
  (editorRef as { current: typeof editor }).current = editor;

  // Text von außen (Datei geöffnet, Entwurf geladen, Markdown-Feld, Gerüst) → Editor
  useEffect(() => {
    if (editor && dok.text !== letzter.current) {
      editor.commands.setContent(dok.text);
      letzter.current = dok.text;
    }
  }, [editor, dok.text]);

  const kurz = useMemo(() => kuerzeBilder(dok.text), [dok.text]);
  const punkte = useMemo(() => gliederung(dok.text), [dok.text]);
  const css = useMemo(() => stilCss(dok.stile, ".sw-blatt .ProseMirror"), [dok.stile]);
  const name = dateiname(titelVon(dok), "Spielkonzept");

  const springe = (platz: number) => {
    if (!editor) return;
    let n = 0, ziel = -1;
    editor.state.doc.descendants((k, pos) => { if (k.type.name === "heading") { if (n === platz) ziel = pos; n++; } });
    if (ziel < 0) return;
    setModus("text");
    editor.chain().focus().setTextSelection(ziel + 1).scrollIntoView().run();
  };

  async function speichern() {
    const r = await speichereText(name, alsDatei(dokRef.current));
    if (!r) return;
    setMeldung(r.wie === "gewaehlt" ? `»${r.name}« ist gespeichert.`
      : `»${r.name}« liegt im Ordner »Downloads«. Verschiebe die Datei in deinen eigenen Ordner oder auf den USB-Stick.`);
    melden.erkundet(`Datei gespeichert (${punkte.length} Überschriften)`, "speichern");
  }
  async function oeffnen(f: File | undefined) {
    if (!f) return;
    if (f.size > 3_000_000) { setMeldung(`»${f.name}« ist zu groß für die Schreibwerkstatt.`); return; }
    const neu = ausDatei(await f.text());
    setDok(() => neu);
    setMeldung(`»${f.name}« ist geöffnet.`);
    melden.erkundet("Datei geöffnet", "oeffnen");
  }
  async function wordSpeichern() {
    if (!editor) return;
    herunterladen(await alsWord(editor.getJSON() as never, dokRef.current), `${name}.docx`);
    setMeldung(`»${name}.docx« liegt im Ordner »Downloads«.`);
    melden.erkundet("Als Word gespeichert", "word");
  }
  function pdf() {
    if (!editor) return;
    if (!alsPdfDrucken(editor.getHTML(), dokRef.current)) { setMeldung("Dein Browser hat das Druckfenster blockiert. Erlaube Pop-ups für diese Seite."); return; }
    setMeldung("Wähle im Druckfenster »Als PDF speichern«.");
    melden.erkundet("PDF gedruckt", "pdf");
  }
  const ersetzen = (neu: Dokument, text: string) => {
    if (normalText(dok.text) && !window.confirm(`Dein Text hier wird ersetzt. ${text}`)) return;
    setDok(() => neu);
  };
  const stilAendern = (id: StilId, teil: Partial<Stil>, was: string) => {
    setDok(d => ({ ...d, stile: { ...d.stile, [id]: { ...d.stile[id], ...teil } } }));
    melden.erkundet(`Vorlage geändert: ${was}`, "vorlage");
  };

  return (
    <div className="grid gap-3">
      <div className="card flex flex-wrap items-center gap-2 p-3">
        {!uebung && (
          <label className="flex min-w-48 flex-1 items-center gap-2">
            <span className="label">Titel</span>
            <input className="input" maxLength={80} value={dok.titel} placeholder="Mein Spielkonzept"
              onChange={e => setDok(d => ({ ...d, titel: e.target.value }))} />
          </label>
        )}
        <div className="inline-flex rounded-xl border border-line bg-surface p-1" role="group" aria-label="Ansicht">
          {([["text", "📄 Text"], ["markdown", "‹/› Markdown dahinter"]] as const).map(([id, n]) => (
            <button key={id} type="button" aria-pressed={modus === id} onClick={() => { setModus(id); melden.erkundet(`Ansicht: ${n}`, id === "markdown" ? "markdown" : undefined); }}
              className={`rounded-lg px-3 py-1 text-sm font-bold ${modus === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{n}</button>
          ))}
        </div>
        <button type="button" className="btn-primary" onClick={speichern}>💾 Speichern unter …</button>
        <button type="button" className="btn-secondary" onClick={() => datei.current?.click()}>📂 Öffnen …</button>
        <input ref={datei} type="file" accept=".md,.markdown,.txt,text/plain,text/markdown" className="hidden" aria-label="Datei öffnen"
          onChange={e => { void oeffnen(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className="btn-secondary" onClick={wordSpeichern}>📝 Word</button>
        <button type="button" className="btn-secondary" onClick={pdf}>🖨 PDF</button>
        {!uebung && <>
          <button type="button" className="btn-secondary" onClick={() => ersetzen(konzeptDokument(), "Das Gerüst für das Spielkonzept kommt an die Stelle.")}>📋 Gerüst Spielkonzept</button>
          <button type="button" className="btn-secondary" onClick={() => ersetzen(leeresDokument(), "Du beginnst ein leeres Blatt.")}>🆕 Neu</button>
        </>}
      </div>
      {meldung && <p role="status" className="text-sm font-semibold">👉 {meldung}</p>}

      <div className="grid gap-3 lg:grid-cols-[13rem_minmax(0,1fr)_17rem]">
        <aside className="card flex flex-col gap-2 p-3 text-sm" aria-label="Gliederung">
          <h2 className="font-black">📑 Gliederung</h2>
          {punkte.length ? (
            <ol className="grid gap-0.5">
              {punkte.map((p, i) => (
                <li key={`${p.platz}-${i}`} className={p.ebene === 2 ? "ml-4" : ""}>
                  <button type="button" onClick={() => springe(p.platz)} className="w-full text-left hover:text-accent">
                    <span className="text-muted">{p.nummer}</span> <span className={p.ebene === 1 ? "font-bold" : ""}>{p.text || "(leer)"}</span>
                  </button>
                </li>
              ))}
            </ol>
          ) : <p className="text-muted">Noch leer. Mach aus einer Zeile mit »Ü1« ein Kapitel und mit »Ü2« einen Abschnitt.</p>}
          <label className="mt-1 flex items-center gap-2 border-t border-line pt-2">
            <input type="checkbox" checked={dok.inhaltsverzeichnis} onChange={e => { setDok(d => ({ ...d, inhaltsverzeichnis: e.target.checked })); if (e.target.checked) melden.erkundet("Inhaltsverzeichnis eingeschaltet", "verzeichnis"); }} />
            <span>Inhaltsverzeichnis in Word und PDF</span>
          </label>
        </aside>

        <section className="sw-blatt min-w-0 rounded-xl border border-line bg-surface" aria-label="Blatt">
          <style>{BLATT_CSS + css}</style>
          {editor && modus === "text" && <Leiste editor={editor} beiBild={f => void bildEinfuegen(f)} />}
          <div className={modus === "text" ? "" : "hidden"}><EditorContent editor={editor} /></div>
          {modus === "markdown" && (
            <div className="grid gap-2 p-3">
              <p className="text-sm text-muted">
                So sieht dein Text als Markdown aus: <code>#</code> ist ein Kapitel, <code>##</code> ein Abschnitt, <code>**</code> macht fett. Bilder stehen als <code>bild:1</code>.
                Schrift und Farbe stehen nicht hier, sondern in den Formatvorlagen.
              </p>
              <textarea className="input min-h-96 font-mono text-sm" spellCheck={false} aria-label="Markdown-Text" value={kurz.text}
                onChange={e => { const t = holeBilder(normalText(e.target.value), kurz.bilder); setDok(d => ({ ...d, text: t })); }} />
            </div>
          )}
        </section>

        <aside className="card flex flex-col gap-3 p-3 text-sm" aria-label="Formatvorlagen">
          <h2 className="font-black">🎨 Formatvorlagen</h2>
          <p className="text-muted">Eine Vorlage gilt für alle Stellen dieser Art. Schrift und Farbe stehen im Kopf der Datei.</p>
          {STIL_NAMEN.map(({ id, name: n }) => {
            const s = dok.stile[id];
            return (
              <fieldset key={id} className="grid gap-1 rounded-lg border border-line p-2">
                <legend className="px-1 font-bold">{n}</legend>
                <label className="flex items-center justify-between gap-2"><span>Schrift</span>
                  <select className="input w-auto" aria-label={`${n}: Schrift`} value={s.schrift} onChange={e => stilAendern(id, { schrift: e.target.value as Stil["schrift"] }, `${n} ${e.target.selectedOptions[0].text}`)}>
                    {SCHRIFTEN.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
                <label className="flex items-center justify-between gap-2"><span>Größe</span>
                  <select className="input w-auto" aria-label={`${n}: Größe`} value={s.groesse} onChange={e => stilAendern(id, { groesse: e.target.value as Stil["groesse"] }, `${n} ${e.target.selectedOptions[0].text}`)}>
                    {GROESSEN.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
                <label className="flex items-center justify-between gap-2"><span>Farbe</span>
                  <select className="input w-auto" aria-label={`${n}: Farbe`} value={s.farbe} onChange={e => stilAendern(id, { farbe: e.target.value as Stil["farbe"] }, `${n} ${e.target.selectedOptions[0].text}`)}>
                    {FARBEN.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
              </fieldset>
            );
          })}
          <button type="button" className="btn-secondary" onClick={() => setDok(d => ({ ...d, stile: STANDARD_STILE() }))}>↺ Vorlagen zurücksetzen</button>
        </aside>
      </div>
    </div>
  );
}
