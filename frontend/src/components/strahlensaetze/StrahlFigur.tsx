"use client";
/** Skizze einer Strahlensatzfigur (V oder X) mit beschrifteten Strecken; die gesuchte in Akzentfarbe. */
import { Boegen, normaleWeg, type BogenDaten } from "./Bogen";
import type { P } from "@/lib/aehnlichkeit";
import { strahlPunkte, type Strecke, type StrahlFigurDaten } from "@/lib/strahlensaetze/aufgaben";

const W = 460, H = 290, RAND = 64;

export function StrahlFigur({ f }: { f: StrahlFigurDaten }) {
  const p = strahlPunkte(f);
  const alle = [p.Z, p.A, p.B, p.A2, p.B2];
  const x0 = Math.min(...alle.map(q => q.x)), x1 = Math.max(...alle.map(q => q.x));
  const y0 = Math.min(...alle.map(q => q.y)), y1 = Math.max(...alle.map(q => q.y));
  const s = Math.min((W - 2 * RAND) / (x1 - x0 || 1), (H - 2 * RAND) / (y1 - y0 || 1));
  const T = (q: P): P => ({ x: RAND + (q.x - x0) * s + ((W - 2 * RAND) - (x1 - x0) * s) / 2, y: RAND + (q.y - y0) * s + ((H - 2 * RAND) - (y1 - y0) * s) / 2 });
  const Z = T(p.Z), A = T(p.A), B = T(p.B), A2 = T(p.A2), B2 = T(p.B2);
  const v = f.t > 0;
  // Strahlen: von Z (oder, in der X-Figur, über Z hinaus) bis knapp hinter die weiteste Ecke
  const ueber = (q: P, um: number): P => ({ x: Z.x + (q.x - Z.x) * um, y: Z.y + (q.y - Z.y) * um });
  const fern = (a: P, a2: P) => Math.hypot(a2.x - Z.x, a2.y - Z.y) > Math.hypot(a.x - Z.x, a.y - Z.y) ? a2 : a;
  const strahl = (a: P, a2: P) => v ? [Z, ueber(fern(a, a2), 1.12)] : [ueber(a, 1.15), ueber(a2, 1.15)];
  const STRECKEN: Record<Strecke, [P, P, number]> = {
    ZA: [Z, A, 1], "AA'": [A, A2, 1], "ZA'": [Z, A2, v ? 2 : 1],
    ZB: [Z, B, 1], "BB'": [B, B2, 1], "ZB'": [Z, B2, v ? 2 : 1],
    AB: [A, B, 0], "A'B'": [A2, B2, 0],
  };
  const mitte = { x: alle.reduce((q, x) => q + T(x).x, 0) / 5, y: alle.reduce((q, x) => q + T(x).y, 0) / 5 };
  // Bögen wie beim Größen-Umrechnen: Strahlstücke wölben sich von der Figurmitte weg, Parallelen von Z weg
  const boegen: BogenDaten[] = (Object.entries(f.werte) as [Strecke, string][]).map(([k, wert]) => {
    const [a, b, stufe] = STRECKEN[k];
    const gesucht = !/\d/.test(wert);
    return { key: k, p: a, q: b, n: normaleWeg(a, b, stufe === 0 ? Z : mitte), h: stufe === 2 ? 92 : 38,
      farbe: gesucht ? "var(--color-accent)" : "#2563eb", text: wert, immer: gesucht };
  });
  const spuren = (Object.entries(f.werte) as [Strecke, string][]).map(([k, wert]) => {
    const [a, b] = STRECKEN[k];
    return <line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={/\d/.test(wert) ? "#2563eb" : "var(--color-accent)"} strokeWidth={4} opacity={0.6} />;
  });
  const punkt = (q: P, name: string) => {
    const dx = mitte.x - q.x, dy = mitte.y - q.y, l = Math.hypot(dx, dy) || 1; // nach innen, die Bögen wölben sich nach außen
    const nah = name === "Z";
    return (
      <g key={name}>
        <circle cx={q.x} cy={q.y} r={4} fill="var(--color-fg)" />
        <text x={q.x + (nah ? -16 : (dx / l) * 14)} y={q.y + (nah ? 5 : (dy / l) * 14 + 5)} textAnchor="middle" fontSize={13} fontWeight={900} fill="var(--color-muted)">{name}</text>
      </g>
    );
  };
  const [s1a, s1b] = strahl(A, A2), [s2a, s2b] = strahl(B, B2);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-lg bg-surface rounded-xl border border-line" role="img" aria-label={`Skizze: ${v ? "V" : "X"}-Figur`}>
      <line x1={s1a.x} y1={s1a.y} x2={s1b.x} y2={s1b.y} stroke="var(--color-muted)" strokeWidth={1.5} />
      <line x1={s2a.x} y1={s2a.y} x2={s2b.x} y2={s2b.y} stroke="var(--color-muted)" strokeWidth={1.5} />
      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--color-muted)" strokeWidth={1.5} />
      <line x1={A2.x} y1={A2.y} x2={B2.x} y2={B2.y} stroke="var(--color-muted)" strokeWidth={1.5} />
      {spuren}
      <Boegen boegen={boegen} id="sf-bogen" alle luecke={6} />
      {punkt(Z, "Z")}{punkt(A, "A")}{punkt(B, "B")}{punkt(A2, "A'")}{punkt(B2, "B'")}
      <text x={W - 8} y={H - 8} textAnchor="end" fontSize={11} fill="var(--color-muted)">AB ∥ A&apos;B&apos; · Skizze nicht maßstäblich</text>
    </svg>
  );
}
