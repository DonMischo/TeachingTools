/**
 * Sammelstand des Bestiariums (je Person im Browser, über useGemerkt).
 * Kartenstufen: Gerücht (Spur gehört) → Getroffen (Begegnung gewonnen) → Studiert (zwei Fragen zur Wiki-Seite).
 * Stufen steigen nur, nie zurück.
 */
import { KARTEN, type Begegnung, type Karte } from "./daten";

export type Stufe = "geruecht" | "getroffen" | "studiert";
const RANG: Record<Stufe, number> = { geruecht: 1, getroffen: 2, studiert: 3 };

export interface Stand {
  v: 1;
  karten: Record<string, Stufe>;
  /** gesammelte Gegenstände (Kennungen aus GEGENSTAENDE), mehrfach möglich */
  tasche: string[];
  /** schon aufgehobene Gegenstände auf der Karte: "<region>:<nr>" */
  aufgehoben: string[];
  /** Feuerholz-Stellen: wann man dort zuletzt Holz gesammelt hat (ms seit 1970); es liegt nach HOLZ_MS wieder da */
  holz?: Record<string, number>;
  /** Kapitel, in dem man gerade ist */
  region: string;
  /** Lexis Auftrag schon gehört */
  intro?: boolean;
  /** Startkarten schon bekommen */
  startkarten?: boolean;
  /** eigenes Duell-Deck (12 Karten, höchstens 24 Sterne); fehlt es, baut das Spiel eins */
  deck?: string[];
  /** Lieblingskarten (Herz in Sammlung und Deck) */
  favoriten?: string[];
  /** Regionen, deren Hüter besiegt ist */
  hueter?: string[];
  /** Karte, auf der man gerade steht, wenn es nicht die Regionskarte ist: Hauptstadt oder ein Innenraum */
  ort?: string;
  /** Regionen, deren Teleportstein man berührt hat */
  steine?: string[];
  /** Taler: für gewonnene Duelle und verkaufte Fundstücke */
  taler?: number;
  /** angelegte Ausrüstung (höchstens drei Stücke aus der Tasche) */
  ausruestung?: string[];
  /** Begleiter: ein gesammeltes Wesen, das mitläuft und Gegenstände holt */
  begleiter?: string;
  /** wo man zuletzt stand (Feld auf der Karte `ort`): Nach dem Neuladen geht es dort weiter */
  platz?: { ort: string; p: [number, number] };
  /** gewonnene Duelle (für mehr Sterne im Deck) */
  siege?: number;
  /** Taler, die die Mimik einem abgenommen hat und in ihrer Truhe hortet */
  mimikSchatz?: number;
  /** Wie viele Stücke die Schmiede für dich gemacht hat */
  geschmiedet?: number;
  /** Siege in der Arena (für den Preis und die Anzeige) */
  arenaSiege?: number;
  /** Spielstand kennt die Stufenprüfung (stufen.ts pruefungNachtragen) */
  pruefungV?: 1;
  /** Arena: bis wann ein Rang (je Stufe) nach dem Antreten ruht (Echtzeit in ms) */
  arenaPause?: Record<number, number>;
  /** Nacht in der Hauptstadt: Man schläft in einem Bett bis zur Nacht (oder bis zum Morgen); `nachtNr` zählt die Nächte */
  nacht?: boolean;
  nachtNr?: number;
  /** Spieluhr: so viele Millisekunden zur Echtzeit addiert (Schlafen verschiebt sie), siehe zeit.ts */
  zeitVersatz?: number;
  /** Schwerer Modus (Einstellung): stärkere Gegner, mehr Belohnung, erschöpfte Dreisterne-Karten */
  schwer?: boolean;
  /** Fackel ausgeschaltet (sie leuchtet sonst nachts rund um die Figur) */
  fackelAus?: boolean;
  /** Hilfsmittel (Reisebedarf), die ausgeschaltet sind (hilfsmittel.ts); die Fackel merkt sich ihr Häkchen in fackelAus */
  reiseAus?: string[];
  /** Rezepte, die es nur einmal gibt und die schon gefertigt wurden (Kennungen der Rezepte) */
  gefertigt?: string[];
  /** Errungene Erfolge: Kennung → Zeitpunkt (ms), siehe erfolge.ts */
  erfolge?: Record<string, number>;
  /** bis wann (ms) niemand ein neues Gerücht erzählt: gemeinsame Abklingzeit nach jedem Gerücht */
  geruechtBis?: number;
  /** Ergebnisse der letzten Duelle (1 Sieg, 0 sonst): davon hängt ab, wie stark die Gegner werden */
  lauf?: (0 | 1)[];
  /** Schwerer Modus: Dreisterne-Karten aus dem letzten Duell, im nächsten erschöpft */
  erschoepft?: string[];
  /** Trainer, die man besiegt hat, als sie deutlich zu schwach waren: Die Karte gab es schon, fürs Kartenlimit zählen sie erst bei einem richtigen Sieg */
  trainerLeicht?: string[];
  /** Lager in der Wildnis (Bettrolle und Feuer): Region und Feld; es bleibt, bis man es abbaut oder die Region verlässt */
  lager?: { ort: string; p: [number, number] };
  /** Räume, in denen man die Kerzen gelöscht hat, und Räume mit geöffnetem Fenster (gelten bis zum Morgen) */
  dunkel?: string[];
  fensterAuf?: string[];
  /** Wann ein Stadtereignis zuletzt war: Nummer der Nacht oder Zeit (ms), je nach Ereignis */
  ereignisse?: Record<string, number>;
  /** geöffnete Truhen: "<ort>:<nr>" */
  truhen?: string[];
  /** Weltkarte: aufgedeckte Blöcke je Karte ("bx,by", siehe weltkarte.ts) */
  entdeckt?: Record<string, string[]>;
  /** Wesen, die man gesehen hat: wo zuletzt, für die Markierung auf der Weltkarte */
  gesichtet?: Record<string, { ort: string; p: [number, number] }>;
  /** Truhen, die sich als Mimik gezeigt haben: "<ort>:truhe<nr>" */
  mimiken?: string[];
  /** wann man ein Wesen zuletzt getroffen hat (ms seit 1970): Es zeigt sich erst nach RESPAWN_MS wieder */
  begegnet?: Record<string, number>;
  /** doppelte Karten: so viele Kopien über die erste hinaus (zum Tauschen) */
  kopien?: Record<string, number>;
  /** besiegte Trainer (Meister in der Welt), je ein Rangpunkt */
  trainer?: string[];
  /** erste Siege über epische (drei Sterne) und legendäre Wesen, je ein Rangpunkt */
  grosse?: string[];
  /** Siege über Wesen mit zwei oder drei Sternen: je drei ein Stern mehr im Deck */
  siegeStark?: number;
  /** Häuser: wann man sie zuletzt verlassen hat (ms): Eine Weile danach wohnt dort niemand mehr, kein Rein- und Rausspringen */
  haeuser?: Record<string, number>;
  /** Standorte, an denen es eine Begegnung gab: "<region>:<nr>" → Zeit (ms). Dort zeigt sich eine Weile niemand mehr. */
  standortPause?: Record<string, number>;
  /** Stufe und Kartenlimit, die schon gemeldet wurden: Nach dem Neuladen kommt keine Aufstiegsmeldung für Bekanntes */
  gemeldet?: { stufe: number; limit: number };
  /** wann man von welcher Person zuletzt einen Hinweis (Gerücht) bekommen hat: "<ort>:<id>" → Zeit (ms) */
  hinweisZeit?: Record<string, number>;
  /**
   * Wesen, die sich an einem Versteck gezeigt haben (aufgestöbert, herbeigerufen oder nach einem Gerücht gefunden): Kennung → Nummer
   * des Standorts. Sie bleiben dort stehen, bis man ihre Karte gewonnen hat.
   */
  erschienen?: Record<string, number>;
  /** durchsuchte Verstecke: "<region>:<nr>" → wann zuletzt und wie oft (danach ruht die Stelle eine Weile) */
  gesucht?: Record<string, Besuch>;
  /** Rituale an Verstecken (Feuer aufschichten, Stein ins Wasser werfen): "<region>:<nr>" → wann zuletzt und wie oft */
  ritual?: Record<string, Besuch>;
  /** gespeicherte Aufstellungen für Duelle (Vorlagen): Name und Karten */
  vorlagen?: Vorlage[];
  /**
   * laufender Gang durch ein Verlies: welches, bei welcher Begegnung man steht, mit welchem Deck man hineingegangen ist, welche
   * Karten davon schon verbraucht sind und für welche Stufe das Verlies gebaut wurde (alte Spielstände: ohne Deck und Stufe)
   */
  verlies?: { key: string; raum: number; verbraucht: string[]; deck?: string[]; stufe?: number; funde?: number[]; besiegt?: number[]; wach?: Record<number, number> };
  /** geschaffte Verliese: "<region>:<nr>" → wann zuletzt und wie oft (danach ist es eine Weile leer, dann zieht ein neues Wesen ein) */
  verliese?: Record<string, Besuch>;
}

export interface Besuch { zeit: number; mal: number }
export interface Vorlage { name: string; karten: string[] }
export const besucht = (alt: Record<string, Besuch> | undefined, key: string, jetzt = Date.now()): Record<string, Besuch> =>
  ({ ...alt, [key]: { zeit: jetzt, mal: (alt?.[key]?.mal ?? 0) + 1 } });

/** So lange ruht ein Versteck, nachdem man es durchsucht hat */
export const SUCH_PAUSE_MS = 5 * 60 * 1000;
/** So lange dauert es, bis ein Ritual an derselben Stelle wieder wirkt */
export const RITUAL_PAUSE_MS = 15 * 60 * 1000;
/** So lange ist ein Verlies leer, nachdem man sein Wesen besiegt hat */
export const VERLIES_PAUSE_MS = 20 * 60 * 1000;
/** Höchstens so viele Vorlagen merkt sich das Spiel */
export const VORLAGEN_MAX = 12;

/** Speichert eine Aufstellung unter einem Namen (derselbe Name überschreibt); die älteste weicht, wenn es zu viele werden */
export function vorlageSpeichern(s: Stand, name: string, karten: string[]): Stand {
  const n = name.trim().slice(0, 40);
  if (!n || !karten.length) return s;
  const rest = (s.vorlagen ?? []).filter(v => v.name !== n);
  return { ...s, vorlagen: [...rest, { name: n, karten: [...karten] }].slice(-VORLAGEN_MAX) };
}
export const vorlageLoeschen = (s: Stand, name: string): Stand => ({ ...s, vorlagen: (s.vorlagen ?? []).filter(v => v.name !== name) });

/** So lange erzählt eine Person nichts Neues, nachdem sie einen Hinweis gegeben hat */
export const HINWEIS_PAUSE_MS = 4 * 60 * 1000;
/** Nach jedem Gerücht hat niemand sonst für diese Zeit ein neues (Abklingzeit für alle Leute zusammen) */
export const GERUECHT_PAUSE_MS = 90 * 1000;

/** So lange ruht ein Standort nach einer Begegnung: Man kann dort nicht ein Wesen nach dem anderen holen */
export const STANDORT_PAUSE_MS = 10 * 60 * 1000;

/** So lange ist ein Haus nach dem Verlassen leer: Wer hinausläuft und gleich wieder hineinkommt, trifft niemanden */
export const HAUS_PAUSE_MS = 5 * 60 * 1000;

/** So lange zeigt sich ein getroffenes Wesen für dieselbe Person nicht wieder: man soll ein Gebiet nicht abgrasen */
export const RESPAWN_MS = 10 * 60 * 1000;

/**
 * Eine Karte gewinnen: Beim ersten Mal wird sie »getroffen«, jedes weitere Mal ist es eine doppelte Karte (zum Tauschen).
 * Hält außerdem fest, wann man das Wesen getroffen hat (Respawn-Zeit).
 */
export function gewinnKarte(s: Stand, id: string, jetzt = Date.now()): { stand: Stand; doppelt: boolean } {
  const schon = s.karten[id] === "getroffen" || s.karten[id] === "studiert";
  const begegnet = { ...s.begegnet, [id]: jetzt };
  // gewonnen: Das Wesen verlässt die Stelle, an der es sich gezeigt hat
  if (s.erschienen && id in s.erschienen) { const erschienen = { ...s.erschienen }; delete erschienen[id]; s = { ...s, erschienen }; }
  if (!schon) return { stand: { ...mitStufe(s, id, "getroffen"), begegnet }, doppelt: false };
  if (einmalig(id)) return { stand: { ...s, begegnet }, doppelt: true };   // Dreisterne: keine Kopie
  return { stand: { ...s, begegnet, kopien: { ...s.kopien, [id]: (s.kopien?.[id] ?? 0) + 1 } }, doppelt: true };
}

/** Zeigt sich das Wesen gerade nicht (eigene Respawn-Zeit oder von der Sitzung gesperrt)? */
export const gesperrtBis = (s: Stand, id: string): number => (s.begegnet?.[id] ?? 0) + RESPAWN_MS;

/** Dreisterne-Karten gibt es nur einmal (Endgegner im Verlies, Lohn eines Hüters): keine Kopien, kein zweites Mal */
export const einmalig = (id: string): boolean => KARTEN.find(k => k.id === id)?.sterne === 3;
const besitzt = (s: Stand, id: string) => s.karten[id] === "getroffen" || s.karten[id] === "studiert";
/** Kann diese Karte (noch) ins Buch kommen? Einmalige nur, solange man sie nicht hat */
export const zuHaben = (s: Stand, id: string): boolean => !einmalig(id) || !besitzt(s, id);

/** Tausch vollzogen: eine Kopie von `gibt` geht, `erhaelt` kommt (neu im Buch oder eine weitere Kopie). Ohne Kopie bleibt alles, wie es war. */
export function tauschen(s: Stand, gibt: string, erhaelt: string): Stand {
  if ((s.kopien?.[gibt] ?? 0) < 1) return s;
  const kopien = { ...s.kopien, [gibt]: (s.kopien?.[gibt] ?? 0) - 1 };
  if (kopien[gibt] === 0) delete kopien[gibt];
  const hat = s.karten[erhaelt] === "getroffen" || s.karten[erhaelt] === "studiert";
  if (hat && !einmalig(erhaelt)) kopien[erhaelt] = (kopien[erhaelt] ?? 0) + 1;
  return hat ? { ...s, kopien } : mitStufe({ ...s, kopien }, erhaelt, "getroffen");
}

/** Karten, die man in einem Tauschfenster höchstens auf einmal gibt (wie api/routers/bestiarium_tauschen.py, GEBOT_MAX) */
export const TAUSCH_GEBOT_MAX = 6;

/** Welche der Karten im Gebot kann man nicht geben (keine Kopie da)? Jede Karte steht höchstens einmal im Gebot. */
export const nichtZuGeben = (s: Stand, karten: string[]): string[] => karten.filter(id => (s.kopien?.[id] ?? 0) < 1);

/** Welche der angebotenen Karten kann man nicht annehmen (Dreisterne-Karten, die man schon hat)? */
export const nichtZuNehmen = (s: Stand, karten: string[]): string[] => karten.filter(id => !zuHaben(s, id));

/**
 * Tauschfenster vollzogen: je eine Kopie der Karten in `gibt` geht, alle in `erhaelt` kommen (neu im Buch oder als weitere Kopie).
 * Erst wird abgegeben, dann angenommen; was man nicht geben kann (keine Kopie), bleibt aus, was man schon hat, wird zur Kopie.
 */
export function tauschenViele(s: Stand, gibt: string[], erhaelt: string[]): Stand {
  const kopien = { ...s.kopien };
  for (const id of gibt) {
    if ((kopien[id] ?? 0) < 1) continue;
    kopien[id] -= 1;
    if (kopien[id] === 0) delete kopien[id];
  }
  let n: Stand = { ...s, kopien };
  for (const id of erhaelt) {
    if (besitzt(n, id)) { if (!einmalig(id)) n = { ...n, kopien: { ...n.kopien, [id]: (n.kopien?.[id] ?? 0) + 1 } }; }
    else n = mitStufe(n, id, "getroffen");
  }
  return n;
}

/** Neue Spielerinnen und Spieler beginnen bei Lexi in der Großen Bibliothek der Hauptstadt; das erste Kapitel ist das Dorf. */
export const START_ORT = "city-bibliothek0";
export const leererStand = (): Stand => ({ v: 1, karten: {}, tasche: [], aufgehoben: [], region: "village", ort: START_ORT });

export const stufe = (s: Stand, id: string): Stufe | undefined => s.karten[id];

export function mitStufe(s: Stand, id: string, neu: Stufe): Stand {
  const alt = s.karten[id];
  if (alt && RANG[alt] >= RANG[neu]) return s;
  return { ...s, karten: { ...s.karten, [id]: neu } };
}

export function aufheben(s: Stand, schluessel: string, gegenstand: string): Stand {
  if (s.aufgehoben.includes(schluessel)) return s;
  return { ...s, aufgehoben: [...s.aufgehoben, schluessel], tasche: [...s.tasche, gegenstand] };
}

/** Gibt einen Gegenstand ab; ohne ihn in der Tasche bleibt alles, wie es war. */
export function abgeben(s: Stand, gegenstand: string): Stand {
  const i = s.tasche.indexOf(gegenstand);
  if (i < 0) return s;
  return { ...s, tasche: [...s.tasche.slice(0, i), ...s.tasche.slice(i + 1)] };
}

export type Art = Exclude<Begegnung, "by_alignment_roll">;

/**
 * Wie läuft die Begegnung? Heilige Wesen: Gespräch, legendäre: Duell mit Karten.
 * Wechselnde Gesinnung wird gewürfelt: ab +2 Hilfe, −1 bis +1 Rätsel, ab −2 Duell.
 */
export function begegnungsArt(k: Karte, zufall: () => number = Math.random): Art {
  if (k.begegnung !== "by_alignment_roll") return k.begegnung;
  const [lo, hi] = k.aliSpanne ?? [k.ali, k.ali];
  const ali = lo + Math.floor(zufall() * (hi - lo + 1));
  return ali >= 2 ? "help" : ali <= -2 ? "duel" : "riddle";
}

/**
 * Die Begegnung steht fest, sobald sich das Wesen zeigt: Wer ablehnt und es noch einmal anspricht, bekommt dieselbe. Neu gewürfelt
 * wird erst, wenn es nach einem Sieg wiederkommt (`begegnet` ändert sich dann).
 */
export function begegnungBeimErscheinen(k: Karte, s: Stand, saat = ""): Art {
  let a = 0;
  const text = `${saat}:${k.id}:${s.begegnet?.[k.id] ?? 0}`;
  for (let i = 0; i < text.length; i++) a = (Math.imul(a, 31) + text.charCodeAt(i)) | 0;
  a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d); a = Math.imul(a ^ (a >>> 12), 0x297a2d39); a ^= a >>> 15;
  return begegnungsArt(k, () => (a >>> 0) / 4294967296);
}

/** Sehr scheue Wesen (Tarnung 8–9) zeigen sich erst als Rascheln. */
export const versteckt = (k: Karte) => k.werte.elu >= 8;

export function zaehlen(s: Stand, region?: string) {
  const ks = region ? KARTEN.filter(k => k.region === region) : KARTEN;
  let geruecht = 0, getroffen = 0, studiert = 0;
  for (const k of ks) {
    const st = s.karten[k.id];
    if (st === "geruecht") geruecht++;
    else if (st === "getroffen") getroffen++;
    else if (st === "studiert") studiert++;
  }
  return { gesamt: ks.length, geruecht: geruecht, getroffen: getroffen + studiert, studiert };
}

/** Mischt Antworten reproduzierbar; liefert die Reihenfolge und die Stelle der richtigen (vorher Index 0). */
export function mischen<T>(xs: T[], zufall: () => number = Math.random): { liste: T[]; richtig: number } {
  const idx = xs.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return { liste: idx.map(i => xs[i]), richtig: idx.indexOf(0) };
}

/**
 * Wie weit ein Begleiter Gegenstände holt (in Feldern): je seltener das Wesen, desto weiter.
 * Ein Stern 2, zwei Sterne 3,2, drei Sterne 4,5; legendäre Wesen 6.
 */
export function begleiterRadius(k: Karte): number {
  if (k.begegnung === "legendary_duel") return 6;
  return [2, 3.2, 4.5][k.sterne - 1] ?? 2;
}

/** Wählt ein gesammeltes Wesen als Begleiter (noch einmal gewählt: es bleibt zu Hause). */
export function begleiterWaehlen(s: Stand, id: string): Stand {
  if (s.begleiter === id) return { ...s, begleiter: undefined };
  const st = s.karten[id];
  return st === "getroffen" || st === "studiert" ? { ...s, begleiter: id } : s;
}

/**
 * Eine Beutekarte (aus dem Deck eines besiegten Trainers oder einer Mimik): eine neue Karte kommt ins Buch, eine schon vorhandene wird
 * zur Kopie. Anders als bei gewinnKarte beginnt dafür keine Wartezeit für ein Wesen.
 */
export function schenkKarte(s: Stand, id: string): { stand: Stand; doppelt: boolean } {
  const schon = s.karten[id] === "getroffen" || s.karten[id] === "studiert";
  if (!schon) return { stand: mitStufe(s, id, "getroffen"), doppelt: false };
  if (einmalig(id)) return { stand: s, doppelt: true };   // Dreisterne: keine Kopie
  return { stand: { ...s, kopien: { ...s.kopien, [id]: (s.kopien?.[id] ?? 0) + 1 } }, doppelt: true };
}

/** Welche Karte aus dem Deck des Besiegten als Beute geht: bevorzugt eine, die man noch nicht hat (zufällig), sonst irgendeine als Kopie */
export function beuteKarte(deck: string[], s: Stand, zufall: () => number, ausser: string[] = []): string | null {
  // Dreisterne-Karten, die man schon hat, kommen nicht ein zweites Mal
  const pool = [...new Set(deck)].filter(id => !ausser.includes(id) && zuHaben(s, id));
  if (!pool.length) return null;
  const neu = pool.filter(id => !(s.karten[id] === "getroffen" || s.karten[id] === "studiert"));
  const wahl = neu.length ? neu : pool;
  return wahl[Math.floor(zufall() * wahl.length)];
}

/** Karten, die es früher doppelt gab (gleicher Name, gleiche Sage): alte Kennung → die Karte, die bleibt */
export const ZUSAMMENGELEGT: Record<string, string> = { wechselbalg: "changeling", wisp: "will-o-the-wisp" };
const STUFEN_RANG: Record<string, number> = { geruecht: 1, getroffen: 2, studiert: 3 };
/**
 * Spielstände von früher: Wer die doppelte Karte hatte, behält ihren Stand auf der bleibenden Karte (der bessere gilt, Kopien
 * zählen zusammen). Deck, Favoriten, Vorlagen und Begleiter zeigen danach auf die bleibende Karte. Ohne Änderung kommt derselbe Stand zurück.
 */
export function ersetzeAlteKarten(s: Stand): Stand {
  const alt = Object.keys(ZUSAMMENGELEGT);
  const hat = (o?: Record<string, unknown>) => !!o && alt.some(a => a in o);
  const liste = (l?: string[]) => !!l && l.some(x => x in ZUSAMMENGELEGT);
  if (!hat(s.karten) && !hat(s.kopien) && !liste(s.deck) && !liste(s.favoriten) && !(s.vorlagen ?? []).some(v => liste(v.karten)) && !(s.begleiter && s.begleiter in ZUSAMMENGELEGT) && !hat(s.erschienen) && !hat(s.gesichtet)) return s;
  const id = (x: string) => ZUSAMMENGELEGT[x] ?? x;
  const ids = (l: string[]) => [...new Set(l.map(id))];
  const karten: Stand["karten"] = {};
  for (const [k, v] of Object.entries(s.karten)) { const n = id(k); if (!karten[n] || STUFEN_RANG[v] > STUFEN_RANG[karten[n]!]) karten[n] = v; }
  const neu: Stand = { ...s, karten };
  if (s.kopien) { const k: Record<string, number> = {}; for (const [a, n] of Object.entries(s.kopien)) k[id(a)] = (k[id(a)] ?? 0) + n; neu.kopien = k; }
  if (s.deck) neu.deck = ids(s.deck);
  if (s.favoriten) neu.favoriten = ids(s.favoriten);
  if (s.vorlagen) neu.vorlagen = s.vorlagen.map(v => ({ ...v, karten: ids(v.karten) }));
  if (s.begleiter) neu.begleiter = id(s.begleiter);
  if (s.erschienen) { const e: typeof s.erschienen = {}; for (const [a, n] of Object.entries(s.erschienen)) e[id(a)] = n; neu.erschienen = e; }
  if (s.gesichtet) { const g: typeof s.gesichtet = {}; for (const [a, n] of Object.entries(s.gesichtet)) g[id(a)] = n; neu.gesichtet = g; }
  return neu;
}

/** Teleportmenü: je Region, wie viele ihrer Wesen schon gefangen sind (Karte getroffen oder studiert) und wie viele dort leben (ohne Mimik) */
export function fangJeRegion(s: Stand): Record<string, { hat: number; alle: number }> {
  const aus: Record<string, { hat: number; alle: number }> = {};
  for (const k of KARTEN) {
    if (k.id === "mimic") continue;
    const r = aus[k.region] ??= { hat: 0, alle: 0 };
    r.alle++;
    if (besitzt(s, k.id)) r.hat++;
  }
  return aus;
}
