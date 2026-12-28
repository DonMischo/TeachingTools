"use client";
/** »Gehalt bestimmen«: eine Probe ohne Etikett titrieren, den Verbrauch ablesen, die Konzentration ausrechnen. */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { leseZahl, z } from "@/lib/bausteine/zahlen";
import type { IndikatorId } from "@/lib/saeuren/indikatoren";
import { STOFFE } from "@/lib/saeuren/stoffe";
import { aequivalenz, ausVerbrauch, PAARUNGEN, passt, unbekannt, type Paarung } from "@/lib/saeuren/titration";
import { Buehne, mlText } from "./Buehne";
import { IndikatorWahl } from "./Frei";
import { Kurve } from "./Kurve";
import { useStand } from "./useStand";

const PROBEN = ["stark", "lauge", "essig"];
const c3 = (c: number) => `${z(c, 3)} mol/L`;

/** Eine andere Probe als die letzte, mit zufälligem Gehalt */
export function zieheProbe(vorher?: string): Paarung {
  const offen = PROBEN.filter(p => p !== vorher), id = offen[Math.floor(Math.random() * offen.length)];
  const basis = PAARUNGEN.find(p => p.id === id)!;
  return { ...basis, vorlage: { stoff: basis.vorlage.stoff, c: unbekannt(Math.random()) } };
}

type Urteil = { ok: boolean; titel: string; text: string };

/** Vergleicht die Eingabe mit der Wahrheit und mit dem, was aus dem eigenen Verbrauch folgt. */
export function beurteile(x: Paarung, verbrauch: number, wert: number): Urteil {
  const eigen = ausVerbrauch(x, verbrauch), wahr = x.vorlage.c, nah = (a: number, b: number, t: number) => Math.abs(a - b) <= t * b;
  if (nah(wert, wahr, 0.03)) return { ok: true, titel: "Stimmt", text: `In der Flasche sind ${c3(wahr)}.` };
  if (nah(wert, eigen, 0.02)) {
    const zuviel = verbrauch - aequivalenz(x)[0];
    return { ok: false, titel: "Richtig gerechnet, aber ungenau titriert",
      text: `Du hast ${mlText(Math.abs(zuviel), 1)} zu ${zuviel > 0 ? "viel" : "wenig"} zugegeben. ${zuviel > 0 ? "Tropf am Ende langsamer und hör beim ersten Farbwechsel auf, der bleibt." : "Der Farbwechsel muss auch nach dem Umrühren bleiben."}` };
  }
  if (nah(wert, eigen * x.ml, 0.03)) return { ok: false, titel: "Fast", text: "Das ist die Stoffmenge in Millimol. Teile sie noch durch die 20 mL Probe." };
  if (nah(wert, (x.mass.c * x.ml) / verbrauch, 0.03)) return { ok: false, titel: "Umgekehrt geteilt", text: "Mehr Verbrauch heißt: mehr war in der Probe. Rechne Verbrauch mal 0,1 und teile dann durch 20." };
  return { ok: false, titel: "Noch nicht", text: `Aus der Bürette kamen ${mlText(verbrauch)} mit je 0,1 mmol. Genauso viele Millimol waren in den 20 mL Probe.` };
}

function Messung({ x, ind, onNeu, onProbe }: { x: Paarung; ind: IndikatorId; onNeu: () => void; onProbe: () => void }) {
  const stand = useStand(x, ind);
  const melden = useSimMelden();
  const [verbrauch, setVerbrauch] = useState<number | null>(null);
  const [eingabe, setEingabe] = useState("");
  const [urteil, setUrteil] = useState<Urteil | null>(null);
  const [weg, setWeg] = useState(false);
  const probe = STOFFE[x.vorlage.stoff], mass = STOFFE[x.mass.stoff];
  const pruefen = (e: React.FormEvent) => {
    e.preventDefault();
    const wert = leseZahl(eingabe);
    if (wert === null || verbrauch === null) { setUrteil({ ok: false, titel: "Eine Zahl bitte", text: "Zum Beispiel 0,084." }); return; }
    const u = beurteile(x, verbrauch, wert);
    setUrteil(u);
    melden.geloest("titration", u.ok, `Gehalt ${probe.loesung}: Verbrauch ${mlText(verbrauch)}, Antwort ${eingabe.trim()} mol/L`);
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] items-start">
      {verbrauch === null
        ? <Buehne stand={stand} onNeu={onNeu} />
        : (
          <section className="card p-3 flex flex-col gap-2" aria-label="Kurve">
            <h2 className="font-black">{urteil?.ok ? "So lief deine Titration" : "Abgelesen"}</h2>
            <p className="text-3xl font-black tabular-nums">{mlText(verbrauch)}</p>
            {urteil?.ok
              ? <Kurve x={x} ml={verbrauch} ph={stand.ph} ind={ind} ganz />
              : <p className="text-sm text-muted">Diesen Verbrauch brauchst du für die Rechnung.</p>}
          </section>
        )}
      <section className="card p-4 flex flex-col gap-3" aria-label="Auftrag">
        <h2 className="font-black">Eine Flasche ohne Gehaltsangabe</h2>
        <p className="text-sm">Im Kolben sind <b>20 mL {probe.loesung}</b>. In der Bürette ist <b>{mass.loesung} mit 0,1 mol/L</b>. Das heißt: In jedem Milliliter stecken 0,1 mmol.</p>
        {verbrauch === null ? (
          <>
            <ol className="list-decimal pl-5 text-sm flex flex-col gap-1">
              <li>Gib {mass.loesung} zu, bis die Farbe umschlägt und so bleibt.</li>
              <li>Lies den Verbrauch ab.</li>
              <li>Rechne aus, wie viel in der Probe war.</li>
            </ol>
            <button type="button" className="btn-primary self-start" disabled={stand.ml === 0} onClick={() => { stand.setHahn(0); setVerbrauch(stand.ml); }}>Farbe bleibt: Verbrauch ablesen</button>
          </>
        ) : (
          <>
            <form onSubmit={pruefen} className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1 text-sm font-bold">
                Gehalt der Probe
                <span className="flex items-center gap-2">
                  <input className="input w-28" inputMode="decimal" value={eingabe} onChange={e => { setEingabe(e.target.value); setUrteil(null); }} disabled={urteil?.ok} />
                  <span className="font-normal text-muted">mol/L</span>
                </span>
              </label>
              {!urteil?.ok && <button type="submit" className="btn-primary">Prüfen</button>}
              {!urteil?.ok && <button type="button" className="btn-secondary" aria-expanded={weg} onClick={() => setWeg(!weg)}>Rechenweg</button>}
            </form>
            {weg && !urteil?.ok && (
              <ol className="list-decimal pl-5 text-sm flex flex-col gap-1 text-muted">
                <li>Stoffmenge aus der Bürette: {mlText(verbrauch)} · 0,1 mmol/mL = … mmol</li>
                <li>Säure und Base reagieren hier 1 : 1. In der Probe war also genauso viel.</li>
                <li>Gehalt = Stoffmenge : 20 mL. (1 mmol/mL ist dasselbe wie 1 mol/L.)</li>
              </ol>
            )}
            {urteil?.ok && <p className="text-sm font-bold text-ok">✓ {urteil.titel}. <span className="font-normal text-fg">{urteil.text}</span></p>}
            {urteil && !urteil.ok && (
              <Tipp text={urteil.text} titel={urteil.titel}>
                <p className="text-sm"><b className="text-warn">{urteil.titel}.</b> {urteil.text}</p>
              </Tipp>
            )}
            <div className="flex flex-wrap gap-2">
              {!urteil?.ok && <button type="button" className="btn-secondary" onClick={onNeu}>↺ Dieselbe Probe noch einmal</button>}
              <button type="button" className={urteil?.ok ? "btn-primary" : "btn-secondary"} onClick={onProbe}>Andere Probe</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export function Gehalt() {
  const [x, setX] = useState<Paarung | null>(null);
  const [ind, setInd] = useState<IndikatorId>("phenol");
  const [runde, setRunde] = useState(0);
  const holen = () => {
    setX(zieheProbe(x?.id));
    setRunde(r => r + 1);
  };
  if (!x) return (
    <section className="card p-4 flex flex-col gap-3 max-w-2xl">
      <h2 className="font-black">Wie viel steckt in der Flasche?</h2>
      <p className="text-sm">Mit einer Titration findest du es heraus: Du gibst zu einer Säure so lange Lauge (oder zu einer Lauge so lange Säure), bis nichts mehr übrig ist, und liest ab, wie viel du gebraucht hast. pH-Meter und Kurve bleiben diesmal weg, du hast nur die Farbe.</p>
      <button type="button" className="btn-primary self-start" onClick={holen}>Probe holen</button>
    </section>
  );
  return (
    <div className="flex flex-col gap-3">
      <IndikatorWahl ind={ind} setze={setInd} liste={["phenol", "btb", "methyl"]} />
      {!passt(x, ind) && <p className="text-sm text-muted">Überlege, ob dieser Indikator hier passt. Unter »Welcher Indikator?« kannst du es prüfen.</p>}
      <Messung key={`${x.id}-${runde}`} x={x} ind={ind} onNeu={() => setRunde(r => r + 1)} onProbe={holen} />
    </div>
  );
}
