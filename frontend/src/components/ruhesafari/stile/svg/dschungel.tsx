/**
 * Dschungel im Vektor-Stil. Alles selbst gezeichnet. Der lange Ast hat seine
 * Oberkante bei y = 378 (0.42 der Bühne): dort sitzen Tukan, Ara, Faultier,
 * Kapuziner und Harpyie (siehe ort in lib/ruhesafari/szenen/dschungel.ts).
 */
import type { SvgSzene } from "./typen";

function Blatt({ x, y, s, r, farbe }: { x: number; y: number; s: number; r: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M0 0 Q40 -40 100 -10 Q50 20 0 0 Z" fill={farbe} />
      <path d="M0 0 Q50 -12 96 -10" stroke="#00000026" strokeWidth="3" fill="none" />
    </g>
  );
}

const GLUEH = [[200, 560], [420, 660], [760, 600], [1040, 700], [1250, 580], [1460, 660], [620, 760]] as const;

function Hintergrund({ nacht }: { nacht: boolean }) {
  const f = nacht
    ? { fern: "#13302a", mitte: "#173a2e", stamm: "#2a2420", ast: "#33291f", boden: "#1a2e1f", boden2: "#15261a", blatt: "#1e4a34", blatt2: "#24573c", liane: "#1f4430" }
    : { fern: "#7fb88e", mitte: "#4f9a62", stamm: "#6b4a2b", ast: "#7a5532", boden: "#4e7d3a", boden2: "#3f6a30", blatt: "#2f8a4a", blatt2: "#45a85c", liane: "#3c7a3a" };
  return (
    <g>
      <g fill={f.fern}>
        {[0, 260, 520, 780, 1040, 1300, 1560].map((x, i) => <ellipse key={x} cx={x} cy={300 + (i % 2) * 60} rx="190" ry="150" />)}
      </g>
      <g fill={f.stamm}>
        <rect x="150" y="0" width="70" height="900" /><rect x="1180" y="0" width="80" height="900" /><rect x="700" y="0" width="40" height="760" opacity="0.6" />
      </g>
      <g fill={f.mitte}>
        {[100, 420, 900, 1380].map((x, i) => <ellipse key={x} cx={x} cy={120 + (i % 2) * 40} rx="260" ry="140" />)}
      </g>
      {/* der lange Ast */}
      <path d="M0 372 Q400 364 800 376 Q1200 388 1600 370 L1600 404 Q1200 420 800 408 Q400 396 0 404 Z" fill={f.ast} />
      <path d="M0 378 Q400 370 800 382 Q1200 394 1600 376" stroke="#00000022" strokeWidth="4" fill="none" />
      <g stroke={f.liane} strokeWidth="6" fill="none" strokeLinecap="round">
        <path d="M330 400 Q350 520 320 640 Q300 720 330 780" /><path d="M980 410 Q960 520 1000 600" /><path d="M1440 396 Q1470 520 1430 660" />
      </g>
      <path d="M0 760 Q400 730 800 750 Q1200 770 1600 740 L1600 900 L0 900 Z" fill={f.boden} />
      <path d="M0 840 Q400 820 800 846 Q1200 866 1600 830 L1600 900 L0 900 Z" fill={f.boden2} />
      <Blatt x={40} y={380} s={1.1} r={-20} farbe={f.blatt2} />
      <Blatt x={560} y={386} s={0.9} r={-160} farbe={f.blatt} />
      <Blatt x={1120} y={392} s={1} r={-25} farbe={f.blatt2} />
      <Blatt x={1530} y={374} s={0.9} r={-150} farbe={f.blatt} />
      <Blatt x={420} y={760} s={1.4} r={-40} farbe={f.blatt} />
      <Blatt x={1180} y={760} s={1.3} r={-140} farbe={f.blatt2} />
      {nacht && (
        <g fill="#c8f77a">
          {GLUEH.map(([x, y], i) => <circle key={i} className="rs-stern" cx={x} cy={y} r="3.5" style={{ animationDelay: `${i * 0.6}s` }} />)}
        </g>
      )}
    </g>
  );
}

function Vordergrund({ nacht }: { nacht: boolean }) {
  const a = nacht ? "#163a28" : "#2a7a40";
  const b = nacht ? "#1b4630" : "#3a9a52";
  return (
    <g>
      <Blatt x={-20} y={900} s={2.2} r={-55} farbe={a} />
      <Blatt x={60} y={910} s={1.8} r={-25} farbe={b} />
      <Blatt x={1620} y={900} s={2.2} r={-125} farbe={a} />
      <Blatt x={1540} y={910} s={1.7} r={-155} farbe={b} />
    </g>
  );
}

const Tukan = () => (
  <g>
    <path d="M44 100 l-2 -6 M52 100 l0 -6" stroke="#5a7ad8" strokeWidth="3" strokeLinecap="round" />
    <path d="M36 92 L26 104 L40 98 Z" fill="#1d1d22" />
    <ellipse cx="46" cy="72" rx="16" ry="24" fill="#1d1d22" />
    <ellipse cx="54" cy="58" rx="8" ry="10" fill="#fbf3d0" />
    <circle cx="52" cy="44" r="11" fill="#1d1d22" />
    <path d="M58 38 Q84 32 98 46 Q88 56 60 52 Z" fill="#f59a2a" />
    <path d="M60 46 Q80 46 98 46 Q88 56 60 52 Z" fill="#e2572e" />
    <path d="M94 44 L98 46 L94 48 Z" fill="#1d1d22" />
    <circle cx="57" cy="42" r="4" fill="#7fd0f0" /><circle cx="57" cy="42" r="1.8" fill="#111" />
    <path d="M40 92 Q46 96 52 92" stroke="#e2572e" strokeWidth="3" fill="none" />
  </g>
);

const Faultier = () => (
  <g>
    <ellipse cx="50" cy="74" rx="28" ry="24" fill="#9a8466" />
    <path d="M26 74 Q34 60 50 58 Q66 60 74 74" stroke="#8a7456" strokeWidth="3" fill="none" />
    <circle cx="56" cy="48" r="17" fill="#a89276" />
    <ellipse cx="58" cy="50" rx="13" ry="11" fill="#e8dcc4" />
    <path d="M46 46 Q50 52 56 48 M60 48 Q66 52 70 46" stroke="#4a3a28" strokeWidth="5" fill="none" strokeLinecap="round" />
    <circle cx="51" cy="48" r="1.8" fill="#111" /><circle cx="65" cy="48" r="1.8" fill="#111" />
    <ellipse cx="58" cy="54" rx="3" ry="2" fill="#3a2a1c" />
    <path d="M54 58 Q58 61 62 58" stroke="#3a2a1c" strokeWidth="1.5" fill="none" />
    <path d="M30 92 l-4 8 M34 94 l-1 7 M66 92 l4 8 M70 92 l6 7" stroke="#5a4a36" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M40 66 Q44 74 40 80" stroke="#7a9a5a" strokeWidth="2" fill="none" opacity="0.6" />
  </g>
);

const Frosch = () => (
  <g>
    <path d="M26 96 Q18 84 30 80 L36 92 Z M74 96 Q82 84 70 80 L64 92 Z" fill="#2a6ad8" />
    <ellipse cx="50" cy="84" rx="24" ry="14" fill="#3a86f0" />
    <circle cx="38" cy="72" r="7" fill="#3a86f0" /><circle cx="62" cy="72" r="7" fill="#3a86f0" />
    <circle cx="38" cy="71" r="3.4" fill="#111" /><circle cx="62" cy="71" r="3.4" fill="#111" />
    <g fill="#14182a"><circle cx="44" cy="86" r="3" /><circle cx="56" cy="90" r="2.6" /><circle cx="60" cy="80" r="2" /><circle cx="36" cy="88" r="2" /></g>
    <path d="M42 80 Q50 84 58 80" stroke="#14182a" strokeWidth="1.5" fill="none" />
  </g>
);

const Tapir = () => (
  <g>
    <path d="M28 70 L26 98 M62 70 L64 98" stroke="#3a3430" strokeWidth="7" strokeLinecap="round" />
    <path d="M36 72 L36 98 M54 72 L55 98" stroke="#4a423c" strokeWidth="7" strokeLinecap="round" />
    <ellipse cx="44" cy="62" rx="30" ry="18" fill="#5a4f48" />
    <path d="M66 54 Q82 50 90 62 Q96 70 98 78 Q92 80 88 72 Q80 74 70 72 Z" fill="#5a4f48" />
    <ellipse cx="68" cy="50" rx="4" ry="6" fill="#4a423c" />
    <path d="M68 46 L66 42" stroke="#f2eee6" strokeWidth="2" />
    <circle cx="80" cy="60" r="1.6" fill="#111" />
    <path d="M18 56 Q12 60 14 66" stroke="#4a423c" strokeWidth="3" fill="none" />
  </g>
);

const Ara = () => (
  <g>
    <path d="M40 90 Q34 120 30 140 L38 140 Q42 118 48 92 Z" fill="#d9302e" />
    <path d="M36 120 L34 140 L38 140 Z" fill="#2f63d8" />
    <path d="M46 100 l-2 -6 M54 100 l0 -6" stroke="#4a4a4a" strokeWidth="3" strokeLinecap="round" />
    <ellipse cx="50" cy="72" rx="15" ry="24" fill="#e2382e" />
    <path d="M38 64 Q34 84 44 96 Q50 84 50 66 Z" fill="#f2c230" />
    <path d="M38 76 Q36 90 44 98 Q46 88 44 78 Z" fill="#2f63d8" />
    <circle cx="54" cy="46" r="12" fill="#e2382e" />
    <ellipse cx="58" cy="46" rx="6" ry="7" fill="#f6f1ea" />
    <circle cx="58" cy="45" r="2" fill="#111" />
    <path d="M64 42 Q76 44 72 58 Q68 52 64 52 Z" fill="#2b2b2b" />
    <path d="M64 50 Q68 54 64 56 Z" fill="#e8e0d4" />
  </g>
);

const Kapuziner = () => (
  <g>
    <path d="M36 96 Q20 110 26 130 Q30 140 36 136" stroke="#6b4a2e" strokeWidth="5" fill="none" strokeLinecap="round" />
    <ellipse cx="48" cy="80" rx="18" ry="20" fill="#7a5434" />
    <ellipse cx="52" cy="84" rx="10" ry="13" fill="#e8d2b0" />
    <circle cx="54" cy="52" r="15" fill="#e8d2b0" />
    <path d="M40 46 Q54 30 68 46 Q62 40 54 40 Q46 40 40 46 Z" fill="#3a2a1c" />
    <circle cx="49" cy="53" r="2" fill="#111" /><circle cx="59" cy="53" r="2" fill="#111" />
    <ellipse cx="54" cy="60" rx="4" ry="3" fill="#c9a882" />
    <circle cx="38" cy="54" r="4" fill="#c9a882" /><circle cx="70" cy="54" r="4" fill="#c9a882" />
    <path d="M62 78 Q70 86 64 94" stroke="#7a5434" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M42 98 l-2 3 M56 98 l2 3" stroke="#5a3a22" strokeWidth="4" strokeLinecap="round" />
  </g>
);

const Jaguar = () => (
  <g>
    <path d="M18 66 Q4 72 8 90" stroke="#e2a83e" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M28 72 L26 98 M60 72 L62 98" stroke="#c9902e" strokeWidth="6" strokeLinecap="round" />
    <path d="M36 74 L36 98 M54 74 L55 98" stroke="#e2a83e" strokeWidth="6" strokeLinecap="round" />
    <ellipse cx="44" cy="66" rx="28" ry="13" fill="#e2a83e" />
    <ellipse cx="46" cy="72" rx="20" ry="5" fill="#f6dfae" />
    <circle cx="78" cy="58" r="11" fill="#e2a83e" />
    <path d="M70 50 L71 44 L76 49 Z M80 48 L85 44 L85 51 Z" fill="#c9902e" />
    <ellipse cx="86" cy="62" rx="5" ry="4" fill="#f6dfae" />
    <circle cx="89" cy="60" r="1.5" fill="#2b1a0e" />
    <circle cx="81" cy="56" r="1.5" fill="#2b1a0e" />
    <g fill="none" stroke="#2b2015" strokeWidth="1.6">
      {[[26, 62], [36, 58], [46, 61], [56, 58], [64, 63], [32, 69], [52, 67]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" />)}
    </g>
    <g fill="#2b2015">
      {[[26, 62], [36, 58], [46, 61], [56, 58], [64, 63], [74, 54], [10, 84]].map(([x, y]) => <circle key={`p${x}-${y}`} cx={x} cy={y} r="0.9" />)}
    </g>
  </g>
);

const Harpyie = () => (
  <g>
    <path d="M40 100 l-3 -6 M48 100 l0 -6 M56 100 l0 -6 M64 100 l3 -6" stroke="#e2b23a" strokeWidth="3" strokeLinecap="round" />
    <path d="M34 84 L40 112 L52 104 L64 112 L68 84 Z" fill="#6a6e74" />
    <ellipse cx="52" cy="72" rx="20" ry="24" fill="#f1eee6" />
    <path d="M32 60 Q26 84 36 98 Q40 80 38 62 Z M72 60 Q78 84 68 98 Q64 80 66 62 Z" fill="#4a4e56" />
    <path d="M34 56 Q52 46 70 56 L66 62 Q52 54 38 62 Z" fill="#2e3238" />
    <circle cx="52" cy="40" r="14" fill="#b8bcc4" />
    <path d="M40 30 L36 16 L46 28 M48 28 L48 12 L54 27 M58 28 L64 14 L62 30" stroke="#5a5e66" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M60 40 Q70 42 66 52 Q62 48 58 48 Z" fill="#2e3238" />
    <circle cx="56" cy="38" r="2.4" fill="#111" />
  </g>
);

const Leguan = () => (
  <g>
    <path d="M30 94 Q10 96 0 90" stroke="#5aa04a" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M4 91 l3 -2 M10 93 l3 -2" stroke="#3a7a30" strokeWidth="2" />
    <ellipse cx="48" cy="90" rx="22" ry="8" fill="#6ab45a" />
    <path d="M30 84 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5" stroke="#3a7a30" strokeWidth="2" fill="none" />
    <path d="M66 86 Q80 78 92 86 Q90 94 74 94 Z" fill="#6ab45a" />
    <ellipse cx="70" cy="94" rx="5" ry="4" fill="#e8c45a" />
    <circle cx="82" cy="85" r="2" fill="#111" />
    <path d="M36 96 l-3 4 M58 96 l3 4" stroke="#3a7a30" strokeWidth="3" strokeLinecap="round" />
  </g>
);

const Boa = () => (
  <g>
    <path d="M8 98 Q20 80 40 88 Q60 96 74 82 Q86 70 76 62 Q64 56 58 68" stroke="#8a6a3a" strokeWidth="12" fill="none" strokeLinecap="round" />
    <path d="M8 98 Q20 80 40 88 Q60 96 74 82 Q86 70 76 62 Q64 56 58 68" stroke="#c9a46a" strokeWidth="5" fill="none" strokeDasharray="6 7" strokeLinecap="round" />
    <ellipse cx="56" cy="70" rx="9" ry="6" fill="#8a6a3a" />
    <circle cx="52" cy="68" r="1.8" fill="#f2d24a" /><circle cx="52" cy="68" r="0.8" fill="#111" />
    <path d="M47 72 l-5 1 l3 2 M42 73 l-3 -1" stroke="#c43a3a" strokeWidth="1.2" fill="none" />
  </g>
);

export const DSCHUNGEL_SVG: SvgSzene = {
  himmel: { tag: ["#a8dcc4", "#eaf6dc"], nacht: ["#071a16", "#1c3a30"] },
  bogen: { rand: 360, scheitel: 90 },
  Hintergrund,
  Vordergrund,
  wolke: "#6c7a72",
  tiere: {
    leguan: Leguan, boa: Boa,
    tukan: Tukan, faultier: Faultier, frosch: Frosch, tapir: Tapir,
    ara: Ara, kapuziner: Kapuziner, jaguar: Jaguar, harpyie: Harpyie,
  },
};
