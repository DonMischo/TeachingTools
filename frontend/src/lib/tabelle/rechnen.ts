/** Das Blatt ausrechnen, nach den Regeln wie in Excel, und Werte vergleichen und anzeigen. */
import { euro, z } from "@/lib/bausteine/zahlen";
import { rechteck, type Adresse } from "./adresse";
import { istFormel, lese, zerlege, type Baum, type Vergleichszeichen } from "./formel";
import { graph, reihenfolge } from "./graph";

/** Roher Inhalt je belegter Zelle: Zahl »12,5«, Text »Montag« oder Formel »=A1+B1«. */
export type Blatt = Readonly<Record<Adresse, string>>;
export type FehlerArt = "#WERT!" | "#DIV/0!" | "#BEZUG!" | "#KREIS!" | "#FEHLER!";
type Fehler = { fehler: FehlerArt };
export type Wert = number | boolean | string | Fehler;
/** Nur belegte Zellen. */
export type Werte = Readonly<Record<Adresse, Wert>>;
/** Beim Rechnen: null = leere Zelle. */
type Zwischen = Wert | null;

export function istFehler(w: Wert | undefined): w is Fehler {
  return typeof w === "object";
}

export function leseInhalt(inhalt: string): number | string {
  return /^-?\d+(,\d+)?$/.test(inhalt) ? Number(inhalt.replace(",", ".")) : inhalt;
}

const fehler = (art: FehlerArt): Fehler => ({ fehler: art });
const istFehlerwert = (w: Zwischen): w is Fehler => w !== null && typeof w === "object";

function alsZahl(w: Zwischen): number | Fehler {
  if (istFehlerwert(w)) return w;
  return typeof w === "string" ? fehler("#WERT!") : Number(w);
}

const nahe = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

function vergleiche(zeichen: Vergleichszeichen, links: Zwischen, rechts: Zwischen): Wert {
  if (istFehlerwert(links)) return links;
  if (istFehlerwert(rechts)) return rechts;
  const angleichen = (w: Zwischen, anderer: Zwischen): number | string => {
    if (w === null) return typeof anderer === "string" ? "" : 0;
    return typeof w === "string" ? w : Number(w);
  };
  const a = angleichen(links, rechts);
  const b = angleichen(rechts, links);
  let d: number;
  if (typeof a === "number" && typeof b === "number") d = nahe(a, b) ? 0 : Math.sign(a - b);
  else if (typeof a === "string" && typeof b === "string") {
    d = a.toLocaleLowerCase("de") === b.toLocaleLowerCase("de") ? 0 : a.localeCompare(b, "de");
  } else d = typeof a === "number" ? -1 : 1;
  switch (zeichen) {
    case "=": return d === 0;
    case "<>": return d !== 0;
    case "<": return d < 0;
    case ">": return d > 0;
    case "<=": return d <= 0;
    case ">=": return d >= 0;
  }
}

function rechne(baum: Baum, werte: Werte): Zwischen {
  const lies = (a: Adresse): Zwischen => werte[a] ?? null;
  switch (baum.art) {
    case "zahl":
      return baum.wert;
    case "bezug":
      return lies(baum.adresse);
    case "kaputt":
      return fehler("#BEZUG!");
    // Ein Bereich steht nur als Argument in »funktion« (siehe lese).
    case "bereich":
      return fehler("#WERT!");
    case "vorzeichen": {
      const w = alsZahl(rechne(baum.wert, werte));
      return typeof w === "number" ? -w : w;
    }
    case "rechnen": {
      const a = alsZahl(rechne(baum.links, werte));
      if (typeof a !== "number") return a;
      const b = alsZahl(rechne(baum.rechts, werte));
      if (typeof b !== "number") return b;
      if (baum.zeichen === "+") return a + b;
      if (baum.zeichen === "-") return a - b;
      if (baum.zeichen === "*") return a * b;
      return b === 0 ? fehler("#DIV/0!") : a / b;
    }
    case "vergleichen":
      return vergleiche(baum.zeichen, rechne(baum.links, werte), rechne(baum.rechts, werte));
    case "funktion": {
      if (baum.name === "WENN") {
        const [bedingung, dann, sonst] = baum.argumente;
        const c = alsZahl(rechne(bedingung, werte));
        if (typeof c !== "number") return c;
        return rechne(c !== 0 ? dann : sonst, werte);
      }
      const zahlen: number[] = [];
      for (const arg of baum.argumente) {
        // Aus Zellen zählen nur Zahlen; eine Rechnung muss eine Zahl ergeben.
        if (arg.art === "bezug" || arg.art === "bereich") {
          const zellen = arg.art === "bezug" ? [arg.adresse] : rechteck(arg.von, arg.bis);
          for (const zelle of zellen) {
            const w = lies(zelle);
            if (istFehlerwert(w)) return w;
            if (typeof w === "number") zahlen.push(w);
          }
        } else {
          const w = alsZahl(rechne(arg, werte));
          if (typeof w !== "number") return w;
          zahlen.push(w);
        }
      }
      if (baum.name === "ANZAHL") return zahlen.length;
      if (baum.name === "MIN") return zahlen.length ? zahlen.reduce((a, b) => Math.min(a, b)) : 0;
      if (baum.name === "MAX") return zahlen.length ? zahlen.reduce((a, b) => Math.max(a, b)) : 0;
      const summe = zahlen.reduce((a, b) => a + b, 0);
      if (baum.name === "SUMME") return summe;
      return zahlen.length ? summe / zahlen.length : fehler("#DIV/0!");
    }
  }
}

function formelWert(formel: string, werte: Werte): Wert {
  const teile = zerlege(formel);
  const gelesen = teile && lese(teile);
  if (!gelesen || !gelesen.ok) return fehler("#FEHLER!");
  return rechne(gelesen.baum, werte) ?? 0;
}

export function berechne(blatt: Blatt): Werte {
  const werte: Record<Adresse, Wert> = {};
  for (const [a, inhalt] of Object.entries(blatt)) {
    if (inhalt === "") continue;
    // Formeln zuerst als Kreis vormerken: Was die Reihenfolge erreicht, wird überschrieben.
    werte[a] = istFormel(inhalt) ? fehler("#KREIS!") : leseInhalt(inhalt);
  }
  for (const a of reihenfolge(graph(blatt))) werte[a] = formelWert(blatt[a], werte);
  return werte;
}

export function gleich(a: Wert | undefined, b: Wert | undefined): boolean {
  if (typeof a === "number" && typeof b === "number") return nahe(a, b);
  if (istFehler(a) && istFehler(b)) return a.fehler === b.fehler;
  return a === b;
}

export type Format = "zahl" | "euro";

export function zeige(w: Wert | undefined, format: Format = "zahl"): string {
  if (w === undefined) return "";
  if (typeof w === "number") return format === "euro" ? euro(w) : z(w);
  if (typeof w === "boolean") return w ? "WAHR" : "FALSCH";
  return typeof w === "string" ? w : w.fehler;
}
