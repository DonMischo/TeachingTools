"use client";
/** Spiel »Drohnenkurier«: eine Linearkombination fliegen, ohne an einem Hochhaus hängen zu bleiben. */
import { useMemo, useState } from "react";
import { Tex } from "@/components/Tex";
import Raum from "@/components/bausteine/oberstufe/Raum";
import { usePfad } from "@/components/bausteine/oberstufe/Lernpfad";
import { useTakt } from "@/components/bausteine/useTakt";
import { vt, Wuerfel, zt } from "@/lib/bausteine/oberstufe/aufgabe";
import { add, betrag, mal, sub, type Ding, type V3 } from "@/lib/bausteine/oberstufe/raum";
import { auftrag, fliege, kurierPunkte, RUNDEN, STADT, type Auftrag, type Flugweg } from "@/lib/vektoren/spiele";
import { z } from "@/lib/bausteine/zahlen";

const FARBEN = ["#fb7185", "#4ade80", "#60a5fa"], TEMPO = 4;
const neuerPlan = () => Array.from({ length: RUNDEN }, (_, i) => auftrag(new Wuerfel(Math.floor(Math.random() * 1e9)), i));
export default function Drohne() {
  const { spielEnde, best } = usePfad();
  const [plan, setPlan] = useState<Auftrag[] | null>(null), [nr, setNr] = useState(0), [k, setK] = useState([0, 0, 0]), [reihe, setReihe] = useState([0, 1, 2]), [versuch, setVersuch] = useState(0), [punkte, setPunkte] = useState(0);
  const [flug, setFlug] = useState<Flugweg | null>(null), [weg, setWeg] = useState(0), a = plan?.[nr];
  const laengen = flug ? flug.ecken.slice(1).map((p, i) => betrag(sub(p, flug.ecken[i]))) : [], ganz = laengen.reduce((s, x) => s + x, 0);
  // Am Turm endet der Flug mitten auf der Strecke
  const halt = flug?.ende === "turm" ? ganz - laengen[laengen.length - 1] * 0.5 : ganz, fertig = !!flug && weg >= halt;
  useTakt(dt => {
    const n = Math.min(halt, weg + dt * TEMPO); setWeg(n);
    if (n < halt || !flug || flug.ende !== "ziel") return;
    const p = punkte + kurierPunkte(versuch); setPunkte(p);
    if (nr === RUNDEN - 1) spielEnde("drohne", p, `Drohnenkurier: ${p} Punkte`);
  }, !!flug && !fertig);
  const ort = useMemo<V3>(() => { if (!a) return [0, 0, 0]; if (!flug) return a.start; let r = weg; for (let i = 0; i < laengen.length; i++) { if (r <= laengen[i]) return add(flug.ecken[i], mal(laengen[i] ? r / laengen[i] : 0, sub(flug.ecken[i + 1], flug.ecken[i]))); r -= laengen[i]; } return flug.ecken[flug.ecken.length - 1]; }, [a, flug, weg]); // eslint-disable-line react-hooks/exhaustive-deps
  const stadt = useMemo<Ding[]>(() => (a ? [...a.tuerme.map((t, i): Ding => ({ art: "turm", ...t, hell: i % 3 === 0 })), { art: "modell", typ: "paket", p: a.ziel, farbe: "#fbbf24", name: `Paket (${a.ziel.map(x => z(x)).join(" | ")})` }, { art: "strecke", von: [a.ziel[0], a.ziel[1], 0], nach: a.ziel, farbe: "#fbbf24", gestrichelt: true }] : []), [a]);
  const bewegt = useMemo<Ding[]>(() => {
    if (!a) return [];
    const d: Ding[] = [{ art: "modell", typ: "drohne", p: ort, farbe: "#38bdf8", name: flug ? undefined : `Start (${a.start.map(x => z(x)).join(" | ")})` }];
    if (!flug) { a.triebwerke.forEach((t, i) => d.push({ art: "pfeil", von: a.start, nach: add(a.start, t), farbe: FARBEN[i] })); d.push({ art: "strecke", von: [a.start[0], a.start[1], 0], nach: a.start, farbe: "#38bdf8", gestrichelt: true }); }
    else { let r = weg; for (let i = 0; i < laengen.length && r > 0; i++) { const t = Math.min(1, r / (laengen[i] || 1)); d.push({ art: "strecke", von: flug.ecken[i], nach: add(flug.ecken[i], mal(t, sub(flug.ecken[i + 1], flug.ecken[i]))), farbe: "#38bdf8", dick: 0.07 }); r -= laengen[i]; } }
    return d;
  }, [a, ort, flug]); // eslint-disable-line react-hooks/exhaustive-deps
  const runde = (i: number) => { setNr(i); setK([0, 0, 0]); setReihe([0, 1, 2]); setVersuch(1); setFlug(null); setWeg(0); };
  if (!plan || !a) return <div className="flex flex-col items-start gap-3"><p className="text-sm">Fünf Pakete warten über der Stadt. Jedes Triebwerk schiebt die Drohne um seinen Vektor, so oft du willst, auch rückwärts. Die Summe muss stimmen, und auf dem Weg darf kein Hochhaus stehen.</p><button type="button" className="btn-primary" onClick={() => { setPlan(neuerPlan()); setPunkte(0); runde(0); }}>Schicht beginnen</button></div>;
  const ziel = sub(a.ziel, a.start), ergebnis = flug && fertig ? flug.ende : null, aus = ergebnis === "ziel" && nr === RUNDEN - 1;
  const tausche = (i: number) => setReihe(r => { const n = [...r]; [n[i], n[i - 1]] = [n[i - 1], n[i]]; return n; });
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap gap-x-5 font-bold"><span>Paket {nr + 1} von {RUNDEN}</span><span>{punkte} Punkte</span><span className="text-muted">Flug {versuch}: {kurierPunkte(versuch)} Punkte möglich</span></div>
    <Raum key={nr} dinge={stadt} bewegt={bewegt} label="Nächtliche Stadt mit Drohne und Paket" w={STADT} unten={0} hoehe={520} stil="nacht" blick={[15, 11, 13]} />
    <div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={`${reihe.map((i, j) => `${j && k[i] >= 0 ? "+" : ""} ${zt(k[i])} \\cdot ${vt(a.triebwerke[i])}`).join(" ")} \\overset{?}{=} ${vt(a.ziel)} - ${vt(a.start)} = ${vt(ziel)}`} /></div>
    <div className="grid gap-2 md:grid-cols-3">{reihe.map((i, j) => <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-page p-2" style={{ borderLeft: `6px solid ${FARBEN[i]}` }}>
      <span className="text-xs text-muted">{j + 1}.</span><Tex tex={vt(a.triebwerke[i])} />
      <button type="button" className="btn-secondary px-3" aria-label={`Triebwerk ${i + 1} seltener`} disabled={!!flug} onClick={() => setK(k.map((x, q) => (q === i ? Math.max(-6, x - 1) : x)))}>−</button><b className="w-8 text-center text-lg tabular-nums">{z(k[i])}</b><button type="button" className="btn-secondary px-3" aria-label={`Triebwerk ${i + 1} öfter`} disabled={!!flug} onClick={() => setK(k.map((x, q) => (q === i ? Math.min(6, x + 1) : x)))}>+</button>
      {j > 0 && <button type="button" className="btn-secondary px-2 text-xs" aria-label={`Triebwerk ${i + 1} früher feuern`} disabled={!!flug} onClick={() => tausche(j)}>← früher</button>}</div>)}</div>
    <div className="flex flex-wrap items-center gap-3">
      {!flug && <button type="button" className="btn-primary" disabled={k.every(x => !x)} onClick={() => { setFlug(fliege(a, k, reihe)); setWeg(0); }}>Abflug</button>}
      <p role="status" className={`font-bold ${ergebnis === "ziel" ? "text-ok" : ergebnis ? "text-bad" : ""}`}>{ergebnis === "ziel" ? "Zugestellt!" : ergebnis === "turm" ? "Krach! Da stand ein Hochhaus. Ändere die Reihenfolge, die Summe bleibt dieselbe." : ergebnis === "boden" ? "Zu tief, die Drohne ist auf der Straße gelandet." : ergebnis === "daneben" ? `Daneben. Es fehlen noch (${sub(a.ziel, flug!.ecken[flug!.ecken.length - 1]).map(x => z(x)).join(" | ")}).` : flug ? "Unterwegs …" : ""}</p>
      {ergebnis && ergebnis !== "ziel" && <button type="button" className="btn-primary" onClick={() => { setFlug(null); setWeg(0); setVersuch(versuch + 1); }}>Zurück zum Start</button>}
      {ergebnis === "ziel" && !aus && <button type="button" className="btn-primary" onClick={() => runde(nr + 1)}>Nächstes Paket</button>}
      {aus && <><b className="text-accent">Feierabend: {punkte} von 100 Punkten. Bestwert: {best.drohne ?? punkte}</b><button type="button" className="btn-primary" onClick={() => { setPlan(neuerPlan()); setPunkte(0); runde(0); }}>Neue Schicht</button></>}
    </div>
  </div>;
}
