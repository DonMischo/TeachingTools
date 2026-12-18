"use client";
/**
 * Aufgaben: die Liste, der Auftrag und die Checkliste mit den Sternen.
 *
 * Das Panel rechnet nichts selbst — `pruefe` (lib/physik/aufgaben.ts) lässt den
 * Aufbau laufen. Hier steht nur, was man sieht: welche Aufgabe, was fehlt noch,
 * wie viele Sterne es gibt.
 */
import { KAPITEL, kapitelNachId } from "@/lib/physik/lehrplan";
import { AUFGABEN, type Aufgabe, type Pruefung, type Sterne } from "@/lib/physik/aufgaben";

const STUFEN = { regel: "Regel", ziel: "Ziel", stern2: "★★", stern3: "★★★" } as const;

export function Sternreihe({ n, gross }: { n: number; gross?: boolean }) {
  return (
    <span className={gross ? "text-lg" : "text-sm"} role="img" aria-label={`${n} von 3 Sternen`}>
      {[1, 2, 3].map(i => <span key={i} className={i <= n ? "text-warn" : "text-[var(--text-muted)] opacity-40"}>★</span>)}
    </span>
  );
}

export function Aufgaben({ aktiv, sichtbar = () => true, sterne, pruefung, beschaeftigt, onWaehle, onAlle, onPruefe, onZu }: {
  aktiv: Aufgabe | null;
  /** Welche Aufgaben die Lehrkraft für die Klasse freigegeben hat. */
  sichtbar?: (a: Aufgabe) => boolean;
  sterne: Sterne;
  pruefung: Pruefung | null;
  beschaeftigt: boolean;
  onWaehle: (a: Aufgabe) => void;
  onAlle: () => void;
  onPruefe: () => void;
  onZu: () => void;
}) {
  const liste = AUFGABEN.filter(sichtbar);
  const reihenfolge = KAPITEL.filter(k => liste.some(a => a.kapitel === k.id));
  const gesamt = liste.reduce((s, a) => s + (sterne[a.id] ?? 0), 0);
  return (
    <section aria-label="Aufgaben" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <h3 className="font-bold grow">🎯 Aufgaben <span className="font-normal text-[var(--text-muted)]">· {gesamt} von {liste.length * 3} ★</span></h3>
        <button onClick={onZu} className="rounded-xl border border-[var(--border)] px-2 py-1" aria-label="Aufgaben schließen">✕</button>
      </div>

      {!aktiv ? (
        <div className="flex flex-col gap-3">
          {reihenfolge.map(k => (
            <div key={k.id} className="flex flex-col gap-1">
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">{k.icon} {k.titel}</p>
              <div className="flex flex-wrap gap-2">
                {liste.filter(a => a.kapitel === k.id).map(a => (
                  <button key={a.id} onClick={() => onWaehle(a)}
                    className="rounded-xl border border-[var(--border)] px-3 py-2 text-left flex flex-col gap-0.5 hover:bg-[var(--surface-hover)]">
                    <span className="font-bold"><span aria-hidden="true">{a.icon}</span> {a.titel}</span>
                    <Sternreihe n={sterne[a.id] ?? 0} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-2">
            <div className="grow">
              <p className="font-bold"><span aria-hidden="true">{aktiv.icon}</span> {aktiv.titel}
                <span className="ml-2 text-xs font-normal text-[var(--text-muted)]">{kapitelNachId(aktiv.kapitel)?.titel}</span>
              </p>
              <p>{aktiv.auftrag}</p>
              <p className="text-xs text-[var(--text-muted)]">💭 {aktiv.hinweis}</p>
            </div>
            <Sternreihe n={sterne[aktiv.id] ?? 0} gross />
          </div>

          <div className="flex flex-wrap gap-2">
            <button onClick={onPruefe} disabled={beschaeftigt}
              className="rounded-xl bg-[var(--accent)] text-[var(--accent-text,#111)] px-3 py-2 font-bold disabled:opacity-50">
              ✅ Prüfen
            </button>
            <button onClick={() => onWaehle(aktiv)} className="rounded-xl border border-[var(--border)] px-3 py-2">↺ Neu anfangen</button>
            <button onClick={onAlle} className="rounded-xl border border-[var(--border)] px-3 py-2">☰ Alle Aufgaben</button>
          </div>

          {pruefung && (
            <div role="status" className="rounded-xl bg-[var(--surface-hover)] p-3 flex flex-col gap-2">
              <p className="font-bold flex items-center gap-2">
                <Sternreihe n={pruefung.sterne} gross />
                {pruefung.sterne === 0 ? "Noch nicht geschafft." : pruefung.sterne === 3 ? "Drei Sterne — stark!" : "Geschafft! Geht es noch besser?"}
              </p>
              <ul className="flex flex-col gap-1">
                {pruefung.punkte.map((p, i) => (
                  <li key={i} className={`flex gap-2 ${p.ok ? "" : "text-[var(--text-muted)]"}`}>
                    <span aria-label={p.ok ? "erfüllt" : "offen"} className={p.ok ? "text-ok" : ""}>{p.ok ? "✔" : "○"}</span>
                    <span className="grow">{p.text}</span>
                    <span className="text-xs text-[var(--text-muted)]">{STUFEN[p.stufe]}</span>
                  </li>
                ))}
              </ul>
              {pruefung.erreicht !== null && <p className="text-xs text-[var(--text-muted)]">Ziel erreicht nach {pruefung.erreicht.toFixed(2).replace(".", ",")} s.</p>}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
