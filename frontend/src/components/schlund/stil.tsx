/** Aussehen von »SCHLUND«: immer nachtschwarz mit Glut, in jedem Theme. Eigene Farben nur hier (Klassen `sl-`) und in lib/schlund. */
export const SlStil = () => (
  <style>{`
    .sl-feld { position: relative; overflow: hidden; background: rgb(2 3 9); color: rgb(244 242 255); color-scheme: dark; border-radius: 1.25rem; height: clamp(420px, calc(100dvh - 15rem), 860px); touch-action: none; user-select: none; -webkit-user-select: none; outline: none; }
    .sl-feld:focus-visible { box-shadow: 0 0 0 3px rgb(255 179 71); }
    .sl-feld:fullscreen { height: 100dvh; border-radius: 0; }
    .sl-bild { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .sl-spielt { cursor: crosshair; }
    .sl-titel { font-family: "Arial Black", "Roboto", system-ui, sans-serif; font-weight: 900; letter-spacing: .16em; line-height: .9; text-shadow: 0 0 18px rgb(255 150 50 / .75), 0 0 70px rgb(255 90 20 / .5); }
    .sl-schleier { background: radial-gradient(ellipse at center, rgb(2 3 9 / .72), rgb(2 3 9 / .35) 60%, transparent); }
    .sl-glas { background: rgb(8 9 24 / .62); border: 1px solid rgb(255 255 255 / .13); border-radius: 14px; backdrop-filter: blur(7px); }
    .sl-dicht { background: rgb(8 9 24 / .88); }
    .sl-leise { color: rgb(196 194 220); }
    .sl-knopf { min-height: 44px; padding: .55rem 1.1rem; border-radius: 999px; font-weight: 800; cursor: pointer; color: rgb(244 242 255); background: rgb(255 255 255 / .10); border: 1px solid rgb(255 255 255 / .22); }
    .sl-knopf:hover { background: rgb(255 255 255 / .2); } .sl-knopf:focus-visible { outline: 3px solid rgb(255 179 71); outline-offset: 2px; }
    .sl-knopf[data-voll="true"], .sl-knopf[aria-pressed="true"] { background: rgb(255 170 55); border-color: rgb(255 205 130); color: rgb(28 12 0); }
    .sl-schild { position: absolute; left: 0; top: 0; white-space: nowrap; font-size: 12px; font-weight: 700; text-shadow: 0 1px 4px rgb(0 0 0), 0 0 2px rgb(0 0 0); pointer-events: none; will-change: transform; }
    .sl-gefahr { color: rgb(255 150 140); } .sl-beute { color: rgb(130 232 255); } .sl-gleich { color: rgb(214 184 255); } .sl-ich { color: rgb(255 214 140); } .sl-schau { color: rgb(255 255 255); }
    .sl-jet { position: absolute; right: 1.1rem; bottom: 1.1rem; width: 92px; height: 92px; border-radius: 50%; font-weight: 900; color: rgb(214 232 255); background: radial-gradient(circle, rgb(90 150 255 / .55), rgb(30 50 140 / .35)); border: 2px solid rgb(150 190 255 / .7); touch-action: none; }
    .sl-jet[data-an="true"] { background: radial-gradient(circle, rgb(220 235 255), rgb(80 130 255 / .8)); color: rgb(6 14 48); }
    .sl-stick { position: absolute; width: 120px; height: 120px; margin: -60px 0 0 -60px; border-radius: 50%; border: 2px solid rgb(255 255 255 / .28); pointer-events: none; }
    .sl-stick > i { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; background: rgb(255 190 100 / .75); }
    .sl-auf { animation: sl-auf .45s cubic-bezier(.2,1.3,.4,1) both; } @keyframes sl-auf { from { opacity: 0; transform: scale(.8); } }
    @media (prefers-reduced-motion: reduce) { .sl-auf { animation: none; } }
    @media (pointer: fine) { .sl-jet { display: none; } }
  `}</style>
);
