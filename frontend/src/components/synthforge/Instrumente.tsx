"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BANK, FAMILIES, WAVE_NAMES, encodeWav, listPatches, midiToName, singleCycle, type Patch, type Stereo } from "@/lib/synthforge/core";
import { downloadBlob } from "@/lib/synthforge/audio";
import { alsStereo, rechne, type Gerendert } from "@/lib/synthforge/rpc";
import { dateiName, zeichneZyklus } from "@/lib/synthforge/zeichnen";
import { SR, useKlang } from "./Klang";

const ZEILE = 34;
const WEISS = [0, 2, 4, 5, 7, 9, 11];
const SCHWARZ_NACH = new Set([0, 1, 3, 4, 5]);
const TASTEN: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12 };
const NOTEN = Array.from({ length: 49 }, (_, i) => midiToName(36 + i));
const START_ID = "lead.super.open.wide.vib";

const standardNote = (p: Patch) => (p.family === "drums" ? "C4" : p.family === "bass" ? "A2" : "A3");
const jsonVon = (p: Patch) => JSON.stringify({ ...p, id: undefined, name: undefined }, null, 2);

type Wahl = { id?: string; patch: Patch; geaendert: boolean };

export function Instrumente({ aktiv }: { aktiv: boolean }) {
  const klang = useKlang();
  const [suche, setSuche] = useState("");
  const [familie, setFamilie] = useState<string | null>(null);
  const [wahl, setWahl] = useState<Wahl | null>(null);
  const [note, setNote] = useState("A3");
  const [dauer, setDauer] = useState(1);
  const [anschlag, setAnschlag] = useState(0.8);
  const [welle, setWelle] = useState("saw");
  const [json, setJson] = useState("");
  const [oktave, setOktave] = useState(3);
  const [an, setAn] = useState<number | null>(null);
  const [scroll, setScroll] = useState(0);
  const [hoehe, setHoehe] = useState(400);
  const listeRef = useRef<HTMLDivElement>(null);
  const zyklusRef = useRef<HTMLCanvasElement>(null);
  const cache = useRef(new Map<string, Stereo>());

  const gefiltert = useMemo(
    () => listPatches({ query: suche.trim(), family: familie ?? undefined, limit: 100000 }).items as Patch[],
    [suche, familie]);

  useEffect(() => { if (listeRef.current) listeRef.current.scrollTop = 0; setScroll(0); }, [gefiltert]);
  useEffect(() => {
    const el = listeRef.current;
    if (el) setHoehe(el.clientHeight);
  }, [aktiv]);

  const rendern = useCallback(async (w: Wahl, n: string, d: number, v: number): Promise<Stereo> => {
    const key = `${w.geaendert ? JSON.stringify(w.patch) : w.id}|${n}|${d}|${v}`;
    let st = cache.current.get(key);
    if (!st) {
      st = alsStereo(await rechne<Gerendert>("note", { patch: w.geaendert ? w.patch : w.id, note: n, dur: d, vel: v, sr: SR }));
      cache.current.set(key, st);
      if (cache.current.size > 300) cache.current.delete(cache.current.keys().next().value!);
    }
    return st;
  }, []);

  const spiele = useCallback(async (w: Wahl | null, n: string, d: number, v: number) => {
    if (!w) return;
    try { klang.spiele(await rendern(w, n, d, v)); } catch (e) { klang.fehler(e); }
  }, [klang, rendern]);

  const waehle = useCallback((p: Patch, vorspielen: boolean) => {
    const w: Wahl = { id: p.id, patch: structuredClone(p), geaendert: false };
    const n = standardNote(p);
    setWahl(w); setJson(jsonVon(p)); setNote(n);
    const o = p.osc?.[0]?.wave;
    if (o && (WAVE_NAMES as readonly string[]).includes(o)) setWelle(o);
    if (vorspielen) {
      void spiele(w, n, dauer, anschlag);
      klang.erkundet(`Instrument ${p.id}`, "instrumente");
    }
  }, [anschlag, dauer, klang, spiele]);

  useEffect(() => {
    const start = BANK.find(p => p.id === START_ID) as Patch | undefined;
    if (start) waehle(start, false);
    // nur beim ersten Anzeigen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (zyklusRef.current) zeichneZyklus(zyklusRef.current, aktiv ? singleCycle(welle) : null); }, [welle, aktiv]);

  const taste = useCallback((midi: number) => {
    setAn(midi);
    setTimeout(() => setAn(m => (m === midi ? null : m)), 160);
    klang.geaendert("klaviatur");
    void spiele(wahl, midiToName(midi), dauer, anschlag);
  }, [anschlag, dauer, klang, spiele, wahl]);

  useEffect(() => {
    if (!aktiv) return;
    const hoer = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k in TASTEN) taste((oktave + 1) * 12 + TASTEN[k]);
      else if (k === "z" || k === "x") setOktave(o => Math.max(1, Math.min(6, o + (k === "x" ? 1 : -1))));
    };
    window.addEventListener("keydown", hoer);
    return () => window.removeEventListener("keydown", hoer);
  }, [aktiv, oktave, taste]);

  const anwenden = () => {
    try {
      const p = JSON.parse(json) as Patch;
      if (!p.engine) throw new Error("Ein Patch braucht eine »engine«.");
      const w: Wahl = { id: wahl?.id, patch: p, geaendert: true };
      setWahl(w);
      klang.hinweis("Patch angewendet");
      klang.erkundet("Patch-JSON verändert", "patches");
      void spiele(w, note, dauer, anschlag);
    } catch (e) { klang.fehler(e); }
  };

  const speichereWav = async () => {
    if (!wahl) return;
    try {
      const st = await rendern(wahl, note, dauer, anschlag);
      downloadBlob(`${dateiName(wahl.id ?? "patch")}_${note}.wav`, encodeWav(st.l, st.r, st.sr, "pcm16"), "audio/wav");
    } catch (e) { klang.fehler(e); }
  };

  const erste = Math.max(0, Math.floor(scroll / ZEILE) - 4);
  const anzahl = Math.ceil(hoehe / ZEILE) + 9;
  const sichtbar = gefiltert.slice(erste, erste + anzahl);

  const weisse = 15;
  const basis = (oktave + 1) * 12;
  const tasten: { midi: number; schwarz: boolean; links: number; beschriftung: string }[] = [];
  for (let i = 0; i < weisse; i++) {
    const midi = basis + Math.floor(i / 7) * 12 + WEISS[i % 7];
    tasten.push({ midi, schwarz: false, links: 0, beschriftung: i % 7 === 0 ? midiToName(midi) : "" });
    if (SCHWARZ_NACH.has(i % 7) && i < weisse - 1) tasten.push({ midi: midi + 1, schwarz: true, links: ((i + 1) * 100) / weisse - 2.8, beschriftung: "" });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section className="card p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black">Klangbank</h2>
          <span className="chip">{gefiltert.length} von {BANK.length}</span>
        </div>
        <input className="input" type="search" value={suche} onChange={e => setSuche(e.target.value)} autoComplete="off"
          aria-label="Klänge suchen" placeholder="Über 2000 Klänge suchen: Bass Saw, Streicher, Kick …" />
        <div className="flex flex-wrap gap-1.5">
          {[null, ...FAMILIES].map(f => (
            <button key={f ?? "alle"} type="button" onClick={() => setFamilie(f)} aria-pressed={f === familie}
              className={`chip ${f === familie ? "chip-on" : ""}`}>{f ?? "alle"}</button>
          ))}
        </div>
        <div ref={listeRef} className="relative h-[28rem] overflow-y-auto rounded-lg border border-line bg-page" role="listbox"
          aria-label="Klänge" tabIndex={0} onScroll={e => setScroll(e.currentTarget.scrollTop)}>
          <div style={{ height: gefiltert.length * ZEILE }} />
          <div className="absolute inset-x-0 top-0" style={{ transform: `translateY(${erste * ZEILE}px)` }}>
            {sichtbar.map(p => (
              <div key={p.id} role="option" aria-selected={wahl?.id === p.id} onClick={() => waehle(p, true)} style={{ height: ZEILE }}
                className={`flex items-center justify-between gap-2 px-3 text-sm cursor-pointer border-b border-line/40 ${wahl?.id === p.id ? "bg-accent/15 text-accent font-bold" : "hover:bg-surface-hover"}`}>
                <span className="truncate">{p.id}</span><small className="text-muted shrink-0">{p.family}</small>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-4 min-w-0">
        <section className="card p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-black truncate">{wahl ? (wahl.id ?? "eigener Patch") : "Instrument wählen"}</h2>
              {wahl && <p className="text-sm text-muted">{wahl.patch.family ?? ""} · {wahl.patch.engine}-Engine · {(wahl.patch.tags ?? []).join(", ")}</p>}
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn-primary" onClick={() => void spiele(wahl, note, dauer, anschlag)}>▶ Abspielen</button>
              <button type="button" className="btn-secondary" onClick={() => void speichereWav()}>WAV</button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="label flex flex-col gap-1">Note
              <select className="input" value={note} onChange={e => setNote(e.target.value)}>
                {NOTEN.map(n => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label className="label flex flex-col gap-1">Länge: {dauer.toFixed(1)} s
              <input type="range" min={0.1} max={4} step={0.05} value={dauer} onChange={e => setDauer(Number(e.target.value))} />
            </label>
            <label className="label flex flex-col gap-1">Anschlag: {anschlag.toFixed(2)}
              <input type="range" min={0.1} max={1} step={0.05} value={anschlag} onChange={e => setAnschlag(Number(e.target.value))} />
            </label>
          </div>
          <div className="relative flex h-28 select-none" aria-label="Klaviatur">
            {tasten.filter(t => !t.schwarz).map(t => (
              <div key={t.midi} data-midi={t.midi} onPointerDown={() => taste(t.midi)}
                className={`flex-1 border border-line rounded-b-md flex items-end justify-center pb-1 text-xs cursor-pointer ${an === t.midi ? "bg-accent text-accent-fg" : "bg-white text-black"}`}>
                {t.beschriftung}
              </div>
            ))}
            {tasten.filter(t => t.schwarz).map(t => (
              <div key={t.midi} data-midi={t.midi} onPointerDown={() => taste(t.midi)} style={{ left: `${t.links}%`, width: "5.6%" }}
                className={`absolute top-0 h-[62%] rounded-b-md border border-line cursor-pointer ${an === t.midi ? "bg-accent" : "bg-black"}`} />
            ))}
          </div>
          <p className="text-sm text-muted">
            Tasten anklicken oder mit <kbd>A</kbd> <kbd>W</kbd> <kbd>S</kbd> <kbd>E</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>T</kbd> <kbd>G</kbd> <kbd>Y</kbd> <kbd>H</kbd> <kbd>U</kbd> <kbd>J</kbd> <kbd>K</kbd> spielen · <kbd>Z</kbd>/<kbd>X</kbd> Oktave
          </p>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="card p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between"><h2 className="font-black">Wavetable</h2><span className="chip">1024 Samples</span></div>
            <select className="input" aria-label="Wellenform" value={welle} onChange={e => { setWelle(e.target.value); klang.erkundet(`Wavetable ${e.target.value}`, "wellen"); }}>
              {WAVE_NAMES.map(w => <option key={w}>{w}</option>)}
            </select>
            <canvas ref={zyklusRef} className="h-32 w-full rounded-lg bg-page border border-line" />
          </section>
          <section className="card p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-black">Patch-JSON</h2>
              <div className="flex gap-2">
                <button type="button" className="btn-secondary" onClick={anwenden}>Anwenden</button>
                <button type="button" className="btn-secondary" onClick={() => { void navigator.clipboard.writeText(json); klang.hinweis("Kopiert"); }}>Kopieren</button>
              </div>
            </div>
            <textarea className="input font-mono text-xs" rows={9} spellCheck={false} aria-label="Patch-JSON" value={json} onChange={e => setJson(e.target.value)} />
          </section>
        </div>
      </div>
    </div>
  );
}
