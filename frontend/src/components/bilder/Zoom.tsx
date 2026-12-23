"use client";
/**
 * Zoom bis zum Pixel (Ticket »Bildzoomer für Pixel«): Mausrad oder Regler vergrößern bis 64-fach,
 * ab 12-fach erscheint das Pixelgitter, ab 40-fach stehen in jedem Pixel seine Werte (R, G, B).
 * Ziehen verschiebt den Ausschnitt; zum Pixel unter Maus oder Finger stehen Hex- und Bitwerte.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { hell, rgbHex } from "@/lib/bilder/raster";
import { useSimMelden } from "@/hooks/useSimStand";
import { BildWahl, Nachweis, canvasAus, useBild, type BildId } from "./bildLaden";

const GROESSE = 480;
const STUFEN = [1, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64];

export default function Zoom() {
  const melden = useSimMelden();
  const [bildId, setBildId] = useState<BildId>("zeichnung");
  const r = useBild(bildId);
  const quelle = useMemo(() => (r ? canvasAus(r) : null), [r]);
  const [z, setZ] = useState(1);
  const [mitte, setMitte] = useState({ x: 256, y: 256 });
  const [unter, setUnter] = useState<{ x: number; y: number } | null>(null);
  const ziehen = useRef<{ x: number; y: number; mx: number; my: number } | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const gemeldet = useRef(false);

  const sicht = GROESSE / z;
  const sx = Math.max(0, Math.min(512 - sicht, mitte.x - sicht / 2)), sy = Math.max(0, Math.min(512 - sicht, mitte.y - sicht / 2));

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !quelle || !r) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = GROESSE * dpr; cv.height = GROESSE * dpr;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(quelle, sx, sy, sicht, sicht, 0, 0, GROESSE, GROESSE);
    if (z < 12) return;
    const x0 = Math.floor(sx), y0 = Math.floor(sy);
    ctx.strokeStyle = "rgba(128,128,128,0.6)";
    ctx.lineWidth = 1;
    for (let k = 0; k <= Math.ceil(sicht) + 1; k++) {
      const px = (x0 + k - sx) * z, py = (y0 + k - sy) * z;
      ctx.beginPath(); ctx.moveTo(px + 0.5, 0); ctx.lineTo(px + 0.5, GROESSE); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, py + 0.5); ctx.lineTo(GROESSE, py + 0.5); ctx.stroke();
    }
    if (z < 40) return;
    ctx.font = `${Math.round(z / 4.2)}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    for (let yy = y0; yy < Math.min(512, sy + sicht + 1); yy++) for (let xx = x0; xx < Math.min(512, sx + sicht + 1); xx++) {
      const i = (yy * 512 + xx) * 4, c = [r.d[i], r.d[i + 1], r.d[i + 2]];
      ctx.fillStyle = hell(c) > 140 ? "#000" : "#fff";
      const px = (xx - sx) * z + z / 2, py = (yy - sy) * z;
      c.forEach((v, k) => ctx.fillText(String(v), px, py + z * (0.3 + 0.27 * k)));
    }
  }, [quelle, r, z, sx, sy, sicht]);

  const zoomen = (neu: number, um?: { x: number; y: number }) => {
    const nz = Math.max(1, Math.min(64, neu));
    if (um) {
      // der Punkt unter der Maus bleibt, wo er ist
      const ix = sx + um.x / z, iy = sy + um.y / z;
      setMitte({ x: ix - um.x / nz + GROESSE / nz / 2, y: iy - um.y / nz + GROESSE / nz / 2 });
    }
    setZ(nz);
    if (nz >= 40 && !gemeldet.current) { gemeldet.current = true; melden.erkundet("Bis zu den einzelnen Pixelwerten hineingezoomt", "zoom"); }
  };
  const naechste = (richtung: 1 | -1) => {
    const i = STUFEN.findIndex(s => s >= z);
    return STUFEN[Math.max(0, Math.min(STUFEN.length - 1, (STUFEN[i] === z ? i : richtung > 0 ? i - 1 : i) + richtung))];
  };
  // Mausrad: nativ und nicht passiv, sonst scrollt die Seite mit
  const rad = useRef<(e: WheelEvent) => void>(() => {});
  rad.current = e => {
    const b = ref.current!.getBoundingClientRect();
    zoomen(naechste(e.deltaY < 0 ? 1 : -1), { x: ((e.clientX - b.left) / b.width) * GROESSE, y: ((e.clientY - b.top) / b.height) * GROESSE });
  };
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const h = (e: WheelEvent) => { e.preventDefault(); rad.current(e); };
    cv.addEventListener("wheel", h, { passive: false });
    return () => cv.removeEventListener("wheel", h);
  }, []);
  const pos = (e: React.PointerEvent | React.MouseEvent) => { const b = e.currentTarget.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * GROESSE, y: ((e.clientY - b.top) / b.height) * GROESSE }; };
  const pixelBei = (q: { x: number; y: number }) => ({ x: Math.max(0, Math.min(511, Math.floor(sx + q.x / z))), y: Math.max(0, Math.min(511, Math.floor(sy + q.y / z))) });
  const p = unter && r ? (() => { const i = (unter.y * 512 + unter.x) * 4; return [r.d[i], r.d[i + 1], r.d[i + 2]]; })() : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-5 items-start">
      <div className="card p-4 flex flex-col gap-3">
        <BildWahl wert={bildId} setze={setBildId} />
        <canvas ref={ref} className="rounded-lg border border-line cursor-grab active:cursor-grabbing touch-none"
          style={{ width: GROESSE, height: GROESSE, maxWidth: "100%" }} aria-label={`Bild ${z}-fach vergrößert`}
          onPointerDown={e => {
            if (e.isPrimary === false) return;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            const q = pos(e);
            ziehen.current = { x: mitte.x, y: mitte.y, mx: q.x, my: q.y };
            setUnter(pixelBei(q));
          }}
          onPointerUp={() => { ziehen.current = null; }}
          onPointerCancel={() => { ziehen.current = null; }}
          // Ein Finger »verlässt« das Bild schon beim Abheben, die Pixelwerte sollen dann lesbar bleiben.
          onPointerLeave={e => { ziehen.current = null; if (e.pointerType === "mouse") setUnter(null); }}
          onPointerMove={e => {
            if (e.isPrimary === false) return;
            const q = pos(e), d = ziehen.current;
            if (d) setMitte({ x: d.x - (q.x - d.mx) / z, y: d.y - (q.y - d.my) / z });
            setUnter(pixelBei(q));
          }} />
        <Nachweis id={bildId} />
      </div>
      <div className="flex flex-col gap-4">
        <div className="card p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <button className="btn-secondary" onClick={() => zoomen(naechste(-1))} aria-label="Verkleinern">−</button>
            <input type="range" min={0} max={STUFEN.length - 1} value={Math.max(0, STUFEN.findIndex(s => s >= z))} className="flex-1"
              onChange={e => zoomen(STUFEN[+e.target.value])} aria-label="Zoomstufe" />
            <button className="btn-secondary" onClick={() => zoomen(naechste(1))} aria-label="Vergrößern">+</button>
            <b className="w-14 text-right">{z * 100} %</b>
          </div>
          <p className="text-sm text-muted">
            Mausrad zoomt dorthin, wo die Maus steht; Ziehen verschiebt. Ab 1 200 % siehst du das Pixelgitter, ab 4 000 % stehen
            in jedem Pixel seine drei Zahlen: Rot, Grün, Blau. Tipp: Zoom in ein Auge oder an eine Haarsträhne!
          </p>
        </div>
        <div className="card p-4 flex flex-col gap-2 min-h-40">
          <div className="text-xs uppercase tracking-widest text-muted">🔎 Pixel unter Maus oder Finger</div>
          {unter && p ? (
            <div className="flex gap-4 items-start">
              <span className="w-16 h-16 rounded-lg border border-line shrink-0" style={{ background: rgbHex(p) }} />
              <div className="font-mono text-sm leading-relaxed">
                Spalte {unter.x + 1}, Zeile {unter.y + 1}<br />
                R {p[0]} · G {p[1]} · B {p[2]} = {rgbHex(p).toUpperCase()}<br />
                {p.map(v => v.toString(2).padStart(8, "0")).join(" ")}<br />
                <span className="text-muted">3 × 8 Bit = 24 Bit für dieses eine Pixel</span>
              </div>
            </div>
          ) : <p className="text-sm text-muted">Fahr mit der Maus über das Bild oder tippe hinein.</p>}
        </div>
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm">
          💡 Ein digitales Bild ist ein Gitter aus Pixeln (»picture elements«). Jedes Pixel hat genau <b>eine</b> Farbe,
          gespeichert als Zahlen. Mehr gibt es nicht — auch wenn das Bild von weitem ganz weich aussieht.
        </div>
      </div>
    </div>
  );
}
