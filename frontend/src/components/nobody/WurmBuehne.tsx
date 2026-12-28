"use client";
/**
 * Ein Wurm im Nachtgarten, für den Beamer. Die 3D-Bühne (lib/nobody/garten.ts) wird erst hier nachgeladen, Handys
 * brauchen sie nie. Bis sie da ist und ohne WebGL 2 zeichnet lib/nobody/malen2d.ts eine flache Fassung.
 */
import { useEffect, useRef } from "react";
import { Koerper } from "@/lib/nobody/koerper";
import type { WurmBild } from "@/lib/nobody/live";
import { male2d } from "@/lib/nobody/malen2d";

export function WurmBuehne({ wurm, name }: { wurm: WurmBild; name: string }) {
  const leinwand = useRef<HTMLCanvasElement>(null);
  const koerper = useRef<Koerper | null>(null);
  const start = useRef(wurm);
  const einzeln = useRef<() => void>(() => {});

  useEffect(() => {
    const c = leinwand.current, g = c?.getContext("2d");
    if (!c || !g) return;
    const k = koerper.current = new Koerper(start.current), ansicht = { koerper: k, leinwand: c };
    let aus = false, nr = 0, vorher = performance.now(), abbauen: (() => void) | null = null;

    const flach = () => {
      const jetzt = performance.now();
      k.tick(Math.min(0.5, (jetzt - vorher) / 1000));
      vorher = jetzt;
      const w = Math.max(200, Math.round(c.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
      if (c.width !== w) { c.width = w; c.height = Math.round(w * 0.75); }
      male2d(g, k);
    };
    const flachStart = () => {
      einzeln.current = flach;
      nr = requestAnimationFrame(function schleife() { flach(); nr = requestAnimationFrame(schleife); });
    };
    flachStart();

    import("@/lib/nobody/garten").then(({ holeGarten, gibGartenZurueck }) => {
      if (aus) return;
      const ausfall = () => { abbauen?.(); abbauen = null; if (!aus) flachStart(); };
      const garten = holeGarten(ausfall);
      if (!garten) return;
      cancelAnimationFrame(nr);
      garten.dazu(ansicht);
      let zuletzt = performance.now();
      einzeln.current = () => {
        const jetzt = performance.now();
        k.tick(Math.min(0.5, (jetzt - zuletzt) / 1000));
        zuletzt = jetzt;
        garten.zeichne(ansicht);
      };
      abbauen = () => { garten.weg(ansicht); gibGartenZurueck(ausfall); };
    }).catch(() => { /* ohne 3D bleibt die flache Zeichnung */ });

    return () => { aus = true; cancelAnimationFrame(nr); abbauen?.(); einzeln.current = () => {}; koerper.current = null; };
  }, []);

  // Im verdeckten Fenster ruht requestAnimationFrame; dann zeichnet jede Nachricht einmal.
  useEffect(() => {
    koerper.current?.setze(wurm);
    if (document.hidden) einzeln.current();
  }, [wurm]);

  return <canvas ref={leinwand} role="img" aria-label={`${name}: ${wurm.zeiten.length} Lichter erreicht`} className="w-full aspect-[4/3] rounded-2xl" />;
}
