/** Vier Fragen zur Fortpflanzung; die falschen Antworten schicken zurück zu Bild oder Regler. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Wo findet die Befruchtung meist statt?",
    antworten: ["im Eierstock", "im äußeren Teil des Eileiters", "in der Schleimhaut der Gebärmutter"],
    richtig: 1,
    falsch: ["Im Eierstock reift die Eizelle. Stelle im Zyklus »mit Befruchtung« ein und sieh, wo sie sich zum ersten Mal teilt.", "", "Dort kommt der Keim erst später an. Ziehe im Zyklus den Regler vom Eisprung an Tag für Tag weiter."],
    grund: "Die Eizelle lebt nach dem Eisprung nur etwa 12 bis 24 Stunden. Die Spermien treffen sie meist schon im äußeren Teil des Eileiters.",
  },
  {
    frage: "Wozu wird die Schleimhaut der Gebärmutter in jedem Zyklus dicker?",
    antworten: ["damit sich ein Keim einnisten kann", "damit die Eizelle im Eierstock reifen kann", "damit die Gebärmutter warm bleibt"],
    richtig: 0,
    falsch: ["", "Die Eizelle reift im Eibläschen, nicht in der Schleimhaut. Sieh dir im Zyklus den Eierstock an.", "Zum Wärmen dient sie nicht. Stelle »mit Befruchtung« ein und sieh, was in der Schleimhaut ankommt."],
    grund: "Die dicke, gut durchblutete Schleimhaut nimmt den Keim auf. Kommt keiner, wird sie mit der Blutung abgestoßen.",
  },
  {
    frage: "Mischt sich das Blut der Mutter mit dem Blut des Kindes?",
    antworten: ["Ja, es ist dasselbe Blut.", "Nur in den ersten Wochen, danach nicht mehr.", "Nein, eine dünne Wand trennt beide."],
    richtig: 2,
    falsch: ["Öffne »Austausch ansehen« und verfolge die roten Scheiben. Wechselt eine die Seite?", "Auch dann nicht. Sieh dir die Wand der Zotte beim Austausch an.", ""],
    grund: "Nur kleine Stoffe gehen durch die Wand der Zotte. Die roten Blutkörperchen bleiben auf ihrer Seite.",
  },
  {
    frage: "Warum liegen die Hoden außerhalb des Bauches?",
    antworten: ["Im Bauch wäre kein Platz.", "Spermien entstehen nur, wenn es etwas kühler ist.", "Im Bauch bekämen die Spermien zu wenig Sauerstoff."],
    richtig: 1,
    falsch: ["Am Platz liegt es nicht. Lies bei den männlichen Organen den Satz zur Temperatur.", "", "Sauerstoff bringt das Blut. Lies bei den männlichen Organen den Satz zur Temperatur."],
    grund: "Im Hodensack ist es etwa 2 bis 4 °C kühler. Das braucht die Bildung der Spermien.",
  },
];
