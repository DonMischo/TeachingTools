"use client";
/** Teil B »Badewanne«: CO₂ von 1750 bis 2200, ein eigener Plan für den Ausstoß und drei Fragen mit Vermutung. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { AUSSTOSS_JETZT, bei, ENDE, FRAGEN, hoechste, JETZT, T_JE_PPM, verlauf, type Plan } from "@/lib/klima/zukunft";
import { flaeche, useTakt } from "../useTakt";
import { Kurve, type Groesse } from "./Kurve";
import { zeichneWanne, type Wannenbild } from "./zeichne";

const JAHRE_JE_SEKUNDE = 30;
/** Anfangs etwas mehr als heute, damit keine Frage schon beantwortet ist */
const START: Plan = { bis: 2050, ziel: 130 };

export const WAHL: Record<string, { wahl: string[]; richtig: number; hinweis: string }> = {
  halten: { wahl: ["Das CO₂ bleibt, wie es ist", "Das CO₂ steigt weiter", "Das CO₂ sinkt wieder"], richtig: 1,
    hinweis: "Zieh den Punkt auf die Höhe von heute: Ziel 100 %." },
  null: { wahl: ["CO₂ und Temperatur gehen rasch zurück", "Beide steigen weiter", "Das CO₂ sinkt langsam, die Temperatur bleibt fast gleich"], richtig: 2,
    hinweis: "Stell das Ziel auf 0 % und das Jahr auf 2050." },
  zwei: { wahl: ["Null muss um 2050 erreicht sein", "Null um 2080 reicht noch", "Null um 2120 reicht noch"], richtig: 1,
    hinweis: "Stell das Ziel auf 0 %. Verschieb dann nur das Jahr und sieh dir die höchste Temperatur an." },
};

export function Wanne({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [plan, setPlan] = useState<Plan>(START);
  const [jahr, setJahr] = useState(JETZT);
  const [spielt, setSpielt] = useState(false);
  const [groesse, setGroesse] = useState<Groesse>("ausstoss");
  const [nummer, setNummer] = useState(0);
  const [tipps, setTipps] = useState<Record<string, number>>({});
  const [geloest, setGeloest] = useState<string[]>([]);
  const [versuche, setVersuche] = useState(0);
  const [hilfe, setHilfe] = useState(false);
  const uhr = useRef(JETZT), zeit = useRef(0), gemeldet = useRef(new Set<string>());
  const leinwand = useRef<HTMLCanvasElement>(null);

  const v = useMemo(() => verlauf(plan), [plan]);
  /** Stand in einem Jahr; 2025 zeigt den Zufluss des laufenden Jahres. */
  const stand = useCallback((j: number): Omit<Wannenbild, "zeit"> => {
    const n = Math.max(1751, j === JETZT ? JETZT + 1 : Math.floor(j)), a = bei(v, n);
    return { ppm: bei(v, j).co2, ausstoss: a.ausstoss, abfluss: a.ausstoss - (a.co2 - bei(v, n - 1).co2) * T_JE_PPM };
  }, [v]);
  const male = useCallback((j: number) => {
    const f = flaeche(leinwand.current);
    if (f) zeichneWanne(f.g, f.b, f.h, { ...stand(j), zeit: zeit.current });
  }, [stand]);
  useEffect(() => { male(jahr); }, [male, jahr]);
  useEffect(() => {
    const c = leinwand.current;
    if (!c || typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(() => male(uhr.current));
    o.observe(c);
    return () => o.disconnect();
  }, [male]);

  // Hahn und Abfluss laufen immer, die Jahre nur beim Abspielen.
  useTakt(dt => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    zeit.current += dt;
    if (!spielt) male(uhr.current);
  });
  useTakt(dt => {
    uhr.current = Math.min(ENDE, uhr.current + dt * JAHRE_JE_SEKUNDE);
    setJahr(Math.floor(uhr.current));
    male(uhr.current);
    if (uhr.current >= ENDE) setSpielt(false);
  }, spielt);

  const gehe = (j: number) => { uhr.current = j; setJahr(j); };
  const spiele = () => {
    if (!spielt && uhr.current >= ENDE) gehe(1750);
    setSpielt(!spielt);
  };

  const frage = FRAGEN[nummer], wahl = WAHL[frage.id];
  const tipp = tipps[frage.id];
  const fertig = geloest.includes(frage.id);
  const spitze = hoechste(v).temperatur;

  const pruefe = (p: Plan, vermutet: number | undefined) => {
    if (vermutet === undefined || gemeldet.current.has(frage.id)) return;
    if (!frage.erfuellt(p, verlauf(p))) return;
    gemeldet.current.add(frage.id);
    setGeloest(g => [...g, frage.id]);
    melden.geloest("zukunft", vermutet === wahl.richtig, `${frage.titel}: ${wahl.wahl[vermutet]}`);
    aendere(alt => ({ ...alt, geloest: dazu(alt.geloest, `zukunft:${frage.id}`) }));
  };
  const stelle = (p: Plan) => { setPlan(p); pruefe(p, tipp); };
  const zaehle = () => setVersuche(n => n + 1);
  const vermute = (i: number) => {
    setTipps({ ...tipps, [frage.id]: i });
    setVersuche(0); setHilfe(false);
    pruefe(plan, i);
  };

  useHilfeAngebot({
    wann: tipp !== undefined && !fertig && versuche >= 8,
    schluessel: `klima-zukunft-${frage.id}`,
    text: "Noch nicht ganz. Willst du einen Hinweis?",
    ja: "Ja, einen Hinweis",
    onJa: () => setHilfe(true),
  });

  const rueck = frage.id !== "zwei" || tipp === undefined || fertig ? null
    : plan.ziel !== 0 ? "Stell das Ziel auf genau 0 %."
      : spitze >= 2 ? `Höchstens ${z(spitze, 2)} °C: zu spät.` : `Höchstens ${z(spitze, 2)} °C: zu früh, es geht noch später.`;
  const jetzt = stand(jahr), temperatur = bei(v, jahr).temperatur;
  const zielText = `${z(plan.ziel, 0)} % von heute (${z((AUSSTOSS_JETZT * plan.ziel) / 100, 0)} Mrd. t)`;

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        <section className="card overflow-hidden" data-lexi="wanne" aria-label="Badewanne">
          <canvas ref={leinwand} role="img" aria-label="Badewanne: Der Hahn ist der Ausstoß, der Wasserstand das CO₂, der Abfluss führt zu Meer und Pflanzen"
            className="block w-full aspect-[4/3] max-h-110" />
          <dl className="grid grid-cols-3 gap-2 px-3 pt-2 text-center">
            {([["Hahn: Ausstoß", `${z(jetzt.ausstoss, 0)}`, "Mrd. t im Jahr"],
              ["Wasserstand: CO₂", `${z(jetzt.ppm, 0)}`, "ppm"],
              [jetzt.abfluss < 0 ? "Meer und Pflanzen geben ab" : "Abfluss: Meer und Pflanzen", `${z(Math.abs(jetzt.abfluss), 0)}`, "Mrd. t im Jahr"]] as const).map(([k, w, e]) => (
              <div key={k}>
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="font-black tabular-nums">{w} <span className="text-xs font-normal text-muted">{e}</span></dd>
              </div>
            ))}
          </dl>
          <div className="flex items-center gap-2 p-3">
            <button type="button" className="btn-primary" onClick={spiele}>{spielt ? "⏸ Halt" : "▶ Abspielen"}</button>
            <input type="range" aria-label="Jahr" min={1750} max={ENDE} value={jahr} onChange={e => { setSpielt(false); gehe(Number(e.target.value)); }} className="accent-accent flex-1 min-w-0" />
            <span className="w-12 text-right font-black tabular-nums">{jahr}</span>
          </div>
          <p className="px-3 pb-3 text-xs text-muted">Vereinfachtes Modell. Die Wirklichkeit streut: Bei gleichem CO₂ kann es auch ein Drittel mehr oder weniger warm werden.</p>
        </section>
      </div>

      <div className="flex flex-col gap-3">
        <section className="card p-3 flex flex-col gap-2" data-lexi="kurve" aria-label="Kurven">
          <div role="group" aria-label="Kurve" className="flex flex-wrap items-center gap-1.5">
            {([["ausstoss", "Ausstoß"], ["co2", "CO₂"], ["temperatur", "Temperatur"]] as const).map(([id, name]) => (
              <button key={id} type="button" aria-pressed={groesse === id} className={`chip ${groesse === id ? "chip-on" : ""}`} onClick={() => setGroesse(id)}>{name}</button>
            ))}
            <span className="ml-auto text-sm tabular-nums">{jahr}: +{z(Math.max(0, temperatur), 1)} °C</span>
          </div>
          <Kurve groesse={groesse} v={v} plan={plan} jahr={jahr} setze={setPlan} fertig={p => { stelle(p); zaehle(); }} />
          <p className="text-xs text-muted">
            {groesse === "ausstoss" ? "Zieh den weißen Punkt: Wann erreicht der Ausstoß welches Ziel? (Milliarden Tonnen CO₂ im Jahr)"
              : groesse === "co2" ? "Bis 2025 gemessen (Punkte), danach dein Plan (gestrichelt). Angabe in ppm."
                : "Erwärmung seit 1850 bis 1900 in °C. Punkte: gemessen. Gestrichelt: dein Plan."}
          </p>
          <div data-lexi="plan" className="grid gap-x-3 sm:grid-cols-2" onPointerUp={zaehle} onKeyUp={zaehle}>
            <label className="text-sm">
              <span className="block font-bold">Ziel: {zielText}</span>
              <input type="range" aria-label="Ziel des Ausstoßes" min={-20} max={200} value={plan.ziel} onChange={e => stelle({ ...plan, ziel: Number(e.target.value) })} className="accent-accent w-full" />
            </label>
            <label className="text-sm">
              <span className="block font-bold">Erreicht im Jahr {plan.bis}</span>
              <input type="range" aria-label="Zieljahr" min={2030} max={2150} value={plan.bis} onChange={e => stelle({ ...plan, bis: Number(e.target.value) })} className="accent-accent w-full" />
            </label>
          </div>
        </section>

        <section className="card p-3 flex flex-col gap-2" data-lexi="frage" aria-label="Frage">
          <div role="group" aria-label="Frage wählen" className="flex flex-wrap gap-1.5">
            {FRAGEN.map((f, i) => (
              <button key={f.id} type="button" aria-pressed={i === nummer} className={`chip ${i === nummer ? "chip-on" : ""}`}
                onClick={() => { setNummer(i); setVersuche(0); setHilfe(false); }}>
                {f.titel}{fortschritt.geloest.includes(`zukunft:${f.id}`) ? " ✓" : ""}
              </button>
            ))}
          </div>
          <p className="text-sm">{frage.frage}</p>
          <div role="group" aria-label="Deine Vermutung" className="flex flex-wrap gap-1.5">
            {tipp !== undefined ? <p className="text-sm">Du vermutest: <b>{wahl.wahl[tipp]}</b></p> : wahl.wahl.map((t, i) => (
              <button key={t} type="button" onClick={() => vermute(i)} className="chip text-left whitespace-normal">{t}</button>
            ))}
          </div>
          {tipp !== undefined && !fertig && <p className="text-sm text-muted">Jetzt probier es aus: Stell deinen Plan ein.</p>}
          {rueck && <p className="text-sm font-bold text-warn">{rueck}</p>}
          {fertig && tipp !== undefined && (
            <div role="status" className="rounded-xl border border-line bg-surface p-2 text-sm flex flex-col gap-1">
              <p className={`font-black ${tipp === wahl.richtig ? "text-ok" : "text-warn"}`}>
                {tipp === wahl.richtig ? "Deine Vermutung stimmt." : `Anders als vermutet: ${wahl.wahl[wahl.richtig]}.`}
              </p>
              <p>{frage.merke}</p>
            </div>
          )}
          {!fertig && <Tipp text={hilfe ? wahl.hinweis : null} />}
        </section>
      </div>
    </div>
  );
}
