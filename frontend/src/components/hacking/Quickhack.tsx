"use client";
import { useMemo, useState } from "react";
import { besiegt, HACKS, hacke, kannHack, MAX_RAM, neu, punkteFuer, START_HP, verloren, warte, type HackId, type Zustand } from "@/lib/hacking/quickhack";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Quickhack({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const [z, setZ] = useState<Zustand>(() => neu(zufall(seed), 0));
  const [hack, setHack] = useState<HackId | null>(null);
  const [punkte, setPunkte] = useState(0);
  const { erg, melde } = useEnde(onEnde);

  const nach = (n: Zustand) => {
    setZ(n); setHack(null);
    if (verloren(n)) { melde(false, 0, "Deine Lebenspunkte sind leer – du wurdest ausgeschaltet."); return; }
    if (besiegt(n)) {
      const p = punkte + punkteFuer(stufe, n);
      setPunkte(p);
      if (stufe === 2) { melde(true, p, "Alle drei Gefechte im Netz gewonnen."); return; }
      setStufe(stufe + 1); setZ(neu(zufall(seed + stufe + 1), stufe + 1));
    }
  };
  const wahl = (i: number) => { if (hack && !erg) nach(hacke(z, hack, i)); };
  const brauchtZiel = hack && hack !== "schock";
  const direkt = (id: HackId) => { if (id === "schock") nach(hacke(z, id, 0)); else setHack(id); };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>GEFECHT {stufe + 1}/3</span><span>LEBEN {z.hp}/{START_HP}</span><span>RAM {"▮".repeat(z.ram)}{"▯".repeat(MAX_RAM - z.ram)}</span><span>PUNKTE {punkte}</span></div>
      <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Gegner">
        {z.gegner.map((g, i) => (
          <button key={i} className={`hx-box p-3 text-left hx-mono text-sm ${g.hp <= 0 ? "opacity-30" : ""} ${brauchtZiel && g.hp > 0 ? "hx-glow" : ""}`} disabled={g.hp <= 0 || !brauchtZiel || !!erg} onClick={() => wahl(i)}>
            <div className="font-bold">{g.hp <= 0 ? "✖" : "🤖"} {g.name}</div>
            <div>HP {Math.max(0, g.hp)}/{g.max} <span className="opacity-70">{"■".repeat(Math.max(0, g.hp))}</span></div>
            <div className="text-xs opacity-80">{g.brennt > 0 ? `🔥 ${g.brennt} ` : ""}{g.blind > 0 ? "👁️ geblendet" : ""}&nbsp;</div>
          </button>
        ))}
      </div>
      {!erg && (
        <div className="flex gap-2 flex-wrap">
          {HACKS.map(h => (
            <button key={h.id} className={`hx-btn ${hack === h.id ? "hx-feld an" : ""}`} onClick={() => direkt(h.id)} disabled={!kannHack(z, h.id)} title={h.text}>
              {h.icon} {h.name} <span className="opacity-70">({h.ram} RAM)</span>
            </button>
          ))}
          <button className="hx-btn" onClick={() => nach(warte(z))}>… abwarten</button>
        </div>
      )}
      <p className="hx-mono text-xs opacity-70">{hack ? "Wähle einen Gegner als Ziel." : HACKS.map(h => `${h.icon} ${h.text}`).join(" · ")}</p>
      <div className="hx-box p-2 hx-mono text-xs max-h-28 overflow-y-auto">{z.log.slice(-5).map((l, i) => <div key={i}>{l}</div>)}{z.log.length === 0 && <span className="opacity-50">Noch nichts passiert.</span>}</div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
