/** »anatomie« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";
import { objekt } from "@/lib/sitzung/typen";

export const anatomieAnsicht = () => simAnsicht({
  extra: [{ id: "teile", titel: "Teile angesehen", icon: "👀", art: "zahl", wert: d => (objekt(d, "zaehler").teile as number) ?? 0 }],
  aufgaben: [
    { id: "brille", titel: "Passende Brille", icon: "👓" },
    { id: "schaerfe", titel: "Scharf stellen", icon: "🔭" },
    { id: "brennweite", titel: "Brennweite messen", icon: "🔍" },
    { id: "strahlen", titel: "Bild bauen", icon: "📐" },
    { id: "scharf", titel: "Schirm scharf stellen", icon: "🕯️" },
    { id: "kamera-auge", titel: "Kamera und Auge", icon: "📷" },
    { id: "hoerweg", titel: "Weg des Schalls", icon: "👂" },
    { id: "richtung", titel: "Richtung hören", icon: "🧭" },
    { id: "blutweg", titel: "Weg des Blutes", icon: "🔁" },
    { id: "gasaustausch", titel: "Gasaustausch", icon: "💨" },
    { id: "gelenk", titel: "Ellenbogen und Knie", icon: "🦵" },
    { id: "gelenkarten", titel: "Gelenkarten", icon: "⚙️" },
    { id: "puzzle", titel: "Skelett zusammensetzen", icon: "🧩" },
    { id: "roentgen", titel: "Röntgen-Detektiv", icon: "🩻" },
    { id: "nahrungsweg", titel: "Weg der Nahrung", icon: "🍎" },
    { id: "verdauungslabor", titel: "Verdauungslabor", icon: "✂️" },
    { id: "verdauung", titel: "Fragen zur Verdauung", icon: "🍞" },
    { id: "niere", titel: "Niere", icon: "🫘" },
    { id: "blutreise", titel: "Reise eines Blutkörperchens", icon: "🔴" },
    { id: "reiz-reaktion", titel: "Reiz und Reaktion", icon: "⏱️" },
    { id: "finden", titel: "Finde es!", icon: "🎯" },
  ],
});
