/**
 * Dateien für die KI vorbereiten: Fotos und Scans werden verkleinert, PDF-Seiten zu
 * Bildern gezeichnet. So geht jedes Bildmodell damit um (kein Modell der kostenlosen
 * Liste nimmt PDFs direkt), und die Anfrage bleibt klein genug für die Grenze am Server.
 */

const LANGE_KANTE = 1600;
const QUALITAET = 0.82;

function zuJpeg(quelle: CanvasImageSource, breite: number, hoehe: number): string {
  const faktor = Math.min(1, LANGE_KANTE / Math.max(breite, hoehe));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(breite * faktor));
  c.height = Math.max(1, Math.round(hoehe * faktor));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Bild konnte nicht verarbeitet werden.");
  ctx.fillStyle = "#fff";           // Transparenz würde sonst schwarz
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(quelle, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", QUALITAET);
}

export async function bildZuDataUrl(datei: File): Promise<string> {
  const bmp = await createImageBitmap(datei);
  try {
    return zuJpeg(bmp, bmp.width, bmp.height);
  } finally {
    bmp.close();
  }
}

let pdfjs: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | null = null;
function ladePdfjs() {
  pdfjs ??= import("pdfjs-dist/legacy/build/pdf.mjs").then(lib => {
    lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
    return lib;
  });
  return pdfjs;
}

/** Die ersten `max` Seiten einer PDF als JPEG-Daten-URLs. `gesamt` meldet, wie viele es sind. */
export async function pdfSeiten(datei: File, max: number): Promise<{ seiten: string[]; gesamt: number }> {
  const lib = await ladePdfjs();
  const doc = await lib.getDocument({ data: await datei.arrayBuffer() }).promise;
  try {
    const seiten: string[] = [];
    for (let nr = 1; nr <= Math.min(doc.numPages, max); nr++) {
      const seite = await doc.getPage(nr);
      const vp1 = seite.getViewport({ scale: 1 });
      const scale = LANGE_KANTE / Math.max(vp1.width, vp1.height);
      const vp = seite.getViewport({ scale });
      const c = document.createElement("canvas");
      c.width = Math.round(vp.width);
      c.height = Math.round(vp.height);
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("PDF konnte nicht gezeichnet werden.");
      await seite.render({ canvasContext: ctx, viewport: vp }).promise;
      seiten.push(zuJpeg(c, c.width, c.height));
    }
    return { seiten, gesamt: doc.numPages };
  } finally {
    await doc.destroy();
  }
}

/** PDFs, die unverändert an ein Modell gehen, dürfen höchstens so groß sein (Base64 wächst um ein Drittel). */
export const PDF_MAX_BYTES = 6_000_000;

/** Eine Datei unverändert als Daten-URL (Base64). */
export function dateiAlsDataUrl(datei: File): Promise<string> {
  return new Promise((ok, fehler) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fehler(new Error("Die Datei konnte nicht gelesen werden."));
    r.readAsDataURL(datei);
  });
}

/** Die Fehlermeldung aus einer Antwort des Servers (apiFetch wirft den Rohtext). */
export function kiFehlertext(e: unknown): string {
  const roh = e instanceof Error ? e.message : String(e);
  try {
    const d = JSON.parse(roh)?.detail;
    if (typeof d === "string") return d;
    if (d && typeof d.meldung === "string") return d.meldung;
  } catch { /* kein JSON */ }
  return roh || "Unbekannter Fehler.";
}
