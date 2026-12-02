"use client";
/** Tiersammlung: welche Tiere der Szene sich in dieser Sitzung schon gezeigt haben. */
import { SELTENHEIT_NAME, SELTENHEIT_ZEICHEN, type Szene } from "@/lib/ruhesafari/typen";
import type { StilDef } from "./stile/typen";

export function Sammlung({ szene, gesehen, stil, groesse = 44 }: {
  szene: Szene; gesehen: Record<string, number>; stil: StilDef; groesse?: number;
}) {
  // Große Szenen (Fantasie: 20): nur die schon gesehenen Tiere und ein Zähler, sonst verdeckt die Reihe die Szene
  const viele = szene.tiere.length > 10;
  const liste = viele ? szene.tiere.filter(t => gesehen[t.id]) : szene.tiere;
  const anzahl = szene.tiere.filter(t => gesehen[t.id]).length;
  return (
    <ul className="flex gap-1.5 items-end" aria-label="Tiersammlung">
      {liste.map(t => {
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
      {viele && (
        <li className="rounded-xl bg-black/35 text-white text-sm px-2 py-1 self-center" aria-label={`${anzahl} von ${szene.tiere.length} gesehen`}>
          📖 {anzahl}/{szene.tiere.length}
        </li>
      )}
    </ul>
  );
}
