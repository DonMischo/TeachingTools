/** Blatt »Skelett zusammensetzen«: der Stand einer Runde als reine Funktionen. */
type Runde = {
  /** Gemischte Reihenfolge der Stücke, die noch fehlen. */
  haufen: string[];
  /** In der Reihenfolge des Legens. */
  gesetzt: string[];
  /** Lag von Anfang an; zählt nicht mit. */
  start?: string;
  fehler: Record<string, number>;
};

export function anfang(ids: string[], start?: string, zufall: () => number = Math.random): Runde {
  const haufen = ids.filter(id => id !== start);
  for (let i = haufen.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [haufen[i], haufen[j]] = [haufen[j], haufen[i]];
  }
  return { haufen, gesetzt: start ? [start] : [], start, fehler: {} };
}

export function zug(r: Runde, id: string, richtig: boolean): Runde {
  return richtig
    ? { ...r, haufen: r.haufen.filter(h => h !== id), gesetzt: [...r.gesetzt, id] }
    : { ...r, fehler: { ...r.fehler, [id]: (r.fehler[id] ?? 0) + 1 } };
}

export function bilanz(r: Runde) {
  const eigene = r.gesetzt.filter(id => id !== r.start);
  return {
    gesamt: eigene.length + r.haufen.length,
    erste: eigene.filter(id => !r.fehler[id]).length,
    muehsam: eigene.filter(id => r.fehler[id]),
  };
}
