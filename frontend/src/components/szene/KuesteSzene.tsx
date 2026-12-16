"use client";
/**
 * Küste als Szene (Caputh, TaskCrawler): ein Querschnitt aus der Sim
 * Küstendynamik — Steilküste (Kliffmodell: Kreide, Møns Klint, Mergel, Sand),
 * Flachküste oder Marsch mit Deich. Klickziele sind die Fachbegriffe der Sim
 * (kliff, kehle, plattform, strand, duene, watt …) mit ihren Trefferzonen,
 * also genau das, was das Beschriftungs-Quiz der Sim abfragt.
 */
import { useEffect, useMemo, useRef } from "react";
import { MAT, kBegriffe, kWasser, kWelle, kWellen, kliffKante, neuesKliff, zeileVon, type Kliff, type KliffTyp } from "@/lib/kueste/kliff";
import { neuesProfil, wasserstand, wellen, wellenhoehe, type Profil, type Wetter } from "@/lib/kueste/profil";
import { begriffe as profilBegriffe, type Begriff } from "@/lib/kueste/begriffe";
import { AUSSCHNITT, X, Z, trefferBei, zeichne, type Ausschnitt } from "@/components/kueste/zeichnen";
import { zeichneKliff } from "@/components/kueste/kliffZeichnen";
import type { SkizzenZiele, ZielZustand } from "@/components/bausteine/geometrie/Skizze";

export type KuestenTyp = KliffTyp | "flach" | "marsch";
export const KUESTEN_TYPEN: { id: KuestenTyp; name: string }[] = [
  { id: "kreide", name: "Steilküste: Kreidekliff (Rügen)" },
  { id: "moen", name: "Steilküste: Møns Klint" },
  { id: "mergel", name: "Steilküste: Mergelkliff (Brodten)" },
  { id: "sand", name: "Steilküste: Sandkliff (Sylt)" },
  { id: "flach", name: "Flachküste mit Düne (Sylt)" },
  { id: "marsch", name: "Marsch mit Deich und Watt" },
];
const KLIFFE = new Set<KuestenTyp>(["kreide", "moen", "mergel", "sand"]);
const RUHIG: Wetter = { bft: 4, auflandig: true, regen: false, frost: false };
/** Wasserlinien sind keine Formen zum Anklicken */
const NICHT_KLICKBAR = new Set(["mhw", "mnw", "mw"]);

/**
 * Eine frische Steilküste hat noch keine Brandungshohlkehle — in der Sim
 * nagt die Brandung sie erst über Jahre in den Fuß. Für die Szene wird sie
 * eingeschnitten: an der Wasserlinie ein Stück Wand weg, das Modell erkennt
 * die Kehle dann selbst (kBegriffe → ueberhang).
 */
function kehleEinschneiden(k: Kliff, W: number, tiefe = 2.5) {
  const r0 = Math.max(0, zeileVon(k, W - 0.2)), r1 = Math.min(k.nz - 1, zeileVon(k, W + 1.6));
  const n = Math.max(1, Math.round(tiefe / k.dx));
  for (let r = r0; r <= r1; r++) {
    // erst Luft und losen Schutt (Halde, Blöcke) überspringen: die Kehle sitzt im Fels
    let c = 0;
    const lose = (m: number) => m === MAT.LUFT || m === MAT.SCHUTT || m === MAT.BLOCK;
    while (c < k.nx && lose(k.mat[r * k.nx + c])) c++;
    // in der Mitte der Kehle am tiefsten, oben und unten flacher (gerundete Kerbe)
    const rel = (r - r0) / Math.max(1, r1 - r0);
    const weg = Math.max(1, Math.round(n * Math.sin(Math.PI * Math.min(1, Math.max(0.15, rel)))));
    for (let i = 0; i < weg && c + i < k.nx; i++) k.mat[r * k.nx + c + i] = MAT.LUFT;
  }
  k.version++;
}

type Modell = { kliff?: Kliff; profil?: Profil; W: number; H0: number; liste: Begriff[] };

function baue(typ: KuestenTyp, wetter: Wetter): Modell {
  if (KLIFFE.has(typ)) {
    const k = neuesKliff(typ as KliffTyp);
    const W = kWasser(k, wetter), H0 = kWelle(k, wetter);
    kehleEinschneiden(k, W);
    return { kliff: k, W, H0, liste: kBegriffe(k, W) };
  }
  const p = neuesProfil(typ as "flach" | "marsch");
  const W = wasserstand(p, wetter), H0 = wellenhoehe(p, wetter);
  return { profil: p, W, H0, liste: profilBegriffe(p, W, H0) };
}

/** Welche Begriffe in dieser Küste vorkommen (für das Formular: mögliche Klickziele). */
export function kuestenBegriffe(typ: KuestenTyp): { id: string; name: string }[] {
  return baue(typ, RUHIG).liste.filter(b => !NICHT_KLICKBAR.has(b.id)).map(b => ({ id: b.id, name: b.name }));
}

/**
 * Kliffuß: ~45 m hoch um die Wasserlinie, damit Hohlkehle, Halde und
 * Plattform groß genug zum Antippen sind (das ganze Kliff ist über 100 m hoch).
 */
function fussAusschnitt(k: Kliff, W: number, H0: number, A: number): Ausschnitt {
  const u = kWellen(k, W, H0).ufer * k.dx;
  const hoehe = 45, breite = hoehe * A;
  return { x0: u - breite * 0.45, x1: u + breite * 0.55, z0: W - 10, z1: W - 10 + hoehe };
}

/** Ganzes Kliff unverzerrt in die Bühne (wie in der Sim) */
function kliffAusschnitt(k: Kliff, A: number): Ausschnitt {
  const B = k.nx * k.dx, H = k.nz * k.dx;
  if (B / H > A) return { x0: 0, x1: B, z0: k.z0, z1: k.z0 + B / A };
  const breite = H * A;
  const x0 = Math.max(0, Math.min(B - breite, kliffKante(k) - breite * 0.55));
  return { x0, x1: x0 + breite, z0: k.z0, z1: k.z0 + H };
}

const ZONE: Record<Exclude<ZielZustand, "waehlbar">, [string, string]> = {
  gewaehlt: ["#2f6bd0", "rgba(47,107,208,0.18)"],
  richtig: ["#16a34a", "rgba(22,163,74,0.2)"],
  falsch: ["#dc2626", "rgba(220,38,38,0.2)"],
};

export function KuesteSzene({ typ, beschriften = false, ganz = false, ziele }: {
  typ: KuestenTyp; beschriften?: boolean;
  /** Steilküste: ganzes Kliff statt Kliffuß (Abbruchkante, Schichten) */
  ganz?: boolean; ziele?: SkizzenZiele;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const huelle = useRef<HTMLDivElement>(null);
  const modell = useMemo(() => baue(typ, RUHIG), [typ]);
  const zieleRef = useRef(ziele);
  zieleRef.current = ziele;
  const bildRef = useRef<{ w: number; h: number; a: Ausschnitt } | null>(null);

  // Größe: Breite der Hülle, Höhe im Seitenverhältnis der Sim
  useEffect(() => {
    const c = canvas.current, h = huelle.current;
    if (!c || !h) return;
    const passen = () => {
      const breite = h.clientWidth || 560;
      const hoehe = Math.round(breite * 0.5);
      const dpr = window.devicePixelRatio || 1;
      c.width = Math.round(breite * dpr); c.height = Math.round(hoehe * dpr);
      c.style.width = `${breite}px`; c.style.height = `${hoehe}px`;
    };
    passen();
    const ro = new ResizeObserver(passen);
    ro.observe(h);
    return () => ro.disconnect();
  }, []);

  // Zeichnen: die Wellen laufen, sonst steht alles (keine Simulation)
  useEffect(() => {
    let raf = 0, vorher = performance.now();
    const t0 = performance.now();
    const frame = (jetzt: number) => {
      const c = canvas.current, ctx = c?.getContext("2d");
      if (c && ctx && c.width) {
        const dpr = window.devicePixelRatio || 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const w = c.width / dpr, h = c.height / dpr;
        const t = (jetzt - t0) / 1000, dt = Math.min(0.1, (jetzt - vorher) / 1000);
        vorher = jetzt;
        const { kliff, profil, W, H0, liste } = modell;
        const beschr = beschriften ? liste.filter(b => !NICHT_KLICKBAR.has(b.id)) : null;
        let a: Ausschnitt;
        if (kliff) {
          a = ganz ? kliffAusschnitt(kliff, w / h) : fussAusschnitt(kliff, W, H0, w / h);
          const b = { ctx, w, h, a };
          zeichneKliff(b, { k: kliff, wetter: RUHIG, W, H0, wl: kWellen(kliff, W, H0), t, dt, begriffe: beschr, markiert: null, quizTreffer: null });
        } else {
          a = AUSSCHNITT[profil!.art];
          const b = { ctx, w, h, a };
          zeichne(b, { p: profil!, wetter: RUHIG, W, H0, wl: wellen(profil!, W, H0), t, schnell: false, begriffe: beschr, markiert: null, abbruchAlter: 999, quizTreffer: null });
        }
        bildRef.current = { w, h, a };
        // Gewählte / aufgelöste Ziele als Oval über ihrer Zone
        const b = { ctx, w, h, a };
        for (const [id, z] of Object.entries(zieleRef.current?.zustand ?? {})) {
          if (z === "waehlbar") continue;
          const be = liste.find(x => x.id === id);
          if (!be) continue;
          const mx = be.zx ?? be.x, mz = be.zz ?? be.z;
          const ax = X(b, mx), ay = Z(b, mz);
          const [rand, fuell] = ZONE[z];
          ctx.save();
          ctx.strokeStyle = rand; ctx.fillStyle = fuell; ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(ax, ay, Math.max(14, Math.abs(X(b, mx + (be.rx ?? 3)) - ax)), Math.max(14, Math.abs(Z(b, mz + (be.rz ?? 1)) - ay)), 0, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [modell, beschriften, ganz]);

  function klick(e: React.MouseEvent<HTMLCanvasElement>) {
    const z = zieleRef.current, bild = bildRef.current, c = canvas.current;
    if (!z?.onKlick || !bild || !c) return;
    const r = c.getBoundingClientRect();
    const kandidaten = modell.liste.filter(b => z.zustand[b.id]);
    const treffer = trefferBei({ ctx: c.getContext("2d")!, ...bild }, kandidaten, e.clientX - r.left, e.clientY - r.top);
    if (treffer) z.onKlick(treffer.id);
  }

  return (
    <div ref={huelle} className="w-full" data-kueste={typ}>
      <canvas ref={canvas} onClick={klick} className={`block w-full ${ziele?.onKlick ? "cursor-pointer" : ""}`}
        role="img" aria-label="Küstenquerschnitt" />
    </div>
  );
}
