/**
 * Ereignisse der Hauptstadt: Wesen, die man nicht zufällig trifft, sondern herbeilockt oder hereinlässt.
 *
 *  - Köder: An einem Lockplatz legt man einen Köder aus (der Fallensteller macht sie, siehe gegenstaende.ts), danach kommt das Wesen.
 *    Sukkubus und Inkubus nur nachts, Imp und Poltergeist jederzeit.
 *  - Nachtbesuch: Der Vampir kommt nur in einer Nacht zu jemandem, der in einem Bett schläft, die Kerzen gelöscht und das Fenster
 *    einen Spalt geöffnet hat. Er muss eingeladen werden.
 *  - Nachtgast: Der Wasserspeier an der Kathedrale ist tagsüber Stein und wacht nachts auf.
 *  - Sarg: In der Gruft des Friedhofs schlafen Wesen, die nur dort erwachen: Man tut, was der alte Brauch verbietet (oder verlangt).
 *  - Auftauchen: Ein Wesen zeigt sich nur zu seiner Zeit an seinem Ort (Dämmerung, Nacht, Vollmond, Dezember, Rauhnächte). Wie man sich
 *    verhält, entscheidet: still stehen, den richtigen Gegenstand bereithalten oder fliehen. Der Ort ist nur dann auf der Karte zu sehen,
 *    wenn das Wesen gerade da ist.
 *  - Jagd: Das Wesen pirscht sich an (jagd.ts). Fackellicht hält es auf Abstand; holt es einen ein, beginnt die Begegnung mit Nachteil,
 *    stellt man es vorher, ist sie normal. Wer die Karte verlässt, beendet die Jagd. Es gibt keinen festen Ort: Die Jagd beginnt, wenn man
 *    in der Region eine Weile unterwegs ist (`anlauf`).
 *
 * Wesen mit `nurEreignis` stehen nicht frei auf der Karte ihrer Region (freieWesen): Man trifft sie nur über ihr Ereignis.
 *
 * Die Nacht beginnt, wenn man in einem Bett schläft (Stand.nacht), und endet mit dem nächsten Schlaf. Reine Rechnung, ohne React.
 */
import { KARTEN, type Karte, type Text } from "./daten";
import type { Stand } from "./stand";
import { NACHT_AB, phase, TAG_AB, zeitSchlafen } from "./zeit";
import type { Punkt } from "./welt";

export type EreignisArt = "koeder" | "nachtbesuch" | "nachtgast" | "sarg" | "wache" | "auftauchen" | "jagd";
/** Wann sich ein Wesen zeigt (Ereignisart `auftauchen`) */
export type Wann = "daemmerung" | "nacht" | "vollmond" | "dezember" | "rauhnaechte";
/**
 * Wie man sich verhält, wenn das Wesen da ist. `kommt`: Es tritt auf (Begegnung); `scheu`: Es flieht, man wartet die Pause ab;
 * `verlust`: Es zieht einen herein und man verliert Taler. `braucht`: ein Gegenstand, der dabei verbraucht wird (sonst ist der Weg gesperrt).
 */
export interface Weg { label: Text; folge: "kommt" | "scheu" | "verlust"; text: Text; braucht?: string; verlust?: number }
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
  /** auftauchen: wann es da ist, und welche Wege man hat */
  wann?: Wann;
  wege?: Weg[];
  /** auftauchen: Hat man die Karte, bleibt nur noch die Sichtung (Nessie) */
  einmalig?: boolean;
  /** jagd: So lange ist man in der Region unterwegs, bevor es beginnt (ms), und so viele ms braucht der Jäger am Tag für ein Feld */
  anlauf?: number;
  schritt?: number;
  /** jagd: Meldungen beim Beginn, beim Sehen und wenn er die Spur verliert */
  hinweis?: { beginn: Text; gesehen: Text; verloren: Text; gefangen: Text; gestellt: Text };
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
  // Köderstellen in den Regionen (Abschnitt 6): Wesen, die man nur mit dem richtigen Köder herbeilockt
  {
    id: "elwetritsche", wesen: "elwetritsche", art: "koeder", ort: "village", p: [50, 22], koeder: "koeder_sack", nurNachts: true, nurEreignis: true, icon: "🏮",
    name: T("Acker am Dorfrand", "Field at the edge of the village"),
    beschreibung: T("Hier hören die Felder auf, und die Nacht beginnt. In der Pfalz schickt man Neulinge nach Einbruch der Dunkelheit mit Sack und Laterne hinaus, um die Elwetritsche zu fangen. Meistens fängt man nur einen Scherz.", "Here the fields end and the night begins. In the Palatinate newcomers are sent out after dark with a sack and a lantern to catch the Elwetritsche. Usually all you catch is a joke."),
    ausgelegt: T("Du hältst den Sack auf und stellst die Laterne ins Gras. Zwischen den Furchen raschelt etwas, und plötzlich pickt ein seltsames Federvieh im Lichtkreis.", "You hold the sack open and put the lantern in the grass. Something rustles between the furrows and suddenly a strange fowl is pecking in the circle of light."),
  },
  {
    id: "brownie", wesen: "brownie", art: "koeder", ort: "village-haus1", p: [7, 5], koeder: "koeder_rahm", pause: 10 * 60_000, nurEreignis: true, icon: "🥛",
    name: T("Ecke am Kamin", "Corner by the hearth"),
    beschreibung: T("Neben dem Kamin ist der Boden sauber, obwohl hier niemand gekehrt hat. In Schottland und Nordengland heißt es, ein Brownie erledige nachts die Hausarbeit, wer ihn pflegt, dem hilft er.", "Beside the hearth the floor is clean although nobody has swept. In Scotland and northern England they say a brownie does the housework at night, and helps whoever looks after him."),
    ausgelegt: T("Du stellst die Schale auf den Boden und trittst zurück. Kaum ist es still, leert sich die Schale, und ein kleiner Kerl in Lumpen sieht dich neugierig an.", "You put the bowl on the floor and step back. As soon as it is quiet the bowl empties and a little fellow in rags looks at you curiously."),
  },
  {
    id: "tomte", wesen: "tomte", art: "koeder", ort: "village-hof0", p: [8, 6], koeder: "koeder_gruetze", pause: 10 * 60_000, nurEreignis: true, icon: "🥣",
    name: T("Ecke im Stall", "Corner of the barn"),
    beschreibung: T("Zwischen Fässern und Säcken steht ein leerer Napf. In Skandinavien beschützt der Tomte (oder Nisse) den Hof, solange man ihm zu Weihnachten Grütze mit Butter hinstellt.", "An empty bowl stands between barrels and sacks. In Scandinavia the tomte (or nisse) protects the farm as long as he is given porridge with butter at Christmas."),
    ausgelegt: T("Du füllst den Napf und gehst ein paar Schritte weg. Hinter den Fässern wird gekaut. Ein bärtiges Männlein in roter Mütze tritt vor.", "You fill the bowl and step away. Somebody chews behind the barrels. A bearded little man in a red cap steps out."),
  },
  {
    id: "domovoi", wesen: "domovoi", art: "koeder", ort: "village-haus2", p: [7, 5], koeder: "koeder_brotsalz", pause: 10 * 60_000, nurEreignis: true, icon: "🍞",
    name: T("Platz hinter dem Ofen", "Spot behind the stove"),
    beschreibung: T("Hinter dem Ofen ist es immer warm, auch wenn das Feuer aus ist. In slawischen Ländern wohnt hier der Domovoi, der Hausgeist, und Brot und Salz gelten dort als Zeichen der Gastfreundschaft.", "Behind the stove it is always warm, even when the fire is out. In Slavic lands the Domovoi, the house spirit, lives here, and bread and salt are a sign of hospitality."),
    ausgelegt: T("Du legst Brot und Salz vor den Ofen. Die Dielen knarren, und aus dem Schatten blickt ein bärtiges Gesicht, das nach Asche riecht.", "You lay bread and salt in front of the stove. The floorboards creak and a bearded face peers from the shadows, smelling of ashes."),
  },
  {
    id: "ruebezahl", wesen: "r-bezahl", art: "koeder", ort: "mountains", p: [21, 6], koeder: "koeder_rueben", pause: 10 * 60_000, nurEreignis: true, icon: "🥕",
    name: T("Rübenacker am Hang", "Turnip patch on the slope"),
    beschreibung: T("Auf dem Hang wachsen Rüben, die niemand gesät hat. Im Riesengebirge soll der Berggeist Rübezahl einer Prinzessin befohlen haben, seine Rüben zu zählen. Er nimmt es mit Menschen genau.", "Turnips grow on the slope that nobody sowed. In the Giant Mountains the mountain spirit Rübezahl is said to have ordered a princess to count his turnips. He is particular about people."),
    ausgelegt: T("Du stellst den Korb auf einen Stein. Ein Windstoß fährt durch die Tannen, und ein riesiger Mann mit Wanderstab sieht dir über die Schulter.", "You put the basket on a stone. A gust of wind runs through the firs and a huge man with a walking staff looks over your shoulder."),
  },
  {
    id: "dahu", wesen: "dahu", art: "koeder", ort: "mountains", p: [14, 11], koeder: "koeder_hangsack", pause: 10 * 60_000, nurEreignis: true, icon: "🧺",
    name: T("Steiler Hang", "Steep slope"),
    beschreibung: T("Die Spuren laufen am Hang immer nur in eine Richtung. Der Dahu soll auf einer Seite kürzere Beine haben, deshalb läuft er nur im Kreis um den Berg. In den Alpen ist die Dahu-Jagd ein Scherz, bei dem Neulinge den Sack halten.", "The tracks on the slope always run in one direction only. The dahu is said to have shorter legs on one side, which is why he only runs in circles round the mountain. In the Alps the dahu hunt is a prank in which newcomers hold the sack."),
    ausgelegt: T("Du hältst den Sack in den Hang und lässt das Seil hängen. Weit oben löst sich ein Steinchen. Dann kommt etwas schief über den Hang gerannt.", "You hold the sack into the slope and let the rope hang. Far above a pebble comes loose. Then something comes running crookedly across the slope."),
  },
  {
    id: "kappa", wesen: "kappa", art: "koeder", ort: "village_japan", p: [42, 32], koeder: "koeder_gurke", pause: 10 * 60_000, nurEreignis: true, icon: "🥒",
    name: T("Ufer am Teich", "Bank of the pond"),
    beschreibung: T("Am Ufer liegt ein Stück Schilf, als hätte jemand darin gesessen. In Japan lebt der Kappa in Flüssen und Teichen und liebt Gurken. Er trägt eine Wasserschale auf dem Kopf und ist sehr höflich.", "A piece of reed lies on the bank as if somebody had sat in it. In Japan the kappa lives in rivers and ponds and loves cucumbers. He carries a dish of water on his head and is very polite."),
    ausgelegt: T("Du legst die Gurke ans Ufer und verbeugst dich. Im Teich blubbert es, ein grüner Kopf mit Schale taucht auf und verbeugt sich ebenfalls.", "You lay the cucumber on the bank and bow. The pond bubbles, a green head with a dish surfaces and bows back."),
  },
  {
    id: "leprechaun", wesen: "leprechaun", art: "koeder", ort: "castle", p: [8, 10], koeder: "koeder_schuh", pause: 10 * 60_000, nurEreignis: true, icon: "👞",
    name: T("Zwischen den Ruinen", "Among the ruins"),
    beschreibung: T("Zwischen den umgestürzten Mauern liegt ein Hammer, der nicht von hier ist. Der Leprechaun ist in Irland Schuhmacher und soll einen Topf voll Gold hüten. Man hört ihn zuerst klopfen.", "A hammer lies between the fallen walls that does not belong here. In Ireland the leprechaun is a cobbler and is said to guard a pot of gold. You hear him tapping first."),
    ausgelegt: T("Du stellst den Schuh auf einen Mauerrest. Es klopft zweimal, dann sitzt jemand in grüner Jacke auf der Mauer und besieht sich den Schuh.", "You put the shoe on a piece of wall. Something taps twice, then somebody in a green jacket sits on the wall inspecting the shoe."),
  },
  {
    id: "chupacabra", wesen: "chupacabra", art: "koeder", ort: "village_americas", p: [41, 16], koeder: "koeder_ziege", nurNachts: true, nurEreignis: true, icon: "🐐",
    name: T("Koppel am Feldrand", "Paddock at the field edge"),
    beschreibung: T("Am Zaun hängen Haarbüschel. Seit 1995 erzählt man in Puerto Rico und Amerika vom Chupacabra, der Ziegen das Blut aussaugen soll. Die Wissenschaft hält meist räudige Kojoten für die Ursache.", "Tufts of hair hang on the fence. Since 1995 people in Puerto Rico and across the Americas have told of the chupacabra, said to drain goats of their blood. Science mostly blames mangy coyotes."),
    ausgelegt: T("Du bindest das Seil an den Zaun. In der Nacht knurrt es hinter der Koppel, und zwei rote Augen kommen im Dunkeln näher.", "You tie the rope to the fence. In the night something growls behind the paddock and two red eyes come closer in the dark."),
  },
  {
    id: "alraune", wesen: "alraune", art: "koeder", ort: "moor", p: [14, 13], koeder: "koeder_alraune", nurNachts: true, nurEreignis: true, icon: "🌿",
    name: T("Galgenhügel im Moor", "Gallows hill in the bog"),
    beschreibung: T("Unter dem Hügel wächst eine Wurzel, die aussieht wie ein kleiner Mensch. Im alten Volksglauben schreit die Alraune beim Ausreißen so, dass man stirbt, deshalb ließ man einen Hund sie herausziehen.", "A root grows under the hill that looks like a small person. In old folk belief the mandrake screams so loudly when pulled that you die, which is why a dog was made to pull it out."),
    ausgelegt: T("Du bindest den Strick um die Wurzel und lockst den Hund mit dem Kuchen fort. Die Erde bebt, ein dünner Schrei hallt über das Moor, und die Wurzel steht auf.", "You tie the rope round the root and lure the dog away with the biscuit. The earth shakes, a thin scream echoes across the bog and the root stands up."),
  },
  {
    id: "medusa", wesen: "medusa", art: "koeder", ort: "caves", p: [30, 16], koeder: "koeder_spiegel", pause: 10 * 60_000, nurEreignis: true, icon: "🪞",
    name: T("Nische mit Statuen", "Niche with statues"),
    beschreibung: T("In der Nische stehen Gestalten aus Stein, mitten in der Bewegung erstarrt. In der griechischen Sage versteinerte Medusa jeden, der sie ansah, bis Perseus sie im Spiegel seines blanken Schildes erblickte.", "Stone figures stand in the niche, frozen in mid-movement. In Greek myth Medusa turned to stone everyone who looked at her, until Perseus saw her in the reflection of his polished shield."),
    ausgelegt: T("Du hältst den Schild vor dich und siehst nur sein Spiegelbild. Hinter dir zischt es. Im blanken Metall siehst du Schlangen, die sich an der Decke ringeln.", "You hold the shield in front of you and see only its reflection. Something hisses behind you. In the bright metal you see snakes coiling on the ceiling."),
  },
  // Auftauchen: Wesen, die sich nur zu ihrer Zeit zeigen (Abschnitt 4)
  {
    id: "nessie", wesen: "nessie", art: "auftauchen", ort: "waters", p: [29, 16], wann: "nacht", einmalig: true, pause: 15 * 60_000, nurEreignis: true, icon: "🌊",
    name: T("Wellen auf dem See", "Ripples on the lake"),
    beschreibung: T("Das Wasser ist spiegelglatt, und doch laufen Ringe über den See, als schöbe etwas Großes darunter hindurch. Am Ufer erzählt man seit Jahrhunderten von einem Wesen in der Tiefe.", "The water is mirror-smooth, yet rings run across the lake as if something large were gliding below. On the shore people have told of a creature in the deep for centuries."),
    ausgelegt: T("Die Ringe wandern auf dich zu. Ein langer Hals hebt sich aus dem Wasser, ein Kopf dreht sich langsam zum Ufer.", "The rings travel towards you. A long neck rises from the water, a head turns slowly towards the shore."),
    wege: [
      { label: T("Am Ufer warten", "Wait on the shore"), folge: "kommt", text: T("Du hältst still und zählst die Wellen. Dann liegt vor dir, was kaum jemand gesehen hat.", "You keep still and count the waves. Then what almost nobody has seen lies in front of you.") },
      { label: T("Ins Wasser rufen", "Shout into the water"), folge: "scheu", text: T("Dein Ruf hallt über den See. Die Ringe verschwinden, das Wasser liegt wieder still da. Vielleicht kommt sie später wieder.", "Your shout rolls over the lake. The rings vanish and the water lies still again. Perhaps she will return later.") },
    ],
  },
  {
    id: "kelpie", wesen: "kelpie", art: "auftauchen", ort: "waters", p: [10, 17], wann: "daemmerung", pause: 10 * 60_000, nurEreignis: true, icon: "🐴",
    name: T("Weißes Pferd am Ufer", "White horse on the bank"),
    beschreibung: T("Ein weißes Pferd steht am Wasser, die Mähne klatschnass. Es sieht aus wie ein verirrtes Reittier. In Schottland warnt man Kinder: Wer aufsteigt, kommt nicht mehr herunter.", "A white horse stands by the water, its mane dripping wet. It looks like a stray mount. In Scotland children are warned: whoever climbs on never gets off again."),
    ausgelegt: T("Das Pferd lässt dich näher kommen. Das Wasser an seinen Hufen tropft nicht, es sammelt sich.", "The horse lets you come close. The water on its hooves does not drip, it gathers."),
    wege: [
      { label: T("Das Zaumzeug überwerfen", "Throw the bridle over it"), folge: "kommt", braucht: "zaumzeug", text: T("Du wirfst ihm das Zaumzeug über den Kopf. Das Pferd bäumt sich auf und zeigt sein wahres Gesicht: Wer es zäumt, hat es in der Hand, aber nur, solange er es festhält.", "You throw the bridle over its head. The horse rears and shows its true face: whoever bridles it holds it, but only as long as he keeps hold.") },
      { label: T("Aufsteigen", "Climb on"), folge: "verlust", verlust: 25, text: T("Du sitzt auf, und es geht ins Wasser. Prustend kommst du an Land, der Beutel ist leichter, das Pferd ist fort.", "You climb on and it heads into the water. Spluttering, you reach the bank, your purse is lighter and the horse is gone.") },
    ],
  },
  {
    id: "lorelei", wesen: "lorelei", art: "auftauchen", ort: "waters", p: [20, 6], wann: "daemmerung", pause: 10 * 60_000, nurEreignis: true, icon: "🎶",
    name: T("Der Felsen im Fluss", "The rock in the river"),
    beschreibung: T("Im Abendlicht singt jemand auf dem Felsen über der Strömung. Heinrich Heine dichtete von der Jungfrau, die die Schiffer so betört, dass sie den Blick nicht mehr vom Felsen nehmen.", "In the evening light somebody sings on the rock above the current. Heinrich Heine wrote of the maiden who so enchants the boatmen that they cannot take their eyes off the rock."),
    ausgelegt: T("Der Gesang wird leiser, so als käme er direkt neben dir. Ihre Haare glänzen golden, sie kämmt sie und lächelt dich an.", "The song grows quieter, as if it came from right beside you. Her hair gleams golden, she combs it and smiles at you."),
    wege: [
      { label: T("Wachs in die Ohren drücken", "Press wax into your ears"), folge: "kommt", braucht: "ohrenwachs", text: T("Der Gesang wird dumpf, und du bleibst stehen, wo du stehst. Sie bemerkt es, hört auf zu singen und mustert dich. So hat Odysseus seine Ruderer geschützt.", "The song turns dull and you stay where you stand. She notices, stops singing and looks you over. That is how Odysseus protected his rowers.") },
      { label: T("Zuhören", "Listen"), folge: "verlust", verlust: 25, text: T("Du gehst auf den Gesang zu und stehst plötzlich bis zu den Knien im Fluss. Als du dich umdrehst, ist der Felsen leer, und im Wasser treibt dein halber Beutel.", "You walk towards the song and suddenly stand knee-deep in the river. When you turn round the rock is empty and half your purse drifts in the water.") },
    ],
  },
  {
    id: "einhorn", wesen: "unicorn", art: "auftauchen", ort: "forest", p: [14, 9], wann: "daemmerung", pause: 15 * 60_000, nurEreignis: true, icon: "✨",
    name: T("Lichtung im Dämmerlicht", "Glade at dusk"),
    beschreibung: T("Auf der Lichtung steht etwas Weißes zwischen den Stämmen, so still, dass man es für Nebel halten könnte. Alte Jäger sagen: Das Einhorn lässt sich nur sehen, wer sich nicht rührt.", "On the glade something white stands between the trunks, so still you could take it for mist. Old hunters say: the unicorn lets itself be seen only by those who do not stir."),
    ausgelegt: T("Es dreht den Kopf. Das Horn fängt das letzte Licht. Du atmest kaum, und es tritt einen Schritt näher.", "It turns its head. The horn catches the last light. You hardly breathe, and it takes one step closer."),
    wege: [
      { label: T("Reglos stehen bleiben", "Stand perfectly still"), folge: "kommt", text: T("Du zählst deine Atemzüge. Das Einhorn kommt bis auf eine Armlänge heran und mustert dich.", "You count your breaths. The unicorn comes to within an arm's length and studies you.") },
      { label: T("Die Hand ausstrecken", "Reach out a hand"), folge: "scheu", text: T("Kaum rührst du dich, ist die Lichtung leer. Nur ein Abdruck im Moos, der sich langsam wieder füllt.", "The moment you stir, the glade is empty. Only a print in the moss that slowly fills again.") },
    ],
  },
  {
    id: "werwolf", wesen: "werewolf", art: "auftauchen", ort: "forest", p: [45, 12], wann: "vollmond", pause: 10 * 60_000, nurEreignis: true, icon: "🌕",
    name: T("Lichtung im Mondlicht", "Glade in the moonlight"),
    beschreibung: T("Der Boden ist zertrampelt, und an den Stämmen hängen graue Haare. Die Bauern des Waldes sagen: Alle sieben Nächte, wenn der Mond rund ist, geht hier einer um.", "The ground is trampled and grey hairs hang on the trunks. The woodsfolk say: every seven nights, when the moon is round, someone prowls here."),
    ausgelegt: T("Der Mond steht voll über den Wipfeln. Aus dem Unterholz tritt ein Mann, der sich im Gehen krümmt, die Hände zu Pfoten, der Blick gelb.", "The moon stands full above the treetops. A man steps out of the undergrowth, bending as he walks, hands turning to paws, his gaze yellow."),
    wege: [
      { label: T("Standhalten", "Stand your ground"), folge: "kommt", text: T("Du bleibst stehen, die Hand am Gürtel. Er knurrt, aber er bleibt.", "You stay where you are, hand at your belt. He growls, but he stays.") },
    ],
  },
  {
    id: "irrlicht", wesen: "will-o-the-wisp", art: "auftauchen", ort: "moor", p: [34, 8], wann: "nacht", pause: 10 * 60_000, nurEreignis: true, icon: "🕯️",
    name: T("Lichter über dem Moor", "Lights over the bog"),
    beschreibung: T("Über dem Wasser tanzen kleine blaue Flammen, mal hier, mal dort. Im Moor heißt es: Wer ihnen folgt, verliert den Weg, und manchmal das Leben.", "Little blue flames dance over the water, now here, now there. In the bog they say: whoever follows them loses the path, and sometimes their life."),
    ausgelegt: T("Eines der Lichter bleibt stehen und wartet auf dich. Als du es erreichst, glimmt es zwischen zwei Binsenbüscheln, und unter deinen Füßen gluckst der Torf.", "One of the lights stops and waits for you. When you reach it, it glimmers between two clumps of rushes, and the peat gurgles beneath your feet."),
    wege: [
      { label: T("Dem Licht folgen", "Follow the light"), folge: "kommt", text: T("Du folgst ihm Schritt für Schritt, ohne den harten Boden aus den Augen zu lassen. Es führt dich ins Moor hinein, und dann ist es plötzlich da: kein Licht mehr, ein Wesen.", "You follow it step by step, never losing sight of the firm ground. It leads you into the bog and then suddenly it is there: no longer a light but a creature.") },
      { label: T("Auf dem Weg bleiben", "Stay on the path"), folge: "scheu", text: T("Du drehst dich um und gehst zurück. Hinter dir erlöschen die Flammen eine nach der anderen.", "You turn round and walk back. Behind you the flames go out one after another.") },
    ],
  },
  {
    id: "krampus", wesen: "krampus", art: "auftauchen", ort: "mountains", p: [23, 9], wann: "dezember", pause: 10 * 60_000, nurEreignis: true, icon: "🔔",
    name: T("Krampuslauf am Hang", "Krampus run on the slope"),
    beschreibung: T("Im Schnee liegen Spuren von Hufen, dazwischen Ruten und eine zerrissene Kette. Im Dezember ziehen in den Alpen die Krampusse durch die Täler, um den Nikolaus zu begleiten und ungezogene Kinder zu schrecken.", "Hoof prints lie in the snow, between them switches and a torn chain. In December, Krampus figures roam the Alpine valleys to accompany St Nicholas and frighten naughty children."),
    ausgelegt: T("Ketten rasseln, Glocken scheppern, dann taucht zwischen den Tannen ein zotteliger Schatten auf, die Rute in der Pranke.", "Chains rattle, bells clang, then a shaggy shadow appears among the firs, switch in its paw."),
    wege: [
      { label: T("Warten", "Wait"), folge: "kommt", text: T("Du bleibst stehen. Der Krampus kommt näher, mustert dich und deutet mit der Rute auf dich: Hast du dich benommen?", "You stand still. The Krampus comes closer, looks you over and points the switch at you: have you behaved?") },
    ],
  },
  {
    id: "perchta", wesen: "perchta", art: "auftauchen", ort: "mountains", p: [13, 9], wann: "rauhnaechte", pause: 10 * 60_000, nurEreignis: true, icon: "❄️",
    name: T("Rauhnacht im Wald", "Twelve nights in the wood"),
    beschreibung: T("Zwischen Weihnachten und dem sechsten Januar, den Rauhnächten, zieht Perchta durch die Alpen. Wer fleißig war, bekommt eine Münze im Schuh, wer faul war, hat sie zu fürchten.", "Between Christmas and the sixth of January, the Rauhnächte, Perchta roams the Alps. Whoever has been diligent finds a coin in a shoe, whoever has been lazy has cause to fear her."),
    ausgelegt: T("Der Schnee knirscht. Eine Frau in Weiß steht zwischen den Stämmen, auf dem Kopf ein Hauch von Raureif, in der Hand ein Spinnrocken.", "The snow crunches. A woman in white stands between the trunks, a breath of hoarfrost on her head and a distaff in her hand."),
    wege: [
      { label: T("Grüßen", "Greet her"), folge: "kommt", text: T("Du neigst den Kopf. Sie nickt, und der Schnee um sie glänzt, als hätte jemand Sterne hineingestreut.", "You bow your head. She nods, and the snow around her glitters as if somebody had scattered stars in it.") },
    ],
  },

  // Jagden: Das Wesen pirscht sich an (Abschnitt 5, jagd.ts)
  {
    id: "slenderman", wesen: "slender-man", art: "jagd", ort: "forest", wann: "nacht", anlauf: 25_000, schritt: 700, pause: 12 * 60_000, nurEreignis: true, icon: "🕴️",
    name: T("Der Große Schlanke", "The Tall Man"),
    beschreibung: T("Im Wald ist es nachts zu still. Wer lange genug zwischen den Stämmen läuft, bekommt das Gefühl, dass etwas Großes hinter ihm steht, wenn er sich umdreht. Der Slender Man wurde 2009 für einen Bildwettbewerb im Internet erfunden und ist seither die bekannteste Gruselfigur des Netzes.", "At night the forest is too quiet. Walk between the trunks long enough and you feel something tall standing behind you whenever you turn. The Slender Man was invented in 2009 for an image contest online and has since become the best-known horror figure of the internet."),
    ausgelegt: T("", ""),
    hinweis: {
      beginn: T("Irgendwo knackt ein Ast. Dann ist es wieder still, zu still.", "A branch snaps somewhere. Then it is quiet again, too quiet."),
      gesehen: T("Zwischen den Bäumen steht eine sehr große, sehr schmale Gestalt. Sie hat kein Gesicht und rührt sich nicht, solange du hinsiehst.", "Between the trees stands a very tall, very thin figure. It has no face and does not stir while you look at it."),
      verloren: T("Du hast ihn abgehängt. Irgendwo hinter dir wird es wieder still.", "You shook him off. Somewhere behind you it goes quiet again."),
      gefangen: T("Er steht plötzlich vor dir. Du hast zu lange gewartet: Das Duell beginnt mit zwei Handkarten weniger.", "He is suddenly in front of you. You waited too long: the duel starts with two fewer cards in hand."),
      gestellt: T("Du drehst dich um und gehst auf ihn zu. Er bleibt stehen. Du hast den ersten Zug.", "You turn round and walk up to him. He stands still. You make the first move."),
    },
  },
  {
    id: "wendigo-jagd", wesen: "wendigo", art: "jagd", ort: "dark_forest", wann: "nacht", anlauf: 30_000, schritt: 800, pause: 15 * 60_000, nurEreignis: true, icon: "🦌",
    name: T("Der Hunger im Winterwald", "The hunger in the winter wood"),
    beschreibung: T("Bei den Algonkin-Völkern warnt man vor dem Wendigo, einem Wintergeist, der nie satt wird. Die Geschichten stammen aus Wintern, in denen nur Teilen das Überleben sicherte. Der Wendigo steht für Gier, und wer teilt, hat ihn nicht zu fürchten.", "Algonquian peoples warn of the Wendigo, a winter spirit who is never full. The stories come from winters in which only sharing ensured survival. The Wendigo stands for greed, and whoever shares has nothing to fear from him."),
    ausgelegt: T("", ""),
    hinweis: {
      beginn: T("Der Wind trägt etwas heran, das nach Frost und Leere klingt.", "The wind carries something that sounds like frost and emptiness."),
      gesehen: T("Am Rand des Lichts steht eine hagere Gestalt, größer als jeder Mensch. Sie sieht aus, als hätte sie seit Wochen nichts gegessen.", "At the edge of the light stands a gaunt figure, taller than any person. It looks as if it had not eaten for weeks."),
      verloren: T("Der Schnee knirscht nicht mehr hinter dir. Er hat dich verloren.", "The snow no longer crunches behind you. He has lost you."),
      gefangen: T("Er steht vor dir und streckt die Hand aus. Du lässt vor Schreck Taler fallen. Dann stellt er dir eine Frage.", "He stands in front of you and reaches out his hand. In your fright you drop some thalers. Then he asks you a question."),
      gestellt: T("Du gehst ihm entgegen und teilst, was du hast. Er hält inne und fragt dich etwas.", "You walk towards him and share what you have. He pauses and asks you something."),
    },
  },
  {
    id: "minotaurus", wesen: "minotaur", art: "jagd", ort: "caves", anlauf: 25_000, schritt: 650, pause: 10 * 60_000, nurEreignis: true, icon: "🐂",
    name: T("Der Stier im Labyrinth", "The bull in the labyrinth"),
    beschreibung: T("In den verzweigten Gängen der Höhle hallt manchmal ein dumpfes Schnauben. Der Minotaurus lebte nach der griechischen Sage in einem Labyrinth auf Kreta, das der Baumeister Daidalos für König Minos gebaut hatte, bis Theseus ihn besiegte.", "In the branching tunnels of the cave a dull snorting sometimes echoes. According to Greek myth the Minotaur lived in a labyrinth on Crete that the builder Daedalus had made for King Minos, until Theseus defeated him."),
    ausgelegt: T("", ""),
    hinweis: {
      beginn: T("Aus den Gängen schnaubt es, und Steinchen rieseln von der Decke.", "Something snorts in the tunnels and pebbles trickle from the ceiling."),
      gesehen: T("Im Fackelschein zeichnen sich zwei Hörner ab. Der Stierkopf senkt sich und der Boden bebt.", "Two horns show in the torchlight. The bull's head lowers and the ground trembles."),
      verloren: T("Das Schnauben wird leiser, bis es sich in den Gängen verliert.", "The snorting grows fainter until it is lost in the tunnels."),
      gefangen: T("Du sitzt in einer Sackgasse, und der Minotaurus füllt den ganzen Gang. Das Duell beginnt mit zwei Handkarten weniger.", "You are in a dead end and the Minotaur fills the whole tunnel. The duel starts with two fewer cards in hand."),
      gestellt: T("Du bleibst stehen, Fackel hoch. Der Minotaurus scharrt, aber er greift dich nicht im Rücken an.", "You stop, torch held high. The Minotaur paws the ground, but he does not attack you from behind."),
    },
  },
  {
    id: "maedchen-in-rot", wesen: "girl-in-red", art: "jagd", ort: "mountains", wann: "daemmerung", anlauf: 25_000, schritt: 850, pause: 12 * 60_000, nurEreignis: true, icon: "🧒",
    name: T("Das Mädchen in Rot", "The girl in red"),
    beschreibung: T("Im Dakeng-Gebiet in Taiwan soll 1998 ein Wanderfilm eine Gestalt in roter Kinderkleidung gezeigt haben, die hinter der Gruppe herging. Das »Mädchen in Rot« ist eine moderne Spukgeschichte; manche halten sie für einen Berggeist, Skeptiker für eine Wanderin aus einer anderen Gruppe.", "In the Dakeng area of Taiwan a hiking video is said to have shown a figure in red children's clothes walking behind the group in 1998. The girl in red is a modern ghost story; some take her for a mountain spirit, sceptics for a hiker from another group."),
    ausgelegt: T("", ""),
    hinweis: {
      beginn: T("Im Abendlicht hörst du leise Schritte hinter dir, genau im Takt mit deinen.", "In the evening light you hear soft footsteps behind you, exactly in time with yours."),
      gesehen: T("Auf dem Pfad steht ein Kind in einem roten Mantel, den Rücken zu dir gekehrt. Es sieht sich nicht um.", "On the path stands a child in a red coat, its back to you. It does not look round."),
      verloren: T("Die Schritte hinter dir hören auf. Als du dich umdrehst, ist der Pfad leer.", "The footsteps behind you stop. When you turn round the path is empty."),
      gefangen: T("Das Kind steht plötzlich neben dir und sieht dich an. Du erschrickst und lässt Taler fallen.", "The child is suddenly beside you, looking at you. You start and drop some thalers."),
      gestellt: T("Du gehst auf das Kind zu. Es dreht sich um und sieht dich an, ohne Angst.", "You walk up to the child. It turns and looks at you without fear."),
    },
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

// ── Auftauchen ───────────────────────────────────────────────────────────────────────────────
/** Zeitfenster der Dämmerung (Anteil des Tages): Morgengrauen und Abend, jeweils gut eine Spielstunde */
const DAEMMERUNGEN: [number, number][] = [[TAG_AB - 0.07, TAG_AB + 0.07], [NACHT_AB - 0.12, NACHT_AB + 0.05]];

/** Passt die Zeit? (Kalender nach dem echten Datum: Krampus im Dezember, Perchta in den Rauhnächten vom 25. Dezember bis 6. Januar) */
export function wannPasst(wann: Wann | undefined, s: Stand, jetzt: number = Date.now()): boolean {
  if (!wann) return true;
  const d = new Date(jetzt), monat = d.getMonth(), tag = d.getDate();
  switch (wann) {
    case "daemmerung": { const f = phase(s, jetzt); return DAEMMERUNGEN.some(([a, b]) => f >= a && f < b); }
    case "nacht": return istNacht(s);
    case "vollmond": return istNacht(s) && nachtNummer(s) % 7 === 0;
    case "dezember": return monat === 11 && tag <= 24;
    case "rauhnaechte": return (monat === 11 && tag >= 25) || (monat === 0 && tag <= 6);
  }
}

export type AuftauchenGrund = "zeit" | "pause" | "da";
export type Auftauchen = { ok: false; grund: AuftauchenGrund } | { ok: true };
/** Zeigt sich das Wesen jetzt? `da`: Die einmalige Karte ist schon im Buch, es bleibt nur die Sichtung. */
export function auftauchenGeht(s: Stand, e: Ereignis, jetzt: number = Date.now()): Auftauchen {
  if (e.einmalig && (s.karten[e.wesen] === "getroffen" || s.karten[e.wesen] === "studiert")) return { ok: false, grund: "da" };
  if (!wannPasst(e.wann, s, jetzt)) return { ok: false, grund: "zeit" };
  const zuletzt = s.ereignisse?.[e.id];
  if (zuletzt !== undefined && e.pause && jetzt - zuletzt < e.pause) return { ok: false, grund: "pause" };
  return { ok: true };
}
export type WegFolge = { stand: Stand; folge: Weg["folge"]; verlust?: number };
/** Einen Weg gehen: Der Gegenstand ist verbraucht, bei `verlust` fehlen Taler; die Pause beginnt in jedem Fall. */
export function wegGehen(s: Stand, e: Ereignis, w: Weg, jetzt: number = Date.now()): WegFolge | null {
  if (w.braucht && !s.tasche.includes(w.braucht)) return null;
  const tasche = [...s.tasche];
  if (w.braucht) tasche.splice(tasche.indexOf(w.braucht), 1);
  const verlust = w.folge === "verlust" ? Math.min(s.taler ?? 0, w.verlust ?? 20) : 0;
  return { stand: { ...s, tasche, taler: (s.taler ?? 0) - verlust, ereignisse: { ...s.ereignisse, [e.id]: jetzt } }, folge: w.folge, verlust };
}
