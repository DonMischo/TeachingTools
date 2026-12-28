/** Aussehen von »Nobody«: immer dunkel, wie der Garten auf dem Beamer. Eigene Farben nur hier (Klassen `nb-`). */
export const FARBE = { grund: "#07110f", faden: "#5eead4", still: "#93c5fd", gold: "#fcd34d", schmerz: "#fda4af", matt: "#29433e", schrift: "#d9f5ee" };

export function NbStil() {
  return (
    <style>{`
      .nb-dunkel { background: radial-gradient(circle at 50% 40%, #0d211d, ${FARBE.grund} 70%); color: ${FARBE.schrift}; }
      .nb-voll { position: fixed; inset: 0; z-index: 90; }
      .nb-punkt { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; background: none; cursor: pointer; border-radius: 1.5rem; }
      .nb-punkt:focus-visible { outline: 3px solid ${FARBE.faden}; }
      .nb-kern { transform-box: fill-box; transform-origin: center; transition: transform .25s, fill .25s; }
      .nb-lauf { offset-rotate: 0deg; animation: nb-lauf .9s ease-in infinite; }
      @keyframes nb-lauf { from { transform: translate(var(--vx), var(--vy)); opacity: 1; } to { transform: translate(0, 0); opacity: .3; } }
      .nb-welle { transform-box: fill-box; transform-origin: center; animation: nb-auf .7s ease-out both; }
      @keyframes nb-auf { from { transform: scale(.5); opacity: .9; } to { transform: scale(2.4); opacity: 0; } }
      .nb-zu { transform-box: fill-box; transform-origin: center; animation: nb-zu 1.4s ease-in both; }
      @keyframes nb-zu { from { transform: scale(1.7); opacity: .2; } to { transform: scale(1); opacity: 1; } }
      .nb-gross { position: absolute; left: 50%; top: 50%; width: 60vmin; height: 60vmin; margin: -30vmin; border-radius: 50%; pointer-events: none; }
      .nb-gold { border: 1.4vmin solid ${FARBE.gold}; animation: nb-auf 1.6s ease-out both; }
      .nb-schmerz { border: 1.4vmin dashed ${FARBE.schmerz}; animation: nb-schmerz 1.4s ease-in both; }
      @keyframes nb-schmerz { from { transform: scale(2); opacity: .8; } to { transform: scale(.2); opacity: 0; } }
      .nb-nebel { position: absolute; inset: 0; background: #e7f3f0; opacity: 0; pointer-events: none; transition: opacity 1.2s; }
      .nb-nebel[data-an="true"] { opacity: .75; }
      .nb-leise { color: ${FARBE.schrift}; opacity: .7; }
      .nb-knopf { border: 1px solid ${FARBE.matt}; border-radius: .75rem; padding: .35rem .8rem; font-size: .85rem; font-weight: 700; color: ${FARBE.schrift}; background: rgb(255 255 255 / .06); }
      @media (prefers-reduced-motion: reduce) { .nb-lauf { animation: none; } }
    `}</style>
  );
}
