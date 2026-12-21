"use client";
import { useState } from "react";
import { api, FeedbackBogen, FeedbackBogenBody, LessonPlanOut } from "@/lib/api";
import { BEREICHE, KOMPETENZEN, MAX_SCHWERPUNKTE } from "@/lib/stundenfeedback";
import { useToast } from "@/contexts/ToastContext";

function body(b: FeedbackBogen): FeedbackBogenBody {
  const { lehrperson, beobachter, klasse, datum, fach, thema, ziele_liegen_vor, bereich, kompetenz, schwerpunkte, weitere, schlussfolgerungen } = b;
  return { lehrperson, beobachter, klasse, datum, fach, thema, ziele_liegen_vor, bereich, kompetenz, schwerpunkte, weitere, schlussfolgerungen };
}

async function herunterladen(planId: number, id: number, fmt: "pdf" | "docx") {
  const { datei, name } = await api.stundenplaner.feedback.export(planId, id, fmt);
  const url = URL.createObjectURL(datei);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Ein »Bogen zur Unterrichtsbeobachtung«: bearbeiten (eigener Bogen) oder lesen. */
export function FeedbackBogenEditor({ bogen, plan, onSaved, onDeleted }: {
  bogen: FeedbackBogen;
  plan: LessonPlanOut;
  onSaved: (b: FeedbackBogen) => void;
  onDeleted: () => void;
}) {
  const { toast } = useToast();
  const [f, setF] = useState<FeedbackBogenBody>(() => body(bogen));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [katalog, setKatalog] = useState(false);
  const readOnly = !bogen.is_mine;
  const selbst = bogen.art === "selbst";

  function set<K extends keyof FeedbackBogenBody>(k: K, v: FeedbackBogenBody[K]) {
    setF(prev => ({ ...prev, [k]: v }));
    setDirty(true);
  }

  function ausEntwurf() {
    setF(prev => ({
      ...prev, lehrperson: plan.owner_name, klasse: plan.klasse ?? "", datum: plan.datum ?? null, fach: plan.fach ?? "", thema: plan.title,
      ziele_liegen_vor: plan.lernziele.some(z => z.trim()),
    }));
    setDirty(true);
  }

  const kompetenz = KOMPETENZEN.find(k => k.nr === f.kompetenz);
  const vorhanden = new Set(f.schwerpunkte.map(s => s.text));
  const voll = f.schwerpunkte.length >= MAX_SCHWERPUNKTE;

  async function speichern() {
    setSaving(true);
    try {
      const neu = await api.stundenplaner.feedback.update(plan.id, bogen.id, f);
      setF(body(neu));
      setDirty(false);
      onSaved(neu);
      toast("Bogen gespeichert", "success");
    } catch (e: any) {
      toast(e.message ?? "Speichern fehlgeschlagen", "error");
    } finally {
      setSaving(false);
    }
  }

  async function loeschen() {
    if (!confirm("Diesen Bogen löschen? Das lässt sich nicht rückgängig machen.")) return;
    try {
      await api.stundenplaner.feedback.remove(plan.id, bogen.id);
      onDeleted();
    } catch (e: any) {
      toast(e.message ?? "Löschen fehlgeschlagen", "error");
    }
  }

  async function exportieren(fmt: "pdf" | "docx") {
    setExporting(true);
    try {
      await herunterladen(plan.id, bogen.id, fmt);
    } catch (e: any) {
      toast(e.message ?? "Export fehlgeschlagen", "error");
    } finally {
      setExporting(false);
    }
  }

  const textfeld = (k: "lehrperson" | "beobachter" | "klasse" | "fach" | "thema", label: string) => (
    <label className="flex flex-col gap-1">
      <span className="label">{label}</span>
      <input className="input text-sm py-1.5" value={f[k]} disabled={readOnly} onChange={e => set(k, e.target.value)} />
    </label>
  );

  return (
    <div className="card p-4 flex flex-col gap-4">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs px-2 py-0.5 rounded-full bg-info/10 text-info border border-info/40">
          {selbst ? "Selbsteinschätzung" : "Fremdeinschätzung"}
        </span>
        {readOnly && <span className="text-xs text-muted">von {bogen.author_name} · nur lesen</span>}
        <div className="flex-1" />
        {!readOnly && (
          <button onClick={ausEntwurf} className="btn-secondary text-xs py-1 px-3" title="Klasse, Fach, Datum, Thema und Lehrperson neu aus der Planung übernehmen">
            ↻ Kopfdaten aus Entwurf
          </button>
        )}
        <button onClick={() => exportieren("pdf")} disabled={exporting} className="btn-secondary text-xs py-1 px-3">📄 PDF</button>
        <button onClick={() => exportieren("docx")} disabled={exporting} className="btn-secondary text-xs py-1 px-3">📝 Word</button>
        {!readOnly && (
          <button onClick={speichern} disabled={saving || !dirty} className="btn-primary text-sm py-1.5 px-4">
            {saving ? "Speichere…" : dirty ? "💾 Speichern" : "Gespeichert"}
          </button>
        )}
      </div>
      {dirty && <p className="text-xs text-warn -mt-2">Ungespeicherte Änderungen fehlen im Export.</p>}

      {/* Kopf */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {textfeld("lehrperson", "unterrichtende Lehrperson")}
        {textfeld("beobachter", "Beobachter/in")}
        {textfeld("klasse", "Klasse")}
        <label className="flex flex-col gap-1">
          <span className="label">Datum</span>
          <input type="date" className="input text-sm py-1.5" value={f.datum ?? ""} disabled={readOnly} onChange={e => set("datum", e.target.value || null)} />
        </label>
        {textfeld("fach", "Fach")}
        {textfeld("thema", "Stundenthema")}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.ziele_liegen_vor} disabled={readOnly} onChange={e => set("ziele_liegen_vor", e.target.checked)} />
        Stundenziele liegen vor
      </label>

      {/* KMK */}
      <div className="flex flex-col gap-2">
        <span className="label">KMK-Bereich</span>
        <div className="flex gap-2 flex-wrap">
          {BEREICHE.map(([k, name]) => (
            <button key={k} disabled={readOnly}
              onClick={() => { set("bereich", f.bereich === k ? "" : k); if (kompetenz && kompetenz.bereich !== k) set("kompetenz", null); }}
              className={`chip ${f.bereich === k ? "chip-on" : ""}`}>
              {name}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1">
          <span className="label">KMK-Kompetenz</span>
          <select className="input text-sm py-1.5" disabled={readOnly} value={f.kompetenz ?? ""}
            onChange={e => {
              const nr = e.target.value ? Number(e.target.value) : null;
              set("kompetenz", nr);
              const k = KOMPETENZEN.find(x => x.nr === nr);
              if (k) set("bereich", k.bereich);
            }}>
            <option value="">— wählen —</option>
            {KOMPETENZEN.filter(k => !f.bereich || k.bereich === f.bereich).map(k => (
              <option key={k.nr} value={k.nr}>Kompetenz {k.nr}: {k.titel}</option>
            ))}
          </select>
        </label>
      </div>

      {/* Schwerpunkte */}
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="label">Beobachtungsschwerpunkte und Beobachtungen/Notizen</span>
          {!readOnly && <span className="text-xs text-muted">2–3 Schwerpunkte, vorab gemeinsam festgelegt</span>}
        </div>
        {f.schwerpunkte.length === 0 && (
          <p className="text-xs text-muted">
            {selbst ? "Noch keine Schwerpunkte. Wer deine Planung geteilt bekommt, übernimmt sie beim Anlegen seines Bogens."
              : "Noch keine Schwerpunkte."}
          </p>
        )}
        {f.schwerpunkte.map((s, i) => (
          <div key={i} className="grid grid-cols-1 md:grid-cols-[2fr_3fr_auto] gap-2 items-start">
            <textarea className="input text-sm resize-y" rows={2} value={s.text} disabled={readOnly} placeholder="Schwerpunkt"
              onChange={e => set("schwerpunkte", f.schwerpunkte.map((x, j) => j === i ? { ...x, text: e.target.value } : x))} />
            <textarea className="input text-sm resize-y" rows={3} value={s.notiz} disabled={readOnly} placeholder="Beobachtungen/Notizen"
              onChange={e => set("schwerpunkte", f.schwerpunkte.map((x, j) => j === i ? { ...x, notiz: e.target.value } : x))} />
            {!readOnly && (
              <button onClick={() => set("schwerpunkte", f.schwerpunkte.filter((_, j) => j !== i))} className="text-bad text-xs mt-2 hover:underline">✕</button>
            )}
          </div>
        ))}
        {!readOnly && !voll && (
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setKatalog(v => !v)} disabled={!kompetenz} title={kompetenz ? "" : "Erst eine KMK-Kompetenz wählen"}
              className="text-xs text-muted hover:text-accent border border-dashed border-line px-3 py-1 rounded-full hover:border-accent disabled:opacity-40">
              {katalog ? "Katalog schließen" : "+ aus Katalog"}
            </button>
            <button onClick={() => set("schwerpunkte", [...f.schwerpunkte, { text: "", notiz: "" }])}
              className="text-xs text-muted hover:text-accent border border-dashed border-line px-3 py-1 rounded-full hover:border-accent">
              + eigener Schwerpunkt
            </button>
          </div>
        )}
        {!readOnly && katalog && kompetenz && !voll && (
          <div className="border border-line rounded-xl p-2 flex flex-col gap-1">
            <div className="text-xs text-muted px-1">Die Lehrperson …</div>
            {kompetenz.schwerpunkte.filter(t => !vorhanden.has(t)).map(t => (
              <button key={t} onClick={() => set("schwerpunkte", [...f.schwerpunkte, { text: t, notiz: "" }])}
                className="text-left text-sm px-2 py-1 rounded-lg hover:bg-surface-hover">
                + {t}
              </button>
            ))}
          </div>
        )}
      </div>

      <label className="flex flex-col gap-1">
        <span className="label">weitere Beobachtungen/Notizen</span>
        <textarea className="input text-sm resize-y" rows={3} value={f.weitere} disabled={readOnly} onChange={e => set("weitere", e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="label">Schlussfolgerungen/Vereinbarungen/Vorsätze</span>
        <textarea className="input text-sm resize-y" rows={3} value={f.schlussfolgerungen} disabled={readOnly} onChange={e => set("schlussfolgerungen", e.target.value)} />
      </label>

      {!readOnly && (
        <div className="flex justify-end">
          <button onClick={loeschen} className="btn-danger text-xs py-1 px-3">🗑 Bogen löschen</button>
        </div>
      )}
    </div>
  );
}
