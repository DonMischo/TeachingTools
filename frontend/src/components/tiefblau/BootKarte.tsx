/** Die Bestellung für das nächste Boot: Der Platz ist knapp, also abwägen. */
import { dauerText } from "@/lib/tiefblau/anzeige";
import { LEUTE } from "@/lib/tiefblau/schritt";
import { bootFaelltAus, kistenZahl, laderaum, naechstesBoot, WAREN } from "@/lib/tiefblau/see";
import type { Ware, Zustand } from "@/lib/tiefblau/typen";
import { betten } from "@/lib/tiefblau/werkstatt";
import type { SpielBefehl } from "./useSpiel";

export function BootKarte({ z, tu }: { z: Zustand; tu: (b: SpielBefehl) => string | null }) {
  const s = z.see!, platz = laderaum(z), voll = kistenZahl(s.kisten);
  const frei = Math.min(LEUTE.length, betten(z)) - z.crew.length;
  const setze = (w: Ware, n: number) => tu({ art: "bestellen", kisten: { ...s.kisten, [w]: n }, einladen: s.einladen });
  return (
    <section className="card p-4 flex flex-col gap-3" aria-label="Boot">
      <div>
        <h2 className="text-lg font-black">⛴️ Nächstes Boot {dauerText(naechstesBoot(z) - z.t)}</h2>
        {bootFaelltAus(z) ? <p className="text-sm font-bold text-bad">Im Sturm kann es nicht anlegen. Ihr müsst bis zum übernächsten auskommen.</p>
          : <p className={`text-sm ${voll > platz ? "text-bad font-bold" : "text-muted"}`}>{voll} von {platz} Kisten belegt. {voll > platz ? "Was zu viel ist, bleibt am Kai." : "Mit der Zeit werden die Boote kleiner."}</p>}
      </div>
      <ul className="flex flex-col gap-1.5 list-none p-0 m-0">
        {(Object.keys(WAREN) as Ware[]).map(w => {
          const n = s.kisten[w] ?? 0, x = WAREN[w];
          return (
            <li key={w} className="flex items-center gap-2 text-sm">
              <span aria-hidden>{x.icon}</span><span className="flex-1 min-w-0"><span className="font-semibold">{x.name}</span> <span className="text-muted whitespace-nowrap">{x.kg} kg</span></span>
              <button type="button" className="chip min-w-9 text-center" disabled={!n} onClick={() => setze(w, n - 1)} aria-label={`Eine Kiste ${x.name} weniger`}>−</button>
              <span className="tabular-nums font-bold w-5 text-center">{n}</span>
              <button type="button" className="chip min-w-9 text-center" disabled={voll >= platz} onClick={() => setze(w, n + 1)} aria-label={`Eine Kiste ${x.name} mehr`}>+</button>
            </li>
          );
        })}
      </ul>
      <label className={`flex items-start gap-2 text-sm ${frei > 0 ? "" : "text-muted"}`}>
        <input type="checkbox" className="mt-1" checked={s.einladen} disabled={frei <= 0} onChange={e => tu({ art: "bestellen", kisten: s.kisten, einladen: e.target.checked })} />
        <span>{frei > 0 ? <><b>Jemanden einladen.</b> Zwei Hände mehr, aber auch Atem, Essen und Wärme für eine Person mehr.</> : "Kein Bett frei. Ein weiterer Schlafraum schafft Platz für neue Leute."}</span>
      </label>
    </section>
  );
}
