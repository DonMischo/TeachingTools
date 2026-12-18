"use client";
/** Geführte Übungen: Aufgabenliste, ein eigenes Blatt je Übung, Haken je Schritt. */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { useGemerkt } from "@/hooks/useGemerkt";
import { bereinige } from "@/lib/schreibwerkstatt/vorlagen";
import { type Dokument } from "@/lib/schreibwerkstatt/datei";
import { aktuellerSchritt, schrittErledigt, UEBUNGEN, type Uebung } from "@/lib/schreibwerkstatt/uebungen";
import Elemente from "./Elemente";
import Schreibblatt from "./Schreibblatt";

export const ALLE_UEBUNGEN = [{ id: "elemente", titel: "Textelemente benennen", icon: "🧩", ziel: "gest-01" }, ...UEBUNGEN];

export default function Uebungen({ geschafft, setGeschafft, gewaehlt, setGewaehlt }: {
  geschafft: Record<string, boolean>;
  setGeschafft: (id: string) => void;
  gewaehlt: string;
  setGewaehlt: (id: string) => void;
}) {
  const aktuell = ALLE_UEBUNGEN.find(u => u.id === gewaehlt) ?? ALLE_UEBUNGEN[0];
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Übung wählen">
        {ALLE_UEBUNGEN.map(u => (
          <button key={u.id} type="button" aria-pressed={u.id === aktuell.id} onClick={() => setGewaehlt(u.id)}
            className={`chip ${u.id === aktuell.id ? "chip-on" : ""}`}>
            {geschafft[u.id] ? "✔" : u.icon} {u.titel}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">Lehrplan MBI, Kl. 5/6: Ziel {aktuell.ziel}</p>
      {aktuell.id === "elemente"
        ? <Elemente geschafft={!!geschafft.elemente} />
        : <EditorUebung key={aktuell.id} u={UEBUNGEN.find(x => x.id === aktuell.id)!} geschafft={!!geschafft[aktuell.id]} fertig={() => setGeschafft(aktuell.id)} />}
    </div>
  );
}

function EditorUebung({ u, geschafft, fertig }: { u: Uebung; geschafft: boolean; fertig: () => void }) {
  const melden = useSimMelden();
  const start = useMemo(() => u.start(), [u]);
  const [roh, setRoh] = useGemerkt<Dokument>(`hp_schreibwerkstatt_uebung_${u.id}`, start);
  const fuelle = useCallback((r: Dokument): Dokument => ({ ...start, ...r, stile: bereinige(r.stile), text: typeof r.text === "string" ? r.text : start.text }), [start]);
  const dok = useMemo(() => fuelle(roh), [roh, fuelle]);
  const erledigt = schrittErledigt(u, dok);
  const jetzt = aktuellerSchritt(u, dok);
  const fertigMeldung = useRef(false);
  useEffect(() => {
    if (jetzt === -1 && !fertigMeldung.current) {
      fertigMeldung.current = true;
      melden.geloest(u.id, true, `Übung »${u.titel}« geschafft`);
      fertig();
    }
  }, [jetzt, melden, u, fertig]);
  const veraendert = JSON.stringify({ t: dok.text, s: dok.stile, v: dok.inhaltsverzeichnis }) !== JSON.stringify({ t: start.text, s: start.stile, v: start.inhaltsverzeichnis });
  const schritt = jetzt >= 0 ? u.schritte[jetzt] : null;
  return (
    <div className="grid gap-3">
      <section className="card grid gap-2 p-3" aria-label="Aufgabe">
        <h2 className="text-lg font-black">{u.icon} {u.titel}</h2>
        <p className="text-sm text-muted">{u.einleitung}</p>
        <ol className="grid gap-1">
          {u.schritte.map((s, i) => {
            const rest = !erledigt[i] && s.offen ? s.offen(dok) : 0;
            return (
              <li key={i} className={`flex gap-2 text-sm ${erledigt[i] ? "text-ok" : i === jetzt ? "font-bold" : "text-muted"}`}>
                <span aria-hidden>{erledigt[i] ? "✔" : i === jetzt ? "👉" : "○"}</span>
                <span>{s.text}{rest > 0 && veraendert ? ` (noch ${rest})` : ""}</span>
              </li>
            );
          })}
        </ol>
        {jetzt === -1 && <p className="font-bold text-ok">✔ Geschafft! Du kannst die Datei speichern oder mit »Neu beginnen« von vorn anfangen.</p>}
        {geschafft && jetzt !== -1 && <p className="text-sm text-muted">Diese Übung hast du schon einmal geschafft.</p>}
        <div>
          <button type="button" className="btn-secondary" onClick={() => { fertigMeldung.current = false; setRoh(u.start()); }}>↺ Neu beginnen</button>
        </div>
      </section>
      <Tipp text={veraendert && schritt?.hinweis ? schritt.hinweis : null}>
        {veraendert && schritt?.hinweis && <p className="text-sm text-muted">💡 {schritt.hinweis}</p>}
      </Tipp>
      <Schreibblatt dok={dok} setDok={f => setRoh(r => f(fuelle(r)))} uebung />
    </div>
  );
}
