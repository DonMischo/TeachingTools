"use client";
/**
 * Spiel »Bildfunk«: Die Sonde Pixi funkt Bilder vom Mond Pixelon. Acht Missionen schalten nacheinander
 * Auflösung, Farbtiefe, Lauflänge und JPG frei. Jede Wahl wird echt gerechnet (lib/bilder/bildfunk.ts):
 * Größe in Byte, empfangenes Bild, was die Bodenstation erkennt. Sterne je nachdem, wie nah man an die
 * kleinste mögliche Datei kommt. Bestwerte im Browser, Summe der Sterne an die Sitzung.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  MISSIONEN, PACKEN, QUALITAETEN, SEITE, bestloesung, funkantwort, funken, sterne as sterneVon, szene,
  type Funkspruch, type Mission, type Wahl,
} from "@/lib/bilder/bildfunk";
import { FARBTIEFEN, speicherBytes } from "@/lib/bilder/raster";
import { useSimMelden } from "@/hooks/useSimStand";
import { RasterBild } from "./bildLaden";
import { personSchluessel } from "@/lib/person";
import { diplomPdf } from "./bilderPdf";

const SPEICHER = "hp_bildfunk_sterne";
const BYTE_JE_SEKUNDE = 400; // Pixis Funkgeschwindigkeit (für die Animation)
/** Größenleiste: rechts das Originalbild, links der kleinste mögliche Funkspruch, dazwischen Zehnerstufen. */
const ORIGINAL = speicherBytes(SEITE, SEITE, 24), KLEINSTE = speicherBytes(16, 16, 1);
const MARKEN: [number, string][] = [[100, "100 B"], [1000, "1 KB"], [10000, "10 KB"]];
const lage = (n: number) => Math.min(100, (100 * Math.log(Math.max(1, n / KLEINSTE))) / Math.log(ORIGINAL / KLEINSTE));

function ladeSterne(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(personSchluessel(SPEICHER)) ?? "{}"); } catch { return {}; }
}

export default function Bildfunk() {
  const [sterne, setSterne] = useState<Record<string, number>>({});
  useEffect(() => setSterne(ladeSterne()), []);
  const [offen, setOffen] = useState<Mission | null>(null);
  const summe = Object.values(sterne).reduce((a, b) => a + b, 0);
  const frei = (i: number) => i === 0 || (sterne[MISSIONEN[i - 1].id] ?? 0) > 0;

  if (offen) return <MissionAnsicht key={offen.id} m={offen} best={sterne[offen.id] ?? 0}
    zurueck={() => setOffen(null)}
    weiter={() => { const i = MISSIONEN.indexOf(offen); setOffen(i + 1 < MISSIONEN.length ? MISSIONEN[i + 1] : null); }}
    geschafft={(n) => {
      // sofort speichern, nicht erst im Updater: die Erfolge lesen den Speicher gleich danach
      const alt = ladeSterne(), neu = { ...alt, [offen.id]: Math.max(alt[offen.id] ?? 0, n) };
      try { localStorage.setItem(personSchluessel(SPEICHER), JSON.stringify(neu)); } catch { /* nur Komfort */ }
      setSterne(neu);
    }}
    gesamt={summe} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-5 flex flex-col sm:flex-row gap-4 items-start bg-gradient-to-br from-surface to-surface-hover">
        <div className="text-6xl" aria-hidden>🛰️</div>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-black">Bildfunk vom Mond Pixelon</h2>
          <p className="text-sm">Die Sonde <b>Pixi</b> ist auf dem Mond Pixelon gelandet. Ihre Antenne ist winzig: Jedes Byte kostet Funkzeit und Batterie.
            Du bist am Funkpult und entscheidest, <b>wie</b> jedes Foto zur Erde kommt — so klein wie möglich, aber so, dass die Bodenstation alles erkennt.</p>
          <p className="text-sm text-muted">⭐ geschafft · ⭐⭐ sparsam · ⭐⭐⭐ Profi-Funker (fast so klein wie möglich). Gesamt: <b>{summe} von {MISSIONEN.length * 3} ⭐</b></p>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {MISSIONEN.map((m, i) => (
          <button key={m.id} disabled={!frei(i)} onClick={() => setOffen(m)}
            className={`card p-4 flex flex-col gap-1 items-start text-left transition-transform ${frei(i) ? "hover:-translate-y-0.5 hover:border-accent" : "opacity-50"}`}>
            <span className="text-xs text-muted">Mission {i + 1}</span>
            <span className="text-3xl">{frei(i) ? m.icon : "🔒"}</span>
            <span className="font-bold">{m.titel}</span>
            <span className="text-lg tracking-wider" aria-label={`${sterne[m.id] ?? 0} Sterne`}>
              {"⭐".repeat(sterne[m.id] ?? 0)}<span className="opacity-25">{"⭐".repeat(3 - (sterne[m.id] ?? 0))}</span>
            </span>
            {m.neu && <span className="text-[11px] text-muted">neu: {m.neu.split(":")[0]}</span>}
          </button>
        ))}
      </div>
      {summe === MISSIONEN.length * 3 && <Diplom sterne={sterne} />}
    </div>
  );
}

function Diplom({ sterne }: { sterne: Record<string, number> }) {
  const [name, setName] = useState("");
  const [laedt, setLaedt] = useState(false);
  const summe = MISSIONEN.reduce((a, m) => a + (sterne[m.id] ?? 0), 0);
  const laden = async () => {
    setLaedt(true);
    try { await diplomPdf(name, MISSIONEN.map(m => ({ titel: m.titel, icon: m.icon, sterne: sterne[m.id] ?? 0 }))); } finally { setLaedt(false); }
  };
  return (
    <div className="card p-6 text-center flex flex-col items-center gap-2 border-accent">
      <div className="text-5xl">🏅</div>
      <div className="text-2xl font-black">Funk-Diplom: Profi-Funker·in von Pixelon</div>
      <p className="text-sm text-muted">Alle {summe} Sterne! Du weißt, wie Auflösung, Farbtiefe, Lauflänge und JPG zusammenspielen.</p>
      <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
        <input className="input w-56" value={name} onChange={e => setName(e.target.value)} placeholder="Dein Name fürs Diplom" aria-label="Name fürs Diplom" maxLength={40} />
        <button className="btn-primary" disabled={laedt} onClick={laden}>{laedt ? "…" : "📄 Diplom als PDF"}</button>
      </div>
    </div>
  );
}

// ── Eine Mission ─────────────────────────────────────────────────────────────

type Phase = "einstellen" | "funken" | "ergebnis";

function MissionAnsicht({ m, best, zurueck, weiter, geschafft, gesamt }: {
  m: Mission; best: number; zurueck: () => void; weiter: () => void; geschafft: (n: number) => void; gesamt: number;
}) {
  const melden = useSimMelden();
  const [wahl, setWahl] = useState<Wahl>({ aufloesung: m.frei.aufloesung.at(-1)!, bit: m.frei.bit.at(-1)!, packen: "ohne", qualitaet: 75 });
  const [phase, setPhase] = useState<Phase>("einstellen");
  const [fortschritt, setFortschritt] = useState(0);
  const [versuche, setVersuche] = useState(0);
  const [ergebnis, setErgebnis] = useState<{ f: Funkspruch; n: number; text: string[] } | null>(null);
  const f = useMemo(() => funken(m, wahl), [m, wahl]);
  const original = useMemo(() => szene(m), [m]);
  const optimum = useMemo(() => bestloesung(m), [m]);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const setze = (w: Partial<Wahl>) => { if (phase !== "funken") { setWahl(x => ({ ...x, ...w })); setPhase("einstellen"); } };

  const funk = () => {
    setPhase("funken"); setErgebnis(null);
    const dauer = Math.min(4500, Math.max(900, (f.bytes / BYTE_JE_SEKUNDE) * 1000)), t0 = performance.now();
    const schritt = (t: number) => {
      const p = Math.min(1, (t - t0) / dauer);
      setFortschritt(p);
      if (p < 1) { raf.current = requestAnimationFrame(schritt); return; }
      const n = sterneVon(m, wahl, f);
      setErgebnis({ f, n, text: funkantwort(m, wahl, f) });
      setPhase("ergebnis");
      setVersuche(v => v + 1);
      const beschreibung = `${wahl.aufloesung}², ${wahl.packen === "jpg" ? `JPG ${wahl.qualitaet}` : `${wahl.bit} Bit${wahl.packen === "lauf" ? ", Lauflänge" : ""}`}, ${f.bytes} Byte`;
      melden.erkundet(`Bildfunk »${m.titel}«: ${beschreibung} → ${n ? "⭐".repeat(n) : "nicht erkannt"}`, "funksprueche");
      if (n > best) {
        geschafft(n);
        melden.gespielt("bildfunk", gesamt - best + n, `Bildfunk: ${gesamt - best + n} Sterne gesamt`);
      }
    };
    raf.current = requestAnimationFrame(schritt);
  };

  const prozent = (n: number) => (100 * n) / ORIGINAL;
  const deProzent = (n: number) => prozent(n).toLocaleString("de-DE", { maximumFractionDigits: prozent(n) < 10 ? 1 : 0 });
  const bitstrom = useMemo(() => (f.werte ?? []).slice(0, 400).map(v => (v & 0xffff).toString(2).padStart(wahl.bit === 24 ? 8 : wahl.bit, "0")).join(""), [f, wahl.bit]);
  const z = 256 / SEITE;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-secondary" onClick={zurueck}>← Missionen</button>
        <h2 className="text-xl font-black">{m.icon} {m.titel}</h2>
        <span className="text-lg">{"⭐".repeat(best)}<span className="opacity-25">{"⭐".repeat(3 - best)}</span></span>
      </div>

      {m.neu && versuche === 0 && phase === "einstellen" && (
        <div className="rounded-xl border border-accent bg-accent/10 px-4 py-2 text-sm">✨ <b>Neu am Funkpult:</b> {m.neu}</div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[auto_1fr_auto] gap-4 items-start">
        {/* Pixis Kamera + Auftrag */}
        <div className="card p-4 flex flex-col gap-3 w-fit">
          <div className="text-xs uppercase tracking-widest text-muted">📷 Pixis Kamera ({SEITE} × {SEITE})</div>
          <div className="relative" style={{ width: 256, height: 256 }}>
            <RasterBild r={original} groesse={256} />
            {phase === "ergebnis" && ergebnis?.f.pruefungen.map(p => (
              <div key={p.merkmal.name} title={p.merkmal.name}
                className={`absolute border-2 ${p.ok ? "border-ok" : "border-bad"} pointer-events-none`}
                style={{ left: p.merkmal.x * z - 2, top: p.merkmal.y * z - 2, width: p.merkmal.w * z + 4, height: p.merkmal.h * z + 4 }} />
            ))}
          </div>
          <div className="flex gap-2 max-w-64">
            <span className="text-3xl" aria-hidden>👩‍🚀</span>
            <div className="rounded-xl rounded-tl-none bg-surface-hover px-3 py-2 text-sm">
              <b>Bodenstation:</b> {m.auftrag}<br /><span className="text-muted">Wir prüfen: {m.frage}</span>
            </div>
          </div>
        </div>

        {/* Funkpult */}
        <div className="card p-4 flex flex-col gap-3">
          <div className="text-xs uppercase tracking-widest text-muted">🎛️ Funkpult</div>
          <Zeile titel="📐 Auflösung">
            {[16, 32, 64, 128].map(a => (
              <button key={a} disabled={!m.frei.aufloesung.includes(a)} onClick={() => setze({ aufloesung: a })}
                className={`chip ${wahl.aufloesung === a ? "chip-on" : ""}`}>{a} × {a}</button>
            ))}
          </Zeile>
          <Zeile titel="🎨 Farbtiefe">
            {FARBTIEFEN.map(t => (
              <button key={t.bit} disabled={!m.frei.bit.includes(t.bit) || wahl.packen === "jpg"} onClick={() => setze({ bit: t.bit })}
                title={t.erklaerung} className={`chip ${wahl.bit === t.bit && wahl.packen !== "jpg" ? "chip-on" : ""}`}>
                {m.frei.bit.includes(t.bit) ? `${t.bit} Bit` : `🔒 ${t.bit} Bit`}
              </button>
            ))}
          </Zeile>
          <Zeile titel="📦 Packen">
            {PACKEN.map(p => (
              <button key={p.id} disabled={!m.frei.packen.includes(p.id)} onClick={() => setze({ packen: p.id })} title={p.kurz}
                className={`chip ${wahl.packen === p.id ? "chip-on" : ""}`}>{m.frei.packen.includes(p.id) ? p.icon : "🔒"} {p.name}</button>
            ))}
          </Zeile>
          {wahl.packen === "jpg" && (
            <Zeile titel="📸 JPG-Qualität">
              {QUALITAETEN.map(q => <button key={q} onClick={() => setze({ qualitaet: q })} className={`chip ${wahl.qualitaet === q ? "chip-on" : ""}`}>{q}</button>)}
            </Zeile>
          )}

          <div className="flex flex-col gap-1 mt-1">
            <div className="flex justify-between text-sm">
              <span>🔋 Funkgröße: <b className="font-mono">{f.bytes.toLocaleString("de-DE")} Byte</b>{wahl.packen !== "ohne" && <span className="text-muted"> (ungepackt {f.roh.toLocaleString("de-DE")})</span>}</span>
              <span className="text-muted">Budget {m.budget.toLocaleString("de-DE")} Byte</span>
            </div>
            <div className="h-4 rounded-full bg-surface-hover overflow-hidden relative" role="meter" aria-valuenow={f.bytes} aria-valuemin={KLEINSTE} aria-valuemax={ORIGINAL}
              aria-label="Funkgröße im Vergleich zum Originalbild" title="Ganz rechts = das Originalbild; von Strich zu Strich zehnmal so viele Byte">
              <div className={`h-full ${f.bytes <= m.budget ? "bg-ok" : "bg-bad"}`} style={{ width: `${Math.max(1.5, lage(f.bytes))}%` }} />
              {MARKEN.map(([n]) => <span key={n} className="absolute top-0 bottom-0 w-px bg-fg/25" style={{ left: `${lage(n)}%` }} aria-hidden />)}
              <div className="absolute -top-0.5 -bottom-0.5 w-1 rounded bg-fg" style={{ left: `calc(${lage(m.budget)}% - 2px)` }} title={`Budget ${m.budget} Byte`} aria-hidden />
            </div>
            <div className="relative h-4 text-[10px] text-muted font-mono">
              {MARKEN.map(([n, t]) => <span key={n} className="absolute -translate-x-1/2" style={{ left: `${lage(n)}%` }}>{t}</span>)}
              <span className="absolute right-0">Original</span>
            </div>
            <p className="text-xs text-muted">
              <b className="text-fg">{deProzent(f.bytes)} %</b> vom Originalbild ({SEITE} × {SEITE} Pixel, 24 Bit = {ORIGINAL.toLocaleString("de-DE")} Byte) · ▮ = Budget ({deProzent(m.budget)} %) · von Strich zu Strich zehnmal so viel
            </p>
            <p className="text-xs text-muted font-mono">
              {wahl.packen === "jpg" ? `JPG schätzt die Größe aus den übrigen Kachel-Anteilen.`
                : `${wahl.aufloesung} · ${wahl.aufloesung} Pixel × ${wahl.bit} Bit ÷ 8 = ${f.roh.toLocaleString("de-DE")} Byte${wahl.packen === "lauf" ? " → mit Lauflänge " + f.bytes.toLocaleString("de-DE") + " Byte" : ""}`}
              {" "}· Funkzeit ≈ {(f.bytes / BYTE_JE_SEKUNDE).toLocaleString("de-DE", { maximumFractionDigits: 1 })} s
            </p>
          </div>
          <button className="btn-primary text-lg py-3" onClick={funk} disabled={phase === "funken"}>
            {phase === "funken" ? "📡 Funke …" : "📡 Funken!"}
          </button>
          {phase === "funken" && (
            <div className="font-mono text-[11px] leading-tight break-all text-ok/80 h-12 overflow-hidden" aria-hidden>
              {bitstrom.slice(Math.floor(fortschritt * Math.max(0, bitstrom.length - 300)), Math.floor(fortschritt * Math.max(0, bitstrom.length - 300)) + 300) || "1011001110001011"}
            </div>
          )}
        </div>

        {/* Empfang */}
        <div className="card p-4 flex flex-col gap-3 w-fit">
          <div className="text-xs uppercase tracking-widest text-muted">🖥️ {phase === "einstellen" ? "Vorschau: so käme es an" : "Empfang auf der Erde"}</div>
          <div className="relative bg-black rounded-lg" style={{ width: 256, height: 256 }}>
            <div style={{ clipPath: phase === "funken" ? `inset(0 0 ${100 - fortschritt * 100}% 0)` : undefined, opacity: phase === "einstellen" ? 0.85 : 1 }}>
              <RasterBild r={f.klein} groesse={256} />
            </div>
            {phase === "funken" && <div className="absolute left-0 right-0 h-0.5 bg-ok shadow-[0_0_8px] shadow-ok" style={{ top: `${fortschritt * 100}%` }} />}
          </div>
          {phase === "einstellen" && <p className="text-xs text-muted max-w-64">Ob die Bodenstation alles erkennt, erfährst du erst nach dem Funken.</p>}
        </div>
      </div>

      {phase === "ergebnis" && ergebnis && (
        <div className={`card p-4 flex flex-col gap-3 ${ergebnis.n ? "border-ok" : "border-bad"}`}>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-3xl">{ergebnis.n ? "🎉" : "📻"}</span>
            <span className="text-xl font-black">{ergebnis.n ? "Empfangen und erkannt!" : ergebnis.f.erkannt ? "Erkannt — aber zu groß!" : "Die Bodenstation erkennt nicht alles."}</span>
            {ergebnis.n > 0 && <span className="text-2xl">{"⭐".repeat(ergebnis.n)}</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            {ergebnis.f.pruefungen.map(p => (
              <span key={p.merkmal.name} className={`text-sm rounded-lg border px-2 py-1 ${p.ok ? "border-ok bg-ok/10" : "border-bad bg-bad/10"}`}>
                {p.ok ? "✓" : "✗"} {p.merkmal.name}{!p.ok && (p.verwechselt ? ` (sieht aus wie »${p.verwechselt}«)` : ` (sieht aus wie ${p.erkannt})`)}
              </span>
            ))}
          </div>
          {ergebnis.text.map(t => <p key={t} className="text-sm">👩‍🚀 {t}</p>)}
          {ergebnis.n > 0 && optimum && (
            <p className="text-sm">
              {ergebnis.n === 3 ? `🏆 Profi-Funk! Kleiner geht es kaum — die beste Lösung braucht ${optimum.bytes.toLocaleString("de-DE")} Byte.`
                : `Geht es noch kleiner? Die beste Lösung braucht nur ${optimum.bytes.toLocaleString("de-DE")} Byte. Für ⭐⭐⭐ darfst du höchstens ${Math.floor(optimum.bytes * 1.1).toLocaleString("de-DE")} Byte funken.`}
            </p>
          )}
          {ergebnis.n > 0 && <p className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm">💡 <b>Merke:</b> {m.lehre}</p>}
          {versuche >= 4 && ergebnis.n < 3 && optimum && (
            <details className="text-sm"><summary className="cursor-pointer text-muted">Lösung verraten</summary>
              {optimum.wahl.aufloesung} × {optimum.wahl.aufloesung}, {optimum.wahl.packen === "jpg" ? `JPG mit Qualität ${optimum.wahl.qualitaet}` : `${optimum.wahl.bit} Bit, ${PACKEN.find(p => p.id === optimum.wahl.packen)!.name}`}
            </details>
          )}
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => setPhase("einstellen")}>Nochmal funken</button>
            {ergebnis.n > 0 && <button className="btn-primary" onClick={weiter}>{MISSIONEN.indexOf(m) + 1 < MISSIONEN.length ? "Nächste Mission →" : "Zur Übersicht"}</button>}
          </div>
        </div>
      )}
    </div>
  );
}

function Zeile({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm w-28 shrink-0">{titel}</span>
      {children}
    </div>
  );
}
