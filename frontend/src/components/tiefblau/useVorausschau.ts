/** Rechnet die Vorausschau nebenbei: in Häppchen, neu nach jeder Änderung und alle drei Spielstunden. */
import { useEffect, useRef, useState } from "react";
import { STUNDE } from "@/lib/tiefblau/basis";
import type { Zustand } from "@/lib/tiefblau/typen";
import { vorausrechner, type Vorausschau } from "@/lib/tiefblau/vorausschau";

export function useVorausschau(z: Zustand, aenderungen: number): Vorausschau | null {
  const [schau, setSchau] = useState<Vorausschau | null>(null);
  const zustand = useRef(z);
  zustand.current = z;
  const an = !!z.bau, abschnitt = Math.floor(z.t / (3 * STUNDE));
  const laeuft = useRef<{ aenderungen: number; abschnitt: number } | null>(null), uhr = useRef(0);
  useEffect(() => {
    if (!an) return;
    // Läuft schon eine Rechnung zum selben Plan, darf sie zu Ende rechnen.
    if (laeuft.current?.aenderungen === aenderungen) return;
    window.clearTimeout(uhr.current);
    const beginne = () => {
      laeuft.current = { aenderungen, abschnitt: Math.floor(zustand.current.t / (3 * STUNDE)) };
      const rechne = vorausrechner(zustand.current);
      const haeppchen = () => {
        const bis = performance.now() + 6;
        let fertig: Vorausschau | null = null;
        // Höchstens zwölf Mal: Die Uhr kann in Tests stehen.
        for (let i = 0; i < 12 && !fertig && performance.now() < bis; i++) fertig = rechne(12);
        if (!fertig) { uhr.current = window.setTimeout(haeppchen); return; }
        laeuft.current = null;
        setSchau(fertig);
      };
      haeppchen();
    };
    uhr.current = window.setTimeout(beginne);
  }, [an, aenderungen, abschnitt]);
  useEffect(() => () => { window.clearTimeout(uhr.current); laeuft.current = null; }, []);
  return schau;
}
