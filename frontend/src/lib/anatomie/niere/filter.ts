/**
 * Modell zum Blatt »Ein Nephron«: Teilchen werden im Nierenkörperchen abgefiltert, wandern durch das Kanälchen,
 * gehen unterwegs zurück ins Blut oder kommen als Urin unten an. Fest gesät, ohne Zufall von außen.
 */
export const STOFFE = ["wasser", "salz", "glukose", "harnstoff"] as const;
export type Stoff = (typeof STOFFE)[number];

/** Grenzen der Abschnitte auf dem Weg u = 0 … 1: erstes Kanälchen, Henle-Schleife, zweites Kanälchen, Sammelrohr. */
export const GRENZEN = [0, 0.32, 0.62, 0.76, 1];

/** Anteil des Wassers aus dem Filtrat, der je Trinkstufe (wenig … viel) im Urin landet. Größer als in echt, sonst sähe man nichts. */
export const WASSER_URIN = [0.02, 0.03, 0.045, 0.07, 0.1];

/** Von dem, was in einem Abschnitt ankommt, geht dieser Anteil dort zurück ins Blut (Sammelrohr beim Wasser: je nach Trinkstufe). */
function anteil(stoff: Stoff, abschnitt: number, trinken: number): number {
  if (stoff === "glukose") return abschnitt === 0 ? 1 : 0;
  if (stoff === "harnstoff") return abschnitt === 0 ? 0.5 : 0;
  if (stoff === "salz") return [0.67, 0.6, 0.5, 0.6][abschnitt];
  const vorher = [0.67, 0.45, 0.3];
  return abschnitt < 3 ? vorher[abschnitt] : 1 - WASSER_URIN[trinken] / vorher.reduce((r, a) => r * (1 - a), 1);
}

/** Neue Teilchen je Takt. */
const ZUFLUSS: Record<Stoff, number> = { wasser: 0.45, salz: 0.17, glukose: 0.12, harnstoff: 0.12 };
const WEG_JE_TAKT = 1 / 270;

export type Teilchen = {
  art: Stoff;
  /** Stelle auf dem Weg; unter 0: noch in der Bowman-Kapsel */
  u: number;
  /** quer im Rohr, −1 … 1 */
  versatz: number;
  /** hier geht es zurück ins Blut (2 = gar nicht in diesem Abschnitt) */
  aus: number;
  /** 0 = im Rohr, darüber: auf dem Weg durch die Wand (bis 1) */
  zurueck: number;
};
type Zaehler = Record<Stoff, number>;
export type Zustand = {
  takt: number;
  saat: number;
  teilchen: Teilchen[];
  /** angesparte Bruchteile: Zufluss und Anteile, damit die Zahlen genau stimmen */
  spar: Record<string, number>;
  filtriert: Zaehler;
  zurueck: Zaehler;
  urin: Zaehler;
};

const leer = (): Zaehler => ({ wasser: 0, salz: 0, glukose: 0, harnstoff: 0 });

export const anfang = (saat = 1): Zustand => ({ takt: 0, saat, teilchen: [], spar: {}, filtriert: leer(), zurueck: leer(), urin: leer() });

export const imRohr = (s: Zustand, art: Stoff) => s.teilchen.filter(t => t.art === art && !t.zurueck).length;

export function schritt(s: Zustand, trinken: number): Zustand {
  let saat = s.saat;
  const zufall = () => (saat = (Math.imul(saat, 48271) >>> 0) % 2147483647) / 2147483647;
  const spar = { ...s.spar };
  const voll = (schluessel: string, dazu: number) => {
    spar[schluessel] = (spar[schluessel] ?? 0) + dazu;
    if (spar[schluessel] < 0.999) return false;
    spar[schluessel] -= 1;
    return true;
  };
  const filtriert = { ...s.filtriert }, zurueck = { ...s.zurueck }, urin = { ...s.urin };
  const teilchen: Teilchen[] = [];
  for (const t of s.teilchen) {
    if (t.zurueck) {
      if (t.zurueck < 0.9) teilchen.push({ ...t, zurueck: t.zurueck + 0.12 });
      continue;
    }
    const u = t.u + WEG_JE_TAKT;
    if (u >= 1) { urin[t.art]++; continue; }
    let { aus } = t;
    // Beim Eintritt in einen Abschnitt steht fest, ob und wo es dort zurückgeht.
    const a = GRENZEN.findIndex((g, i) => i < 4 && t.u < g && u >= g);
    if (a >= 0 && voll(`${t.art}${a}`, anteil(t.art, a, trinken))) {
      aus = GRENZEN[a] + (0.08 + 0.84 * zufall()) * (GRENZEN[a + 1] - GRENZEN[a]);
    }
    if (u >= aus) { zurueck[t.art]++; teilchen.push({ ...t, u: aus, aus, zurueck: 0.12 }); }
    else teilchen.push({ ...t, u, aus });
  }
  for (const art of STOFFE) {
    if (!voll(art, ZUFLUSS[art])) continue;
    filtriert[art]++;
    teilchen.push({ art, u: -0.03 - zufall() * 0.01, versatz: zufall() * 2 - 1, aus: 2, zurueck: 0 });
  }
  return { takt: s.takt + 1, saat, teilchen, spar, filtriert, zurueck, urin };
}
