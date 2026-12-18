"use client";
/**
 * Blatt »🔥 Teufel gegen Engel«: Die Klasse spielt die Fälle in zwei Teams (Live-Raum, api/routers/hoellenpost.py).
 * Team Teufel wählt den schlimmsten Trick, Team Engel die beste Rettung, am Ende stimmt die Klasse über Regeln ab.
 * Der Server kennt nur Kennungen; alle Texte kommen aus den Daten der Sim. Schüler·innen wählen nur unter Vorgegebenem.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { useLiveZugang } from "@/hooks/useLiveZugang";
import { FAELLE } from "@/lib/hoellenpost/faelle";
import { angeboteneTricks, drama, fall as fallMit, restDrama } from "@/lib/hoellenpost/regeln";
import { KANAELE, RETTUNGEN, TRICKS } from "@/lib/hoellenpost/tricks";
import { punkte, punkteRunde, useHoellenLive, type HoellenLive, type Runde, type Zustand } from "@/lib/hoellenpost/live";
import type { Fall, RettungId, TrickId } from "@/lib/hoellenpost/typen";
import { Buehne, Handy, Meter } from "./bausteine";
import { LiveRegeln } from "./LiveRegeln";

const trickName = (id: string) => { const t = TRICKS.find(x => x.id === id); return t ? `${t.icon} ${t.name}` : id; };
const trickKurz = (id: string) => TRICKS.find(x => x.id === id)?.kurz ?? "";
const rettungName = (id: string) => { const r = RETTUNGEN.find(x => x.id === id); return r ? `${r.icon} ${r.name}` : id; };
const rettungKurz = (id: string) => RETTUNGEN.find(x => x.id === id)?.kurz ?? "";

const TEAM_NAME = { teufel: "😈 Teufel", engel: "😇 Engel" } as const;

function Hinweis({ children }: { children: ReactNode }) {
  return <section className="card p-5 flex flex-col gap-2 max-w-2xl">{children}</section>;
}

/** Zwei Balken, die sich ansehen: links die Teufel, rechts die Engel. */
export function Stand({ verlauf }: { verlauf: Pick<Runde, "fall" | "trick" | "rettung">[] }) {
  const p = punkte(verlauf);
  const max = Math.max(3, p.teufel, p.engel);
  return (
    <div className="hoe-karte" aria-label="Spielstand">
      <div className="flex items-center justify-between font-black">
        <span>😈 Teufel: {p.teufel}</span><span>Engel: {p.engel} 😇</span>
      </div>
      <div className="grid grid-cols-2 gap-1 mt-1" aria-hidden="true">
        <div className="flex justify-end"><div style={{ width: `${(p.teufel / max) * 100}%`, height: 14, borderRadius: "8px 0 0 8px", background: "#dc2626", minWidth: p.teufel ? 6 : 0 }} /></div>
        <div className="flex justify-start"><div style={{ width: `${(p.engel / max) * 100}%`, height: 14, borderRadius: "0 8px 8px 0", background: "#f2c94c", minWidth: p.engel ? 6 : 0 }} /></div>
      </div>
    </div>
  );
}

function Balken({ stimmen, name, sieger }: { stimmen: Record<string, number>; name: (id: string) => string; sieger: string }) {
  const max = Math.max(1, ...Object.values(stimmen));
  return (
    <ul className="flex flex-col gap-1">
      {Object.entries(stimmen).map(([id, n]) => (
        <li key={id} className="text-sm">
          <span className={id === sieger ? "font-black" : ""}>{name(id)}{id === sieger ? " ✓" : ""}: {n}</span>
          <div style={{ height: 8, borderRadius: 4, width: `${(n / max) * 100}%`, minWidth: n ? 6 : 0, background: id === sieger ? "#ffd27a" : "rgba(255,255,255,.35)" }} />
        </li>
      ))}
    </ul>
  );
}

/** Lobby und Ergebnis, Leitung: Teams, Fallwahl, Start, Regeln. */
function Steuerung({ z, live }: { z: Zustand; live: HoellenLive }) {
  const gespielt = z.verlauf.map(r => r.fall);
  const [gewaehlt, setGewaehlt] = useState<string>(() => (FAELLE.find(f => !gespielt.includes(f.id)) ?? FAELLE[0]).id);
  const f = FAELLE.find(x => x.id === gewaehlt)!;
  const spieler = z.spieler ?? [];
  const beide = z.teams.teufel >= 1 && z.teams.engel >= 1;
  const benutzte = RETTUNGEN.map(r => r.id).filter(id => z.verlauf.some(v => v.rettung === id));
  const regelIds = benutzte.length >= 2 ? benutzte : RETTUNGEN.map(r => r.id);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {(["teufel", "engel"] as const).map(t => (
          <div key={t} className="hoe-karte" aria-label={`Team ${TEAM_NAME[t]}`}>
            <p className="font-black">{TEAM_NAME[t]} ({z.teams[t]})</p>
            <ul className="flex flex-wrap gap-1 mt-1">
              {spieler.filter(s => s.team === t).map(s => <li key={s.key} className="chip">{s.name}{s.da ? "" : " (weg)"}</li>)}
              {!spieler.some(s => s.team === t) && <li className="hoe-leise">Noch niemand.</li>}
            </ul>
          </div>
        ))}
      </div>
      <div><button type="button" className="hoe-knopf" style={{ display: "inline-block", width: "auto" }} onClick={live.tauschen}>⇄ Teams tauschen</button></div>
      <div className="hoe-karte">
        <p className="font-black mb-2">📨 Welcher Fall kommt als Nächstes?</p>
        <div className="hoe-wahl">
          {FAELLE.map(x => (
            <button key={x.id} type="button" className="hoe-knopf" aria-pressed={gewaehlt === x.id} onClick={() => setGewaehlt(x.id)}>
              <span className="font-black">{gespielt.includes(x.id) ? "✅" : "📨"} {x.titel}</span>
              <span className="hoe-leise block">{x.von} an {x.an}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={!beide} onClick={() => live.start(f.id, angeboteneTricks(f), Object.keys(f.rettungen))}>▶ Fall starten</button>
        <button type="button" className="btn-secondary bg-surface" onClick={() => live.regeln(regelIds)}>📜 Regeln abstimmen</button>
        {!beide && <span className="text-sm hoe-leise self-center">Beide Teams brauchen mindestens eine Person.</span>}
      </div>
    </div>
  );
}

/** Abstimmung des Teams, das gerade dran ist; alle anderen sehen den Wartetext. */
function Abstimmung({ z, live, tipp, name, kurz, team }: {
  z: Zustand; live: HoellenLive; tipp: string; name: (id: string) => string; kurz: (id: string) => string; team: "teufel" | "engel";
}) {
  const leitung = z.rolle === "leitung";
  const ab = z.abgestimmt;
  const fehlen = (z.spieler ?? []).filter(s => s.team === team && s.da && !s.gestimmt).map(s => s.name);
  return (
    <div className="hoe-karte flex flex-col gap-2">
      {z.rolle === team && (
        <>
          <p className="font-black">{tipp}</p>
          <div className="hoe-wahl">
            {(z.optionen ?? []).map(id => (
              <button key={id} type="button" className="hoe-knopf" aria-pressed={z.meineStimme === id} onClick={() => live.stimme(id)}>
                <span className="font-black">{name(id)}</span>
                <span className="hoe-leise block">{kurz(id)}</span>
              </button>
            ))}
          </div>
          {z.meineStimme && <p className="hoe-leise">Du kannst noch wechseln.</p>}
        </>
      )}
      {ab && <p className="text-sm" aria-live="polite">{ab.n} von {ab.von} haben gewählt.</p>}
      {leitung && z.zaehlung && (
        <>
          <ul className="flex flex-col gap-1">
            {(z.optionen ?? []).map(id => <li key={id} className="text-sm">{name(id)}: <b>{z.zaehlung![id] ?? 0}</b></li>)}
          </ul>
          {fehlen.length > 0 && <p className="hoe-leise">Es fehlen: {fehlen.join(", ")}</p>}
          <div><button type="button" className="btn-primary" onClick={live.weiter}>Weiter</button></div>
        </>
      )}
    </div>
  );
}

function Stoeren({ z, live, fall }: { z: Zustand; live: HoellenLive; fall: Fall }) {
  return (
    <Buehne art="hoelle" label="Die Teufel beraten">
      <h2 className="text-xl font-black">😈 Wie wird es am schlimmsten?</h2>
      <div className="hoe-raster">
        <Handy fall={fall} text={fall.nachricht} zustand="normal" animKey={`${fall.id}-normal`} />
        <div className="flex flex-col gap-3">
          <div className="hoe-karte"><p className="hoe-leise font-bold">Was {fall.von} wirklich meint</p><p>{fall.lage}</p></div>
          {z.rolle === "engel" && (
            <div className="hoe-karte"><p>Die Teufel beraten. Überlegt schon: Was würde im Gespräch nicht passieren?</p></div>
          )}
          <Abstimmung z={z} live={live} team="teufel" tipp="Welcher Trick macht das größte Chaos?" name={trickName} kurz={trickKurz} />
        </div>
      </div>
    </Buehne>
  );
}

function Retten({ z, live, fall }: { z: Zustand; live: HoellenLive; fall: Fall }) {
  const t = (z.trick ?? "") as TrickId;
  const info = fall.tricks[t];
  return (
    <Buehne art="himmel" label="Die Engel beraten">
      <h2 className="text-xl font-black">😇 Wie rettet ihr die Nachricht?</h2>
      <div className="hoe-raster">
        <Handy fall={fall} text={info?.ankunft ?? fall.nachricht} zustand={info ? "kaputt" : "normal"} animKey={`${fall.id}-${t}`} />
        <div className="flex flex-col gap-3">
          <div className="hoe-karte">
            <p className="hoe-leise font-bold">Die Teufel haben gewählt: {trickName(t)}</p>
            {info && <p className="hoe-gedanke">💭 {info.deutung}</p>}
            <p className="mt-2 flex items-center gap-3 flex-wrap"><b>Drama:</b> <Meter n={drama(fall, t)} art="flamme" label="Drama" /></p>
          </div>
          {z.rolle === "teufel" && (
            <div className="hoe-karte"><p>Die Engel beraten. Gleich seht ihr, ob die Nachricht noch zu retten ist.</p></div>
          )}
          <Abstimmung z={z} live={live} team="engel" tipp="Welche Rettung heilt die Nachricht?" name={rettungName} kurz={rettungKurz} />
        </div>
      </div>
    </Buehne>
  );
}

function Ergebnis({ z, live, fall }: { z: Zustand; live: HoellenLive; fall: Fall | undefined }) {
  const r = z.verlauf[z.verlauf.length - 1];
  if (!r) return null;
  const t = r.trick as TrickId;
  const w = fall?.rettungen[r.rettung as RettungId];
  const rest = fall ? restDrama(fall, t, r.rettung as RettungId) : 0;
  const p = punkteRunde(r);
  const k = TRICKS.find(x => x.id === t) && KANAELE.find(x => x.id === TRICKS.find(y => y.id === t)!.fehlt);
  return (
    <Buehne art="tor" label="Ergebnis">
      <h2 className="text-xl font-black">⚖️ So ging es aus: {fall?.titel ?? r.fall}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="hoe-karte"><p className="font-black mb-1">😈 Euer Trick</p><Balken stimmen={r.stimmenTrick} name={trickName} sieger={r.trick} /></div>
        <div className="hoe-karte"><p className="font-black mb-1">😇 Eure Rettung</p><Balken stimmen={r.stimmenRettung} name={rettungName} sieger={r.rettung} /></div>
      </div>
      <div className="hoe-karte flex flex-col gap-1">
        {w && <p>{w.wirkung}</p>}
        <p className="flex items-center gap-3 flex-wrap"><b>Übrig gebliebenes Drama:</b> <Meter n={rest} art="flamme" label="Drama" /></p>
        {fall && <p><b>Im direkten Gespräch:</b> {fall.direkt}</p>}
        {k && <p>Im Chat fehlte: {k.icon} <b>{k.name}</b>. {k.imGespraech}</p>}
        <p className="font-black">Punkte in diesem Fall: 😈 {p.teufel}, 😇 {p.engel}</p>
      </div>
      <Stand verlauf={z.verlauf} />
      {z.rolle === "leitung" && <Steuerung z={z} live={live} />}
    </Buehne>
  );
}

function Spiel({ live, zugang }: { live: HoellenLive; zugang: boolean }) {
  const { zustand: z, verbunden, abgelehnt, meldung } = live;
  const melden = useSimMelden();

  // Ein beendeter Fall zählt einmal (Leitung meldet keinen Stand). Wer mitten im Spiel dazukommt, zählt nur die neuen Fälle.
  const gezaehlt = useRef<number | null>(null);
  const n = z?.verlauf.length;
  const spielt = z?.rolle === "teufel" || z?.rolle === "engel";
  useEffect(() => {
    if (n === undefined) return;
    if (gezaehlt.current === null || n < gezaehlt.current) gezaehlt.current = n;
    else if (n > gezaehlt.current) {
      gezaehlt.current = n;
      if (spielt) melden.erkundet("Live-Fall gespielt", "live");
    }
  }, [n, spielt, melden]);

  if (!zugang) {
    return (
      <section className="card p-6 flex flex-col gap-2 max-w-2xl">
        <h2 className="text-xl font-black">Hier brauchst du eine Sitzung</h2>
        <p className="text-sm">
          Teufel gegen Engel spielt ihr alle zusammen. Die Lehrkraft startet oben rechts eine Sitzung (»📱 Zum Mitmachen«).
          Dann treten alle mit dem Code bei, und es kann losgehen.
        </p>
        <p className="text-sm text-muted">Du willst schon mal üben? Auf den Blättern »😈 Teufelslehre«, »😇 Schutzengel« und »⚖️ Himmelstor« spielst du allein.</p>
      </section>
    );
  }
  if (abgelehnt) return <Hinweis><h2 className="text-lg font-black">Das hat nicht geklappt</h2><p className="text-sm font-bold text-bad" role="alert">{abgelehnt}</p></Hinweis>;
  if (!z) return <Hinweis><p className="text-sm text-muted">{verbunden ? "Einen Moment, der Raum wird geöffnet …" : "Verbinde mit dem Raum …"}</p></Hinweis>;

  const fall = z.fall ? fallMit(z.fall) : undefined;
  const leitung = z.rolle === "leitung";
  return (
    <div className="flex flex-col gap-3">
      {!verbunden && <p className="text-sm font-bold text-warn print:hidden" role="status">Die Verbindung ist weg. Ich versuche es noch einmal …</p>}
      {meldung && <p className="text-sm font-bold text-warn print:hidden" role="status">{meldung}</p>}
      {(z.rolle === "teufel" || z.rolle === "engel") && (
        <p className="text-sm font-bold print:hidden" data-testid="mein-team">Du bist im Team {TEAM_NAME[z.rolle]}.</p>
      )}
      {z.phase === "lobby" && (
        <Buehne art="tor" label="Wartezimmer">
          <h2 className="text-xl font-black">🔥 Teufel gegen Engel</h2>
          <p>{z.teams.teufel} Teufel und {z.teams.engel} Engel sind da.</p>
          {z.rolle === "leitung" && <p className="hoe-leise">Mitspielen kann nur, wer den Reiter »🔥 Teufel gegen Engel« offen hat. Sag den Kindern, dass sie ihn antippen.</p>}
          {leitung ? <Steuerung z={z} live={live} /> : <p className="hoe-leise">Gleich geht es los. Die Lehrkraft startet den ersten Fall.</p>}
          {z.verlauf.length > 0 && <Stand verlauf={z.verlauf} />}
        </Buehne>
      )}
      {z.phase === "stoeren" && fall && <Stoeren z={z} live={live} fall={fall} />}
      {z.phase === "retten" && fall && <Retten z={z} live={live} fall={fall} />}
      {z.phase === "ergebnis" && <Ergebnis z={z} live={live} fall={fall} />}
      {(z.phase === "regeln" || z.phase === "plakat") && <LiveRegeln z={z} live={live} />}
    </div>
  );
}

export default function Live() {
  const zugang = useLiveZugang("hoellenpost");
  const live = useHoellenLive(zugang);
  return <Spiel live={live} zugang={!!zugang} />;
}
