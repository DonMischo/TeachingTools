/** Teile der Gelenk-Blätter, die es noch in keiner anderen Liste gibt. */
import type { Teil } from "../typen";

const t = (id: string, de: string, la: string, klasse: Teil["klasse"], text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system: "skelett", ebene: "knochen", region: "becken-bein", anzahl: 2, klasse, text, ...mehr });

export const GELENK_TEILE: Teil[] = [
  t("ligamentum-patellae", "Kniescheibenband", "Ligamentum patellae", 8, "Es spannt sich von der Kniescheibe zum Schienbein. Über dieses Band zieht der vordere Oberschenkelmuskel den Unterschenkel nach vorn."),
  t("tendo-quadricipitis", "Sehne des vierköpfigen Oberschenkelmuskels", "Tendo musculi quadricipitis femoris", 10, "Sie verbindet den vorderen Oberschenkelmuskel mit dem oberen Rand der Kniescheibe.", { alltag: "Quadrizepssehne" }),
  t("ligamentum-cruciatum-anterius", "Vorderes Kreuzband", "Ligamentum cruciatum anterius", 8, "Ein festes Band mitten im Knie. Es verhindert, dass das Schienbein nach vorn rutscht."),
  t("ligamentum-cruciatum-posterius", "Hinteres Kreuzband", "Ligamentum cruciatum posterius", 8, "Ein festes Band mitten im Knie. Es kreuzt das vordere Band und verhindert, dass das Schienbein nach hinten rutscht."),
  t("meniscus", "Meniskus", "Meniscus", 8, "Eine halbmondförmige Scheibe aus Faserknorpel, außen dick und innen dünn. Innen- und Außenmeniskus verteilen den Druck und geben dem Gelenk Halt."),
  t("cartilago-articularis", "Gelenkknorpel", "Cartilago articularis", 6, "Eine glatte, elastische Schicht auf den Knochenenden. So gleiten sie fast ohne Reibung und Stöße werden gedämpft."),
  t("capsula-articularis", "Gelenkkapsel mit Gelenkschmiere", "Capsula articularis", 6, "Eine feste Hülle um das Gelenk. Innen bildet sie die Gelenkschmiere, die das Gleiten erleichtert.", { alltag: "Gelenkkapsel" }),
  t("corpus-adiposum-infrapatellare", "Fettkörper unter der Kniescheibe", "Corpus adiposum infrapatellare", 10, "Ein weiches Fettpolster hinter dem Kniescheibenband. Es füllt den Raum und passt sich bei jeder Bewegung an."),
  t("corpus-adiposum-popliteum", "Fettgewebe der Kniekehle", "Corpus adiposum fossae popliteae", 10, "Weiches Fettgewebe in der Kniekehle. Darin liegen gut geschützt Blutgefäße und Nerven."),
];
