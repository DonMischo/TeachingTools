"use client";
/**
 * Spiel »Finde es!« der Sim »Anatomie«: ein Name erscheint, man tippt das Teil im Bild an.
 * Läuft mit jedem Satz von Schichten. Ohne Uhr und ohne Leben.
 */
import { useEffect, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { antworte, beginne, kandidaten, weiter } from "@/lib/anatomie/finden";
import { name, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";
import { useEinstellungen } from "./Einstellungen";
import { PixelAnsicht, type Schicht } from "./PixelAnsicht";

type Props = { schichten: Schicht[]; bereich: string; passend?: boolean };

const punktZahl = (n: number) => String(n).replace(".", ",");

export function Finden(p: Props) {
  // Andere Klasse = andere Teile: neue Runde.
  const { klasse } = useEinstellungen();
  return <Spiel key={klasse} {...p} />;
}

function Spiel({ schichten, bereich, passend }: Props) {
  const { namen, klasse } = useEinstellungen();
  const melden = useSimMelden();
  const neueRunde = () => beginne(kandidaten(schichten, klasse), Math.random);
  const [runde, setRunde] = useState(neueRunde);
  /** Im Bild hervorgehoben */
  const [gezeigt, setGezeigt] = useState<TeilImBild | null>(null);
  const [leer, setLeer] = useState(false);
  const flaeche = useRef<HTMLDivElement>(null);
  const knopf = useRef<HTMLButtonElement>(null);

  const { fragen, nr, stand, fehler, punkte, verfehlt } = runde;
  const ende = nr >= fragen.length;
  const frage = fragen[nr];
  const wort = (id: string) => name(teil(id), namen);
  const schichtVon = (id: string) => fragen.find(f => f.teil === id)!.schicht;

  // »Weiter« bekommt den Fokus, damit die Eingabetaste reicht.
  useEffect(() => { if (stand !== "offen") knopf.current?.focus({ preventScroll: true }); }, [stand]);

  const tippe = (t: TeilImBild | null) => {
    if (ende || stand !== "offen") return;
    setLeer(!t);
    if (!t) { setGezeigt(null); return; }
    const neu = antworte(runde, t.teil, Math.random);
    setRunde(neu);
    setGezeigt(neu.stand === "offen" ? t : { teil: frage.teil });
  };

  const naechste = () => {
    const neu = weiter(runde);
    setRunde(neu);
    setGezeigt(null);
    setLeer(false);
    if (neu.nr >= neu.fragen.length) {
      melden.geloest("finden", neu.punkte >= 0.7 * neu.fragen.length, `${bereich}: ${punktZahl(neu.punkte)} von ${neu.fragen.length} gefunden${neu.verfehlt.length ? `, verfehlt: ${neu.verfehlt.map(wort).join(", ")}` : ""}`);
    } else {
      flaeche.current?.querySelector<HTMLElement>('[role="application"]')?.focus({ preventScroll: true });
    }
  };

  const getroffen = gezeigt?.teil;
  const ebene = ende ? (getroffen ? schichtVon(getroffen) : schichten.length - 1) : frage.schicht;

  return (
    <div className="card p-3 sm:p-4 flex flex-col gap-3 w-full max-w-3xl mx-auto">
      {ende ? (
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-black">{punktZahl(punkte)} von {fragen.length} Punkten</h2>
          {verfehlt.length > 0 ? (
            <>
              <p className="text-sm text-muted">Diese Teile kannst du dir noch ansehen. Tippe eins an:</p>
              <div className="flex flex-wrap gap-2">
                {verfehlt.map(id => (
                  <button key={id} type="button" aria-pressed={id === getroffen} onClick={() => setGezeigt({ teil: id })}
                    className={`chip min-h-10 ${id === getroffen ? "chip-on" : ""}`}>
                    {wort(id)}
                  </button>
                ))}
              </div>
            </>
          ) : <p className="text-sm text-ok font-bold">✓ Du hast alle Teile gefunden.</p>}
          <button type="button" className="btn-primary self-start min-h-10"
            onClick={() => { setRunde(neueRunde()); setGezeigt(null); }}>
            Neue Runde
          </button>
        </div>
      ) : (
        <div className="flex items-end justify-between gap-2">
          <h2 className="text-2xl font-black"><span className="block text-xs font-bold text-muted">Finde:</span>{wort(frage.teil)}</h2>
          <p className="text-sm text-muted whitespace-nowrap">{nr + 1} von {fragen.length}</p>
        </div>
      )}

      <div ref={flaeche}>
        <PixelAnsicht stumm passend={passend} ebenen={schichten} ebene={ebene} namen={namen} klasse={klasse} gewaehlt={gezeigt}
          onWahl={tippe} linse={false} beschriftet={false} />
      </div>

      <div aria-live="polite" className="flex flex-col gap-2 text-sm">
        {ende && getroffen && <p><strong>{wort(getroffen)}:</strong> {teil(getroffen).text}</p>}
        {!ende && leer && <p className="text-muted">Dort liegt kein Teil.</p>}
        {!ende && !leer && stand === "richtig" && <p className="font-bold text-ok">✓ Richtig: {wort(frage.teil)}.</p>}
        {!ende && !leer && fehler > 0 && stand !== "richtig" && getroffen && (
          <p className="font-bold text-bad">
            {stand === "offen"
              ? `✗ Du hast getroffen: ${wort(getroffen)}. Gesucht ist: ${wort(frage.teil)}.`
              : `✗ Noch nicht. Hier ist es markiert: ${wort(frage.teil)}.`}
          </p>
        )}
        {!ende && stand !== "offen" && (
          <>
            <p>{teil(frage.teil).text}</p>
            <button ref={knopf} type="button" className="btn-primary self-start min-h-10" onClick={naechste}>Weiter</button>
          </>
        )}
      </div>
    </div>
  );
}
