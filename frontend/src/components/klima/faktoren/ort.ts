/** Lage der Station, Erklärungen und Rückmeldungen (Blatt »Klimafaktoren«). */
import { aride, regenzeit, summeP, type Werte } from "@/lib/klima/diagramm";
import { hoehe, KM, kuesten, NORDRAND, SUEDRAND, type Gebirge, type Lage, type Punkt, type Suche } from "@/lib/klima/kontinent";
import { z } from "@/lib/bausteine/zahlen";

export const GRENZEN = { unten: -60, oben: 70 };
export const START: Punkt = { breite: 50, km: 4500 };

/** Die Station bleibt immer an Land: ganze Breitengrade, Kilometer auf 10 gerundet. */
export function anLand(p: Punkt): Punkt {
  const breite = Math.round(Math.max(Math.ceil(SUEDRAND + 3), Math.min(Math.floor(NORDRAND - 3), p.breite)));
  const [west, ost] = kuesten(breite)!;
  return { breite, km: Math.max(Math.ceil(west / 10) * 10, Math.min(Math.floor(ost / 10) * 10, Math.round(Math.max(0, Math.min(KM, p.km)) / 10) * 10)) };
}

export const breiteText = (b: number) => (b === 0 ? "am Äquator" : `${Math.abs(b)}° ${b > 0 ? "Nord" : "Süd"}`);

export type Faktor = { icon: string; name: string; folge: string };
/** Was hier wirkt, in einfachen Worten. Die Schwellen folgen den Faustformeln in lib/klima/kontinent. */
export function faktoren(p: Punkt, l: Lage, g: Gebirge): Faktor[] {
  const phi = Math.abs(p.breite), h = hoehe(p, g), nah = Math.min(l.west, l.ost);
  const f: Faktor[] = [phi < 24 ? { icon: "☀️", name: "Sonne steht sehr hoch", folge: "sehr warm" }
    : phi < 45 ? { icon: "☀️", name: "Sonne steht hoch", folge: "warm" }
      : phi < 63 ? { icon: "🌤️", name: "Sonne steht schräg", folge: "nur mäßig warm" }
        : { icon: "🌥️", name: "Sonne steht flach", folge: "kalt" }];
  const westwind = phi >= 35 && phi <= 68;
  if (westwind ? l.west < 1500 : nah < 600) f.push({ icon: "🌊", name: "Meer nah", folge: "milde Winter, kühle Sommer (Maritimität: das Meer gleicht aus)" });
  else if (phi >= 24) f.push({ icon: "🏜️", name: "Meer fern", folge: "heiße Sommer, kalte Winter (Kontinentalität: Land wird schnell warm und schnell kalt)" });
  if (westwind && l.west < 2500) f.push({ icon: "💨", name: "Westwinde", folge: "Regen vom Meer im Westen" });
  if (Math.exp(-(((phi - 21) / 9) ** 2)) * Math.exp(-l.west / 280) > 0.25) f.push({ icon: "🔵", name: "Kalter Meeresstrom", folge: "etwas kühler, kaum Regen" });
  if (phi >= 42 && phi <= 70 && l.west < 900) f.push({ icon: "🔴", name: "Warmer Meeresstrom", folge: "milder" });
  if (phi < 12) f.push({ icon: "🌧️", name: "Warme Luft steigt auf", folge: "viel Regen" });
  if (phi >= 8 && phi <= 25 && l.ost < 900) f.push({ icon: "🌬️", name: "Passat (ein Wind, der immer aus Osten zum Äquator weht)", folge: "Regen an der Ostküste" });
  if (phi >= 18 && phi <= 38 && l.ost < 1500) f.push({ icon: "🌦️", name: "Monsun (ein Wind, der mit den Jahreszeiten die Richtung wechselt)", folge: "nasser Sommer" });
  if (phi >= 14 && phi <= 32 && l.ost > 1500) f.push({ icon: "⬇️", name: "Luft sinkt ab", folge: "kaum Wolken, trocken" });
  const wirkt = g === "west" ? phi >= 35 && phi <= 68 : g === "ost" && phi >= 5 && phi <= 60;
  const d = g === "west" ? l.west : l.ost;
  if (wirkt && d < 450) f.push({ icon: "☔", name: "Regenseite der Berge", folge: "die Luft steigt auf, viel Regen" });
  else if (wirkt && d < 2500) f.push({ icon: "🌂", name: "Regenschatten hinter den Bergen", folge: "trockener" });
  if (h >= 600) f.push({ icon: "⛰️", name: `Höhe ${z(h, 0)} m`, folge: `rund ${z(h * 0.006, 0)} °C kühler` });
  return f;
}

/** Was an der Suche noch nicht erfüllt ist, ohne den Ort zu verraten */
export function fehlt(s: Suche, w: Werte, p: Punkt, l: Lage, g: Gebirge): string {
  if (s.gebirge && g !== s.gebirge && (s.id === "schatten" || g === "keins")) return "Dafür brauchst du das Gebirge an der Westküste. Stell es oben bei »Gebirge« ein.";
  const min = Math.min(...w.t), max = Math.max(...w.t), teile: string[] = [];
  if (s.id === "wald") {
    if (min < 18) teile.push("Ein Monat ist kälter als 18 °C.");
    if (aride(w).length) teile.push("Mindestens ein Monat ist trocken.");
  } else if (s.id === "see") {
    if (p.breite < 45) teile.push("Du bist nicht nördlich von 45° Nord.");
    if (max - min > 14) teile.push("Sommer und Winter liegen noch zu weit auseinander.");
  } else if (s.id === "land") teile.push("Zwischen Sommer und Winter liegen noch keine 45 °C.");
  else if (s.id === "winterregen") {
    if (regenzeit(w) !== "winter") teile.push("Der Regen fällt hier nicht vor allem im Winter.");
    if (max <= 18) teile.push("Der Sommer ist nicht warm genug.");
    if (!teile.length) teile.push("Hier regnet es insgesamt zu wenig.");
  } else if (s.id === "kueste") {
    if (Math.min(l.west, l.ost) > 200) teile.push("Das Meer ist mehr als 200 km entfernt.");
    else teile.push("Hier ist keine Wüste: Es fällt noch zu viel Regen.");
  } else if (s.id === "monsun") {
    if (p.breite < 20) teile.push("Du bist nicht nördlich von 20° Nord.");
    if (w.p[6] < 150) teile.push("Im Juli regnet es weniger als 150 mm.");
    if (w.p[6] < 7 * w.p[0]) teile.push("Der Juli ist nicht siebenmal so nass wie der Januar.");
  } else if (s.id === "schatten") {
    if (p.breite < 45) teile.push("Du bist nicht nördlich von 45° Nord.");
    else if (p.breite >= 62) teile.push("So weit im Norden zählt es nicht: Dort ist es wegen der Kälte trocken.");
    if (summeP(w) >= 350) teile.push("Im Jahr fallen noch 350 mm Regen oder mehr.");
    if (l.west > 1500) teile.push("Du bist mehr als 1500 km von der Westküste entfernt.");
  } else {
    if (min < 10) teile.push("Ein Monat ist kälter als 10 °C.");
    if (max > 18) teile.push("Ein Monat ist wärmer als 18 °C.");
  }
  return teile.join(" ");
}
