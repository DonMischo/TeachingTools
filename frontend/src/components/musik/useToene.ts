"use client";
/** Ein Klang zur Zeit im Labor: derselbe Knopf schaltet ihn wieder aus, eine Aufnahme oder ein Blattwechsel ebenso. */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { STILL, stille } from "@/lib/musik/klang";

export function useToene() {
  const ich = useId(), stopp = useRef<(() => void) | null>(null), uhr = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [an, setAn] = useState<string | null>(null);
  const aus = useCallback(() => {
    clearTimeout(uhr.current);
    stopp.current?.();
    stopp.current = null;
    setAn(null);
  }, []);
  useEffect(() => {
    const f = (e: Event) => { if ((e as CustomEvent).detail !== ich) aus(); };
    window.addEventListener(STILL, f);
    return () => { window.removeEventListener(STILL, f); aus(); };
  }, [ich, aus]);
  /** `start` lässt es klingen und gibt »aufhören« zurück; mit `sekunden` geht der Knopf danach von selbst aus. */
  const spiele = (was: string, start: () => () => void, sekunden?: number) => {
    const war = an;
    aus();
    if (war === was) return false;
    stille(ich);
    stopp.current = start();
    setAn(was);
    if (sekunden) uhr.current = setTimeout(aus, sekunden * 1000);
    return true;
  };
  return { an, spiele, aus };
}
