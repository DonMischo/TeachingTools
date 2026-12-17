"use client";
/**
 * Das zerstreute Bestiarium: Ein Windstoß hat die Seiten aus Lexis großem Buch der Wesen gerissen.
 * In jeder Region trifft man Wesen (Hilfe, Rätsel, Gespräch, später Duell), gewinnt ihre Karte und
 * holt durch Studieren ihre Seite zurück. Stand je Person im Browser, Fortschritt an die Sitzung.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { Sprite } from "@/components/challenge/pixel/Sprite";
import { Sprite as LexiSprite } from "@/components/begleiterin/Sprite";
import { useGemerkt, usePerson } from "@/hooks/useGemerkt";
import { useStandMelden } from "@/hooks/useSimStand";
import { useErfolge } from "./useErfolge";
import { ErfolgeFenster } from "./ErfolgeFenster";
import { ERFOLGE, hatErfolg } from "@/lib/bestiarium/erfolge";
import { GEGENSTAENDE, KARTEN, karteMit, REGIONEN, t, texteLaden, type Karte, type Sprache, type Wert, type WesenText } from "@/lib/bestiarium/daten";
import { abgeben, aufheben, begegnungBeimErscheinen, begleiterRadius, begleiterWaehlen, besucht, gesperrtBis, gewinnKarte, GERUECHT_PAUSE_MS, HINWEIS_PAUSE_MS, beuteKarte, schenkKarte, HAUS_PAUSE_MS, leererStand, STANDORT_PAUSE_MS, SUCH_PAUSE_MS, VERLIES_PAUSE_MS, mitStufe, tauschen, versteckt, zaehlen, type Art, type Stand } from "@/lib/bestiarium/stand";
import Tausch from "./Tausch";
import Duelle, { DuellRuf } from "./Duelle";
import SpielerDuell from "./SpielerDuell";
import { BuchIcon } from "./BuchIcon";
import { hausVon, imUmland } from "@/lib/bestiarium/weltbau";
import { fokusText, HUETER_FOKUS, HUETER_RANG, PRUEFUNG_FOKUS, PRUEFUNG_PLUS, pruefungKey, REGION_TIEFE, kannDuell, kiFuerRang, schwacheDeckGroesse, TRAINER, trainerAuf, trainerBeute, trainerBesiegt, trainerListe, wesenFokus, wesenRang } from "@/lib/bestiarium/gegner";
import { ersetzeAlteKarten, fangJeRegion, zuHaben } from "@/lib/bestiarium/stand";
import { HART_STUDIERT, hueterZuschlag, lohnFaktor, merkeDuell, sterneZuschlag, zaehltFuersLimit, zuschlag } from "@/lib/bestiarium/schwierigkeit";
import { fackelAn, istFinster, leuchtet } from "@/lib/bestiarium/licht";
import { abstand as jagdAbstand, jagdSchritt, neuerJaeger, SICHTWEITE, startFeld, type Jaeger } from "@/lib/bestiarium/jagd";
import { getragenSichtbar } from "@/lib/bestiarium/hilfsmittel";
import { dunkelheit, nachtAm, ZEIT_SCHRITT_MS, phase, tageszeit, uhrzeit, zeitAbgleich } from "@/lib/bestiarium/zeit";
import { abstandZu, aufstieg, gebieteDerStufe, naechsterHueter, kartenLimit, pruefungNachtragen, pruefungOffen, stufeNr, stufeVon, trainerStufe, type StufeNr } from "@/lib/bestiarium/stufen";
import { useGeteilteWelt } from "./geteilteWelt";
import { ankunftAmStein, begehbar, gegenstandPlaetze, KARTEN_DER_REGIONEN, ORTE, ortName, regionVon, STADT, steinZiele, wegOffen, zufallAus, type Punkt, type RegionKarte } from "@/lib/bestiarium/welt";
import { brauchtGeruecht, durchsuche, imFreien, FEUER_GABE, fundort, PFEILE, rufe, sichtbareWesen, SCHRITT_MS, spuersinn, STANDARD_SAAT, stellen, BEWEGT_MAX, BEWEGT_RADIUS, STREIF_MS, streife, truhen as truhenAuf, WANDER_MS, weltFuer, wesenPlan, wittert, type Stelle } from "@/lib/bestiarium/weltbau";
import { BIOTOP } from "@/lib/bestiarium/umland";
import { gangIn, SCHWEREN, verlassen, verliesFuer, type Verlies } from "@/lib/bestiarium/verlies";
import Aufstellung from "./Aufstellung";
import VerliesFenster from "./VerliesFenster";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import dynamic from "next/dynamic";
import { LagerBild } from "./Lager";
import Welt, { type WeltObjekt } from "./Welt";
import { avatarFuer, webglDa, type Detail } from "./drei/leicht";
import AvatarWahl from "@/components/gebaeude/AvatarWahl";
import { STANDARD_AVATAR, alsMensch, ladeAvatar, type Avatar } from "@/components/gebaeude/avatar";
import Sammelbuch from "./Sammelbuch";
import { Begegnung, Fenster } from "./Begegnung";
import { SteinReise } from "./SteinReise";
import { KARTEN_CSS } from "./WesenKarte";
import { KartenFeier } from "./KartenFeier";
import { WeltKarte } from "./WeltKarte";
import { kartenBild, setzePixelLook, type PixelLook } from "./pixelLook";
import { aufdecken, mimikEntlarvt, sichten, SICHT } from "@/lib/bestiarium/weltkarte";
import { mimikNimmt, mimikRang, TARNUNGEN, versteck3d } from "@/lib/bestiarium/mimik";
import { RITUAL_STUFE, UNTERWELT, UNTERWELT_ANKUNFT } from "@/lib/bestiarium/unterwelt";
import { HIMMELSTORE } from "@/lib/bestiarium/himmel";
import DuellBrett, { GegnerStaerke } from "./DuellBrett";
import { aktuellesDeck, aufstellung, aufstellungGueltig, duellGroesse, eigeneKarten, gegnerDeck, kraftVergleich, startkarten, hueterAusruestung, hueterMass, studiertVon, trainerGegnerAusruestung, trainerSchwere } from "@/lib/bestiarium/deck";
import type { Stufe } from "@/lib/bestiarium/duell";
import { WesenBild } from "./WesenBild";
import { Vorlesen } from "./Vorlesen";
import { klang, musik, stueckFuer } from "@/lib/bestiarium/klang";
import { ARENA_MEISTER, ARENA_PAUSE_MS, arenaPreis, arenaRuhtBis, DINGE, duellBonus, duellLohn, fundstuecke, holzDa, holzHolen, holzStellen, SELTENHEIT, verliesMaterial, wahlBonus, type ArenaRang, type Laden } from "@/lib/bestiarium/gegenstaende";
import { Schmiede } from "./Schmiede";
import { auftauchenGeht, auslegen, EREIGNISSE, ereignisMit, istTat, freieWesen, fensterIstAuf, fensterUmschalten, gastDa, gastVermerken, istDunkel, istNacht, istSchlafraum, kerzenUmschalten, lockenGeht, schlafen, vampirKommt, vampirVermerken, wegGehen, type Ereignis } from "@/lib/bestiarium/ereignisse";
import { KOEDER_REZEPTE } from "@/lib/bestiarium/gegenstaende";
import { dingName, kundeErhalten, kundeVon, rufusHinweise, stoffAusQuelle, stoffErhalten, torZustand, zugangFehlt } from "@/lib/bestiarium/zugang";
import { Speicher } from "./Speicher";
import { vomKonto } from "@/lib/bestiarium/speicher";
import { beimUebernehmen } from "@/lib/modulSpeicher";
import { FigurWahl, STANDARD_FIGUR } from "./FigurWahl";
import { Arena } from "./Arena";
import { DingBild, Haendler, Tasche, TruheBild } from "./Tasche";

/** Die Mimik wohnt in Truhen, nicht an einem Standort der Karte */
const MIMIK = "mimic";
const NIEMAND: never[] = [];

// Die 3D-Bühne lädt three.js erst, wenn jemand sie wählt
const Welt3D = dynamic(() => import("./Welt3D"), { ssr: false });

function BuchSchalter({ ansicht, onWahl, de, kompakt }: { ansicht: "sammlung" | "deck"; onWahl(a: "sammlung" | "deck"): void; de: boolean; kompakt?: boolean }) {
  return (
    <div className={`${kompakt ? "" : "mb-3 "}inline-flex rounded-xl border border-line p-1 bg-surface`} role="tablist">
      {([["sammlung", de ? "📖 Sammlung" : "📖 Collection"], ["deck", "🃏 Deck"]] as const).map(([a, l]) => (
        <button key={a} type="button" role="tab" aria-selected={ansicht === a} onClick={() => onWahl(a)}
          className={`px-3 py-1 rounded-lg text-sm ${ansicht === a ? "bg-accent text-accent-fg" : ""}`}>{l}</button>
      ))}
    </div>
  );
}

type Reiter = "welt" | "buch" | "tausch" | "duelle";
/** Tasche und Karte sind Fenster über der Welt: I oder B öffnet und schließt die Tasche, M die Karte, Esc schließt beides */
type Popup = "karte" | "tasche";
/** Darstellung der Welt: 3D im Bilderbuch-Stil oder die ruhige Kachelkarte (weniger Reize, alles auf einen Blick) */
type Stil = "3d" | "iso" | "kachel";
/** Wer einem gegenübersteht: Wesen, Hüter, Trainer, Mimik oder das Wesen im Innersten eines Verlieses */
type Gegner = { gegner: string; /** eine Jagd hat dich eingeholt: Duell mit Nachteil (jagd.ts) */ nachteil?: boolean; legende?: string; stufe: Stufe; wesen?: Karte; hueter?: boolean; /** Stufenprüfung (Stufe, die man besteht): der vierte Hüter */ pruefung?: number; /** Truhe, in der die Mimik sitzt */ truhe?: string;
  /** Stufe des Gegners (1 Lehrling … 5 Erzmeister) und sein Schwerpunkt */ rang?: StufeNr; fokus?: Wert; /** Kennung des Trainers (Meister in der Welt): "<ort>:<id>" */ trainer?: string;
  /** Duell im Innersten dieses Verlieses: Dort verbrauchte Karten stehen nicht zur Wahl */ verlies?: Verlies;
  /** Duell in der Arena: Rang und Eintritt (bei Remis zurück) */ arena?: { rang: ArenaRang; meister: string } };
/** Ein Duell: Das Deck des Gegners steht fest, sobald man ihn fordert; die eigene Aufstellung wählt man danach (solange sie fehlt) */
type Kampf = Gegner & { gegnerDeck: string[]; deck?: string[]; /** Kraft des Gegners / deine beim Start: für die Belohnung */ staerke?: number; /** Karten des Gegners, die er studiert hat (Hüter alle, Trainer und Arena-Meister einen Teil) */ gegnerStudiert?: string[]; /** Ausrüstung des Gegners (Prozent) */ gegnerProzent?: number };
const KEINE_KARTEN: string[] = [];
/**
 * Felder an Türen und Ausgängen, auf denen niemand stehen soll: die Tür selbst und das Feld davor (wo man ankommt, wenn man herauskommt).
 * Steht dort jemand, wird die Spielfigur beim Ankommen verdrängt und kann auf die Tür geraten.
 */
const tuerFelder = (k: Pick<RegionKarte, "tueren" | "ausgaenge">): Punkt[] => [
  ...(k.tueren ?? []).flatMap(t => [t.p, [t.p[0], t.p[1] + 1] as Punkt, [t.p[0], t.p[1] - 1] as Punkt]),
  ...(k.ausgaenge ?? []).map(a => a.p),
];
/** Wirbel (Nexus) des Teleportsteins und der Verlieseingänge; an: hell und schnell, sonst dunkel und träge; bogen: kleiner, im Ruinenbogen */
function Nexus({ an, bogen }: { an: boolean; bogen?: boolean }) {
  return (
    <span className={`be-nexus ${bogen ? "be-nexus-bogen" : ""} ${an ? "be-nexus-an" : "be-nexus-aus"}`} aria-hidden>
      <i /><i /><i /><i /><i /><i />
      {[-12, 9, -4, 13].map((dx, k) => <b key={k} style={{ ["--dx" as string]: `${dx}px`, animationDelay: `${k * 0.65}s` }} />)}
    </span>
  );
}
const STELLEN_ICON: Record<string, string> = { verlies: "🕳️", feuer: "🔥", stein: "💧", klopfen: "🌳" };
type Gespraech = { wer: string; zeilen: string[]; karte?: Karte; hueter?: boolean; /** Stufenprüfung dieser Stufe */ pruefung?: number; laden?: Laden; /** Mimik: Das Duell beginnt gleich */ truhe?: string; /** Trainer, den man herausfordern kann */ trainer?: string };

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

/**
 * Kachel-Bild einer Person. Frauen und Männer mit eigenem Aussehen (`look`) haben ein passendes Bild; sonst das der Grundfigur.
 * Die Grundfiguren des Detektiv-Modus sind fast alle Männer (der »König« trägt Zylinder und Schnurrbart).
 */
const BERUF_LOOK = /^(waechter|haendler|schmied|gelehrte|jaeger|barde|heiler|forscher|fischer|bauer|adlige|druide|laternentraeger|baecker)_(m|w)$/;
/** Grundfiguren, die Männer zeigen: Eine Frau (look …_w) bekommt dafür nie eines dieser Bilder */
const MAENNER = ["townsfolk_m", "merchant", "mage", "alchemist", "king"];
export const kachelFigur = (figur: string, look?: string) =>
  figur.startsWith("bes_") ? figur : look && BERUF_LOOK.test(look) ? `bes_${look}` : look?.endsWith("_w") && MAENNER.includes(figur) ? "townsfolk_f" : figur;
const npcBild = (figur: string, look?: string) => `/challenge/pixel/npcs/${kachelFigur(figur, look)}_idle_1.png`;

// Der Stand wandert mit dem Konto (modul.json → "speicher"); was von dort kommt, wird vorher geprüft.
beimUebernehmen("bestiarium", vomKonto);

/** Wie klug der Computer im Duell spielt: Legenden und Drei-Stern-Wesen schwer, zwei Sterne mittel. */

export default function Bestiarium({ action }: { action?: ReactNode }) {
  usePerson();
  const [stand, setStand] = useGemerkt<Stand>("hp_bestiarium", leererStand());
  const [sprache, setSprache] = useGemerkt<Sprache>("hp_bestiarium_sprache", "de");
  const [stil, setStil] = useGemerkt<Stil>("hp_bestiarium_stil", "3d");
  /** 3D-Bühne: frei (3D) oder isometrisch im Pixelstil wie Diablo (Iso); beide zeigen dieselbe Welt */
  const drei = stil !== "kachel";
  const [pixelLook, setPixelLook] = useGemerkt<PixelLook>("hp_bestiarium_pixel", "neu");
  useEffect(() => { setzePixelLook(pixelLook); }, [pixelLook]);
  const [figurId, setFigurId] = useGemerkt<string>("hp_bestiarium_figur2d", STANDARD_FIGUR);
  const [detail, setDetail] = useGemerkt<Detail>("hp_bestiarium_detail", 1);
  /** 3D-Kamera: hinter der Figur (Dritte Person) oder fest schräg von oben */
  const [kamera, setKamera] = useGemerkt<"hinter" | "schraeg">("hp_bestiarium_kamera", "hinter");
  const [ton, setTon] = useGemerkt<boolean>("hp_bestiarium_ton", false);
  const [reiter, setReiter] = useState<Reiter>("welt");
  /** Sammelbuch und Deck sind ein Reiter mit Schalter: alle Karten ansehen oder das Deck zusammenstellen */
  const [studiere, setStudiere] = useState<string | null>(null);
  const [buchAnsicht, setBuchAnsicht] = useState<"sammlung" | "deck">("sammlung");
  const [popup, setPopup] = useState<Popup | null>(null);
  /** Auftrag von der Karte: dorthin gehen */
  const [gehZu, setGehZu] = useState<{ p: Punkt; nr: number } | undefined>();
  /** ist ein anderes Fenster (Gespräch, Duell, Händler …) offen? Dann öffnen die Tasten kein Popup */
  const fensterRef = useRef(false);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (k === "escape") {
        if (document.querySelector(".be-wk-gross")) return;   // eine aufgeklappte Region der Karte schließt zuerst
        setPopup(p => { if (p) e.preventDefault(); return null; });
        return;
      }
      if (k === "c") {
        // C: Sammlung & Deck; nochmal C geht zurück in die Welt
        if (fensterRef.current) return;
        e.preventDefault();
        setPopup(null);
        setReiter(r => (r === "buch" ? "welt" : "buch"));
        return;
      }
      const ziel: Popup | null = k === "m" ? "karte" : k === "i" || k === "b" ? "tasche" : null;
      if (!ziel || fensterRef.current) return;
      e.preventDefault();
      // dieselbe Taste schließt, die andere wechselt das Fenster
      setPopup(p => (p === ziel ? null : ziel));
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, []);
  // Spielfigur: dieselbe Wahl wie im TaskCrawler (gilt auf dem Gerät für alle Gebäude), hier nur als Mensch
  const [avatar, setAvatar] = useState<Avatar>(STANDARD_AVATAR);
  useEffect(() => { setAvatar(alsMensch(ladeAvatar())); }, []);
  const [texte, setTexte] = useState<Record<string, WesenText>>({});
  const [pos, setPos] = useState<Punkt | null>(null);
  const [begegnung, setBegegnung] = useState<{ karte: Karte; art: Art } | null>(null);
  const [gespraech, setGespraech] = useState<Gespraech | null>(null);
  const [neu, setNeu] = useState<string | null>(null);
  /** frisch gewonnene Karte: Feier über dem ganzen Spiel */
  // Feiern laufen nacheinander (zum Beispiel erst die Mimik, dann die Karte aus ihrem Deck): setFeier(f) reiht ein, setFeier(null) schließt die erste
  const [feiern, setFeiern] = useState<{ karte: Karte; doppelt: boolean }[]>([]);
  const feier = feiern[0] ?? null;
  const setFeier = (f: { karte: Karte; doppelt: boolean } | null) => setFeiern(q => f ? [...q, f] : q.slice(1));
  const [meldung, setMeldung] = useState<string | null>(null);
  const [kampf, setKampf] = useState<Kampf | null>(null);
  const [reise, setReise] = useState(false);
  const [schleicht, setSchleicht] = useState(false);
  const [handel, setHandel] = useState<{ name: string; laden: Laden } | null>(null);
  /** Ereignis der Hauptstadt (Bett, Lockplatz, Wasserspeier): Text und Knöpfe */
  const [ereignis, setEreignis] = useState<{ titel: string; zeilen: string[]; aktionen: { label: string; tu(): void; haupt?: boolean }[] } | null>(null);
  /** Versteck, das man gerade untersucht: was dabei herauskam und welches Wesen sich gezeigt hat */
  const [stelle, setStelle] = useState<{ s: Stelle; text?: string; wesen?: Karte } | null>(null);
  const [verliesOffen, setVerliesOffen] = useState<Verlies | null>(null);
  /** je Wesen: wie oft es in diesem Besuch schon geflohen ist */
  const [flucht, setFlucht] = useState<Record<string, number>>({});
  const { melden } = useStandMelden("bestiarium");
  // Haken für Erfolge (erfolge.ts): Das Spiel meldet Ereignisse, die Erfolge selbst sind noch nicht angelegt
  const erfolge = useErfolge(setStand);
  const [erfolgeAuf, setErfolgeAuf] = useState(false);
  // Zählerstände prüfen, kurz nachdem sich der Spielstand geändert hat
  useEffect(() => { const id = window.setTimeout(() => erfolge.melde({ typ: "stand" }), 500); return () => window.clearTimeout(id); }, [stand, erfolge.melde]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Die Landschaft hängt an der Saat: in einer Sitzung der Sitzungscode (alle teilen dieselbe Welt), sonst die feste Saat
  const zugang = useSimZugang();
  const geteilt = useGeteilteWelt(zugang);
  // Duelle gegeneinander: offenes Duell (Kennung), und welches man selbst geschlossen hat (öffnet sich dann nicht von selbst wieder)
  const [spielerDuell, setSpielerDuell] = useState<number | null>(null);
  const [duellZu, setDuellZu] = useState<number | null>(null);
  const partie = geteilt.welt.duell?.partie ?? null;
  // Sind beide beigetreten, öffnet sich das Duell von selbst (nicht mitten in einem anderen Kampf, nicht nach eigenem Schließen)
  useEffect(() => {
    if (partie && partie.ich_da && (partie.status === "aufstellung" || partie.status === "laeuft") && !kampf && spielerDuell === null && duellZu !== partie.id) {
      setSpielerDuell(partie.id); setPopup(null);
    }
  }, [partie, kampf, spielerDuell, duellZu]);
  // Respawn-Zeiten laufen weiter, auch wenn nichts anderes passiert: alle 15 s neu rechnen
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setJetzt(Date.now()), SCHRITT_MS); return () => clearInterval(i); }, []);
  // Spieluhr: Tag und Nacht laufen in Echtzeit (zeit.ts); `stand.nacht` folgt der Uhr, die Dunkelheit blendet über die Dämmerung
  // Die Uhr tickt alle 2 Sekunden um fünf Spielminuten (zeit.ts)
  const [uhr, setUhr] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setUhr(Date.now()), ZEIT_SCHRITT_MS); return () => clearInterval(i); }, []);
  const tagPhase = phase(stand, uhr), dunkel = dunkelheit(tagPhase);
  useEffect(() => { if (nachtAm(stand, uhr) !== !!stand.nacht) setStand(s => zeitAbgleich(s)); }, [uhr, stand.nacht, stand.zeitVersatz]);   // eslint-disable-line react-hooks/exhaustive-deps
  const welt = useMemo(() => weltFuer(zugang?.code ?? STANDARD_SAAT), [zugang?.code]);
  // Ort = Karte, auf der man steht (Region, Hauptstadt oder Innenraum); Region = Kapitel, zu dem der Ort gehört
  const ortId = stand.ort && ORTE[stand.ort] ? stand.ort : stand.region;
  // Das Lager gehört zur Region, in der es steht: Wer die Region verlässt, lässt es zurück
  useEffect(() => { if (stand.lager && regionVon(stand.lager.ort) !== regionVon(ortId)) setStand(s => ({ ...s, lager: undefined })); }, [ortId, stand.lager, setStand]);
  const karte = welt.orte[ortId];
  // die Kachelansicht kann auch die alten Bilder zeigen; Raster und Objekte bleiben dieselben
  const kachelKarte = useMemo(() => karte && { ...karte, bild: kartenBild(karte.bild, pixelLook) }, [karte, pixelLook]);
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
  // Musik: Duell (Hüter-Duell eigenes Stück), offenes Verlies, sonst Gegend bei Tag oder Nacht
  const stueck = kampf ? (kampf.hueter ? "huetersduell" : "duell") : verliesOffen ? "verlies" : stueckFuer(ortId, !!stand.nacht);
  useEffect(() => { musik(ton ? stueck : null); }, [ton, stueck]);
  useEffect(() => () => musik(null), []);
  const spiele = (art: Parameters<typeof klang>[0]) => { if (ton) klang(art); };
  useEffect(() => { if (!meldung) return; const t = setTimeout(() => setMeldung(null), 2600); return () => clearTimeout(t); }, [meldung]);

  const wesen = useMemo(() => freieWesen(region), [region]);   // ohne Mimik und Ereigniswesen (Särge der Gruft …)
  // Wo jedes Wesen zu Hause ist (Versteck im Umland, Platz im Kern oder ein Haus)
  const plan = useMemo(() => wesenPlan(welt, region, wesen), [welt, region, wesen]);
  // Gegenstände liegen dort, wo sie natürlich zu finden sind (Schmiede, Küche, Ufer …); für Wesen im Haus zählt die Haustür als ihr Platz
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
    plan.standorte.filter(o => o.ort === ortId).map(o => o.p).concat(dinge.filter(d => (d.ort ?? region) === ortId).map(d => d.p), truhen.map(tr => tr.p)), leute.map(n => n.p)),
  [ortId, karte, plan, dinge, region, truhen, leute]);
  // Feuerholz: feste Stellen am Waldrand, an denen es nach einer Weile wieder liegt
  const holz = useMemo(() => holzStellen(ortId, karte,
    plan.standorte.filter(o => o.ort === ortId).map(o => o.p).concat(dinge.filter(d => (d.ort ?? region) === ortId).map(d => d.p), truhen.map(tr => tr.p), funde.map(f => f.p)), leute.map(n => n.p)),
  [ortId, karte, plan, dinge, region, truhen, funde, leute]);
  // Wer sich gerade zeigt: je Standort eines, draußen höchstens zwölf; seltenere erst nach einem Gerücht
  // Gesperrt: selbst vor kurzem getroffen oder von jemandem in der Sitzung (Server-Zeit)
  const gesperrt = useMemo(() => {
    const s = new Set<string>();
    for (const id of Object.keys(stand.begegnet ?? {})) if (gesperrtBis(stand, id) > jetzt) s.add(id);
    for (const [id, bis] of geteilt.gesperrtBis) if (bis > jetzt) s.add(id);
    return s;
  }, [stand, geteilt.gesperrtBis, jetzt]);
  // Standorte, an denen es gerade eine Begegnung gab, ruhen (STANDORT_PAUSE_MS)
  const ruhend = useMemo(() => {
    const s = new Set<number>();
    for (const [key, zeit] of Object.entries(stand.standortPause ?? {})) {
      const [r, nr] = key.split(":");
      if (r === region && zeit + STANDORT_PAUSE_MS > jetzt) s.add(Number(nr));
    }
    return s;
  }, [stand.standortPause, region, jetzt]);
  const sicht = useMemo(() => sichtbareWesen(welt, region, wesen, stand, k => spielbar(k, texte[k.id]), flucht, gesperrt, Math.floor(jetzt / WANDER_MS), ruhend), [welt, region, wesen, stand, texte, flucht, gesperrt, jetzt, ruhend]);
  const meine = stufeVon(stand);
  // Verstecke dieser Karte: Man kann sie untersuchen (Wesen aufstöbern, Rituale, Verliese)
  const stellenHier = useMemo(() => (ortId === region ? stellen(welt, region) : []), [welt, region, ortId]);
  /** Die ersten Hüter und die erste Prüfung, gegen Lehrlinge: volle Taler auch mit guter Ausrüstung, und man spielt selbst */
  const ersterHueter = (g: Gegner) => !!g.hueter && !g.trainer && hueterMass(g.rang ?? 1, meine.nr).stufe === 1;
  /** Sterne je Karte, die der Gegner obendrauf bekommt (Siegesserie, schwerer Modus, Prüfung) */
  const zuschlagGegen = (g: Gegner) => (g.hueter && !g.trainer ? hueterZuschlag(stand, hueterMass(g.rang ?? 1, meine.nr).stufe) : sterneZuschlag(stand)) + (g.pruefung ? PRUEFUNG_PLUS : 0);
  /** Das Deck des Gegners: Stufe, Schwerpunkt, höchstens ein paar Karten mehr als deins; schwache Wesen haben weniger als zwölf */
  const gegnerDeckVon = (g: Gegner): string[] | null => {
    const deck = verliesDeck(g) ?? aktuellesDeck(stand);
    if (!deck) return null;
    const schwach = g.wesen && !g.hueter && !g.trainer && !g.truhe && !g.verlies ? schwacheDeckGroesse(g.wesen) : undefined;
    // Trainer und wilde Wesen: die leichteren ihrer Stufe mit etwas weniger Sternen und Dreisterne-Karten (trainerSchwere); Arena-Meister wie die stärksten
    const schwere = g.trainer || (g.wesen && !g.hueter) ? trainerSchwere(region, g.rang ?? 1) : 1;
    // Arena-Meister: wie ein Hüter ihrer Stufe (die stärksten Karten, bis zu drei Sterne je Karte)
    return gegnerDeck(region, g.wesen?.id ?? null, !!g.hueter || !!g.arena, g.rang ?? 1, g.fokus, deck.length, schwach, meine.nr, zuschlagGegen(g), schwere);
  };
  /** Im Verlies spielt man mit dem Deck, mit dem man hineingegangen ist: auch das Duell im Innersten (alle Karten sind dafür wieder da) */
  const verliesDeck = (g: Gegner): string[] | undefined => (g.verlies ? gangIn(stand, g.verlies.key)?.deck : undefined);
  /** Karten, die gegen diesen Gegner nicht zur Wahl stehen: im Verlies alle, die nicht im mitgebrachten Deck sind */
  const verbrauchtBei = (g: Gegner) => { const d = verliesDeck(g); return d ? eigeneKarten(stand).filter(id => !d.includes(id)) : stand.schwer && stand.erschoepft?.length ? stand.erschoepft : KEINE_KARTEN; };   // schwerer Modus: gespielte Dreisterne-Karten sind erschöpft
  /** Faires Duell: so viele Karten stellst du gegen dieses Deck auf */
  const groesseGegen = (g: Gegner, gd: string[]) => duellGroesse((verliesDeck(g) ?? aktuellesDeck(stand))?.length ?? 0, gd.length, eigeneKarten(stand).length - verbrauchtBei(g).length);
  /** Was der Gegner im Vergleich mitbringt: studierte Karten (Hüter alle, Trainer und Arena-Meister einen Teil nach ihrer Stufe) und Ausrüstung (Trainer, Arena-Meister) */
  const gegnerExtra = (g: Gegner, gd: string[]) => {
    // Ein Hüter über der Spielerin ist schwächer aufgestellt (hueterMass)
    const mass = g.hueter && !g.trainer ? hueterMass(g.rang ?? 1, meine.nr) : undefined;
    return {
    studiertGegner: g.hueter || g.trainer || g.arena ? studiertVon(gd, { hueter: !!mass && !mass.darueber, rang: g.rang, schluessel: g.trainer ?? g.arena?.meister ?? `hueter:${region}`, plus: stand.schwer ? HART_STUDIERT : 0 }) : undefined,
    // (Plus der stärkeren Trainer einer Stufe und der Zuschlag aus Siegesserie und schwerem Modus kommen als Ausrüstung, dazu ihre Dreisterne-Karten im Deck)
    prozentGegner: mass ? hueterAusruestung(gd, mass.stufe, zuschlagGegen(g)) : g.trainer || g.arena ? trainerGegnerAusruestung(g.rang ?? 1, sterneZuschlag(stand), g.trainer ? trainerSchwere(region, g.rang ?? 1) : 1) : 0,
    };
  };
  /** Fordert einen Gegner: Sein Deck steht damit fest, danach wählt man die eigene Aufstellung */
  const fordere = (g: Gegner) => {
    const gd = gegnerDeckVon(g);
    if (!gd) return;
    if ((g.trainer || g.hueter) && abstandZu(meine.nr, g.rang ?? 0) === "zuhoch") return;   // zu hoch: sie lehnen ab (siehe das Gespräch)
    // Im Verlies gibt es nichts zu wählen, wenn das ganze mitgebrachte Deck antritt: gleich ins Duell
    const d = verliesDeck(g);
    // Hüter haben alle ihre Karten studiert (über der Spielerin nur einen Teil), Trainer und Arena-Meister einen Teil nach ihrer Stufe; wilde Wesen und Mimiken keine
    const { studiertGegner: gegnerStudiert, prozentGegner: gegnerProzent } = gegnerExtra(g, gd);
    // Stärkeverhältnis (Gegner / du) für die Belohnung: so, wie die Aufstellung vor dem Duell aussieht
    const mein = aufstellung(stand, groesseGegen(g, gd), undefined, verbrauchtBei(g));
    const staerke = mein ? kraftVergleich(gd, mein, { legende: g.legende, studiert: studierte, studiertGegner: gegnerStudiert, prozent: wahlBonus(stand).prozent, prozentGegner: gegnerProzent }).verhaeltnis : undefined;
    setKampf({ ...g, gegnerDeck: gd, gegnerStudiert, gegnerProzent, staerke, deck: d && groesseGegen(g, gd) === d.length && aufstellungGueltig(stand, d, d.length) ? d : undefined });
  };
  const hueterGegner = (name: string): Gegner => ({ gegner: name, stufe: "schwer", hueter: true, rang: HUETER_RANG[region] ?? 3, fokus: HUETER_FOKUS[region] });
  /** Der vierte Hüter einer Stufe: spielt eine Stufe über ihr, mit mehr Dreisterne-Karten und mehr Sternen (PRUEFUNG_PLUS) */
  const pruefungGegner = (name: string, nr: number): Gegner => ({ gegner: name, stufe: "schwer", hueter: true, pruefung: nr, rang: Math.min(5, nr + 1) as StufeNr, fokus: PRUEFUNG_FOKUS[(nr - 1) % PRUEFUNG_FOKUS.length] });
  const trainerGegner = (name: string, key: string): Gegner => ({ gegner: name, stufe: kiFuerRang(TRAINER[key].rang), rang: TRAINER[key].rang, fokus: TRAINER[key].fokus, trainer: key });
  const wesenGegner = (k: Karte, art: Art): Gegner => ({ gegner: t(k.name, sprache) || k.id, wesen: k, legende: art === "legendary_duel" ? k.id : undefined, stufe: kiFuerRang(wesenRang(k, art === "legendary_duel", region)), rang: wesenRang(k, art === "legendary_duel", region), fokus: wesenFokus(k) });   // spielt so geschickt wie ein Trainer seiner Stufe
  /** Arena: Eintritt zahlen, dann gegen einen Meister des Rangs antreten */
  const arenaKampf = (r: ArenaRang) => {
    if (!aktuellesDeck(stand) || (stand.taler ?? 0) < r.eintritt) { setMeldung(de ? "Für die Arena brauchst du ein Deck und den Eintritt." : "The arena needs a deck and the entry fee."); return; }
    const siege = stand.arenaSiege ?? 0;
    const meister = t(ARENA_MEISTER[(siege * 3 + r.nr) % ARENA_MEISTER.length], sprache);
    const fokus = (["phy", "mag", "int", "elu", "soc"] as const)[(siege + r.nr) % 5];
    if (arenaRuhtBis(stand, r.nr) > Date.now()) { setMeldung(de ? "Dieser Rang ruht noch: Die Meister erholen sich." : "This rank is resting: the masters are recovering."); return; }
    setStand(s => ({ ...s, taler: (s.taler ?? 0) - r.eintritt, arenaPause: { ...s.arenaPause, [r.nr]: Date.now() + ARENA_PAUSE_MS } }));
    setHandel(null);
    fordere({ gegner: meister, stufe: kiFuerRang(r.nr as StufeNr), rang: r.nr as StufeNr, fokus, arena: { rang: r, meister } });
  };
  const verliesGegner = (v: Verlies): Gegner => ({ gegner: t(v.boss.name, sprache) || v.boss.id, wesen: v.boss, legende: v.legendaer ? v.boss.id : undefined, stufe: v.spass ? "leicht" : v.schwere === "normal" ? "mittel" : "schwer", rang: v.rang, fokus: v.haupt, verlies: v });
  /** Alte Spielstände merkten Trainer ohne ihre Karte: in die heutige Schreibweise übersetzen */
  useEffect(() => { if (stand.trainer?.some(x => !x.includes(":"))) setStand(s => ({ ...s, trainer: trainerListe(s.trainer) })); }, [stand.trainer, setStand]);
  // Karten, die es früher doppelt gab (Wechselbalg, Irrlicht), laufen in der bleibenden Karte zusammen
  useEffect(() => { setStand(s => ersetzeAlteKarten(s)); }, [stand.karten, setStand]);
  // Stufenprüfung (neu): Spielstände von früher bekommen die Prüfungen der Stufen nachgetragen, die sie schon geschafft haben
  useEffect(() => { if (!stand.pruefungV) setStand(s => pruefungNachtragen(s)); }, [stand.pruefungV, setStand]);
  /** Merkt, dass der Standort dieses Wesens eine Begegnung hatte */
  const standortRuht = (id: string) => {
    const nr = sicht.find(w => w.karte.id === id)?.nr;
    if (nr !== undefined) setStand(s => ({ ...s, standortPause: { ...s.standortPause, [`${region}:${nr}`]: Date.now() } }));
  };
  // Aufstieg und Kartenlimit: Meldungen nur für echten Fortschritt. Was schon gemeldet wurde, steht im Spielstand (gemeldet):
  // So kommt nach dem Neuladen keine Meldung für etwas, das man längst hat (der Stand wird erst nach dem ersten Bild geladen).
  const [aufgestiegen, setAufgestiegen] = useState<StufeNr | null>(null);
  useEffect(() => {
    const nr = stufeVon(stand).nr, limit = kartenLimit(stand), g = stand.gemeldet;
    if (!g) { setStand(s => (s.gemeldet ? s : { ...s, gemeldet: { stufe: stufeVon(s).nr, limit: kartenLimit(s) } })); return; }   // alter Stand: still nachtragen
    if (nr > g.stufe) setAufgestiegen(nr);
    else if (limit > g.limit) setMeldung(de ? `🃏 Dein Kartenlimit steigt auf ${limit}. Stell dein Deck im Reiter »Deck« neu zusammen.` : `🃏 Your card limit rises to ${limit}. Rebuild your deck in the “Deck” tab.`);
    if (nr !== g.stufe || limit !== g.limit) setStand(s => ({ ...s, gemeldet: { stufe: nr, limit } }));
  }, [stand]); // eslint-disable-line react-hooks/exhaustive-deps
  // Fertige Tauschgeschäfte: Wer angeboten hat, holt seine Karte ab, sobald jemand angenommen hat
  const abgeholt = useRef(new Set<number>());
  useEffect(() => {
    for (const a of geteilt.welt.tausch) {
      if (!a.meins || a.status !== "getauscht" || abgeholt.current.has(a.id)) continue;
      abgeholt.current.add(a.id);
      geteilt.abholen(a.id).then(r => { if (r) { setStand(s => tauschen(s, r.gibt, r.erhaelt)); setMeldung(de ? "🔁 Dein Tausch ist angenommen worden!" : "🔁 Your trade was accepted!"); } else abgeholt.current.delete(a.id); });
    }
  }, [geteilt.welt.tausch]); // eslint-disable-line react-hooks/exhaustive-deps
  // Wesen streifen draußen in kleinen Schritten um ihren Standort (alle SCHRITT_MS), in Häusern bleiben sie, wo sie sind
  // Wesen setzen kürzere Schritte: ein eigener Takt, damit nicht alles andere so oft neu rechnet
  const [wTakt, setWTakt] = useState(() => Math.floor(Date.now() / STREIF_MS));
  useEffect(() => { const i = setInterval(() => setWTakt(Math.floor(Date.now() / STREIF_MS)), STREIF_MS); return () => clearInterval(i); }, []);
  // Wesen, mit denen man zu tun hat, bleiben stehen: im Gespräch oder Duell und in der Nähe der Spielfigur
  const letzte = useRef(new Map<string, Punkt>());
  const imGespraech = begegnung?.karte.id ?? kampf?.wesen?.id;
  // Häuser: Wer eintritt, trifft die Bewohner, die gerade da sind, und niemand rückt nach, solange er drin ist. Nach dem Verlassen
  // ist das Haus eine Weile leer (HAUS_PAUSE_MS).
  const haus = useRef<{ key: string; ids: Set<string>; kuehl: boolean } | null>(null);
  /** wo die Leute zuletzt standen (sie wandern): Wesen halten Abstand dazu */
  const leuteLetzte = useRef(new Map<string, Punkt>());
  const leuteMerk = useRef<{ takt: number; hier: unknown; leute: unknown; eingefroren: boolean; aus: Array<(typeof leute)[number]> } | null>(null);
  const schrittMerk = useRef<{ takt: number; sicht: unknown; ort: string; gespraech: string | undefined; leute: unknown; stellen: unknown; schub: number; aus: typeof sicht } | null>(null);
  // Beiseitegeschoben (Kennung des Weltobjekts, »w:…« bzw. »p:…« → neues Feld): Draußen übernimmt das Streifen die Lage, in Häusern gilt
  // sie, bis man den Ort verlässt. Ein geschobenes Wesen bleibt eine Weile stehen, statt gleich zurückzulaufen.
  const beiseite = useRef(new Map<string, Punkt>());
  const geschobenBis = useRef(new Map<string, number>());
  const [schubNr, setSchubNr] = useState(0);
  const beiseiteOrt = useRef(ortId);
  const hier = useMemo(() => {
    if (beiseiteOrt.current !== ortId) { beiseiteOrt.current = ortId; beiseite.current.clear(); }
    const hierW = sicht.filter(w => w.ort === ortId);
    if (karte?.innen) {
      const key = hausVon(ortId);
      if (haus.current?.key !== key) {
        const kuehl = Date.now() < (stand.haeuser?.[key] ?? 0) + HAUS_PAUSE_MS;
        haus.current = { key, kuehl, ids: kuehl ? new Set() : new Set(sicht.filter(w => hausVon(w.ort) === key).map(w => w.karte.id)) };
      }
      const erlaubt = haus.current.ids;
      return hierW.filter(w => erlaubt.has(w.karte.id)).map(w => { const b = beiseite.current.get(`w:${w.karte.id}`); return b ? { ...w, p: b } : w; });
    }
    if (!karte || ortId !== region) return hierW;
    // Ein Schritt je Takt: Wer nur die Spielfigur bewegt, ändert nichts an den Wesen (sonst gingen sie bei jedem Schritt der Spielerin weiter)
    // (verglichen wird, wer wo steht, nicht das Feld selbst: `sicht` wird mit jedem Zeitschritt neu gebildet, auch ohne Änderung)
    const sichtKey = hierW.map(w => `${w.karte.id}@${w.p.join()}`).join("|");
    const vor = schrittMerk.current;
    if (vor && vor.takt === wTakt && vor.sicht === sichtKey && vor.ort === ortId && vor.gespraech === imGespraech && vor.leute === leute && vor.stellen === stellenHier && vor.schub === schubNr) return vor.aus;
    const bisher = letzte.current;
    for (const [id, p] of beiseite.current) if (id.startsWith("w:")) { bisher.set(id.slice(2), p); beiseite.current.delete(id); }
    const geschoben = (id: string) => (geschobenBis.current.get(`w:${id}`) ?? 0) > Date.now();
    // Nur wer im Gespräch oder Duell ist, steht still; alle anderen streifen weiter (auch nahe der Spielfigur) und räumen ihr das Feld
    // Es bewegen sich nur die nächsten paar im sichtbaren Ausschnitt; der Rest steht (das spart Arbeit und lässt die Welt ruhiger wirken)
    const abstandZu = (p: Punkt) => (pos ? Math.max(Math.abs(p[0] - pos[0]), Math.abs(p[1] - pos[1])) : 0);
    const aktiv = new Set(hierW.map(w => ({ id: w.karte.id, d: abstandZu(bisher.get(w.karte.id) ?? w.p) })).filter(x => x.d <= BEWEGT_RADIUS)
      .sort((a, b) => a.d - b.d || a.id.localeCompare(b.id)).slice(0, BEWEGT_MAX).map(x => x.id));
    const still = (id: string) => id === imGespraech || !aktiv.has(id) || geschoben(id);
    // alle zusammen setzen: nie zwei Wesen aufeinander, auch nicht auf Leuten
    const neu = streife(karte, hierW.map(w => ({ id: w.karte.id, p: bisher.get(w.karte.id) ?? w.p, heim: w.p, still: still(w.karte.id) })), wTakt, [...leute.map(n => n.p), ...leuteLetzte.current.values(), ...stellenHier.map(x => x.marke), ...tuerFelder(karte)], pos);
    const aus = hierW.map(w => ({ ...w, p: neu.get(w.karte.id) ?? w.p }));
    letzte.current = new Map(aus.map(w => [w.karte.id, w.p] as [string, Punkt]));
    schrittMerk.current = { takt: wTakt, sicht: sichtKey, ort: ortId, gespraech: imGespraech, leute, stellen: stellenHier, schub: schubNr, aus };
    return aus;
  }, [sicht, ortId, region, karte, wTakt, leute, pos, imGespraech, stellenHier, schubNr]);
  // Leute streifen draußen in kleinen Schritten um ihren Platz (wie die Wesen); in Häusern bleiben sie stehen. Sie halten Abstand zu
  // Wesen, Türen, Ausgängen und der Spielfigur, und sie stehen still, solange man mit jemandem spricht, handelt oder kämpft und wenn
  // man ihnen nahe ist.
  const leuteHier = useMemo(() => {
    if (!karte) return leute;
    if (karte.innen) return leute.map(n => { const b = beiseite.current.get(`p:${n.id}`); return b ? { ...n, p: b } : n; });
    const bisher = leuteLetzte.current;
    let beiseiteNeu = false;
    for (const [id, p] of beiseite.current) if (id.startsWith("p:")) { bisher.set(id.slice(2), p); beiseite.current.delete(id); beiseiteNeu = true; }
    const eingefroren = !!(gespraech || handel || begegnung || kampf);
    const gesperrt: Punkt[] = [...tuerFelder(karte), karte.start, ...(karte.stein ? [karte.stein] : [])];
    const belegt: Punkt[] = hier.map(w => w.p);
    // Ein Schritt je Takt (wie bei den Wesen): Wer nur die Spielfigur bewegt, lässt die Leute nicht weitergehen
    const vor = leuteMerk.current;
    if (vor && vor.takt === wTakt && vor.hier === hier && vor.leute === leute && vor.eingefroren === eingefroren && !beiseiteNeu) return vor.aus;
    const abstandZu = (p: Punkt) => (pos ? Math.max(Math.abs(p[0] - pos[0]), Math.abs(p[1] - pos[1])) : 0);
    const stehend = new Set(leute.filter(n => { const p0 = bisher.get(n.id) ?? n.p; return eingefroren || abstandZu(p0) <= 3 || abstandZu(p0) > BEWEGT_RADIUS; }).map(n => n.id));
    // höchstens BEWEGT_MAX Leute gehen zugleich: die nächsten
    const gehende = leute.filter(n => !stehend.has(n.id)).sort((a, b) => abstandZu(bisher.get(a.id) ?? a.p) - abstandZu(bisher.get(b.id) ?? b.p) || a.id.localeCompare(b.id)).slice(0, BEWEGT_MAX).map(n => n.id);
    const neu = streife(karte, leute.map(n => ({ id: n.id, p: bisher.get(n.id) ?? n.p, heim: n.p, still: !gehende.includes(n.id) })), wTakt,
      [...gesperrt, ...belegt], pos, 2);
    const aus = leute.map(n => ({ ...n, p: neu.get(n.id) ?? n.p }));
    leuteLetzte.current = new Map(aus.map(n => [n.id, n.p] as [string, Punkt]));
    leuteMerk.current = { takt: wTakt, hier, leute, eingefroren, aus };
    return aus;
  }, [karte, leute, hier, wTakt, pos, gespraech, handel, begegnung, kampf, schubNr]);
  // Haus verlassen: Zeit merken. Außerhalb eines Hauses gilt kein Bewohner-Stand mehr.
  const vorher = useRef(ortId);
  /** Wurde die Karte gerade durch eine Tür gewechselt? Nach dem Neuladen steht man plötzlich im Haus: Das ist kein Betreten. */
  const wechselDurchTuer = useRef(false);
  useEffect(() => {
    const alt = vorher.current;
    vorher.current = ortId;
    const durchTuer = wechselDurchTuer.current;
    wechselDurchTuer.current = false;
    if (alt !== ortId) setMeldung(null);   // eine Meldung gehört zu der Karte, auf der sie entstand: Sie bleibt nicht auf der nächsten stehen
    if (ORTE[alt]?.innen && hausVon(alt) !== hausVon(ortId)) setStand(s => ({ ...s, haeuser: { ...s.haeuser, [hausVon(alt)]: Date.now() } }));
    if (!ORTE[ortId]?.innen) haus.current = null;
    // Nur beim Betreten von draußen (nicht auf Treppen oder beim Verlassen): Das Haus ist gerade leer, man darf trotzdem bleiben und gehen
    else if (durchTuer && haus.current?.kuehl && alt !== ortId && !ORTE[alt]?.innen) setMeldung(de ? "🏠 Niemand zu Hause: Die Bewohner sind gerade unterwegs und kommen in ein paar Minuten zurück." : "🏠 Nobody home: the residents are out and will be back in a few minutes.");
  }, [ortId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Weltkarte: Blöcke rund um die Figur aufdecken und gesehene Wesen merken (nicht die scheuen, die sich nur als Rascheln zeigen)
  useEffect(() => {
    if (!pos || !karte || karte.innen) return;
    setStand(s => {
      let n = aufdecken(s, welt, ortId, pos);
      for (const w of hier) if (!versteckt(w.karte) && Math.hypot(w.p[0] - pos[0], w.p[1] - pos[1]) <= SICHT - 1) n = sichten(n, w.karte.id, ortId, w.p);
      return n;
    });
  }, [pos, ortId, welt, karte, hier, setStand]);
  useEffect(() => { setFlucht({}); }, [ortId]);
  // Scheue Wesen fliehen, wenn man auf sie zuläuft, ohne zu schleichen (drei Felder Abstand)
  useEffect(() => {
    if (!pos || schleicht || ortId !== region) return;
    const nah = hier.find(w => versteckt(w.karte) && Math.max(Math.abs(w.p[0] - pos[0]), Math.abs(w.p[1] - pos[1])) <= 3);
    if (!nah) return;
    setFlucht(f => ({ ...f, [nah.karte.id]: (f[nah.karte.id] ?? 0) + 1 }));
    setMeldung(sprache === "de" ? "💨 Etwas ist davongehuscht! Scheue Wesen erreichst du nur schleichend (Umschalt halten)." : "💨 Something darted away! You only reach shy creatures by sneaking (hold Shift).");
  }, [pos]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Jagd (jagd.ts): Ein Wesen pirscht sich an, Fackellicht hält es auf Abstand, wer eingeholt wird, kämpft mit Nachteil ──
  const [jagd, setJagd] = useState<{ e: Ereignis; j: Jaeger; gesehen: boolean } | null>(null);
  const [nachteilFuer, setNachteilFuer] = useState<string | null>(null);
  const jagdRef = useRef(jagd);
  jagdRef.current = jagd;
  const jagdWelt = useRef({ pos, stand, karte, dunkel });
  jagdWelt.current = { pos, stand, karte, dunkel };
  const betreten = useRef({ ort: ortId, seit: Date.now() });
  /** Die Jagd ist vorbei (gleich wie): Das Wesen ruht für die Pause des Ereignisses */
  const jagdEnde = (e: Ereignis) => { setStand(s => ({ ...s, ereignisse: { ...s.ereignisse, [e.id]: Date.now() } })); setJagd(null); jagdRef.current = null; };
  /** Eingeholt: Ein Duell beginnt mit Nachteil; bei Rätseln und Gesprächen fallen Taler aus dem Beutel */
  const jagdGefangen = (e: Ereignis) => {
    jagdEnde(e);
    const k = karteMit(e.wesen);
    if (!k) return;
    const art = begegnungBeimErscheinen(k, stand, welt.saat);
    const duell = art === "duel" || art === "legendary_duel";
    if (duell) setNachteilFuer(k.id); else setStand(s => ({ ...s, taler: Math.max(0, (s.taler ?? 0) - 15) }));
    ereignisFenster(t(e.name, sprache), [t(e.hinweis!.gefangen, sprache), ...(duell ? [] : [de ? "Du verlierst 15 Taler." : "You lose 15 thalers."])],
      [{ label: de ? "Hinsehen" : "Look", haupt: true, tu: () => { ereignisZu(); zeigeStadtWesen(e.wesen); } }]);
  };
  /** Ansprechen: Wer sich ihm stellt, bevor er einen einholt, spielt normal */
  const jagdStellen = () => {
    const cur = jagdRef.current;
    if (!cur) return;
    jagdEnde(cur.e);
    ereignisFenster(t(cur.e.name, sprache), [t(cur.e.hinweis!.gestellt, sprache)], [{ label: de ? "Hinsehen" : "Look", haupt: true, tu: () => { ereignisZu(); zeigeStadtWesen(cur.e.wesen); } }]);
  };
  // Wer die Karte verlässt, beendet die Jagd; die Zeit in der neuen Region zählt ab dem Betreten
  useEffect(() => {
    betreten.current = { ort: ortId, seit: Date.now() };
    if (jagdRef.current) { const e = jagdRef.current.e; jagdEnde(e); }
  }, [ortId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Beginn: nach einer Weile in der Region, zur rechten Zeit, außerhalb der Sicht
  useEffect(() => {
    if (jagdRef.current || fensterRef.current || !pos || !karte || karte.innen || ortId !== region || nachteilFuer) return;
    for (const e of EREIGNISSE) {
      if (e.art !== "jagd" || e.ort !== region || !e.hinweis) continue;
      if (Date.now() - betreten.current.seit < (e.anlauf ?? 25_000) || !auftauchenGeht(stand, e, uhr).ok) continue;
      const p = startFeld(karte, pos);
      if (!p) continue;
      const neu = { e, j: neuerJaeger(p, Date.now()), gesehen: false };
      jagdRef.current = neu;
      setJagd(neu);
      setMeldung(t(e.hinweis.beginn, sprache));
      break;
    }
  }, [uhr]); // eslint-disable-line react-hooks/exhaustive-deps
  // Der Jäger rückt vor, solange nichts offen ist
  useEffect(() => {
    if (!jagd) return;
    const i = window.setInterval(() => {
      const cur = jagdRef.current, w = jagdWelt.current;
      if (!cur || fensterRef.current || !w.pos || !w.karte) return;
      const nacht = !!w.stand.nacht || istFinster(region);
      const fackel = fackelAn(w.stand) && (nacht || w.dunkel > 0.2);
      const r = jagdSchritt(cur.j, w.pos, w.karte, { jetzt: Date.now(), schritt: cur.e.schritt ?? 800, nacht, fackel });
      if (r.ausgang === "verloren") { jagdEnde(cur.e); setMeldung(t(cur.e.hinweis!.verloren, sprache)); return; }
      if (r.ausgang === "gefangen") { jagdGefangen(cur.e); return; }
      const gesehen = cur.gesehen || jagdAbstand(r.jaeger.p, w.pos) <= SICHTWEITE;
      const neu = { e: cur.e, j: r.jaeger, gesehen };
      jagdRef.current = neu;
      setJagd(neu);
      if (gesehen && !cur.gesehen) setMeldung(t(cur.e.hinweis!.gesehen, sprache));
    }, 300);
    return () => window.clearInterval(i);
  }, [!!jagd]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 3D: Wirbel in den Ruinenbögen, die in ein Verlies führen. Mitte des Bogens wie in der Szene: Ecke des Verstecks + halber Grundriss */
  const wirbel3d = useMemo(() => {
    if (!drei) return undefined;
    const aus: { x: number; y: number; an: boolean }[] = [];
    for (const st of stellenHier) {
      const v = welt.umland[region]?.verstecke[st.nr];
      if (st.art !== "ruinenbogen" || st.tat !== "verlies" || !v) continue;
      const ruht = (stand.gesucht?.[`${region}:${st.nr}`]?.zeit ?? 0) + SUCH_PAUSE_MS > jetzt;
      aus.push({ x: v.p[0] + BIOTOP[st.art].b / 2, y: v.p[1] + BIOTOP[st.art].t / 2, an: !ruht });
    }
    for (const tor of HIMMELSTORE) {
      if (tor.ort !== ortId) continue;
      const [x, y] = imUmland(welt, ortId, [tor.x, tor.y]);
      aus.push({ x: x + BIOTOP.ruinenbogen.b / 2, y: y + BIOTOP.ruinenbogen.t / 2, an: torZustand(stand, tor) === "offen" });
    }
    return aus;
  }, [stil, stellenHier, welt, region, ortId, stand, jetzt]);

  const objekte: WeltObjekt[] = useMemo(() => {
    const os: WeltObjekt[] = [];
    for (const { karte: k, p } of hier) {
      const scheu = versteckt(k) && (!pos || Math.max(Math.abs(pos[0] - p[0]), Math.abs(pos[1] - p[1])) > (schleicht ? 4 : 1));
      os.push({
        id: `w:${k.id}`, p, art: "wesen", schiebbar: true,
        label: scheu ? (de ? "Es raschelt …" : "A rustle …") : stand.karten[k.id] === "geruecht" ? t(k.name, sprache) : de ? "Ein Wesen" : "A creature",
        render: () => scheu
          ? <span className="be-funkeln text-2xl" aria-hidden>✨</span>
          : <span className="be-schweben" style={leuchtet(k.id) && dunkel > 0.2 ? { filter: `drop-shadow(0 0 ${Math.round(6 + 8 * dunkel)}px rgba(${leuchtet(k.id)!.farbe.join(",")},.9))` } : undefined}>   {/* leuchtende Wesen glimmen nachts */}
              <WesenBild karte={k} groesse={k.sprite ? 64 : 44} spiegeln={p[0] > (pos?.[0] ?? 0)} /></span>,
      });
    }
    for (const d of dinge.filter(x => (x.ort ?? region) === ortId)) {
      if (stand.aufgehoben.includes(d.schluessel)) continue;
      const g = GEGENSTAENDE[d.gegenstand];
      os.push({ id: `d:${d.schluessel}`, p: d.p, art: "ding", label: t(g?.name, sprache), render: () => <span className="text-xl drop-shadow" aria-hidden>{g?.icon}</span> });
    }
    for (const f of funde) {
      if (stand.aufgehoben.includes(f.schluessel)) continue;
      const g = DINGE[f.gegenstand];
      os.push({ id: `d:${f.schluessel}`, p: f.p, art: "ding", label: `${t(g?.name, sprache)} (${t(SELTENHEIT[g.seltenheit].name, sprache)})`, render: () => <DingBild id={f.gegenstand} groesse={30} klein /> });
    }
    for (const h of holz) {
      if (!holzDa(stand, h.schluessel, jetzt)) continue;
      os.push({ id: `h:${h.schluessel}`, p: h.p, art: "ding", label: t(DINGE.holz?.name, sprache), render: () => <DingBild id="holz" groesse={30} klein /> });
    }
    for (const tr of truhen) {
      if (stand.truhen?.includes(tr.schluessel)) continue;
      // eine Mimik, die einen schon einmal geschlagen hat, verstellt sich nicht mehr
      const entlarvt = tr.mimik && (stand.mimikSchatz ?? 0) > 0;
      os.push({ id: `k:${tr.schluessel}`, p: tr.p, art: "person", label: entlarvt ? (de ? "Mimik" : "Mimic") : t(TARNUNGEN[tr.tarnung].name, sprache), figur3d: versteck3d(tr.tarnung, entlarvt),
        render: () => <TruheBild mimik={entlarvt} tarnung={tr.tarnung} /> });
    }
    // Verstecke: Man kann sie untersuchen; eine Marke daneben zeigt, was es dort zu tun gibt
    for (const st of stellenHier) {
      const ruht = (stand.gesucht?.[`${region}:${st.nr}`]?.zeit ?? 0) + SUCH_PAUSE_MS > jetzt;
      os.push({ id: `v:${st.nr}`, p: st.marke, art: "person", modell: drei && st.tat === "verlies" && st.art !== "ruinenbogen", label: `${BIOTOP[st.art].name[sprache]} · ${de ? "untersuchen" : "examine"}`,
        render: nah => (drei && st.tat === "verlies" && st.art !== "ruinenbogen")
          // 3D: Der Höhleneingang steht als Modell auf dem Boden. Statt eines schwebenden 🕳️ ist das Modell selbst die Fläche zum Anklicken
          ? <span aria-hidden style={{ display: "block", width: 64, height: 52, borderRadius: "50%", boxShadow: nah ? "0 0 14px 4px rgba(160,140,255,.55)" : "none", transition: "box-shadow .2s" }} />
          : <span aria-hidden style={{ fontSize: 18, opacity: nah ? 1 : ruht && !st.tat ? 0.3 : 0.7, filter: "drop-shadow(0 1px 1px rgba(0,0,0,.6))" }}>{(st.tat && STELLEN_ICON[st.tat]) || "🔍"}</span> });
      // Ruinenbogen, der in ein Verlies führt: im Bogen steht derselbe Wirbel wie am Teleportstein (ruhend: dunkel und träge).
      // 3D: Den Wirbel zeichnet die Szene flach in den Durchgang (wirbel3d); hier bleibt nur die Fläche zum Anklicken
      if (st.art === "ruinenbogen" && st.tat === "verlies")
        os.push({ id: `v:${st.nr}:wirbel`, p: [st.p[0], st.p[1] - 1], art: "person", modell: drei, label: `${BIOTOP[st.art].name[sprache]} · ${de ? "untersuchen" : "examine"}`,
          render: nah => drei
            ? <span aria-hidden style={{ display: "block", width: 40, height: 48, borderRadius: "40%", boxShadow: nah ? "0 0 14px 4px rgba(160,140,255,.5)" : "none", transition: "box-shadow .2s" }} />
            : <Nexus an={!ruht} bogen /> });
    }
    // Teleportstein (gemalt in der Karte): leuchtet, sobald er berührt wurde
    // 3D: Den Wirbel zeichnet die Szene über dem Becken des Portals (drei/nexus.ts); hier bleibt nur die Fläche zum Anklicken
    if (karte.stein) os.push({ id: "r:stein", p: karte.stein, art: "person", label: de ? "Teleportstein" : "Teleport stone", ueber: true,
      render: nah => drei
        ? <span aria-hidden style={{ display: "block", width: 72, height: 56, borderRadius: "50%", boxShadow: nah ? "0 0 16px 5px rgba(104,192,255,.55)" : "none", transition: "box-shadow .2s" }} />
        : <Nexus an={inStadt || !!stand.steine?.includes(region)} /> });
    // Ritualkreis auf dem Friedhof (gemalt bzw. Modell in 3D): Er glimmt, sobald man stark genug ist und Totenkerzen dabeihat
    for (const o of karte.objekte as { art: string; x: number; y: number }[]) {
      if (o.art !== "ritualkreis") continue;
      const bereit = meine.nr >= RITUAL_STUFE && !zugangFehlt(stand, UNTERWELT);
      os.push({ id: "u:kreis", p: [o.x + 1, o.y + 1], art: "person", label: de ? "Ritualkreis" : "Ritual circle",
        render: nah => <span aria-hidden style={{ display: "block", width: 84, height: 60, borderRadius: "50%", transition: "box-shadow .2s",
          boxShadow: nah || bereit ? `0 0 ${nah ? 18 : 10}px ${nah ? 6 : 3}px ${bereit ? "rgba(255,120,60,.6)" : "rgba(200,190,180,.35)"}` : "none" }} /> });
    }
    // Himmelstor (himmel.ts): in 3D steht der Bogen als Modell da und die Szene zeichnet den Wirbel (wirbel3d), in Kacheln beides hier
    for (const tor of HIMMELSTORE) {
      if (tor.ort !== ortId) continue;
      const offen = torZustand(stand, tor) === "offen";
      os.push({ id: "g:tor", p: imUmland(welt, ortId, [tor.x + 1, tor.y]), art: "person", modell: drei, label: de ? "Himmelstor" : "Gate of heaven",
        render: nah => drei
          ? <span aria-hidden style={{ display: "block", width: 56, height: 56, borderRadius: "40%", boxShadow: nah ? "0 0 16px 5px rgba(255,235,170,.55)" : "none", transition: "box-shadow .2s" }} />
          : <span aria-hidden style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", width: 56, height: 62, border: "6px solid #e6b94f", borderBottom: "none", borderRadius: "28px 28px 0 0", boxShadow: offen || nah ? "0 0 0 2px #6b5220, 0 0 14px 5px rgba(255,205,80,.65)" : "0 0 0 2px #6b5220" }}><Nexus an={offen} bogen /></span> });
    }
    // Jagd: Der Jäger ist erst in Sichtweite zu sehen; Ansprechen stellt ihn
    if (jagd && pos && jagdAbstand(jagd.j.p, pos) <= SICHTWEITE) {
      os.push({ id: `j:${jagd.e.id}`, p: jagd.j.p, art: "person", label: de ? "Verfolger" : "Stalker",
        render: nah => <span aria-hidden style={{ fontSize: 26, opacity: nah ? 1 : 0.85, filter: "drop-shadow(0 0 7px #b91c1c)" }}>{jagd.e.icon}</span> });
    }
    // Hauptstadt: Lockplätze, der Wasserspeier und Betten zum Schlafen (Ereignisse, ereignisse.ts)
    for (const e of EREIGNISSE) {
      if (e.ort !== ortId || !e.p || e.art === "nachtbesuch") continue;
      // Auftauchen: Das Zeichen steht nur da, solange sich das Wesen zeigt; bei einmaligen bleibt die Sichtung
      const geht = e.art === "auftauchen" ? auftauchenGeht(stand, e, uhr) : null;
      if (geht && !geht.ok && geht.grund !== "da") continue;
      // Särge leuchten, wenn sich gerade etwas wecken ließe
      const wach = e.art === "nachtgast" ? gastDa(stand, e) : istTat(e) ? lockenGeht(stand, e).ok : geht ? geht.ok : false;
      const icon = e.icon ?? (e.art === "nachtgast" ? (wach ? "👹" : "🗿") : e.nurNachts ? "🌙" : "🪤");
      os.push({ id: `e:${e.id}`, p: imUmland(welt, ortId, e.p), art: "person", label: t(e.name, sprache),
        render: nah => <span aria-hidden style={{ fontSize: 17, opacity: nah ? 1 : 0.75, filter: wach ? "drop-shadow(0 0 6px #f59e0b)" : "drop-shadow(0 1px 1px rgba(0,0,0,.6))" }}>{icon}</span> });
    }
    if (karte.innen && istSchlafraum(ortId)) {
      (karte.objekte as { art: string; x: number; y: number }[]).forEach((o, i) => {
        if (o.art === "bett") os.push({ id: `b:${i}`, p: [o.x, o.y + 2], art: "person", label: de ? "Bett" : "Bed", render: nah => <span aria-hidden style={{ fontSize: 17, opacity: nah ? 1 : 0.6 }}>🛏️</span> });
      });
    }
    // Lager in der Wildnis: Bettrolle und Feuer (Kachelbild; in 3D steht es in der Szene). Ansprechen: schlafen oder abbauen
    if (stand.lager && stand.lager.ort === ortId) {
      os.push({ id: "l:lager", p: stand.lager.p, art: "person", label: de ? "Lager" : "Camp",
        render: () => drei ? <span aria-hidden style={{ display: "block", width: 40, height: 28 }} /> : <LagerBild /> });
    }
    // Türen und Wege zum Kartenrand: wer darauf tritt, geht hindurch
    for (const tu of karte.tueren ?? []) {
      const hinaus = !!karte.innen && !tu.treppe;
      os.push({ id: `t:${tu.ziel}`, p: tu.p, art: "ding", durchgang: true, label: hinaus ? (de ? "Hinaus" : "Outside") : t(tu.name, sprache) || (de ? "Tür" : "Door"),
        render: () => <span className="be-tuer" aria-hidden>{tu.treppe === "auf" ? "⤴" : tu.treppe === "ab" ? "⤵" : hinaus ? "▼" : "▲"}</span> });
    }
    for (const a of karte.ausgaenge ?? []) {
      const offen = wegOffen(stand, region, a.ziel);
      // Offen, aber ohne den nötigen Reisebedarf (zugang.ts): Der Ausgang zeigt, was fehlt (👢, 🔥, 🧗, 📜)
      const fehlt = offen ? zugangFehlt(stand, a.ziel) : null;
      const pfeil = a.p[0] === 0 ? "◀" : a.p[1] === 0 ? "▲" : a.p[0] === karte.breite - 1 ? "▶" : "▼";
      const zeichen = !offen ? "🔒" : fehlt ? DINGE[fehlt.ding]?.icon ?? "🔒" : pfeil;
      const zielName = a.ziel === STADT ? t(ortName(STADT), sprache) : t(REGIONEN[a.ziel]?.name, sprache);
      os.push({ id: `a:${a.ziel}`, p: a.p, art: "ding", durchgang: true, label: `${offen && !fehlt ? "" : `${zeichen} `}${zielName}`,
        // Wohin es geht, steht gleich daneben: Pfeil (oder Schloss bzw. fehlender Reisebedarf) und Name des Gebiets
        render: () => <span className={`be-ausgang ${offen && !fehlt ? "" : "be-zu"}`} title={zielName} aria-hidden>{zeichen}<b className="be-ausgang-name">{zielName}</b></span> });
    }
    for (const n of leuteHier) {
      const istLexi = n.id === "lexi" && n.figur === "mage";
      os.push({ id: `p:${n.id}`, p: n.p, art: "person", schiebbar: true, label: n.name[sprache], figur3d: istLexi ? "lexi" : avatarFuer(n.figur, n.look),
        render: () => istLexi ? <LexiSprite animation="idle" groesse={40} /> : <Sprite src={npcBild(n.figur, n.look)} frame={{ x: 0, y: 0, w: 32, h: 32 }} scale={1.5} /> });
    }
    return os;
  }, [hier, dinge, funde, holz, truhen, leuteHier, stand, pos, de, sprache, region, ortId, karte, inStadt, schleicht, stellenHier, jetzt, stil, dunkel > 0.2, jagd]);

  /**
   * Die Spielfigur drückt gegen ein Wesen oder eine Person, die im Weg steht: Sie tritt ein Feld zur Seite (quer zur Laufrichtung,
   * sonst ein Stück weiter vor), damit niemand in einer schmalen Gasse festsitzt. Rückgabe: ob Platz war.
   */
  const schieben = (id: string, [rx, ry]: Punkt): boolean => {
    const o = objekte.find(q => q.id === id);
    if (!karte || !o?.schiebbar) return false;
    const belegt = new Set<string>([...objekte.filter(q => q.art !== "ding" || q.durchgang).map(q => q.p.join()), ...tuerFelder(karte).map(p => p.join()), karte.start.join()]);
    if (pos) belegt.add(pos.join());
    const quer: Punkt[] = rx && ry ? [[rx, 0], [0, ry]] : [[-ry, rx], [ry, -rx]];
    const wege: Punkt[] = [...quer, [rx, ry], ...(rx && ry ? [] : quer.map(([a, b]) => [a + rx, b + ry] as Punkt))];
    const ziel = wege.map(([dx, dy]) => [o.p[0] + dx, o.p[1] + dy] as Punkt).find(p => begehbar(karte, p) && !belegt.has(p.join()));
    const person = id.startsWith("p:");
    if (!ziel) {
      setMeldung(person ? (de ? `${o.label} kann hier gerade nicht ausweichen.` : `${o.label} can't step aside here.`) : (de ? "Das Wesen kann hier nicht ausweichen." : "The creature has nowhere to go."));
      return false;
    }
    beiseite.current.set(id, ziel);
    geschobenBis.current.set(id, Date.now() + 8000);
    setSchubNr(n => n + 1);
    setMeldung(person ? (de ? `${o.label}: »Oh, Verzeihung!« – und macht dir Platz.` : `${o.label}: “Oh, excuse me!” – and steps aside.`) : (de ? "Du schiebst das Wesen sanft beiseite." : "You gently nudge the creature aside."));
    return true;
  };

  /** Ein Wesen aus einem Ereignis tritt auf: wie jede Begegnung (Gespräch, Duell, Karte) */
  const zeigeStadtWesen = (wesenId: string) => {
    const k = karteMit(wesenId);
    if (!k) return;
    // Die Texte des Wesens gehören zu seiner Heimatregion, nicht zur Hauptstadt: erst laden, dann auftreten lassen
    void texteLaden(k.region).then(x => { setTexte(alt => ({ ...alt, ...x })); setBegegnung({ karte: k, art: begegnungBeimErscheinen(k, stand, welt.saat) }); });
  };
  const ereignisFenster = (titel: string, zeilen: string[], aktionen: { label: string; tu(): void; haupt?: boolean }[]) => setEreignis({ titel, zeilen, aktionen });
  const ereignisZu = () => setEreignis(null);
  const NICHT_JETZT: Record<string, { de: string; en: string }> = {
    tag: { de: "Hier tut sich tagsüber nichts. Wer schläft, bis es dunkel wird, kann es nachts versuchen (in einem Bett).", en: "Nothing happens here by day. Sleep in a bed until dark and try again at night." },
    koeder: { de: "Dir fehlt der passende Köder. Der Fallensteller Rufus in der Hauptstadt macht sie aus Fundstücken und Gaben.", en: "You lack the right lure. Rufus the trapper in the capital makes them from finds and gifts." },
    pause: { de: "Hier war gerade erst jemand. Warte eine Weile.", en: "Someone was just here. Wait a while." },
    "nacht-schon": { de: "In dieser Nacht war hier schon jemand. Schlaf bis zum Morgen und warte auf die nächste Nacht.", en: "Someone already came tonight. Sleep until morning and wait for the next night." },
  };
  /** Lockplatz, Wasserspeier */
  const ereignisAnsprechen = (e: Ereignis) => {
    const name = t(e.name, sprache);
    if (e.art === "nachtgast") {
      if (!istNacht(stand)) { ereignisFenster(name, [t(e.beschreibung, sprache)], [{ label: de ? "Weitergehen" : "Move on", tu: ereignisZu }]); return; }
      if (!gastDa(stand, e)) { ereignisFenster(name, [de ? "Der Wasserspeier hat sich für diese Nacht wieder zu Stein gelegt." : "The gargoyle has turned back to stone for tonight."], [{ label: de ? "Weitergehen" : "Move on", tu: ereignisZu }]); return; }
      ereignisFenster(name, [t(e.ausgelegt, sprache)], [{ label: de ? "Ansprechen" : "Speak to it", haupt: true, tu: () => { setStand(s => gastVermerken(s, e.id)); ereignisZu(); zeigeStadtWesen(e.wesen); } }, { label: de ? "Lieber nicht" : "Better not", tu: ereignisZu }]);
      return;
    }
    // Auftauchen: Das Wesen zeigt sich nur zu seiner Zeit; wie man sich verhält, entscheidet (Wege, ereignisse.ts)
    if (e.art === "auftauchen") {
      const da = auftauchenGeht(stand, e, uhr);
      if (!da.ok) {
        const SPRUCH = {
          zeit: { de: "Im Moment ist hier nichts zu sehen. Es zeigt sich nur zu einer bestimmten Zeit; frag Leute nach Gerüchten oder schau auf die Weltkarte.", en: "There is nothing to see here right now. It shows itself only at a certain time; ask people for rumours or look at the world map." },
          pause: { de: "Es hat sich gerade erst zurückgezogen. Warte eine Weile.", en: "It has just withdrawn. Wait for a while." },
          da: { de: "Hier hast du es gesehen. Seine Karte liegt in deinem Buch; nur die Erinnerung bleibt am Ufer.", en: "You saw it here. Its card is in your book; only the memory remains on the shore." },
        } satisfies Record<string, { de: string; en: string }>;
        ereignisFenster(name, [t(e.beschreibung, sprache), t(SPRUCH[da.grund], sprache)], [{ label: de ? "Weitergehen" : "Move on", tu: ereignisZu }]);
        return;
      }
      const wegButtons = (e.wege ?? []).map(w => {
        const ding = w.braucht ? DINGE[w.braucht] : undefined, fehlt = !!w.braucht && !stand.tasche.includes(w.braucht);
        return {
          label: `${ding?.icon ? ding.icon + " " : ""}${t(w.label, sprache)}${fehlt ? (de ? ` (fehlt: ${t(ding?.name, "de")})` : ` (missing: ${t(ding?.name, "en")})`) : ""}`,
          haupt: !fehlt && w.folge === "kommt",
          tu: () => {
            if (fehlt) { ereignisFenster(name, [t(e.beschreibung, sprache), de ? `Dafür brauchst du ${ding?.icon ?? ""} ${t(ding?.name, "de")}. Der Fallensteller Rufus in der Hauptstadt macht es aus Fundstücken.` : `For this you need ${ding?.icon ?? ""} ${t(ding?.name, "en")}. Rufus the trapper in the capital makes it from finds.`], [{ label: de ? "Zurück" : "Back", tu: () => ereignisAnsprechen(e) }, { label: de ? "Weitergehen" : "Move on", tu: ereignisZu }]); return; }
            const f = wegGehen(stand, e, w);
            if (!f) return;
            setStand(f.stand);
            const folgeZeile = f.verlust ? [de ? `Du verlierst ${f.verlust} Taler.` : `You lose ${f.verlust} thalers.`] : [];
            ereignisFenster(name, [t(w.text, sprache), ...folgeZeile], f.folge === "kommt"
              ? [{ label: de ? "Hinsehen" : "Look", haupt: true, tu: () => { ereignisZu(); zeigeStadtWesen(e.wesen); } }]
              : [{ label: de ? "Weitergehen" : "Move on", tu: ereignisZu }]);
          },
        };
      });
      ereignisFenster(name, [t(e.beschreibung, sprache), t(e.ausgelegt, sprache)], [...wegButtons, { label: de ? "Lieber zurücktreten" : "Better step back", tu: ereignisZu }]);
      return;
    }
    const geht = lockenGeht(stand, e);
    const koeder = e.koeder ? DINGE[e.koeder] : undefined;
    // Sarg: Man tut, was der Brauch verbietet (Sichel weg, Knoten lösen) oder verlangt (eine Münze); dann erwacht, was darin schläft
    if (istTat(e)) {
      const NICHT_SARG: Record<string, { de: string; en: string }> = {
        tag: { de: "Tagsüber regt sich hier nichts. Komm in der Nacht wieder (schlafen kannst du im Lager oder in einem Bett).", en: "Nothing stirs here by day. Come back at night (you can sleep in your camp or in a bed)." },
        koeder: { de: `Dafür brauchst du ${koeder?.icon ?? ""} ${t(koeder?.name, "de")}.`, en: `For this you need ${koeder?.icon ?? ""} ${t(koeder?.name, "en")}.` },
        pause: { de: "Es ist wieder still. Lass ihn eine Weile ruhen.", en: "It is quiet again. Let it rest for a while." },
        "nacht-schon": { de: "In dieser Nacht ist hier schon etwas erwacht. Warte auf die nächste.", en: "Something already woke here tonight. Wait for the next night." },
      };
      if (!geht.ok) { ereignisFenster(name, [t(e.beschreibung, sprache), t(NICHT_SARG[geht.grund], sprache)], [{ label: de ? "Weitergehen" : "Move on", tu: ereignisZu }]); return; }
      ereignisFenster(name, [t(e.beschreibung, sprache)], [
        { label: `${e.art === "wache" && koeder ? koeder.icon : e.icon ?? "⚰️"} ${t(e.tat, sprache)}`, haupt: true, tu: () => {
          setStand(s => auslegen(s, e));
          ereignisFenster(name, [t(e.ausgelegt, sprache)], [{ label: de ? "Hinsehen" : "Look", haupt: true, tu: () => { ereignisZu(); zeigeStadtWesen(e.wesen); } }]);
        } },
        { label: de ? "Lieber in Ruhe lassen" : "Better leave it be", tu: ereignisZu },
      ]);
      return;
    }
    if (!geht.ok) {
      ereignisFenster(name, [t(e.beschreibung, sprache), t(NICHT_JETZT[geht.grund], sprache), ...(koeder && geht.grund === "koeder" ? [de ? `Gebraucht: ${koeder.icon} ${t(koeder.name, "de")}` : `Needed: ${koeder.icon} ${t(koeder.name, "en")}`] : [])], [{ label: de ? "Weitergehen" : "Move on", tu: ereignisZu }]);
      return;
    }
    ereignisFenster(name, [t(e.beschreibung, sprache), de ? `Du hast ${koeder?.icon} ${t(koeder?.name, "de")}. Auslegen?` : `You have ${koeder?.icon} ${t(koeder?.name, "en")}. Lay it out?`], [
      { label: de ? "Köder auslegen" : "Lay out the lure", haupt: true, tu: () => {
        setStand(s => auslegen(s, e));
        ereignisFenster(name, [t(e.ausgelegt, sprache)], [{ label: de ? "Hinsehen" : "Look", haupt: true, tu: () => { ereignisZu(); zeigeStadtWesen(e.wesen); } }]);
      } },
      { label: de ? "Lieber nicht" : "Better not", tu: ereignisZu },
    ]);
  };
  /** Bett: schlafen, Kerzen löschen, Fenster öffnen. Wer nachts im Dunkeln bei offenem Fenster schläft, bekommt Besuch. */
  const bettMenue = () => {
    const nacht = istNacht(stand), dunkel = istDunkel(stand, ortId), offen = fensterIstAuf(stand, ortId);
    const zeilen = [
      nacht ? (de ? "Es ist Nacht. Draußen schlafen die Gassen." : "It is night. The lanes outside are asleep.") : (de ? "Es ist hell. Wer sich hinlegt, schläft bis zur Nacht." : "It is light. If you lie down you sleep until night."),
      de ? `Kerzen: ${dunkel ? "gelöscht" : "brennen"} · Fenster: ${offen ? "einen Spalt offen" : "zu"}` : `Candles: ${dunkel ? "out" : "burning"} · Window: ${offen ? "ajar" : "closed"}`,
    ];
    const neu = () => bettRef.current();   // mit dem Stand von dann, nicht von jetzt
    ereignisFenster(de ? "Bett" : "Bed", zeilen, [
      { label: nacht ? (de ? "☀️ Bis zum Morgen schlafen" : "☀️ Sleep until morning") : (de ? "🌙 Bis zur Nacht schlafen" : "🌙 Sleep until night"), haupt: true, tu: () => {
        // In der Nacht schlafen: Kommt der Vampir? Kerzen aus, Fenster auf, einmal je Nacht
        if (vampirKommt(stand, ortId)) {
          setStand(vampirVermerken);
          const v = EREIGNISSE.find(x => x.id === "vampir")!;
          ereignisFenster(de ? "Besuch in der Nacht" : "A visit in the night", [t(v.ausgelegt, sprache), de ? "Er bleibt am Fenster stehen und wartet. Ohne Einladung tritt er nicht ein." : "He stands at the window and waits. Without an invitation he will not enter."], [
            { label: de ? "Einladen" : "Invite him in", haupt: true, tu: () => { ereignisZu(); zeigeStadtWesen(v.wesen); setStand(schlafen); } },
            { label: de ? "Fenster schließen und schlafen" : "Close the window and sleep", tu: () => { setStand(s => fensterUmschalten(schlafen(s), ortId)); ereignisZu(); setMeldung(de ? "Du schließt das Fenster. Draußen verfliegt etwas wie Nebel. Dann kommt der Morgen." : "You close the window. Something outside drifts away like mist. Then morning comes."); } },
          ]);
          return;
        }
        setStand(schlafen);
        erfolge.melde({ typ: "geschlafen", wo: "bett", nachts: nacht });
        ereignisZu();
        setMeldung(nacht ? (de ? "☀️ Es ist Morgen." : "☀️ It is morning.") : (de ? "🌙 Du schläfst, bis es dunkel ist. Jetzt ist Nacht." : "🌙 You sleep until it is dark. It is night now."));
      } },
      { label: dunkel ? (de ? "🕯️ Kerzen anzünden" : "🕯️ Light the candles") : (de ? "🕯️ Kerzen löschen" : "🕯️ Snuff the candles"), tu: () => { setStand(s => kerzenUmschalten(s, ortId)); setEreignis(null); window.setTimeout(neu, 0); } },
      { label: offen ? (de ? "🪟 Fenster schließen" : "🪟 Close the window") : (de ? "🪟 Fenster öffnen" : "🪟 Open the window"), tu: () => { setStand(s => fensterUmschalten(s, ortId)); setEreignis(null); window.setTimeout(neu, 0); } },
      { label: de ? "Aufstehen" : "Get up", tu: ereignisZu },
    ]);
  };
  const bettRef = useRef<() => void>(() => undefined);
  bettRef.current = bettMenue;
  /** Lager: Bettrolle ausrollen (Feld neben der Figur, draußen), schlafen, abbauen */
  const lagerAufbauen = () => {
    const p0 = pos ?? gemerkt ?? karte.start;
    if (karte.innen || !stand.tasche.includes("bettrolle") || !p0) return;
    const frei = ([[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as Punkt[]).map(d => [p0[0] + d[0], p0[1] + d[1]] as Punkt)
      .find(f => begehbar(karte, f) && !objekte.some(o => o.p[0] === f[0] && o.p[1] === f[1]));
    if (!frei) { setMeldung(de ? "Hier ist kein Platz für ein Lager." : "There is no room for a camp here."); return; }
    setStand(s => ({ ...s, lager: { ort: ortId, p: frei } }));
    setMeldung(de ? "🏕️ Du schlägst ein Lager auf. Sprich es an, um zu schlafen." : "🏕️ You set up camp. Talk to it to sleep.");
  };
  const lagerMenue = () => {
    const nacht = !!stand.nacht;
    ereignisFenster(de ? "Dein Lager" : "Your camp", [nacht ? (de ? "Das Feuer knistert. Draußen ist es Nacht." : "The fire crackles. It is night outside.") : (de ? "Die Bettrolle liegt bereit, das Feuer brennt klein." : "The bedroll is ready, the fire burns low.")],
      [{ label: nacht ? (de ? "☀️ Bis zum Morgen schlafen" : "☀️ Sleep until morning") : (de ? "🌙 Bis zur Nacht ausruhen" : "🌙 Rest until night"), haupt: true, tu: () => { ereignisZu(); setStand(s => schlafen(s)); erfolge.melde({ typ: "geschlafen", wo: "lager", nachts: nacht }); setMeldung(nacht ? (de ? "🏕️ Du schläfst unter freiem Himmel. Es wird Morgen." : "🏕️ You sleep under the open sky. Morning comes.") : (de ? "🏕️ Du ruhst am Feuer, bis die Nacht kommt." : "🏕️ You rest by the fire until night falls.")); } },
       { label: de ? "🎒 Lager abbauen" : "🎒 Pack up camp", tu: () => { ereignisZu(); setStand(s => ({ ...s, lager: undefined })); setMeldung(de ? "Du rollst die Bettrolle ein und löschst das Feuer." : "You roll up the bedroll and put out the fire."); } },
       { label: de ? "Weitergehen" : "Move on", tu: ereignisZu }]);
  };
  /** Ritualkreis: ab Stufe 5 und mit Totenkerzen öffnet er den Weg in die Unterwelt (unterwelt.ts, zugang.ts) */
  const ritualkreis = () => {
    const wer = de ? "🕯️ Ritualkreis" : "🕯️ Ritual circle";
    if (meine.nr < RITUAL_STUFE) {
      setGespraech({ wer, zeilen: [de ? "Asche, Kreide und sieben kalte Kerzenstümpfe. Die Zeichen im Kreis sind alt: Hier ging man früher hinab zu den Toten." : "Ash, chalk and seven cold candle stubs. The signs in the circle are old: this is where people once went down to the dead.",
        de ? `Der Kreis öffnet sich nur für jemanden der Stufe ${stufeNr(RITUAL_STUFE).name.de}. Du bist ${meine.name.de}.` : `The circle only opens for someone of level ${stufeNr(RITUAL_STUFE).name.en}. You are ${meine.name.en}.`] });
      return;
    }
    const fehlt = zugangFehlt(stand, UNTERWELT);
    if (fehlt) {
      setGespraech({ wer, zeilen: [t(fehlt.grund, sprache), `${de ? "Du brauchst" : "You need"}: ${dingName(fehlt.ding, sprache)}. ${t(fehlt.tipp, sprache)}`] });
      return;
    }
    geheNach(UNTERWELT, imUmland(welt, UNTERWELT, UNTERWELT_ANKUNFT));
    spiele("stein");
    melden.erkundet("Durch den Ritualkreis in die Unterwelt");
    setMeldung(de ? "🕯️ Die sieben Kerzen flammen auf, der Boden gibt nach … Du stehst am Ufer des Totenflusses." : "🕯️ The seven candles flare up, the ground gives way … You stand on the bank of the river of the dead.");
  };
  /** Himmelstor: hinauf und wieder hinunter, mit denselben Bedingungen wie der Weg am Kartenrand (zugang.ts, torZustand) */
  const himmelstor = () => {
    const tor = HIMMELSTORE.find(x => x.ort === ortId);
    if (!tor) return;
    const zustand = torZustand(stand, tor);
    const wer = de ? "🌤️ Himmelstor" : "🌤️ Gate of heaven";
    if (zustand === "zu") {
      setGespraech({ wer, zeilen: [de ? "Ein alter Bogen, hell wie Wolken. Dahinter siehst du nur die andere Seite des Steinrings." : "An old arch, bright as clouds. Behind it you only see the other side of the stone ring.",
        de ? "Er öffnet sich erst, wenn der Hüter des Gebirges besiegt ist." : "It only opens once the keeper of the mountains has been beaten."] });
      return;
    }
    if (zustand !== "offen") {
      setGespraech({ wer, zeilen: [t(zustand.grund, sprache), `${de ? "Du brauchst" : "You need"}: ${dingName(zustand.ding, sprache)}. ${t(zustand.tipp, sprache)}`] });
      return;
    }
    geheNach(tor.ziel, imUmland(welt, tor.ziel, tor.ankunft));
    spiele("stein");
    melden.erkundet("Durch das Himmelstor");
    setMeldung(tor.ziel === "sky"
      ? (de ? "🌤️ Der Bogen füllt sich mit Licht, der Wind hebt dich an … Du stehst im Wolkenreich." : "🌤️ The arch fills with light, the wind lifts you … You stand in the realm of clouds.")
      : (de ? "🌳 Du trittst durch den Bogen und stehst wieder beim Steinring im Mythischen Wald." : "🌳 You step through the arch and stand by the stone ring in the mythic forest again."));
  };
  const ansprechen = (id: string) => {
    const [art, rest] = [id.slice(0, 1), id.slice(2)];
    if (art === "e") { const e = ereignisMit(rest); if (e) ereignisAnsprechen(e); return; }
    if (art === "b") { bettMenue(); return; }
    if (art === "l") { lagerMenue(); return; }
    if (art === "u") { ritualkreis(); return; }
    if (art === "g") { himmelstor(); return; }
    if (art === "j") { jagdStellen(); return; }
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
        setStand(s => mimikEntlarvt(s, tr.schluessel));
        const deck = aktuellesDeck(stand);
        const tn = TARNUNGEN[tr.tarnung];
        setGespraech({ wer: de ? "Mimik" : "Mimic", truhe: deck ? tr.schluessel : undefined, zeilen: [
          `${t(tn.auf, sprache)} ${t(tn.darin, sprache)} ${de ? `Sie kämpft wie eine Gegnerin der Stufe ${stufeNr(mimikRang(tr.schluessel.split(":")[0])).name.de}.` : `It fights like a ${stufeNr(mimikRang(tr.schluessel.split(":")[0])).name.en}-level opponent.`}`,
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
      setMeldung(`${t(TARNUNGEN[tr.tarnung].name, sprache)} ${de ? "geöffnet" : "opened"}: 🪙 +${tr.taler}${fund ? ` · ${DINGE[fund]?.icon} ${t(DINGE[fund]?.name, sprache)}` : ""}`);
      return;
    }
    if (art === "v") {
      const st = stellenHier.find(x => x.nr === parseInt(rest, 10));   // auch »v:<nr>:wirbel«
      if (st) setStelle({ s: st });
      return;
    }
    if (art === "w") {
      const k = wesen.find(x => x.id === rest);
      // Ein Wesen, das gerade besiegt wurde (oder gesperrt ist), lässt sich nicht noch einmal ansprechen: keine doppelte Belohnung.
      // Welche Begegnung es ist, steht seit seinem Erscheinen fest: Ablehnen und neu ansprechen würfelt nicht neu.
      if (k && !gesperrt.has(k.id)) setBegegnung({ karte: k, art: begegnungBeimErscheinen(k, stand, welt.saat) });
    } else if (art === "p") {
      const n = leute.find(x => x.id === rest);
      if (!n) return;
      // Fallensteller Rufus verrät zuerst, wo es die besonderen Stoffe für den Reisebedarf gibt (zugang.ts), dann wird gehandelt
      if (n.id === "fallensteller" && n.laden) {
        const hinweise = rufusHinweise(stand, sprache);
        if (hinweise.length) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Für den Weg in die fernen Gebiete mache ich dir Ausrüstung. Gewöhnliches kaufst du überall, aber jedes Stück braucht etwas Besonderes:" : "I make gear for the road to the far regions. Ordinary stuff you can buy anywhere, but every piece needs something special:", ...hinweise], laden: n.laden }); return; }
      }
      if (n.laden && !n.satz) { setHandel({ name: n.name[sprache], laden: n.laden }); return; }
      // Wissen, das jemand weitergibt (zugang.ts): beim ersten Gespräch, danach redet die Person wie alle anderen
      const kunde = kundeVon(ortId, n.id);
      if (kunde && kundeErhalten(stand, kunde) !== stand) {
        setStand(s => kundeErhalten(s, kunde));
        setGespraech({ wer: n.name[sprache], zeilen: kunde.zeilen.map(z => t(z, sprache)) });
        setMeldung(`${dingName(kunde.ding, sprache)} ${de ? "eingesteckt" : "received"}`);
        spiele("fund");
        return;
      }
      const trainerId = trainerAuf(ortId, n.id);
      if (n.satz) { setGespraech({ wer: n.name[sprache], zeilen: [n.satz[sprache], ...(trainerId ? [t(TRAINER[trainerId].spruch, sprache)] : [])], laden: n.laden, trainer: trainerId }); return; }
      if (n.id === "lexi") { setGespraech(lexi(n.name[sprache])); return; }
      if (n.id === "pruefer") {
        const nr = meine.nr;
        const offen = pruefungOffen(stand, nr);
        if (nr >= 5) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Du bist Erzmeister. Höher kann ich dich nicht prüfen." : "You are an archmaster. I cannot test you any higher."] }); return; }
        if (!offen) {
          const fehlen = gebieteDerStufe(nr).filter(r => !(stand.hueter ?? []).includes(r)).map(r => t(REGIONEN[r]?.name, sprache));
          setGespraech({ wer: n.name[sprache], zeilen: [de ? `Ich bin Prüfer der Stufen. Bevor du zu mir kommst, musst du die Hüter deiner Stufe geschlagen haben: ${fehlen.join(", ")}.` : `I examine the levels. Before you come to me you must have beaten the keepers of your level: ${fehlen.join(", ")}.`] });
          return;
        }
        if (!aktuellesDeck(stand)) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Komm wieder, wenn du ein Deck hast." : "Come back when you have a deck."] }); return; }
        setGespraech({ wer: n.name[sprache], zeilen: [de ? `Du hast die Hüter der Stufe ${nr} geschlagen. Jetzt prüfe ich dich selbst: Ich spiele stärker als sie, mit mehr Dreisterne-Karten. Bestehst du, steigst du zum ${t(stufeNr(nr + 1).name, "de")} auf.` : `You have beaten the keepers of level ${nr}. Now I test you myself: I play stronger than they do, with more three-star cards. Pass, and you rise to ${t(stufeNr(nr + 1).name, "en")}.`], hueter: true, pruefung: nr });
        return;
      }
      if (n.id === "hueter") {
        const deck = aktuellesDeck(stand);
        if (stand.hueter?.includes(region)) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Du hast mich schon besiegt. Die Wege am Rand der Karte führen dich in die Nachbarregionen." : "You have beaten me already. The paths at the edge of the map lead to the neighbouring regions."] }); return; }
        if (!deck) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Komm wieder, wenn du ein Deck aus 12 Karten hast." : "Come back when you have a 12-card deck."] }); return; }
        // (der Hüter hat eine Stufe, die mit den Kapiteln wächst: HUETER_RANG)
        const kapitel = t(REGIONEN[region]?.name, sprache);
        const bisStufe = aufstieg(stand);
        setGespraech({ wer: n.name[sprache], zeilen: [de ? `Ich hüte das Kapitel »${kapitel}«. Schlag mich im Duell mit den stärksten Karten dieser Gegend, dann öffnen sich die Wege in die Nachbarregionen.` : `I keep the chapter “${kapitel}”. Beat the strongest cards of this land in a duel and the roads to the neighbouring regions open.`,
          // (wer ablehnt, verspricht keinen Aufstieg: das sagt dann der Rat unten)
          ...(bisStufe.naechste && abstandZu(meine.nr, HUETER_RANG[region] ?? 3) !== "zuhoch" ? [bisStufe.fehlt <= 2
            ? (de ? `🎖️ Besiegst du mich und alle anderen Hüter deiner Stufe, wartet der Stufenprüfer in der Hauptstadt: Besteht du seine Prüfung, steigst du zum ${t(bisStufe.naechste.name, "de")} auf.` : `🎖️ Beat me and the other keepers of your level, then the examiner in the capital waits: pass his test and you rise to ${t(bisStufe.naechste.name, "en")}.`)
            : (de ? `🎖️ Noch ${bisStufe.fehlt} Hüter und Prüfungen bis zur nächsten Stufe. Mehr Karten bekommst du, indem du Trainer in diesen Gebieten besiegst.` : `🎖️ ${bisStufe.fehlt} more keepers and tests to the next level. You get more cards by beating trainers in these regions.`)] : [])], hueter: true });
        return;
      }
      // Gerücht: Seltenere Wesen zeigen sich erst, wenn jemand von ihnen erzählt hat. Sonst ein Tipp zu einem, das gerade unterwegs ist.
      // Hinweise gibt es nicht ununterbrochen: Wer gerade einen gegeben hat, hat erst nach einer Weile wieder etwas zu erzählen
      const hinweisKey = `${ortId}:${n.id}`;
      const uebrig = (stand.hinweisZeit?.[hinweisKey] ?? 0) + HINWEIS_PAUSE_MS - Date.now();
      if (uebrig > 0) {
        const min = Math.max(1, Math.ceil(uebrig / 60000));
        setGespraech({ wer: n.name[sprache], zeilen: [de ? `Ich habe dir schon alles erzählt, was ich weiß. Komm in etwa ${min} Minute${min === 1 ? "" : "n"} wieder, dann habe ich vielleicht Neues gehört.` : `I have told you everything I know. Come back in about ${min} minute${min === 1 ? "" : "s"}; maybe I will have heard something new.`, ...(trainerId ? [t(TRAINER[trainerId].spruch, sprache)] : [])], trainer: trainerId });
        return;
      }
      // Gemeinsame Abklingzeit: Nach einem Gerücht hat für eine Weile niemand ein neues
      const gemeinsam = (stand.geruechtBis ?? 0) - Date.now();
      if (gemeinsam > 0) {
        const sek = Math.ceil(gemeinsam / 1000);
        setGespraech({ wer: n.name[sprache], zeilen: [de ? `Gerade erst hat sich dir jemand anvertraut. Gib den Leuten noch etwa ${sek} Sekunden, dann erzählen sie dir wieder Neues.` : `Somebody has only just confided in you. Give people about ${sek} more seconds, then they will have news again.`, ...(trainerId ? [t(TRAINER[trainerId].spruch, sprache)] : [])], trainer: trainerId });
        return;
      }
      const neu = (k: Karte) => !stand.karten[k.id] && spielbar(k, texte[k.id]);
      const verborgen = wesen.filter(k => brauchtGeruecht(k) && imFreien(k) && neu(k));
      const kandidaten = verborgen.length ? verborgen : sicht.map(w => w.karte).filter(neu);
      const rnd = zufallAus(`${n.id}:${Object.keys(stand.karten).length}`);
      const k = kandidaten[Math.floor(rnd() * kandidaten.length)];
      if (!k) { setGespraech({ wer: n.name[sprache], zeilen: [de ? "Ich habe gerade nichts Neues gehört." : "I haven't heard anything new.", ...(trainerId ? [t(TRAINER[trainerId].spruch, sprache)] : [])], trainer: trainerId }); return; }
      setStand(s => ({ ...mitStufe(s, k.id, "geruecht"), hinweisZeit: { ...s.hinweisZeit, [hinweisKey]: Date.now() }, geruechtBis: Date.now() + GERUECHT_PAUSE_MS }));
      melden.erkundet(`Gerücht gehört: ${t(k.name, "de")}`, "geruechte");
      erfolge.melde({ typ: "geruecht", id: k.id });
      const wo = fundort(welt, region, wesen, k, sprache, g => t(REGIONEN[region]?.gebiete[g], sprache));
      // Nennt das Gerücht ein Versteck, zeigt sich das Wesen erst, wenn man die Stelle untersucht; sonst steht es an seinem Platz
      const heim = plan.heim.get(k.id);
      const anStelle = heim?.ort === region && !!heim.art;
      // Duell-Wesen verraten im Gerücht ihren Schwerpunkt: So lässt sich das Deck schon vorher abstimmen
      setGespraech({ wer: n.name[sprache], zeilen: [t(texte[k.id]?.spur, sprache), `📍 ${de ? "Zuletzt gesehen" : "Last seen"}: ${wo}`,
        anStelle ? (de ? "🔍 Geh hin und untersuche die Stelle, dann zeigt es sich. Es bleibt dort, bis du seine Karte hast." : "🔍 Go there and examine the spot, then it will show itself. It stays until you have its card.")
          : (de ? "📌 Es bleibt dort, bis du seine Karte hast." : "📌 It stays there until you have its card."), ...(kannDuell(k) ? [`🎯 ${fokusText(wesenFokus(k), sprache)}`] : []), ...(trainerId ? [t(TRAINER[trainerId].spruch, sprache)] : [])], karte: k, trainer: trainerId });
    }
  };
  /** Wechselt die Karte: Innenraum, zurück nach draußen, Nachbarregion oder Teleportstein. */
  const geheNach = (ziel: string, an: Punkt) => {
    wechselDurchTuer.current = true;   // ein echter Wechsel durch eine Tür (nicht das Laden des Spielstands beim Start)
    setStand(s => ({ ...s, ort: ziel, region: KARTEN_DER_REGIONEN[regionVon(ziel)] ? regionVon(ziel) : s.region, platz: { ort: ziel, p: an } }));
    erfolge.melde({ typ: "gebiet_betreten", ort: ziel, region: regionVon(ziel) });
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
      // Höhere Gebiete brauchen Reisebedarf (zugang.ts): sagen, was fehlt und wo es das gibt
      const fehlt = zugangFehlt(stand, a.ziel);
      if (fehlt) {
        const zielName = t(REGIONEN[a.ziel]?.name, sprache);
        setGespraech({ wer: `${DINGE[fehlt.ding]?.icon ?? "🔒"} ${de ? "Weg nach" : "Way to"} ${zielName}`, zeilen: [t(fehlt.grund, sprache),
          `${de ? "Du brauchst" : "You need"}: ${dingName(fehlt.ding, sprache)}. ${t(fehlt.tipp, sprache)}`] });
        return;
      }
      geheNach(a.ziel, a.an);
      spiele("weg");
      melden.erkundet(`Gewandert: ${a.ziel === STADT ? "Hauptstadt" : t(REGIONEN[a.ziel]?.name, "de")}`);
      return;
    }
    const h = holz.find(x => `h:${x.schluessel}` === id);
    if (h) {
      if (!holzDa(stand, h.schluessel)) return;
      setStand(s => holzHolen(s, h.schluessel));
      spiele("fund");
      setMeldung(`${DINGE.holz?.icon ?? "🪵"} ${t(DINGE.holz?.name, sprache)} ${de ? "gesammelt: Hier wächst in ein paar Minuten neues nach." : "gathered: more will be here in a few minutes."}`);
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
          "Geh durch das Südtor ins Dorf, dort fängt die Suche an. Wesen verstecken sich draußen im Umland: an uralten Bäumen, Wurzelhöhlen, Quellen. Seltene zeigen sich erst, wenn dir jemand von ihnen erzählt hat oder wenn du ihre Verstecke untersuchst.",
          "Berühr in jeder Region den blauen Teleportstein. Dann kommst du von dort jederzeit zu mir zurück."]
        : [`Of the bestiary's ${z.gesamt} pages, ${z.getroffen} are back, and you have studied ${z.studiert}.`,
          "Leave through the south gate for the village, where the search begins. Creatures hide out in the wilds: at ancient trees, root caves, springs. Rare ones only show once someone has told you about them or when you examine their hiding places.",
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
  const begleiter = useMemo(() => gefaehrte && { radius: begleiterRadius(gefaehrte), bild: <span className="be-schweben flex items-end"><WesenBild karte={gefaehrte} groesse={40} /></span> }, [gefaehrte]);
  // Spürsinn: Manche Begleiter wittern das nächste Wesen und zeigen die Richtung
  const nase = gefaehrte ? spuersinn(gefaehrte) : 0;
  const spur = nase && pos ? wittert(pos, hier, nase) : null;
  const studierte = useMemo(() => Object.entries(stand.karten).filter(([, st]) => st === "studiert").map(([id]) => id), [stand.karten]);
  const z = inStadt ? zaehlen(stand) : zaehlen(stand, region);
  const fensterOhnePopup = !!begegnung || !!gespraech || !stand.intro || !!kampf || reise || !!handel || !!stelle || !!verliesOffen || !!ereignis;
  const fenster = fensterOhnePopup || popup === "tasche";   // bei offener Tasche steht die Welt still; die Karte lässt dich weitergehen
  /** Stärkeanzeige vor dem Duell: schon mit der Aufstellung, die das Spiel für ein faires Duell vorschlägt */
  // Trainer und Hüter: Wie weit sind sie über dir? Zwei Stufen und mehr: Sie lehnen ab und geben einen Hinweis; eine Stufe: Regeln ihrer Stufe
  const gegnerRangHier = gespraech?.pruefung ? Math.min(5, gespraech.pruefung + 1) : gespraech?.hueter ? HUETER_RANG[region] ?? 3 : gespraech?.trainer ? TRAINER[gespraech.trainer]?.rang ?? 0 : 0;
  const abstandHier = gegnerRangHier ? abstandZu(meine.nr, gegnerRangHier) : "gleich";
  const zuHoch = abstandHier === "zuhoch", eineHoeher = abstandHier === "eins";
  const hinweisHueter = naechsterHueter(stand, r => HUETER_RANG[r] ?? 3);
  /** Kraft des Gegners / deine bei einer Herausforderung jetzt (wie beim Start des Duells) */
  const verhaeltnisVon = (g: Gegner): number | undefined => {
    const gd = gegnerDeckVon(g);
    const mein = gd && aufstellung(stand, groesseGegen(g, gd), undefined, verbrauchtBei(g));
    if (!gd || !mein) return undefined;
    return kraftVergleich(gd, mein, { legende: g.legende, studiert: studierte, prozent: wahlBonus(stand).prozent, ...gegnerExtra(g, gd) }).verhaeltnis;
  };
  const staerkeVon = (g: Gegner) => {
    const gd = gegnerDeckVon(g);
    const eigen = gd && aufstellung(stand, groesseGegen(g, gd), undefined, verbrauchtBei(g));
    return gd && eigen ? <span className="block"><GegnerStaerke gegner={gd} eigen={eigen} sprache={sprache} stufe={g.stufe} rang={g.rang} fokus={g.fokus} legende={g.legende} studiert={studierte} prozent={wahlBonus(stand).prozent} {...gegnerExtra(g, gd)} /></span> : null;
  };
  fensterRef.current = fensterOhnePopup;

  return (
    <div className="max-w-[var(--seite-breite)] mx-auto p-4 flex flex-col gap-4">
      <style>{KARTEN_CSS + "html{scrollbar-gutter:stable}"}</style>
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
          {([["welt", de ? "🗺️ Welt" : "🗺️ World"], ["karte", de ? "🧭 Karte (M)" : "🧭 Map (M)"], ["buch", <span key="b" className="inline-flex items-center gap-1"><BuchIcon ganz groesse={18} /> {de ? "Sammlung & Deck (C)" : "Cards & deck (C)"}</span>], ["tausch", de ? "🔁 Tausch" : "🔁 Trade"], ["duelle", de ? "⚔️ Duelle" : "⚔️ Duels"], ["tasche", de ? "🎒 Tasche (I)" : "🎒 Bag (I)"]] as [Reiter | Popup, ReactNode][]).map(([r, l]) => {
            const istPopup = r === "karte" || r === "tasche";
            const an = istPopup ? popup === r : reiter === r && !popup;
            return <button key={r} type="button" onClick={() => (istPopup ? setPopup(p => (p === r ? null : (r as Popup))) : (setPopup(null), setReiter(r as Reiter)))} className={`px-3 py-1.5 rounded-lg text-sm ${an ? "bg-accent text-accent-fg" : ""}`}>{l}</button>;
          })}
        </div>
        <span className="text-sm">
          <b>{ortsName}</b>{ortsName !== regionsName && <span className="text-muted"> ({regionsName})</span>}: <span className="cursor-help" title={de ? "Karten sammeln: Sprich mit Wesen und gewinne ihre Begegnung oder ihr Duell. Auch Trainer, Mimiken und Truhen können Karten bringen." : "Collecting cards: talk to creatures and win their encounter or duel. Trainers, mimics and chests can give cards, too."}>{z.getroffen}/{z.gesamt} {de ? "Karten" : "cards"}</span> · <span className="cursor-help" title={de ? "Studierte Karten (⭐): Öffne eine gesammelte Karte im Sammelbuch und beantworte zwei Fragen zu ihrem Wiki-Text. Je mehr du studierst, desto mehr Sterne darf dein Deck haben." : "Studied cards (⭐): open a collected card in the collection and answer two questions about its wiki text. The more you study, the more stars your deck may hold."}>{z.studiert} ⭐</span>
        </span>
        {/* Uhr der Spielwelt und Bettrolle (draußen rasten: bis zum Morgen oder bis zur Nacht) */}
        <button type="button" onClick={() => setErfolgeAuf(true)} className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-sm tabular-nums" title={de ? "Erfolge" : "Achievements"}>🏆 {ERFOLGE.filter(e => hatErfolg(stand, e.id)).length}/{ERFOLGE.filter(e => !e.geheim || hatErfolg(stand, e.id)).length}</button>
        {(stand.geruechtBis ?? 0) > uhr && (
          <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-sm tabular-nums text-muted" title={de ? "Gerüchte: Nach jedem Gerücht erzählt niemand für kurze Zeit etwas Neues. Jede Person hat zusätzlich ihre eigene Pause." : "Rumours: after each rumour nobody tells you anything new for a short time. Each person also has their own pause."}>
            🗣️ {Math.ceil(((stand.geruechtBis ?? 0) - uhr) / 1000)} s</span>
        )}
        <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-sm tabular-nums" title={de ? "Uhrzeit der Spielwelt: alle 2 Sekunden vergehen 5 Spielminuten (ein Tag dauert knapp 10 Minuten). Nachtwesen zeigen sich nur nachts, Tagwesen nur am Tag." : "In-game time: every 2 seconds pass 5 in-game minutes (a day lasts almost 10 minutes). Night creatures only show at night, day creatures only by day."}>
          {{ morgen: "🌅", tag: "☀️", abend: "🌇", nacht: "🌙" }[tageszeit(tagPhase)]} {uhrzeit(tagPhase)}
        </span>
        {stand.tasche.includes("fackel") && (
          <button type="button" aria-pressed={fackelAn(stand)} onClick={() => setStand(s => ({ ...s, fackelAus: !s.fackelAus }))}
            className={`rounded-full border px-2 py-0.5 text-sm ${fackelAn(stand) ? "border-accent bg-accent/10 font-semibold" : "border-line text-muted"}`}
            title={de ? "Fackel an/aus: Nachts und in den Höhlen leuchtet sie rund um dich" : "Torch on/off: at night and in the caves it lights the area around you"}>🔥 {de ? "Fackel" : "Torch"}</button>
        )}
        {/* Einstellung: schwerer Modus (jederzeit ein- und ausschaltbar) */}
        <button type="button" aria-pressed={!!stand.schwer} onClick={() => setStand(s => ({ ...s, schwer: !s.schwer, erschoepft: undefined }))}
          className={`rounded-full border px-2 py-0.5 text-sm ${stand.schwer ? "border-bad bg-bad/10 font-semibold" : "border-line text-muted"}`}
          title={de ? "Schwerer Modus (an/aus): Gegner spielen mit +0,25 Sternen je Karte und studieren mehr Karten, Dreisterne-Karten, die du gespielt hast, sind im nächsten Duell erschöpft. Dafür gibt es 50 % mehr Taler für gewonnene Duelle." : "Hard mode (on/off): opponents play with +0.25 stars per card and study more cards; three-star cards you played are exhausted in the next duel. In return you earn 50 % more thalers from won duels."}>
          🔥 {de ? "Schwer" : "Hard"}{stand.schwer ? (de ? " an" : " on") : ""}</button>
        {reiter === "welt" && !karte.innen && stand.tasche.includes("bettrolle") && !(stand.lager && stand.lager.ort === ortId) && (
          <button type="button" className="btn-secondary px-2 py-1 text-sm" disabled={fenster}
            title={de ? "Bettrolle ausrollen und ein Lager mit Feuer aufschlagen; am Lager schläfst du bis zum Morgen (nachts) oder bis zur Nacht (tagsüber)" : "Unroll your bedroll and set up a camp with a fire; at the camp you sleep until morning (at night) or until night (by day)"}
            onClick={lagerAufbauen}>
            🏕️ {de ? "Lager aufschlagen" : "Make camp"}</button>
        )}
        {reiter === "welt" && drei && <AvatarWahl avatar={avatar} onWahl={a => setAvatar(alsMensch(a))} nurMenschen rechts />}
        {reiter === "welt" && !drei && <FigurWahl figur={figurId} sprache={sprache} onWahl={setFigurId} />}
        {reiter === "welt" && (
          <div className="inline-flex items-center gap-1 rounded-xl border border-line p-1 bg-surface text-sm ml-auto" role="group" aria-label={de ? "Darstellung" : "View"}>
            {([["3d", "3D"], ["iso", "Iso"], ["kachel", de ? "Kacheln" : "Tiles"]] as [Stil, string][]).map(([x, l]) => (
              <button key={x} type="button" onClick={() => setStil(x)} aria-pressed={stil === x} className={`px-2 py-0.5 rounded-lg ${stil === x ? "bg-accent text-accent-fg" : ""}`}
                title={x === "3d" ? (de ? "3D-Bühne im Bilderbuch-Stil" : "3D stage in storybook style") : x === "iso" ? (de ? "Isometrisch im Pixelstil wie Diablo: dieselbe 3D-Welt schräg von oben, mit Höhen und Treppen (Mausrad zoomt)" : "Isometric pixel style like Diablo: the same 3D world from above at an angle, with heights and stairs (wheel zooms)") : de ? "Ruhige Kachelkarte: weniger Bewegung, alles auf einen Blick" : "Calm tile map: less motion, everything at a glance"}>{l}</button>
            ))}
            <button type="button" onClick={() => setPixelLook(pixelLook === "neu" ? "klassisch" : "neu")} aria-pressed={pixelLook === "klassisch"} className="px-2 py-0.5 rounded-lg border-l border-line"
              title={de ? "Pixelbilder: »neu« mit Chibi-Figuren und eigenen Bauten in den neuen Gebieten, »klassisch« wie vorher" : "Pixel art: “new” with chibi figures and their own buildings in the new regions, “classic” as before"}>
              {pixelLook === "klassisch" ? (de ? "👾 klassisch" : "👾 classic") : de ? "👾 neu" : "👾 new"}
            </button>
            {stil === "3d" && (
              <button type="button" onClick={() => setKamera(kamera === "hinter" ? "schraeg" : "hinter")} aria-pressed={kamera === "hinter"} className="px-2 py-0.5 rounded-lg border-l border-line"
                title={de ? "Kamera (V): hinter der Figur wie im TaskCrawler (W/S laufen, A/D drehen, rechte Maustaste ziehen, Mausrad zoomt) oder von oben." : "Camera (V): behind the character like in TaskCrawler (W/S walk, A/D turn, right-drag, wheel zooms) or overhead."}>
                {kamera === "hinter" ? (de ? "🎥 Dritte Person" : "🎥 Third person") : de ? "🎥 Von oben" : "🎥 Overhead"}
              </button>
            )}
            <button type="button" onClick={() => setDetail(detail === 1 ? 0 : 1)} aria-pressed={detail === 1} className="px-2 py-0.5 rounded-lg border-l border-line"
              title={de ? "Details: »fein« mit Schatten und Fackelschein, »sparsam« für Schulrechner, Tablets und ältere Geräte (3D: keine Schatten; Kacheln: schlichtere Nacht und ruhige Fackel)" : "Detail: “fine” with shadows and torch glow, “light” for school PCs, tablets and older devices (3D: no shadows; tiles: simpler night and a steady torch)"}>
              {detail === 1 ? (de ? "✨ fein" : "✨ fine") : de ? "🍃 sparsam" : "🍃 light"}
            </button>
          </div>
        )}
        <button type="button" className="text-sm text-muted" title={de ? "Tasche öffnen (I)" : "Open bag (I)"} onClick={() => setPopup("tasche")}>
          🪙 {stand.taler ?? 0} · 🎒 {stand.tasche.length}
        </button>
        {gefaehrte && <span className="text-sm text-muted" title={(de ? `Begleiter: holt Gegenstände im Umkreis von ${begleiterRadius(gefaehrte)} Feldern` : `Companion: fetches items within ${begleiterRadius(gefaehrte)} cells`)
          + (nase ? (de ? ` und wittert Wesen im Umkreis von ${nase} Feldern` : ` and senses creatures within ${nase} cells`) : "")}>
          🐾 {t(gefaehrte.name, sprache)}{nase > 0 && reiter === "welt" && <b className={spur ? "text-fg" : ""}> · {spur ? `${de ? "wittert etwas" : "senses something"} ${PFEILE[spur.richtung]}${spur.nah ? (de ? " ganz nah" : " very close") : ""}` : de ? "wittert nichts" : "senses nothing"}</b>}
        </span>}
      </div>

      {partie && spielerDuell !== partie.id && (partie.status === "angefragt" || partie.ich_da) && (
        <DuellRuf partie={partie} geteilt={geteilt} sprache={sprache} belegt={!!kampf} groesse={aktuellesDeck(stand)?.length ?? null}
          onOeffnen={() => { setSpielerDuell(partie.id); setPopup(null); }} />
      )}
      {spielerDuell !== null && zugang ? (
        <SpielerDuell key={spielerDuell} zugang={zugang} id={spielerDuell} stand={stand} sprache={sprache}
          onSchliessen={() => { setDuellZu(spielerDuell); setSpielerDuell(null); }}
          onEnde={(ende, g) => {
            // zurück in die Welt: Dort steht die Meldung mit dem Ergebnis
            setDuellZu(spielerDuell); setSpielerDuell(null); setReiter("welt");
            setMeldung(ende === "sieg0" ? (de ? `🏆 Du hast ${g} im Duell besiegt!` : `🏆 You beat ${g} in the duel!`)
              : ende === "weg" ? (de ? `🏆 ${g} ist gegangen: Der Sieg gehört dir.` : `🏆 ${g} left: the win is yours.`)
              : ende === "sieg1" ? (de ? `⚔️ ${g} hat das Duell gewonnen.` : `⚔️ ${g} won the duel.`)
              : ende === "remis" ? (de ? `🤝 Unentschieden gegen ${g}.` : `🤝 A draw against ${g}.`)
              : de ? `🏳️ Du hast gegen ${g} aufgegeben.` : `🏳️ You gave up against ${g}.`);
          }} />
      ) : kampf && !kampf.deck ? (
        <Aufstellung key={kampf.gegner + (kampf.wesen?.id ?? "")} stand={stand} setStand={setStand} sprache={sprache} n={groesseGegen(kampf, kampf.gegnerDeck)}
          gegnerDeck={kampf.gegnerDeck} gegnerName={kampf.gegner} gegnerKarte={kampf.wesen} legende={kampf.legende} stufe={kampf.stufe} rang={kampf.rang} fokus={kampf.fokus}
          gesperrt={verbrauchtBei(kampf)} prozent={wahlBonus(stand).prozent} studiertGegner={kampf.gegnerStudiert} prozentGegner={kampf.gegnerProzent}
          onStart={deck => { setKampf(kp => (kp ? { ...kp, deck } : kp)); if (stand.schwer) setStand(s => ({ ...s, erschoepft: deck.filter(id => karteMit(id)?.sterne === 3) })); }} onZurueck={() => setKampf(null)} />
      ) : kampf ? (
        <DuellBrett key={kampf.gegner + (kampf.wesen?.id ?? "")} deck={kampf.deck ?? KEINE_KARTEN} gegnerDeck={kampf.gegnerDeck} meineStufe={meine.nr}
          nachteil={kampf.nachteil} gegnerRang={kampf.rang} hoeher={!!(kampf.trainer || kampf.hueter) && abstandZu(meine.nr, kampf.rang ?? 0) === "eins"} menschen={!!(kampf.trainer || kampf.hueter || kampf.arena)} keinAuto={ersterHueter(kampf)} fokus={kampf.fokus} gegnerName={kampf.gegner} gegnerKarte={kampf.wesen} legende={kampf.legende} stufe={kampf.stufe} sprache={sprache} bonus={duellBonus(stand)} wahlBonus={{ ...wahlBonus(stand), prozentGegner: kampf.gegnerProzent }} studiert={studierte} gegnerStudiert={kampf.gegnerStudiert}
          onEnde={ende => {
            const k = kampf.wesen;
            setStand(s => merkeDuell(s, ende));   // Siegesserie: davon hängt ab, wie stark die nächsten Gegner werden
            // Erfolge: erst nach der Auszahlung (alle Änderungen des Duellendes sind dann im Spielstand)
            window.setTimeout(() => {
              erfolge.melde({ typ: "duell", ergebnis: ende, gegner: kampf.hueter ? "hueter" : kampf.trainer ? "trainer" : kampf.arena ? "arena" : kampf.verlies ? "verlies" : kampf.truhe ? "mimik" : "wesen", rang: kampf.rang, verhaeltnis: kampf.staerke });
              if (ende === "sieg0" && kampf.hueter && !kampf.pruefung) erfolge.melde({ typ: "hueter_besiegt", region });
              if (ende === "sieg0" && kampf.trainer) erfolge.melde({ typ: "trainer_besiegt", key: kampf.trainer, zaehlt: zaehltFuersLimit(kampf.staerke) });
            }, 0);
            // Beute: Mimiken geben eine Karte aus ihrem Deck, Trainer (beim ersten Sieg) eine ihrer Region (trainerLohn)
            const beute = (): { id: string; doppelt: boolean } | null => {
              const id = beuteKarte(kampf.gegnerDeck, stand, zufallAus(`beute:${kampf.gegner}:${stand.siege ?? 0}`), [MIMIK]);
              return id ? { id, doppelt: stand.karten[id] === "getroffen" || stand.karten[id] === "studiert" } : null;
            };
            const trainerLohn = (key: string): { id: string; doppelt: boolean } | null => {
              const id = trainerBeute(key, stand, zufallAus(`beute:${key}:${stand.siege ?? 0}`), [MIMIK]);
              return id ? { id, doppelt: stand.karten[id] === "getroffen" || stand.karten[id] === "studiert" } : null;
            };
            const gebeBeute = (b: { id: string; doppelt: boolean } | null) => {
              if (!b) return;
              setStand(s => schenkKarte(s, b.id).stand);
              const bk = karteMit(b.id);
              if (bk) { if (!b.doppelt) setNeu(b.id); setFeier({ karte: bk, doppelt: b.doppelt }); }
            };
            const frischGewonnen = !!k && (stand.begegnet?.[k.id] ?? 0) > Date.now() - 5000;   // Doppelmeldung: nichts zweimal auszahlen
            if (ende === "sieg0" && !frischGewonnen) {
              const lohn0 = kampf.arena ? 0 : kampf.trainer ? (trainerBesiegt(stand.trainer, kampf.trainer) ? 3 : 15) * (kampf.rang ?? 1) : duellLohn(k?.sterne ?? 3, !!kampf.hueter);
              // gegen deutlich schwächere Gegner weniger Taler, im schweren Modus mehr
              const lohn = Math.round(lohn0 * lohnFaktor(kampf.staerke, stand.schwer, ersterHueter(kampf)));
              const zaehlt = zaehltFuersLimit(kampf.staerke);
              // Rangpunkte und Sterne: Trainer (einmal), erste Siege über epische und legendäre Wesen; Siege über starke Wesen bringen Sterne
              setStand(s => {
                let n: Stand = { ...s, taler: (s.taler ?? 0) + lohn, siege: (s.siege ?? 0) + 1 };
                if (kampf.trainer) {
                  // Der Trainer gilt als besiegt (Revanche, Karte nur einmal). Fürs Kartenlimit zählt der Sieg nur, wenn er nicht zu leicht war:
                  // war er es, steht der Trainer in `trainerLeicht` und zählt erst bei einem späteren richtigen Sieg.
                  const schonGezaehlt = trainerBesiegt(s.trainer, kampf.trainer) && !s.trainerLeicht?.includes(kampf.trainer);
                  if (!trainerBesiegt(s.trainer, kampf.trainer)) n = { ...n, trainer: [...trainerListe(s.trainer), kampf.trainer] };
                  if (!schonGezaehlt) n = { ...n, trainerLeicht: zaehlt ? (s.trainerLeicht ?? []).filter(x => x !== kampf.trainer) : [...new Set([...(s.trainerLeicht ?? []), kampf.trainer])] };
                }
                if (k && !kampf.truhe) {
                  if (k.sterne >= 2 || k.begegnung === "legendary_duel") n = { ...n, siegeStark: (s.siegeStark ?? 0) + 1 };
                  if ((k.sterne >= 3 || k.begegnung === "legendary_duel") && !s.grosse?.includes(k.id)) n = { ...n, grosse: [...(s.grosse ?? []), k.id] };
                }
                return n;
              });
              if (kampf.trainer) {
                const erst = !trainerBesiegt(stand.trainer, kampf.trainer);   // die Karte gibt es einmal, auch gegen einen zu schwachen Trainer
                const b = erst ? trainerLohn(kampf.trainer) : null;   // eine Karte seiner Region: 1 Stern von leichteren, 2 von stärkeren Trainern
                gebeBeute(b);
                const bn = b ? t(karteMit(b.id)?.name, sprache) : "";
                // Besonderer Stoff für den Reisebedarf (zugang.ts): Dieser Trainer gibt ihn bei jedem Sieg, solange man ihn braucht
                const stoff = stoffAusQuelle(stand, { trainer: kampf.trainer });
                if (stoff) setStand(s => stoffErhalten(s, { trainer: kampf.trainer! }).stand);
                const stoffText = stoff ? ` · ${dingName(stoff, sprache)}` : "";
                const zaehltNicht = trainerStufe(kampf.trainer) !== meine.nr;
                const zuLeicht = zaehltNicht ? (de ? ` · Trainer der Stufe ${trainerStufe(kampf.trainer)}: zählt nicht für dein Kartenlimit (nur Trainer deiner Stufe)` : ` · level ${trainerStufe(kampf.trainer)} trainer: does not count for your card limit (only your own level's trainers)`) : !zaehlt && !trainerBesiegt(stand.trainer, kampf.trainer) ? (de ? " · zu leicht: zählt noch nicht fürs Kartenlimit, fordere sie mit einem schwächeren Deck erneut heraus" : " · too easy: does not count for your card limit yet, challenge them again with a weaker deck") : "";
                setMeldung(de ? `🎓 ${kampf.gegner} besiegt! 🪙 +${lohn}${bn ? ` · 🃏 ${bn}${b!.doppelt ? " (doppelt)" : ""}` : ""}${stoffText}${zuLeicht}` : `🎓 Beat ${kampf.gegner}! 🪙 +${lohn}${bn ? ` · 🃏 ${bn}${b!.doppelt ? " (spare)" : ""}` : ""}${stoffText}${zuLeicht}`);
              }
            }
            // Arena: Wer gewinnt, nimmt Preis und Material mit; bei Remis gibt es den Eintritt zurück
            if (kampf.arena) {
              const ar = kampf.arena;
              if (ende === "sieg0") {
                const p = arenaPreis(ar.rang, stand.arenaSiege ?? 0);
                setStand(s => ({ ...s, taler: (s.taler ?? 0) + p.taler, tasche: [...s.tasche, p.material], arenaSiege: (s.arenaSiege ?? 0) + 1 }));
                melden.erkundet(`Arena gewonnen: ${t(ar.rang.name, "de")}`);
                setMeldung(de ? `🏟️ ${ar.meister} besiegt! 🪙 +${p.taler} · ${DINGE[p.material]?.icon} ${t(DINGE[p.material]?.name, "de")}` : `🏟️ Beat ${ar.meister}! 🪙 +${p.taler} · ${DINGE[p.material]?.icon} ${t(DINGE[p.material]?.name, "en")}`);
              } else if (ende === "remis") {
                setStand(s => ({ ...s, taler: (s.taler ?? 0) + ar.rang.eintritt }));
                setMeldung(de ? "🏟️ Unentschieden: Du bekommst den Eintritt zurück." : "🏟️ A draw: you get your entry fee back.");
              } else setMeldung(de ? `🏟️ ${ar.meister} war stärker. Der Eintritt ist weg, aber die Arena wartet.` : `🏟️ ${ar.meister} was stronger. The entry fee is gone, but the arena waits.`);
            }
            if (kampf.truhe) {
              // Mimik: Wer gewinnt, bekommt ihren Hort; wer verliert, lässt Taler da
              const tr = truhen.find(x => x.schluessel === kampf.truhe);
              if (ende === "sieg0") {
                // In einer Sitzung gehört der Hort dem, dessen Sieg der Server zuerst meldet bekommt; ohne Sitzung wie bisher
                const truhe = kampf.truhe!;
                void (async () => {
                  const r = await geteilt.mimikBesiegt(truhe);
                  const hort = r ? (r.schon ? 0 : r.hort + (tr?.taler ?? 10)) : (stand.mimikSchatz ?? 0) + (tr?.taler ?? 10);
                  setStand(s => mitStufe({ ...s, truhen: [...(s.truhen ?? []), truhe], taler: (s.taler ?? 0) + hort, mimikSchatz: 0 }, MIMIK, "getroffen"));
                  const mimikKarte = karteMit(MIMIK);
                  if (!stand.karten[MIMIK] && mimikKarte) { setNeu(MIMIK); setFeier({ karte: mimikKarte, doppelt: false }); }
                  // eine Karte aus dem Deck der Mimik gibt es dazu, außer jemand anders war schneller und hat den Hort schon
                  if (!r?.schon) gebeBeute(beute());
                  melden.erkundet("Mimik besiegt", "karten");
                  setMeldung(r?.schon ? (de ? "🏆 Besiegt! Aber jemand war schneller: Den Hort hat schon ein anderer." : "🏆 Beaten! But someone was faster: the hoard is gone.")
                    : de ? `🏆 Mimik besiegt! Ihr Hort gehört dir: 🪙 +${hort}` : `🏆 Mimic beaten! Its hoard is yours: 🪙 +${hort}`);
                })();
              } else if (ende !== "remis") {
                const weg = mimikNimmt(stand.taler ?? 0, kampf.rang ?? 1);
                setStand(s => ({ ...s, taler: (s.taler ?? 0) - weg, mimikSchatz: (s.mimikSchatz ?? 0) + weg }));
                if (weg) void geteilt.mimikBeute(kampf.truhe, weg);   // in der Sitzung füllt es den gemeinsamen Hort
                setMeldung(weg ? (de ? `😈 Die Mimik schnappt sich 🪙 ${weg} und hortet sie. Besiege sie, dann bekommst du alles zurück.` : `😈 The mimic grabs 🪙 ${weg} and hoards them. Beat it to get everything back.`)
                  : de ? "😈 Die Mimik findet bei dir nichts zu holen." : "😈 The mimic finds nothing to take from you.");
              }
            } else if (ende === "sieg0" && k && !frischGewonnen) {
              const doppelt = stand.karten[k.id] === "getroffen" || stand.karten[k.id] === "studiert";
              setStand(s => gewinnKarte(s, k.id).stand);
              standortRuht(k.id);
              geteilt.gefunden(k.id);
              if (!doppelt) setNeu(k.id);
              setFeier({ karte: k, doppelt });   // auch eine doppelte Karte wird gefeiert
              melden.erkundet(`Duell gewonnen: ${t(k.name, "de")}`, "karten");
              setMeldung(`🏆 ${t(k.name, sprache)}: ${de ? "Karte gewonnen!" : "card won!"} · 🪙 +${duellLohn(k.sterne)}`);
            } else if (ende === "sieg0" && kampf.pruefung) {
              // Stufenprüfung bestanden: Die Prüfung steht in der Liste der besiegten Hüter und hebt die Stufe (stufen.ts)
              const nr = kampf.pruefung;
              setStand(s => ({ ...s, hueter: [...new Set([...(s.hueter ?? []), pruefungKey(nr)])] }));
              melden.erkundet(`Stufenprüfung bestanden: ${nr}`, "hueter");
              setGespraech({ wer: kampf.gegner, zeilen: [de ? `Bestanden! Du steigst zum ${t(stufeNr(nr + 1).name, "de")} auf: Mehr Karten je Ort, eine größere Hand und neue Gebiete warten.` : `Passed! You rise to ${t(stufeNr(nr + 1).name, "en")}: more cards per place, a bigger hand and new regions await.`] });
            } else if (ende === "sieg0" && kampf.hueter && !kampf.trainer) {
              // Lohn beim ersten Sieg: eine Dreisterne-Karte der Region, die noch fehlt (aus dem Deck des Hüters, sonst eine andere der Region).
              // Dreisterne-Wesen zeigen sich nur hier und als Endgegner der Verliese, und jede gibt es nur einmal.
              if (!(stand.hueter ?? []).includes(region)) {
                const drei = (ids: string[]) => ids.filter(id => karteMit(id)?.sterne === 3 && zuHaben(stand, id)).sort();
                const ausDeck = drei(kampf.gegnerDeck), ausRegion = drei(wesen.map(w => w.id));
                const pool = ausDeck.length ? ausDeck : ausRegion;
                if (pool.length) gebeBeute({ id: pool[Math.floor(zufallAus(`hueterlohn:${welt.saat}:${region}`)() * pool.length)], doppelt: false });
              }
              setStand(s => ({ ...s, hueter: [...new Set([...(s.hueter ?? []), region])] }));
              melden.erkundet(`Hüter besiegt: ${t(REGIONEN[region]?.name, "de")}`, "hueter");
              const kapitel = t(REGIONEN[region]?.name, sprache);
              setGespraech({ wer: kampf.gegner, zeilen: [de ? `Gut gespielt! Das Kapitel »${kapitel}« ist geschafft. Die Wege am Kartenrand in die Nachbarregionen sind jetzt offen.` : `Well played! The chapter “${kapitel}” is done. The paths at the edge of the map to the neighbouring regions are now open.`] });
            }
            // Verlies: Nach dem Duell im Innersten endet der Gang, so oder so. Wer gewinnt, hat es geschafft (es ruht dann eine Weile).
            if (kampf.verlies) {
              const vk = kampf.verlies;
              if (ende === "sieg0") {
                // Schatz und Material wachsen mit der Einstufung: normal einfach, schwer anderthalb, episch doppelt, legendär dreifach
                const stufeNrV = SCHWEREN.indexOf(vk.schwere);
                const schatz = Math.round((vk.spass ? 5 : 10) * vk.raeume.length * [1, 1.5, 2, 3][stufeNrV]);
                // Seltenes Material: je Verlies und Besuch fest, tiefer in der Welt und in schwereren Verliesen besser; Spaß-Verliese geben nur Silbererz
                const stoffe = verliesMaterial(vk.key, stand.verliese?.[vk.key]?.mal ?? 0, vk.raeume.length, (REGION_TIEFE[vk.region] ?? 2) + Math.max(0, stufeNrV - 1), vk.legendaer || vk.schwere === "legendaer", vk.spass);
                // Besonderer Stoff für den Reisebedarf (zugang.ts), wenn die Verliese dieser Region einen haben und man ihn braucht
                const reise = stoffAusQuelle(stand, { verlies: vk.region });
                if (reise) stoffe.push(reise);
                setStand(s => ({ ...verlassen(s), verliese: besucht(s.verliese, vk.key), taler: (s.taler ?? 0) + schatz, tasche: [...s.tasche, ...stoffe] }));
                melden.erkundet(`Verlies geschafft: ${t(vk.name, "de")}`);
                setMeldung(de ? `🏆 Verlies geschafft! ${t(vk.boss.name, "de")}: Karte gewonnen · 🪙 +${schatz + duellLohn(vk.boss.sterne)} · ${stoffe.map(id => `${DINGE[id]?.icon} ${t(DINGE[id]?.name, "de")}`).join(", ")}` : `🏆 Dungeon cleared! ${t(vk.boss.name, "en")}: card won · 🪙 +${schatz + duellLohn(vk.boss.sterne)} · ${stoffe.map(id => `${DINGE[id]?.icon} ${t(DINGE[id]?.name, "en")}`).join(", ")}`);
              } else {
                setStand(verlassen);
                setMeldung(de ? "🕳️ Du wirst aus dem Verlies gedrängt. Beim nächsten Mal beginnst du wieder vorn." : "🕳️ You are driven out of the dungeon. Next time you start from the front again.");
              }
            }
            setKampf(null);
          }} />
      ) : reiter === "duelle" ? (
        <Duelle geteilt={geteilt} sprache={sprache} stufe={meine.nr} groesse={aktuellesDeck(stand)?.length ?? null} />
      ) : reiter === "tausch" ? (
        <Tausch stand={stand} sprache={sprache} geteilt={geteilt} onTausch={(gibt, erhaelt) => setStand(s => tauschen(s, gibt, erhaelt))} />
      ) : reiter === "welt" ? (
        <div className="relative">
          {/* Nacht: die Welt dunkelt ab; im Raum mit gelöschten Kerzen noch mehr */}
          {((dunkel > 0.02 && !!karte.innen) || istDunkel(stand, ortId)) && (
            <div aria-hidden className="pointer-events-none absolute inset-0 z-10 rounded-xl"
              style={{ opacity: istDunkel(stand, ortId) ? 1 : dunkel, background: istDunkel(stand, ortId) ? "radial-gradient(ellipse at center, rgba(8,10,28,.55) 0%, rgba(4,6,18,.86) 100%)" : "rgba(14,18,52,.42)", mixBlendMode: "multiply", transition: "opacity .6s" }} />
          )}
          {drei && webglDa()
            ? <Welt3D key={ortId + welt.saat + (stil === "iso" ? ":iso" : "")} ort={ortId} saat={welt.saat} nacht={dunkel} fackel={fackelAn(stand)} steinAn={inStadt || !!stand.steine?.includes(region)} wirbel={wirbel3d} lager={stand.lager && stand.lager.ort === ortId ? stand.lager.p : null} gehZu={gehZu} detail={detail} kamera={stil === "iso" ? "iso" : kamera} onKamera={k => { if (k !== "iso") setKamera(k); }} avatar={avatar} karte={karte} objekte={objekte} onAnsprechen={ansprechen} onAufheben={aufheben_} onSchieben={schieben} pausiert={fenster} start={pos ?? gemerkt} onPos={setPos} onSchleichen={setSchleicht} begleiter={begleiter}
                hinweis={{ laden: de ? "Die Welt wird aufgebaut …" : "Building the world …", fehler: de ? "Die 3D-Ansicht lässt sich hier nicht starten. Wähle oben »Kacheln«." : "The 3D view cannot start here. Choose “Tiles” above." }} />
            : <Welt figur={figurId} nacht={dunkel} fackel={fackelAn(stand)} traegt={getragenSichtbar(stand)} lager={stand.lager && stand.lager.ort === ortId ? stand.lager.p : null} gehZu={gehZu} key={ortId + welt.saat} ort={ortId} saat={welt.saat} detail={detail} karte={kachelKarte} objekte={objekte} onAnsprechen={ansprechen} onAufheben={aufheben_} onSchieben={schieben} pausiert={fenster} start={pos ?? gemerkt} onPos={setPos} onSchleichen={setSchleicht} begleiter={begleiter} />}
          {meldung && <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-surface px-3 py-1 text-sm font-semibold shadow" role="status">{meldung}</div>}
        </div>
      ) : (
        <>
        <Sammelbuch modus={buchAnsicht} setDeck={deck => setStand(s => ({ ...s, deck }))} setFavoriten={favoriten => setStand(s => ({ ...s, favoriten }))} setVorlagen={vorlagen => setStand(s => ({ ...s, vorlagen }))} vorn={<BuchSchalter ansicht={buchAnsicht} onWahl={setBuchAnsicht} de={de} kompakt />} studiere={studiere} onStudiereBegonnen={() => setStudiere(null)} stand={stand} sprache={sprache} neu={neu} onBegleiter={id => setStand(s => begleiterWaehlen(s, id))}
          onStudiert={id => { setStand(s => mitStufe(s, id, "studiert")); erfolge.melde({ typ: "studiert", id }); melden.geloest("studiert", true, `Studiert: ${t(KARTEN.find(k => k.id === id)?.name, "de")}`); }} />
        </>
      )}

      {aufgestiegen && (() => {
        const st = stufeNr(aufgestiegen);
        return (
          <Fenster titel={t(st.name, sprache)} onSchliessen={() => setAufgestiegen(null)}>
            <h2 className="text-xl font-bold text-center">🎖️ {de ? "Neue Stufe" : "New level"}: {t(st.name, sprache)}!</h2>
            <p className="text-sm text-center">{de ? `Du hast den Hüter des dritten Gebiets dieser Stufe besiegt. Ab jetzt darfst du ${st.proOrt} Karten an einen Ort legen und hältst ${st.hand} Karten auf der Hand. Dein Kartenlimit beginnt bei ${st.karten} und wächst mit jedem besiegten Trainer und Hüter um eins, bis ${st.kartenMax}.`
              : `You have beaten the keeper of this level's third region. From now on you may play ${st.proOrt} cards at a place and hold ${st.hand} cards in hand. Your card limit starts at ${st.karten} and grows by one with every trainer and keeper you beat, up to ${st.kartenMax}.`}</p>
            <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={() => setAufgestiegen(null)}>{de ? "Los geht's" : "Let's go"}</button></div>
          </Fenster>
        );
      })()}

      {/* neuer Erfolg: kurzer Hinweis unten rechts (erst sichtbar, wenn Erfolge angelegt sind) */}
      {erfolge.anzeige && (
        <button type="button" onClick={erfolge.schliesse} className="fixed bottom-4 right-4 z-[80] flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left shadow-xl" role="status">
          <span className="text-3xl" aria-hidden>{erfolge.anzeige.icon}</span>
          <span><b className="block">🏆 {t(erfolge.anzeige.name, sprache)}</b><span className="text-sm text-muted">{t(erfolge.anzeige.text, sprache)}</span></span>
        </button>
      )}
      {ereignis && (
        <Fenster titel={ereignis.titel} onSchliessen={ereignisZu}>
          <h2 className="text-lg font-bold">{ereignis.titel}</h2>
          {ereignis.zeilen.map((z, i) => <p key={i} className="text-sm">{z}</p>)}
          <div className="flex flex-wrap justify-end gap-2">
            {ereignis.aktionen.map((a, i) => <button key={i} type="button" className={a.haupt ? "btn-primary" : "btn-secondary"} autoFocus={i === 0} onClick={a.tu}>{a.label}</button>)}
          </div>
        </Fenster>
      )}
      {erfolgeAuf && (
        <Fenster titel={de ? "Erfolge" : "Achievements"} breit onSchliessen={() => setErfolgeAuf(false)}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">🏆 {de ? "Erfolge" : "Achievements"}</h2>
            <button type="button" className="btn-secondary" autoFocus onClick={() => setErfolgeAuf(false)}>{de ? "Schließen" : "Close"}</button>
          </div>
          <ErfolgeFenster stand={stand} sprache={sprache} />
        </Fenster>
      )}
      {popup === "tasche" && !fensterOhnePopup && (
        <Fenster titel={de ? "Tasche" : "Bag"} breit onSchliessen={() => setPopup(null)}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">🎒 {de ? "Tasche" : "Bag"}</h2>
            <button type="button" className="btn-secondary" autoFocus onClick={() => setPopup(null)}>{de ? "Schließen (I, B, Esc)" : "Close (I, B, Esc)"}</button>
          </div>
          <Tasche stand={stand} sprache={sprache} setStand={setStand} />
          <Speicher stand={stand} sprache={sprache} setStand={s => setStand(s)} />
        </Fenster>
      )}
      {popup === "karte" && !fensterOhnePopup && (
        <Fenster titel={de ? "Karte" : "Map"} breit frei onSchliessen={() => setPopup(null)}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">🧭 {de ? "Karte" : "Map"}</h2>
            <button type="button" className="btn-secondary" onClick={() => setPopup(null)}>{de ? "Schließen (M, Esc)" : "Close (M, Esc)"}</button>
          </div>
          <WeltKarte welt={welt} stand={stand} sprache={sprache} ort={ortId} pos={pos} onGehe={(o, p) => {
            // Nur auf der Karte, auf der man gerade steht (draußen); in einem Haus erst hinausgehen
            if (o !== ortId) { setMeldung(o === region ? (de ? "Geh erst aus dem Haus, dann führt dich die Karte." : "Leave the building first, then the map can guide you.") : (de ? "Dorthin musst du erst reisen: Die Karte führt nur in der Gegend, in der du stehst." : "You have to travel there first: the map only guides you within the area you are in.")); return; }
            setPopup(null);
            setGehZu(g => ({ p, nr: (g?.nr ?? 0) + 1 }));
          }} />
        </Fenster>
      )}
      {feier && <KartenFeier karte={feier.karte} doppelt={feier.doppelt} sprache={sprache} hintergrund={texte[feier.karte.id]?.hintergrund} onFertig={() => setFeier(null)}
        onStudieren={stand.karten[feier.karte.id] === "getroffen"
          ? () => { const id = feier.karte.id; setFeier(null); setBuchAnsicht("sammlung"); setReiter("buch"); setStudiere(id); }
          : undefined} />}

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
          <SteinReise ziele={steinZiele(stand, region)} sprache={sprache} fang={fangJeRegion(stand)} onReise={ort => {
            geheNach(ort, ankunftAmStein(welt.orte[ort]));
            spiele("stein");
            setReise(false);
            melden.erkundet(`Teleportiert: ${ort === STADT ? "Hauptstadt" : t(REGIONEN[ort]?.name, "de")}`);
          }} />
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
          {zuHoch && (
            <div className="rounded-xl border border-line bg-surface-hover p-2 text-sm" role="status">
              <p>{de ? `🙅 Gegen jemanden wie dich trete ich nicht an: Du bist noch ${stufeNr(meine.nr).name.de}, ich bin ${stufeNr(gegnerRangHier).name.de}. Komm wieder, wenn du weiter bist.`
                : `🙅 I won't duel someone like you: you are still ${stufeNr(meine.nr).name.en}, I am ${stufeNr(gegnerRangHier).name.en}. Come back when you have progressed.`}</p>
              {hinweisHueter && <p className="mt-1 text-muted">💡 {de ? `Ein Rat: Such zuerst ${hinweisHueter.name.de} (${t(hinweisHueter.gebiet, "de")}) und besiege ${hinweisHueter.weiblich ? "sie" : "ihn"}.` : `A tip: first look for ${hinweisHueter.name.en} (${t(hinweisHueter.gebiet, "en")}) and beat ${hinweisHueter.weiblich ? "her" : "him"}.`}</p>}
            </div>
          )}
          {(gespraech.trainer || (gespraech.hueter && hueterMass(gegnerRangHier, meine.nr).stufe > 1)) && !zuHoch && zuschlag(stand) > 0 && <p className="text-xs text-muted">👁️ {de ? "Er hat dich beobachtet: Sein Deck ist diesmal stärker, weil du zuletzt fast jedes Duell gewonnen hast." : "They have been watching you: their deck is stronger this time because you won almost every recent duel."}</p>}
          {eineHoeher && <p className="text-xs text-muted">⚠️ {de ? `Gegen mich kämpfst du nach den Regeln der Stufe ${stufeNr(gegnerRangHier).name.de}: ${stufeNr(gegnerRangHier).proOrt} Karten je Ort, und ich darf mindestens einen Ort bestimmen.` : `Against me you fight by the rules of level ${stufeNr(gegnerRangHier).name.en}: ${stufeNr(gegnerRangHier).proOrt} cards per place, and I get to pick at least one place.`}</p>}
          {!zuHoch && gespraech.hueter && staerkeVon(gespraech.pruefung ? pruefungGegner(gespraech.wer, gespraech.pruefung) : hueterGegner(gespraech.wer))}
          {!zuHoch && gespraech.trainer && staerkeVon(trainerGegner(gespraech.wer, gespraech.trainer))}
          {gespraech.trainer && (trainerBesiegt(stand.trainer, gespraech.trainer)
            ? <p className="text-xs text-muted">✓ {stand.trainerLeicht?.includes(gespraech.trainer) && trainerStufe(gespraech.trainer) === meine.nr ? (de ? "Revanche: Schon besiegt, aber damals zu leicht, deshalb zählt der Sieg noch nicht fürs Kartenlimit. Ein richtiger Sieg zählt." : "Rematch: beaten before, but too easy then, so it does not count for your card limit yet. A proper win counts.") : (de ? "Revanche: Schon besiegt. Eine Revanche bringt Taler, aber keine weitere Karte fürs Limit." : "Rematch: already beaten. A rematch pays thalers but no further card for your limit.")}</p>
            : trainerStufe(gespraech.trainer) !== meine.nr
              ? <p className="text-xs text-muted">ℹ️ {de ? `Dieser Trainer gehört zu Stufe ${trainerStufe(gespraech.trainer)}. Ein Sieg gibt Taler und einmal eine Karte, zählt aber nicht fürs Kartenlimit: Es zählen nur Trainer deiner eigenen Stufe (${stufeNr(meine.nr).name.de}).` : `This trainer belongs to level ${trainerStufe(gespraech.trainer)}. A win gives thalers and a card once, but does not count for your card limit: only trainers of your own level (${stufeNr(meine.nr).name.en}) count.`}</p>
            : !zaehltFuersLimit(verhaeltnisVon(trainerGegner(gespraech.wer, gespraech.trainer)))
              ? <p className="text-xs text-bad">⚠️ {de ? `Zu leicht für dein Deck: Ein Sieg gibt ${stand.trainerLeicht?.includes(gespraech.trainer) ? "nur wenig Taler" : "die Karte und wenig Taler"}, zählt aber nicht fürs Kartenlimit. Spiel mit einem schwächeren Deck oder warte, bis sie stärker ist.` : `Too easy for your deck: a win gives ${stand.trainerLeicht?.includes(gespraech.trainer) ? "few thalers" : "the card and few thalers"} but does not count for your card limit. Play a weaker deck or wait until they are stronger.`}</p>
              : <p className="text-xs text-muted">🃏 {de ? "Ein Sieg hebt dein Kartenlimit an bestimmten Schwellen um eins." : "A win raises your card limit by one at certain thresholds."}</p>)}
          {gespraech.karte && <p className="text-xs text-muted">📖 {de ? "Neues Gerücht im Sammelbuch" : "New rumour in your collection"}</p>}
          <div className="flex justify-end gap-2">
            {gespraech.hueter && !zuHoch && (
              <button className="btn-primary" onClick={() => {
                fordere(gespraech.pruefung ? pruefungGegner(gespraech.wer, gespraech.pruefung) : hueterGegner(gespraech.wer));
                setGespraech(null);
              }}>⚔️ {de ? "Duell annehmen" : "Accept the duel"}</button>
            )}
            {gespraech.trainer && !zuHoch && aktuellesDeck(stand) && (
              <button className="btn-primary" onClick={() => {
                fordere(trainerGegner(gespraech.wer, gespraech.trainer!));
                setGespraech(null);
              }}>⚔️ {de ? "Zum Duell herausfordern" : "Challenge to a duel"}</button>
            )}
            {gespraech.truhe && (
              <button className="btn-primary" autoFocus onClick={() => {
                const rang = mimikRang(gespraech.truhe!.split(":")[0]);   // so stark wie die Gegend: Rang und KI nach der Stufe des Gebiets
                fordere({ gegner: gespraech.wer, stufe: kiFuerRang(rang), rang, wesen: karteMit(MIMIK), truhe: gespraech.truhe });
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

      {stelle && (() => {
        const st = stelle.s, key = `${region}:${st.nr}`;
        const kannSpielen = (k: Karte) => spielbar(k, texte[k.id]);
        const zeige = (k: Karte) => setStand(s => ({ ...mitStufe(s, k.id, "geruecht"), erschienen: { ...s.erschienen, [k.id]: st.nr } }));
        const minuten = (bis: number) => Math.max(1, Math.ceil((bis - Date.now()) / 60000));
        const untersuchen = () => {
          const f = durchsuche(welt, region, wesen, stand, st.nr, kannSpielen, gesperrt);
          if (f.art === "ruht") { setStelle({ s: st, text: de ? `Hier hast du gerade erst alles abgesucht. Komm in etwa ${minuten(f.bis)} Min. wieder.` : `You have only just searched here. Come back in about ${minuten(f.bis)} min.` }); return; }
          if (f.art === "nichts") {
            setStand(s => ({ ...s, gesucht: besucht(s.gesucht, key) }));
            setStelle({ s: st, text: de ? "Du suchst alles ab: nur alte Spuren. Vielleicht zeigt sich später etwas." : "You search everywhere: only old tracks. Maybe something shows up later." });
            return;
          }
          if (f.neu) setStand(s => ({ ...s, gesucht: besucht(s.gesucht, key) }));
          zeige(f.karte);
          spiele("fund");
          melden.erkundet(`${f.neu ? "Aufgestöbert" : "Gerücht bestätigt"}: ${t(f.karte.name, "de")}`, "geruechte");
          setStelle({ s: st, wesen: f.karte, text: f.neu ? (de ? "Es raschelt … Etwas hatte sich hier versteckt und zeigt sich jetzt!" : "A rustle … Something was hiding here and now shows itself!") : (de ? "Das Gerücht stimmt: Hier zeigt es sich!" : "The rumour was true: here it is!") });
        };
        const ritual = (tat: "feuer" | "stein" | "klopfen") => {
          const r = rufe(welt, region, wesen, stand, st.nr, tat, kannSpielen, gesperrt);
          if (r.art === "ruht") { setStelle({ s: st, text: de ? `Hier wirkt gerade nichts mehr. Versuch es in etwa ${minuten(r.bis)} Min. noch einmal.` : `Nothing works here right now. Try again in about ${minuten(r.bis)} min.` }); return; }
          const warDa = Object.values(stand.erschienen ?? {}).includes(st.nr);
          if (!warDa) setStand(s => ({ ...(tat === "feuer" ? abgeben(s, FEUER_GABE) : s), ritual: besucht(s.ritual, key) }));
          if (r.art === "still") { setStelle({ s: st, text: de ? "Du wartest eine Weile. Nichts rührt sich. Vielleicht ein andermal." : "You wait a while. Nothing stirs. Maybe another time." }); return; }
          zeige(r.karte);
          spiele("karte");
          melden.erkundet(`Herbeigerufen: ${t(r.karte.name, "de")}`, "geruechte");
          setStelle({ s: st, wesen: r.karte, text: de ? "Die Luft flimmert. Etwas Großes hat dich bemerkt und tritt hervor!" : "The air shimmers. Something great has noticed you and steps out!" });
        };
        const hatHolz = stand.tasche.includes(FEUER_GABE);
        const v = st.tat === "verlies" ? verliesFuer(welt.saat, region, st.nr, st.art, wesen.filter(k => kannSpielen(k) && zuHaben(stand, k.id)), stand.verliese?.[key]?.mal ?? 0, gangIn(stand, key)?.stufe ?? meine.nr) : null;
        const name = BIOTOP[st.art].name[sprache];
        return (
          <Fenster titel={name} onSchliessen={() => setStelle(null)}>
            <h2 className="font-bold">{(st.tat && STELLEN_ICON[st.tat]) || "🔍"} {name}</h2>
            {!stelle.text && <p className="text-sm">{st.tat === "verlies" && v ? (de ? "Ein dunkler Gang führt hinab. Von unten weht kalte Luft." : "A dark passage leads down. Cold air rises from below.")
              : st.tat === "feuer" ? (de ? "Ein alter Platz. In der Mitte liegt Asche: Hier hat schon einmal jemand ein Feuer aufgeschichtet, um etwas Großes zu rufen." : "An old place. Ash lies in the middle: someone once piled a fire here to call something great.")
              : st.tat === "stein" ? (de ? "Das Wasser ist still und tief. Man sagt: Wer einen Stein hineinwirft, weckt, was darunter schläft." : "The water is still and deep. They say: throw in a stone and you wake what sleeps beneath.")
              : st.tat === "klopfen" ? (de ? "Der Stamm ist breiter als ein Haus. Man sagt: Wer dreimal anklopft, dem öffnet manchmal jemand." : "The trunk is wider than a house. They say: knock three times and sometimes someone answers.")
              : (de ? "Ein gutes Versteck. Scheue Wesen zeigen sich nur, wenn man gründlich sucht." : "A good hiding place. Shy creatures only show if you search thoroughly.")}</p>}
            {stelle.text && <p className="text-sm font-semibold" role="status">{stelle.text}</p>}
            {stelle.wesen && (
              <div className="flex items-center gap-3 rounded-xl border border-line p-2">
                <WesenBild karte={stelle.wesen} groesse={64} />
                <div className="text-sm"><b>{t(stelle.wesen.name, sprache)}</b> <span style={{ color: "#f59e0b" }}>{"★".repeat(stelle.wesen.sterne)}</span>
                  <div className="text-muted">{de ? "Es bleibt hier, bis du seine Karte hast." : "It stays here until you have its card."}</div></div>
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button className="btn-secondary mr-auto" onClick={() => setStelle(null)}>{de ? "Weitergehen" : "Move on"}</button>
              {stelle.wesen ? (
                <button className="btn-primary" autoFocus onClick={() => { const k = stelle.wesen!; setStelle(null); setBegegnung({ karte: k, art: begegnungBeimErscheinen(k, stand, welt.saat) }); }}>💬 {de ? "Ansprechen" : "Approach"}</button>
              ) : (<>
                {st.tat === "feuer" && <button className="btn-secondary" disabled={!hatHolz} title={hatHolz ? undefined : de ? "Dafür brauchst du Feuerholz (bei Händlern oder am Wegrand)." : "You need firewood for that (from traders or by the wayside)."} onClick={() => ritual("feuer")}>🔥 {de ? "Feuer aufschichten (1 Feuerholz)" : "Pile a bonfire (1 firewood)"}</button>}
                {st.tat === "stein" && <button className="btn-secondary" onClick={() => ritual("stein")}>🪨 {de ? "Einen Stein hineinwerfen" : "Throw in a stone"}</button>}
                {st.tat === "klopfen" && <button className="btn-secondary" onClick={() => ritual("klopfen")}>✊ {de ? "Dreimal anklopfen" : "Knock three times"}</button>}
                {v && <button className="btn-secondary" onClick={() => { setStelle(null); setVerliesOffen(v); }}>🕳️ {de ? "Hinabsteigen" : "Go down"}</button>}
                <button className="btn-primary" autoFocus onClick={untersuchen}>🔍 {de ? "Untersuchen" : "Examine"}</button>
              </>)}
            </div>
          </Fenster>
        );
      })()}

      {verliesOffen && !kampf && (
        <VerliesFenster v={verliesOffen} stand={stand} setStand={setStand} sprache={sprache} avatar={avatar} ruhtBis={stand.verliese?.[verliesOffen.key] ? stand.verliese[verliesOffen.key].zeit + VERLIES_PAUSE_MS : undefined}
          onInnerstes={() => { fordere(verliesGegner(verliesOffen)); setVerliesOffen(null); }} onSchliessen={() => setVerliesOffen(null)} />
      )}

      {handel && handel.laden === "schmiede" && <Schmiede name={handel.name} stand={stand} sprache={sprache} setStand={setStand} onSchliessen={() => setHandel(null)} />}
      {handel && handel.laden === "arena" && <Arena name={handel.name} stand={stand} sprache={sprache} onKampf={arenaKampf} onSchliessen={() => setHandel(null)} />}
      {handel && handel.laden === "koeder" && <Schmiede name={handel.name} stand={stand} sprache={sprache} setStand={setStand} onSchliessen={() => setHandel(null)} rezepte={KOEDER_REZEPTE} symbol="🪤" tat={{ de: "Herstellen", en: "Make" }}
        kopf={{ de: "Ich lege Fallen und mache Köder. Bring mir Fundstücke und Gaben, und ich mache daraus etwas, das nachts Besuch anlockt. Sukkubus und Inkubus kommen nur im Dunkeln.", en: "I set traps and make lures. Bring me finds and gifts and I will make something that draws visitors at night. Succubi and incubi only come in the dark." }}
        fuss={{ de: "Lockplätze erkennst du an 🌙 und 🪤 in der Hauptstadt. Nacht wird es, wenn du in einem Bett schläfst (Wirtshaus oder Wohnhaus).", en: "You recognise lure spots by 🌙 and 🪤 in the capital. Night falls when you sleep in a bed (inn or house)." }} />}
      {handel && handel.laden !== "schmiede" && handel.laden !== "koeder" && handel.laden !== "arena" && <Haendler name={handel.name} laden={handel.laden} stand={stand} sprache={sprache} setStand={setStand} onSchliessen={() => setHandel(null)} />}

      {begegnung && texte[begegnung.karte.id] && (
        <Begegnung karte={begegnung.karte} text={texte[begegnung.karte.id]} art={begegnung.art} tasche={stand.tasche} sprache={sprache}
          stufe={stand.karten[begegnung.karte.id]} kopien={stand.kopien?.[begegnung.karte.id]}
          onSchliessen={() => { setBegegnung(null); setNachteilFuer(null); }}
          staerke={begegnung.art === "duel" || begegnung.art === "legendary_duel" ? staerkeVon(wesenGegner(begegnung.karte, begegnung.art)) ?? undefined : undefined}
          onDuell={aktuellesDeck(stand) ? () => { fordere({ ...wesenGegner(begegnung.karte, begegnung.art), nachteil: nachteilFuer === begegnung.karte.id }); setNachteilFuer(null); setBegegnung(null); } : null}
          onGewonnen={abgegeben => {
            const k = begegnung.karte;
            if ((stand.begegnet?.[k.id] ?? 0) > Date.now() - 5000) return;   // schon gewertet
            const doppelt = stand.karten[k.id] === "getroffen" || stand.karten[k.id] === "studiert";
            setStand(s => gewinnKarte(abgegeben ? abgeben(s, abgegeben) : s, k.id).stand);
            standortRuht(k.id);
            geteilt.gefunden(k.id);
            spiele("karte");
            if (!doppelt) setNeu(k.id);
            setFeier({ karte: k, doppelt });
            melden.erkundet(`Karte gewonnen: ${t(k.name, "de")}`, "karten");
          }} />
      )}
    </div>
  );
}
