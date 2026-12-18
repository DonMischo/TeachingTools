"use client";
/**
 * Spiel »Wer sendet, wer zahlt?«: zwölf Medienkarten zweimal sortieren, erst
 * nach rezeptiv/interaktiv, dann danach, woher das Geld kommt. Die Regeln
 * stehen in lib/medien/sender.ts; hier ist nur die Oberfläche.
 */
import { useEffect, useState } from "react";
import {
  KARTEN, PROFI_FEHLER, PUNKTE_MAX, RUNDEN, fehlerZahl, karte, lege, naechsteRunde, neuesSpiel, punkte,
  rundeFertig, sofortRichtig, spielFertig, sterne, type Spiel,
} from "@/lib/medien/sender";
import { useErprobt } from "@/lib/medien/erprobt";
import { Tipp } from "@/components/begleiterin/Tipp";
import { krabbeln } from "@/lib/krabbler";
import SoGehts from "./SoGehts";

export default function WerSendet() {
  const erprobt = useErprobt();
  // Erst nach dem Laden mischen: Das Server-Rendern kennt keinen Zufall.
  const [s, setS] = useState<Spiel>(() => neuesSpiel(() => 0));
  useEffect(() => { setS(neuesSpiel()); }, []);

  const nr = RUNDEN.findIndex(r => r.id === s.runde);
  const runde = RUNDEN[nr];
  const oben = s.stapel.length ? karte(s.stapel[0])! : null;
  const zuletzt = s.zuletzt && karte(s.zuletzt.karte);

  const waehle = (fach: string) => {
    const neu = lege(s, fach);
    if (neu === s || !neu.zuletzt) return;
    if (!neu.zuletzt.richtig) krabbeln({ info: `${oben!.icon} ${oben!.name}\n\n${neu.zuletzt.text}` });
    setS(neu);
    if (spielFertig(neu)) {
      erprobt("sender");
      if (fehlerZahl(neu) <= PROFI_FEHLER) erprobt("sender-profi");
    }
  };

  if (spielFertig(s)) {
    const fehler = fehlerZahl(s), anzahl = sterne(fehler);
    return (
      <div className="flex flex-col gap-4 max-w-3xl">
        <div className="card p-6 flex flex-col items-center gap-3 text-center">
          <div className="text-5xl">{"⭐".repeat(anzahl) || "🐌"}</div>
          <h3 className="text-2xl font-black">{punkte(s)} von {PUNKTE_MAX} beim ersten Versuch richtig</h3>
          <p className="text-muted">
            {anzahl === 3 ? "Du durchschaust, wer hinter einem Medium steckt und wer dafür zahlt." : anzahl === 2 ? "Gut sortiert! Ein paar Karten sind noch einmal zurückgekommen." : "Geschafft. Schau dir unten an, wohin jede Karte gehört, und versuch es noch einmal."}
          </p>
          <p className="text-sm">
            {RUNDEN.map(r => `${r.titel} ${sofortRichtig(s, r.id)} von ${KARTEN.length}`).join(" · ")}
          </p>
          <button className="btn-primary" onClick={() => setS(neuesSpiel())}>Noch einmal</button>
        </div>
        <section className="card p-4 flex flex-col gap-2">
          <h3 className="font-black">📋 Alle Karten auf einen Blick</h3>
          <ul className="flex flex-col gap-1.5 text-sm">
            {KARTEN.map(k => {
              const n = RUNDEN[0].faecher.find(f => f.id === k.nutzung)!, g = RUNDEN[1].faecher.find(f => f.id === k.geld)!;
              return (
                <li key={k.id} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-bold"><span aria-hidden>{k.icon}</span> {k.name}</span>
                  <span className="text-muted">{n.icon} {n.name} · {g.icon} {g.name}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    );
  }

  if (rundeFertig(s)) {
    return (
      <div className="card p-6 flex flex-col items-center gap-3 text-center max-w-3xl">
        <div className="text-5xl">🎉</div>
        <h3 className="text-2xl font-black">Runde 1 geschafft: {sofortRichtig(s, "nutzung")} von {KARTEN.length} beim ersten Versuch</h3>
        <p className="text-muted max-w-xl">
          Rezeptiv heißt: Du nimmst nur auf. Interaktiv heißt: Du machst mit, und es kommt etwas zurück.
          Jetzt kommen dieselben Karten noch einmal. Diesmal geht es ums Geld.
        </p>
        <button className="btn-primary" onClick={() => setS(naechsteRunde(s))}>Runde 2: Wer zahlt? ›</button>
      </div>
    );
  }

  const neu = nr === 0 && !s.zuletzt;
  return (
    <div className="flex flex-col gap-4 max-w-3xl">
      {neu && (
        <SoGehts ziel="Sortier zwölf Medien zweimal: erst danach, wie du sie benutzt, dann danach, wer dafür zahlt."
          schritte={[
            "Lies die Karte. Im Text steckt ein Hinweis.",
            "Tipp auf das Fach, in das die Karte gehört.",
            "Falsch? Die Karte kommt mit einer Erklärung zurück unter den Stapel.",
            "Nach Runde 1 kommen dieselben Karten noch einmal: Wer zahlt?",
          ]}
          punkte={`Jede Karte, die beim ersten Versuch richtig liegt, gibt einen Punkt (höchstens ${PUNKTE_MAX}). Fürs Durchspielen und für höchstens ${PROFI_FEHLER} Fehler gibt es je einen Erfolg.`} />
      )}
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted">Runde {nr + 1} von {RUNDEN.length}: <b className="text-fg">{runde.titel}</b></span>
        <span className="font-black whitespace-nowrap">🃏 noch {s.stapel.length} · ↩️ {fehlerZahl(s)}</span>
      </div>

      {oben && (
        <div className="card p-5 border-2 border-accent flex items-start gap-4" data-testid="karte" data-karte={oben.id}>
          <span className="text-5xl leading-none" aria-hidden>{oben.icon}</span>
          <div className="flex flex-col gap-1">
            <h3 className="text-xl font-black">{oben.name}</h3>
            <p>{oben.text}</p>
            <p className="text-sm text-muted">{runde.frage}</p>
          </div>
        </div>
      )}

      <div className={`grid gap-3 ${runde.faecher.length > 2 ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-2"}`}>
        {runde.faecher.map(f => {
          const drin = KARTEN.filter(k => s.gelegt[s.runde][k.id] === f.id);
          return (
            <button key={f.id} onClick={() => waehle(f.id)} data-fach={f.id}
              className="rounded-2xl border-2 border-line bg-surface p-3 flex flex-col items-center gap-1 text-center transition-all hover:border-accent hover:-translate-y-0.5">
              <span className="text-4xl" aria-hidden>{f.icon}</span>
              <span className="font-black">{f.name}</span>
              <span className="text-xs text-muted">{f.text}</span>
              <span className="mt-1 flex flex-wrap justify-center gap-1 min-h-7" aria-label={`${drin.length} Karten in diesem Fach`}>
                {drin.map(k => <span key={k.id} className="rounded-md bg-ok/10 border border-ok/40 px-1 text-lg leading-7" title={k.name} aria-hidden>{k.icon}</span>)}
              </span>
            </button>
          );
        })}
      </div>

      {s.zuletzt && zuletzt && (s.zuletzt.richtig ? (
        <p className="card p-3 text-sm border border-ok/40"><b className="text-ok">✅ Richtig!</b> <b>{zuletzt.name}:</b> {s.zuletzt.text}</p>
      ) : (
        <Tipp text={`${zuletzt.name}: ${s.zuletzt.text}`} titel="↩️ Die Karte kommt zurück">
          <p className="card p-3 text-sm border border-bad/40"><b className="text-bad">↩️ Die Karte kommt zurück.</b> <b>{zuletzt.name}:</b> {s.zuletzt.text}</p>
        </Tipp>
      ))}
    </div>
  );
}
