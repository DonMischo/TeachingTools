"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ARGUMENTE, AUFGABEN, BEFEHLE, MAX_ZEILEN, MIT_ARG, erklaere, pruefe, punkteFuer, verfolge, zeilenZahl, type Aufgabe, type Zeile } from "@/lib/hacking/assembler";
import { assemblerAufgabe, lade, markiere } from "@/lib/hacking/fortschritt";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const leer = (): Zeile[] => Array.from({ length: MAX_ZEILEN }, () => ({ op: "NOP" as const }));

/** Die Befehle in Alltagssprache, für alle, die noch nie programmiert haben. */
const BEFEHL_TEXT: { op: string; text: string }[] = [
  { op: "IN", text: "holt die nächste Zahl vom Eingabeband und legt sie in ACC" },
  { op: "OUT", text: "nimmt die Zahl aus ACC und legt sie aufs Ausgabeband" },
  { op: "ADD  x", text: "zählt x zu ACC dazu (x ist eine Zahl oder BAK)" },
  { op: "SUB  x", text: "zieht x von ACC ab" },
  { op: "NEG", text: "dreht das Vorzeichen von ACC um: aus 4 wird −4" },
  { op: "SAV", text: "schreibt ACC auf den Merkzettel BAK (ACC behält die Zahl)" },
  { op: "SWP", text: "tauscht die Zahlen in ACC und BAK" },
  { op: "NOP", text: "macht nichts – eine leere Zeile" },
];

export default function Assembler({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const [nr, setNr] = useState(0);
  const [prog, setProg] = useState<Zeile[]>(leer);
  const [punkte, setPunkte] = useState(0);
  const [gespeichert, setGespeichert] = useState<number[]>([]);
  const [bericht, setBericht] = useState<ReturnType<typeof pruefe> | null>(null);
  const [tipp, setTipp] = useState(false);
  const [zeigErkl, setZeigErkl] = useState(true);
  const { erg, melde } = useEnde(onEnde);
  const a: Aufgabe = AUFGABEN[nr];
  const eingaben = useMemo(() => a.tests.map(t => t.ein), [a]);

  // Gespeicherter Fortschritt: gelöste Aufgaben bleiben gelöst, es geht bei der ersten offenen weiter
  useEffect(() => {
    const g = lade().assembler;
    setGespeichert(g);
    const erste = AUFGABEN.findIndex((_, k) => !(g[k] > 0));
    if (erste > 0) { setNr(erste); setZeigErkl(false); }
  }, []);
  const frei = (k: number) => k === 0 || gespeichert[k - 1] > 0;
  const waehle = (k: number) => { setNr(k); setProg(leer()); setBericht(null); setTipp(false); };

  const setze = (i: number, z: Zeile) => { setProg(p => p.map((q, k) => (k === i ? z : q))); setBericht(null); };
  const lauf = () => {
    const b = pruefe(a, prog);
    setBericht(b);
    if (!b.ok) return;
    const pkt = punkteFuer(a, prog);
    const p = punkte + pkt;
    setPunkte(p);
    assemblerAufgabe(nr, pkt);
    if (zeilenZahl(prog) <= a.referenz.length) markiere(`kurz:${a.id}`);
    setGespeichert(g => { const n = [...g]; while (n.length <= nr) n.push(0); n[nr] = Math.max(n[nr], pkt); return n; });
    if (nr === AUFGABEN.length - 1) { melde(true, p, `Alle ${AUFGABEN.length} Aufgaben gelöst.`); return; }
    setTimeout(() => { setNr(nr + 1); setProg(leer()); setBericht(null); setTipp(false); }, 900);
  };

  return (
    <div className="flex flex-col gap-4">
      <details className="hx-box p-3 text-sm" open={zeigErkl} onToggle={e => setZeigErkl((e.target as HTMLDetailsElement).open)}>
        <summary className="hx-mono font-black cursor-pointer">❓ WAS IST DAS HIER? (für alle, die noch nie programmiert haben)</summary>
        <div className="flex flex-col gap-3 mt-3 max-w-3xl leading-relaxed">
          <p><b>Im Herzen jedes Computers sitzt der Prozessor (CPU).</b> Er kann nur ganz winzige Schritte – eine Zahl holen, zwei Zahlen addieren, eine Zahl hinausgeben –, aber Milliarden davon pro Sekunde. Eine Liste solcher Schritte heißt <b>Programm</b>. Jedes Spiel, jede App und jedes Video besteht am Ende aus solchen Listen.</p>
          <p>Hier steuerst du einen winzigen Prozessor. Er hat <b>zwei Fächer</b>, in die je <b>eine Zahl</b> passt:</p>
          <ul className="list-disc pl-5">
            <li><b>ACC</b> (»Akkumulator«) ist wie das Display eines Taschenrechners: Hier steht die Zahl, mit der gerade gearbeitet wird. Gerechnet wird immer in ACC.</li>
            <li><b>BAK</b> (»Backup«) ist ein Merkzettel: Du kannst dir hier eine Zahl aufheben, während ACC etwas anderes tut.</li>
          </ul>
          <p>Die Zahlen kommen auf einem <b>Förderband</b> an (<b>Eingabe</b>) und müssen auf einem zweiten Band wieder hinaus (<b>Ausgabe</b>) – so, wie du es in der Aufgabe unter »Soll« siehst.</p>
          <p><b>Wie läuft das Programm?</b> Von <b>oben nach unten, eine Zeile nach der anderen</b>. Ist es unten angekommen, fängt es oben mit der nächsten Zahl wieder an – bis das Eingabeband leer ist. Du schreibst also nur auf, was mit <b>einer</b> Zahl passieren soll.</p>
          <div>
            <div className="hx-mono text-xs opacity-70 mb-1">DIE BEFEHLE</div>
            <dl className="grid gap-x-3 gap-y-1 sm:grid-cols-[6rem_1fr] hx-mono text-xs">
              {BEFEHL_TEXT.map(b => (<div key={b.op} className="contents"><dt className="font-black hx-glow whitespace-pre">{b.op}</dt><dd className="opacity-85">{b.text}</dd></div>))}
            </dl>
          </div>
          <p><b>Ein Beispiel:</b> Mit dem Programm <span className="hx-mono">IN · ADD 3 · OUT</span> und der Zahl 4 auf dem Eingabeband passiert Folgendes: IN holt die 4 nach ACC. ADD 3 macht daraus 7. OUT legt die 7 aufs Ausgabeband. Danach beginnt das Programm von vorn mit der nächsten Zahl.</p>
          <p>💡 <b>Tipp:</b> Schreib dein Programm und klicke dann auf <b>»▶ Schritt für Schritt«</b> – dort siehst du, was ACC, BAK und die beiden Bänder bei jeder Zeile tun.</p>
        </div>
      </details>

      <div className="flex gap-1.5 flex-wrap items-center" role="group" aria-label="Aufgaben">
        {AUFGABEN.map((x, k) => (
          <button key={x.id} className={`hx-btn ${k === nr ? "hx-feld an" : ""}`} disabled={!frei(k) || !!erg} onClick={() => waehle(k)} title={x.name}>
            {gespeichert[k] > 0 ? "✔" : frei(k) ? "" : "🔒"} {k + 1}
          </button>
        ))}
        <span className="hx-mono text-xs opacity-60">gelöste Aufgaben merkt sich der Browser</span>
      </div>
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>AUFGABE {nr + 1}/{AUFGABEN.length}: {a.name}</span><span>PUNKTE {punkte}</span></div>
      <p className="text-sm max-w-2xl">{a.text} <button className="underline text-xs hx-mono" onClick={() => setTipp(t => !t)}>{tipp ? "Tipp verbergen" : "💡 Tipp"}</button></p>
      {tipp && <p className="hx-box p-2 text-sm max-w-2xl">{a.tipp}</p>}

      <div className="grid gap-4 md:grid-cols-[22rem_1fr]">
        <div className="hx-box p-3 flex flex-col gap-1.5" role="group" aria-label="Programm">
          <div className="hx-mono text-xs opacity-70">DEIN PROGRAMM (läuft von oben nach unten)</div>
          {prog.map((z, i) => (
            <div key={i} className="flex flex-col">
              <div className="flex gap-1.5 items-center hx-mono text-sm">
                <span className="opacity-50 w-4">{i + 1}</span>
                <select className="hx-feld px-1 py-1" value={z.op} disabled={!!erg} aria-label={`Zeile ${i + 1} Befehl`}
                  onChange={e => { const op = e.target.value as Zeile["op"]; setze(i, { op, arg: MIT_ARG.includes(op) ? "1" : undefined }); }}>
                  {BEFEHLE.map(b => <option key={b}>{b}</option>)}
                </select>
                {MIT_ARG.includes(z.op) && (
                  <select className="hx-feld px-1 py-1" value={z.arg} disabled={!!erg} aria-label={`Zeile ${i + 1} Wert`} onChange={e => setze(i, { ...z, arg: e.target.value })}>
                    {ARGUMENTE.map(x => <option key={x}>{x}</option>)}
                  </select>
                )}
              </div>
              {z.op !== "NOP" && <span className="text-[11px] opacity-65 pl-6">{erklaere(z)}</span>}
            </div>
          ))}
          <div className="flex gap-2 mt-2 flex-wrap"><button className="hx-btn" onClick={lauf} disabled={!!erg}>▶ Ausführen</button><button className="hx-btn" onClick={() => { setProg(leer()); setBericht(null); }} disabled={!!erg}>Leeren</button></div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="hx-box p-3 hx-mono text-sm flex flex-col gap-2">
            <div className="opacity-70 text-xs">TESTS (das Programm läuft für jede Zahl von vorn)</div>
            {a.tests.map((te, i) => {
              const e = bericht?.ergebnisse[i];
              return (
                <div key={i}>
                  <div>Eingabeband: {te.ein.join(", ")}</div>
                  <div>Ausgabeband soll sein: {te.aus.join(", ")}</div>
                  {e && <div className={e.ok ? "hx-glow" : ""} style={e.ok ? undefined : { color: "#ff3b5c" }}>{e.ok ? "✔ stimmt" : `✖ Ist: ${e.ist.join(", ") || "–"}`}</div>}
                </div>
              );
            })}
            {bericht?.ok && nr < AUFGABEN.length - 1 && <div className="hx-glow">▣ Aufgabe gelöst – nächste …</div>}
            <p className="text-xs opacity-70 mt-auto">Weniger Zeilen geben mehr Punkte.</p>
          </div>
          <Ablauf key={nr} prog={prog} tests={eingaben} />
        </div>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}

/** Schritt für Schritt: ACC, BAK und die beiden Förderbänder zum Zusehen. */
function Ablauf({ prog, tests }: { prog: Zeile[]; tests: number[][] }) {
  const [test, setTest] = useState(0);
  const [offen, setOffen] = useState(false);
  const [i, setI] = useState(-1);
  const [auto, setAuto] = useState(false);
  const schritte = useMemo(() => verfolge(prog, tests[test], 120), [prog, tests, test]);
  const ein = tests[test];
  const s = i >= 0 ? schritte[Math.min(i, schritte.length - 1)] : null;
  const ref = useRef(schritte);
  ref.current = schritte;
  useEffect(() => { setI(-1); setAuto(false); }, [prog, test]);
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => setI(k => { if (k + 1 >= ref.current.length || ref.current[Math.min(k, ref.current.length - 1)]?.ende) { setAuto(false); return k; } return k + 1; }), 700);
    return () => clearInterval(t);
  }, [auto]);
  const ende = !!s?.ende;
  const aktiv = (k: number) => !!s && s.zeile === k;
  const gelesen = s?.pos ?? 0;

  if (!offen) return <button className="hx-btn self-start" onClick={() => setOffen(true)}>▶ Schritt für Schritt – sieh deinem Programm zu</button>;
  return (
    <div className="hx-box p-3 flex flex-col gap-3 hx-mono text-sm" role="group" aria-label="Schritt für Schritt">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs opacity-70">SO LÄUFT DEIN PROGRAMM</span>
        {tests.length > 1 && tests.map((_, k) => <button key={k} className={`hx-btn ${k === test ? "hx-feld an" : ""}`} onClick={() => setTest(k)}>Test {k + 1}</button>)}
        <button className="hx-btn ml-auto" onClick={() => setOffen(false)} aria-label="Schließen">✕</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-start">
        <div>
          <div className="text-xs opacity-70 mb-1">EINGABEBAND ➜</div>
          <div className="flex gap-1 flex-wrap">{ein.map((z, k) => <span key={k} className={`hx-feld w-9 h-8 text-sm ${k < gelesen ? "opacity-30" : k === gelesen && !ende ? "rand" : ""}`}>{z}</span>)}</div>
          <div className="text-xs opacity-70 mt-3 mb-1">AUSGABEBAND ➜</div>
          <div className="flex gap-1 flex-wrap min-h-8">{(s?.ausgabe ?? []).map((z, k) => <span key={k} className="hx-feld an w-9 h-8 text-sm">{z}</span>)}{!s?.ausgabe.length && <span className="opacity-40 text-xs self-center">noch leer</span>}</div>
        </div>
        <div className="flex gap-2">
          <div className="hx-feld flex-col w-20 h-20" title="ACC: hier wird gerechnet"><span className="text-[10px] opacity-70">ACC</span><span className="text-2xl font-black hx-glow">{s?.acc ?? 0}</span></div>
          <div className="hx-feld flex-col w-20 h-20" title="BAK: der Merkzettel"><span className="text-[10px] opacity-70">BAK</span><span className="text-2xl font-black">{s?.bak ?? 0}</span></div>
        </div>
      </div>
      <div className="flex flex-col gap-0.5">
        {prog.map((z, k) => (z.op === "NOP" && !aktiv(k) ? null : (
          <div key={k} className={`px-2 py-0.5 rounded ${aktiv(k) ? "hx-feld an" : "opacity-60"}`} style={aktiv(k) ? { justifyContent: "flex-start" } : undefined}>{k + 1}  {z.op}{z.arg ? ` ${z.arg}` : ""}</div>
        )))}
      </div>
      <p className="text-xs min-h-8" aria-live="polite">{s ? s.text : "Drücke »Schritt«: Das Programm führt eine Zeile aus, du siehst, was dabei passiert."}</p>
      <div className="flex gap-2 flex-wrap">
        <button className="hx-btn" onClick={() => setI(k => Math.min(k + 1, schritte.length - 1))} disabled={ende || i >= schritte.length - 1}>▶ Schritt</button>
        <button className="hx-btn" onClick={() => setAuto(a => !a)} disabled={ende}>{auto ? "⏸ Pause" : "⏩ Automatisch"}</button>
        <button className="hx-btn" onClick={() => { setI(-1); setAuto(false); }}>↺ Von vorn</button>
      </div>
    </div>
  );
}
