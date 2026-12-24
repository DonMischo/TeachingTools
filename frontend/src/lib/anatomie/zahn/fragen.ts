/** Fragen zum Blatt »Zahn«. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Was löst den Zahnschmelz auf?",
    antworten: ["Der Zucker selbst", "Säure, die Bakterien aus Zucker machen", "Der Speichel, der nach dem Essen im Mund steht"],
    richtig: 1,
    falsch: ["Zucker allein greift den Schmelz nicht an. Sieh in Stufe 2 nach, wer die roten Rauten abgibt.", "", "Der Speichel hilft dem Zahn. Spiele in Stufe 2 die Uhr ab und achte auf die blauen Punkte."],
    grund: "Die Bakterien im Belag machen aus Zucker Säure. Die holt Mineral aus dem Schmelz.",
  },
  {
    frage: "Warum sind viele kleine Schlucke Limo schlechter als ein Glas auf einmal?",
    antworten: ["Der pH bleibt viel länger unter 5,5", "In kleinen Schlucken ist mehr Zucker", "Der Speichel wird dabei aufgebraucht"],
    richtig: 0,
    falsch: ["", "Die Menge ist dieselbe. Lege in Stufe 2 beide Arten auf den Tag und vergleiche die Minuten.", "Speichel wird immer neu gebildet. Vergleiche in Stufe 2 die Kurven der beiden Limo-Arten."],
    grund: "Jeder Schluck bringt neuen Zucker, so hat der Speichel keine Pause, um die Säure abzubauen.",
  },
  {
    frage: "Warum tut ein Loch im Schmelz nicht weh, eines im Zahnbein aber schon?",
    antworten: ["Ein Loch im Schmelz ist immer viel zu klein, als dass man davon etwas spüren könnte", "Der Schmelz heilt von selbst", "Vom Zahnbein führen Kanälchen zum Zahnmark, der Schmelz hat keine"],
    richtig: 2,
    falsch: ["Auf die Größe kommt es nicht an. Vergleiche in Stufe 3, welche Schicht betroffen ist.", "Ein Loch schließt sich nicht wieder. Lies in Stufe 3, was beim Loch im Schmelz steht.", ""],
    grund: "Im Schmelz gibt es keine Nerven und keine Zellen. Über die Kanälchen im Zahnbein kommen Reize bis zum Zahnmark.",
  },
  {
    frage: "Welcher dieser Teile des Zahns ist lebendig?",
    antworten: ["Der Zahnschmelz", "Das Zahnbein mit dem Zahnmark", "Die Füllung aus der Zahnarztpraxis"],
    richtig: 1,
    falsch: ["Schmelz hat keine Zellen und wächst nicht nach. Tippe in Stufe 1 die Schichten an.", "", "Eine Füllung ist ein Werkstoff. Tippe in Stufe 1 die Schichten an."],
    grund: "Im Zahnmark liegen Gefäße und Nervenfasern, und seine Zellen reichen mit Ausläufern ins Zahnbein.",
  },
];
