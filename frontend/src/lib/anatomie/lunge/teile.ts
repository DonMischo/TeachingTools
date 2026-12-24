/** Teile der Lungen-Blätter, die es noch in keiner anderen Liste gibt. */
import type { Teil } from "../typen";

const t = (id: string, de: string, la: string, text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system: "atmung", ebene: "organe", region: "rumpf", anzahl: 1, klasse: 8, text, ...mehr });

export const LUNGE_TEILE: Teil[] = [
  t("bronchiolus", "Bronchiole", "Bronchiolus", "Ein sehr feiner Ast der Bronchien, dünner als 1 mm. An seinem Ende sitzen die Lungenbläschen.", { klasse: 8 }),
  t("alveolus", "Lungenbläschen", "Alveolus pulmonis", "Ein winziges Bläschen voller Luft, etwa 0,2 mm groß. Durch seine dünne Wand gehen Sauerstoff ins Blut und Kohlenstoffdioxid hinaus.", { klasse: 6 }),
  t("paries-alveolaris", "Bläschenwand", "Septum interalveolare", "Die Wand zwischen Luft und Blut. Sie ist dünner als ein tausendstel Millimeter, darum kommen die Gase leicht hindurch.", { klasse: 8 }),
  t("vas-capillare", "Haargefäß", "Vas capillare", "Das dünnste Blutgefäß, so eng, dass die roten Blutkörperchen nur hintereinander hindurchpassen. Durch seine Wand gehen Stoffe zwischen Blut und Gewebe hin und her.", { system: "gefaesse", ebene: "gefaesse", klasse: 6, alltag: "Kapillare" }),
  t("erythrocytus", "Rotes Blutkörperchen", "Erythrocytus", "Eine flache Scheibe mit dem roten Farbstoff Hämoglobin. Er bindet Sauerstoff und trägt ihn durch den Körper.", { system: "gefaesse", ebene: "gefaesse", klasse: 6 }),
  t("cavitas-abdominalis", "Bauchraum", "Cavitas abdominalis", "Der Raum unter dem Zwerchfell mit Leber, Magen und Darm. Senkt sich das Zwerchfell, weichen die Organe aus und der Bauch wölbt sich vor.", { system: "verdauung", klasse: 6 }),
  t("modell-glocke", "Glasglocke (Modell)", "Glasglocke (Modell)", "Im Modell steht sie für den Brustkorb. Sie ist starr: Echte Rippen bewegen sich dagegen.", { klasse: 6 }),
];
