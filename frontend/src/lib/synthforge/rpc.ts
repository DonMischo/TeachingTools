/**
 * Die Klangrechnung läuft in einem Worker, nicht im Seitenthread: Ein ganzes Stück zu mischen
 * dauert Sekunden. Der Worker entsteht erst beim ersten Aufruf (nicht beim Import: Next rendert
 * Seiten auch auf dem Server) und wird beim Verlassen der Sim beendet.
 */
import type { Stereo } from "./core";

type Fortschritt = (anteil: number, label: string) => void;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Wartend = { resolve: (v: any) => void; reject: (e: Error) => void; fortschritt?: Fortschritt };

let worker: Worker | null = null;
let naechste = 1;
const wartend = new Map<number, Wartend>();

function starte(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (e: MessageEvent) => {
    const m = e.data;
    const p = wartend.get(m.id);
    if (!p) return;
    if (m.progress !== undefined) { p.fortschritt?.(m.progress, m.label); return; }
    wartend.delete(m.id);
    if (m.error) p.reject(new Error(m.error));
    else p.resolve(m.result);
  };
  worker = w;
  return w;
}

export type Gerendert<T = object> = T & { l: Float32Array; r: Float32Array; sr: number };

export function rechne<T = unknown>(art: string, p: unknown, fortschritt?: Fortschritt): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = naechste++;
    wartend.set(id, { resolve, reject, fortschritt });
    starte().postMessage({ id, type: art, p });
  });
}

/** Beendet den Worker; offene Aufträge scheitern. Der nächste Aufruf startet einen neuen. */
export function beendeRechner(): void {
  worker?.terminate();
  worker = null;
  for (const p of wartend.values()) p.reject(new Error("abgebrochen"));
  wartend.clear();
}

export const alsStereo = (r: Gerendert): Stereo => ({ l: r.l, r: r.r, sr: r.sr });
