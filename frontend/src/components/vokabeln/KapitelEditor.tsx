"use client";
/**
 * Ein Kapitel bearbeiten: Wörter, Sätze mit Lücken, Grammatikthemen; Import aus Tabelle, Liste oder JSON.
 * Speichern geht über den Server (dort gilt dieselbe Prüfung). Die Hinweise »unbekannte Wörter« sind
 * nur Hinweise (siehe lib/vokabeln/woerterbuch.ts).
 */
import { useMemo, useState } from "react";
import { herunterladen } from "@/lib/docx";
import {
  ARTEN, LUECKEN_TYPEN, type Art, type Eintrag, type Kapitel, type Luecke, type Satzaufgabe, type Sprache,
} from "@/lib/vokabeln/typen";
import {
  alsMarkierung, ausMarkierung, dateiText, ausTabelle, ausText, ausZeilen, kapitelAlsText, neuerEintrag, pruefeKapitel,
} from "@/lib/vokabeln/satz";
import DateiWahl from "./DateiWahl";
import { pruefeSatzWoerter, type Band } from "@/lib/vokabeln/woerterbuch";

type Reiter = "woerter" | "saetze" | "grammatik" | "import" | "json";
const REITER: [Reiter, string][] = [["woerter", "✏️ Wörter"], ["saetze", "🧩 Sätze mit Lücken"], ["grammatik", "📘 Grammatik"], ["import", "📥 Import"], ["json", "{ } JSON"]];

export default function KapitelEditor({ start, sprache, vorher, speichern, abbrechen }: {
  start: Kapitel;
  sprache: Sprache;
  /** Alle Bände davor und die Kapitel davor im eigenen Band (für »unbekannte Wörter«). */
  vorher: Band[];
  speichern: (k: Kapitel) => Promise<string[] | null>;
  abbrechen: () => void;
}) {
  const [k, setK] = useState<Kapitel>(start);
  const [reiter, setReiter] = useState<Reiter>("woerter");
  const [fehler, setFehler] = useState<string[]>([]);
  const [arbeitet, setArbeitet] = useState(false);
  const [geaendert, setGeaendert] = useState(false);
  const aendern = (f: (k: Kapitel) => Kapitel) => { setK(f); setGeaendert(true); };

  const baende: Band[] = useMemo(() => {
    const letzter = vorher[vorher.length - 1];
    const eigen = letzter ? { ...letzter, kapitel: [...letzter.kapitel.filter(x => x.nr !== k.nr), k] } : { titel: "", kapitel: [k] };
    return [...vorher.slice(0, -1), eigen];
  }, [vorher, k]);

  const hatArtikel = sprache.artikel.length > 0;

  async function sichern() {
    setArbeitet(true); setFehler([]);
    const p = pruefeKapitel({ ...k, eintraege: k.eintraege.filter(e => e.fremd.trim() || e.deutsch.some(d => d.trim())) });
    if (!p.wert) { setFehler(p.fehler); setArbeitet(false); return; }
    const f = await speichern(p.wert);
    if (f) setFehler(f); else setGeaendert(false);
    setArbeitet(false);
  }

  return (
    <section className="card p-4 flex flex-col gap-4" aria-label={`Kapitel ${k.nr} bearbeiten`}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="w-24"><span className="label">Nr.</span>
          <input className="input w-full" type="number" min={1} max={999} value={k.nr} onChange={e => aendern(x => ({ ...x, nr: Number(e.target.value) || 1 }))} />
        </label>
        <label className="flex-1 min-w-56"><span className="label">Titel</span>
          <input className="input w-full" value={k.titel} maxLength={120} onChange={e => aendern(x => ({ ...x, titel: e.target.value }))} />
        </label>
        <div className="flex gap-2">
          <button className="btn-primary" disabled={arbeitet || !geaendert} onClick={sichern}>💾 Speichern</button>
          <button className="btn-secondary" onClick={() => { if (!geaendert || window.confirm("Änderungen verwerfen?")) abbrechen(); }}>Schließen</button>
        </div>
      </div>
      {start.nr !== k.nr && start.eintraege.length > 0 && (
        <p className="text-xs text-bad">Achtung: Wer in diesem Kapitel schon geübt hat, verliert beim Umnummerieren den Lernstand dieser Wörter.</p>
      )}
      {fehler.length > 0 && (
        <ul className="text-sm text-bad list-disc pl-5" role="alert">{fehler.slice(0, 12).map((f, i) => <li key={i}>{f}</li>)}{fehler.length > 12 && <li>… und {fehler.length - 12} weitere</li>}</ul>
      )}
      <nav className="inline-flex flex-wrap rounded-xl border border-line p-1 bg-surface self-start" aria-label="Bereich">
        {REITER.map(([id, text]) => (
          <button key={id} className={`px-3 py-1.5 rounded-lg text-sm font-bold ${reiter === id ? "bg-accent text-accent-fg" : ""}`} aria-pressed={reiter === id} onClick={() => setReiter(id)}>{text}</button>
        ))}
      </nav>

      {reiter === "woerter" && <Woerter k={k} aendern={aendern} sprache={sprache} hatArtikel={hatArtikel} />}
      {reiter === "saetze" && <Saetze k={k} aendern={aendern} sprache={sprache} baende={baende} />}
      {reiter === "grammatik" && <GrammatikListe k={k} aendern={aendern} />}
      {reiter === "import" && <Import k={k} aendern={aendern} gehe={() => setReiter("woerter")} />}
      {reiter === "json" && <Json k={k} setze={n => { setK(n); setGeaendert(true); }} />}
    </section>
  );
}

// ── Wörter ───────────────────────────────────────────────────────────

function Woerter({ k, aendern, sprache, hatArtikel }: { k: Kapitel; aendern: (f: (k: Kapitel) => Kapitel) => void; sprache: Sprache; hatArtikel: boolean }) {
  const setze = (i: number, p: Partial<Eintrag>) => aendern(x => ({ ...x, eintraege: x.eintraege.map((e, j) => (j === i ? { ...e, ...p } : e)) }));
  return (
    <div className="flex flex-col gap-2">
      {k.eintraege.length === 0 && <p className="text-sm text-muted">Noch keine Wörter. Mit „＋ Wort“ anfangen oder unter „Import“ eine Liste einfügen.</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[56rem]">
          <thead><tr className="text-left text-xs text-muted">
            <th className="w-48">{sprache.name}</th>{hatArtikel && <th className="w-24">Artikel</th>}<th className="w-24">Art</th>
            <th>Deutsch (mehrere mit |)</th><th>Formen (mit ,)</th><th>Beispielsatz</th><th>Eselsbrücke</th><th className="w-8" />
          </tr></thead>
          <tbody>
            {k.eintraege.map((e, i) => (
              <tr key={e.id} className="align-top">
                <td className="pr-1"><input className="input w-full" aria-label={`Wort ${i + 1}`} value={e.fremd} onChange={ev => setze(i, { fremd: ev.target.value })} /></td>
                {hatArtikel && <td className="pr-1">
                  <input className="input w-full" list={`artikel-${sprache.code}`} aria-label={`Artikel ${i + 1}`} value={e.artikel} onChange={ev => setze(i, { artikel: ev.target.value })} disabled={e.art !== "nomen"} />
                </td>}
                <td className="pr-1">
                  <select className="input w-full" aria-label={`Art ${i + 1}`} value={e.art} onChange={ev => setze(i, { art: ev.target.value as Art })}>{ARTEN.map(a => <option key={a}>{a}</option>)}</select>
                </td>
                <td className="pr-1"><input className="input w-full" aria-label={`Deutsch ${i + 1}`} value={e.deutsch.join("|")} onChange={ev => setze(i, { deutsch: ev.target.value.split("|") })} /></td>
                <td className="pr-1"><input className="input w-full" aria-label={`Formen ${i + 1}`} value={e.formen.join(",")} onChange={ev => setze(i, { formen: ev.target.value.split(",") })} /></td>
                <td className="pr-1"><input className="input w-full" aria-label={`Beispiel ${i + 1}`} value={e.bsp} onChange={ev => setze(i, { bsp: ev.target.value })} /></td>
                <td className="pr-1"><input className="input w-full" aria-label={`Eselsbrücke ${i + 1}`} value={e.hilfe} onChange={ev => setze(i, { hilfe: ev.target.value })} /></td>
                <td><button className="text-bad" aria-label={`Wort ${i + 1} löschen`} onClick={() => aendern(x => ({ ...x, eintraege: x.eintraege.filter((_, j) => j !== i) }))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hatArtikel && <datalist id={`artikel-${sprache.code}`}>{sprache.artikel.map(a => <option key={a} value={a} />)}</datalist>}
      <button className="btn-secondary self-start" onClick={() => aendern(x => ({ ...x, eintraege: [...x.eintraege, neuerEintrag(x.eintraege)] }))}>＋ Wort</button>
    </div>
  );
}

// ── Sätze ────────────────────────────────────────────────────────────

/** Neue Markierung übernehmen, die Einstellungen der Lücken (Typ, Ablenker …) bleiben nach Stelle erhalten. */
export function mitMarkierung(alt: Satzaufgabe, text: string): Satzaufgabe {
  const neu = ausMarkierung(text, "", alt.id);
  if (!neu) return { ...alt, satz: text.replace(/\s+/g, " "), luecken: [] };
  const luecken: Luecke[] = neu.luecken.map((g, i) => {
    const o = alt.luecken[i];
    return o ? { ...o, nr: g.nr, antwort: g.antwort, lemma: g.lemma || o.lemma, typ: g.lemma && o.typ === "wort" ? "form" : o.typ } : g;
  });
  return { ...alt, satz: neu.satz, luecken };
}

function Saetze({ k, aendern, sprache, baende }: { k: Kapitel; aendern: (f: (k: Kapitel) => Kapitel) => void; sprache: Sprache; baende: Band[] }) {
  const setze = (i: number, f: (s: Satzaufgabe) => Satzaufgabe) => aendern(x => ({ ...x, saetze: x.saetze.map((s, j) => (j === i ? f(s) : s)) }));
  // Der Text im Feld bleibt, wie getippt, bis das Feld verlassen wird (sonst springt die Schreibmarke)
  const [roh, setRoh] = useState<Record<number, string>>({});
  const neu = () => aendern(x => {
    let n = x.saetze.length + 1;
    while (x.saetze.some(s => s.id === `s${n}`)) n++;
    return { ...x, saetze: [...x.saetze, { id: `s${n}`, satz: "", uebersetzung: "", luecken: [] }] };
  });
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        Die Lücke steht in eckigen Klammern, die Grundform dahinter in runden: <code>Yesterday we [went](go) to the zoo.</code>
        Ohne runde Klammer ist es ein Funktionswort (Artikel, Präposition …).
      </p>
      {k.saetze.map((s, i) => {
        const text = roh[i] ?? alsMarkierung(s);
        const unbekannt = pruefeSatzWoerter(s.satz, s.luecken.map(g => g.antwort), baende, k.nr, sprache);
        return (
          <div key={s.id} className="border border-line rounded-lg p-3 flex flex-col gap-2">
            <div className="flex gap-2">
              <input className="input flex-1" aria-label={`Satz ${i + 1}`} value={text}
                onChange={e => { setRoh(r => ({ ...r, [i]: e.target.value })); setze(i, a => mitMarkierung(a, e.target.value)); }}
                onBlur={() => setRoh(r => { const { [i]: _weg, ...rest } = r; return rest; })} />
              <button className="text-bad" aria-label={`Satz ${i + 1} löschen`} onClick={() => aendern(x => ({ ...x, saetze: x.saetze.filter((_, j) => j !== i) }))}>✕</button>
            </div>
            <input className="input" placeholder="Deutsche Übersetzung (hilft bei der Aufgabe)" aria-label={`Übersetzung ${i + 1}`} value={s.uebersetzung} onChange={e => setze(i, a => ({ ...a, uebersetzung: e.target.value }))} />
            {s.luecken.length === 0 && s.satz && <p className="text-xs text-bad">Keine Lücke markiert. Das Wort für die Lücke in [eckige Klammern] setzen.</p>}
            {s.luecken.map((g, j) => (
              <div key={g.nr} className="grid sm:grid-cols-[6rem_8rem_1fr_1fr] gap-2 text-sm items-center">
                <b>Lücke {g.nr}: {g.antwort}</b>
                <select className="input" aria-label={`Typ Lücke ${g.nr} in Satz ${i + 1}`} value={g.typ} onChange={e => setze(i, a => ({ ...a, luecken: a.luecken.map((x, y) => (y === j ? { ...x, typ: e.target.value as Luecke["typ"] } : x)) }))}>
                  {LUECKEN_TYPEN.map(t => <option key={t} value={t}>{t === "form" ? "Form eintippen" : t === "wahl" ? "Auswahl" : "Funktionswort"}</option>)}
                </select>
                <input className="input" list={`kat-${sprache.code}`} placeholder="Thema (z. B. past-simple)" aria-label={`Thema Lücke ${g.nr} in Satz ${i + 1}`} value={g.kategorie}
                  onChange={e => setze(i, a => ({ ...a, luecken: a.luecken.map((x, y) => (y === j ? { ...x, kategorie: e.target.value } : x)) }))} />
                <input className="input" placeholder="Fehlformen mit , (goed, gone)" aria-label={`Fehlformen Lücke ${g.nr} in Satz ${i + 1}`} value={g.ablenker.join(",")}
                  onChange={e => setze(i, a => ({ ...a, luecken: a.luecken.map((x, y) => (y === j ? { ...x, ablenker: e.target.value.split(",") } : x)) }))} />
              </div>
            ))}
            {unbekannt.length > 0 && (
              <p className="text-xs text-amber-600" role="note">⚠ Noch nicht im Wörterbuch bis Kapitel {k.nr}: <b>{unbekannt.join(", ")}</b>
                <button className="underline ml-2" onClick={() => aendern(x => ({ ...x, bekannt: [...new Set([...x.bekannt, ...unbekannt])] }))}>als bekannt markieren</button></p>
            )}
          </div>
        );
      })}
      <datalist id={`kat-${sprache.code}`}>{sprache.kategorien.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</datalist>
      <button className="btn-secondary self-start" onClick={neu}>＋ Satz</button>
    </div>
  );
}

// ── Grammatik ────────────────────────────────────────────────────────

function GrammatikListe({ k, aendern }: { k: Kapitel; aendern: (f: (k: Kapitel) => Kapitel) => void }) {
  const setze = (i: number, p: Partial<Kapitel["grammatik"][number]>) => aendern(x => ({ ...x, grammatik: x.grammatik.map((g, j) => (j === i ? { ...g, ...p } : g)) }));
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted">Neue Grammatik dieses Kapitels. Sie landet im KI-Export, damit Sätze nur diese Formen nutzen.</p>
      {k.grammatik.map((g, i) => (
        <div key={g.id} className="flex gap-2">
          <input className="input w-64" aria-label={`Grammatik ${i + 1}`} value={g.name} placeholder="z. B. Simple Past" onChange={e => setze(i, { name: e.target.value })} />
          <input className="input flex-1" aria-label={`Beispiel Grammatik ${i + 1}`} value={g.beispiel} placeholder="Beispielsatz" onChange={e => setze(i, { beispiel: e.target.value })} />
          <button className="text-bad" aria-label={`Grammatik ${i + 1} löschen`} onClick={() => aendern(x => ({ ...x, grammatik: x.grammatik.filter((_, j) => j !== i) }))}>✕</button>
        </div>
      ))}
      <button className="btn-secondary self-start" onClick={() => aendern(x => ({ ...x, grammatik: [...x.grammatik, { id: `g${x.grammatik.length + 1}-${Date.now() % 10000}`, name: "", beispiel: "" }] }))}>＋ Thema</button>
    </div>
  );
}

// ── Import ───────────────────────────────────────────────────────────

function Import({ k, aendern, gehe }: { k: Kapitel; aendern: (f: (k: Kapitel) => Kapitel) => void; gehe: () => void }) {
  const [art, setArt] = useState<"tabelle" | "zeilen" | "json">("tabelle");
  const [text, setText] = useState("");
  const vorschau = useMemo(() => {
    if (!text.trim()) return null;
    if (art === "json") { const r = ausText(text, k.nr); return { anzahl: r.datei?.art === "kapitel" ? r.datei.kapitel.eintraege.length + r.datei.kapitel.saetze.length : 0, fehler: r.datei?.art === "lehrwerk" ? ["Das ist ein ganzes Lehrwerk. Dafür gibt es auf der Bücherseite „Lehrwerk importieren“."] : r.fehler }; }
    const r = art === "tabelle" ? ausTabelle(text) : ausZeilen(text);
    return { anzahl: r.eintraege.length, fehler: r.fehler };
  }, [text, art, k.nr]);

  function uebernehmen() {
    if (!vorschau || vorschau.fehler.length) return;
    if (art === "json") {
      const r = ausText(text, k.nr);
      if (r.datei?.art !== "kapitel") return;
      const neu = r.datei.kapitel;
      aendern(x => ({ ...x, eintraege: [...x.eintraege, ...neu.eintraege.map((e, i) => ({ ...e, id: freieId(x.eintraege, e.id, i) }))],
        saetze: [...x.saetze, ...neu.saetze.map((s, i) => ({ ...s, id: freieSatzId(x.saetze, s.id, i) }))],
        grammatik: [...x.grammatik, ...neu.grammatik], bekannt: [...new Set([...x.bekannt, ...neu.bekannt])] }));
    } else {
      const r = art === "tabelle" ? ausTabelle(text) : ausZeilen(text);
      aendern(x => ({ ...x, eintraege: [...x.eintraege, ...r.eintraege.map((e, i) => ({ ...e, id: freieId(x.eintraege, "", i) }))] }));
    }
    setText(""); gehe();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2 flex-wrap">
        {([["tabelle", "Tabelle (Excel, Quizlet, Anki)"], ["zeilen", "Liste „fremd = deutsch“"], ["json", "JSON (auch von einer KI)"]] as const).map(([id, t]) => (
          <button key={id} className={`chip ${art === id ? "chip-on" : ""}`} onClick={() => setArt(id)}>{t}</button>
        ))}
      </div>
      <p className="text-xs text-muted">
        {art === "tabelle" && "Spalten: fremd, deutsch, Artikel, Beispiel. Trenner: Tab, Semikolon oder Komma. Mehrere Übersetzungen mit |."}
        {art === "zeilen" && "Eine Zeile je Wort, getrennt mit =, – oder Doppelpunkt."}
        {art === "json" && "Ein Kapitel mit eintraege und saetze. Neue Einträge werden angehängt."}
      </p>
      {art === "json" && <DateiWahl art="kapitel" geladen={t => setText(t)} fehler={m => setText(`// ${m}`)} />}
      {art !== "json" && (
        <label className="btn-secondary self-start cursor-pointer">⬆ Datei wählen (.csv, .tsv, .txt)
          <input type="file" accept=".csv,.tsv,.txt,text/plain,text/csv" hidden aria-label="Textdatei"
            onChange={async e => { const d = e.target.files?.[0]; e.target.value = ""; if (d) { try { setText(await dateiText(d)); } catch { setText(""); } } }} />
        </label>
      )}
      <textarea className="input min-h-40 font-mono text-sm" aria-label="Importtext" value={text} onChange={e => setText(e.target.value)} />
      {vorschau && (vorschau.fehler.length
        ? <ul className="text-sm text-bad list-disc pl-5">{vorschau.fehler.slice(0, 8).map((f, i) => <li key={i}>{f}</li>)}</ul>
        : <p className="text-sm text-ok">✔ {vorschau.anzahl} Einträge erkannt.</p>)}
      <button className="btn-primary self-start" disabled={!vorschau || vorschau.fehler.length > 0 || vorschau.anzahl === 0} onClick={uebernehmen}>Anhängen</button>
    </div>
  );
}

function freieId(vorhanden: Eintrag[], wunsch: string, i: number): string {
  const ids = new Set(vorhanden.map(e => e.id));
  let id = wunsch && !ids.has(wunsch) ? wunsch : "";
  let n = vorhanden.length + i + 1;
  while (!id || ids.has(id)) id = `w${n++}`;
  return id;
}
function freieSatzId(vorhanden: Satzaufgabe[], wunsch: string, i: number): string {
  const ids = new Set(vorhanden.map(e => e.id));
  let id = wunsch && !ids.has(wunsch) ? wunsch : "";
  let n = vorhanden.length + i + 1;
  while (!id || ids.has(id)) id = `s${n++}`;
  return id;
}

// ── JSON ─────────────────────────────────────────────────────────────

function Json({ k, setze }: { k: Kapitel; setze: (k: Kapitel) => void }) {
  const [text, setText] = useState(() => kapitelAlsText(k));
  const [fehler, setFehler] = useState<string[]>([]);
  return (
    <div className="flex flex-col gap-2">
      <textarea className="input min-h-72 font-mono text-xs" aria-label="JSON des Kapitels" value={text} onChange={e => setText(e.target.value)} />
      {fehler.length > 0 && <ul className="text-sm text-bad list-disc pl-5">{fehler.slice(0, 8).map((f, i) => <li key={i}>{f}</li>)}</ul>}
      <div className="flex gap-2">
        <button className="btn-primary" onClick={() => { const r = ausText(text, k.nr); if (r.datei?.art === "kapitel") { setze({ ...r.datei.kapitel, nr: k.nr }); setFehler([]); } else setFehler(r.fehler.length ? r.fehler : ["Das ist kein einzelnes Kapitel."]); }}>Übernehmen</button>
        <button className="btn-secondary" onClick={() => navigator.clipboard?.writeText(text)}>Kopieren</button>
        <button className="btn-secondary" onClick={() => herunterladen(new Blob([text], { type: "application/json" }), `vokabeln_kapitel_${k.nr}.json`)}>⬇ Datei</button>
      </div>
    </div>
  );
}
