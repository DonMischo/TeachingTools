"use client";
/** Kleine Teile, die mehrere Blätter der Akte benutzen: Zettel, SQL-Text, SQL-Feld, Tabellen. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { KORALLE, PAPIER, TINTE } from "@/lib/akte/farben";
import { SCHLUESSELWOERTER, zerlege } from "@/lib/akte/sql/lesen";
import type { Datenbank, Ergebnis, Tabelle } from "@/lib/akte/sql/typen";

/** Ein Blatt aus der Akte: immer helles Papier mit dunkler Tinte, in jedem Theme */
export function Zettel({ kopf, children, stempel }: { kopf?: ReactNode; children: ReactNode; stempel?: string }) {
  return (
    <div className="relative rounded-sm p-4 pt-3 shadow-md" style={{ background: PAPIER, color: TINTE, borderTop: `6px solid ${KORALLE}` }}>
      {kopf && <p className={`text-xs font-black uppercase tracking-widest ${stempel ? "pr-28" : ""}`}>{kopf}</p>}
      {children}
      {stempel && <span className="pointer-events-none absolute -top-2 right-3 rotate-6 border-[3px] px-2 py-0.5 text-sm font-black uppercase tracking-widest" style={{ color: KORALLE, borderColor: KORALLE, background: PAPIER }}>{stempel}</span>}
    </div>
  );
}

/** SQL mit hervorgehobenen Schlüsselwörtern; `fehler` unterstreicht ab dieser Stelle ein Wort */
function gefaerbt(sql: string, fehler?: number | null): ReactNode[] {
  let z; try { z = zerlege(sql, true); } catch { return [sql]; }
  const aus: ReactNode[] = []; let i = 0;
  z.forEach((t, k) => {
    if (t.pos > i) aus.push(sql.slice(i, t.pos)); const roh = sql.slice(t.pos, t.ende), wort = t.art === "wort" && (SCHLUESSELWOERTER.has(t.wert.toUpperCase()) || /^(count|min|max|avg|sum)$/i.test(t.wert));
    aus.push(<span key={k} className={`${wort ? "text-accent" : t.art === "text" ? "text-ok" : t.art === "zahl" ? "text-info" : ""} ${fehler === t.pos ? "underline decoration-bad decoration-wavy" : ""}`}>{roh}</span>); i = t.ende;
  });
  aus.push(sql.slice(i)); return aus;
}
export function SqlText({ zeilen, hell }: { zeilen: { teil: string; text: string }[]; hell?: string | null }) {
  return <pre className="overflow-x-auto rounded-lg border border-line bg-page p-3 font-mono text-sm leading-6" aria-label="Deine Abfrage als SQL">{zeilen.map((z, i) => <div key={i} className={`-mx-1 whitespace-pre-wrap rounded px-1 ${hell === z.teil ? "bg-accent/20" : ""}`}>{gefaerbt(z.text)}</div>)}</pre>;
}

export function SqlFeld({ wert, onWert, onLos, fehler, label = "SQL schreiben", reihen = 6 }: { wert: string; onWert: (s: string) => void; onLos: () => void; fehler?: number | null; label?: string; reihen?: number }) {
  const feld = useRef<HTMLTextAreaElement>(null), schatten = useRef<HTMLPreElement>(null);
  const setze = (w: string) => { const f = feld.current; if (!f) return; const a = f.selectionStart, b = f.selectionEnd, vor = wert.slice(0, a), leer = vor && !/[\s(.'%]$/.test(vor) && !/^[),.]/.test(w) ? " " : "", neu = vor + leer + w + wert.slice(b); onWert(neu); requestAnimationFrame(() => { f.focus(); f.selectionStart = f.selectionEnd = (vor + leer + w).length; }); };
  const mass = "whitespace-pre-wrap break-words p-3 font-mono text-base leading-6";
  return (
    <div className="flex flex-col gap-2" data-lexi="aus">
      <div className="relative rounded-lg border border-line bg-page focus-within:border-accent">
        <pre ref={schatten} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${mass}`}>{gefaerbt(wert, fehler)}{"\n"}</pre>
        <textarea ref={feld} aria-label={label} value={wert} rows={Math.max(reihen, wert.split("\n").length)} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" maxLength={2000}
          onChange={e => onWert(e.target.value)} onScroll={e => { if (schatten.current) schatten.current.scrollTop = e.currentTarget.scrollTop; }} onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onLos(); } }}
          className={`relative block w-full resize-none bg-transparent text-transparent caret-accent outline-none ${mass}`} />
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Wörter einsetzen">
        {["SELECT", "*", "FROM", "WHERE", "AND", "OR", "NOT", "( )", "= ''", "BETWEEN", "LIKE", "JOIN", "ON", "GROUP BY", "COUNT(*)", "ORDER BY", "DESC", "LIMIT"].map(w => <button key={w} type="button" onClick={() => setze(w)} className="rounded border border-line bg-surface px-2 py-1 font-mono text-xs hover:border-accent">{w}</button>)}
      </div>
    </div>
  );
}

const kopfZeichen = (t: Tabelle, s: string) => { const x = t.spalten.find(y => y.name === s); return x?.schluessel ? "🔑 " : x?.zeigtAuf ? "🔗 " : ""; };
/** Die Kästen der Datenbank und das Ergebnis der letzten Abfrage. Zeilen mit einem Gast lassen sich anwählen. */
export function Daten({ db, ergebnis, gewaehlt = null, onWaehle }: { db: Datenbank; ergebnis: Ergebnis | null; gewaehlt?: number | null; onWaehle?: (id: number | null) => void }) {
  const [offen, setOffen] = useState("ergebnis"), da = offen === "ergebnis" && !ergebnis ? db.tabellen[0].name : offen, t = db.tabellen.find(x => x.name === da), gaeste = db.tabellen.find(x => x.name === "gaeste"), aktiv = useRef<HTMLTableRowElement>(null), kiste = useRef<HTMLDivElement>(null);
  const zeilen = useMemo(() => {
    if (t) return t.zeilen.map(z => ({ werte: t.spalten.map(s => z[s.name]), gast: t.spalten.some(s => s.name === "gast_id") ? Number(z.gast_id) : null }));
    return (ergebnis?.zeilen ?? []).map(z => { const g = z.herkunft.gaeste, b = z.herkunft.besuche, id = g?.length === 1 ? gaeste?.zeilen[g[0]]?.gast_id : !g && b?.length === 1 ? db.tabellen.find(x => x.name === "besuche")?.zeilen[b[0]]?.gast_id : null; return { werte: z.werte, gast: id == null ? null : Number(id) }; });
  }, [t, ergebnis, gaeste, db]);
  const kopf = t ? t.spalten.map(s => ({ name: s.name, z: kopfZeichen(t, s.name) })) : (ergebnis?.spalten ?? []).map(s => ({ name: s, z: "" }));
  useEffect(() => { const z = aktiv.current, k = kiste.current; if (z && k && (z.offsetTop < k.scrollTop + 30 || z.offsetTop > k.scrollTop + k.clientHeight - 40)) k.scrollTop = z.offsetTop - k.clientHeight / 2; }, [gewaehlt]);
  return (
    <section className="card flex min-w-0 flex-col gap-2 p-3" aria-label="Tabellen">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Kasten öffnen">
        {ergebnis && <button type="button" aria-pressed={da === "ergebnis"} onClick={() => setOffen("ergebnis")} className={`chip ${da === "ergebnis" ? "chip-on" : ""}`}>📄 Ergebnis ({ergebnis.zeilen.length})</button>}
        {db.tabellen.map(x => <button key={x.name} type="button" aria-pressed={da === x.name} onClick={() => setOffen(x.name)} className={`chip ${da === x.name ? "chip-on" : ""}`}>🗃️ {x.name} ({x.zeilen.length})</button>)}
      </div>
      <div ref={kiste} className="relative max-h-72 overflow-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Zeilen">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 bg-surface"><tr>{kopf.map((k, i) => <th key={i} scope="col" className="whitespace-nowrap border-b border-line px-2 py-1 text-left font-mono text-xs text-muted">{k.z}{k.name}</th>)}</tr></thead>
          <tbody>{zeilen.slice(0, 400).map((z, i) => {
            const wahl = z.gast !== null && z.gast === gewaehlt, klick = z.gast !== null && onWaehle;
            return <tr key={i} ref={wahl ? aktiv : undefined} aria-selected={wahl} className={`${wahl ? "bg-accent/20" : "odd:bg-page/40"} ${klick ? "cursor-pointer hover:bg-surface-hover" : ""}`} onClick={klick ? () => onWaehle(wahl ? null : z.gast) : undefined}>
              {z.werte.map((w, j) => <td key={j} className="whitespace-nowrap px-2 py-1">{j === 0 && klick ? <button type="button" className="font-mono underline decoration-dotted underline-offset-2" aria-label={`Zeile ${i + 1} auf dem Hof zeigen`}>{String(w ?? "–")}</button> : String(w ?? "–")}</td>)}
            </tr>;
          })}</tbody>
        </table>
        {!zeilen.length && <p className="p-3 text-sm text-muted">Keine Zeile passt.</p>}
      </div>
      {t && t.spalten.some(s => s.schluessel) && <p className="text-xs text-muted">🔑 Schlüssel: jede Nummer nur einmal.{t.spalten.some(s => s.zeigtAuf) ? " 🔗 Verweis: zeigt auf den Schlüssel einer anderen Tabelle." : ""}</p>}
    </section>
  );
}
