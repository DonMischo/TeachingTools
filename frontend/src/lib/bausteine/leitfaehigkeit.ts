/** Wie hell eine Glühlampe leuchtet, wenn eine Lösung mit `k` mS/cm im Stromkreis hängt. */
export type Helligkeit = "hell" | "schwach" | "aus";

/** 0 … 1, Wurzel-Skala, damit auch wenige Ionen sichtbar glimmen. */
export function glut(k: number): number {
  const g = Math.sqrt(Math.min(1, k / 50));
  return g < 0.03 ? 0 : g;
}
export const helligkeit = (g: number): Helligkeit => (g >= 0.35 ? "hell" : g > 0 ? "schwach" : "aus");
