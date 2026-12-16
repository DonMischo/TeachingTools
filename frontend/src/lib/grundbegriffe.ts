/**
 * Geometrie-Grundbegriffe (Klasse 5–7) — reine Rechnung ohne Oberfläche:
 * Winkelarten, Lage von Geraden, Lot und Abstand, Winkel an geschnittenen
 * Parallelen, Symmetrie auf Kästchenpapier, Drehfiguren und das
 * Winkel-Billard. Die Oberfläche liegt in `components/grundbegriffe/`.
 *
 * Koordinaten: wo nicht anders gesagt, mathematisch (y nach oben, Winkel in
 * Grad gegen den Uhrzeigersinn, 0° = rechts).
 */
import type { Zufall } from "@/lib/bausteine/geometrie/aufgabe";

export type Pt = { x: number; y: number };

/* ─────────────────────────────────────────────────────────── Winkel ── */

export type WinkelArt = "null" | "spitz" | "recht" | "stumpf" | "gestreckt" | "ueberstumpf" | "voll";

export const WINKELARTEN: { id: Exclude<WinkelArt, "null">; label: string; bereich: string; farbe: string }[] = [
  { id: "spitz", label: "spitzer Winkel", bereich: "0° < α < 90°", farbe: "#16a34a" },
  { id: "recht", label: "rechter Winkel", bereich: "α = 90°", farbe: "#2563eb" },
  { id: "stumpf", label: "stumpfer Winkel", bereich: "90° < α < 180°", farbe: "#d97706" },
  { id: "gestreckt", label: "gestreckter Winkel", bereich: "α = 180°", farbe: "#9333ea" },
  { id: "ueberstumpf", label: "überstumpfer Winkel", bereich: "180° < α < 360°", farbe: "#dc2626" },
  { id: "voll", label: "Vollwinkel", bereich: "α = 360°", farbe: "#0891b2" },
];

/** Winkelart eines Winkels in Grad (0 bis 360). */
export function winkelArt(g: number): WinkelArt {
  const e = 1e-9;
  if (g < e) return "null";
  if (g < 90 - e) return "spitz";
  if (g <= 90 + e) return "recht";
  if (g < 180 - e) return "stumpf";
  if (g <= 180 + e) return "gestreckt";
  if (g < 360 - e) return "ueberstumpf";
  return "voll";
}

export const winkelArtLabel = (g: number) => WINKELARTEN.find(w => w.id === winkelArt(g))?.label ?? "Nullwinkel";

/** Auf [0, 360) gebracht. */
export const norm = (g: number) => ((g % 360) + 360) % 360;

/** Richtung von `a` nach `b` in Grad (mathematisch, y nach oben). */
export const richtung = (a: Pt, b: Pt) => norm(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI);

/** Punkt in Richtung `grad` im Abstand `r` von `m` (mathematisch). */
export const polar = (m: Pt, r: number, grad: number): Pt => ({ x: m.x + r * Math.cos(grad * Math.PI / 180), y: m.y + r * Math.sin(grad * Math.PI / 180) });

export const GRIECHISCH = ["α", "β", "γ", "δ", "ε", "φ"] as const;

/* ──────────────────────────────────────────────────────────── Lage ── */

export type Lage = "parallel" | "senkrecht" | "schneiden" | "gleich";

/** Schnittwinkel zweier Geraden durch a1a2 und b1b2, zwischen 0° und 90°. */
export function schnittwinkel(a1: Pt, a2: Pt, b1: Pt, b2: Pt): number {
  const d = Math.abs(richtung(a1, a2) - richtung(b1, b2)) % 180;
  return Math.min(d, 180 - d);
}

/** Schnittpunkt der Geraden a1a2 und b1b2; null bei Parallelen. */
export function schnittpunkt(a1: Pt, a2: Pt, b1: Pt, b2: Pt): Pt | null {
  const dax = a2.x - a1.x, day = a2.y - a1.y, dbx = b2.x - b1.x, dby = b2.y - b1.y;
  const n = dax * dby - day * dbx;
  if (Math.abs(n) < 1e-9) return null;
  const t = ((b1.x - a1.x) * dby - (b1.y - a1.y) * dbx) / n;
  return { x: a1.x + t * dax, y: a1.y + t * day };
}

/** Fußpunkt des Lots von `p` auf die Gerade durch `a` und `b`. */
export function lotfuss(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
  return { x: a.x + t * dx, y: a.y + t * dy };
}

export const abstand = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y);

export function lage(a1: Pt, a2: Pt, b1: Pt, b2: Pt): Lage {
  const w = schnittwinkel(a1, a2, b1, b2);
  if (w < 1e-6) return abstand(lotfuss(b1, a1, a2), b1) < 1e-6 ? "gleich" : "parallel";
  return Math.abs(w - 90) < 1e-6 ? "senkrecht" : "schneiden";
}

const ggT = (a: number, b: number): number => (b ? ggT(b, a % b) : a);

/**
 * Legt h (durch C und D) parallel bzw. senkrecht zu g (durch A und B) — auf
 * Gitterpunkten im Blatt [0, nx] × [0, ny] und so nah wie möglich an der alten
 * Lage (C wiegt doppelt: bleibt C stehen, ist es die Parallele durch C).
 * Eine Parallele liegt nie auf g selbst; schneidet h die Gerade g, wird h
 * daneben verschoben. null nur, wenn es im Blatt keinen Platz gibt.
 */
export function richteGerade(A: Pt, B: Pt, C: Pt, D: Pt, senkrecht: boolean, nx: number, ny: number): [Pt, Pt] | null {
  const gx = B.x - A.x, gy = B.y - A.y;
  let dx = senkrecht ? -gy : gx, dy = senkrecht ? gx : gy;
  const t = ggT(Math.abs(dx), Math.abs(dy)) || 1;
  dx /= t; dy /= t;
  if (!dx && !dy) return null;
  const kmax = Math.max(nx, ny);
  let best: [Pt, Pt] | null = null, kosten = Infinity;
  for (let cx = 0; cx <= nx; cx++) for (let cy = 0; cy <= ny; cy++) {
    if (!senkrecht && gx * (cy - A.y) - gy * (cx - A.x) === 0) continue; // C′ auf g → h = g
    const kc = 2 * ((cx - C.x) ** 2 + (cy - C.y) ** 2);
    if (kc >= kosten) continue;
    for (let k = -kmax; k <= kmax; k++) {
      if (!k) continue;
      const ex = cx + k * dx, ey = cy + k * dy;
      if (ex < 0 || ex > nx || ey < 0 || ey > ny) continue;
      const kk = kc + (ex - D.x) ** 2 + (ey - D.y) ** 2;
      if (kk < kosten) { kosten = kk; best = [{ x: cx, y: cy }, { x: ex, y: ey }]; }
    }
  }
  return best;
}

/* ─────────────────────────────────────────── Winkel an Parallelen ── */

/**
 * Zwei Geraden g (oben, Schnittpunkt S₁) und h (unten, S₂) werden von einer
 * Geraden s geschnitten. An jedem Schnittpunkt heißen die Winkel gegen den
 * Uhrzeigersinn α (rechts oben), β (links oben), γ (links unten), δ (rechts unten).
 */
export type WinkelName = "α" | "β" | "γ" | "δ";
export type WinkelId = `${WinkelName}${1 | 2}`;
export const WINKEL_NAMEN: WinkelName[] = ["α", "β", "γ", "δ"];
export const WINKEL_IDS: WinkelId[] = ["α1", "β1", "γ1", "δ1", "α2", "β2", "γ2", "δ2"];

export type Beziehung = "neben" | "scheitel" | "stufen" | "wechsel";
export const BEZIEHUNGEN: { id: Beziehung; label: string; regel: string; nurParallel: boolean }[] = [
  { id: "neben", label: "Nebenwinkel", regel: "Nebenwinkel ergänzen sich zu 180°.", nurParallel: false },
  { id: "scheitel", label: "Scheitelwinkel", regel: "Scheitelwinkel sind gleich groß.", nurParallel: false },
  { id: "stufen", label: "Stufenwinkel", regel: "Stufenwinkel an Parallelen sind gleich groß.", nurParallel: true },
  { id: "wechsel", label: "Wechselwinkel", regel: "Wechselwinkel an Parallelen sind gleich groß.", nurParallel: true },
];

const IDX: Record<WinkelName, number> = { "α": 0, "β": 1, "γ": 2, "δ": 3 };
const id = (i: number, s: 1 | 2) => `${WINKEL_NAMEN[((i % 4) + 4) % 4]}${s}` as WinkelId;
export const teile = (w: WinkelId) => ({ name: w[0] as WinkelName, i: IDX[w[0] as WinkelName], s: Number(w[1]) as 1 | 2 });

/** Die Partner eines Winkels in einer Beziehung. */
export function partner(w: WinkelId, b: Beziehung): WinkelId[] {
  const { i, s } = teile(w);
  const t: 1 | 2 = s === 1 ? 2 : 1;
  switch (b) {
    case "neben": return [id(i + 1, s), id(i + 3, s)];
    case "scheitel": return [id(i + 2, s)];
    case "stufen": return [id(i, t)];
    case "wechsel": return [id(i + 2, t)];
  }
}

/** Welche Beziehung zwei Winkel haben (null = keine der vier). */
export function beziehung(a: WinkelId, b: WinkelId): Beziehung | null {
  for (const x of BEZIEHUNGEN) if (partner(a, x.id).includes(b)) return x.id;
  return null;
}

/**
 * Größe eines Winkels: `phi` ist α₁ (Winkel zwischen g nach rechts und s nach
 * oben), `kipp` dreht h gegen g (0 = parallel).
 */
export function winkelGroesse(w: WinkelId, phi: number, kipp = 0): number {
  const { i, s } = teile(w);
  const a = s === 1 ? phi : phi - kipp;
  return i % 2 === 0 ? a : 180 - a;
}

/* ────────────────────────────────────────── Kästchen-Symmetrie ── */

/** Ein Kästchen [Spalte, Zeile]; Zeile 0 ist oben. */
export type Zelle = [number, number];
export const schluessel = ([c, r]: Zelle) => `${c},${r}`;
export const ausSchluessel = (k: string): Zelle => k.split(",").map(Number) as Zelle;

/**
 * Spiegelachse auf Kästchenpapier, in Gitterlinien gemessen: »senkrecht« bei
 * x = k, »waagerecht« bei y = k, »diagonal« durch (k₀|0) nach rechts unten, »gegendiagonal« nach links unten.
 */
export type GitterAchse =
  | { art: "senkrecht"; k: number } | { art: "waagerecht"; k: number }
  | { art: "diagonal"; k: number } | { art: "gegendiagonal"; k: number };

export function spiegleZelle([c, r]: Zelle, a: GitterAchse): Zelle {
  switch (a.art) {
    case "senkrecht": return [2 * a.k - c - 1, r];
    case "waagerecht": return [c, 2 * a.k - r - 1];
    // Gerade y = x − k: (x|y) → (y + k | x − k), für Kästchen mit Mitte (c + ½ | r + ½)
    case "diagonal": return [r + a.k, c - a.k];
    // Gerade y = −x + k: (x|y) → (k − y | k − x)
    case "gegendiagonal": return [a.k - r - 1, a.k - c - 1];
  }
}

/** Punktspiegelung am Gitterpunkt `z` (Ecke von Kästchen). */
export const punktspiegleZelle = ([c, r]: Zelle, z: Pt): Zelle => [2 * z.x - c - 1, 2 * z.y - r - 1];

/** Vierteldrehung im Uhrzeigersinn um den Gitterpunkt `z` (y nach unten). */
export const dreheZelle = ([c, r]: Zelle, z: Pt): Zelle => {
  const x = c + 0.5 - z.x, y = r + 0.5 - z.y;
  return [z.x - y - 0.5, z.y + x - 0.5];
};

export function abbild(zellen: Zelle[], f: (z: Zelle) => Zelle): Zelle[] {
  return zellen.map(f);
}

export function gleicheMenge(a: Zelle[], b: Zelle[]): boolean {
  const A = new Set(a.map(schluessel)), B = new Set(b.map(schluessel));
  return A.size === B.size && [...A].every(k => B.has(k));
}

export type AchsenTyp = "senkrecht" | "waagerecht" | "diagonal" | "gegendiagonal";
export const ACHSEN_TYPEN: { id: AchsenTyp; label: string }[] = [
  { id: "senkrecht", label: "senkrecht │" },
  { id: "waagerecht", label: "waagerecht ─" },
  { id: "diagonal", label: "schräg ╲" },
  { id: "gegendiagonal", label: "schräg ╱" },
];

/** Umriss der Figur in Gitterlinien. */
export function kasten(zellen: Zelle[]) {
  const cs = zellen.map(z => z[0]), rs = zellen.map(z => z[1]);
  const c0 = Math.min(...cs), r0 = Math.min(...rs), c1 = Math.max(...cs) + 1, r1 = Math.max(...rs) + 1;
  return { c0, r0, c1, r1 };
}

/** Die vier möglichen Achsen durch die Mitte der Figur (Diagonalen nur bei quadratischem Umriss). */
export function kandidaten(zellen: Zelle[]): Partial<Record<AchsenTyp, GitterAchse>> {
  const { c0, r0, c1, r1 } = kasten(zellen);
  const mx = (c0 + c1) / 2, my = (r0 + r1) / 2;
  const k: Partial<Record<AchsenTyp, GitterAchse>> = { senkrecht: { art: "senkrecht", k: mx }, waagerecht: { art: "waagerecht", k: my } };
  if (c1 - c0 === r1 - r0) {
    k.diagonal = { art: "diagonal", k: mx - my };
    k.gegendiagonal = { art: "gegendiagonal", k: mx + my };
  }
  return k;
}

/** Welche der vier Achsen bilden die Figur auf sich selbst ab? */
export function symmetrieAchsen(zellen: Zelle[]): AchsenTyp[] {
  const k = kandidaten(zellen);
  return ACHSEN_TYPEN.map(a => a.id).filter(t => k[t] && gleicheMenge(zellen, zellen.map(z => spiegleZelle(z, k[t]!))));
}

/** Ist die Figur punktsymmetrisch zu ihrer Mitte? */
export function punktsymmetrisch(zellen: Zelle[]): boolean {
  const { c0, r0, c1, r1 } = kasten(zellen);
  return gleicheMenge(zellen, zellen.map(z => punktspiegleZelle(z, { x: (c0 + c1) / 2, y: (r0 + r1) / 2 })));
}

/** Ohne doppelte Kästchen. */
export const ohneDoppelte = (zellen: Zelle[]) => [...new Set(zellen.map(schluessel))].map(ausSchluessel);

export type Gruppe = "keine" | "senkrecht" | "waagerecht" | "diagonal" | "zwei" | "vier" | "punkt" | "dreh4";

/**
 * Zufallsfigur im n × n-Feld mit den Symmetrien einer Gruppe: einige
 * Kästchen würfeln, dann jedes mit allen Abbildungen der Gruppe ergänzen.
 * Die Figur kann zufällig mehr Symmetrie haben — die Antwort rechnet
 * `symmetrieAchsen` darum aus der fertigen Figur.
 */
export function symmetrischeFigur(r: Zufall, gruppe: Gruppe, n = 6): Zelle[] {
  const m = { x: n / 2, y: n / 2 };
  const s: GitterAchse = { art: "senkrecht", k: m.x }, w: GitterAchse = { art: "waagerecht", k: m.y };
  const d: GitterAchse = { art: "diagonal", k: 0 };
  const erz: ((z: Zelle) => Zelle)[] = {
    keine: [], senkrecht: [(z: Zelle) => spiegleZelle(z, s)], waagerecht: [(z: Zelle) => spiegleZelle(z, w)],
    diagonal: [(z: Zelle) => spiegleZelle(z, d)], zwei: [(z: Zelle) => spiegleZelle(z, s), (z: Zelle) => spiegleZelle(z, w)],
    vier: [(z: Zelle) => spiegleZelle(z, s), (z: Zelle) => spiegleZelle(z, d)],
    punkt: [(z: Zelle) => punktspiegleZelle(z, m)], dreh4: [(z: Zelle) => dreheZelle(z, m)],
  }[gruppe];
  for (let versuch = 0; versuch < 50; versuch++) {
    const start: Zelle[] = Array.from({ length: 3 + Math.floor(r() * 4) }, () => [Math.floor(r() * n), Math.floor(r() * n)]);
    let fig = ohneDoppelte(start);
    for (let runde = 0; runde < 8; runde++) fig = ohneDoppelte([...fig, ...erz.flatMap(f => fig.map(f))]);
    // Zu dünn oder ohne Halt wirkt nicht wie eine Figur — nochmal würfeln.
    const ok = fig.length >= 6 && fig.length <= n * n - 8;
    if (!ok) continue;
    if (gruppe === "keine" && (symmetrieAchsen(fig).length || punktsymmetrisch(fig))) continue;
    return fig;
  }
  return gruppe === "keine" ? [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2], [3, 1], [2, 3]] : [[1, 1], [2, 1], [3, 1], [4, 1], [1, 4], [2, 4], [3, 4], [4, 4]];
}

/**
 * Halbe Figur zum Ergänzen: Kästchen auf einer Seite der Achse (bzw. eine
 * Hälfte bei der Punktspiegelung) und die Lösung dazu.
 */
export function halbeFigur(r: Zufall, n: number, art: "senkrecht" | "waagerecht" | "diagonal" | "punkt") {
  const mitte = n / 2;
  const achse: GitterAchse | null = art === "senkrecht" ? { art, k: mitte } : art === "waagerecht" ? { art, k: mitte } : art === "diagonal" ? { art, k: 0 } : null;
  const z = { x: mitte, y: mitte };
  const bild = (c: Zelle) => (achse ? spiegleZelle(c, achse) : punktspiegleZelle(c, z));
  const seite = ([c, r_]: Zelle) => art === "senkrecht" ? c < mitte : art === "waagerecht" ? r_ < mitte : art === "diagonal" ? c > r_ : c < mitte;
  for (let versuch = 0; versuch < 50; versuch++) {
    const vorlage: Zelle[] = [];
    // Zusammenhängend wachsen lassen, damit es wie eine Figur aussieht.
    let p: Zelle = art === "diagonal" ? [Math.floor(mitte) + 1, Math.floor(mitte) - 1] : [Math.floor(mitte) - 1, Math.floor(mitte) - 1];
    const ziel = 5 + Math.floor(r() * 5);
    for (let i = 0; i < 80 && vorlage.length < ziel; i++) {
      if (seite(p) && !vorlage.some(v => v[0] === p[0] && v[1] === p[1])) vorlage.push(p);
      const [dc, dr] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(r() * 4)];
      const q: Zelle = [p[0] + dc, p[1] + dr];
      if (q[0] >= 0 && q[1] >= 0 && q[0] < n && q[1] < n && seite(q)) p = q;
    }
    if (vorlage.length < 4) continue;
    const loesung = vorlage.map(bild);
    if (loesung.some(([c, r_]) => c < 0 || r_ < 0 || c >= n || r_ >= n)) continue;
    return { vorlage, loesung, achse, zentrum: achse ? null : z };
  }
  const vorlage: Zelle[] = [[1, 1], [2, 1], [2, 2]];
  return { vorlage, loesung: vorlage.map(bild), achse, zentrum: achse ? null : z };
}

/* ─────────────────────────────────────────────── Drehfiguren ── */

export type Drehfigur = { name: string; n: number; flaechen: Pt[][]; achsen: number };

/**
 * Figuren mit n-zähliger Drehsymmetrie um (0|0): Windräder (ohne
 * Spiegelachsen), Sterne und regelmäßige Vielecke (mit n Achsen).
 */
export function drehfigur(art: "windrad" | "stern" | "vieleck" | "propeller", n: number): Drehfigur {
  const um = (pts: Pt[], g: number) => pts.map(p => {
    const w = g * Math.PI / 180;
    return { x: p.x * Math.cos(w) - p.y * Math.sin(w), y: p.x * Math.sin(w) + p.y * Math.cos(w) };
  });
  const rund = <T,>(k: number, f: (i: number) => T) => Array.from({ length: k }, (_, i) => f(i));
  switch (art) {
    case "vieleck":
      return { name: `regelmäßiges ${n}-Eck`, n, achsen: n, flaechen: [rund(n, i => polar({ x: 0, y: 0 }, 3, 90 + i * 360 / n))] };
    case "stern":
      return { name: `${n}-zackiger Stern`, n, achsen: n, flaechen: [rund(2 * n, i => polar({ x: 0, y: 0 }, i % 2 ? 1.4 : 3, 90 + i * 180 / n))] };
    case "windrad": {
      // Ein schiefer Flügel — darum hat das Windrad keine Spiegelachse.
      const fluegel: Pt[] = [{ x: 0, y: 0 }, { x: 3, y: 0.2 }, { x: 2.2, y: 1.3 }];
      return { name: `Windrad mit ${n} Flügeln`, n, achsen: 0, flaechen: rund(n, i => um(fluegel, i * 360 / n)) };
    }
    case "propeller": {
      const blatt: Pt[] = [{ x: 0.4, y: -0.25 }, { x: 3, y: -0.6 }, { x: 3.1, y: 0.3 }, { x: 0.4, y: 0.25 }];
      return { name: `Propeller mit ${n} Blättern`, n, achsen: 0, flaechen: rund(n, i => um(blatt, i * 360 / n)) };
    }
  }
}

/* ─────────────────────────────────────────────── Winkel-Billard ── */

/** Rechteckiges Hindernis (Bande in der Mitte des Tischs). */
export type Klotz = { x0: number; y0: number; x1: number; y1: number };
/** Farbige Kugel mit Nummer (1 gelb, 2 blau, 3 rot …). */
export type Kugel = Pt & { nr: number };
/**
 * Ein Tisch. Bandenrunden: `ball` muss nach `pflicht` Banden in `loch`.
 * Billardrunden: `kugeln` liegen auf dem Tisch, die Weiße (`ball`) stößt
 * sie in eines der `loecher` (sechs wie beim echten Billard).
 */
export type Tisch = { w: number; h: number; ball: Pt; loch: Pt; klotze: Klotz[]; pflicht: number; kugeln?: Kugel[]; loecher?: Pt[] };
export type Stoss = { pfad: Pt[]; banden: number; versenkt: boolean; zuFrueh: boolean };

export const LOCH_R = 0.38;
export const KUGEL_R = 0.25;
/** Löcher am Billardtisch: so groß gezeichnet, und eine Kugel fällt, sobald ihre Mitte so nah am Loch ist. */
export const BILLARD_LOCH_R = 0.4, BILLARD_FANG = 0.55;
export const KUGEL_FARBEN = ["#ffffff", "#facc15", "#2563eb", "#dc2626", "#7c3aed", "#f97316"];
const MAX_WEG = 90;
/** Nach so vielen Banden ist der Ball ausgerollt: eine mehr als verlangt. */
export const maxBanden = (t: Tisch) => t.pflicht + 1;

/** Runden des Spiels: erst Banden, dann Hindernisse, am Ende echtes Billard mit farbigen Kugeln. */
export const BILLARD_RUNDEN: { pflicht: number; klotze: number; kugeln: number }[] = [
  { pflicht: 1, klotze: 0, kugeln: 0 },
  { pflicht: 1, klotze: 0, kugeln: 0 },
  { pflicht: 1, klotze: 1, kugeln: 0 },
  { pflicht: 2, klotze: 0, kugeln: 0 },
  { pflicht: 2, klotze: 1, kugeln: 0 },
  { pflicht: 1, klotze: 2, kugeln: 0 },
  { pflicht: 2, klotze: 3, kugeln: 0 },
  { pflicht: 0, klotze: 0, kugeln: 1 },
  { pflicht: 0, klotze: 0, kugeln: 2 },
  { pflicht: 0, klotze: 0, kugeln: 3 },
];

export const lochListe = (t: Tisch) => t.loecher ?? [t.loch];
export const istBillard = (t: Tisch) => !!t.kugeln;

type Wand = { a: Pt; b: Pt; senkrecht: boolean };

function waende(t: Tisch): Wand[] {
  const w: Wand[] = [];
  const rechteck = (x0: number, y0: number, x1: number, y1: number) => {
    w.push({ a: { x: x0, y: y0 }, b: { x: x1, y: y0 }, senkrecht: false }, { a: { x: x0, y: y1 }, b: { x: x1, y: y1 }, senkrecht: false });
    w.push({ a: { x: x0, y: y0 }, b: { x: x0, y: y1 }, senkrecht: true }, { a: { x: x1, y: y0 }, b: { x: x1, y: y1 }, senkrecht: true });
  };
  rechteck(0, 0, t.w, t.h);
  for (const k of t.klotze) rechteck(k.x0, k.y0, k.x1, k.y1);
  return w;
}

/** Nächste Wand ab `p` in Richtung `d`: Weg bis dahin und die getroffenen Wände (zwei in einer Ecke). */
function naechsteWand(ws: Wand[], p: Pt, d: Pt) {
  let best = Infinity, treffer: Wand[] = [];
  for (const w of ws) {
    let s: number;
    if (w.senkrecht) {
      if (Math.abs(d.x) < 1e-12) continue;
      s = (w.a.x - p.x) / d.x;
      const y = p.y + s * d.y;
      if (y < Math.min(w.a.y, w.b.y) - 1e-9 || y > Math.max(w.a.y, w.b.y) + 1e-9) continue;
    } else {
      if (Math.abs(d.y) < 1e-12) continue;
      s = (w.a.y - p.y) / d.y;
      const x = p.x + s * d.x;
      if (x < Math.min(w.a.x, w.b.x) - 1e-9 || x > Math.max(w.a.x, w.b.x) + 1e-9) continue;
    }
    if (s < 1e-7) continue;
    if (s < best - 1e-9) { best = s; treffer = [w]; } else if (Math.abs(s - best) < 1e-9) treffer.push(w);
  }
  return { best, treffer };
}

/** Einfallswinkel = Ausfallswinkel: an senkrechter Wand kippt x, an waagerechter y, in der Ecke beides. */
const prall = (d: Pt, treffer: Wand[]): Pt => ({
  x: treffer.some(w => w.senkrecht) ? -d.x : d.x,
  y: treffer.some(w => !w.senkrecht) ? -d.y : d.y,
});

/**
 * Spielt einen Stoß in Richtung `grad` durch: gerade Bahnen, an jeder Bande
 * Einfallswinkel = Ausfallswinkel. Rollt der Ball über das Loch, fällt er
 * hinein — zählt aber nur mit genug Banden davor (sonst `zuFrueh`).
 */
export function stoss(t: Tisch, grad: number): Stoss {
  const ws = waende(t);
  let p = { ...t.ball };
  let d = { x: Math.cos(grad * Math.PI / 180), y: Math.sin(grad * Math.PI / 180) };
  const pfad: Pt[] = [p];
  let banden = 0, weg = 0;
  const grenze = maxBanden(t);
  while (banden <= grenze && weg < MAX_WEG) {
    const { best, treffer } = naechsteWand(ws, p, d);
    if (!treffer.length) break;
    // Loch auf diesem Stück?
    const s0 = (t.loch.x - p.x) * d.x + (t.loch.y - p.y) * d.y;
    if (s0 > 0 && s0 < best) {
      const q = { x: p.x + s0 * d.x, y: p.y + s0 * d.y };
      if (abstand(q, t.loch) < LOCH_R) {
        pfad.push(q);
        return { pfad, banden, versenkt: banden >= t.pflicht, zuFrueh: banden < t.pflicht };
      }
    }
    p = { x: p.x + best * d.x, y: p.y + best * d.y };
    weg += best;
    pfad.push(p);
    banden++;
    d = prall(d, treffer);
  }
  return { pfad, banden, versenkt: false, zuFrueh: false };
}

/* ── Billard mit farbigen Kugeln ──
 * Die Kugeln rollen mit gleichmäßiger Bremsung. Trifft eine rollende Kugel
 * eine ruhende, läuft die getroffene auf der Linie der Mittelpunkte weiter,
 * die stoßende im rechten Winkel dazu (gleich schwere Kugeln). Die Energie
 * teilt sich wie cos² und sin² des Treffwinkels — als Restweg gerechnet. */

const BREMSE = 5, STOSS_V = 15;
/** Weg der Weißen ohne Treffer. */
export const STOSS_WEG = STOSS_V * STOSS_V / (2 * BREMSE);

/** Ein Stück Bahn einer Kugel (0 = Weiße, i = kugeln[i − 1]), ab Zeit t0 mit Anfangstempo v0. */
export type Bewegung = { kugel: number; t0: number; v0: number; pfad: Pt[]; ende: "steht" | "loch" | "stoss" | "weiter"; trifft?: number };
export type BillardStoss = {
  bewegungen: Bewegung[];
  /** Lage nach dem Stoß, null = im Loch; Index wie bei Bewegung. */
  lage: (Pt | null)[];
  versenkt: number[];
  weisseVersenkt: boolean;
  /** Hat die Weiße eine farbige Kugel berührt? */
  getroffen: boolean;
  dauer: number;
};

export const laenge = (pfad: Pt[]) => pfad.slice(1).reduce((s, p, i) => s + abstand(pfad[i], p), 0);

/** Punkt nach `s` Einheiten Weg auf dem Pfad. */
export function aufPfad(pfad: Pt[], s: number): Pt {
  for (let i = 1; i < pfad.length; i++) {
    const l = abstand(pfad[i - 1], pfad[i]);
    if (s <= l) { const t = l ? s / l : 1; return { x: pfad[i - 1].x + t * (pfad[i].x - pfad[i - 1].x), y: pfad[i - 1].y + t * (pfad[i].y - pfad[i - 1].y) }; }
    s -= l;
  }
  return pfad[pfad.length - 1];
}

const tempoFuer = (weg: number) => Math.sqrt(2 * BREMSE * Math.max(0, weg));
/** Weg nach τ Sekunden bei Anfangstempo v0. */
const wegNach = (v0: number, tau: number) => (tau >= v0 / BREMSE ? v0 * v0 / (2 * BREMSE) : v0 * tau - BREMSE * tau * tau / 2);
/** Zeit für `s` Einheiten Weg bei Anfangstempo v0. */
const zeitFuer = (v0: number, s: number) => (v0 - Math.sqrt(Math.max(0, v0 * v0 - 2 * BREMSE * s))) / BREMSE;

type Plan = { kugel: number; t0: number; v0: number; weg: number; pfad: Pt[]; richtungen: Pt[]; sEnde: number; ende: Bewegung["ende"]; trifft?: number };

/** Bahn einer Kugel ab `start` mit Restweg `weg` — bis sie steht, fällt oder eine ruhende Kugel trifft. */
function plane(ws: Wand[], loecher: Pt[], ruhend: Map<number, Pt>, kugel: number, start: Pt, dir: Pt, weg: number, t0: number): Plan {
  let p = start, d = dir, s = 0;
  const pfad = [p], richtungen: Pt[] = [];
  const fertig = (ende: Bewegung["ende"], trifft?: number): Plan => ({ kugel, t0, v0: tempoFuer(weg), weg, pfad, richtungen, sEnde: s, ende, trifft });
  for (let i = 0; i < 60; i++) {
    const rest = weg - s;
    if (rest <= 1e-9) return fertig("steht");
    const { best: sw, treffer } = naechsteWand(ws, p, d);
    let s1 = Math.min(sw, rest), art: "wand" | "steht" | "stoss" | "loch" = sw <= rest ? "wand" : "steht";
    let trifft: number | undefined, lochEnde = 0;
    for (const [k, q] of ruhend) {
      if (k === kugel) continue;
      const fx = p.x - q.x, fy = p.y - q.y, b = fx * d.x + fy * d.y, c = fx * fx + fy * fy - 4 * KUGEL_R * KUGEL_R;
      if (b >= -1e-9 || c < -1e-6 || b * b - c < 0) continue;
      const sk = Math.max(0, -b - Math.sqrt(b * b - c));
      if (sk < s1 - 1e-12 || (sk <= s1 && art !== "stoss")) { s1 = sk; art = "stoss"; trifft = k; }
    }
    for (const L of loecher) {
      const s0 = (L.x - p.x) * d.x + (L.y - p.y) * d.y;
      if (s0 <= 0) continue;
      const e = abstand({ x: p.x + s0 * d.x, y: p.y + s0 * d.y }, L);
      if (e >= BILLARD_FANG) continue;
      const rein = Math.max(0, s0 - Math.sqrt(BILLARD_FANG * BILLARD_FANG - e * e));
      if (rein < s1) { s1 = rein; art = "loch"; lochEnde = Math.min(s0, rest); }
    }
    if (art === "loch") s1 = lochEnde;
    const q = { x: p.x + s1 * d.x, y: p.y + s1 * d.y };
    pfad.push(q); richtungen.push(d); s += s1; p = q;
    if (art === "loch") return fertig("loch");
    if (art === "stoss") return fertig("stoss", trifft);
    if (art === "steht") return fertig("steht");
    d = prall(d, treffer);
  }
  return fertig("steht");
}

const endZeit = (P: Plan) => P.t0 + zeitFuer(P.v0, P.sEnde);

/** Pfad bis zum Weg s und die Richtung dort. */
function schneide(P: Plan, s: number): { pfad: Pt[]; p: Pt; d: Pt } {
  const pfad = [P.pfad[0]];
  let rest = s;
  for (let i = 1; i < P.pfad.length; i++) {
    const l = abstand(P.pfad[i - 1], P.pfad[i]);
    if (rest < l) {
      const t = l ? rest / l : 0;
      const p = { x: P.pfad[i - 1].x + t * (P.pfad[i].x - P.pfad[i - 1].x), y: P.pfad[i - 1].y + t * (P.pfad[i].y - P.pfad[i - 1].y) };
      pfad.push(p);
      return { pfad, p, d: P.richtungen[i - 1] };
    }
    rest -= l;
    pfad.push(P.pfad[i]);
  }
  const p = P.pfad[P.pfad.length - 1];
  return { pfad, p, d: P.richtungen[P.richtungen.length - 1] ?? { x: 1, y: 0 } };
}

const alsBewegung = (P: Plan, pfad = P.pfad, ende = P.ende): Bewegung => ({ kugel: P.kugel, t0: P.t0, v0: P.v0, pfad, ende, trifft: ende === "stoss" ? P.trifft : undefined });

/** Ein Stoß der Weißen in Richtung `grad` auf einem Billardtisch — alle Kugeln, Banden und Löcher. */
export function billardStoss(t: Tisch, grad: number): BillardStoss {
  const ws = waende(t), loecher = lochListe(t), kugeln = t.kugeln ?? [];
  const ruhend = new Map<number, Pt>(kugeln.map((k, i) => [i + 1, { x: k.x, y: k.y }]));
  const lage: (Pt | null)[] = [{ x: t.ball.x, y: t.ball.y }, ...kugeln.map(k => ({ x: k.x, y: k.y }))];
  const fertig: Bewegung[] = [];
  const versenkt: number[] = [];
  let weisseVersenkt = false, getroffen = false;
  const rad = grad * Math.PI / 180;
  let aktiv: Plan[] = [plane(ws, loecher, ruhend, 0, lage[0]!, { x: Math.cos(rad), y: Math.sin(rad) }, STOSS_WEG, 0)];

  /** Alle anderen rollenden Kugeln ab Zeit T neu planen — es hat sich etwas verändert, das im Weg liegen kann. */
  const neuPlanen = (T: number) => {
    aktiv = aktiv.map(A => {
      const s = Math.min(A.sEnde, wegNach(A.v0, T - A.t0));
      if (s >= A.sEnde - 1e-9) return A;
      const { pfad, p, d } = schneide(A, s);
      fertig.push(alsBewegung(A, pfad, "weiter"));
      return plane(ws, loecher, ruhend, A.kugel, p, d, A.weg - s, T);
    });
  };

  for (let schritt = 0; schritt < 80 && aktiv.length; schritt++) {
    let i = 0;
    for (let j = 1; j < aktiv.length; j++) if (endZeit(aktiv[j]) < endZeit(aktiv[i])) i = j;
    const P = aktiv[i], T = endZeit(P);
    aktiv.splice(i, 1);
    fertig.push(alsBewegung(P));
    const e = P.pfad[P.pfad.length - 1];
    if (P.ende === "loch") {
      lage[P.kugel] = null;
      if (P.kugel === 0) weisseVersenkt = true; else versenkt.push(P.kugel);
      continue;
    }
    if (P.ende !== "stoss" || P.trifft === undefined) {
      lage[P.kugel] = e; ruhend.set(P.kugel, e); neuPlanen(T);
      continue;
    }
    // Zusammenstoß: getroffene Kugel X auf der Linie der Mittelpunkte, die stoßende im rechten Winkel dazu.
    const X = P.trifft, xp = ruhend.get(X)!;
    ruhend.delete(X);
    if (P.kugel === 0) getroffen = true;
    const d = P.richtungen[P.richtungen.length - 1];
    const nl = abstand(e, xp) || 1, n = { x: (xp.x - e.x) / nl, y: (xp.y - e.y) / nl };
    const c = Math.max(0, Math.min(1, d.x * n.x + d.y * n.y));
    const rest = P.weg - P.sEnde;
    const tx = d.x - c * n.x, ty = d.y - c * n.y, tl = Math.hypot(tx, ty);
    const wegX = rest * c * c, wegP = rest * (1 - c * c);
    const xRollt = wegX > 1e-4, pRollt = wegP > 1e-4 && tl > 1e-9;
    if (!xRollt) ruhend.set(X, xp);
    if (!pRollt) { lage[P.kugel] = e; ruhend.set(P.kugel, e); }
    neuPlanen(T);
    if (xRollt) aktiv.push(plane(ws, loecher, ruhend, X, xp, n, wegX, T));
    if (pRollt) aktiv.push(plane(ws, loecher, ruhend, P.kugel, e, { x: tx / tl, y: ty / tl }, wegP, T));
  }
  for (const A of aktiv) { fertig.push(alsBewegung(A)); lage[A.kugel] = A.ende === "loch" ? null : A.pfad[A.pfad.length - 1]; }
  fertig.sort((a, b) => a.t0 - b.t0);
  const dauer = Math.max(0, ...fertig.map(m => m.t0 + zeitFuer(m.v0, laenge(m.pfad))));
  return { bewegungen: fertig, lage, versenkt, weisseVersenkt, getroffen, dauer };
}

/** Wo die Kugeln `T` Sekunden nach dem Stoß liegen (null = im Loch verschwunden). */
export function lageZurZeit(t: Tisch, b: BillardStoss, T: number): (Pt | null)[] {
  const lage: (Pt | null)[] = [{ ...t.ball }, ...(t.kugeln ?? []).map(k => ({ x: k.x, y: k.y }))];
  for (const m of b.bewegungen) {
    if (m.t0 > T) continue;
    const L = laenge(m.pfad), s = wegNach(m.v0, T - m.t0);
    lage[m.kugel] = s >= L - 1e-9 && m.ende === "loch" ? null : aufPfad(m.pfad, Math.min(s, L));
  }
  return lage;
}

/** Zählt ein Billardstoß? Mindestens eine farbige Kugel versenkt und die Weiße bleibt auf dem Tisch. */
export const billardGut = (b: BillardStoss) => b.versenkt.length > 0 && !b.weisseVersenkt;

/** Alle ganzen Grad, mit denen der Tisch lösbar ist. */
export function loesungen(t: Tisch): number[] {
  const l: number[] = [];
  for (let g = 0; g < 360; g++) if (istBillard(t) ? billardGut(billardStoss(t, g)) : stoss(t, g).versenkt) l.push(g);
  return l;
}

function abstandZurStrecke(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return abstand(p, { x: a.x + t * dx, y: a.y + t * dy });
}

/**
 * Geisterkugel-Hilfe: Für jede farbige Kugel das Loch mit dem kleinsten
 * Schnittwinkel und die Stelle, an der die Weiße sie berühren muss — auf der
 * Verlängerung der Linie Loch → Kugel, zwei Radien hinter der Kugel.
 */
export function geisterKugeln(t: Tisch): { kugel: number; geist: Pt; loch: Pt }[] {
  const kugeln = t.kugeln ?? [], aus: { kugel: number; geist: Pt; loch: Pt }[] = [];
  kugeln.forEach((o, i) => {
    let best: { geist: Pt; loch: Pt; schnitt: number } | null = null;
    for (const L of lochListe(t)) {
      const l = abstand(o, L) || 1, u = { x: (L.x - o.x) / l, y: (L.y - o.y) / l };
      const geist = { x: o.x - 2 * KUGEL_R * u.x, y: o.y - 2 * KUGEL_R * u.y };
      const vl = abstand(t.ball, geist) || 1, v = { x: (geist.x - t.ball.x) / vl, y: (geist.y - t.ball.y) / vl };
      const schnitt = Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y))) * 180 / Math.PI;
      if (schnitt > 80) continue;
      const frei = kugeln.every((k, j) => j === i || (abstandZurStrecke(k, t.ball, geist) > 2 * KUGEL_R && abstandZurStrecke(k, o, L) > 2 * KUGEL_R));
      if (frei && (!best || schnitt < best.schnitt)) best = { geist, loch: L, schnitt };
    }
    if (best) aus.push({ kugel: i + 1, geist: best.geist, loch: best.loch });
  });
  return aus;
}

/** Liegt der Klotz (mit etwas Rand) auf der geraden Strecke a → b? */
function schneidetKlotz(a: Pt, b: Pt, k: Klotz) {
  for (let i = 0; i <= 40; i++) if (imKlotz({ x: a.x + (b.x - a.x) * i / 40, y: a.y + (b.y - a.y) * i / 40 }, k, 0.3)) return true;
  return false;
}
const imKlotz = (p: Pt, k: Klotz, rand = 0) => p.x > k.x0 - rand && p.x < k.x1 + rand && p.y > k.y0 - rand && p.y < k.y1 + rand;
const halb = (v: number) => Math.round(v * 2) / 2;
const viertel = (v: number) => Math.round(v * 4) / 4;

/** `n` Hindernisse — Balken quer, Balken längs oder Würfel —, mit mindestens 1 Einheit Luft dazwischen. */
function wuerfleKlotze(n: number, w: number, h: number, r: Zufall): Klotz[] | null {
  const k: Klotz[] = [];
  for (let v = 0; v < 60 && k.length < n; v++) {
    const a = r();
    const [bw, bh] = a < 0.4 ? [0.5, halb(1.5 + r() * 1.5)] : a < 0.8 ? [halb(1.5 + r() * 1.5), 0.5] : [1, 1];
    const x0 = halb(2.5 + r() * (w - 5 - bw)), y0 = halb(1 + r() * (h - 2 - bh));
    const neu = { x0, y0, x1: x0 + bw, y1: y0 + bh };
    if (k.some(o => neu.x0 < o.x1 + 1 && o.x0 < neu.x1 + 1 && neu.y0 < o.y1 + 1 && o.y0 < neu.y1 + 1)) continue;
    k.push(neu);
  }
  return k.length === n ? k : null;
}

/** Die sechs Löcher eines Billardtischs: vier Ecken und die Mitten der langen Banden. */
export const billardLoecher = (w: number, h: number): Pt[] => [
  { x: 0, y: 0 }, { x: w / 2, y: 0 }, { x: w, y: 0 }, { x: 0, y: h }, { x: w / 2, y: h }, { x: w, y: h },
];

/** Billardtisch mit `n` farbigen Kugeln rechts und der Weißen links — mit ganzen Grad lösbar. */
function billardTisch(n: number, r: Zufall): Tisch {
  const w = 12, h = 7, loecher = billardLoecher(w, h);
  for (let versuch = 0; versuch < 300; versuch++) {
    const ball = { x: viertel(1.5 + r() * 2.5), y: viertel(1.5 + r() * (h - 3)) };
    const kugeln: Kugel[] = [];
    for (let v = 0; v < 40 && kugeln.length < n; v++) {
      const p = { x: viertel(5 + r() * (w - 6.5)), y: viertel(1.2 + r() * (h - 2.4)) };
      if (kugeln.some(k => abstand(k, p) < 1.1) || loecher.some(l => abstand(l, p) < 1.4)) continue;
      kugeln.push({ nr: kugeln.length + 1, ...p });
    }
    if (kugeln.length < n) continue;
    const t: Tisch = { w, h, ball, loch: loecher[0], loecher, klotze: [], pflicht: 0, kugeln };
    const l = loesungen(t).length;
    if (l >= 1 && l <= 10 + 6 * n) return t;
  }
  // Notfall: gerade nach oben, die Kugel rollt ins mittlere Loch.
  const kugeln: Kugel[] = [{ nr: 1, x: 6, y: 4.5 }, { nr: 2, x: 9, y: 3.5 }, { nr: 3, x: 3, y: 5 }].slice(0, n);
  return { w, h, ball: { x: 6, y: 1.5 }, loch: loecher[0], loecher, klotze: [], pflicht: 0, kugeln };
}

/**
 * Tisch für eine Runde nach `BILLARD_RUNDEN`: Bandenrunden mit 1 oder 2
 * Pflichtbanden und bis zu drei Hindernissen (mindestens eins steht auf der
 * geraden Linie Ball → Loch), gewürfelt, bis ganze Grad zum Ziel führen (aber
 * nicht zu viele — sonst wäre es Zufall); zum Schluss
 * Billard mit ein bis drei farbigen Kugeln.
 */
export function tischFuer(runde: number, r: Zufall = Math.random): Tisch {
  const w = 12, h = 7;
  const plan = BILLARD_RUNDEN[Math.max(0, Math.min(runde, BILLARD_RUNDEN.length - 1))];
  if (plan.kugeln) return billardTisch(plan.kugeln, r);
  for (let versuch = 0; versuch < 400; versuch++) {
    const klotze = wuerfleKlotze(plan.klotze, w, h, r);
    if (!klotze) continue;
    const zufallsPunkt = () => ({ x: 1 + Math.round(r() * 20) / 2, y: 1 + Math.round(r() * 10) / 2 });
    const ball = zufallsPunkt(), loch = zufallsPunkt();
    if (abstand(ball, loch) < 3.5) continue;
    if (klotze.length && klotze.every(k => !schneidetKlotz(ball, loch, k))) continue; // Hindernis soll im Weg stehen
    if (klotze.some(k => imKlotz(ball, k, 0.6) || imKlotz(loch, k, 0.6))) continue;
    const t: Tisch = { w, h, ball, loch, klotze, pflicht: plan.pflicht };
    const l = loesungen(t);
    // Rund 40 von 360 Grad treffen auf einem freien Tisch — die leichtere Hälfte fliegt raus.
    if (l.length >= 1 && l.length <= 30 + 5 * plan.pflicht) return t;
  }
  return { w, h, ball: { x: 2, y: 2 }, loch: { x: 10, y: 2 }, klotze: [], pflicht: 1 };
}

/**
 * Nach einem Treffer geht es von der neuen Lage aus weiter. Ist sie mit ganzen
 * Grad nicht lösbar, gibt es »Ball in der Hand«: die Weiße wird neu gelegt.
 */
export function ballInDerHand(t: Tisch, r: Zufall = Math.random): { tisch: Tisch; versetzt: boolean } {
  const kugeln = t.kugeln ?? [];
  const liegtFrei = (p: Pt, luft: number) => kugeln.every(k => abstand(k, p) >= 2 * KUGEL_R + luft);
  if (liegtFrei(t.ball, -1e-6) && loesungen(t).length) return { tisch: t, versetzt: false };
  for (let v = 0; v < 150; v++) {
    const ball = { x: viertel(0.75 + r() * (t.w - 1.5)), y: viertel(0.75 + r() * (t.h - 1.5)) };
    if (!liegtFrei(ball, 0.4) || lochListe(t).some(l => abstand(l, ball) < BILLARD_FANG + 0.5)) continue;
    const neu = { ...t, ball };
    if (loesungen(neu).length) return { tisch: neu, versetzt: true };
  }
  return { tisch: t, versetzt: false };
}

/** Das Loch an den vier Außenbanden gespiegelt — der Spiegeltrick für eine Bande. */
export function spiegelLoecher(t: Tisch): Pt[] {
  const { x, y } = t.loch;
  return [{ x, y: -y }, { x, y: 2 * t.h - y }, { x: -x, y }, { x: 2 * t.w - x, y }];
}
