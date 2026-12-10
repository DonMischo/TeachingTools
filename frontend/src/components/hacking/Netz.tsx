"use client";
/**
 * Das Netz: isometrische Spielwelt. Schwebende Plattformen mit Brücken über Schichten aus Code
 * und leerem Raum, darunter pulsierende Datensäulen und leuchtende Wellen (Bloom per SVG-Filter).
 * Jede Plattform ist ein Spiel.
 */
import { useMemo } from "react";
import { zufall } from "@/lib/hacking/zufall";
import { BRUECKEN, SPIELE, TOR, type Sektor, type Spiel, type SpielId } from "@/lib/hacking/spiele";
import type { SimStand } from "@/lib/simStand";

const S = 62, T = 36;          // eine Gittereinheit: 62 nach rechts, 36 nach unten (30°)
const OX = 600, OY = 150;
const SEITE = 1.6;             // Kantenlänge einer Plattform in Gittereinheiten
const DICKE = 16;
const BREITE = 1200, HOEHE = 900;

const p = (gx: number, gy: number, gz: number): [number, number] => [OX + (gx - gy) * S, OY + (gx + gy) * T - gz];
const pt = (...punkte: [number, number][]) => punkte.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

type Platz = { id: string; gx: number; gy: number; gz: number; farbe: string };

/** Ein Quader mit Streifen wie die Pegel im Equalizer. */
function Saeule({ gx, gy, w, z0, z1, farbe }: { gx: number; gy: number; w: number; z0: number; z1: number; farbe: string }) {
  const oben = pt(p(gx, gy, z1), p(gx + w, gy, z1), p(gx + w, gy + w, z1), p(gx, gy + w, z1));
  const links = pt(p(gx, gy + w, z1), p(gx + w, gy + w, z1), p(gx + w, gy + w, z0), p(gx, gy + w, z0));
  const rechts = pt(p(gx + w, gy + w, z1), p(gx + w, gy, z1), p(gx + w, gy, z0), p(gx + w, gy + w, z0));
  const streifen: number[] = [];
  for (let z = z0 + 8; z < z1; z += 9) streifen.push(z);
  return (
    <g>
      <polygon points={links} fill={farbe} opacity={0.42} />
      <polygon points={rechts} fill={farbe} opacity={0.24} />
      <polygon points={oben} fill={farbe} opacity={0.7} />
      {streifen.map(z => {
        const [a, b] = p(gx, gy + w, z), [c, d] = p(gx + w, gy + w, z), [e, f] = p(gx + w, gy, z);
        return <polyline key={z} points={pt([a, b], [c, d], [e, f])} fill="none" stroke="#03090d" strokeWidth={3} opacity={0.7} />;
      })}
    </g>
  );
}

function Bruecke({ von, nach }: { von: Platz; nach: Platz }) {
  const laengs = von.gx === nach.gx ? "y" : "x";
  const [a, b] = (laengs === "x" ? von.gx <= nach.gx : von.gy <= nach.gy) ? [von, nach] : [nach, von];
  const w = 0.2;
  const mx = a.gx + SEITE / 2, my = a.gy + SEITE / 2;
  // Anfang und Ende liegen an den Plattformkanten
  const [x0, y0, x1, y1] = laengs === "x" ? [a.gx + SEITE, my, b.gx, my] : [mx, a.gy + SEITE, mx, b.gy];
  const eck = (x: number, y: number, z: number, dq: number): [number, number] => (laengs === "x" ? p(x, y + dq, z) : p(x + dq, y, z));
  const oben = pt(eck(x0, y0, a.gz, -w), eck(x1, y1, b.gz, -w), eck(x1, y1, b.gz, w), eck(x0, y0, a.gz, w));
  const kante = pt(eck(x0, y0, a.gz, w), eck(x1, y1, b.gz, w), eck(x1, y1, b.gz - 7, w), eck(x0, y0, a.gz - 7, w));
  const mitte = [eck(x0, y0, a.gz, 0), eck(x1, y1, b.gz, 0)];
  const id = `hx-br-${a.id}-${b.id}`;
  return (
    <g>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={mitte[0][0]} y1={mitte[0][1]} x2={mitte[1][0]} y2={mitte[1][1]}>
          <stop offset="0" stopColor={a.farbe} /><stop offset="1" stopColor={b.farbe} />
        </linearGradient>
      </defs>
      <polygon points={kante} fill={`url(#${id})`} opacity={0.35} />
      <polygon points={oben} fill="#06161c" stroke={`url(#${id})`} strokeWidth={2} />
      <polyline points={pt(mitte[0], mitte[1])} stroke={`url(#${id})`} strokeWidth={2.2} fill="none" className="hx-paket" opacity={0.95} />
    </g>
  );
}

function Plattform({ s, stand, onOpen }: { s: Spiel; stand: SimStand; onOpen: (id: SpielId) => void }) {
  const { gx, gy, gz, farbe } = s;
  const a = p(gx, gy, gz), r = p(gx + SEITE, gy, gz), v = p(gx + SEITE, gy + SEITE, gz), l = p(gx, gy + SEITE, gz);
  const unten = (q: [number, number]): [number, number] => [q[0], q[1] + DICKE];
  const mitte = p(gx + SEITE / 2, gy + SEITE / 2, gz);
  const best = stand.spiele[s.id]?.best ?? 0;
  const geschafft = (stand.spiele[s.id]?.runden ?? 0) > 0;
  const linien: React.ReactNode[] = [];
  for (let i = 1; i < 4; i++) {
    const f = (i / 4) * SEITE;
    linien.push(
      <line key={`a${i}`} x1={p(gx + f, gy, gz)[0]} y1={p(gx + f, gy, gz)[1]} x2={p(gx + f, gy + SEITE, gz)[0]} y2={p(gx + f, gy + SEITE, gz)[1]} />,
      <line key={`b${i}`} x1={p(gx, gy + f, gz)[0]} y1={p(gx, gy + f, gz)[1]} x2={p(gx + SEITE, gy + f, gz)[0]} y2={p(gx + SEITE, gy + f, gz)[1]} />,
    );
  }
  return (
    <g className="hx-knoten" role="button" tabIndex={0} aria-label={`${s.titel} – ${s.kurz}. Vorbild: ${s.vorbild}`}
      onClick={() => onOpen(s.id)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(s.id); } }}>
      <g className="hx-schweb" style={{ animationDelay: `${(gx * 7 + gy * 3) % 5 * -1.1}s` }}>
        <g filter="url(#hx-bloom)">
          <polygon points={pt(l, v, unten(v), unten(l))} fill={farbe} opacity={0.3} />
          <polygon points={pt(v, r, unten(r), unten(v))} fill={farbe} opacity={0.16} />
          <polygon className="hx-deck" points={pt(a, r, v, l)} fill="#071c24" stroke={farbe} strokeWidth={2.4} />
          <g stroke={farbe} strokeWidth={0.8} opacity={0.4}>{linien}</g>
          <ellipse cx={mitte[0]} cy={mitte[1]} rx={46} ry={26} fill="none" stroke={farbe} strokeWidth={1.6} opacity={0.8} />
        </g>
        {/* Lichtsäule über der Plattform */}
        <polygon points={pt([mitte[0] - 34, mitte[1]], [mitte[0] + 34, mitte[1]], [mitte[0] + 20, mitte[1] - 95], [mitte[0] - 20, mitte[1] - 95])}
          fill="url(#hx-strahl)" style={{ color: farbe }} opacity={geschafft ? 0.9 : 0.5} />
        <g className="hx-hub">
          <text x={mitte[0]} y={mitte[1] - 30} textAnchor="middle" fontSize={38} filter="url(#hx-bloom)">{s.icon}</text>
        </g>
        {geschafft && <text x={r[0] - 16} y={r[1] + 4} fontSize={20} fill="#fff" textAnchor="middle" filter="url(#hx-bloom)">✔</text>}
        <text x={v[0]} y={v[1] + DICKE + 22} textAnchor="middle" fontSize={21} fontWeight={800} fill={farbe} stroke="#03090d" strokeWidth={5} paintOrder="stroke" style={{ letterSpacing: ".04em" }}>
          {s.titel.toUpperCase()}
        </text>
        <text x={v[0]} y={v[1] + DICKE + 43} textAnchor="middle" fontSize={15} fill="#bff6f1" stroke="#03090d" strokeWidth={4} paintOrder="stroke">{s.vorbild}</text>
        {best > 0 && <text x={v[0]} y={v[1] + DICKE + 62} textAnchor="middle" fontSize={15} fill="#fff" stroke="#03090d" strokeWidth={4} paintOrder="stroke">★ {best}</text>}
      </g>
    </g>
  );
}

export default function Netz({ stand, onOpen, sektor = 1 }: { stand: SimStand; onOpen: (id: SpielId) => void; sektor?: Sektor }) {
  const hier = SPIELE.filter(s => s.sektor === sektor);
  const welt = useMemo(() => {
    const r = zufall(2077);
    const hex = () => Array.from({ length: 4 }, () => Math.floor(r() * 256).toString(16).toUpperCase().padStart(2, "0")).join(" ");
    const schichten = [-170, -320].map((z, k) => ({
      z,
      text: Array.from({ length: 46 }, () => ({ gx: -1.5 + r() * 11.5, gy: -1.5 + r() * 11.5, t: hex(), o: 0.1 + r() * 0.22 })),
      farbe: k ? "#0c6f6f" : "#14a8a3",
    }));
    const saeulen = Array.from({ length: 22 }, () => {
      const gx = -1 + Math.floor(r() * 10) + (r() < 0.5 ? 0 : 0.5), gy = -1 + Math.floor(r() * 10);
      return { gx, gy, h: 80 + r() * 230, w: 0.62 + r() * 0.2, v: r() * -3, d: 2.2 + r() * 3, lo: 0.55 + r() * 0.35,
        farbe: ["#2fe3da", "#7ff5ee", "#19b9c4"][Math.floor(r() * 3)] };
    }).sort((x, y) => x.gx + x.gy - (y.gx + y.gy));
    const wellen = Array.from({ length: 6 }, (_, i) => {
      const y0 = 440 + i * 26 - (i % 2) * 140, amp = 40 + r() * 60, ph = r() * 6.28, f = 0.004 + r() * 0.004;
      let d = "";
      for (let x = -40; x <= BREITE + 40; x += 16) d += `${x === -40 ? "M" : "L"}${x},${(y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph) * amp * 0.3).toFixed(1)} `;
      return { d, dauer: 7 + r() * 9, breite: 1.4 + r() * 1.6, farbe: i % 3 === 0 ? "#e9ffff" : "#36f0e6" };
    });
    const staub = Array.from({ length: 70 }, () => ({ x: r() * BREITE, y: r() * HOEHE, r: 0.8 + r() * 1.6, v: r() * -4 }));
    return { schichten, saeulen, wellen, staub };
  }, []);

  const plaetze: Platz[] = [{ id: "tor", ...TOR }, ...hier.map(s => ({ id: s.id, gx: s.gx, gy: s.gy, gz: s.gz, farbe: s.farbe }))];
  const platz = (id: string) => plaetze.find(q => q.id === id)!;
  const sortiert = [...hier].sort((x, y) => x.gx + x.gy - (y.gx + y.gy));

  // Das Tor: Start der Reise, Gesamtpunkte
  const gesamt = Object.values(stand.spiele).reduce((n, s) => n + s.best, 0);
  const torA = p(TOR.gx, TOR.gy, TOR.gz), torR = p(TOR.gx + SEITE, TOR.gy, TOR.gz), torV = p(TOR.gx + SEITE, TOR.gy + SEITE, TOR.gz), torL = p(TOR.gx, TOR.gy + SEITE, TOR.gz);
  const torM = p(TOR.gx + SEITE / 2, TOR.gy + SEITE / 2, TOR.gz);
  const u = (q: [number, number]): [number, number] => [q[0], q[1] + DICKE];

  return (
    <svg className="hx-netz" viewBox={`0 0 ${BREITE} ${HOEHE}`} role="group" aria-label={`Das Netz, Sektor ${sektor}: acht schwebende Plattformen, jede ein Hacking-Spiel`}>
      <defs>
        <filter id="hx-bloom" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="hx-bloom-stark" x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="9" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <linearGradient id="hx-strahl" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.55" /><stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="hx-dunst" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#19f0e6" stopOpacity="0.22" /><stop offset="1" stopColor="#19f0e6" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx={600} cy={500} rx={560} ry={260} fill="url(#hx-dunst)" />

      {/* Schichten aus Code in der Tiefe */}
      {welt.schichten.map(({ z, text, farbe }) => (
        <g key={z} opacity={z < -200 ? 0.6 : 0.85}>
          <polygon points={pt(p(-1.5, -1.5, z), p(10, -1.5, z), p(10, 10, z), p(-1.5, 10, z))} fill={farbe} opacity={0.06} stroke={farbe} strokeWidth={1} />
          <g stroke={farbe} strokeWidth={0.7} opacity={0.35}>
            {Array.from({ length: 12 }, (_, i) => -1.5 + i).map(v => (
              <g key={v}>
                <line x1={p(v, -1.5, z)[0]} y1={p(v, -1.5, z)[1]} x2={p(v, 10, z)[0]} y2={p(v, 10, z)[1]} />
                <line x1={p(-1.5, v, z)[0]} y1={p(-1.5, v, z)[1]} x2={p(10, v, z)[0]} y2={p(10, v, z)[1]} />
              </g>
            ))}
          </g>
          {text.map((c, i) => { const [x, y] = p(c.gx, c.gy, z); return (
            <text key={i} transform={`matrix(0.866 0.5 -0.866 0.5 ${x.toFixed(1)} ${y.toFixed(1)})`} fontSize={11} fill={farbe} opacity={c.o * 2.4}>{c.t}</text>
          ); })}
        </g>
      ))}

      {/* Datensäulen wie ein Equalizer */}
      <g filter="url(#hx-bloom)" opacity={0.7}>
        {welt.saeulen.map((s, i) => (
          <g key={i} className="hx-saeule" style={{ ["--dauer" as string]: `${s.d}s`, ["--vz" as string]: `${s.v}s`, ["--lo" as string]: s.lo }}>
            <Saeule gx={s.gx} gy={s.gy} w={s.w} z0={-320} z1={Math.min(-320 + s.h, -60)} farbe={s.farbe} />
          </g>
        ))}
      </g>

      {/* Leuchtende Wellen */}
      <g filter="url(#hx-bloom-stark)" opacity={0.85}>
        {welt.wellen.map((w, i) => <path key={i} d={w.d} className="hx-welle" stroke={w.farbe} strokeWidth={w.breite} style={{ ["--dauer" as string]: `${w.dauer}s` }} />)}
      </g>

      {/* Brücken, dann Plattformen von hinten nach vorn */}
      {BRUECKEN.filter(([a, b]) => plaetze.some(q => q.id === a) && plaetze.some(q => q.id === b)).map(([a, b]) => <Bruecke key={`${a}${b}`} von={platz(a)} nach={platz(b)} />)}

      <g>
        <g className="hx-schweb">
          <g filter="url(#hx-bloom)">
            <polygon points={pt(torL, torV, u(torV), u(torL))} fill="#19f0e6" opacity={0.3} />
            <polygon points={pt(torV, torR, u(torR), u(torV))} fill="#19f0e6" opacity={0.16} />
            <polygon points={pt(torA, torR, torV, torL)} fill="#071c24" stroke="#19f0e6" strokeWidth={2.4} />
            <ellipse cx={torM[0]} cy={torM[1]} rx={50} ry={28} fill="none" stroke="#19f0e6" strokeWidth={1.6} className="hx-blink" />
            <ellipse cx={torM[0]} cy={torM[1]} rx={26} ry={14} fill="#19f0e6" opacity={0.25} />
          </g>
          <text x={torV[0]} y={torV[1] + DICKE + 22} textAnchor="middle" fontSize={21} fontWeight={800} fill="#19f0e6" stroke="#03090d" strokeWidth={5} paintOrder="stroke" style={{ letterSpacing: ".04em" }}>GATEWAY</text>
          <text x={torV[0]} y={torV[1] + DICKE + 43} textAnchor="middle" fontSize={15} fill="#bff6f1" stroke="#03090d" strokeWidth={4} paintOrder="stroke">Du bist hier · {gesamt} Punkte</text>
        </g>
      </g>
      {sortiert.map(s => <Plattform key={s.id} s={s} stand={stand} onOpen={onOpen} />)}

      {/* Funken */}
      <g fill="#bffcf7">
        {welt.staub.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} className="hx-blink" style={{ animationDelay: `${d.v}s` }} opacity={0.6} />)}
      </g>
    </svg>
  );
}
