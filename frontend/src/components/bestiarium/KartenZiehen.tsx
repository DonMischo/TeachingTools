"use client";
/**
 * Nachziehen vor Runde 2 und 3 als kleine Szene über dem Duellbrett (Takte und Kurven: lib/bestiarium/ziehen.ts).
 * Die gezogenen Karten liegen schon unsichtbar an ihrem Platz in der Hand ([data-hand]); die Szene baut je Karte eine Kopie
 * aus Kacheln, deckt sie in der Brettmitte ([data-brett]) auf und lässt sie auf ihren Platz fallen. `onLos` meldet, wenn eine
 * Karte den Stapel ([data-stapel="0"]) verlässt, `onGelandet`, wenn sie liegt: Dann zeigt das Brett die echte Karte.
 * Klick, Esc oder der Knopf überspringen den Rest; bei »weniger Bewegung« im Betriebssystem entfällt die Szene ganz.
 * Die Szene hängt am Dokument (Portal), damit Fenster mit transform oder backdrop-filter die Lage nicht verschieben.
 */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { karteMit, t as text, type Sprache } from "@/lib/bestiarium/daten";
import {
  AUSBRUCH, FALL_HOEHE, MITTE_SKALA, PUNKTE, aus, bogen, drehen, fahrt, fallen, kachelWeg, kacheln, klemm, punktOrt, punktZeit, stein, wackeln, ziehPlan,
  type Ausbruch, type Kachel, type Punkt,
} from "@/lib/bestiarium/ziehen";

/** Rückseite als Pixelbild (28 × 38, vierfach vergrößert = Handkarte): violett mit Goldrand und goldener Raute */
const BILD_B = 28, BILD_H = 38;
let rueckBild: HTMLCanvasElement | null | undefined;
function rueckseite(): HTMLCanvasElement | null {
  if (rueckBild !== undefined) return rueckBild;
  const c = document.createElement("canvas");
  c.width = BILD_B; c.height = BILD_H;
  let g: CanvasRenderingContext2D | null = null;
  try { g = c.getContext("2d"); } catch { g = null; }
  if (!g) return (rueckBild = null);
  const feld = (x: number, y: number, w: number, h: number, f: string) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
  feld(0, 0, BILD_B, BILD_H, "#1e1033");
  feld(1, 1, BILD_B - 2, BILD_H - 2, "#f59e0b");
  feld(2, 2, BILD_B - 4, BILD_H - 4, "#2e1065");
  feld(3, 3, BILD_B - 6, BILD_H - 6, "#4c1d95");
  for (let y = 5; y < BILD_H - 4; y += 3) for (let x = 5 + ((y - 5) % 6 === 0 ? 0 : 2); x < BILD_B - 4; x += 4) feld(x, y, 1, 1, "#6d28d9");
  // Raute: dunkler Rand, Gold, helles Gold, oranger Kern mit Glanzpunkt
  for (let y = 9; y < 30; y++) for (let x = 5; x < 23; x++) {
    const m = Math.abs(x + 0.5 - 14) + Math.abs(y + 0.5 - 19.5);
    if (m > 8.5) continue;
    feld(x, y, 1, 1, m > 7.5 ? "#451a03" : m > 6 ? "#f59e0b" : m > 4 ? "#fcd34d" : m > 1.5 ? "#fb923c" : "#fff7ed");
  }
  feld(12, 16, 1, 1, "#fff7ed"); feld(11, 17, 1, 1, "#fde68a");
  for (const [x, y] of [[4, 4], [BILD_B - 5, 4], [4, BILD_H - 5], [BILD_B - 5, BILD_H - 5]]) feld(x, y, 1, 1, "#fbbf24");
  // abgerundete Ecken
  for (const [x, y] of [[0, 0], [BILD_B - 1, 0], [0, BILD_H - 1], [BILD_B - 1, BILD_H - 1]]) g.clearRect(x, y, 1, 1);
  for (const [x, y] of [[1, 0], [0, 1], [BILD_B - 2, 0], [BILD_B - 1, 1], [0, BILD_H - 2], [1, BILD_H - 1], [BILD_B - 1, BILD_H - 2], [BILD_B - 2, BILD_H - 1]]) feld(x, y, 1, 1, "#1e1033");
  return (rueckBild = c);
}

type TeilArt = "punkt" | "staub" | "blatt" | "flocke" | "stern" | "glut" | "rauch";
interface Teil { art: TeilArt; x: number; y: number; vx: number; vy: number; g: number; reib: number; alter: number; leben: number; s: number; farbe: string; phase: number }
interface Strich { art: "kralle" | "blitz" | "blende" | "ring"; x: number; y: number; w: number; h: number; alter: number; leben: number; farbe: string; pfad?: Punkt[] }

const zuf = (a: number, b: number) => a + Math.random() * (b - a);
const eins = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const GLANZ: Record<number, [string, number]> = { 1: ["255,255,255", 0.2], 2: ["147,197,253", 0.32], 3: ["251,191,36", 0.45] };

/** Teilchen in alle Richtungen um (x, y) */
function strahl(teile: Teil[], n: number, x: number, y: number, art: TeilArt, farben: string[], o: { v: [number, number]; leben: [number, number]; s: [number, number]; g?: number; reib?: number; winkel?: [number, number]; streu?: number }) {
  for (let i = 0; i < n; i++) {
    const w = o.winkel ? zuf(o.winkel[0], o.winkel[1]) : zuf(0, Math.PI * 2), v = zuf(o.v[0], o.v[1]), st = o.streu ?? 0;
    teile.push({ art, x: x + zuf(-st, st), y: y + zuf(-st, st), vx: Math.cos(w) * v, vy: Math.sin(w) * v, g: o.g ?? 0, reib: o.reib ?? 2, alter: 0, leben: zuf(o.leben[0], o.leben[1]), s: Math.round(zuf(o.s[0], o.s[1])), farbe: eins(farben), phase: zuf(0, 6.3) });
  }
}

/** Ausbruch beim ersten Aufprall, `r` = Karte am Platz */
function ausbrechen(art: Ausbruch, r: { x: number; y: number; w: number; h: number }, teile: Teil[], striche: Strich[]) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const nach = (a: number, b: number): [number, number] => [a, b];
  switch (art) {
    case "kralle":
      for (let k = 0; k < 3; k++) striche.push({ art: "kralle", x: cx + (k - 1) * 17, y: cy, w: r.w, h: r.h, alter: -k * 0.04, leben: 0.45, farbe: "251,191,36" });
      strahl(teile, 14, cx, cy, "punkt", ["#fff7ed", "#fbbf24", "#b45309"], { v: [160, 320], leben: [0.25, 0.45], s: [3, 4], g: 420, reib: 2.5, streu: r.w * 0.3 });
      break;
    case "blaetter":
      strahl(teile, 18, cx, cy, "blatt", ["#16a34a", "#4ade80", "#166534", "#a3e635"], { v: [150, 300], leben: [0.45, 0.7], s: [3, 4], g: 420, reib: 2.4, winkel: nach(-Math.PI * 0.95, -Math.PI * 0.05), streu: 14 });
      break;
    case "funken":
      strahl(teile, 14, cx, cy, "stern", ["#93c5fd", "#dbeafe", "#3b82f6", "#ffffff"], { v: [100, 230], leben: [0.35, 0.55], s: [3, 4], g: 40, reib: 3 });
      striche.push({ art: "ring", x: cx, y: cy, w: r.w * 0.45, h: 0, alter: 0, leben: 0.4, farbe: "96,165,250" });
      break;
    case "schnee":
      for (let i = 0; i < 20; i++) teile.push({ art: "flocke", x: r.x + zuf(0, r.w), y: r.y + zuf(0, r.h * 0.6), vx: zuf(-35, 35), vy: zuf(-95, -40), g: -10, reib: 1, alter: 0, leben: zuf(0.45, 0.75), s: eins([2, 2, 3]), farbe: eins(["#ffffff", "#e9d5ff", "#c4b5fd"]), phase: zuf(0, 6.3) });
      striche.push({ art: "ring", x: cx, y: cy, w: r.w * 0.45, h: 0, alter: 0, leben: 0.45, farbe: "196,181,253" });
      break;
    case "glut":
      // violetter Rauch (auf dunklem und hellem Grund sichtbar), darin Glut, die aufsteigt und von Gelb über Orange zu Violett verglimmt
      for (let i = 0; i < 8; i++) teile.push({ art: "rauch", x: r.x + zuf(0.1, 0.9) * r.w, y: r.y + r.h - zuf(0, 16), vx: zuf(-35, 35), vy: zuf(-70, -30), g: 0, reib: 1.5, alter: 0, leben: zuf(0.4, 0.6), s: Math.round(zuf(7, 11)), farbe: "109,40,217", phase: 0 });
      for (let i = 0; i < 26; i++) teile.push({ art: "glut", x: r.x + zuf(0.05, 0.95) * r.w, y: r.y + r.h - zuf(0, 24), vx: zuf(-70, 70), vy: zuf(-280, -140), g: -40, reib: 1.6, alter: 0, leben: zuf(0.4, 0.65), s: eins([3, 3, 4]), farbe: "", phase: zuf(0, 6.3) });
      break;
    case "blitz": {
      const pfad: Punkt[] = [];
      const oben = r.y - 150, n = 7;
      for (let i = 0; i <= n; i++) pfad.push({ x: cx + (i === 0 || i === n ? 0 : zuf(-16, 16)), y: oben + ((cy - oben) * i) / n });
      striche.push({ art: "blitz", x: cx, y: cy, w: r.w, h: r.h, alter: 0, leben: 0.38, farbe: "253,224,71", pfad });
      strahl(teile, 14, cx, cy, "punkt", ["#fde047", "#fbbf24", "#ffffff"], { v: [150, 320], leben: [0.25, 0.45], s: [3, 4], g: 220, reib: 2 });
      striche.push({ art: "ring", x: cx, y: cy, w: r.w * 0.4, h: 0, alter: 0, leben: 0.35, farbe: "253,224,71" });
      break;
    }
  }
}

function staub(teile: Teil[], n: number, x: number, y: number, w: number) {
  for (let i = 0; i < n; i++) {
    const seite = i % 2 ? 1 : -1;
    teile.push({ art: "staub", x: x + seite * zuf(0.15, 0.5) * w, y: y - zuf(0, 4), vx: seite * zuf(40, 150), vy: zuf(-55, -10), g: 70, reib: 3, alter: 0, leben: zuf(0.35, 0.55), s: Math.round(zuf(3, 6)), farbe: eins(["214,199,161", "184,169,138", "231,220,192"]), phase: 0 });
  }
}

function maleTeil(o: CanvasRenderingContext2D, p: Teil) {
  const a = klemm(p.alter / p.leben), x = Math.round(p.x), y = Math.round(p.y), s = p.s;
  switch (p.art) {
    case "punkt":
      o.globalAlpha = 1 - a * a; o.fillStyle = p.farbe; o.fillRect(x - s / 2, y - s / 2, s, s); break;
    case "staub": {
      const g = Math.round(s * (1 + 1.4 * a));
      o.globalAlpha = 1; o.fillStyle = `rgba(${p.farbe},${0.6 * (1 - a)})`; o.fillRect(x - g / 2, y - g / 2, g, g); break;
    }
    case "rauch": {
      const g = Math.round(s * (1 + 1.8 * a));
      o.globalAlpha = 1; o.fillStyle = `rgba(${p.farbe},${0.45 * (1 - a)})`; o.fillRect(x - g / 2, y - g / 2, g, g); break;
    }
    case "blatt": {
      o.globalAlpha = 1 - a * a; o.fillStyle = p.farbe;
      o.save(); o.translate(x, y); o.scale(Math.cos(p.phase + p.alter * 14), 1);
      o.fillRect(-s, 0, s, s); o.fillRect(0, -s, s, s); o.fillRect(0, 0, s, s);
      o.restore(); break;
    }
    case "flocke":
      o.globalAlpha = (1 - a) * (0.75 + 0.25 * Math.sin(p.alter * 20 + p.phase)); o.fillStyle = p.farbe;
      o.fillRect(x - s / 2, y - s / 2, s, s); o.fillRect(x - s / 2 - s, y - s / 2, s, s); o.fillRect(x + s / 2, y - s / 2, s, s);
      o.fillRect(x - s / 2, y - s / 2 - s, s, s); o.fillRect(x - s / 2, y + s / 2, s, s); break;
    case "stern": {
      const k = 0.6 + 0.4 * Math.sin(p.alter * 30 + p.phase), arm = Math.max(1, Math.round(s * 1.6 * k));
      o.globalAlpha = 1 - a * a; o.fillStyle = p.farbe;
      o.fillRect(x - 1, y - arm, 2, arm * 2); o.fillRect(x - arm, y - 1, arm * 2, 2); o.fillRect(x - s / 2, y - s / 2, s, s); break;
    }
    case "glut":
      o.globalAlpha = (1 - a) * (0.65 + 0.35 * Math.sin(p.alter * 45 + p.phase));
      o.fillStyle = a < 0.3 ? "#fde047" : a < 0.6 ? "#f97316" : "#a855f7"; o.fillRect(x - s / 2, y - s / 2, s, s); break;
  }
  o.globalAlpha = 1;
}

function maleStrich(o: CanvasRenderingContext2D, s: Strich) {
  if (s.alter < 0) return;
  const a = klemm(s.alter / s.leben);
  o.save();
  switch (s.art) {
    case "blende": {
      o.fillStyle = `rgba(255,255,255,${0.75 * (1 - a) ** 2})`; o.fillRect(s.x, s.y, s.w, s.h);
      const g = 14 * aus(a);
      o.strokeStyle = `rgba(255,255,255,${1 - a})`; o.lineWidth = 2; o.strokeRect(s.x - g, s.y - g, s.w + 2 * g, s.h + 2 * g); break;
    }
    case "ring":
      o.strokeStyle = `rgba(${s.farbe},${1 - a})`; o.lineWidth = 1 + 3 * (1 - a);
      o.beginPath(); o.arc(s.x, s.y, s.w + 90 * aus(a), 0, Math.PI * 2); o.stroke(); break;
    case "kralle": {
      // Krallenhieb schräg über die Karte: in 0,1 s gezogen, dann verblasst er
      const zug = klemm(s.alter / 0.1), blass = 1 - klemm((s.alter - 0.12) / (s.leben - 0.12));
      const a0 = { x: s.x + s.w * 0.4, y: s.y - s.h * 0.42 }, a1 = { x: s.x - s.w * 0.4, y: s.y + s.h * 0.42 }, c = { x: s.x + s.w * 0.12, y: s.y + s.h * 0.1 };
      o.beginPath();
      for (let i = 0; i <= 12; i++) {
        const u = (i / 12) * zug, v = 1 - u;
        const x = v * v * a0.x + 2 * v * u * c.x + u * u * a1.x, y = v * v * a0.y + 2 * v * u * c.y + u * u * a1.y;
        if (i === 0) o.moveTo(x, y); else o.lineTo(x, y);
      }
      o.lineCap = "square";
      o.strokeStyle = `rgba(${s.farbe},${0.65 * blass})`; o.lineWidth = 8; o.stroke();
      o.strokeStyle = `rgba(255,255,255,${blass})`; o.lineWidth = 3; o.stroke(); break;
    }
    case "blitz": {
      const t = s.alter, an = t < 0.07 || (t > 0.12 && t < 0.19) || (t > 0.26 && t < 0.31);
      if (an && s.pfad) {
        o.beginPath(); s.pfad.forEach((p, i) => (i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y)));
        o.lineJoin = "miter"; o.strokeStyle = `rgba(${s.farbe},0.75)`; o.lineWidth = 7; o.stroke();
        o.strokeStyle = "#fff"; o.lineWidth = 2.5; o.stroke();
      }
      const glanz = o.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.w);
      glanz.addColorStop(0, `rgba(${s.farbe},${0.55 * (1 - a)})`); glanz.addColorStop(1, `rgba(${s.farbe},0)`);
      o.fillStyle = glanz; o.fillRect(s.x - s.w, s.y - s.w, s.w * 2, s.w * 2); break;
    }
  }
  o.restore();
}

interface Zustand { los: boolean; eingerastet: boolean; da: boolean; gescrollt: boolean; aufpralle: number; punktWeg: boolean[]; kacheln: Kachel[] | null; platz: HTMLElement | null }

export default function KartenZiehen({ karten, brett, gesicht, sprache, onLos, onGelandet, onFertig }: {
  /** die gezogenen Karten in Zugreihenfolge */
  karten: string[];
  /** das Duellbrett: darin Brettmitte, Stapelzähler und Handplätze */
  brett: RefObject<HTMLElement | null>;
  /** Vorderseite einer Karte, genau wie in der Hand */
  gesicht(id: string): ReactNode;
  sprache: Sprache;
  onLos(id: string): void;
  onGelandet(id: string): void;
  onFertig(): void;
}) {
  const de = sprache === "de";
  // Die Szene läuft mit den Karten vom Start; spätere Änderungen der Props ändern sie nicht mehr
  const [liste] = useState(() => karten.map(id => { const k = karteMit(id); return { id, sterne: k?.sterne ?? 1, klasse: k?.klasse ?? "beast" }; }));
  const [bildUrl] = useState(() => (typeof document === "undefined" ? null : rueckseite()?.toDataURL() ?? null));
  const unten = useRef<HTMLCanvasElement>(null), oben = useRef<HTMLCanvasElement>(null), knopf = useRef<HTMLButtonElement>(null);
  const huellen = useRef<(HTMLDivElement | null)[]>([]), dreher = useRef<(HTMLDivElement | null)[]>([]), steine = useRef<(HTMLDivElement | null)[]>([]);
  const rueck = useRef({ onLos, onGelandet, onFertig });
  useEffect(() => { rueck.current = { onLos, onGelandet, onFertig }; });
  const vorbei = useRef(false);
  const beenden = useRef(() => { if (vorbei.current) return; vorbei.current = true; rueck.current.onFertig(); });
  const start = useRef(0);

  useEffect(() => {
    const fertig = beenden.current;
    const ruhig = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (ruhig || liste.length === 0) { fertig(); return; }
    const u = unten.current?.getContext("2d") ?? null, o = oben.current?.getContext("2d") ?? null;
    const bild = rueckseite();
    const plan = ziehPlan(liste.map(k => k.sterne));
    const tempo = plan.tempo;
    const zustand: Zustand[] = liste.map(() => ({ los: false, eingerastet: false, da: false, gescrollt: false, aufpralle: 0, punktWeg: Array(PUNKTE).fill(false), kacheln: null, platz: null }));
    const teile: Teil[] = [], striche: Strich[] = [];
    const wurzel = brett.current;
    const mitte = (): Punkt => {
      const b = (wurzel?.querySelector<HTMLElement>("[data-brett]") ?? wurzel)?.getBoundingClientRect();
      if (!b) return { x: innerWidth / 2, y: innerHeight / 2 };
      return { x: klemm(b.left + b.width / 2, 90, innerWidth - 90), y: klemm(b.top + b.height / 2, 110, innerHeight - 110) };
    };
    const stapel = (m: Punkt): Punkt => {
      const s = wurzel?.querySelector<HTMLElement>('[data-stapel="0"]')?.getBoundingClientRect();
      return s ? { x: s.left + s.width / 2, y: s.top + s.height / 2 } : { x: m.x - 220, y: innerHeight - 60 };
    };
    const platzVon = (i: number): HTMLElement | null => {
      const z = zustand[i];
      if (!z.platz?.isConnected) z.platz = [...(wurzel?.querySelectorAll<HTMLElement>("[data-hand]") ?? [])].find(e => e.dataset.hand === liste[i].id) ?? null;
      return z.platz;
    };
    let dpr = 1;
    const leinwand = () => {
      dpr = window.devicePixelRatio || 1;
      for (const c of [unten.current, oben.current]) {
        if (!c) continue;
        const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      }
      for (const g of [u, o]) if (g) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.imageSmoothingEnabled = false; }
    };

    let raf = 0, letzte = 0;
    start.current = performance.now();
    const bild2 = (jetzt: number) => {
      const t = (jetzt - start.current) / 1000, dt = Math.min(0.05, Math.max(0, (jetzt - (letzte || jetzt)) / 1000));
      letzte = jetzt;
      leinwand();
      const m = mitte();

      plan.takte.forEach((tk, i) => {
        const k = liste[i], z = zustand[i], h = huellen.current[i], dr = dreher.current[i], st = steine.current[i];
        if (!h || !dr || !st || t < tk.start) return;
        if (!z.los) { z.los = true; rueck.current.onLos(k.id); }
        const platz = platzVon(i);
        if (!platz || z.da) return;
        const r = platz.getBoundingClientRect(), w = r.width, hh = r.height;
        const ziel = { x: r.left + w / 2, y: r.top + hh / 2 }, lande = { x: ziel.x, y: ziel.y - FALL_HOEHE };

        // 1. Bauen: Kacheln fliegen vom Stapel zur Mitte
        if (t < tk.wackeln) {
          h.style.visibility = "hidden";
          if (!o) return;
          z.kacheln ??= kacheln(w, hh);
          const von = stapel(m);
          for (const kc of z.kacheln) {
            const weg = kachelWeg(kc, t - tk.start, tempo);
            if (weg <= 0) continue;
            const s = aus(weg);
            const zk = { x: m.x + (kc.x + kc.w / 2 - w / 2) * MITTE_SKALA, y: m.y + (kc.y + kc.h / 2 - hh / 2) * MITTE_SKALA };
            for (const [ds, al] of [[0.1, 0.55], [0.2, 0.28]] as const) {
              if (s <= ds || s >= 1) continue;
              const q = bogen(von, zk, s - ds, kc.hub, kc.seite);
              o.fillStyle = `rgba(251,191,36,${al})`; o.fillRect(Math.round(q.x) - 2, Math.round(q.y) - 2, 4, 4);
            }
            const p = bogen(von, zk, s, kc.hub, kc.seite), sk = (0.35 + 0.65 * s) * MITTE_SKALA;
            o.save(); o.translate(Math.round(p.x), Math.round(p.y)); o.rotate((kc.drehung * (1 - s) ** 2 * Math.PI) / 180);
            if (bild) o.drawImage(bild, (kc.x / w) * BILD_B, (kc.y / hh) * BILD_H, (kc.w / w) * BILD_B, (kc.h / hh) * BILD_H, (-kc.w * sk) / 2, (-kc.h * sk) / 2, kc.w * sk, kc.h * sk);
            else { o.fillStyle = "#4c1d95"; o.fillRect((-kc.w * sk) / 2, (-kc.h * sk) / 2, kc.w * sk, kc.h * sk); }
            o.restore();
          }
          return;
        }
        if (!z.eingerastet) {
          z.eingerastet = true;
          const bw = w * MITTE_SKALA, bh = hh * MITTE_SKALA;
          striche.push({ art: "blende", x: m.x - bw / 2, y: m.y - bh / 2, w: bw, h: bh, alter: 0, leben: 0.22, farbe: "" });
          strahl(teile, 12, m.x, m.y, "punkt", ["#ffffff", "#fde68a"], { v: [120, 260], leben: [0.2, 0.4], s: [2, 3], reib: 3, streu: bw * 0.35 });
        }
        if (t >= tk.ende) { z.da = true; h.style.visibility = "hidden"; rueck.current.onGelandet(k.id); return; }
        h.style.visibility = "visible";
        h.style.width = `${w}px`; h.style.height = `${hh}px`;

        if (!z.gescrollt && t >= tk.punkte - 0.1) { z.gescrollt = true; platz.scrollIntoView?.({ block: "nearest", inline: "nearest" }); }
        // 2. Wackeln und Aufdecken in der Mitte, dahinter ein Schein nach Sternen
        let x = m.x, y = m.y, dreh = 0, sx = MITTE_SKALA, sy = MITTE_SKALA, winkel = 0;
        if (t < tk.drehen) { const wk = wackeln(k.sterne, t - tk.wackeln, tempo); x += wk.x; y += wk.y; dreh = wk.dreh; }
        else if (t < tk.flug) { const d = drehen(t - tk.drehen, tempo); winkel = d.winkel; sx = sy = MITTE_SKALA * (1 + 0.1 * d.heben); y -= 6 * d.heben; }
        else if (t < tk.fallen) {
          // 3. auf dem Bogen zur Hand
          winkel = 180;
          const f = fahrt(t - tk.flug, tempo), p = bogen(m, lande, f);
          x = p.x; y = p.y; sx = sy = MITTE_SKALA + (1 - MITTE_SKALA) * f;
          dreh = Math.sin(Math.PI * f) * 8 * Math.sign(lande.x - m.x || 1);
          if (Math.random() < 0.8) strahl(teile, 1, x, y, "punkt", ["#fde68a", "#ffffff"], { v: [10, 40], leben: [0.2, 0.35], s: [2, 3], streu: w * 0.3 });
        } else {
          // 4. fallen und springen, mit Staub; beim ersten Aufprall Ausbruch und Sternstein
          winkel = 180;
          const fa = fallen(t - tk.fallen, tempo);
          x = ziel.x; y = ziel.y - fa.hoehe; sx = sy = 1;
          while (z.aufpralle < fa.aufpralle) {
            z.aufpralle++;
            staub(teile, [16, 7, 3][z.aufpralle - 1] ?? 0, ziel.x, ziel.y + hh / 2, w);
            if (z.aufpralle === 1) ausbrechen(AUSBRUCH[k.klasse], { x: r.left, y: r.top, w, h: hh }, teile, striche);
          }
          if (fa.aufpralle > 0) {
            const q = [0, 0.09, 0.05, 0.025][Math.min(3, fa.aufpralle)] * Math.exp(-fa.seit * 22);
            sy = 1 - q; sx = 1 + q * 0.7; y += (hh * q) / 2;
          }
        }
        h.style.transform = `translate(${x - w / 2}px, ${y - hh / 2}px) rotate(${dreh}deg) scale(${sx}, ${sy})`;
        dr.style.transform = `rotateY(${winkel}deg)`;
        const sg = stein(t - tk.aufprall);
        st.style.opacity = String(sg.sicht);
        st.style.transform = `scale(${sg.skala})`;

        if (u && t < tk.flug + 0.15) {
          const an = klemm((t - tk.wackeln) / 0.1) * (1 - klemm((t - tk.punkte) / (tk.flug - tk.punkte + 0.15)));
          const [farbe, staerke] = GLANZ[k.sterne] ?? GLANZ[1];
          const rad = Math.max(w, hh) * MITTE_SKALA * 0.95;
          const dunkel = u.createRadialGradient(m.x, m.y, rad * 0.3, m.x, m.y, rad * 1.7);
          dunkel.addColorStop(0, `rgba(12,8,28,${0.38 * an})`); dunkel.addColorStop(1, "rgba(12,8,28,0)");
          u.fillStyle = dunkel; u.fillRect(m.x - rad * 1.7, m.y - rad * 1.7, rad * 3.4, rad * 3.4);
          const puls = t < tk.drehen ? 0.8 + 0.2 * Math.sin(t * 40) : 1;
          const schein = u.createRadialGradient(m.x, m.y, 0, m.x, m.y, rad);
          schein.addColorStop(0, `rgba(${farbe},${staerke * an * puls})`); schein.addColorStop(1, `rgba(${farbe},0)`);
          u.fillStyle = schein; u.fillRect(m.x - rad, m.y - rad, rad * 2, rad * 2);
          if (k.sterne >= 3) {
            u.save(); u.translate(m.x, m.y); u.rotate(t * 0.8); u.fillStyle = `rgba(${farbe},${0.22 * an})`;
            for (let j = 0; j < 8; j++) { u.rotate(Math.PI / 4); u.beginPath(); u.moveTo(0, 0); u.lineTo(rad * 1.5, -9); u.lineTo(rad * 1.5, 9); u.fill(); }
            u.restore();
          }
        }

        // Wegweiser: zehn goldene Punkte auf dem Bogen, die Karte nimmt sie im Vorbeifahren mit
        if (u && t >= tk.punkte) {
          const f = t >= tk.flug ? fahrt(t - tk.flug, tempo) : 0;
          for (let j = 0; j < PUNKTE; j++) {
            const tj = tk.punkte + punktZeit(j, tempo);
            if (t < tj || z.punktWeg[j]) continue;
            const sj = punktOrt(j), p = bogen(m, lande, sj);
            if (f >= sj) {
              z.punktWeg[j] = true;
              strahl(teile, 3, p.x, p.y, "punkt", ["#fde68a", "#fbbf24"], { v: [40, 110], leben: [0.15, 0.3], s: [2, 3], reib: 3 });
              continue;
            }
            const auf = klemm((t - tj) / 0.08), g = Math.round(6 * (0.5 + 0.5 * aus(auf)) + 3 * Math.sin(Math.PI * auf));
            const px = Math.round(p.x - g / 2), py = Math.round(p.y - g / 2);
            u.fillStyle = "#78350f"; u.fillRect(px - 1, py - 1, g + 2, g + 2);
            u.fillStyle = "#fbbf24"; u.fillRect(px, py, g, g);
            u.fillStyle = "#fef3c7"; u.fillRect(px, py, 2, 2);
          }
        }
      });

      // Teilchen und Striche
      for (let i = teile.length - 1; i >= 0; i--) {
        const p = teile[i];
        p.alter += dt;
        if (p.alter >= p.leben) { teile.splice(i, 1); continue; }
        const r = Math.exp(-p.reib * dt);
        p.vx *= r; p.vy = p.vy * r + p.g * dt;
        if (p.art === "flocke") p.vx += Math.sin(p.alter * 9 + p.phase) * 60 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (o) maleTeil(o, p);
      }
      for (let i = striche.length - 1; i >= 0; i--) {
        const s = striche[i];
        s.alter += dt;
        if (s.alter >= s.leben) { striche.splice(i, 1); continue; }
        if (o) maleStrich(o, s);
      }
      if ((t >= plan.dauer && teile.length === 0 && striche.length === 0) || t > plan.dauer + 1.5) { fertig(); return; }
      raf = requestAnimationFrame(bild2);
    };
    raf = requestAnimationFrame(bild2);
    const taste = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); fertig(); } };
    window.addEventListener("keydown", taste);
    // Die Handreihe zeigt die neuen Plätze (sie liegen am Ende und sind bei voller Hand oft hinausgerollt)
    for (const i of [liste.length - 1, 0]) platzVon(i)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    // Knopf oben rechts im Brett (zu Rundenbeginn ist es leer), im Bild gehalten
    const b = (wurzel?.querySelector<HTMLElement>("[data-brett]") ?? wurzel)?.getBoundingClientRect();
    if (knopf.current && b) { knopf.current.style.right = `${Math.max(12, innerWidth - b.right + 8)}px`; knopf.current.style.top = `${Math.max(12, b.top + 8)}px`; }
    knopf.current?.focus({ preventScroll: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", taste); };
  }, [brett, liste]);

  if (typeof document === "undefined") return null;
  const namen = liste.map(k => text(karteMit(k.id)?.name, sprache)).join(", ");
  return createPortal(
    // Klick irgendwo überspringt (nicht in der ersten Viertelsekunde, damit ein Doppelklick auf »Nächste Runde« nichts verschluckt)
    <div className="fixed inset-0 z-40 cursor-pointer" onClick={() => { if (performance.now() - start.current > 250) beenden.current(); }}>
      <canvas ref={unten} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      {liste.map((k, i) => (
        <div key={k.id} ref={el => { huellen.current[i] = el; }} aria-hidden className="pointer-events-none absolute left-0 top-0"
          style={{ visibility: "hidden", perspective: 800, transformOrigin: "50% 50%", willChange: "transform" }}>
          <div ref={el => { dreher.current[i] = el; }} className="relative h-full w-full" style={{ transformStyle: "preserve-3d" }}>
            <div className="absolute inset-0 rounded-xl"
              style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", imageRendering: "pixelated", backgroundSize: "100% 100%",
                backgroundImage: bildUrl ? `url(${bildUrl})` : "linear-gradient(135deg, #4c1d95, #2e1065)", boxShadow: "0 6px 14px rgba(0,0,0,.35)" }} />
            <div className="absolute inset-0" inert style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>{gesicht(k.id)}</div>
          </div>
          {/* Sternstein über den Sternen der Karte */}
          <div ref={el => { steine.current[i] = el; }} className="absolute -right-1 -top-2 flex h-5 w-5 items-center justify-center" style={{ opacity: 0 }}>
            <span className="absolute inset-0.5 rotate-45 border-2" style={{ background: "#f59e0b", borderColor: "#78350f", boxShadow: "0 0 6px #fde68a" }} />
            <span className="relative text-[11px] font-black leading-none" style={{ color: "#451a03" }}>{k.sterne}</span>
          </div>
        </div>
      ))}
      <canvas ref={oben} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      <button ref={knopf} type="button" className="btn-secondary absolute text-sm shadow-lg" style={{ right: 16, top: 16 }}
        title={de ? "Überspringen (Klick irgendwo oder Esc)" : "Skip (click anywhere or Esc)"}
        onClick={e => { e.stopPropagation(); beenden.current(); }}>
        ⏭ {de ? "Überspringen" : "Skip"}
      </button>
      <span className="sr-only" role="status">
        {de ? `Du ziehst ${liste.length} ${liste.length === 1 ? "Karte" : "Karten"} nach: ${namen}.` : `You draw ${liste.length} ${liste.length === 1 ? "card" : "cards"}: ${namen}.`}
      </span>
    </div>,
    document.body,
  );
}
