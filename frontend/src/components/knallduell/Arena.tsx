"use client";
/**
 * Knall-Duell, Lehrkraft: Fragensatz und Regeln wählen, Duelle starten und
 * alle Paare live verfolgen (für den Beamer). Wer ohne Klasse ausprobieren
 * will, spielt selbst gegen den Bot.
 */
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import type { DuellStand, Einstellungen, Fragensatz, Mitspieler } from "@/lib/knallduell/typen";
import { STANDARD_EINSTELLUNGEN } from "@/lib/knallduell/typen";
import { FIGUR_FARBEN } from "@/lib/knallduell/zeichnen";
import { Spielfeld } from "./Spielfeld";
import { DuellAnsicht } from "./Spieler";
import type { DuellRaum } from "./useDuellRaum";

export type BibEintrag = { key: string; titel: string; satz: Fragensatz; quelle: string };

export function Arena({ raum, bibliothek, onWahl, einladen }: {
  raum: DuellRaum;
  bibliothek: BibEintrag[];
  onWahl: (s: Fragensatz) => void;
  einladen?: ReactNode;
}) {
  const e = raum.einst ?? STANDARD_EINSTELLUNGEN;
  const u = raum.uebersicht;
  const setze = (x: Partial<Einstellungen>) => raum.setzeEinstellungen(x);
  const selbstImSpiel = !!raum.duell;
  const gruppen = [...new Set(bibliothek.map(b => b.quelle))];

  return (
    <div className="flex flex-col gap-4">
      {selbstImSpiel && (
        <div className="card p-3">
          <div className="text-sm text-muted mb-2">🎮 Du spielst selbst gegen 🤖 Robo</div>
          <DuellAnsicht raum={raum} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="card p-4 flex flex-col gap-3">
          <h2 className="font-black">❓ Fragen</h2>
          <select className="input" aria-label="Fragensatz wählen" value=""
            onChange={ev => { const b = bibliothek.find(x => x.key === ev.target.value); if (b) onWahl(b.satz); }}>
            <option value="">{raum.fragensatz ? `»${raum.fragensatz.titel}« (${raum.fragensatz.anzahl}) — anderen wählen …` : "Fragensatz wählen …"}</option>
            {gruppen.map(g => (
              <optgroup key={g} label={g}>
                {bibliothek.filter(b => b.quelle === g).map(b => <option key={b.key} value={b.key}>{b.titel} ({b.satz.fragen.length})</option>)}
              </optgroup>
            ))}
          </select>
          {raum.fehler && <p className="text-sm text-bad" role="alert">{raum.fehler}</p>}
          <div className="flex flex-wrap gap-2">
            {raum.laeuft
              ? <button className="btn-danger" onClick={raum.stopp}>⏹ Duelle beenden</button>
              : <button className="btn-primary" disabled={!raum.fragensatz || !raum.verbunden} onClick={raum.start}>▶ Duelle starten</button>}
            <button className="btn-secondary" disabled={!raum.laeuft} onClick={raum.neueRunde}
              title="Alle laufenden Duelle beenden und neu auslosen">🔀 Neue Runde</button>
            <button className="btn-secondary" disabled={!raum.fragensatz || selbstImSpiel || !raum.verbunden} onClick={raum.selbst}>🎮 Selbst gegen Robo</button>
            {einladen}
          </div>
          {!raum.verbunden && <p className="text-sm text-muted">⏳ Verbinde mit der Arena …</p>}
        </div>

        <div className="card p-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <h2 className="font-black col-span-2">⚙️ Regeln</h2>
          <Zahl label="❓ Frage alle" einheit="s" wert={e.intervall} min={8} max={120} schritt={1} onChange={v => setze({ intervall: v })} />
          <Zahl label="⏳ Antwortzeit" einheit="s" wert={e.antwortzeit} min={5} max={60} schritt={1} onChange={v => setze({ antwortzeit: v })} />
          <Zahl label="❤️ Herzen" wert={e.herzen} min={1} max={9} schritt={1} onChange={v => setze({ herzen: v })} />
          <Zahl label="⏱ Dauer" einheit="min" wert={e.dauer / 60} min={1} max={15} schritt={1} onChange={v => setze({ dauer: v * 60 })} />
          <label className="flex items-center gap-2 col-span-2">
            <span className="w-28">📦 Kisten</span>
            {[["wenig", 0.35], ["normal", 0.6], ["viele", 0.8]].map(([n, v]) => (
              <button key={n} className={`chip ${Math.abs(e.kisten - (v as number)) < 0.05 ? "chip-on" : ""}`}
                onClick={() => setze({ kisten: v as number })}>{n}</button>
            ))}
          </label>
          <Schalter label="⏸ Feld steht während der Frage" an={e.pause} onChange={v => setze({ pause: v })} />
          <Schalter label="🤖 Wer übrig ist, spielt gegen Robo" an={e.bot} onChange={v => setze({ bot: v })} />
          <Schalter label="🔁 Nach dem Duell gleich neue Gegner·in" an={e.auto} onChange={v => setze({ auto: v })} />
          <p className="col-span-2 text-xs text-muted">Änderungen gelten für die nächsten Duelle.</p>
        </div>
      </div>

      {u && <Leute leute={u.leute} />}
      {u && u.duelle.length > 0 && <Duelle duelle={u.duelle} />}
      {u && !u.duelle.length && !selbstImSpiel && (
        <p className="text-sm text-muted text-center py-6">
          {u.leute.length ? "Noch keine Duelle — »▶ Duelle starten« teilt alle in Paare ein." : "Noch niemand da. Über »📱 Zum Mitmachen« kommen alle per QR-Code herein."}
        </p>
      )}
    </div>
  );
}

function Zahl({ label, einheit, wert, min, max, schritt, onChange }: {
  label: string; einheit?: string; wert: number; min: number; max: number; schritt: number; onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="w-28">{label}</span>
      <input type="number" className="input w-20 py-1" value={wert} min={min} max={max} step={schritt}
        onChange={ev => { const v = Number(ev.target.value); if (Number.isFinite(v) && v >= min && v <= max) onChange(v); }} />
      {einheit && <span className="text-muted">{einheit}</span>}
    </label>
  );
}

function Schalter({ label, an, onChange }: { label: string; an: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 col-span-2 cursor-pointer">
      <input type="checkbox" checked={an} onChange={ev => onChange(ev.target.checked)} /> {label}
    </label>
  );
}

function Leute({ leute }: { leute: Mitspieler[] }) {
  const icon = { wartet: "⏳", spielt: "⚔️", weg: "📴" };
  return (
    <div className="flex flex-wrap gap-2 items-center" aria-label="Wer ist da">
      <span className="text-sm font-bold">👥 {leute.length}</span>
      {leute.map(p => (
        <span key={p.key} className={`chip ${p.status === "weg" ? "opacity-50" : ""}`} title={`${p.stats.siege} Siege · ${p.stats.richtig} richtig · ${p.stats.schneller}× schneller`}>
          {icon[p.status]} {p.name} · 🏆 {p.stats.siege} · ✅ {p.stats.richtig}
        </span>
      ))}
    </div>
  );
}

function Duelle({ duelle }: { duelle: DuellStand[] }) {
  // Die Übersicht kommt ~3-mal je Sekunde; die Canvas lesen den neuesten Stand aus dem Ref.
  const neu = useRef(new Map<string, { stand: DuellStand; empfangen: number }>());
  useEffect(() => {
    const jetzt = performance.now();
    const m = new Map<string, { stand: DuellStand; empfangen: number }>();
    for (const d of duelle) m.set(d.id, { stand: d, empfangen: jetzt });
    neu.current = m;
  }, [duelle]);
  return (
    <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
      {duelle.map(d => <MiniDuell key={d.id} d={d} quelleRef={neu} />)}
    </div>
  );
}

function MiniDuell({ d, quelleRef }: { d: DuellStand; quelleRef: React.RefObject<Map<string, { stand: DuellStand; empfangen: number }>> }) {
  const quelle = useCallback(() => quelleRef.current.get(d.id) ?? null, [quelleRef, d.id]);
  const sieger = d.figuren.find(f => f.key === d.sieger);
  return (
    <div className="card p-2 flex flex-col gap-1">
      <div className="flex justify-between text-xs font-bold gap-2">
        {d.figuren.map((f, i) => (
          <span key={f.key} className="truncate" style={{ color: FIGUR_FARBEN[i].haupt }}>
            {i === 0 ? "●" : "▲"} {f.name} {"❤️".repeat(Math.max(0, f.herzen))}
          </span>
        ))}
      </div>
      <div className="relative rounded-lg overflow-hidden">
        <Spielfeld quelle={quelle} klein />
        {d.phase !== "spiel" && (
          <div className="absolute inset-x-0 bottom-0 bg-black/65 text-white text-xs px-2 py-1 truncate">
            {d.phase === "frage" && `❓ ${d.frage?.text ?? ""}`}
            {d.phase === "ergebnis" && (d.frage?.sieger
              ? `⚡ ${d.figuren.find(f => f.key === d.frage?.sieger)?.name} war schneller`
              : "❓ niemand richtig")}
            {d.phase === "ende" && (d.grund === "abgebrochen" ? "⏹ beendet" : sieger ? `🏆 ${sieger.name}` : "🤝 unentschieden")}
          </div>
        )}
      </div>
    </div>
  );
}
