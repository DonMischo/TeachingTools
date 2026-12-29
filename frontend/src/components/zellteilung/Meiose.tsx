"use client";
/** Meiose: Paare finden, Enden tauschen, zweimal trennen. Danach eine der vier Zellen befruchten. */
import { useMemo, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { falterGenom, zahlJePaar, type Genom } from "@/lib/zellteilung/chromosom";
import { befund, zellen, type Teilung } from "@/lib/zellteilung/teilung";
import { schluepft, verschmelze } from "@/lib/zellteilung/zucht";
import { dazu, type BlattProps } from "@/lib/zellteilung/sitzung";
import { FalterFoto, falterName } from "./FalterFoto";
import { Liste } from "./Liste";
import { Werkbank } from "./Werkbank";
import { Satz } from "./Zeichnung";

const HER: Record<"m" | "w", Genom> = { m: falterGenom("DRG", "drg", "m", 0, 2), w: falterGenom("DRG", "drg", "w", 0, 2) };
/** Eine fehlerfreie Keimzelle vom anderen Elternteil */
const PARTNER: Record<"m" | "w", Genom> = { m: falterGenom("drg", "drg", "m", 5).filter((_, i) => i % 2 === 0), w: falterGenom("drg", "drg", "m", 5).filter((_, i) => i % 2 === 0) };
const ORT = ["links unten", "links oben", "rechts unten", "rechts oben"];

export default function Meiose({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [wer, setWer] = useState<"m" | "w">("m"), [durchgang, setDurchgang] = useState(0), [t, setT] = useState<Teilung | null>(null), [wahl, setWahl] = useState(-1);
  const hat = (id: string) => fortschritt.geloest.includes(id);
  const vonVorn = (w = wer) => { setWer(w); setT(null); setWahl(-1); setDurchgang(d => d + 1); };
  const zustand = (u: Teilung) => {
    setT(u); if (u.schritt !== "fertig") return;
    const b = befund(u), zahl = zellen(u).map(z => z.length).join(", "); melden.geloest("meiose", b.stimmt, `Meiose (${wer === "m" ? "♂" : "♀"}): ${zahl} Chromosomen`);
    if (u.tausch.some(k => k !== null)) { if (!hat("meiose:tausch")) melden.geloest("tausch", true, "Enden getauscht (Crossing-over)"); aendere(f => dazu(f, "meiose:tausch")); }
    if (b.stimmt) aendere(f => dazu(f, "meiose:fehlerfrei"));
    const betroffen = b.zellen.filter(z => z.some(Boolean)).length; if (!b.verloren && betroffen) aendere(f => dazu(f, betroffen === 4 ? "meiose:erste" : "meiose:zweite"));
  };
  const fertig = t?.schritt === "fertig" ? t : null, b = fertig && befund(fertig), kind = useMemo(() => (fertig && wahl >= 0 ? verschmelze(zellen(fertig)[wahl], PARTNER[wer]) : null), [fertig, wahl, wer]);
  const betroffen = b ? b.zellen.filter(z => z.some(Boolean)).length : 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Wessen Keimzellen?">
        <span>Keimzellen von einem Falter-</span>
        {(["m", "w"] as const).map(w => <button key={w} type="button" aria-pressed={wer === w} className={`chip ${wer === w ? "chip-on" : ""}`} onClick={() => vonVorn(w)}>{w === "m" ? "♂ Männchen" : "♀ Weibchen"}</button>)}
        {wer === "w" && <span className="text-muted">Bei weiblichen Faltern tauschen die Chromosomen keine Enden, der Schritt fehlt. Bei Menschen tauschen beide.</span>}
      </div>
      <Werkbank key={durchgang} art="meiose" genom={HER[wer]} mitTausch={wer === "m"} onZustand={zustand} wahl={wahl} onZelle={setWahl} zellText={u => zellen(u).map(z => `${z.length}`)}
        knoepfe={<button type="button" className="btn-secondary" onClick={() => vonVorn()}>⟲ Neue Zelle</button>}>
        {fertig && b && (
          <section className="card p-4 flex flex-col gap-3" aria-label="Ergebnis">
            <h2 className="font-bold text-lg">{b.stimmt ? "Vier Keimzellen mit halbem Satz" : "Nicht alle Zellen haben den richtigen Satz"}</h2>
            <p className="text-sm">{b.stimmt ? "Jede Zelle hat von jedem Paar genau ein Chromosom, drei statt sechs. Kommt bei der Befruchtung die zweite Hälfte dazu, sind es wieder sechs."
              : b.verloren ? "Beim Abschnüren lag noch etwas in der Mitte. Es fehlt jetzt."
              : betroffen === 4 ? "Ein Paar hat sich in der ersten Teilung nicht getrennt. Deshalb sind alle vier Zellen betroffen: zwei haben zu viel, zwei zu wenig. Fachleute sagen Non-Disjunction, Nicht-Trennung."
              : "In der zweiten Teilung blieben zwei Kopien zusammen. Das trifft nur Zellen auf dieser Seite; die anderen sind in Ordnung."}</p>
            {wer === "w" && <p className="text-sm text-muted">Beim Weibchen wird nur eine der vier zur Eizelle. Die anderen drei heißen Polkörper und gehen zugrunde.</p>}
            <p className="font-bold">Welche Zelle soll befruchtet werden? <span className="font-normal text-sm text-muted">Dazu kommt eine fehlerfreie Keimzelle von einem anderen Falter.</span></p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {zellen(fertig).map((z, i) => {
                const ok = zahlJePaar(z).every(n => n === 1);
                return (
                  <button key={i} type="button" aria-pressed={wahl === i} onClick={() => setWahl(i)} className={`rounded-xl border-2 p-2 text-sm text-left ${wahl === i ? "border-accent bg-accent/15" : ok ? "border-ok/40" : "border-warn/40 bg-warn/10"}`}>
                    <Satz straenge={z} titel={`Zelle ${ORT[i]}`} /><b>{ORT[i]}</b>: {z.length} {ok ? "✓" : `(${zahlJePaar(z).flatMap((n, p) => (n === 1 ? [] : [`Paar ${p + 1}: ${n}`])).join(", ")})`}
                  </button>
                );
              })}
            </div>
            {kind && (
              <div className="rounded-xl border border-line p-3 grid sm:grid-cols-[9rem_1fr] gap-3 items-center" aria-live="polite">
                {schluepft(kind) ? <FalterFoto g={kind} /> : <span className="text-6xl text-center" role="img" aria-label="Ein Ei, das zu bleibt">🥚</span>}
                <div className="flex flex-col gap-2">
                  <Satz straenge={kind} titel="Chromosomen nach der Befruchtung" className="w-full max-w-xs h-auto" />
                  {schluepft(kind) ? <p>Wieder {kind.length} Chromosomen. Es schlüpft: {falterName(kind)}.</p> : (
                    <>
                      <p><b>{kind.length} Chromosomen. Das Ei geht nicht auf.</b> {zahlJePaar(kind).flatMap((n, p) => (n === 2 ? [] : [`Von Paar ${p + 1} gibt es ${n === 1 ? "nur eins" : n === 0 ? "keins" : n}.`])).join(" ")}</p>
                      <p className="text-sm">Bei Menschen ist das meistens auch so. Eine Ausnahme ist das kleine Chromosom 21: Menschen, die es dreimal haben, leben mit dem Down-Syndrom (Trisomie 21). Meist kam das zusätzliche Chromosom aus der Eizelle, und in etwa drei von vier dieser Fälle entstand der Fehler schon in der ersten Reifeteilung.</p>
                    </>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </Werkbank>
      <Liste punkte={[["Mach vier Keimzellen mit je drei Chromosomen.", hat("meiose:fehlerfrei")], ["Tausche vorher in einem Paar die Enden und finde die zweifarbigen Stäbe wieder.", hat("meiose:tausch")], ["Lass in der ersten Teilung ein Paar zusammen. Wie viele Zellen sind betroffen?", hat("meiose:erste")], ["Lass erst in der zweiten Teilung zwei Kopien zusammen. Und jetzt?", hat("meiose:zweite")]]} />
      <details className="card p-4 text-sm">
        <summary className="cursor-pointer font-bold">Mitose und Meiose im Vergleich</summary>
        <div className="overflow-x-auto"><table className="mt-2 w-full text-left">
          <thead><tr><th className="p-1" /><th className="p-1">Mitose</th><th className="p-1">Meiose</th></tr></thead>
          <tbody>{[["Wo?", "überall, wo der Körper wächst oder heilt", "nur, wo Keimzellen entstehen"], ["Teilungen", "eine", "zwei, aber nur einmal verdoppelt"], ["Wer trennt sich?", "die beiden Kopien", "erst die Partner, dann die Kopien"], ["Ergebnis", "zwei Zellen, ganzer Satz (2n)", "vier Zellen, halber Satz (n)"], ["Sind sie gleich?", "ja, wie die Mutterzelle", "nein, neu gemischt"]].map(([a, m, e]) => <tr key={a} className="border-t border-line"><th className="p-1 font-bold">{a}</th><td className="p-1">{m}</td><td className="p-1">{e}</td></tr>)}</tbody>
        </table></div>
      </details>
      <details className="card p-4 text-sm">
        <summary className="cursor-pointer font-bold">Was hier vereinfacht ist</summary>
        <p className="mt-2">Ein Birkenspanner hat 31 Chromosomenpaare, nicht drei. Seine Chromosomen sind klein und rundlich und haben keinen festen Knoten; die X-Form aus dem Schulbuch passt zu Menschen und vielen anderen Tieren. Bei manchen Schmetterlingen kann sogar die Reihenfolge umgekehrt sein: erst die Kopien, dann die Partner. Hier läuft es wie im Lehrbuch. Bei Faltern bestimmt das Weibchen das Geschlecht: ZZ wird ein Männchen, ZW ein Weibchen. Je Paar gibt es hier höchstens eine Tauschstelle.</p>
      </details>
    </div>
  );
}
