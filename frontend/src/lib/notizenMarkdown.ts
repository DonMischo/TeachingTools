/**
 * Notizen im Tafelorganizer: Markdown rein, sicheres HTML raus.
 * Tabellen, Listen, Aufgabenlisten (- [ ] / - [x]), Überschriften, fett,
 * kursiv, durchgestrichen, Code. Eigenes HTML im Text bleibt aus.
 */
import MarkdownIt from "markdown-it";

const md = new MarkdownIt({ html: false, linkify: true, breaks: true });

export function notizHtml(text: string): string {
  return md.render(text)
    .replace(/<li>\[ \] /g, '<li class="aufgabe">☐ ')
    .replace(/<li>\[[xX]\] /g, '<li class="aufgabe erledigt">☑ ')
    .replace(/<a href=/g, '<a target="_blank" rel="noopener noreferrer" href=');
}

/** Alte Notizen (Tiptap-HTML) grob in Markdown umsetzen, damit nichts verloren geht. */
export function htmlZuMarkdown(html: string): string {
  if (!html.trim().startsWith("<")) return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const inline = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? "";
    if (!(n instanceof Element)) return "";
    const innen = [...n.childNodes].map(inline).join("");
    switch (n.tagName) {
      case "STRONG": case "B": return `**${innen}**`;
      case "EM": case "I": return `*${innen}*`;
      case "S": case "DEL": return `~~${innen}~~`;
      case "CODE": return `\`${innen}\``;
      case "BR": return "\n";
      default: return innen;
    }
  };
  const block = (n: Element): string => {
    switch (n.tagName) {
      case "H1": return `# ${inline(n)}`;
      case "H2": return `## ${inline(n)}`;
      case "H3": return `### ${inline(n)}`;
      case "UL": return [...n.children].map(li => `- ${inline(li).trim()}`).join("\n");
      case "OL": return [...n.children].map((li, i) => `${i + 1}. ${inline(li).trim()}`).join("\n");
      case "BLOCKQUOTE": return `> ${inline(n).trim()}`;
      case "PRE": return "```\n" + (n.textContent ?? "") + "\n```";
      default: return inline(n);
    }
  };
  return [...doc.body.children].map(block).filter(s => s.trim() !== "").join("\n\n");
}

/** Markierung im Textfeld mit Zeichen umschließen (fett, kursiv …). */
export function umschliessen(text: string, von: number, bis: number, vor: string, nach = vor) {
  const mitte = text.slice(von, bis) || "Text";
  return {
    text: text.slice(0, von) + vor + mitte + nach + text.slice(bis),
    von: von + vor.length,
    bis: von + vor.length + mitte.length,
  };
}

/** Jede markierte Zeile mit einem Präfix beginnen (»- «, »1. «, »## «). */
export function zeilenPraefix(text: string, von: number, bis: number, praefix: string | ((i: number) => string)) {
  const anfang = text.lastIndexOf("\n", von - 1) + 1;
  const endeRoh = text.indexOf("\n", bis);
  const ende = endeRoh === -1 ? text.length : endeRoh;
  const zeilen = text.slice(anfang, ende).split("\n")
    .map((z, i) => (typeof praefix === "string" ? praefix : praefix(i)) + z);
  const neu = zeilen.join("\n");
  return { text: text.slice(0, anfang) + neu + text.slice(ende), von: anfang, bis: anfang + neu.length };
}

export const TABELLE = "\n| Spalte 1 | Spalte 2 | Spalte 3 |\n| --- | --- | --- |\n|  |  |  |\n|  |  |  |\n";
