/**
 * Die fünf Kanäle von »Stille Post 3000« und ihre reinen Rechnungen (Spiegel von api/routers/stillepost.py).
 * Dieselben Regeln brauchen das Kanal-Labor (offline) und die Eingabefelder im Spiel.
 */
export type KanalId = "blitz" | "telegramm" | "emoji" | "bild" | "rauschen";
export type Art = "text" | "emoji" | "bild";

export type Kanal = {
  id: KanalId;
  icon: string;
  name: string;
  /** Was die Person bekommt und was sie schicken darf, in einem Satz für Kinder. */
  regel: string;
  /** Was die Person abschickt. */
  art: Art;
  /** Größte Länge: Zeichen, Emojis oder Zeichen der Bild-Adresse. */
  grenze: number;
  /** Was dieser Kanal nicht transportieren kann. */
  kann: string;
  /** Eigene Farbe der Marke (nur Schmuck). */
  akzent: string;
};

export const KANAELE: Kanal[] = [
  { id: "blitz", icon: "⚡", name: "Blitzblick", art: "text", grenze: 120, akzent: "#f59e0b",
    regel: "Du siehst die Nachricht nur 4 Sekunden. Dann schreibst du sie aus dem Kopf auf.",
    kann: "Was man nur kurz sieht, kann man sich nicht fest merken. Kleine Wörter und Zahlen fallen als Erstes weg." },
  { id: "telegramm", icon: "✂️", name: "Telegramm", art: "text", grenze: 20, akzent: "#38bdf8",
    regel: "Du darfst nur 20 Zeichen schicken. Jeder Buchstabe kostet Platz.",
    kann: "Kurze Texte lassen Einzelheiten weg: Wer, wo und warum passen kaum hinein." },
  { id: "emoji", icon: "😀", name: "Nur Emojis", art: "emoji", grenze: 8, akzent: "#f472b6",
    regel: "Du darfst nur bis zu 8 Emojis schicken. Keine Wörter.",
    kann: "Bilder zeigen Dinge, aber keine Namen, keine Zahlen und keine feinen Unterschiede." },
  { id: "bild", icon: "🖍️", name: "Zeichnung", art: "bild", grenze: 200_000, akzent: "#34d399",
    regel: "Du zeichnest, was du bekommen hast. Der Nächste beschreibt dein Bild mit Worten.",
    kann: "Eine Zeichnung zeigt, wie etwas aussieht, aber nicht, was jemand sagt oder denkt." },
  { id: "rauschen", icon: "🌫️", name: "Rauschen", art: "text", grenze: 120, akzent: "#a78bfa",
    regel: "Die Nachricht kommt gestört an: Manche Buchstaben sind weg. Rate, was gemeint war.",
    kann: "Wo etwas fehlt, rät man. Und Raten geht oft schief, ohne dass man es merkt." },
];

export const KANAL_IDS: KanalId[] = KANAELE.map(k => k.id);
export const kanalVon = (id: string): Kanal | undefined => KANAELE.find(k => k.id === id);

export const BLITZ_SEKUNDEN = 4;
export const BILD_MAX = 200_000;
export const BILD_BREITE = 320;
export const BILD_HOEHE = 240;

/** Muss zum Satz EMOJIS im Backend passen (ein Test vergleicht beide). */
export const EMOJIS = "😀😂😍😢😡😱😴🤔😎🥳🐶🐱🐭🐸🐵🐔🐟🐢🦆🐝🍎🍌🍕🍔🍦🍰🥕🧀🍩🥪⚽🏀🎈🎁🎵📚🎲🔔🔑💡🌞🌈🔥💧🌙⭐⛄🌳🌸🍄🏠🏫🏰🚗🚲🚌🚂🚀⏰💙👍👋👀🎒";
export const EMOJI_LISTE: string[] = Array.from(EMOJIS);
export const EMOJI_MAX = 8;

export const pruefeEmoji = (liste: unknown): liste is string[] =>
  Array.isArray(liste) && liste.length >= 1 && liste.length <= EMOJI_MAX
  && liste.every(e => typeof e === "string" && EMOJI_LISTE.includes(e));

/** Telegramm: nur die ersten `n` Zeichen kommen an. */
export const kuerzen = (text: string, n = 20): string => Array.from(text).slice(0, n).join("");

function zufall(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rauschen: etwa jeder dritte Buchstabe wird »▒«, Leerzeichen bleiben; gleicher Seed, gleiches Ergebnis. */
export function rauschen(text: string, seed: number): string {
  const z = zufall(seed);
  return Array.from(text).map(c => (/\s/.test(c) ? c : z() < 1 / 3 ? "▒" : c)).join("");
}

/** So viele Runden, wie es Kanäle gibt, aber höchstens n − 1. */
export const rundenZahl = (n: number, kanaele: unknown[]): number => Math.max(0, Math.min(kanaele.length, n - 1));

/** Ob eine Bild-Adresse so aussieht, wie der Server sie annimmt. */
export const istBildAdresse = (s: string): boolean =>
  s.length <= BILD_MAX && /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
