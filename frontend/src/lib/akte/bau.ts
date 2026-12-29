/** Der Baukasten: Blöcke → SQL-Text. Mehrere Reihen heißen UND, mehrere Bedingungen in einer Reihe ODER. */
import { SPALTEN, KOEPFE, SHIRTS, STAENDE } from "./daten";
import type { Spalte } from "./sql/typen";

export type Kasten = keyof typeof SPALTEN;
export type BauOp = "=" | "<>" | "<" | "<=" | ">" | ">=" | "zwischen";
/** `spalte` immer mit Tabelle: »gaeste.kopf« */
export type Bedingung = { spalte: string; op: BauOp; wert: string; bis?: string; nicht?: boolean };
export type Bau = { von: Kasten; dazu: Kasten[]; reihen: Bedingung[][]; gruppe: string | null; ordnung: { nach: string; ab: boolean } | null };

export const bau = (b: Partial<Bau> = {}): Bau => ({ von: "gaeste", dazu: [], reihen: [], gruppe: null, ordnung: null, ...b });
export const OPS: { op: BauOp; text: string }[] = [
  { op: "=", text: "ist (=)" }, { op: "<>", text: "ist nicht (<>)" }, { op: ">=", text: "mindestens (>=)" }, { op: "<=", text: "höchstens (<=)" }, { op: ">", text: "mehr als (>)" }, { op: "<", text: "weniger als (<)" }, { op: "zwischen", text: "zwischen (BETWEEN)" },
];
/** Diese Kästen hängen über einen Schlüssel zusammen */
const SCHLUESSEL: Record<string, string> = { "gaeste+besuche": "gaeste.gast_id = besuche.gast_id", "besuche+staende": "besuche.stand_id = staende.stand_id" };
export const schluesselZu = (a: Kasten, b: Kasten) => SCHLUESSEL[`${a}+${b}`] ?? SCHLUESSEL[`${b}+${a}`] ?? null;
export const kaesten = (b: Bau): Kasten[] => [b.von, ...b.dazu];
/** Welche Kästen lassen sich als Nächstes dazunehmen? */
export const moeglich = (b: Bau): Kasten[] => (Object.keys(SPALTEN) as Kasten[]).filter(k => !kaesten(b).includes(k) && kaesten(b).some(a => schluesselZu(a, k)));

export function spalteVon(voll: string): Spalte & { kasten: Kasten } {
  const [k, s] = voll.split(".") as [Kasten, string]; return { ...SPALTEN[k].find(x => x.name === s)!, kasten: k };
}
export const spaltenVon = (b: Bau): string[] => kaesten(b).flatMap(k => SPALTEN[k].map(s => `${k}.${s.name}`));
/** Feste Auswahl statt Tippen, wo es wenige Werte gibt */
export function auswahlFuer(voll: string): string[] | null {
  return ({ "gaeste.shirt": [...SHIRTS], "gaeste.kopf": [...KOEPFE], "gaeste.klasse": ["5", "6", "7", "8", "9", "10"], "staende.name": STAENDE.map(s => s[0]), "staende.ort": [...new Set(STAENDE.map(s => s[1]))] } as Record<string, string[]>)[voll] ?? null;
}
export const startWert = (voll: string) => auswahlFuer(voll)?.[0] ?? (spalteVon(voll).art === "zeit" ? "15:00" : spalteVon(voll).art === "zahl" ? (voll === "gaeste.groesse" ? "150" : "1") : "");
export const neueBedingung = (b: Bau): Bedingung => { const spalte = b.von === "gaeste" ? "gaeste.klasse" : b.von === "besuche" ? "besuche.stand_id" : "staende.name"; return { spalte, op: "=", wert: startWert(spalte) }; };

const kurz = (voll: string, mehrere: boolean) => (mehrere ? voll : voll.split(".")[1]);
const fest = (voll: string, w: string) => (spalteVon(voll).art === "zahl" ? String(Number(w.replace(",", ".")) || 0) : `'${w.replaceAll("'", "''")}'`);
function bedingungSql(c: Bedingung, mehrere: boolean): string {
  const s = kurz(c.spalte, mehrere), t = c.op === "zwischen" ? `${s} BETWEEN ${fest(c.spalte, c.wert)} AND ${fest(c.spalte, c.bis ?? c.wert)}` : `${s} ${c.op} ${fest(c.spalte, c.wert)}`;
  return c.nicht ? `NOT ${t}` : t;
}

/** SQL zeilenweise; `teil` sagt, welcher Block dazugehört (zum Hervorheben) */
export function sqlZeilen(b: Bau): { teil: string; text: string }[] {
  const m = b.dazu.length > 0, z: { teil: string; text: string }[] = [], g = b.gruppe && kurz(b.gruppe, m), reihen = b.reihen.map((r, i) => ({ r, i })).filter(x => x.r.length);
  z.push({ teil: "gruppe", text: `SELECT ${g ? `${g}, COUNT(*)` : "*"}` }, { teil: "von", text: `FROM ${b.von}` });
  const da: Kasten[] = [b.von]; for (const k of b.dazu) { z.push({ teil: k, text: `JOIN ${k} ON ${da.map(a => schluesselZu(a, k)).find(Boolean)}` }); da.push(k); }
  reihen.forEach(({ r, i }, n) => { const t = r.map(c => bedingungSql(c, m)).join(" OR "); z.push({ teil: `reihe${i}`, text: `${n ? "  AND" : "WHERE"} ${r.length > 1 && reihen.length > 1 ? `(${t})` : t}` }); });
  if (g) z.push({ teil: "gruppe", text: `GROUP BY ${g}` });
  if (b.ordnung && (b.gruppe ? ["COUNT(*)", b.gruppe].includes(b.ordnung.nach) : b.ordnung.nach !== "COUNT(*)")) z.push({ teil: "ordnung", text: `ORDER BY ${b.ordnung.nach === "COUNT(*)" ? "COUNT(*)" : kurz(b.ordnung.nach, m)}${b.ordnung.ab ? " DESC" : ""}` });
  return z;
}
export const sql = (b: Bau) => sqlZeilen(b).map(z => z.text).join("\n");
/** Einen Kasten weglegen: Alles, was an ihm hing, fällt mit weg */
export function ohneKasten(b: Bau, k: Kasten): Bau {
  let dazu = b.dazu.filter(x => x !== k); const da: Kasten[] = [b.von]; dazu = dazu.filter(x => { const ok = da.some(a => schluesselZu(a, x)); if (ok) da.push(x); return ok; });
  const bleibt = (v: string | null) => !!v && da.includes(v.split(".")[0] as Kasten);
  return { ...b, dazu, reihen: b.reihen.map(r => r.filter(c => bleibt(c.spalte))).filter(r => r.length), gruppe: bleibt(b.gruppe) ? b.gruppe : null, ordnung: b.ordnung && (b.ordnung.nach === "COUNT(*)" || bleibt(b.ordnung.nach)) ? b.ordnung : null };
}
