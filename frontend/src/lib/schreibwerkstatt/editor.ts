/**
 * TipTap für die Schreibwerkstatt: dieselbe Grundlage wie der Schreibraum (StarterKit, tiptap-markdown),
 * aber allein — ohne yjs, Zeilenbesitz und Autofarbe — und nur mit Elementen, die Markdown ausdrücken
 * kann. Was die Datei nicht aufnehmen könnte (unterstrichen, ausgerichtet, Textfarbe), gibt es nicht.
 */
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Table, TableRow, TableHeader, TableCell } from "@tiptap/extension-table";
import { Markdown } from "tiptap-markdown";
import type { Editor } from "@tiptap/core";

export const schreibErweiterungen = () => [
  StarterKit.configure({
    underline: false, link: false, code: false, codeBlock: false,
    heading: { levels: [1, 2, 3] },
    undoRedo: { depth: 100 },
  }),
  Image.configure({ allowBase64: true }),
  Table.configure({ resizable: false }),
  TableRow, TableHeader, TableCell,
  Markdown.configure({ html: false, tightLists: true, bulletListMarker: "-", transformPastedText: true, breaks: false }),
];

type MitMarkdown = { markdown: { getMarkdown(): string } };

/** Der Text des Editors als Markdown, ohne Leerraum am Ende. */
export const markdownVon = (editor: Editor) =>
  (editor.storage as unknown as MitMarkdown).markdown.getMarkdown().replace(/\s+$/, "");
