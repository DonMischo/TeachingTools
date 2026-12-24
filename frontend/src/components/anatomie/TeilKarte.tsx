"use client";
/** Karte zum gewählten Teil: Namen, System, wie oft im Körper und wozu es da ist. */
import { KNOCHEN } from "@/lib/anatomie/knochen";
import { name, SYSTEM_NAME, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";
import { useEinstellungen } from "./Einstellungen";

export function TeilKarte({ gewaehlt }: { gewaehlt: TeilImBild | null }) {
  const { namen } = useEinstellungen();
  if (!gewaehlt) return <div className="card p-4 text-sm text-muted">Tippe ein Teil an oder wähle es in der Liste.</div>;
  const t = teil(gewaehlt.teil);
  const kopf = name(t, namen);
  const andere = [...new Set([t.alltag, t.de])].filter(n => n && n !== kopf);
  return (
    <section aria-label="Gewähltes Teil" className="card p-4 flex flex-col gap-1">
      <h2 className="text-lg font-black">{kopf}</h2>
      {andere.length > 0 && <p className="text-sm">Auch: {andere.join(", ")}</p>}
      {t.la !== kopf && <p className="text-sm text-muted">Latein: <i lang="la">{t.la}</i></p>}
      <p className="text-xs font-bold uppercase text-muted">{SYSTEM_NAME[t.system]}</p>
      {/* Gezählt wird nur bei Knochen: Haarzellen oder Wimpern gibt es je Seite viele. */}
      {t.anzahl === 2 && <p className="text-sm font-bold">{KNOCHEN.includes(t) ? "2 × im Körper (links und rechts)" : "Auf beiden Seiten"}</p>}
      <p className="text-sm">{t.text}</p>
    </section>
  );
}
