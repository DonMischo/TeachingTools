/** Aussehen von »SATT«: immer Papier und drei Druckfarben, in jedem Theme. Eigene Farben nur hier (Klassen `st-`) und in lib/satt/druck.ts. */
import { TINTE } from "@/lib/satt/druck";
import type { Stufe } from "@/lib/satt/live";

export const FARBE: Record<Stufe, string> = { 1: TINTE.gruen, 2: TINTE.schwarz, 3: TINTE.rot };
/** Dunklere Fassungen für Schrift auf Papier (Kontrast mindestens 4,5). */
export const SCHRIFT: Record<Stufe, string> = { 1: "#17605e", 2: TINTE.schwarz, 3: "#a8321c" };

export function StStil() {
  return (
    <style>{`
      .st-papier { background: ${TINTE.papier}; color: ${TINTE.schwarz}; color-scheme: light; }
      .st-voll { position: fixed; inset: 0; z-index: 90; overflow-x: hidden; overflow-y: auto; }
      .st-holz { font-family: "Rockwell Extra Bold", "Arial Black", "Roboto", system-ui, sans-serif; font-weight: 900; letter-spacing: -.02em; line-height: .95; }
      .st-druck { filter: url(#st-rau); }
      .st-leise { color: #54605a; }
      .st-block { position: relative; border: 3px solid var(--f, ${TINTE.schwarz}); color: var(--f, ${TINTE.schwarz}); background: transparent; border-radius: 14px 5px 16px 4px / 5px 14px 4px 15px; padding: .6rem .8rem; font-weight: 800; text-align: left; cursor: pointer; transition: transform .08s; }
      .st-block:nth-child(even) { border-radius: 5px 15px 4px 13px / 14px 4px 15px 5px; }
      .st-block:hover:not(:disabled) { background: color-mix(in srgb, var(--f, ${TINTE.schwarz}) 10%, transparent); }
      .st-block:active:not(:disabled) { transform: translateY(2px) scale(.99); }
      .st-block:focus-visible { outline: 3px solid ${TINTE.rot}; outline-offset: 3px; }
      .st-block[aria-pressed="true"], .st-block[data-voll="true"] { background: var(--f, ${TINTE.schwarz}); color: ${TINTE.papier}; }
      .st-block:disabled { opacity: .45; cursor: default; }
      .st-uhr { height: 9px; background: color-mix(in srgb, ${TINTE.schwarz} 14%, transparent); overflow: hidden; }
      .st-uhr > div { height: 100%; background: ${TINTE.schwarz}; transition: width 1s linear; }
      .st-regler { accent-color: ${TINTE.rot}; width: 100%; height: 2rem; }
      .st-stempel { animation: st-stempel .28s ease-out both; }
      @keyframes st-stempel { from { transform: scale(1.5) rotate(-5deg); opacity: 0; } to { transform: none; opacity: 1; } }
      .st-buehne:fullscreen { display: flex; flex-direction: column; justify-content: center; padding: 1vmin 2vmin; }
      .st-buehne:fullscreen .st-bild { width: min(100%, calc((100vh - 17vmin) * 16 / 9)); margin-inline: auto; }
      @media (prefers-reduced-motion: reduce) { .st-stempel { animation: none; } .st-uhr > div, .st-block { transition: none; } }
    `}</style>
  );
}

/** Raue Kante wie aus Holzlettern, einmal je Seite. Nur für große Schrift. */
export const Rau = () => (
  <svg width="0" height="0" aria-hidden="true" className="absolute">
    <filter id="st-rau" x="-2%" y="-5%" width="104%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4" result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale="3" result="k" />
      <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="1" seed="9" />
      <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -7 0 0 0 5" result="p" />
      <feComposite in="k" in2="p" operator="in" />
    </filter>
  </svg>
);
