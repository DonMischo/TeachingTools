"use client";
/**
 * Setzt aus den Schichten (public/bestiarium/figuren/teile/, siehe scripts/bestiarium/figuren_teile.py) den Bogen einer Spielfigur zusammen:
 * 64 × 256 Pixel, acht Reihen (Blickrichtungen) zu je vier Laufbildern von 16 × 32. Die Markerfarben der Schichten werden dabei
 * mit den gewählten Farben ersetzt. Ergebnis ist eine Bild-URL (Data-URL), die wie die alten Bögen als Sprite dient.
 */
import { useEffect, useState } from "react";
import { type FigurLook, HAARFARBEN, HAUTTOENE, HOSENFARBEN, OBERFARBEN, ZIERFARBEN, kodiere, leseLook, schichten } from "@/lib/bestiarium/figurLook";

const BASIS = "/bestiarium/figuren/teile";
type Rgb = [number, number, number];
const hexRgb = (h: string): Rgb => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const dunkler = (c: Rgb, k: number): Rgb => c.map(v => Math.max(0, Math.min(255, Math.round(v * k)))) as Rgb;

let markerP: Promise<Record<string, Rgb>> | null = null;
const marker = () => (markerP ??= fetch(`${BASIS}/teile.json`).then(r => r.json()).then(j => Object.fromEntries(Object.entries(j.marker as Record<string, string>).map(([k, h]) => [k, hexRgb(h)]))));

const schichtP = new Map<string, Promise<ImageData>>();
function schicht(name: string): Promise<ImageData> {
  let p = schichtP.get(name);
  if (!p) {
    p = new Promise<ImageData>((ok, nein) => {
      const bild = new Image();
      bild.onload = () => {
        const c = document.createElement("canvas");
        c.width = bild.width; c.height = bild.height;
        const g = c.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(bild, 0, 0);
        ok(g.getImageData(0, 0, c.width, c.height));
      };
      bild.onerror = () => nein(new Error(`Schicht ${name} fehlt`));
      bild.src = `${BASIS}/${name}.png`;
    });
    schichtP.set(name, p);
  }
  return p;
}

/** Die gewählten Farben samt Schattierungen (wie in figuren_teile.py: setze) */
export function farbtabelle(l: FigurLook): Record<string, Rgb> {
  const haut = hexRgb(HAUTTOENE[l.haut].hex), haar = hexRgb(HAARFARBEN[l.haarfarbe].hex), ober = hexRgb(OBERFARBEN[l.ober].hex), zier = hexRgb(ZIERFARBEN[l.zier].hex), hose = hexRgb(HOSENFARBEN[l.hose].hex);
  return { haut1: haut, haut2: dunkler(haut, 0.82), haar1: haar, haar2: dunkler(haar, 0.65), oberA: ober, oberB: dunkler(ober, 0.78), oberC: dunkler(ober, 0.6), zier1: zier, zier2: dunkler(zier, 0.7), hose1: hose, hose2: dunkler(hose, 0.8) };
}

const bogenP = new Map<string, Promise<string>>();
export function baueBogen(look: FigurLook): Promise<string> {
  const schluessel = kodiere(look);
  let p = bogenP.get(schluessel);
  if (!p) {
    p = (async () => {
      const [m, ebenen] = await Promise.all([marker(), Promise.all(schichten(look).map(schicht))]);
      const farben = farbtabelle(look);
      const ersatz = new Map<number, Rgb>();
      for (const [name, rgb] of Object.entries(m)) ersatz.set((rgb[0] << 16) | (rgb[1] << 8) | rgb[2], farben[name]);
      const aus = document.createElement("canvas");
      aus.width = 64; aus.height = 256;
      const ga = aus.getContext("2d")!;
      const zwischen = document.createElement("canvas");
      zwischen.width = 64; zwischen.height = 256;
      const gz = zwischen.getContext("2d")!;
      for (const e of ebenen) {
        const d = new ImageData(new Uint8ClampedArray(e.data), e.width, e.height);
        for (let i = 0; i < d.data.length; i += 4) {
          if (!d.data[i + 3]) continue;
          const neu = ersatz.get((d.data[i] << 16) | (d.data[i + 1] << 8) | d.data[i + 2]);
          if (neu) { d.data[i] = neu[0]; d.data[i + 1] = neu[1]; d.data[i + 2] = neu[2]; }
        }
        gz.clearRect(0, 0, 64, 256);
        gz.putImageData(d, 0, 0);
        ga.drawImage(zwischen, 0, 0);
      }
      return aus.toDataURL("image/png");
    })();
    p.catch(() => bogenP.delete(schluessel));
    bogenP.set(schluessel, p);
  }
  return p;
}

/** Bogen zu einer gespeicherten Figur (Text oder alte Kennung); null, bis er gebaut ist */
export function useFigurBogen(figur: string): string | null {
  const [url, setUrl] = useState<{ f: string; u: string } | null>(null);
  useEffect(() => {
    let weg = false;
    if (typeof document === "undefined") return;
    baueBogen(leseLook(figur)).then(u => { if (!weg) setUrl({ f: figur, u }); }).catch(() => undefined);
    return () => { weg = true; };
  }, [figur]);
  return url && url.f === figur ? url.u : null;
}
