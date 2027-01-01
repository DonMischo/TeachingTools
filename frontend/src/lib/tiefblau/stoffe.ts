/**
 * Die Stoffe der Station: woraus sie bestehen und was ein Mol wiegt.
 *
 * Alle Mengen im Spiel sind Mol. Damit lässt sich jede Reaktion Atom für Atom
 * nachzählen, und genau das tut der Test: Nichts entsteht, nichts verschwindet.
 */
export type Atom = "H" | "C" | "N" | "O" | "Ca";
export type Gas = "O2" | "CO2" | "N2";
export type Stoff = Gas | "H2" | "CH4" | "H2O" | "Nahrung" | "CaOH2" | "CaCO3";

export const GASE: readonly Gas[] = ["O2", "CO2", "N2"];

export const STOFFE: Record<Stoff, { name: string; formel: string; atome: Partial<Record<Atom, number>> }> = {
  O2: { name: "Sauerstoff", formel: "O₂", atome: { O: 2 } },
  CO2: { name: "Kohlenstoffdioxid", formel: "CO₂", atome: { C: 1, O: 2 } },
  N2: { name: "Stickstoff", formel: "N₂", atome: { N: 2 } },
  H2: { name: "Wasserstoff", formel: "H₂", atome: { H: 2 } },
  CH4: { name: "Methan", formel: "CH₄", atome: { C: 1, H: 4 } },
  H2O: { name: "Wasser", formel: "H₂O", atome: { H: 2, O: 1 } },
  // Ein Mittelwert aus Kohlenhydraten, Fett und Eiweiß, so gewählt, dass die Atmung aufgeht (siehe ATMUNG).
  Nahrung: { name: "Nahrung", formel: "CH₂O₀,₆₉", atome: { C: 1, H: 2, O: 0.69 } },
  CaOH2: { name: "Löschkalk", formel: "Ca(OH)₂", atome: { Ca: 1, O: 2, H: 2 } },
  CaCO3: { name: "Kalkstein", formel: "CaCO₃", atome: { Ca: 1, C: 1, O: 3 } },
};

const ATOMMASSE: Record<Atom, number> = { H: 1.008, C: 12.011, N: 14.007, O: 15.999, Ca: 40.078 };

/** Molare Masse in kg/mol. */
export function molmasse(s: Stoff): number {
  let g = 0;
  for (const [a, n] of Object.entries(STOFFE[s].atome) as [Atom, number][]) g += ATOMMASSE[a] * n;
  return g / 1000;
}

export type Mengen = Partial<Record<Stoff, number>>;
export interface Reaktion { hinein: Mengen; heraus: Mengen }

export function atome(m: Mengen): Record<Atom, number> {
  const aus: Record<Atom, number> = { H: 0, C: 0, N: 0, O: 0, Ca: 0 };
  for (const [s, n] of Object.entries(m) as [Stoff, number][]) {
    for (const [a, k] of Object.entries(STOFFE[s].atome) as [Atom, number][]) aus[a] += k * n;
  }
  return aus;
}

/** Atmung je Mol CO₂: Auf 1 mol CO₂ kommen 1,155 mol O₂ (0,84 kg O₂ und 1,0 kg CO₂ je Mensch und Tag). */
export const ATMUNG: Reaktion = {
  hinein: { Nahrung: 1, O2: 1.155 },
  heraus: { CO2: 1, H2O: 1 },
};
/** Wasser spalten, je Mol O₂. */
export const ELEKTROLYSE: Reaktion = { hinein: { H2O: 2 }, heraus: { H2: 2, O2: 1 } };
/** Der Rückweg in der Brennstoffzelle, je Mol O₂. */
export const BRENNSTOFF: Reaktion = { hinein: { H2: 2, O2: 1 }, heraus: { H2O: 2 } };
/** Sabatier-Reaktion, je Mol CO₂. So gewinnt auch die Raumstation ISS Wasser zurück. */
export const SABATIER: Reaktion = { hinein: { CO2: 1, H2: 4 }, heraus: { CH4: 1, H2O: 2 } };
/** Löschkalk bindet Kohlenstoffdioxid, je Mol CO₂. */
export const KALK: Reaktion = { hinein: { CaOH2: 1, CO2: 1 }, heraus: { CaCO3: 1, H2O: 1 } };
/** Kalk brennen und löschen, der Rückweg: CaCO₃ → CaO + CO₂, dann CaO + H₂O → Ca(OH)₂. */
export const OFEN: Reaktion = { hinein: { CaCO3: 1, H2O: 1 }, heraus: { CaOH2: 1, CO2: 1 } };
