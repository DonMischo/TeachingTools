/**
 * Login-Lücke (Vorbild: CTF-Übungen zu SQL-Injection): eine erfundene Schul-Datenbank, die Eingaben
 * ungeprüft in ihre Abfrage kopiert. Ein kleiner SQL-Auswerter rechnet die WHERE-Bedingung über einer
 * Spieltabelle aus – so sieht man, warum `' OR '1'='1` wirkt und warum Parameter die Lücke schließen.
 * Nichts davon berührt eine echte Datenbank.
 */
export type Zeile = { id: number; name: string; passwort: string; rolle: string };

export const NUTZER: Zeile[] = [
  { id: 1, name: "admin", passwort: "Xr7!pQ2#zW", rolle: "admin" },
  { id: 2, name: "krueger", passwort: "Tafel2024", rolle: "lehrkraft" },
  { id: 3, name: "mia", passwort: "Pony123", rolle: "schueler" },
  { id: 4, name: "jonas", passwort: "Fussball!", rolle: "schueler" },
];
const SPALTEN = ["id", "name", "passwort", "rolle"] as const;

export type Modus = "offen" | "filter" | "parameter";

/** Die Abfrage, wie der unsichere Server sie zusammenklebt (im Filter-Modus ohne -- und #). */
export function abfrage(name: string, passwort: string, modus: Modus): string {
  const f = (s: string) => (modus === "filter" ? s.replace(/--|#/g, "") : s);
  if (modus === "parameter") return "SELECT * FROM nutzer WHERE name = ? AND passwort = ?";
  return `SELECT * FROM nutzer WHERE name = '${f(name)}' AND passwort = '${f(passwort)}'`;
}

// ---------------------------------------------------------------- Zerlegen

type Tok = { art: "wort" | "text" | "zahl" | "op" | "ende"; wert: string };

export class SqlFehler extends Error {}

export function zerlege(sql: string): Tok[] {
  const t: Tok[] = [];
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (/\s/.test(c)) { i++; continue; }
    if (sql.startsWith("--", i) || c === "#") break;               // Kommentar bis zum Ende
    if (c === ";") { t.push({ art: "op", wert: ";" }); i++; continue; }
    if (c === "'") {
      let s = "";
      i++;
      for (;;) {
        if (i >= sql.length) throw new SqlFehler("Syntaxfehler: Eine Zeichenkette mit ' wurde nicht geschlossen.");
        if (sql[i] === "'" && sql[i + 1] === "'") { s += "'"; i += 2; continue; }
        if (sql[i] === "'") { i++; break; }
        s += sql[i++];
      }
      t.push({ art: "text", wert: s });
      continue;
    }
    if (/[0-9]/.test(c)) { let s = ""; while (i < sql.length && /[0-9]/.test(sql[i])) s += sql[i++]; t.push({ art: "zahl", wert: s }); continue; }
    if (/[A-Za-z_]/.test(c)) { let s = ""; while (i < sql.length && /[A-Za-z_0-9]/.test(sql[i])) s += sql[i++]; t.push({ art: "wort", wert: s }); continue; }
    const zwei = sql.slice(i, i + 2);
    if (["<>", "!=", "<=", ">="].includes(zwei)) { t.push({ art: "op", wert: zwei }); i += 2; continue; }
    if ("=<>()*,".includes(c)) { t.push({ art: "op", wert: c }); i++; continue; }
    throw new SqlFehler(`Syntaxfehler bei »${c}«.`);
  }
  t.push({ art: "ende", wert: "" });
  return t;
}

// ---------------------------------------------------------------- Auswerten

type Wert = string | number | boolean;
type Ausdruck = (z: Zeile) => Wert;

const wahr = (v: Wert) => (typeof v === "boolean" ? v : typeof v === "number" ? v !== 0 : Number(v) !== 0 && !Number.isNaN(Number(v)));
function vergleiche(a: Wert, b: Wert, op: string): boolean {
  let x: Wert = a, y: Wert = b;
  if (typeof x !== typeof y) { x = Number(x) || 0; y = Number(y) || 0; }
  switch (op) {
    case "=": return x === y;
    case "<>": case "!=": return x !== y;
    case "<": return x < y;
    case ">": return x > y;
    case "<=": return x <= y;
    default: return x >= y;
  }
}

function parser(t: Tok[]) {
  let p = 0;
  const sieh = () => t[p];
  const ist = (w: string) => t[p].art === "wort" && t[p].wert.toUpperCase() === w;
  const nimm = (w: string) => { if (t[p].wert.toUpperCase() !== w.toUpperCase()) throw new SqlFehler(`Syntaxfehler: »${w}« erwartet, gefunden »${t[p].wert || "Ende"}«.`); p++; };
  const primaer = (): Ausdruck => {
    const k = sieh();
    if (k.art === "op" && k.wert === "(") { p++; const e = oder(); nimm(")"); return e; }
    if (k.art === "text") { p++; return () => k.wert; }
    if (k.art === "zahl") { p++; const n = Number(k.wert); return () => n; }
    if (k.art === "wort" && ["TRUE", "FALSE"].includes(k.wert.toUpperCase())) { p++; const b = k.wert.toUpperCase() === "TRUE"; return () => b; }
    if (k.art === "wort") {
      const s = k.wert.toLowerCase();
      if (!(SPALTEN as readonly string[]).includes(s)) throw new SqlFehler(`Unbekannte Spalte »${k.wert}«.`);
      p++;
      return z => z[s as keyof Zeile];
    }
    throw new SqlFehler(`Syntaxfehler bei »${k.wert || "Ende der Abfrage"}«.`);
  };
  const vergleich = (): Ausdruck => {
    const a = primaer();
    const k = sieh();
    if (k.art === "op" && ["=", "<>", "!=", "<", ">", "<=", ">="].includes(k.wert)) { p++; const b = primaer(); return z => vergleiche(a(z), b(z), k.wert); }
    return a;
  };
  const nicht = (): Ausdruck => { if (ist("NOT")) { p++; const e = nicht(); return z => !wahr(e(z)); } return vergleich(); };
  const und = (): Ausdruck => { let e = nicht(); while (ist("AND")) { p++; const l = e, r = nicht(); e = z => wahr(l(z)) && wahr(r(z)); } return e; };
  const oder = (): Ausdruck => { let e = und(); while (ist("OR")) { p++; const l = e, r = und(); e = z => wahr(l(z)) || wahr(r(z)); } return e; };
  return { sieh, nimm, oder, pos: () => p };
}

export type Antwort = { ok: true; zeilen: Zeile[]; hinweis?: string } | { ok: false; fehler: string };

/** Führt eine SELECT-Abfrage auf der Spieltabelle aus. Nur der erste Befehl zählt. */
export function fuehreAus(sql: string): Antwort {
  try {
    const t = zerlege(sql);
    const ps = parser(t);
    for (const w of ["SELECT", "*", "FROM", "nutzer", "WHERE"]) ps.nimm(w);
    const bed = ps.oder();
    const rest = ps.sieh();
    if (rest.art !== "ende" && !(rest.art === "op" && rest.wert === ";")) throw new SqlFehler(`Syntaxfehler bei »${rest.wert}«.`);
    const zeilen = NUTZER.filter(z => wahr(bed(z)));
    const mehr = rest.wert === ";" && t[ps.pos() + 1]?.art !== "ende";
    return { ok: true, zeilen, ...(mehr ? { hinweis: "Der Server führt nur den ersten Befehl aus – alles nach dem ; wird ignoriert." } : {}) };
  } catch (e) {
    return { ok: false, fehler: e instanceof SqlFehler ? e.message : "Unbekannter Fehler." };
  }
}

/** Anmeldung: unsicher zusammengeklebt oder mit Parametern (dann zählt die Eingabe nur als Text). */
export function anmelden(name: string, passwort: string, modus: Modus): Antwort {
  if (modus === "parameter") return { ok: true, zeilen: NUTZER.filter(z => z.name === name && z.passwort === passwort) };
  return fuehreAus(abfrage(name, passwort, modus));
}

export const FIXES = [
  { id: "lang", text: "Längere Passwörter vorschreiben", richtig: false, warum: "Hilft gegen Raten, aber nicht hier: Der Trick braucht das Passwort gar nicht." },
  { id: "meldung", text: "Fehlermeldungen der Datenbank verstecken", richtig: false, warum: "Macht das Ausprobieren mühsamer, doch die Lücke bleibt offen." },
  { id: "param", text: "Eingaben als Parameter übergeben (Prepared Statement)", richtig: true, warum: "Richtig: Die Abfrage steht fest, die Eingabe wird nur noch als Text verglichen – Anführungszeichen darin sind dann einfach Zeichen." },
  { id: "or", text: "Das Wort OR in Eingaben verbieten", richtig: false, warum: "Eine schwarze Liste lässt sich umgehen (|| statt OR, Kommentare, Groß-klein-Schreibung …) – genau wie der Filter in Stufe 2." },
];

export const punkteStufe = (stufe: number, versuche: number) => Math.max(40, 100 + stufe * 30 - (versuche - 1) * 10);
