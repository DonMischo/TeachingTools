"use client";
/**
 * Bild eines Wesens: animierter Pixel-Bogen aus der Ruhe-Safari (Zeile 0 »ruhig«, auf Wunsch Zeile 2 »Aktion«),
 * sonst ein durchgesehenes Kartenbild (public/bestiarium/wesen/<id>.webp, Kennung in lib/bestiarium/bilder.json)
 * oder, solange es noch keines gibt, eine Schattenfigur mit dem Klassenzeichen.
 * Reihenfolge bei `art="figur"` (Welt, Duell, Gespräche): Ruhe-Safari-Bogen, eigene Pixelfigur, Kartenbild, Schattenfigur.
 * Bei `art="karte"` (Sammelkarten) steht das Kartenbild vorn.
 * `bewegt`: Hat das Wesen einen Bogen mit Bewegungen (WesenBewegt.tsx), ruht oder geht es; mit `zeile` 2 zeigt es einmal seine besondere
 * Bewegung. Ohne `bewegt` (Karten auf der Hand und auf dem Brett, viele auf einmal) steht die unbewegte Figur da.
 * `schatten` zeigt nur den Umriss (Gerücht).
 */
import { Sprite } from "@/components/challenge/pixel/Sprite";
import { KLASSEN, type Karte } from "@/lib/bestiarium/daten";
import { kreaturBild, KREATUR_SEITE, zeilenBilder, ZEILEN_MS } from "@/lib/pixel/kreaturen";
import BILDER from "@/lib/bestiarium/bilder.json";
import FIGUREN from "@/lib/bestiarium/sprites.json";
import PIXEL from "@/lib/bestiarium/pixelfiguren.json";
import GRUSS from "@/lib/bestiarium/pixelgruss.json";
import { usePixelLook } from "./pixelLook";
import { useBewegt, WesenBewegt } from "./WesenBewegt";

/** Wesen mit durchgesehenem Kartenbild (scripts/bestiarium/wesen_bilder.py; erst nach der Durchsicht eintragen) */
const MIT_BILD = new Set(BILDER as string[]);
/** Wesen mit neuer Pixelfigur im dunklen Chibi-Stil (public/bestiarium/pixel/<id>.png, 128 × 128; scripts/bestiarium/pixelstil/, docs/bestiarium-stil.md) */
const MIT_PIXEL = new Set(PIXEL as string[]);
/** dazu eine Pose für die Begrüßung (zeile 2, wenn das Wesen spricht): pixel/gruss/<id>.png, scripts/bestiarium/pixelstil/gen_pose.py */
const MIT_GRUSS = new Set(GRUSS as string[]);
/** Wesen mit eigener Pixelfigur (public/bestiarium/sprites/<id>.png, 256 × 256, aus dem Kartenbild; scripts/bestiarium/figuren_aus_karten.py) */
const MIT_FIGUR = new Set(FIGUREN as string[]);

export function WesenBild({ karte, groesse = 96, zeile = 0, schatten = false, spiegeln = false, art = "figur", bewegt = false }: {
  karte: Karte; groesse?: number; zeile?: number; schatten?: boolean; spiegeln?: boolean; art?: "figur" | "karte"; bewegt?: boolean;
}) {
  const filter = schatten ? "brightness(0) opacity(0.55)" : undefined;
  const k = KLASSEN[karte.klasse];
  const kannSich = useBewegt(karte.id);
  const look = usePixelLook();   // »klassisch« überspringt nur die neuen Chibi-Figuren; alles danach ist wie vorher
  // Sammelkarte: das Bild füllt den quadratischen Rahmen der Karte ganz (eingepasst, nichts abgeschnitten); keine Pixelfiguren mehr
  const kartenbild = art === "karte" ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/bestiarium/wesen/${karte.id}.webp`} alt="" loading="lazy" draggable={false}
      className="block w-full h-full rounded-xl object-contain" style={{ filter, transform: spiegeln ? "scaleX(-1)" : undefined }} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/bestiarium/wesen/${karte.id}.webp`} alt="" width={groesse} height={groesse} loading="lazy" draggable={false}
      className="inline-block rounded-xl object-cover" style={{ width: groesse, height: groesse, filter, transform: spiegeln ? "scaleX(-1)" : undefined, boxShadow: `0 0 0 2px ${k.farbe}` }} />
  );
  if (art === "karte" && MIT_BILD.has(karte.id)) return kartenbild;
  if (look === "neu" && MIT_PIXEL.has(karte.id) && art !== "karte") {
    const figur = (
      <span className="inline-block" style={{ width: groesse, height: groesse, filter, transform: spiegeln ? "scaleX(-1)" : undefined }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/bestiarium/pixel/${zeile === 2 && MIT_GRUSS.has(karte.id) ? "gruss/" : ""}${karte.id}.png`} alt="" width={groesse} height={groesse} loading="lazy" draggable={false}
          className="block object-contain be-pixel" style={{ width: groesse, height: groesse, imageRendering: groesse >= 128 ? "pixelated" : "auto" }} />   {/* verkleinert glätten: hart abgetastet verlöre das Sprite Pixel und wirkte gesprenkelt */}
      </span>
    );
    return bewegt && kannSich
      ? <WesenBewegt id={karte.id} groesse={groesse} spiegeln={spiegeln} besonderes={zeile === 2} filter={filter} ersatz={figur} />
      : figur;
  }
  if (karte.sprite && art !== "karte") {
    const scale = groesse / KREATUR_SEITE;
    const frames = zeilenBilder(zeile);
    return (
      <span className="inline-block" style={{ filter, transform: spiegeln ? "scaleX(-1)" : undefined, width: groesse, height: groesse }}>
        <Sprite src={kreaturBild(karte.sprite)} frame={frames[0]} scale={scale} animation={{ frames, fps: 1000 / ZEILEN_MS[zeile] }} />
      </span>
    );
  }
  if (MIT_FIGUR.has(karte.id) && art !== "karte") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/bestiarium/sprites/${karte.id}.png`} alt="" width={groesse} height={groesse} loading="lazy" draggable={false}
        className="inline-block object-contain" style={{ width: groesse, height: groesse, filter, transform: spiegeln ? "scaleX(-1)" : undefined }} />
    );
  }
  if (MIT_BILD.has(karte.id)) return kartenbild;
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
