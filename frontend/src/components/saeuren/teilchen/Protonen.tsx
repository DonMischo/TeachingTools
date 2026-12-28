"use client";
/** »Protonen verschieben« (Brønsted): das Proton ziehen, dann schätzen, bei wie vielen Paaren es bleibt. */
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import {
  anteil, anteilText, MENGEN, mengeVon, MOLE, nehmerVon, PAARE, spenderVon, type Menge, type Paar,
} from "@/lib/saeuren/protonen";
import { dazu, type BlattProps } from "@/lib/saeuren/sitzung";
import { andockOrt, Atomkugel, ModellDefs, Molekuel, protonOrt, type Lage } from "./modelle";
import { Schar } from "./Schar";

type Seite = "links" | "rechts";
const andere = (s: Seite): Seite => (s === "links" ? "rechts" : "links");
const LAGE: Record<Seite, Lage> = { links: { x: 105, y: 100, spiegel: false }, rechts: { x: 270, y: 100, spiegel: true } };
/** die beiden konjugierten Paare */
const PAARFARBE = ["#ffb454", "#8fd8ff"] as const;

export function Protonen({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const defs = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [paarId, setPaarId] = useState(PAARE[0].id);
  /** von welcher Seite das Proton hinübergewandert ist */
  const [von, setVon] = useState<Seite | null>(null);
  const [zug, setZug] = useState<{ seite: Seite; x: number; y: number } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [wahl, setWahl] = useState<Menge | null>(null);
  const [fokus, setFokus] = useState<Seite | null>(null);

  const paar = PAARE.find(p => p.id === paarId)!;
  const x = anteil(paar), richtig = mengeVon(x), geschafft = wahl === richtig;
  const spender = MOLE[spenderVon(paar)], nehmer = MOLE[nehmerVon(paar)];
  // Bei kaum einem Paar springt das Proton nach der Auflösung zurück
  const zurueck = geschafft && richtig === "kaum";
  const gewandert = zurueck ? null : von;
  const gesehen = (id: string) => fortschritt.geloest.includes(`proton:${id}`);
  const wasserSaeure = PAARE.some(p => spenderVon(p) === "wasser" && gesehen(p.id));
  const wasserBase = PAARE.some(p => nehmerVon(p) === "wasser" && gesehen(p.id));

  const neu = (p: Paar) => { setPaarId(p.id); setVon(null); setZug(null); setFehler(null); setWahl(null); };

  const gib = (seite: Seite) => {
    const geber = MOLE[paar[seite]], ziel = MOLE[paar[andere(seite)]];
    setZug(null);
    if (paar.spender === "beide" || paar.spender === seite) { setVon(seite); setFehler(null); return; }
    setFehler(!ziel.auf
      ? `${ziel.formel} nimmt kein Proton mehr auf. Das Proton springt zurück.`
      : `${geber.formel} hält sein Proton hier fest, es springt zurück. Welches Teilchen gibt leichter eines her?`);
  };
  const taste = (seite: Seite) => (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (geschafft) return;
    if (von === seite) { setVon(null); setWahl(null); }
    else if (!von) gib(seite);
  };

  const punkt = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / (r.width || 360)) * 360, y: ((e.clientY - r.top) / (r.height || 200)) * 200 };
  };
  const los = (e: PointerEvent) => {
    if (!zug) return;
    const p = punkt(e), ziel = andockOrt(paar[andere(zug.seite)], LAGE[andere(zug.seite)]);
    if (Math.hypot(p.x - ziel.x, p.y - ziel.y) < 45) gib(zug.seite);
    else setZug(null);
  };

  const antworte = (m: Menge) => {
    setWahl(m);
    const ok = m === richtig;
    melden.geloest("proton", ok, `${paar.titel}: ${MENGEN.find(x => x.id === m)!.name}`);
    if (ok) aendere(alt => ({ ...alt, geloest: dazu(alt.geloest, `proton:${paar.id}`) }));
  };

  const formelNach = (seite: Seite) => {
    const m = MOLE[paar[seite]];
    if (!gewandert) return m.formel;
    return gewandert === seite ? m.ab : m.auf!;
  };
  const geber: Seite = von ?? (paar.spender === "rechts" ? "rechts" : "links");
  const paarVon = (seite: Seite) => (seite === geber ? 0 : 1);
  const pfeil = x > 0.95 ? "→" : "⇌";
  const gleichung = `${spender.formel} + ${nehmer.formel} ${pfeil} ${spender.ab} + ${nehmer.auf}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Paar wählen">
        {PAARE.map(p => (
          <button key={p.id} type="button" aria-pressed={p.id === paarId} onClick={() => neu(p)} className={p.id === paarId ? "chip chip-on" : "chip"}>
            {p.titel}{gesehen(p.id) ? " ✓" : ""}
          </button>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-2 items-start">
        <div className="card p-3 flex flex-col gap-2">
          <h3 className="font-bold">Wer gibt das Proton ab?</h3>
          <p className="text-sm text-muted">Zieh eine leuchtende Kugel zu einem freien Elektronenpaar des anderen Teilchens. Mit der Tastatur: Kugel wählen und Enter drücken.</p>
          <svg ref={svg} viewBox="0 0 360 200" className="block w-full rounded-2xl" role="group" aria-label={`Modelle: ${MOLE[paar.links].name} und ${MOLE[paar.rechts].name}`}>
            <ModellDefs id={defs} />
            <defs>
              <radialGradient id={`${defs}-glut`}>
                <stop offset="0" stopColor="#fff3b0" stopOpacity="0.95" />
                <stop offset="1" stopColor="#ff8a3c" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${defs}-grund`} cy="0.45" r="0.7">
                <stop offset="0" stopColor="#1d3446" /><stop offset="1" stopColor="#0b161e" />
              </radialGradient>
            </defs>
            <rect width={360} height={200} fill={`url(#${defs}-grund)`} />
            {(["links", "rechts"] as const).map(s => (
              <g key={s}>
                <Molekuel id={paar[s]} lage={LAGE[s]} defs={defs} gegeben={gewandert === s} genommen={gewandert === andere(s)} />
                <text x={LAGE[s].x} y={180} textAnchor="middle" fontSize={15} fontWeight={800} fill={geschafft ? PAARFARBE[paarVon(s)] : "#dfeaf1"}>{formelNach(s)}</text>
                {geschafft && <text x={LAGE[s].x} y={194} textAnchor="middle" fontSize={11} fill={PAARFARBE[paarVon(s)]}>Paar {paarVon(s) + 1}</text>}
              </g>
            ))}
            {paar.zeichen === "rauch" && geschafft && [0, 1, 2, 3, 4, 5].map(i => (
              <circle key={i} cx={165 + (i % 3) * 16} cy={60} r={13 + (i % 2) * 6} fill="#fff" opacity={0.22}>
                <animate attributeName="cy" from="90" to="10" dur="3s" begin={`${i * 0.5}s`} repeatCount="indefinite" />
              </circle>
            ))}
            {paar.zeichen === "papier" && (
              <g>
                <rect x={172} y={8} width={16} height={52} rx={3} fill={geschafft ? "#3d6fe0" : "#e8c34a"} style={{ transition: "fill 2s" }} />
                <text x={194} y={24} fontSize={10} fill="#8fa6b5">feuchtes Papier</text>
              </g>
            )}
            {(["links", "rechts"] as const).map(s => {
              const eigen = protonOrt(paar[s], LAGE[s]);
              const ort = zug?.seite === s ? zug : gewandert === s ? andockOrt(paar[andere(s)], LAGE[andere(s)]) : eigen;
              const aktiv = !geschafft && (!von || von === s);
              return (
                <g key={s} role="button" tabIndex={aktiv ? 0 : -1} aria-disabled={!aktiv}
                  aria-label={von === s ? `Proton zu ${MOLE[paar[s]].formel} zurückholen` : `Proton von ${MOLE[paar[s]].formel} (${s}) hinüberschieben`}
                  onKeyDown={taste(s)}
                  onFocus={() => setFokus(s)} onBlur={() => setFokus(null)}
                  onClick={e => { if (e.detail === 0 && aktiv) { if (von === s) { setVon(null); setWahl(null); } else gib(s); } }}
                  onPointerDown={e => { if (!aktiv || von) return; e.currentTarget.setPointerCapture?.(e.pointerId); setZug({ seite: s, ...punkt(e) }); }}
                  onPointerMove={e => { if (zug?.seite === s) setZug({ seite: s, ...punkt(e) }); }}
                  onPointerUp={los} onPointerCancel={() => setZug(null)}
                  style={{ transform: `translate(${ort.x}px, ${ort.y}px)`, transition: zug ? "none" : "transform 600ms cubic-bezier(.3,1.4,.5,1)", cursor: aktiv ? "grab" : "default", touchAction: "none", userSelect: "none", outline: "none" }}>
                  {aktiv && (
                    <circle r={22} fill={`url(#${defs}-glut)`}>
                      <animate attributeName="r" values="18;24;18" dur="1.8s" repeatCount="indefinite" />
                    </circle>
                  )}
                  <Atomkugel defs={defs} el="H" x={0} y={0} />
                  {fokus === s && <circle r={17} fill="none" stroke="#fff" strokeWidth={2.5} strokeDasharray="5 3" />}
                </g>
              );
            })}
          </svg>
          <Tipp titel="Das Proton bleibt nicht" text={fehler} />
        </div>

        <div className="card p-3 flex flex-col gap-3">
          {!von ? <p className="text-sm text-muted">Verschiebe zuerst das Proton.</p> : (
            <>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bei wie vielen Paaren bleibt das Proton dort?">
                <span className="text-sm font-bold">Bei wie vielen Paaren bleibt es dort?</span>
                {MENGEN.map(m => (
                  <button key={m.id} type="button" aria-pressed={wahl === m.id} disabled={geschafft} onClick={() => antworte(m.id)} className={wahl === m.id ? "chip chip-on" : "chip"}>
                    {m.name}
                  </button>
                ))}
              </div>
              {wahl && !geschafft && <p role="status" className="text-sm font-bold text-bad">Noch nicht.</p>}
              <Tipp titel="Wie stark ist die Säure?" text={wahl && !geschafft
                ? richtig === "alle"
                  ? `${spender.formel} gibt hier sehr leicht ab, und ${nehmer.formel} hält das Proton gut fest.`
                  : `${spender.formel} ist eine sehr schwache Säure gegenüber ${nehmer.formel}: Es gibt sein Proton nur ungern her.`
                : null} />
            </>
          )}
          {geschafft && (
            <div role="status" className="flex flex-col gap-2">
              <p className="font-bold text-ok">Richtig.</p>
              <Schar x={x} label={anteilText(x)} />
              <p className="text-sm">{anteilText(x)} <span className="text-muted">Der rote Punkt im Bild ist das Proton.</span></p>
              <p className="font-mono font-bold">{gleichung}</p>
              <p className="text-sm"><strong>Säure = Protonendonator</strong> (hier {spender.formel}), <strong>Base = Protonenakzeptor</strong> (hier {nehmer.formel}).</p>
              <ul className="text-sm flex flex-col gap-1">
                {[[spender.formel, spender.ab], [nehmer.auf, nehmer.formel]].map(([s, b], i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span aria-hidden className="inline-block size-3 rounded-full" style={{ background: PAARFARBE[i] }} />
                    Konjugiertes Paar {i + 1}: Säure {s}, Base {b}
                  </li>
                ))}
              </ul>
              <p className="text-sm">{paar.merke}</p>
            </div>
          )}
          {wasserSaeure && wasserBase && (
            <p className="text-sm text-info">Hast du es gemerkt? Wasser war schon Säure und schon Base. So ein Teilchen heißt Ampholyt.</p>
          )}
        </div>
      </div>
    </div>
  );
}
