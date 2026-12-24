/** Vier Fragen zum Gehirn; `richtig` ist die Nummer der richtigen Antwort. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Warum hat die Hand viel mehr Rinde als der Rücken?",
    antworten: ["Weil die Hand weiter vom Gehirn entfernt ist.", "Weil sie viele Fühler hat und sehr genau bewegt wird.", "Weil sie öfter friert."],
    richtig: 1,
    falsch: ["Die Entfernung spielt keine Rolle. Vergleiche in »2 Fühlen und Bewegen« Lippen und Rumpf.", "", "Frieren ändert nichts daran. Lies bei »2 Fühlen und Bewegen«, wovon die Größe abhängt."],
    grund: "Viele Fühler und feine Bewegungen brauchen viele Nervenzellen, also viel Rinde.",
  },
  {
    frage: "Die Bewegungsrinde der linken Hirnhälfte arbeitet. Was bewegt sich?",
    antworten: ["die rechte Hand", "die linke Hand", "immer beide Hände"],
    richtig: 0,
    falsch: ["", "Sieh dir in »2 Fühlen und Bewegen« die kleine Skizze mit den gekreuzten Bahnen an.", "Jede Hälfte steuert vor allem eine Körperseite. Sieh dir die Skizze mit der Kreuzung an."],
    grund: "Die Bahnen kreuzen zum größten Teil im verlängerten Mark.",
  },
  {
    frage: "Was macht das Kleinhirn, wenn du Rad fährst?",
    antworten: ["Es entscheidet, wohin du fährst.", "Es sieht die Straße.", "Es stimmt Bewegungen und Gleichgewicht fein ab."],
    richtig: 2,
    falsch: ["Entscheiden ist Sache des Stirnlappens. Folge in »1 Wer macht was?« dem Ball.", "Sehen übernimmt die Sehrinde. Folge in »1 Wer macht was?« dem Ball.", ""],
    grund: "Das Kleinhirn bessert Bewegungen laufend nach, ohne dass du darüber nachdenkst.",
  },
  {
    frage: "Warum drückt das schwere Gehirn nicht auf den Schädelboden?",
    antworten: ["Es hängt an den Haaren.", "Das Hirnwasser trägt es durch den Auftrieb.", "Es ist innen hohl und wiegt fast nichts."],
    richtig: 1,
    falsch: ["Haare sitzen außen auf der Kopfhaut. Sieh dir »3 Gut verpackt« an.", "", "Die Hirnkammern sind klein, das Gehirn wiegt rund 1,3 bis 1,4 kg. Vergleiche die Balken in »3 Gut verpackt«."],
    grund: "Im Hirnwasser wiegt das Gehirn nur noch so viel wie etwa 50 g.",
  },
];
