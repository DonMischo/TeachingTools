/** Neue Teile im Blatt »Nervenzelle«. */
import type { Teil } from "../typen";

const t = (id: string, de: string, la: string, text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system: "nerven", ebene: "nerven", region: "gehirn", anzahl: 1, klasse: 8, text, ...mehr });

export const NERVENZELLE_TEILE: Teil[] = [
  t("soma-neuri", "Zellkörper", "Corpus neurale", "Hier liegt der Zellkern. Der Zellkörper versorgt die ganze Zelle und sammelt die Signale, die an den Dendriten ankommen.", { klasse: 6 }),
  t("dendritum", "Dendrit", "Dendritum", "Ein verzweigter, kurzer Fortsatz. Die Dendriten nehmen Signale anderer Zellen auf und leiten sie zum Zellkörper.", { klasse: 6 }),
  t("nucleus-neuri", "Zellkern", "Nucleus", "Er enthält das Erbgut und steuert, was die Zelle herstellt. Der kleine dunkle Punkt darin ist das Kernkörperchen.", { klasse: 6 }),
  t("colliculus-axonis", "Axonhügel", "Colliculus axonis", "Die Stelle, an der das Axon beginnt. Sind die Signale zusammen stark genug, entsteht hier der Impuls.", { klasse: 10 }),
  t("axon", "Axon", "Axon", "Ein einziger langer Fortsatz. Er leitet den Impuls vom Zellkörper weg, manchmal etwa 1 m weit.", { alltag: "Nervenfaser", klasse: 6 }),
  t("stratum-myelini", "Myelinscheide", "Stratum myelini", "Viele Schichten um das Axon, die wie eine Isolierung wirken. Mit ihr leitet die Faser viel schneller.", { alltag: "Hülle" }),
  t("schwannocytus", "Hüllzelle", "Schwannocytus", "Eine Schwann-Zelle. Sie wickelt sich viele Male um das Axon und bildet so ein Stück der Hülle.", { klasse: 10 }),
  t("nodus-interruptionis", "Schnürring", "Nodus interruptionis myelini", "Eine schmale Lücke zwischen zwei Hüllzellen, auch Ranvier-Schnürring genannt. Der Impuls springt von Ring zu Ring.", { klasse: 10 }),
  t("bulbus-terminalis", "Endknöpfchen", "Bulbus terminalis", "Das verdickte Ende eines Astes. Hier gibt die Nervenzelle ihr Signal mit Botenstoffen an die nächste Zelle weiter.", { klasse: 6 }),
  t("vesicula-synaptica", "Synaptisches Bläschen", "Vesicula synaptica", "Ein winziges Bläschen voller Botenstoff. Kommt ein Impuls an, verschmilzt es mit der Wand und leert sich in den Spalt."),
  t("fissura-synaptica", "Synaptischer Spalt", "Fissura synaptica", "Die enge Lücke zwischen zwei Zellen, nur etwa 20 bis 30 Millionstel Millimeter weit. Der Impuls kann nicht hinüberspringen."),
  t("receptor-synapticus", "Empfänger", "Receptor", "Eine Andockstelle in der Wand der nächsten Zelle. Nur ein passender Stoff passt hinein."),
  t("neurotransmitter", "Botenstoff", "Neurotransmitter", "Ein Stoff, der das Signal durch den Spalt trägt. Ein Beispiel ist Acetylcholin, mit dem Nerven die Muskeln erreichen."),
  t("transporter-neurotransmitter", "Pumpe", "Transporter neurotransmitterorum", "Sie holt den Botenstoff aus dem Spalt zurück ins Endknöpfchen. So endet das Signal, und der Stoff wird wieder benutzt."),
  t("mitochondrion", "Mitochondrium", "Mitochondrion", "Ein kleines Kraftwerk der Zelle. Es liefert Energie, zum Beispiel für die Pumpen."),
  t("gliocytus", "Stützzelle", "Gliocytus", "Sie umgibt die Kontaktstelle, versorgt die Nervenzellen und hält den Botenstoff im Spalt."),
  t("myofibra", "Muskelfaser", "Myofibra", "Eine lange Muskelzelle mit feinen Querstreifen. Bekommt sie das Signal des Nervs, zieht sie sich zusammen.", { system: "muskeln", ebene: "muskeln", klasse: 6 }),
];
