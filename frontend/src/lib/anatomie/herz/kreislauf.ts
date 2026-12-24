/** Der Blutkreislauf als Rechnung: Verteilung in Ruhe und beim Sport, Wege und Stationen der Blutkörperchen. */
export type Pt = [number, number];
export type Lage = "ruhe" | "sport";
export type Ziel = "gehirn" | "bauch" | "niere" | "muskeln" | "rest";

export const ZIELE: { id: Ziel; name: string }[] = [
  { id: "gehirn", name: "Gehirn" }, { id: "bauch", name: "Darm und Leber" }, { id: "niere", name: "Nieren" },
  { id: "muskeln", name: "Muskeln" }, { id: "rest", name: "Haut, Herz, Knochen und Rest" },
];
/** Gerundete Lehrbuchwerte in Prozent; je Lage zusammen 100. */
export const ANTEILE: Record<Lage, Record<Ziel, number>> = {
  ruhe: { gehirn: 15, bauch: 25, niere: 20, muskeln: 20, rest: 20 },
  sport: { gehirn: 4, bauch: 4, niere: 3, muskeln: 80, rest: 9 },
};
export const LITER: Record<Lage, number> = { ruhe: 5, sport: 20 };

/** Verteilt `n` Blutkörperchen nach den Anteilen (größte Reste zuerst). */
export function verteile(n: number, lage: Lage): Record<Ziel, number> {
  const genau = ZIELE.map(z => ({ id: z.id, w: (ANTEILE[lage][z.id] / 100) * n }));
  const aus = Object.fromEntries(genau.map(g => [g.id, Math.floor(g.w)])) as Record<Ziel, number>;
  let fehlt = n - Object.values(aus).reduce((a, b) => a + b, 0);
  for (const g of [...genau].sort((a, b) => (b.w % 1) - (a.w % 1))) if (fehlt-- > 0) aus[g.id]++;
  return aus;
}

/** Höhe der Kapillarbetten im Bild. */
export const BETT = { leber: 182, darm: 213, niere: 243, muskeln: 272, rest: 301 } as const;
export const ADER_X = 206, VENE_X = 34;

/** Wohin ein Körperchen im Körper fließt; der Bauch hat zwei Wege (über den Darm oder direkt zur Leber). */
export type Weg = "gehirn" | "darm" | "leber" | "niere" | "muskeln" | "rest";
export const wegZiel = (w: Weg): Ziel => (w === "darm" || w === "leber" ? "bauch" : w);

export const STATIONEN = [
  { kurz: "Hohlvene", text: "Das Blut aus dem Körper sammelt sich in den Körpervenen. Die obere und die untere Hohlvene bringen es zum Herzen." },
  { kurz: "Rechter Vorhof", text: "Der rechte Vorhof sammelt das Blut mit wenig Sauerstoff und drückt es in die rechte Kammer." },
  { kurz: "Rechte Kammer", text: "Die rechte Kammer pumpt das Blut in die Lungenarterie." },
  { kurz: "Lungenarterie", text: "Sie heißt Arterie, weil sie vom Herzen wegführt. Trotzdem hat ihr Blut wenig Sauerstoff." },
  { kurz: "Lungenbläschen", text: "In den Haargefäßen um die Lungenbläschen nimmt das Blut Sauerstoff auf und gibt Kohlenstoffdioxid ab." },
  { kurz: "Lungenvene", text: "Die Lungenvenen bringen das Blut mit viel Sauerstoff zum Herzen zurück." },
  { kurz: "Linker Vorhof", text: "Der linke Vorhof sammelt das Blut und drückt es in die linke Kammer." },
  { kurz: "Linke Kammer", text: "Die linke Kammer hat die dickste Wand. Sie pumpt das Blut in den ganzen Körper." },
  { kurz: "Aorta", text: "Die Aorta ist die größte Schlagader. Von ihr zweigen die Wege zu den Organen ab." },
  { kurz: "Organe", text: "In den Haargefäßen gibt das Blut Sauerstoff und Nährstoffe ab und nimmt Kohlenstoffdioxid auf." },
] as const;

const VON_DER_LUNGE: Record<"links" | "rechts", { hin: Pt[]; zurueck: Pt[] }> = {
  // Seite im Bild
  links: { hin: [[115, 98], [96, 84], [84, 76]], zurueck: [[56, 90], [62, 107], [100, 107], [134, 108]] },
  rechts: { hin: [[115, 98], [144, 84], [156, 76]], zurueck: [[184, 90], [178, 106], [146, 118]] },
};

/** Linker Vorhof, linke Kammer, Ausgang, Bogen. */
const oben: Pt[] = [[139, 122], [135, 148], [126, 142], [126, 112], [136, 101]];
function imKoerper(w: Weg): { hin: Pt[]; bett: Pt; zurueck: Pt[] } {
  if (w === "gehirn") return { hin: [...oben, [148, 56], [138, 27]], bett: [120, 24], zurueck: [[102, 26], [66, 40], [VENE_X, 70], [VENE_X, 110], [52, 118], [98, 119]] };
  const ab: Pt[] = [...oben, [164, 99], [190, 104], [ADER_X, 118]];
  const heim = (y: number): Pt[] => [[VENE_X, y], [VENE_X, 146], [52, 130], [98, 126]];
  // Die Lebervene verlässt die Leber oben links.
  const lebervene: Pt[] = [[82, 171], [60, 164], ...heim(162)];
  if (w === "darm") return {
    hin: [...ab, [ADER_X, BETT.darm], [172, BETT.darm]], bett: [120, BETT.darm],
    zurueck: [[72, BETT.darm], [56, 199], [70, BETT.leber + 4], [120, BETT.leber], ...lebervene],
  };
  const y = BETT[w];
  return { hin: [...ab, [ADER_X, y], [170, y]], bett: [120, y], zurueck: w === "leber" ? lebervene : [[72, y], ...heim(y)] };
}

export type Umlauf = { punkte: Pt[]; laenge: number[]; gesamt: number; rot: [number, number]; stationen: number[] };

/** Ein ganzer Umlauf ab dem rechten Vorhof. */
export function umlauf(seite: "links" | "rechts", weg: Weg): Umlauf {
  const lunge = VON_DER_LUNGE[seite], koerper = imKoerper(weg);
  const lungenbett: Pt = seite === "links" ? [68, 80] : [172, 80];
  const punkte: Pt[] = [[102, 122], [104, 148], [115, 142], ...lunge.hin, lungenbett, ...lunge.zurueck, [139, 122], ...koerper.hin.slice(1), koerper.bett, ...koerper.zurueck, [102, 122]];
  const laenge = [0];
  for (let i = 1; i < punkte.length; i++) laenge.push(laenge[i - 1] + Math.hypot(punkte[i][0] - punkte[i - 1][0], punkte[i][1] - punkte[i - 1][1]));
  const iLunge = 3 + lunge.hin.length, iLA = iLunge + lunge.zurueck.length + 1;
  const iBett = iLA + koerper.hin.length;
  const gesamt = laenge[laenge.length - 1];
  return {
    punkte, laenge, gesamt, rot: [laenge[iLunge], laenge[iBett]],
    stationen: [
      gesamt - 34, 0, laenge[1], laenge[4], laenge[iLunge], laenge[iLunge + 2], laenge[iLA], laenge[iLA + 1], laenge[iLA + 4], laenge[iBett],
    ],
  };
}

export function ort(u: Umlauf, s: number): { p: Pt; rot: boolean } {
  const w = ((s % u.gesamt) + u.gesamt) % u.gesamt;
  let i = 1;
  while (i < u.punkte.length - 1 && u.laenge[i] < w) i++;
  const a = u.punkte[i - 1], b = u.punkte[i], t = (w - u.laenge[i - 1]) / (u.laenge[i] - u.laenge[i - 1] || 1);
  return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], rot: w >= u.rot[0] && w < u.rot[1] };
}

export const KOERPERCHEN = 90;
const geschwindigkeit: Record<Lage, number> = { ruhe: 28, sport: 70 };
const umlaeufe = new Map<string, Umlauf>();
const merke = (seite: "links" | "rechts", weg: Weg) => {
  const k = seite + weg;
  let u = umlaeufe.get(k);
  if (!u) umlaeufe.set(k, u = umlauf(seite, weg));
  return u;
};

/** Alle wandernden Blutkörperchen zur Zeit `uhr` (s). */
export function koerperchen(uhr: number, lage: Lage): { p: Pt; rot: boolean; weg: Weg }[] {
  const zahl = verteile(KOERPERCHEN, lage);
  return ZIELE.flatMap(z => Array.from({ length: zahl[z.id] }, (_, k) => {
    // Ein Viertel des Bauchblutes geht direkt über die Leberarterie.
    const weg: Weg = z.id === "bauch" ? (k % 4 === 3 ? "leber" : "darm") : z.id;
    const u = merke(k % 2 ? "rechts" : "links", weg);
    // Goldener Schnitt: gleichmäßig verteilt, ohne dass alle im Gleichschritt laufen.
    const o = ort(u, uhr * geschwindigkeit[lage] + ((k * 0.618 + ZIELE.indexOf(z) * 0.137) % 1) * u.gesamt);
    return { ...o, weg };
  }));
}
