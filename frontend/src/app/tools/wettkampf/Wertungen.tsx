"use client";
/**
 * Wertungen eines Wettkampfs: mehrere gleichzeitig wählbar, jede mit eigener
 * Punktestaffelung (Punkte je Platz + Trostpunkte für den Rest). Die Punkte
 * aller Wertungen werden addiert. Genutzt beim Anlegen und im Entwurf.
 */
import type { RankingMode, Wertung, WertungArt, WettkampfOut } from "@/lib/api";

export const WERTUNG_ARTEN: { art: WertungArt; label: string; desc: string; braucht?: "gender" | "group" }[] = [
  { art: "gesamt",    label: "🏆 Gesamt",           desc: "Eine Rangliste für alle." },
  { art: "gesamt_mf", label: "⚥ Gesamt ♂/♀",        desc: "Je eine Rangliste für ♂ und ♀.", braucht: "gender" },
  { art: "gruppe",    label: "👥 Pro Gruppe",        desc: "Jede Gruppe hat ihre eigene Rangliste.", braucht: "group" },
  { art: "gruppe_mf", label: "👥 Gruppe ♂/♀",        desc: "Innerhalb jeder Gruppe je ♂ und ♀.", braucht: "gender" },
  { art: "stufe",     label: "🏫 Pro Klassenstufe",  desc: "7a, 7b … bilden zusammen Stufe 7." },
  { art: "stufe_mf",  label: "🏫 Stufe ♂/♀",         desc: "Innerhalb jeder Stufe je ♂ und ♀.", braucht: "gender" },
];

export const wertungLabel = (art: string) => WERTUNG_ARTEN.find(a => a.art === art)?.label ?? art;

/** Staffel aus dem ersten Platz: 100 % · 60 % · 20 % · dann halbierend, nie unter trost+1. */
export function staffel(n: number, max: number, trost: number): number[] {
  return Array.from({ length: n }, (_, k) => {
    const i = k + 1;
    if (i === 1) return max;
    if (i === 2) return Math.max(trost + 1, Math.round(max * 0.6));
    return Math.max(trost + 1, Math.round(max * 0.2 * Math.pow(0.5, i - 3)));
  });
}

function neueWertung(art: WertungArt): Wertung {
  return art === "gesamt"
    ? { art, punkte: staffel(3, 100, 5), trost: 5 }
    : { art, punkte: staffel(3, 50, 2), trost: 2 };
}

const LEGACY: Record<RankingMode, WertungArt[]> = {
  overall: ["gesamt"],
  gender: ["gesamt_mf"],
  "overall+gender": ["gesamt", "gesamt_mf"],
  per_group: ["gruppe"],
  "per_group+gender": ["gruppe", "gruppe_mf"],
  per_group_merged: ["stufe"],
  "per_group_merged+gender": ["stufe", "stufe_mf"],
  both: ["gesamt", "gruppe"],
};

/** Gespeicherte Wertungen oder ein Vorschlag aus dem alten Ranglistenmodus. */
export function wertungenVon(w: WettkampfOut): Wertung[] {
  if (w.wertungen?.length) return w.wertungen;
  const n = w.rewarded_places ?? 3;
  return (LEGACY[w.ranking_mode] ?? ["gesamt"]).map(art => {
    const halb = art.endsWith("_mf");
    const max = halb ? Math.round(w.max_points / 2) : w.max_points;
    const trost = halb ? Math.round(w.trostpreis_points / 2) : w.trostpreis_points;
    return { art, punkte: staffel(n, max, trost), trost };
  });
}

/** Fehlertext oder null. */
export function pruefeWertungen(ws: Wertung[]): string | null {
  if (ws.length === 0) return "Mindestens eine Wertung wählen";
  for (const x of ws) {
    if (x.punkte.length === 0 || x.punkte.some(p => !(p >= 0)) || !(x.trost >= 0))
      return `${wertungLabel(x.art)}: Punkte fehlen oder sind negativ`;
  }
  return null;
}

const MEDAILLE = ["🥇", "🥈", "🥉"];

export function WertungenEditor({ value, onChange, disabled, daten }: {
  value: Wertung[];
  onChange: (ws: Wertung[]) => void;
  disabled?: boolean;
  /** Welche Angaben die Teilnehmer schon haben (für Hinweise); fehlt beim Anlegen */
  daten?: { gender: boolean; group: boolean };
}) {
  const an = new Set(value.map(x => x.art));

  function umschalten(art: WertungArt) {
    if (an.has(art)) onChange(value.filter(x => x.art !== art));
    // Reihenfolge wie in der Auswahl, damit die Liste ruhig bleibt
    else onChange(WERTUNG_ARTEN.flatMap(a => a.art === art ? [neueWertung(art)] : value.filter(x => x.art === a.art)));
  }

  function setze(art: WertungArt, f: (x: Wertung) => Wertung) {
    onChange(value.map(x => x.art === art ? f(x) : x));
  }

  function plaetze(x: Wertung, n: number) {
    n = Math.max(1, Math.min(30, n || 1));
    const vorschlag = staffel(n, x.punkte[0] ?? 10, x.trost);
    return { ...x, punkte: Array.from({ length: n }, (_, i) => x.punkte[i] ?? vorschlag[i]) };
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <span className="label">Wertungen <span className="text-muted font-normal">(mehrere möglich, Punkte werden addiert)</span></span>
        <div className="flex flex-wrap gap-1.5 mt-1">
          {WERTUNG_ARTEN.map(a => (
            <button key={a.art} type="button" disabled={disabled} title={a.desc}
              aria-pressed={an.has(a.art)}
              onClick={() => umschalten(a.art)}
              className={`chip ${an.has(a.art) ? "chip-on" : ""}`}>
              {an.has(a.art) ? "✓ " : ""}{a.label}
            </button>
          ))}
        </div>
      </div>

      {value.map(x => {
        const a = WERTUNG_ARTEN.find(b => b.art === x.art)!;
        const fehlt = daten && a.braucht && !daten[a.braucht];
        return (
          <div key={x.art} className="rounded-xl border border-line bg-page p-3 flex flex-col gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm">{a.label}</span>
              <span className="text-xs text-muted">{a.desc}</span>
              {fehlt && (
                <span className="text-[11px] text-bad border border-bad/40 rounded-full px-2">
                  {a.braucht === "gender" ? "noch kein Geschlecht eingetragen" : "noch keine Gruppen"}
                </span>
              )}
              <label className="ml-auto flex items-center gap-1.5 text-xs text-muted">
                Plätze
                <input type="number" min={1} max={30} disabled={disabled} aria-label={`Plätze ${a.label}`}
                  className="input w-16 py-1 text-sm text-center" value={x.punkte.length}
                  onChange={e => setze(x.art, y => plaetze(y, Number(e.target.value)))} />
              </label>
            </div>
            <div className="flex flex-wrap items-end gap-1.5">
              {x.punkte.map((p, i) => (
                <label key={i} className="flex flex-col items-center text-xs text-muted">
                  <span>{MEDAILLE[i] ?? `${i + 1}.`}</span>
                  <input type="number" min={0} disabled={disabled} aria-label={`${a.label} Platz ${i + 1}`}
                    className="input w-16 py-1 text-sm text-center font-semibold" value={p}
                    onChange={e => setze(x.art, y => ({ ...y, punkte: y.punkte.map((q, j) => j === i ? Number(e.target.value) : q) }))} />
                </label>
              ))}
              <label className="flex flex-col items-center text-xs text-muted">
                <span>Rest</span>
                <input type="number" min={0} disabled={disabled} aria-label={`${a.label} Trostpunkte`}
                  className="input w-16 py-1 text-sm text-center" value={x.trost}
                  onChange={e => setze(x.art, y => ({ ...y, trost: Number(e.target.value) }))} />
              </label>
              {!disabled && (
                <button type="button" className="text-xs text-muted hover:text-fg underline ml-1 mb-2"
                  title="Plätze 2 … aus dem 1. Platz staffeln (60 %, 20 %, dann halbierend)"
                  onClick={() => setze(x.art, y => ({ ...y, punkte: staffel(y.punkte.length, y.punkte[0] ?? 10, y.trost) }))}>
                  staffeln
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
