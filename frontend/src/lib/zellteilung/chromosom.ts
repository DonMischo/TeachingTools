/**
 * »Zellteilung von Hand«: Chromosomen als Daten (docs/plan-zellteilung.md).
 * Ein Strang besteht aus Stücken. Jedes Stück weiß, aus welchem Glas es stammt (von welchem Stammvater-Chromosom),
 * die Gene sitzen auf festen Stücken. Mehr Genetik gibt es nicht: Alles andere entsteht beim Teilen.
 */
export type Gen = "D" | "R" | "G";
export type Zufall = () => number;

/** Stücke je Paar; das W ist kürzer als das Z */
export const LAENGE = [12, 9, 7] as const;
export const LAENGE_W = 5;
/** Auf diesem Stück sitzt das Zentromer */
const KNOTEN = [5, 3, 3] as const;
const KNOTEN_W = 2;

/** R wie in »Tarnung«: Rindenmuster dominant, helle Binde rezessiv. D nach der dunklen Form des Birkenspanners. */
export const GENE: Record<Gen, { paar: number; stueck: number; dominant: string; rezessiv: string }> = {
  D: { paar: 0, stueck: 2, dominant: "dunkel", rezessiv: "hell" },
  R: { paar: 0, stueck: 8, dominant: "Rindenmuster", rezessiv: "Binde" },
  G: { paar: 1, stueck: 6, dominant: "groß", rezessiv: "klein" },
};
export const GEN_LISTE = Object.keys(GENE) as Gen[];

export interface Strang {
  paar: number;
  /** a: gewöhnliches Chromosom; Z und W entscheiden bei Faltern das Geschlecht (ZZ ♂, ZW ♀) */
  art: "a" | "Z" | "W";
  /** Herkunft je Stück, Nummer in GLAS */
  glas: number[];
  /** true = dominantes Allel */
  allele: Partial<Record<Gen, boolean>>;
}
export type Genom = Strang[];

export const laenge = (s: Strang) => s.glas.length;
export const knoten = (s: Strang) => (s.art === "W" ? KNOTEN_W : KNOTEN[s.paar]);

/** Glasfarben (sRGB). Je zwei verwandte Töne gehören einem Stammtier; Hell und Dunkel unterscheiden sie auch ohne Farbsehen. */
export const GLAS = ["#e8820c", "#f7c64a", "#1d4fc4", "#5cb5f0", "#b3123f", "#f28aa8", "#0b7a55", "#7fd6a4"] as const;
export const GLAS_NAME = ["bernstein", "honig", "kobalt", "himmelblau", "rubin", "rosa", "smaragd", "mint"] as const;

export function strang(paar: number, glas: number, allele: Strang["allele"] = {}, art: Strang["art"] = "a"): Strang {
  return { paar, art, glas: Array(art === "W" ? LAENGE_W : LAENGE[paar]).fill(glas), allele };
}

/** Genschreibweise »DR/dr Gg« → Falter. Die erste Hälfte trägt Glas g, die zweite g + 1. */
export function falterGenom(eins: string, zwei: string, geschlecht: "m" | "w", g: number, h = g + 1): Genom {
  const lies = (t: string, paar: number) => {
    const a: Strang["allele"] = {};
    for (const c of t) { const gen = c.toUpperCase() as Gen; if (GENE[gen].paar === paar) a[gen] = c === gen; }
    return a;
  };
  return [
    strang(0, g, lies(eins, 0)), strang(0, h, lies(zwei, 0)),
    strang(1, g, lies(eins, 1)), strang(1, h, lies(zwei, 1)),
    strang(2, g, {}, "Z"), strang(2, h, {}, geschlecht === "m" ? "Z" : "W"),
  ];
}

/** Enden zweier Stränge ab Stück k tauschen. Das Zentromer bleibt, wo es ist: getauscht wird der Teil jenseits davon. */
export function tausche(a: Strang, b: Strang, k: number): [Strang, Strang] {
  const z = knoten(a), drin = (i: number) => (k <= z ? i < k : i >= k);
  const misch = (x: Strang, y: Strang): Strang => {
    const allele = { ...x.allele };
    for (const g of GEN_LISTE) if (GENE[g].paar === x.paar && drin(GENE[g].stueck)) allele[g] = y.allele[g];
    return { ...x, glas: x.glas.map((c, i) => (drin(i) ? y.glas[i] : c)), allele };
  };
  return [misch(a, b), misch(b, a)];
}

export const buchstabe = (g: Gen, dominant: boolean) => (dominant ? g : g.toLowerCase());

/** Gene eines Strangs in der Reihenfolge ihrer Lage */
export const geneVon = (s: Strang) => GEN_LISTE.filter(g => s.allele[g] !== undefined).map(g => ({ gen: g, stueck: GENE[g].stueck, dominant: s.allele[g]! }));

export const zahlJePaar = (straenge: Strang[]) => [0, 1, 2].map(p => straenge.filter(s => s.paar === p).length);
