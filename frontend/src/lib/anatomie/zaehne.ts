/**
 * Die 28 bleibenden Zähne ohne Weisheitszähne. Zähne sind keine Knochen und zählen nicht zu den 206.
 * Die Nummern im Text sind das Zahnschema der Zahnarztpraxis (FDI): erste Ziffer Kieferviertel, zweite Platz ab der Mitte.
 */
import type { Teil } from "./typen";

function zahn(kiefer: "oben" | "unten", platz: number, art: string, de: string, la: string, text: string): Teil {
  const oben = kiefer === "oben";
  return {
    id: `dens-${art}-${oben ? "superior" : "inferior"}`, de: `${de} ${kiefer}`, la: `${la} ${oben ? "superior" : "inferior"}`,
    system: "verdauung", ebene: "knochen", region: "zaehne", anzahl: 2, klasse: 6,
    text: `${text} In der Zahnarztpraxis: ${oben ? 2 : 3}${platz} (links) und ${oben ? 1 : 4}${platz} (rechts).`,
  };
}

export const ZAEHNE: Teil[] = [
  zahn("oben", 1, "incisivus-medialis", "Mittlerer Schneidezahn", "Dens incisivus medialis",
    "Der breiteste Schneidezahn. Mit seiner scharfen Kante beißt du Stücke ab."),
  zahn("oben", 2, "incisivus-lateralis", "Seitlicher Schneidezahn", "Dens incisivus lateralis",
    "Er sitzt zwischen dem mittleren Schneidezahn und dem Eckzahn und ist etwas schmaler als sein Nachbar in der Mitte."),
  zahn("oben", 3, "caninus", "Eckzahn", "Dens caninus",
    "Ein spitzer Zahn zum Festhalten und Reißen. Er hat die längste Wurzel aller Zähne."),
  zahn("oben", 4, "premolaris-primus", "1. Vorbackenzahn", "Dens premolaris primus",
    "Er zerdrückt die Nahrung mit zwei Höckern. Als einziger Vorbackenzahn hat er meist zwei Wurzeln."),
  zahn("oben", 5, "premolaris-secundus", "2. Vorbackenzahn", "Dens premolaris secundus",
    "Er hilft beim Zerkleinern. Im Milchgebiss gibt es keine Vorbackenzähne, sie ersetzen später die Milchbackenzähne."),
  zahn("oben", 6, "molaris-primus", "1. Backenzahn", "Dens molaris primus",
    "Ein großer Mahlzahn mit drei Wurzeln. Er kommt mit etwa sechs Jahren hinter dem letzten Milchzahn."),
  zahn("oben", 7, "molaris-secundus", "2. Backenzahn", "Dens molaris secundus",
    "Er mahlt die Nahrung und kommt mit etwa zwölf Jahren. Dahinter wächst bei vielen noch ein Weisheitszahn."),
  zahn("unten", 1, "incisivus-medialis", "Mittlerer Schneidezahn", "Dens incisivus medialis",
    "Der kleinste bleibende Zahn. Er beißt beim Schließen knapp hinter die oberen Schneidezähne."),
  zahn("unten", 2, "incisivus-lateralis", "Seitlicher Schneidezahn", "Dens incisivus lateralis",
    "Er ist etwas breiter als sein Nachbar in der Mitte. Im Oberkiefer ist es umgekehrt."),
  zahn("unten", 3, "caninus", "Eckzahn", "Dens caninus",
    "Er ist etwas schmaler als der obere Eckzahn und hält mit ihm zusammen die Nahrung fest."),
  zahn("unten", 4, "premolaris-primus", "1. Vorbackenzahn", "Dens premolaris primus",
    "Er hat einen großen und einen kleinen Höcker und meist nur eine Wurzel."),
  zahn("unten", 5, "premolaris-secundus", "2. Vorbackenzahn", "Dens premolaris secundus",
    "Er hat zwei oder drei Höcker und ist etwas größer als der erste Vorbackenzahn."),
  zahn("unten", 6, "molaris-primus", "1. Backenzahn", "Dens molaris primus",
    "Der größte Zahn im Unterkiefer, meist mit fünf Höckern und zwei Wurzeln. Er kommt mit etwa sechs Jahren."),
  zahn("unten", 7, "molaris-secundus", "2. Backenzahn", "Dens molaris secundus",
    "Er mahlt mit vier Höckern und kommt mit etwa zwölf Jahren."),
];
