"use client";
/**
 * Die Platine: ein Mainboard von oben, auf dem ein Daten-Käfer entlang der Leiterbahnen fährt.
 * Die Kamera folgt dem Käfer dicht über dem Board; im Hintergrund pulsieren Datentürme und Wellen
 * (Parallaxe), über den Bahnen laufen Energieschübe. Auf einer zweiten Lage liegen Busse
 * (Speicherbus, DMI, PCIe, Stromschiene). An den Eingängen der Bauteile betritt der Käfer
 * deren Raum mit den Hacking-Spielen (Raum.tsx).
 */
import { memo, type ReactNode } from "react";
import { SPIELE } from "@/lib/hacking/spiele";
import {
  baue, BAUTEILE, BREITE, BUSSE, EINGAENGE, HOEHE, spieleIn, START, XS, YS, ZELLE_B, ZELLE_H,
  type BauteilId, type PKnoten,
} from "@/lib/hacking/platine";
import { markiere } from "@/lib/hacking/fortschritt";
import { zufall } from "@/lib/hacking/zufall";
import type { SimStand } from "@/lib/simStand";
import Fahrbahn from "./Fahrbahn";

const VB = 880, VH = 600;   // Bildausschnitt der Kamera (Weltkoordinaten)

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

  const bahnen = platine.kanten.filter(k => !k.bus).map((k, n) => {
    const p = platine.knoten.get(k.a)!, q = platine.knoten.get(k.b)!;
    const farbe = bahnFarbe((p.x + q.x) / 2, (p.y + q.y) / 2);
    const dx = p.x === q.x ? 1 : 0, dy = p.y === q.y ? 1 : 0; // Querversatz
    return { k, p, q, farbe, dx, dy, dauer: 1.6 + ((n * 37) % 17) / 6, rueck: n % 3 === 0 };
  });

  const busse = platine.kanten.filter(k => k.bus).map((k, n) => {
    const p = platine.knoten.get(k.a)!, q = platine.knoten.get(k.b)!;
    return { k, p, q, farbe: BUSSE.find(b => b.id === k.bus)?.farbe ?? "#ffd166", dx: p.x === q.x ? 1 : 0, dy: p.y === q.y ? 1 : 0, dauer: 1.2 + ((n * 29) % 13) / 8 };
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
        {[...platine.knoten.values()].filter(k => !k.bauteil && !k.bus).map(k => (
          <g key={k.id}><circle cx={k.x} cy={k.y} r={15} fill="#04181d" stroke="#19f0e6" strokeWidth={2.4} opacity={0.95} /><circle cx={k.x} cy={k.y} r={5} fill="#19f0e6" className="hx-blink" /></g>
        ))}

        {/* Obere Lage: Busse als breite Bänder mit vielen Adern, Durchkontaktierungen an den Ecken */}
        <g>
          {busse.map(({ k, p, q, farbe, dx, dy, dauer }) => (
            <g key={k.id}>
              <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#02080b" strokeWidth={30} opacity={0.75} strokeLinecap="round" />
              <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={farbe} strokeWidth={24} opacity={0.12} strokeLinecap="round" />
              {[-9, -4.5, 0, 4.5, 9].map(o => <line key={o} x1={p.x + o * dx} y1={p.y + o * dy} x2={q.x + o * dx} y2={q.y + o * dy} stroke={farbe} strokeWidth={1.6} opacity={0.55} />)}
              <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={farbe} strokeWidth={4} className="hx-burst" style={{ ["--dauer" as string]: `${dauer}s` }} />
            </g>
          ))}
          {[...platine.knoten.values()].filter(k => k.bus).map(k => (
            <g key={k.id}><circle cx={k.x} cy={k.y} r={13} fill="#02080b" stroke="#ffd166" strokeWidth={2.4} /><circle cx={k.x} cy={k.y} r={4.5} fill="#ffd166" /></g>
          ))}
          {BUSSE.filter(b => b.name).map(b => (
            <text key={b.id} x={b.schild[0]} y={b.schild[1]} textAnchor={b.id === "pcie16" ? "start" : "middle"} fontSize={15} fontWeight={800} fill={b.farbe} stroke="#02080b" strokeWidth={4} paintOrder="stroke" style={{ letterSpacing: ".18em" }}>{b.name.toUpperCase()}</text>
          ))}
        </g>
      </g>
    </g>
  );
});

// ---------------------------------------------------------------- Eingänge

function Eingang({ id, k, stand, aktiv, onKlick }: { id: BauteilId; k: PKnoten; stand: SimStand; aktiv: boolean; onKlick: () => void }) {
  const b = BAUTEILE[id], info = EINGAENGE[id];
  const cx = XS[info.zelle[0]] + ZELLE_B / 2, cy = YS[info.zelle[1]] + ZELLE_H / 2;
  const waagerecht = info.kante.startsWith("H");
  const dy = cy > k.y ? 1 : -1, dx = cx > k.x ? 1 : -1;
  const spiele = spieleIn(id);
  const gespielt = spiele.filter(s => (stand.spiele[s]?.runden ?? 0) > 0).length;
  const [lx, ly, anker]: [number, number, "start" | "middle" | "end"] = waagerecht ? [k.x + 46, k.y + dy * 52, "start"] : [k.x + dx * 46, k.y - 8, dx > 0 ? "start" : "end"];
  return (
    <g className="hx-knoten" role="button" tabIndex={0} aria-label={`${b.name} betreten – ${spiele.length} Spiele`}
      onClick={onKlick} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onKlick(); } }}>
      <rect x={k.x - 38} y={k.y - 38} width={76} height={76} rx={14} fill={b.farbe} opacity={aktiv ? 0.22 : 0.12} className={aktiv ? "hx-blink" : undefined} />
      <g filter="url(#hx-bloom)">
        <rect x={k.x - 28} y={k.y - 28} width={56} height={56} rx={10} fill="#04181d" stroke={b.farbe} strokeWidth={3} />
        <rect x={k.x - 34} y={k.y - 34} width={68} height={68} rx={13} fill="none" stroke={b.farbe} strokeWidth={1.4} strokeDasharray="5 6" opacity={0.7} />
      </g>
      <text x={k.x} y={k.y + 10} textAnchor="middle" fontSize={28}>{b.icon}</text>
      <text x={lx} y={ly} textAnchor={anker} fontSize={20} fontWeight={800} fill={b.farbe} stroke="#02080b" strokeWidth={5} paintOrder="stroke" style={{ letterSpacing: ".04em" }}>{b.kurz}</text>
      <text x={lx} y={ly + 19} textAnchor={anker} fontSize={14} fill="#d9fffb" stroke="#02080b" strokeWidth={4} paintOrder="stroke">{spiele.map(s => SPIELE.find(q => q.id === s)!.icon).join(" ")}  {gespielt}/{spiele.length}</text>
    </g>
  );
}

// ---------------------------------------------------------------- Hauptkomponente

const BAUTEIL_IDS = Object.keys(EINGAENGE) as BauteilId[];
const MINI = BAUTEIL_IDS.map(id => { const k = platine.knoten.get(id)!; return { x: k.x, y: k.y, farbe: BAUTEILE[id].farbe }; });
const VORNE = Array.from({ length: 22 }, (_, i) => { const r = zufall(i * 91 + 7); return <circle key={i} cx={r() * 3000 - 300} cy={r() * 2000 - 200} r={3 + r() * 10} className="hx-blink" fill="#bffcf7" style={{ animationDelay: `${-r() * 4}s` }} opacity={0.14 + r() * 0.16} />; });

export default function Platine({ stand, onRaum, start }: { stand: SimStand; onRaum: (id: BauteilId) => void; start?: BauteilId | null }) {
  const startId = start && platine.knoten.has(start) ? start : START;
  const betretbar = (id: string) => !!platine.knoten.get(id)?.bauteil;
  return (
    <Fahrbahn netz={platine} breite={BREITE} hoehe={HOEHE} vb={VB} vh={VH} luft={120} start={startId}
      label="Die Platine: Mit den Pfeiltasten oder WASD fährt der Daten-Käfer über Leiterbahnen und Busse, ein Klick auf ein Bauteil fährt dorthin, E oder Enter betritt es."
      tiefe={<Tiefe />} brett={<Brett />} vorne={VORNE} mini={MINI}
      betretbar={betretbar} onBetreten={id => onRaum(id as BauteilId)}
      onHalt={id => { if (id && platine.knoten.get(id)?.bus) markiere("bus"); }}
      ziele={(fahre, halt) => BAUTEIL_IDS.map(id => <Eingang key={id} id={id} k={platine.knoten.get(id)!} stand={stand} aktiv={halt === id} onKlick={() => fahre(id)} />)}
      info={halt => {
        const k = halt ? platine.knoten.get(halt) : null;
        const b = k?.bauteil ? BAUTEILE[k.bauteil] : null;
        const bus = k && !b ? BUSSE.find(x => x.name && platine.kanten.some(e => e.bus === x.id && (e.a === k.id || e.b === k.id))) : null;
        return (
          <div className="hx-box p-3 flex flex-col gap-2 min-h-24" role="status" style={b ? { ["--hx" as string]: b.farbe } : undefined}>
            {b && k?.bauteil ? (
              <>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="hx-mono font-black hx-glow uppercase">{b.icon} {b.name}</span>
                  <span className="hx-mono text-xs opacity-70">{spieleIn(k.bauteil).map(s => SPIELE.find(q => q.id === s)!.titel).join(" · ")}</span>
                  <button className="hx-btn ml-auto" onClick={() => onRaum(k.bauteil!)}>▶ Betreten (E)</button>
                </div>
                <p className="text-sm opacity-90">{b.info}</p>
              </>
            ) : bus ? (
              <p className="hx-mono text-sm opacity-85"><b style={{ color: bus.farbe }}>{bus.name}</b> – {bus.info}</p>
            ) : (
              <p className="hx-mono text-sm opacity-80">Du bist ein Daten-Käfer auf einer Platine. Fahre mit Pfeiltasten oder WASD über die Leiterbahnen und die breiten Busse – oder klicke auf ein Bauteil – und betritt es mit E. Drinnen warten seine Hacking-Spiele.</p>
            )}
          </div>
        );
      }} />
  );
}
