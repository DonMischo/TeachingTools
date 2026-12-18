"use client";
/** Live: Die Klasse wählt Regelsätze (bis zu drei je Person), die besten werden das Klassenplakat. */
import { useEffect, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { RETTUNGEN } from "@/lib/hoellenpost/tricks";
import type { HoellenLive, Zustand } from "@/lib/hoellenpost/live";
import { Buehne } from "./bausteine";
import { Plakat, plakatDrucken } from "./Plakat";

export const MAX_STIMMEN = 3;

const regelText = (id: string) => RETTUNGEN.find(r => r.id === id)?.regel ?? id;
const regelName = (id: string) => { const r = RETTUNGEN.find(x => x.id === id); return r ? `${r.icon} ${r.name}` : id; };

function Abstimmen({ z, live }: { z: Zustand; live: HoellenLive }) {
  const g = z.regeln!;
  const leitung = z.rolle === "leitung";
  const [auswahl, setAuswahl] = useState<string[]>(g.meine);
  const meine = g.meine.join(",");
  useEffect(() => { setAuswahl(g.meine); }, [meine]); // eslint-disable-line react-hooks/exhaustive-deps

  const schalte = (id: string) => {
    const neu = auswahl.includes(id) ? auswahl.filter(x => x !== id) : auswahl.length >= MAX_STIMMEN ? auswahl : [...auswahl, id];
    if (neu === auswahl) return;
    setAuswahl(neu);
    live.regelstimme(neu);
  };

  return (
    <Buehne art="tor" label="Regeln abstimmen">
      <h2 className="text-xl font-black">📜 Welche Regeln sollen auf euer Plakat?</h2>
      {leitung ? (
        <div className="hoe-karte flex flex-col gap-2">
          <p aria-live="polite">{g.gestimmt} von {g.von} haben gewählt.</p>
          <ul className="flex flex-col gap-1">{g.optionen.map(id => <li key={id} className="text-sm">{regelName(id)}: {regelText(id)}</li>)}</ul>
          <div><button type="button" className="btn-primary" onClick={live.weiter}>Auszählen</button></div>
        </div>
      ) : (
        <div className="hoe-karte flex flex-col gap-2">
          <p className="text-sm">Wähle bis zu {MAX_STIMMEN} Regeln. Jetzt gewählt: {auswahl.length} von {MAX_STIMMEN}. Du kannst noch wechseln.</p>
          <ul className="flex flex-col gap-2">
            {g.optionen.map(id => {
              const an = auswahl.includes(id);
              return (
                <li key={id} className="rounded-lg border border-line p-2">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input type="checkbox" className="mt-1" checked={an} disabled={!an && auswahl.length >= MAX_STIMMEN}
                      onChange={() => schalte(id)} aria-label={`Regel wählen: ${regelText(id)}`} />
                    <span>{regelText(id)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Buehne>
  );
}

function PlakatAnsicht({ z, live }: { z: Zustand; live: HoellenLive }) {
  const melden = useSimMelden();
  const g = z.regeln!;
  const leitung = z.rolle === "leitung";
  const gewinner = (g.ergebnis ?? []).filter(e => e.n > 0);
  return (
    <>
      <Buehne art="tor" label="Klassenplakat">
        <h2 className="text-xl font-black">🏆 Unsere Chat-Regeln</h2>
        {gewinner.length === 0
          ? <p className="hoe-karte">Niemand hat eine Regel gewählt. Stimmt noch einmal ab.</p>
          : (
            <ol className="hoe-karte flex flex-col gap-2" aria-label="Die besten Regeln">
              {gewinner.map(e => <li key={e.id}><b>{e.n} {e.n === 1 ? "Stimme" : "Stimmen"}:</b> {regelText(e.id)}</li>)}
            </ol>
          )}
        {leitung ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" disabled={gewinner.length === 0}
              onClick={() => plakatDrucken(() => melden.erkundet("Regel-Plakat gedruckt", "plakat"))}>🖨️ Als Plakat drucken</button>
            <button type="button" className="btn-secondary bg-surface" onClick={live.neu}>Neues Spiel</button>
          </div>
        ) : <p className="hoe-leise">Das ist euer Plakat. Die Lehrkraft druckt es für die Klasse aus.</p>}
      </Buehne>
      <Plakat regeln={gewinner.map(e => regelText(e.id))} />
    </>
  );
}

export function LiveRegeln({ z, live }: { z: Zustand; live: HoellenLive }) {
  if (!z.regeln) return null;
  return z.phase === "plakat" ? <PlakatAnsicht z={z} live={live} /> : <Abstimmen z={z} live={live} />;
}
