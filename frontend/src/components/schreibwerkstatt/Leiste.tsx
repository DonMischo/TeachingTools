"use client";
/**
 * Werkzeugleiste der Schreibwerkstatt. Der Schreibraum hat eine eigene (components/schreibraum/Toolbar.tsx);
 * sie ruft Befehle für Ausrichtung, Hervorheben und Unterstreichen auf, die es hier nicht gibt, weil Markdown
 * sie nicht speichern kann. Deshalb hat die Werkstatt eine schlichte Leiste mit denselben Knopfarten.
 */
import { useRef } from "react";
import type { Editor } from "@tiptap/react";

function Knopf({ onClick, an, titel, aus, children }: {
  onClick: () => void; an?: boolean; titel: string; aus?: boolean; children: React.ReactNode;
}) {
  return (
    <button type="button" title={titel} aria-label={titel} aria-pressed={an} disabled={aus}
      onMouseDown={e => e.preventDefault()} onClick={() => { if (!aus) onClick(); }}
      className={`chip text-sm ${an ? "chip-on" : ""} ${aus ? "opacity-40" : ""}`}>
      {children}
    </button>
  );
}

const Trenner = () => <span className="mx-1 w-px self-stretch bg-line" aria-hidden />;

export default function Leiste({ editor, beiBild }: { editor: Editor; beiBild: (datei: File) => void }) {
  const bild = useRef<HTMLInputElement>(null);
  const k = () => editor.chain().focus();
  const inTabelle = editor.isActive("table");
  return (
    <div role="toolbar" aria-label="Text formatieren" className="flex flex-wrap items-center gap-1 border-b border-line bg-surface px-2 py-1.5">
      <Knopf titel="Fett (Strg + B)" an={editor.isActive("bold")} onClick={() => k().toggleBold().run()}><b>F</b></Knopf>
      <Knopf titel="Kursiv (Strg + I)" an={editor.isActive("italic")} onClick={() => k().toggleItalic().run()}><i>K</i></Knopf>
      <Knopf titel="Durchgestrichen" an={editor.isActive("strike")} onClick={() => k().toggleStrike().run()}><s>D</s></Knopf>
      <Trenner />
      <Knopf titel="Normaler Text" an={editor.isActive("paragraph") && !editor.isActive("blockquote")} onClick={() => k().setParagraph().run()}>Text</Knopf>
      {([1, 2, 3] as const).map(n => (
        <Knopf key={n} titel={`Überschrift ${n}`} an={editor.isActive("heading", { level: n })} onClick={() => k().toggleHeading({ level: n }).run()}>Ü{n}</Knopf>
      ))}
      <Trenner />
      <Knopf titel="Aufzählung mit Punkten" an={editor.isActive("bulletList")} onClick={() => k().toggleBulletList().run()}>• Liste</Knopf>
      <Knopf titel="Aufzählung mit Zahlen" an={editor.isActive("orderedList")} onClick={() => k().toggleOrderedList().run()}>1. Liste</Knopf>
      <Knopf titel="Zitat" an={editor.isActive("blockquote")} onClick={() => k().toggleBlockquote().run()}>❝ Zitat</Knopf>
      <Knopf titel="Trennlinie" onClick={() => k().setHorizontalRule().run()}>―</Knopf>
      <Trenner />
      <Knopf titel="Tabelle einfügen (3 × 3)" aus={inTabelle} onClick={() => k().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>▦ Tabelle</Knopf>
      <input ref={bild} type="file" accept="image/*" className="hidden" aria-label="Bild auswählen"
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) beiBild(f); }} />
      <Knopf titel="Bild einfügen" onClick={() => bild.current?.click()}>🖼 Bild</Knopf>
      <Trenner />
      <Knopf titel="Rückgängig (Strg + Z)" aus={!editor.can().undo()} onClick={() => k().undo().run()}>↩</Knopf>
      <Knopf titel="Wiederholen (Strg + Y)" aus={!editor.can().redo()} onClick={() => k().redo().run()}>↪</Knopf>
      {inTabelle && (
        <div role="group" aria-label="Tabelle bearbeiten" className="flex w-full flex-wrap items-center gap-1 border-t border-line pt-1.5">
          <span className="text-xs font-bold text-muted">Tabelle:</span>
          <Knopf titel="Zeile unter dem Cursor einfügen" onClick={() => k().addRowAfter().run()}>+ Zeile</Knopf>
          <Knopf titel="Zeile über dem Cursor einfügen" aus={editor.isActive("tableHeader")} onClick={() => k().addRowBefore().run()}>+ Zeile oben</Knopf>
          <Knopf titel="Zeile löschen" aus={editor.isActive("tableHeader")} onClick={() => k().deleteRow().run()}>− Zeile</Knopf>
          <Knopf titel="Spalte rechts einfügen" onClick={() => k().addColumnAfter().run()}>+ Spalte</Knopf>
          <Knopf titel="Spalte links einfügen" onClick={() => k().addColumnBefore().run()}>+ Spalte links</Knopf>
          <Knopf titel="Spalte löschen" onClick={() => k().deleteColumn().run()}>− Spalte</Knopf>
          <Knopf titel="Ganze Tabelle löschen" onClick={() => k().deleteTable().run()}>🗑 Tabelle</Knopf>
        </div>
      )}
    </div>
  );
}
