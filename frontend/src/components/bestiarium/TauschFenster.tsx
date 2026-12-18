"use client";
/**
 * Das Tauschfenster zweier Spielender (Server: api/routers/bestiarium_tauschen.py) und das Band für eine Anfrage.
 * Ablauf: Jede Seite legt doppelte Karten ins Gebot, sperrt es und stimmt zu, sobald beide gesperrt haben. Jede Änderung löst alle Sperren
 * und Zusagen, damit niemand etwas annimmt, das sich gerade geändert hat. Das Ergebnis holt Bestiarium.tsx ab und schreibt es in den Spielstand.
 * Das Fenster fragt alle 1,5 Sekunden nach (das zählt als »noch da«) und nimmt dazu, was der Socket zwischendurch meldet.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, type BestiariumTauschenPartie, type MausZugang } from "@/lib/api";
import { karteMit, t, type Sprache } from "@/lib/bestiarium/daten";
import { nichtZuGeben, nichtZuNehmen, TAUSCH_GEBOT_MAX, type Stand } from "@/lib/bestiarium/stand";
import type { GeteilteWelt } from "./geteilteWelt";
import { KleinKarte } from "./KleinKarte";

const TAKT_MS = 1500;
const minSek = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const ENDE = ["abgelehnt", "abgebrochen", "verfallen"] as const;

function useRest(rest: number, schluessel: unknown): number {
  const ende = useMemo(() => Date.now() + rest * 1000, [rest, schluessel]); // eslint-disable-line react-hooks/exhaustive-deps
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setJetzt(Date.now()), 500); return () => clearInterval(i); }, []);
  return Math.max(0, Math.ceil((ende - jetzt) / 1000));
}

/** Das Band über allem: Jemand möchte mit mir tauschen */
export function TauschRuf({ partie, geteilt, sprache, onZugesagt }: {
  partie: BestiariumTauschenPartie; geteilt: GeteilteWelt; sprache: Sprache; onZugesagt(p: BestiariumTauschenPartie): void;
}) {
  const de = sprache === "de";
  const rest = useRest(partie.rest, `${partie.id}:${partie.rest}`);
  const [laeuft, setLaeuft] = useState(false);
  return (
    <div role="alert" className="fixed left-1/2 top-24 z-[60] w-[min(36rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-2xl border-2 border-accent bg-surface p-3 shadow-2xl">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-2xl" aria-hidden>🔁</span>
        <span className="min-w-0 flex-1">
          <b>{de ? `${partie.gegner} möchte mit dir tauschen.` : `${partie.gegner} wants to trade with you.`}</b>
          <span className="block text-xs text-muted">{de ? "Sagst du zu, öffnet sich das Tauschfenster." : "If you accept, the trade window opens."}</span>
        </span>
        <span className={`tabular-nums font-bold ${rest <= 20 ? "text-bad" : ""}`} aria-label={de ? `noch ${rest} Sekunden` : `${rest} seconds left`}>⏱ {minSek(rest)}</span>
        <button className="btn-primary" disabled={laeuft} onClick={async () => { setLaeuft(true); const p = await geteilt.tauschen.zusagen(partie.id); setLaeuft(false); if (p) onZugesagt(p); }}>{de ? "Zusagen" : "Accept"}</button>
        <button className="btn-secondary" onClick={() => geteilt.tauschen.ablehnen(partie.id)}>{de ? "Ablehnen" : "Decline"}</button>
      </div>
    </div>
  );
}

const Kopf = ({ titel, fest, ok, de }: { titel: string; fest: boolean; ok: boolean; de: boolean }) => (
  <div className="mb-1 flex flex-wrap items-center gap-2">
    <h3 className="font-bold">{titel}</h3>
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ok ? "bg-ok/20 text-ok" : fest ? "bg-info/20 text-info" : "bg-surface-hover text-muted"}`}>
      {ok ? (de ? "✅ zugestimmt" : "✅ agreed") : fest ? (de ? "🔒 gesperrt" : "🔒 locked") : (de ? "✏️ wählt noch" : "✏️ still choosing")}
    </span>
  </div>
);

export default function TauschFenster({ zugang, id, anfangs, stand, sprache, geteilt, onSchliessen }: {
  zugang: MausZugang; id: number; anfangs: BestiariumTauschenPartie; stand: Stand; sprache: Sprache; geteilt: GeteilteWelt;
  /** das Fenster zumachen (nach Ende, oder die Seite bricht ab) */
  onSchliessen(): void;
}) {
  const de = sprache === "de";
  const z = useRef(zugang);
  z.current = zugang;
  const [p, setP] = useState<BestiariumTauschenPartie>(anfangs);
  const [fehler, setFehler] = useState<string | null>(null);
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const rest = useRest(p.rest, `${p.id}:${p.status}:${p.rest}`);

  // Neuerer Stand gewinnt: Jede Anfrage trägt eine Nummer, und was überholt wurde, wird verworfen (sonst legt eine späte, alte Antwort
  // den Stand zurück, und der nächste Klick baut auf einem Gebot auf, das es nicht mehr gibt)
  const aus = useRef(false);
  const nummer = useRef({ gestartet: 0, angenommen: 0 });
  const uebernehmen = useCallback((n: BestiariumTauschenPartie, nr: number) => {
    if (aus.current || nr < nummer.current.angenommen) return;
    nummer.current.angenommen = nr;
    setP(n);
  }, []);
  const laden = useCallback(async () => {
    const nr = ++nummer.current.gestartet;
    try { uebernehmen(await api.bestiarium.tauschenLesen(z.current, id), nr); } catch { /* kurz weg: beim nächsten Takt wieder */ }
  }, [id, uebernehmen]);
  useEffect(() => {
    aus.current = false;
    void laden();
    const i = setInterval(laden, TAKT_MS);
    return () => { aus.current = true; clearInterval(i); };
  }, [laden]);
  // Meldet der Socket etwas (die Welt ändert sich), gleich nachfragen, statt auf den Takt zu warten
  const ausWelt = geteilt.welt.tauschen?.partie;
  useEffect(() => { if (ausWelt && ausWelt.id === id) void laden(); }, [ausWelt, id, laden]);

  const tu = async (f: () => Promise<BestiariumTauschenPartie>) => {
    setBeschaeftigt(true); setFehler(null);
    const nr = ++nummer.current.gestartet;
    try { uebernehmen(await f(), nr); } catch { setFehler(de ? "Das hat nicht geklappt: Vielleicht ist das Fenster nicht mehr offen." : "That did not work: the window may be closed."); void laden(); }
    setBeschaeftigt(false);
  };

  const kopien = Object.entries(stand.kopien ?? {}).filter(([, n]) => n > 0).map(([k]) => k);
  const meins = p.ich.gebot, seins = p.er.gebot;
  const fehlt = nichtZuGeben(stand, meins);           // nicht mehr da (etwa anderswo gebraucht)
  const nein = nichtZuNehmen(stand, seins);           // Dreisterne-Karten, die man schon hat
  const gesperrt = p.ich.fest;
  const setze = (karten: string[]) => tu(() => api.bestiarium.tauschenGebot(z.current, id, karten));
  const umschalten = (k: string) => {
    if (gesperrt || beschaeftigt) return;
    if (meins.includes(k)) setze(meins.filter(x => x !== k));
    else if (meins.length < TAUSCH_GEBOT_MAX) setze([...meins, k]);
  };
  const namen = (karten: string[]) => (karten.length ? karten.map(k => t(karteMit(k)?.name, sprache) || k).join(", ") : (de ? "nichts" : "nothing"));
  const abbrechen = async () => { try { await api.bestiarium.tauschenAbbrechen(z.current, id); } catch { /* */ } void geteilt.laden(); onSchliessen(); };

  const rahmen = (inhalt: ReactNode) => (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label={de ? "Tauschfenster" : "Trade window"}>
      <div className="card max-h-[92vh] w-full max-w-4xl overflow-auto p-4 flex flex-col gap-3">{inhalt}</div>
    </div>
  );

  if (p.status === "angefragt") {
    return rahmen(
      <>
        <h2 className="text-lg font-bold">🔁 {de ? `Tauschen mit ${p.gegner}` : `Trading with ${p.gegner}`}</h2>
        <p className="text-sm" role="status"><span className="animate-pulse">⏳</span> {de ? `Du hast ${p.gegner} angefragt. Warte auf die Zusage …` : `You asked ${p.gegner}. Waiting for the answer …`} <b className="tabular-nums">⏱ {minSek(rest)}</b></p>
        <div className="flex justify-end"><button className="btn-secondary" onClick={abbrechen}>{de ? "Anfrage zurückziehen" : "Withdraw request"}</button></div>
      </>,
    );
  }
  if (ENDE.includes(p.status as typeof ENDE[number])) {
    const text = p.status === "abgelehnt" ? (de ? `${p.gegner} möchte gerade nicht tauschen.` : `${p.gegner} does not want to trade right now.`)
      : p.status === "verfallen" ? (de ? `${p.gegner} hat nicht rechtzeitig zugesagt.` : `${p.gegner} did not answer in time.`)
      : (de ? "Das Tauschen wurde abgebrochen." : "The trade was cancelled.");
    return rahmen(
      <>
        <p className="text-sm" role="status">{text}</p>
        <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={onSchliessen}>{de ? "Schließen" : "Close"}</button></div>
      </>,
    );
  }
  if (p.status === "getauscht") {
    return rahmen(
      <>
        <h2 className="text-lg font-bold">✅ {de ? "Getauscht!" : "Traded!"}</h2>
        <p className="text-sm" role="status">{de ? `Du hast ${namen(meins)} gegeben und ${namen(seins)} von ${p.gegner} bekommen.` : `You gave ${namen(meins)} and got ${namen(seins)} from ${p.gegner}.`}</p>
        <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={onSchliessen}>{de ? "Schließen" : "Close"}</button></div>
      </>,
    );
  }

  const kannZustimmen = p.ich.fest && p.er.fest && nein.length === 0 && fehlt.length === 0;
  const karte = (k: string, extra?: { gewaehlt?: boolean; onClick?: () => void; aus?: boolean }) => {
    const c = karteMit(k);
    return c ? <KleinKarte key={k} karte={c} sprache={sprache} {...extra} /> : <span key={k} className="card p-2 text-sm">{k}</span>;
  };
  return rahmen(
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold">🔁 {de ? `Tauschen mit ${p.gegner}` : `Trading with ${p.gegner}`}</h2>
        <button className="btn-secondary ml-auto" onClick={abbrechen}>{de ? "Abbrechen" : "Cancel"}</button>
      </div>
      {p.gegner_weg && <p className="text-sm font-semibold text-bad" role="alert">{de ? `${p.gegner} meldet sich gerade nicht. Nach kurzer Zeit wird das Tauschen abgebrochen.` : `${p.gegner} is not responding. The trade is cancelled after a short while.`}</p>}
      {fehler && <p className="text-sm font-semibold text-bad" role="alert">{fehler}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-label={de ? "Dein Gebot" : "Your offer"}>
          <Kopf titel={de ? "Du gibst" : "You give"} fest={p.ich.fest} ok={p.ich.ok} de={de} />
          <div className="flex min-h-[8.5rem] flex-wrap gap-2 rounded-xl border border-line p-2">
            {meins.length === 0 ? <span className="m-auto text-sm text-muted">{de ? "Wähle unten bis zu sechs doppelte Karten." : "Pick up to six spare cards below."}</span> : meins.map(k => karte(k, { onClick: () => umschalten(k), aus: gesperrt }))}
          </div>
        </section>
        <section aria-label={de ? "Das Gebot von " + p.gegner : p.gegner + "'s offer"}>
          <Kopf titel={de ? `${p.gegner} gibt` : `${p.gegner} gives`} fest={p.er.fest} ok={p.er.ok} de={de} />
          <div className="flex min-h-[8.5rem] flex-wrap gap-2 rounded-xl border border-line p-2">
            {seins.length === 0 ? <span className="m-auto text-sm text-muted">{de ? `${p.gegner} hat noch nichts hineingelegt.` : `${p.gegner} has not put anything in yet.`}</span> : seins.map(k => karte(k, { aus: nein.includes(k) }))}
          </div>
          {nein.length > 0 && <p className="mt-1 text-xs text-bad">{de ? `Das kannst du nicht annehmen: ${namen(nein)} (Dreisterne-Karten gibt es nur einmal, du hast sie schon).` : `You cannot take: ${namen(nein)} (three-star cards are one of a kind, you have them).`}</p>}
        </section>
      </div>

      <section aria-label={de ? "Deine doppelten Karten" : "Your spare cards"}>
        <h3 className="mb-1 font-bold">🃏 {de ? "Deine doppelten Karten" : "Your spare cards"} <span className="text-xs font-normal text-muted">{gesperrt ? (de ? "(Zum Ändern erst »Ändern« wählen)" : "(choose “Change” first)") : (de ? "(anklicken zum Hineinlegen oder Herausnehmen)" : "(click to add or remove)")}</span></h3>
        {kopien.length === 0 ? <p className="text-sm text-muted">{de ? "Du hast keine doppelte Karte." : "You have no spare card."}</p> : (
          <div className="flex max-h-56 flex-wrap gap-2 overflow-auto p-1">
            {kopien.map(k => (
              <div key={k} className="relative">
                {karte(k, { gewaehlt: meins.includes(k), onClick: () => umschalten(k), aus: gesperrt || (!meins.includes(k) && meins.length >= TAUSCH_GEBOT_MAX) })}
                <span className="absolute -right-1 -top-1 rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-fg">×{stand.kopien?.[k]}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {p.ich.fest
          ? <button className="btn-secondary" disabled={beschaeftigt} onClick={() => tu(() => api.bestiarium.tauschenFest(z.current, id, false))}>🔓 {de ? "Ändern" : "Change"}</button>
          : <button className="btn-primary" disabled={beschaeftigt || meins.length === 0} onClick={() => tu(() => api.bestiarium.tauschenFest(z.current, id, true))}>🔒 {de ? "Gebot sperren" : "Lock offer"}</button>}
        {p.ich.ok
          ? <button className="btn-secondary" disabled={beschaeftigt} onClick={() => tu(() => api.bestiarium.tauschenOk(z.current, id, false))}>↩ {de ? "Zusage zurücknehmen" : "Take back"}</button>
          : <button className="btn-primary" disabled={beschaeftigt || !kannZustimmen} onClick={() => tu(() => api.bestiarium.tauschenOk(z.current, id, true))}>✅ {de ? "Zustimmen" : "Agree"}</button>}
        <span className="text-xs text-muted" role="status">
          {p.ich.ok ? (de ? `Warte auf ${p.gegner} …` : `Waiting for ${p.gegner} …`)
            : !p.ich.fest ? (de ? "Wähle Karten und sperre dein Gebot." : "Choose cards and lock your offer.")
            : !p.er.fest ? (de ? `Warte, bis ${p.gegner} das Gebot sperrt.` : `Wait until ${p.gegner} locks their offer.`)
            : fehlt.length ? (de ? `Du hast ${namen(fehlt)} nicht mehr als Kopie. Ändere dein Gebot.` : `You no longer have a spare of ${namen(fehlt)}. Change your offer.`)
            : nein.length ? (de ? "Du kannst nicht alles annehmen." : "You cannot take everything.")
            : p.er.ok ? (de ? `${p.gegner} hat zugestimmt: Jetzt du.` : `${p.gegner} agreed: your turn.`) : (de ? "Beide gesperrt: Prüft das Gebot und stimmt zu." : "Both locked: check the offers and agree.")}
        </span>
      </div>
    </>,
  );
}
