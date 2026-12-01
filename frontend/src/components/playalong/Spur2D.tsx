"use client";
/**
 * Play-Along: die Spuransicht in 2D (Canvas) — fürs Handy der Lernenden,
 * fürs Üben und als Beamer-Ersatz ohne WebGL.
 *
 * Noten fallen von oben auf die Trefferlinie. Mit einer einzigen Spur werden
 * sie riesig, damit man sie auf dem Pult liegend aus einem Meter Abstand
 * erkennt. Gezeichnet wird in jedem Bild direkt aus der gemeinsamen Uhr.
 */
import { useEffect, useRef, type MutableRefObject } from "react";
import type { Stueck } from "@/lib/playalong/typen";
import { stimmFarbe, zeichenAnzeige } from "@/lib/playalong/typen";
import { schlaegeSeit, sichtbar, taktstriche, type Index, type Transport } from "@/lib/playalong/zeit";

export interface Rueckmeldung { text: string; farbe: string; t: number; stimme: number }

export function Spur2D({ stueck, idx, transport, uhr, stimmen, vor = 4, rueckRef, className, onSchlag }: {
  stueck: Stueck;
  idx: Index;
  transport: Transport;
  uhr: () => number;
  /** welche Stimmen als Spalten (Index im Stück) */
  stimmen: number[];
  /** Schläge voraus sichtbar */
  vor?: number;
  rueckRef?: MutableRefObject<Rueckmeldung | null>;
  className?: string;
  /** bei jedem Schlag (Vibration, Lichtpuls) */
  onSchlag?: (schlag: number, eigenerEinsatz: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const daten = useRef({ stueck, idx, transport, uhr, stimmen, vor, onSchlag });
  daten.current = { stueck, idx, transport, uhr, stimmen, vor, onSchlag };

  useEffect(() => {
    const c = canvas.current!;
    const g = c.getContext("2d")!;
    let raf = 0;
    let letzter = -999;
    let puls = 0;
    const blitz = new Map<number, number>();
    const gezuendet = new Set<string>();
    let zuletzt = performance.now();

    const zeichne = () => {
      raf = requestAnimationFrame(zeichne);
      const { stueck: s, idx: ix, transport: tr, uhr: jetzt, stimmen: spalten, vor: V, onSchlag: schlagCb } = daten.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = c.clientWidth, H = c.clientHeight;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = performance.now();
      const dt = Math.min(0.05, (t - zuletzt) / 1000);
      zuletzt = t;

      const u = tr.laeuft ? schlaegeSeit(tr, jetzt()) : 0;
      const schlag = Math.floor(u + 1e-6);
      if (tr.laeuft && schlag !== letzter) {
        letzter = schlag;
        puls = schlag >= 0 && schlag % s.zaehler === 0 ? 1 : 0.65;
        const eigen = schlag >= 0 && sichtbar(s, ix, tr, schlag, 0.001, 0.001).some(n => spalten.includes(n.stimme));
        schlagCb?.(schlag, eigen);
      }
      puls = Math.max(0, puls - dt * 3);

      // Hintergrund
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0b0420");
      bg.addColorStop(0.7, "#1b0b3a");
      bg.addColorStop(1, "#06020f");
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      const trefferY = H * 0.8;
      const pxJe = (trefferY - 8) / V;
      const n = Math.max(1, spalten.length);
      const rand = Math.min(24, W * 0.03);
      const sw = (W - rand * 2) / n;
      const r = Math.min(sw * 0.36, pxJe * 0.42, n === 1 ? 110 : 56);

      // Spalten
      spalten.forEach((si, i) => {
        const x = rand + i * sw;
        const farbe = stimmFarbe(s.stimmen[si], si);
        const b = blitz.get(si) ?? 0;
        g.fillStyle = farbe + Math.round(18 + b * 50).toString(16).padStart(2, "0");
        g.fillRect(x + 3, 0, sw - 6, H);
        g.fillStyle = farbe + "aa";
        g.fillRect(x + 3, 0, 2, H);
        g.fillRect(x + sw - 5, 0, 2, H);
      });

      // Taktstriche
      g.font = `700 ${Math.max(11, Math.min(16, H * 0.025))}px system-ui, sans-serif`;
      g.textBaseline = "middle";
      for (const st of taktstriche(s, tr, u, V + 0.5, 1.2)) {
        const y = trefferY - st.du * pxJe;
        if (y < -10 || y > H) continue;
        g.fillStyle = st.schlag === 0 ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.1)";
        g.fillRect(rand, y - (st.schlag === 0 ? 1.5 : 0.5), W - rand * 2, st.schlag === 0 ? 3 : 1);
        if (st.schlag === 0) {
          g.fillStyle = "rgba(255,255,255,0.55)";
          g.textAlign = "left";
          g.fillText(String(st.takt + 1), 4, y - 10);
        }
      }

      // Trefferlinie
      g.shadowColor = "#c4b5fd";
      g.shadowBlur = 12 + puls * 30;
      g.fillStyle = `rgba(255,255,255,${0.6 + puls * 0.4})`;
      g.fillRect(rand, trefferY - 2, W - rand * 2, 4);
      g.shadowBlur = 0;
      spalten.forEach((si, i) => {
        const cx = rand + i * sw + sw / 2;
        const farbe = stimmFarbe(s.stimmen[si], si);
        const b = blitz.get(si) ?? 0;
        g.beginPath();
        g.arc(cx, trefferY, r * (1.05 + b * 0.35), 0, Math.PI * 2);
        g.lineWidth = 4 + b * 6;
        g.strokeStyle = farbe;
        g.shadowColor = farbe; g.shadowBlur = 10 + b * 40;
        g.stroke();
        g.shadowBlur = 0;
        blitz.set(si, Math.max(0, b - dt * 4));
      });

      // Noten
      const uSicht = Math.max(u, 0);
      for (const nt of sichtbar(s, ix, tr, uSicht, V + 0.5, 1)) {
        const i = spalten.indexOf(nt.stimme);
        if (i < 0) continue;
        const du = u < 0 ? nt.du - u : nt.du;
        const cx = rand + i * sw + sw / 2;
        const y = trefferY - du * pxJe;
        const anz = zeichenAnzeige(s.stimmen[nt.stimme].art, nt.note[1]);
        if (nt.laenge > 0.6) {
          const oben = y - nt.laenge * pxJe;
          g.fillStyle = anz.farbe + "55";
          const unten = Math.min(y, trefferY);
          if (unten > oben) roundRect(g, cx - r * 0.45, oben, r * 0.9, unten - oben, r * 0.45);
        }
        if (du < -0.6) continue;
        const vorbei = du < 0;
        const alpha = vorbei ? Math.max(0, 1 + du / 0.6) : 1;
        const nah = Math.max(0, 1 - Math.abs(du) / 1);
        const rr = r * (vorbei ? 1 + -du * 0.8 : 0.92 + nah * 0.12);
        g.globalAlpha = alpha;
        g.shadowColor = anz.farbe;
        g.shadowBlur = 14 + nah * 26;
        const grad = g.createRadialGradient(cx - rr * 0.3, y - rr * 0.35, rr * 0.1, cx, y, rr);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.35, anz.farbe);
        grad.addColorStop(1, anz.farbe);
        g.beginPath(); g.arc(cx, y, rr, 0, Math.PI * 2);
        g.fillStyle = grad; g.fill();
        g.shadowBlur = 0;
        g.lineWidth = Math.max(2, rr * 0.07); g.strokeStyle = "rgba(255,255,255,0.9)"; g.stroke();
        const emoji = /\p{Extended_Pictographic}/u.test(anz.icon);
        const fs = emoji ? rr * 1.05 : anz.icon.length <= 2 ? rr * 1.0 : rr * (2.2 / anz.icon.length);
        g.font = `900 ${fs}px system-ui, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        if (!emoji) { g.lineWidth = rr * 0.12; g.strokeStyle = "rgba(0,0,0,0.4)"; g.strokeText(anz.icon, cx, y + rr * 0.06); g.fillStyle = "#fff"; }
        g.fillText(anz.icon, cx, y + rr * 0.06);
        g.globalAlpha = 1;
        const key = `${nt.stimme}:${(uSicht + nt.du).toFixed(3)}`;
        if (tr.laeuft && u >= 0 && du <= 0 && du > -0.3 && !gezuendet.has(key)) {
          gezuendet.add(key);
          blitz.set(nt.stimme, 1);
        }
      }
      if (gezuendet.size > 300) [...gezuendet].slice(0, 200).forEach(k => gezuendet.delete(k));

      // Rückmeldung (Mittippen)
      const rm = rueckRef?.current;
      if (rm) {
        const alter = (t - rm.t) / 1000;
        if (alter < 0.7) {
          const i = Math.max(0, spalten.indexOf(rm.stimme));
          const cx = rand + i * sw + sw / 2;
          g.globalAlpha = 1 - alter / 0.7;
          g.font = `900 ${Math.max(22, r * 0.55)}px system-ui, sans-serif`;
          g.textAlign = "center";
          g.fillStyle = rm.farbe;
          g.shadowColor = rm.farbe; g.shadowBlur = 20;
          g.fillText(rm.text, cx, trefferY - r * 1.6 - alter * 40);
          g.shadowBlur = 0;
          g.globalAlpha = 1;
        }
      }

      // Vorzählen
      if (tr.laeuft && u < 0 && tr.vor) {
        const zahl = Math.ceil(-u);
        const f = -u - Math.floor(-u);
        g.globalAlpha = Math.min(1, 0.4 + f);
        g.font = `900 ${Math.min(W, H) * 0.35 * (0.8 + f * 0.3)}px system-ui, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#fff";
        g.shadowColor = "#a78bfa"; g.shadowBlur = 40;
        g.fillText(zahl <= tr.vor ? String(tr.vor - zahl + 1) : "", W / 2, H * 0.42);
        g.shadowBlur = 0;
        g.globalAlpha = 1;
      }
    };
    raf = requestAnimationFrame(zeichne);
    return () => cancelAnimationFrame(raf);
  }, [rueckRef]);

  return <canvas ref={canvas} className={className ?? "w-full h-full block"} />;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, h / 2));
  g.fill();
}
