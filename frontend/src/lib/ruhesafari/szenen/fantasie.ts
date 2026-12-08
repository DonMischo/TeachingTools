import type { Szene } from "../typen";

/**
 * Fantasie: Landschaft (Blender-Render) mit Schneebergen, Schloss, Wasserfall, Wüste, Vulkan
 * und Kristallhöhle. Freie Wiese für Bodenwesen: x 0.3–0.76, y ab 0.84 (links See, rechts Fels).
 * Fabelwesen aus Sagen und eigene Erfindungen (Pilzwichtel, Kristallschnecke).
 */
export const FANTASIE: Szene = {
  id: "fantasie",
  name: "Fantasie",
  icon: "🦄",
  beschreibung: "Ein Zauberland zwischen Schneebergen, Schloss und Vulkan. Fabelwesen zeigen sich nur, wenn niemand sie verscheucht.",
  tiere: [
    { id: "irrlicht", name: "Irrlicht", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.45, 0.72] }, groesse: 0.08, ruhe: "schweben",
      info: "In alten Sagen locken Irrlichter Wanderer vom Weg ins Moor." },
    { id: "fee", name: "Fee", seltenheit: "haeufig", ort: { x: [0.1, 0.9], y: [0.35, 0.6] }, groesse: 0.11, ruhe: "flattern",
      info: "Feen gibt es in Märchen aus ganz Europa – mal hilfsbereit, mal frech." },
    { id: "pilzwichtel", name: "Pilzwichtel", seltenheit: "haeufig", ort: { x: [0.3, 0.76], y: [0.84, 0.95] }, groesse: 0.1, ruhe: "schnuppern",
      info: "Ausgedacht: Pilzwichtel wohnen unter ihrem eigenen Hut und kommen nur bei Stille heraus." },
    { id: "mondhase", name: "Mondhase", seltenheit: "haeufig", ort: { x: [0.3, 0.76], y: [0.84, 0.94] }, groesse: 0.11, ruhe: "atmen",
      info: "In Ostasien erzählt man, im Mondgesicht sei ein Hase zu sehen." },
    { id: "kristallschnecke", name: "Kristallschnecke", seltenheit: "haeufig", ort: { x: [0.3, 0.76], y: [0.88, 0.97] }, groesse: 0.08, ruhe: "atmen",
      info: "Ausgedacht: Ihr Haus wächst aus Kristall und leuchtet, wenn es ruhig ist." },
    { id: "einhorn", name: "Einhorn", seltenheit: "ungewoehnlich", ort: { x: [0.32, 0.72], y: [0.86, 0.95] }, groesse: 0.27, ruhe: "wippen",
      info: "Das Einhorn ist das Wappentier Schottlands." },
    { id: "greif", name: "Greif", seltenheit: "ungewoehnlich", ort: { x: [0.32, 0.72], y: [0.86, 0.95] }, groesse: 0.25, ruhe: "atmen",
      info: "Halb Adler, halb Löwe: Der Greif bewacht in Sagen Gold und Schätze." },
    { id: "wolpertinger", name: "Wolpertinger", seltenheit: "ungewoehnlich", ort: { x: [0.3, 0.76], y: [0.84, 0.94] }, groesse: 0.12, ruhe: "schnuppern",
      info: "Ein bayerisches Fabeltier aus Hase, Ente und Reh – mit Geweih und Flügeln." },
    { id: "phoenix", name: "Phönix", seltenheit: "selten", ort: { x: [0.12, 0.88], y: [0.2, 0.38] }, groesse: 0.2, ruhe: "flattern",
      info: "Der Phönix verbrennt am Ende seines Lebens und steigt aus der Asche neu empor." },
    // zweite Zehnerreihe
    { id: "kobold", name: "Kobold", seltenheit: "haeufig", ort: { x: [0.3, 0.76], y: [0.84, 0.95] }, groesse: 0.1, ruhe: "schnuppern",
      info: "Kobolde sind Hausgeister aus deutschen Sagen: hilfreich, wenn man sie gut behandelt, sonst voller Streiche." },
    { id: "feendrache", name: "Feendrache", seltenheit: "haeufig", ort: { x: [0.1, 0.9], y: [0.38, 0.62] }, groesse: 0.08, ruhe: "flattern",
      info: "Ausgedacht: so klein wie eine Libelle und harmlos – er pustet nur Funken statt Feuer." },
    { id: "laternenfrosch", name: "Laternenfrosch", seltenheit: "haeufig", ort: { x: [0.3, 0.76], y: [0.88, 0.97] }, groesse: 0.07, ruhe: "atmen",
      info: "Ausgedacht: Seine Kehle leuchtet wie eine Laterne, wenn er leise quakt." },
    { id: "wolkenschaf", name: "Wolkenschaf", seltenheit: "haeufig", ort: { x: [0.1, 0.9], y: [0.18, 0.36] }, groesse: 0.12, ruhe: "schweben",
      info: "Ausgedacht: Sein Fell ist so leicht, dass es über die Wiese schwebt." },
    { id: "moosling", name: "Moosling", seltenheit: "haeufig", ort: { x: [0.3, 0.76], y: [0.86, 0.96] }, groesse: 0.08, ruhe: "schnuppern",
      info: "Ausgedacht: Ein Moosling sieht aus wie ein Mooshügel – bis er blinzelt." },
    { id: "elwedritsche", name: "Elwedritsche", seltenheit: "ungewoehnlich", ort: { x: [0.3, 0.76], y: [0.84, 0.94] }, groesse: 0.13, ruhe: "wippen",
      info: "Ein Fabelvogel aus der Pfalz: halb Huhn, halb Ente, mit Geweih – man fängt ihn nur nachts mit Sack und Laterne." },
    { id: "basilisk", name: "Basilisk", seltenheit: "ungewoehnlich", ort: { x: [0.3, 0.76], y: [0.84, 0.94] }, groesse: 0.14, ruhe: "atmen",
      info: "Der Basilisk heißt »kleiner König«, weil er in Sagen eine Krone auf dem Kopf trägt." },
    { id: "gartenschildkroete", name: "Gartenschildkröte", seltenheit: "ungewoehnlich", ort: { x: [0.32, 0.72], y: [0.86, 0.95] }, groesse: 0.2, ruhe: "atmen",
      info: "Ausgedacht: Sie ist so langsam, dass auf ihrem Panzer ein kleiner Garten wächst." },
    { id: "sternenhirsch", name: "Sternenhirsch", seltenheit: "selten", ort: { x: [0.32, 0.72], y: [0.86, 0.95] }, groesse: 0.27, ruhe: "wippen",
      info: "Ausgedacht: Sein Fell trägt ein Sternbild, und das Geweih glitzert wie Eis." },
    { id: "himmelswal", name: "Himmelswal", seltenheit: "episch", ort: { x: [0.2, 0.8], y: [0.2, 0.3] }, groesse: 0.22, ruhe: "schweben",
      info: "Ausgedacht: Er schwimmt durch die Wolken und singt so tief, dass man es nur im Bauch spürt." },
    { id: "drache", name: "Drache", seltenheit: "episch", ort: { x: [0.32, 0.72], y: [0.86, 0.95] }, groesse: 0.36, ruhe: "atmen",
      info: "In China bringen Drachen Glück und Regen, in Europa bewachen sie Höhlen voller Schätze." },
  ],
};
