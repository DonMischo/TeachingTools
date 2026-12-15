"use client";
/** Lehrkraft: Wo hakt es in der Klasse? Wörter mit hoher Fehlerquote, Verwechslungen, Grammatik, Kapitel. */
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { beschreibeSpur, type Spieldaten } from "@/lib/vokabeln/spiel";

export default function Klasse({ code, daten }: { code: string; daten: Spieldaten }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["vokabeln", "klasse", code], queryFn: () => api.vokabeln.klasse(code), refetchInterval: 10_000,
  });
  if (isLoading) return <p className="text-muted text-sm">Lädt …</p>;
  if (error || !data) return <p className="text-bad text-sm">Die Übersicht ließ sich nicht laden.</p>;
  if (data.teilnehmer === 0) return <p className="card p-4 text-sm text-muted">Noch hat niemand in dieser Sitzung geübt. Sobald die ersten Antworten da sind, steht hier, wo es hakt.</p>;

  const zeilen = Object.entries(data.spuren)
    .filter(([, s]) => s.n >= 3)
    .map(([id, s]) => ({ id, ...s, quote: s.f / s.n }))
    .filter(z => z.quote >= 0.25)
    .sort((a, b) => b.quote - a.quote || b.personen - a.personen)
    .slice(0, 20);
  const wortName = (id: string) => daten.wort.get(id)?.fremd ?? id;
  const kategorien = Object.entries(data.kategorien).filter(([, k]) => k.n >= 3).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n);
  const katName = (id: string) => daten.sprache.kategorien.find(k => k.id === id)?.name ?? id;

  // Fehlerquote je Kapitel über alle Spuren
  const kap = new Map<number, { n: number; f: number }>();
  for (const [id, s] of Object.entries(data.spuren)) {
    const b = beschreibeSpur(daten, id);
    if (b?.kap == null || b.kap <= 0) continue;
    const k = kap.get(b.kap) ?? { n: 0, f: 0 };
    kap.set(b.kap, { n: k.n + s.n, f: k.f + s.f });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card p-4 lg:col-span-2">
        <h3 className="font-black mb-1">⚠️ Hier hakt es</h3>
        <p className="text-xs text-muted mb-2">{data.teilnehmer} {data.teilnehmer === 1 ? "Person hat" : "Personen haben"} geübt. Gezeigt werden Aufgaben mit mindestens drei Antworten und 25 % Fehlern.</p>
        {zeilen.length === 0 ? <p className="text-sm text-muted">Noch nichts Auffälliges. 👍</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-muted text-xs"><th className="py-1">Aufgabe</th><th>Fehler</th><th>Personen</th><th>Zeit</th><th>Verwechselt mit</th></tr></thead>
              <tbody>
                {zeilen.map(z => (
                  <tr key={z.id} className="border-t border-line/50">
                    <td className="py-1 pr-3">{beschreibeSpur(daten, z.id)?.text ?? z.id}</td>
                    <td><b className={z.quote >= 0.5 ? "text-bad" : ""}>{Math.round(z.quote * 100)} %</b> <span className="text-muted">({z.f}/{z.n})</span></td>
                    <td>{z.personen}{z.schwach > 0 && <span className="text-muted"> ({z.schwach} Problem)</span>}</td>
                    <td className="text-muted">{z.rt != null ? `${(z.rt / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} s` : ""}</td>
                    <td className="text-muted">{Object.entries(z.verwechselt).map(([k, c]) => `${wortName(k)} (${c}×)`).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card p-4">
        <h3 className="font-black mb-2">Grammatik nach Thema</h3>
        {kategorien.length === 0 ? <p className="text-sm text-muted">Noch keine Satzaufgaben beantwortet.</p> : (
          <ul className="flex flex-col gap-2">
            {kategorien.map(([id, k]) => {
              const p = Math.round((k.r / k.n) * 100);
              return (
                <li key={id} className="text-sm">
                  <div className="flex justify-between"><span>{katName(id)}</span><span className="text-muted">{p} % richtig ({k.n} Antworten)</span></div>
                  <div className="h-2 rounded bg-line overflow-hidden"><div className={p >= 75 ? "bg-ok h-full" : p >= 50 ? "bg-amber-400 h-full" : "bg-bad h-full"} style={{ width: `${p}%` }} /></div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card p-4">
        <h3 className="font-black mb-2">Kapitel</h3>
        <ul className="flex flex-col gap-2">
          {[...kap.entries()].sort((a, b) => a[0] - b[0]).map(([nr, k]) => {
            const p = k.n ? Math.round((1 - k.f / k.n) * 100) : 0;
            return (
              <li key={nr} className="text-sm">
                <div className="flex justify-between"><span>Kapitel {nr}</span><span className="text-muted">{p} % richtig ({k.n} Antworten)</span></div>
                <div className="h-2 rounded bg-line overflow-hidden"><div className={p >= 75 ? "bg-ok h-full" : p >= 50 ? "bg-amber-400 h-full" : "bg-bad h-full"} style={{ width: `${p}%` }} /></div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
