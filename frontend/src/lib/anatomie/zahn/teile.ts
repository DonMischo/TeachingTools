/** Neue Teile im Blatt »Zahn«. */
import type { Teil } from "../typen";

const t = (id: string, de: string, la: string, text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system: "verdauung", ebene: "organe", region: "zaehne", anzahl: 1, klasse: 6, text, ...mehr });
const ADER = { system: "gefaesse", ebene: "gefaesse", klasse: 10 } as const;

export const ZAHN_TEILE: Teil[] = [
  t("enamelum", "Zahnschmelz", "Enamelum", "Die äußere Schicht der Krone und der härteste Stoff im Körper. Er ist bis etwa 2,5 mm dick und wächst nicht nach."),
  t("dentinum", "Zahnbein", "Dentinum", "Es bildet den größten Teil des Zahns und lebt. Feine Kanälchen führen von ihm zum Zahnmark."),
  t("pulpa-dentis", "Zahnmark", "Pulpa dentis", "Das weiche Innere des Zahns mit Blutgefäßen und Nervenfasern. Entzündet es sich, tut das weh."),
  t("cementum", "Zahnzement", "Cementum", "Eine dünne, knochenähnliche Schicht auf der Wurzel. In ihr sind die Fasern der Wurzelhaut verankert.", { klasse: 8 }),
  t("periodontium", "Wurzelhaut", "Periodontium", "Ein schmaler Spalt voller kurzer Fasern zwischen Zement und Knochen. An ihnen hängt der Zahn federnd im Kiefer.", { klasse: 8 }),
  t("canalis-radicis-dentis", "Wurzelkanal", "Canalis radicis dentis", "Der Gang in der Wurzel. Durch seine Öffnung an der Spitze ziehen Gefäße und Nerven zum Zahnmark.", { klasse: 8 }),
  t("corona-dentis", "Zahnkrone", "Corona dentis", "Der Teil des Zahns, der mit Schmelz bedeckt ist und aus dem Zahnfleisch schaut."),
  t("cervix-dentis", "Zahnhals", "Cervix dentis", "Der Übergang von der Krone zur Wurzel. Hier endet der Schmelz und der Zement beginnt."),
  t("radix-dentis", "Zahnwurzel", "Radix dentis", "Der Teil des Zahns, der im Kieferknochen steckt. Untere Backenzähne haben meist zwei Wurzeln."),
  t("nervus-alveolaris-inferior", "Zahnnerv im Unterkiefer", "Nervus alveolaris inferior", "Er läuft in einem Kanal durch den Unterkiefer und schickt feine Äste in die Zähne.", { system: "nerven", ebene: "nerven", klasse: 10 }),
  t("arteria-alveolaris-inferior", "Unterkieferschlagader", "Arteria alveolaris inferior", "Sie bringt den unteren Zähnen Blut durch den Kanal im Kiefer.", ADER),
  t("vena-alveolaris-inferior", "Unterkiefervene", "Vena alveolaris inferior", "Sie führt das Blut von den unteren Zähnen zurück.", ADER),
  t("biofilm-dentalis", "Zahnbelag", "Biofilm dentalis", "Ein klebriger Film aus Bakterien und ihren Stoffen auf dem Zahn. Zähneputzen entfernt ihn."),
  t("bacteria", "Bakterien", "Bacteria", "Winzige Lebewesen aus nur einer Zelle. Manche im Zahnbelag machen aus Zucker Säure."),
  t("saliva", "Speichel", "Saliva", "Er spült den Mund, puffert Säure und bringt Kalzium und Phosphat zum Schmelz zurück."),
  t("fuellung", "Füllung", "Obturatio", "Ein Material, das das gesäuberte Loch verschließt. Es ersetzt den verlorenen Schmelz und das Zahnbein."),
];
