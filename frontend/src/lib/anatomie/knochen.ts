/**
 * Die 206 Knochen eines erwachsenen Menschen für die Sim »Anatomie«.
 * Links und rechts teilen sich einen Eintrag (`anzahl: 2`).
 */
import type { Klasse, Region, Teil } from "./typen";

function knochen(
  region: Region, anzahl: 1 | 2, klasse: Klasse,
  id: string, de: string, la: string, text: string, alltag?: string,
): Teil {
  return { id, de, la, ...(alltag && { alltag }), system: "skelett", ebene: "knochen", region, anzahl, klasse, text };
}

const SCHAEDEL: Teil[] = [
  knochen("schaedel", 1, 6, "os-frontale", "Stirnbein", "Os frontale",
    "Es bildet die Stirn und das Dach der Augenhöhlen. Dahinter liegt der vordere Teil des Gehirns."),
  knochen("schaedel", 2, 6, "os-parietale", "Scheitelbein", "Os parietale",
    "Die beiden Scheitelbeine bilden oben und an den Seiten das Schädeldach. Zackige Nähte verbinden sie fest mit den Nachbarknochen."),
  knochen("schaedel", 2, 6, "os-temporale", "Schläfenbein", "Os temporale",
    "Es liegt seitlich am Schädel und schützt in seinem Inneren Mittelohr und Innenohr. Hier sitzt auch das Kiefergelenk."),
  knochen("schaedel", 1, 6, "os-occipitale", "Hinterhauptbein", "Os occipitale",
    "Es bildet den Hinterkopf. Durch sein großes Loch geht das Gehirn in das Rückenmark über."),
  knochen("schaedel", 1, 10, "os-sphenoidale", "Keilbein", "Os sphenoidale",
    "Es liegt mitten in der Schädelbasis und sieht ein wenig wie ein Schmetterling aus. In einer Mulde auf ihm sitzt die Hirnanhangsdrüse."),
  knochen("schaedel", 1, 10, "os-ethmoidale", "Siebbein", "Os ethmoidale",
    "Es liegt zwischen den Augenhöhlen am Dach der Nasenhöhle. Durch seine feinen Löcher ziehen die Riechnerven zum Gehirn."),
  knochen("schaedel", 2, 6, "maxilla", "Oberkiefer", "Maxilla",
    "Er trägt die oberen Zähne und bildet den größten Teil des harten Gaumens. Oben grenzt er an die Augenhöhle."),
  knochen("schaedel", 2, 6, "os-zygomaticum", "Jochbein", "Os zygomaticum",
    "Es formt die Wange unter dem Auge und bildet den seitlichen Rand der Augenhöhle.", "Wangenknochen"),
  knochen("schaedel", 2, 6, "os-nasale", "Nasenbein", "Os nasale",
    "Die beiden Nasenbeine bilden den oberen, harten Teil des Nasenrückens. Weiter unten besteht die Nase aus Knorpel."),
  knochen("schaedel", 2, 10, "os-lacrimale", "Tränenbein", "Os lacrimale",
    "Ein dünnes, kleines Knochenplättchen innen in der Augenhöhle. An ihm liegt der Tränensack."),
  knochen("schaedel", 2, 10, "os-palatinum", "Gaumenbein", "Os palatinum",
    "Es bildet den hinteren Teil des harten Gaumens und trennt dort den Mund von der Nasenhöhle."),
  knochen("schaedel", 2, 10, "concha-nasalis-inferior", "Untere Nasenmuschel", "Concha nasalis inferior",
    "Ein gebogener Knochen in der Nasenhöhle. Die Schleimhaut darauf wärmt und befeuchtet die Atemluft."),
  knochen("schaedel", 1, 10, "vomer", "Pflugscharbein", "Vomer",
    "Ein flacher Knochen, der den unteren hinteren Teil der Nasenscheidewand bildet."),
  knochen("schaedel", 1, 6, "mandibula", "Unterkiefer", "Mandibula",
    "Er trägt die unteren Zähne. Beim Kauen und Sprechen bewegt er sich in den beiden Kiefergelenken."),
];

const HALS_UND_OHR: Teil[] = [
  knochen("hals", 1, 8, "os-hyoideum", "Zungenbein", "Os hyoideum",
    "Ein U-förmiger Knochen oben am Hals. Er ist mit keinem anderen Knochen gelenkig verbunden und hängt an Muskeln und Bändern."),
  knochen("gehoerknoechelchen", 2, 8, "malleus", "Hammer", "Malleus",
    "Das erste Gehörknöchelchen ist mit dem Trommelfell verwachsen. Es gibt dessen Schwingungen an den Amboss weiter."),
  knochen("gehoerknoechelchen", 2, 8, "incus", "Amboss", "Incus",
    "Das mittlere Gehörknöchelchen leitet die Schwingungen vom Hammer zum Steigbügel."),
  knochen("gehoerknoechelchen", 2, 8, "stapes", "Steigbügel", "Stapes",
    "Er ist mit etwa 3 mm der kleinste Knochen des Körpers. Er überträgt die Schwingungen auf das Innenohr."),
];

function wirbel(
  kurz: string, nr: number, klasse: Klasse, de: string, la: string, text: string,
): Teil {
  return knochen("wirbelsaeule", 1, klasse, `vertebra-${kurz}${nr}`, de, la, text);
}
const hals = (nr: number, la: string, text: string) =>
  wirbel("c", nr, 10, `${nr}. Halswirbel`, `Vertebra cervicalis ${la}`, text);
const brust = (nr: number, la: string, text: string) =>
  wirbel("t", nr, nr === 1 ? 8 : 10, `${nr}. Brustwirbel`, `Vertebra thoracica ${la}`, text);
const lende = (nr: number, la: string, text: string) =>
  wirbel("l", nr, nr === 1 || nr === 5 ? 8 : 10, `${nr}. Lendenwirbel`, `Vertebra lumbalis ${la}`, text);

const WIRBELSAEULE: Teil[] = [
  wirbel("c", 1, 8, "1. Halswirbel (Atlas)", "Atlas (Vertebra cervicalis I)",
    "Der ringförmige Atlas trägt den Kopf. Im Gelenk zwischen ihm und dem Schädel nickst du."),
  wirbel("c", 2, 8, "2. Halswirbel (Axis)", "Axis (Vertebra cervicalis II)",
    "Er hat einen Zahn, der nach oben in den Atlas ragt. Um diesen Zapfen drehst du den Kopf."),
  hals(3, "III", "Durch Löcher in seinen Querfortsätzen zieht auf jeder Seite eine Schlagader zum Gehirn. Er ist der erste Halswirbel mit der üblichen Wirbelform."),
  hals(4, "IV", "Er liegt in der Mitte der Halswirbelsäule. Seine seitlichen Löcher schützen die Wirbelschlagadern."),
  hals(5, "V", "Er hilft, den Hals zu beugen und zu strecken. Auch durch ihn ziehen die Wirbelschlagadern zum Kopf."),
  hals(6, "VI", "Er ist meist der unterste Halswirbel, durch dessen seitliche Löcher die Wirbelschlagadern laufen."),
  wirbel("c", 7, 10, "7. Halswirbel", "Vertebra prominens (Vertebra cervicalis VII)",
    "Sein langer Dornfortsatz steht hervor. Du kannst ihn unten im Nacken gut tasten."),
  brust(1, "I", "Er ist der oberste Brustwirbel und trägt das erste Rippenpaar."),
  brust(2, "II", "An ihm setzt das zweite Rippenpaar an. Er gehört zum oberen Brustkorb."),
  brust(3, "III", "Er trägt das dritte Rippenpaar. Sein Dornfortsatz zeigt schräg nach unten."),
  brust(4, "IV", "Mit ihm ist das vierte Rippenpaar gelenkig verbunden."),
  brust(5, "V", "An ihm sitzt das fünfte Rippenpaar. Hinter dem Wirbelkörper schützt sein Bogen das Rückenmark."),
  brust(6, "VI", "Er trägt das sechste Rippenpaar und liegt hinter dem Herzen."),
  brust(7, "VII", "Mit ihm ist das siebte Rippenpaar verbunden, das letzte mit eigenem Weg zum Brustbein."),
  brust(8, "VIII", "An ihm setzt das achte Rippenpaar an, dessen Knorpel nicht direkt zum Brustbein reicht."),
  brust(9, "IX", "Er trägt das neunte Rippenpaar im unteren Teil des Brustkorbs."),
  brust(10, "X", "An ihm sitzt das zehnte Rippenpaar, das unterste am Rippenbogen."),
  brust(11, "XI", "Er trägt das elfte Rippenpaar, das vorn frei endet."),
  brust(12, "XII", "Er ist der unterste Brustwirbel und trägt das zwölfte Rippenpaar. Unter ihm beginnt die Lendenwirbelsäule."),
  lende(1, "I", "Er ist der oberste Lendenwirbel. Ungefähr hier endet bei Erwachsenen das Rückenmark."),
  lende(2, "II", "Unterhalb dieser Höhe verlaufen im Wirbelkanal vor allem lange Nervenwurzeln."),
  lende(3, "III", "Er liegt in der Mitte der Lendenwirbelsäule, die sich nach vorn wölbt."),
  lende(4, "IV", "Er trägt sehr viel Gewicht und liegt etwa auf Höhe der oberen Beckenkante."),
  lende(5, "V", "Der unterste freie Wirbel sitzt auf dem Kreuzbein. Er gehört zu den am stärksten belasteten Wirbeln."),
  knochen("wirbelsaeule", 1, 6, "os-sacrum", "Kreuzbein", "Os sacrum",
    "Es besteht aus fünf verwachsenen Wirbeln. Es verbindet die Wirbelsäule mit den beiden Hüftbeinen."),
  knochen("wirbelsaeule", 1, 6, "os-coccygis", "Steißbein", "Os coccygis",
    "Das untere Ende der Wirbelsäule aus wenigen kleinen Wirbeln. An ihm setzen Bänder und Muskeln des Beckenbodens an."),
];

function rippe(nr: number, la: string, text: string): Teil {
  const klasse: Klasse = nr === 1 || nr === 7 ? 6 : nr >= 11 ? 8 : 10;
  return knochen("brustkorb", 2, klasse, `costa-${nr}`, `${nr}. Rippe`, `Costa ${la}`, text);
}

const BRUSTKORB: Teil[] = [
  rippe(1, "I", "Eine echte Rippe: kurz, stark gebogen und unter dem Schlüsselbein versteckt. Über sie ziehen große Gefäße zum Arm."),
  rippe(2, "II", "Eine echte Rippe. Sie setzt an einer tastbaren Kante des Brustbeins an, deshalb zählt man von ihr aus die Rippen."),
  rippe(3, "III", "Eine echte Rippe, die mit eigenem Knorpel am Brustbein ansetzt. Sie schützt die Lunge."),
  rippe(4, "IV", "Eine echte Rippe im oberen Brustkorb. Ihr Knorpel macht die Verbindung zum Brustbein federnd."),
  rippe(5, "V", "Eine echte Rippe vor Lunge und Herz. Beim Einatmen wird sie von Muskeln angehoben."),
  rippe(6, "VI", "Eine echte Rippe, deren Knorpel das untere Ende des Brustbeinkörpers erreicht."),
  rippe(7, "VII", "Die unterste echte Rippe mit eigenem Weg zum Brustbein. Sie ist meist die längste Rippe."),
  rippe(8, "VIII", "Eine falsche Rippe: Ihr Knorpel hängt nicht direkt am Brustbein, sondern am Knorpel der Rippe darüber."),
  rippe(9, "IX", "Eine falsche Rippe, die über Knorpel mit der achten verbunden ist und den Rippenbogen mitbildet."),
  rippe(10, "X", "Die unterste falsche Rippe am Rippenbogen. Ihr Knorpel schließt sich an den der neunten an."),
  rippe(11, "XI", "Eine freie Rippe: Sie endet vorn in der Bauchwand, ohne das Brustbein oder andere Rippen zu erreichen."),
  rippe(12, "XII", "Die unterste und kürzeste freie Rippe. Im Rücken liegt sie hinter der Niere und schützt sie ein wenig."),
  knochen("brustkorb", 1, 6, "sternum", "Brustbein", "Sternum",
    "Ein flacher Knochen vorn in der Mitte des Brustkorbs. An ihm setzen die Schlüsselbeine und die oberen Rippen an."),
];

const ARM: Teil[] = [
  knochen("schulter-arm", 2, 6, "clavicula", "Schlüsselbein", "Clavicula",
    "Es verbindet das Brustbein mit dem Schulterblatt und hält die Schulter seitlich auf Abstand. Bei Stürzen bricht es leicht."),
  knochen("schulter-arm", 2, 6, "scapula", "Schulterblatt", "Scapula",
    "Ein flacher, dreieckiger Knochen am oberen Rücken. Er trägt die Gelenkpfanne für den Oberarm."),
  knochen("schulter-arm", 2, 6, "humerus", "Oberarmknochen", "Humerus",
    "Er reicht vom Schultergelenk bis zum Ellenbogen. An ihm setzen die großen Armmuskeln an."),
  knochen("schulter-arm", 2, 6, "radius", "Speiche", "Radius",
    "Der Unterarmknochen auf der Daumenseite. Beim Umwenden der Hand dreht er sich um die Elle."),
  knochen("schulter-arm", 2, 6, "ulna", "Elle", "Ulna",
    "Der Unterarmknochen auf der Seite des kleinen Fingers. Sein oberes Ende ist die Spitze des Ellenbogens."),
];

const handwurzel = (id: string, de: string, la: string, text: string) => knochen("hand", 2, 10, id, de, la, text);
const mittelhand = (nr: number, la: string, text: string) =>
  knochen("hand", 2, nr === 1 || nr === 5 ? 8 : 10, `os-metacarpale-${nr}`, `${nr}. Mittelhandknochen`, `Os metacarpale ${la}`, text);

/** Ein Finger- oder Zehenglied; `nr` 1 = Daumen oder Großzehe. */
function glied(art: "proximalis" | "media" | "distalis", ort: "manus" | "pedis", nr: number, text: string): Teil {
  const hand = ort === "manus";
  const name = { proximalis: "Grundglied", media: "Mittelglied", distalis: "Endglied" }[art];
  const von = hand
    ? ["des Daumens", "des Zeigefingers", "des Mittelfingers", "des Ringfingers", "des kleinen Fingers"]
    : ["der Großzehe", "der 2. Zehe", "der 3. Zehe", "der 4. Zehe", "der Kleinzehe"];
  return knochen(hand ? "hand" : "fuss", 2, hand && nr <= 2 ? 8 : 10,
    `phalanx-${art}-${ort}-${nr}`, `${name} ${von[nr - 1]}`,
    `Phalanx ${art} digiti ${["I", "II", "III", "IV", "V"][nr - 1]} ${ort}`, text);
}

const HAND: Teil[] = [
  handwurzel("os-scaphoideum", "Kahnbein der Hand", "Os scaphoideum",
    "Ein Handwurzelknochen auf der Daumenseite, nah an der Speiche. Von allen Handwurzelknochen bricht er am häufigsten."),
  handwurzel("os-lunatum", "Mondbein", "Os lunatum",
    "Ein mondsichelförmiger Handwurzelknochen. Er bildet zusammen mit seinen Nachbarn das Gelenk zur Speiche."),
  handwurzel("os-triquetrum", "Dreiecksbein", "Os triquetrum",
    "Ein Handwurzelknochen auf der Seite des kleinen Fingers. Auf ihm liegt vorn das Erbsenbein."),
  handwurzel("os-pisiforme", "Erbsenbein", "Os pisiforme",
    "Ein kleiner, runder Knochen, der in der Sehne eines Beugemuskels der Hand liegt (Musculus flexor carpi ulnaris)."),
  handwurzel("os-trapezium", "Großes Vieleckbein", "Os trapezium",
    "Es bildet mit dem 1. Mittelhandknochen das Sattelgelenk, das den Daumen so beweglich macht."),
  handwurzel("os-trapezoideum", "Kleines Vieleckbein", "Os trapezoideum",
    "Ein kleiner Handwurzelknochen, an dem der 2. Mittelhandknochen fest ansetzt."),
  handwurzel("os-capitatum", "Kopfbein", "Os capitatum",
    "Der größte Handwurzelknochen. Er liegt in der Mitte der Handwurzel vor dem 3. Mittelhandknochen."),
  handwurzel("os-hamatum", "Hakenbein", "Os hamatum",
    "Es hat zur Handfläche hin einen kleinen Haken und trägt den 4. und 5. Mittelhandknochen."),
  mittelhand(1, "I", "Er gehört zum Daumen. Sein Sattelgelenk erlaubt, den Daumen den anderen Fingern gegenüberzustellen."),
  mittelhand(2, "II", "Er führt zum Zeigefinger und ist meist der längste Mittelhandknochen."),
  mittelhand(3, "III", "Er liegt in der Mitte der Hand und führt zum Mittelfinger."),
  mittelhand(4, "IV", "Er führt zum Ringfinger. Sein vorderes Ende bildet einen Knöchel an der Faust."),
  mittelhand(5, "V", "Er liegt an der Handkante und führt zum kleinen Finger."),
  glied("proximalis", "manus", 1, "Es bildet mit dem 1. Mittelhandknochen das Grundgelenk des Daumens."),
  glied("proximalis", "manus", 2, "Es beginnt am Knöchel und ist der unterste Knochen des Zeigefingers."),
  glied("proximalis", "manus", 3, "Es ist der unterste und längste Knochen des Mittelfingers."),
  glied("proximalis", "manus", 4, "Es ist der unterste Knochen des Ringfingers. Hier sitzt meist ein Fingerring."),
  glied("proximalis", "manus", 5, "Es ist der unterste Knochen des kleinen Fingers. An seinem Grundgelenk kannst du den Finger abspreizen."),
  glied("media", "manus", 2, "Es liegt zwischen den beiden Beugegelenken des Zeigefingers."),
  glied("media", "manus", 3, "Es ist der mittlere Knochen des Mittelfingers. Ein Daumen hat kein solches Glied."),
  glied("media", "manus", 4, "Es verbindet im Ringfinger das Grundglied mit dem Endglied."),
  glied("media", "manus", 5, "Es ist der kurze mittlere Knochen des kleinen Fingers."),
  glied("distalis", "manus", 1, "Es bildet die Daumenspitze und stützt den Daumennagel. Es folgt direkt auf das Grundglied."),
  glied("distalis", "manus", 2, "Es bildet die Spitze des Zeigefingers, mit der du tippst und tastest."),
  glied("distalis", "manus", 3, "Es bildet die Spitze des Mittelfingers und stützt dessen Nagel."),
  glied("distalis", "manus", 4, "Es ist der vorderste Knochen des Ringfingers und gibt der Fingerbeere Halt."),
  glied("distalis", "manus", 5, "Es bildet die Spitze des kleinen Fingers unter dem Nagel."),
];

const BEIN: Teil[] = [
  knochen("becken-bein", 2, 6, "os-coxae", "Hüftbein", "Os coxae",
    "Es ist aus Darmbein, Sitzbein und Schambein verwachsen. Es trägt die Gelenkpfanne für den Oberschenkel.", "Hüftknochen"),
  knochen("becken-bein", 2, 6, "femur", "Oberschenkelknochen", "Femur",
    "Er ist der längste und kräftigste Knochen des Körpers und reicht von der Hüfte bis zum Knie."),
  knochen("becken-bein", 2, 6, "patella", "Kniescheibe", "Patella",
    "Sie liegt vorn am Knie in der Sehne des großen Oberschenkelmuskels. Sie schützt das Gelenk und verbessert die Hebelwirkung."),
  knochen("becken-bein", 2, 6, "tibia", "Schienbein", "Tibia",
    "Der kräftige Unterschenkelknochen auf der Innenseite. Er trägt das Körpergewicht und bildet den inneren Knöchel."),
  knochen("becken-bein", 2, 6, "fibula", "Wadenbein", "Fibula",
    "Der dünne Knochen außen am Unterschenkel. Er trägt wenig Gewicht und bildet den äußeren Knöchel."),
];

const fusswurzel = (klasse: Klasse, id: string, de: string, la: string, text: string, alltag?: string) =>
  knochen("fuss", 2, klasse, id, de, la, text, alltag);
const mittelfuss = (nr: number, la: string, text: string) =>
  knochen("fuss", 2, nr === 1 || nr === 5 ? 8 : 10, `os-metatarsale-${nr}`, `${nr}. Mittelfußknochen`, `Os metatarsale ${la}`, text);

const FUSS: Teil[] = [
  fusswurzel(8, "talus", "Sprungbein", "Talus",
    "Es bildet mit Schienbein und Wadenbein das obere Sprunggelenk und gibt das Körpergewicht an den Fuß weiter."),
  fusswurzel(6, "calcaneus", "Fersenbein", "Calcaneus",
    "Der größte Fußwurzelknochen bildet die Ferse. An ihm setzt die Achillessehne an.", "Ferse"),
  fusswurzel(8, "os-naviculare", "Kahnbein des Fußes", "Os naviculare",
    "Es liegt an der Innenseite zwischen Sprungbein und den drei Keilbeinen und stützt das Längsgewölbe."),
  fusswurzel(8, "os-cuneiforme-mediale", "Inneres Keilbein (Fuß)", "Os cuneiforme mediale",
    "Das größte der drei Keilbeine des Fußes. Vor ihm liegt der 1. Mittelfußknochen."),
  fusswurzel(8, "os-cuneiforme-intermedium", "Mittleres Keilbein (Fuß)", "Os cuneiforme intermedium",
    "Das kleinste der drei Keilbeine des Fußes. Vor ihm liegt der 2. Mittelfußknochen."),
  fusswurzel(8, "os-cuneiforme-laterale", "Äußeres Keilbein (Fuß)", "Os cuneiforme laterale",
    "Es liegt neben dem Würfelbein. Vor ihm setzt der 3. Mittelfußknochen an."),
  fusswurzel(8, "os-cuboideum", "Würfelbein", "Os cuboideum",
    "Es liegt an der Außenseite des Fußes zwischen Fersenbein und den beiden äußeren Mittelfußknochen."),
  mittelfuss(1, "I", "Der dickste Mittelfußknochen führt zur Großzehe. Beim Abstoßen trägt er viel Gewicht."),
  mittelfuss(2, "II", "Er führt zur 2. Zehe und ist zwischen den Keilbeinen fest eingefügt."),
  mittelfuss(3, "III", "Er liegt in der Mitte des Vorfußes und führt zur 3. Zehe."),
  mittelfuss(4, "IV", "Er führt zur 4. Zehe und stützt sich hinten auf das Würfelbein."),
  mittelfuss(5, "V", "Er liegt am äußeren Fußrand. Sein hinteres Ende kannst du dort als Höcker tasten."),
  glied("proximalis", "pedis", 1, "Es bildet mit dem 1. Mittelfußknochen das Grundgelenk der Großzehe, über das du beim Gehen abrollst."),
  glied("proximalis", "pedis", 2, "Es ist der hinterste Knochen der 2. Zehe."),
  glied("proximalis", "pedis", 3, "Es verbindet die 3. Zehe mit dem Mittelfuß."),
  glied("proximalis", "pedis", 4, "Es ist der längste Knochen der 4. Zehe und beginnt am Fußballen."),
  glied("proximalis", "pedis", 5, "Es ist der hinterste Knochen der Kleinzehe am äußeren Fußrand."),
  glied("media", "pedis", 2, "Ein kurzer Knochen in der Mitte der 2. Zehe. Die Großzehe hat kein solches Glied."),
  glied("media", "pedis", 3, "Ein kurzer Knochen zwischen Grundglied und Endglied der 3. Zehe."),
  glied("media", "pedis", 4, "Ein sehr kurzer Knochen in der Mitte der 4. Zehe."),
  glied("media", "pedis", 5, "Ein winziger Knochen der Kleinzehe. Bei vielen Menschen ist es mit dem Endglied verwachsen."),
  glied("distalis", "pedis", 1, "Es ist das kräftige vordere Ende der Großzehe und hilft beim Abstoßen."),
  glied("distalis", "pedis", 2, "Es bildet die Spitze der 2. Zehe und stützt ihren Nagel."),
  glied("distalis", "pedis", 3, "Es ist der kleine vorderste Knochen der 3. Zehe."),
  glied("distalis", "pedis", 4, "Es liegt ganz vorn in der 4. Zehe unter dem Nagel."),
  glied("distalis", "pedis", 5, "Es bildet die Spitze der Kleinzehe und ist oft sehr klein."),
];

/** Knorpel, den man am Skelett sieht. Zählt nicht zu den 206 Knochen. */
export const KNORPEL: Teil[] = [
  knochen("brustkorb", 2, 8, "cartilago-costalis", "Rippenknorpel", "Cartilago costalis",
    "Biegsamer Knorpel verbindet die oberen Rippen mit dem Brustbein. Dadurch kann sich der Brustkorb beim Atmen weiten."),
  knochen("wirbelsaeule", 1, 8, "discus-intervertebralis", "Zwischenwirbelscheibe", "Discus intervertebralis",
    "Ein Polster aus Knorpel zwischen zwei Wirbeln, das Stöße abfängt. Du hast 23 davon; zwischen Atlas und Axis liegt keine.", "Bandscheibe"),
];

export const KNOCHEN: Teil[] = [
  ...SCHAEDEL, ...HALS_UND_OHR, ...WIRBELSAEULE, ...BRUSTKORB, ...ARM, ...HAND, ...BEIN, ...FUSS,
];
