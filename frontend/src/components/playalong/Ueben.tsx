"use client";
/**
 * Play-Along: allein üben — ein Stück, eine Stimme, langsamer wenn nötig.
 * »Mittippen« macht daraus ein Rhythmusspiel: bei jedem eigenen Einsatz auf
 * den Bildschirm tippen oder die Leertaste drücken, das Gerät sagt, wie genau
 * es war. Ton kommt hier aus dem eigenen Gerät (am besten mit Kopfhörern
 * mit Kabel — Funk-Kopfhörer hängen hinterher).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { STUFEN_ICON, stimmFarbe, ARTEN, schlaegeGesamt } from "@/lib/playalong/typen";
import { indexiere, istZuEnde, rasterImFenster, schlaegeSeit, type Index } from "@/lib/playalong/zeit";
import { STANDARD_MISCHUNG, Taktgeber } from "@/lib/playalong/klang";
import { useSimStand } from "@/hooks/useSimStand";
import { leererPlayalongStand } from "@/lib/playalong/sitzung";
import { mitLog } from "@/lib/simStand";
import { usePlayalongRaum, type RaumZugang } from "./usePlayalongRaum";
import { Spur2D, type Rueckmeldung } from "./Spur2D";
import type { BibEintrag } from "./Buehne";

const PERFEKT = 70, GUT = 150;

interface Wertung { perfekt: number; gut: number; daneben: number; verpasst: number; serie: number; besteSerie: number }
const leer = (): Wertung => ({ perfekt: 0, gut: 0, daneben: 0, verpasst: 0, serie: 0, besteSerie: 0 });

/** Treffsicherheit 0–100: perfekt zählt voll, gut zu 60 %, Fehltipps ziehen ab. */
export function treffsicherheit(w: Wertung, einsaetze: number): number {
  if (!einsaetze) return 0;
  return Math.max(0, Math.round((100 * (w.perfekt + 0.6 * w.gut - 0.25 * w.daneben)) / einsaetze));
}

export function Ueben({ bibliothek, start, startStimme, zugang }: {
  bibliothek: BibEintrag[];
  /** Schlüssel des Stücks, das beim Öffnen gewählt ist (sonst das erste). */
  start?: string;
  startStimme?: string;
  zugang?: RaumZugang;
}) {
  const raum = usePlayalongRaum(null);
  const [wahl, setWahl] = useState(start ?? bibliothek[0]?.key ?? "");
  const eintrag = bibliothek.find(b => b.key === wahl) ?? bibliothek[0];
  const stueck = eintrag?.stueck ?? null;
  const [stimmeId, setStimmeId] = useState<string | undefined>(startStimme);
  const stimmeIdx = stueck ? Math.max(0, stueck.stimmen.findIndex(s => s.id === stimmeId)) : 0;
  const [tempoProz, setTempoProz] = useState(100);
  const [tippen, setTippen] = useState(true);
  const [eigeneHoeren, setEigeneHoeren] = useState(true);
  const [andereHoeren, setAndereHoeren] = useState(true);
  const [eingabeVersatz, setEingabeVersatz] = useState(30);
  const [wertung, setWertung] = useState<Wertung>(leer);
  const [ergebnis, setErgebnis] = useState<{ prozent: number; w: Wertung } | null>(null);
  const tg = useRef<Taktgeber | null>(null);
  const rueck = useRef<Rueckmeldung | null>(null);
  const zeiten = useRef<{ t: number; erledigt: boolean }[]>([]);
  const idx = useMemo(() => (stueck ? indexiere(stueck) : new Map() as Index), [stueck]);
  const tr = raum.transport;
  const { aendern } = useSimStand("playalong", leererPlayalongStand, stueck ? `übt »${stueck.stimmen[stimmeIdx]?.name}«` : null, zugang ? { code: zugang.code, token: zugang.token ?? null } : undefined);

  useEffect(() => { raum.setzeStueck(stueck); setErgebnis(null); }, [stueck]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { tg.current?.zu(); }, []);

  // Mischung: eigene/andere Stimmen stumm
  useEffect(() => {
    if (!tg.current || !stueck) return;
    const stumm = new Set<number>();
    stueck.stimmen.forEach((_, i) => {
      if (i === stimmeIdx ? !eigeneHoeren : !andereHoeren) stumm.add(i);
    });
    tg.current.mische({ ...STANDARD_MISCHUNG, stumm });
  }, [stueck, stimmeIdx, eigeneHoeren, andereHoeren, tr]);
  useEffect(() => { tg.current?.setze(stueck, tr); }, [stueck, tr]);

  const fertig = useCallback((w: Wertung) => {
    raum.setzeTransport({ laeuft: false });
    if (!tippen || !stueck) return;
    const n = zeiten.current.length;
    const prozent = treffsicherheit(w, n);
    setErgebnis({ prozent, w });
    aendern(s => mitLog({ ...s, best: Math.max(s.best ?? 0, prozent), runden: s.runden + 1 },
      `Mittippen »${stueck.stimmen[stimmeIdx].name}« (${stueck.titel}, ${tempoProz} %): ${prozent} %`, prozent >= 70));
  }, [raum, tippen, stueck, stimmeIdx, tempoProz, aendern]);

  function los() {
    if (!stueck) return;
    if (!tg.current) tg.current = new Taktgeber(raum.versatz);
    void tg.current.wecken();
    const stumm = new Set<number>();
    stueck.stimmen.forEach((_, i) => { if (i === stimmeIdx ? !eigeneHoeren : !andereHoeren) stumm.add(i); });
    tg.current.mische({ ...STANDARD_MISCHUNG, stumm });
    const tempo = Math.round(stueck.tempo * tempoProz / 100);
    const vor = stueck.zaehler;
    const start = raum.uhr() + 300 + vor * 60000 / tempo;
    const t = { laeuft: true, start, tempo, ab: 0, schleife: null, vor };
    // Zeiten der eigenen Einsätze vorab
    const ende = schlaegeGesamt(stueck);
    zeiten.current = rasterImFenster(t, stueck.raster, start, start + ende * 60000 / tempo + 1, ende)
      .filter(r => idx.get(Math.round(r.pos * stueck.raster))?.some(x => x.stimme === stimmeIdx))
      .map(r => ({ t: r.t, erledigt: false }));
    setWertung(leer());
    setErgebnis(null);
    raum.setzeTransport(t);
  }

  // Verpasste Einsätze und Stückende
  const wRef = useRef(wertung);
  wRef.current = wertung;
  useEffect(() => {
    if (!tr.laeuft || !stueck) return;
    const id = setInterval(() => {
      const jetzt = raum.uhr();
      if (tippen) {
        let verpasst = 0;
        for (const z of zeiten.current) if (!z.erledigt && jetzt - z.t > GUT + eingabeVersatz) { z.erledigt = true; verpasst++; }
        if (verpasst) {
          rueck.current = { text: "verpasst", farbe: "#94a3b8", t: performance.now(), stimme: stimmeIdx };
          setWertung(w => ({ ...w, verpasst: w.verpasst + verpasst, serie: 0 }));
        }
      }
      if (istZuEnde(stueck, tr, schlaegeSeit(tr, jetzt) - 0.6)) fertig(wRef.current);
    }, 50);
    return () => clearInterval(id);
  }, [tr, stueck, tippen, raum, eingabeVersatz, stimmeIdx, fertig]);

  const tipp = useCallback(() => {
    if (!tr.laeuft || !tippen) return;
    const jetzt = raum.uhr() - eingabeVersatz;
    let beste: { t: number; erledigt: boolean } | null = null;
    for (const z of zeiten.current) {
      if (z.erledigt) continue;
      if (!beste || Math.abs(z.t - jetzt) < Math.abs(beste.t - jetzt)) beste = z;
      if (z.t > jetzt + 400) break;
    }
    const d = beste ? jetzt - beste.t : Infinity;
    const jetztP = performance.now();
    if (beste && Math.abs(d) <= PERFEKT) {
      beste.erledigt = true;
      rueck.current = { text: "Perfekt!", farbe: "#facc15", t: jetztP, stimme: stimmeIdx };
      setWertung(w => ({ ...w, perfekt: w.perfekt + 1, serie: w.serie + 1, besteSerie: Math.max(w.besteSerie, w.serie + 1) }));
    } else if (beste && Math.abs(d) <= GUT) {
      beste.erledigt = true;
      rueck.current = { text: d < 0 ? "Gut · früh" : "Gut · spät", farbe: "#4ade80", t: jetztP, stimme: stimmeIdx };
      setWertung(w => ({ ...w, gut: w.gut + 1, serie: w.serie + 1, besteSerie: Math.max(w.besteSerie, w.serie + 1) }));
    } else {
      rueck.current = { text: "daneben", farbe: "#f87171", t: jetztP, stimme: stimmeIdx };
      setWertung(w => ({ ...w, daneben: w.daneben + 1, serie: 0 }));
    }
    tg.current?.vorhoeren("koerper", "sn", 0.1);
  }, [tr.laeuft, tippen, raum, eingabeVersatz, stimmeIdx, stueck]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat || ["INPUT", "SELECT", "TEXTAREA"].includes((e.target as HTMLElement).tagName)) return;
      if (e.code === "Space" || /^Key[A-Z]$/.test(e.code)) { e.preventDefault(); tipp(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [tipp]);

  if (!stueck) return <p className="text-muted">Kein Stück zum Üben da.</p>;
  const stimme = stueck.stimmen[stimmeIdx];
  const n = zeiten.current.length;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="relative rounded-2xl overflow-hidden border border-line h-[min(70vh,640px)] touch-none select-none cursor-pointer"
        onPointerDown={e => { e.preventDefault(); tipp(); }}>
        <Spur2D stueck={stueck} idx={idx} transport={tr} uhr={raum.uhr} stimmen={[stimmeIdx]} vor={4} rueckRef={rueck} />
        {tippen && tr.laeuft && (
          <div className="absolute top-2 right-3 text-right text-white font-black pointer-events-none">
            <div className="text-2xl tabular-nums">{treffsicherheit(wertung, Math.max(1, wertung.perfekt + wertung.gut + wertung.verpasst))} %</div>
            {wertung.serie >= 4 && <div className="text-amber-300 text-sm">🔥 {wertung.serie}er-Serie</div>}
          </div>
        )}
        {!tr.laeuft && (
          <div className="absolute inset-0 grid place-items-center bg-black/40 backdrop-blur-[2px]">
            {ergebnis
              ? <div className="text-center text-white">
                  <div className="text-7xl font-black drop-shadow-[0_0_30px_rgba(250,204,21,0.8)]">{ergebnis.prozent} %</div>
                  <div className="text-lg mt-1">{ergebnis.prozent >= 90 ? "🏆 Taktgenau!" : ergebnis.prozent >= 70 ? "⭐ Richtig gut" : ergebnis.prozent >= 40 ? "👍 Weiter so" : "🐢 Probier's langsamer"}</div>
                  <div className="text-sm text-white/70 mt-1">✨ {ergebnis.w.perfekt} perfekt · ✅ {ergebnis.w.gut} gut · ⏭ {ergebnis.w.verpasst} verpasst · ❌ {ergebnis.w.daneben} daneben · 🔥 {ergebnis.w.besteSerie}</div>
                  <button className="btn-primary mt-4 text-lg px-6" onClick={e => { e.stopPropagation(); los(); }}>↻ Nochmal</button>
                </div>
              : <button className="btn-primary text-xl px-8 py-3" onClick={e => { e.stopPropagation(); los(); }}>▶ Los</button>}
          </div>
        )}
      </div>

      <aside className="flex flex-col gap-3">
        {bibliothek.length > 1 && (
          <label className="text-sm"><b>Stück</b>
            <select className="input mt-1" value={wahl} onChange={e => setWahl(e.target.value)}>
              {bibliothek.map(b => <option key={b.key} value={b.key}>{b.titel}</option>)}
            </select>
          </label>
        )}
        <div>
          <div className="text-sm font-bold mb-1">Deine Stimme</div>
          <div className="flex flex-col gap-1">
            {stueck.stimmen.map((s, i) => (
              <button key={s.id} onClick={() => { setStimmeId(s.id); raum.setzeTransport({ laeuft: false }); }}
                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm border ${i === stimmeIdx ? "border-line-active bg-surface-hover" : "border-transparent hover:bg-surface-hover"}`}>
                <span className="w-3 h-3 rounded-full" style={{ background: stimmFarbe(s, i) }} />
                <span className="flex-1 truncate">{ARTEN.find(a => a.id === s.art)?.icon} {s.name}</span>
                <span className="text-xs text-muted">{STUFEN_ICON[s.stufe]}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-sm font-bold mb-1">Tempo</div>
          <div className="flex gap-1">
            {[50, 75, 100, 120].map(p => (
              <button key={p} className={`chip ${tempoProz === p ? "chip-on" : ""}`} onClick={() => setTempoProz(p)}>{p === 50 ? "🐢 " : p === 120 ? "🐇 " : ""}{p} %</button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={tippen} onChange={e => setTippen(e.target.checked)} /> 🎯 Mittippen und bewerten</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={eigeneHoeren} onChange={e => setEigeneHoeren(e.target.checked)} /> meine Stimme vorspielen</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={andereHoeren} onChange={e => setAndereHoeren(e.target.checked)} /> die anderen Stimmen vorspielen</label>
        </div>
        {tippen && (
          <label className="text-sm">
            <span className="flex justify-between"><b>Eingabe-Verzögerung</b><span className="text-muted">{eingabeVersatz} ms</span></span>
            <input type="range" className="w-full accent-violet-500" min={0} max={200} step={10} value={eingabeVersatz} onChange={e => setEingabeVersatz(Number(e.target.value))} />
            <span className="text-[11px] text-muted">Zeigt es immer »spät«, obwohl du genau tippst? Dann höher stellen.</span>
          </label>
        )}
        <p className="text-xs text-muted">
          {tippen ? `Tippe auf die Spur oder drücke die Leertaste, wenn eine Note die Linie trifft. ${n ? `${n} Einsätze für »${stimme.name}«.` : ""}` : "Spiel einfach mit deinem Instrument mit."}
        </p>
      </aside>
    </div>
  );
}
