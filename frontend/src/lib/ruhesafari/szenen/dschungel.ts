import type { Szene } from "../typen";

/** Regenwald: dichtes Grün, ein langer Ast quer durchs Bild (Oberkante y = 0.42) für die Kletterer. */
export const DSCHUNGEL: Szene = {
  id: "dschungel",
  name: "Dschungel",
  icon: "🦜",
  beschreibung: "Feuchter Regenwald voller Blätter und Lianen. Viele Tiere sitzen gut versteckt im Geäst.",
  tiere: [
    { id: "frosch", name: "Pfeilgiftfrosch", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.86, 0.97] }, groesse: 0.07, ruhe: "schnuppern",
      info: "Seine leuchtenden Farben warnen: Ich bin giftig!" },
    { id: "tukan", name: "Tukan", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.42, 0.42] }, groesse: 0.13, ruhe: "wippen",
      info: "Der riesige Schnabel des Tukans ist innen hohl und daher ganz leicht." },
    { id: "ara", name: "Ara", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.42, 0.42] }, groesse: 0.16, ruhe: "wippen",
      info: "Aras können über 60 Jahre alt werden." },
    { id: "kapuziner", name: "Kapuzineraffe", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.42, 0.42] }, groesse: 0.14, ruhe: "schnuppern",
      info: "Kapuzineraffen knacken Nüsse mit Steinen – sie benutzen Werkzeuge." },
    { id: "leguan", name: "Leguan", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.42, 0.42] }, groesse: 0.09, ruhe: "atmen",
      info: "Grüne Leguane sonnen sich hoch oben im Geäst und springen bei Gefahr ins Wasser." },
    { id: "faultier", name: "Faultier", seltenheit: "ungewoehnlich", ort: { x: [0.08, 0.92], y: [0.42, 0.42] }, groesse: 0.15, ruhe: "atmen",
      info: "Faultiere sind so langsam, dass in ihrem Fell Algen wachsen." },
    { id: "tapir", name: "Tapir", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.88], y: [0.76, 0.9] }, groesse: 0.2, ruhe: "schnuppern",
      info: "Mit seinem kurzen Rüssel pflückt der Tapir Blätter und Früchte." },
    { id: "boa", name: "Boa", seltenheit: "ungewoehnlich", ort: { x: [0.08, 0.92], y: [0.42, 0.42] }, groesse: 0.12, ruhe: "atmen",
      info: "Boas sind nicht giftig – sie halten ihre Beute mit ihren Windungen fest." },
    { id: "jaguar", name: "Jaguar", seltenheit: "selten", ort: { x: [0.1, 0.88], y: [0.8, 0.92] }, groesse: 0.17, ruhe: "atmen",
      info: "Jaguare schwimmen gern und jagen sogar im Wasser." },
    { id: "harpyie", name: "Harpyie", seltenheit: "episch", ort: { x: [0.1, 0.9], y: [0.42, 0.42] }, groesse: 0.18, ruhe: "wippen",
      info: "Die Harpyie ist einer der stärksten Greifvögel der Welt." },
  ],
};
