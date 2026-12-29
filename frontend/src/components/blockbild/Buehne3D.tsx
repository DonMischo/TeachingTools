"use client";
/**
 * Rahmen für ein 3D-Blockbild: lädt die Szene erst, wenn sie zu sehen ist, wählt die Güte passend zum Rechner,
 * schaltet bei Ruckeln herunter und zeigt ohne WebGL 2 die gezeichnete Schema-Ansicht.
 *
 * Prüfen: `?guete=0|1|2` legt die Güte fest, `?takt` hält die Uhr an; dann rückt `window.hp3d.takt(n, dt)` n Bilder vor.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Buehne, BuehnenOpt } from "@/lib/blockbild/buehne";
import type { Guete } from "@/lib/blockbild/kit";
import "./blockbild.css";

/** Nach so vielen Sekunden außer Sicht gibt die Bühne die Grafikkarte wieder frei */
const RUHE = 20;
let kann: boolean | null = null, intel = false;
/** WebGL 2 mit Gleitkomma-Zielen? Einmal prüfen, dann merken */
export function kann3D(): boolean {
  if (kann !== null) return kann;
  if (typeof WebGL2RenderingContext === "undefined") return (kann = false);
  const gl = document.createElement("canvas").getContext("webgl2");
  kann = !!gl && !!gl.getExtension("EXT_color_buffer_float");
  if (gl) { const e = gl.getExtension("WEBGL_debug_renderer_info"); intel = /intel|swiftshader|basic render/i.test(String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER))); gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  return kann;
}
const lies = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const merke = (k: string, w: string) => { try { sessionStorage.setItem(k, w); } catch { /* privates Fenster */ } };
export function startGuete(name: string): Guete {
  const fest = new URLSearchParams(location.search).get("guete") ?? lies(`hp_3d_${name}`);
  if (fest && /^[012]$/.test(fest)) return +fest as Guete;
  return intel || (navigator.hardwareConcurrency || 4) <= 4 || matchMedia("(pointer: coarse)").matches ? 1 : 2;
}

interface Props<S extends Buehne> {
  /** Schlüssel für die gemerkte Ansicht und Güte */ name: string;
  lade: (box: HTMLElement, opt: Omit<BuehnenOpt, "name">) => Promise<S>;
  /** Vor jedem Bild: der Szene den Stand geben */ stelle: (s: S, dt: number) => void;
  /** Gezeichnete Ansicht: zum Umschalten und als Ersatz ohne 3D */ schema: ReactNode;
  untertitel?: string | null;
  /** Seitenverhältnis der Bühne */ format?: string;
  /** Bedienung unter der Bühne, nur in der 3D-Ansicht */ leiste?: ReactNode;
  children?: ReactNode;
}

export function Buehne3D<S extends Buehne>({ name, lade, stelle, schema, untertitel, format = "16 / 9", leiste, children }: Props<S>) {
  const [ansicht, setAnsicht] = useState<"3d" | "schema">("3d"), [geht, setGeht] = useState<boolean | null>(null), [fertig, setFertig] = useState(false), [nah, setNah] = useState(false), [guete, setGuete] = useState<Guete>(1);
  const rahmen = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), szene = useRef<S | null>(null), sichtbar = useRef(false), rufe = useRef({ lade, stelle });
  useEffect(() => { rufe.current = { lade, stelle }; });
  useEffect(() => { const k = kann3D(); setGeht(k); if (k) setGuete(startGuete(name)); if (lies(`hp_3d_${name}_ansicht`) === "schema") setAnsicht("schema"); }, [name]);
  const zeigt3D = geht === true && ansicht === "3d";

  // In Sicht? Erst dann bauen; nach einer Weile außer Sicht wieder abbauen (die Offline-Datei hängt alle Sims zugleich ein)
  useEffect(() => {
    const el = rahmen.current; if (!el || !zeigt3D) return;
    // Von Hand getaktet läuft die Seite oft verdeckt, und dort meldet der Browser keine Sichtbarkeit
    if (new URLSearchParams(location.search).has("takt")) { sichtbar.current = true; setNah(true); return; }
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([e]) => { sichtbar.current = e.isIntersecting; clearTimeout(uhr); if (e.isIntersecting) setNah(true); else uhr = setTimeout(() => setNah(false), RUHE * 1000); }, { rootMargin: "80px" });
    io.observe(el); return () => { io.disconnect(); clearTimeout(uhr); };
  }, [zeigt3D]);

  useEffect(() => {
    if (!nah || !zeigt3D || !box.current) return;
    const platz = document.createElement("div"), vonHand = new URLSearchParams(location.search).has("takt"); platz.className = "bb-platz"; box.current.appendChild(platz);
    let ende = false, id = 0, s: S | null = null, letzte = 0; setFertig(false);
    const bild = (dt: number) => { rufe.current.stelle(s!, dt); s!.schritt(dt); };
    const lauf = (jetzt: number) => { id = requestAnimationFrame(lauf); const dt = letzte ? (jetzt - letzte) / 1000 : .016; if (!sichtbar.current) { letzte = 0; return; } letzte = jetzt; bild(dt); };
    (async () => {
      try {
        s = await rufe.current.lade(platz, { guete, vonHand }); if (ende) { s.entsorge(); return; }
        rufe.current.stelle(s, 0); await s.vorbereiten(); if (ende) return;
        s.onLangsam = () => { const g = Math.max(0, guete - 1) as Guete; merke(`hp_3d_${name}`, String(g)); setGuete(g); }; s.onVerloren = () => setGeht(false);
        szene.current = s; setFertig(true);
        if (vonHand) (window as unknown as { hp3d: unknown }).hp3d = { szene: s, takt: (n = 1, dt = .033) => { for (let i = 0; i < n; i++) bild(dt); } }; else id = requestAnimationFrame(lauf);
      } catch (e) { console.error("3D-Ansicht:", e); if (!ende) setGeht(false); }
    })();
    return () => { ende = true; cancelAnimationFrame(id); szene.current = null; s?.entsorge(); platz.remove(); };
  }, [nah, zeigt3D, guete, name]);

  const waehle = useCallback((a: "3d" | "schema") => { setAnsicht(a); merke(`hp_3d_${name}_ansicht`, a); }, [name]);
  const vollbild = () => { if (document.fullscreenElement) document.exitFullscreen(); else rahmen.current?.requestFullscreen?.(); };
  const knopf = "bb-knopf";
  return (
    <div className="flex flex-col gap-2">
      {geht && <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 text-xs font-bold" role="group" aria-label="Ansicht">
          {([["3d", "🧊 3D"], ["schema", "📐 Schema"]] as const).map(([a, l]) => (
            <button key={a} type="button" aria-pressed={ansicht === a} onClick={() => waehle(a)} className={`rounded-md px-2.5 py-1 ${ansicht === a ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{l}</button>
          ))}
        </div>
        {zeigt3D && <p className="text-xs text-muted">Ziehen dreht die Ansicht, + und − holen sie heran, mit der Umschalttaste verschiebst du sie. Nach einem Klick ins Bild geht auch das Mausrad.</p>}
      </div>}
      {!zeigt3D ? (geht === null ? <div className="w-full rounded-2xl border border-line bg-surface" style={{ aspectRatio: format }} /> : schema) : (
        <div ref={rahmen} className="bb-rahmen rounded-2xl border border-line" style={{ aspectRatio: format }}>
          <div ref={box} className="absolute inset-0" />
          {!fertig && <div className="bb-laedt" role="status">3D-Ansicht wird vorbereitet …</div>}
          {fertig && <>
            {children}
            <div className="bb-knoepfe">
              <button type="button" className={knopf} onClick={() => szene.current?.naeher(.8)} aria-label="Näher heran" title="Näher heran (+)">+</button>
              <button type="button" className={knopf} onClick={() => szene.current?.naeher(1.25)} aria-label="Weiter weg" title="Weiter weg (−)">−</button>
              <button type="button" className={knopf} onClick={() => szene.current?.zurueck()} aria-label="Blick zurücksetzen" title="Blick zurücksetzen (Doppelklick)">⟲</button>
              <button type="button" className={knopf} onClick={vollbild} aria-label="Vollbild" title="Vollbild">⛶</button>
            </div>
            {untertitel && <p className="bb-untertitel" aria-live="polite">{untertitel}</p>}
          </>}
        </div>
      )}
      {zeigt3D && leiste}
    </div>
  );
}
