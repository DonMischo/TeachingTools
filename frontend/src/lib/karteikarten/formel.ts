/**
 * LaTeX-Formeln auf Karteikarten: `$…$` im Satz, `$$…$$` in eigener Zeile, `\$` ist ein Dollarzeichen.
 * Hier liegt nur das Zerlegen und das Setzen als MathML (Browser setzen das ohne KaTeX-Schriften,
 * deshalb läuft es auch in der Lern-HTML-Datei ohne Netz).
 */
import katex from "katex";

export type Teil = { text: string } | { tex: string; block: boolean };

/** Wie in Markdown: nach dem ersten und vor dem letzten `$` kein Leerzeichen, danach keine Ziffer,
 *  damit »5 $ oder 10 $« Text bleibt. */
const FORMEL = /\\\$|\$\$([^$]+?)\$\$|\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)/g;

export function teile(s: string): Teil[] {
  const aus: Teil[] = [];
  let text = "", ab = 0;
  const schieben = () => { if (text) aus.push({ text }); text = ""; };
  for (const m of s.matchAll(FORMEL)) {
    text += s.slice(ab, m.index);
    ab = m.index + m[0].length;
    if (m[1] === undefined && m[2] === undefined) { text += "$"; continue; }
    schieben();
    aus.push({ tex: m[1] ?? m[2], block: m[1] !== undefined });
  }
  text += s.slice(ab);
  schieben();
  return aus;
}

export const hatFormel = (s: string) => teile(s).some(t => "tex" in t);
/** Text ohne Formeln, aber mit `\$` aufgelöst. */
export const ohneEscape = (s: string) => s.replace(/\\\$/g, "$");

// Browser kennen mathvariant="double-struck" nicht mehr, deshalb die Zeichen selbst.
const DOPPELT: Record<string, string> = { C: "ℂ", H: "ℍ", N: "ℕ", P: "ℙ", Q: "ℚ", R: "ℝ", Z: "ℤ" };

/** Das `<math>`-Element zu einem LaTeX-Ausdruck; null, wenn KaTeX ihn nicht lesen kann. */
export function mathml(tex: string, block: boolean): string | null {
  const html = katex.renderToString(tex, { output: "mathml", displayMode: block, throwOnError: false, strict: false });
  const m = html.match(/<math[\s\S]*<\/math>/);
  if (!m) return null;
  return m[0]
    .replace(/<annotation[\s\S]*?<\/annotation>/g, "")
    .replace(/<mi mathvariant="double-struck">([CHNPQRZ])<\/mi>/g, (_, c: string) => `<mi mathvariant="normal">${DOPPELT[c]}</mi>`);
}

// Ohne Schriftangabe nehmen manche Browser keine Mathe-Schrift, dann wachsen Klammern und Wurzeln nicht.
const SCHRIFT = "font-family:'Cambria Math','STIX Two Math','Latin Modern Math',math";

/** Wie `mathml`, für die Anzeige im Browser: Mathe-Schrift, der Strich von \overline (Browser strecken
 *  ihn nicht, deshalb als Rahmenlinie) und der Abstand nach Funktionsnamen (sin x). */
export function mathmlAnzeige(tex: string, block: boolean): string | null {
  return mathml(tex, block)
    ?.replace("<math ", `<math style="${SCHRIFT}" `)
    .replace(/<(mover|munder) accent(?:under)?="true">((?:(?!<mover|<munder)[\s\S])*?)<mo stretchy="true">‾<\/mo><\/\1>/g,
      (_, art: string, inhalt: string) => `<mrow style="border-${art === "mover" ? "top" : "bottom"}:0.065em solid;padding:0.05em 0">${inhalt}</mrow>`)
    .replace(/<mo>\u2061<\/mo>(?!<mo[^>]*>\(|<mrow><mo fence="true")/g, '<mo>\u2061</mo><mspace width="0.167em"></mspace>') ?? null;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Kartentext als HTML: alles maskiert, nur die Formeln als MathML. Fehlerhafte bleiben Quelltext. */
export function alsHtml(s: string): string {
  return teile(s).map(t => ("text" in t ? esc(t.text) : mathmlAnzeige(t.tex, t.block) ?? esc(`$${t.tex}$`))).join("");
}
