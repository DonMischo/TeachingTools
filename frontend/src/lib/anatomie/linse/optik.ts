/**
 * Dünne Linse, wie im Schulbuch: 1/f = 1/g + 1/b und B/G = b/g.
 *
 * Damit rechnen die optische Bank (»Linse und Bild«) und das Auge (auge/optik.ts).
 * Vorzeichen: f > 0 Sammellinse, f < 0 Zerstreuungslinse. b > 0 reelles Bild hinter der Linse,
 * b < 0 virtuelles Bild vor der Linse. Alle Längen einer Rechnung in derselben Einheit.
 * Koordinaten für Strahlen: Mitte der Linse = (0, 0), x nach rechts, y nach oben, der
 * Gegenstand steht links bei x = −g mit dem Fuß auf der optischen Achse.
 */

/** Bildweite; `n` = Brechzahl hinter der Linse (Luft 1, Auge 1,336). Infinity = kein Bild (g = f). */
export function bildweite(g: number, f: number, n = 1): number {
  const k = 1 / f - 1 / g;
  return Math.abs(k) < 1e-9 ? Infinity : n / k;
}

/** Brechkraft, mit der ein Gegenstand bei g genau bei b scharf wird (in m gerechnet: Dioptrien). */
export const brechkraftFuer = (g: number, b: number, n = 1) => 1 / g + n / b;

/** Bildgröße B; positiv = reell und umgekehrt, negativ = virtuell und aufrecht. */
export const bildgroesse = (G: number, g: number, b: number) => (G * b) / g;

/** Durchmesser des Lichtflecks, den EIN Punkt auf einen Schirm im Abstand `schirm` wirft; 0 genau bei b. */
export const lichtfleck = (oeffnung: number, b: number, schirm: number) => oeffnung * Math.abs(1 - schirm / b);

export type Fall = "fern" | "doppelt" | "zwischen" | "brennpunkt" | "lupe" | "zerstreuung";

/** Welcher Fall der Bildentstehung vorliegt; `genau` = so nah zählt als »bei f« und »bei 2f«. */
export function fall(g: number, f: number, genau = 0): Fall {
  if (f < 0) return "zerstreuung";
  if (Math.abs(g - 2 * f) <= genau) return "doppelt";
  if (Math.abs(g - f) <= genau) return "brennpunkt";
  return g > 2 * f ? "fern" : g > f ? "zwischen" : "lupe";
}

/** Steigung eines Strahls hinter der Linse, der sie in der Höhe y mit der Steigung `vor` trifft. */
export const brich = (y: number, vor: number, f: number) => vor - y / f;

export type StrahlArt = "parallel" | "mittelpunkt" | "brennpunkt";
export type Hauptstrahl = { art: StrahlArt; linseY: number; vor: number; nach: number };

/** Ein Hauptstrahl von der Spitze (−g, G); null = es gibt ihn nicht (Brennpunktstrahl bei g = f). */
export function hauptstrahl(art: StrahlArt, g: number, G: number, f: number): Hauptstrahl | null {
  if (art === "brennpunkt" && Math.abs(g - f) < 1e-9) return null;
  const vor = art === "parallel" ? 0 : art === "mittelpunkt" ? -G / g : -G / (g - f);
  const linseY = G + vor * g;
  return { art, linseY, vor, nach: brich(linseY, vor, f) };
}
