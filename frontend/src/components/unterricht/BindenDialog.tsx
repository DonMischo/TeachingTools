"use client";
/**
 * »Klasse binden« im Kopf einer Sitzung: die Klasse oder Gruppe wählen, deren
 * Lernende nur noch die Werkzeuge der Stunde sehen — oder die Sitzung in eine
 * laufende Stunde aufnehmen.
 */
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ScopeSelect,scopeBody, type Scope } from "@/components/ScopeSelect";
import { useStunden } from "@/components/unterricht/useStunden";
import { stundeApi, StundeFehler, type Gruppe } from "@/lib/unterricht/api";

type Props = {
  /** Code der Sitzung; ohne ihn wird das Werkzeug `slug` gebunden */
  code?: string;
  slug?: string;
  /** Klasse bzw. Kurs der Sitzung, schon ausgewählt */
  vorwahl?: { class_id?: number | null; group_id?: number | null };
  onClose: () => void;
};

export function BindenDialog({ code, slug, vorwahl, onClose }: Props) {
  const { stunden, tue, fehler } = useStunden();
  const [scope, setScope] = useState<Scope>(
    vorwahl?.class_id != null ? { kind: "class", id: vorwahl.class_id }
      : vorwahl?.group_id != null ? { kind: "group", id: vorwahl.group_id } : null);
  const werkzeug = code ? { code } : { slug };

  async function binde() {
    const wer: Gruppe = scopeBody(scope);
    const ok = await tue(async () => {
      try {
        await stundeApi.binden({ ...wer, ...werkzeug });
      } catch (e) {
        if (!(e instanceof StundeFehler && e.status === 409) || !window.confirm(`${e.message} Übernehmen?`)) throw e;
        await stundeApi.binden({ ...wer, ...werkzeug, uebernehmen: true });
      }
    });
    if (ok) onClose();
  }

  const meine = stunden.filter(s => s.mein);
  const fremde = stunden.filter(s => !s.mein);

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Klasse binden" onClick={e => e.stopPropagation()}
        className="bg-page border border-line rounded-2xl w-full max-w-md max-h-[85vh] overflow-y-auto shadow-2xl text-left text-fg p-5 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-black flex-1">🔒 Klasse binden</h2>
          <button type="button" onClick={onClose} aria-label="Schließen" className="text-muted hover:text-fg text-xl leading-none px-1">×</button>
        </div>
        <p className="text-sm text-muted">
          Angemeldete Lernende sehen dann nur noch die Werkzeuge der Stunde, für 90 Minuten.
          Gäste ohne Konto betrifft das nicht.
        </p>

        {meine.map(s => (
          <button key={s.id} type="button" className="btn-primary text-sm"
            onClick={async () => { if (await tue(() => stundeApi.dazu(s.id, werkzeug))) onClose(); }}>
            ➕ Zur Stunde {s.klasse} dazunehmen
          </button>
        ))}

        <div className="flex flex-wrap items-center gap-2">
          <ScopeSelect value={scope} onChange={setScope} className="input flex-1 min-w-0" />
          <button type="button" className={meine.length ? "btn-secondary text-sm" : "btn-primary text-sm"} disabled={!scope} onClick={binde}>
            🔒 Binden
          </button>
        </div>

        {fremde.map(s => (
          <div key={s.id} className="flex items-center gap-2 text-sm border-t border-line pt-2">
            <span className="flex-1">{s.klasse} · {s.lehrkraft}</span>
            <button type="button" className="btn-danger text-sm" aria-label={`Stunde ${s.klasse} beenden`}
              onClick={() => { if (window.confirm(`Stunde ${s.klasse} von ${s.lehrkraft} beenden?`)) tue(() => stundeApi.beenden(s.id)); }}>
              Beenden
            </button>
          </div>
        ))}
        {fehler && <p className="text-sm text-bad">{fehler}</p>}
      </div>
    </div>
  );
}

/** Der Knopf für Host-Köpfe. */
export function KlasseBindenKnopf({ code, className }: { code: string; className: string }) {
  // Bewusst ohne useStunden: der Knopf steht in Köpfen und fragt erst im Dialog nach Stunden.
  const { auth } = useAuth();
  const [offen, setOffen] = useState(false);
  if (auth?.user_type !== "teacher") return null;
  return (
    <>
      <button type="button" className={className} onClick={() => setOffen(true)}
        title="Lernende einer Klasse auf die Werkzeuge der Stunde beschränken">
        🔒 Klasse binden
      </button>
      {offen && <BindenDialog code={code} onClose={() => setOffen(false)} />}
    </>
  );
}
