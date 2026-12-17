"use client";
/**
 * Lädt Lexis Rundgänge einer Sim (src/module/<slug>/lexi.json, Verzeichnis: module/lexi.gen.ts) erst, wenn
 * sie gebraucht werden, und prüft sie (lib/lexi/rundgang.ts). Ohne Datei oder bei einem Ladefehler: leer.
 * `null` heißt: sie werden noch geladen (die Begrüßung wartet darauf, damit sie die Rundgänge erwähnen kann).
 */
import { useEffect, useState } from "react";
import { LEXI_LADEN } from "@/module/lexi.gen";
import { pruefeLexi, type Rundgang } from "@/lib/lexi/rundgang";

const KEINE: Rundgang[] = [];

export function useRundgaenge(feature: string | null, aktiv: boolean): Rundgang[] | null {
  const [stand, setStand] = useState<{ feature: string; liste: Rundgang[] } | null>(null);
  useEffect(() => {
    const lade = feature ? LEXI_LADEN[feature] : undefined;
    if (!aktiv || !feature || !lade) return;
    let weg = false;
    lade().then(m => {
      if (!weg) setStand({ feature, liste: pruefeLexi(m.default).datei.rundgaenge });
    }).catch(() => { if (!weg) setStand({ feature, liste: KEINE }); }); // ohne Rundgänge geht alles andere weiter
    return () => { weg = true; };
  }, [feature, aktiv]);
  if (!feature || !LEXI_LADEN[feature]) return KEINE;
  return stand && stand.feature === feature ? stand.liste : null;
}
