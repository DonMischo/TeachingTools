/**
 * Pixel-Studio: ein einheitliches Linien-Symbolset für Werkzeugkasten, Formen, Körper, Pinselformen und
 * Malhilfen. Alles 24 × 24, eine Strichstärke, `currentColor`: die Symbole sehen auf jedem Gerät gleich aus
 * (Emoji tun das nicht) und folgen der Textfarbe, also auch dem aktiven Knopf (text-accent-fg).
 * Keine var() in SVG-Attributen (greift dort nicht überall); Farben nur über currentColor.
 *
 * Schlüssel: Werkzeug-Id, `form:` (2D-Formen), `koerper:` (3D-Körper), `pinsel:` (Pinselformen), `hilfe:` (Malhilfen).
 */
import type { ReactNode } from "react";

/** flächig gefüllt (Pinselspitzen, Dither) */
const F = { fill: "currentColor", stroke: "none" } as const;
/** Fläche leicht getönt, Kontur bleibt */
const T = { fill: "currentColor", fillOpacity: 0.16 } as const;

export const SYMBOLE: Record<string, ReactNode> = {
  // ---- Werkzeuge
  hand: <path d="M7 13V7.5a1.5 1.5 0 0 1 3 0V12M10 11V5.5a1.5 1.5 0 0 1 3 0V11.5M13 11.5v-5a1.5 1.5 0 0 1 3 0V13M16 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.8-2.4L4.6 14.7a1.5 1.5 0 0 1 2.3-1.9L7 13" />,
  stift: <><path d="M4 20l1.2-4.2L16.6 4.4a2.1 2.1 0 0 1 3 3L8.2 18.8z" {...T} /><path d="M14.6 6.4l3 3" /></>,
  radierer: <><path d="M4.6 15.4l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L11.4 21H8z" {...T} /><path d="M9.5 10.5l6 6M12 21h8" /></>,
  abtoenen: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" {...F} /></>,
  fuellen: <><path d="M5 12.5l6.5-6.5 7 7-5.5 5.5a2 2 0 0 1-2.8 0z" {...T} /><path d="M5 12.5h14M9 3.5l2.5 2.5M20.2 16.5c0 1.2-.8 2.2-1.5 2.2s-1.5-1-1.5-2.2 1.5-3 1.5-3 1.5 1.8 1.5 3z" /></>,
  linie: <><path d="M6.2 17.8L17.8 6.2" /><circle cx="5" cy="19" r="1.7" {...T} /><circle cx="19" cy="5" r="1.7" {...T} /></>,
  rechteck: <rect x="4" y="6" width="16" height="12" rx="1" {...T} />,
  ellipse: <ellipse cx="12" cy="12" rx="8.5" ry="6.5" {...T} />,
  vieleck: <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z" {...T} />,
  koerper: <><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" {...T} /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></>,
  vektor: <><path d="M12 2.8l5.2 9.2-3 4.2H9.8l-3-4.2z" {...T} /><path d="M12 16.2V21M9 21h6" /><circle cx="12" cy="10" r="1.2" /></>,
  pipette: <><path d="M13 7.7l3.3 3.3-7.6 7.6H5v-3.7z" {...T} /><path d="M15.4 4.9a2.2 2.2 0 0 1 3.1 0l.6.6a2.2 2.2 0 0 1 0 3.1l-1.4 1.4-3.7-3.7zM10 13l2 2" /></>,
  auswahl: <rect x="4" y="5" width="16" height="14" strokeDasharray="3 2.6" />,
  lasso: <><ellipse cx="12" cy="9.5" rx="8" ry="5.5" strokeDasharray="3 2.4" /><path d="M9.6 14.8c-.7 2-.3 3.4 1.1 4.5 1 .8 2.4 1 3.3.5" /></>,
  zauberstab: <><path d="M4.5 19.5l9.5-9.5" strokeWidth="2.6" /><path d="M16 3v4M14 5h4M20 10v2.6M18.7 11.3h2.6M8 4v2.2M6.9 5.1h2.2" /></>,
  verschieben: <path d="M12 3v18M3 12h18M12 3l-2.6 2.6M12 3l2.6 2.6M12 21l-2.6-2.6M12 21l2.6-2.6M3 12l2.6-2.6M3 12l2.6 2.6M21 12l-2.6-2.6M21 12l-2.6 2.6" />,
  drehen: <path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5" />,
  verformen: <path d="M3.5 7.5c2.7-3 5.3 3 8.5 0s5.8 3 8.5 0M3.5 12.5c2.7-3 5.3 3 8.5 0s5.8 3 8.5 0M3.5 17.5c2.7-3 5.3 3 8.5 0s5.8 3 8.5 0" />,
  spiegeln: <><path d="M12 3v18" strokeDasharray="2.4 2" /><path d="M9.5 7L4 17h5.5z" {...T} /><path d="M14.5 7L20 17h-5.5z" /></>,
  transformieren: <><rect x="6.5" y="6.5" width="11" height="11" {...T} /><rect x="3.5" y="3.5" width="4" height="4" /><rect x="16.5" y="3.5" width="4" height="4" /><rect x="3.5" y="16.5" width="4" height="4" /><rect x="16.5" y="16.5" width="4" height="4" /></>,
  box: <><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2" {...F} /><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" /></>,

  // ---- Malhilfen
  "hilfe:spiegelX": <path d="M4 9h13M14 6l3 3-3 3M20 15H7M10 12l-3 3 3 3" />,
  "hilfe:spiegelY": <path d="M9 20V7M6 10l3-3 3 3M15 4v13M12 14l3 3 3-3" />,
  "hilfe:dither": <>{[0, 1, 2, 3].flatMap(i => [0, 1, 2, 3].filter(j => (i + j) % 2 === 0).map(j => <rect key={`${i}${j}`} x={4 + i * 4} y={4 + j * 4} width="4" height="4" {...F} />))}<rect x="4" y="4" width="16" height="16" /></>,

  // ---- 2D-Formen
  "form:dreieck": <path d="M12 4l8.5 15h-17z" {...T} />,
  "form:rechtwinklig": <path d="M5 4v15h15z" {...T} />,
  "form:raute": <path d="M12 3l9 9-9 9-9-9z" {...T} />,
  "form:vieleck": <path d="M12 3.5l8.2 6-3.1 9.6H6.9L3.8 9.5z" {...T} />,
  "form:stern": <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z" {...T} />,
  "form:herz": <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" {...T} />,
  "form:pfeil": <path d="M4 9.5h9V5l7 7-7 7v-4.5H4z" {...T} />,
  "form:kreuz": <path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z" {...T} />,
  "form:abgerundet": <rect x="3.5" y="6" width="17" height="12" rx="4.5" {...T} />,

  // ---- 3D-Körper
  "koerper:quader": <><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" {...T} /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></>,
  "koerper:pyramide": <><path d="M12 4L3.5 16.5 12 20.5l8.5-4z" {...T} /><path d="M12 4v16.5" /></>,
  "koerper:kugel": <><circle cx="12" cy="12" r="8.5" {...T} /><ellipse cx="12" cy="12" rx="8.5" ry="3" /></>,
  "koerper:zylinder": <><path d="M5 6v12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6z" {...T} /><ellipse cx="12" cy="6" rx="7" ry="2.8" {...T} /></>,
  "koerper:kegel": <><path d="M5 18c0 1.7 3.1 3 7 3s7-1.3 7-3L12 3.5z" {...T} /><path d="M5 18c0-1.7 3.1-3 7-3s7 1.3 7 3" /></>,

  // ---- Pinselformen (flächig: so sieht die Spitze aus)
  "pinsel:quadrat": <rect x="6.5" y="6.5" width="11" height="11" {...F} />,
  "pinsel:rund": <circle cx="12" cy="12" r="6" {...F} />,
  "pinsel:raute": <path d="M12 4.5l7.5 7.5-7.5 7.5L4.5 12z" {...F} />,
  "pinsel:spray": <>{[[12, 12], [8, 8.5], [15.5, 8], [16.5, 14], [8.5, 15.5], [12, 5.5], [12.5, 18.5], [5.5, 12], [19, 11]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.25" {...F} />)}</>,
  "pinsel:muster": <><rect x="4" y="4" width="16" height="16" /><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16" /></>,
  "pinsel:stempel": <><path d="M9.5 4h5v6l2.5 3.5h-10L9.5 10z" {...T} /><path d="M5.5 17h13v3h-13z" {...T} /></>,
};

/** Ein Symbol aus dem Satz; unbekannte Schlüssel bleiben leer (nie ein Absturz) */
export function PixelSymbol({ id, groesse = "1.25em" }: { id: string; groesse?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={groesse} height={groesse} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden focusable="false" className="inline-block shrink-0 align-[-0.25em]">{SYMBOLE[id]}</svg>
  );
}
