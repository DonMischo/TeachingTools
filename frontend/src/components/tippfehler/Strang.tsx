"use client";
/** Ein Strang läuft durch die Nadel, vier Tasten stricken den Partner. Verrät nichts, bis der Strang durch ist. */
import { useEffect, useRef, useState } from "react";
import { BASEN, auswerten, dauer, neuerLauf, partnerstrang, tippe, type Abschrift, type Base, type Lauf } from "@/lib/tippfehler/abschrift";
import { BAND_H, KACHEL_B, band, decke } from "@/lib/tippfehler/muster";
import { strickmaschine } from "@/lib/tippfehler/wolle";
import { wenigerBewegung } from "@/lib/bausteine/bewegung";
import { steinStil, type Steine } from "./stil";

const VORLAUF_MS = 3000, NADEL_BEI = 0.36;

export function Strang({ gen, soll, takt, nr, von, tasten, fertig, aufhoeren }: {
  gen: string; soll: string; takt: number; nr: number; von: number; tasten: Steine;
  fertig: (a: Abschrift, getippt: boolean) => void; aufhoeren: () => void;
}) {
  const leinwand = useRef<HTMLCanvasElement>(null), nadel = useRef<SVGSVGElement>(null);
  const lauf = useRef<Lauf>(neuerLauf(soll, takt)), start = useRef(0);
  const melde = useRef(fertig);
  useEffect(() => { melde.current = fertig; });
  const [versuch, setVersuch] = useState(0), [zaehler, setZaehler] = useState(3), [unterbrochen, setUnterbrochen] = useState(false);
  const [an, setAn] = useState<Base | null>(null);

  // Der Lauf hängt an der Uhr, das Bild nur daran, wie schnell das Gerät zeichnet.
  useEffect(() => {
    if (unterbrochen) return;
    const l = lauf.current = neuerLauf(soll, takt);
    start.current = performance.now() + VORLAUF_MS;
    const uhren = [2, 1, 0].map(n => setTimeout(() => setZaehler(n), VORLAUF_MS - n * 1000));
    uhren.push(setTimeout(() => melde.current(auswerten(l, gen), l.zuletzt !== null), VORLAUF_MS + dauer(l)));
    const weg = () => { if (document.hidden) setUnterbrochen(true); };
    document.addEventListener("visibilitychange", weg);
    return () => { uhren.forEach(clearTimeout); document.removeEventListener("visibilitychange", weg); };
  }, [gen, soll, takt, versuch, unterbrochen]);

  useEffect(() => {
    const el = leinwand.current;
    const m = el && strickmaschine(el, band(partnerstrang(soll)), decke());
    if (!el || !m) return;
    const ruhig = wenigerBewegung();
    let r = 0;
    const bild = () => {
      r = requestAnimationFrame(bild);
      const b = el.clientWidth, h = el.clientHeight;
      if (!b || !h) return;
      const stich = Math.min(b / (5.4 * KACHEL_B), h / (BAND_H + 8)), genau = (performance.now() - start.current) / takt;
      const p = ruhig ? Math.floor(genau) + 0.5 : genau, spalte = p * KACHEL_B, y = (h / stich - BAND_H) / 2 + 1;
      m.zeig({ stich, x: (b * NADEL_BEI) / stich - spalte, y, nadel: spalte });
      const n = nadel.current;
      if (n) { n.style.width = `${stich * 13}px`; n.style.left = `${b * NADEL_BEI - stich * 6.5}px`; n.style.top = `${(y - 3) * stich}px`; }
    };
    bild();
    return () => { cancelAnimationFrame(r); m.beende(); };
  }, [soll, takt]);

  const druecke = (b: Base) => {
    if (unterbrochen) return;
    const t = performance.now() - start.current;
    tippe(lauf.current, b, t);
    if (!wenigerBewegung()) nadel.current?.animate?.([{ transform: "none" }, { transform: "translateY(7px)" }, { transform: "none" }], 130);
  };
  const druck = useRef(druecke);
  useEffect(() => { druck.current = druecke; });
  useEffect(() => {
    const zu = (e: KeyboardEvent) => {
      const b = e.key.toUpperCase() as Base;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !BASEN.includes(b)) return;
      druck.current(b); setAn(b);
    };
    const auf = () => setAn(null);
    window.addEventListener("keydown", zu); window.addEventListener("keyup", auf);
    return () => { window.removeEventListener("keydown", zu); window.removeEventListener("keyup", auf); };
  }, []);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center justify-between gap-3 px-4 py-2" style={{ color: "#fff6e3" }}>
        <p className="tf-wort text-xl">Strang {nr} von {von}</p>
        <button type="button" className="tf-still" onClick={aufhoeren}>Aufhören</button>
      </div>
      <div className="relative flex-1 min-h-[220px] overflow-hidden">
        <canvas ref={leinwand} role="img" aria-label="Der Strang läuft von rechts durch die Nadel" className="absolute inset-0 w-full h-full" />
        <svg ref={nadel} viewBox="0 0 130 330" className="absolute pointer-events-none" aria-hidden="true" style={{ filter: "drop-shadow(0 5px 4px rgb(0 0 0 / .45))" }}>
          <defs><linearGradient id="tf-stahl"><stop offset="0" stopColor="#7f8a91" /><stop offset=".3" stopColor="#f4f8fa" /><stop offset=".6" stopColor="#b3bec4" /><stop offset="1" stopColor="#5f6a71" /></linearGradient></defs>
          <path fillRule="evenodd" fill="url(#tf-stahl)" d="M65 0C100 0 124 18 124 50V122C124 150 82 158 74 180L66 330H64L56 180C48 158 6 150 6 122V50C6 18 30 0 65 0ZM65 16C38 16 17 30 17 52V120C17 140 45 146 65 146S113 140 113 120V52C113 30 92 16 65 16Z" />
        </svg>
        {zaehler > 0 && !unterbrochen && <p className="tf-wort tf-etikett absolute right-4 top-3 text-3xl" role="status">{zaehler}</p>}
        {unterbrochen && (
          <div className="tf-etikett absolute inset-x-4 top-6 text-center" role="alert">
            <p className="font-bold mb-3">Der Strang wurde unterbrochen. Er zählt nicht.</p>
            <button type="button" className="tf-knopf" onClick={() => { setZaehler(3); setUnterbrochen(false); setVersuch(v => v + 1); }}>Noch einmal von vorn</button>
          </div>
        )}
      </div>
      <p className="text-center font-bold py-2" style={{ color: "#fff6e3" }}>Tippe den Partner: A und T, C und G</p>
      <div className="grid grid-cols-2 gap-4 px-5 pb-6 pt-1 w-full max-w-md mx-auto select-none">
        {BASEN.map(b => (
          <button key={b} type="button" aria-label={b} className="tf-taste h-[clamp(84px,15vh,130px)]" data-an={an === b}
            style={{ backgroundColor: steinStil(b).backgroundColor }}
            onPointerDown={e => { e.preventDefault(); druecke(b); }}
            onKeyDown={e => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); druecke(b); } }}
            onContextMenu={e => e.preventDefault()}>
            <span className="absolute inset-0 rounded-[20px] overflow-hidden flex items-center justify-center pointer-events-none">
              {tasten[b] ? <span className="absolute inset-0" style={{ backgroundImage: `url(${tasten[b]})`, backgroundSize: "cover", backgroundPosition: "center" }} /> : <span className="tf-wort text-5xl">{b}</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
