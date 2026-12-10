/** »Cyberspace – Hacking-Spiele« in Dashboard und Auswertung: je Spiel ein Bestwert, Rangliste nach Summe. */
import { objekt, type Daten, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht, type Spielstand } from "@/lib/simStand";
import { SPIELE } from "./spiele";

const summe = (d: Daten) =>
  Object.values(objekt(d, "spiele")).reduce<number>((n, s) => n + ((s as Partial<Spielstand>)?.best ?? 0), 0);

export function hackingAnsicht(): SitzungAnsicht {
  const basis = simAnsicht({ spiele: SPIELE.map(s => ({ id: s.id, titel: s.titel, icon: s.icon })) });
  return {
    ...basis,
    spalten: [{ id: "summe", titel: "Punkte (Summe der Bestwerte)", icon: "💾", art: "zahl", wert: summe }, ...basis.spalten],
    rang: { titel: "Summe der Bestwerte", art: "zahl", richtung: "max", wert: summe },
  };
}
