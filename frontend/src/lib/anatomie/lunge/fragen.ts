/** Vier Fragen zum Antippen; `richtig` ist die Nummer der richtigen Antwort, `falsch` sagt je Antwort, was nicht stimmt. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Du hältst die Luft an. Was passiert mit dem Sauerstoff im Lungenbläschen?",
    antworten: ["Er wird weniger.", "Er bleibt gleich.", "Er wird mehr."],
    richtig: 0,
    falsch: ["", "Schalte »Luft anhalten« ein und sieh dir das Blut an: Es fließt weiter und nimmt Teilchen mit.", "Dafür müsste frische Luft kommen. Beim Luftanhalten kommt keine nach."],
    grund: "Das Blut holt weiter Sauerstoff ab, aber es kommt keine frische Luft nach. Der Unterschied wird kleiner, der Austausch langsamer.",
  },
  {
    frage: "Warum wandert Kohlenstoffdioxid aus dem Blut in das Bläschen?",
    antworten: ["Die Lunge saugt es an.", "Im Blut ist mehr davon als in der Luft.", "Das Herz drückt es durch die Wand."],
    richtig: 1,
    falsch: ["Die Lunge saugt Luft ein, aber keine einzelnen Teilchen durch die Wand. Die bewegen sich von selbst.", "", "Das Herz schiebt das Blut an der Wand entlang, nicht die Gase hindurch."],
    grund: "Die Teilchen bewegen sich zufällig. Wo viele sind, treffen auch viele die Wand. Darum kommen netto mehr hinüber, als zurückkommen.",
  },
  {
    frage: "Was wäre, wenn die Wand viel dicker wäre?",
    antworten: ["Der Austausch ginge schneller.", "Es ändert sich nichts.", "Der Austausch ginge langsamer."],
    richtig: 2,
    falsch: ["Durch eine dicke Wand haben die Teilchen einen weiteren Weg. Geht das schneller?", "Die Teilchen müssen durch die Wand hindurch. Ein weiterer Weg macht einen Unterschied.", ""],
    grund: "Der Weg wäre länger. Die Wand ist dünner als ein tausendstel Millimeter, das ist gut für den Austausch.",
  },
  {
    frage: "Warum hat die Lunge so viele kleine Bläschen statt eines großen Sacks?",
    antworten: ["So ist die Oberfläche viel größer.", "So ist die Lunge leichter.", "So passt mehr Blut in das Herz."],
    richtig: 0,
    falsch: ["", "Auf das Gewicht kommt es hier nicht an. Denk an die Wand: Wo kann Gas hindurch?", "Das Herz ist ein eigenes Organ. Denk an die Wand: Wo kann Gas hindurch?"],
    grund: "Zusammen haben die Bläschen etwa 100 m² Oberfläche. An jeder Stelle davon kann Gas durch die Wand.",
  },
];
