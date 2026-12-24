/**
 * Die Nerven der Sim »Anatomie«: Hirnnerven, Rückenmarksnerven und ihre Geflechte.
 * Gehirn und Rückenmark stehen in organe.ts, Sehnerv und Gesichtsnerv bei Auge und Ohr.
 */
import type { Klasse, Region, Teil } from "./typen";

const n = (region: Region, klasse: Klasse, id: string, de: string, la: string, text: string, alltag?: string): Teil =>
  ({ id, de, la, ...(alltag && { alltag }), system: "nerven", ebene: "nerven", region, anzahl: 2, klasse, text });

export const NERVEN: Teil[] = [
  // Hirnnerven, I bis XII
  n("gehirn", 10, "nervi-olfactorii", "Riechnerv", "Nervus olfactorius", "Der 1. Hirnnerv. Er leitet Gerüche aus der Nase zum Gehirn. Zu sehen sind Riechkolben und Riechstrang."),
  n("auge", 10, "nervus-oculomotorius", "Augenbewegungsnerv", "Nervus oculomotorius", "Der 3. Hirnnerv. Er steuert die meisten Augenmuskeln, hebt das Oberlid und verengt die Pupille."),
  n("auge", 10, "nervus-trochlearis", "Augenrollnerv", "Nervus trochlearis", "Der 4. Hirnnerv und der dünnste. Er steuert nur einen einzigen Muskel, den oberen schrägen Augenmuskel."),
  n("gesicht", 8, "nervus-trigeminus", "Drillingsnerv", "Nervus trigeminus", "Der 5. Hirnnerv. Er teilt sich in drei Äste und meldet, was du im Gesicht, an den Zähnen und im Mund fühlst."),
  n("auge", 10, "nervus-ophthalmicus", "Augenast des Drillingsnervs", "Nervus ophthalmicus", "Er meldet Berührung und Schmerz von Stirn, Auge und Nasenrücken."),
  n("gesicht", 10, "nervus-maxillaris", "Oberkieferast des Drillingsnervs", "Nervus maxillaris", "Er meldet, was du an Wange, Oberlippe und oberen Zähnen fühlst."),
  n("gesicht", 10, "nervus-mandibularis", "Unterkieferast des Drillingsnervs", "Nervus mandibularis", "Er meldet, was du an Kinn und unteren Zähnen fühlst, und steuert die Kaumuskeln."),
  n("auge", 10, "nervus-abducens", "Augenabziehnerv", "Nervus abducens", "Der 6. Hirnnerv. Er steuert den Muskel, der das Auge nach außen dreht."),
  n("ohr", 10, "nervus-vestibulocochlearis", "Hör- und Gleichgewichtsnerv", "Nervus vestibulocochlearis", "Der 8. Hirnnerv. Er leitet die Signale aus Schnecke und Bogengängen zum Hirnstamm."),
  n("hals", 10, "nervus-glossopharyngeus", "Zungen-Rachen-Nerv", "Nervus glossopharyngeus", "Der 9. Hirnnerv. Er meldet bitteren Geschmack hinten auf der Zunge und hilft beim Schlucken."),
  n("hals", 8, "nervus-vagus", "Vagusnerv", "Nervus vagus", "Der 10. Hirnnerv wandert bis in den Bauch. Er beruhigt das Herz und regt die Verdauung an, wenn du dich ausruhst."),
  n("hals", 10, "nervus-accessorius", "Akzessoriusnerv", "Nervus accessorius", "Der 11. Hirnnerv. Er steuert den Kopfwender und den Trapezmuskel, zum Beispiel beim Schulterzucken."),
  n("hals", 10, "nervus-hypoglossus", "Zungennerv", "Nervus hypoglossus", "Der 12. Hirnnerv. Er bewegt die Zunge beim Sprechen und Schlucken."),
  // Rückenmarksnerven und Rumpf
  n("ruecken", 8, "nervi-spinales", "Rückenmarksnerven", "Nervi spinales", "31 Paare verlassen den Wirbelkanal zwischen den Wirbeln. Sie leiten Befehle zu den Muskeln und Empfindungen zurück."),
  n("ruecken", 10, "truncus-sympathicus", "Grenzstrang", "Truncus sympathicus", "Eine Kette aus Nervenknoten neben der Wirbelsäule. Sie schaltet den Körper bei Aufregung auf Leistung."),
  n("hals", 10, "plexus-cervicalis", "Halsgeflecht", "Plexus cervicalis", "Es versorgt die Haut am Hals und viele Halsmuskeln."),
  n("rumpf", 10, "nervus-phrenicus", "Zwerchfellnerv", "Nervus phrenicus", "Er kommt aus dem Hals und steuert das Zwerchfell. Ohne ihn könntest du kaum atmen. Beim Schluckauf feuert er ungewollt."),
  n("rumpf", 10, "nervi-intercostales", "Zwischenrippennerven", "Nervi intercostales", "Sie laufen am Unterrand der Rippen und steuern die Atemmuskeln dazwischen."),
  // Arm
  n("schulter-arm", 8, "plexus-brachialis", "Armgeflecht", "Plexus brachialis", "Fünf Rückenmarksnerven verflechten sich hinter dem Schlüsselbein. Daraus entstehen alle Nerven des Arms."),
  n("schulter-arm", 10, "nervus-axillaris", "Achselnerv", "Nervus axillaris", "Er zieht hinten um den Oberarmkopf und steuert den Deltamuskel."),
  n("schulter-arm", 10, "nervus-musculocutaneus", "Muskel-Haut-Nerv", "Nervus musculocutaneus", "Er steuert den Bizeps und fühlt an der Außenseite des Unterarms."),
  n("schulter-arm", 8, "nervus-radialis", "Speichennerv", "Nervus radialis", "Er windet sich um den Oberarmknochen. Er streckt Ellenbogen, Hand und Finger."),
  n("schulter-arm", 8, "nervus-medianus", "Mittelarmnerv", "Nervus medianus", "Er läuft durch den engen Karpaltunnel in die Hand. Mit ihm greifst und fühlst du mit Daumen, Zeige- und Mittelfinger."),
  n("schulter-arm", 6, "nervus-ulnaris", "Ellennerv", "Nervus ulnaris", "Er liegt am Ellenbogen direkt unter der Haut. Stößt du dort an, kribbelt es bis in den kleinen Finger.", "Musikknochen-Nerv"),
  // Bein
  n("becken-bein", 10, "plexus-lumbosacralis", "Bein-Becken-Geflecht", "Plexus lumbosacralis", "Die Nerven der Lendenwirbel und des Kreuzbeins verflechten sich hier. Daraus entstehen die Nerven des Beins."),
  n("becken-bein", 8, "nervus-femoralis", "Oberschenkelnerv", "Nervus femoralis", "Er steuert den vierköpfigen Schenkelstrecker. Beim Kniesehnenreflex läuft das Signal über ihn."),
  n("becken-bein", 10, "nervus-saphenus", "Innerer Hautnerv des Beins", "Nervus saphenus", "Er fühlt an der Innenseite des Unterschenkels bis zum Fuß."),
  n("becken-bein", 10, "nervus-obturatorius", "Hüftlochnerv", "Nervus obturatorius", "Er zieht durch ein Loch im Hüftbein und steuert die Muskeln, die das Bein nach innen ziehen."),
  n("becken-bein", 6, "nervus-ischiadicus", "Ischiasnerv", "Nervus ischiadicus", "Der dickste und längste Nerv des Körpers, etwa so dick wie dein kleiner Finger. Er zieht hinten am Oberschenkel hinab."),
  n("becken-bein", 8, "nervus-tibialis", "Schienbeinnerv", "Nervus tibialis", "Er steuert die Wadenmuskeln und fühlt an der Fußsohle. Mit ihm stellst du dich auf die Zehenspitzen."),
  n("becken-bein", 8, "nervus-fibularis-communis", "Wadenbeinnerv", "Nervus fibularis communis", "Er liegt außen am Knie dicht unter der Haut und hebt den Fuß. Drückst du beim Übereinanderschlagen der Beine darauf, schläft der Fuß ein."),
];

/** Das 3D-Modell hat nur die Nerven der Augenhöhle; alle anderen sind vereinfacht nachgebaut (scripts/anatomie/nerven_nachbau.py). */
const IM_MODELL = ["nervus-oculomotorius", "nervus-trochlearis", "nervus-ophthalmicus"];
export const NACHGEBAUT_NERVEN = [...NERVEN.map(t => t.id).filter(id => !IM_MODELL.includes(id)), "nervus-facialis"];
