"use client";
/**
 * Die Übergänge im Bild: Pins an der Stelle, wo etwas an das nächste Rechenwerk
 * übergibt, die Karte mit Werten und Rechnung, und die Zeitleiste zum Spulen.
 *
 * Alles liest nur `LaborEreignis` (kern/ereignis.ts); weder Löser noch Bühne
 * kommen vor. Die Pins sitzen als Knöpfe über der Bühne, nicht in ihr: so
 * funktionieren sie in 2D und 3D gleich und sind mit der Tastatur erreichbar.
 */
import { zumBild } from "@/lib/physik/kern/bearbeiten";
import { zahl, type EreignisArt, type LaborEreignis } from "@/lib/physik/kern/ereignis";
import type { Blick } from "@/lib/physik/typen";

export const EREIGNIS_ICON: Record<EreignisArt, string> = {
  stoss: "💥", bruch: "💔", geloest: "🔓", kontakt: "🔘", strom: "⚡", licht: "🔆", waerme: "🔥",
  magnet: "🧲", induktion: "🌀", schwingung: "〰️", zerfall: "☢️", ladung: "➕", druck: "🫧",
};

export const EREIGNIS_NAME: Record<EreignisArt, string> = {
  stoss: "Stoß", bruch: "Bruch", geloest: "Auslöser", kontakt: "Schalter", strom: "Strom", licht: "Licht",
  waerme: "Wärme", magnet: "Magnetismus", induktion: "Induktion", schwingung: "Schwingung",
  zerfall: "Zerfall", ladung: "Ladung", druck: "Druck",
};

const sekunden = (t: number) => `${zahl(t, 3)} s`;

/** Wie lange ein neuer Pin hervorgehoben bleibt. */
const FRISCH = 1.6;

export function Pins({ ereignisse, blick, jetzt, gewaehlt, onWaehle }: {
  ereignisse: LaborEreignis[];
  blick: Blick;
  /** Die Zeit des Versuchs, in Sekunden. */
  jetzt: number;
  gewaehlt: number | null;
  onWaehle: (nr: number) => void;
}) {
  // Liegen mehrere an einer Stelle (ein Stoß, der Strom und Licht auslöst), rücken sie auseinander.
  const belegt = new Map<string, number>();
  return (
    <div className="absolute inset-0 z-10 pointer-events-none" aria-label="Ereignisse">
      {ereignisse.map(e => {
        const p = zumBild(e.ort, blick);
        if (p.x < -20 || p.y < -20 || p.x > blick.breite + 20 || p.y > blick.hoehe + 20) return null;
        const schluessel = `${Math.round(p.x / 18)}:${Math.round(p.y / 18)}`;
        const n = belegt.get(schluessel) ?? 0;
        belegt.set(schluessel, n + 1);
        const frisch = jetzt - e.t < FRISCH;
        const aktiv = gewaehlt === e.nr;
        return (
          <button
            key={e.nr}
            type="button"
            onPointerDown={ev => ev.stopPropagation()}
            onClick={() => onWaehle(e.nr)}
            aria-label={`${EREIGNIS_NAME[e.art]}: ${e.titel}, bei ${sekunden(e.t)}`}
            aria-pressed={aktiv}
            title={e.titel}
            className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 grid place-items-center rounded-full border text-sm leading-none shadow-lg transition-transform hover:scale-125 focus-visible:scale-125 ${
              aktiv
                ? "w-9 h-9 border-[var(--accent)] bg-[var(--surface)] ring-2 ring-[var(--accent)]"
                : frisch
                  ? "w-8 h-8 border-[var(--accent)] bg-[var(--surface)] animate-pulse"
                  : "w-7 h-7 border-[var(--border)] bg-[var(--surface)]/85 opacity-80"
            }`}
            style={{ left: p.x + n * 14, top: p.y - 24 - n * 6 }}
          >
            <span aria-hidden="true">{EREIGNIS_ICON[e.art]}</span>
          </button>
        );
      })}
    </div>
  );
}

export function EreignisKarte({ ereignis, spulbar, onSpule, onZu }: {
  ereignis: LaborEreignis;
  spulbar: boolean;
  onSpule: () => void;
  onZu: () => void;
}) {
  const r = ereignis.rechnung;
  return (
    <section
      aria-label="Ereignis"
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm flex flex-col gap-2"
    >
      <header className="flex items-start gap-2">
        <span className="text-2xl leading-none" aria-hidden="true">{EREIGNIS_ICON[ereignis.art]}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">
            {EREIGNIS_NAME[ereignis.art]} · bei {sekunden(ereignis.t)}
          </div>
          <h3 className="font-bold">{ereignis.titel}</h3>
        </div>
        <button onClick={onZu} aria-label="Karte schließen"
          className="rounded-lg px-2 py-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)]">✕</button>
      </header>

      {ereignis.werte.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
          {ereignis.werte.map(w => (
            <div key={w.name} className="contents">
              <dt className="text-[var(--text-muted)]">{w.name}</dt>
              <dd className="font-mono tabular-nums">{zahl(w.wert)} {w.einheit}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="rounded-xl bg-[var(--surface-hover)] px-3 py-2 font-mono text-[13px] leading-relaxed">
        <div className="font-bold">{r.formel}</div>
        <div className="text-[var(--text-muted)]">= {r.eingesetzt}</div>
        <div className="font-bold">= {r.ergebnis}</div>
      </div>

      <button
        onClick={onSpule}
        disabled={!spulbar}
        title={spulbar ? "Den Versuch bis hierher neu aufbauen" : "Nach dem Greifen mit der Hand nicht mehr zu wiederholen"}
        className="self-start rounded-xl border border-[var(--accent)] text-[var(--accent)] px-3 py-1.5 font-bold hover:bg-[var(--surface-hover)] disabled:opacity-40"
      >
        ⏪ Hierher zurückspulen
      </button>
    </section>
  );
}

export function Zeitleiste({ ereignisse, jetzt, gewaehlt, spulbar, onWaehle, onSpringe }: {
  ereignisse: LaborEreignis[];
  jetzt: number;
  gewaehlt: number | null;
  spulbar: boolean;
  onWaehle: (nr: number) => void;
  onSpringe: (t: number) => void;
}) {
  const ende = Math.max(5, Math.ceil(jetzt));
  const prozent = (t: number) => `${Math.min(100, (t / ende) * 100)}%`;
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2" aria-label="Zeitleiste">
      <div className="flex items-center gap-3">
        <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">Zeit</span>
        <div className="relative flex-1 h-9">
          <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded bg-[var(--border)]" />
          <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded bg-[var(--accent)]" style={{ width: prozent(jetzt) }} />
          {ereignisse.map(e => (
            <button
              key={e.nr}
              type="button"
              onClick={() => onWaehle(e.nr)}
              aria-label={`${e.titel}, ${sekunden(e.t)}`}
              aria-pressed={gewaehlt === e.nr}
              title={`${sekunden(e.t)} · ${e.titel}`}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center rounded-full border bg-[var(--surface)] text-[11px] leading-none w-6 h-6 hover:scale-125 ${
                gewaehlt === e.nr ? "border-[var(--accent)] ring-2 ring-[var(--accent)]" : "border-[var(--border)]"
              }`}
              style={{ left: prozent(e.t) }}
            >
              <span aria-hidden="true">{EREIGNIS_ICON[e.art]}</span>
            </button>
          ))}
        </div>
        <span className="font-mono text-xs tabular-nums w-16 text-right">{sekunden(jetzt)}</span>
      </div>
      <div className="flex items-center gap-3 mt-1 text-[11px] text-[var(--text-muted)]">
        <span>{ereignisse.length === 0 ? "Noch nichts passiert." : `${ereignisse.length} Ereignisse — antippen für die Rechnung.`}</span>
        {spulbar ? (
          <label className="ml-auto flex items-center gap-2">
            Spulen
            <input type="range" min={0} max={ende} step={0.05} value={Math.min(jetzt, ende)}
              onChange={ev => onSpringe(Number(ev.target.value))} aria-label="Zurückspulen auf Zeit" className="accent-[var(--accent)] w-40" />
          </label>
        ) : (
          <span className="ml-auto">Spulen geht nicht mehr — du hast etwas mit der Hand bewegt.</span>
        )}
      </div>
    </div>
  );
}
