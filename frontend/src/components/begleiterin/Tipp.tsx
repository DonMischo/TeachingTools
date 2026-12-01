"use client";
/**
 * Ein Tipp einer Sim. Ist die Begleiterin an, sagt sie ihn in ihrer Sprechblase
 * und hier erscheint nichts. Ist sie aus, steht der Tipp wie gewohnt in der Sim
 * (`children`, sonst eine schlichte Zeile).
 *
 *   <Tipp text={hinweis}><p className="…">✋ {hinweis}</p></Tipp>
 */
import { useEffect, type ReactNode } from "react";
import { useBegleiterin } from "@/contexts/BegleiterinContext";

export function Tipp({ text, titel, children }: { text: string | null | undefined; titel?: string; children?: ReactNode }) {
  const { bereit, sage, verstumme } = useBegleiterin();

  useEffect(() => {
    if (!bereit || !text) return;
    const id = sage({ text, titel, art: "tipp" });
    return () => verstumme(id);
  }, [bereit, text, titel, sage, verstumme]);

  if (bereit || !text) return null;
  return <>{children ?? <p className="text-sm text-muted">💡 {text}</p>}</>;
}
