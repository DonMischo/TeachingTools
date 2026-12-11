"use client";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, WettkampfOut, Wertung } from "@/lib/api";
import { WertungenEditor, pruefeWertungen, wertungenVon } from "../Wertungen";

interface Props {
  w: WettkampfOut;
  canEdit: boolean;
}

export default function PunktePanel({ w, canEdit }: Props) {
  const qc = useQueryClient();
  const [wertungen, setWertungen] = useState<Wertung[]>(() => wertungenVon(w));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Sync if parent changes
  useEffect(() => {
    setWertungen(wertungenVon(w));
  }, [w.id]);

  async function save() {
    const fehler = pruefeWertungen(wertungen);
    if (fehler) { setError(fehler); return; }
    setSaving(true);
    setError(null);
    try {
      await api.wettkampf.update(w.id, { wertungen });
      qc.invalidateQueries({ queryKey: ["wettkampf", w.id] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Fehler");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card p-5 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">🏅 Punkte & Wertungen</h2>
        {!w.wertungen?.length && (
          <p className="text-xs text-muted mt-0.5">Vorschlag aus den bisherigen Einstellungen. Erst mit »Speichern« gilt er.</p>
        )}
      </div>

      <WertungenEditor value={wertungen} onChange={setWertungen} disabled={!canEdit}
        daten={{ gender: w.participants.some(p => p.gender), group: w.participants.some(p => p.group) }} />

      {canEdit && (
        <div className="flex items-center gap-3">
          <button onClick={save} disabled={saving} className="btn-primary">
            {saving ? "Speichere…" : "Wertungen speichern"}
          </button>
          {saved && <span className="text-ok text-sm">✓ Gespeichert</span>}
          {error && <span className="text-bad text-sm">{error}</span>}
        </div>
      )}
    </section>
  );
}
