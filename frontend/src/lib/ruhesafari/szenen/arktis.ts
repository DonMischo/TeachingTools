import type { Szene } from "../typen";

/** Arktis: Packeis, offenes Meer am Horizont (y 0.56–0.63); nachts Polarlicht. */
export const ARKTIS: Szene = {
  id: "arktis",
  name: "Arktis",
  icon: "🐻‍❄️",
  beschreibung: "Packeis und Schnee bis zum Horizont. In der Stille wagen sich die Tiere des Nordens hervor.",
  tiere: [
    { id: "eisbaer", name: "Eisbär", seltenheit: "haeufig", ort: { x: [0.1, 0.88], y: [0.72, 0.86] }, groesse: 0.26, ruhe: "atmen",
      info: "Unter dem weißen Fell ist die Haut des Eisbären schwarz – sie nimmt die Wärme der Sonne auf." },
    { id: "polarfuchs", name: "Polarfuchs", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.8, 0.95] }, groesse: 0.13, ruhe: "schnuppern",
      info: "Im Sommer ist sein Fell braun, im Winter schneeweiß." },
    { id: "schneehase", name: "Schneehase", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.82, 0.96] }, groesse: 0.11, ruhe: "atmen",
      info: "Seine breiten, behaarten Pfoten wirken wie Schneeschuhe." },
    { id: "robbe", name: "Robbe", seltenheit: "haeufig", ort: { x: [0.08, 0.92], y: [0.7, 0.8] }, groesse: 0.15, ruhe: "atmen",
      info: "Robben können über eine Stunde lang die Luft anhalten." },
    { id: "rentier", name: "Rentier", seltenheit: "haeufig", ort: { x: [0.1, 0.88], y: [0.7, 0.84] }, groesse: 0.27, ruhe: "wippen",
      info: "Bei Rentieren tragen auch die Weibchen ein Geweih." },
    { id: "walross", name: "Walross", seltenheit: "haeufig", ort: { x: [0.1, 0.88], y: [0.68, 0.76] }, groesse: 0.17, ruhe: "atmen",
      info: "Mit seinen langen Stoßzähnen zieht sich das Walross aufs Eis." },
    { id: "schneeeule", name: "Schneeeule", seltenheit: "selten", ort: { x: [0.08, 0.92], y: [0.78, 0.92] }, groesse: 0.12, ruhe: "wippen",
      info: "Selten! Schneeeulen jagen auch am Tag – im Sommer wird es in der Arktis gar nicht dunkel." },
    { id: "narwal", name: "Narwal", seltenheit: "selten", ort: { x: [0.12, 0.88], y: [0.6, 0.62] }, groesse: 0.15, ruhe: "schwimmen",
      info: "Sehr selten! Der lange Zahn des Narwals wird bis zu drei Meter lang." },
  ],
};
