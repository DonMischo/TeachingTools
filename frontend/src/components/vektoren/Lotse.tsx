"use client";
/** Spiel »Fluglotse«: Lage zweier Flugbahnen beurteilen, bevor die Flugzeuge am kritischen Punkt sind. */
import { useMemo, useState } from "react";
import { Tex } from "@/components/Tex";
import Raum from "@/components/bausteine/oberstufe/Raum";
import { usePfad } from "@/components/bausteine/oberstufe/Lernpfad";
import { useTakt } from "@/components/bausteine/useTakt";
import { Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { auf, betrag, sub, type Ding } from "@/lib/bausteine/oberstufe/raum";
import { gtx } from "@/lib/vektoren/lektionen";
import { lagebild, lotsenPunkte, RUNDEN, URTEILE, type Lagebild } from "@/lib/vektoren/spiele";
import { z } from "@/lib/bausteine/zahlen";

/** Zeiteinheiten je Sekunde: rund 40 Sekunden bis zum kritischen Punkt */
const TEMPO = 0.09;
const neu = () => lagebild(new Wuerfel(Math.floor(Math.random() * 1e9)));
export default function Lotse() {
  const { spielEnde, best } = usePfad();
  const [l, setL] = useState<Lagebild | null>(null), [nr, setNr] = useState(0), [t, setT] = useState(0), [urteil, setUrteil] = useState<number | null>(null), [punkte, setPunkte] = useState(0);
  const offen = l !== null && urteil === null;
  const sag = (u: number, jetzt: number) => { if (!l || !offen) return; const p = punkte + (u < 0 ? 0 : lotsenPunkte(l, u, jetzt)); setUrteil(u); setPunkte(p); if (nr === RUNDEN - 1) spielEnde("lotse", p, `Fluglotse: ${p} Punkte`); };
  // Nach dem Urteil fliegen beide im Zeitraffer weiter, damit man sieht, was passiert wäre
  useTakt(dt => { if (!l) return; const n = Math.min(l.frist + (offen ? 0 : 1), t + dt * (offen ? TEMPO : 1)); setT(n); if (offen && n >= l.frist) sag(-1, n); }, l !== null && t < l.frist + (offen ? 0 : 1));
  const bahnen = useMemo<Ding[]>(() => (l ? [{ art: "gerade", g: l.a, farbe: "#fb7185", name: "A" }, { art: "gerade", g: l.b, farbe: "#38bdf8", name: "B" }] : []), [l]);
  const bewegt = useMemo<Ding[]>(() => { if (!l) return []; const a = auf(l.a, t), b = auf(l.b, t), knall = betrag(sub(a, b)) < 0.35;
    return [{ art: "modell", typ: "flugzeug", p: a, richtung: l.a.r, farbe: "#fb7185" }, { art: "modell", typ: "flugzeug", p: b, richtung: l.b.r, farbe: "#38bdf8" }, { art: "strecke", von: [a[0], a[1], 0], nach: a, farbe: "#fb7185", gestrichelt: true }, { art: "strecke", von: [b[0], b[1], 0], nach: b, farbe: "#38bdf8", gestrichelt: true }, ...(knall ? [{ art: "modell" as const, typ: "ziel" as const, p: a, farbe: "#fbbf24" }] : [])]; }, [l, t]);
  const start = () => { setL(neu()); setNr(0); setT(0); setUrteil(null); setPunkte(0); };
  if (!l) return <div className="flex flex-col items-start gap-3"><p className="text-sm">Fünf Fälle. Für beide Flugzeuge ist t dieselbe Uhr, in Minuten. Urteile, bevor sie am kritischen Punkt sind: 15 Punkte für das richtige Urteil, bis zu 5 für Schnelligkeit. Papier und Stift bereitlegen, etwa 30 bis 45 Sekunden hast du je Fall.</p><button type="button" className="btn-primary" onClick={start}>Dienst antreten</button></div>;
  const ende = !offen && nr === RUNDEN - 1;
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-x-5 font-bold"><span>Fall {nr + 1} von {RUNDEN}</span><span>{punkte} Punkte</span><span className="tabular-nums">t = {z(t, 1)} min</span><div className="h-2 min-w-32 flex-1 overflow-hidden rounded-full bg-page" aria-hidden><div className="h-full bg-accent" style={{ width: `${100 * Math.max(0, 1 - t / l.frist)}%` }} /></div></div>
    <Raum key={nr} dinge={bahnen} bewegt={bewegt} label="Zwei Flugbahnen im Raum" w={9} unten={0} hoehe={480} stil="nacht" />
    <div className="flex flex-col items-center gap-2 overflow-x-auto overflow-y-hidden py-1"><Tex tex={gtx(l.a, "A")} /><Tex tex={gtx(l.b, "B")} /></div>
    <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Urteil">{URTEILE.map((u, i) => <button key={u} type="button" disabled={!offen} onClick={() => sag(i, t)} className={`rounded-xl border-2 px-4 py-2 font-bold ${offen ? "border-line bg-page hover:border-accent" : i === l.urteil ? "border-ok bg-ok/10 text-ok" : i === urteil ? "border-bad bg-bad/10 text-bad" : "border-line opacity-50"}`}>{u}</button>)}</div>
    {!offen && <div role="status" className="flex flex-wrap items-center gap-3"><p><b className={urteil === l.urteil ? "text-ok" : "text-bad"}>{urteil === l.urteil ? "Richtig." : urteil === -1 ? "Zu spät." : "Falsch."}</b> {l.satz}</p>
      {ende ? <><b className="text-accent">Dienstschluss: {punkte} von 100. Bestwert: {best.lotse ?? punkte}</b><button type="button" className="btn-primary" onClick={start}>Neuer Dienst</button></> : <button type="button" className="btn-primary" onClick={() => { setL(neu()); setNr(nr + 1); setT(0); setUrteil(null); }}>Nächster Fall</button>}</div>}
  </div>;
}
