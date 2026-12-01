"use client";
/**
 * Bilder der Sim »Digitale Bilder« laden und zeigen. Die beiden Wikipe-tan-Bilder liegen als
 * verlustfreie 512 × 512-PNGs in public/bilder (Quellen: lib/quellen/register.ts), das Pixel-Art-Bild
 * ist Pixi aus dem Bildfunk-Spiel, auf 512 vergrößert.
 */
import { useEffect, useRef, useState } from "react";
import { neuesRaster, skalieren, type Raster } from "@/lib/bilder/raster";
import { pixi } from "@/lib/bilder/bildfunk";

export type BildId = "zeichnung" | "gemaelde" | "pixelart";
export const BILDER: { id: BildId; name: string; art: string; src?: string; nachweis: string }[] = [
  { id: "zeichnung", name: "Zeichnung", art: "Anime-Zeichnung: klare Linien, glatte Farben", src: "/bilder/wikipe-tan-zeichnung.png",
    nachweis: "Wikipe-tan Avatar · SunRuikang, Kasuga · CC BY-SA 4.0 · Wikimedia Commons (zugeschnitten, verkleinert)" },
  { id: "gemaelde", name: "Gemälde", art: "digital gemalt: weiche Verläufe wie ein Foto", src: "/bilder/wikipe-tan-gemaelde.png",
    nachweis: "»Wikipe-tan, reading and editing a page« · David Revoy · CC BY-SA 4.0 · Wikimedia Commons (zugeschnitten, verkleinert)" },
  { id: "pixelart", name: "Pixel-Art", art: "64 × 64 Pixel, achtfach vergrößert: wenige Farben, große Flächen",
    nachweis: "Pixi · für TT gezeichnet (lib/bilder/bildfunk.ts)" },
];

const cache = new Map<BildId, Raster>();

export function canvasAus(r: Raster): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = r.w; cv.height = r.h;
  const ctx = cv.getContext("2d");
  if (ctx) ctx.putImageData(new ImageData(new Uint8ClampedArray(r.d), r.w, r.h), 0, 0);
  return cv;
}

export function rasterAusBild(img: CanvasImageSource, w: number, h: number): Raster {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  if (!ctx) return neuesRaster(w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return { w, h, d: ctx.getImageData(0, 0, w, h).data };
}

export async function ladeBild(id: BildId): Promise<Raster> {
  const fertig = cache.get(id);
  if (fertig) return fertig;
  let r: Raster;
  const b = BILDER.find(x => x.id === id)!;
  if (!b.src) r = skalieren(pixi(64), 512, 512);
  else {
    const img = new Image();
    img.src = b.src;
    await img.decode();
    r = rasterAusBild(img, 512, 512);
  }
  cache.set(id, r);
  return r;
}

export function useBild(id: BildId): Raster | null {
  const [r, setR] = useState<Raster | null>(() => cache.get(id) ?? null);
  useEffect(() => {
    let aktiv = true;
    setR(cache.get(id) ?? null);
    ladeBild(id).then(x => { if (aktiv) setR(x); }).catch(() => {});
    return () => { aktiv = false; };
  }, [id]);
  return r;
}

/** Datei, wie der Browser sie speichert (PNG, JPG, WebP) — echte Bytes. */
export function browserDatei(r: Raster, typ: "image/png" | "image/jpeg" | "image/webp", qualitaet?: number): Promise<Blob | null> {
  return new Promise(res => {
    try { canvasAus(r).toBlob(b => res(b && b.type === typ ? b : null), typ, qualitaet); } catch { res(null); }
  });
}

/** Datei wieder auspacken, um zu sehen, was angekommen ist. */
export async function dateiLesen(b: Blob, w: number, h: number): Promise<Raster> {
  const bmp = await createImageBitmap(b);
  return rasterAusBild(bmp, w, h);
}

export function herunterladen(daten: Blob | Uint8Array, name: string) {
  const blob = daten instanceof Blob ? daten : new Blob([new Uint8Array(daten)]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Raster als Bild; `groesse` = Anzeigebreite in px, Pixel bleiben scharf (keine Weichzeichnung). */
export function RasterBild({ r, groesse, className = "", ...rest }: { r: Raster | null; groesse: number; className?: string } & React.HTMLAttributes<HTMLCanvasElement>) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !r) return;
    cv.width = r.w; cv.height = r.h;
    cv.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(r.d), r.w, r.h), 0, 0);
  }, [r]);
  const hoehe = r ? Math.round((groesse * r.h) / r.w) : groesse;
  return <canvas ref={ref} {...rest} className={`rounded-lg border border-line bg-surface ${className}`}
    style={{ width: groesse, height: hoehe, maxWidth: "100%", imageRendering: "pixelated", ...rest.style }} />;
}

export function BildWahl({ wert, setze, ohne = [] }: { wert: BildId; setze: (b: BildId) => void; ohne?: BildId[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {BILDER.filter(b => !ohne.includes(b.id)).map(b => (
        <button key={b.id} onClick={() => setze(b.id)} className={`chip ${wert === b.id ? "chip-on" : ""}`} title={b.art}>
          {b.id === "zeichnung" ? "✏️" : b.id === "gemaelde" ? "🖌️" : "👾"} {b.name}
        </button>
      ))}
    </div>
  );
}

export function Nachweis({ id }: { id: BildId }) {
  return <p className="text-[11px] text-muted">Bild: {BILDER.find(b => b.id === id)!.nachweis}</p>;
}
