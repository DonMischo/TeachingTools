"use client";
/** Knopf »Arbeitsblatt« unter einem beschrifteten Bild: ein kleines Feld zum Einstellen und zwei PDFs. */
import { useState } from "react";
import { blattBild, FAKTOR } from "@/lib/anatomie/druck/bild";
import { fuersBlatt, HOECHSTENS, type Marke } from "@/lib/anatomie/druck/marken";
import { blattPdf, dateiname } from "@/lib/anatomie/druck/pdf";
import { name, teil, type Namen } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";
import { male } from "./Leinwand";

export function Druck({ titel, quelle, bild, marken, namen }: {
  titel: string; quelle?: string; bild: PixelBild; marken: Marke[]; namen: Namen;
}) {
  const [offen, setOffen] = useState(false);
  const [umriss, setUmriss] = useState(false);
  const [wortkasten, setWortkasten] = useState(false);
  const [laeuft, setLaeuft] = useState(false);

  const speichere = async (loesung: boolean) => {
    setLaeuft(true);
    const { x0, y0, breite, hoehe, daten } = blattBild(bild, umriss);
    const flaeche = document.createElement("canvas");
    [flaeche.width, flaeche.height] = [breite * FAKTOR, hoehe * FAKTOR];
    male(flaeche, daten, flaeche.width, flaeche.height);
    const png = flaeche.toDataURL("image/png");
    const doc = await blattPdf({
      titel, quelle, png, breite, hoehe, umriss, wortkasten, loesung,
      marken: fuersBlatt(marken).map(m => ({ x: m.x - x0, y: m.y - y0, name: name(teil(m.id), namen) })),
    });
    doc.save(dateiname(titel, loesung));
    setLaeuft(false);
  };

  return (
    <div className="flex flex-col gap-2 items-start">
      <button type="button" className="btn-secondary min-h-10" aria-expanded={offen} onClick={() => setOffen(!offen)}>
        🖨️ Arbeitsblatt
      </button>
      {offen && (
        <div className="card p-3 flex flex-col gap-2 w-full max-w-md text-sm">
          <div role="group" aria-label="Bild auf dem Blatt" className="flex flex-wrap items-center gap-2">
            <span className="text-muted">Bild:</span>
            {[false, true].map(u => (
              <button key={String(u)} type="button" aria-pressed={umriss === u} className={`chip min-h-10 ${umriss === u ? "chip-on" : ""}`}
                onClick={() => setUmriss(u)}>
                {u ? "Umrisse zum Ausmalen" : "farbig"}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 min-h-10">
            <input type="checkbox" className="w-5 h-5 accent-accent" checked={wortkasten} onChange={e => setWortkasten(e.target.checked)} />
            Wortkasten mit allen Namen
          </label>
          <p className="text-muted" role="status">
            {marken.length === 0 ? "Für diese Klasse ist hier nichts beschriftet. Wähle über dem Bild eine höhere Klasse."
              : marken.length > HOECHSTENS ? `Von ${marken.length} Schildern passen nur ${HOECHSTENS} aufs Blatt. Es bleiben die größten Teile.`
                : `Das Blatt hat ${marken.length} ${marken.length === 1 ? "Schild" : "Schilder"}.`}
            {" "}Klasse und Namen (Alltag oder Fach) stellst du über dem Bild ein. Speichere beide Blätter mit denselben Einstellungen, damit die Nummern zusammenpassen.
          </p>
          <div className="flex flex-wrap gap-2">
            {[false, true].map(loesung => (
              <button key={String(loesung)} type="button" className={`${loesung ? "btn-secondary" : "btn-primary"} min-h-10`}
                disabled={laeuft || !marken.length} onClick={() => speichere(loesung)}>
                {loesung ? "Lösungsblatt (PDF)" : "Aufgabenblatt (PDF)"}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
