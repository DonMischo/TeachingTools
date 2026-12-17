/** Anzeigenamen, Zeichen und Farben des neuen Aufbaus */
import { bau, type BauArt, type Dienst, type Ware } from "./regeln";

export const WARE_NAME: Record<Ware, [string, string]> = {
  holz: ["🪵", "Holz"], bretter: ["🪚", "Bretter"], fisch: ["🐟", "Fisch"], wolle: ["🐑", "Wolle"], tuch: ["🧵", "Tuch"],
  korn: ["🌾", "Korn"], mehl: ["🥣", "Mehl"], brot: ["🍞", "Brot"], lehm: ["🟤", "Lehm"], ziegel: ["🧱", "Ziegel"],
  hopfen: ["🌿", "Hopfen"], bier: ["🍺", "Bier"], stein: ["🪨", "Stein"], erz: ["⛏️", "Erz"], werkzeug: ["🔨", "Werkzeug"], salz: ["🧂", "Salz"],
};

export const DIENST_NAME: Record<Dienst, string> = { markt: "Markt", wasser: "Wasser", glaube: "Kapelle", kirche: "Kirche", bad: "Badehaus", recht: "Rathaus" };

/** Farbe je Stand = Dachfarbe seiner Häuser */
export const STAND_FARBE = ["#edb338", "#dc4a2a", "#3f6ab5", "#22a08a"];

export const BAU_ZEICHEN: Record<BauArt, string> = {
  markt: "🏪", brunnen: "⛲", holzfaeller: "🪓", fischer: "🎣", saegewerk: "🪚", kapelle: "⛪", schaeferei: "🐑", weberei: "🧵",
  bauernhof: "🌾", muehle: "🌬️", baeckerei: "🥨", lehmgrube: "🟤", ziegelei: "🧱", kirche: "⛪", hopfengarten: "🌿", brauerei: "🍺",
  rathaus: "🏛️", badehaus: "🛁", steinbruch: "🪨", erzgrube: "⛏️", schmiede: "⚒️", kontor: "🧂", dom: "🕍",
};

/** Baumenü: nach dem Stand, für den man die Gebäude braucht */
export const BAU_GRUPPEN: { name: string; stand: number; bauten: BauArt[] }[] = [
  { name: "Siedler", stand: 0, bauten: ["markt", "brunnen", "holzfaeller", "fischer", "saegewerk", "kapelle", "schaeferei", "weberei"] },
  { name: "Handwerker", stand: 1, bauten: ["bauernhof", "muehle", "baeckerei", "lehmgrube", "ziegelei", "kirche", "hopfengarten", "brauerei"] },
  { name: "Bürger", stand: 2, bauten: ["rathaus", "badehaus", "steinbruch", "erzgrube", "schmiede", "kontor"] },
  { name: "Patrizier", stand: 3, bauten: ["dom"] },
];

export const LAGE_TEXT = { wald: "braucht Wald", ufer: "braucht Wasser", hang: "braucht einen Hang", lehm: "nur nahe am Wasser" } as const;

/** kurze Beschreibung: was das Gebäude tut */
export function wozu(art: BauArt): string {
  const a = bau(art), name = (v: object) => (Object.keys(v) as Ware[]).map(x => WARE_NAME[x][1]).join(" + ");
  if (a.dienst) return `Dienst: ${a.dienst.map(d => DIENST_NAME[d.gut]).join(" und ")}`;
  return a.ein ? `${name(a.ein)} → ${name(a.aus!)}` : `liefert ${name(a.aus!)}`;
}
