"use client";
/** Blatt »⚖️ Himmelstor«: Du verhörst eine Chat-App, sortierst, wem jede Regel nützt, und sprichst dann dein Urteil. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { Tipp } from "@/components/begleiterin/Tipp";
import { APPS, JUGENDSCHUTZ_HINWEIS } from "@/lib/hoellenpost/apps";
import type { App, Nutzen, Urteil } from "@/lib/hoellenpost/typen";
import { Buehne, type BlattProps } from "./bausteine";

const NUTZEN: { id: Nutzen; label: string; icon: string }[] = [
  { id: "dir", label: "nützt mir", icon: "👤" },
  { id: "firma", label: "nützt der Firma", icon: "🏢" },
  { id: "beiden", label: "nützt beiden", icon: "🤝" },
];

const URTEILE: { id: Urteil; label: string; icon: string }[] = [
  { id: "himmel", label: "Himmel", icon: "😇" },
  { id: "fegefeuer", label: "Fegefeuer", icon: "🔥" },
  { id: "hoelle", label: "Hölle", icon: "😈" },
];

const HINWEIS = "Noch nicht ganz. Frag dich: Wer hat etwas davon, dass es so ist, du, die Firma oder ihr beide?";

function Verhoer({ app, stand, setStand, schaffe }: { app: App } & BlattProps) {
  const melden = useSimMelden();
  const fertig = (stand.geloest ?? []).includes(`tor-${app.id}`);
  const [offen, setOffen] = useState<string[]>(fertig ? app.fakten.map(f => f.id) : []);
  const [sortiert, setSortiert] = useState<string[]>(fertig ? app.fakten.map(f => f.id) : []);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [urteil, setUrteil] = useState<Urteil | null>(stand.urteile?.[app.id]?.urteil ?? null);
  const [grund, setGrund] = useState<string>(stand.urteile?.[app.id]?.fakt ?? app.fakten[0].id);
  const alle = sortiert.length === app.fakten.length;

  const sortiere = (faktId: string, nutzen: Nutzen) => {
    const f = app.fakten.find(x => x.id === faktId)!;
    if (f.nuetzt !== nutzen) {
      setHinweis(HINWEIS);
      melden.geloest(`tor-${app.id}`, false, `${app.name}: ${f.frage}`);
      return;
    }
    setHinweis(null);
    const neu = sortiert.includes(faktId) ? sortiert : [...sortiert, faktId];
    setSortiert(neu);
    if (neu.length === app.fakten.length && !fertig) {
      melden.geloest(`tor-${app.id}`, true, `${app.name}: alles sortiert`);
      schaffe(`tor-${app.id}`);
    }
  };

  const spreche = () => {
    if (!urteil) return;
    setStand(s => ({ ...s, urteile: { ...(s.urteile ?? {}), [app.id]: { urteil, fakt: grund } } }));
  };
  const gespeichert = stand.urteile?.[app.id];

  return (
    <div className="flex flex-col gap-3">
      <div className="hoe-karte">
        <p className="font-black text-lg">{app.icon} {app.name}</p>
        <p className="hoe-leise">»{app.spruch}« Stelle Fragen. Zu jeder Antwort entscheidest du: Wem nützt das?</p>
        <div className="grid gap-2 sm:grid-cols-3 mt-2">
          {app.fakten.map(f => (
            <button key={f.id} type="button" className="hoe-knopf" aria-pressed={offen.includes(f.id)} onClick={() => setOffen(o => (o.includes(f.id) ? o : [...o, f.id]))}>
              {sortiert.includes(f.id) ? "✅" : "❔"} {f.frage}
            </button>
          ))}
        </div>
      </div>

      {app.fakten.filter(f => offen.includes(f.id)).map(f => {
        const ok = sortiert.includes(f.id);
        const richtig = NUTZEN.find(n => n.id === f.nuetzt)!;
        return (
          <div key={f.id} className="hoe-karte flex flex-col gap-2" data-fakt={f.id}>
            <p><b>{f.frage}</b> {f.text}</p>
            {ok ? (
              <p className="font-black">{richtig.icon} Richtig: {richtig.label}. <span className="font-normal">{f.warum}</span></p>
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label={`Wem nützt das? ${f.frage}`}>
                {NUTZEN.map(n => (
                  <button key={n.id} type="button" className="hoe-knopf !w-auto" onClick={() => sortiere(f.id, n.id)}>{n.icon} {n.label}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <Tipp text={hinweis} titel="✋ Noch nicht">
        {hinweis && <p className="hoe-hinweis">✋ {hinweis}</p>}
      </Tipp>

      {alle && (
        <div className="hoe-karte flex flex-col gap-2">
          <p className="font-black">⚖️ Dein Urteil über {app.name}</p>
          <p className="hoe-leise">Das ist deine Meinung. Es gibt kein Richtig oder Falsch.</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Urteil">
            {URTEILE.map(u => (
              <button key={u.id} type="button" className="hoe-knopf !w-auto" aria-pressed={urteil === u.id} onClick={() => setUrteil(u.id)}>{u.icon} {u.label}</button>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-bold">Das ist mein Grund:</span>
            <select className="input" value={grund} onChange={e => setGrund(e.target.value)} aria-label="Grund für das Urteil">
              {app.fakten.map(f => <option key={f.id} value={f.id}>{f.frage}</option>)}
            </select>
          </label>
          <div><button type="button" className="btn-primary" disabled={!urteil} onClick={spreche}>🔨 Urteil sprechen</button></div>
          {gespeichert && (
            <p aria-live="polite">Dein Urteil: <b>{URTEILE.find(u => u.id === gespeichert.urteil)!.icon} {URTEILE.find(u => u.id === gespeichert.urteil)!.label}</b>, wegen »{app.fakten.find(f => f.id === gespeichert.fakt)?.frage}«.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function Tor(props: BlattProps) {
  const { stand } = props;
  const [appId, setAppId] = useState<string | null>(null);
  const gewaehlt = APPS.find(a => a.id === appId) ?? null;
  const geloest = stand.geloest ?? [];

  return (
    <Buehne art="tor" label="Himmelstor">
      <div className="flex items-center gap-3">
        <span className="hoe-waage" aria-hidden="true">⚖️</span>
        <div>
          <h2 className="text-xl font-black">Das Himmelstor</h2>
          <p className="max-w-prose">»Wer hier hinein will, wird verhört. Auch Apps.« Zwischen Hölle und Himmel entscheidest du, welche App durchs Tor darf.</p>
        </div>
      </div>
      <p className="hoe-karte text-sm">ℹ️ {JUGENDSCHUTZ_HINWEIS}</p>
      <div className="hoe-wahl">
        {APPS.map(a => {
          const u = stand.urteile?.[a.id];
          const urteil = u ? URTEILE.find(x => x.id === u.urteil) : null;
          return (
            <button key={a.id} type="button" className="hoe-knopf" aria-pressed={appId === a.id} onClick={() => setAppId(a.id)}>
              <span className="font-black">{geloest.includes(`tor-${a.id}`) ? "✅" : a.icon} {a.name}</span>
              <span className="hoe-leise block">{a.spruch}</span>
              {urteil && <span className="hoe-stempel mt-1" aria-label={`Stempel: ${urteil.label}`}>{urteil.icon} {urteil.label}</span>}
            </button>
          );
        })}
      </div>
      {gewaehlt ? <Verhoer key={gewaehlt.id} app={gewaehlt} {...props} /> : <p className="hoe-leise">Wähle eine App für das Verhör.</p>}
    </Buehne>
  );
}
