"use client";
/** Teil »Zeichnen«: aus der Tabelle ein Klimadiagramm machen. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { achse, MONATE, mmZu } from "@/lib/klima/diagramm";
import { zeichenFehler, type Fehler } from "@/lib/klima/lesen";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { station } from "@/lib/klima/stationen";
import { Klimadiagramm } from "../Klimadiagramm";

const ORTE = ["erfurt", "athen", "mumbai"];
const leer = () => ({ t: Array<number>(12).fill(0), p: Array<number>(12).fill(0) });

function Blatt({ id, aendere }: { id: string; aendere: BlattProps["aendere"] }) {
  const melden = useSimMelden();
  const s = station(id), grenzen = achse(s);
  const [bild, setBild] = useState(leer);
  const [art, setArt] = useState<"p" | "t">("p");
  const [fehler, setFehler] = useState<Fehler[] | null>(null);
  const fertig = fehler?.length === 0;

  const stelle = (welche: "t" | "p", monat: number, wert: number) => {
    if (fertig) return;
    const w = welche === "t" ? Math.max(grenzen.unten, Math.min(grenzen.oben, wert)) : Math.max(0, Math.min(mmZu(grenzen.oben), wert));
    setBild(alt => ({ ...alt, [welche]: alt[welche].map((x, i) => (i === monat ? w : x)) }));
    setFehler(null);
  };
  const pruefe = () => {
    const f = zeichenFehler(bild, s);
    setFehler(f);
    melden.geloest("zeichnen", f.length === 0, s.name);
    if (!f.length) aendere(a => ({ ...a, geloest: dazu(a.geloest, `zeichnen:${s.id}`) }));
  };

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className="card flex flex-col gap-2 p-3" data-lexi="zeichnen">
        <div role="group" aria-label="Was zeichnest du?" className="flex flex-wrap gap-1.5">
          {([["p", "Säulen: Niederschlag"], ["t", "Punkte: Temperatur"]] as const).map(([k, name]) => (
            <button key={k} type="button" aria-pressed={art === k} onClick={() => setArt(k)} className={`chip ${art === k ? "chip-on" : ""}`}>{name}</button>
          ))}
        </div>
        <Klimadiagramm werte={bild} vergleich={fertig ? s : null} grenzen={grenzen} stelle={stelle} art={art} trocken={fertig} titel={`${s.name}, ${s.land}`} className="max-h-[28rem]" />
        <p className="text-sm text-muted">Ziehe in jedem Monat mit Finger oder Maus, oder nimm die Pfeiltasten. Erlaubt sind 1 °C und 4 mm daneben. Über 100 mm sind 20 mm erlaubt, weil die Skala dort zusammengedrückt ist.</p>
      </section>
      <section className="card flex flex-col gap-2 p-3">
        <table className="w-full text-sm">
          <caption className="pb-1 text-left font-black">Diese Werte sollst du zeichnen</caption>
          <thead><tr className="text-left"><th>Monat</th><th>°C</th><th>mm</th><th><span className="sr-only">Ergebnis</span></th></tr></thead>
          <tbody>
            {MONATE.map((m, i) => {
              const f = fehler?.find(x => x.monat === i);
              return (
                <tr key={m} className={`border-t border-line ${f ? "bg-bad/10" : ""}`}>
                  <th className="text-left font-normal">{m}</th><td className="tabular-nums">{z(s.t[i], 1)}</td><td className="tabular-nums">{z(s.p[i], 1)}</td>
                  <td className="text-xs">{f ? <span className="text-bad">{f.text}</span> : fehler ? <span className="text-ok">✓</span> : null}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <button type="button" className="btn-primary self-start" onClick={pruefe} disabled={fertig}>Prüfen</button>
        {fehler && (
          <p role="status" className={`text-sm font-bold ${fertig ? "text-ok" : "text-warn"}`}>
            {fertig ? "Alle Monate passen. Gestrichelt liegt jetzt das Original darüber, gelb die trockenen Monate." : `Noch ${fehler.length === 1 ? "ein Monat passt" : `${fehler.length} Monate passen`} nicht. Lies dort noch einmal in der Tabelle nach.`}
          </p>
        )}
      </section>
    </div>
  );
}

export function Zeichnen({ fortschritt, aendere }: BlattProps) {
  const [id, setId] = useState(ORTE[0]);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Ort zum Zeichnen" className="flex flex-wrap gap-1.5">
        {ORTE.map(o => (
          <button key={o} type="button" aria-pressed={id === o} onClick={() => setId(o)} className={`chip ${id === o ? "chip-on" : ""}`}>{station(o).name}{fortschritt.geloest.includes(`zeichnen:${o}`) ? " ✓" : ""}</button>
        ))}
      </div>
      <Blatt key={id} id={id} aendere={aendere} />
    </div>
  );
}
