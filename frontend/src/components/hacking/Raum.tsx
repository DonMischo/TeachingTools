"use client";
/**
 * Das Innere eines Bauteils: eine Nahaufnahme (Kerne, Speicherzellen, Spulen …) mit einer Hauptbahn,
 * von der Stichbahnen zu den Spielen dieses Bauteils führen. Der Käfer fährt wie auf der Platine;
 * am Ausgang links geht es zurück aufs Mainboard.
 */
import { memo, useMemo, type ReactNode } from "react";
import { SPIELE, type SpielId } from "@/lib/hacking/spiele";
import { BAUTEILE, RAUM_B, RAUM_H, RAUS, raumNetz, type BauteilId, type PKnoten } from "@/lib/hacking/platine";
import { zufall } from "@/lib/hacking/zufall";
import type { SimStand } from "@/lib/simStand";
import Fahrbahn from "./Fahrbahn";

const W = RAUM_B, H = RAUM_H;

// ---------------------------------------------------------------- Nahaufnahmen (1200 × 680)

const raster = (x0: number, y0: number, sp: number, ze: number, b: number, h: number, luft: number, farbe: string, fn?: (i: number, j: number) => ReactNode) =>
  Array.from({ length: ze }, (_, j) => Array.from({ length: sp }, (_, i) => (
    <g key={`${i},${j}`} transform={`translate(${x0 + i * (b + luft)},${y0 + j * (h + luft)})`}>
      <rect width={b} height={h} rx={4} fill="#06161b" stroke={farbe} strokeOpacity={0.5} />
      {fn?.(i, j)}
    </g>
  )));

const MOTIV: Record<BauteilId, (f: string) => ReactNode> = {
  cpu: f => (
    <g>
      {raster(330, 70, 2, 2, 250, 230, 40, f, (i, j) => (
        <g>{raster(18, 18, 6, 5, 30, 32, 6, f)}<text x={125} y={222} textAnchor="middle" fontSize={16} fill={f} opacity={0.7}>KERN {j * 2 + i + 1}</text></g>
      ))}
      <rect x={40} y={250} width={240} height={180} rx={8} fill="#06161b" stroke={f} strokeWidth={2} />
      <text x={160} y={350} textAnchor="middle" fontSize={34} fontWeight={900} fill={f} opacity={0.8}>ALU</text>
      <text x={160} y={380} textAnchor="middle" fontSize={13} fill={f} opacity={0.6}>UND · ODER · NICHT · XOR</text>
    </g>
  ),
  ram: f => (
    <g>
      {raster(60, 60, 18, 9, 48, 48, 14, f, (i, j) => <text x={24} y={32} textAnchor="middle" fontSize={20} fill={f} opacity={0.35 + ((i * 7 + j * 3) % 5) / 10} className={(i + j) % 4 === 0 ? "hx-blink" : undefined}>{(i * 5 + j * 3) % 3 === 0 ? 1 : 0}</text>)}
    </g>
  ),
  vrm: f => (
    <g>
      {Array.from({ length: 6 }, (_, k) => (
        <g key={k} transform={`translate(${170 + k * 170},180)`}>
          <rect x={-60} y={-60} width={120} height={120} rx={10} fill="#0a2329" stroke={f} strokeWidth={2} />
          {[50, 38, 26, 14].map(r => <circle key={r} r={r} fill="none" stroke={f} opacity={0.5} />)}
        </g>
      ))}
      {Array.from({ length: 10 }, (_, k) => <g key={k} transform={`translate(${140 + k * 100},500)`}><circle r={34} fill="#0d3138" stroke="#19f0e6" strokeWidth={2} /><path d="M-12 0h24" stroke="#19f0e6" strokeWidth={3} /></g>)}
    </g>
  ),
  kuehlung: f => (
    <g>
      {Array.from({ length: 40 }, (_, k) => <rect key={k} x={30 + k * 29} y={40} width={12} height={600} fill={f} opacity={0.12} />)}
      <circle cx={W / 2} cy={H / 2} r={280} fill="#06161b" stroke={f} strokeWidth={3} opacity={0.9} />
      <g className="hx-rotor" style={{ ["--dauer" as string]: "3s" }}>
        {Array.from({ length: 9 }, (_, k) => <path key={k} d="M0 0 C 70 -50, 130 -150, 40 -250 C -25 -150, -30 -70, 0 0" transform={`translate(${W / 2},${H / 2}) rotate(${k * 40})`} fill={f} opacity={0.28} stroke={f} />)}
      </g>
    </g>
  ),
  bios: f => (
    <g>
      <rect x={300} y={110} width={600} height={460} rx={12} fill="#0a2329" stroke={f} strokeWidth={2} />
      {Array.from({ length: 12 }, (_, k) => <g key={k}><rect x={330 + k * 48} y={80} width={20} height={30} fill="#ffd166" opacity={0.6} /><rect x={330 + k * 48} y={570} width={20} height={30} fill="#ffd166" opacity={0.6} /></g>)}
      {["POST …", "RAM 32 GB  OK", "CPU  OK", "SSD  OK", "Passwort: ********", "Starte System …"].map((t, i) => <text key={i} x={340} y={170 + i * 52} fontSize={24} fill={f} opacity={0.6}>{t}</text>)}
    </g>
  ),
  tpm: f => (
    <g>
      {[300, 240, 180, 120].map((r, i) => <circle key={r} cx={W / 2} cy={H / 2} r={r} fill="none" stroke={f} strokeWidth={i === 0 ? 4 : 2} strokeDasharray={i % 2 ? "14 10" : undefined} opacity={0.5} />)}
      <text x={W / 2} y={H / 2 + 40} textAnchor="middle" fontSize={120} opacity={0.3}>🔐</text>
      {Array.from({ length: 16 }, (_, k) => <text key={k} x={60 + (k % 4) * 30} y={80 + Math.floor(k / 4) * 34} fontSize={22} fill={f} opacity={0.4}>{"A7F3"[k % 4]}</text>)}
    </g>
  ),
  lan: f => (
    <g>
      <rect x={380} y={120} width={440} height={340} rx={16} fill="#0a2329" stroke={f} strokeWidth={3} />
      <rect x={450} y={190} width={300} height={200} rx={8} fill="#06161b" stroke={f} />
      {Array.from({ length: 8 }, (_, k) => <rect key={k} x={480 + k * 32} y={320} width={14} height={60} fill="#ffd166" opacity={0.7} />)}
      <circle cx={420} cy={150} r={10} fill="#46ff7a" className="hx-blink" /><circle cx={780} cy={150} r={10} fill={f} className="hx-blink" style={{ animationDelay: "-1s" }} />
      {Array.from({ length: 7 }, (_, k) => <text key={k} x={60 + k * 160} y={600} fontSize={30} opacity={0.35}>✉</text>)}
    </g>
  ),
  audio: f => {
    let d = "";
    for (let x = 0; x <= W; x += 8) d += `${x ? "L" : "M"}${x},${H / 2 + Math.sin(x / 40) * 120 * Math.sin(x / 300)}`;
    return (
      <g>
        <path d={d} fill="none" stroke={f} strokeWidth={4} opacity={0.35} className="hx-welle" style={{ ["--dauer" as string]: "6s" }} />
        {[0, 1, 2].map(k => <g key={k} transform={`translate(${200 + k * 400},${H - 110})`}><circle r={50} fill="#0b2a31" stroke={f} strokeWidth={4} /><circle r={18} fill="#02080b" /></g>)}
      </g>
    );
  },
  chipsatz: f => (
    <g>
      {Array.from({ length: 9 }, (_, k) => <line key={`h${k}`} x1={0} x2={W} y1={60 + k * 70} y2={60 + k * 70} stroke={f} opacity={0.15} strokeWidth={8} />)}
      {Array.from({ length: 15 }, (_, k) => <line key={`v${k}`} y1={0} y2={H} x1={40 + k * 80} x2={40 + k * 80} stroke={f} opacity={0.12} strokeWidth={8} />)}
      <rect x={420} y={180} width={360} height={320} rx={10} fill="#0a2329" stroke={f} strokeWidth={3} />
      <text x={W / 2} y={H / 2 + 14} textAnchor="middle" fontSize={40} fontWeight={900} fill={f} opacity={0.5}>⇄</text>
    </g>
  ),
  ssd: f => (
    <g>
      {[0, 1, 2, 3].map(k => <g key={k} transform={`translate(${150 + k * 240},120)`}><rect width={190} height={440} rx={8} fill="#0a2329" stroke={f} strokeWidth={2} />{raster(15, 15, 4, 12, 34, 26, 8, f)}<text x={95} y={430} textAnchor="middle" fontSize={14} fill={f} opacity={0.6}>NAND {k + 1}</text></g>)}
    </g>
  ),
  gpu: f => (
    <g>
      {raster(60, 50, 24, 12, 34, 34, 12, f, (i, j) => ((i * 3 + j * 5) % 7 === 0 ? <rect x={8} y={8} width={18} height={18} fill={f} opacity={0.5} className="hx-blink" /> : null))}
    </g>
  ),
  pcie: f => (
    <g>
      <rect x={80} y={430} width={1040} height={110} rx={10} fill="#06161b" stroke={f} strokeWidth={3} />
      {Array.from({ length: 64 }, (_, k) => <rect key={k} x={100 + k * 16} y={450} width={9} height={70} fill="#ffd166" opacity={0.5} />)}
      <rect x={160} y={100} width={880} height={300} rx={14} fill="#0b2a31" stroke={f} strokeWidth={2} opacity={0.8} />
      {[["×1", 0], ["×4", 1], ["×16", 2]].map(([t, k]) => <text key={String(t)} x={300 + Number(k) * 300} y={270} textAnchor="middle" fontSize={60} fontWeight={900} fill={f} opacity={0.3}>{t}</text>)}
    </g>
  ),
  netzteil: f => (
    <g>
      <rect x={260} y={150} width={680} height={380} rx={14} fill="#0b2a31" stroke={f} strokeWidth={3} />
      {Array.from({ length: 24 }, (_, k) => <rect key={k} x={300 + (k % 12) * 52} y={220 + Math.floor(k / 12) * 140} width={36} height={100} rx={6} fill="#06161b" stroke={f} opacity={0.8} />)}
      {["12 V", "5 V", "3,3 V"].map((t, i) => <text key={t} x={80} y={200 + i * 120} fontSize={36} fontWeight={900} fill={f} opacity={0.4}>{t}</text>)}
    </g>
  ),
};

const RaumBild = memo(function RaumBild({ b }: { b: BauteilId }) {
  const f = BAUTEILE[b].farbe;
  const funken = useMemo(() => { const r = zufall(b.length * 97); return Array.from({ length: 40 }, () => ({ x: r() * W, y: r() * H, r: 1 + r() * 2.5, d: r() * 4 })); }, [b]);
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill="#02161b" />
      <rect x={0} y={0} width={W} height={H} fill="url(#hx-pcb)" opacity={0.7} />
      <g opacity={0.55}>{MOTIV[b](f)}</g>
      {funken.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={f} opacity={0.4} className="hx-blink" style={{ animationDelay: `${-p.d}s` }} />)}
      <text x={W - 30} y={H - 26} textAnchor="end" fontSize={44} fontWeight={900} fill={f} opacity={0.16} style={{ letterSpacing: ".3em" }}>{BAUTEILE[b].kurz}</text>
      <rect x={4} y={4} width={W - 8} height={H - 8} rx={18} fill="none" stroke={f} strokeWidth={3} opacity={0.6} />
    </g>
  );
});

function Bahnen({ netz, farbe }: { netz: ReturnType<typeof raumNetz>; farbe: string }) {
  return (
    <g>
      {netz.kanten.map((k, n) => {
        const p = netz.knoten.get(k.a)!, q = netz.knoten.get(k.b)!;
        return (
          <g key={k.id}>
            <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#02080b" strokeWidth={30} opacity={0.8} strokeLinecap="round" />
            <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={farbe} strokeWidth={22} opacity={0.14} strokeLinecap="round" />
            <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={farbe} strokeWidth={4} className="hx-burst" style={{ ["--dauer" as string]: `${1.4 + (n % 4) * 0.3}s` }} />
          </g>
        );
      })}
      {[...netz.knoten.values()].filter(k => !k.spiel && !k.ausgang).map(k => <g key={k.id}><circle cx={k.x} cy={k.y} r={13} fill="#04181d" stroke={farbe} strokeWidth={2.4} /><circle cx={k.x} cy={k.y} r={4.5} fill={farbe} className="hx-blink" /></g>)}
    </g>
  );
}

function Station({ k, stand, aktiv, onKlick }: { k: PKnoten; stand: SimStand; aktiv: boolean; onKlick: () => void }) {
  const sp = SPIELE.find(s => s.id === k.spiel)!;
  const st = stand.spiele[sp.id];
  const oben = k.y < H / 2;
  const ty = oben ? k.y - 70 : k.y + 82;
  return (
    <g className="hx-knoten" role="button" tabIndex={0} aria-label={`${sp.titel} – ${sp.kurz}. Vorbild: ${sp.vorbild}`}
      onClick={onKlick} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onKlick(); } }}>
      <circle cx={k.x} cy={k.y} r={aktiv ? 60 : 52} fill={sp.farbe} opacity={0.14} className={aktiv ? "hx-blink" : undefined} />
      <g filter="url(#hx-bloom)">
        <circle cx={k.x} cy={k.y} r={40} fill="#04181d" stroke={sp.farbe} strokeWidth={3.5} />
        <circle cx={k.x} cy={k.y} r={48} fill="none" stroke={sp.farbe} strokeWidth={1.6} strokeDasharray="6 7" opacity={0.7} />
      </g>
      <text x={k.x} y={k.y + 13} textAnchor="middle" fontSize={38}>{sp.icon}</text>
      <text x={k.x} y={ty} textAnchor="middle" fontSize={22} fontWeight={800} fill={sp.farbe} stroke="#02080b" strokeWidth={5} paintOrder="stroke">{sp.titel.toUpperCase()}</text>
      <text x={k.x} y={ty + 22} textAnchor="middle" fontSize={15} fill="#d9fffb" stroke="#02080b" strokeWidth={4} paintOrder="stroke">{sp.vorbild}{st?.best ? `  ★ ${st.best}` : ""}{(st?.runden ?? 0) > 0 ? " ✔" : ""}</text>
    </g>
  );
}

function Ausgang({ k, aktiv, onKlick }: { k: PKnoten; aktiv: boolean; onKlick: () => void }) {
  return (
    <g className="hx-knoten" role="button" tabIndex={0} aria-label="Ausgang zurück auf die Platine" onClick={onKlick}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onKlick(); } }}>
      <rect x={k.x - 56} y={k.y - 70} width={70} height={140} rx={10} fill="#02080b" stroke="#ffd166" strokeWidth={3} opacity={aktiv ? 1 : 0.85} />
      <text x={k.x - 21} y={k.y + 10} textAnchor="middle" fontSize={30}>⇦</text>
      <text x={k.x - 21} y={k.y + 104} textAnchor="middle" fontSize={15} fontWeight={800} fill="#ffd166" stroke="#02080b" strokeWidth={4} paintOrder="stroke">PLATINE</text>
    </g>
  );
}

export default function Raum({ bauteil, stand, start, onSpiel, onRaus }: { bauteil: BauteilId; stand: SimStand; start?: SpielId | null; onSpiel: (id: SpielId) => void; onRaus: () => void }) {
  const netz = useMemo(() => raumNetz(bauteil), [bauteil]);
  const b = BAUTEILE[bauteil];
  const startId = start && netz.knoten.has(start) ? start : RAUS;
  const betretbar = (id: string) => id === RAUS || !!netz.knoten.get(id)?.spiel;
  const betreten = (id: string) => { if (id === RAUS) onRaus(); else onSpiel(id as SpielId); };
  const stationen = [...netz.knoten.values()].filter(k => k.spiel);
  return (
    <div style={{ ["--hx" as string]: b.farbe }} className="flex flex-col gap-2">
      <div className="flex items-center gap-3 flex-wrap">
        <button className="hx-btn" onClick={onRaus}>← Zur Platine</button>
        <h3 className="hx-mono font-black hx-glow uppercase text-lg">{b.icon} Im Inneren: {b.name}</h3>
      </div>
      <Fahrbahn key={bauteil} netz={netz} breite={W} hoehe={H} vb={W} vh={H} luft={0} start={startId}
        label={`Im Inneren von ${b.name}: Fahre mit Pfeiltasten oder WASD zu einem Spiel, E oder Enter startet es. Links geht es zurück auf die Platine.`}
        brett={<><RaumBild b={bauteil} /><Bahnen netz={netz} farbe={b.farbe} /></>}
        ziele={(fahre, halt) => (
          <>
            <Ausgang k={netz.knoten.get(RAUS)!} aktiv={halt === RAUS} onKlick={() => fahre(RAUS)} />
            {stationen.map(k => <Station key={k.id} k={k} stand={stand} aktiv={halt === k.id} onKlick={() => fahre(k.id)} />)}
          </>
        )}
        betretbar={betretbar} onBetreten={betreten}
        info={halt => {
          const sp = halt ? SPIELE.find(s => s.id === halt) : null;
          return (
            <div className="hx-box p-3 flex flex-col gap-2 min-h-24" role="status" style={sp ? { ["--hx" as string]: sp.farbe } : undefined}>
              {sp ? (
                <>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="hx-mono font-black hx-glow uppercase">{sp.icon} {sp.titel}</span>
                    <span className="hx-mono text-xs opacity-70">Vorbild: {sp.vorbild}{stand.spiele[sp.id]?.best ? ` · ★ ${stand.spiele[sp.id]!.best}` : ""}</span>
                    <button className="hx-btn ml-auto" onClick={() => onSpiel(sp.id)}>▶ Starten (E)</button>
                  </div>
                  <p className="text-sm opacity-90">{sp.kurz}.</p>
                </>
              ) : halt === RAUS ? (
                <div className="flex items-center gap-3 flex-wrap"><span className="hx-mono text-sm">Ausgang zur Platine.</span><button className="hx-btn ml-auto" onClick={onRaus}>⇦ Hinaus (E)</button></div>
              ) : (
                <p className="hx-mono text-sm opacity-80">{b.info}</p>
              )}
            </div>
          );
        }} />
    </div>
  );
}
