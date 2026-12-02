import type { Szene } from "../typen";

/** Korallenriff: Blick unter Wasser auf Korallen und Sand. */
export const RIFF: Szene = {
  id: "riff",
  name: "Korallenriff",
  icon: "🐠",
  beschreibung: "Warmes, klares Wasser über bunten Korallen. Fische trauen sich nur heraus, wenn es ruhig bleibt.",
  tiere: [
    { id: "clownfisch", name: "Clownfisch", seltenheit: "haeufig", ort: { x: [0.08, 0.9], y: [0.55, 0.85] }, groesse: 0.1, ruhe: "schwimmen",
      info: "Clownfische wohnen in Seeanemonen, deren Nesseln ihnen nichts tun." },
    { id: "doktorfisch", name: "Doktorfisch", seltenheit: "haeufig", ort: { x: [0.08, 0.9], y: [0.3, 0.7] }, groesse: 0.13, ruhe: "schwimmen",
      info: "Am Schwanz trägt er eine scharfe Klinge – wie ein Skalpell." },
    { id: "seestern", name: "Seestern", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.88, 0.97] }, groesse: 0.1, ruhe: "atmen",
      info: "Seesterne haben an jeder Armspitze ein einfaches Auge." },
    { id: "qualle", name: "Qualle", seltenheit: "haeufig", ort: { x: [0.1, 0.9], y: [0.25, 0.55] }, groesse: 0.16, ruhe: "schweben",
      info: "Quallen bestehen zu fast 98 Prozent aus Wasser." },
    { id: "schildkroete", name: "Meeresschildkröte", seltenheit: "haeufig", ort: { x: [0.1, 0.85], y: [0.35, 0.65] }, groesse: 0.2, ruhe: "schwimmen",
      info: "Sie kehren zum Eierlegen an den Strand zurück, an dem sie selbst geschlüpft sind." },
    { id: "oktopus", name: "Oktopus", seltenheit: "haeufig", ort: { x: [0.1, 0.9], y: [0.86, 0.95] }, groesse: 0.13, ruhe: "schweben",
      info: "Ein Oktopus hat drei Herzen und kann in Sekunden seine Farbe ändern." },
    { id: "seepferdchen", name: "Seepferdchen", seltenheit: "selten", ort: { x: [0.1, 0.9], y: [0.6, 0.82] }, groesse: 0.13, ruhe: "schweben",
      info: "Selten! Bei Seepferdchen trägt der Vater die Jungen aus." },
    { id: "mantarochen", name: "Mantarochen", seltenheit: "selten", ort: { x: [0.15, 0.85], y: [0.2, 0.4] }, groesse: 0.24, ruhe: "flattern",
      info: "Sehr selten! Mantas haben im Verhältnis zum Körper eines der größten Gehirne aller Fische." },
  ],
};
