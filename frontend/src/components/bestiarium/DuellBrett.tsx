"use client";
/**
 * Kartenduell »Drei Orte« gegen den Computer (Regeln: lib/bestiarium/duell.ts).
 * Karte auf der Hand wählen, dann einen Ort; Volk-Karten dürfen danach eine eigene Karte versetzen.
 * Am Ende jeder Runde bleibt das Brett stehen, bis man weiterklickt: Man sieht, wer welchen Ort gewonnen hat und warum.
 */
import { useEffect, useMemo, useState, type FocusEvent, type MouseEvent } from "react";
import { KLASSEN, WERTE, karteMit, t, type Sprache } from "@/lib/bestiarium/daten";
import { ausruestungAn, besterWert, computerZug, kniffe, legen, neuesDuell, ORTE, passen, regelText, rundenStand, summe, wertAn, wuerfleRegeln, type Duell, type OrtArt, type SeiteNr, type Stufe } from "@/lib/bestiarium/duell";
import { gegnerStufe } from "@/lib/bestiarium/deck";
import { WesenBild } from "./WesenBild";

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
  endet: { de: "Passt du jetzt auch, endet die Runde.", en: "If you pass now too, the round ends." },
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
export function GegnerStaerke({ gegner, eigen, legende, stufe, sprache }: { gegner: string[]; eigen: string[]; legende?: string; stufe: Stufe; sprache: Sprache }) {
  const n = gegnerStufe(gegner, eigen, legende);
  const st = STUFEN[n - 1];
  const de = sprache === "de";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 text-xs"
      title={de ? "Verglichen wird die Kampfkraft beider Decks: je Karte der Schnitt ihrer drei besten Werte." : "Compares both decks: for each card, the average of its three best stats."}>
      <span>{de ? "Gegnerdeck" : "Enemy deck"}</span>
      <span aria-hidden className="tracking-tighter">{[1, 2, 3, 4, 5].map(i => <span key={i} style={{ color: i <= n ? st.farbe : undefined }} className={i <= n ? "" : "opacity-25"}>◆</span>)}</span>
      <b style={{ color: st.farbe }}>{st[sprache]}</b>
      <span className="text-muted">· 🧠 {de ? "spielt" : "plays"} {tx(KI[stufe], sprache)}</span>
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

function KartenTipp({ tipp, d, sprache }: { tipp: Tipp; d: Duell; sprache: Sprache }) {
  const k = karteMit(tipp.id);
  if (!k) return null;
  const kl = KLASSEN[k.klasse];
  const gelernt = d.studiert?.includes(tipp.id);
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
        <span className="block truncate font-semibold">{t(k.name, sprache)}</span>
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

function HandKarte({ id, d, sprache, gewaehlt, onClick, aus, tipp }: { id: string; d: Duell; sprache: Sprache; gewaehlt: boolean; onClick(): void; aus: boolean; tipp: ReturnType<typeof tippVon> }) {
  const k = karteMit(id)!;
  const kl = KLASSEN[k.klasse];
  const gelernt = d.studiert?.includes(id) ? besterWert(k) : null;
  return (
    <button type="button" onClick={() => !aus && onClick()} aria-disabled={aus} aria-pressed={gewaehlt} {...tipp}
      className={`relative w-[112px] shrink-0 rounded-xl border-2 bg-surface p-1 text-left transition-transform ${gewaehlt ? "-translate-y-3 shadow-xl ring-2 ring-accent" : "hover:-translate-y-1"} ${aus ? "opacity-60" : ""}`}
      style={{ borderColor: gelernt ? "#f59e0b" : kl.farbe }}>
      <div className="flex items-center justify-between text-[10px]"><span className="truncate font-bold">{t(k.name, sprache)}</span><span style={{ color: "#f59e0b" }}>{"★".repeat(k.sterne)}</span></div>
      <div className="flex justify-center rounded-md" style={{ background: `${kl.farbe}22` }}><WesenBild karte={k} groesse={52} /></div>
      <div className="mt-0.5 grid grid-cols-5 text-center text-[10px] leading-tight">
        {WERTE.map(w => {
          const anOrt = d.orte.some(o => ORTE[o].wert === w.key);
          return <span key={w.key} className={anOrt ? "font-bold" : "text-muted opacity-60"} title={t(w.name, sprache)}>{w.icon}<br />{k.werte[w.key]}{gelernt === w.key && <b style={{ color: "#d97706" }}>+1</b>}</span>;
        })}
      </div>
      <div className="text-[9px] text-center mt-0.5 truncate" style={{ color: kl.farbe }}>{kl.icon} {t(kl.faehigkeit, sprache)}</div>
    </button>
  );
}

export default function DuellBrett({ deck, gegnerDeck, gegnerName, legende, stufe = "mittel", sprache, bonus, studiert, onEnde }: {
  deck: string[]; gegnerDeck: string[]; gegnerName: string; legende?: string; stufe?: Stufe; sprache: Sprache;
  /** Ausrüstung der Spielerin: Bonus je Ort */
  bonus?: Partial<Record<OrtArt, number>>;
  /** studierte Karten der Spielerin: +1 am Ort ihres höchsten Werts */
  studiert?: string[];
  onEnde(ende: "sieg0" | "sieg1" | "remis" | "aufgegeben"): void;
}) {
  const [d, setD] = useState<Duell>(() => {
    const neu = neuesDuell(deck, gegnerDeck, Math.random, { legende, bonus, studiert });
    return { ...neu, regeln: wuerfleRegeln(neu.orte) };
  });
  const [wahl, setWahl] = useState<string | null>(null);
  const [kniffOrt, setKniffOrt] = useState<number | null>(null);
  const [kniffVon, setKniffVon] = useState<{ von: number; i: number } | null>(null);
  const [regeln, setRegeln] = useState(false);
  const [tipp, setTipp] = useState<Tipp | null>(null);
  /** so viele Rundenenden hat man sich schon angesehen */
  const [gesehen, setGesehen] = useState(0);
  const de = sprache === "de";
  const runden = d.rundenSieger.length;
  // Rundenende: Das Brett bleibt stehen, bis man weiterklickt
  const rueckblick = runden > gesehen ? d.letzte : undefined;

  // Computer zieht mit kurzer Pause (nicht, solange man sich das Rundenende ansieht)
  useEffect(() => {
    if (d.ende || d.amZug !== 1 || rueckblick) return;
    const t = setTimeout(() => {
      setD(alt => {
        if (alt.ende || alt.amZug !== 1) return alt;
        const z = computerZug(alt, stufe);
        return z ? legen(alt, z) : passen(alt);
      });
    }, 750);
    return () => clearTimeout(t);
  }, [d, stufe, rueckblick]);

  const meinZug = !d.ende && d.amZug === 0 && !rueckblick;
  const stand = useMemo(() => rundenStand(d), [d]);
  const kniffMoeglich = useMemo(() => kniffe(d, 0), [d]);

  const spiele = (ort: number, kniff?: { von: number; i: number; nach: number }) => {
    if (!wahl) return;
    setD(alt => legen(alt, { karte: wahl, ort, kniff }));
    setWahl(null); setKniffOrt(null); setKniffVon(null);
  };
  const ortKlick = (ort: number) => {
    if (!meinZug) return;
    if (kniffOrt !== null && kniffVon) {
      if (ort === kniffVon.von) return;
      spiele(kniffOrt, { ...kniffVon, nach: ort });
      return;
    }
    if (!wahl || d.feld[ort][0].length >= 2) return;
    if (karteMit(wahl)?.klasse === "folk" && kniffMoeglich.length) { setKniffOrt(ort); return; }
    spiele(ort);
  };

  const gegnerPunkte = d.seiten[1].punkte, meinePunkte = d.seiten[0].punkte;
  const punkte = (n: number) => <span aria-label={`${n}`}>{[0, 1].map(i => <span key={i} className={i < n ? "" : "text-muted opacity-40"} style={i < n ? { color: "#f59e0b" } : undefined}>●</span>)}</span>;
  // Rückblick: Punkte vor dieser Runde plus das Ergebnis der Runde, damit die Zahlen zur Ansage passen
  const meineOrte = rueckblick ? rueckblick.orte.filter(o => o === 0).length : 0;
  const seineOrte = rueckblick ? rueckblick.orte.filter(o => o === 1).length : 0;
  const gesamt = rueckblick ? [rueckblick.summen.reduce((n, s) => n + s[0], 0), rueckblick.summen.reduce((n, s) => n + s[1], 0)] : [0, 0];

  return (
    <div className="relative flex flex-col gap-3 rounded-2xl border border-line p-3" style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--color-surface) 85%, #7c3aed), var(--color-surface))" }}>
      <style>{DUELL_CSS}</style>
      {/* Gegner */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <b>{gegnerName}</b> {punkte(gegnerPunkte)}
        <GegnerStaerke gegner={gegnerDeck} eigen={deck} legende={legende} stufe={stufe} sprache={sprache} />
        <span className="text-muted" title={tx(L.hand, sprache)}>✋ {d.seiten[1].hand.length} · 🂠 {d.seiten[1].stapel.length}</span>
        {d.seiten[1].passt && !d.ende && d.amZug === 0 && !rueckblick && <span className="chip">{tx(L.passt, sprache)}</span>}
        {!d.ende && d.amZug === 1 && !rueckblick && <span className="text-muted animate-pulse">{tx(L.denkt, sprache)}</span>}
        <span className="ml-auto text-muted">{tx(L.runde, sprache)} {rueckblick ? rueckblick.runde : d.runde}/3</span>
        <button type="button" className="btn-secondary text-xs" onClick={() => setRegeln(r => !r)}>📜 {tx(L.regeln, sprache)}</button>
      </div>
      {regeln && (
        <div className="card p-3 text-xs leading-relaxed">
          {de
            ? <p>Lege pro Zug eine Karte an einen Ort (höchstens zwei je Ort) oder passe. Passen gibt nur den Zug ab, danach darfst du wieder legen; erst wenn beide direkt nacheinander passen, endet die Runde. Jeder Ort zählt einen anderen Wert. Wer an mehr Orten vorn liegt, gewinnt die Runde; bei gleich vielen Orten entscheidet die Summe aller Orte. Wer zuerst zwei Runden hat, gewinnt das Duell. Deine 12 Karten müssen für alle Runden reichen: Eine Runde aufzugeben kann die nächsten zwei gewinnen.</p>
            : <p>Each turn, play one card to a place (two per place at most) or pass. Passing only hands over the turn, you may play again later; the round ends when both pass in a row. Each place counts a different stat. Lead more places to win the round; with equal places, the total of all places decides. Two rounds win the duel. Your 12 cards must last all rounds: giving up a round can win the next two.</p>}
          <ul className="mt-1 grid sm:grid-cols-2 gap-x-4">
            {Object.values(KLASSEN).map(k => <li key={k.icon}><span style={{ color: k.farbe }}>{k.icon} <b>{t(k.faehigkeit, sprache)}</b></span>: {t(k.regel, sprache)}</li>)}
          </ul>
          <p className="mt-1">{de
            ? "Manche Orte haben in diesem Duell eine eigene Regel (kleines Schild unter dem Ortsnamen). Studierte Karten zählen am Ort ihres höchsten Werts +1."
            : "Some places have a rule of their own in this duel (small tag under the place name). Studied cards count +1 at the place of their highest stat."}</p>
        </div>
      )}

      {/* Brett: oben die Seite des Gegners, unten die eigene; die Summen stehen bei den Karten, zu denen sie gehören */}
      <div className="grid grid-cols-3 gap-2">
        {d.orte.map((o, ort) => {
          const ziel = meinZug && ((wahl && kniffOrt === null && d.feld[ort][0].length < 2) || (kniffVon && ort !== kniffVon.von && (d.feld[ort][0].length < 2) && !(ort === kniffOrt && d.feld[ort][0].length >= 1)));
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
              className={`flex flex-col gap-1 rounded-xl border-2 p-1.5 min-h-[280px] transition-colors ${rahmen}`}>
              <div className="flex flex-col gap-1 min-h-[86px]">{reihe(1)}</div>
              <div className="text-center py-1 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-surface) 70%, transparent)" }}>
                <div className={`text-lg font-black tabular-nums leading-none ${vorn === 1 ? "text-bad" : "text-muted"}`} title={gegnerName}>{b}</div>
                <div className="text-xs font-semibold mt-0.5">{ORTE[o].icon} {t(ORTE[o].name, sprache)} {ort === d.heim && <span title={tx(L.heim, sprache)}>🏠</span>}</div>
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
              <div className="flex flex-col gap-1 min-h-[86px] justify-end">{reihe(0)}</div>
            </div>
          );
        })}
      </div>

      {/* Rundenende: Erklärung und Weiter-Knopf; das Brett darüber zeigt den Endstand der Runde */}
      {rueckblick && (
        <div className="card p-3 flex flex-wrap items-center gap-3" role="status">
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
          <button className="btn-primary" autoFocus onClick={() => setGesehen(runden)}>{d.ende ? tx(L.ergebnis, sprache) : `${tx(L.naechste, sprache)} →`}</button>
        </div>
      )}

      {/* Eigene Seite */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <b>{tx(L.du, sprache)}</b> {punkte(meinePunkte)}
        <span className="text-muted">{tx(L.hand, sprache)}: {d.seiten[0].hand.length} · 🂠 {d.seiten[0].stapel.length}</span>
        {d.seiten[0].passt && !d.ende && !meinZug && !rueckblick && <span className="chip">{de ? "Du hast gepasst" : "You passed"}</span>}
        {meinZug && <span className="text-muted">{kniffOrt !== null ? tx(L.kniff, sprache) : tx(L.dran, sprache)}</span>}
        {meinZug && kniffOrt === null && d.seiten[1].passt && <span className="font-semibold">{tx(L.endet, sprache)}</span>}
        <span className="ml-auto flex gap-2">
          {kniffOrt !== null && <button className="btn-secondary" onClick={() => spiele(kniffOrt)}>{tx(L.ohneKniff, sprache)}</button>}
          <button className="btn-primary" disabled={!meinZug} onClick={() => { setWahl(null); setKniffOrt(null); setD(alt => passen(alt)); }}>✋ {tx(L.passen, sprache)}</button>
          <button className="btn-secondary" onClick={() => onEnde("aufgegeben")}>{tx(L.aufgeben, sprache)}</button>
        </span>
      </div>
      <div className="flex gap-2 overflow-x-auto pt-3 pb-1">
        {d.seiten[0].hand.map(id => (
          <HandKarte key={id} id={id} d={d} sprache={sprache} gewaehlt={wahl === id} aus={!meinZug || kniffOrt !== null} tipp={tippVon(id, setTipp)}
            onClick={() => setWahl(w => (w === id ? null : id))} />
        ))}
      </div>

      {tipp && <KartenTipp tipp={tipp} d={d} sprache={sprache} />}
      {d.ende && !rueckblick && (
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40">
          <div className="card p-5 text-center flex flex-col gap-3 items-center">
            <p className="text-3xl">{d.ende === "sieg0" ? "🏆" : d.ende === "remis" ? "🤝" : "💨"}</p>
            <p className="text-xl font-black">{d.ende === "sieg0" ? tx(L.gewonnen, sprache) : d.ende === "remis" ? tx(L.remis, sprache) : tx(L.verloren, sprache)}</p>
            <p className="text-sm text-muted">{tx(L.du, sprache)} {meinePunkte} : {gegnerPunkte} {gegnerName}</p>
            <button className="btn-primary" autoFocus onClick={() => onEnde(d.ende!)}>{tx(L.weiter, sprache)}</button>
          </div>
        </div>
      )}
    </div>
  );
}
