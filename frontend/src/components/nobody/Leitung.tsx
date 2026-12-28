"use client";
/**
 * Die Ansicht der Lehrkraft. Sie steht meist auf dem Beamer, deshalb zeigt sie von sich aus keine Namen und nicht,
 * wer stumm ist. »Nur für mich« gehört auf ein zweites Gerät mit demselben Konto und derselben Sitzung.
 */
import { useState } from "react";
import { uhr, wurmZahl, zellName, type Buehne, type NobodyLive } from "@/lib/nobody/live";
import { Netz } from "./Netz";
import { WurmBuehne } from "./WurmBuehne";

function Lichter({ zeiten, ziel }: { zeiten: number[]; ziel: number }) {
  return (
    <span className="flex items-center gap-2 text-sm">
      <span aria-hidden="true" className="text-accent text-lg">{"●".repeat(Math.min(zeiten.length, 12))}{"○".repeat(Math.max(0, ziel - zeiten.length))}</span>
      <span className="text-muted">{zeiten.length} von {ziel} Lichtern</span>
      {zeiten.length >= ziel && <span className="text-ok font-bold">✔ geschafft</span>}
    </span>
  );
}

function NurFuerMich({ live }: { live: NobodyLive }) {
  const [offen, setOffen] = useState(false);
  return (
    <section className="card p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-secondary" aria-expanded={offen} onClick={() => setOffen(!offen)}>
          {offen ? "🔒 Wieder verbergen" : "🔒 Nur für mich: wer ist welche Zelle?"}
        </button>
        <p className="text-sm text-muted">Nicht auf dem Beamer öffnen. Am besten auf einem zweiten Gerät, dort dieselbe Sitzung wählen.</p>
      </div>
      {offen && (live.leitung?.leute.length ? (
        <ul className="flex flex-col divide-y divide-line">
          {live.leitung.leute.map(p => (
            <li key={p.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <span className="font-bold min-w-32">{p.name}</span>
              <span className="text-muted">{p.zellen.map(z => `Wurm ${z.wurm + 1}, ${zellName(z.zelle, !!live.leitung!.netze[z.wurm]?.spiegel)}`).join(" · ") || "noch keine Zelle"}</span>
              {!p.da ? <span className="text-warn">nicht verbunden</span> : p.ersetzt && !p.stumm && <span className="text-warn">reagiert nicht, Automatik spielt</span>}
              <button type="button" className="chip ml-auto" aria-pressed={p.stumm} onClick={() => live.sende("stumm", { key: p.key, an: !p.stumm })}>
                {p.stumm ? "Wieder mitspielen lassen" : "Stummschalten"}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm">Noch niemand da.</p>)}
      {offen && <p className="text-xs text-muted">Wer stumm ist, merkt nichts davon: Das Handy leuchtet weiter, aber eine Automatik spielt für die Person.</p>}
    </section>
  );
}

export function Leitung({ b, live }: { b: Buehne; live: NobodyLive }) {
  const [namen, setNamen] = useState(false);
  const n = b.spieler;

  if (b.phase === "lobby") {
    return (
      <div className="flex flex-col gap-4">
        <section className="card nb-dunkel p-8 flex flex-col items-center gap-3 text-center">
          <p className="text-6xl font-black tabular-nums">{n}</p>
          <p>{n === 1 ? "Person ist da" : "Leute sind da"}{n > 0 && `, das ergibt ${wurmZahl(n) === 1 ? "einen Wurm" : `${wurmZahl(n)} Würmer`}`}.</p>
          <p className="text-xl font-bold max-w-xl">»Ihr seid ein Teil davon. Tippt, wenn ihr denkt, dass es richtig ist. Geredet wird nicht.«</p>
          <button type="button" className="btn-primary" disabled={n === 0} onClick={() => live.sende("start")}>▶ Fünf Minuten starten</button>
          {n > 0 && n < 4 && <p className="nb-leise text-sm">Ab vier Leuten ist jede Zelle besetzt. Bis dahin spielt eine Automatik die freien Zellen, zum Ausprobieren.</p>}
        </section>
        <NurFuerMich live={live} />
      </div>
    );
  }

  const ende = b.phase === "ende";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-3xl font-black tabular-nums">{ende ? "Ende" : uhr(b.rest)}</span>
        {b.phase === "pause" && <span className="text-warn font-bold">Pause</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          {b.phase === "laeuft" && <button type="button" className="btn-secondary" onClick={() => live.sende("pause")}>⏸ Pause</button>}
          {b.phase === "pause" && <button type="button" className="btn-primary" onClick={() => live.sende("weiter")}>▶ Weiter</button>}
          {!ende && <button type="button" className="btn-secondary" onClick={() => live.sende("ende")}>Beenden</button>}
          {ende && <button type="button" className="btn-secondary" aria-pressed={namen} onClick={() => setNamen(!namen)}>{namen ? "Namen verbergen" : "Namen zeigen"}</button>}
          {ende && <button type="button" className="btn-primary" onClick={() => live.sende("lobby")}>Neue Runde</button>}
        </div>
      </div>
      {ende && (
        <p className="text-sm max-w-3xl">
          So hat sich jeder Wurm verdrahtet. Je dicker die Linie, desto öfter wurde ein Signal beantwortet; farbige Linien sind Gewohnheiten und feuern von selbst.
          Gestrichelt ist die stille Zelle: Sie hält einen Muskel an.
        </p>
      )}
      <div className={`grid gap-4 ${b.wuermer.length === 1 ? "max-w-5xl w-full mx-auto" : b.wuermer.length === 2 ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3"}`}>
        {b.wuermer.map((w, i) => (
          <section key={i} className="card p-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-black">Wurm {i + 1}</h2><Lichter zeiten={w.zeiten} ziel={b.ziel} /></div>
            {ende
              ? live.leitung?.netze[i] && <Netz netz={live.leitung.netze[i]} nr={i} leute={namen ? live.leitung.leute : undefined} />
              : <WurmBuehne wurm={w} name={`Wurm ${i + 1}`} />}
            {ende && w.zeiten.length > 0 && <p className="text-sm text-muted">Bis zum Licht: {w.zeiten.map(z => `${z} s`).join(", ")}</p>}
          </section>
        ))}
      </div>
      <NurFuerMich live={live} />
    </div>
  );
}
