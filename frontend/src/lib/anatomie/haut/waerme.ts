/** Wärmebilanz der Haut als Modell im Gleichgewicht: Gefäßweite, trockene Abgabe, Schweiß, Zittern. Erwachsener, leicht bekleidet. */

export const TAETIGKEIT = { sitzen: 100, gehen: 300, rennen: 700 } as const;
export type Taetigkeit = keyof typeof TAETIGKEIT;
export type Luft = "trocken" | "schwuel";

/** W je °C zwischen Haut und Luft, kJ je Liter Schweiß, höchste Verdunstung in schwüler Luft, höchstes Zittern (W) */
const LEITWERT = 8.5, VERDUNSTUNG_KJ = 2400, SCHWUEL_MAX = 150, ZITTERN_MAX = 200;

export type Waerme = {
  /** Gefäßweite 0 (eng) … 1 (weit) */
  weite: number;
  haut: number;
  /** Wärme, die entsteht (W), Zittern nicht mitgezählt */
  erzeugt: number;
  zittern: number;
  /** Trockene Abgabe in W; unter 0 heizt die Luft den Körper */
  trocken: number;
  verdunstet: number;
  /** Schweiß in Litern je Stunde */
  schweiss: number;
  haareAuf: boolean;
  /** Körpertemperatur */
  folge: "steigt" | "gleich" | "sinkt";
};

export function waerme(luft: number, erzeugt: number, art: Luft): Waerme {
  // Das engste Gefäß, bei dem trocken genug weggeht: LEITWERT × (29 + 6 v − luft) ≥ erzeugt
  const weite = Math.min(1, Math.max(0, (erzeugt / LEITWERT + luft - 29) / 6));
  const haut = 29 + 6 * weite;
  const trocken = LEITWERT * (haut - luft);
  const rest = weite === 1 ? Math.max(0, erzeugt - trocken) : 0;
  const verdunstet = art === "schwuel" ? Math.min(rest, SCHWUEL_MAX) : rest;
  const zuViel = weite === 0 ? Math.max(0, trocken - erzeugt) : 0;
  const zittern = Math.min(zuViel, ZITTERN_MAX);
  return {
    weite, haut, erzeugt, zittern, trocken, verdunstet,
    schweiss: (rest * 3.6) / VERDUNSTUNG_KJ,
    haareAuf: zuViel > 0,
    folge: rest > verdunstet ? "steigt" : zuViel > zittern ? "sinkt" : "gleich",
  };
}
