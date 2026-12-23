/** Beide Vorhersagen: erst festlegen, dann jagen. */
import { useState } from "react";
import type { Gleich, Warum, Wie } from "@/lib/auslese/spiel";
import type { Genom } from "@/lib/auslese/werte";
import { Schaukasten } from "./Schaukasten";

export const WIE: Record<Wie, string> = {
  bunt: "So bunt gemischt wie jetzt",
  aehnlicher: "Der Rinde ähnlicher",
  auffaelliger: "Auffälliger als jetzt",
};
export const WARUM: Record<Warum, string> = {
  wollen: "Die Falter merken, dass sie gejagt werden, und ändern ihr Aussehen",
  nachwuchs: "Manche Falter bekommen Nachwuchs, andere nicht",
  zufall: "Das ist reiner Zufall",
};
export const GLEICH: Record<Gleich, string> = {
  schwerer: "Sie sind immer schwerer zu finden",
  bleibt: "Sie bleiben, wie sie sind",
  auffaelliger: "Sie werden auffälliger",
};

/** Breit in zwei Spalten: Kasten und Fragen sind dann zusammen zu sehen. */
const KARTE = "card p-4 sm:p-6 grid gap-6 lg:grid-cols-2 lg:gap-10";

function Wahl<T extends string>({ name, frage, texte, wert, onWahl }: {
  name: string; frage: string; texte: Record<T, string>; wert: T | null; onWahl: (w: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2 max-w-2xl">
      <legend className="font-bold mb-2">{frage}</legend>
      {(Object.keys(texte) as T[]).map(k => (
        <label key={k}
          className={`flex items-center gap-3 min-h-11 px-3 py-2 rounded-xl border cursor-pointer ${wert === k ? "border-accent bg-accent/15" : "border-line"}`}>
          <input type="radio" name={name} checked={wert === k} onChange={() => onWahl(k)} />
          <span>{texte[k]}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Los({ bereit, onLos }: { bereit: boolean; onLos: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn-primary min-h-11" disabled={!bereit} onClick={onLos}>
        Festlegen und losfliegen
      </button>
      <span className="text-sm text-muted">Danach kannst du nichts mehr ändern.</span>
    </div>
  );
}

export function Vorhersage({ pop, onFestlegen }: { pop: Genom[]; onFestlegen: (wie: Wie, warum: Warum) => void }) {
  const [wie, setWie] = useState<Wie | null>(null);
  const [warum, setWarum] = useState<Warum | null>(null);
  return (
    <section className={KARTE}>
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-black">Erst vorhersagen, dann jagen</h2>
        <p className="max-w-2xl">
          Diese zwölf Falter leben auf einer Baumrinde. Du jagst sie acht Generationen lang. Zwischen den Jagden
          bekommen sie Nachwuchs.
        </p>
        <div className="max-w-2xl"><Schaukasten pop={pop} /></div>
        <h3 className="font-bold mt-2">So jagst du</h3>
        <p className="max-w-2xl">Tippe jeden Falter an, den du siehst. Nach knapp drei Sekunden fliegst du weiter.</p>
        <p className="max-w-2xl">Wildes Tippen bringt nichts: Nach drei schnellen Fehlgriffen bist du kurz gesperrt.</p>
      </div>
      <div className="flex flex-col gap-6">
        <Wahl name="wie" frage="Wie sehen die Falter nach 8 Generationen aus?" texte={WIE} wert={wie} onWahl={setWie} />
        <Wahl name="warum" frage="Was ist deiner Meinung nach der Grund?" texte={WARUM} wert={warum} onWahl={setWarum} />
        <Los bereit={wie !== null && warum !== null} onLos={() => onFestlegen(wie!, warum!)} />
      </div>
    </section>
  );
}

export function VorhersageGleich({ pop, onFestlegen }: { pop: Genom[]; onFestlegen: (tipp: Gleich) => void }) {
  const [tipp, setTipp] = useState<Gleich | null>(null);
  return (
    <section className={KARTE}>
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-black">Zweite Runde: Alle gleich</h2>
        <p className="max-w-2xl">
          Zwölf Falter mit genau denselben Genen, und Mutationen sind abgeschaltet. Du jagst wieder, diesmal vier
          Generationen lang.
        </p>
        <div className="max-w-2xl"><Schaukasten pop={pop} /></div>
      </div>
      <div className="flex flex-col gap-6">
        <Wahl name="gleich" frage="Was passiert mit den Faltern?" texte={GLEICH} wert={tipp} onWahl={setTipp} />
        <Los bereit={tipp !== null} onLos={() => onFestlegen(tipp!)} />
      </div>
    </section>
  );
}
