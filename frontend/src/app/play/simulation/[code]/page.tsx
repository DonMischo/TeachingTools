"use client";
/**
 * Beitritt zu einem zustandslosen Werkzeug (Abakus, Gleichungswaage).
 *
 * Der QR der Lehrkraft zeigt hierher. Wer angemeldet ist, kommt direkt hinein;
 * wer nicht angemeldet ist, meldet sich hier mit seinem Zugang an oder braucht
 * das Gast-Opt-in der Sitzung — dann gilt das übliche 60-Minuten-Fenster. Die Werkzeuge selbst rechnen im Browser und
 * rufen nichts ab; der Gast-Token ist der Nachweis, dass die Lehrkraft
 * Gäste hereingelassen hat.
 */
import { useAnwesenheit } from "@/hooks/useAnwesenheit";
import Bestiarium from "@/components/bestiarium/Bestiarium";
import Hacking from "@/components/hacking/Hacking";
import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { api, type ToolSessionOut } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { SimZugangGeben } from "@/contexts/SimSitzungContext";
import { useBegleiterFeature } from "@/contexts/BegleiterinContext";
import { useGuestSession } from "@/hooks/useGuestSession";
import { GuestExpired } from "@/components/GuestExpired";
import { PlayerIdentityForm } from "@/components/PlayerIdentityForm";
import Gleichungswaage from "@/components/waage/Gleichungswaage";
import Abakus from "@/components/simulationen/Abakus";
import DigitaleBilder from "@/components/bilder/DigitaleBilder";
import Vierecke from "@/components/simulationen/Vierecke";
import Geometrie from "@/components/grundbegriffe/Geometrie";
import FunktionenWerkzeug from "@/components/simulationen/FunktionenWerkzeug";
import Rechenregeln from "@/components/simulationen/Rechenregeln";
import Groessen from "@/components/groessen/Groessen";
import Rechenzeichen from "@/components/rechenzeichen/Rechenzeichen";
import Prozent from "@/components/prozent/Prozent";
import Trigonometrie from "@/components/trigonometrie/Trigonometrie";
import Quadratisch from "@/components/quadratisch/Quadratisch";
import Stochastik from "@/components/stochastik/Stochastik";
import Stroemung from "@/components/stroemung/Stroemung";
import Dreiecke from "@/components/dreiecke/Dreiecke";
import Kreis from "@/components/kreis/Kreis";
import Koerper from "@/components/koerper/Koerper";
import Stellenwert from "@/components/stellenwert/Stellenwert";
import Schriftlich from "@/components/schriftlich/Schriftlich";
import Aehnlichkeit from "@/components/aehnlichkeit/Aehnlichkeit";
import Strahlensaetze from "@/components/strahlensaetze/Strahlensaetze";
import Lgs from "@/components/lgs/Lgs";
import Brueche from "@/components/brueche/Brueche";
import Zahlenbereiche from "@/components/zahlenbereiche/Zahlenbereiche";
import Markieren from "@/components/markieren/Markieren";
import PcWerkstatt from "@/components/pcbau/PcWerkstatt";
import Medien from "@/components/medien/Medien";
import { sitzungAllesFrei } from "@/components/medien/SitzungOptionen";
import Klikk from "@/components/klikk/Klikk";
import ElemonSpiel from "@/components/elemon/ElemonSpiel";
import Uebung from "@/components/simulationen/Uebung";
import KiWerkstatt from "@/components/ki/KiWerkstatt";
import Sonnensystem from "@/components/sonnensystem/Sonnensystem";
import { PlayAlongSpieler } from "@/components/playalong/Spieler";
import { KnallduellSpieler } from "@/components/knallduell/Spieler";
import { ZettelSpieler } from "@/components/zettelbombe/Spieler";
import Trainer from "@/components/vokabeln/Trainer";
import Verkehr from "@/components/verkehr/Verkehr";
import RockYourLife from "@/components/leben/RockYourLife";
import Leviathan from "@/components/leviathan/Leviathan";
import Kueste from "@/components/kueste/Kueste";
import ErdAufbau from "@/components/erde/ErdAufbau";
import WilsonZyklus from "@/components/wilson/WilsonZyklus";
import RegelLabor from "@/components/regeln/RegelLabor";
import Wellenkollaps from "@/components/wfc/Wellenkollaps";
import Wachstum from "@/components/dla/Wachstum";
import PixelStudio from "@/components/pixel/PixelStudio";
import Stadtentwicklung from "@/components/stadt/Stadtentwicklung";
import Erosion from "@/components/erosion/Erosion";
import Vulkan from "@/components/vulkan/Vulkan";
import Baumleben from "@/components/baum/Baumleben";
import Stromkreis from "@/components/stromkreis/Stromkreis";
import Minenquiz from "@/components/minenquiz/Minenquiz";
import DiagrammWerkstatt from "@/components/diagramme/DiagrammWerkstatt";
import Spielalgorithmen from "@/components/spielalgo/Spielalgorithmen";
import Schichtenmodell from "@/components/schichten/Schichtenmodell";
import Tippen from "@/components/tippen/Tippen";
import KiKompass from "@/components/kikompass/KiKompass";
import MainCharacter from "@/components/mainCharacter/MainCharacter";
import MausFuehrerschein, { schluesselFuerGast, schluesselFuerGastName } from "@/components/maus/MausFuehrerschein";
import { SharedTimeline } from "@/components/timeline/SharedTimeline";
import KartenQuizSpiel from "@/components/karten/KartenQuizSpiel";
import Karten from "@/components/karten/Karten";
import ChallengeSpiel from "@/components/challenge/ChallengeSpiel";
import Algorithmen from "@/components/algo/Algorithmen";
import { D2Kontext } from "@/components/algo/D2Kontext";
import { zeichne as d2Zeichne } from "@/lib/diagramm/d2laufzeit";
import Periodensystem from "@/components/pse/Periodensystem";
import Atomwerkstatt from "@/components/atome/Atomwerkstatt";
import Strukturformeln from "@/components/struktur/Strukturformeln";

const TOOLS: Record<string, { title: string; icon: string; node: React.ReactNode }> = {
  gleichungswaage: { title: "Gleichungswaage", icon: "⚖️", node: <Gleichungswaage /> },
  abacus: { title: "Abakus", icon: "🧮", node: <Abakus /> },
  bildformate: { title: "Digitale Bilder", icon: "🖼️", node: <DigitaleBilder /> },
  vierecke: { title: "Vierecke", icon: "📐", node: <Vierecke /> },
  geometrie: { title: "Geometrie", icon: "📏", node: <Geometrie /> },
  funktionen: { title: "Funktionen und Koordinatensystem", icon: "📈", node: <FunktionenWerkzeug /> },
  rechenregeln: { title: "Rechenregeln", icon: "🍎", node: <Rechenregeln /> },
  groessen: { title: "Größen & Einheiten", icon: "🪜", node: <Groessen /> },
  rechenzeichen: { title: "Rechenzeichen", icon: "➗", node: <Rechenzeichen /> },
  prozent: { title: "Prozent- und Zinsrechnung", icon: "💯", node: <Prozent /> },
  dreiecke: { title: "Dreiecke", icon: "△", node: <Dreiecke /> },
  trigonometrie: { title: "Trigonometrie", icon: "🔺", node: <Trigonometrie /> },
  quadratisch: { title: "Quadratische Funktionen", icon: "⛲", node: <Quadratisch /> },
  stochastik: { title: "Daten und Stochastik", icon: "🎲", node: <Stochastik /> },
  // Druck & Strömung holt über den Code das Rohrnetz der Lehrkraft für den Baukasten.
  stroemung: { title: "Druck & Strömung", icon: "💧", node: null },
  kreis: { title: "Kreis", icon: "⭕", node: <Kreis /> },
  koerper: { title: "Körper", icon: "🧊", node: <Koerper /> },
  stellenwert: { title: "Stellenwerttafeln", icon: "🔢", node: <Stellenwert /> },
  // Farbmodelle ist ein Blatt der Digitalen Bilder; alte Codes landen dort.
  farbmodelle: { title: "Digitale Bilder", icon: "🖼️", node: <DigitaleBilder start="farben" /> },
  schriftlich: { title: "Schriftliche Rechenverfahren", icon: "✏️", node: <Schriftlich /> },
  aehnlichkeit: { title: "Ähnlichkeit und Maßstab", icon: "🔍", node: <Aehnlichkeit /> },
  strahlensaetze: { title: "Strahlensätze", icon: "📏", node: <Strahlensaetze /> },
  lgs: { title: "Lineare Gleichungssysteme", icon: "🔀", node: <Lgs /> },
  brueche: { title: "Brüche", icon: "🍕", node: <Brueche /> },
  zahlenbereiche: { title: "Zahlenbereiche", icon: "🪆", node: <Zahlenbereiche /> },
  tippen: { title: "Tippen", icon: "⌨️", node: <Tippen /> },
  // Die Bestenliste braucht Code und Gast-Token.
  markieren: { title: "Markieren & Bearbeiten", icon: "🖍️", node: null },
  pcbau: { title: "PC-Werkstatt", icon: "🪛", node: <PcWerkstatt /> },
  // Fortschritt am Konto bzw. am Gast (wie beim TaskCrawler)
  medien: { title: "Geschichte der Medien", icon: "📜", node: null },
  klikk: { title: "Klikk", icon: "📱", node: null },
  // Duelle brauchen Code und Gast-Token
  elemon: { title: "Elemon", icon: "🐾", node: null },
  // Sammelstand im Browser je Person, Fortschritt über den Code
  bestiarium: { title: "Das zerstreute Bestiarium", icon: "📖", node: <Bestiarium /> },
  kueste: { title: "Küstendynamik", icon: "🌊", node: <Kueste /> },
  erdaufbau: { title: "Aufbau der Erde", icon: "🌍", node: <ErdAufbau /> },
  wilson: { title: "Wilson-Zyklus", icon: "🌋", node: <WilsonZyklus /> },
  regeln: { title: "Regel-Labor", icon: "🧬", node: <RegelLabor /> },
  wfc: { title: "Wellenfunktionskollaps", icon: "🧩", node: <Wellenkollaps /> },
  hacking: { title: "Cyberspace – Hacking-Spiele", icon: "🕶️", node: <Hacking /> },
  dla: { title: "Fraktales Wachstum", icon: "🪸", node: <Wachstum /> },
  // Pixel-Studio speichert in der Bibliothek: Gäste über Code und Gast-Token
  pixel: { title: "Pixel-Studio", icon: "👾", node: null },
  stadt: { title: "Stadtentwicklung", icon: "🏘️", node: <Stadtentwicklung /> },
  erosion: { title: "Erosion", icon: "🌧️", node: <Erosion /> },
  vulkan: { title: "Vulkane", icon: "🌋", node: <Vulkan /> },
  baum: { title: "Baumleben", icon: "🌳", node: <Baumleben /> },
  diagramme: { title: "Diagramm-Werkstatt", icon: "🔀", node: <DiagrammWerkstatt /> },
  spielalgo: { title: "Spielalgorithmen", icon: "🎲", node: <Spielalgorithmen /> },
  schichten: { title: "Schichtenmodell", icon: "📶", node: <Schichtenmodell /> },
  pse: { title: "Periodensystem", icon: "🧪", node: <Periodensystem /> },
  atommodelle: { title: "Atommodelle", icon: "⚛️", node: <Atomwerkstatt /> },
  strukturformeln: { title: "Strukturformeln", icon: "⬡", node: <Strukturformeln /> },
  // Der Führerschein trägt in die Bestenliste ein — dafür braucht er Code und Gast-Token.
  maus: { title: "Maus-Führerschein", icon: "🐭", node: null },
  // Der KI-Kompass spiegelt den Stand über Code und Gast-Token in die Übersicht der Lehrkraft.
  kikompass: { title: "KI-Kompass", icon: "🧭", node: null },
  // meldet den anonymen Stand mit Code und Gast-Token
  "main-character": { title: "Main Character", icon: "👑", node: null },
  // Der Flug merkt sich Erforschtes je Code bzw. Konto — dafür braucht er den Code.
  sonnensystem: { title: "Sonnensystem", icon: "🪐", node: null },
  // Play-Along ist ein Live-Raum je Code (gemeinsame Uhr, Zuteilung) — Code und Gast-Token.
  playalong: { title: "Play-Along", icon: "🥁", node: null },
  // Knall-Duell: Live-Raum je Code, der Server teilt in Paare ein — Code und Gast-Token.
  knallduell: { title: "Knall-Duell", icon: "💥", node: null },
  // Zettelbombe: Live-Raum je Code (Melden, Flaggen) — Code und Gast-Token.
  zettelbombe: { title: "Zettelbombe", icon: "💣", node: null },
  // Vokabeltrainer: Lehrwerk und Lernstand je Code (Trainer holt beides selbst).
  vokabeln: { title: "Vokabeltrainer", icon: "🔤", node: null },
  // Die Ruhe-Safari läuft nur auf dem Beamer; wer den Code scannt, bekommt einen Hinweis.
  "ruhe-safari": {
    title: "Ruhe-Safari", icon: "🦒",
    node: <p className="card p-6 text-center text-lg">🤫 Die Ruhe-Safari läuft vorne auf dem Beamer. Arbeite leise weiter – dann zeigen sich die Tiere.</p>,
  },
  // Die Stadt ist ein Live-Raum je Code — dafür braucht sie Code und Gast-Token.
  verkehr: { title: "GTA – Ganztagsaufmerksamkeit im Verkehr – zu Fuß", icon: "🚦", node: null },
  // Die Lebenssimulation meldet Stand und Protokoll an die Lehrkraft — dafür braucht sie Code und Gast-Token.
  leben: { title: "Rock your Life", icon: "🎸", node: null },
  // Der Leviathan liest die Einstellungen der Lehrkraft über den Code.
  leviathan: { title: "Leviathan", icon: "🐋", node: null },
  // Die Stromkreise holen über den Code die Schaltung der Lehrkraft.
  stromkreis: { title: "Stromkreise", icon: "💡", node: null },
  // Das Minen-Quiz liest Fragen und Feldgröße der Lehrkraft über den Code.
  minenquiz: { title: "Minen-Quiz", icon: "💣", node: null },
  // Die KI-Werkstatt braucht den Code: an ihm hängt die gemeinsame Tafel.
  ki: { title: "KI-Werkstatt", icon: "🤖", node: null },
  // Übung holt ihre Aufgaben vom Server und braucht dafür Code und Gast-Token.
  uebung: { title: "Übung", icon: "📚", node: null },
  // Der Zeitstrahl teilt eine bestimmte Zeitleiste — die haengt am Code, nicht
  // am Werkzeug, und wird deshalb erst hier nachgeladen.
  zeitstrahl: { title: "Zeitstrahl", icon: "📏", node: null },
  // Das Kartenquiz teilt einen Kartensatz und prüft auf dem Server — Code und Gast-Token.
  karten: { title: "Kartenquiz", icon: "🗺️", node: null },
  // Die Challenge teilt einen Satz und wertet auf dem Server — Code und Gast-Token.
  challenge: { title: "Challenge", icon: "⚔️", node: null },
  // Die Werkstatt meldet ihren Fortschritt an die Klassenübersicht — dafür braucht sie Code und Gast-Token.
  algo: { title: "Algorithmen-Werkstatt", icon: "🔀", node: null },
};

/**
 * Der scrollende Rahmen um das Werkzeug.
 *
 * `h-full` ist hier keine Zierde: auf den Vollbildrouten ist `<main>` ein
 * Block-Container mit `overflow-hidden`, kein Flex-Container. Ein `flex-1`
 * wäre also wirkungslos, das Werkzeug bekäme seine Inhaltshöhe, `overflow-y`
 * hätte nichts zu scrollen — und alles unterhalb des Sichtfelds wäre
 * abgeschnitten und mit keiner Geste erreichbar. Auf dem Telefon ist das die
 * halbe Simulation. `app-scroll` bringt dazu die iOS-Behandlung aus
 * globals.css (Momentum-Scrolling, kein Gummiband nach außen).
 */
function Buehne({ children }: { children: ReactNode }) {
  return <div className="h-full app-scroll">{children}</div>;
}

function Hinweis({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    // h-full statt flex-1 aus demselben Grund wie in `Buehne`: sonst ist die
    // Karte nur innerhalb ihrer eigenen Inhaltshöhe zentriert, klebt also oben.
    <div className="h-full flex items-center justify-center p-6">
      <div className="card px-6 py-8 max-w-md text-center">
        <div className="text-4xl mb-2">{icon}</div>
        <h1 className="text-xl font-black">{title}</h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">{text}</p>
      </div>
    </div>
  );
}

export default function SimulationJoinPage() {
  const params = useParams();
  const code = String(params.code ?? "").toUpperCase();
  const { auth, ready } = useAuth();
  const guest = useGuestSession(code);

  const [mounted, setMounted] = useState(false);
  const [session, setSession] = useState<ToolSessionOut | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  // Anwesenheit fürs Dashboard der Lehrkraft — nur Lernende und Gäste, Lehrkräfte spielen unsichtbar mit
  const lernend = auth ? auth.user_type === "student" : !!guest.token;
  useAnwesenheit(session && lernend ? { code, token: auth ? null : guest.token } : undefined);

  useEffect(() => {
    if (!code) return;
    api.toolSessions.get(code).then(setSession).catch(() => setNotFound(true));
  }, [code]);
  useBegleiterFeature(session?.tool_slug);

  async function handleJoin(name: string) {
    setJoining(true);
    setJoinError(null);
    try {
      // Challenge: Spielstand nach Namen
      await guest.join("simulation", name, { fortsetzen: session?.tool_slug === "challenge" });
    } catch (e) {
      setJoinError(e instanceof Error ? e.message : "Beitritt nicht möglich.");
    } finally {
      setJoining(false);
    }
  }

  if (!mounted || !ready || (!session && !notFound)) {
    return <Hinweis icon="⏳" title="Einen Moment" text="Der Code wird geprüft." />;
  }
  if (notFound || !session) {
    return <Hinweis icon="🔍" title="Diesen Code kenne ich nicht"
      text="Tippfehler? Frag deine Lehrkraft nach dem aktuellen Code oder scanne den QR noch einmal." />;
  }

  const tool = TOOLS[session.tool_slug];
  if (!tool) {
    return <Hinweis icon="🧩" title="Unbekanntes Werkzeug"
      text={`Für »${session.tool_slug}« habe ich keine Ansicht.`} />;
  }

  const body = session.tool_slug === "zeitstrahl"
    ? <SharedTimeline code={code} guestToken={guest.token}
        // Übungsrunden ins Dashboard: nur Lernende und Gäste, wie die Anwesenheit
        zugang={lernend ? { code, token: auth ? null : guest.token } : undefined}
        speicherSchluessel={auth
          ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}-${code}`
          : guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`} />
    : session.tool_slug === "karten"
      // mit Kartensatz ein Quiz, ohne das ganze Kartentool zum Erkunden
      ? session.ref_id != null
        ? <KartenQuizSpiel code={code} token={auth ? null : guest.token} />
        : <Karten zugang={{ code, token: auth ? null : guest.token }} />
    : session.tool_slug === "challenge"
      ? <ChallengeSpiel code={code} token={auth ? null : guest.token} />
    : session.tool_slug === "uebung"
      ? <Uebung zugang={guest.token ? { code, token: guest.token } : undefined} />
      : session.tool_slug === "ki"
        // Angemeldete brauchen kein Token, den Code aber beide: die Tafel
        // sammelt je Sitzung, nicht je Werkzeug.
        ? <KiWerkstatt zugang={{ code, token: guest.token, name: guest.session?.name }} />
        : session.tool_slug === "sonnensystem"
          ? <Sonnensystem speicherSchluessel={auth
              ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
              : `gast-${code}`}
              lehrkraft={auth?.role === "teacher" || auth?.role === "admin"}
              zugang={{ code, token: guest.token }} />
        : session.tool_slug === "playalong"
          ? <PlayAlongSpieler zugang={{ code, token: auth ? null : guest.token }} />
        : session.tool_slug === "knallduell"
          ? <div className="max-w-4xl mx-auto w-full"><KnallduellSpieler zugang={{ code, token: auth ? null : guest.token }} /></div>
        : session.tool_slug === "zettelbombe"
          ? <div className="max-w-2xl mx-auto w-full"><ZettelSpieler zugang={{ code, token: auth ? null : guest.token }} /></div>
        : session.tool_slug === "vokabeln"
          ? <div className="max-w-3xl mx-auto w-full"><Trainer code={code} token={auth ? null : guest.token} /></div>
        : session.tool_slug === "verkehr"
          ? <Verkehr zugang={{ code, token: guest.token }}
              // Wie beim Maus-Führerschein: Angemeldete je Konto, Gäste je Code und Gast-Id.
              speicherSchluessel={auth
                ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
                : guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`}
              konto={auth?.user_type === "student"} />
        : session.tool_slug === "leben"
          ? <RockYourLife zugang={{ code, token: guest.token }}
              name={auth?.student?.display_name ?? guest.session?.name}
              // Wie beim Maus-Führerschein: Angemeldete je Konto, Gäste je Code und Gast-Id.
              speicherSchluessel={auth
                ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
                : guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`} />
        : session.tool_slug === "stromkreis"
          ? <Stromkreis code={code} />
        : session.tool_slug === "minenquiz"
          ? <Minenquiz code={code} />
        : session.tool_slug === "pixel"
          ? <PixelStudio zugang={{ code, token: auth ? null : guest.token }} />
        : session.tool_slug === "stroemung"
          ? <Stroemung code={code} />
        : session.tool_slug === "medien"
          ? <Medien speicher={auth ? "konto" : { code, token: guest.token }} live={{ code, token: auth ? null : guest.token }} sitzungFrei={sitzungAllesFrei(session)} />
        : session.tool_slug === "klikk"
          ? <Klikk zugang={{ code, token: auth ? null : guest.token }} konto={!!auth} />
        : session.tool_slug === "elemon"
          ? <ElemonSpiel zugang={{ code, token: auth ? null : guest.token }}
              speicherSchluessel={auth
                ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
                : guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`} />
        : session.tool_slug === "stadt"
          // Aufbau-Spielstand wie beim Maus-Führerschein: Angemeldete je Konto, Gäste je Namen
          ? <Stadtentwicklung speicherSchluessel={auth
              ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
              : schluesselFuerGastName(guest.session?.name ?? "")
                ?? (guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`)} />
        : session.tool_slug === "markieren"
          ? <Markieren rangliste={{ zugang: { code, token: auth ? null : guest.token }, klasse: auth?.student?.klasse ?? null }}
              // Wie beim Maus-Führerschein: Angemeldete je Konto, Gäste je Namen (sonst
              // bekam das nächste Kind am selben Rechner alle Haken des vorigen).
              speicherSchluessel={auth
                ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
                : schluesselFuerGastName(guest.session?.name ?? "")
                  ?? (guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`)} />
        : session.tool_slug === "stellenwert"
          // der Code für die Geheimpost: Botschaften gehen nur an Leute derselben Sitzung
          ? <Stellenwert zugang={{ code, token: auth ? null : guest.token }} />
        : session.tool_slug === "leviathan"
          ? <Leviathan code={code}
              speicherSchluessel={auth
                ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
                : guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`} />
        : session.tool_slug === "algo"
          ? <D2Kontext.Provider value={d2Zeichne}><Algorithmen
              // Angemeldete je Konto, Gäste je Namen (wie beim Maus-Führerschein)
              speicherSchluessel={auth
                ? `hp_algo_stand_konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
                : `hp_algo_stand_gast-${(guest.session?.name ?? code).trim().toLowerCase().replace(/\s+/g, " ")}`}
              // gemeldeter Stand kommt zurück (anderer Rechner, gelöschter Browser-Speicher)
              ladeServer={auth || guest.token ? () => api.algo.mein({ code, token: auth ? null : guest.token }) : undefined}
              onStand={s => { api.sitzungen.stand({ code, token: guest.token }, { daten: { ...s } }).catch(() => { /* nur für die Übersicht */ }); }} /></D2Kontext.Provider>
        : session.tool_slug === "main-character"
          ? <MainCharacter
              zugang={{ code, token: guest.token }}
              // Gäste behalten ihren Charakter je Namen in diesem Browser (wie beim Maus-Führerschein).
              speicherSchluessel={auth
                ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
                : schluesselFuerGastName(guest.session?.name ?? "")
                  ?? (guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`)} />
        : session.tool_slug === "kikompass"
          ? <KiKompass
              zugang={{ code, token: guest.token }}
              name={auth?.student?.display_name ?? guest.session?.name ?? ""}
              konto={!!auth}
              // Gäste behalten ihren Stand je Namen in diesem Browser (wie beim Maus-Führerschein).
              speicherSchluessel={auth
                ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
                : schluesselFuerGastName(guest.session?.name ?? "")
                  ?? (guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`)} />
        : session.tool_slug === "maus"
          ? <MausFuehrerschein
              zugang={{ code, token: guest.token }}
              name={auth?.student?.display_name ?? guest.session?.name}
              // Angemeldete behalten ihren Stand je Konto, Gäste je Namen (über
              // Codes und Gast-Tokens hinweg); ein Stand unter der alten
              // Gast-Id wird beim ersten Mal übernommen.
              speicherSchluessel={auth
                ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
                : schluesselFuerGastName(guest.session?.name ?? "")
                  ?? (guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`)}
              ersatzSchluessel={!auth && guest.token ? schluesselFuerGast(code, guest.token) : undefined}
              konto={auth ? { typ: auth.user_type === "student" ? "student" : "teacher" } : undefined}
              klasse={auth?.student?.klasse ?? null}
            />
          : tool.node;

  // Jede Sim liest den Zugang über useSimZugang() (Stand ans Dashboard melden)
  const mitZugang = <SimZugangGeben zugang={lernend ? { code, token: auth ? null : guest.token } : undefined}>{body}</SimZugangGeben>;

  // Angemeldete gehen direkt hinein — für sie gilt die Werkzeug-Freigabe.
  if (auth) return <Buehne>{mitZugang}</Buehne>;

  if (guest.expired) return <GuestExpired gameIcon={tool.icon} onRejoin={guest.rejoin} />;

  if (!guest.token) {
    // Ohne Gast-Opt-in geht es nur mit eigenem Zugang: das Anmelden steht
    // gleich hier, denn auf /play gibt es für Unangemeldete keine Seitenleiste.
    // Nach dem Login ist `auth` gesetzt, und es geht oben direkt ins Werkzeug.
    return (
      <PlayerIdentityForm
        gameCode={code}
        gameIcon={tool.icon}
        gameTitle={session.tool_slug === "karten" && session.ref_id == null ? "Karten erkunden" : tool.title}
        error={joinError}
        submitting={joining}
        nurKonto={!session.allow_guests}
        onJoin={name => handleJoin(name)}
      />
    );
  }

  return <Buehne>{mitZugang}</Buehne>;
}
