"use client";
/**
 * Formularteile für die Szenen Periodensystem, Diagramm, PC-Werkstatt,
 * Vulkan und Bild mit Klickflächen (siehe SzeneFeld.tsx).
 */
import { useState } from "react";
import type { Szene, DiagrammWert, BildFlaeche } from "@/lib/szene";
import { pseSymbole } from "@/components/szene/PseSzene";
import { PC_GERAETE, pcTeile } from "@/components/szene/PcSzene";
import { VULKAN_TEILE, type VulkanTyp } from "@/components/szene/VulkanSzene";
import { BildSzene } from "@/components/szene/BildSzene";
import { BildFeld, Gruppe, ZeilenKnoepfe, move } from "./felder";

export type Bilder = { upload: (file: File) => Promise<{ path: string }>; url: (path: string) => string };

type Von<A extends Szene["art"]> = Extract<Szene, { art: A }>;
const symbole = (s: string) => s.split(/[\s,;]+/).map(x => x.trim()).filter(Boolean)
  .map(x => x[0].toUpperCase() + x.slice(1).toLowerCase());

/** Ankreuzliste für Klickziele */
function Ankreuzen({ moeglich, ziele, onChange }: { moeglich: { id: string; name: string }[]; ziele: string[]; onChange: (z: string[]) => void }) {
  return (
    <Gruppe label="Anklickbare Teile (Klickziele)">
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {moeglich.map(m => (
          <label key={m.id} className="text-xs flex items-center gap-1.5">
            <input type="checkbox" checked={ziele.includes(m.id)}
              onChange={e => onChange(e.target.checked ? [...ziele, m.id] : ziele.filter(z => z !== m.id))} />
            {m.name} <span className="text-muted font-mono">{m.id}</span>
          </label>
        ))}
      </div>
    </Gruppe>
  );
}

export function PseFelder({ s, onChange }: { s: Von<"pse">; onChange: (s: Szene) => void }) {
  const a = s.ausschnitt ?? "haupt";
  const gibt = new Set(pseSymbole(a));
  const fehlen = [...(s.ziele ?? []), ...(s.markiert ?? [])].filter(x => !gibt.has(x));
  return (
    <div className="flex flex-col gap-3">
      <select className="input text-sm w-fit" value={a} aria-label="Ausschnitt" onChange={e => onChange({ ...s, ausschnitt: e.target.value as "haupt" | "ganz" })}>
        <option value="haupt">Hauptgruppen (Kl. 7/8)</option>
        <option value="ganz">Ganzes Periodensystem</option>
      </select>
      <label className="text-xs flex flex-col gap-1">Klickziele (Symbole, mit Komma) — die Antwort-Elemente
        <input className="input text-sm" defaultValue={(s.ziele ?? []).join(", ")} placeholder="Cl, O, Na, Ne"
          onBlur={e => onChange({ ...s, ziele: symbole(e.target.value) })} />
      </label>
      <label className="text-xs flex flex-col gap-1">Vorgegeben hervorheben (optional)
        <input className="input text-sm" defaultValue={(s.markiert ?? []).join(", ")} placeholder="z. B. Li, Na, K"
          onBlur={e => onChange({ ...s, markiert: symbole(e.target.value) })} />
      </label>
      {fehlen.length > 0 && <p className="text-xs text-bad">Nicht in diesem Ausschnitt: {fehlen.join(", ")}</p>}
      <div className="flex flex-wrap gap-4 text-xs">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={s.farben ?? true} onChange={e => onChange({ ...s, farben: e.target.checked })} />Farben nach Elementgruppe</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!s.ohneSymbole} onChange={e => onChange({ ...s, ohneSymbole: e.target.checked || undefined })} />Ohne Symbole (nur die Lage)</label>
      </div>
    </div>
  );
}

export function DiagrammFelder({ s, onChange }: { s: Von<"diagramm">; onChange: (s: Szene) => void }) {
  const werte = s.werte ?? [];
  const klima = s.typ === "klima";
  const setze = (i: number, w: DiagrammWert) => onChange({ ...s, werte: werte.map((x, j) => (j === i ? w : x)) });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2 items-center">
        <select className="input text-sm w-fit" value={s.typ} aria-label="Diagrammart" onChange={e => onChange({ ...s, typ: e.target.value as Von<"diagramm">["typ"] })}>
          <option value="saeulen">Säulendiagramm</option><option value="balken">Balkendiagramm</option>
          <option value="linie">Liniendiagramm</option><option value="kreis">Kreisdiagramm</option>
          <option value="klima">Klimadiagramm</option>
        </select>
        <input className="input text-sm flex-1 min-w-40" placeholder="Titel" value={s.titel ?? ""} onChange={e => onChange({ ...s, titel: e.target.value || undefined })} />
        <input className="input text-sm w-24" placeholder={klima ? "°C" : "Einheit"} value={s.einheit ?? ""} onChange={e => onChange({ ...s, einheit: e.target.value || undefined })} />
        {klima && <input className="input text-sm w-24" placeholder="mm" value={s.einheit2 ?? ""} onChange={e => onChange({ ...s, einheit2: e.target.value || undefined })} />}
      </div>
      <Gruppe label={klima ? "Monate: Name · Temperatur · Niederschlag · id" : "Werte: Name · Wert · id (Klickziel)"}>
        {werte.map((w, i) => (
          <div key={i} className="flex flex-wrap items-center gap-1.5">
            <input className="input w-28 text-xs py-1" value={w.name} aria-label="Name" onChange={e => setze(i, { ...w, name: e.target.value })} />
            <input type="number" step="any" className="input w-20 text-xs py-1" value={w.wert} aria-label="Wert" onChange={e => setze(i, { ...w, wert: Number(e.target.value) })} />
            {klima && <input type="number" step="any" className="input w-20 text-xs py-1" value={w.wert2 ?? 0} aria-label="Niederschlag" onChange={e => setze(i, { ...w, wert2: Number(e.target.value) })} />}
            <input className="input w-24 text-xs py-1" placeholder="id (Klickziel)" value={w.id ?? ""} aria-label="id"
              onChange={e => { const { id: _alt, ...rest } = w; setze(i, e.target.value ? { ...rest, id: e.target.value } : rest); }} />
            <ZeilenKnoepfe index={i} count={werte.length} what="Wert" onMove={d => onChange({ ...s, werte: move(werte, i, d) })}
              onRemove={() => onChange({ ...s, werte: werte.filter((_, j) => j !== i) })} />
          </div>
        ))}
        <button type="button" className="text-xs text-accent hover:underline self-start"
          onClick={() => onChange({ ...s, werte: [...werte, { name: "", wert: 0 }] })}>+ Wert</button>
      </Gruppe>
    </div>
  );
}

export function PcFelder({ s, onChange }: { s: Von<"pc">; onChange: (s: Szene) => void }) {
  const g = PC_GERAETE.find(x => x.id === s.geraet) ?? PC_GERAETE[0];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <select className="input text-sm w-fit" value={g.id} aria-label="Gerät"
          onChange={e => onChange({ ...s, geraet: e.target.value, schicht: undefined, ziele: [] })}>
          {PC_GERAETE.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        {g.schichten && (
          <select className="input text-sm w-fit" value={s.schicht ?? 1} aria-label="Schicht"
            onChange={e => onChange({ ...s, schicht: Number(e.target.value), ziele: [] })}>
            {g.schichten.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
          </select>
        )}
      </div>
      <Ankreuzen moeglich={pcTeile(g.id, s.schicht)} ziele={s.ziele ?? []} onChange={ziele => onChange({ ...s, ziele })} />
      <label className="text-xs flex items-center gap-2"><input type="checkbox" checked={!!s.namen} onChange={e => onChange({ ...s, namen: e.target.checked || undefined })} />Namen an den Teilen zeigen (verrät bei Klickfragen die Lösung)</label>
    </div>
  );
}

export function VulkanFelder({ s, onChange }: { s: Von<"vulkan">; onChange: (s: Szene) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <select className="input text-sm w-fit" value={s.typ} aria-label="Vulkantyp"
        onChange={e => {
          const typ = e.target.value as VulkanTyp;
          const gibt = new Set(VULKAN_TEILE[typ].map(t => t.id));
          onChange({ ...s, typ, ziele: (s.ziele ?? []).filter(z => gibt.has(z)) });
        }}>
        <option value="schicht">Schichtvulkan (Stratovulkan)</option>
        <option value="schild">Schildvulkan</option>
      </select>
      <Ankreuzen moeglich={VULKAN_TEILE[s.typ]} ziele={s.ziele ?? []} onChange={ziele => onChange({ ...s, ziele })} />
      <label className="text-xs flex items-center gap-2"><input type="checkbox" checked={!!s.beschriften} onChange={e => onChange({ ...s, beschriften: e.target.checked || undefined })} />Beschriften (verrät bei Klickfragen die Lösung)</label>
    </div>
  );
}

/** Bild hochladen, Flächen per Klick aufs Bild zeichnen: Rechteck = zwei Ecken, Vieleck = Punkte + »fertig« */
export function BildFelder({ s, onChange, bilder }: { s: Von<"bild">; onChange: (s: Szene) => void; bilder?: Bilder }) {
  const [modus, setModus] = useState<"rechteck" | "vieleck">("rechteck");
  const [punkte, setPunkte] = useState<[number, number][]>([]);
  const flaechen = s.flaechen ?? [];
  const neueId = () => { let i = flaechen.length + 1; while (flaechen.some(f => f.id === `f${i}`)) i++; return `f${i}`; };
  const runden = (v: number) => Math.round(v * 10) / 10;
  function klick(x: number, y: number) {
    const p: [number, number] = [runden(x), runden(y)];
    if (modus === "rechteck") {
      if (!punkte.length) { setPunkte([p]); return; }
      const [a] = punkte;
      const f: BildFlaeche = { id: neueId(), form: "rechteck", x: Math.min(a[0], p[0]), y: Math.min(a[1], p[1]), w: Math.abs(p[0] - a[0]), h: Math.abs(p[1] - a[1]) };
      setPunkte([]);
      if (f.w > 0.5 && f.h > 0.5) onChange({ ...s, flaechen: [...flaechen, f] });
    } else setPunkte([...punkte, p]);
  }
  function vieleckFertig() {
    if (punkte.length >= 3) onChange({ ...s, flaechen: [...flaechen, { id: neueId(), form: "vieleck", pts: punkte }] });
    setPunkte([]);
  }
  return (
    <div className="flex flex-col gap-3">
      {bilder
        ? <BildFeld label={s.src ? "Anderes Bild hochladen" : "Bild hochladen"} value={null} upload={bilder.upload} urlFor={bilder.url}
            onChange={p => onChange({ ...s, src: p ? bilder.url(p) : "" })} />
        : <p className="text-xs text-muted">Bilder hochladen geht im Bearbeiten-Modus eines gespeicherten Quiz/TaskCrawlers.</p>}
      <label className="text-xs flex flex-col gap-1">… oder Adresse des Bildes
        <input className="input text-sm" value={s.src} onChange={e => onChange({ ...s, src: e.target.value })} placeholder="/uploads/…" />
      </label>
      <label className="text-xs flex flex-col gap-1">Bildbeschreibung (für Vorlesehilfen)
        <input className="input text-sm" value={s.alt ?? ""} onChange={e => onChange({ ...s, alt: e.target.value || undefined })} />
      </label>
      {s.src && (
        <Gruppe label="Klickflächen zeichnen">
          <div className="flex flex-wrap gap-2 items-center text-xs">
            <button type="button" className={`chip ${modus === "rechteck" ? "chip-on" : ""}`} onClick={() => { setModus("rechteck"); setPunkte([]); }}>▭ Rechteck: zwei Ecken antippen</button>
            <button type="button" className={`chip ${modus === "vieleck" ? "chip-on" : ""}`} onClick={() => { setModus("vieleck"); setPunkte([]); }}>⬠ Vieleck: Punkte antippen</button>
            {modus === "vieleck" && punkte.length >= 3 && <button type="button" className="btn-primary text-xs px-2 py-1" onClick={vieleckFertig}>Fläche fertig ({punkte.length} Punkte)</button>}
            {punkte.length > 0 && <button type="button" className="text-muted hover:underline" onClick={() => setPunkte([])}>verwerfen</button>}
          </div>
          <div className="max-w-xl border border-line rounded-lg overflow-hidden">
            <BildSzene src={s.src} alt={s.alt} flaechen={flaechen} zeigeFlaechen onBildKlick={klick}>
              {punkte.length > 0 && <polyline points={punkte.map(p => p.join(",")).join(" ")} fill="none" stroke="var(--red)" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
              {punkte.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={0.8} fill="var(--red)" />)}
            </BildSzene>
          </div>
          {flaechen.map((f, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span className="text-muted w-16">{f.form === "rechteck" ? "▭ Rechteck" : `⬠ ${f.pts.length} Punkte`}</span>
              <input className="input w-32 text-xs py-1" value={f.id} aria-label="id der Fläche"
                onChange={e => onChange({ ...s, flaechen: flaechen.map((x, j) => (j === i ? { ...x, id: e.target.value.replace(/[^a-z0-9_]/gi, "").toLowerCase() } : x)) })} />
              <ZeilenKnoepfe index={i} count={flaechen.length} what="Fläche" onMove={d => onChange({ ...s, flaechen: move(flaechen, i, d) })}
                onRemove={() => onChange({ ...s, flaechen: flaechen.filter((_, j) => j !== i) })} />
            </div>
          ))}
        </Gruppe>
      )}
    </div>
  );
}
