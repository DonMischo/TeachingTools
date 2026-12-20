"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SCALES, STYLES, encodeWav, trackNotes, type ComposeOpts, type Song, type Stereo } from "@/lib/synthforge/core";
import { downloadBlob } from "@/lib/synthforge/audio";
import { alsStereo, rechne, type Gerendert } from "@/lib/synthforge/rpc";
import { SPUR_HOEHE, SPUR_KOPF, dateiName, formatZeit, spurFarbe, zeichneRolle } from "@/lib/synthforge/zeichnen";
import { SR, useKlang } from "./Klang";

const STIL: Record<string, string> = {
  synthwave: "Synthwave", cyberpunk: "Cyberpunk", techno: "Techno", ambient: "Ambient",
  orchestral: "Orchester", boss: "Endgegner", dubstep: "Dubstep",
};
const TONARTEN = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const FORTSCHRITT: Record<string, string> = { mix: "Mix", done: "fertig" };

type Bericht = {
  tracks: { name: string; patch: string; notes: number; loudnessDb: number; peakDb: number; centroidHz: number }[];
  master: { rmsDb: number; peakDb: number; centroidHz: number; bands: Record<string, number> };
};

export function Komponist({ aktiv }: { aktiv: boolean }) {
  const klang = useKlang();
  const { player } = klang;
  const [stil, setStil] = useState<string>("synthwave");
  const [tonart, setTonart] = useState("");
  const [skala, setSkala] = useState("");
  const [bpm, setBpm] = useState("");
  const [takte, setTakte] = useState(16);
  const [seed, setSeed] = useState(1);
  const [intro, setIntro] = useState(true);
  const [schleife, setSchleife] = useState(false);
  const [fortschritt, setFortschritt] = useState<{ f: number; label: string } | null>(null);
  const [lied, setLied] = useState<Song | null>(null);
  const [ton, setTon] = useState<Stereo | null>(null);
  const [json, setJson] = useState("");
  const [bericht, setBericht] = useState<Bericht | null>(null);
  const [misst, setMisst] = useState(false);
  const [spielt, setSpielt] = useState(false);
  const [pos, setPos] = useState(0);
  const rolleRef = useRef<HTMLCanvasElement>(null);
  const cursor = useRef(0);
  const token = useRef(0);
  const timer = useRef(0);
  const tonRef = useRef<Stereo | null>(null);
  const liedRef = useRef<Song | null>(null);
  tonRef.current = ton;
  liedRef.current = lied;

  const dauer = ton ? ton.l.length / ton.sr : 0;
  const spuren = useMemo(() => lied ? lied.tracks.map(t => ({
    name: t.name, noten: trackNotes(lied, t).map(n => ({ s: n.start, d: n.dur, m: n.midi })),
  })) : [], [lied]);

  useEffect(() => {
    const c = rolleRef.current;
    if (!c || !lied) return;
    c.style.height = `${SPUR_KOPF + spuren.length * SPUR_HOEHE}px`;
    const male = () => zeichneRolle(c, spuren, ton ? ton.l.length / ton.sr : (lied.bars * 4 * 60) / lied.bpm, lied.bpm);
    male();
    window.addEventListener("resize", male);
    return () => window.removeEventListener("resize", male);
  }, [lied, spuren, ton, aktiv]);

  // Abspielposition nachführen
  useEffect(() => {
    let id = 0;
    const lauf = () => {
      if (player.playing) {
        const p = player.position();
        if (p !== null) { cursor.current = p; setPos(p); }
      }
      id = requestAnimationFrame(lauf);
    };
    id = requestAnimationFrame(lauf);
    player.onTransportEnd = () => {
      setSpielt(false);
      const t = tonRef.current;
      if (t && cursor.current >= t.l.length / t.sr - 0.2) { cursor.current = 0; setPos(0); }
    };
    return () => { cancelAnimationFrame(id); player.onTransportEnd = null; clearTimeout(timer.current); };
  }, [player]);

  const uebernimm = useCallback((s: Song, st: Stereo) => {
    setLied(s); setTon(st); setJson(JSON.stringify(s, null, 1));
    cursor.current = Math.max(0, Math.min(cursor.current, st.l.length / st.sr - 0.1));
    klang.zeige(st);
  }, [klang]);

  const komponiere = async (opts: ComposeOpts) => {
    const mein = ++token.current;
    player.stopTransport(false); setSpielt(false);
    setFortschritt({ f: 0, label: "komponiere" });
    try {
      const r = await rechne<Gerendert<{ song: Song }>>("compose", { opts, sr: SR }, (f, label) => {
        if (mein === token.current) setFortschritt({ f, label });
      });
      if (mein !== token.current) return;
      uebernimm(r.song, alsStereo(r));
      setBericht(null);
      klang.erkundet(`Stück komponiert: ${opts.style}, Seed ${opts.seed}`, "stuecke");
    } catch (e) { if (mein === token.current) klang.fehler(e); }
    finally { if (mein === token.current) setFortschritt(null); }
  };

  const optionen = (s = seed): ComposeOpts => ({
    style: stil as ComposeOpts["style"],
    key: tonart || undefined,
    scale: (skala || undefined) as ComposeOpts["scale"],
    bpm: Number(bpm) >= 40 ? Number(bpm) : undefined,
    bars: takte, seed: s || 1, intro, loop: schleife,
  });

  const wuerfeln = () => { const s = 1 + Math.floor(Math.random() * 9999); setSeed(s); void komponiere(optionen(s)); };

  const neuMischen = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const s = liedRef.current;
      if (!s) return;
      const lief = player.playing;
      const p = player.position() ?? cursor.current;
      const mein = ++token.current;
      setFortschritt({ f: 0, label: "mische" });
      try {
        const r = await rechne<Gerendert>("song", { song: s, sr: SR }, (f, label) => { if (mein === token.current) setFortschritt({ f, label }); });
        if (mein !== token.current) return;
        const st = alsStereo(r);
        setTon(st); setJson(JSON.stringify(s, null, 1)); klang.zeige(st);
        if (lief) { cursor.current = p; player.playTransport(st, p, !!s.loop); }
      } catch (e) { klang.fehler(e); }
      finally { if (mein === token.current) setFortschritt(null); }
    }, 220);
  };

  const spur = (i: number, ae: Partial<Song["tracks"][number]>) => {
    setLied(l => {
      if (!l) return l;
      const n = { ...l, tracks: l.tracks.map((t, k) => (k === i ? { ...t, ...ae } : t)) };
      liedRef.current = n;
      return n;
    });
    klang.geaendert("mischpult");
    neuMischen();
  };

  const abspielen = useCallback(() => {
    const t = tonRef.current;
    if (!t) return;
    if (player.playing) { cursor.current = player.position() ?? 0; player.stopTransport(); }
    else { player.playTransport(t, cursor.current, !!liedRef.current?.loop); setSpielt(true); }
    setSpielt(player.playing);
  }, [player]);

  useEffect(() => {
    if (!aktiv) return;
    const hoer = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.code === "Space" && !["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(tag)) { e.preventDefault(); abspielen(); }
    };
    window.addEventListener("keydown", hoer);
    return () => window.removeEventListener("keydown", hoer);
  }, [aktiv, abspielen]);

  const stopp = () => { player.stopTransport(false); cursor.current = 0; setPos(0); setSpielt(false); };

  const springe = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!ton) return;
    const r = e.currentTarget.getBoundingClientRect();
    cursor.current = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dauer;
    setPos(cursor.current);
    klang.geaendert("notenrolle");
    if (player.playing) player.playTransport(ton, cursor.current, !!lied?.loop);
  };

  const rendereJson = async (s: Song) => {
    const mein = ++token.current;
    player.stopTransport(false); setSpielt(false);
    setFortschritt({ f: 0, label: "mische" });
    try {
      const r = await rechne<Gerendert>("song", { song: s, sr: SR }, (f, label) => { if (mein === token.current) setFortschritt({ f, label }); });
      if (mein !== token.current) return;
      uebernimm(s, alsStereo(r));
      klang.hinweis("Gerendert");
      klang.erkundet("Stück-JSON gerendert", "stuecke");
    } catch (e) { klang.fehler(e); }
    finally { if (mein === token.current) setFortschritt(null); }
  };

  const anwenden = async () => {
    try {
      const s = JSON.parse(json) as Song;
      if (!Array.isArray(s.tracks) || !s.bpm || !s.bars) throw new Error("Ein Stück braucht bpm, bars und tracks.");
      await rendereJson(s);
    } catch (e) { klang.fehler(e); }
  };

  const balance = async () => {
    try {
      const s = JSON.parse(json) as Song;
      setFortschritt({ f: 0.3, label: "messe" });
      const r = await rechne<{ song: Song }>("balance", { song: s });
      setFortschritt(null);
      await rendereJson(r.song);
    } catch (e) { setFortschritt(null); klang.fehler(e); }
  };

  const messe = async () => {
    if (!lied) return;
    setMisst(true);
    try { setBericht((await rechne<{ report: Bericht }>("report", { song: lied })).report); klang.erkundet("Mix-Bericht gemessen", "berichte"); }
    catch (e) { klang.fehler(e); }
    finally { setMisst(false); }
  };

  const titel = lied ? `${lied.title ?? "Stück"} · ${lied.bpm} bpm` : "noch kein Stück";

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2"><h2 className="font-black">Komponieren</h2><span className="chip">{titel}</span></div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="label flex flex-col gap-1">Stil
            <select className="input" value={stil} onChange={e => setStil(e.target.value)}>
              {STYLES.map(s => <option key={s} value={s}>{STIL[s] ?? s}</option>)}
            </select>
          </label>
          <label className="label flex flex-col gap-1">Tonart
            <select className="input" value={tonart} onChange={e => setTonart(e.target.value)}>
              <option value="">auto</option>{TONARTEN.map(k => <option key={k}>{k}</option>)}
            </select>
          </label>
          <label className="label flex flex-col gap-1">Skala
            <select className="input" value={skala} onChange={e => setSkala(e.target.value)}>
              <option value="">auto</option>{Object.keys(SCALES).map(s => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
            </select>
          </label>
          <label className="label flex flex-col gap-1">BPM
            <input className="input w-24" type="number" min={40} max={220} placeholder="auto" value={bpm} onChange={e => setBpm(e.target.value)} />
          </label>
          <label className="label flex flex-col gap-1">Takte
            <select className="input" value={takte} onChange={e => setTakte(Number(e.target.value))}>
              {[8, 16, 32].map(n => <option key={n}>{n}</option>)}
            </select>
          </label>
          <label className="label flex flex-col gap-1">Seed
            <span className="flex gap-2">
              <input className="input w-24" type="number" min={0} value={seed} onChange={e => setSeed(Number(e.target.value) || 0)} />
              <button type="button" className="btn-secondary" title="Zufälliger Seed" aria-label="Zufälliger Seed" onClick={wuerfeln}>⚄</button>
            </span>
          </label>
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={intro} onChange={e => setIntro(e.target.checked)} /> Aufbau-Intro</label>
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={schleife} onChange={e => setSchleife(e.target.checked)} /> Nahtloser Loop</label>
          <button type="button" className="btn-primary" disabled={!!fortschritt} onClick={() => void komponiere(optionen())}>✦ Komponieren</button>
        </div>
        {fortschritt && (
          <div className="relative h-6 rounded-lg bg-page border border-line overflow-hidden" role="progressbar" aria-valuenow={Math.round(fortschritt.f * 100)}>
            <div className="h-full bg-accent/60" style={{ width: `${Math.round(fortschritt.f * 100)}%` }} />
            <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">{FORTSCHRITT[fortschritt.label] ?? fortschritt.label}</span>
          </div>
        )}
      </section>

      <section className="card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary" disabled={!ton} aria-label={spielt ? "Pause" : "Abspielen"} onClick={abspielen}>{spielt ? "⏸" : "▶"}</button>
          <button type="button" className="btn-secondary" disabled={!ton} aria-label="Stopp" onClick={stopp}>■</button>
          <span className="font-mono text-sm">{formatZeit(pos)} / {formatZeit(dauer)}</span>
          <span className="flex-1" />
          <button type="button" className="btn-secondary" disabled={!ton} onClick={() => ton && downloadBlob(`${dateiName(lied?.title ?? "stueck")}.wav`, encodeWav(ton.l, ton.r, ton.sr, "pcm16"), "audio/wav")}>WAV</button>
          <button type="button" className="btn-secondary" disabled={!lied} onClick={() => lied && downloadBlob(`${dateiName(lied.title ?? "stueck")}.json`, JSON.stringify(lied, null, 1), "application/json")}>JSON</button>
          <button type="button" className="btn-secondary" disabled={!lied || misst} onClick={() => void messe()}>Mix-Bericht</button>
        </div>
        <div className="relative cursor-pointer rounded-lg border border-line bg-page" onPointerDown={springe}>
          <canvas ref={rolleRef} className="block w-full" style={{ height: SPUR_KOPF }} />
          <div className="absolute top-0 bottom-0 left-0 w-0.5 bg-accent pointer-events-none"
            style={{ left: `${dauer ? (pos / dauer) * 100 : 0}%` }} />
        </div>
        <div className="flex flex-col gap-1.5">
          {lied?.tracks.map((t, i) => {
            const patch = typeof t.patch === "string" ? t.patch : (t.patch.id ?? "eingebetteter Patch");
            return (
              <div key={t.name + i} className="flex items-center gap-2 text-sm">
                <span className="size-3 rounded-full shrink-0" style={{ background: spurFarbe(t.name) }} />
                <span className="w-24 font-bold truncate">{t.name}</span>
                <span className="flex-1 text-muted truncate" title={patch}>{patch}</span>
                <input type="range" min={0} max={2.5} step={0.05} defaultValue={t.gain ?? 1} aria-label={`${t.name} Pegel`}
                  onChange={e => spur(i, { gain: Number(e.target.value) })} />
                <button type="button" title="Stumm" aria-pressed={!!t.mute} className={`chip ${t.mute ? "chip-on" : ""}`} onClick={() => spur(i, { mute: !t.mute })}>M</button>
                <button type="button" title="Solo" aria-pressed={!!t.solo} className={`chip ${t.solo ? "chip-on" : ""}`} onClick={() => spur(i, { solo: !t.solo })}>S</button>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-black">Stück-JSON</h2>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" onClick={() => void anwenden()}>JSON rendern</button>
              <button type="button" className="btn-secondary" onClick={() => void balance()}>Auto-Balance</button>
            </div>
          </div>
          <textarea className="input font-mono text-xs" rows={14} spellCheck={false} aria-label="Stück-JSON" value={json} onChange={e => setJson(e.target.value)} />
        </section>
        <section className="card p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between"><h2 className="font-black">Mix-Bericht</h2><span className="chip">Lautheit pro Spur</span></div>
          {misst ? <p className="text-sm text-muted">messe …</p> : bericht ? (
            <div className="text-sm overflow-x-auto">
              <table className="w-full">
                <thead><tr className="text-left text-muted"><th>Spur</th><th className="w-1/3">Lautheit</th><th>dB</th><th>Spitze</th><th>Schwerpunkt</th></tr></thead>
                <tbody>
                  {bericht.tracks.map(k => (
                    <tr key={k.name} className="border-t border-line/40">
                      <td className="py-1 font-bold">{k.name}</td>
                      <td><div className="h-2 rounded bg-page"><div className="h-2 rounded bg-accent" style={{ width: `${Math.max(2, Math.min(100, ((k.loudnessDb + 40) / 30) * 100))}%` }} /></div></td>
                      <td className="font-mono">{k.loudnessDb}</td><td className="font-mono">{k.peakDb}</td><td className="font-mono">{k.centroidHz} Hz</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-muted">
                Master: RMS {bericht.master.rmsDb} dB · Spitze {bericht.master.peakDb} dB · Schwerpunkt {bericht.master.centroidHz} Hz<br />
                Bänder: {Object.entries(bericht.master.bands).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(" · ")}
              </p>
            </div>
          ) : <p className="text-sm text-muted">Jede Spur einzeln messen: Lautheit, Spitze und Klang.</p>}
        </section>
      </div>
    </div>
  );
}
