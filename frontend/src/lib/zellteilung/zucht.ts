/** Falter züchten: Aussehen und Geschlecht werden an den Chromosomen abgelesen, die in der Eizelle und im Spermium ankamen. */
import type { Aussehen } from "@/lib/auslese/werte";
import { falterGenom, zahlJePaar, type Gen, type Genom, type Strang, type Zufall } from "./chromosom";
import { wuerfle, zelle } from "./teilung";

export interface Falter { id: number; genom: Genom; generation: number; eltern?: [number, number]; /** Keimzelle von Hand gemacht */ vonHand?: boolean }
export type Merkmale = { dunkel: boolean; binde: boolean; gross: boolean };

/** Genau zwei je Paar und mindestens ein Z: Nur dann schlüpft ein Falter. */
export const schluepft = (g: Genom) => zahlJePaar(g).every(n => n === 2) && g.some(s => s.art === "Z");
export const geschlecht = (g: Genom): "m" | "w" => (g.some(s => s.art === "W") ? "w" : "m");
const hat = (g: Genom, gen: Gen) => g.some(s => s.allele[gen]);
/** Ein dominantes Allel genügt */
export const merkmale = (g: Genom): Merkmale => ({ dunkel: hat(g, "D"), binde: !hat(g, "R"), gross: hat(g, "G") });
export const beschreibe = (m: Merkmale) => `${m.gross ? "groß" : "klein"}, ${m.dunkel ? "dunkel" : "hell"}, ${m.binde ? "mit Binde" : "Rindenmuster"}`;
/** In den Größen von »Tarnung«, damit derselbe Maler sie zeichnet */
export const aussehen = (g: Genom): Aussehen => { const m = merkmale(g); return { hell: m.dunkel ? .1 : .66, ton: .42, zeichnung: .8, groesse: m.gross ? 1 : 0, binde: m.binde }; };
export const reinerbig = (g: Genom, gen: Gen) => new Set(g.flatMap(s => (s.allele[gen] === undefined ? [] : [s.allele[gen]]))).size === 1;

/** Aus einer Teilung wird eine zufällige der vier Zellen. Weibchen tauschen nicht. */
export function keimzelle(g: Genom, z: Zufall, tausch = true): Strang[] {
  return zelle(wuerfle("meiose", g, tausch && geschlecht(g) === "m", z), Math.floor(z() * 4));
}
export const verschmelze = (sperma: Strang[], ei: Strang[]): Genom => [...sperma, ...ei].sort((a, b) => a.paar - b.paar);
export const kind = (vater: Genom, mutter: Genom, z: Zufall, tausch = true): Genom => verschmelze(keimzelle(vater, z, tausch), keimzelle(mutter, z));
export const gelege = (vater: Genom, mutter: Genom, n: number, z: Zufall): Genom[] => Array.from({ length: n }, () => kind(vater, mutter, z));

export interface Auftrag { id: string; titel: string; ziel: string; start: [Genom, Genom]; /** Ein Falter genügt … */ falter?: (g: Genom) => boolean; /** … oder ein Paar, dessen Nachwuchs immer so aussieht */ paar?: (v: Genom, m: Genom) => boolean; tipps: string[]; danach: string }

const kleinDunkelBinde = (g: Genom) => { const m = merkmale(g); return m.dunkel && m.binde && !m.gross; };
export const AUFTRAEGE: Auftrag[] = [
  {
    id: "hell", titel: "Hell aus Dunkel", ziel: "Beide Eltern sind dunkel. Züchte einen hellen Falter.",
    start: [falterGenom("DRG", "dRG", "m", 0), falterGenom("DRG", "dRG", "w", 2)], falter: g => !merkmale(g).dunkel,
    tipps: ["Schau dir die Chromosomen der Eltern an: Wer trägt ein kleines d?", "Hell wird ein Falter nur mit zwei d. Von jedem Elternteil muss eins kommen."],
    danach: "Hell war in den Eltern versteckt. Ein D genügt für dunkel, deshalb heißt D dominant und d rezessiv. Beim Zufall wird im Schnitt jedes vierte Ei hell.",
  },
  {
    id: "binde", titel: "Dunkel mit Binde", ziel: "Der Vater ist dunkel, die Mutter hat die Binde. Züchte einen dunklen Falter mit Binde.",
    start: [falterGenom("DRG", "DRG", "m", 4), falterGenom("drG", "drG", "w", 6)], falter: g => { const m = merkmale(g); return m.dunkel && m.binde; },
    tipps: ["Die Kinder tragen D und R auf dem einen, d und r auf dem anderen Chromosom. Du brauchst D und r auf demselben.", "D und r kommen nur zusammen, wenn die Enden zwischen den beiden Genen getauscht werden. Das geht nur bei einem Männchen der ersten Kinder-Generation.", "Kreuze dieses Männchen mit einem Weibchen, das r weitergeben kann, zum Beispiel mit der Mutter."],
    danach: "D und R liegen auf demselben Chromosom, sie sind gekoppelt und wandern meist zusammen. Erst ein Tausch zwischen ihnen bringt D und r zusammen.",
  },
  {
    id: "immer", titel: "Klein, dunkel, Binde: für immer", ziel: "Finde ein Paar, dessen Nachwuchs immer klein und dunkel ist und eine Binde hat.",
    start: [falterGenom("DRG", "drg", "m", 0), falterGenom("drg", "drg", "w", 4)],
    paar: (v, m) => [v, m].every(g => kleinDunkelBinde(g) && (["D", "R", "G"] as Gen[]).every(x => reinerbig(g, x))),
    tipps: ["Hole zuerst D und r auf ein Chromosom. G sitzt auf einem anderen Paar und wandert unabhängig davon.", "Ein dunkler Falter kann noch ein d verstecken. Du brauchst einen Vater und eine Mutter mit D D, r r und g g."],
    danach: "Solche Falter heißen reinerbig: Sie können gar nichts anderes weitergeben. Genau das meinen Züchter mit einer reinen Linie.",
  },
];
export const AUFTRAG_FREI: Auftrag = { id: "frei", titel: "Frei züchten", ziel: "Kein Ziel, nur Falter. Was steckt in diesen beiden?", start: [falterGenom("DrG", "dRg", "m", 2), falterGenom("DRg", "drG", "w", 6)], tipps: [], danach: "" };

/** Anteil gemeinsamer Stücke zweier Geschwister; beide Genome kommen aus `kind` (je Paar erst Vater, dann Mutter). */
export function gemeinsam(a: Genom, b: Genom): number {
  let gleich = 0, alle = 0;
  for (const i of a.keys()) {
    const n = Math.max(a[i].glas.length, b[i].glas.length); alle += n;
    if (a[i].art === b[i].art) gleich += a[i].glas.filter((g, k) => g === b[i].glas[k]).length;
  }
  return gleich / alle;
}
