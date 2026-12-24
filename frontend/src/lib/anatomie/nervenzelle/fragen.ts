/** Fragen zum Blatt »Nervenzelle«. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Ein Reiz wird stärker. Was ändert sich am Axon?",
    antworten: ["Jeder Impuls wird höher", "Es kommen mehr Impulse je Sekunde", "Die Impulse laufen viel schneller am Axon"],
    richtig: 1,
    falsch: ["Schieb unter »2 Erregung« den Regler »Reiz« und sieh dir die Kurve an: Alle Zacken sind gleich hoch.", "", "Wie schnell ein Impuls läuft, hängt von der Faser ab. Vergleiche unter »2 Erregung« die Kurve bei schwachem und starkem Reiz."],
    grund: "Ein Impuls ist immer gleich hoch. Ein stärkerer Reiz macht sich durch mehr Impulse je Sekunde bemerkbar.",
  },
  {
    frage: "Warum leitet eine Faser mit Hülle viel schneller?",
    antworten: ["Der Impuls springt von Schnürring zu Schnürring", "Die Hülle drückt den Impuls wie ein Schlauch vorwärts", "Die Faser ist dadurch kürzer"],
    richtig: 0,
    falsch: ["", "Die Hülle drückt nichts. Sieh unter »2 Erregung« nach, an welchen Stellen die untere Faser aufleuchtet.", "Beide Fasern im Bild sind gleich lang. Sieh nach, an welchen Stellen die untere aufleuchtet."],
    grund: "Unter der Hülle entsteht kein Impuls. Er entsteht nur an den Ringen neu und überspringt die Stücke dazwischen.",
  },
  {
    frage: "Warum läuft das Signal an der Synapse nur in eine Richtung?",
    antworten: ["Der Spalt ist auf einer Seite enger", "Die Teilchen werden von der nächsten Zelle nach unten gezogen", "Nur eine Seite hat Bläschen, nur die andere Empfänger"],
    richtig: 2,
    falsch: ["Sieh dir unter »3 Synapse« den Spalt an: Er ist überall gleich breit.", "Nichts zieht die Teilchen. Schicke unter »3 Synapse« einen Impuls und beobachte, wie sie zufällig wandern.", ""],
    grund: "Botenstoff kommt nur aus dem Endknöpfchen, und die Empfänger sitzen nur in der nächsten Zelle.",
  },
  {
    frage: "Welcher Teil einer Nervenzelle nimmt Signale anderer Zellen auf?",
    antworten: ["Das Endknöpfchen", "Die Dendriten", "Die Myelinscheide"],
    richtig: 1,
    falsch: ["Das Endknöpfchen gibt das Signal weiter. Tippe unter »1 Aufbau« die Teile an.", "", "Die Hülle umgibt nur das Axon. Tippe unter »1 Aufbau« die Teile an."],
    grund: "Die verzweigten Dendriten nehmen die Signale auf und leiten sie zum Zellkörper.",
  },
];
