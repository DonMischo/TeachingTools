/**
 * Korallenriff im Vektor-Stil. Alles selbst gezeichnet.
 * Tiere: Kasten 100 × 100, Blick nach rechts, unterster Punkt unten Mitte.
 */
import type { SvgSzene } from "./typen";

function Koralle({ x, y, s, farbe }: { x: number; y: number; s: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={farbe} strokeWidth="14" strokeLinecap="round" fill="none">
      <path d="M0 0 L0 -60 M0 -40 L-30 -80 M0 -50 L28 -96 M-30 -80 L-40 -110 M-30 -80 L-10 -112 M28 -96 L46 -120 M28 -96 L18 -130" />
    </g>
  );
}

function Faecher({ x, y, s, farbe }: { x: number; y: number; s: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 Q-70 -40 -60 -120 Q0 -150 60 -120 Q70 -40 0 0 Z" fill={farbe} opacity="0.9" />
      <path d="M0 0 L-40 -110 M0 0 L0 -135 M0 0 L40 -110 M0 -60 L-50 -80 M0 -60 L50 -80" stroke="#00000022" strokeWidth="4" />
    </g>
  );
}

function Hirn({ x, y, s, farbe }: { x: number; y: number; s: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-60 0 Q-60 -60 0 -62 Q60 -60 60 0 Z" fill={farbe} />
      <path d="M-44 -10 q10 -20 20 0 q10 -20 20 0 q10 -20 20 0 q10 -20 20 0 M-36 -32 q10 -16 18 0 q10 -16 18 0 q10 -16 18 0" stroke="#00000026" strokeWidth="4" fill="none" />
    </g>
  );
}

function Seegras({ x, y, farbe }: { x: number; y: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={farbe} strokeWidth="7" fill="none" strokeLinecap="round">
      <path d="M0 0 Q-14 -40 4 -80 Q18 -110 6 -150" />
      <path d="M14 0 Q26 -44 12 -90 Q4 -112 16 -130" />
      <path d="M-12 0 Q-26 -30 -14 -64" />
    </g>
  );
}

const BLASEN = [[180, 0], [520, 2.2], [930, 4.1], [1260, 1.3], [1460, 3.3]] as const;

function Hintergrund({ nacht }: { nacht: boolean }) {
  const f = nacht
    ? { licht: "#7fb7ff", sand: "#2f3550", sand2: "#262b44", fels: "#1e2340", k1: "#5a3a6a", k2: "#6a4a3a", k3: "#3a4f6a", gras: "#24484a" }
    : { licht: "#ffffff", sand: "#ecd9a4", sand2: "#dcc58c", fels: "#6d7f8f", k1: "#ef7b8f", k2: "#f5a04a", k3: "#9b7be0", gras: "#3f9a6a" };
  return (
    <g>
      <g opacity={nacht ? 0.06 : 0.14} fill={f.licht}>
        <path d="M200 0 L320 0 L520 900 L260 900 Z" />
        <path d="M640 0 L720 0 L900 900 L700 900 Z" />
        <path d="M1100 0 L1220 0 L1380 900 L1120 900 Z" />
      </g>
      <path d="M0 640 Q200 600 380 630 Q520 560 700 610 Q900 640 1100 590 Q1300 560 1600 620 L1600 900 L0 900 Z" fill={f.fels} opacity="0.55" />
      <path d="M0 770 Q400 740 800 765 Q1200 790 1600 755 L1600 900 L0 900 Z" fill={f.sand} />
      <path d="M0 840 Q400 820 800 845 Q1200 865 1600 835 L1600 900 L0 900 Z" fill={f.sand2} />
      <Faecher x={300} y={760} s={1.3} farbe={f.k3} />
      <Koralle x={560} y={770} s={1.1} farbe={f.k1} />
      <Hirn x={760} y={775} s={1.2} farbe={f.k2} />
      <Faecher x={1180} y={760} s={1.1} farbe={f.k1} />
      <Koralle x={1380} y={770} s={1.3} farbe={f.k2} />
      <Seegras x={950} y={790} farbe={f.gras} />
      <Seegras x={120} y={800} farbe={f.gras} />
      <g fill="none" stroke={nacht ? "#9fc4e8" : "#ffffff"} strokeWidth="3" opacity="0.5">
        {BLASEN.map(([x, d]) => (
          <g key={x} className="rs-blasen" style={{ animationDelay: `${-d}s` }}>
            <circle cx={x} cy="700" r="8" /><circle cx={x + 14} cy="740" r="5" /><circle cx={x - 6} cy="770" r="4" />
          </g>
        ))}
      </g>
    </g>
  );
}

function Vordergrund({ nacht }: { nacht: boolean }) {
  return (
    <g>
      <Koralle x={60} y={930} s={1.5} farbe={nacht ? "#4a2f5a" : "#d9566e"} />
      <Hirn x={1520} y={915} s={1.4} farbe={nacht ? "#3a3550" : "#c9874a"} />
      <Seegras x={1340} y={905} farbe={nacht ? "#1d3b3d" : "#2f7e55"} />
    </g>
  );
}

const Clownfisch = () => (
  <g>
    <path d="M18 72 L4 58 L6 90 Z" fill="#f47a1f" stroke="#222" strokeWidth="2" />
    <path d="M40 56 Q52 40 66 56 Z" fill="#f47a1f" stroke="#222" strokeWidth="2" />
    <ellipse cx="50" cy="74" rx="34" ry="18" fill="#f47a1f" stroke="#222" strokeWidth="2" />
    <path d="M30 58 Q24 74 30 90 L38 91 Q32 74 38 57 Z" fill="#fff" stroke="#222" strokeWidth="1.5" />
    <path d="M52 56 Q46 74 52 92 L60 91 Q54 74 60 57 Z" fill="#fff" stroke="#222" strokeWidth="1.5" />
    <path d="M72 62 Q68 74 72 86 L77 82 Q74 74 77 66 Z" fill="#fff" stroke="#222" strokeWidth="1.5" />
    <path d="M44 88 Q50 98 58 90" fill="#f47a1f" stroke="#222" strokeWidth="2" />
    <circle cx="74" cy="70" r="3" fill="#111" /><circle cx="75" cy="69" r="1" fill="#fff" />
  </g>
);

const Doktorfisch = () => (
  <g>
    <path d="M14 70 L0 54 Q6 70 0 88 Z" fill="#ffd23a" />
    <path d="M18 70 Q30 40 60 46 Q86 50 92 70 Q86 90 60 94 Q30 98 18 70 Z" fill="#2f63d8" />
    <path d="M30 58 Q50 50 72 60 Q62 66 54 64 Q40 62 30 76 Q26 66 30 58 Z" fill="#14234f" />
    <path d="M36 46 Q60 34 80 52 Q60 44 36 52 Z" fill="#2349a8" />
    <path d="M36 92 Q60 102 80 88 Q60 96 36 88 Z" fill="#2349a8" />
    <circle cx="80" cy="64" r="3.2" fill="#111" /><circle cx="81" cy="63" r="1" fill="#fff" />
    <path d="M90 72 q3 2 0 4" stroke="#14234f" strokeWidth="2" fill="none" />
  </g>
);

const Seestern = () => (
  <g>
    <path d="M50 52 L58 72 L80 72 L62 84 L70 100 L50 90 L30 100 L38 84 L20 72 L42 72 Z"
      fill="#e9573f" stroke="#b83a26" strokeWidth="3" strokeLinejoin="round" />
    <g fill="#ffc29a">
      <circle cx="50" cy="66" r="2" /><circle cx="50" cy="78" r="2.4" /><circle cx="62" cy="77" r="1.8" />
      <circle cx="38" cy="77" r="1.8" /><circle cx="44" cy="88" r="1.8" /><circle cx="57" cy="88" r="1.8" />
    </g>
  </g>
);

const Qualle = () => (
  <g>
    <g stroke="#f3a6d8" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.85">
      <path d="M36 50 Q30 70 38 84 Q44 94 38 100" /><path d="M46 52 Q52 70 44 86" />
      <path d="M56 52 Q50 72 58 90" /><path d="M66 50 Q72 70 62 96" />
    </g>
    <g stroke="#e77fc0" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.7">
      <path d="M46 50 Q40 64 48 76" /><path d="M56 50 Q62 64 54 78" />
    </g>
    <path d="M22 50 Q22 14 50 14 Q78 14 78 50 Q72 46 64 50 Q57 45 50 50 Q43 45 36 50 Q28 46 22 50 Z" fill="#f6b8e2" opacity="0.88" />
    <path d="M32 34 Q40 22 54 22" stroke="#fff" strokeWidth="3" fill="none" opacity="0.7" strokeLinecap="round" />
  </g>
);

const Schildkroete = () => (
  <g>
    <path d="M30 78 Q14 92 8 96 Q20 98 36 86 Z" fill="#8cae5a" />
    <path d="M62 60 Q76 44 92 40 Q84 58 70 70 Z" fill="#8cae5a" />
    <path d="M58 84 Q72 96 82 98 Q76 86 64 78 Z" fill="#8cae5a" />
    <path d="M30 62 Q20 50 10 48 Q14 60 26 70 Z" fill="#8cae5a" />
    <ellipse cx="84" cy="66" rx="11" ry="8" fill="#9cbc68" />
    <circle cx="88" cy="63" r="2" fill="#111" />
    <ellipse cx="48" cy="70" rx="30" ry="20" fill="#7b5a2e" />
    <path d="M48 52 L58 62 L54 76 L42 76 L38 62 Z M38 62 L24 66 M58 62 L72 66 M42 76 L32 86 M54 76 L64 86 M48 52 L48 50"
      stroke="#5a3f1c" strokeWidth="2.5" fill="#94703a" strokeLinejoin="round" />
  </g>
);

const Oktopus = () => (
  <g>
    <g stroke="#d9573a" strokeWidth="6" fill="none" strokeLinecap="round">
      <path d="M36 72 Q24 86 14 82 Q8 78 12 74" />
      <path d="M42 76 Q36 92 26 97" />
      <path d="M50 78 Q50 94 44 99" />
      <path d="M58 76 Q64 92 74 97" />
      <path d="M64 72 Q76 86 86 82 Q92 78 88 74" />
    </g>
    <ellipse cx="50" cy="56" rx="22" ry="24" fill="#e8694a" />
    <ellipse cx="44" cy="44" rx="6" ry="8" fill="#f39a7a" opacity="0.7" />
    <circle cx="42" cy="62" r="4.5" fill="#fff" /><circle cx="58" cy="62" r="4.5" fill="#fff" />
    <circle cx="43" cy="63" r="2.4" fill="#222" /><circle cx="59" cy="63" r="2.4" fill="#222" />
    <g fill="#c4472c"><circle cx="38" cy="40" r="2" /><circle cx="60" cy="44" r="2.4" /><circle cx="52" cy="36" r="1.6" /></g>
  </g>
);

const Seepferdchen = () => (
  <g>
    <path d="M52 100 Q36 96 40 84 Q46 76 54 82 Q58 88 50 90" stroke="#f2c230" strokeWidth="6" fill="none" strokeLinecap="round" />
    <path d="M48 84 Q34 70 40 50 Q44 34 54 30 Q66 30 64 46 Q60 60 62 74 Q62 84 52 86 Z" fill="#f2c230" />
    <path d="M54 30 Q56 18 66 16 Q76 16 78 24 L92 26 L92 31 L76 32 Q70 36 64 36 Z" fill="#f2c230" />
    <path d="M58 16 L56 8 L62 13 L64 6 L66 14" stroke="#d99a16" strokeWidth="2.5" fill="none" strokeLinejoin="round" />
    <path d="M40 48 Q30 52 32 60 Q38 56 42 58" fill="#f7d86a" />
    <g stroke="#d99a16" strokeWidth="1.6"><path d="M46 44 h12 M44 52 h14 M44 60 h14 M46 68 h14 M48 76 h12" /></g>
    <circle cx="70" cy="23" r="2.2" fill="#111" />
  </g>
);

const Mantarochen = () => (
  <g>
    <path d="M20 86 Q4 92 0 98" stroke="#25364f" strokeWidth="3" fill="none" />
    <path d="M24 84 Q40 54 60 62 Q74 66 86 50 Q96 70 84 78 Q66 92 40 88 Q30 88 24 84 Z" fill="#2d4566" />
    <path d="M40 86 Q58 92 80 78 Q70 90 52 92 Z" fill="#d6e3ef" />
    <path d="M84 62 L96 58 M84 70 L98 70" stroke="#2d4566" strokeWidth="5" strokeLinecap="round" />
    <circle cx="82" cy="64" r="1.8" fill="#9fc4e8" />
    <path d="M50 70 q4 -2 8 0 M44 74 q4 -2 8 0" stroke="#3f5f88" strokeWidth="2" fill="none" />
  </g>
);

const Einsiedlerkrebs = () => (
  <g>
    <path d="M40 98 Q24 98 22 80 Q22 58 44 56 Q64 58 64 76 Q60 72 52 72 Q42 74 44 86 Z" fill="#e8c9a0" />
    <path d="M30 70 Q40 62 52 64 M28 82 Q36 76 46 78" stroke="#c49a6a" strokeWidth="2.5" fill="none" />
    <ellipse cx="62" cy="88" rx="14" ry="9" fill="#e2583e" />
    <path d="M70 84 Q84 78 88 86 Q84 94 72 92 Z" fill="#e2583e" />
    <path d="M58 96 l-4 4 M64 97 l0 3 M70 96 l4 4" stroke="#c43a26" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M66 80 L64 70 M72 80 L74 70" stroke="#c43a26" strokeWidth="2" />
    <circle cx="64" cy="69" r="2.2" fill="#111" /><circle cx="74" cy="69" r="2.2" fill="#111" />
  </g>
);

const Muraene = () => (
  <g>
    <path d="M0 100 Q10 80 30 76 Q54 72 70 60 Q84 50 96 56 Q100 66 90 70 Q76 74 62 84 Q44 96 20 100 Z" fill="#6e8a3a" />
    <g fill="#c9d46a" opacity="0.8">
      {[[20, 90], [32, 84], [44, 80], [56, 74], [66, 66], [78, 60]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" />)}
    </g>
    <path d="M86 66 Q94 70 98 64" stroke="#3a4a1e" strokeWidth="2" fill="none" />
    <circle cx="88" cy="58" r="2.2" fill="#f2d24a" /><circle cx="88" cy="58" r="1" fill="#111" />
    <path d="M60 68 Q66 56 74 54" stroke="#4e6a2a" strokeWidth="3" fill="none" />
  </g>
);

export const RIFF_SVG: SvgSzene = {
  himmel: { tag: ["#56c3df", "#0c5f8f"], nacht: ["#0b2448", "#030d1c"] },
  bogen: { rand: 0, scheitel: 0 },
  unterWasser: true,
  Hintergrund,
  Vordergrund,
  wolke: "#4a5a6a",
  tiere: {
    einsiedlerkrebs: Einsiedlerkrebs, muraene: Muraene,
    clownfisch: Clownfisch, doktorfisch: Doktorfisch, seestern: Seestern, qualle: Qualle,
    schildkroete: Schildkroete, oktopus: Oktopus, seepferdchen: Seepferdchen, mantarochen: Mantarochen,
  },
};
