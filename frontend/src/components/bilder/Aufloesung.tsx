"use client";
/**
 * Blatt »Auflösung & Farbtiefe«: dasselbe Bild mit weniger Pixeln und weniger Bit je Pixel,
 * daneben der Speicherbedarf mit Rechenweg, eine Größentabelle zum Anklicken und eine Rechenaufgabe.
 * (MBI Kl. 5/6: den Zusammenhang zwischen Auflösung, Farbtiefe und Speicherbedarf erklären)
 */
import { useMemo, useState } from "react";
import { useGemerkt } from "@/hooks/useGemerkt";
import { FARBTIEFEN, farbtiefe, formatBytes, palette, rgbHex, skalieren, speicherBytes, type Farbtiefe } from "@/lib/bilder/raster";
import { useSimMelden } from "@/hooks/useSimStand";
import { BildWahl, Nachweis, RasterBild, useBild, type BildId } from "./bildLaden";

const AUFLOESUNGEN = [8, 16, 32, 64, 128, 256, 512];
const de = (n: number) => n.toLocaleString("de-DE");

export default function Aufloesung() {
  const [{ bildId, a, bit, rastern }, setWahl] = useGemerkt<{ bildId: BildId; a: number; bit: Farbtiefe; rastern: boolean }>(
    "hp_bilder_aufloesung", { bildId: "zeichnung", a: 64, bit: 24, rastern: false });
  const setBildId = (x: BildId) => setWahl(w => ({ ...w, bildId: x }));
  const setA = (x: number) => setWahl(w => ({ ...w, a: x }));
  const setBit = (x: Farbtiefe) => setWahl(w => ({ ...w, bit: x }));
  const setRastern = (x: boolean) => setWahl(w => ({ ...w, rastern: x }));
  const quelle = useBild(bildId);
  const bild = useMemo(() => quelle ? farbtiefe(skalieren(quelle, a, a), bit, rastern).bild : null, [quelle, a, bit, rastern]);
  const bytes = speicherBytes(a, a, bit);
  const pal = palette(bit);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-5 items-start">
        <div className="card p-4 flex flex-col gap-3">
          <BildWahl wert={bildId} setze={setBildId} />
          <RasterBild r={bild} groesse={400} aria-label={`Bild mit ${a} × ${a} Pixeln und ${bit} Bit`} />
          <Nachweis id={bildId} />
        </div>

        <div className="flex flex-col gap-4">
          <div className="card p-4 flex flex-col gap-3">
            <div className="text-xs uppercase tracking-widest text-muted">📐 Auflösung — wie viele Pixel?</div>
            <div className="flex flex-wrap gap-2">
              {AUFLOESUNGEN.map(x => <button key={x} onClick={() => setA(x)} className={`chip ${a === x ? "chip-on" : ""}`}>{x} × {x}</button>)}
            </div>
            <p className="text-sm text-muted">Wenige Pixel = große Klötzchen. Jedes Pixel kann nur <b>eine</b> Farbe haben — Feinheiten verschwinden.</p>
          </div>

          <div className="card p-4 flex flex-col gap-3">
            <div className="text-xs uppercase tracking-widest text-muted">🎨 Farbtiefe — wie viele Bit je Pixel?</div>
            <div className="flex flex-wrap gap-2">
              {FARBTIEFEN.map(f => (
                <button key={f.bit} onClick={() => setBit(f.bit)} className={`chip ${bit === f.bit ? "chip-on" : ""}`} title={f.erklaerung}>
                  {f.name} · {f.farben}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted">{FARBTIEFEN.find(f => f.bit === bit)!.erklaerung}. Mit n Bit gibt es 2<sup>n</sup> Farben.</p>
            {pal && pal.length <= 16 && (
              <div className="flex flex-wrap gap-1">
                {pal.map((c, i) => (
                  <span key={i} className="flex flex-col items-center text-[10px] font-mono text-muted">
                    <span className="w-7 h-7 rounded border border-line" style={{ background: rgbHex(c) }} />
                    {i.toString(2).padStart(bit, "0")}
                  </span>
                ))}
              </div>
            )}
            {pal && pal.length > 16 && (
              <div className="grid gap-px" style={{ gridTemplateColumns: "repeat(32, 10px)" }} aria-label="256 Farben">
                {pal.map((c, i) => <span key={i} className="w-[10px] h-[10px]" style={{ background: rgbHex(c) }} title={`${i.toString(2).padStart(8, "0")} = ${rgbHex(c)}`} />)}
              </div>
            )}
            {bit < 24 && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={rastern} onChange={e => setRastern(e.target.checked)} />
                Rastern: Punktmuster täuschen Zwischentöne vor (wie Zeitungsdruck)
              </label>
            )}
          </div>

          <div className="card p-4 flex flex-col gap-2">
            <div className="text-xs uppercase tracking-widest text-muted">💾 Speicherbedarf (ohne Packen)</div>
            <div className="font-mono text-sm leading-relaxed">
              {a} × {a} Pixel = {de(a * a)} Pixel<br />
              {de(a * a)} Pixel × {bit} Bit = {de(a * a * bit)} Bit<br />
              {de(a * a * bit)} Bit ÷ 8 = <b className="text-accent">{de(bytes)} Byte</b> {bytes >= 1024 && <>≈ {formatBytes(bytes)}</>}
            </div>
            <SpeicherLeiste bytes={bytes} />
            <p className="text-xs text-muted">
              Zum Vergleich: Eine Seite Text hat etwa 2 000 Zeichen = 2 000 Byte. Dieses Bild braucht so viel Platz wie
              {" "}{bytes / 2000 < 1 ? "weniger als eine Seite" : `${de(Math.round(bytes / 2000))} Seiten`} Text. 1 KB = 1 024 Byte.
            </p>
          </div>
        </div>
      </div>

      <GroessenTabelle a={a} bit={bit} setze={(x, b) => { setA(x); setBit(b); }} />
      <Rechenaufgabe />
    </div>
  );
}

/**
 * Leiste mit Zehnerstufen (logarithmisch): Linear wäre alles unter 128 × 128 ein Strich am linken Rand,
 * so rückt jede Stufe Auflösung (× 4) und jede Stufe Farbtiefe sichtbar weiter.
 */
const LEISTE_MIN = speicherBytes(8, 8, 1), LEISTE_MAX = speicherBytes(512, 512, 24);
const MARKEN: [number, string][] = [[10, "10 B"], [100, "100 B"], [1000, "1 KB"], [10000, "10 KB"], [100000, "100 KB"]];
const lage = (n: number) => (100 * Math.log(n / LEISTE_MIN)) / Math.log(LEISTE_MAX / LEISTE_MIN);

function SpeicherLeiste({ bytes }: { bytes: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="h-3 rounded-full bg-surface-hover overflow-hidden relative" role="meter" aria-valuenow={bytes} aria-valuemin={LEISTE_MIN} aria-valuemax={LEISTE_MAX}
        aria-label="Speicherbedarf" title="Jeder Strich ist zehnmal so viel wie der davor">
        <div className="h-full bg-accent" style={{ width: `${Math.max(1.5, lage(bytes))}%` }} />
        {MARKEN.map(([n]) => <span key={n} className="absolute top-0 bottom-0 w-px bg-fg/30" style={{ left: `${lage(n)}%` }} />)}
      </div>
      <div className="relative h-4 text-[10px] text-muted font-mono">
        {MARKEN.map(([n, t]) => <span key={n} className="absolute -translate-x-1/2" style={{ left: `${lage(n)}%` }}>{t}</span>)}
        <span className="absolute right-0">768 KB</span>
      </div>
      <p className="text-[11px] text-muted">Von Strich zu Strich: zehnmal so viel Speicher.</p>
    </div>
  );
}

function GroessenTabelle({ a, bit, setze }: { a: number; bit: Farbtiefe; setze: (a: number, b: Farbtiefe) => void }) {
  return (
    <div className="card p-4 flex flex-col gap-2 overflow-x-auto">
      <div className="text-xs uppercase tracking-widest text-muted">📊 Alle Kombinationen — klick ein Feld an</div>
      <table className="text-sm font-mono border-collapse">
        <thead>
          <tr><th className="text-left p-1.5 text-muted font-normal">Pixel ↓ · Bit →</th>
            {FARBTIEFEN.map(f => <th key={f.bit} className="p-1.5 text-right">{f.bit} Bit</th>)}</tr>
        </thead>
        <tbody>
          {AUFLOESUNGEN.map(x => (
            <tr key={x} className="border-t border-line">
              <td className="p-1.5 text-muted">{x} × {x}</td>
              {FARBTIEFEN.map(f => (
                <td key={f.bit} className="p-0.5 text-right">
                  <button onClick={() => setze(x, f.bit)}
                    className={`w-full text-right px-1.5 py-1 rounded ${a === x && bit === f.bit ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>
                    {formatBytes(speicherBytes(x, x, f.bit))}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-muted">
        💡 Doppelte Breite <i>und</i> doppelte Höhe = <b>4-mal</b> so viele Pixel = 4-mal so viel Speicher. Doppelt so viele Bit je Pixel = doppelt so viel Speicher.
      </p>
    </div>
  );
}

const AUFGABE_SEITEN = [4, 8, 10, 16, 20, 32, 50, 64, 100];
const neueAufgabe = () => ({
  w: AUFGABE_SEITEN[Math.floor(Math.random() * AUFGABE_SEITEN.length)],
  h: AUFGABE_SEITEN[Math.floor(Math.random() * AUFGABE_SEITEN.length)],
  bit: ([1, 2, 4, 8, 24] as const)[Math.floor(Math.random() * 5)],
});

function Rechenaufgabe() {
  const melden = useSimMelden();
  const [aufgabe, setAufgabe] = useState(neueAufgabe);
  const [eingabe, setEingabe] = useState("");
  const [ergebnis, setErgebnis] = useState<null | boolean>(null);
  const soll = speicherBytes(aufgabe.w, aufgabe.h, aufgabe.bit);
  const pruefen = () => {
    const ok = Number(eingabe.replace(/[.\s]/g, "").replace(",", ".")) === soll;
    setErgebnis(ok);
    melden.geloest("speicher", ok, `Speicher ${aufgabe.w} × ${aufgabe.h}, ${aufgabe.bit} Bit: ${eingabe} Byte ${ok ? "✓" : `✗ (richtig: ${soll})`}`);
  };
  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="text-xs uppercase tracking-widest text-muted">✍️ Rechne selbst</div>
      <p>
        Ein Bild ist <b>{aufgabe.w} Pixel breit</b> und <b>{aufgabe.h} Pixel hoch</b>, jedes Pixel hat <b>{aufgabe.bit} Bit</b>.
        Wie viele Byte braucht es (ohne Packen)?
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input className="input w-40" inputMode="numeric" value={eingabe} aria-label="Byte"
          onChange={e => { setEingabe(e.target.value); setErgebnis(null); }} onKeyDown={e => e.key === "Enter" && pruefen()} />
        <span>Byte</span>
        <button className="btn-primary" onClick={pruefen} disabled={!eingabe}>Prüfen</button>
        <button className="btn-secondary" onClick={() => { setAufgabe(neueAufgabe()); setEingabe(""); setErgebnis(null); }}>Neue Aufgabe</button>
      </div>
      {ergebnis !== null && (
        <div className={`rounded-xl border px-3 py-2 text-sm ${ergebnis ? "border-ok bg-ok/10" : "border-bad bg-bad/10"}`}>
          {ergebnis ? "✅ Richtig!" : "❌ Noch nicht."} Rechenweg: {aufgabe.w} · {aufgabe.h} = {de(aufgabe.w * aufgabe.h)} Pixel;
          · {aufgabe.bit} Bit = {de(aufgabe.w * aufgabe.h * aufgabe.bit)} Bit; ÷ 8 = <b>{de(soll)} Byte</b>
          {(aufgabe.w * aufgabe.h * aufgabe.bit) % 8 !== 0 && " (aufgerundet, denn halbe Byte gibt es nicht)"}
        </div>
      )}
    </div>
  );
}
