"use client";
import { ERFOLGE, hatErfolg } from "@/lib/bestiarium/erfolge";
import "@/lib/bestiarium/erfolgeListe";
import { t, type Sprache } from "@/lib/bestiarium/daten";
import type { Stand } from "@/lib/bestiarium/stand";

/** Liste aller Erfolge: errungene vorn, geheime bleiben verborgen, bis sie errungen sind */
export function ErfolgeFenster({ stand, sprache }: { stand: Stand; sprache: Sprache }) {
  const de = sprache === "de";
  const sichtbar = ERFOLGE.filter(e => !e.geheim || hatErfolg(stand, e.id));
  const sortiert = [...sichtbar].sort((a, b) => Number(hatErfolg(stand, b.id)) - Number(hatErfolg(stand, a.id)));
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {sortiert.map(e => {
        const ja = hatErfolg(stand, e.id);
        const f = !ja ? e.fortschritt?.(stand) : undefined;
        return (
          <div key={e.id} className={`flex items-center gap-3 rounded-xl border border-line p-2 ${ja ? "" : "opacity-55"}`}>
            <span className="text-2xl" aria-hidden>{ja ? e.icon : "🔒"}</span>
            <span className="min-w-0 text-sm">
              <b className="block">{t(e.name, sprache)}</b>
              <span className="text-muted">{t(e.text, sprache)}</span>
              {f && <span className="block tabular-nums text-muted">{f.hat} / {f.ziel}</span>}
            </span>
          </div>
        );
      })}
      {!sortiert.length && <p className="text-sm text-muted">{de ? "Noch keine Erfolge." : "No achievements yet."}</p>}
    </div>
  );
}
