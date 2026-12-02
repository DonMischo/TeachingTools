import type { Szene } from "../typen";

/** Savanne: Grasland mit Akazien. Bilder liegen je Stil unter components/ruhesafari/stile/. */
export const SAVANNE: Szene = {
  id: "savanne",
  name: "Savanne",
  icon: "🦒",
  beschreibung: "Weites Grasland unter Akazien. Wer still ist, sieht bald die ersten Hälse über dem Gras.",
  tiere: [
    { id: "zebra", name: "Zebra", seltenheit: "haeufig", ort: { x: [0.08, 0.9], y: [0.7, 0.9] }, groesse: 0.24, ruhe: "atmen",
      info: "Kein Streifenmuster gleicht dem anderen, wie ein Fingerabdruck." },
    { id: "erdmaennchen", name: "Erdmännchen", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.84, 0.96] }, groesse: 0.12, ruhe: "schnuppern",
      info: "Eins hält immer Wache, während die anderen nach Futter graben." },
    { id: "strauss", name: "Strauß", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.66, 0.84] }, groesse: 0.3, ruhe: "wippen",
      info: "Der größte Vogel der Welt kann nicht fliegen, aber schneller laufen als ein Pferd." },
    { id: "giraffe", name: "Giraffe", seltenheit: "haeufig", ort: { x: [0.08, 0.9], y: [0.62, 0.74] }, groesse: 0.46, ruhe: "wippen",
      info: "Giraffen schlafen oft nur ein paar Minuten am Stück – und meist im Stehen." },
    { id: "warzenschwein", name: "Warzenschwein", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.82, 0.94] }, groesse: 0.12, ruhe: "schnuppern",
      info: "Beim Fressen kniet das Warzenschwein oft auf seinen Vorderbeinen." },
    { id: "elefant", name: "Elefant", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.85], y: [0.64, 0.78] }, groesse: 0.36, ruhe: "atmen",
      info: "Elefanten hören über die Füße: Sie spüren tiefe Töne im Boden." },
    { id: "nashorn", name: "Nashorn", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.86], y: [0.72, 0.86] }, groesse: 0.22, ruhe: "atmen",
      info: "Das Horn des Nashorns besteht aus Keratin – wie unsere Fingernägel." },
    { id: "flusspferd", name: "Flusspferd", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.86], y: [0.74, 0.86] }, groesse: 0.2, ruhe: "atmen",
      info: "Flusspferde verbringen den Tag im Wasser und gehen erst nachts an Land zum Fressen." },
    { id: "gepard", name: "Gepard", seltenheit: "selten", ort: { x: [0.1, 0.9], y: [0.76, 0.92] }, groesse: 0.17, ruhe: "atmen",
      info: "Geparden ruhen sich nach einem Sprint lange im Schatten aus." },
    { id: "schuppentier", name: "Schuppentier", seltenheit: "episch", ort: { x: [0.08, 0.92], y: [0.86, 0.97] }, groesse: 0.1, ruhe: "schnuppern",
      info: "Bei Gefahr rollt es sich zu einer Kugel aus Schuppen zusammen." },
  ],
};
