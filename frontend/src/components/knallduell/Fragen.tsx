"use client";
/**
 * Knall-Duell: die Fragensätze — eingebaute, eigene und von Kolleg·innen
 * geteilte. Von hier geht ein Satz in die Arena, in den Editor, als Datei
 * hinaus und herein.
 *
 * Wie bei Caputh und Play-Along: »📄 Vorlage« lädt ein Beispiel samt
 * KI-Anleitung, »⬆ Hochladen« speichert eine fertige Datei gleich als eigenen
 * Satz (auch eine Caputh-Datei), »🦉 Aus Caputh« übernimmt ein eigenes Caputh.
 * Geprüft wird auf dem Server (api/knallduell_fragen.py).
 */
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type KnallduellSatz } from "@/lib/api";
import type { Frage, Fragensatz } from "@/lib/knallduell/typen";
import {
  EINGEBAUT, MAX_ANTWORTEN, antwortWeg, dateiname, neueFrage, neuerSatz, pruefe, richtigeListe, umschalten, zumExport,
} from "@/lib/knallduell/fragen";
import { vorlageSpeichern } from "@/components/vorlagen/VorlageDialog";

export const SAETZE_SCHLUESSEL = ["knallduell-fragen"];

type Bearbeitung = { satz: Fragensatz; id?: number; geteilt: boolean } | null;

const ANTWORT_FARBEN = ["bg-antwort-1", "bg-antwort-2", "bg-antwort-3", "bg-antwort-4"];

export function Fragen({ eigene, onArena, startText = "▶ In die Arena" }: {
  eigene: KnallduellSatz[];
  /** Satz wählen; `id` steht bei gespeicherten Sätzen (eigene und geteilte), nicht bei den eingebauten */
  onArena: (s: Fragensatz, id?: number) => void;
  startText?: string;
}) {
  const qc = useQueryClient();
  const [bearb, setBearb] = useState<Bearbeitung>(null);
  const [meldung, setMeldung] = useState<{ text: string; fehler?: boolean } | null>(null);
  const [caputh, setCaputh] = useState(false);
  const datei = useRef<HTMLInputElement>(null);

  async function speichernNeu(daten: unknown, woher: string) {
    try {
      const neu = await api.knallduell.anlegen(daten, false);
      await qc.invalidateQueries({ queryKey: SAETZE_SCHLUESSEL });
      setMeldung({ text: `»${neu.titel}« (${neu.fragen} Fragen) ${woher} — steht unter »Meine Fragensätze«.` });
    } catch (e) {
      setMeldung({ text: `Das passt nicht: ${serverText(e)}`, fehler: true });
    }
  }

  async function hochladen(f: File | undefined) {
    if (!f) return;
    let daten: unknown;
    try { daten = JSON.parse(await f.text()); } catch { setMeldung({ text: "Das ist kein gültiges JSON.", fehler: true }); return; }
    await speichernNeu(daten, "hochgeladen");
    if (datei.current) datei.current.value = "";
  }

  if (bearb) {
    return (
      <Editor start={bearb.satz} geteiltStart={bearb.geteilt}
        speichernText={bearb.id ? "💾 Speichern" : "💾 Als eigenen Satz speichern"}
        onAbbrechen={() => setBearb(null)}
        onSpeichern={async (s, geteilt) => {
          const neu = bearb.id ? await api.knallduell.aendern(bearb.id, s, geteilt) : await api.knallduell.anlegen(s, geteilt);
          await qc.invalidateQueries({ queryKey: SAETZE_SCHLUESSEL });
          setBearb(null);
          setMeldung({ text: `»${neu.titel}« gespeichert.` });
        }} />
    );
  }

  const meine = eigene.filter(e => e.mein);
  const geteilte = eigene.filter(e => !e.mein);

  return (
    <div className="flex flex-col gap-5">
      {caputh && <CaputhWahl onClose={() => setCaputh(false)}
        onWahl={async id => { setCaputh(false); await speichernNeu(await api.capuths.exportJson(id), "aus Caputh übernommen"); }} />}
      <div className="flex flex-wrap gap-2 items-center">
        <button className="btn-primary" onClick={() => setBearb({ satz: neuerSatz(), geteilt: false })}>✨ Neuer Fragensatz</button>
        <button className="btn-secondary" title="Beispiel-JSON mit Anleitung für eine KI"
          onClick={async () => vorlageSpeichern(await api.knallduell.template(), "knallduell_vorlage.json")}>📄 Vorlage</button>
        <button className="btn-secondary" onClick={() => datei.current?.click()}
          title="Knall-Duell- oder Caputh-Datei (.json)">⬆ Hochladen</button>
        <button className="btn-secondary" onClick={() => setCaputh(true)}>🦉 Aus Caputh</button>
        <input ref={datei} type="file" accept=".json,application/json" hidden onChange={e => hochladen(e.target.files?.[0])} />
        {meldung && <span role="status" className={`text-sm ${meldung.fehler ? "text-bad" : "text-muted"}`}>{meldung.text}</span>}
      </div>

      <Abschnitt titel="Meine Fragensätze" leer="Noch keine eigenen Fragen. Neu anlegen, eine Datei hochladen oder ein Caputh übernehmen.">
        {meine.map(e => (
          <Karte key={e.id} satz={e.daten} zusatz={e.geteilt ? "👥 geteilt" : undefined} startText={startText} onArena={() => onArena(e.daten, e.id)}
            aktionen={<>
              <button className="chip" onClick={() => setBearb({ satz: e.daten, id: e.id, geteilt: e.geteilt })}>✏️ Bearbeiten</button>
              <button className="chip" title="Als Datei herunterladen" onClick={() => vorlageSpeichern(zumExport(e.daten), dateiname(e.daten))}>⬇</button>
              <button className="chip text-bad" aria-label={`${e.titel} löschen`} onClick={async () => {
                if (!confirm(`»${e.titel}« endgültig löschen?`)) return;
                await api.knallduell.loeschen(e.id);
                qc.invalidateQueries({ queryKey: SAETZE_SCHLUESSEL });
              }}>🗑</button>
            </>} />
        ))}
      </Abschnitt>

      {geteilte.length > 0 && (
        <Abschnitt titel="Von Kolleg·innen">
          {geteilte.map(e => (
            <Karte key={e.id} satz={e.daten} zusatz={e.von ? `von ${e.von}` : undefined} startText={startText} onArena={() => onArena(e.daten, e.id)}
              aktionen={<button className="chip" onClick={() => setBearb({ satz: { ...e.daten, titel: `${e.daten.titel} (Kopie)` }, geteilt: false })}>⧉ Kopieren</button>} />
          ))}
        </Abschnitt>
      )}

      <Abschnitt titel="Eingebaut">
        {EINGEBAUT.map(e => (
          <Karte key={e.id} satz={e.satz} startText={startText} onArena={() => onArena(e.satz)}
            aktionen={<>
              <button className="chip" onClick={() => setBearb({ satz: { ...e.satz, titel: `${e.satz.titel} (eigene Fassung)` }, geteilt: false })}>⧉ Anpassen</button>
              <button className="chip" title="Als Datei herunterladen" onClick={() => vorlageSpeichern(zumExport(e.satz), dateiname(e.satz))}>⬇</button>
            </>} />
        ))}
      </Abschnitt>
    </div>
  );
}

function Abschnitt({ titel, leer, children }: { titel: string; leer?: string; children: React.ReactNode }) {
  const hat = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <section>
      <h2 className="text-lg font-black mb-2">{titel}</h2>
      {hat
        ? <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">{children}</div>
        : <p className="text-sm text-muted">{leer}</p>}
    </section>
  );
}

function Karte({ satz, zusatz, aktionen, onArena, startText }: { satz: Fragensatz; zusatz?: string; aktionen?: React.ReactNode; onArena: () => void; startText: string }) {
  return (
    <div className="card p-3 flex flex-col gap-1">
      <div className="font-black">{satz.titel}</div>
      <div className="text-xs text-muted">❓ {satz.fragen.length} Fragen{zusatz ? ` · ${zusatz}` : ""}</div>
      {satz.info && <p className="text-sm text-muted line-clamp-2">{satz.info}</p>}
      <p className="text-sm line-clamp-2 italic text-muted">»{satz.fragen[0]?.frage}« …</p>
      <div className="flex flex-wrap gap-1 mt-auto pt-2">
        <button className="chip chip-on" onClick={onArena}>{startText}</button>
        {aktionen}
      </div>
    </div>
  );
}

function CaputhWahl({ onClose, onWahl }: { onClose: () => void; onWahl: (id: number) => void }) {
  const { data, isLoading } = useQuery({ queryKey: ["capuths"], queryFn: api.capuths.list });
  return (
    <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div className="card p-4 w-full max-w-lg max-h-[80vh] overflow-auto flex flex-col gap-2" onClick={e => e.stopPropagation()}
        role="dialog" aria-label="Caputh übernehmen">
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-black">🦉 Fragen aus einem Caputh</h2>
          <button className="chip" onClick={onClose} aria-label="Schließen">✕</button>
        </div>
        <p className="text-sm text-muted">Übernommen werden Fragen mit einer oder mehreren richtigen Antworten und Wahr/Falsch. Umfragen, Sortieren, Zeitstrahl und Karte bleiben weg.</p>
        {isLoading && <p className="text-muted">Lade …</p>}
        {data && !data.length && <p className="text-muted">Noch keine Capuths.</p>}
        {data?.map(q => (
          <button key={q.id} className="text-left rounded-xl border border-line px-3 py-2 hover:bg-surface-hover" onClick={() => onWahl(q.id)}>
            <div className="font-bold">{q.title}</div>
            <div className="text-xs text-muted">{q.question_count} Aufgaben</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function Editor({ start, geteiltStart, speichernText, onAbbrechen, onSpeichern }: {
  start: Fragensatz; geteiltStart: boolean; speichernText: string;
  onAbbrechen: () => void; onSpeichern: (s: Fragensatz, geteilt: boolean) => Promise<void>;
}) {
  const [s, setS] = useState<Fragensatz>(start);
  const [geteilt, setGeteilt] = useState(geteiltStart);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const pr = pruefe(s);
  const ok = !pr.satz && !Object.keys(pr.fragen).length;

  const frageSetzen = (i: number, f: Frage) => setS(alt => ({ ...alt, fragen: alt.fragen.map((x, j) => (j === i ? f : x)) }));
  const verschieben = (i: number, d: number) => setS(alt => {
    const j = i + d;
    if (j < 0 || j >= alt.fragen.length) return alt;
    const fragen = [...alt.fragen];
    [fragen[i], fragen[j]] = [fragen[j], fragen[i]];
    return { ...alt, fragen };
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 grid gap-3 sm:grid-cols-[2fr_3fr]">
        <label className="flex flex-col gap-1">
          <span className="label">Titel</span>
          <input className="input" value={s.titel} maxLength={120} onChange={e => setS({ ...s, titel: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Info (optional)</span>
          <input className="input" value={s.info ?? ""} maxLength={500} placeholder="Klassenstufe, Thema …"
            onChange={e => setS({ ...s, info: e.target.value })} />
        </label>
      </div>

      {s.fragen.map((f, i) => (
        <div key={i} className="card p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="font-black text-muted w-8">{i + 1}.</span>
            <input className="input flex-1" value={f.frage} maxLength={300} placeholder="Frage (LaTeX zwischen $…$ geht)"
              aria-label={`Frage ${i + 1}`} onChange={e => frageSetzen(i, { ...f, frage: e.target.value })} />
            <button className="chip" disabled={i === 0} onClick={() => verschieben(i, -1)} aria-label="nach oben">↑</button>
            <button className="chip" disabled={i === s.fragen.length - 1} onClick={() => verschieben(i, 1)} aria-label="nach unten">↓</button>
            <button className="chip text-bad" disabled={s.fragen.length === 1} aria-label={`Frage ${i + 1} löschen`}
              onClick={() => setS({ ...s, fragen: s.fragen.filter((_, j) => j !== i) })}>🗑</button>
          </div>
          <div className="grid sm:grid-cols-2 gap-2 pl-10">
            {f.antworten.map((a, j) => {
              const richtig = richtigeListe(f).includes(j);
              return (
                <div key={j} className="flex items-center gap-2">
                  <span className={`${ANTWORT_FARBEN[j]} w-3 self-stretch rounded`} aria-hidden />
                  <input className="input flex-1" value={a} maxLength={120} placeholder={`Antwort ${j + 1}`}
                    aria-label={`Frage ${i + 1}, Antwort ${j + 1}`}
                    onChange={e => frageSetzen(i, { ...f, antworten: f.antworten.map((x, k) => (k === j ? e.target.value : x)) })} />
                  <button className={`chip ${richtig ? "chip-on" : ""}`} aria-pressed={richtig}
                    title="Richtig — mehrere richtige gehen, jede zählt" onClick={() => frageSetzen(i, umschalten(f, j))}>
                    {richtig ? "✓ richtig" : "falsch"}
                  </button>
                  <button className="chip" disabled={f.antworten.length <= 2} aria-label="Antwort entfernen"
                    onClick={() => frageSetzen(i, antwortWeg(f, j))}>✕</button>
                </div>
              );
            })}
          </div>
          <div className="pl-10 flex items-center gap-3">
            {f.antworten.length < MAX_ANTWORTEN && (
              <button className="chip" onClick={() => frageSetzen(i, { ...f, antworten: [...f.antworten, ""] })}>＋ Antwort</button>
            )}
            {pr.fragen[i] && <span className="text-sm text-bad">⚠ {pr.fragen[i]}</span>}
          </div>
        </div>
      ))}

      <div className="flex flex-wrap gap-2 items-center sticky bottom-0 bg-page py-3 border-t border-line">
        <button className="btn-secondary" onClick={() => setS({ ...s, fragen: [...s.fragen, neueFrage()] })}>＋ Frage</button>
        <label className="flex items-center gap-2 text-sm ml-2">
          <input type="checkbox" checked={geteilt} onChange={e => setGeteilt(e.target.checked)} /> 👥 Mit Kolleg·innen teilen
        </label>
        <span className="flex-1" />
        {pr.satz && <span className="text-sm text-bad">⚠ {pr.satz}</span>}
        {fehler && <span className="text-sm text-bad">{fehler}</span>}
        <button className="btn-secondary" onClick={() => vorlageSpeichern(zumExport(s), dateiname(s))}>⬇ Als Datei</button>
        <button className="btn-secondary" onClick={onAbbrechen}>Abbrechen</button>
        <button className="btn-primary" disabled={!ok || laeuft} onClick={async () => {
          setLaeuft(true);
          setFehler(null);
          try { await onSpeichern({ ...s, fragen: s.fragen }, geteilt); }
          catch (e) { setFehler(serverText(e)); }
          finally { setLaeuft(false); }
        }}>{speichernText}</button>
      </div>
    </div>
  );
}

/** Fehlertext des Servers ({"detail": "..."}) lesbar machen. */
function serverText(e: unknown): string {
  const roh = e instanceof Error ? e.message : String(e);
  try {
    const d = JSON.parse(roh).detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) return d.map((x: { msg: string }) => x.msg).join("; ");
  } catch { /* kein JSON */ }
  return roh;
}
