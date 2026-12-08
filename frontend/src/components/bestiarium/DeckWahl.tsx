"use client";
/** Deck für das Duell zusammenstellen: 12 eigene Karten, höchstens 24 Sterne. */
import { karteMit, t, type Sprache } from "@/lib/bestiarium/daten";
import { DECK_KARTEN, DECK_STERNE, deckGueltig } from "@/lib/bestiarium/duell";
import { aktuellesDeck, besteDeck, eigeneKarten } from "@/lib/bestiarium/deck";
import type { Stand } from "@/lib/bestiarium/stand";
import { WesenKarte } from "./WesenKarte";

export default function DeckWahl({ stand, sprache, setDeck }: { stand: Stand; sprache: Sprache; setDeck(d: string[]): void }) {
  const de = sprache === "de";
  const eigen = eigeneKarten(stand).sort((a, b) => t(karteMit(a)?.name, sprache).localeCompare(t(karteMit(b)?.name, sprache)));
  const deck = (stand.deck ?? aktuellesDeck(stand) ?? []).filter(id => eigen.includes(id));
  const sterne = deck.reduce((n, id) => n + (karteMit(id)?.sterne ?? 0), 0);
  const gueltig = deckGueltig(deck);
  const umschalten = (id: string) => setDeck(deck.includes(id) ? deck.filter(x => x !== id) : [...deck, id]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm">
          🃏 <b className={deck.length === DECK_KARTEN ? "text-ok" : ""}>{deck.length}</b>/{DECK_KARTEN} {de ? "Karten" : "cards"} ·
          {" "}★ <b className={sterne > DECK_STERNE ? "text-bad" : ""}>{sterne}</b>/{DECK_STERNE} {de ? "Sterne" : "stars"}
        </p>
        <button className="btn-secondary" onClick={() => setDeck(besteDeck(eigen))}>✨ {de ? "Automatisch" : "Automatic"}</button>
        {!gueltig && (
          <span className="text-sm text-bad">
            {eigen.length < DECK_KARTEN
              ? (de ? `Du brauchst ${DECK_KARTEN} Karten. Gewinne mehr Begegnungen!` : `You need ${DECK_KARTEN} cards. Win more encounters!`)
              : (de ? "Bis dahin spielst du mit dem automatischen Deck." : "Until then you play with the automatic deck.")}
          </span>
        )}
      </div>
      <p className="text-sm text-muted">
        {de ? "Klick eine Karte an, um sie ins Deck zu nehmen oder herauszulegen. Starke Karten kosten mehr Sterne: Mische Klassen und Werte, damit jeder Ort etwas hat."
          : "Click a card to add it to your deck or take it out. Strong cards cost more stars: mix classes and stats so every place has something."}
      </p>
      <div className="grid gap-3 justify-items-center" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(176px, 1fr))" }}>
        {eigen.map(id => {
          const k = karteMit(id)!;
          const drin = deck.includes(id);
          return (
            <div key={id} className={`relative rounded-2xl transition-opacity ${drin ? "" : "opacity-55"}`}>
              <WesenKarte karte={k} stufe={stand.karten[id]} sprache={sprache} onClick={() => umschalten(id)} />
              {drin && <span className="absolute -top-2 -right-2 rounded-full bg-accent text-accent-fg px-2 text-xs font-bold shadow">✓</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
