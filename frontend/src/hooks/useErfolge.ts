"use client";
/**
 * Alle Erfolge aller Werkzeuge: was auf diesem Gerät für die angemeldete Person steht, mit Konto
 * zusammen mit dem, was auf anderen Geräten erreicht wurde (lib/erfolge/konto.ts).
 *
 * Gelesen wird erst nach dem Einhängen: auf dem Server gibt es kein
 * localStorage, und ein Unterschied zwischen Server- und Browser-Fassung
 * würde React beim Abgleich stören. Vorher ist `geladen` false.
 */
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { gleicheAb, mitKonto } from "@/lib/erfolge/konto";
import { lieseAlle, type WerkzeugSchau } from "@/lib/erfolge/register";
import { kontoPerson } from "@/lib/modulSpeicher";
import { personVon } from "@/lib/person";

export interface Erfolgsschau {
  werkzeuge: WerkzeugSchau[];
  erreicht: number;
  gesamt: number;
  geladen: boolean;
  /** Noch einmal nachsehen — etwa nachdem woanders gespielt wurde. */
  neuLesen: () => void;
}

export function useErfolge(): Erfolgsschau {
  const [werkzeuge, setWerkzeuge] = useState<WerkzeugSchau[]>([]);
  const [geladen, setGeladen] = useState(false);

  // Erst lesen, wenn das Konto bekannt ist: vorher wäre es der Blick ohne Konto.
  const { auth, ready } = useAuth();
  const person = personVon(auth);
  const gemeint = useRef(person);
  gemeint.current = person;
  const neuLesen = () => {
    if (!ready) return;
    const lokal = lieseAlle(person);
    setWerkzeuge(lokal);
    setGeladen(true);
    if (!kontoPerson(person)) return;
    void gleicheAb(person, lokal, true).then(konto => {
      if (konto && gemeint.current === person) setWerkzeuge(mitKonto(lokal, konto));
    });
  };
  useEffect(() => { neuLesen(); }, [person, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    werkzeuge,
    erreicht: werkzeuge.reduce((a, w) => a + w.erreicht, 0),
    gesamt: werkzeuge.reduce((a, w) => a + w.gesamt, 0),
    geladen,
    neuLesen,
  };
}
