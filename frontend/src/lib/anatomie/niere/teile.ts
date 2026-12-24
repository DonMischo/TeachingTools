/** Teile der Nieren-Blätter, die es noch in keiner anderen Liste gibt. */
import type { Teil } from "../typen";

const t = (id: string, de: string, la: string, klasse: Teil["klasse"], text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system: "harnwege", ebene: "organe", region: "rumpf", anzahl: 2, klasse, text, ...mehr });

export const NIERE_TEILE: Teil[] = [
  t("capsula-fibrosa-renis", "Nierenkapsel", "Capsula fibrosa renis", 8, "Eine feste, dünne Haut aus Bindegewebe. Sie umhüllt die Niere und schützt sie."),
  t("cortex-renalis", "Nierenrinde", "Cortex renalis", 8, "Die äußere Schicht der Niere. Hier liegen die Nierenkörperchen, die das Blut filtern."),
  t("pyramis-renalis", "Markpyramide", "Pyramis renalis", 8, "Ein Kegel aus Nierenmark, die Spitze zeigt nach innen. Durch ihn ziehen Schleifen und Sammelrohre."),
  t("calix-renalis", "Nierenkelch", "Calix renalis", 8, "Ein kleiner Trichter an der Spitze der Markpyramide. Er fängt den Urin auf."),
  t("pelvis-renalis", "Nierenbecken", "Pelvis renalis", 6, "Hier läuft der Urin aus allen Kelchen zusammen. Von hier geht er in den Harnleiter."),
  t("sinus-renalis", "Nierenbucht", "Sinus renalis", 10, "Der Hohlraum im Inneren der Niere. Fettgewebe polstert hier Kelche und Gefäße."),
  t("corpusculum-renale", "Nierenkörperchen", "Corpusculum renale", 8, "Ein Gefäßknäuel in einer Kapsel. Hier wird Flüssigkeit aus dem Blut gefiltert."),
  t("glomerulus", "Gefäßknäuel", "Glomerulus", 8, "Ein Knäuel feinster Blutgefäße. Durch seine Wände wird Wasser mit kleinen Stoffen gepresst, Blutzellen bleiben drin."),
  t("capsula-glomerularis", "Bowman-Kapsel", "Capsula glomerularis", 8, "Ein Becher um das Gefäßknäuel. Er fängt das Filtrat auf, den Primärharn."),
  t("tubulus-renalis", "Nierenkanälchen", "Tubulus renalis", 8, "Ein feines, gewundenes Rohr. Es holt Wasser, Salze und Zucker ins Blut zurück."),
  t("ansa-nephroni", "Henle-Schleife", "Ansa nephroni", 10, "Eine lange Schleife bis tief ins Nierenmark. Sie macht das Mark salzig, so kann später Wasser zurückgezogen werden."),
  t("tubulus-renalis-colligens", "Sammelrohr", "Tubulus renalis colligens", 8, "Es sammelt den Harn aus vielen Kanälchen. Hier entscheidet sich, wie viel Wasser noch zurückgeht."),
  t("arteriola-afferens", "Zuführende Arteriole", "Arteriola glomerularis afferens", 10, "Ein sehr feiner Arterienast. Er bringt das Blut in das Gefäßknäuel.", { system: "gefaesse", ebene: "gefaesse" }),
  t("arteriola-efferens", "Abführende Arteriole", "Arteriola glomerularis efferens", 10, "Sie führt das gefilterte Blut aus dem Knäuel zu den Haargefäßen um die Kanälchen.", { system: "gefaesse", ebene: "gefaesse" }),
];
