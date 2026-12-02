/**
 * Savanne im Vektor-Stil. Alles selbst gezeichnet (eigene Formen, keine Vorlage).
 * Tiere: Kasten 100 × 100, Blick nach rechts, Füße unten Mitte.
 */
import type { SvgSzene } from "./typen";

function Akazie({ x, y, s, nacht }: { x: number; y: number; s: number; nacht: boolean }) {
  const stamm = nacht ? "#2a2238" : "#6b4a2b";
  const krone = nacht ? "#2c3a3a" : "#6f8a3a";
  const hell = nacht ? "#34474a" : "#86a347";
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-6 0 L-4 -70 Q-30 -95 -60 -104 M-4 -70 Q10 -100 40 -112 M-2 -60 Q20 -80 58 -96 L4 -60 L6 0 Z"
        fill={stamm} stroke={stamm} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      <ellipse cx="-4" cy="-112" rx="96" ry="20" fill={krone} />
      <ellipse cx="-30" cy="-120" rx="52" ry="14" fill={hell} />
      <ellipse cx="34" cy="-118" rx="44" ry="12" fill={hell} />
    </g>
  );
}

function Busch({ x, y, s, farbe }: { x: number; y: number; s: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={farbe}>
      <ellipse cx="0" cy="-10" rx="30" ry="14" />
      <ellipse cx="-18" cy="-6" rx="18" ry="10" />
      <ellipse cx="20" cy="-6" rx="20" ry="10" />
    </g>
  );
}

function Hintergrund({ nacht }: { nacht: boolean }) {
  const f = nacht
    ? { berg: "#2b2c4d", schnee: "#4a4f78", huegel: "#34345a", ebene: "#3f3b58", band: "#38344f", nah: "#463f5c", busch: "#2f3d45" }
    : { berg: "#b8a9c6", schnee: "#efe9f3", huegel: "#d3b98a", ebene: "#e3ba63", band: "#d6aa52", nah: "#e9c46e", busch: "#7f9442" };
  return (
    <g>
      {/* ferner Berg mit Schneekappe */}
      <path d="M120 540 L420 330 Q450 310 480 330 L800 540 Z" fill={f.berg} />
      <path d="M380 358 L420 330 Q450 310 480 330 L520 358 L490 350 L466 366 L446 348 L420 364 L404 352 Z" fill={f.schnee} />
      {/* Hügel */}
      <path d="M0 545 C200 495 380 512 560 532 C760 488 980 488 1180 528 C1330 505 1480 508 1600 530 L1600 900 L0 900 Z" fill={f.huegel} />
      {/* Ebene mit Bändern */}
      <path d="M0 585 C300 565 600 575 900 570 C1200 565 1400 575 1600 570 L1600 900 L0 900 Z" fill={f.ebene} />
      <path d="M0 680 C400 660 800 690 1200 670 C1400 662 1500 668 1600 664 L1600 900 L0 900 Z" fill={f.band} />
      <path d="M0 790 C300 772 700 800 1100 782 C1350 772 1500 780 1600 776 L1600 900 L0 900 Z" fill={f.nah} />
      <Busch x={980} y={575} s={0.8} farbe={f.busch} />
      <Busch x={640} y={590} s={1.1} farbe={f.busch} />
      <Akazie x={1010} y={566} s={0.55} nacht={nacht} />
      <Akazie x={1330} y={640} s={1.25} nacht={nacht} />
      <Akazie x={230} y={690} s={1.55} nacht={nacht} />
    </g>
  );
}

function Vordergrund({ nacht }: { nacht: boolean }) {
  const gras = nacht ? "#55496a" : "#c4963b";
  const gras2 = nacht ? "#4b415e" : "#b0832f";
  const buesche = [60, 330, 560, 820, 1080, 1270, 1500];
  return (
    <g strokeLinecap="round" fill="none">
      {buesche.map((x, i) => (
        <g key={x} transform={`translate(${x} ${885 - (i % 3) * 8})`} stroke={i % 2 ? gras : gras2} strokeWidth="5">
          <path d="M0 0 Q-6 -30 -18 -46 M4 0 Q4 -34 2 -58 M8 0 Q16 -28 30 -42 M-4 0 Q-18 -18 -34 -24 M12 0 Q26 -14 44 -18" />
        </g>
      ))}
    </g>
  );
}

const Giraffe = () => (
  <g>
    <path d="M30 60 L28 100 M58 60 L60 100" stroke="#b77e2f" strokeWidth="4.5" strokeLinecap="round" />
    <path d="M18 54 Q10 62 12 76" stroke="#8a5424" strokeWidth="2" fill="none" />
    <path d="M36 62 L35 100 M52 62 L53 100" stroke="#d9a043" strokeWidth="4.5" strokeLinecap="round" />
    <ellipse cx="42" cy="55" rx="25" ry="12" fill="#e8b04a" />
    <path d="M54 50 L71 10 L79 13 L66 55 Z" fill="#e8b04a" />
    <path d="M70 10 L56 48" stroke="#8a5424" strokeWidth="3" strokeLinecap="round" />
    <path d="M73 9 L67 5 L70 13 Z" fill="#c98f35" />
    <ellipse cx="80" cy="12" rx="10" ry="5.5" fill="#e8b04a" />
    <ellipse cx="88" cy="13.5" rx="3" ry="2.6" fill="#d39434" />
    <path d="M74 7 L73 1 M78 7 L78 1" stroke="#6b3f1d" strokeWidth="2" strokeLinecap="round" />
    <circle cx="73" cy="1" r="1.6" fill="#6b3f1d" /><circle cx="78" cy="1" r="1.6" fill="#6b3f1d" />
    <circle cx="80.5" cy="10" r="1.3" fill="#2b1a0e" />
    <path fill="#a8642a" d="M28 49 l6 -3 l5 4 l-3 5 l-7 -1z M42 46 l7 0 l2 6 l-6 3 l-4 -4z M55 54 l5 -3 l4 4 l-4 4z M24 59 l6 -1 l2 4 l-6 2z M38 58 l6 -1 l2 4 l-7 1z M60 40 l4 -2 l3 3 l-4 3z M65 27 l3 -2 l3 3 l-3 2z M68 18 l2 -1 l2 2 l-2 2z" />
  </g>
);

const Zebra = () => (
  <g>
    <path d="M28 62 L27 96 M60 62 L62 96" stroke="#d9d4ca" strokeWidth="6" strokeLinecap="round" />
    <path d="M36 62 L36 96 M52 62 L53 96" stroke="#f4f1ea" strokeWidth="6" strokeLinecap="round" />
    <path d="M24 98 h7 M33 98 h7 M50 98 h7 M59 98 h7" stroke="#222" strokeWidth="4" />
    <path d="M18 48 Q10 58 12 70" stroke="#222" strokeWidth="2.5" fill="none" />
    <ellipse cx="44" cy="52" rx="28" ry="15" fill="#f4f1ea" />
    <path d="M62 44 L76 20 L85 24 L74 56 Z" fill="#f4f1ea" />
    <path d="M76 17 Q83 13 88 20 L97 40 Q96 47 89 45 L80 30 Z" fill="#f4f1ea" />
    <path d="M92 38 Q97 42 95 45 Q91 47 89 44 Z" fill="#333" />
    <path d="M76 18 L61 42" stroke="#222" strokeWidth="5" strokeLinecap="round" />
    <path d="M79 18 L77 10 L82 16 Z" fill="#222" />
    <circle cx="85" cy="25" r="1.5" fill="#111" />
    <g stroke="#222" strokeWidth="3.5" fill="none" strokeLinecap="round">
      <path d="M26 40 Q22 52 27 64" /><path d="M34 38 Q31 52 35 66" /><path d="M43 37 Q41 50 44 67" />
      <path d="M52 38 Q50 50 52 66" /><path d="M60 42 Q58 52 60 62" /><path d="M66 36 L73 44" />
      <path d="M70 30 L77 36" /><path d="M74 24 L80 30" /><path d="M84 30 L90 28" /><path d="M86 35 L93 33" />
      <path d="M28 70 h6 M28 78 h6 M36 72 h6 M36 82 h6 M52 72 h6 M52 82 h6 M60 70 h5 M60 80 h5" />
    </g>
  </g>
);

const Elefant = () => (
  <g>
    <path d="M14 46 Q6 56 8 66" stroke="#7d848b" strokeWidth="2.5" fill="none" />
    <rect x="18" y="58" width="12" height="42" rx="4" fill="#858c93" />
    <rect x="50" y="58" width="12" height="42" rx="4" fill="#858c93" />
    <rect x="28" y="60" width="13" height="40" rx="4" fill="#9aa1a8" />
    <rect x="60" y="60" width="13" height="40" rx="4" fill="#9aa1a8" />
    <ellipse cx="42" cy="50" rx="32" ry="24" fill="#a3aab1" />
    <circle cx="76" cy="40" r="16" fill="#a3aab1" />
    <path d="M86 44 Q96 58 92 78 Q91 86 97 88" stroke="#a3aab1" strokeWidth="8" fill="none" strokeLinecap="round" />
    <path d="M83 54 Q89 62 96 60" stroke="#f3ecd8" strokeWidth="3.2" fill="none" strokeLinecap="round" />
    <path d="M70 26 Q52 26 54 46 Q56 62 70 58 Q76 44 70 26 Z" fill="#8e959c" />
    <path d="M67 32 Q58 34 59 46 Q61 55 68 53" stroke="#c9a7a7" strokeWidth="2" fill="none" />
    <circle cx="80" cy="36" r="1.7" fill="#2b2b2b" />
    <path d="M16 99 h12 M30 99 h11 M48 99 h12 M62 99 h11" stroke="#eae4d6" strokeWidth="2" />
  </g>
);

const Erdmaennchen = () => (
  <g>
    <path d="M44 84 Q34 96 46 99" stroke="#a9834f" strokeWidth="4" fill="none" strokeLinecap="round" />
    <ellipse cx="44" cy="97" rx="7" ry="3" fill="#a9834f" />
    <ellipse cx="57" cy="97" rx="7" ry="3" fill="#a9834f" />
    <ellipse cx="50" cy="64" rx="13" ry="28" fill="#c9a36b" />
    <ellipse cx="53" cy="68" rx="7" ry="20" fill="#e3c891" />
    <path d="M56 50 Q66 54 62 60" stroke="#a9834f" strokeWidth="4" fill="none" strokeLinecap="round" />
    <ellipse cx="52" cy="30" rx="10" ry="9" fill="#c9a36b" />
    <path d="M58 26 Q68 28 66 34 Q62 37 56 35 Z" fill="#d6b47c" />
    <circle cx="66" cy="32" r="1.6" fill="#2b1a0e" />
    <ellipse cx="57" cy="28" rx="3.6" ry="3" fill="#5a4128" />
    <circle cx="57.5" cy="27.6" r="1.4" fill="#111" />
    <ellipse cx="45" cy="25" rx="2.6" ry="3" fill="#5a4128" />
  </g>
);

const Strauss = () => (
  <g>
    <path d="M38 56 L42 76 L36 98 M48 56 L52 76 L50 98" stroke="#e3a48a" strokeWidth="3.5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
    <path d="M32 98 h7 M47 98 h8" stroke="#c98a72" strokeWidth="3" strokeLinecap="round" />
    <path d="M18 38 Q4 30 8 48 Q2 56 16 56 Z" fill="#f3efe6" />
    <ellipse cx="40" cy="46" rx="24" ry="15" fill="#2f2b2b" />
    <path d="M24 44 Q40 34 56 42" stroke="#4a4444" strokeWidth="3" fill="none" />
    <path d="M58 40 Q68 22 64 6" stroke="#e0b9a8" strokeWidth="5" fill="none" strokeLinecap="round" />
    <ellipse cx="67" cy="6" rx="6" ry="4.5" fill="#e0b9a8" />
    <path d="M72 5 L80 7 L72 9 Z" fill="#d19a6a" />
    <circle cx="68" cy="4.6" r="1.3" fill="#111" />
  </g>
);

const Nashorn = () => (
  <g>
    <path d="M16 58 Q10 64 12 72" stroke="#6f6a66" strokeWidth="2" fill="none" />
    <rect x="20" y="66" width="11" height="32" rx="4" fill="#7d7873" />
    <rect x="52" y="66" width="11" height="32" rx="4" fill="#7d7873" />
    <rect x="29" y="68" width="11" height="30" rx="4" fill="#948f89" />
    <rect x="61" y="68" width="11" height="30" rx="4" fill="#948f89" />
    <ellipse cx="44" cy="62" rx="30" ry="18" fill="#9c968f" />
    <path d="M30 54 Q44 48 58 54" stroke="#857f78" strokeWidth="2" fill="none" />
    <path d="M66 52 Q86 50 95 66 Q93 77 80 77 Q70 77 64 70 Z" fill="#9c968f" />
    <path d="M86 58 L95 38 L92 60 Z" fill="#e8dfcc" />
    <path d="M80 56 L84 47 L85 58 Z" fill="#e8dfcc" />
    <path d="M70 50 L67 41 L75 48 Z" fill="#857f78" />
    <circle cx="78" cy="60" r="1.6" fill="#222" />
    <path d="M18 98 h13 M28 98 h12 M50 98 h13 M60 98 h12" stroke="#eae4d6" strokeWidth="1.5" />
  </g>
);

const Gepard = () => (
  <g>
    <path d="M18 68 Q4 76 8 92" stroke="#e9b65a" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M7 84 l4 1 M6 90 l4 0" stroke="#2b2015" strokeWidth="2.5" />
    <path d="M28 72 L26 100 M60 72 L62 100" stroke="#d4a14a" strokeWidth="4" strokeLinecap="round" />
    <path d="M34 74 L34 100 M54 74 L55 100" stroke="#e9b65a" strokeWidth="4.5" strokeLinecap="round" />
    <ellipse cx="44" cy="68" rx="28" ry="10" fill="#e9b65a" />
    <ellipse cx="46" cy="72" rx="20" ry="5" fill="#f6dfae" />
    <circle cx="78" cy="60" r="9.5" fill="#e9b65a" />
    <path d="M72 52 L73 46 L77 51 Z M80 51 L84 46 L84 53 Z" fill="#c98f35" />
    <ellipse cx="85" cy="63" rx="4" ry="3" fill="#f6dfae" />
    <circle cx="87.5" cy="61.5" r="1.2" fill="#2b1a0e" />
    <circle cx="80" cy="58" r="1.4" fill="#2b1a0e" />
    <path d="M80 59.5 Q81 64 84 66" stroke="#2b1a0e" strokeWidth="1.4" fill="none" />
    <g fill="#2b2015">
      {[[26, 64], [33, 61], [40, 63], [47, 60], [54, 63], [61, 61], [30, 69], [44, 67], [57, 68], [37, 66], [51, 65], [66, 66]]
        .map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />)}
    </g>
  </g>
);

const Schuppentier = () => (
  <g>
    <path d="M6 98 Q8 82 18 74" stroke="#7a5a39" strokeWidth="8" fill="none" strokeLinecap="round" />
    <path d="M14 98 Q14 64 44 58 Q74 56 84 80 L88 92 Q80 98 66 98 Z" fill="#8b6a45" />
    <g stroke="#5e4529" strokeWidth="2" fill="none">
      <path d="M24 90 q5 -7 10 0 q5 -7 10 0 q5 -7 10 0 q5 -7 10 0 q5 -7 10 0" />
      <path d="M26 80 q5 -7 10 0 q5 -7 10 0 q5 -7 10 0 q5 -7 10 0" />
      <path d="M32 70 q5 -7 10 0 q5 -7 10 0 q5 -7 10 0" />
      <path d="M8 90 q3 -5 6 0 M12 82 q3 -5 6 0" />
    </g>
    <path d="M82 84 Q90 84 97 94 Q90 97 84 96 Z" fill="#c9a27a" />
    <circle cx="87" cy="88" r="1.2" fill="#2b1a0e" />
    <path d="M70 96 l3 3 M40 97 l-2 3" stroke="#5e4529" strokeWidth="3" strokeLinecap="round" />
  </g>
);

const Warzenschwein = () => (
  <g>
    <path d="M18 64 Q12 58 10 50" stroke="#5a4a3e" strokeWidth="2" fill="none" />
    <path d="M10 50 l-2 -3 M10 50 l2 -3" stroke="#3a2e26" strokeWidth="2" />
    <path d="M28 80 L26 98 M60 80 L62 98" stroke="#6a5a4c" strokeWidth="6" strokeLinecap="round" />
    <path d="M36 82 L36 98 M52 82 L53 98" stroke="#7d6b5c" strokeWidth="6" strokeLinecap="round" />
    <ellipse cx="44" cy="72" rx="26" ry="15" fill="#8a7666" />
    <path d="M26 58 Q44 50 64 58" stroke="#4a3a2e" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M62 62 Q80 58 92 74 Q94 86 84 88 Q70 88 64 80 Z" fill="#8a7666" />
    <ellipse cx="91" cy="82" rx="5" ry="6" fill="#a8907e" />
    <path d="M82 80 Q90 70 94 66 M78 82 Q84 74 86 70" stroke="#f3ecd8" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <circle cx="74" cy="70" r="3" fill="#7a6656" />
    <circle cx="80" cy="68" r="1.6" fill="#222" />
    <path d="M66 58 L64 50 L72 56 Z" fill="#7a6656" />
  </g>
);

const Flusspferd = () => (
  <g>
    <rect x="22" y="76" width="12" height="22" rx="5" fill="#7a6e80" /><rect x="54" y="76" width="12" height="22" rx="5" fill="#7a6e80" />
    <rect x="30" y="78" width="12" height="20" rx="5" fill="#948aa0" /><rect x="62" y="78" width="12" height="20" rx="5" fill="#948aa0" />
    <ellipse cx="44" cy="66" rx="34" ry="20" fill="#9a90a6" />
    <ellipse cx="46" cy="80" rx="26" ry="6" fill="#c9a0a8" />
    <path d="M70 52 Q90 48 96 62 Q98 76 86 78 Q74 78 70 70 Z" fill="#9a90a6" />
    <ellipse cx="88" cy="70" rx="9" ry="8" fill="#c9a0a8" />
    <circle cx="90" cy="66" r="1.3" fill="#5a4a5a" /><circle cx="95" cy="68" r="1.3" fill="#5a4a5a" />
    <circle cx="76" cy="52" r="3.4" fill="#9a90a6" /><circle cx="82" cy="50" r="2.4" fill="#9a90a6" />
    <circle cx="78" cy="56" r="1.8" fill="#222" />
  </g>
);

export const SAVANNE_SVG: SvgSzene = {
  himmel: { tag: ["#8fc8e8", "#fbe7bf"], nacht: ["#0f1838", "#3b3466"] },
  bogen: { rand: 540, scheitel: 120 },
  Hintergrund,
  Vordergrund,
  wolke: "#7d7f8c",
  tiere: {
    warzenschwein: Warzenschwein, flusspferd: Flusspferd,
    giraffe: Giraffe, zebra: Zebra, elefant: Elefant, erdmaennchen: Erdmaennchen,
    strauss: Strauss, nashorn: Nashorn, gepard: Gepard, schuppentier: Schuppentier,
  },
};
