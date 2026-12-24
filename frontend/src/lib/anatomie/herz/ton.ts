"use client";
/** Die zwei Herztöne (Web Audio). Ton erst nach einem Tippen, immer durch einen leisen Ausgang. */
import { useCallback, useEffect, useMemo, useRef } from "react";

export const PEGEL = 0.15;
/** Tonhöhe am Anfang und Ende in Hz, Dauer in s. »Dub« ist etwas höher und kürzer als »Lub«. */
const KLANG = { lub: [110, 60, 0.13], dub: [160, 90, 0.09] } as const;

export function useHerzton() {
  const werk = useRef<{ ctx: AudioContext; aus: GainNode } | null>(null);

  const bereit = useCallback(() => {
    if (!werk.current) {
      const ctx = new AudioContext(), aus = ctx.createGain();
      aus.gain.value = PEGEL;
      aus.connect(ctx.destination);
      werk.current = { ctx, aus };
    }
    void werk.current.ctx.resume?.();
  }, []);

  /** Ein Ton, `in_` Sekunden ab jetzt. Ohne vorheriges `bereit` bleibt es still. */
  const spiele = useCallback((welcher: keyof typeof KLANG, in_ = 0) => {
    const w = werk.current;
    if (!w || document.hidden) return;
    const [von, bis, dauer] = KLANG[welcher], t = w.ctx.currentTime + in_;
    const osc = w.ctx.createOscillator(), gain = w.ctx.createGain();
    // Dreieck statt Sinus: Die Obertöne hört man auch aus kleinen Lautsprechern.
    osc.type = "triangle";
    osc.frequency.setValueAtTime(von, t);
    osc.frequency.linearRampToValueAtTime(bis, t + dauer);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(welcher === "lub" ? 1 : 0.8, t + 0.012);
    gain.gain.linearRampToValueAtTime(0, t + dauer);
    osc.connect(gain);
    gain.connect(w.aus);
    osc.start(t);
    osc.stop(t + dauer + 0.02);
  }, []);

  const schliesse = useCallback(() => {
    werk.current?.ctx.close().catch(() => { /* schon zu */ });
    werk.current = null;
  }, []);
  useEffect(() => schliesse, [schliesse]);

  return useMemo(() => ({ bereit, spiele, schliesse }), [bereit, spiele, schliesse]);
}
