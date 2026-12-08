"use client";
/**
 * Begehbare Regionskarte von oben. Die Karte ist ein fertiges Bild (scripts/bestiarium/karte_malen.py),
 * das Raster sagt, wo man gehen kann. Steuerung: Pfeile/WASD, Klick auf ein Feld (Weg entlang der Gänge),
 * Enter/E/Leertaste spricht an, was daneben steht. Gegenstände hebt man im Vorbeigehen auf.
 * Scheue Wesen (Tarnung 8–9) zeigen sich erst als Funkeln und werden sichtbar, wenn man nah herankommt.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Sprite } from "@/components/challenge/pixel/Sprite";
import { Passend } from "@/components/challenge/pixel/Passend";
import { THEMES } from "@/lib/challenge/themes";
import { wenigerBewegung } from "@/lib/challenge/bewegung";
import { begehbar, weg, type Punkt, type RegionKarte } from "@/lib/bestiarium/welt";

const T = 32; // Feld auf der Bühne (16-px-Kachel × 2)
const VB = 21, VH = 13;
const SCHRITT_MS = 150;

export type WeltObjekt = {
  id: string;
  p: Punkt;
  /** blockiert das Feld; ansprechen mit Enter oder Klick */
  art: "wesen" | "person" | "ding";
  label: string;
  render(nah: boolean): ReactNode;
};

type Blick = "links" | "rechts" | "hoch" | "runter";
const RICHTUNG: Record<string, [number, number]> = {
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
};
const BLICK: Record<Blick, [number, number]> = { links: [-1, 0], rechts: [1, 0], hoch: [0, -1], runter: [0, 1] };
const klemme = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const nebenan = (a: Punkt, b: Punkt) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;

export default function Welt({ karte, objekte, onAnsprechen, onAufheben, pausiert, start, onPos }: {
  karte: RegionKarte; objekte: WeltObjekt[];
  onAnsprechen(id: string): void; onAufheben(id: string): void;
  pausiert: boolean; start?: Punkt; onPos?(p: Punkt): void;
}) {
  const sp = THEMES.klassisch.spieler;
  const [pos, setPos] = useState<Punkt>(start ?? karte.start);
  const [dir, setDir] = useState<Blick>("runter");
  const [geht, setGeht] = useState(false);
  const [route, setRoute] = useState<Punkt[]>([]);
  const ziel = useRef<string | null>(null);
  const ruhig = useMemo(wenigerBewegung, []);
  const aktuell = useRef({ objekte, onAnsprechen, onAufheben, onPos });
  aktuell.current = { objekte, onAnsprechen, onAufheben, onPos };

  const besetzt = useMemo(() => new Set(objekte.filter(o => o.art !== "ding").map(o => `${o.p[0]},${o.p[1]}`)), [objekte]);
  const frei = (p: Punkt) => begehbar(karte, p) && !besetzt.has(`${p[0]},${p[1]}`);

  useEffect(() => {
    if (!geht) return;
    const t = setTimeout(() => setGeht(false), SCHRITT_MS + 100);
    return () => clearTimeout(t);
  }, [geht, pos]);

  const gehe = (p: Punkt) => {
    setDir(p[0] !== pos[0] ? (p[0] < pos[0] ? "links" : "rechts") : p[1] < pos[1] ? "hoch" : "runter");
    setPos(p); setGeht(true);
    aktuell.current.onPos?.(p);
    const ding = aktuell.current.objekte.find(o => o.art === "ding" && o.p[0] === p[0] && o.p[1] === p[1]);
    if (ding) aktuell.current.onAufheben(ding.id);
  };

  const ansprechbar = (): WeltObjekt | undefined => {
    const os = aktuell.current.objekte.filter(o => o.art !== "ding");
    const [bx, by] = BLICK[dir];
    return os.find(o => o.p[0] === pos[0] + bx && o.p[1] === pos[1] + by) ?? os.find(o => nebenan(o.p, pos));
  };
  const nah = pausiert ? undefined : ansprechbar();

  const zuObjekt = (o: WeltObjekt) => {
    if (o.art === "ding" || !nebenan(o.p, pos)) {
      ziel.current = o.art === "ding" ? null : o.id;
      setRoute(weg(karte, pos, o.p, besetzt));
      return;
    }
    setDir(o.p[0] !== pos[0] ? (o.p[0] < pos[0] ? "links" : "rechts") : o.p[1] < pos[1] ? "hoch" : "runter");
    aktuell.current.onAnsprechen(o.id);
  };

  // Lauf entlang der Route; am Ende ggf. das Ziel ansprechen
  useEffect(() => {
    if (pausiert) return;
    if (!route.length) {
      const id = ziel.current;
      const o = id ? aktuell.current.objekte.find(x => x.id === id) : undefined;
      ziel.current = null;
      if (o && nebenan(o.p, pos)) aktuell.current.onAnsprechen(o.id);
      return;
    }
    if (ruhig) { setRoute([]); gehe(route[route.length - 1]); return; }
    const t = setTimeout(() => {
      const [p, ...rest] = route;
      if (!frei(p)) { setRoute([]); return; }
      setRoute(rest); gehe(p);
    }, SCHRITT_MS);
    return () => clearTimeout(t);
  }, [route, pausiert]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tastatur
  const tasten = useRef<(e: KeyboardEvent) => void>(() => {});
  tasten.current = (e: KeyboardEvent) => {
    if (pausiert) return;
    const el = e.target as HTMLElement | null;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === "enter" || k === "e" || k === " ") {
      const o = ansprechbar();
      if (o) { e.preventDefault(); aktuell.current.onAnsprechen(o.id); }
      return;
    }
    const r = RICHTUNG[k];
    if (!r) return;
    e.preventDefault();
    setRoute([]); ziel.current = null;
    const p: Punkt = [pos[0] + r[0], pos[1] + r[1]];
    if (frei(p)) gehe(p);
    else setDir(r[0] ? (r[0] < 0 ? "links" : "rechts") : r[1] < 0 ? "hoch" : "runter");
  };
  useEffect(() => {
    let letzter = 0;
    const runter = (e: KeyboardEvent) => {
      if (e.repeat && Date.now() - letzter < SCHRITT_MS) return;
      letzter = Date.now();
      tasten.current(e);
    };
    window.addEventListener("keydown", runter);
    return () => window.removeEventListener("keydown", runter);
  }, []);

  // Kamera folgt der Figur, bleibt in der Karte
  const kx = klemme(pos[0] - Math.floor(VB / 2), 0, karte.breite - VB);
  const ky = klemme(pos[1] - Math.floor(VH / 2), 0, karte.hoehe - VH);
  const bewegung = ruhig ? undefined : `${SCHRITT_MS}ms linear`;

  const klickFeld = (e: React.MouseEvent<HTMLDivElement>) => {
    if (pausiert) return;
    const r = e.currentTarget.getBoundingClientRect();
    const f = r.width / (karte.breite * T); // Passend kann verkleinern
    const p: Punkt = [Math.floor((e.clientX - r.left) / f / T), Math.floor((e.clientY - r.top) / f / T)];
    const o = objekte.find(x => x.p[0] === p[0] && x.p[1] === p[1]);
    if (o) { zuObjekt(o); return; }
    if (!begehbar(karte, p)) return;
    ziel.current = null;
    setRoute(weg(karte, pos, p, besetzt));
  };

  const lauf = sp.laufen[dir] ?? sp.laufen.rechts;
  const sh = sp.frameH * 2;
  const sortiert = [...objekte].sort((a, b) => a.p[1] - b.p[1]);

  return (
    <div className="flex flex-col gap-2">
      <Passend breite={VB * T} hoehe={VH * T}>
        <div className="relative overflow-hidden rounded-xl border border-line select-none" style={{ width: VB * T, height: VH * T, background: "#3a7d2c" }}
          role="application" aria-label="Karte">
          <div className="absolute left-0 top-0" style={{ transform: `translate(${-kx * T}px, ${-ky * T}px)`, transition: bewegung && `transform ${bewegung}` }}>
            <div onClick={klickFeld} style={{ width: karte.breite * T, height: karte.hoehe * T, backgroundImage: `url(${karte.bild})`, backgroundSize: "100% 100%", imageRendering: "pixelated", cursor: "pointer" }} />
            {sortiert.map(o => {
              const istNah = nah?.id === o.id;
              return (
                <button key={o.id} type="button" aria-label={o.label} title={o.label} onClick={() => !pausiert && zuObjekt(o)}
                  data-nah={istNah || undefined}
                  className="absolute flex items-end justify-center focus-visible:outline-2 focus-visible:outline-accent"
                  style={{ left: o.p[0] * T - T / 2, top: o.p[1] * T - T, width: 2 * T, height: 2 * T, zIndex: o.p[1] }}>
                  {o.render(istNah)}
                  {istNah && <span className="absolute -top-4 left-1/2 -translate-x-1/2 rounded bg-surface/90 px-1.5 text-[11px] font-semibold text-fg shadow whitespace-nowrap">{o.label} · ⏎</span>}
                </button>
              );
            })}
            <div className="absolute pointer-events-none" aria-label="Spielfigur" role="img" data-feld={`${pos[0]},${pos[1]}`}
              style={{ left: 0, top: 0, zIndex: pos[1], transform: `translate(${pos[0] * T}px, ${pos[1] * T - (sh - T) + (sp.fuss ?? 0) * 2}px)`, transition: bewegung && `transform ${bewegung}` }}>
              <Sprite src={sp.src} frame={lauf[0]} scale={2} animation={geht ? { frames: lauf, fps: 8 } : undefined} />
            </div>
          </div>
        </div>
      </Passend>
      <div className="flex flex-wrap items-center gap-2">
        {([["Nach links", "←", [-1, 0]], ["Nach oben", "↑", [0, -1]], ["Nach unten", "↓", [0, 1]], ["Nach rechts", "→", [1, 0]]] as const).map(([l, z, r]) => (
          <button key={l} className="btn-secondary w-10" aria-label={l} disabled={pausiert}
            onClick={() => { const p: Punkt = [pos[0] + r[0], pos[1] + r[1]]; setRoute([]); if (frei(p)) gehe(p); }}>{z}</button>
        ))}
        <button className="btn-secondary" disabled={!nah} onClick={() => nah && aktuell.current.onAnsprechen(nah.id)}>
          💬 {nah ? nah.label : "…"} <span className="text-muted text-xs">(Enter)</span>
        </button>
      </div>
    </div>
  );
}
