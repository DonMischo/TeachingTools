"use client";
/** Spielfeld, Steuerung und Anzeigen. `Allein` und `Raum` liefern nur die Quelle der Nachrichten. */
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import { useStandMelden } from "@/hooks/useSimStand";
import { Allein as Rechner } from "@/lib/schlund/allein";
import { Feld, type Nachricht, type Phase, type Rang } from "@/lib/schlund/feld";
import { Klang, tonAn } from "@/lib/schlund/klang";
import type { Szene } from "@/lib/schlund/szene";

type Steuere = (x: number, y: number, jet: boolean) => void;
type Blick = "ich" | "arena" | "spitze";
type Stand = { phase: Phase; rest: number; masse: number; hoch: number; beute: number; rang: Rang[]; tot: string | null; ich: number | null; leute: number; platz: number };
const LEER: Stand = { phase: "frei", rest: 0, masse: 0, hoch: 0, beute: 0, rang: [], tot: null, ich: null, leute: 0, platz: 0 };
const zahl = (x: number) => Math.round(x).toLocaleString("de-DE");
const uhr = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Echte Schwarze Löcher zum Vergleich, in Sonnenmassen */
const ECHT: [number, string][] = [
  [225, "Mehr als das Loch aus GW231123, der schwersten bis 2025 gemessenen Verschmelzung (etwa 225)."], [142, "Mehr als GW190521: Dort entstand ein Loch mit etwa 142 Sonnenmassen."],
  [62, "Mehr als das Loch der ersten gemessenen Gravitationswelle von 2015. Es hat etwa 62 Sonnenmassen."], [33, "Mehr als Gaia BH3, das schwerste bekannte Loch aus einem einzelnen Stern in der Milchstraße (33)."], [21, "Mehr als Cygnus X-1, das erste entdeckte Schwarze Loch (21)."],
];
const vergleiche = (m: number) => ECHT.find(e => m >= e[0])?.[1] ?? "So schwer wie viele Löcher, die aus einem einzelnen Stern entstanden sind.";

function Arena({ feld, tick, steuere, blick, kinder, unten }: { feld: Feld; tick?: (dt: number) => void; steuere?: Steuere; blick: Blick; kinder: (s: Stand) => ReactNode; unten?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), schilder = useRef<HTMLDivElement>(null), szene = useRef<Szene | null>(null), klang = useRef<Klang | null>(null);
  const [stand, setStand] = useState<Stand>(LEER), [fehler, setFehler] = useState<string | null>(null), [ton, setTon] = useState(true), [stick, setStick] = useState<[number, number, number, number] | null>(null), [jet, setJet] = useState(false);
  const hand = useRef({ x: 0, y: 0, jet: false, maus: false, tasten: new Set<string>(), ab: null as [number, number] | null, finger: -1, ziel: null as [number, number] | null });
  const lauf = useRef({ tick, steuere, blick }); useEffect(() => { lauf.current = { tick, steuere, blick }; if (szene.current) szene.current.blick = blick; });

  useEffect(() => {
    let weg = false, bild = 0, vor = 0, anzeige = 0, letzteVoll: number | null = -1; const elemente = new Map<number, HTMLSpanElement>(), kasten = box.current!, fest = new URLSearchParams(location.search).has("takt"), k = klang.current = new Klang(); setTon(tonAn());
    const einmal = (dt: number) => {
      const s = szene.current!, l = lauf.current, h = hand.current; l.tick?.(dt);
      if (l.steuere) {
        let x = 0, y = 0; const t = h.tasten; if (t.has("l")) x--; if (t.has("r")) x++; if (t.has("o")) y++; if (t.has("u")) y--;
        if (x || y) { const d = Math.hypot(x, y); x /= d; y /= d; } else if (h.ab && h.ziel) { x = (h.ziel[0] - h.ab[0]) / 60; y = (h.ab[1] - h.ziel[1]) / 60; } else if (h.maus && h.ziel) { x = (h.ziel[0] - s.mitte[0]) / 90; y = (s.mitte[1] - h.ziel[1]) / 90; }
        const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } l.steuere(x, y, h.jet || t.has("jet"));
      }
      if (feld.ich !== letzteVoll) { letzteVoll = feld.ich; s.vonVorn(); }
      s.schritt(dt);
      const da = new Set<number>(); for (const q of s.schilder) { da.add(q.id); let e = elemente.get(q.id); if (!e) { e = document.createElement("span"); elemente.set(q.id, e); schilder.current?.append(e); } const zeichen = q.art === "gefahr" ? "⚠ " : ""; const text = q.art === "ich" ? zahl(q.m) : `${zeichen}${q.name} · ${zahl(q.m)}`; if (e.textContent !== text) e.textContent = text; const c = `sl-schild sl-${q.art}`; if (e.className !== c) e.className = c; e.style.transform = `translate(${q.x.toFixed(1)}px, ${(q.y + q.r * 1.5 + 6).toFixed(1)}px) translateX(-50%)`; }
      for (const [id, e] of elemente) if (!da.has(id)) { e.remove(); elemente.delete(id); }
      if ((anzeige += dt) > .2) { anzeige = 0; const lebt = [...feld.sichtbar].sort((a, b) => b.m - a.m); setStand({ phase: feld.phase, rest: feld.rest, masse: feld.masse, hoch: feld.hoch, beute: feld.beute, rang: feld.rang, tot: feld.frass === null ? null : feld.namen.get(feld.frass)?.[0] ?? "?", ich: feld.ich, leute: feld.leute, platz: lebt.findIndex(q => q.id === feld.ich) + 1 }); }
    };
    void import("@/lib/schlund/szene").then(({ Szene }) => {
      if (weg) return;
      try { szene.current = new Szene(kasten, feld, k, fest); } catch { setFehler("Dieses Gerät kann kein 3D (WebGL) anzeigen. Probiere einen anderen Browser."); return; }
      szene.current.blick = lauf.current.blick; szene.current.onVerloren = () => { cancelAnimationFrame(bild); setFehler("Die Grafik ist abgestürzt. Lade die Seite neu."); };
      if (fest) { (window as unknown as Record<string, unknown>).hpSchlund = { takt: (n: number, dt: number) => { for (let i = 0; i < n; i++) einmal(dt); }, szene: szene.current, feld }; return; }
      const los = (t: number) => { bild = requestAnimationFrame(los); const dt = vor ? (t - vor) / 1000 : .016; vor = t; einmal(dt); }; bild = requestAnimationFrame(los);
    }).catch(() => { if (!weg) setFehler("Das Spiel konnte nicht geladen werden. Lade die Seite neu."); });
    return () => { weg = true; cancelAnimationFrame(bild); szene.current?.weg(); szene.current = null; k.weg(); for (const e of elemente.values()) e.remove(); };
  }, [feld]);

  const spielt = !!steuere;
  useEffect(() => {
    if (!spielt) return; const h = hand.current;
    const welche = (e: KeyboardEvent) => ({ ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r", ArrowUp: "o", KeyW: "o", ArrowDown: "u", KeyS: "u", Space: "jet" } as Record<string, string>)[e.code];
    const ab = (e: KeyboardEvent) => { const w = welche(e), z = e.target as HTMLElement; if (!w || e.ctrlKey || e.metaKey || e.altKey || z.closest("input, textarea, select, [contenteditable]") || (w === "jet" && z.closest("button, a"))) return; e.preventDefault(); h.tasten.add(w); klang.current?.wecke(); };
    const auf = (e: KeyboardEvent) => { const w = welche(e); if (w) h.tasten.delete(w); }, leer = () => { h.tasten.clear(); h.jet = false; h.ab = null; setJet(false); setStick(null); };
    window.addEventListener("keydown", ab); window.addEventListener("keyup", auf); window.addEventListener("blur", leer); return () => { window.removeEventListener("keydown", ab); window.removeEventListener("keyup", auf); window.removeEventListener("blur", leer); leer(); };
  }, [spielt]);

  const ort = (e: PointerEvent): [number, number] => { const r = box.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const runter = (e: PointerEvent<HTMLDivElement>) => {
    klang.current?.wecke(); if (!spielt || (e.target as HTMLElement).closest("button")) return; const h = hand.current, p = ort(e);
    if (e.pointerType === "mouse") { h.maus = true; h.ziel = p; h.jet = true; } else if (h.finger < 0) { h.finger = e.pointerId; h.ab = p; h.ziel = p; h.maus = false; setStick([...p, 0, 0]); } e.currentTarget.setPointerCapture(e.pointerId);
  };
  const zieh = (e: PointerEvent) => { const h = hand.current; if (e.pointerType === "mouse") { h.maus = true; h.ziel = ort(e); } else if (e.pointerId === h.finger && h.ab) { h.ziel = ort(e); const dx = h.ziel[0] - h.ab[0], dy = h.ziel[1] - h.ab[1], d = Math.max(1, Math.hypot(dx, dy) / 50); setStick([...h.ab, dx / d, dy / d]); } };
  const hoch = (e: PointerEvent) => { const h = hand.current; if (e.pointerType === "mouse") h.jet = false; else if (e.pointerId === h.finger) { h.finger = -1; h.ab = null; setStick(null); } };
  const zuende = (an: boolean) => () => { hand.current.jet = an; setJet(an); };

  return (
    <div className="flex flex-col gap-3">
      <div ref={box} className={`sl-feld ${spielt ? "sl-spielt" : ""}`} tabIndex={0} role="application" aria-label="Arena mit Schwarzen Löchern und Sternen. Steuern mit Maus, Finger oder Pfeiltasten, Leertaste für den Jet." onPointerDown={runter} onPointerMove={zieh} onPointerUp={hoch} onPointerCancel={hoch} onContextMenu={e => e.preventDefault()}>
        <div ref={schilder} aria-hidden="true" />
        {fehler ? <p className="absolute inset-0 grid place-items-center p-6 text-center font-bold" role="alert">{fehler}</p> : kinder(stand)}
        {stick && <span className="sl-stick" style={{ left: stick[0], top: stick[1] }}><i style={{ transform: `translate(${stick[2]}px, ${stick[3]}px)` }} /></span>}
        {spielt && <button type="button" className="sl-jet" data-an={jet} onPointerDown={zuende(true)} onPointerUp={zuende(false)} onPointerCancel={zuende(false)} onPointerLeave={zuende(false)}>JET</button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {unten}
        <button type="button" className="btn-secondary ml-auto" aria-pressed={ton} onClick={() => { klang.current?.wecke(); klang.current?.schalte(!ton); setTon(!ton); }}>{ton ? "🔊 Ton an" : "🔇 Ton aus"}</button>
        <button type="button" className="btn-secondary" onClick={() => void box.current?.requestFullscreen?.()}>⛶ Vollbild</button>
      </div>
    </div>
  );
}

const Liste = ({ s, n }: { s: Stand; n: number }) => (
  <ol className="flex flex-col gap-0.5 text-sm tabular-nums">
    {s.rang.slice(0, n).map((r, i) => <li key={r[4]} className={`flex gap-3 ${r[4] === s.ich ? "sl-ich font-bold" : r[3] ? "sl-leise" : ""}`}><span className="w-5 text-right">{i + 1}</span><span className="truncate max-w-40">{r[0]}</span><span className="ml-auto pl-2">{zahl(r[1])}</span></li>)}
  </ol>
);
const Oben = ({ s, mitListe }: { s: Stand; mitListe: boolean }) => (
  <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-3 pointer-events-none">
    {s.ich !== null ? <div className="sl-glas px-4 py-2"><p className="text-3xl font-black tabular-nums sl-ich" data-testid="masse">{zahl(s.masse)}</p><p className="text-xs sl-leise">Sonnenmassen · Bestwert {zahl(s.hoch)}{s.beute > 0 && ` · ${s.beute} ${s.beute === 1 ? "Loch" : "Löcher"} verschluckt`}</p></div> : <span />}
    {s.phase === "runde" && <p className={`sl-glas px-4 py-2 text-2xl font-black tabular-nums ${s.rest <= 10 ? "sl-gefahr" : ""}`} role="timer">{uhr(s.rest)}</p>}
    {mitListe && s.rang.length > 0 ? <div className="sl-glas px-3 py-2 hidden sm:block"><p className="text-xs sl-leise pb-1">Größte Masse</p><Liste s={s} n={5} /></div> : <span />}
  </div>
);
const Tot = ({ s }: { s: Stand }) => s.tot && s.phase !== "ende" ? <div className="absolute inset-0 grid place-items-center pointer-events-none" role="status"><div className="sl-auf text-center"><p className="sl-titel text-4xl sm:text-6xl">VERSCHLUCKT</p><p className="pt-3 text-lg font-bold">von {s.tot}. Gleich geht es weiter.</p></div></div> : null;
const Ende = ({ s, children }: { s: Stand; children?: ReactNode }) => {
  const platz = s.rang.findIndex(r => r[4] === s.ich) + 1;
  return (
    <div className="absolute inset-0 grid place-items-center p-3 overflow-y-auto"><div className="sl-glas sl-dicht sl-auf p-6 w-full max-w-md flex flex-col gap-4">
      <p className="sl-titel text-3xl text-center">{platz === 1 ? "GEWONNEN" : "RUNDE VORBEI"}</p>
      {s.ich !== null && <p className="text-center"><b className="sl-ich text-xl">{zahl(s.hoch)} Sonnenmassen</b>{platz > 0 && `, Platz ${platz}`}<br /><span className="sl-leise text-sm">{vergleiche(s.hoch)}</span></p>}
      <Liste s={s} n={10} />{children}
    </div></div>
  );
};

export function Allein() {
  const [feld] = useState(() => new Feld()), rechner = useRef<Rechner | null>(null), [mit, setMit] = useState(false);
  const { melden } = useStandMelden("schlund", "In der Arena"), gemeldet = useRef(true);
  useEffect(() => { rechner.current = new Rechner(feld); }, [feld]);
  const los = () => { rechner.current?.neu(true, 180); gemeldet.current = false; setMit(true); };
  const tick = useCallback((dt: number) => { rechner.current?.rechne(dt); if (feld.phase === "ende" && !gemeldet.current) { gemeldet.current = true; const h = Math.round(feld.hoch); melden.gespielt("masse", h, `Allein gespielt: ${h} Sonnenmassen`); } }, [feld, melden]);
  const steuere = useCallback<Steuere>((x, y, j) => rechner.current?.steuere(x, y, j), []);
  return (
    <Arena feld={feld} tick={tick} steuere={mit ? steuere : undefined} blick={mit ? "ich" : "arena"} unten={<p className="text-sm text-muted">Mit der Klasse: Die Lehrkraft startet oben rechts eine Sitzung (»📱 Zum Mitmachen«).</p>} kinder={s => !mit ? (
      <div className="sl-schleier absolute inset-0 flex flex-col items-center justify-center gap-6 p-4 text-center">
        <p className="sl-titel text-5xl sm:text-8xl">SCHLUND</p><p className="text-lg font-bold max-w-md">Friss Sterne. Werde schwer. Lass dich nicht fressen.</p>
        <button type="button" className="sl-knopf text-xl" data-voll="true" onClick={los}>▶ Allein spielen, 3 Minuten</button>
        <p className="sl-glas px-4 py-2 text-sm max-w-lg"><b>Maus</b> oder <b>Pfeiltasten</b> steuern, <b>Mausknopf</b> oder <b>Leertaste</b> zündet den Jet. Am Handy ziehst du mit dem Finger. <span className="sl-beute">Blau</span> kannst du fressen, <span className="sl-gefahr">Rot</span> frisst dich.</p>
      </div>) : <><Oben s={s} mitListe={s.phase !== "ende"} /><Tot s={s} />{s.phase === "ende" && <Ende s={s}><button type="button" className="sl-knopf" data-voll="true" onClick={los}>Noch einmal</button></Ende>}</>} />
  );
}

const ABGELEHNT: Record<number, string> = { 4004: "Diese Sitzung gibt es nicht. Prüfe den Code.", 4001: "Dein Zugang ist abgelaufen. Tritt noch einmal mit dem Code bei.", 4003: "Diese Sitzung ist schon beendet." };

export function Raum({ zugang }: { zugang: { code: string; token?: string | null } }) {
  const [feld] = useState(() => new Feld()), [abgelehnt, setAbgelehnt] = useState<string | null>(null), [leitet, setLeitet] = useState<boolean | null>(null), [folge, setFolge] = useState(false), [dauer, setDauer] = useState(180), [phase, setPhase] = useState<Phase>("frei");
  const { melden } = useStandMelden("schlund", "In der Arena"), lief = useRef(false);
  const { send, connected } = useLiveSocket(`/api/schlund/${encodeURIComponent(zugang.code)}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}`, (n: Nachricht) => {
    if (n?.typ !== "l") return; if (n.voll) setLeitet(n.ich === null); feld.nimm(n); setPhase(n.ph);
    if (n.ph === "runde") lief.current = true;
    else if (n.ph === "ende" && lief.current) { lief.current = false; if (feld.ich !== null) { const h = Math.round(Math.max(feld.hoch, n.rang?.find(r => r[4] === feld.ich)?.[1] ?? 0)); melden.gespielt("masse", h, `Runde zu Ende: ${h} Sonnenmassen`); } }
  }, { onOpen: () => setAbgelehnt(null), onRejected: c => setAbgelehnt(ABGELEHNT[c] ?? "Der Raum hat dich nicht hereingelassen.") });
  const alt = useRef({ x: 0, y: 0, j: false, t: 0 });
  const steuere = useCallback<Steuere>((x, y, j) => { const a = alt.current, t = performance.now(), neu = j !== a.j || Math.hypot(x - a.x, y - a.y) > .03; if (t - a.t < 66 || (!neu && t - a.t < 500)) return; if (send({ typ: "z", x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, j })) alt.current = { x, y, j, t }; }, [send]);
  if (abgelehnt) return <p className="card p-5 font-bold text-bad" role="alert">{abgelehnt}</p>;
  const wahl = <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Dauer der Runde">{[120, 180, 300].map(d => <button key={d} type="button" className="sl-knopf" aria-pressed={dauer === d} onClick={() => setDauer(d)}>{d / 60} min</button>)}<button type="button" className="sl-knopf" data-voll="true" onClick={() => send({ typ: "start", dauer })}>▶ Runde starten</button></div>;
  return (
    <>
      {!connected && <p className="text-sm font-bold text-warn" role="status">{leitet === null ? "Verbinde mit der Arena …" : "Die Verbindung ist weg. Ich versuche es noch einmal …"}</p>}
      <Arena feld={feld} steuere={leitet === false ? steuere : undefined} blick={leitet === false ? "ich" : folge ? "spitze" : "arena"}
        unten={leitet ? <><button type="button" className="btn-secondary" aria-pressed={folge} onClick={() => setFolge(!folge)}>{folge ? "🗺 Ganze Arena zeigen" : "🎥 Spitze verfolgen"}</button>{phase === "runde" && <button type="button" className="btn-secondary" onClick={() => send({ typ: "stopp" })}>⏹ Runde beenden</button>}</> : <p className="text-sm text-muted">Rot ist gefährlich, Blau kannst du fressen. Jet: Mausknopf, Leertaste oder Knopf am Handy.</p>}
        kinder={s => <><Oben s={s} mitListe={s.phase !== "ende"} /><Tot s={s} />
          {leitet && s.phase === "frei" && <div className="absolute inset-x-0 bottom-4 grid place-items-center p-2"><div className="sl-glas p-4 flex flex-col gap-3 text-center"><p className="font-bold">{s.leute === 0 ? "Noch ist niemand da. Zeigt den Code." : s.leute === 1 ? "Eine Person übt schon in der Arena." : `${s.leute} Leute üben schon in der Arena.`}</p>{wahl}</div></div>}
          {leitet === false && s.phase === "frei" && <p className="absolute bottom-4 left-1/2 -translate-x-1/2 sl-glas px-4 py-2 text-sm font-bold pointer-events-none">Zum Üben. Die Lehrkraft startet die Runde.</p>}
          {s.phase === "ende" && <Ende s={s}>{leitet ? <>{wahl}<button type="button" className="sl-knopf" onClick={() => send({ typ: "frei" })}>Zurück zum Üben</button></> : <p className="text-center text-sm sl-leise">Die Lehrkraft startet die nächste Runde.</p>}</Ende>}</>} />
    </>
  );
}
