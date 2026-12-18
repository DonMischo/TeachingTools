"use client";
/** Blatt »😈 Teufelslehre«: Du bist Lehrling in der Abteilung für Missverständnisse und stiftest Chaos, um zu sehen, was Chats verlieren. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { FAELLE } from "@/lib/hoellenpost/faelle";
import { angeboteneTricks, besterTrick, drama, entdeckteKanaele, fall as fallMit, rang } from "@/lib/hoellenpost/regeln";
import { KANAELE, OBERTEUFEL, SCHWEFELBERT, kanal, trick } from "@/lib/hoellenpost/tricks";
import type { Fall, TrickId } from "@/lib/hoellenpost/typen";
import { Buehne, FallWahl, Handy, Meter, type BlattProps } from "./bausteine";

function FallAnsicht({ fall, schaffe, erledigt }: { fall: Fall; schaffe: (id: string) => void; erledigt: boolean }) {
  const melden = useSimMelden();
  const [aktuell, setAktuell] = useState<TrickId | null>(null);
  const [versuche, setVersuche] = useState(0);
  const bester = besterTrick(fall);
  const angebot = angeboteneTricks(fall);

  const waehle = (t: TrickId) => {
    const ok = t === bester;
    setAktuell(t);
    setVersuche(v => v + 1);
    melden.geloest(`stoeren-${fall.id}`, ok, `${fall.titel}: ${trick(t).name}`);
    if (ok) schaffe(`stoeren-${fall.id}`);
  };

  const d = aktuell ? drama(fall, aktuell) : 0;
  const treffer = aktuell === bester;
  const sprueche = SCHWEFELBERT[d];
  const spruch = aktuell ? sprueche[versuche % sprueche.length] : null;
  const info = aktuell ? fall.tricks[aktuell]! : null;

  return (
    <div className="hoe-raster">
      <Handy fall={fall} text={info ? info.ankunft : fall.nachricht} zustand={aktuell ? "kaputt" : "normal"} animKey={`${fall.id}-${aktuell ?? "heil"}-${versuche}`} />
      <div className="flex flex-col gap-3">
        <div className="hoe-karte">
          <p className="hoe-leise font-bold">Was {fall.von} wirklich meint</p>
          <p>{fall.lage}</p>
        </div>

        <div className="hoe-karte">
          <p className="font-black mb-2">🧰 Deine Werkzeugkiste. Mit welchem Trick wird es am schlimmsten?</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {angebot.map(t => {
              const tr = trick(t);
              return (
                <button key={t} type="button" className="hoe-knopf" aria-pressed={aktuell === t} onClick={() => waehle(t)}>
                  <span className="font-black">{tr.icon} {tr.name}</span>
                  <span className="hoe-leise block">{tr.kurz}</span>
                </button>
              );
            })}
          </div>
        </div>

        {info && aktuell && (
          <div className="hoe-karte flex flex-col gap-2" aria-live="polite">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-black">Drama:</span>
              <Meter n={d} art="flamme" label="Drama" />
            </div>
            <p className="hoe-gedanke" key={`${fall.id}-${aktuell}-${versuche}`}>💭 {info.deutung}</p>
            <p><b>{OBERTEUFEL}:</b> {spruch}</p>
            {treffer
              ? <p className="font-black">🔥 Fall gelöst! Das war der schlimmste Trick.</p>
              : <p className="hoe-leise">Da geht mehr. Probiere einen anderen Trick.</p>}
          </div>
        )}

        {aktuell && (
          <div className="hoe-karte flex flex-col gap-1">
            <p className="font-black">📁 Die Akte</p>
            <p>Fehlte im Chat: {kanal(trick(aktuell).fehlt).icon} <b>{kanal(trick(aktuell).fehlt).name}</b>. {kanal(trick(aktuell).fehlt).imChat}</p>
            <p><b>Im direkten Gespräch:</b> {fall.direkt}</p>
          </div>
        )}
        {erledigt && !aktuell && <p className="hoe-leise">✅ Diesen Fall hast du schon gelöst. Probiere die anderen Tricks aus, wenn du magst.</p>}
      </div>
    </div>
  );
}

export default function Hoelle({ stand, schaffe }: BlattProps) {
  const geloest = stand.geloest ?? [];
  const [fallId, setFallId] = useState<string | null>(null);
  const gewaehlt = fallId ? fallMit(fallId) ?? null : null;
  const faelleGeloest = FAELLE.filter(f => geloest.includes(`stoeren-${f.id}`)).map(f => f.id);
  const r = rang(faelleGeloest.length);
  const da = entdeckteKanaele(faelleGeloest);

  return (
    <>
      <Buehne art="hoelle" label="Abteilung für Missverständnisse">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div>
            <h2 className="text-xl font-black">😈 Abteilung für Missverständnisse</h2>
            <p className="max-w-prose">
              »Willkommen, Lehrling. Hier machen wir aus harmlosen Nachrichten ein Drama. Such dir einen Fall aus, wähle einen Trick,
              und mach das größte Chaos daraus.« <i>({OBERTEUFEL})</i>
            </p>
          </div>
          <p className="hoe-karte text-center" aria-label="Dein Rang">
            <span className="text-3xl block">{r.icon}</span>
            <b>{r.titel}</b>
            <span className="hoe-leise block">{faelleGeloest.length} von {FAELLE.length} Fällen{r.naechster ? `, nächster Rang ab ${r.naechster.ab}` : ""}</span>
          </p>
        </div>
        <FallWahl faelle={FAELLE} gewaehlt={fallId} geloest={geloest} vorsilbe="stoeren" onWahl={setFallId} />
        {gewaehlt
          ? <FallAnsicht key={gewaehlt.id} fall={gewaehlt} schaffe={schaffe} erledigt={geloest.includes(`stoeren-${gewaehlt.id}`)} />
          : <p className="hoe-leise">Wähle oben einen Fall.</p>}
      </Buehne>

      <section className="card p-4 flex flex-col gap-2 overflow-x-auto" aria-label="Gespräch gegen Chat">
        <h3 className="font-black">🗣️ Gespräch gegen Chat</h3>
        <p className="text-sm text-muted">Jeder gelöste Fall zeigt, was ein Chat verlieren kann. So füllt sich die Tabelle.</p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b border-line"><th className="py-1 pr-3">Was fehlt?</th><th className="pr-3">Im Gespräch</th><th>Im Chat</th></tr>
          </thead>
          <tbody>
            {KANAELE.map(k => {
              const offen = da.includes(k.id);
              return (
                <tr key={k.id} className="border-b border-line/50 align-top" data-offen={offen ? "1" : "0"}>
                  <th className="py-1 pr-3 text-left font-bold">{offen ? `${k.icon} ${k.name}` : "???"}</th>
                  <td className="pr-3 py-1">{offen ? k.imGespraech : "???"}</td>
                  <td className="py-1">{offen ? k.imChat : "???"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
