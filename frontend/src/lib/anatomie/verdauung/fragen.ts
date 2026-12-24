/** Vier Fragen zur Verdauung; `richtig` ist die Nummer der richtigen Antwort, `falsch` sagt je Antwort, was nicht stimmt. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Wozu hat der Dünndarm so viele Zotten?",
    antworten: ["Sie zerkauen die Nahrung weiter.", "Sie vergrößern die Oberfläche.", "Sie bremsen Bakterien aus."],
    richtig: 1,
    falsch: ["Zotten sind viel zu klein und weich zum Kauen. Schalte bei »Dünndarm« auf »Glatte Wand« und zähle.", "", "Um Bakterien geht es hier nicht. Schalte bei »Dünndarm« zwischen »Mit Zotten« und »Glatte Wand« um."],
    grund: "Mehr Oberfläche heißt: In derselben Zeit gehen viel mehr Bausteine ins Blut.",
  },
  {
    frage: "Was macht die Galle mit dem Fett?",
    antworten: ["Sie zerschneidet es in Fettsäuren.", "Sie macht Traubenzucker daraus.", "Sie verteilt es in winzige Tröpfchen."],
    richtig: 2,
    falsch: ["Probiere im Verdauungslabor nur den Gallensaft aus: Wird dabei etwas zerschnitten?", "Traubenzucker entsteht aus Stärke, nicht aus Fett. Sieh dir das Fett im Labor an.", ""],
    grund: "An vielen kleinen Tröpfchen kommt die Schere aus dem Bauchspeichel viel besser an das Fett.",
  },
  {
    frage: "Du kaust lange auf einem Stück Brot. Warum schmeckt es dann süßlich?",
    antworten: ["Speichel zerschneidet Stärke, dabei entsteht Malzzucker.", "Die Zähne machen aus Mehl Salz und Zucker.", "Die Zunge gibt Zucker ab."],
    richtig: 0,
    falsch: ["", "Zähne zerkleinern nur. Gib im Labor Speichel zur Stärke.", "Die Zunge gibt keinen Zucker ab. Gib im Labor Speichel zur Stärke."],
    grund: "Ein Enzym im Speichel schneidet die lange Stärkekette in kürzere Stücke. Ein Teil davon ist Malzzucker.",
  },
  {
    frage: "Wo gelangen die meisten Bausteine der Nahrung ins Blut?",
    antworten: ["Im Magen", "Im Dickdarm", "Im Dünndarm"],
    richtig: 2,
    falsch: ["Der Magen knetet und beginnt die Verdauung des Eiweißes. Geh den Weg noch einmal ab.", "Im Dickdarm geht vor allem Wasser zurück. Geh den Weg noch einmal ab.", ""],
    grund: "Der Dünndarm ist lang und hat Zotten, das macht seine Oberfläche sehr groß.",
  },
];
