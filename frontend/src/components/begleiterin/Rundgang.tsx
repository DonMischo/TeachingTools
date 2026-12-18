"use client";
/**
 * Ein Rundgang in Lexis Sprechblase: Schritt für Schritt durch ein Blatt einer Sim, in eigenem Tempo.
 * Jeder Schritt sagt kurz, worum es geht, und worauf man achten soll. Daten: src/module/<slug>/lexi.json.
 *
 * - »Weiter« und »Zurück« bestimmen das Tempo. Wer »Weiter, wenn ich etwas tue« wählt, dem schaltet ein
 *   Schritt mit `bei` selbst weiter, sobald die Sim das Ereignis meldet (useLexiEreignis). Standard: aus.
 * - »Vorlesen« liest jeden Schritt mit der Stimme des Browsers (lib/lexi/stimme.ts). Standard: aus.
 *   Beide Schalter merkt der Browser je Person.
 * - Der Text erscheint nur als Text; nichts aus der Datei wird als HTML oder Link ausgewertet.
 */
import { useEffect, useRef, useState } from "react";
import { useBegleiterin } from "@/contexts/BegleiterinContext";
import { useGemerkt } from "@/hooks/useGemerkt";
import { naechster, schaltetWeiter, vorlesetext, type Rundgang } from "@/lib/lexi/rundgang";
import { schweige, sprich, stimmeMoeglich, stimmeVorwaermen } from "@/lib/lexi/stimme";

export function RundgangBlase({ rundgang, onEnde, links, onSeite }: {
  rundgang: Rundgang; onEnde: () => void;
  /** Steht die Blase links? `onSeite` wechselt die Seite (die Sim darunter bleibt bedienbar). */
  links?: boolean; onSeite?: () => void;
}) {
  const { zeige, hoereEreignisse } = useBegleiterin();
  const [i, setI] = useState(0);
  const [ton, setTon] = useGemerkt("hp_lexi_ton", false);
  const [auto, setAuto] = useGemerkt("hp_lexi_auto", false);
  const schritt = rundgang.schritte[i];
  const hatStimme = stimmeMoeglich();

  useEffect(() => { stimmeVorwaermen(); return schweige; }, []);

  // Neuer Schritt: sie erklärt, und wer will, hört es.
  useEffect(() => {
    zeige("erklaeren");
    if (ton) sprich(vorlesetext(schritt)); else schweige();
  }, [schritt, ton, zeige]);

  function vor() {
    const n = naechster(rundgang, i);
    if (n === null) { zeige("freuen"); onEnde(); } else setI(n);
  }

  // Meldet die Sim, was die Lernenden getan haben, geht ein Schritt mit passendem `bei` von selbst weiter.
  // Ereignisse von vor dem Start oder vor dem Schalter kommen nicht nach: man hört erst ab jetzt zu.
  const jetzt = useRef({ auto, schritt, rundgang, i, onEnde });
  useEffect(() => { jetzt.current = { auto, schritt, rundgang, i, onEnde }; });
  useEffect(() => hoereEreignisse(name => {
    const { auto, schritt, rundgang, i, onEnde } = jetzt.current;
    if (!auto || !schaltetWeiter(schritt, name)) return;
    const n = naechster(rundgang, i);
    zeige("nicken");
    if (n === null) onEnde(); else setI(n);
  }), [hoereEreignisse, zeige]);

  const letzter = i === rundgang.schritte.length - 1;
  return (
    <div className="flex flex-col gap-2 pr-4" aria-label={`Rundgang: ${rundgang.titel}`}>
      <p className="text-xs text-muted">🧭 {rundgang.titel} · Schritt {i + 1} von {rundgang.schritte.length}</p>
      <div role="progressbar" aria-valuemin={1} aria-valuemax={rundgang.schritte.length} aria-valuenow={i + 1} className="flex gap-1">
        {rundgang.schritte.map((s, j) => (
          <span key={s.id} className={`h-1.5 flex-1 rounded-full ${j <= i ? "bg-accent" : "bg-line"}`} />
        ))}
      </div>
      {schritt.titel && <p className="font-bold">{schritt.titel}</p>}
      <p>{schritt.text}</p>
      {schritt.achte && (
        <p className="rounded-lg border border-line px-2 py-1.5">👀 <b>Achte auf:</b> {schritt.achte}</p>
      )}
      {auto && schritt.bei && !letzter && (
        <p className="text-xs text-muted">Hast du es geschafft, geht es von selbst weiter. Sonst klick auf »Weiter«.</p>
      )}
      <div className="flex flex-wrap items-center gap-2 mt-1">
        <button type="button" className="btn-secondary !py-1 !px-2.5 text-xs" disabled={i === 0} onClick={() => setI(i - 1)}>← Zurück</button>
        <button type="button" className="btn-primary !py-1 !px-2.5 text-xs" onClick={vor}>{letzter ? "✓ Fertig" : "Weiter →"}</button>
        {hatStimme && ton && (
          <button type="button" className="btn-secondary !py-1 !px-2.5 text-xs" aria-label="Diesen Schritt noch einmal vorlesen"
            onClick={() => sprich(vorlesetext(schritt))}>🔁 Nochmal hören</button>
        )}
      </div>
      <div role="group" aria-label="Einstellungen des Rundgangs" className="flex flex-wrap gap-1.5">
        {hatStimme && (
          <button type="button" aria-pressed={ton} className={`chip ${ton ? "chip-on" : ""}`} onClick={() => setTon(t => !t)}>🔊 Vorlesen</button>
        )}
        <button type="button" aria-pressed={auto} className={`chip ${auto ? "chip-on" : ""}`}
          title="Geht ein Schritt von selbst weiter, sobald du in der Sim getan hast, worum er bittet?"
          onClick={() => setAuto(a => !a)}>⚡ Weiter, wenn ich etwas tue</button>
        {onSeite && (
          <button type="button" className="chip max-sm:hidden" onClick={onSeite}
            title="Verdeckt die Blase, was du bedienen willst? Dann schieb sie auf die andere Seite.">
            {links ? "Nach rechts ➡" : "⬅ Nach links"}
          </button>
        )}
        <button type="button" className="chip" onClick={onEnde}>Beenden</button>
      </div>
    </div>
  );
}
