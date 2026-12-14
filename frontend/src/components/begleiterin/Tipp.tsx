"use client";
/**
 * Ein Tipp einer Sim. Ist die Begleiterin an, sagt sie ihn in ihrer Sprechblase
 * und hier erscheint nichts. Ist sie aus, steht der Tipp wie gewohnt in der Sim
 * (`children`, sonst eine schlichte Zeile).
 *
 * Nimmt die Sim den Tipp zurück (Text wird leer, die Sim bleibt offen), ist das
 * Problem meist gelöst: dann freut sie sich.
 *
 *   <Tipp text={hinweis}><p className="…">✋ {hinweis}</p></Tipp>
 */
import { useEffect, useRef, type ReactNode } from "react";
import { useBegleiterin } from "@/contexts/BegleiterinContext";

export function Tipp({ text, titel, children }: { text: string | null | undefined; titel?: string; children?: ReactNode }) {
  const { bereit, sage, verstumme, zeige } = useBegleiterin();
  const hatteTipp = useRef(false);

  useEffect(() => {
    if (!bereit) { hatteTipp.current = false; return; }
    if (text) hatteTipp.current = true;
    else if (hatteTipp.current) { hatteTipp.current = false; zeige("freuen"); }
  }, [bereit, text, zeige]);

  useEffect(() => {
    if (!bereit || !text) return;
    const id = sage({ text, titel, art: "tipp" });
    return () => verstumme(id);
  }, [bereit, text, titel, sage, verstumme]);

  if (bereit || !text) return null;
  return <>{children ?? <p className="text-sm text-muted">💡 {text}</p>}</>;
}
