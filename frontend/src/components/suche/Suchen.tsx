"use client";
/**
 * Blatt »Gut suchen«: Suchaufträge mit Stichwörtern, Operatoren und Filtern. Geprüft wird, was die Suche findet,
 * nicht, wie die Anfrage geschrieben ist: Jede Formulierung, die zum Ziel führt, gilt.
 */
import { useMemo, useState } from "react";
import { AUFGABEN, finde, pruefe, type Aufgabe, type Pruefung } from "@/lib/suche/aufgaben";
import type { Filter } from "@/lib/suche/typen";
import { useSimMelden } from "@/hooks/useSimStand";
import { Tipp } from "@/components/begleiterin/Tipp";
import { indexVon } from "@/lib/suche/maschinen";
import { Erledigt, Hinweise, SuchFeld, Suchlauf, TrefferListe, useSucheStand } from "./bausteine";

const OPERATOREN: [string, string, string][] = [
  ["Stichwörter", "igel winterschlaf", "Nur die wichtigen Wörter, keine ganze Frage."],
  ["\" \"", "\"keine Nagetiere\"", "Genau diese Wörter in dieser Reihenfolge."],
  ["−", "maus -computer", "Seiten mit diesem Wort fliegen raus. Das Minus steht direkt vor dem Wort."],
  ["ODER", "hummel ODER wespe", "Eines von beiden reicht. ODER schreibst du groß."],
  ["site:", "honig site:name.example", "Sucht nur auf einer Webseite."],
  ["intitle:", "intitle:igel", "Das Wort muss im Titel stehen."],
];

const filterText = (f: Filter) => [f.art && `Art ${f.art}`, f.ab && `seit ${f.ab.slice(0, 4)}`, f.lizenz && "Lizenz frei"].filter(Boolean).join(", ");

export default function Suchen() {
  const { erledigt } = useSucheStand();
  const [id, setId] = useState<string>(() => (AUFGABEN.find(a => !erledigt.includes(`suche-${a.id}`)) ?? AUFGABEN[0]).id);
  const aufgabe = AUFGABEN.find(a => a.id === id)!;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Suchaufträge">
        {AUFGABEN.map((a, i) => (
          <button key={a.id} role="tab" aria-selected={id === a.id} onClick={() => setId(a.id)}
            className={`chip ${id === a.id ? "chip-on" : ""}`}>{i + 1}. {a.titel} <Erledigt an={erledigt.includes(`suche-${a.id}`)} /></button>
        ))}
      </div>
      <Auftrag key={aufgabe.id} aufgabe={aufgabe} naechste={() => {
        const i = AUFGABEN.findIndex(a => a.id === aufgabe.id);
        setId(AUFGABEN[(i + 1) % AUFGABEN.length].id);
      }} />
      <details className="card p-3 text-sm">
        <summary className="font-black cursor-pointer">📝 Merkzettel: So fragst du eine Suchmaschine</summary>
        <table className="w-full mt-2 text-sm">
          <tbody>
            {OPERATOREN.map(([n, b, t]) => (
              <tr key={n} className="border-t border-line align-top">
                <td className="py-1 pr-2 font-black whitespace-nowrap">{n}</td>
                <td className="py-1 pr-2"><code className="rounded bg-surface-hover px-1">{b}</code></td>
                <td className="py-1 text-muted">{t}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-muted mt-2">Dazu die Filter: <b>Art</b> (Bild, Video, PDF …), <b>Seit</b> (wie neu) und <b>Lizenz</b> (darf ich das Bild benutzen?).</p>
      </details>
    </div>
  );
}

function Auftrag({ aufgabe, naechste }: { aufgabe: Aufgabe; naechste: () => void }) {
  const melden = useSimMelden();
  const { erledigt, schaffe } = useSucheStand();
  const [eingabe, setEingabe] = useState("");
  const [filter, setFilter] = useState<Filter>({});
  const [gesucht, setGesucht] = useState<{ q: string; filter: Filter } | null>(null);
  const [pruefung, setPruefung] = useState<Pruefung | null>(null);
  const [tippOffen, setTippOffen] = useState(false);
  const [versuche, setVersuche] = useState(0);
  const ergebnis = useMemo(() => (gesucht ? finde(gesucht) : null), [gesucht]);
  const schon = erledigt.includes(`suche-${aufgabe.id}`);

  const los = () => {
    const v = { q: eingabe, filter };
    const e = finde(v);
    const p = pruefe(aufgabe, e);
    setGesucht(v);
    setPruefung(p);
    setVersuche(n => n + 1);
    const fil = filterText(filter);
    melden.geloest(`suche-${aufgabe.id}`, p.ok, `${aufgabe.titel}: »${eingabe.trim()}«${fil ? ` (${fil})` : ""}`);
    if (p.ok) schaffe(`suche-${aufgabe.id}`);
  };

  return (
    <section className="flex flex-col gap-3" aria-label={aufgabe.titel}>
      <div className="card p-3">
        <h2 className="font-black">🎯 {aufgabe.titel}</h2>
        <p className="text-sm mt-1">{aufgabe.auftrag}</p>
        <div className="mt-2 flex flex-wrap gap-2 items-center">
          <button className="btn-secondary" onClick={() => setTippOffen(true)} disabled={tippOffen}>💡 Tipp</button>
          {tippOffen && <Tipp text={aufgabe.tipp} titel="💡 Tipp"><p className="text-sm font-bold">💡 {aufgabe.tipp}</p></Tipp>}
          {schon && <span className="text-ok font-black text-sm">✔ schon geschafft</span>}
        </div>
      </div>
      <SuchFeld wert={eingabe} setze={setEingabe} abschicken={los} filter={filter} setzeFilter={setFilter} platzhalter="Deine Suchanfrage …" />
      {ergebnis && pruefung && (
        <>
          <div className={`card p-3 text-sm font-bold ${pruefung.ok ? "border-ok text-ok" : ""}`} role="status">
            {pruefung.ok ? <>✅ Geschafft! {versuche === 1 ? "Gleich beim ersten Versuch." : `Nach ${versuche} Versuchen.`}</>
              : <Tipp text={pruefung.hinweis} titel="✋ Noch nicht"><span className="text-warn">✋ Noch nicht: {pruefung.hinweis}</span></Tipp>}
            {pruefung.ok && <button className="btn-primary ml-3" onClick={naechste}>Nächste Aufgabe →</button>}
          </div>
          <Hinweise liste={ergebnis.hinweise} />
          <Suchlauf key={versuche} roh={gesucht!.q} index={indexVon("allgemein")} anzahl={ergebnis.treffer.length + ergebnis.anzeigen.length} />
          <p className="text-xs text-muted">{ergebnis.treffer.length + ergebnis.anzeigen.length} Treffer</p>
          <TrefferListe lauf={versuche} anzeigen={ergebnis.anzeigen} treffer={ergebnis.treffer} leerText="Keine Treffer. Sind es zu viele oder zu seltene Wörter?" />
        </>
      )}
    </section>
  );
}
