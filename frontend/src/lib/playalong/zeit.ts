/**
 * Play-Along: gemeinsame Uhr und Transport-Rechnung.
 *
 * **Uhr.** Jedes Gerät misst per ping/pong seinen Versatz zur Serverzeit. Es
 * zählt die Probe mit der kürzesten Laufzeit (wie bei NTP): bei ihr ist die
 * Unsicherheit am kleinsten, weil Hin- und Rückweg kaum ungleich sein können.
 * Danach gilt `server = performance.now() + versatz` — ganz ohne Server.
 *
 * **Transport.** Die Lehrkraft schickt `start` (Server-ms, an dem Schlag `ab`
 * erklingt), das Tempo, optional eine Schleife und die Zahl der Vorzähl-
 * Schläge. Alle Geräte rechnen daraus dieselbe Stelle im Stück:
 *
 *   u   = (jetzt − start) · tempo / 60000      (Schläge seit dem Start, <0 = Vorzählen)
 *   pos = ab + u, in der Schleife zurückgewickelt
 */
import type { Note, Stueck } from "./typen";
import { schlaegeGesamt } from "./typen";

export interface Transport {
  laeuft: boolean;
  /** Server-ms, zu denen Schlag `ab` erklingt */
  start?: number;
  tempo?: number;
  /** Startschlag im Stück (0 = Takt 1) */
  ab?: number;
  /** [von, bis) in Schlägen */
  schleife?: [number, number] | null;
  /** Vorzähl-Schläge vor `start` */
  vor?: number;
}

export const GESTOPPT: Transport = { laeuft: false };

// ── Uhr ────────────────────────────────────────────────────────────────────

export interface Probe {
  /** performance.now() beim Senden */
  t0: number;
  /** performance.now() beim Empfang */
  t1: number;
  /** Serverzeit in der Antwort */
  s: number;
}

/** Versatz Server − performance.now() aus der schnellsten Probe; `null` ohne Proben. */
export function versatzAus(proben: readonly Probe[]): number | null {
  let beste: Probe | null = null;
  for (const p of proben) if (!beste || p.t1 - p.t0 < beste.t1 - beste.t0) beste = p;
  return beste ? beste.s - (beste.t0 + beste.t1) / 2 : null;
}

/** Unsicherheit der besten Probe (halbe Laufzeit) in ms. */
export function unsicherheit(proben: readonly Probe[]): number | null {
  if (!proben.length) return null;
  return Math.min(...proben.map(p => p.t1 - p.t0)) / 2;
}

// ── Transport ──────────────────────────────────────────────────────────────

const msJeSchlag = (tempo: number) => 60000 / tempo;

/** Schläge seit dem Start (negativ während des Vorzählens). */
export function schlaegeSeit(tr: Transport, jetzt: number): number {
  if (!tr.laeuft || tr.start == null || !tr.tempo) return 0;
  return (jetzt - tr.start) / msJeSchlag(tr.tempo);
}

/** Stelle im Stück (Schläge) zu `u` Schlägen nach dem Start. */
export function wickle(tr: Pick<Transport, "ab" | "schleife">, u: number): number {
  const ab = tr.ab ?? 0;
  const p = ab + u;
  const s = tr.schleife;
  if (u >= 0 && s && s[1] > s[0] && p >= s[1]) return s[0] + ((p - s[0]) % (s[1] - s[0]));
  return p;
}

/** Ist das Stück ohne Schleife zu Ende? */
export function istZuEnde(stueck: Stueck, tr: Transport, u: number): boolean {
  return !tr.schleife && wickle(tr, u) >= schlaegeGesamt(stueck);
}

export interface Raster { u: number; pos: number; t: number }

/**
 * Alle Rasterpunkte (Schritte) zwischen den Server-Zeiten `tA` (einschließlich)
 * und `tB` (ausschließlich). Vorzählen gehört nicht dazu (siehe `vorzaehlImFenster`).
 * `ende` in Schlägen: ohne Schleife ist danach Schluss.
 */
export function rasterImFenster(tr: Transport, raster: number, tA: number, tB: number, ende: number): Raster[] {
  if (!tr.laeuft || tr.start == null || !tr.tempo) return [];
  const ms = msJeSchlag(tr.tempo);
  const uA = Math.max(0, (tA - tr.start) / ms), uB = (tB - tr.start) / ms;
  const aus: Raster[] = [];
  for (let k = Math.ceil(uA * raster - 1e-9); k / raster < uB - 1e-9; k++) {
    const u = k / raster;
    const pos = wickle(tr, u);
    if (!tr.schleife && pos >= ende - 1e-9) break;
    aus.push({ u, pos, t: tr.start + u * ms });
    if (aus.length > 4096) break;
  }
  return aus;
}

/** Vorzähl-Schläge im Fenster: `nr` 1…vor, `t` in Server-ms. */
export function vorzaehlImFenster(tr: Transport, tA: number, tB: number): { nr: number; von: number; t: number }[] {
  if (!tr.laeuft || tr.start == null || !tr.tempo || !tr.vor) return [];
  const ms = msJeSchlag(tr.tempo);
  const aus = [];
  for (let i = 0; i < tr.vor; i++) {
    const t = tr.start - (tr.vor - i) * ms;
    if (t >= tA && t < tB) aus.push({ nr: i + 1, von: tr.vor, t });
  }
  return aus;
}

// ── Noten finden ───────────────────────────────────────────────────────────

export interface Treffer { stimme: number; note: Note }
/** schritt → Einsätze aller Stimmen */
export type Index = Map<number, Treffer[]>;

export function indexiere(stueck: Stueck): Index {
  const idx: Index = new Map();
  stueck.stimmen.forEach((s, i) => {
    for (const n of s.noten) {
      const l = idx.get(n[0]);
      if (l) l.push({ stimme: i, note: n });
      else idx.set(n[0], [{ stimme: i, note: n }]);
    }
  });
  return idx;
}

export interface Sichtbar extends Treffer {
  /** Schläge bis zum Einsatz (negativ = vorbei) */
  du: number;
  /** Länge in Schlägen */
  laenge: number;
}

/**
 * Was um die Stelle `u` (Schläge seit Start) herum zu sehen ist: `nach`
 * Schläge zurück bis `vor` Schläge voraus — mit Schleife und Stückende.
 */
export function sichtbar(stueck: Stueck, idx: Index, tr: Pick<Transport, "ab" | "schleife">,
  u: number, vor: number, nach: number): Sichtbar[] {
  const r = stueck.raster, ende = schlaegeGesamt(stueck);
  const aus: Sichtbar[] = [];
  for (let k = Math.ceil((u - nach) * r); k <= Math.floor((u + vor) * r); k++) {
    const uk = k / r;
    if (uk < 0) continue;
    const pos = wickle(tr, uk);
    if (!tr.schleife && pos >= ende) break;
    const treffer = idx.get(Math.round(pos * r));
    if (!treffer) continue;
    for (const t of treffer) aus.push({ ...t, du: uk - u, laenge: t.note[2] / r });
  }
  return aus;
}

/** Taktstriche im Sichtfenster: `du` in Schlägen, `takt` 0-basiert. */
export function taktstriche(stueck: Stueck, tr: Pick<Transport, "ab" | "schleife">, u: number, vor: number, nach: number) {
  const aus: { du: number; takt: number; schlag: number }[] = [];
  const ende = schlaegeGesamt(stueck);
  for (let k = Math.ceil(u - nach); k <= Math.floor(u + vor); k++) {
    if (k < 0) continue;
    const pos = wickle(tr, k);
    if (!tr.schleife && pos > ende) break;
    const p = Math.round(pos);
    aus.push({ du: k - u, takt: Math.floor(p / stueck.zaehler), schlag: p % stueck.zaehler });
  }
  return aus;
}

/** Schläge bis zum nächsten Einsatz von Stimme `stimme` (sucht 64 Takte voraus), sonst null. */
export function naechsterEinsatz(stueck: Stueck, idx: Index, tr: Pick<Transport, "ab" | "schleife">,
  stimme: number, u: number): number | null {
  const r = stueck.raster, ende = schlaegeGesamt(stueck);
  const bis = Math.ceil((u + 64 * stueck.zaehler) * r);
  for (let k = Math.ceil(u * r - 1e-9); k <= bis; k++) {
    const uk = k / r;
    if (uk < 0) continue;
    const pos = wickle(tr, uk);
    if (!tr.schleife && pos >= ende) return null;
    if (idx.get(Math.round(pos * r))?.some(t => t.stimme === stimme)) return uk - u;
  }
  return null;
}

/** "Takt 5 · Schlag 2" aus einer Stelle im Stück. */
export function stelle(stueck: Stueck, pos: number) {
  const p = Math.max(0, pos);
  return { takt: Math.floor(p / stueck.zaehler), schlag: Math.floor(p % stueck.zaehler) };
}
