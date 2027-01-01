/** Die laufende Etappe: was zu tun ist und was kommt, wenn alles so weitergeht. */
import { dauerText } from "@/lib/tiefblau/anzeige";
import { etappen, etappeVon, zielErreicht } from "@/lib/tiefblau/etappen";
import type { Zustand } from "@/lib/tiefblau/typen";
import type { Vorausschau } from "@/lib/tiefblau/vorausschau";

const ZEICHEN = { luft: "💨", waerme: "🌡️", strom: "⚡", stoff: "📦", boot: "🛟", bau: "🛠️", etappe: "🎯", ende: "🏁" };

export function Ausblick({ z, schau }: { z: Zustand; schau: Vorausschau | null }) {
  const kommt = schau?.ereignisse.filter((x, i, a) => x.t > z.t && a.findIndex(y => y.t > z.t && y.text === x.text) === i).slice(0, 4) ?? [];
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <h3 className="font-bold">🔭 Wenn alles so weitergeht wie geplant</h3>
      {!schau ? <p className="text-sm text-muted">Wird berechnet …</p> : kommt.length ? (
        <ul className="flex flex-col gap-1 list-none p-0 m-0 text-sm" aria-label="Vorausschau">
          {kommt.map((x, i) => <li key={`${x.schluessel}-${i}`} className="flex gap-2"><span aria-hidden>{ZEICHEN[x.art]}</span><span className="flex-1 min-w-0"><span className="font-semibold">{dauerText(x.t - z.t)}:</span> {x.text}</span></li>)}
        </ul>
      ) : <p className="text-sm">In den nächsten sechs Tagen wird nichts knapp. Eine gute Zeit zum Ausbauen.</p>}
    </div>
  );
}

export function EtappenKarte({ z, schau }: { z: Zustand; schau: Vorausschau | null }) {
  const e = etappeVon(z);
  return (
    <section className="card p-4 grid gap-x-8 gap-y-4 md:grid-cols-2" aria-label="Etappe">
      <div className="flex flex-col gap-2 min-w-0">
        <h2 className="font-black">{e ? <>{e.icon} Etappe {z.bau!.etappe + 1} von {etappen().length}: {e.titel}</> : "🏗️ Alle Etappen geschafft: Baue weiter, wie du willst"}</h2>
        {e && (
          <ul className="flex flex-col gap-1.5 list-none p-0 m-0 text-sm">
            {e.ziele.map((ziel, i) => {
              const ok = zielErreicht(z, i), seit = z.bau!.seit[i];
              const teil = !ok && ziel.dauer && seit != null ? (z.t - seit) / ziel.dauer : null;
              return (
                <li key={ziel.text} className="flex gap-2">
                  <span aria-hidden className={ok ? "text-ok font-black" : "text-muted"}>{ok ? "✓" : "○"}</span>
                  <span className="flex-1 min-w-0">
                    <span className={ok ? "" : "font-semibold"}>{ziel.text}</span><span className="sr-only">: {ok ? "erreicht" : "offen"}</span>
                    {!ok && ziel.stand && <span className="text-muted"> ({ziel.stand(z)})</span>}
                    {teil !== null && <span className="block h-1.5 mt-1 rounded-full bg-page overflow-hidden" role="img" aria-label={`${Math.floor(teil * 100)} % der Zeit geschafft`}><span className="block h-full bg-ok" style={{ width: `${teil * 100}%` }} /></span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <Ausblick z={z} schau={schau} />
    </section>
  );
}
