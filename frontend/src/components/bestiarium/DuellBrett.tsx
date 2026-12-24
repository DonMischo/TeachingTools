"use client";
/**
 * Kartenduell »Drei Orte« gegen den Computer (Regeln: lib/bestiarium/duell.ts).
 * Karte auf der Hand wählen, dann einen Ort; Volk-Karten dürfen danach eine eigene Karte versetzen.
 * Am Ende jeder Runde bleibt das Brett stehen, bis man weiterklickt: Man sieht, wer welchen Ort gewonnen hat und warum.
 * Mit dem Weiterklick kommen die nachgezogenen Karten einzeln vom Stapel in die Hand (KartenZiehen, überspringbar).
 */
import { useEffect, useMemo, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import { KLASSEN, WERTE, karteMit, t, type Karte, type Sprache, type Wert } from "@/lib/bestiarium/daten";
import { ausruestungAn, besterWert, computerZug, heimVon, kniffeNach, kniffZielFrei, proOrtVon, legen, neuesDuell, ORTE, passen, regelText, rundenStand, summe, wertAn, wuerfleRegeln, type Duell, type OrtArt, type SeiteNr, type Stufe } from "@/lib/bestiarium/duell";
import { gegnerStufe } from "@/lib/bestiarium/deck";
import { spieleAutomatisch, type AutoErgebnis } from "@/lib/bestiarium/autoduell";
import { computerWahl, orteAus, wahlAnteile, ALLE, type WahlAnteil, type WahlBonus } from "@/lib/bestiarium/ortwahl";
import { stufeFuerKarten, stufeNr, type StufeNr } from "@/lib/bestiarium/stufen";
import { fokusText } from "@/lib/bestiarium/gegner";
import { zugAnwenden, type FernZug } from "@/lib/bestiarium/spielerduell";
import { WesenBild } from "./WesenBild";
import { Effekt } from "./Effekt";
import KartenZiehen from "./KartenZiehen";

/**
 * Kartenzähler einer Seite: Hand (jetzt spielbar), Stapel (noch nicht gezogen) und zusammen, was für den Rest des Duells übrig ist.
 * Vor jeder neuen Runde zieht man aus dem Stapel nach, bis die Hand wieder voll ist.
 */
export function KartenZaehler({ d, seite, sprache, wer, unterwegs }: { d: Duell; seite: SeiteNr; sprache: Sprache; wer: string;
  /** nachgezogene Karten, die noch nicht in der Hand liegen (hand) bzw. den Stapel noch nicht verlassen haben (stapel) */ unterwegs?: { hand: number; stapel: number } }) {
  const de = sprache === "de";
  const hand = d.seiten[seite].hand.length - (unterwegs?.hand ?? 0), stapel = d.seiten[seite].stapel.length + (unterwegs?.stapel ?? 0);
  const ziel = d.handZiel?.[seite] ?? 8;
  const gesamt = d.seiten[seite].hand.length + d.seiten[seite].stapel.length;
  const hilfe = de
    ? `${wer}: ${hand} Karten auf der Hand (jetzt spielbar), ${stapel} im Stapel (noch nicht gezogen). Vor jeder neuen Runde wird bis ${ziel} Karten nachgezogen, mindestens 2. Insgesamt bleiben ${gesamt}.`
    : `${wer}: ${hand} cards in hand (playable now), ${stapel} in the draw pile. Before each new round the hand is refilled up to ${ziel}, at least 2. ${gesamt} cards remain in total.`;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 text-muted" title={hilfe}>
      <span>✋ {de ? "Hand" : "Hand"} <b className="text-fg tabular-nums">{hand}</b></span>
      <span data-stapel={seite}>📚 {de ? "Stapel" : "Pile"} <b className="text-fg tabular-nums">{stapel}</b></span>
      <span className="text-xs">({de ? "übrig" : "left"} {gesamt})</span>
    </span>
  );
}

/** Heimatort-Marke: ein kleines Haus, blau für dich, rot für den Gegner */
export function HeimMarke({ seite, titel, groesse = 18 }: { seite: 0 | 1; titel: string; groesse?: number }) {
  const f = seite === 0 ? "#2563eb" : "#dc2626", dunkel = seite === 0 ? "#1e3a8a" : "#7f1d1d";
  return (
    <svg width={groesse} height={groesse} viewBox="0 0 16 16" role="img" aria-label={titel} className="inline-block align-[-3px]">
      <title>{titel}</title>
      <path d="M8 1.5 1.2 7.6h2v6.2h9.6V7.6h2z" fill={f} stroke={dunkel} strokeWidth="1" strokeLinejoin="round" />
      <rect x="6.6" y="9.2" width="2.8" height="4.6" rx=".4" fill="#fff" opacity=".92" />
      <rect x="10.4" y="3" width="1.6" height="3" fill={dunkel} />
    </svg>
  );
}

const DUELL_CSS = `
@keyframes be-legen{0%{transform:translateY(-18px) scale(1.25);opacity:0}70%{transform:translateY(2px) scale(.97);opacity:1}100%{transform:none}}
@keyframes be-wackeln{0%,100%{transform:rotate(0)}25%{transform:rotate(-4deg)}75%{transform:rotate(4deg)}}
.be-legen{animation:be-legen .35s ease-out}
.be-fluch{animation:be-wackeln .4s ease-in-out 2}
@media (prefers-reduced-motion: reduce){.be-legen,.be-fluch{animation:none}}
`;

const L = {
  du: { de: "Du", en: "You" }, dran: { de: "Du bist dran: Karte wählen, dann einen Ort.", en: "Your turn: pick a card, then a place." },
  denkt: { de: "überlegt …", en: "is thinking …" }, passt: { de: "hat gepasst", en: "has passed" },
  endet: { de: "Passt du jetzt noch einmal, endet die Runde.", en: "If you pass once more, the round ends." },
  zweimal: { de: "Die Runde endet erst, wenn du zweimal hintereinander passt.", en: "The round only ends when you pass twice in a row." },
  passen: { de: "Passen", en: "Pass" }, runde: { de: "Runde", en: "Round" },
  kniff: { de: "Kniff: Wähle eine deiner Karten auf dem Brett und dann ihren neuen Ort.", en: "Trick: pick one of your cards on the board, then its new place." },
  ohneKniff: { de: "Ohne Kniff legen", en: "Play without trick" }, heim: { de: "Heimatort", en: "Home place" },
  gewonnen: { de: "Gewonnen!", en: "You won!" }, verloren: { de: "Verloren", en: "You lost" }, remis: { de: "Unentschieden", en: "Draw" },
  weiter: { de: "Weiter", en: "Continue" }, regeln: { de: "Regeln", en: "Rules" }, aufgeben: { de: "Aufgeben", en: "Give up" },
  rundeDu: { de: "Die Runde geht an dich!", en: "The round goes to you!" }, rundeEr: { de: "Die Runde geht an", en: "The round goes to" }, rundeBeide: { de: "Die Runde endet unentschieden: je ein Punkt", en: "The round is tied: a point each" },
  hand: { de: "Deine Hand", en: "Your hand" }, karten: { de: "Karten", en: "cards" },
  naechste: { de: "Nächste Runde", en: "Next round" }, ergebnis: { de: "Zum Ergebnis", en: "See the result" },
  vorn: { de: "Du führst", en: "You lead" }, hinten: { de: "Gegner führt", en: "Opponent leads" }, gleich: { de: "Gleichstand", en: "Level" },
  gewonnenOrt: { de: "Dein Ort", en: "Your place" }, verlorenOrt: { de: "Ort des Gegners", en: "Opponent's place" }, keinOrt: { de: "Niemandes Ort", en: "Nobody's place" },
};
const tx = (x: { de: string; en: string }, s: Sprache) => x[s];

const STUFEN = [
  { de: "deutlich schwächer", en: "much weaker", farbe: "#16a34a" }, { de: "etwas schwächer", en: "a bit weaker", farbe: "#65a30d" },
  { de: "ebenbürtig", en: "even", farbe: "#ca8a04" }, { de: "etwas stärker", en: "a bit stronger", farbe: "#ea580c" },
  { de: "deutlich stärker", en: "much stronger", farbe: "#dc2626" },
];
const KI = { leicht: { de: "leicht", en: "easy" }, mittel: { de: "mittel", en: "medium" }, schwer: { de: "schwer", en: "hard" } };

/** Wie stark der Gegner ist: Deck im Vergleich zum eigenen (5 Stufen) und wie klug der Computer spielt. */
export function GegnerStaerke({ gegner, eigen, legende, stufe, sprache, rang, fokus, studiert, prozent, studiertGegner, prozentGegner, mensch }: { gegner: string[]; eigen: string[]; legende?: string; stufe: Stufe; sprache: Sprache; rang?: number; fokus?: Wert;
  /** ein Mensch spielt (Spielerduell): keine Angabe, wie klug der Computer spielt */ mensch?: boolean;
  /** eigene studierte Karten und Ausrüstung (Prozent): zählen im Vergleich mit, wie bei der Ortswahl */ studiert?: readonly string[]; prozent?: number;
  /** studierte Karten und Ausrüstung (Prozent) des Gegners */ studiertGegner?: readonly string[]; prozentGegner?: number }) {
  const n = gegnerStufe(gegner, eigen, legende, studiert, prozent, studiertGegner, prozentGegner);
  const st = STUFEN[n - 1];
  const de = sprache === "de";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 text-xs"
      title={de ? `Verglichen werden die Karten, die antreten: deine ${eigen.length} gegen ${gegner.length}. Je Karte zählt der Schnitt ihrer drei besten Werte, dazu deine studierten Karten und deine Ausrüstung.` : `Compares the cards that actually play: your ${eigen.length} against ${gegner.length}. Each card counts the average of its three best stats, plus your studied cards and your gear.`}>
      {rang && <span className="rounded-full border border-line px-1.5 font-semibold" title={de ? `Stufe ${stufeNr(rang).nr}: ${stufeNr(rang).proOrt} Karten je Ort` : `Level ${stufeNr(rang).nr}: ${stufeNr(rang).proOrt} cards per place`}>🎖️ {stufeNr(rang).name[sprache]}</span>}
      <span>{de ? `Gegner (${gegner.length} Karten) gegen deine ${eigen.length}` : `Opponent (${gegner.length} cards) vs your ${eigen.length}`}</span>
      <span aria-hidden className="tracking-tighter">{[1, 2, 3, 4, 5].map(i => <span key={i} style={{ color: i <= n ? st.farbe : undefined }} className={i <= n ? "" : "opacity-25"}>◆</span>)}</span>
      <b style={{ color: st.farbe }}>{st[sprache]}</b>
      {!mensch && <span className="text-muted">· 🧠 {de ? "spielt" : "plays"} {tx(KI[stufe], sprache)}</span>}
      {fokus && <span className="basis-full text-muted">🎯 {fokusText(fokus, sprache)}</span>}
    </span>
  );
}

type Tipp = { id: string; x: number; y: number };
/** Maus- und Fokus-Handler, die den Tooltip über einer Karte öffnen. */
const tippVon = (id: string, setTipp: (t: Tipp | null) => void) => {
  const auf = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTipp({ id, x: r.left + r.width / 2, y: r.top });
  };
  return { onMouseEnter: auf, onFocus: auf, onMouseLeave: () => setTipp(null), onBlur: () => setTipp(null) };
};

const KEIN_TIPP: ReturnType<typeof tippVon> = { onMouseEnter: () => {}, onFocus: () => {}, onMouseLeave: () => {}, onBlur: () => {} };

function KartenTipp({ tipp, d, sprache }: { tipp: Tipp; d: Duell; sprache: Sprache }) {
  const k = karteMit(tipp.id);
  if (!k) return null;
  const kl = KLASSEN[k.klasse];
  const gelernt = d.studiert?.includes(tipp.id) || d.studiertGegner?.includes(tipp.id);
  const best = WERTE.find(w => w.key === besterWert(k));
  return (
    <div role="tooltip" className="pointer-events-none fixed z-50 w-64 -translate-x-1/2 -translate-y-full rounded-xl border-2 bg-surface p-2 text-xs shadow-xl"
      style={{ left: Math.max(136, Math.min(tipp.x, window.innerWidth - 136)), top: tipp.y - 6, borderColor: kl.farbe }}>
      <p className="font-bold">{t(k.name, sprache)} <span style={{ color: "#f59e0b" }}>{"★".repeat(k.sterne)}</span></p>
      <p className="mt-1"><span style={{ color: kl.farbe }}>{kl.icon} <b>{t(kl.name, sprache)} · {t(kl.faehigkeit, sprache)}</b></span>: {t(kl.regel, sprache)}</p>
      {gelernt && <p className="mt-1 font-semibold" style={{ color: "#d97706" }}>⭐ {sprache === "de" ? `Studiert: +1 bei ${t(best?.name, sprache)}.` : `Studied: +1 for ${t(best?.name, sprache)}.`}</p>}
      {tipp.id === d.legende && <p className="mt-1 font-semibold">⚡ {sprache === "de" ? "Legende: +2 an jedem Ort." : "Legend: +2 at every place."}</p>}
    </div>
  );
}

function BrettKarte({ d, ort, id, fluch, w, sprache, waehlbar, gewaehlt, onClick, tipp }: {
  d: Duell; ort: number; id: string; fluch: number; w: number; sprache: Sprache; waehlbar?: boolean; gewaehlt?: boolean; onClick?: () => void;
  tipp: ReturnType<typeof tippVon>;
}) {
  const k = karteMit(id)!;
  const basis = k.werte[ORTE[d.orte[ort]].wert];
  const bonus = w - basis;
  const kl = KLASSEN[k.klasse];
  return (
    <button type="button" aria-disabled={!waehlbar} onClick={() => waehlbar && onClick?.()} {...tipp} aria-label={`${t(k.name, sprache)} · ${t(kl.faehigkeit, sprache)}`}
      className={`be-legen ${fluch ? "be-fluch" : ""} relative flex flex-wrap items-center gap-x-1 rounded-lg bg-surface border-2 px-1 py-0.5 w-full text-left ${gewaehlt ? "ring-2 ring-accent" : ""} ${waehlbar ? "cursor-pointer hover:-translate-y-0.5 transition-transform" : ""}`}
      style={{ borderColor: kl.farbe }}>
      <span className="shrink-0"><WesenBild karte={k} groesse={34} /></span>
      <span className="flex-1 min-w-0 text-[11px] leading-tight">
        <span className="block truncate font-semibold">{t(k.name, sprache)}{fluch !== 0 && <span className="ml-1 rounded bg-bad/15 px-1 text-[10px] font-bold text-bad" title={sprache === "de" ? `Verflucht: ${fluch} bleibt an dieser Karte, auch wenn sie versetzt wird` : `Cursed: ${fluch} stays with this card, even if it is moved`}>☠ {fluch}</span>}</span>
        <span className="text-muted">{kl.icon} {basis}{bonus ? <b style={{ color: bonus > 0 ? "#16a34a" : "#dc2626" }}> {bonus > 0 ? "+" : "−"}{Math.abs(bonus)}</b> : null}</span>
      </span>
      <span className="text-lg font-black tabular-nums">{w}</span>
      <span className="grid w-full grid-cols-5 text-center text-[10px] leading-none pb-0.5">
        {WERTE.map(x => {
          const hier = ORTE[d.orte[ort]].wert === x.key;
          const anOrt = d.orte.some(o => ORTE[o].wert === x.key);
          return <span key={x.key} title={t(x.name, sprache)} className={hier ? "font-black rounded" : anOrt ? "font-semibold" : "text-muted opacity-50"}
            style={hier ? { background: `${kl.farbe}33` } : undefined}>{x.icon}{k.werte[x.key]}</span>;
        })}
      </span>
    </button>
  );
}

function HandKarte({ id, d, sprache, gewaehlt, onClick, aus, tipp, versteckt = false }: { id: string; d: Duell; sprache: Sprache; gewaehlt: boolean; onClick(): void; aus: boolean; tipp: ReturnType<typeof tippVon>;
  /** nachgezogen, aber noch unterwegs: Der Platz ist schon da, die Karte erscheint, wenn sie gelandet ist */ versteckt?: boolean }) {
  const k = karteMit(id)!;
  const kl = KLASSEN[k.klasse];
  const gelernt = d.studiert?.includes(id) ? besterWert(k) : null;
  return (
    <button type="button" data-hand={id} onClick={() => !aus && onClick()} aria-disabled={aus} aria-pressed={gewaehlt} {...(versteckt ? {} : tipp)}
      aria-hidden={versteckt || undefined} tabIndex={versteckt ? -1 : undefined}
      className={`relative w-[112px] shrink-0 rounded-xl border-2 bg-surface p-1 text-left transition-transform ${gewaehlt ? "-translate-y-3 shadow-xl ring-2 ring-accent" : "hover:-translate-y-1"} ${aus ? "opacity-60" : ""}`}
      style={{ borderColor: gelernt ? "#f59e0b" : kl.farbe, visibility: versteckt ? "hidden" : undefined }}>
      <div className="flex items-center justify-between text-[10px]"><span className="truncate font-bold">{t(k.name, sprache)}</span><span style={{ color: "#f59e0b" }}>{"★".repeat(k.sterne)}</span></div>
      <div className="flex justify-center rounded-md" style={{ background: `${kl.farbe}22` }}><WesenBild karte={k} groesse={52} /></div>
      <div className="mt-0.5 grid grid-cols-5 text-center text-[10px] leading-tight">
        {WERTE.map(w => {
          const anOrt = d.orte.some(o => ORTE[o].wert === w.key);
          return <span key={w.key} className={anOrt ? "font-bold" : "text-muted opacity-60"} title={t(w.name, sprache)}>{w.icon}<br />{k.werte[w.key]}{gelernt === w.key && <b style={{ color: "#d97706" }}>+1</b>}</span>;
        })}
      </div>
      <div className="text-[9px] text-center mt-0.5 truncate" style={{ color: kl.farbe }}>{kl.icon} {t(kl.faehigkeit, sprache)}{k.klasse === "wild" && <span title={sprache === "de" ? `Heimatort: ${t(ORTE[d.orte[heimVon(d, 0)]].name, sprache)} (+2)` : `Home place: ${t(ORTE[d.orte[heimVon(d, 0)]].name, sprache)} (+2)`}> {ORTE[d.orte[heimVon(d, 0)]].icon}+2</span>}</div>
    </button>
  );
}

/**
 * Vor dem Duell: Orte wählen. Wie viele, bestimmt der Vergleich der Decks (ortwahl.ts): derselbe, den »Gegnerdeck: ebenbürtig …«
 * zeigt. Beide Seiten zusammen wählen drei Orte; bei ebenbürtigen Decks wirft eine Münze, wer zwei bekommt.
 */
function OrtWahl({ anteil, deck, gegnerDeck, gegnerName, gegnerKarte, legende, stufe, sprache, rang, fokus, proOrt, studiert, studiertGegner, prozent, prozentGegner, onFertig, onAuto }: {
  gegnerKarte?: Karte; anteil: WahlAnteil; deck: string[]; gegnerDeck: string[]; gegnerName: string; legende?: string; stufe: Stufe; sprache: Sprache; rang?: number; fokus?: Wert; proOrt: number; studiert?: readonly string[]; studiertGegner?: readonly string[]; prozent?: number; prozentGegner?: number; onFertig(w: OrtArt[]): void; /** nur gegen deutlich schwächere Gegner: eine KI spielt das ganze Duell für dich */ onAuto?(): void;
}) {
  const de = sprache === "de";
  const [pick, setPick] = useState<OrtArt[]>([]);
  const umschalten = (o: OrtArt) => setPick(p => (p.includes(o) ? p.filter(x => x !== o) : p.length < anteil.ich ? [...p, o] : p));
  return (
    <div className="card p-4 flex flex-col gap-3 max-w-2xl mx-auto" role="group" aria-label={de ? "Orte wählen" : "Choose places"}>
      <h2 className="text-lg font-bold">🗺️ {de ? `Duell gegen ${gegnerName}: Orte wählen` : `Duel against ${gegnerName}: choose places`}</h2>
      {gegnerKarte && (
        <div className="flex items-center gap-3 rounded-xl border-2 p-2" style={{ borderColor: KLASSEN[gegnerKarte.klasse].farbe, background: `${KLASSEN[gegnerKarte.klasse].farbe}14` }}>
          <WesenBild karte={gegnerKarte} groesse={gegnerKarte.sprite ? 72 : 56} bewegt />
          <div className="min-w-0 leading-tight">
            <b className="text-base">{gegnerName}</b>
            <div className="text-sm"><span style={{ color: KLASSEN[gegnerKarte.klasse].farbe }}>{KLASSEN[gegnerKarte.klasse].icon} {t(KLASSEN[gegnerKarte.klasse].name, sprache)}</span> · <span style={{ color: "#f59e0b" }}>{"★".repeat(gegnerKarte.sterne)}</span></div>
          </div>
        </div>
      )}
      <div className="text-sm"><GegnerStaerke gegner={gegnerDeck} eigen={deck} legende={legende} stufe={stufe} sprache={sprache} rang={rang} fokus={fokus} studiert={studiert} studiertGegner={studiertGegner} prozent={prozent} prozentGegner={prozentGegner} /></div>
      {studiertGegner && studiertGegner.length > 0 && (
        <p className="text-xs text-muted">📚 {de ? `${gegnerName} hat ${studiertGegner.length === gegnerDeck.length ? "alle" : studiertGegner.length} der ${gegnerDeck.length} Karten studiert: Sie zählen am Ort ihres höchsten Werts +1.` : `${gegnerName} has studied ${studiertGegner.length === gegnerDeck.length ? "all" : studiertGegner.length} of ${gegnerDeck.length} cards: they count +1 at the place of their highest stat.`}</p>
      )}
      <p className="text-xs text-muted">
        {de ? `Gleiche Regeln für beide: ${proOrt} Karten je Ort. Du bringst ${deck.length} Karten mit, ${gegnerName} ${gegnerDeck.length}.`
          : `Same rules for both: ${proOrt} cards per place. You bring ${deck.length} cards, ${gegnerName} ${gegnerDeck.length}.`}
      </p>
      {anteil.muenze && (
        <p className="rounded-xl border border-line bg-surface-hover/50 p-2 text-sm" role="status">
          🪙 {de
            ? `Gleich stark: Die Münze hat entschieden. ${anteil.ich === 2 ? `Du darfst zwei Orte wählen, ${gegnerName} einen.` : `${gegnerName} darf zwei Orte wählen, du einen.`}`
            : `Evenly matched: a coin flip decided. ${anteil.ich === 2 ? `You may choose two places, ${gegnerName} one.` : `${gegnerName} may choose two places, you one.`}`}
        </p>
      )}
      <p className="text-sm">
        {anteil.ich === 0
          ? (de ? `Gegen ${gegnerName} bist du zu schwach, um Orte auszusuchen: ${gegnerName} wählt alle drei. Stärkere Karten oder Ausrüstung ändern das.` : `You are too weak against ${gegnerName} to choose: ${gegnerName} picks all three places. Stronger cards or gear change that.`)
          : (de ? `Du darfst ${anteil.ich} ${anteil.ich === 1 ? "Ort" : "Orte"} aussuchen (${pick.length}/${anteil.ich}), ${gegnerName} ${anteil.gegner}. ` : `You may choose ${anteil.ich} place${anteil.ich === 1 ? "" : "s"} (${pick.length}/${anteil.ich}), ${gegnerName} ${anteil.gegner}. `)}
        {de ? "Zusammen sind es drei Orte; wo ihr beide denselben wollt, bekommt ihn der mit mehr Wahlen." : "Together that makes three places; if you both want the same one, whoever has more picks gets it."}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {ALLE.map(o => {
          const an = pick.includes(o);
          const wert = WERTE.find(w => w.key === ORTE[o].wert);
          return (
            <button key={o} type="button" disabled={anteil.ich === 0} onClick={() => umschalten(o)} aria-pressed={an}
              className={`rounded-xl border-2 p-2 text-center text-sm transition ${an ? "border-accent bg-accent/10 ring-2 ring-accent" : "border-line bg-surface hover:-translate-y-0.5"} ${anteil.ich === 0 ? "opacity-60" : ""}`}>
              <span className="block text-2xl" aria-hidden>{ORTE[o].icon}</span>
              <b className="block">{t(ORTE[o].name, sprache)}</b>
              <span className="text-xs text-muted">{wert?.icon} {wert && t(wert.name, sprache)}</span>
              {an && <span className="block text-xs font-bold text-accent">✓ {pick.indexOf(o) + 1}</span>}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2 justify-end">
        {onAuto && (
          <button className="btn-secondary mr-auto" onClick={onAuto}
            title={de ? "Gegen deutlich schwächere Gegner: Eine KI wählt die Orte und spielt das Duell für dich. Du bekommst nur das Ergebnis." : "Against much weaker opponents: an AI picks places and plays the duel for you. You only get the result."}>
            🤖 {de ? "Automatisch spielen" : "Auto-play"}</button>
        )}
        <button className="btn-primary" onClick={() => onFertig(pick)}>
          {anteil.ich > 0 && pick.length < anteil.ich ? `🎲 ${de ? "Rest dem Zufall überlassen und los" : "Leave the rest to chance and start"}` : `⚔️ ${de ? "Los geht's" : "Start"}`}
        </button>
      </div>
    </div>
  );
}

/** Erst die Ortswahl (bei null Wahlen mit Erklärung, nur zum Bestätigen), dann das Brett */
/**
 * Die Regeln eines Duells hängen an den Stufen, nicht an der Deckgröße: Es gilt für beide die kleinere Stufe (Plätze je Ort,
 * Handgröße). Fehlt eine Stufe, wird sie aus der Kartenzahl geschätzt.
 */
/** Nach einer Jagd: Die Spielerin hält zwei Karten weniger auf der Hand (mindestens vier), und der Gegner beginnt */
export const NACHTEIL_HAND = 2;
export const handicap = (hand: number, nachteil?: boolean): { handZiel: [number, number]; beginnt?: 0 | 1 } =>
  nachteil ? { handZiel: [Math.max(4, hand - NACHTEIL_HAND), hand], beginnt: 1 } : { handZiel: [hand, hand] };
export function duellRegeln(deck: string[], gegnerDeck: string[], meineStufe?: number, gegnerRang?: number, hoeher = false): { proOrt: number; hand: number } {
  const s0 = meineStufe ? stufeNr(meineStufe) : stufeFuerKarten(deck.length), s1 = gegnerRang ? stufeNr(gegnerRang) : meineStufe ? stufeNr(meineStufe) : stufeFuerKarten(gegnerDeck.length);
  // Tritt ein Mensch eine Stufe über dir an, gelten die Regeln seiner Stufe (du kämpfst wie auf der nächsten Stufe)
  if (hoeher && s1.nr > s0.nr) return { proOrt: s1.proOrt, hand: s1.hand };
  return { proOrt: Math.min(s0.proOrt, s1.proOrt), hand: Math.min(s0.hand, s1.hand) };
}

/**
 * Duell gegen einen Menschen (SpielerDuell.tsx): Das Startduell kommt fertig (eigene Ansicht, man selbst ist Seite 0), die Züge des
 * Gegenübers kommen vom Server, die eigenen gehen dorthin. Keine Ortswahl, kein Computer.
 */
export interface FernSpiel {
  start: Duell;
  /** meine kanonische Seite (0 = a, 1 = b) */
  seite: SeiteNr;
  /** alle Züge vom Server, in ihrer Reihenfolge (auch die eigenen) */
  zuege: FernZug[];
  /** einen eigenen Zug senden; `nr` ist die Zahl der Züge davor */
  senden(z: Omit<FernZug, "von">, nr: number): void;
  /** Das Gegenüber ist seit einer Weile weg: Man darf den Sieg nehmen */
  gegnerWeg?: boolean;
  onWeg?(): void;
}

export default function DuellBrett(p: Parameters<typeof Brett>[0] & { wahlBonus?: WahlBonus; /** dieses Duell spielt man selbst (die ersten Hüter) */ keinAuto?: boolean }) {
  // Gegen einen Menschen gibt es keine Ortswahl: Beide Browser haben die Orte aus derselben Saat
  if (p.fern) return <Brett {...p} />;
  return <DuellGegenComputer {...p} />;
}

function DuellGegenComputer(p: Parameters<typeof Brett>[0] & { wahlBonus?: WahlBonus; keinAuto?: boolean }) {
  const hoeher = !!p.hoeher;
  // Der Münzwurf geschieht einmal, beim Öffnen: derselbe Anteil bleibt bei jedem neuen Zeichnen
  const [anteil] = useState(() => wahlAnteile(p.deck, p.gegnerDeck, { ...p.wahlBonus, gegnerMind: hoeher || p.menschen ? 1 : 0, studiert: p.studiert, studiertGegner: p.gegnerStudiert }, p.legende));
  const [orte, setOrte] = useState<{ orte: [OrtArt, OrtArt, OrtArt]; heim: [OrtArt | undefined, OrtArt | undefined] } | null>(null);
  // Nichts zu wählen: Der Gegner wählt (einmal, beim Öffnen), ein Hinweis über dem Brett sagt es
  const [auto] = useState<{ orte: [OrtArt, OrtArt, OrtArt]; heim: [OrtArt | undefined, OrtArt | undefined] } | null>(() => {
    if (anteil.ich !== 0) return null;
    const cw = computerWahl(p.gegnerDeck, anteil.gegner, p.fokus);
    return { orte: orteAus([], cw, Math.random, 1), heim: [undefined, cw[0]] };
  });
  // Autospiel: nur gegen deutlich schwächere Gegner (etwas schwächere müssen gespielt werden); die KI wählt die Orte und spielt das ganze Duell
  const [autoErg, setAutoErg] = useState<AutoErgebnis | null>(null);
  const autoStart = () => {
    const w = computerWahl(p.deck, anteil.ich);
    const cw = computerWahl(p.gegnerDeck, anteil.gegner, p.fokus);
    const o = { orte: orteAus(w, cw, Math.random, anteil.vor), heim: [w[0], cw[0]] as [OrtArt | undefined, OrtArt | undefined] };
    const { proOrt: pr, hand } = duellRegeln(p.deck, p.gegnerDeck, p.meineStufe, p.gegnerRang, hoeher);
    const neu = neuesDuell(p.deck, p.gegnerDeck, Math.random, { legende: p.legende, bonus: p.bonus, studiert: p.studiert, studiertGegner: p.gegnerStudiert, orte: o.orte, heimOrte: o.heim, proOrt: [pr, pr], ...handicap(hand, p.nachteil) });
    setAutoErg(spieleAutomatisch({ ...neu, regeln: wuerfleRegeln(neu.orte) }, p.stufe ?? "mittel"));
  };
  if (autoErg) return <AutoAnsicht erg={autoErg} gegnerName={p.gegnerName} sprache={p.sprache} onEnde={p.onEnde} />;
  if (!orte && auto) {
    const o = auto;
    return (
      <>
        <p className="mx-auto mb-2 max-w-2xl rounded-xl border border-line bg-surface p-2 text-center text-sm" role="status">
          🗺️ {p.sprache === "de" ? `Gegen ${p.gegnerName} bist du zu schwach, um Orte zu wählen: ${p.gegnerName} hat die drei Orte bestimmt.` : `You are too weak against ${p.gegnerName} to choose places: ${p.gegnerName} picked all three.`}
        </p>
        <Brett {...p} orte={o.orte} heimOrte={o.heim} />
      </>
    );
  }
  if (!orte) {
    return <OrtWahl anteil={anteil} deck={p.deck} gegnerDeck={p.gegnerDeck} gegnerName={p.gegnerName} gegnerKarte={p.gegnerKarte} legende={p.legende} stufe={p.stufe ?? "mittel"} sprache={p.sprache} rang={p.gegnerRang} fokus={p.fokus}
      proOrt={duellRegeln(p.deck, p.gegnerDeck, p.meineStufe, p.gegnerRang, hoeher).proOrt} studiert={p.studiert} studiertGegner={p.gegnerStudiert} prozent={p.wahlBonus?.prozent} prozentGegner={p.wahlBonus?.prozentGegner}
      onAuto={anteil.stufe <= 1 && !p.keinAuto ? autoStart : undefined}
      onFertig={w => {
        const cw = computerWahl(p.gegnerDeck, anteil.gegner, p.fokus);
        // Heimatort jeder Seite: der erste gewählte Ort (Wildnis +2); wer nichts gewählt hat, behält den gelosten
        setOrte({ orte: orteAus(w, cw, Math.random, anteil.vor), heim: [w[0], cw[0]] });
      }} />;
  }
  return <Brett {...p} orte={orte.orte} heimOrte={orte.heim} />;
}

function Brett({ deck, gegnerDeck, gegnerName, gegnerKarte, legende, stufe = "mittel", sprache, bonus, studiert, gegnerStudiert, orte, heimOrte, gegnerRang, meineStufe, hoeher, fokus, fern, nachteil, onEnde }: {
  /** eine Jagd hat die Spielerin eingeholt (jagd.ts): Sie spielt mit weniger Handkarten, der Gegner beginnt */ nachteil?: boolean;
  /** gegen einen Menschen statt gegen den Computer */ fern?: FernSpiel;
  /** ein Mensch eine Stufe über dir: Regeln seiner Stufe */ hoeher?: boolean;
  /** ein Mensch (Trainer, Hüter, Meister): Er behält mindestens eine der drei Ortswahlen */ menschen?: boolean;
  deck: string[]; gegnerDeck: string[]; gegnerName: string; legende?: string; stufe?: Stufe; sprache: Sprache;
  /** Stufe der Spielerin (1 Lehrling … 5 Erzmeister): Sie legt mit der des Gegners die Regeln fest */
  meineStufe?: StufeNr;
  /** das Wesen, gegen das gespielt wird (Bild und Klasse vor und im Duell) */
  gegnerKarte?: Karte;
  /** Heimatorte der Seiten (jeweils der erste gewählte Ort): Wildnis +2 */
  heimOrte?: [OrtArt | undefined, OrtArt | undefined];
  /** Stufe des Gegners (1 Lehrling … 5 Erzmeister) und sein Schwerpunkt: werden angezeigt und bei der Ortswahl beachtet */
  gegnerRang?: StufeNr; fokus?: Wert;
  /** die drei Orte dieses Duells (Ortswahl) */
  orte?: [OrtArt, OrtArt, OrtArt];
  /** Ausrüstung der Spielerin: Bonus je Ort */
  bonus?: Partial<Record<OrtArt, number>>;
  /** studierte Karten der Spielerin: +1 am Ort ihres höchsten Werts */
  studiert?: string[];
  /** studierte Karten des Gegners (Trainer einige, Hüter alle) */
  gegnerStudiert?: string[];
  onEnde(ende: "sieg0" | "sieg1" | "remis" | "aufgegeben"): void;
}) {
  const [d, setD] = useState<Duell>(() => {
    if (fern) return fern.start;
    // Größere Decks dürfen mehr Karten an einen Ort legen und halten mehr Karten auf der Hand
    // Gleiche Regeln für beide Seiten: Es gilt die kleinere Stufe (Plätze je Ort, Handgröße). Die Stufe zeigt sich in der Reserve.
    const { proOrt: pr, hand } = duellRegeln(deck, gegnerDeck, meineStufe, gegnerRang, hoeher);
    const neu = neuesDuell(deck, gegnerDeck, Math.random, { legende, bonus, studiert, studiertGegner: gegnerStudiert, orte, heimOrte, proOrt: [pr, pr], ...handicap(hand, nachteil) });
    return { ...neu, regeln: wuerfleRegeln(neu.orte) };
  });
  const [wahl, setWahl] = useState<string | null>(null);
  const [kniffOrt, setKniffOrt] = useState<number | null>(null);
  const [kniffVon, setKniffVon] = useState<{ von: number; i: number } | null>(null);
  const [regeln, setRegeln] = useState(false);
  const [tipp, setTipp] = useState<Tipp | null>(null);
  /** so viele Rundenenden hat man sich schon angesehen */
  const [gesehen, setGesehen] = useState(0);
  /** Nachziehen nach dem Weiterklick: die Karten der Szene, welche den Stapel schon verlassen haben und welche liegen */
  const [ziehen, setZiehen] = useState<{ karten: string[]; los: string[]; da: string[] } | null>(null);
  const brettRef = useRef<HTMLDivElement>(null);
  const de = sprache === "de";
  const runden = d.rundenSieger.length;
  // Rundenende: Das Brett bleibt stehen, bis man weiterklickt
  const rueckblick = runden > gesehen ? d.letzte : undefined;
  // Was beim Rundenende schon nachgezogen ist, erscheint erst mit dem Weiterklick
  const neuGezogen = rueckblick && !d.ende ? d.gezogen : undefined;
  const zieht = ziehen !== null;
  const unterwegs = (seite: SeiteNr) => neuGezogen ? { hand: neuGezogen[seite].length, stapel: neuGezogen[seite].length }
    : seite === 0 && ziehen ? { hand: ziehen.karten.length - ziehen.da.length, stapel: ziehen.karten.length - ziehen.los.length } : undefined;
  const weiter = () => {
    setGesehen(runden);
    const neu = d.gezogen?.[0] ?? [];
    if (!d.ende && neu.length) setZiehen({ karten: neu, los: [], da: [] });
  };

  // Gegen einen Menschen: so viele Züge vom Server stecken schon in d (die eigenen zählen mit, sobald sie gesendet sind)
  const angewendet = useRef(0);
  const [durcheinander, setDurcheinander] = useState(false);
  useEffect(() => {
    if (!fern || durcheinander) return;
    let x = d, n = angewendet.current;
    try {
      for (; n < fern.zuege.length; n++) {
        const z = fern.zuege[n];
        if (z.art === "aufgeben") { if (!x.ende) x = { ...x, ende: z.von === fern.seite ? "sieg1" : "sieg0" }; continue; }
        x = zugAnwenden(x, z, fern.seite);
      }
    } catch { setDurcheinander(true); return; }
    if (n !== angewendet.current) { angewendet.current = n; setD(x); }
  }, [fern?.zuege]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Ein eigener Zug: gegen den Computer nur hier, gegen einen Menschen auch zum Server */
  const ziehe = (z: Omit<FernZug, "von">) => {
    const neu = z.art === "passen" ? passen(d) : z.art === "legen" ? legen(d, { karte: z.karte!, ort: z.ort!, kniff: z.kniff }) : d;
    if (fern) { fern.senden(z, angewendet.current); angewendet.current++; }
    setD(neu);
  };

  // Computer zieht mit kurzer Pause (nicht, solange man sich das Rundenende ansieht oder Karten nachgezogen werden)
  useEffect(() => {
    if (fern || d.ende || d.amZug !== 1 || rueckblick || zieht) return;
    const t = setTimeout(() => {
      setD(alt => {
        if (alt.ende || alt.amZug !== 1) return alt;
        const z = computerZug(alt, stufe);
        return z ? legen(alt, z) : passen(alt);
      });
    }, 750);
    return () => clearTimeout(t);
  }, [d, stufe, rueckblick, zieht, fern]);

  const meinZug = !d.ende && d.amZug === 0 && !rueckblick && !zieht;
  const stand = useMemo(() => rundenStand(d), [d]);

  const spiele = (ort: number, kniff?: { von: number; i: number; nach: number }) => {
    if (!wahl) return;
    ziehe({ art: "legen", karte: wahl, ort, kniff });
    setWahl(null); setKniffOrt(null); setKniffVon(null);
  };
  const cap = proOrtVon(d, 0);
  const ortKlick = (ort: number) => {
    if (!meinZug) return;
    if (kniffOrt !== null && kniffVon) {
      if (ort === kniffVon.von) return;
      spiele(kniffOrt, { ...kniffVon, nach: ort });
      return;
    }
    if (!wahl || d.feld[ort][0].length >= cap) return;
    // Kniff nur anbieten, wenn nach dem Legen noch ein Platz frei ist, an den sich eine andere Karte versetzen lässt
    if (karteMit(wahl)?.klasse === "folk" && kniffeNach(d, 0, ort).length) { setKniffOrt(ort); return; }
    spiele(ort);
  };

  const gegnerPunkte = d.seiten[1].punkte, meinePunkte = d.seiten[0].punkte;
  const punkte = (n: number) => <span aria-label={`${n}`}>{[0, 1].map(i => <span key={i} className={i < n ? "" : "text-muted opacity-40"} style={i < n ? { color: "#f59e0b" } : undefined}>●</span>)}</span>;
  // Rückblick: Punkte vor dieser Runde plus das Ergebnis der Runde, damit die Zahlen zur Ansage passen
  const meineOrte = rueckblick ? rueckblick.orte.filter(o => o === 0).length : 0;
  const seineOrte = rueckblick ? rueckblick.orte.filter(o => o === 1).length : 0;
  const gesamt = rueckblick ? [rueckblick.summen.reduce((n, s) => n + s[0], 0), rueckblick.summen.reduce((n, s) => n + s[1], 0)] : [0, 0];

  return (
    <div ref={brettRef} className="relative flex flex-col gap-3 rounded-2xl border border-line p-3" style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--color-surface) 85%, #7c3aed), var(--color-surface))" }}>
      <style>{DUELL_CSS}</style>
      {/* Gegner */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {gegnerKarte && <span className="mr-1 inline-block align-middle"><WesenBild karte={gegnerKarte} groesse={34} /></span>}<b>{gegnerName}</b> {punkte(gegnerPunkte)}
        <GegnerStaerke gegner={gegnerDeck} eigen={deck} legende={legende} stufe={stufe} sprache={sprache} rang={gegnerRang} fokus={fokus} mensch={!!fern} />
        <KartenZaehler d={d} seite={1} sprache={sprache} wer={gegnerName} unterwegs={unterwegs(1)} />
        {d.seiten[1].passt && !d.ende && d.amZug === 0 && !rueckblick && <span className="chip">{tx(L.passt, sprache)}</span>}
        {!d.ende && d.amZug === 1 && !rueckblick && <span className="text-muted animate-pulse">{tx(L.denkt, sprache)}</span>}
        {fern?.gegnerWeg && !d.ende && (
          <span className="chip" role="status">
            {de ? `${gegnerName} ist seit einer Minute weg.` : `${gegnerName} has been gone for a minute.`}
            {fern.onWeg && <button className="ml-2 underline font-semibold" onClick={fern.onWeg}>{de ? "Sieg nehmen" : "Claim the win"}</button>}
          </span>
        )}
        {durcheinander && <span className="chip text-bad" role="alert">{de ? "Das Duell ist durcheinandergeraten. Schließe es und tritt neu bei." : "The duel got out of sync. Close it and join again."}</span>}
        <span className="ml-auto text-muted">{tx(L.runde, sprache)} {rueckblick ? rueckblick.runde : d.runde}/3</span>
        <button type="button" className="btn-secondary text-xs" onClick={() => setRegeln(r => !r)}>📜 {tx(L.regeln, sprache)}</button>
      </div>
      {regeln && (
        <div className="card p-3 text-xs leading-relaxed">
          {de
            ? <p>Lege pro Zug eine Karte an einen Ort (höchstens zwei je Ort) oder passe. Passen gibt nur den Zug ab, danach darfst du wieder legen; die Runde endet erst, wenn du zweimal direkt hintereinander passt (der Pass des Gegners allein reicht nicht). Jeder Ort zählt einen anderen Wert. Wer an mehr Orten vorn liegt, gewinnt die Runde; bei gleich vielen Orten entscheidet die Summe aller Orte. Wer zuerst zwei Runden hat, gewinnt das Duell. Vor jeder neuen Runde ziehst du nach, bis du wieder 8 Karten auf der Hand hast (mindestens 2). Deine 12 Karten müssen für alle Runden reichen: Eine Runde aufzugeben kann die nächsten zwei gewinnen.</p>
            : <p>Each turn, play one card to a place (two per place at most) or pass. Passing only hands over the turn, you may play again later; the round only ends when you pass twice in a row (the opponent passing alone is not enough). Each place counts a different stat. Lead more places to win the round; with equal places, the total of all places decides. Two rounds win the duel. Before each new round you draw back up to 8 cards in hand (at least 2). Your 12 cards must last all rounds: giving up a round can win the next two.</p>}
          <ul className="mt-1 grid sm:grid-cols-2 gap-x-4">
            {Object.values(KLASSEN).map(k => <li key={k.icon}><span style={{ color: k.farbe }}>{k.icon} <b>{t(k.faehigkeit, sprache)}</b></span>: {t(k.regel, sprache)}</li>)}
          </ul>
          <p className="mt-1">{de
            ? "Manche Orte haben in diesem Duell eine eigene Regel (kleines Schild unter dem Ortsnamen). Studierte Karten zählen am Ort ihres höchsten Werts +1."
            : "Some places have a rule of their own in this duel (small tag under the place name). Studied cards count +1 at the place of their highest stat."}</p>
        </div>
      )}

      {/* Brett: oben die Seite des Gegners, unten die eigene; die Summen stehen bei den Karten, zu denen sie gehören */}
      {/* Drei Zeilen für alle Orte gemeinsam (Subgrid): Gegnerkarten, Ortsfeld und eigene Karten liegen in jeder Spalte auf gleicher Höhe */}
      <div data-brett className="grid grid-cols-3 gap-2" style={{ gridTemplateRows: "auto auto auto" }}>
        {d.orte.map((o, ort) => {
          const ziel = meinZug && ((wahl && kniffOrt === null && d.feld[ort][0].length < cap) || (kniffVon && kniffOrt !== null && kniffZielFrei(d, 0, kniffOrt, kniffVon.von, ort)));
          const [a, b] = rueckblick ? rueckblick.summen[ort] : [summe(d, ort, 0), summe(d, ort, 1)];
          const ruest = rueckblick ? 0 : ausruestungAn(d, ort, 0);
          const vorn = rueckblick ? rueckblick.orte[ort] : stand.orte[ort];
          const regel = d.regeln?.[ort];
          const rt = regel ? regelText(regel) : null;
          const reihe = (seite: SeiteNr) => rueckblick
            ? rueckblick.feld[ort][seite].map((g, i) => <BrettKarte key={`r-${seite}-${i}-${g.id}`} d={d} ort={ort} id={g.id} fluch={g.fluch} w={g.wert} sprache={sprache} tipp={tippVon(g.id, setTipp)} />)
            : d.feld[ort][seite].map((g, i) => (
              <BrettKarte key={`${d.runde}-${seite}-${i}-${g.id}`} d={d} ort={ort} id={g.id} fluch={g.fluch} w={wertAn(d, ort, seite, i)} sprache={sprache}
                waehlbar={seite === 0 && kniffOrt !== null && meinZug} gewaehlt={seite === 0 && kniffVon?.von === ort && kniffVon.i === i}
                onClick={() => setKniffVon({ von: ort, i })} tipp={tippVon(g.id, setTipp)} />
            ));
          const rahmen = rueckblick ? (vorn === 0 ? "border-ok bg-ok/10" : vorn === 1 ? "border-bad bg-bad/10" : "border-line bg-surface/70")
            : ziel ? "border-accent bg-accent/10 cursor-pointer" : "border-line bg-surface/70";
          return (
            <div key={ort} role="button" tabIndex={ziel ? 0 : -1} aria-label={t(ORTE[o].name, sprache)} onClick={() => ziel && ortKlick(ort)}
              onKeyDown={e => { if (ziel && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ortKlick(ort); } }}
              style={{ gridRow: "span 3", display: "grid", gridTemplateRows: "subgrid", rowGap: "0.25rem" }}
              className={`rounded-xl border-2 p-1.5 min-h-[280px] transition-colors ${rahmen}`}>
              <div className="flex flex-col gap-1 min-h-[86px] justify-end">{reihe(1)}</div>
              <div className="text-center py-1 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-surface) 70%, transparent)" }}>
                <div className={`text-lg font-black tabular-nums leading-none ${vorn === 1 ? "text-bad" : "text-muted"}`} title={gegnerName}>{b}</div>
                <div className="text-xs font-semibold mt-0.5">{ORTE[o].icon} {t(ORTE[o].name, sprache)} {ort === heimVon(d, 0) && <HeimMarke seite={0} titel={sprache === "de" ? "Dein Heimatort: deine Wildnis-Karten +2" : "Your home place: your Wild cards +2"} />}{ort === heimVon(d, 1) && <HeimMarke seite={1} titel={sprache === "de" ? `Heimatort von ${gegnerName}: dessen Wildnis-Karten +2` : `${gegnerName}'s home place: their Wild cards +2`} />}</div>
                <div className="text-[11px] text-muted">{WERTE.find(w => w.key === ORTE[o].wert)?.icon} {t(WERTE.find(w => w.key === ORTE[o].wert)?.name, sprache)}</div>
                {rt && <div className="mx-auto mt-0.5 inline-block rounded-full border border-line px-1.5 text-[10px] font-semibold" title={`${t(rt.name, sprache)}: ${t(rt.regel, sprache)}`}>{rt.kurz} {t(rt.name, sprache)}</div>}
                {rt && <div className="text-[10px] leading-tight text-muted px-1">{t(rt.regel, sprache)}</div>}
                {ziel && kniffVon && (() => {
                  const mk = karteMit(d.feld[kniffVon.von][0][kniffVon.i]?.id ?? "");
                  return mk ? <div className="text-[11px] font-semibold text-accent">→ {t(mk.name, sprache)}: {mk.werte[ORTE[o].wert]}</div> : null;
                })()}
                <div className={`text-[10px] font-semibold ${vorn === 0 ? "text-ok" : vorn === 1 ? "text-bad" : "text-muted"}`}>
                  {rueckblick ? (vorn === 0 ? `✔ ${tx(L.gewonnenOrt, sprache)}` : vorn === 1 ? `✖ ${tx(L.verlorenOrt, sprache)}` : `＝ ${tx(L.keinOrt, sprache)}`)
                    : a === 0 && b === 0 ? "" : vorn === 0 ? `▼ ${tx(L.vorn, sprache)}` : vorn === 1 ? `▲ ${tx(L.hinten, sprache)}` : `＝ ${tx(L.gleich, sprache)}`}
                </div>
                <div className={`text-lg font-black tabular-nums leading-none ${vorn === 0 ? "text-ok" : "text-muted"}`} title={tx(L.du, sprache)}>
                  {a}{ruest > 0 && <span className="text-[11px] font-semibold text-muted" title={de ? "Bonus deiner Ausrüstung (schon mitgezählt)" : "Your gear bonus (already counted)"}> 🛡+{ruest}</span>}
                </div>
              </div>
              <div className="flex flex-col gap-1 min-h-[86px] justify-start">{reihe(0)}</div>
            </div>
          );
        })}
      </div>

      {/* Rundenende: Erklärung und Weiter-Knopf; das Brett darüber zeigt den Endstand der Runde */}
      {rueckblick && (
        <div className="card relative p-3 flex flex-wrap items-center gap-3" role="status">
          {rueckblick.sieger === 0 && <Effekt art="funke" groesse={220} />}
          <div className="flex-1 min-w-[220px]">
            <p className="text-lg font-black">
              {rueckblick.sieger === 0 ? `🏅 ${tx(L.rundeDu, sprache)}` : rueckblick.sieger === 1 ? `${tx(L.rundeEr, sprache)} ${gegnerName}.` : tx(L.rundeBeide, sprache)}
            </p>
            <p className="text-sm">
              {de ? `Du hältst ${meineOrte} ${meineOrte === 1 ? "Ort" : "Orte"}, ${gegnerName} ${seineOrte}.` : `You hold ${meineOrte} ${meineOrte === 1 ? "place" : "places"}, ${gegnerName} ${seineOrte}.`}
              {meineOrte === seineOrte && (de
                ? ` Bei gleich vielen Orten entscheidet die Summe aller Orte: du ${gesamt[0]}, ${gegnerName} ${gesamt[1]}.`
                : ` With equal places the total of all places decides: you ${gesamt[0]}, ${gegnerName} ${gesamt[1]}.`)}
            </p>
            <p className="text-sm text-muted">{de ? "Stand" : "Score"}: {tx(L.du, sprache)} {meinePunkte} : {gegnerPunkte} {gegnerName}</p>
          </div>
          <button className="btn-primary" autoFocus onClick={weiter}>{d.ende ? tx(L.ergebnis, sprache) : `${tx(L.naechste, sprache)} →`}</button>
        </div>
      )}

      {/* Eigene Seite */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <b>{tx(L.du, sprache)}</b> {punkte(meinePunkte)}
        <KartenZaehler d={d} seite={0} sprache={sprache} wer={sprache === "de" ? "Du" : "You"} unterwegs={unterwegs(0)} />
        {d.seiten[0].passt && !d.ende && !meinZug && !rueckblick && <span className="chip">{de ? "Du hast gepasst" : "You passed"}</span>}
        {meinZug && <span className="text-muted">{kniffOrt !== null ? tx(L.kniff, sprache) : tx(L.dran, sprache)}</span>}
        {d.nachspiel !== undefined && !d.ende && !rueckblick && (
          <span className="chip" role="status">
            {d.seiten[0].hand.length === 0
              ? (de ? `Du hast keine Karten mehr: ${gegnerName} legt noch ${Math.max(0, d.nachspiel)}` : `You are out of cards: ${gegnerName} plays ${Math.max(0, d.nachspiel)} more`)
              : (de ? `${gegnerName} hat keine Karten mehr: Du darfst noch ${Math.max(0, d.nachspiel)} legen` : `${gegnerName} is out of cards: you may play ${Math.max(0, d.nachspiel)} more`)}
          </span>
        )}
        {meinZug && kniffOrt === null && d.seiten[1].passt && <span className="font-semibold">{tx(d.seiten[0].passt ? L.endet : L.zweimal, sprache)}</span>}
        <span className="ml-auto flex gap-2">
          {kniffOrt !== null && <button className="btn-secondary" onClick={() => spiele(kniffOrt)}>{tx(L.ohneKniff, sprache)}</button>}
          <button className="btn-primary" disabled={!meinZug} onClick={() => { setWahl(null); setKniffOrt(null); ziehe({ art: "passen" }); }}>✋ {tx(L.passen, sprache)}</button>
          <button className="btn-secondary" onClick={() => { if (fern && !d.ende) fern.senden({ art: "aufgeben" }, angewendet.current); onEnde("aufgegeben"); }}>{tx(L.aufgeben, sprache)}</button>
        </span>
      </div>
      <div className="flex flex-wrap gap-2 pt-3 pb-1">
        {d.seiten[0].hand.filter(id => !neuGezogen?.[0].includes(id)).map(id => (
          <HandKarte key={id} id={id} d={d} sprache={sprache} gewaehlt={wahl === id} aus={!meinZug || kniffOrt !== null} tipp={tippVon(id, setTipp)}
            versteckt={!!ziehen?.karten.includes(id) && !ziehen.da.includes(id)} onClick={() => setWahl(w => (w === id ? null : id))} />
        ))}
      </div>
      {ziehen && (
        <KartenZiehen karten={ziehen.karten} brett={brettRef} sprache={sprache}
          gesicht={id => <HandKarte id={id} d={d} sprache={sprache} gewaehlt={false} aus={false} onClick={() => {}} tipp={KEIN_TIPP} />}
          onLos={id => setZiehen(z => z && { ...z, los: [...z.los, id] })}
          onGelandet={id => setZiehen(z => z && { ...z, da: [...z.da, id] })}
          onFertig={() => setZiehen(null)} />
      )}

      {tipp && <KartenTipp tipp={tipp} d={d} sprache={sprache} />}
      {d.ende && !rueckblick && (
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40">
          <div className="card p-5 text-center flex flex-col gap-3 items-center">
            <p className="text-3xl">{d.ende === "sieg0" ? "🏆" : d.ende === "remis" ? "🤝" : "💨"}</p>
            <p className="text-xl font-black">{d.ende === "sieg0" ? tx(L.gewonnen, sprache) : d.ende === "remis" ? tx(L.remis, sprache) : tx(L.verloren, sprache)}</p>
            {fern?.zuege.some(z => z.art === "aufgeben" && z.von !== fern.seite) && <p className="text-sm font-bold">🏳️ {sprache === "de" ? `${gegnerName} hat aufgegeben.` : `${gegnerName} gave up.`}</p>}
            {d.schnell && <p className="text-sm font-bold" style={{ color: "#f59e0b" }}>⚡ {sprache === "de" ? "Schneller Sieg: alle drei Orte in der ersten Runde!" : "Quick win: all three places in the first round!"}</p>}
            <p className="text-sm text-muted">{tx(L.du, sprache)} {meinePunkte} : {gegnerPunkte} {gegnerName}</p>
            <button className="btn-primary" autoFocus onClick={() => onEnde(d.ende!)}>{tx(L.weiter, sprache)}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Ergebnis des Autospiels: nur die Zusammenfassung, dazu der Weg in die Auswertung (Karten, Taler) wie nach einem echten Duell */
function AutoAnsicht({ erg, gegnerName, sprache, onEnde }: { erg: AutoErgebnis; gegnerName: string; sprache: Sprache; onEnde(e: "sieg0" | "sieg1" | "remis"): void }) {
  const de = sprache === "de";
  const [p0, p1] = [erg.duell.seiten[0].punkte, erg.duell.seiten[1].punkte];
  const titel = erg.ende === "sieg0" ? (de ? `🏆 Gewonnen gegen ${gegnerName}!` : `🏆 Beat ${gegnerName}!`) : erg.ende === "sieg1" ? (de ? `💥 ${gegnerName} war doch zu stark` : `💥 ${gegnerName} was too strong after all`) : (de ? "🤝 Unentschieden" : "🤝 A draw");
  return (
    <div className="card p-4 flex flex-col gap-3 max-w-2xl mx-auto" role="status">
      <h2 className="text-lg font-bold">{titel}</h2>
      <p className="text-sm text-muted">{de ? "Eine KI hat das Duell für dich gespielt (Orte gewählt, Karten gelegt)." : "An AI played the duel for you (chose places, played cards)."}</p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="rounded-full border border-line px-3 py-1 font-semibold">{de ? "Runden" : "Rounds"} {p0} : {p1}</span>
        {erg.runden.map((r, i) => <span key={i} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r === 0 ? "bg-ok/15 text-ok" : r === 1 ? "bg-bad/15 text-bad" : "bg-surface-hover text-muted"}`}>{de ? `Runde ${i + 1}: ` : `Round ${i + 1}: `}{r === 0 ? (de ? "gewonnen" : "won") : r === 1 ? (de ? "verloren" : "lost") : (de ? "unentschieden" : "drawn")}</span>)}
        <span className="text-xs text-muted">{erg.zuege} {de ? "Züge" : "moves"}</span>
      </div>
      <ul className="grid gap-1 text-sm sm:grid-cols-3">
        {erg.duell.orte.map((o, i) => <li key={i} className="rounded-lg border border-line px-2 py-1">{ORTE[o].icon} {t(ORTE[o].name, sprache)}</li>)}
      </ul>
      <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={() => onEnde(erg.ende)}>{de ? "Weiter" : "Continue"}</button></div>
    </div>
  );
}
