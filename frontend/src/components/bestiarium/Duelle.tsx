"use client";
/**
 * Duelle gegeneinander (Server: api/routers/bestiarium.py, »Duelle gegeneinander«).
 * - Reiter »Duelle«: auf die Liste setzen, abmelden, jemanden direkt fordern.
 * - DuellRuf: das Band über allem, sobald ein Gegenüber gefunden ist. Beide haben DUELL_FRIST (2 Minuten) zum Beitreten;
 *   wer gerade in einem Kampf steckt, beendet ihn erst (die Uhr läuft weiter und ist zu sehen).
 */
import { useEffect, useMemo, useState } from "react";
import type { Sprache } from "@/lib/bestiarium/daten";
import type { BestiariumPartie } from "@/lib/api";
import type { GeteilteWelt } from "./geteilteWelt";

const minSek = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
/** Stufenspanne beim Warten (wie der Server: eine Stufe sofort, je 30 Sekunden eine mehr, höchstens vier) */
const spanne = (wartet: number) => Math.min(4, 1 + Math.floor(wartet / 30));

/** Restsekunden, die ohne neue Abfrage weiterzählen */
function useRest(rest: number, schluessel: unknown): number {
  const ende = useMemo(() => Date.now() + rest * 1000, [rest, schluessel]); // eslint-disable-line react-hooks/exhaustive-deps
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setJetzt(Date.now()), 500); return () => clearInterval(t); }, []);
  return Math.max(0, Math.ceil((ende - jetzt) / 1000));
}

export default function Duelle({ geteilt, sprache, stufe, groesse }: {
  geteilt: GeteilteWelt; sprache: Sprache; stufe: number;
  /** Karten im eigenen Deck; null: kein gültiges Deck, dann geht es nicht */ groesse: number | null;
}) {
  const de = sprache === "de";
  const [meldung, setMeldung] = useState<string | null>(null);
  // Beim Öffnen des Reiters die Liste gleich frisch holen, nicht erst beim nächsten Takt
  const { laden } = geteilt;
  useEffect(() => { void laden(); }, [laden]);
  if (!geteilt.aktiv) {
    return <p className="text-sm text-muted">{de ? "Duelle gegen andere brauchen ein Konto oder den Code/QR deiner Lehrkraft: Dann siehst du hier, wer gerade ein Duell sucht." : "Duels against others need an account or your teacher's code/QR: then you see who is looking for a duel."}</p>;
  }
  const stand = geteilt.welt.duell;
  if (!stand) return <p className="text-sm text-muted">{de ? "Die Duell-Liste lädt …" : "Loading the duel list …"}</p>;
  const ich = stand.liste.find(x => x.meins);
  const andere = stand.liste.filter(x => !x.meins);
  const offen = stand.partie;
  const geht = groesse !== null && !offen;
  const fehler = (de_: string, en: string) => setMeldung(de ? de_ : en);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {de ? "Setz dich auf die Liste, dann sucht das Spiel jemanden mit ähnlicher Stufe für dich. Je länger du wartest, desto weiter darf die Stufe auseinanderliegen. Ist jemand gefunden, bekommt ihr beide eine Nachricht und habt 2 Minuten zum Beitreten. Du kannst auch direkt jemanden fordern. Beide spielen mit gleich vielen Karten aus ihrem Deck; die Orte lost das Spiel."
          : "Put yourself on the list and the game looks for someone with a similar level. The longer you wait, the wider the level range. Once someone is found, you both get a message and have 2 minutes to join. You can also challenge someone directly. Both play the same number of cards from their deck; the places are drawn at random."}
      </p>
      {geteilt.getrennt && <p className="text-sm font-semibold text-bad" role="alert">{de ? "Der Server antwortet gerade nicht. Meldungen über gefundene Duelle kommen so nicht an." : "The server is not answering right now. Messages about duels found will not arrive."}</p>}
      {meldung && <p className="text-sm font-semibold" role="status">{meldung}</p>}

      <section className="card p-3 flex flex-wrap items-center gap-3 text-sm">
        {offen ? (
          <span>⚔️ {de ? `Du hast ein Duell gegen ${offen.gegner.name} offen: Schau ins Band oben.` : `You have a duel against ${offen.gegner.name} open: see the banner at the top.`}</span>
        ) : ich ? (
          <>
            <span className="animate-pulse">⏳</span>
            <span>{de ? `Du stehst auf der Liste (Stufe ${ich.stufe}). Gesucht wird gerade bis ${spanne(ich.wartet)} ${spanne(ich.wartet) === 1 ? "Stufe" : "Stufen"} Abstand.` : `You are on the list (level ${ich.stufe}). Currently searching up to ${spanne(ich.wartet)} level${spanne(ich.wartet) === 1 ? "" : "s"} apart.`}</span>
            <button className="btn-secondary ml-auto" onClick={() => geteilt.duell.abmelden()}>{de ? "Von der Liste" : "Leave the list"}</button>
          </>
        ) : (
          <>
            <span>{groesse === null ? (de ? "Stell erst im Reiter »Sammlung & Deck« ein gültiges Deck zusammen." : "First build a valid deck in the “Cards & deck” tab.")
              : de ? `Du trittst mit Stufe ${stufe} und deinem Deck (${groesse} Karten) an.` : `You enter with level ${stufe} and your deck (${groesse} cards).`}</span>
            <button className="btn-primary ml-auto" disabled={!geht}
              onClick={async () => { if (!(await geteilt.duell.anmelden(stufe))) fehler("Das hat nicht geklappt. Versuch es gleich noch einmal.", "That did not work. Try again in a moment."); }}>
              ⚔️ {de ? "Auf die Liste" : "Join the list"}
            </button>
          </>
        )}
      </section>

      <section>
        <h3 className="font-bold mb-1">📜 {de ? "Wer sucht ein Duell" : "Who is looking for a duel"}</h3>
        {andere.length === 0 ? <p className="text-sm text-muted">{de ? "Gerade niemand außer dir." : "Nobody else right now."}</p> : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {andere.map(x => (
              <li key={x.id} className="card p-2 flex items-center gap-2 text-sm">
                <b>{x.name}</b>
                <span className="text-muted">{de ? `Stufe ${x.stufe}` : `Level ${x.stufe}`} · {de ? "wartet" : "waiting"} {minSek(x.wartet)}</span>
                <button className="btn-secondary ml-auto" disabled={!geht}
                  onClick={async () => { if (!(await geteilt.duell.fordern(x.id, stufe))) fehler(`${x.name} ist nicht mehr frei.`, `${x.name} is no longer available.`); }}>
                  {de ? "Fordern" : "Challenge"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/**
 * Das Band, sobald ein Gegenüber gefunden ist: über allem, mit Uhr. `belegt`: Man steckt in einem anderen Kampf und muss ihn
 * erst beenden. Nach dem Beitreten wartet man auf die andere Seite; sind beide da, öffnet Bestiarium.tsx das Duell.
 */
export function DuellRuf({ partie, geteilt, sprache, belegt, groesse, onOeffnen }: {
  partie: BestiariumPartie; geteilt: GeteilteWelt; sprache: Sprache; belegt: boolean; groesse: number | null; onOeffnen(): void;
}) {
  const de = sprache === "de";
  const rest = useRest(partie.rest, `${partie.id}:${partie.status}:${partie.rest}`);
  const [laeuft, setLaeuft] = useState(false);
  const g = partie.gegner;
  const beitreten = async () => {
    if (groesse === null) return;
    setLaeuft(true);
    const r = await geteilt.duell.beitreten(partie.id, groesse);
    setLaeuft(false);
    if (r && r.status !== "angefragt") onOeffnen();
  };
  const bereit = partie.status === "aufstellung" || partie.status === "laeuft";
  return (
    <div role="alert" className="fixed left-1/2 top-3 z-[60] w-[min(36rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-2xl border-2 border-accent bg-surface p-3 shadow-2xl">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-2xl" aria-hidden>⚔️</span>
        <span className="min-w-0 flex-1">
          {bereit
            ? <b>{de ? `Das Duell gegen ${g.name} beginnt.` : `The duel against ${g.name} is starting.`}</b>
            : <><b>{de ? `Duell gefunden: ${g.name}` : `Duel found: ${g.name}`}</b> <span className="text-muted">({de ? "Stufe" : "level"} {g.stufe})</span></>}
          <span className="block text-xs text-muted">
            {bereit ? (de ? "Öffne es, sobald du bereit bist." : "Open it when you are ready.")
              : partie.ich_da ? (g.da ? "" : de ? `Du bist bereit. Warte auf ${g.name} …` : `You are ready. Waiting for ${g.name} …`)
              : belegt ? (de ? "Beende erst deinen laufenden Kampf, dann tritt bei." : "Finish your current fight first, then join.")
              : g.da ? (de ? `${g.name} ist schon bereit.` : `${g.name} is already ready.`) : de ? "Tritt bei, bevor die Zeit um ist." : "Join before time runs out."}
          </span>
        </span>
        {!bereit && <span className={`tabular-nums font-bold ${rest <= 20 ? "text-bad" : ""}`} aria-label={de ? `noch ${rest} Sekunden` : `${rest} seconds left`}>⏱ {minSek(rest)}</span>}
        {bereit ? <button className="btn-primary" disabled={belegt} onClick={onOeffnen}>{de ? "Zum Duell" : "Go to duel"}</button>
          : !partie.ich_da && <button className="btn-primary" disabled={belegt || laeuft || groesse === null} onClick={beitreten}>{de ? "Beitreten" : "Join"}</button>}
        {!bereit && <button className="btn-secondary" onClick={() => geteilt.duell.ablehnen(partie.id)}>{partie.ich_da ? (de ? "Abbrechen" : "Cancel") : de ? "Ablehnen" : "Decline"}</button>}
      </div>
    </div>
  );
}
