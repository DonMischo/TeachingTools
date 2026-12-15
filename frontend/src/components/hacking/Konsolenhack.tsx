"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ausfuehren, eingabeZeile, erzeuge, gesperrt, neueSitzung, punkteFuer, vervollstaendige, type Sitzung } from "@/lib/hacking/konsolenhack";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Konsolenhack({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const server = useMemo(() => erzeuge(zufall(seed + stufe * 9), stufe), [seed, stufe]);
  const [sz, setSz] = useState<Sitzung>(neueSitzung);
  const [zeilen, setZeilen] = useState<string[]>(["Verbunden. Tippe help für Befehle."]);
  const [eingabe, setEingabe] = useState("");
  /** Befehlsverlauf wie in einer echten Shell: ↑ holt frühere Befehle, ↓ geht zurück bis zur angefangenen Zeile */
  const verlauf = useRef<string[]>([]);
  const platz = useRef<number | null>(null);
  const entwurf = useRef("");
  const [punkte, setPunkte] = useState(0);
  const { erg, melde } = useEnde(onEnde);
  const ende = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = ende.current; if (el) el.scrollTop = el.scrollHeight; }, [zeilen]);

  const sende = (e: React.FormEvent) => {
    e.preventDefault();
    if (erg || !eingabe.trim()) return;
    const { aus, sitzung, leeren } = ausfuehren(server, sz, eingabe);
    if (verlauf.current[verlauf.current.length - 1] !== eingabe.trim()) verlauf.current.push(eingabe.trim());
    platz.current = null; entwurf.current = "";
    setZeilen(l => (leeren ? [] : [...l, `${eingabeZeile(server, sz)} ${eingabe}`, ...aus]));
    setEingabe("");
    if (sitzung.offen) {
      if (sitzung.versuche === 0) markiere("konsole-sauber");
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

  /** Tab ergänzt Befehle, Ordner und Dateien; bei mehreren Möglichkeiten zeigt ein zweiter Druck die Liste. */
  const taste = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const v = verlauf.current;
      if (!v.length) return;
      if (platz.current === null) {
        if (e.key === "ArrowDown") return;
        entwurf.current = eingabe;
        platz.current = v.length - 1;
      } else if (e.key === "ArrowUp") platz.current = Math.max(0, platz.current - 1);
      else if (platz.current >= v.length - 1) { platz.current = null; setEingabe(entwurf.current); return; }
      else platz.current += 1;
      setEingabe(v[platz.current]);
      return;
    }
    // Strg+L leert den Bildschirm, Strg+C verwirft die Zeile
    if (e.ctrlKey && (e.key === "l" || e.key === "L")) { e.preventDefault(); setZeilen([]); return; }
    if (e.ctrlKey && (e.key === "c" || e.key === "C") && !window.getSelection()?.toString()) {
      e.preventDefault(); setZeilen(l => [...l, `${eingabeZeile(server, sz)} ${eingabe}^C`]); setEingabe(""); platz.current = null; return;
    }
    if (e.key !== "Tab") return;
    e.preventDefault();
    if (erg) return;
    const { text, moeglich } = vervollstaendige(server, sz, eingabe);
    if (text !== eingabe) { setEingabe(text); markiere("tab"); return; }
    if (moeglich.length > 1) setZeilen(l => [...l, `${eingabeZeile(server, sz)} ${eingabe}`, moeglich.join("   ")]);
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
          <input id="kons-eingabe" className="hx-feld flex-1 px-2 py-1.5 text-left" value={eingabe} onChange={e => setEingabe(e.target.value)} onKeyDown={taste} autoComplete="off" autoCapitalize="off" spellCheck={false} autoFocus />
          <button className="hx-btn" type="submit">⏎</button>
          <span className="text-xs opacity-60 hidden sm:inline">Tab ergänzt · ↑↓ Verlauf</span>
        </form>
      )}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
