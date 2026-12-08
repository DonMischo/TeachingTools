/**
 * Fantasie im Pixel-Stil: feinere Bühne (480 × 270). Die Landschaft ist eine Pixel-Art-
 * Fassung des Blender-Renders (48 Farben, harte Kanten). Alle Fabelwesen sind Bögen aus
 * lib/pixel/kreaturen (KI-Bögen bzw. scripts/ruhesafari/kreaturen_zeichnen.py) und werden
 * nach ihrer Größe skaliert.
 */
import type { PixelSzene } from "./typen";

const IDS = [
  "irrlicht", "fee", "pilzwichtel", "mondhase", "kristallschnecke", "einhorn", "greif", "wolpertinger", "phoenix",
  "feendrache", "laternenfrosch", "wolkenschaf", "moosling", "elwedritsche", "basilisk", "gartenschildkroete",
  "sternenhirsch", "himmelswal", "drache",
];

export const FANTASIE_PIXEL: PixelSzene = {
  palette: {},
  himmel: { tag: ["#7ab4ec", "#d4e8fb"], nacht: ["#0e1638", "#2e2a5e"] },
  bogen: { rand: 43, scheitel: 11 },
  // feinere Pixelbühne: 480 × 270; Landschaft ist die Pixel-Art-Fassung des Blender-Renders
  aufloesung: 3,
  // Tier-id → Bogen; der Kobold ist ein Heinzelmännchen
  boegen: { ...Object.fromEntries(IDS.map(id => [id, id])), kobold: "heinzelmaennchen" },
  bild: { tag: "/ruhesafari/fantasie-pixel-tag.png", nacht: "/ruhesafari/fantasie-pixel-nacht.png" },
  wolke: "#7a7090",
  tiere: {},
};
