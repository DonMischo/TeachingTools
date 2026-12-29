"use client";
/** Mitose: eine Zelle von Hand teilen, die Tochterzelle weiterteilen. Ein Fehler geht nicht mehr weg. */
import { useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { falterGenom, zahlJePaar, type Genom } from "@/lib/zellteilung/chromosom";
import { befund, zellen, type Teilung } from "@/lib/zellteilung/teilung";
import { dazu, type BlattProps } from "@/lib/zellteilung/sitzung";
import { Liste } from "./Liste";
import { Werkbank } from "./Werkbank";

const START = falterGenom("DRG", "drg", "m", 0, 2);
const SEITE = ["links", "rechts"];
const mal = (n: number) => (n === 0 ? "gar nicht" : n === 1 ? "nur einmal" : `${n}-mal`);
/** »von Paar 1 dreimal«, bezogen auf den gesunden Satz (von jedem Paar zwei) */
export const abweichung = (z: Genom): string[] => zahlJePaar(z).flatMap((n, p) => (n === 2 ? [] : [`Paar ${p + 1} ${mal(n)}`]));

export default function Mitose({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [zelle, setZelle] = useState<Genom>(START), [nr, setNr] = useState(1), [durchgang, setDurchgang] = useState(0), [t, setT] = useState<Teilung | null>(null), wieOft = useRef(0);
  const hat = (id: string) => fortschritt.geloest.includes(id), krankVorher = abweichung(zelle).length > 0;
  const zustand = (u: Teilung) => {
    setT(u); if (u.schritt !== "fertig") return;
    const b = befund(u), zahl = zellen(u).map(z => z.length).join(" und "); wieOft.current++;
    if (!krankVorher) melden.geloest("mitose", b.stimmt, `Mitose, Teilung ${nr}: ${zahl} Chromosomen`); else melden.erkundet(`Mitose mit einer Zelle, in der die Zahl schon nicht stimmt: ${zahl} Chromosomen`);
    if (b.stimmt && !krankVorher) aendere(f => dazu(f, "mitose:fehlerfrei"));
    if (!b.stimmt) aendere(f => dazu(f, "mitose:fehler"));
    if (krankVorher && b.stimmt) { if (!hat("mitose:weiter")) melden.geloest("fehler", true, "Fehler in die nächste Zellgeneration verfolgt"); aendere(f => dazu(f, "mitose:weiter")); }
  };
  const teile = (z: Genom, n: number) => { setZelle(z); setNr(n); setT(null); setDurchgang(d => d + 1); };
  const fertig = t?.schritt === "fertig" ? t : null, b = fertig && befund(fertig);
  return (
    <div className="flex flex-col gap-4">
      <Werkbank key={durchgang} art="mitose" genom={zelle} onZustand={zustand} zellText={u => zellen(u).map(z => `${z.length} Chromosomen`)}
        knoepfe={<button type="button" className="btn-secondary" onClick={() => teile(START, 1)}>⟲ Neue Zelle</button>}>
        {fertig && b && (
          <section className="card p-4 flex flex-col gap-3" aria-label="Ergebnis">
            <h2 className="font-bold text-lg">{b.stimmt ? (krankVorher ? "Sauber geteilt, aber der alte Fehler ist noch da" : "Zwei gleiche Zellen") : "Hier ist etwas schiefgegangen"}</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {zellen(fertig).map((z, i) => {
                const ab = abweichung(z);
                return (
                  <div key={i} className={`rounded-xl border p-3 flex flex-col gap-2 ${ab.length ? "border-warn/40 bg-warn/10" : b.verwechselt ? "border-warn/40 bg-warn/10" : "border-ok/40 bg-ok/10"}`}>
                    <p><b>Zelle {SEITE[i]}: {z.length} Chromosomen.</b> {ab.length ? `${ab.join(", ")}.` : b.verwechselt ? "Die Zahl stimmt, aber sie hat zweimal dasselbe Chromosom und dafür ein anderes gar nicht." : "Von jedem Paar zwei, alles da."}</p>
                    <button type="button" className="btn-secondary self-start" disabled={!z.length} onClick={() => teile(z, nr + 1)}>Zelle {SEITE[i]} weiterteilen</button>
                  </div>
                );
              })}
            </div>
            {b.verloren > 0 && <p>{b.verloren === 1 ? "Ein Chromosom lag" : `${b.verloren} Chromosomen lagen`} beim Abschnüren noch in der Mitte. {b.verloren === 1 ? "Es kommt" : "Sie kommen"} in keinen der beiden Zellkerne. In echten Zellen bildet so ein Nachzügler oft einen eigenen kleinen Kern und geht später verloren.</p>}
            <p className="text-sm">{b.stimmt && !krankVorher
              ? "So wächst dein Körper und so heilt eine Wunde: Jede neue Zelle bekommt den ganzen Satz. Schaffst du jetzt mit Absicht einen Fehler? Teile die Zelle danach weiter."
              : krankVorher && b.stimmt ? "Kopiert wird, was da ist. Deshalb bekommen alle Zellen, die aus dieser hervorgehen, dieselbe falsche Zahl."
              : "Eine Zelle kann ein fehlendes Chromosom nicht nachmachen. Viele solche Zellen sterben ab, manche leben weiter; auch in vielen Krebszellen stimmt die Zahl nicht. Echte Zellen prüfen vor dem Trennen, ob alles aufgereiht ist. Darum passiert es selten. Teile eine der beiden weiter und schau, was aus dem Fehler wird."}</p>
          </section>
        )}
      </Werkbank>
      <Liste punkte={[["Teile eine Zelle ohne Fehler.", hat("mitose:fehlerfrei")], ["Mach mit Absicht einen Fehler: Greif eine Perle oder schnür zu früh ab.", hat("mitose:fehler")], ["Teile eine Zelle mit falscher Zahl sauber weiter. Verschwindet der Fehler?", hat("mitose:weiter")]]} />
    </div>
  );
}
