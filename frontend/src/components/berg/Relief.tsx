"use client";
/** Blatt 1: das Gebirge zum Ausprobieren, mit Seitenansicht und vier Aufträgen */
import { useMemo, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { REAKTIONEN, waerme, waermeWort } from "@/lib/berg/faelle";
import { dazu, type BlattProps } from "@/lib/berg/sitzung";
import { MAX, Schar } from "@/lib/berg/teilchen";
import { Frage, Regler } from "@/components/bausteine/Lernteile";
import { Bergbild, Verteilung } from "./Aufbau";

interface Anzeige { drueben: number; hin: number; her: number; energien: number[]; zeit: number }
const LEER: Anzeige = { drueben: 0, hin: 0, her: 0, energien: [], zeit: 0 };
const AUFTRAEGE = [
  { id: "hinueber", titel: "Hinüber!", ziel: 100, frist: 0, hoechst: 10, text: "Bring 100 Kugeln ins rechte Tal. Womit, ist dir überlassen." },
  { id: "sanft", titel: "Bloß nicht heiß", ziel: 60, frist: 40, hoechst: 4, text: "Die Stoffe zersetzen sich bei Hitze: höchstens Stufe 4. Bring trotzdem 60 Kugeln in 40 Sekunden hinüber." },
] as const;

export default function Relief({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [art, setArt] = useState(0), [grad, setGrad] = useState(4), [anzahl, setAnzahl] = useState(300), [kat, setKat] = useState(false), [seitlich, setSeitlich] = useState(false), [pause, setPause] = useState(false), [runde, setRunde] = useState(0), [a, setA] = useState<Anzeige>(LEER);
  const [auftrag, setAuftrag] = useState<string>("hinueber"), lauf = useRef<{ id: string; start: number } | null>(null), [uhr, setUhr] = useState<number | null>(null), [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  const strom = useRef<{ hin: number; her: number; t: number }[]>([]), stand = useRef({ grad, anzahl, kat });
  // Neue Schar nur bei neuer Reaktion oder »Von vorn«; Regler greifen in die laufende ein
  const schar = useMemo(() => new Schar({ reaktion: REAKTIONEN[art].r, anzahl: stand.current.anzahl, temperatur: waerme(stand.current.grad), katalysator: stand.current.kat, seed: runde + 1 + art * 100 }), [art, runde]);
  const stelle = (n: Partial<{ grad: number; anzahl: number; kat: boolean }>) => {
    stand.current = { ...stand.current, ...n };
    if (n.grad !== undefined) { setGrad(n.grad); schar.umgebung = waerme(n.grad); schar.T = schar.umgebung; } if (n.anzahl !== undefined) { setAnzahl(n.anzahl); schar.setzeAnzahl(n.anzahl); } if (n.kat !== undefined) { setKat(n.kat); schar.katalysator = n.kat; }
  };
  const vonVorn = () => { strom.current = []; setA(LEER); setRunde(r => r + 1); };
  const geschafft = (id: string, text: string, ok = true) => { melden.geloest(id, ok, text); if (ok) aendere(f => ({ ...f, geloest: dazu(f.geloest, id) })); };
  const nachher = (s: Schar, dt: number) => {
    const e: number[] = []; for (let i = 0; i < s.n; i++) if (!s.seite[i]) e.push(s.energie(i));
    const l = strom.current; l.push({ hin: s.hin, her: s.her, t: dt }); let t = 0, k = l.length; while (k > 0 && t < 10) t += l[--k].t; l.splice(0, k);
    setA({ drueben: s.drueben, hin: s.hin - l[0].hin, her: s.her - l[0].her, energien: e, zeit: t });
    const j = lauf.current, auf = AUFTRAEGE.find(x => x.id === j?.id); if (!j || !auf) return;
    j.start += dt; setUhr(j.start);
    if (stand.current.grad > auf.hoechst) { lauf.current = null; setMeldung({ ok: false, text: `Zu heiß! Erlaubt war höchstens Stufe ${auf.hoechst}.` }); melden.geloest(auf.id, false, `${auf.titel}: zu heiß`); }
    else if (s.drueben >= auf.ziel) { lauf.current = null; setMeldung({ ok: true, text: `Geschafft in ${Math.round(j.start)} Sekunden!${auf.id === "sanft" ? " Ohne den zweiten Pass ginge das bei dieser Temperatur nicht." : ""}` }); geschafft(auf.id, `${auf.titel}: geschafft in ${Math.round(j.start)} s`); }
    else if (auf.frist && j.start > auf.frist) { lauf.current = null; setMeldung({ ok: false, text: `Zeit um: ${s.drueben} von ${auf.ziel} sind drüben. Heizen darfst du nicht. Was hilft noch?` }); melden.geloest(auf.id, false, `${auf.titel}: ${s.drueben} von ${auf.ziel}`); }
  };
  const starte = (id: string) => { setMeldung(null); setPause(false); if (art !== 0) setArt(0); if (id === "sanft") stelle({ grad: Math.min(4, stand.current.grad), kat: false }); lauf.current = { id, start: 0 }; setUhr(0); vonVorn(); };
  const auf = AUFTRAEGE.find(x => x.id === auftrag), r = REAKTIONEN[art], fertig = (id: string) => fortschritt.geloest.includes(id);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-3">
        <Bergbild schar={schar} seitlich={seitlich} pause={pause} nachher={nachher} leiste={<button type="button" className={`self-start ${seitlich ? "btn-secondary" : "btn-primary"}`} aria-pressed={seitlich} onClick={() => setSeitlich(!seitlich)}>{seitlich ? "⛰️ Zurück ins Gebirge" : "📐 Von der Seite ansehen"}</button>} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => setPause(!pause)}>{pause ? "▶ Weiter" : "⏸ Anhalten"}</button>
          <button type="button" className="btn-secondary" onClick={vonVorn}>↺ Von vorn</button>
        </div>
        <p className="text-sm text-muted">{seitlich ? "Die Schnittkante ist das Energiediagramm aus dem Chemiebuch. Eₐ ist der Weg hinauf zum Pass, ΔH der Höhenunterschied zwischen den Tälern. Eine Papierschicht ist eine Energiestufe." : "Höhe bedeutet Energie. Eine Kugel ist eine Gruppe von Teilchen, die sich getroffen hat: Kommt sie über den Pass, hat sie reagiert. Kleine Schritte und Stöße sind Zufall, niemand lenkt sie."}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <section className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Reaktion">{REAKTIONEN.map((x, i) => <button key={x.id} type="button" aria-pressed={i === art} onClick={() => { lauf.current = null; setUhr(null); strom.current = []; setArt(i); setA(LEER); }} className={`chip ${i === art ? "chip-on" : ""}`}>{x.name}</button>)}</div>
          <p className="text-sm text-muted">{r.text}</p>
          <Regler name="Temperatur" wert={grad} von={1} bis={10} sagt={`Stufe ${grad}, ${waermeWort(grad)}`} onChange={n => stelle({ grad: n })} />
          <Regler name="Anzahl der Kugeln" wert={anzahl} von={50} bis={MAX} schritt={50} sagt={String(anzahl)} onChange={n => stelle({ anzahl: n })} />
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={kat} onChange={e => stelle({ kat: e.target.checked })} />Katalysator dazugeben</label>
          <div className="grid grid-cols-3 gap-2 text-center text-xs text-muted">
            {[[a.drueben, `von ${anzahl} drüben`], [a.hin, "hinüber in 10 s"], [a.her, "zurück in 10 s"]].map(([n, t]) => <div key={t} className="rounded-xl border border-line p-2"><b className="block text-xl text-fg tabular-nums">{n}</b>{t}</div>)}
          </div>
          <Verteilung energien={a.energien} pass={r.r.ea} kat={kat ? r.r.eaKat : null} />
        </section>
        <section className="card flex flex-col gap-3 p-4">
          <h2 className="font-bold">Aufträge</h2>
          <div className="flex flex-wrap gap-1.5">{[...AUFTRAEGE.map(x => [x.id, x.titel]), ["katalysator", "Was ist neu?"], ["gleichgewicht", "Stillstand?"]].map(([id, t]) => <button key={id} type="button" aria-pressed={auftrag === id} onClick={() => { setAuftrag(id); setMeldung(null); lauf.current = null; setUhr(null); }} className={`chip ${auftrag === id ? "chip-on" : ""}`}>{fertig(id) ? "✓ " : ""}{t}</button>)}</div>
          {auf && <><p className="text-sm">{auf.text}</p>
            <button type="button" className="btn-primary self-start" onClick={() => starte(auf.id)}>{uhr !== null && lauf.current ? "Neu starten" : "Los"}</button>
            <p role="status" className={`text-sm ${meldung ? (meldung.ok ? "text-ok" : "text-bad") : "text-muted"}`}>{meldung ? meldung.text : uhr !== null && lauf.current ? `${a.drueben} von ${auf.ziel} · ${auf.frist ? `noch ${Math.max(0, Math.ceil(auf.frist - uhr))} s` : `${Math.floor(uhr)} s`}` : ""}</p></>}
          {auftrag === "katalysator" && <Frage key="kat" erledigt={fertig("katalysator")} frage="Schalte den Katalysator ein und aus und schau auch von der Seite. Was ändert sich?" onAntwort={(ok, t) => geschafft("katalysator", `Katalysator: ${t}`, ok)} antworten={[
            { text: "Es gibt einen zweiten, niedrigeren Weg. Beide Täler bleiben, wo sie sind.", richtig: true, weil: "Genau. Eₐ wird kleiner, ΔH bleibt gleich. Der Katalysator selbst wird nicht verbraucht." },
            { text: "Das rechte Tal rutscht tiefer, es wird mehr Energie frei.", weil: "Vergleiche die Täler in der Seitenansicht: ΔH ist mit und ohne Katalysator gleich." },
            { text: "Die Kugeln bekommen mehr Schwung.", weil: "Schau auf die Säulen: Die Energie der Kugeln bleibt gleich verteilt. Nur die Grenze rückt nach links." }]} />}
          {auftrag === "gleichgewicht" && <Frage key="ggw" erledigt={fertig("gleichgewicht")} frage="Wähle »hin und zurück«, heize auf Stufe 10 und warte, bis sich die Zahl drüben kaum noch ändert. Steht die Reaktion jetzt still?" onAntwort={(ok, t) => geschafft("gleichgewicht", `Stillstand: ${t}`, ok)} antworten={[
            { text: "Ja, alle Kugeln bleiben in ihrem Tal.", weil: "Schau auf »hinüber« und »zurück«: Dort zählt es weiter." },
            { text: "Nein. In beide Richtungen laufen etwa gleich viele.", richtig: true, weil: "Richtig. Das heißt chemisches Gleichgewicht: Außen ändert sich nichts, innen ist ständig Bewegung." },
            { text: "Nein, irgendwann sind alle rechts.", weil: "Liegen beide Täler gleich hoch, zieht es keine Kugel mehr nach rechts als nach links." }]} />}
        </section>
      </div>
    </div>
  );
}
