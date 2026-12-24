/** Vier Fragen zur Haut; die falschen Antworten schicken zurück zu einem Blatt-Teil. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Warum kühlt Schwitzen nur, wenn der Schweiß verdunstet?",
    antworten: ["Weil der Schweiß aus der Drüse eiskalt kommt.", "Zum Verdunsten braucht er Wärme, und die holt er aus der Haut.", "Weil der Schweiß beim Abtropfen die Wärme wegspült."],
    richtig: 1,
    falsch: ["Der Schweiß kommt aus dem Körper und ist warm. Sieh dir bei »2 Warm und kalt« an, was mit den Tropfen passiert.", "", "Vergleiche bei »2 Warm und kalt« trockene und schwüle Luft beim Rennen: Was bewirken die Tropfen, die abtropfen?"],
    grund: "1 Liter verdunsteter Schweiß nimmt rund 2400 kJ Wärme mit. Abtropfender Schweiß kühlt kaum.",
  },
  {
    frage: "Was machen die Blutgefäße in der Haut, wenn es kalt ist?",
    antworten: ["Sie werden eng.", "Sie werden weit.", "Sie bleiben, wie sie sind."],
    richtig: 0,
    falsch: ["", "Stelle bei »2 Warm und kalt« die Außentemperatur auf 0 °C und sieh dir die oberen Gefäße an.", "Schiebe bei »2 Warm und kalt« die Außentemperatur von ganz warm nach ganz kalt und beobachte die Gefäße."],
    grund: "Durch enge Gefäße fließt weniger warmes Blut nahe an die Oberfläche. So geht weniger Wärme verloren.",
  },
  {
    frage: "Warum spürst du auf der Fingerkuppe zwei nahe Spitzen, auf dem Rücken aber nur eine?",
    antworten: ["Die Haut am Rücken hat keine Fühler.", "Die Nerven vom Rücken leiten viel langsamer.", "Auf der Fingerkuppe liegen die Fühler viel dichter."],
    richtig: 2,
    falsch: ["Auch der Rücken spürt Berührung. Vergleiche bei »3 Fühlen« die Punktfelder beim Zweipunkt-Test.", "Es geht nicht um das Tempo. Vergleiche bei »3 Fühlen« die Punktfelder von Fingerkuppe und Rücken.", ""],
    grund: "Nur wenn zwischen den beiden Spitzen weitere Fühler Platz haben, merkst du, dass es zwei sind.",
  },
  {
    frage: "Was schützt die Zellkerne in der Haut vor UV-Licht?",
    antworten: ["der Farbstoff Melanin", "der Talg aus der Talgdrüse", "das Fett der Unterhaut"],
    richtig: 0,
    falsch: ["", "Talg hält Haut und Haar geschmeidig. Tippe bei »1 Aufbau« auf die Pigmentzelle.", "Die Unterhaut liegt viel zu tief. Tippe bei »1 Aufbau« auf die Pigmentzelle."],
    grund: "Pigmentzellen in der Keimschicht bilden Melanin. Es legt sich wie ein Schirm über die Zellkerne.",
  },
];
