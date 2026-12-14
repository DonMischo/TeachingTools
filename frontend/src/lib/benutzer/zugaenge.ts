/**
 * Frisch ausgegebene Zugangsdaten als Liste herunterladen (Kärtchen:
 * lib/benutzer/karten.ts). Die Passwörter stehen nur in diesem Moment im Klartext im Browser
 * (Anlegen, Zurücksetzen, Klasse anlegen) — danach nur noch über den Export
 * der Benutzerverwaltung.
 */

export type Zugang = {
  /** »Schüler:in«, »Lehrkraft«, »Admin« */
  typ?: string;
  name?: string;
  klasse?: string | null;
  username: string;
  /** null: Passwort wurde von Hand gesetzt und ist nicht bekannt */
  password: string | null;
};

/** Ein Feld für CSV mit Semikolon (so öffnet Excel die Datei in deutscher Einstellung direkt). */
function feld(wert: string): string {
  return /[";\r\n]/.test(wert) ? `"${wert.replace(/"/g, '""')}"` : wert;
}

/** CSV mit Kopfzeile. Spalten ohne Inhalt (z. B. Name bei anonymen Klassenkonten) fallen weg. */
export function zugangsCsv(zeilen: Zugang[]): string {
  const spalten: { kopf: string; wert: (z: Zugang) => string }[] = [
    { kopf: "Typ", wert: z => z.typ ?? "" },
    { kopf: "Name", wert: z => z.name ?? "" },
    { kopf: "Klasse", wert: z => z.klasse ?? "" },
    { kopf: "Benutzername", wert: z => z.username },
    { kopf: "Passwort", wert: z => z.password ?? "" },
  ];
  const genutzt = spalten.filter(s => s.kopf === "Benutzername" || s.kopf === "Passwort" || zeilen.some(z => s.wert(z)));
  const zeilenText = [genutzt.map(s => s.kopf), ...zeilen.map(z => genutzt.map(s => s.wert(z)))]
    .map(r => r.map(feld).join(";"));
  return zeilenText.join("\r\n") + "\r\n";
}

/** Text als Datei herunterladen — UTF-8 mit BOM, sonst zeigt Excel die Umlaute falsch. */
export function herunterladen(dateiname: string, text: string, typ = "text/csv;charset=utf-8") {
  const blob = new Blob(["﻿" + text], { type: typ });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = dateiname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Dateiname ohne Sonderzeichen, z. B. »zugaenge_5b.csv«. */
export function dateiname(basis: string, endung = "csv"): string {
  const sauber = basis.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
  return `${sauber || "zugaenge"}.${endung}`;
}
