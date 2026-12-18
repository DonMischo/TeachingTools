/**
 * Word und PDF aus dem Editor: Word entsteht aus dem Dokumentbaum (JSON des Editors) mit echten
 * Formatvorlagen (Überschrift 1–3, Zitat) aus den Einstellungen des Dokuments; PDF kommt über das
 * Druckfenster des Browsers (»Als PDF speichern«), wie im Schreibraum.
 */
import { baueDocx, esc, type DocxBlock } from "@/lib/docx";
import { gliederung } from "./gliederung";
import type { Dokument } from "./datei";
import { farbeHex, punkte, schriftDocx, stilCss, type Stile, type StilId } from "./vorlagen";

type Knoten = { type: string; attrs?: Record<string, unknown>; content?: Knoten[]; text?: string; marks?: { type: string }[] };

const hexOhne = (h: string) => h.replace("#", "").toUpperCase();

// ── styles.xml ───────────────────────────────────────────────────────────────

function rpr(stile: Stile, id: StilId, extra = "") {
  const s = stile[id];
  const pt = punkte(id, s.groesse) * 2;
  const f = schriftDocx(s.schrift);
  return `<w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/>${extra}<w:color w:val="${hexOhne(farbeHex(s.farbe))}"/><w:sz w:val="${pt}"/><w:szCs w:val="${pt}"/></w:rPr>`;
}

export function stilXml(stile: Stile): string {
  const einer = (id: string, name: string, basis: string | null, ppr: string, r: string, standard = false) =>
    `<w:style w:type="paragraph"${standard ? ' w:default="1"' : ""} w:styleId="${id}"><w:name w:val="${name}"/>${basis ? `<w:basedOn w:val="${basis}"/><w:next w:val="Normal"/>` : ""}<w:qFormat/>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${r}</w:style>`;
  const kopf = (n: 1 | 2 | 3, id: StilId, vor: number) =>
    einer(`Heading${n}`, `heading ${n}`, "Normal", `<w:keepNext/><w:spacing w:before="${vor}" w:after="80"/><w:outlineLvl w:val="${n - 1}"/>`, rpr(stile, id, "<w:b/>"));
  const fertig = [
    einer("Normal", "Normal", null, '<w:spacing w:before="0" w:after="120" w:line="300" w:lineRule="auto"/>', rpr(stile, "text"), true),
    kopf(1, "h1", 280), kopf(2, "h2", 220), kopf(3, "h3", 180),
    einer("Quote", "Quote", "Normal", '<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="9CA3AF"/></w:pBdr><w:ind w:left="454"/>', rpr(stile, "zitat", "<w:i/>")),
    einer("Title", "Title", "Heading1", '<w:spacing w:before="0" w:after="240"/>', ""),
    einer("TOCHeading", "TOC Heading", "Heading2", '<w:outlineLvl w:val="9"/>', ""),
    einer("TOC1", "toc 1", "Normal", '<w:spacing w:before="0" w:after="40"/>', ""),
    einer("TOC2", "toc 2", "Normal", '<w:spacing w:before="0" w:after="40"/><w:ind w:left="340"/>', ""),
  ];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${fertig.join("")}</w:styles>`;
}

// ── Dokumentbaum → WordprocessingML ──────────────────────────────────────────

function laeufe(k: Knoten, fett = false): string {
  return (k.content ?? []).map(c => {
    if (c.type === "hardBreak") return "<w:r><w:br/></w:r>";
    if (c.type !== "text") return "";
    const m = new Set((c.marks ?? []).map(x => x.type));
    const r = `${fett || m.has("bold") ? "<w:b/>" : ""}${m.has("italic") ? "<w:i/>" : ""}${m.has("strike") ? "<w:strike/>" : ""}`;
    return `<w:r>${r ? `<w:rPr>${r}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(c.text ?? "")}</w:t></w:r>`;
  }).join("");
}

const absatz = (inhalt: string, stil?: string, ppr = "") =>
  `<w:p>${stil || ppr ? `<w:pPr>${stil ? `<w:pStyle w:val="${stil}"/>` : ""}${ppr}</w:pPr>` : ""}${inhalt}</w:p>`;

const textVon = (k: Knoten): string => k.text ?? (k.content ?? []).map(textVon).join("");

function tabelle(k: Knoten): string {
  const rand = ["top", "left", "bottom", "right", "insideH", "insideV"]
    .map(r => `<w:${r} w:val="single" w:sz="4" w:space="0" w:color="9CA3AF"/>`).join("");
  const zeilen = (k.content ?? []).map(z => `<w:tr>${(z.content ?? []).map(zelle => {
    const kopf = zelle.type === "tableHeader";
    const inhalt = (zelle.content ?? []).map(p => {
      return absatz(laeufe(p, kopf), undefined, '<w:spacing w:before="20" w:after="20"/>');
    }).join("") || absatz("");
    return `<w:tc>${kopf ? '<w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/></w:tcPr>' : ""}${inhalt}</w:tc>`;
  }).join("")}</w:tr>`).join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${rand}</w:tblBorders></w:tblPr>${zeilen}</w:tbl>${absatz("")}`;
}

function liste(k: Knoten, geordnet: boolean, tiefe: number, aus: DocxBlock[]) {
  (k.content ?? []).forEach((punkt, i) => {
    const marke = geordnet ? `${(Number(k.attrs?.start) || 1) + i}. ` : "\u2022 ";
    let erster = true;
    for (const kind of punkt.content ?? []) {
      if (kind.type === "bulletList" || kind.type === "orderedList") { liste(kind, kind.type === "orderedList", tiefe + 1, aus); continue; }
      const links = 454 * (tiefe + 1);
      const ppr = `<w:spacing w:before="0" w:after="40"/><w:ind w:left="${links}" w:hanging="340"/>`;
      const vorn = erster ? `<w:r><w:t xml:space="preserve">${marke}</w:t></w:r>` : "";
      aus.push({ art: "xml", xml: absatz(vorn + laeufe(kind), undefined, ppr) });
      erster = false;
    }
  });
}

export type BildLader = (src: string) => Promise<{ bytes: Uint8Array; breite: number; hoehe: number; format: "png" | "jpeg" } | null>;

/** Data-URI → Bytes und Maße; nur im Browser (Image). */
export const ladeBild: BildLader = async src => {
  const m = /^data:image\/(png|jpeg|jpg);base64,(.*)$/i.exec(src);
  if (!m) return null;
  const roh = atob(m[2]);
  const bytes = Uint8Array.from(roh, c => c.charCodeAt(0));
  const img = new Image();
  try {
    await new Promise<void>((ok, fehl) => { img.onload = () => ok(); img.onerror = () => fehl(new Error("Bild")); img.src = src; });
  } catch { return null; }
  return { bytes, breite: img.naturalWidth, hoehe: img.naturalHeight, format: m[1].toLowerCase() === "png" ? "png" : "jpeg" };
};

export async function docxBloecke(json: Knoten, dok: Dokument, lade: BildLader = ladeBild): Promise<DocxBlock[]> {
  const aus: DocxBlock[] = [];
  const x = (xml: string) => aus.push({ art: "xml", xml });
  if (dok.titel.trim()) x(absatz(`<w:r><w:t xml:space="preserve">${esc(dok.titel.trim())}</w:t></w:r>`, "Title"));
  if (dok.inhaltsverzeichnis) {
    const g = gliederung(dok.text);
    if (g.length) {
      x(absatz('<w:r><w:t>Inhaltsverzeichnis</w:t></w:r>', "TOCHeading"));
      for (const p of g) x(absatz(`<w:r><w:t xml:space="preserve">${esc(`${p.nummer}  ${p.text}`)}</w:t></w:r>`, p.ebene === 1 ? "TOC1" : "TOC2"));
    }
  }
  for (const k of json.content ?? []) {
    switch (k.type) {
      case "paragraph": x(absatz(laeufe(k))); break;
      case "heading": x(absatz(laeufe(k), `Heading${Math.min(3, Math.max(1, Number(k.attrs?.level) || 1))}`)); break;
      case "blockquote": for (const p of k.content ?? []) x(absatz(laeufe(p), "Quote")); break;
      case "bulletList": liste(k, false, 0, aus); break;
      case "orderedList": liste(k, true, 0, aus); break;
      case "table": x(tabelle(k)); break;
      case "horizontalRule": x('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="9CA3AF"/></w:pBdr></w:pPr></w:p>'); break;
      case "image": {
        const b = await lade(String(k.attrs?.src ?? ""));
        if (b) aus.push({ art: "bild", png: b.bytes, breite: b.breite, hoehe: b.hoehe, format: b.format });
        break;
      }
    }
  }
  return aus;
}

export async function alsWord(json: Knoten, dok: Dokument, lade?: BildLader): Promise<Blob> {
  return baueDocx(await docxBloecke(json, dok, lade), { stile: stilXml(dok.stile) });
}

// ── Druckseite (PDF) ─────────────────────────────────────────────────────────

export function druckHtml(html: string, dok: Dokument): string {
  const g = dok.inhaltsverzeichnis ? gliederung(dok.text) : [];
  const verz = g.length
    ? `<div class="verz"><h2>Inhaltsverzeichnis</h2>${g.map(p => `<p class="e${p.ebene}">${esc(p.nummer)}&nbsp; ${esc(p.text)}</p>`).join("")}</div>`
    : "";
  const titel = dok.titel.trim();
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(titel || "Dokument")}</title><style>
${stilCss(dok.stile, ".blatt")}
body{margin:0;background:#fff}.blatt{max-width:760px;margin:30px auto;padding:0 20px}
.blatt img{max-width:100%}.blatt table{border-collapse:collapse;width:100%}.blatt td,.blatt th{border:1px solid #9ca3af;padding:4px 8px;text-align:left}.blatt th{background:#f3f4f6}
.blatt hr{border:0;border-top:1px solid #9ca3af}
.verz p{margin:2px 0}.verz .e2{margin-left:1.6em}
.blatt h1.dokt{font-size:${punkte("h1", dok.stile.h1.groesse) * 1.2}pt}
@media print{@page{margin:20mm}.blatt{margin:0;max-width:none;padding:0}}
</style></head><body><div class="blatt">${titel ? `<h1 class="dokt">${esc(titel)}</h1>` : ""}${verz}${html}</div></body></html>`;
}

export function alsPdfDrucken(html: string, dok: Dokument): boolean {
  const fenster = window.open("", "_blank");
  if (!fenster) return false;
  fenster.document.write(druckHtml(html, dok));
  fenster.document.close();
  fenster.focus();
  setTimeout(() => fenster.print(), 300);
  return true;
}
