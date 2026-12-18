/** Gerüst für das Spielkonzept (zwei Seiten): die fünf Kapitel aus Einheit 10, mit Fragen als Starthilfe. */
import { leeresDokument, type Dokument } from "./datei";

export const KONZEPT_TEXT = [
  "# Idee",
  "",
  "Worum geht es in deinem Spiel? Wer spielt mit, was muss man schaffen? Schreibe drei bis fünf Sätze.",
  "",
  "# Figuren",
  "",
  "Welche Figuren gibt es? Trage sie in eine Tabelle ein.",
  "",
  "| Figur | Fähigkeit | Leben |",
  "| --- | --- | --- |",
  "|  |  |  |",
  "|  |  |  |",
  "",
  "# Regeln",
  "",
  "Wie gewinnt man, und wann verliert man? Schreibe die wichtigsten Regeln als Liste.",
  "",
  "- Regel 1",
  "- Regel 2",
  "",
  "# Aufgaben im Team",
  "",
  "Wer macht was? Zeichnen, Programmieren, Ton, Test.",
  "",
  "# Quellen",
  "",
  "Woher stammen Bilder, Töne oder Ideen? Schreibe die Quelle dazu.",
].join("\n");

export const konzeptDokument = (): Dokument => ({ ...leeresDokument(), titel: "Mein Spielkonzept", inhaltsverzeichnis: true, text: KONZEPT_TEXT });
