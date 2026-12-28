"use client";
/** Was Mitspielende sehen. Während des Spiels verrät nichts, welche Zelle man ist; das steht erst am Ende da. */
import { useEffect, useState } from "react";
import { zellName, uhr, type Ich, type NobodyLive } from "@/lib/nobody/live";
import { Punkt } from "./Punkt";

/** Bildschirm wach halten, wo der Browser es erlaubt (nur über HTTPS). */
function useWach(an: boolean) {
  useEffect(() => {
    if (!an || !("wakeLock" in navigator)) return;
    let sperre: WakeLockSentinel | null = null, aus = false;
    const holen = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then(s => { if (aus) void s.release(); else sperre = s; }).catch(() => {});
    };
    holen();
    document.addEventListener("visibilitychange", holen);
    return () => { aus = true; document.removeEventListener("visibilitychange", holen); void sperre?.release(); };
  }, [an]);
}

export function Handy({ ich, live }: { ich: Ich; live: NobodyLive }) {
  const [klein, setKlein] = useState(false);
  const spielt = ich.phase === "laeuft" || ich.phase === "pause";
  useWach(spielt);

  if (ich.phase === "lobby") {
    return (
      <section className="card nb-dunkel p-8 flex flex-col items-center gap-3 text-center">
        <h2 className="text-2xl font-black">Du bist ein Teil davon.</h2>
        <p>Tippe, wenn du denkst, dass es richtig ist.</p>
        <p className="nb-leise text-sm">{ich.spieler === 1 ? "Eine Person ist da." : `${ich.spieler} Leute sind da.`} Gleich geht es los.</p>
      </section>
    );
  }
  if (ich.phase === "ende") {
    const lichter = ich.lichter ?? 0;
    return (
      <section className="card nb-dunkel p-8 flex flex-col items-center gap-3 text-center">
        {ich.zellen.length === 0 ? <h2 className="text-2xl font-black">Diese Runde ist vorbei.</h2> : <>
          <p className="nb-leise">Das warst du in Wurm {ich.wurm! + 1}:</p>
          {ich.zellen.map((z, i) => z.war && <h2 key={i} className="text-2xl font-black">{zellName(z.war, !!z.spiegel)}</h2>)}
          {ich.zellen.some(z => z.war === "still") && <p className="text-sm">Als stille Zelle hast du mit jedem Tippen einen Muskel angehalten.</p>}
          <p>{lichter === 0 ? "Euer Wurm hat kein Licht erreicht." : `Euer Wurm hat ${lichter === 1 ? "ein Licht" : `${lichter} Lichter`} erreicht.`}</p>
        </>}
      </section>
    );
  }
  if (ich.zellen.length === 0) return <section className="card p-6"><p>Einen Moment, du bekommst gleich deinen Platz …</p></section>;

  return (
    <section className={`nb-dunkel overflow-hidden flex flex-col ${klein ? "relative rounded-2xl h-[70dvh]" : "nb-voll"}`} aria-label="Deine Zelle">
      <div className="relative z-10 flex items-center justify-between gap-2 p-3 text-sm">
        <span className="font-bold">Wurm {ich.wurm! + 1}</span>
        <span className="nb-leise tabular-nums">{ich.phase === "pause" ? "Pause" : uhr(ich.rest)}</span>
        <button type="button" className="nb-knopf" onClick={() => setKlein(!klein)}>{klein ? "Vollbild" : "Verkleinern"}</button>
      </div>
      {!live.verbunden && <p className="text-center text-sm font-bold" role="status">Die Verbindung ist weg. Ich versuche es noch einmal …</p>}
      <div className="relative flex-1 min-h-0 flex portrait:flex-col landscape:flex-row items-stretch p-2 gap-2">
        {ich.zellen.map((z, i) => (
          <Punkt key={i} zelle={z} name={ich.zellen.length > 1 ? `Punkt ${i + 1}` : "Dein Punkt"}
            tippen={() => live.sende("tippen", { i })} halten={an => live.sende("halten", { i, an })} />
        ))}
      </div>
      <p className="nb-leise text-center text-xs p-3">Tippen: feuern · Halten: still bleiben · Schau nach vorn!</p>
      {!!ich.gold && <div key={`g${ich.gold}`} className="nb-gross nb-gold" />}
      {!!ich.schmerz && <div key={`s${ich.schmerz}`} className="nb-gross nb-schmerz" />}
      <div className="nb-nebel" data-an={!!ich.ueberlast} />
      {ich.frage && (
        <button type="button" className="absolute inset-0 z-20 flex items-center justify-center nb-dunkel text-xl font-black" onClick={() => live.sende("da")}>
          Noch da? Berühre den Bildschirm.
        </button>
      )}
    </section>
  );
}
