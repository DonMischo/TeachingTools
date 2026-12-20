"use client";
/** Auswahl-Fenster: Form, Kraft, Linse, Zauberbuch. Dazu die Leiste für die Verteilung (Spawn). */
import type { ReactNode } from "react";
import { Fenster } from "@/components/bausteine/Dialog";
import { SHAPES, SPAWNS } from "@/lib/wondervfx/core/catalog";
import { FILTERS } from "@/lib/wondervfx/core/filters";
import { POWERS, POWER_GROUPS } from "@/lib/wondervfx/core/powers";
import { TEMPLATES } from "@/lib/wondervfx/core/templates";
import { tr } from "@/lib/wondervfx/tr";

function Karte({ icon, name, beschreibung, onWahl }: { icon: string; name: string; beschreibung: string; onWahl: () => void }) {
  return (
    <button type="button" onClick={onWahl} title={tr(beschreibung)}
      className="card p-3 text-left flex flex-col gap-0.5 hover:bg-surface-hover hover:border-line-active">
      <span className="text-2xl" aria-hidden>{icon}</span>
      <b className="text-sm">{tr(name)}</b>
      <small className="text-xs text-muted">{tr(beschreibung)}</small>
    </button>
  );
}

const Raster = ({ children }: { children: ReactNode }) => <div className="grid gap-2 grid-cols-[repeat(auto-fill,minmax(10rem,1fr))]">{children}</div>;

export function FormWaehler({ onWahl, zu }: { onWahl: (id: string) => void; zu: () => void }) {
  const gruppen: [string, string][] = [["2d", tr("🟦 Flat shapes")], ["solid", tr("🧊 3D solids")], ["math", tr("ƒ Made from math")]];
  return (
    <Fenster titel={tr("What shape?")} schliessen={zu} breite="max-w-4xl">
      {gruppen.map(([g, label]) => {
        const liste = Object.values(SHAPES).filter(s => s.group === g);
        return liste.length ? (
          <section key={g} className="flex flex-col gap-2">
            <h3 className="text-sm font-black text-muted">{label}</h3>
            <Raster>{liste.map(s => <Karte key={s.id} icon={s.icon} name={s.name} beschreibung={s.desc} onWahl={() => { zu(); onWahl(s.id); }} />)}</Raster>
          </section>
        ) : null;
      })}
    </Fenster>
  );
}

export function KraftWaehler({ onWahl, zu }: { onWahl: (id: string) => void; zu: () => void }) {
  return (
    <Fenster titel={tr("Teach it a power")} schliessen={zu} breite="max-w-4xl">
      {POWER_GROUPS.map(g => {
        const liste = Object.values(POWERS).filter(p => p.group === g.id);
        return liste.length ? (
          <section key={g.id} className="flex flex-col gap-2">
            <h3 className="text-sm font-black text-muted">{g.icon} {tr(g.label)}</h3>
            <Raster>{liste.map(p => <Karte key={p.id} icon={p.icon} name={p.name} beschreibung={p.desc} onWahl={() => { zu(); onWahl(p.id); }} />)}</Raster>
          </section>
        ) : null;
      })}
    </Fenster>
  );
}

export function LinsenWaehler({ onWahl, zu }: { onWahl: (id: string) => void; zu: () => void }) {
  return (
    <Fenster titel={tr("Add a lens")} schliessen={zu} breite="max-w-4xl">
      <Raster>{Object.values(FILTERS).map(f => <Karte key={f.id} icon={f.icon} name={f.name} beschreibung={f.desc} onWahl={() => { zu(); onWahl(f.id); }} />)}</Raster>
    </Fenster>
  );
}

export function ZauberBuch({ onWahl, zu }: { onWahl: (id: string) => void; zu: () => void }) {
  const ansicht = (v: string) => (v === "iso" ? tr("isometric") : v === "3d" ? tr("3D") : tr("Flat"));
  return (
    <Fenster titel={tr("📚 Spell book")} schliessen={zu} breite="max-w-4xl">
      <p className="text-sm text-muted">{tr("Pick a spell to remix. Everything in it can be changed!")}</p>
      <Raster>
        {TEMPLATES.map(t => (
          <Karte key={t.id} icon={t.icon} name={t.name} onWahl={() => { zu(); onWahl(t.id); }}
            beschreibung={`${tr(t.blurb)} · ${tr("starts in {view}", { view: ansicht(t.view) })}`} />
        ))}
      </Raster>
    </Fenster>
  );
}

export function VerteilLeiste({ wahl, onWahl }: { wahl: string; onWahl: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {Object.values(SPAWNS).map(s => (
        <button key={s.id} type="button" title={tr(s.desc)} aria-pressed={s.id === wahl} onClick={() => onWahl(s.id)}
          className={`chip ${s.id === wahl ? "chip-on" : ""}`}>{s.icon} {tr(s.name)}</button>
      ))}
    </div>
  );
}
