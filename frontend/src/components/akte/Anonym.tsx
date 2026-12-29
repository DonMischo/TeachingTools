"use client";
/**
 * Blatt »Anonym?«: Die eigenen Angaben liegen nur im Zustand dieses Blatts. Sie gehen nicht ins Konto, nicht in den
 * Browser-Speicher, nicht in die Meldung an die Sitzung und nicht an Lexi (data-lexi="aus"). Beim Verlassen sind sie weg.
 */
import { useMemo, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { abfrage, ANZAHL, beantwortbar, einzelne, gruppen, HEIKEL, kleinste, MERKMALE, mische, OFFEN, START, vergroebere, wenigste, ZIEL_K, type Angaben, type Liste, type Merkmal, type Schutz, type Stufe } from "@/lib/akte/anonym";
import { haeufchen, UMFRAGE, type Hof } from "@/lib/akte/choreo";
import { dazu, type BlattProps } from "@/lib/akte/sitzung";
import { frage } from "@/lib/akte/sql/rechnen";
import { Schulhof } from "./Schulhof";
import { SqlText, Zettel } from "./teile";

const spalten2 = "grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]";
export default function Anonym({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [ich, setIch] = useState<Angaben>(START), [liste, setListe] = useState<Liste | null>(null), [teil, setTeil] = useState<"finden" | "schuetzen">("finden");
  const geschafft = (id: "gefunden" | "geschuetzt", text: string) => { if (!fortschritt.anonym.includes(id)) melden.geloest(id, true, text); aendere(f => ({ ...f, anonym: dazu(f.anonym, id) })); };
  if (!liste) return (
    <form data-lexi="aus" onSubmit={e => { e.preventDefault(); setListe(mische(ich, Math.random(), Math.random())); }} className="grid gap-4 lg:grid-cols-2">
      <Zettel kopf="Umfrage zum Schulfest"><p className="mt-2 text-3xl font-black leading-tight sm:text-4xl">»Ganz anonym! Wir fragen nicht nach deinem Namen.«</p><p className="mt-4 text-base">Die Schule will wissen, ob die Fahrradständer reichen. {ANZAHL - 1} erfundene Leute haben schon geantwortet, du bist Nummer {ANZAHL}. Danach steht die Liste im Netz, ohne Namen.</p><p className="mt-3 text-base font-bold">Findest du dich darin wieder? Und könnte das auch jemand anderes?</p></Zettel>
      <section className="card flex flex-col gap-3 p-4"><h2 className="text-lg font-black">Sechs harmlose Fragen</h2>
        <p className="rounded-lg border border-info/40 bg-info/10 p-2 text-sm">🔒 Deine Antworten bleiben auf diesem Gerät. Sie werden nicht gespeichert und an niemanden geschickt, auch nicht an deine Lehrkraft. Du darfst auch etwas erfinden.</p>
        <div className="grid gap-3 sm:grid-cols-2">{MERKMALE.map(m => <label key={m.id} className="flex flex-col gap-1 text-sm font-bold">{m.frage}{m.werte ? <select className="input font-normal" autoComplete="off" value={String(ich[m.id])} onChange={e => setIch({ ...ich, [m.id]: e.target.value })}>{m.werte.map(w => <option key={w}>{w}</option>)}</select> : <span className="flex items-center gap-2 font-normal"><input type="range" className="min-w-0 flex-1" min={1} max={60} value={ich.minuten} onChange={e => setIch({ ...ich, minuten: Number(e.target.value) })} />{ich.minuten} min</span>}</label>)}</div>
        <button type="submit" className="btn-primary self-start">In die Menge →</button>
      </section>
    </form>
  );
  return (
    <div data-lexi="aus" className="flex flex-col gap-4">
      <nav aria-label="Teile" className="flex flex-wrap gap-1.5">{([["finden", "1 · Dich finden"], ["schuetzen", "2 · Die Liste schützen"]] as const).map(([id, n]) => <button key={id} type="button" aria-current={teil === id ? "step" : undefined} onClick={() => setTeil(id)} className={`chip ${teil === id ? "chip-on" : ""}`}>{n}</button>)}<button type="button" className="chip" onClick={() => { setListe(null); setIch(START); setTeil("finden"); }}>🗑 Meine Angaben löschen</button></nav>
      {teil === "finden" ? <Finden liste={liste} fertig={() => geschafft("gefunden", "In der Liste ohne Namen gefunden")} weiter={() => setTeil("schuetzen")} /> : <Schuetzen liste={liste} fertig={() => geschafft("geschuetzt", "Liste geschützt: kleinste Gruppe mindestens fünf")} />}
    </div>
  );
}

const zeigeWert = (m: Merkmal, w: unknown) => (m === "minuten" && typeof w === "number" ? `${w} min` : String(w));
function Finden({ liste, fertig, weiter }: { liste: Liste; fertig: () => void; weiter: () => void }) {
  const db = useMemo(() => vergroebere(liste.zeilen, OFFEN), [liste]), [bekannt, setBekannt] = useState<Merkmal[]>([]), sql = abfrage(db, bekannt, liste.ich), e = useMemo(() => frage(db, sql), [db, sql]), n = e.zeilen.length, du = db.tabellen[0].zeilen[liste.ich - 1], allein = n === 1, alle = bekannt.length === MERKMALE.length;
  const schalte = (m: Merkmal) => { const neu = bekannt.includes(m) ? bekannt.filter(x => x !== m) : [...bekannt, m]; setBekannt(neu); const k = frage(db, abfrage(db, neu, liste.ich)).zeilen.length; if (k === 1 || neu.length === MERKMALE.length) fertig(); };
  const wenig = useMemo(() => wenigste(db, liste.ich), [db, liste]), solo = useMemo(() => einzelne(db), [db]);
  return (
    <div className={spalten2}>
      <Schulhof db={db} leute={UMFRAGE} ergebnis={bekannt.length ? e : null} ich={allein ? liste.ich : null} schild={z => (allein && z.nr === liste.ich ? "Das bist du" : `Zeile ${z.nr}`)} gewaehlt={null} />
      <div className="flex flex-col gap-4">
        <section className="card flex flex-col gap-3 p-4"><h2 className="text-lg font-black">Jemand kennt dich ein bisschen</h2><p className="text-sm">In der Menge stehst jetzt auch du, ohne Gesicht und ohne Namen. Was weiß jemand über dich? Schalte nach und nach ein.</p>
          <div className="flex flex-col gap-1.5">{MERKMALE.map(m => { const an = bekannt.includes(m.id); return <button key={m.id} type="button" role="switch" aria-checked={an} onClick={() => schalte(m.id)} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm ${an ? "border-accent bg-accent/15" : "border-line hover:border-accent"}`}><span aria-hidden>{an ? "☑" : "☐"}</span><span>… {m.weiss}: <b>{m.name} {zeigeWert(m.id, du[m.id])}</b></span></button>; })}</div>
          <p aria-live="polite" className="text-3xl font-black">{n} <span className="text-base font-bold">{n === 1 ? "Person bleibt übrig" : `von ${ANZAHL} kommen infrage`}</span></p>
          <SqlText zeilen={sql.split("\n").map((t, i) => ({ teil: String(i), text: t }))} />
        </section>
        {(allein || alle) && <Zettel kopf={allein ? "Gefunden" : "Fast"} stempel={allein ? "das bist du" : undefined}>
          {allein ? <><p className="mt-1 text-xl font-black leading-snug">Zeile {liste.ich}. {bekannt.length} {bekannt.length === 1 ? "Angabe hat" : "Angaben haben"} gereicht.</p><p className="mt-2 text-sm">Wer die Zeile hat, liest auch den Rest: »Beim Weitwurf geschummelt? <b>{String(du[HEIKEL])}</b>«. Diese Antwort hat der Computer gewürfelt, keine Sorge. In einer echten Liste stünde dort deine.</p></> : <p className="mt-1 text-sm">Alle sechs Angaben, und trotzdem bleiben {n} Leute übrig: Du hast einen Zwilling in der Liste. Glück gehabt.</p>}
          {wenig && <p className="mt-2 text-sm">Bei dir reichen schon {wenig.length}: {wenig.map(m => MERKMALE.find(x => x.id === m)!.name).join(" und ")}. Und du bist nicht allein damit: {solo} von {ANZAHL} Leuten sind mit ihren sechs Angaben einmalig.</p>}
          <button type="button" className="btn-primary mt-3" onClick={weiter}>Wie schützt man die Liste? →</button>
        </Zettel>}
      </div>
    </div>
  );
}

const STUFEN: [Stufe, string][] = [["genau", "genau"], ["grob", "gröber"], ["weg", "weglassen"]];
function Schuetzen({ liste, fertig }: { liste: Liste; fertig: () => void }) {
  const [s, setS] = useState<Schutz>(OFFEN), db = useMemo(() => vergroebere(liste.zeilen, s), [liste, s]), g = useMemo(() => gruppen(db), [db]), k = kleinste(g), klein = g.filter(x => x.nummern.length < ZIEL_K).reduce((a, x) => a + x.nummern.length, 0), kann = beantwortbar(s), ziel = k >= ZIEL_K && kann;
  const fest = useMemo(() => (hof: Hof) => haeufchen(g, hof, ZIEL_K), [g]), meine = g.find(x => x.nummern.includes(liste.ich))!, einig = g.filter(x => x.einig).length;
  const setze = (m: Merkmal, w: Stufe) => { const neu = { ...s, [m]: w }; setS(neu); if (kleinste(gruppen(vergroebere(liste.zeilen, neu))) >= ZIEL_K && beantwortbar(neu)) fertig(); };
  return (
    <div className={spalten2}>
      <div className="flex min-w-0 flex-col gap-3"><Schulhof db={db} leute={UMFRAGE} ergebnis={null} fest={fest} gewaehlt={liste.ich} schild={z => (z.nr === liste.ich ? `Du, unter ${meine.nummern.length}` : `Zeile ${z.nr}`)} /><p className="text-sm text-muted">Wer in der Liste genau gleich aussieht, steht zusammen. Farbig sind alle, deren Gruppe kleiner als {ZIEL_K} ist: Sie lassen sich noch leicht finden.</p></div>
      <div className="flex flex-col gap-4">
        <section className="card flex flex-col gap-3 p-4"><h2 className="text-lg font-black">Mach die Liste sicherer</h2><p className="text-sm">Auftrag: Jede Person soll sich hinter mindestens vier anderen verstecken. Die Schule muss aber noch zählen können, wie viele mit dem Rad kommen und ob der Weg eher kurz oder lang ist.</p>
          <div className="flex flex-col gap-2">{MERKMALE.map(m => <div key={m.id} className="flex flex-wrap items-center gap-x-2 gap-y-1" role="group" aria-label={m.name}><span className="w-28 text-sm font-bold">{m.name}</span><div className="inline-flex rounded-lg border border-line p-0.5">{STUFEN.filter(([w]) => w !== "grob" || m.grob).map(([w, l]) => <button key={w} type="button" aria-pressed={s[m.id] === w} onClick={() => setze(m.id, w)} className={`rounded-md px-2 py-1 text-xs font-bold ${s[m.id] === w ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{l}</button>)}</div>{s[m.id] === "grob" && <span className="text-xs text-muted">{m.grobName}</span>}</div>)}</div>
          <dl className="grid grid-cols-2 gap-2 text-sm" aria-live="polite"><div className="rounded-lg border border-line p-2"><dt className="text-xs text-muted">Kleinste Gruppe (k)</dt><dd className={`text-2xl font-black ${k >= ZIEL_K ? "text-ok" : "text-bad"}`}>{k}</dd></div><div className="rounded-lg border border-line p-2"><dt className="text-xs text-muted">Leicht zu finden</dt><dd className={`text-2xl font-black ${klein ? "text-bad" : "text-ok"}`}>{klein}</dd></div><div className="col-span-2 rounded-lg border border-line p-2"><dt className="text-xs text-muted">Frage der Schule</dt><dd className={`font-bold ${kann ? "text-ok" : "text-warn"}`}>{kann ? "✔ lässt sich noch beantworten" : "✋ lässt sich so nicht mehr beantworten"}</dd></div></dl>
          {ziel && <p className="text-sm font-bold text-ok">✔ Geschafft: Du stehst jetzt in einer Gruppe von {meine.nummern.length}. Wie viele Spalten kannst du behalten, ohne dass k unter {ZIEL_K} fällt?</p>}
        </section>
        {ziel && <Zettel kopf="Was hilft"><ul className="mt-1 flex list-disc flex-col gap-1 pl-5 text-sm"><li><b>Gar nicht erst fragen.</b> Für die Fahrradständer braucht niemand dein Lieblingseis.</li><li><b>Gröber speichern.</b> »Über 15 Minuten« statt »23 Minuten«.</li><li><b>Spalten weglassen.</b></li><li><b>Die kleinste Gruppe prüfen.</b> Sieht jede Person aus wie mindestens k − 1 andere, heißt die Liste k-anonym.</li></ul><p className="mt-2 text-sm"><b>Sicher ist auch das nicht ganz.</b> {einig ? `Hier geben ${einig === 1 ? "in einer Gruppe" : `in ${einig} Gruppen`} alle dieselbe Antwort auf die heikle Frage. Wer weiß, dass du dazugehörst, kennt dann auch deine.` : "Gäben in deiner Gruppe alle dieselbe Antwort auf die heikle Frage, wüsste man deine trotzdem."} Und mit einer zweiten Liste lassen sich Gruppen wieder aufteilen.</p></Zettel>}
      </div>
    </div>
  );
}
