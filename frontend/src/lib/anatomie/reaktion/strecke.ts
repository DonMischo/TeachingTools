// Der Weg vom Reiz bis zum Tippen: Stationen mit Modellzeiten (ms) und ihre Linien in den Nervenbildern.
import WEGE from "../reise/wege.json";
import type { Sinn } from "./messen";

export type Punkt = [number, number];
export type Blick = "kopf" | "koerper";

/** Ein Stück Linie in einem Bild (Bildpunkte). `anteil` = Teil der Stationszeit, `innen` = im Bild verdeckt. */
export type Stueck = { bild: Blick; punkte: Punkt[]; anteil: number; innen?: boolean };

export type Etappe = {
  id: "sinn" | "bahn" | "gehirn" | "hals" | "nerv" | "muskel";
  name: string;
  /** Beginn und Dauer */
  ab: number;
  ms: number;
  text: string;
  stuecke: Stueck[];
  /** Weitere Linien, auf denen gleichzeitig Signale laufen (Überlegen) */
  neben?: Punkt[][];
};

export const BEISPIEL: Record<Sinn, number> = { sehen: 250, hoeren: 210 };

// nerven-kopf, Schicht 2 (320 × 330, Blick von links). Nachgesehen: Augapfel um (87 | 167), Sehnerv bis (121 | 156),
// Stumpf des Hörnervs (194 | 185), Sehzentrum hinten, Hörzentrum oben im Schläfenlappen,
// Handfeld im Streifen direkt vor der Zentralfurche.
export const NETZHAUT: Punkt = [101, 164];
export const INNENOHR: Punkt = [176, 192];
const SEHZENTRUM: Punkt = [284, 142], HOERZENTRUM: Punkt = [192, 114];
const HANDFELD: Punkt = [178, 60];

const ARM = WEGE.armnerv as Punkt[];
/** Vom Muskelbauch im Unterarm über das Handgelenk zur Spitze des rechten Zeigefingers */
export const SEHNE: Punkt[] = [[55, 250], [47, 290], [41, 318], [32, 342], [26, 364]];

type Bau = Omit<Etappe, "ab" | "ms"> & { ms: number | null };

const SINN: Record<Sinn, Bau[]> = {
  sehen: [
    { id: "sinn", name: "Netzhaut", ms: 30, stuecke: [{ bild: "kopf", anteil: 1, punkte: [[97, 167], NETZHAUT] }],
      text: "Licht fällt in das Auge auf die Netzhaut. Ihre Sinneszellen brauchen etwas Zeit, um daraus ein Nervensignal zu machen." },
    { id: "bahn", name: "Sehbahn", ms: 20, stuecke: [
      { bild: "kopf", anteil: 0.15, punkte: [NETZHAUT, [105, 161], [112, 159], [121, 157]] },
      { bild: "kopf", anteil: 0.85, innen: true, punkte: [[121, 157], [135, 163], [150, 168], [168, 156], [186, 147], [214, 133], [246, 134], SEHZENTRUM] }],
      text: "Sehnerv und Sehbahn leiten das Signal bis ganz nach hinten ins Sehzentrum. Was im Inneren des Gehirns liegt, ist gestrichelt." },
  ],
  hoeren: [
    { id: "sinn", name: "Innenohr", ms: 2, stuecke: [{ bild: "kopf", anteil: 1, punkte: [INNENOHR, [185, 188], [194, 185]] }],
      text: "Im Innenohr machen Haarzellen sehr schnell aus der Schwingung ein Nervensignal. Die kleine Schnecke im Bild deutet das Innenohr nur an." },
    { id: "bahn", name: "Hörbahn", ms: 13, stuecke: [
      { bild: "kopf", anteil: 0.3, punkte: [[194, 185], [190, 176], [187, 166]] },
      { bild: "kopf", anteil: 0.7, innen: true, punkte: [[187, 166], [186, 148], [190, 130], HOERZENTRUM] }],
      text: "Die Hörbahn leitet das Signal durch den Hirnstamm ins Hörzentrum im Schläfenlappen. Gezeigt ist nur ein Weg auf der linken Seite." },
  ],
};

/** Rundet die Ecken einer Linie ab (Chaikin); Anfang und Ende bleiben. */
function rund(punkte: Punkt[], male = 2): Punkt[] {
  if (!male) return punkte;
  const zwischen = punkte.slice(1).flatMap((q, i): Punkt[] => {
    const p = punkte[i];
    return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]];
  });
  return rund([punkte[0], ...zwischen, punkte[punkte.length - 1]], male - 1);
}

const gehirn = (von: Punkt, wege: Punkt[][]): Bau => ({
  id: "gehirn", name: "Gehirn", ms: null,
  stuecke: [{ bild: "kopf", anteil: 1, punkte: rund([von, ...wege[0], HANDFELD]) }],
  neben: wege.slice(1).map(w => rund([von, ...w, HANDFELD])),
  text: "Dein Gehirn erkennt das Signal, du entscheidest dich und es gibt den Befehl zum Tippen. In dieser Zeit steckt auch die Verzögerung deines Geräts.",
});

const DENKEN: Record<Sinn, Bau> = {
  sehen: gehirn(SEHZENTRUM, [
    [[252, 92], [205, 80], [140, 98], [106, 78], [142, 60]],
    [[262, 110], [228, 76], [200, 66]],
    [[248, 128], [200, 112], [150, 112], [100, 105], [130, 74]],
  ]),
  hoeren: gehirn(HOERZENTRUM, [
    [[160, 104], [120, 108], [100, 78], [142, 58]],
    [[196, 92], [188, 76]],
    [[228, 112], [240, 76], [204, 52]],
  ]),
};

const BEFEHL: Bau[] = [
  { id: "hals", name: "Gehirn → Rückenmark im Hals", ms: 6, stuecke: [
    { bild: "kopf", anteil: 0.45, innen: true, punkte: [HANDFELD, [176, 90], [176, 125], [180, 150], [184, 167]] },
    { bild: "kopf", anteil: 0.3, punkte: [[184, 167], [189, 182], [198, 196], [206, 209], [211, 219], [213, 230]] },
    { bild: "koerper", anteil: 0.25, punkte: WEGE.mark as Punkt[] }],
    text: "Du tippst mit der rechten Hand: Der Befehl startet in der linken Gehirnhälfte. Im Hirnstamm wechselt er auf die andere Seite und läuft ins Rückenmark." },
  { id: "nerv", name: "Nerv zum Unterarm", ms: 14, stuecke: [{ bild: "koerper", anteil: 1, punkte: ARM }],
    text: "Vom Rückenmark im Hals läuft das Signal durch den Armnerv zum Unterarm. Schnelle Nerven schaffen im Arm etwa 50 bis 60 m in der Sekunde." },
  { id: "muskel", name: "Muskel zieht die Sehne", ms: 50, stuecke: [{ bild: "koerper", anteil: 1, punkte: SEHNE }],
    text: "Der Muskel im Unterarm spannt sich an und zieht an der Sehne. Die Sehne bewegt den Zeigefinger: Du tippst." },
];

/** Alle Stationen; das Gehirn bekommt, was von der gemessenen Zeit übrig bleibt. */
export function etappen(sinn: Sinn, gesamt: number): Etappe[] {
  const bau = [...SINN[sinn], DENKEN[sinn], ...BEFEHL];
  const rest = gesamt - bau.reduce((s, e) => s + (e.ms ?? 0), 0);
  let ab = 0;
  return bau.map(e => {
    const ms = e.ms ?? rest;
    ab += ms;
    return { ...e, ms, ab: ab - ms };
  });
}

/** Nummer der Station zur Zeit `t` */
export const etappeBei = (liste: Etappe[], t: number) => {
  const i = liste.findIndex(e => t < e.ab + e.ms);
  return i < 0 ? liste.length - 1 : i;
};

/** Punkt bei Anteil `u` (0 … 1) der Länge einer Linie */
export function aufLinie(punkte: Punkt[], u: number): Punkt {
  const laengen = punkte.slice(1).map((p, i) => Math.hypot(p[0] - punkte[i][0], p[1] - punkte[i][1]));
  let weg = Math.max(0, Math.min(1, u)) * laengen.reduce((s, l) => s + l, 0);
  let i = 0;
  while (i < laengen.length - 1 && weg > laengen[i]) weg -= laengen[i++];
  const v = laengen[i] ? Math.min(1, weg / laengen[i]) : 0;
  return [punkte[i][0] + (punkte[i + 1][0] - punkte[i][0]) * v, punkte[i][1] + (punkte[i + 1][1] - punkte[i][1]) * v];
}

/** Wo in der Station bei Anteil `u` das Signal ist: welches Stück und wie weit darauf */
export function stelle(e: Etappe, u: number): { stueck: Stueck; v: number } {
  let rest = Math.max(0, Math.min(1, u));
  let i = 0;
  while (i < e.stuecke.length - 1 && rest > e.stuecke[i].anteil) rest -= e.stuecke[i++].anteil;
  return { stueck: e.stuecke[i], v: Math.min(1, rest / e.stuecke[i].anteil) };
}
