import type { Szene } from "../typen";

/** Urzeit: Farne, Vulkan am Horizont, Dinosaurier und Flugsaurier. */
export const URZEIT: Szene = {
  id: "urzeit",
  name: "Urzeit",
  icon: "🦕",
  beschreibung: "Vor 70 Millionen Jahren: Farne, Schachtelhalme und ein rauchender Vulkan. Ganz leise kommen die Riesen.",
  tiere: [
    { id: "triceratops", name: "Triceratops", seltenheit: "haeufig", ort: { x: [0.1, 0.88], y: [0.76, 0.9] }, groesse: 0.22, ruhe: "atmen",
      info: "Triceratops heißt »Dreihorngesicht«." },
    { id: "stegosaurus", name: "Stegosaurus", seltenheit: "haeufig", ort: { x: [0.1, 0.88], y: [0.74, 0.88] }, groesse: 0.22, ruhe: "atmen",
      info: "Das Gehirn des Stegosaurus war nur etwa so groß wie eine Walnuss." },
    { id: "parasaurolophus", name: "Parasaurolophus", seltenheit: "haeufig", ort: { x: [0.1, 0.88], y: [0.72, 0.86] }, groesse: 0.26, ruhe: "wippen",
      info: "Durch seinen hohlen Kopfkamm konnte er tiefe Töne blasen wie eine Posaune." },
    { id: "ankylosaurus", name: "Ankylosaurus", seltenheit: "haeufig", ort: { x: [0.1, 0.88], y: [0.82, 0.95] }, groesse: 0.19, ruhe: "atmen",
      info: "Sein Panzer und die Keule am Schwanz schützten ihn wie eine Rüstung." },
    { id: "compsognathus", name: "Compsognathus", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.84, 0.95] }, groesse: 0.1, ruhe: "schnuppern",
      info: "Einer der kleinsten Dinosaurier: kaum größer als ein Huhn und sehr flink." },
    { id: "pteranodon", name: "Pteranodon", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.9], y: [0.2, 0.4] }, groesse: 0.2, ruhe: "flattern",
      info: "Pteranodon war kein Dinosaurier, sondern ein Flugsaurier – ohne Zähne im Schnabel." },
    { id: "brachiosaurus", name: "Brachiosaurus", seltenheit: "ungewoehnlich", ort: { x: [0.12, 0.85], y: [0.66, 0.74] }, groesse: 0.5, ruhe: "wippen",
      info: "Er war so hoch wie ein vierstöckiges Haus und fraß Blätter aus den Baumkronen." },
    { id: "spinosaurus", name: "Spinosaurus", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.86], y: [0.74, 0.84] }, groesse: 0.28, ruhe: "atmen",
      info: "Mit seinem Rückensegel und der schmalen Schnauze jagte er vor allem Fische." },
    { id: "trex", name: "Tyrannosaurus", seltenheit: "selten", ort: { x: [0.1, 0.88], y: [0.76, 0.9] }, groesse: 0.32, ruhe: "atmen",
      info: "Der T. rex hatte winzige Arme, aber Zähne so lang wie Bananen." },
    { id: "archaeopteryx", name: "Archaeopteryx", seltenheit: "episch", ort: { x: [0.1, 0.9], y: [0.25, 0.45] }, groesse: 0.14, ruhe: "flattern",
      info: "Halb Dinosaurier, halb Vogel: mit Federn, Zähnen und Krallen an den Flügeln." },
  ],
};
