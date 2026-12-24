/** Die 36 Fälle des Blatts »Röntgen-Detektiv«: Name, Klasse, Form, falsche Antworten und wo das Teil im Körper sitzt. */
import { teil } from "../teile";
import type { Klasse, Seite } from "../typen";

export type Blick = "vorn" | "seite" | "oben";

export type Fall = {
  id: string;
  name: { alltag: string; fach: string };
  klasse: Klasse;
  art: "knochen" | "organ";
  /** Woran man die Form erkennt; muss für jede gezeigte Blickrichtung stimmen. */
  merkmal: string;
  /** Plausible falsche Antworten */
  aehnlich: string[];
  /** Vorhandene Röntgenbilder, wie in bilder.json */
  blicke: Blick[];
  /** Farbbild (Skelettansicht oder Organschicht) und was darin markiert wird; `seite`: nur diese Körperseite. */
  lage: { ort: string; teile: string[]; seite?: Seite };
};

/** Fall, der genau ein Teil ist: Name aus der Teileliste. */
const wie = (id: string) => ({ alltag: teil(id).de, fach: teil(id).la });
const n = (alltag: string, fach: string) => ({ alltag, fach });

const nummeriert = (vorn: string, von: number, bis: number) => Array.from({ length: bis - von + 1 }, (_, i) => `${vorn}${von + i}`);
const HALS = nummeriert("vertebra-c", 1, 7);
const BRUST = nummeriert("vertebra-t", 1, 12);
const LENDE = nummeriert("vertebra-l", 1, 5);
const RIPPEN = nummeriert("costa-", 1, 12);
const KREUZ = ["os-sacrum", "os-coccygis"];
const SCHAEDEL = [
  "os-frontale", "os-parietale", "os-temporale", "os-occipitale", "os-sphenoidale", "os-zygomaticum", "maxilla",
  "os-nasale", "os-lacrimale", "os-ethmoidale", "os-palatinum", "vomer", "concha-nasalis-inferior", "mandibula",
];
const ZAEHNE_UNTEN = [
  "incisivus-medialis", "incisivus-lateralis", "caninus", "premolaris-primus", "premolaris-secundus", "molaris-primus", "molaris-secundus",
].map(z => `dens-${z}-inferior`);
/** Die oberen Zähne, die in der Skelettansicht zu sehen sind */
const ZAEHNE_OBEN = ["incisivus-medialis", "incisivus-lateralis", "caninus", "premolaris-primus", "premolaris-secundus", "molaris-primus"]
  .map(z => `dens-${z}-superior`);
const FINGER = ["1", "2", "3", "4", "5"];
const HAND = [
  ...["scaphoideum", "lunatum", "triquetrum", "pisiforme", "trapezium", "trapezoideum", "capitatum", "hamatum"].map(k => `os-${k}`),
  ...FINGER.flatMap(i => [`os-metacarpale-${i}`, `phalanx-proximalis-manus-${i}`, `phalanx-distalis-manus-${i}`]),
  ...FINGER.slice(1).map(i => `phalanx-media-manus-${i}`),
];
const FUSS = [
  "talus", "calcaneus", "os-naviculare", "os-cuboideum", "os-cuneiforme-mediale", "os-cuneiforme-intermedium", "os-cuneiforme-laterale",
  ...FINGER.flatMap(i => [`os-metatarsale-${i}`, `phalanx-proximalis-pedis-${i}`, `phalanx-distalis-pedis-${i}`]),
  ...FINGER.slice(1).map(i => `phalanx-media-pedis-${i}`),
];

const skelett = (teile: string[], seite?: Seite) => ({ ort: "skelett-vorn", teile, seite });
const links = (...teile: string[]) => skelett(teile, "links");
const bei = (ort: string, ...teile: string[]) => ({ ort, teile });

const f = (
  id: string, name: Fall["name"], klasse: Klasse, art: Fall["art"], blicke: string,
  lage: Fall["lage"], aehnlich: string, merkmal: string,
): Fall => ({ id, name, klasse, art, lage, merkmal, blicke: blicke.split(" ") as Blick[], aehnlich: aehnlich.split(" ") });

export const FAELLE: Fall[] = [
  f("schaedel", n("Schädel", "Cranium"), 6, "knochen", "vorn seite oben", skelett([...SCHAEDEL, ...ZAEHNE_OBEN, ...ZAEHNE_UNTEN]),
    "gehirn becken brustkorb unterkiefer",
    "Eine große, hohle Kapsel wie ein Helm. Darin überlagern sich viele Linien, Höhlen und auch die Zähne."),
  f("unterkiefer", wie("mandibula"), 6, "knochen", "vorn seite oben", skelett(["mandibula", ...ZAEHNE_UNTEN]),
    "rippe becken schluesselbein schaedel zungenbein",
    "Er trägt eine Reihe Zähne. Von oben ist er ein Hufeisen, von der Seite ein Winkel mit einem Ast nach oben."),
  f("wirbelsaeule", n("Wirbelsäule", "Columna vertebralis"), 6, "knochen", "vorn seite",
    bei("wirbelsaeule-seite", ...HALS, ...BRUST, ...LENDE, ...KREUZ, "discus-intervertebralis"),
    "brustkorb oberschenkelknochen rippe hand dickdarm",
    "Eine lange Kette aus vielen Klötzchen übereinander, nach unten werden sie dicker. Von der Seite ist sie geschwungen wie ein doppeltes S."),
  f("brustkorb", n("Brustkorb", "Thorax"), 6, "knochen", "vorn seite oben", bei("brustkorb-vorn", ...RIPPEN, "sternum", ...BRUST, "cartilago-costalis"),
    "becken schaedel wirbelsaeule lunge",
    "Viele Bögen liegen wie bei einem Korb um einen Hohlraum. Hinten sind sie an der Wirbelsäule befestigt."),
  f("becken", n("Becken", "Pelvis"), 6, "knochen", "vorn seite oben", skelett(["os-coxae", ...KREUZ]),
    "schaedel schulterblatt brustkorb unterkiefer kreuzbein",
    "Ein großer, breiter Knochenring wie eine Schüssel, mit zwei Schaufeln und großen Löchern."),
  f("hand", n("Hand", "Manus"), 6, "knochen", "vorn", links(...HAND),
    "fuss brustkorb rippe wirbelsaeule",
    "Viele kleine Knochen: ein Häufchen Würfel an der Wurzel und fünf lange Strahlen, einer steht schräg ab."),
  f("fuss", n("Fuß", "Pes"), 6, "knochen", "seite oben", links(...FUSS),
    "hand wirbelsaeule unterkiefer becken",
    "Viele Knochen: dicke Klötze hinten und fünf Strahlen mit kurzen Zehen vorn. Von der Seite bildet er ein flaches Gewölbe wie eine Brücke."),
  f("oberarmknochen", wie("humerus"), 6, "knochen", "vorn", links("humerus"),
    "oberschenkelknochen schluesselbein rippe schienbein elle",
    "Ein langer, kräftiger Röhrenknochen. Oben sitzt eine runde Kugel wie ein halber Ball, unten ist er flach und breit."),
  f("oberschenkelknochen", wie("femur"), 6, "knochen", "vorn seite", links("femur"),
    "oberarmknochen schluesselbein rippe wirbelsaeule schienbein",
    "Ein sehr langer, dicker Röhrenknochen. Oben sitzt eine Kugel an einem schrägen Hals, unten sind zwei dicke Rollen."),
  f("schulterblatt", wie("scapula"), 6, "knochen", "vorn seite", links("scapula"),
    "becken leber unterkiefer rippe",
    "Eine dünne, dreieckige Platte mit kräftigen Vorsprüngen wie Haken am breiten oberen Ende."),
  f("schluesselbein", wie("clavicula"), 6, "knochen", "vorn oben", links("clavicula"),
    "rippe oberarmknochen unterkiefer oberschenkelknochen elle",
    "Ein kurzer, dünner Knochen, geschwungen wie ein S. Das S sieht man am besten von oben, von vorn wirkt er fast gerade."),
  f("rippe", n("Rippe", "Costa"), 6, "knochen", "oben", { ort: "brustkorb-vorn", teile: ["costa-6"], seite: "links" },
    "schluesselbein unterkiefer oberschenkelknochen oberarmknochen zungenbein",
    "Ein einzelner, dünner Bogen, fast ein Halbkreis, wie der Henkel an einem Eimer."),
  f("kniescheibe", wie("patella"), 6, "knochen", "vorn seite", links("patella"),
    "niere herz magen schulterblatt fersenbein",
    "Ein kleiner, kompakter Knochen wie ein Kieselstein: von vorn fast rund, von der Seite länglich und unten spitz."),
  f("gehirn", n("Gehirn", "Encephalon"), 6, "organ", "vorn seite oben",
    bei("gehirn-links-1", "lobus-frontalis", "gyrus-praecentralis", "gyrus-postcentralis", "lobus-parietalis", "lobus-temporalis", "lobus-occipitalis", "pons", "medulla-oblongata", "cerebellum"),
    "duenndarm lunge schaedel herz",
    "Eine rundliche Masse voller gewundener Falten, ein bisschen wie eine Walnuss."),
  f("herz", n("Herz", "Cor"), 6, "organ", "vorn seite", bei("rumpf-vorn-3", "cor"),
    "magen niere lunge gehirn kniescheibe",
    "Ein rundlicher Körper mit Hohlräumen innen, etwa so groß wie eine Faust. Am Rand hängt noch ein Stück einer dicken Ader."),
  f("lunge", n("Lunge", "Pulmo"), 6, "organ", "vorn seite oben",
    bei("atmung-vorn-2", "lobus-superior-pulmonis", "lobus-medius-pulmonis", "lobus-inferior-pulmonis"),
    "leber herz gehirn magen",
    "Zwei große Flügel, oben schmal und unten breit. Von der Seite liegt einer genau hinter dem anderen."),
  f("leber", n("Leber", "Hepar"), 6, "organ", "vorn oben", bei("rumpf-vorn-2", "hepar"),
    "magen lunge milz niere schulterblatt",
    "Ein sehr großes, massives Organ. Auf einer Seite ist es dick und rund, zur anderen wird es viel schmaler."),
  f("magen", wie("gaster"), 6, "organ", "vorn", bei("rumpf-vorn-3", "gaster"),
    "leber niere herz duenndarm milz",
    "Ein dicker, gebogener Sack mit rundem Bauch, der auf einer Seite in einen engen Ausgang übergeht."),
  f("niere", wie("ren"), 6, "organ", "vorn", { ort: "rumpf-vorn-5", teile: ["ren"], seite: "links" },
    "milz magen kniescheibe leber herz",
    "Die Form einer Bohne: oval, mit einer Delle an einer Seite."),
  f("duenndarm", n("Dünndarm", "Intestinum tenue"), 6, "organ", "vorn", bei("rumpf-vorn-2", "intestinum-tenue", "duodenum"),
    "dickdarm gehirn magen luftroehre",
    "Ein sehr langer, dünner Schlauch in vielen engen Schlingen."),
  f("dickdarm", n("Dickdarm", "Intestinum crassum"), 6, "organ", "vorn seite",
    bei("rumpf-vorn-3", "intestinum-crassum", "appendix-vermiformis", "rectum"),
    "duenndarm magen becken brustkorb",
    "Ein dicker Schlauch mit Einschnürungen in wenigen großen Bögen. Von vorn sieht er aus wie ein Rahmen."),
  f("brustbein", wie("sternum"), 8, "knochen", "vorn seite", bei("brustkorb-vorn", "sternum"),
    "schluesselbein wirbelsaeule speiche unterkiefer kniescheibe rippe",
    "Ein flacher, länglicher Knochen: oben ein breiter Griff, darunter ein langer Teil, ganz unten eine kleine Spitze."),
  f("elle", wie("ulna"), 8, "knochen", "seite", links("ulna"),
    "speiche wadenbein schienbein oberarmknochen schluesselbein",
    "Ein langer, schmaler Knochen. Oben sitzt eine Zange, die den Oberarmknochen umgreift. Nach unten wird er dünn."),
  f("speiche", wie("radius"), 8, "knochen", "vorn", links("radius"),
    "elle wadenbein schienbein oberarmknochen",
    "Ein langer, schmaler Knochen mit einem kleinen runden Kopf oben und einem breiten Ende unten am Handgelenk."),
  f("schienbein", wie("tibia"), 8, "knochen", "vorn", links("tibia"),
    "oberschenkelknochen oberarmknochen elle wadenbein",
    "Ein langer, dicker Röhrenknochen. Oben ist er breit und flach wie ein Tisch, unten hat er an einer Seite einen Zapfen."),
  f("wadenbein", wie("fibula"), 8, "knochen", "vorn", links("fibula"),
    "speiche elle schienbein rippe schluesselbein",
    "Ein sehr dünner, langer Stab, an beiden Enden etwas verdickt."),
  f("kreuzbein", wie("os-sacrum"), 8, "knochen", "vorn seite", bei("becken-vorn", ...KREUZ),
    "becken lendenwirbel brustbein schulterblatt wirbelsaeule",
    "Ein Keil aus verwachsenen Wirbeln, oben breit und unten spitz. Von vorn hat er Löcher in zwei Reihen, von der Seite ist er gebogen."),
  f("lendenwirbel", n("Lendenwirbel", "Vertebra lumbalis"), 8, "knochen", "vorn seite oben", bei("wirbelsaeule-seite", "vertebra-l3"),
    "kreuzbein becken wirbelsaeule brustbein kniescheibe brustwirbel",
    "Ein wuchtiger Wirbel: vorn ein breiter Klotz wie eine Trommel, hinten ein kurzer, kräftiger Dorn, der kaum nach unten zeigt."),
  f("luftroehre", n("Luftröhre mit Bronchien", "Trachea et bronchi"), 8, "organ", "vorn",
    bei("atmung-vorn-4", "trachea", "bronchus-principalis", "arbor-bronchialis"),
    "lunge duenndarm wirbelsaeule herz schilddruese",
    "Ein Rohr, das sich wie ein umgedrehter Baum in immer dünnere Äste teilt."),
  f("fersenbein", wie("calcaneus"), 8, "knochen", "seite", { ort: "fuss-aussen", teile: ["calcaneus"], seite: "links" },
    "kniescheibe niere lendenwirbel magen milz",
    "Ein einzelner, klobiger Knochen mit Ecken und Höckern, länger als hoch."),
  f("milz", wie("splen"), 8, "organ", "seite", bei("rumpf-vorn-4", "splen"),
    "niere leber magen bauchspeicheldruese fersenbein",
    "Ein glatter, länglicher Klumpen ohne Anhängsel, an einem Ende dicker, ungefähr so lang wie eine Hand breit."),
  f("schilddruese", wie("glandula-thyroidea"), 8, "organ", "vorn", bei("atmung-vorn-1", "glandula-thyroidea"),
    "lunge niere bauchspeicheldruese herz becken",
    "Zwei längliche Lappen, unten durch eine schmale Brücke verbunden, wie ein H oder ein Schmetterling."),
  f("bauchspeicheldruese", wie("pancreas"), 8, "organ", "vorn", bei("rumpf-vorn-4", "pancreas"),
    "leber milz magen niere",
    "Ein lang gestrecktes Organ mit einem dicken, hakenförmigen Kopf an einem Ende. Zum anderen Ende wird es dünner."),
  f("atlas", n("Atlas (1. Halswirbel)", "Atlas"), 10, "knochen", "vorn seite oben", bei("hals-seite", "vertebra-c1"),
    "lendenwirbel becken unterkiefer brustwirbel zungenbein kreuzbein",
    "Ein flacher Ring ohne den dicken Klotz anderer Wirbel. Von oben siehst du ein sehr großes Loch."),
  f("brustwirbel", n("Brustwirbel", "Vertebra thoracica"), 10, "knochen", "vorn seite oben", bei("wirbelsaeule-seite", "vertebra-t6"),
    "lendenwirbel atlas kreuzbein zungenbein wirbelsaeule",
    "Ein Wirbel mit zwei schrägen Querarmen und einem langen Dorn, der steil nach unten zeigt. Von oben wirkt der Dorn deshalb kurz."),
  f("zungenbein", wie("os-hyoideum"), 10, "knochen", "vorn oben", bei("hals-seite", "os-hyoideum"),
    "unterkiefer schluesselbein rippe atlas becken",
    "Ein winziger, dünner Bogen ohne Zähne: von oben ein Hufeisen, von vorn ein Balken mit zwei Hörnchen."),
];

export const fall = (id: string) => FAELLE.find(x => x.id === id)!;
