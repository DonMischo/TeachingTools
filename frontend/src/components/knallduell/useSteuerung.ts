"use client";
/**
 * Steuerung der eigenen Figur im Knall-Duell.
 *
 * Die eigene Figur rechnet das Gerät in jedem Bild selbst (lib/knallduell/
 * bewegung.ts, dieselbe Regel wie der Server) — so reagiert sie ohne
 * Netzverzögerung und gleitet wie im Vorbild. Die Lage geht höchstens
 * 20-mal je Sekunde an den Server; nur wenn er sie verwirft (`sprung`
 * ändert sich, etwa nach einem Treffer), springt die Figur auf seine Lage.
 *
 * Mehrere Richtungen gleichzeitig: die zuletzt gedrückte gewinnt, solange sie
 * weiterkommt, sonst die davor (`laufe`). Leertaste gehalten: auf jedem neuen
 * Feld ein Knaller, solange noch einer frei ist.
 */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { blockiertAus, laufe, rund, type Blockiert } from "@/lib/knallduell/bewegung";
import { TASTEN_RICHTUNG, type DuellStand, type Richtung } from "@/lib/knallduell/typen";
import { uhrSteht } from "@/lib/knallduell/zeichnen";
import type { DuellRaum } from "./useDuellRaum";

export type EigeneLage = { key: string; x: number; y: number; sprung: number; duell: string };

const MELDEN_MS = 50;
const KNALL_SPERRE_MS = 400;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

export function useSteuerung(raum: DuellRaum) {
  const eigene = useRef<EigeneLage | null>(null);
  const gehalten = useRef<Richtung[]>([]);
  const knallHalten = useRef(false);
  const { duellRef, pos, knall } = raum;

  const druecke = useCallback((r: Richtung) => { gehalten.current = [...gehalten.current.filter(x => x !== r), r]; }, []);
  const lasse = useCallback((r: Richtung) => { gehalten.current = gehalten.current.filter(x => x !== r); }, []);
  const knallAn = useCallback(() => { knallHalten.current = true; }, []);
  const knallAus = useCallback(() => { knallHalten.current = false; }, []);

  // Tastatur
  useEffect(() => {
    const eingabe = (e: KeyboardEvent) => {
      const z = e.target as HTMLElement | null;
      return !!z && (z.tagName === "INPUT" || z.tagName === "TEXTAREA" || z.tagName === "SELECT" || z.isContentEditable);
    };
    const runter = (e: KeyboardEvent) => {
      if (eingabe(e) || !duellRef.current) return;
      const r = TASTEN_RICHTUNG[e.code];
      if (r) { e.preventDefault(); if (!e.repeat) druecke(r); }
      else if (e.code === "Space") { e.preventDefault(); knallAn(); }
    };
    const hoch = (e: KeyboardEvent) => {
      const r = TASTEN_RICHTUNG[e.code];
      if (r) lasse(r);
      else if (e.code === "Space") knallAus();
    };
    const weg = () => { gehalten.current = []; knallHalten.current = false; };
    window.addEventListener("keydown", runter);
    window.addEventListener("keyup", hoch);
    window.addEventListener("blur", weg);
    return () => {
      window.removeEventListener("keydown", runter);
      window.removeEventListener("keyup", hoch);
      window.removeEventListener("blur", weg);
    };
  }, [duellRef, druecke, lasse, knallAn, knallAus]);

  // Jedes Bild: laufen, melden, Knaller legen
  useEffect(() => {
    let id = 0;
    let zuletzt = performance.now();
    let gemeldet = { x: NaN, y: NaN, t: 0 };
    let letzterKnall = { feld: "", t: 0 };
    let blockSchluessel: DuellStand | null = null;
    let block: Blockiert | null = null;

    const bild = (t: number) => {
      const dt = Math.min(0.05, (t - zuletzt) / 1000);
      zuletzt = t;
      const q = duellRef.current;
      const s = q?.stand;
      const ich = s?.figuren.find(f => f.key === s.du);
      if (!s || !ich || s.phase === "ende") {
        eigene.current = null;
      } else {
        let e = eigene.current;
        if (!e || e.duell !== s.id || e.sprung !== ich.sprung) {
          e = eigene.current = { key: ich.key, x: ich.x, y: ich.y, sprung: ich.sprung, duell: s.id };
          gemeldet = { x: e.x, y: e.y, t };
        }
        if (!uhrSteht(s)) {
          if (blockSchluessel !== s) { blockSchluessel = s; block = blockiertAus(s); }
          if (gehalten.current.length) {
            [e.x, e.y] = laufe(e.x, e.y, gehalten.current, ich.geschw * dt, block!);
          }
          const cx = rund(e.x), cy = rund(e.y), feld = `${cx},${cy}`;
          if (knallHalten.current
              && !s.knaller.some(k => k[0] === cx && k[1] === cy)
              && s.knaller.filter(k => k[3] === ich.key).length < ich.knaller
              && (letzterKnall.feld !== feld || t - letzterKnall.t > KNALL_SPERRE_MS)) {
            knall(r3(e.x), r3(e.y));
            letzterKnall = { feld, t };
            gemeldet = { x: e.x, y: e.y, t };
          } else if ((e.x !== gemeldet.x || e.y !== gemeldet.y) && t - gemeldet.t >= MELDEN_MS) {
            pos(r3(e.x), r3(e.y));
            gemeldet = { x: e.x, y: e.y, t };
          }
        }
      }
      id = requestAnimationFrame(bild);
    };
    id = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(id);
  }, [duellRef, pos, knall]);

  return useMemo(() => ({ eigene, druecke, lasse, knallAn, knallAus }), [druecke, lasse, knallAn, knallAus]);
}
