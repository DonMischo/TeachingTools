/** Auflösung der ersten Runde: Erst hier erfährt man, wer Nachwuchs bekam. */
import { eingetroffen, type Spiel, type Warum } from "@/lib/auslese/spiel";
import { SPIEL } from "@/lib/auslese/werte";
import { fundchance } from "@/lib/auslese/zucht";
import { Kurve } from "./Kurve";
import { Fangkurve } from "./Pause";
import type { Rinde } from "./useRinde";
import { Urteil, Vergleich } from "./Vergleich";
import { WARUM, WIE } from "./Vorhersage";

const ZUM_GRUND: Record<Warum, string> = {
  wollen: "Kein Falter hat in diesem Spiel je sein Aussehen geändert. Von der Jagd wusste auch keiner etwas.",
  nachwuchs: "Genau das ist es. Wer selten gefunden wird, gibt seine Gene weiter.",
  zufall: "Zufall steckt darin, wie sich die Gene mischen und wann eines mutiert. Eine Richtung entsteht so nicht: Vergleiche mit der Kontrollgruppe.",
};

export function Aufloesung({ s, rinde, onZweite }: { s: Spiel; rinde: Rinde | null; onZweite: () => void }) {
  const { gejagt, kontrolle } = s.runde1;
  const ende = gejagt[gejagt.length - 1];
  const ohneBinde = ende.every(g => g.muster.join("") !== "rr");
  const traeger = ende.filter(g => g.muster.includes("r")).length;
  const geschehen = eingetroffen(s);
  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-lg font-black">Was ist aus den Faltern geworden?</h2>
      <Vergleich rinde={rinde} seed={s.seed} bilder={[
        { titel: "Am Anfang", pop: gejagt[0] },
        { titel: "Nach 8 Generationen, von dir gejagt", pop: ende },
        { titel: "Nach 8 Generationen, ausgelost", pop: kontrolle[kontrolle.length - 1] },
      ]} />

      <div className="grid gap-6 items-start lg:grid-cols-2">
        <section className="card p-4 sm:p-6 flex flex-col gap-3">
          <h3 className="text-lg font-black">Wer hat hier wen verändert?</h3>
          <ol className="list-decimal pl-5 flex flex-col gap-1">
            <li>Jeder Falter saß in jeder Jagd viermal auf der Rinde.</li>
            <li>Die sechs, die du am seltensten erwischt hast, bekamen Nachwuchs. Die anderen sechs nicht.</li>
            <li>Jedes Kind erbte sein Aussehen von beiden Eltern, neu gemischt. Ganz selten änderte sich dabei zufällig ein Gen.</li>
          </ol>
          <strong>
            {geschehen === "aehnlicher"
              ? "Kein einziger Falter hat sich verändert. Du hast mit jeder Jagd entschieden, wer Nachwuchs bekommt. Du warst die Auslese."
              : "Kein einziger Falter hat sich verändert. Diesmal ist auch die Gruppe kaum schwerer zu finden als am Anfang: Bei nur zwölf Faltern mischt der Zufall kräftig mit. Spiel noch einmal und vergleiche."}
          </strong>
        </section>

        <section className="card p-4 sm:p-6 flex flex-col gap-2">
          <h3 className="text-lg font-black">Deine Vorhersage</h3>
          <Urteil gesagt={WIE[s.wie!]} richtig={geschehen === s.wie} />
          <p className="mt-2">Dein Grund: »{WARUM[s.warum!]}«</p>
          <p>{ZUM_GRUND[s.warum!]}</p>
        </section>

        <section className="card p-4 sm:p-6 flex flex-col gap-3">
          <h3 className="text-lg font-black">Die Kontrollgruppe</h3>
          <p>
            Sie begann mit denselben zwölf Faltern. Hier entschied das Los, wer Nachwuchs bekommt. Auch sie verändert
            sich ein wenig, aber ohne Richtung.
          </p>
          <Kurve xAnzahl={gejagt.length} xVon={0} xTitel="Generation" yTitel="Fundchance je Blick" reihen={[
            { name: "Von dir gejagt", werte: gejagt.map(fundchance), farbe: "accent" },
            { name: "Ausgelost", werte: kontrolle.map(fundchance), farbe: "info", gestrichelt: true },
          ]} />
          <p className="text-sm text-muted">
            Die Fundchance ist gerechnet: aus Helligkeit, Muster, Farbton und Größe im Vergleich zur Rinde.
          </p>
        </section>

        <div className="flex flex-col gap-6">
          <section className="card p-4 sm:p-6 flex flex-col gap-3">
            <h3 className="text-lg font-black">Deine Fangkurve</h3>
            <Fangkurve s={s} />
          </section>
          {ohneBinde && traeger > 0 && (
            <section className="card p-4 sm:p-6 flex flex-col gap-2">
              <h3 className="text-lg font-black">Versteckt</h3>
              <p>
                Die helle Binde ist nicht weg: {traeger} von {SPIEL.falter} Faltern {traeger === 1 ? "trägt" : "tragen"} ihr
                Allel noch, ohne dass man es sieht. Es ist rezessiv und zeigt sich erst, wenn ein Kind es von beiden
                Eltern bekommt.
              </p>
            </section>
          )}
        </div>
      </div>

      <button type="button" className="btn-primary self-start min-h-11" onClick={onZweite}>Zweite Runde: Alle gleich</button>
    </div>
  );
}
