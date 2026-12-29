"use client";
/** Spiel »Würfel-Detektiv«: mit möglichst wenigen Würfen entscheiden, ob ein Würfel gezinkt ist. */
import { useState } from "react";
import Plot, { FARBE } from "@/components/bausteine/oberstufe/Plot";
import { usePfad } from "@/components/bausteine/oberstufe/Lernpfad";
import { Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { detektivPunkte, fall, FALSCH, PACK, PACKS, RUNDEN, type Fall } from "@/lib/stochastik-sek2/spiele";
import { konfidenz, ziehe } from "@/lib/stochastik-sek2/verteilung";
import { z } from "@/lib/bausteine/zahlen";

const NAMEN = ["Der Würfel vom Jahrmarkt", "Der Würfel aus dem Keller", "Der goldene Würfel", "Der Würfel vom Onkel", "Der Würfel ohne Absender"];
const AUGEN = [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]];
const neu = () => fall(new Wuerfel(Math.floor(Math.random() * 1e9)));
export default function Detektiv() {
  const { spielEnde, best } = usePfad();
  const [f, setF] = useState<Fall | null>(null), [nr, setNr] = useState(0), [stand, setStand] = useState<number[]>([]), [urteil, setUrteil] = useState<boolean | null>(null), [punkte, setPunkte] = useState(0);
  if (!f) return <div className="flex flex-col items-start gap-3"><p className="text-sm">Fünf Würfel, etwa die Hälfte ist gezinkt: Bei ihnen kommt die Sechs zu oft oder zu selten. Du darfst in Päckchen zu {PACK} würfeln. Ein richtiges Urteil bringt 20 Punkte, ab dem zweiten Päckchen kostet jedes einen davon. Ein falsches Urteil kostet {FALSCH} Punkte.</p><button type="button" className="btn-primary" onClick={() => { setF(neu()); setNr(0); setStand([]); setUrteil(null); setPunkte(0); }}>Fall übernehmen</button></div>;
  const m = stand.length, n = m * PACK, k = stand[m - 1] ?? 0, h = n ? k / n : 0, iv = n ? konfidenz(h, n) : null, offen = urteil === null;
  const sag = (g: boolean) => { const p = Math.max(0, punkte + detektivPunkte(f, g, m)); setUrteil(g); setPunkte(p); if (nr === RUNDEN - 1) spielEnde("detektiv", p, `Würfel-Detektiv: ${p} Punkte`); };
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap gap-x-5 font-bold"><span>Fall {nr + 1} von {RUNDEN}: {NAMEN[nr]}</span><span>{punkte} Punkte</span>{offen && <span className="text-muted">Richtig wäre jetzt {detektivPunkte(f, f.gezinkt, m)} Punkte wert</span>}</div>
    <div className="grid items-center gap-4 lg:grid-cols-[15rem_1fr]">
      <svg viewBox="0 0 240 220" role="img" aria-label="Würfel unter der Schreibtischlampe" className="mx-auto w-60">
        <defs><radialGradient id="de-l" cx=".5" cy=".55" r=".6"><stop offset="0" stopColor="#fde9b8" /><stop offset=".55" stopColor="#b98a4a" /><stop offset="1" stopColor="#3b2a1d" /></radialGradient></defs>
        <rect width="240" height="220" rx="14" fill="url(#de-l)" /><ellipse cx="124" cy="172" rx="66" ry="14" fill="#2a1a10" opacity=".45" />
        <g strokeLinejoin="round" stroke="#7f1d1d" strokeWidth="2"><path d="M120 44L180 72L120 102L60 72Z" fill="#fca5a5" /><path d="M60 72L120 102V170L60 138Z" fill="#dc2626" /><path d="M180 72L120 102V170L180 138Z" fill="#991b1b" /></g>
        {/* Oben die Sechs, links die Eins, rechts die Zwei */}
        <g fill="#fff">{AUGEN.map(([a, b]) => <ellipse key={`${a}${b}`} cx={120 + (a - 1) * 15 - (b - 1) * 15} cy={73 + (a - 1) * 7 + (b - 1) * 7.5} rx="5.5" ry="3.4" />)}<ellipse cx="90" cy="120" rx="6" ry="8" /><ellipse cx="137" cy="110" rx="4.5" ry="7" /><ellipse cx="163" cy="132" rx="4.5" ry="7" /></g>
        <g transform="rotate(28 176 160)"><circle cx="176" cy="150" r="27" fill="#bfe7ff" fillOpacity=".3" stroke="#e5e7eb" strokeWidth="6" /><rect x="171" y="178" width="10" height="38" rx="5" fill="#4b2e18" /></g>
      </svg>
      <Plot label="Konfidenzintervall je Päckchen" hoehe={300} x={[0, PACKS * PACK]} y={[0, 0.45]} xName="Würfe" yName="Anteil Sechsen" kurven={[{ f: () => 1 / 6, farbe: FARBE.grau, gestrichelt: true, breite: 2 }, ...(!offen && f.gezinkt ? [{ f: () => f.p, farbe: FARBE.d, breite: 2 }] : [])]}>
        {ax => stand.map((q, i) => { const w = (i + 1) * PACK, [a, b] = konfidenz(q / w, w), raus = a > 1 / 6 || b < 1 / 6; return <g key={i} stroke={raus ? FARBE.d : FARBE.f} fill={raus ? FARBE.d : FARBE.f}><line x1={ax.sx(w)} x2={ax.sx(w)} y1={ax.sy(a)} y2={ax.sy(b)} strokeWidth={6} strokeLinecap="round" strokeOpacity={i === m - 1 ? 1 : 0.4} /><circle cx={ax.sx(w)} cy={ax.sy(q / w)} r={5} /></g>; })}
      </Plot>
    </div>
    <p className="text-center font-bold" aria-live="polite">{iv ? <>{k} Sechsen in {n} Würfen, h = {z(h, 3)}. 95-%-Konfidenzintervall [{z(iv[0], 3)}; {z(iv[1], 3)}]</> : "Noch nicht gewürfelt. Fair heißt: p = 1/6 ≈ 0,167."}</p>
    {offen ? <div className="flex flex-wrap justify-center gap-2"><button type="button" className="btn-secondary" disabled={m >= PACKS} onClick={() => setStand([...stand, k + ziehe(PACK, f.p)])}>🎲 {PACK}-mal würfeln</button><button type="button" className="btn-primary" disabled={!m} onClick={() => sag(false)}>Fair!</button><button type="button" className="btn-primary" disabled={!m} onClick={() => sag(true)}>Gezinkt!</button></div>
      : <div role="status" className="flex flex-wrap items-center gap-3"><p><b className={urteil === f.gezinkt ? "text-ok" : "text-bad"}>{urteil === f.gezinkt ? `Fall gelöst: ${detektivPunkte(f, urteil, m)} Punkte.` : `Leider falsch, minus ${FALSCH} Punkte.`}</b> {f.gezinkt ? `Der Würfel war gezinkt, p = ${z(f.p)}.` : "Der Würfel war fair."} {iv && (urteil === f.gezinkt ? "" : f.gezinkt ? "1/6 lag noch im Intervall oder du hast ihm zu früh geglaubt. »Verträglich mit 1/6« heißt nicht »bewiesen fair«." : "Auch ein fairer Würfel verlässt manchmal das Intervall, bei 95 % Sicherheit in etwa 5 von 100 Fällen. Und wer nach jedem Päckchen neu hinschaut, erwischt so einen Ausreißer noch öfter.")}</p>
        {nr < RUNDEN - 1 ? <button type="button" className="btn-primary" onClick={() => { setF(neu()); setNr(nr + 1); setStand([]); setUrteil(null); }}>Nächster Fall</button> : <><b className="text-accent">{punkte} von 100. Bestwert: {best.detektiv ?? punkte}</b><button type="button" className="btn-primary" onClick={() => { setF(neu()); setNr(0); setStand([]); setUrteil(null); setPunkte(0); }}>Neue Akten</button></>}</div>}
  </div>;
}
