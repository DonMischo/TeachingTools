/** Kontur des ganzen Blatts in µm: daraus folgen Luft, Kutikula und Oberhaut. */

/** Mittelrippe: Mitte und halbe Breite. */
export const RIPPE = { x: -900, halb: 425 };

/** 0 = flaches Blatt, 1 = tiefster Punkt der Rippe; die Schultern laufen weich aus. */
export function bauch(x: number): number {
  const u = Math.abs(x - RIPPE.x) / RIPPE.halb;
  return u >= 1 ? 0 : Math.pow(1 - Math.pow(u, 2.4), 1.3);
}

/** Außenkante oben: über der Rippe leicht gewölbt, mit flacher Rinne. */
export function randOben(x: number): number {
  const u = (x - RIPPE.x) / RIPPE.halb;
  if (u <= -1 || u >= 1) return -61;
  const buckel = Math.max(0, 1 - (u * 1.5) ** 2), rinne = Math.max(0, 1 - (u * 6) ** 2);
  return -61 - 14 * buckel * buckel + 8 * rinne * rinne;
}

/** Außenkante unten. */
export function randUnten(x: number): number {
  return 59 + 361 * bauch(x);
}

/** Hier liegt die Mittelrippe: kein Palisaden- und Schwammgewebe. */
export function rippenLuecke(x: number): boolean {
  return Math.abs(x - RIPPE.x) < 310;
}
