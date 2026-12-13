"use client";
/** Das Sammelbuch: alle Karten einer Region, Wiki-Seite der getroffenen, Studieren für den goldenen Rahmen. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BuchIcon } from "./BuchIcon";
import { KARTEN, REGIONEN, SPIELBARE_REGIONEN, t, texteLaden, type Karte, type Sprache, type WesenText } from "@/lib/bestiarium/daten";
import { begleiterRadius, zaehlen, type Stand, type Vorlage } from "@/lib/bestiarium/stand";
import { WesenKarte } from "./WesenKarte";
import { Fenster, Studieren } from "./Begegnung";
import { Vorlesen } from "./Vorlesen";
import { istGefiltert, Ordner, ORDNUNG, ordne, type Ordnung } from "./Ordnung";
import { aktuellesDeck, eigeneKarten } from "@/lib/bestiarium/deck";
import DeckKopf, { deckVon } from "./DeckKopf";
import { fokusText, kannDuell, wesenFokus } from "@/lib/bestiarium/gegner";
import HINWEISE_DATEI from "@/lib/bestiarium/hinweise.json";

const HINWEISE = HINWEISE_DATEI as Record<string, { de: string; en: string }>;

const ABSCHNITTE: { key: "origin_and_history" | "stories_and_traits" | "today"; de: string; en: string }[] = [
  { key: "origin_and_history", de: "Herkunft und Geschichte", en: "Origin and history" },
  { key: "stories_and_traits", de: "Geschichten und Eigenschaften", en: "Stories and traits" },
  { key: "today", de: "Heute", en: "Today" },
];
/** Regionsfilter »Alle« */
const ALLE = "alle";
type Filter = "alle" | "favoriten" | "gesammelt" | "studiert" | "ungelernt" | "geruechte" | "offen";

export default function Sammelbuch({ stand, sprache, onStudiert, neu, onBegleiter, studiere, onStudiereBegonnen, vorn, modus = "sammlung", setDeck, setFavoriten, setVorlagen }: {
  setFavoriten?(f: string[]): void; setVorlagen?(v: Vorlage[]): void;
  /** gleiche Seite, anderer Modus: im Deck-Modus legt ein Klick die Karte ins Deck oder heraus */
  modus?: "sammlung" | "deck"; setDeck?(d: string[]): void;
  /** steht am Anfang der Werkzeugleiste (der Schalter Sammlung/Deck) */
  vorn?: ReactNode;
  stand: Stand; sprache: Sprache; onStudiert(id: string): void; neu?: string | null;
  /** Karte, die sofort zum Studieren geöffnet werden soll (Knopf in der Feier einer neuen Karte) */
  studiere?: string | null; onStudiereBegonnen?(): void;
  /** dieses Wesen als Begleiter wählen (oder wieder nach Hause schicken) */
  onBegleiter?(id: string): void;
}) {
  const [region, setRegion] = useState<string>(stand.region);
  const [filter, setFilter] = useState<Filter>("alle");
  const [ordnung, setOrdnung] = useState<Ordnung>(ORDNUNG);
  const [texte, setTexte] = useState<Record<string, WesenText>>({});
  const [offen, setOffen] = useState<Karte | null>(null);
  const [lernt, setLernt] = useState(false);
  useEffect(() => {
    const k = studiere ? KARTEN.find(x => x.id === studiere) : null;
    if (!k) return;
    setRegion(k.region); setFilter("alle"); setOffen(k); setLernt(true);
    onStudiereBegonnen?.();
  }, [studiere]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let an = true;
    // »Alle«: die Texte aller spielbaren Regionen zusammen
    const regionen = region === ALLE ? [...SPIELBARE_REGIONEN] : [region];
    Promise.all(regionen.map(r => texteLaden(r))).then(xs => an && setTexte(Object.assign({}, ...xs)));
    return () => { an = false; };
  }, [region]);

  const imDeck = modus === "deck";
  const deck = useMemo(() => (imDeck ? deckVon(stand) : aktuellesDeck(stand) ?? []), [stand, imDeck]);
  const umschalten = (id: string) => setDeck?.(deck.includes(id) ? deck.filter(x => x !== id) : [...deck, id]);
  const karten = useMemo(() => {
    const eigen = new Set(eigeneKarten(stand));
    const alle = KARTEN.filter(k => region === ALLE || k.region === region).filter(k => !imDeck || eigen.has(k.id)).filter(k => {
      const s = stand.karten[k.id];
      if (filter === "favoriten") return !!stand.favoriten?.includes(k.id);
      if (filter === "gesammelt") return s === "getroffen" || s === "studiert";
      if (filter === "studiert") return s === "studiert";
      if (filter === "ungelernt") return s === "getroffen";   // gesammelt, aber noch nicht studiert
      if (filter === "geruechte") return s === "geruecht";
      if (filter === "offen") return !s;
      return true;
    });
    // Sortiert und gefiltert wird nur, was man kennt: Werte unbekannter Karten bleiben geheim
    const bekannt = (k: Karte) => stand.karten[k.id] === "getroffen" || stand.karten[k.id] === "studiert";
    const rest = alle.filter(k => !bekannt(k)).sort((a, b) => (stand.karten[a.id] ? 0 : 1) - (stand.karten[b.id] ? 0 : 1) || t(a.name, sprache).localeCompare(t(b.name, sprache)));
    return [...ordne(alle.filter(bekannt), ordnung, sprache, deck), ...(istGefiltert(ordnung) || imDeck ? [] : rest)];
  }, [region, filter, stand, sprache, ordnung, deck, imDeck]);
  const z = zaehlen(stand, region === ALLE ? undefined : region);
  const de = sprache === "de";
  const text = offen ? texte[offen.id] : undefined;
  const seite = text?.wiki[sprache] ?? text?.wiki.en;
  const stufeOffen = offen ? stand.karten[offen.id] : undefined;

  return (
    <div className="flex flex-col gap-3">
      {/* Eine Zeile: Schalter, Region, Status, Sortierung und Filter als Auswahllisten, dahinter die Zählung */}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {vorn}
        <select className="rounded-lg border border-line bg-surface px-2 py-1" aria-label={de ? "Region" : "Region"} title={de ? "Region" : "Region"} value={region} onChange={e => setRegion(e.target.value)}>
          <option value={ALLE}>🌍 {de ? "Alle Regionen" : "All regions"}</option>
          {Object.entries(REGIONEN).map(([rk, r]) => {
            const spielbar = (SPIELBARE_REGIONEN as readonly string[]).includes(rk);
            return <option key={rk} value={rk}>{spielbar ? "" : "🔒 "}{t(r.name, sprache)}</option>;
          })}
        </select>
        <select className="rounded-lg border border-line bg-surface px-2 py-1" aria-label={de ? "Zeige" : "Show"} title={de ? "Zeige" : "Show"} value={filter} onChange={e => setFilter(e.target.value as Filter)}>
          {(["alle", "favoriten", "gesammelt", "studiert", "ungelernt", "geruechte", "offen"] as Filter[]).map(f => (
            <option key={f} value={f}>{de ? { alle: "Alle Karten", favoriten: "♥ Favoriten", gesammelt: "Gesammelt", studiert: "⭐ Studiert", ungelernt: "📚 Nicht studiert", geruechte: "Gerüchte", offen: "Unbekannt" }[f] : { alle: "All cards", favoriten: "♥ Favorites", gesammelt: "Collected", studiert: "⭐ Studied", ungelernt: "📚 Not studied", geruechte: "Rumours", offen: "Unknown" }[f]}</option>
          ))}
        </select>
        <Ordner ordnung={ordnung} setOrdnung={setOrdnung} sprache={sprache} mitDeck kompakt />
        <span className="ml-auto inline-flex items-center gap-2 whitespace-nowrap text-muted" title={de ? "gesammelt · studiert · Gerüchte" : "collected · studied · rumours"}>
          <span className="inline-flex items-center gap-1"><BuchIcon stufe="getroffen" groesse={16} /><b className="text-fg">{z.getroffen}</b>/{z.gesamt}</span>
          <span aria-hidden className="size-1.5 rounded-full bg-muted" />
          <span className="inline-flex items-center gap-1">⭐ <b className="text-fg">{z.studiert}</b></span>
          <span aria-hidden className="size-1.5 rounded-full bg-muted" />
          <span className="inline-flex items-center gap-1">❔ <b className="text-fg">{z.geruecht}</b></span>
        </span>
      </div>
      {imDeck && setDeck && setVorlagen && <DeckKopf stand={stand} sprache={sprache} setDeck={setDeck} setVorlagen={setVorlagen} />}
      {/* Ein Raster für beide Modi: feste Spalten in Kartenbreite, damit nichts springt */}
      <div className="grid gap-3 justify-center" style={{ gridTemplateColumns: "repeat(auto-fill, 216px)" }}>
        {karten.map(k => {
          const s = stand.karten[k.id];
          const karte = (
            <WesenKarte key={k.id} karte={k} stufe={s} sprache={sprache} spur={texte[k.id]?.spur} hintergrund={texte[k.id]?.hintergrund} neu={neu === k.id} kopien={stand.kopien?.[k.id]}
              hinweis={s === "geruecht" && kannDuell(k) ? fokusText(wesenFokus(k), sprache) : undefined}
              onClick={imDeck ? () => umschalten(k.id) : s ? () => { setOffen(k); setLernt(false); } : undefined} />
          );
          const drin = deck.includes(k.id);
          const lieb = !!stand.favoriten?.includes(k.id);
          const herz = (s === "getroffen" || s === "studiert") && setFavoriten && (
            <button type="button" aria-pressed={lieb} onClick={() => setFavoriten(lieb ? (stand.favoriten ?? []).filter(x => x !== k.id) : [...(stand.favoriten ?? []), k.id])}
              className={`absolute bottom-1.5 left-1.5 z-10 size-6 grid place-items-center rounded-full text-sm shadow border border-line hover:bg-surface-hover ${lieb ? "bg-surface text-red-500" : "bg-surface/90 text-muted"}`}
              title={lieb ? (de ? "Aus den Favoriten nehmen" : "Remove from favorites") : (de ? "Zu den Favoriten" : "Add to favorites")}>{lieb ? "♥" : "♡"}</button>
          );
          if (!imDeck) return herz ? <div key={k.id} className="relative rounded-2xl">{karte}{herz}</div> : karte;
          return (
            <div key={k.id} className={`relative rounded-2xl transition-opacity ${drin ? "" : "opacity-55"}`}>
              {karte}
              {herz}
              <button type="button" onClick={() => { setOffen(k); setLernt(false); }} className="absolute bottom-1.5 right-1.5 z-10 size-6 grid place-items-center rounded-full bg-surface/90 text-xs shadow border border-line hover:bg-surface-hover"
                title={de ? "Ganze Karte ansehen" : "View full card"} aria-label={de ? `${t(k.name, sprache)} in voller Größe` : `${t(k.name, sprache)} full size`}>🔍</button>
              {drin && <span className="absolute -top-2 -right-2 z-10 rounded-full bg-accent text-accent-fg px-2 text-xs font-bold shadow">✓</span>}
            </div>
          );
        })}
      </div>

      {offen && (
        <Fenster titel={t(offen.name, sprache)} onSchliessen={() => setOffen(null)}>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex justify-center"><WesenKarte karte={offen} stufe={stufeOffen} sprache={sprache} hintergrund={text?.hintergrund} spur={text?.spur} gross hinweis={stufeOffen === "geruecht" && kannDuell(offen) ? fokusText(wesenFokus(offen), sprache) : undefined} /></div>
            <div className="flex-1 min-w-0 flex flex-col gap-2 text-sm">
              {/* Was zu diesem Wesen zu beachten ist, etwa warum es nicht abgebildet wird */}
              {HINWEISE[offen.id] && <p role="note" className="rounded-lg border border-line bg-surface-hover p-2">ℹ️ {t(HINWEISE[offen.id], sprache)}</p>}
              {stufeOffen === "geruecht" ? (
                <p className="text-muted">{de ? "Du hast nur Gerüchte gehört. Finde das Wesen, um seine Seite im Bestiarium zurückzuholen." : "You have only heard rumours. Find the creature to bring back its page."}</p>
              ) : !seite ? (
                <p className="text-muted">{de ? "Diese Seite wird noch geprüft." : "This page is still being checked."}</p>
              ) : stufeOffen === "studiert" || lernt === false ? (
                <>
                  <div className="flex items-start gap-2">
                    <p className="font-semibold flex-1">{seite.summary}</p>
                    <Vorlesen sprache={sprache} text={stufeOffen === "studiert" ? [seite.summary, ...ABSCHNITTE.flatMap(a => [a[sprache] + ".", seite[a.key]])] : seite.summary} />
                  </div>
                  {stufeOffen === "studiert" ? ABSCHNITTE.map(a => (
                    <div key={a.key}><h3 className="font-bold">{a[sprache]}</h3><p>{seite[a.key]}</p></div>
                  )) : <p className="text-muted">{de ? "Studiere die Karte, um die ganze Seite zu lesen: Lies die Kurzfassung und beantworte zwei Fragen." : "Study the card to read the whole page: read the summary and answer two questions."}</p>}
                  {stufeOffen === "studiert" && <p className="italic">🤔 {seite.think_about_it}</p>}
                  {stufeOffen === "getroffen" && (
                    <button className="btn-primary self-start" onClick={() => setLernt(true)}>⭐ {de ? "Studieren" : "Study"}</button>
                  )}
                </>
              ) : (
                <>
                  {/* Die Kurzfassung gehört zum Studieren: Viele Antworten stehen nur dort */}
                  <div className="flex items-start gap-2">
                    <p className="font-semibold flex-1">{seite.summary}</p>
                    <Vorlesen sprache={sprache} text={[seite.summary, ...ABSCHNITTE.flatMap(a => [a[sprache] + ".", seite[a.key]])]} />
                  </div>
                  {ABSCHNITTE.map(a => <div key={a.key}><h3 className="font-bold">{a[sprache]}</h3><p>{seite[a.key]}</p></div>)}
                  {text && <Studieren text={text} sprache={sprache} onFertig={ok => ok && onStudiert(offen.id)} />}
                </>
              )}
              {text && text.quellen.length > 0 && stufeOffen !== "geruecht" && (
                <details className="text-xs text-muted">
                  <summary>{de ? "Quellen" : "Sources"}</summary>
                  <ul className="list-disc pl-4">{text.quellen.map(q => <li key={q}><a className="underline break-all" href={q} target="_blank" rel="noreferrer">{q}</a></li>)}</ul>
                </details>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {setFavoriten && (stufeOffen === "getroffen" || stufeOffen === "studiert") && (() => {
              const lieb = !!stand.favoriten?.includes(offen.id);
              return (
                <button type="button" className={lieb ? "btn-primary" : "btn-secondary"} aria-pressed={lieb} onClick={() => setFavoriten(lieb ? (stand.favoriten ?? []).filter(x => x !== offen.id) : [...(stand.favoriten ?? []), offen.id])}
                  title={lieb ? (de ? "Aus den Favoriten nehmen" : "Remove from favorites") : (de ? "Zu den Favoriten" : "Add to favorites")}>{lieb ? "♥" : "♡"} {de ? "Favorit" : "Favorite"}</button>
              );
            })()}
            {onBegleiter && (stufeOffen === "getroffen" || stufeOffen === "studiert") && (
              <button className={stand.begleiter === offen.id ? "btn-primary" : "btn-secondary"} aria-pressed={stand.begleiter === offen.id} onClick={() => onBegleiter(offen.id)}
                title={de ? `Läuft mit und holt Gegenstände im Umkreis von ${begleiterRadius(offen)} Feldern. Seltenere Wesen reichen weiter.` : `Walks with you and fetches items within ${begleiterRadius(offen)} cells. Rarer creatures reach further.`}>
                🐾 {stand.begleiter === offen.id ? (de ? "Begleitet dich" : "Is your companion") : de ? `Als Begleiter mitnehmen (${begleiterRadius(offen)} Felder)` : `Take as companion (${begleiterRadius(offen)} cells)`}
              </button>
            )}
            <button className="btn-secondary" onClick={() => setOffen(null)}>{de ? "Schließen" : "Close"}</button>
          </div>
        </Fenster>
      )}
    </div>
  );
}
