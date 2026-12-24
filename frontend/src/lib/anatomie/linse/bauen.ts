/**
 * Entscheidungen beim Blatt »Bild bauen«: Welcher Hauptstrahl ist gezogen worden (sonst: warum keiner),
 * stimmt sein Weg hinter der Linse, wo liegt der Bildpunkt, welche Aufgabe kommt als nächste.
 * Richtungen sind Winkel in Grad, 0 = waagerecht nach rechts, positiv = nach oben.
 */
import { BANK, KERZE_CM, type Weg } from "./bank";
import { bildgroesse, bildweite, hauptstrahl, type Hauptstrahl, type StrahlArt } from "./optik";

export const ARTEN: StrahlArt[] = ["parallel", "mittelpunkt", "brennpunkt"];
export const STRAHL_NAME: Record<StrahlArt, string> = { parallel: "Parallelstrahl", mittelpunkt: "Mittelpunktstrahl", brennpunkt: "Brennpunktstrahl" };
export const TOLERANZ = 2.5, KNAPP = 8;

export type Aufgabe = { g: number; f: number };
export const winkel = (steigung: number) => Math.atan(steigung) * 180 / Math.PI;
export const steigung = (grad: number) => Math.tan(grad * Math.PI / 180);
const strahlVon = (art: StrahlArt, { g, f }: Aufgabe) => hauptstrahl(art, g, KERZE_CM, f)!;

/** Der Bildpunkt der Flammenspitze (cm): reell unter, virtuell über der Achse. */
export function bildpunkt({ g, f }: Aufgabe): [number, number] {
  const b = bildweite(g, f);
  return [b, -bildgroesse(KERZE_CM, g, b)];
}

/** Ganzer Weg eines Hauptstrahls bis zum Bildrand, dazu die gestrichelten Verlängerungen (Lupe). */
export function wege(art: StrahlArt, a: Aufgabe): { fest: Weg; gestrichelt: Weg[] } {
  const s = strahlVon(art, a), weit = 46;
  const fest: Weg = [[-a.g, KERZE_CM], [0, s.linseY], [weit, s.linseY + s.nach * weit]];
  if (a.g > a.f) return { fest, gestrichelt: [] };
  const zurueck: Weg[] = [[[0, s.linseY], bildpunkt(a)]];
  if (art === "brennpunkt") zurueck.push([[-a.f, 0], [-a.g, KERZE_CM]]);
  return { fest, gestrichelt: zurueck };
}

export type Vor = { art: StrahlArt } | { grund: string };

/** Ein von der Flammenspitze zur Linse gezogener Strahl. */
export function rasteVor(grad: number, a: Aufgabe, fertig: StrahlArt[]): Vor {
  const [naechster] = ARTEN.map(art => ({ art, d: Math.abs(grad - winkel(strahlVon(art, a).vor)) })).sort((x, y) => x.d - y.d);
  const { art, d } = naechster;
  if (d <= TOLERANZ)
    return fertig.includes(art) ? { grund: `Den ${STRAHL_NAME[art]} hast du schon. Nimm einen anderen.` } : { art };
  if (d > KNAPP) return { grund: "Das ist keiner der drei Hauptstrahlen. Ziele waagerecht, durch die Mitte der Linse oder durch F." };
  return {
    grund: art === "parallel" ? "Fast parallel, aber nicht ganz: Der Parallelstrahl läuft genau waagerecht."
      : art === "mittelpunkt" ? "Knapp an der Mitte vorbei: Der Mittelpunktstrahl geht genau durch die Mitte der Linse."
        : a.g > a.f ? "Knapp am Brennpunkt vorbei: Der Brennpunktstrahl geht genau durch F."
          : "Fast: Der Brennpunktstrahl muss so laufen, als käme er genau aus F.",
  };
}

/** Stimmt der Weg hinter der Linse? null = ja, sonst der Grund. */
export function rasteNach(grad: number, art: StrahlArt, a: Aufgabe): string | null {
  const s: Hauptstrahl = strahlVon(art, a);
  if (Math.abs(grad - winkel(s.nach)) <= TOLERANZ) return null;
  return art === "parallel" ? "Ein Parallelstrahl geht hinter der Linse durch den Brennpunkt F′."
    : art === "mittelpunkt" ? "Der Mittelpunktstrahl geht ohne Knick geradeaus weiter."
      : "Ein Brennpunktstrahl läuft hinter der Linse parallel zur optischen Achse.";
}

/** Ist der angetippte Punkt der Bildpunkt? null = ja, sonst der Grund. */
export function trifft([x, y]: [number, number], a: Aufgabe): string | null {
  const [bx, by] = bildpunkt(a);
  if (Math.hypot(x - bx, y - by) <= 1.5) return null;
  return a.g > a.f
    ? "Das Bild der Spitze liegt dort, wo sich deine beiden Strahlen hinter der Linse kreuzen."
    : "Hinter der Linse laufen die Strahlen auseinander. Verlängere sie nach hinten: Die gestrichelten Linien kreuzen sich vor der Linse.";
}

/** Alle Aufgaben, die gut auf die Bank passen: Bild im Ausschnitt, die drei Strahlen gut unterscheidbar. */
export function aufgaben(lupe: boolean): Aufgabe[] {
  const alle: Aufgabe[] = [];
  for (let f = 5; f <= 12; f++) for (let g = 3; g <= 36; g += 0.5) {
    if (lupe ? g > 0.7 * f : g < 1.4 * f) continue;
    const [b, B] = bildpunkt({ g, f });
    const [p, m, z] = ARTEN.map(art => winkel(strahlVon(art, { g, f }).vor));
    if (Math.min(Math.abs(p - m), Math.abs(p - z), Math.abs(m - z)) < 2 * TOLERANZ + 0.5) continue;
    const passt = lupe ? Math.abs(b) <= 34 && Math.abs(B) * BANK.pxProCm <= 66 : b <= 38 && Math.abs(B) <= 13;
    if (passt) alle.push({ g, f });
  }
  return alle;
}
