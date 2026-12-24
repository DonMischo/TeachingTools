"use client";
/** Blatt »Skelett«: Körperregion und Blickrichtung wählen, Knochen antippen oder in der Liste aller 206 suchen. */
import { useEffect, useMemo, useRef, useState } from "react";
import { nummern } from "@/lib/anatomie/bild";
import { KNOCHEN, KNORPEL } from "@/lib/anatomie/knochen";
import { GRUPPEN, gruppeVon, wo } from "@/lib/anatomie/skelett/ansichten";
import { teil } from "@/lib/anatomie/teile";
import type { Klasse, TeilImBild } from "@/lib/anatomie/typen";
import { ZAEHNE } from "@/lib/anatomie/zaehne";
import { useAngesehen, useEinstellungen } from "../Einstellungen";
import { PixelAnsicht } from "../PixelAnsicht";
import { TeileListe } from "../TeileListe";
import { TeilKarte } from "../TeilKarte";
import { Laden } from "./Laden";
import { useAnsichten } from "./useAnsichten";

const TEILE = [...KNOCHEN, ...KNORPEL, ...ZAEHNE];
/** Ab so vielen Bildpunkten findet man ein Teil auch im ganzen Skelett. */
const GUT_ZU_SEHEN = 60;
/** Am ganzen Skelett stehen nur größere Knochen, sonst verdecken über 100 Namen das Bild. */
const UEBERBLICK: { klasse: Klasse; ab: number } = { klasse: 8, ab: 40 };

export default function Aufbau() {
  const { namen, klasse } = useEinstellungen();
  const angesehen = useAngesehen();
  const [ansicht, setAnsicht] = useState(GRUPPEN[0].ansichten[0]);
  const [beschriftet, setBeschriftet] = useState(true);
  const [gross, setGross] = useState(false);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const buehne = useRef<HTMLDivElement>(null);
  const zumBild = useRef(false);
  const gruppe = gruppeVon(ansicht.id);
  const ueberblick = gruppe === GRUPPEN[0];
  const { schichten, fehler, nochmal } = useAnsichten(useMemo(() => [ansicht], [ansicht]));

  // Erst wenn das neue Bild steht: Solange es lädt, verschiebt der Browser die Seite wieder.
  useEffect(() => {
    if (!schichten || !zumBild.current) return;
    zumBild.current = false;
    buehne.current?.scrollIntoView({ block: "start" });
  }, [schichten, gewaehlt]);

  const ohneNamen = beschriftet && !!schichten && !schichten[0].bild.teile.some(t => teil(t.teil).klasse <= klasse);

  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };
  /** Aus der Liste: Ist der Knochen im Bild winzig oder gar nicht da, geht es zur Ansicht, in der er am größten ist. */
  const suche = (id: string) => {
    waehle({ teil: id });
    const ziel = wo[id]?.[0];
    if (!ziel || !schichten) return;
    // Auf dem Handy steht die Liste weit unter dem Bild: dorthin zurück. Die Legende unter dem Bild zählt nicht dazu.
    const flaeche = buehne.current?.querySelector("canvas");
    zumBild.current = !!flaeche && flaeche.getBoundingClientRect().bottom < 100;
    const { bild } = schichten[0];
    const nrs = new Set(nummern(bild, id));
    if (bild.ids.reduce((n, nr) => n + (nrs.has(nr) ? 1 : 0), 0) < GUT_ZU_SEHEN) {
      setAnsicht(gruppeVon(ziel).ansichten.find(a => a.id === ziel)!);
    }
  };
  const zeige = (a: typeof ansicht) => {
    setAnsicht(a);
    if (gewaehlt && !wo[gewaehlt.teil]?.includes(a.id)) setGewaehlt(null);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
      <div className="flex flex-col gap-3 min-w-0">
        <div role="group" aria-label="Körperregion" className="flex flex-wrap items-center gap-2">
          {GRUPPEN.map(g => (
            <button key={g.id} type="button" onClick={() => zeige(g.ansichten[0])} aria-pressed={g === gruppe}
              className={`chip min-h-10 ${g === gruppe ? "chip-on" : ""}`}>
              {g.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {gruppe.ansichten.length > 1 && gruppe.ansichten.map(a => (
            <button key={a.id} type="button" onClick={() => zeige(a)} aria-pressed={a === ansicht}
              className={`chip min-h-10 ${a === ansicht ? "chip-on" : ""}`}>
              {a.name}
            </button>
          ))}
          <button type="button" aria-pressed={beschriftet} className={`chip min-h-10 ${beschriftet ? "chip-on" : ""}`}
            onClick={() => setBeschriftet(!beschriftet)}>
            Beschriftung
          </button>
          <button type="button" aria-pressed={gross} className={`chip min-h-10 ${gross ? "chip-on" : ""}`} onClick={() => setGross(!gross)}>
            🔍 Größer
          </button>
        </div>
        <div ref={buehne} className="scroll-mt-20">
          {schichten ? (
            <PixelAnsicht key={ansicht.id} ebenen={schichten} ebene={0} namen={namen} passend={!gross}
              klasse={ueberblick && klasse > UEBERBLICK.klasse ? UEBERBLICK.klasse : klasse} ab={ueberblick ? UEBERBLICK.ab : 12}
              gewaehlt={gewaehlt} onWahl={waehle} linse={false} beschriftet={beschriftet}
              hinweis={(
                <p className="text-xs text-muted">
                  {ueberblick && beschriftet && "Kleine Knochen sind nur in den Nahansichten beschriftet. "}
                  {ohneNamen && `Für Klasse ${klasse} ist hier nichts beschriftet, antippen kannst du trotzdem jeden Knochen. `}
                  {ansicht.hinweis}{gruppe.id === "schaedel" && " Die Zähne sind unter »Zähne« beschriftet."}<br />
                  Pixelbild nach einem 3D-Modell: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.
                </p>
              )} />
          ) : <Laden fehler={fehler} nochmal={nochmal} />}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <TeilKarte gewaehlt={gewaehlt} />
        {gewaehlt && !wo[gewaehlt.teil] && (
          <p className="text-sm text-muted px-1">Im Skelett ist dieser Knochen nicht zu sehen. Er liegt im Mittelohr: Reiter »👂 Ohr«, Blatt »Aufbau«.</p>
        )}
        <div className="card p-3 flex flex-col gap-2">
          <p className="text-sm text-muted">Alle 206 Knochen eines Erwachsenen, dazu die Zähne. Tippe einen Eintrag an, dann springt das Bild dorthin.</p>
          <TeileListe nachRegion teile={TEILE} gewaehlt={gewaehlt?.teil ?? null} onWahl={suche} />
        </div>
      </div>
    </div>
  );
}
