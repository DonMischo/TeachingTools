"use client";
import { useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { STOFFE, STRAHLEN, type StoffId, type StrahlId } from "@/lib/klima/strahlen";
import { Buehne, Ergebnis, Farbfeld, RAHMEN } from "./teile";
import { useBuehne } from "./useBuehne";

const ANFANG: StoffId[] = ["n2"];
const GRUPPEN = [{ von: "sonne", name: "Von der Sonne" }, { von: "boden", name: "Vom warmen Boden" }] as const;

export function Ausprobieren() {
  const melden = useSimMelden();
  const [strahl, setStrahl] = useState<StrahlId>("blau");
  const [an, setAn] = useState<StoffId[]>(ANFANG);
  const [zuletzt, setZuletzt] = useState<StoffId | null>(null);
  const gemeldet = useRef(new Set<string>());

  const { leinwand, zaehler, leere, schicke } = useBuehne(ANFANG, neu => {
    const c = neu[strahl];
    if (!c || c.durch + c.gestreut + c.aufgenommen < 20) return;
    const key = `${strahl}|${an.join(",")}`;
    if (gemeldet.current.has(key)) return;
    gemeldet.current.add(key);
    const luft = STOFFE.filter(s => an.includes(s.id)).map(s => s.name).join(", ") || "leere Säule";
    melden.erkundet(`${STRAHLEN.find(s => s.id === strahl)!.kurz} durch ${luft}`, "strahlen");
  });

  const luftWird = (neu: StoffId[]) => {
    const geordnet = STOFFE.filter(s => neu.includes(s.id)).map(s => s.id);
    setAn(geordnet);
    leere(geordnet);
  };
  const schalte = (id: StoffId) => { setZuletzt(id); luftWird(an.includes(id) ? an.filter(x => x !== id) : [...an, id]); };
  const wahl = STRAHLEN.find(s => s.id === strahl)!;
  const stoff = STOFFE.find(s => s.id === zuletzt);

  return (
    <section className={RAHMEN}>
      <Buehne leinwand={leinwand} name={`Luftsäule mit ${wahl.name}`} />
      <div className="flex min-w-0 flex-col gap-3">
        <div data-lexi="strahl-wahl" className="flex flex-col gap-1.5">
          {GRUPPEN.map(g => (
            <div key={g.von} role="group" aria-label={g.name} className="flex flex-wrap items-center gap-1.5">
              <span className="w-full text-xs font-bold text-muted">{g.name}</span>
              {STRAHLEN.filter(s => s.von === g.von).map(s => (
                <button key={s.id} type="button" aria-pressed={s.id === strahl} onClick={() => { setStrahl(s.id); leere(an); }}
                  className={`chip flex items-center gap-1.5 ${s.id === strahl ? "chip-on" : ""}`}>
                  <Farbfeld farbe={s.farbe} />{s.kurz}
                </button>
              ))}
            </div>
          ))}
          <p className="text-xs text-muted">{wahl.name}, Wellenlänge {wahl.welle}: {wahl.satz}.</p>
        </div>
        <div data-lexi="schicken" className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => schicke(strahl, 1)}>Einen schicken</button>
          <button type="button" className="btn-primary" onClick={() => schicke(strahl, 20)}>20 schicken</button>
        </div>
        <div data-lexi="ergebnis">
          <Ergebnis strahl={strahl} an={an} zaehl={zaehler[strahl]} rechne />
        </div>
        <div data-lexi="stoffe" role="group" aria-label="In der Luft" className="flex flex-col gap-1.5">
          <div className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2">
            {STOFFE.map(s => (
              <button key={s.id} type="button" aria-pressed={an.includes(s.id)} onClick={() => schalte(s.id)}
                className={`flex min-w-0 items-center gap-2 rounded-lg border px-2 py-1 text-left text-sm ${an.includes(s.id) ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface text-muted"}`}>
                <span aria-hidden="true">{s.icon}</span>
                <span className="min-w-0 leading-tight"><b>{s.name}</b> <span className="text-xs">{s.formel}</span></span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => luftWird(STOFFE.map(s => s.id))}>Alles an</button>
            <button type="button" className="btn-secondary" onClick={() => { setZuletzt(null); luftWird(ANFANG); }}>Nur N₂ und O₂</button>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3 text-sm">
          {stoff ? (
            <>
              <p className="font-bold">{stoff.name} <span className="font-normal text-muted">({stoff.menge})</span></p>
              <p>{stoff.satz}</p>
            </>
          ) : <p className="text-muted">Schalte einen Stoff ein oder aus. Dann erfährst du hier mehr über ihn.</p>}
        </div>
      </div>
    </section>
  );
}
