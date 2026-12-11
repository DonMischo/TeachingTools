"use client";
/**
 * Begehbare Regionskarte von oben — die ruhige Kachel-Ansicht. Die Karte besteht aus zwei fertigen Bildern
 * (scripts/bestiarium/karte_malen.py): dem Boden und einer Ebene »oben« mit Kronen, Dächern und Nebel, die über
 * der Figur liegt. Das Raster sagt, wo man gehen kann; gelaufen wird frei (lauf.ts): Pfeile/WASD, Maustaste halten
 * oder klicken, Umschalt schleicht, Enter/E/Leertaste spricht an.
 * Scheue Wesen (Tarnung 8–9) zeigen sich erst als Funkeln und werden sichtbar, wenn man nah herankommt.
 */
import { useEffect, useRef, useState } from "react";
import { Sprite } from "@/components/challenge/pixel/Sprite";
import { Passend } from "@/components/challenge/pixel/Passend";
import { THEMES } from "@/lib/challenge/themes";
import { useLauf, type WeltProps } from "./lauf";
import { kachelSchluessel, kacheln } from "./umlandBild";
import { STREIF_MS } from "@/lib/bestiarium/weltbau";
import { figurBogen, REIHEN } from "./FigurWahl";

export type { WeltObjekt } from "./lauf";

const T = 32; // Feld auf der Bühne (16-px-Kachel × 2)
const VB = 21, VH = 13;
const klemme = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export default function Welt(props: WeltProps) {
  const { karte, objekte, pausiert } = props;
  const sp = THEMES.klassisch.spieler;
  const { pos, dir, geht, nah, ruhig, lage, begleiterLage, schleicht, schritt, ansprechen, zuObjekt, schleichen, maus } = useLauf(props);
  const ebene = useRef<HTMLDivElement>(null);
  const gefaehrte = useRef<HTMLDivElement>(null);
  const figur = useRef<HTMLDivElement>(null);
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

  // Figur und Ausschnitt folgen der Lage je Bild (ohne React neu zu zeichnen)
  useEffect(() => {
    let an = true, anfrage = 0;
    const bild = () => {
      if (!an) return;
      anfrage = requestAnimationFrame(bild);
      const L = lage.current;
      let kx = klemme(L.x - VB / 2, 0, Math.max(0, karte.breite - VB)), ky = klemme(L.y - VH / 2, 0, Math.max(0, karte.hoehe - VH));
      if (ruhig) { kx = Math.round(kx); ky = Math.round(ky); }   // weniger Bewegung: Der Ausschnitt rückt feldweise
      if (ebene.current) ebene.current.style.transform = `translate(${-kx * T}px, ${-ky * T}px)`;
      if (figur.current) {
        figur.current.style.transform = `translate(${(L.x - 0.5) * T}px, ${(L.y - 0.5) * T - (sh - T) + (sp.fuss ?? 0) * 2}px)`;
        figur.current.style.zIndex = String(Math.floor(L.y));
      }
      if (gefaehrte.current) {
        const B = begleiterLage.current;
        gefaehrte.current.style.transform = `translate(${B.x * T - 20}px, ${B.y * T - 34}px)`;
        gefaehrte.current.style.zIndex = String(Math.floor(B.y));
      }
    };
    bild();
    return () => { an = false; cancelAnimationFrame(anfrage); };
  }, [karte, ruhig, lage, begleiterLage, sh, sp.fuss]);

  /** Zeiger → Punkt der Karte in Feldern */
  const punkt = (e: React.PointerEvent<HTMLDivElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = r.width / (karte.breite * T); // Passend kann verkleinern
    return [(e.clientX - r.left) / f / T, (e.clientY - r.top) / f / T];
  };

  // Eigene Figur: ein Bogen mit acht Blickrichtungen (Reihen) zu je vier Laufbildern; sonst die Zelda-Figur mit vier Richtungen
  const eigene = props.figur ? figurBogen(props.figur) : null;
  const reihe = REIHEN.indexOf(dir);
  const lauf = eigene ? Array.from({ length: 4 }, (_, i) => ({ x: i * 16, y: reihe * 32, w: 16, h: 32 })) : (sp.laufen[dir as "links"] ?? sp.laufen.rechts);
  const sortiert = [...objekte].sort((a, b) => a.p[1] - b.p[1]);
  const zeichne = (o: (typeof objekte)[number]) => {
    const istNah = nah?.id === o.id;
    return (
      <button key={o.id} type="button" aria-label={o.label} title={o.label} onClick={() => zuObjekt(o)}
        data-nah={istNah || undefined}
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
        <div className="relative overflow-hidden rounded-xl border border-line select-none" style={{ width: VB * T, height: VH * T, background: karte.innen ? "#100c14" : "#3a7d2c", isolation: "isolate" }}
          role="application" aria-label="Karte">
          <div ref={ebene} className="absolute left-0 top-0">
            <div onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); maus.runter(punkt(e)); }} onPointerMove={e => maus.bewegt(punkt(e))}
              onPointerUp={e => maus.hoch(punkt(e))} onPointerCancel={() => maus.weg()}
              style={{ position: "relative", width: karte.breite * T, height: karte.hoehe * T, backgroundImage: umland ? undefined : `url(${karte.bild})`, backgroundSize: "100% 100%", imageRendering: "pixelated", cursor: "pointer", touchAction: "none" }}>
              {umland && <canvas ref={untenRef} className="absolute left-0 top-0 pointer-events-none" style={{ width: karte.breite * T, height: karte.hoehe * T, imageRendering: "pixelated" }} />}
            </div>
            {sortiert.filter(o => !o.ueber).map(zeichne)}
            <div ref={figur} className="absolute pointer-events-none" aria-label="Spielfigur" role="img" data-feld={`${pos[0]},${pos[1]}`}
              style={{ left: 0, top: 0, opacity: schleicht ? 0.72 : 1 }}>
              <Sprite src={eigene ?? sp.src} frame={lauf[0]} scale={2} animation={geht ? { frames: lauf, fps: schleicht ? 4 : 8 } : undefined} />
            </div>
            {props.begleiter && <div ref={gefaehrte} className="absolute left-0 top-0 pointer-events-none" aria-label="Begleiter" role="img">{props.begleiter.bild}</div>}
            {/* Kronen, Dächer und Nebel liegen über Figur und Wesen: wer dahinter steht, ist verdeckt */}
            <div className="absolute left-0 top-0 pointer-events-none" aria-hidden
              style={{ width: karte.breite * T, height: karte.hoehe * T, zIndex: karte.hoehe + 1, backgroundImage: umland ? undefined : `url(${karte.bild.replace(/\.png$/, "_oben.png")})`, backgroundSize: "100% 100%", imageRendering: "pixelated" }}>
              {umland && <canvas ref={obenRef} className="absolute left-0 top-0" style={{ width: karte.breite * T, height: karte.hoehe * T, imageRendering: "pixelated" }} />}
            </div>
            {/* Über den Pfeilern: der Nexus des Teleportsteins */}
            {sortiert.filter(o => o.ueber).map(zeichne)}
            {umland && !gemalt && <div className="absolute left-0 top-0 flex items-center justify-center text-sm" style={{ width: VB * T, height: VH * T, color: "#f4ecd8", zIndex: karte.hoehe + 2 }} role="status">Die Landschaft wird gemalt …</div>}
          </div>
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
