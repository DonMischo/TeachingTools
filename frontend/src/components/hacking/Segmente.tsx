"use client";
import { useRef, useState } from "react";
import {
  EBENEN, FARBEN, LADUNG_FUER_UMFAERBEN, NAMEN, fortschritt, neu, punkteEbene, tausch, umfaerben, virenAnzahl, zielText, type Brett,
} from "@/lib/hacking/segmente";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, type Erg, type SpielProps } from "./Konsole";

const FORM = ["◆", "●", "▲", "■"];
const STUFE = ["", "I", "II", "III", "IV", "V"];

export default function Segmente({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const r = useRef(zufall(neuerSeed()));
  const [ebene, setEbene] = useState(0);
  const [brett, setBrett] = useState<Brett>(() => neu(r.current, EBENEN[0]));
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const [farbModus, setFarbModus] = useState<number | null>(null);
  const [best, setBest] = useState<number[]>(() => EBENEN.map(() => 0));
  const [erg, setErg] = useState<Erg | null>(null);

  const e = EBENEN[ebene];
  const frei = (k: number) => k === 0 || best[k - 1] > 0;
  const lade = (k: number) => { setEbene(k); setBrett(neu(r.current, EBENEN[k])); setGewaehlt(null); setFarbModus(null); };

  const uebernehme = (n: Brett) => {
    if (n.ende === "sieg" && brett.ende !== "sieg") {
      const pkt = punkteEbene(n);
      const neuBest = best.map((p, k) => (k === ebene ? Math.max(p, pkt) : p));
      setBest(neuBest);
      const summe = neuBest.reduce((a, b) => a + b, 0);
      onEnde(summe, `Ebene ${ebene + 1} »${e.name}« geschafft (+${pkt}), insgesamt ${neuBest.filter(p => p > 0).length} von ${EBENEN.length}.`);
      if (neuBest.every(p => p > 0)) setErg({ ok: true, punkte: summe, text: `Alle ${EBENEN.length} Ebenen geschafft – der Kern läuft wieder.` });
    }
    setBrett(n);
  };

  const klick = (i: number) => {
    if (brett.ende) return;
    if (farbModus !== null) { uebernehme(umfaerben(brett, i, farbModus, r.current)); setFarbModus(null); return; }
    if (gewaehlt === null) { if (brett.z[i].art !== "block") setGewaehlt(i); return; }
    if (gewaehlt === i) { setGewaehlt(null); return; }
    const nah = Math.abs(gewaehlt - i) === 1 && Math.floor(gewaehlt / e.w) === Math.floor(i / e.w) || Math.abs(gewaehlt - i) === e.w;
    if (!nah) { setGewaehlt(brett.z[i].art === "block" ? null : i); return; }
    uebernehme(tausch(brett, gewaehlt, i, r.current));
    setGewaehlt(null);
  };

  const [fort, ziel] = fortschritt(brett);
  const akku = e.zuege - brett.zuege;
  const viren = virenAnzahl(brett);
  const hatViren = e.viren > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Ebenen">
        {EBENEN.map((x, k) => (
          <button key={k} className={`hx-btn ${k === ebene ? "hx-feld an" : ""}`} disabled={!frei(k)} onClick={() => lade(k)} title={x.name}>
            {best[k] > 0 ? "✔" : frei(k) ? "" : "🔒"} {k + 1}
          </button>
        ))}
      </div>
      <div>
        <h3 className="hx-mono font-black hx-glow uppercase">Ebene {ebene + 1}: {e.name}</h3>
        <p className="text-sm opacity-85">{e.text}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 hx-mono text-xs">
        <div><div className="mb-1">ZIEL: {zielText(e)} ({Math.min(fort, ziel)}/{ziel})</div><div className="hx-zeit"><i style={{ width: `${Math.min(100, (fort / ziel) * 100)}%` }} /></div></div>
        <div><div className="mb-1">AKKU: {akku} Züge</div><div className={`hx-zeit ${akku <= 4 ? "gefahr" : ""}`}><i style={{ width: `${(akku / e.zuege) * 100}%` }} /></div></div>
        {hatViren && <div><div className="mb-1">☣ VIREN {viren}/{e.virenLimit}</div><div className={`hx-zeit ${viren >= e.virenLimit - 3 ? "gefahr" : ""}`}><i style={{ width: `${(viren / e.virenLimit) * 100}%` }} /></div></div>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[auto_1fr] items-start">
        <div className="hx-box p-2 self-start max-w-full overflow-x-auto">
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${e.w}, 3rem)` }}>
            {brett.z.map((c, i) => {
              const farbe = c.art === "seg" ? FARBEN[c.farbe] : "#6b7f86";
              const an = gewaehlt === i;
              return (
                <button key={i} onClick={() => klick(i)} disabled={!!brett.ende || (c.art === "block" && farbModus === null)} tabIndex={c.art === "block" ? -1 : 0}
                  aria-label={c.art === "block" ? "Blockiertes Feld" : c.art === "fused" ? "Verschmolzenes Feld" : `${NAMEN[c.farbe]} Stufe ${c.stufe}${c.virus ? ", Virus" : ""}${c.bombe ? ", Bombe" : ""}`}
                  className={`hx-feld relative h-12 w-12 text-xl ${an ? "rand" : ""}`}
                  style={{
                    borderColor: farbe, color: farbe,
                    background: c.art === "block" ? "repeating-linear-gradient(45deg,#0b1a1f 0 4px,#122730 4px 8px)" : `color-mix(in srgb, ${farbe} ${12 + c.stufe * 9}%, #04141a)`,
                    boxShadow: c.art === "seg" ? `0 0 ${4 + c.stufe * 3}px ${farbe}` : undefined,
                    opacity: c.art === "block" ? 0.7 : 1,
                  }}>
                  {c.art === "block" ? "▨" : c.art === "fused" ? "⛓" : FORM[c.farbe]}
                  {c.art === "seg" && c.stufe > 1 && <span className="absolute left-0.5 bottom-0 text-[10px] font-black text-white">{STUFE[c.stufe]}</span>}
                  {c.virus > 0 && <span className="absolute right-0.5 top-0 text-[10px] font-black" style={{ color: "#ff4d6d" }}>☣{c.virus}</span>}
                  {c.bombe > 0 && <span className="absolute right-0.5 bottom-0 text-[10px] font-black text-white">💣{c.bombe}</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="hx-box p-3">
            <div className="hx-mono text-xs opacity-70 mb-2">LADUNG · {LADUNG_FUER_UMFAERBEN} = ein Segment umfärben</div>
            <div className="flex gap-2 flex-wrap">
              {FARBEN.slice(0, Math.max(e.farben, 3)).map((f, k) => {
                const l = brett.ladung[k];
                const bereit = l >= LADUNG_FUER_UMFAERBEN && !brett.ende;
                return (
                  <button key={k} className={`hx-btn ${farbModus === k ? "hx-feld an" : ""}`} style={{ ["--hx" as string]: f }} disabled={!bereit} onClick={() => setFarbModus(farbModus === k ? null : k)}>
                    {FORM[k]} {"●".repeat(l)}{"○".repeat(LADUNG_FUER_UMFAERBEN - l)}{bereit ? " → umfärben" : ""}
                  </button>
                );
              })}
            </div>
            {farbModus !== null && <p className="text-xs mt-2 hx-glow">Klicke ein Segment, das {NAMEN[farbModus]} werden soll.</p>}
          </div>
          <p className="hx-mono text-xs opacity-70" aria-live="polite">{brett.meldung || `PUNKTE ${brett.punkte} · Tausche zwei Nachbarn.`}</p>
          <p className="hx-mono text-[11px] opacity-60">Gleiche Farbe und Stufe: drei in einer Reihe verschmelzen zur nächsten Stufe. Vier laden die Farbe auf. ▨ blockiert · ⛓ verschmolzen (verschiebbar, aber nicht verschmelzbar)</p>
        </div>
      </div>

      {brett.ende === "sieg" && !erg && (
        <div className="hx-box p-3 flex gap-3 items-center flex-wrap" role="status">
          <span className="hx-mono hx-glow font-black">EBENE GESCHAFFT +{punkteEbene(brett)}</span>
          {ebene < EBENEN.length - 1 && <button className="hx-btn" onClick={() => lade(ebene + 1)}>Nächste Ebene ▶</button>}
        </div>
      )}
      {(brett.ende === "infiziert" || brett.ende === "akku") && (
        <div className="hx-box p-3 flex gap-3 items-center flex-wrap" role="status" style={{ ["--hx" as string]: "#ff3b5c" }}>
          <span className="hx-mono hx-glow font-black">{brett.ende === "infiziert" ? "☣ SYSTEM INFIZIERT" : "🔋 AKKU LEER"}</span>
          <button className="hx-btn" onClick={() => lade(ebene)}>↻ Ebene neu</button>
        </div>
      )}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
