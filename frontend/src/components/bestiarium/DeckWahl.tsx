"use client";
/** Deck für das Duell zusammenstellen: 12 eigene Karten; wie viele Sterne es haben darf, wächst mit dem Fortschritt. */
import { useState } from "react";
import { karteMit, type Karte, type Sprache } from "@/lib/bestiarium/daten";
import { DECK_KARTEN, DECK_STERNE, deckGueltig } from "@/lib/bestiarium/duell";
import { aktuellesDeck, besteDeck, deckSterne, eigeneKarten, STERNE_MEHR } from "@/lib/bestiarium/deck";
import type { Stand } from "@/lib/bestiarium/stand";
import { WesenKarte } from "./WesenKarte";
import { Ordner, ORDNUNG, ordne, type Ordnung } from "./Ordnung";

export default function DeckWahl({ stand, sprache, setDeck }: { stand: Stand; sprache: Sprache; setDeck(d: string[]): void }) {
  const de = sprache === "de";
  const [ordnung, setOrdnung] = useState<Ordnung>(ORDNUNG);
  const eigen = eigeneKarten(stand);
  const fortschritt = deckSterne(stand);
  const max = fortschritt.max;
  const deck = (stand.deck ?? aktuellesDeck(stand) ?? []).filter(id => eigen.includes(id));
  const sterne = deck.reduce((n, id) => n + (karteMit(id)?.sterne ?? 0), 0);
  const gueltig = deckGueltig(deck, max);
  const umschalten = (id: string) => setDeck(deck.includes(id) ? deck.filter(x => x !== id) : [...deck, id]);
  const karten = ordne(eigen.map(karteMit).filter((k): k is Karte => !!k), ordnung, sprache, deck);
  const NAME = {
    hueter: { de: "Hüter besiegt (je +2)", en: "keepers beaten (+2 each)" }, siege: { de: "Duelle gewonnen", en: "duels won" },
    studiert: { de: "Karten studiert", en: "cards studied" }, gesammelt: { de: "Karten gesammelt", en: "cards collected" },
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm">
          🃏 <b className={deck.length === DECK_KARTEN ? "text-ok" : ""}>{deck.length}</b>/{DECK_KARTEN} {de ? "Karten" : "cards"} ·
          {" "}★ <b className={sterne > max ? "text-bad" : ""}>{sterne}</b>/{max} {de ? "Sterne" : "stars"}
        </p>
        <button className="btn-secondary" onClick={() => setDeck(besteDeck(eigen, undefined, max))}>✨ {de ? "Automatisch" : "Automatic"}</button>
        {!gueltig && (
          <span className="text-sm text-bad">
            {eigen.length < DECK_KARTEN
              ? (de ? `Du brauchst ${DECK_KARTEN} Karten. Gewinne mehr Begegnungen!` : `You need ${DECK_KARTEN} cards. Win more encounters!`)
              : (de ? "Bis dahin spielst du mit dem automatischen Deck." : "Until then you play with the automatic deck.")}
          </span>
        )}
      </div>
      <details className="card p-2 text-sm">
        <summary className="cursor-pointer">
          ★ {de ? `Dein Deck darf ${max} Sterne haben (am Anfang ${DECK_STERNE}). So bekommst du mehr:` : `Your deck may hold ${max} stars (${DECK_STERNE} at the start). How to earn more:`}
        </summary>
        <ul className="mt-1 grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
          {fortschritt.teile.map(tl => {
            const rest = tl.je - (tl.hat % tl.je);
            return (
              <li key={tl.art}>
                <b>+{tl.sterne} ★</b> · {tl.hat} {NAME[tl.art][sprache]}
                {tl.je > 1 && <span className="text-muted"> ({de ? `noch ${rest} bis zum nächsten Stern` : `${rest} more for the next star`})</span>}
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-muted">{de ? `Höchstens ${DECK_STERNE + STERNE_MEHR} Sterne. Studierte Karten zählen im Duell am Ort ihres höchsten Werts +1.` : `At most ${DECK_STERNE + STERNE_MEHR} stars. Studied cards count +1 in duels at the place of their highest stat.`}</p>
      </details>
      <p className="text-sm text-muted">
        {de ? "Klick eine Karte an, um sie ins Deck zu nehmen oder herauszulegen. Starke Karten kosten mehr Sterne: Mische Klassen und Werte, damit jeder Ort etwas hat."
          : "Click a card to add it to your deck or take it out. Strong cards cost more stars: mix classes and stats so every place has something."}
      </p>
      <Ordner ordnung={ordnung} setOrdnung={setOrdnung} sprache={sprache} mitDeck />
      <div className="grid gap-3 justify-items-center" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(196px, 1fr))" }}>
        {karten.map(k => {
          const drin = deck.includes(k.id);
          return (
            <div key={k.id} className={`relative rounded-2xl transition-opacity ${drin ? "" : "opacity-55"}`}>
              <WesenKarte karte={k} stufe={stand.karten[k.id]} sprache={sprache} onClick={() => umschalten(k.id)} />
              {drin && <span className="absolute -top-2 -right-2 rounded-full bg-accent text-accent-fg px-2 text-xs font-bold shadow">✓</span>}
            </div>
          );
        })}
      </div>
      {karten.length === 0 && <p className="text-sm text-muted">{de ? "Keine Karte passt zu diesem Filter." : "No card matches this filter."}</p>}
    </div>
  );
}
