/** Die Lage auf See: wie lange schon, welches Wetter kommt, was knapp wird. */
import { dauerText, zahl } from "@/lib/tiefblau/anzeige";
import { TAG } from "@/lib/tiefblau/schritt";
import { MARKEN, SEEGANG, SPAREN_ALLE, wetterbericht, wetterRat } from "@/lib/tiefblau/see";
import type { Zustand } from "@/lib/tiefblau/typen";
import type { Vorausschau } from "@/lib/tiefblau/vorausschau";
import { Ausblick } from "./EtappenKarte";

export function SeeKarte({ z, schau, rekord, gespult }: { z: Zustand; schau: Vorausschau | null; rekord: number; gespult: boolean }) {
  const s = z.see!, tage = Math.floor(z.t / TAG), naechste = MARKEN.find(m => m > tage), wetter = wetterbericht(z);
  const sparen = (Math.floor(tage / SPAREN_ALLE) + 1) * SPAREN_ALLE * TAG;
  return (
    <section className="card p-4 grid gap-x-8 gap-y-4 md:grid-cols-2" aria-label="Lage auf See">
      <div className="flex flex-col gap-3 min-w-0">
        <div>
          <h2 className="font-black">🌊 {tage === 1 ? "1 Tag" : `${tage} Tage`} überstanden{naechste && <span className="font-normal text-muted"> · ★ bei {naechste}</span>}</h2>
          <p className="text-sm text-muted">{SEEGANG[s.stufe].name}, Seekarte {s.saat}{rekord > 0 && ` · Rekord: ${rekord} Tage`}{gespult && " · zurückgespult, zählt nicht für den Rekord"}</p>
        </div>
        <div className="flex flex-col gap-1.5 text-sm">
          <h3 className="font-bold text-base">Seewetter</h3>
          {wetter.length ? wetter.map(w => {
            const da = w.von <= z.t;
            return <p key={w.von} className="flex gap-2"><span aria-hidden>{w.icon}</span><span><b>{w.name}{da ? ": noch " : " "}{da ? dauerText(w.bis - z.t).replace(/^in /, "").replace(/Tagen$/, "Tage") : `${dauerText(w.von - z.t)}, dauert ${dauerText(w.bis - w.von).replace(/^in /, "").replace(/Tagen$/, "Tage")}`}.</b> {wetterRat(w)}</span></p>;
          }) : <p>Ruhig. Unwetter kündigen sich zwei Tage vorher an.</p>}
          <p className="flex gap-2"><span aria-hidden>🔌</span><span>{zahl(z.strom.versorgung, 0)} W vom Festland, {dauerText(sparen - z.t)} nur noch {zahl(z.strom.versorgung * (1 - SEEGANG[s.stufe].schwund), 0)} W.</span></p>
        </div>
      </div>
      <Ausblick z={z} schau={schau} />
    </section>
  );
}
