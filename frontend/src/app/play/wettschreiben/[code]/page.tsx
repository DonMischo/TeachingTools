"use client";
/**
 * Mitschreiben beim Tipp-Rennen.
 *
 * Der QR der Lehrkraft zeigt hierher. Angemeldete kommen direkt hinein, alle
 * anderen brauchen das Gast-Opt-in der Sitzung (60-Minuten-Fenster wie überall).
 *
 * Der Fortschritt geht **gedrosselt** über den Socket: bei jedem Anschlag zu
 * senden hiesse, dass eine Klasse von dreissig Kindern den Server mit ein paar
 * hundert Nachrichten je Sekunde beschäftigt, von denen jede an alle
 * zurückgespiegelt würde. Ein Viertelsekundentakt reicht fürs Auge.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { api, type WettschreibenRennen } from "@/lib/api";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import { useAuth } from "@/contexts/AuthContext";
import { useGuestSession } from "@/hooks/useGuestSession";
import { useHubIdentity } from "@/hooks/useHubIdentity";
import { useTippEingabe } from "@/hooks/useTippEingabe";
import { GuestExpired } from "@/components/GuestExpired";
import { PlayerIdentityForm } from "@/components/PlayerIdentityForm";
import { start, feed, werte, erwartet, stehtAufFehler, type Stand } from "@/lib/tippen/engine";
import { zeichenZuTaste } from "@/lib/bausteine/tastaturLayout";
import { Tastatur } from "@/components/bausteine/Tastatur";
import { Wert, Klickhinweis } from "@/components/tippen/Wert";
import { Rennbahn, type Laeufer } from "@/components/tippen/Rennbahn";
import { StartCountdown } from "@/components/tippen/StartCountdown";
import Wortregen from "@/components/tippen/Wortregen";
import { wortvorrat, vorbei, type Regen } from "@/lib/tippen/wortregen";

const TAKT_MS = 250;

function Hinweis({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="card px-6 py-8 max-w-md text-center">
        <div className="text-4xl mb-2">{icon}</div>
        <h1 className="text-xl font-black">{title}</h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">{text}</p>
      </div>
    </div>
  );
}

export default function WettschreibenPlayPage() {
  const params = useParams();
  const code = String(params.code ?? "").toUpperCase();
  const { auth, ready } = useAuth();
  const gast = useGuestSession(code);

  const [montiert, setMontiert] = useState(false);
  const [rennen, setRennen] = useState<WettschreibenRennen | null>(null);
  const [nichtGefunden, setNichtGefunden] = useState(false);
  const [teilnehmerId, setTeilnehmerId] = useState<number | null>(null);
  const [beitrittsfehler, setBeitrittsfehler] = useState<string | null>(null);
  const [tritt, setTritt] = useState(false);
  const [status, setStatus] = useState<string>("lobby");
  const [laeufer, setLaeufer] = useState<Laeufer[]>([]);
  const [stand, setStand] = useState<Stand>(() => start(""));
  const [verfehlt, setVerfehlt] = useState(false);

  const standRef = useRef(stand);
  // Wortregen: der letzte Spielstand, den der Takt unten meldet.
  const regenRef = useRef<Regen | null>(null);
  const onRegenStand = useCallback((r: Regen) => { regenRef.current = r; }, []);
  const regenText = rennen?.modus === "wortregen" ? rennen.text : null;
  const regenWoerter = useMemo(() => (regenText ? wortvorrat(regenText) : []), [regenText]);
  const gesendetRef = useRef("");
  const statusRef = useRef(status);
  statusRef.current = status;
  // Countdown: »Los!« zu dieser Zeit (Date.now() dieses Geräts); getippt wird erst dann.
  const [losUm, setLosUm] = useState<number | null>(null);
  const startUhr = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (startUhr.current) clearTimeout(startUhr.current); }, []);

  /**
   * Vom Warten ins Rennen: einmal frisch aufsetzen — ein zweites Startsignal
   * (Wiederverbinden) setzt nichts zurück. `inMs`: Restzeit des Countdowns vom Server.
   */
  const losgehen = (text: string, inMs?: number | null) => {
    if (statusRef.current === "laeuft" || startUhr.current) return;
    const los = () => {
      startUhr.current = null;
      statusRef.current = "laeuft";
      setStatus("laeuft");
      const frisch = start(text);
      standRef.current = frisch;
      setStand(frisch);
    };
    const rest = inMs ?? 0;
    setLosUm(Date.now() + Math.max(0, rest));
    if (rest > 0) startUhr.current = setTimeout(los, rest);
    else los();
  };

  useEffect(() => { setMontiert(true); }, []);

  const [gaesteErlaubt, setGaesteErlaubt] = useState<boolean | null>(null);

  // Wer weder angemeldet ist noch schon einen Gast-Token hat, kommt an das
  // Rennen selbst nicht heran (es verlangt eine Identität). Ob es den Code
  // überhaupt gibt und ob Gäste hereindürfen, sagt der öffentliche
  // Gast-Status — sonst stünde vor einem Tippfehler im Code dasselbe
  // Beitrittsformular wie vor einem echten Rennen.
  useEffect(() => {
    if (!code || !ready || auth || gast.session) return;
    api.guest
      .status("wettschreiben", code)
      .then(s => setGaesteErlaubt(s.allow_guests))
      .catch(() => setNichtGefunden(true));
  }, [code, ready, auth, gast.session]);

  useEffect(() => {
    if (!code || !ready || (!auth && !gast.session)) return;
    api.wettschreiben
      .lesen(code, gast.session?.token)
      .then(r => {
        setRennen(r);
        // Mitten im Countdown neu geladen: den Rest mitzählen statt sofort loszutippen.
        if (r.status === "laeuft" && r.start_in_ms) losgehen(r.text, r.start_in_ms);
        else setStatus(r.status);
      })
      .catch(() => setNichtGefunden(true));
  }, [code, ready, auth, gast.session?.token]);

  // Socket erst, wenn der Platz im Rennen steht.
  const gastToken = gast.session?.token;
  const { send: sende } = useLiveSocket(
    teilnehmerId !== null && rennen
      ? `/api/wettschreiben/${code}/ws?role=student&teilnehmer_id=${teilnehmerId}` +
        (gastToken ? `&guest_token=${encodeURIComponent(gastToken)}` : "")
      : null,
    m => {
      if (m.typ === "stand") setLaeufer(m.teilnehmer);
      if (m.typ === "status") {
        if (m.status === "laeuft" && rennen) losgehen(rennen.text, m.start_in_ms);
        else setStatus(m.status);
      }
      if (m.typ === "start" && rennen) losgehen(rennen.text, m.in_ms);
    },
  );

  // Zurück aus einem anderen Tab: den Stand beim Server nachfragen — ein Start,
  // der verpasst wurde, während der Tab im Hintergrund schlief, kommt so doch an.
  useEffect(() => {
    if (teilnehmerId === null || !rennen) return;
    const nachsehen = () => {
      if (document.visibilityState !== "visible") return;
      api.wettschreiben.lesen(code, gastToken).then(r => {
        if (r.status === "laeuft") losgehen(r.text, r.start_in_ms);
        else setStatus(r.status);
      }).catch(() => { /* beim nächsten Mal */ });
    };
    document.addEventListener("visibilitychange", nachsehen);
    window.addEventListener("focus", nachsehen);
    return () => { document.removeEventListener("visibilitychange", nachsehen); window.removeEventListener("focus", nachsehen); };
  }, [teilnehmerId, rennen, code, gastToken]);  // eslint-disable-line react-hooks/exhaustive-deps

  // Gedrosselt melden, was sich getan hat.
  useEffect(() => {
    if (teilnehmerId === null) return;
    const id = setInterval(() => {
      const r = regenRef.current;
      const s = standRef.current;
      // Im Wortregen sind die Punkte der Fortschritt; »vorbei« meldet das Ausscheiden.
      const meldung = r
        ? { pos: r.punkte, anschlaege: r.anschlaege, fehler: r.fehler,
            dauer_ms: Math.round(r.laufzeit), vorbei: vorbei(r) }
        : { pos: s.pos, anschlaege: s.anschlaege, fehler: s.fehler,
            dauer_ms: Math.round(werte(s, performance.now()).dauer * 1000) };
      // Die Zeit läuft immer — gemeldet wird nur, wenn sich am Stand etwas tut.
      const abdruck = `${meldung.pos}/${meldung.anschlaege}/${meldung.fehler}/${r ? vorbei(r) : ""}`;
      if (abdruck === gesendetRef.current) return;
      gesendetRef.current = abdruck;
      const raus = sende({ typ: "fortschritt", ...meldung });
      // Gerade keine Verbindung: beim nächsten Takt nochmal, sonst hinge der
      // Balken nach dem Wiederverbinden bis zum nächsten Anschlag.
      if (!raus) gesendetRef.current = "";
    }, TAKT_MS);
    return () => clearInterval(id);
  }, [teilnehmerId, sende]);

  const { gedrueckt, fokus, feldProps } = useTippEingabe(zeichen => {
    if (status !== "laeuft") return;
    const vorher = standRef.current;
    const nachher = feed(vorher, zeichen, performance.now());
    standRef.current = nachher;
    setStand(nachher);
    setVerfehlt(stehtAufFehler(nachher));
  });

  async function beitreten(name: string) {
    setTritt(true);
    setBeitrittsfehler(null);
    try {
      // join() gibt die frische Sitzung zurück — `gast.session` trägt in
      // diesem Tick noch den alten Stand, der Beitritt ginge sonst ohne Token
      // hinaus und käme als 401 zurück.
      const frischeSitzung = !auth && !gast.session ? await gast.join("wettschreiben", name) : gast.session;
      const platz = await api.wettschreiben.beitreten(code, name, frischeSitzung?.token);
      setTeilnehmerId(platz.teilnehmer_id);
      if (rennen) {
        const frisch = start(rennen.text);
        standRef.current = frisch;
        setStand(frisch);
      }
    } catch (e) {
      setBeitrittsfehler(e instanceof Error ? e.message : "Beitritt nicht möglich.");
    } finally {
      setTritt(false);
    }
  }

  // Über /play gekommen: der Name steht schon fest, also still beitreten.
  useHubIdentity(
    code,
    montiert && ready && teilnehmerId === null && (!!auth || !!gast.session || gaesteErlaubt === true),
    id => { void beitreten(id.name); },
  );

  if (!montiert || !ready) return <Hinweis icon="⏳" title="Einen Moment" text="Der Code wird geprüft." />;
  if (nichtGefunden) {
    return <Hinweis icon="🔍" title="Diesen Code kenne ich nicht"
      text="Tippfehler? Frag deine Lehrkraft nach dem aktuellen Code oder scanne den QR noch einmal." />;
  }
  if (gast.expired) return <GuestExpired gameIcon="🏁" onRejoin={gast.rejoin} />;

  if (!auth && !gast.session && gaesteErlaubt === false) {
    return <Hinweis icon="🔒" title="Gäste sind hier nicht freigeschaltet"
      text="Melde dich mit deinem Zugang an — oder bitte deine Lehrkraft, Gäste für dieses Rennen zu erlauben." />;
  }

  if (!auth && !gast.session && gaesteErlaubt === null) {
    return <Hinweis icon="⏳" title="Einen Moment" text="Der Code wird geprüft." />;
  }

  if (teilnehmerId === null) {
    return (
      <PlayerIdentityForm
        gameCode={code}
        gameIcon="🏁"
        gameTitle={rennen ? `Wettschreiben — ${rennen.title}` : "Wettschreiben"}
        error={beitrittsfehler}
        submitting={tritt}
        onJoin={name => beitreten(name)}
      />
    );
  }

  if (!rennen) return <Hinweis icon="⏳" title="Einen Moment" text="Das Rennen wird geladen." />;

  if (rennen.modus === "wortregen") {
    return (
      <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-4xl mx-auto w-full">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-black tracking-tight flex-1">🌧️ {rennen.title}</h1>
          <span className="text-xs text-muted">
            {status === "lobby" && "warten auf den Start …"}
            {status === "laeuft" && "los!"}
            {status === "fertig" && "Rennen beendet"}
          </span>
        </div>
        <StartCountdown bis={losUm} />
        <Wortregen
          zeigeFinger
          woerter={regenWoerter}
          quelle={rennen.title}
          rennen={{ seed: rennen.code, status, onStand: onRegenStand }}
        />
        <Rennbahn laeufer={laeufer} laenge={0} ich={teilnehmerId} punkte />
      </div>
    );
  }

  const w = werte(stand, performance.now());
  const soll = erwartet(stand);
  const naechste = status === "laeuft" && soll !== undefined ? zeichenZuTaste(soll) : undefined;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-4xl mx-auto w-full">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-black tracking-tight flex-1">🏁 {rennen.title}</h1>
        <span className="text-xs text-muted">
          {status === "lobby" && "warten auf den Start …"}
          {status === "laeuft" && "los!"}
          {status === "fertig" && "Rennen beendet"}
        </span>
      </div>

      <div
        {...feldProps}
        aria-label="Renntext tippen"
        className="relative outline-hidden rounded-2xl border border-line bg-surface p-4 sm:p-6
          focus:border-accent cursor-text"
      >
        <p className="font-mono text-lg sm:text-xl leading-relaxed whitespace-pre-wrap wrap-break-word">
          {rennen.text.split("").map((c, i) => {
            const erledigt = i < stand.pos;
            const aktuell = i === stand.pos && status === "laeuft";
            return (
              <span
                key={i}
                data-index={i}
                data-aktuell={aktuell || undefined}
                className={erledigt ? "text-ok" : aktuell ? "rounded-xs" : "text-muted"}
                style={aktuell ? { background: verfehlt ? "var(--red)" : "var(--accent)", color: "var(--bg)" } : undefined}
              >
                {c}
              </span>
            );
          })}
        </p>

        {status === "lobby" && (
          <div className="absolute inset-0 rounded-2xl bg-surface/90 flex items-center justify-center text-sm">
            Gleich geht es los — Finger auf die Grundstellung.
          </div>
        )}
        {status === "laeuft" && !fokus && <Klickhinweis />}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Wert label="Anschläge/Min" wert={String(w.anschlaegeProMinute)} farbe="var(--accent)" />
        <Wert label="Fehlerquote" wert={`${Math.round(w.fehlerquote * 100)} %`}
          farbe={w.fehlerquote > 0.05 ? "var(--red-text)" : "var(--green-text)"} />
        <Wert label="Zeit" wert={`${w.dauer.toFixed(0)} s`} />
      </div>

      <Rennbahn laeufer={laeufer} laenge={rennen.text.length} ich={teilnehmerId} />
      <StartCountdown bis={losUm} />

      <Tastatur naechste={naechste} gedrueckt={gedrueckt} zeigeFinger />
    </div>
  );
}
