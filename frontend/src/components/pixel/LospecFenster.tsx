"use client";
/**
 * Pixel-Studio: Palette von Lospec (lospec.com, Sammlung freier Pixelart-Paletten) per Name laden.
 * Gesendet wird nur der Name der Palette.
 */
import { useState } from "react";
import { Fenster } from "./Dialog";

/** bekannte Paletten (nur Namen; die Farben kommen von Lospec) */
export const BELIEBTE_PALETTEN = ["pico-8", "sweetie-16", "endesga-32", "resurrect-64", "aap-64", "dawnbringer-16", "dawnbringer-32", "nyx8", "slso8", "oil-6", "ammo-8", "kirokaze-gameboy", "2bit-demichrome", "endesga-64", "lost-century", "apollo", "journey", "na16"];

/** Eingabe → Lospec-Kennung: »Endesga 32« → »endesga-32«; ein eingefügter Link wird auf die Kennung gekürzt */
export function lospecKennung(eingabe: string): string {
  const s = eingabe.trim().toLowerCase().replace(/^https?:\/\/lospec\.com\/palette-list\//, "").replace(/\.json$|\/$/g, "");
  return s.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Antwort von Lospec prüfen: nur echte Hex-Farben, höchstens 255 */
export function lospecFarben(j: unknown): { name: string; farben: string[] } | null {
  const o = j as { name?: unknown; colors?: unknown };
  if (!o || !Array.isArray(o.colors)) return null;
  const farben = o.colors.filter((c): c is string => typeof c === "string" && /^[0-9a-f]{6}$/i.test(c)).slice(0, 255).map(c => `#${c.toLowerCase()}`);
  return farben.length ? { name: typeof o.name === "string" ? o.name.slice(0, 60) : "Lospec", farben } : null;
}

export function LospecFenster({ schliessen, ersetzen, anhaengen }: { schliessen: () => void; ersetzen: (farben: string[]) => void; anhaengen: (farben: string[]) => void }) {
  const [eingabe, setEingabe] = useState("");
  const [lage, setLage] = useState<"leer" | "laedt" | "fehler">("leer");
  const [pal, setPal] = useState<{ name: string; farben: string[] } | null>(null);
  const holen = async (name: string) => {
    const k = lospecKennung(name);
    if (!k) return;
    setEingabe(k); setLage("laedt"); setPal(null);
    try {
      const r = await fetch(`https://lospec.com/palette-list/${encodeURIComponent(k)}.json`);
      const p = r.ok ? lospecFarben(await r.json()) : null;
      setPal(p); setLage(p ? "leer" : "fehler");
    } catch { setLage("fehler"); }
  };
  return (
    <Fenster titel="🌐 Palette von Lospec" breite="max-w-lg" schliessen={schliessen}>
      <p className="text-sm text-muted">Name oder Link einer Palette von <a className="underline" href="https://lospec.com/palette-list" target="_blank" rel="noreferrer">lospec.com</a>, z. B. »Endesga 32«.</p>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); holen(eingabe); }}>
        <input className="input flex-1" value={eingabe} placeholder="pico-8" aria-label="Name der Palette" onChange={e => setEingabe(e.target.value)} />
        <button className="btn-primary" disabled={lage === "laedt"}>Laden</button>
      </form>
      <div className="flex flex-wrap gap-1">
        {BELIEBTE_PALETTEN.map(n => <button key={n} className="chip text-xs py-0" onClick={() => holen(n)}>{n}</button>)}
      </div>
      {lage === "laedt" && <p className="text-sm text-muted">lädt …</p>}
      {lage === "fehler" && <p className="text-sm text-bad">Diese Palette gibt es bei Lospec nicht (oder Lospec ist nicht erreichbar).</p>}
      {pal && <>
        <p className="text-sm font-bold">{pal.name} · {pal.farben.length} Farben</p>
        <div className="flex flex-wrap gap-0.5">{pal.farben.map((c, i) => <span key={i} title={c} className="w-5 h-5 rounded-sm border border-line" style={{ background: c }} />)}</div>
        <div className="flex flex-wrap justify-end gap-2">
          <button className="btn-secondary" title="nur Farben, die noch fehlen, kommen dazu" onClick={() => { anhaengen(pal.farben); schliessen(); }}>Farben anhängen</button>
          <button className="btn-primary" title="jedes Pixel bekommt die ähnlichste Farbe der neuen Palette" onClick={() => { ersetzen(pal.farben); schliessen(); }}>Palette ersetzen</button>
        </div>
      </>}
    </Fenster>
  );
}
