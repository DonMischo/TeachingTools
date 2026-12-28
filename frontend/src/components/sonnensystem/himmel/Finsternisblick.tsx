"use client";
/**
 * »So sieht man es von der Erde aus«: der Blick vom besten Platz auf der Erde
 * zu dem, was in der Regie gerade eingestellt ist. Die Scheiben haben ihre echte
 * Größe am Himmel, 1° sind 200 Einheiten der Zeichnung.
 */
import { useId } from "react";
import { bedeckung, echterWinkel, regieBild, type Regie, type RegieBild } from "@/lib/sonnensystem/finsternis";
import { ERDRADIUS, MONDRADIUS, SONNENRADIUS, kurz } from "@/lib/sonnensystem/himmel";
import { KM_JE_AE } from "@/lib/sonnensystem/daten";
import { Mondscheibe } from "./Mondbild";

const JE_GRAD = 200;
const RAD = 180 / Math.PI;
const SONNE_R = Math.asin(SONNENRADIUS / KM_JE_AE) * RAD;
/** Feste Sterne: beim Neuzeichnen dürfen sie nicht springen. */
const STERNE: [number, number, number][] = [
  [-140, -120, 1.4], [-104, -46, 0.9], [-128, 62, 1.1], [-66, 128, 0.8], [-30, -138, 1], [48, -112, 1.5],
  [118, -134, 0.9], [138, -52, 1.2], [104, 40, 0.8], [132, 112, 1.3], [40, 138, 1], [-146, 136, 0.9],
];
const Sterne = () => <>{STERNE.map(([x, y, r]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={r} fill="#e2e8f0" opacity={0.8} />)}</>;

/** Richtung am Bildschirm; steht der Mond genau in der Mitte, gibt es keine. */
function richtung(x: number, y: number): [number, number] {
  const l = Math.hypot(x, y);
  return l < 1 ? [0, 0] : [x / l, y / l];
}

function Sonnenblick({ b, id }: { b: RegieBild; id: string }) {
  const { art, gamma } = b.sonne;
  // Wer unter der Schattenachse steht, ist dem Mond bis zu einem Erdradius näher:
  // erst so passt die Größe der Scheibe zu »total« oder »ringförmig«.
  const km = Math.hypot(...b.m) - ERDRADIUS * Math.sqrt(Math.max(0, 1 - gamma * gamma));
  const mondR = Math.asin(MONDRADIUS / km) * RAD;
  // 0,9972 statt 1: die Erde ist an den Polen abgeplattet (wie in sonnenfinsternis).
  const weg = Math.atan((Math.max(0, gamma - 0.9972) * ERDRADIUS) / km) * RAD;
  const [rx, ry] = richtung(-b.m[1], -b.m[2]);
  const x = rx * weg * JE_GRAD, y = ry * weg * JE_GRAD;
  const rs = SONNE_R * JE_GRAD, rm = mondR * JE_GRAD;
  const total = art === "total";
  const zu = total ? 1 : bedeckung(weg, SONNE_R, mondR);
  return (
    <>
      <defs>
        <linearGradient id={`h${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={total ? "#02040c" : "#1d4ed8"} />
          <stop offset="1" stopColor={total ? "#1e2a52" : "#7dd3fc"} />
        </linearGradient>
        <radialGradient id={`g${id}`}>
          <stop offset="0.3" stopColor="#fef9c3" stopOpacity={0.9} />
          <stop offset="1" stopColor="#fde047" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`k${id}`}>
          <stop offset="0.3" stopColor="#fff" stopOpacity={0.85} />
          <stop offset="0.6" stopColor="#cbd5f5" stopOpacity={0.3} />
          <stop offset="1" stopColor="#cbd5f5" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`s${id}`}>
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="0.75" stopColor="#fde68a" />
          <stop offset="1" stopColor="#f59e0b" />
        </radialGradient>
      </defs>
      <rect x={-160} y={-160} width={320} height={320} fill={`url(#h${id})`} />
      {!total && <rect x={-160} y={-160} width={320} height={320} fill="#020617" opacity={zu ** 3 * 0.75} />}
      {(total || zu > 0.9) && <Sterne />}
      {total ? (
        <g>
          <circle r={rs * 2.1} fill={`url(#k${id})`} />
          {[[-12, 2.7, 1.5], [14, 2.2, 1.2], [52, 1.5, 1], [96, 1.7, 1.3], [150, 2.1, 1.2], [172, 2.8, 1.6], [204, 2.1, 1.1], [262, 1.6, 1.4], [318, 1.6, 1]].map(([w, lang, breit]) => (
            <ellipse key={w} cx={rs * lang * 0.42} rx={rs * lang * 0.72} ry={rs * breit * 0.62} fill={`url(#k${id})`} opacity={0.42} transform={`rotate(${w})`} />
          ))}
        </g>
      ) : (
        <circle r={rs * 2.2} fill={`url(#g${id})`} opacity={1 - zu * 0.6} />
      )}
      <circle r={rs} fill={`url(#s${id})`} />
      {art === "ringfoermig" && <circle r={(rs + rm) / 2} fill="none" stroke="#fef3c7" strokeWidth={rs - rm + 3} opacity={0.6} />}
      <circle
        cx={x} cy={y} r={rm} fill="#04070f" opacity={zu > 0 ? 1 : 0.55}
        stroke="#94a3b8" strokeOpacity={zu > 0 ? 0 : 0.8} strokeDasharray="3 4"
      />
      {total && [-65, 18, 148].map(w => (
        <path key={w} d={`M${rm - 1} -5q9 -1 6 6q-2 4 -7 3z`} fill="#fb7185" transform={`translate(${x} ${y}) rotate(${w})`} />
      ))}
    </>
  );
}

function Mondblick({ b, id }: { b: RegieBild; id: string }) {
  const { abstand, kern, halb, mondR } = b.mond;
  // Blick von der Sonne weg: rechts ist +y. Der Schatten liegt dem Mond gegenüber.
  const [rx, ry] = richtung(b.m[1], -b.m[2]);
  const x = -rx * abstand * JE_GRAD, y = -ry * abstand * JE_GRAD, r = mondR * JE_GRAD;
  return (
    <>
      <defs>
        <clipPath id={`c${id}`}><circle r={r} /></clipPath>
        <radialGradient id={`p${id}`}>
          <stop offset={kern / halb} stopColor="#1c0f0a" stopOpacity={0.6} />
          <stop offset="1" stopColor="#1c0f0a" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`u${id}`}>
          <stop offset="0" stopColor="#250806" stopOpacity={0.95} />
          <stop offset="0.65" stopColor="#7c2d12" stopOpacity={0.9} />
          <stop offset="1" stopColor="#c2622a" stopOpacity={0.85} />
        </radialGradient>
      </defs>
      <rect x={-160} y={-160} width={320} height={320} fill="#050a18" />
      <Sterne />
      <Mondscheibe winkel={180} r={r} />
      <g clipPath={`url(#c${id})`}>
        <circle cx={x} cy={y} r={halb * JE_GRAD} fill={`url(#p${id})`} />
        <circle cx={x} cy={y} r={kern * JE_GRAD} fill={`url(#u${id})`} />
      </g>
      {[kern, halb].map(g => (
        <circle key={g} cx={x} cy={y} r={g * JE_GRAD} fill="none" stroke="#fda4af" strokeOpacity={g === kern ? 0.55 : 0.3} strokeDasharray="4 6" />
      ))}
    </>
  );
}

const SONNEN_TITEL = { total: "Totale Sonnenfinsternis", ringfoermig: "Ringförmige Sonnenfinsternis", partiell: "Partielle Sonnenfinsternis" };
const MOND_TITEL = {
  total: "Totale Mondfinsternis", partiell: "Partielle Mondfinsternis",
  halbschatten: "Halbschattenfinsternis (kaum zu sehen)", keine: "Vollmond, keine Finsternis: der Mond geht am Erdschatten vorbei",
};

export function Finsternisblick({ regie }: { regie: Regie }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const b = regieBild(regie);
  const neu = Math.abs(kurz(regie.mond)) <= 35, voll = Math.abs(kurz(regie.mond - 180)) <= 35;

  let titel = "Weder Neumond noch Vollmond: keine Finsternis möglich.";
  let text: string | null = null;
  if (neu) {
    const [, y, z] = b.m;
    // »über« und »unter« nur, wenn der Schatten wirklich in der Höhe fehlt.
    const vorbei = Math.abs(z) < ERDRADIUS ? "seitlich an" : z > 0 ? "über" : "unter";
    titel = b.sonne.art === "keine"
      ? `Neumond, keine Finsternis: der Schatten geht ${vorbei} der Erde vorbei`
      : SONNEN_TITEL[b.sonne.art];
    // Weiter als 1,1° von der Sonne: außerhalb des Bildes.
    if (b.sonne.art === "keine" && Math.atan(Math.hypot(y, z) / b.m[0]) * RAD > 1.1) {
      const wo = Math.abs(z) < Math.abs(y) ? "seitlich" : z > 0 ? "oberhalb" : "unterhalb";
      text = `Der Mond zieht ${wo} an der Sonne vorbei – unsichtbar, denn seine Nachtseite zeigt zu uns.`;
    }
  } else if (voll) titel = MOND_TITEL[b.mond.art];

  return (
    <figure className="m-0 min-w-0">
      <h4 role="status" className="text-sm font-black text-slate-100 mb-2">{titel}</h4>
      <svg viewBox="-160 -160 320 320" className="w-full max-w-sm mx-auto rounded-xl overflow-hidden" role="img" aria-label={`Blick von der Erde: ${titel}`}>
        {neu ? <Sonnenblick b={b} id={id} /> : voll ? <Mondblick b={b} id={id} /> : (
          <>
            <rect x={-160} y={-160} width={320} height={320} fill="#050a18" />
            <Sterne />
            <Mondscheibe winkel={echterWinkel(regie.mond)} r={80} />
          </>
        )}
      </svg>
      <figcaption className="mt-2 text-xs text-slate-300 text-center">
        {text && <p>{text}</p>}
        {neu && <p className="mt-1 font-bold text-amber-300">Nie ohne Finsternisbrille in die Sonne schauen!</p>}
        {voll && <p className="mt-1">Eine Mondfinsternis darfst du mit bloßem Auge ansehen.</p>}
      </figcaption>
    </figure>
  );
}
