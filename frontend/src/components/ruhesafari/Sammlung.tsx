"use client";
/**
 * Tiersammlung in der Szene: zugeklappt ein einziges Symbol (zuletzt gesehenes Tier
 * und Zähler), aufgeklappt die ganze Liste der Szene (Ungesehenes als Schatten)
 * samt Knopf zum Tierbuch.
 */
import { SELTENHEIT_NAME, SELTENHEIT_ZEICHEN, type Szene } from "@/lib/ruhesafari/typen";
import type { StilDef } from "./stile/typen";

export function Sammlung({ szene, gesehen, stil, groesse = 44, zuletzt, offen, onUmschalten, onBuch }: {
  szene: Szene; gesehen: Record<string, number>; stil: StilDef; groesse?: number;
  /** Tier, das zuletzt gekommen ist (Bild auf dem zugeklappten Symbol) */
  zuletzt?: string;
  offen: boolean;
  onUmschalten: () => void;
  onBuch: () => void;
}) {
  const anzahl = szene.tiere.filter(t => gesehen[t.id]).length;
  const zaehler = `${anzahl}/${szene.tiere.length}`;
  const bild = zuletzt && gesehen[zuletzt] ? zuletzt : szene.tiere.find(t => gesehen[t.id])?.id;
  if (!offen) {
    return (
      <button type="button" onClick={onUmschalten} title="Tiersammlung aufklappen" aria-expanded={false}
        aria-label={`Tiersammlung: ${anzahl} von ${szene.tiere.length} gesehen – aufklappen`}
        className="flex items-center gap-1.5 rounded-xl bg-black/35 text-white text-sm p-1 pr-2.5 backdrop-blur-sm">
        <span className="rounded-lg bg-black/25 p-0.5 grid place-items-center" style={{ width: groesse + 4, height: groesse + 4 }}>
          {bild ? <stil.TierBild szene={szene.id} tier={bild} groesse={groesse} /> : <span className="text-xl" aria-hidden>🐾</span>}
        </span>
        <span className="tabular-nums">{zaehler}</span>
      </button>
    );
  }
  return (
    <div className="flex items-end gap-1.5 flex-wrap max-w-[calc(100vw-2rem)] rounded-xl bg-black/35 p-1.5 backdrop-blur-sm">
      <ul className="flex gap-1.5 items-end flex-wrap" aria-label="Tiersammlung">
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
      <div className="flex flex-col gap-1 self-stretch justify-end">
        <button type="button" onClick={onBuch} title="Tierbuch öffnen" className="rounded-lg bg-black/35 text-white text-sm px-2 py-1">📖 {zaehler}</button>
        <button type="button" onClick={onUmschalten} title="Tiersammlung zuklappen" aria-expanded className="rounded-lg bg-black/35 text-white text-sm px-2 py-1">✕</button>
      </div>
    </div>
  );
}
