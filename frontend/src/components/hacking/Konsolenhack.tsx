"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ausfuehren, eingabeZeile, erzeuge, gesperrt, neueSitzung, punkteFuer, type Sitzung } from "@/lib/hacking/konsolenhack";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Konsolenhack({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const server = useMemo(() => erzeuge(zufall(seed + stufe * 9), stufe), [seed, stufe]);
  const [sz, setSz] = useState<Sitzung>(neueSitzung);
  const [zeilen, setZeilen] = useState<string[]>(["Verbunden. Tippe help für Befehle."]);
  const [eingabe, setEingabe] = useState("");
  const [punkte, setPunkte] = useState(0);
  const { erg, melde } = useEnde(onEnde);
  const ende = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = ende.current; if (el) el.scrollTop = el.scrollHeight; }, [zeilen]);

  const sende = (e: React.FormEvent) => {
    e.preventDefault();
    if (erg || !eingabe.trim()) return;
    const { aus, sitzung } = ausfuehren(server, sz, eingabe);
    setZeilen(l => [...l, `${eingabeZeile(server, sz)} ${eingabe}`, ...aus]);
    setEingabe("");
    if (sitzung.offen) {
      const p = punkte + punkteFuer(stufe, sitzung);
      setPunkte(p);
      if (stufe === 2) { setSz(sitzung); melde(true, p, "Alle drei Server geknackt."); return; }
      setZeilen(l => [...l, `── Server ${stufe + 1} geknackt. Nächster Server … ──`]);
      setStufe(stufe + 1); setSz(neueSitzung());
      return;
    }
    setSz(sitzung);
    if (gesperrt(sitzung)) melde(false, 0, `Konto gesperrt. Das Passwort war ${server.passwort}.`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>SERVER {stufe + 1}/3: {server.name}</span><span>NUTZER ?</span><span>PUNKTE {punkte}</span></div>
      <div ref={ende} className="hx-box p-3 hx-mono text-sm h-72 overflow-y-auto whitespace-pre-wrap" aria-live="polite">
        {zeilen.map((l, i) => <div key={i} className={l.includes("$ ") ? "hx-glow" : ""}>{l}</div>)}
      </div>
      {!erg && (
        <form onSubmit={sende} className="flex gap-2 items-center hx-mono text-sm">
          <label htmlFor="kons-eingabe" className="hx-glow whitespace-nowrap">{eingabeZeile(server, sz)}</label>
          <input id="kons-eingabe" className="hx-feld flex-1 px-2 py-1.5 text-left" value={eingabe} onChange={e => setEingabe(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} autoFocus />
          <button className="hx-btn" type="submit">⏎</button>
        </form>
      )}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
