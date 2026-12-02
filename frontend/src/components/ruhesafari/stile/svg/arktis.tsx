/**
 * Arktis im Vektor-Stil. Alles selbst gezeichnet. Meer am Horizont (y 500–565),
 * Packeis davor; nachts Polarlicht.
 */
import type { SvgSzene } from "./typen";

function Hintergrund({ nacht }: { nacht: boolean }) {
  const f = nacht
    ? { berg: "#2a3a5c", berg2: "#3a4c70", meer: "#0f2a44", scholle: "#5a6e8c", eis: "#9fb0c8", eis2: "#7f92ae", spalte: "#6a7c98" }
    : { berg: "#c4d8ea", berg2: "#e6f0f8", meer: "#3f7ea8", scholle: "#eef5fa", eis: "#f6fafc", eis2: "#dbe8f2", spalte: "#b8cfe2" };
  return (
    <g>
      {nacht && (
        <g opacity="0.55" fill="none" strokeLinecap="round">
          <path className="rs-stern" d="M-40 200 Q300 80 640 190 Q980 300 1300 150 Q1500 80 1680 170" stroke="#5ff2a8" strokeWidth="70" opacity="0.5" />
          <path className="rs-stern" style={{ animationDelay: "1.5s" }} d="M-40 260 Q360 170 760 250 Q1100 320 1680 210" stroke="#8a7bf0" strokeWidth="40" opacity="0.4" />
          <path className="rs-stern" style={{ animationDelay: "0.8s" }} d="M100 140 Q500 40 900 130 Q1200 190 1600 90" stroke="#a6ffd8" strokeWidth="18" opacity="0.6" />
        </g>
      )}
      <path d="M0 505 L120 440 L210 470 L330 400 L470 470 L560 450 L640 505 Z" fill={f.berg} />
      <path d="M300 410 L330 400 L380 432 L350 430 Z M100 452 L120 440 L150 456 Z" fill={f.berg2} />
      <path d="M980 505 L1090 430 L1180 462 L1300 380 L1440 470 L1600 440 L1600 505 Z" fill={f.berg} />
      <path d="M1280 392 L1300 380 L1350 414 L1318 410 Z" fill={f.berg2} />
      <rect x="0" y="500" width="1600" height="80" fill={f.meer} />
      <g fill={f.scholle}>
        <ellipse cx="260" cy="530" rx="70" ry="8" /><ellipse cx="760" cy="520" rx="44" ry="6" /><ellipse cx="1360" cy="536" rx="90" ry="9" />
      </g>
      <path d="M0 570 Q200 556 420 566 Q700 578 980 560 Q1300 548 1600 566 L1600 900 L0 900 Z" fill={f.eis} />
      <path d="M0 700 Q300 680 640 706 Q1000 728 1600 690 L1600 900 L0 900 Z" fill={f.eis2} />
      <path d="M0 800 Q400 784 800 806 Q1200 826 1600 796 L1600 900 L0 900 Z" fill={f.eis} />
      <g stroke={f.spalte} strokeWidth="4" fill="none" strokeLinecap="round">
        <path d="M180 640 l60 8 l40 -6" /><path d="M900 620 l50 10 l30 -4 l40 6" /><path d="M1300 740 l70 6 l40 -8" /><path d="M460 760 l40 6" />
      </g>
      <g fill={f.eis2}>
        <path d="M1080 600 l40 -50 l30 30 l20 -20 l26 40 Z" /><path d="M340 610 l26 -34 l24 22 l18 12 Z" />
      </g>
    </g>
  );
}

function Vordergrund({ nacht }: { nacht: boolean }) {
  const s = nacht ? "#b4c4da" : "#ffffff";
  return (
    <g fill={s}>
      <path d="M0 900 Q80 830 200 860 Q260 880 300 900 Z" />
      <path d="M1340 900 Q1440 840 1560 856 Q1600 864 1600 900 Z" />
    </g>
  );
}

const Eisbaer = () => (
  <g>
    <path d="M26 70 L24 98 M60 70 L62 98" stroke="#d8d6cf" strokeWidth="10" strokeLinecap="round" />
    <path d="M36 72 L36 98 M52 72 L53 98" stroke="#f3f1ea" strokeWidth="10" strokeLinecap="round" />
    <ellipse cx="42" cy="62" rx="32" ry="18" fill="#f3f1ea" />
    <path d="M14 62 Q30 52 60 56" stroke="#dedcd4" strokeWidth="3" fill="none" />
    <path d="M64 56 Q78 50 92 62 Q94 70 86 72 Q74 74 66 68 Z" fill="#f3f1ea" />
    <circle cx="72" cy="52" r="4" fill="#e2e0d8" />
    <circle cx="94" cy="64" r="2.6" fill="#222" />
    <circle cx="82" cy="59" r="1.6" fill="#222" />
    <path d="M20 98 h10 M32 98 h9 M48 98 h10 M58 98 h9" stroke="#bdbab2" strokeWidth="2" />
  </g>
);

const Polarfuchs = () => (
  <g>
    <path d="M24 74 Q2 68 4 86 Q12 96 26 88 Q32 84 34 78 Z" fill="#f4f3ee" stroke="#dcdad2" strokeWidth="1.5" />
    <path d="M32 78 L30 98 M60 78 L62 98" stroke="#dcdad2" strokeWidth="4.5" strokeLinecap="round" />
    <path d="M38 80 L38 98 M54 80 L55 98" stroke="#f4f3ee" strokeWidth="4.5" strokeLinecap="round" />
    <ellipse cx="46" cy="74" rx="22" ry="10" fill="#f4f3ee" />
    <path d="M60 72 Q66 60 74 60 Q86 60 94 70 Q86 74 76 76 Q66 80 60 72 Z" fill="#f4f3ee" />
    <path d="M68 62 L69 52 L75 60 Z M74 60 L79 51 L80 61 Z" fill="#e2e0d8" />
    <circle cx="94" cy="70" r="1.8" fill="#222" />
    <circle cx="78" cy="65" r="1.6" fill="#222" />
  </g>
);

const Schneehase = () => (
  <g>
    <ellipse cx="40" cy="80" rx="26" ry="18" fill="#f6f5f0" />
    <circle cx="16" cy="76" r="6" fill="#ffffff" />
    <ellipse cx="34" cy="96" rx="16" ry="4" fill="#e4e2da" />
    <rect x="56" y="80" width="7" height="18" rx="3" fill="#e4e2da" />
    <circle cx="64" cy="62" r="12" fill="#f6f5f0" />
    <path d="M60 52 Q52 24 58 16 Q64 24 64 50 Z" fill="#f6f5f0" stroke="#e2e0d8" />
    <path d="M66 52 Q70 22 78 18 Q80 28 70 52 Z" fill="#f6f5f0" stroke="#e2e0d8" />
    <path d="M58 16 Q57 21 59 24 L62 19 Z M78 18 Q76 23 77 27 L80 21 Z" fill="#2b2015" />
    <circle cx="69" cy="60" r="2" fill="#2b1a0e" />
    <circle cx="76" cy="66" r="1.6" fill="#c98a8a" />
  </g>
);

const Robbe = () => (
  <g>
    <path d="M6 92 Q2 84 10 82 L18 88 Z" fill="#8e98a2" />
    <path d="M10 90 Q30 70 60 72 Q84 72 90 86 Q92 96 80 98 L20 98 Q12 98 10 90 Z" fill="#a8b2bc" />
    <g fill="#7f8a95"><circle cx="34" cy="82" r="2.4" /><circle cx="46" cy="78" r="1.8" /><circle cx="56" cy="86" r="2.2" /><circle cx="40" cy="90" r="1.6" /></g>
    <path d="M52 96 Q60 88 66 96 Z" fill="#8e98a2" />
    <circle cx="80" cy="80" r="3.6" fill="#1b1f24" /><circle cx="81" cy="79" r="1" fill="#fff" />
    <circle cx="89" cy="86" r="1.8" fill="#1b1f24" />
    <path d="M86 88 l9 -2 M86 90 l9 1" stroke="#5a636c" strokeWidth="0.8" />
  </g>
);

const Rentier = () => (
  <g>
    <path d="M30 64 L28 98 M60 64 L62 98" stroke="#6b5640" strokeWidth="4" strokeLinecap="round" />
    <path d="M36 66 L36 98 M54 66 L55 98" stroke="#7d6750" strokeWidth="4" strokeLinecap="round" />
    <ellipse cx="45" cy="58" rx="24" ry="13" fill="#8c7458" />
    <path d="M60 52 L70 30 L78 32 L72 58 Z" fill="#8c7458" />
    <path d="M60 50 Q66 62 72 56 L70 40 Z" fill="#efe8dc" />
    <path d="M70 28 Q82 22 90 32 Q88 37 80 37 Q72 35 70 28 Z" fill="#8c7458" />
    <circle cx="89" cy="33" r="2" fill="#2b2015" />
    <circle cx="79" cy="29" r="1.6" fill="#111" />
    <g stroke="#c9b48e" strokeWidth="2.6" fill="none" strokeLinecap="round">
      <path d="M72 26 Q66 12 58 6 M66 16 L60 18 M62 10 L66 4" />
      <path d="M76 25 Q80 10 90 4 M82 14 L88 14 M86 7 L84 1" />
    </g>
    <ellipse cx="22" cy="54" rx="5" ry="4" fill="#efe8dc" />
  </g>
);

const Walross = () => (
  <g>
    <path d="M8 96 Q4 86 14 84 L22 92 Z" fill="#8a5e44" />
    <path d="M12 94 Q16 60 48 56 Q78 54 88 74 Q92 90 84 98 L20 98 Q12 98 12 94 Z" fill="#a8765a" />
    <path d="M26 70 Q44 62 62 66" stroke="#8a5e44" strokeWidth="2.5" fill="none" />
    <path d="M54 96 Q62 86 70 96 Z" fill="#8a5e44" />
    <ellipse cx="82" cy="78" rx="10" ry="8" fill="#c99a7e" />
    <path d="M78 84 L76 99 M86 84 L87 99" stroke="#f3ecd8" strokeWidth="3" strokeLinecap="round" />
    <g fill="#5a3e2c"><circle cx="79" cy="76" r="0.9" /><circle cx="83" cy="78" r="0.9" /><circle cx="86" cy="75" r="0.9" /></g>
    <circle cx="80" cy="66" r="2" fill="#1b1f24" />
  </g>
);

const Schneeeule = () => (
  <g>
    <path d="M42 100 l-2 -5 M48 100 l0 -5 M56 100 l0 -5 M62 100 l2 -5" stroke="#3a3a3a" strokeWidth="2.6" strokeLinecap="round" />
    <ellipse cx="52" cy="74" rx="22" ry="25" fill="#fbfaf6" />
    <g fill="#3a3a44"><circle cx="40" cy="70" r="1.6" /><circle cx="48" cy="80" r="1.4" /><circle cx="60" cy="74" r="1.6" /><circle cx="44" cy="90" r="1.4" /><circle cx="62" cy="86" r="1.4" /><circle cx="54" cy="66" r="1.2" /></g>
    <circle cx="52" cy="46" r="19" fill="#fbfaf6" />
    <circle cx="45" cy="45" r="5.5" fill="#f2c230" /><circle cx="59" cy="45" r="5.5" fill="#f2c230" />
    <circle cx="45" cy="45" r="2.6" fill="#111" /><circle cx="59" cy="45" r="2.6" fill="#111" />
    <path d="M50 51 L54 51 L52 56 Z" fill="#3a3a3a" />
    <g fill="#3a3a44"><circle cx="40" cy="34" r="1.1" /><circle cx="64" cy="34" r="1.1" /></g>
  </g>
);

const Narwal = () => (
  <g>
    <path d="M60 86 L99 70" stroke="#ece4cc" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M66 84 l2 -2 M74 81 l2 -2 M82 78 l2 -2 M90 74 l2 -2" stroke="#c9bf9e" strokeWidth="1" />
    <path d="M6 92 Q2 82 12 84 L18 90 Z" fill="#7d8792" />
    <path d="M10 96 Q20 78 46 78 Q66 78 70 92 L70 98 L10 98 Z" fill="#9aa4ae" />
    <g fill="#6a7480"><circle cx="24" cy="88" r="1.8" /><circle cx="36" cy="84" r="1.5" /><circle cx="46" cy="90" r="1.8" /><circle cx="30" cy="94" r="1.4" /></g>
    <circle cx="58" cy="88" r="1.8" fill="#1b1f24" />
    <path d="M0 98 Q25 94 50 98 Q75 102 100 97" stroke="#9fd0ea" strokeWidth="3" fill="none" />
  </g>
);

const Lemming = () => (
  <g>
    <ellipse cx="48" cy="86" rx="26" ry="13" fill="#b9875a" />
    <path d="M26 82 Q46 72 70 80" stroke="#4a3426" strokeWidth="4" fill="none" />
    <ellipse cx="44" cy="92" rx="18" ry="6" fill="#e8d4b8" />
    <circle cx="70" cy="82" r="11" fill="#b9875a" />
    <circle cx="66" cy="73" r="3.5" fill="#a07448" />
    <circle cx="74" cy="80" r="2" fill="#111" />
    <circle cx="81" cy="85" r="1.6" fill="#5a3a2a" />
    <path d="M36 98 h6 M56 98 h6" stroke="#8a6040" strokeWidth="3" strokeLinecap="round" />
  </g>
);

const Moschusochse = () => (
  <g>
    <path d="M26 82 L26 98 M58 82 L60 98" stroke="#d8cfc0" strokeWidth="6" strokeLinecap="round" />
    <path d="M34 84 L34 98 M50 84 L51 98" stroke="#e8dfd0" strokeWidth="6" strokeLinecap="round" />
    <path d="M10 88 Q10 56 42 52 Q70 50 76 70 L76 90 Q60 96 40 94 Q22 96 10 88 Z" fill="#4a3a2e" />
    <path d="M20 60 Q40 48 64 56 L60 64 Q40 58 24 66 Z" fill="#7a6250" />
    <path d="M68 60 Q86 60 90 78 Q88 88 78 88 Q70 86 68 76 Z" fill="#3a2c22" />
    <path d="M66 62 Q72 54 80 58 Q86 64 82 72" stroke="#c9b89c" strokeWidth="4" fill="none" strokeLinecap="round" />
    <circle cx="80" cy="70" r="1.6" fill="#111" />
    <ellipse cx="86" cy="84" rx="4" ry="3" fill="#8a7a6a" />
  </g>
);

export const ARKTIS_SVG: SvgSzene = {
  himmel: { tag: ["#9fd0f0", "#eaf5fb"], nacht: ["#061226", "#1c2a52"] },
  bogen: { rand: 500, scheitel: 140 },
  Hintergrund,
  Vordergrund,
  wolke: "#8a94a4",
  tiere: {
    lemming: Lemming, moschusochse: Moschusochse,
    eisbaer: Eisbaer, polarfuchs: Polarfuchs, schneehase: Schneehase, robbe: Robbe,
    rentier: Rentier, walross: Walross, schneeeule: Schneeeule, narwal: Narwal,
  },
};
