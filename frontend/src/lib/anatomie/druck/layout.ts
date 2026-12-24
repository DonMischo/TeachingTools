/** Aufteilung eines Arbeitsblatts auf A4, alles in Millimetern: Bild, zwei Spalten Schreiblinien, Wortkasten. */
import { beschrifte } from "../bild";

export const RAND = 10, OBEN = 31, FUSS = 17;
/** Kleinster Zeilenabstand, und so weit rücken die Zeilen höchstens auseinander, um beim Teil zu bleiben. */
export const ZEILE_MIN = 7;
const ZEILE = 10;
/** Platz für die Nummer vor der Linie */
export const NUMMER = 7;
const LUECKE = 5, SPALTE_MIN = 40 + NUMMER, SPALTE_BREIT = 62, SPALTE_MAX = 75;
const NAME_PT = 10;
export const WORT_PT = 9, WORT_ZEILE = 5;
const TRENNER = "   ·   ";
const BILD_GEWINN = 1.3;

/** Breite eines Textes in mm bei der Schriftgröße `pt` */
export type Mass = (text: string, pt: number) => number;
type Punkt = { x: number; y: number };

export type Zeile = {
  nr: number; name: string; pt: number;
  /** Anfang und Ende der Zeile (Nummer und Schreiblinie) und ihre Höhe */
  x0: number; x1: number; y: number;
  /** Führungslinie: von der Zeile zur Bildkante und von dort zum Anker */
  linie: [Punkt, Punkt, Punkt];
};

export type Layout = {
  quer: boolean; breite: number; hoehe: number;
  bild: { x: number; y: number; b: number; h: number };
  zeilen: Zeile[];
  /** `extra`: Der Kasten steht auf Seite 2. */
  kasten: { extra: boolean; y: number; zeilen: string[] } | null;
};

/** Namen alphabetisch, in Zeilen gefüllt; kein Name wird getrennt. */
function wortzeilen(namen: string[], platz: number, mass: Mass): string[] {
  const zeilen: string[] = [];
  for (const n of [...namen].sort((a, b) => a.localeCompare(b, "de"))) {
    const laenger = zeilen.length ? zeilen[zeilen.length - 1] + TRENNER + n : "";
    if (laenger && mass(laenger, WORT_PT) <= platz) zeilen[zeilen.length - 1] = laenger;
    else zeilen.push(n);
  }
  return zeilen;
}

/** `marken`: Anker in Bildpunkten des Ausschnitts `bb` × `bh`, mit dem Namen zum Eintragen. */
export function layout(bb: number, bh: number, marken: (Punkt & { name: string })[], wortkasten: boolean, mass: Mass): Layout {
  const spalteMin = Math.min(SPALTE_BREIT, Math.max(SPALTE_MIN, NUMMER + 1 + Math.max(0, ...marken.map(m => mass(m.name, 8)))));
  const jeSpalte = Math.ceil(marken.length / 2);

  const versuche = (extra: boolean) => [false, true].flatMap(quer => {
    const [breite, hoehe] = quer ? [297, 210] : [210, 297];
    const woerter = wortkasten && marken.length ? wortzeilen(marken.map(m => m.name), breite - 2 * RAND - 6, mass) : null;
    const kastenHoehe = woerter && !extra ? woerter.length * WORT_ZEILE + 10 : 0;
    const frei = hoehe - OBEN - FUSS - kastenHoehe;
    if (jeSpalte * ZEILE_MIN > frei) return [];
    const mm = Math.min((breite - 2 * (RAND + spalteMin + LUECKE)) / bb, frei / bh);
    const kasten = woerter && { extra, y: extra ? OBEN : hoehe - FUSS - kastenHoehe + 3, zeilen: woerter };
    return [{ quer, breite, hoehe, frei, mm, kasten }];
  }).sort((a, b) => b.mm - a.mm)[0];

  // Der Kasten kommt auf Seite 2, wenn es sonst nicht passt oder das Bild dadurch viel größer wird.
  // HOECHSTENS viele Zeilen passen dann hochkant immer.
  const dabei = versuche(false), allein = versuche(true)!;
  const { quer, breite, hoehe, frei, mm, kasten } = dabei && allein.mm < BILD_GEWINN * dabei.mm ? dabei : allein;
  const b = bb * mm, h = bh * mm;
  const bild = { x: (breite - b) / 2, y: OBEN + (frei - h) / 2, b, h };
  const spalte = Math.min(SPALTE_MAX, (breite - 2 * RAND - b) / 2 - LUECKE);

  const anker = marken.map((m, nr) => ({ nr, x: m.x * mm, y: bild.y - OBEN + m.y * mm }));
  const zeilen = beschrifte(anker, frei, ZEILE, b)
    // erst die linke Spalte, dann die rechte, jede von oben nach unten
    .sort((p, q) => p.seite.localeCompare(q.seite) || p.y - q.y)
    .map((z, i): Zeile => {
      const links = z.seite === "l";
      const x0 = links ? bild.x - LUECKE - spalte : bild.x + b + LUECKE;
      const y = OBEN + z.y, { name } = marken[z.nr];
      const platz = spalte - NUMMER - 1, voll = mass(name, NAME_PT);
      return {
        nr: i + 1, name, pt: voll <= platz ? NAME_PT : (NAME_PT * platz) / voll,
        x0, x1: x0 + spalte, y,
        linie: [
          { x: links ? x0 + spalte : x0 - 1, y },
          { x: links ? bild.x : bild.x + b, y },
          { x: bild.x + anker[z.nr].x, y: OBEN + anker[z.nr].y },
        ],
      };
    });
  return { quer, breite, hoehe, bild, zeilen, kasten };
}
