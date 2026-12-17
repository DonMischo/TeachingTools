"use client";
/**
 * EVAS: Eingabe, Verarbeitung, Ausgabe, Speicherung am echten PC erleben.
 *   Ausprobieren       tippen, speichern, ausschalten, Teile herausziehen
 *   Was ist kaputt?    sieben Fälle: aus dem Verhalten auf das Teil schließen
 *   Geräte im Alltag   Konsole, Automat, Uhr und Handy in E, V, A, S einteilen
 *   Mein Spiel         EVAS-Karte fürs eigene Scratch-Spiel, als Datei speichern und öffnen
 */
import { useEffect, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { useGemerkt, usePerson } from "@/hooks/useGemerkt";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { dateiname, speichereText } from "@/lib/dateiSpeichern";
import {
  ALLE_GRUPPEN, ALLTAGSGERAETE, FAELLE, GRUPPEN, LEERE_KARTE, MAX_TEXT, START, STATIONEN, bildDa, gleicheGruppen, karteAlsText, karteAusText,
  type Aktion, type Alltagsgeraet, type Gruppe, type SpielKarte, type Stand, type StationId,
} from "@/lib/pcbau/evas";
import { EvasSzene, useSzene, type Szene } from "./EvasSzene";

const TEILE = [
  { id: "probieren", label: "👀 Ausprobieren" },
  { id: "kaputt", label: "🔧 Was ist kaputt?" },
  { id: "geraete", label: "🎮 Geräte im Alltag" },
  { id: "spiel", label: "📝 Mein Spiel" },
] as const;

export default function Evas() {
  const [teil, setTeil] = useState<(typeof TEILE)[number]["id"]>("probieren");
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {TEILE.map(t => <button key={t.id} aria-pressed={teil === t.id} onClick={() => setTeil(t.id)} className={`chip ${teil === t.id ? "chip-on" : ""}`}>{t.label}</button>)}
      </div>
      {teil === "probieren" && <Ausprobieren />}
      {teil === "kaputt" && <Kaputt />}
      {teil === "geraete" && <Geraete />}
      {teil === "spiel" && <MeinSpiel />}
    </div>
  );
}

/** Echte Tastatur: Buchstaben und Ziffern, solange niemand in ein Feld schreibt. */
function useTastatur(onTaste: (z: string) => void) {
  const neueste = useRef(onTaste);
  useEffect(() => { neueste.current = onTaste; });
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const ziel = e.target instanceof Element ? e.target : null;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || ziel?.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      if (/^[a-zäöü0-9]$/i.test(e.key)) neueste.current(e.key.toUpperCase());
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
}

function Bedienung({ szene, mach, knopf }: { szene: Szene; mach: (a: Aktion) => void; knopf: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn btn-primary" onClick={knopf}>⏻ {szene.stand.lage === "aus" ? "Einschalten" : "Ausschalten"}</button>
      <button className="btn btn-secondary" onClick={() => mach({ art: "ton" })}>♪ Ton abspielen</button>
      <button className="btn btn-secondary" onClick={() => mach({ art: "speichern" })}>💾 Speichern</button>
      <button className="btn btn-secondary" onClick={() => mach({ art: "oeffnen" })}>📂 Öffnen</button>
      <span className="text-sm text-muted">⌨️ Tippe auf deiner echten Tastatur oder auf die gezeichneten Tasten.</span>
    </div>
  );
}

// ── Ausprobieren ─────────────────────────────────────────────────────────────

const AUFTRAEGE = [
  { id: "tippen", text: "Schalte ein und tippe ein Wort. Verfolge einen Buchstaben bis auf den Bildschirm." },
  { id: "vergessen", text: "Schalte aus, ohne zu speichern. Schalte wieder ein: Wo ist dein Wort?" },
  { id: "gemerkt", text: "Tippe und speichere. Schalte aus und ein, dann öffne die Datei." },
  { id: "unsichtbar", text: "Zieh den Monitor heraus und tippe weiter. Was steht jetzt im Arbeitsspeicher?" },
  { id: "ton", text: "Spiele einen Ton ab. Welchen Weg nimmt er?" },
] as const;

const LAGE_TEXT: Record<Stand["lage"], string> = {
  aus: "Der Computer ist aus. Der Arbeitsspeicher ist leer, auf der SSD bleibt alles liegen.",
  an: "Der Computer läuft. Er hat das Betriebssystem von der SSD geladen.",
  "kein-system": "Er läuft, findet aber kein Betriebssystem: Das liegt auf der SSD, und die fehlt.",
  piept: "Er piept nur: Ohne Arbeitsspeicher kann er nicht starten.",
  dunkel: "Die Lüfter drehen sich, aber niemand rechnet: Der Prozessor fehlt.",
};

function Ausprobieren() {
  const szene = useSzene(START);
  const { stand, pulse } = szene;
  const melden = useSimMelden();
  const [fertig, setFertig] = useState<string[]>([]);
  const [meldung, setMeldung] = useState("Schalte den Computer ein. Klickst du auf ein Teil, ziehst du es heraus.");
  const neuGestartet = useRef(false);

  const geschafft = (id: (typeof AUFTRAEGE)[number]["id"]) => {
    if (fertig.includes(id)) return;
    setFertig(f => [...f, id]);
    melden.geloest(`evas-${id}`, true, `EVAS: ${AUFTRAEGE.find(a => a.id === id)!.text} ✓`);
  };

  function mach(a: Aktion) {
    const vorher = stand.lage;
    const r = szene.mach(a);
    if (vorher !== "an") { setMeldung(vorher === "aus" ? "Der Computer ist aus. Da kommt kein Signal an." : LAGE_TEXT[vorher]); return; }
    if (r.halt) {
      const imRam = a.art === "taste" && r.weg.includes("ram");
      setMeldung(`Das Signal bleibt stecken: ${STATIONEN[r.halt].name} fehlt.${imRam ? " Im Arbeitsspeicher steht der Buchstabe trotzdem!" : ""}`);
      if (imRam && r.halt === "monitor") geschafft("unsichtbar");
      return;
    }
    if (a.art === "taste") {
      setMeldung(`Eingabe »${a.zeichen}« → der Prozessor erkennt die Taste → der Arbeitsspeicher merkt sie sich → die Grafikkarte rechnet das Bild → Ausgabe auf dem Monitor.`);
      if (r.stand.text.length >= 3) geschafft("tippen");
    }
    if (a.art === "ton") { setMeldung("Klick → Prozessor → Lautsprecher. Die Ausgabe ist diesmal kein Bild."); geschafft("ton"); }
    if (a.art === "speichern") {
      neuGestartet.current = false;
      setMeldung(r.stand.text ? `»${r.stand.text}« liegt jetzt als Datei auf der SSD.` : "Gespeichert, aber die Datei ist leer. Tippe erst etwas.");
    }
    if (a.art === "oeffnen") {
      setMeldung(r.stand.datei === null ? "Auf der SSD liegt noch keine Datei." : "Die SSD gibt die Datei zurück in den Arbeitsspeicher, dann erscheint sie auf dem Monitor.");
      if (r.stand.datei && neuGestartet.current) geschafft("gemerkt");
    }
  }

  function knopf() {
    const weg = stand.lage === "an" && stand.text !== "" && stand.text !== stand.datei;
    const s = szene.knopf();
    if (s.lage === "an") neuGestartet.current = true;
    if (weg) geschafft("vergessen");
    setMeldung(weg ? "Aus. Dein Wort stand nur im Arbeitsspeicher, und der vergisst ohne Strom alles." : LAGE_TEXT[s.lage]);
  }

  function station(id: StationId) {
    const war = stand.lage;
    const s = szene.stecke(id);
    const name = STATIONEN[id].name;
    const aus = war !== "aus" && s.lage === "aus" ? " Innen schraubt man nur ohne Strom, deshalb ist der Computer jetzt aus." : "";
    setMeldung(s.fehlt.includes(id) ? `${name}: herausgezogen.${aus} Was geht jetzt nicht mehr?` : `${name}: steckt wieder und ${STATIONEN[id].text}.${aus}`);
  }

  useTastatur(z => mach({ art: "taste", zeichen: z }));
  const aktiv = new Set(pulse.filter(p => !p.ende).map(p => STATIONEN[p.weg[p.i]].gruppe));

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] items-start">
      <div className="grid gap-3">
        <EvasSzene szene={szene} onTaste={z => mach({ art: "taste", zeichen: z })} onStation={station}
          stationText={id => `${STATIONEN[id].name} ${stand.fehlt.includes(id) ? "wieder einstecken" : "herausziehen"}`} />
        <div className="rounded-xl px-4 py-2 text-sm font-semibold border border-line bg-surface" role="status">👉 {meldung}</div>
        <Bedienung szene={szene} mach={mach} knopf={knopf} />
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {ALLE_GRUPPEN.map(g => (
            <div key={g} className="card p-3 transition-shadow" style={aktiv.has(g) ? { boxShadow: `0 0 0 3px ${GRUPPEN[g].farbe}` } : undefined}>
              <h3 className="font-black text-sm">{GRUPPEN[g].icon} {GRUPPEN[g].name}</h3>
              <p className="text-xs text-muted">{GRUPPEN[g].frage}</p>
              {g === "S" && (
                <dl className="mt-2 grid gap-1 text-xs">
                  <div><dt className="inline font-bold">RAM (nur mit Strom): </dt><dd className="inline font-mono" data-ram>{stand.text || "leer"}</dd></div>
                  <div><dt className="inline font-bold">SSD (dauerhaft): </dt><dd className="inline font-mono" data-ssd>{stand.datei || "leer"}</dd></div>
                </dl>
              )}
            </div>
          ))}
        </div>
      </div>
      <aside className="card p-4">
        <h3 className="font-black">🧪 Probier aus ({fertig.length}/{AUFTRAEGE.length})</h3>
        <ol className="mt-2 grid gap-2 text-sm">
          {AUFTRAEGE.map(a => <li key={a.id} className={`flex gap-2 ${fertig.includes(a.id) ? "text-muted" : ""}`}><span>{fertig.includes(a.id) ? "✅" : "⬜"}</span><span>{a.text}</span></li>)}
        </ol>
        <p className="text-xs text-muted mt-3">Der Arbeitsspeicher fasst hier nur {MAX_TEXT} Zeichen. Ein echter merkt sich Milliarden. Der Kühler ist durchsichtig gezeichnet, damit du den Prozessor darunter siehst.</p>
      </aside>
    </div>
  );
}

// ── Was ist kaputt? ──────────────────────────────────────────────────────────

function mische<T>(a: readonly T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
const mitDefekt = (id: StationId): Stand => ({ ...START, fehlt: [id] });

function Kaputt() {
  const [faelle, setFaelle] = useState(() => mische(FAELLE));
  const [i, setI] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [fehler, setFehler] = useState(0);
  const [geloest, setGeloest] = useState(false);
  const [meldung, setMeldung] = useState<{ text: string; ok: boolean } | null>(null);
  const szene = useSzene(mitDefekt(faelle[0].defekt));
  const melden = useSimMelden();
  const fall = faelle[i];

  function waehle(id: StationId) {
    if (!fall || geloest) return;
    const ok = id === fall.defekt;
    melden.geloest("evas-kaputt", ok, `Was ist kaputt? »${fall.klage}« → ${STATIONEN[id].name} ${ok ? "✓" : "✗"}`);
    if (!ok) {
      setFehler(f => f + 1);
      setMeldung({ text: `${STATIONEN[id].name}: in Ordnung. Probier aus, was noch geht: tippen, Ton, speichern.`, ok: false });
      return;
    }
    const p = punkte + (fehler === 0 ? 2 : 1);
    setPunkte(p);
    setGeloest(true);
    setMeldung({ text: `${fall.aufloesung} Repariert: ${STATIONEN[id].name} (${GRUPPEN[STATIONEN[id].gruppe].name}).`, ok: true });
    if (i + 1 === faelle.length) melden.gespielt("evas-kaputt", p, `Was ist kaputt? ${p} von ${2 * faelle.length} Punkten`);
  }
  function weiter(neu = false) {
    const liste = neu ? mische(FAELLE) : faelle;
    const n = neu ? 0 : i + 1;
    if (neu) { setFaelle(liste); setPunkte(0); }
    setI(n); setFehler(0); setGeloest(false); setMeldung(null);
    if (liste[n]) szene.zurueck(mitDefekt(liste[n].defekt));
  }
  const mach = (a: Aktion) => {
    if (!fall || geloest) return;
    const { lage } = szene.stand;
    szene.mach(a);
    setMeldung(lage === "aus" ? { text: "Der Computer ist aus. Schalte ihn zuerst ein.", ok: true } : null);
  };
  useTastatur(z => mach({ art: "taste", zeichen: z }));

  if (!fall) return (
    <div className="card p-5 grid gap-3 justify-items-start">
      <h3 className="text-lg font-black">🏁 Werkstatt leer: {punkte} von {2 * faelle.length} Punkten</h3>
      <p className="text-sm text-muted">Beim ersten Griff richtig gibt es 2 Punkte, sonst 1.</p>
      <button className="btn btn-primary" onClick={() => weiter(true)}>Noch einmal</button>
    </div>
  );
  const { lage } = szene.stand;
  const beobachtung = lage === "piept" ? "Es piept dreimal lang." : lage === "dunkel" ? "Die Lüfter drehen sich. Sonst passiert nichts."
    : lage !== "aus" && !bildDa(szene.stand) ? "Er läuft, aber der Bildschirm bleibt schwarz." : null;
  return (
    <div className="grid gap-3">
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <span className="text-3xl">🙋</span>
        <div className="flex-1 min-w-56"><div className="text-xs font-bold text-muted">Fall {i + 1} von {faelle.length}</div><div className="font-black">»{fall.klage}«</div></div>
        <div className="font-black">{punkte} P</div>
      </div>
      <p className="text-sm text-muted">Teste den Computer. Dann klicke auf das Teil, das kaputt ist.</p>
      <EvasSzene szene={szene} geheim onTaste={z => mach({ art: "taste", zeichen: z })} onStation={waehle} stationText={id => `${STATIONEN[id].name} ist kaputt`} />
      {beobachtung && !geloest && <div className="rounded-xl px-4 py-2 text-sm font-semibold border border-line bg-surface">🔎 {beobachtung}</div>}
      {meldung && (
        <div role="status" className={`rounded-xl px-4 py-2 text-sm font-semibold border ${geloest ? "border-ok/50 bg-ok/10" : meldung.ok ? "border-line bg-surface" : "border-bad/40 bg-bad/10 text-bad"}`}>
          {geloest ? "✅" : meldung.ok ? "👉" : "✋"} {meldung.text}
        </div>
      )}
      {geloest
        ? <button className="btn btn-primary justify-self-start" onClick={() => weiter()}>Weiter ▶</button>
        : <Bedienung szene={szene} mach={mach} knopf={() => { setMeldung(null); szene.knopf(); }} />}
    </div>
  );
}

// ── Geräte im Alltag ─────────────────────────────────────────────────────────

function Geraete() {
  const [id, setId] = useState(ALLTAGSGERAETE[0].id);
  const g = ALLTAGSGERAETE.find(x => x.id === id)!;
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">Computer stecken in vielen Dingen. Wozu dient jedes Teil? Manche Teile haben zwei Aufgaben.</p>
      <div className="flex flex-wrap gap-2">
        {ALLTAGSGERAETE.map(x => <button key={x.id} aria-pressed={x.id === id} className={`chip ${x.id === id ? "chip-on" : ""}`} onClick={() => setId(x.id)}>{x.icon} {x.name}</button>)}
      </div>
      <GeraetBlatt key={g.id} g={g} />
    </div>
  );
}

function GeraetBlatt({ g }: { g: Alltagsgeraet }) {
  const [wahl, setWahl] = useState<Gruppe[][]>(() => g.teile.map(() => []));
  const [geprueft, setGeprueft] = useState(false);
  const melden = useSimMelden();
  const richtig = g.teile.map((t, i) => gleicheGruppen(wahl[i], t.gruppen));
  const alle = richtig.every(Boolean);
  const schalte = (i: number, x: Gruppe) => {
    setGeprueft(false);
    setWahl(w => w.map((v, j) => (j !== i ? v : v.includes(x) ? v.filter(y => y !== x) : [...v, x])));
  };
  return (
    <div className="card p-4 grid gap-3">
      <h3 className="text-lg font-black">{g.icon} {g.name}</h3>
      <div className="grid gap-2">
        {g.teile.map((t, i) => (
          <div key={t.name} className={`rounded-xl border p-3 grid gap-2 sm:grid-cols-[minmax(10rem,1fr)_auto] items-center ${geprueft ? (richtig[i] ? "border-ok/60 bg-ok/10" : "border-bad/50 bg-bad/10") : "border-line"}`}>
            <span className="font-bold">{geprueft && (richtig[i] ? "✅ " : "✋ ")}{t.name}</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.name}>
              {ALLE_GRUPPEN.map(x => <button key={x} aria-pressed={wahl[i].includes(x)} onClick={() => schalte(i, x)} className={`chip ${wahl[i].includes(x) ? "chip-on" : ""}`}>{GRUPPEN[x].name}</button>)}
            </div>
            {geprueft && richtig[i] && <p className="text-sm text-muted sm:col-span-2">{t.warum}</p>}
          </div>
        ))}
      </div>
      <button className="btn btn-primary justify-self-start" disabled={wahl.some(w => !w.length)} onClick={() => {
        setGeprueft(true);
        melden.geloest(`evas-geraet-${g.id}`, alle, `EVAS ${g.name}: ${richtig.filter(Boolean).length} von ${g.teile.length} Teilen richtig`);
      }}>Prüfen</button>
      {geprueft && alle && <p className="rounded-xl border border-line bg-surface-hover px-4 py-2 text-sm"><b>🌐 Und das Netzwerk?</b> {g.netz}</p>}
    </div>
  );
}

// ── Mein Spiel ───────────────────────────────────────────────────────────────

const HILFE: Record<Gruppe, string> = {
  E: "Welche Tasten steuern die Figur? Zum Beispiel: Pfeil rechts = laufen",
  V: "Welche Regeln prüft das Spiel? Zum Beispiel: Wenn die Figur den Stern berührt, dann gibt es 1 Punkt",
  A: "Was sieht und hört man? Zum Beispiel: Figur, Hintergrund, Ton beim Sammeln",
  S: "Was muss sich das Spiel merken? Zum Beispiel: Punkte, Leben, Bestwert",
};

function MeinSpiel() {
  usePerson(useSimZugang()?.token);
  const [k, setK] = useGemerkt<SpielKarte>("hp_pcbau_evaskarte", LEERE_KARTE);
  const [meldung, setMeldung] = useState<string | null>(null);
  const datei = useRef<HTMLInputElement>(null);
  const melden = useSimMelden();
  const voll = ALLE_GRUPPEN.filter(g => k[g].trim()).length;

  async function speichern() {
    const r = await speichereText(dateiname(`EVAS ${k.titel}`, "EVAS-Karte"), karteAlsText(k));
    if (!r) return;
    setMeldung(r.wie === "gewaehlt" ? `»${r.name}« ist gespeichert.`
      : `»${r.name}« liegt im Ordner »Downloads«. Verschiebe die Datei in deinen eigenen Ordner oder auf den USB-Stick.`);
    melden.erkundet(`EVAS-Karte gespeichert (${voll} von 4 Feldern)`, "evaskarte");
  }
  async function oeffnen(f: File | undefined) {
    if (!f) return;
    const neu = f.size < 100_000 ? karteAusText(await f.text()) : null;
    if (neu) setK(neu);
    setMeldung(neu ? `»${f.name}« ist geöffnet.` : `»${f.name}« ist keine EVAS-Karte.`);
  }
  return (
    <div className="card p-4 grid gap-3">
      <p className="text-sm text-muted">Auch dein Scratch-Spiel arbeitet nach EVAS. Plane es hier. Die Karte speicherst du als Datei, denn du brauchst sie später wieder.</p>
      <label className="grid gap-1 max-w-md"><span className="label">Name des Spiels</span>
        <input className="input" maxLength={60} value={k.titel} onChange={e => setK({ ...k, titel: e.target.value })} /></label>
      <div className="grid gap-3 md:grid-cols-2">
        {ALLE_GRUPPEN.map(g => (
          <label key={g} className="grid gap-1 rounded-xl border border-line p-3" style={{ borderLeft: `6px solid ${GRUPPEN[g].farbe}` }}>
            <span className="font-black">{GRUPPEN[g].icon} {GRUPPEN[g].name}</span>
            <textarea className="input min-h-24" maxLength={600} placeholder={HILFE[g]} value={k[g]} onChange={e => setK({ ...k, [g]: e.target.value })} />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" disabled={!voll} onClick={speichern}>💾 Als Datei speichern</button>
        <button className="btn btn-secondary" onClick={() => datei.current?.click()}>📂 Datei öffnen</button>
        <input ref={datei} type="file" accept=".md,.txt,text/plain,text/markdown" className="hidden" aria-label="EVAS-Karte öffnen"
          onChange={e => { void oeffnen(e.target.files?.[0]); e.target.value = ""; }} />
        <span className="text-sm text-muted">{voll} von 4 Feldern</span>
      </div>
      {meldung && <p role="status" className="text-sm font-semibold">👉 {meldung}</p>}
    </div>
  );
}
