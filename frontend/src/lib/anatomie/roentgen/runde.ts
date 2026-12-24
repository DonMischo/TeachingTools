/** Eine Runde »Röntgen-Detektiv«: welche Fälle drankommen und wie gezählt wird. Reine Funktionen, der Zufall (0 … 1) kommt von außen. */
import type { Klasse } from "../typen";
import { fall, FAELLE, type Blick, type Fall } from "./faelle";

export type Aufgabe = {
  fall: string;
  /** Aus dieser Richtung ist das Bild gemacht. */
  blick: Blick;
  /** Die vier Antworten */
  wahl: string[];
  /** Für den Namen: 1, ½ oder 0 */
  punkte: number;
  blickPunkte: number;
};

export type Runde = {
  aufgaben: Aufgabe[];
  /** Laufende Aufgabe; gleich `aufgaben.length` = Runde zu Ende. */
  nr: number;
  stufe: "name" | "blick" | "loesung";
  /** Falsch angetippte Namen der laufenden Aufgabe */
  falsch: string[];
  /** Gewählte Blickrichtung der laufenden Aufgabe */
  tipp: Blick | null;
};

const RUNDE = 8;
/** So viele Fälle ab Klasse 8 kommen ab Klasse 8 mindestens dran. */
const NEUE = 3;

function mischen<T>(liste: T[], zufall: () => number): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function beginne(klasse: Klasse, zufall: () => number): Runde {
  const topf = mischen(FAELLE.filter(f => f.klasse <= klasse), zufall);
  const neue = klasse > 6 ? topf.filter(f => f.klasse > 6).slice(0, NEUE) : [];
  const faelle = mischen([...neue, ...topf.filter(f => !neue.includes(f)).slice(0, RUNDE - neue.length)], zufall);
  const aufgaben = faelle.map(f => ({
    fall: f.id,
    blick: f.blicke[Math.floor(zufall() * f.blicke.length)],
    wahl: mischen([f.id, ...mischen(f.aehnlich.filter(id => fall(id).klasse <= klasse), zufall).slice(0, 3)], zufall),
    punkte: 0,
    blickPunkte: 0,
  }));
  return { aufgaben, nr: 0, stufe: "name", falsch: [], tipp: null };
}

const hatBlickfrage = (f: Fall) => f.blicke.length > 1;
const trage = (r: Runde, neu: Partial<Aufgabe>) => r.aufgaben.map((a, i) => (i === r.nr ? { ...a, ...neu } : a));

/** Erster Versuch 1 Punkt, zweiter ½; nach dem zweiten falschen kommt gleich die Lösung. */
export function rate(r: Runde, id: string): Runde {
  if (r.stufe !== "name" || r.falsch.includes(id)) return r;
  const f = fall(r.aufgaben[r.nr].fall);
  if (id === f.id) {
    return { ...r, stufe: hatBlickfrage(f) ? "blick" : "loesung", aufgaben: trage(r, { punkte: r.falsch.length ? 0.5 : 1 }) };
  }
  return { ...r, falsch: [...r.falsch, id], stufe: r.falsch.length ? "loesung" : "name" };
}

/** Von wo schaust du? Nur ein Versuch. */
export function schaue(r: Runde, tipp: Blick): Runde {
  if (r.stufe !== "blick") return r;
  return { ...r, tipp, stufe: "loesung", aufgaben: trage(r, { blickPunkte: tipp === r.aufgaben[r.nr].blick ? 1 : 0 }) };
}

export function weiter(r: Runde): Runde {
  return r.stufe === "loesung" ? { ...r, nr: r.nr + 1, stufe: "name", falsch: [], tipp: null } : r;
}

/** Höchstpunktzahl einer Aufgabe */
export const moeglich = (a: Aufgabe) => (hatBlickfrage(fall(a.fall)) ? 2 : 1);
export const punkte = (r: Runde) => r.aufgaben.reduce((s, a) => s + a.punkte + a.blickPunkte, 0);
export const maximum = (r: Runde) => r.aufgaben.reduce((s, a) => s + moeglich(a), 0);
