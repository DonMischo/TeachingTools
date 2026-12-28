"use client";
/** Hängt eine Bühne an ein Element und weckt sie, sobald React neu zeichnet. */
import { useEffect, useRef, useState } from "react";
import type { Buehne } from "./buehne";

export function useBuehne<Z>(baue: (el: HTMLElement, zustand: { current: Z }) => Buehne | null, werte: Z) {
  const ref = useRef<HTMLDivElement>(null);
  const zustand = useRef(werte);
  const buehne = useRef<Buehne | null>(null);
  const [fehlt, setFehlt] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const b = baue(ref.current, zustand);
    if (!b) { setFehlt(true); return; }
    buehne.current = b;
    return () => { b.entsorge(); buehne.current = null; };
    // baue ist je Blatt eine feste Funktion; Werte kommen über das Ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Die Szene liest die Werte aus dem Ref; hier nur ablegen und wecken.
  useEffect(() => {
    zustand.current = werte;
    buehne.current?.wecke();
  });
  return { ref, fehlt };
}
