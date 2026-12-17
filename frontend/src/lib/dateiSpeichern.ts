/**
 * Textdatei auf die Platte oder den USB-Stick. Kann der Browser den echten »Speichern unter«-Dialog
 * (Chrome/Edge, nur über https oder localhost), wählen die Lernenden Ordner und Namen selbst;
 * sonst landet die Datei wie jeder Download im Download-Ordner.
 */
type Schreiber = { write(d: string): Promise<void>; close(): Promise<void> };
type Wahl = (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) =>
  Promise<{ name: string; createWritable(): Promise<Schreiber> }>;

export type Gespeichert = { wie: "gewaehlt" | "download"; name: string } | null;

/** Aus einem Titel ein Dateiname, den Windows, Linux und macOS annehmen. */
export const dateiname = (titel: string, ersatz: string) =>
  titel.trim().replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "-").replace(/^\.+|\.+$/g, "").slice(0, 60) || ersatz;

/** null: abgebrochen. */
export async function speichereText(name: string, text: string, endung = ".md", mime = "text/markdown"): Promise<Gespeichert> {
  const waehle = (window as unknown as { showSaveFilePicker?: Wahl }).showSaveFilePicker;
  if (waehle) {
    try {
      const ziel = await waehle.call(window, { suggestedName: name + endung, types: [{ description: "Textdatei", accept: { [mime]: [endung] } }] });
      const s = await ziel.createWritable();
      await s.write(text);
      await s.close();
      return { wie: "gewaehlt", name: ziel.name };
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return null;
      // gesperrt (eingebettet, Schulrichtlinie): normaler Download
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name + endung;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { wie: "download", name: name + endung };
}
