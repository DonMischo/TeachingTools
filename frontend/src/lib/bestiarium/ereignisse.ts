/**
 * Ereignisse der Hauptstadt: Wesen, die man nicht zufällig trifft, sondern herbeilockt oder hereinlässt.
 *
 *  - Köder: An einem Lockplatz legt man einen Köder aus (der Fallensteller macht sie, siehe gegenstaende.ts), danach kommt das Wesen.
 *    Sukkubus und Inkubus nur nachts, Imp und Poltergeist jederzeit.
 *  - Nachtbesuch: Der Vampir kommt nur in einer Nacht zu jemandem, der in einem Bett schläft, die Kerzen gelöscht und das Fenster
 *    einen Spalt geöffnet hat. Er muss eingeladen werden.
 *  - Nachtgast: Der Wasserspeier an der Kathedrale ist tagsüber Stein und wacht nachts auf.
 *  - Sarg: In der Gruft des Friedhofs schlafen Wesen, die nur dort erwachen: Man tut, was der alte Brauch verbietet (oder verlangt).
 *
 * Wesen mit `nurEreignis` stehen nicht frei auf der Karte ihrer Region (freieWesen): Man trifft sie nur über ihr Ereignis.
 *
 * Die Nacht beginnt, wenn man in einem Bett schläft (Stand.nacht), und endet mit dem nächsten Schlaf. Reine Rechnung, ohne React.
 */
import { KARTEN, type Karte, type Text } from "./daten";
import type { Stand } from "./stand";
import { zeitSchlafen } from "./zeit";
import type { Punkt } from "./welt";

export type EreignisArt = "koeder" | "nachtbesuch" | "nachtgast" | "sarg" | "wache";
/** Särge und Wächter: Man tut etwas (Sichel weg, Münze hinein, Honigkuchen hinwerfen), dann erwacht oder kommt das Wesen */
export const istTat = (e: { art: EreignisArt }): boolean => e.art === "sarg" || e.art === "wache";
export interface Ereignis {
  id: string;
  /** das Wesen, das kommt (Kennung der Karte) */
  wesen: string;
  art: EreignisArt;
  /** Karte, auf der es geschieht, und Feld des Lockplatzes (nachtbesuch: jedes Bett in Räumen, die zu `raeume` passen) */
  ort?: string;
  p?: Punkt;
  raeume?: RegExp;
  /** welchen Köder man braucht (wird beim Auslegen verbraucht; beim Sarg ein beliebiges Ding, z. B. eine Münze) */
  koeder?: string;
  nurNachts?: boolean;
  name: Text;
  /** was man am Platz sieht, und was geschieht, wenn man den Köder auslegt */
  beschreibung: Text;
  ausgelegt: Text;
  /** Pause bis zum nächsten Mal in Millisekunden (nur Ereignisse, die nicht an die Nacht gebunden sind) */
  pause?: number;
  /** Sarg: was man tut (Knopf), und wie der Platz aussieht */
  tat?: Text;
  icon?: string;
  /** Das Wesen kommt nur über dieses Ereignis, nicht frei auf der Karte seiner Region */
  nurEreignis?: boolean;
}

const T = (de: string, en: string): Text => ({ de, en });

export const EREIGNISSE: Ereignis[] = [
  {
    id: "sukkubus", wesen: "succubus", art: "koeder", ort: "city", p: [50, 33], koeder: "koeder_samt", nurNachts: true,
    name: T("Hinterhof am Kanal", "Backyard by the canal"),
    beschreibung: T("Ein stiller Winkel am Wasser. Hier trifft man sich, wenn niemand zusehen soll.", "A quiet corner by the water. People meet here when nobody should see."),
    ausgelegt: T("Der Duft von Rosen und Wein zieht über das Wasser. Etwas Schönes, das lieber im Dunkeln bleibt, tritt aus dem Schatten.", "The scent of roses and wine drifts over the water. Something beautiful that prefers the dark steps out of the shadows."),
  },
  {
    id: "inkubus", wesen: "incubus", art: "koeder", ort: "city", p: [24, 38], koeder: "koeder_silber", nurNachts: true,
    name: T("Laternengasse", "Lantern lane"),
    beschreibung: T("Zwischen zwei Laternen liegt ein Fleck, an dem das Licht nie ganz hinreicht.", "Between two lanterns lies a patch the light never quite reaches."),
    ausgelegt: T("Eine Stimme flüstert dein Lieblingslied. Hinter dir lehnt jemand an der Mauer und lächelt, als hätte er schon lange gewartet.", "A voice whispers your favourite song. Behind you somebody leans on the wall and smiles as if he had waited for a long time."),
  },
  {
    id: "imp", wesen: "imp", art: "koeder", ort: "city", p: [47, 31], koeder: "koeder_zucker", pause: 10 * 60_000,
    name: T("Marktecke", "Market corner"),
    beschreibung: T("Hinter den Ständen kleben Naschereien an Holz und Pflaster. Hier hat jemand Kleines Hörner.", "Behind the stalls sweets stick to wood and cobbles. Someone small with horns lives here."),
    ausgelegt: T("Der Zuckerköder klebt kaum am Boden, da kichert es schon aus dem Abfluss. Ein kleiner Kerl mit Hörnern späht heraus.", "The sugar lure has barely stuck to the ground when something giggles from the drain. A little fellow with horns peeks out."),
  },
  {
    id: "poltergeist", wesen: "poltergeist", art: "koeder", ort: "city-wirtshaus0", p: [12, 6], koeder: "koeder_klapper", pause: 10 * 60_000,
    name: T("Wirtsstube", "Taproom"),
    beschreibung: T("Hier fliegen manchmal Krüge von allein durch den Raum, sagt der Wirt.", "Sometimes jugs fly through the room by themselves, says the innkeeper."),
    ausgelegt: T("Der Klapperköder scheppert durch die Stube. Zuerst bebt ein Regal, dann fliegt ein Krug, und dann wird dir klar, dass du nicht allein bist.", "The rattle lure clatters through the taproom. First a shelf shakes, then a jug flies, and then you realise you are not alone."),
  },
  {
    id: "vampir", wesen: "vampire", art: "nachtbesuch", raeume: /^city-(wirtshaus|wohnhaus)\d+(-og\d+)?$/,
    name: T("Besuch in der Nacht", "A visit in the night"),
    beschreibung: T("Ein offenes Fenster, gelöschte Kerzen und ein Bett: So wartet man auf einen Gast, der Einladungen braucht.", "An open window, snuffed candles and a bed: that is how you wait for a guest who needs an invitation."),
    ausgelegt: T("Ein Schatten gleitet durch den Fensterspalt und bleibt im Mondlicht stehen. »Darf ich?«, fragt er höflich.", "A shadow glides through the gap in the window and stops in the moonlight. “May I?” he asks politely."),
  },
  {
    id: "wasserspeier", wesen: "gargoyle", art: "nachtgast", ort: "city", p: [12, 21], nurNachts: true,
    name: T("Wasserspeier der Kathedrale", "Cathedral gargoyle"),
    beschreibung: T("Eine steinerne Fratze, die über dem Platz hockt. Nachts, sagt man, wacht sie auf.", "A stone grimace crouching over the square. At night, they say, it wakes up."),
    ausgelegt: T("Der Stein knackt. Die Fratze streckt sich, gähnt und klettert langsam von ihrem Sockel.", "The stone cracks. The grimace stretches, yawns and slowly climbs down from its plinth."),
  },
  // Friedhof, Gruft: drei Särge, drei Bräuche
  {
    id: "strzyga", wesen: "strzyga", art: "sarg", ort: "graveyard-gruft0", p: [9, 7], nurNachts: true, nurEreignis: true, icon: "⚰️",
    name: T("Sarg mit der Sichel", "Coffin with the sickle"),
    beschreibung: T("Auf dem Deckel liegt eine alte Sichel. In Polen legte man sie früher auf Gräber von Menschen, die mit zwei Seelen geboren sein sollten, damit die zweite nicht aufsteht.", "An old sickle lies on the lid. In Poland it was once laid on the graves of people said to be born with two souls, so that the second one would not rise."),
    tat: T("Sichel wegnehmen", "Take the sickle away"),
    ausgelegt: T("Kaum liegt die Sichel neben dir, knirscht der Stein. Der Deckel rutscht zur Seite, und aus dem Sarg setzt sich jemand auf: Die zweite Seele ist wach.", "As soon as the sickle lies beside you, the stone grinds. The lid slides aside and someone sits up in the coffin: the second soul is awake."),
  },
  {
    id: "nachzehrer", wesen: "nachzehrer", art: "sarg", ort: "graveyard-gruft0", p: [12, 7], koeder: "muenze", pause: 10 * 60_000, nurEreignis: true, icon: "⚰️",
    name: T("Schmatzender Sarg", "Munching coffin"),
    beschreibung: T("Wer das Ohr an den Stein legt, hört es: ein leises Schmatzen und Kauen. In Norddeutschland legte man Toten eine Münze in den Mund, damit sie nicht an ihrem Leichentuch kauen.", "Put your ear to the stone and you hear it: a soft munching and chewing. In northern Germany people put a coin in the mouth of the dead so they would not chew on their shroud."),
    tat: T("Deckel heben und eine Münze hineinlegen", "Lift the lid and put a coin inside"),
    ausgelegt: T("Du schiebst den Deckel einen Spalt auf. Das Kauen hört auf. Zwei Augen blinzeln dich an, und eine Hand greift nach der Münze.", "You push the lid open a crack. The chewing stops. Two eyes blink at you, and a hand reaches for the coin."),
  },
  {
    id: "pocong", wesen: "pocong", art: "sarg", ort: "graveyard-gruft0", p: [13, 4], nurNachts: true, nurEreignis: true, icon: "🪢",
    name: T("Bahre in der Wandnische", "Bier in the wall niche"),
    beschreibung: T("In der Nische liegt eine Gestalt, ganz in ein weißes Tuch gewickelt und über dem Kopf verknotet. In Indonesien heißt es: Wer die Knoten nicht löst, dessen Geist findet keine Ruhe.", "A figure lies in the niche, wrapped entirely in white cloth and knotted above the head. In Indonesia they say: if the knots are not untied, the spirit finds no rest."),
    tat: T("Den Knoten lösen", "Untie the knot"),
    ausgelegt: T("Der Knoten gibt nach. Das Tuch richtet sich auf und hüpft in kleinen Sprüngen auf dich zu, die Füße noch zusammengebunden.", "The knot gives way. The cloth sits up and hops towards you in little jumps, its feet still tied together."),
  },
  // Unterwelt: Am Tor zur Halle des Gerichts wacht Kerberos (Stufe 5, unterwelt.ts)
  {
    id: "kerberos", wesen: "cerberos", art: "wache", ort: "underworld", p: [19, 17], koeder: "honig", pause: 10 * 60_000, nurEreignis: true, icon: "🐕",
    name: T("Tor des dreiköpfigen Hundes", "Gate of the three-headed dog"),
    beschreibung: T("Im Dunkel vor dem Tor knurrt es dreistimmig. In der griechischen Sage lässt Kerberos jeden hinein und niemanden hinaus. Die Seherin Sibylle warf ihm einen Honigkuchen hin, Orpheus spielte ihm vor, bis er einschlief.", "Something growls in three voices in the dark before the gate. In Greek myth Cerberus lets everyone in and nobody out. The Sibyl threw him a honey cake, Orpheus played to him until he fell asleep."),
    tat: T("Einen Honigkuchen hinwerfen", "Throw down a honey cake"),
    ausgelegt: T("Drei Köpfe schnappen zugleich nach dem Kuchen und raufen um jeden Krümel. Dann dreht sich der mittlere zu dir um, die Schnauze voller Honig.", "Three heads snap at the cake at once and fight over every crumb. Then the middle one turns to you, its muzzle full of honey."),
  },

];

/** Wesen, die man nur über ihr Ereignis trifft */
export const NUR_EREIGNIS: ReadonlySet<string> = new Set(EREIGNISSE.filter(e => e.nurEreignis).map(e => e.wesen));
/** Die Mimik wohnt in Verstecken (mimik.ts), nicht an einem Standort */
const NICHT_FREI = new Set(["mimic", ...NUR_EREIGNIS]);
/** Wesen, die frei auf der Karte einer Region stehen: alle ihre Karten außer Mimik und Ereigniswesen */
export const freieWesen = (region: string): Karte[] => KARTEN.filter(k => k.region === region && !NICHT_FREI.has(k.id));

export const ereignisMit = (id: string) => EREIGNISSE.find(e => e.id === id);
/** Räume der Hauptstadt, in denen man schlafen kann: die mit einem Bett */
export const istSchlafraum = (ort: string) => /^city-(wirtshaus|wohnhaus)\d+(-og\d+)?$/.test(ort);

/** Es ist Nacht (man hat sich schlafen gelegt und noch nicht wieder aufgeweckt) */
export const istNacht = (s: Stand) => !!s.nacht;
export const nachtNummer = (s: Stand) => s.nachtNr ?? 0;

const umschalten = (liste: string[] | undefined, ort: string): string[] => (liste?.includes(ort) ? liste.filter(x => x !== ort) : [...(liste ?? []), ort]);
export const kerzenUmschalten = (s: Stand, ort: string): Stand => ({ ...s, dunkel: umschalten(s.dunkel, ort) });
export const fensterUmschalten = (s: Stand, ort: string): Stand => ({ ...s, fensterAuf: umschalten(s.fensterAuf, ort) });
export const istDunkel = (s: Stand, ort: string) => !!s.dunkel?.includes(ort);
export const fensterIstAuf = (s: Stand, ort: string) => !!s.fensterAuf?.includes(ort);

/** Bis zur Nacht schlafen (am Tag) oder bis zum Morgen (in der Nacht). Der Morgen löscht Kerzen- und Fensterzustand. */
export function schlafen(s: Stand, jetzt = Date.now()): Stand {
  // die Uhr springt zum Morgen oder zur Nacht; `nacht` und die Zählung folgen ihr
  const neu = zeitSchlafen(s, jetzt);
  if (s.nacht) return { ...neu, nacht: false, dunkel: [], fensterAuf: [] };
  return { ...neu, nacht: true, nachtNr: nachtNummer(s) + 1 };
}

/** Kommt in dieser Nacht der Vampir zu jemandem, der hier im Bett schläft? (Nacht, Kerzen aus, Fenster auf, noch nicht in dieser Nacht) */
export function vampirKommt(s: Stand, ort: string): boolean {
  return istNacht(s) && istSchlafraum(ort) && istDunkel(s, ort) && fensterIstAuf(s, ort) && (s.ereignisse?.vampir ?? 0) !== nachtNummer(s);
}

export type Lockergebnis =
  | { ok: false; grund: "tag" | "koeder" | "pause" | "nacht-schon" }
  | { ok: true };

/** Kann man hier jetzt einen Köder auslegen? */
export function lockenGeht(s: Stand, e: Ereignis, jetzt: number = Date.now()): Lockergebnis {
  if (e.nurNachts && !istNacht(s)) return { ok: false, grund: "tag" };
  if (e.koeder && !s.tasche.includes(e.koeder)) return { ok: false, grund: "koeder" };
  const zuletzt = s.ereignisse?.[e.id];
  if (e.nurNachts) { if (zuletzt === nachtNummer(s)) return { ok: false, grund: "nacht-schon" }; }
  else if (zuletzt !== undefined && e.pause && jetzt - zuletzt < e.pause) return { ok: false, grund: "pause" };
  return { ok: true };
}

/** Auslegen: Der Köder ist verbraucht, das Ereignis ist für diese Nacht (oder diese Pause) vermerkt. */
export function auslegen(s: Stand, e: Ereignis, jetzt: number = Date.now()): Stand {
  const tasche = [...s.tasche];
  if (e.koeder) { const i = tasche.indexOf(e.koeder); if (i >= 0) tasche.splice(i, 1); }
  return { ...s, tasche, ereignisse: { ...s.ereignisse, [e.id]: e.nurNachts ? nachtNummer(s) : jetzt } };
}

/** Der Vampir war da (gleich, ob man ihn eingeladen hat): in dieser Nacht kommt er nicht noch einmal */
export const vampirVermerken = (s: Stand): Stand => ({ ...s, ereignisse: { ...s.ereignisse, vampir: nachtNummer(s) } });
/** Der Wasserspeier wacht in jeder Nacht einmal auf */
export const gastVermerken = (s: Stand, id: string): Stand => ({ ...s, ereignisse: { ...s.ereignisse, [id]: nachtNummer(s) } });
export const gastDa = (s: Stand, e: Ereignis): boolean => istNacht(s) && (s.ereignisse?.[e.id] ?? 0) !== nachtNummer(s);
