"use client";
/** Tiersammlung: welche Tiere der Szene sich in dieser Sitzung schon gezeigt haben. */
import { SELTENHEIT_NAME, SELTENHEIT_ZEICHEN, type Szene } from "@/lib/ruhesafari/typen";
import type { StilDef } from "./stile/typen";

export function Sammlung({ szene, gesehen, stil, groesse = 44 }: {
  szene: Szene; gesehen: Record<string, number>; stil: StilDef; groesse?: number;
}) {
  return (
    <ul className="flex gap-1.5 items-end" aria-label="Tiersammlung">
      {szene.tiere.map(t => {
        const da = !!gesehen[t.id];
        return (
          <li key={t.id} title={da ? `${t.name} (${SELTENHEIT_NAME[t.seltenheit]})` : "noch nicht gesehen"}
            className="relative rounded-xl bg-black/25 p-1" style={{ filter: da ? undefined : "brightness(0)", opacity: da ? 1 : 0.35 }}>
            <stil.TierBild szene={szene.id} tier={t.id} groesse={groesse} />
            {da && SELTENHEIT_ZEICHEN[t.seltenheit] && (
              <span className="absolute -top-1 -right-1 text-xs" aria-label={SELTENHEIT_NAME[t.seltenheit]}>{SELTENHEIT_ZEICHEN[t.seltenheit]}</span>
            )}
            <span className="sr-only">{da ? t.name : "unbekannt"}</span>
          </li>
        );
      })}
    </ul>
  );
}
