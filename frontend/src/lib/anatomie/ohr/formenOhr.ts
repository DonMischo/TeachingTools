/**
 * Gemeinsames Werkzeug der Ohrbilder (Übersicht und Mittelohr): Gewebefarben.
 * Formen werden in Bildpunkten beschrieben, die Muster in Millimetern (wie bei den Augenbildern).
 * Alle Farbfunktionen füllen den Bildpunkt P; die meisten lesen T vom letzten Formtreffer.
 */
import { klemme, licht, setze, straehnen, T, zellen, Z } from "../auge/formen";
import type { Rampenname } from "../stil";

/** Bildpunkte je Millimeter der Muster: derselbe Maßstab wie im Augenschnitt. */
export const PX = 6.25;

/** Rundung eines Bandes an der getroffenen Stelle, Licht von oben links. */
export const rundung = (k = 0.92) => licht(T.nx * T.v * 0.95, T.ny * T.v * 0.95, Math.sqrt(klemme(1 - k * T.v * T.v)));

/** Helle Randkante zum Licht, dunkle auf der Gegenseite (nach einem Treffer in einer Fläche). */
export const kante = (breit: number) => klemme(1 - T.rand / breit) * (T.nx * -0.5 + T.ny * -0.6);

/** Schwammknochen mit dichter Rinde; `dicht` (0 … 1) = hartes Felsenbein mit wenigen, kleinen Poren. */
export function knochen(x: number, y: number, rand: number, dicht = 0, z = 3): true {
  const k = -(T.nx * -0.5 + T.ny * -0.6);
  const korn = straehnen(x + 0.4 * y, y, 0.3, 0.45, 31);
  if (rand < 0.5) return setze("os-temporale", "knochen", 0.78 - 0.22 * k + 0.1 * korn, z);
  zellen(x * 0.62 + 0.45 * Math.sin(y * 2.3 + x * 0.7), y + 0.4 * Math.sin(x * 1.9), 0.82);
  const pore = Z.h < 0.84 - 0.45 * dicht ? (0.1 + 0.34 * ((Z.h * 7.3) % 1)) * klemme(rand - 0.3, 0.35, 1) * (1 - 0.4 * dicht) : 0;
  if (Z.d1 < pore) return setze("os-temporale", "knochen", Z.dy + Z.dx > 0.05 ? 0.38 : 0.16, z);
  return setze("os-temporale", "knochen", (Z.d2 - Z.d1 < 0.13 ? 0.76 : 0.62) + 0.14 * dicht + 0.1 * korn, z);
}

/** Luftraum: dunkel, zur Wand hin heller; die untere Wand fängt das Licht. */
export function luft(teil: string, x: number, y: number, rand: number, z = 2): true {
  const nah = klemme(1 - rand / 1.5);
  const k = T.nx * 0.5 + T.ny * 0.6;
  return setze(teil, "pupille", 0.5 + nah * (0.15 + 0.75 * k) + 0.14 * straehnen(x + y, x - y, 0.9, 1.6, 35), z);
}

/** Luft der Paukenhöhle: dieselben Töne wie im Gehörgang, nach unten rechts etwas heller. */
export function hoehlenLuft(x: number, y: number, rand: number, hell: number): true {
  const wand = klemme(1 - rand / 2) * (T.nx * 0.5 + T.ny * 0.6);
  return setze("cavitas-tympani", "pupille", 0.62 + 0.3 * klemme(hell) + 0.25 * wand + 0.14 * straehnen(x + y, x - y, 0.9, 1.6, 35), 2);
}

export function schleimhaut(teil: string, z = 3): true {
  return setze(teil, "bindehaut", 0.56 - 0.24 * (T.nx + T.ny) + 0.12 * straehnen(T.rand, T.nx * 9 + T.ny * 5, 0.8, 2, 41), z);
}

export function haut(teil: string, x: number, y: number, hell: number, z = 4): true {
  zellen(x, y, 0.62);
  const poren = Z.d1 < 0.14 ? -0.15 : Z.d2 - Z.d1 < 0.09 ? 0.09 : 0;
  return setze(teil, "haut", hell + poren + 0.07 * (Z.h - 0.5), z);
}

export function knorpel(teil: string, x: number, y: number, hell: number, z = 4): true {
  zellen(x, y, 0.5);
  return setze(teil, "knorpel", hell + (Z.d1 < 0.13 ? -0.3 : Z.d1 < 0.2 ? 0.2 : 0), z);
}

/** Gelappte Gewebe (Fett, Drüsen): runde Läppchen mit Licht oben links. */
export function lappen(teil: string, stoff: Rampenname, x: number, y: number, g: number, dunkel = 0, z = 1): true {
  zellen(x + 0.25 * Math.sin(y * 1.7), y, g);
  const rund = (-0.5 * Z.dx - 0.6 * Z.dy) * (1.9 / g);
  let h = 0.55 + 0.22 * rund + 0.14 * (Z.h - 0.5);
  if (Z.d2 - Z.d1 < 0.11 * g) h = 0.18;
  else if (Math.hypot(Z.dx + 0.16 * g, Z.dy + 0.19 * g) < 0.09 * g) h = 0.98;
  return setze(teil, stoff, h - dunkel, z);
}

/** Muskel als rundes Band mit Fasern längs. */
export function muskel(teil: string, stoff: Rampenname = "muskel", saat = 3, z = 4): true {
  return setze(teil, stoff, 0.12 + 0.68 * rundung() + 0.45 * straehnen(T.s / PX, T.quer / PX, 0.27, 2.2, saat), z);
}

/** Nervenstrang: längs gebündelt. */
export function nerv(teil: string, z = 3): true {
  const q = T.quer / PX + 5;
  const fuge = q / 0.42 - Math.floor(q / 0.42) < 0.3 ? -0.18 : 0.08;
  return setze(teil, "nerv", 0.2 + 0.62 * rundung() + fuge + 0.22 * straehnen(T.s / PX, q, 0.42, 1.4, 15), z);
}

/** Blutgefäß als glänzendes Rohr mit feinen Querringen. */
export function gefaess(teil: string, stoff: "arterie" | "vene", z = 4): true {
  const glanz = Math.abs(T.v + (T.nx * -0.5 + T.ny * -0.6 > 0 ? -0.45 : 0.45)) < 0.14 ? 0.22 : 0;
  return setze(teil, stoff, 0.1 + 0.68 * rundung(0.85) + glanz + 0.18 * straehnen(T.quer / PX, T.s / PX, 1.5, 0.28, 71), z);
}
