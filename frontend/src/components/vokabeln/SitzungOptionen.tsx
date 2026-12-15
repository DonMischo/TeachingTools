"use client";
/** Einstellungen der Vokabel-Sitzung: wie weit die Klasse im Buch ist, Rundenlänge, Prüfungstermin. */
import { useState } from "react";
import { api, type ToolSessionOut, type VokabelEinstellungen } from "@/lib/api";

export const STANDARD: VokabelEinstellungen = {
  kapitel_bis: null, modus: "auto", laenge: 15, neue_max: 5, erfolg_anteil: 0.2,
  richtungen: ["fd", "df"], akzente: "egal", tippfehler: true, pruefungstermin: null,
};

export default function SitzungOptionen({ session }: { session: ToolSessionOut }) {
  const [e, setE] = useState<VokabelEinstellungen>({ ...STANDARD, ...(session.settings as Partial<VokabelEinstellungen> | undefined) });
  const [fehler, setFehler] = useState<string | null>(null);
  const [gespeichert, setGespeichert] = useState(false);

  async function setze(p: Partial<VokabelEinstellungen>) {
    const neu = { ...e, ...p };
    setE(neu); setFehler(null); setGespeichert(false);
    try {
      const s = await api.toolSessions.einstellungen(session.code, { ...(session.settings ?? {}), ...neu });
      session.settings = s.settings;
      setGespeichert(true);
    } catch (x) { setFehler(x instanceof Error ? x.message : "Nicht gespeichert."); }
  }

  return (
    <>
      <p className="text-xs font-bold">🔤 Einstellungen für diese Sitzung</p>
      <label className="text-sm flex items-center gap-2">Freigeschaltet bis Kapitel
        <input className="input w-20" type="number" min={1} max={999} placeholder="alle" aria-label="Freigeschaltet bis Kapitel"
          value={e.kapitel_bis ?? ""} onChange={ev => setze({ kapitel_bis: ev.target.value === "" ? null : Number(ev.target.value) })} />
      </label>
      <p className="text-xs text-muted">Wer übt, sieht nur Wörter bis zu diesem Kapitel (und aus Vorgänger-Bänden). Leer = alle.</p>
      <label className="text-sm flex items-center gap-2">Karten je Runde
        <input className="input w-20" type="number" min={5} max={40} aria-label="Karten je Runde" value={e.laenge} onChange={ev => setze({ laenge: Number(ev.target.value) || 15 })} />
      </label>
      <label className="text-sm flex items-center gap-2">Neue Wörter je Runde höchstens
        <input className="input w-20" type="number" min={0} max={15} aria-label="Neue Wörter je Runde" value={e.neue_max} onChange={ev => setze({ neue_max: Number(ev.target.value) })} />
      </label>
      <label className="text-sm flex items-center gap-2">Übungsform
        <select className="input" aria-label="Übungsform" value={e.modus} onChange={ev => setze({ modus: ev.target.value as VokabelEinstellungen["modus"] })}>
          <option value="auto">automatisch (je nach Stärke)</option><option value="wahl">immer Auswahl</option><option value="tippen">immer tippen</option>
        </select>
      </label>
      <label className="text-sm flex items-center gap-2">Richtung
        <select className="input" aria-label="Richtung" value={e.richtungen.join(",")} onChange={ev => setze({ richtungen: ev.target.value.split(",") as VokabelEinstellungen["richtungen"] })}>
          <option value="fd,df">beide</option><option value="fd">Fremdsprache → Deutsch</option><option value="df">Deutsch → Fremdsprache</option>
        </select>
      </label>
      <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={e.akzente === "zaehlen"} onChange={ev => setze({ akzente: ev.target.checked ? "zaehlen" : "egal" })} /> Akzente und Sonderzeichen zählen</label>
      <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={e.tippfehler} onChange={ev => setze({ tippfehler: ev.target.checked })} /> Kleine Tippfehler verzeihen</label>
      <label className="text-sm flex items-center gap-2">Arbeit am
        <input className="input" type="date" aria-label="Prüfungstermin" value={e.pruefungstermin ?? ""} onChange={ev => setze({ pruefungstermin: ev.target.value || null })} />
      </label>
      {fehler && <p className="text-xs text-bad">{fehler}</p>}
      {gespeichert && <p className="text-xs text-ok" role="status">Gespeichert.</p>}
    </>
  );
}
