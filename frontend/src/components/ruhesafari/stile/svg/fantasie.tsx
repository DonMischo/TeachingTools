/**
 * Fantasie im Vektor-Stil. Alles selbst gezeichnet: Zauberwiese mit
 * Riesenpilzen, Kristallen, schwebenden Inseln und einem Regenbogen.
 */
import type { SvgSzene } from "./typen";

function Pilz({ x, y, s, hut, punkt, nacht }: { x: number; y: number; s: number; hut: string; punkt: string; nacht: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-14 0 Q-10 -60 -12 -90 L12 -90 Q10 -60 14 0 Z" fill={nacht ? "#9a92b0" : "#f2ead8"} />
      <path d="M-80 -86 Q-70 -150 0 -156 Q70 -150 80 -86 Q0 -70 -80 -86 Z" fill={hut} />
      <g fill={punkt} className={nacht ? "rs-stern" : undefined}>
        <circle cx="-40" cy="-112" r="10" /><circle cx="8" cy="-134" r="12" /><circle cx="44" cy="-104" r="9" /><circle cx="-6" cy="-98" r="6" />
      </g>
    </g>
  );
}

function Kristall({ x, y, s, farbe }: { x: number; y: number; s: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 L-14 -40 L0 -74 L14 -40 Z" fill={farbe} opacity="0.85" />
      <path d="M-18 0 L-30 -26 L-20 -44 L-10 -22 Z" fill={farbe} opacity="0.65" />
      <path d="M16 0 L26 -30 L34 -18 L28 0 Z" fill={farbe} opacity="0.7" />
      <path d="M0 -74 L4 -40 L0 0" stroke="#ffffff" strokeWidth="3" opacity="0.6" fill="none" />
    </g>
  );
}

function Insel({ x, y, s, f }: { x: number; y: number; s: number; f: { insel: string; gras: string; fall: string } }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-90 0 Q0 -20 90 0 Q60 30 20 70 Q0 90 -10 70 Q-50 30 -90 0 Z" fill={f.insel} />
      <path d="M-92 0 Q0 -22 92 0 Q0 -8 -92 0 Z" fill={f.gras} />
      <ellipse cx="-30" cy="-16" rx="26" ry="18" fill={f.gras} />
      <path d="M40 0 L40 120" stroke={f.fall} strokeWidth="6" opacity="0.7" className="rs-stern" />
    </g>
  );
}

function Hintergrund({ nacht }: { nacht: boolean }) {
  const f = nacht
    ? { berg: "#3a2a5a", wiese: "#2e3a4a", wiese2: "#263040", insel: "#4a3a5a", gras: "#2e4a4a", fall: "#8ab4f0", blume: "#c8a8f0" }
    : { berg: "#c8b0e0", wiese: "#9ad48a", wiese2: "#86c47a", insel: "#a8846a", gras: "#7ac46a", fall: "#bfe6ff", blume: "#ffffff" };
  return (
    <g>
      {!nacht && (
        <g fill="none" strokeWidth="22" opacity="0.28">
          {["#ff6b6b", "#ffb347", "#ffe066", "#7ad97a", "#6bb7ff", "#a78bfa"].map((c, i) => (
            <path key={c} d={`M200 ${620 + i * 22} Q800 ${80 + i * 22} 1400 ${620 + i * 22}`} stroke={c} />
          ))}
        </g>
      )}
      <Insel x={300} y={250} s={0.9} f={f} />
      <Insel x={1250} y={190} s={0.7} f={f} />
      <path d="M0 560 Q200 470 420 520 Q640 450 900 510 Q1150 460 1400 520 Q1500 500 1600 520 L1600 900 L0 900 Z" fill={f.berg} />
      <path d="M0 620 Q400 590 800 615 Q1200 640 1600 600 L1600 900 L0 900 Z" fill={f.wiese} />
      <path d="M0 770 Q400 750 800 780 Q1200 800 1600 765 L1600 900 L0 900 Z" fill={f.wiese2} />
      <Kristall x={980} y={640} s={1.1} farbe={nacht ? "#7ad0ff" : "#9ad8ff"} />
      <Kristall x={460} y={660} s={0.8} farbe={nacht ? "#e08aff" : "#e0a8ff"} />
      <Pilz x={170} y={720} s={1.5} hut={nacht ? "#9a3a6a" : "#e2585e"} punkt={nacht ? "#ffe9a8" : "#ffffff"} nacht={nacht} />
      <Pilz x={1420} y={700} s={1.25} hut={nacht ? "#5a4aa0" : "#a07ae0"} punkt={nacht ? "#c8f0ff" : "#ffffff"} nacht={nacht} />
      <Pilz x={700} y={650} s={0.55} hut={nacht ? "#9a3a6a" : "#f08a5a"} punkt={nacht ? "#ffe9a8" : "#ffffff"} nacht={nacht} />
      <g fill={f.blume}>
        {[[380, 830], [560, 860], [880, 840], [1060, 870], [1240, 830], [640, 800], [300, 880]].map(([x, y], i) => (
          <g key={i}><circle cx={x} cy={y} r="6" /><circle cx={x} cy={y} r="2.4" fill="#ffd34a" /></g>
        ))}
      </g>
    </g>
  );
}

function Vordergrund({ nacht }: { nacht: boolean }) {
  return (
    <g>
      <Kristall x={60} y={910} s={1.3} farbe={nacht ? "#7ad0ff" : "#9ad8ff"} />
      <Pilz x={1560} y={910} s={0.7} hut={nacht ? "#9a3a6a" : "#e2585e"} punkt="#ffffff" nacht={nacht} />
    </g>
  );
}

const Irrlicht = () => (
  <g>
    <circle cx="50" cy="70" r="26" fill="#bff4ff" opacity="0.25" />
    <circle cx="50" cy="70" r="16" fill="#d8faff" opacity="0.5" />
    <path d="M50 46 Q64 60 60 76 Q56 90 50 92 Q44 90 40 76 Q36 60 50 46 Z" fill="#ecfdff" />
    <circle cx="45" cy="72" r="2" fill="#3a6a8a" /><circle cx="55" cy="72" r="2" fill="#3a6a8a" />
    <path d="M47 79 Q50 81 53 79" stroke="#3a6a8a" strokeWidth="1.4" fill="none" />
  </g>
);

const Fee = () => (
  <g>
    <g fill="#c8f0ff" opacity="0.75">
      <path d="M48 60 Q24 34 18 54 Q22 70 48 66 Z" /><path d="M52 60 Q76 34 82 54 Q78 70 52 66 Z" />
      <path d="M48 70 Q30 80 32 92 Q44 90 50 74 Z" /><path d="M52 70 Q70 80 68 92 Q56 90 50 74 Z" />
    </g>
    <path d="M44 66 L40 96 L60 96 L56 66 Z" fill="#7ad08a" />
    <circle cx="50" cy="56" r="9" fill="#ffe0c8" />
    <path d="M41 54 Q44 42 54 44 Q62 46 60 56 Q56 48 50 50 Q44 50 41 54 Z" fill="#f2b84a" />
    <circle cx="47" cy="57" r="1.3" fill="#222" /><circle cx="53" cy="57" r="1.3" fill="#222" />
    <path d="M60 70 L72 56" stroke="#e8c45a" strokeWidth="2" />
    <path d="M72 50 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 Z" fill="#fff6a8" />
  </g>
);

const Pilzwichtel = () => (
  <g>
    <path d="M38 98 h8 M54 98 h8" stroke="#5a3a2a" strokeWidth="4" strokeLinecap="round" />
    <rect x="38" y="70" width="24" height="26" rx="10" fill="#f2ead8" />
    <circle cx="44" cy="80" r="2.2" fill="#2b2015" /><circle cx="56" cy="80" r="2.2" fill="#2b2015" />
    <path d="M46 87 Q50 90 54 87" stroke="#2b2015" strokeWidth="1.6" fill="none" />
    <circle cx="40" cy="85" r="2.4" fill="#f7a1b0" opacity="0.7" /><circle cx="60" cy="85" r="2.4" fill="#f7a1b0" opacity="0.7" />
    <path d="M18 72 Q22 40 50 38 Q78 40 82 72 Q50 64 18 72 Z" fill="#e2585e" />
    <g fill="#ffffff"><circle cx="34" cy="56" r="5" /><circle cx="56" cy="48" r="6" /><circle cx="70" cy="62" r="4" /></g>
  </g>
);

const Mondhase = () => (
  <g>
    <path d="M12 98 Q8 70 34 62 Q12 76 22 98 Z" fill="#f2d45a" opacity="0.9" />
    <ellipse cx="50" cy="82" rx="22" ry="16" fill="#f4f2fb" />
    <circle cx="30" cy="80" r="5" fill="#ffffff" />
    <circle cx="68" cy="66" r="12" fill="#f4f2fb" />
    <path d="M62 56 Q58 30 64 24 Q70 32 68 56 Z" fill="#f4f2fb" stroke="#d8d4e8" />
    <path d="M70 56 Q76 30 84 28 Q84 40 74 58 Z" fill="#f4f2fb" stroke="#d8d4e8" />
    <path d="M64 30 Q64 44 66 54 M78 34 Q76 46 72 56" stroke="#f7b8cc" strokeWidth="2.4" />
    <circle cx="72" cy="64" r="2" fill="#5a4a8a" />
    <circle cx="79" cy="69" r="1.6" fill="#f7a1b0" />
    <ellipse cx="44" cy="97" rx="14" ry="3" fill="#d8d4e8" />
  </g>
);

const Kristallschnecke = () => (
  <g>
    <path d="M20 98 Q30 88 60 90 Q80 90 88 96 Q80 100 20 100 Z" fill="#a8d88a" />
    <path d="M78 92 Q84 76 82 70 M84 92 Q92 78 92 72" stroke="#a8d88a" strokeWidth="3" fill="none" />
    <circle cx="82" cy="69" r="2.2" fill="#2b2015" /><circle cx="92" cy="71" r="2.2" fill="#2b2015" />
    <path d="M30 92 L36 60 L52 46 L66 60 L68 92 Z" fill="#a8e0ff" opacity="0.9" />
    <path d="M36 60 L52 70 L66 60 M52 46 L52 70 L46 92 M52 70 L60 92" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.8" />
    <path d="M38 64 L44 56" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
  </g>
);

const Einhorn = () => (
  <g>
    <path d="M14 52 Q2 60 6 80 Q10 70 18 64 Z" fill="#c8a0f0" />
    <path d="M18 56 Q10 70 16 84" stroke="#f0a0c8" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M30 64 L28 98 M60 64 L62 98" stroke="#e4e0ea" strokeWidth="5" strokeLinecap="round" />
    <path d="M36 66 L36 98 M54 66 L55 98" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
    <path d="M24 98 h7 M32 98 h7 M50 98 h7 M58 98 h7" stroke="#d8b4e8" strokeWidth="3" />
    <ellipse cx="45" cy="56" rx="25" ry="13" fill="#ffffff" />
    <path d="M60 50 L70 28 L79 31 L72 58 Z" fill="#ffffff" />
    <path d="M70 26 Q82 20 92 32 Q90 38 80 38 Q72 36 70 26 Z" fill="#ffffff" />
    <path d="M76 22 L84 4 L80 24 Z" fill="#f2d45a" />
    <path d="M78 18 l4 -2 M79 13 l3 -2" stroke="#d9a82a" strokeWidth="1" />
    <path d="M70 26 Q60 34 62 50 Q56 40 58 30 Q62 22 70 24" fill="#c8a0f0" />
    <path d="M68 30 Q60 42 64 52" stroke="#a0d8f0" strokeWidth="3" fill="none" />
    <circle cx="82" cy="30" r="1.8" fill="#4a3a6a" />
    <circle cx="90" cy="35" r="1.2" fill="#f7a1b0" />
  </g>
);

const Greif = () => (
  <g>
    <path d="M14 66 Q4 66 4 56 Q12 58 16 62" stroke="#c9963a" strokeWidth="3" fill="none" />
    <circle cx="4" cy="55" r="3" fill="#8a6a2a" />
    <path d="M28 70 L26 98 M54 70 L56 98" stroke="#c9963a" strokeWidth="6" strokeLinecap="round" />
    <path d="M62 66 L64 98 M68 66 L72 96" stroke="#e8c45a" strokeWidth="4" strokeLinecap="round" />
    <ellipse cx="44" cy="64" rx="24" ry="13" fill="#d9a84a" />
    <path d="M34 58 Q20 24 4 22 Q18 40 20 60 Z" fill="#8a6a46" />
    <path d="M38 56 Q40 22 58 16 Q50 36 52 58 Z" fill="#a8845a" />
    <path d="M60 46 Q64 30 76 30 Q86 34 84 46 Q78 58 64 60 Z" fill="#f4f0e6" />
    <path d="M84 38 L96 44 L84 48 Z" fill="#e8b23a" />
    <circle cx="78" cy="38" r="2" fill="#111" />
    <path d="M62 52 Q72 58 80 52" stroke="#d9d2c0" strokeWidth="2" fill="none" />
  </g>
);

const Wolpertinger = () => (
  <g>
    <path d="M30 70 Q14 54 20 44 Q30 56 38 68 Z" fill="#a8845a" />
    <path d="M24 52 l-4 -4 M28 58 l-5 -2" stroke="#7a5a3a" strokeWidth="1.5" />
    <ellipse cx="46" cy="82" rx="20" ry="15" fill="#a88a68" />
    <circle cx="26" cy="80" r="5" fill="#f1ebe0" />
    <path d="M40 96 l-2 4 M54 96 l2 4" stroke="#e8a23a" strokeWidth="4" strokeLinecap="round" />
    <circle cx="64" cy="64" r="12" fill="#a88a68" />
    <path d="M70 70 Q84 68 88 74 Q82 78 70 76 Z" fill="#e8a23a" />
    <circle cx="68" cy="60" r="2" fill="#111" />
    <path d="M58 54 Q52 38 46 34 M54 46 L46 44 M62 52 Q66 36 74 30 M66 42 L74 40" stroke="#c9b48e" strokeWidth="2.4" fill="none" strokeLinecap="round" />
  </g>
);

const Phoenix = () => (
  <g>
    <path d="M44 76 Q20 50 0 58 Q22 66 30 80 Z" fill="#f2a83a" />
    <path d="M56 76 Q80 50 100 58 Q78 66 70 80 Z" fill="#f2a83a" />
    <path d="M44 74 Q28 60 14 62 M56 74 Q72 60 86 62" stroke="#e2582a" strokeWidth="3" fill="none" />
    <path d="M46 84 Q30 100 18 100 Q34 96 44 88 Z M54 84 Q66 104 80 104 Q66 96 56 88 Z M50 86 Q50 104 46 110 Q56 100 52 86 Z" fill="#e2582a" />
    <ellipse cx="50" cy="78" rx="10" ry="12" fill="#ff7a3a" />
    <circle cx="50" cy="62" r="7" fill="#ff9a3a" />
    <path d="M48 56 Q44 44 48 40 M52 56 Q56 42 60 42" stroke="#ffd34a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <path d="M55 62 L62 64 L55 66 Z" fill="#ffd34a" />
    <circle cx="52" cy="61" r="1.4" fill="#2b1a0e" />
  </g>
);

const Drache = () => (
  <g>
    <path d="M18 70 Q0 74 -6 60 Q4 66 10 62" stroke="#3a9a6a" strokeWidth="8" fill="none" strokeLinecap="round" />
    <path d="M-8 58 L-4 50 L0 58 Z" fill="#2a7a52" />
    <path d="M34 58 Q26 18 6 8 Q20 30 16 52 Z" fill="#2a7a52" />
    <path d="M38 56 Q48 10 72 2 Q58 30 58 56 Z" fill="#3a9a6a" />
    <path d="M40 50 L54 14 M46 52 L64 12" stroke="#2a7a52" strokeWidth="2" />
    <path d="M30 72 L28 98 M58 72 L60 98" stroke="#2a7a52" strokeWidth="8" strokeLinecap="round" />
    <path d="M38 74 L38 98 M50 74 L51 98" stroke="#3a9a6a" strokeWidth="8" strokeLinecap="round" />
    <ellipse cx="44" cy="66" rx="24" ry="14" fill="#4ab07a" />
    <ellipse cx="46" cy="72" rx="16" ry="6" fill="#e8d48a" />
    <path d="M62 60 Q70 40 78 36 L84 42 Q74 50 70 64 Z" fill="#4ab07a" />
    <path d="M76 30 Q92 28 98 38 Q96 46 84 46 L76 44 Q72 38 76 30 Z" fill="#4ab07a" />
    <path d="M78 30 L76 20 L82 28 M84 29 L86 19 L88 30" stroke="#e8d48a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <circle cx="86" cy="36" r="2.2" fill="#f2d24a" /><circle cx="86" cy="36" r="1" fill="#111" />
    <path d="M90 42 l3 0" stroke="#2a7a52" strokeWidth="1.5" />
    <path d="M28 54 l4 -6 l4 6 l4 -6 l4 6 l4 -6 l4 6" stroke="#2a7a52" strokeWidth="2" fill="none" />
  </g>
);

export const FANTASIE_SVG: SvgSzene = {
  himmel: { tag: ["#b8c8f8", "#fbe4f2"], nacht: ["#120a30", "#3a2060"] },
  bogen: { rand: 520, scheitel: 120 },
  Hintergrund,
  Vordergrund,
  wolke: "#7a7090",
  tiere: {
    irrlicht: Irrlicht, fee: Fee, pilzwichtel: Pilzwichtel, mondhase: Mondhase, kristallschnecke: Kristallschnecke,
    einhorn: Einhorn, greif: Greif, wolpertinger: Wolpertinger, phoenix: Phoenix, drache: Drache,
  },
};
