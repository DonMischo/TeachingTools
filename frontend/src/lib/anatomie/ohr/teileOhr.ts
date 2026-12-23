/**
 * Benannte Teile des äußeren Ohrs, des Mittelohrs, des Innenohrs und seiner Umgebung.
 * Hammer, Amboss, Steigbügel und Schläfenbein stehen bei den Knochen.
 */
import type { Ebene, Klasse, System, Teil } from "../typen";

const t = (id: string, de: string, la: string, system: System, ebene: Ebene, klasse: Klasse, text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system, ebene, region: "ohr", anzahl: 2, klasse, text, ...mehr });

export const TEILE_OHR: Teil[] = [
  // Äußeres Ohr
  t("auricula", "Ohrmuschel", "Auricula", "sinne", "haut", 6, "Der sichtbare Teil des Ohrs. Mit ihren Falten fängt sie den Schall auf und hilft dir zu hören, ob er von vorn oder hinten kommt."),
  t("helix", "Ohrkrempe", "Helix", "sinne", "haut", 10, "Der umgebogene äußere Rand der Ohrmuschel. Ein Gerüst aus Knorpel hält ihn in Form."),
  t("anthelix", "Gegenleiste", "Antihelix", "sinne", "haut", 10, "Eine gebogene Falte innerhalb der Ohrkrempe. Sie lenkt Schallwellen mit in Richtung Gehörgang."),
  t("tragus", "Tragus", "Tragus", "sinne", "haut", 10, "Die kleine Knorpelklappe vor dem Eingang zum Gehörgang. Drückst du sie darauf, wird es deutlich leiser."),
  t("lobulus-auriculae", "Ohrläppchen", "Lobulus auriculae", "sinne", "haut", 6, "Der weiche untere Zipfel der Ohrmuschel. Er hat keinen Knorpel, nur Haut, Fett und Bindegewebe."),
  t("cartilago-auriculae", "Ohrknorpel", "Cartilago auriculae", "sinne", "organe", 10, "Der elastische Knorpel in Ohrmuschel und äußerem Gehörgang. Er gibt die Form und federt nach dem Verbiegen zurück."),
  t("meatus-acusticus-externus", "Äußerer Gehörgang", "Meatus acusticus externus", "sinne", "organe", 6, "Ein leicht gebogener Gang von der Ohrmuschel zum Trommelfell. Er leitet den Schall weiter und schützt das Trommelfell."),
  t("glandulae-ceruminosae", "Ohrschmalzdrüsen", "Glandulae ceruminosae", "sinne", "organe", 10, "Kleine Drüsen in der Haut des Gehörgangs. Ihr Ohrschmalz hält Staub fest, pflegt die Haut und hemmt Keime."),
  t("membrana-tympanica", "Trommelfell", "Membrana tympanica", "sinne", "organe", 6, "Ein dünnes Häutchen am Ende des Gehörgangs. Der Schall bringt es zum Schwingen, und es gibt die Schwingung an den Hammer weiter."),
  // Mittelohr
  t("cavitas-tympani", "Paukenhöhle", "Cavitas tympani", "sinne", "organe", 8, "Ein kleiner, luftgefüllter Raum hinter dem Trommelfell. Darin liegen die drei Gehörknöchelchen."),
  t("ligamenta-ossiculorum", "Bänder der Gehörknöchelchen", "Ligamenta ossiculorum auditus", "sinne", "organe", 10, "Feine Bänder, an denen die Gehörknöchelchen in der Paukenhöhle aufgehängt sind. So können sie frei schwingen."),
  t("musculus-tensor-tympani", "Trommelfellspanner", "Musculus tensor tympani", "muskeln", "tiefe-muskeln", 10, "Ein winziger Muskel, der am Hammer zieht und das Trommelfell strafft. Er dämpft zum Beispiel Kaugeräusche."),
  t("musculus-stapedius", "Steigbügelmuskel", "Musculus stapedius", "muskeln", "tiefe-muskeln", 10, "Der kleinste Skelettmuskel des Körpers. Bei lauten Tönen zieht er am Steigbügel und dämpft die Übertragung etwas."),
  t("tuba-auditiva", "Ohrtrompete", "Tuba auditiva", "sinne", "organe", 8, "Ein Gang von der Paukenhöhle zum Rachen. Beim Schlucken oder Gähnen öffnet er sich und gleicht den Luftdruck aus."),
  t("fenestra-vestibuli", "Ovales Fenster", "Fenestra vestibuli", "sinne", "organe", 8, "Eine Öffnung zum Innenohr, in der die Fußplatte des Steigbügels sitzt. Hier geht die Schwingung auf die Flüssigkeit über."),
  t("fenestra-cochleae", "Rundes Fenster", "Fenestra cochleae", "sinne", "organe", 8, "Ein dünnes Häutchen unter dem ovalen Fenster. Es wölbt sich vor und zurück, damit die Flüssigkeit im Innenohr ausweichen kann."),
  // Innenohr
  t("vestibulum", "Vorhof", "Vestibulum", "sinne", "organe", 8, "Der mittlere Raum des Innenohrs. Seine Sinnesfelder melden, wie du den Kopf neigst und ob du schneller oder langsamer wirst."),
  t("canalis-semicircularis-anterior", "Vorderer Bogengang", "Canalis semicircularis anterior", "sinne", "organe", 8, "Ein mit Flüssigkeit gefüllter Bogen des Gleichgewichtsorgans. Er spürt Drehungen des Kopfes, vor allem beim Nicken."),
  t("canalis-semicircularis-posterior", "Hinterer Bogengang", "Canalis semicircularis posterior", "sinne", "organe", 8, "Ein mit Flüssigkeit gefüllter Bogen des Gleichgewichtsorgans. Er spürt Drehungen, vor allem wenn du den Kopf zur Schulter neigst."),
  t("canalis-semicircularis-lateralis", "Seitlicher Bogengang", "Canalis semicircularis lateralis", "sinne", "organe", 8, "Der fast waagerechte Bogen des Gleichgewichtsorgans. Er spürt, wenn du den Kopf nach links oder rechts drehst."),
  t("ampullae-membranaceae", "Ampullen", "Ampullae membranaceae", "sinne", "organe", 10, "Die verdickten Enden der Bogengänge. Darin biegt die strömende Flüssigkeit feine Sinneshärchen um, wenn sich der Kopf dreht."),
  t("cochlea", "Schnecke", "Cochlea", "sinne", "organe", 6, "Das eigentliche Hörorgan mit etwa zweieinhalb Windungen. Ihre Haarzellen wandeln Schwingungen in Nervensignale um."),
  // Nerven und Umgebung
  t("nervus-cochlearis", "Hörnerv", "Nervus cochlearis", "nerven", "nerven", 6, "Er leitet die Signale aus der Schnecke zum Gehirn. Erst dort wird daraus das, was du hörst."),
  t("nervus-vestibularis", "Gleichgewichtsnerv", "Nervus vestibularis", "nerven", "nerven", 8, "Er leitet die Signale aus Vorhof und Bogengängen zum Gehirn. So weißt du auch mit geschlossenen Augen, wo oben ist."),
  t("nervus-facialis", "Gesichtsnerv", "Nervus facialis", "nerven", "nerven", 10, "Er läuft dicht am Ohr durch das Schläfenbein. Er steuert vor allem die Muskeln für deine Mimik."),
  t("lobus-temporalis", "Schläfenlappen", "Lobus temporalis", "nerven", "organe", 10, "Der Teil des Großhirns an der Seite, über dem Ohr. Hier liegt die Hörrinde, außerdem ist er wichtig für das Gedächtnis.", { region: "gehirn" }),
  t("musculus-temporalis", "Schläfenmuskel", "Musculus temporalis", "muskeln", "muskeln", 10, "Ein breiter Kaumuskel an der Seite des Kopfes. Er hebt den Unterkiefer, wenn du zubeißt."),
  t("capilli", "Kopfhaar", "Capilli", "haut", "haut", 10, "Die Haare auf der Kopfhaut. Sie schützen vor Sonne und helfen, die Wärme zu halten."),
  t("tela-subcutanea", "Unterhautfettgewebe", "Tela subcutanea", "haut", "haut", 10, "Die weiche Schicht unter der Haut mit viel Fett. Sie polstert, hält warm und speichert Energie."),
  t("glandula-parotidea", "Ohrspeicheldrüse", "Glandula parotidea", "verdauung", "organe", 10, "Die größte Speicheldrüse, sie liegt vor und unter dem Ohr. Ihr Speichel fließt durch einen Gang in den Mund."),
  t("arteria-carotis-interna", "Innere Halsschlagader", "Arteria carotis interna", "gefaesse", "gefaesse", 10, "Eine große Schlagader, die durch das Schläfenbein zieht. Sie bringt sauerstoffreiches Blut zum Gehirn und zu den Augen."),
  t("vena-jugularis-interna", "Innere Drosselvene", "Vena jugularis interna", "gefaesse", "gefaesse", 10, "Die große Vene, die das Blut aus dem Gehirn zurück in Richtung Herz führt. Sie beginnt dicht unter der Paukenhöhle."),
];
