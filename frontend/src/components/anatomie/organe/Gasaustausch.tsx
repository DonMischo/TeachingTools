"use client";
/** Blatt »Gasaustausch«: drei Vergrößerungen, Diffusion im Lungenbläschen, Luft-Tafel und Fragen. */
import { useRef, useState } from "react";
import { Blatt, Chips, Schieber } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { mitTeilchen, punktbild, zeichneBlaeschen, zeichneLungenbaum, zeichneTraube } from "@/lib/anatomie/lunge/bildGas";
import { anfang, schritt, zahlIn, type Zustand } from "@/lib/anatomie/lunge/diffusion";
import { FRAGEN } from "@/lib/anatomie/lunge/fragen";
import { name, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";

const STUFEN = [
  ["lunge", "1 Lunge"], ["traube", "2 Bläschentraube"], ["blaeschen", "3 Ein Bläschen"],
] as const;
type Stufe = (typeof STUFEN)[number][0];

const TEXT: Record<Stufe, string> = {
  lunge: "Die Luftröhre teilt sich in zwei Hauptbronchien. Diese verzweigen sich in der Lunge wie ein Baum, mehr als 20-mal.",
  traube: "An den feinsten Ästen, den Bronchiolen, sitzen die Lungenbläschen wie Trauben. Ein dichtes Netz aus Haargefäßen umspannt sie: Blau kommt das Blut an, rot fließt es ab.",
  blaeschen: "Zwischen Luft und Blut liegt nur eine hauchdünne Wand. Die Teilchen bewegen sich zufällig. Mehr davon gehen dorthin, wo es weniger gibt: Das heißt Diffusion.",
};
const TEILE_JE: Record<Stufe, string[]> = {
  lunge: ["trachea", "bronchus-principalis", "arbor-bronchialis"],
  traube: ["bronchiolus", "alveolus", "vas-capillare"],
  blaeschen: ["alveolus", "paries-alveolaris", "vas-capillare", "erythrocytus"],
};

const LUFT = [
  ["Stickstoff", "78 %", "78 %"], ["Sauerstoff", "21 %", "17 %"], ["Kohlenstoffdioxid", "0,04 %", "4 %"], ["Rest (Edelgase)", "1 %", "1 %"],
];

const TEMPO = { voll: 1, zeitlupe: 0.25 } as const;
/** Ein Zustand, in dem schon eine Weile Blut geflossen ist. */
export const eingelaufen = () => {
  let s = anfang(7);
  for (let i = 0; i < 80; i++) s = schritt(s, { strom: 3, anhalten: false });
  return s;
};

const bilder: Record<Stufe, () => ReturnType<typeof zeichneTraube>> = {
  lunge: () => gemerkt("gas-lunge", zeichneLungenbaum),
  traube: () => gemerkt("gas-traube", zeichneTraube),
  blaeschen: () => gemerkt("gas-blaeschen", zeichneBlaeschen),
};

function Fragen() {
  const melden = useSimMelden();
  const [wahl, setWahl] = useState<(number | null)[]>(() => FRAGEN.map(() => null));
  const tippe = (f: number, a: number) => {
    const neu = wahl.map((w, i) => (i === f ? a : w));
    setWahl(neu);
    if (neu.some(w => w === null)) return;
    const ok = neu.every((w, i) => w === FRAGEN[i].richtig);
    melden.geloest("gasaustausch", ok, ok ? "Fragen zum Gasaustausch richtig beantwortet" : "Fragen zum Gasaustausch noch nicht alle richtig");
  };
  return (
    <section aria-label="Aufgaben" className="card p-4 flex flex-col gap-4">
      <h3 className="font-black">Verstanden? Tippe an.</h3>
      {FRAGEN.map((f, i) => (
        <fieldset key={f.frage} className="flex flex-col gap-2">
          <legend className="text-sm font-bold mb-2">{i + 1}. {f.frage}</legend>
          <div className="flex flex-wrap gap-2">
            {f.antworten.map((a, n) => (
              <button key={a} type="button" aria-pressed={wahl[i] === n} onClick={() => tippe(i, n)}
                className={`chip min-h-10 text-left ${wahl[i] === n ? "chip-on" : ""}`}>{a}</button>
            ))}
          </div>
          {wahl[i] !== null && (
            <p role="status" className={`text-sm ${wahl[i] === f.richtig ? "text-ok" : "text-warn"}`}>
              {wahl[i] === f.richtig ? `Richtig. ${f.grund}` : `Noch nicht. ${f.falsch[wahl[i]]}`}
            </p>
          )}
        </fieldset>
      ))}
    </section>
  );
}

export default function Gasaustausch() {
  const { namen } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [stufe, setStufe] = useState<Stufe>("lunge");
  const [zustand, setZustand] = useState<Zustand>(eingelaufen);
  const [strom, setStrom] = useState(3);
  const [anhalten, setAnhalten] = useState(false);
  const [tempo, setTempo] = useState<keyof typeof TEMPO>("voll");
  const [pause, setPause] = useState(() => wenigBewegung());
  const [rest, setRest] = useState(0);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);

  const gemeldet = useRef(false);
  const weiter = (n: number) => setZustand(s => {
    let neu = s;
    for (let i = 0; i < n; i++) neu = schritt(neu, { strom, anhalten });
    return neu;
  });
  // In der Zeitlupe kommt nur jeder vierte Takt zum Zug.
  const ref = useTakt(() => {
    const summe = rest + TEMPO[tempo];
    setRest(summe % 1);
    if (summe >= 1) weiter(1);
  }, stufe === "blaeschen" && !pause);

  const bild = stufe === "blaeschen" ? mitTeilchen(bilder.blaeschen(), zustand) : bilder[stufe]();
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={STUFEN} gewaehlt={stufe} setze={s => {
        setStufe(s);
        setGewaehlt(null);
        if (s !== "blaeschen" || gemeldet.current) return;
        gemeldet.current = true;
        melden.erkundet("Gasaustausch am Lungenbläschen angesehen", "gasaustausch");
      }} />
      <Blatt bild={<>
        <Buehne bild={bild} name={STUFEN.find(s => s[0] === stufe)![1].slice(2)} onTipp={waehle} />
        {stufe === "blaeschen" && (
          <ul aria-label="Legende" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <li className="flex items-center gap-1"><span className="w-4"><Leinwand bild={gemerkt("gas-o2", () => punktbild("o2"))} name="Punkt für Sauerstoff" maxStufe={3} /></span>Sauerstoff (O₂): hellrote Punkte</li>
            <li className="flex items-center gap-1"><span className="w-4"><Leinwand bild={gemerkt("gas-co2", () => punktbild("co2"))} name="Punkt für Kohlenstoffdioxid" maxStufe={3} /></span>Kohlenstoffdioxid (CO₂): blaugraue Punkte</li>
            <li>Blutkörperchen: dunkel ohne, hellrot mit Sauerstoff. Das Blut fließt von links nach rechts.</li>
          </ul>
        )}
      </>}>
        <p className="text-sm">{TEXT[stufe]}</p>
        <div aria-label="Zu sehen" className="flex flex-wrap gap-2">
          {TEILE_JE[stufe].map(id => (
            <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
              className={`chip min-h-10 ${gewaehlt?.teil === id ? "chip-on" : ""}`}>{name(teil(id), namen)}</button>
          ))}
        </div>
        {stufe === "blaeschen" && (
          <>
            <Schieber name="Wie schnell strömt das Blut?" anzeige={strom <= 2 ? "langsam" : strom >= 6 ? "schnell" : "mittel"}
              wert={strom} setze={setStrom} min={1} max={8} />
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={anhalten} onClick={() => setAnhalten(!anhalten)}
                className={`chip min-h-10 ${anhalten ? "chip-on" : ""}`}>Luft anhalten</button>
              <button type="button" aria-pressed={tempo === "zeitlupe"} onClick={() => setTempo(tempo === "voll" ? "zeitlupe" : "voll")}
                className={`chip min-h-10 ${tempo === "zeitlupe" ? "chip-on" : ""}`}>Zeitlupe</button>
              <button type="button" className="btn-primary min-h-10" onClick={() => setPause(!pause)}>{pause ? "▶ Weiter" : "⏸ Anhalten"}</button>
              <button type="button" className="btn-secondary min-h-10" onClick={() => { setPause(true); weiter(3); }}>⏭ Schritt</button>
            </div>
            <p role="status" aria-live="off" className="text-sm font-bold">
              Im Bläschen: {zahlIn(zustand, "o2", "bläschen")} O₂ und {zahlIn(zustand, "co2", "bläschen")} CO₂.
              Ins Blut gewandert: {zustand.netto.o2} O₂, hinaus: {zustand.netto.co2} CO₂.
            </p>
            {anhalten && <p className="text-sm text-warn">Keine frische Luft: Sauerstoff wird weniger, Kohlenstoffdioxid mehr. Der Austausch wird langsamer.</p>}
          </>
        )}
      </Blatt>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      <section aria-label="Luft im Vergleich" className="card p-4 flex flex-col gap-2">
        <h3 className="font-black">Eingeatmete Luft und ausgeatmete Luft</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted"><th scope="col" className="py-1">Gas</th><th scope="col">ein</th><th scope="col">aus</th></tr>
          </thead>
          <tbody>
            {LUFT.map(([gas, ein, aus]) => (
              <tr key={gas} className="border-t border-line"><th scope="row" className="py-1 text-left font-bold">{gas}</th><td>{ein}</td><td>{aus}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted">Gerundete Werte, ohne Wasserdampf.</p>
        <p className="text-sm">Etwa 300 bis 500 Millionen Lungenbläschen, zusammen rund 100 m² Oberfläche. Die Wand zwischen Luft und Blut ist unter 1 µm dünn (weniger als 0,001 mm).</p>
      </section>

      <Fragen />
    </div>
  );
}
