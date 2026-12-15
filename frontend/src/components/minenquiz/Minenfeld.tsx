"use client";
/**
 * Das Minenfeld. Linksklick deckt auf, Rechtsklick markiert, Rechtsklick auf
 * eine Markierung stellt die Frage zum Entschärfen — nur eine richtige Antwort
 * entschärft die Mine. Auf dem Tablet übernimmt das Werkzeug »Markieren« den
 * Rechtsklick. Wer auf eine Mine tritt, fängt von vorn an: neues Feld, alle
 * Fragen wieder im Topf.
 * Welche Frage kommt, entscheidet die DDA (lib/minenquiz/dda.ts).
 */
import { useEffect, useMemo, useState } from "react";
import {
  allesZeigen, aufdecken, entschaerfbar, entschaerfen, entschaerftZahl, gewonnen, markieren, neuesFeld, type Feld,
} from "@/lib/minenquiz/feld";
import { minenZahl, STUFEN, type Einstellungen, type Frage } from "@/lib/minenquiz/fragen";
import { anpassen, waehleFrage, type Antwort } from "@/lib/minenquiz/dda";
import { FrageKarte, type Rueckmeldung } from "./FrageKarte";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useBegleiterin } from "@/contexts/BegleiterinContext";

type Werkzeug = "auf" | "flagge";
type Phase = "spiel" | "boom" | "sieg";

/** Zahlenfarben wie gewohnt, mittelhell — lesbar auf hellem und dunklem Grund */
const ZAHLFARBE = ["", "#3b82f6", "#16a34a", "#ef4444", "#8b5cf6", "#d97706", "#0891b2", "#db2777", "#64748b"];

const WERKZEUGE: { id: Werkzeug; text: string; titel: string }[] = [
  { id: "auf", text: "🔍 Aufdecken", titel: "Feld aufdecken (Klick)" },
  { id: "flagge", text: "🚩 Markieren / Entschärfen", titel: "Verdacht markieren; eine Markierung noch einmal antippen stellt die Frage (wie Rechtsklick)" },
];

export function Minenfeld({ einstellungen, verlauf, explosionen, onAntwort, onExplosion, onSieg, onZumQuiz }: {
  einstellungen: Einstellungen;
  /** Antworten für die DDA (aus dem Sitzungsstand, überdauert Explosionen) */
  verlauf: Antwort[];
  explosionen: number;
  onAntwort: (f: Frage, ok: boolean, antwort: string, sekunden: number) => void;
  onExplosion: () => void;
  onSieg: (sekunden: number, minen: number) => void;
  onZumQuiz: () => void;
}) {
  const { breite, hoehe, fragen } = einstellungen;
  const minen = minenZahl(einstellungen);
  const [feld, setFeld] = useState<Feld>(() => neuesFeld(breite, hoehe, minen));
  const [topf, setTopf] = useState<Frage[]>(fragen);
  const [werkzeug, setWerkzeug] = useState<Werkzeug>("auf");
  const [phase, setPhase] = useState<Phase>("spiel");
  const [offen, setOffen] = useState<{ zelle: number; frage: Frage; helfen: boolean } | null>(null);
  const [verpatzt, setVerpatzt] = useState<string | undefined>();
  // Eine gestellte Frage bleibt an ihrem Feld, bis sie beantwortet ist — Abbrechen würfelt keine leichtere aus
  const [gestellt, setGestellt] = useState<Record<number, string>>({});
  const [start, setStart] = useState<number | null>(null);
  const [jetzt, setJetzt] = useState(() => Date.now());
  const anpassung = useMemo(() => anpassen(verlauf), [verlauf]);
  const { zeige } = useBegleiterin();

  const neu = () => {
    setFeld(neuesFeld(breite, hoehe, minen));
    setTopf(fragen);
    setPhase("spiel");
    setOffen(null);
    setVerpatzt(undefined);
    setGestellt({});
    setStart(null);
  };

  useEffect(() => {
    if (phase !== "spiel" || start == null) return;
    const t = setInterval(() => setJetzt(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase, start]);
  const sekunden = start == null ? 0 : Math.max(0, Math.round((jetzt - start) / 1000));

  const klick = (i: number, art: Werkzeug) => {
    if (phase !== "spiel" || offen) return;
    if (start == null) { setStart(Date.now()); setJetzt(Date.now()); }
    if (art === "flagge") {
      if (!entschaerfbar(feld, i)) return;
      if (!feld.zellen[i].markiert) { setFeld(f => markieren(f, i)); return; }
      // Rechtsklick auf die Markierung: entschärfen
      const vorrat = topf.length ? topf : fragen;
      const frage = vorrat.find(f => f.id === gestellt[i]) ?? waehleFrage(vorrat, anpassung.ziel, Math.random, verpatzt);
      if (!frage) return;
      setGestellt(g => ({ ...g, [i]: frage.id }));
      setOffen({ zelle: i, frage, helfen: anpassung.helfen });
      return;
    }
    if (feld.zellen[i].markiert) return;
    const r = aufdecken(feld, i);
    if (r.ergebnis === "explodiert") {
      setFeld(allesZeigen(r.feld));
      setPhase("boom");
      onExplosion();
    } else setFeld(r.feld);
  };

  const beantwortet = (ok: boolean, antwort: string, sek: number): Rueckmeldung => {
    if (!offen) return { ok, titel: "" };
    onAntwort(offen.frage, ok, antwort, sek);
    setGestellt(({ [offen.zelle]: _weg, ...rest }) => rest);
    const r = entschaerfen(feld, offen.zelle, ok);
    setFeld(r.feld);
    if (r.ergebnis === "entschaerft") {
      setTopf(t => t.filter(f => f.id !== offen.frage.id));
      setVerpatzt(undefined);
      const rest = minen - entschaerftZahl(r.feld);
      return { ok, titel: "✅ Entschärft!", text: rest ? `Noch ${rest} ${rest === 1 ? "Mine" : "Minen"}.` : "Das war die letzte Mine!" };
    }
    if (r.ergebnis === "fehlalarm") {
      setVerpatzt(undefined);
      return { ok, titel: "✅ Richtig – aber Fehlalarm", text: "Hier lag keine Mine, das Feld ist jetzt offen. Die Frage kommt später wieder." };
    }
    setVerpatzt(offen.frage.id);
    return { ok, titel: "❌ Entschärfen fehlgeschlagen", text: "Das Feld bleibt markiert. Rechtsklick darauf versucht es noch einmal, mit einer anderen Frage." };
  };

  const weiter = () => {
    setOffen(null);
    if (gewonnen(feld)) {
      setPhase("sieg");
      onSieg(sekunden, minen);
      zeige("freuen");
    }
  };

  const zelleGross = Math.max(24, Math.min(44, Math.floor(720 / breite)));
  const markiert = feld.zellen.filter(z => z.markiert).length;
  const tipp = !feld.gelegt && explosionen === 0
    ? "Deck ein Feld auf, um anzufangen. Wo du eine Mine vermutest: Rechtsklick markiert, ein zweiter Rechtsklick auf die Markierung stellt die Frage zum Entschärfen."
    : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface" role="radiogroup" aria-label="Werkzeug">
          {WERKZEUGE.map(w => (
            <button key={w.id} type="button" role="radio" aria-checked={werkzeug === w.id} title={w.titel}
              onClick={() => setWerkzeug(w.id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold ${werkzeug === w.id ? "bg-accent text-accent-fg" : "text-muted hover:bg-surface-hover"}`}>
              {w.text}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 text-sm ml-auto" aria-label="Spielstand">
          <span title="Entschärfte Minen">💣 {entschaerftZahl(feld)} / {minen}</span>
          <span title="Markierte Felder">🚩 {markiert}</span>
          <span title="Zeit">⏱️ {sekunden} s</span>
          <span title="Explosionen">💥 {explosionen}</span>
          <span title="Schwierigkeit der nächsten Frage (passt sich an)">📶 {STUFEN[anpassung.stufe]}</span>
        </div>
      </div>

      <Tipp text={tipp} titel="💣 So geht's">
        <p className="text-sm text-muted">💡 {tipp}</p>
      </Tipp>

      <div className="self-start max-w-full overflow-auto">
        <div className="grid gap-0.5 p-1 rounded-xl bg-line select-none"
          style={{ gridTemplateColumns: `repeat(${breite}, ${zelleGross}px)` }}
          onContextMenu={e => e.preventDefault()}>
          {feld.zellen.map((z, i) => {
            const x = i % breite;
            const y = Math.floor(i / breite);
            const inhalt = z.entschaerft ? "✅" : z.offen ? (z.mine ? "💥" : z.zahl || "") : z.markiert ? "🚩" : "";
            const label = z.entschaerft ? "entschärfte Mine" : z.offen ? (z.mine ? "Mine" : z.zahl ? `${z.zahl} Minen daneben` : "leer") : z.markiert ? "markiert" : "verdeckt";
            return (
              <button key={i} type="button" aria-label={`Zeile ${y + 1}, Spalte ${x + 1}: ${label}`}
                onClick={() => klick(i, werkzeug)}
                onContextMenu={e => { e.preventDefault(); klick(i, "flagge"); }}
                style={{ width: zelleGross, height: zelleGross, fontSize: zelleGross * 0.5, color: z.offen && !z.mine ? ZAHLFARBE[z.zahl] : undefined }}
                className={`flex items-center justify-center rounded-[4px] font-black leading-none
                  ${z.offen || z.entschaerft
                    ? z.mine && !z.entschaerft ? "bg-bad/30" : z.entschaerft ? "bg-ok/20" : "bg-page"
                    : "bg-surface-hover hover:brightness-125 border border-line shadow-[inset_0_2px_0_rgba(255,255,255,0.18),inset_0_-3px_0_rgba(0,0,0,0.3)]"}`}>
                {inhalt}
              </button>
            );
          })}
        </div>

        {(offen || phase !== "spiel") && (
          <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-page/70 backdrop-blur-[2px] overflow-auto">
            {offen ? (
              <FrageKarte frage={offen.frage} helfen={offen.helfen} kopf="✂️ Mine entschärfen"
                onAntwort={beantwortet} onWeiter={weiter}
                abbrechen={{
                  text: "🚩 Markierung entfernen",
                  onClick: () => { setFeld(f => markieren(f, offen.zelle)); setOffen(null); },
                }} />
            ) : phase === "boom" ? (
              <div className="card p-5 max-w-md text-center flex flex-col gap-2 shadow-xl" role="alertdialog" aria-label="Explosion">
                <div className="text-5xl">💥</div>
                <p className="text-xl font-black">Boom! Das war eine Mine.</p>
                <p className="text-sm text-muted">Alles beginnt von vorn: ein neues Feld, alle Minen wieder scharf.</p>
                <div className="flex flex-wrap justify-center gap-2 mt-2">
                  <button type="button" className="btn-primary" onClick={neu} autoFocus>Neues Minenfeld</button>
                  <button type="button" className="btn-secondary" onClick={onZumQuiz}>📝 Lieber als Textquiz</button>
                </div>
              </div>
            ) : (
              <div className="card p-5 max-w-md text-center flex flex-col gap-2 shadow-xl" role="alertdialog" aria-label="Gewonnen">
                <div className="text-5xl">🏆</div>
                <p className="text-xl font-black">Alle {minen} Minen entschärft!</p>
                <p className="text-sm text-muted">in {sekunden} Sekunden{explosionen ? `, nach ${explosionen} ${explosionen === 1 ? "Explosion" : "Explosionen"}` : ""}.</p>
                <button type="button" className="btn-primary mt-2 self-center" onClick={neu} autoFocus>Nochmal spielen</button>
              </div>
            )}
          </div>
        )}
      </div>
      <p className="text-xs text-muted">Klick deckt auf · Rechtsklick markiert · Rechtsklick auf 🚩 entschärft mit einer Frage. Auf dem Tablet oben »🚩 Markieren / Entschärfen« wählen.</p>
    </div>
  );
}
