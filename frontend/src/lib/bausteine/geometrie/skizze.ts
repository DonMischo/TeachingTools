/**
 * Skizze: eine kleine Beschreibungssprache für Geometrie-Bilder in Einheiten
 * (y zeigt nach unten wie im SVG). `components/bausteine/geometrie/Skizze.tsx` skaliert
 * sie ins Bild, beschriftet Strecken außen und malt Winkelbögen und
 * Rechter-Winkel-Zeichen. Gedacht für alle Geometrie-Sims; wer mehr braucht
 * (Kreisbögen, Körper), ergänzt hier einen Teil.
 */
export type Pt = { x: number; y: number };

/** `id`: Klickziel (Szene statt Bild in Caputh/TaskCrawler, siehe lib/szene.ts). */
type Ziel = { id?: string };
export type Flaeche = Ziel & { pts: Pt[]; farbe?: string; deckkraft?: number; ausgespart?: boolean };
/** `ende`: »strahl« bekommt einen Pfeil bei b, »gerade« an beiden Enden (sonst Strecke). */
export type Strecke = Ziel & { a: Pt; b: Pt; text?: string; art?: "seite" | "hilfe" | "gesucht" | "unsichtbar"; ende?: "strecke" | "strahl" | "gerade"; farbe?: string };
export type Winkel = Ziel & { p: Pt; von: Pt; bis: Pt; text?: string; recht?: boolean };
export type Kreis = Ziel & { m: Pt; r: number; farbe?: string; deckkraft?: number; gestrichelt?: boolean };
export type Marke = Ziel & { p: Pt; text: string; groesse?: number };
/**
 * Kreisbogen um `m` von `von` bis `bis` (Grad, 0° = rechts, gegen den
 * Uhrzeigersinn wie in der Mathematik). Mit `flaeche` wird er gefüllt:
 * »sektor« = Kreisausschnitt (Tortenstück), »segment« = Kreisabschnitt.
 */
export type Bogen = Ziel & { m: Pt; r: number; von: number; bis: number; flaeche?: "sektor" | "segment"; farbe?: string; deckkraft?: number; text?: string; gestrichelt?: boolean };

export type Skizze = {
  flaechen?: Flaeche[];
  strecken?: Strecke[];
  winkel?: Winkel[];
  kreise?: Kreis[];
  boegen?: Bogen[];
  /** Eckpunktnamen, Symbole (Emoji) oder freie Beschriftung */
  marken?: Marke[];
  /** Einheitsraster unterlegen (Kästchen zählen) */
  raster?: boolean;
  /** »Skizze nicht maßstäblich« dazuschreiben */
  nichtMassstaeblich?: boolean;
  /** Linienzüge, z. B. Kanten und Ellipsen im Schrägbild; verdeckte gestrichelt */
  zuege?: Zug[];
};

export function allePunkte(s: Skizze): Pt[] {
  const pts: Pt[] = [];
  for (const f of s.flaechen ?? []) pts.push(...f.pts);
  for (const st of s.strecken ?? []) pts.push(st.a, st.b);
  for (const k of s.kreise ?? []) pts.push({ x: k.m.x - k.r, y: k.m.y - k.r }, { x: k.m.x + k.r, y: k.m.y + k.r });
  for (const m of s.marken ?? []) pts.push(m.p);
  for (const zg of s.zuege ?? []) pts.push(...zg.pts);
  for (const b of s.boegen ?? []) {
    const schritte = Math.max(2, Math.ceil(Math.abs(b.bis - b.von) / 10));
    for (let i = 0; i <= schritte; i++) pts.push(bogenPunkt(b.m, b.r, b.von + (b.bis - b.von) * i / schritte));
    if (b.flaeche === "sektor") pts.push(b.m);
  }
  return pts;
}

/** Punkt auf dem Kreis um `m` beim Winkel `grad` (0° = rechts, gegen den Uhrzeigersinn; y nach unten). */
export function bogenPunkt(m: Pt, r: number, grad: number): Pt {
  const w = grad * Math.PI / 180;
  return { x: m.x + r * Math.cos(w), y: m.y - r * Math.sin(w) };
}

export function rahmen(s: Skizze) {
  const pts = allePunkte(s);
  if (!pts.length) return { minX: 0, minY: 0, breite: 1, hoehe: 1 };
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  return { minX, minY, breite: Math.max(...xs) - minX || 1, hoehe: Math.max(...ys) - minY || 1 };
}

export function schwerpunkt(pts: Pt[]): Pt {
  const n = pts.length || 1;
  return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
}

/**
 * Wohin die Beschriftung einer Strecke rückt: senkrecht zur Strecke, weg von
 * `innen` (dem Schwerpunkt der Figur). Liefert die Einheitsnormale.
 */
export function aussen(a: Pt, b: Pt, innen: Pt): Pt {
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  let n = { x: -dy / l, y: dx / l };
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if ((m.x - innen.x) * n.x + (m.y - innen.y) * n.y < 0) n = { x: -n.x, y: -n.y };
  return n;
}

/** Winkel bei `p` zwischen den Richtungen nach `von` und `bis`, in Grad (0–180). */
export function winkelBei(p: Pt, von: Pt, bis: Pt): number {
  const a = Math.atan2(von.y - p.y, von.x - p.x), b = Math.atan2(bis.y - p.y, bis.x - p.x);
  let d = Math.abs(a - b) * 180 / Math.PI;
  if (d > 180) d = 360 - d;
  return d;
}

/** Abkürzungen für Generatoren */
export const P = (x: number, y: number): Pt => ({ x, y });
export const rechteck = (x: number, y: number, b: number, h: number): Pt[] => [P(x, y), P(x + b, y), P(x + b, y + h), P(x, y + h)];
/** Die Seiten eines Vielecks als Strecken, mit Texten in Reihenfolge AB, BC, … (leer = ohne). */
export function seiten(pts: Pt[], texte: (string | undefined)[] = []): Strecke[] {
  return pts.map((a, i) => ({ a, b: pts[(i + 1) % pts.length], text: texte[i] || undefined }));
}
/** Eckpunktnamen A, B, C, … an ein Vieleck. */
export function ecken(pts: Pt[], namen = "ABCDEFGH"): Marke[] {
  return pts.map((p, i) => ({ p, text: namen[i] }));
}

/** Linienzug: »sichtbar« wie eine Seite, »verdeckt« dünn und gestrichelt (verdeckte Kanten im Schrägbild). */
export type Zug = Ziel & { pts: Pt[]; art?: "sichtbar" | "verdeckt" | "hilfe"; geschlossen?: boolean };
