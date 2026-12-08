"use client";
/**
 * Ruhe-Safari: Lautstärke-Begleiter für den Beamer. Solange die Klasse unter
 * dem Ziel bleibt, zeigen sich nach und nach scheue Tiere; wird es zu laut,
 * trübt sich die Szene. Keine Punkte, keine Nadel, keine Ampel.
 *
 * Ablauf: lib/ruhesafari/logik.ts (rein, getestet). Bilder: stile/*.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { MenuePunkt } from "@/components/Menue";
import type { SitzungWahl } from "@/components/SitzungWahl";
import { api } from "@/lib/api";
import { laden, speichern } from "@/lib/ruhesafari/einstellungen";
import { eintragen, ladeErfolge, speichereErfolge } from "@/lib/ruhesafari/erfolge";
import { grenzeFuer, kalibriere, relativ } from "@/lib/ruhesafari/laut";
import {
  anteil, beenden, fortsetzen, pausieren, plane, restMs, schritt, starten, verlaengern, zusammenfassen,
  type Plan, type Zustand,
} from "@/lib/ruhesafari/logik";
import { SZENEN, szeneMit } from "@/lib/ruhesafari/szenen";
import type { Einstellungen } from "@/lib/ruhesafari/typen";
import { Abschluss } from "./Abschluss";
import { Einrichtung, type VerlaufEintrag } from "./Einrichtung";
import { EinstellungenPanel } from "./EinstellungenPanel";
import { Sammlung } from "./Sammlung";
import { STILE } from "./stile";
import { MIKRO_MELDUNG, useMikrofon } from "./useMikrofon";
import { MikrofonBlock, Pegelmesser } from "./Mikrofon";
import { Schublade } from "@/components/sitzung/Schublade";
import { Tiersammlung } from "./Tiersammlung";
import { gesehenAnzahl, ladeSammlung, sammlungSchluessel, speichereSammlung, zaehle, type SammlungStand } from "@/lib/ruhesafari/sammlung";

const TAKT_MS = 200;
const KALIBRIER_MS = 10_000;

function gong(lautstaerke: number) {
  try {
    const ctx = new AudioContext();
    [523.25, 784].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      const t = ctx.currentTime + i * 0.25;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.4 * lautstaerke, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 3.1);
    });
    setTimeout(() => ctx.close().catch(() => { /* zu */ }), 4000);
  } catch { /* ohne Ton */ }
}

const mmss = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function useReduzierteBewegung() {
  const [ruhig, setRuhig] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setRuhig(m.matches);
    const f = () => setRuhig(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return ruhig;
}

function Knopf({ onClick, titel, children }: { onClick: () => void; titel: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={titel} aria-label={titel}
      className="rounded-xl bg-black/45 hover:bg-black/65 text-white text-sm px-3 py-2 backdrop-blur-sm">
      {children}
    </button>
  );
}

export default function RuheSafari({ leiste, konto, wahl, teacherId, hintergrund = false }: {
  /** als Hintergrund des Tafelorganizers: Szene füllt die Fläche, kleine Steuerkarte statt Seite */
  hintergrund?: boolean;
  /** baut die ToolSessionBar; bekommt die Anzeige-Optionen fürs ☰ (Stil) */
  leiste?: (anzeige: ReactNode) => ReactNode;
  /** Speicher-Schlüssel der Einstellungen (je Konto) */
  konto: string;
  wahl?: SitzungWahl;
  teacherId?: number;
}) {
  const [cfg, setCfg] = useState<Einstellungen | null>(null);
  const [z, setZ] = useState<Zustand | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [offen, setOffen] = useState(false);
  const [pegel, setPegel] = useState<number | null>(null);
  const [kalib, setKalib] = useState<{ bis: number; werte: number[] } | null>(null);
  const [jetzt, setJetzt] = useState(() => Date.now());
  const [knoepfe, setKnoepfe] = useState(true);
  const [vollbild, setVollbild] = useState(false);
  const buehne = useRef<HTMLDivElement>(null);
  const ruhig = useReduzierteBewegung();
  const mikro = useMikrofon(cfg?.mikrofonId ?? null, {
    band: cfg?.rauschfilter.band ?? "sprache", browser: cfg?.rauschfilter.browser ?? false,
  });
  // ?probe: Prüfen ohne Mikrofon (fester leiser Pegel, Taste L = laut/leise)
  const [probe, setProbe] = useState<null | { laut: boolean }>(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("probe")) setProbe({ laut: false });
  }, []);
  const probeRef = useRef(probe);
  probeRef.current = probe;

  // Laden im Effekt, Speichern nur beim Ändern (StrictMode-Falle)
  useEffect(() => { setCfg(laden(konto)); }, [konto]);
  const aendern = useCallback((f: (e: Einstellungen) => Einstellungen) => {
    setCfg(alt => {
      if (!alt) return alt;
      const neu = f(alt);
      speichern(konto, neu);
      return neu;
    });
  }, [konto]);

  const szene = szeneMit(cfg?.szene ?? "savanne");
  const stil = STILE[cfg?.stil ?? "svg"];

  // Der Takt: messen, Automat weiterschalten, Kalibrierung sammeln
  const stand = useRef({ plan, szene, kalib, grundrauschen: true });
  stand.current = { plan, szene, kalib, grundrauschen: cfg?.rauschfilter.grundrauschen ?? true };
  useEffect(() => {
    if (mikro.status !== "an" && !probe) return;
    const id = setInterval(() => {
      const t = Date.now();
      const pr = probeRef.current;
      const gemessen = pr ? { roh: pr.laut ? 85 : 25, glatt: pr.laut ? 85 : 25, boden: 25 } : mikro.messen(t);
      // Grundrauschen abziehen: Stille steht dann bei PEGEL_BASIS
      const w = gemessen && stand.current.grundrauschen ? { ...gemessen, glatt: relativ(gemessen.glatt, gemessen.boden) } : gemessen;
      setJetzt(t);
      if (!w) return;
      setPegel(w.glatt);
      const { plan: p, szene: sz, kalib: k } = stand.current;
      if (k) {
        if (t >= k.bis) {
          const ruhe = kalibriere(k.werte);
          setKalib(null);
          if (ruhe != null) aendern(c => ({ ...c, kalibrierung: ruhe }));
        } else setKalib({ ...k, werte: [...k.werte, w.roh] });
      }
      if (p) setZ(alt => (alt ? schritt(alt, { jetzt: t, pegel: w.glatt }, p, sz, Math.random) : alt));
    }, TAKT_MS);
    return () => clearInterval(id);
  }, [mikro.status, mikro, aendern, probe]);

  // Abschluss einmal je Sitzung: Ton, Erfolge, Verlauf der Klasse
  const laufNr = useRef(0);
  const abgeschlossen = useRef(0);
  const zus = useMemo(() => (z?.lage === "fertig" ? zusammenfassen(z, szene) : null), [z, szene]);
  useEffect(() => {
    if (!zus || !cfg || abgeschlossen.current === laufNr.current) return;
    abgeschlossen.current = laufNr.current;
    if (cfg.endTon.an) gong(cfg.endTon.lautstaerke);
    if (cfg.tt.erfolge) speichereErfolge(eintragen(ladeErfolge(), zus, szene.id));
    const s = wahl?.sitzung;
    if (cfg.tt.verlauf && s) {
      const alt = (s.settings?.verlauf as VerlaufEintrag[] | undefined) ?? [];
      const eintrag: VerlaufEintrag = { d: new Date().toISOString().slice(0, 10), rm: zus.ruheMinuten, t: zus.tiere.length, s: zus.selten.length, ls: zus.laengsteSerieMinuten };
      api.toolSessions.einstellungen(s.code, { ...(s.settings ?? {}), verlauf: [...alt, eintrag].slice(-20) })
        .then(neu => wahl?.setze(neu)).catch(() => { /* Verlauf ist nur ein Extra */ });
    }
  }, [zus, cfg, szene.id, wahl]);

  const [buchOffen, setBuchOffen] = useState(false);
  const buchSchluessel = sammlungSchluessel(konto, wahl?.sitzung?.code);
  const [buch, setBuch] = useState<SammlungStand>({});
  // Sammlung in der Szene: zugeklappt ein Symbol, aufgeklappt die ganze Liste
  const [sammlungAuf, setSammlungAuf] = useState(false);
  useEffect(() => { setBuch(ladeSammlung(buchSchluessel)); }, [buchSchluessel]);
  // Sammlung in der Szene zählt alles, was je katalogisiert wurde (über alle Safaris)
  const katalog = useMemo(
    () => Object.fromEntries(szene.tiere.map(t => [t.id, gesehenAnzahl(buch, szene.id, t.id)])),
    [buch, szene],
  );
  const gezaehlt = useRef(0);
  const zaehler = z?.zaehler ?? 0;
  useEffect(() => {
    if (!z || zaehler <= gezaehlt.current) return;
    const neu = [...z.tiere, ...z.geflohen].filter(t => t.nr > gezaehlt.current).map(t => t.tierId);
    gezaehlt.current = zaehler;
    if (neu.length === 0) return;
    const stand = zaehle(ladeSammlung(buchSchluessel), szene.id, neu);
    speichereSammlung(buchSchluessel, stand);
    setBuch(stand);
    // z nur lesen, wenn der Zähler steigt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zaehler, buchSchluessel, szene.id]);

  // Filter geändert: Mikrofon mit der neuen Kette neu starten
  const filterSchluessel = cfg ? `${cfg.rauschfilter.band}|${cfg.rauschfilter.browser}` : "";
  const filterVorher = useRef(filterSchluessel);
  useEffect(() => {
    if (filterVorher.current === filterSchluessel) return;
    filterVorher.current = filterSchluessel;
    if (mikro.status === "an") mikro.starten();
    // nur auf die Filterwahl reagieren
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterSchluessel]);

  const laufend = !!z && z.lage !== "fertig";
  useEffect(() => {
    if (cfg && laufend) setPlan(plane(cfg));
  }, [cfg, laufend]);

  async function los() {
    if (!cfg) return;
    if (mikro.status !== "an" && !probe) await mikro.starten();
    const p = plane(cfg);
    laufNr.current += 1;
    gezaehlt.current = 0;
    setPlan(p);
    setZ(starten(p, Date.now(), Math.random, cfg.startInMin * 60_000));
    setOffen(false);
    setKnoepfe(true);
  }

  function zurueck() {
    setZ(null);
    setPlan(null);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => { /* egal */ });
  }

  const umschaltenVollbild = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => { /* egal */ });
    else buehne.current?.requestFullscreen().catch(() => { /* nicht erlaubt */ });
  }, []);
  useEffect(() => {
    const f = () => setVollbild(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  const pause = useCallback(() => setZ(a => (a ? (a.pausiert ? fortsetzen(a, Date.now()) : pausieren(a)) : a)), []);
  const zeit = useCallback((ms: number) => setZ(a => (a && plan ? verlaengern(a, plan, ms) : a)), [plan]);

  // Tasten während der Safari: Leertaste = Pause, +/− = Zeit, F = Vollbild
  const laeuft = !!z;
  useEffect(() => {
    if (!laeuft) return;
    const f = (e: KeyboardEvent) => {
      const ziel = e.target as HTMLElement | null;
      if (ziel && (ziel.tagName === "INPUT" || ziel.tagName === "TEXTAREA" || ziel.tagName === "SELECT" || ziel.isContentEditable)) return;
      if (ziel?.closest?.('[role="dialog"]')) return;
      if (e.key === " ") { e.preventDefault(); pause(); }
      else if (e.key === "+") zeit(60_000);
      else if (e.key === "-") zeit(-60_000);
      else if ((e.key === "f" || e.key === "F") && !hintergrund) umschaltenVollbild();
      else if ((e.key === "l" || e.key === "L") && probeRef.current) setProbe(p => (p ? { laut: !p.laut } : p));
      else return;
      setKnoepfe(true);
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [laeuft, pause, zeit, umschaltenVollbild, hintergrund]);

  // Beamer-Modus: Knöpfe nach 3 s ohne Maus ausblenden
  const letzteBewegung = useRef(Date.now());
  useEffect(() => {
    if (!laeuft || !cfg?.beamerModus) { setKnoepfe(true); return; }
    const id = setInterval(() => { if (Date.now() - letzteBewegung.current > 3000) setKnoepfe(false); }, 500);
    return () => clearInterval(id);
  }, [laeuft, cfg?.beamerModus]);
  const bewegt = () => { letzteBewegung.current = Date.now(); setKnoepfe(true); };

  if (!cfg) return null;

  const rest = z && plan ? restMs(z, plan) : null;
  const himmel = z && plan && cfg.zeitAnzeige === "himmel" && plan.phasen[z.phase]?.dauerMs != null ? anteil(z, plan) : null;
  const trueb = z ? z.lage === "zuLaut" || z.lage === "erholung" : false;
  const sitzung = wahl?.sitzung;
  const punkte = zus && cfg.tt.punkte.an && sitzung?.class_id && teacherId && zus.ruheMinuten >= cfg.tt.punkte.abMinuten
    ? { anzahl: cfg.tt.punkte.punkte, klasse: sitzung.scope_label ?? "die Klasse", classId: sitzung.class_id, teacherId }
    : null;
  const verlauf = (sitzung?.settings?.verlauf as VerlaufEintrag[] | undefined) ?? [];
  const stilMenue = Object.values(STILE).map(s => (
    <MenuePunkt key={s.id} onClick={() => aendern(c => ({ ...c, stil: s.id }))} title="Stil der Bilder, wird im Browser gemerkt">
      {cfg.stil === s.id ? "●" : "○"} Stil: {s.name}
    </MenuePunkt>
  ));

  const grenzeJetzt = z && plan
    ? plan.phasen[Math.min(z.phase, plan.phasen.length - 1)].grenze
    : grenzeFuer(cfg.phasenAn ? cfg.phasen[0]?.ziel ?? cfg.ziel : cfg.ziel, cfg);
  const kalibriertRest = kalib ? Math.max(0, Math.ceil((kalib.bis - jetzt) / 1000)) : null;
  const starteKalibrierung = () => setKalib({ bis: Date.now() + KALIBRIER_MS, werte: [] });
  const pegelJetzt = mikro.status === "an" || probe ? pegel : null;
  const schublade = offen && (
    <Schublade titel="⚙ Ruhe-Safari einstellen" onClose={() => setOffen(false)}>
      <section className="card p-4 flex flex-col gap-2">
        <h2 className="text-lg font-bold">🎙 Mikrofon und Lautstärke</h2>
        <MikrofonBlock cfg={cfg} aendern={aendern} mikro={mikro} pegel={pegelJetzt} grenze={grenzeJetzt}
          kalibriert={kalibriertRest} onKalibrieren={starteKalibrierung} />
      </section>
      <EinstellungenPanel cfg={cfg} aendern={aendern} onTon={() => gong(cfg.endTon.lautstaerke)} />
    </Schublade>
  );
  const tierbuch = buchOffen && (
    <Tiersammlung stand={buch} heute={z?.gesehen ?? {}} szeneStart={szene.id} stil={stil} klasse={wahl?.sitzung?.scope_label}
      onClose={() => setBuchOffen(false)}
      onZuruecksetzen={() => { speichereSammlung(buchSchluessel, {}); setBuch({}); }} />
  );
  const pegelInSzene = z && cfg.pegelAnzeige && z.lage !== "fertig" && (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 w-[min(40%,26rem)] rounded-full bg-black/35 p-1.5 backdrop-blur-sm pointer-events-none">
      <Pegelmesser pegel={pegelJetzt == null ? null : pegelJetzt + cfg.empfindlichkeit} grenze={grenzeJetzt} hell />
    </div>
  );

  const zeitAnzeigen = z && (
    <>
      {z.lage === "idle" && z.startUm != null && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="rounded-2xl bg-black/40 text-white text-2xl px-6 py-3 backdrop-blur-sm">Die Safari beginnt in {mmss(z.startUm - jetzt)}</p>
        </div>
      )}
      {z.pausiert && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 pointer-events-none">
          <p className="rounded-2xl bg-black/40 text-white text-3xl px-8 py-4 backdrop-blur-sm">Pause</p>
        </div>
      )}
      {cfg.zeitAnzeige === "bogen" && rest != null && plan && (
        <svg className="absolute bottom-4 right-4 w-14 h-14 opacity-70 -rotate-90 pointer-events-none" viewBox="0 0 40 40" aria-label="Fortschritt">
          <circle cx="20" cy="20" r="17" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2" />
          <circle cx="20" cy="20" r="17" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2" strokeLinecap="round"
            strokeDasharray={`${anteil(z, plan) * 106.8} 106.8`} />
        </svg>
      )}
      {pegelInSzene}
      {cfg.sammlung && (
        <div className="absolute bottom-3 left-3">
          <Sammlung szene={szene} gesehen={katalog} stil={stil} groesse={vollbild ? 56 : 40} zuletzt={z.tiere.at(-1)?.tierId}
            offen={sammlungAuf} onUmschalten={() => setSammlungAuf(a => !a)} onBuch={() => setBuchOffen(true)} />
        </div>
      )}
    </>
  );

  // Hintergrund des Tafelorganizers: Szene füllt die Fläche, eine kleine Karte steuert
  if (hintergrund) {
    const mikroFehler = !probe && mikro.status in MIKRO_MELDUNG ? MIKRO_MELDUNG[mikro.status as keyof typeof MIKRO_MELDUNG] : null;
    return (
      <div className="absolute inset-0 overflow-hidden" onMouseMove={bewegt}>
        <stil.Buehne szene={szene} tiere={z?.tiere ?? []} geflohen={z?.geflohen ?? []} trueb={trueb} nacht={cfg.nacht} himmel={himmel} ruhig={ruhig} aufloesung={cfg.pixelStufe} />
        {zeitAnzeigen}
        <div className={`card absolute bottom-3 right-20 z-40 p-2 flex flex-wrap items-center gap-2 text-sm shadow-xl max-w-[calc(100%-6rem)] transition-opacity duration-700 ${knoepfe || !z ? "opacity-100" : "opacity-0 hover:opacity-100"}`}
          aria-label="Ruhe-Safari steuern">
          <span className="font-semibold">🦒 Ruhe-Safari</span>
          {!z ? (
            <>
              <select className="input py-1 text-sm w-auto" aria-label="Szene" value={cfg.szene} onChange={e => aendern(c => ({ ...c, szene: e.target.value }))}>
                {SZENEN.map(s => <option key={s.id} value={s.id}>{s.icon} {s.name}</option>)}
              </select>
              <select className="input py-1 text-sm w-auto" aria-label="Dauer" value={cfg.phasenAn ? "phasen" : cfg.minuten ?? "ohne"}
                onChange={e => { const v = e.target.value; aendern(c => v === "phasen" ? { ...c, phasenAn: true } : { ...c, phasenAn: false, minuten: v === "ohne" ? null : Number(v) }); }}>
                {[5, 10, 15, 20, 30, 45].map(m => <option key={m} value={m}>{m} min</option>)}
                {cfg.minuten != null && ![5, 10, 15, 20, 30, 45].includes(cfg.minuten) && <option value={cfg.minuten}>{cfg.minuten} min</option>}
                <option value="ohne">ohne Zeitlimit</option>
                <option value="phasen">Phasen ({cfg.phasen.length})</option>
              </select>
              <button type="button" className="btn-primary text-sm py-1" onClick={los}>▶ Start</button>
              <button type="button" className="btn-secondary text-sm py-1" onClick={() => setBuchOffen(true)} title="Tiersammlung">📖</button>
              <button type="button" className="btn-secondary text-sm py-1" onClick={() => setOffen(true)} title="Mikrofon, Ziele, Kalibrierung, Phasen, Stil …">⚙</button>
            </>
          ) : (
            <>
              {plan && plan.phasen.length > 1 && <span className="text-muted">{plan.phasen[z.phase].name}</span>}
              {cfg.digitaleZeit && rest != null && <span className="tabular-nums">{mmss(rest)}</span>}
              {z.lage !== "fertig" && <>
                <button type="button" className="btn-secondary text-sm py-1" onClick={pause}>{z.pausiert ? "▶ Weiter" : "⏸ Pause"}</button>
                {rest != null && <button type="button" className="btn-secondary text-sm py-1" onClick={() => zeit(300_000)}>+5 min</button>}
                <button type="button" className="btn-secondary text-sm py-1" onClick={() => setZ(a => (a ? beenden(a) : a))}>■ Beenden</button>
              </>}
              {z.lage === "fertig" && <button type="button" className="btn-secondary text-sm py-1" onClick={zurueck}>Schließen</button>}
              <button type="button" className="btn-secondary text-sm py-1" onClick={() => setOffen(true)} title="Einstellungen">⚙</button>
            </>
          )}
          {mikroFehler && <p className="text-xs text-bad w-full" role="alert">{mikroFehler}</p>}
        </div>
        {zus && (
          <div className="z-30 absolute inset-0">
            <Abschluss zus={zus} szene={szene} stil={stil} punkte={punkte} onNochmal={los} onZurueck={zurueck} />
          </div>
        )}
        {schublade}{tierbuch}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="🦒 Ruhe-Safari" action={leiste?.(stilMenue)}>
        Bleibt die Klasse leise, zeigen sich nach und nach scheue Tiere. Wird es zu laut, zieht die Szene zu. Gemessen wird nur im Browser, nichts wird aufgenommen.
      </SimKopf>

      {!z ? (
        <>
          <Einrichtung cfg={cfg} aendern={aendern} stil={stil} mikro={mikro} pegel={pegelJetzt} grenze={grenzeJetzt}
            kalibriert={kalibriertRest} onKalibrieren={starteKalibrierung}
            wahl={wahl} verlauf={verlauf} onStart={los} onEinstellungen={() => setOffen(true)} onSammlung={() => setBuchOffen(true)} />
          {schublade}{tierbuch}
        </>
      ) : (
        <div ref={buehne} onMouseMove={bewegt} onClick={bewegt}
          className={`relative w-full overflow-hidden bg-black ${vollbild ? "h-screen" : "aspect-video rounded-2xl"} ${knoepfe ? "" : "cursor-none"}`}>
          <stil.Buehne szene={szene} tiere={z.tiere} geflohen={z.geflohen} trueb={trueb} nacht={cfg.nacht} himmel={himmel} ruhig={ruhig} aufloesung={cfg.pixelStufe} />
          {zeitAnzeigen}
          {cfg.digitaleZeit && rest != null && (
            <span className={`absolute top-4 right-4 text-white/80 text-lg tabular-nums drop-shadow transition-opacity ${knoepfe ? "opacity-0" : "opacity-100"}`}>{mmss(rest)}</span>
          )}
          <div className={`absolute top-0 inset-x-0 p-3 flex items-center gap-2 transition-opacity duration-700 ${knoepfe || z.lage === "fertig" ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
            {plan && plan.phasen.length > 1 && (
              <span className="rounded-xl bg-black/45 text-white text-sm px-3 py-2 backdrop-blur-sm">
                {plan.phasen[z.phase].name} · {z.phase + 1}/{plan.phasen.length}
              </span>
            )}
            <span className="flex-1" />
            {z.lage !== "fertig" && (
              <>
                <Knopf onClick={pause} titel={z.pausiert ? "Weiter (Leertaste)" : "Pause (Leertaste)"}>{z.pausiert ? "▶ Weiter" : "⏸ Pause"}</Knopf>
                {rest != null && <Knopf onClick={() => zeit(300_000)} titel="5 Minuten mehr">+5 min</Knopf>}
                {cfg.digitaleZeit && rest != null && <span className="rounded-xl bg-black/45 text-white text-sm px-3 py-2 tabular-nums">{mmss(rest)}</span>}
              </>
            )}
            <Knopf onClick={() => setOffen(true)} titel="Einstellungen">⚙</Knopf>
            <Knopf onClick={umschaltenVollbild} titel="Vollbild (F)">{vollbild ? "⤡" : "⛶"}</Knopf>
            {z.lage !== "fertig" && <Knopf onClick={() => setZ(a => (a ? beenden(a) : a))} titel="Safari beenden">■ Beenden</Knopf>}
          </div>

          {zus && (
            <Abschluss zus={zus} szene={szene} stil={stil} punkte={punkte} onNochmal={los} onZurueck={zurueck} />
          )}
          {schublade}{tierbuch}
        </div>
      )}
      {z && !probe && mikro.status !== "an" && mikro.status !== "fragt" && (
        <p className="text-sm text-bad" role="alert">Das Mikrofon ist aus – ohne Messung bleibt die Szene stehen. Zurück zur Auswahl und das Mikrofon einschalten.</p>
      )}
      {z && <button type="button" className="text-sm text-muted hover:text-fg self-start" onClick={zurueck}>← Zur Auswahl</button>}
    </div>
  );
}
