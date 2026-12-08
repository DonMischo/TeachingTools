"use client";
/**
 * Das zerstreute Bestiarium: Ein Windstoß hat die Seiten aus Lexis großem Buch der Wesen gerissen.
 * In jeder Region trifft man Wesen (Hilfe, Rätsel, Gespräch, später Duell), gewinnt ihre Karte und
 * holt durch Studieren ihre Seite zurück. Stand je Person im Browser, Fortschritt an die Sitzung.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { Sprite } from "@/components/challenge/pixel/Sprite";
import { Sprite as LexiSprite } from "@/components/begleiterin/Sprite";
import { useGemerkt, usePerson } from "@/hooks/useGemerkt";
import { useStandMelden } from "@/hooks/useSimStand";
import { GEGENSTAENDE, KARTEN, REGIONEN, t, texteLaden, type Karte, type Sprache, type WesenText } from "@/lib/bestiarium/daten";
import { abgeben, aufheben, begegnungsArt, leererStand, mitStufe, versteckt, zaehlen, type Art, type Stand } from "@/lib/bestiarium/stand";
import { DORFLEUTE, gegenstandPlaetze, KARTEN_DER_REGIONEN, unterwegs, wesenPlaetze, zufallAus, type Punkt } from "@/lib/bestiarium/welt";
import Welt, { type WeltObjekt } from "./Welt";
import Sammelbuch from "./Sammelbuch";
import { Begegnung, Fenster } from "./Begegnung";
import { KARTEN_CSS } from "./WesenKarte";
import { WesenBild } from "./WesenBild";

type Reiter = "welt" | "buch";
type Gespraech = { wer: string; zeilen: string[]; karte?: Karte };

/** Lässt sich die Begegnung schon spielen? (Duelle kommen mit dem Kartenspiel.) */
export function spielbar(k: Karte, text?: WesenText): boolean {
  if (!text) return false;
  switch (k.begegnung) {
    case "help": return !!text.hilfe;
    case "riddle": return !!text.raetsel;
    case "talk": return !!text.gespraech;
    case "by_alignment_roll": return !!text.hilfe || !!text.raetsel;
    default: return false;
  }
}

const npcBild = (figur: string) => `/challenge/pixel/npcs/${figur}_idle_1.png`;

export default function Bestiarium({ action }: { action?: ReactNode }) {
  usePerson();
  const [stand, setStand] = useGemerkt<Stand>("hp_bestiarium", leererStand());
  const [sprache, setSprache] = useGemerkt<Sprache>("hp_bestiarium_sprache", "de");
  const [reiter, setReiter] = useState<Reiter>("welt");
  const [texte, setTexte] = useState<Record<string, WesenText>>({});
  const [pos, setPos] = useState<Punkt | null>(null);
  const [begegnung, setBegegnung] = useState<{ karte: Karte; art: Art } | null>(null);
  const [gespraech, setGespraech] = useState<Gespraech | null>(null);
  const [neu, setNeu] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const { melden } = useStandMelden("bestiarium");
  const region = stand.region;
  const karte = KARTEN_DER_REGIONEN[region];
  const de = sprache === "de";

  useEffect(() => { let an = true; texteLaden(region).then(x => an && setTexte(x)); return () => { an = false; }; }, [region]);
  useEffect(() => { if (!meldung) return; const t = setTimeout(() => setMeldung(null), 2600); return () => clearTimeout(t); }, [meldung]);

  const wesen = useMemo(() => KARTEN.filter(k => k.region === region), [region]);
  const orte = useMemo(() => wesenPlaetze(karte, region, wesen), [karte, region, wesen]);
  const dinge = useMemo(() => gegenstandPlaetze(karte, region, texte, orte), [karte, region, texte, orte]);
  const aktiv = useMemo(() => unterwegs(region, wesen, stand, k => spielbar(k, texte[k.id])), [region, wesen, stand, texte]);

  const objekte: WeltObjekt[] = useMemo(() => {
    const os: WeltObjekt[] = [];
    for (const k of aktiv) {
      const p = orte.get(k.id);
      if (!p) continue;
      const scheu = versteckt(k) && (!pos || Math.max(Math.abs(pos[0] - p[0]), Math.abs(pos[1] - p[1])) > 2);
      os.push({
        id: `w:${k.id}`, p, art: "wesen",
        label: scheu ? (de ? "Es raschelt …" : "A rustle …") : stand.karten[k.id] === "geruecht" ? t(k.name, sprache) : de ? "Ein Wesen" : "A creature",
        render: () => scheu
          ? <span className="be-funkeln text-2xl" aria-hidden>✨</span>
          : <span className="be-schweben"><WesenBild karte={k} groesse={k.sprite ? 64 : 44} spiegeln={p[0] > (pos?.[0] ?? 0)} /></span>,
      });
    }
    for (const d of dinge) {
      if (stand.aufgehoben.includes(d.schluessel)) continue;
      const g = GEGENSTAENDE[d.gegenstand];
      os.push({ id: `d:${d.schluessel}`, p: d.p, art: "ding", label: t(g?.name, sprache), render: () => <span className="be-schweben text-xl drop-shadow" aria-hidden>{g?.icon}</span> });
    }
    for (const n of DORFLEUTE[region] ?? []) {
      os.push({ id: `p:${n.id}`, p: n.p, art: "person", label: n.name[sprache],
        render: () => <Sprite src={npcBild(n.figur)} frame={{ x: 0, y: 0, w: 32, h: 32 }} scale={1.5} /> });
    }
    return os;
  }, [aktiv, orte, dinge, stand.aufgehoben, stand.karten, pos, de, sprache, region]);

  const ansprechen = (id: string) => {
    const [art, rest] = [id.slice(0, 1), id.slice(2)];
    if (art === "w") {
      const k = wesen.find(x => x.id === rest);
      if (k) setBegegnung({ karte: k, art: begegnungsArt(k) });
    } else if (art === "p") {
      const n = (DORFLEUTE[region] ?? []).find(x => x.id === rest);
      if (!n) return;
      if (n.id === "lexi") { setGespraech(lexi()); return; }
      // Gerücht über ein noch unbekanntes Wesen, das man schon finden kann
      const kandidaten = aktiv.filter(k => !stand.karten[k.id]);
      const rnd = zufallAus(`${n.id}:${Object.keys(stand.karten).length}`);
      const k = kandidaten[Math.floor(rnd() * kandidaten.length)];
      if (!k) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Ich habe gerade nichts Neues gehört." : "I haven't heard anything new."] }); return; }
      setStand(s => mitStufe(s, k.id, "geruecht"));
      melden.erkundet(`Gerücht gehört: ${t(k.name, "de")}`, "geruechte");
      const gebiet = t(REGIONEN[region]?.gebiete[k.gebiet], sprache);
      setGespraech({ wer: n.name[sprache], zeilen: [t(texte[k.id]?.spur, sprache), `📍 ${de ? "Zuletzt gesehen" : "Last seen"}: ${gebiet}`], karte: k });
    }
  };
  const aufheben_ = (id: string) => {
    const d = dinge.find(x => `d:${x.schluessel}` === id);
    if (!d || stand.aufgehoben.includes(d.schluessel)) return;
    setStand(s => aufheben(s, d.schluessel, d.gegenstand));
    const g = GEGENSTAENDE[d.gegenstand];
    setMeldung(`${g?.icon} ${t(g?.name, sprache)} ${de ? "eingesteckt" : "picked up"}`);
  };

  const lexi = (): Gespraech => {
    const z = zaehlen(stand, region);
    return {
      wer: de ? "Lexi, die Bibliothekarin" : "Lexi, the librarian",
      zeilen: de
        ? [`Du hast ${z.getroffen} von ${z.gesamt} Seiten aus diesem Kapitel zurückgebracht, ${z.studiert} davon studiert.`,
          "Hör dich im Dorf um: Die Leute wissen, wo sich Wesen zeigen. Manche brauchen Hilfe, andere stellen Rätsel.",
          "Wer nur funkelt, ist scheu. Geh langsam näher heran."]
        : [`You have brought back ${z.getroffen} of ${z.gesamt} pages from this chapter, and studied ${z.studiert}.`,
          "Ask around the village: people know where creatures show up. Some need help, others ask riddles.",
          "If it only sparkles, it is shy. Walk closer slowly."],
    };
  };

  const z = zaehlen(stand, region);
  const fenster = !!begegnung || !!gespraech || !stand.intro;

  return (
    <div className="max-w-[var(--seite-breite)] mx-auto p-4 flex flex-col gap-4">
      <style>{KARTEN_CSS}</style>
      <SimKopf titel={de ? "📖 Das zerstreute Bestiarium" : "📖 The Scattered Bestiary"} action={<>
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface text-sm" role="group" aria-label="Sprache / Language">
          {(["de", "en"] as Sprache[]).map(s => (
            <button key={s} type="button" onClick={() => setSprache(s)} className={`px-2 py-0.5 rounded-lg ${sprache === s ? "bg-accent text-accent-fg" : ""}`}>{s.toUpperCase()}</button>
          ))}
        </div>
        {action}
      </>}>
        {de ? "Triff Fabelwesen aus aller Welt, gewinn ihre Karten und hol ihre Seiten ins Bestiarium zurück."
          : "Meet mythical creatures from around the world, win their cards and bring their pages back to the bestiary."}
      </SimKopf>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface">
          {([["welt", de ? "🗺️ Welt" : "🗺️ World"], ["buch", de ? "📖 Sammelbuch" : "📖 Collection"]] as [Reiter, string][]).map(([r, l]) => (
            <button key={r} type="button" onClick={() => setReiter(r)} className={`px-3 py-1.5 rounded-lg text-sm ${reiter === r ? "bg-accent text-accent-fg" : ""}`}>{l}</button>
          ))}
        </div>
        <span className="text-sm">
          <b>{t(REGIONEN[region]?.name, sprache)}</b>: {z.getroffen}/{z.gesamt} {de ? "Karten" : "cards"} · {z.studiert} ⭐
        </span>
        <span className="text-sm text-muted" title={de ? "Tasche" : "Bag"}>
          🎒 {stand.tasche.length ? stand.tasche.map((g, i) => <span key={i} title={t(GEGENSTAENDE[g]?.name, sprache)}>{GEGENSTAENDE[g]?.icon}</span>) : de ? "leer" : "empty"}
        </span>
      </div>

      {reiter === "welt" ? (
        <div className="relative">
          <Welt karte={karte} objekte={objekte} onAnsprechen={ansprechen} onAufheben={aufheben_} pausiert={fenster} onPos={setPos} />
          {meldung && <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-surface px-3 py-1 text-sm font-semibold shadow" role="status">{meldung}</div>}
        </div>
      ) : (
        <Sammelbuch stand={stand} sprache={sprache} neu={neu}
          onStudiert={id => { setStand(s => mitStufe(s, id, "studiert")); melden.geloest("studiert", true, `Studiert: ${t(KARTEN.find(k => k.id === id)?.name, "de")}`); }} />
      )}

      {!stand.intro && (
        <Fenster titel="Lexi" onSchliessen={() => setStand(s => ({ ...s, intro: true }))}>
          <div className="flex items-end gap-3">
            <LexiSprite animation="reden" groesse={96} className="shrink-0" />
            <div className="rounded-xl border border-line px-3 py-2 text-sm leading-relaxed">
              {de ? <>
                <p><b>Oh nein!</b> Ein Windstoß ist durch die Bibliothek gefegt und hat alle Seiten aus dem großen Bestiarium gerissen.</p>
                <p className="mt-2">Jede Seite gehört zu einem Wesen. Triff die Wesen, gewinn ihre Karten, und die Seiten kehren zurück. Wenn du eine Karte studierst, bekommt sie einen goldenen Rahmen.</p>
                <p className="mt-2">Fang hier im Dorf an. Sprich mit den Leuten, sie haben bestimmt etwas gesehen!</p>
              </> : <>
                <p><b>Oh no!</b> A gust swept through the library and tore every page out of the great bestiary.</p>
                <p className="mt-2">Each page belongs to a creature. Meet the creatures, win their cards, and the pages come back. Study a card to give it a golden frame.</p>
                <p className="mt-2">Start here in the village. Talk to people, they must have seen something!</p>
              </>}
            </div>
          </div>
          <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={() => setStand(s => ({ ...s, intro: true }))}>{de ? "Los geht's" : "Let's go"}</button></div>
        </Fenster>
      )}

      {gespraech && (
        <Fenster titel={gespraech.wer} onSchliessen={() => setGespraech(null)}>
          <h2 className="font-bold">{gespraech.wer}</h2>
          {gespraech.zeilen.map((z, i) => <p key={i} className="text-sm">{z}</p>)}
          {gespraech.karte && <p className="text-xs text-muted">📖 {de ? "Neues Gerücht im Sammelbuch" : "New rumour in your collection"}</p>}
          <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={() => setGespraech(null)}>{de ? "Danke!" : "Thanks!"}</button></div>
        </Fenster>
      )}

      {begegnung && texte[begegnung.karte.id] && (
        <Begegnung karte={begegnung.karte} text={texte[begegnung.karte.id]} art={begegnung.art} tasche={stand.tasche} sprache={sprache}
          onSchliessen={() => setBegegnung(null)}
          onGewonnen={abgegeben => {
            const k = begegnung.karte;
            setStand(s => mitStufe(abgegeben ? abgeben(s, abgegeben) : s, k.id, "getroffen"));
            setNeu(k.id);
            melden.erkundet(`Karte gewonnen: ${t(k.name, "de")}`, "karten");
          }} />
      )}
    </div>
  );
}
