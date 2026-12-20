"use client";
import { useEffect, useRef } from "react";
import type { Stereo } from "@/lib/synthforge/core";
import type { Player } from "@/lib/synthforge/audio";
import { zeichneSpektrum, zeichneWelle } from "@/lib/synthforge/zeichnen";
import { SR } from "./Klang";

/** Welle des letzten Klangs, Spektrum des laufenden, Lautstärke und »Stopp«. */
export function Oszilloskop({ player, welle, onStopp }: { player: Player; welle: Stereo | null; onStopp: () => void }) {
  const wellenRef = useRef<HTMLCanvasElement>(null);
  const spektrumRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = wellenRef.current;
    if (!c) return;
    const male = () => zeichneWelle(c, welle);
    male();
    window.addEventListener("resize", male);
    return () => window.removeEventListener("resize", male);
  }, [welle]);

  useEffect(() => {
    const c = spektrumRef.current;
    if (!c) return;
    const daten = new Uint8Array(1024);
    let id = 0;
    const lauf = () => {
      const a = player.analyser;
      if (a) a.getByteFrequencyData(daten);
      zeichneSpektrum(c, a ? daten : null, SR);
      id = requestAnimationFrame(lauf);
    };
    id = requestAnimationFrame(lauf);
    return () => cancelAnimationFrame(id);
  }, [player]);

  return (
    <div className="card p-3 flex flex-wrap items-center gap-3">
      <canvas ref={wellenRef} aria-label="Wellenform" className="h-14 flex-1 min-w-40 rounded-lg bg-page border border-line" />
      <canvas ref={spektrumRef} aria-label="Spektrum" className="h-14 flex-1 min-w-40 rounded-lg bg-page border border-line" />
      <label className="flex items-center gap-2 text-sm font-bold text-muted">
        Laut
        <input type="range" min={0} max={1} step={0.01} defaultValue={0.8} aria-label="Lautstärke"
          onChange={e => player.setVolume(Number(e.target.value))} />
      </label>
      <button type="button" className="btn-secondary" onClick={onStopp}>■ Stopp</button>
    </div>
  );
}
