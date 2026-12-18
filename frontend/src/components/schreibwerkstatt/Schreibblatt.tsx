"use client";
/**
 * Das Schreibblatt: ein Dokument allein schreiben. Oben die Menüleiste (Datei, Bearbeiten, Einfügen, Format,
 * Tabelle, Ansicht, Hilfe) und die Leiste für das Schnelle; links die Gliederung, in der Mitte das Blatt (Text
 * oder Markdown dahinter), rechts die Formatvorlagen. Speichern und Öffnen laufen über echte Dateien
 * (lib/dateiSpeichern.ts). Wo das Dokument sonst liegt (Meine Dokumente, Übung), entscheidet der Aufrufer.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { useDialog } from "@/components/bausteine/Dialog";
import { Menueleiste, type Eintrag, type Menue } from "@/components/bausteine/Menue";
import { useSimMelden } from "@/hooks/useSimStand";
import { dateiname, speichereText } from "@/lib/dateiSpeichern";
import { herunterladen } from "@/lib/docx";
import { alsDatei, ausDatei, normalText, titelVon, type Dokument } from "@/lib/schreibwerkstatt/datei";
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

type Props = {
  dok: Dokument;
  setDok: SetzeDok;
  /** Übung: ohne Titelfeld und Gerüst */
  uebung?: boolean;
  /** Menüeinträge für »Datei« ganz oben (Neu, Meine Dokumente …) */
  dateiMenue?: Eintrag[];
  /** Eine geöffnete Datei wird ein eigenes Dokument (Meine Dokumente) statt den Text zu ersetzen */
  beiDatei?: (d: Dokument, dateiName: string) => void;
  /** Stand des Speicherns in Meine Dokumente */
  status?: ReactNode;
  zumSpick?: () => void;
};

export default function Schreibblatt({ dok, setDok, uebung = false, dateiMenue = [], beiDatei, status, zumSpick }: Props) {
  const melden = useSimMelden();
  const dlg = useDialog();
  const [modus, setModus] = useState<"text" | "markdown">("text");
  const [gliederungAn, setGliederungAn] = useState(true);
  const [vorlagenAn, setVorlagenAn] = useState(true);
  const [meldung, setMeldung] = useState<string | null>(null);
  const datei = useRef<HTMLInputElement>(null);
  const bildDatei = useRef<HTMLInputElement>(null);
  const vorlagenRef = useRef<HTMLElement>(null);
  const letzter = useRef(dok.text); // Text, den der Editor zuletzt selbst gemeldet hat
  const dokRef = useRef(dok);
  dokRef.current = dok;

  async function bildEinfuegen(f: File) {
    if (zaehleBilder(dokRef.current.text) >= MAX_BILDER) { setMeldung(`Mehr als ${MAX_BILDER} Bilder passen nicht in eine Datei.`); return; }
    const r = await bildKlein(f);
    if ("fehler" in r) { setMeldung(r.fehler); return; }
    editorRef.current?.chain().focus().setImage({ src: r.src, alt: r.alt }).run();
    setMeldung(`»${r.alt}« ist eingefügt.`);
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
    if (beiDatei) beiDatei(neu, f.name);
    else { setDok(() => neu); setMeldung(`»${f.name}« ist geöffnet.`); }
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
  async function geruest() {
    if (normalText(dok.text) && !(await dlg.bestaetigen("Gerüst einfügen?", "Dein Text hier wird durch das Gerüst für das Spielkonzept ersetzt.", { ok: "Ersetzen", gefahr: true }))) return;
    const g = konzeptDokument();
    setDok(d => ({ ...d, text: g.text, inhaltsverzeichnis: true, titel: d.titel || g.titel }));
  }
  async function titelSetzen() {
    const t = await dlg.eingabe("Titel des Dokuments", "Titel", dok.titel);
    if (t !== null) setDok(d => ({ ...d, titel: t }));
  }
  const stilAendern = (id: StilId, teil: Partial<Stil>, was: string) => {
    setDok(d => ({ ...d, stile: { ...d.stile, [id]: { ...d.stile[id], ...teil } } }));
    melden.erkundet(`Vorlage geändert: ${was}`, "vorlage");
  };
  const ansicht = (m: "text" | "markdown") => { setModus(m); if (m === "markdown") melden.erkundet("Ansicht: Markdown dahinter", "markdown"); };

  // Strg+S speichert als Datei, Strg+O öffnet eine Datei
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      if (e.key.toLowerCase() === "s") { e.preventDefault(); void speichern(); }
      else if (e.key.toLowerCase() === "o") { e.preventDefault(); datei.current?.click(); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  // speichern liest nur Refs und das aktuelle Dokument über dokRef
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const k = () => editor?.chain().focus();
  const inTabelle = !!editor?.isActive("table");
  const e = (text: string, tun: () => void, extra: Partial<Extract<Eintrag, { text: string }>> = {}): Eintrag => ({ text, tun, ...extra });
  const menues: Menue[] = [
    { titel: "Datei", eintraege: [
      ...dateiMenue, ...(dateiMenue.length ? ["-" as const] : []),
      e("Speichern unter … (Datei, USB-Stick)", () => void speichern(), { taste: "Strg+S" }),
      e("Datei öffnen …", () => datei.current?.click(), { taste: "Strg+O" }),
      "-",
      e("Als Word exportieren (.docx)", () => void wordSpeichern()),
      e("Als PDF drucken …", pdf),
      ...(uebung ? [] : ["-" as const, e("Titel des Dokuments …", () => void titelSetzen())]),
    ] },
    { titel: "Bearbeiten", eintraege: [
      e("Rückgängig", () => k()?.undo().run(), { taste: "Strg+Z", aus: !editor?.can().undo() }),
      e("Wiederholen", () => k()?.redo().run(), { taste: "Strg+Y", aus: !editor?.can().redo() }),
      "-",
      e("Alles markieren", () => editor?.chain().focus().selectAll().run(), { taste: "Strg+A" }),
    ] },
    { titel: "Einfügen", eintraege: [
      e("H1 · Überschrift 1 (Kapitel)", () => k()?.setHeading({ level: 1 }).run()),
      e("H2 · Überschrift 2 (Abschnitt)", () => k()?.setHeading({ level: 2 }).run()),
      e("H3 · Überschrift 3", () => k()?.setHeading({ level: 3 }).run()),
      "-",
      e("Aufzählung mit Punkten", () => k()?.toggleBulletList().run(), { an: !!editor?.isActive("bulletList") }),
      e("Aufzählung mit Zahlen", () => k()?.toggleOrderedList().run(), { an: !!editor?.isActive("orderedList") }),
      e("Zitat", () => k()?.toggleBlockquote().run(), { an: !!editor?.isActive("blockquote") }),
      e("Trennlinie", () => k()?.setHorizontalRule().run()),
      "-",
      e("Tabelle (3 × 3)", () => k()?.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), { aus: inTabelle }),
      e("Bild …", () => bildDatei.current?.click()),
      ...(uebung ? [] : ["-" as const, e("Gerüst Spielkonzept …", () => void geruest())]),
    ] },
    { titel: "Format", eintraege: [
      e("Fett", () => k()?.toggleBold().run(), { taste: "Strg+B", an: !!editor?.isActive("bold") }),
      e("Kursiv", () => k()?.toggleItalic().run(), { taste: "Strg+I", an: !!editor?.isActive("italic") }),
      e("Durchgestrichen", () => k()?.toggleStrike().run(), { an: !!editor?.isActive("strike") }),
      "-",
      e("Normaler Text", () => k()?.setParagraph().run()),
      "-",
      e("Formatvorlagen …", () => { setVorlagenAn(true); setTimeout(() => vorlagenRef.current?.scrollIntoView({ block: "nearest" }), 50); }),
      e("Formatvorlagen zurücksetzen", () => setDok(d => ({ ...d, stile: STANDARD_STILE() }))),
    ] },
    { titel: "Tabelle", eintraege: [
      e("Zeile darüber einfügen", () => k()?.addRowBefore().run(), { aus: !inTabelle || !!editor?.isActive("tableHeader") }),
      e("Zeile darunter einfügen", () => k()?.addRowAfter().run(), { aus: !inTabelle }),
      e("Spalte links einfügen", () => k()?.addColumnBefore().run(), { aus: !inTabelle }),
      e("Spalte rechts einfügen", () => k()?.addColumnAfter().run(), { aus: !inTabelle }),
      "-",
      e("Zeile löschen", () => k()?.deleteRow().run(), { aus: !inTabelle || !!editor?.isActive("tableHeader") }),
      e("Spalte löschen", () => k()?.deleteColumn().run(), { aus: !inTabelle }),
      e("Ganze Tabelle löschen", () => k()?.deleteTable().run(), { aus: !inTabelle }),
    ] },
    { titel: "Ansicht", eintraege: [
      e("Text", () => ansicht("text"), { an: modus === "text" }),
      e("Markdown dahinter", () => ansicht("markdown"), { an: modus === "markdown" }),
      "-",
      e("Gliederung zeigen", () => setGliederungAn(!gliederungAn), { an: gliederungAn }),
      e("Formatvorlagen zeigen", () => setVorlagenAn(!vorlagenAn), { an: vorlagenAn }),
      e("Inhaltsverzeichnis in Word und PDF", () => { const an = !dok.inhaltsverzeichnis; setDok(d => ({ ...d, inhaltsverzeichnis: an })); if (an) melden.erkundet("Inhaltsverzeichnis eingeschaltet", "verzeichnis"); }, { an: dok.inhaltsverzeichnis }),
    ] },
    { titel: "Hilfe", eintraege: [
      ...(zumSpick ? [e("Spick: Elemente und Markdown", zumSpick)] : []),
      e("Was ist Markdown?", () => void dlg.hinweis("Was ist Markdown?", "Markdown ist Text mit einfachen Zeichen: # macht ein Kapitel, ## einen Abschnitt, ** macht fett, - beginnt eine Aufzählung. Die Datei bleibt reiner Text und lässt sich in jedem Programm öffnen. Schrift und Farbe kennt Markdown nicht; sie stehen in den Formatvorlagen im Kopf der Datei.")),
      e("Rechtschreibung", () => void dlg.hinweis("Rechtschreibung", "Dein Browser unterstreicht Wörter, die er nicht kennt. Ein Rechtsklick zeigt Vorschläge. Er merkt nicht, wenn ein richtiges Wort an der falschen Stelle steht (das/dass, wieder/wider). Lies deinen Text am Ende laut.")),
    ] },
  ];

  return (
    <div className="grid gap-3">
      <div className="card flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1.5">
        <Menueleiste menues={menues} />
        {!uebung && (
          <label className="flex min-w-40 flex-1 items-center gap-2">
            <span className="sr-only">Titel</span>
            <input className="input" maxLength={80} value={dok.titel} placeholder="Titel des Dokuments"
              onChange={ev => setDok(d => ({ ...d, titel: ev.target.value }))} />
          </label>
        )}
        {status && <span className="text-sm text-muted" aria-live="polite">{status}</span>}
        <button type="button" className="btn-primary ml-auto" onClick={speichern}>💾 Speichern unter …</button>
      </div>
      <input ref={datei} type="file" accept=".md,.markdown,.txt,text/plain,text/markdown" className="hidden" aria-label="Datei öffnen"
        onChange={ev => { void oeffnen(ev.target.files?.[0]); ev.target.value = ""; }} />
      <input ref={bildDatei} type="file" accept="image/*" className="hidden" aria-label="Bild für das Menü auswählen"
        onChange={ev => { const f = ev.target.files?.[0]; ev.target.value = ""; if (f) void bildEinfuegen(f); }} />
      {meldung && <p role="status" className="text-sm font-semibold">👉 {meldung}</p>}

      <div className="grid gap-3" style={{ gridTemplateColumns: `${gliederungAn ? "minmax(0,13rem) " : ""}minmax(0,1fr)${vorlagenAn ? " minmax(0,17rem)" : ""}` }}>
        {gliederungAn && (
          <aside className="card flex flex-col gap-2 p-3 text-sm self-start" aria-label="Gliederung">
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
            ) : <p className="text-muted">Noch leer. Mach aus einer Zeile mit »H1« ein Kapitel und mit »H2« einen Abschnitt.</p>}
            <label className="mt-1 flex items-center gap-2 border-t border-line pt-2">
              <input type="checkbox" checked={dok.inhaltsverzeichnis} onChange={ev => { setDok(d => ({ ...d, inhaltsverzeichnis: ev.target.checked })); if (ev.target.checked) melden.erkundet("Inhaltsverzeichnis eingeschaltet", "verzeichnis"); }} />
              <span>Inhaltsverzeichnis in Word und PDF</span>
            </label>
          </aside>
        )}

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
                onChange={ev => { const t = holeBilder(normalText(ev.target.value), kurz.bilder); setDok(d => ({ ...d, text: t })); }} />
            </div>
          )}
        </section>

        {vorlagenAn && (
          <aside ref={vorlagenRef} className="card flex flex-col gap-3 p-3 text-sm self-start" aria-label="Formatvorlagen">
            <h2 className="font-black">🎨 Formatvorlagen</h2>
            <p className="text-muted">Eine Vorlage gilt für alle Stellen dieser Art. Schrift und Farbe stehen im Kopf der Datei.</p>
            {STIL_NAMEN.map(({ id, name: n }) => {
              const s = dok.stile[id];
              return (
                <fieldset key={id} className="grid gap-1 rounded-lg border border-line p-2">
                  <legend className="px-1 font-bold">{n}</legend>
                  <label className="flex items-center justify-between gap-2"><span>Schrift</span>
                    <select className="input w-auto" aria-label={`${n}: Schrift`} value={s.schrift} onChange={ev => stilAendern(id, { schrift: ev.target.value as Stil["schrift"] }, `${n} ${ev.target.selectedOptions[0].text}`)}>
                      {SCHRIFTEN.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
                  <label className="flex items-center justify-between gap-2"><span>Größe</span>
                    <select className="input w-auto" aria-label={`${n}: Größe`} value={s.groesse} onChange={ev => stilAendern(id, { groesse: ev.target.value as Stil["groesse"] }, `${n} ${ev.target.selectedOptions[0].text}`)}>
                      {GROESSEN.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
                  <label className="flex items-center justify-between gap-2"><span>Farbe</span>
                    <select className="input w-auto" aria-label={`${n}: Farbe`} value={s.farbe} onChange={ev => stilAendern(id, { farbe: ev.target.value as Stil["farbe"] }, `${n} ${ev.target.selectedOptions[0].text}`)}>
                      {FARBEN.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
                </fieldset>
              );
            })}
            <button type="button" className="btn-secondary" onClick={() => setDok(d => ({ ...d, stile: STANDARD_STILE() }))}>↺ Vorlagen zurücksetzen</button>
          </aside>
        )}
      </div>
      {dlg.element}
    </div>
  );
}
