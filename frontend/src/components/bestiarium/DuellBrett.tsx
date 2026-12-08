"use client";
/**
 * Kartenduell »Drei Orte« gegen den Computer (Regeln: lib/bestiarium/duell.ts).
 * Karte auf der Hand wählen, dann einen Ort; Volk-Karten dürfen danach eine eigene Karte versetzen.
 */
import { useEffect, useMemo, useState, type FocusEvent, type MouseEvent } from "react";
import { KLASSEN, WERTE, karteMit, t, type Sprache } from "@/lib/bestiarium/daten";
import { computerZug, kniffe, legen, neuesDuell, ORTE, passen, rundenStand, summe, wertAn, type Duell, type SeiteNr, type Stufe } from "@/lib/bestiarium/duell";
import { gegnerStufe } from "@/lib/bestiarium/deck";
import { WesenBild } from "./WesenBild";

const DUELL_CSS = `
@keyframes be-legen{0%{transform:translateY(-18px) scale(1.25);opacity:0}70%{transform:translateY(2px) scale(.97);opacity:1}100%{transform:none}}
@keyframes be-banner{0%{transform:scale(.6);opacity:0}15%{transform:scale(1.05);opacity:1}85%{opacity:1}100%{opacity:0}}
@keyframes be-wackeln{0%,100%{transform:rotate(0)}25%{transform:rotate(-4deg)}75%{transform:rotate(4deg)}}
.be-legen{animation:be-legen .35s ease-out}
.be-banner{animation:be-banner 1.8s ease-out forwards}
.be-fluch{animation:be-wackeln .4s ease-in-out 2}
@media (prefers-reduced-motion: reduce){.be-legen,.be-banner,.be-fluch{animation:none}}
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
  rundeDu: { de: "Runde an dich!", en: "Round to you!" }, rundeEr: { de: "Runde an", en: "Round to" }, rundeBeide: { de: "Runde unentschieden: je ein Punkt", en: "Round tied: a point each" },
  hand: { de: "Deine Hand", en: "Your hand" }, karten: { de: "Karten", en: "cards" },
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
  return (
    <div role="tooltip" className="pointer-events-none fixed z-50 w-64 -translate-x-1/2 -translate-y-full rounded-xl border-2 bg-surface p-2 text-xs shadow-xl"
      style={{ left: Math.max(136, Math.min(tipp.x, window.innerWidth - 136)), top: tipp.y - 6, borderColor: kl.farbe }}>
      <p className="font-bold">{t(k.name, sprache)} <span style={{ color: "#f59e0b" }}>{"★".repeat(k.sterne)}</span></p>
      <p className="mt-1"><span style={{ color: kl.farbe }}>{kl.icon} <b>{t(kl.name, sprache)} · {t(kl.faehigkeit, sprache)}</b></span>: {t(kl.regel, sprache)}</p>
      {tipp.id === d.legende && <p className="mt-1 font-semibold">⚡ {sprache === "de" ? "Legende: +2 an jedem Ort." : "Legend: +2 at every place."}</p>}
    </div>
  );
}

function BrettKarte({ d, ort, seite, i, sprache, waehlbar, gewaehlt, onClick, tipp }: {
  d: Duell; ort: number; seite: SeiteNr; i: number; sprache: Sprache; waehlbar?: boolean; gewaehlt?: boolean; onClick?: () => void;
  tipp: ReturnType<typeof tippVon>;
}) {
  const g = d.feld[ort][seite][i];
  const k = karteMit(g.id)!;
  const basis = k.werte[ORTE[d.orte[ort]].wert];
  const w = wertAn(d, ort, seite, i);
  const bonus = w - basis;
  const kl = KLASSEN[k.klasse];
  return (
    <button type="button" aria-disabled={!waehlbar} onClick={() => waehlbar && onClick?.()} {...tipp} aria-label={`${t(k.name, sprache)} · ${t(kl.faehigkeit, sprache)}`}
      className={`be-legen ${g.fluch ? "be-fluch" : ""} relative flex flex-wrap items-center gap-x-1 rounded-lg bg-surface border-2 px-1 py-0.5 w-full text-left ${gewaehlt ? "ring-2 ring-accent" : ""} ${waehlbar ? "cursor-pointer hover:-translate-y-0.5 transition-transform" : ""}`}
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
  return (
    <button type="button" onClick={() => !aus && onClick()} aria-disabled={aus} aria-pressed={gewaehlt} {...tipp}
      className={`relative w-[112px] shrink-0 rounded-xl border-2 bg-surface p-1 text-left transition-transform ${gewaehlt ? "-translate-y-3 shadow-xl ring-2 ring-accent" : "hover:-translate-y-1"} ${aus ? "opacity-60" : ""}`}
      style={{ borderColor: kl.farbe }}>
      <div className="flex items-center justify-between text-[10px]"><span className="truncate font-bold">{t(k.name, sprache)}</span><span style={{ color: "#f59e0b" }}>{"★".repeat(k.sterne)}</span></div>
      <div className="flex justify-center rounded-md" style={{ background: `${kl.farbe}22` }}><WesenBild karte={k} groesse={52} /></div>
      <div className="mt-0.5 grid grid-cols-5 text-center text-[10px] leading-tight">
        {WERTE.map(w => {
          const anOrt = d.orte.some(o => ORTE[o].wert === w.key);
          return <span key={w.key} className={anOrt ? "font-bold" : "text-muted opacity-60"} title={t(w.name, sprache)}>{w.icon}<br />{k.werte[w.key]}</span>;
        })}
      </div>
      <div className="text-[9px] text-center mt-0.5 truncate" style={{ color: kl.farbe }}>{kl.icon} {t(kl.faehigkeit, sprache)}</div>
    </button>
  );
}

export default function DuellBrett({ deck, gegnerDeck, gegnerName, legende, stufe = "mittel", sprache, onEnde }: {
  deck: string[]; gegnerDeck: string[]; gegnerName: string; legende?: string; stufe?: Stufe; sprache: Sprache;
  onEnde(ende: "sieg0" | "sieg1" | "remis" | "aufgegeben"): void;
}) {
  const [d, setD] = useState<Duell>(() => neuesDuell(deck, gegnerDeck, Math.random, { legende }));
  const [wahl, setWahl] = useState<string | null>(null);
  const [kniffOrt, setKniffOrt] = useState<number | null>(null);
  const [kniffVon, setKniffVon] = useState<{ von: number; i: number } | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [regeln, setRegeln] = useState(false);
  const [tipp, setTipp] = useState<Tipp | null>(null);
  const de = sprache === "de";

  // Computer zieht mit kurzer Pause
  useEffect(() => {
    if (d.ende || d.amZug !== 1) return;
    const t = setTimeout(() => {
      setD(alt => {
        if (alt.ende || alt.amZug !== 1) return alt;
        const z = computerZug(alt, stufe);
        return z ? legen(alt, z) : passen(alt);
      });
    }, 750);
    return () => clearTimeout(t);
  }, [d, stufe]);

  // Rundenende ansagen
  const runden = d.rundenSieger.length;
  useEffect(() => {
    if (!runden) return;
    const s = d.rundenSieger[runden - 1];
    setBanner(s === 0 ? tx(L.rundeDu, sprache) : s === 1 ? `${tx(L.rundeEr, sprache)} ${gegnerName}` : tx(L.rundeBeide, sprache));
    const t = setTimeout(() => setBanner(null), 1800);
    return () => clearTimeout(t);
  }, [runden]); // eslint-disable-line react-hooks/exhaustive-deps

  const meinZug = !d.ende && d.amZug === 0;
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

  return (
    <div className="relative flex flex-col gap-3 rounded-2xl border border-line p-3" style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--color-surface) 85%, #7c3aed), var(--color-surface))" }}>
      <style>{DUELL_CSS}</style>
      {/* Gegner */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <b>{gegnerName}</b> {punkte(gegnerPunkte)}
        <GegnerStaerke gegner={gegnerDeck} eigen={deck} legende={legende} stufe={stufe} sprache={sprache} />
        <span className="text-muted" title={tx(L.hand, sprache)}>✋ {d.seiten[1].hand.length} · 🂠 {d.seiten[1].stapel.length}</span>
        {d.seiten[1].passt && !d.ende && d.amZug === 0 && <span className="chip">{tx(L.passt, sprache)}</span>}
        {!d.ende && d.amZug === 1 && <span className="text-muted animate-pulse">{tx(L.denkt, sprache)}</span>}
        <span className="ml-auto text-muted">{tx(L.runde, sprache)} {d.runde}/3</span>
        <button type="button" className="btn-secondary text-xs" onClick={() => setRegeln(r => !r)}>📜 {tx(L.regeln, sprache)}</button>
      </div>
      {regeln && (
        <div className="card p-3 text-xs leading-relaxed">
          {de
            ? <p>Lege pro Zug eine Karte an einen Ort (höchstens zwei je Ort) oder passe. Passen gibt nur den Zug ab, danach darfst du wieder legen; erst wenn beide direkt nacheinander passen, endet die Runde. Jeder Ort zählt einen anderen Wert. Wer an mehr Orten vorn liegt, gewinnt die Runde; wer zuerst zwei Runden hat, das Duell. Deine 12 Karten müssen für alle Runden reichen: Eine Runde aufzugeben kann die nächsten zwei gewinnen.</p>
            : <p>Each turn, play one card to a place (two per place at most) or pass. Passing only hands over the turn, you may play again later; the round ends when both pass in a row. Each place counts a different stat. Lead more places to win the round; two rounds win the duel. Your 12 cards must last all rounds: giving up a round can win the next two.</p>}
          <ul className="mt-1 grid sm:grid-cols-2 gap-x-4">
            {Object.values(KLASSEN).map(k => <li key={k.icon}><span style={{ color: k.farbe }}>{k.icon} <b>{t(k.faehigkeit, sprache)}</b></span>: {t(k.regel, sprache)}</li>)}
          </ul>
        </div>
      )}

      {/* Brett */}
      <div className="grid grid-cols-3 gap-2">
        {d.orte.map((o, ort) => {
          const ziel = meinZug && ((wahl && kniffOrt === null && d.feld[ort][0].length < 2) || (kniffVon && ort !== kniffVon.von && (d.feld[ort][0].length < 2) && !(ort === kniffOrt && d.feld[ort][0].length >= 1)));
          const a = summe(d, ort, 0), b = summe(d, ort, 1);
          const vorn = stand.orte[ort];
          return (
            <div key={ort} role="button" tabIndex={ziel ? 0 : -1} aria-label={t(ORTE[o].name, sprache)} onClick={() => ziel && ortKlick(ort)}
              onKeyDown={e => { if (ziel && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ortKlick(ort); } }}
              className={`flex flex-col gap-1 rounded-xl border-2 p-1.5 min-h-[260px] transition-colors ${ziel ? "border-accent bg-accent/10 cursor-pointer" : "border-line bg-surface/70"}`}>
              <div className="flex flex-col gap-1 min-h-[86px]">
                {d.feld[ort][1].map((_, i) => <BrettKarte key={`${d.runde}-1-${i}-${d.feld[ort][1][i].id}`} d={d} ort={ort} seite={1} i={i} sprache={sprache} tipp={tippVon(d.feld[ort][1][i].id, setTipp)} />)}
              </div>
              <div className="text-center py-1 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-surface) 70%, transparent)" }}>
                <div className="text-xs font-semibold">{ORTE[o].icon} {t(ORTE[o].name, sprache)} {ort === d.heim && <span title={tx(L.heim, sprache)}>🏠</span>}</div>
                <div className="text-[11px] text-muted">{WERTE.find(w => w.key === ORTE[o].wert)?.icon} {t(WERTE.find(w => w.key === ORTE[o].wert)?.name, sprache)}</div>
                {ziel && kniffVon && (() => {
                  const mk = karteMit(d.feld[kniffVon.von][0][kniffVon.i]?.id ?? "");
                  return mk ? <div className="text-[11px] font-semibold text-accent">→ {t(mk.name, sprache)}: {mk.werte[ORTE[o].wert]}</div> : null;
                })()}
                <div className="flex items-center justify-center gap-2 text-lg font-black tabular-nums">
                  <span className={vorn === 1 ? "text-bad" : "text-muted"}>{b}</span><span className="text-xs text-muted">:</span><span className={vorn === 0 ? "text-ok" : "text-muted"}>{a}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1 min-h-[86px] justify-end">
                {d.feld[ort][0].map((_, i) => (
                  <BrettKarte key={`${d.runde}-0-${i}-${d.feld[ort][0][i].id}`} d={d} ort={ort} seite={0} i={i} sprache={sprache}
                    waehlbar={kniffOrt !== null && meinZug} gewaehlt={kniffVon?.von === ort && kniffVon.i === i}
                    onClick={() => setKniffVon({ von: ort, i })} tipp={tippVon(d.feld[ort][0][i].id, setTipp)} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Eigene Seite */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <b>{tx(L.du, sprache)}</b> {punkte(meinePunkte)}
        <span className="text-muted">{tx(L.hand, sprache)}: {d.seiten[0].hand.length} · 🂠 {d.seiten[0].stapel.length}</span>
        {d.seiten[0].passt && !d.ende && !meinZug && <span className="chip">{de ? "Du hast gepasst" : "You passed"}</span>}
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
      {banner && !d.ende && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="be-banner rounded-2xl bg-surface px-6 py-3 text-xl font-black shadow-2xl">{banner}</div>
        </div>
      )}
      {d.ende && (
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40">
          <div className="card p-5 text-center flex flex-col gap-3 items-center">
            <p className="text-3xl">{d.ende === "sieg0" ? "🏆" : d.ende === "remis" ? "🤝" : "💨"}</p>
            <p className="text-xl font-black">{d.ende === "sieg0" ? tx(L.gewonnen, sprache) : d.ende === "remis" ? tx(L.remis, sprache) : tx(L.verloren, sprache)}</p>
            <p className="text-sm text-muted">{meinePunkte} : {gegnerPunkte}</p>
            <button className="btn-primary" autoFocus onClick={() => onEnde(d.ende!)}>{tx(L.weiter, sprache)}</button>
          </div>
        </div>
      )}
    </div>
  );
}
