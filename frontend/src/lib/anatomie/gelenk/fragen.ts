/** Vier Fragen zum Antippen; `richtig` ist die Nummer der richtigen Antwort, `falsch` sagt je Antwort, was nicht stimmt. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Warum braucht der Ellenbogen zwei Muskeln, die gegeneinander arbeiten?",
    antworten: ["Muskeln können nur ziehen, nicht schieben.", "Ein Muskel allein wäre zu kurz.", "Einer ist als Ersatz da."],
    richtig: 0,
    falsch: ["", "Schau dir den Bizeps beim Strecken an: Er wird lang. Kann er dabei den Arm wegschieben?", "Beide werden gebraucht. Drücke »Bizeps zieht« und »Trizeps zieht« und vergleiche."],
    grund: "Ein Muskel kann sich nur zusammenziehen. Der Beuger beugt, der Strecker holt den Arm zurück. Solche Partner heißen Gegenspieler.",
  },
  {
    frage: "Warum muss der Bizeps viel stärker ziehen, als die Kugel wiegt?",
    antworten: ["Weil der Muskel schwer ist.", "Er setzt nah an der Achse an, die Kugel ist weit weg.", "Weil die Kugel beim Heben schwerer wird."],
    richtig: 1,
    falsch: ["Auf das Gewicht des Muskels kommt es nicht an. Vergleiche die Abstände vom Ellenbogen zum Ansatz und zur Kugel.", "", "Die Kugel wiegt immer gleich viel. Schieb die Beugung hin und her und vergleiche die Abstände."],
    grund: "Die Sehne setzt nur wenige Zentimeter neben der Achse an. Das ist ein kurzer Hebel: viel Kraft, aber nur ein kurzer Weg.",
  },
  {
    frage: "Wozu ist die Kniescheibe gut?",
    antworten: ["Sie hält die Kreuzbänder fest.", "Sie verbindet Oberschenkelknochen und Wadenbein.", "Sie gibt der Sehne Abstand vom Gelenk, also einen längeren Hebel."],
    richtig: 2,
    falsch: ["Die Kreuzbänder liegen innen im Gelenk. Sieh dir im Schnitt an, womit die Kniescheibe verbunden ist.", "Zum Wadenbein führt von der Kniescheibe nichts. Beuge das Knie und verfolge die Sehne.", ""],
    grund: "Die Kniescheibe liegt in der Sehne wie ein Abstandshalter. So zieht der Muskel mit einem längeren Hebel und braucht weniger Kraft.",
  },
  {
    frage: "Was tut das vordere Kreuzband?",
    antworten: ["Es hält das Schienbein davon ab, nach vorn zu rutschen.", "Es beugt das Knie.", "Es dämpft Stöße wie ein Kissen."],
    richtig: 0,
    falsch: ["", "Bänder ziehen sich nicht zusammen, sie halten nur fest. Beugen können nur Muskeln.", "Das Dämpfen übernehmen Knorpel und Menisken. Probiere im Schnitt den Modellversuch aus."],
    grund: "Die Kreuzbänder halten die beiden Knochen beim Beugen zusammen. Ohne das vordere Band rutscht das Schienbein nach vorn.",
  },
];
