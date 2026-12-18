"use client";
/** Das Regel-Plakat: nur beim Drucken sichtbar (`.hoe-plakat` in stil.tsx). Gemeinsam für das Solo-Blatt und das Live-Spiel. */

/** Meldet das Drucken (falls `bei` gesetzt) und öffnet den Druckdialog. */
export function plakatDrucken(bei?: () => void) {
  bei?.();
  if (typeof window !== "undefined") window.print();
}

export function Plakat({ regeln }: { regeln: string[] }) {
  return (
    <section className="hoe-plakat" aria-label="Plakat">
      <h1>Unsere Chat-Regeln</h1>
      <ol>{regeln.map((p, i) => <li key={i}>{p}</li>)}</ol>
    </section>
  );
}
