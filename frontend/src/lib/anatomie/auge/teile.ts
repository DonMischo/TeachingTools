/**
 * Alle benannten Teile der Augenbilder (ohne die drei Knochen der Augenhöhle, die bei den Knochen stehen).
 */
import type { Ebene, Klasse, System, Teil } from "../typen";

const t = (id: string, de: string, la: string, system: System, ebene: Ebene, klasse: Klasse, text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system, ebene, region: "auge", anzahl: 2, klasse, text, ...mehr });

export const AUGE_TEILE: Teil[] = [
  // Augapfel
  t("sclera", "Lederhaut", "Sclera", "sinne", "organe", 6, "Die feste Außenhaut des Augapfels. Ihr vorderer Teil ist das »Weiße im Auge«. Sie gibt ihm die Form, schützt das Innere und trägt die Augenmuskeln."),
  t("cornea", "Hornhaut", "Cornea", "sinne", "organe", 6, "Das klare, gewölbte Fenster vorn am Auge. Sie bricht das Licht am stärksten und bündelt es so auf die Netzhaut."),
  t("tunica-conjunctiva", "Bindehaut", "Tunica conjunctiva", "sinne", "organe", 8, "Eine dünne Schleimhaut auf dem Weißen des Auges und auf der Innenseite der Lider. Sie hält die Oberfläche feucht."),
  t("choroidea", "Aderhaut", "Choroidea", "gefaesse", "gefaesse", 8, "Die Schicht voller Blutgefäße zwischen Lederhaut und Netzhaut. Sie versorgt die Sinneszellen mit Sauerstoff und Nährstoffen."),
  t("retina", "Netzhaut", "Retina", "sinne", "organe", 6, "Hier sitzen die Sinneszellen: Stäbchen für Hell und Dunkel, Zapfen für Farben. Sie wandeln Licht in Nervensignale um."),
  t("macula-lutea", "Gelber Fleck", "Macula lutea", "sinne", "organe", 8, "Die Stelle der Netzhaut gegenüber der Pupille mit besonders vielen Zapfen. Mit ihr siehst du am schärfsten."),
  t("fovea-centralis", "Sehgrube", "Fovea centralis", "sinne", "organe", 10, "Eine kleine Vertiefung mitten im Gelben Fleck. Hier stehen nur Zapfen dicht an dicht: der Punkt des schärfsten Sehens."),
  t("discus-nervi-optici", "Blinder Fleck", "Discus nervi optici", "nerven", "nerven", 8, "Hier verlässt der Sehnerv das Auge. An dieser Stelle gibt es keine Sinneszellen, darum siehst du dort nichts."),
  t("nervus-opticus", "Sehnerv", "Nervus opticus", "nerven", "nerven", 6, "Er leitet die Signale der Netzhaut zum Gehirn. Er besteht aus ungefähr einer Million Nervenfasern."),
  t("vagina-nervi-optici", "Sehnervscheide", "Vagina nervi optici", "nerven", "nerven", 10, "Die feste Hülle um den Sehnerv. Sie setzt die Häute des Gehirns bis zum Augapfel fort."),
  t("arteria-centralis-retinae", "Zentralarterie der Netzhaut", "Arteria centralis retinae", "gefaesse", "gefaesse", 10, "Sie läuft im Sehnerv ins Auge und bringt sauerstoffreiches Blut zu den inneren Schichten der Netzhaut."),
  t("vena-centralis-retinae", "Zentralvene der Netzhaut", "Vena centralis retinae", "gefaesse", "gefaesse", 10, "Sie führt das verbrauchte Blut der Netzhaut durch den Sehnerv wieder aus dem Auge heraus."),
  t("corpus-ciliare", "Ziliarkörper", "Corpus ciliare", "sinne", "organe", 10, "Ein Ring rund um die Linse. Er bildet das Kammerwasser und hält die Linsenbänder."),
  t("musculus-ciliaris", "Ziliarmuskel", "Musculus ciliaris", "muskeln", "muskeln", 8, "Zieht er sich zusammen, lockern sich die Linsenbänder und die Linse wird runder. So stellst du auf Nahes scharf."),
  t("lens", "Linse", "Lens", "sinne", "organe", 6, "Ein klarer, elastischer Körper hinter der Pupille. Er ändert seine Form, damit Nahes und Fernes scharf werden."),
  t("capsula-lentis", "Linsenkapsel", "Capsula lentis", "sinne", "organe", 10, "Die dünne, elastische Hülle der Linse. An ihr setzen die Linsenbänder an."),
  t("zonula-ciliaris", "Linsenbänder", "Zonula ciliaris", "sinne", "organe", 8, "Feine Fasern, an denen die Linse aufgehängt ist. Sind sie gespannt, ziehen sie die Linse flach."),
  t("iris", "Regenbogenhaut", "Iris", "sinne", "organe", 6, "Der farbige Ring im Auge. Ihre Muskeln machen die Pupille enger oder weiter und regeln so, wie viel Licht hineinfällt."),
  t("pupilla", "Pupille", "Pupilla", "sinne", "organe", 6, "Die Öffnung in der Mitte der Regenbogenhaut, durch die Licht ins Auge fällt. Bei Helligkeit wird sie eng, im Dunkeln weit."),
  t("camera-anterior", "Vordere Augenkammer", "Camera anterior bulbi", "sinne", "organe", 8, "Der Raum zwischen Hornhaut und Regenbogenhaut. Er ist mit klarem Kammerwasser gefüllt."),
  t("camera-posterior", "Hintere Augenkammer", "Camera posterior bulbi", "sinne", "organe", 10, "Der schmale Raum zwischen Regenbogenhaut und Linse. Hier entsteht Kammerwasser, das durch die Pupille nach vorn fließt."),
  t("sinus-venosus-sclerae", "Schlemm-Kanal", "Sinus venosus sclerae", "gefaesse", "gefaesse", 10, "Ein feiner Ringkanal am Rand der Hornhaut. Durch ihn fließt das Kammerwasser ab, damit der Augendruck gleich bleibt."),
  t("corpus-vitreum", "Glaskörper", "Corpus vitreum", "sinne", "organe", 6, "Die klare, gallertige Masse, die den größten Teil des Augapfels füllt. Sie hält das Auge in Form."),
  // Muskeln und Sehnen
  t("musculus-rectus-superior", "Oberer gerader Augenmuskel", "Musculus rectus superior", "muskeln", "muskeln", 8, "Er setzt oben am Augapfel an und dreht den Blick vor allem nach oben."),
  t("musculus-rectus-inferior", "Unterer gerader Augenmuskel", "Musculus rectus inferior", "muskeln", "muskeln", 8, "Er setzt unten am Augapfel an und dreht den Blick vor allem nach unten."),
  t("musculus-rectus-lateralis", "Äußerer gerader Augenmuskel", "Musculus rectus lateralis", "muskeln", "muskeln", 8, "Er zieht den Blick zur Seite, von der Nase weg. Dafür hat er einen eigenen Hirnnerv."),
  t("musculus-levator-palpebrae-superioris", "Lidheber", "Musculus levator palpebrae superioris", "muskeln", "muskeln", 10, "Er läuft über dem Augapfel nach vorn ins Oberlid und hebt es, wenn du die Augen öffnest."),
  t("musculus-obliquus-inferior", "Unterer schräger Augenmuskel", "Musculus obliquus inferior", "muskeln", "muskeln", 10, "Er kommt vom vorderen Boden der Augenhöhle. Er rollt das Auge nach außen und hebt den Blick."),
  t("musculus-obliquus-superior", "Oberer schräger Augenmuskel", "Musculus obliquus superior", "muskeln", "muskeln", 10, "Seine Sehne läuft durch eine kleine Schlaufe wie über eine Rolle. Er rollt das Auge nach innen und senkt den Blick."),
  t("anulus-tendineus-communis", "Sehnenring", "Anulus tendineus communis", "muskeln", "muskeln", 10, "Ein Ring aus Sehnengewebe hinten in der Augenhöhle. Hier entspringen die vier geraden Augenmuskeln."),
  // Lider, Haut und Umgebung
  t("palpebra-superior", "Oberlid", "Palpebra superior", "haut", "haut", 6, "Es schützt das Auge und verteilt beim Blinzeln die Tränenflüssigkeit wie ein Scheibenwischer."),
  t("palpebra-inferior", "Unterlid", "Palpebra inferior", "haut", "haut", 6, "Die untere Hautfalte vor dem Auge. Sie schützt es von unten und hält die Tränenflüssigkeit am Auge."),
  t("musculus-orbicularis-oculi", "Ringmuskel des Auges", "Musculus orbicularis oculi", "muskeln", "muskeln", 10, "Er liegt ringförmig um das Auge in den Lidern. Mit ihm kneifst und schließt du die Augen.",
    { muskel: { ursprung: "innerer Augenwinkel", ansatz: "Lider und Haut um das Auge", bewegung: "schließt die Augen" } }),
  t("tarsus", "Lidplatte", "Tarsus", "haut", "haut", 10, "Eine feste Platte aus Bindegewebe, die das Lid stützt. Ihre Drüsen geben einen Fettfilm ab, damit Tränen nicht so schnell verdunsten."),
  t("cilia", "Wimpern", "Cilia", "haut", "haut", 6, "Die Härchen am Lidrand halten Staub ab. Berührt sie etwas, schließt sich das Auge von selbst."),
  t("supercilium", "Augenbraue", "Supercilium", "haut", "haut", 6, "Der Haarstreifen über dem Auge. Er leitet Schweiß und Regen seitlich am Auge vorbei."),
  t("cutis", "Haut", "Cutis", "haut", "haut", 10, "Sie bedeckt das Gesicht. Rund um das Auge ist sie besonders dünn."),
  t("corpus-adiposum-orbitae", "Fettpolster der Augenhöhle", "Corpus adiposum orbitae", "sinne", "organe", 10, "Weiches Fett rund um Augapfel, Muskeln und Sehnerv. Es polstert das Auge und lässt es leicht gleiten."),
  t("sinus-frontalis", "Stirnhöhle", "Sinus frontalis", "atmung", "organe", 10, "Ein luftgefüllter Hohlraum im Stirnbein, der mit der Nase verbunden ist. Bei Schnupfen kann er sich entzünden."),
  t("sinus-maxillaris", "Kieferhöhle", "Sinus maxillaris", "atmung", "organe", 10, "Ein luftgefüllter Hohlraum im Oberkiefer direkt unter der Augenhöhle. Er ist mit der Nase verbunden."),
  t("lobus-frontalis", "Stirnlappen des Großhirns", "Lobus frontalis", "nerven", "organe", 10, "Der vordere Teil des Großhirns liegt über der Augenhöhle. Er ist wichtig zum Planen, Entscheiden und Sprechen."),
  t("glandula-lacrimalis", "Tränendrüse", "Glandula lacrimalis", "sinne", "organe", 6, "Sie liegt oben außen in der Augenhöhle und bildet die Tränenflüssigkeit, die das Auge spült und feucht hält."),
  t("caruncula-lacrimalis", "Tränenwärzchen", "Caruncula lacrimalis", "sinne", "organe", 10, "Der kleine rosa Höcker im inneren Augenwinkel. Er enthält feine Drüsen."),
  t("plica-semilunaris", "Halbmondfalte", "Plica semilunaris conjunctivae", "sinne", "organe", 10, "Eine kleine Falte der Bindehaut im inneren Augenwinkel. Sie ist ein Rest des dritten Augenlids, das viele Tiere haben."),
  t("punctum-lacrimale", "Tränenpünktchen", "Punctum lacrimale", "sinne", "organe", 10, "Winzige Öffnungen an Ober- und Unterlid nahe der Nase. Durch sie fließt die Tränenflüssigkeit in die Nase ab."),
];
