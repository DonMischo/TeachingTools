"use client";
/**
 * Pixel-Studio: Kachelkarte malen. Links die Kacheln (jedes Bild des Projekts) und die Gelände (Tags mit 16
 * Randkacheln), rechts die Karte. Gelände sucht sich je Feld die passende Randkachel selbst aus.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { MAX_SEITE, neuesProjekt, zusammensetzenIndex, type Projekt } from "@/lib/pixel/dokument";
import { feldBild, fuelleKarte, gelaendeTags, karteGroesse, MAX_KARTE, neueKarte, setzeFeld, type Pinsel } from "@/lib/pixel/karte";
import { bildCanvas, dateiname, herunterladen } from "./leinwand";
import { Fenster } from "./Dialog";
import { SCHACH } from "./PixelStudio";

type Wz = "malen" | "leeren" | "fuellen";
/** größte Seite der Karten-Leinwand in Bildschirmpixeln */
const MAX_ANZEIGE = 4096;

export function KartenFenster({ p, ver, bild, name, nurLesen, merke, neu, neuesProjekt: anlegen, schliessen }: {
  p: Projekt; ver: number; bild: number; name: string; nurLesen: boolean; merke: () => void; neu: () => void;
  neuesProjekt: (name: string, q: Projekt) => void; schliessen: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [wz, setWz] = useState<Wz>("malen");
  const [pinsel, setPinsel] = useState<Pinsel>({ bild });
  const [gitter, setGitter] = useState(true);
  const [hover, setHover] = useState(-1);
  // läuft ein Strich? dazu das zuletzt gesetzte Feld (jedes Feld nur einmal je Bewegung)
  const zug = useRef(false), letztes = useRef(-1);
  const k = p.karte, tw = p.breite, th = p.hoehe;
  const gelaende = gelaendeTags(p);
  const zooms = [1, 2, 3, 4, 6, 8].filter(z => !k || Math.max(k.w * tw, k.h * th) * z <= MAX_ANZEIGE);
  const [zoomWahl, setZoom] = useState(Math.max(1, Math.min(4, Math.floor(48 / Math.max(tw, th)))));
  const zoom = zooms.includes(zoomWahl) ? zoomWahl : zooms[zooms.length - 1] ?? 1;
  // Kachelbilder einmal je Änderung
  const kacheln = useMemo(() => p.bilder.map((_, i) => bildCanvas(p, i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ver zeigt Änderungen am Projekt an
    [p, ver]);

  useEffect(() => {
    const c = ref.current, ctx = c?.getContext("2d");
    if (!c || !ctx || !k) return;
    c.width = k.w * tw * zoom; c.height = k.h * th * zoom;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    for (let i = 0; i < k.w * k.h; i++) {
      const b = feldBild(k, p.tags, i), x = i % k.w, y = (i - x) / k.w;
      if (b >= 0 && kacheln[b]) ctx.drawImage(kacheln[b], x * tw * zoom, y * th * zoom, tw * zoom, th * zoom);
    }
    if (gitter) {
      ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = 1; x < k.w; x++) { ctx.moveTo(x * tw * zoom + 0.5, 0); ctx.lineTo(x * tw * zoom + 0.5, c.height); }
      for (let y = 1; y < k.h; y++) { ctx.moveTo(0, y * th * zoom + 0.5); ctx.lineTo(c.width, y * th * zoom + 0.5); }
      ctx.stroke();
    }
    if (hover >= 0) { ctx.strokeStyle = "#ff00d4"; ctx.lineWidth = 2; ctx.strokeRect((hover % k.w) * tw * zoom + 1, Math.floor(hover / k.w) * th * zoom + 1, tw * zoom - 2, th * zoom - 2); }
  }, [k, p.tags, kacheln, tw, th, zoom, gitter, hover, ver]);

  const feld = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * k!.w), y = Math.floor((e.clientY - r.top) / r.height * k!.h);
    return x >= 0 && y >= 0 && x < k!.w && y < k!.h ? y * k!.w + x : -1;
  };
  const anwenden = (i: number, rechts: boolean) => {
    const pz = rechts || wz === "leeren" ? { leer: true as const } : pinsel;
    if (wz === "fuellen") fuelleKarte(p.karte!, i, pz); else setzeFeld(p.karte!, i, pz);
    neu();
  };
  const groesse = (w: number, h: number) => { if (nurLesen) return; merke(); p.karte = karteGroesse(p.karte!, Math.max(1, Math.min(MAX_KARTE, w)), Math.max(1, Math.min(MAX_KARTE, h))); neu(); };

  /** Karte in Pixeln (je Feld das zusammengesetzte Bild) */
  const alsIndex = () => {
    const W = k!.w * tw, H = k!.h * th, z = new Uint8Array(W * H), cache = new Map<number, Uint8Array>();
    for (let i = 0; i < k!.w * k!.h; i++) {
      const b = feldBild(k!, p.tags, i);
      if (b < 0) continue;
      if (!cache.has(b)) cache.set(b, zusammensetzenIndex(p, b));
      const q = cache.get(b)!, x0 = (i % k!.w) * tw, y0 = Math.floor(i / k!.w) * th;
      for (let y = 0; y < th; y++) z.set(q.subarray(y * tw, (y + 1) * tw), (y0 + y) * W + x0);
    }
    return { z, W, H };
  };
  const png = () => {
    const c = document.createElement("canvas"), ctx = c.getContext("2d");
    c.width = k!.w * tw; c.height = k!.h * th;
    if (ctx) for (let i = 0; i < k!.w * k!.h; i++) { const b = feldBild(k!, p.tags, i); if (b >= 0) ctx.drawImage(kacheln[b], (i % k!.w) * tw, Math.floor(i / k!.w) * th); }
    herunterladen(`${dateiname(name)}-karte.png`, c.toDataURL("image/png"));
  };
  const alsProjekt = () => {
    const { z, W, H } = alsIndex(), q = neuesProjekt(W, H, [...p.palette]);
    q.zellen[q.ebenen[0].id] = [z];
    anlegen(`${name} (Karte)`, q);
  };

  const wzKnopf = (w: Wz, t: string, titel: string) => <button className={`chip ${wz === w ? "chip-on" : ""}`} title={titel} onClick={() => setWz(w)}>{t}</button>;
  const kachelKnopf = (b: number, titel: string, gewaehlt: boolean, wahl: Pinsel, text?: string) => (
    <button key={titel} title={titel} onClick={() => { setPinsel(wahl); if (wz === "leeren") setWz("malen"); }}
      className={`rounded p-0.5 border flex flex-col items-center ${gewaehlt ? "border-accent bg-accent/10" : "border-line hover:bg-surface-hover"}`}>
      <canvas width={tw} height={th} ref={c => { const ctx = c?.getContext("2d"); if (c && ctx && kacheln[b]) { ctx.clearRect(0, 0, tw, th); ctx.drawImage(kacheln[b], 0, 0); } }}
        style={{ imageRendering: "pixelated", width: 36, height: 36 * th / tw, ...SCHACH, backgroundSize: "8px 8px" }} />
      {text && <span className="text-[10px] truncate max-w-[3.5rem]">{text}</span>}
    </button>
  );

  return (
    <Fenster titel="🗺️ Kachelkarte" breite="max-w-[min(96vw,80rem)]" schliessen={schliessen}>
      {!k ? (
        <div className="flex flex-col gap-2 text-sm">
          <p>Jedes Bild des Projekts ist eine Kachel ({tw}×{th}). Die Karte setzt sie zu einem Level zusammen. Gelände sind Tags mit genau 16 Bildern — Bild → »16 Randkacheln erzeugen« macht so einen Satz aus einer Kachel.</p>
          <button className="btn-primary self-start" disabled={nurLesen} onClick={() => { merke(); p.karte = neueKarte(Math.min(MAX_KARTE, Math.max(4, Math.floor(320 / tw))), Math.min(MAX_KARTE, Math.max(3, Math.floor(180 / th)))); neu(); }}>Karte anlegen</button>
        </div>
      ) : <>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {wzKnopf("malen", "✏️ Malen", "Kachel oder Gelände setzen (Rechtsklick leert)")}
          {wzKnopf("leeren", "🧽 Leeren", "Felder leeren")}
          {wzKnopf("fuellen", "🪣 Füllen", "zusammenhängende gleiche Felder füllen")}
          <span className="w-px self-stretch bg-line" />
          <label className="flex items-center gap-1">Felder
            <input type="number" className="input w-16 py-0.5" min={1} max={MAX_KARTE} value={k.w} onChange={e => groesse(+e.target.value || 1, k.h)} />×
            <input type="number" className="input w-16 py-0.5" min={1} max={MAX_KARTE} value={k.h} onChange={e => groesse(k.w, +e.target.value || 1)} /></label>
          <span className="text-xs text-muted">{k.w * tw}×{k.h * th} px</span>
          <span className="flex items-center gap-0.5">{zooms.map(z => <button key={z} className={`chip py-0 ${zoom === z ? "chip-on" : ""}`} onClick={() => setZoom(z)}>×{z}</button>)}</span>
          <label className="flex items-center gap-1"><input type="checkbox" checked={gitter} onChange={e => setGitter(e.target.checked)} />Gitter</label>
          <span className="flex-1" />
          <button className="chip" onClick={png}>⬇️ PNG</button>
          <button className="chip" disabled={k.w * tw > MAX_SEITE || k.h * th > MAX_SEITE} title={`die Karte als ein Bild in ein neues Projekt (höchstens ${MAX_SEITE}×${MAX_SEITE})`} onClick={alsProjekt}>🖼️ als neues Projekt</button>
        </div>
        <div className="flex gap-3 min-h-0">
          <div className="w-48 shrink-0 flex flex-col gap-2 max-h-[65vh] overflow-y-auto pr-1">
            {gelaende.length > 0 && <>
              <span className="text-xs font-bold text-muted">Gelände (Auto-Tiling)</span>
              <div className="flex flex-wrap gap-1">{gelaende.map(t => kachelKnopf(t.von + 15, `Gelände »${t.name}«: Randkacheln suchen sich je Feld selbst aus`, "gelaende" in pinsel && pinsel.gelaende === t.name, { gelaende: t.name }, t.name))}</div>
            </>}
            <span className="text-xs font-bold text-muted">Kacheln (Bilder)</span>
            <div className="flex flex-wrap gap-1">{p.bilder.map((_, b) => kachelKnopf(b, `Bild ${b + 1}`, "bild" in pinsel && pinsel.bild === b, { bild: b }, String(b + 1)))}</div>
          </div>
          <div className="flex-1 min-w-0 overflow-auto max-h-[65vh] rounded border border-line" style={SCHACH}>
            <canvas ref={ref} className="touch-none" style={{ imageRendering: "pixelated", display: "block", cursor: "crosshair" }}
              onContextMenu={e => e.preventDefault()}
              onPointerDown={e => { const i = feld(e); if (i < 0 || nurLesen) return; e.currentTarget.setPointerCapture(e.pointerId); merke(); zug.current = wz !== "fuellen"; letztes.current = i; anwenden(i, e.button === 2); }}
              onPointerMove={e => { const i = feld(e); if (i !== hover) setHover(i); if (zug.current && i >= 0 && i !== letztes.current) { letztes.current = i; anwenden(i, (e.buttons & 2) !== 0); } }}
              onPointerUp={() => { zug.current = false; }} onPointerLeave={() => setHover(-1)} />
          </div>
        </div>
        <p className="text-xs text-muted">Linke Maustaste setzt, rechte leert. Gelände: Kachel 1 seines Tags hat keinen Nachbarn, Kachel 16 Nachbarn ringsum (oben 1, rechts 2, unten 4, links 8). Die Karte wird mit dem Projekt gespeichert.</p>
      </>}
    </Fenster>
  );
}
