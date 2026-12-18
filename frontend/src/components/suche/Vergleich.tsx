"use client";
/** Blatt »Suchmaschinen vergleichen«: dieselbe Anfrage an drei Suchmaschinen, dazu Datenschutz und Fragen. */
import { useMemo, useRef, useState } from "react";
import { MASCHINEN, VERGLEICHSFRAGEN, fragen, type Frage } from "@/lib/suche/maschinen";
import { url } from "@/lib/suche/typen";
import { useSimMelden } from "@/hooks/useSimStand";
import { AnzeigePille, SuchFeld, Erledigt, useSucheStand } from "./bausteine";

const ZEILEN = [
  { id: "verlauf", label: "Suchverlauf" },
  { id: "ip", label: "IP-Adresse" },
  { id: "profil", label: "Werbeprofil" },
  { id: "konto", label: "Konto" },
] as const;

export default function Vergleich() {
  const melden = useSimMelden();
  const [eingabe, setEingabe] = useState("igel");
  const [gesucht, setGesucht] = useState("igel");
  const gemeldet = useRef(false);
  const ergebnisse = useMemo(() => MASCHINEN.map(m => ({ m, e: fragen(m, gesucht) })), [gesucht]);

  const los = () => {
    setGesucht(eingabe);
    if (!gemeldet.current && eingabe.trim()) { gemeldet.current = true; melden.erkundet(`Drei Suchmaschinen verglichen: ${eingabe.trim()}`, "vergleich"); }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="card p-3 text-sm">
        Es gibt nicht <i>die</i> Suchmaschine. Manche kennen das ganze Netz, manche nur geprüfte Seiten, manche nur ein Lexikon – und sie gehen unterschiedlich mit deinen Daten um.
        Stelle dieselbe Frage allen dreien und vergleiche.
      </p>
      <SuchFeld wert={eingabe} setze={setEingabe} abschicken={los} knopf="🔎 Alle drei fragen" platzhalter="zum Beispiel igel, helm, mond, honig" />

      <div className="grid gap-3 md:grid-cols-3">
        {ergebnisse.map(({ m, e }) => {
          const alle = [...e.anzeigen, ...e.treffer];
          return (
            <section key={m.id} className="card p-3 flex flex-col gap-2" aria-label={m.name}>
              <header>
                <h3 className="font-black">{m.icon} {m.name}</h3>
                <p className="text-xs text-muted">{m.art}</p>
              </header>
              <p className="text-sm font-bold" aria-live="polite">{alle.length} Treffer{e.anzeigen.length ? `, davon ${e.anzeigen.length} Anzeige${e.anzeigen.length > 1 ? "n" : ""}` : ""}</p>
              <ol className="flex flex-col gap-2 text-sm">
                {alle.slice(0, 5).map(t => (
                  <li key={t.seite.id} className="border-t border-line pt-1">
                    <div className="flex items-center gap-1.5 flex-wrap">{t.seite.anzeige && <AnzeigePille />}<span className="text-xs text-muted truncate">{url(t.seite)}</span></div>
                    <span className="font-bold text-accent leading-tight">{t.seite.titel}</span>
                  </li>
                ))}
              </ol>
              {alle.length > 5 && <p className="text-xs text-muted">… und {alle.length - 5} weitere</p>}
              {!alle.length && <p className="text-sm text-muted">Nichts gefunden.</p>}
              <p className="text-xs text-muted mt-auto">{m.besonderheit}</p>
            </section>
          );
        })}
      </div>

      <div className="card p-3 overflow-x-auto">
        <h3 className="font-black mb-2">🔒 Was passiert mit deinen Daten?</h3>
        <table className="w-full text-sm min-w-[32rem]">
          <thead><tr className="text-left text-muted"><th className="py-1 pr-2" /> {MASCHINEN.map(m => <th key={m.id} className="py-1 pr-2 font-black text-fg">{m.icon} {m.name}</th>)}</tr></thead>
          <tbody>
            {ZEILEN.map(z => (
              <tr key={z.id} className="border-t border-line align-top">
                <th className="py-1 pr-2 text-left font-bold whitespace-nowrap">{z.label}</th>
                {MASCHINEN.map(m => <td key={m.id} className="py-1 pr-2">{m.datenschutz[z.id]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card p-3 flex flex-col gap-3">
        <h3 className="font-black">❓ Welche ist es?</h3>
        {VERGLEICHSFRAGEN.map(f => <FrageKarte key={f.id} f={f} />)}
      </div>
    </div>
  );
}

function FrageKarte({ f }: { f: Frage }) {
  const melden = useSimMelden();
  const { erledigt, schaffe } = useSucheStand();
  const key = `vergleich-${f.id}`;
  const [wahl, setWahl] = useState<string | null>(null);
  const richtig = MASCHINEN.find(f.stimmt)!;
  const antwort = (id: string) => {
    if (wahl === richtig.id) return;
    setWahl(id);
    const ok = id === richtig.id;
    melden.geloest(key, ok, `${f.frage} → ${MASCHINEN.find(m => m.id === id)!.name}${ok ? "" : " (falsch)"}`);
    if (ok) schaffe(key);
  };
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-bold">{f.frage} <Erledigt an={erledigt.includes(key) || wahl === richtig.id} /></p>
      <div className="flex flex-wrap gap-2">
        {MASCHINEN.map(m => (
          <button key={m.id} onClick={() => antwort(m.id)} disabled={wahl === richtig.id} className={`chip ${wahl === m.id ? "chip-on" : ""}`}>{m.icon} {m.name}</button>
        ))}
      </div>
      {wahl && <p role="status" className={`text-sm ${wahl === richtig.id ? "text-ok" : "text-amber-600"}`}>
        {wahl === richtig.id ? `✅ Richtig: ${richtig.name}. ${f.erklaerung}` : "✋ Nicht ganz. Schau noch einmal in die Spalten und in die Tabelle."}</p>}
    </div>
  );
}
