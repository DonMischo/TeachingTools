"use client";
import { useCallback, useEffect, useState } from "react";
import { EBENEN, frei, icePos, punkteIce, schritt, start, type Zug } from "@/lib/hacking/ice";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const TASTEN: Record<string, Zug> = {
  ArrowUp: "hoch", w: "hoch", W: "hoch", ArrowDown: "runter", s: "runter", S: "runter",
  ArrowLeft: "links", a: "links", A: "links", ArrowRight: "rechts", d: "rechts", D: "rechts", " ": "warten",
};

export default function IceLauf({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const [ebene, setEbene] = useState(0);
  const [z, setZ] = useState(() => start(EBENEN[0]));
  const [punkte, setPunkte] = useState(0);
  const [tode, setTode] = useState(0);
  const { erg, melde } = useEnde(onEnde);
  const e = EBENEN[ebene];
  const eis = icePos(e, z.t), naechste = icePos(e, z.t + 1);

  const zieh = useCallback((zug: Zug) => { if (!erg) setZ(s => schritt(e, s, zug)); }, [e, erg]);
  useEffect(() => {
    const f = (ev: KeyboardEvent) => { const zug = TASTEN[ev.key]; if (zug) { ev.preventDefault(); zieh(zug); } };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [zieh]);

  const weiter = () => {
    const neu = punkte + punkteIce(z);
    if (ebene === EBENEN.length - 1) { setPunkte(neu); melde(true, Math.max(50, neu - tode * 50), `Alle ${EBENEN.length} Ebenen durchquert, ${tode} Mal erwischt.`); return; }
    setPunkte(neu); setEbene(ebene + 1); setZ(start(EBENEN[ebene + 1]));
  };
  const nochmal = () => setZ(start(e));
  const dazu = (x: number, y: number) => {
    // Neu starten nach Tod zählt; Klick auf ein Nachbarfeld bewegt
    const dx = x - z.x, dy = y - z.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    zieh(dx === 1 ? "rechts" : dx === -1 ? "links" : dy === 1 ? "runter" : "hoch");
  };
  useEffect(() => { if (z.tot) setTode(t => t + 1); }, [z.tot]);

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap">
        <span>EBENE {ebene + 1}/{EBENEN.length}: {e.name.toUpperCase()}</span><span>ZÜGE {z.zuege}</span><span>DATEN {z.daten.length}</span><span>PUNKTE {punkte}</span>
      </div>
      <p className="text-sm opacity-80">{e.text}</p>
      <div className="hx-box p-3 self-start max-w-full overflow-x-auto">
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${e.raster[0].length}, 2.6rem)` }}>
          {e.raster.map((zeile, y) => [...zeile].map((c, x) => {
            const wand = !frei(e, x, y);
            const ich = z.x === x && z.y === y;
            const i = eis.findIndex(p => p[0] === x && p[1] === y);
            const geist = naechste.some(p => p[0] === x && p[1] === y);
            const hol = c === "D" && !z.daten.includes(`${x},${y}`);
            return (
              <button key={`${x}-${y}`} onClick={() => dazu(x, y)} disabled={wand} tabIndex={-1} aria-label={ich ? "Du" : i >= 0 ? "ICE" : c === "Z" ? "Host" : hol ? "Daten" : "Feld"}
                className={`hx-feld h-10 text-lg ${wand ? "weg" : ""} ${ich ? "an" : ""}`}
                style={wand ? { background: "#02090c", borderColor: "transparent" } : i >= 0 ? { background: "#4b0f31", boxShadow: "0 0 14px #ff3fa8", borderColor: "#ff3fa8" } : undefined}>
                {ich ? "◉" : i >= 0 ? "🧊" : geist ? <span style={{ color: "#ff3fa8" }} className="opacity-70">◌</span> : c === "Z" ? <span className="hx-glow">⌂</span> : hol ? <span style={{ color: "#7ff5a0" }}>◈</span> : ""}
              </button>
            );
          }))}
        </div>
      </div>
      <div className="flex gap-2 flex-wrap items-center">
        <div className="grid grid-cols-3 gap-1 w-36" aria-label="Steuerung">
          <span /><button className="hx-btn" onClick={() => zieh("hoch")} aria-label="hoch">▲</button><span />
          <button className="hx-btn" onClick={() => zieh("links")} aria-label="links">◀</button>
          <button className="hx-btn" onClick={() => zieh("warten")} aria-label="warten">●</button>
          <button className="hx-btn" onClick={() => zieh("rechts")} aria-label="rechts">▶</button>
          <span /><button className="hx-btn" onClick={() => zieh("runter")} aria-label="runter">▼</button><span />
        </div>
        <span className="hx-mono text-xs opacity-70">Pfeiltasten/WASD · Leertaste wartet · ◌ = nächstes Feld eines Wächters</span>
      </div>
      {z.tot && !erg && (
        <div className="hx-box p-3 flex gap-3 items-center flex-wrap" role="status" style={{ ["--hx" as string]: "#ff3b5c" }}>
          <span className="hx-mono hx-glow font-black">ERWISCHT</span><button className="hx-btn" onClick={nochmal}>↻ Ebene neu</button>
        </div>
      )}
      {z.geschafft && !erg && (
        <div className="hx-box p-3 flex gap-3 items-center flex-wrap" role="status">
          <span className="hx-mono hx-glow font-black">HOST ERREICHT +{punkteIce(z)}</span><button className="hx-btn" onClick={weiter}>{ebene === EBENEN.length - 1 ? "Abschließen" : "Nächste Ebene ▶"}</button>
        </div>
      )}
      {!erg && !z.geschafft && <button className="hx-btn self-start" onClick={() => melde(punkte > 0, Math.max(0, punkte - tode * 50), `Abgebrochen nach ${ebene} geschafften Ebenen.`)}>Aufgeben</button>}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
