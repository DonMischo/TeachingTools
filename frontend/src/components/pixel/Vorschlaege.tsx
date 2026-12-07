"use client";
/**
 * Vorschläge für die Bibliothek (api/routers/pixel.py, Abschnitt »Vorschläge«).
 *
 * Lernende schlagen in einer Sitzung ein eigenes Bild vor; der Server friert eine Kopie ein.
 * Lehrkräfte der Sitzung sehen hier **jedes Bild** einer Animation, gerechnet aus den echten
 * Daten — nicht aus der mitgeschickten Vorschau, die von den Daten abweichen könnte. Erst
 * »Annehmen« macht daraus eine Vorlage mit Autorname; »Ablehnen« löscht die Bilddaten.
 */
import { useCallback, useEffect, useState } from "react";
import { api, type PixelVorschlag, type PixelVorschlagKurz } from "@/lib/api";
import { ausDaten, type PixelDaten, type Projekt } from "@/lib/pixel/dokument";
import { pngVon, vorschauPng } from "./leinwand";
import { SCHACH, meldung } from "./PixelStudio";
import { useDialog } from "./Dialog";

type Geladen = PixelVorschlag & { projekt: Projekt | null; daten: PixelDaten | null };

/** Zoom, damit ein Bild etwa 64 Pixel groß wird (mindestens 1). */
const zoomFuer = (p: Projekt) => Math.max(1, Math.floor(64 / Math.max(p.breite, p.hoehe)));

export function LehrkraftVorschlaege({ ansehen, geaendert }: {
  /** im Editor (nur lesen) öffnen */
  ansehen: (name: string, daten: PixelDaten, id: number) => void;
  /** nach dem Annehmen: Vorlagen neu laden */
  geaendert: () => void;
}) {
  const [liste, setListe] = useState<Geladen[] | null>(null);
  const [fehler, setFehler] = useState("");
  const dlg = useDialog();

  const laden = useCallback(async () => {
    try {
      const offen = await api.pixel.vorschlaege();
      // jedes Bild aus den echten Daten — die mitgeschickte Vorschau zählt nicht
      setListe(await Promise.all(offen.map(async v => {
        try {
          const voll = await api.pixel.vorschlag(v.id);
          const daten = voll.daten as PixelDaten;
          return { ...v, daten, projekt: ausDaten(daten) };
        } catch { return { ...v, daten: null, projekt: null }; }
      })));
    } catch (e) { setFehler(meldung(e)); setListe([]); }
  }, []);
  useEffect(() => { laden(); }, [laden]);

  if (!liste || liste.length === 0) return fehler ? <p className="text-bad text-sm">{fehler}</p> : null;

  const entscheiden = async (v: Geladen, annehmen: boolean) => {
    if (!annehmen && !(await dlg.bestaetigen(`»${v.name}« von ${v.autor} ablehnen?`, "Das Bild wird dann gelöscht.", { ok: "Ablehnen", gefahr: true }))) return;
    try {
      await api.pixel.entscheiden(v.id, annehmen && v.projekt ? { annehmen, vorschau: vorschauPng(v.projekt) } : { annehmen });
      if (annehmen) geaendert();
      await laden();
    } catch (e) { setFehler(meldung(e)); }
  };

  return (
    <section className="card p-4 flex flex-col gap-3 border-accent" aria-label="Vorschläge der Lernenden">
      <h2 className="font-bold">📥 Vorschläge für die Bibliothek ({liste.length})</h2>
      <p className="text-sm text-muted">
        Erst wenn du annimmst, sehen alle das Bild — mit dem Namen der Zeichnerin bzw. des Zeichners. Prüf jedes Bild:
        Hier steht jedes Einzelbild einer Animation, gerechnet aus den gespeicherten Daten.
      </p>
      {fehler && <p className="text-bad text-sm">{fehler}</p>}
      {liste.map(v => (
        <div key={v.id} className="rounded-xl border border-line p-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <b>{v.name}</b>
            <span className="text-sm">von {v.autor}{v.klasse ? ` (${v.klasse})` : ""}</span>
            <span className="text-xs text-muted">Sitzung {v.code} · {v.breite}×{v.hoehe}{v.bilder > 1 ? ` · ${v.bilder} Bilder` : ""}</span>
          </div>
          {v.projekt
            ? <div className="flex flex-wrap gap-1.5" aria-label={`Alle Bilder von ${v.name}`}>
                {v.projekt.bilder.map((_, i) => (
                  <span key={i} className="rounded-md p-1 flex items-center justify-center" style={SCHACH} title={`Bild ${i + 1}`}>
                    <img src={pngVon(v.projekt!, i, zoomFuer(v.projekt!))} alt={`Bild ${i + 1}`} style={{ imageRendering: "pixelated", maxWidth: 96, maxHeight: 96 }} />
                  </span>
                ))}
              </div>
            : <p className="text-sm text-bad">Die Bilddaten lassen sich nicht lesen — lieber ablehnen.</p>}
          <div className="flex flex-wrap gap-2">
            {v.daten && <button className="btn-secondary text-sm" onClick={() => ansehen(v.name, v.daten!, v.id)}>👁 Im Editor ansehen</button>}
            <button className="btn-primary text-sm" disabled={!v.projekt} onClick={() => entscheiden(v, true)}>✅ In die Bibliothek</button>
            <button className="btn-secondary text-sm" onClick={() => entscheiden(v, false)}>🚫 Ablehnen</button>
          </div>
        </div>
      ))}
      {dlg.element}
    </section>
  );
}

const STATUS: Record<PixelVorschlagKurz["status"], string> = {
  offen: "⏳ wartet auf die Lehrkraft",
  angenommen: "✅ in der Bibliothek",
  abgelehnt: "🚫 nicht angenommen",
};

/** Stand des neuesten Vorschlags zu einem Projekt, als kleine Zeile unter der Karte. */
export function VorschlagStand({ stand }: { stand?: PixelVorschlagKurz }) {
  if (!stand) return null;
  return <span className="text-[11px] text-muted" role="status">{STATUS[stand.status]}</span>;
}
