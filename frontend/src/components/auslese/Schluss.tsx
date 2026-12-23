/** Ende: Ohne Unterschiede richtet die Auslese nichts aus. */
import type { Spiel } from "@/lib/auslese/spiel";
import { Fangkurve } from "./Pause";
import type { Rinde } from "./useRinde";
import { Urteil, Vergleich } from "./Vergleich";
import { GLEICH } from "./Vorhersage";

const DREI = [
  ["Unterschiede", "Nicht alle sehen gleich aus."],
  ["Vererbung", "Kinder ähneln ihren Eltern."],
  ["Ungleicher Nachwuchs", "Manche bekommen mehr Kinder als andere."],
];

export function Schluss({ s, rinde, onNochmal }: { s: Spiel; rinde: Rinde | null; onNochmal: () => void }) {
  const { gejagt } = s.runde2;
  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-lg font-black">Vier Generationen gejagt, und nichts ist passiert</h2>
      <Vergleich rinde={rinde} seed={s.seed} bilder={[
        { titel: "Am Anfang", pop: gejagt[0] },
        { titel: "Nach 4 Generationen, von dir gejagt", pop: gejagt[gejagt.length - 1] },
      ]} />

      <div className="grid gap-6 items-start lg:grid-cols-2">
        <section className="card p-4 sm:p-6 flex flex-col gap-3">
          <h3 className="text-lg font-black">Warum?</h3>
          <p>
            Du hast genauso ausgelesen wie in der ersten Runde. Aber alle Falter waren gleich. Egal, wer Nachwuchs
            bekam: Die Kinder sahen wieder genauso aus.
          </p>
          <Urteil gesagt={GLEICH[s.gleichTipp!]} richtig={s.gleichTipp === "bleibt"} />
        </section>

        <section className="card p-4 sm:p-6 flex flex-col gap-3">
          <h3 className="text-lg font-black">Beide Runden</h3>
          <Fangkurve s={s} />
          <p>Schwankt deine Kurve bei »Alle gleich«, liegt das an dir und an den Plätzen. An den Faltern liegt es nicht.</p>
        </section>
      </div>

      <section className="card p-4 sm:p-6 flex flex-col gap-3">
        <h3 className="text-lg font-black">Auslese braucht drei Dinge</h3>
        <ul className="grid gap-3 sm:grid-cols-3">
          {DREI.map(([titel, text]) => (
            <li key={titel} className="rounded-xl border border-line p-3 flex flex-col gap-1"><strong>{titel}</strong>{text}</li>
          ))}
        </ul>
        <p className="max-w-2xl">Fehlt eines davon, ändert sich die Gruppe nicht in eine bestimmte Richtung.</p>
      </section>

      <section className="card p-4 sm:p-6 flex flex-col gap-2">
        <h3 className="text-lg font-black">Echter Versuch</h3>
        <p className="max-w-2xl">
          2002 ließen die Forscher Alan Bond und Alan Kamil Blauhäher Falter auf einem Bildschirm jagen. Auch dort
          wurden die Falter von Generation zu Generation schwerer zu finden und dazu vielfältiger.
        </p>
      </section>

      <button type="button" className="btn-primary self-start min-h-11" onClick={onNochmal}>Noch einmal spielen</button>
    </div>
  );
}
