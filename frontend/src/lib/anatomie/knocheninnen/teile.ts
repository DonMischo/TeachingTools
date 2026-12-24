/** Neue Teile im Blatt »Knochen innen«. */
import type { Teil } from "../typen";

const t = (id: string, de: string, la: string, klasse: Teil["klasse"], text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system: "skelett", ebene: "knochen", region: "becken-bein", anzahl: 1, klasse, text, ...mehr });

export const KNOCHENINNEN_TEILE: Teil[] = [
  t("substantia-compacta", "Dichter Knochen", "Substantia compacta", 6, "Die feste Außenschicht des Knochens. Am Schaft ist sie dick, am Gelenkkopf ganz dünn."),
  t("substantia-spongiosa", "Schwammknochen", "Substantia spongiosa", 6, "Ein feines Netz aus Knochenbälkchen. Sie liegen dort, wo Druck und Zug verlaufen, und sparen Gewicht.", { alltag: "Knochenbälkchen" }),
  t("cavitas-medullaris", "Markhöhle", "Cavitas medullaris", 6, "Der Hohlraum im Schaft. Er ist mit Knochenmark gefüllt."),
  t("medulla-ossium-rubra", "Rotes Knochenmark", "Medulla ossium rubra", 6, "Hier entstehen die Blutzellen, darunter etwa 2 bis 3 Millionen rote Blutkörperchen je Sekunde."),
  t("medulla-ossium-flava", "Gelbes Knochenmark", "Medulla ossium flava", 8, "Es besteht vor allem aus Fett und füllt beim Erwachsenen die Höhle im Schaft."),
  t("periosteum", "Knochenhaut", "Periosteum", 6, "Eine dünne, feste Haut außen um den Knochen. Sie hat Blutgefäße und Nerven und hilft beim Heilen."),
  t("linea-epiphysialis", "Wachstumsfuge (geschlossen)", "Linea epiphysialis", 8, "Hier ist der Knochen als Kind in die Länge gewachsen. Beim Erwachsenen bleibt nur eine Linie."),
  t("arteria-nutricia", "Ernährungsgefäße des Knochens", "Arteria et vena nutriciae", 10, "Eine Schlagader und eine Vene ziehen durch die Knochenwand ins Mark und versorgen den Knochen.", { system: "gefaesse" }),
  t("osteon", "Knochensäulchen", "Osteon", 8, "Ringe aus Knochen um einen Kanal, etwa 0,2 mm dick. Dichter Knochen besteht aus vielen davon."),
  t("lamella-ossea", "Knochenlamelle", "Lamella ossea", 10, "Eine dünne Schicht Knochen. Ihre Fasern liegen in jeder Schicht etwas anders, das macht den Knochen fest."),
  t("canalis-centralis", "Knochenkanal", "Canalis centralis", 8, "Der Kanal in der Mitte eines Säulchens. Darin liegen eine Schlagader, eine Vene und ein Nerv."),
  t("canalis-perforans", "Querkanal", "Canalis perforans", 10, "Er verbindet die Längskanäle miteinander und mit der Knochenhaut."),
  t("osteocytus", "Knochenzelle", "Osteocytus", 8, "Sie sitzt eingemauert zwischen den Ringen. Über haarfeine Kanälchen ist sie versorgt und spürt die Belastung."),
  t("osteoclastus", "Osteoklast", "Osteoclastus", 8, "Eine große Zelle mit mehreren Kernen. Sie löst alten Knochen auf.", { alltag: "Knochenabbauzelle" }),
  t("osteoblastus", "Osteoblast", "Osteoblastus", 8, "Diese kleinen Zellen bauen neuen Knochen. Manche mauern sich dabei ein und werden zu Knochenzellen.", { alltag: "Knochenaufbauzelle" }),
  t("callus", "Kallus", "Callus", 8, "Das neue Gewebe, das die Bruchenden verbindet: erst weich, dann hart."),
  t("haematoma", "Bluterguss", "Haematoma", 6, "Geronnenes Blut aus den gerissenen Gefäßen. Damit beginnt die Heilung."),
  t("lamina-externa", "Äußere Tafel", "Lamina externa", 10, "Die äußere Schicht aus dichtem Knochen am Schädeldach.", { region: "schaedel" }),
  t("diploe", "Diploë", "Diploe", 10, "Schwammknochen mit rotem Mark zwischen den beiden Tafeln des Schädeldachs.", { region: "schaedel", alltag: "Schwammschicht des Schädels" }),
  t("lamina-interna", "Innere Tafel", "Lamina interna", 10, "Die innere Schicht aus dichtem Knochen, dem Gehirn zugewandt.", { region: "schaedel" }),
];
