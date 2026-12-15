/** Karteikarten als Word-Datei: sechs Karten je A4-Seite, wie das PDF (2 × 3, Themenband in der Themenfarbe). */
import { baueDocx, type DocxBlock } from "@/lib/docx";
import { farbe, hex, seiten, themenFarben, type Kartensatz } from "./satz";

export async function kartenDocx(satz: Kartensatz): Promise<Blob> {
  const farben = themenFarben(satz.karten);
  const bogen = seiten(satz.karten);
  let nr = 0;
  const bloecke: DocxBlock[] = bogen.map((karten, s) => ({
    art: "kartenraster" as const,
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
