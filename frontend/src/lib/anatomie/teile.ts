/** Alle Teile der Sim »Anatomie« zusammen, mit Namen und Suche. */
import { AUGE_TEILE } from "./auge/teile";
import { FORTPFLANZUNG_TEILE } from "./fortpflanzung/teile";
import { GEFAESSE } from "./gefaesse";
import { GEHIRN_TEILE } from "./gehirn/teile";
import { GELENK_TEILE } from "./gelenk/teile";
import { HAUT_TEILE } from "./haut/teile";
import { HERZ_TEILE } from "./herz/teile";
import { KNOCHEN, KNORPEL } from "./knochen";
import { KNOCHENINNEN_TEILE } from "./knocheninnen/teile";
import { LUNGE_TEILE } from "./lunge/teile";
import { BEGLEITER, MUSKELN } from "./muskeln";
import { NERVEN } from "./nerven";
import { NERVENZELLE_TEILE } from "./nervenzelle/teile";
import { NIERE_TEILE } from "./niere/teile";
import { OHR_TEILE } from "./ohr/teile";
import { ORGANE } from "./organe";
import type { Region, System, Teil } from "./typen";
import { VERDAUUNG_TEILE } from "./verdauung/teile";
import { ZAEHNE } from "./zaehne";
import { ZAHN_TEILE } from "./zahn/teile";

export const TEILE: Teil[] = [...KNOCHEN, ...KNORPEL, ...ZAEHNE, ...AUGE_TEILE, ...OHR_TEILE, ...MUSKELN, ...BEGLEITER, ...ORGANE, ...GEFAESSE, ...NERVEN, ...LUNGE_TEILE, ...HERZ_TEILE, ...GELENK_TEILE, ...VERDAUUNG_TEILE, ...NIERE_TEILE,
  ...GEHIRN_TEILE, ...NERVENZELLE_TEILE, ...HAUT_TEILE, ...ZAHN_TEILE, ...KNOCHENINNEN_TEILE, ...FORTPFLANZUNG_TEILE];

const NACH_ID = new Map(TEILE.map(t => [t.id, t]));
export const teil = (id: string): Teil => NACH_ID.get(id)!;

export type Namen = "alltag" | "fach";
export const name = (t: Teil, namen: Namen): string => (namen === "fach" ? t.la : t.alltag ?? t.de);

/** Ohne Groß/klein, Akzente und Umlautschreibweise: »schluessel« = »Schlüssel«. */
const schlicht = (s: string) =>
  s.toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/\p{M}/gu, "").replace(/([aou])e/g, "$1");

/** Sucht in deutschem, lateinischem und Alltagsnamen; Treffer am Wortanfang stehen vorn. */
export function suche(teile: Teil[], text: string): Teil[] {
  const s = schlicht(text.trim());
  if (!s) return teile;
  const rang = (t: Teil) => Math.min(...[t.de, t.la, t.alltag ?? ""].map(n => {
    const x = schlicht(n);
    if (x.startsWith(s)) return 0;
    if (x.split(/[\s-]+/).some(wort => wort.startsWith(s))) return 1;
    return x.includes(s) ? 2 : 3;
  }));
  return teile.map(t => ({ t, r: rang(t) })).filter(e => e.r < 3).sort((a, b) => a.r - b.r).map(e => e.t);
}

export const SYSTEM_NAME: Record<System, string> = {
  skelett: "Skelett", muskeln: "Muskeln", sinne: "Sinnesorgane", nerven: "Nervensystem", gefaesse: "Blutgefäße",
  atmung: "Atmung", verdauung: "Verdauung", harnwege: "Harnwege", hormone: "Hormone", lymphe: "Lymphsystem",
  fortpflanzung: "Fortpflanzung", haut: "Haut",
};

export const REGION_NAME: Record<Region, string> = {
  schaedel: "Schädel", gehoerknoechelchen: "Gehörknöchelchen", hals: "Hals", wirbelsaeule: "Wirbelsäule",
  brustkorb: "Brustkorb", "schulter-arm": "Schulter und Arm", hand: "Hand", "becken-bein": "Becken und Bein",
  fuss: "Fuß", zaehne: "Zähne", auge: "Auge", ohr: "Ohr", gehirn: "Gehirn",
  gesicht: "Gesicht und Kauen", rumpf: "Brust und Bauch", ruecken: "Rücken", haut: "Haut",
};
