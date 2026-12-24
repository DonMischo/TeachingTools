"use client";
import { useEffect, useState } from "react";
import { ladeAnsicht, type Ansicht } from "@/lib/anatomie/skelett/ansichten";
import type { Schicht } from "../PixelAnsicht";

/** Lädt Ansichten des Skeletts; `null` solange sie fehlen. `ansichten` muss über Renderings gleich bleiben. */
export function useAnsichten(ansichten: Ansicht[]) {
  const [stand, setStand] = useState<{ fuer: Ansicht[]; schichten: Schicht[] | null }>({ fuer: ansichten, schichten: null });
  const [versuch, setVersuch] = useState(0);
  useEffect(() => {
    let aktuell = true;
    Promise.all(ansichten.map(async a => ({ id: a.id, name: a.name, ohne: a.ohne, bild: await ladeAnsicht(a.id) }))).then(
      schichten => { if (aktuell) setStand({ fuer: ansichten, schichten }); },
      () => { if (aktuell) setStand({ fuer: ansichten, schichten: [] }); },
    );
    return () => { aktuell = false; };
  }, [ansichten, versuch]);
  const schichten = stand.fuer === ansichten ? stand.schichten : null;
  return {
    schichten: schichten?.length ? schichten : null,
    fehler: schichten?.length === 0,
    nochmal: () => { setStand({ fuer: ansichten, schichten: null }); setVersuch(v => v + 1); },
  };
}
