"use client";
/**
 * Reise mit dem Teleportstein, aufgebaut wie ein Wegpunkt-Menü: oben ein Reiter je Stufe (I–V), darunter die Steine dieser Stufe
 * in der Reihenfolge der Gebiete. Berührte Steine leuchten und lassen sich anklicken, der eigene steht blass mit »Du bist hier«
 * dabei, unberührte sind gestrichelt und grau.
 */
import { useState } from "react";
import { REGIONEN, t, type Sprache } from "@/lib/bestiarium/daten";
import { gebietStufe, stufeNr, type StufeNr } from "@/lib/bestiarium/stufen";
import { ortName, STADT } from "@/lib/bestiarium/welt";

const ROEMISCH = ["I", "II", "III", "IV", "V"];

/** Wie viele Wesen einer Region schon gefangen sind (hat) von allen, die dort leben (alle) */
export type Fang = { hat: number; alle: number };

export function SteinReise({ ziele, sprache, onReise, fang }: {
  ziele: { ort: string; aktiv: boolean; hier: boolean }[];
  fang?: Record<string, Fang>;
  sprache: Sprache;
  onReise(ort: string): void;
}) {
  const de = sprache === "de";
  const mitStufe = ziele.map((z, i) => ({ ...z, i, stufe: gebietStufe(z.ort), name: t(z.ort === STADT ? ortName(STADT) : REGIONEN[z.ort]?.name, sprache) }))
    .sort((a, b) => a.stufe - b.stufe || a.i - b.i);
  const stufen = [...new Set(mitStufe.map(z => z.stufe))] as StufeNr[];
  const [reiter, setReiter] = useState<StufeNr>(() => mitStufe.find(z => z.hier)?.stufe ?? stufen[0] ?? 1);
  const liste = mitStufe.filter(z => z.stufe === reiter);
  const zaehler = (ort: string) => {
    const f = fang?.[ort];
    if (!f || !f.alle) return null;
    return <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs tabular-nums ${f.hat >= f.alle ? "border-ok text-ok" : "border-line text-muted"}`} title={de ? "Gefangene Wesen dieser Region" : "Creatures caught in this region"}>🃏 {f.hat}/{f.alle}</span>;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface" role="tablist" aria-label={de ? "Stufen" : "Levels"}>
        {stufen.map(nr => {
          const an = nr === reiter;
          const offen = mitStufe.filter(z => z.stufe === nr && z.aktiv).length, alle = mitStufe.filter(z => z.stufe === nr).length;
          return (
            <button key={nr} type="button" role="tab" aria-selected={an} onClick={() => setReiter(nr)}
              title={t(stufeNr(nr).name, sprache)}
              className={`rounded-lg px-3 py-1 text-sm font-semibold ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
              {de ? "Stufe" : "Level"} {ROEMISCH[nr - 1]}
              <span className={`ml-1.5 text-[11px] font-normal ${an ? "" : "opacity-70"}`}>{offen}/{alle}</span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted -mt-1">{t(stufeNr(reiter).name, sprache)}</p>
      <ul className="flex flex-col gap-1.5" role="tabpanel">
        {liste.map(z => {
          if (z.hier) return (
            <li key={z.ort} className="flex items-center gap-3 rounded-lg border border-line-active bg-surface px-2 py-1.5 opacity-60" aria-current="location">
              <span aria-hidden className="grid size-8 place-items-center rounded-md border-2 border-accent text-accent">✦</span>
              <span className="flex-1 font-semibold text-fg">{z.name}</span>
              {zaehler(z.ort)}
              <span className="text-xs italic text-muted">{de ? "Du bist hier" : "You are here"}</span>
            </li>
          );
          if (!z.aktiv) return (
            <li key={z.ort} className="flex items-center gap-3 rounded-lg border border-dashed border-line px-2 py-1.5 opacity-45" aria-disabled>
              <span aria-hidden className="grid size-8 place-items-center rounded-md border border-dashed border-line text-muted">·</span>
              <span className="flex-1 text-muted">{z.name}</span>
              {zaehler(z.ort)}
              <span aria-hidden className="text-xs">🔒</span>
            </li>
          );
          return (
            <li key={z.ort}>
              <button type="button" onClick={() => onReise(z.ort)}
                className="group flex w-full items-center gap-3 rounded-lg border border-line bg-surface px-2 py-1.5 text-left hover:border-line-active hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-accent">
                <span aria-hidden className="grid size-8 place-items-center rounded-md bg-accent text-accent-fg shadow-sm group-hover:scale-105 transition-transform">✦</span>
                <span className="flex-1 font-semibold text-fg">{z.name}</span>
                {zaehler(z.ort)}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
