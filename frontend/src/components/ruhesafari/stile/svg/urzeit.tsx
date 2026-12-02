/**
 * Urzeit im Vektor-Stil. Alles selbst gezeichnet: Vulkan, Farne, Palmfarne,
 * Dinosaurier und Flugsaurier (freundlich, nicht furchteinflößend).
 */
import type { SvgSzene } from "./typen";

function Palmfarn({ x, y, s, f }: { x: number; y: number; s: number; f: { stamm: string; wedel: string } }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-8 0 L-5 -110 L5 -110 L8 0 Z" fill={f.stamm} />
      <path d="M-5 -30 h10 M-5 -55 h10 M-5 -80 h10" stroke="#00000030" strokeWidth="3" />
      <g stroke={f.wedel} strokeWidth="9" fill="none" strokeLinecap="round">
        <path d="M0 -112 Q-50 -140 -110 -100" /><path d="M0 -112 Q50 -145 112 -104" />
        <path d="M0 -112 Q-30 -170 -60 -180" /><path d="M0 -112 Q30 -175 70 -178" /><path d="M0 -112 Q-70 -110 -90 -70" /><path d="M0 -112 Q70 -112 94 -72" />
      </g>
    </g>
  );
}

function Farn({ x, y, s, farbe }: { x: number; y: number; s: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={farbe} strokeWidth="5" fill="none" strokeLinecap="round">
      <path d="M0 0 Q-20 -40 -60 -56 M0 0 Q0 -50 -10 -80 M0 0 Q20 -50 50 -70 M0 0 Q30 -20 70 -30" />
    </g>
  );
}

function Hintergrund({ nacht }: { nacht: boolean }) {
  const f = nacht
    ? { vulkan: "#2a1c2e", glut: "#ff6a2a", rauch: "#3a3044", huegel: "#2a2638", ebene: "#2e3424", ebene2: "#262c1e", stamm: "#2e2620", wedel: "#1f3a24", farn: "#24442a", wasser: "#1e2c48" }
    : { vulkan: "#7a5a5e", glut: "#ff7a2a", rauch: "#9a8e8a", huegel: "#b8a878", ebene: "#8aa456", ebene2: "#76924a", stamm: "#6b4a2b", wedel: "#4a8a3a", farn: "#5aa04a", wasser: "#6ab0c8" };
  return (
    <g>
      <g fill={f.rauch} opacity="0.75">
        <circle className="rs-schweben" cx="560" cy="250" r="46" /><circle className="rs-schweben" style={{ animationDelay: "-1.5s" }} cx="610" cy="190" r="56" />
        <circle className="rs-schweben" style={{ animationDelay: "-3s" }} cx="560" cy="120" r="64" />
      </g>
      <path d="M260 540 L520 300 L600 300 L880 540 Z" fill={f.vulkan} />
      <path d="M520 300 L600 300 L586 316 L534 316 Z" fill={f.glut} />
      <path d="M548 316 L540 380 L556 360 L560 420" stroke={f.glut} strokeWidth="6" fill="none" opacity="0.8" />
      <path d="M0 560 Q300 500 600 540 Q900 500 1200 530 Q1420 510 1600 540 L1600 900 L0 900 Z" fill={f.huegel} />
      <path d="M0 600 Q400 580 800 600 Q1200 620 1600 590 L1600 900 L0 900 Z" fill={f.ebene} />
      <ellipse cx="1150" cy="660" rx="200" ry="28" fill={f.wasser} />
      <path d="M0 760 Q400 740 800 770 Q1200 790 1600 750 L1600 900 L0 900 Z" fill={f.ebene2} />
      <Palmfarn x={1400} y={640} s={1.3} f={f} />
      <Palmfarn x={150} y={700} s={1.6} f={f} />
      <Palmfarn x={960} y={610} s={0.8} f={f} />
      <Farn x={420} y={780} s={1.4} farbe={f.farn} />
      <Farn x={1240} y={800} s={1.2} farbe={f.farn} />
      <Farn x={780} y={640} s={0.8} farbe={f.farn} />
    </g>
  );
}

function Vordergrund({ nacht }: { nacht: boolean }) {
  const farbe = nacht ? "#1d3a22" : "#3f8a36";
  return (
    <g>
      <Farn x={40} y={910} s={2} farbe={farbe} />
      <Farn x={1580} y={910} s={2.1} farbe={farbe} />
    </g>
  );
}

const Triceratops = () => (
  <g>
    <path d="M14 70 Q2 74 0 82" stroke="#7a9a4a" strokeWidth="8" fill="none" strokeLinecap="round" />
    <rect x="20" y="70" width="12" height="28" rx="5" fill="#6a8a3e" /><rect x="50" y="70" width="12" height="28" rx="5" fill="#6a8a3e" />
    <rect x="30" y="72" width="12" height="26" rx="5" fill="#82a44e" /><rect x="58" y="72" width="12" height="26" rx="5" fill="#82a44e" />
    <ellipse cx="42" cy="64" rx="30" ry="18" fill="#8aac54" />
    <path d="M62 36 Q52 50 60 72 L76 70 Z" fill="#e0a85a" />
    <path d="M64 40 Q58 52 64 66" stroke="#c4884a" strokeWidth="2" fill="none" />
    <path d="M66 56 Q84 50 96 66 Q92 76 78 76 Q68 74 66 64 Z" fill="#8aac54" />
    <path d="M90 70 L99 72 L92 76 Z" fill="#5a6a3a" />
    <path d="M76 56 L86 38 L80 58 Z M84 58 L98 44 L88 60 Z" fill="#f3ecd8" />
    <path d="M92 62 L96 54 L95 64 Z" fill="#f3ecd8" />
    <circle cx="80" cy="62" r="1.8" fill="#222" />
  </g>
);

const Brachiosaurus = () => (
  <g>
    <path d="M10 70 Q-4 76 -6 86" stroke="#7aa0b8" strokeWidth="7" fill="none" strokeLinecap="round" />
    <rect x="20" y="70" width="10" height="28" rx="4" fill="#6a8ca2" /><rect x="52" y="64" width="10" height="34" rx="4" fill="#6a8ca2" />
    <rect x="28" y="72" width="10" height="26" rx="4" fill="#84a8be" /><rect x="60" y="66" width="10" height="32" rx="4" fill="#84a8be" />
    <ellipse cx="42" cy="64" rx="28" ry="15" fill="#8cb0c6" />
    <path d="M58 58 Q72 30 74 6 L82 6 Q80 34 68 64 Z" fill="#8cb0c6" />
    <ellipse cx="82" cy="5" rx="11" ry="6" fill="#8cb0c6" />
    <circle cx="84" cy="3" r="1.4" fill="#222" />
    <path d="M88 8 Q91 9 93 7" stroke="#4a6a80" strokeWidth="1.2" fill="none" />
    <g fill="#7aa0b8"><circle cx="34" cy="58" r="2.4" /><circle cx="44" cy="54" r="2" /><circle cx="52" cy="60" r="2.4" /><circle cx="70" cy="40" r="1.6" /></g>
  </g>
);

const Stegosaurus = () => (
  <g>
    <path d="M14 70 Q2 66 -2 60" stroke="#8a9a4a" strokeWidth="7" fill="none" strokeLinecap="round" />
    <path d="M-2 60 l-5 -6 M2 63 l-3 -8" stroke="#f3ecd8" strokeWidth="3" strokeLinecap="round" />
    <g fill="#e07a3a">
      <path d="M22 60 L28 40 L34 58 Z" /><path d="M32 54 L40 30 L46 52 Z" /><path d="M44 50 L52 28 L58 50 Z" /><path d="M56 52 L64 34 L68 54 Z" /><path d="M66 58 L72 44 L74 60 Z" />
    </g>
    <rect x="22" y="72" width="11" height="26" rx="4" fill="#7a8a3e" /><rect x="54" y="72" width="11" height="26" rx="4" fill="#7a8a3e" />
    <rect x="30" y="74" width="11" height="24" rx="4" fill="#94a654" /><rect x="62" y="74" width="11" height="24" rx="4" fill="#94a654" />
    <ellipse cx="46" cy="68" rx="30" ry="15" fill="#9cb05a" />
    <path d="M72 68 Q86 64 96 76 Q90 82 80 80 Z" fill="#9cb05a" />
    <circle cx="86" cy="73" r="1.6" fill="#222" />
  </g>
);

const Parasaurolophus = () => (
  <g>
    <path d="M28 64 Q8 66 0 78" stroke="#4aa0a0" strokeWidth="9" fill="none" strokeLinecap="round" />
    <path d="M40 74 L38 98 M54 74 L56 98" stroke="#3a8a8a" strokeWidth="8" strokeLinecap="round" />
    <path d="M36 98 h8 M54 98 h8" stroke="#2e6e6e" strokeWidth="3" />
    <ellipse cx="46" cy="62" rx="22" ry="16" fill="#58b4b0" />
    <path d="M60 52 Q66 36 72 28 L80 32 Q72 44 68 60 Z" fill="#58b4b0" />
    <path d="M70 30 Q78 20 90 26 Q96 32 90 36 Q82 38 76 36 Z" fill="#58b4b0" />
    <path d="M76 24 Q60 10 48 6 Q46 10 50 12 Q62 16 74 30 Z" fill="#e8a24a" />
    <circle cx="82" cy="28" r="1.8" fill="#222" />
    <path d="M64 62 l6 6 M62 66 l4 6" stroke="#3a8a8a" strokeWidth="3" strokeLinecap="round" />
    <path d="M30 56 Q46 50 60 56" stroke="#e8a24a" strokeWidth="3" fill="none" strokeDasharray="4 4" />
  </g>
);

const Ankylosaurus = () => (
  <g>
    <path d="M14 82 Q2 84 -4 80" stroke="#9a8a5a" strokeWidth="6" fill="none" strokeLinecap="round" />
    <ellipse cx="-6" cy="80" rx="7" ry="6" fill="#7a6a42" />
    <rect x="24" y="84" width="10" height="14" rx="4" fill="#857548" /><rect x="58" y="84" width="10" height="14" rx="4" fill="#857548" />
    <path d="M12 88 Q16 62 46 60 Q78 60 82 86 Z" fill="#a8965e" />
    <g fill="#857548">
      {[[24, 76], [34, 70], [46, 68], [58, 70], [70, 76], [30, 82], [44, 78], [58, 80]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3.4" />)}
    </g>
    <g fill="#f3ecd8"><path d="M18 80 l-6 -2 l5 6 Z" /><path d="M78 78 l6 -3 l-4 7 Z" /></g>
    <path d="M78 80 Q92 76 96 88 Q90 94 80 90 Z" fill="#a8965e" />
    <circle cx="88" cy="84" r="1.6" fill="#222" />
  </g>
);

const Pteranodon = () => (
  <g>
    <path d="M50 70 Q24 56 0 66 Q22 70 40 78 Z" fill="#c9824a" />
    <path d="M54 70 Q80 54 100 62 Q78 68 60 78 Z" fill="#c9824a" />
    <path d="M10 66 Q30 62 44 72 M90 62 Q72 62 60 72" stroke="#a0663a" strokeWidth="1.5" fill="none" />
    <ellipse cx="52" cy="74" rx="8" ry="6" fill="#d9925a" />
    <circle cx="60" cy="68" r="5" fill="#d9925a" />
    <path d="M62 66 L84 70 L62 71 Z" fill="#e8c48a" />
    <path d="M58 64 L44 56 L58 68 Z" fill="#e06a3a" />
    <circle cx="61" cy="67" r="1.2" fill="#222" />
  </g>
);

const Trex = () => (
  <g>
    <path d="M26 58 Q6 54 -4 66" stroke="#6a8a4a" strokeWidth="10" fill="none" strokeLinecap="round" />
    <path d="M38 70 L34 98 M52 70 L56 98" stroke="#5a7a3e" strokeWidth="10" strokeLinecap="round" />
    <path d="M30 98 h10 M52 98 h11" stroke="#3a5a2a" strokeWidth="3" />
    <ellipse cx="44" cy="56" rx="22" ry="17" fill="#7a9a54" />
    <path d="M56 46 Q60 30 70 26 L76 40 Q66 46 64 56 Z" fill="#7a9a54" />
    <path d="M64 22 Q86 18 96 30 Q96 40 86 42 L70 42 Q62 36 64 22 Z" fill="#7a9a54" />
    <path d="M70 40 L94 38" stroke="#4a6a34" strokeWidth="2" />
    <path d="M74 40 l2 3 l2 -3 l2 3 l2 -3 l2 3 l2 -3" stroke="#f3ecd8" strokeWidth="1.5" fill="none" />
    <circle cx="78" cy="28" r="2.2" fill="#222" /><circle cx="79" cy="27" r="0.7" fill="#fff" />
    <path d="M60 56 l6 4 l-2 3 M62 60 l5 2" stroke="#5a7a3e" strokeWidth="3" fill="none" strokeLinecap="round" />
    <g fill="#9ab46a"><circle cx="36" cy="50" r="2.4" /><circle cx="46" cy="46" r="2" /><circle cx="30" cy="58" r="2" /></g>
  </g>
);

const Archaeopteryx = () => (
  <g>
    <path d="M44 74 Q20 62 2 70 Q22 72 34 82 Z" fill="#3a6ab8" />
    <path d="M10 68 l-4 -4 M18 66 l-2 -5" stroke="#2a4a88" strokeWidth="2" />
    <path d="M56 74 Q76 58 96 64 Q78 70 64 82 Z" fill="#3a6ab8" />
    <path d="M40 80 Q24 88 12 96 Q28 94 44 86 Z" fill="#e2572e" />
    <ellipse cx="50" cy="80" rx="12" ry="7" fill="#4a7ac8" />
    <circle cx="62" cy="74" r="6" fill="#4a7ac8" />
    <path d="M66 74 L78 76 L66 78 Z" fill="#3a3a3a" />
    <path d="M68 76 l1 1.5 l1 -1.5 l1 1.5" stroke="#fff" strokeWidth="0.8" fill="none" />
    <circle cx="63" cy="72" r="1.4" fill="#111" />
  </g>
);

const Compsognathus = () => (
  <g>
    <path d="M30 76 Q12 70 2 76" stroke="#7a9a5a" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M42 84 L40 98 M50 84 L52 98" stroke="#5a7a3e" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M36 98 h6 M50 98 h6" stroke="#3a5a2a" strokeWidth="2" />
    <ellipse cx="46" cy="78" rx="14" ry="9" fill="#8aaa5a" />
    <path d="M54 72 Q60 60 66 58 L70 64 Q64 68 60 78 Z" fill="#8aaa5a" />
    <path d="M64 54 Q78 52 84 60 Q80 66 70 66 Z" fill="#8aaa5a" />
    <circle cx="72" cy="58" r="1.6" fill="#111" />
    <path d="M56 80 l4 4 M54 82 l2 5" stroke="#5a7a3e" strokeWidth="2" strokeLinecap="round" />
    <path d="M36 72 Q46 66 56 70" stroke="#c9a45a" strokeWidth="2" fill="none" strokeDasharray="3 3" />
  </g>
);

const Spinosaurus = () => (
  <g>
    <path d="M24 66 Q6 62 -4 72" stroke="#8a6a4a" strokeWidth="9" fill="none" strokeLinecap="round" />
    <path d="M24 58 Q30 18 46 16 Q62 18 66 56 Z" fill="#d9703a" />
    <path d="M30 56 L34 26 M40 56 L42 20 M50 56 L52 22 M60 56 L60 34" stroke="#b85a2a" strokeWidth="2" />
    <path d="M38 72 L34 98 M52 72 L56 98" stroke="#7a5a3a" strokeWidth="9" strokeLinecap="round" />
    <path d="M30 98 h10 M52 98 h10" stroke="#4a3426" strokeWidth="3" />
    <ellipse cx="44" cy="62" rx="24" ry="14" fill="#9a7a56" />
    <path d="M62 56 Q72 48 80 50 L96 56 Q96 62 84 62 L70 64 Z" fill="#9a7a56" />
    <path d="M80 60 L96 58" stroke="#6a4e34" strokeWidth="1.5" />
    <circle cx="76" cy="52" r="1.8" fill="#222" />
    <path d="M62 66 l6 4 M60 70 l4 5" stroke="#7a5a3a" strokeWidth="3" strokeLinecap="round" />
  </g>
);

export const URZEIT_SVG: SvgSzene = {
  himmel: { tag: ["#f2c88e", "#fbeccc"], nacht: ["#160c26", "#3a2040"] },
  bogen: { rand: 500, scheitel: 110 },
  Hintergrund,
  Vordergrund,
  wolke: "#7c7068",
  tiere: {
    compsognathus: Compsognathus, spinosaurus: Spinosaurus,
    triceratops: Triceratops, brachiosaurus: Brachiosaurus, stegosaurus: Stegosaurus, parasaurolophus: Parasaurolophus,
    ankylosaurus: Ankylosaurus, pteranodon: Pteranodon, trex: Trex, archaeopteryx: Archaeopteryx,
  },
};
