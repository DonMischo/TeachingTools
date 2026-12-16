/** Karteikarten als Word-Datei: sechs Karten je A4-Seite, wie das PDF (2 × 3, Themenband in der Themenfarbe). */
import { baueDocx, lauf, type DocxBlock, type DocxLauf } from "@/lib/docx";
import { mathml, teile } from "./formel";
import { omml } from "./omml";
import { farbe, hex, seiten, themenFarben, type Kartensatz } from "./satz";

/** Text als Word-Läufe, Formeln als echte Word-Formeln; eine Formel in eigener Zeile bekommt Umbrüche. */
const mitFormeln: DocxLauf = (text, format) => teile(text).map((t, i, alle) => {
  if ("text" in t) return lauf(t.text, format);
  const m = mathml(t.tex, false);
  if (!m) return lauf(`$${t.tex}$`, format);
  const formel = omml(m, { ...format, farbe: format.farbe ?? "1A3060" });
  if (!t.block) return formel;
  const umbruch = "<w:r><w:br/></w:r>";
  return `${i > 0 ? umbruch : ""}${formel}${i < alle.length - 1 ? umbruch : ""}`;
}).join("");

export async function kartenDocx(satz: Kartensatz): Promise<Blob> {
  const farben = themenFarben(satz.karten);
  const bogen = seiten(satz.karten);
  let nr = 0;
  const bloecke: DocxBlock[] = bogen.map((karten, s) => ({
    art: "kartenraster" as const,
    lauf: mitFormeln,
    umbruch: s < bogen.length - 1,
    karten: karten.map(k => ({
      thema: `${k.icon ? k.icon + " " : ""}${k.thema}`,
      titel: k.titel,
      fakten: k.fakten,
      farbe: hex(farbe(farben, k)),
      fuss: `${satz.titel} · ${++nr} / ${satz.karten.length}`,
    })),
  }));
  return baueDocx(bloecke);
}
