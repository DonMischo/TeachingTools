"use client";
/**
 * Erfolge in »Digitale Bilder«: `ErfolgsMelder` legt um die Sim einen Kontext, über den Blätter
 * Fortschritt merken (`useBilderErfolg`), und zeigt neu erreichte Erfolge kurz unten rechts.
 * `ErfolgeBlatt` ist das Blatt »🏆 Erfolge«. Rechnung und Speicher: lib/bilder/erfolge.ts.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { ERFOLGE, lade, ladeSterne, merke, type Erfolg, type Stand, type Werte } from "@/lib/bilder/erfolge";

type Merken = (f?: (s: Stand) => Stand) => void;
const Kontext = createContext<Merken>(() => {});
/** Außerhalb der Sim (z. B. Farbmodelle als TaskCrawler-Station) tut das nichts. */
export const useBilderErfolg = () => useContext(Kontext);

export function ErfolgsMelder({ children }: { children: ReactNode }) {
  const [neu, setNeu] = useState<Erfolg[]>([]);
  useEffect(() => {
    if (!neu.length) return;
    const t = setTimeout(() => setNeu([]), 4500);
    return () => clearTimeout(t);
  }, [neu]);
  const merken = useCallback<Merken>(f => {
    const n = merke(f);
    if (n.length) setNeu(alt => [...alt, ...n]);
  }, []);
  return (
    <Kontext.Provider value={merken}>
      {children}
      {neu.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2" role="status">
          {neu.map(e => (
            <div key={e.id} className="card px-4 py-3 shadow-xl border-line-active flex items-center gap-3 animate-[pulse_1s_ease-in-out_1]">
              <span className="text-3xl">{e.icon}</span>
              <span><span className="text-xs text-muted block">Erfolg erreicht</span><b>{e.name}</b></span>
            </div>
          ))}
        </div>
      )}
    </Kontext.Provider>
  );
}

export function ErfolgeBlatt() {
  const [w, setW] = useState<Werte | null>(null);
  useEffect(() => setW({ stand: lade(), sterne: ladeSterne() }), []);
  if (!w) return null;
  const gruppen = [...new Set(ERFOLGE.map(e => e.gruppe))];
  const zahl = ERFOLGE.filter(e => e.wert(w) >= e.ziel).length;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{zahl} von {ERFOLGE.length} Erfolgen erreicht.</p>
      {gruppen.map(g => (
        <div key={g} className="card p-4 flex flex-col gap-3">
          <h3 className="font-black">{g}</h3>
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))" }}>
            {ERFOLGE.filter(e => e.gruppe === g).map(e => {
              const wert = Math.min(e.wert(w), e.ziel), ok = wert >= e.ziel;
              return (
                <div key={e.id} className={`rounded-xl border p-3 flex gap-3 items-center ${ok ? "border-line-active bg-surface-hover" : "border-line opacity-80"}`}>
                  <span className={`text-3xl ${ok ? "" : "grayscale opacity-50"}`}>{e.icon}</span>
                  <span className="flex-1 flex flex-col gap-1">
                    <b className="text-sm">{e.name}</b>
                    <span className="text-xs text-muted">{e.text}</span>
                    {e.ziel > 1 && <>
                      <span className="h-1.5 rounded-full bg-page overflow-hidden"><span className="block h-full bg-accent" style={{ width: `${(wert / e.ziel) * 100}%` }} /></span>
                      <span className="text-[11px] text-muted tabular-nums">{wert} / {e.ziel}</span>
                    </>}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-xs text-muted">Der Stand liegt in diesem Browser; alle Erfolge aller Werkzeuge stehen auch unter »Erfolge« in der Seitenleiste.</p>
    </div>
  );
}
