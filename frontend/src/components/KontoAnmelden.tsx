"use client";
/**
 * Anmelden mit eigenem Zugang, direkt beim Beitritt über QR-Code oder Code.
 *
 * Auf den /play-Seiten gibt es für Unangemeldete keine Seitenleiste und damit
 * keinen anderen Weg zum Login. Wer hier mit seinem Konto (z. B. »5bgt« aus
 * »Klasse anlegen«) hineinkommt, tritt nicht als Gast bei: Stand und
 * Ergebnisse hängen am Konto und kommen auf jedem Gerät wieder.
 *
 * Nach dem Anmelden aktualisiert der AuthContext `auth`; die Beitrittsseite
 * zeigt dann von selbst den angemeldeten Namen bzw. das Werkzeug.
 */
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

function fehlerText(e: unknown): string {
  const msg = e instanceof Error ? e.message : "";
  try {
    const detail = JSON.parse(msg)?.detail;
    if (typeof detail === "string" && /zu viele|too many|gesperrt|code/i.test(detail)) return detail;
  } catch { /* kein JSON */ }
  if (/429/.test(msg)) return "Zu viele Versuche. Bitte warte kurz.";
  return "Benutzername oder Passwort stimmt nicht.";
}

export function KontoAnmelden({ dunkel = false, autoFocus = true, onAngemeldet }: {
  /** Auf dem dunklen Beitritts-Hintergrund (PlayerIdentityForm) statt auf einer Karte */
  dunkel?: boolean;
  autoFocus?: boolean;
  onAngemeldet?: () => void;
}) {
  const { login } = useAuth();
  const [benutzer, setBenutzer] = useState("");
  const [passwort, setPasswort] = useState("");
  const [zeigen, setZeigen] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  /** Das Konto hat Zwei-Faktor und dieser Rechner ist (noch) nicht gemerkt. */
  const [codeNoetig, setCodeNoetig] = useState(false);
  const [code, setCode] = useState("");
  const [merken, setMerken] = useState(true);

  async function anmelden(e: React.FormEvent) {
    e.preventDefault();
    const name = benutzer.trim();
    if (!name || !passwort || laeuft || (codeNoetig && !code.trim())) return;
    setLaeuft(true);
    setFehler(null);
    try {
      if (codeNoetig) await login(name, passwort, { code: code.trim(), remember: merken });
      else await login(name, passwort);
      setPasswort("");
      setCode("");
      setCodeNoetig(false);
      onAngemeldet?.();
    } catch (err) {
      if (err instanceof Error && err.message.includes("totp_required")) setCodeNoetig(true);
      else setFehler(fehlerText(err));
    } finally {
      setLaeuft(false);
    }
  }

  const feld = dunkel
    ? "w-full rounded-xl px-4 py-3 text-center text-lg font-semibold outline-hidden border border-white/20 bg-white/10 text-white placeholder-white/40 focus:border-indigo-400"
    : "input text-center text-base py-2.5";

  return (
    <form onSubmit={anmelden} className="flex flex-col gap-3" aria-label="Mit Zugang anmelden">
      <input
        className={`${feld} font-mono`}
        placeholder="Benutzername"
        aria-label="Benutzername"
        autoFocus={autoFocus}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={benutzer}
        onChange={e => { setBenutzer(e.target.value); setCodeNoetig(false); setCode(""); }}
      />
      <div className="relative">
        <input
          className={`${feld} font-mono pr-12`}
          type={zeigen ? "text" : "password"}
          placeholder="Passwort"
          aria-label="Passwort"
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={passwort}
          onChange={e => setPasswort(e.target.value)}
        />
        <button type="button" onClick={() => setZeigen(z => !z)}
          aria-label={zeigen ? "Passwort verbergen" : "Passwort zeigen"} aria-pressed={zeigen}
          className={`absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-sm rounded-lg ${
            dunkel ? "text-white/60 hover:text-white" : "text-muted hover:text-fg"}`}>
          {zeigen ? "🙈" : "👁"}
        </button>
      </div>
      {codeNoetig && (
        <>
          <input
            className={`${feld} font-mono`}
            placeholder="Code aus der App"
            aria-label="Code aus der App"
            autoFocus
            autoComplete="one-time-code"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={code}
            onChange={e => setCode(e.target.value)}
          />
          <label className={`flex items-center justify-center gap-2 text-sm ${dunkel ? "text-white/70" : "text-muted"}`}>
            <input type="checkbox" checked={merken} onChange={e => setMerken(e.target.checked)}
              className="accent-accent w-4 h-4" />
            Diesen Rechner 4 Wochen merken
          </label>
        </>
      )}
      {fehler && (
        <p role="alert" className={dunkel
          ? "text-red-300 text-sm text-center bg-red-400/10 rounded-xl px-3 py-2"
          : "text-bad text-sm text-center"}>{fehler}</p>
      )}
      <button type="submit" disabled={!benutzer.trim() || !passwort || laeuft || (codeNoetig && !code.trim())}
        className={dunkel
          ? "w-full py-3 rounded-xl font-bold text-white disabled:opacity-40 transition-opacity hover:opacity-90"
          : "btn-primary w-full py-2.5"}
        style={dunkel ? { background: "linear-gradient(135deg, #6366f1, #8b5cf6)" } : undefined}>
        {laeuft ? "Melde an …" : "Anmelden"}
      </button>
    </form>
  );
}
