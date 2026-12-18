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
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { api, type ToolSessionOut } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { SimZugangGeben } from "@/contexts/SimSitzungContext";
import { useBegleiterFeature } from "@/contexts/BegleiterinContext";
import { useGuestSession } from "@/hooks/useGuestSession";
import { GuestExpired } from "@/components/GuestExpired";
import { PlayerIdentityForm } from "@/components/PlayerIdentityForm";
import { MODUL } from "@/module/register";
import { KOMPONENTEN } from "@/module/komponenten";
import { SONDERFAELLE } from "./sonderfaelle";
import { SimAusHinweis } from "@/components/SimAusHinweis";
import { useSimAus } from "@/hooks/useSimAus";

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
  const { aus, laedt } = useSimAus(code);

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

  if (!mounted || !ready || laedt || (!session && !notFound)) {
    return <Hinweis icon="⏳" title="Einen Moment" text="Der Code wird geprüft." />;
  }
  if (notFound || !session) {
    return <Hinweis icon="🔍" title="Diesen Code kenne ich nicht"
      text="Tippfehler? Frag deine Lehrkraft nach dem aktuellen Code oder scanne den QR noch einmal." />;
  }

  const modul = MODUL[session.tool_slug];
  const sonder = SONDERFAELLE[session.tool_slug];
  const Standard = KOMPONENTEN[session.tool_slug];
  if (!modul || (!sonder && !Standard)) {
    return <Hinweis icon="🧩" title="Unbekanntes Werkzeug"
      text={`Für »${session.tool_slug}« habe ich keine Ansicht.`} />;
  }
  if (aus(modul.slug)) return <SimAusHinweis titel={modul.titel} />;
  const icon = sonder?.icon ?? modul.icon;
  const body = sonder ? sonder.node({ code, auth, guest, session, lernend }) : <Standard />;

  // Jede Sim liest den Zugang über useSimZugang() (Stand ans Dashboard melden)
  const mitZugang = (
    <SimZugangGeben zugang={lernend ? { code, token: auth ? null : guest.token } : undefined}
      mitspiel={auth && !lernend ? { code, token: null } : undefined}>
      <Suspense fallback={<Hinweis icon="⏳" title="Einen Moment" text="Das Werkzeug wird geladen." />}>{body}</Suspense>
    </SimZugangGeben>
  );

  // Angemeldete gehen direkt hinein — für sie gilt die Werkzeug-Freigabe.
  if (auth) return <Buehne>{mitZugang}</Buehne>;

  if (guest.expired) return <GuestExpired gameIcon={icon} onRejoin={guest.rejoin} />;

  if (!guest.token) {
    // Ohne Gast-Opt-in geht es nur mit eigenem Zugang: das Anmelden steht
    // gleich hier, denn auf /play gibt es für Unangemeldete keine Seitenleiste.
    // Nach dem Login ist `auth` gesetzt, und es geht oben direkt ins Werkzeug.
    return (
      <PlayerIdentityForm
        gameCode={code}
        gameIcon={icon}
        gameTitle={sonder?.titel?.(session) ?? modul.titel}
        error={joinError}
        submitting={joining}
        nurKonto={!session.allow_guests}
        onJoin={name => handleJoin(name)}
      />
    );
  }

  return <Buehne>{mitZugang}</Buehne>;
}
