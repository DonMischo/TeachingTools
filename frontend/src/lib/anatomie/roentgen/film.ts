/** Das Röntgenbild am Leuchtkasten als fertiges Pixelbild: Schatten in 16 Stufen, Rahmen, Klammern und Maßstab. */
import type { PixelBild } from "../typen";

export type Schatten = { breite: number; hoehe: number; mm: number; werte: Uint8Array };

type Farbe = [number, number, number];
const DUNKEL: Farbe = [4, 7, 13], HELL: Farbe = [238, 246, 255];
const RAMPE = Array.from({ length: 16 }, (_, i) => DUNKEL.map((d, k) => Math.round(d + ((HELL[k] - d) * i) / 15)) as Farbe);
const SCHEIN: Farbe = [190, 220, 255], RAHMEN: Farbe = [222, 236, 250], KANTE: Farbe = [150, 172, 200];
const KLAMMER: Farbe = [120, 130, 148], GLANZ: Farbe = [205, 212, 224];

/** Größe des Films; das breiteste Bild hat 133, das höchste 156 Punkte. */
export const FILM = { breite: 141, hoehe: 174 };
const SCHEINBREITE = 4, RAND = 8;
const ECKE = SCHEINBREITE + RAND;

const ZEICHEN: Record<string, string> = {
  "0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "5": "111100111001111",
  c: "000000111100111", m: "000000111111101",
};

/** Der größte Maßstab (1, 2, 5 oder 10 cm), der in ein Drittel der Filmbreite passt. */
export const balken = (mm: number) => [10, 5, 2, 1].find(cm => (cm * 10) / mm <= FILM.breite / 3)!;

/** Höhe des Schattens in ganzen Zentimetern */
export function hoeheCm({ breite, werte, mm }: Schatten): number {
  const zeilen = new Set<number>();
  werte.forEach((w, i) => { if (w) zeilen.add(Math.floor(i / breite)); });
  return Math.max(1, Math.round((zeilen.size * mm) / 10));
}

export function leuchtkasten(s: Schatten): PixelBild {
  const breite = FILM.breite + 2 * ECKE, hoehe = FILM.hoehe + 2 * ECKE;
  const farben = new Uint8ClampedArray(breite * hoehe * 4);
  const punkt = (x: number, y: number, [r, g, b]: Farbe, deck = 255) => farben.set([r, g, b, deck], (y * breite + x) * 4);
  /** Rechteck mit abgerundeten Ecken */
  const flaeche = (x0: number, y0: number, b: number, h: number, r: number, farbe: Farbe, deck = 255) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < b; x++) {
        const dx = Math.max(r - x, x - (b - 1 - r), 0), dy = Math.max(r - y, y - (h - 1 - r), 0);
        if (dx * dx + dy * dy <= r * r) punkt(x0 + x, y0 + y, farbe, deck);
      }
    }
  };
  for (let i = 0; i < SCHEINBREITE; i++) flaeche(i, i, breite - 2 * i, hoehe - 2 * i, 10 - i, SCHEIN, 20 + i * 22);
  flaeche(SCHEINBREITE, SCHEINBREITE, breite - 2 * SCHEINBREITE, hoehe - 2 * SCHEINBREITE, 6, KANTE);
  flaeche(SCHEINBREITE + 1, SCHEINBREITE + 1, breite - 2 * SCHEINBREITE - 2, hoehe - 2 * SCHEINBREITE - 2, 5, RAHMEN);
  flaeche(ECKE, ECKE, FILM.breite, FILM.hoehe, 5, DUNKEL);

  const x0 = ECKE + Math.floor((FILM.breite - s.breite) / 2), y0 = ECKE + 4 + Math.floor((156 - s.hoehe) / 2);
  s.werte.forEach((w, i) => { if (w) punkt(x0 + (i % s.breite), y0 + Math.floor(i / s.breite), RAMPE[w]); });

  for (const x of [ECKE + 24, ECKE + FILM.breite - 40]) {
    flaeche(x, SCHEINBREITE + 1, 16, 11, 2, KLAMMER);
    flaeche(x + 2, SCHEINBREITE + 3, 12, 2, 0, GLANZ);
  }

  // Maßstab unten links: Strich mit Endmarken, daneben die Zahl.
  const cm = balken(s.mm), lang = Math.round((cm * 10) / s.mm);
  const links = ECKE + 5, unten = ECKE + FILM.hoehe - 6;
  flaeche(links, unten, lang, 1, 0, HELL);
  for (const x of [links, links + lang - 1]) flaeche(x, unten - 2, 1, 5, 0, HELL);
  [...`${cm}cm`].forEach((z, n) => {
    const x = links + lang + 3 + n * 4 + (n >= `${cm}`.length ? 2 : 0);
    [...ZEICHEN[z]].forEach((an, i) => { if (an === "1") punkt(x + (i % 3), unten - 2 + Math.floor(i / 3), HELL); });
  });
  return { breite, hoehe, teile: [], ids: new Uint16Array(breite * hoehe), farben };
}
