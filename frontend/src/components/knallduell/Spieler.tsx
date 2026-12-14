"use client";
/**
 * Knall-Duell auf dem Gerät der Lernenden: Lobby, das eigene Duell mit
 * Anzeige (Herzen, Power-ups, Zeit), die Frage über dem Feld und das
 * Ergebnis. Steuerung mit Pfeiltasten/WASD + Leertaste (halten: mehrere
 * Knaller), Antworten mit 1–4,
 * auf Touch-Geräten mit Steuerkreuz und Knaller-Knopf.
 *
 * `DuellAnsicht` nimmt einen fertigen Raum (auch die Lehrkraft spielt damit
 * gegen den Bot), `KnallduellSpieler` baut die Verbindung selbst und meldet
 * den Stand an das Dashboard.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { MathText } from "@/components/MathText";
import { useMeinStand } from "@/hooks/useMeinStand";
import { useBegleiterin } from "@/contexts/BegleiterinContext";
import { POWERUPS, type DuellStand, type FigurStand, type Richtung } from "@/lib/knallduell/typen";
import { standAus } from "@/lib/knallduell/sitzung";
import { FIGUR_FARBEN, uhrSteht } from "@/lib/knallduell/zeichnen";
import { Spielfeld } from "./Spielfeld";
import { useDuellRaum, type DuellRaum, type DuellZugang } from "./useDuellRaum";
import { useSteuerung } from "./useSteuerung";

const ANTWORT_FARBEN = ["bg-antwort-1", "bg-antwort-2", "bg-antwort-3", "bg-antwort-4"];

export function KnallduellSpieler({ zugang }: { zugang: DuellZugang }) {
  const raum = useDuellRaum(zugang);
  const gegner = raum.duell?.figuren.find(f => f.key !== raum.du);
  const aktuell = raum.duell && raum.duell.phase !== "ende" ? `Duell gegen ${gegner?.name ?? "?"}` : "wartet auf ein Duell";
  useMeinStand({ code: zugang.code, token: zugang.token ?? null }, raum.stats ? (standAus(raum.stats, raum.log) as unknown as Record<string, unknown>) : null, aktuell);

  if (raum.abgewiesen) {
    return (
      <div className="card p-6 text-center">
        <div className="text-4xl mb-2">🚪</div>
        <p className="font-bold">{raum.abgewiesen === 4003 ? "Diese Sitzung ist geschlossen." : "Keine Verbindung zum Duell möglich."}</p>
        <p className="text-sm text-muted">Frag deine Lehrkraft nach dem aktuellen Code.</p>
      </div>
    );
  }
  return <DuellAnsicht raum={raum} />;
}

export function DuellAnsicht({ raum }: { raum: DuellRaum }) {
  if (!raum.verbunden && !raum.duell) {
    return <p className="card p-6 text-center text-muted">⏳ Verbinde mit dem Duell …</p>;
  }
  if (!raum.duell) return <LobbyAnsicht raum={raum} />;
  return <Duell raum={raum} stand={raum.duell} />;
}

function LobbyAnsicht({ raum }: { raum: DuellRaum }) {
  const l = raum.lobby;
  const s = raum.stats;
  return (
    <div className="card p-6 flex flex-col items-center gap-4 text-center">
      <div className="text-6xl animate-pulse" aria-hidden>{l?.laeuft ? "🔎" : "⏳"}</div>
      {l?.laeuft ? (
        <>
          <h2 className="text-2xl font-black">Suche Gegner·in …</h2>
          <p className="text-muted">
            {l.wartende > 1 ? `${l.wartende} warten gerade.` : "Gleich geht's los."}
            {l.bot ? " Bist du übrig, spielst du nach ein paar Sekunden gegen 🤖 Robo." : ""}
          </p>
        </>
      ) : (
        <>
          <h2 className="text-2xl font-black">Warte auf den Start</h2>
          <p className="text-muted">Deine Lehrkraft startet die Duelle. {l?.fragensatz ? `Fragen: »${l.fragensatz.titel}«.` : ""}</p>
        </>
      )}
      <Anleitung />
      {s && s.duelle + s.richtig > 0 && (
        <div className="flex flex-wrap justify-center gap-2 text-sm">
          <span className="chip">🏆 {s.siege} von {s.duelle}</span>
          <span className="chip">✅ {s.richtig} richtig</span>
          <span className="chip">⚡ {s.schneller}× schneller</span>
          <span className="chip">💥 {s.treffer} Treffer</span>
        </div>
      )}
    </div>
  );
}

function Anleitung() {
  return (
    <div className="grid sm:grid-cols-3 gap-3 text-sm text-left max-w-2xl w-full">
      <div className="rounded-xl border border-line p-3"><b>🕹 Laufen</b><br />Pfeiltasten oder WASD, auf dem Handy das Steuerkreuz.</div>
      <div className="rounded-xl border border-line p-3"><b>💣 Knaller</b><br />Leertaste oder 💥 (halten: auf jedem Feld einer). Er zündet nach gut 2 Sekunden als Kreuz und sprengt Kisten.</div>
      <div className="rounded-xl border border-line p-3"><b>❓ Fragen</b><br />Alle paar Sekunden eine Frage. Wer zuerst richtig antwortet (Taste 1–4), bekommt ein Power-up.</div>
    </div>
  );
}

function mmss(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Restzeit, die beim Empfang `ms` war und seitdem weiterläuft (wenn die Uhr läuft). */
function useRest(ms: number | null | undefined, laeuft: boolean) {
  const [jetzt, setJetzt] = useState(() => performance.now());
  const [basis, setBasis] = useState(() => ({ ms, t: performance.now() }));
  if (basis.ms !== ms) setBasis({ ms, t: jetzt });
  useEffect(() => {
    const id = setInterval(() => setJetzt(performance.now()), 200);
    return () => clearInterval(id);
  }, []);
  if (ms == null) return null;
  return laeuft ? Math.max(0, ms - (jetzt - basis.t)) : ms;
}

function Duell({ raum, stand }: { raum: DuellRaum; stand: DuellStand }) {
  const ich = stand.figuren.find(f => f.key === stand.du);
  const { zeige } = useBegleiterin();
  const laeuft = !uhrSteht(stand);
  const rest = useRest(stand.rest, laeuft);
  const naechste = useRest(stand.naechsteFrage, laeuft && stand.phase === "spiel");
  const { antwort } = raum;
  const frage = stand.frage;
  const darfAntworten = stand.phase === "frage" && !!frage && !!stand.du && !frage.beantwortet.includes(stand.du);
  const steuerung = useSteuerung(raum);

  // Antworten mit 1–4 (Laufen und Knaller: useSteuerung)
  const antwortRef = useRef({ darfAntworten, n: frage?.antworten.length ?? 0, antwort });
  useEffect(() => { antwortRef.current = { darfAntworten, n: frage?.antworten.length ?? 0, antwort }; });
  useEffect(() => {
    if (!ich) return;
    const runter = (e: KeyboardEvent) => {
      const m = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (!m) return;
      const a = antwortRef.current, i = Number(m[1]) - 1;
      if (a.darfAntworten && i < a.n) { e.preventDefault(); a.antwort(i); }
    };
    window.addEventListener("keydown", runter);
    return () => window.removeEventListener("keydown", runter);
  }, [ich]);

  const gewonnen = stand.phase === "ende" && stand.sieger === stand.du && stand.grund !== "abgebrochen";
  useEffect(() => { if (gewonnen) zeige("freuen"); }, [gewonnen, zeige]);

  const quelle = useCallback(() => raum.duellRef.current, [raum.duellRef]);
  const ueberFeld = stand.pause || stand.phase === "ende";

  return (
    <div className="flex flex-col gap-3 w-full max-w-4xl mx-auto">
      <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-stretch">
        {stand.figuren.map((f, i) => (
          <FigurKarte key={f.key} f={f} i={i} du={f.key === stand.du} rechts={i === 1}
            style={{ order: i === 0 ? 0 : 2 }} />
        ))}
        <div className="order-1 flex flex-col items-center justify-center px-2 text-center">
          <div className="text-2xl font-black tabular-nums" title="Restzeit des Duells">⏱ {mmss(rest ?? 0)}</div>
          {stand.phase === "spiel" && naechste != null && (
            <div className="text-xs text-muted tabular-nums">❓ in {Math.ceil(naechste / 1000)} s</div>
          )}
          {stand.phase === "frage" && <div className="text-xs font-bold text-accent">❓ Frage!</div>}
        </div>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-line bg-[#2f5f27]">
        <Spielfeld quelle={quelle} eigene={steuerung.eigene} />
        {ueberFeld && frage && (stand.phase === "frage" || stand.phase === "ergebnis") && (
          <div className="absolute inset-0 bg-black/55 grid place-items-center p-3">
            <FrageKarte stand={stand} darf={darfAntworten} onAntwort={antwort} />
          </div>
        )}
        {stand.phase === "ende" && (
          <div className="absolute inset-0 bg-black/60 grid place-items-center p-3">
            <EndeKarte stand={stand} />
          </div>
        )}
      </div>

      {!ueberFeld && frage && (stand.phase === "frage" || stand.phase === "ergebnis") && (
        <FrageKarte stand={stand} darf={darfAntworten} onAntwort={antwort} />
      )}

      {ich && stand.phase !== "ende" && <Touch steuerung={steuerung} />}
    </div>
  );
}

function FigurKarte({ f, i, du, rechts, style }: { f: FigurStand; i: number; du: boolean; rechts: boolean; style?: React.CSSProperties }) {
  const farbe = FIGUR_FARBEN[i % 2];
  return (
    <div className={`card px-3 py-2 flex flex-col gap-0.5 ${rechts ? "items-end text-right" : ""}`} style={{ ...style, borderColor: farbe.haupt }}>
      <div className="font-black truncate max-w-full" style={{ color: farbe.haupt }}>
        {i === 0 ? "●" : "▲"} {f.name}{du ? " (du)" : ""}
      </div>
      <div className="text-lg leading-none" aria-label={`${f.herzen} Herzen`}>{"❤️".repeat(Math.max(0, f.herzen)) || "—"}</div>
      <div className="text-xs text-muted flex gap-2 flex-wrap tabular-nums">
        <span title="Knaller gleichzeitig">💣 {f.knaller}</span>
        <span title="Reichweite">🔥 {f.feuer}</span>
        <span title="Tempo">👟 {f.tempo}</span>
        {f.schild && <span title="Schild">🛡️</span>}
        <span title="Schneller richtig geantwortet">⚡ {f.schneller}</span>
      </div>
    </div>
  );
}

function FrageKarte({ stand, darf, onAntwort }: { stand: DuellStand; darf: boolean; onAntwort: (i: number) => void }) {
  const f = stand.frage!;
  const offen = stand.phase === "frage";
  const rest = useRest(offen ? f.rest : 0, offen);
  const meine = stand.du != null ? f.gegeben[stand.du] : undefined;
  const sieger = stand.figuren.find(x => x.key === f.sieger);
  const anteil = offen && f.dauer ? Math.max(0, (rest ?? 0) / f.dauer) : 0;

  return (
    <div className="card p-4 w-full max-w-2xl flex flex-col gap-3 shadow-2xl" role="dialog" aria-label="Frage">
      <div className="flex justify-between items-center text-xs text-muted">
        <span>❓ Frage {f.nr}</span>
        {offen && <span className="tabular-nums">{Math.ceil((rest ?? 0) / 1000)} s</span>}
      </div>
      {offen && (
        <div className="h-1.5 rounded-full bg-surface-hover overflow-hidden">
          <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${anteil * 100}%` }} />
        </div>
      )}
      <MathText text={f.text} className="text-xl font-black leading-snug" />
      <div className="grid sm:grid-cols-2 gap-2">
        {f.antworten.map((a, i) => {
          const richtig = f.richtig?.includes(i);
          const gewaehlt = meine === i;
          const zustand = !offen
            ? richtig ? "ring-4 ring-ok" : gewaehlt ? "opacity-60 line-through" : "opacity-40"
            : meine != null ? (gewaehlt ? "ring-4 ring-white" : "opacity-50") : "";
          return (
            <button key={i} disabled={!darf} onClick={() => onAntwort(i)}
              className={`${ANTWORT_FARBEN[i]} text-white rounded-xl px-4 py-3 text-left font-bold flex gap-3 items-center disabled:cursor-default enabled:hover:brightness-110 ${zustand}`}>
              <kbd className="shrink-0 w-7 h-7 rounded-md bg-black/25 grid place-items-center text-sm">{i + 1}</kbd>
              <MathText text={a} />
            </button>
          );
        })}
      </div>
      {offen && meine != null && (
        <p className="text-sm text-muted text-center">Antwort abgegeben — mal sehen, wer schneller war …</p>
      )}
      {!offen && (
        <p className="text-center font-bold" role="status">
          {sieger
            ? <>⚡ {sieger.key === stand.du ? "Du warst schneller" : `${sieger.name} war schneller`}
                {f.powerup ? <>: {POWERUPS[f.powerup].icon} {POWERUPS[f.powerup].name}</> : ""}
                {f.zeiten?.[sieger.key] != null ? ` (${f.zeiten[sieger.key].toFixed(1)} s)` : ""}</>
            : "Niemand hat richtig geantwortet — kein Power-up."}
        </p>
      )}
    </div>
  );
}

function EndeKarte({ stand }: { stand: DuellStand }) {
  const sieger = stand.figuren.find(f => f.key === stand.sieger);
  const ich = stand.du;
  let titel: string, icon: string;
  if (stand.grund === "abgebrochen") { titel = "Duell beendet"; icon = "⏹"; }
  else if (!sieger) { titel = "Unentschieden"; icon = "🤝"; }
  else if (sieger.key === ich) { titel = "Gewonnen!"; icon = "🏆"; }
  else if (ich && stand.figuren.some(f => f.key === ich)) { titel = "Verloren"; icon = "💥"; }
  else { titel = `${sieger.name} gewinnt`; icon = "🏆"; }
  const grund = { besiegt: "Keine Herzen mehr.", zeit: "Die Zeit ist um — Herzen und Treffer entscheiden.",
    aufgegeben: "Die Gegner·in ist nicht mehr da.", abgebrochen: "Die Lehrkraft hat die Runde beendet." }[stand.grund ?? "besiegt"];
  return (
    <div className="card p-6 text-center flex flex-col gap-2 items-center max-w-md">
      <div className="text-6xl" aria-hidden>{icon}</div>
      <h2 className="text-3xl font-black">{titel}</h2>
      <p className="text-muted">{grund}</p>
      <div className="flex gap-3 text-sm">
        {stand.figuren.map(f => (
          <span key={f.key} className="chip">{f.name}: ✅ {f.richtig} · ⚡ {f.schneller} · 💥 {f.treffer}</span>
        ))}
      </div>
      <p className="text-sm text-muted">Gleich geht es weiter …</p>
    </div>
  );
}

/** Steuerkreuz und Knaller-Knopf für Touch-Geräte (auf großen Bildschirmen ausgeblendet). */
function Touch({ steuerung }: { steuerung: ReturnType<typeof useSteuerung> }) {
  const { druecke, lasse, knallAn, knallAus } = steuerung;
  const knopf = (r: Richtung, icon: string, cls: string) => (
    <button aria-label={`laufen ${icon}`} className={`${cls} w-16 h-16 rounded-2xl bg-surface border border-line text-2xl select-none touch-none active:bg-surface-hover`}
      onPointerDown={e => { e.preventDefault(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); druecke(r); }}
      onPointerUp={() => lasse(r)} onPointerCancel={() => lasse(r)} onContextMenu={e => e.preventDefault()}>
      {icon}
    </button>
  );
  return (
    <div className="flex items-center justify-between gap-6 px-2 [@media(pointer:fine)]:hidden">
      <div className="grid grid-cols-3 grid-rows-3 gap-1">
        {knopf("o", "▲", "col-start-2 row-start-1")}
        {knopf("l", "◀", "col-start-1 row-start-2")}
        {knopf("r", "▶", "col-start-3 row-start-2")}
        {knopf("u", "▼", "col-start-2 row-start-3")}
      </div>
      <button aria-label="Knaller legen (halten: mehrere)" className="w-24 h-24 rounded-full bg-antwort-1 text-white text-4xl shadow-lg select-none touch-none active:scale-95"
        onPointerDown={e => { e.preventDefault(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); knallAn(); }}
        onPointerUp={knallAus} onPointerCancel={knallAus} onContextMenu={e => e.preventDefault()}>
        💥
      </button>
    </div>
  );
}
