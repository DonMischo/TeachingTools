/**
 * MathML (von KaTeX) → Word-Formel (OMML). So stehen Formeln im Word-Export als echte,
 * bearbeitbare Formeln. Unbekannte Elemente geben einfach ihren Inhalt weiter.
 */
export type OmmlFormat = { fett?: boolean; groesse?: number; farbe?: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const val = (name: string, v: string) => `<m:${name} m:val="${esc(v)}"/>`;

export function omml(mathml: string, format: OmmlFormat = {}): string {
  const wurzel = new DOMParser().parseFromString(mathml, "application/xml").documentElement;
  const wrpr = `<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/>${format.fett ? "<w:b/>" : ""}`
    + `${format.farbe ? `<w:color w:val="${format.farbe}"/>` : ""}`
    + `${format.groesse ? `<w:sz w:val="${format.groesse}"/><w:szCs w:val="${format.groesse}"/>` : ""}</w:rPr>`;

  const lauf = (text: string, mrpr = "") => {
    // Nach Funktionsnamen (sin x) ein schmaler Abstand, die übrigen unsichtbaren Operatoren entfallen.
    const t = text.replace(/\u2061/g, "\u2009").replace(/[\u2062-\u2064\u200b]/g, "");
    return t ? `<m:r>${mrpr ? `<m:rPr>${mrpr}</m:rPr>` : ""}${wrpr}<m:t xml:space="preserve">${esc(t)}</m:t></m:r>` : "";
  };
  const kinder = (e: Element) => Array.from(e.children);
  const alle = (es: Element[]): string => es.map(wandle).join("");
  const teil = (name: string, e: Element | undefined) => `<m:${name}>${e ? wandle(e) : ""}</m:${name}>`;
  const istZaun = (e: Element | undefined) => e?.localName === "mo" && e.getAttribute("fence") === "true";

  function wandle(e: Element): string {
    const k = kinder(e), text = e.textContent ?? "";
    switch (e.localName) {
      case "annotation": case "mphantom": return "";
      // Einzelne Buchstaben setzt Word kursiv, alles andere aufrecht.
      case "mi": return lauf(text, e.getAttribute("mathvariant") === "normal" || [...text].length > 1 ? val("sty", "p") : "");
      case "mn": return lauf(text);
      // Kein Abstand zwischen Funktionsname und Klammer: sin(x).
      case "mo": return text === "\u2061" && e.nextElementSibling?.textContent?.startsWith("(") ? "" : lauf(text);
      case "mtext": return lauf(text, "<m:nor/>");
      case "mspace": return parseFloat(e.getAttribute("width") ?? "0") > 0 ? lauf("\u2009") : "";
      case "mfrac":
        return `<m:f>${e.getAttribute("linethickness")?.startsWith("0") ? `<m:fPr>${val("type", "noBar")}</m:fPr>` : ""}${teil("num", k[0])}${teil("den", k[1])}</m:f>`;
      case "msqrt": return `<m:rad><m:radPr>${val("degHide", "1")}</m:radPr><m:deg/><m:e>${alle(k)}</m:e></m:rad>`;
      case "mroot": return `<m:rad>${teil("deg", k[1])}${teil("e", k[0])}</m:rad>`;
      case "msup": return `<m:sSup>${teil("e", k[0])}${teil("sup", k[1])}</m:sSup>`;
      case "msub": return `<m:sSub>${teil("e", k[0])}${teil("sub", k[1])}</m:sSub>`;
      case "msubsup": return `<m:sSubSup>${teil("e", k[0])}${teil("sub", k[1])}${teil("sup", k[2])}</m:sSubSup>`;
      case "munder":
        if (e.getAttribute("accentunder") === "true") return `<m:bar><m:barPr>${val("pos", "bot")}</m:barPr>${teil("e", k[0])}</m:bar>`;
        return `<m:limLow>${teil("e", k[0])}${teil("lim", k[1])}</m:limLow>`;
      case "mover": {
        if (e.getAttribute("accent") !== "true") return `<m:limUpp>${teil("e", k[0])}${teil("lim", k[1])}</m:limUpp>`;
        const z = k[1]?.textContent ?? "";
        if (z === "‾" || z === "¯") return `<m:bar><m:barPr>${val("pos", "top")}</m:barPr>${teil("e", k[0])}</m:bar>`;
        const zeichen = ({ "^": "\u0302", "~": "\u0303", "˙": "\u0307", "→": "\u20d7" } as Record<string, string>)[z] ?? z;
        return `<m:acc><m:accPr>${val("chr", zeichen)}</m:accPr>${teil("e", k[0])}</m:acc>`;
      }
      case "munderover":
        return `<m:limUpp><m:e><m:limLow>${teil("e", k[0])}${teil("lim", k[1])}</m:limLow></m:e>${teil("lim", k[2])}</m:limUpp>`;
      case "mtable":
        return `<m:m>${k.map(zeile => `<m:mr>${kinder(zeile).map(z => `<m:e>${alle(kinder(z))}</m:e>`).join("")}</m:mr>`).join("")}</m:m>`;
      case "mrow":
        // \left … \right: Klammern, die mit dem Inhalt wachsen.
        if (k.length >= 2 && istZaun(k[0]) && istZaun(k[k.length - 1])) {
          return `<m:d><m:dPr>${val("begChr", k[0].textContent ?? "")}${val("endChr", k[k.length - 1].textContent ?? "")}</m:dPr><m:e>${alle(k.slice(1, -1))}</m:e></m:d>`;
        }
        return alle(k);
      default: return k.length ? alle(k) : lauf(text);
    }
  }

  return `<m:oMath>${wandle(wurzel)}</m:oMath>`;
}
