/** Neue Teile im Blatt »Gehirn«. */
import type { Teil } from "../typen";

const t = (id: string, de: string, la: string, text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system: "nerven", ebene: "organe", region: "gehirn", anzahl: 2, klasse: 8, text, ...mehr });

export const GEHIRN_TEILE: Teil[] = [
  t("cortex-visualis", "Sehrinde", "Cortex visualis primarius", "Sie liegt ganz hinten am Großhirn, zum großen Teil auf der Innenseite. Hier kommen die Signale der Augen in der Rinde an."),
  t("area-broca", "Sprachregion für das Sprechen", "Area Broca", "Sie liegt unten hinten im Stirnlappen, bei den meisten Menschen links. Sie hilft, Wörter und Sätze zum Sprechen zu bilden.", { anzahl: 1 }),
  t("area-wernicke", "Sprachregion für das Verstehen", "Area Wernicke", "Sie liegt oben hinten im Schläfenlappen, bei den meisten Menschen links. Sie hilft, Sprache zu verstehen.", { anzahl: 1 }),
  t("dura-mater", "Harte Hirnhaut", "Dura mater", "Eine zähe, feste Haut direkt unter dem Schädelknochen. Sie ist die äußerste der drei Hirnhäute.", { klasse: 10 }),
  t("arachnoidea-mater", "Spinnwebenhaut", "Arachnoidea mater", "Die mittlere Hirnhaut. Feine Fäden spannen sich von ihr durch das Hirnwasser bis zur weichen Hirnhaut.", { klasse: 10 }),
  t("pia-mater", "Weiche Hirnhaut", "Pia mater", "Die innerste, hauchdünne Hirnhaut. Sie liegt direkt auf dem Gehirn und geht in jede Furche.", { klasse: 10 }),
  t("liquor-cerebrospinalis", "Hirnwasser", "Liquor cerebrospinalis", "Eine klare Flüssigkeit um Gehirn und Rückenmark und in den Hirnkammern. Das Gehirn schwimmt darin."),
  t("integumentum-capitis", "Kopfhaut", "Integumentum capitis", "Die Haut auf dem Kopf mit den Haarwurzeln. Darunter liegt etwas Fett.", { system: "haut", ebene: "haut", anzahl: 1, klasse: 6 }),
  t("calvaria", "Schädeldach", "Calvaria", "Der obere Teil des Schädels: zwei feste Knochenplatten, dazwischen Knochen mit vielen kleinen Hohlräumen.", { system: "skelett", anzahl: 1, klasse: 6 }),
];
