/**
 * Suchanfrage lesen: Wörter, "genaue Phrase", -minus, site:, intitle:, ODER.
 * Alle normalen Wörter müssen vorkommen (UND). Füllwörter (»wie«, »der« …) werden ignoriert.
 */
import { istFuellwort, stamm, tokens } from "./wort";

export type Muss = { phrase: boolean; stamme: string[]; text: string };

export type Anfrage = {
  roh: string;
  /** UND über die Gruppen; innerhalb einer Gruppe reicht eines (ODER). */
  gruppen: Muss[][];
  ohne: Muss[];
  site: string | null;
  imTitel: string[];
  ignoriert: string[];
  hinweise: string[];
};

/** Wörter, Phrasen (auch mit Minus davor) und alles andere getrennt nach Leerzeichen. */
const TEIL = /-?"[^"]*"?|\S+/g;

export function parseAnfrage(roh: string): Anfrage {
  const a: Anfrage = { roh, gruppen: [], ohne: [], site: null, imTitel: [], ignoriert: [], hinweise: [] };
  let verbinden = false;

  const hinzu = (m: Muss) => {
    if (verbinden && a.gruppen.length) a.gruppen[a.gruppen.length - 1].push(m);
    else a.gruppen.push([m]);
    verbinden = false;
  };

  for (const teil of roh.match(TEIL) ?? []) {
    const minus = teil.startsWith("-") && teil.length > 1;
    const k = minus ? teil.slice(1) : teil;

    if (k.startsWith('"')) {
      const text = k.replace(/^"/, "").replace(/"$/, "").trim();
      const stamme = tokens(text);
      if (!stamme.length) continue;
      const m: Muss = { phrase: true, stamme, text };
      if (minus) a.ohne.push(m); else hinzu(m);
      continue;
    }
    const op = /^(site|intitle):(.*)$/i.exec(k);
    if (op && !minus) {
      const wert = op[2].trim().toLowerCase();
      if (!wert) continue;
      if (op[1].toLowerCase() === "site") a.site = wert;
      else a.imTitel.push(...tokens(wert));
      continue;
    }
    if (teil === "ODER" || teil === "OR") { verbinden = a.gruppen.length > 0; continue; }

    for (const w of k.match(/[\p{L}\p{N}]+/gu) ?? []) {
      if (istFuellwort(w)) {
        if (w.toLowerCase() === "oder") a.hinweise.push("»ODER« schreibst du GROSS, sonst ignoriert die Suchmaschine das Wort.");
        a.ignoriert.push(w.toLowerCase());
        continue;
      }
      const m: Muss = { phrase: false, stamme: [stamm(w)], text: w };
      if (minus) a.ohne.push(m); else hinzu(m);
    }
  }
  if (a.ignoriert.length) a.hinweise.push(`Füllwörter ignoriert: ${[...new Set(a.ignoriert)].join(", ")}`);
  return a;
}

/** Hat die Anfrage überhaupt etwas, wonach gesucht werden kann? */
export const leer = (a: Anfrage) => !a.gruppen.length && !a.site && !a.imTitel.length;
