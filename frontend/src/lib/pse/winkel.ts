/**
 * Welchen Winkel ein flaches Molekülbild zeigen soll — eine Regel für das
 * Lewis-Labor, die Verbindungen und das Teilchenmodell:
 *
 *  - Liegt das Molekül um ein Atom herum wirklich in einer Ebene (zwei
 *    Nachbarn, oder drei ohne freies Paar), steht der gemessene Winkel da.
 *  - Drei Nachbarn und ein freies Paar (Ammoniak) sind eine Pyramide. Alle
 *    drei Winkel zugleich passen nicht aufs Papier. Gezeigt werden die zwei
 *    benachbarten Winkel richtig; die Lücke für das freie Paar wird dadurch zu weit.
 *  - Vier Nachbarn (Methan, CH₃-Gruppen) sind ein Tetraeder mit 109,5°. Flach
 *    wird daraus ein Kreuz mit 90°: der Blick genau zwischen zwei Bindungen hindurch.
 *
 * Gemessene Werte (Gasphase): NIST CCCBDB, cccbdb.nist.gov.
 */
export type Nachbar = { symbol: string; grad: number };

/** Zwei Nachbarn und mindestens ein freies Paar: gewinkelt. */
const GEWINKELT: Record<string, number> = {
  "O:H-H": 104.5, "O:C-H": 107.5, "O:C-C": 111.2, "S:H-H": 92.1,
};
const GEWINKELT_SONST: Record<string, number> = { O: 107, S: 99, N: 110 };

/** Drei Nachbarn und ein freies Paar: Winkel zwischen zwei Bindungen der Pyramide. */
const PYRAMIDE: Record<string, number> = {
  "N:H-H": 106.7, "N:C-H": 111, "N:F-F": 102.4, "P:H-H": 93.3,
};
const PYRAMIDE_SONST: Record<string, number> = { N: 107, P: 100 };

/** Drei Nachbarn ohne freies Paar: eben. Die Zahl am Symbol ist der Bindungsgrad. */
const EBEN: Record<string, number> = {
  "C:H1-O2": 121.9, "C:C1-O2": 122, "C:C1-O1": 110.6, "C:O1-O2": 123,
  "C:H1-H1": 117, "C:C1-C1": 116, "C:C2-H1": 121.2,
};

const paar = (a: string, b: string) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/**
 * Die Winkel zwischen je zwei aufeinanderfolgenden Nachbarn in Grad, einmal
 * rundherum (Summe 360). `ring` steht in Umlaufrichtung; `weit` ist die Lücke
 * zwischen ring[weit] und dem nächsten, in der die freien Paare liegen.
 */
export function zielLuecken(zentrum: string, ring: Nachbar[], freiePaare: number, weit = ring.length - 1): number[] {
  const n = ring.length;
  const nach = (i: number) => ring[(i + 1) % n];
  if (n === 2) {
    const w = freiePaare === 0 ? 180
      : GEWINKELT[`${zentrum}:${paar(ring[0].symbol, ring[1].symbol)}`] ?? GEWINKELT_SONST[zentrum] ?? 109.5;
    return weit === 0 ? [360 - w, w] : [w, 360 - w];
  }
  if (n === 3 && freiePaare > 0) {
    const l = ring.map((a, i) => i === weit ? 0
      : PYRAMIDE[`${zentrum}:${paar(a.symbol, nach(i).symbol)}`] ?? PYRAMIDE_SONST[zentrum] ?? 107);
    l[weit] = 360 - l.reduce((s, x) => s + x, 0);
    return l;
  }
  if (n === 3) {
    const l = ring.map((a, i) => EBEN[`${zentrum}:${paar(a.symbol + a.grad, nach(i).symbol + nach(i).grad)}`] ?? 120);
    // Die Werte sind einzeln gemessen; der Rest auf 360° verteilt sich.
    const rest = (360 - l.reduce((s, x) => s + x, 0)) / 3;
    return l.map(x => x + rest);
  }
  return ring.map(() => 360 / n);
}

/** Ist das flache Bild an diesem Atom nur eine Projektion? */
export const istProjektion = (nachbarn: number, freiePaare: number): boolean =>
  nachbarn >= 4 || (nachbarn === 3 && freiePaare > 0);

/** Der Satz dazu, für alle Blätter gleich. */
export const PROJEKTION_TEXT =
  "Das Bild ist flach. Winkel wie beim Wasser (104,5°) stimmen. Methan und CH₃-Gruppen sind in Wirklichkeit "
  + "ein Tetraeder (109,5°); flach gezeichnet wird daraus ein Kreuz. Ammoniak ist eine Pyramide: Zwei der drei "
  + "Winkel stimmen (107°), der dritte ist durch das Plattdrücken zu weit.";
