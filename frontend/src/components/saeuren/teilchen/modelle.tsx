"use client";
/** Molekülmodelle: Atome als Kugeln, Bindungen, freie Elektronenpaare als kleine Wolken, Ladungsmarke. */
import type { MolId } from "@/lib/saeuren/protonen";

type El = "H" | "O" | "N" | "C" | "Cl";
const FARBE: Record<El, { hell: string; dunkel: string; schrift: string; r: number }> = {
  H: { hell: "#ffffff", dunkel: "#9fb3c2", schrift: "#1d2b33", r: 11 },
  O: { hell: "#ff7a70", dunkel: "#a11d14", schrift: "#ffffff", r: 17 },
  N: { hell: "#6fa8ff", dunkel: "#163f95", schrift: "#ffffff", r: 18 },
  C: { hell: "#7d8890", dunkel: "#1e262c", schrift: "#ffffff", r: 17 },
  Cl: { hell: "#7fe08a", dunkel: "#1b7a34", schrift: "#04260e", r: 21 },
};

type Atom = { el: El; x: number; y: number };
/** Winkel in Grad, 0 = zum Partner hin, 90 = nach unten */
type Modell = {
  atome: Atom[];
  bindungen: [number, number, number?][];
  paare: { an: number; winkel: number }[];
  ladung: number;
  /** Atom, an dem das wandernde Proton hängt, und in welcher Richtung */
  proton?: { an: number; winkel: number };
  /** Elektronenpaar, das ein Proton aufnimmt */
  andock?: number;
};

const L = 32;
const arm = (a: Atom, winkel: number, lang = L) => ({ x: a.x + Math.cos((winkel * Math.PI) / 180) * lang, y: a.y + Math.sin((winkel * Math.PI) / 180) * lang });

function mitH(mitte: El, winkel: number[], paare: number[], ladung: number, proton: number, andock?: number): Modell {
  const z: Atom = { el: mitte, x: 0, y: 0 };
  return {
    atome: [z, ...winkel.map(w => ({ el: "H" as const, ...arm(z, w) }))],
    bindungen: winkel.map((_, i) => [0, i + 1]),
    paare: paare.map(w => ({ an: 0, winkel: w })),
    ladung, proton: { an: 0, winkel: proton }, andock,
  };
}

function essigsaeure(): Modell {
  const c2: Atom = { el: "C", x: -14, y: 0 }, c1: Atom = { el: "C", x: -50, y: 0 };
  const oDoppelt: Atom = { el: "O", ...arm(c2, -75, 36) }, oH: Atom = { el: "O", ...arm(c2, 40, 36) };
  return {
    atome: [c1, c2, oDoppelt, oH, ...[180, 100, 260].map(w => ({ el: "H" as const, ...arm(c1, w, 29) }))],
    bindungen: [[0, 1], [1, 2, 2], [1, 3], [0, 4], [0, 5], [0, 6]],
    paare: [{ an: 2, winkel: -10 }, { an: 2, winkel: -140 }, { an: 3, winkel: 75 }, { an: 3, winkel: 150 }],
    ladung: 0, proton: { an: 3, winkel: -18 }, andock: 0,
  };
}

export const MODELLE: Record<MolId, Modell> = {
  hcl: { atome: [{ el: "Cl", x: 0, y: 0 }], bindungen: [], paare: [90, 180, 270].map(w => ({ an: 0, winkel: w })), ladung: 0, proton: { an: 0, winkel: 0 }, andock: 0 },
  wasser: mitH("O", [135], [40, 215], 0, -30, 0),
  nh3: mitH("N", [110, 190], [25], 0, -55, 0),
  essig: essigsaeure(),
  nh4: mitH("N", [-90, 90, 180], [], 1, 0),
  oh: mitH("O", [], [25, 100, 190], -1, -75, 0),
  h3o: mitH("O", [-125, 125], [65], 1, 0),
};

export type Lage = { x: number; y: number; spiegel: boolean };
const lege = (l: Lage, p: { x: number; y: number }) => ({ x: l.x + (l.spiegel ? -p.x : p.x), y: l.y + p.y });

/** Wo das eigene Proton sitzt */
export function protonOrt(id: MolId, l: Lage) {
  const m = MODELLE[id], p = m.proton!;
  return lege(l, arm(m.atome[p.an], p.winkel, m.atome[p.an].el === "Cl" ? 36 : L));
}
/** Wo ein fremdes Proton andockt */
export function andockOrt(id: MolId, l: Lage) {
  const m = MODELLE[id];
  if (m.andock === undefined) return lege(l, { x: 38, y: 22 });
  const p = m.paare[m.andock];
  return lege(l, arm(m.atome[p.an], p.winkel, L));
}

export function ModellDefs({ id }: { id: string }) {
  return (
    <defs>
      {(Object.keys(FARBE) as El[]).map(el => (
        <radialGradient key={el} id={`${id}-${el}`} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.3" stopColor={FARBE[el].hell} />
          <stop offset="1" stopColor={FARBE[el].dunkel} />
        </radialGradient>
      ))}
    </defs>
  );
}

export function Atomkugel({ defs, el, x, y, text = el }: { defs: string; el: El; x: number; y: number; text?: string }) {
  const f = FARBE[el];
  return (
    <g>
      <circle cx={x} cy={y} r={f.r} fill={`url(#${defs}-${el})`} />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={f.r * 0.95} fontWeight={800} fill={f.schrift}>{text}</text>
    </g>
  );
}

export function Molekuel({ id, lage, defs, gegeben, genommen }: {
  id: MolId; lage: Lage; defs: string;
  /** hat sein Proton abgegeben */ gegeben: boolean;
  /** hat ein fremdes Proton aufgenommen */ genommen: boolean;
}) {
  const m = MODELLE[id];
  const atome = m.atome.map(a => ({ el: a.el, ...lege(lage, a) }));
  const paare = m.paare.filter((_, i) => !(genommen && i === m.andock));
  if (gegeben && m.proton) paare.push(m.proton);
  const ladung = m.ladung - (gegeben ? 1 : 0) + (genommen ? 1 : 0);
  const bindung = (a: { x: number; y: number }, b: { x: number; y: number }, key: string) =>
    <path key={key} d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`} stroke="#c9d8e0" strokeWidth={5} strokeLinecap="round" />;
  const proton = protonOrt(id, lage), ziel = andockOrt(id, lage);
  return (
    <g>
      {paare.map((p, i) => {
        const a = atome[p.an], w = lage.spiegel ? 180 - p.winkel : p.winkel;
        const weit = FARBE[a.el].r + 6;
        return (
          <g key={i} transform={`translate(${a.x} ${a.y}) rotate(${w}) translate(${weit} 0)`}>
            <ellipse rx={8} ry={10} fill="#8fd8ff" opacity={0.3} />
            <circle cy={-3.5} r={2} fill="#e8f8ff" /><circle cy={3.5} r={2} fill="#e8f8ff" />
          </g>
        );
      })}
      {m.bindungen.map(([a, b, n], i) => n === 2
        ? [-3.5, 3.5].map(v => bindung({ x: atome[a].x + v, y: atome[a].y }, { x: atome[b].x + v, y: atome[b].y }, `${i}-${v}`))
        : bindung(atome[a], atome[b], `${i}`))}
      {!gegeben && m.proton && bindung(atome[m.proton.an], proton, "p")}
      {genommen && m.andock !== undefined && bindung(atome[m.paare[m.andock].an], ziel, "z")}
      {atome.map((a, i) => <Atomkugel key={i} defs={defs} el={a.el} x={a.x} y={a.y} />)}
      {ladung !== 0 && (() => {
        const z = atome[m.proton?.an ?? 0];
        const x = z.x + (lage.spiegel ? 19 : -19), y = z.y - 20;
        return (
          <g>
            <circle cx={x} cy={y} r={9} fill={ladung > 0 ? "#ffc24d" : "#5fd39a"} />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={900} fill="#0d1922">{ladung > 0 ? "+" : "−"}</text>
          </g>
        );
      })()}
    </g>
  );
}
