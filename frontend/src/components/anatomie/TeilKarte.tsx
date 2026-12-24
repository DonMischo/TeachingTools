"use client";
/** Karte zum gewählten Teil: Namen, System, wie oft im Körper und wozu es da ist; bei Muskeln auch, wo er zieht. */
import { NACHGEBAUT_ADERN } from "@/lib/anatomie/gefaesse";
import { KNOCHEN } from "@/lib/anatomie/knochen";
import { ANGEPASST, NACHGEBAUT } from "@/lib/anatomie/muskeln";
import { NACHGEBAUT_NERVEN } from "@/lib/anatomie/nerven";
import { NACHGEBAUT_ORGANE } from "@/lib/anatomie/organe";
import { name, SYSTEM_NAME, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";
import { useEinstellungen } from "./Einstellungen";

/** Organe, Adern und Nerven, die es im 3D-Modell nicht gibt */
const OHNE_MODELL = new Set([...NACHGEBAUT_ORGANE, ...NACHGEBAUT_ADERN, ...NACHGEBAUT_NERVEN]);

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
      {t.muskel && (
        <>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-sm mt-1">
            <dt className="font-bold">Ursprung</dt><dd>{t.muskel.ursprung}</dd>
            <dt className="font-bold">Ansatz</dt><dd>{t.muskel.ansatz}</dd>
            <dt className="font-bold">Bewegung</dt><dd>{t.muskel.bewegung}</dd>
          </dl>
          <p className="text-xs text-muted">Der Muskel zieht den Ansatz zum Ursprung.</p>
        </>
      )}
      {NACHGEBAUT.has(t.id) && <p className="text-xs text-muted">In den Muskelbildern vereinfacht nachgebaut: Dieser Muskel fehlt im 3D-Modell.</p>}
      {ANGEPASST[t.id] && <p className="text-xs text-muted">{ANGEPASST[t.id]}</p>}
      {OHNE_MODELL.has(t.id) && <p className="text-xs text-muted">In den Bildern der Organe, Adern und Nerven vereinfacht nachgebaut: Dieses Teil fehlt im 3D-Modell.</p>}
    </section>
  );
}
