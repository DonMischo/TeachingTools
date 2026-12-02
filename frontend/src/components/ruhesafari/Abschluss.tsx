"use client";
/** Sanfter Abschluss: was die Klasse geschafft hat. Keine Rangliste, kein Tadel. */
import { useState } from "react";
import { api } from "@/lib/api";
import type { Zusammenfassung } from "@/lib/ruhesafari/logik";
import { SELTENHEIT_ZEICHEN, type Szene } from "@/lib/ruhesafari/typen";
import type { StilDef } from "./stile/typen";

export function Abschluss({ zus, szene, stil, punkte, onNochmal, onZurueck }: {
  zus: Zusammenfassung;
  szene: Szene;
  stil: StilDef;
  /** Hauspunkte anbieten (nur mit Klasse und genug ruhigen Minuten) */
  punkte: { anzahl: number; klasse: string; classId: number; teacherId: number } | null;
  onNochmal: () => void;
  onZurueck: () => void;
}) {
  const [vergeben, setVergeben] = useState<"nein" | "laeuft" | "ja" | "fehler">("nein");
  const name = (id: string) => szene.tiere.find(t => t.id === id)?.name ?? id;

  async function gibPunkte() {
    if (!punkte || !window.confirm(`${punkte.anzahl} Hauspunkte an ${punkte.klasse} vergeben?`)) return;
    setVergeben("laeuft");
    try {
      await api.transactions.create({
        teacher_id: punkte.teacherId, class_id: punkte.classId, points: punkte.anzahl,
        reason: `Ruhe-Safari: ${zus.ruheMinuten} ruhige Minuten`,
      });
      setVergeben("ja");
    } catch {
      setVergeben("fehler");
    }
  }

  const zeile = (wert: string | number, text: string) => (
    <div className="flex flex-col items-center px-4">
      <span className="text-4xl font-black tabular-nums">{wert}</span>
      <span className="text-sm opacity-80">{text}</span>
    </div>
  );

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/35 p-4" role="dialog" aria-label="Zusammenfassung">
      <div className="rounded-3xl bg-black/55 text-white backdrop-blur-sm p-6 sm:p-8 max-w-2xl w-full flex flex-col gap-5 items-center text-center shadow-2xl">
        <h2 className="text-3xl font-black">🌿 Die Safari ist zu Ende</h2>
        <div className="flex flex-wrap justify-center gap-y-3">
          {zeile(zus.ruheMinuten, "ruhige Minuten")}
          {zeile(zus.tiere.length, zus.tiere.length === 1 ? "Tier gesehen" : "Tiere gesehen")}
          {zeile(zus.selten.length, zus.episch.length ? `seltene, davon ${zus.episch.length} episch` : "seltene")}
          {zeile(`${zus.laengsteSerieMinuten} min`, "längste Ruhe am Stück")}
        </div>
        {zus.tiere.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-2" aria-label="Gesehene Tiere">
            {zus.tiere.map(id => (
              <li key={id} className="flex flex-col items-center text-xs gap-1 rounded-xl bg-white/10 p-2">
                <stil.TierBild szene={szene.id} tier={id} groesse={56} />
                <span>{name(id)} {SELTENHEIT_ZEICHEN[szene.tiere.find(t => t.id === id)?.seltenheit ?? "haeufig"]}</span>
              </li>
            ))}
          </ul>
        )}
        {punkte && (
          vergeben === "ja"
            ? <p className="text-sm">⭐ {punkte.anzahl} Hauspunkte für {punkte.klasse} sind gebucht.</p>
            : <button type="button" className="btn-primary" disabled={vergeben === "laeuft"} onClick={gibPunkte}>
                ⭐ {punkte.anzahl} Hauspunkte für {punkte.klasse} vergeben
              </button>
        )}
        {vergeben === "fehler" && <p className="text-sm text-red-300">Die Punkte ließen sich nicht buchen.</p>}
        <div className="flex gap-2">
          <button type="button" className="btn-primary" onClick={onNochmal}>▶ Nochmal</button>
          {/* heller Text auf dem dunklen Abschluss (btn-secondary hat sonst Themen-Schrift) */}
          <button type="button" className="btn-secondary text-white border-white/50 bg-transparent hover:bg-white/10" onClick={onZurueck}>Zur Auswahl</button>
        </div>
      </div>
    </div>
  );
}
