/**
 * Tiersammlung über alle Safaris: wie oft welches Tier gesehen wurde.
 * Liegt im Browser, je Konto und – wenn eine Klasse verknüpft ist – je Sitzung.
 * Schlüssel der Einträge: »szene:tier«.
 */
import type { Szene } from "./typen";

export type SammlungStand = Record<string, number>;

export const sammlungSchluessel = (konto: string, sitzung?: string | null) =>
  `hp_ruhesafari_sammlung_${konto}${sitzung ? `_${sitzung}` : ""}`;

export function ladeSammlung(schluessel: string): SammlungStand {
  try {
    const roh = JSON.parse(localStorage.getItem(schluessel) ?? "{}");
    if (!roh || typeof roh !== "object" || Array.isArray(roh)) return {};
    return Object.fromEntries(Object.entries(roh).filter(([, v]) => typeof v === "number" && v > 0)) as SammlungStand;
  } catch {
    return {};
  }
}

export function speichereSammlung(schluessel: string, s: SammlungStand) {
  try { localStorage.setItem(schluessel, JSON.stringify(s)); } catch { /* voll */ }
}

/** Neue Sichtungen dazuzählen (rein). */
export function zaehle(s: SammlungStand, szene: string, tierIds: string[]): SammlungStand {
  const neu = { ...s };
  for (const id of tierIds) neu[`${szene}:${id}`] = (neu[`${szene}:${id}`] ?? 0) + 1;
  return neu;
}

export const gesehenAnzahl = (s: SammlungStand, szene: string, tier: string) => s[`${szene}:${tier}`] ?? 0;

/** Wie viele Tiere der Szenen schon mindestens einmal gesehen wurden. */
export function entdeckt(s: SammlungStand, szenen: Szene[]): { gesehen: number; gesamt: number } {
  let gesehen = 0;
  let gesamt = 0;
  for (const sz of szenen) for (const t of sz.tiere) {
    gesamt++;
    if (gesehenAnzahl(s, sz.id, t.id) > 0) gesehen++;
  }
  return { gesehen, gesamt };
}
