/** Teile der Herz- und Kreislauf-Blätter, die es noch in keiner anderen Liste gibt. */
import type { Teil } from "../typen";

const t = (id: string, de: string, la: string, text: string, mehr: Partial<Teil> = {}): Teil =>
  ({ id, de, la, system: "gefaesse", ebene: "organe", region: "rumpf", anzahl: 1, klasse: 8, text, ...mehr });

export const HERZ_TEILE: Teil[] = [
  t("septum-cordis", "Herzscheidewand", "Septum cordis", "Die Wand zwischen rechter und linker Herzhälfte. Sie verhindert, dass sich sauerstoffarmes und sauerstoffreiches Blut mischen."),
  t("chordae-tendineae", "Sehnenfäden", "Chordae tendineae", "Dünne, feste Fäden von den Segelklappen zu den Papillarmuskeln. Sie halten die Segel wie Leinen fest.", { klasse: 10 }),
  t("encephalon", "Gehirn", "Encephalon", "Es braucht ständig Sauerstoff. In Ruhe bekommt es etwa 15 % des Blutes, obwohl es nur rund 2 % des Körpers wiegt.", { system: "nerven", region: "gehirn", klasse: 6 }),
  t("musculi-skeleti", "Skelettmuskeln", "Musculi skeleti", "Die Muskeln, mit denen du dich bewegst. Beim Sport fließt der größte Teil des Blutes hierher.", { system: "muskeln", klasse: 6 }),
];
