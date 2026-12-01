"use client";
/**
 * Play-Along auf dem Gerät der Lernenden: die eigene Stimme groß, der nächste
 * Einsatz angesagt, alles im Takt der gemeinsamen Uhr. Ohne Ton — den macht
 * der Beamer.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { STUFEN, STUFEN_ICON, stimmFarbe, ARTEN, teilBei } from "@/lib/playalong/typen";
import { indexiere, naechsterEinsatz, schlaegeSeit, stelle, wickle, type Index } from "@/lib/playalong/zeit";
import { useSimStand } from "@/hooks/useSimStand";
import { leererPlayalongStand } from "@/lib/playalong/sitzung";
import { mitLog } from "@/lib/simStand";
import { usePlayalongRaum, type RaumZugang } from "./usePlayalongRaum";
import { Spur2D } from "./Spur2D";
import { Ueben } from "./Ueben";
import { LexiTanz } from "@/components/begleiterin/LexiTanz";

export function PlayAlongSpieler({ zugang }: { zugang: RaumZugang }) {
  const raum = usePlayalongRaum(zugang);
  const { stueck, transport: tr } = raum;
  const ich = raum.leute.find(p => p.key === raum.du);
  const stimmeIdx = stueck && ich?.stimme ? stueck.stimmen.findIndex(s => s.id === ich.stimme) : -1;
  const stimme = stimmeIdx >= 0 ? stueck!.stimmen[stimmeIdx] : null;
  const idx = useMemo(() => (stueck ? indexiere(stueck) : new Map() as Index), [stueck]);
  const [alle, setAlle] = useState(false);
  const [vibrieren, setVibrieren] = useState(false);
  const [ueben, setUeben] = useState(false);
  const { aendern } = useSimStand("playalong", leererPlayalongStand,
    stimme ? `spielt »${stimme.name}«` : stueck ? "wählt eine Stimme" : "wartet", { code: zugang.code, token: zugang.token ?? null });

  useEffect(() => {
    if (!stueck) return;
    aendern(s => (s.stueck === stueck.titel && s.stimme === (stimme?.name ?? null)) ? s
      : mitLog({ ...s, stueck: stueck.titel, stimme: stimme?.name ?? null }, stimme ? `Stimme: ${stimme.name} (${stueck.titel})` : `Stück: ${stueck.titel}`));
  }, [stueck, stimme, aendern]);

  // Ansage: Takt, Teil und nächster Einsatz — viermal je Sekunde reicht
  const [ansage, setAnsage] = useState<{ takt: number; teil: string; naechster: number | null; u: number; ausPause: boolean }>({ takt: 0, teil: "", naechster: null, u: 0, ausPause: true });
  // Kommt der nächste Einsatz nach einer Pause (oder ganz am Anfang)? Dann
  // »Gleich bist du dran!«, solange die Stimme läuft dagegen »Spielen!«.
  const warPause = useRef(true);
  useEffect(() => {
    if (!stueck) return;
    const id = setInterval(() => {
      const u = tr.laeuft ? schlaegeSeit(tr, raum.uhr()) : 0;
      const pos = tr.laeuft ? wickle(tr, Math.max(0, u)) : (tr.ab ?? 0);
      const { takt } = stelle(stueck, pos);
      const naechster = stimmeIdx >= 0 && tr.laeuft ? naechsterEinsatz(stueck, idx, tr, stimmeIdx, Math.max(0, u)) : null;
      if (!tr.laeuft || naechster == null || naechster > stueck.zaehler * 1.5) warPause.current = true;
      else if (naechster < 0.3) warPause.current = false;
      setAnsage({ takt, u, teil: teilBei(stueck, takt)?.name ?? "", naechster, ausPause: warPause.current });
    }, 250);
    return () => clearInterval(id);
  }, [stueck, tr, raum, idx, stimmeIdx]);

  const vibRef = useRef(vibrieren);
  vibRef.current = vibrieren;
  const onSchlag = (_: number, eigen: boolean) => {
    if (vibRef.current && eigen) navigator.vibrate?.(35);
  };

  if (raum.abgewiesen) {
    return <Mitte icon="🚪" titel="Kein Zutritt" text="Die Sitzung ist geschlossen oder der Gastzugang ist abgelaufen. Frag deine Lehrkraft nach einem neuen Code." />;
  }
  if (ueben && stueck) {
    return (
      <div className="h-full flex flex-col p-3 gap-2">
        <button className="btn-secondary self-start" onClick={() => setUeben(false)}>← zurück zur Klasse</button>
        <Ueben bibliothek={[{ key: "live", titel: stueck.titel, stueck, quelle: "Aus der Stunde" }]} startStimme={stimme?.id} zugang={zugang} />
      </div>
    );
  }
  if (!stueck) {
    return <Mitte icon="🥁" titel={raum.verbunden ? "Du bist drin!" : "Verbinde …"} pulsieren
      text="Gleich wählt deine Lehrkraft ein Stück. Leg dein Instrument bereit." />;
  }

  // Stimme wählen
  if (!stimme) {
    return (
      <div className="h-full app-scroll p-4">
        <div className="max-w-2xl mx-auto flex flex-col gap-3">
          <h1 className="text-2xl font-black">🎼 {stueck.titel}</h1>
          {raum.freieWahl
            ? <>
                <p className="text-muted">Welche Stimme spielst du?</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {stueck.stimmen.map((s, i) => {
                    const farbe = stimmFarbe(s, i);
                    const n = raum.leute.filter(p => p.stimme === s.id).length;
                    return (
                      <button key={s.id} onClick={() => raum.waehle(s.id)}
                        className="rounded-2xl p-4 text-left text-white font-black shadow-lg transition hover:scale-[1.02] active:scale-95"
                        style={{ background: `linear-gradient(135deg, ${farbe}, #1e1b4b)`, boxShadow: `0 6px 24px ${farbe}55` }}>
                        <div className="text-lg">{ARTEN.find(a => a.id === s.art)?.icon} {s.name}</div>
                        <div className="text-xs font-semibold opacity-80">{STUFEN_ICON[s.stufe]} {STUFEN[s.stufe]}{n ? ` · ${n} spielen schon` : ""}</div>
                      </button>
                    );
                  })}
                </div>
              </>
            : <p className="text-muted animate-pulse">Deine Lehrkraft teilt dir gleich eine Stimme zu …</p>}
          <button className="btn-secondary self-start" onClick={() => setUeben(true)}>🎯 Erst mal für mich üben</button>
        </div>
      </div>
    );
  }

  const farbe = stimmFarbe(stimme, stimmeIdx);
  const spalten = alle ? stueck.stimmen.map((_, i) => i) : [stimmeIdx];
  const ansageText = !tr.laeuft
    ? "Gleich geht's los"
    : ansage.u < 0 ? "Achtung …"
    : ansage.naechster == null ? "Für dich ist das Stück zu Ende 🎉"
    : ansage.naechster > stueck.zaehler * 1.5 ? `Pause – Einsatz in ${Math.ceil(ansage.naechster / stueck.zaehler)} Takt${Math.ceil(ansage.naechster / stueck.zaehler) === 1 ? "" : "en"}`
    : ansage.ausPause ? "Gleich bist du dran!" : "Spielen!";

  return (
    <div className="h-full flex flex-col bg-[#0b0420] text-white">
      <div className="flex items-center gap-3 px-3 py-2" style={{ background: `linear-gradient(90deg, ${farbe}cc, transparent)` }}>
        <LexiTanz groove={stueck.groove} transport={tr} uhr={raum.uhr} groesse={48} className="shrink-0 -my-1" />
        <div className="min-w-0 flex-1">
          <div className="text-xl font-black truncate">{stimme.name}</div>
          <div className="text-xs opacity-80 truncate">{stueck.titel} · {ansage.teil} · Takt {Math.min(ansage.takt + 1, stueck.takte)}/{stueck.takte}</div>
        </div>
        {!raum.verbunden && <span className="text-xs bg-red-600/80 rounded px-2 py-0.5">getrennt</span>}
        {raum.freieWahl && <button className="text-xs underline opacity-80" onClick={() => raum.waehle(null)}>wechseln</button>}
      </div>
      <div className="text-center py-1.5 text-lg font-black tracking-wide" aria-live="polite">{ansageText}</div>
      <div className="flex-1 min-h-0 relative">
        <Spur2D stueck={stueck} idx={idx} transport={tr} uhr={raum.uhr} stimmen={spalten} vor={alle ? 6 : 4} onSchlag={onSchlag} />
      </div>
      <div className="flex flex-wrap gap-2 px-3 py-2 text-xs">
        <label className="flex items-center gap-1"><input type="checkbox" checked={alle} onChange={e => setAlle(e.target.checked)} /> alle Stimmen zeigen</label>
        {"vibrate" in navigator && (
          <label className="flex items-center gap-1"><input type="checkbox" checked={vibrieren} onChange={e => setVibrieren(e.target.checked)} /> vibrieren bei meinen Einsätzen</label>
        )}
        {!tr.laeuft && <button className="underline ml-auto" onClick={() => setUeben(true)}>🎯 für mich üben</button>}
      </div>
    </div>
  );
}

function Mitte({ icon, titel, text, pulsieren }: { icon: string; titel: string; text: string; pulsieren?: boolean }) {
  return (
    <div className="h-full grid place-items-center p-6 bg-gradient-to-b from-[#12062e] to-[#05010f] text-white">
      <div className="text-center max-w-sm">
        <div className={`text-7xl mb-3 ${pulsieren ? "animate-bounce" : ""}`}>{icon}</div>
        <h1 className="text-2xl font-black">{titel}</h1>
        <p className="text-white/70 mt-2">{text}</p>
      </div>
    </div>
  );
}
