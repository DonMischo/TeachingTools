/** Vier Fragen zum Antippen; `richtig` ist die Nummer der richtigen Antwort, `falsch` sagt je Antwort, was nicht stimmt. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Warum ist ein Röhrenknochen innen hohl?",
    antworten: ["Damit er sich wie Gummi biegen kann.", "Als Rohr hält er bei gleich viel Material mehr aus.", "Weil er innen noch nicht fertig gewachsen ist."],
    richtig: 1,
    falsch: ["Ein gesunder Knochen biegt sich nur ganz wenig. Vergleiche bei »Rohr oder Stab?« die Steifigkeit.", "", "Die Höhle bleibt auch beim Erwachsenen. Schiebe bei »Rohr oder Stab?« den Regler »Hohlraum«."],
    grund: "Das Material liegt weiter außen, dort wirkt es gegen das Biegen am stärksten. So ist der Knochen leicht und trotzdem stabil.",
  },
  {
    frage: "Was macht den Knochen hart, und was macht ihn zäh?",
    antworten: ["Kalk macht ihn hart, das Eiweiß Kollagen macht ihn zäh.", "Kollagen macht ihn hart, Kalk macht ihn zäh.", "Das Mark macht ihn hart, das Wasser macht ihn zäh."],
    richtig: 0,
    falsch: ["", "Lege auf der Prüfbank die Probe »ohne Kalk« ein. Ist sie noch hart?", "Das Mark füllt nur die Hohlräume. Vergleiche auf der Prüfbank die Proben »ohne Kalk« und »ohne Eiweiß«."],
    grund: "Ohne Kalk biegt sich der Knochen wie Gummi, ohne Eiweiß bricht er wie Kreide. Erst beides zusammen macht ihn hart und zäh.",
  },
  {
    frage: "Wo entstehen die roten Blutkörperchen?",
    antworten: ["Im gelben Knochenmark.", "In der Knochenhaut.", "Im roten Knochenmark."],
    richtig: 2,
    falsch: ["Gelbes Mark ist vor allem Fett. Tippe im aufgeschnittenen Knochen die Lücken zwischen den Bälkchen an.", "Die Knochenhaut liegt außen und versorgt den Knochen. Tippe im aufgeschnittenen Knochen auf das Innere.", ""],
    grund: "Das rote Mark sitzt zwischen den Bälkchen. Es bildet etwa 2 bis 3 Millionen rote Blutkörperchen je Sekunde.",
  },
  {
    frage: "Warum laufen die Knochenbälkchen in Bögen?",
    antworten: ["Sie zeichnen nach, wo früher die Blutgefäße lagen.", "Sie liegen dort, wo Druck und Zug verlaufen.", "Sie sind zufällig so gewachsen."],
    richtig: 1,
    falsch: ["Die Gefäße verlaufen anders. Schalte im ersten Blatt die »Kraftlinien« ein.", "", "Schalte im ersten Blatt die »Kraftlinien« ein und vergleiche sie mit den Bälkchen."],
    grund: "Wo belastet wird, baut der Körper mehr Knochen. So entsteht ein Netz, das viel trägt und wenig wiegt.",
  },
];
