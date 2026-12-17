"use client";
/** Kleine Teile, die mehrere Blätter brauchen: Digitalanzeige, Vorlesen, Zeit-Stepper, Tagesteil-Karte. */
import type { ReactNode } from "react";
import { ampm, norm, stunde12, stundeVon, minuteVon, teilVon, type Anzeige } from "@/lib/uhrzeit/zeit";
import { MIT_FENSTER, imFenster } from "@/lib/uhrzeit/aktivitaeten";

const zwei = (n: number) => String(n).padStart(2, "0");

/** Große Digitalzeit; bei 12 Stunden mit AM/PM-Marke (AM gelb = Vormittag, PM dunkelblau = Nachmittag). */
export function Digital({ minuten, anzeige, klein = false }: { minuten: number; anzeige: Anzeige; klein?: boolean }) {
  const t = norm(minuten);
  const h = anzeige === "12" ? stunde12(t) : stundeVon(t);
  const am = ampm(t) === "AM";
  return (
    <div className="inline-flex items-end gap-2" aria-label={`Digitalzeit ${anzeige === "12" ? `${h}:${zwei(minuteVon(t))} ${ampm(t)}` : `${zwei(h)}:${zwei(minuteVon(t))}`}`}>
      <span className={`font-mono font-black tabular-nums leading-none ${klein ? "text-3xl" : "text-6xl sm:text-7xl"}`}>
        <span style={{ color: "#dc2626" }}>{anzeige === "12" ? h : zwei(h)}</span>
        <span className="text-muted">:</span>
        <span style={{ color: "#2563eb" }}>{zwei(minuteVon(t))}</span>
      </span>
      {anzeige === "12" && (
        <span className={`rounded-lg px-2 py-0.5 font-black ${klein ? "text-sm" : "text-xl"}`}
          style={{ background: am ? "#fde68a" : "#1e3a8a", color: am ? "#78350f" : "#e0e7ff" }}>
          {am ? "☀️ AM" : "🌙 PM"}
        </span>
      )}
    </div>
  );
}

/** Liest einen Satz mit der Sprachausgabe des Browsers vor (wenn es sie gibt). */
export function vorlesen(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  u.rate = 0.85;
  window.speechSynthesis.speak(u);
}

export function VorlesenKnopf({ text, label = "Vorlesen" }: { text: string; label?: string }) {
  return (
    <button type="button" className="btn-secondary !px-3" aria-label={`${label}: ${text}`} onClick={() => vorlesen(text)}>
      🔊
    </button>
  );
}

/** Zwei große Knöpfe ▲ ▼ mit der Zahl dazwischen – ohne Ziehen bedienbar. */
export function Stepper({ titel, wert, farbe, hoch, runter }: {
  titel: string; wert: string; farbe: string; hoch: () => void; runter: () => void;
}) {
  const knopf = "btn-secondary !px-4 !py-3 text-xl font-black leading-none";
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-xs font-bold" style={{ color: farbe }}>{titel}</span>
      <button type="button" className={knopf} onClick={hoch} aria-label={`${titel} mehr`}>▲</button>
      <span className="font-mono font-black text-2xl tabular-nums" style={{ color: farbe }}>{wert}</span>
      <button type="button" className={knopf} onClick={runter} aria-label={`${titel} weniger`}>▼</button>
    </div>
  );
}

/** Der Teil des Tages mit Symbol und den Dingen, die man dann üblicherweise tut. */
export function TagesteilKarte({ minuten, kinder }: { minuten: number; kinder?: ReactNode }) {
  const t = teilVon(minuten);
  const typisch = MIT_FENSTER.filter(a => imFenster(a, norm(minuten), 30));
  return (
    <div className="card p-3 flex items-center gap-3" style={{ background: `linear-gradient(135deg, ${t.oben}55, ${t.unten}55)` }}>
      <span className="text-5xl" aria-hidden>{t.icon}</span>
      <div className="flex flex-col gap-1 min-w-0">
        <span className="text-xs text-muted">Es ist</span>
        <span className="text-2xl font-black">{t.name}</span>
        {typisch.length > 0 && (
          <span className="flex flex-wrap gap-1 text-xl" aria-label={`Typisch: ${typisch.map(a => a.name).join(", ")}`}>
            {typisch.slice(0, 6).map(a => <span key={a.id} title={a.name}>{a.icon}</span>)}
          </span>
        )}
        {kinder}
      </div>
    </div>
  );
}

/** Umschalter in Chip-Form mit Beschriftung davor. */
export function Wahl<T extends string>({ titel, wert, setze, optionen }: {
  titel: string; wert: T; setze: (t: T) => void; optionen: readonly { id: T; label: ReactNode; titel?: string }[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={titel}>
      <span className="text-xs text-muted mr-1">{titel}</span>
      {optionen.map(o => (
        <button key={o.id} type="button" title={o.titel} aria-pressed={wert === o.id}
          className={`chip ${wert === o.id ? "chip-on" : ""}`} onClick={() => setze(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

/** Zeitscheibe wie der Time Timer: Die rote Fläche schrumpft, bis die Zeit um ist. `anteil` 1 = voll, 0 = vorbei. */
export function Sanduhr({ anteil, farbe = "#dc2626", label }: { anteil: number; farbe?: string; label: string }) {
  const f = Math.max(0, Math.min(0.9999, anteil));
  const w = f * 2 * Math.PI;
  const x = 40 * Math.sin(w), y = -40 * Math.cos(w);
  return (
    <svg viewBox="-46 -46 92 92" className="w-24 h-24" role="img" aria-label={label}>
      <circle r={43} style={{ fill: "#f8fafc", stroke: "#334155", strokeWidth: 3 }} />
      {f > 0.001 && <path d={`M0 0 L0 -40 A40 40 0 ${f > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`} style={{ fill: farbe }} />}
      <circle r={3} style={{ fill: "#334155" }} />
    </svg>
  );
}
