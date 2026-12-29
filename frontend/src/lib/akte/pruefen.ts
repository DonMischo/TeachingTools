/**
 * Stimmt eine Abfrage? Verglichen wird, welche Datensätze sie findet, nicht wie sie geschrieben ist. Dieselbe Abfrage muss
 * auch auf einem zweiten Fest mit anderen Gästen stimmen, sonst war es Zufall oder abgeschrieben.
 */
import { fuehreAus, frage, vergleiche } from "./sql/rechnen";
import { SqlFehler, type Datenbank, type Ergebnis, type Wert, type Zeile } from "./sql/typen";

export type Ziel = {
  /** Musterabfrage */ muster: string;
  /** An diesen Tabellen wird verglichen */ schau: string[];
  /** Auch die Reihenfolge zählt */ ordnung?: boolean;
  /** Ergebniszeilen sind Gruppen */ gruppen?: boolean;
  /** Diese Spalten sollen dastehen, und nur sie */ spalten?: string[];
};
export type Urteil = { ok: boolean; text: string; pos?: number; ergebnis?: Ergebnis; /** Gäste (gast_id), die zu viel sind */ zuviel?: number[] };

const schluessel = (e: Ergebnis, z: Ziel) => e.zeilen.map(r => JSON.stringify(z.schau.map(t => [...(r.herkunft[t] ?? [])].sort((a, b) => a - b))));
const steckbrief = (g: Zeile) => `Nr. ${g.gast_id} (${g.kopf === "keine" ? "nichts auf dem Kopf" : g.kopf}, ${g.shirt}, Klasse ${g.klasse}, ${g.groesse} cm)`;
const besuchText = (b: Zeile) => `Besuch ${b.besuch_id} (Stand ${b.stand_id}, ${b.zeit} Uhr)`;

function vergleich(db: Datenbank, e: Ergebnis, z: Ziel): { ok: boolean; text: string; zuviel?: number[] } {
  const m = frage(db, z.muster), soll = schluessel(m, z), ist = schluessel(e, z), S = new Set(soll), I = new Set(ist);
  const fehlt = [...S].filter(k => !I.has(k)), viel = [...I].filter(k => !S.has(k));
  if (z.gruppen && !e.gruppiert) return { ok: false, text: "Hier sollst du zählen: Fasse die Zeilen mit GROUP BY zu Gruppen zusammen." };
  if (fehlt.length || viel.length) {
    const t = z.schau[0], erst = (k: string) => (JSON.parse(k) as number[][])[0]?.[0], zeilen = db.tabellen.find(x => x.name === t)!.zeilen;
    const wer = (k: string) => { const r = zeilen[erst(k)]; return !r ? "" : t === "gaeste" ? steckbrief(r) : t === "besuche" ? besuchText(r) : `Stand ${r.stand_id}`; };
    const zuviel = t === "gaeste" ? viel.map(k => Number(zeilen[erst(k)]?.gast_id)).filter(Number.isFinite) : [];
    if (!e.zeilen.length) return { ok: false, text: "Niemand bleibt übrig. Schließen sich zwei Bedingungen gegenseitig aus?" };
    if (z.gruppen) return { ok: false, text: "Die Gruppen stimmen noch nicht. Wonach sollst du gruppieren, und welche Zeilen dürfen mitzählen?" };
    if (viel.length) return { ok: false, zuviel, text: `${viel.length === 1 ? "Einer ist" : `${viel.length} sind`} zu viel, zum Beispiel ${wer(viel[0])}.${fehlt.length ? ` Und ${fehlt.length} ${fehlt.length === 1 ? "fehlt" : "fehlen"}.` : ""}` };
    return { ok: false, text: `${fehlt.length === 1 ? "Einer fehlt" : `${fehlt.length} fehlen`}, zum Beispiel ${wer(fehlt[0])}.` };
  }
  if (z.ordnung) {
    const rang = new Map<string, Wert>(m.zeilen.map((r, i) => [soll[i], r.rang[0]])), ab = m.befehl.ordnung[0].ab;
    const schief = ist.some((k, i) => { if (!i) return false; const c = vergleiche(rang.get(ist[i - 1])!, rang.get(k)!); return ab ? c < 0 : c > 0; });
    if (schief) return { ok: false, text: "Die Richtigen hast du gefunden, aber die Reihenfolge stimmt noch nicht. Hilft ORDER BY, vielleicht mit DESC?" };
  }
  if (z.spalten) {
    const da = e.spalten.map(s => s.split(".").pop()!), fehlen = z.spalten.filter(s => !da.includes(s));
    if (fehlen.length) return { ok: false, text: `Im Ergebnis fehlt noch die Spalte ${fehlen.join(" und ")}.` };
    if (da.length > z.spalten.length) return { ok: false, text: `Fast. Gefragt ist nur: ${z.spalten.join(", ")}.` };
  }
  return { ok: true, text: "" };
}

export function pruefeAbfrage(sql: string, z: Ziel, db: Datenbank, probe: Datenbank): Urteil {
  try {
    const e = fuehreAus(db, sql);
    if (e.art !== "auswahl") return { ok: false, text: "Diese Aufgabe fragt nur nach. Benutze SELECT, nicht INSERT, UPDATE oder DELETE." };
    const mit = [e.befehl.von, ...e.befehl.dazu.map(d => d.quelle)].map(q => q.tabelle), fehlt = z.schau.find(t => !mit.includes(t));
    if (fehlt) return { ok: false, ergebnis: e, text: `Dafür brauchst du die Tabelle »${fehlt}«.` };
    const u = vergleich(db, e, z); if (!u.ok) return { ...u, ergebnis: e };
    const zweite = fuehreAus(probe, sql);
    if (zweite.art === "auswahl" && !vergleich(probe, zweite, z).ok) return { ok: false, ergebnis: e, text: "Die Richtigen, aber nur zufällig. Mit anderen Gästen käme etwas Falsches heraus. Frag nach dem, was in der Aussage steht." };
    return { ok: true, text: "", ergebnis: e };
  } catch (x) {
    if (x instanceof SqlFehler) return { ok: false, text: x.message, pos: x.pos };
    throw x;
  }
}
