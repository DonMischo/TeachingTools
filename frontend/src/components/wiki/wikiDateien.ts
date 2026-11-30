/**
 * Wiki-Dateien lesen und schreiben: .md wird zu einer Seite (Titel aus der
 * ersten »# «-Überschrift, sonst aus dem Dateinamen), .json folgt der Vorlage
 * ({ seiten: [{ titel, kategorie, inhalt }] }, auch eine einzelne Seite oder
 * ein Array davon).
 */
import type { WikiSeiteIn, WikiVorlage } from "@/lib/api";

export function seiteAusMarkdown(text: string, dateiname: string): WikiSeiteIn {
  const h1 = /^#\s+(.+)$/m.exec(text);
  const titel = (h1?.[1] ?? dateiname.replace(/\.(md|markdown|txt)$/i, "")).trim() || "Ohne Titel";
  return { titel, kategorie: "", inhalt: text.replace(/\r\n?/g, "\n") };
}

function alsSeite(x: unknown): WikiSeiteIn {
  if (!x || typeof x !== "object") throw new Error("Eintrag ist kein Objekt");
  const o = x as Record<string, unknown>;
  if (typeof o.titel !== "string" || !o.titel.trim()) throw new Error("»titel« fehlt");
  return {
    titel: o.titel,
    kategorie: typeof o.kategorie === "string" ? o.kategorie : "",
    inhalt: typeof o.inhalt === "string" ? o.inhalt : "",
  };
}

export function seitenAusJson(text: string): WikiSeiteIn[] {
  const daten: unknown = JSON.parse(text);
  const liste = Array.isArray(daten) ? daten
    : daten && typeof daten === "object" && Array.isArray((daten as WikiVorlage).seiten) ? (daten as WikiVorlage).seiten
    : [daten];
  return liste.map(alsSeite);
}

export async function seitenAusDateien(dateien: File[]): Promise<WikiSeiteIn[]> {
  const seiten: WikiSeiteIn[] = [];
  for (const d of dateien) {
    const text = await d.text();
    if (/\.json$/i.test(d.name)) seiten.push(...seitenAusJson(text));
    else seiten.push(seiteAusMarkdown(text, d.name));
  }
  return seiten;
}

export function dateiSpeichern(inhalt: string, name: string, typ: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([inhalt], { type: typ }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
