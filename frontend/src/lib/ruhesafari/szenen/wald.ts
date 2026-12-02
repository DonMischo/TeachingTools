import type { Szene } from "../typen";

/** Wald: heimischer Mischwald mit Lichtung. */
export const WALD: Szene = {
  id: "wald",
  name: "Wald",
  icon: "🦊",
  beschreibung: "Eine Lichtung im Mischwald. Rehe und Füchse sind scheu – nur in der Stille kommen sie näher.",
  tiere: [
    { id: "eichhoernchen", name: "Eichhörnchen", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.84, 0.95] }, groesse: 0.1, ruhe: "schnuppern",
      info: "Es vergräbt im Herbst Tausende Nüsse – und vergisst viele davon. So wachsen neue Bäume." },
    { id: "igel", name: "Igel", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.88, 0.97] }, groesse: 0.08, ruhe: "schnuppern",
      info: "Ein Igel hat etwa 6000 bis 8000 Stacheln." },
    { id: "hase", name: "Feldhase", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.8, 0.94] }, groesse: 0.13, ruhe: "atmen",
      info: "Feldhasen schlagen Haken: Sie wechseln im vollen Lauf blitzschnell die Richtung." },
    { id: "fuchs", name: "Fuchs", seltenheit: "haeufig", ort: { x: [0.08, 0.9], y: [0.78, 0.92] }, groesse: 0.16, ruhe: "schnuppern",
      info: "Füchse hören eine Maus unter der Schneedecke quieken." },
    { id: "rotkehlchen", name: "Rotkehlchen", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.86, 0.96] }, groesse: 0.06, ruhe: "wippen",
      info: "Rotkehlchen singen auch im Winter und sogar nachts unter Straßenlaternen." },
    { id: "reh", name: "Reh", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.88], y: [0.7, 0.84] }, groesse: 0.26, ruhe: "atmen",
      info: "Rehkitze haben weiße Flecken, damit sie im Sonnenlicht am Waldboden kaum auffallen." },
    { id: "dachs", name: "Dachs", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.88], y: [0.84, 0.95] }, groesse: 0.12, ruhe: "schnuppern",
      info: "Dachse graben riesige Baue mit vielen Gängen, die oft über Generationen bewohnt werden." },
    { id: "wildschwein", name: "Wildschwein", seltenheit: "ungewoehnlich", ort: { x: [0.1, 0.88], y: [0.78, 0.9] }, groesse: 0.17, ruhe: "schnuppern",
      info: "Frischlinge tragen helle Längsstreifen – wie ein Tarnmuster im Laub." },
    { id: "luchs", name: "Luchs", seltenheit: "selten", ort: { x: [0.1, 0.88], y: [0.76, 0.9] }, groesse: 0.2, ruhe: "atmen",
      info: "Die Haarpinsel an den Ohren helfen ihm vielleicht beim Hören." },
    // sitzt auf dem Ast des großen Baums links (Bild je Stil)
    { id: "waldkauz", name: "Waldkauz", seltenheit: "episch", ort: { x: [0.15, 0.25], y: [0.478, 0.478] }, groesse: 0.13, ruhe: "wippen",
      info: "Eulen fliegen fast lautlos – ihre Federn haben weiche, gezackte Ränder." },
  ],
};
