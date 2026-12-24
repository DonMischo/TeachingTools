/** Neue Teile im Blatt »Haut«. */
import type { Teil } from "../typen";

const t = (id: string, de: string, la: string, klasse: Teil["klasse"], text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system: "haut", ebene: "haut", region: "haut", anzahl: 1, klasse, text, ...mehr });
const sinn = { system: "sinne" } as const;

export const HAUT_TEILE: Teil[] = [
  t("epidermis", "Oberhaut", "Epidermis", 6, "Die äußerste Lage der Haut, ohne Blutgefäße. Sie erneuert sich in etwa 4 Wochen."),
  t("stratum-corneum", "Hornschicht", "Stratum corneum", 6, "Flache, tote Zellen voller Horn ganz außen. Sie schützen und schilfern nach und nach ab."),
  t("stratum-basale", "Keimschicht", "Stratum basale", 8, "Die unterste Zellreihe der Oberhaut. Hier teilen sich Zellen und schieben die älteren nach oben."),
  t("melanocytus", "Pigmentzelle", "Melanocytus", 8, "Eine verzweigte Zelle in der Keimschicht. Sie bildet den Farbstoff Melanin, der die Zellkerne vor UV-Licht schützt."),
  t("dermis", "Lederhaut (Haut)", "Dermis", 6, "Ein festes Geflecht aus Fasern unter der Oberhaut. Hier liegen Blutgefäße, Drüsen, Haarwurzeln und viele Fühler."),
  t("hypodermis", "Unterhaut", "Tela subcutanea", 6, "Die tiefste Lage mit viel Fett in Läppchen. Sie polstert, hält warm und speichert Energie."),
  t("pilus", "Haar", "Pilus", 6, "Ein biegsamer Faden aus Horn. Er wächst schräg aus der Haut."),
  t("radix-pili", "Haarwurzel", "Radix pili", 8, "Der Teil des Haares in der Haut. Unten sitzt die Zwiebel, dort wächst das Haar."),
  t("folliculus-pili", "Haarbalg", "Folliculus pili", 8, "Eine Hülle, die wie ein Schlauch um die Haarwurzel liegt."),
  t("musculus-arrector-pili", "Haarbalgmuskel", "Musculus arrector pili", 8, "Ein winziger Muskel am Haarbalg. Zieht er sich zusammen, stellt sich das Haar auf und du hast Gänsehaut."),
  t("glandula-sebacea", "Talgdrüse", "Glandula sebacea", 8, "Sie gibt Talg in den Haarbalg ab. Er hält Haut und Haar geschmeidig."),
  t("glandula-sudorifera", "Schweißdrüse", "Glandula sudorifera", 6, "Ein Knäuel tief in der Haut mit einem Gang nach außen. Verdunstet der Schweiß, kühlt das."),
  t("porus-sudorifer", "Schweißpore", "Porus sudorifer", 6, "Die kleine Öffnung, aus der der Schweiß auf die Haut tritt."),
  t("arteriola-cutanea", "Kleine Hautarterie", "Arteriola cutanea", 8, "Sie bringt Blut in die Haut. Wird sie weiter, geht mehr Wärme nach außen.", { system: "gefaesse", ebene: "gefaesse" }),
  t("venula-cutanea", "Kleine Hautvene", "Venula cutanea", 8, "Sie führt das Blut aus der Haut zurück.", { system: "gefaesse", ebene: "gefaesse" }),
  t("nervus-cutaneus", "Hautnerv", "Nervus cutaneus", 8, "Seine Fasern leiten die Meldungen der Fühler zum Rückenmark und weiter zum Gehirn.", { system: "nerven", ebene: "nerven" }),
  t("corpusculum-tactus", "Meissner-Körperchen", "Corpusculum tactus", 8, "Ein Fühler in den Zapfen der Lederhaut, vor allem in Haut ohne Haare. Er meldet leichte Berührung und Bewegung.", sinn),
  t("cellula-tactus", "Merkel-Zelle", "Cellula tactus", 8, "Ein Fühler unten in der Oberhaut. Er meldet anhaltenden Druck, Formen und Kanten.", sinn),
  t("corpusculum-lamellosum", "Vater-Pacini-Körperchen", "Corpusculum lamellosum", 8, "Ein Fühler tief in der Haut, in Schalen gebaut wie eine Zwiebel. Er meldet Zittern (Vibration).", sinn),
  t("corpusculum-ruffini", "Ruffini-Körperchen", "Corpusculum Ruffini", 8, "Ein länglicher Fühler in der Lederhaut. Er meldet, wenn die Haut gedehnt wird.", sinn),
  t("terminatio-nervi-libera", "Freie Nervenendigung", "Terminatio nervi libera", 8, "Das bloße Ende einer Nervenfaser, bis in die Oberhaut. Es meldet Schmerz, Wärme und Kälte.", sinn),
];
