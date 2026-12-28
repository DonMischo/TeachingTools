"use client";
/** Fünf Flüssigkeiten von »am sauersten« bis »am basischsten« ordnen. */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { falschesPaar, fuenf, neueSaat, zahl } from "@/lib/saeuren/probe";
import { LABOR } from "../stil";
import { Skala } from "./Skala";

export function Einordnen() {
  const melden = useSimMelden();
  const [folge, setFolge] = useState(() => fuenf(neueSaat()));
  const [geprueft, setGeprueft] = useState(false);
  const [zieht, setZieht] = useState<number | null>(null);
  const falsch = geprueft ? falschesPaar(folge) : null;
  const tipp = falsch ? `${falsch[1].name} ist saurer als ${falsch[0].name}. ${falsch[1].warum}` : null;

  const setze = (von: number, nach: number) => {
    if (geprueft || nach < 0 || nach >= folge.length || von === nach) return;
    const neu = [...folge];
    neu.splice(nach, 0, ...neu.splice(von, 1));
    setFolge(neu);
  };
  const pruefe = () => {
    setGeprueft(true);
    const ok = !falschesPaar(folge);
    melden.geloest("einordnen", ok, `Geordnet: ${folge.map(a => a.name).join(", ")}`);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-fg">Ordne die fünf Flüssigkeiten: links die sauerste, rechts die basischste. Schiebe mit ◀ ▶ oder zieh sie.</p>
      <ol aria-label="Deine Reihenfolge" className="grid grid-cols-5 gap-1 rounded-xl p-2 sm:gap-3 sm:p-4" style={{ background: LABOR.wand }}>
        {folge.map((a, i) => (
          <li key={a.id} draggable={!geprueft} onDragStart={() => setZieht(i)} onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); if (zieht !== null) setze(zieht, i); setZieht(null); }}
            className="flex min-w-0 cursor-grab flex-col items-center gap-1 rounded-xl p-1 sm:p-2"
            style={{ background: LABOR.wandHell, border: `1px solid ${LABOR.linie}`, color: LABOR.schrift }}>
            <span aria-hidden className="grid size-11 place-items-center rounded-full text-2xl" style={{ background: a.farbe, boxShadow: `0 0 16px ${a.farbe}` }}>{a.icon}</span>
            <span className="name w-full grow hyphens-auto break-words text-center text-[11px] font-bold leading-tight sm:text-sm" lang="de">{a.name}</span>
            {geprueft && <span className="text-xs font-bold" style={{ color: LABOR.akzent }}>pH {zahl(a.pH)}</span>}
            <span className="flex w-full justify-center gap-0.5">
              {([[-1, "◀", "links"], [1, "▶", "rechts"]] as const).map(([d, zeichen, wohin]) => (
                <button key={d} type="button" onClick={() => setze(i, i + d)} aria-label={`${a.name} nach ${wohin}`}
                  aria-disabled={geprueft || i + d < 0 || i + d >= folge.length}
                  className="rounded-md px-1.5 py-1 text-xs aria-disabled:opacity-30 sm:px-3" style={{ border: `1px solid ${LABOR.linie}` }}>{zeichen}</button>
              ))}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        {!geprueft
          ? <button type="button" className="btn-primary" onClick={pruefe}>Prüfen</button>
          : <button type="button" className="btn-primary" onClick={() => { setFolge(fuenf(neueSaat())); setGeprueft(false); }}>Neue Runde</button>}
        {geprueft && <p role="status" className={`text-sm font-bold ${falsch ? "text-bad" : "text-ok"}`}>{falsch ? "Noch nicht richtig. Unten siehst du die echten Plätze." : "Richtig geordnet."}</p>}
      </div>
      <Tipp text={tipp} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {tipp}</p></Tipp>
      {geprueft && <Skala pins={folge} />}
    </div>
  );
}
