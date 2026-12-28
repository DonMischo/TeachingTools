/**
 * Der Mond aus der Nähe: Karte der Vorderseite, Vergleich mit der Erde und
 * »Das Zimmer ist das All« (das Handy als Mond in der ausgestreckten Hand).
 */
import { KOERPER_NACH_ID } from "./daten";
import { rund } from "./himmel";

const GRAD = Math.PI / 180;

export interface Mondziel {
  id: string; name: string; art: "meer" | "krater" | "landung";
  /** selenografisch: Nord und Ost positiv (Ost = rechts, vom Norden der Erde aus) */
  breite: number; laenge: number;
  text: string;
}

/** Was man mit bloßem Auge oder Fernglas findet. */
export const MONDZIELE: Mondziel[] = [
  { id: "ruhe", name: "Meer der Ruhe", art: "meer", breite: 8.5, laenge: 31.4, text: "Mare Tranquillitatis. Ein Meer ohne Wasser: vor über drei Milliarden Jahren lief hier dunkle Lava in ein riesiges Einschlagbecken." },
  { id: "heiterkeit", name: "Meer der Heiterkeit", art: "meer", breite: 28, laenge: 17.5, text: "Mare Serenitatis. Fast kreisrund, weil die Lava einen Einschlagkrater gefüllt hat." },
  { id: "regen", name: "Regenmeer", art: "meer", breite: 32.8, laenge: -15.6, text: "Mare Imbrium. Über 1 100 km breit. Am Rand stehen Gebirge, die der Einschlag aufgeworfen hat." },
  { id: "krisen", name: "Meer der Gefahren", art: "meer", breite: 17, laenge: 59.1, text: "Mare Crisium. Der kleine dunkle Fleck am rechten Rand; er taucht nach Neumond als erster auf." },
  { id: "stuerme", name: "Ozean der Stürme", art: "meer", breite: 18.4, laenge: -50, text: "Oceanus Procellarum. Die größte dunkle Fläche, so groß wie halb Europa." },
  { id: "wolken", name: "Wolkenmeer", art: "meer", breite: -21.3, laenge: -16.6, text: "Mare Nubium. Seine Lava ist jünger als die hellen Hochländer ringsum, darum trägt es weniger Krater." },
  { id: "tycho", name: "Tycho", art: "krater", breite: -43.3, laenge: -11.4, text: "85 km breit und nur rund 100 Millionen Jahre alt. Bei Vollmond laufen helle Strahlen über den halben Mond: ausgeworfenes Gestein." },
  { id: "kopernikus", name: "Kopernikus", art: "krater", breite: 9.6, laenge: -20.1, text: "93 km breit, 3,8 km tief, mit Bergen in der Mitte. Am besten zu sehen kurz nach dem ersten Viertel." },
  { id: "kepler", name: "Kepler", art: "krater", breite: 8.1, laenge: -38, text: "Nur 31 km breit, aber sein heller Strahlenkranz fällt mitten in der dunklen Lava auf." },
  { id: "plato", name: "Plato", art: "krater", breite: 51.6, laenge: -9.4, text: "Ein Krater, dessen Boden mit dunkler Lava vollgelaufen ist." },
  { id: "apollo11", name: "Landeplatz Apollo 11", art: "landung", breite: 0.7, laenge: 23.5, text: "Hier betraten am 20. Juli 1969 (bei uns war es schon der 21.) zum ersten Mal Menschen den Mond. Die Fußspuren sind noch da: es gibt keinen Wind." },
];

/**
 * Wie das Foto (fotos/mond) aufgenommen ist: 15,3° im Uhrzeigersinn verdreht,
 * und der Mond schaut nicht genau gerade her (Libration). Bestimmt aus der Lage
 * von sechs Kratern; danach sitzt jedes Ziel auf weniger als ein Prozent.
 */
export const MONDFOTO = { drehung: 15.3, breite: -5.1, laenge: -3.55 };

/** Punkt auf dem aufgerichteten Mondfoto: −1 … 1 von der Mitte, x nach rechts, y nach oben. */
export function aufDerScheibe(breite: number, laenge: number): { x: number; y: number } {
  const b = breite * GRAD, l = (laenge - MONDFOTO.laenge) * GRAD, m = MONDFOTO.breite * GRAD;
  return { x: Math.cos(b) * Math.sin(l), y: Math.sin(b) * Math.cos(m) - Math.cos(b) * Math.cos(l) * Math.sin(m) };
}

/** Steht das Ziel bei diesem Phasenwinkel im Sonnenlicht? (0° Neu-, 180° Vollmond) */
export function beschienen(laenge: number, phasenwinkel: number): boolean {
  // Die Sonne steht über der Mondlänge 180° − Phasenwinkel.
  return Math.cos((laenge - (180 - phasenwinkel)) * GRAD) > 0;
}

// ── Mond und Erde im Vergleich ──

export const G_ERDE = KOERPER_NACH_ID.erde.schwerkraft!;
export const G_MOND = KOERPER_NACH_ID.mond.schwerkraft!;

/** Gewichtskraft in Newton. */
export const gewichtskraft = (kg: number, g: number) => kg * g;

/** Wer auf der Erde `hoehe` Meter hoch springt, springt mit derselben Kraft anderswo so hoch und so lange. */
export function sprung(hoehe: number, g: number): { hoehe: number; dauer: number } {
  const h = (hoehe * G_ERDE) / g;
  return { hoehe: h, dauer: 2 * Math.sqrt((2 * h) / g) };
}
/** Fallzeit aus `hoehe` Metern, ohne Luft. */
export const fallzeit = (hoehe: number, g: number) => Math.sqrt((2 * hoehe) / g);

/** Bedingungen auf der Oberfläche; Quellen siehe lib/quellen/register.ts. */
export const VERGLEICH = [
  { id: "gewicht", icon: "⚖️", name: "Gewichtskraft auf 1 kg", erde: "9,81 N", mond: "1,62 N", text: "Etwa ein Sechstel. Die Masse bleibt gleich, nur die Anziehung ist kleiner: der Mond hat nur gut ein Hundertstel der Erdmasse." },
  { id: "luft", icon: "💨", name: "Lufthülle", erde: "Stickstoff, Sauerstoff", mond: "keine", text: "Die kleine Anziehung hält kein Gas fest. Ohne Luft kein Wind, kein Schall, kein blauer Himmel, und Sternschnuppen schlagen bis zum Boden durch." },
  { id: "temperatur", icon: "🌡️", name: "Temperatur", erde: "−89 °C bis 57 °C", mond: "−173 °C bis 127 °C", text: "Keine Luft, die Wärme verteilt, und Tag und Nacht dauern je zwei Wochen: Zeit genug zum Aufheizen und Auskühlen. In Kratern am Pol, in die nie Sonne fällt, ist es noch kälter." },
  { id: "strahlung", icon: "☢️", name: "Strahlung aus dem All", erde: "Luft und Magnetfeld schirmen ab", mond: "rund 200-mal so viel", text: "Die Sonde Chang’e 4 hat es 2019 gemessen. Wer länger bleiben will, braucht eine Station mit dicken Wänden oder unter dem Boden." },
] as const;

// ── Das Zimmer ist das All ──

/**
 * Blickrichtung der Handyrückseite in der Waagerechten, Grad gegen den
 * Uhrzeigersinn (von oben gesehen). Aus den Lagewinkeln des Browsers
 * (DeviceOrientation: erst alpha um z, dann beta um x, dann gamma um y).
 */
export function blickwinkel(alpha: number, beta: number, gamma: number): number {
  const [a, b, c] = [alpha * GRAD, beta * GRAD, gamma * GRAD];
  const x = -(Math.cos(a) * Math.sin(c) + Math.sin(a) * Math.sin(b) * Math.cos(c));
  const y = -(Math.sin(a) * Math.sin(c) - Math.cos(a) * Math.sin(b) * Math.cos(c));
  return rund(Math.atan2(y, x) / GRAD);
}

/**
 * Welche Phase der Mond in der Hand hätte: Kopf = Erde, Lampe = Sonne. Der Mond
 * läuft von oben gesehen gegen den Uhrzeigersinn, also nach links herum.
 */
export const zimmerPhase = (blick: number, lampe: number) => rund(blick - lampe);
