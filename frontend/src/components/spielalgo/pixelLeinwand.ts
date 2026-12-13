/** Pixelbild (lib/spielalgo/pixelbild) → Canvas zum schnellen Zeichnen; ohne Canvas (Tests) null. */
import type { Bild } from "@/lib/spielalgo/pixelbild";

export function alsCanvas(bild: Bild): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = bild.b;
  c.height = bild.h;
  const ctx = c.getContext("2d");
  if (!ctx || typeof ImageData === "undefined") return null;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(bild.px), bild.b, bild.h), 0, 0);
  return c;
}
