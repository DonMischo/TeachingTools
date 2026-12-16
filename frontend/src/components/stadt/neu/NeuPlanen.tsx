"use client";
/**
 * Reiter »Planen«, Fassung »neu«: Aufträge im neuen Aufbauspiel (lib/stadt/neu/auftraege.ts). Jeder Auftrag hat
 * seinen eigenen Spielstand; »✔ Prüfen« bewertet die Stadt, wie sie gerade dasteht.
 */
import { useEffect, useState } from "react";
import type { Gelaende } from "@/lib/gelaende/gelaende";
import { NEU_AUFTRAEGE, type Befund, type NeuAuftrag } from "@/lib/stadt/neu/auftraege";
import { sterne } from "@/lib/stadt/regeln";
import type { Welt } from "@/lib/stadt/neu/welt";
import AufbauNeu from "./AufbauNeu";

export type Geprueft = (p: { auftrag?: string; titel: string; ergebnis: { ok: boolean }[] }) => void;

const SCHLUESSEL = "hp_planen_auftrag";

export default function NeuPlanen({ g, speicherSchluessel, geprueft }: { g: Gelaende; speicherSchluessel?: string; geprueft?: Geprueft }) {
  const [id, setId] = useState(NEU_AUFTRAEGE[0].id);
  useEffect(() => { try { const x = localStorage.getItem(SCHLUESSEL); if (x && NEU_AUFTRAEGE.some(a => a.id === x)) setId(x); } catch { /* kein Speicher */ } }, []);
  const waehle = (x: string) => { setId(x); try { localStorage.setItem(SCHLUESSEL, x); } catch { /* egal */ } };
  const auftrag = NEU_AUFTRAEGE.find(a => a.id === id)!;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input w-auto py-1.5" value={id} onChange={e => waehle(e.target.value)} aria-label="Auftrag">
          {NEU_AUFTRAEGE.map(a => <option key={a.id} value={a.id}>{a.icon} {a.titel}</option>)}
        </select>
      </div>
      <p className="card p-3 text-sm"><b>{auftrag.icon} Auftrag:</b> {auftrag.auftrag}</p>
      <AufbauNeu key={id} g={g} speicherSchluessel={speicherSchluessel} platzZusatz={`auftrag_${id}`}
        tafel={welt => <Tafel welt={welt} auftrag={auftrag} geprueft={geprueft} />} />
    </div>
  );
}

function Tafel({ welt, auftrag, geprueft }: { welt: Welt; auftrag: NeuAuftrag; geprueft?: Geprueft }) {
  const [ergebnis, setErgebnis] = useState<Befund[] | null>(null);
  // neu angefangene oder geladene Stadt: alte Prüfung gilt nicht mehr
  useEffect(() => setErgebnis(null), [welt, auftrag]);
  const pruefen = () => {
    const e = auftrag.ziele.map(z => z.pruefe(welt));
    setErgebnis(e);
    geprueft?.({ auftrag: auftrag.id, titel: auftrag.titel, ergebnis: e });
  };
  const n = ergebnis ? sterne(ergebnis) : 0;
  return (
    <aside className="card flex flex-col gap-2 p-4 lg:max-h-[68vh] lg:overflow-y-auto">
      {ergebnis ? (
        <div className="flex items-baseline justify-between">
          <span className="text-2xl">{"⭐".repeat(n)}{"☆".repeat(3 - n)}</span>
          <span className="text-sm font-bold">{ergebnis.filter(e => e.ok).length} / {ergebnis.length}</span>
        </div>
      ) : <div className="text-xs font-bold text-muted">Das wird geprüft</div>}
      <ul className="flex flex-col gap-1.5">
        {auftrag.ziele.map((z, i) => (
          <li key={z.id}>
            <details className="rounded-lg border border-line px-2 py-1 text-sm">
              <summary className="cursor-pointer">{ergebnis ? (ergebnis[i].ok ? "✅" : "❌") : "◻️"} {z.text}</summary>
              {ergebnis && <p className={`mt-1 ${ergebnis[i].ok ? "text-ok" : "text-bad"}`}>{ergebnis[i].hinweis}</p>}
              <p className="mt-1 text-muted">💬 {z.warum}</p>
            </details>
          </li>
        ))}
      </ul>
      <button className="btn-primary mt-auto" onClick={pruefen}>✔ Prüfen</button>
    </aside>
  );
}
