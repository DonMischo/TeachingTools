/**
 * Formeln als PNG für das PDF (die PDF-Schrift kennt weder √ noch π): MathML in ein SVG,
 * das SVG auf ein Canvas. Nur im Browser; ohne Canvas (Tests) gibt es null.
 */
import { mathmlAnzeige } from "./formel";

/** Maße in em: Breite, Höhe über und unter der Grundlinie. */
export type FormelBild = { png: string; breite: number; oben: number; unten: number };

const PX = 100; // Schriftgröße beim Rastern (bei 12 pt rund 600 dpi)

export async function formelBild(tex: string, block: boolean, farbe: string): Promise<FormelBild | null> {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas");
  const ctx = cv.getContext("2d");
  const m = mathmlAnzeige(block ? `\\displaystyle ${tex}` : tex, false);
  if (!ctx || !m) return null;
  const stil = `display:inline-block;white-space:nowrap;font:${PX}px/1.2 serif;color:${farbe};padding:15px 4px`;
  const box = document.createElement("div");
  box.style.cssText = "position:absolute;left:-10000px;top:0;width:max-content";
  // Das leere Element am Ende sitzt auf der Grundlinie.
  box.innerHTML = `<div style="${stil}">${m}<span style="display:inline-block;width:0;height:0"></span></div>`;
  document.body.appendChild(box);
  try {
    await document.fonts?.ready;
    const innen = box.firstElementChild!;
    const r = innen.getBoundingClientRect();
    const grund = innen.lastElementChild!.getBoundingClientRect().bottom - r.top;
    const b = Math.ceil(r.width), h = Math.ceil(r.height);
    if (!b || !h) return null;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${b}" height="${h}"><foreignObject width="100%" height="100%">`
      + `<div xmlns="http://www.w3.org/1999/xhtml" style="${stil}">${m}</div></foreignObject></svg>`;
    const img = new Image();
    await new Promise<void>((ok, fehl) => {
      img.onload = () => ok();
      img.onerror = () => fehl(new Error("Formel ließ sich nicht zeichnen"));
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; // data:, sonst sperrt Chrome das Canvas
    });
    cv.width = b; cv.height = h;
    ctx.drawImage(img, 0, 0);
    return { png: cv.toDataURL("image/png"), breite: b / PX, oben: grund / PX, unten: (h - grund) / PX };
  } catch {
    return null;
  } finally {
    box.remove();
  }
}
