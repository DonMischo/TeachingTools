/**
 * Lernstand einer Person in einem Lehrwerk (so wie er zum Server geht und im Browser liegt).
 *
 * `spuren`: je Spur das Gedächtnis (gedaechtnis.ts). `kategorien`: je Grammatikthema
 * Treffer, Versuche und Zeit. `tage`: Tage mit Übung. `zeiten`: Normzeiten je Aufgabenform.
 * `log`: die letzten 50 Antworten (für den Verlauf in der Lehrkraft-Ansicht).
 */
import { TAG, note, normzeit, normzeitAktualisieren, stufe, verbuche, type Normzeiten, type Spur, type Stufe } from "./gedaechtnis";
import type { Karte } from "./mix";

export type Kategorie = { n: number; r: number; ms: number };
export type LogEintrag = { zeit: string; text: string; ok: boolean };

export type Lernstand = {
  version: 1;
  spuren: Record<string, Spur>;
  kategorien: Record<string, Kategorie>;
  tage: string[];
  zeiten: Normzeiten;
  log: LogEintrag[];
  /** Sekunden aktiver Übung insgesamt. */
  sekunden: number;
};

export const leererStand = (): Lernstand => ({ version: 1, spuren: {}, kategorien: {}, tage: [], zeiten: {}, log: [], sekunden: 0 });

export const tagVon = (t: number): string => new Date(t).toISOString().slice(0, 10);

export type Ergebnis = {
  karte: Karte;
  urteil: "richtig" | "fast" | "falsch";
  ms: number;
  hilfe?: boolean;
  /** Welches andere Wort wurde statt des richtigen gewählt/getippt? (Wort-ID) */
  verwechselt?: string;
  kategorie?: string;
  text: string;
};

/** Eine Antwort in den Stand einarbeiten. Der Stand selbst bleibt unverändert. */
export function einarbeiten(st: Lernstand, e: Ergebnis, jetzt: number): Lernstand {
  const form = e.karte.art === "luecke" ? "luecke" : e.karte.form;
  const n = note({ urteil: e.urteil, ms: e.ms, hilfe: e.hilfe }, normzeit(st.zeiten, form));
  const alt = st.spuren[e.karte.spur];
  let sp = verbuche(alt, n, e.ms, jetzt);
  if (e.verwechselt) sp = { ...sp, v: { ...sp.v, [e.verwechselt]: (sp.v[e.verwechselt] ?? 0) + 1 } };
  const kategorien = { ...st.kategorien };
  if (e.kategorie) {
    const k = kategorien[e.kategorie] ?? { n: 0, r: 0, ms: 0 };
    kategorien[e.kategorie] = { n: k.n + 1, r: k.r + (e.urteil === "richtig" ? 1 : 0), ms: k.n ? Math.round(k.ms * 0.8 + e.ms * 0.2) : e.ms };
  }
  const tag = tagVon(jetzt);
  return {
    ...st,
    spuren: { ...st.spuren, [e.karte.spur]: sp },
    kategorien,
    tage: st.tage.includes(tag) ? st.tage : [...st.tage, tag].slice(-120),
    // Nur richtige Antworten bestimmen die eigene Normalzeit
    zeiten: e.urteil === "richtig" ? normzeitAktualisieren(st.zeiten, form, e.ms) : st.zeiten,
    log: [...st.log, { zeit: new Date(jetzt).toISOString(), text: e.text, ok: e.urteil !== "falsch" }].slice(-50),
    sekunden: st.sekunden + Math.min(Math.round(e.ms / 1000), 60),
  };
}

export type Zaehler = Record<Stufe, number>;

/** Wie viele Spuren sind neu, am Lernen, sicher, fest oder Problem? */
export function zaehlen(st: Lernstand, spuren: string[], jetzt: number): Zaehler {
  const z: Zaehler = { neu: 0, lernen: 0, sicher: 0, fest: 0, problem: 0 };
  for (const id of spuren) z[stufe(st.spuren[id], jetzt)]++;
  return z;
}

/** Serie: aufeinanderfolgende Tage mit Übung bis heute oder gestern. */
export function serie(tage: string[], jetzt: number): number {
  const set = new Set(tage);
  let t = jetzt, n = 0;
  if (!set.has(tagVon(t))) t -= TAG;
  while (set.has(tagVon(t))) { n++; t -= TAG; }
  return n;
}

/** Lernstand vom Server oder aus dem Speicher lesen; kaputte Werte werden verworfen. */
export function lesen(roh: unknown): Lernstand {
  const leer = leererStand();
  if (!roh || typeof roh !== "object") return leer;
  const r = roh as Partial<Lernstand>;
  return {
    version: 1,
    spuren: r.spuren && typeof r.spuren === "object" ? r.spuren : leer.spuren,
    kategorien: r.kategorien && typeof r.kategorien === "object" ? r.kategorien : leer.kategorien,
    tage: Array.isArray(r.tage) ? r.tage.filter(t => typeof t === "string") : [],
    zeiten: r.zeiten && typeof r.zeiten === "object" ? r.zeiten : {},
    log: Array.isArray(r.log) ? r.log.slice(-50) : [],
    sekunden: typeof r.sekunden === "number" ? r.sekunden : 0,
  };
}

/** Zwei Stände zusammenführen (Browser und Server): je Spur gewinnt die mit mehr Antworten, bei Gleichstand die neuere. */
export function zusammen(a: Lernstand, b: Lernstand): Lernstand {
  const spuren = { ...a.spuren };
  for (const [id, sp] of Object.entries(b.spuren)) {
    const x = spuren[id];
    if (!x || sp.n > x.n || (sp.n === x.n && sp.t > x.t)) spuren[id] = sp;
  }
  const kategorien = { ...a.kategorien };
  for (const [id, k] of Object.entries(b.kategorien)) if (!kategorien[id] || k.n > kategorien[id].n) kategorien[id] = k;
  return {
    version: 1, spuren, kategorien,
    tage: [...new Set([...a.tage, ...b.tage])].sort().slice(-120),
    zeiten: { ...b.zeiten, ...a.zeiten },
    log: [...a.log, ...b.log].sort((x, y) => x.zeit.localeCompare(y.zeit)).slice(-50),
    sekunden: Math.max(a.sekunden, b.sekunden),
  };
}
