/** Aufträge als Daten: Startstation, Fragen, Ziel. */
import { GERAETE } from "./geraete";
import { CO2_JE_MENSCH, GRUNDLAST, LEUTE, luftFuer, NULLPUNKT, RESERVE_TAGE, SPEICHER_STATION, STUNDE, TAG, UA_MEER } from "./schritt";
import { MARKEN, neueSee, SEE_TAGE, SEEGANG } from "./see";
import { molmasse } from "./stoffe";
import { leererBau } from "./werkstatt";
import type { Boot, Geraet, GeraetArt, LagerStoff, Raum, RaumArt, Seegang, Stoerung, Zustand } from "./typen";

export interface Wahl { id: string; text: string; antwort: string }
export interface Frage { frage: string; wahl: Wahl[]; richtig: string }

export interface Auftrag {
  id: string;
  nr: number;
  titel: string;
  /** Worum es fachlich geht, für die Auswahl. */
  thema: string;
  icon: string;
  lage: string[];
  ziel: string;
  tage: number;
  geraete: GeraetArt[];
  /** Versuche, die hier Geräte oder Regler freischalten. */
  versuche: string[];
  /** Schwellen der Regler dürfen verstellt werden. */
  regelbar?: boolean;
  /** Die wachsende Station: Fragen und Sterne gehören dort zu den Etappen. */
  frei?: boolean;
  /** Die Offene See: überleben, solange es geht. */
  see?: boolean;
  vorhersage: Frage;
  erklaerung: Frage;
  merke: string;
  ausblick: string;
  /** Der zweite Stern: gut gelöst. */
  gut: { text: string; ok: (z: Zustand) => boolean };
  schluss: string;
  start: (l?: { saat?: number; stufe?: Seegang }) => Zustand;
}

export const RAEUME: Record<RaumArt, { name: string; volumen: number; icon: string }> = {
  schlaf: { name: "Schlafraum", volumen: 100, icon: "🛏️" },
  klasse: { name: "Klassenraum", volumen: 120, icon: "📚" },
  technik: { name: "Technikraum", volumen: 80, icon: "🔧" },
  garten: { name: "Garten", volumen: 100, icon: "🌱" },
};
export const LEUTE_MAX = LEUTE.length;
export const SPALTEN = 4;
export const ZEILEN = 2;

/** Ein Raum voll Luft, auf Wunsch schon verbraucht oder aufgeheizt. */
export function neuerRaum(art: RaumArt, id: string, spalte: number, zeile = 0, luft: { o2?: number; co2?: number; grad?: number } = {}): Raum {
  const { o2 = 0.2095, co2 = 0.0004, grad = 20 } = luft;
  const temperatur = NULLPUNKT + grad, { name, volumen } = RAEUME[art];
  return { id, art, name, spalte, zeile, volumen, temperatur, luft: luftFuer(volumen, grad, o2, co2) };
}

export const neuesGeraet = (nr: number, art: GeraetArt, raum: string, t = 0): Geraet => {
  const r = GERAETE[art].regler;
  return { id: `g${nr}`, art, raum, an: true, laeuft: false, regler: false, starts: 0, defekt: false, leistung: 0, umsatz: 0, gebaut: t, ...(r ? { ein: r.ein, aus: r.aus } : {}) };
};

interface Aufbau {
  leute?: number;
  luft?: { o2?: number; co2?: number; grad?: number };
  garten?: boolean;
  geraete?: [GeraetArt, string][];
  /** Vorräte in kg */
  kg?: Partial<Record<LagerStoff, number>>;
  watt?: number;
  akku?: number;
  wand?: number;
  material: number;
  rauschen?: number;
  startsMax?: number;
  stoerungen?: Stoerung[];
  boot?: Boot;
  anpassen?: (z: Zustand) => void;
}

function station(auftrag: string, a: Aufbau): Zustand {
  const raeume = [neuerRaum("schlaf", "schlaf", 0, 0, a.luft), neuerRaum("klasse", "klasse", 1, 0, a.luft), neuerRaum("technik", "technik", 2, 0, a.luft)];
  const tueren: [string, string][] = [["schlaf", "klasse"], ["klasse", "technik"]];
  if (a.garten) { raeume.push(neuerRaum("garten", "garten", 3, 0, a.luft)); tueren.push(["technik", "garten"]); }
  const geraete = (a.geraete ?? []).map(([art, raum], i) => neuesGeraet(i + 1, art, raum));
  const kg: Record<LagerStoff, number> = { H2O: 400, Nahrung: 30, CaOH2: 60, CaCO3: 0, ...a.kg };
  const crew = LEUTE.slice(0, a.leute ?? 4), akku = a.akku ?? 10;
  const z: Zustand = {
    auftrag, t: 0, raeume, tueren, geraete, crew,
    lager: Object.fromEntries(Object.entries(kg).map(([s, m]) => [s, m / molmasse(s as LagerStoff)])) as Record<LagerStoff, number>,
    reserve: crew.length * CO2_JE_MENSCH * RESERVE_TAGE * TAG,
    draussen: { H2: 0, CO2: 0, CH4: 0 }, wasserstoff: 0, zufuhr: { stoffe: {}, waerme: 0 },
    strom: { versorgung: a.watt ?? 2000, grund: GRUNDLAST, akku: akku * 3.6e6, akkuMax: 2 * akku * 3.6e6, last: GRUNDLAST, ausfall: false },
    energie: { geliefert: 0, nahrung: 0, reaktion: 0, meer: 0, chemisch: 0 },
    wand: a.wand ?? UA_MEER, material: a.material, naechsteNr: geraete.length + 1,
    rauschen: a.rauschen ?? 0, startsMax: a.startsMax ?? 0,
    stoerungen: a.stoerungen ?? [], boot: a.boot ?? null, bau: null, see: null,
    ereignisse: [], aktiv: [], verlauf: Object.fromEntries(raeume.map(r => [r.id, []])),
    co2Spitze: 0, o2Tief: 1, tempSpitze: 0, ernte: 0, lernstunden: 0,
    ende: null,
  };
  a.anpassen?.(z);
  return z;
}

const BASIS: GeraetArt[] = ["sensor", "luefter", "waescher", "elektrolyseur"];
const LUFT_FERTIG: [GeraetArt, string][] = [["waescher", "technik"], ["luefter", "klasse"]];

const dickeLuft: Auftrag = {
  id: "dicke-luft", nr: 1, titel: "Dicke Luft", thema: "Atmung und Luft", icon: "💨",
  lage: [
    "Willkommen in der Schule Tiefblau, 200 Meter unter dem Meer. Vier Leute sind schon da: Mira, Jonte, Safi und Lou.",
    "Die Station ist dicht. Keine Luft kommt herein, keine geht hinaus. In sechs Tagen bringt ein Boot Nachschub.",
  ],
  ziel: "Halte die Crew sechs Tage lang gesund.",
  tage: 6,
  geraete: [...BASIS, "tauscher"],
  versuche: ["kalkwasser"],
  vorhersage: {
    frage: "Was wird in der dichten Station zuerst gefährlich?",
    richtig: "co2",
    wahl: [
      { id: "o2", text: "Es ist zu wenig Sauerstoff da", antwort: "Du hast auf Sauerstoffmangel getippt." },
      { id: "co2", text: "Es ist zu viel Kohlenstoffdioxid da", antwort: "Du hast auf Kohlenstoffdioxid getippt." },
      { id: "waerme", text: "Es wird zu heiß", antwort: "Du hast auf Hitze getippt." },
    ],
  },
  erklaerung: {
    frage: "Warum ist Kohlenstoffdioxid zuerst das Problem, obwohl die Crew etwa so viel Sauerstoff verbraucht, wie sie Kohlenstoffdioxid ausatmet?",
    richtig: "vorrat",
    wahl: [
      { id: "schwer", text: "Kohlenstoffdioxid ist schwerer und verdrängt den Sauerstoff am Boden.", antwort: "In einem Raum mit Leuten und Lüftung mischt sich die Luft. Vergleiche die beiden Kurven: Wo fangen sie an, und wo wird es gefährlich?" },
      { id: "vorrat", text: "Von Sauerstoff ist viel Vorrat in der Luft. Kohlenstoffdioxid stört schon bei wenigen Prozent.", antwort: "Genau. Sauerstoff startet bei 21 % und darf um mehrere Prozentpunkte sinken. Kohlenstoffdioxid startet fast bei 0 % und macht schon bei 3 % krank." },
      { id: "schneller", text: "Die Crew atmet viel mehr Kohlenstoffdioxid aus, als sie Sauerstoff einatmet.", antwort: "Schau auf die Kurven: Sauerstoff sinkt sogar etwas schneller, als Kohlenstoffdioxid steigt. Es kommt darauf an, wo die Kurven anfangen und wo es gefährlich wird." },
    ],
  },
  merke: "In einem dichten Raum wird zuerst das ausgeatmete Kohlenstoffdioxid gefährlich, nicht der fehlende Sauerstoff.",
  ausblick: "Der Sauerstoff sinkt trotzdem weiter. Darum geht es im nächsten Auftrag.",
  gut: { text: "Die Luft war immer gut", ok: z => z.co2Spitze <= 0.014 },
  schluss: "Das Boot legt an. Alle sind wohlauf.",
  start: () => station("dicke-luft", { material: 10 }),
};

const wasserSpalten: Auftrag = {
  id: "wasser-spalten", nr: 2, titel: "Wasser spalten", thema: "Elektrolyse", icon: "⚡",
  lage: [
    "Der Kalkwäscher läuft, das Kohlenstoffdioxid ist im Griff. Aber die Luft in der Station ist alt: Der Sauerstoff ist schon auf 18,5 % gesunken.",
    "Das nächste Boot kommt erst in acht Tagen. Sauerstoffflaschen gibt es nicht, nur Strom und viel Wasser.",
  ],
  ziel: "Sorge acht Tage lang für genug Sauerstoff.",
  tage: 8,
  geraete: [...BASIS, "kuehlgeraet"],
  versuche: ["hofmann"],
  vorhersage: {
    frage: "Woher könnte die Station neuen Sauerstoff bekommen?",
    richtig: "wasser",
    wahl: [
      { id: "wasser", text: "Aus dem Wasser im Tank", antwort: "Du hast auf das Wasser getippt." },
      { id: "kalk", text: "Aus dem Kalkwäscher, er reinigt ja die Luft", antwort: "Du hast auf den Kalkwäscher getippt." },
      { id: "luefter", text: "Aus dem Lüfter, er bringt frische Luft", antwort: "Du hast auf den Lüfter getippt." },
    ],
  },
  erklaerung: {
    frage: "Wo war der neue Sauerstoff, bevor der Elektrolyseur ihn freigesetzt hat?",
    richtig: "gebunden",
    wahl: [
      { id: "blasen", text: "Als Gasbläschen, die im Wasser gelöst waren.", antwort: "Im Wasser ist nur ganz wenig Sauerstoff gelöst, das würde kaum für ein paar Minuten reichen. Schau auf die Gerätekarte: Was wird beim Betrieb weniger?" },
      { id: "strom", text: "Er ist aus dem elektrischen Strom entstanden.", antwort: "Strom liefert Energie, aber keine Atome. Schau auf die Gerätekarte: Welcher Stoff geht hinein?" },
      { id: "gebunden", text: "Er war im Wasser mit Wasserstoff verbunden.", antwort: "Genau. Der Strom liefert die Energie, um die Verbindung zu trennen: 2 H₂O → 2 H₂ + O₂. Kein Atom kommt dazu, keines geht verloren." },
    ],
  },
  merke: "Elektrolyse zerlegt Wasser in Wasserstoff und Sauerstoff. Der Strom liefert dafür die Energie, die Atome stammen aus dem Wasser.",
  ausblick: "Der Wasserstoff blubbert ungenutzt ins Meer. Und der Löschkalk im Wäscher reicht auch nicht ewig.",
  gut: { text: "Der Sauerstoff blieb über 17 %", ok: z => z.o2Tief >= 0.17 },
  schluss: "Das Boot legt an. Alle atmen auf.",
  start: () => station("wasser-spalten", { material: 8, luft: { o2: 0.185, co2: 0.004, grad: 23 }, geraete: LUFT_FERTIG, watt: 1800, wand: 27 }),
};

const derKalk: Auftrag = {
  id: "der-kalk", nr: 3, titel: "Der Kalk", thema: "Massenerhaltung", icon: "🪨",
  lage: [
    "Das Boot hatte zu wenig Löschkalk an Bord. Es sind nur noch 8 Kilogramm da, das reicht für gut einen Tag.",
    "Im Lager wächst dafür ein Haufen Kalkstein. Er stammt aus dem Kalkwäscher, und niemand weiß, wohin damit. Das nächste Boot kommt in acht Tagen.",
  ],
  ziel: "Halte die Luft acht Tage lang sauber.",
  tage: 8,
  geraete: [...BASIS, "kuehlgeraet", "kalkofen"],
  versuche: ["brennen"],
  vorhersage: {
    frage: "Der Löschkalk im Wäscher wird immer weniger. Wo ist er am Ende?",
    richtig: "stein",
    wahl: [
      { id: "weg", text: "Er ist verbraucht und verschwunden", antwort: "Du hast vermutet, dass der Löschkalk verschwindet." },
      { id: "stein", text: "Er steckt im Kalkstein", antwort: "Du hast vermutet, dass er im Kalkstein steckt." },
      { id: "luft", text: "Er hat sich als Staub in der Luft verteilt", antwort: "Du hast vermutet, dass er als Staub in der Luft ist." },
    ],
  },
  erklaerung: {
    frage: "Die Crew hat acht Tage lang Kohlenstoffdioxid ausgeatmet, und der Kalk lief im Kreis. Wo ist das Kohlenstoffdioxid geblieben?",
    richtig: "meer",
    wahl: [
      { id: "verbrannt", text: "Es ist im Ofen verbrannt.", antwort: "Kohlenstoffdioxid brennt nicht, damit löscht man sogar Feuer. Schau auf der Karte des Kalkofens unter »heraus«." },
      { id: "kalk", text: "Es steckt im Löschkalk und wird dort immer mehr.", antwort: "Vergleiche die Formeln: Löschkalk ist Ca(OH)₂, darin ist gar kein Kohlenstoff. Kalkstein ist CaCO₃. Was passiert mit dem C im Ofen?" },
      { id: "meer", text: "Der Kalk hat es festgehalten, und der Ofen hat es nach draußen abgegeben.", antwort: "Genau. Der Kalk ist nur das Transportmittel: Er bringt das Kohlenstoffdioxid aus der Luft zum Ofen, und von dort geht es hinaus ins Meer." },
    ],
  },
  merke: "Bei einer Reaktion geht keine Masse verloren. Der Kalk läuft im Kreis: Er nimmt Kohlenstoffdioxid auf und gibt es im Ofen wieder ab.",
  ausblick: "Der Kreislauf kostet Strom, und jedes Watt wird am Ende zu Wärme. In der Station wird es langsam warm.",
  gut: { text: "Die Luft war immer gut", ok: z => z.co2Spitze <= 0.014 },
  schluss: "Das Boot legt an. Der Kalkkreislauf läuft.",
  start: () => station("der-kalk", { material: 8, luft: { o2: 0.207, co2: 0.004, grad: 22 }, geraete: [...LUFT_FERTIG, ["elektrolyseur", "technik"]], kg: { CaOH2: 8, CaCO3: 20 }, watt: 2300, wand: 32 }),
};

const heiss: Auftrag = {
  id: "heiss", nr: 4, titel: "Heiß im kalten Meer", thema: "Wärme", icon: "🌡️",
  lage: [
    "Zwei Neue sind eingezogen: Noor und Emil. Sechs Leute, ein Elektrolyseur, ein Kalkofen, und alle Geräte laufen.",
    "Weil alle froren, wurden die Wände dick gedämmt. Draußen hat das Meer 4 °C, aber drinnen wird es jetzt jede Stunde wärmer.",
  ],
  ziel: "Halte es sechs Tage lang aus, ohne dass es zu heiß wird.",
  tage: 6,
  geraete: [...BASIS, "kalkofen", "kuehlgeraet", "tauscher"],
  versuche: ["flaeche"],
  vorhersage: {
    frage: "Du stellst ein Kühlgerät mitten in den heißen Raum und schaltest es ein. Was macht die Temperatur im Raum?",
    richtig: "steigt",
    wahl: [
      { id: "sinkt", text: "Sie sinkt", antwort: "Du hast vermutet, dass sie sinkt." },
      { id: "gleich", text: "Sie bleibt gleich", antwort: "Du hast vermutet, dass sie gleich bleibt." },
      { id: "steigt", text: "Sie steigt", antwort: "Du hast vermutet, dass sie steigt." },
    ],
  },
  erklaerung: {
    frage: "Warum hilft der Wärmetauscher, das Kühlgerät im Raum aber nicht?",
    richtig: "hinaus",
    wahl: [
      { id: "staerker", text: "Der Wärmetauscher hat einfach mehr Leistung.", antwort: "Vergleiche die Gerätekarten: Der Wärmetauscher braucht viel weniger Strom als das Kühlgerät. Wohin geht bei beiden die Wärme?" },
      { id: "hinaus", text: "Der Wärmetauscher bringt Wärme ins Meer. Beim Kühlgerät bleibt sie im Raum.", antwort: "Genau. Wärme verschwindet nicht, sie geht nur woandershin. Das Kühlgerät gibt hinten alles wieder ab, was es vorn aufnimmt, und den Strom noch dazu." },
      { id: "kaelte", text: "Der Wärmetauscher holt Kälte aus dem Meer herein.", antwort: "Kälte ist kein Stoff, der wandert. Es fließt immer Wärme, und zwar vom Warmen zum Kalten. In welche Richtung also?" },
    ],
  },
  merke: "Wärme verschwindet nicht. Sie fließt von warm nach kalt, und zwar umso schneller, je größer Fläche und Temperaturunterschied sind.",
  ausblick: "Jetzt laufen viele Geräte gleichzeitig. Es wird Zeit, dass sie sich selbst regeln, und zwar klug.",
  gut: { text: "Es wurde nie wärmer als 30 °C", ok: z => z.tempSpitze <= 30 },
  schluss: "Das Boot legt an. In der Station ist es angenehm.",
  start: () => station("heiss", {
    leute: 6, material: 4, wand: 22, luft: { o2: 0.207, co2: 0.004, grad: 19 },
    geraete: [...LUFT_FERTIG, ["elektrolyseur", "technik"], ["kalkofen", "technik"]], kg: { CaOH2: 40, CaCO3: 20 }, watt: 3000,
  }),
};

const regler: Auftrag = {
  id: "regler", nr: 5, titel: "Der nervöse Regler", thema: "Regeln mit Schwellen", icon: "🎛️",
  lage: [
    "Der Elektrolyseur hat eine neue Regel bekommen: WENN Sauerstoff unter 20,4 % DANN an, WENN über 20,4 % DANN aus. Klingt vernünftig.",
    "Aber es klackt ununterbrochen aus dem Technikraum. Der Schalter hält 20 Starts aus, dann ist er hinüber. Ersatzteile sind knapp.",
  ],
  ziel: "Bring die Station neun Tage lang sicher durch. Der Schalter darf dabei nicht den Geist aufgeben.",
  tage: 9,
  geraete: [...BASIS, "tauscher", "kalkofen"],
  versuche: ["schwelle"],
  regelbar: true,
  vorhersage: {
    frage: "Der Schalter klackt ständig. Woran liegt das?",
    richtig: "schwelle",
    wahl: [
      { id: "kaputt", text: "Der Sensor ist kaputt", antwort: "Du hast auf einen kaputten Sensor getippt." },
      { id: "schwelle", text: "Ein- und Ausschaltpunkt sind gleich", antwort: "Du hast auf die gleichen Schaltpunkte getippt." },
      { id: "schwach", text: "Der Elektrolyseur ist zu schwach", antwort: "Du hast auf einen zu schwachen Elektrolyseur getippt." },
    ],
  },
  erklaerung: {
    frage: "Warum schaltet der Regler mit zwei Schwellen viel seltener?",
    richtig: "abstand",
    wahl: [
      { id: "genauer", text: "Weil er genauer misst.", antwort: "Der Sensor ist derselbe und zittert wie vorher. Was muss zwischen »aus« und dem nächsten »an« mit dem Sauerstoff geschehen?" },
      { id: "abstand", text: "Weil der Wert erst den ganzen Weg zwischen den Schwellen zurücklegen muss.", antwort: "Genau. Kleines Zittern reicht nicht mehr zum Umschalten. Dafür schwankt der Sauerstoff stärker. So arbeiten auch Kühlschrank und Heizung." },
      { id: "langsam", text: "Weil der Elektrolyseur dadurch langsamer arbeitet.", antwort: "Wenn er läuft, läuft er immer mit 1.200 W. Vergleiche, wie lange er an und wie lange er aus ist." },
    ],
  },
  merke: "Ein Regler braucht zwei Schwellen mit Abstand. Zu eng heißt ständiges Schalten, zu weit heißt starke Schwankung.",
  ausblick: "Luft, Kalk, Wärme und Regler laufen. Nur das Essen kommt noch immer mit dem Boot.",
  gut: { text: "Höchstens 12 Starts, immer 18 bis 23,5 % Sauerstoff", ok: z => z.geraete.every(g => !GERAETE[g.art].regler || GERAETE[g.art].regler!.groesse !== "O2" || (g.starts <= 12 && !g.defekt)) && z.o2Tief >= 0.18 && !z.ereignisse.some(e => e.schluessel === "o2-hoch") },
  schluss: "Das Boot legt an. Aus dem Technikraum ist nur leises Summen zu hören.",
  start: () => station("regler", {
    material: 4, luft: { o2: 0.204, co2: 0.004, grad: 22 }, rauschen: 0.001, startsMax: 20,
    geraete: [...LUFT_FERTIG, ["elektrolyseur", "technik"], ["tauscher", "technik"], ["sensor", "technik"]], kg: { CaOH2: 80 }, watt: 2100,
    anpassen: z => { const g = z.geraete.find(x => x.art === "elektrolyseur")!; g.ein = 0.204; g.aus = 0.204; },
  }),
};

const licht: Auftrag = {
  id: "licht", nr: 6, titel: "Licht ist teuer", thema: "Fotosynthese", icon: "🌿",
  lage: [
    "Ein Sturm hält die Boote im Hafen. Das Essen im Lager reicht nur für sechs Tage, das nächste Boot kommt in neun.",
    "Die Station hat einen neuen Raum: den Garten. Dort könnten Algen wachsen. Dafür hat das Festland mehr Strom freigegeben.",
  ],
  ziel: "Bring die Crew neun Tage lang satt durch.",
  tage: 9,
  geraete: [...BASIS, "tauscher", "kalkofen", "becken"],
  versuche: ["licht"],
  regelbar: true,
  vorhersage: {
    frage: "Woraus bauen Algen den größten Teil ihrer Masse auf?",
    richtig: "co2",
    wahl: [
      { id: "naehrstoffe", text: "Aus Nährstoffen wie Dünger", antwort: "Du hast auf Nährstoffe getippt." },
      { id: "co2", text: "Aus Kohlenstoffdioxid und Wasser", antwort: "Du hast auf Kohlenstoffdioxid und Wasser getippt." },
      { id: "licht", text: "Aus dem Licht", antwort: "Du hast auf das Licht getippt." },
    ],
  },
  erklaerung: {
    frage: "Bei sehr sauberer Luft wachsen die Algen schlechter, obwohl die Lampen gleich hell sind. Warum?",
    richtig: "minimum",
    wahl: [
      { id: "minimum", text: "Dann fehlt ihnen Kohlenstoffdioxid. Der knappste Stoff bestimmt das Wachstum.", antwort: "Genau. Kohlenstoffdioxid ist für die Crew Abfall und für die Algen Baustoff. Fehlt es, hilft auch mehr Licht nicht." },
      { id: "sauerstoff", text: "Dann haben sie zu wenig Sauerstoff zum Wachsen.", antwort: "Algen geben unter Licht mehr Sauerstoff ab, als sie selbst brauchen. Schau auf der Gerätekarte, was hineingeht." },
      { id: "waerme", text: "Dann ist es ihnen zu kalt.", antwort: "Die Temperatur ändert sich dadurch kaum. Vergleiche in der Ansicht »Rechenweg« Licht und Kohlenstoffdioxid." },
    ],
  },
  merke: "Pflanzen und Algen bauen ihre Masse aus Kohlenstoffdioxid und Wasser auf. Das Licht liefert die Energie, und der knappste Faktor begrenzt das Wachstum.",
  ausblick: "Aus Abfall wird Baustoff, und der Kreis schließt sich fast. Bereit für die große Prüfung?",
  gut: { text: "Das Lager war am Ende nicht leer, und es blieb unter 30 °C", ok: z => z.lager.Nahrung > 0 && !z.ereignisse.some(e => e.schluessel === "hunger") && z.tempSpitze <= 30 },
  schluss: "Das Boot legt an. Die Crew hat sich sogar an Algensuppe gewöhnt.",
  start: () => station("licht", {
    garten: true, material: 16, luft: { o2: 0.208, co2: 0.006, grad: 22 },
    geraete: [...LUFT_FERTIG, ["elektrolyseur", "technik"], ["tauscher", "technik"], ["sensor", "garten"]],
    kg: { CaOH2: 80, Nahrung: 15 }, watt: 6500, akku: 20,
  }),
};

const allein: Auftrag = {
  id: "allein", nr: 7, titel: "Zehn Tage allein", thema: "Alles zusammen", icon: "🏆",
  lage: [
    "Die große Prüfung: zehn Tage ohne Boot, sechs Leute, und die Station ist fast leer. Du baust alles selbst auf.",
    "Der Löschkalk reicht für einen Tag, das Essen für acht. Und die Wetterstation warnt: Am fünften Tag beschädigt ein Seebeben das Kabel. Zwölf Stunden lang kommt dann nur ein Fünftel des Stroms.",
  ],
  ziel: "Bring alle sechs zehn Tage lang gesund durch.",
  tage: 10,
  geraete: ["sensor", "luefter", "waescher", "elektrolyseur", "tauscher", "kuehlgeraet", "kalkofen", "becken", "turbine"],
  versuche: ["kalkwasser", "hofmann", "brennen", "flaeche", "licht"],
  regelbar: true,
  vorhersage: {
    frage: "Was wird dein größtes Problem sein?",
    richtig: "alles",
    wahl: [
      { id: "luft", text: "Die Luft", antwort: "Du hast auf die Luft getippt." },
      { id: "strom", text: "Der Strom", antwort: "Du hast auf den Strom getippt." },
      { id: "essen", text: "Das Essen", antwort: "Du hast auf das Essen getippt." },
      { id: "alles", text: "Dass jede Lösung ein neues Problem macht", antwort: "Du hast darauf getippt, dass alles zusammenhängt." },
    ],
  },
  erklaerung: {
    frage: "Welcher Kreislauf braucht am Ende trotzdem ständig Nachschub von außen?",
    richtig: "energie",
    wahl: [
      { id: "kohlenstoff", text: "Der Kohlenstoff: Er wird beim Atmen verbraucht.", antwort: "Der Kohlenstoff wandert nur: Nahrung, Atem, Kalkstein oder Alge. Atome werden nicht verbraucht." },
      { id: "energie", text: "Die Energie: Sie fließt durch und endet als Wärme im Meer.", antwort: "Genau. Stoffe lassen sich im Kreis führen, Energie nicht. Sie kommt durchs Kabel, treibt alles an und geht als Wärme ins Meer. So ist es auch auf der Erde, nur kommt sie dort von der Sonne." },
      { id: "wasser", text: "Das Wasser: Es wird vom Elektrolyseur vernichtet.", antwort: "Wasser wird zerlegt, nicht vernichtet. Mit einer Brennstoffzelle könnte man es aus den beiden Gasen sogar zurückgewinnen." },
    ],
  },
  merke: "Stoffe können im Kreis laufen, Energie fließt hindurch. Eine Station bleibt nur am Leben, wenn beides zusammenpasst.",
  ausblick: "Du hast alle Aufträge geschafft. In deiner Station baust du alles selbst, so groß, wie du willst.",
  gut: { text: "Die Crew war nie in Gefahr", ok: z => z.co2Spitze <= 0.02 && z.o2Tief >= 0.17 && z.tempSpitze <= 32 && !z.ereignisse.some(e => e.schluessel === "hunger") },
  schluss: "Das Boot legt an. Zehn Tage allein, und alle sind wohlauf!",
  start: () => station("allein", {
    leute: 6, garten: true, material: 38, luft: { grad: 21 }, kg: { CaOH2: 10, Nahrung: 27 }, watt: 7000, akku: 30,
    stoerungen: [{ von: 4 * TAG + 6 * STUNDE, bis: 4 * TAG + 18 * STUNDE, faktor: 0.2, text: "Seebeben! Das Kabel ist beschädigt: Zwölf Stunden lang kommt nur ein Fünftel des Stroms." }],
  }),
};

/** Das Hauptspiel: eine Station, die in Etappen wächst (etappen.ts). Gebaut wird aus selbst gemachten Teilen (werkstatt.ts). */
const wachsend: Auftrag = {
  id: "station", nr: 8, titel: "Deine Station", thema: "Bauen und wachsen", icon: "🏗️",
  lage: [
    "Willkommen in Tiefblau, 200 Meter unter dem Meer. Drei Räume, drei Leute und eine Werkbank: Daraus soll eine ganze Schule werden.",
    "Rohstoffe kommen mit dem Boot und aus dem Wrack nebenan. Bauteile und Geräte macht die Crew selbst, und das dauert. Fang also rechtzeitig an.",
  ],
  ziel: "Baue Etappe für Etappe eine Schule, die sich selbst versorgt.",
  tage: 150,
  geraete: Object.keys(GERAETE) as GeraetArt[],
  versuche: ["kalkwasser", "hofmann", "brennen", "flaeche", "schwelle", "licht"],
  regelbar: true, frei: true,
  vorhersage: { frage: "", richtig: "", wahl: [] },
  erklaerung: { frage: "", richtig: "", wahl: [] },
  merke: "", ausblick: "",
  gut: { text: "Das Festland musste nie aushelfen", ok: z => !z.bau?.hilfen.length },
  schluss: "150 Tage! Deine Station läuft wie ein Uhrwerk.",
  start: () => station("station", {
    leute: 3, material: 0, kg: { CaOH2: 60, Nahrung: 16, H2O: 300 }, watt: 2300, akku: 15, wand: 21, rauschen: 0.001,
    geraete: [["werkbank", "technik"]],
    boot: { alleTage: 4, kg: { Nahrung: 14, CaOH2: 20, H2O: 50 }, roh: { metall: 18, kupfer: 6, sand: 10 }, hoechstens: LEUTE.length },
    anpassen: z => {
      // Angefangen wird mittags, damit gleich etwas geschieht.
      z.t = 12 * STUNDE;
      for (const r of z.raeume) r.speicher = SPEICHER_STATION;
      z.bau = leererBau();
      z.bau.roh = { metall: 24, kupfer: 9, sand: 16 };
      z.bau.geborgen = { ...z.bau.roh };
    },
  }),
};

/** Überleben: dieselbe Werkstatt, aber Wetter, Funksprüche und immer weniger Hilfe (see.ts). */
const offeneSee: Auftrag = {
  id: "offen", nr: 9, titel: "Offene See", thema: "Überleben", icon: "🌊",
  lage: [
    "Weit draußen, wo das Festland kaum noch hilft: Alle zehn Tage kommt weniger Strom durch das Kabel, und die Boote werden kleiner.",
    "Stürme und Flauten kündigen sich zwei Tage vorher an. Was ihr bestellt, erforscht und baut, entscheidet ihr. Wird es lebensgefährlich, steigt die Crew in die Rettungskapsel.",
  ],
  ziel: "Halte so lange durch, wie du kannst.",
  tage: SEE_TAGE, geraete: Object.keys(GERAETE) as GeraetArt[], versuche: wachsend.versuche, regelbar: true, frei: true, see: true,
  vorhersage: wachsend.vorhersage, erklaerung: wachsend.erklaerung, merke: "", ausblick: "",
  gut: { text: `${MARKEN[1]} Tage`, ok: z => z.t >= MARKEN[1] * TAG },
  schluss: `${SEE_TAGE} Tage auf offener See! So lange hat das noch niemand geschafft.`,
  start: (l = {}) => station("offen", {
    leute: 3, material: 0, kg: { CaOH2: 48, Nahrung: 18, H2O: 120 }, watt: SEEGANG[l.stufe ?? "rau"].watt, akku: 10, wand: 21, rauschen: 0.001, startsMax: 200,
    geraete: [["werkbank", "technik"]],
    anpassen: z => {
      z.t = 12 * STUNDE;
      for (const r of z.raeume) r.speicher = SPEICHER_STATION;
      z.bau = leererBau();
      // Alle Etappen gelten als geschafft: Jedes Gerät ist zu haben, das nicht erst erforscht werden muss.
      z.bau.etappe = 99;
      z.bau.roh = { metall: 40, kupfer: 14, sand: 24 };
      z.bau.geborgen = { ...z.bau.roh };
      z.see = neueSee(l.saat ?? 1, l.stufe ?? "rau");
    },
  }),
};

export const AUFTRAEGE: readonly Auftrag[] = [dickeLuft, wasserSpalten, derKalk, heiss, regler, licht, allein, wachsend, offeneSee];
export const auftragNach = (id?: string) => AUFTRAEGE.find(a => a.id === id) ?? AUFTRAEGE[0];
/** Die Station ist immer offen, von den kurzen Aufträgen öffnet jeder den nächsten. */
export const oeffnetNach = (a: Auftrag) => (a.frei ? null : AUFTRAEGE[a.nr - 2] ?? null);

export const zielZeit = (a: Auftrag) => a.tage * TAG;

/** Sterne: geschafft · gut gelöst · richtig erklärt. Die Vorhersage zählt bewusst nicht. */
export function sterne(a: Auftrag, z: Zustand, erklaertOk: boolean): boolean[] {
  if (a.see) return MARKEN.map(n => z.t >= n * TAG);
  const da = z.ende === "geschafft";
  return a.frei ? [da, da && a.gut.ok(z)] : [da, da && a.gut.ok(z), da && erklaertOk];
}
export const sternTexte = (a: Auftrag) => a.see ? MARKEN.map(n => `${n} Tage`) : ["Alle sind gesund geblieben", a.gut.text, ...(a.frei ? [] : ["Du kannst es erklären"])];
