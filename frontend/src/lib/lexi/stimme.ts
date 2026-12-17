/**
 * Lexis Stimme: die Sprachausgabe des Browsers (speechSynthesis), deutsch. Kein Server, keine Datei,
 * nichts verlässt den Rechner. Wer später fertige Sprachdateien will, tauscht nur `sprich` aus.
 *
 * Standard ist aus (im Klassenzimmer redet sonst jeder durcheinander); die Schüler schalten es selbst ein.
 */

export function stimmeMoeglich(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

// Emoji und Zeichen ohne Aussprache; die Zeichenwerte stehen als Zahlen da, damit keine getippten
// Escapes als unsichtbare Zeichen in der Datei landen (docs/sim-integration.md §8).
const UNSICHTBAR = new RegExp(`[${String.fromCharCode(0xfe0f, 0x200d, 0x20e3)}]`, "g");
const BILDZEICHEN = /\p{Extended_Pictographic}/gu;

/** Wie man Zeichen spricht, die die Stimme sonst vorbuchstabiert oder verschluckt. */
const GESPROCHEN: [RegExp, string][] = [
  [/×/g, " mal "],
  [/÷/g, " geteilt durch "],
  [/→/g, " nach "],
  [/↔/g, " und "],
  [/↹/g, ""],
  [/←/g, " zurück "],
  [/≈/g, " ungefähr "],
  [/≠/g, " ungleich "],
  [/\s=\s/g, " gleich "],
  [/\s\+\s/g, " plus "],
  [/\s[−–]\s/g, " minus "],
  [/#RRGGBB/g, "Raute R R G G B B"],
  [/#([0-9A-Fa-f]{6})\b/g, "Hex-Wert $1"],
  [/[»«„“”"]/g, ""],
  [/(\d) ?%/g, "$1 Prozent"],
  [/(\d) ?px\b/gi, "$1 Pixel"],
  [/\bAM\b/g, "A M"],
  [/\bPM\b/g, "P M"],
  [/\bRGB\b/g, "R G B"],
  [/\bCMYK\b/g, "C M Y K"],
  [/\bHSV\b/g, "H S V"],
  [/\bHSL\b/g, "H S L"],
  [/\bPBM\b/g, "P B M"],
  [/\bPGM\b/g, "P G M"],
  [/\bPPM\b/g, "P P M"],
  [/\bBMP\b/g, "B M P"],
  [/\bPNG\b/g, "P N G"],
  [/\bGIF\b/g, "Gif"],
  [/\bJPG\b/g, "J P G"],
  [/\bLZW\b/g, "L Z W"],
];

/** Text so zurechtmachen, dass er sich gut anhört. */
export function zuSprache(text: string): string {
  let t = text;
  for (const [muster, ersatz] of GESPROCHEN) t = t.replace(muster, ersatz);
  return t.replace(UNSICHTBAR, "").replace(BILDZEICHEN, " ").replace(/\s+/g, " ").trim();
}

/** Bestes deutsches Stimmchen, das das Gerät hat (lokale vor Netz-Stimmen). */
function deutscheStimme(): SpeechSynthesisVoice | undefined {
  const deutsch = window.speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith("de"));
  return deutsch.find(v => v.localService) ?? deutsch[0];
}

/** Die Stimmenliste füllt der Browser erst beim ersten Zugriff; früh anstoßen, damit sie beim Sprechen da ist. */
export function stimmeVorwaermen(): void {
  if (stimmeMoeglich()) window.speechSynthesis.getVoices();
}

export interface Ablauf { beiStart?: () => void; beiEnde?: () => void }

/** Liest `text` vor und bricht Vorheriges ab. Ohne Sprachausgabe passiert nichts (beiEnde kommt trotzdem nicht). */
export function sprich(text: string, ablauf: Ablauf = {}): void {
  if (!stimmeMoeglich()) return;
  const gesagt = zuSprache(text);
  window.speechSynthesis.cancel();
  if (!gesagt) return;
  const u = new SpeechSynthesisUtterance(gesagt);
  u.lang = "de-DE";
  u.rate = 0.95;
  const stimme = deutscheStimme();
  if (stimme) u.voice = stimme;
  u.onstart = () => ablauf.beiStart?.();
  u.onend = () => ablauf.beiEnde?.();
  u.onerror = () => ablauf.beiEnde?.();
  window.speechSynthesis.speak(u);
}

export function schweige(): void {
  if (stimmeMoeglich()) window.speechSynthesis.cancel();
}
