/** Der lange Rindenstreifen, einmal je Seed in Häppchen gemalt, damit die Seite bedienbar bleibt. */
import { useEffect, useState } from "react";
import type { Buehne } from "@/lib/auslese/jagd";
import { malRinde } from "@/lib/auslese/rinde";

export interface Rinde { bild: HTMLCanvasElement; buehne: Buehne; einheit: number }

const STREIFEN = 2.5;
const ZEILEN = 6;
const HAEPPCHEN_MS = 8;

export function useRinde(seed: number | null, hoch: boolean): Rinde | null {
  const [fertig, setFertig] = useState<{ schluessel: string; rinde: Rinde } | null>(null);
  const schluessel = `${seed}-${hoch}`;
  useEffect(() => {
    if (seed === null) return;
    const buehne = hoch ? { breite: 600, hoehe: 800 } : { breite: 960, hoehe: 600 };
    const einheit = Math.sqrt(buehne.breite * buehne.hoehe);
    const bild = document.createElement("canvas");
    bild.width = buehne.breite;
    bild.height = buehne.hoehe * STREIFEN;
    const ctx = bild.getContext("2d");
    if (!ctx) return;
    const daten = ctx.createImageData(bild.width, bild.height);
    let zeile = 0;
    let timer = 0;
    const male = () => {
      const start = performance.now();
      while (zeile < bild.height && performance.now() - start < HAEPPCHEN_MS) {
        malRinde(daten.data, bild.width, bild.height, einheit, seed, zeile, zeile + ZEILEN);
        zeile += ZEILEN;
      }
      if (zeile < bild.height) {
        timer = window.setTimeout(male, 0);
        return;
      }
      ctx.putImageData(daten, 0, 0);
      setFertig({ schluessel: `${seed}-${hoch}`, rinde: { bild, buehne, einheit } });
    };
    timer = window.setTimeout(male, 0);
    return () => window.clearTimeout(timer);
  }, [seed, hoch]);
  return fertig?.schluessel === schluessel ? fertig.rinde : null;
}
