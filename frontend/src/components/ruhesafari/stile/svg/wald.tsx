/**
 * Wald (Lichtung im Mischwald) im Vektor-Stil. Alles selbst gezeichnet.
 * Tiere: Kasten 100 × 100, Blick nach rechts, Füße unten Mitte.
 * Der Waldkauz sitzt auf dem Ast links (siehe ort in lib/ruhesafari/szenen/wald.ts).
 */
import type { SvgSzene } from "./typen";

function Tanne({ x, y, s, farbe }: { x: number; y: number; s: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={farbe}>
      <rect x="-5" y="-20" width="10" height="22" fill="#00000033" />
      <path d="M0 -150 L-34 -90 L-20 -92 L-46 -46 L-28 -48 L-56 -16 L56 -16 L28 -48 L46 -46 L20 -92 L34 -90 Z" />
    </g>
  );
}

function Laubbaum({ x, y, s, f }: { x: number; y: number; s: number; f: { stamm: string; krone: string; hell: string } }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-10 0 L-7 -90 L7 -90 L10 0 Z" fill={f.stamm} />
      <circle cx="0" cy="-130" r="62" fill={f.krone} />
      <circle cx="-44" cy="-104" r="40" fill={f.krone} />
      <circle cx="44" cy="-100" r="42" fill={f.krone} />
      <circle cx="-16" cy="-150" r="34" fill={f.hell} />
      <circle cx="26" cy="-124" r="26" fill={f.hell} />
    </g>
  );
}

const GLUEH = [[300, 520], [520, 610], [760, 560], [1040, 640], [1250, 540], [1420, 620], [640, 700], [180, 680]] as const;

function Hintergrund({ nacht }: { nacht: boolean }) {
  const f = nacht
    ? { berg: "#1c2440", fern: "#1b2b33", tanne: "#15272b", wiese: "#24402f", wiese2: "#1f3829", weg: "#3a3a40", stamm: "#2a2224", krone: "#1d3a2c", hell: "#24473a", blume: "#6d6a9a" }
    : { berg: "#9fb8c9", fern: "#6f9a74", tanne: "#3f6e4e", wiese: "#8cbf5a", wiese2: "#7aad4c", weg: "#d8c193", stamm: "#6b4a2b", krone: "#4f8a3c", hell: "#69a64a", blume: "#f2f0e6" };
  return (
    <g>
      <path d="M0 520 Q240 420 480 480 Q720 400 980 470 Q1260 410 1600 480 L1600 900 L0 900 Z" fill={f.berg} />
      <path d="M0 560 Q300 500 600 545 Q900 500 1200 540 Q1420 520 1600 550 L1600 900 L0 900 Z" fill={f.fern} />
      {[120, 260, 420, 600, 1000, 1150, 1290, 1460].map((x, i) => (
        <Tanne key={x} x={x} y={600 + (i % 3) * 10} s={0.9 + (i % 2) * 0.3} farbe={f.tanne} />
      ))}
      <path d="M0 640 Q400 610 800 630 Q1200 650 1600 620 L1600 900 L0 900 Z" fill={f.wiese} />
      <path d="M0 760 Q400 740 800 770 Q1200 790 1600 750 L1600 900 L0 900 Z" fill={f.wiese2} />
      <path d="M760 640 Q700 720 760 790 Q840 860 760 900 L980 900 Q1000 840 900 780 Q840 720 840 640 Z" fill={f.weg} opacity="0.75" />
      {/* großer Baum links mit Ast für den Waldkauz */}
      <g>
        <path d="M60 900 L90 300 L150 300 L190 900 Z" fill={f.stamm} />
        <path d="M130 430 Q260 420 440 428 L440 442 Q260 444 140 452 Z" fill={f.stamm} />
        <circle cx="120" cy="220" r="150" fill={f.krone} />
        <circle cx="300" cy="260" r="110" fill={f.krone} />
        <circle cx="60" cy="300" r="90" fill={f.krone} />
        <circle cx="160" cy="170" r="80" fill={f.hell} />
        <circle cx="330" cy="230" r="54" fill={f.hell} />
      </g>
      <Laubbaum x={1420} y={700} s={1.5} f={f} />
      <Laubbaum x={1220} y={650} s={0.8} f={f} />
      <g fill={f.blume}>
        {[[420, 820], [470, 860], [1080, 830], [1150, 870], [600, 880], [1320, 860], [260, 860]].map(([x, y]) => (
          <g key={`${x}-${y}`}><circle cx={x} cy={y} r="5" /><circle cx={x} cy={y} r="2" fill="#f5c542" /></g>
        ))}
      </g>
      <g>
        <rect x="1012" y="852" width="8" height="16" fill="#efe6d2" />
        <path d="M1000 856 Q1016 834 1032 856 Z" fill="#d6463a" />
        <circle cx="1010" cy="850" r="2" fill="#fff" /><circle cx="1022" cy="848" r="2" fill="#fff" />
      </g>
      {nacht && (
        <g fill="#f7e27a">
          {GLUEH.map(([x, y], i) => <circle key={i} className="rs-stern" cx={x} cy={y} r="3.5" style={{ animationDelay: `${i * 0.7}s` }} />)}
        </g>
      )}
    </g>
  );
}

function Vordergrund({ nacht }: { nacht: boolean }) {
  const farn = nacht ? "#1a3324" : "#4f8f3a";
  return (
    <g stroke={farn} strokeWidth="6" fill="none" strokeLinecap="round">
      {[40, 560, 1560].map(x => (
        <g key={x} transform={`translate(${x} 905)`}>
          <path d="M0 0 Q-30 -40 -80 -50 M0 0 Q-10 -60 -30 -100 M0 0 Q20 -60 50 -90 M0 0 Q40 -30 90 -40" />
        </g>
      ))}
    </g>
  );
}

const Reh = () => (
  <g>
    <path d="M30 62 L28 98 M60 62 L62 98" stroke="#8f5a2c" strokeWidth="4" strokeLinecap="round" />
    <path d="M36 64 L36 98 M54 64 L55 98" stroke="#a86b36" strokeWidth="4" strokeLinecap="round" />
    <ellipse cx="45" cy="56" rx="24" ry="13" fill="#b9773b" />
    <ellipse cx="24" cy="54" rx="6" ry="7" fill="#f3e8d6" />
    <path d="M60 50 L70 26 L78 28 L72 56 Z" fill="#b9773b" />
    <path d="M70 24 Q82 18 88 30 Q86 34 78 34 Q72 32 70 24 Z" fill="#b9773b" />
    <path d="M70 22 L64 10 L74 18 Z M75 21 L76 9 L80 20 Z" fill="#9a6230" />
    <circle cx="87" cy="31" r="1.8" fill="#222" />
    <circle cx="78" cy="25" r="1.7" fill="#111" />
    <ellipse cx="49" cy="62" rx="16" ry="4" fill="#d9a46c" />
  </g>
);

const Fuchs = () => (
  <g>
    <path d="M24 74 Q4 70 2 86 Q10 94 22 88 Q30 84 32 78 Z" fill="#e2702a" />
    <path d="M2 86 Q6 94 14 92 Q8 88 6 84 Z" fill="#fff" />
    <path d="M32 78 L30 98 M60 78 L62 98" stroke="#2d1b12" strokeWidth="4.5" strokeLinecap="round" />
    <path d="M38 80 L38 98 M54 80 L55 98" stroke="#3a2418" strokeWidth="4.5" strokeLinecap="round" />
    <ellipse cx="46" cy="74" rx="22" ry="10" fill="#e2702a" />
    <path d="M60 72 Q66 60 74 60 Q86 60 94 70 Q86 74 76 76 Q66 80 60 72 Z" fill="#e2702a" />
    <path d="M76 70 Q86 72 94 70 Q88 76 78 77 Z" fill="#fff" />
    <path d="M68 62 L70 50 L76 60 Z M74 60 L80 50 L80 61 Z" fill="#c45a1c" />
    <circle cx="93" cy="70" r="1.7" fill="#111" />
    <circle cx="78" cy="65" r="1.6" fill="#111" />
    <path d="M58 78 Q64 86 62 72" fill="#fff" />
  </g>
);

const Eichhoernchen = () => (
  <g>
    <path d="M40 92 Q14 92 14 66 Q14 40 32 32 Q44 30 42 44 Q30 48 32 64 Q34 80 46 82 Z" fill="#b24a1f" />
    <ellipse cx="54" cy="80" rx="14" ry="16" fill="#c4572a" />
    <ellipse cx="58" cy="84" rx="7" ry="10" fill="#f2dcc0" />
    <circle cx="62" cy="58" r="11" fill="#c4572a" />
    <path d="M56 50 L56 40 L61 48 Z" fill="#b24a1f" />
    <path d="M72 60 Q76 62 72 64" fill="#c4572a" />
    <circle cx="66" cy="56" r="1.8" fill="#111" />
    <ellipse cx="66" cy="72" rx="4.5" ry="4" fill="#8a5a2a" />
    <path d="M62 70 Q66 66 70 70" stroke="#c4572a" strokeWidth="3" fill="none" />
    <ellipse cx="50" cy="97" rx="7" ry="3" fill="#b24a1f" /><ellipse cx="62" cy="97" rx="6" ry="3" fill="#b24a1f" />
  </g>
);

const Igel = () => (
  <g>
    <path d="M14 96 Q14 64 44 60 Q70 60 78 84 L80 96 Z" fill="#6a5040" />
    <g stroke="#3e2c22" strokeWidth="2.4" strokeLinecap="round">
      <path d="M20 84 l-6 -6 M28 74 l-4 -8 M38 68 l-1 -9 M48 66 l2 -9 M58 68 l5 -8 M66 74 l7 -6 M30 86 l-4 -7 M42 80 l0 -8 M54 80 l4 -7 M22 94 l-7 -3" />
    </g>
    <path d="M70 80 Q84 78 96 92 Q88 98 76 97 Z" fill="#c9a27a" />
    <circle cx="96" cy="92" r="2.4" fill="#111" />
    <circle cx="82" cy="86" r="1.6" fill="#111" />
    <path d="M36 97 l2 3 M64 97 l2 3" stroke="#3e2c22" strokeWidth="3" strokeLinecap="round" />
  </g>
);

const Hase = () => (
  <g>
    <ellipse cx="40" cy="80" rx="26" ry="18" fill="#a88a68" />
    <circle cx="16" cy="76" r="6" fill="#f1ebe0" />
    <ellipse cx="34" cy="96" rx="14" ry="4" fill="#94775a" />
    <rect x="56" y="80" width="6" height="18" rx="3" fill="#94775a" />
    <circle cx="64" cy="62" r="12" fill="#a88a68" />
    <path d="M60 52 Q52 22 58 14 Q64 22 64 50 Z" fill="#a88a68" />
    <path d="M66 52 Q70 20 78 16 Q80 26 70 52 Z" fill="#b49674" />
    <path d="M58 14 Q57 20 59 24 L62 18 Z M78 16 Q76 22 77 26 L80 20 Z" fill="#2b2015" />
    <circle cx="69" cy="60" r="2" fill="#2b1a0e" />
    <circle cx="76" cy="66" r="1.6" fill="#b46a6a" />
  </g>
);

const Dachs = () => (
  <g>
    <path d="M30 86 L28 98 M62 86 L64 98" stroke="#2b2b2b" strokeWidth="6" strokeLinecap="round" />
    <path d="M38 88 L38 98 M54 88 L55 98" stroke="#3a3a3a" strokeWidth="6" strokeLinecap="round" />
    <path d="M16 84 Q10 76 18 73" stroke="#8a8a86" strokeWidth="5" fill="none" strokeLinecap="round" />
    <ellipse cx="44" cy="80" rx="28" ry="12" fill="#8f8f8a" />
    <path d="M20 75 Q44 64 68 72" stroke="#b5b5ae" strokeWidth="3" fill="none" />
    <path d="M62 70 Q80 64 97 84 Q87 91 72 89 Q62 84 62 70 Z" fill="#f2f0ea" />
    <path d="M66 70 Q80 68 95 84 L90 87 Q78 76 64 77 Z" fill="#222" />
    <circle cx="96" cy="84" r="2.6" fill="#222" />
    <circle cx="80" cy="76" r="1.6" fill="#fff" />
    <circle cx="68" cy="68" r="3" fill="#f2f0ea" />
  </g>
);

const Luchs = () => (
  <g>
    <path d="M22 66 Q14 62 12 70" stroke="#c9a77a" strokeWidth="6" fill="none" strokeLinecap="round" />
    <circle cx="12" cy="70" r="3" fill="#222" />
    <path d="M28 70 L26 98 M62 70 L64 98" stroke="#b9956a" strokeWidth="6" strokeLinecap="round" />
    <path d="M36 72 L36 98 M54 72 L55 98" stroke="#ccab7e" strokeWidth="6" strokeLinecap="round" />
    <ellipse cx="45" cy="64" rx="25" ry="13" fill="#ccab7e" />
    <circle cx="76" cy="54" r="12" fill="#ccab7e" />
    <path d="M66 48 L68 34 L74 44 Z M78 43 L84 32 L84 46 Z" fill="#b9956a" />
    <path d="M68 34 L68 28 M84 32 L85 26" stroke="#222" strokeWidth="2" strokeLinecap="round" />
    <path d="M66 58 L62 66 L70 62 Z M86 60 L90 68 L82 64 Z" fill="#f0e2c8" />
    <ellipse cx="84" cy="58" rx="5" ry="4" fill="#f0e2c8" />
    <circle cx="80" cy="52" r="1.8" fill="#111" />
    <circle cx="88" cy="57" r="1.4" fill="#5a3a2a" />
    <g fill="#7a5a3a">
      {[[30, 58], [38, 55], [46, 57], [54, 55], [60, 60], [34, 66], [44, 64], [52, 66], [28, 74], [58, 76]]
        .map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" />)}
    </g>
  </g>
);

const Waldkauz = () => (
  <g>
    <path d="M40 100 l-3 -6 M46 100 l0 -6 M56 100 l0 -6 M62 100 l3 -6" stroke="#d9a440" strokeWidth="3" strokeLinecap="round" />
    <ellipse cx="51" cy="72" rx="22" ry="26" fill="#8a6a46" />
    <path d="M32 66 Q24 84 36 96 Q40 84 36 66 Z M70 66 Q78 84 66 96 Q62 84 66 66 Z" fill="#6e5236" />
    <g stroke="#6e5236" strokeWidth="2" strokeLinecap="round"><path d="M44 76 v4 M52 80 v4 M58 74 v4 M48 88 v4 M56 88 v4" /></g>
    <circle cx="51" cy="44" r="20" fill="#8a6a46" />
    <path d="M51 30 Q36 30 34 44 Q36 58 51 58 Q66 58 68 44 Q66 30 51 30 Z" fill="#c9a77a" />
    <path d="M51 32 L51 56" stroke="#8a6a46" strokeWidth="2" />
    <circle cx="44" cy="44" r="5" fill="#2b1a0e" /><circle cx="58" cy="44" r="5" fill="#2b1a0e" />
    <circle cx="45" cy="43" r="1.4" fill="#fff" /><circle cx="59" cy="43" r="1.4" fill="#fff" />
    <path d="M49 50 L53 50 L51 55 Z" fill="#e0b24a" />
  </g>
);

const Rotkehlchen = () => (
  <g>
    <path d="M44 100 l-2 -8 M52 100 l1 -8" stroke="#6a4a3a" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M26 74 L10 70 L14 80 Z" fill="#7a6248" />
    <ellipse cx="46" cy="78" rx="22" ry="16" fill="#8a7052" />
    <ellipse cx="56" cy="80" rx="13" ry="12" fill="#e8743a" />
    <ellipse cx="50" cy="88" rx="12" ry="6" fill="#f2ece0" />
    <circle cx="62" cy="62" r="11" fill="#8a7052" />
    <path d="M58 64 Q64 76 70 68 Q70 60 66 58 Z" fill="#e8743a" />
    <path d="M72 62 L80 63 L72 66 Z" fill="#3a2a1c" />
    <circle cx="66" cy="59" r="2" fill="#111" />
  </g>
);

const Wildschwein = () => (
  <g>
    <path d="M14 66 Q8 70 10 76" stroke="#3a2e26" strokeWidth="2" fill="none" />
    <path d="M28 78 L26 98 M60 78 L62 98" stroke="#3a2e26" strokeWidth="6" strokeLinecap="round" />
    <path d="M36 80 L36 98 M52 80 L53 98" stroke="#4a3c30" strokeWidth="6" strokeLinecap="round" />
    <ellipse cx="44" cy="68" rx="28" ry="17" fill="#5a4838" />
    <path d="M22 56 Q44 44 66 54" stroke="#3a2e26" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M62 56 Q82 58 96 78 Q90 86 78 84 Q66 80 60 72 Z" fill="#5a4838" />
    <ellipse cx="94" cy="80" rx="4" ry="5" fill="#7a6656" />
    <path d="M86 80 Q92 74 92 70" stroke="#f3ecd8" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    <path d="M66 56 L66 46 L72 54 Z" fill="#3a2e26" />
    <circle cx="76" cy="64" r="1.6" fill="#111" />
  </g>
);

export const WALD_SVG: SvgSzene = {
  himmel: { tag: ["#a6d6f0", "#eaf4d8"], nacht: ["#0d1530", "#2a3456"] },
  bogen: { rand: 520, scheitel: 110 },
  Hintergrund,
  Vordergrund,
  wolke: "#6d7480",
  tiere: {
    rotkehlchen: Rotkehlchen, wildschwein: Wildschwein,
    reh: Reh, fuchs: Fuchs, eichhoernchen: Eichhoernchen, igel: Igel,
    hase: Hase, dachs: Dachs, luchs: Luchs, waldkauz: Waldkauz,
  },
};
