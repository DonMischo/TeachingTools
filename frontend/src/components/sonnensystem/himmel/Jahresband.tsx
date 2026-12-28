"use client";
/**
 * Ein Jahr mit allen Neu- und Vollmonden: nur wer dicht an der Erdbahnebene
 * liegt, kann eine Finsternis werden. Alle Uhrzeiten in deutscher Zeit, so ist
 * es auf Server und Gerät dasselbe.
 */
import { useId, useMemo, useState } from "react";
import { datumAusJd, julianischerTag } from "@/lib/sonnensystem/bahnen";
import { amOrt, finsternisse, termine, type Finsternis, type Ortsblick, type Termin } from "@/lib/sonnensystem/finsternis";
import { ERFURT, blick, mond, sonne } from "@/lib/sonnensystem/himmel";
import { useBreite } from "./Tagesdiagramm";

const ZONE = "Europe/Berlin";
const datum = (jd: number) => datumAusJd(jd).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: ZONE });
const uhr = (jd: number) => datumAusJd(jd).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: ZONE });
const jahresbeginn = (jahr: number, monat = 0) => julianischerTag(new Date(Date.UTC(jahr, monat, 1)));

const ARTEN: Record<string, string> = {
  "sonne total": "totale Sonnenfinsternis", "sonne ringfoermig": "ringförmige Sonnenfinsternis", "sonne partiell": "partielle Sonnenfinsternis",
  "mond total": "totale Mondfinsternis", "mond partiell": "partielle Mondfinsternis", "mond halbschatten": "Halbschattenfinsternis",
};
const art = (f: Finsternis) => ARTEN[`${f.was} ${f.art}`];

function sicht(f: Finsternis, b: Ortsblick): string {
  const prozent = b.anteil < 0.01 ? "weniger als 1" : String(Math.round(b.anteil * 100));
  const was = f.was === "sonne" ? `${prozent} % der Sonne bedeckt`
    : b.anteil >= 1 ? "der Mond ganz im Kernschatten" : `${prozent} % des Mondes im Kernschatten`;
  return `in Erfurt: ${was}, um ${uhr(b.jd)} Uhr, ${Math.max(0, Math.round(b.hoehe))}° hoch`;
}

function inErfurt(f: Finsternis): string {
  if (f.art === "halbschatten") return "Der Mond wird nur ein wenig blasser.";
  const b = amOrt(f, ERFURT);
  if (b) return sicht(f, b);
  const unten = blick((f.was === "sonne" ? sonne : mond)(f.jd), ERFURT, f.jd).hoehe < 0;
  const grund = unten ? `${f.was === "sonne" ? "Sonne" : "Mond"} unter dem Horizont` : "der Mondschatten zieht woanders vorbei";
  return `in Erfurt nicht zu sehen (${grund})`;
}

/** Die nächsten fünf Finsternisse, die man von Erfurt aus sieht; Jahr für Jahr, höchstens sechs. */
export function naechsteUeberErfurt(jahr: number): { f: Finsternis; b: Ortsblick }[] {
  const alle: { f: Finsternis; b: Ortsblick }[] = [];
  for (let j = jahr; j < jahr + 6 && alle.length < 5; j++)
    for (const f of finsternisse(jahresbeginn(j), jahresbeginn(j + 1))) {
      if (f.art === "halbschatten") continue;
      const b = amOrt(f, ERFURT);
      if (b && b.anteil > 0.01) alle.push({ f, b });
    }
  return alle.slice(0, 5);
}

function befund(t: Termin): string {
  if (t.finsternis) return `${art(t.finsternis)}. ${inErfurt(t.finsternis)}`;
  const grad = Math.abs(t.breite).toLocaleString("de-DE", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return `${grad}° ${t.breite > 0 ? "über" : "unter"} der Erdbahnebene: ${t.was === "neu" ? "Schatten geht vorbei" : "Mond geht am Erdschatten vorbei"}`;
}

const HOCH = 250, LINKS = 30, RAND = 12, OBEN = 14, UNTEN = 24, MAX = 5.3;

export function Jahresband() {
  const [jahr, setJahr] = useState(2027);
  const [aktiv, setAktiv] = useState<number | null>(null);
  const [ref, w] = useBreite<HTMLDivElement>();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  const { von, tage, punkte, breiten } = useMemo(() => {
    const von = jahresbeginn(jahr), tage = jahresbeginn(jahr + 1) - von;
    return {
      von, tage, punkte: termine(von, von + tage),
      breiten: Array.from({ length: tage + 1 }, (_, i) => mond(von + i).breite),
    };
  }, [jahr]);
  const naechste = useMemo(() => naechsteUeberErfurt(jahr), [jahr]);
  const gewaehlt = punkte.find(t => t.jd === aktiv);
  const karte = useMemo(() => (gewaehlt ? befund(gewaehlt) : null), [gewaehlt]);

  const x = (jd: number) => LINKS + ((jd - von) / tage) * (w - LINKS - RAND);
  const y = (b: number) => OBEN + ((MAX - b) / (2 * MAX)) * (HOCH - OBEN - UNTEN);
  const knopf = "px-3 py-1 rounded-lg bg-white/5 text-slate-200 font-black enabled:hover:bg-white/10 disabled:opacity-30";

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-black text-slate-100">Ein Jahr mit allen Neu- und Vollmonden</h3>
        <div className="flex items-center gap-2 text-sm">
          <button className={knopf} aria-label="Jahr davor" disabled={jahr <= 2026} onClick={() => setJahr(jahr - 1)}>‹</button>
          <b className="text-slate-50 tabular-nums">{jahr}</b>
          <button className={knopf} aria-label="Jahr danach" disabled={jahr >= 2035} onClick={() => setJahr(jahr + 1)}>›</button>
        </div>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-300">
        <span><i className="inline-block w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-300 mr-1" />Neumond</span>
        <span><i className="inline-block w-2.5 h-2.5 rounded-full bg-slate-100 mr-1" />Vollmond</span>
        <span><i className="inline-block w-3 h-3 rounded-full border-2 border-amber-300 mr-1 align-middle" />Finsternis</span>
        <span className="text-slate-400">Höhe: Mond über oder unter der Erdbahnebene</span>
      </p>

      <div ref={ref}>
        <svg viewBox={`0 0 ${w} ${HOCH}`} className="w-full" role="group" aria-label={`Neu- und Vollmonde ${jahr}`}>
          <defs>
            <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#38bdf8" stopOpacity={0.08} />
              <stop offset="0.5" stopColor="#38bdf8" stopOpacity={0.28} />
              <stop offset="1" stopColor="#38bdf8" stopOpacity={0.08} />
            </linearGradient>
            <radialGradient id={`g${id}`}>
              <stop offset="0.2" stopColor="#fbbf24" stopOpacity={0.8} />
              <stop offset="1" stopColor="#fbbf24" stopOpacity={0} />
            </radialGradient>
          </defs>
          <rect x={LINKS} y={y(1.5)} width={w - LINKS - RAND} height={y(-1.5) - y(1.5)} fill={`url(#b${id})`} />
          {[5, 0, -5].map(g => (
            <g key={g}>
              <line x1={LINKS} x2={w - RAND} y1={y(g)} y2={y(g)} stroke="#fff" strokeOpacity={g ? 0.08 : 0.3} />
              <text x={LINKS - 4} y={y(g) + 4} textAnchor="end" fontSize={11} fill="#94a3b8">{g > 0 ? `+${g}` : g < 0 ? `−${-g}` : g}°</text>
            </g>
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <text key={i} x={x(jahresbeginn(jahr, i) + 15)} y={HOCH - 7} textAnchor="middle" fontSize={11} fill="#94a3b8">
              {new Date(Date.UTC(jahr, i, 15)).toLocaleDateString("de-DE", { month: "short", timeZone: ZONE }).slice(0, w < 520 ? 1 : 4)}
            </text>
          ))}
          <path d={breiten.map((b, i) => `${i ? "L" : "M"}${x(von + i).toFixed(1)} ${y(b).toFixed(1)}`).join("")} fill="none" stroke="#64748b" strokeWidth={1} strokeOpacity={0.6} />
          {w >= 520 && <text x={LINKS + 4} y={y(1.5) + 12} fontSize={11} fontWeight={700} fill="#bae6fd">nah an der Erdbahnebene: hier kann es klappen</text>}
          {punkte.map(t => {
            const f = t.finsternis, stark = f && f.art !== "halbschatten";
            const name = `${t.was === "neu" ? "Neumond" : "Vollmond"} am ${datum(t.jd)}${f ? `, ${art(f)}` : ""}`;
            return (
              <g
                key={t.jd} transform={`translate(${x(t.jd)} ${y(t.breite)})`} role="button" tabIndex={0} aria-label={name}
                aria-pressed={t.jd === aktiv} className="cursor-pointer outline-none [&:focus-visible>.ziel]:stroke-sky-300"
                onClick={() => setAktiv(t.jd)} onFocus={() => setAktiv(t.jd)} onPointerEnter={() => setAktiv(t.jd)}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAktiv(t.jd); } }}
              >
                {stark && <circle r={17} fill={`url(#g${id})`} />}
                {f && <circle r={9} fill="none" stroke={stark ? "#fcd34d" : "#94a3b8"} strokeWidth={1.5} strokeDasharray={stark ? undefined : "3 3"} />}
                <circle r={t.jd === aktiv ? 6.5 : 5} fill={t.was === "neu" ? "#0f172a" : "#f1f5f9"} stroke={t.was === "neu" ? "#cbd5e1" : "#020617"} strokeWidth={1.5} />
                {stark && <text y={-13} textAnchor="middle" fontSize={11} fill="#fcd34d">{f.was === "sonne" ? "☀" : "☾"}</text>}
                <circle className="ziel" r={12} fill="transparent" strokeWidth={2} />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="rounded-xl bg-white/5 px-3 py-2 text-sm text-slate-200 min-h-16" aria-live="polite">
        {gewaehlt ? (
          <>
            <b className="text-slate-50">{gewaehlt.was === "neu" ? "Neumond" : "Vollmond"} am {datum(gewaehlt.jd)}, {uhr(gewaehlt.jd)} Uhr</b>
            <p>{karte}</p>
          </>
        ) : <p className="text-slate-400">Tippe auf einen Punkt.</p>}
      </div>
      <p className="mt-2 text-xs text-slate-300">
        Nur wenn Neu- oder Vollmond in das helle Band fällt, trifft ein Schatten. Das passiert etwa alle sechs Monate.
      </p>

      <h4 className="mt-3 text-sm font-black text-slate-100">Die nächsten Finsternisse über Erfurt</h4>
      <ul className="mt-1 space-y-1">
        {naechste.map(({ f, b }) => (
          <li key={f.jd} className="rounded-lg bg-white/5 px-3 py-1.5 text-xs text-slate-300">
            <b className="text-slate-100">{datum(f.jd)}: {art(f)}</b> <span className="block">{sicht(f, b)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
