"use client";
/** Ein Durchgang im blinden Becken: schauen, dosieren, Schieber öffnen. */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { beckenPH, FENSTER, imFenster, punkte, sterne, type Dosis, type Fall } from "@/lib/saeuren/becken";
import { farbName, INDIKATOREN, type IndikatorId } from "@/lib/saeuren/indikatoren";
import type { BlattProps } from "@/lib/saeuren/sitzung";
import { Aufloesung } from "./Aufloesung";
import { Dosierung, liter } from "./Dosierung";
import { Guckloch, type Blick } from "./Guckloch";
import { Tank } from "./Tank";

export const bestKey = (fall: Fall) => (fall.id.startsWith("zufall") ? "zufall" : fall.id);

export function Spiel({ fall, aendere, nochmal, anderes }: { fall: Fall; aendere: BlattProps["aendere"]; nochmal: () => void; anderes: () => void }) {
  const melden = useSimMelden();
  const [dosen, setDosen] = useState<Dosis[]>([]);
  const [blick, setBlick] = useState<Blick | null>(null);
  const [blicke, setBlicke] = useState(0);
  const [fehl, setFehl] = useState<{ anzahl: number; text: string | null }>({ anzahl: 0, text: null });
  const [ergebnis, setErgebnis] = useState<{ punkte: number; ph: number } | null>(null);
  const [protokoll, setProtokoll] = useState<string[]>([]);
  const notiere = (z: string) => setProtokoll(p => [...p, z]);

  const schaue = (id: IndikatorId) => {
    const ph = beckenPH(fall, dosen);
    setBlick({ id, ph });
    setBlicke(blicke + 1);
    notiere(`Blick ${blicke + 1}: ${INDIKATOREN[id].name} ${farbName(id, ph)}`);
  };
  const dosiere = (d: Dosis) => {
    setDosen([...dosen, d]);
    setBlick(null);
    setFehl({ ...fehl, text: null });
    notiere(`+ ${liter(d.liter)} ${d.stoff === "hcl" ? "Säure" : "Lauge"}`);
  };
  const oeffne = () => {
    const ph = beckenPH(fall, dosen);
    if (imFenster(ph)) {
      const p = punkte({ blicke, dosen: dosen.length, fehlversuche: fehl.anzahl }, fall.frei);
      setErgebnis({ punkte: p, ph });
      setFehl({ ...fehl, text: null });
      notiere("Schieber geöffnet");
      melden.gespielt("becken", p, `${fall.titel}: ${p} Punkte mit ${blicke} Blicken und ${dosen.length} Zugaben`);
      aendere(alt => ({ ...alt, becken: { ...alt.becken, [bestKey(fall)]: Math.max(p, alt.becken[bestKey(fall)] ?? 0) } }));
    } else {
      const text = ph < FENSTER[0] ? "Noch zu sauer" : "Noch zu basisch";
      setFehl({ anzahl: fehl.anzahl + 1, text });
      notiere(`Schieber blieb zu: ${text.toLowerCase()}`);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold">{fall.icon} {fall.titel}</h2>
          <p className="text-sm text-muted">{fall.text} Erlaubt ist pH {FENSTER[0].toLocaleString("de-DE")} bis {FENSTER[1]}.</p>
        </div>
        <button type="button" className="btn-secondary" onClick={anderes}>Anderes Becken</button>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        <div className="flex flex-col gap-4 min-w-0">
          <Tank dosen={dosen} deckel={!ergebnis} offenPH={ergebnis?.ph ?? null} letzteDosis={dosen[dosen.length - 1] ?? null}
            schieber={ergebnis ? "offen" : fehl.text ? "abgewiesen" : "zu"} versuch={fehl.anzahl} />

          {ergebnis ? (
            <section className="card p-4 flex flex-col gap-3 border-ok/40">
              <p role="status" className="font-extrabold text-ok">Der Schieber ist offen: pH {ergebnis.ph.toLocaleString("de-DE", { maximumFractionDigits: 1 })}. Die Fische schwimmen weiter.</p>
              <p className="text-lg font-bold">
                {ergebnis.punkte} Punkte <span className="text-accent" aria-label={`${sterne(ergebnis.punkte)} von 3 Sternen`}>{"★".repeat(sterne(ergebnis.punkte))}{"☆".repeat(3 - sterne(ergebnis.punkte))}</span>
              </p>
              <Aufloesung fall={fall} dosen={dosen} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary" onClick={nochmal}>Noch einmal</button>
                <button type="button" className="btn-secondary" onClick={anderes}>Anderes Becken</button>
              </div>
            </section>
          ) : (
            <>
              <Dosierung mengen={fall.mengen} onDosis={dosiere} />
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="btn-primary" onClick={oeffne}>Schieber öffnen</button>
                <p role="status" className="text-sm font-bold text-bad">
                  {fehl.text ? `${fehl.text}! Der Schieber geht wieder zu, die Fische drehen ab.` : ""}
                </p>
              </div>
              <Tipp text={fehl.text ? fall.hinweis : null} titel="✋ Noch nicht" />
            </>
          )}
        </div>

        <div className="flex flex-col gap-4 min-w-0">
          <Guckloch indikatoren={fall.indikatoren} blick={blick} onBlick={schaue} gesperrt={!!ergebnis} />
          <section className="card p-4 flex flex-col gap-2">
            <h3 className="font-bold">Protokoll</h3>
            <p className="text-xs text-muted">Blicke: {blicke} · Zugaben: {dosen.length} · Fehlversuche: {fehl.anzahl}</p>
            {protokoll.length ? (
              <ol reversed className="max-h-48 overflow-y-auto text-sm flex flex-col gap-0.5" tabIndex={0} aria-label="Protokoll, neueste zuerst">
                {protokoll.map((z, i) => <li key={i}>{z}</li>).reverse()}
              </ol>
            ) : <p className="text-sm text-muted">Schau zuerst durch das Guckloch.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
