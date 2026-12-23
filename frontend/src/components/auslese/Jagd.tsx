"use client";
/** Eine Jagd auf einem Canvas. Der Spielstand liegt außerhalb von React, gezeichnet wird je Bild. */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { rng } from "@/lib/bausteine/rng";
import { alleErwischt, jagdplan, neueJagd, tippe, vorbei, weiter, type Platz } from "@/lib/auslese/jagd";
import { JAGD, SPIEL, type Genom } from "@/lib/auslese/werte";
import { aussehen } from "@/lib/auslese/zucht";
import { lichtFuer } from "./licht";
import { falterKante, jagdBild, setzeFalter } from "./sprites";
import type { Rinde } from "./useRinde";

const TREFFER_MS = 350;
const DANEBEN_MS = 400;
/** Pause, nachdem alle erwischt sind */
const NACHLAUF_MS = 250;

/** y als Lage auf dem Streifen, damit die Wirkung beim Flug mit der Rinde wandert */
interface Wirkung { x: number; y: number; seit: number; platz?: Platz }

const sanft = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const tempoDerKurve = (p: number) => (p < 0.5 ? 12 * p * p : 3 * (-2 * p + 2) ** 2);
const klemme = (x: number) => Math.min(1, Math.max(0, x));

export function Jagd({ rinde, pop, titel, onEnde, seed }: {
  rinde: Rinde; pop: Genom[]; titel: string; onEnde: (funde: number[]) => void; seed: number;
}) {
  const block = useRef<HTMLDivElement>(null);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const zeitbalken = useRef<HTMLDivElement>(null);
  const sperrbalken = useRef<HTMLDivElement>(null);
  const tippen = useRef<(x: number, y: number) => void>(() => {});
  const ende = useRef(onEnde);
  const [kopf, setKopf] = useState({ nr: 0, ansichten: 0, erwischt: 0, gesperrt: false });
  useEffect(() => { ende.current = onEnde; });

  useEffect(() => {
    block.current?.scrollIntoView?.({ block: "center" });
    const canvas = leinwand.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { buehne, einheit, bild } = rinde;
    const { breite, hoehe } = buehne;
    const weg = bild.height - hoehe;
    const groessen = pop.map(g => aussehen(g).groesse);
    const plan = jagdplan(groessen, SPIEL.blicke, buehne, rng(seed));
    const licht = lichtFuer(breite, hoehe);
    const ruhig = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Prüfhilfe (?probe=Tempo): schnellere Spielzeit und lesbare Falterplätze für den Test im Browser
    const probe = Number(new URLSearchParams(window.location.search).get("probe")) || 0;

    let j = neueJagd(plan, pop.length);
    let t = 0;
    let fliegt = true;
    let seit = 0;
    let alleSeit: number | null = null;
    let fertig = false;
    const start = plan[0].lage;
    let alt: { lage: number; plaetze: Platz[] } = { lage: start >= 0.5 ? start - 0.4 : start + 0.4, plaetze: [] };
    let wirkungen: Wirkung[] = [];
    let punkte = 0;
    let gemeldet = "";

    const zeichne = () => {
      const p = fliegt ? klemme((t - seit) / JAGD.flugMs) : 1;
      const ziel = plan[j.nr].lage * weg;
      const von = alt.lage * weg;
      const lage = fliegt ? von + (ziel - von) * sanft(p) : ziel;
      // Bewegungsunschärfe: mehrere versetzte Kopien, gleich gewichtet gemittelt
      const streu = fliegt ? (Math.abs(ziel - von) * tempoDerKurve(p) * 16) / JAGD.flugMs : 0;
      const kopien = streu > 1 ? 5 : 1;
      for (let k = 0; k < kopien; k++) {
        const y = lage + (kopien > 1 ? streu * (k / 2 - 1) : 0);
        ctx.globalAlpha = 1 / (k + 1);
        ctx.drawImage(bild, 0, Math.min(weg, Math.max(0, y)), breite, hoehe, 0, 0, breite, hoehe);
      }
      ctx.globalAlpha = 1;

      const falter = (plaetze: Platz[], eigene: number, alpha: number) => {
        if (alpha <= 0) return;
        for (const q of plaetze) {
          setzeFalter(ctx, pop[q.falter], einheit, q.x * breite, q.y * hoehe + eigene - lage, q.winkel, alpha);
        }
      };
      // Neue Falter sind ganz da, wenn die Rinde steht: ein Aufploppen würde sie verraten
      if (fliegt) falter(alt.plaetze, von, 1 - p * 2);
      falter(plan[j.nr].plaetze.filter(q => !j.erwischt.includes(q.falter)), ziel, fliegt ? p * 2 - 1 : 1);

      wirkungen = wirkungen.filter(w => t - w.seit < (w.platz ? TREFFER_MS : DANEBEN_MS));
      for (const w of wirkungen) {
        const a = (t - w.seit) / (w.platz ? TREFFER_MS : DANEBEN_MS);
        const y = w.y - lage;
        if (w.platz) {
          const g = pop[w.platz.falter];
          const kante = falterKante(g, einheit);
          // zweimal flattern, etwas steigen, in Staub zergehen
          setzeFalter(ctx, g, einheit, w.x, y - kante * 0.25 * a, w.platz.winkel,
            1 - klemme((a - 0.4) / 0.6), 0.35 + 0.65 * Math.abs(Math.cos(a * 2 * Math.PI)));
          const quelle = jagdBild(g, einheit);
          const q = quelle.width;
          ctx.globalAlpha = 1 - a;
          for (let i = 0; i < 10; i++) {
            const winkel = i * 2.4;
            const fern = kante * (0.15 + 0.5 * a);
            // Staubkörner sind Stückchen aus den Flügeln, also in deren Farben
            ctx.drawImage(quelle, q * (i % 2 ? 0.62 : 0.3), q * (0.35 + (i % 5) * 0.06), 4, 4,
              w.x + Math.cos(winkel) * fern, y + Math.sin(winkel) * fern - kante * 0.2 * a, 4, 4);
          }
          ctx.globalAlpha = 1;
        } else {
          ctx.globalAlpha = 1 - a;
          ctx.fillStyle = "#120d08";
          ctx.beginPath();
          ctx.moveTo(w.x - 6, y - 3);
          ctx.lineTo(w.x, y + 6);
          ctx.lineTo(w.x + 6, y - 3);
          ctx.lineTo(w.x, y);
          ctx.fill();
          ctx.strokeStyle = "#f3ead8";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(w.x, y, 6 + 18 * a, 0, 2 * Math.PI);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      licht(ctx, ruhig ? 0 : t);

      if (zeitbalken.current) {
        zeitbalken.current.style.width = `${100 * (fliegt ? 1 : klemme(1 - (t - seit) / JAGD.zeigeMs))}%`;
      }
      if (sperrbalken.current) {
        sperrbalken.current.style.width = `${100 * klemme((j.gesperrtBis - t) / JAGD.sperreMs)}%`;
      }
      const neu = { nr: j.nr, ansichten: plan.length, erwischt: punkte, gesperrt: t < j.gesperrtBis };
      const text = JSON.stringify(neu);
      if (text !== gemeldet) {
        gemeldet = text;
        setKopf(neu);
      }
      if (probe) {
        canvas.dataset.falter = JSON.stringify(fliegt ? [] : plan[j.nr].plaetze
          .filter(q => !j.erwischt.includes(q.falter)).map(({ falter: f, x, y }) => ({ falter: f, x, y })));
      }
    };

    const schritt = (dt: number) => {
      if (fertig) return;
      t += dt;
      if (fliegt) {
        if (t - seit >= JAGD.flugMs) {
          fliegt = false;
          seit = t;
        }
      } else {
        if (alleSeit === null && alleErwischt(j)) alleSeit = t;
        if (t - seit >= JAGD.zeigeMs || (alleSeit !== null && t - alleSeit >= NACHLAUF_MS)) {
          const rest = plan[j.nr].plaetze.filter(q => !j.erwischt.includes(q.falter));
          alt = { lage: plan[j.nr].lage, plaetze: rest };
          const naechste = weiter(j);
          if (vorbei(naechste)) {
            fertig = true;
            ende.current(naechste.funde);
            return;
          }
          j = naechste;
          fliegt = true;
          seit = t;
          alleSeit = null;
        }
      }
      zeichne();
    };

    tippen.current = (clientX, clientY) => {
      if (fliegt || fertig) return;
      const r = canvas.getBoundingClientRect();
      const px = ((clientX - r.left) * breite) / r.width;
      const py = ((clientY - r.top) * hoehe) / r.height;
      const zug = tippe(j, px, py, t, groessen, buehne, (JAGD.trefferMinPx * breite) / r.width);
      j = zug.jagd;
      const oben = plan[j.nr].lage * weg;
      if (zug.ergebnis === "treffer") {
        punkte++;
        const platz = plan[j.nr].plaetze.find(q => q.falter === zug.falter)!;
        wirkungen.push({ x: platz.x * breite, y: platz.y * hoehe + oben, seit: t, platz });
      } else if (zug.ergebnis === "daneben") {
        wirkungen.push({ x: px, y: py + oben, seit: t });
      }
    };

    let zuletzt = performance.now();
    const takt = (hoechstens: number) => {
      const jetzt = performance.now();
      // gedeckelt: ein verdeckter Tab pausiert die Jagd einfach
      const dt = Math.min(hoechstens, Math.max(0, jetzt - zuletzt));
      zuletzt = jetzt;
      schritt(dt * (probe || 1));
    };
    let bildNr = 0;
    let letztesBild = performance.now();
    const lauf = () => {
      letztesBild = performance.now();
      takt(60);
      if (!fertig) bildNr = requestAnimationFrame(lauf);
    };
    zeichne();
    bildNr = requestAnimationFrame(lauf);
    const uhr = probe ? window.setInterval(() => { if (performance.now() - letztesBild > 150) takt(100); }, 25) : 0;
    return () => {
      cancelAnimationFrame(bildNr);
      window.clearInterval(uhr);
    };
  }, [rinde, pop, seed]);

  const antippen = (e: PointerEvent) => tippen.current(e.clientX, e.clientY);

  return (
    <div ref={block} className="flex flex-col gap-2 w-full max-w-[960px] mx-auto select-none">
      <div className="flex items-center justify-between gap-2 text-sm font-black whitespace-nowrap">
        <span>{titel}</span>
        <span className="flex gap-[3px]" aria-hidden>
          {Array.from({ length: kopf.ansichten }, (_, i) => (
            <span key={i} className={`w-2 h-2 rounded-full border ${i < kopf.nr ? "bg-accent border-accent"
              : i === kopf.nr ? "border-accent" : "border-line"}`} />
          ))}
        </span>
        <span className="tabular-nums">Erwischt: {kopf.erwischt}</span>
      </div>
      <div className="relative">
        <canvas ref={leinwand} width={rinde.buehne.breite} height={rinde.buehne.hoehe} onPointerDown={antippen}
          role="img" aria-label="Baumrinde mit Faltern: Tippe die Falter an"
          className="block w-full h-auto rounded-xl" style={{ touchAction: "none", cursor: "crosshair" }} />
        {kopf.gesperrt && (
          <div className="absolute inset-0 rounded-xl flex flex-col items-center justify-center gap-3 p-4 text-center pointer-events-none"
            style={{ background: "rgba(0,0,0,0.45)", color: "#fff" }}>
            <p className="font-black text-lg">Zu hastig! Kurz durchatmen …</p>
            <div className="w-40 h-2 rounded-full" style={{ background: "rgba(255,255,255,0.25)" }}>
              <div ref={sperrbalken} className="h-full rounded-full" style={{ background: "#fff", width: "100%" }} />
            </div>
          </div>
        )}
      </div>
      <div className="h-1 rounded-full bg-surface-hover">
        <div ref={zeitbalken} className="h-full rounded-full bg-accent" />
      </div>
    </div>
  );
}
