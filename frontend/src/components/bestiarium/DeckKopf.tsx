"use client";
/**
 * Kopf der Deck-Ansicht: zwölf eigene Karten bis zum Kartenlimit; wie viele Sterne das Deck haben darf, wächst mit dem Fortschritt.
 * Das Deck ist der Vorschlag für jedes Duell: Vor dem Duell wählt man daraus (oder aus der ganzen Sammlung) die Aufstellung.
 */
import { useEffect, useState, type ReactNode } from "react";
import { karteMit, t, type Sprache } from "@/lib/bestiarium/daten";
import { DECK_KARTEN } from "@/lib/bestiarium/duell";
import { HUETER_RANG } from "@/lib/bestiarium/gegner";
import { aktuellesDeck, besteDeck, deckMin, eigeneKarten, eigenesDeckGueltig, kartenFuer } from "@/lib/bestiarium/deck";
import { aufstieg, dreiMax, fortschritt, naechsterHueter, GEBIETE_JE_STUFE, SCHRITTE, sterneMax, sterneVerdient, stufeVon, STUFEN } from "@/lib/bestiarium/stufen";
import type { Stand, Vorlage } from "@/lib/bestiarium/stand";
import { klang } from "@/lib/bestiarium/klang";

/** Was man beim letzten Öffnen dieses Decks gesehen hat: Die Balken laufen von dort aus weiter */
const GESEHEN = "bestiarium.kartenFortschritt";


/** Das eigene Deck als Liste von Kennungen: das gewählte oder das automatische, nur mit Karten, die man hat */
export function deckVon(stand: Stand): string[] {
  const eigen = eigeneKarten(stand);
  return (stand.deck ?? aktuellesDeck(stand) ?? []).filter(id => eigen.includes(id));
}

/** Kopf der Deck-Ansicht: Stufe, Karten, Sterne, Fortschrittsbalken, Hinweise. Die Karten selbst stehen im gemeinsamen Raster (Sammelbuch.tsx). */
export default function DeckKopf({ stand, sprache, setDeck, setVorlagen }: { stand: Stand; sprache: Sprache; setDeck(d: string[]): void; setVorlagen(v: Vorlage[]): void }) {
  const [vorlageName, setVorlageName] = useState<string | null>(null);
  const de = sprache === "de";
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
  /** so viele Sterne wären bei vollem Kartenlimit erlaubt: zeigt, dass die Grenze mit dem Deck wächst */
  const potenzial = sterneMax(stand, karten_n);
  const dreier = deck.filter(id => karteMit(id)?.sterne === 3).length;
  const NAME = {
    studiert: { de: "Karten studiert", en: "cards studied" }, starke: { de: "Siege über Wesen mit 2 oder 3 Sternen", en: "wins against 2- and 3-star creatures" },
  };

  // Erklärungen zum Daraufzeigen: wie man mehr Karten, mehr Sterne und die nächste Stufe bekommt
  const teilSterne = (a: "studiert" | "starke") => verdient.teile.find(x => x.art === a);
  const kartenTipp = de
    ? `Mehr Karten im Deck: Besiege Trainer aus den Gebieten deiner Stufe (${fort.leute} bisher). ${fort.naechste ? `Für die nächste Karte brauchst du insgesamt ${fort.naechste} (jede Karte kostet mehr als die vorige: ${SCHRITTE.join(", ")}).` : "Das Band ist voll."}${fort.voll && auf.naechste ? ` Für mehr besiege ${auf.fehlt} weitere Hüter und steig zur nächsten Stufe auf.` : ""}`
    : `More cards in the deck: beat trainers from the regions of your level (${fort.leute} so far). ${fort.naechste ? `The next card needs ${fort.naechste} in total (each card costs more than the last: ${SCHRITTE.join(", ")}).` : "The band is full."}${fort.voll && auf.naechste ? ` For more, beat ${auf.fehlt} more keepers and rise to the next level.` : ""}`;
  const sterneTipp = de
    ? `Mehr Sterne: Ein Deck darf zwei Sterne je Karte haben. Dazu kommt je 1 Stern für ${teilSterne("studiert")?.je ?? "?"} studierte Karten und für ${teilSterne("starke")?.je ?? "?"} Siege über Wesen mit 2 oder 3 Sternen, aber nie über ${stufe.sterneSchnitt} Sterne je Karte im Schnitt auf deiner Stufe (Stufe 5: drei). Dreisterne-Karten: höchstens ${Number.isFinite(stufe.dreiMax) ? stufe.dreiMax : "beliebig viele"} im Deck. Du brauchst also auch Karten mit weniger Sternen. Die blasse Zahl in Klammern ist die Grenze bei vollem Kartenlimit: Sie wächst mit der Deckgröße.`
    : `More stars: a deck may hold two stars per card. Add 1 star for every ${teilSterne("studiert")?.je ?? "?"} cards studied and every ${teilSterne("starke")?.je ?? "?"} wins against 2- or 3-star creatures, but never above an average of ${stufe.sterneSchnitt} stars per card at your level (level 5: three). Three-star cards: at most ${Number.isFinite(stufe.dreiMax) ? stufe.dreiMax : "any number"} in the deck. So you need cards with fewer stars, too. The faded number in brackets is the limit at your full card limit: it grows with deck size.`;
  const stufeTipp = de
    ? `Stufe: Je ${GEBIETE_JE_STUFE} Gebiete gehören zu einer Stufe. Besiege den Hüter des dritten Gebiets, um aufzusteigen${auf.naechste ? ` (noch ${auf.fehlt} Hüter bis ${t(auf.naechste.name, sprache)})` : ""}. Dann darfst du mehr Karten an jeden Ort legen.`
    : `Level: every ${GEBIETE_JE_STUFE} regions make a level. Beat the keeper of the third region to level up${auf.naechste ? ` (${auf.fehlt} keeper${auf.fehlt === 1 ? "" : "s"} to ${t(auf.naechste.name, sprache)})` : ""}. Then you may place more cards at each place.`;
  const hueterHin = naechsterHueter(stand, r => HUETER_RANG[r] ?? 3);
  const tipp = "cursor-help underline decoration-dotted decoration-muted underline-offset-2";
  // Fortschritt bis zur nächsten Karte (Trainer der Stufe, Staffel SCHRITTE) und bis zum nächsten Stern (studiert / Siege über starke Wesen)
  // Der Balken läuft von 0 bis zur nächsten Karte, in so vielen Segmenten, wie Trainer dafür nötig sind
  const kartenBalken: Fortschritt = fort.naechste
    ? { wert: fort.leute, max: fort.naechste, rechts: `${fort.leute}/${fort.naechste}`, titel: de ? "Nächste Karte: Trainer besiegt" : "Next card: trainers beaten", farbe: "#2563eb" }
    : { wert: 1, max: 1, rechts: de ? "voll" : "full", titel: de ? "Nächste Karte" : "Next card", farbe: "#16a34a" };
  // Beim Öffnen nach einem Sieg: der Balken läuft vom letzten Stand weiter; wer eine Schwelle erreicht, bekommt Karte oder Stern mit Pling
  const [gesehen] = useState<{ leute: number; sterne: number } | null>(() => {
    if (typeof window === "undefined") return null;
    try { return JSON.parse(window.localStorage.getItem(GESEHEN) ?? "null"); } catch { return null; }
  });
  const [fanfare, setFanfare] = useState<string | null>(null);
  const vonLeute = gesehen && fort.naechste && fort.leute > gesehen.leute ? gesehen.leute : undefined;
  const kartenGewonnen = gesehen ? SCHRITTE.filter(n => gesehen.leute < n && fort.leute >= n).length : 0;
  const sterneGewonnen = gesehen ? Math.max(0, verdient.summe - gesehen.sterne) : 0;
  useEffect(() => {
    try { window.localStorage.setItem(GESEHEN, JSON.stringify({ leute: fort.leute, sterne: verdient.summe })); } catch { /* ohne Speicher: kein Nachlauf */ }
  }, [fort.leute, verdient.summe]);
  useEffect(() => {
    if (!kartenGewonnen && !sterneGewonnen) return;
    // Erst nach dem Lauf des Balkens: Pling und Meldung
    const id = window.setTimeout(() => {
      klang("pling");
      setFanfare([kartenGewonnen ? (de ? `🃏 +${kartenGewonnen} Karte${kartenGewonnen > 1 ? "n" : ""}` : `🃏 +${kartenGewonnen} card${kartenGewonnen > 1 ? "s" : ""}`) : "",
        sterneGewonnen ? `★ +${sterneGewonnen} ${de ? "Stern" : "star"}${sterneGewonnen > 1 ? (de ? "e" : "s") : ""}` : ""].filter(Boolean).join("  ·  "));
    }, 1300);
    return () => window.clearTimeout(id);
  }, [kartenGewonnen, sterneGewonnen, de]);
  const sternBalken: Fortschritt[] = verdient.teile.map(tl => ({
    wert: tl.hat % tl.je, max: tl.je, rechts: `${tl.hat % tl.je}/${tl.je}`, farbe: "#f59e0b",
    titel: tl.art === "studiert" ? (de ? "Stern: Karten studiert" : "Star: cards studied") : (de ? "Stern: Siege über starke Wesen" : "Star: wins over strong creatures"),
  }));
  const naechsterStern = sternBalken.reduce((a, b) => (b.wert / b.max > a.wert / a.max ? b : a), sternBalken[0]);
  const dreiProKarte = sterne >= Math.min(deck.length, karten_n) * 3;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="text-sm">
          🎖️ <TippFeld tipp={<p>{stufeTipp}</p>}><b className={tipp}>{t(stufe.name, sprache)}</b></TippFeld> ({de ? "Stufe" : "level"} {stufe.nr}) · <TippFeld tipp={<><p>{kartenTipp}</p><Balken {...kartenBalken} /></>}><span className={tipp}>🃏 <b className={deck.length >= DECK_KARTEN && deck.length <= karten_n ? "text-ok" : "text-bad"}>{deck.length}</b>/{karten_n} {de ? "Karten" : "cards"}</span></TippFeld>{karten_n > DECK_KARTEN && <span className="text-muted"> ({de ? `mindestens ${deckMin(stand)}` : `at least ${deckMin(stand)}`})</span>} ·
          {" "}<TippFeld tipp={<><p>{sterneTipp}</p>{sternBalken.map(b => <Balken key={b.titel} {...b} segmente />)}</>}><span className={tipp}>★ <b className={sterne > max ? "text-bad" : ""}>{sterne}</b>/{max}{potenzial > max && <span className="text-muted opacity-60" title={de ? `Mit ${karten_n} Karten im Deck (dein Kartenlimit) dürftest du bis zu ${potenzial} Sterne haben` : `With ${karten_n} cards in your deck (your card limit) you could have up to ${potenzial} stars`}> ({potenzial})</span>} {de ? "Sterne" : "stars"}</span></TippFeld>{" "}<span title={de ? "Dreisterne-Karten im Deck / erlaubt auf deiner Stufe" : "Three-star cards in the deck / allowed at your level"} className="cursor-help">· ★★★ <b className={dreier > dreiMax(stand) ? "text-bad" : ""}>{dreier}</b>{Number.isFinite(dreiMax(stand)) ? `/${dreiMax(stand)}` : ""}</span>
        </div>
        {/* zwei Balken: bis zur nächsten Karte und bis zum nächsten Stern */}
        <div className="flex gap-3" aria-label={de ? "Fortschritt" : "Progress"}>
          {/* Hinweis darunter: wie es weitergeht und wo der nächste Hüter wartet */}
          <TippFeld tipp={<>
            <p>{fort.voll
              ? (de ? `Das Kartenband ist voll. Mehr Karten gibt es erst mit der nächsten Stufe${auf.naechste ? ` (${t(auf.naechste.name, sprache)})` : ""}.` : `The card band is full. More cards come with the next level${auf.naechste ? ` (${t(auf.naechste.name, sprache)})` : ""}.`)
              : (de ? `Noch ${(fort.naechste ?? 0) - fort.leute} besiegte Trainer bis zur nächsten Karte.` : `${(fort.naechste ?? 0) - fort.leute} more trainers to beat for the next card.`)}</p>
            {hueterHin && <p className="mt-1 font-semibold">🛡️ {de ? `${hueterHin.weiblich ? "Die nächste Hüterin" : "Der nächste Hüter"} wartet im Gebiet »${t(hueterHin.gebiet, sprache)}«: ${t(hueterHin.name, sprache)}.` : `The next keeper waits in “${t(hueterHin.gebiet, sprache)}”: ${t(hueterHin.name, sprache)}.`}</p>}
          </>}><Balken {...kartenBalken} kurz segmente von={vonLeute} titel={de ? "🃏 nächste Karte" : "🃏 next card"} /></TippFeld>
          <Balken {...naechsterStern} kurz segmente titel={dreiProKarte ? (de ? "★ Höchstwert" : "★ maximum") : de ? "★ nächster Stern" : "★ next star"} />
        </div>
        {fanfare && (
          <span className="rounded-full bg-accent text-accent-fg px-3 py-1 text-sm font-bold shadow" style={{ animation: "be-pling-pop .7s ease-out" }} role="status">
            <style>{"@keyframes be-pling-pop{0%{transform:scale(.4);opacity:0}60%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}}"}</style>
            {fanfare}
          </span>
        )}
        <button className="btn-secondary" onClick={() => setDeck(besteDeck(eigen, undefined, sterneMax(stand, karten_n), karten_n, dreiMax(stand)))}>✨ {de ? "Automatisch" : "Automatic"}</button>
        {!gueltig && (
          <span className="text-sm text-bad">
            {eigen.length < DECK_KARTEN
              ? (de ? `Du brauchst ${DECK_KARTEN} Karten. Gewinne mehr Begegnungen!` : `You need ${DECK_KARTEN} cards. Win more encounters!`)
              : deck.length > karten_n ? (de ? `Zu viele Karten: höchstens ${karten_n}.` : `Too many cards: at most ${karten_n}.`)
              : deck.length < deckMin(stand) ? (de ? `Zu wenige Karten: mindestens ${deckMin(stand)} (der Beginn deiner Stufe). Bis dahin spielst du mit dem automatischen Deck.` : `Too few cards: at least ${deckMin(stand)} (the start of your level). Until then you play with the automatic deck.`)
              : dreier > dreiMax(stand) ? (de ? `Zu viele Dreisterne-Karten: höchstens ${dreiMax(stand)} auf deiner Stufe. Bis dahin spielst du mit dem automatischen Deck.` : `Too many three-star cards: at most ${dreiMax(stand)} at your level. Until then you play with the automatic deck.`)
              : (de ? `Zu viele Sterne: höchstens ${max} bei ${deck.length} Karten. Bis dahin spielst du mit dem automatischen Deck.` : `Too many stars: at most ${max} with ${deck.length} cards. Until then you play with the automatic deck.`)}
          </span>
        )}
      </div>
      {/* Vorlagen: Decks speichern und mit einem Klick wieder laden */}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <b>📑 {de ? "Vorlagen" : "Templates"}</b>
        {(stand.vorlagen ?? []).map((v, i) => {
          const da = v.karten.filter(id => eigen.includes(id));
          const aktiv = da.length === deck.length && da.every(id => deck.includes(id));
          return (
            <span key={i} className={`inline-flex items-center overflow-hidden rounded-full border ${aktiv ? "border-accent bg-surface-hover" : "border-line"}`}>
              <button type="button" className="px-2.5 py-1 hover:bg-surface-hover" title={de ? `${da.length} Karten laden${da.length < v.karten.length ? " (einige fehlen dir noch)" : ""}` : `Load ${da.length} cards${da.length < v.karten.length ? " (some are still missing)" : ""}`}
                onClick={() => setDeck(da)}>{v.name} <span className="text-muted">({da.length})</span></button>
              <button type="button" className="px-1.5 py-1 text-muted hover:bg-surface-hover hover:text-bad" aria-label={de ? `Vorlage ${v.name} löschen` : `Delete template ${v.name}`}
                onClick={() => setVorlagen((stand.vorlagen ?? []).filter((_, j) => j !== i))}>✕</button>
            </span>
          );
        })}
        {vorlageName === null ? (
          <button type="button" className="btn-secondary px-2.5 py-1" disabled={deck.length === 0} onClick={() => setVorlageName(`Deck ${(stand.vorlagen?.length ?? 0) + 1}`)}>＋ {de ? "Aktuelles Deck speichern" : "Save current deck"}</button>
        ) : (
          <form className="inline-flex items-center gap-1" onSubmit={e => {
            e.preventDefault();
            const name = vorlageName.trim().slice(0, 40);
            if (name) setVorlagen([...(stand.vorlagen ?? []).filter(v => v.name !== name), { name, karten: deck }]);
            setVorlageName(null);
          }}>
            <input autoFocus className="rounded-lg border border-line bg-surface px-2 py-1" maxLength={40} value={vorlageName} onChange={e => setVorlageName(e.target.value)} aria-label={de ? "Name der Vorlage" : "Template name"}
              onKeyDown={e => { if (e.key === "Escape") { e.stopPropagation(); setVorlageName(null); } }} />
            <button type="submit" className="btn-primary px-2.5 py-1">{de ? "Speichern" : "Save"}</button>
            <button type="button" className="btn-secondary px-2.5 py-1" onClick={() => setVorlageName(null)}>✕</button>
          </form>
        )}
        {(stand.vorlagen ?? []).length === 0 && vorlageName === null && <span className="text-muted">{de ? "Noch keine: Stell ein Deck zusammen und speichere es." : "None yet: build a deck and save it."}</span>}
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
    </div>
  );
}

interface Fortschritt { wert: number; max: number; rechts: string; titel: string; farbe: string }
/** Fortschrittsbalken mit Beschriftung links und Stand rechts; kurz: schmale Ausführung für die Kopfzeile */
function Balken({ wert, max, rechts, titel, farbe, kurz, segmente, von }: Fortschritt & { kurz?: boolean; segmente?: boolean; von?: number }) {
  const ziel = max > 0 ? Math.max(0, Math.min(1, wert / max)) : 1;
  // Startet bei »von« (letzter gesehener Stand) und läuft dann auf den Stand
  const [p, setP] = useState(von !== undefined && max > 0 ? Math.max(0, Math.min(1, von / max)) : ziel);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setP(ziel));
    return () => window.cancelAnimationFrame(id);
  }, [ziel]);
  return (
    <div className={kurz ? "w-40 text-[11px] leading-tight" : "mt-2"}>
      <div className="mb-0.5 flex items-baseline justify-between gap-2"><span className="truncate text-muted">{titel}</span><b className="tabular-nums">{rechts}</b></div>
      <div className="relative h-2 overflow-hidden rounded-full bg-surface-hover" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={wert} aria-label={titel}>
        <div className="h-full rounded-full" style={{ width: `${p * 100}%`, background: farbe, transition: "width 1.2s ease-out" }} />
        {segmente && max > 1 && max <= 16 && Array.from({ length: max - 1 }, (_, i) => (
          <span key={i} aria-hidden className="absolute top-0 bottom-0 w-px bg-surface" style={{ left: `${((i + 1) / max) * 100}%` }} />
        ))}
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
