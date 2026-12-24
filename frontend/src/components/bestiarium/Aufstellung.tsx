"use client";
/**
 * Aufstellung vor dem Duell: Für ein faires Duell wählt man so viele Karten, wie beide Seiten mitbringen (deck.ts: duellGroesse).
 * Erst mit dieser Auswahl wird die Stärke verglichen: die Karten, die wirklich antreten, nicht die Sterne im Deck oder das
 * Kartenlimit. Aufstellungen lassen sich als Vorlage speichern und später wieder laden.
 */
import { useMemo, useState, type ReactNode } from "react";
import { KLASSEN, WERTE, karteMit, t, type Karte, type Sprache, type Wert } from "@/lib/bestiarium/daten";
import { aktuellesDeck, aufstellung, aufstellungGueltig, besteDeck, eigeneKarten } from "@/lib/bestiarium/deck";
import type { Stufe as KiStufe } from "@/lib/bestiarium/duell";
import { ORTE } from "@/lib/bestiarium/duell";
import { ortFuerWert } from "@/lib/bestiarium/gegner";
import { vorlageLoeschen, vorlageSpeichern, type Stand } from "@/lib/bestiarium/stand";
import { dreiMax, sterneMax } from "@/lib/bestiarium/stufen";
import { GegnerStaerke } from "./DuellBrett";
import { KleinKarte } from "./KleinKarte";
import { Ordner, ORDNUNG, ordne, type Ordnung } from "./Ordnung";
import { WesenBild } from "./WesenBild";

const KEINE: string[] = [];

export default function Aufstellung({ stand, setStand, sprache, n, gegnerDeck, gegnerName, gegnerKarte, legende, stufe, rang, fokus, gesperrt = KEINE, prozent, studiertGegner, prozentGegner, hinweis, onStart, onZurueck }: {
  stand: Stand; setStand(f: (s: Stand) => Stand): void; sprache: Sprache;
  /** so viele Karten treten an */
  n: number;
  gegnerDeck: string[]; gegnerName: string; gegnerKarte?: Karte; legende?: string; stufe: KiStufe; rang?: number; fokus?: Wert;
  /** Karten, die nicht zur Wahl stehen (im Verlies verbraucht) */
  gesperrt?: string[];
  /** Ausrüstung: Prozent auf die eigene Kraft (wie bei der Ortswahl) */
  prozent?: number;
  /** was der Gegner mitbringt: studierte Karten, Ausrüstung (Prozent) */
  studiertGegner?: readonly string[]; prozentGegner?: number;
  hinweis?: ReactNode;
  onStart(deck: string[]): void; onZurueck(): void;
}) {
  const de = sprache === "de";
  const [wahl, setWahl] = useState<string[]>(() => aufstellung(stand, n, undefined, gesperrt) ?? []);
  const [ordnung, setOrdnung] = useState<Ordnung>({ ...ORDNUNG, nach: fokus ?? "kraft" });
  const [name, setName] = useState("");
  const [gemerkt, setGemerkt] = useState<string | null>(null);
  const studiert = useMemo(() => Object.entries(stand.karten).filter(([, st]) => st === "studiert").map(([id]) => id), [stand.karten]);
  const frei = useMemo(() => eigeneKarten(stand).filter(id => !gesperrt.includes(id)), [stand, gesperrt]);
  const max = sterneMax(stand, n);
  const sterne = wahl.reduce((x, id) => x + (karteMit(id)?.sterne ?? 0), 0);
  const dreier = wahl.filter(id => karteMit(id)?.sterne === 3).length;
  const gueltig = aufstellungGueltig(stand, wahl, n, gesperrt);
  const karten = ordne(frei.map(karteMit).filter((k): k is Karte => !!k), ordnung, sprache, wahl);
  const umschalten = (id: string) => setWahl(w => (w.includes(id) ? w.filter(x => x !== id) : w.length < n ? [...w, id] : w));
  const deck = aktuellesDeck(stand);
  const vorschlag = `${n} ${de ? "Karten" : "cards"}${fokus ? ` · ${t(WERTE.find(w => w.key === fokus)?.name, sprache)}` : ""}`;
  const betont = fokus ? [fokus] : undefined;
  const ort = fokus ? ORTE[ortFuerWert(fokus)] : undefined;

  return (
    <div className="card mx-auto flex w-full max-w-5xl flex-col gap-3 p-4" role="group" aria-label={de ? "Aufstellung wählen" : "Choose your line-up"}>
      <div className="flex flex-wrap items-center gap-3">
        {gegnerKarte && <WesenBild karte={gegnerKarte} groesse={gegnerKarte.sprite ? 64 : 52} bewegt />}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">🃏 {de ? `Duell gegen ${gegnerName}: Karten wählen` : `Duel against ${gegnerName}: choose your cards`}</h2>
          <p className="text-sm text-muted">
            {gegnerDeck.length > n
              ? (de ? `Du trittst mit ${n} Karten an. ${gegnerName} steht auf einer höheren Stufe und bringt ${gegnerDeck.length - n} Karten mehr mit (${gegnerDeck.length}).` : `You bring ${n} cards. ${gegnerName} is on a higher level and brings ${gegnerDeck.length - n} more (${gegnerDeck.length}).`)
              : (de ? `Faires Duell: Beide Seiten treten mit ${n} Karten an.` : `Fair match: both sides bring ${n} cards.`)}
            {gegnerKarte && <> <span style={{ color: KLASSEN[gegnerKarte.klasse].farbe }}>{KLASSEN[gegnerKarte.klasse].icon} {t(KLASSEN[gegnerKarte.klasse].name, sprache)}</span> <span style={{ color: "#f59e0b" }}>{"★".repeat(gegnerKarte.sterne)}</span></>}
          </p>
        </div>
      </div>
      {hinweis}

      <div className="rounded-xl border border-line bg-surface-hover/40 p-2 text-sm" role="status">
        {wahl.length === n
          ? <GegnerStaerke gegner={gegnerDeck} eigen={wahl} legende={legende} stufe={stufe} sprache={sprache} rang={rang} fokus={fokus} studiert={studiert} prozent={prozent} studiertGegner={studiertGegner} prozentGegner={prozentGegner} />
          : <span className="text-muted">{de ? `Wähle ${n} Karten, dann siehst du, wie stark ${gegnerName} im Vergleich zu deiner Aufstellung ist.` : `Pick ${n} cards to see how strong ${gegnerName} is compared with your line-up.`}{fokus && ort && <> 🎯 {de ? `Schwerpunkt: ${ort.icon} ${t(ort.name, sprache)}` : `Focus: ${ort.icon} ${t(ort.name, sprache)}`}</>}</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>🃏 <b className={wahl.length === n ? "text-ok" : ""}>{wahl.length}</b>/{n} · ★ <b className={sterne > max ? "text-bad" : ""}>{sterne}</b>/{max} · <span title={de ? `Dreisterne-Karten: höchstens ${Number.isFinite(dreiMax(stand)) ? dreiMax(stand) : "unbegrenzt"} in deiner Stufe` : `Three-star cards: at most ${Number.isFinite(dreiMax(stand)) ? dreiMax(stand) : "unlimited"} at your level`}>★★★ <b className={dreier > dreiMax(stand) ? "text-bad" : ""}>{dreier}</b>{Number.isFinite(dreiMax(stand)) ? `/${dreiMax(stand)}` : ""}</span></span>
        <button type="button" className="btn-secondary" onClick={() => setWahl(aufstellung(stand, n, deck ?? undefined, gesperrt) ?? [])}>🃏 {de ? "Aus meinem Deck" : "From my deck"}</button>
        <button type="button" className="btn-secondary" onClick={() => setWahl(besteDeck(frei, undefined, max, n, dreiMax(stand)))}>✨ {de ? "Stärkste Karten" : "Strongest cards"}</button>
        {fokus && <button type="button" className="btn-secondary" title={de ? "Karten mit hohem Wert am Schwerpunkt des Gegners zuerst" : "Cards with a high value at the opponent's focus first"}
          onClick={() => setWahl(aufstellung(stand, n, [...frei].sort((a, b) => (karteMit(b)?.werte[fokus] ?? 0) - (karteMit(a)?.werte[fokus] ?? 0)).slice(0, n), gesperrt) ?? [])}>🎯 {de ? "Auf den Schwerpunkt" : "Against the focus"}</button>}
        <button type="button" className="btn-secondary" onClick={() => setWahl([])}>{de ? "Leeren" : "Clear"}</button>
      </div>

      <details className="rounded-xl border border-line p-2 text-sm" open={(stand.vorlagen?.length ?? 0) > 0}>
        <summary className="cursor-pointer">💾 {de ? `Vorlagen (${stand.vorlagen?.length ?? 0})` : `Templates (${stand.vorlagen?.length ?? 0})`}</summary>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {(stand.vorlagen ?? []).map(v => {
            const passt = v.karten.filter(id => frei.includes(id)).length;
            return (
              <span key={v.name} className="inline-flex items-center overflow-hidden rounded-full border border-line bg-surface">
                <button type="button" className="px-2 py-0.5 hover:bg-surface-hover" title={de ? `${v.karten.length} Karten gespeichert, ${passt} davon jetzt verfügbar. Fehlende werden aufgefüllt, überzählige weggelassen.` : `${v.karten.length} cards saved, ${passt} available now. Missing ones are filled in, extra ones left out.`}
                  onClick={() => { setWahl(aufstellung(stand, n, v.karten, gesperrt) ?? []); setGemerkt(null); }}>{v.name} <span className="text-muted">({v.karten.length})</span></button>
                <button type="button" className="border-l border-line px-1.5 py-0.5 text-muted hover:bg-surface-hover" aria-label={de ? `Vorlage ${v.name} löschen` : `Delete template ${v.name}`} onClick={() => setStand(s => vorlageLoeschen(s, v.name))}>×</button>
              </span>
            );
          })}
          {!(stand.vorlagen?.length) && <span className="text-muted">{de ? "Noch keine Vorlage gespeichert." : "No template saved yet."}</span>}
        </div>
        <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); const x = (name.trim() || vorschlag); setStand(s => vorlageSpeichern(s, x, wahl)); setGemerkt(x); setName(""); }}>
          <label className="flex items-center gap-1">
            <span className="text-muted">{de ? "Name" : "Name"}</span>
            <input className="rounded-lg border border-line bg-surface px-2 py-1" value={name} maxLength={40} placeholder={vorschlag} onChange={e => setName(e.target.value)} />
          </label>
          <button type="submit" className="btn-secondary" disabled={!gueltig}>{de ? "Aufstellung speichern" : "Save line-up"}</button>
          {gemerkt && <span className="text-ok" role="status">✓ {de ? `»${gemerkt}« gespeichert` : `Saved “${gemerkt}”`}</span>}
        </form>
      </details>

      <Ordner ordnung={ordnung} setOrdnung={setOrdnung} sprache={sprache} mitDeck />
      <div className="flex flex-wrap gap-2">
        {karten.map(k => {
          const drin = wahl.includes(k.id);
          return <KleinKarte key={k.id} karte={k} sprache={sprache} gewaehlt={drin} aus={!drin && wahl.length >= n} studiert={studiert.includes(k.id)} betont={betont} onClick={() => umschalten(k.id)} />;
        })}
        {karten.length === 0 && <p className="text-sm text-muted">{de ? "Keine Karte passt zu diesem Filter." : "No card matches this filter."}</p>}
      </div>
      {gesperrt.length > 0 && <p className="text-xs text-muted">{de ? `Im Verlies stehen nur die Karten des Decks zur Wahl, mit dem du hineingegangen bist (${gesperrt.length} andere nicht).` : `In the dungeon you can only choose from the deck you entered with (${gesperrt.length} others are out).`}</p>}

      <div className="sticky bottom-2 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-line bg-surface p-2 shadow">
        {!gueltig && <span className="mr-auto text-sm text-bad">{wahl.length !== n ? (de ? `Noch ${n - wahl.length} Karten wählen.` : `Pick ${n - wahl.length} more cards.`) : (de ? `Zu viele Sterne: höchstens ${max}.` : `Too many stars: at most ${max}.`)}</span>}
        <button type="button" className="btn-secondary" onClick={onZurueck}>{de ? "Zurück" : "Back"}</button>
        <button type="button" className="btn-primary" disabled={!gueltig} onClick={() => onStart(wahl)}>⚔️ {de ? "Mit dieser Aufstellung antreten" : "Fight with this line-up"}</button>
      </div>
    </div>
  );
}
