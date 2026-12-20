/**
 * Lehrplan ↔ Labor: eine Tabelle, drei Verbraucher.
 *
 * Jedes Kapitel hier ist ein Lernbereich des Thüringer Lehrplans Physik 2026
 * (RS und GY, `public/curriculum/physik_thueringen.json`) und sagt, womit das
 * Labor ihn abdeckt: Bauteile, Bauplan, Ereignisarten. Daraus lesen
 *
 *   1. der Kapitel-Wähler im Labor (Thema wählen → Teile und Bauplan stehen bereit,
 *      die Lehrkraft sperrt Teile je Klasse nach `bauteile`),
 *   2. der Lehrplan-Abgleich (`scripts/physik-lehrplan-links.mjs` schreibt den
 *      Link »Physiklabor« an jede Karte des Lernbereichs),
 *   3. der Test `physik.lehrplan.test.ts`: *jede* Karte außer Astronomie gehört
 *      zu genau einem Kapitel — kommt ein Lernbereich dazu, wird er rot.
 *
 * Astronomie ist bewusst draußen (eigene Sims: Sonnensystem, Erdaufbau).
 * Klasse 5/6 steht in Thüringen im Fach »Natur und Technik« und fehlt noch im
 * Datenbestand: die Kapitel dafür sind Platzhalter ohne `lernbereich`.
 */

import type { EreignisArt } from "./kern/ereignis";

export type Block = "5/6" | "7/8" | "9/10";

/** Was das Labor an dieser Stelle schon kann. */
export type Stand = "da" | "teils" | "geplant";

export interface Kapitel {
  id: string;
  titel: string;
  icon: string;
  /** Klassenblock im Gymnasium-Lehrplan; `5/6` = Natur und Technik. */
  block: Block;
  /** Weicht die Regelschule ab (Elektrizitätslehre liegt dort in 9/10), steht es hier. */
  blockRS?: Block;
  /** Fachbereich, nur zur Anzeige (RS und GY ordnen manche Lernbereiche verschieden ein). */
  bereich?: string;
  /** Schlüssel in den Lehrplan-Karten — der Lernbereich allein, er ist in beiden Plänen eindeutig. */
  lernbereich?: string;
  /** Teile aus dem Schrank (TeilArt oder Verbinderart); `~`-Vorsatz = noch nicht gebaut. */
  bauteile: string[];
  /** Bauplan, der das Thema aufstellt (BAUPLAENE), `~` = geplant. */
  bauplan: string;
  /** Ereignisse, die dieses Kapitel in einer Kettenreaktion beisteuert. */
  ereignisse: EreignisArt[];
  stand: Stand;
}

export const KAPITEL: Kapitel[] = [
  // ── 5/6: Natur und Technik (Datenbestand fehlt, Platzhalter) ──────────────
  { id: "nut-bewegen", titel: "Bewegen, Kräfte spüren", icon: "🧲", block: "5/6", bauteile: ["kugel", "klotz", "brett", "feder"], bauplan: "rampe", ereignisse: ["stoss"], stand: "teils" },
  { id: "nut-licht", titel: "Licht und Schatten", icon: "🔦", block: "5/6", bauteile: ["strahler", "spiegel", "klotz", "brett"], bauplan: "schatten", ereignisse: ["licht"], stand: "da" },
  { id: "nut-strom", titel: "Strom im Alltag", icon: "💡", block: "5/6", bauteile: ["batterie", "lampe", "schalter", "kabel"], bauplan: "stromkreis", ereignisse: ["strom", "kontakt"], stand: "da" },
  { id: "nut-waerme", titel: "Warm und kalt", icon: "🌡️", block: "5/6", bauteile: ["thermometer", "widerstand", "batterie"], bauplan: "thermometer-heizen", ereignisse: ["waerme"], stand: "teils" },

  // ── 7/8 ───────────────────────────────────────────────────────────────────
  { id: "licht", titel: "Lichtausbreitung, Reflexion, Brechung", icon: "🔦", block: "7/8", bereich: "Optik", lernbereich: "Lichtausbreitung und Bildentstehung", bauteile: ["strahler", "spiegel", "linse", "prisma", "glasblock", "brett"], bauplan: "brennglas", ereignisse: ["licht"], stand: "teils" },
  { id: "energie-8", titel: "Energie, Erhaltung, Entwertung", icon: "⚡", block: "7/8", bereich: "Energie", lernbereich: "Energie, Energieerhaltung und Energieentwertung", bauteile: ["~energiebuch", "carnotmaschine"], bauplan: "motorwinde", ereignisse: ["stoss", "strom", "waerme", "licht"], stand: "teils" },
  { id: "strom", titel: "Stromkreis, Spannung, Widerstand", icon: "🔌", block: "7/8", blockRS: "9/10", bereich: "Elektrizitätslehre", lernbereich: "Elektrizitätslehre", bauteile: ["batterie", "widerstand", "lampe", "schalter", "kabel", "kondensator", "voltmeter", "amperemeter"], bauplan: "stromkreis", ereignisse: ["strom", "kontakt", "ladung"], stand: "teils" },
  { id: "waerme", titel: "Wärmelehre", icon: "🔥", block: "7/8", bereich: "Wärmelehre", lernbereich: "Wärmelehre", bauteile: ["thermometer", "bimetall", "gaszylinder", "dampfzylinder", "~wasserbad", "~gefaess"], bauplan: "gaskolben", ereignisse: ["waerme", "kontakt", "druck"], stand: "teils" },
  { id: "elektrostatik", titel: "Elektrische Ladung, Influenz, Elektroskop", icon: "⚡", block: "7/8", blockRS: "9/10", bereich: "Elektrizitätslehre", lernbereich: "Elektrizitätslehre", bauteile: ["ladung", "schnipsel", "elektroskop", "plattenkondensator", "kondensator", "reibstab", "reibtuch"], bauplan: "influenz", ereignisse: ["ladung"], stand: "da" },
  { id: "magnetismus", titel: "Magnetismus, Spule, Motor", icon: "🧲", block: "7/8", blockRS: "9/10", bereich: "Elektrizitätslehre", lernbereich: "Magnetismus", bauteile: ["magnet", "spule", "motor"], bauplan: "elektromagnet", ereignisse: ["magnet", "strom"], stand: "teils" },

  // ── 9/10 ──────────────────────────────────────────────────────────────────
  { id: "induktion", titel: "Induktion, Generator, Transformator", icon: "🌀", block: "9/10", bereich: "Elektrizitätslehre", lernbereich: "Induktion, Generator und Transformator", bauteile: ["magnet", "spule", "wechselquelle", "motor", "oszilloskop", "tastkopf", "kondensator"], bauplan: "induktion", ereignisse: ["induktion", "magnet", "strom", "schwingung"], stand: "teils" },
  { id: "halbleiter", titel: "Halbleiter und Solarzelle", icon: "☀️", block: "9/10", bereich: "Elektrizitätslehre", lernbereich: "Halbleiter und Solarzelle", bauteile: ["diode", "led", "solarzelle", "ldr"], bauplan: "led", ereignisse: ["licht", "strom"], stand: "teils" },
  { id: "energie-alltag", titel: "Elektrische Energie und Leistung", icon: "🏭", block: "9/10", bereich: "Energie", lernbereich: "Elektrische Energie und Leistung im Alltag", bauteile: ["zaehler", "~energiebuch", "batterie", "lampe"], bauplan: "zaehler-alltag", ereignisse: ["strom", "waerme"], stand: "teils" },
  { id: "bewegung", titel: "Bewegungen beschreiben", icon: "🏃", block: "9/10", bereich: "Mechanik", lernbereich: "Bewegungen beschreiben", bauteile: ["kugel", "klotz", "brett", "~lichtschranke", "~stoppuhr"], bauplan: "~fallrinne", ereignisse: ["stoss", "kontakt"], stand: "teils" },
  { id: "kraft", titel: "Kraft als Ursache für Bewegungen", icon: "➡️", block: "9/10", bereich: "Mechanik", lernbereich: "Kraft als Ursache für Bewegungen", bauteile: ["klotz", "feder", "seil", "~kraftmesser"], bauplan: "wippe", ereignisse: ["stoss"], stand: "teils" },
  { id: "erhaltung", titel: "Arbeit, Goldene Regel, Erhaltungssätze", icon: "⚖️", block: "9/10", bereich: "Mechanik", lernbereich: "Erhaltungssätze", bauteile: ["scheibe", "seil", "massestueck", "zahnrad", "~kugelstoss"], bauplan: "flaschenzug", ereignisse: ["stoss"], stand: "teils" },
  { id: "schwingung", titel: "Schwingungen und Wellen", icon: "〰️", block: "9/10", bereich: "Schwingungen und Wellen", lernbereich: "Mechanische Schwingungen und Wellen", bauteile: ["massestueck", "feder", "seil", "glocke", "stimmgabel", "lautsprecher", "mikrofon", "schallquelle", "horcher", "schallwand", "wellenseil", "wellenwanne", "kondensator", "spule", "wechselquelle", "oszilloskop", "tastkopf"], bauplan: "resonanz", ereignisse: ["schwingung"], stand: "teils" },
  { id: "spektrum", titel: "Elektromagnetisches Spektrum", icon: "🌈", block: "9/10", bereich: "Schwingungen und Wellen", lernbereich: "Elektromagnetisches Spektrum", bauteile: ["strahler", "prisma", "gitter", "brett", "~sensor"], bauplan: "prisma-spektrum", ereignisse: ["licht"], stand: "teils" },
  { id: "kern", titel: "Radioaktivität und Kernphysik", icon: "☢️", block: "9/10", bereich: "Kernphysik", lernbereich: "Bedeutung von Radioaktivität", bauteile: ["praeparat", "zaehlrohr", "brett", "klotz"], bauplan: "zaehlrohr", ereignisse: ["zerfall"], stand: "da" },
];

/** Teilname ohne Vormerk-`~`; `~` heißt »gibt es noch nicht«. */
export const istGeplant = (name: string): boolean => name.startsWith("~");
export const teilName = (name: string): string => name.replace(/^~/, "");

export const kapitelNachId = (id: string): Kapitel | undefined => KAPITEL.find(k => k.id === id);

/** Das Kapitel zu einer Lehrplan-Karte (über den Lernbereich), sonst `undefined`. */
export function kapitelFuerKarte(karte: { lernbereich: string }): Kapitel | undefined {
  return KAPITEL.find(k => k.lernbereich === karte.lernbereich);
}

/** Alle Teile, die ein Kapitel schon wirklich hat (ohne die vorgemerkten). */
export const vorhandeneTeile = (k: Kapitel): string[] => k.bauteile.filter(t => !istGeplant(t));
