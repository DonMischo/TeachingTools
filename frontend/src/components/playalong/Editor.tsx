"use client";
/**
 * Play-Along: Arrangement-Editor. Ein Raster wie bei einem Drumcomputer —
 * Zeilen sind Stimmen, Spalten Schritte. Klick setzt das gewählte Zeichen,
 * Klick auf eine Note nimmt sie weg. Takte lassen sich markieren, kopieren
 * und bis zum Ende wiederholen; so ist ein Begleitmuster in Sekunden fertig.
 *
 * Kein JSON-Feld für Kolleg·innen: alles über Felder und Knöpfe; Export/
 * Import als Datei gibt es im Stücke-Reiter.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Art, Note, Stimme, Stueck } from "@/lib/playalong/typen";
import { ARTEN, STUFEN, TOENE, ZEICHEN, stimmFarbe, tonFarbe, tonName, zeichenAnzeige, schritteGesamt } from "@/lib/playalong/typen";
import { GROOVES, Taktgeber } from "@/lib/playalong/klang";
import { schlaegeSeit, wickle } from "@/lib/playalong/zeit";
import { usePlayalongRaum } from "./usePlayalongRaum";

const ZELLE = 26;
const AKKORDE = ["C", "G", "Am", "F", "D", "Em", "A", "E", "Dm", "Hm", "G7", "D7"];
const RASTER_NAMEN: Record<number, string> = { 1: "Viertel", 2: "Achtel", 3: "Triolen", 4: "Sechzehntel" };

const neueId = (s: Stueck) => {
  for (let i = s.stimmen.length + 1; ; i++) if (!s.stimmen.some(x => x.id === `s${i}`)) return `s${i}`;
};

function standardZeichen(art: Art, noten: Note[] = []): string {
  if (noten.length) return noten[0][1];
  if (art === "koerper" || art === "perkussion" || art === "becher") return ZEICHEN[art][0].id;
  if (art === "boomwhacker") return "C4";
  if (art === "akkord") return "C";
  return "Hey!";
}

export function Editor({ start, onSpeichern, onAbbrechen, geteiltStart = false, speichernText = "💾 Speichern" }: {
  start: Stueck;
  onSpeichern: (s: Stueck, geteilt: boolean) => Promise<void> | void;
  onAbbrechen: () => void;
  geteiltStart?: boolean;
  speichernText?: string;
}) {
  const [s, setS] = useState<Stueck>(() => JSON.parse(JSON.stringify(start)));
  const [geteilt, setGeteilt] = useState(geteiltStart);
  const [aktiv, setAktiv] = useState(0);
  const [palette, setPalette] = useState<Record<string, string>>({});
  const [laenge, setLaenge] = useState(1);
  const [markiert, setMarkiert] = useState<[number, number] | null>(null);
  const [ablage, setAblage] = useState<{ noten: Note[]; takte: number } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [geaendert, setGeaendert] = useState(false);
  const raum = usePlayalongRaum(null);
  const tg = useRef<Taktgeber | null>(null);
  const kopf = useRef<HTMLDivElement>(null);

  const sjt = s.zaehler * s.raster;
  const gesamt = schritteGesamt(s);
  const stimme: Stimme | undefined = s.stimmen[aktiv];
  const zeichen = stimme ? palette[stimme.id] ?? standardZeichen(stimme.art, stimme.noten) : "";

  function aendere(f: (alt: Stueck) => Stueck) {
    setS(alt => f(alt));
    setGeaendert(true);
  }
  const setzeStimme = (i: number, f: (st: Stimme) => Stimme) =>
    aendere(alt => ({ ...alt, stimmen: alt.stimmen.map((x, j) => (j === i ? f(x) : x)) }));

  // Vorhören
  useEffect(() => { tg.current?.setze(raum.transport.laeuft ? s : null, raum.transport); }, [s, raum.transport]);
  useEffect(() => () => tg.current?.zu(), []);
  function hoeren() {
    if (raum.transport.laeuft) { raum.setzeTransport({ laeuft: false }); return; }
    if (!tg.current) tg.current = new Taktgeber(raum.versatz);
    void tg.current.wecken();
    const sch: [number, number] | null = markiert ? [markiert[0] * s.zaehler, (markiert[1] + 1) * s.zaehler] : null;
    raum.setzeTransport({ laeuft: true, start: raum.uhr() + 200, tempo: s.tempo, ab: sch ? sch[0] : 0, schleife: sch, vor: 0 });
  }
  const tonVor = (art: Art, z: string) => {
    if (!tg.current) tg.current = new Taktgeber(raum.versatz);
    tg.current.vorhoeren(art, z, art === "akkord" ? 0.8 : 0.4);
  };

  // Abspielkopf
  const kopfRef = useRef({ tr: raum.transport, uhr: raum.uhr, s });
  kopfRef.current = { tr: raum.transport, uhr: raum.uhr, s };
  useEffect(() => {
    let raf = 0;
    const los = () => {
      raf = requestAnimationFrame(los);
      const { tr, uhr, s: st } = kopfRef.current;
      if (!kopf.current) return;
      if (!tr.laeuft) { kopf.current.style.opacity = "0"; return; }
      const u = schlaegeSeit(tr, uhr());
      kopf.current.style.opacity = u >= 0 ? "1" : "0";
      kopf.current.style.transform = `translateX(${wickle(tr, Math.max(0, u)) * st.raster * ZELLE}px)`;
    };
    raf = requestAnimationFrame(los);
    return () => cancelAnimationFrame(raf);
  }, []);

  function klick(i: number, schritt: number) {
    setAktiv(i);
    const st = s.stimmen[i];
    const z = palette[st.id] ?? standardZeichen(st.art, st.noten);
    const da = st.noten.find(n => schritt >= n[0] && schritt < n[0] + n[2]);
    if (da) {
      setzeStimme(i, x => ({ ...x, noten: x.noten.filter(n => n !== da) }));
      return;
    }
    const l = Math.min(laenge, gesamt - schritt);
    setzeStimme(i, x => ({
      ...x,
      // was vom neuen Ton überdeckt würde, fliegt raus
      noten: [...x.noten.filter(n => n[0] + n[2] <= schritt || n[0] >= schritt + l), [schritt, z, l] as Note].sort((a, b) => a[0] - b[0]),
    }));
    tonVor(st.art, z);
  }

  // Takt-Werkzeuge (auf die aktive Stimme)
  function kopieren() {
    if (!markiert || !stimme) return;
    const [a, b] = markiert;
    setAblage({ noten: stimme.noten.filter(n => n[0] >= a * sjt && n[0] < (b + 1) * sjt).map(n => [n[0] - a * sjt, n[1], n[2]]), takte: b - a + 1 });
  }
  function einfuegen(abTakt: number, bisEnde = false) {
    if (!ablage || !stimme) return;
    const bereiche: number[] = [];
    for (let t = abTakt; t < s.takte; t += ablage.takte) { bereiche.push(t); if (!bisEnde) break; }
    setzeStimme(aktiv, x => {
      let noten = x.noten;
      for (const t of bereiche) {
        const von = t * sjt, bis = Math.min(gesamt, (t + ablage.takte) * sjt);
        noten = noten.filter(n => n[0] < von || n[0] >= bis);
        noten = [...noten, ...ablage.noten.map(n => [n[0] + von, n[1], Math.min(n[2], gesamt - n[0] - von)] as Note).filter(n => n[0] < bis)];
      }
      return { ...x, noten: noten.sort((p, q) => p[0] - q[0]) };
    });
  }
  function wiederholen() {
    if (!markiert || !stimme) return;
    const [a, b] = markiert;
    const n = b - a + 1;
    const vorlage = stimme.noten.filter(x => x[0] >= a * sjt && x[0] < (b + 1) * sjt).map(x => [x[0] - a * sjt, x[1], x[2]] as Note);
    setzeStimme(aktiv, x => {
      let noten = x.noten.filter(y => y[0] < (b + 1) * sjt);
      for (let t = b + 1; t < s.takte; t += n) noten = [...noten, ...vorlage.map(v => [v[0] + t * sjt, v[1], Math.min(v[2], gesamt - v[0] - t * sjt)] as Note).filter(v => v[0] < gesamt)];
      return { ...x, noten: noten.sort((p, q) => p[0] - q[0]) };
    });
  }
  function leeren() {
    if (!stimme) return;
    const [a, b] = markiert ?? [0, s.takte - 1];
    setzeStimme(aktiv, x => ({ ...x, noten: x.noten.filter(n => n[0] < a * sjt || n[0] >= (b + 1) * sjt) }));
  }

  function setzeRaster(r: number) {
    aendere(alt => ({
      ...alt, raster: r,
      stimmen: alt.stimmen.map(x => {
        const gesehen = new Set<number>();
        const noten: Note[] = [];
        for (const n of x.noten) {
          const neu = Math.round(n[0] * r / alt.raster);
          if (gesehen.has(neu)) continue;
          gesehen.add(neu);
          noten.push([neu, n[1], Math.max(1, Math.round(n[2] * r / alt.raster))]);
        }
        return { ...x, noten };
      }),
    }));
  }
  function setzeTakte(t: number) {
    const takte = Math.max(1, Math.min(256, t || 1));
    aendere(alt => {
      const g = takte * alt.zaehler * alt.raster;
      return {
        ...alt, takte,
        teile: alt.teile.filter(x => x.ab < takte),
        stimmen: alt.stimmen.map(x => ({ ...x, noten: x.noten.filter(n => n[0] < g).map(n => [n[0], n[1], Math.min(n[2], g - n[0])] as Note) })),
      };
    });
  }

  // Tempo tippen
  const tipps = useRef<number[]>([]);
  function tempoTippen() {
    const t = performance.now();
    tipps.current = [...tipps.current.filter(x => t - x < 2500), t].slice(-8);
    if (tipps.current.length >= 3) {
      const d = (tipps.current[tipps.current.length - 1] - tipps.current[0]) / (tipps.current.length - 1);
      aendere(alt => ({ ...alt, tempo: Math.max(30, Math.min(260, Math.round(60000 / d))) }));
    }
  }

  async function speichern() {
    setFehler(null);
    if (!s.titel.trim()) { setFehler("Das Stück braucht einen Titel."); return; }
    if (!s.stimmen.length) { setFehler("Mindestens eine Stimme."); return; }
    setSpeichert(true);
    try {
      await onSpeichern(s, geteilt);
      setGeaendert(false);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Speichern ging nicht.");
    } finally {
      setSpeichert(false);
    }
  }

  const hintergrund = useMemo(() => {
    const beat = s.raster * ZELLE, takt = sjt * ZELLE;
    return [
      `repeating-linear-gradient(90deg, rgba(148,163,184,0.55) 0 2px, transparent 2px ${takt}px)`,
      `repeating-linear-gradient(90deg, rgba(148,163,184,0.28) 0 1px, transparent 1px ${beat}px)`,
      `repeating-linear-gradient(90deg, rgba(148,163,184,0.1) 0 1px, transparent 1px ${ZELLE}px)`,
    ].join(", ");
  }, [s.raster, sjt]);

  const laengen = [
    { n: 1, name: "1 Schritt" },
    ...(s.raster > 1 ? [{ n: s.raster, name: "1 Schlag" }] : []),
    { n: s.raster * 2, name: "2 Schläge" },
    { n: sjt, name: "1 Takt" },
  ].filter((x, i, a) => a.findIndex(y => y.n === x.n) === i);

  return (
    <div className="flex flex-col gap-4">
      {/* Kopf */}
      <div className="card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap gap-2 items-end">
          <label className="flex-1 min-w-[220px]"><span className="label">Titel</span>
            <input className="input text-lg font-bold" value={s.titel} onChange={e => aendere(a => ({ ...a, titel: e.target.value }))} />
          </label>
          <button className="btn-secondary" onClick={hoeren}>{raum.transport.laeuft ? "⏹ Stopp" : markiert ? `▶ Takt ${markiert[0] + 1}–${markiert[1] + 1} hören` : "▶ Vorhören"}</button>
          <button className="btn-primary" onClick={speichern} disabled={speichert}>{speichert ? "…" : speichernText}</button>
          <button className="btn-secondary" onClick={() => { if (!geaendert || confirm("Änderungen verwerfen?")) onAbbrechen(); }}>Abbrechen</button>
        </div>
        <label><span className="label">Beschreibung (für die Lehrkraft, optional)</span>
          <textarea className="input" rows={2} value={s.info ?? ""} onChange={e => aendere(a => ({ ...a, info: e.target.value }))} />
        </label>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
          <label><span className="label">Tempo (♩/min)</span>
            <div className="flex gap-1">
              <input type="number" className="input" min={30} max={260} value={s.tempo}
                onChange={e => aendere(a => ({ ...a, tempo: Math.max(30, Math.min(260, Number(e.target.value) || 30)) }))} />
              <button className="btn-secondary px-2" onClick={tempoTippen} title="Mehrmals im Takt klicken">👆</button>
            </div>
          </label>
          <label><span className="label">Takt</span>
            <select className="input" value={s.zaehler} onChange={e => aendere(a => ({ ...a, zaehler: Number(e.target.value) }))}>
              {[2, 3, 4, 5, 6, 7].map(z => <option key={z} value={z}>{z}/4</option>)}
            </select>
          </label>
          <label><span className="label">Raster</span>
            <select className="input" value={s.raster} onChange={e => setzeRaster(Number(e.target.value))}>
              {[1, 2, 3, 4].map(r => <option key={r} value={r}>{RASTER_NAMEN[r]}</option>)}
            </select>
          </label>
          <label><span className="label">Takte</span>
            <input type="number" className="input" min={1} max={256} value={s.takte} onChange={e => setzeTakte(Number(e.target.value))} />
          </label>
          <label><span className="label">Groove</span>
            <select className="input" value={s.groove ?? "aus"} onChange={e => aendere(a => ({ ...a, groove: e.target.value }))}>
              {GROOVES.map(g => <option key={g.id} value={g.id}>{g.icon} {g.name}</option>)}
            </select>
          </label>
          <label title="Spielt die Lehrkraft eine eigene Aufnahme ab: bei welcher Sekunde beginnt Takt 1?"><span className="label">Aufnahme: Takt 1 bei s</span>
            <input type="number" className="input" min={0} max={600} step={0.05} value={s.audio?.versatz ?? 0}
              onChange={e => aendere(a => ({ ...a, audio: { versatz: Math.max(0, Math.min(600, Number(e.target.value) || 0)) } }))} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <span className="label m-0">Teile</span>
          {s.teile.map((t, i) => (
            <span key={i} className="flex items-center gap-1 rounded-lg border border-line px-1.5 py-0.5 text-sm">
              <input className="bg-transparent w-28 outline-none font-semibold" value={t.name}
                onChange={e => aendere(a => ({ ...a, teile: a.teile.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) }))} />
              <span className="text-muted text-xs">ab Takt</span>
              <input type="number" className="bg-transparent w-12 outline-none" min={1} max={s.takte} value={t.ab + 1}
                onChange={e => aendere(a => ({ ...a, teile: a.teile.map((x, j) => (j === i ? { ...x, ab: Math.max(0, Math.min(a.takte - 1, Number(e.target.value) - 1)) } : x)).sort((p, q) => p.ab - q.ab) }))} />
              <button aria-label="Teil löschen" onClick={() => aendere(a => ({ ...a, teile: a.teile.filter((_, j) => j !== i) }))}>🗑</button>
            </span>
          ))}
          <button className="chip" onClick={() => aendere(a => ({ ...a, teile: [...a.teile, { name: `Teil ${String.fromCharCode(65 + a.teile.length)}`, ab: Math.min(a.takte - 1, markiert?.[0] ?? (a.teile.at(-1)?.ab ?? -4) + 4) }].sort((p, q) => p.ab - q.ab) }))}>+ Teil</button>
        </div>
        <label className="chip cursor-pointer w-fit">
          <input type="checkbox" className="mr-1" checked={geteilt} onChange={e => setGeteilt(e.target.checked)} /> Für Kolleg·innen sichtbar (sie können es kopieren)
        </label>
        {fehler && <p className="text-sm text-bad">{fehler}</p>}
      </div>

      {/* Raster */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <div className="relative" style={{ width: 180 + gesamt * ZELLE }}>
            {/* Taktnummern */}
            <div className="flex sticky top-0 z-10 bg-surface border-b border-line">
              <div className="w-[180px] shrink-0 sticky left-0 bg-surface z-20 px-2 py-1 text-[11px] text-muted">Takt anklicken = markieren, ⇧ = erweitern</div>
              {Array.from({ length: s.takte }, (_, t) => {
                const an = markiert && t >= markiert[0] && t <= markiert[1];
                const teil = s.teile.find(x => x.ab === t);
                return (
                  <button key={t} style={{ width: sjt * ZELLE }}
                    className={`shrink-0 text-left text-xs px-1 py-1 border-l border-line ${an ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}
                    onClick={e => setMarkiert(m => (e.shiftKey && m ? [Math.min(m[0], t), Math.max(m[1], t)] : m && m[0] === t && m[1] === t ? null : [t, t]))}>
                    <b>{t + 1}</b>{teil && <span className="ml-1 opacity-80">· {teil.name}</span>}
                  </button>
                );
              })}
            </div>
            {s.stimmen.map((st, i) => {
              const farbe = stimmFarbe(st, i);
              return (
                <div key={st.id} className={`flex border-b border-line ${i === aktiv ? "bg-surface-hover" : ""}`}>
                  <button className="w-[180px] shrink-0 sticky left-0 z-10 flex items-center gap-2 px-2 text-left bg-inherit border-r border-line"
                    style={{ background: "var(--color-surface)" }} onClick={() => setAktiv(i)}>
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ background: farbe }} />
                    <span className="truncate text-sm font-semibold">{st.name}</span>
                    {i === aktiv && <span className="ml-auto text-accent">✎</span>}
                  </button>
                  <div className="relative h-11 cursor-crosshair" style={{ width: gesamt * ZELLE, backgroundImage: hintergrund }}
                    onClick={e => {
                      const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                      klick(i, Math.max(0, Math.min(gesamt - 1, Math.floor((e.clientX - r.left) / ZELLE))));
                    }}>
                    {markiert && <div className="absolute inset-y-0 bg-accent/10 pointer-events-none" style={{ left: markiert[0] * sjt * ZELLE, width: (markiert[1] - markiert[0] + 1) * sjt * ZELLE }} />}
                    {st.noten.map(n => {
                      const a = zeichenAnzeige(st.art, n[1]);
                      return (
                        <div key={n[0]} className="absolute top-1 bottom-1 rounded-md grid place-items-center text-[13px] font-black text-white shadow pointer-events-none overflow-hidden"
                          style={{ left: n[0] * ZELLE + 1, width: n[2] * ZELLE - 2, background: `linear-gradient(180deg, ${a.farbe}, ${a.farbe}bb)`, boxShadow: `0 0 8px ${a.farbe}66` }}
                          title={a.name}>
                          {a.icon}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <div ref={kopf} className="absolute top-0 bottom-0 w-0.5 bg-accent shadow-[0_0_10px_var(--color-accent)] pointer-events-none opacity-0" style={{ left: 180 }} />
          </div>
        </div>
        <div className="p-2 flex flex-wrap gap-2 border-t border-line">
          <button className="chip" onClick={() => aendere(a => {
            const id = neueId(a);
            setAktiv(a.stimmen.length);
            return { ...a, stimmen: [...a.stimmen, { id, name: `Stimme ${a.stimmen.length + 1}`, art: "koerper", stufe: 1, noten: [] }] };
          })} disabled={s.stimmen.length >= 16}>+ Stimme</button>
          <span className="text-xs text-muted self-center">Klick ins Raster setzt das gewählte Zeichen, Klick auf eine Note nimmt sie weg.</span>
        </div>
      </div>

      {/* Aktive Stimme */}
      {stimme && (
        <div className="card p-4 grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="flex flex-col gap-2">
            <h3 className="font-black">Stimme bearbeiten</h3>
            <label><span className="label">Name</span>
              <input className="input" value={stimme.name} onChange={e => setzeStimme(aktiv, x => ({ ...x, name: e.target.value }))} />
            </label>
            <label><span className="label">Instrument</span>
              <select className="input" value={stimme.art} onChange={e => {
                const art = e.target.value as Art;
                if (stimme.noten.length && !confirm("Die Einsätze passen nicht zum neuen Instrument und werden gelöscht. Weiter?")) return;
                setzeStimme(aktiv, x => ({ ...x, art, noten: [] }));
              }}>
                {ARTEN.map(a => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
              </select>
            </label>
            <div className="flex gap-2">
              <label className="flex-1"><span className="label">Stufe</span>
                <select className="input" value={stimme.stufe} onChange={e => setzeStimme(aktiv, x => ({ ...x, stufe: Number(e.target.value) }))}>
                  {[1, 2, 3].map(n => <option key={n} value={n}>{STUFEN[n]}</option>)}
                </select>
              </label>
              <label><span className="label">Farbe</span>
                <input type="color" className="h-9 w-14 rounded border border-line bg-transparent" value={stimmFarbe(stimme, aktiv)}
                  onChange={e => setzeStimme(aktiv, x => ({ ...x, farbe: e.target.value }))} />
              </label>
            </div>
            <div className="flex gap-1 flex-wrap">
              <button className="chip" disabled={aktiv === 0} onClick={() => aendere(a => { const st = [...a.stimmen]; [st[aktiv - 1], st[aktiv]] = [st[aktiv], st[aktiv - 1]]; setAktiv(aktiv - 1); return { ...a, stimmen: st }; })}>↑</button>
              <button className="chip" disabled={aktiv === s.stimmen.length - 1} onClick={() => aendere(a => { const st = [...a.stimmen]; [st[aktiv + 1], st[aktiv]] = [st[aktiv], st[aktiv + 1]]; setAktiv(aktiv + 1); return { ...a, stimmen: st }; })}>↓</button>
              <button className="chip" onClick={() => aendere(a => ({ ...a, stimmen: [...a.stimmen, { ...stimme, id: neueId(a), name: `${stimme.name} (Kopie)` }] }))} disabled={s.stimmen.length >= 16}>⧉ Doppeln</button>
              <button className="chip text-bad" disabled={s.stimmen.length <= 1} onClick={() => { if (confirm(`Stimme »${stimme.name}« löschen?`)) { aendere(a => ({ ...a, stimmen: a.stimmen.filter((_, j) => j !== aktiv) })); setAktiv(0); } }}>🗑 Löschen</button>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <div className="label">Zeichen zum Setzen</div>
              <Palette art={stimme.art} wert={zeichen} onWahl={z => { setPalette(p => ({ ...p, [stimme.id]: z })); tonVor(stimme.art, z); }} />
            </div>
            <div className="flex flex-wrap gap-1 items-center">
              <span className="label m-0 mr-1">Länge</span>
              {laengen.map(l => <button key={l.n} className={`chip ${laenge === l.n ? "chip-on" : ""}`} onClick={() => setLaenge(l.n)}>{l.name}</button>)}
            </div>
            <div className="flex flex-wrap gap-1 items-center">
              <span className="label m-0 mr-1">Takte</span>
              <button className="chip" disabled={!markiert} onClick={kopieren}>📋 Kopieren</button>
              <button className="chip" disabled={!ablage || !markiert} onClick={() => markiert && einfuegen(markiert[0])}>📌 Einfügen{markiert ? ` ab Takt ${markiert[0] + 1}` : ""}</button>
              <button className="chip" disabled={!ablage || !markiert} onClick={() => markiert && einfuegen(markiert[0], true)}>📌 … bis zum Ende</button>
              <button className="chip" disabled={!markiert} onClick={wiederholen}>🔁 Markierte Takte bis zum Ende wiederholen</button>
              <button className="chip text-bad" onClick={leeren}>🧽 {markiert ? "Markierung" : "Stimme"} leeren</button>
              {ablage && <span className="text-xs text-muted">In der Ablage: {ablage.takte} Takt{ablage.takte > 1 ? "e" : ""}</span>}
            </div>
            <p className="text-xs text-muted">Tipp: einen Takt bauen, ihn oben markieren, »🔁 bis zum Ende wiederholen« — fertig ist die Begleitung. Für eine zweite, schwierigere Gruppe die Stimme doppeln und Noten ergänzen.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Palette({ art, wert, onWahl }: { art: Art; wert: string; onWahl: (z: string) => void }) {
  const [frei, setFrei] = useState("");
  if (art === "koerper" || art === "perkussion" || art === "becher") {
    return (
      <div className="flex flex-wrap gap-1.5">
        {ZEICHEN[art].map(z => (
          <button key={z.id} onClick={() => onWahl(z.id)} title={z.name}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold border-2 transition ${wert === z.id ? "scale-105" : "opacity-80 hover:opacity-100"}`}
            style={{ borderColor: wert === z.id ? z.farbe : "transparent", background: `${z.farbe}22` }}>
            <span className="text-lg">{z.icon}</span>{z.name}
          </button>
        ))}
      </div>
    );
  }
  if (art === "boomwhacker") {
    return (
      <div className="flex flex-wrap gap-1">
        {TOENE.map(t => (
          <button key={t} onClick={() => onWahl(t)} title={t}
            className={`w-11 h-14 rounded-lg font-black text-white text-sm shadow transition flex flex-col items-center justify-center ${wert === t ? "ring-4 ring-white scale-110" : "hover:scale-105"}`}
            style={{ background: `linear-gradient(180deg, ${tonFarbe(t)}, ${tonFarbe(t)}aa)` }}>
            {tonName(t)}<span className="text-[9px] opacity-80">{t.slice(-1)}</span>
          </button>
        ))}
      </div>
    );
  }
  if (art === "akkord") {
    return (
      <div className="flex flex-wrap gap-1 items-center">
        {AKKORDE.map(a => (
          <button key={a} onClick={() => onWahl(a)} className={`chip font-bold ${wert === a ? "chip-on" : ""}`}>{a}</button>
        ))}
        <input className="input w-24 py-1" placeholder="z. B. F#m" value={frei} maxLength={8}
          onChange={e => setFrei(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && frei.trim()) onWahl(frei.trim()); }} />
        <button className="chip" disabled={!frei.trim()} onClick={() => onWahl(frei.trim())}>übernehmen</button>
        <span className="text-xs text-muted">aktuell: <b>{wert}</b></span>
      </div>
    );
  }
  return (
    <div className="flex gap-1 items-center">
      <input className="input w-32 py-1" placeholder="Hey!, La, Bum" value={frei || wert} maxLength={8} onChange={e => { setFrei(e.target.value); if (e.target.value.trim()) onWahl(e.target.value.trim()); }} />
      <span className="text-xs text-muted">höchstens 8 Zeichen</span>
    </div>
  );
}
