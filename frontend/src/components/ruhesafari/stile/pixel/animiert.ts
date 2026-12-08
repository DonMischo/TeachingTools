/**
 * Animierte Pixel-Figuren (z. B. der Wolpertinger aus einem aufbereiteten
 * Tilesheet, scripts/ruhesafari/sprite_aufbereiten.py). Dasselbe JSON nutzt das
 * Pixel-Studio als Beispielprojekt.
 */

export interface Ablauf {
  bilder: string[];
  /** Dauer je Bild in ms */
  ms: number[];
  /** Versatz nach oben je Bild (Pixel der Figur) – Bogen beim Hüpfen und Fliegen */
  dy: number[];
}

export interface AnimFigur {
  breite: number;
  hoehe: number;
  /** Zeile der Fußlinie */
  fuss: number;
  palette: string[];
  alphabet: string;
  bilder: Record<string, string[]>;
  animationen: Record<string, Ablauf>;
}

export const ablaufDauer = (a: Ablauf) => a.ms.reduce((s, m) => s + m, 0);

/** Welches Bild nach `zeit` ms läuft (in Schleife, oder auf dem letzten stehen bleiben). */
export function bildImAblauf(f: Pick<AnimFigur, "animationen">, name: string, zeit: number, schleife = true): { bild: string; dy: number } {
  const a = f.animationen[name] ?? Object.values(f.animationen)[0];
  const gesamt = ablaufDauer(a);
  let rest = schleife ? ((zeit % gesamt) + gesamt) % gesamt : Math.min(Math.max(0, zeit), gesamt - 1);
  for (let i = 0; i < a.bilder.length; i++) {
    if (rest < a.ms[i]) return { bild: a.bilder[i], dy: a.dy[i] ?? 0 };
    rest -= a.ms[i];
  }
  const i = a.bilder.length - 1;
  return { bild: a.bilder[i], dy: a.dy[i] ?? 0 };
}

/**
 * Was die Figur gerade tut: Ankommen = zwei Hüpfer, dann meist Sitzen (Atmen,
 * Umschauen, Blinzeln), zwischendurch Ruhen; beim Weglaufen Fliegen.
 * `versatz` (z. B. aus der Sichtungsnummer) verhindert, dass alle im Gleichtakt dösen.
 */
export function ablaufFuer(f: Pick<AnimFigur, "animationen">, alterMs: number, versatz: number, fliehend: boolean, fluchtMs = 0): { name: string; zeit: number } {
  if (fliehend) return { name: "fliegen", zeit: fluchtMs };
  const hupf = f.animationen.huepfen ? ablaufDauer(f.animationen.huepfen) * 2 : 0;
  if (alterMs < hupf) return { name: "huepfen", zeit: alterMs };
  const sitzen = f.animationen.sitzen ? ablaufDauer(f.animationen.sitzen) * 3 : 0;
  const ruhen = f.animationen.ruhen ? ablaufDauer(f.animationen.ruhen) : 0;
  const phase = (alterMs - hupf + versatz) % (sitzen + ruhen || 1);
  return phase < sitzen ? { name: "sitzen", zeit: phase } : { name: "ruhen", zeit: phase - sitzen };
}

/** Palette als Zeichen → Farbe (wie bei den einfachen Sprites) */
export const paletteVon = (f: AnimFigur): Record<string, string> =>
  Object.fromEntries([...f.alphabet].map((z, i) => [z, f.palette[i]]));
