"use client";
/**
 * Zettelbombe auf dem Gerät der Lernenden: der eigene Zettel (die Antwort),
 * die offene Frage, »Melden«, beim Vorlesen »Falsch« flaggen und, wer zuletzt
 * richtig war, »Frage auswickeln«.
 *
 * `KnallduellSpieler`-Muster: baut die Verbindung selbst und meldet den
 * Stand an das Dashboard.
 */
import type { ReactNode } from "react";
import { MathText } from "@/components/MathText";
import { useMeinStand } from "@/hooks/useMeinStand";
import { standAus } from "@/lib/zettelbombe/sitzung";
import type { Stand } from "@/lib/zettelbombe/typen";
import { useZettelRaum, type ZettelRaum, type ZettelZugang } from "./useZettelRaum";

export function ZettelSpieler({ zugang }: { zugang: ZettelZugang }) {
  const raum = useZettelRaum(zugang);
  const s = raum.stand;
  const aktuell = !s || s.phase === "lobby" ? "wartet auf den Start"
    : s.phase === "vorlesen" ? (s.ich.sprecher ? "liest vor" : "hört zu")
    : s.phase === "ende" ? "fertig" : s.phase === "frage" ? "Frage offen" : "wartet auf die nächste Frage";
  useMeinStand({ code: zugang.code, token: zugang.token ?? null },
    raum.stats ? (standAus(raum.stats, raum.log) as unknown as Record<string, unknown>) : null,
    aktuell, s?.phase === "ende");

  if (raum.abgewiesen) {
    return (
      <div className="card p-6 text-center">
        <div className="text-4xl mb-2">🚪</div>
        <p className="font-bold">{raum.abgewiesen === 4003 ? "Diese Sitzung ist geschlossen." : "Keine Verbindung zur Zettelbombe möglich."}</p>
        <p className="text-sm text-muted">Frag deine Lehrkraft nach dem aktuellen Code.</p>
      </div>
    );
  }
  if (!raum.verbunden && !s) return <p className="card p-6 text-center text-muted">⏳ Verbinde mit der Zettelbombe …</p>;
  if (!s) return null;
  return <SpielerAnsicht raum={raum} s={s} />;
}

function Karte({ children, ton = "" }: { children: ReactNode; ton?: string }) {
  return <div className={`card p-5 flex flex-col items-center gap-3 text-center ${ton}`}>{children}</div>;
}

function SpielerAnsicht({ raum, s }: { raum: ZettelRaum; s: Stand }) {
  const { ich } = s;
  const fortschritt = s.gesamt ? `${s.geloest + s.uebersprungen} von ${s.gesamt} Fragen erledigt` : null;

  return (
    <div className="flex flex-col gap-3 max-w-2xl mx-auto w-full">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>💣 {s.satz?.titel ?? "Zettelbombe"}</span>
        {fortschritt && <span>{fortschritt}</span>}
      </div>

      {s.phase === "lobby" && (
        <Karte>
          <div className="text-6xl animate-pulse" aria-hidden>⏳</div>
          <h2 className="text-2xl font-black">Warte auf den Start</h2>
          <p className="text-muted">Gleich bekommst du einen Zettel mit einer Antwort. Wenn deine Antwort zur Frage passt, meldest du dich.</p>
        </Karte>
      )}

      {s.phase === "wickeln" && (
        <Karte>
          <div className="text-6xl" aria-hidden>🧻</div>
          {ich.darfWickeln ? (
            <>
              <h2 className="text-2xl font-black">Du bist dran!</h2>
              <p className="text-muted">Wickle die nächste Frage ab und lies sie laut vor.</p>
              <button className="btn-primary text-lg px-6 py-3" onClick={raum.auswickeln}>📜 Nächste Frage auswickeln</button>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-black">Die nächste Frage ist noch zugewickelt</h2>
              <p className="text-muted">{s.wickler ? `${s.wickler.name} wickelt gleich aus.` : "Die Lehrkraft wickelt gleich aus."}</p>
            </>
          )}
        </Karte>
      )}

      {(s.phase === "frage" || s.phase === "vorlesen") && (
        <Karte>
          <div className="text-xs font-bold uppercase tracking-wide text-muted">Frage {s.nr} von {s.gesamt}</div>
          <MathText text={s.frage ?? ""} className="text-2xl font-black" />
        </Karte>
      )}

      {s.phase === "frage" && (
        <Karte>
          {ich.gesperrt ? (
            <p className="font-bold text-bad">Deine Antwort war schon falsch. Jemand anderes ist dran.</p>
          ) : ich.gemeldet ? (
            <>
              <p className="font-bold">🙋 Du hast dich gemeldet.</p>
              <button className="btn-secondary" onClick={raum.zurueck}>Doch nicht</button>
            </>
          ) : (
            <>
              <button className="btn-primary text-2xl px-10 py-5" disabled={!ich.darfMelden} onClick={raum.melden}>🙋 Melden</button>
              <p className="text-sm text-muted">Melde dich, wenn deine Antwort zu dieser Frage passt.</p>
            </>
          )}
          {s.meldungen.length > 0 && <p className="text-sm text-muted">{s.meldungen.length} haben sich gemeldet.</p>}
        </Karte>
      )}

      {s.phase === "vorlesen" && (
        <Karte ton="border-line-active">
          <div className="text-sm text-muted">{ich.sprecher ? "Du liest vor" : `${s.sprecher?.name ?? "Jemand"} liest vor`}</div>
          <MathText text={`»${s.antwort ?? ""}«`} className="text-2xl font-black" />
          {ich.sprecher ? (
            <p className="text-sm text-muted">Lies deine Antwort laut vor. Die anderen prüfen, ob sie passt.</p>
          ) : (
            <button className="btn-danger text-lg px-6 py-3" disabled={!ich.darfFlaggen} onClick={raum.flag}>🚩 Das ist falsch</button>
          )}
          {!ich.sprecher && ich.darfMelden && (
            <button className="chip" onClick={raum.melden} title="Falls diese Antwort doch nicht richtig ist: schon einmal anstellen">🙋 Ich melde mich auch</button>
          )}
          {!ich.sprecher && ich.gemeldet && <p className="text-sm text-muted">Du stehst in der Reihe.</p>}
        </Karte>
      )}

      {s.phase === "ende" && (
        <Karte>
          <div className="text-6xl" aria-hidden>🎉</div>
          <h2 className="text-2xl font-black">Geschafft!</h2>
          <p className="text-muted">{s.geloest} von {s.gesamt} Fragen gelöst{s.uebersprungen ? `, ${s.uebersprungen} übersprungen` : ""}.</p>
        </Karte>
      )}

      {s.phase !== "lobby" && (
        <div className="card p-4 flex flex-col gap-1">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">Dein Zettel</div>
          {ich.karte ? (
            <>
              <MathText text={ich.karte} className="text-lg font-bold" />
              <div className="text-xs text-muted">
                {ich.kartenStatus === "geloest" ? "✅ Gelöst — gut gemacht." : ich.kartenStatus === "uebersprungen" ? "⏭ Übersprungen." : "Noch nicht dran."}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">Du hast diesmal keinen Zettel. Hör gut zu und flagge Falsches.</p>
          )}
        </div>
      )}
      {raum.fehler && <p role="alert" className="text-sm text-bad text-center">{raum.fehler}</p>}
    </div>
  );
}
