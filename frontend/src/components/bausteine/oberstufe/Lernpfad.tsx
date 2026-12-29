"use client";
/**
 * Rahmen der Oberstufen-Sims: Lernpfad mit Sternen von »Zero« bis »Hero«, Schalter gA/eA,
 * Lektionen mit Check, Üben und Spiele. Die Sim liefert nur Inhalt.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { MathText } from "@/components/MathText";
import { SimKopf } from "@/components/SimKopf";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { useStandMelden, type Melden } from "@/hooks/useSimStand";
import { fortschritt, loesungText, RAENGE, START, stimmt, Wuerfel, type Feld, type Lektion, type Pfad, type SpielInfo, type Stufe } from "@/lib/bausteine/oberstufe/aufgabe";
import { lies, tex } from "@/lib/bausteine/oberstufe/term";

type Ctx = { eA: boolean; best: Record<string, number>; melden: Melden; spielEnde: (id: string, punkte: number, text: string) => void };
const PfadCtx = createContext<Ctx>({ eA: false, best: {}, melden: { geloest: () => {}, gespielt: () => {}, erkundet: () => {} }, spielEnde: () => {} });
export const usePfad = () => useContext(PfadCtx);

/** Der eine Satz, der bleiben soll. */
export function Merke({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-ok/40 bg-ok/10 p-3 text-sm"><b className="text-ok">Merke</b><div className="mt-1 leading-relaxed">{children}</div></div>;
}
export function Karte({ titel, children }: { titel?: ReactNode; children: ReactNode }) {
  return <section className="card flex flex-col gap-3 p-4">{titel && <h3 className="font-bold">{titel}</h3>}{children}</section>;
}
export function NurEA({ children }: { children: ReactNode }) {
  return usePfad().eA ? <section className="card flex flex-col gap-3 border-info/40 p-4"><span className="self-start rounded-full bg-info/10 px-2 py-0.5 text-xs font-bold text-info">erhöhtes Niveau</span>{children}</section> : null;
}
export const T = ({ children }: { children: string }) => <MathText text={children} />;
export function Zeile({ children }: { children: ReactNode }) { return <div className="flex flex-wrap items-end gap-x-5 gap-y-3">{children}</div>; }
export function Schieber({ name, wert, setze, min, max, step = 1, sagt }: { name: string; wert: number; setze: (v: number) => void; min: number; max: number; step?: number; sagt?: string }) {
  return <label className="flex min-w-36 flex-1 flex-col gap-1 text-sm"><span className="flex justify-between gap-2"><span>{name}</span><b className="tabular-nums">{sagt ?? String(Math.round(wert * 1000) / 1000).replace(".", ",").replace("-", "−")}</b></span>
    <input type="range" aria-label={name} min={min} max={max} step={step} value={wert} onChange={e => setze(Number(e.target.value))} className="w-full accent-[var(--accent)]" /></label>;
}
export function Wahl<K extends string>({ wert, setze, von, label }: { wert: K; setze: (k: K) => void; von: readonly (readonly [K, string])[]; label?: string }) {
  return <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>{von.map(([k, t]) => <button key={k} type="button" className={`chip ${wert === k ? "chip-on" : ""}`} aria-pressed={wert === k} onClick={() => setze(k)}><T>{t}</T></button>)}</div>;
}

const HILFE: Record<Feld["art"], string> = { zahl: "z. B. −1,5 oder 3/4", wahl: "", vektor: "z. B. 1 | −2 | 3", term: "z. B. 3x^2 − e^(2x)" };

function Eingabe({ f, wert, setze, urteil }: { f: Feld; wert: string; setze: (s: string) => void; urteil?: boolean }) {
  const marke = urteil !== undefined && <b className={urteil ? "text-ok" : "text-bad"}>{urteil ? "✓ richtig" : "✗ noch nicht"}</b>;
  if (f.art === "wahl") return (
    <div className="flex flex-col gap-1.5" role="group" aria-label={f.label.replace(/\$/g, "")}><span className="text-sm font-bold"><T>{f.label}</T></span>
      <div className="flex flex-wrap items-center gap-1.5">{f.optionen.map((o, i) => <button key={o} type="button" className={`chip ${wert === String(i) ? "chip-on" : ""}`} aria-pressed={wert === String(i)} onClick={() => setze(String(i))}><T>{o}</T></button>)} {marke}</div>
    </div>);
  const t = f.art === "term" && wert ? lies(wert.replace(/\+\s*c\s*$/i, "")) : null;
  return (
    <label className="flex flex-col gap-1"><span className="text-sm font-bold"><T>{f.label}</T></span>
      <span className="flex flex-wrap items-center gap-2"><input className={`input ${f.art === "zahl" ? "w-40" : "w-64"} ${urteil === false ? "border-bad" : urteil ? "border-ok" : ""}`} value={wert} placeholder={HILFE[f.art]} onChange={e => setze(e.target.value)} autoComplete="off" spellCheck={false} />
        {f.art === "term" && wert && <span className="text-sm text-muted">{t ? <T>{`$${tex(t)}$`}</T> : "Das kann ich noch nicht lesen."}</span>}{marke}</span>
    </label>);
}

/** Eine Aufgabe nach der anderen. `nachStufe` meldet eine Lösung im ersten Versuch ohne Hilfe. */
export function Aufgaben({ lektionen, stufe, seed0, geschafft }: { lektionen: Lektion[]; stufe: Stufe; seed0: number; geschafft?: (l: Lektion, s: Stufe) => void }) {
  const { eA, melden } = usePfad();
  const [nr, setNr] = useState(0), [ein, setEin] = useState<Record<string, string>>({}), [urteil, setUrteil] = useState<Record<string, boolean> | null>(null);
  const [tipps, setTipps] = useState(0), [weg, setWeg] = useState(false), [versuche, setVersuche] = useState(0), [stern, setStern] = useState(false);
  // Die Stufe bleibt für die laufende Aufgabe stehen, auch wenn ein Stern sie draußen erhöht
  const [fest, setFest] = useState(stufe);
  const { l, a } = useMemo(() => { const w = new Wuerfel(seed0 + nr * 7919 + fest * 101), l = lektionen[Math.floor(w.zufall() * lektionen.length)]; return { l, a: l.aufgabe(w, fest, eA) }; }, [lektionen, nr, fest, seed0, eA]);
  const alles = !!urteil && a.felder.every(f => urteil[f.key]);
  const neu = () => { setNr(nr + 1); setFest(stufe); setEin({}); setUrteil(null); setTipps(0); setWeg(false); setVersuche(0); setStern(false); };
  const pruefe = (e: React.FormEvent) => {
    e.preventDefault();
    if (alles || !a.felder.every(f => ein[f.key]?.trim())) return;
    const u = Object.fromEntries(a.felder.map(f => [f.key, stimmt(f, ein[f.key])])), ok = Object.values(u).every(Boolean);
    setUrteil(u); setVersuche(versuche + 1);
    if (weg) return; // nach dem Aufdecken zählt nichts mehr
    melden.geloest(l.id, ok, `${l.titel}, Stufe ${fest}`);
    if (ok && versuche === 0 && tipps === 0) { setStern(true); geschafft?.(l, fest); }
  };
  return (
    <form onSubmit={pruefe} className="flex flex-col gap-3" data-daten={JSON.stringify(a.daten)}>
      <p className="text-xs text-muted">{lektionen.length > 1 && <>{l.icon} {l.titel} · </>}{"★".repeat(fest)}{"☆".repeat(3 - fest)} Stufe {fest}</p>
      <p className="leading-relaxed"><T>{a.frage}</T></p>
      {a.felder.map(f => <Eingabe key={f.key} f={f} wert={ein[f.key] ?? ""} setze={s => { if (alles) return; setEin({ ...ein, [f.key]: s }); setUrteil(null); }} urteil={urteil?.[f.key]} />)}
      <div className="flex flex-wrap gap-2">
        {alles ? <button type="button" className="btn-primary" onClick={neu}>Nächste Aufgabe</button> : <button type="submit" className="btn-primary" disabled={!a.felder.every(f => ein[f.key]?.trim())}>Prüfen</button>}
        {!alles && tipps < a.tipps.length && <button type="button" className="btn-secondary" onClick={() => setTipps(tipps + 1)}>💡 Tipp {tipps + 1} von {a.tipps.length}</button>}
        {(versuche > 0 || weg) && <button type="button" className="btn-secondary" aria-expanded={weg} onClick={() => setWeg(!weg)}>Lösungsweg</button>}
        {!alles && <button type="button" className="btn-secondary" onClick={neu}>Andere Aufgabe</button>}
      </div>
      {tipps > 0 && !alles && a.tipps.slice(0, tipps).map((t, i) => i === tipps - 1 && !t.includes("$") ? <Tipp key={i} text={t} /> : <p key={i} className="text-sm">💡 <T>{t}</T></p>)}
      <div role="status">{alles && <p className="font-bold text-ok">{stern ? "Richtig, gleich beim ersten Mal!" : "Richtig!"}</p>}</div>
      {weg && <ol className="flex list-decimal flex-col gap-2 rounded-xl border border-line bg-page p-3 pl-8 text-sm">{a.weg.map((s, i) => <li key={i}><T>{s}</T></li>)}<li className="font-bold">Ergebnis: {a.felder.map((f, i) => <span key={f.key}>{i > 0 && " · "}<T>{loesungText(f)}</T></span>)}</li></ol>}
    </form>
  );
}

const sterne = (k: number) => <span aria-label={`${k} von 3 Sternen`} className="whitespace-nowrap"><span className="text-accent">{"★".repeat(k)}</span><span className="text-muted">{"☆".repeat(3 - k)}</span></span>;

export default function Lernpfad({ slug, titel, intro, lektionen, spiele, blaetter, spielBlaetter, action, reiter, vorwissen }: {
  slug: string; titel: string; intro: string; lektionen: Lektion[]; spiele: SpielInfo[];
  blaetter: Record<string, () => ReactNode>; spielBlaetter: Record<string, () => ReactNode>;
  action?: ReactNode; reiter?: unknown; vorwissen: ReactNode;
}) {
  const orte = ["pfad", ...lektionen.map(l => l.id), "ueben", ...spiele.map(s => s.id)];
  const fest = typeof reiter === "string" && orte.includes(reiter) ? reiter : undefined;
  const [gewaehlt, setOrt] = useState("pfad"), ort = fest ?? gewaehlt;
  const [p, setP] = useModulSpeicher<Pfad>(slug, START);
  const eA = p.niveau === "eA";
  const lektion = lektionen.find(l => l.id === ort), spiel = spiele.find(s => s.id === ort);
  const { melden } = useStandMelden(slug, lektion?.titel ?? spiel?.titel ?? (ort === "ueben" ? "Üben" : "Lernpfad"));
  useLexiOrt(ort);
  // Startwert erst im Browser würfeln, sonst passt das vorgerenderte HTML nicht
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1e6)); }, []);
  const sichtbar = lektionen.filter(l => eA || !l.eA);
  const [an, setAn] = useState<string[] | null>(null), [uebStufe, setUebStufe] = useState<Stufe>(1);
  const auswahl = useMemo(() => { const l = lektionen.filter(x => (eA || !x.eA) && (!an || an.includes(x.id))); return l.length ? l : lektionen.filter(x => eA || !x.eA); }, [lektionen, eA, an]);
  const eine = useMemo(() => (lektion ? [lektion] : []), [lektion]);
  const f = fortschritt(p, lektionen, spiele);
  const stern = (l: Lektion, s: Stufe) => setP(a => ((a.sterne[l.id] ?? 0) >= s ? a : { ...a, sterne: { ...a.sterne, [l.id]: s } }));
  const ctx = useMemo<Ctx>(() => ({
    eA, best: p.best, melden,
    spielEnde: (id, punkte, text) => { melden.gespielt(id, punkte, text); setP(a => (punkte <= (a.best[id] ?? 0) ? a : { ...a, best: { ...a.best, [id]: punkte } })); },
  }), [eA, p.best, melden, setP]);
  const hin = (o: string) => { setOrt(o); window.scrollTo?.({ top: 0 }); };
  const i = lektion ? sichtbar.indexOf(lektion) : -1, danach = i >= 0 ? sichtbar[i + 1] : undefined;
  const naechste = sichtbar.find(l => (p.sterne[l.id] ?? 0) < 1) ?? sichtbar.find(l => (p.sterne[l.id] ?? 0) < 3);
  const hat = lektion ? p.sterne[lektion.id] ?? 0 : 0;

  return (
    <PfadCtx.Provider value={ctx}>
      <div className="page">
        <SimKopf titel={titel} action={action}>{intro}</SimKopf>
        <div className="flex flex-wrap items-center gap-2">
          {!fest && <div className="inline-flex flex-wrap self-start rounded-xl border border-line bg-surface p-1">
            {([["pfad", "🗺️ Lernpfad"], ["ueben", "✍️ Üben"]] as const).map(([id, t]) => <button key={id} type="button" aria-pressed={ort === id} onClick={() => hin(id)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${ort === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{t}</button>)}
            {spiele.map(s => <button key={s.id} type="button" aria-pressed={ort === s.id} onClick={() => hin(s.id)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${ort === s.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{s.icon} {s.titel}</button>)}
          </div>}
          <span className="flex-1" />
          <div className="flex items-center gap-1.5" role="group" aria-label="Anforderungsniveau">
            {(["gA", "eA"] as const).map(k => <button key={k} type="button" className={`chip ${p.niveau === k ? "chip-on" : ""}`} aria-pressed={p.niveau === k} title={k === "gA" ? "grundlegendes Anforderungsniveau" : "erhöhtes Anforderungsniveau"} onClick={() => setP(a => ({ ...a, niveau: k }))}>{k}</button>)}
          </div>
          <span className="rounded-full border border-line bg-surface px-3 py-1 text-sm font-bold">{f.rang.icon} {f.rang.name} · {f.hat}/{f.max} ★</span>
        </div>

        {ort === "pfad" && <>
          <section className="card flex flex-col gap-3 p-4">
            <div className="flex items-center gap-1" aria-hidden>{RAENGE.map((r, k) => { const da = RAENGE.indexOf(f.rang) >= k; return <span key={r.name} className={`flex flex-1 flex-col items-center gap-1 border-t-4 pt-2 text-xs ${da ? "border-accent font-bold" : "border-line text-muted"}`}><span className={`text-2xl ${da ? "" : "opacity-40 grayscale"}`}>{r.icon}</span>{r.name}</span>; })}</div>
            <div className="flex flex-wrap items-center gap-3">
              {naechste && <button type="button" className="btn-primary" onClick={() => hin(naechste.id)}>{f.hat ? "Weiter mit" : "Los geht’s mit"} {naechste.icon} {naechste.titel}</button>}
              <span className="text-sm text-muted">{f.naechster ? `Noch ${f.fehlen} ★ bis ${f.naechster.name}. ` : "Alles geschafft! "}Drei Sterne je Lektion, einer je Spiel.</span>
            </div>
          </section>
          <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {lektionen.map((l, k) => { const aus = !!l.eA && !eA; return (
              <li key={l.id}><button type="button" onClick={() => hin(l.id)} className={`card flex h-full w-full items-start gap-3 p-4 text-left hover:bg-surface-hover ${aus ? "opacity-60" : ""}`}>
                <span className="text-3xl">{l.icon}</span>
                <span className="flex flex-1 flex-col gap-1"><span className="font-bold">{k + 1}. {l.titel} {l.eA && <span className="rounded-full bg-info/10 px-2 py-0.5 text-xs text-info">eA</span>}</span><span className="text-sm text-muted">{l.ziel}</span></span>
                {sterne(p.sterne[l.id] ?? 0)}
              </button></li>); })}
          </ol>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {spiele.map(s => <button key={s.id} type="button" onClick={() => hin(s.id)} className="card flex items-start gap-3 border-accent/40 p-4 text-left hover:bg-surface-hover">
              <span className="text-3xl">{s.icon}</span><span className="flex flex-1 flex-col gap-1"><span className="font-bold">{s.titel} {s.eA && <span className="rounded-full bg-info/10 px-2 py-0.5 text-xs text-info">eA</span>}</span><span className="text-sm text-muted">{s.text}</span><span className="text-xs">Ziel {s.ziel} P. · Bestwert {p.best[s.id] ?? "–"}</span></span>
              <span className={(p.best[s.id] ?? 0) >= s.ziel ? "text-accent" : "text-muted"}>{(p.best[s.id] ?? 0) >= s.ziel ? "★" : "☆"}</span></button>)}
          </section>
          <p className="text-sm text-muted">{vorwissen}</p>
        </>}

        {lektion && <>
          <div className="flex flex-wrap items-center gap-3">
            {!fest && <button type="button" className="btn-secondary" onClick={() => hin("pfad")}>← Lernpfad</button>}
            <h2 className="text-xl font-black">{lektion.icon} {lektion.titel}</h2>{sterne(hat)}
            {lektion.eA && !eA && <span className="text-sm text-info">Diese Lektion gehört zum erhöhten Niveau.</span>}
          </div>
          {blaetter[lektion.id]()}
          <Karte titel={hat >= 3 ? "Check: alle drei Sterne geholt" : `Check: hol dir Stern ${hat + 1}`}>
            <p className="text-sm text-muted">Einen Stern gibt es, wenn du die Aufgabe im ersten Versuch und ohne Tipp löst.</p>
            <Aufgaben key={`${lektion.id}-${eA}`} lektionen={eine} stufe={Math.min(3, hat + 1) as Stufe} seed0={seed} geschafft={stern} />
          </Karte>
          {!fest && danach && <button type="button" className="btn-secondary self-end" onClick={() => hin(danach.id)}>Weiter: {danach.icon} {danach.titel} →</button>}
        </>}

        {ort === "ueben" && <Karte titel="Üben quer durch den Stoff">
          <div className="flex flex-wrap gap-1.5">{sichtbar.map(l => { const drin = auswahl.includes(l); return <button key={l.id} type="button" className={`chip ${drin ? "chip-on" : ""}`} aria-pressed={drin} onClick={() => { const jetzt = auswahl.map(x => x.id), neu = drin ? jetzt.filter(x => x !== l.id) : [...jetzt, l.id]; setAn(neu.length ? neu : [l.id]); }}>{l.icon} {l.titel}</button>; })}</div>
          <Wahl label="Stufe" wert={String(uebStufe) as "1" | "2" | "3"} setze={k => setUebStufe(Number(k) as Stufe)} von={[["1", "★ leicht"], ["2", "★★ mittel"], ["3", "★★★ schwer"]]} />
          <Aufgaben key={`${auswahl.map(l => l.id).join()}-${uebStufe}-${eA}`} lektionen={auswahl} stufe={uebStufe} seed0={seed + 31} />
        </Karte>}

        {spiel && <Karte titel={`${spiel.icon} ${spiel.titel}`}><p className="text-sm text-muted">{spiel.text} Einen Stern gibt es ab {spiel.ziel} Punkten.</p>{spielBlaetter[spiel.id]()}</Karte>}
      </div>
    </PfadCtx.Provider>
  );
}
