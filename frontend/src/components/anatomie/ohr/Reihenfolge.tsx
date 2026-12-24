"use client";
/** Abschluss einer Reise (Weg des Schalls, Weg des Blutes): die Stationen in die richtige Reihenfolge tippen. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";

/** Fest gemischt, damit die Aufgabe für alle gleich ist. */
const MISCHUNG = [4, 1, 6, 0, 3, 5, 2];

const OHR = {
  id: "hoerweg", mischung: MISCHUNG, titel: "Bring die Stationen in die richtige Reihenfolge",
  geschafft: "Weg des Schalls richtig geordnet", offen: "Weg des Schalls noch nicht richtig geordnet",
  richtig: "Richtig: Diesen Weg nimmt der Schall.", falsch: "Noch nicht. Überlege: Was bewegt sich zuerst, was zuletzt?",
};

export function Reihenfolge({ namen, texte = OHR }: {
  namen: string[];
  /** Für andere Wege als den des Schalls; `mischung` hat so viele Einträge wie `namen`. */
  texte?: typeof OHR;
}) {
  const melden = useSimMelden();
  const [getippt, setGetippt] = useState<number[]>([]);
  const voll = getippt.length === namen.length;
  const richtig = voll && getippt.every((n, i) => n === i);

  const tippe = (n: number) => {
    const neu = [...getippt, n];
    setGetippt(neu);
    if (neu.length < namen.length) return;
    const ok = neu.every((x, i) => x === i);
    melden.geloest(texte.id, ok, ok ? texte.geschafft : texte.offen);
  };

  return (
    <section aria-label="Reihenfolge" className="card p-3 flex flex-col gap-2">
      <h3 className="font-black">{texte.titel}</h3>
      <div className="flex flex-wrap gap-2">
        {texte.mischung.map(n => {
          const stelle = getippt.indexOf(n);
          return (
            <button key={n} type="button" disabled={stelle >= 0} onClick={() => tippe(n)}
              className={`chip min-h-10 ${stelle >= 0 ? "chip-on" : ""}`}>
              {stelle >= 0 ? `${stelle + 1}. ` : ""}{namen[n]}
            </button>
          );
        })}
      </div>
      {voll && (
        <p role="status" className={`text-sm font-bold ${richtig ? "text-ok" : "text-warn"}`}>
          {richtig ? texte.richtig : texte.falsch}
        </p>
      )}
      {getippt.length > 0 && !richtig && (
        <button type="button" className="btn-secondary min-h-10 self-start" onClick={() => setGetippt([])}>Neu anfangen</button>
      )}
    </section>
  );
}
