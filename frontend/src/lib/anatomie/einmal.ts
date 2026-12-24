/** Lädt je Kennung nur einmal; ein Fehlschlag wird vergessen. */
export function einmal<T>(lade: (id: string) => Promise<T>) {
  const fertig = new Map<string, Promise<T>>();
  return (id: string): Promise<T> => {
    let b = fertig.get(id);
    if (!b) {
      b = lade(id);
      fertig.set(id, b);
      // Ohne Netz gescheitert: beim nächsten Mal neu versuchen.
      b.catch(() => fertig.delete(id));
    }
    return b;
  };
}
