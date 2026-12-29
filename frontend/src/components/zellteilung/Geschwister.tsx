"use client";
/** Warum Geschwister verschieden sind: Paare umdrehen, alle acht Keimzellen sammeln, dann zwei Geschwister Stück für Stück vergleichen. */
import { useMemo, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { useLexiEreignis } from "@/components/begleiterin/useLexiOrt";
import { rng } from "@/lib/bausteine/rng";
import { falterGenom, laenge, type Genom } from "@/lib/zellteilung/chromosom";
import { neu, zelle, zug } from "@/lib/zellteilung/teilung";
import { gemeinsam, kind } from "@/lib/zellteilung/zucht";
import { dazu, type BlattProps } from "@/lib/zellteilung/sitzung";
import { STUECK, type Punkt } from "@/lib/zellteilung/form";
import { Satz, Stab } from "./Zeichnung";

const GENOM = falterGenom("DRG", "drg", "m", 0, 2), VATER = falterGenom("DR", "dr", "m", 0), MUTTER = falterGenom("DR", "dr", "w", 2);
/** Dieselbe Teilung wie auf der Werkbank; die Knöpfe sagen nur, welcher Partner nach links geht */
export function teileMit(seiten: boolean[]): [Genom, Genom] {
  let t = zug(neu("meiose", GENOM, false), { art: "verdoppeln" });
  for (const c of t.chroms) t = zug(t, { art: "reihe", chrom: c.id }); t = zug(t, { art: "weiter" });
  seiten.forEach((s, p) => { t = zug(t, { art: "ziehe", faden: 4 * p, seite: s ? -1 : 1 }); }); t = zug(t, { art: "schnuere" });
  for (const c of t.chroms) t = zug(t, { art: "ziehe", faden: 2 * c.id, seite: 1 }); t = zug(t, { art: "schnuere" });
  return [zelle(t, 0), zelle(t, 2)];
}
const schluessel = (g: Genom) => g.map(s => (s.glas[0] === 0 ? "b" : "k")).join("");
const ALLE = Array.from({ length: 8 }, (_, i) => [0, 1, 2].map(p => ((i >> p) & 1 ? "k" : "b")).join(""));
const reihe = (s: Genom[number], x: number, y: number): Punkt[] => Array.from({ length: laenge(s) + 1 }, (_, i) => [x + i * STUECK * 1.5, y]);
const zahl = (n: number) => (2 ** n).toLocaleString("de-DE");
const PAARE = 200;

export default function Geschwister({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), lexi = useLexiEreignis(), [seiten, setSeiten] = useState([true, true, true]), [album, setAlbum] = useState<string[]>([]), [n, setN] = useState(3), [wurf, setWurf] = useState(0), [tausch, setTausch] = useState(true);
  const fertig = fortschritt.geloest.includes("acht"), [links, rechts] = useMemo(() => teileMit(seiten), [seiten]);
  const sammle = () => {
    const neu8 = [...new Set([...album, schluessel(links), schluessel(rechts)])]; setAlbum(neu8);
    if (neu8.length === 8 && album.length < 8) { melden.geloest("acht", true, "Alle acht Keimzellen gesammelt"); aendere(f => dazu(f, "acht")); }
  };
  const [a, b] = useMemo(() => { const z = rng(wurf * 7919 + 1); return [kind(VATER, MUTTER, z, tausch), kind(VATER, MUTTER, z, tausch)]; }, [wurf, tausch]);
  const verteilung = useMemo(() => { const z = rng(4711), f = Array(21).fill(0) as number[]; for (let i = 0; i < PAARE; i++) f[Math.round(gemeinsam(kind(VATER, MUTTER, z, tausch), kind(VATER, MUTTER, z, tausch)) * 20)]++; return f; }, [tausch]);
  const hoch = Math.max(...verteilung);
  return (
    <div className="flex flex-col gap-4">
      <section className="card p-4 flex flex-col gap-3">
        <h2 className="font-bold text-lg">Wie viele verschiedene Keimzellen kann ein Falter machen?</h2>
        <p>In der ersten Reifeteilung steht jedes Paar für sich. Dreh die Paare um und lege die beiden Keimzellen ins Album. Der Tausch von Enden ist hier ausgeschaltet.</p>
        <div className="grid md:grid-cols-[1fr_auto_1fr] gap-3 items-center">
          {[links, rechts].map((g, i) => <div key={i} className={`rounded-xl border border-line p-2 text-center text-sm ${i ? "md:order-3" : ""}`} style={{ background: "linear-gradient(135deg, #fbf3e2, #b9b0d2)", color: "#211a35" }}><Satz straenge={g} titel={`Keimzelle ${i ? "rechts" : "links"}: ${schluessel(g)}`} className="w-full max-w-56 mx-auto h-auto" />{i ? "rechts" : "links"}</div>)}
          <div className="flex md:flex-col flex-wrap gap-2 md:order-2">
            {[0, 1, 2].map(p => <button key={p} type="button" className="btn-secondary" aria-pressed={!seiten[p]} onClick={() => setSeiten(s => s.map((x, i) => (i === p ? !x : x)))}>⇄ Paar {p + 1} umdrehen</button>)}
            <button type="button" className="btn-primary" onClick={sammle}>Ins Album</button>
          </div>
        </div>
        <p className="text-sm font-bold" aria-live="polite">Album: {album.length} von 8 {(album.length === 8 || fertig) && "✓ 2 · 2 · 2 = 8. Jedes weitere Paar verdoppelt die Zahl."}</p>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {ALLE.map(k => { const da = album.includes(k); return <div key={k} className={`rounded-lg border ${da ? "border-ok/40" : "border-dashed border-line"}`} style={da ? { background: "linear-gradient(135deg, #fbf3e2, #cfc6e2)" } : undefined}>{da ? <Satz straenge={[0, 1, 2].map(p => GENOM[2 * p + (k[p] === "k" ? 1 : 0)])} titel={`gesammelt: ${k}`} /> : <div className="grid place-items-center text-muted aspect-[.7]">?</div>}</div>; })}
        </div>
      </section>
      <section className="card p-4 flex flex-col gap-3">
        <h2 className="font-bold text-lg">Und mit mehr Paaren?</h2>
        <label className="flex flex-wrap items-center gap-3">Chromosomenpaare: {n}<input type="range" min={1} max={31} value={n} data-lexi="paare" className="flex-1 min-w-40" onChange={e => setN(+e.target.value)} /></label>
        <div className="flex flex-wrap gap-2 text-sm">{([["Fruchtfliege", 4], ["Mensch", 23], ["Birkenspanner", 31]] as const).map(([w, p]) => <button key={w} type="button" className={`chip ${n === p ? "chip-on" : ""}`} onClick={() => { setN(p); lexi("geaendert:paare"); }}>{w}: {p}</button>)}</div>
        <p className="text-xl font-bold tabular-nums">{zahl(n)} verschiedene Keimzellen</p>
        <p className="text-sm">Nur durch die Verteilung, noch ohne Tausch. Ein Elternpaar bringt es auf {zahl(n)} mal {zahl(n)} Kombinationen.</p>
      </section>
      <section className="card p-4 flex flex-col gap-3">
        <h2 className="font-bold text-lg">Zwei Geschwister, Stück für Stück</h2>
        <p>Vater: bernstein und honig. Mutter: kobalt und himmelblau. Wo beide Geschwister dieselbe Farbe haben, haben sie dasselbe Stück geerbt.</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primary" onClick={() => { setWurf(w => w + 1); melden.erkundet("Geschwister verglichen", "geschwister"); }}>🎲 Zwei neue Geschwister</button>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={tausch} data-lexi="tausch" onChange={e => setTausch(e.target.checked)} />Vater tauscht Enden (Crossing-over)</label>
        </div>
        <svg viewBox="-.25 -.5 7.4 2.95" className="w-full max-w-3xl rounded-xl" style={{ background: "linear-gradient(135deg, #fbf3e2, #b9b0d2)" }} role="img" aria-label={`Chromosomen zweier Geschwister, ${Math.round(gemeinsam(a, b) * 100)} Prozent gleich`}>
          {[0, 1, 2].map(p => [0, 1].map(e => {
            const x = p === 0 ? 0 : p === 1 ? 3.05 : 5.4, y = e * 1.6, i = 2 * p + e, A = a[i], B = b[i];
            return <g key={i}>
              {A.art === B.art && A.glas.map((g, k) => g === B.glas[k] && <rect key={k} x={x + k * STUECK * 1.5} y={y} width={STUECK * 1.5} height={.5} style={{ fill: "rgb(11 122 85 / .4)" }} />)}
              <Stab s={A} p={reihe(A, x, -y)} dick={.17} gene={false} /><Stab s={B} p={reihe(B, x, -y - .5)} dick={.17} gene={false} />
              <text x={x} y={y - .2} fontSize={.17} style={{ fill: "#211a35", fontFamily: "system-ui, sans-serif" }}>Paar {p + 1}, {e ? "Mutter" : "Vater"}</text>
            </g>;
          }))}
        </svg>
        <p className="font-bold" aria-live="polite">Diese zwei haben {Math.round(gemeinsam(a, b) * 100)} % gemeinsam (grün hinterlegt).</p>
        <figure className="flex flex-col gap-1">
          <figcaption className="text-sm">{PAARE} Geschwisterpaare derselben Eltern: So viel haben sie gemeinsam.</figcaption>
          <div className="flex items-end gap-px h-24 max-w-3xl" role="img" aria-label="Verteilung der Ähnlichkeit, am häufigsten um 50 Prozent">{verteilung.map((v, i) => <div key={i} className="flex-1 bg-accent/70 rounded-t" style={{ height: `${v / hoch * 100}%` }} title={`${i * 5} %: ${v} Paare`} />)}</div>
          <div className="flex justify-between text-xs text-muted max-w-3xl"><span>0 %</span><span>50 %</span><span>100 %</span></div>
        </figure>
        <p className="text-sm">Im Schnitt ist es die Hälfte, aber fast nie genau. Drei Paare streuen stark. Bei Menschen mit 23 Paaren und mehr Tauschstellen lagen gemessene Geschwister zwischen 37 und 62 %. Eineiige Zwillinge sind die Ausnahme: Sie kommen aus derselben befruchteten Eizelle.</p>
      </section>
    </div>
  );
}
