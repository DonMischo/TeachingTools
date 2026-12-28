/** Formeln: Säuren, Metallhydroxide, Salze daraus und die Neutralisation als Paaren von H⁺ und OH⁻. */

export type SaeureF = { id: string; name: string; formel: string; h: number; rest: string; restFormel: string; restLadung: string; restName: string; gruppe: boolean };
export type BaseF = { id: string; name: string; formel: string; oh: number; metall: string; ion: string; ionName: string };

export const SAEUREN: SaeureF[] = [
  { id: "hcl", name: "Salzsäure", formel: "HCl", h: 1, rest: "Cl", restFormel: "Cl⁻", restLadung: "−", restName: "Chlorid", gruppe: false },
  { id: "hno3", name: "Salpetersäure", formel: "HNO₃", h: 1, rest: "NO₃", restFormel: "NO₃⁻", restLadung: "−", restName: "Nitrat", gruppe: true },
  { id: "h2so4", name: "Schwefelsäure", formel: "H₂SO₄", h: 2, rest: "SO₄", restFormel: "SO₄²⁻", restLadung: "2−", restName: "Sulfat", gruppe: true },
  { id: "h2so3", name: "Schweflige Säure", formel: "H₂SO₃", h: 2, rest: "SO₃", restFormel: "SO₃²⁻", restLadung: "2−", restName: "Sulfit", gruppe: true },
  { id: "h2co3", name: "Kohlensäure", formel: "H₂CO₃", h: 2, rest: "CO₃", restFormel: "CO₃²⁻", restLadung: "2−", restName: "Carbonat", gruppe: true },
  { id: "h3po4", name: "Phosphorsäure", formel: "H₃PO₄", h: 3, rest: "PO₄", restFormel: "PO₄³⁻", restLadung: "3−", restName: "Phosphat", gruppe: true },
];

export const BASEN: BaseF[] = [
  { id: "naoh", name: "Natriumhydroxid", formel: "NaOH", oh: 1, metall: "Na", ion: "Na⁺", ionName: "Natrium" },
  { id: "koh", name: "Kaliumhydroxid", formel: "KOH", oh: 1, metall: "K", ion: "K⁺", ionName: "Kalium" },
  { id: "mgoh2", name: "Magnesiumhydroxid", formel: "Mg(OH)₂", oh: 2, metall: "Mg", ion: "Mg²⁺", ionName: "Magnesium" },
  { id: "caoh2", name: "Calciumhydroxid", formel: "Ca(OH)₂", oh: 2, metall: "Ca", ion: "Ca²⁺", ionName: "Calcium" },
  { id: "baoh2", name: "Bariumhydroxid", formel: "Ba(OH)₂", oh: 2, metall: "Ba", ion: "Ba²⁺", ionName: "Barium" },
  { id: "aloh3", name: "Aluminiumhydroxid", formel: "Al(OH)₃", oh: 3, metall: "Al", ion: "Al³⁺", ionName: "Aluminium" },
];

const TIEF = "₀₁₂₃₄₅₆₇₈₉";
export const tief = (n: number) => (n === 1 ? "" : String(n).replace(/\d/g, z => TIEF[Number(z)]));
const ggt = (a: number, b: number): number => (b ? ggt(b, a % b) : a);
const vor = (n: number) => (n === 1 ? "" : `${n} `);

export type Neutral = { saeuren: number; basen: number; wasser: number; metalle: number; reste: number; formel: string; name: string };

/** Kleinste Mengen, bei denen kein H⁺ und kein OH⁻ übrig bleibt, und das Salz daraus. */
export function neutralisation(s: SaeureF, b: BaseF): Neutral {
  const kgv = (s.h * b.oh) / ggt(s.h, b.oh);
  const saeuren = kgv / s.h, basen = kgv / b.oh;
  const g = ggt(saeuren, basen);
  const m = basen / g, r = saeuren / g;
  const rest = r === 1 ? s.rest : s.gruppe ? `(${s.rest})${tief(r)}` : `${s.rest}${tief(r)}`;
  return { saeuren, basen, wasser: kgv, metalle: m, reste: r, formel: `${b.metall}${tief(m)}${rest}`, name: `${b.ionName}${s.restName.toLowerCase()}` };
}

/** Was bei beliebigen Mengen übrig bleibt. */
export const uebrig = (s: SaeureF, b: BaseF, saeuren: number, basen: number) => {
  const h = saeuren * s.h, oh = basen * b.oh;
  return { wasser: Math.min(h, oh), h: Math.max(0, h - oh), oh: Math.max(0, oh - h) };
};

export const wortgleichung = (s: SaeureF, b: BaseF) => `${s.name} + ${b.name} → ${neutralisation(s, b).name} + Wasser`;

export function formelgleichung(s: SaeureF, b: BaseF): string {
  const n = neutralisation(s, b);
  return `${vor(n.saeuren)}${s.formel} + ${vor(n.basen)}${b.formel} → ${n.formel} + ${vor(n.wasser)}H₂O`;
}

/** Zerfall in Wasser: H₂SO₄ → 2 H⁺ + SO₄²⁻ */
export const zerfallSaeure = (s: SaeureF) => `${s.formel} → ${vor(s.h)}H⁺ + ${s.restFormel}`;
export const zerfallBase = (b: BaseF) => `${b.formel} → ${b.ion} + ${vor(b.oh)}OH⁻`;

/** Diese Salze lösen sich kaum: Sie fallen als Feststoff aus. */
const SCHWERLOESLICH = new Set(["mgoh2+h2co3", "caoh2+h2co3", "baoh2+h2co3", "mgoh2+h3po4", "caoh2+h3po4", "baoh2+h3po4", "aloh3+h3po4",
  "caoh2+h2so4", "baoh2+h2so4", "caoh2+h2so3", "baoh2+h2so3"]);
export const faelltAus = (s: SaeureF, b: BaseF) => SCHWERLOESLICH.has(`${b.id}+${s.id}`);
/** Diese Salze gibt es aus wässriger Lösung nicht: Sie zerfallen gleich wieder. */
const UNMOEGLICH = new Set(["aloh3+h2co3", "aloh3+h2so3"]);
export const gibtEs = (s: SaeureF, b: BaseF) => !UNMOEGLICH.has(`${b.id}+${s.id}`);
