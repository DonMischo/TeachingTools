"use client";
/**
 * Mikrofon, Lautstärkeziel und Kalibrierung: ein Block für die Einrichtung
 * und die Einstellungs-Schublade. Dazu der Pegelmesser, den die Szene auf
 * Wunsch auch selbst zeigt.
 */
import { grenzeFuer, ZIEL_NAMEN } from "@/lib/ruhesafari/laut";
import type { Einstellungen, Lautstaerkeziel } from "@/lib/ruhesafari/typen";
import { MIKRO_MELDUNG, type Geraet, type MikroStatus } from "./useMikrofon";

type Aendern = (f: (e: Einstellungen) => Einstellungen) => void;

export interface MikroSteuerung {
  status: MikroStatus;
  geraete: Geraet[];
  starten: (id?: string | null) => void;
}

const ZIEL_TEXT: Record<Lautstaerkeziel, string> = {
  stumm: "kein Reden",
  einzel: "höchstens Flüstern",
  partner: "leise Gespräche",
};

/** Waagrechter Balken: Füllung = Lautstärke, Strich = Grenze. Werte 0–100. */
export function Pegelmesser({ pegel, grenze, hell = false, className = "" }: {
  pegel: number | null; grenze: number; hell?: boolean; className?: string;
}) {
  const p = Math.max(0, Math.min(100, pegel ?? 0));
  const zuLaut = pegel != null && pegel > grenze;
  return (
    <div className={`relative h-3 rounded-full overflow-hidden ${hell ? "bg-white/25" : "bg-surface-hover"} ${className}`}
      role="meter" aria-label="Lautstärke" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)}>
      <div className={`absolute inset-y-0 left-0 ${zuLaut ? "bg-bad" : "bg-ok"}`} style={{ width: `${p}%`, transition: "width 0.2s" }} />
      <div className={`absolute inset-y-0 w-0.5 ${hell ? "bg-white" : "bg-fg"}`} style={{ left: `${grenze}%` }} title="Grenze" />
    </div>
  );
}

export function MikrofonBlock({ cfg, aendern, mikro, pegel, grenze, kalibriert, onKalibrieren }: {
  cfg: Einstellungen;
  aendern: Aendern;
  mikro: MikroSteuerung;
  /** geglätteter Pegel (ohne Empfindlichkeit), solange gemessen wird */
  pegel: number | null;
  /** Grenze, die gerade gilt (laufende Phase oder Ziel der Einrichtung) */
  grenze: number;
  kalibriert: number | null;
  onKalibrieren: () => void;
}) {
  const fehler = mikro.status in MIKRO_MELDUNG ? MIKRO_MELDUNG[mikro.status as keyof typeof MIKRO_MELDUNG] : null;
  const anzeige = pegel == null ? null : pegel + cfg.empfindlichkeit;
  const zustand = anzeige == null ? null : anzeige > grenze ? "zu laut" : "Tiere kommen";
  return (
    <section className="flex flex-col gap-3" aria-label="Mikrofon und Lautstärke">
      <p className="text-xs text-muted">Gemessen wird nur die Lautstärke, direkt in diesem Browser. Nichts wird aufgenommen, gespeichert oder verschickt.</p>
      {fehler && <p className="text-sm text-bad" role="alert">{fehler}</p>}
      {mikro.status !== "an" ? (
        <button type="button" className="btn-secondary self-start" disabled={mikro.status === "fragt"} onClick={() => mikro.starten()}>
          🎙 Mikrofon einschalten
        </button>
      ) : mikro.geraete.length > 1 && (
        <select className="input py-1 text-sm" aria-label="Mikrofon wählen" value={cfg.mikrofonId ?? ""}
          onChange={e => { const id = e.target.value || null; aendern(c => ({ ...c, mikrofonId: id })); mikro.starten(id); }}>
          <option value="">Standard-Mikrofon</option>
          {mikro.geraete.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold">Lautstärke</span>
          <span className="flex-1" />
          {zustand && (
            <span className={`text-xs rounded-full px-2 py-0.5 ${zustand === "zu laut" ? "bg-bad/15 text-bad" : "bg-ok/15 text-ok"}`}>{zustand}</span>
          )}
        </div>
        <Pegelmesser pegel={anzeige} grenze={grenze} />
        <input type="range" min={20} max={90} value={Math.round(grenze)} aria-label="Grenze"
          disabled={cfg.phasenAn} className="w-full"
          onChange={e => aendern(c => ({ ...c, ziel: Number(e.target.value) }))} />
        <span className="text-xs text-muted">
          {cfg.phasenAn ? "Mit Phasen hat jede Phase ihr eigenes Ziel (Phasen-Liste)." : `Tiere kommen, solange der Balken links vom Strich bleibt (Grenze ${Math.round(grenze)}).`}
        </span>
      </div>

      {!cfg.phasenAn && (
        <div className="grid gap-1.5 sm:grid-cols-3">
          {(["stumm", "einzel", "partner"] as const).map(z => (
            <button key={z} type="button" aria-pressed={cfg.ziel === z} onClick={() => aendern(c => ({ ...c, ziel: z }))}
              className={`rounded-xl border px-3 py-2 text-left ${cfg.ziel === z ? "bg-accent text-accent-fg border-accent" : "border-line hover:border-muted"}`}>
              <div className="font-semibold text-sm">{ZIEL_NAMEN[z]}</div>
              <div className={`text-xs ${cfg.ziel === z ? "" : "text-muted"}`}>{ZIEL_TEXT[z]} · {Math.round(grenzeFuer(z, cfg))}</div>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-hover p-3">
        <div className="flex-1 min-w-40">
          <div className="text-sm font-semibold">Kalibrierung</div>
          <div className="text-xs text-muted">
            {cfg.kalibrierung != null ? `Ruhepegel des Raums: ${cfg.kalibrierung}. Die Ziele richten sich danach.` : "10 Sekunden so leise sein wie in der Stillarbeit."}
          </div>
        </div>
        <button type="button" className="btn-secondary text-sm" disabled={kalibriert != null || mikro.status !== "an"} onClick={onKalibrieren}>
          {kalibriert != null ? `… ${kalibriert} s` : "🎚 Kalibrieren"}
        </button>
        {cfg.kalibrierung != null && (
          <button type="button" className="text-xs text-muted hover:text-fg" onClick={() => aendern(c => ({ ...c, kalibrierung: null }))}>löschen</button>
        )}
      </div>
    </section>
  );
}
