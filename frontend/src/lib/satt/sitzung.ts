/** »satt« in Dashboard und Auswertung: der höchste eigene Bestand. Keine Rangliste, denn viel zu haben ist hier nicht »gut«. */
import { simAnsicht } from "@/lib/simStand";

export const sattAnsicht = () => simAnsicht({ spiele: [{ id: "bestand", titel: "Höchster Bestand", icon: "🐇" }] });
