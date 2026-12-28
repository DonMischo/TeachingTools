"use client";
/** Offene Flaschen Ammoniak und Salzsäure: Beim Annähern entsteht weißer Rauch, näher an der Salzsäure. */
import { useState, type PointerEvent } from "react";
import { Flasche } from "../Glas";
import { Buehne, Schwaden, Steuerung, phase, useVerlauf, type SzeneProps } from "./teile";

/** Nähe 0 … 100 ab der es raucht */
const NAH = 70;

export default function Rauch({ bereit, onFertig }: SzeneProps) {
  const [nah, setNah] = useState(0);
  const v = useVerlauf(6, onFertig);
  const x = 24 + nah * 1.2;
  const links = x + 35, rechts = 265;
  const raucht = nah >= NAH && v.gestartet;

  const setze = (n: number) => {
    if (!bereit) return;
    const neu = Math.max(0, Math.min(100, Math.round(n)));
    setNah(neu);
    if (neu >= NAH && (!v.gestartet || nah < NAH)) v.start();
    if (neu < NAH && !v.ende) v.zurueck();
  };
  const zieh = (e: PointerEvent<SVGSVGElement>) => {
    if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect();
    setze((((e.clientX - r.left) / r.width) * 360 - 59) / 1.2);
  };

  return (
    <div className="flex flex-col gap-2">
      <Buehne name="Links eine offene Flasche Ammoniak, rechts eine offene Flasche Salzsäure"
        onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); zieh(e); }} onPointerMove={zieh}
        style={{ touchAction: "pan-y", cursor: "ew-resize" }}>
        {/* Dunkler Hintergrund, sonst sieht man weißen Rauch nicht */}
        <rect x={16} y={12} width={328} height={220} rx={14} fill="#0e1b24" stroke="#2b4252" />
        <ellipse cx={180} cy={120} rx={170} ry={104} fill="#1d3a4c" opacity={0.35} />
        <Flasche x={x} y={110} b={70} h={122} fuell={0.55} farbe="#dcefe9" offen etikett="NH₃" unten="Ammoniak, konz." />
        <Flasche x={230} y={110} b={70} h={122} fuell={0.55} farbe="#e6eef2" offen etikett="HCl" unten="Salzsäure, konz." />
        <Schwaden t={v.t} x={links} y={112} breite={18} hoehe={40} menge={0.5} zahl={6} farbe="#7fe0bf" />
        <Schwaden t={v.t} x={rechts} y={112} breite={18} hoehe={30} menge={0.5} zahl={6} farbe="#b9ccd8" />
        <Schwaden t={v.t} x={links + (rechts - links) * 0.68} y={122} breite={34} hoehe={78} menge={raucht ? phase(v.t, 0, 2.5) : 0} zahl={30} />
        {nah < NAH && <text x={180} y={42} textAnchor="middle" fontSize={11} fontWeight={700} fill="#cfe0ea">Schieb die Ammoniak-Flasche nach rechts →</text>}
      </Buehne>
      <label className="flex flex-col gap-1 text-sm font-bold">
        Flaschen annähern
        <input type="range" min={0} max={100} step={5} value={nah} disabled={!bereit} onChange={e => setze(+e.target.value)} className="w-full max-w-md accent-[var(--accent)]" />
      </label>
      <Steuerung v={{ ...v, start: () => { setNah(100); v.start(); }, ueberspringen: () => { setNah(100); v.ueberspringen(); } }} bereit={bereit} />
      <p role="status" className="text-sm text-muted">{v.ende ? "Zwischen den Öffnungen steht weißer Rauch, näher an der Salzsäure-Flasche." : ""}</p>
    </div>
  );
}
