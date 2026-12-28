/**
 * Strahlungshaushalt der Erde als Rechnung mit einer Oberfläche und einer Lufthülle.
 *
 * Rein:  Sonne · (1 − Albedo)            Raus: (1 − zurückgehalten) · σ · T⁴
 *
 * Geeicht am heutigen Haushalt (IPCC AR6, WG I, Abb. 7.2, W/m²): 340 rein, 100 zurückgeworfen, 80 in der
 * Luft und 160 am Boden aufgenommen, 398 Wärmestrahlung des Bodens, 342 Gegenstrahlung, 82 Verdunstung,
 * 21 aufsteigende warme Luft, 239 Wärmestrahlung ins All.
 */
export const SIGMA = 5.670374e-8;
/** Sonnenstrahlung auf jeden Quadratmeter, über Kugel und Tag gemittelt (W/m²) */
export const SONNE = 340;
export const NULLPUNKT = 273.15;

export const waerme = (tCelsius: number) => SIGMA * (tCelsius + NULLPUNKT) ** 4;
export const temperaturZu = (wm2: number) => (wm2 / SIGMA) ** 0.25 - NULLPUNKT;

export type FlaecheId = "meer" | "eis" | "wueste" | "wald" | "gras" | "stadt";
export const FLAECHEN: { id: FlaecheId; name: string; icon: string; albedo: number; farbe: string }[] = [
  { id: "meer", name: "Offenes Meer", icon: "🌊", albedo: 0.06, farbe: "#1d4e89" },
  { id: "eis", name: "Eis und Schnee", icon: "🧊", albedo: 0.7, farbe: "#e8f4fb" },
  { id: "wueste", name: "Wüste", icon: "🏜️", albedo: 0.4, farbe: "#dfb36a" },
  { id: "wald", name: "Wald", icon: "🌲", albedo: 0.12, farbe: "#2f6b3a" },
  { id: "gras", name: "Wiese und Acker", icon: "🌾", albedo: 0.22, farbe: "#8fb350" },
  { id: "stadt", name: "Asphalt und Dächer", icon: "🏙️", albedo: 0.12, farbe: "#6b7280" },
];
export type Anteile = Record<FlaecheId, number>;
/** heutige Erdoberfläche, gerundet, zusammen 100 % */
export const HEUTE_FLAECHEN: Anteile = { meer: 66, eis: 9, wueste: 6, wald: 8, gras: 10, stadt: 1 };

/** Anteile auf zusammen 100 % bringen: `id` bekommt `wert`, die übrigen teilen sich den Rest im alten Verhältnis. */
export function stelleAnteil(alt: Anteile, id: FlaecheId, wert: number): Anteile {
  const w = Math.min(100, Math.max(0, wert));
  const andere = FLAECHEN.filter(f => f.id !== id).map(f => f.id);
  const summe = andere.reduce((s, f) => s + alt[f], 0);
  const neu = { ...alt, [id]: w };
  for (const f of andere) neu[f] = summe > 0 ? (alt[f] / summe) * (100 - w) : (100 - w) / andere.length;
  return neu;
}
/** Albedo des Bodens: Mittel über die Flächen */
export const bodenAlbedo = (a: Anteile) => FLAECHEN.reduce((s, f) => s + (a[f.id] / 100) * f.albedo, 0);

export type Regler = {
  /** Sonne in % von heute */ sonne: number;
  flaechen: Anteile;
  /** Wolken in % von heute */ wolken: number;
  /** Anteil der Wärmestrahlung, den Gase zurückhalten (%), ohne Wolken */ gase: number;
};
/** Wolken halten heute etwa 7 % der Wärmestrahlung zurück, Gase 32 %. */
const WOLKEN_WAERME = 7, GASE_HEUTE = 32;
export const HEUTE: Regler = { sonne: 100, flaechen: HEUTE_FLAECHEN, wolken: 100, gase: GASE_HEUTE };

const BODEN_HEUTE = bodenAlbedo(HEUTE_FLAECHEN);
/** Anteil, den Luft und Wolken zurückwerfen */
const lichtOben = (r: Regler) => 0.22 * (r.wolken / 100);
/** Wie viel Licht am Boden zählt: mehr Wolken, weniger Einfluss des Bodens. Heute wirft der Boden 25 von 340 zurück. */
const lichtUnten = (r: Regler) => (25 / SONNE / BODEN_HEUTE) * (1 + 0.7 * (1 - r.wolken / 100));
/** Albedo der ganzen Erde, vom All aus gesehen */
export const albedo = (r: Regler) => Math.min(0.9, lichtOben(r) + lichtUnten(r) * bodenAlbedo(r.flaechen));
/** Anteil der Wärmestrahlung des Bodens, der nicht ins All kommt (0…1). Ohne Wasserdampf halten auch keine Wolken mehr Wärme. */
export const zurueckgehalten = (r: Regler) =>
  Math.min(0.95, (r.gase + ((WOLKEN_WAERME * r.wolken) / 100) * Math.min(1, r.gase / GASE_HEUTE)) / 100);

export const rein = (r: Regler) => SONNE * (r.sonne / 100) * (1 - albedo(r));
export const raus = (r: Regler, t: number) => (1 - zurueckgehalten(r)) * waerme(t);
/** Überschuss in W/m²: positiv heißt, die Erde erwärmt sich */
export const ueberschuss = (r: Regler, t: number) => rein(r) - raus(r, t);
/** Temperatur, bei der rein = raus gilt */
export const gleichgewicht = (r: Regler) => temperaturZu(rein(r) / (1 - zurueckgehalten(r)));

/** Wärmekapazität der oberen Meeresschicht: 1 W/m² Überschuss erwärmt sie in einem Jahr um 1/8 °C. */
export const TRAEGHEIT = 8;
export function schritt(r: Regler, t: number, jahre: number): number {
  const n = Math.max(1, Math.ceil(jahre / 0.5));
  for (let i = 0; i < n; i++) t += (ueberschuss(r, t) / TRAEGHEIT) * (jahre / n);
  return t;
}

export type Fluesse = {
  sonne: number; zurueckLuft: number; zurueckBoden: number; luftNimmt: number; bodenNimmt: number;
  bodenStrahlt: number; durchFenster: number; gegen: number; verdunstung: number; luftWarm: number; insAll: number;
};
/** Alle Pfeile für das Bild (W/m²). Der Boden ist geschlossen: Was fehlt, steckt in `ueberschuss`. */
export function fluesse(r: Regler, t: number): Fluesse {
  const sonne = SONNE * (r.sonne / 100), zurueckLuft = sonne * lichtOben(r);
  const zurueckBoden = sonne * albedo(r) - zurueckLuft;
  const luftNimmt = (sonne - zurueckLuft - zurueckBoden) / 3;
  const bodenNimmt = sonne - zurueckLuft - zurueckBoden - luftNimmt;
  const bodenStrahlt = waerme(t), insAll = raus(r, t), g = zurueckgehalten(r);
  const durchFenster = bodenStrahlt * Math.max(0, 1 - g * 2.3);
  // Verdunstung und aufsteigende Luft wachsen mit der Wärme; ohne Lufthülle gibt es sie nicht.
  const luft = Math.min(1, g / 0.39), warm = Math.max(0, Math.min(2, (t + 30) / 45));
  const verdunstung = 82 * luft * warm, luftWarm = 21 * luft * warm;
  const gegen = Math.max(0, luftNimmt + (bodenStrahlt - insAll) + verdunstung + luftWarm);
  return { sonne, zurueckLuft, zurueckBoden, luftNimmt, bodenNimmt, bodenStrahlt, durchFenster, gegen, verdunstung, luftWarm, insAll };
}

export type Auftrag = {
  id: string; titel: string; frage: string; ziel: string;
  /** Startstellung */ start: Partial<Regler>;
  /** Welche Regler benutzt werden dürfen */ frei: ("sonne" | "flaechen" | "wolken" | "gase")[];
  erfuellt: (r: Regler, t: number) => boolean;
  merke: string;
};
const ruhig = (r: Regler, t: number) => Math.abs(ueberschuss(r, t)) < 1.5;
const zwischen = (x: number, a: number, b: number) => x >= a && x <= b;
export const AUFTRAEGE: Auftrag[] = [
  { id: "ohne", titel: "Erde ohne Treibhausgase", frage: "Nimm der Luft alle Treibhausgase und warte, bis rein und raus gleich sind. Wie kalt wird es?",
    ziel: "Gase auf 0, Haushalt ausgeglichen", start: {}, frei: ["gase"],
    erfuellt: (r, t) => r.gase === 0 && ruhig(r, t),
    merke: "Ohne Treibhausgase wäre es im Mittel rund 33 °C kälter. Dieser natürliche Treibhauseffekt macht die Erde bewohnbar." },
  { id: "plus", titel: "Ein kleiner Rest mehr", frage: "Halte nur 1 Prozentpunkt Wärmestrahlung mehr zurück als heute. Wie viel wärmer wird es, bis der Haushalt wieder stimmt?",
    ziel: "Gase auf 33, Haushalt ausgeglichen", start: {}, frei: ["gase"],
    erfuellt: (r, t) => r.gase === 33 && ruhig(r, t),
    merke: "Doppelt so viel CO₂ hält etwa 1 Prozentpunkt mehr zurück. Das allein macht gut 1 °C, mit den Rückkopplungen werden daraus etwa 3 °C." },
  { id: "ausgleich", titel: "Weiße Dächer gegen Gase", frage: "Die Gase stehen auf 35. Bring die Erde nur mit hellen und dunklen Flächen zurück auf 15 bis 16 °C.",
    ziel: "15 bis 16 °C bei Gase = 35", start: { gase: 35 }, frei: ["flaechen"],
    erfuellt: (r, t) => r.gase === 35 && zwischen(t, 15, 16) && ruhig(r, t),
    merke: "Helle Flächen kühlen, aber man bräuchte riesige: Für 3 Prozentpunkte Gase müsste sich ein großer Teil der Erde ändern." },
  { id: "wald", titel: "Schnee oder Wald?", frage: "Wird der Schnee im Norden von dunklem Wald verdeckt, nimmt die Erde mehr Licht auf. Senke Eis und Schnee auf 5 oder weniger und lies den Haushalt ab.",
    ziel: "Eis höchstens 5, Haushalt ausgeglichen", start: {}, frei: ["flaechen"],
    erfuellt: (r, t) => r.flaechen.eis <= 5 && ruhig(r, t),
    merke: "Weniger Eis heißt dunkler, dunkler heißt wärmer, wärmer heißt noch weniger Eis: eine Rückkopplung, die sich selbst verstärkt." },
  { id: "jung", titel: "Die junge Sonne", frage: "Vor drei Milliarden Jahren schien die Sonne nur mit 80 % ihrer heutigen Kraft, und trotzdem gab es flüssiges Wasser. Finde Gase, mit denen es 5 bis 25 °C warm ist.",
    ziel: "5 bis 25 °C bei Sonne = 80", start: { sonne: 80 }, frei: ["gase"],
    erfuellt: (r, t) => r.sonne === 80 && zwischen(t, 5, 25) && ruhig(r, t),
    merke: "Damals enthielt die Luft viel mehr Treibhausgase. Der Treibhauseffekt hat die schwache Sonne ausgeglichen." },
];
