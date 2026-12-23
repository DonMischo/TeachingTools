"use client";
/**
 * Begehbare Regionskarte von oben — die ruhige Kachel-Ansicht. Die Karte besteht aus zwei fertigen Bildern
 * (scripts/bestiarium/karte_malen.py): dem Boden und einer Ebene »oben« mit Kronen, Dächern und Nebel, die über
 * der Figur liegt. Das Raster sagt, wo man gehen kann; gelaufen wird frei (lauf.ts): Pfeile/WASD, Maustaste halten
 * oder klicken, Umschalt schleicht, Enter/E/Leertaste spricht an.
 * Scheue Wesen (Tarnung 8–9) zeigen sich erst als Funkeln und werden sichtbar, wenn man nah herankommt.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Sprite } from "@/components/challenge/pixel/Sprite";
import { Passend } from "@/components/challenge/pixel/Passend";
import { THEMES } from "@/lib/challenge/themes";
import { useLauf, type WeltProps } from "./lauf";
import type { Detail } from "./drei/leicht";
import { kachelSchluessel, kacheln } from "./umlandBild";
import { STREIF_MS } from "@/lib/bestiarium/weltbau";
import { gangSpur, setzeGang } from "./WesenBewegt";
import { figurBogen, REIHEN } from "./FigurWahl";
import { Ausstattung } from "./Ausstattung";
import { FACKEL_REICHWEITE, istFinster, LEUCHTEND } from "@/lib/bestiarium/licht";
import { regionVon } from "@/lib/bestiarium/welt";
import { useFigurBogen } from "./figurBogen";

export type { WeltObjekt } from "./lauf";

const T = 32; // Feld auf der Bühne (16-px-Kachel × 2)
const VB = 21, VH = 13;
const klemme = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Maske für die Dunkelheit: Um die Figur (Fackel) ist es hell; --px, --py und --pr (im Ausschnitt, nicht auf der Karte) setzt der Bildschritt */
const FACKEL_MASKE = "radial-gradient(circle at var(--px, -999px) var(--py, -999px), transparent 0, transparent calc(var(--pr, 0px) * .3), rgba(0,0,0,.6) calc(var(--pr, 0px) * .72), #000 var(--pr, 0px))";

/** `detail` 0 = sparsam (Schulrechner, Tablets): schlichtere Nacht, Fackel ohne Flackern und Schein, nur etwa 15-mal je Sekunde nachgeführt */
export default function Welt(props: WeltProps & { detail?: Detail }) {
  const { karte, objekte, pausiert } = props;
  const fein = props.detail !== 0;
  const sp = THEMES.klassisch.spieler;
  const { pos, dir, geht, nah, ruhig, lage, begleiterLage, schleicht, schritt, ansprechen, zuObjekt, schleichen, maus } = useLauf(props);
  const ebene = useRef<HTMLDivElement>(null);
  const gefaehrte = useRef<HTMLDivElement>(null);
  const figur = useRef<HTMLDivElement>(null);
  // Wesen, die gerade ein Feld weiterrücken, gehen dabei (Dauer wie der Übergang unten); wer steht, schaut wie bisher zur Spielfigur
  const wesenLagen = useRef(new Map<string, [number, number]>());
  const wesenUhren = useRef(new Map<string, number>());
  useEffect(() => {
    const lagen = wesenLagen.current, uhren = wesenUhren.current;
    const neu = new Map<string, [number, number]>();
    for (const o of objekte) {
      if (!o.id.startsWith("w:")) continue;
      const alt = lagen.get(o.id);
      neu.set(o.id, [o.p[0], o.p[1]]);
      if (!alt || (alt[0] === o.p[0] && alt[1] === o.p[1])) continue;
      const el = ebene.current?.querySelector<HTMLElement>(`[data-wesenmarke="${o.id}"]`);
      if (!el) continue;
      const dx = o.p[0] - alt[0];
      setzeGang(el, true, dx ? dx < 0 : undefined);
      window.clearTimeout(uhren.get(o.id));
      uhren.set(o.id, window.setTimeout(() => { setzeGang(el, false); delete el.dataset.seite; }, STREIF_MS));
    }
    wesenLagen.current = neu;
  }, [objekte]);
  useEffect(() => { const uhren = wesenUhren.current; return () => uhren.forEach(u => window.clearTimeout(u)); }, []);
  const begleiterGang = useRef(gangSpur());
  const sh = sp.frameH * 2;
  // Karten mit Umland malt der Browser selbst (die Landschaft hängt an der Saat); sonst liegen fertige Bilder bereit
  const untenRef = useRef<HTMLCanvasElement>(null), obenRef = useRef<HTMLCanvasElement>(null);
  const [gemalt, setGemalt] = useState(false);
  const umland = !!karte.kern;
  // Der Schlüssel ändert sich nur mit dem Gebiet: Ein neues Karten-Objekt mit demselben Inhalt malt nicht noch einmal
  const bildKey = karte.kern ? kachelSchluessel(karte, props.ort ?? karte.region ?? "village", props.saat ?? "") : "";
  const karteRef = useRef(karte);
  karteRef.current = karte;
  useEffect(() => {
    if (!bildKey) return;
    let an = true;
    setGemalt(false);
    kacheln(karteRef.current, props.ort ?? karteRef.current.region ?? "village", props.saat ?? "").then(({ unten, oben }) => {
      if (!an) return;
      for (const [ref, bild] of [[untenRef, unten], [obenRef, oben]] as const) {
        const c = ref.current;
        if (!c) continue;
        c.width = bild.width; c.height = bild.height;
        c.getContext("2d")!.drawImage(bild, 0, 0);
      }
      setGemalt(true);
    }).catch(() => { if (an) setGemalt(true); });
    return () => { an = false; };
  }, [bildKey]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ── Nacht (nur draußen): Eine Dunkelheitsebene in kühlem Blau liegt über der Karte, Lichter stoßen Löcher hinein (Laternen, Fenster der
  // Häuser, Teleportstein, Lagerfeuer), dazu ein warmer Schein. Die Ebene wird klein gezeichnet (8 px je Feld) und weich hochskaliert.
  // Finstere Gebiete (Höhlen): immer volle Nacht, und die Dunkelheit ist fast schwarz: Ohne Fackel sieht man nichts
  const finster = !karte.innen && istFinster(karte.region ?? (props.ort ? regionVon(props.ort) : undefined));
  const nachtStufe = finster ? 1 : Math.round(Math.max(0, Math.min(1, props.nacht ?? 0)) * 20) / 20;   // in Schritten von 5 %, damit nicht jede Sekunde neu gemalt wird
  const lichter = useMemo(() => {
    if (karte.innen) return [] as { x: number; y: number; r: number; farbe: [number, number, number]; flackern?: boolean; st?: number }[];
    const l: { x: number; y: number; r: number; farbe: [number, number, number]; flackern?: boolean; st?: number }[] = [];
    for (const o of karte.objekte as { art: string; x: number; y: number }[]) if (o.art === "laterne") l.push({ x: o.x + 0.5, y: o.y - 0.1, r: 3.0, farbe: [255, 184, 96], flackern: true });
    for (const tu of karte.tueren ?? []) if (!tu.treppe) l.push({ x: tu.p[0] + 0.5, y: tu.p[1] - 0.2, r: 1.5, farbe: [255, 196, 120], st: 0.7 });   // beleuchtete Haustüren und Fenster
    if (karte.stein) l.push({ x: karte.stein[0] + 0.5, y: karte.stein[1] - 0.2, r: 3.6, farbe: [110, 190, 255] });
    if (props.lager) l.push({ x: props.lager[0] + 0.5, y: props.lager[1] + 0.3, r: 4.0, farbe: [255, 150, 70], flackern: true });
    return l;
  }, [karte, props.lager]);
  // Leuchtende Wesen (Irrlicht, Feen, Naturgeister …) erhellen ihre Umgebung, solange sie auf der Karte stehen
  const wesenLichter = useMemo(() => objekte.filter(o => o.id.startsWith("w:") && LEUCHTEND[o.id.slice(2)]).map(o => {
    const w = LEUCHTEND[o.id.slice(2)];
    return { x: o.p[0] + 0.5, y: o.p[1] + 0.2, r: w.reichweite, farbe: w.farbe, flackern: true };
  }), [objekte]);
  const dunkelRef = useRef<HTMLCanvasElement>(null), scheinRef = useRef<HTMLCanvasElement>(null), buehne = useRef<HTMLDivElement>(null);
  const nachtAn = nachtStufe > 0 && !karte.innen;
  const fackelR = useRef(props.fackel);
  fackelR.current = props.fackel;
  useEffect(() => {
    const d = dunkelRef.current, s = scheinRef.current;
    if (!d || !s) return;
    const G = 8, w = karte.breite * G, h = karte.hoehe * G;
    // Bei Tag liegen keine Leinwände im Speicher (und nichts, was der Browser jedes Bild mitzeichnen müsste)
    if (!nachtAn) { d.width = d.height = s.width = s.height = 0; return; }
    d.width = w; d.height = h;
    if (fein) { s.width = w; s.height = h; } else s.width = s.height = 0;
    const x = d.getContext("2d")!;
    x.fillStyle = finster ? "rgba(2,2,6,0.985)" : `rgba(6,10,26,${(0.66 * nachtStufe).toFixed(3)})`;   // tiefes Nachtblau über allem (in Höhlen fast schwarz); gewöhnlich überblendet, ohne mix-blend-mode und ohne filter
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = "destination-out";   // Lichter schneiden die Dunkelheit weich auf
    const y = s.getContext("2d")!;
    for (const li of [...lichter, ...wesenLichter]) {
      const cx = li.x * G, cy = li.y * G, r = li.r * G;
      const loch = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      const st = (li as { st?: number }).st ?? 1;   // Stärke des Lichtlochs (Haustüren schwächer)
      loch.addColorStop(0, `rgba(0,0,0,${(0.92 * st * nachtStufe).toFixed(3)})`); loch.addColorStop(0.35, `rgba(0,0,0,${(0.62 * st * nachtStufe).toFixed(3)})`); loch.addColorStop(0.7, `rgba(0,0,0,${(0.16 * st * nachtStufe).toFixed(3)})`); loch.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = loch; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      if (!fein) continue;   // sparsam: nur die Lichtlöcher, kein warmer Schein
      const f = li.farbe, schein = y.createRadialGradient(cx, cy, 0, cx, cy, r);
      schein.addColorStop(0, `rgba(${f[0]},${f[1]},${f[2]},${(0.4 * nachtStufe).toFixed(3)})`); schein.addColorStop(0.6, `rgba(${f[0]},${f[1]},${f[2]},${(0.12 * nachtStufe).toFixed(3)})`); schein.addColorStop(1, `rgba(${f[0]},${f[1]},${f[2]},0)`);
      y.fillStyle = schein; y.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    }
  }, [nachtStufe, nachtAn, fein, finster, lichter, wesenLichter, karte.breite, karte.hoehe, karte.innen]);

  // Figur und Ausschnitt folgen der Lage je Bild (ohne React neu zu zeichnen)
  useEffect(() => {
    let an = true, anfrage = 0, letzte = "", letzteFackel = 0;
    const bild = () => {
      if (!an) return;
      anfrage = requestAnimationFrame(bild);
      const L = lage.current;
      let kx = klemme(L.x - VB / 2, 0, Math.max(0, karte.breite - VB)), ky = klemme(L.y - VH / 2, 0, Math.max(0, karte.hoehe - VH));
      if (ruhig) { kx = Math.round(kx); ky = Math.round(ky); }   // weniger Bewegung: Der Ausschnitt rückt feldweise
      // Nur schreiben, wenn sich etwas ändert: Steht die Figur still, bleibt der Browser ruhig
      const tf = `translate(${-kx * T}px, ${-ky * T}px)`;
      if (tf !== letzte) {
        letzte = tf;
        if (ebene.current) ebene.current.style.transform = tf;
        if (dunkelRef.current) dunkelRef.current.style.transform = tf;   // die Dunkelheit liegt über dem Ausschnitt, damit die Fackelmaske klein bleibt
      }
      // Fackel: Lichtkreis um die Figur, im Ausschnitt gemessen. Fein: jedes Bild und mit leichtem Flackern; sparsam: ruhig und nur etwa 15-mal je Sekunde
      if (fackelR.current && buehne.current) {
        const jetzt = performance.now();
        if (fein || jetzt - letzteFackel > 66) {
          letzteFackel = jetzt;
          const t = jetzt / 1000, r = FACKEL_REICHWEITE * T * (fein ? 1 + 0.035 * Math.sin(t * 9) + 0.02 * Math.sin(t * 17) : 1);
          buehne.current.style.setProperty("--px", `${(L.x - kx) * T}px`);
          buehne.current.style.setProperty("--py", `${(L.y - 0.35 - ky) * T}px`);
          buehne.current.style.setProperty("--pr", `${r}px`);
        }
      }
      if (figur.current) {
        figur.current.style.transform = `translate(${(L.x - 0.5) * T}px, ${(L.y - 0.5) * T - (sh - T) + (sp.fuss ?? 0) * 2}px)`;
        figur.current.style.zIndex = String(Math.floor(L.y));
      }
      if (gefaehrte.current) {
        const B = begleiterLage.current;
        gefaehrte.current.style.transform = `translate(${B.x * T - 20}px, ${B.y * T - 34}px)`;
        gefaehrte.current.style.zIndex = String(Math.floor(B.y));
        begleiterGang.current(gefaehrte.current, B.x, B.y, dx => dx);
      }
    };
    bild();
    return () => { an = false; cancelAnimationFrame(anfrage); };
  }, [karte, ruhig, lage, begleiterLage, sh, sp.fuss, fein]);

  /** Zeiger → Punkt der Karte in Feldern */
  const punkt = (e: React.PointerEvent<HTMLDivElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = r.width / (karte.breite * T); // Passend kann verkleinern
    return [(e.clientX - r.left) / f / T, (e.clientY - r.top) / f / T];
  };

  // Eigene Figur: ein Bogen mit acht Blickrichtungen (Reihen) zu je vier Laufbildern; sonst die Zelda-Figur mit vier Richtungen
  const gebaut = useFigurBogen(props.figur ?? "");
  const eigene = props.figur ? gebaut ?? figurBogen("wanderer") : null;
  const reihe = REIHEN.indexOf(dir);
  const lauf = eigene ? Array.from({ length: 4 }, (_, i) => ({ x: i * 16, y: reihe * 32, w: 16, h: 32 })) : (sp.laufen[dir as "links"] ?? sp.laufen.rechts);
  const sortiert = [...objekte].sort((a, b) => a.p[1] - b.p[1]);
  const zeichne = (o: (typeof objekte)[number]) => {
    const istNah = nah?.id === o.id;
    return (
      <button key={o.id} type="button" aria-label={o.label} title={o.label} onClick={() => zuObjekt(o)}
        data-nah={istNah || undefined} data-wesenmarke={o.id.startsWith("w:") ? o.id : undefined}
        className="absolute flex items-end justify-center focus-visible:outline-2 focus-visible:outline-accent"
        style={{ left: o.p[0] * T - T / 2, top: o.p[1] * T - T, width: 2 * T, height: 2 * T, zIndex: o.ueber ? karte.hoehe + 3 : o.p[1], transition: `left ${STREIF_MS}ms linear, top ${STREIF_MS}ms linear` }}>
        {o.render(istNah)}
        {istNah && <span className="absolute -top-4 left-1/2 -translate-x-1/2 rounded bg-surface/90 px-1.5 text-[11px] font-semibold text-fg shadow whitespace-nowrap">{o.label} · E</span>}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <Passend breite={VB * T} hoehe={VH * T}>
        <div ref={buehne} className="relative overflow-hidden rounded-xl border border-line select-none" style={{ width: VB * T, height: VH * T, background: karte.innen ? "#100c14" : "#3a7d2c", isolation: "isolate" }}
          role="application" aria-label="Karte" onContextMenu={e => e.preventDefault()}>
          <div ref={ebene} className="absolute left-0 top-0" style={{ willChange: "transform" }}>
            <div onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); maus.runter(punkt(e)); }} onPointerMove={e => maus.bewegt(punkt(e))}
              onPointerUp={e => maus.hoch(punkt(e))} onPointerCancel={() => maus.weg()}
              style={{ position: "relative", width: karte.breite * T, height: karte.hoehe * T, backgroundImage: umland ? undefined : `url(${karte.bild})`, backgroundSize: "100% 100%", imageRendering: "pixelated", cursor: "pointer", touchAction: "none" }}>
              {umland && <canvas ref={untenRef} className="absolute left-0 top-0 pointer-events-none" style={{ width: karte.breite * T, height: karte.hoehe * T, imageRendering: "pixelated" }} />}
            </div>
            {sortiert.filter(o => !o.ueber).map(zeichne)}
            <div ref={figur} className="absolute pointer-events-none" aria-label="Spielfigur" role="img" data-feld={`${pos[0]},${pos[1]}`}
              style={{ left: 0, top: 0, opacity: schleicht ? 0.72 : 1 }}>
              <Sprite src={eigene ?? sp.src} frame={lauf[0]} scale={2} animation={geht ? { frames: lauf, fps: schleicht ? 4 : 8 } : undefined} />
              <Ausstattung ids={props.traegt} />
            </div>
            {props.begleiter && <div ref={gefaehrte} data-wesenmarke="" className="absolute left-0 top-0 pointer-events-none" aria-label="Begleiter" role="img">{props.begleiter.bild}</div>}
            {/* Kronen, Dächer und Nebel liegen über Figur und Wesen: wer dahinter steht, ist verdeckt */}
            <div className="absolute left-0 top-0 pointer-events-none" aria-hidden
              style={{ width: karte.breite * T, height: karte.hoehe * T, zIndex: karte.hoehe + 1, backgroundImage: umland ? undefined : `url(${karte.bild.replace(/\.png$/, "_oben.png")})`, backgroundSize: "100% 100%", imageRendering: "pixelated" }}>
              {umland && <canvas ref={obenRef} className="absolute left-0 top-0" style={{ width: karte.breite * T, height: karte.hoehe * T, imageRendering: "pixelated" }} />}
            </div>
            {/* Nacht: der warme Schein der Lichter (gewöhnlich überblendet; die Dunkelheit selbst liegt unten über dem Ausschnitt) */}
            <canvas ref={scheinRef} hidden={!(nachtAn && fein)} className="absolute left-0 top-0 pointer-events-none" aria-hidden
              style={{ width: karte.breite * T, height: karte.hoehe * T, zIndex: karte.hoehe + 5 }} />
            {/* Über den Pfeilern: der Nexus des Teleportsteins */}
            {sortiert.filter(o => o.ueber).map(zeichne)}
            {umland && !gemalt && <div className="absolute left-0 top-0 flex items-center justify-center text-sm" style={{ width: VB * T, height: VH * T, color: "#f4ecd8", zIndex: karte.hoehe + 2 }} role="status">Die Landschaft wird gemalt …</div>}
          </div>
          {/* Nacht: Dunkelheit mit Lichtlöchern. Sie liegt über dem Ausschnitt (nicht in der Karte), damit die Fackelmaske nur Ausschnittgröße hat */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden hidden={!nachtAn}
            style={props.fackel ? { WebkitMaskImage: FACKEL_MASKE, maskImage: FACKEL_MASKE } : undefined}>
            <canvas ref={dunkelRef} className="absolute left-0 top-0" style={{ width: karte.breite * T, height: karte.hoehe * T }} />
          </div>
          {fein && props.fackel && nachtAn && (
            <div className="absolute inset-0 pointer-events-none" aria-hidden
              style={{ opacity: nachtStufe, background: "radial-gradient(circle at var(--px) var(--py), rgba(255,172,84,.4) 0, rgba(255,150,60,.16) calc(var(--pr) * .5), rgba(255,140,50,0) var(--pr))" }} />
          )}
        </div>
      </Passend>
      <Leiste pausiert={pausiert} nahLabel={nah?.label} schleicht={schleicht} schritt={schritt} ansprechen={ansprechen} schleichen={schleichen} />
    </div>
  );
}

/** Knöpfe unter der Karte: Schritte, Ansprechen, Schleichen (für Tablets ohne Tastatur) */
export function Leiste({ pausiert, nahLabel, schleicht, schritt, ansprechen, schleichen }: {
  pausiert: boolean; nahLabel?: string; schleicht: boolean;
  schritt(r: readonly [number, number]): void; ansprechen(): void; schleichen(an: boolean): void;
}) {
  const dauer = useRef(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {([["Nach links", "←", [-1, 0]], ["Nach oben", "↑", [0, -1]], ["Nach unten", "↓", [0, 1]], ["Nach rechts", "→", [1, 0]]] as const).map(([l, z, r]) => (
        <button key={l} className="btn-secondary w-10" aria-label={l} disabled={pausiert} onClick={() => schritt(r)}>{z}</button>
      ))}
      <button className="btn-secondary" disabled={!nahLabel} onClick={() => ansprechen()}>
        💬 {nahLabel ?? "…"} <span className="text-muted text-xs">(E / Enter)</span>
      </button>
      <button className="btn-secondary" aria-pressed={schleicht} title="Schleichen: langsamer, scheue Wesen bemerken dich später (Umschalt halten)"
        onClick={() => { dauer.current = !dauer.current; schleichen(dauer.current); }}>
        🤫 <span className="text-muted text-xs">(Umschalt)</span>
      </button>
    </div>
  );
}
