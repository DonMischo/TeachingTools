"use client";
/**
 * Play-Along: die Stückesammlung — eingebaute, eigene und von Kolleg·innen
 * geteilte Arrangements. Von hier geht es auf die Bühne, in den Editor, als
 * Datei hinaus und herein.
 *
 * Wie bei Caputh und TaskCrawler: »📄 Vorlage« lädt ein Beispiel samt
 * KI-Anleitung (Instrumente wählbar), »⬆ Hochladen« speichert eine fertige
 * Datei gleich als eigenes Stück. Geprüft wird auf dem Server
 * (api/playalong_stueck.py), seine Meldung nennt Stimme, Takt und Schlag.
 */
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, type PlayalongStueckKurz } from "@/lib/api";
import type { Stueck } from "@/lib/playalong/typen";
import { ARTEN, stimmFarbe } from "@/lib/playalong/typen";
import { EINGEBAUT, neuesStueck } from "@/lib/playalong/stuecke";
import { VorlageDialog, vorlageSpeichern } from "@/components/vorlagen/VorlageDialog";
import { Editor } from "./Editor";

type Bearbeitung = { stueck: Stueck; id?: number; geteilt: boolean } | null;

export const EIGENE_SCHLUESSEL = ["playalong-stuecke"];

function herunterladen(s: Stueck) {
  const blob = new Blob([JSON.stringify(s, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${s.titel.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "stueck"}.playalong.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function Stuecke({ eigene, lehrkraft, onBuehne }: {
  eigene: PlayalongStueckKurz[];
  lehrkraft: boolean;
  onBuehne: (s: Stueck) => void;
}) {
  const qc = useQueryClient();
  const [bearb, setBearb] = useState<Bearbeitung>(null);
  const [meldung, setMeldung] = useState<{ text: string; fehler?: boolean } | null>(null);
  const [vorlage, setVorlage] = useState(false);
  const datei = useRef<HTMLInputElement>(null);

  async function hochladen(f: File | undefined) {
    if (!f) return;
    try {
      let daten: unknown;
      try { daten = JSON.parse(await f.text()); } catch { throw new Error("Das ist kein gültiges JSON."); }
      const neu = await api.playalong.anlegen(daten, false);
      await qc.invalidateQueries({ queryKey: EIGENE_SCHLUESSEL });
      setMeldung({ text: `»${neu.titel}« hochgeladen — steht unter »Meine Stücke«.` });
    } catch (e) {
      setMeldung({ text: `Die Datei passt nicht: ${serverText(e)}`, fehler: true });
    }
    if (datei.current) datei.current.value = "";
  }

  if (bearb) {
    return (
      <Editor start={bearb.stueck} geteiltStart={bearb.geteilt}
        speichernText={bearb.id ? "💾 Speichern" : "💾 Als eigenes Stück speichern"}
        onAbbrechen={() => setBearb(null)}
        onSpeichern={async (s, geteilt) => {
          const neu = bearb.id ? await api.playalong.aendern(bearb.id, s, geteilt) : await api.playalong.anlegen(s, geteilt);
          await qc.invalidateQueries({ queryKey: EIGENE_SCHLUESSEL });
          setBearb({ stueck: neu.daten, id: neu.id, geteilt: neu.geteilt });
          setMeldung({ text: `»${neu.titel}« gespeichert.` });
        }} />
    );
  }

  const meine = eigene.filter(e => e.mein);
  const dialog = vorlage && (
    <VorlageDialog titel="Play-Along-Vorlage für die KI" mitWerkzeugen={false} bausteineTitel="Instrumente"
      immer="Tempo, Takt, Teile, Stufen (leicht/mittel/knifflig) und die Kurzschrift für Muster."
      optionen={api.playalong.templateOptionen} onClose={() => setVorlage(false)}
      onDownload={async a => { setVorlage(false); vorlageSpeichern(await api.playalong.template(a), "playalong_vorlage.json"); }} />
  );
  const geteilte = eigene.filter(e => !e.mein);

  return (
    <div className="flex flex-col gap-5">
      {dialog}
      {lehrkraft && (
        <div className="flex flex-wrap gap-2 items-center">
          <button className="btn-primary" onClick={() => setBearb({ stueck: neuesStueck(), geteilt: false })}>✨ Neues Stück</button>
          <button className="btn-secondary" onClick={() => setVorlage(true)}
            title="JSON-Vorlage mit KI-Anleitung: Instrumente wählen, von einer KI ausfüllen lassen, hochladen">📄 Vorlage</button>
          <button className="btn-secondary" onClick={() => datei.current?.click()}>⬆ Hochladen</button>
          <input ref={datei} type="file" accept=".json,application/json" hidden onChange={e => hochladen(e.target.files?.[0])} />
          {meldung && <span role="status" className={`text-sm ${meldung.fehler ? "text-bad" : "text-muted"}`}>{meldung.text}</span>}
        </div>
      )}

      {lehrkraft && (
        <Abschnitt titel="Meine Stücke" leer="Noch keine eigenen Stücke. Ein eingebautes kopieren und anpassen geht am schnellsten.">
          {meine.map(e => (
            <Karte key={e.id} stueck={e.daten} zusatz={e.geteilt ? "👥 geteilt" : undefined}
              onBuehne={() => onBuehne(e.daten)}
              aktionen={<>
                <button className="chip" onClick={() => setBearb({ stueck: e.daten, id: e.id, geteilt: e.geteilt })}>✏️ Bearbeiten</button>
                <button className="chip" onClick={() => herunterladen(e.daten)} title="Als Datei herunterladen">⬇</button>
                <button className="chip text-bad" onClick={async () => {
                  if (!confirm(`»${e.titel}« endgültig löschen?`)) return;
                  await api.playalong.loeschen(e.id);
                  qc.invalidateQueries({ queryKey: EIGENE_SCHLUESSEL });
                }}>🗑</button>
              </>} />
          ))}
        </Abschnitt>
      )}

      {geteilte.length > 0 && (
        <Abschnitt titel="Von Kolleg·innen">
          {geteilte.map(e => (
            <Karte key={e.id} stueck={e.daten} zusatz={e.von ? `von ${e.von}` : undefined} onBuehne={() => onBuehne(e.daten)}
              aktionen={<button className="chip" onClick={() => setBearb({ stueck: { ...e.daten, titel: `${e.daten.titel} (Kopie)` }, geteilt: false })}>⧉ Kopieren</button>} />
          ))}
        </Abschnitt>
      )}

      <Abschnitt titel="Eingebaut">
        {EINGEBAUT.map(e => (
          <Karte key={e.id} stueck={e.stueck} onBuehne={() => onBuehne(e.stueck)}
            aktionen={lehrkraft ? <>
              <button className="chip" onClick={() => setBearb({ stueck: { ...e.stueck, titel: `${e.stueck.titel} (eigene Fassung)` }, geteilt: false })}>⧉ Anpassen</button>
              <button className="chip" onClick={() => herunterladen(e.stueck)} title="Als Datei herunterladen">⬇</button>
            </> : undefined} />
        ))}
      </Abschnitt>
    </div>
  );
}

function Abschnitt({ titel, leer, children }: { titel: string; leer?: string; children: React.ReactNode[] | React.ReactNode }) {
  const hat = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <section>
      <h2 className="text-lg font-black mb-2">{titel}</h2>
      {hat
        ? <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">{children}</div>
        : <p className="text-sm text-muted">{leer}</p>}
    </section>
  );
}

function Karte({ stueck, zusatz, aktionen, onBuehne }: { stueck: Stueck; zusatz?: string; aktionen?: React.ReactNode; onBuehne: () => void }) {
  const arten = [...new Set(stueck.stimmen.map(s => s.art))];
  return (
    <div className="card p-0 overflow-hidden flex flex-col">
      <button onClick={onBuehne} className="relative h-20 overflow-hidden text-left group" aria-label={`${stueck.titel} auf die Bühne`}
        style={{ background: "linear-gradient(135deg,#1e0b46,#05010f)" }}>
        <div className="absolute inset-0 flex gap-[3px] px-2 items-end pb-2 opacity-90">
          {stueck.stimmen.slice(0, 10).map((s, i) => {
            const f = stimmFarbe(s, i);
            return <div key={s.id} className="flex-1 rounded-t" style={{ height: `${30 + ((s.noten.length * 7 + i * 13) % 60)}%`, background: `linear-gradient(0deg, ${f}, ${f}33)`, boxShadow: `0 0 10px ${f}88` }} />;
          })}
        </div>
        <span className="absolute inset-0 grid place-items-center text-white text-3xl font-black opacity-0 group-hover:opacity-100 bg-black/40 transition">▶ Auf die Bühne</span>
      </button>
      <div className="p-3 flex flex-col gap-1 flex-1">
        <div className="font-black">{stueck.titel}</div>
        <div className="text-xs text-muted">
          {arten.map(a => ARTEN.find(x => x.id === a)?.icon).join(" ")} · {stueck.stimmen.length} Stimmen · {stueck.takte} Takte · {stueck.zaehler}/4 · ♩ = {stueck.tempo}{zusatz ? ` · ${zusatz}` : ""}
        </div>
        {stueck.info && <p className="text-sm text-muted line-clamp-3">{stueck.info}</p>}
        <div className="flex flex-wrap gap-1 mt-auto pt-2">
          <button className="chip chip-on" onClick={onBuehne}>▶ Bühne</button>
          {aktionen}
        </div>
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
    if (Array.isArray(d)) return d.map(x => x.msg).join("; ");
  } catch { /* kein JSON */ }
  return roh;
}
