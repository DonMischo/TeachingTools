"use client";
/**
 * Für die Lehrkraft: welche Teile und Aufgaben die Klasse bekommt.
 *
 * Wer über den Code oder QR beitritt, sieht nur das Freigegebene — die
 * Lehrkraft selbst sieht alles. Ein Kapitel des Lehrplans setzt Teile und
 * Aufgaben mit einem Klick auf einmal.
 */
import { useState } from "react";
import { TEILE } from "@/lib/physik/kern/teile";
import { AUFGABEN } from "@/lib/physik/aufgaben";
import { KAPITEL } from "@/lib/physik/lehrplan";
import { FREI, aufgabenDesKapitels, teileDesKapitels, type Vorgabe } from "@/lib/physik/klasse";
import type { TeilArt } from "@/lib/physik/kern/modell";

export function KlassePanel({ vorgabe, festlegen, onZu }: {
  vorgabe: Vorgabe;
  festlegen: (v: Vorgabe) => Promise<void>;
  onZu: () => void;
}) {
  const [teile, setTeile] = useState<Set<TeilArt>>(new Set(vorgabe.teile ?? TEILE.map(t => t.art)));
  const [aufgaben, setAufgaben] = useState<Set<string>>(new Set(vorgabe.aufgaben ?? AUFGABEN.map(a => a.id)));
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  const schalte = <T,>(menge: Set<T>, setze: (s: Set<T>) => void, x: T) => {
    const n = new Set(menge);
    if (n.has(x)) n.delete(x); else n.add(x);
    setze(n);
  };
  const vomKapitel = (id: string) => {
    setTeile(new Set(teileDesKapitels(id)));
    setAufgaben(new Set(aufgabenDesKapitels(id)));
  };
  const senden = async (v: Vorgabe, erfolg: string) => {
    setLaeuft(true); setMeldung(null);
    try { await festlegen(v); setMeldung({ ok: true, text: erfolg }); }
    catch { setMeldung({ ok: false, text: "Das ging nicht — ist die Sitzung noch offen?" }); }
    finally { setLaeuft(false); }
  };
  const alleTeile = teile.size === TEILE.length, alleAufgaben = aufgaben.size === AUFGABEN.length;

  return (
    <section aria-label="Für die Klasse" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <h3 className="font-bold grow">👩‍🏫 Für die Klasse
          <span className="font-normal text-[var(--text-muted)]">
            {" "}· {vorgabe.teile || vorgabe.aufgaben ? "eine Auswahl gilt" : "noch alles frei"}
          </span>
        </h3>
        <button onClick={onZu} className="rounded-xl border border-[var(--border)] px-2 py-1" aria-label="Für die Klasse schließen">✕</button>
      </div>
      <p className="text-xs text-[var(--text-muted)]">
        Wer über den Code beitritt, sieht nur die angehakten Teile, Baupläne und Aufgaben. Sie selbst sehen immer alles.
      </p>

      <label className="flex items-center gap-2">
        <span className="font-bold">Aus dem Lehrplan:</span>
        <select aria-label="Teile und Aufgaben eines Kapitels übernehmen" defaultValue=""
          onChange={e => { if (e.target.value) vomKapitel(e.target.value); e.target.value = ""; }}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1">
          <option value="">Kapitel wählen …</option>
          {KAPITEL.filter(k => teileDesKapitels(k.id).length > 0).map(k => <option key={k.id} value={k.id}>{k.icon} {k.titel} ({k.block})</option>)}
        </select>
      </label>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-bold">Teile ({teile.size} von {TEILE.length})</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {TEILE.map(t => (
            <label key={t.art} className="flex items-center gap-1">
              <input type="checkbox" checked={teile.has(t.art)} onChange={() => schalte(teile, setTeile, t.art)} />
              <span aria-hidden="true">{t.icon}</span>{t.name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-bold">Aufgaben ({aufgaben.size} von {AUFGABEN.length})</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {AUFGABEN.map(a => (
            <label key={a.id} className="flex items-center gap-1">
              <input type="checkbox" checked={aufgaben.has(a.id)} onChange={() => schalte(aufgaben, setAufgaben, a.id)} />
              <span aria-hidden="true">{a.icon}</span>{a.titel}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        <button disabled={laeuft} onClick={() => senden({
          teile: alleTeile ? null : TEILE.map(t => t.art).filter(a => teile.has(a)),
          aufgaben: alleAufgaben ? null : AUFGABEN.map(a => a.id).filter(id => aufgaben.has(id)),
        }, "Die Auswahl gilt für die Klasse.")} className="rounded-xl bg-[var(--accent)] text-[var(--accent-text,#111)] px-3 py-2 font-bold disabled:opacity-50">
          Für die Klasse festlegen
        </button>
        <button disabled={laeuft} onClick={() => {
          setTeile(new Set(TEILE.map(t => t.art))); setAufgaben(new Set(AUFGABEN.map(a => a.id)));
          void senden(FREI, "Alles ist wieder frei.");
        }} className="rounded-xl border border-[var(--border)] px-3 py-2 disabled:opacity-50">Alles freigeben</button>
        {meldung && <span role="status" className={meldung.ok ? "text-ok" : "text-bad"}>{meldung.text}</span>}
      </div>
    </section>
  );
}
