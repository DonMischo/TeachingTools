"use client";
/**
 * Bibliothek der Lehrkraft: Sprache → Lehrwerk (nach Jahrgang) → Kapitel.
 * Ein Lehrwerk darf leer beginnen; Kapitel kommen einzeln dazu (leer, Import oder Kopie).
 * Standard: privat. »Mit Kolleginnen teilen« ist eine bewusste Entscheidung (siehe Urheberrecht im Plan).
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type VokabelLehrwerkKurz } from "@/lib/api";
import { SPRACHEN, sprache as sprachInfo } from "@/lib/vokabeln/sprachen";
import { ausText, lehrwerkAlsText } from "@/lib/vokabeln/satz";
import DateiWahl from "./DateiWahl";
import { herunterladen } from "@/lib/docx";

export default function Bibliothek({ offen, oeffnen }: { offen: number | null; oeffnen: (id: number | null) => void }) {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["vokabeln", "lehrwerke"], queryFn: api.vokabeln.lehrwerke });
  const [neu, setNeu] = useState(false);
  const [importText, setImportText] = useState("");
  const [meldung, setMeldung] = useState<string[]>([]);
  const neuLaden = () => qc.invalidateQueries({ queryKey: ["vokabeln", "lehrwerke"] });

  const loeschen = useMutation({
    mutationFn: (id: number) => api.vokabeln.lehrwerkLoeschen(id),
    onSuccess: () => { oeffnen(null); neuLaden(); },
  });

  async function importieren() {
    setMeldung([]);
    const r = ausText(importText);
    if (!r.datei) { setMeldung(r.fehler); return; }
    try {
      if (r.datei.art === "lehrwerk") {
        const l = r.datei.lehrwerk;
        const lw = await api.vokabeln.lehrwerkAnlegen({
          titel: l.titel, sprache: l.sprache, jahrgang: l.jahrgang ?? null, vorgaenger_id: null, geteilt: false,
          kapitel: l.kapitel.map(k => ({ titel: k.titel, nr: k.nr, inhalt: inhaltVon(k) })),
        });
        neuLaden(); oeffnen(lw.id);
      } else {
        const k = r.datei.kapitel;
        if (offen == null) { setMeldung(["Öffne zuerst ein Lehrwerk, dann lässt sich ein einzelnes Kapitel importieren."]); return; }
        await api.vokabeln.kapitelHinzufuegen(offen, { titel: k.titel, nr: k.nr, inhalt: inhaltVon(k) });
        qc.invalidateQueries({ queryKey: ["vokabeln", "lehrwerk", offen] }); neuLaden();
      }
      setImportText("");
    } catch (e) { setMeldung([e instanceof Error ? e.message : "Import fehlgeschlagen."]); }
  }

  if (isLoading) return <p className="text-muted">Lädt …</p>;
  if (error) return <p className="text-bad" role="alert">Die Bibliothek ließ sich nicht laden.</p>;
  const liste = data ?? [];
  const nachSprache = SPRACHEN.map(s => ({ s, liste: liste.filter(l => l.sprache === s.code) }))
    .concat([{ s: sprachInfo("?"), liste: liste.filter(l => !SPRACHEN.some(s => s.code === l.sprache)) }])
    .filter(g => g.liste.length > 0);

  return (
    <aside className="flex flex-col gap-3" aria-label="Bibliothek">
      <div className="flex items-center justify-between">
        <h2 className="font-black">📚 Lehrwerke</h2>
        <button className="btn-primary" onClick={() => setNeu(true)}>＋ Neu</button>
      </div>
      {liste.length === 0 && !neu && (
        <p className="card p-4 text-sm text-muted">Noch kein Lehrwerk. Lege eins an (zum Beispiel „Green Line 1“) und füge die Kapitel nach und nach hinzu.</p>
      )}
      {nachSprache.map(({ s, liste: l }) => (
        <section key={s.code} className="flex flex-col gap-1">
          <h3 className="text-xs font-bold text-muted uppercase">{s.icon} {s.name}</h3>
          {[...l].sort((a, b) => (a.jahrgang ?? 99) - (b.jahrgang ?? 99) || a.titel.localeCompare(b.titel, "de")).map(lw => (
            <button key={lw.id} onClick={() => oeffnen(lw.id)} aria-pressed={offen === lw.id}
              className={`card p-3 text-left hover:border-accent ${offen === lw.id ? "border-accent" : ""}`}>
              <div className="font-bold">{lw.titel}</div>
              <div className="text-xs text-muted">
                {lw.jahrgang ? `Klasse ${lw.jahrgang} · ` : ""}{lw.kapitel.length} {lw.kapitel.length === 1 ? "Kapitel" : "Kapitel"}
                · {lw.kapitel.reduce((n, k) => n + k.woerter, 0)} Wörter{lw.geteilt ? " · geteilt" : ""}{!lw.eigen ? ` · von ${lw.autor}` : ""}
              </div>
            </button>
          ))}
        </section>
      ))}

      {neu && <NeuesLehrwerk liste={liste} abbrechen={() => setNeu(false)} fertig={id => { setNeu(false); neuLaden(); oeffnen(id); }} />}

      <details className="card p-3 text-sm">
        <summary className="cursor-pointer font-bold">📥 Importieren (JSON-Datei)</summary>
        <p className="text-xs text-muted my-2">Ein ganzes Lehrwerk oder ein einzelnes Kapitel (dann wird es an das geöffnete Lehrwerk angehängt).</p>
        <DateiWahl art="lehrwerk" geladen={t => { setImportText(t); setMeldung([]); }} fehler={m => setMeldung([m])} />
        <textarea className="input w-full min-h-28 font-mono text-xs mt-2" placeholder="… oder JSON hier einfügen" aria-label="JSON importieren" value={importText} onChange={e => setImportText(e.target.value)} />
        {meldung.length > 0 && <ul className="text-bad list-disc pl-5 my-1">{meldung.slice(0, 6).map((m, i) => <li key={i}>{m}</li>)}</ul>}
        <button className="btn-secondary mt-2" disabled={!importText.trim()} onClick={importieren}>Importieren</button>
      </details>

      {offen != null && liste.find(l => l.id === offen)?.eigen && (
        <button className="text-bad text-sm self-start" onClick={() => { if (window.confirm("Lehrwerk mit allen Kapiteln löschen? Das lässt sich nicht rückgängig machen.")) loeschen.mutate(offen); }}>
          🗑 Lehrwerk löschen
        </button>
      )}
    </aside>
  );
}

import type { Kapitel } from "@/lib/vokabeln/typen";
export const inhaltVon = (k: Kapitel) => ({ grammatik: k.grammatik, eintraege: k.eintraege, saetze: k.saetze, bekannt: k.bekannt });

function NeuesLehrwerk({ liste, abbrechen, fertig }: { liste: VokabelLehrwerkKurz[]; abbrechen: () => void; fertig: (id: number) => void }) {
  const [titel, setTitel] = useState("");
  const [sp, setSp] = useState("en");
  const [jg, setJg] = useState<number | "">(5);
  const [vor, setVor] = useState<number | "">("");
  const [eigene, setEigene] = useState("");
  const [fehler, setFehler] = useState("");
  const vorgaenger = liste.filter(l => l.sprache === sp && l.eigen);

  async function anlegen() {
    setFehler("");
    const code = sp === "andere" ? eigene.trim().toLowerCase().replace(/[^a-z-]/g, "").slice(0, 8) : sp;
    if (!titel.trim() || !code) { setFehler("Titel und Sprache fehlen."); return; }
    try {
      const lw = await api.vokabeln.lehrwerkAnlegen({ titel: titel.trim(), sprache: code, jahrgang: jg === "" ? null : jg, vorgaenger_id: vor === "" ? null : vor, geteilt: false });
      fertig(lw.id);
    } catch (e) { setFehler(e instanceof Error ? e.message : "Nicht angelegt."); }
  }

  return (
    <div className="card p-3 flex flex-col gap-2" aria-label="Neues Lehrwerk">
      <h3 className="font-bold">Neues Lehrwerk</h3>
      <input className="input" placeholder="Titel, z. B. Green Line 1" aria-label="Titel" value={titel} maxLength={120} onChange={e => setTitel(e.target.value)} />
      <div className="flex gap-2">
        <select className="input flex-1" aria-label="Sprache" value={sp} onChange={e => { setSp(e.target.value); setVor(""); }}>
          {SPRACHEN.map(s => <option key={s.code} value={s.code}>{s.icon} {s.name}</option>)}
          <option value="andere">Andere Sprache …</option>
        </select>
        <input className="input w-24" type="number" min={1} max={13} aria-label="Klassenstufe" placeholder="Klasse" value={jg} onChange={e => setJg(e.target.value === "" ? "" : Number(e.target.value))} />
      </div>
      {sp === "andere" && <input className="input" placeholder="Sprachcode, z. B. it, la, tr" aria-label="Sprachcode" value={eigene} onChange={e => setEigene(e.target.value)} />}
      {vorgaenger.length > 0 && (
        <label className="text-sm">Baut auf einem Band auf (dessen Wörter gelten als bekannt)
          <select className="input w-full" value={vor} onChange={e => setVor(e.target.value === "" ? "" : Number(e.target.value))}>
            <option value="">Nein, eigenständig</option>
            {vorgaenger.map(l => <option key={l.id} value={l.id}>{l.titel}</option>)}
          </select>
        </label>
      )}
      {fehler && <p className="text-sm text-bad" role="alert">{fehler}</p>}
      <div className="flex gap-2"><button className="btn-primary" onClick={anlegen}>Anlegen</button><button className="btn-secondary" onClick={abbrechen}>Abbrechen</button></div>
    </div>
  );
}

export function lehrwerkDatei(titel: string, l: Parameters<typeof lehrwerkAlsText>[0]) {
  herunterladen(new Blob([lehrwerkAlsText(l)], { type: "application/json" }), `vokabeln_${titel.replace(/[^\wäöüÄÖÜß-]+/g, "_")}.json`);
}
