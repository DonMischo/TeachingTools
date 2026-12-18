"use client";
/** Eingaben für die Kanäle: Emoji-Tastatur und ein kleines Zeichenfeld (320 × 240, als PNG). */
import { useEffect, useRef, useState, type PointerEvent as ZeigerEreignis } from "react";
import { BILD_BREITE, BILD_HOEHE, BILD_MAX, EMOJI_LISTE, EMOJI_MAX } from "@/lib/stillepost/kanaele";

export function EmojiTastatur({ wert, onAendern, max = EMOJI_MAX }: {
  wert: string[]; onAendern: (w: string[]) => void; max?: number;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <output aria-label="Deine Emojis" className="input flex-1 min-h-[3rem] text-3xl flex items-center">
          {wert.length ? wert.join("") : <span className="text-sm text-muted">Tippe unten auf Emojis</span>}
        </output>
        <button type="button" className="btn-secondary" aria-label="Letztes Emoji löschen"
          disabled={!wert.length} onClick={() => onAendern(wert.slice(0, -1))}>⌫</button>
      </div>
      <p className="text-xs text-muted">{wert.length} von {max} Emojis</p>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Emojis">
        {EMOJI_LISTE.map(e => (
          <button key={e} type="button" className="chip text-xl !px-2 !py-1" disabled={wert.length >= max}
            onClick={() => onAendern([...wert, e])}>{e}</button>
        ))}
      </div>
    </div>
  );
}

const STIFTE = [
  { id: "schwarz", name: "Schwarz", farbe: "#111827" },
  { id: "rot", name: "Rot", farbe: "#dc2626" },
  { id: "blau", name: "Blau", farbe: "#2563eb" },
] as const;

/** Zeichenfeld. `onAendern` bekommt nach jedem Strich das PNG, nach »Leeren« null. */
export function Zeichenfeld({ onAendern }: { onAendern: (url: string | null) => void }) {
  const leinwand = useRef<HTMLCanvasElement>(null);
  const malt = useRef(false);
  const [stift, setStift] = useState<string>("schwarz");
  const [zuGross, setZuGross] = useState(false);

  const kontext = () => leinwand.current?.getContext?.("2d") ?? null;

  useEffect(() => {
    const c = kontext();
    if (!c) return;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, BILD_BREITE, BILD_HOEHE);
  }, []);

  const punkt = (e: ZeigerEreignis<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * BILD_BREITE) / (r.width || BILD_BREITE),
      y: ((e.clientY - r.top) * BILD_HOEHE) / (r.height || BILD_HOEHE),
    };
  };
  const stil = () => {
    const c = kontext();
    if (!c) return null;
    c.lineCap = "round";
    c.lineJoin = "round";
    if (stift === "radierer") { c.strokeStyle = "#ffffff"; c.lineWidth = 20; }
    else { c.strokeStyle = STIFTE.find(s => s.id === stift)?.farbe ?? "#111827"; c.lineWidth = 4; }
    return c;
  };

  const los = (e: ZeigerEreignis<HTMLCanvasElement>) => {
    const c = stil();
    if (!c) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    malt.current = true;
    const { x, y } = punkt(e);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 0.01, y);
    c.stroke();
  };
  const bewegt = (e: ZeigerEreignis<HTMLCanvasElement>) => {
    if (!malt.current) return;
    const c = kontext();
    if (!c) return;
    const { x, y } = punkt(e);
    c.lineTo(x, y);
    c.stroke();
  };
  const ende = () => {
    if (!malt.current) return;
    malt.current = false;
    const url = leinwand.current?.toDataURL("image/png") ?? null;
    if (url && url.length > BILD_MAX) { setZuGross(true); onAendern(null); return; }
    setZuGross(false);
    onAendern(url);
  };
  const leeren = () => {
    const c = kontext();
    if (c) { c.fillStyle = "#ffffff"; c.fillRect(0, 0, BILD_BREITE, BILD_HOEHE); }
    setZuGross(false);
    onAendern(null);
  };

  return (
    <div className="flex flex-col gap-2 items-start">
      <canvas ref={leinwand} width={BILD_BREITE} height={BILD_HOEHE} aria-label="Zeichenfeld"
        className="rounded-lg border-2 border-line max-w-full cursor-crosshair"
        style={{ touchAction: "none", background: "#fff", width: BILD_BREITE, height: "auto", aspectRatio: `${BILD_BREITE} / ${BILD_HOEHE}` }}
        onPointerDown={los} onPointerMove={bewegt} onPointerUp={ende} onPointerCancel={ende} onPointerLeave={ende} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Stifte">
        {STIFTE.map(s => (
          <button key={s.id} type="button" aria-pressed={stift === s.id} aria-label={`${s.name}er Stift`}
            className={`chip ${stift === s.id ? "chip-on" : ""}`} onClick={() => setStift(s.id)}>
            <span aria-hidden="true" style={{ display: "inline-block", width: 14, height: 14, borderRadius: 7, background: s.farbe, marginRight: 6, verticalAlign: "middle" }} />
            {s.name}
          </button>
        ))}
        <button type="button" aria-pressed={stift === "radierer"} className={`chip ${stift === "radierer" ? "chip-on" : ""}`}
          onClick={() => setStift("radierer")}>🧽 Radierer</button>
        <button type="button" className="btn-secondary" onClick={leeren}>🗑 Leeren</button>
      </div>
      {zuGross && <p className="text-sm font-bold text-warn">Das Bild ist zu groß. Mal etwas einfacher oder leere das Feld.</p>}
    </div>
  );
}
