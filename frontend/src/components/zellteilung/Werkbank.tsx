"use client";
/** Die Werkbank: eine Teilung Schritt für Schritt, auf der Glasbühne oder gezeichnet, mit Hand oder Tasten. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Buehne3D } from "@/components/blockbild/Buehne3D";
import { laenge, type Genom } from "@/lib/zellteilung/chromosom";
import { name, stelle } from "@/lib/zellteilung/griff";
import { kannTauschen, neu, offen, zug, type Art, type Schritt, type Teilung, type Zug } from "@/lib/zellteilung/teilung";
import type { ZellSzene } from "@/lib/zellteilung/drei/szene";
import { Zeichnung } from "./Zeichnung";
import "./zellteilung.css";

const SCHRITTE: Record<Art, { id: Schritt; name: string; fach: string }[]> = {
  mitose: [{ id: "anfang", name: "Verdoppeln", fach: "Interphase" }, { id: "reihen", name: "Aufreihen", fach: "Metaphase" }, { id: "ziehen", name: "Trennen", fach: "Anaphase" }, { id: "fertig", name: "Zwei Zellen", fach: "Zellteilung" }],
  meiose: [{ id: "anfang", name: "Verdoppeln", fach: "Interphase" }, { id: "reihen", name: "Paare finden", fach: "Prophase I" }, { id: "tauschen", name: "Tauschen", fach: "Crossing-over" }, { id: "ziehen", name: "Paare trennen", fach: "1. Reifeteilung" }, { id: "ziehen2", name: "Kopien trennen", fach: "2. Reifeteilung" }, { id: "fertig", name: "Vier Zellen", fach: "Keimzellen" }],
};
const text = (t: Teilung): string => {
  const m = t.art === "mitose";
  switch (t.schritt) {
    case "anfang": return `Eine Zelle mit ${t.chroms.length} Chromosomen. Bevor sie sich teilt, kopiert sie ihre DNA.`;
    case "reihen": return m ? "Jedes Chromosom besteht jetzt aus zwei gleichen Hälften, den Chromatiden. Zieh alle in die Mitte der Zelle." : "Zu jedem Chromosom gehört ein Partner mit denselben Genen. Zieh beide in die Mitte, dann finden sie sich.";
    case "tauschen": return "Tippe auf einen der beiden inneren Stränge: Ab dort tauschen die Partner ihre Enden. Noch einmal tippen nimmt es zurück. Du darfst auch nichts tauschen.";
    case "ziehen": return m ? "Zieh die beiden Hälften auseinander, eine nach links und eine nach rechts. Wer die helle Perle greift, nimmt beide mit." : "Zieh die Partner auseinander, ganze Chromosomen nach links und rechts. Welcher wohin geht, entscheidest du. Wer die helle Perle greift, nimmt beide mit.";
    case "ziehen2": return "Jetzt trennen sich die Kopien, nach oben und unten. In beiden Zellen.";
    case "fertig": return m ? "Aus einer Zelle sind zwei geworden." : "Aus einer Zelle sind vier geworden.";
  }
};
function weiterKnopf(t: Teilung): [string, Zug] | null {
  const n = offen(t);
  switch (t.schritt) {
    case "anfang": return ["DNA verdoppeln", { art: "verdoppeln" }];
    case "reihen": return [n ? `Trotzdem weiter (${n} ${n === 1 ? "liegt" : "liegen"} noch außen)` : "Weiter", { art: "weiter" }];
    case "tauschen": return [t.tausch.some(k => k !== null) ? "Weiter" : "Weiter ohne Tausch", { art: "weiter" }];
    case "ziehen": case "ziehen2": return [n ? `Trotzdem abschnüren (${n} ${n === 1 ? "liegt" : "liegen"} noch in der Mitte)` : "Zelle abschnüren", { art: "schnuere" }];
    default: return null;
  }
}

export interface WerkbankProps {
  art: Art; genom: Genom; mitTausch?: boolean; /** Beschriftung unter den fertigen Zellen */ zellText?: (t: Teilung) => string[];
  wahl?: number; onZelle?: (i: number) => void; onZustand?: (t: Teilung) => void; knoepfe?: ReactNode; children?: ReactNode;
}

/** Für eine neue Zelle einen neuen `key` vergeben. */
export function Werkbank({ art, genom, mitTausch = true, zellText, wahl = -1, onZelle, onZustand, knoepfe, children }: WerkbankProps) {
  const [t, setT] = useState<Teilung>(() => neu(art, genom, mitTausch)), jetzt = useRef(t), rufe = useRef({ onZustand, onZelle }), [schmal, setSchmal] = useState(false);
  useEffect(() => { rufe.current = { onZustand, onZelle }; });
  useEffect(() => { const m = matchMedia("(max-width: 640px)"); setSchmal(m.matches); }, []);
  // Aus der Bühne kommen Züge außerhalb von React: immer auf dem neuesten Stand rechnen, gemeldet wird genau einmal
  const tue = useRef((...z: Zug[]) => { const u = z.reduce(zug, jetzt.current); if (u === jetzt.current) return; jetzt.current = u; setT(u); rufe.current.onZustand?.(u); }).current;
  const texte = t.schritt === "fertig" ? zellText?.(t) ?? [] : [], knopf = weiterKnopf(t), schritte = SCHRITTE[art].filter(s => s.id !== "tauschen" || t.mitTausch), nr = schritte.findIndex(s => s.id === t.schritt);
  const zelleWaehlen = t.schritt === "fertig" && onZelle ? (i: number) => rufe.current.onZelle?.(i) : undefined;
  return (
    <section className="flex flex-col gap-3" aria-label="Werkbank">
      <ol className="flex flex-wrap gap-1.5 text-xs" aria-label="Schritte">
        {schritte.map((s, i) => (
          <li key={s.id} aria-current={i === nr ? "step" : undefined} className={`rounded-lg border px-2.5 py-1 ${i === nr ? "border-accent bg-accent/15 text-fg" : i < nr ? "border-ok/40 text-ok" : "border-line text-muted"}`}>
            <span className="font-bold">{i < nr ? "✓" : i + 1} {s.name}</span> <span className="hidden sm:inline">· {s.fach}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex-1 min-w-56" aria-live="polite">{text(t)}</p>
        {knopf && <button type="button" className={offen(t) ? "btn-secondary" : "btn-primary"} onClick={() => tue(knopf[1])}>{knopf[0]}</button>}
        {knoepfe}
      </div>
      <div className="zt-buehne">
        <Buehne3D<ZellSzene> name="zellteilung" format={schmal ? "1 / 1.05" : "16 / 9"}
          lade={async (box, opt) => { const { ZellSzene } = await import("@/lib/zellteilung/drei/szene"); return new ZellSzene(box, { ...opt, name: "Zellteilung" }); }}
          stelle={s => { s.t = jetzt.current; s.onZug = tue; s.onZelle = zelleWaehlen ?? null; s.wahl = wahl; s.zellText = texte; }}
          schema={<Zeichnung t={t} onZug={tue} onZelle={zelleWaehlen} wahl={wahl} zellText={texte} />} />
      </div>
      <Griffe t={t} tue={tue} />
      {children}
    </section>
  );
}

/** Alle Handgriffe als Knöpfe: für Tastatur, Vorlesehilfe und kleine Bildschirme */
function Griffe({ t, tue }: { t: Teilung; tue: (...z: Zug[]) => void }) {
  if (t.schritt === "anfang" || t.schritt === "fertig") return null;
  const quer = t.schritt === "ziehen2", erste = t.art === "meiose" && t.schritt === "ziehen", [eins, zwei] = quer ? ["unten", "oben"] : ["links", "rechts"], chip = "chip text-xs";
  const lage = (pol: number) => (pol ? (pol < 0 ? eins : zwei) : "Mitte");
  // In der ersten Reifeteilung genügt je Paar eine Zeile: Der Partner geht von selbst auf die andere Seite
  const zeilen = t.chroms.filter(c => t.faeden.some(f => f.chrom === c.id && !f.weg) && !(erste && t.chroms.some(d => d.paar === c.paar && d.id < c.id)));
  return (
    <details className="card p-3 text-sm">
      <summary className="cursor-pointer font-bold">⌨️ Mit Knöpfen statt mit der Hand</summary>
      <ul className="mt-2 flex flex-col gap-2">
        {t.schritt === "tauschen" ? [0, 1, 2].filter(p => kannTauschen(t, p)).map(p => {
          const n = laenge(t.faeden.find(f => f.strang.paar === p)!.strang), k = t.tausch[p] ?? 0;
          return <li key={p}><label className="flex flex-wrap items-center gap-2">Tauschstelle Paar {p + 1}
            <input type="range" min={0} max={n - 1} value={k} data-lexi="tauschstelle" onChange={e => tue({ art: "tausche", paar: p, k: +e.target.value || null })} /><span className="text-muted">{k ? `nach Stück ${k}` : "kein Tausch"}</span></label></li>;
        }) : zeilen.map(c => {
          const n = name(t, c), f = t.faeden.filter(x => x.chrom === c.id), wo = quer ? `Zelle ${f[0].zelle ? "rechts" : "links"}, ` : "";
          if (t.schritt === "reihen") return <li key={c.id} className="flex flex-wrap items-center gap-2"><span className="min-w-40">{n}</span>{c.mitte ? <span className="text-ok">✓ in der Mitte</span> : <button type="button" className={chip} onClick={() => tue({ art: "reihe", chrom: c.id })}>{n} in die Mitte</button>}</li>;
          const partner = erste ? t.faeden.find(x => x.strang.paar === c.paar && x.chrom !== c.id)?.pol ?? 0 : f[1].pol;
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-2" role="group" aria-label={wo + n}>
              <span className="min-w-52">{wo}{n}: <span className="text-muted">{lage(f[0].pol)} und {lage(partner)}</span></span>
              <button type="button" className={chip} onClick={() => tue(...stelle(t, c, -1, false))}>trennen, {erste ? "dieses" : "eins"} nach {eins}</button>
              {erste && <button type="button" className={chip} onClick={() => tue(...stelle(t, c, 1, false))}>trennen, dieses nach {zwei}</button>}
              <button type="button" className={chip} onClick={() => tue(...stelle(t, c, -1, true))}>beide nach {eins}</button>
              <button type="button" className={chip} onClick={() => tue(...stelle(t, c, 1, true))}>beide nach {zwei}</button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
