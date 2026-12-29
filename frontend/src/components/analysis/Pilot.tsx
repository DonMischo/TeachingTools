"use client";
/** Spiel »Ableitungs-Pilot«: Der Steuerknüppel ist f′ (auf der dritten Strecke f″), geflogen wird f. */
import { useEffect, useRef, useState } from "react";
import { usePfad, Wahl } from "@/components/bausteine/oberstufe/Lernpfad";
import { flaeche, useTakt } from "@/components/bausteine/useTakt";
import { fliege, flugPunkte, LAENGE, RING_RADIUS, starte, STRECKEN, type Flug, type Strecke } from "@/lib/analysis/spiele";
import { z } from "@/lib/bausteine/zahlen";

const HOCH = 7;
function zeichne(c: HTMLCanvasElement | null, s: Strecke, f: Flug, stick: number, zeit: number, fertig: boolean) {
  const a = flaeche(c);
  if (!a) return;
  const { g, b, h } = a, oben = h * 0.68, m = oben / HOCH, links = fertig ? 0 : Math.max(0, Math.min(LAENGE - b / m, f.x - (b * 0.28) / m)), mx = fertig ? b / LAENGE : m;
  const X = (x: number) => (x - links) * mx, Y = (y: number) => oben - y * m;
  const himmel = g.createLinearGradient(0, 0, 0, oben); himmel.addColorStop(0, "#1e3a8a"); himmel.addColorStop(0.55, "#60a5fa"); himmel.addColorStop(1, "#fed7aa");
  g.fillStyle = himmel; g.fillRect(0, 0, b, oben);
  g.fillStyle = "rgba(255,244,214,.9)"; g.beginPath(); g.arc(b * 0.82, oben * 0.62, 22, 0, 7); g.fill();
  // Bergketten und Wolken ziehen verschieden schnell vorbei
  for (const [k, hh, farbe, w] of [[0.25, 0.42, "#6d7fb3", 1.3], [0.5, 0.28, "#4b6a8f", 2.1], [0.8, 0.15, "#2f5d57", 3.3]] as const) {
    g.fillStyle = farbe; g.beginPath(); g.moveTo(0, oben);
    for (let p = 0; p <= b; p += 6) { const x = p / m + links * k; g.lineTo(p, oben - oben * hh * (0.55 + 0.25 * Math.sin(x * w) + 0.2 * Math.sin(x * w * 2.3 + 1) * Math.cos(x * 0.7))); }
    g.lineTo(b, oben); g.fill();
  }
  g.fillStyle = "rgba(255,255,255,.75)";
  for (let i = 0; i < 9; i++) { const x = ((i * 3.7 - links * 0.6 + 40) % 33) * m - 80, y = oben * (0.1 + ((i * 0.37) % 0.4)); for (const [dx, dy, r] of [[0, 0, 15], [17, 4, 12], [-17, 5, 11], [6, -8, 12]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); } }
  // Kondensstreifen
  g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 3; g.beginPath();
  f.spur.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke();
  if (fertig) { g.setLineDash([7, 6]); g.strokeStyle = "#fde047"; g.beginPath(); for (let x = 0; x <= LAENGE; x += 0.1) g.lineTo(X(x), Y(s.f(x))); g.stroke(); g.setLineDash([]); }
  const ring = (i: number, vorn: boolean) => {
    const t = f.getroffen[i], x = X(s.ringe[i]), y = Y(s.f(s.ringe[i])); g.lineWidth = 6; g.strokeStyle = t === null ? "#fbbf24" : t ? "#4ade80" : "#f87171";
    g.beginPath(); g.ellipse(x, y, 11, RING_RADIUS * m, 0, vorn ? -Math.PI / 2 : Math.PI / 2, vorn ? Math.PI / 2 : (3 * Math.PI) / 2); g.stroke();
  };
  s.ringe.forEach((_, i) => ring(i, false));
  if (!fertig) {
    g.save(); g.translate(X(f.x), Y(f.y)); g.rotate(-Math.atan(f.m));
    g.fillStyle = "#e11d48"; g.beginPath(); g.moveTo(-26, -3); g.lineTo(-35, -20); g.lineTo(-24, -20); g.lineTo(-11, -5); g.fill();
    g.fillStyle = "#f8fafc"; g.beginPath(); g.ellipse(0, 0, 31, 8.5, 0, 0, 7); g.fill(); g.fillStyle = "#0f172a"; g.beginPath(); g.ellipse(12, -5, 8, 4.5, 0.1, 0, 7); g.fill();
    g.fillStyle = "#be123c"; g.beginPath(); g.moveTo(9, 1); g.lineTo(-11, 17); g.lineTo(-17, 17); g.lineTo(-7, 1); g.fill();
    g.strokeStyle = "rgba(226,232,240,.8)"; g.lineWidth = 3; g.beginPath(); const p = 13 * Math.sin(zeit * 40); g.moveTo(32, -p); g.lineTo(32, p); g.stroke(); g.restore();
  }
  s.ringe.forEach((_, i) => ring(i, true));
  // Instrument: was der Pilot gerade steuert
  const u0 = oben + 6, uh = h - u0 - 6, um = u0 + uh / 2, U = (v: number) => um - (v / (s.max * 1.1)) * (uh / 2);
  g.fillStyle = "#0b1220"; g.fillRect(0, oben, b, h - oben); g.strokeStyle = "#334155"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, um); g.lineTo(b, um); g.stroke();
  g.fillStyle = "#cbd5e1"; g.font = "700 13px system-ui"; g.fillText(`${s.stick}(x)`, 8, u0 + 14);
  if (fertig) { const ziel = s.stick === "f′" ? s.d : s.dd; g.strokeStyle = "#fde047"; g.setLineDash([6, 5]); g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= LAENGE; x += 0.1) g.lineTo(X(x), U(ziel(x))); g.stroke(); g.setLineDash([]); }
  g.strokeStyle = "#fb7185"; g.lineWidth = 2.5; g.beginPath();
  if (s.stick === "f′") f.spur.forEach(([x, , mm], i) => (i ? g.lineTo(X(x), U(mm)) : g.moveTo(X(x), U(mm))));
  g.stroke();
  if (!fertig) { g.fillStyle = "#fb7185"; g.beginPath(); g.arc(X(f.x), U(stick), 6, 0, 7); g.fill(); }
}

export default function Pilot() {
  const { spielEnde, best } = usePfad();
  const [nr, setNr] = useState<"1" | "2" | "3">("1"), s = STRECKEN[Number(nr) - 1];
  const [phase, setPhase] = useState<"bereit" | "fliegt" | "fertig">("bereit"), [stick, setStick] = useState(0), [punkte, setPunkte] = useState(0);
  const bild = useRef<HTMLCanvasElement>(null), flug = useRef<Flug>(starte(s)), knueppel = useRef(0), zeit = useRef(0), taste = useRef(0);
  const setze = (v: number) => { knueppel.current = Math.max(-s.max, Math.min(s.max, v)); setStick(knueppel.current); };
  const bereit = (k: Strecke) => { flug.current = starte(k); knueppel.current = k.stick === "f′" ? k.d(0) : k.dd(0); setStick(knueppel.current); setPhase("bereit"); };
  useEffect(() => { bereit(s); }, [s]);
  useTakt(dt => {
    zeit.current += dt;
    if (phase === "fliegt") {
      if (taste.current) setze(knueppel.current + taste.current * dt * s.max * 1.6);
      flug.current = fliege(s, flug.current, knueppel.current, dt);
      if (flug.current.x >= LAENGE) {
        const p = flugPunkte(flug.current); setPunkte(p); setPhase("fertig");
        // Die erste Strecke allein bringt höchstens 70 Punkte: Für mehr muss man weiter hinaus
        spielEnde("pilot", Math.round(p * [0.7, 0.9, 1][s.id - 1]), `Pilot ${s.name}: ${p} % der Ringe`);
      }
    }
    zeichne(bild.current, s, flug.current, knueppel.current, zeit.current, phase === "fertig");
  });
  const steuer = (k: string, v: number) => { if (k === "ArrowUp" || k === "w") { taste.current = v; return true; } if (k === "ArrowDown" || k === "s") { taste.current = -v; return true; } return false; };
  const zeiger = (e: React.PointerEvent<HTMLCanvasElement>) => { if (phase !== "fliegt") return; const r = e.currentTarget.getBoundingClientRect(); setze((1 - (2 * (e.clientY - r.top)) / r.height) * s.max * 1.15); };
  return <div className="flex flex-col gap-3">
    <Wahl label="Strecke" wert={nr} setze={setNr} von={STRECKEN.map(k => [String(k.id) as "1", `${k.id}. ${k.name} (Stick = ${k.stick})`] as const)} />
    <p className="text-sm">{s.stick === "f′" ? "Oben am Bildrand heißt steil hinauf, die Mitte ist waagerecht, unten geht es hinab. Du steuerst nicht die Höhe, sondern die Steigung." : "Jetzt steuerst du die Krümmung: Der Stick ändert die Steigung. Wer erst im Gipfel gegensteuert, ist zu spät dran."} Mit der Maus, dem Finger oder den Pfeiltasten.</p>
    <canvas ref={bild} tabIndex={0} role="img" aria-label={`Flugstrecke ${s.name}, Steuerung mit Pfeiltasten`} className="h-[min(60vh,460px)] w-full rounded-xl" style={{ touchAction: "none", cursor: "ns-resize" }}
      onPointerMove={zeiger} onPointerDown={zeiger} onKeyDown={e => { if (steuer(e.key, 1)) e.preventDefault(); }} onKeyUp={e => { steuer(e.key, 0); }} />
    <div className="flex flex-wrap items-center gap-3">
      {phase !== "fliegt" && <button type="button" className="btn-primary" onClick={() => { bereit(s); setPhase("fliegt"); bild.current?.focus(); }}>{phase === "fertig" ? "Noch einmal fliegen" : "Start"}</button>}
      <span className="font-bold tabular-nums">{s.stick} = {z(stick)}</span>
      {phase === "fertig" && <p role="status"><b>{flug.current.getroffen.filter(Boolean).length} von {s.ringe.length} Ringen.</b> {punkte === 100 ? "Perfekter Flug!" : `Gelb gestrichelt siehst du f und darunter das ideale ${s.stick}. Wo lag dein Stick daneben?`} Bestwert: {best.pilot ?? 0} Punkte.</p>}
    </div>
    <p className="text-xs text-muted">Punkte: Rundflug bis 70, Alpen bis 90, Kunstflug bis 100.</p>
  </div>;
}
