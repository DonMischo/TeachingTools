/**
 * Gegner im Kartenduell: Wesen, Hüter der Regionen und Trainer (Meister in der Welt). Jeder hat eine Stufe (Lehrling bis Erzmeister:
 * so viele Karten wie das Deck der Stufe, siehe stufen.ts) und einen Schwerpunkt, einen Wert, auf den sein Deck setzt. Den Schwerpunkt
 * erfährt man: Trainer sagen ihn selbst, bei Wesen steckt er im Gerücht. Wer sein Deck darauf abstimmt, hat es leichter.
 */
import { WERTE, type Karte, type Text, type Wert } from "./daten";
import { besterWert, ORTE, type OrtArt, type Stufe as KiStufe } from "./duell";
import { gebietStufe, stufeNr, type StufeNr } from "./stufen";
import { DORFLEUTE } from "./welt";

/** Ein Mensch der Welt, den man zum Duell fordern kann: Stufe, Schwerpunkt und sein Spruch dazu */
export interface Trainer { rang: StufeNr; fokus: Wert; spruch: Text }
const T = (de: string, en: string): Text => ({ de, en });

/**
 * Meister und Trainer, die man ansprechen und zum Duell fordern kann. Kennung: "<ort>:<id>" (Karte und Person in DORFLEUTE), weil
 * dieselbe Kennung auf mehreren Karten vorkommt (»baeckerin« im Dorf und an den Seen). Jeder besiegte Trainer hebt das Kartenlimit
 * um eins; in jeder Gegend stehen mindestens zwei.
 */
export const TRAINER: Record<string, Trainer> = {
  // Hauptstadt
  "city:wache": { rang: 1, fokus: "elu", spruch: T("Ich sehe alles und werde nie gesehen. Wer sich anschleichen kann, hat gegen mich gute Karten.", "I see everything and am never seen. Whoever can sneak has good cards against me.") },
  "city:marktfrau": { rang: 1, fokus: "soc", spruch: T("Ein gutes Wort verkauft mehr als jede Ware. Ich setze auf Charme.", "A kind word sells more than any ware. I rely on charm.") },
  "city:spielmann": { rang: 2, fokus: "soc", spruch: T("Wer die Menge gewinnt, gewinnt den Abend. Bring Charme mit.", "Win the crowd and you win the night. Bring charm.") },
  "city:vogt": { rang: 3, fokus: "int", spruch: T("Rätsel und Rechnung sind meine Waffen. Ohne Köpfchen wirst du gegen mich nichts ausrichten.", "Puzzles and sums are my weapons. Without wits you will get nowhere against me.") },
  // Dorf
  "village:baeckerin": { rang: 1, fokus: "soc", spruch: T("Beim Backen und Plaudern bin ich unschlagbar: Charme zählt bei mir.", "I cannot be beaten at baking and chatting: charm counts with me.") },
  "village:schmied": { rang: 1, fokus: "phy", spruch: T("Hammer und Amboss, mehr brauche ich nicht. Gegen mich hilft Stärke.", "Hammer and anvil, nothing more. Only strength helps against me.") },
  "village:baeuerin": { rang: 1, fokus: "elu", spruch: T("Ein Bauer weiß, wo sich die Hasen verstecken. Ich setze auf Tarnung.", "A farmer knows where the hares hide. I rely on stealth.") },
  // Wald
  "forest:foersterin": { rang: 2, fokus: "elu", spruch: T("Im Wald hört man mich nicht und sieht mich nicht. Tarnung ist mein Spiel.", "In the forest you neither hear nor see me. Stealth is my game.") },
  "forest:jaeger": { rang: 2, fokus: "phy", spruch: T("Wer dem Keiler gegenübersteht, braucht starke Arme. Zeig mir, was deine Karten aushalten.", "Whoever faces the boar needs strong arms. Show me what your cards can take.") },
  "forest:sammlerin": { rang: 1, fokus: "int", spruch: T("Welcher Pilz ist essbar, welcher nicht? Im Wald gewinnt, wer nachdenkt. Ich setze auf Köpfchen.", "Which mushroom is safe, which is not? In the forest the thinker wins. I rely on wits.") },
  // Seen
  "waters:fischerin": { rang: 2, fokus: "elu", spruch: T("Ein Fisch merkt jeden Schatten. Ich habe gelernt, keinen zu werfen: Tarnung.", "A fish notices every shadow. I learned to cast none: stealth.") },
  "waters:mueller": { rang: 2, fokus: "phy", spruch: T("Mehlsäcke tragen macht stark. Im Duell setze ich auf Stärke.", "Hauling sacks of flour makes you strong. In a duel I rely on strength.") },
  "waters:faehrfrau": { rang: 2, fokus: "soc", spruch: T("Auf der Fähre hört man alle Geschichten. Wer gut reden kann, kommt bei mir ans andere Ufer: Charme.", "On the ferry you hear every story. Good talkers reach the other shore with me: charm.") },
  // Mythischer Wald
  "mythic_forest:druide": { rang: 2, fokus: "mag", spruch: T("Die alten Haine flüstern, und ich höre zu. Gegen mich brauchst du Magie.", "The old groves whisper, and I listen. Against me you need magic.") },
  "mythic_forest:spielmann": { rang: 2, fokus: "soc", spruch: T("Ein Lied öffnet Türen, die kein Schlüssel öffnet. Ich spiele mit Charme.", "A song opens doors no key can. I play with charm.") },
  "mythic_forest:sternenseher": { rang: 3, fokus: "int", spruch: T("Die Sterne sind ein Rätsel, das ich jede Nacht lese. Bring Köpfchen mit.", "The stars are a riddle I read every night. Bring wits.") },
  // Finsterwald
  "dark_forest:jaegerin": { rang: 3, fokus: "elu", spruch: T("Im Finsterwald überlebt, wer nicht gesehen wird. Tarnung, sonst nichts.", "In the dark forest, whoever stays unseen survives. Stealth, nothing else.") },
  "dark_forest:kraeuterweib": { rang: 3, fokus: "mag", spruch: T("Meine Kräuter wirken, auch wenn keiner daran glaubt. Ich setze auf Magie.", "My herbs work whether you believe in them or not. I rely on magic.") },
  // Moor
  "moor:steinkundiger": { rang: 3, fokus: "int", spruch: T("Jeder Stein hier erzählt eine Rechnung. Ohne Köpfchen verirrst du dich gegen mich.", "Every stone here tells a sum. Without wits you will get lost against me.") },
  "moor:kraeuterfrau": { rang: 3, fokus: "mag", spruch: T("Das Moor gibt und das Moor nimmt. Meine Karten sprechen seine Sprache: Magie.", "The moor gives and the moor takes. My cards speak its tongue: magic.") },
  // Friedhof
  "graveyard:totengraeber": { rang: 3, fokus: "phy", spruch: T("Dreißig Jahre Schaufel und Spaten. Gegen mich zählt Stärke.", "Thirty years of shovel and spade. Against me, strength counts.") },
  "graveyard:laternenfrau": { rang: 3, fokus: "mag", spruch: T("Mein Licht zeigt, was andere nicht sehen. Ich setze auf Magie.", "My light shows what others cannot see. I rely on magic.") },
  // Höhlen
  "caves:steigerin": { rang: 3, fokus: "phy", spruch: T("Unter Tage hält nur, was stark ist. Zeig mir Stärke.", "Underground only the strong hold. Show me strength.") },
  "caves:hoehlenforscherin": { rang: 3, fokus: "int", spruch: T("Jeder Gang ist ein Rätsel mit drei falschen Abzweigen. Ich setze auf Köpfchen.", "Every tunnel is a riddle with three wrong turns. I rely on wits.") },
  // Burg
  "castle:kastellan": { rang: 3, fokus: "soc", spruch: T("Eine Burg führt man mit dem richtigen Wort zur richtigen Zeit. Charme ist meine Stärke.", "You run a castle with the right word at the right time. Charm is my strength.") },
  "castle:ritterin": { rang: 4, fokus: "phy", spruch: T("Ich habe auf dem Turnierplatz noch kein Duell verloren. Stärke entscheidet.", "I have never lost a duel in the lists. Strength decides.") },
  "castle:chronistin": { rang: 4, fokus: "int", spruch: T("Ich kenne jede Schlacht aus den Büchern. Ohne Köpfchen schreibst du hier keine Geschichte.", "I know every battle from the books. Without wits you will write no history here.") },
  // Gebirge
  "mountains:bergfuehrer": { rang: 4, fokus: "phy", spruch: T("Wer den Gipfel will, braucht Kraft in den Beinen. Meine Karten haben sie: Stärke.", "Whoever wants the summit needs strong legs. My cards have them: strength.") },
  "mountains:einsiedler": { rang: 4, fokus: "mag", spruch: T("Hier oben hört man, was die Welt unten übertönt. Ich setze auf Magie.", "Up here you hear what the world below drowns out. I rely on magic.") },
};

/**
 * Weitere Trainer: Fast jeder Mensch in den Gebieten fordert zum Duell, nicht nur die handgeschriebenen oben. Jede Stufe hat so
 * mehr als die 16 Trainer, die das Kartenlimit braucht (stufen.ts: SCHRITTE), verteilt über ihre Gebiete. Die Stärke wechselt:
 * jeder dritte Trainer hat eine Stufe mehr als das Gebiet. Schwerpunkt und Spruch richten sich nach dem Aussehen der Person.
 */
const FOKUS_NACH_LOOK: [RegExp, Wert][] = [
  [/jaeger|forscher|fischer|laternen|spaeher/, "elu"], [/gelehrte|schreiber|chronist/, "int"], [/barde|haendler|adlige|wirt/, "soc"],
  [/druide|heiler|kraeuter/, "mag"], [/schmied|waechter|bauer|hauer|steinmetz/, "phy"],
];
const FOKUS_REIHE: Wert[] = ["phy", "mag", "int", "elu", "soc"];
const SPRUCH: Record<Wert, Text> = {
  phy: T("Ein Duell? Gern. Bei mir zählt Stärke, also bring starke Karten mit.", "A duel? Gladly. With me strength counts, so bring strong cards."),
  mag: T("Ich spiele auf Magie. Hast du etwas, das dagegen hält?", "I play for magic. Have you got anything to stand against it?"),
  int: T("Ich rechne mit Köpfchen. Wer klug spielt, schlägt mich vielleicht.", "I rely on wits. If you play cleverly, you might beat me."),
  elu: T("Ich bin schwer zu fassen: Tarnung ist mein Spiel. Zeig, dass du mich findest.", "I am hard to pin down: stealth is my game. Show that you can find me."),
  soc: T("Ein gutes Wort gewinnt jedes Spiel. Ich setze auf Charme.", "A good word wins every game. I rely on charm."),
};
const KEIN_TRAINER = new Set(["hueter", "lexi", "arenameister", "schmied-laden"]);
function weitereTrainer(): Record<string, Trainer> {
  const aus: Record<string, Trainer> = {};
  const jeStufe: Record<number, number> = {};
  for (const [ort, liste] of Object.entries(DORFLEUTE)) {
    if (ort.includes("-")) continue;   // Innenräume haben ihre eigenen Händler
    const nr = gebietStufe(ort);
    for (const n of liste) {
      const key = `${ort}:${n.id}`;
      if (KEIN_TRAINER.has(n.id) || (n.laden && !TRAINER[key])) continue;
      const i = jeStufe[nr] = (jeStufe[nr] ?? 0) + 1;
      if (TRAINER[key]) continue;
      const fokus = FOKUS_NACH_LOOK.find(([re]) => re.test(n.look ?? n.id))?.[1] ?? FOKUS_REIHE[(i + nr) % FOKUS_REIHE.length];
      aus[key] = { rang: stufeNr(Math.min(5, nr + (i % 3 === 0 ? 1 : 0))).nr, fokus, spruch: SPRUCH[fokus] };
    }
  }
  return aus;
}
Object.assign(TRAINER, weitereTrainer());

/** Kennung eines Trainers auf einer Karte, wenn dort einer steht */
export const trainerAuf = (ort: string, id: string): string | undefined => (TRAINER[`${ort}:${id}`] ? `${ort}:${id}` : undefined);

/** Frühere Spielstände merkten Trainer nur mit der Kennung der Person: Das waren diese acht */
const ALTE_TRAINER: Record<string, string> = {
  wache: "city:wache", marktfrau: "city:marktfrau", spielmann: "city:spielmann", vogt: "city:vogt",
  baeckerin: "village:baeckerin", schmied: "village:schmied", baeuerin: "village:baeuerin", foersterin: "forest:foersterin",
};
/** Besiegte Trainer in der heutigen Schreibweise, jeder einmal (alte Spielstände werden übersetzt) */
export const trainerListe = (liste: string[] | undefined): string[] => [...new Set((liste ?? []).map(x => ALTE_TRAINER[x] ?? x))];
export const trainerBesiegt = (liste: string[] | undefined, key: string): boolean => trainerListe(liste).includes(key);

/** Stufe der Hüter je Region: die ersten Kapitel sind leichter */
export const HUETER_RANG: Record<string, StufeNr> = {
  village: 1, forest: 2, waters: 2, mythic_forest: 2, dark_forest: 3, moor: 3, graveyard: 3, caves: 3, castle: 4, mountains: 4,
};

/** Stufe eines Wesens, das zum Duell fordert: ein bis drei Sterne, Legenden stehen darüber */
export function wesenRang(k: Karte, legendaer = false): StufeNr {
  return legendaer || k.begegnung === "legendary_duel" ? 4 : (Math.min(3, Math.max(1, k.sterne)) as StufeNr);
}

/**
 * Schwache Wesen am Anfang spielen mit weniger als zwölf Karten: Ein-Stern-Wesen mit 8 bis 11 Karten, je nach ihrer Kampfkraft (Schnitt
 * ihrer drei besten Werte: unter 5 acht Karten, unter 6 neun, unter 7 zehn, sonst elf). Alle anderen: keine Begrenzung (undefined).
 */
export function schwacheDeckGroesse(k: Karte): number | undefined {
  if (k.sterne !== 1 || k.begegnung === "legendary_duel") return undefined;
  const w = [k.werte.phy, k.werte.mag, k.werte.int, k.werte.elu, k.werte.soc].sort((a, b) => b - a);
  const kraft = (w[0] + w[1] + w[2]) / 3;
  return kraft < 5 ? 8 : kraft < 6 ? 9 : kraft < 7 ? 10 : 11;
}

/** Wie klug der Computer spielt: Lehrlinge leicht, Gesellen mittel, ab Meister schwer */
export const kiFuerRang = (rang: number): KiStufe => (rang <= 1 ? "leicht" : rang === 2 ? "mittel" : "schwer");

/** Der Wert, auf den ein Wesen im Duell setzt: sein bester */
export const wesenFokus = (k: Karte): Wert => besterWert(k);

/** Der Ort im Duell, an dem ein Wert zählt */
export const ortFuerWert = (w: Wert): OrtArt => (Object.keys(ORTE) as OrtArt[]).find(o => ORTE[o].wert === w)!;

/** Ob eine Begegnung ein Duell sein kann (nur dann gibt es einen Schwerpunkt zu verraten) */
export const kannDuell = (k: Karte) => k.begegnung === "duel" || k.begegnung === "legendary_duel" || k.begegnung === "by_alignment_roll";

/** »Setzt auf Magie (Zauberkreis)« als Hinweistext */
export function fokusText(w: Wert, sprache: "de" | "en", wer: "es" | "er" = "es"): string {
  const info = WERTE.find(x => x.key === w)!;
  const ort = ORTE[ortFuerWert(w)];
  const name = info.name[sprache], o = ort.name[sprache];
  return sprache === "de"
    ? `${wer === "es" ? "Setzt" : "Setzt"} im Duell auf ${info.icon} ${name} (${ort.icon} ${o}). Wer dort stark ist, hat es leichter.`
    : `Relies on ${info.icon} ${name} in duels (${ort.icon} ${o}). Strong cards there make it easier.`;
}

export { stufeNr };
