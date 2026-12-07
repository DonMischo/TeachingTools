"use client";
/**
 * Strahlensätze vorgeführt: drei Alltagsszenen Schritt für Schritt
 * (Baumhöhe per Schatten, Daumensprung, Lochkamera). Jeder Schritt
 * hebt die Teile der Skizze hervor, um die es gerade geht.
 */
import { useState, type ReactNode } from "react";
import { Chips } from "@/components/prozent/ui";
import { Boegen, type BogenDaten } from "./Bogen";

type Schritt = { text: string; an: string[]; rechnung?: string };
type Szene = { id: string; label: string; schritte: Schritt[]; bild: (an: (id: string) => boolean) => ReactNode };

const AKZENT = "var(--color-accent)", FG = "var(--color-fg)", MUTED = "var(--color-muted)";
const strich = (an: boolean, normal = MUTED) => ({ stroke: an ? AKZENT : normal, strokeWidth: an ? 4 : 2 });
const Schrift = ({ x, y, an, children, anker = "middle" }: { x: number; y: number; an: boolean; children: ReactNode; anker?: "start" | "middle" | "end" }) => (
  <text x={x} y={y} textAnchor={anker} fontSize={14} fontWeight={800} fill={an ? AKZENT : FG} stroke="var(--color-surface)" strokeWidth={4} paintOrder="stroke">{children}</text>
);
/** Maßbogen unter einer waagrechten Strecke, wie beim Größen-Umrechnen; hervorgehoben in Akzentfarbe */
const masz = (key: string, x1: number, y1: number, x2: number, y2: number, h: number, an: (id: string) => boolean, text: string): BogenDaten =>
  ({ key, p: { x: x1, y: y1 }, q: { x: x2, y: y2 }, n: { x: 0, y: 1 }, h, farbe: an(key) ? AKZENT : MUTED, text });
const Punkt = ({ x, y, name, dx = 0, dy = -10 }: { x: number; y: number; name: string; dx?: number; dy?: number }) => (
  <g><circle cx={x} cy={y} r={3.5} fill={FG} /><text x={x + dx} y={y + dy} textAnchor="middle" fontSize={12} fontWeight={900} fill={MUTED}>{name}</text></g>
);

const SZENEN: Szene[] = [
  {
    id: "schatten", label: "🌳 Baumhöhe per Schatten",
    schritte: [
      { text: "Ein 1,5 m hoher Stab und ein Baum stehen senkrecht auf ebenem Boden. Man stellt den Stab so, dass beide Schatten am selben Punkt Z enden.", an: ["stab", "baum"] },
      { text: "Der Sonnenstrahl über Stab- und Baumspitze und der Boden sind zwei Strahlen, die in Z beginnen. Stab und Baum sind parallel (beide senkrecht): eine V-Figur.", an: ["strahl", "boden"] },
      { text: "Gemessen: Der Stabschatten ist ZA = 2 m lang, der Baumschatten ZA' = 12 m.", an: ["za", "za2"] },
      { text: "2. Strahlensatz: Die Parallelen verhalten sich wie die Strecken ab Z.", an: ["stab", "baum", "za", "za2"], rechnung: "h : 1,5 m = 12 m : 2 m" },
      { text: "Nach h auflösen. Der Baum ist sechsmal so hoch wie der Stab, weil sein Schatten sechsmal so lang ist.", an: ["baum"], rechnung: "h = 1,5 m · 12 : 2 = 9 m" },
    ],
    bild: an => (
      <>
        <circle cx={350} cy={14} r={13} fill="#facc15" />
        <line x1={20} y1={230} x2={460} y2={230} {...strich(an("boden"))} />
        <line x1={50} y1={230} x2={347} y2={7} {...strich(an("strahl"), "#ca8a04")} strokeDasharray="6 4" />
        <rect x={285} y={150} width={10} height={80} fill="#92400e" />
        <circle cx={290} cy={95} r={42} fill="#16a34a" opacity={0.35} />
        <line x1={290} y1={230} x2={290} y2={50} {...strich(an("baum"), FG)} />
        <line x1={90} y1={230} x2={90} y2={200} {...strich(an("stab"), FG)} />
        <Boegen id="b-schatten" boegen={[
          masz("za", 50, 230, 90, 230, 40, an, "2 m"), masz("za2", 50, 230, 290, 230, 88, an, "12 m"),
        ]} />
        <Schrift x={100} y={210} an={an("stab")} anker="start">1,5 m</Schrift>
        <Schrift x={300} y={150} an={an("baum")} anker="start">h = ?</Schrift>
        <Punkt x={50} y={230} name="Z" dx={-10} dy={4} /><Punkt x={90} y={230} name="A" dx={8} dy={14} /><Punkt x={90} y={200} name="B" dx={-8} />
        <Punkt x={290} y={230} name="A'" dx={12} dy={14} /><Punkt x={290} y={50} name="B'" dx={-12} />
      </>
    ),
  },
  {
    id: "daumen", label: "👍 Daumensprung",
    schritte: [
      { text: "Arm ausstrecken, Daumen hoch. Erst nur mit dem linken, dann nur mit dem rechten Auge über den Daumen peilen: Der Daumen »springt« am Ziel zur Seite.", an: ["augen", "daumen"] },
      { text: "Die beiden Sehstrahlen kreuzen sich im Daumen Z. Augenabstand und Sprungweite liegen parallel: eine X-Figur.", an: ["sicht"] },
      { text: "Bekannt: Augenabstand AB ≈ 6 cm, Armlänge ZA ≈ 60 cm. Am Haus schätzt man die Sprungweite A'B' ≈ 50 m (z. B. über die Länge der Häuserzeile).", an: ["augen", "arm", "sprung"] },
      { text: "2. Strahlensatz: Entfernung zur Armlänge wie Sprungweite zum Augenabstand.", an: ["arm", "x", "augen", "sprung"], rechnung: "x : 60 cm = 50 m : 6 cm" },
      { text: "Weil 60 : 6 = 10 ist, gilt die Faustregel: Entfernung ≈ 10 · Sprungweite.", an: ["x"], rechnung: "x = 50 m · 60 : 6 = 500 m" },
    ],
    bild: an => (
      <>
        <circle cx={30} cy={130} r={30} fill="#fde68a" opacity={0.6} />
        <line x1={44} y1={110} x2={460} y2={214} {...strich(an("sicht"))} strokeDasharray="6 4" />
        <line x1={44} y1={150} x2={460} y2={46} {...strich(an("sicht"))} strokeDasharray="6 4" />
        <line x1={44} y1={110} x2={44} y2={150} {...strich(an("augen"), FG)} />
        <rect x={116} y={118} width={8} height={24} rx={4} fill={an("daumen") ? AKZENT : "#d97706"} />
        <rect x={420} y={30} width={50} height={200} fill="var(--color-line)" />
        <line x1={460} y1={46} x2={460} y2={214} {...strich(an("sprung"), FG)} />
        <path d="M44 150 V232 M120 142 V232 M460 214 V232" stroke={MUTED} strokeWidth={1} strokeDasharray="3 4" />
        <Boegen id="b-daumen" boegen={[
          masz("arm", 44, 232, 120, 232, 40, an, "60 cm"), masz("x", 120, 232, 460, 232, 56, an, "x = ?"),
        ]} />
        <Schrift x={22} y={92} an={an("augen")} anker="start">6 cm</Schrift>
        <Schrift x={415} y={136} an={an("sprung")} anker="end">50 m</Schrift>
        <Punkt x={44} y={110} name="A" dx={-10} dy={0} /><Punkt x={44} y={150} name="B" dx={-10} dy={10} /><Punkt x={120} y={130} name="Z" dy={-16} />
        <Punkt x={460} y={214} name="A'" dx={-14} dy={14} /><Punkt x={460} y={46} name="B'" dx={-14} dy={-4} />
      </>
    ),
  },
  {
    id: "loch", label: "🕯️ Lochkamera",
    schritte: [
      { text: "Licht von der Flammenspitze und vom Fuß der Kerze geht geradlinig durch das kleine Loch Z und trifft hinten auf den Schirm.", an: ["licht"] },
      { text: "Die Lichtstrahlen kreuzen sich im Loch: eine X-Figur. Kerze und Bild auf dem Schirm sind parallel. Das Bild steht deshalb auf dem Kopf.", an: ["kerze", "bild"] },
      { text: "Gemessen: Kerze G = 30 cm, Gegenstandsweite g = 1,5 m = 150 cm, Bildweite b = 20 cm.", an: ["kerze", "g", "b"] },
      { text: "2. Strahlensatz: Bildgröße zu Gegenstandsgröße wie Bildweite zu Gegenstandsweite.", an: ["bild", "kerze", "b", "g"], rechnung: "B : 30 cm = 20 cm : 150 cm" },
      { text: "Die Kamera verkleinert mit k = −20 : 150 ≈ −0,13; das Minus heißt: auf dem Kopf.", an: ["bild"], rechnung: "B = 30 cm · 20 : 150 = 4 cm" },
    ],
    bild: an => (
      <>
        <rect x={300} y={60} width={130} height={140} fill="none" stroke={MUTED} strokeWidth={3} />
        <rect x={296} y={124} width={8} height={12} fill="var(--color-surface)" />
        <line x1={60} y1={60} x2={420} y2={165} {...strich(an("licht"), "#ca8a04")} strokeDasharray="6 4" />
        <line x1={60} y1={200} x2={420} y2={95} {...strich(an("licht"), "#ca8a04")} strokeDasharray="6 4" />
        <rect x={52} y={80} width={16} height={120} fill="#fef3c7" stroke="#d97706" />
        <path d="M60 58 q-8 12 0 22 q8 -10 0 -22" fill="#f97316" />
        <line x1={80} y1={60} x2={80} y2={200} {...strich(an("kerze"), FG)} />
        <line x1={420} y1={95} x2={420} y2={165} {...strich(an("bild"), FG)} />
        <path d="M60 200 V214 M300 136 V214 M420 165 V214" stroke={MUTED} strokeWidth={1} strokeDasharray="3 4" />
        <Boegen id="b-loch" boegen={[
          masz("g", 60, 214, 300, 214, 80, an, "g = 1,5 m"), masz("b", 300, 214, 420, 214, 80, an, "b = 20 cm"),
        ]} />
        <Schrift x={92} y={135} an={an("kerze")} anker="start">G = 30 cm</Schrift>
        <Schrift x={438} y={135} an={an("bild")} anker="start">B = ?</Schrift>
        <Punkt x={300} y={130} name="Z" dy={-14} />
      </>
    ),
  },
];

export default function StrahlAnwendungen() {
  const [id, setId] = useState(SZENEN[0].id);
  const [n, setN] = useState(0);
  const szene = SZENEN.find(s => s.id === id)!;
  const schritt = szene.schritte[n];
  const an = (x: string) => schritt.an.includes(x);
  return (
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="card p-3">
        <svg viewBox="0 0 480 290" className="w-full bg-surface rounded-xl" role="img" aria-label={szene.label}>{szene.bild(an)}</svg>
      </div>
      <div className="card p-4 flex flex-col gap-3">
        <Chips wahl={id} setze={x => { setId(x); setN(0); }} optionen={SZENEN.map(s => ({ id: s.id, label: s.label }))} />
        <p className="text-xs text-muted">Schritt {n + 1} von {szene.schritte.length}</p>
        <p className="text-sm">{schritt.text}</p>
        {schritt.rechnung && <p className="text-lg font-black text-accent">{schritt.rechnung}</p>}
        <div className="flex gap-2">
          <button className="btn-secondary" disabled={n === 0} onClick={() => setN(n - 1)}>◀ Zurück</button>
          <button className="btn-primary" disabled={n === szene.schritte.length - 1} onClick={() => setN(n + 1)}>Weiter ▶</button>
        </div>
        <ol className="list-decimal pl-5 text-xs text-muted">
          {szene.schritte.slice(0, n + 1).filter(s => s.rechnung).map(s => <li key={s.rechnung}>{s.rechnung}</li>)}
        </ol>
      </div>
    </section>
  );
}
