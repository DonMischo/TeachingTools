/** Eine Reihe Chips, von denen einer gewählt ist (Körperregion, Blickrichtung). */
export function Chips<T extends { id: string; name: string }>({ werte, wert, onWahl }: {
  werte: T[]; wert: T; onWahl: (w: T) => void;
}) {
  return werte.map(w => (
    <button key={w.id} type="button" onClick={() => onWahl(w)} aria-pressed={w === wert}
      className={`chip min-h-10 ${w === wert ? "chip-on" : ""}`}>
      {w.name}
    </button>
  ));
}
