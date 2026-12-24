"use client";
import { useEffect, useState } from "react";
import type { Schicht } from "./PixelAnsicht";

/**
 * Lädt Ansichten mit ihren Bildern; `null` solange sie fehlen. `ansichten` und `lade` müssen über
 * Renderings gleich bleiben.
 */
export function useAnsichten<A>(ansichten: A[], lade: (a: A) => Promise<Schicht | Schicht[]>) {
  const [stand, setStand] = useState<{ fuer: A[]; schichten: Schicht[] | null }>({ fuer: ansichten, schichten: null });
  const [versuch, setVersuch] = useState(0);
  useEffect(() => {
    let aktuell = true;
    Promise.all(ansichten.map(a => lade(a))).then(
      geladen => { if (aktuell) setStand({ fuer: ansichten, schichten: geladen.flat() }); },
      () => { if (aktuell) setStand({ fuer: ansichten, schichten: [] }); },
    );
    return () => { aktuell = false; };
  }, [ansichten, lade, versuch]);
  const schichten = stand.fuer === ansichten ? stand.schichten : null;
  return {
    schichten: schichten?.length ? schichten : null,
    fehler: schichten?.length === 0,
    nochmal: () => { setStand({ fuer: ansichten, schichten: null }); setVersuch(v => v + 1); },
  };
}
