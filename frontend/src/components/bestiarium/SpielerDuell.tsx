"use client";
/**
 * Das laufende Duell gegen einen Menschen: fragt den Server alle 1,5 Sekunden (auch im Hintergrund, damit man als »da« zählt),
 * meldet die eigene Aufstellung von selbst und spielt dann auf DuellBrett mit `fern`. Regeln: lib/bestiarium/spielerduell.ts.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type BestiariumPartieVoll, type MausZugang } from "@/lib/api";
import type { Sprache } from "@/lib/bestiarium/daten";
import { aufstellung } from "@/lib/bestiarium/deck";
import type { Stand } from "@/lib/bestiarium/stand";
import { ansicht, kanonischesErgebnis, startDuell, type FernZug } from "@/lib/bestiarium/spielerduell";
import DuellBrett from "./DuellBrett";

const TAKT_MS = 1500;
type Ende = "sieg0" | "sieg1" | "remis" | "aufgegeben";

export default function SpielerDuell({ zugang, id, stand, sprache, onEnde, onSchliessen }: {
  zugang: MausZugang; id: number; stand: Stand; sprache: Sprache;
  /** das Duell ist aus (aus eigener Sicht); »weg«: das Gegenüber hat die Seite verlassen und man hat den Sieg genommen */
  onEnde(ende: Ende | "weg", gegner: string): void;
  /** schließen, ohne dass ein Ergebnis feststeht (verfallen, abgelehnt, durcheinander) */
  onSchliessen(): void;
}) {
  const de = sprache === "de";
  const [p, setP] = useState<BestiariumPartieVoll | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const z = useRef(zugang);
  z.current = zugang;
  const gemeldet = useRef(false);
  const fertig = useRef(false);

  const laden = useCallback(async () => {
    try { setP(await api.bestiarium.duellLesen(z.current, id)); } catch { /* kurz weg: beim nächsten Takt wieder */ }
  }, [id]);
  useEffect(() => {
    laden();
    const t = setInterval(laden, TAKT_MS);
    return () => clearInterval(t);
  }, [laden]);

  // Aufstellung: so viele Karten wie die kleinere Deckgröße beider, aus dem eigenen Deck die stärksten
  useEffect(() => {
    if (!p || p.status !== "aufstellung" || p.ich_deck || gemeldet.current || !p.groesse) return;
    const karten = aufstellung(stand, p.groesse);
    if (!karten) { setFehler(de ? `Aus deinen Karten lässt sich keine Aufstellung mit ${p.groesse} Karten bilden.` : `Your cards cannot form a line-up of ${p.groesse} cards.`); return; }
    gemeldet.current = true;
    const studiert = karten.filter(k => stand.karten[k] === "studiert");
    api.bestiarium.duellDeck(z.current, id, karten, studiert).then(setP).catch(() => { gemeldet.current = false; });
  }, [p, stand, id, de]);

  const start = useMemo(() => {
    if (!p?.decks || p.saat === null) return null;
    return ansicht(startDuell(p.saat, p.decks, p.stufen), p.seite);
  }, [p?.saat, p?.decks, p?.stufen, p?.seite]); // eslint-disable-line react-hooks/exhaustive-deps

  const senden = useCallback((zug: Omit<FernZug, "von">, nr: number) => {
    api.bestiarium.duellZug(z.current, id, { nr, art: zug.art, karte: zug.karte, ort: zug.ort, kniff: zug.kniff })
      .then(laden)
      .catch(() => setFehler(de ? "Dein Zug kam nicht beim Server an. Schließe das Duell und tritt neu bei." : "Your move did not reach the server. Close the duel and join again."));
  }, [id, laden, de]);

  const ende = (e: Ende) => {
    if (fertig.current || !p) return;
    fertig.current = true;
    if (e !== "aufgegeben") void api.bestiarium.duellEnde(z.current, id, kanonischesErgebnis(e, p.seite)).catch(() => undefined);
    onEnde(e, p.gegner.name);
  };

  if (!p) return <p className="text-sm text-muted">{de ? "Das Duell lädt …" : "Loading the duel …"}</p>;
  const g = p.gegner.name;
  if (p.status === "verfallen" || p.status === "abgelehnt") {
    return (
      <div className="card p-4 flex flex-col gap-3 text-sm">
        <p>{p.status === "abgelehnt" ? (de ? `Das Duell gegen ${g} findet nicht statt.` : `The duel against ${g} is off.`) : de ? `${g} ist nicht rechtzeitig gekommen.` : `${g} did not arrive in time.`}</p>
        <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={onSchliessen}>{de ? "Schließen" : "Close"}</button></div>
      </div>
    );
  }
  // Das Gegenüber hat den Sieg genommen, weil man selbst zu lange weg war (kein Aufgeben-Zug, das Brett weiß es nicht)
  const wegGenommen = p.status === "beendet" && !p.zuege.some(x => x.art === "aufgeben") && p.ergebnis && kanonischesErgebnis(p.ergebnis, p.seite) === "sieg1";
  if (fehler || !start) {
    return (
      <div className="card p-4 flex flex-col gap-3 text-sm">
        <p role={fehler ? "alert" : "status"}>{fehler ?? (de ? `Ihr seid beide da. Die Aufstellungen werden gemeldet … (${g})` : `You are both here. Line-ups are being sent … (${g})`)}</p>
        <div className="flex justify-end"><button className="btn-secondary" onClick={onSchliessen}>{de ? "Schließen" : "Close"}</button></div>
      </div>
    );
  }
  const meine = p.decks![p.seite], seine = p.decks![1 - p.seite];
  return (
    <>
      {wegGenommen && (
        <div className="card mb-2 p-3 flex items-center gap-3 text-sm" role="alert">
          <span className="flex-1">{de ? `Du warst zu lange weg: ${g} hat das Duell gewonnen.` : `You were away too long: ${g} won the duel.`}</span>
          <button className="btn-primary" onClick={() => { fertig.current = true; onEnde("sieg1", g); }}>{de ? "Schließen" : "Close"}</button>
        </div>
      )}
      <DuellBrett key={p.id} deck={meine.karten} gegnerDeck={seine.karten} gegnerName={g} sprache={sprache} studiert={meine.studiert} gegnerStudiert={seine.studiert}
        fern={{
          start, seite: p.seite, zuege: p.zuege, senden, gegnerWeg: p.gegner_weg,
          onWeg: () => { void api.bestiarium.duellWeg(z.current, id).then(() => { if (!fertig.current) { fertig.current = true; onEnde("weg", g); } }).catch(laden); },
        }}
        onEnde={ende} />
    </>
  );
}
