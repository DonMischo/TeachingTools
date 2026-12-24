"use client";
/**
 * Blatt zum Abtragen (Muskeln, Organe, Adern, Nerven): Region und Blickrichtung wählen, Schicht für Schicht
 * abnehmen oder mit der Röntgenlinse darunter schauen, antippen oder in der Liste suchen.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { nummern } from "@/lib/anatomie/bild";
import { ansichtVon, type Ansicht, type Sammlung } from "@/lib/anatomie/sammlung";
import { teil } from "@/lib/anatomie/teile";
import type { Klasse, TeilImBild } from "@/lib/anatomie/typen";
import { Chips } from "./Chips";
import { useAngesehen, useEinstellungen } from "./Einstellungen";
import { Laden } from "./Laden";
import { PixelAnsicht } from "./PixelAnsicht";
import { TeileListe } from "./TeileListe";
import { TeilKarte } from "./TeilKarte";
import { useAnsichten } from "./useAnsichten";

/** Ab so vielen Bildpunkten findet man ein Teil auch am ganzen Körper. */
const GUT_ZU_SEHEN = 60;
/** Am ganzen Körper stehen nur größere Teile, sonst verdecken die Namen das Bild. */
const UEBERBLICK: { klasse: Klasse; ab: number } = { klasse: 8, ab: 40 };

export function SchichtenBlatt({ sammlung, abnehmen, was, mehrzahl, laden, ueberblick: istUeberblick, bildtext, liste, nachRegion }: {
  sammlung: Sammlung;
  /** Beschriftung des Reglers: »Muskeln abnehmen« */
  abnehmen: string;
  /** Ein Teil im Satz »antippen kannst du trotzdem …«: »jeden Muskel« */
  was: string;
  /** »Kleine … sind nur in den Nahansichten beschriftet.« */
  mehrzahl: string;
  laden: string;
  /** Ansichten des ganzen Körpers: weniger Namen */
  ueberblick: (ansicht: Ansicht) => boolean;
  /** Steht nach dem Hinweis der Ansicht unter dem Bild (Farben, Nachgebautes, Quelle). */
  bildtext: ReactNode;
  /** Steht über der Liste der Teile. */
  liste: ReactNode;
  nachRegion?: boolean;
}) {
  const { gruppen, gruppeVon, zielVon, wo, knochenZuletzt } = sammlung;
  const { namen, klasse } = useEinstellungen();
  const angesehen = useAngesehen();
  const [ansicht, setAnsicht] = useState(gruppen[0].ansichten[0]);
  /** Kennung der Schicht; leer = außen. */
  const [schicht, setSchicht] = useState("");
  const [beschriftet, setBeschriftet] = useState(true);
  const [gross, setGross] = useState(false);
  const [linse, setLinse] = useState(false);
  const [radius, setRadius] = useState(36);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const buehne = useRef<HTMLDivElement>(null);
  const zumBild = useRef(false);
  const gruppe = gruppeVon(ansicht.id);
  const ueberblick = istUeberblick(ansicht);
  const lade = useCallback((a: Ansicht) => sammlung.lade(a.id), [sammlung]);
  const { schichten, fehler, nochmal } = useAnsichten(useMemo(() => [ansicht], [ansicht]), lade);
  const zahl = schichten?.length ?? ansicht.stufen?.length ?? 2;
  const ebene = Math.max(0, schichten?.findIndex(s => s.id === schicht) ?? 0);
  const unten = !!schichten && ebene === zahl - 1;
  const stufe = ansicht.stufen?.[ebene] ?? (knochenZuletzt && unten ? "nur Knochen" : `Schicht ${ebene + 1} von ${zahl}`);

  // Erst wenn das neue Bild steht: Solange es lädt, verschiebt der Browser die Seite wieder.
  useEffect(() => {
    if (!schichten || !zumBild.current) return;
    zumBild.current = false;
    buehne.current?.scrollIntoView({ block: "start" });
  }, [schichten, gewaehlt]);

  const ohneNamen = beschriftet && !!schichten
    && !schichten[ebene].bild.teile.some(t => teil(t.teil).klasse <= klasse && !schichten[ebene].ohne?.includes(t.teil));

  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };
  /** Unter der letzten Schicht liegt nichts: dort gibt es keine Linse. */
  const zeigeEbene = (i: number) => {
    if (!schichten) return;
    setSchicht(schichten[i].id);
    if (i === zahl - 1) setLinse(false);
  };
  /** Aus der Liste: Ist das Teil hier winzig oder verdeckt, geht es zu der Schicht oder Ansicht, die es zeigt. */
  const suche = (id: string) => {
    waehle({ teil: id });
    const ziel = zielVon(id);
    if (!ziel || !schichten) return;
    // Auf dem Handy steht die Liste weit unter dem Bild: dorthin zurück. Die Legende unter dem Bild zählt nicht dazu.
    const flaeche = buehne.current?.querySelector("canvas");
    zumBild.current = !!flaeche && flaeche.getBoundingClientRect().bottom < 100;
    const punkte = schichten.map(({ bild }) => {
      const nrs = new Set(nummern(bild, id));
      return bild.ids.reduce((n, nr) => n + (nrs.has(nr) ? 1 : 0), 0);
    });
    if (punkte[ebene] >= GUT_ZU_SEHEN) return;
    const meiste = Math.max(...punkte);
    if (meiste >= GUT_ZU_SEHEN) {
      zeigeEbene(punkte.indexOf(meiste));
      return;
    }
    setAnsicht(gruppeVon(ansichtVon(ziel)).ansichten.find(a => a.id === ansichtVon(ziel))!);
    setSchicht(ziel);
    setLinse(false);
  };
  const zeige = (a: Ansicht) => {
    if (a === ansicht) return;
    setAnsicht(a);
    setSchicht("");
    if (a.stufen?.length === 1) setLinse(false);
    if (gewaehlt && !wo[gewaehlt.teil]?.some(ort => ansichtVon(ort) === a.id)) setGewaehlt(null);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
      <div className="flex flex-col gap-3 min-w-0">
        <div role="group" aria-label="Bereich" className="flex flex-wrap items-center gap-2">
          <Chips werte={gruppen} wert={gruppe} onWahl={g => zeige(g.ansichten[0])} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {gruppe.ansichten.length > 1 && <Chips werte={gruppe.ansichten} wert={ansicht} onWahl={zeige} />}
          <button type="button" aria-pressed={beschriftet} className={`chip min-h-10 ${beschriftet ? "chip-on" : ""}`}
            onClick={() => setBeschriftet(!beschriftet)}>
            Beschriftung
          </button>
          <button type="button" aria-pressed={gross} className={`chip min-h-10 ${gross ? "chip-on" : ""}`} onClick={() => setGross(!gross)}>
            🔍 Größer
          </button>
          {zahl > 1 && (
            <button type="button" aria-pressed={linse} className={`chip min-h-10 ${linse ? "chip-on" : ""}`}
              onClick={() => { if (!linse && unten) zeigeEbene(0); setLinse(!linse); }}>
              🩻 Röntgenlinse
            </button>
          )}
          {linse && (
            <label className="flex items-center gap-2 text-sm text-muted">
              Größe der Linse
              <input type="range" className="h-10 accent-accent" min={16} max={70} value={radius} onChange={e => setRadius(Number(e.target.value))} />
            </label>
          )}
        </div>
        {zahl > 1 && (
          <div className="flex flex-col gap-1 max-w-md">
            <p className="text-sm text-muted">{abnehmen}{schichten && <>: <span className="font-bold text-fg">{stufe}</span></>}</p>
            <div className="flex items-center gap-2">
              <button type="button" className="chip min-h-10 disabled:opacity-50" disabled={ebene === 0} onClick={() => zeigeEbene(ebene - 1)}>
                Zurücklegen
              </button>
              <input type="range" className="h-10 flex-1 min-w-0 accent-accent" min={0} max={zahl - 1} step={1} value={ebene} disabled={!schichten}
                aria-label={abnehmen} aria-valuetext={stufe} onChange={e => zeigeEbene(Number(e.target.value))} />
              <button type="button" className="chip min-h-10 disabled:opacity-50" disabled={!schichten || unten} onClick={() => zeigeEbene(ebene + 1)}>
                Abnehmen
              </button>
            </div>
          </div>
        )}
        <div ref={buehne} className="scroll-mt-20">
          {schichten ? (
            <PixelAnsicht key={ansicht.id} ebenen={schichten} ebene={ebene} onEbene={zeigeEbene} namen={namen} passend={!gross}
              klasse={ueberblick && klasse > UEBERBLICK.klasse ? UEBERBLICK.klasse : klasse} ab={ueberblick ? UEBERBLICK.ab : 12}
              gewaehlt={gewaehlt} onWahl={waehle} linse={linse} linsenRadius={radius} beschriftet={beschriftet}
              druck={`${mehrzahl}, ${gruppe.name}: ${ansicht.name}${zahl > 1 ? `, ${stufe}` : ""}`}
              quelle={`${BILDQUELLE} Teile, die dem Modell fehlen, sind vereinfacht nachgebaut.`}
              hinweis={(
                <p className="text-xs text-muted">
                  {ueberblick && beschriftet && `Kleine ${mehrzahl} sind nur in den Nahansichten beschriftet. `}
                  {ohneNamen && `Für Klasse ${klasse} ist hier nichts beschriftet, antippen kannst du trotzdem ${was}. `}
                  {ansicht.hinweis} {bildtext}
                </p>
              )} />
          ) : <Laden fehler={fehler} nochmal={nochmal} text={laden} />}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <TeilKarte gewaehlt={gewaehlt} />
        <div className="card p-3 flex flex-col gap-2">
          <p className="text-sm text-muted">{liste}</p>
          <TeileListe nachRegion={nachRegion} teile={sammlung.teile} gewaehlt={gewaehlt?.teil ?? null} onWahl={suche} />
        </div>
      </div>
    </div>
  );
}

/** Quelle der gerenderten Bilder, wie die Lizenz sie verlangt. */
export const BILDQUELLE = "Pixelbild nach einem 3D-Modell: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.";
