"use client";
/**
 * Realansicht zum Drehen: lädt die 3D-Bühne erst, wenn sie zu sehen ist, und legt echte Knöpfe über das Bild
 * (Platz des schwebenden Teils, freie Anschlüsse). So geht das Bauen auch mit Tastatur, Finger und Vorlesehilfe.
 * Ohne WebGL 2, nach einem Absturz der Grafik oder auf Wunsch steht hier die Zeichnung.
 *
 * Prüfen: `?guete=0|1|2` legt die Güte fest, `?takt` hält die Uhr an; dann rückt `window.hp3d.takt(n, dt)` n Bilder vor.
 */
import { useEffect, useRef, useState } from "react";
import { kann3D, startGuete } from "@/components/blockbild/Buehne3D";
import { belegt, teil, teilDrin } from "@/lib/pcbau/logik";
import { RAUM } from "@/lib/pcbau/raum";
import { Realansicht, type AnsichtProps } from "./Ansichten";
import type { PcSzene, Stand } from "./drei/szene";
import type { Guete } from "./drei/kit";
import "./drei/ansicht3d.css";

/** Nach so vielen Sekunden außer Sicht gibt die Bühne die Grafikkarte wieder frei */
const RUHE = 20;
const ZEICHNUNG = "hp_3d_pcbau_zeichnung";
const lies = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const merke = (k: string, w: string) => { try { sessionStorage.setItem(k, w); } catch { /* privates Fenster */ } };

export function Ansicht3D(p: AnsichtProps & { /** Teil bleibt schweben, während die Entscheidung offen ist */ schwebend?: string | null }) {
  const { g, bau, an = false, auswahl, markiert, schwebend, onTeil, onZiel, onPort } = p, raum = RAUM[g.id];
  const [geht, setGeht] = useState<boolean | null>(null), [zeichnung, setZeichnung] = useState(false), [nah, setNah] = useState(false), [fertig, setFertig] = useState(false), [guete, setGuete] = useState<Guete>(1), [lage, setLage] = useState<boolean | null>(null);
  const rahmen = useRef<HTMLDivElement>(null), platz = useRef<HTMLDivElement>(null), szene = useRef<PcSzene | null>(null), rufe = useRef({ onTeil, onZiel }), vorher = useRef<HTMLElement | null>(null);
  const teilWahl = schwebend ?? (auswahl?.art === "teil" && !teilDrin(g, bau, auswahl.id) ? auswahl.id : null), kabelWahl = auswahl?.art === "kabel" ? auswahl.id : null, steht = lage ?? an;
  const stand: Stand = { bau, an, steht, schwebt: teilWahl, kabel: kabelWahl, markiert: markiert ?? null }, standRef = useRef(stand);
  useEffect(() => { rufe.current = { onTeil, onZiel }; standRef.current = stand; });
  useEffect(() => { const k = !!raum && kann3D(); setGeht(k); if (k) setGuete(startGuete("pcbau")); setZeichnung(lies(ZEICHNUNG) === "1"); }, [raum]);
  // Ein- und Ausschalten bestimmt die Lage wieder selbst: laufend steht der PC, zum Bauen liegt er
  useEffect(() => { setLage(null); }, [an]);
  const zeigt = geht === true && !zeichnung;

  useEffect(() => {
    const el = rahmen.current; if (!el || !zeigt) return; if (new URLSearchParams(location.search).has("takt")) { setNah(true); return; }
    let uhr: ReturnType<typeof setTimeout> | undefined; const io = new IntersectionObserver(([e]) => { clearTimeout(uhr); if (e.isIntersecting) setNah(true); else uhr = setTimeout(() => setNah(false), RUHE * 1000); }, { rootMargin: "80px" });
    io.observe(el); return () => { io.disconnect(); clearTimeout(uhr); };
  }, [zeigt]);

  const marken = useRef(new Map<string, HTMLElement>());
  useEffect(() => {
    const halter = platz.current; if (!nah || !zeigt || !halter || !raum) return; let ende = false, s: PcSzene | null = null; const vonHand = new URLSearchParams(location.search).has("takt"); setFertig(false);
    (async () => {
      try {
        const { PcSzene } = await import("./drei/szene"); if (ende) return;
        s = new PcSzene(halter, g, raum, { guete, vonHand, onTeil: id => rufe.current.onTeil?.(id), onZiel: id => rufe.current.onZiel?.(id), onLangsam: () => { const n = Math.max(0, guete - 1) as Guete; merke("hp_3d_pcbau", String(n)); setGuete(n); }, onVerloren: () => setGeht(false) });
        await s.vorbereiten(); if (ende) return; for (const [k, el] of marken.current) s.marken.set(k, el); szene.current = s; s.stelle(standRef.current); setFertig(true);
        if (vonHand) { const z = s; (window as unknown as { hp3d: unknown }).hp3d = { szene: z, takt: (n = 1, dt = .033) => { for (let i = 0; i < n; i++) z.schritt(dt); } }; }
      } catch (e) { console.error("3D-Ansicht:", e); if (!ende) setGeht(false); }
    })();
    return () => { ende = true; szene.current = null; s?.entsorge(); };
  }, [nah, zeigt, guete, g, raum]);

  useEffect(() => { szene.current?.stelle(standRef.current); }, [bau, an, steht, teilWahl, kabelWahl, markiert]);

  // Auf kleinen Bildschirmen liegt die Teilekiste unter dem Bild: nach der Wahl zum Platz zurück. Wer mit der Tastatur wählt, landet auf dem Ziel.
  useEffect(() => {
    if (!zeigt || !fertig) return; const aktiv = document.activeElement as HTMLElement | null;
    if (auswahl) {
      rahmen.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (aktiv?.matches("button:focus-visible")) { vorher.current = aktiv; rahmen.current?.querySelector<HTMLElement>(".pcb-ziel, .pcb-port")?.focus({ preventScroll: true }); }
    } else if (vorher.current) { if (!aktiv || aktiv === document.body) vorher.current.focus({ preventScroll: true }); vorher.current = null; }
  }, [auswahl, zeigt, fertig]);
  // Nach dem ersten Ende verschwindet der gedrückte Knopf: weiter zum nächsten freien Anschluss
  useEffect(() => { if (kabelWahl && vorher.current && document.activeElement === document.body) rahmen.current?.querySelector<HTMLElement>(".pcb-port")?.focus({ preventScroll: true }); }, [bau, kabelWahl]);

  const schalter = (z: boolean) => { setZeichnung(z); merke(ZEICHNUNG, z ? "1" : "0"); };
  if (!zeigt) return (
    <div className="relative">
      <Realansicht {...p} />
      {geht && <div className="pcb-leiste"><button type="button" className="pcb-knopf" onClick={() => schalter(false)}>🧊 3D</button></div>}
    </div>
  );

  const besetzt = belegt(bau), nummern = new Map<string, number>();
  const marke = (id: string) => (el: HTMLElement | null) => { if (el) { marken.current.set(id, el); szene.current?.marken.set(id, el); } else { marken.current.delete(id); szene.current?.marken.delete(id); } szene.current?.wecke(); };
  const vollbild = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void rahmen.current?.requestFullscreen?.(); };
  return (
    <div ref={rahmen} className="pcb-buehne">
      <div ref={platz} className="absolute inset-0" />
      {!fertig && <div className="pcb-laedt" role="status">Werkbank wird aufgebaut …</div>}
      {fertig && <>
        <div className="pcb-marken">
          {teilWahl && !schwebend && <div key="ziel" ref={marke("ziel")} className="pcb-marke"><button type="button" className="pcb-ziel" aria-label={`${teil(g, teilWahl)!.name} hier einsetzen`} onClick={() => onZiel?.(teilWahl)}>⬇ Hier einsetzen</button></div>}
          {kabelWahl && g.teile.filter(t => teilDrin(g, bau, t.id)).flatMap(t => (t.ports ?? []).map(q => {
            const hier = besetzt.get(q.id), n = (nummern.get(t.id) ?? 0) + 1; nummern.set(t.id, n);
            return <div key={q.id} ref={marke(q.id)} className="pcb-marke" data-frei={hier ? undefined : "1"}>
              {hier ? <span className="pcb-belegt" data-eigen={hier === kabelWahl || undefined} /> : <button type="button" className="pcb-port" aria-label={`Anschluss ${n}: ${t.name}`} onClick={() => onPort?.(q.id)}><i /></button>}
            </div>;
          }))}
        </div>
        <div className="pcb-leiste">
          <button type="button" className="pcb-knopf" onClick={() => szene.current?.naeher(.8)} aria-label="Näher heran" title="Näher heran (+)">+</button>
          <button type="button" className="pcb-knopf" onClick={() => szene.current?.naeher(1.25)} aria-label="Weiter weg" title="Weiter weg (−)">−</button>
          <button type="button" className="pcb-knopf" onClick={() => szene.current?.zurueck()} aria-label="Blick zurücksetzen" title="Blick zurücksetzen (Doppelklick)">⟲</button>
          <button type="button" className="pcb-knopf" onClick={() => setLage(!steht)} aria-label={steht ? "PC hinlegen" : "PC aufstellen"} title={steht ? "Hinlegen" : "Aufstellen"}>{steht ? "⤵" : "⤴"}</button>
          <button type="button" className="pcb-knopf" onClick={vollbild} aria-label="Vollbild" title="Vollbild">⛶</button>
          <button type="button" className="pcb-knopf" onClick={() => schalter(true)} aria-label="Zeichnung statt 3D" title="Zeichnung statt 3D (für langsame Rechner)">2D</button>
        </div>
        <p className="pcb-hinweis">Ziehen dreht, Mausrad (nach einem Klick ins Bild) oder zwei Finger vergrößern.</p>
      </>}
    </div>
  );
}
