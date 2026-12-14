"use client";
/**
 * Gefahrenzone der Benutzerverwaltung: alle Schülerdaten auf einmal löschen
 * (z. B. zum Schuljahresende oder nach einem Testlauf). Nur für Admins; zur
 * Bestätigung muss »LÖSCHEN« getippt werden, der Server prüft das ein zweites Mal.
 */
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import { apiErr } from "./gemeinsam";

export const BESTAETIGUNG = "LÖSCHEN";

export function AlleSchuelerLoeschen({ anzahl }: { anzahl: number }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [offen, setOffen] = useState(false);
  const [text, setText] = useState("");

  const mut = useMutation({
    mutationFn: () => api.students.deleteAll(text.trim()),
    onSuccess: (res) => {
      setOffen(false);
      setText("");
      qc.invalidateQueries({ queryKey: ["students"] });
      qc.invalidateQueries({ queryKey: ["student-field-keys"] });
      toast(`${res.deleted} Schülerkonten gelöscht`, "success");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });

  return (
    <section className="rounded-2xl border border-bad/50 p-5 flex flex-col gap-3" aria-labelledby="gefahrenzone">
      <h2 id="gefahrenzone" className="font-semibold text-sm text-bad">Gefahrenzone</h2>
      <div className="flex items-start gap-4 flex-wrap">
        <div className="flex-1 min-w-64">
          <p className="text-sm font-semibold">Alle Schülerdaten löschen</p>
          <p className="text-xs text-muted mt-0.5 leading-relaxed">
            Löscht {anzahl > 0 ? `alle ${anzahl}` : "alle"} Schülerkonten samt Zugängen, Spielständen, Ergebnissen und Kursmitgliedschaften.
            Klassen, Lehrkräfte und Hauspunkte bleiben. Das lässt sich nicht rückgängig machen.
          </p>
        </div>
        {!offen && (
          <button type="button" className="btn-danger" disabled={anzahl === 0} onClick={() => setOffen(true)}>
            Alle Schülerdaten löschen …
          </button>
        )}
      </div>

      {offen && (
        <form className="flex flex-col gap-2 rounded-xl bg-bad/5 border border-bad/30 p-4"
          onSubmit={e => { e.preventDefault(); if (text.trim() === BESTAETIGUNG) mut.mutate(); }}>
          <label className="text-sm" htmlFor="loeschen-bestaetigen">
            Zur Bestätigung <strong className="font-mono">{BESTAETIGUNG}</strong> eingeben:
          </label>
          <input id="loeschen-bestaetigen" className="input font-mono max-w-xs" autoFocus autoComplete="off"
            value={text} onChange={e => setText(e.target.value)} />
          <div className="flex items-center gap-3 mt-1">
            <button type="submit" className="btn-danger" disabled={text.trim() !== BESTAETIGUNG || mut.isPending}>
              {mut.isPending ? "Lösche …" : `${anzahl} Schülerkonten endgültig löschen`}
            </button>
            <button type="button" className="btn text-sm" onClick={() => { setOffen(false); setText(""); }}>Abbrechen</button>
          </div>
        </form>
      )}
    </section>
  );
}
