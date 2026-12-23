"use client";
/** Blatt »Aufbau« der Sim »Anatomie«: das Auge außen und im Schnitt, mit Linse, Beschriftung, Liste und Karte. */
import { useEffect, useMemo, useState } from "react";
import { zeichneAussen } from "@/lib/anatomie/auge/aussen";
import { zeichneSchnitt } from "@/lib/anatomie/auge/schnitt";
import { TEILE } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";
import { useAngesehen, useEinstellungen } from "../Einstellungen";
import { PixelAnsicht, type Schicht } from "../PixelAnsicht";
import { TeileListe } from "../TeileListe";
import { TeilKarte } from "../TeilKarte";

export default function Aufbau() {
  const { namen, klasse } = useEinstellungen();
  const angesehen = useAngesehen();
  const [ebenen, setEbenen] = useState<Schicht[] | null>(null);
  const [ebene, setEbene] = useState(1);
  const [linse, setLinse] = useState(false);
  const [radius, setRadius] = useState(36);
  const [beschriftet, setBeschriftet] = useState(true);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);

  // Gezeichnet wird erst im Browser.
  useEffect(() => setEbenen([
    { id: "aussen", name: "Außen: Augapfel und Muskeln", bild: zeichneAussen() },
    { id: "schnitt", name: "Schnitt: Blick hinein", bild: zeichneSchnitt() },
  ]), []);
  const teile = useMemo(() => {
    const da = new Set(ebenen?.flatMap(s => s.bild.teile.map(t => t.teil)));
    return TEILE.filter(t => da.has(t.id));
  }, [ebenen]);

  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };
  // Unter der innersten Schicht liegt nichts: dort gibt es keine Linse.
  const zeige = (i: number) => {
    setEbene(i);
    if (i > 0) setLinse(false);
  };

  if (!ebenen) return <p className="text-sm text-muted">Das Auge wird gezeichnet …</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
      <div className="flex flex-col gap-3 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {ebenen.map((s, i) => (
            <button key={s.id} type="button" onClick={() => zeige(i)} aria-pressed={ebene === i}
              className={`chip ${ebene === i ? "chip-on" : ""}`}>
              {s.name}
            </button>
          ))}
          <button type="button" aria-pressed={linse} className={`chip ${linse ? "chip-on" : ""}`}
            onClick={() => { if (!linse) setEbene(0); setLinse(!linse); }}>
            🔍 Röntgenlinse
          </button>
          <button type="button" aria-pressed={beschriftet} className={`chip ${beschriftet ? "chip-on" : ""}`}
            onClick={() => setBeschriftet(!beschriftet)}>
            Beschriftung
          </button>
          {linse && (
            <label className="flex items-center gap-2 text-sm text-muted">
              Größe der Linse
              <input type="range" className="h-10 accent-accent" min={16} max={70} value={radius} onChange={e => setRadius(Number(e.target.value))} />
            </label>
          )}
        </div>
        <PixelAnsicht ebenen={ebenen} ebene={ebene} onEbene={zeige} namen={namen} klasse={klasse}
          gewaehlt={gewaehlt} onWahl={waehle} linse={linse} linsenRadius={radius} beschriftet={beschriftet}
          hinweis={(
            <p className="text-xs text-muted">
              Vereinfacht wie im Schulbuch: Gelber Fleck und blinder Fleck liegen in Wirklichkeit nebeneinander, der blinde Fleck näher an der Nase. Ein Schnitt von oben nach unten trifft nicht beide. Hornhaut links, Sehnerv rechts: Dieses Auge schaut nach links.
            </p>
          )} />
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
