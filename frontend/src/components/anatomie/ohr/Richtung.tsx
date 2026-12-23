"use client";
/** Blatt »Richtung«: Eine Schallquelle um den Kopf ziehen und sehen, welches Ohr den Schall zuerst bekommt. */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Blatt, Werte, zahl } from "@/components/anatomie/auge/bedienung";
import { male } from "@/components/anatomie/Leinwand";
import { usePixelMass } from "@/components/anatomie/usePixelMass";
import { useSimMelden } from "@/hooks/useSimStand";
import { laufzeit } from "@/lib/anatomie/ohr/hoeren";
import { useKlang } from "@/lib/anatomie/ohr/klang";
import { OHR_LINKS, OHR_RECHTS, zeichneKopf } from "./bilder";
import { gemerkt, useTakt } from "./buehne";
import { B, H, punkt } from "./fahrt";

const MX = B / 2, MY = H / 2, RADIUS = 105;
const ZEITLUPE = 2000, PAUSE = 0.6, OHRABSTAND = 0.175;   // m
const GLOCKE = ["...##...", "..####..", "..####..", ".######.", ".######.", "########", "...##..."];
const RICHTUNGEN = [["links", -70], ["vorn", 0], ["rechts", 70]] as const;
const RUNDEN = 5;
const wuerfle = () => Math.floor(Math.random() * RICHTUNGEN.length);

function bild(winkel: number, uhr: number, quelle: boolean) {
  const farben = new Uint8ClampedArray(B * H * 4);
  const kopf = gemerkt("kopf", zeichneKopf);
  const x0 = MX - kopf.breite / 2, y0 = MY - kopf.hoehe / 2;
  for (let i = 0; i < kopf.breite * kopf.hoehe; i++) {
    if (!kopf.farben[i * 4 + 3]) continue;
    const x = x0 + (i % kopf.breite), y = y0 + Math.floor(i / kopf.breite);
    if (y >= 0 && y < H) farben.set(kopf.farben.subarray(i * 4, i * 4 + 4), (y * B + x) * 4);
  }
  if (!quelle) return farben;
  const a = (winkel * Math.PI) / 180;
  const sx = MX + RADIUS * Math.sin(a), sy = MY - RADIUS * Math.cos(a);
  const dt = laufzeit(winkel);
  // Der Ring läuft im selben Maßstab wie der Kopf: Bildpunkte je gezeigter Sekunde.
  const ring = (343 * (OHR_RECHTS[0] - OHR_LINKS[0])) / OHRABSTAND / ZEITLUPE;
  const ohren = [OHR_LINKS, OHR_RECHTS].map(([x, y]) => [x0 + x, y0 + y]);
  // Das nähere Ohr erreicht der Ring direkt, das andere um die Laufzeit später.
  const nah = Math.min(...ohren.map(([x, y]) => Math.hypot(x - sx, y - sy))) / ring;
  const wann = [nah + Math.max(0, dt) * ZEITLUPE, nah + Math.max(0, -dt) * ZEITLUPE];
  const t = uhr % (Math.max(...wann) + PAUSE);
  for (let k = 0; k < 3; k++) {
    const r = (t - k * 0.25) * ring;
    if (r <= 0) continue;
    for (let w = 0; w < 6.29; w += 1 / r) punkt(farben, B, sx + r * Math.cos(w), sy + r * Math.sin(w), [190, 225, 255], 1, 0.6 - k * 0.15);
  }
  ohren.forEach(([x, y], n) => {
    if (t < wann[n] || t >= wann[n] + 0.3) return;
    for (let dy = -9; dy <= 9; dy++) {
      for (let dx = -9; dx <= 9; dx++) {
        const d = Math.hypot(dx, dy);
        if (d < 6 || (d < 9.5 && (dx + dy) % 2 === 0)) punkt(farben, B, x + dx, y + dy, [253, 230, 138], 1, 0.85 - d * 0.05);
      }
    }
  });
  GLOCKE.forEach((zeile, y) => [...zeile].forEach((z, x) => {
    if (z === "#") punkt(farben, B, sx - 8 + x * 2, sy - 7 + y * 2, [250, 204, 21], 2);
  }));
  return farben;
}

export default function Richtung() {
  const melden = useSimMelden();
  const klang = useKlang();
  const [winkel, setWinkel] = useState(60);
  const [uhr, setUhr] = useState(0);
  const [quiz, setQuiz] = useState<{ runde: number; richtig: number; gesucht: number; rueck: string } | null>(null);
  const { ref, cssBreite } = usePixelMass(B, 3);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const laeuft = quiz !== null && quiz.runde < RUNDEN;

  // Der nächste Klick kommt kurz nach der Antwort; beim Verlassen nicht mehr.
  const warte = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(warte.current), []);

  const takt = useTakt(dt => setUhr(u => u + dt));
  const zeichne = (el: HTMLCanvasElement | null) => { canvas.current = el; male(el, bild(winkel, uhr, !laeuft), B, H); };

  const drehe = (w: number) => { setWinkel(((((Math.round(w) + 180) % 360) + 360) % 360) - 180); setUhr(0); };
  const zeigen = (e: PointerEvent) => {
    if (e.type === "pointermove" && !e.buttons) return;
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture?.(e.pointerId);
    const r = canvas.current!.getBoundingClientRect(), m = r.width / B || 1;
    drehe((Math.atan2((e.clientX - r.left) / m - MX, MY - (e.clientY - r.top) / m) * 180) / Math.PI);
  };
  const taste = (e: KeyboardEvent) => {
    const s = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
    if (!s) return;
    e.preventDefault();
    drehe(winkel + s);
  };

  const ms = Math.abs(laufzeit(winkel)) * 1000;
  const ablesung = ms < 0.005
    ? `von ${Math.abs(winkel) < 90 ? "vorn" : "hinten"}: gleichzeitig`
    : `${winkel > 0 ? "Rechtes" : "Linkes"} Ohr ${zahl(ms, 2)} ms früher`;

  const hoere = (n: number) => klang.klicks(laufzeit(RICHTUNGEN[n][1]));
  const beginne = () => {
    const n = wuerfle();
    setQuiz({ runde: 0, richtig: 0, gesucht: n, rueck: "" });
    hoere(n);
  };
  const rate = (n: number) => {
    if (!quiz) return;
    const ok = n === quiz.gesucht, richtig = quiz.richtig + (ok ? 1 : 0), runde = quiz.runde + 1;
    const gesucht = wuerfle();
    setQuiz({ runde, richtig, gesucht, rueck: ok ? "Richtig!" : `Das war ${RICHTUNGEN[quiz.gesucht][0]}.` });
    if (runde < RUNDEN) warte.current = setTimeout(() => hoere(gesucht), 600);
    else melden.geloest("richtung", richtig >= 4, `Richtung gehört: ${richtig} von ${RUNDEN}`);
  };

  return (
    <Blatt bild={(
      <div ref={takt}>
        <div ref={ref} className="w-full min-w-0">
          <div className="rounded-2xl overflow-hidden flex justify-center" style={{ background: "#1b2233" }}>
            <canvas ref={zeichne} width={B} height={H} tabIndex={0} role="slider"
              aria-label="Schallquelle um den Kopf drehen (ziehen oder Pfeiltasten)"
              aria-valuemin={-180} aria-valuemax={180} aria-valuenow={winkel} aria-valuetext={ablesung}
              onPointerDown={zeigen} onPointerMove={zeigen} onKeyDown={taste}
              className="block cursor-pointer select-none"
              style={{ width: cssBreite, height: (cssBreite * H) / B, imageRendering: "pixelated", touchAction: "none" }} />
          </div>
        </div>
        <p className="text-xs text-muted mt-2">Kopf von oben, die Nase zeigt nach oben. Ziehe die Glocke um den Kopf. Zum abgewandten Ohr muss der Schall um den Kopf herum, deshalb blinkt es erst kurz nach dem Ring.</p>
      </div>
    )}>
      {!laeuft && (
        <>
          <Werte werte={[["Wer hört zuerst?", ablesung], ["Zeitlupe", `1 : ${ZEITLUPE}`]]} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary min-h-10" onClick={() => klang.klicks(laufzeit(winkel))}>🎧 Mit Kopfhörern anhören</button>
            <button type="button" className="btn-primary min-h-10" onClick={beginne}>Von wo kam es?</button>
          </div>
        </>
      )}
      {laeuft && (
        <div className="space-y-2">
          <p className="text-sm font-bold">Runde {quiz.runde + 1} von {RUNDEN}: Von wo kam es? (mit Kopfhörern)</p>
          <div className="flex flex-wrap gap-2">
            {RICHTUNGEN.map(([name], n) => (
              <button key={name} type="button" className="btn-secondary min-h-10" onClick={() => rate(n)}>{name}</button>
            ))}
            <button type="button" className="chip min-h-10" onClick={() => hoere(quiz.gesucht)}>🔁 nochmal hören</button>
          </div>
        </div>
      )}
      {quiz && (
        <p role="status" className="text-sm">
          {quiz.rueck} {quiz.runde >= RUNDEN && `${quiz.richtig} von ${RUNDEN} richtig.`}
        </p>
      )}
      <p className="text-xs text-muted">Das ist kein Hörtest: Lautsprecher und Kopfhörer klingen verschieden.</p>
      <p className="text-sm text-muted">Hohe Töne sind am näheren Ohr außerdem lauter, weil der Kopf sie abschattet. Ob etwas von vorn oder hinten kommt, erkennt das Gehirn vor allem an der Form der Ohrmuschel.</p>
    </Blatt>
  );
}
