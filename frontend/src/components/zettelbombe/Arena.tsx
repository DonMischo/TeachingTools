"use client";
/**
 * Zettelbombe, Lehrkraft: die laufende Runde. Fragen auswickeln, wer sich
 * meldet aufrufen, vorgelesene Antworten bestätigen oder als falsch
 * markieren, Flags der Klasse aufheben, Fragen überspringen.
 *
 * Der Server kennt die Wahrheit: »✓ passt« oder »✗ passt nicht« ist ein
 * Hinweis, entschieden wird mit den Knöpfen. Eine Antwort, die nicht zur
 * Frage gehört, lässt sich nicht als richtig bestätigen.
 */
import { MathText } from "@/components/MathText";
import type { Satz, Stand } from "@/lib/zettelbombe/typen";
import type { ZettelRaum } from "./useZettelRaum";

const STATUS = { offen: "⏳", geloest: "✅", uebersprungen: "⏭" } as const;

export function Arena({ raum, satz, onVorlagen }: { raum: ZettelRaum; satz: Satz | null; onVorlagen: () => void }) {
  const s = raum.stand;
  if (!raum.verbunden && !s) return <p className="card p-6 text-center text-muted">⏳ Verbinde mit dem Raum …</p>;
  const laeuft = !!s && ["wickeln", "frage", "vorlesen"].includes(s.phase);
  const l = s?.leiter;

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-48">
          <div className="font-black">{s?.satz ? `💣 ${s.satz.titel}` : "Noch keine Vorlage gewählt"}</div>
          <div className="text-xs text-muted">
            {s?.satz ? `${s.satz.anzahl} Paare` : satz ? "Wird übertragen …" : "Unter »📂 Vorlagen« eine Vorlage in die Zettelbombe laden."}
            {" · "}{s?.wartende ?? 0} in der Sitzung
          </div>
        </div>
        {!s?.satz && <button className="btn-secondary" onClick={onVorlagen}>📂 Vorlage wählen</button>}
        {s?.satz && !laeuft && (
          <button className="btn-primary" disabled={!s.wartende} onClick={s.phase === "ende" ? raum.neu : raum.start}
            title={s.wartende ? undefined : "Erst muss jemand in der Sitzung sein"}>
            {s.phase === "ende" ? "🔄 Neue Runde" : "▶ Zettelbombe starten"}
          </button>
        )}
        {laeuft && <button className="btn-danger" onClick={() => { if (confirm("Die Runde jetzt beenden?")) raum.beenden(); }}>⏹ Beenden</button>}
      </div>

      {raum.fehler && <p role="alert" className="text-sm text-bad">{raum.fehler}</p>}

      {s?.phase === "lobby" && s.satz && (
        <p className="card p-4 text-muted">Sobald alle in der Sitzung sind (QR-Code über »📱 Zum Mitmachen«), startest du die Runde. Jede Person bekommt dann eine Antwort.</p>
      )}

      {s && laeuft && (
        <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
          <div className="flex flex-col gap-3">
            <Fortschritt s={s} />
            {s.phase === "wickeln" && (
              <div className="card p-6 text-center flex flex-col items-center gap-2">
                <div className="text-5xl" aria-hidden>🧻</div>
                <p className="font-bold">{s.wickler ? `${s.wickler.name} darf auswickeln.` : "Die nächste Frage ist zugewickelt."}</p>
                <button className="btn-primary" onClick={raum.auswickeln}>📜 Selbst auswickeln</button>
              </div>
            )}
            {(s.phase === "frage" || s.phase === "vorlesen") && <FrageKarte s={s} raum={raum} />}
          </div>
          <Beteiligte s={s} raum={raum} />
        </div>
      )}

      {s?.phase === "ende" && (
        <div className="card p-6 text-center flex flex-col gap-1">
          <div className="text-5xl" aria-hidden>🎉</div>
          <h2 className="text-xl font-black">Runde beendet</h2>
          <p className="text-muted">{s.geloest} von {s.gesamt} Fragen gelöst{s.uebersprungen ? `, ${s.uebersprungen} übersprungen` : ""}.</p>
        </div>
      )}

      {l && s && s.phase !== "lobby" && (
        <details className="card p-4" open={s.phase === "ende"}>
          <summary className="font-black cursor-pointer">Alle Fragen dieser Runde</summary>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {l.fragen.map((f, i) => (
              <li key={f.id} className="flex gap-2">
                <span aria-hidden>{STATUS[f.status]}</span>
                <span className="flex-1"><b>{i + 1}.</b> {f.frage} <span className="text-muted">→ {f.antwort}</span></span>
                <span className="text-muted">{f.von?.name ?? "—"}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Fortschritt({ s }: { s: Stand }) {
  const fertig = s.geloest + s.uebersprungen;
  return (
    <div className="flex items-center gap-3 text-sm text-muted">
      <div className="flex-1 h-2 rounded-full bg-surface-hover overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={s.gesamt} aria-valuenow={fertig}>
        <div className="h-full bg-accent" style={{ width: `${s.gesamt ? (100 * fertig) / s.gesamt : 0}%` }} />
      </div>
      <span>{fertig} von {s.gesamt}</span>
    </div>
  );
}

function FrageKarte({ s, raum }: { s: Stand; raum: ZettelRaum }) {
  const l = s.leiter;
  return (
    <div className="card p-5 flex flex-col gap-3">
      <div className="text-xs font-bold uppercase tracking-wide text-muted">Frage {s.nr} von {s.gesamt}</div>
      <MathText text={s.frage ?? ""} className="text-2xl font-black" />
      {l?.loesung && <div className="text-sm text-muted">Gesucht: <b>{l.loesung}</b></div>}

      {s.phase === "vorlesen" && s.sprecher && (
        <div className="rounded-xl border border-line-active p-3 flex flex-col gap-2">
          <div className="text-sm text-muted">{s.sprecher.name} liest vor:</div>
          <MathText text={`»${s.antwort ?? ""}«`} className="text-xl font-bold" />
          {l?.passt != null && (
            <div className={`text-sm font-bold ${l.passt ? "text-ok" : "text-bad"}`}>
              {l.passt ? "✓ Die Antwort passt zur Frage." : "✗ Die Antwort gehört zu einer anderen Frage."}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={l?.passt === false} onClick={raum.richtig}>✓ Richtig</button>
            <button className="btn-danger" onClick={raum.falsch}>🚩 Falsch</button>
          </div>
        </div>
      )}

      {s.phase === "frage" && (
        <p className="text-sm text-muted">{s.meldungen.length ? `${s.meldungen.length} gemeldet.` : "Warte auf eine Meldung …"}</p>
      )}
      {l?.flagAufheben && (
        <div className="rounded-xl border border-line p-3 flex flex-wrap items-center gap-2 text-sm">
          <span>🚩 Die Klasse hat eine passende Antwort geflaggt.</span>
          <button className="chip chip-on" onClick={raum.aufheben}>↩ Flag aufheben — war richtig</button>
        </div>
      )}
      <div><button className="chip" onClick={raum.ueberspringen}>⏭ Frage überspringen</button></div>
    </div>
  );
}

function Beteiligte({ s, raum }: { s: Stand; raum: ZettelRaum }) {
  return (
    <div className="flex flex-col gap-3">
      {s.meldungen.length > 0 && (
        <div className="card p-3 flex flex-col gap-1">
          <div className="font-black text-sm">🙋 In der Reihe</div>
          {s.meldungen.map(m => (
            <div key={m.key} className="flex items-center gap-2 text-sm">
              <span className="flex-1">{m.name}</span>
              <button className="chip" onClick={() => raum.aufrufen(m.key)}>Aufrufen</button>
            </div>
          ))}
        </div>
      )}
      <div className="card p-3 flex flex-col gap-1">
        <div className="font-black text-sm">Klasse</div>
        {!s.leute?.length && <p className="text-sm text-muted">Noch niemand da.</p>}
        {s.leute?.map(p => (
          <div key={p.key} className={`flex items-center gap-2 text-sm ${p.da ? "" : "opacity-50"}`}>
            <span className="flex-1 truncate">
              {s.sprecher?.key === p.key ? "🎤 " : s.meldungen.some(m => m.key === p.key) ? "🙋 " : ""}{p.name}
            </span>
            {p.stats && (
              <span className="text-xs text-muted whitespace-nowrap">
                {p.stats.geloest ? "✅" : p.stats.karte ? "⏳" : "—"}
                {p.stats.falsch > 0 ? ` · 🚩${p.stats.falsch}` : ""}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
