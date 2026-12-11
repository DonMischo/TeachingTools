"use client";
/** Das Sammelbuch: alle Karten einer Region, Wiki-Seite der getroffenen, Studieren für den goldenen Rahmen. */
import { useEffect, useMemo, useState } from "react";
import { KARTEN, REGIONEN, SPIELBARE_REGIONEN, t, texteLaden, type Karte, type Sprache, type WesenText } from "@/lib/bestiarium/daten";
import { begleiterRadius, zaehlen, type Stand } from "@/lib/bestiarium/stand";
import { WesenKarte } from "./WesenKarte";
import { Fenster, Studieren } from "./Begegnung";
import { Vorlesen } from "./Vorlesen";
import { istGefiltert, Ordner, ORDNUNG, ordne, type Ordnung } from "./Ordnung";
import { aktuellesDeck } from "@/lib/bestiarium/deck";
import { fokusText, kannDuell, wesenFokus } from "@/lib/bestiarium/gegner";

const ABSCHNITTE: { key: "origin_and_history" | "stories_and_traits" | "today"; de: string; en: string }[] = [
  { key: "origin_and_history", de: "Herkunft und Geschichte", en: "Origin and history" },
  { key: "stories_and_traits", de: "Geschichten und Eigenschaften", en: "Stories and traits" },
  { key: "today", de: "Heute", en: "Today" },
];
/** Regionsfilter »Alle« */
const ALLE = "alle";
type Filter = "alle" | "gesammelt" | "studiert" | "ungelernt" | "geruechte" | "offen";

export default function Sammelbuch({ stand, sprache, onStudiert, neu, onBegleiter, studiere, onStudiereBegonnen }: {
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

  const deck = useMemo(() => aktuellesDeck(stand) ?? [], [stand]);
  const karten = useMemo(() => {
    const alle = KARTEN.filter(k => region === ALLE || k.region === region).filter(k => {
      const s = stand.karten[k.id];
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
    return [...ordne(alle.filter(bekannt), ordnung, sprache, deck), ...(istGefiltert(ordnung) ? [] : rest)];
  }, [region, filter, stand.karten, sprache, ordnung, deck]);
  const z = zaehlen(stand, region === ALLE ? undefined : region);
  const de = sprache === "de";
  const text = offen ? texte[offen.id] : undefined;
  const seite = text?.wiki[sprache] ?? text?.wiki.en;
  const stufeOffen = offen ? stand.karten[offen.id] : undefined;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={`chip ${region === ALLE ? "chip-on" : ""}`} onClick={() => setRegion(ALLE)}>🌍 {sprache === "de" ? "Alle" : "All"}</button>
        {Object.entries(REGIONEN).map(([rk, r]) => {
          const spielbar = (SPIELBARE_REGIONEN as readonly string[]).includes(rk);
          return (
            <button key={rk} type="button" className={`chip ${region === rk ? "chip-on" : ""}`} onClick={() => setRegion(rk)}
              title={spielbar ? undefined : de ? "Diese Region kommt noch" : "This region is coming"}>
              {spielbar ? "" : "🔒 "}{t(r.name, sprache)}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm">
          <b>{z.getroffen}</b>/{z.gesamt} {de ? "gesammelt" : "collected"} · <b>{z.studiert}</b> {de ? "studiert" : "studied"} · <b>{z.geruecht}</b> {de ? "Gerüchte" : "rumours"}
        </p>
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface text-sm">
          {(["alle", "gesammelt", "studiert", "ungelernt", "geruechte", "offen"] as Filter[]).map(f => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`px-2.5 py-1 rounded-lg ${filter === f ? "bg-accent text-accent-fg" : ""}`}>
              {de ? { alle: "Alle", gesammelt: "Gesammelt", studiert: "⭐ Studiert", ungelernt: "📚 Nicht studiert", geruechte: "Gerüchte", offen: "Unbekannt" }[f] : { alle: "All", gesammelt: "Collected", studiert: "⭐ Studied", ungelernt: "📚 Not studied", geruechte: "Rumours", offen: "Unknown" }[f]}
            </button>
          ))}
        </div>
      </div>
      <Ordner ordnung={ordnung} setOrdnung={setOrdnung} sprache={sprache} mitDeck />
      <div className="grid gap-3 justify-items-center" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(196px, 1fr))" }}>
        {karten.map(k => (
          <WesenKarte key={k.id} karte={k} stufe={stand.karten[k.id]} sprache={sprache} spur={texte[k.id]?.spur} hintergrund={texte[k.id]?.hintergrund} neu={neu === k.id} kopien={stand.kopien?.[k.id]} hinweis={stand.karten[k.id] === "geruecht" && kannDuell(k) ? fokusText(wesenFokus(k), sprache) : undefined}
            onClick={stand.karten[k.id] ? () => { setOffen(k); setLernt(false); } : undefined} />
        ))}
      </div>

      {offen && (
        <Fenster titel={t(offen.name, sprache)} onSchliessen={() => setOffen(null)}>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex justify-center"><WesenKarte karte={offen} stufe={stufeOffen} sprache={sprache} hintergrund={text?.hintergrund} spur={text?.spur} gross hinweis={stufeOffen === "geruecht" && kannDuell(offen) ? fokusText(wesenFokus(offen), sprache) : undefined} /></div>
            <div className="flex-1 min-w-0 flex flex-col gap-2 text-sm">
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
