"use client";
/**
 * Vulkan als Szene: schematischer Querschnitt mit den Begriffen und
 * Stoff-Farben der Sim »Vulkane« (lib/vulkan/modell.ts STOFFE).
 *
 * Bewusst nicht das Sim-Modell: Dort wächst der Berg erst über viele
 * Ausbrüche — das müsste jedes Schülergerät durchrechnen, und die Schilder
 * entstehen nur beim Zeichnen. Hier steht der Vulkan sofort.
 */
import type { ReactNode } from "react";
import { STOFFE } from "@/lib/vulkan/modell";
import { ZIEL_FARBE, type SkizzenZiele } from "@/components/bausteine/geometrie/Skizze";

export type VulkanTyp = "schicht" | "schild";

const rgb = (s: keyof typeof STOFFE) => `rgb(${STOFFE[s].farbe.join(",")})`;
const W = 560, H = 340, BODEN = 250;

/** Teile je Typ: id → Name (Klickziele und Schilder) */
export const VULKAN_TEILE: Record<VulkanTyp, { id: string; name: string }[]> = {
  schicht: [
    { id: "magmakammer", name: "Magmakammer" }, { id: "schlot", name: "Schlot" }, { id: "krater", name: "Krater" },
    { id: "nebenkrater", name: "Nebenkrater" }, { id: "lavaschicht", name: "Lavaschicht" }, { id: "ascheschicht", name: "Ascheschicht" },
    { id: "aschewolke", name: "Aschewolke" }, { id: "grundgebirge", name: "Grundgebirge" },
  ],
  schild: [
    { id: "magmakammer", name: "Magmakammer" }, { id: "schlot", name: "Schlot" }, { id: "krater", name: "Krater" },
    { id: "lavastrom", name: "Lavastrom" }, { id: "spalte", name: "Spalte (Flankenausbruch)" }, { id: "lavadecken", name: "Lavadecken" },
    { id: "grundgebirge", name: "Grundgebirge" },
  ],
};

export function VulkanSzene({ typ = "schicht", beschriften = false, ziele }: { typ?: VulkanTyp; beschriften?: boolean; ziele?: SkizzenZiele }) {
  const zust = (id: string) => ziele?.zustand[id];
  const hervor = (id: string) => { const z = zust(id); return !!z && z !== "waehlbar"; };
  const rand = (id: string) => { const z = zust(id); return (z && ZIEL_FARBE[z]) ?? "none"; };
  const teil = (id: string, kinder: ReactNode) => {
    const z = zust(id), klick = !!(z && ziele?.onKlick);
    return (
      <g key={id} data-ziel={z ? id : undefined} data-zustand={z} role={klick ? "button" : undefined}
        aria-label={klick ? `Auswahl ${id}` : undefined} style={{ cursor: klick ? "pointer" : undefined }}
        onClick={klick ? () => ziele!.onKlick!(id) : undefined}>
        {kinder}
      </g>
    );
  };
  const umriss = (id: string) => ({ stroke: rand(id), strokeWidth: hervor(id) ? 4 : 0, strokeLinejoin: "round" as const });
  const schild = (text: string, x: number, y: number, zu: [number, number]) => (
    <g key={text} fontSize={12} fontWeight={700}>
      <line x1={x} y1={y} x2={zu[0]} y2={zu[1]} stroke="#422006" strokeWidth={1} />
      <rect x={x - text.length * 3.6 - 4} y={y - 9} width={text.length * 7.2 + 8} height={18} rx={3} fill="#fef9c3" stroke="#ca8a04" />
      <text x={x} y={y + 4} textAnchor="middle" fill="#422006">{text}</text>
    </g>
  );

  const schichtV = typ === "schicht";
  // Kegel: steil (Schicht) oder flach (Schild)
  const gipfel = schichtV ? 95 : 150, fussL = schichtV ? 120 : 40, fussR = schichtV ? 440 : 520, mitte = 280;
  const kegel = (s: number) => `M ${fussL + s} ${BODEN} L ${mitte - 22} ${gipfel + s * 0.55} Q ${mitte} ${gipfel + 22 + s * 0.4} ${mitte + 22} ${gipfel + s * 0.55} L ${fussR - s} ${BODEN} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={schichtV ? "Schichtvulkan im Querschnitt" : "Schildvulkan im Querschnitt"}>
      <rect width={W} height={BODEN} fill="#bfe0f5" />
      {/* Grundgebirge mit Magmakammer */}
      {teil("grundgebirge", <rect x={0} y={BODEN} width={W} height={H - BODEN} fill="#8b7765" {...umriss("grundgebirge")} />)}
      {teil("magmakammer", <ellipse cx={mitte} cy={H - 30} rx={70} ry={22} fill="#e2541b" {...umriss("magmakammer")} />)}
      {/* Schichten des Kegels: außen beginnend */}
      {schichtV ? <>
        {teil("ascheschicht", <path d={kegel(0)} fill={rgb("asche")} {...umriss("ascheschicht")} />)}
        {teil("lavaschicht", <path d={kegel(18)} fill={rgb("andesit")} {...umriss("lavaschicht")} />)}
        <path d={kegel(36)} fill={rgb("asche")} opacity={0.9} />
        <path d={kegel(54)} fill={rgb("andesit")} opacity={0.9} />
      </> : <>
        {teil("lavadecken", <path d={kegel(0)} fill={rgb("basalt")} {...umriss("lavadecken")} />)}
        <path d={kegel(14)} fill="#55505a" />
        <path d={kegel(28)} fill={rgb("basalt")} />
      </>}
      {/* Schlot von der Kammer zum Krater */}
      {teil("schlot", <path d={`M ${mitte - 9} ${H - 45} L ${mitte - 7} ${gipfel + 18} L ${mitte + 7} ${gipfel + 18} L ${mitte + 9} ${H - 45} Z`}
        fill="#f97316" {...umriss("schlot")} />)}
      {teil("krater", <g>
        <ellipse cx={mitte} cy={gipfel + 12} rx={26} ry={10} fill="#7c2d12" {...umriss("krater")} />
        {!!ziele?.onKlick && <circle cx={mitte} cy={gipfel + 8} r={22} fill="transparent" />}
      </g>)}
      {schichtV && <>
        {teil("nebenkrater", <g>
          <path d={`M ${mitte - 7} ${BODEN - 40} L ${mitte + 70} ${BODEN - 95}`} stroke="#f97316" strokeWidth={6} />
          <ellipse cx={mitte + 76} cy={BODEN - 99} rx={13} ry={6} fill="#7c2d12" {...umriss("nebenkrater")} />
          {!!ziele?.onKlick && <circle cx={mitte + 76} cy={BODEN - 99} r={18} fill="transparent" />}
        </g>)}
        {teil("aschewolke", <g>
          {/* bleibt im Bild: höchster Punkt etwa bei y = 5 */}
          {[[0, 0, 28], [-26, -14, 22], [24, -16, 24], [4, -36, 24], [-16, -46, 18], [26, -48, 16]].map(([dx, dy, r], i) => (
            <circle key={i} cx={mitte + dx} cy={gipfel - 22 + dy} r={r} fill="#6b6b6b" opacity={0.85}
              stroke={rand("aschewolke")} strokeWidth={hervor("aschewolke") ? 3 : 0} />
          ))}
        </g>)}
      </>}
      {!schichtV && <>
        {teil("lavastrom", <path d={`M ${mitte + 20} ${gipfel + 8} Q ${mitte + 90} ${gipfel + 30} ${mitte + 160} ${BODEN - 22} L ${mitte + 175} ${BODEN - 14} Q ${mitte + 100} ${gipfel + 40} ${mitte + 26} ${gipfel + 14} Z`}
          fill="#f97316" {...umriss("lavastrom")} />)}
        {teil("spalte", <g>
          <path d={`M ${mitte - 7} ${BODEN - 30} L ${mitte - 120} ${BODEN - 55}`} stroke="#f97316" strokeWidth={5} />
          <path d={`M ${mitte - 128} ${BODEN - 58} l 16 -6`} stroke={hervor("spalte") ? rand("spalte") : "#7c2d12"} strokeWidth={6} strokeLinecap="round" />
          {!!ziele?.onKlick && <circle cx={mitte - 120} cy={BODEN - 60} r={18} fill="transparent" />}
        </g>)}
      </>}
      {beschriften && VULKAN_TEILE[typ].map(t => {
        const ort: Record<string, [number, number, number, number]> = {
          magmakammer: [mitte + 150, H - 22, mitte + 65, H - 30], schlot: [mitte - 150, H - 60, mitte - 8, H - 75],
          krater: [mitte - 140, gipfel - 10, mitte - 20, gipfel + 12], nebenkrater: [mitte + 180, BODEN - 120, mitte + 85, BODEN - 99],
          lavaschicht: [fussL - 30, BODEN - 60, fussL + 50, BODEN - 30], ascheschicht: [fussR + 40, BODEN - 80, fussR - 60, BODEN - 50],
          aschewolke: [mitte + 150, gipfel - 80, mitte + 50, gipfel - 70], grundgebirge: [70, H - 12, 90, H - 30],
          lavastrom: [mitte + 210, gipfel + 20, mitte + 110, gipfel + 70], spalte: [mitte - 200, BODEN - 110, mitte - 120, BODEN - 60],
          lavadecken: [fussL + 40, BODEN - 70, fussL + 70, BODEN - 12],
        };
        const o = ort[t.id];
        return o ? schild(t.name, o[0], o[1], [o[2], o[3]]) : null;
      })}
    </svg>
  );
}
