/**
 * Die Kettenbörse des Physiklabors: Ketten in der Klasse teilen.
 *
 * Der Server (api/routers/physik_live.py) nimmt nur Ketten ohne Freitext an
 * und gibt sie nur auf Anfrage heraus. Beim Laden liest `aufbauAusJSON` jede
 * Kette nachsichtig — was nicht zum Katalog passt, fällt weg.
 */
import { useCallback, useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import { aufbauAusJSON } from "./kern/speicher";
import type { Aufbau } from "./kern/modell";

export type LiveZugang = { code: string; token?: string | null };

export interface BoersenKette {
  id: number;
  von: string;
  meine: boolean;
  teile: number;
  /** Teilearten mit Zahl, etwa { kugel: 2, brett: 1 }. */
  arten: Record<string, number>;
  /** Unix-Sekunden. */
  t: number;
}

export type BoersenFehler = "ungueltig" | "zu_schnell" | "voll";

export interface Boerse {
  verbunden: boolean;
  ketten: BoersenKette[];
  leitung: boolean;
  fehler: BoersenFehler | null;
  teilen: (aufbau: Aufbau) => void;
  zurueck: () => void;
  holen: (id: number) => void;
  entfernen: (id: number) => void;
  leeren: () => void;
}

/** Was auf dem Draht geht: die Kette ohne Titel — Freitext bleibt zu Hause. */
export const alsKette = (a: Aufbau): Omit<Aufbau, "titel"> => {
  const { titel: _titel, ...rest } = a;
  void _titel;
  return JSON.parse(JSON.stringify(rest));
};

/**
 * `onKette` bekommt eine geholte Kette als geprüften Aufbau; der Titel nennt, von wem sie stammt.
 */
export function useKettenboerse(zugang: LiveZugang | undefined, onKette: (a: Aufbau, von: string) => void): Boerse {
  const [ketten, setKetten] = useState<BoersenKette[]>([]);
  const [leitung, setLeitung] = useState(false);
  const [fehler, setFehler] = useState<BoersenFehler | null>(null);

  const pfad = zugang
    ? `/api/physik/${encodeURIComponent(zugang.code)}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}`
    : null;
  const { send, connected } = useLiveSocket(pfad, n => {
    if (n.typ === "zustand") {
      setKetten(Array.isArray(n.ketten) ? n.ketten : []);
      setLeitung(!!n.leitung);
    } else if (n.typ === "fehler") {
      setFehler(n.grund);
    } else if (n.typ === "kette") {
      const a = aufbauAusJSON(JSON.stringify(n.kette));
      onKette({ ...a, titel: `Kette von ${String(n.von ?? "?")}` }, String(n.von ?? "?"));
    }
  });

  return {
    verbunden: connected, ketten, leitung, fehler,
    teilen: useCallback((a: Aufbau) => { setFehler(null); send({ typ: "teilen", kette: alsKette(a) }); }, [send]),
    zurueck: useCallback(() => { send({ typ: "zurueck" }); }, [send]),
    holen: useCallback((id: number) => { send({ typ: "holen", id }); }, [send]),
    entfernen: useCallback((id: number) => { send({ typ: "entfernen", id }); }, [send]),
    leeren: useCallback(() => { send({ typ: "leeren" }); }, [send]),
  };
}
