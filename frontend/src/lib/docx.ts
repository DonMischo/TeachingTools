/**
 * Kleinster Word-Export ohne eigene Bibliothek: ein .docx ist ein ZIP mit
 * ein paar XML-Dateien. Kann Überschriften, Absätze (fett/klein/grau),
 * Schreiblinien, Bilder (PNG), Tabellen und Seitenumbrüche — genug für
 * Arbeitsblätter und Auswertungen.
 */
export type DocxBlock =
  | { art: "titel" | "ueberschrift"; text: string }
  | { art: "text"; text: string; fett?: boolean; klein?: boolean; grau?: boolean; mono?: boolean }
  | { art: "linie"; text: string }
  | { art: "bild"; png: Uint8Array; breite: number; hoehe: number; format?: "png" | "jpeg" }
  /** Fertiger Block aus WordprocessingML (Absätze, Tabellen), z. B. mit eigenen Formatvorlagen. */
  | { art: "xml"; xml: string }
  | { art: "tabelle"; kopf: string[]; zeilen: string[][] }
  | { art: "umbruch" }
  | { art: "kartenraster"; karten: DocxKarte[]; umbruch?: boolean; lauf?: DocxLauf };

export type DocxFormat = { fett?: boolean; groesse?: number; grau?: boolean; mono?: boolean; weiss?: boolean; farbe?: string };
/** Eigener Satz für Kartentexte (Überschrift, Fakten), z. B. mit Formeln; liefert den Inhalt eines Absatzes. */
export type DocxLauf = (text: string, format: DocxFormat) => string;

/** Eine Karteikarte im Raster: Themenband in `farbe` (Hex ohne #), Überschrift, Fakten als Liste. */
export type DocxKarte = { thema: string; titel: string; fakten: string[]; farbe: string; fuss?: string };

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function lauf(text: string, f: DocxFormat = {}) {
  const rpr = [
    f.mono ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>' : "",
    f.fett ? "<w:b/>" : "",
    f.grau ? '<w:color w:val="666666"/>' : "",
    f.weiss ? '<w:color w:val="FFFFFF"/>' : "",
    f.farbe ? `<w:color w:val="${f.farbe}"/>` : "",
    f.groesse ? `<w:sz w:val="${f.groesse}"/><w:szCs w:val="${f.groesse}"/>` : "",
  ].join("");
  return `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
}
const absatz = (inhalt: string, nach = 120, vor = 0) => `<w:p><w:pPr><w:spacing w:before="${vor}" w:after="${nach}"/></w:pPr>${inhalt}</w:p>`;

function tabelleXml(kopf: string[], zeilen: string[][]) {
  const rand = ["top", "left", "bottom", "right", "insideH", "insideV"]
    .map(r => `<w:${r} w:val="single" w:sz="4" w:space="0" w:color="BBBBBB"/>`).join("");
  const zelle = (t: string, fett = false) =>
    `<w:tc><w:p><w:pPr><w:spacing w:before="20" w:after="20"/></w:pPr>${lauf(t, { fett, groesse: 18 })}</w:p></w:tc>`;
  const zeile = (z: string[], fett = false) => `<w:tr>${z.map(t => zelle(t, fett)).join("")}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${rand}</w:tblBorders></w:tblPr>`
    + `${zeile(kopf, true)}${zeilen.map(z => zeile(z)).join("")}</w:tbl>${absatz("", 120)}`;
}

/** 2 Spalten × 3 Zeilen feste Karten (A4, 2-cm-Rand: 17 × 8,2 cm je Zeile). Leere Felder bleiben leer. */
function kartenrasterXml(karten: DocxKarte[], umbruch: boolean, satz: DocxLauf = lauf) {
  const spalte = 4819, hoehe = 4649; // Twips: 8,5 cm breit, 8,2 cm hoch
  const zelle = (k?: DocxKarte) => {
    const rand = k ? ["top", "left", "bottom", "right"].map(r => `<w:${r} w:val="single" w:sz="8" w:space="0" w:color="${k.farbe}"/>`).join("") : "";
    const inhalt = k
      ? `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="${k.farbe}"/><w:spacing w:before="0" w:after="120"/></w:pPr>${lauf(` ${k.thema.toUpperCase()}`, { fett: true, groesse: 18, weiss: true })}</w:p>`
        + (k.titel ? absatz(satz(k.titel, { fett: true, groesse: 26 }), 100) : "")
        + k.fakten.map(f => `<w:p><w:pPr><w:spacing w:before="0" w:after="60"/><w:ind w:left="284" w:hanging="284"/></w:pPr>${lauf("•  ", { fett: true, farbe: k.farbe })}${satz(f, { groesse: 21 })}</w:p>`).join("")
        + (k.fuss ? absatz(lauf(k.fuss, { grau: true, groesse: 14 }), 0, 60) : "")
      : absatz("", 0);
    return `<w:tc><w:tcPr><w:tcW w:w="${spalte}" w:type="dxa"/><w:tcBorders>${rand}</w:tcBorders><w:tcMar><w:left w:w="140" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tcMar></w:tcPr>${inhalt}</w:tc>`;
  };
  const zeilen: string[] = [];
  for (let i = 0; i < 6; i += 2) {
    zeilen.push(`<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${hoehe}" w:hRule="exact"/></w:trPr>${zelle(karten[i])}${zelle(karten[i + 1])}</w:tr>`);
  }
  return `<w:tbl><w:tblPr><w:tblW w:w="${spalte * 2}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${spalte}"/><w:gridCol w:w="${spalte}"/></w:tblGrid>${zeilen.join("")}</w:tbl>`
    + `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr>${umbruch ? '<w:r><w:br w:type="page"/></w:r>' : ""}</w:p>`;
}

const EMU = 9525; // pro Pixel bei 96 dpi
function bildXml(id: number, rel: string, breite: number, hoehe: number) {
  // höchstens 16 cm breit
  const max = 6048000, cx = Math.min(max, breite * EMU), cy = Math.round((cx / (breite * EMU)) * hoehe * EMU);
  return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">
<wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Bild ${id}"/>
<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="bild${id}.png"/><pic:cNvPicPr/></pic:nvPicPr>
<pic:blipFill><a:blip r:embed="${rel}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>
</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

/** `stile`: Inhalt von word/styles.xml (ganze Datei), wenn Absätze eigene Formatvorlagen benutzen. */
export async function baueDocx(bloecke: DocxBlock[], opt: { stile?: string } = {}): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const bilder: { rel: string; datei: string; png: Uint8Array; jpeg: boolean }[] = [];
  const koerper = bloecke.map(b => {
    switch (b.art) {
      case "titel": return absatz(lauf(b.text, { fett: true, groesse: 36 }), 200);
      case "ueberschrift": return absatz(lauf(b.text, { fett: true, groesse: 28 }), 80, 240);
      case "text": return absatz(lauf(b.text, { fett: b.fett, grau: b.grau, mono: b.mono, groesse: b.klein ? 18 : undefined }));
      case "linie": return absatz(lauf(`${b.text} ________________________`), 160, 80);
      case "tabelle": return tabelleXml(b.kopf, b.zeilen);
      case "kartenraster": return kartenrasterXml(b.karten, !!b.umbruch, b.lauf);
      case "xml": return b.xml;
      case "umbruch": return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      case "bild": {
        const n = bilder.length + 1, rel = `rIdBild${n}`;
        const jpeg = b.format === "jpeg";
        bilder.push({ rel, datei: `bild${n}.${jpeg ? "jpeg" : "png"}`, png: b.png, jpeg });
        return bildXml(n, rel, b.breite, b.hoehe);
      }
    }
  }).join("\n");

  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Default Extension="jpeg" ContentType="image/jpeg"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>${opt.stile ? `
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` : ""}
</Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);
  zip.file("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${opt.stile ? `
<Relationship Id="rIdStile" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` : ""}
${bilder.map(b => `<Relationship Id="${b.rel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${b.datei}"/>`).join("\n")}
</Relationships>`);
  for (const b of bilder) zip.file(`word/media/${b.datei}`, b.png);
  if (opt.stile) zip.file("word/styles.xml", opt.stile);
  zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
 xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
 xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
 xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">
<w:body>
${koerper}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>
</w:body>
</w:document>`);
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

/** SVG-Quelltext → PNG (doppelte Auflösung, weißer Hintergrund). Nur im Browser. */
export async function svgZuPng(svg: string, breite: number, hoehe: number): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, fehl) => { img.onload = () => ok(); img.onerror = () => fehl(new Error("SVG ließ sich nicht laden")); img.src = url; });
    const c = document.createElement("canvas");
    c.width = breite * 2; c.height = hoehe * 2;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob>((ok, fehl) => c.toBlob(b => (b ? ok(b) : fehl(new Error("PNG fehlgeschlagen"))), "image/png"));
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function herunterladen(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
