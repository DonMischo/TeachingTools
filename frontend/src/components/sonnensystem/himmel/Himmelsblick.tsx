"use client";
/** »Wann und wo steht der Mond am Himmel?«: Blick über den Horizont eines Ortes. */
import { useMemo, useState, useSyncExternalStore } from "react";
import { datumAusJd, julianischerTag } from "@/lib/sonnensystem/bahnen";
import {
  blick, himmelsrichtung, kurz, mond, phasenwinkel, sonne, tageslauf,
  type Himmelsort, type Ort,
} from "@/lib/sonnensystem/himmel";
import { Schalter } from "../Bedienung";
import { Mondscheibe } from "./Mondbild";
import { Kasten, Messwert, Regler } from "./Teile";

/** Zeichenfläche: 270° Himmelsrichtung nebeneinander, Horizont bei HORIZ, 80° Höhe darüber. */
const B = 720, H = 360, HORIZ = 318;
const py = (hoehe: number) => Math.max(14, HORIZ - (hoehe / 80) * 298);
const STERNE = Array.from({ length: 70 }, (_, i) => ({ x: (i * 397 + 53) % B, y: (i * 211 + i * i * 7) % 270, r: i % 9 ? 0.8 : 1.6 }));

const nichts = () => () => {};
const uhr = (jd: number) => datumAusJd(jd).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
const zeit = (jd: number | null) => (jd === null ? "heute nicht" : `${uhr(jd)} Uhr`);

function faeuste(hoehe: number) {
  const n = Math.round(hoehe / 10);
  return n ? `≈ ${n} ${n === 1 ? "Faust" : "Fäuste"}` : "knapp über dem Horizont";
}

/** Häuser, Kirche und Bäume; nachts leuchten die Fenster. */
function Landschaft({ nacht }: { nacht: boolean }) {
  const dunkel = nacht ? "#05080f" : "#1f3b2c";
  const haus = nacht ? "#0b101c" : "#394150";
  const fenster = nacht ? "#fcd34d" : "#a5c4e0";
  return (
    <g>
      <path d={`M0 ${HORIZ - 8}Q90 ${HORIZ - 30} 190 ${HORIZ - 6}T420 ${HORIZ - 10}T610 ${HORIZ - 22}T${B} ${HORIZ - 6}V${H}H0Z`} fill={nacht ? "#0a1120" : "#35614a"} />
      <path d={`M0 ${HORIZ}Q180 ${HORIZ - 5} 360 ${HORIZ}T${B} ${HORIZ}V${H}H0Z`} fill={dunkel} />
      {[[34, 1], [52, 0.75], [70, 0.9], [238, 0.8], [452, 1.1], [470, 0.8], [668, 1], [690, 0.7]].map(([x, s]) => (
        <path key={x} d={`M${x} ${HORIZ - 34 * s}l${9 * s} ${18 * s}h${-5 * s}l${8 * s} ${18 * s}h${-24 * s}l${8 * s} ${-18 * s}h${-5 * s}Z`} fill={dunkel} />
      ))}
      <g fill={haus}><circle cx={150} cy={HORIZ - 14} r={13} /><rect x={148} y={HORIZ - 8} width={4} height={10} /></g>
      {[[262, 34, 18], [300, 28, 24], [380, 40, 20], [538, 30, 22], [574, 36, 16], [112, 24, 15]].map(([x, b, h]) => (
        <g key={x}>
          <path d={`M${x - 3} ${HORIZ - h}L${x + b / 2} ${HORIZ - h - 13}L${x + b + 3} ${HORIZ - h}Z`} fill={nacht ? "#141a2a" : "#8a4232"} />
          <rect x={x} y={HORIZ - h} width={b} height={h + 3} fill={haus} />
          <rect x={x + 5} y={HORIZ - h + 5} width={5} height={6} fill={fenster} />
          <rect x={x + b - 10} y={HORIZ - h + 5} width={5} height={6} fill={fenster} opacity={nacht && x % 4 ? 0.25 : 1} />
        </g>
      ))}
      <g fill={haus}>
        <rect x={336} y={HORIZ - 52} width={20} height={55} />
        <path d={`M334 ${HORIZ - 52}L346 ${HORIZ - 84}L358 ${HORIZ - 52}Z`} />
        <rect x={354} y={HORIZ - 26} width={24} height={29} />
      </g>
      <circle cx={346} cy={HORIZ - 40} r={4} fill={fenster} />
      <path d={`M346 ${HORIZ - 84}v-9m-4 4h8`} stroke={haus} strokeWidth={2} />
    </g>
  );
}

export function Himmelsblick({ jd, onJd, ort }: { jd: number; onJd: (jd: number) => void; ort: Ort }) {
  const [spuren, setSpuren] = useState(true);
  // Ortszeit kennt erst der Browser; der Server hätte seine eigene Zeitzone.
  const da = useSyncExternalStore(nichts, () => true, () => false);
  const d = datumAusJd(jd);
  const mitternacht = julianischerTag(new Date(d.getFullYear(), d.getMonth(), d.getDate()));

  // Nach Süden steht Osten links, nach Norden Westen; dieselbe Formel passt für beide.
  const sued = ort.breite >= 0, mitte = sued ? 180 : 0;
  const ortImBild = (was: (jd: number) => Himmelsort, t: number) => {
    const b = blick(was(t), ort, t), ab = kurz(b.azimut - mitte);
    return { ...b, x: ((ab + 135) / 270) * B, y: py(b.hoehe), sichtbar: b.hoehe > 0 && Math.abs(ab) <= 135 };
  };

  const tag = useMemo(() => {
    const spur = (was: (jd: number) => Himmelsort) => {
      let pfad = "", stift = false;
      for (let i = 0; i <= 96; i++) {
        const t = mitternacht + i / 96, b = blick(was(t), ort, t), ab = kurz(b.azimut - (ort.breite >= 0 ? 180 : 0));
        if (b.hoehe < 0 || Math.abs(ab) > 135) { stift = false; continue; }
        pfad += `${stift ? "L" : "M"}${(((ab + 135) / 270) * B).toFixed(1)} ${py(b.hoehe).toFixed(1)}`;
        stift = true;
      }
      return pfad;
    };
    return { sonne: spur(sonne), mond: spur(mond), mondlauf: tageslauf(mond, ort, mitternacht), sonnenlauf: tageslauf(sonne, ort, mitternacht) };
  }, [mitternacht, ort]);

  const s = ortImBild(sonne, jd), m = ortImBild(mond, jd);
  const winkel = phasenwinkel(jd);
  const drehung = sued ? 0 : 180;
  const nacht = s.hoehe < -6;
  const [oben, unten] = s.hoehe > 6 ? ["#2563a8", "#b9dcf7"] : s.hoehe > -6 ? ["#1e2a5e", "#f59e4b"] : s.hoehe > -12 ? ["#0b1030", "#4a2f5e"] : ["#02040c", "#111a35"];
  const sterne = Math.min(1, Math.max(0, (-s.hoehe - 4) / 10));
  const marken = sued
    ? ["Osten", "Südosten", "Süden", "Südwesten", "Westen"]
    : ["Westen", "Nordwesten", "Norden", "Nordosten", "Osten"];
  const stunde = Math.min(23.75, Math.round((jd - mitternacht) * 96) / 4);

  return (
    <Kasten titel="Wann und wo steht der Mond am Himmel?">
      {/* Nicht höher als der halbe Schirm, sonst stehen die Regler unter dem Rand. */}
      <div className="w-full max-w-[max(30rem,100dvh)] mx-auto">
        <svg viewBox={`0 0 ${B} ${H}`} className="block w-full rounded-xl" role="img" aria-label={`Horizont in ${ort.name}, Blick nach ${sued ? "Süden" : "Norden"}`}>
          <defs>
            <linearGradient id="blick-himmel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={oben} />
              <stop offset="0.6" stopColor={s.hoehe > -6 && s.hoehe <= 6 ? "#6d4a8c" : oben} />
              <stop offset="0.9" stopColor={unten} />
            </linearGradient>
            <radialGradient id="blick-schein">
              <stop offset="0" stopColor="#fff7c2" stopOpacity={0.9} /><stop offset="1" stopColor="#fbbf24" stopOpacity={0} />
            </radialGradient>
          </defs>
          <rect width={B} height={H} fill="url(#blick-himmel)" />
          {STERNE.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.r} fill="#fff" opacity={sterne * 0.8} />)}
          {[20, 40, 60].map(h => (
            <g key={h} opacity={0.45}>
              <path d={`M0 ${py(h)}H${B}`} stroke="#fff" strokeWidth={0.6} strokeDasharray="2 8" />
              <text x={6} y={py(h) - 4} fontSize={14} fill="#fff">{h}°</text>
            </g>
          ))}
          {da && (
            <g fill="none" strokeWidth={2} strokeDasharray="6 7">
              <path d={tag.sonne} stroke="#fbbf24" opacity={0.8} />
              <path d={tag.mond} stroke="#e2e8f0" opacity={0.65} />
            </g>
          )}
          {s.sichtbar && (
            <g transform={`translate(${s.x} ${s.y})`}>
              <circle r={46} fill="url(#blick-schein)" />
              <circle r={15} fill="#fde047" />
            </g>
          )}
          {spuren && [3, 2, 1].map(n => {
            const g = ortImBild(mond, jd - n);
            return g.sichtbar && (
              <g key={n} transform={`translate(${g.x} ${g.y})`}>
                <g opacity={0.65 - n * 0.12}><Mondscheibe winkel={phasenwinkel(jd - n)} r={11} mitFoto={false} drehung={drehung} nacht={0.7} /></g>
                <text y={n % 2 ? 26 : -18} textAnchor="middle" fontSize={13} fontWeight={700} fill="#fff" stroke="#0f172a" strokeWidth={3} paintOrder="stroke">
                  {n === 1 ? "gestern" : `vor ${n} Tagen`}
                </text>
              </g>
            );
          })}
          {m.sichtbar && (
            <g transform={`translate(${m.x} ${m.y})`}>
              <circle r={30} fill="#e2e8f0" opacity={0.1} />
              <Mondscheibe winkel={winkel} r={20} drehung={drehung} nacht={s.hoehe > 0 ? 0.75 : 0.93} />
            </g>
          )}
          <Landschaft nacht={nacht} />
        </svg>
        {/* Die Richtungen als HTML, damit sie auch auf dem Handy lesbar bleiben. */}
        <div className="relative h-5 text-xs font-bold text-slate-200">
          {marken.map((name, i) => (
            <span key={name} className={`absolute -translate-x-1/2 ${i % 2 ? "hidden sm:inline" : ""}`} style={{ left: `${((i + 1) / 6) * 100}%` }}>{name}</span>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-slate-400">
        Sonne und Mond sind vergrößert gezeichnet. Gestrichelt: ihr Weg an diesem Tag (gelb Sonne, grau Mond).
      </p>

      <div className="mt-2 flex flex-wrap items-end gap-2">
        <div className="flex-[1_1_14rem] min-w-0">
          <Regler
            name="Uhrzeit" kennung="uhrzeit" wert={stunde} min={0} max={23.75} schritt={0.25}
            anzeige={da ? `${uhr(jd)} Uhr, ${d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" })}` : ""}
            onWert={h => onJd(mitternacht + h / 24)}
          />
        </div>
        {([[-1, "− 1 Tag"], [1, "+ 1 Tag"]] as const).map(([n, name]) => (
          <button key={n} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 text-slate-100 hover:bg-white/20" onClick={() => onJd(jd + n)}>{name}</button>
        ))}
        <Schalter an={spuren} onClick={() => setSpuren(v => !v)}>Letzte Tage zeigen</Schalter>
      </div>

      <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
        <Messwert
          name="Mond jetzt"
          wert={m.hoehe > 0 ? `${himmelsrichtung(m.azimut)}, ${Math.round(m.hoehe)}° hoch` : "unter dem Horizont"}
          zusatz={m.hoehe <= 0 ? undefined : m.sichtbar ? faeuste(m.hoehe) : `${faeuste(m.hoehe)}, hinter dir`}
        />
        {da && (
          <>
            <Messwert name="Mondaufgang" wert={zeit(tag.mondlauf.auf)} />
            <Messwert name="Monduntergang" wert={zeit(tag.mondlauf.unter)} />
            <Messwert name="Sonnenaufgang" wert={zeit(tag.sonnenlauf.auf)} />
            <Messwert name="Sonnenuntergang" wert={zeit(tag.sonnenlauf.unter)} />
          </>
        )}
      </div>
      <p className="mt-2 text-sm text-slate-300">
        <b className="text-slate-100">So kommt es:</b> Die Erde dreht sich je Stunde um 15°, darum wandert alles von Osten nach Westen.
        Der Mond selbst läuft je Tag rund 13° nach Osten weiter. Darum geht er jeden Tag etwa 50 Minuten später auf.
      </p>
    </Kasten>
  );
}
