/**
 * Eine Übungsrunde zusammenstellen (»Mix«).
 *
 * Etwa die Hälfte ist fällig (niedrigste Abrufwahrscheinlichkeit zuerst), ein Viertel
 * Problemspuren, höchstens ein paar neue Wörter, mindestens ein Fünftel Erfolgskarten
 * (sicher bekannt, bald fällig). Die Runde beginnt und endet mit einer Erfolgskarte.
 * Falsch beantwortete Karten kommen in derselben Runde wieder (nach 3, dann nach 8 Karten).
 * Reine Funktion von (Lernstand, Kandidaten, Zeit, Zufall): gut testbar.
 */
import { mische, type Zufall } from "./ablenker";
import { ZIEL, abrufJetzt, istProblem, type Spur } from "./gedaechtnis";
import type { LueckenTyp, Richtung } from "./typen";

export type Kandidat = {
  spur: string;
  art: "wort" | "luecke";
  eintragId?: string;
  richtung?: Richtung;
  satzId?: string;
  nr?: number;
  /** Kapitel, in dem das Wort zuerst vorkommt (für die Reihenfolge neuer Wörter). */
  kap: number;
  typ?: LueckenTyp;
};

export type Rolle = "faellig" | "problem" | "neu" | "erfolg" | "wieder";
export type Form = "wahl" | "tippen";
export type Modus = "auto" | "wahl" | "tippen";

export type Karte = Kandidat & { rolle: Rolle; form: Form; wiederStufe?: 0 | 1 | 2 };

export type MixOpt = {
  jetzt: number;
  rng: Zufall;
  laenge?: number;
  neueMax?: number;
  erfolgAnteil?: number;
  modus?: Modus;
};

/** Welche Antwortform passt zur Stärke? (Übungsleiter) */
export function formFuer(k: Kandidat, sp: Spur | undefined, modus: Modus = "auto"): Form {
  if (k.art === "luecke" && k.typ === "wahl") return "wahl";
  if (modus !== "auto") return modus;
  const s = sp?.n ? sp.s : 0;
  if (k.art === "luecke") return s < 1.5 ? "wahl" : "tippen";
  if (!sp?.n) return "wahl";
  if (k.richtung === "df") return s < 2 ? "wahl" : "tippen";
  return s < 6 ? "wahl" : "tippen";
}

type Gruppen = { neu: Kandidat[]; problem: Kandidat[]; faellig: Kandidat[]; stark: Kandidat[] };

export function einteilen(kandidaten: Kandidat[], spuren: Record<string, Spur>, jetzt: number): Gruppen {
  const g: Gruppen = { neu: [], problem: [], faellig: [], stark: [] };
  const r = (k: Kandidat) => abrufJetzt(spuren[k.spur], jetzt);
  for (const k of kandidaten) {
    const sp = spuren[k.spur];
    if (!sp || !sp.n) g.neu.push(k);
    else if (istProblem(sp) && r(k) < 0.97) g.problem.push(k);
    else if (r(k) < ZIEL) g.faellig.push(k);
    else if (sp.s >= 2) g.stark.push(k);
  }
  g.faellig.sort((a, b) => r(a) - r(b));
  g.problem.sort((a, b) => r(a) - r(b));
  g.neu.sort((a, b) => a.kap - b.kap); // neue Wörter in Kapitelreihenfolge
  g.stark.sort((a, b) => r(a) - r(b));  // die bald fälligen zuerst: kein Aufwand verschenkt
  return g;
}

/** Wie viele neue Wörter sind erlaubt, wenn viel Rückstand da ist? */
export function neueErlaubt(rueckstand: number, laenge: number, neueMax: number): number {
  if (rueckstand > 2 * laenge) return 0;
  if (rueckstand > laenge) return Math.min(2, neueMax);
  return neueMax;
}

export function baueRunde(kandidaten: Kandidat[], spuren: Record<string, Spur>, opt: MixOpt): Karte[] {
  const laenge = opt.laenge ?? 15;
  const g = einteilen(kandidaten, spuren, opt.jetzt);
  const modus = opt.modus ?? "auto";
  const gewaehlt: { k: Kandidat; rolle: Rolle }[] = [];
  const benutzt = new Set<string>();
  const nimm = (liste: Kandidat[], rolle: Rolle, max: number) => {
    let n = 0;
    for (const k of liste) {
      if (n >= max || gewaehlt.length >= laenge) break;
      if (benutzt.has(k.spur)) continue;
      // Beide Richtungen desselben Wortes nicht in einer Runde, solange andere zur Wahl stehen
      benutzt.add(k.spur); gewaehlt.push({ k, rolle }); n++;
    }
  };
  const rueckstand = g.faellig.length + g.problem.length;
  const nErfolg = g.stark.length ? Math.min(g.stark.length, Math.max(1, Math.ceil((opt.erfolgAnteil ?? 0.2) * laenge))) : 0;
  const nProblem = Math.round(laenge * 0.25);
  const nNeu = neueErlaubt(rueckstand, laenge, opt.neueMax ?? 5);
  const platz = laenge - nErfolg;
  nimm(g.problem, "problem", nProblem);
  nimm(g.neu, "neu", Math.min(nNeu, Math.max(0, platz - gewaehlt.length)));
  nimm(g.faellig, "faellig", platz - gewaehlt.length);
  // Noch Platz: Rest der Problemspuren, dann weitere neue, dann sicher Bekanntes
  nimm(g.problem, "problem", platz - gewaehlt.length);
  const schonNeu = gewaehlt.filter(x => x.rolle === "neu").length;
  nimm(g.neu, "neu", Math.min(nNeu - schonNeu, platz - gewaehlt.length));
  const erfolg: { k: Kandidat; rolle: Rolle }[] = [];
  for (const k of g.stark) { if (erfolg.length >= nErfolg || benutzt.has(k.spur)) continue; benutzt.add(k.spur); erfolg.push({ k, rolle: "erfolg" }); }
  // Zu wenig Aufgaben? Dann mit sicher Bekanntem auffüllen, nie mit Wiederholungen derselben Karte
  for (const k of g.stark) { if (gewaehlt.length + erfolg.length >= laenge || benutzt.has(k.spur)) continue; benutzt.add(k.spur); erfolg.push({ k, rolle: "erfolg" }); }

  const mitte = ordne(mische(gewaehlt, opt.rng));
  const reihe = verteile(mitte, erfolg);
  return reihe.map(({ k, rolle }) => ({ ...k, rolle, form: formFuer(k, spuren[k.spur], modus), wiederStufe: 0 as const }));
}

/** Gleiche Wörter nicht direkt hintereinander (Hin- und Rückrichtung eines Worts, Lücken eines Satzes). */
function ordne<T extends { k: Kandidat }>(liste: T[]): T[] {
  const schluessel = (k: Kandidat) => k.eintragId ?? k.satzId ?? k.spur;
  const aus = [...liste];
  for (let i = 1; i < aus.length; i++) {
    if (schluessel(aus[i].k) !== schluessel(aus[i - 1].k)) continue;
    const j = aus.findIndex((x, p) => p > i && schluessel(x.k) !== schluessel(aus[i - 1].k));
    if (j > -1) [aus[i], aus[j]] = [aus[j], aus[i]];
  }
  return aus;
}

/** Erfolgskarten an den Anfang, ans Ende und etwa jede fünfte Stelle. */
function verteile<T>(mitte: T[], erfolg: T[]): T[] {
  if (erfolg.length === 0) return mitte;
  const aus: T[] = [];
  const rest = [...erfolg];
  aus.push(rest.shift()!);
  const letzte = rest.length ? rest.pop()! : null;
  let seit = 0;
  for (const m of mitte) {
    aus.push(m);
    if (++seit >= 4 && rest.length) { aus.push(rest.shift()!); seit = 0; }
  }
  aus.push(...rest);
  if (letzte) aus.push(letzte);
  return aus;
}

/**
 * Nach einer Antwort: was kommt in der Runde noch? Falsche Karten kommen nach 3 Karten wieder,
 * danach (wenn richtig oder wieder falsch) noch einmal nach 8. Danach ist Schluss, auch bei Fehlern.
 * `rest` ist die Warteschlange hinter der gerade beantworteten Karte.
 */
export function nachAntwort(rest: Karte[], karte: Karte, richtig: boolean): Karte[] {
  const stufe = karte.wiederStufe ?? 0;
  let naechste: Karte | null = null;
  // Höchstens zwei Wiederholungen: wer eine Karte dreimal verfehlt, bekommt sie in der nächsten Runde wieder (die Spur merkt sich das)
  if (stufe >= 2) return rest;
  if (!richtig) naechste = { ...karte, rolle: "wieder", wiederStufe: stufe === 0 ? 1 : 2 };
  else if (stufe === 1) naechste = { ...karte, rolle: "wieder", wiederStufe: 2 };
  if (!naechste) return rest;
  const nach = naechste.wiederStufe === 1 ? 3 : 8;
  const platz = Math.min(nach, rest.length);
  return [...rest.slice(0, platz), naechste, ...rest.slice(platz)];
}

/** Kandidaten (Wort-Spuren und Lücken-Spuren) aus Wörterbuch und Sätzen. */
export function kandidatenAus(
  woerter: { id: string; kap: number }[],
  saetze: { id: string; kap: number; luecken: { nr: number; typ: LueckenTyp }[] }[],
  richtungen: Richtung[] = ["fd", "df"],
): Kandidat[] {
  const aus: Kandidat[] = [];
  for (const w of woerter) for (const r of richtungen) aus.push({ spur: `${w.id}.${r}`, art: "wort", eintragId: w.id, richtung: r, kap: w.kap });
  for (const s of saetze) for (const l of s.luecken) aus.push({ spur: `${s.id}.g${l.nr}`, art: "luecke", satzId: s.id, nr: l.nr, kap: s.kap, typ: l.typ });
  return aus;
}
