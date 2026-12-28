/**
 * Indikatoren: Farbe einer Lösung je pH.
 *
 * Zweifarbige Indikatoren sind selbst schwache Säuren. Wie viel davon schon ein Proton abgegeben hat, folgt aus
 * dem pH; die Mischfarbe entsteht wie bei zwei Farbfiltern hintereinander (Durchlässigkeiten multiplizieren sich).
 * Universalindikator und Rotkohl sind Gemische, dort steht die Farbe in Stufen.
 */
export type IndikatorId = "universal" | "rotkohl" | "lackmus" | "btb" | "phenol" | "methyl";
export type RGB = [number, number, number];

type Stufe = { pH: number; farbe: RGB };
export type Indikator = {
  id: IndikatorId; name: string; kurz: string;
  /** Umschlagbereich; bei Gemischen der ganze Bereich */
  von: number; bis: number;
  /** Namen der Farben von sauer nach basisch, mit der oberen Grenze */
  namen: { bis: number; name: string }[];
  info: string;
} & ({ sauer: RGB; basisch: RGB; pk: number } | { stufen: Stufe[] });

export const INDIKATOREN: Record<IndikatorId, Indikator> = {
  universal: {
    id: "universal", name: "Universalindikator", kurz: "Universal", von: 1, bis: 14,
    stufen: [
      { pH: 0, farbe: [201, 24, 38] }, { pH: 2, farbe: [226, 52, 36] }, { pH: 3, farbe: [238, 96, 32] }, { pH: 4, farbe: [245, 140, 30] },
      { pH: 5, farbe: [248, 184, 34] }, { pH: 6, farbe: [226, 206, 44] }, { pH: 7, farbe: [116, 184, 62] }, { pH: 8, farbe: [32, 146, 84] },
      { pH: 9, farbe: [16, 128, 128] }, { pH: 10, farbe: [26, 98, 168] }, { pH: 11, farbe: [48, 72, 170] }, { pH: 12, farbe: [80, 54, 158] },
      { pH: 14, farbe: [98, 32, 128] },
    ],
    namen: [{ bis: 2.5, name: "rot" }, { bis: 4.5, name: "orange" }, { bis: 6.4, name: "gelb" }, { bis: 8.5, name: "grün" }, { bis: 11.4, name: "blau" }, { bis: 99, name: "violett" }],
    info: "Ein Gemisch aus mehreren Indikatoren. Er zeigt fast jeden pH-Wert mit einer eigenen Farbe.",
  },
  rotkohl: {
    id: "rotkohl", name: "Rotkohlsaft", kurz: "Rotkohl", von: 1, bis: 14,
    stufen: [
      { pH: 0, farbe: [208, 22, 54] }, { pH: 2, farbe: [216, 38, 84] }, { pH: 4, farbe: [206, 74, 138] }, { pH: 6, farbe: [142, 84, 166] },
      { pH: 7, farbe: [98, 86, 176] }, { pH: 8, farbe: [50, 104, 184] }, { pH: 9, farbe: [28, 128, 158] }, { pH: 10, farbe: [30, 146, 118] },
      { pH: 12, farbe: [112, 170, 60] }, { pH: 13.2, farbe: [220, 196, 48] }, { pH: 14, farbe: [232, 200, 44] },
    ],
    namen: [{ bis: 2.9, name: "rot" }, { bis: 5.2, name: "rosa" }, { bis: 7.4, name: "violett" }, { bis: 8.8, name: "blau" }, { bis: 9.6, name: "blaugrün" }, { bis: 12.6, name: "grün" }, { bis: 99, name: "gelb" }],
    info: "Der Farbstoff aus dem Gemüse. Darum heißt es mit Apfel und Essig gekocht Rotkohl und mit Natron Blaukraut.",
  },
  lackmus: {
    id: "lackmus", name: "Lackmus", kurz: "Lackmus", von: 5, bis: 8, sauer: [214, 48, 66], basisch: [52, 78, 190], pk: 6.5,
    namen: [{ bis: 5.4, name: "rot" }, { bis: 7.6, name: "violett" }, { bis: 99, name: "blau" }],
    info: "Aus Flechten gewonnen und seit Jahrhunderten in Gebrauch. Er sagt nur: sauer oder basisch.",
  },
  btb: {
    id: "btb", name: "Bromthymolblau", kurz: "Bromthymolblau", von: 6, bis: 7.6, sauer: [240, 196, 28], basisch: [28, 96, 200], pk: 7,
    namen: [{ bis: 6.1, name: "gelb" }, { bis: 6.7, name: "gelbgrün" }, { bis: 7.3, name: "grün" }, { bis: 7.8, name: "blaugrün" }, { bis: 99, name: "blau" }],
    info: "Schlägt ziemlich genau bei neutral um: Grün heißt fast 7.",
  },
  phenol: {
    id: "phenol", name: "Phenolphthalein", kurz: "Phenolphthalein", von: 8.2, bis: 10, sauer: [246, 250, 252], basisch: [222, 22, 126], pk: 9.2,
    namen: [{ bis: 8.2, name: "farblos" }, { bis: 9, name: "blassrosa" }, { bis: 99, name: "pink" }],
    info: "Farblos, bis die Lösung basisch wird. Ob sie vorher sauer oder neutral war, verrät es nicht.",
  },
  methyl: {
    id: "methyl", name: "Methylorange", kurz: "Methylorange", von: 3.1, bis: 4.4, sauer: [218, 40, 44], basisch: [246, 190, 36], pk: 3.7,
    namen: [{ bis: 3.1, name: "rot" }, { bis: 4.4, name: "orange" }, { bis: 99, name: "gelb" }],
    info: "Schlägt schon im Sauren um. Gelb heißt nicht basisch, sondern nur: nicht stark sauer.",
  },
};
export const INDIKATOR_LISTE = Object.values(INDIKATOREN);

const klemme = (x: number) => Math.max(0, Math.min(1, x));

export function farbe(id: IndikatorId, pH: number): RGB {
  const ind = INDIKATOREN[id];
  if ("stufen" in ind) {
    const s = ind.stufen;
    if (pH <= s[0].pH) return s[0].farbe;
    const i = s.findIndex(x => x.pH >= pH);
    if (i < 0) return s[s.length - 1].farbe;
    const a = s[i - 1], b = s[i], t = (pH - a.pH) / (b.pH - a.pH);
    return a.farbe.map((x, k) => Math.round(x + (b.farbe[k] - x) * t)) as RGB;
  }
  const f = 1 / (1 + 10 ** (ind.pk - pH));
  return ind.sauer.map((x, k) => Math.round(255 * klemme((x / 255) ** (1 - f) * (ind.basisch[k] / 255) ** f))) as RGB;
}

export const css = ([r, g, b]: RGB, a = 1) => (a === 1 ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / ${a})`);

/** Name der Farbe: Wer Farben schlecht unterscheidet, liest sie. */
export const farbName = (id: IndikatorId, pH: number) => INDIKATOREN[id].namen.find(n => pH <= n.bis)!.name;

/** Alle pH-Werte, bei denen der Indikator dieselbe Farbe nennt: so viel weiß man nach einem Blick. */
export function bereich(id: IndikatorId, pH: number): [number, number] {
  const n = INDIKATOREN[id].namen, i = n.findIndex(x => pH <= x.bis);
  return [i ? n[i - 1].bis : 0, Math.min(14, n[i].bis)];
}

/** Was mehrere Blicke zusammen verraten; null, wenn sie sich widersprechen. */
export function schnitt(bereiche: [number, number][]): [number, number] | null {
  const von = Math.max(0, ...bereiche.map(b => b[0])), bis = Math.min(14, ...bereiche.map(b => b[1]));
  return von < bis ? [von, bis] : null;
}
