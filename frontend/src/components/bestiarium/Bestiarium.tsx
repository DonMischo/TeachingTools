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
import { GEGENSTAENDE, KARTEN, karteMit, REGIONEN, t, texteLaden, type Karte, type Sprache, type WesenText } from "@/lib/bestiarium/daten";
import { abgeben, aufheben, begegnungsArt, begleiterRadius, begleiterWaehlen, leererStand, mitStufe, versteckt, zaehlen, type Art, type Stand } from "@/lib/bestiarium/stand";
import { ankunftAmStein, begehbar, gegenstandPlaetze, KARTEN_DER_REGIONEN, ORTE, ortName, regionVon, STADT, steinZiele, wegOffen, zufallAus, type Punkt } from "@/lib/bestiarium/welt";
import { brauchtGeruecht, fundort, PFEILE, sichtbareWesen, spuersinn, STANDARD_SAAT, truhen as truhenAuf, weltFuer, wesenPlan, wittert } from "@/lib/bestiarium/weltbau";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import dynamic from "next/dynamic";
import Welt, { type WeltObjekt } from "./Welt";
import { avatarFuer, webglDa, type Detail } from "./drei/leicht";
import Sammelbuch from "./Sammelbuch";
import { Begegnung, Fenster } from "./Begegnung";
import { KARTEN_CSS } from "./WesenKarte";
import DuellBrett, { GegnerStaerke } from "./DuellBrett";
import DeckWahl from "./DeckWahl";
import { aktuellesDeck, gegnerDeck, startkarten } from "@/lib/bestiarium/deck";
import type { Stufe } from "@/lib/bestiarium/duell";
import { WesenBild } from "./WesenBild";
import { Vorlesen } from "./Vorlesen";
import { klang, musik, stueckFuer } from "@/lib/bestiarium/klang";
import { DINGE, duellBonus, duellLohn, fundstuecke, SELTENHEIT, type Laden } from "@/lib/bestiarium/gegenstaende";
import { DingBild, Haendler, Tasche, TruheBild } from "./Tasche";

/** Die Mimik wohnt in Truhen, nicht an einem Standort der Karte */
const MIMIK = "mimic";
const NIEMAND: never[] = [];

// Die 3D-Bühne lädt three.js erst, wenn jemand sie wählt
const Welt3D = dynamic(() => import("./Welt3D"), { ssr: false });

type Reiter = "welt" | "buch" | "deck" | "tasche";
/** Darstellung der Welt: 3D im Bilderbuch-Stil oder die ruhige Kachelkarte (weniger Reize, alles auf einen Blick) */
type Stil = "3d" | "kachel";
type Kampf = { gegner: string; deck: string[]; legende?: string; stufe: Stufe; wesen?: Karte; hueter?: boolean; /** Truhe, in der die Mimik sitzt */ truhe?: string };
type Gespraech = { wer: string; zeilen: string[]; karte?: Karte; hueter?: boolean; laden?: Laden; /** Mimik: Das Duell beginnt gleich */ truhe?: string };

/** Lässt sich die Begegnung schon spielen? (Duelle kommen mit dem Kartenspiel.) */
export function spielbar(k: Karte, text?: WesenText): boolean {
  if (!text) return false;
  switch (k.begegnung) {
    case "help": return !!text.hilfe;
    case "riddle": return !!text.raetsel;
    case "talk": return !!text.gespraech;
    case "by_alignment_roll": return !!text.hilfe || !!text.raetsel;
    case "duel": case "legendary_duel": return true;
    default: return false;
  }
}

const npcBild = (figur: string) => `/challenge/pixel/npcs/${figur}_idle_1.png`;

/** Wie klug der Computer im Duell spielt: Legenden und Drei-Stern-Wesen schwer, zwei Sterne mittel. */
const kiStufe = (k: Karte, art: Art): Stufe => (art === "legendary_duel" || k.sterne === 3 ? "schwer" : k.sterne === 2 ? "mittel" : "leicht");

export default function Bestiarium({ action }: { action?: ReactNode }) {
  usePerson();
  const [stand, setStand] = useGemerkt<Stand>("hp_bestiarium", leererStand());
  const [sprache, setSprache] = useGemerkt<Sprache>("hp_bestiarium_sprache", "de");
  const [stil, setStil] = useGemerkt<Stil>("hp_bestiarium_stil", "3d");
  const [detail, setDetail] = useGemerkt<Detail>("hp_bestiarium_detail", 1);
  const [ton, setTon] = useGemerkt<boolean>("hp_bestiarium_ton", false);
  const [reiter, setReiter] = useState<Reiter>("welt");
  const [texte, setTexte] = useState<Record<string, WesenText>>({});
  const [pos, setPos] = useState<Punkt | null>(null);
  const [begegnung, setBegegnung] = useState<{ karte: Karte; art: Art } | null>(null);
  const [gespraech, setGespraech] = useState<Gespraech | null>(null);
  const [neu, setNeu] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [kampf, setKampf] = useState<Kampf | null>(null);
  const [reise, setReise] = useState(false);
  const [schleicht, setSchleicht] = useState(false);
  const [handel, setHandel] = useState<{ name: string; laden: Laden } | null>(null);
  /** je Wesen: wie oft es in diesem Besuch schon geflohen ist */
  const [flucht, setFlucht] = useState<Record<string, number>>({});
  const { melden } = useStandMelden("bestiarium");
  // Die Landschaft hängt an der Saat: in einer Sitzung der Sitzungscode (alle teilen dieselbe Welt), sonst die feste Saat
  const zugang = useSimZugang();
  const welt = useMemo(() => weltFuer(zugang?.code ?? STANDARD_SAAT), [zugang?.code]);
  // Ort = Karte, auf der man steht (Region, Hauptstadt oder Innenraum); Region = Kapitel, zu dem der Ort gehört
  const ortId = stand.ort && ORTE[stand.ort] ? stand.ort : stand.region;
  const karte = welt.orte[ortId];
  const leute = welt.leute[ortId] ?? NIEMAND;
  // Nach dem Neuladen steht man wieder dort, wo man war (wenn das Feld auf dieser Karte noch begehbar ist)
  const gemerkt = stand.platz?.ort === ortId && karte && begehbar(karte, stand.platz.p) ? stand.platz.p : undefined;
  useEffect(() => {
    if (!pos) return;
    const t = setTimeout(() => setStand(s => ((s.ort ?? s.region) === ortId && !(s.platz?.ort === ortId && s.platz.p[0] === pos[0] && s.platz.p[1] === pos[1]) ? { ...s, platz: { ort: ortId, p: pos } } : s)), 1200);
    return () => clearTimeout(t);
  }, [pos, ortId, setStand]);
  const region = regionVon(ortId);
  const inStadt = region === STADT;
  const de = sprache === "de";
  const regionsName = inStadt ? t(ortName(STADT), sprache) : t(REGIONEN[region]?.name, sprache);
  const ortsName = ortId === region ? regionsName : t(ortName(ortId), sprache) || regionsName;

  useEffect(() => { let an = true; texteLaden(region).then(x => an && setTexte(x)); return () => { an = false; }; }, [region]);
  // Startkarten: die zwölf Seiten, die im Buch geblieben sind (auch für alle, die vor dem Duell angefangen haben)
  useEffect(() => {
    if (stand.intro && !stand.startkarten) setStand(s => {
      let n: Stand = { ...s, startkarten: true };
      for (const id of startkarten("village")) n = mitStufe(n, id, "getroffen");
      return n;
    });
  }, [stand.intro, stand.startkarten, setStand]);
  // Musik folgt dem Ort; ohne Ton bleibt alles still. Beim Verlassen der Seite verstummt sie.
  useEffect(() => { musik(ton ? stueckFuer(ortId) : null); }, [ton, ortId]);
  useEffect(() => () => musik(null), []);
  const spiele = (art: Parameters<typeof klang>[0]) => { if (ton) klang(art); };
  useEffect(() => { if (!meldung) return; const t = setTimeout(() => setMeldung(null), 2600); return () => clearTimeout(t); }, [meldung]);

  const wesen = useMemo(() => KARTEN.filter(k => k.region === region && k.id !== MIMIK), [region]);
  // Wo jedes Wesen zu Hause ist (Versteck im Umland, Platz im Kern oder ein Haus)
  const plan = useMemo(() => wesenPlan(welt, region, wesen), [welt, region, wesen]);
  // Gegenstände liegen immer draußen; für Wesen im Haus zählt die Haustür als ihr Platz
  const dinge = useMemo(() => {
    const k = welt.orte[region];
    if (!k || !KARTEN_DER_REGIONEN[region]) return [];
    const draussen = new Map<string, Punkt>();
    for (const [id, o] of plan.heim) draussen.set(id, o.ort === region ? o.p : k.tueren?.find(tu => tu.ziel === o.ort)?.p ?? k.start);
    return gegenstandPlaetze(k, region, texte, draussen, (welt.leute[region] ?? []).map(n => n.p));
  }, [welt, region, texte, plan]);
  const truhen = useMemo(() => truhenAuf(welt, ortId), [welt, ortId]);
  // Fundstücke: wenige feste Stellen je Karte (auch in Häusern), seltene glänzen
  const funde = useMemo(() => fundstuecke(ortId, karte,
    plan.standorte.filter(o => o.ort === ortId).map(o => o.p).concat(ortId === region ? dinge.map(d => d.p) : [], truhen.map(tr => tr.p)), leute.map(n => n.p)),
  [ortId, karte, plan, dinge, region, truhen, leute]);
  // Wer sich gerade zeigt: je Standort eines, draußen höchstens zwölf; seltenere erst nach einem Gerücht
  const sicht = useMemo(() => sichtbareWesen(welt, region, wesen, stand, k => spielbar(k, texte[k.id]), flucht), [welt, region, wesen, stand, texte, flucht]);
  const hier = useMemo(() => sicht.filter(w => w.ort === ortId), [sicht, ortId]);
  useEffect(() => { setFlucht({}); }, [ortId]);
  // Scheue Wesen fliehen, wenn man auf sie zuläuft, ohne zu schleichen (drei Felder Abstand)
  useEffect(() => {
    if (!pos || schleicht || ortId !== region) return;
    const nah = hier.find(w => versteckt(w.karte) && Math.max(Math.abs(w.p[0] - pos[0]), Math.abs(w.p[1] - pos[1])) <= 3);
    if (!nah) return;
    setFlucht(f => ({ ...f, [nah.karte.id]: (f[nah.karte.id] ?? 0) + 1 }));
    setMeldung(sprache === "de" ? "💨 Etwas ist davongehuscht! Scheue Wesen erreichst du nur schleichend (Umschalt halten)." : "💨 Something darted away! You only reach shy creatures by sneaking (hold Shift).");
  }, [pos]); // eslint-disable-line react-hooks/exhaustive-deps

  const objekte: WeltObjekt[] = useMemo(() => {
    const os: WeltObjekt[] = [];
    for (const { karte: k, p } of hier) {
      const scheu = versteckt(k) && (!pos || Math.max(Math.abs(pos[0] - p[0]), Math.abs(pos[1] - p[1])) > (schleicht ? 4 : 1));
      os.push({
        id: `w:${k.id}`, p, art: "wesen",
        label: scheu ? (de ? "Es raschelt …" : "A rustle …") : stand.karten[k.id] === "geruecht" ? t(k.name, sprache) : de ? "Ein Wesen" : "A creature",
        render: () => scheu
          ? <span className="be-funkeln text-2xl" aria-hidden>✨</span>
          : <span className="be-schweben"><WesenBild karte={k} groesse={k.sprite ? 64 : 44} spiegeln={p[0] > (pos?.[0] ?? 0)} /></span>,
      });
    }
    for (const d of ortId === region ? dinge : []) {
      if (stand.aufgehoben.includes(d.schluessel)) continue;
      const g = GEGENSTAENDE[d.gegenstand];
      os.push({ id: `d:${d.schluessel}`, p: d.p, art: "ding", label: t(g?.name, sprache), render: () => <span className="text-xl drop-shadow" aria-hidden>{g?.icon}</span> });
    }
    for (const f of funde) {
      if (stand.aufgehoben.includes(f.schluessel)) continue;
      const g = DINGE[f.gegenstand];
      os.push({ id: `d:${f.schluessel}`, p: f.p, art: "ding", label: `${t(g?.name, sprache)} (${t(SELTENHEIT[g.seltenheit].name, sprache)})`, render: () => <DingBild id={f.gegenstand} groesse={30} klein /> });
    }
    for (const tr of truhen) {
      if (stand.truhen?.includes(tr.schluessel)) continue;
      // eine Mimik, die einen schon einmal geschlagen hat, verstellt sich nicht mehr
      const entlarvt = tr.mimik && (stand.mimikSchatz ?? 0) > 0;
      os.push({ id: `k:${tr.schluessel}`, p: tr.p, art: "person", label: entlarvt ? (de ? "Mimik" : "Mimic") : de ? "Truhe" : "Chest", figur3d: entlarvt ? "mimik" : "truhe",
        render: () => <TruheBild mimik={entlarvt} /> });
    }
    // Teleportstein (gemalt in der Karte): leuchtet, sobald er berührt wurde
    if (karte.stein) os.push({ id: "r:stein", p: karte.stein, art: "person", label: de ? "Teleportstein" : "Teleport stone",
      render: () => <span className={`be-stein ${inStadt || stand.steine?.includes(region) ? "be-stein-an" : ""}`} aria-hidden /> });
    // Türen und Wege zum Kartenrand: wer darauf tritt, geht hindurch
    for (const tu of karte.tueren ?? []) {
      const hinaus = !!karte.innen && !tu.treppe;
      os.push({ id: `t:${tu.ziel}`, p: tu.p, art: "ding", durchgang: true, label: hinaus ? (de ? "Hinaus" : "Outside") : t(tu.name, sprache) || (de ? "Tür" : "Door"),
        render: () => <span className="be-tuer" aria-hidden>{tu.treppe === "auf" ? "⤴" : tu.treppe === "ab" ? "⤵" : hinaus ? "▼" : "▲"}</span> });
    }
    for (const a of karte.ausgaenge ?? []) {
      const offen = wegOffen(stand, region, a.ziel);
      const pfeil = a.p[0] === 0 ? "◀" : a.p[1] === 0 ? "▲" : a.p[0] === karte.breite - 1 ? "▶" : "▼";
      const zielName = a.ziel === STADT ? t(ortName(STADT), sprache) : t(REGIONEN[a.ziel]?.name, sprache);
      os.push({ id: `a:${a.ziel}`, p: a.p, art: "ding", durchgang: true, label: `${offen ? "" : "🔒 "}${zielName}`,
        render: () => <span className={`be-ausgang ${offen ? "" : "be-zu"}`} title={zielName} aria-hidden>{offen ? pfeil : "🔒"}</span> });
    }
    for (const n of leute) {
      const istLexi = n.id === "lexi" && n.figur === "mage";
      os.push({ id: `p:${n.id}`, p: n.p, art: "person", label: n.name[sprache], figur3d: istLexi ? "lexi" : avatarFuer(n.figur),
        render: () => istLexi ? <LexiSprite animation="idle" groesse={56} /> : <Sprite src={npcBild(n.figur)} frame={{ x: 0, y: 0, w: 32, h: 32 }} scale={1.5} /> });
    }
    return os;
  }, [hier, dinge, funde, truhen, leute, stand, pos, de, sprache, region, ortId, karte, inStadt, schleicht]);

  const ansprechen = (id: string) => {
    const [art, rest] = [id.slice(0, 1), id.slice(2)];
    if (art === "r") {
      if (!inStadt && !stand.steine?.includes(region)) {
        setStand(s => ({ ...s, steine: [...new Set([...(s.steine ?? []), region])] }));
        melden.erkundet(`Teleportstein berührt: ${t(REGIONEN[region]?.name, "de")}`, "steine");
        setMeldung(de ? "✨ Der Stein leuchtet auf: Ab jetzt kommst du von jedem Stein hierher." : "✨ The stone lights up: from now on every stone can bring you here.");
      }
      setReise(true);
      return;
    }
    if (art === "k") {
      const tr = truhen.find(x => x.schluessel === rest);
      if (!tr || stand.truhen?.includes(tr.schluessel)) return;
      if (tr.mimik) {
        const deck = aktuellesDeck(stand);
        setGespraech({ wer: de ? "Mimik" : "Mimic", truhe: deck ? tr.schluessel : undefined, zeilen: [
          de ? "Der Deckel klappt auf: Zähne, eine Zunge, zwei Augen! In dieser Truhe sitzt eine Mimik." : "The lid flips open: teeth, a tongue, two eyes! A mimic lives in this chest.",
          deck ? (de ? "Sie schnappt nach deinen Talern. Schlag sie im Kartenduell, dann gehört dir alles, was sie hortet. Verlierst du, behält sie einen Teil deiner Taler."
              : "It snaps at your thalers. Beat it in a card duel and everything it hoards is yours. If you lose, it keeps part of your thalers.")
            : (de ? "Ohne Deck aus 12 Karten kannst du nichts ausrichten. Du springst zurück." : "Without a 12-card deck there is nothing you can do. You jump back.")] });
        return;
      }
      const rnd = zufallAus(tr.schluessel);
      const fund = rnd() < 0.45 ? fundstuecke(tr.schluessel, karte, [], [])[0]?.gegenstand : undefined;
      setStand(s => ({ ...s, truhen: [...(s.truhen ?? []), tr.schluessel], taler: (s.taler ?? 0) + tr.taler, tasche: fund ? [...s.tasche, fund] : s.tasche }));
      spiele("karte");
      melden.erkundet("Truhe geöffnet");
      setMeldung(`${de ? "Truhe geöffnet" : "Chest opened"}: 🪙 +${tr.taler}${fund ? ` · ${DINGE[fund]?.icon} ${t(DINGE[fund]?.name, sprache)}` : ""}`);
      return;
    }
    if (art === "w") {
      const k = wesen.find(x => x.id === rest);
      if (k) setBegegnung({ karte: k, art: begegnungsArt(k) });
    } else if (art === "p") {
      const n = leute.find(x => x.id === rest);
      if (!n) return;
      if (n.laden && !n.satz) { setHandel({ name: n.name[sprache], laden: n.laden }); return; }
      if (n.satz) { setGespraech({ wer: n.name[sprache], zeilen: [n.satz[sprache]], laden: n.laden }); return; }
      if (n.id === "lexi") { setGespraech(lexi(n.name[sprache])); return; }
      if (n.id === "hueter") {
        const deck = aktuellesDeck(stand);
        if (stand.hueter?.includes(region)) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Du hast mich schon besiegt. Die Wege am Rand der Karte führen dich in die Nachbarregionen." : "You have beaten me already. The paths at the edge of the map lead to the neighbouring regions."] }); return; }
        if (!deck) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Komm wieder, wenn du ein Deck aus 12 Karten hast." : "Come back when you have a 12-card deck."] }); return; }
        const kapitel = t(REGIONEN[region]?.name, sprache);
        setGespraech({ wer: n.name[sprache], zeilen: [de ? `Ich hüte das Kapitel »${kapitel}«. Schlag mich im Duell mit den stärksten Karten dieser Gegend, dann öffnen sich die Wege in die Nachbarregionen.` : `I keep the chapter “${kapitel}”. Beat the strongest cards of this land in a duel and the roads to the neighbouring regions open.`], hueter: true });
        return;
      }
      // Gerücht: Seltenere Wesen zeigen sich erst, wenn jemand von ihnen erzählt hat. Sonst ein Tipp zu einem, das gerade unterwegs ist.
      const neu = (k: Karte) => !stand.karten[k.id] && spielbar(k, texte[k.id]);
      const verborgen = wesen.filter(k => brauchtGeruecht(k) && neu(k));
      const kandidaten = verborgen.length ? verborgen : sicht.map(w => w.karte).filter(neu);
      const rnd = zufallAus(`${n.id}:${Object.keys(stand.karten).length}`);
      const k = kandidaten[Math.floor(rnd() * kandidaten.length)];
      if (!k) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Ich habe gerade nichts Neues gehört." : "I haven't heard anything new."] }); return; }
      setStand(s => mitStufe(s, k.id, "geruecht"));
      melden.erkundet(`Gerücht gehört: ${t(k.name, "de")}`, "geruechte");
      const wo = fundort(welt, region, wesen, k, sprache, g => t(REGIONEN[region]?.gebiete[g], sprache));
      setGespraech({ wer: n.name[sprache], zeilen: [t(texte[k.id]?.spur, sprache), `📍 ${de ? "Zuletzt gesehen" : "Last seen"}: ${wo}`], karte: k });
    }
  };
  /** Wechselt die Karte: Innenraum, zurück nach draußen, Nachbarregion oder Teleportstein. */
  const geheNach = (ziel: string, an: Punkt) => {
    setStand(s => ({ ...s, ort: ziel, region: KARTEN_DER_REGIONEN[regionVon(ziel)] ? regionVon(ziel) : s.region, platz: { ort: ziel, p: an } }));
    setPos(an);
  };
  const aufheben_ = (id: string) => {
    if (id.startsWith("t:")) {
      const tu = karte.tueren?.find(x => x.ziel === id.slice(2));
      if (tu) { geheNach(tu.ziel, tu.an ?? welt.orte[tu.ziel].start); spiele("tuer"); }
      return;
    }
    if (id.startsWith("a:")) {
      const a = karte.ausgaenge?.find(x => x.ziel === id.slice(2));
      if (!a) return;
      if (!wegOffen(stand, region, a.ziel)) {
        setMeldung(de ? "🔒 Dieser Weg ist noch versperrt. Besiege zuerst den Hüter dieser Region." : "🔒 This road is still closed. Beat the keeper of this region first.");
        return;
      }
      geheNach(a.ziel, a.an);
      spiele("weg");
      melden.erkundet(`Gewandert: ${a.ziel === STADT ? "Hauptstadt" : t(REGIONEN[a.ziel]?.name, "de")}`);
      return;
    }
    const d = dinge.find(x => `d:${x.schluessel}` === id) ?? funde.find(x => `d:${x.schluessel}` === id);
    if (!d || stand.aufgehoben.includes(d.schluessel)) return;
    setStand(s => aufheben(s, d.schluessel, d.gegenstand));
    const g = DINGE[d.gegenstand];
    spiele(g && SELTENHEIT[g.seltenheit].glanz ? "karte" : "fund");
    setMeldung(`${g?.icon} ${t(g?.name, sprache)} ${de ? "eingesteckt" : "picked up"}${g && g.seltenheit !== "gewoehnlich" ? ` · ${t(SELTENHEIT[g.seltenheit].name, sprache)}!` : ""}`);
  };

  const lexi = (wer: string): Gespraech => {
    if (inStadt) {
      const z = zaehlen(stand);
      return { wer, zeilen: de
        ? [`Von ${z.gesamt} Seiten des Bestiariums sind ${z.getroffen} zurück, ${z.studiert} davon studiert.`,
          "Geh durch das Südtor ins Dorf, dort fängt die Suche an. Wesen verstecken sich draußen im Umland: an uralten Bäumen, Wurzelhöhlen, Quellen. Seltene zeigen sich erst, wenn dir jemand von ihnen erzählt hat.",
          "Berühr in jeder Region den blauen Teleportstein. Dann kommst du von dort jederzeit zu mir zurück."]
        : [`Of the bestiary's ${z.gesamt} pages, ${z.getroffen} are back, and you have studied ${z.studiert}.`,
          "Leave through the south gate for the village, where the search begins. Creatures hide out in the wilds: at ancient trees, root caves, springs. Rare ones only show once someone has told you about them.",
          "Touch the blue teleport stone in every region. Then you can come back to me from there at any time."] };
    }
    const z = zaehlen(stand, region);
    return {
      wer,
      zeilen: de
        ? [`Du hast ${z.getroffen} von ${z.gesamt} Seiten aus diesem Kapitel zurückgebracht, ${z.studiert} davon studiert.`,
          "Hör dich im Dorf um: Die Leute wissen, wo sich Wesen zeigen. Manche brauchen Hilfe, andere stellen Rätsel.",
          "Wer nur funkelt, ist scheu und flieht, wenn du rennst. Halte Umschalt und schleiche dich an."]
        : [`You have brought back ${z.getroffen} of ${z.gesamt} pages from this chapter, and studied ${z.studiert}.`,
          "Ask around the village: people know where creatures show up. Some need help, others ask riddles.",
          "If it only sparkles, it is shy and flees when you run. Hold Shift and sneak up on it."],
    };
  };

  const gefaehrte = stand.begleiter ? karteMit(stand.begleiter) : undefined;
  const begleiter = useMemo(() => gefaehrte && { radius: begleiterRadius(gefaehrte), bild: <span className="be-schweben inline-block"><WesenBild karte={gefaehrte} groesse={40} /></span> }, [gefaehrte]);
  // Spürsinn: Manche Begleiter wittern das nächste Wesen und zeigen die Richtung
  const nase = gefaehrte ? spuersinn(gefaehrte) : 0;
  const spur = nase && pos ? wittert(pos, hier, nase) : null;
  const studierte = useMemo(() => Object.entries(stand.karten).filter(([, st]) => st === "studiert").map(([id]) => id), [stand.karten]);
  const z = inStadt ? zaehlen(stand) : zaehlen(stand, region);
  const fenster = !!begegnung || !!gespraech || !stand.intro || !!kampf || reise || !!handel;

  return (
    <div className="max-w-[var(--seite-breite)] mx-auto p-4 flex flex-col gap-4">
      <style>{KARTEN_CSS}</style>
      <SimKopf titel={de ? "📖 Das zerstreute Bestiarium" : "📖 The Scattered Bestiary"} action={<>
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface text-sm" role="group" aria-label="Sprache / Language">
          {(["de", "en"] as Sprache[]).map(s => (
            <button key={s} type="button" onClick={() => setSprache(s)} className={`px-2 py-0.5 rounded-lg ${sprache === s ? "bg-accent text-accent-fg" : ""}`}>{s.toUpperCase()}</button>
          ))}
        </div>
        <button type="button" className="btn-secondary px-2 py-0.5 text-sm" aria-pressed={ton} onClick={() => setTon(!ton)}
          title={ton ? (de ? "Musik und Klänge ausschalten" : "Turn music and sounds off") : de ? "Musik und Klänge einschalten" : "Turn music and sounds on"}
          aria-label={de ? "Musik und Klänge" : "Music and sounds"}>{ton ? "🎵" : "🔇"}</button>
        {action}
      </>}>
        {de ? "Triff Fabelwesen aus aller Welt, gewinn ihre Karten und hol ihre Seiten ins Bestiarium zurück."
          : "Meet mythical creatures from around the world, win their cards and bring their pages back to the bestiary."}
      </SimKopf>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface">
          {([["welt", de ? "🗺️ Welt" : "🗺️ World"], ["buch", de ? "📖 Sammelbuch" : "📖 Collection"], ["deck", "🃏 Deck"], ["tasche", de ? "🎒 Tasche" : "🎒 Bag"]] as [Reiter, string][]).map(([r, l]) => (
            <button key={r} type="button" onClick={() => setReiter(r)} className={`px-3 py-1.5 rounded-lg text-sm ${reiter === r ? "bg-accent text-accent-fg" : ""}`}>{l}</button>
          ))}
        </div>
        <span className="text-sm">
          <b>{ortsName}</b>{ortsName !== regionsName && <span className="text-muted"> ({regionsName})</span>}: {z.getroffen}/{z.gesamt} {de ? "Karten" : "cards"} · {z.studiert} ⭐
        </span>
        {reiter === "welt" && (
          <div className="inline-flex items-center gap-1 rounded-xl border border-line p-1 bg-surface text-sm ml-auto" role="group" aria-label={de ? "Darstellung" : "View"}>
            {([["3d", "3D"], ["kachel", de ? "Kacheln" : "Tiles"]] as [Stil, string][]).map(([x, l]) => (
              <button key={x} type="button" onClick={() => setStil(x)} aria-pressed={stil === x} className={`px-2 py-0.5 rounded-lg ${stil === x ? "bg-accent text-accent-fg" : ""}`}
                title={x === "3d" ? (de ? "3D-Bühne im Bilderbuch-Stil" : "3D stage in storybook style") : de ? "Ruhige Kachelkarte: weniger Bewegung, alles auf einen Blick" : "Calm tile map: less motion, everything at a glance"}>{l}</button>
            ))}
            {stil === "3d" && (
              <button type="button" onClick={() => setDetail(detail === 1 ? 0 : 1)} aria-pressed={detail === 1} className="px-2 py-0.5 rounded-lg border-l border-line"
                title={de ? "Details: »fein« mit Schatten, »sparsam« für Tablets und ältere Geräte" : "Detail: “fine” with shadows, “light” for tablets and older devices"}>
                {detail === 1 ? (de ? "✨ fein" : "✨ fine") : de ? "🍃 sparsam" : "🍃 light"}
              </button>
            )}
          </div>
        )}
        <button type="button" className="text-sm text-muted" title={de ? "Tasche öffnen" : "Open bag"} onClick={() => setReiter("tasche")}>
          🪙 {stand.taler ?? 0} · 🎒 {stand.tasche.length}
        </button>
        {gefaehrte && <span className="text-sm text-muted" title={(de ? `Begleiter: holt Gegenstände im Umkreis von ${begleiterRadius(gefaehrte)} Feldern` : `Companion: fetches items within ${begleiterRadius(gefaehrte)} cells`)
          + (nase ? (de ? ` und wittert Wesen im Umkreis von ${nase} Feldern` : ` and senses creatures within ${nase} cells`) : "")}>
          🐾 {t(gefaehrte.name, sprache)}{nase > 0 && reiter === "welt" && <b className={spur ? "text-fg" : ""}> · {spur ? `${de ? "wittert etwas" : "senses something"} ${PFEILE[spur.richtung]}${spur.nah ? (de ? " ganz nah" : " very close") : ""}` : de ? "wittert nichts" : "senses nothing"}</b>}
        </span>}
      </div>

      {kampf ? (
        <DuellBrett key={kampf.gegner + (kampf.wesen?.id ?? "")} deck={kampf.deck} gegnerDeck={kampf.hueter ? gegnerDeck(region, null, true) : gegnerDeck(region, kampf.wesen?.id ?? null)}
          gegnerName={kampf.gegner} legende={kampf.legende} stufe={kampf.stufe} sprache={sprache} bonus={duellBonus(stand)} studiert={studierte}
          onEnde={ende => {
            const k = kampf.wesen;
            if (ende === "sieg0") {
              const lohn = duellLohn(k?.sterne ?? 3, !!kampf.hueter);
              setStand(s => ({ ...s, taler: (s.taler ?? 0) + lohn, siege: (s.siege ?? 0) + 1 }));
            }
            if (kampf.truhe) {
              // Mimik: Wer gewinnt, bekommt ihren Hort; wer verliert, lässt Taler da
              const tr = truhen.find(x => x.schluessel === kampf.truhe);
              if (ende === "sieg0") {
                const hort = (stand.mimikSchatz ?? 0) + (tr?.taler ?? 10);
                setStand(s => mitStufe({ ...s, truhen: [...(s.truhen ?? []), kampf.truhe!], taler: (s.taler ?? 0) + hort, mimikSchatz: 0 }, MIMIK, "getroffen"));
                if (!stand.karten[MIMIK]) setNeu(MIMIK);
                melden.erkundet("Mimik besiegt", "karten");
                setMeldung(de ? `🏆 Mimik besiegt! Ihr Hort gehört dir: 🪙 +${hort}` : `🏆 Mimic beaten! Its hoard is yours: 🪙 +${hort}`);
              } else if (ende !== "remis") {
                const weg = Math.min(stand.taler ?? 0, 5 + Math.floor((stand.taler ?? 0) / 5));
                setStand(s => ({ ...s, taler: (s.taler ?? 0) - weg, mimikSchatz: (s.mimikSchatz ?? 0) + weg }));
                setMeldung(weg ? (de ? `😈 Die Mimik schnappt sich 🪙 ${weg} und hortet sie. Besiege sie, dann bekommst du alles zurück.` : `😈 The mimic grabs 🪙 ${weg} and hoards them. Beat it to get everything back.`)
                  : de ? "😈 Die Mimik findet bei dir nichts zu holen." : "😈 The mimic finds nothing to take from you.");
              }
            } else if (ende === "sieg0" && k) {
              setStand(s => mitStufe(s, k.id, "getroffen"));
              setNeu(k.id);
              melden.erkundet(`Duell gewonnen: ${t(k.name, "de")}`, "karten");
              setMeldung(`🏆 ${t(k.name, sprache)}: ${de ? "Karte gewonnen!" : "card won!"} · 🪙 +${duellLohn(k.sterne)}`);
            } else if (ende === "sieg0" && kampf.hueter) {
              setStand(s => ({ ...s, hueter: [...new Set([...(s.hueter ?? []), region])] }));
              melden.erkundet(`Hüter besiegt: ${t(REGIONEN[region]?.name, "de")}`, "hueter");
              const kapitel = t(REGIONEN[region]?.name, sprache);
              setGespraech({ wer: kampf.gegner, zeilen: [de ? `Gut gespielt! Das Kapitel »${kapitel}« ist geschafft. Die Wege am Kartenrand in die Nachbarregionen sind jetzt offen.` : `Well played! The chapter “${kapitel}” is done. The paths at the edge of the map to the neighbouring regions are now open.`] });
            }
            setKampf(null);
          }} />
      ) : reiter === "tasche" ? (
        <Tasche stand={stand} sprache={sprache} setStand={setStand} />
      ) : reiter === "deck" ? (
        <DeckWahl stand={stand} sprache={sprache} setDeck={deck => setStand(s => ({ ...s, deck }))} />
      ) : reiter === "welt" ? (
        <div className="relative">
          {stil === "3d" && webglDa()
            ? <Welt3D key={ortId + welt.saat} ort={ortId} saat={welt.saat} detail={detail} karte={karte} objekte={objekte} onAnsprechen={ansprechen} onAufheben={aufheben_} pausiert={fenster} start={pos ?? gemerkt} onPos={setPos} onSchleichen={setSchleicht} begleiter={begleiter}
                hinweis={{ laden: de ? "Die Welt wird aufgebaut …" : "Building the world …", fehler: de ? "Die 3D-Ansicht lässt sich hier nicht starten. Wähle oben »Kacheln«." : "The 3D view cannot start here. Choose “Tiles” above." }} />
            : <Welt key={ortId + welt.saat} ort={ortId} saat={welt.saat} karte={karte} objekte={objekte} onAnsprechen={ansprechen} onAufheben={aufheben_} pausiert={fenster} start={pos ?? gemerkt} onPos={setPos} onSchleichen={setSchleicht} begleiter={begleiter} />}
          {meldung && <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-surface px-3 py-1 text-sm font-semibold shadow" role="status">{meldung}</div>}
        </div>
      ) : (
        <Sammelbuch stand={stand} sprache={sprache} neu={neu} onBegleiter={id => setStand(s => begleiterWaehlen(s, id))}
          onStudiert={id => { setStand(s => mitStufe(s, id, "studiert")); melden.geloest("studiert", true, `Studiert: ${t(KARTEN.find(k => k.id === id)?.name, "de")}`); }} />
      )}

      {!stand.intro && (
        <Fenster titel="Lexi" onSchliessen={() => setStand(s => ({ ...s, intro: true }))}>
          <div className="flex items-end gap-3">
            <LexiSprite animation="reden" groesse={96} className="shrink-0" />
            <div className="rounded-xl border border-line px-3 py-2 text-sm leading-relaxed">
              <Vorlesen sprache={sprache} className="float-right ml-2" text={de
                ? ["Oh nein! Ein Windstoß ist durch die Bibliothek gefegt und hat alle Seiten aus dem großen Bestiarium gerissen.", "Jede Seite gehört zu einem Wesen. Triff die Wesen, gewinn ihre Karten, und die Seiten kehren zurück. Wenn du eine Karte studierst, bekommt sie einen goldenen Rahmen.", "Du bist in der Großen Bibliothek von Aldermark. Geh durch das Südtor der Stadt ins Dorf und sprich mit den Leuten, sie haben bestimmt etwas gesehen!"]
                : ["Oh no! A gust swept through the library and tore every page out of the great bestiary.", "Each page belongs to a creature. Meet the creatures, win their cards, and the pages come back. Study a card to give it a golden frame.", "You are in the Great Library of Aldermark. Leave the city through the south gate for the village and talk to people, they must have seen something!"]} />
              {de ? <>
                <p><b>Oh nein!</b> Ein Windstoß ist durch die Bibliothek gefegt und hat alle Seiten aus dem großen Bestiarium gerissen.</p>
                <p className="mt-2">Jede Seite gehört zu einem Wesen. Triff die Wesen, gewinn ihre Karten, und die Seiten kehren zurück. Wenn du eine Karte studierst, bekommt sie einen goldenen Rahmen.</p>
                <p className="mt-2">Du bist in der Großen Bibliothek von Aldermark. Geh durch das Südtor der Stadt ins Dorf und sprich mit den Leuten, sie haben bestimmt etwas gesehen!</p>
              </> : <>
                <p><b>Oh no!</b> A gust swept through the library and tore every page out of the great bestiary.</p>
                <p className="mt-2">Each page belongs to a creature. Meet the creatures, win their cards, and the pages come back. Study a card to give it a golden frame.</p>
                <p className="mt-2">You are in the Great Library of Aldermark. Leave the city through the south gate for the village and talk to people, they must have seen something!</p>
              </>}
            </div>
          </div>
          <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={() => setStand(s => ({ ...s, intro: true }))}>{de ? "Los geht's" : "Let's go"}</button></div>
        </Fenster>
      )}

      {reise && (
        <Fenster titel={de ? "Teleportstein" : "Teleport stone"} onSchliessen={() => setReise(false)}>
          <h2 className="font-bold">✨ {de ? "Wohin soll der Stein dich bringen?" : "Where should the stone take you?"}</h2>
          <ul className="flex flex-col gap-2">
            {steinZiele(stand, region).map(z => {
              const name = z.ort === STADT ? t(ortName(STADT), sprache) : t(REGIONEN[z.ort]?.name, sprache);
              return (
                <li key={z.ort} className="flex flex-wrap items-center gap-2">
                  <button type="button" className={z.aktiv ? "btn-primary" : "btn-secondary"} disabled={!z.aktiv} onClick={() => {
                    geheNach(z.ort, ankunftAmStein(welt.orte[z.ort]));
                    spiele("stein");
                    setReise(false);
                    melden.erkundet(`Teleportiert: ${z.ort === STADT ? "Hauptstadt" : t(REGIONEN[z.ort]?.name, "de")}`);
                  }}>{z.aktiv ? "✨" : "🔒"} {name}</button>
                  {!z.aktiv && <span className="text-xs text-muted">{de ? "Berühre zuerst den Stein dieser Region." : "Touch this region's stone first."}</span>}
                </li>
              );
            })}
          </ul>
          <div className="flex justify-end"><button className="btn-secondary" autoFocus onClick={() => setReise(false)}>{de ? "Hierbleiben" : "Stay here"}</button></div>
        </Fenster>
      )}

      {gespraech && (
        <Fenster titel={gespraech.wer} onSchliessen={() => setGespraech(null)}>
          <div className="flex items-start gap-2">
            <h2 className="font-bold flex-1">{gespraech.wer}</h2>
            <Vorlesen text={gespraech.zeilen} sprache={sprache} />
          </div>
          {gespraech.zeilen.map((z, i) => <p key={i} className="text-sm">{z}</p>)}
          {gespraech.hueter && aktuellesDeck(stand) && <p><GegnerStaerke gegner={gegnerDeck(region, null, true)} eigen={aktuellesDeck(stand)!} stufe="schwer" sprache={sprache} /></p>}
          {gespraech.karte && <p className="text-xs text-muted">📖 {de ? "Neues Gerücht im Sammelbuch" : "New rumour in your collection"}</p>}
          <div className="flex justify-end gap-2">
            {gespraech.hueter && (
              <button className="btn-primary" onClick={() => {
                const deck = aktuellesDeck(stand);
                if (deck) setKampf({ gegner: gespraech.wer, deck, stufe: "schwer", hueter: true });
                setGespraech(null);
              }}>⚔️ {de ? "Duell annehmen" : "Accept the duel"}</button>
            )}
            {gespraech.truhe && (
              <button className="btn-primary" autoFocus onClick={() => {
                const deck = aktuellesDeck(stand);
                const m = karteMit(MIMIK);
                if (deck) setKampf({ gegner: gespraech.wer, deck, stufe: "mittel", wesen: m, truhe: gespraech.truhe });
                setGespraech(null);
              }}>⚔️ {de ? "Zum Duell" : "To the duel"}</button>
            )}
            {gespraech.laden && (
              <button className="btn-primary" onClick={() => { setHandel({ name: gespraech.wer, laden: gespraech.laden! }); setGespraech(null); }}>🛒 {de ? "Handeln" : "Trade"}</button>
            )}
            {!gespraech.truhe && <button className={gespraech.hueter || gespraech.laden ? "btn-secondary" : "btn-primary"} autoFocus onClick={() => setGespraech(null)}>{gespraech.hueter ? (de ? "Später" : "Later") : de ? "Danke!" : "Thanks!"}</button>}
          </div>
        </Fenster>
      )}

      {handel && <Haendler name={handel.name} laden={handel.laden} stand={stand} sprache={sprache} setStand={setStand} onSchliessen={() => setHandel(null)} />}

      {begegnung && texte[begegnung.karte.id] && (
        <Begegnung karte={begegnung.karte} text={texte[begegnung.karte.id]} art={begegnung.art} tasche={stand.tasche} sprache={sprache}
          onSchliessen={() => setBegegnung(null)}
          staerke={aktuellesDeck(stand) && (begegnung.art === "duel" || begegnung.art === "legendary_duel") ? (
            <GegnerStaerke gegner={gegnerDeck(region, begegnung.karte.id)} eigen={aktuellesDeck(stand)!} sprache={sprache}
              legende={begegnung.art === "legendary_duel" ? begegnung.karte.id : undefined} stufe={kiStufe(begegnung.karte, begegnung.art)} />
          ) : undefined}
          onDuell={aktuellesDeck(stand) ? () => {
            const k = begegnung.karte;
            const legendaer = begegnung.art === "legendary_duel";
            setKampf({ gegner: t(k.name, sprache) || k.id, deck: aktuellesDeck(stand)!, wesen: k, legende: legendaer ? k.id : undefined,
              stufe: kiStufe(k, begegnung.art) });
            setBegegnung(null);
          } : null}
          onGewonnen={abgegeben => {
            const k = begegnung.karte;
            setStand(s => mitStufe(abgegeben ? abgeben(s, abgegeben) : s, k.id, "getroffen"));
            spiele("karte");
            setNeu(k.id);
            melden.erkundet(`Karte gewonnen: ${t(k.name, "de")}`, "karten");
          }} />
      )}
    </div>
  );
}
