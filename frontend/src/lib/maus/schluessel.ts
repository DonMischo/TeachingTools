// Speicherschlüssel für Gäste: viele Werkzeuge merken ihren Stand danach, deshalb ohne Komponente.

/**
 * Speicherschlüssel für einen Gast: Code plus die Gast-Id aus dem Token. Am
 * Schulrechner sitzen nacheinander mehrere Kinder — ein Schlüssel nur je Code
 * gäbe dem zweiten Kind den Stand des ersten.
 */
export function schluesselFuerGast(code: string, token: string): string {
  try {
    const teil = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const sub = JSON.parse(atob(teil)).sub;
    return `gast-${code}-${sub}`;
  } catch {
    return `gast-${code}`;
  }
}

/**
 * Speicherschlüssel für einen Gast nach seinem Namen — so findet ein Kind
 * seinen Stand wieder, auch mit neuem Code oder nach Ablauf des Gast-Tokens.
 * Groß-/Kleinschreibung und Leerzeichen zählen nicht (»mia « = »Mia«). Gilt
 * nur in diesem Browser; zwei gleichnamige Kinder am selben Rechner teilen
 * sich den Stand (so gewollt, ohne Rückfrage).
 */
export function schluesselFuerGastName(name: string): string | null {
  const n = name.trim().toLowerCase().replace(/\s+/g, " ");
  return n ? `gast-name-${n}` : null;
}
