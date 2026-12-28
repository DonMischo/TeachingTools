"use client";
/** Der gemeinsame Rahmen: vermuten, starten, beobachten, erklären, Grenzen des Modells. */
import { useState, type ComponentType } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import type { Frage, Versuch, VersuchId } from "@/lib/klima/versuche";
import Dehnung from "./Dehnung";
import Dosen from "./Dosen";
import Eis from "./Eis";
import Kerze from "./Kerze";
import Scheiben from "./Scheiben";
import Schraeg from "./Schraeg";
import type { SzeneProps } from "./teile";

const SZENEN: Record<VersuchId, ComponentType<SzeneProps>> = {
  dosen: Dosen, kerze: Kerze, eis: Eis, dehnung: Dehnung, scheiben: Scheiben, schraeg: Schraeg,
};

function Optionen({ frage, gewaehlt, waehle }: { frage: Frage; gewaehlt: number | null; waehle: (i: number) => void }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 font-bold">{frage.text}</legend>
      {frage.optionen.map((o, i) => (
        <button key={o} type="button" aria-pressed={gewaehlt === i} onClick={() => waehle(i)}
          className={`w-full rounded-xl border px-3 py-2 text-left text-sm ${gewaehlt === i ? "border-accent bg-accent/10 font-bold" : "border-line hover:border-line-active"}`}>
          {o}
        </button>
      ))}
    </fieldset>
  );
}

export default function Ablauf({ versuch, geschafft }: { versuch: Versuch; geschafft: () => void }) {
  const [vermutung, setVermutung] = useState<number | null>(null);
  const [lauf, setLauf] = useState(0);
  const [fertig, setFertig] = useState(false);
  const [antwort, setAntwort] = useState<number | null>(null);
  const melden = useSimMelden();
  const Szene = SZENEN[versuch.id];
  const { vorhersage, beobachtung } = versuch;
  const geloest = antwort === beobachtung.richtig;

  const ende = () => {
    if (fertig) return;
    setFertig(true);
    melden.erkundet(`Versuch: ${versuch.titel}`, "versuche");
  };
  const beantworte = (i: number) => {
    setAntwort(i);
    const ok = i === beobachtung.richtig;
    melden.geloest("versuch", ok, `${versuch.titel}: ${beobachtung.optionen[i]}`);
    if (ok) geschafft();
  };

  return (
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className={`card min-w-0 p-3 lg:order-1 ${lauf ? "order-1" : "order-2"}`}>
        <Szene key={lauf} an={lauf > 0} onFertig={ende} />
      </div>
      <div className={`flex min-w-0 flex-col gap-3 lg:order-2 ${lauf ? "order-2" : "order-1"}`}>
        <section className="card flex flex-col gap-3 p-4" aria-label="Vermutung">
          {!geloest && <p className="text-sm">{versuch.aufbau}</p>}
          {!geloest && (
            <div data-lexi="vermutung">
              {lauf === 0
                ? <Optionen frage={vorhersage} gewaehlt={vermutung} waehle={setVermutung} />
                : <p className="text-sm text-muted">Deine Vermutung: »{vorhersage.optionen[vermutung!]}«</p>}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" data-lexi="starten" className={lauf ? "btn-secondary" : "btn-primary"} disabled={vermutung === null}
              onClick={() => setLauf(lauf + 1)}>{lauf ? "↻ Noch einmal" : "▶ Versuch starten"}</button>
            {vermutung === null && <span className="text-sm text-muted">Gib zuerst deine Vermutung ab.</span>}
          </div>
        </section>
        {fertig && !geloest && (
          <section className="card flex flex-col gap-2 p-4" aria-label="Beobachtung" data-lexi="beobachtung">
            <Optionen frage={beobachtung} gewaehlt={antwort} waehle={beantworte} />
            {antwort !== null && <p role="status" className="text-sm text-bad">Schau noch einmal hin und wähle neu.</p>}
            <Tipp text={antwort !== null ? versuch.tipp : null} titel="✋ Noch nicht" />
          </section>
        )}
        {geloest && (
          <>
            <section className="card flex flex-col gap-2 p-4" aria-label="Erklärung">
              <p className="rounded-lg border border-line p-2 text-sm">
                Vermutet: »{vorhersage.optionen[vermutung!]}«<br />
                Beobachtet: <b>»{beobachtung.optionen[beobachtung.richtig]}«</b>
              </p>
              <h3 className="font-bold text-ok">Erklärung</h3>
              {versuch.erklaerung.map(a => <p key={a} className="text-sm">{a}</p>)}
            </section>
            <section className="card flex flex-col gap-2 p-4" aria-label="Grenzen des Modells" data-lexi="grenzen">
              <h3 className="font-bold">Was zeigt das Modell, was nicht?</h3>
              <ul className="flex flex-col gap-1 text-sm">
                {versuch.stimmt.map(s => <li key={s}><span className="font-bold text-ok">✔ stimmt überein:</span> {s}</li>)}
                {versuch.anders.map(s => <li key={s}><span className="font-bold text-bad">✘ in Wirklichkeit anders:</span> {s}</li>)}
              </ul>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
