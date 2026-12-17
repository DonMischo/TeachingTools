/** Was die Sim je Person im Konto merkt (useModulSpeicher, höchstens 16 kB: nur Symbole, keine Fotos). */
import type { Plan } from "./plan";
import type { Anzeige, Sprechweise } from "./zeit";

export type Hilfen = {
  /** Stundenzeiger rot, Minutenzeiger blau – die Zahlen am Rand in derselben Farbe */
  farbig: boolean;
  /** kleine Minutenzahlen 5, 10 … 60 außen am Rand */
  minutenzahlen: boolean;
  /** 13 bis 24 innen am Zifferblatt */
  zahlen24: boolean;
};
export const HILFEN_START: Hilfen = { farbig: true, minutenzahlen: false, zahlen24: false };

export type Einst = { anzeige: Anzeige; weise: Sprechweise; hilfen: Hilfen };
export const EINST_START: Einst = { anzeige: "24", weise: "nach", hilfen: HILFEN_START };

export type Stand = {
  einst: Einst;
  plan: Plan;
  /** abgehakte Schritte, gelten nur für `tag` (ISO-Datum) */
  erledigt: { tag: string; ids: string[] };
};
export const STAND_START: Stand = { einst: EINST_START, plan: [], erledigt: { tag: "", ids: [] } };

/** Gespeichertes aus älteren Ständen oder von Hand Verändertes auf eine sichere Form bringen. */
export function sauber(x: Partial<Stand> | undefined): Stand {
  const e = x?.einst;
  return {
    einst: {
      anzeige: e?.anzeige === "12" ? "12" : "24",
      weise: e?.weise === "viertel" || e?.weise === "digital" ? e.weise : "nach",
      hilfen: { ...HILFEN_START, ...(e?.hilfen ?? {}) },
    },
    plan: Array.isArray(x?.plan) ? x!.plan.filter(p => p && typeof p.akt === "string" && Number.isFinite(p.start) && Number.isFinite(p.dauer)).slice(0, 40) : [],
    erledigt: x?.erledigt && Array.isArray(x.erledigt.ids) ? x.erledigt : { tag: "", ids: [] },
  };
}
