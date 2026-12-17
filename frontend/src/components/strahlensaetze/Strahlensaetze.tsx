"use client";
/**
 * Strahlensätze in drei Blättern:
 *   🔎 Entdecken   Figur zum Ziehen (V und X), Verhältnisse live, Parallele lösbar (Umkehrung), Erklärkarten
 *   🎬 Vorführen   Baumhöhe per Schatten, Daumensprung, Lochkamera als Bruchgleichung Schritt für Schritt
 *   ✍️ Üben        1. und 2. Strahlensatz mit Skizze, Sachaufgaben, Rechenweg mit Brüchen
 */
import { useRef, useState, type ReactNode } from "react";
import { abstand, strecke, type P } from "@/lib/aehnlichkeit";
import { gleichesVerhaeltnis, STRAHL_ARTEN, strahlAufgabe, type StrahlArt, type StrahlAufgabe } from "@/lib/strahlensaetze/aufgaben";
import { Chips } from "@/components/bausteine/ui";
import { Blatt, sx, sy } from "@/components/aehnlichkeit/Blatt";
import Ueben from "@/components/aehnlichkeit/Ueben";
import { SimKopf } from "@/components/SimKopf";
import { MatheStandGeben } from "@/components/mathe/MatheStand";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import type { MausZugang } from "@/lib/api";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { Boegen, normaleWeg, type BogenDaten } from "./Bogen";
import { StrahlFigur } from "./StrahlFigur";
import Vorfuehren from "./Vorfuehren";

const de = (x: number, s = 2) => x.toLocaleString("de-DE", { maximumFractionDigits: s });
const BLAU = "#2563eb", ORANGE = "#ea580c", GRUEN = "#16a34a";

type Lage = { z: P; a: P; b: P; t1: number; t2: number };
const VORLAGEN: Record<"v" | "x", Lage> = {
  v: { z: { x: -8, y: 5 }, a: { x: -4, y: 5 }, b: { x: -5, y: 1 }, t1: 2.5, t2: 2.5 },
  x: { z: { x: 1, y: 1 }, a: { x: -3, y: 1 }, b: { x: -2, y: -3 }, t1: -1.5, t2: -1.5 },
};
type Satz = "s1" | "s1b" | "s2";
const SAETZE: { id: Satz; label: string }[] = [
  { id: "s1", label: "1. Strahlensatz" },
  { id: "s1b", label: "1. Strahlensatz (Abschnitte)" },
  { id: "s2", label: "2. Strahlensatz" },
];

export const BLAETTER = [
  { id: "entdecken", icon: "🔎", label: "Entdecken" },
  { id: "vorfuehren", icon: "🎬", label: "Vorführen" },
  { id: "ueben", icon: "✍️", label: "Üben" },
] as const;
type BlattId = (typeof BLAETTER)[number]["id"];

export default function Strahlensaetze({ action, vorgabe, zugang }: { action?: ReactNode; vorgabe?: Vorgabe; zugang?: MausZugang }) {
  const festerReiter = wahl(vorgabe, "reiter", BLAETTER.map(b => b.id));
  const [blatt, setBlatt] = useState<BlattId>(festerReiter ?? "entdecken");
  useLexiOrt(blatt); // Lexis Rundgänge (src/module/strahlensaetze/lexi.json)
  const aktiv = BLAETTER.find(x => x.id === blatt);
  return (
    <MatheStandGeben slug="strahlensaetze" aktuell={aktiv ? `${aktiv.icon} ${aktiv.label}` : null} zugang={zugang}>
    <div className="page">
      <SimKopf titel="📏 Strahlensätze" action={action}>V- und X-Figur zum Ziehen mit live gemessenen Verhältnissen, vorgeführt an Baumschatten, Daumensprung und Lochkamera — mit Übungen und Rechenweg als Bruchgleichung.</SimKopf>
      {!festerReiter && <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
        {BLAETTER.map(b => (
          <button key={b.id} onClick={() => setBlatt(b.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${blatt === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
            {b.icon} {b.label}
          </button>
        ))}
      </div>}
      {blatt === "entdecken" && <><Entdecken /><Erklaerung /></>}
      {blatt === "vorfuehren" && <Vorfuehren />}
      {blatt === "ueben" && <Ueben<StrahlAufgabe> arten={STRAHL_ARTEN} erzeuge={id => strahlAufgabe(id as StrahlArt)} bild={a => <StrahlFigur f={a.figur} />} />}
    </div>
    </MatheStandGeben>
  );
}

function Entdecken() {
  const [lage, setLage] = useState<Lage>(VORLAGEN.v);
  const [parallel, setParallel] = useState(true);
  const [laengen, setLaengen] = useState(false);
  const [satz, setSatz] = useState<Satz>("s1");
  const griff = useRef<null | "z" | "a" | "b" | "a2" | "b2">(null);
  const { z, a, b, t1, t2 } = lage;
  const a2 = strecke(a, z, t1), b2 = strecke(b, z, t2);
  const u = { x: a.x - z.x, y: a.y - z.y }, v = { x: b.x - z.x, y: b.y - z.y };

  const tAuf = (p: P, r: P) => {
    const t = ((p.x - z.x) * r.x + (p.y - z.y) * r.y) / (r.x * r.x + r.y * r.y || 1);
    const g = Math.round(Math.max(-3, Math.min(4, t)) * 20) / 20;
    return Math.abs(g) < 0.3 ? (g < 0 ? -0.3 : 0.3) : g;
  };
  const raster = (p: P): P => ({ x: Math.round(p.x * 2) / 2, y: Math.round(p.y * 2) / 2 });
  const ziehen = (p: P, phase: "start" | "zug" | "ende") => {
    if (phase === "start") {
      const treffer = ([["a2", a2], ["b2", b2], ["a", a], ["b", b], ["z", z]] as const).find(([, q]) => abstand(p, q) < 0.8);
      griff.current = treffer ? treffer[0] : null;
      return !!treffer;
    }
    const g = griff.current;
    if (!g) return;
    if (g === "z") {
      const neu = raster(p), dx = neu.x - z.x, dy = neu.y - z.y;
      setLage(l => ({ ...l, z: neu, a: { x: l.a.x + dx, y: l.a.y + dy }, b: { x: l.b.x + dx, y: l.b.y + dy } }));
    } else if (g === "a" || g === "b") {
      const neu = raster(p);
      if (abstand(neu, z) >= 1) setLage(l => ({ ...l, [g]: neu }));
    } else if (g === "a2") {
      const t = tAuf(p, u);
      setLage(l => ({ ...l, t1: t, t2: parallel ? t : l.t2 }));
    } else {
      const t = tAuf(p, v);
      setLage(l => ({ ...l, t2: t, t1: parallel ? t : l.t1 }));
    }
    if (phase === "ende") griff.current = null;
  };

  // gemessene Längen
  const L = {
    ZA: abstand(z, a), ZA2: abstand(z, a2), AA2: abstand(a, a2),
    ZB: abstand(z, b), ZB2: abstand(z, b2), BB2: abstand(b, b2),
    AB: abstand(a, b), A2B2: abstand(a2, b2),
  };
  const istParallel = Math.abs(t1 - t2) < 0.01;
  const gleichungen: { links: [string, number, string, number]; rechts: [string, number, string, number] }[] =
    satz === "s1" ? [{ links: ["ZA", L.ZA, "ZA'", L.ZA2], rechts: ["ZB", L.ZB, "ZB'", L.ZB2] }]
    : satz === "s1b" ? [{ links: ["ZA", L.ZA, "AA'", L.AA2], rechts: ["ZB", L.ZB, "BB'", L.BB2] }]
    : [{ links: ["ZA", L.ZA, "ZA'", L.ZA2], rechts: ["AB", L.AB, "A'B'", L.A2B2] }, { links: ["ZB", L.ZB, "ZB'", L.ZB2], rechts: ["AB", L.AB, "A'B'", L.A2B2] }];

  // Benutzte Strecken: farbig nachgezogen und mit einem Bogen wie beim Größen-Umrechnen beschriftet
  const boegen: BogenDaten[] = [], spuren: ReactNode[] = [];
  const px = (q: P): P => ({ x: sx(q.x), y: sy(q.y) });
  const v2 = t1 > 0 && t2 > 0; // V-Figur: ganze Strecken ab Z mit höherem Bogen über die kurzen
  const auswaerts = (r: P, andere: P, tm: number): P => {
    const l = Math.hypot(r.x, r.y) || 1;
    const n = { x: -r.y / l, y: r.x / l };
    return (n.x * andere.x + n.y * andere.y) * Math.sign(tm || 1) > 0 ? { x: -n.x, y: -n.y } : n;
  };
  const markiere = (name: string, farbe: string) => {
    const wert = de(L[name.replace(/'/g, "2") as keyof typeof L], 1);
    const STUECKE: Record<string, [P, P, P]> = {
      ZA: [z, a, auswaerts(u, v, 0.5)], "ZA'": [z, a2, auswaerts(u, v, t1 / 2)], "AA'": [a, a2, auswaerts(u, v, (1 + t1) / 2)],
      ZB: [z, b, auswaerts(v, u, 0.5)], "ZB'": [z, b2, auswaerts(v, u, t2 / 2)], "BB'": [b, b2, auswaerts(v, u, (1 + t2) / 2)],
    };
    const [p, q, n] = STUECKE[name] ?? (name === "AB" ? [a, b, normaleWeg(px(a), px(b), px(z))] : [a2, b2, normaleWeg(px(a2), px(b2), px(z))]);
    const lang = v2 && (name === "ZA'" || name === "ZB'");
    spuren.push(<line key={name} x1={sx(p.x)} y1={sy(p.y)} x2={sx(q.x)} y2={sy(q.y)} stroke={farbe} strokeWidth={5} strokeLinecap="round" opacity={0.55} />);
    boegen.push({ key: name, p: px(p), q: px(q), n, h: lang ? 110 : 44, farbe, text: `${name} = ${wert}` });
  };
  const g0 = gleichungen[0];
  markiere(g0.links[0], BLAU); markiere(g0.links[2], BLAU);
  markiere(g0.rechts[0], ORANGE); markiere(g0.rechts[2], ORANGE);

  // ganze Geraden durch Z, schwach; die benutzten Stücke kräftig
  const gerade = (r: P) => {
    const l = Math.hypot(r.x, r.y) || 1, f = 40 / l;
    return <line x1={sx(z.x - r.x * f)} y1={sy(z.y - r.y * f)} x2={sx(z.x + r.x * f)} y2={sy(z.y + r.y * f)} stroke="var(--color-line-active)" strokeDasharray="4 5" />;
  };
  const stueck = (r: P, t: number) => {
    const von = z, lo = Math.min(0, 1, t) - 0.15, hi = Math.max(0, 1, t) + 0.15;
    const p = { x: von.x + r.x * lo, y: von.y + r.y * lo }, q = { x: von.x + r.x * hi, y: von.y + r.y * hi };
    return <line x1={sx(p.x)} y1={sy(p.y)} x2={sx(q.x)} y2={sy(q.y)} stroke="var(--color-fg)" strokeWidth={1.6} />;
  };
  const griffKreis = (q: P, name: string, farbe: string) => (
    <g key={name}>
      <circle cx={sx(q.x)} cy={sy(q.y)} r={8} fill={farbe} stroke="white" strokeWidth={2} style={{ cursor: "grab" }} />
      <text x={sx(q.x) + 11} y={sy(q.y) - 9} fontWeight={900} fill={farbe} fontSize={15} stroke="var(--color-surface)" strokeWidth={3} paintOrder="stroke">{name}</text>
    </g>
  );

  const k = t1;
  return (
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="card p-3 flex flex-col gap-2">
        <Blatt label="Strahlensatzfigur" onZiehen={ziehen}>
          {gerade(u)}{gerade(v)}
          {stueck(u, t1)}{stueck(v, t2)}
          <line x1={sx(a.x)} y1={sy(a.y)} x2={sx(b.x)} y2={sy(b.y)} stroke={GRUEN} strokeWidth={3} />
          <line x1={sx(a2.x)} y1={sy(a2.y)} x2={sx(b2.x)} y2={sy(b2.y)} stroke={istParallel ? GRUEN : "#dc2626"} strokeWidth={3} />
          {spuren}
          <Boegen boegen={boegen} id="strahl-bogen" alle={laengen} luecke={11} />
          {griffKreis(z, "Z", GRUEN)}
          {griffKreis(a, "A", "#64748b")}{griffKreis(b, "B", "#64748b")}
          {griffKreis(a2, "A'", "#7c3aed")}{griffKreis(b2, "B'", "#7c3aed")}
        </Blatt>
        <p className="text-xs text-muted">Ziehen: Z verschiebt alles, A und B drehen die Strahlen, A&apos; schiebt die Parallele (auch über Z hinaus zur X-Figur). Bogen antippen oder überfahren zeigt seine Länge, »Längen zeigen« alle. 1 Kästchen = 1 cm.{!parallel && " Ohne Einrasten bewegt B' nur sich selbst."}</p>
      </div>
      <div className="card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button className="chip" onClick={() => setLage(VORLAGEN.v)}>V-Figur</button>
          <button className="chip" onClick={() => setLage(VORLAGEN.x)}>X-Figur</button>
          <label className="chip cursor-pointer"><input type="checkbox" className="mr-1" checked={parallel}
            onChange={e => { setParallel(e.target.checked); if (e.target.checked) setLage(l => ({ ...l, t2: l.t1 })); }} />parallel einrasten</label>
          <label className="chip cursor-pointer"><input type="checkbox" className="mr-1" checked={laengen} onChange={e => setLaengen(e.target.checked)} />Längen zeigen</label>
        </div>
        <Chips wahl={satz} setze={setSatz} optionen={SAETZE} />
        <div className="flex flex-col gap-2">
          {gleichungen.map((g, i) => {
            const ok = gleichesVerhaeltnis(g.links[1], g.links[3], g.rechts[1], g.rechts[3]);
            return (
              <div key={i} className="rounded-xl border border-line p-3 text-sm">
                <p className="font-bold text-base">
                  <span style={{ color: BLAU }}>{g.links[0]} : {g.links[2]}</span> = <span style={{ color: ORANGE }}>{g.rechts[0]} : {g.rechts[2]}</span>
                </p>
                <p>{de(g.links[1])} : {de(g.links[3])} = <b>{de(g.links[1] / g.links[3], 3)}</b> &nbsp;|&nbsp; {de(g.rechts[1])} : {de(g.rechts[3])} = <b>{de(g.rechts[1] / g.rechts[3], 3)}</b></p>
                <p className={`font-bold ${ok ? "text-ok" : "text-bad"}`}>{ok ? "✔ gleiche Verhältnisse" : "✘ verschieden"}</p>
              </div>
            );
          })}
        </div>
        <p className={`text-sm font-bold ${istParallel ? "text-ok" : "text-bad"}`}>
          {istParallel ? "AB ∥ A'B'" : "AB und A'B' sind nicht parallel — die Strahlensätze gelten nicht."}
        </p>
        <p className="text-sm">{k < 0 ? "X-Figur: Z liegt zwischen den Parallelen." : "V-Figur: beide Parallelen auf derselben Seite von Z."} A&apos; ist das Bild von A bei der zentrischen Streckung mit Zentrum Z und <b>k = {de(k)}</b>{istParallel ? <>, ebenso B&apos;. Die Dreiecke ZAB und ZA&apos;B&apos; sind ähnlich.</> : "."}</p>
        {satz === "s1b" && k < 0 && <p className="text-xs text-muted">In der X-Figur ist AA&apos; = ZA + ZA&apos; — die Abschnitte-Form gilt trotzdem, ist hier aber unüblich.</p>}
        {!parallel && <p className="text-xs text-muted">Umkehrung: Stimmen ZA : ZA&apos; und ZB : ZB&apos; überein, sind die Geraden parallel. Probier es: Zieh B&apos;, bis der 1. Strahlensatz ✔ zeigt. Beim 2. Strahlensatz gilt die Umkehrung nicht.</p>}
      </div>
    </section>
  );
}

function Erklaerung() {
  const KARTEN = [
    { titel: "Strahlensatzfigur", text: "Zwei Geraden (Strahlen) schneiden sich im Punkt Z. Zwei parallele Geraden schneiden beide Strahlen: die eine in A und B, die andere in A' und B'. Liegen beide Parallelen auf derselben Seite von Z, heißt das V-Figur, liegt Z dazwischen, X-Figur." },
    { titel: "1. Strahlensatz", text: "Die Abschnitte auf dem einen Strahl stehen im selben Verhältnis wie die entsprechenden Abschnitte auf dem anderen: ZA : ZA' = ZB : ZB'. In der V-Figur gilt auch ZA : AA' = ZB : BB'." },
    { titel: "2. Strahlensatz", text: "Die Parallelstrecken stehen im selben Verhältnis wie die Strecken ab Z auf einem Strahl: AB : A'B' = ZA : ZA' = ZB : ZB'. Wichtig: immer ab Z messen — nie AA' nehmen!" },
    { titel: "Warum gilt das?", text: "A' und B' entstehen aus A und B durch eine zentrische Streckung mit Zentrum Z und Faktor k. Alle Längen ab Z werden mit |k| multipliziert, also auch AB. Die Dreiecke ZAB und ZA'B' sind ähnlich (gleiche Winkel, WW)." },
    { titel: "Umkehrung", text: "Gilt ZA : ZA' = ZB : ZB', dann sind AB und A'B' parallel. So prüft man Parallelität durch Messen. Die Umkehrung des 2. Strahlensatzes gilt dagegen nicht." },
    { titel: "So rechnest du", text: "1. Figur erkennen: Wo ist Z, welche Strecken sind parallel? 2. Passenden Satz wählen und Verhältnisgleichung aufschreiben, die Unbekannte x in den Zähler. 3. Nach x auflösen (über Kreuz multiplizieren). 4. Probe: Ist das Ergebnis plausibel?" },
  ];
  return (
    <section className="card p-4 flex flex-col gap-3">
      <h3 className="font-black">Die Strahlensätze</h3>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {KARTEN.map(k => <div key={k.titel} className="rounded-xl border border-line p-3 text-sm"><b className="text-accent">{k.titel}</b><p className="mt-1">{k.text}</p></div>)}
      </div>
    </section>
  );
}
