/** »tippfehler« in Dashboard und Auswertung: wie viele Tippfehler, und welche. Keine Rangliste, denn wenige sind hier nicht »besser«. */
import { mitLog, simAnsicht, type SimStand } from "@/lib/simStand";
import { objekt, type Spalte } from "@/lib/sitzung/typen";
import { zaehle, type Abschrift } from "./abschrift";

export function mitAbschrift(s: SimStand, a: Abschrift): SimStand {
  const zaehler = { ...s.zaehler }, z = zaehle([a]);
  for (const [k, n] of Object.entries(z)) zaehler[k] = (zaehler[k] ?? 0) + n;
  const was = z.verrutscht ? "zu viel verrutscht" : `${z.vertauscht} falsch, ${z.fehlt} fehlt, ${z.doppelt} doppelt`;
  return mitLog({ ...s, zaehler }, `Strang bei ${a.takt} ms je Buchstabe: ${was}`);
}

const spalte = (id: string, titel: string, icon: string): Spalte => ({ id, titel, icon, art: "zahl", wert: d => (objekt(d, "zaehler")[id] as number | undefined) ?? null });
export const tippfehlerAnsicht = () => simAnsicht({
  extra: [
    spalte("abschriften", "Stränge", "🧶"),
    spalte("vertauscht", "Falscher Buchstabe", "🔀"),
    spalte("fehlt", "Buchstabe fehlt", "🕳️"),
    spalte("doppelt", "Buchstabe doppelt", "➕"),
    spalte("verrutscht", "Zählt nicht", "🌀"),
  ],
});
