"use client";
/**
 * Wassermodell — zwei gleich hohe Fässer: Ohne Antrieb herrscht Gleichgewicht.
 * Im linken Fass treibt eine Schiffschraube das Wasser (Quelle ≙ Batterie), durch
 * weite Rohre (Leiter) und Ventile (Widerstände) zur Turbine im rechten Fass, die
 * einen Bohrer dreht (Verbraucher ≙ Motor); das Rückrohr schließt den Kreis.
 * Die Bühne ist eine three.js-Szene (`wasserSzene.ts`, ohne WebGL: SVG); darüber
 * blendet ein Regler die elektrische Bedeutung ein. Gerechnet wird in
 * `lib/stromkreis/wasser.ts`.
 */
import { useEffect, useRef, useState } from "react";
import { GRENZE, rechne, type Aufbau, type WasserEinstellung } from "@/lib/stromkreis/wasser";
import { LAGE, WasserSzene, type Pkt, type WasserBild } from "./wasserSzene";

const { Y, RUECK, BODEN, PEGEL, FASS1, FASS2, SCHRAUBE_X, TURBINE_X, BOHRER_X, WERKSTUECK_Y, EINSP_X, PUMPE_Y } = LAGE;
const L1 = FASS1.x + FASS1.w;            // Auslass des linken Fasses
const R2 = FASS2.x;                      // Einlass des rechten Fasses
const X_BAT = FASS1.x + FASS1.w / 2;
const X_MOT = FASS2.x + FASS2.w / 2;
const Y_MITTE = (Y + RUECK) / 2;
const U_MAX = 12;

type Fokus = "strom" | "spannung" | "widerstand" | "verbraucher" | "einspeisung" | "spannungsfall" | "dimension" | "kreis" | "knoten";

const zahl = (x: number) => (Math.abs(x) < 0.005 ? "0" : x.toLocaleString("de-DE", { maximumFractionDigits: Math.abs(x) < 10 ? 2 : 1 }));
/** Druck in bar (Maßstab 0,1 bar ≙ 1 V). */
const bar = (phi: number) => `${zahl(phi / 10)} bar`;
const pfad = (p: Pkt[]) => p.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
/** Wasser: hell = wenig Druck, dunkel = viel Druck. */
const wasserFarbe = (phi: number) => `hsl(205 85% ${Math.round(76 - 42 * Math.min(1, Math.max(0, phi / U_MAX)))}%)`;
/** Wie im Schaltplan: grün = hohes Potenzial, rot = niedriges. */
const potFarbe = (phi: number, u: number) => `hsl(${Math.round(120 * Math.min(1, Math.max(0, u > 0 ? phi / u : 0)))} 75% 45%)`;
const ventilOffen = (r: number) => Math.min(1, Math.max(0.08, 1 - Math.log10(r) / 2.2));
const ohm = (x: number) => `${zahl(x)} Ω`;
/** Spannungsfall mit Vorzeichen: bei Rückspeisung steigt die Spannung (+). */
const fall = (u: number) => (u < -0.005 ? `+${zahl(-u)}` : `−${zahl(u)}`);
/** Strom mit Pfeil in Flussrichtung (rechts = Schraube → Bohrer im Hauptrohr). */
const fluss = (i: number, rechts: boolean) => (i < -1e-9 === rechts ? `← I = ${zahl(Math.abs(i))} A` : `I = ${zahl(Math.abs(i))} A →`);
/** Ventil-Regler: ganz links 0 Ω (ganz offen), sonst logarithmisch 0,4 … 100 Ω. */
const ventilAusRegler = (v: number) => (v <= -0.45 ? 0 : Math.round(10 ** v * 10) / 10);
const ventilZuRegler = (r: number) => (r <= 0 ? -0.5 : Math.log10(r));

interface Rohrstueck { key: string; pts: Pkt[]; phi: number; strom: number }

const VERSUCHE: { name: string; e: Partial<WasserEinstellung>; idee: string }[] = [
  { name: "Grundkreis", e: { aufbau: "einzeln", antrieb: 9, ventil1: 10, bohrer: 5, rohr: 3, geschlossen: true, einspeisung: 0 }, idee: "Die Schiffschraube drückt das Wasser durch den Kreis, die Turbine im zweiten Fass treibt den Bohrer. Dreh am Ventil: Je enger, desto weniger fließt — und desto langsamer bohrt es." },
  { name: "Schraube aus", e: { antrieb: 0, geschlossen: true }, idee: "Beide Fässer stehen gleich hoch: Gleichgewicht, nichts fließt. Erst die Schraube schafft einen Druckunterschied — so wie eine Batterie die Spannung." },
  { name: "Kreis offen", e: { antrieb: 9, geschlossen: false }, idee: "Das Rückrohr ist abgesperrt: Die Schraube dreht und drückt, aber nichts fließt — Turbine und Bohrer stehen. Genauso liegt an einem offenen Schalter die ganze Spannung." },
  { name: "Bohrer im Hartholz", e: { aufbau: "einzeln", antrieb: 9, ventil1: 2, bohrer: 40, geschlossen: true }, idee: "Der Bohrer geht schwer: Die Turbine bremst das Wasser stark, fast der ganze Druck fällt an ihr ab. Ein großer Verbraucher-Widerstand lässt wenig Strom durch." },
  { name: "Zu dünne Rohre", e: { aufbau: "einzeln", antrieb: 9, ventil1: 2, bohrer: 3, rohr: 1, geschlossen: true }, idee: "Bei dünnen Rohren geht schon in der Leitung viel Druck verloren, am Bohrer kommt weniger an. Darum nimmt man für große Ströme dicke Kabel (Dimensionierung)." },
  { name: "Zwei in Reihe", e: { aufbau: "reihe", ventil1: 10, ventil2: 30, geschlossen: true }, idee: "Überall fließt dasselbe Wasser. Die Druckverluste teilen sich auf: am engeren Ventil fällt mehr ab (Spannungsteiler)." },
  { name: "Knoten (parallel)", e: { aufbau: "parallel", ventil1: 10, ventil2: 40, geschlossen: true }, idee: "Was in den Knoten hineinfließt, fließt auch wieder heraus: I = I₁ + I₂. Durchs weitere Ventil geht mehr." },
  { name: "Sonniger Mittag", e: { aufbau: "einzeln", antrieb: 9, ventil1: 10, bohrer: 5, rohr: 3, geschlossen: true, einspeisung: 3, schutz: false }, idee: "Solar und Wind pumpen mehr Wasser ins Netz, als der Bohrer braucht. Der Überschuss fließt rückwärts zur Schraube — und am Anschlusspunkt steigt der Druck über den der Schraube: Netzüberspannung." },
  { name: "Wechselrichter-Schutz", e: { aufbau: "einzeln", antrieb: 9, ventil1: 10, bohrer: 5, rohr: 3, geschlossen: true, einspeisung: 3, schutz: true }, idee: "Wie echte Wechselrichter trennt sich der Einspeiser, sobald die Spannung am Anschlusspunkt 110 % überschreitet. Die Sonne scheint weiter, aber die Energie geht verloren." },
  { name: "Netzausbau", e: { aufbau: "einzeln", antrieb: 9, ventil1: 0, bohrer: 5, rohr: 4, geschlossen: true, einspeisung: 3, schutz: false }, idee: "Ohne Engstelle und mit dicken Rohren hebt dieselbe Einspeisung den Druck kaum an. Darum baut man Netze aus, wenn viele Solaranlagen dazukommen." },
];

const ANALOGIE: { fokus: Fokus; strom: string; wasser: string; einheit: string }[] = [
  { fokus: "strom", strom: "Elektrischer Strom I", wasser: "Wasserdurchfluss", einheit: "Ampere (A) ≙ L/s" },
  { fokus: "spannung", strom: "Elektrische Spannung U", wasser: "Druckunterschied, den die Schiffschraube macht", einheit: "Volt (V) ≙ 0,1 bar" },
  { fokus: "widerstand", strom: "Elektrischer Widerstand R", wasser: "Engstelle / Reibung im Rohr", einheit: "Ohm (Ω)" },
  { fokus: "verbraucher", strom: "Verbraucher (Motor)", wasser: "Turbine, die den Bohrer dreht", einheit: "P = U·I" },
  { fokus: "einspeisung", strom: "Einspeisung (Solar, Wind)", wasser: "Zusatzpumpe drückt Wasser ins Netz", einheit: "Grenze 110 % von U" },
  { fokus: "spannungsfall", strom: "Spannungsfall U_R", wasser: "Druckverlust am Ventil", einheit: "Volt (V) ≙ 0,1 bar" },
  { fokus: "dimension", strom: "Dimensionierung", wasser: "Rohrgröße passend zum Durchfluss", einheit: "dickes Kabel = kleiner R" },
  { fokus: "kreis", strom: "Geschlossener Kreis", wasser: "Wasser muss zum Fass zurück", einheit: "offen ⇒ I = 0" },
  { fokus: "knoten", strom: "Knotenregel (Kirchhoff)", wasser: "Was zufließt, fließt ab", einheit: "Σ I = 0" },
];

export default function Wassermodell() {
  const [e, setE] = useState<WasserEinstellung>({ aufbau: "einzeln", antrieb: 9, ventil1: 10, ventil2: 30, bohrer: 5, rohr: 3, geschlossen: true, einspeisung: 0, schutz: false });
  const [mix, setMix] = useState(0);
  const [fokus, setFokus] = useState<Fokus | null>(null);
  const [idee, setIdee] = useState<string | null>(VERSUCHE[0].idee);
  const [gl, setGl] = useState(true);
  const z = rechne(e);
  const set = (teil: Partial<WasserEinstellung>) => setE(a => ({ ...a, ...teil }));

  const W = 8 + 5 * e.rohr;                  // Rohrdicke in px
  const U = e.antrieb;
  const offen = !e.geschlossen;
  const rueck1 = offen ? z.phi.hinter : z.phi.hinter * 0.6, rueck2 = offen ? 0 : z.phi.hinter * 0.25;
  const iE = z.iEinspeisung, einspAn = (e.einspeisung ?? 0) > 0;

  const stuecke: Rohrstueck[] = [
    { key: "zu", pts: [[L1, Y], [400, Y]], phi: (U + z.phi.vor) / 2, strom: z.strom },
    { key: "ab", pts: [[600, Y], [EINSP_X, Y]], phi: (z.phi.nach + z.phi.fass) / 2, strom: z.strom },
    { key: "ab2", pts: [[EINSP_X, Y], [R2, Y]], phi: z.phi.fass, strom: z.iBohrer },
    { key: "einsp", pts: [[EINSP_X, RUECK], [EINSP_X, Y]], phi: (z.phi.fass + z.phi.hinter) / 2, strom: iE },
    { key: "rueck0", pts: [[R2, RUECK], [EINSP_X, RUECK]], phi: z.phi.hinter, strom: z.iBohrer },
    { key: "rueck1", pts: [[EINSP_X, RUECK], [522, RUECK]], phi: rueck1, strom: z.strom },
    { key: "rueck2", pts: [[478, RUECK], [L1, RUECK]], phi: rueck2, strom: z.strom },
  ];
  // Ventile: Lage, Strom, Widerstand, Spannungsfall
  const ventile: { cx: number; cy: number; r: number; i: number; u: number; p: number; nr: string }[] = [];
  const yO = Y - 55, yU = Y + 55;
  if (e.aufbau === "einzeln") {
    stuecke.push({ key: "b1", pts: [[400, Y], [466, Y]], phi: z.phi.vor, strom: z.strom }, { key: "b2", pts: [[534, Y], [600, Y]], phi: z.phi.nach, strom: z.strom });
    ventile.push({ cx: 500, cy: Y, r: e.ventil1, i: z.i1, u: z.u1, p: z.p1, nr: "" });
  } else if (e.aufbau === "reihe") {
    stuecke.push(
      { key: "b1", pts: [[400, Y], [415, Y]], phi: z.phi.vor, strom: z.strom },
      { key: "b2", pts: [[485, Y], [515, Y]], phi: z.phi.mitte, strom: z.strom },
      { key: "b3", pts: [[585, Y], [600, Y]], phi: z.phi.nach, strom: z.strom },
    );
    ventile.push({ cx: 450, cy: Y, r: e.ventil1, i: z.i1, u: z.u1, p: z.p1, nr: "₁" }, { cx: 550, cy: Y, r: e.ventil2, i: z.i2, u: z.u2, p: z.p2, nr: "₂" });
  } else {
    stuecke.push(
      { key: "k1", pts: [[400, Y], [415, Y]], phi: z.phi.vor, strom: z.strom },
      { key: "o1", pts: [[415, Y], [415, yO], [466, yO]], phi: z.phi.vor, strom: z.i1 },
      { key: "u1", pts: [[415, Y], [415, yU], [466, yU]], phi: z.phi.vor, strom: z.i2 },
      { key: "o2", pts: [[534, yO], [585, yO], [585, Y]], phi: z.phi.nach, strom: z.i1 },
      { key: "u2", pts: [[534, yU], [585, yU], [585, Y]], phi: z.phi.nach, strom: z.i2 },
      { key: "k2", pts: [[585, Y], [600, Y]], phi: z.phi.nach, strom: z.strom },
    );
    ventile.push({ cx: 500, cy: yO, r: e.ventil1, i: z.i1, u: z.u1, p: z.p1, nr: "₁" }, { cx: 500, cy: yU, r: e.ventil2, i: z.i2, u: z.u2, p: z.p2, nr: "₂" });
  }

  // Schaltplan-Ansicht: Batterie im linken Fass (oben +), Motor im rechten.
  const leitungen: Rohrstueck[] = [
    { key: "e:zu", pts: [[X_BAT, Y_MITTE - 10], [X_BAT, Y], [400, Y]], phi: (U + z.phi.vor) / 2, strom: z.strom },
    ...stuecke.filter(s => !["zu", "ab", "ab2", "einsp", "rueck0", "rueck1", "rueck2"].includes(s.key)).map(s => ({ ...s, key: `e:${s.key}` })),
    { key: "e:ab", pts: [[600, Y], [EINSP_X, Y]], phi: (z.phi.nach + z.phi.fass) / 2, strom: z.strom },
    { key: "e:ab2", pts: [[EINSP_X, Y], [X_MOT, Y], [X_MOT, Y_MITTE - 20]], phi: z.phi.fass, strom: z.iBohrer },
    { key: "e:r0", pts: [[X_MOT, Y_MITTE + 20], [X_MOT, RUECK], [EINSP_X, RUECK]], phi: z.phi.hinter, strom: z.iBohrer },
    { key: "e:r1", pts: [[EINSP_X, RUECK], [522, RUECK]], phi: rueck1, strom: z.strom },
    ...(einspAn ? [
      { key: "e:q1", pts: [[EINSP_X, RUECK], [EINSP_X, Y_MITTE + 18]] as Pkt[], phi: z.phi.hinter, strom: iE },
      { key: "e:q2", pts: [[EINSP_X, Y_MITTE - 18], [EINSP_X, Y]] as Pkt[], phi: z.phi.fass, strom: iE },
    ] : []),
    { key: "e:r2", pts: [[478, RUECK], [X_BAT, RUECK], [X_BAT, Y_MITTE + 10]], phi: rueck2, strom: z.strom },
  ];

  // Fließendes Wasser (nur SVG-Rückfall) und Strompunkte wandern, ohne React neu zu rendern:
  // Wasser mit v ∝ I / A (dünnes Rohr = schneller), Punkte im Draht mit v ∝ I.
  const striche = useRef(new Map<string, SVGPathElement>());
  const lage = useRef({ alle: [...stuecke, ...leitungen], rohr: e.rohr });
  lage.current = { alle: [...stuecke, ...leitungen], rohr: e.rohr };
  useEffect(() => {
    const phase = new Map<string, number>();
    let vorher = performance.now(), id = 0;
    const schritt = (jetzt: number) => {
      const dt = Math.min(0.1, (jetzt - vorher) / 1000);
      vorher = jetzt;
      const { alle, rohr } = lage.current;
      for (const s of alle) {
        const v = Math.sign(s.strom) * (s.key.startsWith("e:") ? Math.min(300, 45 * Math.abs(s.strom)) : Math.min(400, (160 * Math.abs(s.strom)) / (rohr * rohr)));
        const p = ((((phase.get(s.key) ?? 0) + v * dt) % 1100) + 1100) % 1100;
        phase.set(s.key, p);
        striche.current.get(s.key)?.setAttribute("stroke-dashoffset", String(-p));
      }
      id = requestAnimationFrame(schritt);
    };
    id = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(id);
  }, []);
  const merke = (key: string) => (el: SVGPathElement | null) => { if (el) striche.current.set(key, el); else striche.current.delete(key); };

  const bild: WasserBild = {
    rohr: e.rohr, stuecke, hahnOffen: e.geschlossen, antrieb: U, strom: z.iBohrer, einspeisung: iE, ueber: z.ueberspannung, uMax: U_MAX,
    ventile: ventile.map(x => ({ cx: x.cx, cy: x.cy, o: ventilOffen(x.r), phi: (z.phi.vor + z.phi.nach) / 2 })),
  };

  // Wasser verblasst zur Andeutung, die Elektrik kommt dazu.
  const wasserDeckung = 1 - 0.85 * mix;
  const text = { fill: "var(--text)" } as const;
  const muted = { fill: "var(--text-muted)" } as const;
  const DRAHT = "var(--text)";

  /** Beschriftung der Elektrik: Wert auf einer Pille, in beiden Farbschemata lesbar. */
  const pille = (x: number, y: number, t: string, key: string, gross = false) => {
    const fs = gross ? 16 : 14;
    const w = t.length * fs * 0.56 + 16;
    return (
      <g key={key}>
        <rect x={x - w / 2} y={y - fs + 1} width={w} height={fs + 8} rx={(fs + 8) / 2} style={{ fill: "var(--surface)" }} stroke="#e0a000" strokeWidth={1.5} />
        <text x={x} y={y + 3} textAnchor="middle" fontSize={fs} fontWeight={700} style={text}>
          {/* »U_R« → U mit tiefgestelltem R */}
          {t.split(/_(\w)/).map((teil, i) => (i % 2 ? <tspan key={i} fontSize={fs * 0.7} dy={3}>{teil}</tspan> : <tspan key={i} dy={i ? -3 : 0}>{teil}</tspan>))}
        </text>
      </g>
    );
  };

  const manometer = (x: number, phi: number, name: string) => {
    const w = (-135 + 270 * Math.min(1, Math.max(0, phi / U_MAX))) * Math.PI / 180;
    const cy = Y - W / 2 - 34;
    const vy = Y - 46;
    return (
      <g key={name}>
        <g style={{ opacity: wasserDeckung }}>
          <line x1={x} y1={Y - W / 2} x2={x} y2={cy + 14} stroke="#7b8794" strokeWidth={4} />
          <circle cx={x} cy={cy} r={15} fill="#f8f8f4" stroke="#56616d" strokeWidth={2.5} />
          <line x1={x} y1={cy} x2={x + 11 * Math.sin(w)} y2={cy - 11 * Math.cos(w)} stroke="#c0392b" strokeWidth={2} strokeLinecap="round" />
          <text x={x} y={cy - 20} textAnchor="middle" fontSize={11} style={muted}>{bar(phi)}</text>
        </g>
        {/* Spannungsmesser gegen den Minuspol */}
        <g style={{ opacity: mix }}>
          <line x1={x} y1={Y} x2={x} y2={vy + 14} style={{ stroke: DRAHT }} strokeWidth={1.5} strokeDasharray="3 3" />
          <circle cx={x} cy={vy} r={14} style={{ fill: "var(--surface)", stroke: "var(--text)" }} strokeWidth={2} />
          <text x={x} y={vy + 5} textAnchor="middle" fontSize={14} fontWeight={700} style={text}>V</text>
          {pille(x, vy - 26, `${zahl(phi)} V`, `p${name}`)}
        </g>
      </g>
    );
  };

  const markierung = (x: number, y: number, w: number, h: number, k: string) => (
    <rect key={k} x={x} y={y} width={w} height={h} rx={10} fill="none" stroke="var(--accent)" strokeWidth={3} strokeDasharray="8 6" className="animate-pulse" />
  );
  const FOKUS: Record<Fokus, [number, number, number, number][]> = {
    strom: [[L1, Y - 30, 400 - L1, 60], [L1, RUECK - 25, R2 - L1, 50]],
    spannung: [[4, FASS1.y - 12, L1 + 6, FASS1.h + 24]],
    widerstand: ventile.map(v => [v.cx - 50, v.cy - 60, 100, 100] as [number, number, number, number]),
    verbraucher: [[R2 - 8, FASS2.y - 12, 1000 - R2 + 4, FASS2.h + 24]],
    einspeisung: [[EINSP_X - 85, Y + 20, 170, RUECK - Y - 10]],
    spannungsfall: [[355, Y - W / 2 - 75, 60, 80], [585, Y - W / 2 - 75, 60, 80]],
    dimension: [[620, Y - 30, R2 - 640, 60]],
    kreis: [[460, RUECK - 40, 80, 70]],
    knoten: e.aufbau === "parallel" ? [[395, Y - 25, 40, 50], [565, Y - 25, 40, 50]] : [],
  };

  const chip = (an: boolean) => `px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`;
  const AUFBAUTEN: { a: Aufbau; l: string }[] = [{ a: "einzeln", l: "Ein Ventil" }, { a: "reihe", l: "Zwei in Reihe" }, { a: "parallel", l: "Zwei parallel" }];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface">
          {AUFBAUTEN.map(x => <button key={x.a} className={chip(e.aufbau === x.a)} onClick={() => set({ aufbau: x.a })}>{x.l}</button>)}
        </div>
        <label className="flex items-center gap-2 text-sm font-bold">
          💧 Wasser
          <input type="range" min={0} max={1} step={0.01} value={mix} onChange={ev => setMix(Number(ev.target.value))} aria-label="Elektrische Bedeutung einblenden" className="w-40" />
          ⚡ Strom
        </label>
        <button className="btn btn-secondary" onClick={() => setMix(m => (m < 0.5 ? 1 : 0))}>{mix < 0.5 ? "⚡ Elektrik einblenden" : "💧 Nur Wasser"}</button>
        <select className="input w-auto" value="" aria-label="Versuch laden" onChange={ev => { const v = VERSUCHE.find(x => x.name === ev.target.value); if (v) { set(v.e); setIdee(v.idee); } }}>
          <option value="">🧪 Versuch …</option>
          {VERSUCHE.map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
        </select>
      </div>
      {idee && <div className="text-sm text-muted">💡 {idee}</div>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="card p-2 min-w-0">
          <div className="relative w-full aspect-[1000/560] rounded-xl overflow-hidden"
            style={{ background: "radial-gradient(ellipse at 50% 30%, color-mix(in srgb, var(--surface) 75%, hsl(200 60% 78%)), var(--surface) 80%)" }}>
            {gl && <Wasser3D bild={bild} deckung={wasserDeckung} ohneGl={() => setGl(false)} />}
            <svg viewBox="0 0 1000 560" className="absolute inset-0 w-full h-full select-none" role="img" aria-label="Wassermodell des Stromkreises: Schiffschraube, Rohre, Ventile, Turbine mit Bohrer">
              {/* ── Wasserbild ohne WebGL ── */}
              {!gl && (
                <g style={{ opacity: wasserDeckung }}>
                  <line x1={0} y1={BODEN} x2={1000} y2={BODEN} stroke="#8d7b62" strokeWidth={3} />
                  {[FASS1, FASS2].map((f, i) => (
                    <g key={i}>
                      <rect x={f.x} y={PEGEL} width={f.w} height={f.y + f.h - PEGEL} fill="hsl(205 80% 55%)" opacity={0.45} />
                      <rect x={f.x} y={f.y} width={f.w} height={f.h} rx={6} fill="none" stroke="#56616d" strokeWidth={3} />
                    </g>
                  ))}
                  <rect x={12} y={Y - 24} width={44} height={48} rx={8} fill="#2f6fb3" />
                  <line x1={56} y1={Y} x2={SCHRAUBE_X} y2={Y} stroke="#8a949e" strokeWidth={5} />
                  <line x1={TURBINE_X} y1={Y} x2={BOHRER_X} y2={Y} stroke="#8a949e" strokeWidth={5} />
                  <rect x={BOHRER_X - 13} y={Y - 13} width={26} height={26} fill="#2c3440" />
                  <line x1={BOHRER_X} y1={Y + 13} x2={BOHRER_X} y2={WERKSTUECK_Y + 6} stroke="#9aa5b1" strokeWidth={9} strokeDasharray="5 3" />
                  <rect x={BOHRER_X - 28} y={WERKSTUECK_Y} width={56} height={24} fill="#c8955a" />
                  {stuecke.map(s => (
                    <g key={s.key}>
                      <path d={pfad(s.pts)} fill="none" stroke="#7b8794" strokeWidth={W} strokeLinejoin="round" />
                      <path d={pfad(s.pts)} fill="none" stroke={wasserFarbe(s.phi)} strokeWidth={W - 5} strokeLinejoin="round" />
                      <path ref={merke(s.key)} d={pfad(s.pts)} fill="none" stroke={s.key === "einsp" ? "#ffd23f" : "#ffffff"} strokeOpacity={Math.abs(s.strom) > 1e-6 ? 0.7 : 0} strokeWidth={Math.max(2, W / 5)} strokeDasharray="6 14" strokeLinecap="round" />
                    </g>
                  ))}
                  <Laufrad x={SCHRAUBE_X} y={Y} dauer={U > 0 ? 6 / U : 0} farbe="#c9a14a" />
                  <Laufrad x={TURBINE_X} y={Y} dauer={z.iBohrer > 1e-3 ? 1.5 / z.iBohrer : 0} farbe="#e07b24" />
                  <circle cx={EINSP_X} cy={PUMPE_Y} r={19} fill="#2e9e5b" />
                  <Laufrad x={EINSP_X} y={PUMPE_Y} dauer={iE > 1e-3 ? 1.5 / iE : 0} farbe="#ffd23f" />
                  <text x={EINSP_X - 52} y={PUMPE_Y + 30} textAnchor="middle" fontSize={26}>☀️</text>
                  {ventile.map((v, n) => <VentilSvg key={n} {...v} W={W} farbe={wasserFarbe((z.phi.vor + z.phi.nach) / 2)} />)}
                  <rect x={478} y={RUECK - W / 2 - 4} width={44} height={W + 8} rx={6} fill="#c9a14a" stroke="#4a545e" strokeWidth={2} />
                  <line x1={offen ? 500 : 482} y1={RUECK - W / 2 - 18} x2={offen ? 500 : 518} y2={offen ? RUECK - W / 2 - 40 : RUECK - W / 2 - 18} stroke="#b03a2e" strokeWidth={6} strokeLinecap="round" />
                </g>
              )}

              {/* Beschriftung der Wasserteile */}
              <g style={{ opacity: wasserDeckung }}>
                <text x={X_BAT + 10} y={FASS1.y - 30} textAnchor="middle" fontSize={13} fontWeight={700} style={text}>Schiffschraube (Antrieb)</text>
                <text x={X_MOT + 25} y={FASS2.y - 30} textAnchor="middle" fontSize={13} fontWeight={700} style={text}>Turbine → Bohrer</text>
                {[FASS1, FASS2].map((f, i) => (
                  <g key={i}>
                    <path d={`M${f.x + f.w - 26} ${PEGEL - 11} h12 l-6 9 Z`} fill="#2b7fc0" />
                    <line x1={f.x + f.w - 30} y1={PEGEL} x2={f.x + f.w - 6} y2={PEGEL} stroke="#2b7fc0" strokeWidth={1.5} />
                  </g>
                ))}
                <text x={500} y={28} textAnchor="middle" fontSize={12} style={muted}>beide Fässer gleich hoch ▽ — ohne Schraube Gleichgewicht</text>
                <text x={X_BAT} y={BODEN + 22} textAnchor="middle" fontSize={12} style={muted}>{U > 0 ? "Schraube dreht" : "Schraube steht"}</text>
                <text x={X_MOT} y={BODEN + 22} textAnchor="middle" fontSize={12} style={muted}>Bohrer: {zahl(z.pBohrer)} W</text>
                <text x={320} y={Y - W / 2 - 10} textAnchor="middle" fontSize={12} style={muted}>Weites Rohr</text>
                <text x={690} y={Y - W / 2 - 10} textAnchor="middle" fontSize={12} style={muted}>Weites Rohr</text>
                <text x={330} y={RUECK + W / 2 + 18} textAnchor="middle" fontSize={12} style={muted}>Rückrohr</text>
                <text x={EINSP_X} y={PUMPE_Y + 34} textAnchor="middle" fontSize={11} fontWeight={700} style={text}>Einspeisung</text>
                <text x={EINSP_X} y={PUMPE_Y + 47} textAnchor="middle" fontSize={11} style={muted}>{z.abgeschaltet ? "getrennt" : `${zahl(iE)} L/s`}</text>
              </g>

              {/* Lage im Netz: Überspannung, Schutz, Rückspeisung */}
              {(z.ueberspannung || z.abgeschaltet || z.rueckspeisung) && (
                <g>
                  <rect x={250} y={48} width={500} height={30} rx={15} fill={z.ueberspannung ? "#d64541" : z.abgeschaltet ? "#e0a000" : "#2b7fc0"} />
                  <text x={500} y={68} textAnchor="middle" fontSize={14} fontWeight={700} fill="#ffffff">
                    {z.ueberspannung
                      ? `⚡ Überspannung: ${zahl(z.phi.fass)} V am Anschluss > ${zahl(z.uGrenze)} V (110 %)`
                      : z.abgeschaltet
                        ? `🛡 Einspeiser getrennt: sonst über ${zahl(z.uGrenze)} V`
                        : `↩ Rückspeisung: ${zahl(-z.strom)} L/s fließen zur Schraube zurück`}
                  </text>
                </g>
              )}

              {/* ── Schaltplan ── */}
              <g style={{ opacity: mix }} pointerEvents="none">
                {leitungen.map(s => (
                  <g key={s.key}>
                    {/* Leitung im Potenzial gefärbt, darüber die Strompunkte (technische Richtung) */}
                    <path d={pfad(s.pts)} fill="none" stroke={potFarbe(s.phi, U)} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
                    <path ref={merke(s.key)} d={pfad(s.pts)} fill="none" stroke="#ffd23f" strokeWidth={7} strokeDasharray="0 22" strokeLinecap="round" />
                  </g>
                ))}
                {e.aufbau === "parallel" && [415, 585].map(x => <circle key={x} cx={x} cy={Y} r={7} style={{ fill: "var(--text)" }} />)}

                {/* Batterie: langer Strich = Pluspol */}
                <line x1={X_BAT - 26} y1={Y_MITTE - 10} x2={X_BAT + 26} y2={Y_MITTE - 10} style={{ stroke: "var(--text)" }} strokeWidth={3} />
                <line x1={X_BAT - 13} y1={Y_MITTE + 10} x2={X_BAT + 13} y2={Y_MITTE + 10} style={{ stroke: "var(--text)" }} strokeWidth={9} />
                <text x={X_BAT + 34} y={Y_MITTE - 4} fontSize={20} fontWeight={700} fill="#2e9e3e">+</text>
                <text x={X_BAT + 34} y={Y_MITTE + 22} fontSize={20} fontWeight={700} fill="#d64541">−</text>
                {pille(X_BAT, Y_MITTE + 50, `U = ${zahl(U)} V`, "quelle", true)}

                {/* Motor = Turbine mit Bohrer */}
                <circle cx={X_MOT} cy={Y_MITTE} r={20} style={{ fill: "var(--surface)", stroke: "var(--text)" }} strokeWidth={3} />
                <text x={X_MOT} y={Y_MITTE + 6} textAnchor="middle" fontSize={18} fontWeight={700} style={text}>M</text>
                {pille(X_MOT, Y_MITTE + 46, `U_M = ${zahl(z.uBohrer)} V`, "motor-u")}
                {pille(X_MOT, Y_MITTE + 72, `I_M = ${zahl(z.iBohrer)} A`, "motor-i")}
                {pille(X_MOT, Y_MITTE - 36, `P = ${zahl(z.pBohrer)} W`, "motor-p")}

                {/* Einspeiser = Stromquelle (Pfeil in Stromrichtung) */}
                {einspAn && (
                  <g>
                    <circle cx={EINSP_X} cy={Y_MITTE} r={18} style={{ fill: "var(--surface)", stroke: "var(--text)" }} strokeWidth={3} />
                    <path d={`M${EINSP_X} ${Y_MITTE + 11} V${Y_MITTE - 9} M${EINSP_X - 6} ${Y_MITTE - 3} L${EINSP_X} ${Y_MITTE - 11} L${EINSP_X + 6} ${Y_MITTE - 3}`} fill="none" style={{ stroke: "var(--text)" }} strokeWidth={2.5} />
                    {[Y, RUECK].map(y => <circle key={y} cx={EINSP_X} cy={y} r={6} style={{ fill: "var(--text)" }} />)}
                    {pille(EINSP_X - 75, Y_MITTE + 5, z.abgeschaltet ? "I_E = 0 (getrennt)" : `I_E = ${zahl(iE)} A`, "i-e")}
                  </g>
                )}

                {/* Schalter im Rückleiter */}
                <circle cx={478} cy={RUECK} r={5} style={{ fill: "var(--text)" }} />
                <circle cx={522} cy={RUECK} r={5} style={{ fill: "var(--text)" }} />
                <line x1={522} y1={RUECK} x2={offen ? 484 : 478} y2={offen ? RUECK - 24 : RUECK} style={{ stroke: "var(--text)" }} strokeWidth={4} strokeLinecap="round" />

                {/* Strompfeile und Werte */}
                {pille(315, Y + 34, fluss(z.strom, true), "i-zu", true)}
                {pille(340, RUECK - 22, fluss(z.strom, false), "i-rueck", true)}
                {pille(772, Y + 30, `${ohm(z.rAb)}: ${fall(z.uAb)} V`, "l-ab")}
                {pille(315, Y + 62, `Leiter ${ohm(z.rZu)}: ${fall(z.uZu)} V`, "l-zu")}
                {pille(290, RUECK + 34, `Rückleiter ${ohm(z.rRueck)}: ${fall(z.uRueck)} V`, "l-rueck")}
                {pille(570, RUECK + 34, offen ? `Schalter offen: an ihm liegen ${zahl(z.phi.hinter)} V` : "Schalter geschlossen", "schalter")}
                {e.aufbau === "parallel" && pille(500, yU + W / 2 + 58, `Knoten: ${zahl(z.strom)} A = ${zahl(z.i1)} A + ${zahl(z.i2)} A`, "knoten", true)}
              </g>

              {/* Ventile = Widerstände */}
              {ventile.map((v, n) => {
                const glut = Math.min(0.85, v.p / 15);
                return (
                  <g key={n}>
                    {/* Wärme: an der Engstelle wie im Widerstand */}
                    <circle cx={v.cx} cy={v.cy} r={34} fill="#ff7a1a" opacity={glut * 0.4} pointerEvents="none" />
                    <text x={v.cx} y={v.cy + W / 2 + 22} textAnchor="middle" fontSize={12} style={{ ...muted, opacity: wasserDeckung }}>Ventil{v.nr} · {v.u < -0.005 ? `+${bar(-v.u)}` : `−${bar(v.u)}`}</text>
                    {/* Widerstand nach DIN: Rechteck */}
                    <g style={{ opacity: mix }}>
                      <rect x={v.cx - 48} y={v.cy - 13} width={96} height={26} style={{ fill: "var(--surface)", stroke: "var(--text)" }} strokeWidth={3} />
                      <text x={v.cx} y={v.cy + 5} textAnchor="middle" fontSize={13} fontWeight={700} style={text}>R{v.nr} = {ohm(v.r)}</text>
                      {e.aufbau === "parallel" && pille(v.cx, v.cy - 30, `I${v.nr} = ${zahl(Math.abs(v.i))} A`, `i${n}`)}
                      {/* In Reihe stehen die Ventile dicht: das erste oben, das zweite unten beschriften. */}
                      {e.aufbau === "reihe" && n === 0
                        ? pille(495, v.cy - 30, `U₁ = ${zahl(Math.abs(v.u))} V · P = ${zahl(v.p)} W`, `u${n}`)
                        : pille(v.cx, v.cy + 36, `U${v.nr || "_R"} = ${zahl(Math.abs(v.u))} V · P = ${zahl(v.p)} W`, `u${n}`)}
                    </g>
                  </g>
                );
              })}

              {/* Absperrhahn im Rückrohr = Schalter (klickbar) */}
              <g onClick={() => set({ geschlossen: !e.geschlossen })} style={{ cursor: "pointer" }}>
                <rect x={470} y={RUECK - 40} width={60} height={60} fill="transparent" />
                <text x={500} y={RUECK + W / 2 + 18} textAnchor="middle" fontSize={11} style={{ ...muted, opacity: wasserDeckung }}>{offen ? "Hahn zu" : "Hahn offen"} (klicken)</text>
              </g>

              {/* Manometer = Spannungsmesser */}
              {manometer(250, U, "A")}
              {manometer(385, z.phi.vor, "B")}
              {manometer(615, z.phi.nach, "C")}
              {manometer(750, z.phi.fass, "D")}

              {fokus && FOKUS[fokus].map((r, i) => markierung(...r, `${fokus}${i}`))}
            </svg>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="card p-4 flex flex-col gap-3 text-sm">
            <Regler label={`Schiffschraube: ${bar(U)} ≙ ${zahl(U)} V`} min={0} max={U_MAX} step={0.5} wert={e.antrieb} setze={v => set({ antrieb: v })} />
            <Regler label={`Ventil${e.aufbau === "einzeln" ? "" : " 1"}: ${e.ventil1 === 0 ? "ganz offen (0 Ω)" : ohm(e.ventil1)}`} min={-0.5} max={2} step={0.01} wert={ventilZuRegler(e.ventil1)} setze={v => set({ ventil1: ventilAusRegler(v) })} />
            {e.aufbau !== "einzeln" && (
              <Regler label={`Ventil 2: ${e.ventil2 === 0 ? "ganz offen (0 Ω)" : ohm(e.ventil2)}`} min={-0.5} max={2} step={0.01} wert={ventilZuRegler(e.ventil2)} setze={v => set({ ventil2: ventilAusRegler(v) })} />
            )}
            <Regler label={`Bohrer (Verbraucher): ${ohm(e.bohrer)}`} min={0} max={2} step={0.01} wert={Math.log10(e.bohrer)} setze={v => set({ bohrer: Math.round(10 ** v * 10) / 10 })} />
            <Regler label={`Rohre: ${["", "dünn", "mittel", "weit", "sehr weit"][e.rohr]} (Leitung gesamt ${ohm(z.rZu + z.rAb + z.rRueck)})`} min={1} max={4} step={1} wert={e.rohr} setze={v => set({ rohr: v })} />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={e.geschlossen} onChange={ev => set({ geschlossen: ev.target.checked })} />
              Rückrohr offen — Kreis geschlossen
            </label>
          </div>
          <Einspeisung e={e} z={z} set={set} />
          <div className="card p-4 text-sm">
            <table className="w-full">
              <thead><tr className="text-muted text-left"><th></th><th>💧 Wasser</th><th>⚡ Strom</th></tr></thead>
              <tbody className="[&_td]:py-1">
                <tr><td className="text-muted">Antrieb</td><td>{bar(U)}</td><td>U = {zahl(U)} V</td></tr>
                <tr><td className="text-muted">Fluss</td><td>{zahl(z.strom)} L/s</td><td>I = {zahl(z.strom)} A</td></tr>
                {e.aufbau !== "einzeln" && <tr><td className="text-muted">Zweige</td><td>{zahl(z.i1)} | {zahl(z.i2)} L/s</td><td>I₁ = {zahl(z.i1)} A, I₂ = {zahl(z.i2)} A</td></tr>}
                <tr><td className="text-muted">Engstelle</td><td>Verlust {bar(z.strom * z.rVentile)}</td><td>R = {ohm(z.rVentile)}</td></tr>
                <tr><td className="text-muted">Bohrer</td><td>Verlust {bar(z.uBohrer)}</td><td>P = {zahl(z.pBohrer)} W</td></tr>
                <tr><td className="text-muted">Rohre</td><td>Verlust {bar(z.uZu + z.uAb + z.uRueck)}</td><td>R = {ohm(z.rZu + z.rAb + z.rRueck)}</td></tr>
                {iE > 0 && <tr><td className="text-muted">Einspeisung</td><td>{zahl(iE)} L/s</td><td>P = {zahl(z.pEinspeisung)} W</td></tr>}
                <tr><td className="text-muted">Gesamt</td><td></td><td>R = {ohm(z.rGesamt)}</td></tr>
                <tr><td className="text-muted">Leistung</td><td></td><td>P = U·I = {zahl(z.pQuelle)} W{z.pQuelle < -0.005 ? " (nimmt auf)" : ""}</td></tr>
              </tbody>
            </table>
            <p className="text-xs text-muted mt-2">Maßstab: 0,1 bar ≙ 1 V, 1 L/s ≙ 1 A. Die Fässer stehen gleich hoch — den Druckunterschied macht allein die Schiffschraube, wie die Batterie die Spannung. Ein Höhenunterschied wäre selbst schon eine Last.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-2 grid-cols-[repeat(auto-fill,minmax(170px,1fr))]">
        {ANALOGIE.map(a => (
          <button
            key={a.fokus}
            className={`card p-3 text-left text-sm transition-colors ${fokus === a.fokus ? "border-accent" : ""}`}
            onMouseEnter={() => setFokus(a.fokus)} onMouseLeave={() => setFokus(null)}
            onFocus={() => setFokus(a.fokus)} onBlur={() => setFokus(null)}
            onClick={() => { if (a.fokus === "knoten") set({ aufbau: "parallel" }); if (a.fokus === "kreis") set({ geschlossen: !e.geschlossen }); }}
          >
            <div className="font-bold">{a.strom}</div>
            <div className="text-muted">= {a.wasser}</div>
            <div className="text-xs text-muted mt-1">{a.einheit}</div>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">Die Wasseranalogie stammt aus Physikbüchern des späten 19. Jahrhunderts. Sie trägt bis zu Spannung, Strom, Widerstand und den Kirchhoffschen Regeln — nicht aber für Wechselstrom, Magnetfelder oder dafür, dass Ladungen im Draht nicht »auslaufen«.</p>
    </div>
  );
}

/** Die three.js-Bühne; ohne WebGL (oder bei Kontextverlust) übernimmt das SVG. */
function Wasser3D({ bild, deckung, ohneGl }: { bild: WasserBild; deckung: number; ohneGl: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const szene = useRef<WasserSzene | null>(null);
  useEffect(() => {
    try { szene.current = new WasserSzene(ref.current!, ohneGl); } catch { ohneGl(); return; }
    return () => { szene.current?.entsorgen(); szene.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { szene.current?.setze(bild); });
  return <div ref={ref} className="absolute inset-0" style={{ opacity: deckung }} aria-hidden />;
}

/** Regler für Solar/Wind, Grenzwert-Anzeige und Erklärung zur Netzüberspannung. */
function Einspeisung({ e, z, set }: { e: WasserEinstellung; z: ReturnType<typeof rechne>; set: (t: Partial<WasserEinstellung>) => void }) {
  const U = e.antrieb;
  const anteil = U > 0 ? z.phi.fass / U : 0;
  const krit = Number.isFinite(z.iKritisch) ? `${zahl(z.iKritisch)} L/s` : "—";
  const balken = Math.min(1, anteil / 1.3);
  return (
    <div className="card p-4 flex flex-col gap-3 text-sm">
      <div className="font-bold">☀️ Einspeisung (Solar, Wind)</div>
      <Regler label={`Zusatzpumpe beim Bohrer: ${zahl(e.einspeisung ?? 0)} L/s ≙ ${zahl(e.einspeisung ?? 0)} A`} min={0} max={12} step={0.1} wert={e.einspeisung ?? 0} setze={v => set({ einspeisung: v })} />
      <div>
        <div className="flex justify-between text-xs text-muted"><span>Spannung am Anschluss</span><span>{zahl(z.phi.fass)} V = {Math.round(anteil * 100)} % von U</span></div>
        <div className="relative h-3 rounded-full overflow-hidden mt-1" style={{ background: "color-mix(in srgb, var(--text) 10%, transparent)" }}>
          <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${balken * 100}%`, background: z.ueberspannung ? "#d64541" : anteil > 1 ? "#e0a000" : "#2e9e5b" }} />
          <div className="absolute inset-y-0 w-0.5" style={{ left: `${(GRENZE / 1.3) * 100}%`, background: "var(--text)" }} title="Grenze 110 %" />
        </div>
        <div className="text-xs text-muted mt-1">Grenze: {zahl(z.uGrenze)} V (110 % von {zahl(U)} V) · kritisch ab <b className="text-fg">{krit}</b> Einspeisung</div>
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={!!e.schutz} onChange={ev => set({ schutz: ev.target.checked })} />
        Wechselrichter-Schutz (trennt bei Überspannung)
      </label>
      <details className="text-xs text-muted" open={(e.einspeisung ?? 0) > 0}>
        <summary className="cursor-pointer font-bold text-fg">Warum steigt die Spannung?</summary>
        <div className="flex flex-col gap-2 mt-2">
          <p>Normal fließt der Strom von der Quelle (Kraftwerk ≙ Schraube) zum Verbraucher. In jeder Leitung fällt dabei Spannung ab: Am Bohrer kommt <i>weniger</i> an als U.</p>
          <p>Speist eine Solaranlage oder ein Windrad direkt beim Verbraucher ein, deckt sie zuerst ihn. Liefert sie mehr, als er braucht, fließt der Überschuss <i>rückwärts</i> durch die Leitung zur Quelle. Damit dreht sich auch der Spannungsfall um: Am Einspeisepunkt liegt die Spannung jetzt <i>über</i> U — um ΔU = I<sub>rück</sub> · R<sub>Leitung</sub>.</p>
          <p><b className="text-fg">Grenzwert:</b> Nach EN 50160 darf die Netzspannung höchstens 10 % über der Nennspannung liegen: 230 V + 10 % = <b className="text-fg">253 V</b>. Wechselrichter trennen sich nach VDE-AR-N 4105 vom Netz, wenn der 10-Minuten-Mittelwert 110 % überschreitet. Im Modell: {zahl(z.uGrenze)} V; erreicht bei {krit} Einspeisung.</p>
          <p>Die kritische Einspeisung ist I<sub>E</sub> = U · (1 + 0,1 · R<sub>ges</sub> / R<sub>Leitung</sub>) / R<sub>Bohrer</sub>. Je kleiner der Leitungswiderstand, desto mehr Einspeisung verträgt das Netz.</p>
          <p><b className="text-fg">Was hilft:</b> dickere Leitungen (Netzausbau), den Strom vor Ort verbrauchen oder speichern (Akku, E-Auto mittags laden), Einspeisung drosseln, regelbare Ortsnetztrafos.</p>
          <p>Zu hohe Spannung lässt Geräte heißer laufen und altern — hier glüht der Bohrer.</p>
        </div>
      </details>
    </div>
  );
}

function Regler({ label, min, max, step, wert, setze }: { label: string; min: number; max: number; step: number; wert: number; setze: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={wert} onChange={ev => setze(Number(ev.target.value))} aria-label={label} />
    </label>
  );
}

/** Ventil im SVG-Rückfall: Engstelle als Einschnürung, Handrad dreht mit der Öffnung. */
function VentilSvg({ cx, cy, r, W, farbe }: { cx: number; cy: number; r: number; W: number; farbe: string }) {
  const o = ventilOffen(r);
  return (
    <g>
      <rect x={cx - 32} y={cy - W / 2 - 6} width={64} height={W + 12} rx={8} fill="#8a949e" stroke="#4a545e" strokeWidth={2} />
      <path
        d={`M${cx - 30} ${cy - (W - 5) / 2} L${cx - 8} ${cy - (W - 5) / 2} L${cx} ${cy - (W - 5) * o / 2} L${cx + 8} ${cy - (W - 5) / 2} L${cx + 30} ${cy - (W - 5) / 2}
            L${cx + 30} ${cy + (W - 5) / 2} L${cx + 8} ${cy + (W - 5) / 2} L${cx} ${cy + (W - 5) * o / 2} L${cx - 8} ${cy + (W - 5) / 2} L${cx - 30} ${cy + (W - 5) / 2} Z`}
        fill={farbe}
      />
      <line x1={cx} y1={cy - W / 2 - 6} x2={cx} y2={cy - W / 2 - 22} stroke="#4a545e" strokeWidth={4} />
      <g transform={`rotate(${o * 270} ${cx} ${cy - W / 2 - 26})`}>
        <circle cx={cx} cy={cy - W / 2 - 26} r={13} fill="none" stroke="#b03a2e" strokeWidth={4} />
        <path d={`M${cx - 13} ${cy - W / 2 - 26} H${cx + 13} M${cx} ${cy - W / 2 - 39} V${cy - W / 2 - 13}`} stroke="#b03a2e" strokeWidth={2.5} />
      </g>
    </g>
  );
}

/** Schraube/Turbine im SVG-Rückfall; dauer = Sekunden je Umdrehung, 0 = steht. */
function Laufrad({ x, y, dauer, farbe }: { x: number; y: number; dauer: number; farbe: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={26} fill="none" stroke="#9aa5b1" strokeWidth={4} />
      <g className={dauer ? "animate-spin" : undefined} style={{ transformOrigin: `${x}px ${y}px`, animationDuration: `${dauer}s` }}>
        {[0, 60, 120].map(a => (
          <line key={a} x1={x - 20 * Math.cos(a * Math.PI / 180)} y1={y - 20 * Math.sin(a * Math.PI / 180)} x2={x + 20 * Math.cos(a * Math.PI / 180)} y2={y + 20 * Math.sin(a * Math.PI / 180)} stroke={farbe} strokeWidth={5} strokeLinecap="round" />
        ))}
      </g>
    </g>
  );
}
