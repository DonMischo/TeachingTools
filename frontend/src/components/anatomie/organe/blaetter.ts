/** Reiter »Organe« der Sim »Anatomie«: Organe abnehmen, einzelne Organe bei der Arbeit und das Spiel dazu. */
import type { BlattEintrag } from "../Blaetter";
import Atmen from "./Atmen";
import Aufbau from "./Aufbau";
import Finden from "./Finden";
import Fortpflanzung from "./Fortpflanzung";
import Gasaustausch from "./Gasaustausch";
import Haut from "./Haut";
import Herzschlag from "./Herzschlag";
import Kreislauf from "./Kreislauf";
import Niere from "./Niere";
import Verdauung from "./Verdauung";
import Zahn from "./Zahn";

export const ORGANE_BLAETTER: BlattEintrag[] = [
  { id: "aufbau", titel: "🫀 Organe", Blatt: Aufbau },
  { id: "herzschlag", titel: "💓 Herzschlag", Blatt: Herzschlag },
  { id: "kreislauf", titel: "🔁 Blutkreislauf", Blatt: Kreislauf },
  { id: "atmen", titel: "🫁 Atmen", Blatt: Atmen },
  { id: "gasaustausch", titel: "💨 Gasaustausch", Blatt: Gasaustausch },
  { id: "verdauung", titel: "🍎 Verdauung", Blatt: Verdauung },
  { id: "zahn", titel: "🦷 Zahn", Blatt: Zahn },
  { id: "niere", titel: "🫘 Niere", Blatt: Niere },
  { id: "haut", titel: "🖐️ Haut", Blatt: Haut },
  { id: "fortpflanzung", titel: "🌱 Fortpflanzung", Blatt: Fortpflanzung, gesperrt: true },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
