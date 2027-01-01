/** Ein Funkspruch verlangt eine Entscheidung. Was sie kostet, steht dabei: Abwägen statt raten. */
import { zeitText } from "@/lib/tiefblau/anzeige";
import { TAG } from "@/lib/tiefblau/schritt";
import { funkspruch } from "@/lib/tiefblau/see";
import type { Zustand } from "@/lib/tiefblau/typen";
import { bild } from "./bilder";
import type { SpielBefehl } from "./useSpiel";

export function FunkKarte({ z, tu }: { z: Zustand; tu: (b: SpielBefehl) => string | null }) {
  const { frage, antworten } = z.see!, letzte = antworten.at(-1);
  if (!frage) {
    // Was aus der Entscheidung wurde, bleibt einen halben Tag stehen.
    if (!letzte || z.t - letzte.t > TAG / 2) return null;
    const f = funkspruch(letzte.id);
    return <p role="status" className="card p-3">{f.icon} <b>{f.titel}:</b> {f.antworten.find(a => a.id === letzte.wahl)!.danach}</p>;
  }
  const f = funkspruch(frage.id), sonst = f.antworten.find(a => a.id === f.sonst)!;
  return (
    <section className="card p-0 overflow-hidden grid md:grid-cols-[14rem_minmax(0,1fr)] border-line-active" aria-label="Funkspruch">
      <img src={bild("funk")} alt="" className="w-full h-28 md:h-full object-cover" />
      <div className="p-4 flex flex-col gap-3">
        <h2 className="text-lg font-black">{f.icon} {f.titel}</h2>
        <p>{f.text(z)}</p>
        <div className="flex flex-col gap-2">
          {f.antworten.map(a => {
            const geht = !a.geht || a.geht(z);
            return (
              <button key={a.id} type="button" disabled={!geht} onClick={() => tu({ art: "antworten", wahl: a.id })} className="text-left rounded-xl border border-line bg-surface hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed px-3 py-2.5 flex flex-col gap-0.5">
                <span className="font-bold text-sm">{a.text}{!geht && <span className="font-normal"> · dafür fehlt euch etwas</span>}</span><span className="text-sm text-muted">{a.folge}</span>
              </button>
            );
          })}
        </div>
        <p className="text-sm text-muted">Antwort bis {zeitText(frage.bis)}. Ohne Antwort gilt: »{sonst.text}«.</p>
      </div>
    </section>
  );
}
