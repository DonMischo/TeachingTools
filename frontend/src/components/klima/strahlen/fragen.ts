/** Die sechs Vermutungen: Strahl und Luft stehen fest, die richtige Antwort folgt aus lib/klima/strahlen. */
import type { StoffId, StrahlId } from "@/lib/klima/strahlen";

export type Frage = {
  id: string; titel: string; frage: string; strahlen: StrahlId[]; an: StoffId[];
  antworten: { id: string; name: string }[]; richtig: string;
  /** Hilfe nach falscher Antwort, ohne die Lösung */ falsch: string;
  erklaerung: string;
};

const WEG = [{ id: "durch", name: "Es kommt durch" }, { id: "gestreut", name: "Es wird gestreut" }, { id: "aufgenommen", name: "Es wird aufgenommen" }];

export const FRAGEN: Frage[] = [
  { id: "luft", titel: "Wärme und Luft", strahlen: ["ir10"], an: ["n2"], antworten: WEG, richtig: "durch",
    frage: "Der warme Boden strahlt mit 10 µm. In der Luft sind nur Stickstoff und Sauerstoff. Was passiert mit der Strahlung?",
    falsch: "Schau auf die Moleküle: Sie bestehen aus zwei gleichen Atomen. Kann die Strahlung sie zum Schwingen bringen?",
    erklaerung: "Alles kommt durch. N₂ und O₂ haben zwei gleiche Atome. Beim Schwingen verschiebt sich keine Ladung, darum nehmen sie keine Wärmestrahlung auf. Sie sind keine Treibhausgase." },
  { id: "co2", titel: "Ein Gas dazu", strahlen: ["ir15"], an: ["n2", "co2"], antworten: WEG, richtig: "aufgenommen",
    frage: "Jetzt kommt CO₂ in die Luft, und der Boden strahlt mit 15 µm. Was passiert?",
    falsch: "CO₂ hat drei Atome und kann sich verbiegen. Dabei verschiebt sich Ladung. Was heißt das für die Strahlung?",
    erklaerung: "Die Strahlung wird aufgenommen. Das CO₂-Molekül gerät ins Schwingen und strahlt kurz darauf wieder ab, nach oben oder nach unten. Was nach unten geht, wärmt den Boden zusätzlich: der Treibhauseffekt." },
  { id: "uvb", titel: "Sonnenbrand", strahlen: ["uvb"], an: ["n2", "o3"], antworten: WEG, richtig: "aufgenommen",
    frage: "UV-B kommt von der Sonne. Die Luft enthält Ozon. Was passiert mit den meisten Teilchen?",
    falsch: "Überlege, warum wir die Ozonschicht brauchen.",
    erklaerung: "Das meiste wird vom Ozon aufgenommen, ein Teil wird an der Luft gestreut. Kaum etwas erreicht den Boden. Darum schützt die Ozonschicht vor Sonnenbrand." },
  { id: "himmel", titel: "Blau oder Rot", strahlen: ["blau", "rot"], an: ["n2"], richtig: "blau",
    antworten: [{ id: "blau", name: "Blaues Licht" }, { id: "rot", name: "Rotes Licht" }, { id: "gleich", name: "Beide gleich" }],
    frage: "Blaues und rotes Licht fliegen durch saubere Luft. Welches wird stärker gestreut?",
    falsch: "Welche Farbe hat der Himmel, wenn du nicht in die Sonne schaust? Von dort kommt gestreutes Licht.",
    erklaerung: "Blaues Licht wird viel stärker gestreut als rotes. Es kommt darum aus allen Richtungen zu uns: Der Himmel ist blau." },
  { id: "wolke", titel: "Unter den Wolken", strahlen: ["rot"], an: ["n2", "wolke"], antworten: WEG, richtig: "gestreut",
    frage: "Sichtbares Licht trifft auf Wolken. Was passiert mit den meisten Teilchen?",
    falsch: "Wie sieht eine Wolke von oben aus, etwa aus dem Flugzeug?",
    erklaerung: "Die Tröpfchen streuen das Licht und werfen viel davon zurück. Darum sind Wolken von oben strahlend weiß und darunter ist es grau." },
  { id: "gas", titel: "Wer war es?", strahlen: ["ir6"], an: ["n2", "h2o", "co2", "ch4", "o3"], richtig: "h2o",
    antworten: [{ id: "n2", name: "Stickstoff und Sauerstoff" }, { id: "h2o", name: "Wasserdampf" }, { id: "co2", name: "CO₂" }, { id: "ch4", name: "Methan" }, { id: "o3", name: "Ozon" }],
    frage: "Alle Gase sind an. Der Boden strahlt mit 6 µm. Welches Gas nimmt davon am meisten auf?",
    falsch: "Beobachte, welche Moleküle zu schwingen beginnen.",
    erklaerung: "Wasserdampf nimmt bei 6 µm fast alles auf. Methan ist nur wenig beteiligt. Wasserdampf ist das stärkste natürliche Treibhausgas." },
];
