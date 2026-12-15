"use client";
/**
 * Vokabeltrainer, Seite der Lehrkraft: Bibliothek (links), Lehrwerk mit Kapiteln (rechts),
 * dazu Üben und Klassenübersicht der gewählten Sitzung. Lernende kommen über /play/simulation/<code>
 * direkt in den Trainer (components/vokabeln/Trainer.tsx).
 */
import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SimKopf } from "@/components/SimKopf";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { useWerkzeugSitzung } from "@/components/SitzungWahl";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { api, type VokabelKapitelVoll, type VokabelLehrwerkVoll } from "@/lib/api";
import { sprache as sprachInfo } from "@/lib/vokabeln/sprachen";
import { vokabelnAnsicht } from "@/lib/vokabeln/sitzung";
import { lehrwerkAlsText, neuesKapitel } from "@/lib/vokabeln/satz";
import type { Kapitel } from "@/lib/vokabeln/typen";
import type { Band } from "@/lib/vokabeln/woerterbuch";
import { herunterladen } from "@/lib/docx";
import Bibliothek, { inhaltVon } from "./Bibliothek";
import ExportDialog from "./ExportDialog";
import KapitelEditor from "./KapitelEditor";
import SitzungOptionen from "./SitzungOptionen";
import Trainer from "./Trainer";

const ANSICHT = vokabelnAnsicht();
type Reiter = "kapitel" | "ueben" | "klasse";

const alsKapitel = (k: VokabelKapitelVoll): Kapitel => ({ nr: k.nr, titel: k.titel, ...k.inhalt });

/** Das Lehrwerk samt seinen Vorgängern (ältester Band zuerst). */
async function kette(id: number): Promise<VokabelLehrwerkVoll[]> {
  const aus: VokabelLehrwerkVoll[] = [];
  let n: number | null = id;
  while (n != null && aus.length < 6) {
    const lw: VokabelLehrwerkVoll = await api.vokabeln.lehrwerk(n);
    aus.unshift(lw);
    n = lw.vorgaenger_id;
  }
  return aus;
}

export default function Vokabeln({ lehrkraft }: { lehrkraft: boolean }) {
  const zugang = useSimZugang();
  const [offen, setOffen] = useState<number | null>(null);
  const wahl = useWerkzeugSitzung("vokabeln", lehrkraft, { refId: offen ?? undefined, vorwaehlen: true });

  if (!lehrkraft) {
    return (
      <Rahmen>
        {zugang ? <Trainer code={zugang.code} token={zugang.token} /> : (
          <div className="card p-6 text-center flex flex-col gap-2 items-center">
            <div className="text-5xl" aria-hidden>🔤</div>
            <p className="font-bold">Den Vokabeltrainer übst du in einer Sitzung deiner Lehrkraft.</p>
            <p className="text-sm text-muted">Sobald sie startet, kommst du per QR-Code oder Code unter »/play« hinein.</p>
          </div>
        )}
      </Rahmen>
    );
  }
  const titel = `Vokabeltrainer${wahl.sitzung?.scope_label ? ` (${wahl.sitzung.scope_label})` : ""}`;
  return (
    <Rahmen
      action={offen != null ? (
        <ToolSessionBar key={`${offen}-${wahl.sitzung?.code ?? "-"}`} tool="vokabeln" title={titel} refId={offen}
          sitzung={wahl.sitzung ?? undefined} wahl={wahl} ansicht={ANSICHT}
          optionen={s => <SitzungOptionen session={s} />} />
      ) : undefined}>
      <div className="grid gap-4 lg:grid-cols-[18rem_1fr] items-start">
        <Bibliothek offen={offen} oeffnen={setOffen} />
        {offen == null
          ? <p className="card p-6 text-muted">Wähle links ein Lehrwerk oder lege ein neues an. Kapitel kannst du Stück für Stück ergänzen, es muss nicht alles auf einmal fertig sein.</p>
          : <LehrwerkAnsicht key={offen} id={offen} code={wahl.sitzung?.code} />}
      </div>
    </Rahmen>
  );
}

function Rahmen({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="🔤 Vokabeltrainer" action={action}>
        Wörter und Sätze mit Lücken üben: Was schwerfällt, kommt öfter dran, was sitzt, seltener. Das Wörterbuch wächst Kapitel für Kapitel mit.
      </SimKopf>
      {children}
    </div>
  );
}

function LehrwerkAnsicht({ id, code }: { id: number; code?: string }) {
  const qc = useQueryClient();
  const { data: baende, isLoading, error } = useQuery({ queryKey: ["vokabeln", "lehrwerk", id], queryFn: () => kette(id) });
  const [reiter, setReiter] = useState<Reiter>("kapitel");
  const [bearbeite, setBearbeite] = useState<number | null>(null);
  const [export_, setExport] = useState(false);
  const [meta, setMeta] = useState(false);
  const alle = useQuery({ queryKey: ["vokabeln", "lehrwerke"], queryFn: api.vokabeln.lehrwerke });
  const [fehler, setFehler] = useState("");
  const neuLaden = () => { qc.invalidateQueries({ queryKey: ["vokabeln", "lehrwerk", id] }); qc.invalidateQueries({ queryKey: ["vokabeln", "lehrwerke"] }); };

  const lw = baende?.[baende.length - 1];
  const sp = sprachInfo(lw?.sprache ?? "en");
  const alsBaende: Band[] = useMemo(() => (baende ?? []).map(b => ({ titel: b.titel, kapitel: b.kapitel.map(alsKapitel) })), [baende]);

  const hinzu = useMutation({
    mutationFn: async () => {
      const k = neuesKapitel((lw?.kapitel ?? []).map(x => ({ nr: x.nr })));
      return api.vokabeln.kapitelHinzufuegen(id, { titel: k.titel, nr: k.nr, inhalt: inhaltVon(k) });
    },
    onSuccess: k => { neuLaden(); setBearbeite(k.id); setFehler(""); },
    onError: e => setFehler(e instanceof Error ? e.message : "Nicht angelegt."),
  });
  const loeschen = useMutation({
    mutationFn: (kid: number) => api.vokabeln.kapitelLoeschen(kid),
    onSuccess: () => { setBearbeite(null); neuLaden(); },
  });

  if (isLoading) return <p className="text-muted">Lädt …</p>;
  if (error || !lw) return <p className="text-bad" role="alert">Das Lehrwerk ließ sich nicht laden.</p>;
  const kapitel = [...lw.kapitel].sort((a, b) => a.nr - b.nr);
  const edit = kapitel.find(k => k.id === bearbeite);

  async function sichern(k: VokabelKapitelVoll, neu: Kapitel): Promise<string[] | null> {
    try {
      await api.vokabeln.kapitelAendern(k.id, { titel: neu.titel, nr: neu.nr, inhalt: inhaltVon(neu) });
      neuLaden();
      return null;
    } catch (e) {
      const t = e instanceof Error ? e.message : "Nicht gespeichert.";
      try {
        const d = JSON.parse(t).detail;
        if (d && typeof d === "object" && Array.isArray(d.fehler)) return d.fehler.map(String);
        return Array.isArray(d) ? d.map(x => String(x?.msg ?? x)) : [String(d ?? t)];
      } catch { return [t]; }
    }
  }

  return (
    <section className="flex flex-col gap-3" aria-label={lw.titel}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-black">{sp.icon} {lw.titel}{lw.jahrgang ? <span className="text-muted font-normal text-sm"> · Klasse {lw.jahrgang}</span> : null}</h2>
        {baende && baende.length > 1 && <span className="chip">baut auf „{baende[baende.length - 2].titel}“ auf</span>}
        {lw.eigen && <button className="btn-secondary ml-auto" onClick={() => setMeta(m => !m)} aria-pressed={meta}>✏️ Lehrwerk bearbeiten</button>}
        <button className="btn-secondary" title="Ganzes Lehrwerk als JSON sichern" disabled={kapitel.length === 0}
          onClick={() => herunterladen(new Blob([lehrwerkAlsText({ titel: lw.titel, sprache: lw.sprache, jahrgang: lw.jahrgang, kapitel: alsBaende[alsBaende.length - 1].kapitel })], { type: "application/json" }), `vokabeln_${lw.titel.replace(/[^\wäöüÄÖÜß-]+/g, "_")}.json`)}>⬇ JSON</button>
        <button className="btn-secondary" onClick={() => setExport(true)} disabled={kapitel.length === 0}>⬇ Exportieren</button>
      </div>
      {meta && <LehrwerkMeta lw={lw} andere={(alle.data ?? []).filter(x => x.eigen && x.id !== lw.id && x.sprache === lw.sprache)} fertig={() => { setMeta(false); neuLaden(); }} />}
      <nav className="inline-flex rounded-xl border border-line p-1 bg-surface self-start" aria-label="Bereich">
        {([["kapitel", "📖 Kapitel"], ["ueben", "🎯 Üben"], ["klasse", "🧑‍🏫 Klasse"]] as const).map(([r, t]) => (
          <button key={r} className={`px-3 py-1.5 rounded-lg text-sm font-bold ${reiter === r ? "bg-accent text-accent-fg" : ""}`} aria-pressed={reiter === r} onClick={() => setReiter(r)}>{t}</button>
        ))}
      </nav>

      {reiter === "kapitel" && (
        <>
          {fehler && <p className="text-bad text-sm" role="alert">{fehler}</p>}
          {edit ? (
            <KapitelEditor key={edit.id} start={alsKapitel(edit)} sprache={sp}
              vorher={alsBaende.map((b, i) => (i === alsBaende.length - 1 ? { ...b, kapitel: b.kapitel.filter(k => k.nr < edit.nr) } : b))}
              speichern={n => sichern(edit, n)} abbrechen={() => setBearbeite(null)} />
          ) : (
            <>
              {kapitel.length === 0 && <p className="card p-4 text-sm text-muted">Noch kein Kapitel. Fang mit dem ersten an, die weiteren kommen mit dem Buch dazu.</p>}
              <ul className="flex flex-col gap-2">
                {kapitel.map(k => (
                  <li key={k.id} className="card p-3 flex items-center gap-3">
                    <span className="font-black w-8 text-center">{k.nr}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold truncate">{k.titel}</div>
                      <div className="text-xs text-muted">{k.woerter} Wörter · {k.saetze} Sätze{k.grammatik > 0 ? ` · ${k.grammatik} Grammatik` : ""}</div>
                    </div>
                    <button className="btn-secondary" onClick={() => setBearbeite(k.id)}>Bearbeiten</button>
                    <button className="text-bad" aria-label={`Kapitel ${k.nr} löschen`}
                      onClick={() => { if (window.confirm(`Kapitel ${k.nr} „${k.titel}“ löschen? Der Lernstand dazu geht verloren.`)) loeschen.mutate(k.id); }}>🗑</button>
                  </li>
                ))}
              </ul>
              <button className="btn-primary self-start" onClick={() => hinzu.mutate()} disabled={hinzu.isPending}>＋ Kapitel hinzufügen</button>
            </>
          )}
        </>
      )}
      {reiter === "ueben" && (code ? <Trainer code={code} lehrkraft /> : <p className="card p-4 text-sm text-muted">Starte oben eine Sitzung (Zum Mitmachen), dann kannst du hier selbst üben.</p>)}
      {reiter === "klasse" && (code ? <Trainer code={code} lehrkraft klasseStart /> : <p className="card p-4 text-sm text-muted">Starte oben eine Sitzung, dann siehst du hier, wo es in der Klasse hakt.</p>)}

      {export_ && (
        <ExportDialog titel={lw.titel} jahrgang={lw.jahrgang} sprache={sp} baende={alsBaende} kapitelNummern={kapitel.map(k => k.nr)} schliessen={() => setExport(false)} />
      )}
    </section>
  );
}

function LehrwerkMeta({ lw, andere, fertig }: { lw: VokabelLehrwerkVoll; andere: { id: number; titel: string }[]; fertig: () => void }) {
  const [titel, setTitel] = useState(lw.titel);
  const [jg, setJg] = useState<number | "">(lw.jahrgang ?? "");
  const [vor, setVor] = useState<number | "">(lw.vorgaenger_id ?? "");
  const [geteilt, setGeteilt] = useState(lw.geteilt);
  const [fehler, setFehler] = useState("");
  async function sichern() {
    setFehler("");
    try {
      await api.vokabeln.lehrwerkAendern(lw.id, { titel: titel.trim(), sprache: lw.sprache, jahrgang: jg === "" ? null : jg, vorgaenger_id: vor === "" ? null : vor, geteilt });
      fertig();
    } catch (e) { setFehler(e instanceof Error ? e.message : "Nicht gespeichert."); }
  }
  return (
    <div className="card p-3 flex flex-col gap-2" aria-label="Lehrwerk bearbeiten">
      <div className="flex flex-wrap gap-2">
        <input className="input flex-1 min-w-56" aria-label="Titel" value={titel} maxLength={120} onChange={e => setTitel(e.target.value)} />
        <input className="input w-24" type="number" min={1} max={13} aria-label="Klassenstufe" placeholder="Klasse" value={jg} onChange={e => setJg(e.target.value === "" ? "" : Number(e.target.value))} />
        <select className="input" aria-label="Vorgänger-Band" value={vor} onChange={e => setVor(e.target.value === "" ? "" : Number(e.target.value))}>
          <option value="">Kein Vorgänger</option>{andere.map(a => <option key={a.id} value={a.id}>baut auf „{a.titel}“ auf</option>)}
        </select>
      </div>
      <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={geteilt} onChange={e => setGeteilt(e.target.checked)} /> Mit Kolleginnen und Kollegen teilen (nur lesen). Bitte nur eigene Inhalte, keine Verlags-Wortlisten.</label>
      {fehler && <p className="text-sm text-bad" role="alert">{fehler}</p>}
      <div className="flex gap-2"><button className="btn-primary" disabled={!titel.trim()} onClick={sichern}>💾 Speichern</button><button className="btn-secondary" onClick={fertig}>Schließen</button></div>
    </div>
  );
}
