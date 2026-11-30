"use client";
import { useState } from "react";
import {
  GAST_MIN, gastAufteilen, gastMinuten, gastMinutenGueltig, type GastEinheit,
} from "@/lib/barometer";
import type { BarometerAudience } from "@/lib/api";

const ZIELGRUPPEN: { id: BarometerAudience; label: string }[] = [
  { id: "students", label: "Schüler·innen" },
  { id: "teachers", label: "Lehrkräfte" },
];

type Wahl = "standard" | "eigen" | "offen";

/** Aufklappliste mit Häkchen: wer mit eigenem Konto mitmachen darf. */
function ZielgruppenWahl({ audience, onAudience }: {
  audience: BarometerAudience[];
  onAudience: (v: BarometerAudience[]) => void;
}) {
  const gewaehlt = ZIELGRUPPEN.filter(z => audience.includes(z.id));
  function schalte(id: BarometerAudience, an: boolean) {
    // Reihenfolge der Liste beibehalten, egal in welcher Folge geklickt wird.
    onAudience(ZIELGRUPPEN.map(z => z.id).filter(z => z === id ? an : audience.includes(z)));
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>Wer nimmt teil:</span>
      <details className="relative">
        <summary className="input !w-auto text-sm py-1 cursor-pointer list-none select-none">
          {gewaehlt.length ? gewaehlt.map(z => z.label).join(", ") : "Nur Gäste"} ▾
        </summary>
        <div className="absolute z-20 mt-1 min-w-full card p-2 flex flex-col gap-1 shadow-lg">
          {ZIELGRUPPEN.map(z => (
            <label key={z.id} className="flex items-center gap-2 cursor-pointer whitespace-nowrap">
              <input type="checkbox" checked={audience.includes(z.id)}
                onChange={e => schalte(z.id, e.target.checked)} />
              {z.label}
            </label>
          ))}
          <p className="text-xs text-muted whitespace-nowrap pt-1 border-t border-line">
            Gäste schaltest du beim Start per QR-Code frei.
          </p>
        </div>
      </details>
    </div>
  );
}

/**
 * Zielgruppe, Anonym + Länge des Gastfensters. `guestMinutes`: null = Schulvorgabe,
 * 0 = bis die Umfrage geschlossen wird, sonst Minuten (NaN = Eingabe unbrauchbar).
 * Beim Laden einer anderen Umfrage per `key` neu einhängen — die Auswahl und
 * die Eingabe leben hier lokal.
 */
export function UmfrageEinstellungen({ audience, onAudience, anonymous, onAnonymous, guestMinutes, onGuestMinutes }: {
  audience: BarometerAudience[];
  onAudience: (v: BarometerAudience[]) => void;
  anonymous: boolean;
  onAnonymous: (v: boolean) => void;
  guestMinutes: number | null;
  onGuestMinutes: (v: number | null) => void;
}) {
  const start = guestMinutes && guestMinutes > 0 ? gastAufteilen(guestMinutes) : { zahl: 2, einheit: "h" as GastEinheit };
  const [wahl, setWahl] = useState<Wahl>(guestMinutes === null ? "standard" : guestMinutes === 0 ? "offen" : "eigen");
  const [zahl, setZahl] = useState(String(start.zahl));
  const [einheit, setEinheit] = useState<GastEinheit>(start.einheit);

  function waehle(w: Wahl) {
    setWahl(w);
    onGuestMinutes(w === "standard" ? null : w === "offen" ? 0 : gastMinuten(Number(zahl), einheit));
  }
  function eigen(z: string, e: GastEinheit) {
    setZahl(z);
    setEinheit(e);
    onGuestMinutes(gastMinuten(Number(z), e));
  }

  const ungueltig = wahl === "eigen" && !gastMinutenGueltig(guestMinutes);

  return (
    <div className="flex flex-col gap-2">
      <ZielgruppenWahl audience={audience} onAudience={onAudience} />
      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" checked={anonymous} onChange={e => onAnonymous(e.target.checked)} />
        Anonym — Gäste geben keinen Namen ein
      </label>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>Gastzugang offen:</span>
        <select aria-label="Dauer des Gastzugangs" className="input !w-auto text-sm py-1"
          value={wahl} onChange={e => waehle(e.target.value as Wahl)}>
          <option value="standard">Standard (Schulvorgabe)</option>
          <option value="eigen">Eigene Dauer</option>
          <option value="offen">Bis die Umfrage geschlossen wird</option>
        </select>
        {wahl === "eigen" && (
          <>
            <input aria-label="Dauer" type="number" min={1} className="input !w-20 text-sm py-1"
              value={zahl} onChange={e => eigen(e.target.value, einheit)} />
            <select aria-label="Einheit" className="input !w-auto text-sm py-1"
              value={einheit} onChange={e => eigen(zahl, e.target.value as GastEinheit)}>
              <option value="min">Minuten</option>
              <option value="h">Stunden</option>
              <option value="d">Tage</option>
            </select>
          </>
        )}
      </div>
      {wahl === "eigen" && (
        <p className={`text-xs ${ungueltig ? "text-(--danger,#dc2626)" : "text-muted"}`}>
          Zwischen {GAST_MIN} Minuten und 30 Tagen, gerechnet ab »Gäste erlauben«.
        </p>
      )}
    </div>
  );
}
