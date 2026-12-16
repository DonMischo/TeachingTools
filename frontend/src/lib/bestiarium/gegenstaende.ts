/**
 * Gegenstände des Bestiariums: Gaben für Wesen (die 18 aus den Bitten), Fundstücke zum Handeln und Ausrüstung.
 * Jeder Gegenstand hat eine Seltenheit (gewöhnlich bis legendär) und einen Wert in Talern.
 * Ausrüstung wirkt im Kartenduell »Drei Orte«: Sie zählt an einem bestimmten Ort dauerhaft zur eigenen Summe,
 * sobald dort eine eigene Karte liegt (ein leerer Ort lässt sich mit Ausrüstung allein nicht gewinnen).
 */
import { GEGENSTAENDE, type Text } from "./daten";
import { gebietStufe, stufeVon } from "./stufen";
import type { OrtArt } from "./duell";
import type { WahlBonus } from "./ortwahl";
import type { Stand } from "./stand";
import { DORFLEUTE, erreichbar, streue, zufallAus, type Punkt, type RegionKarte, platzKarte } from "./welt";

export type Seltenheit = "gewoehnlich" | "ungewoehnlich" | "magisch" | "episch" | "legendaer";
export const SELTENHEITEN: Seltenheit[] = ["gewoehnlich", "ungewoehnlich", "magisch", "episch", "legendaer"];
export const SELTENHEIT: Record<Seltenheit, { name: Text; farbe: string; glanz: boolean }> = {
  gewoehnlich: { name: { de: "Gewöhnlich", en: "Common" }, farbe: "#9ca3af", glanz: false },
  ungewoehnlich: { name: { de: "Ungewöhnlich", en: "Uncommon" }, farbe: "#22c55e", glanz: false },
  magisch: { name: { de: "Magisch", en: "Magical" }, farbe: "#3b82f6", glanz: true },
  episch: { name: { de: "Episch", en: "Epic" }, farbe: "#a855f7", glanz: true },
  legendaer: { name: { de: "Legendär", en: "Legendary" }, farbe: "#f59e0b", glanz: true },
};

/** reise: Reisebedarf (Fackel, Bettrolle, Moorschuhe …), braucht man draußen und für den Weg in höhere Gebiete (zugang.ts) */
export type DingArt = "gabe" | "ware" | "ausruestung" | "material" | "koeder" | "reise";
export interface Ding {
  /** Gibt es nur einmal: nicht verkäuflich, das Rezept lässt sich nur einmal fertigen */
  einmalig?: boolean;
  name: Text; icon: string; seltenheit: Seltenheit; art: DingArt;
  /** Wert in Talern: Kaufpreis beim Händler; verkauft bringt es die Hälfte */
  preis: number;
  text?: Text;
  /** Ausrüstung: so viel zählt sie an diesem Ort des Duells dazu (»alle« = an jedem Ort) */
  bonus?: { ort: OrtArt | "alle"; wert: number };
  /** Ausrüstung: erhöht die Stärke für die Ortswahl vor dem Duell (Prozent) oder schenkt ganze Wahlen (ortwahl.ts) */
  wahl?: WahlBonus;
}

const PREIS_GABE: Record<string, number> = { brei: 4, milch: 4, brot: 3, honig: 6, apfel: 2, kraeuter: 5, kerze: 4, laterne: 8, werkzeug: 9, wolle: 4, korn: 5, blume: 2, glocke: 7, schluessel: 8, muenze: 6, ei: 2, fisch: 4, holz: 3 };
const GABEN: Record<string, Ding> = Object.fromEntries(Object.entries(GEGENSTAENDE).map(([id, g]) => [id, {
  ...g, seltenheit: "gewoehnlich" as Seltenheit, art: "gabe" as DingArt, preis: PREIS_GABE[id] ?? 4,
  text: { de: "Eine Gabe: Manches Wesen bittet darum.", en: "A gift: some creature will ask for it." },
}]));

const ware = (icon: string, de: string, en: string, seltenheit: Seltenheit, preis: number, tde: string, ten: string): Ding =>
  ({ icon, name: { de, en }, seltenheit, art: "ware", preis, text: { de: tde, en: ten } });
const ruest = (icon: string, de: string, en: string, seltenheit: Seltenheit, preis: number, ort: OrtArt | "alle", wert: number): Ding =>
  ({ icon, name: { de, en }, seltenheit, art: "ausruestung", preis, bonus: { ort, wert } });

/**
 * Material zum Schmieden. Die gewöhnlichen Stoffe (Eisen, Leder, Holz) verkauft der Hausierer; alles Seltene liegt nur in
 * Verliesen, in den Spaß-Verliesen und als Preis in der Arena.
 */
const MATERIALIEN: Record<string, Ding> = {
  eisenbarren: ware("🔩", "Eisenbarren", "Iron ingot", "gewoehnlich", 8, "Roh, schwer, ehrlich. In jeder Schmiede liegt davon ein Stapel.", "Raw, heavy, honest. Every smithy has a stack of these."),
  lederstreifen: ware("🟫", "Lederstreifen", "Leather strips", "gewoehnlich", 5, "Gegerbt und zugeschnitten: für Griffe, Riemen und Sohlen.", "Tanned and cut: for grips, straps and soles."),
  hartholz: ware("🪵", "Hartholz", "Hardwood", "gewoehnlich", 4, "Eiche und Esche, gut abgelagert. Schäfte und Stäbe entstehen daraus.", "Oak and ash, well seasoned. Shafts and staffs are made from it."),
  silbererz: ware("🥈", "Silbererz", "Silver ore", "ungewoehnlich", 18, "Aus tiefen Gängen: Es glänzt schon vor dem Schmelzen.", "From deep tunnels: it shines even before smelting."),
  mondsilber: ware("💠", "Mondsilber", "Moon silver", "magisch", 60, "Ein Metall, das nur im Dunkeln wächst. Es leuchtet bläulich und bleibt immer kühl.", "A metal that only grows in the dark. It glows blue and always stays cool."),
  schattenseide: ware("🕸️", "Schattenseide", "Shadow silk", "magisch", 56, "Gesponnen von etwas, das man lieber nicht sieht. Sie schluckt jedes Geräusch.", "Spun by something you would rather not see. It swallows every sound."),
  drachenschuppe: ware("🐉", "Drachenschuppe", "Dragon scale", "episch", 150, "Handtellergroß und härter als Stahl. Noch warm, wenn man sie findet.", "Palm-sized and harder than steel. Still warm when you find it."),
  runenglas: ware("🔮", "Runenglas", "Rune glass", "episch", 140, "Glas aus Blitzschlag und Sand, von innen mit Zeichen beschrieben.", "Glass from lightning and sand, written with signs from the inside."),
  sternenkern: ware("🌌", "Sternenkern", "Star core", "legendaer", 450, "Das Herz eines Sterns, der vor langer Zeit fiel. Daraus schmiedet man nur einmal.", "The heart of a star that fell long ago. You only forge with it once."),
};
for (const m of Object.values(MATERIALIEN)) m.art = "material";

/**
 * Köder: Der Fallensteller der Hauptstadt macht sie aus Fundstücken und Gaben. Man legt sie an einem Lockplatz aus (ereignisse.ts);
 * wer kommt, hängt vom Köder ab. Ein Köder ist nach dem Auslegen verbraucht.
 */
const KOEDER_DINGE: Record<string, Ding> = {
  koeder_samt: ware("🌹", "Samtköder", "Velvet lure", "magisch", 120, "Duftet nach Rosen und dunklem Wein. Wer ihn riecht, wird nachts unruhig.", "Smells of roses and dark wine. Whoever smells it grows restless at night."),
  koeder_silber: ware("🎻", "Silberzungen-Köder", "Silver-tongue lure", "magisch", 120, "Klingt, als flüstere jemand dein Lieblingslied. Nur etwas für die Nacht.", "Sounds as if someone were whispering your favourite song. Strictly for the night."),
  bettrolle: ware("🏕️", "Bettrolle", "Bedroll", "ungewoehnlich", 40, "Eine Rolle aus Wolle und Leder: Draußen im Freien ausgerollt, schläfst du bis zum Morgen oder bis zur Nacht.", "A roll of wool and leather: unrolled in the wild, you sleep until morning or until night."),
  fackel: { ...ware("🔥", "Fackel", "Torch", "ungewoehnlich", 30, "Eine Fackel aus Holz, Wolle und Harz. Nachts leuchtet sie rund um dich: Du siehst weiter und Wesen, die das Dunkel lieben, sehen dich zuerst nicht mehr. Man baut sie nur einmal.", "A torch of wood, wool and resin. At night it lights the area around you. You only make it once."), einmalig: true },
  koeder_zucker: ware("🍬", "Zuckerköder", "Sugar lure", "ungewoehnlich", 25, "Klebrig, süß und unwiderstehlich für alles Kleine mit Hörnern.", "Sticky, sweet and irresistible to anything small with horns."),
  koeder_klapper: ware("🔔", "Klapperköder", "Rattle lure", "ungewoehnlich", 30, "Scheppert und klappert. Geister hassen Lärm so sehr, dass sie kommen, um ihn abzustellen.", "Clatters and jingles. Ghosts hate noise so much that they come to stop it."),
  // Köder für die Lockplätze der Regionen (Abschnitt 6)
  koeder_sack: ware("🎒", "Sack und Laterne", "Sack and lantern", "ungewoehnlich", 30, "Ein Wollsack und eine Laterne: So geht in der Pfalz die Elwetritsche-Jagd. Nur etwas für die Nacht.", "A woollen sack and a lantern: that is how the Elwetritsche hunt goes in the Palatinate. Strictly for the night."),
  koeder_rahm: ware("🥛", "Schale Rahm", "Bowl of cream", "ungewoehnlich", 20, "Eine Schale frischer Rahm für die Hausgeister Schottlands: Wer sie pflegt, dem hilft der Brownie nachts im Haus.", "A bowl of fresh cream for Scotland's house spirits: whoever looks after them gets the brownie's help at night."),
  koeder_gruetze: ware("🥣", "Grütze mit Butter", "Porridge with butter", "ungewoehnlich", 20, "Ein Napf Grütze mit einem Klecks Butter obenauf: Das stellt man in Skandinavien dem Tomte hin.", "A bowl of porridge with a pat of butter on top: that is what people in Scandinavia leave out for the tomte."),
  koeder_brotsalz: ware("🍞", "Brot und Salz", "Bread and salt", "ungewoehnlich", 20, "Brot und Salz gehören in slawischen Ländern zur Gastfreundschaft, auch für den Hausgeist Domovoi.", "Bread and salt are part of hospitality in Slavic lands, also for the house spirit Domovoi."),
  koeder_rueben: ware("🥕", "Korb Rüben", "Basket of turnips", "ungewoehnlich", 20, "Ein Korb voller Rüben: Der Berggeist Rübezahl soll Rüben gezählt haben, bis er sich verzählte.", "A basket full of turnips: the mountain spirit Rübezahl is said to have counted turnips until he lost count."),
  koeder_hangsack: ware("🧺", "Sack am Hang", "Sack on the slope", "ungewoehnlich", 30, "Ein Sack mit Seil: So lauern Neulinge dem Dahu am Berghang auf, während die anderen ihn treiben.", "A sack with a rope: that is how newcomers lie in wait for the dahu on the mountain slope while the others drive it."),
  koeder_gurke: ware("🥒", "Gurke", "Cucumber", "ungewoehnlich", 20, "In Japan gelten Gurken als Lieblingsspeise des Kappa. Er ist höflich und verbeugt sich, wenn man sich vor ihm verbeugt.", "In Japan cucumbers are said to be the kappa's favourite food. He is polite and bows back if you bow to him."),
  koeder_schuh: ware("👞", "Alter Schuh", "Old shoe", "ungewoehnlich", 25, "Ein abgetragener Schuh, genau richtig für den irischen Leprechaun: Er ist Schuhmacher.", "A worn shoe, just right for the Irish leprechaun: he is a cobbler."),
  koeder_ziege: ware("🐐", "Ziegenköder am Strick", "Goat lure on a rope", "magisch", 40, "Wolle, Milch und ein Strick duften wie eine Ziege. Seit 1995 erzählt man in Amerika vom Chupacabra, dem »Ziegensauger«.", "Wool, milk and a rope smell like a goat. Since 1995 people in the Americas have told of the chupacabra, the “goat sucker”."),
  koeder_alraune: ware("🐕", "Strick und Hundekuchen", "Rope and dog biscuit", "ungewoehnlich", 25, "Der Hund zieht die Alraune am Strick aus dem Boden, ohne dass man ihren Schrei hört, sagt der alte Brauch.", "The dog pulls the mandrake out of the ground on the rope without anyone hearing its scream, says the old custom."),
  koeder_spiegel: ware("🪞", "Spiegelschild", "Mirror shield", "magisch", 60, "Ein blank polierter Schild: Perseus sah Medusa nur im Spiegelbild an und blieb so aus Fleisch und Blut.", "A highly polished shield: Perseus looked at Medusa only in its reflection and so stayed flesh and blood."),
  zaumzeug: ware("🐴", "Zaumzeug", "Bridle", "ungewoehnlich", 30, "Mit Eisen am Gebiss und Leder am Kopf. Wer ein Wasserpferd zäumt, hat es in der Hand, solange er festhält.", "Iron at the bit and leather at the head. Whoever bridles a water horse holds it for as long as he keeps hold."),
  ohrenwachs: ware("🕯️", "Ohrenwachs", "Ear wax", "ungewoehnlich", 15, "Weiches Wachs für die Ohren. Odysseus verstopfte damit seinen Ruderern die Ohren, als sie an den Sirenen vorbeifuhren.", "Soft wax for the ears. Odysseus stopped his rowers' ears with it when they sailed past the sirens."),
};
for (const d of Object.values(KOEDER_DINGE)) d.art = "koeder";

/**
 * Reisebedarf: Damit kommt man in die höheren Gebiete und Kulturdörfer (zugang.ts). Die Ausrüstung macht der Fallensteller;
 * Skizzen, Zeichen und Briefe geben Leute aus den Nachbargebieten weiter. Jedes Stück gibt es nur einmal, und es bleibt.
 */
const REISE_DINGE: Record<string, Ding> = {
  moorschuhe: { ...ware("👢", "Moorschuhe", "Bog shoes", "ungewoehnlich", 45, "Breite Sohlen aus Erlenholz, mit Leder geschnürt und mit Wolle gefüttert. Damit trägt dich auch schwankender Boden: Ohne sie kommst du nicht ins Moor.", "Wide alder soles, laced with leather and lined with wool. They carry you even on swaying ground: without them you cannot enter the moor."), einmalig: true },
  bergausruestung: { ...ware("🧗", "Bergausrüstung", "Climbing gear", "ungewoehnlich", 70, "Ein Hanfseil, Steigeisen und ein Eispickel. Ohne sie kommst du den vereisten Pfad ins Gebirge nicht hinauf.", "A hemp rope, crampons and an ice axe. Without them you cannot climb the icy path into the mountains."), einmalig: true },
  hainskizze: { ...ware("📜", "Skizze des Hainwegs", "Sketch of the grove path", "magisch", 20, "Einsiedler Anselm hat dir den alten Weg durch den Nebel aufgezeichnet. Damit findest du in den Mythischen Wald.", "Anselm the hermit drew the old path through the mist for you. With it you will find your way into the Mythic Forest."), einmalig: true },
  // Kulturdörfer der höheren Stufen
  sonnenhut: { ...ware("👒", "Sonnenhut", "Sun hat", "ungewoehnlich", 30, "Breit geflochten aus Binsen und Stroh, mit einem Band aus Wolle. Damit hältst du die Mittagssonne der Savanne aus.", "Broadly woven from rushes and straw, with a woollen band. With it you can bear the midday sun of the savanna."), einmalig: true },
  wasserschlauch: { ...ware("💧", "Wasserschlauch", "Water skin", "ungewoehnlich", 50, "Ein Schlauch aus Leder, die Nähte mit Birkenpech gedichtet und mit Wolle umwickelt, damit das Wasser kühl bleibt. Ohne ihn kommst du nicht durch die Wüste zur Oase.", "A leather skin, its seams sealed with birch tar and wrapped in wool to keep the water cool. Without it you cannot cross the desert to the oasis."), einmalig: true },
  oelpapierschirm: { ...ware("☂️", "Ölpapierschirm", "Oil-paper umbrella", "ungewoehnlich", 40, "Ein Schirm aus Holzstäben und geöltem Papier aus Maulbeerbast. Damit kommst du trocken durch den Monsun zum Dorf am Reisfeld.", "An umbrella of wooden ribs and oiled mulberry paper. With it you stay dry through the monsoon on the way to the rice-field village."), einmalig: true },
  faehrtenzeichen: { ...ware("🐾", "Fährtenzeichen", "Trail signs", "magisch", 20, "Jäger Konrad hat dir gezeigt, wie die Fährtenleser ihre Zeichen setzen: geritzte Steine und geknickte Halme. Damit findest du durch das Gras der Weiten Länder.", "Konrad the hunter showed you how the trackers leave their signs: scratched stones and bent grass. With them you find your way through the grass of the Wide Lands."), einmalig: true },
  empfehlungsschreiben: { ...ware("📨", "Empfehlungsschreiben", "Letter of introduction", "magisch", 20, "Ein paar Zeilen von Schreinwächter Daichi mit dem Siegel des Schreins. Der Fährmann am Gelben Fluss setzt dich damit über.", "A few lines from Daichi the shrine guardian, sealed by the shrine. With it the ferryman on the Yellow River takes you across."), einmalig: true },
  totenkerzen: { ...ware("🕯️", "Totenkerzen", "Candles of the dead", "magisch", 60, "Sieben schwarze Kerzen aus Grabwachs. Im Ritualkreis auf dem Friedhof entzündet, öffnen sie den Weg in die Unterwelt und wieder hinaus.", "Seven black candles of grave wax. Lit in the ritual circle on the graveyard, they open the way into the underworld and back out."), einmalig: true },
  wuestenschleier: { ...ware("🧕", "Wüstenschleier", "Desert veil", "ungewoehnlich", 40, "Ein langer Schleier aus Kamelhaar und Wolle, um Kopf und Gesicht gewickelt. Die Tuareg tragen so einen (Tagelmust), der Sand und Sonne abhält.", "A long veil of camel hair and wool wound round head and face. The Tuareg wear one (tagelmust) to keep out sand and sun."), einmalig: true },
  boot: { ...ware("⛵", "Boot", "Boat", "ungewoehnlich", 60, "Ein kleines Boot aus Planken, mit Teer gedichtet und mit einem Segel aus Wolle. Ohne so ein Boot kommst du nicht über das offene Wasser zu den Inseln.", "A small boat of planks, caulked with tar and fitted with a woollen sail. Without a boat like this you cannot cross the open water to the islands."), einmalig: true },
  machete: { ...ware("🔪", "Machete", "Machete", "ungewoehnlich", 45, "Eine breite Klinge mit kurzem Holzgriff. Im Dschungel kappt man damit Ranken und Gestrüpp, anders gibt es dort keinen Weg.", "A broad blade with a short wooden handle. In the jungle you cut vines and undergrowth with it, since there is no path otherwise."), einmalig: true },
  pelzmantel: { ...ware("🧥", "Pelzmantel", "Fur coat", "ungewoehnlich", 70, "Ein langer Mantel aus Wolfspelz, innen mit Wolle gefüttert. Die Jäger des Nordens tragen ihn, wenn der Atem am Kragen gefriert.", "A long coat of wolf fur, lined with wool. The hunters of the north wear it when their breath freezes on the collar."), einmalig: true },
  federschwingen: { ...ware("🪽", "Federschwingen", "Feathered wings", "magisch", 80, "Zwei Schwingen aus Leder und Greifenfedern, die man sich auf den Rücken bindet. Sie tragen niemanden hoch, aber sie lassen dich auf den Wolken stehen.", "Two wings of leather and griffin feathers that you strap to your back. They do not lift anyone up, but they let you stand on the clouds."), einmalig: true },
  pilgerkarte: { ...ware("🛕", "Pilgerkarte", "Pilgrim's map", "magisch", 20, "Höhlenforscherin Runa hat dir die Abzweigungen des alten Pilgerwegs aufgezeichnet. Damit findest du durch die Gänge hinauf zum Tempeldorf.", "Runa the cave explorer drew the turnings of the old pilgrim path for you. With it you find your way through the tunnels up to the temple village."), einmalig: true },
};
/**
 * Besondere Stoffe für den Reisebedarf: Jeder steckt in genau einem Rezept des Fallenstellers, und es gibt ihn nur an einer Stelle in
 * einem leichteren Gebiet (als Lohn eines bestimmten Trainers oder in den Verliesen einer Region, zugang.ts REISE_STOFFE). Kein Händler
 * führt sie, und verkaufen lassen sie sich nicht.
 */
const REISE_STOFFE_DINGE: Record<string, Ding> = {
  erlenholz: { ...ware("🌳", "Erlenholz", "Alder wood", "ungewoehnlich", 20, "Erlenholz fault unter Wasser nicht, es wird dort sogar härter. Ein Teil von Venedig steht auf Pfählen aus Erle.", "Alder does not rot under water; it even grows harder there. Part of Venice stands on alder piles."), einmalig: true },
  kiefernharz: { ...ware("🌲", "Kiefernharz", "Pine resin", "ungewoehnlich", 20, "Klebrig und duftend. Harz brennt hell und lange: Früher tauchte man Fackeln und Kienspäne hinein.", "Sticky and fragrant. Resin burns brightly and for a long time: torches and pine splints used to be dipped in it."), einmalig: true },
  hanfseil: { ...ware("🪢", "Hanfseil", "Hemp rope", "ungewoehnlich", 25, "Aus Hanffasern gedreht, zäh und reißfest. Jahrhundertelang hielt Hanf auch die Segel der großen Schiffe.", "Twisted from hemp fibre, tough and strong. For centuries hemp also held the sails of the great ships."), einmalig: true },
  binsen: { ...ware("🎋", "Binsenbündel", "Bundle of rushes", "ungewoehnlich", 15, "Binsen wachsen, wo es immer feucht ist. Seit der Steinzeit flicht man aus ihnen Matten, Körbe und Hüte.", "Rushes grow where it is always damp. Since the Stone Age people have woven mats, baskets and hats from them."), einmalig: true },
  birkenpech: { ...ware("🫕", "Birkenpech", "Birch tar", "ungewoehnlich", 25, "Aus Birkenrinde gekocht: der älteste Klebstoff der Menschen. Schon Ötzi befestigte damit seine Pfeilspitzen. Es macht auch Nähte wasserdicht.", "Boiled from birch bark: the oldest glue people ever made. Ötzi fixed his arrowheads with it. It also makes seams watertight."), einmalig: true },
  grabwachs: { ...ware("🫙", "Grabwachs", "Grave wax", "magisch", 30, "Leichenwachs (Adipocire) bildet sich, wo Körper lange im Nassen und ohne Luft liegen. Hier ist es nur das gelbliche Wachs aus der tiefsten Kammer der Bergverliese: In alten Sagen zog man daraus Kerzen, die Tote sehen.", "Grave wax (adipocere) forms where bodies lie long in damp, airless places. This is only the yellowish wax from the deepest chamber of the mountain dungeons: old tales say candles drawn from it are seen by the dead."), einmalig: true },
  kamelhaar: { ...ware("🐪", "Kamelhaar", "Camel hair", "ungewoehnlich", 20, "Das Winterfell der Kamele fällt büschelweise aus und lässt sich zu festem, leichtem Garn spinnen. Nomaden weben daraus Zelte, Decken und Kleider.", "Camels shed their winter coat in tufts, and it can be spun into strong, light yarn. Nomads weave tents, blankets and clothes from it."), einmalig: true },
  teer: { ...ware("🛢️", "Teer", "Tar", "ungewoehnlich", 25, "Aus Kiefernholz und Torf gebrannt: schwarz, zäh und wasserdicht. Seit Jahrtausenden dichtet man damit Schiffsplanken ab.", "Burnt from pine wood and peat: black, sticky and waterproof. For thousands of years it has sealed ship planks."), einmalig: true },
  klingenstahl: { ...ware("🔩", "Klingenstahl", "Blade steel", "ungewoehnlich", 30, "Ein Stab aus gehärtetem Stahl, genau richtig für eine Klinge. Gewöhnliches Eisen wird im feuchten Dschungel in wenigen Wochen mürbe.", "A bar of hardened steel, just right for a blade. Ordinary iron turns brittle in the damp jungle within weeks."), einmalig: true },
  wolfspelz: { ...ware("🐺", "Wolfspelz", "Wolf pelt", "ungewoehnlich", 30, "Dicht, doppelt und fast wasserdicht: Das Fell des Wolfes hält die Kälte besser ab als jedes Schaf. Die Haare gefrieren nicht zusammen.", "Dense, double-layered and almost waterproof: a wolf's fur keeps the cold out better than any sheep's. The hairs do not freeze together."), einmalig: true },
  greifenfeder: { ...ware("🪶", "Greifenfeder", "Griffin feather", "magisch", 40, "Eine lange, goldbraune Feder, so leicht, dass sie in der Luft stehen bleibt. Der Sage nach fällt sie nur dort, wo ein Greif über den Mythischen Wald fliegt.", "A long golden-brown feather, so light it hangs in the air. Legend says it falls only where a griffin flies over the mythic forest."), einmalig: true },
  maulbeerbast: { ...ware("🍃", "Maulbeerbast", "Mulberry bark", "ungewoehnlich", 20, "Die innere Rinde des Papiermaulbeerbaums (Kōzo). In Japan schöpft man daraus Washi, ein zähes Papier, das geölt sogar Regen abhält.", "The inner bark of the paper mulberry (kōzo). In Japan it is made into washi, a tough paper that keeps out even rain once oiled."), einmalig: true },
};
for (const d of Object.values(REISE_STOFFE_DINGE)) d.art = "material";

// Fackel und Bettrolle gehören auch zum Reisebedarf (Rezepte beim Fallensteller wie bisher)
KOEDER_DINGE.fackel.art = KOEDER_DINGE.bettrolle.art = "reise";
for (const d of Object.values(REISE_DINGE)) d.art = "reise";

/** Fundstücke: liegen in der Welt, Händler zahlen gut dafür */
const WAREN: Record<string, Ding> = {
  kiesel: ware("🪨", "Glatter Flusskiesel", "Smooth river pebble", "gewoehnlich", 3, "Liegt gut in der Hand. Kinder sammeln so etwas.", "Sits well in the hand. Children collect these."),
  feder: ware("🪶", "Bunte Feder", "Bright feather", "gewoehnlich", 4, "Von welchem Vogel sie stammt, weiß niemand so genau.", "Nobody quite knows which bird it came from."),
  bernstein: ware("🟠", "Bernstein", "Amber", "ungewoehnlich", 14, "Versteinertes Harz. Mit etwas Glück steckt ein Insekt darin.", "Fossil resin. With luck there is an insect inside."),
  kleeblatt: ware("🍀", "Vierblättriges Kleeblatt", "Four-leaf clover", "ungewoehnlich", 12, "Gilt in vielen Ländern als Glücksbringer.", "A lucky charm in many countries."),
  silberring: ware("💍", "Silberring", "Silver ring", "ungewoehnlich", 18, "Schlicht, aber echt. Wer ihn wohl verloren hat?", "Plain but real. Who might have lost it?"),
  bergkristall: ware("💎", "Bergkristall", "Rock crystal", "magisch", 38, "Klar wie Wasser. Früher hielt man ihn für Eis, das nie mehr taut.", "Clear as water. People once thought it was ice that would never thaw."),
  perle: ware("⚪", "Flussperle", "River pearl", "magisch", 44, "Eine Muschel hat Jahre daran gearbeitet.", "A mussel worked on it for years."),
  mondstein: ware("🌙", "Mondstein", "Moonstone", "magisch", 50, "Schimmert, als wäre etwas Mondlicht darin gefangen.", "Shimmers as if a little moonlight were caught inside."),
  runenstein: ware("🗿", "Runenstein", "Rune stone", "episch", 120, "Uralte Zeichen. Gelehrte würden viel dafür geben.", "Ancient signs. Scholars would give a lot for it."),
  sternsplitter: ware("🌠", "Sternsplitter", "Star splinter", "episch", 140, "Ein Stück Meteorit: Eisen, das vom Himmel fiel.", "A piece of meteorite: iron that fell from the sky."),
  phoenixfeder: ware("🔥", "Phönixfeder", "Phoenix feather", "legendaer", 400, "Sie wird nie kalt. In vielen Sagen steht der Phönix für den Neuanfang.", "It never goes cold. In many tales the phoenix stands for a new beginning."),
};

/** Ausrüstung: je Ort des Duells eine in drei Stufen, dazu ein legendäres Stück */
const AUSRUESTUNG: Record<string, Ding> = {
  lederhandschuhe: ruest("🧤", "Lederhandschuhe", "Leather gloves", "ungewoehnlich", 120, "arena", 1),
  rundschild: ruest("🛡️", "Rundschild", "Round shield", "magisch", 450, "arena", 2),
  drachenschild: ruest("🐲", "Drachenschild", "Dragon shield", "episch", 1800, "arena", 3),
  zauberkreide: ruest("🖍️", "Zauberkreide", "Spell chalk", "ungewoehnlich", 120, "kreis", 1),
  zauberstab: ruest("🪄", "Zauberstab", "Wand", "magisch", 450, "kreis", 2),
  sternenstab: ruest("🌟", "Sternenstab", "Star staff", "episch", 1800, "kreis", 3),
  raetselbuch: ruest("📓", "Rätselbüchlein", "Riddle booklet", "ungewoehnlich", 120, "stein", 1),
  eulenbrille: ruest("👓", "Eulenbrille", "Owl glasses", "magisch", 450, "stein", 2),
  denkerkrone: ruest("👑", "Krone der Denkerin", "Thinker's crown", "episch", 1800, "stein", 3),
  // Je Platz noch ein einfaches Stück: Jeder Platz hat so vier Gegenstände um seinen Wert
  knueppel: ruest("🏏", "Knotenstock", "Knotted club", "ungewoehnlich", 120, "arena", 1),
  runenring: ruest("💍", "Runenring", "Rune ring", "ungewoehnlich", 120, "kreis", 1),
  lupe: ruest("🔍", "Gelehrtenlupe", "Scholar's lens", "ungewoehnlich", 120, "stein", 1),
  wanderstab: ruest("🦯", "Wanderstab", "Walking staff", "ungewoehnlich", 120, "pfad", 1),
  waage: ruest("⚖️", "Kaufmannswaage", "Merchant's scales", "ungewoehnlich", 120, "markt", 1),
  filzschuhe: ruest("🥿", "Filzschuhe", "Felt shoes", "ungewoehnlich", 120, "pfad", 1),
  nebelumhang: ruest("🧥", "Nebelumhang", "Mist cloak", "magisch", 450, "pfad", 2),
  schattenmantel: ruest("🦇", "Schattenmantel", "Shadow mantle", "episch", 1800, "pfad", 3),
  marktgloeckchen: ruest("🛎️", "Marktglöckchen", "Market bell", "ungewoehnlich", 120, "markt", 1),
  silberfloete: ruest("🎶", "Silberflöte", "Silver flute", "magisch", 450, "markt", 2),
  goldlaute: ruest("🪕", "Goldene Laute", "Golden lute", "episch", 1800, "markt", 3),
  lesezeichen: ruest("🔖", "Lexis Lesezeichen", "Lexi's bookmark", "legendaer", 6000, "alle", 1),
  // Einfache Ausrüstung für den Anfang (+1, billig): Der Hausierer führt sie
  holzschild: ruest("🛡️", "Holzschild", "Wooden shield", "gewoehnlich", 30, "arena", 1),
  haselstecken: ruest("🌿", "Haselstecken", "Hazel switch", "gewoehnlich", 30, "kreis", 1),
  wachstafel: ruest("📝", "Wachstafel", "Wax tablet", "gewoehnlich", 30, "stein", 1),
  holzschuhe: ruest("🩴", "Holzschuhe", "Clogs", "gewoehnlich", 30, "pfad", 1),
  stoffbeutel: ruest("👝", "Stoffbeutel", "Cloth pouch", "gewoehnlich", 30, "markt", 1),
};

/** Geschmiedete Ausrüstung: Nur die Schmiede macht sie, aus Material (und für die starken Stücke aus dem schwächeren Vorgänger) */
const GESCHMIEDET: Record<string, Ding> = {
  stahlhandschuhe: ruest("🥊", "Stahlhandschuhe", "Steel gauntlets", "magisch", 120, "arena", 2),
  schuppenhandschuhe: ruest("🐉", "Schuppenhandschuhe", "Scale gauntlets", "episch", 400, "arena", 3),
  silberstab: ruest("🪄", "Silberstab", "Silver wand", "magisch", 120, "kreis", 2),
  runenglasstab: ruest("🔮", "Runenglasstab", "Rune glass staff", "episch", 400, "kreis", 3),
  gelehrtenhaube: ruest("🎓", "Gelehrtenhaube", "Scholar's cap", "magisch", 120, "stein", 2),
  mondsilberreif: ruest("💠", "Mondsilberreif", "Moon silver circlet", "episch", 400, "stein", 3),
  stahlstiefel: ruest("🥾", "Stahlkappenstiefel", "Steel-toe boots", "magisch", 120, "pfad", 2),
  schattenstiefel: ruest("🥷", "Schattenstiefel", "Shadow boots", "episch", 400, "pfad", 3),
  silberbeutel: ruest("👛", "Silberbeutel", "Silver purse", "magisch", 120, "markt", 2),
  mondsilberbeutel: ruest("💰", "Mondsilberbörse", "Moon silver purse", "episch", 400, "markt", 3),
  sternenamulett: ruest("💫", "Sternenamulett", "Star amulet", "legendaer", 1500, "alle", 1),
};

/** Was die Schmiede aus Zutaten macht (Zutaten sind Gegenstände der Tasche, auch der Vorgänger) */
export interface Rezept { id: string; ergebnis: string; zutaten: Record<string, number>; taler: number; /** nur einmal fertigbar */ einmalig?: boolean }
const rezept = (ergebnis: string, taler: number, zutaten: Record<string, number>): Rezept => ({ id: ergebnis, ergebnis, taler, zutaten });
export const REZEPTE: Rezept[] = [
  // magisch (+2): gewöhnliches Material in größeren Mengen, dazu Silbererz aus den Verliesen (ein Verlies gibt eins bis zwei Stücke)
  rezept("stahlhandschuhe", 80, { eisenbarren: 5, lederstreifen: 3, silbererz: 2 }),
  rezept("silberstab", 80, { hartholz: 5, eisenbarren: 2, silbererz: 2 }),
  rezept("gelehrtenhaube", 80, { lederstreifen: 5, hartholz: 2, silbererz: 2 }),
  rezept("stahlstiefel", 80, { eisenbarren: 4, lederstreifen: 4, silbererz: 2 }),
  rezept("silberbeutel", 80, { lederstreifen: 6, eisenbarren: 2, silbererz: 2 }),
  // episch (+3): drei magische Stücke derselben Art und ein besonderer Stoff aus den tieferen Verliesen
  rezept("schuppenhandschuhe", 250, { stahlhandschuhe: 3, drachenschuppe: 1 }),
  rezept("runenglasstab", 250, { silberstab: 3, runenglas: 1 }),
  rezept("mondsilberreif", 250, { gelehrtenhaube: 3, mondsilber: 1 }),
  rezept("schattenstiefel", 250, { stahlstiefel: 3, schattenseide: 1 }),
  rezept("mondsilberbeutel", 250, { silberbeutel: 3, mondsilber: 1 }),
  // legendär: das Talisman-Fach. Von jeder epischen Art ein Stück (fünf Arten), dazu die Spitzenstoffe der tiefsten Verliese
  rezept("sternenamulett", 1200, { schuppenhandschuhe: 1, runenglasstab: 1, mondsilberreif: 1, schattenstiefel: 1, mondsilberbeutel: 1, sternenkern: 1, drachenschuppe: 1, runenglas: 1 }),
];
/** Rezepte des Fallenstellers: Köder aus Fundstücken und Gaben, dazu Reisebedarf für die höheren Gebiete (zugang.ts); jedes Stück Reisebedarf braucht einen besonderen Stoff (REISE_STOFFE_DINGE) */
export const KOEDER_REZEPTE: Rezept[] = [
  rezept("koeder_samt", 60, { feder: 2, bernstein: 1 }),
  rezept("koeder_silber", 80, { silberring: 1, perle: 1 }),
  rezept("bettrolle", 30, { wolle: 3, lederstreifen: 2 }),
  { ...rezept("fackel", 25, { holz: 2, wolle: 1, kiefernharz: 1 }), einmalig: true },
  { ...rezept("moorschuhe", 30, { erlenholz: 1, lederstreifen: 2, wolle: 1 }), einmalig: true },
  { ...rezept("bergausruestung", 45, { hanfseil: 1, eisenbarren: 2, lederstreifen: 1 }), einmalig: true },
  { ...rezept("sonnenhut", 20, { binsen: 1, korn: 2, wolle: 1 }), einmalig: true },
  { ...rezept("wasserschlauch", 35, { lederstreifen: 3, birkenpech: 1, wolle: 1 }), einmalig: true },
  { ...rezept("oelpapierschirm", 25, { holz: 2, maulbeerbast: 1, kerze: 1 }), einmalig: true },
  { ...rezept("wuestenschleier", 40, { kamelhaar: 1, wolle: 2 }), einmalig: true },
  { ...rezept("boot", 60, { teer: 1, holz: 3, wolle: 1 }), einmalig: true },
  { ...rezept("machete", 40, { klingenstahl: 1, holz: 1, lederstreifen: 1 }), einmalig: true },
  { ...rezept("pelzmantel", 70, { wolfspelz: 1, lederstreifen: 2, wolle: 2 }), einmalig: true },
  { ...rezept("federschwingen", 80, { greifenfeder: 1, lederstreifen: 2, wolle: 1 }), einmalig: true },
  { ...rezept("totenkerzen", 60, { grabwachs: 1, kerze: 2, wolle: 1 }), einmalig: true },
  rezept("koeder_zucker", 15, { honig: 2 }),
  rezept("koeder_klapper", 20, { glocke: 1, kerze: 1 }),
  rezept("zaumzeug", 25, { lederstreifen: 2, eisenbarren: 1 }),
  rezept("koeder_sack", 20, { wolle: 2, laterne: 1 }),
  rezept("koeder_rahm", 10, { milch: 2 }),
  rezept("koeder_gruetze", 10, { brei: 1, milch: 1 }),
  rezept("koeder_brotsalz", 10, { brot: 2, kraeuter: 1 }),
  rezept("koeder_rueben", 12, { kraeuter: 2, holz: 1 }),
  rezept("koeder_hangsack", 20, { wolle: 2, hanfseil: 1 }),
  rezept("koeder_gurke", 10, { apfel: 1, kraeuter: 1 }),
  rezept("koeder_schuh", 15, { lederstreifen: 2, holz: 1 }),
  rezept("koeder_ziege", 25, { hanfseil: 1, wolle: 1, milch: 1 }),
  rezept("koeder_alraune", 15, { hanfseil: 1, brot: 1 }),
  rezept("koeder_spiegel", 50, { silbererz: 1, lederstreifen: 2 }),
  rezept("ohrenwachs", 10, { kerze: 2 }),
];
export const rezeptFuer = (id: string): Rezept | undefined => [...REZEPTE, ...KOEDER_REZEPTE].find(r => r.id === id);
/** Fehlt noch etwas? (leer = alles da) */
/** Ein Rezept, das es nur einmal gibt: schon gefertigt? */
export const rezeptSchonGefertigt = (s: Stand, r: Rezept): boolean => !!r.einmalig && (!!s.gefertigt?.includes(r.id) || s.tasche.includes(r.ergebnis));
export function rezeptFehlt(s: Stand, r: Rezept): { id: string; fehlt: number }[] {
  const fehlt: { id: string; fehlt: number }[] = [];
  if (rezeptSchonGefertigt(s, r)) fehlt.push({ id: "einmalig", fehlt: 1 });
  for (const [id, n] of Object.entries(r.zutaten)) {
    const hat = s.tasche.filter(x => x === id).length;
    if (hat < n) fehlt.push({ id, fehlt: n - hat });
  }
  if ((s.taler ?? 0) < r.taler) fehlt.push({ id: "taler", fehlt: r.taler - (s.taler ?? 0) });
  return fehlt;
}
/** Schmiedet ein Stück: Zutaten und Taler gehen weg. Das neue Stück kommt in die Tasche; ein angelegter Vorgänger wird dabei abgelegt. */
export function schmieden(s: Stand, id: string): Stand {
  const r = rezeptFuer(id);
  if (!r || rezeptFehlt(s, r).length) return s;
  const gefertigt = r.einmalig ? [...(s.gefertigt ?? []), r.id] : s.gefertigt;
  let tasche = [...s.tasche];
  for (const [zid, n] of Object.entries(r.zutaten)) for (let i = 0; i < n; i++) tasche.splice(tasche.indexOf(zid), 1);
  const ausruestung = (s.ausruestung ?? []).filter(x => tasche.includes(x));
  tasche = [...tasche, r.ergebnis];
  return { ...s, taler: (s.taler ?? 0) - r.taler, tasche, ausruestung, gefertigt, geschmiedet: (s.geschmiedet ?? 0) + 1 };
}

// Ortswahl: je seltener, desto mehr Prozent auf die Deckstärke; das legendäre Stück schenkt eine ganze Wahl
const WAHL_JE_SELTENHEIT: Partial<Record<Seltenheit, WahlBonus>> = { ungewoehnlich: { prozent: 4 }, magisch: { prozent: 8 }, episch: { prozent: 14 }, legendaer: { prozent: 10, voll: 1 } };
for (const d of [...Object.values(AUSRUESTUNG), ...Object.values(GESCHMIEDET)]) d.wahl = WAHL_JE_SELTENHEIT[d.seltenheit];

export const DINGE: Record<string, Ding> = { ...GABEN, ...WAREN, ...MATERIALIEN, ...REISE_STOFFE_DINGE, ...KOEDER_DINGE, ...REISE_DINGE, ...AUSRUESTUNG, ...GESCHMIEDET };
export const ding = (id: string): Ding | undefined => DINGE[id];
export const verkaufspreis = (id: string) => Math.max(1, Math.floor((DINGE[id]?.preis ?? 2) / 2));

/**
 * Ausrüstungsplätze: Jeder Platz gehört zu einem Wert und damit zu einem Ort des Duells; seine Gegenstände ranken sich um diesen Wert.
 * Ein Stück je Platz. Das Talisman-Fach nimmt die legendären Stücke, die an jedem Ort helfen.
 */
export type Platz = "hand" | "fokus" | "kopf" | "fuesse" | "beutel" | "talisman";
export const PLATZ: Record<Platz, { icon: string; name: Text; ort?: OrtArt; wert?: string; wertName?: Text; wertIcon?: string }> = {
  hand: { icon: "🧤", name: { de: "Hand", en: "Hand" }, ort: "arena", wert: "phy", wertName: { de: "Stärke", en: "Might" }, wertIcon: "💪" },
  fokus: { icon: "🪄", name: { de: "Fokus", en: "Focus" }, ort: "kreis", wert: "mag", wertName: { de: "Magie", en: "Magic" }, wertIcon: "✨" },
  kopf: { icon: "🎓", name: { de: "Kopf", en: "Head" }, ort: "stein", wert: "int", wertName: { de: "Köpfchen", en: "Wits" }, wertIcon: "🧠" },
  fuesse: { icon: "👣", name: { de: "Füße", en: "Feet" }, ort: "pfad", wert: "elu", wertName: { de: "Tarnung", en: "Stealth" }, wertIcon: "🌫️" },
  beutel: { icon: "👝", name: { de: "Beutel", en: "Pouch" }, ort: "markt", wert: "soc", wertName: { de: "Charme", en: "Charm" }, wertIcon: "💬" },
  talisman: { icon: "🔖", name: { de: "Talisman", en: "Talisman" }, wertName: { de: "alle Orte", en: "every place" }, wertIcon: "🌟" },
};
export const PLATZ_REIHE: Platz[] = ["hand", "fokus", "kopf", "fuesse", "beutel", "talisman"];
export const PLAETZE = PLATZ_REIHE.length;
const ORT_PLATZ: Record<string, Platz> = { arena: "hand", kreis: "fokus", stein: "kopf", pfad: "fuesse", markt: "beutel", alle: "talisman" };
/** Auf welchen Platz gehört ein Stück? Aus dem Ort seines Bonus. */
export const platzVon = (id: string): Platz | undefined => { const b = DINGE[id]?.bonus; return b ? ORT_PLATZ[b.ort] : undefined; };
/** Was gerade getragen wird, je Platz (bei alten Ständen mit zwei Stücken auf einem Platz gilt das erste) */
export function getragen(s: Stand): Partial<Record<Platz, string>> {
  const aus: Partial<Record<Platz, string>> = {};
  for (const id of s.ausruestung ?? []) { const p = platzVon(id); if (p && !aus[p]) aus[p] = id; }
  return aus;
}
/** Höchster Bonus je Ort */
export const BONUS_GRENZE = 3;

/** Tasche gestapelt: gleiche Gegenstände zusammen, seltene zuerst */
export function stapel(tasche: string[]): { id: string; anzahl: number }[] {
  const n = new Map<string, number>();
  for (const id of tasche) n.set(id, (n.get(id) ?? 0) + 1);
  return [...n].map(([id, anzahl]) => ({ id, anzahl }))
    .sort((a, b) => SELTENHEITEN.indexOf(DINGE[b.id]?.seltenheit ?? "gewoehnlich") - SELTENHEITEN.indexOf(DINGE[a.id]?.seltenheit ?? "gewoehnlich") || a.id.localeCompare(b.id));
}

/** Bonus der angelegten Ausrüstung je Ort des Duells (höchstens BONUS_GRENZE) */
export function duellBonus(s: Stand): Partial<Record<OrtArt, number>> {
  const b: Partial<Record<OrtArt, number>> = {};
  const alle: OrtArt[] = ["arena", "kreis", "stein", "pfad", "markt"];
  for (const id of Object.values(getragen(s))) {
    const bo = DINGE[id]?.bonus;
    if (!bo) continue;
    for (const o of bo.ort === "alle" ? alle : [bo.ort]) b[o] = Math.min(BONUS_GRENZE, (b[o] ?? 0) + bo.wert);
  }
  return b;
}

/** Was die angelegte Ausrüstung für die Ortswahl bringt: Prozente auf die Deckstärke und ganze Wahlen */
export function wahlBonus(s: Stand): Required<Pick<WahlBonus, "prozent" | "voll">> {
  let prozent = 0, voll = 0;
  for (const id of Object.values(getragen(s))) { prozent += DINGE[id]?.wahl?.prozent ?? 0; voll += DINGE[id]?.wahl?.voll ?? 0; }
  return { prozent, voll };
}

/** Legt ein Stück an (es muss in der Tasche sein und noch nicht angelegt) oder wieder ab. */
export function anlegen(s: Stand, id: string): Stand {
  const an = s.ausruestung ?? [];
  if (an.includes(id)) return { ...s, ausruestung: an.filter(x => x !== id) };
  const platz = platzVon(id);
  if (DINGE[id]?.art !== "ausruestung" || !s.tasche.includes(id) || !platz) return s;
  // ein Stück je Platz: Das neue ersetzt das alte auf demselben Platz
  return { ...s, ausruestung: [...an.filter(x => platzVon(x) !== platz), id] };
}

/** Kauft einen Gegenstand, wenn die Taler reichen. */
export function kaufen(s: Stand, id: string): Stand {
  const d = DINGE[id];
  if (!d || (s.taler ?? 0) < d.preis) return s;
  return { ...s, taler: (s.taler ?? 0) - d.preis, tasche: [...s.tasche, id] };
}

/** Verkauft ein Stück aus der Tasche zum halben Wert. Angelegte Ausrüstung legt man dabei ab, wenn es das letzte Stück war. */
export function verkaufen(s: Stand, id: string): Stand {
  const i = s.tasche.indexOf(id);
  if (i < 0 || DINGE[id]?.einmalig) return s;   // einmalige Dinge (die Fackel) verkauft man nicht
  const tasche = [...s.tasche.slice(0, i), ...s.tasche.slice(i + 1)];
  const ausruestung = tasche.includes(id) ? s.ausruestung : (s.ausruestung ?? []).filter(x => x !== id);
  return { ...s, tasche, ausruestung, taler: (s.taler ?? 0) + verkaufspreis(id) };
}

/** Was ein Laden führt */
export type Laden = "waren" | "ausruestung" | "schaetze" | "grund" | "schmiede" | "arena" | "koeder";
/**
 * Seltene Stücke gibt es beim Händler nicht immer und nicht von Anfang an: Magische erst ab Stufe 2, epische ab Stufe 3, legendäre ab
 * Stufe 4, und je seltener ein Stück, desto kleiner die Chance, dass es heute im Regal liegt (das Angebot wechselt täglich).
 */
export const ANGEBOT_AB: Record<Seltenheit, number> = { gewoehnlich: 1, ungewoehnlich: 1, magisch: 2, episch: 3, legendaer: 4 };
export const ANGEBOT_CHANCE: Record<Seltenheit, number> = { gewoehnlich: 1, ungewoehnlich: 0.85, magisch: 0.6, episch: 0.35, legendaer: 0.15 };
export const tagNr = (jetzt: number = Date.now()) => Math.floor(jetzt / 86_400_000);
function imRegal(laden: string, id: string, s: Stand | undefined, jetzt: number | undefined): boolean {
  if (!s) return true;   // ohne Spielstand (Anzeige, Tests): alles
  const sel = DINGE[id]?.seltenheit ?? "gewoehnlich";
  return stufeVon(s).nr >= ANGEBOT_AB[sel] && zufallAus(`${laden}:${id}:${tagNr(jetzt)}`)() < ANGEBOT_CHANCE[sel];
}
export function sortiment(laden: Laden, s?: Stand, jetzt?: number): string[] {
  if (laden === "waren") return Object.keys(GABEN);
  // Hausierer: einfache Ausrüstung und gewöhnliches Material (alles Seltene gibt es nur in Verliesen und der Arena)
  if (laden === "grund") return [...Object.keys(AUSRUESTUNG).filter(id => AUSRUESTUNG[id].seltenheit === "gewoehnlich"), ...Object.keys(MATERIALIEN).filter(id => MATERIALIEN[id].seltenheit === "gewoehnlich")];
  if (laden === "schmiede" || laden === "arena" || laden === "koeder") return [];
  if (laden === "ausruestung") return Object.keys(AUSRUESTUNG).filter(id => ["ungewoehnlich", "magisch"].includes(AUSRUESTUNG[id].seltenheit) && imRegal(laden, id, s, jetzt));
  return Object.keys(AUSRUESTUNG).filter(id => ["episch", "legendaer"].includes(AUSRUESTUNG[id].seltenheit) && imRegal(laden, id, s, jetzt));
}

/**
 * Seltenes Material aus einem Verlies: eines (ab vier Räumen zwei). Je tiefer die Region, desto besser. Fest je Verlies und Besuch.
 * Spaß-Verliese geben nur ungewöhnliches Material und weniger davon.
 */
export function verliesMaterial(schluessel: string, mal: number, raeume: number, tiefe: number, legendaer: boolean, spass = false): string[] {
  const rnd = zufallAus(`${schluessel}:${mal}:material`);
  const anzahl = spass ? 1 : raeume >= 4 ? 2 : 1;
  const stufen: [string[], number][] = spass
    ? [[["silbererz"], 1]]
    // Wertvolles liegt nur tief: magisches Material erst ab Tiefe 2 (dritte Stufe der Gebiete), episches ab 3, der Sternenkern nur ganz hinten
    // und nur bei einem legendären Wesen im Innersten
    : [[["silbererz"], Math.max(1, 6 - tiefe)], [["mondsilber", "schattenseide"], tiefe >= 2 ? 2 + tiefe : 0], [["drachenschuppe", "runenglas"], tiefe >= 3 ? tiefe - 1 : 0], [["sternenkern"], legendaer && tiefe >= 4 ? 1 : 0]];
  const summe = stufen.reduce((n, [, g]) => n + g, 0);
  const aus: string[] = [];
  for (let i = 0; i < anzahl; i++) {
    let w = rnd() * summe;
    for (const [pool, g] of stufen) { w -= g; if (w < 0) { aus.push(pool[Math.floor(rnd() * pool.length)]); break; } }
  }
  return aus;
}

/**
 * Arena: Fünf Ränge, einer je Stufe (man wählt den Rang bis zur eigenen Stufe), je ein Duell gegen einen Meister der Arena. Die Meister
 * spielen mit Hüter-Decks ihrer Stufe (die stärksten Karten, bis zu drei Sterne je Karte). Eintritt zahlt man vorher; wer gewinnt, bekommt
 * Preis und Material. Nach jedem Antreten ruht der Rang ARENA_PAUSE_MS (Stand.arenaPause).
 */
export interface ArenaRang { nr: 1 | 2 | 3 | 4 | 5; name: Text; eintritt: number; preis: number; /** Material, aus dem der Preis fest gewürfelt wird */ material: string[] }
export const ARENA: ArenaRang[] = [
  { nr: 1, name: { de: "Bronze-Käfig", en: "Bronze cage" }, eintritt: 10, preis: 30, material: ["eisenbarren", "lederstreifen", "hartholz", "silbererz"] },
  { nr: 2, name: { de: "Silber-Ring", en: "Silver ring" }, eintritt: 30, preis: 80, material: ["silbererz", "mondsilber", "schattenseide"] },
  { nr: 3, name: { de: "Goldene Grube", en: "Golden pit" }, eintritt: 80, preis: 200, material: ["mondsilber", "schattenseide", "drachenschuppe", "runenglas"] },
  { nr: 4, name: { de: "Platin-Halle", en: "Platinum hall" }, eintritt: 200, preis: 500, material: ["mondsilber", "schattenseide", "drachenschuppe", "runenglas"] },
  { nr: 5, name: { de: "Diamant-Kuppel", en: "Diamond dome" }, eintritt: 500, preis: 1200, material: ["drachenschuppe", "runenglas", "sternenkern"] },
];
/** So lange ruht ein Rang der Arena nach dem Antreten (Echtzeit): Die Meister brauchen Erholung, und man grast die Arena nicht ab */
export const ARENA_PAUSE_MS = 10 * 60 * 1000;
/** Wann ist der Rang wieder offen? (0: jetzt) */
export const arenaRuhtBis = (s: Pick<Stand, "arenaPause">, nr: number): number => s.arenaPause?.[nr] ?? 0;
export const ARENA_MEISTER: Text[] = [
  { de: "Gunnar der Eiserne", en: "Gunnar the Iron" }, { de: "Schwester Morgaine", en: "Sister Morgaine" }, { de: "Der Maskierte Pfau", en: "The Masked Peacock" },
  { de: "Bruno Fausthammer", en: "Bruno Fisthammer" }, { de: "Lady Nebelschleier", en: "Lady Mistveil" }, { de: "Kapitän Sturmbart", en: "Captain Stormbeard" },
];
/** Der Preis eines Sieges: Taler und ein Stück Material, fest je Sieg */
export function arenaPreis(rang: ArenaRang, siege: number): { taler: number; material: string } {
  const rnd = zufallAus(`arena:${rang.nr}:${siege}`);
  return { taler: rang.preis, material: rang.material[Math.floor(rnd() * rang.material.length)] };
}

/** Taler für ein gewonnenes Duell: je Stern des Gegners fünf, der Hüter eines Kapitels dreißig */
export const duellLohn = (sterne: number, hueter = false) => (hueter ? 30 : 5 * sterne);

/**
 * Wie oft welche Seltenheit als Fundstück liegt, je nach Stufe des Gebiets: In den ersten Gebieten gibt es fast nur Gewöhnliches,
 * Wertvolles liegt erst weiter hinten (und dort selten). So füllt man sich den Beutel nicht am Anfang mit teuren Stücken.
 */
const FUND_JE_STUFE: Record<number, [Seltenheit, number][]> = {
  1: [["gewoehnlich", 0.62], ["ungewoehnlich", 0.33], ["magisch", 0.05]],
  2: [["gewoehnlich", 0.45], ["ungewoehnlich", 0.35], ["magisch", 0.17], ["episch", 0.03]],
  3: [["gewoehnlich", 0.34], ["ungewoehnlich", 0.34], ["magisch", 0.24], ["episch", 0.08]],
  4: [["gewoehnlich", 0.28], ["ungewoehnlich", 0.32], ["magisch", 0.26], ["episch", 0.12], ["legendaer", 0.02]],
};
const fundTabelle = (ort: string) => FUND_JE_STUFE[Math.min(4, gebietStufe(ort))];

/** So lange dauert es, bis an einer Stelle wieder Feuerholz liegt */
export const HOLZ_MS = 8 * 60 * 1000;
/** Bäume (im Raster »T«) oder Baumstümpfe und liegende Stämme: Dort fällt Feuerholz an */
const HOLZ_OBJEKTE = ["stumpf", "stamm"];

/**
 * Feuerholz-Stellen einer Karte draußen: wenige feste Plätze am Waldrand, neben Bäumen, Stümpfen oder Stämmen. Wer dort Holz aufhebt,
 * findet nach HOLZ_MS wieder welches (anders als Fundstücke, die nur einmal daliegen). Karten ohne Bäume haben keine. Gebraucht wird
 * es fürs Feuer-Ritual an den Verstecken und für Fackel und Schirm.
 */
export function holzStellen(ort: string, karte: RegionKarte, belegt: Punkt[], leute: Punkt[] = (DORFLEUTE[ort] ?? []).map(n => n.p)): { schluessel: string; gegenstand: string; p: Punkt }[] {
  const k = platzKarte(karte);
  if (k.innen) return [];
  const da = erreichbar(k);
  const frei: Punkt[] = [];
  for (let y = 1; y < k.hoehe - 1; y++) for (let x = 1; x < k.breite - 1; x++) {
    if (!".:".includes(k.raster[y][x]) || !da[y * k.breite + x]) continue;
    const nah = (q: Punkt, d: number) => Math.max(Math.abs(q[0] - x), Math.abs(q[1] - y)) < d;
    if (nah(k.start, 3) || (k.stein && nah(k.stein, 2)) || k.tueren?.some(t => nah(t.p, 2)) || k.ausgaenge?.some(a => nah(a.an, 2))) continue;
    let baum = false;
    for (let dy = -1; dy <= 1 && !baum; dy++) for (let dx = -1; dx <= 1; dx++) if (k.raster[y + dy]?.[x + dx] === "T") { baum = true; break; }
    if (baum || k.objekte.some(o => HOLZ_OBJEKTE.includes(o.art) && nah([o.x, o.y], 3))) frei.push([x, y]);
  }
  // wenige Bäume: kein Holz; sonst nach Größe des Waldrands zwei bis fünf Stellen, weit gestreut
  if (frei.length < 25) return [];
  const rnd = zufallAus(ort + ":holz");
  const besetzt: Punkt[] = [...belegt, ...leute];
  const anzahl = Math.min(5, Math.max(2, Math.round(frei.length / 120)));
  const out: { schluessel: string; gegenstand: string; p: Punkt }[] = [];
  for (let n = 0; n < anzahl; n++) {
    const p = streue(frei, besetzt, rnd, [10, 8, 6, 4]);
    if (!p) break;
    besetzt.push(p);
    out.push({ schluessel: `${ort}:holz${n}`, gegenstand: "holz", p });
  }
  return out;
}
/** Liegt an dieser Stelle gerade Holz? */
export const holzDa = (s: Pick<Stand, "holz">, schluessel: string, jetzt = Date.now()): boolean => s.holz?.[schluessel] === undefined || s.holz[schluessel] + HOLZ_MS <= jetzt;
/** Holz aufheben: in die Tasche, und die Stelle wächst erst nach HOLZ_MS wieder nach */
export function holzHolen<S extends Pick<Stand, "holz" | "tasche">>(s: S, schluessel: string, jetzt = Date.now()): S {
  if (!holzDa(s, schluessel, jetzt)) return s;
  return { ...s, tasche: [...s.tasche, "holz"], holz: { ...s.holz, [schluessel]: jetzt } };
}

/**
 * Fundstücke einer Karte: wenige feste Stellen, an denen etwas liegt (einmal aufhebbar). Welche Seltenheit, würfelt
 * die Karte fest aus — seltene Stücke glänzen, gewöhnliche liegen still.
 */
export function fundstuecke(ort: string, karte: RegionKarte, belegt: Punkt[], leute: Punkt[] = (DORFLEUTE[ort] ?? []).map(n => n.p)): { schluessel: string; gegenstand: string; p: Punkt }[] {
  const k = platzKarte(karte);
  const rnd = zufallAus(ort + ":funde");
  const frei: Punkt[] = [];
  const da = erreichbar(k);
  for (let y = 1; y < k.hoehe - 1; y++) for (let x = 1; x < k.breite - 1; x++) {
    if (!".:*u".includes(k.raster[y][x]) || !da[y * k.breite + x]) continue;
    const nah = (q: Punkt, d: number) => Math.max(Math.abs(q[0] - x), Math.abs(q[1] - y)) < d;
    if (nah(k.start, 3) || (k.stein && nah(k.stein, 2)) || k.tueren?.some(t => nah(t.p, 2)) || k.ausgaenge?.some(a => nah(a.an, 2))) continue;
    frei.push([x, y]);
  }
  // Poisson-Scheiben: Abstand zu Leuten, Wesen und anderen Gegenständen, untereinander weit gestreut
  const besetzt: Punkt[] = [...belegt, ...leute];
  const anzahl = k.innen ? (rnd() < 0.45 ? 1 : 0) : Math.max(3, Math.round((k.breite * k.hoehe) / 380));
  const out: { schluessel: string; gegenstand: string; p: Punkt }[] = [];
  for (let n = 0; n < anzahl; n++) {
    const p = streue(frei, besetzt, rnd, k.innen ? [3, 2, 1.5] : [9, 7, 5, 3.5, 2.5]);
    if (!p) break;
    besetzt.push(p);
    let w = rnd(), seltenheit: Seltenheit = "gewoehnlich";
    for (const [s, anteil] of fundTabelle(ort)) { if (w < anteil) { seltenheit = s; break; } w -= anteil; }
    const pool = Object.keys(WAREN).filter(id => WAREN[id].seltenheit === seltenheit);
    out.push({ schluessel: `${ort}:fund${n}`, gegenstand: pool[Math.floor(rnd() * pool.length)], p });
  }
  return out;
}
