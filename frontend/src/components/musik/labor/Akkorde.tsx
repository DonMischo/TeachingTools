"use client";
/** Akkorde: sechs Klänge auf der Tastatur, rein oder wie am Klavier gestimmt, und eine Folge, deren Schluss man selbst wählt. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { AKKORDE, akkordFrequenzen, midi, type Akkord } from "@/lib/musik/harmonie";
import { folge } from "@/lib/musik/klang";
import { MitVerweisen } from "../Verweis";
import { useToene } from "../useToene";

const WEISS = [0, 2, 4, 5, 7, 9, 11, 12], SCHWARZ: [number, number][] = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]];
const NOTEN = ["C", "Cis/Des", "D", "Dis/Es", "E", "F", "Fis/Ges", "G", "Gis/As", "A", "B", "H", "C"];

function Tasten({ an }: { an: number[] }) {
  const farbe = (h: number, sonst: string) => ({ fill: an.includes(h) ? "var(--accent)" : sonst, stroke: "var(--text-muted)" });
  return (
    <svg viewBox="0 0 320 120" className="w-full max-w-md" role="img" aria-label={`Tasten: ${an.map(h => NOTEN[h]).join(", ")}`}>
      {WEISS.map((h, i) => <rect key={h} x={i * 40 + 1} y={1} width={38} height={118} rx={4} style={farbe(h, "var(--surface)")} />)}
      {SCHWARZ.map(([h, i]) => <rect key={h} x={i * 40 - 13} y={1} width={26} height={72} rx={3} style={farbe(h, "var(--text)")} />)}
    </svg>
  );
}

/** Grad der Spannung nur zum Zeichnen: Grundakkord 0, Dominante 2 */
type Schritt = { name: string; m: number[]; stufe: number };
const C: Schritt = { name: "C", m: [48, 60, 64, 67], stufe: 0 }, F: Schritt = { name: "F", m: [41, 60, 65, 69], stufe: 1 }, G7: Schritt = { name: "G7", m: [43, 59, 65, 67], stufe: 2 };
const ENDEN: { id: string; name: string; text: string; schritt: Schritt }[] = [
  { id: "heim", name: "Zurück zum C", schritt: C, text: "Der Ton H rutscht einen Halbton hinauf zum C, das F hinunter zum E. So eine Folge heißt [[kadenz|Kadenz]]. Sie beendet in Europa seit Jahrhunderten Stücke." },
  { id: "trug", name: "Nach a-Moll", schritt: { name: "a-Moll", m: [45, 60, 64, 69], stufe: 1 }, text: "Fast wie erwartet, aber der Bass geht woandershin. Diese Wendung heißt Trugschluss. Damit verlängern Komponisten ein Stück." },
  { id: "offen", name: "Gar nicht auflösen", schritt: { ...G7, name: "G7 bleibt" }, text: "Der Klang bleibt offen. Im [[blues|Blues]] ist genau so ein Septakkord das Zuhause und muss nirgendwohin." },
];
const zuHz = (s: Schritt[], dauer: number, ende: number) => s.map((x, i) => ({ hz: x.m.map(midi), s: i === s.length - 1 ? ende : dauer }));

export default function Akkorde() {
  const melden = useSimMelden(), { an, spiele } = useToene();
  const [a, setA] = useState<Akkord>("dur"), [rein, setRein] = useState(false), [ende, setEnde] = useState<(typeof ENDEN)[number] | null>(null);
  const klinge = (x: Akkord, r: boolean) => { if (spiele(`${x}${r}`, () => { const f = akkordFrequenzen(x, r); return folge([...f.map(h => ({ hz: [h], s: 0.35 })), { hz: f, s: 2.4 }]); }, 2.4 + 0.35 * AKKORDE[x].halbtoene.length)) melden.erkundet(`Akkord ${AKKORDE[x].name}${r ? ", rein" : ""}`, "labor"); };
  const bogen = [C, F, G7, ...(ende ? [ende.schritt] : [])];

  return (
    <section className="flex flex-col gap-4" aria-label="Akkorde">
      <div className="card grid gap-5 p-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-black">Drei oder vier Töne zugleich</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(Object.keys(AKKORDE) as Akkord[]).map(x => <button key={x} type="button" aria-pressed={a === x} onClick={() => { setA(x); klinge(x, rein); }} className={`min-h-12 rounded-lg border px-3 text-left font-bold ${a === x ? "border-accent bg-accent text-accent-fg" : "border-line bg-page hover:border-accent"}`}>{AKKORDE[x].name}</button>)}
          </div>
          <p>{AKKORDE[a].text}</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Stimmung">
            {([[false, "wie am Klavier"], [true, "rein gestimmt"]] as const).map(([r, n]) => <button key={n} type="button" aria-pressed={rein === r} onClick={() => { setRein(r); klinge(a, r); }} className={`chip min-h-10 ${rein === r ? "chip-on" : ""}`}>{n}</button>)}
          </div>
          <p className="text-sm text-muted">Höre Dur in beiden Fassungen. Am Klavier ist die große Terz etwa 14 Cent zu weit und wabert leicht. Rein gestimmt steht der Klang still.</p>
        </div>
        <div className="flex flex-col justify-center gap-2"><Tasten an={AKKORDE[a].halbtoene} />
          <p className="text-sm text-muted tabular-nums">{AKKORDE[a].halbtoene.map(h => NOTEN[h]).join(", ")}: {akkordFrequenzen(a, rein).map(f => f.toFixed(1).replace(".", ",")).join(", ")} Hertz</p></div>
      </div>

      <div className="card flex flex-col gap-4 p-4">
        <h2 className="text-lg font-black">Spannung und Lösung</h2>
        <p className="max-w-prose">Hör dir die drei Akkorde an. Beim letzten warten viele, die mit Popmusik oder Klassik aufgewachsen sind, auf etwas. Wähle dann selbst, wie es weitergeht.</p>
        <svg viewBox="0 0 400 130" className="w-full max-w-2xl text-accent" role="img" aria-label={`Akkordfolge ${bogen.map(s => s.name).join(", ")}`}>
          <path d={`M${bogen.map((s, i) => `${50 + i * 100} ${95 - s.stufe * 36}`).join("L")}`} fill="none" stroke="currentColor" strokeWidth={3} />
          {!ende && <path d="M250 23L350 59" stroke="currentColor" strokeWidth={3} strokeDasharray="4 8" strokeLinecap="round" />}
          {bogen.map((s, i) => <g key={i}><circle cx={50 + i * 100} cy={95 - s.stufe * 36} r={8} fill="currentColor" /><text x={50 + i * 100} y={122} textAnchor="middle" fontSize={15} fontWeight={700} style={{ fill: "var(--text)" }}>{s.name}</text></g>)}
          {!ende && <text x={350} y={122} textAnchor="middle" fontSize={15} fontWeight={700} style={{ fill: "var(--text-muted)" }}>?</text>}
        </svg>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setEnde(null); if (spiele("offen0", () => folge(zuHz([C, F, G7], 0.9, 1.8)), 3.7)) melden.erkundet("Akkordfolge ohne Schluss", "labor"); }} className="btn-primary min-h-11">{an === "offen0" ? "Anhalten" : "C, F, G7 anhören"}</button>
          {ENDEN.map(e => <button key={e.id} type="button" aria-pressed={ende?.id === e.id} onClick={() => { setEnde(e); if (spiele(e.id, () => folge(zuHz([C, F, G7, e.schritt], 0.9, 2.2)), 5)) melden.erkundet(`Schluss: ${e.name}`, "labor"); }} className={`chip min-h-11 ${ende?.id === e.id ? "chip-on" : ""}`}>{e.name}</button>)}
        </div>
        {ende && <p className="max-w-prose"><MitVerweisen text={ende.text} /></p>}
      </div>
    </section>
  );
}
