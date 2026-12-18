/**
 * Die Datei der Schreibwerkstatt: eine ganz normale `.md`-Datei. Vorn steht ein Kopfblock
 * (Front Matter) mit Titel, Inhaltsverzeichnis und den Formatvorlagen, danach der Markdown-Text.
 * Wer die Datei in einem anderen Programm öffnet, sieht den Text; die Vorlagen fallen dort weg,
 * bleiben aber in der Datei stehen. Speichern → Öffnen → Speichern gibt dieselben Zeichen.
 */
import { bereinige, STANDARD_STILE, STIL_NAMEN, type Stile } from "./vorlagen";

export type Dokument = { titel: string; inhaltsverzeichnis: boolean; stile: Stile; text: string };

const BOM = new RegExp("^" + String.fromCharCode(0xfeff));

export const leeresDokument = (): Dokument => ({ titel: "", inhaltsverzeichnis: false, stile: STANDARD_STILE(), text: "" });

/** Leerraum am Ende fällt weg, Windows-Zeilenenden werden normal: so ist der Text eindeutig. */
export const normalText = (t: string) => t.replace(/\r\n?/g, "\n").replace(/\s+$/, "");

export function alsDatei(d: Dokument): string {
  const s = bereinige(d.stile);
  const kopf = [
    "---",
    `titel: ${JSON.stringify(d.titel.replace(/\s+/g, " ").trim())}`,
    `inhaltsverzeichnis: ${d.inhaltsverzeichnis ? "ja" : "nein"}`,
    "stile:",
    ...STIL_NAMEN.flatMap(({ id }) => [
      `  ${id}:`,
      `    schrift: ${s[id].schrift}`,
      `    groesse: ${s[id].groesse}`,
      `    farbe: ${s[id].farbe}`,
    ]),
    "---",
  ];
  return `${kopf.join("\n")}\n${normalText(d.text)}\n`;
}

/** Liest den Kopfblock; ohne einen (fremde Datei) ist alles Text und die Vorlagen sind Standard. */
export function ausDatei(roh: string): Dokument {
  const inhalt = roh.replace(BOM, "").replace(/\r\n?/g, "\n");
  const m = /^---\n([\s\S]*?\n)?---(?:\n|$)/.exec(inhalt);
  if (!m) return { ...leeresDokument(), text: normalText(inhalt) };

  const d = leeresDokument();
  const stile: Record<string, Record<string, string>> = {};
  let aktuell: string | null = null;
  let imStil = false;
  for (const zeile of (m[1] ?? "").split("\n")) {
    if (!zeile.trim()) continue;
    const einzug = zeile.length - zeile.trimStart().length;
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(zeile.trim());
    if (!kv) continue;
    const [, schluessel, wert] = kv;
    if (einzug === 0) {
      imStil = schluessel === "stile";
      aktuell = null;
      if (schluessel === "titel") d.titel = lies(wert);
      else if (schluessel === "inhaltsverzeichnis") d.inhaltsverzeichnis = wert === "ja";
    } else if (imStil && einzug === 2) {
      aktuell = schluessel;
      stile[aktuell] = {};
    } else if (imStil && aktuell && einzug === 4) {
      stile[aktuell][schluessel] = wert;
    }
  }
  d.stile = bereinige(stile);
  d.text = normalText(inhalt.slice(m[0].length));
  return d;
}

function lies(wert: string): string {
  if (wert.startsWith('"')) {
    try { const x = JSON.parse(wert); if (typeof x === "string") return x; } catch { /* roh übernehmen */ }
  }
  return wert;
}

/** Vorschlag für den Dateinamen: der Titel, sonst die erste Überschrift. */
export function titelVon(d: Dokument): string {
  if (d.titel.trim()) return d.titel.trim();
  const h = /^#{1,2}\s+(.+)$/m.exec(d.text);
  return h ? h[1].trim() : "";
}
