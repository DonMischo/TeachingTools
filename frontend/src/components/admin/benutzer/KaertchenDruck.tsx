"use client";
/**
 * »Kärtchen drucken« für frisch ausgegebene Zugänge: dieselben Karten wie die
 * Seite »Schülerkarten«, Felder wählbar (Vorauswahl Benutzername + Passwort),
 * auf Wunsch mit der Anleitung zum Anmelden als Fußzeile.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { useToast } from "@/contexts/ToastContext";
import { ANLEITUNG, feldSchluessel, kartenDrucken, zugangsFelder, zugangsKarten } from "@/lib/benutzer/karten";
import type { Zugang } from "@/lib/benutzer/zugaenge";
import { FeldWahl, Schuelerkarte } from "@/components/admin/schuelerkarten/Schuelerkarte";

const VORSCHAU = 4;

export function KaertchenDruck({ zeilen, titel, onClose }: { zeilen: Zugang[]; titel: string; onClose: () => void }) {
  const { toast } = useToast();
  const karten = useMemo(() => zugangsKarten(zeilen), [zeilen]);
  const verfuegbar = useMemo(() => feldSchluessel(karten), [karten]);
  const mitSchuelern = zeilen.some(z => z.klasse);
  const [felder, setFelder] = useState(zugangsFelder);
  const [anleitung, setAnleitung] = useState(mitSchuelern);
  const fuss = anleitung ? ANLEITUNG : undefined;

  function drucken() {
    if (!kartenDrucken(karten, felder, titel, fuss)) toast("Pop-up blockiert: bitte Pop-ups für diese Seite erlauben.", "error");
  }

  return (
    <section aria-label="Kärtchen drucken" className="card p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h3 className="font-semibold text-sm flex-1">🖨 Kärtchen drucken</h3>
        <button type="button" onClick={onClose} className="text-xs text-muted hover:text-fg">Schließen</button>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <p className="label">Felder auf dem Kärtchen</p>
          <FeldWahl felder={felder} onChange={setFelder} verfuegbar={verfuegbar} />
          <label className="flex items-center gap-2 text-xs mt-1">
            <input type="checkbox" className="accent-accent" checked={anleitung} onChange={e => setAnleitung(e.target.checked)} />
            Anleitung zum Anmelden unten auf das Kärtchen
          </label>
          {mitSchuelern && (
            <p className="text-xs text-muted">
              Weitere Felder aus der Datenbank (Nummer, Geburtsdatum, Zusatzfelder) gibt es unter{" "}
              <Link href="/admin/cards" className="underline hover:text-fg">Schülerkarten</Link>.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <p className="label">Vorschau</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {karten.slice(0, VORSCHAU).map(k => <Schuelerkarte key={k.id} karte={k} felder={felder} fuss={fuss} />)}
          </div>
          {karten.length > VORSCHAU && <p className="text-xs text-muted">… und {karten.length - VORSCHAU} weitere</p>}
        </div>
      </div>

      <div className="flex justify-end">
        <button type="button" onClick={drucken} className="btn-primary text-sm py-1.5 px-4">
          🖨 {karten.length} Kärtchen drucken
        </button>
      </div>
    </section>
  );
}
