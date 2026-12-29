/**
 * Text → Baum. Ein kleiner Parser von Hand: Er versteht nur, was hier steht, und baut daraus Daten.
 * Ausgeführt wird nichts davon als Programm (kein eval, keine Function).
 */
import { SqlFehler, type Aenderung, type Ausdruck, type Auswahl, type Befehl, type Funktion, type Quelle, type Vergleich } from "./typen";

export type Zeichen = { art: "wort" | "text" | "zahl" | "zeichen"; wert: string; pos: number; ende: number };
/** Längere Texte und tiefere Klammern braucht hier niemand; so bleibt jede Abfrage schnell. */
export const GRENZE = { zeichen: 2000, tiefe: 24 };

export const SCHLUESSELWOERTER = new Set(["SELECT", "DISTINCT", "FROM", "JOIN", "INNER", "ON", "WHERE", "AND", "OR", "NOT", "BETWEEN", "IN", "LIKE", "IS", "NULL",
  "GROUP", "BY", "HAVING", "ORDER", "ASC", "DESC", "LIMIT", "AS", "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE"]);
const FUNKTIONEN = new Set(["COUNT", "MIN", "MAX", "AVG", "SUM"]);
/** Handys setzen gern „schöne“ Anführungszeichen; hier gilt jedes Paar. */
const AUF = "'\"‘’‚‛“”„`´»«";

/** `locker`: für die Farben beim Tippen. Ein offener Text ist dann kein Fehler. */
export function zerlege(sql: string, locker = false): Zeichen[] {
  if (sql.length > GRENZE.zeichen) throw new SqlFehler("Die Abfrage ist zu lang.", GRENZE.zeichen);
  const aus: Zeichen[] = []; let i = 0;
  while (i < sql.length) {
    const c = sql[i], pos = i;
    if (/\s/.test(c)) { i++; continue; }
    if (c === "-" && sql[i + 1] === "-") { while (i < sql.length && sql[i] !== "\n") i++; continue; }
    if (AUF.includes(c)) {
      let wert = ""; i++;
      for (;;) {
        if (i >= sql.length) { if (locker) break; throw new SqlFehler("Hier fehlt das zweite Anführungszeichen.", pos); }
        if (AUF.includes(sql[i])) { if (sql[i] === "'" && sql[i + 1] === "'") { wert += "'"; i += 2; continue; } i++; break; }
        wert += sql[i++];
      }
      aus.push({ art: "text", wert, pos, ende: i }); continue;
    }
    if (/\d/.test(c) || (c === "-" && /\d/.test(sql[i + 1] ?? ""))) {
      i++; while (i < sql.length && /[\d.]/.test(sql[i])) i++;
      const wert = sql.slice(pos, i);
      if (!Number.isFinite(Number(wert)) && !locker) throw new SqlFehler(`»${wert}« ist keine Zahl.`, pos);
      if (sql[i] === ":" && !locker) throw new SqlFehler("Uhrzeiten stehen in Anführungszeichen, zum Beispiel '15:40'.", pos);
      aus.push({ art: "zahl", wert, pos, ende: i }); continue;
    }
    if (/[\p{L}_]/u.test(c)) {
      while (i < sql.length && /[\p{L}\p{N}_]/u.test(sql[i])) i++;
      aus.push({ art: "wort", wert: sql.slice(pos, i), pos, ende: i }); continue;
    }
    const zwei = sql.slice(i, i + 2);
    if (["<>", "<=", ">=", "!=", "=="].includes(zwei)) { i += 2; aus.push({ art: "zeichen", wert: zwei === "!=" ? "<>" : zwei === "==" ? "=" : zwei, pos, ende: i }); continue; }
    if ("=<>(),.*;≤≥≠".includes(c)) { i++; aus.push({ art: "zeichen", wert: ({ "≤": "<=", "≥": ">=", "≠": "<>" } as Record<string, string>)[c] ?? c, pos, ende: i }); continue; }
    if (!locker) throw new SqlFehler(`Mit »${c}« kann die Datenbank nichts anfangen.`, pos);
    i++; aus.push({ art: "zeichen", wert: c, pos, ende: i });
  }
  return aus;
}

class Leser {
  private i = 0; private tiefe = 0;
  constructor(private z: Zeichen[], private laenge: number) {}
  get pos() { return this.z[this.i]?.pos ?? this.laenge; }
  private get jetzt() { return this.z[this.i] as Zeichen | undefined; }
  private ist(w: string, plus = 0) { const t = this.z[this.i + plus]; return !!t && ((t.art === "wort" && t.wert.toUpperCase() === w) || (t.art === "zeichen" && t.wert === w)); }
  private nimm(...w: string[]) { if (!w.every((x, k) => this.ist(x, k))) return false; this.i += w.length; return true; }
  private gefunden() { const t = this.jetzt; return t ? `»${t.wert}«` : "das Ende"; }
  private muss(w: string, wozu: string) { if (!this.nimm(w)) throw new SqlFehler(`Hier fehlt ${w} (${wozu}). Gefunden: ${this.gefunden()}.`, this.pos); }
  private name(was: string) {
    const t = this.jetzt;
    if (!t || t.art !== "wort" || SCHLUESSELWOERTER.has(t.wert.toUpperCase())) throw new SqlFehler(`Hier fehlt ${was}. Gefunden: ${this.gefunden()}.`, this.pos);
    this.i++; return { name: t.wert.toLowerCase(), pos: t.pos };
  }

  befehl(): Befehl {
    if (!this.jetzt) throw new SqlFehler("Noch leer. Fang mit SELECT an.", 0);
    const b = this.ist("SELECT") ? this.auswahl() : this.ist("INSERT") || this.ist("UPDATE") || this.ist("DELETE") ? this.aenderung() : null;
    if (!b) throw new SqlFehler(`Eine Abfrage beginnt mit SELECT, nicht mit ${this.gefunden()}.`, this.pos);
    this.nimm(";");
    if (this.jetzt) {
      if (this.ist("WHERE") || this.ist("JOIN") || this.ist("GROUP") || this.ist("ORDER") || this.ist("HAVING"))
        throw new SqlFehler(`${this.jetzt.wert.toUpperCase()} steht an der falschen Stelle. Reihenfolge: SELECT, FROM, JOIN, WHERE, GROUP BY, ORDER BY, LIMIT.`, this.pos);
      throw new SqlFehler(`Ab ${this.gefunden()} passt es nicht mehr. Fehlt davor AND, OR oder ein Komma?`, this.pos);
    }
    return b;
  }

  private quelle(): Quelle {
    const n = this.name("der Name einer Tabelle"), q: Quelle = { tabelle: n.name, name: n.name, pos: n.pos };
    if (this.nimm("AS")) q.name = this.name("ein kurzer Name für die Tabelle").name;
    else if (this.jetzt?.art === "wort" && !SCHLUESSELWOERTER.has(this.jetzt.wert.toUpperCase())) q.name = this.name("").name;
    return q;
  }

  private auswahl(): Auswahl {
    this.nimm("SELECT"); const einzeln = this.nimm("DISTINCT"); let felder: Auswahl["felder"] = null;
    if (!this.nimm("*")) {
      felder = [];
      do { const x = this.wert(); felder.push(this.nimm("AS") ? { x, name: this.name("ein Name nach AS").name } : { x }); } while (this.nimm(","));
    } else if (this.ist(",")) throw new SqlFehler("Der Stern * heißt schon »alle Spalten«. Danach kommt kein Komma.", this.pos);
    this.muss("FROM", "aus welcher Tabelle?");
    const von = this.quelle(), dazu: Auswahl["dazu"] = [];
    if (this.ist(",")) throw new SqlFehler("Eine zweite Tabelle holst du mit JOIN … ON dazu.", this.pos);
    while (this.ist("JOIN") || this.ist("INNER")) {
      this.nimm("INNER"); this.muss("JOIN", "zweite Tabelle dazu");
      const quelle = this.quelle(); this.muss("ON", "welche Schlüssel gehören zusammen?");
      dazu.push({ quelle, auf: this.oder() });
    }
    const wo = this.nimm("WHERE") ? this.oder() : null, gruppe: Ausdruck[] = [];
    if (this.ist("GROUP")) { this.nimm("GROUP"); this.muss("BY", "nach welcher Spalte?"); do gruppe.push(this.spalte()); while (this.nimm(",")); }
    const haben = this.nimm("HAVING") ? this.oder() : null, ordnung: Auswahl["ordnung"] = [];
    if (this.ist("ORDER")) {
      this.nimm("ORDER"); this.muss("BY", "nach welcher Spalte?");
      do { const x = this.wert(); const ab = this.nimm("DESC"); if (!ab) this.nimm("ASC"); ordnung.push({ x, ab }); } while (this.nimm(","));
    }
    let grenze: number | null = null;
    if (this.nimm("LIMIT")) {
      const t = this.jetzt; if (!t || t.art !== "zahl" || !/^\d+$/.test(t.wert)) throw new SqlFehler("Nach LIMIT steht eine Zahl: höchstens so viele Zeilen.", this.pos);
      this.i++; grenze = Number(t.wert);
    }
    return { befehl: "SELECT", einzeln, felder, von, dazu, wo, gruppe, haben, ordnung, grenze };
  }

  private aenderung(): Aenderung {
    if (this.nimm("INSERT")) {
      this.muss("INTO", "in welche Tabelle?"); const tabelle = this.quelle(); let spalten: { name: string; pos: number }[] | null = null;
      if (this.nimm("(")) { spalten = []; do spalten.push(this.name("der Name einer Spalte")); while (this.nimm(",")); this.muss(")", "Ende der Spalten"); }
      this.muss("VALUES", "welche Werte?"); const reihen: Ausdruck[][] = [];
      do { this.muss("(", "Werte in Klammern"); const r: Ausdruck[] = []; do r.push(this.festerWert()); while (this.nimm(",")); this.muss(")", "Ende der Werte"); reihen.push(r); } while (this.nimm(","));
      return { befehl: "INSERT", tabelle, spalten, reihen };
    }
    if (this.nimm("UPDATE")) {
      const n = this.name("der Name einer Tabelle"), setze: { name: string; pos: number; x: Ausdruck }[] = [];
      this.muss("SET", "was soll neu sein?");
      do { const s = this.name("der Name einer Spalte"); this.muss("=", "neuer Wert"); setze.push({ ...s, x: this.festerWert() }); } while (this.nimm(","));
      return { befehl: "UPDATE", tabelle: { tabelle: n.name, name: n.name, pos: n.pos }, setze, wo: this.nimm("WHERE") ? this.oder() : null };
    }
    this.nimm("DELETE"); this.muss("FROM", "aus welcher Tabelle?"); const n = this.name("der Name einer Tabelle");
    return { befehl: "DELETE", tabelle: { tabelle: n.name, name: n.name, pos: n.pos }, wo: this.nimm("WHERE") ? this.oder() : null };
  }

  private kette(art: "und" | "oder", wort: string, unten: () => Ausdruck): Ausdruck {
    const teile = [unten()]; while (this.nimm(wort)) teile.push(unten());
    return teile.length === 1 ? teile[0] : { art, teile, pos: teile[0].pos };
  }
  private oder(): Ausdruck { return this.kette("oder", "OR", () => this.kette("und", "AND", () => this.nicht())); }
  private nicht(): Ausdruck {
    if (++this.tiefe > GRENZE.tiefe) throw new SqlFehler("Zu viele Klammern ineinander.", this.pos);
    try { const pos = this.pos; return this.nimm("NOT") ? { art: "nicht", x: this.nicht(), pos } : this.vergleich(); } finally { this.tiefe--; }
  }
  private vergleich(): Ausdruck {
    const pos = this.pos;
    if (this.nimm("(")) { const x = this.oder(); this.muss(")", "Klammer zu"); return x; }
    const links = this.wert(), um = (x: Ausdruck, nicht: boolean): Ausdruck => (nicht ? { art: "nicht", x, pos } : x);
    if (this.nimm("IS")) { const n = this.nimm("NOT"); this.muss("NULL", "leer"); return um({ art: "leer", x: links, pos }, n); }
    const n = this.nimm("NOT");
    if (this.nimm("BETWEEN")) { const von = this.festerWert(); this.muss("AND", "bis wohin?"); return um({ art: "zwischen", x: links, von, bis: this.festerWert(), pos }, n); }
    if (this.nimm("IN")) { this.muss("(", "Liste in Klammern"); const werte: Ausdruck[] = []; do werte.push(this.festerWert()); while (this.nimm(",")); this.muss(")", "Klammer zu"); return um({ art: "in", x: links, werte, pos }, n); }
    if (this.nimm("LIKE")) return um({ art: "wie", x: links, muster: this.festerWert(), pos }, n);
    const t = this.jetzt;
    if (!n && t?.art === "zeichen" && ["=", "<>", "<", "<=", ">", ">="].includes(t.wert)) { this.i++; return { art: "vergleich", op: t.wert as Vergleich, links, rechts: this.wert(), pos }; }
    throw new SqlFehler(`Hier fehlt ein Vergleich, zum Beispiel = oder >. Gefunden: ${this.gefunden()}.`, this.pos);
  }
  private festerWert(): Ausdruck {
    const x = this.wert();
    if (x.art === "spalte") throw new SqlFehler(`Texte stehen in einfachen Anführungszeichen: '${x.name}'.`, x.pos);
    if (x.art !== "wert") throw new SqlFehler("Hier passt nur ein fester Wert.", x.pos);
    return x;
  }
  private spalte(): Ausdruck {
    const a = this.name("der Name einer Spalte");
    return this.nimm(".") ? { art: "spalte", tabelle: a.name, name: this.name("die Spalte nach dem Punkt").name, pos: a.pos } : { art: "spalte", name: a.name, pos: a.pos };
  }
  private wert(): Ausdruck {
    const t = this.jetzt;
    if (!t) throw new SqlFehler("Hier geht es nicht weiter: Es fehlt eine Spalte oder ein Wert.", this.pos);
    if (t.art === "zahl") { this.i++; return { art: "wert", wert: Number(t.wert), pos: t.pos }; }
    if (t.art === "text") { this.i++; return { art: "wert", wert: t.wert, pos: t.pos }; }
    if (this.nimm("NULL")) return { art: "wert", wert: null, pos: t.pos };
    if (t.art === "wort" && FUNKTIONEN.has(t.wert.toUpperCase()) && this.ist("(", 1)) {
      this.i += 2; const name = t.wert.toUpperCase() as Funktion;
      if (this.nimm("*")) { if (name !== "COUNT") throw new SqlFehler(`${name} braucht eine Spalte, keinen Stern.`, t.pos); this.muss(")", "Klammer zu"); return { art: "funktion", name, x: null, einzeln: false, pos: t.pos }; }
      const einzeln = this.nimm("DISTINCT"), x = this.spalte(); this.muss(")", "Klammer zu"); return { art: "funktion", name, x, einzeln, pos: t.pos };
    }
    return this.spalte();
  }
}

export function lies(sql: string): Befehl { return new Leser(zerlege(sql), sql.length).befehl(); }
