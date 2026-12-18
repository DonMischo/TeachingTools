"use client";
/** Wartezimmer: wer ist da, und (Lehrkraft) welche Kanäle in welcher Reihenfolge. */
import { useState } from "react";
import { KANAELE, kanalVon, rundenZahl, type KanalId } from "@/lib/stillepost/kanaele";
import { zufallsSaetze } from "@/lib/stillepost/saetze";
import type { StillepostLive, Zustand } from "@/lib/stillepost/live";
import { KanalMarke, Wellen, farbe } from "./stil";

type Zeile = { id: KanalId; an: boolean };

export function Lobby({ z, live }: { z: Zustand; live: StillepostLive }) {
  const [liste, setListe] = useState<Zeile[]>(() => KANAELE.map(k => ({ id: k.id, an: true })));
  const lehrkraft = z.rolle === "lehrkraft";
  const gewaehlt = liste.filter(r => r.an).map(r => r.id);
  const runden = rundenZahl(z.anzahl, gewaehlt);
  const kannStarten = z.anzahl >= 2 && gewaehlt.length >= 1;

  const verschiebe = (i: number, d: -1 | 1) => setListe(l => {
    const j = i + d;
    if (j < 0 || j >= l.length) return l;
    const k = [...l];
    [k[i], k[j]] = [k[j], k[i]];
    return k;
  });
  const schalte = (id: KanalId) => setListe(l => l.map(r => (r.id === id ? { ...r, an: !r.an } : r)));
  // Etwas mehr Sätze als Personen schicken: Der Server sortiert zu kurze oder doppelte aus.
  const start = () => live.start(zufallsSaetze(z.anzahl + 4), gewaehlt);

  return (
    <div className="flex flex-col gap-4">
      <section className="card sp3-buehne p-5 flex flex-col gap-2">
        <Wellen />
        <div className="relative flex items-center gap-3">
          <span className="sp3-puls" style={farbe("#34d399")} aria-hidden="true" />
          <h2 className="text-xl font-black">
            {z.anzahl === 1 ? "1 Person ist da" : `${z.anzahl} Personen sind da`}
          </h2>
        </div>
        {lehrkraft ? (
          <ul className="relative flex flex-wrap gap-2" aria-label="Wer ist da">
            {(z.namen ?? []).map(n => (
              <li key={n.key} className={`chip ${n.da ? "chip-on" : ""}`}>{n.name}{n.da ? "" : " (weg)"}</li>
            ))}
            {!z.namen?.length && <li className="text-sm text-muted">Noch niemand. Lass alle mit dem Code beitreten.</li>}
          </ul>
        ) : z.rolle === "zuschauer" ? (
          <p className="relative text-sm text-muted">Du schaust zu, bis die Lehrkraft eine neue Partie startet.</p>
        ) : (
          <p className="relative text-sm text-muted">Gleich geht es los. Die Lehrkraft startet die Partie, dann bekommst du einen Satz.</p>
        )}
      </section>

      {lehrkraft && (
        <section className="card p-5 flex flex-col gap-3">
          <h2 className="text-lg font-black">Kanäle wählen</h2>
          <p className="text-sm text-muted">
            Jede Runde läuft durch einen Kanal. Die Reihenfolge hier ist die Reihenfolge im Spiel.
          </p>
          <ol className="flex flex-col gap-2">
            {liste.map((r, i) => {
              const k = kanalVon(r.id)!;
              return (
                <li key={r.id} className="sp3-kanal flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-2"
                  style={farbe(k.akzent)}>
                  <label className="flex items-center gap-2 font-bold cursor-pointer">
                    <input type="checkbox" checked={r.an} onChange={() => schalte(r.id)} aria-label={`${k.name} benutzen`} />
                    <KanalMarke id={r.id} />
                  </label>
                  <span className="text-sm text-muted flex-1 min-w-[12rem]">{k.regel}</span>
                  <button type="button" className="btn-secondary" disabled={i === 0} aria-label={`${k.name} nach oben`}
                    onClick={() => verschiebe(i, -1)}>▲</button>
                  <button type="button" className="btn-secondary" disabled={i === liste.length - 1} aria-label={`${k.name} nach unten`}
                    onClick={() => verschiebe(i, 1)}>▼</button>
                </li>
              );
            })}
          </ol>
          <p className="text-sm">
            {z.anzahl < 2
              ? "Du brauchst mindestens zwei Personen, die mitspielen. Die Lehrkraft spielt nicht mit."
              : gewaehlt.length === 0
                ? "Wähle mindestens einen Kanal."
                : <>Mit {z.anzahl} Personen und {gewaehlt.length} {gewaehlt.length === 1 ? "Kanal" : "Kanälen"} gibt es <b>{runden} {runden === 1 ? "Runde" : "Runden"}</b>.</>}
          </p>
          <div>
            <button type="button" className="btn-primary" disabled={!kannStarten} onClick={start}>▶ Start</button>
          </div>
        </section>
      )}
    </div>
  );
}
