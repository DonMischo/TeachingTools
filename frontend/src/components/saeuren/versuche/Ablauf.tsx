"use client";
/** Der gemeinsame Rahmen: vorhersagen, zusehen, Beobachtung wählen, erklären. */
import { useState, type ComponentType } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import type { Frage, Versuch, VersuchId } from "@/lib/saeuren/versuche";
import Ammonium from "./Ammonium";
import Kalk from "./Kalk";
import Lauge from "./Lauge";
import Metall from "./Metall";
import Rauch from "./Rauch";
import Regeln from "./Regeln";
import Schwefel from "./Schwefel";
import type { SzeneProps } from "./teile";
import Verduennen from "./Verduennen";

const SZENEN: Record<VersuchId, ComponentType<SzeneProps>> = {
  metall: Metall, kalk: Kalk, schwefel: Schwefel, lauge: Lauge, verduennen: Verduennen, rauch: Rauch, ammonium: Ammonium,
};

function Optionen({ frage, gewaehlt, richtig, gesperrt, waehle }: {
  frage: Frage; gewaehlt: number | null; richtig?: number; gesperrt: boolean; waehle: (i: number) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-bold mb-2">{frage.text}</legend>
      {frage.optionen.map((o, i) => (
        <button key={o} type="button" disabled={gesperrt} aria-pressed={gewaehlt === i} onClick={() => waehle(i)}
          className={`w-full rounded-xl border px-3 py-2 text-left text-sm ${gewaehlt === i ? "border-accent bg-accent/10 font-bold" : gesperrt ? "border-line text-muted" : "border-line hover:border-line-active"}`}>
          {o}
          {richtig !== undefined && gewaehlt === i && (i === richtig ? " ✓" : " ✗")}
        </button>
      ))}
    </fieldset>
  );
}

export default function Ablauf({ versuch, geschafft }: { versuch: Versuch; geschafft: () => void }) {
  const [vid, setVid] = useState(versuch.varianten[0].id);
  const [auswahl, setAuswahl] = useState(versuch.auswahl?.optionen[0].id ?? "");
  const [vorhersage, setVorhersage] = useState<number | null>(null);
  const [fertig, setFertig] = useState<{ richtig?: number } | null>(null);
  const [antwort, setAntwort] = useState<number | null>(null);
  const melden = useSimMelden();
  const v = versuch.varianten.find(x => x.id === vid)!;
  const Szene = SZENEN[versuch.id];
  const richtig = fertig?.richtig ?? v.beobachtung.richtig;
  const geloest = antwort !== null && antwort === richtig;

  const neu = () => { setVorhersage(null); setFertig(null); setAntwort(null); };
  const sage = (i: number) => {
    setVorhersage(i);
    melden.erkundet(`Vorhersage ${versuch.titel} (${v.name}): ${v.vorhersage.optionen[i]}`);
  };
  const beantworte = (i: number) => {
    setAntwort(i);
    melden.geloest("versuch", i === richtig, `${versuch.titel} (${v.name}): ${v.beobachtung.optionen[i]}`);
    if (i === richtig && versuch.id !== "verduennen") geschafft();
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-bold">{versuch.frage}</p>
      {versuch.varianten.length > 1 && (
        <div role="group" aria-label={versuch.varianteTitel} className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">{versuch.varianteTitel}:</span>
          {versuch.varianten.map(x => (
            <button key={x.id} type="button" aria-pressed={x.id === vid} className={x.id === vid ? "chip chip-on" : "chip"}
              onClick={() => { setVid(x.id); neu(); }}>{x.name}</button>
          ))}
        </div>
      )}
      {versuch.auswahl && (
        <div role="group" aria-label={versuch.auswahl.titel} className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">{versuch.auswahl.titel}:</span>
          {versuch.auswahl.optionen.map(x => (
            <button key={x.id} type="button" aria-pressed={x.id === auswahl} className={x.id === auswahl ? "chip chip-on" : "chip"}
              onClick={() => { setAuswahl(x.id); setFertig(null); setAntwort(null); }}>{x.name}</button>
          ))}
        </div>
      )}
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-rows-[auto_1fr]">
        <div className="card order-2 flex min-w-0 flex-col gap-2 p-3 lg:order-none lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Szene key={`${vid}-${auswahl}`} variante={vid} auswahl={auswahl} bereit={vorhersage !== null}
            onFertig={r => setFertig({ richtig: r })} />
        </div>
        <section className="card order-1 min-w-0 p-4 lg:order-none lg:col-start-2 lg:row-start-1" aria-label="Vorhersage">
          <Optionen frage={v.vorhersage} gewaehlt={vorhersage} gesperrt={vorhersage !== null} waehle={sage} />
        </section>
        <div className="order-3 flex min-w-0 flex-col gap-3 lg:order-none lg:col-start-2 lg:row-start-2">
          {fertig && vorhersage !== null && (
            <section className="card p-4 flex flex-col gap-2" aria-label="Beobachtung">
              <Optionen frage={v.beobachtung} gewaehlt={antwort} richtig={antwort === null ? undefined : richtig} gesperrt={geloest} waehle={beantworte} />
              {antwort !== null && !geloest && <p role="status" className="text-sm text-bad">Noch nicht. Schau dir den Versuch noch einmal an und wähle neu.</p>}
              <Tipp text={antwort !== null && !geloest ? v.tipp : null} titel="✋ Noch nicht" />
            </section>
          )}
          {geloest && vorhersage !== null && (
            <section className="card p-4 flex flex-col gap-2" aria-label="Erklärung">
              <h3 className="font-bold text-ok">Erklärung</h3>
              <p className="text-sm text-muted">
                {vorhersage === v.vorhersage.richtig
                  ? "Deine Vorhersage ist eingetreten."
                  : `Vermutet hattest du: »${v.vorhersage.optionen[vorhersage]}«. Beobachtet wurde: »${v.vorhersage.optionen[v.vorhersage.richtig]}«.`}
              </p>
              <p>{v.erklaerung}</p>
              {v.gleichungen.map(g => (
                <div key={g.formel} className="rounded-lg border border-line p-2">
                  <p className="text-sm">{g.wort}</p>
                  <p className="font-bold text-accent break-words">{g.formel}</p>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      {geloest && versuch.id === "verduennen" && <Regeln onGeschafft={geschafft} />}
    </div>
  );
}
