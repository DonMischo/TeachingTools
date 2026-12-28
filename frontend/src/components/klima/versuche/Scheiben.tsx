"use client";
import { useState } from "react";
import { DURCHLASS, FELDER_NOETIG, PFLICHTFELD, QUELLEN, STOFFE, type Durchlass } from "@/lib/klima/versuche";
import { useTakt } from "../useTakt";
import { Buehne, Schrift, klemme, ruhig, useWenn, type SzeneProps } from "./teile";

const STAERKE: Record<Durchlass, number> = { ja: 1, teils: 0.4, nein: 0 };

export default function Scheiben({ an, onFertig }: SzeneProps) {
  const [feld, setFeld] = useState({ stoff: 0, quelle: 1 });
  const [tipp, setTipp] = useState<Record<string, Durchlass>>({});
  /** 0 … 1 während der Messung, sonst null */
  const [lauf, setLauf] = useState<number | null>(null);
  const [geprueft, setGeprueft] = useState<string[]>([]);
  const stoff = STOFFE[feld.stoff], q = QUELLEN[feld.quelle];
  const key = `${stoff.id}:${q.id}`;
  const fertig = geprueft.includes(key);
  const misst = lauf !== null && lauf < 1;
  useTakt(dt => setLauf(l => (l === null ? null : klemme(l + (ruhig() ? 1 : dt / 1.2)))), misst);
  if (lauf !== null && lauf >= 1) {
    setLauf(null);
    if (!fertig) setGeprueft([...geprueft, key]);
  }
  useWenn(an && geprueft.length >= FELDER_NOETIG && geprueft.includes(PFLICHTFELD), onFertig);

  const p = lauf ?? (fertig ? 1 : 0);
  const durch = STAERKE[stoff.durch[q.id]];
  const hinten = klemme((p - 0.5) * 2) * durch;
  return (
    <div className="flex flex-col gap-2">
      <Buehne name={`${q.quelle}, ${stoff.name}, ${q.messer}${fertig ? `: ${DURCHLASS[stoff.durch[q.id]]}` : ""}`} h={140} tisch={114}>
        {p > 0 && <rect x={62} y={48} width={Math.min(1, p * 2) * 116} height={36} fill={q.farbe} opacity={0.55} />}
        {hinten > 0 && <rect x={182} y={48} width={Math.min(1, (p - 0.5) * 2) * 104} height={36} fill={q.farbe} opacity={0.55 * durch} />}
        {q.id === "waerme" ? (
          <g>
            <rect x={38} y={38} width={22} height={58} rx={4} fill="#b4472f" stroke="#ff9a7a" />
            <path d="M 44 46 v 42 M 52 46 v 42" stroke="#ff9a7a" strokeWidth={2} />
          </g>
        ) : (
          <g>
            <rect x={16} y={56} width={32} height={20} rx={4} fill="#59636e" />
            <path d="M 48 56 L 62 48 V 84 L 48 76 Z" fill="#9aa7b4" />
            <ellipse cx={62} cy={66} rx={4} ry={18} fill={q.farbe} />
          </g>
        )}
        <rect x={173} y={22} width={14} height={92} rx={2}
          fill={{ glas: "#bfe6ff", folie: "#ffffff", tuete: "#07090c", wasser: "#3d9bd6", alu: "#c4ccd4" }[stoff.id]}
          opacity={{ glas: 0.4, folie: 0.2, tuete: 0.95, wasser: 0.6, alu: 1 }[stoff.id]} />
        <rect x={173} y={22} width={14} height={92} rx={2} fill="none" stroke="#cfe6f5" />
        <path d="M 176 28 V 106" stroke="#fff" strokeWidth={2} opacity={0.4} />
        {q.id === "uv" ? (
          <g>
            <rect x={288} y={44} width={58} height={44} rx={8} fill="#e9eef3" />
            {[0, 1, 2, 3, 4, 5].map(i => (
              <circle key={i} cx={300 + (i % 3) * 17} cy={56 + Math.floor(i / 3) * 19} r={7}
                fill={hinten > 0 ? "#8b3fd9" : "#f7f7f2"} opacity={hinten > 0 ? 0.3 + 0.7 * hinten : 1} stroke="#9aa7b4" />
            ))}
          </g>
        ) : q.id === "licht" ? (
          <g>
            <path d="M 288 66 Q 317 34 346 66 Q 317 98 288 66 Z" fill="#f4f7fa" />
            <circle cx={317} cy={66} r={14} fill="#3b6ea5" />
            <circle cx={317} cy={66} r={14 - 8 * hinten} fill="#0c1116" />
            <circle cx={312} cy={61} r={3.5} fill="#fff" opacity={hinten} />
          </g>
        ) : (
          <g>
            <rect x={288} y={40} width={58} height={52} rx={6} fill="#2c333b" stroke="#8b98a6" />
            <rect x={294} y={46} width={46} height={40} fill="#1b0b33" />
            <g opacity={hinten}>
              <rect x={304} y={50} width={26} height={32} rx={5} fill="#ff5a1f" />
              <rect x={309} y={56} width={16} height={20} rx={3} fill="#ffe27a" />
            </g>
          </g>
        )}
        <Schrift x={40} y={130} farbe="#f3e6d8">{q.quelle}</Schrift>
        <Schrift x={180} y={130} farbe="#f3e6d8">{stoff.name}</Schrift>
        <Schrift x={312} y={130} farbe="#f3e6d8">{q.messer}</Schrift>
      </Buehne>
      <table className="w-full table-fixed text-xs sm:text-sm">
        <thead>
          <tr>
            <th className="w-[34%] text-left">Stoff</th>
            {QUELLEN.map(s => <th key={s.id} className="break-words">{s.id === "waerme" ? "Wärme" : s.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {STOFFE.map((s, i) => (
            <tr key={s.id}>
              <th scope="row" className="break-words text-left font-normal">{s.name}</th>
              {QUELLEN.map((x, j) => {
                const k = `${s.id}:${x.id}`, gemessen = geprueft.includes(k), gewaehlt = i === feld.stoff && j === feld.quelle;
                return (
                  <td key={x.id} className="p-0.5">
                    <button type="button" aria-label={`${s.name}, ${x.name}`} aria-pressed={gewaehlt} disabled={!an || misst}
                      onClick={() => setFeld({ stoff: i, quelle: j })}
                      className={`w-full rounded-lg border px-1 py-0.5 ${gewaehlt ? "border-accent bg-accent/10" : "border-line"}`}>
                      {gemessen
                        ? <span className={tipp[k] === s.durch[x.id] ? "text-ok font-bold" : "font-bold"}>{DURCHLASS[s.durch[x.id]]}{tipp[k] === s.durch[x.id] ? " ✓" : ""}</span>
                        : <span className="text-muted">?</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {an && (
        <div role="group" aria-label="Vermutung zum Feld" className="flex flex-wrap items-center gap-2">
          {fertig ? (
            <p role="status" className="text-sm">
              {stoff.name}, {q.name}: <b>{DURCHLASS[stoff.durch[q.id]]}</b>{stoff.id === "tuete" && q.id === "waerme" ? " (zum größten Teil)" : ""}{stoff.id === "glas" && q.id === "uv" ? " (UV-A kommt durch, UV-B nicht)" : ""}. Vermutet: {DURCHLASS[tipp[key]]}.
            </p>
          ) : (
            <>
              <span className="text-sm text-muted">{q.name} durch {stoff.name}?</span>
              {(["ja", "teils", "nein"] as const).map(d => (
                <button key={d} type="button" disabled={misst} aria-pressed={tipp[key] === d} className={tipp[key] === d ? "chip chip-on" : "chip"}
                  onClick={() => setTipp({ ...tipp, [key]: d })}>{DURCHLASS[d]}</button>
              ))}
              <button type="button" className="btn-secondary" disabled={!tipp[key] || misst} onClick={() => setLauf(0)}>Prüfen</button>
            </>
          )}
          <span className="text-xs text-muted">{geprueft.length} von mindestens {FELDER_NOETIG} Feldern, eines davon: Fensterglas mit Wärme.</span>
        </div>
      )}
    </div>
  );
}
