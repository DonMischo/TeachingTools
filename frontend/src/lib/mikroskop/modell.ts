/** Ein Modell für alle Zoomstufen: Fotosyntheserate und Teilchen-Haushalt eines Blattes. */

export interface Umwelt { licht: number; co2: number; temp: number }

export const STANDARD: Umwelt = { licht: 800, co2: 420, temp: 22 };
export const GRENZEN: Record<keyof Umwelt, { min: number; max: number; step: number }> = {
  licht: { min: 0, max: 2000, step: 10 },
  co2: { min: 100, max: 1200, step: 10 },
  temp: { min: 0, max: 45, step: 1 },
};

/** Zellatmung in µmol CO₂/m²s. */
export function atmung(T: number, shade?: boolean): number {
  const R0 = shade ? .4 : 1.3;
  return R0 * Math.pow(2, (T - 20) / 10);
}

/** Netto-Fotosynthese in µmol CO₂/m²s, für Sonnen- oder Schattenblatt. */
export function rate(I: number, co2: number, T: number, shade?: boolean): number {
  const Pm0 = shade ? 5 : 13, alpha = shade ? .06 : .05;
  const fC = (co2 / (co2 + 300)) / (420 / 720);
  const fT = T <= 25 ? Math.exp(-Math.pow((T - 25) / 13, 2)) : Math.exp(-Math.pow((T - 25) / 9, 2));
  const Pm = Pm0 * fC * fT, Rd = atmung(T, shade);
  return Pm * (1 - Math.exp(-alpha * I / Math.max(.01, Pm))) - Rd;
}

export function brutto(u: Umwelt, shade?: boolean): number {
  return Math.max(0, rate(u.licht, u.co2, u.temp, shade) + atmung(u.temp, shade));
}

/** Licht, bei dem sich Aufbau und Atmung die Waage halten; null, wenn es dafür nie reicht. */
export function kompensation(co2: number, T: number): number | null {
  let unten = GRENZEN.licht.min, oben = GRENZEN.licht.max;
  if (rate(oben, co2, T) < 0) return null;
  for (let i = 0; i < 50; i++) {
    const mitte = (unten + oben) / 2;
    if (rate(mitte, co2, T) < 0) unten = mitte; else oben = mitte;
  }
  return oben;
}

const begrenzt = (x: number) => Math.min(1, Math.max(0, x));

/** Weite der Spaltöffnung, 0..1. */
export function oeffnung(u: Umwelt): number {
  const hell = 1 - Math.exp(-Math.max(0, u.licht) / 170);
  const vielCo2 = 1 - .25 * begrenzt((u.co2 - 420) / 780);
  const h = begrenzt((u.temp - 38) / 6);
  const hitze = 1 - h * h * (3 - 2 * h);
  return .08 + .92 * hell * vielCo2 * hitze;
}

export type EreignisArt =
  | "co2Rein" | "co2Raus" | "o2Raus" | "o2Rein" | "wasserRein" | "dampfRaus" | "fixiert" | "veratmet"
  | "zuckerFertig" | "zuckerZerlegt" | "staerkeAuf" | "staerkeAb" | "zuckerRaus" | "zuckerRein";

export interface Haushalt {
  /** im Blatt */
  co2: number; wasser: number; o2: number; baustein: number; zucker: number; staerke: number;
  /** Netto über die Blattgrenze: + = hinein, − = hinaus */
  netto: { co2: number; wasser: number; o2: number; zucker: number };
  /** angefangene Bruchteile von Ereignissen */
  offen: { fix: number; atem: number; dampf: number };
  /** Zucker seit Beginn: fertig gebaut und wieder zerlegt */
  gebaut: number; verbraucht: number;
}

/** Fixierungen je Sekunde und je µmol/m²s Brutto-Rate; gilt auch für die Atmung. */
export const SYMBOLE_PRO_SEKUNDE = 0.1;
export const STAERKE_MAX = 12;
export const SOLL = { co2: 6, o2: 6, wasser: 10 };
/** 1 s hier = 10 min im Blatt */
export const ZEITRAFFER = 600;
const DAMPF_PRO_SEKUNDE = 1.5;
const DT_MAX = .25;

export function neuerHaushalt(): Haushalt {
  return {
    ...SOLL, baustein: 0, zucker: 0, staerke: 4,
    netto: { co2: 0, wasser: 0, o2: 0, zucker: 0 },
    offen: { fix: 0, atem: 0, dampf: 0 },
    gebaut: 0, verbraucht: 0,
  };
}

export function schritt(alt: Haushalt, u: Umwelt, dt: number): { h: Haushalt; ereignisse: EreignisArt[] } {
  const h: Haushalt = { ...alt, netto: { ...alt.netto }, offen: { ...alt.offen } };
  const ereignisse: EreignisArt[] = [];
  const zeit = Math.min(DT_MAX, Math.max(0, dt));
  const imPlus = rate(u.licht, u.co2, u.temp) > 0;

  const tue = (art: EreignisArt) => {
    ereignisse.push(art);
    switch (art) {
      case "co2Rein": h.co2++; h.netto.co2++; break;
      case "co2Raus": h.co2--; h.netto.co2--; break;
      case "o2Rein": h.o2++; h.netto.o2++; break;
      case "o2Raus": h.o2--; h.netto.o2--; break;
      case "wasserRein": h.wasser++; h.netto.wasser++; break;
      case "dampfRaus": h.wasser--; h.netto.wasser--; break;
      case "zuckerRein": h.zucker++; h.netto.zucker++; break;
      case "zuckerRaus": h.zucker--; h.netto.zucker--; break;
      case "fixiert": h.co2--; h.wasser--; h.baustein++; h.o2++; break;
      case "veratmet": h.baustein--; h.o2--; h.co2++; h.wasser++; break;
      case "zuckerFertig": h.baustein -= 6; h.zucker++; h.gebaut++; break;
      case "zuckerZerlegt": h.zucker--; h.baustein += 6; h.verbraucht++; break;
      case "staerkeAuf": h.zucker--; h.staerke++; h.wasser++; break;
      case "staerkeAb": h.staerke--; h.wasser--; h.zucker++; break;
    }
  };
  const staerkeLoesen = () => {
    if (h.wasser < 1) tue("wasserRein");
    tue("staerkeAb");
  };

  h.offen.fix += brutto(u) * SYMBOLE_PRO_SEKUNDE * zeit;
  h.offen.atem += atmung(u.temp) * SYMBOLE_PRO_SEKUNDE * zeit;
  h.offen.dampf += oeffnung(u) * DAMPF_PRO_SEKUNDE * zeit;

  while (h.offen.fix >= 1 && h.co2 > 0 && h.wasser > 0) {
    h.offen.fix--;
    tue("fixiert");
    if (h.baustein < 6) continue;
    tue("zuckerFertig");
    if (!imPlus) continue;
    // abwechselnd in den Speicher und aus dem Blatt
    if (h.gebaut % 2 === 1 && h.staerke < STAERKE_MAX) tue("staerkeAuf");
    else tue("zuckerRaus");
  }

  while (h.offen.atem >= 1 && h.o2 > 0) {
    if (h.baustein === 0) {
      // Im Licht wartet die Atmung auf den nächsten frischen Baustein.
      if (imPlus) break;
      if (h.zucker === 0) {
        if (h.staerke > 0) {
          staerkeLoesen();
          // Nachts geht nebenbei etwas Stärke als Zucker an den Baum.
          if (h.verbraucht % 2 === 1 && h.staerke > 0) { staerkeLoesen(); tue("zuckerRaus"); }
        } else tue("zuckerRein");
      }
      tue("zuckerZerlegt");
    }
    h.offen.atem--;
    tue("veratmet");
  }
  // kein Stau, der sich später auf einmal entlädt
  h.offen.fix = Math.min(h.offen.fix, 2);
  h.offen.atem = Math.min(h.offen.atem, 2);

  if (h.offen.dampf >= 1) {
    h.offen.dampf--;
    if (h.wasser > 0) tue("dampfRaus");
  }

  if (h.co2 < SOLL.co2) tue("co2Rein"); else if (h.co2 > SOLL.co2) tue("co2Raus");
  if (h.o2 < SOLL.o2) tue("o2Rein"); else if (h.o2 > SOLL.o2) tue("o2Raus");
  if (h.wasser < SOLL.wasser) tue("wasserRein"); else if (h.wasser > SOLL.wasser) tue("dampfRaus");

  return { h, ereignisse };
}

/** Atome im Blatt minus netto Hereingekommenes: bleibt für immer gleich. */
export function atome(h: Haushalt): { C: number; H: number; O: number } {
  const n = h.netto;
  const co2 = h.co2 - n.co2, wasser = h.wasser - n.wasser, o2 = h.o2 - n.o2;
  const zucker = h.zucker - n.zucker;
  return {
    C: co2 + h.baustein + 6 * zucker + 6 * h.staerke,
    H: 2 * wasser + 2 * h.baustein + 12 * zucker + 10 * h.staerke,
    O: 2 * co2 + wasser + 2 * o2 + h.baustein + 6 * zucker + 5 * h.staerke,
  };
}

/** Netto-Gasstrom des Sonnenblatts in µmol CO₂/m²s. */
export function gasstrom(u: Umwelt): number {
  return rate(u.licht, u.co2, u.temp);
}

export function lageText(u: Umwelt): string {
  const r = gasstrom(u);
  if (Math.abs(r) < .3) return "Gleichstand: Die Atmung verbraucht etwa so viel, wie die Fotosynthese aufbaut.";
  return r > 0
    ? "Zucker im Plus: Das Blatt nimmt CO₂ auf und gibt Sauerstoff ab."
    : "Die Atmung überwiegt: Das Blatt nimmt Sauerstoff auf und gibt CO₂ ab.";
}

/** Welcher Regler brächte gerade am meisten, wenn man ihn um ein Zehntel verstellt? */
export function engpass(u: Umwelt): keyof Umwelt {
  const jetzt = gasstrom(u);
  const k = kompensation(u.co2, u.temp);
  if (jetzt <= 0 && k !== null && u.licht <= k) return "licht";
  const zehntel = (s: keyof Umwelt) => (GRENZEN[s].max - GRENZEN[s].min) / 10;
  const mehr = (s: "licht" | "co2") => Math.min(GRENZEN[s].max, u[s] + zehntel(s));
  const temp = u.temp < 25 ? Math.min(25, u.temp + zehntel("temp")) : Math.max(25, u.temp - zehntel("temp"));
  const gewinn: Record<keyof Umwelt, number> = {
    licht: gasstrom({ ...u, licht: mehr("licht") }) - jetzt,
    co2: gasstrom({ ...u, co2: mehr("co2") }) - jetzt,
    temp: gasstrom({ ...u, temp }) - jetzt,
  };
  return (["co2", "temp"] as const).reduce<keyof Umwelt>((best, s) => (gewinn[s] > gewinn[best] ? s : best), "licht");
}

/** So viele echte Moleküle stehen für ein gezeichnetes Zeichen. */
export function symbolWert(flaecheM2: number): number {
  return flaecheM2 * 1e-6 * ZEITRAFFER / SYMBOLE_PRO_SEKUNDE * 6.022e23;
}
