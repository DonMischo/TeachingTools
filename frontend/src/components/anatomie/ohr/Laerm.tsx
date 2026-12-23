"use client";
/** Blatt »Lärm«: wie lange ein Pegel in Ordnung ist, was mit den Haarzellen passiert und wie das klingt. */
import { useState } from "react";
import { Blatt, Chips, Werte } from "@/components/anatomie/auge/bedienung";
import { erlaubteZeit, ort, schaden, zeitText } from "@/lib/anatomie/ohr/hoeren";
import { useKlang } from "@/lib/anatomie/ohr/klang";
import type { PixelBild } from "@/lib/anatomie/typen";
import { xAusOrt, zeichneAusgerollt, zeichneCorti } from "./bilder";
import { Buehne, gemerkt } from "./buehne";

const PEGEL = [
  ["gespraech", "Gespräch", 60],
  ["kopfhoerer", "Kopfhörer laut", 95],
  ["blaeser", "Laubbläser", 100],
  ["konzert", "Konzert", 105],
  ["knall", "Böller ganz nah", 150],
] as const;
const DAUERN = [["5", "5 Minuten"], ["30", "30 Minuten"], ["120", "2 Stunden"], ["480", "8 Stunden"]] as const;
/** Lärmschäden beginnen meist um 4 kHz. */
const LUECKE_HZ = 4000;
const INNEN = new Set(["lamina-basilaris", "scala-vestibuli", "scala-tympani"]);

/** Die ausgerollte Schnecke mit dunkler Lücke an der Stelle für 4 kHz. */
function mitLuecke(staerke: number): PixelBild {
  const bild = gemerkt("ausgerollt-still", () => zeichneAusgerollt({ welle: new Float32Array(2) }));
  if (!staerke) return bild;
  const farben = bild.farben.slice(), mitte = xAusOrt(ort(LUECKE_HZ)), halb = 6 + 30 * staerke;
  for (let i = 0; i < bild.ids.length; i++) {
    const d = Math.abs((i % bild.breite) - mitte);
    // Dunkel wird nur das Innere, nicht der Knochen.
    if (d > halb || !INNEN.has(bild.teile[bild.ids[i] - 1]?.teil)) continue;
    const rest = d > halb - 4 ? 0.55 : 0.25;
    for (let k = 0; k < 3; k++) farben[i * 4 + k] *= rest;
  }
  return { ...bild, farben };
}

export default function Laerm() {
  const klang = useKlang();
  const [wahl, setWahl] = useState<(typeof PEGEL)[number][0]>("kopfhoerer");
  const [dauer, setDauer] = useState<(typeof DAUERN)[number][0]>("30");
  const db = PEGEL.find(p => p[0] === wahl)![2];
  const knall = wahl === "knall";
  // Ein Knall braucht keine Dauer: Er kann sofort schaden.
  const s = knall ? 0.5 : schaden(db, Number(dauer));
  const haare = s > 0 ? "geschaedigt" : "gesund";

  return (
    <Blatt bild={<>
      <p className="text-sm font-bold">Haarzellen: {s > 0 ? "geschädigt" : "gesund"}</p>
      <Buehne bild={gemerkt(`corti-${haare}`, () => zeichneCorti({ auslenkung: 0, haare, kanaele: false }))}
        name={s > 0 ? "Geschädigte Haarzellen" : "Gesunde Haarzellen"} />
      <p className="text-xs text-muted">Vereinfachtes Modell: Wie schnell Schäden entstehen, ist von Mensch zu Mensch verschieden.</p>
    </>}>
      <p className="text-sm font-bold">Wie laut?</p>
      <Chips wahl={PEGEL.map(p => [p[0], `${p[1]} (${p[2]} dB, typisch)`] as const)} gewaehlt={wahl} setze={setWahl} />
      {!knall && (
        <>
          <p className="text-sm font-bold">Wie lange?</p>
          <Chips wahl={DAUERN} gewaehlt={dauer} setze={setDauer} />
        </>
      )}
      <Werte werte={[
        ["Pegel", `${db} dB`],
        ["In Ordnung pro Tag", knall ? "gar nicht" : db < 80 ? "ohne Grenze" : zeitText(erlaubteZeit(db))],
      ]} />
      <p role="status" className={`text-sm font-bold ${s > 0 ? "text-bad" : "text-ok"}`}>
        {knall ? "Ein einziger Knall kann reichen, um Haarzellen dauerhaft zu schädigen."
          : s > 0 ? "Das ist zu lange. Die Haarzellen werden überlastet." : "Das hält das Ohr aus."}
      </p>
      <p className="text-xs text-muted">Faustregel aus dem Arbeitsschutz: 85 dB acht Stunden lang. Je 3 dB mehr halbiert sich die Zeit.</p>

      <p className="text-sm font-bold">Ausgerollte Schnecke{s > 0 ? " mit Lücke" : ""}</p>
      <Buehne bild={mitLuecke(s)} name={s > 0 ? "Schnecke mit dunkler Lücke bei 4 kHz" : "Schnecke ohne Lücke"} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary min-h-10" onClick={() => klang.stueck(null)}>▶ So klang es vorher</button>
        <button type="button" className="btn-secondary min-h-10" disabled={!s} onClick={() => klang.stueck(LUECKE_HZ)}>▶ So klingt es mit der Lücke</button>
      </div>
      <p className="text-xs text-muted">Das ist kein Hörtest: Lautsprecher und Kopfhörer klingen verschieden.</p>
      <p className="text-sm">Abgestorbene Haarzellen wachsen beim Menschen nicht nach. Das schützt: Abstand zur Quelle, Pausen, Gehörschutz und leiser drehen.</p>
    </Blatt>
  );
}
