"use client";
/** Teil B von »Formeln«: Name, Formel und Säurerest einer Säure zusammenfinden. */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { SAEUREN } from "@/lib/saeuren/formeln";
import { karten, pruefeDrei, type Karte, type KartenArt } from "@/lib/saeuren/namen";

const ART: Record<KartenArt, string> = { name: "Säure", formel: "Formel", rest: "Säurerest" };

export function Namen({ fest, setFest }: { fest: string[]; setFest: (f: string[]) => void }) {
  const melden = useSimMelden();
  const [saat, setSaat] = useState(7);
  const [wahl, setWahl] = useState<Karte[]>([]);
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);

  const waehle = (k: Karte) => {
    if (wahl.some(w => w.key === k.key)) return setWahl(wahl.filter(w => w.key !== k.key));
    const neu = [...wahl.filter(w => w.art !== k.art), k];
    setMeldung(null);
    if (neu.length < 3) return setWahl(neu);
    const fehler = pruefeDrei(neu), s = SAEUREN.find(x => x.id === neu.find(n => n.art === "formel")!.saeure)!;
    setWahl([]);
    if (fehler) {
      setMeldung({ ok: false, text: fehler });
      melden.geloest("namen", false, `${neu.map(n => n.text).join(" · ")} passt nicht`);
    } else {
      const text = `${s.name} ${s.formel} bildet ${s.restName} ${s.restFormel}`;
      setFest([...fest, s.id]);
      setMeldung({ ok: true, text });
      melden.geloest("namen", true, text);
    }
  };

  return (
    <section className="card p-4 flex flex-col gap-3">
      <p className="text-sm text-muted">
        Tippe nacheinander drei Karten an, die zusammengehören: Säure, Formel und Säurerest mit dem Namen seiner Salze.
      </p>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {karten(saat).map(k => {
          const gefunden = fest.includes(k.saeure), an = wahl.some(w => w.key === k.key);
          return (
            <li key={k.key}>
              <button type="button" disabled={gefunden} aria-pressed={an} onClick={() => waehle(k)}
                aria-label={`${ART[k.art]}: ${k.text}${k.unten ? ` ${k.unten}` : ""}`}
                className={`w-full h-full min-h-20 rounded-xl border p-2 flex flex-col items-center justify-center gap-0.5 transition ${
                  gefunden ? "border-ok/40 bg-ok/10" : an ? "border-accent bg-accent/15 -translate-y-0.5 shadow-lg" : "border-line bg-surface hover:bg-surface-hover"}`}>
                <span className="text-[0.65rem] uppercase tracking-wide text-muted">{gefunden ? "✓ " : ""}{ART[k.art]}</span>
                <span className={`font-extrabold text-center leading-tight ${k.art === "name" ? "text-sm" : "text-lg"}`}>{k.text}</span>
                {k.unten && <span className="text-xs text-muted">{k.unten}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className={`text-sm font-bold ${meldung?.ok ? "text-ok" : "text-bad"}`}>{meldung?.ok ? `Passt: ${meldung.text}` : meldung ? "Passt nicht." : ""}</p>
      <Tipp text={meldung && !meldung.ok ? meldung.text : null} titel="✋ Noch nicht" />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted">Gefunden: {fest.length} von {SAEUREN.length}</span>
        <button type="button" className="btn-secondary" onClick={() => { setFest([]); setWahl([]); setMeldung(null); setSaat(saat + 1); }}>Neu mischen</button>
      </div>
    </section>
  );
}
