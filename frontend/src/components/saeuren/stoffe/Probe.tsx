"use client";
/** Unbekannte Probe: mit höchstens drei Indikatoren eingrenzen und den pH-Wert schätzen. */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { css, farbe, farbName, INDIKATOR_LISTE, INDIKATOREN, type IndikatorId } from "@/lib/saeuren/indikatoren";
import { besteDrei, eingrenzung, ERLAUBT, HOECHSTENS, neueSaat, probePH, schaetzungGut, zahl } from "@/lib/saeuren/probe";
import { GlasDefs, Labortisch, Reagenzglas } from "../Glas";
import { LABOR } from "../stil";
import { IndikatorKnopf } from "./Geraete";
import { Skala } from "./Skala";

export function Probe() {
  const melden = useSimMelden();
  const [ph, setPh] = useState(() => probePH(neueSaat()));
  const [blicke, setBlicke] = useState<IndikatorId[]>([]);
  const [schaetzung, setSchaetzung] = useState(7);
  const [fertig, setFertig] = useState(false);
  const rest = eingrenzung(blicke, ph);
  const gut = fertig && schaetzungGut(schaetzung, ph);
  const tipp = fertig && !gut
    ? `Du hast ${zahl(schaetzung)} geschätzt, es war ${zahl(ph)}. Nimm als Nächstes einen Indikator, der innerhalb des übrigen Bereichs umschlägt, dann wird der Bereich enger.`
    : null;

  const pruefe = () => {
    setFertig(true);
    melden.geloest("probe", schaetzungGut(schaetzung, ph), `Unbekannte Probe: ${zahl(schaetzung)} geschätzt, pH ${zahl(ph)}`);
  };
  const neu = () => { setPh(probePH(neueSaat())); setBlicke([]); setSchaetzung(7); setFertig(false); };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-fg">Welchen pH-Wert hat die Probe? Du darfst höchstens drei Indikatoren nehmen. Universalindikator und Rotkohlsaft fehlen hier, sie würden den Wert fast sofort verraten.</p>
      <div className="flex flex-col gap-2 overflow-hidden rounded-xl p-2" style={{ background: LABOR.wand }}>
        <svg viewBox="0 0 360 200" role="img" aria-label="Reagenzgläser mit der Probe" className="mx-auto block w-full max-w-lg overflow-visible">
          <GlasDefs />
          <Labortisch b={360} h={200} tisch={160} />
          {Array.from({ length: HOECHSTENS }, (_, i) => {
            const id = blicke[i], x = 72 + i * 92, ton = id ? css(farbe(id, ph)) : "#eaf4fa";
            return (
              <g key={i}>
                {id && <ellipse cx={x + 16} cy={148} rx={26} ry={6} fill={ton} opacity={0.5} />}
                <Reagenzglas x={x} y={34} b={32} h={112} fuell={0.55} farbe={ton} />
                <text x={x + 16} y={176} textAnchor="middle" fontSize={12} fontWeight={800} fill={LABOR.schrift}>{id ? farbName(id, ph) : "?"}</text>
                <text x={x + 16} y={191} textAnchor="middle" fontSize={10} fill={LABOR.leise}>{id ? INDIKATOREN[id].kurz : "Probe"}</text>
              </g>
            );
          })}
        </svg>
        <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
          {INDIKATOR_LISTE.map(i => (
            <IndikatorKnopf key={i.id} ind={i} an={blicke.includes(i.id)}
              gesperrt={fertig || !ERLAUBT.includes(i.id) || blicke.includes(i.id) || blicke.length >= HOECHSTENS}
              klick={() => setBlicke(b => [...b, i.id])} />
          ))}
        </div>
      </div>

      {blicke.length > 0 && (
        <ul aria-label="Deine Blicke" className="text-sm text-fg">
          {blicke.map(id => <li key={id}>{INDIKATOREN[id].name}: <strong>{farbName(id, ph)}</strong></li>)}
        </ul>
      )}
      <Skala bereich={rest} marke={fertig ? { pH: ph, text: `pH ${zahl(ph)}` } : undefined} />
      <p role="status" className="text-sm font-bold text-fg">Noch möglich: pH {zahl(rest[0])} bis {zahl(rest[1])}</p>

      <div className="card flex flex-col gap-3 p-4">
        <label className="label flex flex-wrap items-center gap-3">
          <span>Deine Schätzung: pH {zahl(schaetzung)}</span>
          <input type="range" min={0} max={14} step={0.1} value={schaetzung} disabled={fertig} aria-label="Geschätzter pH der Probe"
            onChange={e => setSchaetzung(Number(e.target.value))} className="min-w-0 flex-1 accent-[var(--accent)]" />
        </label>
        {!fertig
          ? <button type="button" className="btn-primary self-start" onClick={pruefe} disabled={!blicke.length}>Prüfen</button>
          : <button type="button" className="btn-primary self-start" onClick={neu}>Neue Probe</button>}
        {fertig && (
          <div role="status" className="text-sm">
            <p className={`font-bold ${gut ? "text-ok" : "text-bad"}`}>{gut ? "Getroffen." : "Daneben."} Die Probe hat pH {zahl(ph)}.</p>
            <p className="text-muted">Am engsten hätten diese drei eingegrenzt: {besteDrei(ph).map(id => INDIKATOREN[id].name).join(", ")} (pH {eingrenzung(besteDrei(ph), ph).map(zahl).join(" bis ")}).</p>
          </div>
        )}
        <Tipp text={tipp} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {tipp}</p></Tipp>
      </div>
    </div>
  );
}
