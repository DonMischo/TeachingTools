"use client";
/** Blatt »Das blinde Becken«: allein oder mit der Klasse. Die Regeln stehen in lib/saeuren/becken.ts. */
import { useState } from "react";
import { useLiveZugang } from "@/hooks/useLiveZugang";
import { useSimMelden } from "@/hooks/useSimStand";
import { FENSTER, punkte, sterne, type Fall } from "@/lib/saeuren/becken";
import { useKlassenbecken } from "@/lib/saeuren/klassenbecken";
import type { BlattProps } from "@/lib/saeuren/sitzung";
import { Karten } from "./becken/Karten";
import { Klasse } from "./becken/Klasse";
import { Spiel } from "./becken/Spiel";
import { Tank } from "./becken/Tank";

const beste = (p: number | undefined) => (p === undefined
  ? <span className="text-xs text-muted">Noch nicht geschafft</span>
  : <span className="text-xs">Bestwert: {p} Punkte <span className="text-accent">{"★".repeat(sterne(p))}</span></span>);

export default function Becken({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [fall, setFall] = useState<Fall | null>(null);
  const [lauf, setLauf] = useState(0);
  const [gewaehlt, setGewaehlt] = useState<"allein" | "klasse" | null>(null);
  const zugang = useLiveZugang("saeuren");
  const live = useKlassenbecken(zugang, (f, a) => {
    const p = punkte({ blicke: 0, dosen: a.dosen.length, fehlversuche: a.fehl }, f.frei);
    melden.gespielt("becken", p, `${f.titel} mit der Klasse: ${p} Punkte mit ${a.dosen.length} Zugaben`);
  });
  // Ohne eigene Wahl folgt das Blatt der Klasse: Läuft dort ein Becken, ist man gleich dabei.
  const modus = gewaehlt ?? (live.zustand?.fall && !fall ? "klasse" : "allein");

  const umschalter = (
    <div role="group" aria-label="Spielweise" className="flex flex-wrap items-center gap-1.5">
      {([["allein", "🧍 Allein"], ["klasse", "👥 Mit der Klasse"]] as const).map(([id, name]) => (
        <button key={id} type="button" aria-pressed={modus === id} onClick={() => setGewaehlt(id)} className={`chip ${modus === id ? "chip-on" : ""}`}>{name}</button>
      ))}
      {modus === "allein" && live.zustand?.fall && <span className="text-sm text-accent">Eure Klasse spielt gerade.</span>}
    </div>
  );

  if (modus === "klasse") return <div className="flex flex-col gap-4">{umschalter}<Klasse live={live} zugang={!!zugang} /></div>;
  if (fall) return <Spiel key={`${fall.id}-${lauf}`} fall={fall} aendere={aendere} nochmal={() => setLauf(lauf + 1)} anderes={() => setFall(null)} />;

  return (
    <div className="flex flex-col gap-4">
      {umschalter}
      <div className="grid gap-4 lg:grid-cols-2 items-center">
        <p className="text-sm">
          Ein abgedecktes Becken mit 1000 Litern muss neutral werden, bevor der Schieber zum Fluss aufgeht: pH {FENSTER[0].toLocaleString("de-DE")} bis {FENSTER[1]}.
          Den pH-Wert siehst du nie. Du hast nur ein kleines Guckloch, in dem ein Tropfen Indikator seine Farbe zeigt.
          Wenige Blicke und wenige Zugaben geben die meisten Punkte.
        </p>
        <Tank dosen={[]} deckel offenPH={null} letzteDosis={null} />
      </div>
      <Karten onWahl={setFall} unten={key => beste(fortschritt.becken[key])} />
    </div>
  );
}
