/** Modell zum Blatt »Zahn«: pH im Zahnbelag und Mineral im Schmelz über einen Modelltag, in Schritten von 1 Minute. */

/** Minuten seit Mitternacht */
export const BEGINN = 6 * 60, ENDE = 22 * 60;
/** Darunter verliert Schmelz Mineral. */
export const KRITISCH = 5.5;

/** `tief`: kleinster pH bei dickem Belag (null = kein Säureangriff); `dauer`: so lange wird gegessen oder getrunken. */
export const ARTEN = {
  limo: { name: "Limo auf einmal", tief: 4.5, dauer: 0 },
  schlucke: { name: "Limo in kleinen Schlucken (2 Stunden)", tief: 4.5, dauer: 120 },
  bonbon: { name: "Bonbon", tief: 4.5, dauer: 10 },
  apfel: { name: "Apfel", tief: 5.4, dauer: 0 },
  brot: { name: "Käsebrot", tief: 5.0, dauer: 0 },
  kaese: { name: "Stück Käse", tief: null, dauer: 0 },
  wasser: { name: "Wasser", tief: null, dauer: 0 },
  mahlzeit: { name: "Mahlzeit", tief: 5.0, dauer: 0 },
} as const;
export type Art = keyof typeof ARTEN;
export type Essen = { zeit: number; art: Art };

export const MAHLZEITEN: (Essen & { name: string })[] = [
  { zeit: 7 * 60, art: "mahlzeit", name: "Frühstück" },
  { zeit: 13 * 60, art: "mahlzeit", name: "Mittagessen" },
  { zeit: 18 * 60, art: "mahlzeit", name: "Abendessen" },
];
export const PUTZZEITEN = { morgens: 7 * 60 + 30, abends: 19 * 60 + 30 };
export type Putzen = Record<keyof typeof PUTZZEITEN, boolean>;
export const UNGEPUTZT: Putzen = { morgens: false, abends: false };

/** So lange bleibt nach dem Essen noch Zucker im Belag. */
const NACHLAUF = 20;
/** So lange ist der Belag nach dem Putzen dünn; dann fällt der pH weniger tief. */
const DUENN = 240;

export type Minute = { ph: number; mineral: number; zucker: boolean; duenn: boolean };

/** Ein Eintrag je Minute von `BEGINN` bis `ENDE`; Mineral in Prozent des Anfangswerts. */
export function verlauf(essen: Essen[], putzen: Putzen = UNGEPUTZT): Minute[] {
  const aus: Minute[] = [];
  let ph = 6.8, mineral = 100;
  for (let t = BEGINN; t <= ENDE; t++) {
    const duenn = (["morgens", "abends"] as const).some(w => putzen[w] && t >= PUTZZEITEN[w] && t < PUTZZEITEN[w] + DUENN);
    const ruhe = duenn ? 7.0 : 6.8;
    let ziel = Infinity;
    for (const e of essen) {
      const { tief, dauer } = ARTEN[e.art];
      if (tief !== null && t > e.zeit && t <= e.zeit + dauer + NACHLAUF) ziel = Math.min(ziel, tief + (duenn ? 0.4 : 0));
    }
    const zurueck = ruhe + (ph - ruhe) * Math.exp(-1 / 30);
    // Mit Zucker fällt der pH in rund 6 Minuten, ohne kehrt er langsam zum Ruhewert zurück.
    ph = ph > ziel ? Math.max(ziel, ph - (ruhe - ziel) / 6) : Math.min(ziel, zurueck);
    mineral = ph < KRITISCH ? mineral - 0.25 * (KRITISCH - ph) : Math.min(100, mineral + 0.02 * (ph - KRITISCH));
    aus.push({ ph, mineral, zucker: ziel < Infinity, duenn });
  }
  return aus;
}

export const minutenUnter = (v: Minute[], grenze = KRITISCH) => v.filter(m => m.ph < grenze).length;

/** Minuten unter 5,5, die diese Bonbons zu den Mahlzeiten hinzufügen (Putzen zählt hier nicht mit). */
export const bonbonMinuten = (zeiten: number[]) =>
  minutenUnter(verlauf([...MAHLZEITEN, ...zeiten.map(zeit => ({ zeit, art: "bonbon" as const }))])) - minutenUnter(verlauf(MAHLZEITEN));
/** »Drei Süßigkeiten«: gelöst, wenn alle drei zusammen mit oder gleich nach einer Mahlzeit kommen. */
export const tagGeloest = (zeiten: number[]) => zeiten.length === 3 && bonbonMinuten(zeiten) <= 37;
