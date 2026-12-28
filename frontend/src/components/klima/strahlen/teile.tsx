"use client";
/** Bühne, Farbfeld und Ergebnisbalken, für beide Arten gleich. */
import type { Ref } from "react";
import { z } from "@/lib/bausteine/zahlen";
import { schicksal, STRAHLEN, type StoffId, type StrahlId } from "@/lib/klima/strahlen";
import type { Zaehl } from "./modell";

export const RAHMEN = "card grid items-start gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,520px)_minmax(0,1fr)]";

export function Buehne({ leinwand, name }: { leinwand: Ref<HTMLCanvasElement>; name: string }) {
  return (
    <div data-lexi="buehne" className="min-w-0 overflow-hidden rounded-xl">
      <canvas ref={leinwand} role="img" aria-label={name}
        className="block h-[420px] w-full sm:h-[540px] lg:h-[clamp(440px,calc(100dvh-270px),560px)]" />
    </div>
  );
}

export function Farbfeld({ farbe }: { farbe: string }) {
  return <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0"><circle cx="6" cy="6" r="6" fill={farbe} /></svg>;
}

const ARTEN = [["durch", "durch"], ["gestreut", "gestreut"], ["aufgenommen", "aufgenommen"]] as const;

/** Drei Balken aus den wirklich geschickten Teilchen; ab 20 auf Wunsch der gerechnete Anteil */
export function Ergebnis({ strahl, an, zaehl, rechne }: { strahl: StrahlId; an: readonly StoffId[]; zaehl?: Zaehl; rechne: boolean }) {
  const s = STRAHLEN.find(x => x.id === strahl)!;
  const n = zaehl ? zaehl.durch + zaehl.gestreut + zaehl.aufgenommen : 0;
  const soll = rechne && n >= 20 ? schicksal(strahl, an) : null;
  return (
    <div role="group" aria-label={`Ergebnis für ${s.kurz}`} className="flex flex-col gap-1 rounded-xl border border-line bg-surface px-3 py-2">
      <p className="flex items-center gap-2 text-sm font-bold"><Farbfeld farbe={s.farbe} />{s.kurz}: {n} Teilchen</p>
      {ARTEN.map(([art, name]) => (
        <div key={art} className="flex items-center gap-2 text-xs">
          <span className="w-24 shrink-0">{name}</span>
          <svg className="h-2.5 min-w-0 flex-1" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
            <rect width="100" height="10" fill="currentColor" opacity="0.15" />
            <rect width={n ? (100 * zaehl![art]) / n : 0} height="10" fill={s.farbe} />
          </svg>
          <output aria-label={name} className="w-6 shrink-0 text-right font-bold">{zaehl?.[art] ?? 0}</output>
          {soll && <span className="w-28 shrink-0 text-right text-muted">gerechnet {z(soll[art] * 100, 0)} %</span>}
        </div>
      ))}
    </div>
  );
}
