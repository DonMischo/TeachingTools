/**
 * Werkzeuge, denen die Spielansicht mehr mitgeben muss als nichts: Code,
 * Gast-Token, Speicherschlüssel … Alle anderen Module öffnen ihre Komponente
 * ohne Props und holen den Zugang über useSimZugang() — ein neues Werkzeug
 * braucht hier keinen Eintrag.
 */
import { lazy, type ReactNode } from "react";
import { api, type ToolSessionOut } from "@/lib/api";
import type { useAuth } from "@/contexts/AuthContext";
import type { useGuestSession } from "@/hooks/useGuestSession";
import { schluesselFuerGast, schluesselFuerGastName } from "@/lib/maus/schluessel";
import { sitzungAllesFrei } from "@/components/medien/SitzungOptionen";
import { D2Kontext } from "@/components/algo/D2Kontext";
import { zeichne as d2Zeichne } from "@/lib/diagramm/d2laufzeit";

const Algorithmen = lazy(() => import("@/components/algo/Algorithmen"));
const ChallengeSpiel = lazy(() => import("@/components/challenge/ChallengeSpiel"));
const DigitaleBilder = lazy(() => import("@/components/bilder/DigitaleBilder"));
const ElemonSpiel = lazy(() => import("@/components/elemon/ElemonSpiel"));
const KartenSpieler = lazy(() => import("@/components/karteikarten/KartenSpieler"));
const Karten = lazy(() => import("@/components/karten/Karten"));
const KartenQuizSpiel = lazy(() => import("@/components/karten/KartenQuizSpiel"));
const KiKompass = lazy(() => import("@/components/kikompass/KiKompass"));
const KiWerkstatt = lazy(() => import("@/components/ki/KiWerkstatt"));
const Klikk = lazy(() => import("@/components/klikk/Klikk"));
const KnallduellSpieler = lazy(() => import("@/components/knallduell/Spieler").then(m => ({ default: m.KnallduellSpieler })));
const Leviathan = lazy(() => import("@/components/leviathan/Leviathan"));
const MainCharacter = lazy(() => import("@/components/mainCharacter/MainCharacter"));
const Markieren = lazy(() => import("@/components/markieren/Markieren"));
const MausFuehrerschein = lazy(() => import("@/components/maus/MausFuehrerschein"));
const Medien = lazy(() => import("@/components/medien/Medien"));
const Minenquiz = lazy(() => import("@/components/minenquiz/Minenquiz"));
const PixelStudio = lazy(() => import("@/components/pixel/PixelStudio"));
const PlayAlongSpieler = lazy(() => import("@/components/playalong/Spieler").then(m => ({ default: m.PlayAlongSpieler })));
const RockYourLife = lazy(() => import("@/components/leben/RockYourLife"));
const SharedTimeline = lazy(() => import("@/components/timeline/SharedTimeline").then(m => ({ default: m.SharedTimeline })));
const Sonnensystem = lazy(() => import("@/components/sonnensystem/Sonnensystem"));
const Stadtentwicklung = lazy(() => import("@/components/stadt/Stadtentwicklung"));
const Stellenwert = lazy(() => import("@/components/stellenwert/Stellenwert"));
const Stromkreis = lazy(() => import("@/components/stromkreis/Stromkreis"));
const Stroemung = lazy(() => import("@/components/stroemung/Stroemung"));
const Trainer = lazy(() => import("@/components/vokabeln/Trainer"));
const Uebung = lazy(() => import("@/components/simulationen/Uebung"));
const Verkehr = lazy(() => import("@/components/verkehr/Verkehr"));
const ZettelSpieler = lazy(() => import("@/components/zettelbombe/Spieler").then(m => ({ default: m.ZettelSpieler })));

export interface SpielKontext {
  code: string;
  auth: ReturnType<typeof useAuth>["auth"];
  guest: ReturnType<typeof useGuestSession>;
  session: ToolSessionOut;
  lernend: boolean;
}

export interface Sonderfall {
  /** Überschrift beim Beitreten, falls nicht der Titel des Moduls. */
  titel?: (session: ToolSessionOut) => string;
  icon?: string;
  node: (k: SpielKontext) => ReactNode;
}

/** Zugang mit Token nur für Gäste; Angemeldete weist das Cookie aus. */
const zugang = ({ code, auth, guest }: SpielKontext) => ({ code, token: auth ? null : guest.token });
/** Zugang mit dem Gast-Token, wie er ist. */
const gastZugang = ({ code, guest }: SpielKontext) => ({ code, token: guest.token });

const konto = (auth: NonNullable<SpielKontext["auth"]>) =>
  `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`;

/** Gäste je Code und Gast-Id: am Schulrechner sitzen nacheinander mehrere Kinder. */
const jeGastId = ({ code, guest }: SpielKontext) =>
  guest.token ? schluesselFuerGast(code, guest.token) : `gast-${code}`;
const jeKonto = (k: SpielKontext) => (k.auth ? konto(k.auth) : jeGastId(k));
/** Gäste je Namen, über Codes und Gast-Tokens hinweg (wie beim Maus-Führerschein). */
const jeName = (k: SpielKontext) =>
  k.auth ? konto(k.auth) : schluesselFuerGastName(k.guest.session?.name ?? "") ?? jeGastId(k);

const anzeigeName = ({ auth, guest }: SpielKontext) => auth?.student?.display_name ?? guest.session?.name;

export const SONDERFAELLE: Record<string, Sonderfall> = {
  // Farbmodelle ist ein Blatt der Digitalen Bilder; alte Codes landen dort.
  farbmodelle: { titel: () => "Digitale Bilder", icon: "🖼️", node: () => <DigitaleBilder start="farben" /> },
  // Die Ruhe-Safari läuft nur auf dem Beamer; wer den Code scannt, bekommt einen Hinweis.
  "ruhe-safari": {
    node: () => <p className="card p-6 text-center text-lg">🤫 Die Ruhe-Safari läuft vorne auf dem Beamer. Arbeite leise weiter – dann zeigen sich die Tiere.</p>,
  },
  // Der Zeitstrahl teilt eine bestimmte Zeitleiste — sie hängt am Code, nicht am Werkzeug.
  zeitstrahl: {
    node: k => <SharedTimeline code={k.code} guestToken={k.guest.token}
      // Übungsrunden ins Dashboard: nur Lernende und Gäste, wie die Anwesenheit
      zugang={k.lernend ? zugang(k) : undefined}
      speicherSchluessel={k.auth ? `${konto(k.auth)}-${k.code}` : jeGastId(k)} />,
  },
  // Mit Kartensatz ein Quiz (auf dem Server geprüft), ohne das ganze Kartentool zum Erkunden.
  karten: {
    titel: s => (s.ref_id == null ? "Karten erkunden" : "Kartenquiz"),
    node: k => k.session.ref_id != null
      ? <KartenQuizSpiel code={k.code} token={zugang(k).token} />
      : <Karten zugang={zugang(k)} />,
  },
  // Der gespeicherte Kartensatz der Sitzung zum Lernen, auch für Gäste.
  karteikarten: { node: k => <div className="max-w-3xl mx-auto w-full"><KartenSpieler code={k.code} token={zugang(k).token} /></div> },
  challenge: { node: k => <ChallengeSpiel code={k.code} token={zugang(k).token} /> },
  // Übung holt ihre Aufgaben vom Server und braucht dafür Code und Gast-Token.
  uebung: { node: k => <Uebung zugang={k.guest.token ? { code: k.code, token: k.guest.token } : undefined} /> },
  // Angemeldete brauchen kein Token, den Code aber beide: die Tafel sammelt je Sitzung.
  ki: { node: k => <KiWerkstatt zugang={{ ...gastZugang(k), name: k.guest.session?.name }} /> },
  // Der Flug merkt sich Erforschtes je Code bzw. Konto.
  sonnensystem: {
    node: k => <Sonnensystem speicherSchluessel={k.auth ? konto(k.auth) : `gast-${k.code}`}
      lehrkraft={k.auth?.role === "teacher" || k.auth?.role === "admin"}
      zugang={gastZugang(k)} />,
  },
  // Live-Räume je Code (gemeinsame Uhr, Zuteilung, Melden).
  playalong: { node: k => <PlayAlongSpieler zugang={zugang(k)} /> },
  knallduell: { node: k => <div className="max-w-4xl mx-auto w-full"><KnallduellSpieler zugang={zugang(k)} /></div> },
  zettelbombe: { node: k => <div className="max-w-2xl mx-auto w-full"><ZettelSpieler zugang={zugang(k)} /></div> },
  vokabeln: { node: k => <div className="max-w-3xl mx-auto w-full"><Trainer code={k.code} token={zugang(k).token} /></div> },
  verkehr: {
    node: k => <Verkehr zugang={gastZugang(k)} speicherSchluessel={jeKonto(k)}
      konto={k.auth?.user_type === "student"} />,
  },
  // Die Lebenssimulation meldet Stand und Protokoll an die Lehrkraft.
  leben: { node: k => <RockYourLife zugang={gastZugang(k)} name={anzeigeName(k)} speicherSchluessel={jeKonto(k)} /> },
  // Schaltung bzw. Rohrnetz der Lehrkraft kommt über den Code.
  stromkreis: { node: k => <Stromkreis code={k.code} /> },
  stroemung: { node: k => <Stroemung code={k.code} /> },
  minenquiz: { node: k => <Minenquiz code={k.code} /> },
  // Pixel-Studio speichert in der Bibliothek: Gäste über Code und Gast-Token.
  pixel: { node: k => <PixelStudio zugang={zugang(k)} /> },
  medien: {
    node: k => <Medien speicher={k.auth ? "konto" : gastZugang(k)} live={zugang(k)}
      sitzungFrei={sitzungAllesFrei(k.session)} />,
  },
  klikk: { node: k => <Klikk zugang={zugang(k)} konto={!!k.auth} /> },
  elemon: { node: k => <ElemonSpiel zugang={zugang(k)} speicherSchluessel={jeKonto(k)} /> },
  stadt: { node: k => <Stadtentwicklung speicherSchluessel={jeName(k)} /> },
  markieren: {
    node: k => <Markieren rangliste={{ zugang: zugang(k), klasse: k.auth?.student?.klasse ?? null }}
      // je Namen, sonst bekam das nächste Kind am selben Rechner alle Haken des vorigen
      speicherSchluessel={jeName(k)} />,
  },
  // Der Code für die Geheimpost: Botschaften gehen nur an Leute derselben Sitzung.
  stellenwert: { node: k => <Stellenwert zugang={zugang(k)} /> },
  // Der Leviathan liest die Einstellungen der Lehrkraft über den Code.
  leviathan: { node: k => <Leviathan code={k.code} speicherSchluessel={jeKonto(k)} /> },
  algo: {
    node: k => <D2Kontext.Provider value={d2Zeichne}><Algorithmen
      // Angemeldete je Konto, Gäste je Namen
      speicherSchluessel={k.auth
        ? `hp_algo_stand_${konto(k.auth)}`
        : `hp_algo_stand_gast-${(k.guest.session?.name ?? k.code).trim().toLowerCase().replace(/\s+/g, " ")}`}
      // gemeldeter Stand kommt zurück (anderer Rechner, gelöschter Browser-Speicher)
      ladeServer={k.auth || k.guest.token ? () => api.algo.mein(zugang(k)) : undefined}
      onStand={s => { api.sitzungen.stand(gastZugang(k), { daten: { ...s } }).catch(() => { /* nur für die Übersicht */ }); }} />
    </D2Kontext.Provider>,
  },
  // Meldet den anonymen Stand mit Code und Gast-Token.
  "main-character": { node: k => <MainCharacter zugang={gastZugang(k)} speicherSchluessel={jeName(k)} /> },
  // Der KI-Kompass spiegelt den Stand über Code und Gast-Token in die Übersicht der Lehrkraft.
  kikompass: {
    node: k => <KiKompass zugang={gastZugang(k)} name={anzeigeName(k) ?? ""} konto={!!k.auth}
      speicherSchluessel={jeName(k)} />,
  },
  maus: {
    node: k => <MausFuehrerschein
      zugang={gastZugang(k)}
      name={anzeigeName(k)}
      // Ein Stand unter der alten Gast-Id wird beim ersten Mal übernommen.
      speicherSchluessel={jeName(k)}
      ersatzSchluessel={!k.auth && k.guest.token ? schluesselFuerGast(k.code, k.guest.token) : undefined}
      konto={k.auth ? { typ: k.auth.user_type === "student" ? "student" : "teacher" } : undefined}
      klasse={k.auth?.student?.klasse ?? null}
    />,
  },
};
