import type { Szene } from "../typen";

/**
 * Fantasie: Landschaft (Blender-Render) mit Schneebergen, Schloss, Wasserfall, Wüste, Vulkan
 * und Kristallfels. Jedes Wesen lebt in seinem Teil der Karte: Fliegendes am Himmel (Phönix
 * beim Vulkan), Frosch und Irrlicht am See links, Elwedritsche am Wasserfallbecken, Hirsch auf
 * dem Schneefeld, Greif auf den Felsen, Basilisk und Drache in der Wüste, Wichtel unter den Bäumen, der Rest
 * auf der Wiese vorn (x 0.3–0.76, y ab 0.84). groesse: Irrlicht 0.05 … Drache 0.259 (wie kreaturen.json, große gestaucht).
 * Fabelwesen aus Sagen und eigene Erfindungen (Pilzwichtel, Kristallschnecke).
 */
export const FANTASIE: Szene = {
  id: "fantasie",
  name: "Fantasie",
  icon: "🦄",
  beschreibung: "Ein Zauberland zwischen Schneebergen, Schloss und Vulkan. Fabelwesen zeigen sich nur, wenn niemand sie verscheucht.",
  tiere: [
    { id: "irrlicht", name: "Irrlicht", seltenheit: "haeufig", ort: { x: [0.05, 0.3], y: [0.7, 0.8] }, groesse: 0.05, ruhe: "schweben",
      info: "In alten Sagen locken Irrlichter Wanderer vom Weg ins Moor." },
    { id: "fee", name: "Fee", seltenheit: "haeufig", ort: { x: [0.32, 0.62], y: [0.42, 0.52] }, groesse: 0.07, ruhe: "flattern",
      info: "Feen gibt es in Märchen aus ganz Europa – mal hilfsbereit, mal frech." },
    { id: "pilzwichtel", name: "Pilzwichtel", seltenheit: "haeufig", ort: { x: [0.37, 0.58], y: [0.57, 0.6] }, groesse: 0.08, ruhe: "schnuppern",
      info: "Ausgedacht: Pilzwichtel wohnen unter ihrem eigenen Hut und kommen nur bei Stille heraus." },
    { id: "mondhase", name: "Mondhase", seltenheit: "haeufig", ort: { x: [0.26, 0.8], y: [0.85, 0.95] }, groesse: 0.09, ruhe: "atmen",
      info: "In Ostasien erzählt man, im Mondgesicht sei ein Hase zu sehen." },
    { id: "kristallschnecke", name: "Kristallschnecke", seltenheit: "haeufig", ort: { x: [0.72, 0.8], y: [0.92, 0.97] }, groesse: 0.05, ruhe: "atmen",
      info: "Ausgedacht: Ihr Haus wächst aus Kristall und leuchtet, wenn es ruhig ist." },
    { id: "einhorn", name: "Einhorn", seltenheit: "ungewoehnlich", ort: { x: [0.28, 0.76], y: [0.87, 0.96] }, groesse: 0.173, ruhe: "wippen",
      info: "Das Einhorn ist das Wappentier Schottlands." },
    { id: "greif", name: "Greif", seltenheit: "ungewoehnlich", ort: { x: [0.56, 0.6], y: [0.56, 0.6] }, groesse: 0.173, ruhe: "atmen",
      info: "Halb Adler, halb Löwe: Der Greif bewacht in Sagen Gold und Schätze." },
    { id: "wolpertinger", name: "Wolpertinger", seltenheit: "ungewoehnlich", ort: { x: [0.26, 0.8], y: [0.85, 0.95] }, groesse: 0.1, ruhe: "schnuppern",
      info: "Ein bayerisches Fabeltier aus Hase, Ente und Reh – mit Geweih und Flügeln." },
    { id: "phoenix", name: "Phönix", seltenheit: "selten", ort: { x: [0.7, 0.92], y: [0.2, 0.32] }, groesse: 0.14, ruhe: "flattern",
      info: "Der Phönix verbrennt am Ende seines Lebens und steigt aus der Asche neu empor." },
    // zweite Zehnerreihe
    { id: "kobold", name: "Kobold", seltenheit: "haeufig", ort: { x: [0.38, 0.58], y: [0.57, 0.6] }, groesse: 0.09, ruhe: "schnuppern",
      info: "Kobolde sind Hausgeister aus deutschen Sagen: hilfreich, wenn man sie gut behandelt, sonst voller Streiche." },
    { id: "feendrache", name: "Feendrache", seltenheit: "haeufig", ort: { x: [0.32, 0.62], y: [0.42, 0.52] }, groesse: 0.07, ruhe: "flattern",
      info: "Ausgedacht: so klein wie eine Libelle und harmlos – er pustet nur Funken statt Feuer." },
    { id: "laternenfrosch", name: "Laternenfrosch", seltenheit: "haeufig", ort: { x: [0.05, 0.28], y: [0.86, 0.92] }, groesse: 0.05, ruhe: "atmen",
      info: "Ausgedacht: Seine Kehle leuchtet wie eine Laterne, wenn er leise quakt." },
    { id: "wolkenschaf", name: "Wolkenschaf", seltenheit: "haeufig", ort: { x: [0.05, 0.95], y: [0.14, 0.26] }, groesse: 0.107, ruhe: "schweben",
      info: "Ausgedacht: Sein Fell ist so leicht, dass es über die Wiese schwebt." },
    { id: "moosling", name: "Moosling", seltenheit: "haeufig", ort: { x: [0.26, 0.8], y: [0.86, 0.96] }, groesse: 0.07, ruhe: "schnuppern",
      info: "Ausgedacht: Ein Moosling sieht aus wie ein Mooshügel – bis er blinzelt." },
    { id: "elwedritsche", name: "Elwedritsche", seltenheit: "ungewoehnlich", ort: { x: [0.42, 0.6], y: [0.76, 0.8] }, groesse: 0.1, ruhe: "wippen",
      info: "Ein Fabelvogel aus der Pfalz: halb Huhn, halb Ente, mit Geweih – man fängt ihn nur nachts mit Sack und Laterne." },
    { id: "basilisk", name: "Basilisk", seltenheit: "ungewoehnlich", ort: { x: [0.6, 0.7], y: [0.71, 0.75] }, groesse: 0.113, ruhe: "atmen",
      info: "Der Basilisk heißt »kleiner König«, weil er in Sagen eine Krone auf dem Kopf trägt." },
    { id: "gartenschildkroete", name: "Gartenschildkröte", seltenheit: "ungewoehnlich", ort: { x: [0.28, 0.76], y: [0.88, 0.96] }, groesse: 0.124, ruhe: "atmen",
      info: "Ausgedacht: Sie ist so langsam, dass auf ihrem Panzer ein kleiner Garten wächst." },
    { id: "sternenhirsch", name: "Sternenhirsch", seltenheit: "selten", ort: { x: [0.04, 0.22], y: [0.6, 0.66] }, groesse: 0.187, ruhe: "wippen",
      info: "Ausgedacht: Sein Fell trägt ein Sternbild, und das Geweih glitzert wie Eis." },
    { id: "himmelswal", name: "Himmelswal", seltenheit: "episch", ort: { x: [0.15, 0.45], y: [0.28, 0.32] }, groesse: 0.216, ruhe: "schweben",
      info: "Ausgedacht: Er schwimmt durch die Wolken und singt so tief, dass man es nur im Bauch spürt." },
    { id: "drache", name: "Drache", seltenheit: "episch", ort: { x: [0.85, 0.88], y: [0.66, 0.7] }, groesse: 0.259, ruhe: "atmen",
      info: "In China bringen Drachen Glück und Regen, in Europa bewachen sie Höhlen voller Schätze." },
  ],
};
