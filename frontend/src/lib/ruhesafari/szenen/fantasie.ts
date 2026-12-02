import type { Szene } from "../typen";

/**
 * Fantasie: Zauberwiese mit Riesenpilzen, Kristallen und schwebenden Inseln.
 * Fabelwesen aus Sagen und eigene Erfindungen (Pilzwichtel, Kristallschnecke).
 */
export const FANTASIE: Szene = {
  id: "fantasie",
  name: "Fantasie",
  icon: "🦄",
  beschreibung: "Eine Zauberwiese mit Riesenpilzen und schwebenden Inseln. Fabelwesen zeigen sich nur, wenn niemand sie verscheucht.",
  tiere: [
    { id: "irrlicht", name: "Irrlicht", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.45, 0.72] }, groesse: 0.08, ruhe: "schweben",
      info: "In alten Sagen locken Irrlichter Wanderer vom Weg ins Moor." },
    { id: "fee", name: "Fee", seltenheit: "haeufig", ort: { x: [0.1, 0.9], y: [0.35, 0.6] }, groesse: 0.11, ruhe: "flattern",
      info: "Feen gibt es in Märchen aus ganz Europa – mal hilfsbereit, mal frech." },
    { id: "pilzwichtel", name: "Pilzwichtel", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.84, 0.95] }, groesse: 0.1, ruhe: "schnuppern",
      info: "Ausgedacht: Pilzwichtel wohnen unter ihrem eigenen Hut und kommen nur bei Stille heraus." },
    { id: "mondhase", name: "Mondhase", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.82, 0.94] }, groesse: 0.11, ruhe: "atmen",
      info: "In Ostasien erzählt man, im Mondgesicht sei ein Hase zu sehen." },
    { id: "kristallschnecke", name: "Kristallschnecke", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.88, 0.97] }, groesse: 0.08, ruhe: "atmen",
      info: "Ausgedacht: Ihr Haus wächst aus Kristall und leuchtet, wenn es ruhig ist." },
    { id: "einhorn", name: "Einhorn", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.86], y: [0.72, 0.86] }, groesse: 0.27, ruhe: "wippen",
      info: "Das Einhorn ist das Wappentier Schottlands." },
    { id: "greif", name: "Greif", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.86], y: [0.7, 0.84] }, groesse: 0.25, ruhe: "atmen",
      info: "Halb Adler, halb Löwe: Der Greif bewacht in Sagen Gold und Schätze." },
    { id: "wolpertinger", name: "Wolpertinger", seltenheit: "ungewoehnlich", ort: { x: [0.08, 0.92], y: [0.84, 0.94] }, groesse: 0.12, ruhe: "schnuppern",
      info: "Ein bayerisches Fabeltier aus Hase, Ente und Reh – mit Geweih und Flügeln." },
    { id: "phoenix", name: "Phönix", seltenheit: "selten", ort: { x: [0.12, 0.88], y: [0.2, 0.38] }, groesse: 0.2, ruhe: "flattern",
      info: "Der Phönix verbrennt am Ende seines Lebens und steigt aus der Asche neu empor." },
    { id: "drache", name: "Drache", seltenheit: "episch", ort: { x: [0.15, 0.85], y: [0.7, 0.8] }, groesse: 0.36, ruhe: "atmen",
      info: "In China bringen Drachen Glück und Regen, in Europa bewachen sie Höhlen voller Schätze." },
  ],
};
