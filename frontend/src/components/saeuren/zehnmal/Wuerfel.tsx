"use client";
/** »Such das eine Ion«: stufenloser Zoom auf den Würfel, in dem genau ein H⁺ (oder OH⁻) steckt. */
import { useRef, useState } from "react";
import { PKW } from "@/lib/saeuren/loesung";
import { DINGE, kanteH, laenge, wasserJeIon } from "@/lib/saeuren/wuerfel";
import { zahl } from "@/lib/saeuren/probe";
import { LABOR } from "../stil";
import { flaeche, useTakt } from "../useTakt";
import { zahlwort } from "./rechnen";
import { zeichneBild } from "./zeichne";

const DAUER = 0.8;

export function Wuerfel() {
  const [ph, setPh] = useState(7);
  const [oh, setOh] = useState(false);
  const wirk = oh ? PKW - ph : ph;
  const kante = kanteH(wirk), ion = oh ? "OH⁻" : "H⁺";
  const text = `Kante ${laenge(kante)} · auf ein ${ion} kommen ${zahlwort(wasserJeIon(wirk))} Wasser-Moleküle`;

  const ref = useRef<HTMLCanvasElement>(null);
  // Gezoomt wird im Logarithmus der Kantenlänge, sonst wäre die Bewegung über Zehnerpotenzen hinweg ruckartig.
  const zoom = useRef({ von: Math.log(kante), nach: Math.log(kante), jetzt: Math.log(kante), t: 1, uhr: 0 });
  useTakt(dt => {
    const z = zoom.current, ziel = Math.log(kante);
    if (ziel !== z.nach) Object.assign(z, { von: z.jetzt, nach: ziel, t: 0 });
    z.t = Math.min(1, z.t + dt / DAUER);
    z.uhr += dt;
    z.jetzt = z.von + (z.nach - z.von) * z.t * z.t * (3 - 2 * z.t);
    const f = flaeche(ref.current);
    if (f) zeichneBild(f.g, f.b, f.h, Math.exp(z.jetzt), oh, z.uhr);
  });

  return (
    <section aria-labelledby="ion-titel" className="card grid gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <canvas ref={ref} role="img" aria-label={`Würfel mit genau einem ${ion}. ${text}`} className="block aspect-[4/3] max-h-[68dvh] w-full rounded-xl" style={{ background: LABOR.wand }} />
      <div className="flex flex-col gap-3">
        <h2 id="ion-titel" className="text-lg font-bold text-fg">Such das eine Ion</h2>
        <p className="text-sm text-muted">Der Würfel aus Lösung ist immer so groß, dass im Schnitt genau ein {ion} darin steckt. Verstelle den pH-Wert und schau, was neben ihm auftaucht.</p>
        <label className="flex flex-col gap-1">
          <span className="text-3xl font-black tabular-nums">pH {zahl(ph)}</span>
          <input type="range" min={0} max={14} step={0.5} value={ph} aria-label="pH-Wert im Würfel" onChange={e => setPh(Number(e.target.value))} className="w-full accent-accent" data-lexi="wuerfel-ph" />
        </label>
        <div role="group" aria-label="Welches Ion?" className="flex gap-2">
          {[false, true].map(x => <button key={String(x)} type="button" className={`chip ${oh === x ? "chip-on" : ""}`} aria-pressed={oh === x} onClick={() => setOh(x)}>{x ? "OH⁻" : "H⁺"}</button>)}
        </div>
        <p role="status" className="text-base font-bold text-accent">{text}</p>
        {ph === 7 && <p className="text-sm text-info">Bei pH 7 sind H⁺ und OH⁻ gleich häufig: Beide Würfel sind genau gleich groß.</p>}
        <ul aria-label="Zum Vergleich" className="flex flex-col gap-1 text-xs text-muted">
          {DINGE.map(d => (
            <li key={d.id}>
              <b className="text-fg">{d.name}, {laenge(d.nm)}:</b> {d.nm <= kante ? `passt ${zahlwort(kante / d.nm)}-mal nebeneinander an die Kante` : `${zahlwort(d.nm / kante)}-mal so groß wie die Kante`}
            </li>
          ))}
        </ul>
        <p className="mt-auto text-xs text-muted">Das Ion ist vergrößert gezeichnet, damit du es findest.</p>
      </div>
    </section>
  );
}
