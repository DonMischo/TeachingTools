"use client";
/** Das Lager in der Wildnis (Kachelansicht): Bettrolle mit Kissen und ein kleines Lagerfeuer. In 3D baut szene.ts (setzeLager) dasselbe aus Körpern. */
export const LAGER_CSS = `
@keyframes be-lager-flamme{0%,100%{transform:scaleY(1) translateY(0)}35%{transform:scaleY(1.22) translateY(-1px)}70%{transform:scaleY(.86) translateY(0.5px)}}
@keyframes be-lager-funke{0%{transform:translate(0,0);opacity:0}25%{opacity:1}100%{transform:translate(var(--dx),-14px);opacity:0}}
.be-lager{display:block;width:44px;height:30px;margin-bottom:2px;pointer-events:none}
.be-lager .flamme{transform-origin:50% 100%;animation:be-lager-flamme .9s ease-in-out infinite}
.be-lager .funke{animation:be-lager-funke 1.8s ease-out infinite}
@media (prefers-reduced-motion: reduce){.be-lager .flamme,.be-lager .funke{animation:none}}
`;

/** Pixelbild im 44 × 30 Raster (ein Kästchen = ein Pixel, scharf skaliert) */
export function LagerBild({ aus }: { aus?: boolean }) {
  const px = (x: number, y: number, w: number, h: number, f: string, k?: string) => <rect key={`${x},${y},${w},${h},${f}`} x={x} y={y} width={w} height={h} fill={f} className={k} />;
  return (
    <svg className="be-lager" viewBox="0 0 44 30" shapeRendering="crispEdges" aria-hidden>
      <style>{LAGER_CSS}</style>
      {/* Schatten */}
      {px(2, 26, 40, 3, "rgba(20,30,20,.35)")}
      {/* Bettrolle: gerollter Wulst links, Decke, Kissen */}
      {px(2, 15, 3, 11, "#6b4a2b")}{px(3, 16, 2, 9, "#8a6038")}
      {px(5, 16, 17, 10, "#2f6a8a")}{px(5, 16, 17, 2, "#4a8fb2")}{px(5, 24, 17, 2, "#244f68")}
      {px(8, 19, 11, 1, "#74b4d0")}{px(8, 22, 11, 1, "#244f68")}
      {px(5, 17, 6, 6, "#f0e6d0")}{px(5, 17, 6, 1, "#fffaf0")}{px(5, 22, 6, 1, "#c9bda4")}
      {px(21, 16, 2, 10, "#1c3e52")}
      {/* Feuerstelle: Steinkranz, Holzscheite */}
      {px(27, 22, 3, 3, "#8e939c")}{px(36, 22, 3, 3, "#8e939c")}{px(29, 24, 8, 3, "#767b84")}{px(31, 25, 4, 2, "#9aa0aa")}
      {px(29, 22, 9, 2, "#5a3a22")}{px(31, 21, 5, 2, "#7a5230")}
      {/* Flamme */}
      {!aus && (
        <g className="flamme">
          {px(31, 14, 5, 8, "#e0571c")}{px(32, 12, 3, 9, "#f58a1f")}{px(33, 10, 1, 10, "#ffd23f")}{px(32, 15, 3, 5, "#ffe98a")}
        </g>
      )}
      {!aus && [[-4, 0], [3, 0.6], [-1, 1.2]].map(([dx, d], i) => <rect key={i} className="funke" x={33} y={12} width={1} height={1} fill="#ffcf5a" style={{ ["--dx" as string]: `${dx}px`, animationDelay: `${d}s` }} />)}
    </svg>
  );
}
