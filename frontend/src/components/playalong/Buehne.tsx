"use client";
/**
 * Play-Along: die Bühne der Lehrkraft — Beamer-Ansicht, Transport, Mischpult
 * und Zuteilung der Stimmen.
 *
 * Ton macht nur dieses Gerät (Taktgeber in klang.ts). Die Handys der Klasse
 * zeigen nur an; dafür bekommen sie über den Live-Raum dasselbe Stück und
 * denselben Transport und rechnen mit der gemeinsamen Uhr.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Stueck } from "@/lib/playalong/typen";
import { STUFEN, STUFEN_ICON, stimmFarbe, ARTEN } from "@/lib/playalong/typen";
import { istZuEnde, schlaegeSeit, wickle, stelle } from "@/lib/playalong/zeit";
import { GROOVES, STANDARD_MISCHUNG, Taktgeber, type Mischung } from "@/lib/playalong/klang";
import type { Raum } from "./usePlayalongRaum";
import { Buehne3D } from "./Buehne3D";
import { Hud } from "./Hud";
import { LexiTanz } from "@/components/begleiterin/LexiTanz";

export interface BibEintrag { key: string; titel: string; stueck: Stueck; quelle: string }

const regler = "w-full accent-violet-500";

export function Buehne({ raum, bibliothek, einladen, onWahl }: {
  raum: Raum;
  bibliothek: BibEintrag[];
  /** Stück gewählt (merkt es sich und schickt es in den Raum) */
  onWahl: (s: Stueck) => void;
  /** Knopf/Hinweis, um eine Sitzung für die Klasse zu öffnen (nur ohne Live-Raum) */
  einladen?: React.ReactNode;
}) {
  const stueck = raum.stueck;
  const tr = raum.transport;
  const [abTakt, setAbTakt] = useState(0);
  const [schleife, setSchleife] = useState<number | null>(null); // Index des Teils, -1 = ganzes Stück
  const [vorzaehlen, setVorzaehlen] = useState(true);
  const [tempo, setTempo] = useState(96);
  const [groove, setGroove] = useState("aus");
  const [mischung, setMischung] = useState<Mischung>(STANDARD_MISCHUNG);
  const [handVersatz, setHandVersatz] = useState(0);
  const [audioName, setAudioName] = useState<string | null>(null);
  const [hervor, setHervor] = useState<number | null>(null);
  const [vollbild, setVollbild] = useState(false);
  const [feuerwerk, setFeuerwerk] = useState(0);
  const [tonAus, setTonAus] = useState(false);
  const tg = useRef<Taktgeber | null>(null);
  const rahmen = useRef<HTMLDivElement>(null);

  // Neues Stück: Tempo, Groove und Startstelle zurücksetzen
  useEffect(() => {
    if (!stueck) return;
    setTempo(stueck.tempo);
    setGroove(stueck.groove ?? "aus");
    setAbTakt(0);
    setSchleife(null);
    setMischung(m => ({ ...m, stumm: new Set() }));
  }, [stueck]);

  const klangStueck = useMemo(() => (stueck ? { ...stueck, groove } : null), [stueck, groove]);

  const taktgeber = useCallback(() => {
    if (!tg.current) tg.current = new Taktgeber(raum.versatz);
    return tg.current;
  }, [raum.versatz]);

  useEffect(() => {
    if (tonAus) { tg.current?.setze(null, { laeuft: false }); return; }
    if (!tg.current && !tr.laeuft) return;
    taktgeber().setze(klangStueck, tr);
  }, [klangStueck, tr, tonAus, taktgeber]);
  useEffect(() => { tg.current?.mische(mischung); }, [mischung]);
  useEffect(() => { if (tg.current) tg.current.handVersatz = handVersatz; }, [handVersatz]);
  useEffect(() => () => { tg.current?.zu(); tg.current = null; }, []);

  const msJe = 60000 / tempo;

  const spielen = useCallback(() => {
    if (!stueck) return;
    const t = taktgeber();
    void t.wecken();
    t.handVersatz = handVersatz;
    t.mische(mischung);
    const z = stueck.zaehler;
    const teil = schleife != null && schleife >= 0 ? stueck.teile[schleife] : null;
    const sch: [number, number] | null = schleife === -1
      ? [0, stueck.takte * z]
      : teil ? [teil.ab * z, (stueck.teile[schleife! + 1]?.ab ?? stueck.takte) * z] : null;
    const ab = teil ? teil.ab : abTakt;
    const vor = vorzaehlen ? z : 0;
    // etwas Vorlauf, damit der Start auch auf dem langsamsten Handy ankommt
    const start = raum.uhr() + (raum.live ? 700 : 150) + vor * msJe;
    raum.setzeTransport({ laeuft: true, start, tempo, ab: ab * z, schleife: sch, vor });
  }, [stueck, taktgeber, handVersatz, mischung, schleife, abTakt, vorzaehlen, raum, msJe, tempo]);

  const anhalten = useCallback(() => {
    if (stueck && tr.laeuft) {
      const u = schlaegeSeit(tr, raum.uhr());
      if (u > 0) setAbTakt(Math.min(stueck.takte - 1, stelle(stueck, wickle(tr, u)).takt));
    }
    raum.setzeTransport({ laeuft: false });
  }, [stueck, tr, raum]);

  // Tempo während des Spielens: ab dem nächsten Takt
  const tempoRef = useRef(tempo);
  useEffect(() => {
    if (tempoRef.current === tempo) return;
    tempoRef.current = tempo;
    if (!stueck || !tr.laeuft || tr.start == null || !tr.tempo || tr.tempo === tempo) return;
    const id = setTimeout(() => {
      const u = schlaegeSeit(tr, raum.uhr());
      const z = stueck.zaehler;
      const ub = Math.max(0, Math.ceil((u + 0.25) / z) * z);
      const start = tr.start! + ub * (60000 / tr.tempo!);
      raum.setzeTransport({ ...tr, start, tempo, ab: Math.round(wickle(tr, ub)), vor: 0 });
    }, 250);
    return () => clearTimeout(id);
  }, [tempo, stueck, tr, raum]);

  // Stückende: anhalten und Feuerwerk
  useEffect(() => {
    if (!stueck || !tr.laeuft || tr.schleife) return;
    const id = setInterval(() => {
      if (istZuEnde(stueck, tr, schlaegeSeit(tr, raum.uhr()) - 0.5)) {
        raum.setzeTransport({ laeuft: false });
        setAbTakt(0);
        setFeuerwerk(f => f + 1);
      }
    }, 120);
    return () => clearInterval(id);
  }, [stueck, tr, raum]);

  // Leertaste = Start/Stopp
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const ziel = e.target as HTMLElement;
      if (e.code !== "Space" || ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(ziel.tagName) || ziel.isContentEditable) return;
      e.preventDefault();
      if (tr.laeuft) anhalten(); else spielen();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [tr.laeuft, anhalten, spielen]);

  useEffect(() => {
    const f = () => setVollbild(document.fullscreenElement === rahmen.current);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  async function audioLaden(datei: File | undefined) {
    if (!datei) return;
    const t = taktgeber();
    try {
      t.audioPuffer = await t.ctx.decodeAudioData(await datei.arrayBuffer());
      setAudioName(datei.name);
    } catch {
      setAudioName(null);
      alert("Diese Datei kann der Browser nicht abspielen (MP3, M4A, WAV oder OGG gehen).");
    }
  }

  function stumm(i: number) {
    setMischung(m => {
      const s = new Set(m.stumm);
      if (s.has(i)) s.delete(i); else s.add(i);
      return { ...m, stumm: s };
    });
  }

  // Zuteilung
  const lernende = raum.leute.filter(p => !p.leiter);
  const belegung = useMemo(() => {
    const b: Record<string, string[]> = {};
    for (const p of lernende) if (p.stimme) (b[p.stimme] ??= []).push(p.name);
    return b;
  }, [lernende]);
  function verteilen() {
    if (!stueck) return;
    const ids = stueck.stimmen.map(s => s.id);
    const gemischt = [...lernende].sort(() => Math.random() - 0.5);
    const z: Record<string, string> = {};
    gemischt.forEach((p, i) => { z[p.key] = ids[i % ids.length]; });
    raum.zuteilen(z);
  }

  const teil = schleife != null && schleife >= 0 && stueck ? stueck.teile[schleife] : null;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-3 min-w-0">
        {/* Stückwahl */}
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Stück wählen" className="input max-w-sm" value={bibliothek.find(b => b.stueck === stueck || b.titel === stueck?.titel)?.key ?? ""}
            onChange={e => { const b = bibliothek.find(x => x.key === e.target.value); if (b) onWahl(b.stueck); }}>
            <option value="" disabled>Stück wählen …</option>
            {[...new Set(bibliothek.map(b => b.quelle))].map(q => (
              <optgroup key={q} label={q}>
                {bibliothek.filter(b => b.quelle === q).map(b => <option key={b.key} value={b.key}>{b.titel}</option>)}
              </optgroup>
            ))}
          </select>
          {raum.live
            ? <span className={`chip ${raum.verbunden ? "chip-on" : ""}`} title={raum.genauigkeit != null ? `Uhr auf ±${Math.round(raum.genauigkeit)} ms genau` : undefined}>
                {raum.verbunden ? "🟢 live" : "🔴 getrennt"} · {lernende.length} 👤
                {raum.genauigkeit != null && <span className="text-muted"> · ±{Math.round(raum.genauigkeit)} ms</span>}
              </span>
            : einladen}
          {raum.fehler && <span className="text-sm text-bad">{raum.fehler}</span>}
        </div>

        {/* Bühne */}
        <div ref={rahmen} className={`relative overflow-hidden ${vollbild ? "" : "rounded-2xl border border-line aspect-video shadow-2xl"}`}>
          <Buehne3D stueck={stueck} transport={tr} uhr={raum.uhr} hervor={hervor} stumm={mischung.stumm} belegung={belegung} feuerwerk={feuerwerk}>
            {stueck
              ? <Hud stueck={stueck} transport={tr} uhr={raum.uhr} gross={vollbild} />
              : <div className="absolute inset-0 grid place-items-center text-center text-white/80 p-6">
                  <div>
                    <div className="text-6xl mb-3 animate-pulse">🥁</div>
                    <div className="text-xl font-black">Wähl ein Stück</div>
                    <div className="text-sm text-white/60">oben links – oder im Reiter »Stücke« ein eigenes bauen</div>
                  </div>
                </div>}
            {stueck && <LexiTanz groove={groove} transport={tr} uhr={raum.uhr} groesse={vollbild ? 192 : 96} className="absolute bottom-2 left-3" />}
            {stueck && (
              <div className={`absolute bottom-3 right-3 flex gap-2 ${vollbild ? "" : "opacity-90"}`}>
                <button className="rounded-full bg-white/15 hover:bg-white/25 backdrop-blur px-4 py-2 text-white font-black text-lg"
                  onClick={tr.laeuft ? anhalten : spielen} aria-label={tr.laeuft ? "Anhalten" : "Abspielen"}>
                  {tr.laeuft ? "⏸" : "▶"}
                </button>
                <button className="rounded-full bg-white/15 hover:bg-white/25 backdrop-blur px-3 py-2 text-white"
                  onClick={() => (vollbild ? document.exitFullscreen() : rahmen.current?.requestFullscreen())}
                  aria-label={vollbild ? "Vollbild verlassen" : "Vollbild"}>
                  {vollbild ? "🗗" : "⛶"}
                </button>
              </div>
            )}
          </Buehne3D>
        </div>

        {/* Transport */}
        {stueck && (
          <div className="card p-3 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn-primary text-lg px-5" onClick={tr.laeuft ? anhalten : spielen}>
                {tr.laeuft ? "⏸ Anhalten" : "▶ Los"}
              </button>
              <button className="btn-secondary" onClick={() => { setAbTakt(0); setSchleife(null); if (tr.laeuft) raum.setzeTransport({ laeuft: false }); }}
                title="Zurück an den Anfang">⏮</button>
              <label className="chip cursor-pointer">
                <input type="checkbox" className="mr-1" checked={vorzaehlen} onChange={e => setVorzaehlen(e.target.checked)} />
                Vorzählen
              </label>
              <span className="text-xs text-muted">Leertaste startet und hält an</span>
            </div>

            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-xs font-bold text-muted mr-1">Start ab</span>
              <button className={`chip ${abTakt === 0 && schleife == null ? "chip-on" : ""}`} onClick={() => { setAbTakt(0); setSchleife(null); }}>Anfang</button>
              {stueck.teile.map((t, i) => (
                <button key={i} className={`chip ${schleife == null && abTakt === t.ab && t.ab > 0 ? "chip-on" : ""}`}
                  onClick={() => { setAbTakt(t.ab); setSchleife(null); }}>{t.name}</button>
              ))}
              <label className="text-xs text-muted flex items-center gap-1 ml-1">Takt
                <input type="number" className="input w-16 py-0.5" min={1} max={stueck.takte} value={abTakt + 1}
                  onChange={e => setAbTakt(Math.max(0, Math.min(stueck.takte - 1, Number(e.target.value) - 1)))} />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-xs font-bold text-muted mr-1">🔁 Schleife</span>
              <button className={`chip ${schleife == null ? "chip-on" : ""}`} onClick={() => setSchleife(null)}>aus</button>
              {stueck.teile.map((t, i) => (
                <button key={i} className={`chip ${schleife === i ? "chip-on" : ""}`} onClick={() => setSchleife(i)}>{t.name}</button>
              ))}
              <button className={`chip ${schleife === -1 ? "chip-on" : ""}`} onClick={() => setSchleife(-1)}>ganzes Stück</button>
              {teil && <span className="text-xs text-muted">Takt {teil.ab + 1}–{stueck.teile[schleife! + 1]?.ab ?? stueck.takte}</span>}
            </div>

            <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
              <label className="text-sm">
                <span className="flex justify-between"><b>Tempo</b><span className="tabular-nums">♩ = {tempo} {tempo !== stueck.tempo && <span className="text-muted">(Original {stueck.tempo})</span>}</span></span>
                <input type="range" className={regler} min={Math.max(30, Math.round(stueck.tempo * 0.4))} max={Math.min(260, Math.round(stueck.tempo * 1.6))}
                  value={tempo} onChange={e => setTempo(Number(e.target.value))} />
              </label>
              <label className="text-sm">
                <span className="flex justify-between"><b>Groove</b></span>
                <select className="input py-1" value={groove} onChange={e => setGroove(e.target.value)}>
                  {GROOVES.map(g => <option key={g.id} value={g.id}>{g.icon} {g.name}</option>)}
                </select>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Seitenleiste: Stimmen, Mischpult, Klasse */}
      <aside className="flex flex-col gap-3 min-w-0">
        {stueck && (
          <div className="card p-3">
            <h3 className="font-black mb-2">🎼 Stimmen</h3>
            <ul className="flex flex-col gap-1">
              {stueck.stimmen.map((s, i) => {
                const farbe = stimmFarbe(s, i);
                const aus = mischung.stumm.has(i);
                return (
                  <li key={s.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-hover"
                    onMouseEnter={() => setHervor(i)} onMouseLeave={() => setHervor(null)}>
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ background: farbe, boxShadow: `0 0 8px ${farbe}` }} />
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold text-sm truncate block">{s.name}</span>
                      <span className="text-[11px] text-muted">{ARTEN.find(a => a.id === s.art)?.icon} {STUFEN_ICON[s.stufe]} {STUFEN[s.stufe]}
                        {belegung[s.id]?.length ? ` · ${belegung[s.id].length} 👤` : ""}</span>
                    </span>
                    <button className={`text-lg ${aus ? "opacity-40" : ""}`} onClick={() => stumm(i)}
                      title={aus ? "Stimme wieder vorspielen" : "Stimme nicht vorspielen (die Klasse spielt sie)"}
                      aria-label={`${s.name} ${aus ? "vorspielen" : "stumm"}`}>{aus ? "🔇" : "🔊"}</button>
                  </li>
                );
              })}
            </ul>
            <p className="text-[11px] text-muted mt-2">🔊 = der Beamer spielt die Stimme zum Einüben mit. Sobald eine Gruppe sicher ist: 🔇.</p>
          </div>
        )}

        <details className="card p-3" open={!!stueck}>
          <summary className="font-black cursor-pointer">🎚️ Mischpult</summary>
          <div className="flex flex-col gap-2 mt-2 text-sm">
            {([["gesamt", "Gesamt"], ["groove", "Groove"], ["stimmen", "Stimmen vorspielen"], ["klick", "Vorzähl-Klick"], ["audio", "Eigene Aufnahme"]] as const).map(([k, name]) => (
              <label key={k}>
                <span className="flex justify-between"><span>{name}</span><span className="text-muted tabular-nums">{Math.round(mischung[k] * 100)} %</span></span>
                <input type="range" className={regler} min={0} max={1} step={0.05} value={mischung[k]}
                  onChange={e => setMischung(m => ({ ...m, [k]: Number(e.target.value) }))} />
              </label>
            ))}
            <label className="chip cursor-pointer w-fit">
              <input type="checkbox" className="mr-1" checked={tonAus} onChange={e => setTonAus(e.target.checked)} />
              Ganz ohne Ton (nur Bild)
            </label>
            <div className="border-t border-line pt-2">
              <div className="font-bold">🎵 Eigene Aufnahme</div>
              <p className="text-[11px] text-muted">Bleibt auf diesem Rechner, wird nicht hochgeladen. Takt 1 beginnt bei der Sekunde, die im Stück eingetragen ist ({stueck?.audio?.versatz ?? 0} s, im Editor einstellbar).</p>
              <input type="file" accept="audio/*" className="text-xs mt-1" onChange={e => audioLaden(e.target.files?.[0])} />
              {audioName && <div className="text-xs mt-1">▶ {audioName}</div>}
            </div>
            <label className="border-t border-line pt-2">
              <span className="flex justify-between"><span className="font-bold">Lautsprecher-Verzögerung</span><span className="text-muted tabular-nums">{handVersatz} ms</span></span>
              <input type="range" className={regler} min={0} max={400} step={10} value={handVersatz} onChange={e => setHandVersatz(Number(e.target.value))} />
              <span className="text-[11px] text-muted">Für Funk-/Bluetooth-Lautsprecher: so weit nach rechts, bis Klick und Trefferlinie zusammenfallen.</span>
            </label>
          </div>
        </details>

        {raum.live && stueck && (
          <div className="card p-3">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="font-black flex-1">👥 Klasse ({lernende.length})</h3>
              <button className="chip" onClick={verteilen} disabled={!lernende.length}>🎲 Verteilen</button>
            </div>
            <label className="chip cursor-pointer w-fit mb-2">
              <input type="checkbox" className="mr-1" checked={raum.freieWahl} onChange={e => raum.setzeFreieWahl(e.target.checked)} />
              Jede·r wählt selbst
            </label>
            {lernende.length === 0
              ? <p className="text-sm text-muted">Noch niemand da. Über »📱 Zum Mitmachen« oben kommt die Klasse per QR-Code herein.</p>
              : <ul className="flex flex-col gap-1 max-h-80 overflow-auto">
                  {lernende.map(p => (
                    <li key={p.key} className="flex items-center gap-2 text-sm">
                      <span className="flex-1 truncate">{p.name}</span>
                      <select className="input py-0.5 text-xs max-w-[150px]" value={p.stimme ?? ""}
                        onChange={e => raum.zuteilen({ [p.key]: e.target.value || null })}>
                        <option value="">— frei —</option>
                        {stueck.stimmen.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </li>
                  ))}
                </ul>}
          </div>
        )}
      </aside>
    </div>
  );
}
