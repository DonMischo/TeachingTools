/**
 * Das Adernetz für die »Reise eines Blutkörperchens«: Kreuzungen, Ziele und Heimwege. Jede Kreuzung ist eine
 * echte Verzweigung, jede Strecke ein Linienzug aus wege.json (scripts/anatomie/wege.py).
 */
import type { Seite } from "../typen";
import wege from "./wege.json";

export type Strecke = keyof typeof wege;
export type Wahl = {
  /** Diese Ader steht auf dem Knopf. */
  ader: string; seite?: Seite;
  /** Zusatz zum Namen, wenn die Ader geradeaus weiterläuft oder nur Äste gemeint sind */
  zusatz?: string;
  strecke: Strecke;
  /** Nächste Kreuzung oder Ziel */
  zu: string;
};
export type Kreuzung = { id: string; ort: string; wahl: Wahl[] };
export type Ziel = {
  id: string; name: string;
  /** Gewebe für das Nahbild */
  art: "muskel" | "herz" | "gehirn" | "leber" | "duenndarm" | "niere" | "blase";
  /** Was das Organ mit dem Blut macht; steht auch da, wenn man falsch abgebogen ist. */
  text: string;
  heim: Strecke[];
};

/** Die Reise beginnt in der linken Herzkammer. */
export const START = "klappe";
/** Vom rechten Vorhof durch die Lunge zurück in die linke Kammer: Diesen Weg nimmt jedes Blutkörperchen. */
export const LUNGENRUNDE: Strecke[] = ["rechtes-herz", "a-pulmonalis", "v-pulmonalis"];
/** Bis zur ersten Kreuzung hinter der Aortenklappe */
export const ANFANG: Strecke[] = ["aorta-ascendens"];

export const KREUZUNGEN: Kreuzung[] = [
  { id: "klappe", ort: "Du bist gerade aus der linken Herzkammer in die Aorta gepumpt worden.", wahl: [
    { ader: "arteria-coronaria-sinistra", strecke: "herzkranz", zu: "herzmuskel" },
    { ader: "arcus-aortae", zusatz: "geradeaus", strecke: "aortenbogen", zu: "bogen" },
  ] },
  { id: "bogen", ort: "Im Aortenbogen zweigen drei große Schlagadern nach oben ab.", wahl: [
    { ader: "truncus-brachiocephalicus", strecke: "truncus-brachiocephalicus", zu: "arm-rechts" },
    { ader: "arteria-carotis-communis", seite: "links", strecke: "carotis-communis", zu: "hals" },
    { ader: "arteria-subclavia", seite: "links", strecke: "subclavia", zu: "oberarm" },
    { ader: "aorta-thoracica", zusatz: "abwärts", strecke: "aorta-abwaerts", zu: "bauch" },
  ] },
  { id: "hals", ort: "Oben am Hals gabelt sich die Halsschlagader.", wahl: [
    { ader: "arteria-carotis-interna", seite: "links", strecke: "carotis-interna", zu: "gehirn" },
    { ader: "arteria-carotis-externa", seite: "links", strecke: "carotis-externa", zu: "kaumuskel" },
  ] },
  { id: "oberarm", ort: "Du bist unter dem Schlüsselbein und durch die Achsel in den linken Oberarm geströmt.", wahl: [
    { ader: "arteria-brachialis", seite: "links", zusatz: "kleiner Ast nach außen", strecke: "bizeps-aeste", zu: "bizeps" },
    { ader: "arteria-radialis", seite: "links", zusatz: "weiter nach unten", strecke: "unterarm", zu: "unterarm" },
  ] },
  { id: "bauch", ort: "Die Aorta ist durch das Zwerchfell in den Bauch gelaufen. Hier zweigen die Adern der Bauchorgane ab.", wahl: [
    { ader: "truncus-coeliacus", strecke: "truncus-coeliacus", zu: "leber" },
    { ader: "arteria-mesenterica-superior", strecke: "mesenterica", zu: "darm" },
    { ader: "arteria-renalis", seite: "links", strecke: "renalis", zu: "niere" },
    { ader: "aorta-abdominalis", zusatz: "weiter abwärts", strecke: "aorta-bauch", zu: "gabel" },
  ] },
  { id: "gabel", ort: "Vor dem vierten Lendenwirbel teilt sich die Aorta in zwei Adern.", wahl: [
    { ader: "arteria-iliaca-communis", seite: "rechts", strecke: "bein-rechts", zu: "bein-rechts" },
    { ader: "arteria-iliaca-communis", seite: "links", strecke: "iliaca-communis", zu: "becken" },
  ] },
  { id: "becken", ort: "Am Rand des Beckens teilt sich die Ader noch einmal.", wahl: [
    { ader: "arteria-iliaca-interna", seite: "links", strecke: "iliaca-interna", zu: "beckenorgane" },
    { ader: "arteria-iliaca-externa", seite: "links", strecke: "iliaca-externa", zu: "leiste" },
  ] },
  { id: "leiste", ort: "Du bist in der Leiste. Hier kann man den Puls fühlen.", wahl: [
    { ader: "arteria-profunda-femoris", seite: "links", strecke: "profunda-femoris", zu: "oberschenkel" },
    { ader: "arteria-femoralis", seite: "links", zusatz: "weiter abwärts", strecke: "femoralis", zu: "knie" },
  ] },
  { id: "knie", ort: "Du bist durch die Kniekehle geströmt. Darunter teilt sich die Ader.", wahl: [
    { ader: "arteria-tibialis-anterior", seite: "links", strecke: "tibialis-anterior", zu: "schienbein" },
    { ader: "arteria-tibialis-posterior", seite: "links", strecke: "tibialis-posterior", zu: "wade" },
  ] },
];

const ARM: Strecke[] = ["v-brachiocephalica"];
const BEIN: Strecke[] = ["v-cava-inferior"];

export const ZIELE: Ziel[] = [
  { id: "herzmuskel", name: "Herzmuskel", art: "herz", heim: ["v-herzkranz"],
    text: "Auch das Herz braucht Sauerstoff, und zwar als Erstes: Seine Kranzarterien zweigen direkt hinter der Aortenklappe ab." },
  { id: "arm-rechts", name: "Muskeln im rechten Arm", art: "muskel", heim: ["v-arm-rechts", "v-cava-superior"],
    text: "Der Arm-Kopf-Stamm versorgt die rechte Seite: Arm, Hals und Kopf." },
  { id: "gehirn", name: "Gehirn", art: "gehirn", heim: ["v-jugularis", "v-brachiocephalica"],
    text: "Das Gehirn wiegt nur etwa 2 % von dir, verbraucht aber in Ruhe rund 20 % des Sauerstoffs." },
  { id: "kaumuskel", name: "linker Kaumuskel", art: "muskel", heim: ["v-gesicht", "v-brachiocephalica"],
    text: "Die äußere Halsschlagader versorgt Gesicht, Kaumuskeln und Kopfhaut." },
  { id: "bizeps", name: "linker Bizeps", art: "muskel", heim: ["v-arm", ...ARM],
    text: "Kleine Äste der Oberarmarterie ziehen nach vorn in den Bizeps." },
  { id: "unterarm", name: "Muskeln im linken Unterarm", art: "muskel", heim: ["v-unterarm", "v-arm", ...ARM],
    text: "Die Speichenarterie versorgt Unterarm und Hand. Am Handgelenk fühlst du an ihr den Puls." },
  { id: "leber", name: "Magen und Leber", art: "leber", heim: ["v-leber", "v-cava-inferior"],
    text: "Der Bauchhöhlenstamm versorgt Magen, Leber und Milz." },
  { id: "darm", name: "Dünndarm", art: "duenndarm", heim: ["v-pfortader", "v-leber", "v-cava-inferior"],
    text: "Im Dünndarm nimmt das Blut Nährstoffe auf. Von hier geht es ausnahmsweise nicht gleich zum Herzen: Die Pfortader führt erst noch durch die Leber." },
  { id: "niere", name: "linke Niere", art: "niere", heim: ["v-renalis", "v-cava-inferior"],
    text: "Die Nieren filtern das Blut. Durch sie fließt in Ruhe etwa ein Fünftel von allem, was das Herz pumpt." },
  { id: "bein-rechts", name: "Muskeln im rechten Bein", art: "muskel", heim: ["v-bein-rechts", ...BEIN],
    text: "Rechts und links haben die Beine eigene Adern. Drüben kommst du von hier nicht hin." },
  { id: "beckenorgane", name: "Organe im Becken", art: "blase", heim: ["v-becken", ...BEIN],
    text: "Die innere Beckenarterie versorgt zum Beispiel die Harnblase und die Muskeln am Gesäß." },
  { id: "oberschenkel", name: "vorderer Oberschenkelmuskel", art: "muskel", heim: ["v-oberschenkel", ...BEIN],
    text: "Die tiefe Oberschenkelarterie versorgt die großen Muskeln, die dein Knie strecken und beugen." },
  { id: "schienbein", name: "vorderer Schienbeinmuskel", art: "muskel", heim: ["v-unterschenkel", "v-oberschenkel-oben", ...BEIN],
    text: "Die vordere Schienbeinarterie versorgt den Muskel, der deine Fußspitze anhebt." },
  { id: "wade", name: "linker Wadenmuskel", art: "muskel", heim: ["v-unterschenkel", "v-oberschenkel-oben", ...BEIN],
    text: "Die hintere Schienbeinarterie versorgt den tiefen Wadenmuskel, mit dem du dich vom Boden abdrückst." },
];

/** Wohin die Aufträge führen, vom kurzen zum langen Weg */
export const AUFTRAEGE = ["bizeps", "wade", "kaumuskel", "oberschenkel", "herzmuskel", "schienbein"] as const;

export const kreuzung = (id: string) => KREUZUNGEN.find(k => k.id === id);
export const ziel = (id: string) => ZIELE.find(z => z.id === id);

/** Die richtigen Abzweigungen vom Herzen bis zu einem Ziel */
export function route(zielId: string, ab = START): Wahl[] | null {
  for (const w of kreuzung(ab)?.wahl ?? []) {
    if (w.zu === zielId) return [w];
    const rest = route(zielId, w.zu);
    if (rest) return [w, ...rest];
  }
  return null;
}

type Punkt = [number, number];

/** Punkte mehrerer Strecken hintereinander. Mündet eine Ader mitten in die nächste, geht es dort weiter. */
export function linie(strecken: Strecke[]): Punkt[] {
  const aus: Punkt[] = [];
  for (const s of strecken) {
    const p = wege[s] as Punkt[], ende = aus.at(-1);
    if (!ende) { aus.push(...p); continue; }
    const weit = p.map(q => Math.hypot(q[0] - ende[0], q[1] - ende[1]));
    const k = weit.indexOf(Math.min(...weit));
    aus.push(...p.slice(weit[k] ? k : k + 1));
  }
  return aus;
}
