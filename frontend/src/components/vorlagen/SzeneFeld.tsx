"use client";
/**
 * Szene statt Bild bearbeiten (Caputh-Frage, TaskCrawler-Aufgabe und -Folie):
 * Vorlage wählen, Teile zeilenweise anpassen, rechts die Vorschau. Teile mit
 * »id« sind Klickziele; welche Antwort zu welchem Ziel gehört, wählt man an
 * den Antworten (AntwortListe mit `ziele`).
 */
import type { ReactNode } from "react";
import { SzeneBild } from "@/components/szene/SzeneBild";
import { SZENEN_VORLAGEN, zielIds, type GraphPunkt, type GraphTerm, type Szene } from "@/lib/szene";
import type { Flaeche, Kreis, Marke, Pt, Skizze, Strecke, Winkel } from "@/lib/bausteine/geometrie/skizze";
import { Gruppe, ZeilenKnoepfe, move } from "./felder";
import { BildFelder, DiagrammFelder, PcFelder, PseFelder, VulkanFelder, type Bilder } from "./SzeneFelderMehr";

/** Leere Szenen je Art (Auswahl »Neu: …«) */
const LEER: Record<string, Szene> = {
  pse: { art: "pse", ausschnitt: "haupt", ziele: [] },
  diagramm: { art: "diagramm", typ: "saeulen", werte: [{ name: "A", wert: 3, id: "a" }, { name: "B", wert: 5, id: "b" }] },
  pc: { art: "pc", geraet: "pc", ziele: [] },
  vulkan: { art: "vulkan", typ: "schicht", ziele: [] },
  bild: { art: "bild", src: "", flaechen: [] },
};
import { KUESTEN_TYPEN, kuestenBegriffe } from "@/components/szene/KuesteSzene";
import type { KuestenTyp } from "@/lib/szene";

const LEER_SKIZZE: Szene = { art: "skizze", skizze: { strecken: [{ a: { x: 0, y: 0 }, b: { x: 6, y: 0 }, ende: "gerade", text: "g" }] } };
const LEER_KUESTE: Szene = { art: "kueste", kueste: "kreide", ziele: ["kliff", "kehle"] };
const LEER_GRAPH: Szene = { art: "graph", x: [-5, 5], y: [-5, 5], terme: [{ term: "x^2", text: "f" }] };

/** Zahl-Eingabe, schmal; leer bleibt 0. */
function Z({ v, on, label }: { v: number; on: (n: number) => void; label: string }) {
  return <input type="number" step="any" className="input w-16 text-xs py-1" aria-label={label} title={label}
    value={Number.isFinite(v) ? v : 0} onChange={e => on(e.target.value === "" ? 0 : Number(e.target.value))} />;
}
function T({ v, on, label, w = "w-20" }: { v?: string; on: (s: string) => void; label: string; w?: string }) {
  return <input className={`input ${w} text-xs py-1`} placeholder={label} aria-label={label} title={label}
    value={v ?? ""} onChange={e => on(e.target.value)} />;
}
/** Punkt als zwei Zahlen */
function P({ p, on, label }: { p: Pt; on: (p: Pt) => void; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted">
      {label}<Z v={p.x} on={x => on({ ...p, x })} label={`${label} x`} /><Z v={p.y} on={y => on({ ...p, y })} label={`${label} y`} />
    </span>
  );
}
/** id leer = kein Klickziel */
const ohneLeer = <E extends { id?: string }>(e: E): E => {
  if (e.id) return e;
  const { id: _weg, ...rest } = e;
  return rest as E;
};

function Zeilen<E extends { id?: string }>({ titel, liste, neu, zeile, onChange }: {
  titel: string; liste: E[] | undefined; neu: E; zeile: (e: E, set: (e: E) => void) => ReactNode; onChange: (l: E[]) => void;
}) {
  const l = liste ?? [];
  const set = (i: number, e: E) => onChange(l.map((x, j) => (j === i ? ohneLeer(e) : x)));
  return (
    <Gruppe label={titel}>
      {l.map((e, i) => (
        <div key={i} className="flex flex-wrap items-center gap-1.5">
          {zeile(e, n => set(i, n))}
          <T v={e.id} on={id => set(i, { ...e, id })} label="id (Klickziel)" w="w-24" />
          <ZeilenKnoepfe index={i} count={l.length} what={titel} onMove={d => onChange(move(l, i, d))} onRemove={() => onChange(l.filter((_, j) => j !== i))} />
        </div>
      ))}
      <button type="button" className="text-xs text-accent hover:underline self-start" onClick={() => onChange([...l, neu])}>+ {titel}</button>
    </Gruppe>
  );
}

const punkte = (pts: Pt[]) => pts.map(p => `${p.x},${p.y}`).join("; ");
const liesPunkte = (s: string): Pt[] => s.split(";").map(t => t.split(",").map(Number)).filter(z => z.length === 2 && z.every(Number.isFinite)).map(([x, y]) => ({ x, y }));

function SkizzenFelder({ s, onChange }: { s: Skizze; onChange: (s: Skizze) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">Koordinaten in Kästchen; y zeigt nach <b>unten</b>. Die Zeichnung skaliert sich selbst.</p>
      <Zeilen<Strecke> titel="Linie" liste={s.strecken} onChange={strecken => onChange({ ...s, strecken })}
        neu={{ a: { x: 0, y: 0 }, b: { x: 4, y: 0 } }}
        zeile={(e, set) => <>
          <select className="input w-24 text-xs py-1" value={e.ende ?? "strecke"} aria-label="Art der Linie"
            onChange={x => set({ ...e, ende: x.target.value as Strecke["ende"] })}>
            <option value="strecke">Strecke</option><option value="strahl">Strahl</option><option value="gerade">Gerade</option>
          </select>
          <P p={e.a} on={a => set({ ...e, a })} label="von" /><P p={e.b} on={b => set({ ...e, b })} label="bis" />
          <T v={e.text} on={text => set({ ...e, text: text || undefined })} label="Name" w="w-16" />
        </>} />
      <Zeilen<Marke> titel="Punkt / Beschriftung" liste={s.marken} onChange={marken => onChange({ ...s, marken })}
        neu={{ p: { x: 0, y: 0 }, text: "A" }}
        zeile={(e, set) => <>
          <P p={e.p} on={p => set({ ...e, p })} label="bei" />
          <T v={e.text} on={text => set({ ...e, text })} label="Text (A = Punkt)" w="w-28" />
        </>} />
      <Zeilen<Kreis> titel="Kreis" liste={s.kreise} onChange={kreise => onChange({ ...s, kreise })}
        neu={{ m: { x: 0, y: 0 }, r: 2 }}
        zeile={(e, set) => <>
          <P p={e.m} on={m => set({ ...e, m })} label="M" />
          <span className="text-xs text-muted">r</span><Z v={e.r} on={r => set({ ...e, r })} label="Radius" />
        </>} />
      <Zeilen<Flaeche> titel="Fläche" liste={s.flaechen} onChange={flaechen => onChange({ ...s, flaechen })}
        neu={{ pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }] }}
        zeile={(e, set) => (
          <input className="input w-56 text-xs py-1" aria-label="Eckpunkte" title="Eckpunkte: x,y; x,y; …" defaultValue={punkte(e.pts)}
            onBlur={x => { const pts = liesPunkte(x.target.value); if (pts.length >= 3) set({ ...e, pts }); }} />
        )} />
      <Zeilen<Winkel> titel="Winkel" liste={s.winkel} onChange={winkel => onChange({ ...s, winkel })}
        neu={{ p: { x: 0, y: 0 }, von: { x: 3, y: 0 }, bis: { x: 0, y: -3 } }}
        zeile={(e, set) => <>
          <P p={e.p} on={p => set({ ...e, p })} label="Scheitel" /><P p={e.von} on={von => set({ ...e, von })} label="Schenkel 1" />
          <P p={e.bis} on={bis => set({ ...e, bis })} label="Schenkel 2" />
          <T v={e.text} on={text => set({ ...e, text: text || undefined })} label="α" w="w-12" />
          <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={!!e.recht} onChange={x => set({ ...e, recht: x.target.checked || undefined })} />rechter</label>
        </>} />
      <label className="text-xs flex items-center gap-2"><input type="checkbox" checked={!!s.raster} onChange={e => onChange({ ...s, raster: e.target.checked || undefined })} />Kästchenraster</label>
    </div>
  );
}

function GraphFelder({ s, onChange }: { s: Extract<Szene, { art: "graph" }>; onChange: (s: Szene) => void }) {
  const [x0, x1] = s.x ?? [-5, 5], [y0, y1] = s.y ?? [-5, 5];
  return (
    <div className="flex flex-col gap-3">
      <Zeilen<GraphTerm> titel="Graph" liste={s.terme} onChange={terme => onChange({ ...s, terme })}
        neu={{ term: "x" }}
        zeile={(e, set) => <>
          <span className="text-xs text-muted">y =</span><T v={e.term} on={term => set({ ...e, term })} label="Term, z. B. x^2 - 1" w="w-40" />
          <T v={e.text} on={text => set({ ...e, text: text || undefined })} label="Name" w="w-14" />
        </>} />
      <Zeilen<GraphPunkt> titel="Punkt" liste={s.punkte} onChange={p => onChange({ ...s, punkte: p })}
        neu={{ x: 1, y: 1, text: "P" }}
        zeile={(e, set) => <>
          <P p={e} on={p => set({ ...e, ...p })} label="bei" />
          <T v={e.text} on={text => set({ ...e, text: text || undefined })} label="Name" w="w-14" />
        </>} />
      <div className="flex flex-wrap gap-3 text-xs text-muted items-center">
        <span>x von <Z v={x0} on={v => onChange({ ...s, x: [v, x1] })} label="x von" /> bis <Z v={x1} on={v => onChange({ ...s, x: [x0, v] })} label="x bis" /></span>
        <span>y von <Z v={y0} on={v => onChange({ ...s, y: [v, y1] })} label="y von" /> bis <Z v={y1} on={v => onChange({ ...s, y: [y0, v] })} label="y bis" /></span>
      </div>
    </div>
  );
}

function KuestenFelder({ s, onChange }: { s: Extract<Szene, { art: "kueste" }>; onChange: (s: Szene) => void }) {
  const moeglich = kuestenBegriffe(s.kueste);
  const ziele = s.ziele ?? [];
  const fehlen = ziele.filter(z => !moeglich.some(m => m.id === z));
  return (
    <div className="flex flex-col gap-3">
      <select className="input text-sm w-fit" value={s.kueste} aria-label="Küste"
        onChange={e => {
          const kueste = e.target.value as KuestenTyp;
          const gibt = new Set(kuestenBegriffe(kueste).map(m => m.id));
          onChange({ ...s, kueste, ziele: ziele.filter(z => gibt.has(z)) });
        }}>
        {KUESTEN_TYPEN.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
      </select>
      <Gruppe label="Anklickbare Teile (Klickziele)">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {moeglich.map(m => (
            <label key={m.id} className="text-xs flex items-center gap-1.5">
              <input type="checkbox" checked={ziele.includes(m.id)}
                onChange={e => onChange({ ...s, ziele: e.target.checked ? [...ziele, m.id] : ziele.filter(z => z !== m.id) })} />
              {m.name} <span className="text-muted font-mono">{m.id}</span>
            </label>
          ))}
        </div>
      </Gruppe>
      {fehlen.length > 0 && <p className="text-xs text-bad">Gibt es in dieser Küste nicht: {fehlen.join(", ")}</p>}
      <label className="text-xs flex items-center gap-2">
        <input type="checkbox" checked={!!s.beschriften} onChange={e => onChange({ ...s, beschriften: e.target.checked || undefined })} />
        Schilder mit den Fachbegriffen zeigen (verrät bei Klickfragen die Lösung)
      </label>
      {!["flach", "marsch"].includes(s.kueste) && (
        <label className="text-xs flex items-center gap-2">
          <input type="checkbox" checked={!!s.ganz} onChange={e => onChange({ ...s, ganz: e.target.checked || undefined })} />
          Ganzes Kliff zeigen (sonst nur den Kliffuß — dort sind Hohlkehle, Halde und Plattform groß genug zum Antippen)
        </label>
      )}
    </div>
  );
}

export function SzeneFeld({ szene, onChange, label = "Szene statt Bild (optional)", bilder }: {
  szene: Szene | null | undefined; onChange: (s: Szene | undefined) => void; label?: string;
  /** Hochladen für »Bild mit Klickflächen« */
  bilder?: Bilder;
}) {
  return (
    <Gruppe label={label} hint="TT zeichnet die Szene selbst, mit den Bausteinen der Sims (Geometrie, Funktionen, Küste, Periodensystem, Diagramme, PC-Werkstatt, Vulkan) — oder ein eigenes Bild mit Klickflächen. Teile mit »id« können die Antworten per Klick sein.">
      <select className="input text-sm w-fit" value="" aria-label="Szene wählen"
        onChange={e => {
          const v = e.target.value;
          if (v === "weg") onChange(undefined);
          else if (v === "skizze") onChange(LEER_SKIZZE);
          else if (v === "graph") onChange(LEER_GRAPH);
          else if (v === "kueste") onChange(LEER_KUESTE);
          else if (LEER[v]) onChange(structuredClone(LEER[v]));
          else if (v) onChange(structuredClone(SZENEN_VORLAGEN[Number(v)].szene));
        }}>
        <option value="">{szene ? "Andere Szene wählen …" : "Keine Szene — wählen …"}</option>
        <option value="skizze">Leere Geometrie-Skizze</option>
        <option value="graph">Leerer Funktionsgraph</option>
        <option value="kueste">Küste (Steil-, Flachküste, Marsch)</option>
        <option value="pse">Periodensystem</option>
        <option value="diagramm">Diagramm (Säulen, Balken, Linie, Kreis, Klima)</option>
        <option value="pc">PC-Werkstatt (Bauteile)</option>
        <option value="vulkan">Vulkan im Querschnitt</option>
        <option value="bild">Eigenes Bild mit Klickflächen</option>
        {SZENEN_VORLAGEN.map((v, i) => <option key={v.name} value={i}>Vorlage: {v.name}</option>)}
        {szene && <option value="weg">✕ Szene entfernen</option>}
      </select>
      {szene && (
        <div className="grid gap-3 lg:grid-cols-[1fr_minmax(0,360px)] items-start">
          <div>
            {szene.art === "skizze" ? <SkizzenFelder s={szene.skizze ?? {}} onChange={skizze => onChange({ art: "skizze", skizze })} />
              : szene.art === "kueste" ? <KuestenFelder s={szene} onChange={onChange} />
              : szene.art === "graph" ? <GraphFelder s={szene} onChange={onChange} />
              : szene.art === "pse" ? <PseFelder s={szene} onChange={onChange} />
              : szene.art === "diagramm" ? <DiagrammFelder s={szene} onChange={onChange} />
              : szene.art === "pc" ? <PcFelder s={szene} onChange={onChange} />
              : szene.art === "vulkan" ? <VulkanFelder s={szene} onChange={onChange} />
              : <BildFelder s={szene} onChange={onChange} bilder={bilder} />}
          </div>
          <div className="flex flex-col gap-1">
            <SzeneBild szene={szene} ziele={{ zustand: Object.fromEntries(zielIds(szene).map(id => [id, "waehlbar" as const])) }} />
            {zielIds(szene).length > 0 && <p className="text-xs text-muted">Klickziele: {zielIds(szene).join(", ")}</p>}
          </div>
        </div>
      )}
    </Gruppe>
  );
}
