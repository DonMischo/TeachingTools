"use client";
/**
 * Pixel-Studio: Import-Dialog. Liest das Bild in Originalgröße, zeigt es mit Raster, und stellt ein:
 * Raster (Standard bei großen quadratischen Bildern: 4×4), Zielgröße je Bild, Hintergrund freistellen
 * (Klick ins Original wählt die Farbe), Farbanzahl, Palette, Dithering, Tags je Zeile. Die Rechnung steckt
 * in lib/pixel/importieren.ts; hier nur Vorschau und Regler.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { MAX_SEITE, PALETTEN, type Projekt } from "@/lib/pixel/dokument";
import { felder, importBauen, importVorschlag, type ImportErgebnis, type ImportOptionen, type Rgba } from "@/lib/pixel/importieren";
import { Fenster } from "./Dialog";
import { bildCanvas, bildDateiLesen, rgbaCanvas } from "./leinwand";
import { SCHACH, meldung } from "./PixelStudio";

const GROESSEN = [256, 128, 96, 64, 48, 32, 24, 16];
const FARBZAHLEN = [4, 8, 16, 32, 64, 128, 255];

export default function ImportDialog({ datei, projektPalette, passend, schliessen, fertig }: {
  datei: File;
  /** im Editor: die Palette des Projekts als Wahl */
  projektPalette?: string[];
  /** im Editor: die Leinwand — die Bildgröße startet so, dass sie hineinpasst */
  passend?: [number, number];
  schliessen: () => void;
  fertig: (projekt: Projekt, name: string) => void;
}) {
  const [quelle, setQuelle] = useState<Rgba | null>(null);
  const [o, setO] = useState<ImportOptionen | null>(null);
  const [palWahl, setPalWahl] = useState("eigen");
  const [name, setName] = useState(datei.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Import");
  const [erg, setErg] = useState<ImportErgebnis | null>(null);
  const [fehler, setFehler] = useState("");
  const [rechnet, setRechnet] = useState(false);

  const [pw, ph] = passend ?? [0, 0];
  useEffect(() => {
    bildDateiLesen(datei, 4096).then(({ rgba, w, h }) => {
      setQuelle({ d: rgba, w, h });
      const v = importVorschlag(w, h);
      if (pw && ph) {
        const f = Math.min(1, pw / v.zielW, ph / v.zielH);
        v.zielW = Math.max(1, Math.floor(v.zielW * f)); v.zielH = Math.max(1, Math.floor(v.zielH * f));
      }
      setO(v);
    }).catch(e => setFehler(meldung(e)));
  }, [datei, pw, ph]);

  const palette = palWahl === "eigen" ? null : palWahl === "projekt" ? projektPalette ?? null : PALETTEN.find(p => p.id === palWahl)?.farben ?? null;
  useEffect(() => {
    if (!quelle || !o) return;
    setRechnet(true);
    const t = setTimeout(() => {
      try { setErg(importBauen(quelle, { ...o, palette })); setFehler(""); } catch (e) { setFehler(meldung(e)); }
      setRechnet(false);
    }, 150);
    return () => clearTimeout(t);
  }, [quelle, o, palette]);

  if (!quelle || !o) return (
    <Fenster titel="🖼️ Bild importieren" schliessen={schliessen}>
      <p className="text-sm text-muted">{fehler || "Lese das Bild …"}</p>
    </Fenster>
  );

  const fw = Math.floor(quelle.w / o.spalten), fh = Math.floor(quelle.h / o.zeilen);
  /** Zielgröße aus der längeren Seite, Seitenverhältnis des Feldes */
  const ziel = (lang: number, sp = o.spalten, ze = o.zeilen) => {
    const w = Math.floor(quelle.w / sp), h = Math.floor(quelle.h / ze), f = Math.min(lang, MAX_SEITE) / Math.max(w, h);
    return { zielW: Math.max(1, Math.min(MAX_SEITE, Math.round(w * f))), zielH: Math.max(1, Math.min(MAX_SEITE, Math.round(h * f))) };
  };
  const setze = (n: Partial<ImportOptionen>) => setO({ ...o, ...n });
  const raster = (sp: number, ze: number) => {
    sp = Math.max(1, Math.min(16, sp || 1)); ze = Math.max(1, Math.min(16, ze || 1));
    setO({ ...o, spalten: sp, zeilen: ze, ...ziel(Math.min(Math.max(o.zielW, o.zielH), Math.max(Math.floor(quelle.w / sp), Math.floor(quelle.h / ze))), sp, ze) });
  };
  const lang = Math.max(o.zielW, o.zielH);
  const zahl = (wert: number, setzen: (v: number) => void, min: number, max: number) => (
    <input type="number" className="input w-16 py-0.5" min={min} max={max} value={wert} onChange={e => setzen(Math.max(min, Math.min(max, Math.round(+e.target.value) || min)))} />
  );
  const regler = (label: string, wert: number, setzen: (v: number) => void, min: number, max: number, titel?: string) => (
    <label className="flex items-center gap-2 text-sm" title={titel}>{label}
      <input type="range" min={min} max={max} value={wert} className="flex-1 min-w-24" onChange={e => setzen(+e.target.value)} />
      <span className="w-8 text-right text-xs">{wert}</span></label>
  );

  return (
    <Fenster titel="🖼️ Bild importieren" schliessen={schliessen} breite="max-w-5xl">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <div className="text-xs text-muted">Original {quelle.w}×{quelle.h} · Feld {fw}×{fh}{o.hg !== "aus" ? " · Klick wählt die Hintergrundfarbe" : ""}</div>
          <Original quelle={quelle} spalten={o.spalten} zeilen={o.zeilen}
            waehle={c => setze({ hgFarbe: c, hg: o.hg === "aus" || o.hg === "hell" ? "rand" : o.hg })} />
          <div className="text-xs text-muted flex items-center gap-2">
            Ergebnis {rechnet && <span>· rechnet …</span>}
            {erg && <span>· {erg.projekt.bilder.length} {erg.projekt.bilder.length === 1 ? "Bild" : "Bilder"} · {erg.projekt.palette.length} Farben · {erg.projekt.breite}×{erg.projekt.hoehe}{erg.leer ? ` · ${erg.leer} leere Felder weggelassen` : ""}</span>}
          </div>
          {erg && <Ergebnis erg={erg} spalten={o.spalten} />}
        </div>

        <div className="flex flex-col gap-3 text-sm">
          <label className="flex flex-col gap-1">Name
            <input className="input" value={name} maxLength={80} onChange={e => setName(e.target.value)} /></label>

          <fieldset className="flex flex-col gap-2 border-t border-line pt-2">
            <legend className="font-semibold">🔲 Raster und Größe</legend>
            <div className="flex flex-wrap items-center gap-2">
              Spalten {zahl(o.spalten, v => raster(v, o.zeilen), 1, 16)} Zeilen {zahl(o.zeilen, v => raster(o.spalten, v), 1, 16)}
              <button className="chip" onClick={() => raster(1, 1)}>1 Bild</button>
              <button className={`chip ${o.spalten === 4 && o.zeilen === 4 ? "chip-on" : ""}`} onClick={() => raster(4, 4)}>4×4-Sheet</button>
            </div>
            <div className="flex flex-wrap items-center gap-1">Bildgröße
              {fw <= MAX_SEITE && fh <= MAX_SEITE && <button className={`chip ${o.zielW === fw && o.zielH === fh ? "chip-on" : ""}`} onClick={() => setze(ziel(Math.max(fw, fh)))}>Original</button>}
              {GROESSEN.filter(g => g < Math.max(fw, fh)).map(g => <button key={g} className={`chip ${lang === g ? "chip-on" : ""}`} onClick={() => setze(ziel(g))}>{g}</button>)}
              <span className="flex items-center gap-1 ml-1">{zahl(o.zielW, v => setze({ zielW: v }), 1, MAX_SEITE)}×{zahl(o.zielH, v => setze({ zielH: v }), 1, MAX_SEITE)}</span>
            </div>
            <label className="flex items-center gap-2">Verkleinern
              <select className="input py-0.5" value={o.skalierung} onChange={e => setze({ skalierung: e.target.value as ImportOptionen["skalierung"] })}>
                <option value="mittel">Mittelwert (glatt, für KI-Bilder und Fotos)</option>
                <option value="naechster">Nächster Pixel (hart, für echte Pixelgrafik)</option>
              </select></label>
          </fieldset>

          <fieldset className="flex flex-col gap-2 border-t border-line pt-2">
            <legend className="font-semibold">✂️ Hintergrund freistellen</legend>
            <select className="input py-0.5" value={o.hg} onChange={e => setze({ hg: e.target.value as ImportOptionen["hg"] })}>
              <option value="aus">nicht freistellen</option>
              <option value="rand">Randfarbe vom Rand her entfernen</option>
              <option value="hell">helles Weiß/Grau vom Rand her (Lichter innen bleiben)</option>
              <option value="farbe">eine Farbe überall entfernen (auch Löcher)</option>
            </select>
            {(o.hg === "rand" || o.hg === "farbe") && <div className="flex items-center gap-2">
              Farbe <span className="w-6 h-6 rounded border border-line inline-block" style={o.hgFarbe ? { background: `rgb(${o.hgFarbe.join(",")})` } : SCHACH} />
              <span className="text-xs text-muted">{o.hgFarbe ? "gewählt" : o.jeFeld && o.spalten * o.zeilen > 1 ? "häufigste Randfarbe je Feld" : "häufigste Randfarbe"}</span>
              {o.hgFarbe && <button className="chip" onClick={() => setze({ hgFarbe: null })}>automatisch</button>}
            </div>}
            {(o.hg === "rand" || o.hg === "farbe") && regler("Toleranz", o.toleranz, v => setze({ toleranz: v }), 0, 160, "wie stark eine Farbe von der Hintergrundfarbe abweichen darf")}
            {o.hg === "hell" && regler("ab Helligkeit", o.hell, v => setze({ hell: v }), 150, 252, "Pixel mindestens so hell (und kaum farbig) gelten als Hintergrund")}
            {o.hg !== "aus" && regler("Saum", o.saum, v => setze({ saum: v }), 0, 3, "so viele Pixel heller Rand (Kantenglättung) werden an der Figur noch entfernt")}
            {o.hg !== "aus" && o.hg !== "farbe" && o.spalten * o.zeilen > 1 && <label className="flex items-center gap-1"><input type="checkbox" checked={o.jeFeld} onChange={e => setze({ jeFeld: e.target.checked })} /> je Feld vom Feldrand her</label>}
            {o.hg !== "aus" && o.hg !== "farbe" && <>
              {o.jeFeld && o.spalten * o.zeilen > 1 && <label className="flex items-center gap-1" title="Hintergrund, den Flügel oder Beine nur in einem Bild einschließen: ist die Stelle im Bild davor oder danach (gleiche Zeile) offen, fällt sie auch hier weg. Augen und Lichter bleiben, weil sie in jedem Bild in der Figur liegen.">
                <input type="checkbox" checked={o.lochFolge} onChange={e => setze({ lochFolge: e.target.checked })} /> eingeschlossene Flächen über die Folge</label>}
              {regler("Löcher ab", o.lochGroesse, v => setze({ lochGroesse: v }), 0, 400, "eingeschlossene Flächen in Hintergrundfarbe ab so vielen Pixeln (im Original) entfernen; 0 = aus. Klein lassen schützt Augen und Lichter.")}
            </>}
            {regler("Deckkraft-Schwelle", o.alphaSchwelle, v => setze({ alphaSchwelle: v }), 1, 255, "halbdurchsichtige Pixel darunter werden durchsichtig, darüber deckend")}
          </fieldset>

          <fieldset className="flex flex-col gap-2 border-t border-line pt-2">
            <legend className="font-semibold">🎨 Farben</legend>
            <div className="flex flex-wrap items-center gap-1">
              {palette && o.dither === "floyd" ? <span className="text-xs text-muted">Mit Dithering wird direkt auf die Palette gerastert.</span> : <>
                höchstens {zahl(o.farben, v => setze({ farben: v }), 2, 255)}
                {FARBZAHLEN.map(n => <button key={n} className={`chip ${o.farben === n ? "chip-on" : ""}`} onClick={() => setze({ farben: n })}>{n}</button>)}
              </>}
            </div>
            <label className="flex items-center gap-2">Palette
              <select className="input py-0.5 flex-1" value={palWahl} onChange={e => setPalWahl(e.target.value)}>
                <option value="eigen">eigene Farben aus dem Bild</option>
                {projektPalette && <option value="projekt">Palette des Projekts ({projektPalette.length})</option>}
                {PALETTEN.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></label>
            {palette && o.dither === "aus" && <p className="text-xs text-muted">Erst auf {o.farben} Farben reduziert, dann jede auf die ähnlichste der Palette.</p>}
            <label className="flex items-center gap-2">Dithering
              <select className="input py-0.5" value={o.dither} onChange={e => setze({ dither: e.target.value as ImportOptionen["dither"] })}>
                <option value="aus">aus (klare Flächen)</option>
                <option value="floyd">Floyd-Steinberg (Verläufe)</option>
              </select></label>
          </fieldset>

          {o.spalten * o.zeilen > 1 && (
            <fieldset className="flex flex-col gap-2 border-t border-line pt-2">
              <legend className="font-semibold">🎞️ Animation</legend>
              {o.zeilen > 1 && <label className="flex flex-col gap-1">Tags je Zeile (mit Komma)
                <input className="input" value={o.tags.slice(0, o.zeilen).join(", ")} onChange={e => setze({ tags: e.target.value.split(",").map(t => t.trim()) })} /></label>}
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1"><input type="checkbox" checked={o.leereWeg} onChange={e => setze({ leereWeg: e.target.checked })} /> leere Felder weglassen</label>
                <label className="flex items-center gap-1">Dauer {zahl(o.dauer, v => setze({ dauer: v }), 20, 2000)} ms</label>
              </div>
            </fieldset>
          )}
        </div>
      </div>
      {fehler && <p className="text-bad text-sm">{fehler}</p>}
      <div className="flex justify-end gap-2">
        <button className="btn-secondary" onClick={schliessen}>Abbrechen</button>
        <button data-ok className="btn-primary" disabled={!erg || rechnet} onClick={() => erg && fertig(erg.projekt, name.trim() || "Import")}>Importieren</button>
      </div>
    </Fenster>
  );
}

/** Original mit Rasterlinien; Klick meldet die Farbe darunter */
function Original({ quelle, spalten, zeilen, waehle }: { quelle: Rgba; spalten: number; zeilen: number; waehle: (c: [number, number, number]) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bild = useMemo(() => rgbaCanvas(quelle.d as Uint8ClampedArray, quelle.w, quelle.h), [quelle]);
  const f = Math.min(1, 440 / Math.max(quelle.w, quelle.h)) * (quelle.w < 110 && quelle.h < 110 ? Math.floor(220 / Math.max(quelle.w, quelle.h)) : 1);
  const w = Math.max(1, Math.round(quelle.w * f)), h = Math.max(1, Math.round(quelle.h * f));
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    c.width = w; c.height = h;
    ctx.imageSmoothingEnabled = f < 1;
    ctx.drawImage(bild, 0, 0, w, h);
    ctx.strokeStyle = "rgba(59,93,201,0.85)"; ctx.lineWidth = 1; ctx.beginPath();
    for (const r of felder(quelle.w, quelle.h, spalten, zeilen)) ctx.rect(Math.round(r.x * f) + 0.5, Math.round(r.y * f) + 0.5, Math.round(r.w * f) - 1, Math.round(r.h * f) - 1);
    ctx.stroke();
  }, [bild, w, h, f, quelle, spalten, zeilen]);
  return (
    <div className="rounded-lg p-1 flex justify-center" style={SCHACH}>
      <canvas ref={ref} className="max-w-full cursor-crosshair" style={{ imageRendering: f >= 1 ? "pixelated" : "auto" }} onClick={e => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = Math.min(quelle.w - 1, Math.floor((e.clientX - r.left) / r.width * quelle.w)), y = Math.min(quelle.h - 1, Math.floor((e.clientY - r.top) / r.height * quelle.h));
        const o = (y * quelle.w + x) * 4;
        waehle([quelle.d[o], quelle.d[o + 1], quelle.d[o + 2]]);
      }} />
    </div>
  );
}

/** alle Bilder als Sheet (so viele Spalten wie das Raster) und darunter die Animation */
function Ergebnis({ erg, spalten }: { erg: ImportErgebnis; spalten: number }) {
  const sheet = useRef<HTMLCanvasElement>(null), anim = useRef<HTMLCanvasElement>(null);
  const p = erg.projekt, n = p.bilder.length, sp = Math.min(spalten, n), ze = Math.ceil(n / sp);
  const s = Math.max(1, Math.floor(440 / Math.max(p.breite * sp, p.hoehe * ze)));
  const f = Math.min(1, 440 / Math.max(p.breite * sp, p.hoehe * ze));
  const [tag, setTag] = useState(-1);
  const [k, setK] = useState(0);
  useEffect(() => {
    const c = sheet.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    c.width = Math.max(1, Math.round(p.breite * sp * s * f)); c.height = Math.max(1, Math.round(p.hoehe * ze * s * f));
    ctx.imageSmoothingEnabled = false;
    const bw = p.breite * s * f, bh = p.hoehe * s * f;
    for (let i = 0; i < n; i++) ctx.drawImage(bildCanvas(p, i), (i % sp) * bw, Math.floor(i / sp) * bh, bw, bh);
  }, [p, n, sp, ze, s, f]);
  const t = p.tags[tag];
  const von = t ? t.von : 0, bis = t ? t.bis : n - 1;
  useEffect(() => {
    const z = setTimeout(() => setK(x => (x < von || x >= bis ? von : x + 1)), p.bilder[0]?.dauer ?? 120);
    return () => clearTimeout(z);
  }, [k, von, bis, p]);
  useEffect(() => {
    const c = anim.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const a = Math.max(1, Math.floor(128 / Math.max(p.breite, p.hoehe))), b = Math.min(1, 128 / Math.max(p.breite, p.hoehe));
    c.width = Math.round(p.breite * a * b); c.height = Math.round(p.hoehe * a * b);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bildCanvas(p, Math.min(Math.max(k, von), bis)), 0, 0, c.width, c.height);
  }, [p, k, von, bis]);
  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-lg p-1 flex justify-center" style={SCHACH}><canvas ref={sheet} className="max-w-full" style={{ imageRendering: "pixelated" }} /></div>
      {n > 1 && <div className="flex items-center gap-2">
        <div className="rounded-lg p-1" style={SCHACH}><canvas ref={anim} style={{ imageRendering: "pixelated" }} /></div>
        {p.tags.length > 0 && <select className="input py-0.5 text-sm" value={tag} onChange={e => { setTag(+e.target.value); setK(0); }}>
          <option value={-1}>alle Bilder</option>
          {p.tags.map((x, i) => <option key={i} value={i}>{x.name}</option>)}
        </select>}
      </div>}
    </div>
  );
}
