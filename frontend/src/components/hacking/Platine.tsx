"use client";
/**
 * Die Platine: ein Mainboard von oben, auf dem ein Daten-Käfer entlang der Leiterbahnen fährt.
 * Die Kamera folgt dem Käfer dicht über dem Board; im Hintergrund pulsieren Datentürme und Wellen
 * (Parallaxe), über den Bahnen laufen Energieschübe. An den Anschlüssen (Pads) der Bauteile
 * startet der Käfer das jeweilige Hacking-Spiel.
 */
import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { SPIELE, type Spiel, type SpielId } from "@/lib/hacking/spiele";
import {
  baue, BAUTEILE, BREITE, HOEHE, kamera, nachbarIn, PADS, richtungVon, START, weg, weglaenge, XS, YS, ZELLE_B, ZELLE_H,
  type PKnoten, type Richtung,
} from "@/lib/hacking/platine";
import { zufall } from "@/lib/hacking/zufall";
import type { SimStand } from "@/lib/simStand";

const VB = 880, VH = 600;   // Bildausschnitt der Kamera (Weltkoordinaten)
const TEMPO = 470;          // Käfer-Geschwindigkeit in Einheiten pro Sekunde
const WINKEL: Record<Richtung, number> = { hoch: 0, rechts: 90, runter: 180, links: 270 };
const GEGEN: Record<Richtung, Richtung> = { hoch: "runter", runter: "hoch", links: "rechts", rechts: "links" };

const platine = baue();

/** Farbe einer Bahn je Gegend: Strom (gelb), Anschlüsse rechts (violett), sonst Cyan. */
const bahnFarbe = (x: number, y: number) => (x < 900 && y < 500 ? "#ffb62e" : x > 1900 ? "#a98bff" : y > 1200 ? "#3fa9ff" : "#19f0e6");

// ---------------------------------------------------------------- Bauteile (lokale Koordinaten 0..500 × 0..400)

const Schrift = ({ x, y, children, anker = "middle", gross = false }: { x: number; y: number; children: ReactNode; anker?: "start" | "middle" | "end"; gross?: boolean }) => (
  <text x={x} y={y} textAnchor={anker} fontSize={gross ? 17 : 13} fill="#8ff3ea" opacity={0.6} style={{ letterSpacing: ".12em" }}>{children}</text>
);

const Vrm = () => (
  <g>
    {[0, 1, 2].map(k => (
      <g key={k} transform={`translate(${100 + k * 112},130)`}>
        <rect width={88} height={88} rx={14} fill="#0b2a31" stroke="#ffb62e" strokeWidth={2.4} />
        <circle cx={44} cy={44} r={27} fill="none" stroke="#ffb62e" opacity={0.65} strokeWidth={2} />
        <circle cx={44} cy={44} r={14} fill="none" stroke="#ffb62e" opacity={0.45} />
        <path d="M14 44h60M44 14v60" stroke="#ffb62e" opacity={0.25} />
      </g>
    ))}
    {Array.from({ length: 7 }, (_, k) => (
      <g key={k} transform={`translate(${96 + k * 50},262)`}>
        <circle r={19} fill="#0d3138" stroke="#19f0e6" strokeWidth={2} /><path d="M-7 0h14" stroke="#19f0e6" strokeWidth={2} /><circle r={19} fill="none" stroke="#19f0e6" opacity={0.2} strokeWidth={8} />
      </g>
    ))}
    <rect x={90} y={308} width={330} height={32} rx={4} fill="#0a2329" stroke="#ffb62e" opacity={0.8} />
    {Array.from({ length: 16 }, (_, k) => <line key={k} x1={102 + k * 20} y1={312} x2={102 + k * 20} y2={336} stroke="#ffb62e" opacity={0.45} strokeWidth={3} />)}
    <Schrift x={250} y={104}>VRM · SPANNUNGSREGLER</Schrift>
  </g>
);

const Kuehlung = () => (
  <g>
    <rect x={80} y={90} width={340} height={250} rx={8} fill="#0a2329" stroke="#3fa9ff" strokeWidth={2} opacity={0.9} />
    {Array.from({ length: 17 }, (_, k) => <line key={k} x1={96 + k * 19} y1={98} x2={96 + k * 19} y2={332} stroke="#3fa9ff" opacity={0.28} strokeWidth={5} />)}
    <circle cx={250} cy={215} r={104} fill="#06161b" stroke="#3fa9ff" strokeWidth={3} />
    <g className="hx-rotor" style={{ ["--dauer" as string]: "2.2s" }}>
      {Array.from({ length: 7 }, (_, k) => <path key={k} d="M0 0 C 28 -20, 50 -60, 14 -92 C -10 -60, -12 -30, 0 0" transform={`translate(250,215) rotate(${k * (360 / 7)})`} fill="#3fa9ff" opacity={0.5} stroke="#9fd4ff" strokeWidth={1.5} />)}
    </g>
    <circle cx={250} cy={215} r={20} fill="#0d3138" stroke="#9fd4ff" strokeWidth={2} />
    {[[104, 118], [396, 118], [104, 312], [396, 312]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={7} fill="#06161b" stroke="#9fd4ff" />)}
    <Schrift x={250} y={366}>KÜHLER · LÜFTER</Schrift>
  </g>
);

const Ram = () => (
  <g>
    {[0, 1, 2].map(k => (
      <g key={k} transform={`translate(${64 + k * 150},104)`}>
        <rect width={74} height={262} rx={6} fill="#0b2a31" stroke="#8aa4ff" strokeWidth={2.2} />
        {Array.from({ length: 4 }, (_, c) => <rect key={c} x={12} y={26 + c * 52} width={50} height={36} rx={3} fill="#06161b" stroke="#8aa4ff" opacity={0.9} />)}
        <line x1={6} y1={250} x2={68} y2={250} stroke="#ffd166" strokeWidth={5} strokeDasharray="3 3" />
        <rect x={29} y={6} width={16} height={7} fill="#8aa4ff" opacity={0.6} />
      </g>
    ))}
    <Schrift x={250} y={386}>RAM · ARBEITSSPEICHER</Schrift>
  </g>
);

const BiosTpm = () => (
  <g>
    <g transform="translate(70,140)">
      <rect x={20} y={0} width={130} height={80} rx={4} fill="#0b2a31" stroke="#46ff7a" strokeWidth={2.2} />
      {Array.from({ length: 5 }, (_, k) => <g key={k}><rect x={32 + k * 24} y={-10} width={8} height={10} fill="#ffd166" /><rect x={32 + k * 24} y={80} width={8} height={10} fill="#ffd166" /></g>)}
      <circle cx={36} cy={16} r={5} fill="#46ff7a" opacity={0.8} /><text x={85} y={50} textAnchor="middle" fontSize={20} fill="#46ff7a" fontWeight={700}>BIOS</text>
    </g>
    <g transform="translate(290,150)">
      {Array.from({ length: 10 }, (_, k) => <rect key={k} x={(k % 5) * 22} y={Math.floor(k / 5) * 22} width={16} height={16} rx={3} fill="#0b2a31" stroke="#6ff6ff" strokeWidth={1.8} />)}
      <text x={55} y={74} textAnchor="middle" fontSize={15} fill="#6ff6ff">TPM</text>
    </g>
    <Schrift x={150} y={290}>FIRMWARE</Schrift><Schrift x={345} y={290}>SICHERHEIT</Schrift>
  </g>
);

const Anschluesse = () => (
  <g>
    <g transform="translate(70,110)">
      <rect width={120} height={96} rx={6} fill="#0b2a31" stroke="#ff9b3c" strokeWidth={2.4} />
      <rect x={18} y={22} width={84} height={56} rx={3} fill="#06161b" stroke="#ff9b3c" opacity={0.8} />
      {Array.from({ length: 8 }, (_, k) => <rect key={k} x={24 + k * 10} y={56} width={5} height={18} fill="#ffd166" />)}
      <circle cx={26} cy={10} r={4} fill="#46ff7a" className="hx-blink" /><circle cx={94} cy={10} r={4} fill="#ffb62e" className="hx-blink" style={{ animationDelay: "-1s" }} />
    </g>
    {[["#b583ff", 0], ["#46ff7a", 1], ["#ff4f9a", 2]].map(([c, k]) => <g key={String(k)} transform={`translate(${96 + Number(k) * 52},250)`}><circle r={20} fill="#0b2a31" stroke={String(c)} strokeWidth={3} /><circle r={8} fill="#02080b" /></g>)}
    {[0, 1].map(k => <rect key={k} x={250 + k * 70} y={120} width={56} height={72} rx={4} fill="#0b2a31" stroke="#19f0e6" opacity={0.85} strokeWidth={2} />)}
    <Schrift x={130} y={92}>LAN</Schrift><Schrift x={150} y={304}>AUDIO</Schrift><Schrift x={300} y={216}>USB</Schrift>
  </g>
);

const Cpu = () => (
  <g>
    <rect x={80} y={80} width={340} height={260} rx={10} fill="#0a2329" stroke="#19f0e6" strokeWidth={2.4} />
    {Array.from({ length: 12 }, (_, r) => Array.from({ length: 17 }, (_, c) => <circle key={`${r}${c}`} cx={98 + c * 19.5} cy={96 + r * 19.5} r={2.2} fill="#ffd166" opacity={0.32} />))}
    <rect x={140} y={128} width={220} height={164} rx={8} fill="#102f37" stroke="#8ff3ea" strokeWidth={3} />
    <rect x={170} y={152} width={160} height={116} rx={6} fill="#06161b" stroke="#19f0e6" opacity={0.9} />
    {Array.from({ length: 5 }, (_, k) => <g key={k}><line x1={188 + k * 32} y1={160} x2={188 + k * 32} y2={260} stroke="#19f0e6" opacity={0.35} /><line x1={176} y1={170 + k * 20} x2={324} y2={170 + k * 20} stroke="#19f0e6" opacity={0.35} /></g>)}
    <text x={250} y={222} textAnchor="middle" fontSize={34} fontWeight={800} fill="#19f0e6" style={{ letterSpacing: ".2em" }}>CPU</text>
    {[[100, 100], [400, 100], [100, 320], [400, 320]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={7} fill="#06161b" stroke="#9fd4ff" />)}
    <Schrift x={250} y={388}>CPU · RECHENWERK (ALU)</Schrift>
  </g>
);

const Chipsatz = () => (
  <g>
    <rect x={130} y={100} width={240} height={200} rx={8} fill="#0a2329" stroke="#ffb62e" strokeWidth={2.2} />
    {Array.from({ length: 11 }, (_, k) => <line key={k} x1={150 + k * 20} y1={112} x2={150 + k * 20} y2={288} stroke="#ffb62e" opacity={0.25} strokeWidth={6} />)}
    <rect x={190} y={160} width={120} height={80} rx={4} fill="#06161b" stroke="#ffb62e" /><text x={250} y={208} textAnchor="middle" fontSize={22} fill="#ffb62e" fontWeight={700}>CHIPSATZ</text>
    {Array.from({ length: 6 }, (_, k) => <g key={k}><line x1={110} y1={120 + k * 30} x2={130} y2={120 + k * 30} stroke="#ffb62e" strokeWidth={3} /><line x1={370} y1={120 + k * 30} x2={390} y2={120 + k * 30} stroke="#ffb62e" strokeWidth={3} /></g>)}
    <Schrift x={250} y={80}>CHIPSATZ · VERKEHRSKNOTEN</Schrift>
  </g>
);

const Ssd = () => (
  <g>
    <rect x={70} y={130} width={360} height={90} rx={8} fill="#0b2a31" stroke="#7dff6a" strokeWidth={2.2} />
    {[0, 1, 2].map(k => <rect key={k} x={140 + k * 82} y={146} width={64} height={58} rx={4} fill="#06161b" stroke="#7dff6a" opacity={0.9} />)}
    <circle cx={92} cy={175} r={10} fill="#06161b" stroke="#7dff6a" /><rect x={400} y={140} width={22} height={70} fill="#ffd166" opacity={0.55} />
    {[0, 1, 2].map(k => <g key={k} transform={`translate(${96 + k * 100},270)`}><rect width={72} height={36} rx={4} fill="#0b2a31" stroke="#7dff6a" opacity={0.7} /><rect x={6} y={16} width={60} height={14} fill="#06161b" /></g>)}
    <Schrift x={250} y={110}>M.2 · MASSENSPEICHER</Schrift><Schrift x={250} y={338}>SATA</Schrift>
  </g>
);

const Pcie = ({ karte }: { karte: boolean }) => (
  <g>
    <rect x={50} y={300} width={400} height={44} rx={5} fill="#06161b" stroke="#39d0ff" strokeWidth={2.2} />
    {Array.from({ length: 24 }, (_, k) => <line key={k} x1={66 + k * 15.5} y1={308} x2={66 + k * 15.5} y2={336} stroke="#ffd166" opacity={0.45} strokeWidth={4} />)}
    {karte && (
      <g>
        <rect x={80} y={96} width={340} height={170} rx={10} fill="#0b2a31" stroke="#ff3fa8" strokeWidth={2.4} />
        {[190, 310].map(x => (
          <g key={x}>
            <circle cx={x} cy={181} r={56} fill="#06161b" stroke="#ff3fa8" strokeWidth={2} />
            <g className="hx-rotor" style={{ ["--dauer" as string]: "1.6s" }}>
              {Array.from({ length: 9 }, (_, k) => <path key={k} d="M0 0 C 14 -12, 26 -34, 8 -50 C -6 -34, -8 -16, 0 0" transform={`translate(${x},181) rotate(${k * 40})`} fill="#ff3fa8" opacity={0.5} />)}
            </g>
          </g>
        ))}
        <text x={250} y={116} textAnchor="middle" fontSize={15} fill="#ff3fa8" fontWeight={700}>GPU</text>
      </g>
    )}
    <Schrift x={250} y={376}>PCIe · STEUERKARTE</Schrift>
  </g>
);

const Batterie = () => (
  <g>
    <circle cx={250} cy={190} r={74} fill="#0b2a31" stroke="#c8ff3c" strokeWidth={2.4} />
    <circle cx={250} cy={190} r={52} fill="none" stroke="#c8ff3c" opacity={0.4} />
    <text x={250} y={196} textAnchor="middle" fontSize={20} fill="#c8ff3c" fontWeight={700}>CR2032</text>
    <Schrift x={250} y={300}>CMOS-BATTERIE</Schrift>
  </g>
);

const Strom = () => (
  <g>
    <rect x={100} y={110} width={300} height={90} rx={6} fill="#0b2a31" stroke="#ffb62e" strokeWidth={2.4} />
    {Array.from({ length: 12 }, (_, k) => <g key={k}><rect x={112 + k * 24} y={124} width={16} height={22} rx={2} fill="#06161b" stroke="#ffb62e" opacity={0.85} /><rect x={112 + k * 24} y={158} width={16} height={22} rx={2} fill="#06161b" stroke="#ffb62e" opacity={0.85} /></g>)}
    <Schrift x={250} y={90}>24-POL-STROMANSCHLUSS</Schrift>
    <text x={250} y={260} textAnchor="middle" fontSize={44}>⚡</text>
  </g>
);

const ZELLEN: [number, number, ReactNode][] = [
  [0, 0, <Vrm key="v" />], [1, 0, <Kuehlung key="k" />], [2, 0, <Ram key="r" />], [3, 0, <BiosTpm key="b" />],
  [0, 1, <Anschluesse key="a" />], [1, 1, <Cpu key="c" />], [2, 1, <Chipsatz key="ch" />], [3, 1, <Ssd key="s" />],
  [0, 2, <Batterie key="ba" />], [1, 2, <Pcie key="p1" karte />], [2, 2, <Pcie key="p2" karte={false} />], [3, 2, <Strom key="st" />],
];

// ---------------------------------------------------------------- statische Platine

const WELT = (() => {
  const r = zufall(2077);
  const tuerme = Array.from({ length: 46 }, () => ({ x: -400 + r() * 3200, y: -300 + r() * 2200, w: 50 + r() * 130, d: 2.2 + r() * 3.4, v: r() * -4, lo: 0.3 + r() * 0.35, farbe: ["#19b9c4", "#2fe3da", "#7ff5ee"][Math.floor(r() * 3)] }));
  const wellen = Array.from({ length: 7 }, (_, i) => {
    const y0 = -100 + i * 280, amp = 50 + r() * 90, ph = r() * 6.28, f = 0.0028 + r() * 0.003;
    let d = "";
    for (let x = -400; x <= 2800; x += 28) d += `${x === -400 ? "M" : "L"}${x},${(y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph) * amp * 0.3).toFixed(0)} `;
    return { d, dauer: 8 + r() * 9, breite: 1.6 + r() * 2.2, farbe: i % 3 === 0 ? "#e9ffff" : "#36f0e6" };
  });
  const bohrungen = Array.from({ length: 160 }, () => ({ x: 40 + r() * (BREITE - 80), y: 40 + r() * (HOEHE - 80), r: 1.6 + r() * 1.6 }));
  return { tuerme, wellen, bohrungen };
})();

/** Tiefe unter dem Board: Datentürme von oben und leuchtende Wellen (laufen mit Parallaxe langsamer mit). */
const Tiefe = memo(function Tiefe() {
  return (
    <g>
      {WELT.tuerme.map((t, i) => (
        <g key={i} className="hx-turm" style={{ ["--dauer" as string]: `${t.d}s`, ["--vz" as string]: `${t.v}s`, ["--lo" as string]: t.lo }}>
          <rect x={t.x} y={t.y} width={t.w} height={t.w} fill={t.farbe} opacity={0.22} />
          <rect x={t.x + t.w * 0.18} y={t.y + t.w * 0.18} width={t.w * 0.64} height={t.w * 0.64} fill="none" stroke={t.farbe} strokeWidth={2} opacity={0.6} />
          <rect x={t.x + t.w * 0.38} y={t.y + t.w * 0.38} width={t.w * 0.24} height={t.w * 0.24} fill={t.farbe} opacity={0.5} />
        </g>
      ))}
      <g opacity={0.8}>
        {WELT.wellen.map((w, i) => <path key={i} d={w.d} className="hx-welle" stroke={w.farbe} strokeWidth={w.breite} style={{ ["--dauer" as string]: `${w.dauer}s` }} />)}
      </g>
    </g>
  );
});

const Brett = memo(function Brett() {
  const welt = WELT;

  const bahnen = platine.kanten.map((k, n) => {
    const p = platine.knoten.get(k.a)!, q = platine.knoten.get(k.b)!;
    const farbe = bahnFarbe((p.x + q.x) / 2, (p.y + q.y) / 2);
    const dx = p.x === q.x ? 1 : 0, dy = p.y === q.y ? 1 : 0; // Querversatz
    return { k, p, q, farbe, dx, dy, dauer: 1.6 + ((n * 37) % 17) / 6, rueck: n % 3 === 0 };
  });

  return (
    <g>
      {/* Das Board */}
      <g className="hx-board">
        <rect x={-16} y={-16} width={BREITE + 32} height={HOEHE + 32} rx={34} fill="#02161b" stroke="#19f0e6" strokeWidth={3} opacity={0.96} />
        <rect x={0} y={0} width={BREITE} height={HOEHE} rx={24} fill="url(#hx-pcb)" opacity={0.93} />
        <g fill="#0b3d45">{welt.bohrungen.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r} />)}</g>
        {[[50, 50], [BREITE - 50, 50], [50, HOEHE - 50], [BREITE - 50, HOEHE - 50]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={20} fill="#02080b" stroke="#ffd166" strokeWidth={3} /><circle cx={x} cy={y} r={8} fill="#0b3d45" /></g>)}
        <text x={BREITE / 2} y={HOEHE - 52} textAnchor="middle" fontSize={26} fill="#8ff3ea" opacity={0.35} style={{ letterSpacing: ".5em" }}>TT · CYBERBOARD · REV 2077</text>

        {/* Signalwellen über das Board */}
        <g opacity={0.22}>{welt.wellen.slice(0, 3).map((w, i) => <path key={i} d={w.d} className="hx-welle" stroke={w.farbe} strokeWidth={2} style={{ ["--dauer" as string]: `${w.dauer * 1.4}s`, transform: "translateY(300px)" }} />)}</g>

        {/* Bauteile */}
        {ZELLEN.map(([i, j, kind]) => <g key={`${i}${j}`} transform={`translate(${XS[i]},${YS[j]})`}>{kind}</g>)}

        {/* Leiterbahnen: drei parallele Spuren, darauf Energieschübe */}
        {bahnen.map(({ k, p, q, farbe, dx, dy, dauer, rueck }) => (
          <g key={k.id}>
            <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={farbe} strokeWidth={18} opacity={0.1} strokeLinecap="round" />
            {[-8, 0, 8].map((o, n) => (
              <g key={o}>
                <line x1={p.x + o * dx} y1={p.y + o * dy} x2={q.x + o * dx} y2={q.y + o * dy} stroke="#0c4a54" strokeWidth={4.5} strokeLinecap="round" />
                <line x1={p.x + o * dx} y1={p.y + o * dy} x2={q.x + o * dx} y2={q.y + o * dy} stroke={farbe} strokeWidth={n === 1 ? 3.2 : 2.2} className="hx-burst"
                  style={{ ["--dauer" as string]: `${dauer + n * 0.55}s`, animationDirection: (rueck !== (n === 2)) ? "reverse" : "normal", animationDelay: `${-n * 0.7}s` }} />
              </g>
            ))}
          </g>
        ))}
        {[...platine.knoten.values()].filter(k => !k.spiel).map(k => (
          <g key={k.id}><circle cx={k.x} cy={k.y} r={15} fill="#04181d" stroke="#19f0e6" strokeWidth={2.4} opacity={0.95} /><circle cx={k.x} cy={k.y} r={5} fill="#19f0e6" className="hx-blink" /></g>
        ))}
      </g>
    </g>
  );
});

// ---------------------------------------------------------------- Anschlüsse

function Pad({ sp, k, stand, aktiv, onKlick }: { sp: Spiel; k: PKnoten; stand: SimStand; aktiv: boolean; onKlick: () => void }) {
  const info = PADS[sp.id];
  const cx = XS[info.zelle[0]] + ZELLE_B / 2, cy = YS[info.zelle[1]] + ZELLE_H / 2;
  const waagerecht = info.kante.startsWith("H");
  const dy = cy > k.y ? 1 : -1, dx = cx > k.x ? 1 : -1;
  const st = stand.spiele[sp.id];
  const best = st?.best ?? 0;
  const [lx, ly, anker]: [number, number, "start" | "middle" | "end"] = waagerecht ? [k.x, k.y + dy * 56, "middle"] : [k.x + dx * 40, k.y + 2, dx > 0 ? "start" : "end"];
  const ly2 = waagerecht ? (dy > 0 ? ly + 20 : ly) : ly + 20;
  const lyTitel = waagerecht && dy < 0 ? ly - 20 : ly;
  return (
    <g className="hx-knoten" role="button" tabIndex={0} aria-label={`${sp.titel} – ${sp.kurz}. Vorbild: ${sp.vorbild}`}
      onClick={onKlick} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onKlick(); } }}>
      <circle cx={k.x} cy={k.y} r={aktiv ? 40 : 34} fill={sp.farbe} opacity={0.12} className={aktiv ? "hx-blink" : undefined} />
      <g filter="url(#hx-bloom)">
        <circle cx={k.x} cy={k.y} r={25} fill="#04181d" stroke={sp.farbe} strokeWidth={3} />
        <circle cx={k.x} cy={k.y} r={31} fill="none" stroke={sp.farbe} strokeWidth={1.4} strokeDasharray="5 6" opacity={0.7} />
      </g>
      <text x={k.x} y={k.y + 9} textAnchor="middle" fontSize={26}>{sp.icon}</text>
      <text x={lx} y={lyTitel} textAnchor={anker} fontSize={19} fontWeight={800} fill={sp.farbe} stroke="#02080b" strokeWidth={5} paintOrder="stroke" style={{ letterSpacing: ".03em" }}>{sp.titel.toUpperCase()}</text>
      <text x={lx} y={ly2} textAnchor={anker} fontSize={14} fill="#d9fffb" stroke="#02080b" strokeWidth={4} paintOrder="stroke">{sp.vorbild}{best > 0 ? `  ★ ${best}` : ""}{(st?.runden ?? 0) > 0 ? " ✔" : ""}</text>
    </g>
  );
}

// ---------------------------------------------------------------- Käfer

function Kaefer() {
  return (
    <g filter="url(#hx-bloom)">
      <circle r={34} fill="#19f0e6" opacity={0.1} className="hx-blink" />
      {[-1, 1].map(s => [-9, 2, 13].map((y, n) => (
        <path key={`${s}${n}`} d={`M${s * 8},${y} l${s * 14},${n === 1 ? 4 : n === 0 ? -9 : 9} l${s * 7},${n === 1 ? 0 : n === 0 ? -5 : 5}`} stroke="#19f0e6" strokeWidth={2.4} fill="none" strokeLinecap="round" className="hx-bein" style={{ animationDelay: `${(n + (s > 0 ? 1 : 0)) * -0.12}s` }} />
      )))}
      <ellipse cx={0} cy={3} rx={12} ry={17} fill="#06242b" stroke="#19f0e6" strokeWidth={2.6} />
      <circle cx={0} cy={-15} r={8} fill="#06242b" stroke="#19f0e6" strokeWidth={2.4} />
      <circle cx={-3.4} cy={-17} r={2.2} fill="#ff3b5c" /><circle cx={3.4} cy={-17} r={2.2} fill="#ff3b5c" />
      <path d="M-3,-22 l-6,-10 M3,-22 l6,-10" stroke="#19f0e6" strokeWidth={2} strokeLinecap="round" />
      <path d="M-6 0h12M-6 8h12" stroke="#19f0e6" opacity={0.6} strokeWidth={1.6} />
      <circle cx={0} cy={4} r={4} fill="#e9ffff" className="hx-blink" />
    </g>
  );
}

// ---------------------------------------------------------------- Hauptkomponente

export default function Platine({ stand, onOpen, start }: { stand: SimStand; onOpen: (id: SpielId) => void; start?: SpielId | null }) {
  const startId = start && platine.knoten.has(start) ? start : START;
  const svg = useRef<SVGSVGElement>(null);
  const bug = useRef<SVGGElement>(null);
  const bugDreh = useRef<SVGGElement>(null);
  const tiefe = useRef<SVGGElement>(null);
  const vorne = useRef<SVGGElement>(null);
  const routeLinie = useRef<SVGPolylineElement>(null);
  const miniBug = useRef<SVGCircleElement>(null);
  const miniKam = useRef<SVGRectElement>(null);
  const feld = useRef<HTMLDivElement>(null);
  const [halt, setHalt] = useState<string | null>(startId);
  const haltRef = useRef<string | null>(startId);

  const s = useRef({
    a: startId, b: null as string | null, t: 0, kopf: "runter" as Richtung, winkel: 180,
    route: [] as string[], gehalten: [] as Richtung[], cam: { x: 0, y: 0 },
  });

  const setzeHalt = useCallback((id: string | null) => { if (haltRef.current !== id) { haltRef.current = id; setHalt(id); } }, []);

  const fahre = useCallback((id: string) => {
    const z = s.current;
    z.gehalten = [];
    if (!z.b) {
      z.route = weg(platine, z.a, id);
    } else {
      const A = platine.knoten.get(z.a)!, B = platine.knoten.get(z.b)!;
      const L = Math.abs(A.x - B.x) + Math.abs(A.y - B.y);
      const vor = L * (1 - z.t) + weglaenge(platine, z.b, weg(platine, z.b, id));
      const zurueck = L * z.t + weglaenge(platine, z.a, weg(platine, z.a, id));
      if (zurueck < vor) { [z.a, z.b] = [z.b, z.a]; z.t = 1 - z.t; z.kopf = richtungVon(platine.knoten.get(z.a)!, platine.knoten.get(z.b!)!); }
      z.route = weg(platine, z.b!, id);
    }
    if (haltRef.current && z.route.length) setzeHalt(null);
  }, [setzeHalt]);

  // Bewegung, Kamera, Parallaxe: alles direkt am DOM, damit React nicht je Bild neu rechnet
  useEffect(() => {
    const z = s.current;
    const k0 = platine.knoten.get(z.a)!;
    z.cam = kamera(k0, VB, VH);
    let letzte = performance.now();
    let id = 0;
    const bild = (jetzt: number) => {
      const dt = Math.min(0.05, (jetzt - letzte) / 1000);
      letzte = jetzt;
      // Umkehren mitten auf der Bahn
      const halte = z.gehalten[z.gehalten.length - 1];
      if (z.b && !z.route.length && halte && halte === GEGEN[z.kopf]) {
        [z.a, z.b] = [z.b, z.a]; z.t = 1 - z.t; z.kopf = halte;
      }
      let rest = TEMPO * dt;
      let guard = 0;
      while (rest > 0 && guard++ < 20) {
        if (!z.b) {
          let ziel: string | null = null;
          if (z.route.length) ziel = z.route.shift()!;
          else if (halte) ziel = nachbarIn(platine, z.a, halte);
          if (!ziel) break;
          z.b = ziel; z.t = 0; z.kopf = richtungVon(platine.knoten.get(z.a)!, platine.knoten.get(ziel)!);
          setzeHalt(null);
        }
        const A = platine.knoten.get(z.a)!, B = platine.knoten.get(z.b)!;
        const L = Math.abs(A.x - B.x) + Math.abs(A.y - B.y);
        const bis = L * (1 - z.t);
        if (rest >= bis) { rest -= bis; z.a = z.b; z.b = null; z.t = 0; } else { z.t += rest / L; rest = 0; }
      }
      if (!z.b) {
        const weiter = z.route.length > 0 || (halte && nachbarIn(platine, z.a, halte));
        if (!weiter) setzeHalt(z.a);
      }
      // Weltposition und Drehung
      const A = platine.knoten.get(z.a)!, B = z.b ? platine.knoten.get(z.b)! : A;
      const x = A.x + (B.x - A.x) * z.t, y = A.y + (B.y - A.y) * z.t;
      let d = WINKEL[z.kopf] - z.winkel;
      d = ((d + 540) % 360) - 180;
      z.winkel += d * Math.min(1, dt * 16);
      bug.current?.setAttribute("transform", `translate(${x.toFixed(1)},${y.toFixed(1)})`);
      bugDreh.current?.setAttribute("transform", `rotate(${z.winkel.toFixed(1)})`);
      // Kamera folgt weich
      const ziel = kamera({ x, y }, VB, VH);
      const f = 1 - Math.exp(-dt * 5);
      z.cam.x += (ziel.x - z.cam.x) * f; z.cam.y += (ziel.y - z.cam.y) * f;
      svg.current?.setAttribute("viewBox", `${z.cam.x.toFixed(1)} ${z.cam.y.toFixed(1)} ${VB} ${VH}`);
      tiefe.current?.setAttribute("transform", `translate(${(z.cam.x * 0.45).toFixed(1)},${(z.cam.y * 0.45).toFixed(1)})`);
      vorne.current?.setAttribute("transform", `translate(${(-z.cam.x * 0.35).toFixed(1)},${(-z.cam.y * 0.35).toFixed(1)})`);
      if (routeLinie.current) {
        const pts = z.route.length || z.b ? [[x, y], ...(z.b ? [[B.x, B.y]] : []), ...z.route.map(r => { const q = platine.knoten.get(r)!; return [q.x, q.y]; })] : [];
        routeLinie.current.setAttribute("points", pts.map(p => p.join(",")).join(" "));
      }
      miniBug.current?.setAttribute("cx", x.toFixed(0)); miniBug.current?.setAttribute("cy", y.toFixed(0));
      miniKam.current?.setAttribute("x", z.cam.x.toFixed(0)); miniKam.current?.setAttribute("y", z.cam.y.toFixed(0));
      id = requestAnimationFrame(bild);
    };
    id = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(id);
  }, [setzeHalt]);

  useEffect(() => { feld.current?.focus({ preventScroll: true }); }, []);

  const taste = (e: React.KeyboardEvent, runter: boolean) => {
    const m: Record<string, Richtung> = { ArrowUp: "hoch", w: "hoch", W: "hoch", ArrowDown: "runter", s: "runter", S: "runter", ArrowLeft: "links", a: "links", A: "links", ArrowRight: "rechts", d: "rechts", D: "rechts" };
    const r = m[e.key];
    if (r) {
      e.preventDefault();
      const z = s.current;
      if (runter) { if (!z.gehalten.includes(r)) { z.gehalten.push(r); z.route = []; if (!z.b) { const nb = nachbarIn(platine, z.a, r); if (nb) z.route = [nb]; } } } else z.gehalten = z.gehalten.filter(x => x !== r);
      return;
    }
    if (runter && (e.key === "Enter" || e.key === " " || e.key === "e" || e.key === "E") && haltRef.current && platine.knoten.get(haltRef.current)?.spiel && e.target === e.currentTarget) {
      e.preventDefault();
      onOpen(platine.knoten.get(haltRef.current)!.spiel!);
    }
  };
  const richtung = (r: Richtung) => { const z = s.current; z.route = []; z.gehalten = [r]; if (!z.b) { const nb = nachbarIn(platine, z.a, r); if (nb) z.route = [nb]; } setTimeout(() => { s.current.gehalten = s.current.gehalten.filter(x => x !== r); }, 260); };

  const hier = halt ? platine.knoten.get(halt) : null;
  const spielHier = hier?.spiel ? SPIELE.find(q => q.id === hier.spiel) : null;
  const bauteil = spielHier ? BAUTEILE[PADS[spielHier.id].bauteil] : null;
  const gesamtBest = stand.spiele[spielHier?.id ?? ""]?.best ?? 0;

  return (
    <div className="flex flex-col gap-3">
      <div ref={feld} tabIndex={0} className="hx-platine relative outline-none" onKeyDown={e => taste(e, true)} onKeyUp={e => taste(e, false)}
        aria-label="Die Platine: Mit den Pfeiltasten oder WASD fährt der Daten-Käfer über die Leiterbahnen, ein Klick auf ein Spiel fährt dorthin, E oder Enter startet es.">
        <svg ref={svg} viewBox={`0 0 ${VB} ${VH}`} className="hx-netz" role="group" aria-label="Mainboard von oben mit sechzehn Spielen" onMouseDown={() => feld.current?.focus({ preventScroll: true })}>
          <defs>
            <filter id="hx-bloom" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <filter id="hx-bloom-stark" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="8" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <linearGradient id="hx-pcb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#06303a" /><stop offset="0.5" stopColor="#05242c" /><stop offset="1" stopColor="#042027" /></linearGradient>
          </defs>
          <g ref={tiefe}><Tiefe /></g>
          <Brett />
          <polyline ref={routeLinie} fill="none" stroke="#ffffff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" className="hx-paket" opacity={0.85} filter="url(#hx-bloom)" />
          {SPIELE.map(sp => <Pad key={sp.id} sp={sp} k={platine.knoten.get(sp.id)!} stand={stand} aktiv={halt === sp.id} onKlick={() => fahre(sp.id)} />)}
          <g ref={bug}><g ref={bugDreh}><Kaefer /></g></g>
          <g ref={vorne} className="hx-vorne" pointerEvents="none" fill="#bffcf7">
            {Array.from({ length: 22 }, (_, i) => { const r = zufall(i * 91 + 7); return <circle key={i} cx={r() * 3000 - 300} cy={r() * 2000 - 200} r={3 + r() * 10} className="hx-blink" style={{ animationDelay: `${-r() * 4}s` }} opacity={0.14 + r() * 0.16} />; })}
          </g>
        </svg>
        <div className="hx-vignette" aria-hidden />
        <svg className="hx-mini" viewBox={`0 0 ${BREITE} ${HOEHE}`} aria-hidden>
          <rect x={0} y={0} width={BREITE} height={HOEHE} rx={30} fill="#02161b" stroke="#19f0e6" strokeWidth={14} />
          {platine.kanten.map(k => { const p = platine.knoten.get(k.a)!, q = platine.knoten.get(k.b)!; return <line key={k.id} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#19f0e6" strokeWidth={14} opacity={0.5} />; })}
          {SPIELE.map(sp => { const k = platine.knoten.get(sp.id)!; return <circle key={sp.id} cx={k.x} cy={k.y} r={36} fill={sp.farbe} />; })}
          <rect ref={miniKam} width={VB} height={VH} fill="none" stroke="#fff" strokeWidth={12} opacity={0.8} />
          <circle ref={miniBug} r={52} fill="#ff3b5c" stroke="#fff" strokeWidth={10} />
        </svg>
      </div>

      <div className="hx-box p-3 flex flex-col gap-2 min-h-24" role="status" style={spielHier ? { ["--hx" as string]: spielHier.farbe } : undefined}>
        {spielHier && bauteil ? (
          <>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="hx-mono font-black hx-glow uppercase">{spielHier.icon} {spielHier.titel}</span>
              <span className="hx-mono text-xs opacity-70">{bauteil.name}{gesamtBest > 0 ? ` · ★ ${gesamtBest}` : ""}</span>
              <button className="hx-btn ml-auto" onClick={() => onOpen(spielHier.id)}>▶ Starten (E)</button>
            </div>
            <p className="text-sm opacity-90">{spielHier.kurz}. <span className="opacity-75">Bauteil: {bauteil.info}</span></p>
          </>
        ) : (
          <p className="hx-mono text-sm opacity-80">Du bist ein Daten-Käfer auf einer Platine. Fahre mit Pfeiltasten oder WASD über die Leiterbahnen – oder klicke auf einen Anschluss – und halte an einem Bauteil, um dort ein Hacking-Spiel zu starten.</p>
        )}
      </div>

      <div className="flex gap-1 justify-center sm:hidden" role="group" aria-label="Steuerkreuz">
        {([["hoch", "↑"], ["links", "←"], ["runter", "↓"], ["rechts", "→"]] as [Richtung, string][]).map(([r, t]) => <button key={r} className="hx-btn px-5" onPointerDown={() => richtung(r)} aria-label={r}>{t}</button>)}
      </div>
    </div>
  );
}
