/**
 * Schülerkarten: ein Kärtchen je Person mit Kopf (Name, Klasse) und frei
 * gewählten Feldern darunter. Dieselbe Karte druckt die Seite »Schülerkarten«
 * (Admin, alle Felder aus der Datenbank) und »Kärtchen drucken« bei frisch
 * ausgegebenen Zugängen (Benutzerverwaltung). Hier: Daten, Felder, Druckseite.
 */
import type { Zugang } from "./zugaenge";

/** Eine Karte: Kopf plus alle Felder, aus denen gewählt werden kann. */
export type KartenDaten = {
  id: string | number;
  nachname: string;
  vorname: string;
  klasse: string;
  fields: Record<string, string>;
};

/** Ein gewähltes Feld: Schlüssel in `fields` und Beschriftung auf der Karte. */
export type Kartenfeld = {
  id: string;
  dbKey: string;
  alias: string;
};

export const FELD_VORSCHLAEGE: Record<string, string> = {
  nummer: "Nr.",
  geschlecht: "Geschlecht",
  geburtsdatum: "Geburtsdatum",
  username: "Benutzername",
  password: "Passwort",
  typ: "Rolle",
};

/** Weg hinein für Kinder — als Fußzeile auf Zugangskärtchen. */
export const ANLEITUNG = "QR-Code der Lehrkraft scannen → »Mit Zugang anmelden«";

export function neuesFeld(dbKey: string): Kartenfeld {
  const id = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
  return { id, dbKey, alias: FELD_VORSCHLAEGE[dbKey] || dbKey };
}

/** Alle Feldschlüssel der Karten, sortiert. */
export function feldSchluessel(karten: KartenDaten[]): string[] {
  const keys = new Set<string>();
  for (const k of karten) Object.keys(k.fields).forEach(f => keys.add(f));
  return [...keys].sort();
}

/**
 * Frische Zugänge als Karten. »Nachname, Vorname« wird geteilt; anonyme
 * Klassenkonten (ohne Namen) tragen den Benutzernamen groß im Kopf.
 */
export function zugangsKarten(zeilen: Zugang[]): KartenDaten[] {
  return zeilen.map((z, i) => {
    const name = z.name && z.name !== z.username ? z.name : "";
    const komma = name.indexOf(", ");
    const fields: Record<string, string> = { username: z.username };
    if (z.password) fields.password = z.password;
    if (z.typ) fields.typ = z.typ;
    return {
      id: `${z.username}-${i}`,
      nachname: komma >= 0 ? name.slice(0, komma) : name,
      vorname: komma >= 0 ? name.slice(komma + 2) : (name ? "" : z.username),
      klasse: z.klasse ?? "",
      fields,
    };
  });
}

/** Vorauswahl für Zugangskärtchen: Benutzername und Passwort. */
export function zugangsFelder(): Kartenfeld[] {
  return [neuesFeld("username"), neuesFeld("password")];
}

function html(text: string): string {
  return text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Druckseite: zwei Karten nebeneinander, Kopf in der Akzentfarbe der Schule. */
export function kartenHtml(karten: KartenDaten[], felder: Kartenfeld[], opt: {
  titel: string; akzent: string; akzentText: string; fuss?: string;
}): string {
  const fuss = opt.fuss ? `<div class="card-foot">${html(opt.fuss)}</div>` : "";
  const inhalt = karten.map(k => {
    const zeilen = felder
      .filter(f => k.fields[f.dbKey])
      .map(f => `<div class="field-row"><span class="label">${html(f.alias || f.dbKey)}:</span><span class="value">${html(k.fields[f.dbKey])}</span></div>`)
      .join("");
    // Ohne Nachnamen (Klassenkonto) steht der Vorname bzw. Benutzername groß im Kopf —
    // dann so geschrieben, wie er eingetippt wird (nicht in Großbuchstaben)
    const gross = k.nachname || k.vorname;
    const klein = k.nachname ? k.vorname : "";
    return `<div class="card">
      <div class="card-header">
        <div class="name-last${k.nachname ? "" : " as-typed"}">${html(gross)}</div>
        ${klein ? `<div class="name-first">${html(klein)}</div>` : ""}
        ${k.klasse ? `<div class="klasse">${html(k.klasse)}</div>` : ""}
      </div>
      ${zeilen ? `<div class="card-body">${zeilen}</div>` : ""}
      ${fuss}
    </div>`;
  }).join("");

  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${html(opt.titel)}</title><style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: system-ui, sans-serif; background: #fff; color: #111; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; padding: 10mm; }
  .card { border: 1px solid #ccc; border-radius: 6px; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
  .card-header { background: ${opt.akzent}; color: ${opt.akzentText}; padding: 8px 12px 7px; }
  .name-last { font-size: 14pt; font-weight: 900; text-transform: uppercase; letter-spacing: .05em; line-height: 1.1; }
  .name-last.as-typed { text-transform: none; letter-spacing: .02em; font-family: monospace; }
  .name-first { font-size: 11pt; font-weight: 600; opacity: .9; }
  .klasse { font-size: 8pt; font-family: monospace; opacity: .7; margin-top: 2px; }
  .card-body { padding: 7px 12px 9px; display: flex; flex-direction: column; gap: 4px; }
  .field-row { display: flex; gap: 6px; font-size: 8.5pt; }
  .label { color: #666; width: 90px; flex-shrink: 0; }
  .value { font-family: monospace; font-weight: 500; word-break: break-all; }
  .card-foot { border-top: 1px dashed #ccc; padding: 5px 12px 6px; font-size: 7.5pt; color: #555; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head><body><div class="grid">${inhalt}</div>
<script>window.addEventListener("load", () => window.print());</script>
</body></html>`;
}

/** Karten in einem neuen Fenster öffnen und drucken. false: Pop-up blockiert. */
export function kartenDrucken(karten: KartenDaten[], felder: Kartenfeld[], titel: string, fuss?: string): boolean {
  const css = getComputedStyle(document.documentElement);
  const akzent = css.getPropertyValue("--accent").trim() || "#3b82f6";
  const akzentText = css.getPropertyValue("--accent-text").trim() || "#fff";
  // Ohne »noopener«: sonst liefert open() null und wir können nichts hineinschreiben.
  const fenster = window.open("", "_blank");
  if (!fenster) return false;
  fenster.document.open();
  fenster.document.write(kartenHtml(karten, felder, { titel, akzent, akzentText, fuss }));
  fenster.document.close();
  return true;
}
