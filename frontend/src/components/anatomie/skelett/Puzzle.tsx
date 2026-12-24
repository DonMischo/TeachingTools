"use client";
/** Blatt »Skelett zusammensetzen«: Bausatz und Stufe wählen, Bilder laden, spielen. */
import { useEffect, useMemo, useState } from "react";
import { baue, type Puzzle as Daten } from "@/lib/anatomie/puzzle/brett";
import { KITS, type Kit, type KitId } from "@/lib/anatomie/puzzle/kits";
import { ladePuzzle } from "@/lib/anatomie/puzzle/laden";
import { Chips } from "../auge/bedienung";
import { useEinstellungen } from "../Einstellungen";
import { Laden } from "../Laden";
import { Spiel } from "./puzzle/Spiel";

const STUFEN = [["umriss", "Mit Umriss"], ["schwer", "Schwer"]] as const;

function Bausatz({ kit, schwer, weiter }: { kit: Kit; schwer: boolean; weiter?: () => void }) {
  const [daten, setDaten] = useState<Daten | "fehler" | null>(null);
  const [versuch, setVersuch] = useState(0);
  useEffect(() => {
    let aktuell = true;
    ladePuzzle(kit.ansicht).then(
      ([brett, bilder]) => { if (aktuell) setDaten(baue(kit, brett, bilder)); },
      () => { if (aktuell) setDaten("fehler"); },
    );
    return () => { aktuell = false; };
  }, [kit, versuch]);
  if (daten && daten !== "fehler") return <Spiel kit={kit} puzzle={daten} schwer={schwer} weiter={weiter} />;
  return <Laden fehler={daten === "fehler"} nochmal={() => { setDaten(null); setVersuch(v => v + 1); }} />;
}

export default function Puzzle() {
  const { klasse } = useEinstellungen();
  const [gewaehlt, setKit] = useState<KitId | null>(null);
  const [stufe, setStufe] = useState<(typeof STUFEN)[number][0]>("umriss");
  const id = gewaehlt ?? (klasse === 6 ? "gross" : "knochen");
  const nr = KITS.findIndex(k => k.id === id);
  const kits = useMemo(() => KITS.map(k => [k.id, k.titel] as const), []);
  const naechster = KITS[nr + 1];
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Bausatz"><Chips wahl={kits} gewaehlt={id} setze={setKit} /></div>
      <div role="group" aria-label="Stufe"><Chips wahl={STUFEN} gewaehlt={stufe} setze={setStufe} /></div>
      <Bausatz key={`${klasse}-${id}-${stufe}`} kit={KITS[nr]} schwer={stufe === "schwer"}
        weiter={naechster && (() => setKit(naechster.id))} />
    </div>
  );
}
