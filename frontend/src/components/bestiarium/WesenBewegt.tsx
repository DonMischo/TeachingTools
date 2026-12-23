"use client";
/**
 * Bewegte Pixelfigur eines Wesens: Bogen public/bestiarium/pixel/bewegt/<id>.png, Zeilen Ruhe, Gehen (nach rechts), Besonderes.
 * Maße je Wesen in lib/bestiarium/pixelbewegt.json (scripts/bestiarium/pixelstil/deploy_bewegt.py).
 * Ob ein Wesen gerade geht und wohin es schaut, schreibt die Welt als data-gang und data-seite an die Marke darum (`setzeGang`),
 * weil sich Marken je Bild bewegen, ohne dass React neu zeichnet.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import BEWEGT from "@/lib/bestiarium/pixelbewegt.json";

type Mass = [breite: number, hoehe: number, fuss: number, wegJeLauf: number];
const MASSE = BEWEGT as unknown as Record<string, Mass>;
/** Zeilen des Bogens: Bilder und Dauer je Bild. Die Dauer beim Gehen hängt am Wesen (`gangMs`). */
const RUHE = { zeile: 0, bilder: 12, ms: 200 }, GEHEN = { zeile: 1, bilder: 12 }, BESONDERES = { zeile: 2, bilder: 16, ms: 100 };
/** Die unbewegte Figur ist 128 Pixel groß und steht in Zeile 124; der Bogen hat denselben Maßstab */
const SEITE = 128, BODEN = 124;
/** Bogen-Pixel je Sekunde, die ein Wesen auf der Karte zurücklegt (ein Feld = 32 px in 1,5 s bei Größe 44) */
const TEMPO = 62;
/** Dauer je Bild beim Gehen: passend zum Weg, damit die Füße wenig rutschen, aber nie hektisch */
export const gangMs = (id: string) => Math.max(45, Math.min(90, (MASSE[id][3] / TEMPO) * 1000 / GEHEN.bilder));

const WENIGER = "(prefers-reduced-motion: reduce)";
const abfrage = () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(WENIGER) : null);
const abonnieren = (h: () => void) => { const q = abfrage(); q?.addEventListener?.("change", h); return () => q?.removeEventListener?.("change", h); };
/** Hat das Wesen einen Bogen, und darf er sich bewegen? */
export function useBewegt(id: string): boolean {
  const ruhig = useSyncExternalStore(abonnieren, () => !!abfrage()?.matches, () => false);
  return !ruhig && id in MASSE;
}

/** Marke eines Wesens: geht es, und schaut es nach links? (undefined = Blick lassen) */
export function setzeGang(el: HTMLElement, geht: boolean, links?: boolean) {
  if ((el.dataset.gang === "1") !== geht) { if (geht) el.dataset.gang = "1"; else delete el.dataset.gang; }
  if (links !== undefined && el.dataset.seite !== (links ? "l" : "r")) el.dataset.seite = links ? "l" : "r";
}

/** Verfolgt eine Figur, deren Lage je Bild feststeht (Begleiter): geht sie, und wohin auf dem Schirm? */
export function gangSpur() {
  let vx = NaN, vy = NaN, vt = 0, bis = 0;
  return (el: HTMLElement, x: number, y: number, rechtsJeFeld: (dx: number, dy: number) => number, jetzt = performance.now()) => {
    const dx = x - vx, dy = y - vy, dt = jetzt - vt;
    vx = x; vy = y; vt = jetzt;
    if (!(dt > 0) || Number.isNaN(dx)) return;
    if (Math.hypot(dx, dy) / dt > 0.0004) bis = jetzt + 150;   // schneller als 0,4 Felder je Sekunde; kurz nachlaufen lassen, damit es nicht flackert
    const r = rechtsJeFeld(dx, dy);
    setzeGang(el, jetzt < bis, Math.abs(r) / dt > 0.0004 ? r < 0 : undefined);
  };
}

// Ein gemeinsamer Takt für alle Figuren auf dem Schirm
const laufende = new Set<(jetzt: number) => void>();
let anfrage = 0;
const takt = (jetzt: number) => { laufende.forEach(f => f(jetzt)); anfrage = laufende.size ? requestAnimationFrame(takt) : 0; };
function anmelden(f: (jetzt: number) => void) {
  laufende.add(f);
  if (!anfrage) anfrage = requestAnimationFrame(takt);
  return () => { laufende.delete(f); };
}

/** `besonderes`: die besondere Bewegung einmal zeigen, danach ruhen. `ersatz` steht da, bis der Bogen geladen ist (oder wenn er fehlt). */
export function WesenBewegt({ id, groesse, spiegeln, besonderes, filter, ersatz }: {
  id: string; groesse: number; spiegeln: boolean; besonderes: boolean; filter?: string; ersatz: ReactNode;
}) {
  const [b, h, fuss] = MASSE[id];
  const ref = useRef<HTMLCanvasElement>(null);
  const [bogen, setBogen] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let an = true;
    const bild = new Image();
    bild.onload = () => { if (an) setBogen(bild); };
    bild.src = `/bestiarium/pixel/bewegt/${id}.png`;
    return () => { an = false; setBogen(null); };
  }, [id]);
  const blick = useRef(spiegeln);
  blick.current = spiegeln;
  useEffect(() => {
    const c = ref.current, x = c?.getContext("2d");
    if (!bogen || !c || !x) return;
    const marke = c.closest<HTMLElement>("[data-wesenmarke]");
    const versatz = besonderes ? 0 : [...id].reduce((n, z) => n + z.charCodeAt(0) * 37, 0);   // nicht alle atmen im selben Takt
    let start = -1, letzte = "";
    return anmelden(jetzt => {
      if (start < 0) start = jetzt;
      const t = Math.max(0, jetzt - start);
      const geht = marke?.dataset.gang === "1";
      const links = marke?.dataset.seite ? marke.dataset.seite === "l" : blick.current;
      const dauer = BESONDERES.bilder * BESONDERES.ms;
      let zeile: number, nr: number;
      if (geht) { zeile = GEHEN.zeile; nr = Math.floor((t + versatz) / gangMs(id)) % GEHEN.bilder; }
      else if (besonderes && t < dauer) { zeile = BESONDERES.zeile; nr = Math.floor(t / BESONDERES.ms); }
      else { zeile = RUHE.zeile; nr = Math.floor((t - (besonderes ? dauer : 0) + versatz) / RUHE.ms) % RUHE.bilder; }
      const jetzig = `${zeile}:${nr}:${links}`;
      if (jetzig === letzte) return;
      letzte = jetzig;
      x.setTransform(links ? -1 : 1, 0, 0, 1, links ? b : 0, 0);
      x.clearRect(0, 0, b, h);
      x.drawImage(bogen, nr * b, zeile * h, b, h, 0, 0, b, h);
    });
  }, [bogen, id, besonderes, b, h]);
  const s = groesse / SEITE;
  return (
    <span className="relative inline-block" style={{ width: groesse, height: groesse, filter }}>
      {!bogen && ersatz}
      {bogen && <canvas ref={ref} width={b} height={h} aria-hidden className="pointer-events-none absolute" data-bewegt={id}
        style={{ left: groesse / 2 - (b / 2) * s, top: BODEN * s - fuss * s, width: b * s, height: h * s, maxWidth: "none", imageRendering: groesse >= SEITE ? "pixelated" : "auto" }} />}
    </span>
  );
}
