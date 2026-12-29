"use client";
/** Blatt 4: Sterne, die zusammen geboren wurden, werden zusammen alt; daran liest man das Alter ab */
import { useEffect, useMemo, useRef, useState } from "react";
import { Regler } from "@/components/bausteine/Lernteile";
import { useSimMelden } from "@/hooks/useSimStand";
import { css, hauptreihe, leben, zahl, zeitwort, zustand } from "@/lib/sterne/modell";
import { dazu, type BlattProps } from "@/lib/sterne/sitzung";
import { wuerfel } from "@/lib/blockbild/kit";
import { Achsen, HX, HY } from "./Farbe";

const N = 300;
/** Alter nach der Literatur, gerundet, in Millionen Jahren */
export const HAUFEN = [{ id: "plejaden", name: "Plejaden", alter: 115, wo: "Das Siebengestirn im Stier, im Winter mit bloßem Auge zu sehen." }, { id: "hyaden", name: "Hyaden", alter: 680, wo: "Der V-förmige Kopf des Stiers, der nächste Sternhaufen." }, { id: "m67", name: "M 67", alter: 3900, wo: "Ein alter Haufen im Krebs, fast so alt wie die Sonne." }];
const W = wuerfel(11), g = () => { const u = Math.max(1e-6, W()), v = W(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };
/** Mehr schwere Sterne als in Wirklichkeit, damit man sie sieht: Verteilung M^−1,7 statt M^−2,35 */
const STERNE = Array.from({ length: N }, (_, i) => { const u = (i + W()) / N, a = -.7, m = (.2 ** a + u * (45 ** a - .2 ** a)) ** (1 / a); return { m, l: leben(m), x: g() * .16, y: g() * .16, tT: 1 + g() * .012, tL: 1 + g() * .06 }; });
/** Masse, die gerade ihren Wasserstoff aufbraucht */
export function knick(alter: number) { let a = .1, b = 80; for (let i = 0; i < 40; i++) { const m = Math.sqrt(a * b); if (hauptreihe(m) > alter) a = m; else b = m; } return a; }
export function stand(alter: number) { return STERNE.map(s => ({ s, z: zustand(s.m, alter, s.l) })); }
export default function Haufen({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [log, setLog] = useState(0), alter = 10 ** log, [laeuft, setLaeuft] = useState(false), sterne = useMemo(() => stand(alter), [alter]), himmel = useRef<HTMLCanvasElement>(null);
  const [h, setH] = useState(0), [auf, setAuf] = useState(false), ziel = HAUFEN[h], [suche, setSuche] = useState(false), fremd = useMemo(() => stand(ziel.alter).filter(q => q.z.phase.id === "haupt" || ["riese", "helium", "agb", "ueber"].includes(q.z.phase.id)), [ziel]), f = Math.max(alter / ziel.alter, ziel.alter / alter);
  useEffect(() => { if (!laeuft) return; const t = setInterval(() => setLog(l => { if (l >= 4.1) { setLaeuft(false); return 4.1; } return Math.min(4.1, l + .012); }), 50); return () => clearInterval(t); }, [laeuft]);
  useEffect(() => {
    const c = himmel.current, x = c?.getContext("2d"); if (!c || !x) return; const b = c.width, H = c.height; x.fillStyle = "rgb(6 8 18)"; x.fillRect(0, 0, b, H); x.globalCompositeOperation = "lighter";
    for (const { s, z } of sterne) { const L = z.L, T = z.T; if (L <= 1e-4 || z.phase.id === "nebel") continue; const r = Math.min(26, 1.1 + 2.1 * Math.max(0, Math.log10(L) + 1.6)), X = b / 2 + s.x * H * 1.25, Y = H / 2 + s.y * H * 1.05, q = x.createRadialGradient(X, Y, 0, X, Y, r * 1.7), c0 = css(T); q.addColorStop(0, "rgb(255 255 255)"); q.addColorStop(.16, c0); q.addColorStop(.34, c0.replace(")", " / .35)")); q.addColorStop(1, c0.replace(")", " / 0)")); x.globalAlpha = Math.min(1, .35 + .2 * (Math.log10(L) + 3)); x.fillStyle = q; x.beginPath(); x.arc(X, Y, r * 1.7, 0, 7); x.fill(); }
    x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
  }, [sterne]);
  const zahlen = { haupt: sterne.filter(q => q.z.phase.id === "haupt").length, riesen: sterne.filter(q => ["riese", "helium", "agb", "ueber", "wolf"].includes(q.z.phase.id)).length, tot: sterne.filter(q => ["weiss", "neutron", "loch", "nebel", "supernova", "kollaps"].includes(q.z.phase.id)).length };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="grid gap-3 xl:grid-cols-2">
          <figure className="card flex min-w-0 flex-col gap-2 p-3"><figcaption className="text-sm font-bold">So sähe der Haufen am Himmel aus</figcaption><canvas ref={himmel} width={720} height={540} role="img" aria-label={`Sternhaufen im Alter von ${zeitwort(alter)}: ${zahlen.riesen} Riesen, ${zahlen.tot} erloschen`} className="w-full rounded-xl" /></figure>
          <figure className="card flex min-w-0 flex-col gap-2 p-3"><figcaption className="text-sm font-bold">Dieselben Sterne nach Temperatur und Leuchtkraft</figcaption>
            <svg viewBox="0 0 490 360" className="w-full" role="img" aria-label="Hertzsprung-Russell-Diagramm des Haufens"><defs><clipPath id="st-hrd"><rect x={50} y={20} width={420} height={300} /></clipPath></defs><Achsen /><g clipPath="url(#st-hrd)">
              {suche && fremd.map(({ s, z }, i) => <circle key={i} cx={HX(z.T * s.tT)} cy={HY(z.L * s.tL)} r={4.6} fill="none" strokeWidth={1.4} style={{ stroke: "rgb(120 220 255 / .9)" }} />)}
              {sterne.map(({ s, z }, i) => z.L > 0 && z.phase.id !== "nebel" && <circle key={i} cx={HX(z.T * s.tT)} cy={HY(z.L * s.tL)} r={z.phase.id === "haupt" || z.phase.id === "weiss" ? 2.4 : 4.4} style={{ fill: css(z.T) }} />)}</g></svg></figure>
        </div>
        <section className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn btn-primary" onClick={() => { if (log >= 4.1) setLog(0); setLaeuft(!laeuft); melden.erkundet("Sternhaufen altern lassen", "haufen"); }}>{laeuft ? "⏸ Anhalten" : log >= 4.1 ? "↺ Von vorn" : "▶ Zeit laufen lassen"}</button><span className="text-lg font-bold tabular-nums">{zeitwort(alter)}</span></div>
          <Regler name="Alter des Haufens" wert={log} von={0} bis={4.1} schritt={.01} sagt={zeitwort(alter)} onChange={x => { setLaeuft(false); setLog(x); }} />
          <p className="text-sm">Gerade verlassen Sterne mit etwa <b className="tabular-nums">{zahl(knick(alter))} Sonnenmassen</b> die Hauptreihe. Alle schwereren sind schon weiter. <span className="text-muted tabular-nums">Hauptreihe {zahlen.haupt} · Riesen {zahlen.riesen} · erloschen {zahlen.tot}</span></p>
        </section>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <section className="card flex flex-col gap-2 p-4">
          <h2 className="font-bold">Wie alt ist dieser Haufen?</h2>
          <div className="flex flex-wrap gap-1.5">{HAUFEN.map((x, i) => <button key={x.id} type="button" aria-pressed={suche && h === i} onClick={() => { setH(i); setSuche(true); setAuf(false); setLaeuft(false); setLog(0); }} className={`chip ${suche && h === i ? "chip-on" : ""}`}>{fortschritt.haufen.includes(x.id) ? "✓ " : ""}{x.name}</button>)}</div>
          {suche ? <><p className="text-sm">{ziel.wo} Die blauen Kreise im Diagramm sind seine Sterne. Stell das Alter so ein, dass deine Sterne dazu passen.</p>
            <button type="button" className="btn btn-primary self-start" onClick={() => { const ok = f < 1.45; setAuf(true); melden.geloest("haufen", ok, `${ziel.name}: ${zeitwort(alter)}`); if (ok) aendere(a => ({ ...a, haufen: dazu(a.haufen, ziel.id), geloest: dazu(a.geloest, "haufen") })); }}>Das ist das Alter</button>
            <p role="status" className={`text-sm ${auf ? (f < 1.45 ? "text-ok" : "text-bad") : "text-muted"}`}>{!auf ? "Achte darauf, wo die Reihe oben abknickt." : f < 1.45 ? `✓ Richtig. ${ziel.name}: etwa ${zeitwort(ziel.alter)}.` : alter < ziel.alter ? "✗ Zu jung: Bei dir leuchten noch schwere Sterne, die dort schon fehlen." : "✗ Zu alt: Dort leuchten noch Sterne, die bei dir schon erloschen sind."}</p></> : <p className="text-sm text-muted">Lass zuerst die Zeit laufen. Welche Sterne verschwinden zuerst? Dann nimm dir einen echten Haufen vor.</p>}
        </section>
        <section className="card flex flex-col gap-2 p-4 text-sm"><h2 className="font-bold">Warum das geht</h2><p>Sterne eines Haufens sind gleich alt, aber verschieden schwer. Die schweren sind zuerst fertig. Der Knick in der Reihe ist deshalb eine Uhr.</p>
          <p className="text-xs text-muted">Die Kreise sind mit unserem Modell für das bekannte Alter des Haufens gerechnet, keine einzelnen Messungen. In echten Haufen sind schwere Sterne viel seltener als hier.</p></section>
      </div>
    </div>
  );
}
