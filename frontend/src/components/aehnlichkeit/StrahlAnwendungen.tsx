"use client";
/**
 * Strahlensätze vorgeführt: drei Alltagsszenen Schritt für Schritt
 * (Baumhöhe per Schatten, Daumensprung, Lochkamera). Jeder Schritt
 * hebt die Teile der Skizze hervor, um die es gerade geht; gerechnet wird
 * als Bruchgleichung mit Rechenweg wie bei der Gleichungswaage.
 */
import { useState, type ReactNode } from "react";
import { Chips } from "@/components/prozent/ui";
import { Boegen, type BogenDaten } from "./Bogen";
import { Protokoll } from "@/components/waage/Balance";
import { Tex } from "@/components/Tex";

/** zeilen = so viele Zeilen der Gleichung stehen nach diesem Schritt im Rechenweg */
/** neben = Nebenrechnung in LaTeX, steht unter der Gleichung */
type Schritt = { text: string; an: string[]; zeilen?: number; neben?: string };
/** Rechenweg wie bei der Gleichungswaage: LaTeX links/rechts, op = Umformung, die zur nächsten Zeile führt */
type Zeile = { left: string; right: string; op?: string };
type Szene = { id: string; label: string; schritte: Schritt[]; gleichung: Zeile[]; bild: (an: (id: string) => boolean, alle: boolean) => ReactNode };
const m = (x: string) => String.raw`${x}\,\text{m}`, cm = (x: string) => String.raw`${x}\,\text{cm}`;
const bruch = (a: string, b: string) => String.raw`\frac{${a}}{${b}}`;

const AKZENT = "var(--color-accent)", FG = "var(--color-fg)", MUTED = "var(--color-muted)";
const strich = (an: boolean, normal = MUTED) => ({ stroke: an ? AKZENT : normal, strokeWidth: an ? 4 : 2 });
const Schrift = ({ x, y, an, children, anker = "middle" }: { x: number; y: number; an: boolean; children: ReactNode; anker?: "start" | "middle" | "end" }) => (
  <text x={x} y={y} textAnchor={anker} fontSize={14} fontWeight={800} fill={an ? AKZENT : FG} stroke="var(--color-surface)" strokeWidth={4} paintOrder="stroke">{children}</text>
);
/** Maßbogen unter einer waagrechten Strecke, wie beim Größen-Umrechnen; hervorgehoben in Akzentfarbe */
const masz = (key: string, x1: number, y1: number, x2: number, y2: number, h: number, an: (id: string) => boolean, text: string): BogenDaten =>
  ({ key, p: { x: x1, y: y1 }, q: { x: x2, y: y2 }, n: { x: 0, y: 1 }, h, farbe: an(key) ? AKZENT : MUTED, text, immer: an(key) });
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
      { text: "2. Strahlensatz als Bruchgleichung: links die Parallelen (Baum durch Stab), rechts die Strecken ab Z (Baumschatten durch Stabschatten). Das gesuchte h steht oben im Zähler.", an: ["stab", "baum", "za", "za2"], zeilen: 1 },
      { text: "Wie bei der Gleichungswaage: Auf beiden Seiten mal 1,5 m. Links kürzt sich 1,5 m weg, h steht allein.", an: ["baum"], zeilen: 2 },
      { text: "Den Bruch ausrechnen. Die Einheit m kürzt sich weg — der Baumschatten ist sechsmal so lang.", an: ["za", "za2"], zeilen: 3, neben: String.raw`\frac{12\,\text{m}}{2\,\text{m}} = \frac{12}{2} = 6` },
      { text: "Malnehmen: Der Baum ist 9 m hoch.", an: ["baum"], zeilen: 4 },
    ],
    gleichung: [
      { left: bruch("h", m("1{,}5")), right: bruch(m("12"), m("2")), op: "· 1,5 m" },
      { left: "h", right: String.raw`${bruch(m("12"), m("2"))} \cdot ${m("1{,}5")}` },
      { left: "h", right: String.raw`6 \cdot ${m("1{,}5")}` },
      { left: "h", right: m("9") },
    ],
    bild: (an, alle) => (
      <>
        <circle cx={350} cy={14} r={13} fill="#facc15" />
        <line x1={20} y1={230} x2={460} y2={230} {...strich(an("boden"))} />
        <line x1={50} y1={230} x2={347} y2={7} {...strich(an("strahl"), "#ca8a04")} strokeDasharray="6 4" />
        <rect x={285} y={150} width={10} height={80} fill="#92400e" />
        <circle cx={290} cy={95} r={42} fill="#16a34a" opacity={0.35} />
        <line x1={290} y1={230} x2={290} y2={50} {...strich(an("baum"), FG)} />
        <line x1={90} y1={230} x2={90} y2={200} {...strich(an("stab"), FG)} />
        <Boegen id="b-schatten" alle={alle} boegen={[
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
      { text: "2. Strahlensatz als Bruchgleichung: Strecken ab Z (Entfernung durch Armlänge) wie die Parallelen (Sprung durch Augenabstand). x steht oben im Zähler.", an: ["arm", "x", "augen", "sprung"], zeilen: 1 },
      { text: "Auf beiden Seiten mal 60 cm — dann steht x allein.", an: ["x", "arm"], zeilen: 2 },
      { text: "Umsortieren und den Bruch ausrechnen, die cm kürzen sich weg.", an: ["arm", "augen"], zeilen: 3, neben: String.raw`\frac{60\,\text{cm}}{6\,\text{cm}} = \frac{60}{6} = 10` },
      { text: "Das Haus ist etwa 500 m entfernt. Weil die Armlänge immer etwa zehnmal der Augenabstand ist, gilt die Faustregel: Entfernung ≈ 10 · Sprungweite.", an: ["x"], zeilen: 4 },
    ],
    gleichung: [
      { left: bruch("x", cm("60")), right: bruch(m("50"), cm("6")), op: "· 60 cm" },
      { left: "x", right: String.raw`${bruch(m("50"), cm("6"))} \cdot ${cm("60")}` },
      { left: "x", right: String.raw`${m("50")} \cdot ${bruch(cm("60"), cm("6"))} = ${m("50")} \cdot 10` },
      { left: "x", right: m("500") },
    ],
    bild: (an, alle) => (
      <>
        <circle cx={30} cy={130} r={30} fill="#fde68a" opacity={0.6} />
        <line x1={44} y1={110} x2={460} y2={214} {...strich(an("sicht"))} strokeDasharray="6 4" />
        <line x1={44} y1={150} x2={460} y2={46} {...strich(an("sicht"))} strokeDasharray="6 4" />
        <line x1={44} y1={110} x2={44} y2={150} {...strich(an("augen"), FG)} />
        <rect x={116} y={118} width={8} height={24} rx={4} fill={an("daumen") ? AKZENT : "#d97706"} />
        <rect x={420} y={30} width={50} height={200} fill="var(--color-line)" />
        <line x1={460} y1={46} x2={460} y2={214} {...strich(an("sprung"), FG)} />
        <path d="M44 150 V232 M120 142 V232 M460 214 V232" stroke={MUTED} strokeWidth={1} strokeDasharray="3 4" />
        <Boegen id="b-daumen" alle={alle} boegen={[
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
      { text: "2. Strahlensatz als Bruchgleichung: Bildgröße durch Kerzengröße wie Bildweite durch Gegenstandsweite — beide Weiten in cm. B steht oben im Zähler.", an: ["bild", "kerze", "b", "g"], zeilen: 1 },
      { text: "Auf beiden Seiten mal 30 cm — dann steht B allein.", an: ["bild", "kerze"], zeilen: 2 },
      { text: "Den Bruch kürzen (durch 10), die cm kürzen sich weg.", an: ["b", "g"], zeilen: 3, neben: String.raw`\frac{20\,\text{cm}}{150\,\text{cm}} = \frac{20}{150} = \frac{2}{15}` },
      { text: "Das Bild ist 4 cm groß. Die Kamera verkleinert mit k = −2/15 ≈ −0,13; das Minus heißt: Das Bild steht auf dem Kopf.", an: ["bild"], zeilen: 4 },
    ],
    gleichung: [
      { left: bruch("B", cm("30")), right: bruch(cm("20"), cm("150")), op: "· 30 cm" },
      { left: "B", right: String.raw`${bruch(cm("20"), cm("150"))} \cdot ${cm("30")}` },
      { left: "B", right: String.raw`${bruch("2", "15")} \cdot ${cm("30")}` },
      { left: "B", right: cm("4") },
    ],
    bild: (an, alle) => (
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
        <Boegen id="b-loch" alle={alle} boegen={[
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
  const [laengen, setLaengen] = useState(false);
  const szene = SZENEN.find(s => s.id === id)!;
  const schritt = szene.schritte[n];
  const an = (x: string) => schritt.an.includes(x);
  const zeilen = schritt.zeilen ?? 0;
  const zeile = zeilen > 0 ? szene.gleichung[zeilen - 1] : null, vorher = zeilen > 1 ? szene.gleichung[zeilen - 2] : null;
  return (
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="card p-3">
        <svg viewBox="0 0 480 290" className="w-full bg-surface rounded-xl" role="img" aria-label={szene.label}>{szene.bild(an, laengen)}</svg>
        {zeilen > 0 && <div className="mt-3"><Protokoll tex lines={szene.gleichung.slice(0, zeilen).map((z, i) => ({ ...z, op: i < zeilen - 1 ? z.op : undefined }))} /></div>}
      </div>
      <div className="card p-4 flex flex-col gap-3">
        <Chips wahl={id} setze={x => { setId(x); setN(0); }} optionen={SZENEN.map(s => ({ id: s.id, label: s.label }))} />
        <label className="chip cursor-pointer self-start"><input type="checkbox" className="mr-1" checked={laengen} onChange={e => setLaengen(e.target.checked)} />Längen zeigen</label>
        <p className="text-xs text-muted">Schritt {n + 1} von {szene.schritte.length}</p>
        <p className="text-sm">{schritt.text}</p>
        {zeile && (
          <div className="rounded-xl border border-line bg-page px-3 py-2 flex flex-col items-center gap-1 overflow-x-auto">
            {vorher?.op && <span className="self-end text-accent text-sm font-bold">| {vorher.op}</span>}
            <span className="text-xl"><Tex display tex={`${zeile.left} = ${zeile.right}`} /></span>
            {schritt.neben && <span className="text-muted"><span className="text-xs font-bold mr-2">Nebenrechnung</span><Tex tex={schritt.neben} /></span>}
          </div>
        )}
        <div className="flex gap-2 select-none">
          <button className="btn-secondary" disabled={n === 0} onClick={() => setN(n - 1)}>◀ Zurück</button>
          <button className="btn-primary" disabled={n === szene.schritte.length - 1} onClick={() => setN(n + 1)}>Weiter ▶</button>
        </div>
      </div>
    </section>
  );
}
