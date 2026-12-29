"use client";
/** Blatt »SQL«: acht Aufgaben von Hand, danach frei ausprobieren (auch ändern, auf einer Kopie). */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useSimMelden } from "@/hooks/useSimStand";
import { AUFGABEN } from "@/lib/akte/aufgaben";
import { FEST, PROBE } from "@/lib/akte/fall";
import { pruefeAbfrage } from "@/lib/akte/pruefen";
import { dazu, type BlattProps } from "@/lib/akte/sitzung";
import { fuehreAus } from "@/lib/akte/sql/rechnen";
import { SqlFehler, type Datenbank, type Ergebnis } from "@/lib/akte/sql/typen";
import { Schulhof } from "./Schulhof";
import { Daten, SqlFeld } from "./teile";

const FREI = "SELECT shirt, COUNT(*)\nFROM gaeste\nWHERE kopf = 'Kappe'\nGROUP BY shirt\nORDER BY COUNT(*) DESC";
type Meldung = { text: string; ton: "ok" | "warn" | "bad" } | null;

export default function SqlBlatt({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [nr, setNr] = useState(() => Math.max(0, AUFGABEN.findIndex(a => !fortschritt.sql.includes(a.id)))), a = AUFGABEN[nr] as (typeof AUFGABEN)[number] | undefined;
  const [texte, setTexte] = useState<Record<string, string>>({}), schluessel = a?.id ?? "frei", text = texte[schluessel] ?? (a ? "" : FREI);
  const [db, setDb] = useState<Datenbank>(FEST), [ergebnis, setErgebnis] = useState<Ergebnis | null>(null), [meldung, setMeldung] = useState<Meldung>(null), [pos, setPos] = useState<number | null>(null), [gewaehlt, setGewaehlt] = useState<number | null>(null), [fehler, setFehler] = useState(0), [tipp, setTipp] = useState(false);
  const gehe = (i: number) => { setNr(i); setErgebnis(null); setMeldung(null); setPos(null); setFehler(0); setTipp(false); setDb(FEST); };
  const los = () => {
    setPos(null);
    if (a) {
      const u = pruefeAbfrage(text, a.ziel, FEST, PROBE); setErgebnis(u.ergebnis ?? null); setPos(u.pos ?? null); setMeldung(u.ok ? { text: `Stimmt. ${u.ergebnis!.zeilen.length} ${u.ergebnis!.zeilen.length === 1 ? "Zeile" : "Zeilen"}.`, ton: "ok" } : { text: u.text, ton: u.pos === undefined ? "warn" : "bad" });
      melden.geloest("sql", u.ok, `${a.titel}: ${text.replace(/\s+/g, " ")}`.slice(0, 300)); if (u.ok) { aendere(f => ({ ...f, sql: dazu(f.sql, a.id) })); setFehler(0); setTipp(false); } else setFehler(f => f + 1); return;
    }
    try {
      const e = fuehreAus(db, text); if (e.art === "auswahl") { setErgebnis(e); setMeldung({ text: `${e.zeilen.length} ${e.zeilen.length === 1 ? "Zeile" : "Zeilen"}.`, ton: "ok" }); } else { setDb(e.db); setErgebnis(null); setMeldung({ text: `${e.anzahl} ${e.anzahl === 1 ? "Datensatz" : "Datensätze"} ${{ INSERT: "eingefügt", UPDATE: "geändert", DELETE: "gelöscht" }[e.befehl.befehl]}.`, ton: "ok" }); }
      melden.erkundet(`Frei: ${text.replace(/\s+/g, " ")}`.slice(0, 300), "frei");
    } catch (x) { if (!(x instanceof SqlFehler)) throw x; setMeldung({ text: x.message, ton: "bad" }); setPos(x.pos); }
  };
  useHilfeAngebot({ wann: !!a && fehler >= 3 && !tipp, schluessel: `akte-sql-${schluessel}`, text: "Soll ich dir einen Tipp geben?", ja: "💡 Ja, bitte", onJa: () => setTipp(true) });
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Aufgaben" className="flex flex-wrap gap-1.5">
        {AUFGABEN.map((x, i) => <button key={x.id} type="button" aria-current={i === nr ? "step" : undefined} onClick={() => gehe(i)} className={`chip ${i === nr ? "chip-on" : ""}`}>{fortschritt.sql.includes(x.id) ? "✔" : i + 1} <span className={i === nr ? "" : "max-md:sr-only"}>{x.titel}</span></button>)}
        <button type="button" aria-current={!a ? "step" : undefined} onClick={() => gehe(AUFGABEN.length)} className={`chip ${!a ? "chip-on" : ""}`}>🧪 Frei</button>
      </nav>
      <div className="grid gap-4 lg:grid-cols-[minmax(20rem,28rem)_minmax(0,1fr)]">
        <section className="card flex flex-col gap-3 self-start p-4" aria-label="Aufgabe">
          {a ? <><h2 className="text-lg font-black">{a.titel}</h2><p>{a.text}</p></> : <><h2 className="text-lg font-black">Frei ausprobieren</h2><p className="text-sm">Frag, was du willst. Auch INSERT, UPDATE und DELETE gehen: Du arbeitest auf einer Kopie.</p></>}
          <SqlFeld key={schluessel} wert={text} onWert={t => { setTexte(x => ({ ...x, [schluessel]: t })); setPos(null); }} onLos={los} fehler={pos} />
          <div className="flex flex-wrap gap-2"><button type="button" className="btn-primary" onClick={los}>▶ Ausführen</button>{a && !text && <button type="button" className="btn-secondary" onClick={() => setTexte(x => ({ ...x, [schluessel]: a.geruest }))}>🦴 Gerüst</button>}{a && !tipp && <button type="button" className="btn-secondary" onClick={() => setTipp(true)}>💡 Tipp</button>}{!a && db !== FEST && <button type="button" className="btn-secondary" onClick={() => { setDb(FEST); setErgebnis(null); setMeldung(null); }}>↺ Alles wie am Anfang</button>}</div>
          <p className="text-xs text-muted">Strg + Enter führt auch aus.</p>
          <div aria-live="polite">{meldung && <p className={`text-sm font-bold ${{ ok: "text-ok", warn: "text-warn", bad: "text-bad" }[meldung.ton]}`}>{{ ok: "✔", warn: "✋", bad: "⚠️" }[meldung.ton]} {meldung.text}</p>}{a && meldung?.ton === "ok" && <button type="button" className="btn-primary mt-2" onClick={() => gehe(nr + 1)}>{nr + 1 < AUFGABEN.length ? "Nächste Aufgabe →" : "Frei ausprobieren →"}</button>}</div>
          <Tipp text={a && tipp ? a.tipp : null} titel="💡 Tipp" />
        </section>
        <div className="flex min-w-0 flex-col gap-4"><Schulhof db={db} ergebnis={ergebnis} gewaehlt={gewaehlt} onWaehle={setGewaehlt} schild={z => `${z.gast_id} · ${z.name}`} /><Daten db={db} ergebnis={ergebnis} gewaehlt={gewaehlt} onWaehle={setGewaehlt} /></div>
      </div>
    </div>
  );
}
