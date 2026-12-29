"use client";
/** Eine freie Aufnahme abspielen, mit Fortschritt und Nachweis. Startet etwas anderes, verstummt sie. */
import { useEffect, useId, useRef, useState } from "react";
import { STILL, stille } from "@/lib/musik/klang";
import type { Medium } from "@/lib/musik/typen";

const ARCHIVE: Record<string, string> = { "commons.wikimedia.org": "Wikimedia Commons", "www.library.ucsb.edu": "UCSB Cylinder Audio Archive", "freesound.org": "Freesound" };
export const fundstelle = (seite: string) => ARCHIVE[new URL(seite).host];

export function Nachweis({ m, was }: { m: Medium; was: string }) {
  return (
    <span>
      {was}: {m.urheber} · {m.lizenzUrl ? <a href={m.lizenzUrl} target="_blank" rel="noreferrer" className="underline">{m.lizenz}</a> : m.lizenz} ·{" "}
      <a href={m.seite} target="_blank" rel="noreferrer" className="underline">{fundstelle(m.seite)}</a>{m.ausschnitt && " · gekürzt"}
    </span>
  );
}

export function useAbspielen(datei: string | undefined, gestartet?: () => void) {
  const id = useId(), ton = useRef<HTMLAudioElement | null>(null);
  const [laeuft, setLaeuft] = useState(false), [anteil, setAnteil] = useState(0);
  useEffect(() => {
    const aus = (e: Event) => { if ((e as CustomEvent).detail !== id) ton.current?.pause(); };
    window.addEventListener(STILL, aus);
    return () => { window.removeEventListener(STILL, aus); ton.current?.pause(); ton.current = null; };
  }, [id, datei]);
  const umschalten = () => {
    if (laeuft) { ton.current?.pause(); return; }
    if (!datei) return;
    if (!ton.current) {
      const a = new Audio(datei);
      a.ontimeupdate = () => setAnteil(a.duration ? a.currentTime / a.duration : 0);
      a.onplay = () => setLaeuft(true);
      a.onpause = () => setLaeuft(false);
      a.onended = () => { setLaeuft(false); setAnteil(0); };
      ton.current = a;
    }
    stille(id);
    void ton.current.play()?.catch(() => setLaeuft(false));
    gestartet?.();
  };
  return { laeuft, anteil, umschalten };
}

export function Hoerprobe({ m, gestartet }: { m: Medium; gestartet?: () => void }) {
  const { laeuft, anteil, umschalten } = useAbspielen(m.datei, gestartet);
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-page p-3">
      <div className="flex items-center gap-3">
        <button type="button" onClick={umschalten} aria-label={laeuft ? "Aufnahme anhalten" : "Aufnahme anhören"}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent text-accent-fg">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>{laeuft ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M7 4.5v15l13-7.5z" />}</svg>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{m.text ?? "Aufnahme"}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full bg-accent" style={{ width: `${anteil * 100}%` }} /></div>
        </div>
      </div>
      <p className="text-xs text-muted"><Nachweis m={m} was="Aufnahme" /></p>
    </div>
  );
}
