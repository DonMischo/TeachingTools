/**
 * Die Blutgefäße der Sim »Anatomie«. Kleine Äste gehören zum Eintrag des Gefäßes, aus dem sie kommen.
 * Aorta, Hohlvenen, Lungen- und Herzkranzgefäße stehen in organe.ts, zwei Halsgefäße beim Ohr.
 */
import type { Klasse, Region, Teil } from "./typen";

const g = (anzahl: 1 | 2) => (region: Region, klasse: Klasse, id: string, de: string, la: string, text: string, alltag?: string): Teil =>
  ({ id, de, la, ...(alltag && { alltag }), system: "gefaesse", ebene: "gefaesse", region, anzahl, klasse, text });
const eins = g(1), paar = g(2);

export const ARTERIEN: Teil[] = [
  // Kopf und Hals
  paar("hals", 6, "arteria-carotis-communis", "Halsschlagader", "Arteria carotis communis", "Sie bringt Blut zu Kopf und Gehirn. Seitlich am Kehlkopf kannst du an ihr den Puls fühlen."),
  paar("hals", 10, "arteria-carotis-externa", "Äußere Halsschlagader", "Arteria carotis externa", "Sie versorgt Gesicht, Zunge und Kopfhaut. Vor dem Ohr ist ihr Endast als Puls zu tasten."),
  paar("gesicht", 10, "arteria-facialis", "Gesichtsarterie", "Arteria facialis", "Sie zieht geschlängelt über den Unterkiefer zum inneren Augenwinkel. So reißt sie nicht, wenn du den Mund weit öffnest."),
  paar("hals", 10, "arteria-vertebralis", "Wirbelarterie", "Arteria vertebralis", "Sie steigt durch Löcher in den Halswirbeln zum Gehirn auf."),
  eins("gehirn", 10, "arteria-basilaris", "Grundarterie des Gehirns", "Arteria basilaris", "Hier vereinigen sich die beiden Wirbelarterien. Sie versorgt Hirnstamm und Kleinhirn."),
  eins("gehirn", 10, "circulus-arteriosus-cerebri", "Arterienring des Gehirns", "Circulus arteriosus cerebri", "Kurze Verbindungen schließen die Hirnarterien zu einem Ring. Ist ein Zufluss verstopft, können die anderen einspringen."),
  paar("gehirn", 10, "arteria-cerebri-anterior", "Vordere Hirnarterie", "Arteria cerebri anterior", "Sie läuft zwischen den Hirnhälften über den Balken und versorgt deren Innenseite."),
  paar("gehirn", 10, "arteria-cerebri-media", "Mittlere Hirnarterie", "Arteria cerebri media", "Sie versorgt die Außenseite des Großhirns. Ein Schlaganfall trifft am häufigsten ihr Gebiet."),
  paar("gehirn", 10, "arteria-cerebri-posterior", "Hintere Hirnarterie", "Arteria cerebri posterior", "Sie versorgt den Hinterhauptlappen mit der Sehrinde."),
  paar("gehirn", 10, "arteriae-cerebelli", "Kleinhirnarterien", "Arteriae cerebelli", "Drei Arterien auf jeder Seite versorgen das Kleinhirn und Teile des Hirnstamms."),
  paar("auge", 10, "arteria-ophthalmica", "Augenarterie", "Arteria ophthalmica", "Sie zweigt von der inneren Halsschlagader ab und versorgt das Auge."),
  // Schulter und Arm
  eins("rumpf", 10, "truncus-brachiocephalicus", "Arm-Kopf-Stamm", "Truncus brachiocephalicus", "Der erste große Ast des Aortenbogens. Er teilt sich in die Schlagadern für den rechten Arm und die rechte Kopfseite."),
  paar("schulter-arm", 8, "arteria-subclavia", "Schlüsselbeinarterie", "Arteria subclavia", "Sie zieht unter dem Schlüsselbein hindurch zum Arm."),
  paar("hals", 10, "truncus-thyrocervicalis", "Schilddrüsen-Hals-Arterien", "Truncus thyrocervicalis", "Mehrere kleine Arterien für Schilddrüse, Halsmuskeln und Schulterblatt."),
  paar("rumpf", 10, "arteria-thoracica-interna", "Innere Brustarterie", "Arteria thoracica interna", "Sie läuft innen neben dem Brustbein nach unten. Bei Bypass-Operationen am Herzen wird sie oft als Umleitung benutzt."),
  paar("schulter-arm", 8, "arteria-axillaris", "Achselarterie", "Arteria axillaris", "Die Fortsetzung der Schlüsselbeinarterie in der Achsel. Ihre Äste versorgen Schulter und Brustwand."),
  paar("schulter-arm", 10, "arteria-subscapularis", "Unterschulterblattarterie", "Arteria subscapularis", "Sie versorgt die Muskeln am Schulterblatt und den breiten Rückenmuskel."),
  paar("schulter-arm", 8, "arteria-brachialis", "Oberarmarterie", "Arteria brachialis", "Sie läuft innen am Oberarm neben dem Bizeps. An ihr wird der Blutdruck gemessen."),
  paar("schulter-arm", 10, "arteria-profunda-brachii", "Tiefe Oberarmarterie", "Arteria profunda brachii", "Sie zieht hinten um den Oberarmknochen und versorgt den Trizeps."),
  paar("schulter-arm", 8, "arteria-radialis", "Speichenarterie", "Arteria radialis", "Am Handgelenk liegt sie auf der Daumenseite dicht unter der Haut. Hier fühlst du deinen Puls."),
  paar("schulter-arm", 8, "arteria-ulnaris", "Ellenarterie", "Arteria ulnaris", "Sie läuft auf der Kleinfingerseite des Unterarms zur Hand."),
  paar("schulter-arm", 10, "arteria-interossea-communis", "Zwischenknochenarterie", "Arteria interossea communis", "Sie läuft zwischen Elle und Speiche und versorgt die tiefen Muskeln des Unterarms."),
  paar("hand", 10, "arcus-palmares", "Hohlhandbögen", "Arcus palmares", "Zwei Bögen verbinden Speichen- und Ellenarterie. So bleibt die Hand versorgt, auch wenn du fest zugreifst."),
  paar("hand", 10, "arteriae-digitales-manus", "Fingerarterien", "Arteriae digitales palmares", "An jedem Finger läuft auf beiden Seiten eine Arterie bis zur Fingerspitze."),
  // Brust und Bauch
  paar("rumpf", 10, "arteriae-intercostales", "Zwischenrippenarterien", "Arteriae intercostales", "Sie laufen geschützt am Unterrand der Rippen und versorgen die Brustwand."),
  eins("rumpf", 10, "truncus-coeliacus", "Bauchhöhlenstamm", "Truncus coeliacus", "Ein kurzer, dicker Ast der Bauchaorta. Er versorgt Magen, Leber und Milz."),
  eins("rumpf", 10, "arteria-splenica", "Milzarterie", "Arteria splenica", "Sie schlängelt sich am Oberrand der Bauchspeicheldrüse zur Milz."),
  eins("rumpf", 10, "arteria-hepatica-communis", "Leberarterie", "Arteria hepatica communis", "Sie bringt sauerstoffreiches Blut zu Leber, Gallenblase und Zwölffingerdarm."),
  eins("rumpf", 10, "arteriae-gastricae", "Magenarterien", "Arteriae gastricae", "Sie umkreisen den Magen an seinem oberen und unteren Rand."),
  eins("rumpf", 10, "arteria-mesenterica-superior", "Obere Darmarterie", "Arteria mesenterica superior", "Sie versorgt den ganzen Dünndarm und die erste Hälfte des Dickdarms."),
  eins("rumpf", 10, "arteria-mesenterica-inferior", "Untere Darmarterie", "Arteria mesenterica inferior", "Sie versorgt die zweite Hälfte des Dickdarms bis zum Mastdarm."),
  paar("rumpf", 8, "arteria-renalis", "Nierenarterie", "Arteria renalis", "Durch beide Nierenarterien fließt etwa ein Fünftel des Blutes, das das Herz pumpt."),
  paar("rumpf", 10, "arteriae-suprarenales", "Nebennierenarterien", "Arteriae suprarenales", "Feine Arterien, die die Nebennieren besonders gut versorgen."),
  paar("rumpf", 10, "arteriae-phrenicae-inferiores", "Zwerchfellarterien", "Arteriae phrenicae inferiores", "Sie verzweigen sich an der Unterseite des Zwerchfells."),
  paar("rumpf", 10, "arteriae-lumbales", "Lendenarterien", "Arteriae lumbales", "Sie versorgen Rückenmuskeln, Lendenwirbel und einen Teil des Rückenmarks."),
  // Becken und Bein
  paar("becken-bein", 8, "arteria-iliaca-communis", "Beckenarterie", "Arteria iliaca communis", "Hier teilt sich die Aorta: Je eine Beckenarterie versorgt ein Bein und eine Seite des Beckens."),
  paar("becken-bein", 10, "arteria-iliaca-externa", "Äußere Beckenarterie", "Arteria iliaca externa", "Sie führt durch die Leiste zum Bein. Ein Ast steigt innen an der Bauchwand auf."),
  paar("becken-bein", 10, "arteria-iliaca-interna", "Innere Beckenarterie", "Arteria iliaca interna", "Sie versorgt die Organe im Becken und die Gesäßmuskeln."),
  paar("becken-bein", 6, "arteria-femoralis", "Oberschenkelarterie", "Arteria femoralis", "Die große Schlagader des Beins. In der Leiste ist ihr Puls gut zu tasten."),
  paar("becken-bein", 10, "arteria-profunda-femoris", "Tiefe Oberschenkelarterie", "Arteria profunda femoris", "Sie versorgt die dicken Muskeln des Oberschenkels."),
  paar("becken-bein", 8, "arteria-poplitea", "Kniekehlenarterie", "Arteria poplitea", "Sie liegt tief in der Kniekehle, gut geschützt beim Beugen."),
  paar("becken-bein", 10, "arteriae-genus", "Kniearterien", "Arteriae genus", "Sie bilden ein Netz um das Knie. So fließt auch bei gebeugtem Knie genug Blut."),
  paar("becken-bein", 8, "arteria-tibialis-anterior", "Vordere Schienbeinarterie", "Arteria tibialis anterior", "Sie läuft vorn am Schienbein zum Fußrücken."),
  paar("becken-bein", 8, "arteria-tibialis-posterior", "Hintere Schienbeinarterie", "Arteria tibialis posterior", "Sie läuft tief in der Wade. Hinter dem Innenknöchel ist ihr Puls zu fühlen."),
  paar("becken-bein", 10, "arteria-fibularis", "Wadenbeinarterie", "Arteria fibularis", "Sie begleitet das Wadenbein und versorgt die äußeren Unterschenkelmuskeln."),
  paar("fuss", 8, "arteria-dorsalis-pedis", "Fußrückenarterie", "Arteria dorsalis pedis", "Die Fortsetzung der vorderen Schienbeinarterie. Auf dem Fußrücken kannst du ihren Puls tasten."),
  paar("fuss", 10, "arcus-plantaris", "Fußsohlenbogen", "Arcus plantaris", "Ein Bogen in der Fußsohle, aus dem die Zehenarterien kommen."),
];

export const VENEN: Teil[] = [
  // Kopf, Hals, Arm
  paar("hals", 8, "vena-jugularis-externa", "Äußere Drosselvene", "Vena jugularis externa", "Sie liegt dicht unter der Haut seitlich am Hals. Beim Pressen oder Singen tritt sie manchmal hervor."),
  paar("gesicht", 10, "vena-facialis", "Gesichtsvene", "Vena facialis", "Sie sammelt das Blut aus dem Gesicht."),
  paar("rumpf", 10, "vena-brachiocephalica", "Arm-Kopf-Vene", "Vena brachiocephalica", "Hier fließt das Blut aus Kopf und Arm zusammen. Die beiden vereinigen sich zur oberen Hohlvene."),
  paar("schulter-arm", 8, "vena-subclavia", "Schlüsselbeinvene", "Vena subclavia", "Sie bringt das Blut aus dem Arm in Richtung Herz und liegt hinter dem Schlüsselbein."),
  paar("schulter-arm", 10, "vena-axillaris", "Achselvene", "Vena axillaris", "Sie sammelt in der Achsel das Blut aus Arm und Brustwand."),
  paar("schulter-arm", 10, "venae-brachiales", "Oberarmvenen", "Venae brachiales", "Sie begleiten die Oberarmarterie. Deren Pulsschlag drückt das Blut in ihnen weiter nach oben."),
  paar("schulter-arm", 8, "vena-cephalica", "Äußere Hautvene des Arms", "Vena cephalica", "Eine Hautvene auf der Daumenseite des Arms. Bei vielen Menschen schimmert sie bläulich durch die Haut."),
  paar("schulter-arm", 8, "vena-basilica", "Innere Hautvene des Arms", "Vena basilica", "Eine Hautvene auf der Kleinfingerseite des Arms. Am Oberarm taucht sie in die Tiefe ab."),
  paar("schulter-arm", 8, "vena-mediana-cubiti", "Ellenbeugenvene", "Vena mediana cubiti", "Sie verbindet die beiden Hautvenen in der Ellenbeuge. Hier wird meist Blut abgenommen."),
  paar("schulter-arm", 10, "venae-antebrachii", "Tiefe Unterarmvenen", "Venae radiales et ulnares", "Sie begleiten Speichen- und Ellenarterie."),
  paar("hand", 8, "rete-venosum-dorsale-manus", "Venennetz des Handrückens", "Rete venosum dorsale manus", "Diese Venen siehst du auf dem Handrücken. Lass die Hand kurz hängen, dann füllen sie sich."),
  paar("hand", 10, "venae-manus", "Venen der Hohlhand", "Venae palmares", "Sie sammeln das Blut aus Fingern und Handfläche."),
  // Brust und Bauch
  eins("rumpf", 10, "vena-azygos", "Azygosvene", "Vena azygos", "Sie läuft neben der Wirbelsäule nach oben und sammelt das Blut der Zwischenrippenvenen. Links hat sie kleinere Schwestern."),
  paar("rumpf", 10, "venae-intercostales", "Zwischenrippenvenen", "Venae intercostales", "Sie liegen am Unterrand der Rippen, gleich über den Arterien."),
  paar("rumpf", 10, "vena-thoracica-interna", "Innere Brustvene", "Vena thoracica interna", "Sie begleitet die innere Brustarterie neben dem Brustbein."),
  eins("rumpf", 8, "vena-portae-hepatis", "Pfortader", "Vena portae hepatis", "Sie bringt das nährstoffreiche Blut aus Magen und Darm zuerst zur Leber. Dort wird es geprüft und entgiftet."),
  eins("rumpf", 10, "vena-mesenterica-superior", "Obere Darmvene", "Vena mesenterica superior", "Sie sammelt das nährstoffreiche Blut aus Dünndarm und erster Dickdarmhälfte für die Pfortader."),
  eins("rumpf", 10, "vena-mesenterica-inferior", "Untere Darmvene", "Vena mesenterica inferior", "Sie sammelt das Blut aus der zweiten Dickdarmhälfte."),
  eins("rumpf", 10, "vena-splenica", "Milzvene", "Vena splenica", "Sie führt das Blut der Milz hinter der Bauchspeicheldrüse zur Pfortader."),
  eins("rumpf", 10, "venae-gastricae", "Magenvenen", "Venae gastricae", "Sie sammeln das Blut des Magens für die Pfortader."),
  eins("rumpf", 10, "venae-hepaticae", "Lebervenen", "Venae hepaticae", "Sie leiten das gereinigte Blut aus der Leber in die untere Hohlvene."),
  paar("rumpf", 8, "vena-renalis", "Nierenvene", "Vena renalis", "Sie führt das gefilterte Blut aus der Niere in die untere Hohlvene."),
  paar("rumpf", 10, "venae-suprarenales", "Nebennierenvene", "Vena suprarenalis", "Durch sie gelangt das Adrenalin in den Kreislauf."),
  paar("rumpf", 10, "venae-phrenicae", "Zwerchfellvenen", "Venae phrenicae", "Sie sammeln das Blut des Zwerchfells."),
  paar("rumpf", 10, "venae-lumbales", "Lendenvenen", "Venae lumbales", "Sie sammeln das Blut aus Rückenmuskeln und Lendenwirbeln."),
  // Becken und Bein
  paar("becken-bein", 10, "vena-iliaca-communis", "Beckenvene", "Vena iliaca communis", "Sie sammelt das Blut aus Bein und Becken. Beide zusammen bilden die untere Hohlvene."),
  paar("becken-bein", 10, "vena-iliaca-externa", "Äußere Beckenvene", "Vena iliaca externa", "Sie ist die Fortsetzung der Oberschenkelvene im Becken."),
  paar("becken-bein", 10, "vena-iliaca-interna", "Innere Beckenvene", "Vena iliaca interna", "Sie sammelt das Blut aus Gesäß und Beckenorganen."),
  paar("becken-bein", 8, "vena-femoralis", "Oberschenkelvene", "Vena femoralis", "Die große tiefe Vene des Beins. Klappen in ihr sorgen dafür, dass das Blut nicht zurücksackt."),
  paar("becken-bein", 8, "vena-saphena-magna", "Große Rosenvene", "Vena saphena magna", "Die längste Vene des Körpers. Sie läuft innen am Bein unter der Haut vom Fuß bis zur Leiste."),
  paar("becken-bein", 10, "vena-saphena-parva", "Kleine Rosenvene", "Vena saphena parva", "Eine Hautvene hinten an der Wade, die in der Kniekehle in die Tiefe taucht."),
  paar("becken-bein", 10, "vena-poplitea", "Kniekehlenvene", "Vena poplitea", "Hier sammelt sich das Blut aus dem Unterschenkel."),
  paar("becken-bein", 10, "venae-tibiales-anteriores", "Vordere Schienbeinvenen", "Venae tibiales anteriores", "Sie begleiten die vordere Schienbeinarterie."),
  paar("becken-bein", 10, "venae-tibiales-posteriores", "Hintere Schienbeinvenen", "Venae tibiales posteriores", "Sie liegen tief in der Wade. Beim Gehen pressen die Wadenmuskeln ihr Blut nach oben."),
  paar("becken-bein", 10, "venae-fibulares", "Wadenbeinvenen", "Venae fibulares", "Sie begleiten die Wadenbeinarterie."),
  paar("fuss", 10, "arcus-venosus-dorsalis-pedis", "Venenbogen des Fußrückens", "Arcus venosus dorsalis pedis", "Aus ihm entspringen die beiden Rosenvenen. Auf dem Fußrücken ist er oft zu sehen."),
  paar("fuss", 10, "venae-plantares", "Fußsohlenvenen", "Venae plantares", "Bei jedem Schritt werden sie ausgepresst und schieben das Blut nach oben."),
];

export const GEFAESSE: Teil[] = [...ARTERIEN, ...VENEN];

/** Fehlt im 3D-Modell und ist vereinfacht nachgebaut (scripts/anatomie/nerven_nachbau.py). */
export const NACHGEBAUT_ADERN = ["arteria-carotis-externa", "arteria-facialis", "arteria-fibularis", "vena-jugularis-externa", "vena-facialis"];
