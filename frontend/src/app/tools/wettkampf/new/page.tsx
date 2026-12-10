"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, Wertung } from "@/lib/api";
import { SimKopf } from "@/components/SimKopf";
import { WertungenEditor, pruefeWertungen, staffel } from "../Wertungen";

const SCORING_PRESETS = [
  { key: "soccer",  label: "⚽ Fußball",    desc: "Sieg 3 · Unentschieden 1 · Niederlage 0", w: 3, d: 1, l: 0 },
  { key: "classic", label: "🏅 Klassisch",   desc: "Sieg 2 · Unentschieden 1 · Niederlage 0", w: 2, d: 1, l: 0 },
  { key: "tennis",  label: "🎾 Tennis",      desc: "Sieg 1 · Keine Unentschieden · Niederlage 0", w: 1, d: 0, l: 0 },
  { key: "custom",  label: "⚙️ Benutzerdefiniert", desc: "Eigene Wertung festlegen", w: 1, d: 0, l: 0 },
] as const;

const TYPEN = [
  ["knockout", "🏆 K.O.-System", "Direktes Ausscheidungsturnier. Wer verliert, scheidet aus."],
  ["round_robin", "🔄 Jeder gegen Jeden", "Jeder spielt gegen jeden anderen. Ranking nach Siegen."],
  ["pairing", "🤝 Paarungsturnier", "Freie Paarungen über mehrere Runden. Du bestimmst, wer gegen wen spielt."],
] as const;

/** Große Auswahlkachel (Typ, Spielwertung) */
function Kachel({ an, onClick, label, desc }: { an: boolean; onClick: () => void; label: string; desc: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={an}
      className={`w-full py-2.5 px-3 rounded-xl border text-left transition-colors ${
        an ? "border-accent bg-accent/10" : "border-line hover:border-line-active"
      }`}>
      <span className={`text-sm font-semibold block ${an ? "text-accent" : ""}`}>{label}</span>
      <span className="text-xs text-muted">{desc}</span>
    </button>
  );
}

export default function NewWettkampfPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"knockout" | "round_robin" | "pairing">("knockout");
  const [scoringKey, setScoringKey] = useState("soccer");
  const [customW, setCustomW] = useState(3);
  const [customD, setCustomD] = useState(1);
  const [customL, setCustomL] = useState(0);
  const [wertungen, setWertungen] = useState<Wertung[]>([{ art: "gesamt", punkte: staffel(3, 100, 5), trost: 5 }]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const preset = SCORING_PRESETS.find(p => p.key === scoringKey) ?? SCORING_PRESETS[0];

  async function handleCreate() {
    if (!title.trim()) { setError("Titel erforderlich"); return; }
    const fehler = pruefeWertungen(wertungen);
    if (fehler) { setError(fehler); return; }
    setSaving(true);
    setError(null);
    try {
      const scoring = scoringKey === "custom"
        ? { scoring_system: "custom", win_points: customW, draw_points: customD, loss_points: customL }
        : { scoring_system: scoringKey };
      const w = await api.wettkampf.create({
        title: title.trim(), description: description || undefined,
        type, wertungen,
        ...scoring,
      });
      router.push(`/tools/wettkampf/${w.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Fehler");
      setSaving(false);
    }
  }

  return (
    <div className="page max-w-3xl gap-5">
      <div>
        <Link href="/tools/wettkampf" className="text-sm text-muted hover:text-fg">← Wettkämpfe</Link>
        <SimKopf titel="🏆 Neuer Wettkampf">Turnierform, Spielwertung und die Hauspunkte je Wertung festlegen.</SimKopf>
      </div>

      <section className="card p-5 flex flex-col gap-4">
        <div>
          <label className="label" htmlFor="wk-titel">Titel</label>
          <input id="wk-titel" className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="z.B. Klassenturnier Mathe" />
        </div>
        <div>
          <label className="label" htmlFor="wk-beschr">Beschreibung (optional)</label>
          <input id="wk-beschr" className="input" value={description} onChange={e => setDescription(e.target.value)} placeholder="Kurze Beschreibung…" />
        </div>
        <div>
          <span className="label">Wettkampftyp</span>
          <div className="grid sm:grid-cols-3 gap-2 mt-1">
            {TYPEN.map(([t, label, desc]) => (
              <Kachel key={t} an={type === t} onClick={() => setType(t)} label={label} desc={desc} />
            ))}
          </div>
        </div>
      </section>

      <section className="card p-5 flex flex-col gap-3">
        <h2 className="text-lg font-semibold">⚽ Spielwertung</h2>
        <div className="grid grid-cols-2 gap-2">
          {SCORING_PRESETS.map(p => (
            <Kachel key={p.key} an={scoringKey === p.key} onClick={() => setScoringKey(p.key)} label={p.label} desc={p.desc} />
          ))}
        </div>
        {scoringKey === "custom" ? (
          <div className="grid grid-cols-3 gap-3">
            {[["Sieg", customW, setCustomW], ["Unentschieden", customD, setCustomD], ["Niederlage", customL, setCustomL]].map(([label, val, setter]) => (
              <label key={String(label)} className="text-xs text-muted">
                {String(label)}
                <input type="number" min={0} className="input text-center mt-1"
                  value={val as number}
                  onChange={e => (setter as (v: number) => void)(Number(e.target.value))} />
              </label>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted">
            Sieg <span className="text-fg font-bold">{preset.w}</span> · Unentschieden <span className="text-fg font-bold">{preset.d}</span> · Niederlage <span className="text-fg font-bold">{preset.l}</span>
          </p>
        )}
      </section>

      <section className="card p-5 flex flex-col gap-3">
        <h2 className="text-lg font-semibold">🏅 Hauspunkte</h2>
        <WertungenEditor value={wertungen} onChange={setWertungen} />
      </section>

      {error && <p className="text-sm text-bad">{error}</p>}

      <button onClick={handleCreate} disabled={saving} className="btn-primary self-start">
        {saving ? "Erstelle…" : "Wettkampf erstellen →"}
      </button>
    </div>
  );
}
