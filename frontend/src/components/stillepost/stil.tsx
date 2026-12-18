"use client";
/** Aussehen von »Stille Post 3000«: Funk und Radio. Eigene Farben nur hier (Klassen `sp3-`) und per inline `style`. */
import type { CSSProperties } from "react";
import { kanalVon } from "@/lib/stillepost/kanaele";

export function SpStil() {
  return (
    <style>{`
      .sp3-buehne { position: relative; overflow: hidden; border-radius: 1rem; }
      .sp3-wellen { position: absolute; inset: 0; width: 100%; height: 100%; opacity: .18; pointer-events: none; }
      .sp3-wellen path { stroke-dasharray: 14 10; animation: sp3-fliess 6s linear infinite; }
      .sp3-wellen path:nth-child(2) { animation-duration: 9s; animation-direction: reverse; }
      @keyframes sp3-fliess { to { stroke-dashoffset: -96; } }
      .sp3-badge { display: inline-flex; align-items: center; gap: .35rem; padding: .15rem .65rem; border-radius: 999px;
        font-size: .8rem; font-weight: 800; border: 2px solid var(--k, currentColor);
        background: color-mix(in srgb, var(--k, currentColor) 20%, transparent); }
      .sp3-kanal { border-left: 6px solid var(--k, currentColor); }
      .sp3-leitung { margin-left: 1.4rem; height: 1.6rem; border-left: 4px dotted var(--k, currentColor); position: relative; }
      .sp3-leitung::after { content: ""; position: absolute; left: -7px; top: 0; width: 10px; height: 10px; border-radius: 50%;
        background: var(--k, currentColor); animation: sp3-lauf 1.6s ease-in-out infinite; }
      @keyframes sp3-lauf { 0% { top: 0; opacity: 1; } 100% { top: calc(100% - 10px); opacity: .2; } }
      .sp3-puls { display: inline-block; width: .7rem; height: .7rem; border-radius: 50%; background: var(--k, currentColor);
        box-shadow: 0 0 0 0 var(--k, currentColor); animation: sp3-puls 1.8s ease-out infinite; }
      @keyframes sp3-puls { 70% { box-shadow: 0 0 0 .8rem transparent; } 100% { box-shadow: 0 0 0 0 transparent; } }
      .sp3-blitzleiste { height: 6px; border-radius: 3px; background: var(--k, currentColor); transform-origin: left;
        animation: sp3-leer 4s linear forwards; }
      @keyframes sp3-leer { from { transform: scaleX(1); } to { transform: scaleX(0); } }
      .sp3-zettel { background: #fff; color: #111827; }
      @media (prefers-reduced-motion: reduce) {
        .sp3-wellen path, .sp3-leitung::after, .sp3-puls, .sp3-blitzleiste { animation: none; }
        .sp3-leitung::after { display: none; }
      }
    `}</style>
  );
}

/** Zwei dünne Funkwellen als Schmuck hinter einer Karte. */
export function Wellen() {
  return (
    <svg className="sp3-wellen text-accent" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 40 Q 25 5 50 40 T 100 40 T 150 40 T 200 40 T 250 40 T 300 40 T 350 40 T 400 40" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M0 50 Q 30 85 60 50 T 120 50 T 180 50 T 240 50 T 300 50 T 360 50 T 420 50" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export const farbe = (akzent: string): CSSProperties => ({ ["--k" as string]: akzent });

/** Marke eines Kanals; »start« ist der Startsatz. */
export function KanalMarke({ id }: { id: string }) {
  if (id === "start") return <span className="sp3-badge" style={farbe("#94a3b8")}>📝 Startsatz</span>;
  const k = kanalVon(id);
  if (!k) return null;
  return <span className="sp3-badge" style={farbe(k.akzent)}>{k.icon} {k.name}</span>;
}

/** Ein Eintrag, so wie er aussieht: Text, Emojis oder Zeichnung. */
export function Anzeige({ art, inhalt, entfernt }: { art: string; inhalt: string | null; entfernt?: boolean }) {
  if (entfernt || inhalt === null) return <p className="text-sm font-bold text-muted">🧹 entfernt</p>;
  if (art === "bild") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={inhalt} alt="Zeichnung" className="sp3-zettel rounded-lg border border-line max-w-full" width={320} height={240} />;
  }
  if (art === "emoji") return <p className="text-4xl leading-tight break-words" aria-label="Emojis">{inhalt}</p>;
  return <p className="text-lg font-bold break-words">{inhalt}</p>;
}
