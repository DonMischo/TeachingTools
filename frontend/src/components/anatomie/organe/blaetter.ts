/** Reiter »Organe« der Sim »Anatomie«: Organe abnehmen, Herz und Lunge bei der Arbeit und das Spiel dazu. */
import type { BlattEintrag } from "../Blaetter";
import Atmen from "./Atmen";
import Aufbau from "./Aufbau";
import Finden from "./Finden";
import Gasaustausch from "./Gasaustausch";
import Herzschlag from "./Herzschlag";
import Kreislauf from "./Kreislauf";
import Niere from "./Niere";
import Verdauung from "./Verdauung";

export const ORGANE_BLAETTER: BlattEintrag[] = [
  { id: "aufbau", titel: "🫀 Organe", Blatt: Aufbau },
  { id: "herzschlag", titel: "💓 Herzschlag", Blatt: Herzschlag },
  { id: "kreislauf", titel: "🔁 Blutkreislauf", Blatt: Kreislauf },
  { id: "atmen", titel: "🫁 Atmen", Blatt: Atmen },
  { id: "gasaustausch", titel: "💨 Gasaustausch", Blatt: Gasaustausch },
  { id: "verdauung", titel: "🍎 Verdauung", Blatt: Verdauung },
  { id: "niere", titel: "🫘 Niere", Blatt: Niere },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
