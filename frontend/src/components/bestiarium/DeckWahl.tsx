"use client";
/**
 * Deck zusammenstellen: zwölf eigene Karten bis zum Kartenlimit; wie viele Sterne es haben darf, wächst mit dem Fortschritt.
 * Das Deck ist der Vorschlag für jedes Duell: Vor dem Duell wählt man daraus (oder aus der ganzen Sammlung) die Aufstellung.
 */
import { useEffect, useState, type ReactNode } from "react";
import { karteMit, KLASSEN, t, texteLaden, type Karte, type Sprache, type WesenText } from "@/lib/bestiarium/daten";
import { DECK_KARTEN } from "@/lib/bestiarium/duell";
import { aktuellesDeck, besteDeck, eigeneKarten, eigenesDeckGueltig, kartenFuer } from "@/lib/bestiarium/deck";
import { aufstieg, fortschritt, GEBIETE_JE_STUFE, SCHRITTE, sterneMax, sterneVerdient, stufeVon, STUFEN } from "@/lib/bestiarium/stufen";
import type { Stand } from "@/lib/bestiarium/stand";
import { WesenKarte } from "./WesenKarte";
import { Ordner, ORDNUNG, ordne, type Ordnung } from "./Ordnung";
import { Fenster } from "./Begegnung";

export default function DeckWahl({ stand, sprache, setDeck }: { stand: Stand; sprache: Sprache; setDeck(d: string[]): void }) {
  const de = sprache === "de";
  const [ordnung, setOrdnung] = useState<Ordnung>(ORDNUNG);
  /** Karte in voller Größe (mit Hintergrundtext und der ganzen Fähigkeit) */
  const [gross, setGross] = useState<Karte | null>(null);
  const [texte, setTexte] = useState<WesenText | undefined>();
  useEffect(() => {
    if (!gross) { setTexte(undefined); return; }
    let an = true;
    texteLaden(gross.region).then(x => an && setTexte(x[gross.id]));
    return () => { an = false; };
  }, [gross]);
  const eigen = eigeneKarten(stand);
  const stufe = stufeVon(stand);
  const karten_n = kartenFuer(stand);
  const verdient = sterneVerdient(stand);
  const auf = aufstieg(stand);
  const fort = fortschritt(stand);
  const limit = fort.limit;
  const deck = (stand.deck ?? aktuellesDeck(stand) ?? []).filter(id => eigen.includes(id));
  const sterne = deck.reduce((n, id) => n + (karteMit(id)?.sterne ?? 0), 0);
  // Sterne richten sich nach der Größe des Decks (zwei je Karte, verdiente dazu)
  const max = sterneMax(stand, Math.max(DECK_KARTEN, Math.min(deck.length, karten_n)));
  const gueltig = eigenesDeckGueltig(stand, deck);
  const umschalten = (id: string) => setDeck(deck.includes(id) ? deck.filter(x => x !== id) : [...deck, id]);
  const karten = ordne(eigen.map(karteMit).filter((k): k is Karte => !!k), ordnung, sprache, deck);
  const NAME = {
    studiert: { de: "Karten studiert", en: "cards studied" }, starke: { de: "Siege über Wesen mit 2 oder 3 Sternen", en: "wins against 2- and 3-star creatures" },
  };

  // Erklärungen zum Daraufzeigen: wie man mehr Karten, mehr Sterne und die nächste Stufe bekommt
  const teilSterne = (a: "studiert" | "starke") => verdient.teile.find(x => x.art === a);
  const kartenTipp = de
    ? `Mehr Karten im Deck: Besiege Trainer aus den Gebieten deiner Stufe (${fort.leute} bisher). ${fort.naechste ? `Für die nächste Karte brauchst du insgesamt ${fort.naechste} (jede Karte kostet mehr als die vorige: ${SCHRITTE.join(", ")}).` : "Das Band ist voll."}${fort.voll && auf.naechste ? ` Für mehr besiege ${auf.fehlt} weitere Hüter und steig zur nächsten Stufe auf.` : ""}`
    : `More cards in the deck: beat trainers from the regions of your level (${fort.leute} so far). ${fort.naechste ? `The next card needs ${fort.naechste} in total (each card costs more than the last: ${SCHRITTE.join(", ")}).` : "The band is full."}${fort.voll && auf.naechste ? ` For more, beat ${auf.fehlt} more keepers and rise to the next level.` : ""}`;
  const sterneTipp = de
    ? `Mehr Sterne: Ein Deck darf zwei Sterne je Karte haben. Dazu kommt je 1 Stern für ${teilSterne("studiert")?.je ?? "?"} studierte Karten und für ${teilSterne("starke")?.je ?? "?"} Siege über Wesen mit 2 oder 3 Sternen (höchstens drei je Karte). Studiere also Karten im Sammelbuch und fordere starke Wesen heraus.`
    : `More stars: a deck may hold two stars per card. Add 1 star for every ${teilSterne("studiert")?.je ?? "?"} cards studied and every ${teilSterne("starke")?.je ?? "?"} wins against 2- or 3-star creatures (three per card at most). So study cards in the collection and challenge strong creatures.`;
  const stufeTipp = de
    ? `Stufe: Je ${GEBIETE_JE_STUFE} Gebiete gehören zu einer Stufe. Besiege den Hüter des dritten Gebiets, um aufzusteigen${auf.naechste ? ` (noch ${auf.fehlt} Hüter bis ${t(auf.naechste.name, sprache)})` : ""}. Dann darfst du mehr Karten an jeden Ort legen.`
    : `Level: every ${GEBIETE_JE_STUFE} regions make a level. Beat the keeper of the third region to level up${auf.naechste ? ` (${auf.fehlt} keeper${auf.fehlt === 1 ? "" : "s"} to ${t(auf.naechste.name, sprache)})` : ""}. Then you may place more cards at each place.`;
  const tipp = "cursor-help underline decoration-dotted decoration-muted underline-offset-2";
  // Fortschritt bis zur nächsten Karte (Trainer der Stufe, Staffel SCHRITTE) und bis zum nächsten Stern (studiert / Siege über starke Wesen)
  const vorige = [0, ...SCHRITTE].filter(n => n <= fort.leute).pop() ?? 0;
  const kartenBalken: Fortschritt = fort.naechste
    ? { wert: fort.leute - vorige, max: fort.naechste - vorige, rechts: `${fort.leute}/${fort.naechste}`, titel: de ? "Nächste Karte: Trainer besiegt" : "Next card: trainers beaten", farbe: "#2563eb" }
    : { wert: 1, max: 1, rechts: de ? "Band voll" : "band full", titel: de ? "Nächste Karte" : "Next card", farbe: "#16a34a" };
  const sternBalken: Fortschritt[] = verdient.teile.map(tl => ({
    wert: tl.hat % tl.je, max: tl.je, rechts: `${tl.hat % tl.je}/${tl.je}`, farbe: "#f59e0b",
    titel: tl.art === "studiert" ? (de ? "Stern: Karten studiert" : "Star: cards studied") : (de ? "Stern: Siege über starke Wesen" : "Star: wins over strong creatures"),
  }));
  const naechsterStern = sternBalken.reduce((a, b) => (b.wert / b.max > a.wert / a.max ? b : a), sternBalken[0]);
  const dreiProKarte = sterne >= Math.min(deck.length, karten_n) * 3;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm">
          🎖️ <TippFeld tipp={<p>{stufeTipp}</p>}><b className={tipp}>{t(stufe.name, sprache)}</b></TippFeld> ({de ? "Stufe" : "level"} {stufe.nr}) · <TippFeld tipp={<><p>{kartenTipp}</p><Balken {...kartenBalken} /></>}><span className={tipp}>🃏 <b className={deck.length >= DECK_KARTEN && deck.length <= karten_n ? "text-ok" : "text-bad"}>{deck.length}</b>/{karten_n} {de ? "Karten" : "cards"}</span></TippFeld>{karten_n > DECK_KARTEN && <span className="text-muted"> ({de ? `mindestens ${DECK_KARTEN}` : `at least ${DECK_KARTEN}`})</span>} ·
          {" "}<TippFeld tipp={<><p>{sterneTipp}</p>{sternBalken.map(b => <Balken key={b.titel} {...b} />)}</>}><span className={tipp}>★ <b className={sterne > max ? "text-bad" : ""}>{sterne}</b>/{max} {de ? "Sterne" : "stars"}</span></TippFeld>
        </p>
        {/* zwei Balken: bis zur nächsten Karte und bis zum nächsten Stern */}
        <div className="flex gap-3" aria-label={de ? "Fortschritt" : "Progress"}>
          <Balken {...kartenBalken} kurz titel={de ? "🃏 nächste Karte" : "🃏 next card"} />
          <Balken {...naechsterStern} kurz titel={dreiProKarte ? (de ? "★ Höchstwert" : "★ maximum") : de ? "★ nächster Stern" : "★ next star"} />
        </div>
        <button className="btn-secondary" onClick={() => setDeck(besteDeck(eigen, undefined, sterneMax(stand, karten_n), karten_n))}>✨ {de ? "Automatisch" : "Automatic"}</button>
        {!gueltig && (
          <span className="text-sm text-bad">
            {eigen.length < DECK_KARTEN
              ? (de ? `Du brauchst ${DECK_KARTEN} Karten. Gewinne mehr Begegnungen!` : `You need ${DECK_KARTEN} cards. Win more encounters!`)
              : deck.length > karten_n ? (de ? `Zu viele Karten: höchstens ${karten_n}.` : `Too many cards: at most ${karten_n}.`)
              : deck.length < DECK_KARTEN ? (de ? `Zu wenige Karten: mindestens ${DECK_KARTEN}. Bis dahin spielst du mit dem automatischen Deck.` : `Too few cards: at least ${DECK_KARTEN}. Until then you play with the automatic deck.`)
              : (de ? `Zu viele Sterne: höchstens ${max} bei ${deck.length} Karten. Bis dahin spielst du mit dem automatischen Deck.` : `Too many stars: at most ${max} with ${deck.length} cards. Until then you play with the automatic deck.`)}
          </span>
        )}
      </div>
      <details className="card p-2 text-sm">
        <summary className="cursor-pointer">
          ⭐ {de ? `Stufe ${stufe.nr}: Kartenlimit ${limit} (von ${stufe.karten} bis ${stufe.kartenMax}), Sterne ${sterneMax(stand, karten_n)}` : `Level ${stufe.nr}: card limit ${limit} (from ${stufe.karten} to ${stufe.kartenMax}), stars ${sterneMax(stand, karten_n)}`}
          {auf.naechste && <span className="text-muted"> · {de ? `noch ${auf.fehlt} Hüter bis ${t(auf.naechste.name, sprache)}` : `${auf.fehlt} keeper${auf.fehlt === 1 ? "" : "s"} to ${t(auf.naechste.name, sprache)}`}</span>}
        </summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <div>
            <b>🃏 {de ? "Kartenlimit" : "Card limit"}</b>
            <p className="text-muted">{de ? `Deine Stufe beginnt bei ${stufe.karten} Karten. Besiegst du Trainer aus den Gebieten dieser Stufe, steigt das Limit bis ${stufe.kartenMax}, aber jede Karte kostet mehr: insgesamt ${SCHRITTE.join(", ")} Trainer. Trainer anderer Stufen zählen hier nicht.` : `Your level starts at ${stufe.karten} cards. Beating trainers from the regions of this level raises the limit up to ${stufe.kartenMax}, but each card costs more: ${SCHRITTE.join(", ")} trainers in total. Trainers of other levels do not count here.`}</p>
            <ul className="mt-1">
              <li>🎓 <b>{fort.leute}</b> {de ? "Trainer dieser Stufe besiegt" : "trainers of this level beaten"}{fort.naechste ? <span className="text-muted"> ({de ? `nächste Karte bei ${fort.naechste}` : `next card at ${fort.naechste}`})</span> : null}</li>
              <li>🛡️ <b>{fort.hueter}</b> {de ? "Hüter besiegt" : "keepers beaten"}</li>
              <li>🃏 {stufe.karten} + {limit - stufe.karten} → <b>{limit}</b>{fort.voll && auf.naechste && <span className="text-muted"> ({de ? "voll: Mehr geht erst auf der nächsten Stufe" : "full: more only at the next level"})</span>}</li>
            </ul>
            <b className="mt-2 block">🎖️ {de ? "Stufe" : "Level"}</b>
            <p className="text-muted">{de ? `Je ${GEBIETE_JE_STUFE} Gebiete gehören zu einer Stufe: Der Hüter des dritten Gebiets hebt dich auf die nächste. Dann darfst du eine Karte mehr an jeden Ort legen, und das Limit wächst weiter.` : `Every ${GEBIETE_JE_STUFE} regions make a level: the keeper of the third region lifts you to the next. Then you may play one more card at each place, and the limit keeps growing.`}</p>
            <p className="mt-1 text-muted">{STUFEN.map(s => `${s.nr}: ${s.karten === s.kartenMax ? s.karten : `${s.karten}–${s.kartenMax}`} ${de ? "Karten" : "cards"}, ${s.proOrt} ${de ? "je Ort" : "per place"} (${s.ab}+ 🛡️)`).join(" · ")}</p>
          </div>
          <div>
            <b>★ {de ? "Sterne" : "Stars"}</b>
            <p className="text-muted">{de ? "Ein Deck darf zwei Sterne je Karte haben. Verdiente Sterne kommen dazu, bis höchstens drei je Karte." : "A deck may hold two stars per card. Earned stars are added, up to three per card at most."}</p>
            <ul className="mt-1">
              {verdient.teile.map(tl => {
                const rest = tl.je - (tl.hat % tl.je);
                return (
                  <li key={tl.art}>
                    <b>+{tl.sterne} ★</b> · {tl.hat} {NAME[tl.art][sprache]}
                    <span className="text-muted"> ({de ? `noch ${rest} bis zum nächsten Stern` : `${rest} more for the next star`})</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-1 text-muted">{de ? "Studierte Karten zählen im Duell am Ort ihres höchsten Werts +1." : "Studied cards count +1 in duels at the place of their highest stat."}</p>
          </div>
        </div>
      </details>
      <p className="text-sm text-muted">
        {de ? "Klick eine Karte an, um sie ins Deck zu nehmen oder herauszulegen. Starke Karten kosten mehr Sterne: Mische Klassen und Werte, damit jeder Ort etwas hat. Vor jedem Duell wählst du daraus deine Aufstellung: so viele Karten, wie für ein faires Duell antreten."
          : "Click a card to add it to your deck or take it out. Strong cards cost more stars: mix classes and stats so every place has something. Before each duel you choose your line-up from it: as many cards as play in a fair match."}
      </p>
      <Ordner ordnung={ordnung} setOrdnung={setOrdnung} sprache={sprache} mitDeck />
      <div className="grid gap-3 justify-items-center" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(196px, 1fr))" }}>
        {karten.map(k => {
          const drin = deck.includes(k.id);
          return (
            <div key={k.id} className={`relative rounded-2xl transition-opacity ${drin ? "" : "opacity-55"}`}>
              <WesenKarte karte={k} stufe={stand.karten[k.id]} sprache={sprache} onClick={() => umschalten(k.id)} />
              <button type="button" onClick={() => setGross(k)} className="absolute bottom-1.5 right-1.5 z-10 size-6 grid place-items-center rounded-full bg-surface/90 text-xs shadow border border-line hover:bg-surface-hover"
                title={de ? "Ganze Karte ansehen" : "View full card"} aria-label={de ? `${t(k.name, sprache)} in voller Größe` : `${t(k.name, sprache)} full size`}>🔍</button>
              {drin && <span className="absolute -top-2 -right-2 rounded-full bg-accent text-accent-fg px-2 text-xs font-bold shadow">✓</span>}
            </div>
          );
        })}
      </div>
      {gross && (
        <Fenster titel={t(gross.name, sprache)} onSchliessen={() => setGross(null)}>
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <div className="flex justify-center w-full sm:w-auto">
              <WesenKarte karte={gross} stufe={stand.karten[gross.id]} sprache={sprache} hintergrund={texte?.hintergrund} spur={texte?.spur} gross />
            </div>
            <div className="flex-1 min-w-0 text-sm flex flex-col gap-2">
              <p><b style={{ color: KLASSEN[gross.klasse].farbe }}>{KLASSEN[gross.klasse].icon} {t(KLASSEN[gross.klasse].faehigkeit, sprache)}</b></p>
              <p>{t(KLASSEN[gross.klasse].regel, sprache)}</p>
              {texte?.hintergrund && <p className="text-muted">{t(texte.hintergrund, sprache)}</p>}
              <button className="btn-primary self-start" onClick={() => { umschalten(gross.id); setGross(null); }}>{deck.includes(gross.id) ? (de ? "Aus dem Deck nehmen" : "Take out of deck") : (de ? "Ins Deck nehmen" : "Add to deck")}</button>
            </div>
          </div>
          <div className="flex justify-end"><button className="btn-secondary" onClick={() => setGross(null)}>{de ? "Schließen" : "Close"}</button></div>
        </Fenster>
      )}
      {karten.length === 0 && <p className="text-sm text-muted">{de ? "Keine Karte passt zu diesem Filter." : "No card matches this filter."}</p>}
    </div>
  );
}

interface Fortschritt { wert: number; max: number; rechts: string; titel: string; farbe: string }
/** Fortschrittsbalken mit Beschriftung links und Stand rechts; kurz: schmale Ausführung für die Kopfzeile */
function Balken({ wert, max, rechts, titel, farbe, kurz }: Fortschritt & { kurz?: boolean }) {
  const p = max > 0 ? Math.max(0, Math.min(1, wert / max)) : 1;
  return (
    <div className={kurz ? "w-32 text-[11px] leading-tight" : "mt-2"}>
      <div className="mb-0.5 flex items-baseline justify-between gap-2"><span className="truncate text-muted">{titel}</span><b className="tabular-nums">{rechts}</b></div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-hover" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={wert} aria-label={titel}>
        <div className="h-full rounded-full transition-[width]" style={{ width: `${p * 100}%`, background: farbe }} />
      </div>
    </div>
  );
}
/** Erklärung beim Daraufzeigen (oder Fokussieren): eine Karte unter dem Text statt des schmalen Browser-Tooltips */
function TippFeld({ tipp, children }: { tipp: ReactNode; children: ReactNode }) {
  return (
    <span className="group relative inline-block" tabIndex={0}>
      {children}
      <span role="tooltip" className="pointer-events-none absolute left-0 top-full z-30 mt-1 hidden w-72 rounded-xl border border-line bg-surface p-3 text-xs font-normal leading-snug text-fg shadow-xl group-hover:block group-focus-within:block">{tipp}</span>
    </span>
  );
}
