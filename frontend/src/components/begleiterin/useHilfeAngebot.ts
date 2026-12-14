"use client";
/**
 * Hilfe anbieten, wenn jemand festhängt: Sobald `wann` wahr wird, fragt die
 * Begleiterin in ihrer Sprechblase (»Soll ich es dir vorführen?«) mit Ja/Nein.
 * »Ja« ruft `onJa` (die Aktion der Sim: vorführen, Hinweis zeigen …).
 *
 * - Je `schluessel` (Aufgabe, Hinweis-Nummer …) fragt sie höchstens einmal;
 *   nach Ja oder Nein erst wieder bei einem neuen Schlüssel.
 * - Wird `wann` falsch (gelöst, Aufgabe gewechselt), nimmt sie die Frage zurück.
 * - Ist sie aus, passiert nichts: die Knöpfe der Sim bleiben, wie sie sind.
 * - Bei »Ja« nickt sie, bei »Nein« freut sie sich mit (»du schaffst das«).
 */
import { useEffect, useRef } from "react";
import { useBegleiterin } from "@/contexts/BegleiterinContext";

export function useHilfeAngebot({ wann, schluessel, text, ja, onJa, nein = "Nein, ich schaff das", onNein, titel = "🙋 Brauchst du Hilfe?" }: {
  wann: boolean;
  schluessel: string;
  text: string;
  ja: string;
  onJa: () => void;
  nein?: string;
  onNein?: () => void;
  titel?: string;
}) {
  const { bereit, sage, verstumme, zeige } = useBegleiterin();
  const beantwortet = useRef(new Set<string>());
  const aktionen = useRef({ onJa, onNein });
  useEffect(() => { aktionen.current = { onJa, onNein }; });

  useEffect(() => {
    if (!bereit || !wann || beantwortet.current.has(schluessel)) return;
    const id = sage({
      text, titel, art: "frage",
      aktionen: [
        { label: ja, wirkung: () => { beantwortet.current.add(schluessel); zeige("nicken"); aktionen.current.onJa(); } },
        { label: nein, wirkung: () => { beantwortet.current.add(schluessel); zeige("freuen"); aktionen.current.onNein?.(); } },
      ],
    });
    return () => verstumme(id);
  }, [bereit, wann, schluessel, text, ja, nein, titel, sage, verstumme, zeige]);
}
