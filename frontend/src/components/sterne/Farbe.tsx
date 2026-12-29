"use client";
/** Blatt 3: Temperatur, Farbe und Spektrum; echte Sterne ins Hertzsprung-Russell-Diagramm eintragen */
import { useMemo, useState, type MouseEvent } from "react";
import { Frage, Regler } from "@/components/bausteine/Lernteile";
import { useSimMelden } from "@/hooks/useSimStand";
import { css, farbwort, inPhase, leben, leuchtkraft, planck, spitze, zahl } from "@/lib/sterne/modell";
import { KOERPER } from "@/lib/sterne/koerper";
import { dazu, type BlattProps } from "@/lib/sterne/sitzung";

/** HRD-Koordinaten: heiß links, hell oben */
export const HX = (T: number) => 50 + (Math.log10(40000) - Math.log10(T)) / Math.log10(40000 / 2200) * 420, HY = (L: number) => 20 + (6.3 - Math.log10(L)) / 11.3 * 300;
const XT = (x: number) => 40000 / (40000 / 2200) ** ((x - 50) / 420), YL = (y: number) => 10 ** (6.3 - (y - 20) / 300 * 11.3);
const SPUR = [.1, .15, .25, .4, .6, .8, 1, 1.5, 2, 3, 5, 8, 12, 20, 32].map(m => inPhase(leben(m)[1], .35)).map((z, i) => `${i ? "L" : "M"}${HX(z.T).toFixed(1)} ${HY(z.L).toFixed(1)}`).join("");
export function Achsen() {
  return <><rect x={50} y={20} width={420} height={300} rx={6} style={{ fill: "rgb(10 13 26)" }} />
    {[30000, 20000, 10000, 6000, 4000, 3000].map(T => <g key={T}><line x1={HX(T)} x2={HX(T)} y1={20} y2={320} style={{ stroke: "rgb(255 255 255 / .09)" }} /><text x={HX(T)} y={336} fontSize={11} textAnchor="middle" style={{ fill: "var(--text-muted)" }}>{T.toLocaleString("de-DE")}</text></g>)}
    {([[1e6, "1 Mio."], [1e4, "10.000"], [100, "100"], [1, "1"], [.01, "1/100"], [1e-4, "1/10.000"]] as const).map(([L, t]) => <g key={L}><line x1={50} x2={470} y1={HY(L)} y2={HY(L)} style={{ stroke: "rgb(255 255 255 / .09)" }} /><text x={46} y={HY(L) + 4} fontSize={10} textAnchor="end" style={{ fill: "var(--text-muted)" }}>{t}</text></g>)}
    <text x={260} y={353} fontSize={12} fontWeight={700} textAnchor="middle" style={{ fill: "var(--text)" }}>← heißer · Temperatur in Kelvin · kühler →</text><text x={56} y={14} fontSize={12} fontWeight={700} style={{ fill: "var(--text)" }}>Leuchtkraft (Sonne = 1)</text></>;
}
const STERNE = KOERPER.filter(k => k.art === "stern" || k.art === "weiss").map(k => ({ ...k, L: leuchtkraft(k.R, k.T) })), AUFTRAG = ["rigel", "proxima", "beteigeuze", "siriusb", "sirius"].map(id => STERNE.find(s => s.id === id)!);
const GRUPPE: Record<string, string> = { rigel: "Heiß und sehr hell: Blaue Überriesen stehen oben links.", proxima: "Kühl und schwach: Rote Zwerge stehen unten rechts auf der Hauptreihe.", beteigeuze: "Kühl und trotzdem sehr hell? Das geht nur mit einer riesigen Oberfläche: oben rechts stehen die Roten Überriesen.", siriusb: "Heiß und trotzdem schwach? Dann muss er winzig sein: unten links stehen die Weißen Zwerge.", sirius: "Heißer und heller als die Sonne, aber wie sie auf der Hauptreihe." };
export default function Farbe({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [log, setLog] = useState(Math.log10(5772)), T = 10 ** log, s = spitze(T);
  const kurve = useMemo(() => { const w = Array.from({ length: 131 }, (_, i) => 150 + i * 10), v = w.map(x => planck(x, T)), m = Math.max(...v, planck(Math.max(150, s), T)); return w.map((x, i) => `${i ? "L" : "M"}${((x - 150) / 1300 * 460 + 10).toFixed(1)} ${(190 - v[i] / m * 165).toFixed(1)}`).join(""); }, [T, s]), WX = (n: number) => (n - 150) / 1300 * 460 + 10;
  const [n, setN] = useState(0), [klick, setKlick] = useState<{ x: number; y: number } | null>(null), [ok, setOk] = useState(false), ziel = AUFTRAG[n], erledigt = n >= AUFTRAG.length;
  const setz = (e: MouseEvent<SVGSVGElement>) => {
    if (erledigt || ok) return; const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 490, y = (e.clientY - r.top) / r.height * 360; if (x < 50 || x > 470 || y < 20 || y > 320) return;
    const gut = Math.hypot((x - HX(ziel.T)) / 1.2, y - HY(ziel.L)) < 34; setKlick({ x, y }); setOk(gut); melden.geloest("hrd", gut, `${ziel.name} eingetragen`); if (gut && n === AUFTRAG.length - 1) aendere(a => ({ ...a, geloest: dazu(a.geloest, "hrd") }));
  };
  const hilfe = klick && !ok && !erledigt ? [Math.abs(klick.x - HX(ziel.T)) > 30 ? (XT(klick.x) > ziel.T ? "Zu heiß: weiter nach rechts." : "Zu kühl: weiter nach links.") : "", Math.abs(klick.y - HY(ziel.L)) > 24 ? (YL(klick.y) > ziel.L ? "Zu hell: weiter nach unten." : "Zu schwach: weiter nach oben.") : ""].join(" ") : "";
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card flex min-w-0 flex-col gap-3 p-4">
        <h2 className="font-bold">Heiz einen Stern</h2>
        <div className="grid h-40 place-items-center overflow-hidden rounded-xl" style={{ background: "rgb(8 10 20)" }}><span aria-hidden className="block h-28 w-28 rounded-full" style={{ background: css(T), boxShadow: `0 0 60px 8px ${css(T)}, inset 0 0 26px rgb(0 0 0 / .45)` }} /></div>
        <Regler name="Oberfläche" wert={log} von={Math.log10(2500)} bis={Math.log10(30000)} schritt={.005} sagt={`${zahl(T)} Kelvin, ${farbwort(T)}`} onChange={setLog} />
        <svg viewBox="0 0 480 215" className="w-full" role="img" aria-label={`Spektrum bei ${zahl(T)} Kelvin, am stärksten bei ${zahl(s)} Nanometern`}>
          <defs><linearGradient id="st-regen">{["#5b1fb8", "#2f55ff", "#14b8d4", "#22c55e", "#f5d90a", "#fb8c1e", "#dc2626", "#7f1d1d"].map((c, i) => <stop key={c} offset={i / 7} stopColor={c} />)}</linearGradient><clipPath id="st-kurve"><path d={`${kurve}L470 190L10 190Z`} /></clipPath></defs>
          <g clipPath="url(#st-kurve)"><rect x={10} y={0} width={460} height={190} style={{ fill: "var(--text-muted)", opacity: .25 }} /><rect x={WX(380)} y={0} width={WX(750) - WX(380)} height={190} fill="url(#st-regen)" /></g><path d={kurve} fill="none" strokeWidth={2.5} style={{ stroke: "var(--text)" }} />
          {s > 150 && s < 1450 && <line x1={WX(s)} x2={WX(s)} y1={18} y2={190} strokeDasharray="4 4" strokeWidth={1.5} style={{ stroke: "var(--text)" }} />}
          <text x={WX(265)} y={208} fontSize={11} textAnchor="middle" style={{ fill: "var(--text-muted)" }}>Ultraviolett</text><text x={WX(565)} y={208} fontSize={11} textAnchor="middle" style={{ fill: "var(--text)" }}>sichtbares Licht</text><text x={WX(1100)} y={208} fontSize={11} textAnchor="middle" style={{ fill: "var(--text-muted)" }}>Infrarot (Wärme)</text>
        </svg>
        <p className="text-sm">Am stärksten strahlt der Stern bei <b className="tabular-nums">{zahl(s)} nm</b>{s < 380 ? ", im Ultravioletten. Sichtbar bleibt vor allem Blau." : s > 750 ? ", im Infraroten. Sichtbar bleibt vor allem Rot." : ". Alle Farben mischen sich fast zu Weiß."} Je heißer, desto weiter links liegt der Gipfel.</p>
        <Frage erledigt={fortschritt.geloest.includes("farbe")} frage="Im Orion leuchtet Beteigeuze rötlich und Rigel bläulich. Was verrät das?" onAntwort={(gut, t) => { melden.geloest("farbe", gut, t); if (gut) aendere(a => ({ ...a, geloest: dazu(a.geloest, "farbe") })); }} antworten={[
          { text: "Beteigeuze ist heißer, weil Rot für heiß steht.", weil: "So ist es am Wasserhahn. Schieb den Regler nach rechts: Welche Farbe kommt bei hoher Temperatur?" }, { text: "Rigel ist heißer.", richtig: true, weil: "Ja. Blau heißt heiß: Rigel hat etwa 12 000 Kelvin, Beteigeuze 3600." }, { text: "Rigel ist näher an der Erde.", weil: "Die Entfernung ändert die Helligkeit, die wir sehen, aber nicht die Farbe." }]} />
        <p className="text-xs text-muted">Kelvin sind Grad Celsius plus 273. Die Kurve gilt für einen idealen glühenden Körper, Sterne kommen dem nahe.</p>
      </section>
      <section className="card flex min-w-0 flex-col gap-3 p-4">
        <h2 className="font-bold">Landkarte der Sterne: das Hertzsprung-Russell-Diagramm</h2>
        <p className="text-sm">{erledigt ? "Alle eingetragen. Fast alle Sterne stehen auf der Linie, der Hauptreihe. Daneben stehen Sterne am Ende ihres Lebens." : <>Trag ein: <b>{ziel.name}</b>, {zahl(ziel.T)} Kelvin, Leuchtkraft {ziel.L < .1 ? `1/${zahl(1 / ziel.L, 1)}` : `${zahl(ziel.L)}-mal`} Sonne. Klick ins Diagramm.</>}</p>
        <svg viewBox="0 0 490 360" className="w-full cursor-crosshair" role="img" aria-label="Hertzsprung-Russell-Diagramm" onClick={setz}>
          <Achsen /><path d={SPUR} fill="none" strokeWidth={16} strokeLinecap="round" style={{ stroke: "rgb(255 255 255 / .10)" }} /><text x={HX(8300)} y={HY(1.2)} fontSize={11} transform={`rotate(38 ${HX(8300)} ${HY(1.2)})`} textAnchor="middle" style={{ fill: "rgb(255 255 255 / .6)" }}>Hauptreihe</text>
          {STERNE.filter(x => !AUFTRAG.slice(erledigt ? 99 : n + (ok ? 1 : 0)).includes(x)).map(x => { const r = 3 + Math.max(0, Math.log10(x.R) + 1) * 2, l = HX(x.T) > 380; return <g key={x.id}><circle cx={HX(x.T)} cy={HY(x.L)} r={r} style={{ fill: css(x.T) }} />{["sonne", "arktur", "deneb", "woh", ...AUFTRAG.map(q => q.id)].includes(x.id) && <text x={HX(x.T) + (l ? -r - 4 : r + 4)} y={HY(x.L) + (x.id === "woh" ? -4 : x.id === "beteigeuze" ? 10 : 4)} fontSize={11} textAnchor={l ? "end" : "start"} style={{ fill: "rgb(255 255 255 / .88)" }}>{x.name.replace("Weißer Zwerg ", "")}</text>}</g>; })}
          {klick && !ok && <path d={`M${klick.x - 6} ${klick.y - 6}l12 12m0 -12l-12 12`} strokeWidth={3} style={{ stroke: "rgb(248 113 113)" }} />}
        </svg>
        <p role="status" className={`min-h-10 text-sm ${ok ? "text-ok" : "text-bad"}`}>{ok && !erledigt ? `✓ ${GRUPPE[ziel.id]}` : hilfe && `✗ ${hilfe}`}</p>
        {ok && !erledigt && <button type="button" className="btn btn-primary self-start" onClick={() => { setN(n + 1); setOk(false); setKlick(null); }}>{n < AUFTRAG.length - 1 ? "Nächster Stern" : "Fertig"}</button>}{erledigt && <button type="button" className="btn self-start" onClick={() => setN(0)}>Noch einmal</button>}
      </section>
    </div>
  );
}
