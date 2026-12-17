"use client";
/**
 * Host-Seite des Minen-Quiz: Feldgröße und Startform der Sitzung. Die Fragen
 * kommen aus dem Satz; diese Optionen gelten nur für die Sitzung und stehen in
 * ihren Einstellungen (erst mit »Speichern«).
 */
import { useEffect, useState } from "react";
import { api, type ToolSessionOut } from "@/lib/api";
import { GRENZEN, einstellungenAus, hoechstensMinen, klemmeMass, minenZahl, type Frage, type Modus } from "@/lib/minenquiz/fragen";
import { ZahlFeld } from "./Erstellen";

export function Optionen({ sitzung, fragen, onGespeichert, onSpielen }: {
  sitzung: ToolSessionOut;
  fragen: Frage[];
  onGespeichert: (s: ToolSessionOut) => void;
  onSpielen: (modus: Modus) => void;
}) {
  const gespeichert = einstellungenAus(sitzung.settings);
  const [mass, setMass] = useState({ breite: gespeichert.breite, hoehe: gespeichert.hoehe });
  const [modus, setModus] = useState<Modus>(gespeichert.modus);
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    const e = einstellungenAus(sitzung.settings);
    setMass({ breite: e.breite, hoehe: e.hoehe });
    setModus(e.modus);
    // nur beim Wechsel der Sitzung, nicht bei jedem Speichern
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sitzung.code]);

  const geaendert = mass.breite !== gespeichert.breite || mass.hoehe !== gespeichert.hoehe || modus !== gespeichert.modus;
  const minen = minenZahl({ ...mass, fragen });
  const passen = hoechstensMinen(mass.breite, mass.hoehe);

  async function speichern() {
    try {
      // Fragen aus älteren Sitzungen bleiben stehen; neue Sitzungen haben keine
      onGespeichert(await api.toolSessions.einstellungen(sitzung.code, { ...(sitzung.settings ?? {}), ...mass, modus }));
      setMeldung({ ok: true, text: "Gespeichert. Wer gerade spielt, bekommt es beim nächsten Laden." });
    } catch (e) {
      setMeldung({ ok: false, text: (e as Error).message || "Speichern ging nicht." });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="card p-4 flex flex-wrap items-end gap-4 text-sm">
        <ZahlFeld label="Breite" grenzen={GRENZEN.breite} wert={mass.breite}
          setze={n => setMass(m => klemmeMass(n, m.hoehe))} />
        <ZahlFeld label="Höhe" grenzen={GRENZEN.hoehe} wert={mass.hoehe}
          setze={n => setMass(m => klemmeMass(m.breite, n))} />
        <fieldset className="flex flex-col gap-1">
          <legend className="label">Lernende starten mit</legend>
          <div className="flex gap-3">
            <label className="flex items-center gap-1.5">
              <input type="radio" name="minenquiz-modus" checked={modus === "minen"} onChange={() => setModus("minen")} /> 💣 Minenfeld
            </label>
            <label className="flex items-center gap-1.5">
              <input type="radio" name="minenquiz-modus" checked={modus === "quiz"} onChange={() => setModus("quiz")} /> 📝 Textquiz
            </label>
          </div>
        </fieldset>
        <p className="text-muted">
          💣 <b>{minen}</b> {minen === 1 ? "Mine" : "Minen"} = Anzahl der Fragen
          {fragen.length > passen && <> · nur {passen} passen aufs Feld, die übrigen Fragen bleiben im Vorrat</>}
        </p>
        <span className="ml-auto flex gap-2">
          {!geaendert && <button type="button" className="btn-secondary" onClick={() => onSpielen(modus)}>▶ Ausprobieren</button>}
          <button type="button" className="btn-primary" disabled={!geaendert} onClick={speichern}>💾 Speichern{geaendert ? " *" : ""}</button>
        </span>
      </div>
      {meldung && <p className={`text-sm ${meldung.ok ? "text-ok" : "text-bad"}`} role="status">{meldung.text}</p>}
    </div>
  );
}
