/**
 * Das erfundene Netz der Suchwerkstatt: 39 Seiten, alles ausgedacht (Domains auf .example, Personen und
 * Firmen gibt es nicht). Die Sachaussagen über Tiere, Mond und Fahrrad stimmen; die Stadt Eulenbach,
 * die Mondsonde »Lunaris« und alle Helmmarken sind frei erfunden.
 *
 * Aufbau: Igel (Kern), Mond, Fahrrad/Helm, Bienen, Maus. Dazu drei Anzeigen, ein paar falsche und
 * veraltete Seiten (jeweils mit einer neueren, die widerspricht) und zwei Waisenseiten, auf die nie jemand verlinkt.
 */
import type { Art, Lizenz, Seite, Stand, Zweck } from "./typen";

type Extra = { art?: Art; lizenz?: Lizenz; autor?: string | null; zweck?: Zweck; stand?: Stand; kinder?: boolean; anzeige?: number };

const s = (id: string, domain: string, pfad: string, titel: string, text: string, links: string[], datum: string, e: Extra = {}): Seite => ({
  id, domain, pfad, titel, text, links, datum,
  art: e.art ?? "artikel", lizenz: e.lizenz ?? "unbekannt", autor: e.autor ?? null, zweck: e.zweck ?? "erklaeren",
  stand: e.stand ?? "ok",
  ...(e.kinder ? { kinder: true } : {}),
  ...(e.anzeige !== undefined ? { anzeige: { gebot: e.anzeige } } : {}),
});

const WB = "wissensbuch.example";
const REDAKTION = "Redaktion Wissensbuch";

export const SEITEN: Seite[] = [
  // ── Igel ────────────────────────────────────────────────────────────────────────────────────
  s("ig-lexikon", WB, "igel", "Der Igel",
    "Der Igel ist ein Säugetier und gehört zu den Insektenfressern. Er frisst Käfer, Würmer und Schnecken. Ein Igel hat etwa 8000 Stacheln. Igel sind keine Nagetiere. Im Winter halten sie Winterschlaf.",
    ["ig-winter", "ig-futter", "ma-tier", "ig-foto"], "2025-03-14", { lizenz: "frei", autor: REDAKTION, kinder: true }),
  s("ig-winter", WB, "igel-winterschlaf", "Winterschlaf beim Igel",
    "Igel halten Winterschlaf, meist von November bis März. Dabei sinkt die Körpertemperatur stark und das Herz schlägt nur noch selten. Damit ein Igel den Winter übersteht, braucht er im Herbst genug Fett.",
    ["ig-lexikon", "ig-futter", "ig-foto-alt", "ig-video"], "2024-11-02", { lizenz: "frei", autor: REDAKTION, kinder: true }),
  s("ig-futter", "igelfreunde.example", "futter", "Was dürfen Igel fressen?",
    "Igel im Herbst füttern: Katzenfutter aus der Dose und frisches Wasser sind erlaubt. Milch vertragen Igel nicht, sie bekommen davon Durchfall. Auch Brot und Obst sind ungeeignet.",
    ["ig-lexikon", "ig-garten", "ig-winter"], "2023-10-05", { lizenz: "geschuetzt", autor: "Tilda Brandmeier", kinder: true }),
  s("ig-garten", "igelfreunde.example", "garten", "Igelfreundlicher Garten",
    "Lass im Garten eine wilde Ecke mit Laub und Reisig stehen. Ein Igelhaus aus Holz bietet Schutz. Vorsicht beim Rasenmähen: Dort schlafen manchmal Igel.",
    ["ig-lexikon", "ig-foto", "ig-shop", "ta-garten", "ig-zaehlung"], "2022-04-20", { lizenz: "geschuetzt", autor: "Tilda Brandmeier", kinder: true }),
  s("ig-foto", "fotobox.example", "igel-im-laub", "Igel im Laub (Foto)",
    "Foto: Ein Igel sitzt im Herbstlaub. Das Bild darf mit Nennung des Fotografen frei verwendet werden.",
    ["ig-lexikon"], "2024-10-11", { art: "bild", lizenz: "frei", autor: "Jonte Ahrens", kinder: true }),
  s("ig-foto-alt", "fotobox.example", "igel-im-schnee", "Igel im Schnee (Foto)",
    "Foto eines Igels im Schnee. Alle Rechte vorbehalten, die Nutzung ist nur mit Erlaubnis des Fotografen gestattet.",
    ["ig-winter"], "2023-01-15", { art: "bild", lizenz: "geschuetzt", autor: "Jonte Ahrens" }),
  s("ig-video", "videohain.example", "igel-in-der-nacht", "Igel in der Nacht (Video)",
    "Ein Film begleitet einen Igel bei der nächtlichen Suche nach Schnecken im Garten. Der Film dauert vier Minuten.",
    ["ig-lexikon"], "2025-06-01", { art: "video", lizenz: "unbekannt", autor: "Lena Okafor" }),
  s("ig-milch", "schnellwissen.example", "igel-milch", "Igel lieben Milch! Das beste Futter",
    "Geheimtipp: Stell Igeln im Herbst eine Schale Milch hin. Igel lieben Milch und werden davon richtig stark. Das weiß doch jeder!",
    ["ig-shop", "ig-blog"], "2021-09-09", { zweck: "meinung", stand: "falsch" }),
  s("ig-nager", "fragenforum.example", "igel-nagetiere", "Sind Igel Nagetiere?",
    "Frage: Sind Igel Nagetiere? Antwort von nutzer77: Ich glaube schon, sie haben ja Zähne. Antwort von tierfan: Nein, Igel haben keine Nagezähne, aber ich bin nicht sicher.",
    ["ig-milch"], "2020-02-11", { art: "forum", autor: "nutzer77", zweck: "meinung", stand: "falsch" }),
  s("ig-alt", "tierreport.example", "igelzaehlung-2012", "Igel in Eulenbach: Zählung 2012",
    "Die Stadt Eulenbach hat im Jahr 2012 ihre Igel gezählt: 300 Tiere. Der Bestand gilt als stabil.",
    ["ig-zaehlung", "ig-lexikon"], "2012-06-18", { autor: "Redaktion Tierreport", stand: "veraltet" }),
  s("ig-zaehlung", "tierreport.example", "igelzaehlung-2025", "Igelzählung 2025: Nur noch 120 Igel",
    "Im Jahr 2025 wurden in Eulenbach nur noch 120 Igel gezählt. Seit der Zählung von 2012 hat sich die Zahl mehr als halbiert. Schuld sind fehlende Verstecke und viele Gärten ohne wilde Ecken.",
    ["ig-alt", "ig-lexikon", "ig-garten"], "2025-08-30", { autor: "Mara Lindqvist" }),
  s("ig-shop", "igelhaus-shop.example", "igelhaus", "Igelhaus kaufen: jetzt 20 % sparen!",
    "Das Igelhaus Komfort aus Holz: für jeden Igel das passende Haus. Jetzt bestellen und 20 Prozent Rabatt auf Igelhäuser und Igelfutter sichern. Nur solange der Vorrat reicht!",
    ["ig-garten"], "2026-11-20", { art: "shop", zweck: "verkaufen", anzeige: 5 }),
  s("ig-blog", "gartenglueck.example", "mein-igel-hans", "Mein Igel Hans im Garten",
    "In meinem Garten wohnt jedes Jahr ein Igel. Ich finde, Igel sind die besten Tiere. Abends füttere ich ihn mit Katzenfutter, dann kommt er jeden Abend.",
    ["ig-futter", "ig-garten", "ig-milch", "ig-nager"], "2024-09-02", { autor: "Rosi K.", zweck: "meinung" }),
  s("ta-garten", "gartenglueck.example", "tiere-im-garten", "Tiere im Garten: Wer krabbelt da?",
    "In vielen Gärten leben Igel, Mäuse, Bienen und Hummeln. Wer ihnen Verstecke und blühende Pflanzen anbietet, hat bald viele Gäste.",
    ["ig-garten", "bi-hummel", "ma-kinder", "ig-blog", "bi-sterben"], "2023-05-20", { autor: "Rosi K." }),

  // ── Mond ────────────────────────────────────────────────────────────────────────────────────
  s("mo-lexikon", WB, "mond", "Der Mond",
    "Der Mond umkreist die Erde in etwa 27 Tagen. Er leuchtet nicht selbst, sondern spiegelt das Licht der Sonne. Die Mondphasen entstehen, weil wir je nach Stellung des Mondes mehr oder weniger von seiner beleuchteten Seite sehen.",
    ["mo-fernglas", "mo-foto", "mo-video", "mo-forum", "mo-mission-neu"], "2025-01-10", { lizenz: "frei", autor: REDAKTION, kinder: true }),
  s("mo-fernglas", "sternwarte-eulenbach.example", "mond-fernglas", "Den Mond mit dem Fernglas beobachten",
    "Schon mit einem Fernglas siehst du auf dem Mond Krater und dunkle Ebenen. Am besten klappt es bei Halbmond, denn dann werfen die Berge tiefe Schatten.",
    ["mo-lexikon", "mo-mission-alt"], "2024-02-12", { autor: "Ole Brandt" }),
  s("mo-forum", "mondfans-forum.example", "vollmond-schlaf", "Schlafen wir bei Vollmond schlecht?",
    "Viele schreiben: Bei Vollmond schlafe ich schlecht. Einen Beweis dafür gibt es kaum. Meine Oma schwört trotzdem darauf.",
    ["mo-lexikon"], "2019-07-07", { art: "forum", autor: "nachteule_12", zweck: "meinung" }),
  s("mo-video", "videohain.example", "mondphasen", "Mondphasen erklärt (Video)",
    "Der Film zeigt in drei Minuten, wie der Mond um die Erde wandert und warum er jeden Abend anders aussieht.",
    ["mo-lexikon", "mo-video-alt"], "2023-05-05", { art: "video", lizenz: "frei", autor: "Lena Okafor", kinder: true }),
  s("mo-video-alt", "videohain.example", "mond-in-60-sekunden", "Der Mond in 60 Sekunden (Video)",
    "Ein Kurzfilm: Der Mond im Schnelldurchlauf, von Neumond bis Vollmond.",
    ["mo-video"], "2018-03-03", { art: "video", lizenz: "unbekannt", autor: "Lena Okafor" }),
  s("mo-foto", "fotobox.example", "vollmond-ueber-dem-wald", "Vollmond über dem Wald (Foto)",
    "Foto: Der Vollmond steht über einem dunklen Wald. Das Bild ist frei nutzbar, wenn der Fotograf genannt wird.",
    ["mo-lexikon"], "2022-11-20", { art: "bild", lizenz: "frei", autor: "Jonte Ahrens", kinder: true }),
  s("mo-mission-alt", "sternwarte-eulenbach.example", "lunaris-start", "Mondsonde Lunaris: Start 2024 geplant",
    "Die Mondsonde Lunaris soll im Jahr 2024 starten und am Südpol des Mondes landen.",
    ["mo-lexikon"], "2022-03-01", { autor: "Ole Brandt", stand: "veraltet" }),
  s("mo-mission-neu", "raumblick.example", "lunaris-gelandet", "Lunaris ist gelandet",
    "Die Mondsonde Lunaris ist im Mai 2025 am Südpol des Mondes gelandet. Sie hat keine Menschen an Bord, sondern Messgeräte.",
    ["mo-lexikon", "mo-mission-alt"], "2025-06-02", { autor: "Pia Sandmann" }),

  // ── Fahrrad und Helm ────────────────────────────────────────────────────────────────────────
  s("fa-helm", WB, "fahrradhelm", "Der Fahrradhelm",
    "Ein Helm schützt den Kopf bei einem Sturz. Er muss richtig sitzen: Der Helm liegt waagerecht auf der Stirn und der Kinnriemen ist fest. Nach einem Sturz sollte man den Helm ersetzen.",
    ["fa-kinder", "fa-test", "fa-pruefung"], "2024-05-14", { lizenz: "frei", autor: REDAKTION, kinder: true }),
  s("fa-test", "radwelt.example", "helmtest-2025", "Helmtest 2025: Drei Kinderhelme im Vergleich",
    "Wir haben drei Helme für Kinder getestet. Testsieger ist der Helm Piccolo Zwei, er wiegt nur 220 Gramm. Der frühere Testsieger Rolli Star schneidet 2025 nur noch mittelmäßig ab.",
    ["fa-test-alt", "fa-helm"], "2025-04-02", { autor: "Finn Raabe" }),
  s("fa-test-alt", "radwelt.example", "helmtest-2014", "Helmtest 2014: Testsieger Rolli Star",
    "Im Test von 2014 hat der Helm Rolli Star am besten abgeschnitten. Testsieger ist der Rolli Star, er sitzt gut und schützt zuverlässig.",
    ["fa-deal"], "2014-05-06", { autor: "Finn Raabe", stand: "veraltet" }),
  s("fa-deal", "helmdeal.example", "angebot", "Fahrradhelm kaufen: Testsieger jetzt 30 % billiger",
    "Nur heute: Der Helm Rolli Star mit 30 Prozent Rabatt. Helme für Kinder und Erwachsene günstig bestellen!",
    ["fa-test-alt"], "2026-11-25", { art: "shop", zweck: "verkaufen", anzeige: 3 }),
  s("fa-pruefung", "eulenbach-stadt.example", "fahrradpruefung", "Fahrradprüfung in Eulenbach 2026",
    "Die Fahrradprüfung für die Klassen 4 findet im Mai statt. Die Anmeldung läuft über die Schule. Die Prüfung führt über Radwege im Stadtteil. Bring deinen Helm mit.",
    ["fa-pdf", "fa-helm"], "2026-01-15", { autor: "Stadt Eulenbach" }),
  s("fa-pdf", "eulenbach-stadt.example", "radwegekarte.pdf", "Radwegekarte Eulenbach (PDF)",
    "Alle Radwege der Stadt Eulenbach auf einer Karte, mit Tempo-30-Zonen und Fahrradstraßen.",
    ["fa-pruefung"], "2025-03-10", { art: "pdf", lizenz: "frei", autor: "Stadt Eulenbach" }),
  s("fa-kinder", "kinderwiese.example", "radfahren", "Sicher Rad fahren: Regeln für Kinder",
    "Schau vor dem Abbiegen über die Schulter und gib ein Zeichen. Trage immer einen Helm und prüfe Bremsen und Licht.",
    ["fa-helm", "fa-pruefung"], "2023-03-08", { autor: "Redaktion Kinderwiese", kinder: true }),

  // ── Bienen ──────────────────────────────────────────────────────────────────────────────────
  s("bi-lexikon", WB, "honigbiene", "Die Honigbiene",
    "Honigbienen leben in einem Volk mit einer Königin. Im Sommer können bis zu 50000 Bienen in einem Stock wohnen. Sie sammeln Nektar und machen daraus Honig. Eine Biene sticht nur einmal.",
    ["bi-hummel", "bi-wespe"], "2024-06-02", { lizenz: "frei", autor: REDAKTION, kinder: true }),
  s("bi-hummel", "kinderwiese.example", "hummeln", "Hummeln: dicke Brummer",
    "Hummeln sind mit den Bienen verwandt. Sie bauen kleine Nester im Boden und stechen fast nie. Sie machen nur wenig Honig.",
    ["bi-lexikon", "bi-wespe"], "2023-06-14", { autor: "Redaktion Kinderwiese", kinder: true }),
  s("bi-wespe", "kinderwiese.example", "wespen", "Wespen sind nicht böse",
    "Wespen fangen Fliegen und Raupen für ihre Brut. Wespen haben keinen Honig. Bleib ruhig, dann stechen sie selten.",
    ["bi-lexikon"], "2023-07-21", { autor: "Redaktion Kinderwiese", kinder: true }),
  s("bi-honig-shop", "honigtopf.example", "honig-bestellen", "Echter Honig direkt vom Imker: jetzt bestellen!",
    "Unser Honig: goldgelb, mild und regional. Bestellen Sie heute und sparen Sie beim ersten Glas Honig.",
    ["bi-lexikon"], "2026-10-30", { art: "shop", zweck: "verkaufen", anzeige: 4 }),
  s("bi-sterben", "schnellwissen.example", "bienen-sterben-aus", "Bienen sterben aus: In fünf Jahren gibt es keine mehr",
    "Schock: Bald gibt es keine Bienen mehr! Alle Bienen sterben in fünf Jahren aus. Kauf jetzt Honig, solange es ihn noch gibt.",
    ["bi-honig-shop"], "2015-04-01", { zweck: "werben", stand: "falsch" }),

  // ── Maus (Tier oder Computer?) ──────────────────────────────────────────────────────────────
  s("ma-tier", WB, "hausmaus", "Die Hausmaus",
    "Die Hausmaus ist ein kleines Nagetier. Mäuse haben scharfe Schneidezähne und sind meist nachts unterwegs. Wildmäuse sind keine Kuscheltiere, denn sie vermehren sich schnell.",
    ["ma-kinder", "ig-lexikon", "ma-computer"], "2023-02-02", { lizenz: "frei", autor: REDAKTION, kinder: true }),
  s("ma-kinder", "kinderwiese.example", "maeuse", "Mäuse im Garten",
    "Feldmäuse bauen Gänge unter der Erde. Eulen und Füchse fressen gern Mäuse.",
    ["ma-tier", "ta-garten"], "2022-09-09", { autor: "Redaktion Kinderwiese", kinder: true }),
  s("ma-computer", "compiwelt.example", "maus-test", "Computer-Maus im Test: drei Mäuse",
    "Wir testen drei Computermäuse mit Kabel für den Schulcomputer. Die günstige Maus hat zwei Tasten und ein Mausrad. Für den Computer reicht sie völlig.",
    ["ma-tier"], "2025-02-17", { autor: "Sven Kloth" }),

  // ── Waisen: Auf diese Seiten zeigt kein einziger Link ───────────────────────────────────────
  s("wa-igel", "gartenglueck.example", "igel-2009", "Igel-Tipps von 2009",
    "Alte Tipps für den Igelgarten aus dem Jahr 2009. Stell Igeln im Herbst ruhig Milch hin!",
    ["ig-lexikon"], "2009-08-01", { zweck: "meinung", stand: "falsch" }),
  s("wa-quiz", "kinderwiese.example", "mondquiz", "Neu: Das Mondquiz",
    "Ganz neue Seite mit zehn Fragen zum Mond. Noch hat kein anderer Link auf diese Seite gezeigt.",
    ["mo-lexikon"], "2026-11-30", { autor: "Redaktion Kinderwiese", kinder: true }),
];

export const SEITE = new Map(SEITEN.map(x => [x.id, x]));

/** Seiten, die die Suchmaschine von Anfang an kennt; von hier aus krabbelt sie los. */
export const STARTSEITEN = ["ig-lexikon", "mo-lexikon", "fa-helm", "bi-lexikon", "ma-tier"];

/** Namen der Seiten für Auswahllisten. */
export const titelVon = (id: string) => SEITE.get(id)?.titel ?? id;
