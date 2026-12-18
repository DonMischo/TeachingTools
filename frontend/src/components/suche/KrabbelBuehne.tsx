"use client";
/** Bühne für den Crawler: die 3D-Szene (krabbelSzene.ts) samt Sprechblase; ohne WebGL das flache Netzbild. */
import { useEffect, useMemo, useRef, useState } from "react";
import { BREITE, HOEHE, platziere } from "@/lib/suche/layout";
import { SEITEN } from "@/lib/suche/netz";
import NetzBild, { type Zustand } from "./NetzBild";
import { KrabbelSzene, webglDa, type KnotenInfo } from "./krabbelSzene";

const ZAHL = { unbekannt: 0, entdeckt: 1, besucht: 2 } as const;
const MASS = 38;   // Bildpunkte des flachen Plans je Szeneneinheit

export default function KrabbelBuehne({ zustand, aktuell, von, dauer, worte }: {
  zustand: (id: string) => Zustand; aktuell: string | null; von: string | null;
  /** Sekunden für den Weg zur nächsten Seite; 0 = ohne Bewegung */
  dauer: number;
  /** Stichwörter des Crawlers zur aktuellen Seite */
  worte: string[];
}) {
  const halter = useRef<HTMLDivElement>(null);
  const blase = useRef<HTMLDivElement>(null);
  const szene = useRef<KrabbelSzene | null>(null);
  const [flach, setFlach] = useState(false);
  const knoten = useMemo<KnotenInfo[]>(() => {
    const ort = platziere(SEITEN);
    return SEITEN.map(s => {
      const o = ort.get(s.id)!;
      // Die zwei Waisen stehen im flachen Plan ganz in den Ecken; auf der Bühne rücken sie etwas heran
      const nah = s.id.startsWith("wa-") ? 0.84 : 1;
      return { id: s.id, x: ((o.x - BREITE / 2) / MASS) * nah, z: ((o.y - HOEHE / 2) / MASS) * nah, gruppe: s.id.slice(0, 2), anzeige: !!s.anzeige };
    });
  }, []);

  useEffect(() => {
    if (!webglDa() || !halter.current) { setFlach(true); return; }
    try {
      szene.current = new KrabbelSzene(halter.current, knoten, SEITEN.flatMap(s => s.links.map(l => [s.id, l] as [string, string])));
      szene.current.blase = blase.current;
    } catch { setFlach(true); return; }
    return () => { szene.current?.entsorgen(); szene.current = null; };
  }, [knoten]);

  // Nur ein neuer Stand geht an die Szene: Sie beendet dabei die laufende Reise des Crawlers.
  const stand = SEITEN.map(s => ZAHL[zustand(s.id)]).join("");
  useEffect(() => {
    szene.current?.setze({ stand: new Map(SEITEN.map((s, i) => [s.id, Number(stand[i]) as 0 | 1 | 2])), aktuell, von, dauer });
  }, [stand, aktuell]); // eslint-disable-line react-hooks/exhaustive-deps

  const erklaerung = (teile: string[]) => (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-xs text-muted" aria-label="Zeichenerklärung">{teile.map(t => <li key={t}>{t}</li>)}</ul>
  );
  if (flach) return (
    <div className="mx-auto w-full max-w-xl">
      <NetzBild zustand={zustand} aktuell={aktuell} />
      {erklaerung(["gestrichelt: unbekannt", "dicker Rand: bekannt, noch nicht besucht", "gefüllt: besucht", "€: Anzeige"])}
    </div>
  );
  return (
    <div className="min-w-0">
    <div ref={halter} className="relative h-[300px] sm:h-[340px] w-full overflow-hidden rounded-2xl border border-line" style={{ background: "#070b18" }}
      role="img" aria-label="Das Netz in 3D: Blätter sind Seiten, Lichtfäden sind Links, der Käfer ist der Crawler">
      <div ref={blase} data-da="0" className="su-blase pointer-events-none absolute left-0 top-0" aria-hidden>
        <div className="flex max-w-[15rem] -translate-x-1/2 -translate-y-full flex-wrap justify-center gap-1">
          {worte.map(w => <span key={w} className="rounded-full px-2 py-0.5 text-[11px] font-black whitespace-nowrap" style={{ background: "rgba(8,14,32,.86)", color: "#a5f3fc", border: "1px solid rgba(125,249,255,.55)" }}>{w}</span>)}
        </div>
      </div>
    </div>
    {erklaerung(["dunkles Blatt: unbekannt", "Blatt mit Ring: bekannt, noch nicht besucht", "leuchtendes Blatt: besucht", "Münze: Anzeige", "Lichtpunkte: Links, denen der Crawler schon gefolgt ist"])}
    </div>
  );
}
