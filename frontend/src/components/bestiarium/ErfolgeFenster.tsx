"use client";
import { useState } from "react";
import { ERFOLGE, hatErfolg, stapele } from "@/lib/bestiarium/erfolge";
import "@/lib/bestiarium/erfolgeListe";
import { t, type Sprache } from "@/lib/bestiarium/daten";
import type { Stand } from "@/lib/bestiarium/stand";

/**
 * Liste aller Erfolge, gleichartige gestapelt wie eine Erfolgsreihe in WoW (stapele): obenauf der zuletzt errungene, darunter
 * der nächste mit Fortschritt; aufgeklappt die ganze Reihe mit Datum. Errungene Stapel vorn, geheime erst, wenn errungen.
 */
export function ErfolgeFenster({ stand, sprache }: { stand: Stand; sprache: Sprache }) {
  const de = sprache === "de";
  const [offen, setOffen] = useState<ReadonlySet<string>>(new Set());
  const stapel = stapele(ERFOLGE, stand);
  const umschalten = (key: string) => setOffen(o => { const n = new Set(o); if (!n.delete(key)) n.add(key); return n; });
  const datum = (id: string) => new Date(stand.erfolge?.[id] ?? 0).toLocaleDateString(de ? "de-DE" : "en-GB");
  return (
    <div className="grid items-start gap-2 sm:grid-cols-2">
      {stapel.map(st => {
        const e = st.oben;
        const ja = hatErfolg(stand, e.id);
        const reihe = st.alle.length > 1;
        const auf = reihe && offen.has(st.key);
        const n = st.naechster;
        const f = n?.fortschritt?.(stand);
        return (
          <div key={st.key} className={`rounded-xl border border-line p-2 ${auf ? "sm:col-span-2" : ""}`}>
            <div className="flex items-center gap-3">
              <span className={`text-2xl ${ja ? "" : "opacity-55"}`} aria-hidden>{ja ? e.icon : "🔒"}</span>
              <span className={`min-w-0 flex-1 text-sm ${ja ? "" : "opacity-55"}`}>
                <b className="block">{t(e.name, sprache)}</b>
                <span className="text-muted">{t(e.text, sprache)}</span>
                {n && ja && (
                  <span className="block text-muted">
                    {de ? "Als Nächstes" : "Next"}: <b className="font-semibold">{t(n.name, sprache)}</b>{f && <span className="tabular-nums"> · {f.hat} / {f.ziel}</span>}
                  </span>
                )}
                {n && !ja && f && <span className="block tabular-nums text-muted">{f.hat} / {f.ziel}</span>}
                {f && (
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-line" aria-hidden>
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (100 * f.hat) / Math.max(1, f.ziel))}%` }} />
                  </span>
                )}
              </span>
              {reihe && (
                <button type="button" onClick={() => umschalten(st.key)} aria-expanded={auf}
                  aria-label={de ? `Reihe ${auf ? "zuklappen" : "aufklappen"}: ${st.errungen.length} von ${st.alle.length} errungen` : `${auf ? "Collapse" : "Expand"} series: ${st.errungen.length} of ${st.alle.length} earned`}
                  className="flex shrink-0 flex-col items-center rounded-lg border border-line px-1.5 py-0.5 text-xs text-muted hover:bg-line/40">
                  {st.alle.length <= 6 && (
                    <span className="tracking-tight" aria-hidden>{st.alle.map(x => (hatErfolg(stand, x.id) ? "●" : "○")).join("")}</span>
                  )}
                  <span className="tabular-nums">{st.errungen.length}/{st.alle.length} {auf ? "▴" : "▾"}</span>
                </button>
              )}
            </div>
            {auf && (
              <ul className="mt-2 grid gap-1 border-t border-line pt-2">
                {st.alle.map(x => {
                  const xja = hatErfolg(stand, x.id);
                  const xf = xja ? undefined : x.fortschritt?.(stand);
                  return (
                    <li key={x.id} className={`flex items-center gap-2 text-sm ${xja ? "" : "opacity-55"}`}>
                      <span className="w-6 text-center text-lg" aria-hidden>{xja ? x.icon : "🔒"}</span>
                      <span className="min-w-0 flex-1"><b>{t(x.name, sprache)}</b> <span className="text-muted">{t(x.text, sprache)}</span></span>
                      <span className="shrink-0 tabular-nums text-xs text-muted">{xja ? `✓ ${datum(x.id)}` : xf ? `${xf.hat} / ${xf.ziel}` : ""}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
      {!stapel.length && <p className="text-sm text-muted">{de ? "Noch keine Erfolge." : "No achievements yet."}</p>}
    </div>
  );
}
