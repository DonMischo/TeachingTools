"use client";
/** Verdünnungsreihe im Ständer: immer 1 mL weitergeben und mit 9 mL Wasser auffüllen. */
import { useRef, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { css, farbe, farbName, INDIKATOREN, type IndikatorId } from "@/lib/saeuren/indikatoren";
import { STOFFE, type StoffId } from "@/lib/saeuren/stoffe";
import { reihe } from "@/lib/saeuren/wuerfel";
import { GlasDefs, Labortisch, Reagenzglas } from "../Glas";
import { LABOR } from "../stil";
import { useTakt } from "../useTakt";

const GLAESER = 8;
const LOESUNGEN: StoffId[] = ["hcl", "essig", "naoh"];
const TIPPS = ["unter 7", "genau 7", "über 7"] as const;
const x = (i: number) => 14 + i * 43;
const stellen = (ph: number) => ph.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function Verduennen() {
  const melden = useSimMelden();
  const [stoff, setStoff] = useState<StoffId>("hcl");
  const [ind, setInd] = useState<IndikatorId>("universal");
  const [voll, setVoll] = useState(1);
  const [gemessen, setGemessen] = useState(0);
  const [vorher, setVorher] = useState<(typeof TIPPS)[number] | null>(null);
  const [t, setT] = useState(1);
  const zeit = useRef(1);
  useTakt(dt => { zeit.current = Math.min(1, zeit.current + dt / 1.2); setT(zeit.current); }, t < 1);

  const werte = reihe(stoff, 0.1, GLAESER);
  const lauge = STOFFE[stoff].art === "base";
  const richtig = lauge ? "über 7" : "unter 7";
  const fragt = voll === 6 && !vorher;
  const fertig = voll === GLAESER;
  const erklaerung = `In Glas 8 ist der pH ${stellen(werte[7])}, ganz nah an 7. ${lauge ? "Eine Lauge wird durch Wasser nie sauer" : "Eine Säure wird durch Wasser nie basisch"}: Irgendwann zählen die Ionen aus dem Wasser selbst mehr als deine.`;
  const tipp = fertig && vorher !== richtig ? `Du hast »${vorher}« gesagt. ${erklaerung}` : null;

  const neu = (s: StoffId) => { setStoff(s); setVoll(1); setGemessen(0); setVorher(null); zeit.current = 1; setT(1); };
  const weiter = () => {
    setVoll(voll + 1);
    zeit.current = 0; setT(0);
    if (voll + 1 === GLAESER) melden.geloest("zehn", vorher === richtig, `Verdünnen mit ${STOFFE[stoff].loesung}: Glas 8 »${vorher}« vorhergesagt`);
  };

  // Die Pipette holt aus dem vorigen Glas und bringt es ins neue.
  const weg = Math.min(1, Math.max(0, (t - 0.2) / 0.45));
  const px = x(voll - 2) + 13 + weg * 43, py = 62 - Math.sin(weg * Math.PI) * 26;
  const fuell = (i: number) => (i >= voll ? 0 : i === voll - 1 && t < 1 ? 0.6 * Math.max(0, (t - 0.65) / 0.35) : 0.6);

  return (
    <section aria-labelledby="verd-titel" className="card flex flex-col gap-3 p-3 sm:p-4">
      <h2 id="verd-titel" className="text-lg font-bold text-fg">Verdünnen</h2>
      <p className="text-sm text-muted">Glas 1 enthält die Lösung mit 0,1 mol/L. Jedes weitere Glas ist zehnmal stärker verdünnt.</p>
      <div role="group" aria-label="Lösung" className="flex flex-wrap gap-2">
        {LOESUNGEN.map(s => <button key={s} type="button" className={`chip ${s === stoff ? "chip-on" : ""}`} aria-pressed={s === stoff} onClick={() => neu(s)}>{STOFFE[s].loesung}</button>)}
      </div>
      <div role="group" aria-label="Indikator" className="flex flex-wrap gap-2">
        {(["universal", "rotkohl"] as const).map(i => <button key={i} type="button" className={`chip ${i === ind ? "chip-on" : ""}`} aria-pressed={i === ind} onClick={() => setInd(i)}>{INDIKATOREN[i].name}</button>)}
      </div>
      <div className="overflow-hidden rounded-xl p-1" style={{ background: LABOR.wand }}>
        <svg viewBox="0 0 360 230" role="img" aria-label={`Ständer mit ${GLAESER} Reagenzgläsern, ${voll} gefüllt`} className="mx-auto block w-full max-w-3xl overflow-visible">
          <GlasDefs />
          <Labortisch b={360} h={230} tisch={196} platte={{ x: 6, y: 8 }} />
          {werte.map((w, i) => {
            const ton = css(farbe(ind, w));
            return (
              <g key={i}>
                {fuell(i) > 0 && <ellipse cx={x(i) + 13} cy={182} rx={20} ry={5} fill={ton} opacity={0.55} />}
                <Reagenzglas x={x(i)} y={70} b={26} h={108} fuell={fuell(i)} farbe={ton} />
                <text x={x(i) + 13} y={211} textAnchor="middle" fontSize={11} fontWeight={800} fill={LABOR.schrift}>{i + 1}</text>
                {i < gemessen && <text x={x(i) + 13} y={225} textAnchor="middle" fontSize={11} fontWeight={800} fill={LABOR.akzent}>{stellen(w)}</text>}
              </g>
            );
          })}
          <rect x={6} y={118} width={348} height={9} rx={4} fill={LABOR.metall} opacity={0.85} />
          <rect x={6} y={182} width={348} height={12} rx={4} fill={LABOR.metall} />
          {t < 1 && (
            <g aria-hidden>
              <ellipse cx={px} cy={py - 34} rx={6} ry={8} fill="#d9574c" />
              <path d={`M ${px - 4} ${py - 28} h 8 v 22 l -3 14 h -2 l -3 -14 Z`} fill="rgb(255 255 255 / 0.6)" stroke="#5d7c8e" />
              {t > 0.2 && t < 0.75 && <path d={`M ${px - 3} ${py - 14} h 6 v 8 l -2 10 h -2 l -2 -10 Z`} fill={css(farbe(ind, werte[voll - 2]))} />}
              {t > 0.65 && <path d={`M ${px} ${py + 14 + (t - 0.65) * 150} q 4 7 0 9 q -4 -2 0 -9 Z`} fill={css(farbe(ind, werte[voll - 2]))} />}
            </g>
          )}
        </svg>
      </div>
      <ul aria-label="Gläser" className="grid grid-cols-2 gap-x-3 text-xs text-muted sm:grid-cols-4">
        {werte.slice(0, voll).map((w, i) => <li key={i}>Glas {i + 1}: {farbName(ind, w)}{i < gemessen && `, pH ${stellen(w)}`}</li>)}
      </ul>
      {fragt && (
        <div role="group" aria-label="Deine Vorhersage" className="flex flex-wrap items-center gap-2 rounded-lg border border-info/40 bg-info/10 p-3">
          <p className="w-full text-sm font-bold text-info">Was zeigt Glas 8: unter 7, genau 7, über 7?</p>
          {TIPPS.map(v => <button key={v} type="button" className="btn-secondary" onClick={() => setVorher(v)}>{v}</button>)}
        </div>
      )}
      {vorher && !fertig && <p className="text-sm text-muted">Deine Vorhersage für Glas 8: {vorher}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={weiter} disabled={fertig || fragt}>1 mL weitergeben, mit 9 mL Wasser auffüllen</button>
        <button type="button" className="btn-secondary" onClick={() => setGemessen(voll)}>pH messen</button>
        {voll > 1 && <button type="button" className="btn-secondary" onClick={() => neu(stoff)}>Von vorn</button>}
      </div>
      {fertig && (
        <p role="status" className={`text-sm font-bold ${vorher === richtig ? "text-ok" : "text-bad"}`}>
          {vorher === richtig ? `Richtig vorhergesagt. ${erklaerung}` : "Deine Vorhersage stimmt nicht."}
        </p>
      )}
      <Tipp text={tipp} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {tipp}</p></Tipp>
    </section>
  );
}
