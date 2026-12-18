/**
 * Spiel »Wer sendet, wer zahlt?« (MBI 5/6, ges-01): dieselben zwölf Karten
 * zweimal sortieren. Runde 1: rezeptiv oder interaktiv? Runde 2: Woher kommt
 * das Geld? Eine falsch gelegte Karte wandert mit einem Satz Erklärung zurück
 * unter den Stapel.
 *
 * Die Karten sind erfundene Angebote aus dem Alltag (Namen ausgedacht). Jede
 * hängt an einer Station der Zeitreise; ein Test prüft, dass Karte und Station
 * (medienarten.ts) sich nicht widersprechen. Jede Karte hat je Runde genau ein
 * richtiges Fach: Der Kartentext nennt den Hinweis, an dem man es erkennt.
 */

export type RundeId = "nutzung" | "geld";
export type NutzFach = "rezeptiv" | "interaktiv";
export type GeldFach = "beitrag" | "werbung" | "abo" | "daten";

export interface Fach { id: string; icon: string; name: string; text: string }

export const RUNDEN: { id: RundeId; titel: string; frage: string; faecher: Fach[] }[] = [
  {
    id: "nutzung", titel: "Nur aufnehmen oder mitmachen?", frage: "Wie benutzt du das?",
    faecher: [
      { id: "rezeptiv", icon: "👀", name: "rezeptiv", text: "Ich nehme nur auf: lesen, hören, zuschauen." },
      { id: "interaktiv", icon: "🙋", name: "interaktiv", text: "Ich mache selbst mit, und es kommt etwas zurück." },
    ],
  },
  {
    id: "geld", titel: "Wer zahlt?", frage: "Woher kommt das Geld dafür?",
    faecher: [
      { id: "beitrag", icon: "📺", name: "Rundfunkbeitrag", text: "Alle Haushalte zahlen. So arbeiten öffentlich-rechtliche Sender." },
      { id: "werbung", icon: "📣", name: "Werbung", text: "Firmen zahlen dafür, dass ihre Werbung läuft." },
      { id: "abo", icon: "💶", name: "Abo oder Kaufpreis", text: "Du oder deine Familie zahlt Geld." },
      { id: "daten", icon: "🕵️", name: "Deine Daten", text: "Kostet kein Geld. Dafür wird gesammelt, was du tust." },
    ],
  },
];

export interface Karte {
  id: string;
  /** Station der Zeitreise, zu der das Angebot gehört */
  medium: string;
  icon: string;
  name: string;
  /** zwei kurze Sätze; darin steckt der Hinweis für beide Runden */
  text: string;
  nutzung: NutzFach;
  warumNutzung: string;
  geld: GeldFach;
  warumGeld: string;
  /** eigener Satz für ein naheliegendes falsches Fach */
  fast?: Partial<Record<NutzFach | GeldFach, string>>;
}

export const KARTEN: Karte[] = [
  {
    id: "kindernachrichten", medium: "fernsehen", icon: "📺", name: "Kindernachrichten »Neun Minuten Welt«",
    text: "Laufen jeden Abend im öffentlich-rechtlichen Kinderprogramm. Werbung gibt es dort nicht.",
    nutzung: "rezeptiv", warumNutzung: "Du schaust zu. Die Sendung läuft für alle gleich ab.",
    geld: "beitrag", warumGeld: "Öffentlich-rechtliche Sender bezahlt der Rundfunkbeitrag, den alle Haushalte zahlen.",
  },
  {
    id: "privatsender", medium: "fernsehen", icon: "📡", name: "Privatsender »Kanal Kichererbse«",
    text: "Zeigt den ganzen Tag Zeichentrick. Alle 20 Minuten kommt eine Werbepause.",
    nutzung: "rezeptiv", warumNutzung: "Du schaust zu. Was läuft, bestimmt der Sender.",
    geld: "werbung", warumGeld: "Private Sender verdienen an den Werbepausen: Firmen zahlen für jede Sekunde.",
    fast: { beitrag: "Den Rundfunkbeitrag bekommen nur die öffentlich-rechtlichen Sender. Ein Privatsender lebt von seinen Werbepausen." },
  },
  {
    id: "raetselseite", medium: "www", icon: "🧩", name: "Mitmach-Seite »Rätselrakete«",
    text: "Quiz und Spiele im Netz vom öffentlich-rechtlichen Kinderkanal. Ohne Werbung und ohne Anmeldung.",
    nutzung: "interaktiv", warumNutzung: "Du klickst und rätselst, und die Seite sagt dir sofort, ob es stimmt.",
    geld: "beitrag", warumGeld: "Die Seite gehört zu einem öffentlich-rechtlichen Sender. Den bezahlt der Rundfunkbeitrag.",
    fast: { daten: "Die Seite will keine Anmeldung und sammelt nichts. Sie gehört einem öffentlich-rechtlichen Sender, und den bezahlt der Rundfunkbeitrag." },
  },
  {
    id: "privatradio", medium: "radio", icon: "📻", name: "»Radio Zitronenfalter«",
    text: "Ein privater Sender. Zwischen den Hits laufen Werbespots.",
    nutzung: "rezeptiv", warumNutzung: "Du hörst zu. Die Lieder sucht der Sender aus.",
    geld: "werbung", warumGeld: "Private Radiosender leben von den Werbespots zwischen der Musik.",
    fast: { beitrag: "Den Rundfunkbeitrag bekommen nur die öffentlich-rechtlichen Sender. Dieser hier ist privat und lebt von Werbespots." },
  },
  {
    id: "plakat", medium: "litfass", icon: "🗞️", name: "Plakat für den Zirkus »Pampelmuso«",
    text: "Klebt an der Litfaßsäule vor der Schule. Anschauen kostet dich nichts.",
    nutzung: "rezeptiv", warumNutzung: "Ein Plakat liest du im Vorbeigehen. Antworten kannst du ihm nicht.",
    geld: "werbung", warumGeld: "Das Plakat ist selbst Werbung: Der Zirkus bezahlt für den Platz an der Säule.",
  },
  {
    id: "zeitung", medium: "zeitung", icon: "📰", name: "Tageszeitung »Pusteblumen-Kurier«",
    text: "Liegt jeden Morgen im Briefkasten. Deine Familie zahlt jeden Monat dafür.",
    nutzung: "rezeptiv", warumNutzung: "Du liest, was die Redaktion ausgewählt hat.",
    geld: "abo", warumGeld: "Wer jeden Monat für die Zeitung zahlt, hat ein Abo.",
  },
  {
    id: "streaming", medium: "streaming", icon: "🎬", name: "Streamingdienst »Filmflocke«",
    text: "Filme und Serien ganz ohne Werbung. Deine Eltern zahlen jeden Monat.",
    nutzung: "rezeptiv", warumNutzung: "Du suchst einen Film aus. Danach schaust du nur zu: Du stellst selbst nichts ein, und niemand antwortet dir.",
    geld: "abo", warumGeld: "Ohne Werbung und jeden Monat ein fester Preis: Das ist ein Abo.",
    fast: { interaktiv: "Aussuchen darfst du, und der Dienst schlägt dir Filme vor. Aber du stellst selbst nichts ein, und niemand antwortet dir: Du schaust nur zu." },
  },
  {
    id: "onlinespiel", medium: "computer", icon: "🎮", name: "Online-Spiel »Klötzchenreich«",
    text: "Du baust mit anderen zusammen eine Welt. Das Spiel wird einmal gekauft.",
    nutzung: "interaktiv", warumNutzung: "Du baust selbst, und das Spiel und die anderen reagieren darauf.",
    geld: "abo", warumGeld: "Das Spiel kostet einmal Geld: Ihr zahlt den Kaufpreis.",
  },
  {
    id: "messenger", medium: "messenger", icon: "💬", name: "Messenger »Flüsterfuchs«",
    text: "Kostet einmal fünf Euro. Dafür sammelt er nichts über dich und zeigt keine Werbung.",
    nutzung: "interaktiv", warumNutzung: "Du schreibst, und die anderen antworten dir.",
    geld: "abo", warumGeld: "Dieser Messenger kostet Geld. Genau deshalb braucht er weder Werbung noch deine Daten.",
    fast: { daten: "Viele Gratis-Messenger nutzen deine Daten. Dieser nicht: Er kostet Geld, und davon lebt er." },
  },
  {
    id: "kurzvideo", medium: "kurzvideo", icon: "🎵", name: "Kurzvideo-App »Zappelklip«",
    text: "Alle können dort Videos hochladen und kommentieren. Die App kostet nichts und merkt sich jedes Video, bei dem du hängen bleibst.",
    nutzung: "interaktiv", warumNutzung: "Du likst, kommentierst und kannst selbst Videos hochladen, und andere antworten dir.",
    geld: "daten", warumGeld: "Die App kostet kein Geld. Sie verdient daran, dass sie genau weiß, was dir gefällt.",
    fast: {
      werbung: "Fast: Werbung zeigt die App auch. Sie verdient aber vor allem daran, dass sie dich genau kennt. Du zahlst mit deinen Daten.",
      rezeptiv: "Du schaust nicht nur zu: Du kannst liken, kommentieren und selbst Videos hochladen, und andere antworten dir.",
    },
  },
  {
    id: "fotoplattform", medium: "socialmedia", icon: "👍", name: "Foto-Plattform »Knipsfreunde«",
    text: "Gratis. Du postest Fotos, und die Plattform weiß, was du magst und wen du kennst.",
    nutzung: "interaktiv", warumNutzung: "Du postest selbst, und andere liken und antworten.",
    geld: "daten", warumGeld: "Du zahlst kein Geld. Die Plattform verdient an dem, was sie über dich weiß.",
    fast: { werbung: "Fast: Werbung gibt es dort auch. Sie ist aber nur so viel wert, weil die Plattform dich genau kennt. Du zahlst mit deinen Daten." },
  },
  {
    id: "spieleapp", medium: "smartphone", icon: "🍬", name: "Gratis-Spiel »Bonbon-Blitz«",
    text: "Eine App fürs Handy, die nichts kostet. Sie will aber wissen, wo du bist und wen du kennst.",
    nutzung: "interaktiv", warumNutzung: "Du tippst und spielst, und das Spiel reagiert auf jeden Zug.",
    geld: "daten", warumGeld: "Standort und Kontakte sind Daten. Damit verdient die App ihr Geld.",
  },
];

export const karte = (id: string): Karte | undefined => KARTEN.find(k => k.id === id);
export const richtigesFach = (k: Karte, runde: RundeId): string => (runde === "nutzung" ? k.nutzung : k.geld);

/** Der Satz zur Karte: nach einem Treffer die Begründung, nach einem Fehler die Erklärung fürs gewählte Fach. */
export function erklaerung(k: Karte, runde: RundeId, fach: string): string {
  const warum = runde === "nutzung" ? k.warumNutzung : k.warumGeld;
  if (fach === richtigesFach(k, runde)) return warum;
  return k.fast?.[fach as NutzFach | GeldFach] ?? warum;
}

export interface Wurf { karte: string; fach: string; richtig: boolean; text: string }

export interface Spiel {
  runde: RundeId;
  /** Karten, die noch zu sortieren sind. Die erste liegt oben. */
  stapel: string[];
  /** je Runde: Karte → Fach, in dem sie richtig liegt */
  gelegt: Record<RundeId, Record<string, string>>;
  /** je Runde: für jeden falschen Wurf die Karte (dieselbe Karte kann mehrfach vorkommen) */
  fehler: Record<RundeId, string[]>;
  zuletzt: Wurf | null;
}

function mischen<T>(liste: T[], zufall: () => number): T[] {
  const b = [...liste];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

export function neuesSpiel(zufall: () => number = Math.random): Spiel {
  return { runde: "nutzung", stapel: mischen(KARTEN.map(k => k.id), zufall), gelegt: { nutzung: {}, geld: {} }, fehler: { nutzung: [], geld: [] }, zuletzt: null };
}

/** Die oberste Karte in ein Fach legen. Richtig: Sie bleibt dort. Falsch: Sie kommt unter den Stapel. */
export function lege(s: Spiel, fach: string): Spiel {
  const [oben, ...rest] = s.stapel;
  const k = oben ? karte(oben) : undefined;
  const runde = RUNDEN.find(r => r.id === s.runde)!;
  if (!k || !runde.faecher.some(f => f.id === fach)) return s;
  const richtig = fach === richtigesFach(k, s.runde);
  const zuletzt: Wurf = { karte: k.id, fach, richtig, text: erklaerung(k, s.runde, fach) };
  if (richtig) return { ...s, stapel: rest, gelegt: { ...s.gelegt, [s.runde]: { ...s.gelegt[s.runde], [k.id]: fach } }, zuletzt };
  return { ...s, stapel: [...rest, k.id], fehler: { ...s.fehler, [s.runde]: [...s.fehler[s.runde], k.id] }, zuletzt };
}

export const rundeFertig = (s: Spiel) => s.stapel.length === 0;
export const spielFertig = (s: Spiel) => s.runde === "geld" && rundeFertig(s);

/** Nach Runde 1: dieselben Karten neu gemischt, jetzt nach dem Geld. */
export function naechsteRunde(s: Spiel, zufall: () => number = Math.random): Spiel {
  if (s.runde !== "nutzung" || !rundeFertig(s)) return s;
  return { ...s, runde: "geld", stapel: mischen(KARTEN.map(k => k.id), zufall), zuletzt: null };
}

/** Falsche Würfe insgesamt */
export const fehlerZahl = (s: Spiel) => s.fehler.nutzung.length + s.fehler.geld.length;
/** Karten, die in dieser Runde beim ersten Versuch richtig lagen */
export const sofortRichtig = (s: Spiel, runde: RundeId) => Object.keys(s.gelegt[runde]).filter(id => !s.fehler[runde].includes(id)).length;
export const PUNKTE_MAX = KARTEN.length * RUNDEN.length;
export const punkte = (s: Spiel) => sofortRichtig(s, "nutzung") + sofortRichtig(s, "geld");

/** Für den zweiten Erfolg: so viele falsche Würfe sind erlaubt */
export const PROFI_FEHLER = 2;
export const sterne = (fehler: number) => (fehler <= PROFI_FEHLER ? 3 : fehler <= 6 ? 2 : fehler <= 12 ? 1 : 0);
