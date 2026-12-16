"use client";
/**
 * Laufen auf der Karte, unabhängig von der Darstellung (Kachelbild oder 3D) — frei wie in Diablo:
 *   Pfeile/WASD laufen in acht Richtungen, Umschalt schleicht (langsamer, scheue Wesen bemerken einen später)
 *   Maustaste halten: Die Figur läuft dem Zeiger nach. Kurzer Klick: Sie sucht den Weg dorthin selbst.
 *   Klick auf ein Wesen, eine Person, eine Tür: hinlaufen und ansprechen bzw. hindurchgehen
 *   Enter/E/Leertaste spricht an, was in Reichweite steht
 *   Wer gegen ein Wesen oder eine Person drückt, die im Weg steht, bittet sie beiseite (`onSchieben`): Sie rückt ein Feld zur Seite.
 *
 * Die Figur ist ein Kreis, der an versperrten Feldern entlanggleitet statt hängen zu bleiben; steht sie doch
 * einmal auf einem versperrten Feld (ein Wesen ist dort erschienen), rückt sie auf das nächste freie.
 * Gegenstände, Türen und Wege zum Kartenrand lösen aus, wenn man auf ihr Feld tritt (`onAufheben`).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Avatar } from "@/components/gebaeude/avatar";
import { wenigerBewegung } from "@/lib/bausteine/bewegung";
import { begehbar, weg, type Punkt, type RegionKarte } from "@/lib/bestiarium/welt";
import { ZELLE } from "@/lib/gebaeude/frei";
import type { Versteck3D } from "@/lib/bestiarium/mimik";
import { GEHEN, RUECKWAERTS } from "@/components/gebaeude/frei/tempo";

/** Felder je Sekunde: so schnell wie die Figur im TaskCrawler geht (ein Feld ist 1,4 m) */
export const TEMPO = GEHEN / ZELLE, SCHLEICHTEMPO = 1.9;
const RADIUS = 0.27;
/** So nah muss man an Wesen und Leuten sein, um sie anzusprechen (Feldmitte zu Figur) */
export const REICHWEITE = 1.55;

export type WeltObjekt = {
  id: string;
  p: Punkt;
  /** wesen/person blockieren das Feld (ansprechen mit Enter oder Klick); ding löst beim Betreten aus */
  art: "wesen" | "person" | "ding";
  label: string;
  /** Tür oder Weg zum Kartenrand: Ein angeklickter Weg führt nicht darüber, außer das Feld ist selbst das Ziel */
  durchgang?: boolean;
  /** Liegt über den Pfeilern und Kronen (eigene oberste Schicht), etwa der Nexus des Teleportsteins */
  ueber?: boolean;
  /** Lässt sich beiseiteschieben bzw. bitten, Platz zu machen (Wesen und Leute, die umherstreifen) */
  schiebbar?: boolean;
  /** In der 3D-Ansicht steht hier eine Figur in der Szene statt eines Bildes darüber */
  figur3d?: "lexi" | Versteck3D | Avatar;
  /** In der 3D-Ansicht steht hier ein Modell der Szene (Höhleneingang, Wirbel): Die Marke ist nur die Klickfläche */
  modell?: boolean;
  render(nah: boolean): ReactNode;
};

export type Blick = "links" | "rechts" | "hoch" | "runter" | "runter-rechts" | "runter-links" | "hoch-rechts" | "hoch-links";

/** Blickrichtung zu einer Bewegung (vx, vy): auch die vier Diagonalen, sobald beide Richtungen deutlich beteiligt sind */
export function blickZu(vx: number, vy: number): Blick {
  const a = Math.abs(vx), b = Math.abs(vy);
  if (Math.min(a, b) > 0.45 * Math.max(a, b)) return `${vy < 0 ? "hoch" : "runter"}-${vx < 0 ? "links" : "rechts"}` as Blick;
  return a > b ? (vx < 0 ? "links" : "rechts") : vy < 0 ? "hoch" : "runter";
}
/** Wohin man blickt, als Richtung (x, y) */
export const blickRichtung = (b: Blick): [number, number] => ({
  links: [-1, 0], rechts: [1, 0], hoch: [0, -1], runter: [0, 1],
  "runter-rechts": [0.7, 0.7], "runter-links": [-0.7, 0.7], "hoch-rechts": [0.7, -0.7], "hoch-links": [-0.7, -0.7],
} as Record<Blick, [number, number]>)[b];
/** Wo die Figur steht (Feldmitte = ganzzahlig + 0,5), ob sie läuft und schleicht */
export interface Lage {
  x: number; y: number; bewegt: boolean; schleicht: boolean;
  /** läuft einen Weg ab oder dem Zeiger nach (nicht per Taste): Die Kamera über der Schulter schwenkt dann sacht hinter die Figur */
  folgt?: boolean;
}

const RICHTUNG: Record<string, [number, number]> = {
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
};

export interface WeltProps {
  karte: RegionKarte; objekte: WeltObjekt[];
  onAnsprechen(id: string): void; onAufheben(id: string): void;
  /** Die Figur drückt gegen ein schiebbares Objekt (`richtung`: Feldschritt, in den gedrückt wird). Rückgabe: ob es Platz gemacht hat. */
  onSchieben?(id: string, richtung: Punkt): boolean;
  pausiert: boolean; start?: Punkt; onPos?(p: Punkt): void;
  /** Kennung der Karte und Saat der Welt: daraus malt die Ansicht das prozedurale Umland */
  ort?: string; saat?: string;
  /** Die Fackel brennt (nachts: Licht rund um die Figur) */
  fackel?: boolean;
  /** angeschaltete Hilfsmittel, die man an der Figur sieht (hilfsmittel.ts) */
  traegt?: string[];
  /** Lager in der Wildnis (3D): Hier stehen Bettrolle und Feuer in der Szene */
  lager?: Punkt | null;
  /** Wohin die Spielfigur gehen soll (Klick auf eine Markierung der Karte): ein neuer Auftrag je `nr` */
  gehZu?: { p: Punkt; nr: number };
  /** Dunkelheit (3D): 0 Tag … 1 Nacht, dazwischen Dämmerung: Sonne weicht dem Mond, Laternen gehen an */
  nacht?: number;
  /** meldet, ob gerade geschlichen wird */
  onSchleichen?(an: boolean): void;
  /**
   * Begleiter: ein gesammeltes Wesen, das mitläuft und Gegenstände im Umkreis `radius` (Felder) holt.
   * Je seltener das Wesen, desto weiter reicht es. `bild` zeichnet es.
   */
  begleiter?: { radius: number; bild: ReactNode };
  /** Winkel der Kamera um die Figur (3D, Hinter-Kamera): Die Pfeiltasten gehen dann relativ zum Bild, nicht zur Karte */
  kameraWinkel?: () => number;
  /**
   * Kamera über der Schulter (3D) wie im TaskCrawler: W/S bzw. ↑/↓ laufen in Blickrichtung (vorn ist sin/cos von `blick`, rückwärts
   * langsamer), A/D bzw. ←/→ drehen den Blick (`drehe`: -1 rechts, 0 still, 1 links). null: Tasten laufen in Kartenrichtung.
   */
  schulter?: () => { blick: number; drehe(r: number): void } | null;
  /** Aussehen der Spielfigur in der Kachelansicht (Kennung aus public/bestiarium/figuren); fehlt es, die Zelda-Figur */
  figur?: string;
}

/** So lange (ms) muss man gegen ein Wesen oder eine Person drücken, bis es Platz macht */
const DRUECK_MS = 280;

export function useLauf({ karte, objekte, onAnsprechen, onAufheben, onSchieben, pausiert, start, onPos, onSchleichen, begleiter, gehZu, kameraWinkel, schulter }: WeltProps) {
  const anfang = start ?? karte.start;
  const [pos, setPos] = useState<Punkt>(anfang);
  const [dir, setDir] = useState<Blick>("runter");
  const [geht, setGeht] = useState(false);
  const [nahId, setNahId] = useState<string | null>(null);
  const [schleicht, setSchleicht] = useState(false);
  const ruhig = useMemo(wenigerBewegung, []);
  const lage = useRef<Lage>({ x: anfang[0] + 0.5, y: anfang[1] + 0.5, bewegt: false, schleicht: false });
  /** Wo der Begleiter gerade ist und was er holt */
  const begleiterLage = useRef({ x: anfang[0] + 0.5, y: anfang[1] + 1.2, holt: null as string | null });
  // alles, was die Schleife je Bild braucht, ohne sie neu zu starten
  const z = useRef({
    tasten: new Set<string>(), tipp: new Map<string, number>(), umschalt: false, dauerSchleichen: false,
    route: [] as [number, number][], zielObjekt: null as string | null,
    steuer: null as [number, number] | null,
    feld: anfang as Punkt, ausgeloest: null as string | null, dir: "runter" as Blick, geht: false, nah: null as string | null, schlich: false,
    /** gegen wen gerade gedrückt wird und seit wann (nach einem Schubs in der Zukunft: so lange nicht erneut) */
    drueck: null as { id: string; seit: number } | null,
  });
  const aktuell = useRef({ objekte, onAnsprechen, onAufheben, onSchieben, onPos, onSchleichen, pausiert, karte, radius: begleiter?.radius ?? 0 });
  aktuell.current = { objekte, onAnsprechen, onAufheben, onSchieben, onPos, onSchleichen, pausiert, karte, radius: begleiter?.radius ?? 0 };
  const winkelRef = useRef(kameraWinkel);
  winkelRef.current = kameraWinkel;
  const schulterRef = useRef(schulter);
  schulterRef.current = schulter;
  /** zuletzt an die Kamera gemeldete Drehung (nur Änderungen melden: Q/R drehen dieselbe Kamera) */
  const dreht = useRef(0);

  const besetzt = useMemo(() => new Set(objekte.filter(o => o.art !== "ding").map(o => `${o.p[0]},${o.p[1]}`)), [objekte]);
  const besetztRef = useRef(besetzt);
  besetztRef.current = besetzt;
  const frei = (x: number, y: number) => begehbar(aktuell.current.karte, [x, y]) && !besetztRef.current.has(`${x},${y}`);
  /** Passt der Kreis der Figur an diese Stelle? */
  const passt = (x: number, y: number) => {
    for (const dx of [-RADIUS, RADIUS]) for (const dy of [-RADIUS, RADIUS]) if (!frei(Math.floor(x + dx), Math.floor(y + dy))) return false;
    return true;
  };
  /** Felder, über die kein geplanter Weg führt: Besetztes und alle Durchgänge außer dem Ziel selbst */
  const gemieden = (ziel: Punkt) => {
    const s = new Set(besetztRef.current);
    for (const o of aktuell.current.objekte) if (o.durchgang && !(o.p[0] === ziel[0] && o.p[1] === ziel[1])) s.add(`${o.p[0]},${o.p[1]}`);
    return s;
  };
  const plane = (ziel: Punkt, ende?: [number, number]) => {
    let pfad = weg(aktuell.current.karte, z.current.feld, ziel, gemieden(ziel));
    // Kein Weg drumherum? Dann mitten durch: Wer schiebbar im Weg steht, macht Platz, sobald die Figur ankommt
    if (!pfad.length) {
      const g = gemieden(ziel);
      for (const o of aktuell.current.objekte) if (o.schiebbar) g.delete(`${o.p[0]},${o.p[1]}`);
      pfad = weg(aktuell.current.karte, z.current.feld, ziel, g);
    }
    const punkte = pfad.map(p => [p[0] + 0.5, p[1] + 0.5] as [number, number]);
    if (ende && punkte.length && pfad[pfad.length - 1][0] === ziel[0] && pfad[pfad.length - 1][1] === ziel[1]) {
      const rand = RADIUS + 0.04;   // genau dorthin, wohin geklickt wurde, aber mit Abstand zum Feldrand
      punkte[punkte.length - 1] = [Math.max(ziel[0] + rand, Math.min(ziel[0] + 1 - rand, ende[0])), Math.max(ziel[1] + rand, Math.min(ziel[1] + 1 - rand, ende[1]))];
    }
    z.current.route = punkte;
    z.current.steuer = null;
  };
  const abstandZu = (o: WeltObjekt) => Math.hypot(o.p[0] + 0.5 - lage.current.x, o.p[1] + 0.5 - lage.current.y);
  const naechstes = (): WeltObjekt | undefined => {
    let best: WeltObjekt | undefined, d = REICHWEITE;
    for (const o of aktuell.current.objekte) {
      if (o.art === "ding") continue;
      const a = abstandZu(o);
      if (a < d) { d = a; best = o; }
    }
    return best;
  };

  const zuObjekt = (o: WeltObjekt) => {
    if (aktuell.current.pausiert) return;
    if (o.art !== "ding" && abstandZu(o) < REICHWEITE) { z.current.route = []; aktuell.current.onAnsprechen(o.id); return; }
    z.current.zielObjekt = o.art === "ding" ? null : o.id;
    plane(o.p);
  };
  /** Kurzer Klick auf einen Punkt der Karte: Objekt dort ansprechen bzw. hinlaufen, sonst zum Punkt laufen. */
  const zuPunkt = (x: number, y: number) => {
    if (aktuell.current.pausiert) return;
    const feld: Punkt = [Math.floor(x), Math.floor(y)];
    const o = aktuell.current.objekte.find(q => q.p[0] === feld[0] && q.p[1] === feld[1]);
    if (o) { zuObjekt(o); return; }
    if (!begehbar(aktuell.current.karte, feld)) return;
    z.current.zielObjekt = null;
    plane(feld, [x, y]);
  };
  /** Maustaste gehalten: dem Zeiger nachlaufen (null = losgelassen) */
  const halte = (p: [number, number] | null) => {
    z.current.steuer = aktuell.current.pausiert ? null : p;
    if (p) { z.current.route = []; z.current.zielObjekt = null; }
  };
  /** Ein Feld weit in eine Richtung (Knöpfe unter der Karte) */
  const schritt = (r: readonly [number, number]) => {
    if (aktuell.current.pausiert) return;
    const f = z.current.feld;
    z.current.zielObjekt = null;
    z.current.steuer = null;
    const n: Punkt = [f[0] + r[0], f[1] + r[1]];
    const o = aktuell.current.objekte.find(q => q.schiebbar && q.p[0] === n[0] && q.p[1] === n[1]);
    if (o ? aktuell.current.onSchieben?.(o.id, [r[0], r[1]]) : frei(n[0], n[1])) z.current.route = [[n[0] + 0.5, n[1] + 0.5]];
  };
  /** Wer schiebbar auf dem Feld steht, auf das die Figur in Richtung (ux, uy) gerade zuläuft */
  const imWeg = (ux: number, uy: number): WeltObjekt | undefined => {
    const L = lage.current;
    for (const w of [RADIUS + 0.12, RADIUS + 0.45]) {
      const fx = Math.floor(L.x + ux * w), fy = Math.floor(L.y + uy * w);
      if (fx === Math.floor(L.x) && fy === Math.floor(L.y)) continue;
      const o = aktuell.current.objekte.find(q => q.schiebbar && q.p[0] === fx && q.p[1] === fy);
      if (o) return o;
    }
    return undefined;
  };
  const ansprechen = () => {
    const o = naechstes();
    if (o && !aktuell.current.pausiert) aktuell.current.onAnsprechen(o.id);
    return !!o;
  };
  const schleichen = (an: boolean) => { z.current.dauerSchleichen = an; };

  // Tastatur
  useEffect(() => {
    const runter = (e: KeyboardEvent) => {
      z.current.umschalt = e.shiftKey;
      if (aktuell.current.pausiert) return;
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === "enter" || k === "e" || k === " ") {
        if (!e.repeat && ansprechen()) e.preventDefault();
        return;
      }
      if (!RICHTUNG[k]) return;
      e.preventDefault();
      if (!e.repeat) z.current.tipp.set(k, performance.now() + 130);
      z.current.tasten.add(k);
    };
    const hoch = (e: KeyboardEvent) => { z.current.umschalt = e.shiftKey; z.current.tasten.delete(e.key.toLowerCase()); };
    const leer = () => { z.current.tasten.clear(); z.current.tipp.clear(); z.current.umschalt = false; z.current.steuer = null; };
    window.addEventListener("keydown", runter);
    window.addEventListener("keyup", hoch);
    window.addEventListener("blur", leer);
    return () => { window.removeEventListener("keydown", runter); window.removeEventListener("keyup", hoch); window.removeEventListener("blur", leer); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Die Schleife: je Bild einen kleinen Schritt, mit Gleiten an Hindernissen
  useEffect(() => {
    let an = true, zuletzt = performance.now(), anfrage = 0;
    const bild = () => {
      if (!an) return;
      anfrage = requestAnimationFrame(bild);
      const jetzt = performance.now(), dt = Math.min(0.05, (jetzt - zuletzt) / 1000);
      zuletzt = jetzt;
      const s = z.current, L = lage.current, a = aktuell.current;
      let vx = 0, vy = 0, rueck = false;
      // über die Schulter: vor und zurück in Blickrichtung, links und rechts drehen
      const sch = a.pausiert ? null : schulterRef.current?.() ?? null;
      let dreh = 0;
      if (sch) {
        let vor = 0;
        for (const k of s.tasten) { vor -= RICHTUNG[k][1]; dreh -= RICHTUNG[k][0]; }
        vor = Math.max(-1, Math.min(1, vor)); dreh = Math.max(-1, Math.min(1, dreh));
        if (vor) {
          s.route = []; s.steuer = null; s.zielObjekt = null;
          vx = Math.sin(sch.blick) * vor; vy = Math.cos(sch.blick) * vor; rueck = vor < 0;
        } else if (dreh) { s.route = []; s.steuer = null; s.zielObjekt = null; }
      }
      if (dreh !== dreht.current) { dreht.current = dreh; (sch ?? schulterRef.current?.())?.drehe(dreh); }
      if (!sch && !a.pausiert) {
        for (const k of s.tasten) { vx += RICHTUNG[k][0]; vy += RICHTUNG[k][1]; }
        for (const [k, bis] of s.tipp) { if (bis < jetzt) s.tipp.delete(k); else if (!s.tasten.has(k)) { vx += RICHTUNG[k][0]; vy += RICHTUNG[k][1]; } }
        if (vx || vy) {
          s.route = []; s.steuer = null; s.zielObjekt = null;
          const w = winkelRef.current?.() ?? 0;   // Hinter-Kamera: oben heißt »von der Kamera weg«
          if (w) { const c = Math.cos(w), sn = Math.sin(w); [vx, vy] = [vx * c + vy * sn, -vx * sn + vy * c]; }
        }
      }
      if (!a.pausiert && !vx && !vy && !dreh) {
        if (s.steuer) {
          const dx = s.steuer[0] - L.x, dy = s.steuer[1] - L.y;
          if (Math.hypot(dx, dy) > 0.2) { vx = dx; vy = dy; }
        } else if (s.route.length) {
          const [tx, ty] = s.route[0];
          const dx = tx - L.x, dy = ty - L.y;
          if (Math.hypot(dx, dy) < 0.07) {
            s.route.shift();
            if (!s.route.length && s.zielObjekt) {
              const o = a.objekte.find(q => q.id === s.zielObjekt);
              s.zielObjekt = null;
              if (o && abstandZu(o) < REICHWEITE + 0.2) a.onAnsprechen(o.id);
            }
          } else { vx = dx; vy = dy; }
        }
      } else { s.route = []; s.steuer = null; }
      const schleichtJetzt = s.umschalt || s.dauerSchleichen;
      const laenge = Math.hypot(vx, vy);
      let bewegt = false;
      if (laenge > 0) {
        const weit = (schleichtJetzt ? SCHLEICHTEMPO : TEMPO) * (rueck ? RUECKWAERTS : 1) * dt;
        let sx = (vx / laenge) * weit, sy = (vy / laenge) * weit;
        if (s.route.length && !s.tasten.size) {   // am Wegpunkt nicht vorbeischießen
          const rest = Math.hypot(s.route[0][0] - L.x, s.route[0][1] - L.y);
          if (rest < weit) { sx *= rest / weit; sy *= rest / weit; }
        }
        const x0 = L.x, y0 = L.y;
        // An einer Ecke hängen geblieben? Dann seitlich dorthin gleiten, wo es weitergeht (höchstens ein halbes Feld)
        const seitlich = (geht: (d: number) => boolean) => {
          for (let d = 0.08; d <= 0.56; d += 0.08) { if (geht(d)) return 1; if (geht(-d)) return -1; }
          return 0;
        };
        if (passt(L.x + sx, L.y)) L.x += sx;
        else if (sx !== 0 && Math.abs(sy) < Math.abs(sx) * 0.5) {
          const r = seitlich(d => passt(L.x + sx, L.y + d) && passt(L.x, L.y + d));
          if (r && passt(L.x, L.y + r * weit * 0.8)) L.y += r * weit * 0.8;
        }
        if (passt(L.x, L.y + sy)) L.y += sy;
        else if (sy !== 0 && Math.abs(sx) < Math.abs(sy) * 0.5) {
          const r = seitlich(d => passt(L.x + d, L.y + sy) && passt(L.x + d, L.y));
          if (r && passt(L.x + r * weit * 0.8, L.y)) L.x += r * weit * 0.8;
        }
        bewegt = Math.hypot(L.x - x0, L.y - y0) > weit * 0.2;
        // Kaum vorangekommen, und jemand Schiebbares steht im Weg: Nach kurzem Drücken bittet die Figur ihn beiseite
        const ux = vx / laenge, uy = vy / laenge;
        const voran = (L.x - x0) * ux + (L.y - y0) * uy;
        const vorIhr = !a.pausiert && voran < weit * 0.35 ? imWeg(ux, uy) : undefined;
        if (vorIhr && vorIhr.id !== s.zielObjekt) {
          if (s.drueck?.id !== vorIhr.id) s.drueck = { id: vorIhr.id, seit: jetzt };
          else if (jetzt - s.drueck.seit > DRUECK_MS) {
            const r: Punkt = Math.abs(ux) > 2 * Math.abs(uy) ? [Math.sign(ux), 0] : Math.abs(uy) > 2 * Math.abs(ux) ? [0, Math.sign(uy)] : [Math.sign(ux), Math.sign(uy)];
            const ok = a.onSchieben?.(vorIhr.id, r) ?? false;
            s.drueck = { id: vorIhr.id, seit: jetzt + (ok ? 400 : 1400) };   // gleich danach nicht schon wieder
            if (!ok) s.route = [];
          }
        } else s.drueck = null;
        if (!bewegt && s.route.length && !vorIhr) s.route = [];   // Weg versperrt: stehen bleiben statt gegen die Wand zu laufen
        const neu = blickZu(vx, vy);
        if (neu !== s.dir) { s.dir = neu; setDir(neu); }
      }
      // steht die Figur auf einem versperrten Feld, rückt sie auf das nächste freie (bis zwölf Felder weit: alte Spielstände auf umgebauten Karten)
      if (!frei(Math.floor(L.x), Math.floor(L.y))) {
        const fx = Math.floor(L.x), fy = Math.floor(L.y);
        // Türen, Ausgänge und Treppen sind keine Ausweichfelder: Wer vor einer Tür steht und verdrängt wird (zum Beispiel weil jemand
        // auf seinem Feld steht), soll nicht auf die Tür geschoben werden und das Haus gleich wieder betreten.
        const tueren = new Set<string>();
        for (const o of a.objekte) if (o.durchgang) tueren.add(`${o.p[0]},${o.p[1]}`);
        aussen: for (let r = 1; r < 13; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && frei(fx + dx, fy + dy) && !tueren.has(`${fx + dx},${fy + dy}`)) { L.x = fx + dx + 0.5; L.y = fy + dy + 0.5; break aussen; }
        }
      }
      L.bewegt = bewegt;
      L.schleicht = schleichtJetzt;
      L.folgt = bewegt && !s.tasten.size;
      if (bewegt !== s.geht) { s.geht = bewegt; setGeht(bewegt); }
      if (schleichtJetzt !== s.schlich) { s.schlich = schleichtJetzt; setSchleicht(schleichtJetzt); a.onSchleichen?.(schleichtJetzt); }
      const feld: Punkt = [Math.floor(L.x), Math.floor(L.y)];
      if (feld[0] !== s.feld[0] || feld[1] !== s.feld[1]) { s.feld = feld; setPos(feld); a.onPos?.(feld); }
      // Dinge auf dem Feld: aufheben bzw. hindurchgehen, sobald man wirklich daraufsteht
      let auf: WeltObjekt | undefined;
      for (const o of a.objekte) if (o.art === "ding" && Math.hypot(o.p[0] + 0.5 - L.x, o.p[1] + 0.5 - L.y) < (o.durchgang ? 0.4 : 0.55)) { auf = o; break; }
      if (auf && s.ausgeloest !== auf.id && !a.pausiert) { s.ausgeloest = auf.id; s.route = []; s.steuer = null; a.onAufheben(auf.id); }
      else if (!auf) s.ausgeloest = null;
      // Begleiter: holt den nächsten Gegenstand in seiner Reichweite, sonst trottet er hinter der Figur her
      if (a.radius > 0) {
        const B = begleiterLage.current;
        let ziel = B.holt ? a.objekte.find(o => o.id === B.holt) : undefined;
        if (!ziel && !a.pausiert) {
          let d = a.radius;
          for (const o of a.objekte) {
            if (o.art !== "ding" || o.durchgang) continue;
            const w = Math.hypot(o.p[0] + 0.5 - L.x, o.p[1] + 0.5 - L.y);
            if (w < d) { d = w; ziel = o; }
          }
        }
        B.holt = ziel?.id ?? null;
        const [bx, by] = blickRichtung(s.dir);
        const hinten = bx && by ? [-bx * 0.9, -by * 0.9] : s.dir === "links" ? [0.85, 0.15] : s.dir === "rechts" ? [-0.85, 0.15] : s.dir === "hoch" ? [0.3, 0.85] : [-0.3, -0.85];
        const tx = ziel ? ziel.p[0] + 0.5 : L.x + hinten[0], ty = ziel ? ziel.p[1] + 0.5 : L.y + hinten[1];
        const dx = tx - B.x, dy = ty - B.y, w = Math.hypot(dx, dy);
        if (w > 12) { B.x = tx; B.y = ty; }
        else if (w > 0.02) {
          const schritt = Math.min(w, (ziel ? 7.5 : Math.max(1.2, w * 4.5)) * dt);
          B.x += (dx / w) * schritt; B.y += (dy / w) * schritt;
        }
        if (ziel && w < 0.3 && !a.pausiert) { B.holt = null; a.onAufheben(ziel.id); }
      }
      const nah = a.pausiert ? null : naechstes()?.id ?? null;
      if (nah !== s.nah) { s.nah = nah; setNahId(nah); }
    };
    bild();
    return () => { an = false; cancelAnimationFrame(anfrage); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Zeiger auf der Karte: kurzer Klick = hinlaufen (Weg suchen), halten oder ziehen = der Maus nachlaufen.
   * Die Ansicht rechnet den Zeiger in einen Punkt der Karte um (oder null außerhalb).
   */
  const zeiger = useRef({ unten: false, seit: 0, zog: false, start: [0, 0] as [number, number] });
  const maus = {
    runter(p: [number, number] | null) { zeiger.current = { unten: true, seit: performance.now(), zog: false, start: p ?? [0, 0] }; },
    bewegt(p: [number, number] | null) {
      const m = zeiger.current;
      if (!m.unten || !p) return;
      if (!m.zog && (performance.now() - m.seit > 190 || Math.hypot(p[0] - m.start[0], p[1] - m.start[1]) > 0.6)) m.zog = true;
      if (m.zog) halte(p);
    },
    hoch(p: [number, number] | null) {
      const m = zeiger.current;
      if (!m.unten) return;
      m.unten = false;
      if (m.zog) halte(null);
      else if (p) zuPunkt(p[0], p[1]);
    },
    weg() { if (zeiger.current.unten) { zeiger.current.unten = false; halte(null); } },
  };

  const nah = pausiert ? undefined : objekte.find(o => o.id === nahId);
  // Auftrag von außen (Karte): zum Punkt gehen, sobald nichts mehr pausiert; der erste Wert beim Öffnen zählt nicht
  const letzterAuftrag = useRef(gehZu?.nr ?? 0);
  useEffect(() => {
    if (!gehZu || gehZu.nr === letzterAuftrag.current) return;
    letzterAuftrag.current = gehZu.nr;
    zuPunkt(gehZu.p[0] + 0.5, gehZu.p[1] + 0.5);
  });   // eslint-disable-line react-hooks/exhaustive-deps
  return { pos, dir, geht, nah, ruhig, lage, begleiterLage, schleicht, schritt, ansprechen, zuPunkt, zuObjekt, schleichen, maus };
}
