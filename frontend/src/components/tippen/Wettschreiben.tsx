"use client";
/**
 * Wettschreiben — die Host-Ansicht: Rennen anlegen, Code/QR zeigen, starten,
 * zusehen.
 *
 * Der Host sitzt bewusst im Werkzeug selbst statt auf einer eigenen Seite: die
 * Lehrkraft hat den Text schon gewählt, wenn sie hierher wechselt. Der zuletzt
 * angelegte Code liegt in localStorage — ein versehentliches Neuladen soll
 * nicht das laufende Rennen der Klasse verlieren.
 */
import { useCallback, useEffect, useState } from "react";
import { useAvailability } from "@/hooks/useAvailability";
import { api, type WettschreibenRennen, type WettschreibenModus } from "@/lib/api";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import { type Lektion } from "@/lib/tippen/lektionen";
import { wortvorrat } from "@/lib/tippen/wortregen";
import { JoinQR } from "@/components/JoinQR";
import { GuestAccessToggle } from "@/components/GuestAccessToggle";
import { useLanUrl } from "@/hooks/useLanUrl";
import { Rennbahn, type Laeufer } from "@/components/tippen/Rennbahn";
import { StartCountdown } from "@/components/tippen/StartCountdown";

const SPEICHER = "hp_wettschreiben_code";

export default function Wettschreiben({ texte }: { texte: Lektion[] }) {
  const { can, ready } = useAvailability();
  const [auswahl, setAuswahl] = useState(0);
  const [modus, setModus] = useState<WettschreibenModus>("text");
  const [rennen, setRennen] = useState<WettschreibenRennen | null>(null);
  const [laeufer, setLaeufer] = useState<Laeufer[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(false);
  // Derselbe Countdown wie bei den Schreibenden, für den Beamer.
  const [losUm, setLosUm] = useState<number | null>(null);
  useEffect(() => {
    if (rennen?.start_in_ms) setLosUm(Date.now() + rennen.start_in_ms);
  }, [rennen?.start_in_ms]);

  const beitrittsUrl = useLanUrl(rennen ? `/play/wettschreiben/${rennen.code}` : "");

  // Ein Rennen von vorhin wieder aufnehmen, falls die Seite neu geladen wurde.
  useEffect(() => {
    if (ready && !can("tippen", "host")) return;
    const code = localStorage.getItem(SPEICHER);
    if (!code) return;
    api.wettschreiben
      .lesen(code)
      .then(r => { if (r.status !== "fertig") setRennen(r); else localStorage.removeItem(SPEICHER); })
      .catch(() => localStorage.removeItem(SPEICHER));
  }, [ready]);  // eslint-disable-line react-hooks/exhaustive-deps

  // Host-Socket: liefert den Stand aller Mitschreiber.
  useLiveSocket(rennen ? `/api/wettschreiben/${rennen.code}/ws?role=teacher` : null, m => {
    if (m.typ === "stand") setLaeufer(m.teilnehmer);
  });

  const anlegen = useCallback(async () => {
    setLaedt(true);
    setFehler(null);
    try {
      const { titel, text } = texte[auswahl];
      // Im Wortregen regnen die Wörter des Textes — als Vorrat, nicht als Folge.
      const vorrat = modus === "wortregen" ? wortvorrat(text).join(" ") : text;
      if (!vorrat) throw new Error("In diesem Text stehen keine Wörter.");
      const neu = await api.wettschreiben.anlegen(titel, vorrat, modus);
      localStorage.setItem(SPEICHER, neu.code);
      setRennen(neu);
      setLaeufer([]);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Das Rennen ließ sich nicht anlegen.");
    } finally {
      setLaedt(false);
    }
  }, [texte, auswahl, modus]);

  async function starten() {
    if (!rennen) return;
    try {
      // Den Start an alle schickt der Server selbst
      setRennen(await api.wettschreiben.starten(rennen.code));
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Start nicht möglich.");
    }
  }

  async function beenden() {
    if (!rennen) return;
    try {
      setRennen(await api.wettschreiben.beenden(rennen.code));
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Beenden nicht möglich.");
    }
  }

  function verwerfen() {
    localStorage.removeItem(SPEICHER);
    setRennen(null);
    setLaeufer([]);
  }

  // Ein Rennen legt an, wer hosten darf. Schüler sehen den Reiter auch — für
  // sie ist der Weg der Code der Lehrkraft, nicht eine Fehlermeldung vom Server.
  if (ready && !can("tippen", "host")) {
    return (
      <div className="card p-6 text-center">
        <div className="text-4xl mb-2">🏁</div>
        <p className="text-sm text-muted max-w-md mx-auto leading-relaxed">
          Ein Rennen startet deine Lehrkraft. Du bekommst dann einen Code oder einen QR-Code
          zum Scannen — darüber kommst du an den Start.
        </p>
      </div>
    );
  }

  if (!rennen) {
    return (
      <div className="card flex flex-col gap-4 p-6">
        <div>
          <div className="text-lg font-black">🏁 Wettschreiben</div>
          <p className="text-sm text-muted mt-1 max-w-lg">
            Alle tippen denselben Text, die Balken laufen nebeneinander. Du legst das Rennen an,
            teilst Code oder QR und startest, wenn alle da sind. Im Wortregen fallen bei allen
            dieselben Wörter aus dem Text, es zählen die Punkte, bis die Leben weg sind.
          </p>
        </div>

        <div role="radiogroup" aria-label="Art des Rennens" className="flex flex-wrap gap-2">
          {([["text", "⌨️ Text abtippen"], ["wortregen", "🌧️ Wortregen"]] as const).map(([id, label]) => (
            <button
              key={id}
              role="radio"
              aria-checked={modus === id}
              onClick={() => setModus(id)}
              className={
                "text-sm rounded-lg px-3 py-1.5 border transition-colors " +
                (modus === id ? "border-accent text-accent font-bold" : "border-line hover:border-accent")
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Text für das Rennen"
            value={auswahl}
            onChange={e => setAuswahl(Number(e.target.value))}
            className="text-sm bg-page border border-line rounded-lg px-3 py-1.5"
          >
            {texte.map((t, i) => (
              <option key={t.id} value={i}>
                {t.titel} ({modus === "wortregen" ? `${wortvorrat(t.text).length} Wörter` : `${t.text.length} Zeichen`})
              </option>
            ))}
          </select>
          <button
            onClick={anlegen}
            disabled={laedt}
            className="border border-accent text-accent rounded-lg px-4 py-1.5 text-sm font-bold disabled:opacity-50"
          >
            {laedt ? "…" : "Rennen anlegen"}
          </button>
        </div>

        {fehler && <p className="text-sm text-bad">{fehler}</p>}
      </div>
    );
  }

  const imZiel = laeufer.filter(l => l.dauer_ms !== null).length;
  const regen = rennen.modus === "wortregen";

  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start gap-4">
        <JoinQR url={beitrittsUrl} size={110} />
        <div className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-widest text-muted">Code</span>
          <span className="text-3xl font-black tracking-[0.2em] text-accent">{rennen.code}</span>
          <span className="text-sm text-muted">
            {regen
              ? `🌧️ Wortregen · ${rennen.title} · ${wortvorrat(rennen.text).length} Wörter`
              : `${rennen.title} · ${rennen.text.length} Zeichen`}
          </span>
          <GuestAccessToggle tool="wettschreiben" code={rennen.code} />
        </div>

        <div className="flex-1" />

        <div className="flex flex-col gap-2 items-end">
          {rennen.status === "lobby" && (
            <button
              onClick={starten}
              className="border border-accent text-accent rounded-lg px-4 py-2 text-sm font-bold"
            >
              ▶ Start
            </button>
          )}
          {rennen.status === "laeuft" && (
            <button
              onClick={beenden}
              className="border border-line rounded-lg px-4 py-2 text-sm hover:border-bad"
            >
              ⏹ Beenden
            </button>
          )}
          {rennen.status === "fertig" && (
            <button
              onClick={verwerfen}
              className="border border-line rounded-lg px-4 py-2 text-sm hover:border-accent"
            >
              Neues Rennen
            </button>
          )}
          <span className="text-xs text-muted">
            {rennen.status === "lobby" && `${laeufer.length} warten`}
            {rennen.status === "laeuft" && `${imZiel} von ${laeufer.length} ${regen ? "raus" : "im Ziel"}`}
            {rennen.status === "fertig" && "gelaufen"}
          </span>
        </div>
      </div>

      {fehler && <p className="text-sm text-bad">{fehler}</p>}

      <Rennbahn laeufer={laeufer} laenge={rennen.text.length} punkte={regen} />
      <StartCountdown bis={losUm} />
    </div>
  );
}
