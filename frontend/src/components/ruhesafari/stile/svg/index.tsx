"use client";
/**
 * Vektor-Stil der Ruhe-Safari: zeichnet jede Szene aus ihrem SvgSzene-Satz.
 * Bewegung nur per CSS; mit prefers-reduced-motion steht alles still.
 */
import type { Sichtung, Tier } from "@/lib/ruhesafari/typen";
import type { BuehnenProps, StilDef } from "../typen";
import type { SvgSzene, TierBildProps } from "./typen";
import { SAVANNE_SVG } from "./savanne";
import { RIFF_SVG } from "./riff";
import { WALD_SVG } from "./wald";
import { ARKTIS_SVG } from "./arktis";
import { DSCHUNGEL_SVG } from "./dschungel";
import { URZEIT_SVG } from "./urzeit";
import { FANTASIE_SVG } from "./fantasie";
import { SAGEN_SVG } from "../sagen";
import { figurFuer, KreaturStandbild } from "../kreatur";

const SAETZE: Record<string, SvgSzene> = {
  savanne: SAVANNE_SVG,
  riff: RIFF_SVG,
  wald: WALD_SVG,
  arktis: ARKTIS_SVG,
  dschungel: DSCHUNGEL_SVG,
  urzeit: URZEIT_SVG,
  fantasie: FANTASIE_SVG,
  ...SAGEN_SVG,
};

const B = 1600;
const H = 900;

const CSS = `
.rs-szene { transition: filter 2.5s ease; }
.rs-trueb .rs-szene { filter: saturate(0.3) brightness(0.72); }
.rs-wolken { transition: transform 2.5s ease, opacity 2.5s ease; transform: translateY(-260px); opacity: 0; }
.rs-trueb .rs-wolken { transform: translateY(0); opacity: 1; }
.rs-tier { animation: rs-auftauchen 3s ease-out both; }
.rs-i { transform-box: fill-box; transform-origin: 50% 100%; }
.rs-wippen { animation: rs-wippen 5s ease-in-out infinite; }
.rs-atmen { animation: rs-atmen 3.6s ease-in-out infinite; }
.rs-schwimmen { animation: rs-schwimmen 7s ease-in-out infinite; }
.rs-schweben { animation: rs-schweben 5s ease-in-out infinite; }
.rs-flattern { animation: rs-flattern 4s ease-in-out infinite; }
.rs-schnuppern { animation: rs-schnuppern 2.8s ease-in-out infinite; }
.rs-flucht-r { animation: rs-flucht-r 1.6s ease-in forwards; }
.rs-flucht-l { animation: rs-flucht-l 1.6s ease-in forwards; }
.rs-stern { animation: rs-funkeln 4s ease-in-out infinite; }
.rs-blasen { animation: rs-blasen 6s linear infinite; }
@keyframes rs-auftauchen { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
@keyframes rs-wippen { 0%,100% { transform: rotate(-1.5deg); } 50% { transform: rotate(1.5deg); } }
@keyframes rs-atmen { 0%,100% { transform: scale(1, 1); } 50% { transform: scale(1.01, 1.03); } }
@keyframes rs-schwimmen { 0%,100% { transform: translate(0, 0); } 25% { transform: translate(5px, -3px); } 75% { transform: translate(-5px, 3px); } }
@keyframes rs-schweben { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
@keyframes rs-flattern { 0%,100% { transform: translateY(0) scaleY(1); } 50% { transform: translateY(-6px) scaleY(0.9); } }
@keyframes rs-schnuppern { 0%,70%,100% { transform: translateY(0); } 78% { transform: translateY(-2.5px); } 86% { transform: translateY(0); } 92% { transform: translateY(-1.5px); } }
@keyframes rs-flucht-r { to { transform: translateX(1900px); opacity: 0; } }
@keyframes rs-flucht-l { to { transform: translateX(-1900px); opacity: 0; } }
@keyframes rs-blasen { from { transform: translateY(0); opacity: 0; } 15% { opacity: 1; } to { transform: translateY(-640px); opacity: 0; } }
@keyframes rs-funkeln { 0%,100% { opacity: 0.9; } 50% { opacity: 0.35; } }
.rs-ruhig *, .rs-ruhig { animation-duration: 0.01s !important; animation-iteration-count: 1 !important; transition-duration: 0.01s !important; }
.rs-ruhig .rs-i { animation: none !important; }
@media (prefers-reduced-motion: reduce) {
  .rs-i, .rs-stern, .rs-blasen { animation: none !important; }
  .rs-tier, .rs-szene, .rs-wolken { animation-duration: 0.01s !important; transition-duration: 0.01s !important; }
}
`;

const STERNE = Array.from({ length: 60 }, (_, i) => ({
  x: (i * 263.7) % B, y: (i * 97.3) % 420, r: 1 + (i % 3) * 0.7, d: (i % 7) * 0.6,
}));

/** Schwebeteilchen im trüben Wasser */
const TRUEBUNG = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 211.3) % B, y: (i * 127.9) % H, r: 2 + (i % 4) * 1.5, d: (i % 9) * 0.6,
}));

function TierG({ s, tier, Bild, flucht }: { s: Sichtung; tier: Tier; Bild: React.FC<TierBildProps>; flucht?: boolean }) {
  // leichte Tiefe: weiter hinten (kleineres y) etwas kleiner
  const h = tier.groesse * H * (0.45 + 0.65 * s.y);
  const k = h / 100;
  const x = s.x * B - h / 2;
  const y = s.y * H - h;
  const fluchtKlasse = flucht ? (s.gespiegelt ? "rs-flucht-l" : "rs-flucht-r") : "rs-tier";
  return (
    <g className={fluchtKlasse}>
      <g transform={`translate(${x} ${y}) scale(${k})`}>
        <g transform={s.gespiegelt ? "translate(100 0) scale(-1 1)" : undefined}>
          <g className={`rs-i rs-${tier.ruhe}`} style={{ animationDelay: `${-(s.nr * 1.37) % 5}s` }}>
            <ellipse cx="50" cy="99" rx="30" ry="3" fill="#000" opacity="0.12" />
            <Bild flucht={flucht} s={s} tier={tier} breite={B / k} />
          </g>
        </g>
      </g>
    </g>
  );
}

function Wolke({ x, y, s, farbe }: { x: number; y: number; s: number; farbe: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={farbe}>
      <ellipse cx="0" cy="0" rx="120" ry="44" />
      <ellipse cx="-70" cy="10" rx="70" ry="34" />
      <ellipse cx="80" cy="12" rx="80" ry="34" />
      <ellipse cx="10" cy="-30" rx="70" ry="44" />
    </g>
  );
}

function SvgBuehne({ szene, tiere, geflohen, trueb, nacht, himmel, ruhig }: BuehnenProps) {
  const satz = SAETZE[szene.id] ?? SAVANNE_SVG;
  const nachTier = new Map(szene.tiere.map(t => [t.id, t]));
  const [oben, unten] = nacht ? satz.himmel.nacht : satz.himmel.tag;
  const zeichne = (liste: Sichtung[], flucht: boolean) => [...liste].sort((a, b) => a.y - b.y).map(s => {
    const tier = nachTier.get(s.tierId);
    const Bild = satz.tiere[s.tierId];
    return tier && Bild ? <TierG key={`${flucht ? "f" : "t"}${s.nr}`} s={s} tier={tier} Bild={Bild} flucht={flucht} /> : null;
  });
  const p = himmel ?? 0;
  const sx = 120 + p * (B - 240);
  const sy = satz.bogen.rand - Math.sin(p * Math.PI) * (satz.bogen.rand - satz.bogen.scheitel);
  const { Hintergrund, Vordergrund } = satz;
  return (
    <svg viewBox={`0 0 ${B} ${H}`} preserveAspectRatio="xMidYMid slice" className={`block w-full h-full ${trueb ? "rs-trueb" : ""} ${ruhig ? "rs-ruhig" : ""}`}
      role="img" aria-label={`${szene.name}${tiere.length ? ` mit ${tiere.length} Tier${tiere.length > 1 ? "en" : ""}` : ""}`}>
      <style>{CSS}</style>
      <defs>
        <linearGradient id={`rs-himmel-${szene.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={oben} />
          <stop offset="1" stopColor={unten} />
        </linearGradient>
        <radialGradient id="rs-schein" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={nacht ? "#f4f1d8" : "#fff6c9"} stopOpacity="0.7" />
          <stop offset="1" stopColor={nacht ? "#f4f1d8" : "#fff6c9"} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="rs-szene">
        <rect width={B} height={H} fill={`url(#rs-himmel-${szene.id})`} />
        {nacht && !satz.unterWasser && STERNE.map((s, i) => (
          <circle key={i} className="rs-stern" cx={s.x} cy={s.y} r={s.r} fill="#fff" style={{ animationDelay: `${s.d}s` }} />
        ))}
        {himmel != null && satz.unterWasser && (
          <ellipse cx={sx} cy="0" rx="260" ry="70" fill="url(#rs-schein)" opacity={nacht ? 0.5 : 1} />
        )}
        {himmel != null && !satz.unterWasser && (
          <g>
            <circle cx={sx} cy={sy} r={nacht ? 90 : 130} fill="url(#rs-schein)" />
            {nacht
              ? <g><circle cx={sx} cy={sy} r="38" fill="#f1edd6" /><circle cx={sx + 16} cy={sy - 10} r="34" fill={oben} opacity="0.92" /></g>
              : <circle cx={sx} cy={sy} r="46" fill="#ffd970" />}
          </g>
        )}
        {satz.bild
          ? <image href={nacht ? satz.bild.nacht : satz.bild.tag} x="0" y="0" width={B} height={H} preserveAspectRatio="xMidYMid slice" />
          : Hintergrund && <Hintergrund nacht={nacht} />}
        {zeichne(tiere, false)}
        {zeichne(geflohen, true)}
        {Vordergrund && <Vordergrund nacht={nacht} />}
        {nacht && <rect width={B} height={H} fill="#1b2350" opacity="0.18" style={{ mixBlendMode: "multiply" }} />}
      </g>
      {satz.unterWasser ? (
        <g className="rs-wolken" aria-hidden>
          <rect width={B} height={H} fill={satz.wolke} opacity="0.5" />
          <g fill="#c9c2a4" opacity="0.5">
            {TRUEBUNG.map((t, i) => <circle key={i} className="rs-schweben" cx={t.x} cy={t.y} r={t.r} style={{ animationDelay: `${-t.d}s` }} />)}
          </g>
        </g>
      ) : (
      <g className="rs-wolken" aria-hidden>
        <rect width={B} height={H} fill={satz.wolke} opacity="0.22" />
        <Wolke x={240} y={120} s={1.4} farbe={satz.wolke} />
        <Wolke x={760} y={70} s={1.8} farbe={satz.wolke} />
        <Wolke x={1320} y={130} s={1.5} farbe={satz.wolke} />
        <Wolke x={500} y={220} s={1.1} farbe={satz.wolke} />
        <Wolke x={1080} y={240} s={1.2} farbe={satz.wolke} />
      </g>
      )}
    </svg>
  );
}

function TierBild({ szene, tier, groesse }: { szene: string; tier: string; groesse: number }) {
  if (SAGEN_SVG[szene] && figurFuer(tier)) return <KreaturStandbild id={tier} groesse={groesse} />;
  const Bild = SAETZE[szene]?.tiere[tier];
  return (
    <svg viewBox="-5 -5 110 110" width={groesse} height={groesse} aria-hidden>
      {Bild && <Bild />}
    </svg>
  );
}

export const SVG_STIL: StilDef = {
  id: "svg",
  name: "Vektor",
  Buehne: SvgBuehne,
  TierBild,
  hatTier: (szene, tier) => !!SAETZE[szene]?.tiere[tier],
};
