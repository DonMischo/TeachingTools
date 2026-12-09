"use client";
/**
 * Bild eines Wesens: animierter Pixel-Bogen aus der Ruhe-Safari (Zeile 0 »ruhig«, auf Wunsch Zeile 2 »Aktion«),
 * sonst ein durchgesehenes Kartenbild (public/bestiarium/wesen/<id>.webp, Kennung in lib/bestiarium/bilder.json)
 * oder, solange es noch keines gibt, eine Schattenfigur mit dem Klassenzeichen.
 * `schatten` zeigt nur den Umriss (Gerücht).
 */
import { Sprite } from "@/components/challenge/pixel/Sprite";
import { KLASSEN, type Karte } from "@/lib/bestiarium/daten";
import { bildOrt, kreaturBild, KREATUR_SEITE, ZEILEN_MS } from "@/lib/pixel/kreaturen";
import BILDER from "@/lib/bestiarium/bilder.json";

/** Wesen mit durchgesehenem Kartenbild (scripts/bestiarium/wesen_bilder.py; erst nach der Durchsicht eintragen) */
const MIT_BILD = new Set(BILDER as string[]);

export function WesenBild({ karte, groesse = 96, zeile = 0, schatten = false, spiegeln = false }: {
  karte: Karte; groesse?: number; zeile?: number; schatten?: boolean; spiegeln?: boolean;
}) {
  const filter = schatten ? "brightness(0) opacity(0.55)" : undefined;
  if (karte.sprite) {
    const scale = groesse / KREATUR_SEITE;
    const frames = [0, 1, 2, 3].map(i => ({ ...bildOrt(zeile * 4 + i), w: KREATUR_SEITE, h: KREATUR_SEITE }));
    return (
      <span className="inline-block" style={{ filter, transform: spiegeln ? "scaleX(-1)" : undefined, width: groesse, height: groesse }}>
        <Sprite src={kreaturBild(karte.sprite)} frame={frames[0]} scale={scale} animation={{ frames, fps: 1000 / ZEILEN_MS[zeile] }} />
      </span>
    );
  }
  const k = KLASSEN[karte.klasse];
  if (MIT_BILD.has(karte.id)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/bestiarium/wesen/${karte.id}.webp`} alt="" width={groesse} height={groesse} loading="lazy" draggable={false}
        className="inline-block rounded-xl object-cover" style={{ width: groesse, height: groesse, filter, transform: spiegeln ? "scaleX(-1)" : undefined, boxShadow: `0 0 0 2px ${k.farbe}` }} />
    );
  }
  // Platzhalter: weicher Umriss in Klassenfarbe, Zeichen darin; atmet leicht
  return (
    <span className="relative inline-flex items-center justify-center be-atmen" aria-hidden
      style={{ width: groesse, height: groesse, filter }}>
      <svg viewBox="0 0 100 100" width={groesse} height={groesse} className="absolute inset-0">
        <defs>
          <radialGradient id={`be-g-${karte.klasse}`} cx="50%" cy="40%" r="60%">
            <stop offset="0%" style={{ stopColor: k.farbe, stopOpacity: 0.85 }} />
            <stop offset="100%" style={{ stopColor: k.farbe, stopOpacity: 0.15 }} />
          </radialGradient>
        </defs>
        <path d="M50 8 C72 8 86 26 84 48 C83 64 92 78 82 90 C70 98 30 98 18 90 C8 78 17 64 16 48 C14 26 28 8 50 8 Z"
          style={{ fill: `url(#be-g-${karte.klasse})` }} />
        <ellipse cx="38" cy="42" rx="4" ry="5" style={{ fill: "rgba(255,255,255,0.9)" }} />
        <ellipse cx="62" cy="42" rx="4" ry="5" style={{ fill: "rgba(255,255,255,0.9)" }} />
      </svg>
      <span className="relative" style={{ fontSize: groesse * 0.28, marginTop: groesse * 0.3 }}>{k.icon}</span>
    </span>
  );
}
