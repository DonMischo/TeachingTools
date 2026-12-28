"use client";
/**
 * Blatt »Finsternisse«: die Regie. Statt einer fertigen Finsternis stellt man
 * Mond, Mondbahn und Abstand selbst — und merkt, warum es so selten klappt.
 */
import { useState } from "react";
import { MOND_FERN, MOND_NAH, REGIE_START, regieBild, type Regie } from "@/lib/sonnensystem/finsternis";
import { FINSTERNIS_AUFGABEN, FINSTERNIS_FRAGEN } from "@/lib/sonnensystem/himmelsaufgaben";
import { rund } from "@/lib/sonnensystem/himmel";
import { Schalter } from "../Bedienung";
import { Finsternisblick } from "./Finsternisblick";
import { Jahresband } from "./Jahresband";
import { KeinWebgl, type HimmelsProps } from "./Mond";
import { Aufgaben, Kasten, Regler } from "./Teile";
import { baueFinsternisBuehne } from "./finsternisszene";
import { useBuehne } from "./useBuehne";

export default function Finsternisse({ geloest, onGeloest }: HimmelsProps) {
  const [regie, setRegie] = useState<Regie>(REGIE_START);
  const [schatten, setSchatten] = useState(true);
  const [ebenen, setEbenen] = useState(true);
  const setze = (teil: Partial<Regie>) => setRegie(r => ({ ...r, ...teil }));
  const bild = regieBild(regie);
  const { ref, fehlt } = useBuehne(baueFinsternisBuehne, { regie, schatten, ebenen, onMond: (mond: number) => setze({ mond }) });
  const km = Math.round((MOND_NAH + regie.fern * (MOND_FERN - MOND_NAH)) / 100) * 100;

  return (
    <div className="h-full overflow-y-auto overscroll-contain p-3 text-slate-100 flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
        <div className="flex flex-col gap-3 min-w-0">
          <div className="relative">
            <p className="mb-1.5 text-[11px] text-slate-300 pointer-events-none sm:absolute sm:left-2 sm:top-2 sm:z-10 sm:mb-0 sm:max-w-[70%]">
              Du führst Regie: Schieb den Mond, dreh seine Bahn. Kugeln und Schatten sind maßstäblich, nur der Abstand ist fünffach verkürzt. Deshalb wirkt die Bahn steiler als 5°.
            </p>
            <div ref={ref} className="relative h-80 sm:h-[min(54dvh,540px)] sm:min-h-72 rounded-2xl overflow-hidden border border-white/10 bg-black" role="img"
              aria-label={`Erde, Mond und ihre Schatten. Der Mond steht ${bild.hoehe >= 0 ? "über" : "unter"} der Ebene der Erdbahn.`}>
              {fehlt && <KeinWebgl />}
              <div className="absolute right-2 bottom-2 z-10 flex flex-wrap gap-1 justify-end">
                <Schalter an={schatten} onClick={() => setSchatten(x => !x)}>Schatten</Schalter>
                <Schalter an={ebenen} onClick={() => setEbenen(x => !x)}>Ebenen</Schalter>
              </div>
            </div>
          </div>
          <Kasten titel="Regiepult">
            <div className="flex flex-wrap gap-1.5 mb-2">
              <Schalter an={regie.mond === 0} onClick={() => setze({ mond: 0 })}>🌑 Mond vor die Sonne (Neumond)</Schalter>
              <Schalter an={regie.mond === 180} onClick={() => setze({ mond: 180 })}>🌕 Mond hinter die Erde (Vollmond)</Schalter>
            </div>
            <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
              <Regler name="Mond auf seiner Bahn" kennung="regie-mond" min={0} max={359} wert={Math.round(regie.mond) % 360} anzeige={`${Math.round(regie.mond) % 360}°`} onWert={mond => setze({ mond })} />
              <Regler
                name="Knotenlinie drehen (in echt: knapp ein Jahr je Runde)" kennung="regie-knoten" min={0} max={359} wert={Math.round(regie.knoten)}
                anzeige={`${Math.round(regie.knoten)}°`} onWert={w => setze({ knoten: rund(w) })}
              />
              <Regler name="Kippung der Mondbahn (in echt 5,1°)" kennung="regie-kippung" min={0} max={8} schritt={0.1} wert={regie.neigung} anzeige={`${regie.neigung.toLocaleString("de-DE")}°`} onWert={neigung => setze({ neigung })} />
              <Regler name="Abstand des Mondes" kennung="regie-abstand" min={0} max={1} schritt={0.05} wert={regie.fern} anzeige={`${km.toLocaleString("de-DE")} km`} onWert={fern => setze({ fern })} />
            </div>
          </Kasten>
        </div>
        <div className="flex flex-col gap-3 min-w-0">
          <Finsternisblick regie={regie} />
          <Aufgaben stellen={FINSTERNIS_AUFGABEN} fragen={FINSTERNIS_FRAGEN} zustand={regie} geloest={geloest} onGeloest={onGeloest} />
        </div>
      </div>
      <Jahresband />
    </div>
  );
}
