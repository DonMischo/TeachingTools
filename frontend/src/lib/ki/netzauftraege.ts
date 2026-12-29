/**
 * Die fünf Aufträge der Station »Dein Netz«.
 *
 * Jeder stellt eine Ausgangslage ein, in der etwas Bestimmtes passiert — meist
 * geht es zuerst mit Absicht schief — und hakt von selbst ab, wenn es so weit
 * ist. Die Schwellen sind gemessen, nicht geschätzt (Test `kiNetzbau.test.ts`);
 * wer am Übungsstoff in `gesichter.ts` dreht, misst neu.
 */
import type { Messung } from "./netzbau";
import { quote } from "./netzbau";
import { UEBUNG_JE, type Hand, type Punktbild } from "./gesichter";

export type Aufgabe = "gesichter" | Punktbild;
export type GemalteHand = Exclude<Hand, "ich">;

/** Alles, was man an der Station einstellen kann. */
export type Aufbau = {
  aufgabe: Aufgabe;
  /** Neuronen je verdeckter Schicht. */
  verdeckt: number[];
  rate: number;
  /** Wessen Zeichnungen im Übungsheft stehen. */
  haende: Hand[];
  /** Zeichnungen je Hand und Miene im Übungsheft. */
  je: number;
};

/** Grenzen des Baukastens: klein genug, dass man jedes Neuron sieht. */
export const MAX_SCHICHTEN = 3;
export const MAX_NEURONEN = 8;
export const RATEN = [0.03, 0.1, 0.3, 1, 3, 10, 30];
export const MENGEN = [1, 4, UEBUNG_JE];

/**
 * Startwert der Grundstellung. Gemessen über 20 Startwerte: Alle kommen in 60
 * Durchgängen auf 100 % im Übungsheft und 89 bis 93 % in der Prüfung.
 */
export const NETZ_SEED = 3;

/** Was gerade zu messen ist — daran entscheidet sich, ob ein Schritt geschafft ist. */
export type Lage = {
  aufbau: Aufbau;
  durchgaenge: number;
  uebung: Messung;
  pruefung: Messung;
  jeHand: Partial<Record<Hand, Messung>>;
  /** Wie oft der Fehler seit dem Neustart deutlich gestiegen statt gefallen ist. */
  spruenge: number;
  /** Eine selbst gemalte Zeichnung wurde richtig erkannt. */
  eigenesErkannt: boolean;
};

export type Schritt = { text: string; wenn: (l: Lage) => boolean };
export type Auftrag = {
  id: string;
  icon: string;
  titel: string;
  frage: string;
  aufbau: Aufbau;
  schritte: Schritt[];
  /** Steht erst da, wenn alles abgehakt ist. */
  fazit: string;
};

const ALLE: Hand[] = ["ada", "bo", "cem", "ich"];
const hand = (l: Lage, h: Hand) => { const m = l.jeHand[h]; return m ? quote(m) : 0; };

export const GRUNDAUFBAU: Aufbau = { aufgabe: "gesichter", verdeckt: [6], rate: 0.3, haende: ALLE, je: UEBUNG_JE };

export const AUFTRAEGE: Auftrag[] = [
  {
    id: "netz-lernen",
    icon: "🙂",
    titel: "Bring es ihm bei",
    frage: "Das Netz ist frisch gewürfelt und kann noch nichts. Schafft es drei Mienen, wenn es nur übt?",
    aufbau: GRUNDAUFBAU,
    schritte: [
      { text: "Lass es üben, bis es 85 % der Prüfung schafft.", wenn: l => l.durchgaenge > 0 && quote(l.pruefung) >= 0.85 },
      { text: "Male selbst ein Gesicht, sag dazu, was es ist, und lass es richtig erkennen.", wenn: l => l.eigenesErkannt },
    ],
    fazit: "Niemand hat dem Netz gesagt, dass es auf den Mund achten soll. Es hat nur Gewichte nachgestellt, bis der Fehler klein war. Schau dir die Bilder in der ersten Schicht an: Dort, wo bei frohen und traurigen Gesichtern etwas anderes steht, sind sie am kräftigsten.",
  },
  {
    id: "netz-klein",
    icon: "🐜",
    titel: "Zu klein",
    frage: "Ein Ring um einen Haufen, und nur zwei Neuronen. Reicht das, wenn man lange genug übt?",
    aufbau: { ...GRUNDAUFBAU, aufgabe: "ring", verdeckt: [2], rate: 1 },
    schritte: [
      { text: "Lass zwei Neuronen 150 Durchgänge üben. Was bleibt falsch?",
        wenn: l => l.aufbau.aufgabe === "ring" && l.durchgaenge >= 150 && quote(l.uebung) < 0.96 },
      { text: "Baue das Netz größer, bis es 97 % der Prüfung schafft. Wie klein darf es bleiben?",
        wenn: l => l.aufbau.aufgabe === "ring" && quote(l.uebung) >= 0.97 && quote(l.pruefung) >= 0.97 },
    ],
    fazit: "Jedes Neuron der ersten Schicht zieht eine Gerade. Mit zweien lässt sich kein Haufen einzäunen, mit dreien wird ein Dreieck daraus. Länger üben hilft nicht, wenn das Netz zu klein ist. Bei der Spirale kannst du ausprobieren, wie viel sie braucht.",
  },
  {
    id: "netz-hastig",
    icon: "🐇",
    titel: "Zu hastig",
    frage: "Wer größere Schritte macht, ist schneller am Ziel. Oder?",
    aufbau: { ...GRUNDAUFBAU, rate: 30 },
    schritte: [
      { text: "Übe mit der Lernrate 30 und schau auf die Fehlerkurve, bis sie mehrmals nach oben springt.", wenn: l => l.spruenge >= 3 },
      { text: "Stell die Lernrate kleiner, fang mit »↺ Neu« von vorn an und schaff 85 % der Prüfung.",
        wenn: l => l.aufbau.aufgabe === "gesichter" && l.aufbau.rate <= 3 && quote(l.pruefung) >= 0.85 },
    ],
    fazit: "Der Fehler ist wie ein Tal, und die Lernrate sagt, wie weit ein Schritt geht. Ist sie zu groß, springt das Netz über das Tal hinweg und landet am Hang gegenüber, oft höher als vorher. Ist sie winzig, kommt es an, aber es dauert.",
  },
  {
    id: "netz-auswendig",
    icon: "🦜",
    titel: "Auswendig gelernt",
    frage: "Im Übungsheft stehen nur neun Zeichnungen. Kann das Netz danach Gesichter lesen?",
    aufbau: { ...GRUNDAUFBAU, verdeckt: [8], je: 1, haende: ["ada", "bo", "cem"] },
    schritte: [
      { text: "Übe, bis das Übungsheft 100 % zeigt. Vergleiche mit der Prüfung.",
        wenn: l => l.durchgaenge >= 30 && quote(l.uebung) === 1 && quote(l.pruefung) <= 0.8 },
      { text: "Mach es besser: mehr Zeichnungen ins Übungsheft, bis 85 % der Prüfung klappen.",
        wenn: l => l.aufbau.aufgabe === "gesichter" && quote(l.pruefung) >= 0.85 },
    ],
    fazit: "100 % im Übungsheft klingen perfekt, sagen aber nur, dass das Netz diese neun Bilder kennt. Man nennt das Überanpassung. Ob es etwas Allgemeines gelernt hat, zeigen nur Testdaten, die es nie zum Üben bekommt. Deshalb hält man sie streng getrennt.",
  },
  {
    id: "netz-unfair",
    icon: "⚖️",
    titel: "Unfair geübt",
    frage: "Im Übungsheft stehen viele Zeichnungen, aber alle von Cem. Für wen funktioniert das Netz?",
    aufbau: { ...GRUNDAUFBAU, haende: ["cem"] },
    schritte: [
      { text: "Übe nur mit Cems Zeichnungen und lies die Prüfung für jede Person einzeln.",
        wenn: l => hand(l, "cem") >= 0.85 && hand(l, "ada") <= 0.55 && hand(l, "bo") <= 0.55 },
      { text: "Mach es fair: Ändere das Übungsheft, bis bei Ada, Bo und Cem mindestens 75 % stimmen.",
        wenn: l => (["ada", "bo", "cem"] as const).every(h => hand(l, h) >= 0.75) },
    ],
    fazit: "Das Netz war nicht böse und hat auch keinen Rechenfehler gemacht. Es kannte nur eine Art zu zeichnen. Genau so entstehen Gesichtserkennungen, die bei manchen Menschen schlechter funktionieren: In den Trainingsdaten kamen sie zu selten vor. Der Durchschnitt allein verrät das nicht, man muss für jede Gruppe einzeln nachsehen.",
  },
];
