/** Baum + Datenbank → Ergebnis. Jede Ergebniszeile weiß, aus welchen Datensätzen sie stammt. */
import { lies } from "./lesen";
import { SqlFehler, type Aenderung, type Ausdruck, type Auswahl, type Datenbank, type Ergebnis, type ErgebnisZeile, type Geaendert, type Quelle, type Spalte, type Tabelle, type Wert, type Zeile } from "./typen";

/** Mehr verbundene Zeilen rechnet die Maschine nicht aus (ein falsches JOIN soll das Handy nicht anhalten). */
const HOECHSTENS = 20000;
type Lage = { quellen: (Quelle & { t: Tabelle })[]; zug: number[]; gruppe?: number[][] };
type Fundort = { q: number; s: Spalte };

export function tabelle(db: Datenbank, name: string, pos = 0): Tabelle {
  const t = db.tabellen.find(x => x.name === name);
  if (!t) throw new SqlFehler(`Eine Tabelle »${name}« gibt es nicht. Es gibt: ${db.tabellen.map(x => x.name).join(", ")}.`, pos);
  return t;
}

function finde(l: Pick<Lage, "quellen">, x: Extract<Ausdruck, { art: "spalte" }>): Fundort {
  if (x.tabelle && !l.quellen.some(q => q.name === x.tabelle)) throw new SqlFehler(`Die Tabelle »${x.tabelle}« kommt in dieser Abfrage nicht vor. Hol sie mit JOIN dazu.`, x.pos);
  const da: Fundort[] = [];
  l.quellen.forEach((q, i) => { if (x.tabelle && x.tabelle !== q.name) return; const s = q.t.spalten.find(s => s.name === x.name); if (s) da.push({ q: i, s }); });
  if (da.length === 1) return da[0];
  if (da.length > 1) throw new SqlFehler(`»${x.name}« gibt es in mehreren Tabellen. Schreib dazu, welche du meinst, zum Beispiel ${l.quellen[da[0].q].name}.${x.name}.`, x.pos);
  if (x.tabelle) throw new SqlFehler(`Die Tabelle »${x.tabelle}« hat keine Spalte »${x.name}«.`, x.pos);
  throw new SqlFehler(`Eine Spalte »${x.name}« gibt es nicht. Ist es ein Text? Dann gehört er in Anführungszeichen: '${x.name}'.`, x.pos);
}

export function vergleiche(a: Wert, b: Wert): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? -1 : 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "de", { sensitivity: "accent" });
}

/** LIKE ohne reguläre Ausdrücke: % steht für beliebig viele Zeichen, _ für genau eins. */
export function passtMuster(text: string, muster: string): boolean {
  const t = [...text.toLowerCase()], m = [...muster.toLowerCase()]; let i = 0, j = 0, stern = -1, ab = 0;
  while (i < t.length) {
    if (j < m.length && m[j] === "%") { stern = j++; ab = i; }
    else if (j < m.length && (m[j] === "_" || m[j] === t[i])) { i++; j++; }
    else if (stern >= 0) { j = stern + 1; i = ++ab; }
    else return false;
  }
  while (m[j] === "%") j++;
  return j === m.length;
}

/** Passt der Wert zur Spalte? Fängt »klasse = '10'« und »name = 7« mit einem Satz ab, der hilft. */
function artPruefen(l: Pick<Lage, "quellen">, x: Ausdruck, w: Ausdruck) {
  if (x.art === "wert" && w.art === "spalte") return artPruefen(l, w, x);
  if (x.art !== "spalte" || w.art !== "wert" || w.wert === null) return;
  const { s } = finde(l, x);
  if (s.art === "zahl" && typeof w.wert === "string") throw new SqlFehler(`In »${s.name}« stehen Zahlen. Zahlen schreibst du ohne Anführungszeichen.`, w.pos);
  if (s.art !== "zahl" && typeof w.wert === "number") throw new SqlFehler(`In »${s.name}« stehen Texte. Setz den Wert in Anführungszeichen: '${w.wert}'.`, w.pos);
}

/** Einmal vor dem Rechnen: Gibt es alle Spalten, passen die Werte? Auch wenn keine Zeile da ist. */
function pruefe(l: Pick<Lage, "quellen">, x: Ausdruck, funktionen: boolean): void {
  switch (x.art) {
    case "wert": return;
    case "spalte": finde(l, x); return;
    case "vergleich": pruefe(l, x.links, funktionen); pruefe(l, x.rechts, funktionen); artPruefen(l, x.links, x.rechts); return;
    case "zwischen": pruefe(l, x.x, funktionen); artPruefen(l, x.x, x.von); artPruefen(l, x.x, x.bis); return;
    case "in": pruefe(l, x.x, funktionen); x.werte.forEach(w => artPruefen(l, x.x, w)); return;
    case "wie": pruefe(l, x.x, funktionen); if (x.muster.art !== "wert" || typeof x.muster.wert !== "string") throw new SqlFehler("Nach LIKE steht ein Muster in Anführungszeichen, zum Beispiel 'M%'.", x.muster.pos); return;
    case "leer": case "nicht": pruefe(l, x.x, funktionen); return;
    case "und": case "oder": x.teile.forEach(t => pruefe(l, t, funktionen)); return;
    case "funktion":
      if (!funktionen) throw new SqlFehler(`${x.name} zählt über mehrere Zeilen und passt nicht in WHERE. Dafür gibt es HAVING, nach GROUP BY.`, x.pos);
      if (x.x) { pruefe(l, x.x, false); if ((x.name === "AVG" || x.name === "SUM") && x.x.art === "spalte" && finde(l, x.x).s.art !== "zahl") throw new SqlFehler(`${x.name} braucht eine Spalte mit Zahlen.`, x.pos); }
  }
}

function wert(l: Lage, x: Ausdruck): Wert {
  if (x.art === "wert") return x.wert;
  if (x.art === "spalte") {
    const { q, s } = finde(l, x);
    if (l.gruppe) {
      const alle = l.gruppe.map(z => l.quellen[q].t.zeilen[z[q]][s.name]);
      if (alle.some(w => w !== alle[0])) throw new SqlFehler(`»${s.name}« ist in einer Gruppe nicht überall gleich. Nimm es in GROUP BY auf oder fasse es zusammen, zum Beispiel mit COUNT oder MAX.`, x.pos);
      return alle[0] ?? null;
    }
    return l.quellen[q].t.zeilen[l.zug[q]][s.name];
  }
  if (x.art === "funktion") {
    const g = l.gruppe ?? []; if (!x.x) return g.length;
    const f = finde(l, x.x as Extract<Ausdruck, { art: "spalte" }>); let w = g.map(z => l.quellen[f.q].t.zeilen[z[f.q]][f.s.name]).filter(v => v !== null);
    if (x.einzeln) w = [...new Set(w)];
    if (x.name === "COUNT") return w.length; if (!w.length) return null;
    if (x.name === "MIN" || x.name === "MAX") return w.reduce((a, b) => ((vergleiche(b, a) < 0) === (x.name === "MIN") && vergleiche(a, b) !== 0 ? b : a));
    const summe = (w as number[]).reduce((a, b) => a + b, 0); return x.name === "SUM" ? summe : Math.round(summe / w.length * 100) / 100;
  }
  throw new SqlFehler("Hier passt nur eine Spalte oder ein Wert.", x.pos);
}

function wahr(l: Lage, x: Ausdruck): boolean {
  switch (x.art) {
    case "und": return x.teile.every(t => wahr(l, t));
    case "oder": return x.teile.some(t => wahr(l, t));
    case "nicht": return !wahr(l, x.x);
    case "leer": return wert(l, x.x) === null;
    case "zwischen": { const w = wert(l, x.x); return w !== null && vergleiche(w, wert(l, x.von)) >= 0 && vergleiche(w, wert(l, x.bis)) <= 0; }
    case "in": { const w = wert(l, x.x); return w !== null && x.werte.some(v => vergleiche(w, wert(l, v)) === 0); }
    case "wie": { const w = wert(l, x.x); return w !== null && passtMuster(String(w), String(wert(l, x.muster))); }
    case "vergleich": {
      const a = wert(l, x.links), b = wert(l, x.rechts); if (a === null || b === null) return false; const v = vergleiche(a, b);
      return x.op === "=" ? v === 0 : x.op === "<>" ? v !== 0 : x.op === "<" ? v < 0 : x.op === "<=" ? v <= 0 : x.op === ">" ? v > 0 : v >= 0;
    }
    default: throw new SqlFehler("Hier fehlt ein Vergleich, zum Beispiel = oder >.", x.pos);
  }
}

const mitFunktion = (x: Ausdruck): boolean => x.art === "funktion" || (x.art === "vergleich" ? mitFunktion(x.links) || mitFunktion(x.rechts)
  : x.art === "und" || x.art === "oder" ? x.teile.some(mitFunktion) : x.art === "nicht" || x.art === "zwischen" || x.art === "in" || x.art === "wie" || x.art === "leer" ? mitFunktion(x.x) : false);

export const spaltenName = (x: Ausdruck): string => (x.art === "spalte" ? x.name : x.art === "funktion" ? `${x.name}(${x.einzeln ? "DISTINCT " : ""}${x.x ? spaltenName(x.x) : "*"})` : x.art === "wert" ? String(x.wert) : "?");

/** Die verbundenen Zeilen nach FROM und JOIN, noch ohne WHERE. Die Bühne braucht sie, um zu zeigen, wo wer hängen bleibt. */
export function verbinde(db: Datenbank, a: Auswahl): Pick<Lage, "quellen"> & { zuege: number[][] } {
  const erste = { ...a.von, t: tabelle(db, a.von.tabelle, a.von.pos) }, quellen = [erste]; let zuege = erste.t.zeilen.map((_, i) => [i]);
  for (const d of a.dazu) {
    if (quellen.some(q => q.name === d.quelle.name)) throw new SqlFehler(`»${d.quelle.name}« ist schon dabei.`, d.quelle.pos);
    quellen.push({ ...d.quelle, t: tabelle(db, d.quelle.tabelle, d.quelle.pos) }); pruefe({ quellen }, d.auf, false);
    const t = quellen[quellen.length - 1].t, neu: number[][] = [];
    for (const z of zuege) for (let i = 0; i < t.zeilen.length; i++) {
      const zug = [...z, i]; if (!wahr({ quellen, zug }, d.auf)) continue;
      if (neu.push(zug) > HOECHSTENS) throw new SqlFehler("Das werden zu viele Zeilen. Prüfe die Schlüssel hinter ON.", d.auf.pos);
    }
    zuege = neu;
  }
  return { quellen, zuege };
}
/** Gilt die Bedingung für diese verbundene Zeile? */
export const gilt = (v: Pick<Lage, "quellen">, zug: number[], x: Ausdruck) => wahr({ quellen: v.quellen, zug }, x);

export function waehle(db: Datenbank, a: Auswahl): Ergebnis {
  const v = verbinde(db, a), { quellen } = v, l0 = { quellen };
  if (a.wo) pruefe(l0, a.wo, false); a.gruppe.forEach(g => pruefe(l0, g, false)); a.felder?.forEach(f => pruefe(l0, f.x, true)); if (a.haben) pruefe(l0, a.haben, true);
  const gruppiert = a.gruppe.length > 0 || !!a.haben || !!a.felder?.some(f => mitFunktion(f.x)) || a.ordnung.some(o => mitFunktion(o.x));
  const mehrere = quellen.length > 1;
  const felder: { x: Ausdruck; name: string }[] = a.felder?.map(f => ({ x: f.x, name: f.name ?? spaltenName(f.x) }))
    ?? quellen.flatMap(q => q.t.spalten.map(s => ({ x: { art: "spalte" as const, tabelle: q.name, name: s.name, pos: 0 }, name: mehrere && quellen.some(p => p !== q && p.t.spalten.some(t => t.name === s.name)) ? `${q.name}.${s.name}` : s.name })));
  // ORDER BY darf auch einen Namen nach AS nennen
  const ordnung = a.ordnung.map(o => { const s = o.x.art === "spalte" && !o.x.tabelle ? o.x : null, f = s && a.felder?.find(f => f.name === s.name); return { x: f ? f.x : o.x, ab: o.ab }; }); ordnung.forEach(o => pruefe(l0, o.x, true));
  if (gruppiert && !a.felder) throw new SqlFehler("Bei GROUP BY passt der Stern nicht. Nenne die Gruppe und zum Beispiel COUNT(*).", 0);

  const zuege = a.wo ? v.zuege.filter(zug => wahr({ quellen, zug }, a.wo!)) : v.zuege;
  let gruppen: number[][][];
  if (!gruppiert) gruppen = zuege.map(z => [z]);
  else if (!a.gruppe.length) gruppen = [zuege];
  else { const nach = new Map<string, number[][]>(); for (const zug of zuege) { const k = JSON.stringify(a.gruppe.map(g => { const w = wert({ quellen, zug }, g); return typeof w === "string" ? w.toLowerCase() : w; })); const g = nach.get(k); if (g) g.push(zug); else nach.set(k, [zug]); } gruppen = [...nach.values()]; }

  let zeilen: ErgebnisZeile[] = [];
  for (const g of gruppen) {
    const l: Lage = { quellen, zug: g[0] ?? [], ...(gruppiert ? { gruppe: g } : {}) }; if (a.haben && !wahr(l, a.haben)) continue;
    const herkunft: Record<string, number[]> = {}; quellen.forEach((q, i) => { herkunft[q.tabelle] = [...new Set([...(herkunft[q.tabelle] ?? []), ...g.map(z => z[i])])]; });
    zeilen.push({ werte: felder.map(f => wert(l, f.x)), herkunft, anzahl: g.length, rang: ordnung.map(o => wert(l, o.x)) });
  }
  if (a.einzeln) { const da = new Map<string, ErgebnisZeile>(); for (const z of zeilen) { const k = JSON.stringify(z.werte), alt = da.get(k); if (alt) { alt.anzahl += z.anzahl; for (const t of Object.keys(z.herkunft)) alt.herkunft[t] = [...new Set([...alt.herkunft[t], ...z.herkunft[t]])]; } else da.set(k, z); } zeilen = [...da.values()]; }
  if (ordnung.length) zeilen = zeilen.map((z, i) => ({ z, i })).sort((p, q) => { for (let k = 0; k < ordnung.length; k++) { const c = vergleiche(p.z.rang[k], q.z.rang[k]); if (c) return ordnung[k].ab ? -c : c; } return p.i - q.i; }).map(x => x.z);
  if (a.grenze !== null) zeilen = zeilen.slice(0, a.grenze);
  return { art: "auswahl", befehl: a, spalten: felder.map(f => f.name), zeilen, gruppiert };
}

/** INSERT, UPDATE, DELETE: liefert eine neue Datenbank, die alte bleibt unverändert. */
export function aendere(db: Datenbank, a: Aenderung): Geaendert {
  const t = tabelle(db, a.tabelle.tabelle, a.tabelle.pos), q = [{ ...a.tabelle, t }], l0 = { quellen: q }; let zeilen: Zeile[], anzahl = 0;
  const spalte = (s: { name: string; pos: number }) => { finde(l0, { art: "spalte", ...s }); return t.spalten.find(x => x.name === s.name)!; };
  const fest = (x: Ausdruck) => (x as Extract<Ausdruck, { art: "wert" }>).wert;
  if (a.befehl === "INSERT") {
    const sp = a.spalten?.map(spalte) ?? t.spalten;
    const neu = a.reihen.map(r => {
      if (r.length !== sp.length) throw new SqlFehler(`${sp.length} Spalten, aber ${r.length} Werte: Das geht nicht auf.`, r[0]?.pos ?? 0);
      const z: Zeile = Object.fromEntries(t.spalten.map(s => [s.name, null])); r.forEach((x, i) => { artPruefen(l0, { art: "spalte", name: sp[i].name, pos: x.pos }, x); z[sp[i].name] = fest(x); }); return z;
    });
    // Ohne Angabe vergibt die Datenbank die nächste freie Nummer
    const s = t.spalten.find(x => x.schluessel); if (s) { let max = Math.max(0, ...t.zeilen.map(z => Number(z[s.name]))); for (const z of neu) if (z[s.name] === null) z[s.name] = ++max; }
    zeilen = [...t.zeilen, ...neu]; anzahl = neu.length;
  } else {
    if (a.wo) pruefe(l0, a.wo, false); const trifft = t.zeilen.map((_, i) => !a.wo || wahr({ quellen: q, zug: [i] }, a.wo)); anzahl = trifft.filter(Boolean).length;
    if (a.befehl === "DELETE") zeilen = t.zeilen.filter((_, i) => !trifft[i]);
    else { a.setze.forEach(s => { spalte(s); artPruefen(l0, { art: "spalte", name: s.name, pos: s.pos }, s.x); }); zeilen = t.zeilen.map((z, i) => (trifft[i] ? { ...z, ...Object.fromEntries(a.setze.map(s => [s.name, fest(s.x)])) } : z)); }
  }
  const neu: Datenbank = { tabellen: db.tabellen.map(x => (x === t ? { ...t, zeilen } : x)) }; pruefeSchluessel(neu, a.tabelle.pos);
  return { art: "aenderung", befehl: a, anzahl, db: neu };
}

function pruefeSchluessel(db: Datenbank, pos: number) {
  for (const t of db.tabellen) for (const s of t.spalten) {
    if (s.schluessel) { const da = new Set<Wert>(); for (const z of t.zeilen) { const w = z[s.name]; if (w === null || da.has(w)) throw new SqlFehler(`Nr. ${w ?? "?"} gibt es in »${t.name}« schon. Ein Schlüssel darf nur einmal vorkommen.`, pos); da.add(w); } }
    if (s.zeigtAuf) {
      const ziel = tabelle(db, s.zeigtAuf), k = ziel.spalten.find(x => x.schluessel)!, da = new Set(ziel.zeilen.map(z => z[k.name]));
      const lose = t.zeilen.find(z => !da.has(z[s.name])); if (lose) throw new SqlFehler(`In »${t.name}« steht noch ${s.name} ${lose[s.name]}, aber diesen Datensatz gäbe es in »${ziel.name}« nicht mehr. Die Datenbank lässt das nicht zu.`, pos);
    }
  }
}

export function fuehreAus(db: Datenbank, sql: string): Ergebnis | Geaendert {
  const b = lies(sql); return b.befehl === "SELECT" ? waehle(db, b) : aendere(db, b);
}
/** Für feste Abfragen im Programm: immer eine Auswahl. */
export function frage(db: Datenbank, sql: string): Ergebnis {
  const e = fuehreAus(db, sql); if (e.art !== "auswahl") throw new Error("Hier gehört ein SELECT hin."); return e;
}
