"use client";
/**
 * Diagramm als Szene, nach den Diagrammen der Sim »Daten und Stochastik«:
 * Säulen, Balken, Linie, Kreis — und das Klimadiagramm (Temperatur als
 * Linie, Niederschlag als Säulen) für Erdkunde. Klickziele sind Säulen,
 * Balken, Punkte oder Kreisstücke mit `id`.
 */
import { ZIEL_FARBE, type SkizzenZiele } from "@/components/bausteine/geometrie/Skizze";
import { fmt } from "@/lib/funktionen";

export type DiagrammTyp = "saeulen" | "balken" | "linie" | "kreis" | "klima";
export type DiagrammWert = { name: string; wert: number; id?: string; wert2?: number };

const W = 560, H = 340, L = 52, R = 20, O = 34, U = 44;
const FARBEN = ["#2f6bd0", "#d97706", "#16a34a", "#c026d3", "#dc2626", "#0891b2", "#65a30d", "#7c3aed"];

/** Schöne Obergrenze der Achse */
function oben(max: number): number {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const f of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (f * p >= max) return f * p;
  return 10 * p;
}

function Achse({ max, min = 0, x0, x1, einheit, rechts = false, abNull = false, schritte = 5 }: { max: number; min?: number; x0: number; x1: number; einheit?: string; rechts?: boolean; abNull?: boolean; schritte?: number }) {
  const y = (v: number) => H - U - (v - min) / (max - min) * (H - O - U);
  return (
    <g fontSize={11} fill="var(--text-muted)">
      {Array.from({ length: schritte + 1 }, (_, i) => min + (max - min) * i / schritte).map(v => (
        <g key={v}>
          {!rechts && <line x1={x0} x2={x1} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={v === 0 ? 1.5 : 0.7} />}
          {!(abNull && v < 0) && <text x={rechts ? x1 + 6 : x0 - 6} y={y(v) + 4} textAnchor={rechts ? "start" : "end"}>{fmt(v)}</text>}
        </g>
      ))}
      {einheit && <text x={rechts ? x1 + 6 : x0 - 6} y={O - 12} textAnchor={rechts ? "start" : "end"}>{einheit}</text>}
    </g>
  );
}

export function DiagrammSzene({ typ, werte, titel, einheit, einheit2, ziele }: {
  typ: DiagrammTyp; werte: DiagrammWert[]; titel?: string; einheit?: string; einheit2?: string; ziele?: SkizzenZiele;
}) {
  const zust = (id?: string) => (id ? ziele?.zustand[id] : undefined);
  const farbe = (id: string | undefined, sonst: string) => { const z = zust(id); return (z && ZIEL_FARBE[z]) ?? sonst; };
  const klickbar = (id?: string) => !!(id && ziele?.onKlick && zust(id));
  const ziel = (id: string | undefined, key: string, kinder: React.ReactNode) => {
    const z = zust(id);
    if (!z) return <g key={key}>{kinder}</g>;
    return (
      <g key={key} data-ziel={id} data-zustand={z} role={klickbar(id) ? "button" : undefined} aria-label={klickbar(id) ? `Auswahl ${id}` : undefined}
        style={{ cursor: klickbar(id) ? "pointer" : undefined }} onClick={klickbar(id) ? () => ziele!.onKlick!(id!) : undefined}>
        {kinder}
      </g>
    );
  };
  const breit = (id?: string) => { const z = zust(id); return z && z !== "waehlbar" ? 4 : 0; };
  const n = Math.max(1, werte.length);

  let inhalt: React.ReactNode;
  if (typ === "kreis") {
    const summe = werte.reduce((s, w) => s + Math.max(0, w.wert), 0) || 1;
    const cx = W / 2 - 80, cy = (H + O - U) / 2 + 10, r = 120;
    let a = -Math.PI / 2;
    inhalt = <g>
      {werte.map((w, i) => {
        const d = Math.max(0, w.wert) / summe * Math.PI * 2;
        const p1 = [cx + r * Math.cos(a), cy + r * Math.sin(a)], p2 = [cx + r * Math.cos(a + d), cy + r * Math.sin(a + d)];
        const mitte = a + d / 2;
        const pfad = d >= Math.PI * 2 - 1e-6 ? `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`
          : `M ${cx} ${cy} L ${p1[0]} ${p1[1]} A ${r} ${r} 0 ${d > Math.PI ? 1 : 0} 1 ${p2[0]} ${p2[1]} Z`;
        a += d;
        return ziel(w.id, `k${i}`, <g>
          <path d={pfad} fill={FARBEN[i % FARBEN.length]} fillOpacity={0.8} stroke={farbe(w.id, "var(--surface)")} strokeWidth={breit(w.id) || 2} />
          {d > 0.35 && <text x={cx + r * 0.62 * Math.cos(mitte)} y={cy + r * 0.62 * Math.sin(mitte) + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">
            {Math.round(Math.max(0, w.wert) / summe * 100)} %</text>}
        </g>);
      })}
      {werte.map((w, i) => (
        <g key={`l${i}`} fontSize={13}>
          <rect x={W / 2 + 70} y={O + 10 + i * 22} width={14} height={14} rx={3} fill={FARBEN[i % FARBEN.length]} fillOpacity={0.8} />
          <text x={W / 2 + 90} y={O + 22 + i * 22} fill="var(--text)">{w.name}</text>
        </g>
      ))}
    </g>;
  } else if (typ === "balken") {
    const max = oben(Math.max(...werte.map(w => w.wert), 0));
    const zeile = (H - O - U) / n, x = (v: number) => 120 + v / max * (W - 120 - R - 10);
    inhalt = <g>
      {[0, 0.25, 0.5, 0.75, 1].map(f => <g key={f}>
        <line x1={x(max * f)} x2={x(max * f)} y1={O} y2={H - U} stroke="var(--border)" strokeWidth={0.7} />
        <text x={x(max * f)} y={H - U + 16} textAnchor="middle" fontSize={11} fill="var(--text-muted)">{fmt(max * f)}</text>
      </g>)}
      {einheit && <text x={W - R} y={H - U + 32} textAnchor="end" fontSize={11} fill="var(--text-muted)">{einheit}</text>}
      {werte.map((w, i) => ziel(w.id, `b${i}`, <g>
        <rect x={x(0)} y={O + i * zeile + zeile * 0.15} width={x(Math.max(0, w.wert)) - x(0)} height={zeile * 0.7} rx={3}
          fill={farbe(w.id, FARBEN[0])} fillOpacity={zust(w.id) && zust(w.id) !== "waehlbar" ? 0.95 : 0.75}
          stroke={farbe(w.id, "transparent")} strokeWidth={breit(w.id)} />
        <text x={112} y={O + i * zeile + zeile / 2 + 4} textAnchor="end" fontSize={12} fill="var(--text)">{w.name}</text>
      </g>))}
    </g>;
  } else {
    // Säulen, Linie, Klima: Kategorien auf der x-Achse
    const klima = typ === "klima";
    const werteA = werte.map(w => (klima ? w.wert2 ?? 0 : w.wert));
    // Klimadiagramm nach Walter/Lieth: 10 °C entsprechen 20 mm, die Nulllinien liegen übereinander
    const tMin = klima ? Math.min(0, Math.floor(Math.min(...werte.map(w => w.wert)) / 10) * 10) : 0;
    const tMax = klima ? Math.max(30, Math.ceil(Math.max(...werte.map(w => w.wert)) / 10) * 10, Math.ceil(Math.max(...werteA) / 20) * 10) : 0;
    const max = klima ? 2 * tMax : oben(Math.max(...werteA, 0));
    const pMin = klima ? 2 * tMin : 0;
    const x0 = L, x1 = W - (klima ? 46 : R), spalte = (x1 - x0) / n;
    const y = (v: number) => H - U - (v - pMin) / (max - pMin) * (H - O - U);
    const yT = (v: number) => H - U - (v - tMin) / (tMax - tMin) * (H - O - U);
    inhalt = <g>
      <Achse max={max} min={pMin} x0={x0} x1={x1} einheit={klima ? einheit2 ?? "mm" : einheit} abNull={klima} schritte={klima ? (tMax - tMin) / 10 : 5} />
      {klima && <Achse max={tMax} min={tMin} x0={x0} x1={x1} einheit={einheit ?? "°C"} rechts schritte={(tMax - tMin) / 10} />}
      {werte.map((w, i) => (
        <text key={`n${i}`} x={x0 + spalte * (i + 0.5)} y={H - U + 16} textAnchor="middle" fontSize={11} fill="var(--text)">{w.name}</text>
      ))}
      {(typ === "saeulen" || klima) && werte.map((w, i) => {
        const v = klima ? w.wert2 ?? 0 : w.wert;
        return ziel(klima ? undefined : w.id, `s${i}`, <rect x={x0 + spalte * (i + 0.15)} y={y(Math.max(0, v))} width={spalte * 0.7} height={y(0) - y(Math.max(0, v))} rx={2}
          fill={klima ? "#2f6bd0" : farbe(w.id, FARBEN[0])} fillOpacity={0.75} stroke={klima ? "none" : farbe(w.id, "transparent")} strokeWidth={breit(w.id)} />);
      })}
      {(typ === "linie" || klima) && <polyline fill="none" stroke={klima ? "#dc2626" : FARBEN[0]} strokeWidth={2.5}
        points={werte.map((w, i) => `${x0 + spalte * (i + 0.5)},${klima ? yT(w.wert) : y(w.wert)}`).join(" ")} />}
      {(typ === "linie" || klima) && werte.map((w, i) => {
        const cx = x0 + spalte * (i + 0.5), cy = klima ? yT(w.wert) : y(w.wert);
        return ziel(w.id, `p${i}`, <g>
          {klickbar(w.id) && <circle cx={cx} cy={cy} r={16} fill="transparent" />}
          <circle cx={cx} cy={cy} r={zust(w.id) && zust(w.id) !== "waehlbar" ? 7 : 4} fill={farbe(w.id, klima ? "#dc2626" : FARBEN[0])} />
        </g>);
      })}
    </g>;
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={titel ?? "Diagramm"}>
      {titel && <text x={W / 2} y={18} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--text)">{titel}</text>}
      {inhalt}
    </svg>
  );
}
