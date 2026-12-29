"use client";
/** Spiel »Spiegellaser«: Der Strahl muss über die Spiegelebene ins Ziel. Der Trick ist der Bildpunkt hinter dem Spiegel. */
import { useMemo, useState } from "react";
import { MathText } from "@/components/MathText";
import Raum from "@/components/bausteine/oberstufe/Raum";
import { usePfad } from "@/components/bausteine/oberstufe/Lernpfad";
import { useTakt } from "@/components/bausteine/useTakt";
import { leseVektor, vt, Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { add, betrag, mal, spiegel, sub, type Ding, type V3 } from "@/lib/bausteine/oberstufe/raum";
import { etx, ptx } from "@/lib/vektoren/lektionen";
import { laserPunkte, RUNDEN, schiesse, schuss, type Schuss, type Strahl } from "@/lib/vektoren/spiele";

export default function Laser() {
  const { eA, spielEnde, best } = usePfad();
  const [plan, setPlan] = useState<Schuss[] | null>(null), [nr, setNr] = useState(0), [versuch, setVersuch] = useState(1), [ein, setEin] = useState(""), [strahl, setStrahl] = useState<Strahl | null>(null), [t, setT] = useState(0), [punkte, setPunkte] = useState(0), [bild, setBild] = useState(false);
  const s = plan?.[nr], r = leseVektor(ein), gut = r?.length === 3 && betrag(r as V3) > 0, an = t >= 1, vorbei = an && !!strahl && (strahl.treffer || versuch >= 3);
  useTakt(dt => setT(x => Math.min(1, x + dt * 1.1)), !!strahl && !an);
  const fest = useMemo<Ding[]>(() => { if (!s) return []; const b = spiegel(s.ziel, s.spiegel); return [
    { art: "ebene", e: s.spiegel, farbe: "#7dd3fc", name: "Spiegel" }, { art: "modell", typ: "ziel", p: s.ziel, farbe: "#fbbf24", name: `Z(${s.ziel.join(" | ").replace(/-/g, "−")})` }, { art: "strecke", von: [s.ziel[0], s.ziel[1], 0], nach: s.ziel, farbe: "#fbbf24", gestrichelt: true }, { art: "strecke", von: [s.laser[0], s.laser[1], 0], nach: s.laser, farbe: "#f472b6", gestrichelt: true },
    ...(bild ? [{ art: "punkt" as const, p: b, farbe: "#a78bfa", name: "Z′" }, { art: "strecke" as const, von: s.ziel, nach: b, farbe: "#a78bfa", gestrichelt: true }, { art: "strecke" as const, von: s.laser, nach: b, farbe: "#a78bfa", gestrichelt: true }] : [])]; }, [s, bild]);
  const bewegt = useMemo<Ding[]>(() => {
    if (!s) return [];
    const zeigt = gut ? (r as V3) : ([0, 0, 1] as V3), d: Ding[] = [{ art: "modell", typ: "laser", p: s.laser, richtung: zeigt, farbe: "#f472b6", name: `L(${s.laser.join(" | ").replace(/-/g, "−")})` }];
    if (strahl) { const l = strahl.ecken.slice(1).map((p, i) => betrag(sub(p, strahl.ecken[i]))); let rest = t * l.reduce((a, b) => a + b, 0); l.forEach((x, i) => { if (rest <= 0) return; d.push({ art: "strecke", von: strahl.ecken[i], nach: add(strahl.ecken[i], mal(Math.min(1, rest / x), sub(strahl.ecken[i + 1], strahl.ecken[i]))), farbe: "#ff3b81", dick: 0.045 }); rest -= x; }); }
    return d;
  }, [s, strahl, t, ein]); // eslint-disable-line react-hooks/exhaustive-deps
  const runde = (i: number) => { setNr(i); setVersuch(1); setEin(""); setStrahl(null); setT(0); setBild(false); };
  const los = () => { setPlan(Array.from({ length: RUNDEN }, (_, i) => schuss(new Wuerfel(Math.floor(Math.random() * 1e9)), i, eA))); setPunkte(0); runde(0); };
  if (!plan || !s) return <div className="flex flex-col items-start gap-3"><p className="text-sm">Der Laser L soll das Ziel Z treffen, aber nur über den Spiegel. Je Runde hast du drei Schüsse: 20, 12 und 6 Punkte. {eA ? "Auf eA stehen die Spiegel ab der dritten Runde schräg." : "Alle Spiegel sind parallel zu einer Koordinatenebene."}</p><button type="button" className="btn-primary" onClick={los}>Los</button></div>;
  const feuer = (e: React.FormEvent) => {
    e.preventDefault(); if (!gut || strahl) return;
    const x = schiesse(s, r as V3); setStrahl(x); setT(0);
    if (!x.treffer && versuch < 3) return;
    const p = punkte + (x.treffer ? laserPunkte(versuch) : 0); setPunkte(p);
    if (nr === RUNDEN - 1) spielEnde("laser", p, `Spiegellaser: ${p} Punkte`);
  };
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap gap-x-5 font-bold"><span>Runde {nr + 1} von {RUNDEN}</span><span>{punkte} Punkte</span><span className="text-muted">Schuss {versuch} von 3</span></div>
    <Raum key={nr} dinge={fest} bewegt={bewegt} label="Laser, Spiegelebene und Ziel" w={6} unten={s.spiegel.n[2] ? -6 : 0} hoehe={500} stil="nacht" />
    <p className="text-center"><MathText text={`$L${ptx(s.laser)}$, $\\;Z${ptx(s.ziel)}$, $\\;$ Spiegel $${etx(s.spiegel)}$`} /></p>
    <form onSubmit={feuer} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm font-bold">Richtung des Strahls<input className="input w-52" value={ein} disabled={!!strahl} onChange={e => setEin(e.target.value)} placeholder="z. B. 1 | −2 | 3" autoComplete="off" /></label>
      {!strahl && <><button className="btn-primary" disabled={!gut}>Feuer!</button><button type="button" className="btn-secondary" aria-pressed={bild} onClick={() => setBild(!bild)}>💡 {bild ? "Bildpunkt verbergen" : "Tipp: Bildpunkt zeigen"}</button></>}
      {an && strahl && !vorbei && <button type="button" className="btn-primary" onClick={() => { setStrahl(null); setT(0); setVersuch(versuch + 1); setBild(true); }}>Nächster Schuss</button>}
      {vorbei && nr < RUNDEN - 1 && <button type="button" className="btn-primary" onClick={() => runde(nr + 1)}>Nächste Runde</button>}
      {vorbei && nr === RUNDEN - 1 && <><b className="text-accent">{punkte} von 100 Punkten. Bestwert: {best.laser ?? punkte}</b><button type="button" className="btn-primary" onClick={los}>Noch einmal</button></>}
    </form>
    <div role="status">{an && strahl && (strahl.treffer ? <p className="font-bold text-ok">Treffer!</p> : <p className="font-bold text-bad">{strahl.abstand === Infinity ? "Der Strahl trifft den Spiegel gar nicht." : "Vorbei."}</p>)}
      {vorbei && <p className="text-sm"><MathText text={`Der Trick: Spiegle $Z$ an der Ebene, das gibt $Z'${ptx(spiegel(s.ziel, s.spiegel))}$. Dann ziel vom Laser aus genau darauf: $\\overrightarrow{LZ'} = ${vt(s.antwort)}$. Der Spiegel klappt den Strahl von $Z'$ nach $Z$.`} /></p>}
      {bild && !strahl && <p className="text-sm">Z′ ist das Spiegelbild des Ziels. Ziel so, als wäre der Spiegel ein Fenster und Z′ dahinter.</p>}</div>
  </div>;
}
