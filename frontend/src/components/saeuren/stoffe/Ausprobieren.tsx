"use client";
/** Regal mit Alltagsflüssigkeiten, Becherglas vor der Leuchtplatte, sechs Indikatoren und die pH-Skala. */
import { useRef, useState } from "react";
import { bereich, css, farbe, farbName, INDIKATOR_LISTE, INDIKATOREN, type IndikatorId } from "@/lib/saeuren/indikatoren";
import { zahl } from "@/lib/saeuren/probe";
import { ALLTAG, sauerOderBasisch } from "@/lib/saeuren/stoffe";
import { Becherglas, GlasDefs, Labortisch } from "../Glas";
import { LABOR } from "../stil";
import { useTakt } from "../useTakt";
import { IndikatorKnopf, Pipette } from "./Geraete";
import { Skala } from "./Skala";

type Lage = ReturnType<typeof sauerOderBasisch>;
const LAGEN: Lage[] = ["sauer", "neutral", "basisch"];
const DUNKEL = ["cola", "kaffee", "blut", "saft"];

export function Ausprobieren() {
  const [stoffId, setStoff] = useState("zitrone");
  const [ind, setInd] = useState<IndikatorId | null>(null);
  const [gemessen, setGemessen] = useState<string[]>([]);
  const [meter, setMeter] = useState(false);
  const [proben, setProben] = useState<Record<string, IndikatorId[]>>({});
  const [tipp, setTipp] = useState<Record<string, Lage>>({});
  const [t, setT] = useState(1);
  const zeit = useRef(1);
  useTakt(dt => { zeit.current = Math.min(1, zeit.current + dt); setT(zeit.current); }, t < 1);

  const stoff = ALLTAG.find(a => a.id === stoffId)!;
  const lage = sauerOderBasisch(stoff.pH), geprueft = gemessen.includes(stoffId);
  const knapp = lage !== "neutral" && Math.abs(stoff.pH - 7) < 0.6;
  const merke = () => setGemessen(g => (g.includes(stoffId) ? g : [...g, stoffId]));
  const waehle = (id: string) => { setStoff(id); setInd(null); setMeter(false); zeit.current = 1; setT(1); };
  const tropfe = (id: IndikatorId) => {
    setInd(id); zeit.current = 0; setT(0);
    setProben(p => ({ ...p, [stoffId]: [...(p[stoffId] ?? []).filter(x => x !== id), id] }));
    if (id === "universal") merke();
  };
  const gefaerbt = ind && t > 0.6;
  const ton = ind ? css(farbe(ind, stoff.pH)) : "";

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Regal mit Flüssigkeiten" className="grid grid-cols-4 gap-x-1 gap-y-2 rounded-xl p-2 sm:grid-cols-8" style={{ background: LABOR.wand }}>
        {ALLTAG.map(a => (
          <button key={a.id} type="button" onClick={() => waehle(a.id)} aria-pressed={a.id === stoffId}
            className="flex min-w-0 flex-col items-center justify-end rounded-t-lg px-0.5 pt-1 transition hover:-translate-y-0.5"
            style={{ borderBottom: `5px solid ${a.id === stoffId ? LABOR.akzent : LABOR.linie}`, background: a.id === stoffId ? LABOR.wandHell : "transparent", color: LABOR.schrift }}>
            <span aria-hidden className="relative mb-1 grid h-12 w-9 place-items-end justify-center rounded-b-lg rounded-t-md pb-1 text-xl"
              style={{ background: `linear-gradient(180deg, rgb(255 255 255 / 0.12) 25%, ${a.farbe} 25%)`, border: `1px solid ${LABOR.glas}`, boxShadow: "inset 5px 0 6px rgb(255 255 255 / 0.35), inset -4px 0 6px rgb(0 0 0 / 0.2)" }}>
              <span style={{ textShadow: "0 0 6px rgb(0 0 0 / 0.7)" }}>{a.icon}</span>
            </span>
            <span className="w-full hyphens-auto break-words text-center text-[11px] font-bold leading-tight" lang="de">{a.name}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-2 overflow-hidden rounded-xl p-2" style={{ background: LABOR.wand }}>
          <svg viewBox="0 0 360 270" role="img" className="mx-auto block w-full max-w-lg overflow-visible"
            aria-label={`Becherglas mit ${stoff.name}${ind ? `, gefärbt mit ${INDIKATOREN[ind].name}: ${farbName(ind, stoff.pH)}` : ""}`}>
            <GlasDefs />
            <Labortisch b={360} h={270} tisch={236} />
            <ellipse cx={180} cy={238} rx={80} ry={7} fill={gefaerbt ? ton : stoff.farbe} opacity={0.45} />
            <Becherglas x={115} y={96} b={130} h={140} fuell={0.62} farbe={gefaerbt ? ton : stoff.farbe} />
            {ind && <Pipette x={180} y={72} ziel={145} t={t} farbe={ind === "phenol" ? "#dbeaf3" : css(farbe(ind, 7))} />}
            {meter && (
              <g>
                <path d="M 282 150 C 282 96 226 88 222 130" fill="none" stroke="#33495a" strokeWidth={2.5} />
                <rect x={217} y={126} width={10} height={86} rx={5} fill={LABOR.metall} stroke="#33495a" />
                <rect x={256} y={150} width={88} height={62} rx={8} fill="#22323d" stroke={LABOR.metall} />
                <rect x={264} y={158} width={72} height={34} rx={4} fill="#bfe8c8" />
                <text x={300} y={182} textAnchor="middle" fontSize={21} fontWeight={800} fill="#10301c">{zahl(stoff.pH)}</text>
                <text x={300} y={206} textAnchor="middle" fontSize={11} fill={LABOR.schrift}>pH-Meter</text>
              </g>
            )}
          </svg>
          <p role="status" className="text-center text-base font-bold" style={{ color: LABOR.schrift }}>
            {ind ? `${INDIKATOREN[ind].name}: ${farbName(ind, stoff.pH)}` : "Tropfe einen Indikator hinein."}
            {meter && ` · pH-Meter: ${zahl(stoff.pH)}`}
          </p>
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
            {INDIKATOR_LISTE.map(i => <IndikatorKnopf key={i.id} ind={i} an={ind === i.id} klick={() => tropfe(i.id)} />)}
          </div>
        </div>

        <div className="card flex flex-col gap-3 p-4">
          <h2 className="text-lg font-bold text-fg"><span aria-hidden>{stoff.icon} </span>{stoff.name}</h2>
          {geprueft ? (
            <>
              <p className="text-sm"><b className="text-accent">Die Lösung ist {knapp && "ganz schwach "}{lage}.</b> {tipp[stoffId] && (tipp[stoffId] === lage ? "Das hast du vermutet." : knapp && tipp[stoffId] === "neutral" ? "Mit »neutral« lagst du fast richtig." : `Vermutet hattest du: ${tipp[stoffId]}.`)}</p>
              <p className="text-sm text-fg">{stoff.warum}</p>
            </>
          ) : (
            <div role="group" aria-label="Vermutung" className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="font-bold">Was vermutest du?</span>
              {LAGEN.map(l => <button key={l} type="button" aria-pressed={tipp[stoffId] === l} className={`chip ${tipp[stoffId] === l ? "chip-on" : ""}`} onClick={() => setTipp(x => ({ ...x, [stoffId]: l }))}>{l}</button>)}
            </div>
          )}
          {stoff.gefahr && <p className="rounded-lg border border-warn/40 bg-warn/10 p-2 text-sm font-bold text-warn">⚠️ Gefahr: {stoff.gefahr}. Nur mit Schutzbrille.</p>}
          {DUNKEL.includes(stoff.id) && <p className="text-sm text-muted">Die eigene Farbe verdeckt den Indikator. Im Labor würdest du verdünnen oder das pH-Meter nehmen.</p>}
          {!!proben[stoffId]?.length && (
            <div className="flex flex-col gap-1.5">
              <h3 className="text-sm font-bold">Deine Proben</h3>
              <ul className="flex flex-col gap-1.5 text-sm">
                {proben[stoffId].map(id => {
                  const [von, bis] = bereich(id, stoff.pH);
                  return (
                    <li key={id} className="flex items-center gap-2.5">
                      <span aria-hidden className="h-8 w-4 shrink-0 rounded-b-full border border-line" style={{ background: `linear-gradient(180deg, transparent 22%, ${css(farbe(id, stoff.pH))} 22%)` }} />
                      <span><b>{INDIKATOREN[id].name}:</b> {farbName(id, stoff.pH)}. <span className="text-muted">
                        {von <= 0 ? `Der pH-Wert liegt unter ${zahl(bis)}.` : bis >= 14 ? `Der pH-Wert liegt über ${zahl(von)}.` : `Der pH-Wert liegt zwischen ${zahl(von)} und ${zahl(bis)}.`}
                      </span></span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {ind && <p className="text-sm text-muted">{INDIKATOREN[ind].info}</p>}
          <button type="button" className="btn-secondary self-start" onClick={() => { setMeter(true); merke(); }}>📟 Mit dem pH-Meter messen</button>
        </div>
      </div>

      <Skala pins={ALLTAG.filter(a => gemessen.includes(a.id))} />
      <p className="text-sm text-muted">Eine Stecknadel bekommt, was du mit Universalindikator oder pH-Meter geprüft hast.</p>
    </div>
  );
}
