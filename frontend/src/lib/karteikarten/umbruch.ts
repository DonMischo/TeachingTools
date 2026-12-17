/**
 * Zeilenumbruch im PDF für Text mit Formeln: Wörter bleiben echter Text, Formeln sind Bilder.
 * Was ohne Leerzeichen zusammensteht (»($x$).«), wird nicht getrennt.
 */
import { pdf } from "@/components/bilder/bilderPdf";
import { teile } from "./formel";
import type { FormelBild } from "./formelBild";

type Doc = import("jspdf").jsPDF;

export type Stueck = { x: number; b: number } & ({ text: string } | { bild: FormelBild; em: number });
/** `davor`/`danach`: zusätzlicher Platz (mm) für hohe Formeln, wie Brüche. */
export type Zeile = { stuecke: Stueck[]; breite: number; davor: number; danach: number; mitte: boolean };

export const formelSchluessel = (tex: string, block: boolean) => `${block ? 1 : 0}${tex}`;

const MM = 0.3528; // mm je pt

/** Schriftart und -größe müssen am `doc` schon eingestellt sein. */
export function umbrechen(doc: Doc, s: string, breite: number, pt: number, bilder: Map<string, FormelBild>): Zeile[] {
  const em = pt * MM;
  const leer = doc.getTextWidth(" ");
  const zeilen: Zeile[] = [];
  let zeile: Zeile = { stuecke: [], breite: 0, davor: 0, danach: 0, mitte: false };
  let wort: Stueck[] = []; // zusammenhängende Stücke, x relativ zum Wortanfang
  let wortBreite = 0;

  const neu = () => {
    if (zeile.stuecke.length) zeilen.push(zeile);
    zeile = { stuecke: [], breite: 0, davor: 0, danach: 0, mitte: false };
  };
  const setzen = () => {
    if (!wort.length) return;
    const abstand = zeile.stuecke.length ? leer : 0;
    if (zeile.stuecke.length && zeile.breite + abstand + wortBreite > breite) neu();
    const x = zeile.breite + (zeile.stuecke.length ? leer : 0);
    for (const st of wort) {
      zeile.stuecke.push({ ...st, x: x + st.x });
      if ("bild" in st) {
        zeile.davor = Math.max(zeile.davor, (st.bild.oben - 1.1) * st.em);
        zeile.danach = Math.max(zeile.danach, (st.bild.unten - 0.45) * st.em);
      }
    }
    zeile.breite = x + wortBreite;
    wort = []; wortBreite = 0;
  };
  const anhaengen = (st: Stueck) => { wort.push(st); wortBreite += st.b; };
  const worte = (t: string) => {
    for (const teil of t.split(/(\s+)/)) {
      if (!teil) continue;
      if (/^\s+$/.test(teil)) { setzen(); continue; }
      const w = pdf(teil);
      if (!w) continue;
      const b = doc.getTextWidth(w);
      if (b <= breite) { anhaengen({ x: wortBreite, b, text: w }); continue; }
      setzen();
      for (const stueck of doc.splitTextToSize(w, breite) as string[]) {
        anhaengen({ x: 0, b: doc.getTextWidth(stueck), text: stueck });
        setzen();
      }
    }
  };

  for (const t of teile(s)) {
    if ("text" in t) { worte(t.text); continue; }
    const bild = bilder.get(formelSchluessel(t.tex, t.block));
    if (!bild) { worte(`$${t.tex}$`); continue; } // ohne Bild bleibt der Quelltext
    const gross = Math.min(em, breite / bild.breite); // zu breite Formeln verkleinern
    const stueck = { bild, em: gross, b: bild.breite * gross };
    if (t.block) {
      setzen(); neu();
      anhaengen({ ...stueck, x: 0 }); setzen();
      zeile.mitte = true; neu();
    } else anhaengen({ ...stueck, x: wortBreite });
  }
  setzen(); neu();
  return zeilen;
}

/** Zeichnet eine Zeile mit der Grundlinie bei `y`; `x` ist der linke Rand. */
export function zeileZeichnen(doc: Doc, z: Zeile, x: number, y: number) {
  for (const s of z.stuecke) {
    if ("text" in s) doc.text(s.text, x + s.x, y);
    else doc.addImage(s.bild.png, "PNG", x + s.x, y - s.bild.oben * s.em, s.b, (s.bild.oben + s.bild.unten) * s.em, undefined, "FAST");
  }
}
