/**
 * Bilder im Text: Sie stehen als Data-URI in der `.md`-Datei, damit die Datei allein vollständig ist (auch
 * auf dem USB-Stick). Deshalb werden sie beim Einfügen verkleinert. Im Markdown-Schalter stehen statt der
 * langen Zeichenkette kurze Platzhalter (`bild:1`), die beim Zurückschalten wieder ersetzt werden.
 */
export const MAX_BREITE = 800;
export const MAX_BYTES = 250_000;
export const MAX_BILDER = 6;

export function passeGroesse(breite: number, hoehe: number, max = MAX_BREITE) {
  if (breite <= max) return { breite, hoehe };
  return { breite: max, hoehe: Math.max(1, Math.round((hoehe * max) / breite)) };
}

/** Größe der Bilddaten in Byte (grob, aus der Länge der base64-Zeichen). */
export const bytesVon = (src: string) => Math.floor(((src.length - src.indexOf(",") - 1) * 3) / 4);

const DATEN = /\]\((data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+)\)/gi;
const PLATZ = /\]\(bild:(\d+)\)/g;

/** Ersetzt jede Data-URI durch `bild:N` (N ab 1) und gibt die Bilder in der Reihenfolge zurück. */
export function kuerzeBilder(text: string): { text: string; bilder: string[] } {
  const bilder: string[] = [];
  const kurz = text.replace(DATEN, (_, src: string) => `](bild:${bilder.push(src)})`);
  return { text: kurz, bilder };
}

/** Gegenstück zu `kuerzeBilder`; unbekannte Platzhalter bleiben stehen. */
export const holeBilder = (text: string, bilder: string[]) =>
  text.replace(PLATZ, (m, n: string) => (bilder[Number(n) - 1] ? `](${bilder[Number(n) - 1]})` : m));

export const zaehleBilder = (text: string) => (text.match(DATEN) ?? []).length;

export type BildErgebnis = { src: string; alt: string } | { fehler: string };

/** Datei → kleines JPEG als Data-URI. Nur im Browser. */
export async function bildKlein(datei: File): Promise<BildErgebnis> {
  if (!datei.type.startsWith("image/")) return { fehler: `»${datei.name}« ist kein Bild.` };
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image();
    await new Promise<void>((ok, fehl) => { img.onload = () => ok(); img.onerror = () => fehl(new Error("laden")); img.src = url; });
    for (const [max, q] of [[MAX_BREITE, 0.82], [600, 0.7], [420, 0.6]] as const) {
      const { breite, hoehe } = passeGroesse(img.naturalWidth || 1, img.naturalHeight || 1, max);
      const c = document.createElement("canvas");
      c.width = breite; c.height = hoehe;
      const ctx = c.getContext("2d");
      if (!ctx) return { fehler: "Dein Browser kann das Bild nicht verkleinern." };
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, breite, hoehe);
      ctx.drawImage(img, 0, 0, breite, hoehe);
      const src = c.toDataURL("image/jpeg", q);
      if (bytesVon(src) <= MAX_BYTES) return { src, alt: datei.name.replace(/\.[^.]+$/, "").replace(/[\[\]()]/g, "").slice(0, 80) };
    }
    return { fehler: `»${datei.name}« ist zu groß. Nimm ein kleineres Bild.` };
  } catch {
    return { fehler: `»${datei.name}« ließ sich nicht öffnen.` };
  } finally {
    URL.revokeObjectURL(url);
  }
}
