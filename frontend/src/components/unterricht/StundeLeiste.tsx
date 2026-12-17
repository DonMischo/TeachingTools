"use client";
/**
 * Leiste auf jeder Seite der Lehrkraft, solange eine Stunde läuft: Werkzeuge,
 * »alle hierher«, Bildschirm aus, Restzeit, Ende und wer verbunden ist.
 */
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useStunden } from "@/components/unterricht/useStunden";
import { stundeApi, type Stunde, type StundeWerkzeug } from "@/lib/unterricht/api";
import { slugZumPfad } from "@/lib/unterricht/pfade";

export function StundeLeiste() {
  const { stunden, tue, fehler } = useStunden();
  const meine = stunden.filter(s => s.mein);
  if (!meine.length) return null;
  return (
    <div className="shrink-0 border-b border-line bg-surface" role="region" aria-label="Laufende Stunde">
      {meine.map(s => <Zeile key={s.id} stunde={s} tue={tue} />)}
      {fehler && <p className="px-3 pb-1.5 text-sm text-bad">{fehler}</p>}
    </div>
  );
}

function Zeile({ stunde: s, tue }: { stunde: Stunde; tue: ReturnType<typeof useStunden>["tue"] }) {
  const hier = slugZumPfad(usePathname());
  const [text, setText] = useState("");
  const [auswahl, setAuswahl] = useState(false);
  const holen = (slug: string) => tue(() => stundeApi.alleHierher(s.id, { slug }));

  // Derselbe Schlüssel, den die ToolSessionBar liest: öffnet die Lehrkraft die Sim,
  // sitzt sie in der Sitzung der Stunde und sieht die Lernenden dort.
  const codes = s.werkzeuge.map(w => `${w.slug}:${w.code ?? ""}`).join();
  useEffect(() => {
    s.werkzeuge.forEach(w => {
      if (!w.code) return;
      try { sessionStorage.setItem(`hp_tool_sitzung_${w.slug}`, w.code); } catch { /* nur für diesen Tab */ }
    });
  }, [codes]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 text-sm">
      <span className="font-black">🔒 <span>{s.klasse}</span></span>
      {s.werkzeuge.map(w => (
        <span key={w.slug} className="inline-flex items-center gap-0.5">
          <button type="button" className={`chip ${w.slug === s.aktiv ? "chip-on" : ""}`} aria-pressed={w.slug === s.aktiv}
            title={`Alle zu ${w.label} holen`} onClick={() => holen(w.slug)}>
            {w.icon} {w.label}
          </button>
          {s.werkzeuge.length > 1 && (
            <button type="button" className="text-muted hover:text-bad px-0.5" aria-label={`${w.label} entfernen`}
              onClick={() => tue(() => stundeApi.weg(s.id, w.slug))}>×</button>
          )}
        </span>
      ))}
      <button type="button" className="btn-secondary text-sm" onClick={() => setAuswahl(true)}>＋ Werkzeug</button>
      <button type="button" className="btn-secondary text-sm"
        title={hier ? "Alle auf die Seite holen, auf der du gerade bist" : "Alle zum markierten Werkzeug holen"}
        onClick={() => holen(hier ?? s.aktiv)}>
        📣 Alle hierher
      </button>
      <input className="input w-40 py-1 text-sm" aria-label="Text auf dem Bildschirm" placeholder="Text (freiwillig)"
        maxLength={200} value={text} onChange={e => setText(e.target.value)} />
      <button type="button" className={s.schwarz ? "btn-primary text-sm" : "btn-secondary text-sm"}
        onClick={() => tue(() => stundeApi.schwarz(s.id, !s.schwarz, s.schwarz ? "" : text))}>
        🖥️ {s.schwarz ? "Bildschirm an" : "Bildschirm aus"}
      </button>
      <span className="ml-auto text-muted tabular-nums">noch {Math.ceil(s.rest_sekunden / 60)} min</span>
      <button type="button" className="btn-secondary text-sm" title="15 Minuten verlängern"
        onClick={() => tue(() => stundeApi.verlaengern(s.id))}>+15</button>
      <span className="text-muted tabular-nums">{s.verbunden} von {s.gesamt} verbunden</span>
      <button type="button" className="btn-danger text-sm"
        onClick={() => { if (window.confirm(`Stunde ${s.klasse} beenden?`)) tue(() => stundeApi.beenden(s.id)); }}>
        Beenden
      </button>
      {auswahl && <Auswahl stunde={s} onClose={() => setAuswahl(false)}
        onWahl={w => { setAuswahl(false); tue(() => stundeApi.dazu(s.id, { slug: w.slug })); }} />}
    </div>
  );
}

/** Werkzeuge, die die Klasse nutzen darf und die noch nicht dabei sind. */
function Auswahl({ stunde, onWahl, onClose }: { stunde: Stunde; onWahl: (w: StundeWerkzeug) => void; onClose: () => void }) {
  const [alle, setAlle] = useState<StundeWerkzeug[] | null>(null);
  const [suche, setSuche] = useState("");
  useEffect(() => { stundeApi.angebot(stunde.id).then(setAlle, () => setAlle([])); }, [stunde.id]);
  const treffer = (alle ?? []).filter(w => w.label.toLowerCase().includes(suche.trim().toLowerCase()));

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Werkzeug dazunehmen" onClick={e => e.stopPropagation()}
        className="bg-page border border-line rounded-2xl w-full max-w-lg max-h-[80vh] shadow-2xl p-4 flex flex-col gap-3">
        <input className="input" autoFocus placeholder="Werkzeug suchen …" value={suche} onChange={e => setSuche(e.target.value)}
          onKeyDown={e => { if (e.key === "Escape") onClose(); }} />
        <div className="overflow-y-auto flex flex-wrap gap-1.5">
          {treffer.map(w => <button key={w.slug} type="button" className="chip" onClick={() => onWahl(w)}>{w.icon} {w.label}</button>)}
          {alle && !treffer.length && <p className="text-sm text-muted">Nichts Passendes.</p>}
        </div>
      </div>
    </div>
  );
}
