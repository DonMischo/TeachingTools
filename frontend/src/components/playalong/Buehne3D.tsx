"use client";
/**
 * Hülle um die 3D-Bühne (buehneSzene.ts): legt die Szene an, reicht ihr in
 * jedem Bild den aktuellen Zustand und setzt die Spur-Beschriftungen als HTML
 * darüber (scharf auf jedem Beamer). Ohne WebGL fällt sie auf die 2D-Spuren
 * zurück.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Stueck } from "@/lib/playalong/typen";
import { STUFEN_ICON, stimmFarbe } from "@/lib/playalong/typen";
import { indexiere, schlaegeSeit, type Index, type Transport } from "@/lib/playalong/zeit";
import { BuehneSzene, webglDa, type BildZustand } from "./buehneSzene";
import { Spur2D } from "./Spur2D";

export function Buehne3D({ stueck, transport, uhr, hervor = null, stumm, belegung, feuerwerk, children }: {
  stueck: Stueck | null;
  transport: Transport;
  uhr: () => number;
  hervor?: number | null;
  stumm: ReadonlySet<number>;
  /** je Stimme die Namen derer, die sie spielen */
  belegung?: Record<string, string[]>;
  /** Zähler: jede Erhöhung zündet ein Feuerwerk */
  feuerwerk?: number;
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const szene = useRef<BuehneSzene | null>(null);
  const idx = useMemo(() => (stueck ? indexiere(stueck) : new Map() as Index), [stueck]);
  const zustand = useRef<Omit<BildZustand, "u" | "laeuft">>({ stueck, idx, tr: transport, hervor, stumm });
  zustand.current = { stueck, idx, tr: transport, hervor, stumm };
  const uhrRef = useRef(uhr);
  uhrRef.current = uhr;
  const [ohneGl, setOhneGl] = useState(false);
  const [lagen, setLagen] = useState<{ spuren: { x: number; w: number }[]; y: number }>({ spuren: [], y: 0 });

  useEffect(() => {
    if (!webglDa()) { setOhneGl(true); return; }
    let s: BuehneSzene;
    try {
      s = new BuehneSzene(box.current!, () => {
        const z = zustand.current;
        const laeuft = z.tr.laeuft;
        return { ...z, laeuft, u: laeuft ? schlaegeSeit(z.tr, uhrRef.current()) : 0 };
      });
    } catch {
      setOhneGl(true);
      return;
    }
    s.onLayout = (spuren, y) => setLagen(alt =>
      JSON.stringify(alt) === JSON.stringify({ spuren, y }) ? alt : { spuren, y });
    szene.current = s;
    return () => { s.zu(); szene.current = null; };
  }, []);

  useEffect(() => { if (feuerwerk) szene.current?.feuerwerk(); }, [feuerwerk]);

  const alleSpuren = useMemo(() => stueck?.stimmen.map((_, i) => i) ?? [], [stueck]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#05010f] select-none">
      {ohneGl
        ? stueck && <Spur2D stueck={stueck} idx={idx} transport={transport} uhr={uhr} stimmen={alleSpuren} vor={6} />
        : <div ref={box} className="absolute inset-0" />}
      {!ohneGl && stueck && lagen.spuren.map((l, i) => {
        const st = stueck.stimmen[i];
        if (!st) return null;
        const farbe = stimmFarbe(st, i);
        const leute = belegung?.[st.id] ?? [];
        const gedimmt = (hervor != null && hervor !== i) || stumm.has(i);
        return (
          <div key={st.id} className="absolute -translate-x-1/2 text-center pointer-events-none transition-opacity"
            style={{ left: l.x, top: lagen.y + 18, width: Math.max(60, l.w * 1.05), opacity: gedimmt ? 0.4 : 1 }}>
            <div className="mx-auto inline-block rounded-full px-2.5 py-0.5 text-[clamp(10px,1.1vw,16px)] font-black text-white shadow-lg truncate max-w-full"
              style={{ background: `${farbe}cc`, boxShadow: `0 0 18px ${farbe}88` }}>
              {st.name}
            </div>
            <div className="text-[clamp(8px,0.8vw,12px)] text-white/70 mt-0.5">
              {STUFEN_ICON[st.stufe]}{leute.length > 0 && ` · ${leute.length} 👤`}
            </div>
          </div>
        );
      })}
      {children}
    </div>
  );
}
