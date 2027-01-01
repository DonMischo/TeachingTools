/**
 * Die Etappen der wachsenden Station. Es bleibt immer dieselbe Station: Eine
 * Etappe bringt neue Geräte, ein Ziel und eine Frage dazu.
 */
import { AUFTRAEGE, auftragNach, type Frage } from "./auftraege";
import { anteil, celsius, STUNDE, TAG } from "./basis";
import { darfForschen, erforschteGeraete } from "./forschung";
import { molmasse } from "./stoffe";
import type { GeraetArt, Zustand } from "./typen";

export interface Ziel {
  text: string;
  ok: (z: Zustand) => boolean;
  /** So lange muss es am Stück erfüllt sein, s. */
  dauer?: number;
  /** Wie weit man ist, zum Beispiel »3 von 5«. */
  stand?: (z: Zustand) => string;
}
export interface Etappe {
  id: string;
  titel: string;
  icon: string;
  thema: string;
  /** Welches Bild sie bekommt (auftrag-….webp). */
  bild: string;
  lage: string[];
  neu: GeraetArt[];
  versuche: string[];
  ziele: Ziel[];
  /** Stromlieferung vom Festland ab hier, W. */
  watt: number;
  beginn?: (z: Zustand) => void;
  vorhersage: Frage;
  erklaerung: Frage;
  merke: string;
}

const laeuft = (z: Zustand, a: GeraetArt) => z.geraete.some(g => g.art === a && g.an && !g.defekt);
const zahl = (z: Zustand, a: GeraetArt) => z.geraete.filter(g => g.art === a && !g.defekt).length;
const steht = (a: GeraetArt, text: string, n = 1): Ziel => ({ text, ok: z => zahl(z, a) >= n, stand: n > 1 ? z => `${Math.min(n, zahl(z, a))} von ${n}` : undefined });
const leute = (n: number): Ziel => ({ text: `${n} Leute wohnen in der Station`, ok: z => z.crew.length >= n, stand: z => `${z.crew.length} von ${n}` });
const alt = (id: string) => { const a = AUFTRAEGE.find(x => x.id === id)!; return { vorhersage: a.vorhersage, merke: a.merke, erklaerung: a.erklaerung }; };
const gebrannt = (z: Zustand) => z.draussen.CO2 * molmasse("CaCO3");
const essen = (z: Zustand) => z.lager.Nahrung * molmasse("Nahrung");
const ernte = (z: Zustand) => z.ernte * molmasse("Nahrung");

/** Als Funktion, weil die Fragen aus auftraege.ts kommen und beide Dateien einander kennen. */
const liste = (): Etappe[] => [
  {
    id: "luft", titel: "Frische Luft", icon: "💨", thema: "Atmung", bild: "dicke-luft", watt: 2300,
    lage: [
      "Noch ist die Luft frisch. Aber die Station ist dicht, und jeder Atemzug verändert sie ein wenig.",
      "In zwei bis drei Tagen wird die Crew das merken. So lange hast du Zeit, die passenden Geräte zu bauen.",
    ],
    neu: ["sensor", "waescher", "luefter", "werkbank"], versuche: ["kalkwasser"],
    ziele: [
      steht("sensor", "Ein Luftsensor misst die Luft"),
      { text: "Ein Gerät hält das Kohlenstoffdioxid fest", ok: z => laeuft(z, "waescher") },
      { text: "Zwölf Stunden lang überall unter 1 % Kohlenstoffdioxid", dauer: 12 * STUNDE, ok: z => laeuft(z, "waescher") && z.raeume.every(r => anteil(r, "CO2") < 0.01) },
    ],
    ...alt("dicke-luft"),
  },
  {
    id: "sauerstoff", titel: "Neuer Sauerstoff", icon: "⚡", thema: "Elektrolyse", bild: "wasser-spalten", watt: 2300,
    lage: [
      "Das Kohlenstoffdioxid ist im Griff. Der Sauerstoff sinkt aber jeden Tag ein Stück weiter, und Flaschen bringt das Boot nicht.",
      "Im Tank ist viel Wasser. Strom ist knapper: Draußen zieht eine Strömung vorbei, die niemand nutzt.",
    ],
    neu: ["elektrolyseur", "turbine"], versuche: ["hofmann"],
    ziele: [
      steht("turbine", "Eine Turbine liefert eigenen Strom"),
      { text: "Ein Gerät erzeugt Sauerstoff", ok: z => laeuft(z, "elektrolyseur") },
      { text: "Einen Tag lang ist er in Betrieb, und überall sind über 18 % Sauerstoff", dauer: TAG, ok: z => laeuft(z, "elektrolyseur") && z.raeume.every(r => anteil(r, "O2") > 0.18) },
    ],
    ...alt("wasser-spalten"),
  },
  {
    id: "platz", titel: "Mehr Platz", icon: "🏗️", thema: "Oberfläche und Rauminhalt", bild: "station", watt: 2600,
    lage: [
      "Alle vier Betten sind belegt. Mit jedem Boot möchte jemand einziehen, aber nur, wenn ein Bett frei ist.",
      "Ein neuer Raum braucht viele Teile. Eine zweite Werkbank macht alles schneller, was danach kommt. Was baust du zuerst?",
    ],
    neu: [], versuche: [],
    ziele: [
      { text: "Ein zweiter Schlafraum steht", ok: z => z.raeume.filter(r => r.art === "schlaf").length > 1 },
      steht("werkbank", "Zwei Werkbänke stehen bereit", 2),
      leute(5),
    ],
    vorhersage: {
      frage: "Die Station bekommt einen Raum dazu, sonst ändert sich nichts. Wie wird sich die Temperatur entwickeln?",
      richtig: "sinkt",
      wahl: [
        { id: "steigt", text: "Es wird wärmer", antwort: "Du hast vermutet, dass es wärmer wird." },
        { id: "gleich", text: "Sie bleibt gleich", antwort: "Du hast vermutet, dass sie gleich bleibt." },
        { id: "sinkt", text: "Es wird kühler", antwort: "Du hast vermutet, dass es kühler wird." },
      ],
    },
    erklaerung: {
      frage: "Warum kühlt jeder neue Raum die Station ab?",
      richtig: "wand",
      wahl: [
        { id: "kaelte", text: "In den neuen Räumen sammelt sich Kälte.", antwort: "Kälte ist kein Stoff, der sich sammeln kann. Überlege, wo die Wärme die Station verlässt." },
        { id: "wand", text: "Mit ihm berührt mehr Wand das kalte Meer.", antwort: "Genau. Die Wärmequellen sind dieselben, aber die Wärme hat jetzt mehr Wand, durch die sie hinausfließt." },
        { id: "luft", text: "Mehr Luft ist immer kälter als wenig Luft.", antwort: "Mehr Luft braucht länger, um warm zu werden. Aber ob sie warm bleibt, entscheidet etwas anderes: Wo geht die Wärme hinaus?" },
      ],
    },
    merke: "Mehr Rauminhalt gibt der Luft mehr Reserve. Mehr Außenwand lässt aber auch mehr Wärme ins Meer.",
  },
  {
    id: "waerme", titel: "Wohin mit der Wärme?", icon: "🌡️", thema: "Wärme", bild: "heiss", watt: 3400,
    lage: [
      "In den neuen Räumen war es nachts so kalt, dass die Crew die Wände gedämmt hat. Jetzt friert niemand mehr.",
      "Aber jedes Watt aus dem Kabel wird am Ende zu Wärme, und jeder Mensch heizt mit. Wer schwitzt, arbeitet langsamer.",
    ],
    neu: ["tauscher", "kuehlgeraet"], versuche: ["flaeche"],
    beginn: z => { z.wand *= 0.8; },
    ziele: [
      { text: "Ein Gerät bringt Wärme ins Meer", ok: z => laeuft(z, "tauscher") },
      { text: "Zwei Tage lang überall unter 27 °C", dauer: 2 * TAG, ok: z => laeuft(z, "tauscher") && z.raeume.every(r => celsius(r.temperatur) < 27) },
      leute(6),
    ],
    ...alt("heiss"),
  },
  {
    id: "kalk", titel: "Kalk im Kreis", icon: "🪨", thema: "Massenerhaltung", bild: "der-kalk", watt: 4200,
    lage: [
      "Mehr Leute, mehr Kohlenstoffdioxid: Der Wäscher verbraucht jetzt mehr Löschkalk, als das Boot bringt.",
      "Im Lager wächst dafür ein Haufen Kalkstein. Vielleicht ist er mehr als Abfall.",
    ],
    neu: ["kalkofen"], versuche: ["brennen"],
    ziele: [
      steht("kalkofen", "Ein Kalkofen steht"),
      { text: "15 kg Kalkstein sind wieder zu Löschkalk geworden", ok: z => gebrannt(z) >= 15, stand: z => `${Math.min(15, Math.floor(gebrannt(z)))} von 15 kg` },
      leute(7),
    ],
    ...alt("der-kalk"),
    erklaerung: { ...AUFTRAEGE.find(a => a.id === "der-kalk")!.erklaerung, frage: "Die Crew atmet ständig Kohlenstoffdioxid aus, und der Kalk läuft im Kreis. Wo bleibt das Kohlenstoffdioxid?" },
  },
  {
    id: "regler", titel: "Kluge Schalter", icon: "🎛️", thema: "Regeln mit Schwellen", bild: "regler", watt: 5000,
    lage: [
      "Aus dem Raum mit dem Elektrolyseur klackt es ununterbrochen. Seine Regel: WENN Sauerstoff unter 20,7 % DANN an, WENN über 20,7 % DANN aus.",
      "Die Schalter sind alt geworden und halten nur noch 200 Starts aus. Ab jetzt kannst du die Schwellen selbst einstellen.",
    ],
    neu: [], versuche: ["schwelle"],
    beginn: z => { z.startsMax = 200; for (const g of z.geraete) g.starts = 0; },
    ziele: [
      { text: "Zwei Tage lang höchstens 4 Starts am Tag je Elektrolyseur", dauer: 2 * TAG, ok: z => laeuft(z, "elektrolyseur") && z.geraete.every(g => g.art !== "elektrolyseur" || (!g.defekt && (g.startzeiten ?? []).filter(t => z.t - t < TAG).length <= 4)) },
      { text: "Dabei überall über 19,5 % Sauerstoff", dauer: 2 * TAG, ok: z => z.raeume.every(r => anteil(r, "O2") > 0.195) },
      leute(8),
    ],
    ...alt("regler"),
  },
  {
    id: "garten", titel: "Eigenes Essen", icon: "🌿", thema: "Fotosynthese", bild: "licht", watt: 9500,
    lage: [
      "Acht Leute essen viel, und im Winter fällt das Boot eine Woche lang aus. Bis dahin braucht ihr einen Vorrat und eigenes Essen.",
      "Algen wachsen unter Lampen, und das Festland gibt dafür viel mehr Strom frei. Wo sollen sie stehen, und wohin geht die Wärme der Lampen?",
    ],
    neu: ["becken"], versuche: ["licht"],
    beginn: z => { if (z.boot) z.boot.kg.Nahrung = 20; },
    ziele: [
      { text: "Ein Garten steht", ok: z => z.raeume.some(r => r.art === "garten") },
      steht("becken", "Drei Algenbecken wachsen", 3),
      { text: "5 kg Algen geerntet", ok: z => ernte(z) >= 5, stand: z => `${Math.min(5, Math.floor(ernte(z)))} von 5 kg` },
      { text: "Für den Winter liegen 35 kg Essen im Lager", ok: z => essen(z) >= 35, stand: z => `${Math.min(35, Math.floor(essen(z)))} von 35 kg` },
    ],
    ...alt("licht"),
  },
  {
    id: "allein", titel: "Auf eigenen Beinen", icon: "🏆", thema: "Alles zusammen", bild: "allein", watt: 9500,
    lage: [
      "Die Winterstürme beginnen. Das Boot kommt erst wieder, wenn sie vorbei sind, in einer Woche.",
      "Jetzt zeigt sich, was du gebaut hast. Reichen Essen, Kalk und Rohstoffe?",
    ],
    neu: [], versuche: [],
    beginn: z => { z.boot = null; },
    ziele: [
      { text: "Sieben Tage ohne Boot und ohne Hilfe vom Festland", dauer: 7 * TAG, ok: z => z.t >= z.bau!.pauseBis, stand: undefined },
      { text: "Am Ende ist noch Essen für zwei Tage da", ok: z => essen(z) >= z.crew.length * 0.57 * 2 },
    ],
    ...alt("allein"),
  },
];
let gemerkt: Etappe[] | null = null;
export const etappen = () => (gemerkt ??= liste());

/** Die laufende Etappe; null, wenn alle geschafft sind oder es keine gibt. */
export const etappeVon = (z: Zustand): Etappe | null => (z.bau ? etappen()[z.bau.etappe] ?? null : null);
/** Die nächste Etappe ist immer schon zu haben: Wer vorausschaut, baut früher, und niemand steckt fest, weil das rettende Gerät noch fehlt. */
const bisher = (z: Zustand) => etappen().slice(0, z.bau!.etappe + 2);
export const geraeteIn = (z: Zustand): GeraetArt[] => (z.bau ? [...bisher(z).flatMap(e => e.neu), ...erforschteGeraete(z)] : auftragNach(z.auftrag).geraete);
export const versucheIn = (z: Zustand): string[] => (z.bau ? bisher(z).flatMap(e => e.versuche) : auftragNach(z.auftrag).versuche);
const ab = (z: Zustand, id: string) => z.bau!.etappe >= etappen().findIndex(e => e.id === id);
export const darfAnbauen = (z: Zustand) => !!z.bau && ab(z, "sauerstoff");
export const regelbarIn = (z: Zustand) => (z.bau ? ab(z, "regler") : !!auftragNach(z.auftrag).regelbar);

export const forschungOffen = (z: Zustand) => darfForschen(z, etappen().length);

export const zielErreicht = (z: Zustand, i: number) => {
  const ziel = etappeVon(z)!.ziele[i], seit = z.bau!.seit[i];
  return seit != null && z.t - seit >= (ziel.dauer ?? 0);
};

/** Nach jedem Takt: Sind alle Ziele erfüllt, beginnt die nächste Etappe, und die Station bleibt. */
export function etappenPruefen(z: Zustand) {
  const b = z.bau!, e = etappeVon(z);
  if (!e) return;
  e.ziele.forEach((ziel, i) => { b.seit[i] = ziel.ok(z) ? b.seit[i] ?? z.t : null; });
  if (!e.ziele.every((_, i) => zielErreicht(z, i))) return;
  b.etappe++;
  b.seit = [];
  const n = etappeVon(z);
  if (n) { z.strom.versorgung = n.watt; n.beginn?.(z); }
  else z.boot = auftragNach(z.auftrag).start().boot;
  z.ereignisse.push({ t: z.t, art: "etappe", schluessel: `etappe-${e.id}`, schwere: 1, text: `Etappe geschafft: ${e.titel}.` });
}
