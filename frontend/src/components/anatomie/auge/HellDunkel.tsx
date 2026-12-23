"use client";
/** Experiment »Hell und dunkel«: Die Pupille folgt der Helligkeit, eng schnell, weit langsam. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { useSimMelden } from "@/hooks/useSimStand";
import { pupille } from "@/lib/anatomie/auge/optik";
import type { AugeForm } from "@/lib/anatomie/auge/schnitt";
import { zeichneVorn } from "@/lib/anatomie/auge/vorn";
import { Blatt, Chips, Schieber, Werte, zahl } from "./bedienung";

/** Stufe = Zehnerpotenz der Leuchtdichte in cd/m². */
const BEISPIELE = [["-3", "Sternennacht"], ["-1", "Vollmond"], ["0", "Straßenlaterne"], ["2", "Klassenzimmer"], ["4", "Sonne am Strand"]] as const;
const LAMPE = 5000;
const SCHRITT = 50;                  // ms
const ENG = 160, WEIT = 1000;        // Zeitkonstanten: fertig nach etwa 0,5 s bzw. 3 s

export default function HellDunkel() {
  const melden = useSimMelden();
  const [stufe, setStufe] = useState(2);
  const [lampe, setLampe] = useState(false);
  const [iris, setIris] = useState<AugeForm["iris"]>("blau");
  const ziel = pupille(10 ** stufe + (lampe ? LAMPE : 0));
  const [d, setD] = useState(ziel);
  const gemeldet = useRef(false);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setD(ziel); return; }
    const uhr = setInterval(() => setD(alt => {
      if (Math.abs(ziel - alt) < 0.03) { clearInterval(uhr); return ziel; }
      return alt + (ziel - alt) * (1 - Math.exp(-SCHRITT / (ziel < alt ? ENG : WEIT)));
    }), SCHRITT);
    return () => clearInterval(uhr);
  }, [ziel]);

  const gezeichnet = Math.round(d * 10) / 10;
  const bild = useMemo(() => zeichneVorn({ pupille: gezeichnet, iris }), [gezeichnet, iris]);
  const erkunde = () => {
    if (!gemeldet.current) { gemeldet.current = true; melden.erkundet("Pupillenreaktion beobachtet", "pupille"); }
  };
  const mal = (ziel / pupille(10000)) ** 2;

  return (
    <Blatt bild={<>
      <Leinwand bild={bild} name="Rechtes Auge von vorn" className="w-full" />
      <p className="text-sm text-muted">Hell: Der <strong>Ringmuskel</strong> der Iris zieht sich zusammen, die Pupille wird eng. Dunkel: Der <strong>strahlenförmige Muskel</strong> zieht die Pupille weit.</p>
      <p className="text-sm text-muted">Die Pupille ist schnell. Bis sich die Sinneszellen (Zapfen und Stäbchen) an die Dunkelheit gewöhnt haben, dauert es viele Minuten.</p>
    </>}>
      <Schieber name="Helligkeit" anzeige={BEISPIELE.reduce((beste, b) => Math.abs(+b[0] - stufe) < Math.abs(+beste[0] - stufe) ? b : beste)[1]}
        wert={stufe} setze={n => { setStufe(n); erkunde(); }} min={-3} max={4} step={0.1} />
      <Chips wahl={BEISPIELE} gewaehlt={BEISPIELE.find(b => +b[0] === stufe)?.[0] ?? null} setze={s => { setStufe(+s); erkunde(); }} />
      <button type="button" aria-pressed={lampe} className={`btn-secondary min-h-10 ${lampe ? "chip-on" : ""}`}
        onClick={() => { setLampe(l => !l); erkunde(); }}>🔦 Taschenlampe {lampe ? "aus" : "an"}</button>
      <Werte werte={[
        ["Pupille", `${zahl(d)} mm`],
        ["Licht, das hineinpasst", `${zahl(mal)}-mal so viel wie bei praller Sonne`],
      ]} />
      <p className="text-xs text-muted">Augenfarbe</p>
      <Chips wahl={[["blau", "blau"], ["braun", "braun"], ["gruen", "grün"]] as const} gewaehlt={iris} setze={setIris} />
    </Blatt>
  );
}
