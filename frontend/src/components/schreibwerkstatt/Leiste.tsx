"use client";
/**
 * Werkzeugleiste der Schreibwerkstatt. Der Schreibraum hat eine eigene (components/schreibraum/Toolbar.tsx);
 * sie ruft Befehle für Ausrichtung, Hervorheben und Unterstreichen auf, die es hier nicht gibt, weil Markdown
 * sie nicht speichern kann. Deshalb hat die Werkstatt eine schlichte Leiste mit denselben Knopfarten.
 *
 * Die Zeichen sehen aus wie in einem echten Schreibprogramm (Listen, Zitat, Tabelle, Bild …), damit die
 * Kinder sie später in Writer oder Word wiedererkennen. Überschriften heißen H1 bis H3 wie in HTML und Markdown.
 */
import { useRef } from "react";
import type { Editor } from "@tiptap/react";

function Knopf({ onClick, an, titel, aus, children }: {
  onClick: () => void; an?: boolean; titel: string; aus?: boolean; children: React.ReactNode;
}) {
  return (
    <button type="button" title={titel} aria-label={titel} aria-pressed={an} disabled={aus}
      onMouseDown={e => e.preventDefault()} onClick={() => { if (!aus) onClick(); }}
      className={`chip text-sm inline-flex items-center gap-1 ${an ? "chip-on" : ""} ${aus ? "opacity-40" : ""}`}>
      {children}
    </button>
  );
}

/** Gezeichnete Werkzeug-Zeichen, 18 × 18, in der Schriftfarbe des Knopfes. */
const Z = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 18 18" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const voll = { fill: "currentColor", stroke: "none" } as const;
const ZEICHEN = {
  absatz: <Z><path d="M12.5 3v12M9.5 3v12M14.5 3H8a3.2 3.2 0 0 0 0 6.4h1.5" /></Z>,
  punkte: <Z><circle cx={3} cy={4.5} r={1.4} style={voll} /><circle cx={3} cy={9} r={1.4} style={voll} /><circle cx={3} cy={13.5} r={1.4} style={voll} /><path d="M7 4.5h9M7 9h9M7 13.5h9" /></Z>,
  zahlen: <Z><path d="M7.5 4.5H16M7.5 9H16M7.5 13.5H16" /><g style={{ ...voll, fontSize: 5.6, fontWeight: 800, fontFamily: "system-ui, sans-serif" }}><text x={1.3} y={6.4}>1</text><text x={1.3} y={10.9}>2</text><text x={1.3} y={15.4}>3</text></g></Z>,
  zitat: <Z><path d="M3 3v12" strokeWidth={2.6} /><path d="M7 5h9M7 9h9M7 13h6" /></Z>,
  linie: <Z><path d="M4 4h10M4 14h10" strokeWidth={1.3} opacity={0.55} /><path d="M1.5 9h15" strokeWidth={2.2} /></Z>,
  tabelle: <Z><rect x={2} y={3} width={14} height={12} rx={1.5} /><path d="M2 7h14M2 11h14M6.7 3v12M11.3 3v12" strokeWidth={1.3} /></Z>,
  bild: <Z><rect x={2} y={3} width={14} height={12} rx={1.5} /><circle cx={6.2} cy={7} r={1.3} style={voll} /><path d="M2.5 13.5 7 9.8l2.6 2.2 2.6-3 3.4 4.2" /></Z>,
  zurueck: <Z><path d="M6.5 3.5 3 7l3.5 3.5" /><path d="M3 7h7.2a4.3 4.3 0 0 1 0 8.6H7" /></Z>,
  vor: <Z><path d="M11.5 3.5 15 7l-3.5 3.5" /><path d="M15 7H7.8a4.3 4.3 0 0 0 0 8.6H11" /></Z>,
  korb: <Z><path d="M3 5h12M7 5V3h4v2M5 5l.8 10h6.4L13 5M7.5 8v4.5M10.5 8v4.5" /></Z>,
};

const Trenner = () => <span className="mx-1 w-px self-stretch bg-line" aria-hidden />;

export default function Leiste({ editor, beiBild }: { editor: Editor; beiBild: (datei: File) => void }) {
  const bild = useRef<HTMLInputElement>(null);
  const k = () => editor.chain().focus();
  const inTabelle = editor.isActive("table");
  return (
    <div role="toolbar" aria-label="Text formatieren" className="flex flex-wrap items-center gap-1 border-b border-line bg-surface px-2 py-1.5">
      <Knopf titel="Fett (Strg + B)" an={editor.isActive("bold")} onClick={() => k().toggleBold().run()}><b>F</b></Knopf>
      <Knopf titel="Kursiv (Strg + I)" an={editor.isActive("italic")} onClick={() => k().toggleItalic().run()}><i>K</i></Knopf>
      <Knopf titel="Durchgestrichen" an={editor.isActive("strike")} onClick={() => k().toggleStrike().run()}><s>ab</s></Knopf>
      <Trenner />
      <Knopf titel="Normaler Text" an={editor.isActive("paragraph") && !editor.isActive("blockquote")} onClick={() => k().setParagraph().run()}>{ZEICHEN.absatz}</Knopf>
      {([1, 2, 3] as const).map(n => (
        <Knopf key={n} titel={`Überschrift ${n}`} an={editor.isActive("heading", { level: n })} onClick={() => k().toggleHeading({ level: n }).run()}><b>H{n}</b></Knopf>
      ))}
      <Trenner />
      <Knopf titel="Aufzählung mit Punkten" an={editor.isActive("bulletList")} onClick={() => k().toggleBulletList().run()}>{ZEICHEN.punkte}</Knopf>
      <Knopf titel="Aufzählung mit Zahlen" an={editor.isActive("orderedList")} onClick={() => k().toggleOrderedList().run()}>{ZEICHEN.zahlen}</Knopf>
      <Knopf titel="Zitat" an={editor.isActive("blockquote")} onClick={() => k().toggleBlockquote().run()}>{ZEICHEN.zitat}</Knopf>
      <Knopf titel="Trennlinie" onClick={() => k().setHorizontalRule().run()}>{ZEICHEN.linie}</Knopf>
      <Trenner />
      <Knopf titel="Tabelle einfügen (3 × 3)" aus={inTabelle} onClick={() => k().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>{ZEICHEN.tabelle} Tabelle</Knopf>
      <input ref={bild} type="file" accept="image/*" className="hidden" aria-label="Bild auswählen"
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) beiBild(f); }} />
      <Knopf titel="Bild einfügen" onClick={() => bild.current?.click()}>{ZEICHEN.bild} Bild</Knopf>
      <Trenner />
      <Knopf titel="Rückgängig (Strg + Z)" aus={!editor.can().undo()} onClick={() => k().undo().run()}>{ZEICHEN.zurueck}</Knopf>
      <Knopf titel="Wiederholen (Strg + Y)" aus={!editor.can().redo()} onClick={() => k().redo().run()}>{ZEICHEN.vor}</Knopf>
      {inTabelle && (
        <div role="group" aria-label="Tabelle bearbeiten" className="flex w-full flex-wrap items-center gap-1 border-t border-line pt-1.5">
          <span className="text-xs font-bold text-muted">Tabelle:</span>
          <Knopf titel="Zeile unter dem Cursor einfügen" onClick={() => k().addRowAfter().run()}>+ Zeile</Knopf>
          <Knopf titel="Zeile über dem Cursor einfügen" aus={editor.isActive("tableHeader")} onClick={() => k().addRowBefore().run()}>+ Zeile oben</Knopf>
          <Knopf titel="Zeile löschen" aus={editor.isActive("tableHeader")} onClick={() => k().deleteRow().run()}>− Zeile</Knopf>
          <Knopf titel="Spalte rechts einfügen" onClick={() => k().addColumnAfter().run()}>+ Spalte</Knopf>
          <Knopf titel="Spalte links einfügen" onClick={() => k().addColumnBefore().run()}>+ Spalte links</Knopf>
          <Knopf titel="Spalte löschen" onClick={() => k().deleteColumn().run()}>− Spalte</Knopf>
          <Knopf titel="Ganze Tabelle löschen" onClick={() => k().deleteTable().run()}>{ZEICHEN.korb} Tabelle</Knopf>
        </div>
      )}
    </div>
  );
}
