"use client";
/** Blatt »Aufbau« zum Ohr: vier Bilder vom ganzen Ohr bis zur Hörbahn, mit Beschriftung, Liste und Karte. */
import { useMemo, useState } from "react";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { PixelAnsicht } from "@/components/anatomie/PixelAnsicht";
import { TeileListe } from "@/components/anatomie/TeileListe";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { TEILE } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";
import { zeichneCorti, zeichneGehirn, zeichneMittelohr, zeichneOhr } from "./bilder";
import { gemerkt } from "./buehne";

const GROESSEN = "Rechtes Ohr von vorn gesehen. Mittelohr und Innenohr sind größer gezeichnet, als sie im Verhältnis sind.";
export const BILDER = [
  {
    id: "ohr", name: "Ganzes Ohr", zeichne: zeichneOhr,
    hinweis: `${GROESSEN} Die Bogengänge gehören zum Gleichgewichtsorgan und haben mit dem Hören nichts zu tun.`,
  },
  { id: "mittelohr", name: "Mittelohr", zeichne: () => zeichneMittelohr({ auslenkung: 0, knoechel: true }), hinweis: GROESSEN },
  { id: "corti", name: "In der Schnecke", zeichne: () => zeichneCorti({ auslenkung: 0, haare: "gesund", kanaele: false }), hinweis: "Querschnitt durch eine Windung der Schnecke, stark vergrößert." },
  { id: "gehirn", name: "Hörbahn", zeichne: zeichneGehirn, hinweis: "Von vorn gesehen: Die rechte Körperseite liegt links im Bild." },
];

export default function Aufbau() {
  const { namen, klasse } = useEinstellungen();
  const angesehen = useAngesehen();
  const [wahl, setWahl] = useState(BILDER[0]);
  const [beschriftet, setBeschriftet] = useState(true);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const ebenen = useMemo(() => [{ id: wahl.id, name: wahl.name, bild: gemerkt(`aufbau-${wahl.id}`, wahl.zeichne) }], [wahl]);
  const teile = useMemo(() => {
    const da = new Set(ebenen[0].bild.teile.map(t => t.teil));
    return TEILE.filter(t => da.has(t.id));
  }, [ebenen]);

  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
      <div className="flex flex-col gap-3 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {BILDER.map(b => (
            <button key={b.id} type="button" onClick={() => { setWahl(b); setGewaehlt(null); }} aria-pressed={wahl === b}
              className={`chip min-h-10 ${wahl === b ? "chip-on" : ""}`}>
              {b.name}
            </button>
          ))}
          <button type="button" aria-pressed={beschriftet} className={`chip min-h-10 ${beschriftet ? "chip-on" : ""}`}
            onClick={() => setBeschriftet(!beschriftet)}>
            Beschriftung
          </button>
        </div>
        <PixelAnsicht key={wahl.id} ebenen={ebenen} ebene={0} namen={namen} klasse={klasse}
          gewaehlt={gewaehlt} onWahl={waehle} linse={false} beschriftet={beschriftet} druck={`Ohr: ${wahl.name}`}
          hinweis={<p className="text-xs text-muted">{wahl.hinweis}</p>} />
      </div>
      <div className="flex flex-col gap-3">
        <TeilKarte gewaehlt={gewaehlt} />
        <div className="card p-3">
          <TeileListe teile={teile} gewaehlt={gewaehlt?.teil ?? null} onWahl={id => waehle({ teil: id })} />
        </div>
      </div>
    </div>
  );
}
