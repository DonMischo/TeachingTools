"use client";
/**
 * Zeichnet eine `Skizze` (lib/bausteine/geometrie/skizze.ts) maßstabsgetreu in ein SVG:
 * Flächen, Strecken mit Beschriftung außen, Winkelbögen, rechte Winkel,
 * Kreise, Eckpunktnamen und auf Wunsch ein Kästchenraster. `skizzeAlsPng`
 * liefert dasselbe Bild für den Word-Export.
 *
 * Teile mit `id` können Klickziele sein (`ziele`): Caputh und TaskCrawler
 * zeigen die Skizze statt eines Bildes, und man antwortet per Klick.
 */
import type { ReactNode } from "react";
import { svgZuPng } from "@/lib/docx";
import { allePunkte, aussen, bogenPunkt, rahmen, schwerpunkt, type Pt, type Skizze } from "@/lib/bausteine/geometrie/skizze";

export const SKIZZE_W = 560, SKIZZE_H = 320;
const RAND = 44;
const ORANGE = "#d97706", ROT = "#dc2626";

function Txt({ x, y, children, farbe = "var(--text)", groesse = 15 }: { x: number; y: number; children: ReactNode; farbe?: string; groesse?: number }) {
  return <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={groesse} fontWeight={700} fill={farbe}
    stroke="var(--surface)" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round">{children}</text>;
}

/** Zustand eines Klickziels: wählbar, gewählt, nach der Auflösung richtig/falsch. */
export type ZielZustand = "waehlbar" | "gewaehlt" | "richtig" | "falsch";
export type SkizzenZiele = { zustand: Record<string, ZielZustand>; onKlick?: (id: string) => void };

export const ZIEL_FARBE: Record<ZielZustand, string | null> = {
  waehlbar: null, gewaehlt: "var(--accent)", richtig: "var(--green)", falsch: "var(--red)",
};

/** Pfeilspitze bei `spitze`, aus Richtung `von` kommend (Strahl, Gerade). */
function pfeil(von: Pt, spitze: Pt, farbe: string, key: string) {
  const dx = spitze.x - von.x, dy = spitze.y - von.y, l = Math.hypot(dx, dy) || 1;
  const ux = dx / l, uy = dy / l, g = 12, b = 6;
  const p = `${spitze.x},${spitze.y} ${spitze.x - ux * g - uy * b},${spitze.y - uy * g + ux * b} ${spitze.x - ux * g + uy * b},${spitze.y - uy * g - ux * b}`;
  return <polygon key={key} points={p} fill={farbe} />;
}

/** Klickziele: wie ein Teil aussieht und reagiert, wenn es in `ziele` steht. */
export function zielHelfer(ziele?: SkizzenZiele) {
  const zustand = (id?: string): ZielZustand | undefined => (id && ziele ? ziele.zustand[id] : undefined);
  const farbe = (id: string | undefined, sonst: string) => { const z = zustand(id); return (z && ZIEL_FARBE[z]) ?? sonst; };
  const hervor = (id?: string) => { const z = zustand(id); return !!z && z !== "waehlbar"; };
  const klickbar = (id?: string) => !!(id && ziele?.onKlick && zustand(id));
  const gruppe = (id: string | undefined, key: string, kinder: ReactNode) => {
    const z = zustand(id);
    if (!z) return <g key={key}>{kinder}</g>;
    return (
      <g key={key} data-ziel={id} data-zustand={z}
        role={klickbar(id) ? "button" : undefined} aria-label={klickbar(id) ? `Auswahl ${id}` : undefined}
        style={{ cursor: klickbar(id) ? "pointer" : undefined }}
        onClick={klickbar(id) ? () => ziele!.onKlick!(id!) : undefined}>
        {kinder}
      </g>
    );
  };
  return { zustand, farbe, hervor, klickbar, gruppe };
}

/** Nur der Inhalt (ohne <svg>), damit Spiele mehrere Skizzen nebeneinander setzen können. */
export function SkizzenInhalt({ s, w = SKIZZE_W, h = SKIZZE_H, ziele }: { s: Skizze; w?: number; h?: number; ziele?: SkizzenZiele }) {
  const r = rahmen(s);
  const k = Math.min((w - 2 * RAND) / r.breite, (h - 2 * RAND) / r.hoehe);
  const ox = (w - r.breite * k) / 2 - r.minX * k, oy = (h - r.hoehe * k) / 2 - r.minY * k;
  const T = (p: Pt) => ({ x: ox + p.x * k, y: oy + p.y * k });
  const figur = (s.flaechen ?? []).flatMap(f => f.pts);
  const innen = T(schwerpunkt(figur.length ? figur : allePunkte(s)));
  const pfad = (pts: Pt[]) => pts.map(p => { const q = T(p); return `${q.x},${q.y}`; }).join(" ");
  // Ein breiter unsichtbarer Strich macht dünne Linien auf dem Handy treffbar.
  const z = zielHelfer(ziele);

  const raster: ReactNode[] = [];
  if (s.raster) {
    const x0 = Math.floor(r.minX), x1 = Math.ceil(r.minX + r.breite), y0 = Math.floor(r.minY), y1 = Math.ceil(r.minY + r.hoehe);
    for (let x = x0; x <= x1; x++) raster.push(<line key={`x${x}`} x1={T({ x, y: y0 }).x} y1={T({ x, y: y0 }).y} x2={T({ x, y: y1 }).x} y2={T({ x, y: y1 }).y} />);
    for (let y = y0; y <= y1; y++) raster.push(<line key={`y${y}`} x1={T({ x: x0, y }).x} y1={T({ x: x0, y }).y} x2={T({ x: x1, y }).x} y2={T({ x: x1, y }).y} />);
  }

  return (
    <g>
      {raster.length > 0 && <g stroke="var(--border)" strokeWidth={1}>{raster}</g>}
      {(s.flaechen ?? []).map((f, i) => z.gruppe(f.id, `f${i}`,
        <polygon points={pfad(f.pts)} strokeLinejoin="round"
          fill={f.ausgespart ? "var(--surface)" : z.farbe(f.id, f.farbe ?? "var(--accent)")}
          fillOpacity={f.ausgespart ? 1 : z.hervor(f.id) ? 0.35 : f.deckkraft ?? 0.16}
          stroke={f.ausgespart ? "var(--text-muted)" : z.farbe(f.id, f.farbe ?? "var(--accent)")} strokeWidth={f.ausgespart ? 2 : 3}
          strokeDasharray={f.ausgespart ? "6 4" : undefined} />,
      ))}
      {(s.kreise ?? []).map((c, i) => {
        const m = T(c.m), farbe = z.farbe(c.id, c.farbe ?? "var(--accent)");
        return z.gruppe(c.id, `k${i}`, <circle cx={m.x} cy={m.y} r={c.r * k} fill={farbe} fillOpacity={z.hervor(c.id) ? 0.3 : c.deckkraft ?? 0.12}
          stroke={farbe} strokeWidth={3} strokeDasharray={c.gestrichelt ? "6 4" : undefined} />);
      })}
      {(s.boegen ?? []).map((b, i) => {
        const p1 = T(bogenPunkt(b.m, b.r, b.von)), p2 = T(bogenPunkt(b.m, b.r, b.bis)), m = T(b.m), rr = b.r * k;
        const span = b.bis - b.von;
        // Gegen den Uhrzeigersinn auf dem Bildschirm = sweep-flag 0 im SVG.
        const arc = `A ${rr} ${rr} 0 ${Math.abs(span) > 180 ? 1 : 0} ${span > 0 ? 0 : 1} ${p2.x} ${p2.y}`;
        const d = b.flaeche === "sektor" ? `M ${m.x} ${m.y} L ${p1.x} ${p1.y} ${arc} Z` : b.flaeche === "segment" ? `M ${p1.x} ${p1.y} ${arc} Z` : `M ${p1.x} ${p1.y} ${arc}`;
        const farbe = z.farbe(b.id, b.farbe ?? "var(--accent)");
        const mitte = T(bogenPunkt(b.m, b.r + (16 + (b.text?.length ?? 0) * 2.6) / k, (b.von + b.bis) / 2));
        return z.gruppe(b.id, `b${i}`,
          <g>
            <path d={d} fill={b.flaeche ? farbe : "none"} fillOpacity={b.deckkraft ?? 0.2} stroke={farbe} strokeWidth={3}
              strokeLinejoin="round" strokeDasharray={b.gestrichelt ? "6 4" : undefined} />
            {b.text && <Txt x={mitte.x} y={mitte.y}>{b.text}</Txt>}
          </g>,
        );
      })}
      {(s.winkel ?? []).map((wi, i) => {
        const p = T(wi.p), a = T(wi.von), b = T(wi.bis);
        const ua = { x: a.x - p.x, y: a.y - p.y }, ub = { x: b.x - p.x, y: b.y - p.y };
        const la = Math.hypot(ua.x, ua.y) || 1, lb = Math.hypot(ub.x, ub.y) || 1;
        ua.x /= la; ua.y /= la; ub.x /= lb; ub.y /= lb;
        const halb = { x: ua.x + ub.x, y: ua.y + ub.y }, lh = Math.hypot(halb.x, halb.y) || 1;
        if (wi.recht) {
          const e = 14;
          return z.gruppe(wi.id, `w${i}`,
            <g>
              <path d={`M ${p.x + ua.x * e} ${p.y + ua.y * e} L ${p.x + (ua.x + ub.x) * e} ${p.y + (ua.y + ub.y) * e} L ${p.x + ub.x * e} ${p.y + ub.y * e}`}
                fill="none" stroke={z.farbe(wi.id, "var(--text-muted)")} strokeWidth={z.hervor(wi.id) ? 3 : 1.5} />
              <circle cx={p.x + halb.x / lh * e * 0.75} cy={p.y + halb.y / lh * e * 0.75} r={1.8} fill="var(--text-muted)" />
              {z.klickbar(wi.id) && <circle cx={p.x + halb.x / lh * e} cy={p.y + halb.y / lh * e} r={18} fill="transparent" />}
              {wi.text && <Txt x={p.x + halb.x / lh * (e + 22)} y={p.y + halb.y / lh * (e + 22)} farbe={ORANGE}>{wi.text}</Txt>}
            </g>,
          );
        }
        const rad = 26;
        const d = Math.atan2(ua.x * ub.y - ua.y * ub.x, ua.x * ub.x + ua.y * ub.y);
        const ab = rad + 12 + (wi.text ? wi.text.length * 3 : 0);
        return z.gruppe(wi.id, `w${i}`,
          <g>
            <path d={`M ${p.x} ${p.y} L ${p.x + ua.x * rad} ${p.y + ua.y * rad} A ${rad} ${rad} 0 0 ${d > 0 ? 1 : 0} ${p.x + ub.x * rad} ${p.y + ub.y * rad} Z`}
              fill={z.farbe(wi.id, "#fbbf24")} fillOpacity={0.6} stroke={z.farbe(wi.id, ORANGE)} strokeWidth={1.5} />
            {wi.text && <Txt x={p.x + halb.x / lh * ab} y={p.y + halb.y / lh * ab} farbe={ORANGE}>{wi.text}</Txt>}
          </g>,
        );
      })}
      {(s.zuege ?? []).map((zg, i) => {
        const pts = zg.pts.map(p => { const q = T(p); return `${q.x},${q.y}`; }).join(" ");
        const art = zg.art ?? "sichtbar";
        const Tag = zg.geschlossen ? "polygon" : "polyline";
        return z.gruppe(zg.id, `z${i}`, <Tag points={pts} fill="none" strokeLinejoin="round" strokeLinecap="round"
          stroke={z.farbe(zg.id, art === "verdeckt" ? "var(--text-muted)" : art === "hilfe" ? ORANGE : "var(--accent)")}
          strokeWidth={z.hervor(zg.id) ? 5 : art === "sichtbar" ? 3 : 1.8} strokeDasharray={art === "sichtbar" ? undefined : "6 5"} />);
      })}
      {(s.strecken ?? []).map((st, i) => {
        const a = T(st.a), b = T(st.b), n = aussen(a, b, innen);
        const art = st.art ?? "seite";
        const farbe = z.farbe(st.id, st.farbe ?? (art === "gesucht" ? ROT : art === "hilfe" ? ORANGE : "var(--accent)"));
        const ab = 14 + (st.text ? st.text.length * 2.6 : 0);
        const sichtbar = art !== "unsichtbar";
        return z.gruppe(st.id, `s${i}`,
          <g>
            {z.klickbar(st.id) && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={26} strokeLinecap="round" />}
            {sichtbar && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={farbe} strokeWidth={z.hervor(st.id) ? 5 : art === "seite" ? 3 : 2}
              strokeDasharray={art === "seite" ? undefined : "6 4"} strokeLinecap="round" />}
            {sichtbar && (st.ende === "strahl" || st.ende === "gerade") && pfeil(a, b, farbe, "pb")}
            {sichtbar && st.ende === "gerade" && pfeil(b, a, farbe, "pa")}
            {st.text && <Txt x={(a.x + b.x) / 2 + n.x * ab} y={(a.y + b.y) / 2 + n.y * ab} farbe={art === "gesucht" ? ROT : art === "hilfe" ? ORANGE : "var(--text)"}>{st.text}</Txt>}
          </g>,
        );
      })}
      {(s.marken ?? []).map((m, i) => {
        const p = T(m.p);
        // Ein Buchstabe ist ein Eckpunktname: rückt nach außen und bekommt einen Punkt.
        const punkt = /^[A-Z]['′]?$/.test(m.text);
        if (punkt || m.id) {
          const dx = p.x - innen.x, dy = p.y - innen.y, l = Math.hypot(dx, dy) || 1;
          return z.gruppe(m.id, `m${i}`,
            <g>
              {z.klickbar(m.id) && <circle cx={p.x} cy={p.y} r={18} fill="transparent" />}
              {punkt && <circle cx={p.x} cy={p.y} r={z.hervor(m.id) ? 6.5 : 3.5} fill={z.farbe(m.id, "var(--text)")} />}
              {punkt
                ? <Txt x={p.x + dx / l * 17} y={p.y + dy / l * 17}>{m.text}</Txt>
                : <Txt x={p.x} y={p.y} groesse={m.groesse ?? 15} farbe={z.farbe(m.id, "var(--text)")}>{m.text}</Txt>}
            </g>,
          );
        }
        return <Txt key={`m${i}`} x={p.x} y={p.y} groesse={m.groesse ?? 15}>{m.text}</Txt>;
      })}
      {s.nichtMassstaeblich && <text x={w - 8} y={h - 8} textAnchor="end" fontSize={11} fill="var(--text-muted)">Skizze nicht maßstäblich</text>}
    </g>
  );
}

export function SkizzenBild({ s, label, className = "" }: { s: Skizze; label: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${SKIZZE_W} ${SKIZZE_H}`} className={`w-full h-auto max-h-[calc(100vh-10rem)] rounded-xl border border-line ${className}`} role="img" aria-label={label}>
      <SkizzenInhalt s={s} />
    </svg>
  );
}

/** Farben der Seite gibt es im Word-Bild nicht — dort feste Druckfarben. */
export const DRUCKFARBEN: [string, string][] = [
  ["var(--text-muted)", "#6b7280"], ["var(--text)", "#1f2937"], ["var(--border)", "#cbd5e1"], ["var(--accent)", "#2563eb"], ["var(--surface)", "#ffffff"],
];

export async function skizzeAlsPng(s: Skizze): Promise<Uint8Array> {
  const { renderToStaticMarkup } = await import("react-dom/server");
  let svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${SKIZZE_W} ${SKIZZE_H}`} width={SKIZZE_W} height={SKIZZE_H} fontFamily="Segoe UI, Arial, sans-serif">
      <rect width={SKIZZE_W} height={SKIZZE_H} fill="#fff" />
      <SkizzenInhalt s={s} />
    </svg>,
  );
  for (const [a, b] of DRUCKFARBEN) svg = svg.split(a).join(b);
  return svgZuPng(svg, SKIZZE_W, SKIZZE_H);
}
