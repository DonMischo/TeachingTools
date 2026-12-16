/**
 * Pixel-Studio: gespeicherte Vektorformen. Eine Zelle (Ebene in einem Bild) mit Formen wird aus ihnen
 * gezeichnet (vektor.ts); die Pixel liegen trotzdem in `zellen`, so zeigt und exportiert alles wie bisher.
 */
export interface Knoten { x: number; y: number; /** in runden Formen: hier bleibt ein Knick */ ecke?: boolean }
/** `rand` und `fuell` sind Palettenwerte (0 = ohne) */
export interface Form { id: string; punkte: Knoten[]; zu: boolean; rund: boolean; rand: number; fuell: number }
/** je Ebenen-Id die Formen dieses Bildes, von unten nach oben */
export type Formen = Record<string, Form[]>;

export const MAX_FORMEN = 64;
export const MAX_KNOTEN = 200;

export const formKopie = (f: Form): Form => ({ ...f, punkte: f.punkte.map(k => ({ ...k })) });
export const formenKopie = (f: Formen): Formen => Object.fromEntries(Object.entries(f).map(([e, l]) => [e, l.map(formKopie)]));

const zahl = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-2048, Math.min(2048, Math.round(v))) : null);

/** gespeicherte Formen tolerant einlesen */
export function formenLesen(roh: unknown, farben: number): Formen | undefined {
  if (!roh || typeof roh !== "object") return undefined;
  const farbe = (v: unknown) => (typeof v === "number" && v >= 0 && v <= farben ? v | 0 : 0);
  const aus: Formen = {};
  for (const [ebene, liste] of Object.entries(roh as Record<string, unknown>)) {
    if (!Array.isArray(liste)) continue;
    const gut: Form[] = [];
    for (const f of liste.slice(0, MAX_FORMEN) as Partial<Form>[]) {
      const punkte = (Array.isArray(f?.punkte) ? f.punkte : []).slice(0, MAX_KNOTEN).flatMap(k => {
        const x = zahl(k?.x), y = zahl(k?.y);
        return x === null || y === null ? [] : [{ x, y, ...(k.ecke ? { ecke: true } : {}) }];
      });
      if (punkte.length) gut.push({ id: String(f.id ?? "").slice(0, 24), punkte, zu: !!f.zu, rund: !!f.rund, rand: farbe(f.rand), fuell: farbe(f.fuell) });
    }
    if (gut.length) aus[ebene] = gut;
  }
  return Object.keys(aus).length ? aus : undefined;
}
