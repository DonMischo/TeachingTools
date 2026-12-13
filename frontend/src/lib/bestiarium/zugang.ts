/**
 * Zugang zu den höheren Gebieten (Stufe 3 und mehr, auch die Kulturdörfer): Hinein kommt man erst, wenn der Weg offen ist
 * (Hüter besiegt, welt.ts wegOffen) und man das Passende dabeihat. Ausrüstung (Moorschuhe, Fackel, Bergausrüstung, Sonnenhut,
 * Wasserschlauch, Ölpapierschirm) macht der Fallensteller in der Hauptstadt (gegenstaende.ts, KOEDER_REZEPTE). Wissen (Skizzen,
 * Zeichen, ein Brief) gibt jemand aus einem Nachbargebiet weiter (KUNDE). Alles davon gibt es nur einmal, es bleibt für immer
 * und ist nicht verkäuflich.
 *
 * Geprüft wird nur an den Wegen am Kartenrand. Teleportsteine bringen einen ohne Prüfung hin: Wer einen Stein berührt hat,
 * war schon dort.
 */
import type { Sprache, Text } from "./daten";
import { DINGE } from "./gegenstaende";
import type { Stand } from "./stand";

export interface Zugang {
  region: string;
  /** Gegenstand, den man dabeihaben (oder schon einmal gefertigt haben) muss */
  ding: string;
  /** Warum man ohne ihn nicht hineinkommt */
  grund: Text;
  /** Wo man ihn bekommt */
  tipp: Text;
}

const T = (de: string, en: string): Text => ({ de, en });

export const ZUGAENGE: Zugang[] = [
  { region: "moor", ding: "moorschuhe",
    grund: T("Der Boden schwankt und schmatzt. Wer mit gewöhnlichen Schuhen ins Moor geht, sinkt bis zu den Knien ein.", "The ground sways and squelches. Whoever walks into the moor in ordinary shoes sinks in up to the knees."),
    tipp: T("Fallensteller Rufus in der Hauptstadt macht Moorschuhe mit breiten Sohlen aus Hartholz, Leder und Wolle.", "Rufus the trapper in the capital makes bog shoes with wide soles from hardwood, leather and wool.") },
  { region: "caves", ding: "fackel",
    grund: T("In den Höhlen ist es stockdunkel. Ohne Licht kommst du keinen Schritt weit.", "It is pitch-dark in the caves. Without a light you will not get a single step further."),
    tipp: T("Fallensteller Rufus in der Hauptstadt baut dir eine Fackel aus Holz, Wolle und Honig.", "Rufus the trapper in the capital builds you a torch from wood, wool and honey.") },
  { region: "mountains", ding: "bergausruestung",
    grund: T("Der Pfad ins Gebirge wird steil und vereist. Ohne Seil und Steigeisen kommst du nicht hinauf.", "The path into the mountains turns steep and icy. Without rope and crampons you cannot climb up."),
    tipp: T("Fallensteller Rufus in der Hauptstadt stellt dir eine Bergausrüstung aus Eisen, Leder und Wolle zusammen.", "Rufus the trapper in the capital puts together climbing gear for you from iron, leather and wool.") },
  { region: "mythic_forest", ding: "hainskizze",
    grund: T("Hinter dem Pass liegt dichter Nebel. Wer den alten Hainweg nicht kennt, läuft im Kreis und steht bald wieder hier.", "Thick mist lies beyond the pass. Whoever does not know the old grove path walks in circles and soon ends up back here."),
    tipp: T("Einsiedler Anselm im Gebirge kennt den Weg. Frag ihn danach.", "Anselm the hermit in the mountains knows the way. Ask him about it.") },
  // Kulturdörfer ab Stufe 3
  { region: "village_africa", ding: "sonnenhut",
    grund: T("Jenseits des Wassers beginnt die Savanne. Die Mittagssonne brennt dort so heiß, dass niemand ohne Schutz für den Kopf losgeht.", "Beyond the water the savanna begins. The midday sun burns so hot there that nobody sets out without something to shade their head."),
    tipp: T("Fallensteller Rufus in der Hauptstadt flicht dir einen Sonnenhut aus Korn und Wolle.", "Rufus the trapper in the capital weaves you a sun hat from grain straw and wool.") },
  { region: "village_middle_east", ding: "wasserschlauch",
    grund: T("Zwischen der Burg und der Oase liegt die Wüste. Ohne Wasser für unterwegs kommst du dort nicht an.", "The desert lies between the castle and the oasis. Without water for the journey you will not get there."),
    tipp: T("Fallensteller Rufus in der Hauptstadt näht dir einen Wasserschlauch aus Leder und Wolle.", "Rufus the trapper in the capital sews you a water skin from leather and wool.") },
  { region: "village_southeast_asia", ding: "oelpapierschirm",
    grund: T("Hinter dem Moor beginnt der Monsun. Der Regen fällt so dicht, dass du ohne Schirm nach drei Schritten durchnässt umkehrst.", "Beyond the moor the monsoon begins. The rain falls so thickly that without an umbrella you turn back soaked after three steps."),
    tipp: T("Fallensteller Rufus in der Hauptstadt baut dir einen Ölpapierschirm aus Holz und Kerzenwachs.", "Rufus the trapper in the capital builds you an oil-paper umbrella from wood and candle wax.") },
  { region: "village_americas", ding: "faehrtenzeichen",
    grund: T("Die Weiten Länder haben keine Wege, nur Gras bis zum Horizont. Ohne die Zeichen der Fährtenleser findest du das Dorf nicht.", "The Wide Lands have no roads, only grass to the horizon. Without the trackers' signs you will not find the village."),
    tipp: T("Jäger Konrad im Wald kennt die Zeichen. Frag ihn danach.", "Konrad the hunter in the forest knows the signs. Ask him about them.") },
  { region: "village_china", ding: "empfehlungsschreiben",
    grund: T("Am Gelben Fluss setzt der Fährmann nur über, wer ein Schreiben vom Schrein vorzeigt.", "On the Yellow River the ferryman only takes across those who show a letter from the shrine."),
    tipp: T("Schreinwächter Daichi im Bergdorf in Japan schreibt dir eines. Frag ihn danach.", "Daichi the shrine guardian in the Japanese mountain village will write you one. Ask him about it.") },
  { region: "village_india", ding: "pilgerkarte",
    grund: T("Hinter den Höhlen verzweigen sich die Gänge zu einem Labyrinth. Nur wer den alten Pilgerweg kennt, kommt hinauf zum Tempel.", "Beyond the caves the tunnels branch into a maze. Only those who know the old pilgrim path reach the temple above."),
    tipp: T("Höhlenforscherin Runa in den Höhlen hat ihn aufgezeichnet. Frag sie danach.", "Runa the cave explorer in the caves has drawn it. Ask her about it.") },
];

export const zugangFuer = (region: string): Zugang | undefined => ZUGAENGE.find(z => z.region === region);

/** Hat man das Ding dabei oder schon einmal gefertigt (einmalige Dinge bleiben)? */
export const hatDing = (s: Stand, id: string): boolean => s.tasche.includes(id) || !!s.gefertigt?.includes(id);

/** Was fehlt, um in dieses Gebiet zu gehen? Nichts (null), wenn es keine Bedingung hat oder man sie erfüllt. */
export function zugangFehlt(s: Stand, ziel: string): Zugang | null {
  const z = zugangFuer(ziel);
  return z && !hatDing(s, z.ding) ? z : null;
}

/** »👢 Moorschuhe« */
export const dingName = (id: string, sprache: Sprache): string => {
  const d = DINGE[id];
  return d ? `${d.icon} ${d.name[sprache] ?? d.name.en}` : id;
};

/**
 * Wissen, das jemand weitergibt: Spricht man die Person an und hat das Ding noch nicht, bekommt man es mit diesen Worten.
 * Danach redet die Person wie alle anderen (Gerüchte und Hinweise).
 */
export interface Kunde { ort: string; person: string; ding: string; zeilen: Text[] }
export const KUNDE: Kunde[] = [
  { ort: "mountains", person: "einsiedler", ding: "hainskizze", zeilen: [
    T("Du willst über den Pass in den alten Hain? Dann hör gut zu, denn der Nebel dort führt jeden in die Irre.", "You want to cross the pass into the old grove? Then listen well, for the mist there leads everyone astray."),
    T("Folge dem Wasser, nicht dem Licht. Wo drei Steine im Kreis stehen, halte dich links. Ich zeichne es dir auf.", "Follow the water, not the light. Where three stones stand in a circle, keep to the left. I will draw it for you."),
  ] },
  { ort: "forest", person: "jaeger", ding: "faehrtenzeichen", zeilen: [
    T("Du willst in die Weiten Länder? Da draußen gibt es keine Wege, nur Gras, so weit du schauen kannst.", "You want to go to the Wide Lands? Out there are no roads, only grass as far as you can see."),
    T("Die Fährtenleser dort ritzen Zeichen in Steine und knicken Halme in eine Richtung. Komm, ich zeige dir, wie man sie liest.", "The trackers there scratch signs into stones and bend grass in one direction. Come, I will show you how to read them."),
  ] },
  { ort: "village_japan", person: "priester", ding: "empfehlungsschreiben", zeilen: [
    T("Zum Gelben Fluss? Der Fährmann dort ist vorsichtig und nimmt nicht jeden mit.", "To the Yellow River? The ferryman there is careful and does not take just anyone."),
    T("Ich schreibe dir ein paar Zeilen und drücke das Siegel des Schreins darauf. Zeig sie ihm, dann setzt er dich über.", "I will write you a few lines and press the shrine's seal on them. Show them to him and he will take you across."),
  ] },
  { ort: "caves", person: "hoehlenforscherin", ding: "pilgerkarte", zeilen: [
    T("Der Weg zum Tempel? Den bin ich einmal gegangen, mit einem Knäuel Faden in der Hand.", "The way to the temple? I walked it once, with a ball of thread in my hand."),
    T("Hinter der großen Halle nimm immer den Gang, aus dem es nach Räucherwerk duftet. Hier, ich habe dir die Abzweigungen aufgezeichnet.", "Beyond the great hall always take the tunnel that smells of incense. Here, I have drawn the turnings for you."),
  ] },
];
export const kundeVon = (ort: string, person: string): Kunde | undefined => KUNDE.find(k => k.ort === ort && k.person === person);

/** Gibt das Ding der Kunde in die Tasche (einmal) */
export const kundeErhalten = (s: Stand, k: Kunde): Stand => (hatDing(s, k.ding) ? s : { ...s, tasche: [...s.tasche, k.ding] });
