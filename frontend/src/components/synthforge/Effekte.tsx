"use client";
import { useState } from "react";
import { SFX_KINDS, TONE_WAVES, encodeWav, parseToneList, type SfxDef, type Stereo } from "@/lib/synthforge/core";
import { downloadBlob } from "@/lib/synthforge/audio";
import { alsStereo, rechne, type Gerendert } from "@/lib/synthforge/rpc";
import { dateiName } from "@/lib/synthforge/zeichnen";
import { SR, useKlang } from "./Klang";

const wav = (st: Stereo) => encodeWav(st.l, st.r, st.sr, "pcm16");
const zufall = () => 1 + Math.floor(Math.random() * 9999);

export function Effekte() {
  const klang = useKlang();
  // Effekt aus Art und Seed
  const [art, setArt] = useState<string>(SFX_KINDS[0]);
  const [seed, setSeed] = useState(1);
  const [hoehe, setHoehe] = useState(1);
  const [laenge, setLaenge] = useState(1);
  const [json, setJson] = useState("");
  const [info, setInfo] = useState("");
  const [letzter, setLetzter] = useState<{ st: Stereo; name: string } | null>(null);
  // Tongenerator
  const [hz, setHz] = useState("40");
  const [tonWelle, setTonWelle] = useState("sine");
  const [sekunden, setSekunden] = useState(6);
  const [saett, setSaett] = useState(0.4);
  const [schleife, setSchleife] = useState(false);
  const [tonInfo, setTonInfo] = useState("");
  const [ton, setTon] = useState<Stereo | null>(null);

  const zeige = (r: Gerendert<{ def: SfxDef }>, name: string) => {
    const st = alsStereo(r);
    setLetzter({ st, name });
    setJson(JSON.stringify(r.def, null, 2));
    setInfo(`${(r.l.length / r.sr).toFixed(2)} s · ${r.sr} Hz · ${r.def.layers.length} Ebenen`);
    klang.spiele(st);
  };

  const erzeuge = async (s = seed) => {
    try {
      const r = await rechne<Gerendert<{ def: SfxDef }>>("sfx", { kind: art, seed: s, pitch: hoehe, length: laenge, sr: SR });
      zeige(r, `${art}_${s}`);
      klang.erkundet(`Effekt ${art} (Seed ${s})`, "effekte");
    } catch (e) { klang.fehler(e); }
  };

  const wuerfeln = () => { const s = zufall(); setSeed(s); void erzeuge(s); };

  const rendereJson = async () => {
    try {
      const def = JSON.parse(json);
      zeige(await rechne<Gerendert<{ def: SfxDef }>>("sfx", { def, seed, sr: SR }), "eigener");
      klang.erkundet("Effekt-JSON gerendert", "effekte");
    } catch (e) { klang.fehler(e); }
  };

  const spieleTon = async () => {
    try {
      const tones = parseToneList(hz).map(x => ({ ...x, wave: x.wave === "sine" ? tonWelle : x.wave }));
      const def = { tones, dur: sekunden || 6, sat: saett, loop: schleife };
      const r = await rechne<Gerendert<{ measured: number }>>("tone", { def, sr: SR });
      const st = alsStereo(r);
      setTon(st);
      setTonInfo(`${hz.trim()} Hz · ${(r.l.length / r.sr).toFixed(2)} s · gemessen ${r.measured ? r.measured.toFixed(1) : "-"} Hz`);
      klang.spiele(st);
      klang.erkundet(`Ton ${hz.trim()} Hz`, "toene");
    } catch (e) { klang.fehler(e); }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between"><h2 className="font-black">Effekt-Generator</h2><span className="chip">per Seed</span></div>
          <label className="label flex flex-col gap-1">Art
            <select className="input" value={art} onChange={e => setArt(e.target.value)}>
              {SFX_KINDS.map(k => <option key={k}>{k}</option>)}
            </select>
          </label>
          <label className="label flex flex-col gap-1">Seed
            <span className="flex gap-2">
              <input className="input w-28" type="number" min={0} step={1} value={seed} onChange={e => setSeed(Number(e.target.value) || 0)} />
              <button type="button" className="btn-secondary" title="Zufälliger Seed" aria-label="Zufälliger Seed" onClick={wuerfeln}>⚄</button>
            </span>
          </label>
          <label className="label flex flex-col gap-1">Tonhöhe: {hoehe.toFixed(2)}×
            <input type="range" min={0.4} max={2.5} step={0.05} value={hoehe} onChange={e => setHoehe(Number(e.target.value))} />
          </label>
          <label className="label flex flex-col gap-1">Länge: {laenge.toFixed(2)}×
            <input type="range" min={0.4} max={2.5} step={0.05} value={laenge} onChange={e => setLaenge(Number(e.target.value))} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={() => void erzeuge()}>▶ Erzeugen &amp; abspielen</button>
            <button type="button" className="btn-secondary" disabled={!letzter} onClick={() => letzter && klang.spiele(letzter.st)}>Wiederholen</button>
            <button type="button" className="btn-secondary" disabled={!letzter}
              onClick={() => letzter && downloadBlob(`${dateiName(letzter.name)}.wav`, wav(letzter.st), "audio/wav")}>WAV</button>
          </div>
          <p className="text-sm text-muted font-mono min-h-5">{info}</p>
        </section>

        <section className="card p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-black">Definition</h2>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" onClick={() => void rendereJson()}>JSON rendern</button>
              <button type="button" className="btn-secondary" onClick={() => { void navigator.clipboard.writeText(json); klang.hinweis("Kopiert"); }}>Kopieren</button>
            </div>
          </div>
          <textarea className="input font-mono text-xs" rows={14} spellCheck={false} aria-label="Effekt-JSON" value={json} onChange={e => setJson(e.target.value)} />
        </section>
      </div>

      <section className="card p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between"><h2 className="font-black">Tongenerator</h2><span className="chip">exakte Hz</span></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="label flex flex-col gap-1 lg:col-span-1">Frequenz in Hz (40, oder 40+80 für einen Akkord)
            <input className="input" value={hz} spellCheck={false} onChange={e => setHz(e.target.value)} />
          </label>
          <label className="label flex flex-col gap-1">Welle
            <select className="input" value={tonWelle} onChange={e => setTonWelle(e.target.value)}>
              {TONE_WAVES.map(w => <option key={w}>{w}</option>)}
            </select>
          </label>
          <label className="label flex flex-col gap-1">Sekunden
            <input className="input" type="number" min={0.1} max={120} step={0.5} value={sekunden} onChange={e => setSekunden(Number(e.target.value))} />
          </label>
          <label className="label flex flex-col gap-1">Sättigung: {saett.toFixed(2)}
            <input type="range" min={0} max={1} step={0.05} value={saett} onChange={e => setSaett(Number(e.target.value))} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={schleife} onChange={e => setSchleife(e.target.checked)} /> Nahtlose Schleife
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => void spieleTon()}>▶ Ton abspielen</button>
          <button type="button" className="btn-secondary" disabled={!ton}
            onClick={() => ton && downloadBlob(`ton_${dateiName(hz)}hz.wav`, wav(ton), "audio/wav")}>WAV</button>
        </div>
        <p className="text-sm text-muted font-mono min-h-5">{tonInfo}</p>
        <p className="text-sm text-muted">
          Spielt genau die eingegebene Frequenz. Laptop-Lautsprecher geben 40 Hz nicht wieder: Mit mehr Sättigung hörst du stattdessen die Obertöne.
        </p>
      </section>
    </div>
  );
}
