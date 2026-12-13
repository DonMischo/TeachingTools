"use client";
/**
 * Ein Verlies (lib/bestiarium/verlies.ts): Am Eingang stehen die beiden Werte, die Einstufung (normal, schwer, episch, legendär)
 * und wie viele Karten in den Begegnungen angreifen. Man geht mit einem Deck hinein, nicht mit der ganzen Sammlung; dann folgt
 * Begegnung für Begegnung ein kurzer Kampf Karte gegen Karte, zuletzt das Duell im Innersten mit dem ganzen Deck.
 */
import { useEffect, useMemo, useState } from "react";
import { useGemerkt } from "@/hooks/useGemerkt";
import type { Avatar } from "@/components/gebaeude/avatar";
import VerliesWelt from "./VerliesWelt";
import Hinterhalt from "./Hinterhalt";
import { DINGE } from "@/lib/bestiarium/gegenstaende";
import {
  WAECHTER_VERSUCHE, fundStatus, fundstellen, hebeFund, hinterhaltAbgewehrt, hinterhaltKampf, verliesTiefe, waechterStand, waechterVerloren, weckeWaechter,
} from "@/lib/bestiarium/verliesFunde";
import { KLASSEN, WERTE, karteMit, t, type Karte, type Sprache } from "@/lib/bestiarium/daten";
import { aktuellesDeck, eigeneKarten, eigenesDeckGueltig, kartenFuer } from "@/lib/bestiarium/deck";
import type { Stand } from "@/lib/bestiarium/stand";
import { dreiMax, sterneMax, stufeNr } from "@/lib/bestiarium/stufen";
import { abgestimmtesDeck, aussicht, betreten, deckWert, freieKarten, gangIn, raumErgebnis, raumKampf, raumWert, SCHWERE, SCHWEREN, verlassen, verliesGroesse, vorschlag, type Aussicht, type RaumErgebnis, type Verlies } from "@/lib/bestiarium/verlies";
import { Fenster } from "./Begegnung";
import { KleinKarte } from "./KleinKarte";

const AUSSICHT: Record<Aussicht, { de: string; en: string; farbe: string }> = {
  gut: { de: "reicht gut", en: "comfortable", farbe: "#16a34a" },
  knapp: { de: "reicht knapp", en: "just enough", farbe: "#ca8a04" },
  zuSchwach: { de: "zu schwach", en: "too weak", farbe: "#dc2626" },
};

export default function VerliesFenster({ v, stand, setStand, sprache, ruhtBis, avatar, onInnerstes, onSchliessen }: {
  v: Verlies; stand: Stand; setStand(f: (s: Stand) => Stand): void; sprache: Sprache; avatar?: Avatar;
  /** das Verlies ist gerade leer (vor kurzem geschafft): bis dahin */
  ruhtBis?: number;
  /** zum Duell im Innersten */
  onInnerstes(): void; onSchliessen(): void;
}) {
  const de = sprache === "de";
  const gang = gangIn(stand, v.key);
  const [wahl, setWahl] = useState<string[]>([]);
  const [letztes, setLetztes] = useState<(RaumErgebnis & { raum: number }) | null>(null);
  const [deckNr, setDeckNr] = useState(0);
  // Begehen (Karte) oder Liste; die Karte öffnet bei Ankunft die Begegnung, nach dem Kampf geht es zurück auf die Karte
  const [ansicht, setAnsicht] = useGemerkt<"karte" | "liste">("hp_bestiarium_verlies_ansicht", "karte");
  const [kampfOffen, setKampfOffen] = useState(false);
  useEffect(() => { setKampfOffen(false); }, [gang?.raum]);
  // Erzadern: Material in den Gängen, manche bewacht (Hinterhalt)
  const [hinterhaltNr, setHinterhaltNr] = useState<number | null>(null);
  const [fundText, setFundText] = useState<string | null>(null);
  const mal = stand.verliese?.[v.key]?.mal ?? 0;
  const funde = useMemo(() => fundstellen(v, mal, verliesTiefe(v), karteMit), [v, mal]);
  const aderStand = funde.map(f => fundStatus(stand, v, f));
  const wachen = funde.map(f => waechterStand(stand, v, f));
  const stoffText = (ids: string[]) => ids.map(id => `${DINGE[id]?.icon ?? ""} ${t(DINGE[id]?.name, sprache)}`).join(", ");
  const studiert = useMemo(() => Object.entries(stand.karten).filter(([, st]) => st === "studiert").map(([id]) => id), [stand.karten]);
  const haupt = WERTE.find(w => w.key === v.haupt)!, neben = WERTE.find(w => w.key === v.neben)!;
  const name = (v.spass ? "🎈 " : "") + t(v.name, sprache);
  const sch = SCHWERE[v.schwere];
  const meinDeck = aktuellesDeck(stand);
  // Decks, mit denen man hineingehen kann: das eigene, eines, das das Spiel auf die beiden Werte abstimmt, und passende Vorlagen
  const decks = useMemo(() => {
    const limit = kartenFuer(stand);
    const aus: { name: string; karten: string[]; hinweis?: string }[] = [];
    if (meinDeck) aus.push({ name: de ? "Mein Deck" : "My deck", karten: meinDeck });
    const passend = abgestimmtesDeck(v, eigeneKarten(stand), limit, sterneMax(stand, limit), studiert, dreiMax(stand));
    if (eigenesDeckGueltig(stand, passend) && !(meinDeck && passend.length === meinDeck.length && passend.every(id => meinDeck.includes(id))))
      aus.push({ name: de ? "Abgestimmtes Deck" : "Tuned deck", karten: passend, hinweis: de ? "Das Spiel wählt aus deiner Sammlung die Karten mit dem höchsten Kampfwert für dieses Verlies. Dein eigenes Deck bleibt, wie es ist." : "The game picks the cards with the highest value for this dungeon from your collection. Your own deck stays as it is." });
    for (const vl of stand.vorlagen ?? []) if (eigenesDeckGueltig(stand, vl.karten)) aus.push({ name: `💾 ${vl.name}`, karten: vl.karten });
    return aus.map(d => ({ ...d, wert: deckWert(v, d.karten, studiert), aussicht: aussicht(v, d.karten, studiert) }));
  }, [stand, v, studiert, meinDeck, de]);
  const gewaehlt = decks[Math.min(deckNr, decks.length - 1)];
  const verbraucht = gang?.verbraucht ?? [];
  const gangDeck = gang?.deck ?? meinDeck ?? [];
  const frei = freieKarten(gang, gangDeck);
  const wert = (id: string) => raumWert(karteMit(id), v.haupt, v.neben, studiert.includes(id));
  const kenntBoss = !!stand.karten[v.boss.id];
  const groesse = verliesGroesse(v.stufe);
  const marke = (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: sch.farbe }}
      title={de ? `Anspruch ${v.anspruch} von einem Höchstwert von ${v.hoechst}: ${Math.round(v.wertung * 100)} %` : `Demand ${v.anspruch} of a maximum of ${v.hoechst}: ${Math.round(v.wertung * 100)} %`}>
      {v.spass ? (de ? "Spaß" : "Fun") : t(sch.name, sprache)}
    </span>
  );
  const werteZeile = (
    <p className="rounded-xl border border-line bg-surface-hover/40 p-2 text-sm">
      {de ? "Dieses Verlies steht unter" : "This dungeon is ruled by"} <b>{haupt.icon} {t(haupt.name, sprache)}</b> ({de ? "Hauptwert, zählt ganz" : "major stat, counts in full"}) {de ? "und" : "and"} <b>{neben.icon} {t(neben.name, sprache)}</b> ({de ? "Nebenwert, zählt halb" : "minor stat, counts half"}).
    </p>
  );

  let inhalt;
  if (ruhtBis && ruhtBis > Date.now() && !gang) {
    const min = Math.max(1, Math.ceil((ruhtBis - Date.now()) / 60000));
    inhalt = (
      <>
        <p className="text-sm">{de ? `Hier ist es still: Du hast das Wesen im Innersten gerade erst besiegt. In etwa ${min} Minute${min === 1 ? "" : "n"} zieht ein anderes ein.` : `It is quiet here: you have just beaten the creature at the heart. Another moves in in about ${min} minute${min === 1 ? "" : "s"}.`}</p>
        <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={onSchliessen}>{de ? "Schließen" : "Close"}</button></div>
      </>
    );
  } else if (!gang) {
    inhalt = (
      <>
        {werteZeile}
        {v.spass && <p className="rounded-xl border border-line bg-surface-hover/40 p-2 text-sm">🎈 {de ? "Ein Spaß-Verlies: kürzer, leichter und mit einem schwächeren Wesen im Innersten. Dafür gibt es nur wenig und einfaches Material." : "A fun dungeon: shorter, easier, with a weaker creature at the heart. In return it holds little, plain material."}</p>}
        {!v.spass && <p className="text-sm text-muted">⚒️ {de ? "Hier unten liegt seltenes Material für die Schmiede: je schwerer das Verlies, desto besser." : "Rare smithing material lies down here: the harder the dungeon, the better."}</p>}
        <div className="rounded-xl border-2 p-2 text-sm" style={{ borderColor: sch.farbe }}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <b>{de ? `${v.karten} Angreifer in ${v.raeume.length} Begegnungen` : `${v.karten} attackers in ${v.raeume.length} encounters`}</b>
            <span className="tabular-nums text-muted" title={de ? "So viele Karten greifen je Begegnung an: Es werden mehr, und sie werden stärker, je tiefer du kommst." : "Cards attacking per encounter: more of them, and stronger, the deeper you go."}>{v.raeume.map(r => r.angreifer.length).join(" · ")}</span>
          </div>
          <div className="mt-1">
            {de ? "Anspruch" : "Demand"} <b className="tabular-nums">{v.anspruch}</b>
            <span className="text-muted"> = {haupt.icon} {v.summeHaupt} + ½ × {neben.icon} {v.summeNeben} · {Math.round(v.wertung * 100)} % {de ? `des Höchstwerts ${v.hoechst}` : `of the maximum ${v.hoechst}`}</span>
          </div>
          <div className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-surface-hover" role="img" aria-label={`${Math.round(v.wertung * 100)} %`}>
            {SCHWEREN.map((x, i) => <span key={x} className="absolute top-0 h-full opacity-30" style={{ left: `${SCHWERE[x].ab * 125}%`, width: `${((SCHWEREN[i + 1] ? SCHWERE[SCHWEREN[i + 1]].ab : 0.8) - SCHWERE[x].ab) * 125}%`, background: SCHWERE[x].farbe }} />)}
            <span className="absolute top-0 h-full w-1 rounded bg-fg" style={{ left: `calc(${Math.min(100, v.wertung * 125)}% - 2px)` }} />
          </div>
          <p className="mt-1 text-xs text-muted">{de
            ? `Der Höchstwert ist, was das beste denkbare Deck mit ${groesse.bis} Karten (dem größten deiner Stufe »${t(stufeNr(v.stufe).name, "de")}«) in diesen beiden Werten aufbrächte. Verliese deiner Stufe haben ${groesse.von} bis ${groesse.bis} Angreifer.`
            : `The maximum is what the best possible deck of ${groesse.bis} cards (the largest at your level “${t(stufeNr(v.stufe).name, "en")}”) would bring in these two stats. Dungeons at your level have ${groesse.von} to ${groesse.bis} attackers.`}</p>
        </div>
        <ul className="list-disc pl-5 text-sm">
          <li><b>{de ? "Du gehst mit einem Deck hinein, nicht mit deiner ganzen Sammlung." : "You enter with a deck, not with your whole collection."}</b></li>
          <li>{de ? "Je Begegnung hältst du mit höchstens einer Karte mehr dagegen. Jede Karte zählt Hauptwert plus halben Nebenwert, studierte +1. Gleichstand reicht dir." : "Per encounter you answer with at most one card more. Each card counts its major stat plus half its minor stat, studied ones +1. A tie is enough for you."}</li>
          <li>{de ? "Jede eingesetzte Karte ist für die übrigen Begegnungen verbraucht." : "Every card you use is spent for the remaining encounters."}</li>
          <li>{de ? "Im Innersten wartet ein gewöhnliches Kartenduell: Dafür hast du dein ganzes Deck wieder." : "A regular card duel waits at the heart: you get your whole deck back for it."}</li>
        </ul>
        <div className="flex items-center gap-3 rounded-xl border-2 p-2" style={{ borderColor: KLASSEN[v.boss.klasse].farbe, background: `${KLASSEN[v.boss.klasse].farbe}14` }}>
          <span className="text-3xl" aria-hidden>{v.legendaer ? "⚡" : "👁️"}</span>
          <div className="text-sm leading-tight">
            <b>{de ? "Im Innersten" : "At the heart"}: {kenntBoss ? t(v.boss.name, sprache) : de ? "ein starkes Wesen" : "a strong creature"}</b>
            <div><span style={{ color: KLASSEN[v.boss.klasse].farbe }}>{KLASSEN[v.boss.klasse].icon} {t(KLASSEN[v.boss.klasse].name, sprache)}</span> · <span style={{ color: "#f59e0b" }}>{"★".repeat(v.boss.sterne)}</span>{v.legendaer && <> · {de ? "legendär" : "legendary"}</>}
              <span className="text-muted"> · {de ? `spielt als ${t(stufeNr(v.rang).name, "de")}` : `plays as ${t(stufeNr(v.rang).name, "en")}`}</span></div>
          </div>
        </div>
        {decks.length ? (
          <fieldset className="flex flex-col gap-1.5 text-sm">
            <legend className="mb-1 font-semibold">{de ? "Mit welchem Deck gehst du hinein?" : "Which deck do you take in?"}</legend>
            {decks.map((d, i) => {
              const an = d === gewaehlt, au = AUSSICHT[d.aussicht.art];
              return (
                <button key={d.name} type="button" role="radio" aria-checked={an} onClick={() => setDeckNr(i)} title={d.hinweis}
                  className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-xl border-2 px-3 py-1.5 text-left ${an ? "border-accent bg-accent/10" : "border-line bg-surface hover:bg-surface-hover"}`}>
                  <b className="flex-1">{an ? "◉" : "○"} {d.name}</b>
                  <span className="text-muted">{d.karten.length} {de ? "Karten" : "cards"}</span>
                  <span className="tabular-nums">{de ? "bringt" : "brings"} <b>{d.wert}</b> / {v.anspruch}</span>
                  <b style={{ color: au.farbe }}>{au[sprache]}{d.aussicht.art === "zuSchwach" && <span className="font-normal"> ({de ? `bis Begegnung ${d.aussicht.bis} von ${v.raeume.length}` : `up to encounter ${d.aussicht.bis} of ${v.raeume.length}`})</span>}</b>
                </button>
              );
            })}
          </fieldset>
        ) : <p className="text-sm text-bad">{de ? "Du brauchst ein Deck aus mindestens zwölf Karten." : "You need a deck of at least twelve cards."}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" onClick={onSchliessen}>{de ? "Später" : "Later"}</button>
          <button className="btn-primary" autoFocus disabled={!gewaehlt} onClick={() => { if (gewaehlt) setStand(s => betreten(s, v.key, gewaehlt.karten, v.stufe)); setWahl([]); setLetztes(null); }}>🕯️ {de ? "Hineingehen" : "Enter"}</button>
        </div>
      </>
    );
  } else if (gang.raum >= v.raeume.length) {
    inhalt = (
      <>
        <p className="text-sm">🚪 {de ? `Alle ${v.raeume.length} Begegnungen liegen hinter dir. Vor dir öffnet sich das Innerste.` : `All ${v.raeume.length} encounters are behind you. The heart of the dungeon opens.`}</p>
        {werteZeile}
        <p className="text-sm">{de ? `Für das Duell hast du dein ganzes Deck wieder: ${gangDeck.length} Karten.` : `You have your whole deck back for the duel: ${gangDeck.length} cards.`}</p>
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" onClick={() => { setStand(verlassen); onSchliessen(); }}>{de ? "Verlies verlassen" : "Leave the dungeon"}</button>
          <button className="btn-primary" autoFocus onClick={onInnerstes}>⚔️ {de ? "Ins Innerste" : "To the heart"}</button>
        </div>
      </>
    );
  } else {
    const raum = v.raeume[gang.raum];
    const e = raumErgebnis(v, gang.raum, wahl, karteMit, studiert);
    const sortiert = [...frei].sort((a, b) => wert(b) - wert(a) || a.localeCompare(b));
    const rest = aussicht(v, gangDeck, studiert, gang.raum, verbraucht);
    const tipp = vorschlag(v, gang.raum, frei, studiert);
    const umschalten = (id: string) => setWahl(w => (w.includes(id) ? w.filter(x => x !== id) : w.length < e.erlaubt ? [...w, id] : w));
    inhalt = (
      <>
        <p className="text-sm font-semibold">{de ? `Begegnung ${gang.raum + 1} von ${v.raeume.length}` : `Encounter ${gang.raum + 1} of ${v.raeume.length}`} · {haupt.icon} {t(haupt.name, sprache)} + ½ {neben.icon} {t(neben.name, sprache)}
          <span className="ml-2 font-normal text-muted tabular-nums" title={de ? "Angreifer je Begegnung" : "Attackers per encounter"}>{v.raeume.map((r, i) => (i === gang.raum ? `[${r.angreifer.length}]` : String(r.angreifer.length))).join(" · ")}</span></p>
        {letztes && letztes.raum === gang.raum && !letztes.sieg && <p className="rounded-xl border border-line p-2 text-sm text-bad" role="status">{de ? `${letztes.mein} gegen ${letztes.sein}: Die Angreifer halten stand. Deine eingesetzten Karten sind verbraucht. Versuch es mit anderen.` : `${letztes.mein} against ${letztes.sein}: the attackers hold. The cards you used are spent. Try others.`}</p>}
        {letztes && letztes.raum === gang.raum - 1 && letztes.sieg && <p className="rounded-xl border border-line p-2 text-sm text-ok" role="status">✓ {de ? `${letztes.mein} gegen ${letztes.sein}: geschafft! Weiter geht es.` : `${letztes.mein} against ${letztes.sein}: cleared! On you go.`}</p>}
        <div>
          <p className="mb-1 text-sm">{de ? "Es greifen an" : "Attacking"}: <b className="tabular-nums">{e.sein}</b></p>
          <div className="flex flex-wrap gap-2">{raum.angreifer.map(id => { const k = karteMit(id) as Karte; return <KleinKarte key={id} karte={k} sprache={sprache} betont={[v.haupt, v.neben]} marke={raumWert(k, v.haupt, v.neben)} />; })}</div>
        </div>
        <div>
          <p className="mb-1 text-sm">{de ? `Dein Deck (höchstens ${e.erlaubt} Karten)` : `Your deck (at most ${e.erlaubt} cards)`}: <b className={`tabular-nums ${e.sieg ? "text-ok" : ""}`}>{e.mein}</b> / {e.sein}
            <span className="text-muted"> · {de ? `danach noch ${frei.length - wahl.length} Karten frei` : `${frei.length - wahl.length} cards free afterwards`}</span>
            <b style={{ color: AUSSICHT[rest.art].farbe }}> · {rest.art === "zuSchwach"
              ? (de ? `Mit den übrigen Karten reicht es nur bis Begegnung ${rest.bis} von ${v.raeume.length}.` : `The remaining cards only get you to encounter ${rest.bis} of ${v.raeume.length}.`)
              : (de ? `Für den Rest ${AUSSICHT[rest.art].de}.` : `For the rest: ${AUSSICHT[rest.art].en}.`)}</b></p>
          <div className="flex max-h-[38vh] flex-wrap gap-2 overflow-y-auto p-1">
            {sortiert.map(id => { const k = karteMit(id) as Karte; const drin = wahl.includes(id); return <KleinKarte key={id} karte={k} sprache={sprache} betont={[v.haupt, v.neben]} marke={wert(id)} gewaehlt={drin} aus={!drin && wahl.length >= e.erlaubt} studiert={studiert.includes(id)} onClick={() => umschalten(id)} />; })}
            {!sortiert.length && <p className="text-sm text-bad">{de ? "Dein Deck ist verbraucht. Du musst umkehren." : "Your deck is spent. You have to turn back."}</p>}
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {ansicht === "karte" && <button className="btn-secondary" onClick={() => setKampfOffen(false)}>🗺️ {de ? "Zur Karte" : "To the map"}</button>}
          <button className="btn-secondary mr-auto" onClick={() => { setStand(verlassen); onSchliessen(); }} title={de ? "Der Gang endet: Beim nächsten Mal beginnst du bei der ersten Begegnung." : "The run ends: next time you start at the first encounter."}>{de ? "Verlies verlassen" : "Leave the dungeon"}</button>
          <button className="btn-secondary" onClick={onSchliessen}>{de ? "Später weiter" : "Continue later"}</button>
          <button className="btn-secondary" disabled={!tipp} onClick={() => tipp && setWahl(tipp)} title={de ? "Wählt die sparsamste Auswahl, die diese Begegnung schafft." : "Picks the thriftiest selection that clears this encounter."}>✨ {de ? "Vorschlag" : "Suggest"}</button>
          <button className="btn-primary" disabled={!wahl.length} onClick={() => {
            const raumNr = gang.raum;
            const r = raumKampf(stand, v, wahl, karteMit, studiert);
            setStand(alt => raumKampf(alt, v, wahl, karteMit, studiert).stand);
            setLetztes({ ...r.ergebnis, raum: raumNr });
            setWahl([]);
          }}>⚔️ {!wahl.length ? (de ? "Karten wählen" : "Choose cards") : e.sieg ? (de ? "Durchbrechen" : "Break through") : de ? "Trotzdem kämpfen" : "Fight anyway"}</button>
        </div>
      </>
    );
  }

  const imHinterhalt = hinterhaltNr !== null && !!gang;
  const zeigeKarte = !!gang && ansicht === "karte" && !imHinterhalt && (gang.raum >= v.raeume.length || !kampfOffen);
  const mitKarte = !!gang && ansicht === "karte";   // die Karte bleibt eingehängt, auch unter einem Kampf: So steht die Figur danach noch dort
  const wechsel = gang && (
    <div className="inline-flex items-center gap-1 rounded-xl border border-line p-1 bg-surface text-sm" role="group" aria-label={de ? "Ansicht" : "View"}>
      {([["karte", de ? "🗺️ Begehen" : "🗺️ Explore"], ["liste", de ? "📋 Liste" : "📋 List"]] as const).map(([x, l]) => (
        <button key={x} type="button" aria-pressed={ansicht === x} onClick={() => setAnsicht(x)} className={`px-2 py-0.5 rounded-lg ${ansicht === x ? "bg-accent text-accent-fg" : ""}`}>{l}</button>
      ))}
    </div>
  );
  return (
    <Fenster titel={name} onSchliessen={onSchliessen} breit={mitKarte} tasten={zeigeKarte}>
      <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">🕳️ {name}</h2>{marke}<span className="ml-auto">{wechsel}</span></div>
      {gang && <p className="text-xs text-muted">{de ? `Dein Deck: ${gangDeck.length} Karten · verbraucht ${verbraucht.length} · frei ${frei.length}` : `Your deck: ${gangDeck.length} cards · spent ${verbraucht.length} · free ${frei.length}`}</p>}
      {fundText && !(mitKarte && zeigeKarte) && <p className="rounded-xl border border-line bg-surface-hover/40 p-2 text-sm" role="status">{fundText}</p>}
      {mitKarte && gang && (
        <div className={zeigeKarte ? "" : "hidden"}>
          <VerliesWelt v={v} geschafft={gang.raum} avatar={avatar} de={de} aktiv={zeigeKarte} adern={aderStand} abAdern={funde.map(f => f.ab)} wachen={wachen} nachricht={fundText}
            onKampf={() => { setFundText(null); setKampfOffen(true); }} onInnerstes={onInnerstes}
            onAder={nr => {
              const f = funde[nr];
              if (!f) return;
              if (fundStatus(stand, v, f) === "hinterhalt") {
                const w = waechterStand(stand, v, f);
                // beim Abbau wacht der Wächter auf: erst das Minispiel (bis zu drei Versuche), dann die Karten
                if (w === null) {
                  setStand(s => weckeWaechter(s, v, f));
                  setFundText(de ? `⚠️ Ein Wächter springt aus dem Gestein! Wehr dich mit E: ${WAECHTER_VERSUCHE} Versuche, danach entscheiden die Karten.`
                    : `⚠️ A guard leaps out of the rock! Fight back with E: ${WAECHTER_VERSUCHE} tries, then your cards decide.`);
                } else if (w >= WAECHTER_VERSUCHE) { setFundText(null); setHinterhaltNr(nr); }
                return;
              }
              const r = hebeFund(stand, v, f);
              setStand(s => hebeFund(s, v, f).stand);
              setFundText(r.stoffe.length ? (de ? `⛏️ Erz abgebaut: ${stoffText(r.stoffe)}` : `⛏️ Ore mined: ${stoffText(r.stoffe)}`) : null);
            }}
            onWaechter={(nr, gut) => {
              const f = funde[nr];
              if (!f) return;
              if (gut) {
                const r = hinterhaltAbgewehrt(stand, v, f);
                setStand(s => hinterhaltAbgewehrt(s, v, f).stand);
                if (r.stoffe.length) setFundText(de ? `🏆 Wächter abgewehrt! Beute: ${stoffText(r.stoffe)}` : `🏆 Guard fought off! Loot: ${stoffText(r.stoffe)}`);
                return;
              }
              const { uebrig } = waechterVerloren(stand, v, f);
              setStand(s => waechterVerloren(s, v, f).stand);
              setFundText(uebrig > 0
                ? (de ? `💥 Getroffen! Noch ${uebrig} ${uebrig === 1 ? "Versuch" : "Versuche"}.` : `💥 Hit! ${uebrig} ${uebrig === 1 ? "try" : "tries"} left.`)
                : (de ? "🛡️ Der Wächter hält stand. Jetzt entscheiden deine Karten: E." : "🛡️ The guard holds firm. Now your cards decide: E."));
            }} />
        </div>
      )}
      {imHinterhalt && gang && funde[hinterhaltNr!]
        ? <Hinterhalt v={v} fund={funde[hinterhaltNr!]} frei={frei} studiert={studiert} sprache={sprache}
            onZurueck={() => setHinterhaltNr(null)}
            onKampf={wahl => {
              const f = funde[hinterhaltNr!];
              const r = hinterhaltKampf(stand, v, f, wahl, karteMit, studiert);
              setStand(s => hinterhaltKampf(s, v, f, wahl, karteMit, studiert).stand);
              if (r.ergebnis.sieg) { setFundText(de ? `🏆 Hinterhalt besiegt! Beute: ${stoffText(r.stoffe)}` : `🏆 Ambush beaten! Loot: ${stoffText(r.stoffe)}`); setHinterhaltNr(null); }
              return { sieg: r.ergebnis.sieg };
            }} />
        : !zeigeKarte && !(mitKarte && !kampfOffen && gang && gang.raum >= v.raeume.length) ? inhalt : null}
    </Fenster>
  );
}
