"use client";
import { useMemo, useState } from "react";
import {
  absicht, ARTEN, beende, besiegt, GEFECHTE, HACKS, hackInfo, hacke, kannHack, MAX_RAM, neu, punkteFuer, RAM_REGEN, START_HP, verloren, type HackId, type Zustand,
} from "@/lib/hacking/quickhack";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Quickhack({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const [z, setZ] = useState<Zustand>(() => neu(zufall(seed), 0));
  const [hack, setHack] = useState<HackId | null>(null);
  const [punkte, setPunkte] = useState(0);
  const [weiter, setWeiter] = useState(false);
  const { erg, melde } = useEnde(onEnde);
  const gefecht = GEFECHTE[stufe];

  /** Prüft nach jeder Änderung, ob das Gefecht entschieden ist. */
  const pruefe = (n: Zustand) => {
    setZ(n); setHack(null);
    if (verloren(n)) { melde(false, 0, "Deine Lebenspunkte sind leer – die Gegner haben dich ausgeschaltet."); return; }
    if (besiegt(n)) {
      const p = punkte + punkteFuer(stufe, n);
      setPunkte(p);
      if (stufe === GEFECHTE.length - 1) { melde(true, p, "Alle drei Gefechte gewonnen – gut geplant!"); return; }
      setWeiter(true);
    }
  };
  const naechstes = () => { setStufe(stufe + 1); setZ(neu(zufall(seed + stufe + 1), stufe + 1)); setWeiter(false); };

  const nutze = (id: HackId) => {
    const h = hackInfo(id);
    if (h.ziel === "gegner") setHack(hack === id ? null : id);
    else pruefe(hacke(z, id, 0));
  };
  const ziele = (i: number) => { if (hack && !erg) pruefe(hacke(z, hack, i)); };
  const brauchtZiel = hack ? hackInfo(hack).ziel === "gegner" : false;
  const imKampf = !erg && !weiter;

  return (
    <div className="flex flex-col gap-4">
      <details className="hx-box p-3 text-sm" open>
        <summary className="hx-mono font-bold cursor-pointer">❓ SO GEHT&apos;S (für alle, die zum ersten Mal spielen)</summary>
        <ol className="mt-2 pl-5 list-decimal flex flex-col gap-1 max-w-3xl">
          <li><b>RAM ist deine Energie.</b> Jeder Hack kostet RAM (die Kästchen unten). Du hast höchstens {MAX_RAM}.</li>
          <li><b>In einem Zug darfst du mehrere Hacks</b> nutzen – solange der RAM reicht. Wähle einen Hack und klicke dann auf einen Gegner.</li>
          <li><b>Dann klickst du »Zug beenden«.</b> Jetzt sind die Gegner dran, und du bekommst {RAM_REGEN} RAM zurück. Spare also nicht alles auf, aber verschwende auch nichts.</li>
          <li><b>Über jedem Gegner steht, was er als Nächstes tut.</b> Rot = er greift an. So kannst du planen, wen du zuerst ausschaltest.</li>
          <li><b>Tipps:</b> 🛡️ Schild? Nimm Feuer 🔥. 🩹 Heiler? Zuerst ausschalten! 💥 Kanone lädt? Blenden 👁️ rettet dich. Gewinnen musst du alle Gegner, bevor dein Leben ({START_HP}) leer ist.</li>
        </ol>
      </details>

      <div className="hx-mono text-sm flex gap-x-5 gap-y-1 flex-wrap items-center">
        <span>GEFECHT {stufe + 1}/{GEFECHTE.length}: {gefecht.titel}</span>
        <span>ZUG {z.zug + 1}</span>
        <span aria-label={`Leben ${z.hp} von ${START_HP}`}>LEBEN <span style={{ color: z.hp <= 4 ? "#ff3b5c" : undefined }}>{"♥".repeat(Math.max(0, z.hp))}</span><span className="opacity-30">{"♥".repeat(Math.max(0, START_HP - Math.max(0, z.hp)))}</span> {z.hp}/{START_HP}</span>
        <span aria-label={`RAM ${z.ram} von ${MAX_RAM}`}>RAM {"▮".repeat(z.ram)}<span className="opacity-30">{"▯".repeat(MAX_RAM - z.ram)}</span> {z.ram}/{MAX_RAM}</span>
        <span>PUNKTE {punkte}</span>
      </div>
      <p className="text-sm opacity-80">{gefecht.text}</p>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label="Gegner">
        {z.gegner.map((g, i) => {
          const a = ARTEN[g.art];
          const tot = g.hp <= 0;
          const ab = absicht(g, z);
          return (
            <button key={i} disabled={tot || !brauchtZiel || !imKampf} onClick={() => ziele(i)}
              className={`hx-box p-3 text-left hx-mono text-sm flex flex-col gap-1 ${tot ? "opacity-30" : ""} ${brauchtZiel && !tot ? "hx-glow" : ""}`}>
              <div className="font-bold">{tot ? "✖" : a.icon} {g.name} <span className="opacity-60 font-normal">· {a.titel}</span></div>
              <div>
                <span aria-label={`Lebenspunkte ${Math.max(0, g.hp)} von ${g.max}`}>❤ {"■".repeat(Math.max(0, g.hp))}<span className="opacity-25">{"■".repeat(Math.max(0, g.max - Math.max(0, g.hp)))}</span></span>
                {g.schild > 0 && <span className="ml-2" style={{ color: "#8aa4ff" }}>🛡️ {g.schild}</span>}
                {g.brennt > 0 && <span className="ml-2" style={{ color: "#ff9b3c" }}>🔥 {g.brennt}</span>}
              </div>
              {!tot && <div className="text-xs" style={{ color: ab.gefahr ? "#ff6b86" : "#7dff9a" }}>Als Nächstes: {ab.icon} {ab.text}</div>}
              {!tot && <div className="text-xs opacity-60 normal-case" style={{ letterSpacing: 0 }}>{a.erklaerung}</div>}
            </button>
          );
        })}
      </div>

      {imKampf && (
        <>
          <div className="flex gap-2 flex-wrap">
            {HACKS.map(h => {
              const ok = kannHack(z, h.id);
              return (
                <button key={h.id} className={`hx-btn flex flex-col items-start gap-0.5 text-left ${hack === h.id ? "hx-feld an" : ""}`} onClick={() => nutze(h.id)} disabled={!ok} title={h.tipp}>
                  <span>{h.icon} {h.name} <span className="opacity-70">· {h.ram} RAM</span></span>
                  <span className="text-xs opacity-75 normal-case" style={{ letterSpacing: 0 }}>{ok ? h.text : `braucht ${h.ram} RAM (du hast ${z.ram})`}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <button className="hx-btn font-black" onClick={() => pruefe(beende(z))}>▶ Zug beenden</button>
            <span className="hx-mono text-xs opacity-75">
              {hack ? `${hackInfo(hack).icon} ${hackInfo(hack).name}: ${hackInfo(hack).tipp} Klicke jetzt auf einen Gegner.` : `Gegner sind dran, du bekommst ${RAM_REGEN} RAM zurück (höchstens ${MAX_RAM}).`}
            </span>
          </div>
        </>
      )}

      {weiter && (
        <div className="hx-box p-4 flex flex-col gap-2" role="status">
          <div className="hx-mono font-black hx-glow">▣ GEFECHT GEWONNEN</div>
          <p className="text-sm">Du hast {z.hp} von {START_HP} Lebenspunkten übrig und brauchtest {z.zug} Züge. Im nächsten Gefecht: {GEFECHTE[stufe + 1].text}</p>
          <div><button className="hx-btn" onClick={naechstes}>Nächstes Gefecht ▶</button></div>
        </div>
      )}

      <div className="hx-box p-2 hx-mono text-xs max-h-32 overflow-y-auto" aria-live="polite">
        {z.log.slice(-6).map((l, i) => <div key={i}>{l}</div>)}{z.log.length === 0 && <span className="opacity-50">Noch nichts passiert.</span>}
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
