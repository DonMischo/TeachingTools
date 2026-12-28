/**
 * Aufgaben zu Mond, Finsternissen und Jahreszeiten.
 *
 * Zwei Sorten: »Stell-Aufgaben« prüfen die Bühne (der Mond steht richtig, die
 * Achse ist passend gekippt), Fragen prüfen das Warum. Gelöste Ids liegen beim
 * übrigen Forschungsstand (`Fortschritt.geloest`) und gehen an die Sitzung.
 */
import { phase, ORTE, type Ort, type PhasenId } from "./himmel";
import { beiNeumond, jedenMonat, regieBild, type Regie } from "./finsternis";
import { NEIGUNG_ERDE, deklination, mittag, tageslaenge } from "./jahreszeiten";

export type Himmelsblatt = "mond" | "finsternis" | "jahreszeiten";

interface Basis { id: string; blatt: Himmelsblatt; icon: string; titel: string }

export interface Stellaufgabe<Z> extends Basis {
  art: "stellen";
  auftrag: string;
  /** Hinweis, wenn es nicht klappt */
  tipp: string;
  /** Was man daran sieht — erscheint nach dem Lösen */
  erklaerung: string;
  pruefe: (z: Z) => boolean;
}

export interface Frage extends Basis {
  art: "frage";
  frage: string;
  /** die erste ist richtig; gemischt wird beim Anzeigen */
  antworten: string[];
  erklaerung: string;
}

// ── Mond ──

/** Stand der Mondbühne: Phasenwinkel, 0° = Neumond, gegen den Uhrzeigersinn. */
export interface MondStand { winkel: number }

const stelle = (id: string, icon: string, ziel: PhasenId, auftrag: string, tipp: string, erklaerung: string): Stellaufgabe<MondStand> => ({
  id, blatt: "mond", icon, art: "stellen", titel: auftrag.replace(/^Stell /, "").replace(/\.$/, ""), auftrag, tipp, erklaerung,
  pruefe: z => phase(z.winkel).id === ziel,
});

export const MOND_AUFGABEN: Stellaufgabe<MondStand>[] = [
  stelle("mond-voll", "🌕", "voll", "Stell den Vollmond ein.",
    "Bei Vollmond schaust du von der Erde aus genau auf die beleuchtete Hälfte. Wo muss der Mond dann stehen?",
    "Sonne, Erde, Mond: in dieser Reihenfolge. Die Sonne steht dir im Rücken, darum siehst du die ganze helle Hälfte."),
  stelle("mond-neu", "🌑", "neu", "Stell den Neumond ein.",
    "Bei Neumond zeigt die beleuchtete Hälfte von uns weg.",
    "Der Mond steht zwischen Erde und Sonne. Hell ist er trotzdem: nur schaut die helle Hälfte zur Sonne und nicht zu uns."),
  stelle("mond-halb-zu", "🌓", "viertel-1", "Stell den zunehmenden Halbmond ein.",
    "Der Mond läuft von oben gesehen gegen den Uhrzeigersinn. Zunehmend heißt: nach Neumond, vor Vollmond.",
    "Der Winkel Sonne–Erde–Mond ist 90°. Bei uns ist beim zunehmenden Mond die rechte Seite hell."),
  stelle("mond-sichel-ab", "🌘", "sichel-ab", "Stell die abnehmende Sichel ein.",
    "Abnehmend: nach Vollmond. Eine Sichel: der Mond steht schon wieder fast vor der Sonne.",
    "Diese Sichel siehst du nur frühmorgens im Osten, kurz bevor die Sonne aufgeht."),
];

export const MOND_FRAGEN: Frage[] = [
  {
    id: "mond-schatten", blatt: "mond", icon: "🤔", art: "frage", titel: "Wer macht die Phasen?",
    frage: "Warum sehen wir vom Halbmond nur die Hälfte?",
    antworten: [
      "Wir schauen von der Seite auf seine beleuchtete Hälfte.",
      "Der Schatten der Erde fällt auf ihn.",
      "Wolken im All verdecken einen Teil.",
      "Er leuchtet selbst, aber nur auf einer Seite.",
    ],
    erklaerung: "Die Sonne beleuchtet immer genau eine Hälfte des Mondes. Wie viel wir davon sehen, hängt nur davon ab, wo er steht. Der Erdschatten trifft ihn nur bei einer Mondfinsternis, und die gibt es höchstens dreimal im Jahr.",
  },
  {
    id: "mond-rueckseite", blatt: "mond", icon: "🌗", art: "frage", titel: "Die Rückseite",
    frage: "Warum sehen wir nie die Rückseite des Mondes?",
    antworten: [
      "Er dreht sich in derselben Zeit um sich selbst, in der er um die Erde läuft.",
      "Er dreht sich überhaupt nicht.",
      "Die Rückseite ist immer dunkel.",
      "Die Erde dreht sich genau mit ihm mit.",
    ],
    erklaerung: "Eine Drehung je Umlauf: das heißt gebundene Rotation. Dunkel ist die Rückseite nicht, bei Neumond scheint dort überall die Sonne.",
  },
  {
    id: "mond-aufgang", blatt: "mond", icon: "⏰", art: "frage", titel: "Jeden Tag später",
    frage: "Der Mond geht jeden Tag rund 50 Minuten später auf. Woran liegt das?",
    antworten: [
      "Er ist auf seiner Bahn ein Stück weitergelaufen; die Erde muss sich etwas länger drehen, bis er wieder zu sehen ist.",
      "Die Erde dreht sich jeden Tag ein wenig langsamer.",
      "Die Tage werden im Lauf des Jahres kürzer.",
      "Er entfernt sich jeden Tag ein Stück von uns.",
    ],
    erklaerung: "In 24 Stunden schafft der Mond rund 13° auf seiner Bahn. Die Erde dreht sich 15° je Stunde: sie braucht also knapp eine Stunde, um ihn einzuholen.",
  },
];

// ── Finsternisse ──

export const FINSTERNIS_AUFGABEN: Stellaufgabe<Regie>[] = [
  {
    id: "finster-ohne", blatt: "finsternis", icon: "🌑", art: "stellen", titel: "Neumond ohne Finsternis",
    auftrag: "Stell einen Neumond ein, bei dem der Schatten an der Erde vorbeigeht.",
    tipp: "Schieb den Mond vor die Sonne und dreh dann die Bahn: der Mond muss über oder unter der Erdbahnebene stehen.",
    erklaerung: "So ist es fast immer: der Schatten geht über oder unter der Erde vorbei. Die Mondbahn ist um 5° gegen die Erdbahn gekippt.",
    pruefe: r => r.neigung >= 4 && beiNeumond(r) && regieBild(r).sonne.art === "keine",
  },
  {
    id: "finster-sonne", blatt: "finsternis", icon: "🌞", art: "stellen", titel: "Totale Sonnenfinsternis",
    auftrag: "Dreh eine totale Sonnenfinsternis.",
    tipp: "Die Knotenlinie muss zur Sonne zeigen, und der Mond muss erdnah sein. Sonst ist er zu klein, um die Sonne ganz zu verdecken.",
    erklaerung: "Der Kernschatten ist am Boden höchstens rund 270 km breit. Nur wer genau darin steht, sieht die Sonne ganz verschwinden.",
    pruefe: r => regieBild(r).sonne.art === "total",
  },
  {
    id: "finster-ring", blatt: "finsternis", icon: "💍", art: "stellen", titel: "Ringförmige Sonnenfinsternis",
    auftrag: "Dreh eine ringförmige Sonnenfinsternis: der Mond mitten vor der Sonne, und trotzdem bleibt ein Ring.",
    tipp: "Wann wirkt der Mond am Himmel am kleinsten?",
    erklaerung: "Erdfern erscheint der Mond kleiner als die Sonne. Die Spitze seines Kernschattens endet, bevor sie die Erde erreicht.",
    pruefe: r => regieBild(r).sonne.art === "ringfoermig",
  },
  {
    id: "finster-mond", blatt: "finsternis", icon: "🌕", art: "stellen", titel: "Totale Mondfinsternis",
    auftrag: "Dreh eine totale Mondfinsternis.",
    tipp: "Der Mond muss hinter die Erde, mitten in ihren Kernschatten.",
    erklaerung: "Der Mond wird nicht schwarz, sondern rot: die Lufthülle der Erde lenkt ein wenig rotes Licht in den Schatten. Zu sehen ist das überall, wo gerade Nacht ist.",
    pruefe: r => regieBild(r).mond.art === "total",
  },
  {
    id: "finster-teil", blatt: "finsternis", icon: "🌖", art: "stellen", titel: "Partielle Mondfinsternis",
    auftrag: "Dreh eine partielle Mondfinsternis: nur ein Teil des Mondes taucht in den Kernschatten.",
    tipp: "Bleib bei Vollmond und dreh die Knotenlinie nur ein kleines Stück aus der Richtung zur Sonne.",
    erklaerung: "Der Rand des Erdschattens auf dem Mond ist immer ein Stück Kreis. Daran erkannte schon Aristoteles, dass die Erde eine Kugel ist.",
    pruefe: r => regieBild(r).mond.art === "partiell",
  },
  {
    id: "finster-immer", blatt: "finsternis", icon: "🎬", art: "stellen", titel: "Finsternis in jedem Monat",
    auftrag: "Verändere die Mondbahn so, dass es bei jedem Neumond eine Sonnenfinsternis gäbe.",
    tipp: "Was sorgt denn dafür, dass der Schatten meistens vorbeigeht?",
    erklaerung: "Ohne die Kippung lägen Sonne, Mond und Erde bei jedem Neumond auf einer Linie. Die 5° machen Finsternisse selten.",
    pruefe: r => jedenMonat(r.neigung),
  },
];

export const FINSTERNIS_FRAGEN: Frage[] = [
  {
    id: "finster-warum", blatt: "finsternis", icon: "🤔", art: "frage", titel: "Warum so selten?",
    frage: "Neumond ist jeden Monat. Warum gibt es nicht jeden Monat eine Sonnenfinsternis?",
    antworten: [
      "Die Mondbahn ist gekippt: meistens geht der Schatten über oder unter der Erde vorbei.",
      "Der Mond ist meistens zu weit von der Erde weg.",
      "Meistens ist es bei uns gerade Nacht.",
      "Der Mond wirft nur im Sommer einen Schatten.",
    ],
    erklaerung: "Eine Finsternis klappt nur, wenn Neu- oder Vollmond in der Nähe eines Knotens eintritt, also dort, wo die Mondbahn die Ebene der Erdbahn kreuzt. Das passiert etwa alle sechs Monate.",
  },
  {
    id: "finster-wer", blatt: "finsternis", icon: "🌍", art: "frage", titel: "Wer sieht was?",
    frage: "Warum hat fast jeder schon eine totale Mondfinsternis gesehen, aber kaum jemand eine totale Sonnenfinsternis?",
    antworten: [
      "Der Erdschatten ist breit und die halbe Erde sieht zu; der Kernschatten des Mondes ist am Boden nur ein schmaler Streifen.",
      "Totale Mondfinsternisse gibt es jeden Monat.",
      "Die Sonne ist bei uns meistens hinter Wolken.",
      "Sonnenfinsternisse gibt es nur am Äquator.",
    ],
    erklaerung: "Beide Arten sind etwa gleich selten. In Deutschland war die letzte totale Sonnenfinsternis am 11. August 1999, die nächste kommt am 3. September 2081.",
  },
];

// ── Jahreszeiten ──

export interface JahresStand { tag: number; neigung: number; ort: Ort }

const ort = (id: string) => ORTE.find(o => o.id === id)!;
const TROMSO = ort("tromso"), KAPSTADT = ort("kapstadt"), ERFURT = ort("erfurt");

export const JAHRES_AUFGABEN: Stellaufgabe<JahresStand>[] = [
  {
    id: "jahr-mitternacht", blatt: "jahreszeiten", icon: "🌞", art: "stellen", titel: "Mitternachtssonne",
    auftrag: "Finde für Tromsø einen Tag, an dem die Sonne gar nicht untergeht — mit der echten Achse (23,4°).",
    tipp: "Tromsø liegt nördlich des Polarkreises. Wann ist der Nordpol am weitesten zur Sonne gekippt?",
    erklaerung: "Rund um den 21. Juni dreht sich Tromsø im Kreis, ohne je in den Erdschatten zu kommen. Im Dezember ist es umgekehrt: Polarnacht.",
    pruefe: z => z.ort.id === TROMSO.id && Math.abs(z.neigung - NEIGUNG_ERDE) < 1 && tageslaenge(TROMSO.breite, deklination(z.tag, z.neigung)) >= 24,
  },
  {
    id: "jahr-gleich", blatt: "jahreszeiten", icon: "⚖️", art: "stellen", titel: "Überall zwölf Stunden",
    auftrag: "Finde einen Tag, an dem Tag und Nacht überall auf der Erde gleich lang sind — mit der echten Achse.",
    tipp: "Dann zeigt die Achse weder zur Sonne hin noch von ihr weg. Das gibt es zweimal im Jahr.",
    erklaerung: "Am 20. März und am 23. September geht die Grenze zwischen Tag und Nacht genau durch beide Pole. Gekippt ist die Achse dann genauso, nur eben zur Seite.",
    pruefe: z => Math.abs(z.neigung - NEIGUNG_ERDE) < 1 && Math.abs(deklination(z.tag, z.neigung)) < 1,
  },
  {
    id: "jahr-kapstadt", blatt: "jahreszeiten", icon: "🏖️", art: "stellen", titel: "Sommer in Kapstadt",
    auftrag: "Bring Kapstadt in den Hochsommer: der Tag soll dort mehr als 14 Stunden dauern — mit der echten Achse.",
    tipp: "Kapstadt liegt auf der Südhalbkugel. Was ist dort, wenn bei uns Winter ist?",
    erklaerung: "Weihnachten am Strand: die Jahreszeiten sind auf der Südhalbkugel vertauscht. Mit dem Abstand zur Sonne lässt sich das nicht erklären, denn der ist für beide Halbkugeln gleich.",
    pruefe: z => z.ort.id === KAPSTADT.id && Math.abs(z.neigung - NEIGUNG_ERDE) < 1 && tageslaenge(KAPSTADT.breite, deklination(z.tag, z.neigung)) > 14,
  },
  {
    id: "jahr-ohne", blatt: "jahreszeiten", icon: "🧪", art: "stellen", titel: "Erde ohne Jahreszeiten",
    auftrag: "Bau eine Erde ohne Jahreszeiten.",
    tipp: "Lass alles, wie es ist, und ändere nur die eine Sache, von der die Jahreszeiten kommen.",
    erklaerung: "Mit gerader Achse ist jeder Tag wie der andere. Der Abstand zur Sonne schwankt immer noch um 5 Millionen Kilometer, aber davon merkt man kaum etwas.",
    pruefe: z => z.neigung <= 1,
  },
  {
    id: "jahr-zenit", blatt: "jahreszeiten", icon: "🔝", art: "stellen", titel: "Senkrecht über Erfurt",
    auftrag: "Verändere die Erde so, dass in Erfurt mittags die Sonne senkrecht am Himmel steht.",
    tipp: "Senkrecht steht die Sonne nur zwischen den Wendekreisen. Wie weit müsste der Wendekreis nach Norden rücken?",
    erklaerung: "Der Wendekreis liegt immer auf der Breite, die der Neigung entspricht. Erst ab 51° reicht er bis Erfurt, und der Polarkreis läge dann bei 39°: Erfurt hätte im Winter Polarnacht.",
    pruefe: z => z.ort.id === ERFURT.id && mittag(ERFURT.breite, deklination(z.tag, z.neigung)).hoehe >= 89,
  },
];

export const JAHRES_FRAGEN: Frage[] = [
  {
    id: "jahr-abstand", blatt: "jahreszeiten", icon: "🤔", art: "frage", titel: "Nah und trotzdem kalt",
    frage: "Am 3. Januar ist die Erde der Sonne am nächsten. Warum ist bei uns trotzdem Winter?",
    antworten: [
      "Die Nordhalbkugel ist von der Sonne weggekippt: flaches Licht und kurze Tage.",
      "Die Sonne scheint im Januar schwächer.",
      "Die Wärme braucht ein halbes Jahr bis zur Erde.",
      "Der Schnee kühlt die Erde ab.",
    ],
    erklaerung: "Der Abstand ändert die Strahlung übers Jahr nur um knapp 7 %. Die schiefe Achse macht in Erfurt aus derselben Sonne im Juni gut fünfmal so viel Energie wie im Dezember.",
  },
  {
    id: "jahr-flach", blatt: "jahreszeiten", icon: "🔦", art: "frage", titel: "Schräges Licht",
    frage: "Warum wärmt die Wintersonne auch mittags weniger?",
    antworten: [
      "Ihr Licht fällt flach ein und verteilt sich auf mehr Boden.",
      "Sie ist im Winter weiter weg.",
      "Sie hat im Winter eine niedrigere Temperatur.",
      "Kalte Luft lässt kein Licht durch.",
    ],
    erklaerung: "Steht die Sonne nur 15° hoch, muss sich ein Quadratmeter Licht auf fast vier Quadratmeter Boden verteilen. Probier es mit einer Taschenlampe.",
  },
];

/** Die »Wo bin ich?«-Post zählt als eine Aufgabe je Stufe. */
export const POST_AUFGABEN: Basis[] = [
  { id: "post-1", blatt: "jahreszeiten", icon: "📮", titel: "Wo bin ich? (Datum bekannt)" },
  { id: "post-2", blatt: "jahreszeiten", icon: "📬", titel: "Wo bin ich? (Datum gesucht)" },
];
/** Fünf Mondziele auf der Karte gefunden. */
export const KARTEN_AUFGABE: Basis = { id: "mond-karte", blatt: "mond", icon: "🗺️", titel: "Mondkarte: fünf Ziele gefunden" };

export const HIMMELSAUFGABEN: Basis[] = [
  ...MOND_AUFGABEN, ...MOND_FRAGEN, KARTEN_AUFGABE,
  ...FINSTERNIS_AUFGABEN, ...FINSTERNIS_FRAGEN,
  ...JAHRES_AUFGABEN, ...JAHRES_FRAGEN, ...POST_AUFGABEN,
];
export const aufgabenVon = (blatt: Himmelsblatt) => HIMMELSAUFGABEN.filter(a => a.blatt === blatt);
