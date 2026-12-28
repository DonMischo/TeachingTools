"use client";
/** »Mond oder Erde?«: derselbe Sprung und derselbe Fall an beiden Orten, im selben Maßstab. */
import { useEffect, useState } from "react";
import { G_ERDE, G_MOND, VERGLEICH, fallzeit, gewichtskraft, sprung } from "@/lib/sonnensystem/mondkunde";
import { Kasten, Messwert, Regler } from "./Teile";

/** Pixel je Meter und Bodenlinie, für beide Szenen gleich. */
const M = 55, BODEN = 275;
const ABSPRUNG = 0.4, FALLHOEHE = 1.6, FEDER_ERDE = 3;

const zahl = (w: number, stellen = 1) => w.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

/** Sekunden seit dem letzten Start, null vor dem ersten; läuft nur bis `ende`. */
function useLauf(ende: number): [number | null, () => void] {
  const [nr, setNr] = useState(0);
  const [t, setT] = useState<number | null>(null);
  useEffect(() => {
    if (!nr) return;
    let bild = 0, start: number | null = null;
    const schritt = (jetzt: number) => {
      start ??= jetzt;
      const s = (jetzt - start) / 1000;
      setT(Math.min(s, ende));
      if (s < ende) bild = requestAnimationFrame(schritt);
    };
    bild = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(bild);
  }, [nr, ende]);
  return [t, () => { setT(0); setNr(n => n + 1); }];
}

function Figur({ anzug }: { anzug: boolean }) {
  const haut = "#f2c197", stoff = anzug ? "#e5e9f0" : "#e4572e", hose = anzug ? "#cbd5e1" : "#2f4b7c";
  return (
    <g strokeLinecap="round">
      <path d="M-7 -30L-9 -3M7 -30L9 -3" stroke={hose} strokeWidth={anzug ? 11 : 8} />
      <path d="M-10 -2h-5M10 -2h5" stroke={anzug ? "#64748b" : "#1f2937"} strokeWidth={6} />
      {anzug && <rect x={-17} y={-63} width={10} height={28} rx={4} fill="#94a3b8" />}
      <rect x={-11} y={-62} width={22} height={35} rx={9} fill={stoff} />
      <path d="M-10 -55L-19 -40M10 -55L19 -40" stroke={stoff} strokeWidth={anzug ? 9 : 6} />
      {anzug ? (
        <>
          <circle cy={-74} r={15} fill="#e5e9f0" />
          <ellipse cx={2} cy={-74} rx={10} ry={9} fill="#f59e0b" />
          <path d="M-4 -78q4 -5 10 -3" fill="none" stroke="#fef3c7" strokeWidth={2.5} />
          <rect x={-5} y={-52} width={10} height={8} rx={2} fill="#38bdf8" />
        </>
      ) : (
        <>
          <circle cy={-73} r={11} fill={haut} />
          <path d="M-11 -75q1 -13 13 -11q9 2 9 12q-9 -2 -13 -7q-3 5 -9 6z" fill="#5b3a29" />
          <circle cx={-3} cy={-72} r={1.3} fill="#1f2937" /><circle cx={5} cy={-72} r={1.3} fill="#1f2937" />
          <path d="M-2 -67q3 3 7 0" fill="none" stroke="#1f2937" strokeWidth={1.2} />
        </>
      )}
    </g>
  );
}

const STERNE = [[18, 22], [52, 68], [83, 31], [121, 92], [147, 18], [188, 55], [214, 110], [231, 26], [287, 140], [33, 130], [164, 134], [303, 84]];

function Szene({ mond, sprungT, fallT }: { mond: boolean; sprungT: number | null; fallT: number | null }) {
  const g = mond ? G_MOND : G_ERDE;
  const s = sprung(ABSPRUNG, g);
  // Wurfparabel: höchster Punkt in der Mitte der Flugzeit.
  const u = sprungT === null ? 0 : Math.min(1, sprungT / s.dauer);
  const hoch = 4 * s.hoehe * u * (1 - u);
  const t = fallT ?? 0;
  const hammer = FALLHOEHE * Math.max(0, 1 - (t / fallzeit(FALLHOEHE, g)) ** 2);
  // Auf der Erde bremst die Luft die Feder: sie pendelt langsam herab.
  const anteil = Math.min(1, t / FEDER_ERDE);
  const feder = mond ? hammer : FALLHOEHE * (1 - anteil);
  const schwung = mond || anteil === 0 || anteil === 1 ? 0 : Math.sin(t * 5) * 14;
  const id = mond ? "mond" : "erde";
  return (
    <figure className="min-w-0">
      <svg viewBox="0 0 320 320" className="w-full rounded-xl" role="img" aria-label={mond ? "Szene auf dem Mond" : "Szene auf der Erde"}>
        <defs>
          <linearGradient id={`vg-himmel-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={mond ? "#000104" : "#3b82c4"} />
            <stop offset="1" stopColor={mond ? "#0b1020" : "#cfeaff"} />
          </linearGradient>
          <linearGradient id={`vg-boden-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={mond ? "#b4b4ae" : "#6cbf4b"} />
            <stop offset="1" stopColor={mond ? "#4b4c50" : "#2f6b2c"} />
          </linearGradient>
          <radialGradient id="vg-erdball" cx="0.35" cy="0.35" r="0.8">
            <stop offset="0" stopColor="#9bd2ff" /><stop offset="0.6" stopColor="#2f78d0" /><stop offset="1" stopColor="#10305f" />
          </radialGradient>
        </defs>
        <rect width="320" height="320" fill={`url(#vg-himmel-${id})`} />
        {mond ? (
          <>
            {STERNE.map(([x, y]) => <circle key={x} cx={x} cy={y} r={x % 3 ? 0.9 : 1.5} fill="#fff" opacity={0.8} />)}
            <circle cx={264} cy={52} r={25} fill="#60a5fa" opacity={0.18} />
            <circle cx={264} cy={52} r={18} fill="url(#vg-erdball)" />
            <path d="M254 45q8 -5 13 1t-4 9q-9 3 -9 -10M268 60q6 -3 9 0" fill="#4ca066" opacity={0.85} />
            <path d="M0 262Q60 232 120 258T240 250T320 256V320H0Z" fill="#6b6d72" />
          </>
        ) : (
          <>
            <circle cx={272} cy={46} r={30} fill="#fde68a" opacity={0.35} /><circle cx={272} cy={46} r={17} fill="#fde047" />
            <path d="M40 62q4 -22 28 -16q12 -20 34 -3q24 -2 22 19z" fill="#fff" opacity={0.92} />
            <path d="M0 260Q70 225 150 255T320 240V320H0Z" fill="#7fb069" />
          </>
        )}
        <path d={`M0 ${BODEN}Q90 ${BODEN - 6} 170 ${BODEN}T320 ${BODEN - 3}V320H0Z`} fill={`url(#vg-boden-${id})`} />
        {mond ? (
          [[40, 298, 24], [178, 306, 33], [278, 293, 17], [112, 313, 13]].map(([x, y, r]) => (
            <g key={x}>
              <ellipse cx={x} cy={y} rx={r} ry={r / 3.4} fill="#55565b" />
              <path d={`M${x - r} ${y}q${r} ${r / 2} ${2 * r} 0`} fill="none" stroke="#d6d6d0" strokeWidth={1.5} opacity={0.7} />
            </g>
          ))
        ) : (
          <g>
            <path d={`M292 ${BODEN}v-48`} stroke="#6b4226" strokeWidth={9} strokeLinecap="round" />
            <circle cx={292} cy={208} r={26} fill="#2f8f3e" /><circle cx={275} cy={222} r={17} fill="#3aa34a" /><circle cx={305} cy={224} r={16} fill="#27793a" />
          </g>
        )}

        {/* Maßstab */}
        <g stroke={mond ? "#e2e8f0" : "#0f172a"} fill={mond ? "#e2e8f0" : "#0f172a"} strokeWidth={1.5} fontSize={13}>
          <path d={`M26 ${BODEN}V${BODEN - 3 * M}`} />
          {[0, 1, 2, 3].map(m => (
            <g key={m}><path d={`M21 ${BODEN - m * M}h10`} /><text x={33} y={BODEN - m * M + 4} stroke="none">{m} m</text></g>
          ))}
        </g>

        <ellipse cx={108} cy={BODEN + 2} rx={22 - hoch * 6} ry={4} fill="#000" opacity={0.3} />
        <g transform={`translate(108 ${BODEN - hoch * M})`}><Figur anzug={mond} /></g>

        {/* Hammer und Feder */}
        <g transform={`translate(200 ${BODEN - hammer * M - 8})`}>
          <path d="M0 8V-12" stroke="#a16207" strokeWidth={5} strokeLinecap="round" />
          <rect x={-10} y={-18} width={20} height={9} rx={2} fill="#64748b" stroke="#e2e8f0" strokeWidth={1} />
        </g>
        <g transform={`translate(${238 + schwung} ${BODEN - feder * M - 8}) rotate(${schwung * 2 + 25})`}>
          <path d="M0 -15Q9 -5 4 8L0 9Q-8 -3 0 -15Z" fill="#f8fafc" stroke="#94a3b8" />
          <path d="M0 -12L1 15" stroke="#64748b" strokeWidth={1.2} />
        </g>
      </svg>
      <figcaption className="mt-1 text-center">
        <b className="text-sm text-slate-100">{mond ? "Mond" : "Erde"}</b>
        {sprungT !== null && sprungT >= s.dauer && (
          <span className="block text-xs text-amber-300 tabular-nums">{zahl(s.hoehe, 2)} m hoch, {zahl(s.dauer)} s in der Luft</span>
        )}
      </figcaption>
    </figure>
  );
}

export function Vergleich() {
  const [sprungT, springe] = useLauf(sprung(ABSPRUNG, G_MOND).dauer);
  const [fallT, lassFallen] = useLauf(FEDER_ERDE);
  const [kg, setKg] = useState(55);
  const knopf = "px-3 py-2 rounded-lg text-sm font-black bg-sky-400 text-slate-950 hover:bg-sky-300";
  return (
    <div className="flex flex-col gap-3">
      <Kasten titel="Mond oder Erde?">
        <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 w-full max-w-[max(30rem,100dvh)] mx-auto">
          <Szene mond={false} sprungT={sprungT} fallT={fallT} />
          <Szene mond sprungT={sprungT} fallT={fallT} />
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <button className={knopf} onClick={springe}>🦘 Springen</button>
          <button className={knopf} onClick={lassFallen}>🔨🪶 Hammer und Feder fallen lassen</button>
        </div>
        <p className="mt-2 text-sm text-slate-300">
          Beide springen mit derselben Kraft. Mit Raumanzug (rund 80 kg) springt man in echt nicht so hoch.
        </p>
        <p className="mt-1 text-sm text-slate-300">
          Ohne Luft fallen Hammer und Feder gleich schnell. Apollo 15, 1971: David Scott hat genau das auf dem Mond vorgeführt.
        </p>
      </Kasten>

      <Kasten titel="Wie schwer bist du dort?">
        <Regler name="Deine Masse" kennung="masse" wert={kg} min={20} max={120} anzeige={`${kg} kg`} onWert={setKg} />
        <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
          <Messwert name="Gewichtskraft Erde" wert={`${zahl(gewichtskraft(kg, G_ERDE), 0)} N`} />
          <Messwert name="Gewichtskraft Mond" wert={`${zahl(gewichtskraft(kg, G_MOND), 0)} N`} />
        </div>
        <p className="mt-2 text-sm text-slate-300">
          Eine Waage würde auf dem Mond {zahl((kg * G_MOND) / G_ERDE, 0)} kg anzeigen. Deine Masse bleibt trotzdem {kg} kg.
        </p>
      </Kasten>

      <Kasten titel="Im Vergleich">
        <ul className="flex flex-col gap-2">
          {VERGLEICH.map(v => (
            <li key={v.id} className="rounded-xl bg-white/5 p-2">
              <b className="text-sm text-slate-100">{v.icon} {v.name}</b>
              <dl className="mt-1 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 text-sm">
                <div><dt className="text-[10px] font-bold uppercase text-slate-400">Erde</dt><dd className="text-sky-300 font-bold break-words">{v.erde}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase text-slate-400">Mond</dt><dd className="text-amber-300 font-bold break-words">{v.mond}</dd></div>
              </dl>
              <p className="mt-1 text-xs text-slate-300">{v.text}</p>
            </li>
          ))}
        </ul>
      </Kasten>
    </div>
  );
}
