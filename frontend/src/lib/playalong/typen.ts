/**
 * Play-Along: Form eines Arrangements und die Zeichen je Instrumentenart.
 *
 * Spiegel von api/playalong_stueck.py — dasselbe JSON geht in die Datenbank
 * und über den Live-Raum an alle Geräte. Ein Einsatz ist kompakt
 * `[schritt, zeichen, länge]`: `schritt` zählt im Raster des Stücks ab dem
 * ersten Schlag von Takt 1 (raster 2 = Achtel), `länge` in Schritten.
 */

export type Art = "koerper" | "perkussion" | "boomwhacker" | "akkord" | "becher" | "frei";
export type Note = [schritt: number, zeichen: string, laenge: number];

export interface Stimme {
  id: string;
  name: string;
  art: Art;
  /** 1 leicht · 2 mittel · 3 knifflig */
  stufe: number;
  farbe?: string;
  noten: Note[];
}

export interface Teil { name: string; ab: number }

export interface Stueck {
  titel: string;
  info?: string;
  tempo: number;
  /** Schläge je Takt */
  zaehler: number;
  /** Schritte je Schlag: 1 Viertel, 2 Achtel, 3 Triolen, 4 Sechzehntel */
  raster: number;
  takte: number;
  /** eingebauter Groove (klang.ts), "aus" oder fehlt = keiner */
  groove?: string;
  /** Sekunde in der eigenen Audiodatei, an der Takt 1 beginnt */
  audio?: { versatz: number };
  teile: Teil[];
  stimmen: Stimme[];
}

export const ARTEN: { id: Art; name: string; icon: string }[] = [
  { id: "koerper", name: "Bodypercussion", icon: "👏" },
  { id: "perkussion", name: "Rhythmusinstrumente", icon: "🥁" },
  { id: "boomwhacker", name: "Boomwhacker / Glockenspiel", icon: "🎵" },
  { id: "akkord", name: "Akkorde (Ukulele, Gitarre, Orff)", icon: "🎸" },
  { id: "becher", name: "Becher", icon: "🥤" },
  { id: "frei", name: "Freier Text (Rufen, Singen)", icon: "🗣️" },
];

export interface Zeichen {
  id: string;
  name: string;
  /** Kurzform auf der Note: Emoji oder Buchstaben */
  icon: string;
  farbe: string;
}

/** Die festen Zeichen je Art (Boomwhacker, Akkorde und Freitext sind offen). */
export const ZEICHEN: Record<"koerper" | "perkussion" | "becher", Zeichen[]> = {
  koerper: [
    { id: "kl", name: "Klatschen", icon: "👏", farbe: "#f59e0b" },
    { id: "st", name: "Stampfen", icon: "🦶", farbe: "#ef4444" },
    { id: "pa", name: "Patschen (Oberschenkel)", icon: "🦵", farbe: "#8b5cf6" },
    { id: "sn", name: "Schnipsen", icon: "🫰", farbe: "#06b6d4" },
    { id: "br", name: "Brust klopfen", icon: "🫶", farbe: "#ec4899" },
    { id: "ru", name: "Rufen »Hey!«", icon: "📣", farbe: "#22c55e" },
  ],
  perkussion: [
    { id: "tr", name: "Trommel", icon: "🥁", farbe: "#ef4444" },
    { id: "ri", name: "Trommelrand", icon: "🪵", farbe: "#f97316" },
    { id: "sh", name: "Shaker / Rassel", icon: "🧂", farbe: "#eab308" },
    { id: "cl", name: "Klanghölzer", icon: "🥢", farbe: "#a16207" },
    { id: "gl", name: "Glocke / Cowbell", icon: "🔔", farbe: "#06b6d4" },
    { id: "tb", name: "Tamburin", icon: "🪘", farbe: "#8b5cf6" },
    { id: "be", name: "Becken", icon: "💥", farbe: "#64748b" },
  ],
  becher: [
    { id: "ti", name: "Tisch (beide Hände)", icon: "🙌", farbe: "#f97316" },
    { id: "kl", name: "Klatschen", icon: "👏", farbe: "#f59e0b" },
    { id: "hb", name: "Becher hoch", icon: "⬆️", farbe: "#22c55e" },
    { id: "ab", name: "Becher absetzen", icon: "⬇️", farbe: "#ef4444" },
    { id: "bo", name: "Becherboden in die Hand", icon: "✋", farbe: "#8b5cf6" },
  ],
};

// ── Töne (Boomwhacker) ──────────────────────────────────────────────────────

const STAMM = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "H"] as const;
const DEUTSCH: Record<string, string> = { "C#": "Cis", "D#": "Dis", "F#": "Fis", "G#": "Gis", "A#": "B" };

/** Boomwhacker-Farben (die üblichen der Rohre), je Halbton. */
export const BOOM_FARBE: Record<string, string> = {
  C: "#e53935", "C#": "#ff7043", D: "#fb8c00", "D#": "#ffb300", E: "#fdd835", F: "#9ccc65",
  "F#": "#43a047", G: "#00897b", "G#": "#039be5", A: "#5e35b1", "A#": "#8e24aa", H: "#d81b60",
};

/** Die Töne, die ein Boomwhacker-Satz in der Schule meist hat (G3 bis E5). */
export const TOENE: string[] = (() => {
  const t: string[] = [];
  for (let midi = 55; midi <= 76; midi++) t.push(`${STAMM[midi % 12]}${Math.floor(midi / 12) - 1}`);
  return t;
})();

/** "F#4" → MIDI 66; unbekannt → null. Nimmt auch "Fis4", "Bb4", "B4" (= Ais, deutsch). */
export function tonZuMidi(ton: string): number | null {
  const m = /^([A-Ha-h])(#|b|is|es)?(-?\d)$/.exec(ton.trim());
  if (!m) return null;
  const buchstabe = m[1].toUpperCase();
  const basis: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, H: 11, B: 10 };
  let n = basis[buchstabe];
  if (m[2] === "#" || m[2] === "is") n += 1;
  if (m[2] === "b" || m[2] === "es") n -= 1;
  return n + (Number(m[3]) + 1) * 12;
}

export function midiZuFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Name ohne Oktave, deutsch: "F#4" → "Fis", "H3" → "H". */
export function tonName(ton: string): string {
  const midi = tonZuMidi(ton);
  if (midi == null) return ton;
  const s = STAMM[((midi % 12) + 12) % 12];
  return DEUTSCH[s] ?? s;
}

export function tonFarbe(ton: string): string {
  const midi = tonZuMidi(ton);
  return midi == null ? "#94a3b8" : BOOM_FARBE[STAMM[((midi % 12) + 12) % 12]];
}

// ── Akkorde ────────────────────────────────────────────────────────────────

/**
 * Akkordsymbol → MIDI-Töne (Grundstellung um C4). Versteht C, Am, G7, F#m,
 * Hm, Bb, Dsus4, Cmaj7, Adim. Deutsches H = englisches B; "B" ist B-Dur (Bb).
 */
export function akkordToene(symbol: string): number[] | null {
  const m = /^([A-H])(#|b|is|es)?(m(?!aj)|moll)?(maj7|7|sus4|sus2|dim|aug)?$/.exec(symbol.trim());
  if (!m) return null;
  const basis: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, H: 11, B: 10 };
  let grund = basis[m[1]];
  if (m[2] === "#" || m[2] === "is") grund += 1;
  if (m[2] === "b" || m[2] === "es") grund -= 1;
  const moll = !!m[3];
  const zusatz = m[4];
  let stufen = moll ? [0, 3, 7] : [0, 4, 7];
  if (zusatz === "sus4") stufen = [0, 5, 7];
  if (zusatz === "sus2") stufen = [0, 2, 7];
  if (zusatz === "dim") stufen = [0, 3, 6];
  if (zusatz === "aug") stufen = [0, 4, 8];
  if (zusatz === "7") stufen = [...stufen, 10];
  if (zusatz === "maj7") stufen = [...stufen, 11];
  const wurzel = 48 + ((grund % 12) + 12) % 12; // C3 … H3
  return stufen.map(s => wurzel + s + 12);
}

/** Farbe eines Akkords: nach dem Grundton wie die Boomwhacker. */
export function akkordFarbe(symbol: string): string {
  const t = akkordToene(symbol);
  return t ? BOOM_FARBE[STAMM[t[0] % 12]] : "#94a3b8";
}

// ── Darstellung eines Einsatzes ─────────────────────────────────────────────

export interface Anzeige { icon: string; name: string; farbe: string }

export function zeichenAnzeige(art: Art, zeichen: string): Anzeige {
  if (art === "koerper" || art === "perkussion" || art === "becher") {
    const z = ZEICHEN[art].find(z => z.id === zeichen);
    if (z) return { icon: z.icon, name: z.name, farbe: z.farbe };
    return { icon: zeichen, name: zeichen, farbe: "#94a3b8" };
  }
  if (art === "boomwhacker") return { icon: tonName(zeichen), name: tonName(zeichen), farbe: tonFarbe(zeichen) };
  if (art === "akkord") return { icon: zeichen, name: zeichen, farbe: akkordFarbe(zeichen) };
  return { icon: zeichen, name: zeichen, farbe: "#22c55e" };
}

/** Farbe einer Stimme: die eigene, sonst die des ersten Einsatzes, sonst aus der Palette. */
const PALETTE = ["#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#22c55e", "#ec4899", "#3b82f6", "#f97316"];
export function stimmFarbe(s: Stimme, i: number): string {
  if (s.farbe) return s.farbe;
  if ((s.art === "koerper" || s.art === "perkussion" || s.art === "becher") && s.noten.length) {
    return zeichenAnzeige(s.art, s.noten[0][1]).farbe;
  }
  return PALETTE[i % PALETTE.length];
}

export const STUFEN = ["", "leicht", "mittel", "knifflig"] as const;
export const STUFEN_ICON = ["", "●", "●●", "●●●"] as const;

export const schritteGesamt = (s: Stueck) => s.takte * s.zaehler * s.raster;
export const schlaegeGesamt = (s: Stueck) => s.takte * s.zaehler;

/** Name des Teils, in dem Takt `takt` (0-basiert) liegt. */
export function teilBei(s: Stueck, takt: number): Teil | null {
  let t: Teil | null = null;
  for (const teil of s.teile) if (teil.ab <= takt) t = teil;
  return t;
}
