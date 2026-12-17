"use client";
/** Der PC auf dem Tisch: Tastatur, Maus, offener Rechner, Monitor und Lautsprecher, dazwischen laufen die Signale. */
import { useCallback, useEffect, useRef, useState } from "react";
import { PC } from "@/lib/pcbau/geraete/pc";
import {
  ALLE_STATIONEN, GRUPPEN, START, STATIONEN, bildDa, schalter, tue, umstecken, type Aktion, type Ergebnis, type Stand, type StationId,
} from "@/lib/pcbau/evas";
import { piepen } from "./Teile";
import { Zeichnung } from "./zeichnungen";

const SCHRITT_MS = 430;
const PC_X = 372, PC_Y = 40, PC_S = .72;

/** Rechtecke auf der Bühne (1240 × 490). Teile im Gehäuse kommen aus den Gerätedaten. */
const AUSSEN: Partial<Record<StationId, { x: number; y: number; w: number; h: number }>> = {
  tastatur: { x: 14, y: 150, w: 342, h: 118 },
  maus: { x: 150, y: 350, w: 56, h: 84 },
  monitor: { x: 972, y: 60, w: 254, h: 184 },
  lautsprecher: { x: 1052, y: 330, w: 92, h: 112 },
};
const rechteck = (id: StationId) => {
  const a = AUSSEN[id];
  if (a) return a;
  const r = PC.teile.find(t => t.id === id)!.rect;
  return { x: PC_X + r.x * PC_S, y: PC_Y + r.y * PC_S, w: r.w * PC_S, h: r.h * PC_S };
};
const mitte = (id: StationId) => { const r = rechteck(id); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; };
/** Mitte der Namensschilder, so gelegt, dass sich im Gehäuse nichts überdeckt. */
const SCHILD: Record<StationId, { x: number; y: number }> = {
  tastatur: { x: 185, y: 130 }, maus: { x: 178, y: 456 },
  cpu: { x: 470, y: 78 }, ram: { x: 690, y: 78 }, m2: { x: 520, y: 208 }, gpu: { x: 575, y: 318 },
  monitor: { x: 1099, y: 40 }, lautsprecher: { x: 1098, y: 464 },
};

type Puls = { nr: number; weg: StationId[]; i: number; zeichen: string; ende: boolean };

/** Zustand der Szene samt laufenden Signalen. */
export function useSzene(start: Stand = START) {
  const [stand, setStand] = useState(start);
  const [sicht, setSicht] = useState("");
  const [pulse, setPulse] = useState<Puls[]>([]);
  const aktuell = useRef(stand);
  const nr = useRef(0);

  const setze = useCallback((s: Stand) => { aktuell.current = s; setStand(s); }, []);
  const zurueck = useCallback((s: Stand) => { setze(s); setSicht(s.text); setPulse([]); }, [setze]);

  const laeuft = pulse.length > 0;
  useEffect(() => {
    if (!laeuft) return;
    const t = setInterval(() => setPulse(ps => ps.filter(p => !p.ende)
      .map(p => (p.i + 1 < p.weg.length ? { ...p, i: p.i + 1 } : { ...p, ende: true }))), SCHRITT_MS);
    return () => clearInterval(t);
  }, [laeuft]);

  // Erst wenn das Signal am Monitor ankommt, ändert sich das Bild; der Ton kommt am Lautsprecher.
  useEffect(() => {
    for (const p of pulse) {
      if (p.ende) continue;
      const hier = p.weg[p.i];
      if (hier === "monitor") setSicht(aktuell.current.text);
      if (hier === "lautsprecher") piepen("K");
    }
  }, [pulse]);

  const mach = (a: Aktion): Ergebnis => {
    const r = tue(aktuell.current, a);
    setze(r.stand);
    const zeichen = a.art === "taste" ? a.zeichen : a.art === "ton" ? "♪" : a.art === "speichern" ? "💾" : "📂";
    if (r.weg.length) setPulse(ps => [...ps.slice(-5), { nr: ++nr.current, weg: r.weg, i: 0, zeichen, ende: false }]);
    return r;
  };
  const knopf = () => {
    const s = schalter(aktuell.current);
    zurueck(s);
    if (s.lage === "piept") piepen("L L L");
    return s;
  };
  const stecke = (id: StationId) => { const s = umstecken(aktuell.current, id); zurueck(s); return s; };
  return { stand, sicht, pulse, mach, knopf, stecke, zurueck };
}
export type Szene = ReturnType<typeof useSzene>;

const REIHEN = ["QWERTZUIOP", "ASDFGHJKL", "YXCVBNM"];
// Die HDD ist im PC nur Zubehör; hier speichert die SSD.
const PC_TEILE = PC.teile.filter(t => t.id !== "hdd");
const KABEL: [StationId, string][] = [
  ["tastatur", "M185 268 C 230 330, 330 250, 400 190"], ["maus", "M178 350 C 200 300, 330 290, 400 200"],
  ["monitor", "M1099 244 C 1080 300, 960 300, 900 270"], ["lautsprecher", "M1052 386 C 990 380, 950 330, 900 280"],
];

export function EvasSzene({ szene, geheim, onTaste, onStation, stationText }: {
  szene: Szene;
  /** »Was ist kaputt?«: weder Signale noch das defekte Teil zeigen. */
  geheim?: boolean;
  onTaste: (zeichen: string) => void;
  onStation: (id: StationId) => void;
  stationText: (id: StationId) => string;
}) {
  const { stand, sicht, pulse } = szene;
  const fort = (id: StationId) => !geheim && stand.fehlt.includes(id);
  const an = stand.lage !== "aus";
  const bild = bildDa(stand);
  const aktiv = new Set(geheim ? [] : pulse.filter(p => !p.ende).map(p => p.weg[p.i]));
  const mon = AUSSEN.monitor!, tast = AUSSEN.tastatur!, laut = AUSSEN.lautsprecher!;

  return (
    // Auf dem Handy seitlich schieben statt schrumpfen: sonst trifft niemand die Tasten.
    <div className="overflow-x-auto rounded-2xl">
    <svg viewBox="0 0 1240 490" className="w-full min-w-[44rem] h-auto rounded-2xl select-none" style={{ background: "#141a24" }} role="group"
      aria-label="Schreibtisch mit Tastatur, Maus, geöffnetem PC, Monitor und Lautsprecher" data-evas-szene>
      {KABEL.map(([id, d]) => (
        <path key={id} d={d} stroke="#475569" strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={fort(id) ? "4 12" : undefined} opacity={fort(id) ? .5 : 1} />
      ))}

      <g transform={`translate(${PC_X} ${PC_Y}) scale(${PC_S})`}>
        {PC_TEILE.map(t => fort(t.id as StationId) ? null : (
          <g key={t.id} transform={`translate(${t.rect.x} ${t.rect.y})`} opacity={t.id === "kuehler" ? .28 : 1}>
            <Zeichnung name={t.zeichnung} w={t.rect.w} h={t.rect.h} an={an} />
          </g>
        ))}
      </g>

      {!fort("tastatur") && (
        <g>
          <rect x={tast.x} y={tast.y} width={tast.w} height={tast.h} rx={12} fill="#e2e8f0" stroke="#94a3b8" />
        </g>
      )}
      {!fort("maus") && (
        <g>
          <rect x={150} y={350} width={56} height={84} rx={28} fill="#e2e8f0" stroke="#94a3b8" />
          <path d="M178 350 V388 M150 388 H206" stroke="#94a3b8" /><rect x={174} y={360} width={8} height={18} rx={4} fill="#64748b" />
        </g>
      )}
      {!fort("monitor") && (
        <g>
          <g transform={`translate(${mon.x} ${mon.y})`}><Zeichnung name="pi-monitor" w={mon.w} h={mon.h} /></g>
          {bild && <rect x={mon.x + 8} y={mon.y + 8} width={mon.w - 16} height={mon.h - 30} fill="#0f2a4a" />}
          {bild && stand.lage === "kein-system" && (
            <text x={mon.x + 20} y={mon.y + 50} fontSize={13} fill="#e5e7eb" fontFamily="monospace">
              <tspan x={mon.x + 20}>Kein Betriebssystem</tspan><tspan x={mon.x + 20} dy={18}>gefunden.</tspan>
            </text>
          )}
          {bild && stand.lage === "an" && (
            <>
              <text x={mon.x + 22} y={mon.y + 84} fontSize={25} fontWeight={800} fill="#f8fafc" fontFamily="monospace" data-bild>{sicht}<tspan className="animate-pulse">▌</tspan></text>
              {stand.datei !== null && <text x={mon.x + 22} y={mon.y + 134} fontSize={13} fill="#c4b5fd">📄 text.txt</text>}
            </>
          )}
        </g>
      )}
      {!fort("lautsprecher") && (
        <g>
          <rect x={laut.x} y={laut.y} width={laut.w} height={laut.h} rx={10} fill="#1f2937" stroke="#4b5563" />
          <circle cx={1098} cy={400} r={27} fill="#0b0f16" stroke="#6b7280" strokeWidth={4} /><circle cx={1098} cy={353} r={11} fill="#0b0f16" stroke="#6b7280" strokeWidth={3} />
        </g>
      )}

      {ALLE_STATIONEN.map(id => {
        const r = rechteck(id), g = GRUPPEN[STATIONEN[id].gruppe], s = SCHILD[id], weg = fort(id), da = aktiv.has(id);
        const name = STATIONEN[id].name;
        const breite = name.length * 7.4 + 40;
        return (
          <g key={id} role="button" tabIndex={0} aria-label={stationText(id)} data-station={id} className="cursor-pointer"
            onClick={() => onStation(id)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onStation(id); } }}>
            <title>{stationText(id)}</title>
            {(weg || da) && <rect x={r.x - 5} y={r.y - 5} width={r.w + 10} height={r.h + 10} rx={10} pointerEvents="none"
              fill={da ? g.farbe : "none"} fillOpacity={.18} stroke={da ? g.farbe : "#f87171"} strokeWidth={da ? 4 : 2.5} strokeDasharray={weg ? "8 7" : undefined} />}
            <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="transparent" />
            <rect x={s.x - breite / 2} y={s.y - 13} width={breite} height={26} rx={13} fill={weg ? "#450a0a" : "#0f172a"} fillOpacity={.93} stroke={weg ? "#f87171" : g.farbe} strokeWidth={2} />
            <circle cx={s.x - breite / 2 + 14} cy={s.y} r={9} fill={g.farbe} />
            <text x={s.x - breite / 2 + 14} y={s.y + 4.5} textAnchor="middle" fontSize={12} fontWeight={900} fill="#0f172a">{STATIONEN[id].gruppe}</text>
            <text x={s.x + 11} y={s.y + 4.5} textAnchor="middle" fontSize={12.5} fontWeight={700} fill="#f8fafc">{name}</text>
          </g>
        );
      })}

      {/* Die Tasten liegen über der Tastatur-Fläche: Sie tippen, der Rand und das Schild wählen die Tastatur. */}
      {!fort("tastatur") && REIHEN.map((reihe, j) => [...reihe].map((z, i) => (
        <g key={z} role="button" aria-label={`Taste ${z}`} className="cursor-pointer" onClick={() => onTaste(z)}>
          <rect x={26 + j * 12 + i * 32} y={160 + j * 34} width={28} height={29} rx={5} fill="#fff" stroke="#94a3b8" className="hover:fill-sky-100" />
          <text x={40 + j * 12 + i * 32} y={180 + j * 34} textAnchor="middle" fontSize={14} fontWeight={800} fill="#1e293b" pointerEvents="none">{z}</text>
        </g>
      )))}

      {!geheim && pulse.map(p => {
        const hier = p.weg[p.i], m = mitte(hier), farbe = GRUPPEN[STATIONEN[hier].gruppe].farbe;
        return (
          <g key={p.nr} pointerEvents="none" data-puls={hier}
            style={{ transform: `translate(${m.x}px, ${m.y}px)`, transition: `transform ${SCHRITT_MS - 60}ms ease-in-out, opacity .25s`, opacity: p.ende ? 0 : 1 }}>
            <circle r={24} fill={farbe} opacity={.3} /><circle r={16} fill={farbe} stroke="#fff" strokeWidth={2} />
            <text y={6} textAnchor="middle" fontSize={16} fontWeight={900} fill="#0f172a">{p.zeichen}</text>
          </g>
        );
      })}
    </svg>
    </div>
  );
}
