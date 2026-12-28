"use client";
/** »Welcher Indikator?«: Die Farbe muss dann umschlagen, wenn Säure und Base aufgebraucht sind, nicht irgendwann. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { css, farbe, farbName, INDIKATOREN, type IndikatorId } from "@/lib/saeuren/indikatoren";
import { pH } from "@/lib/saeuren/loesung";
import { aequivalenz, mlBei, nach, PAARUNGEN, passt, umschlagMl, type Paarung } from "@/lib/saeuren/titration";
import { mlText } from "./Buehne";
import { Kurve } from "./Kurve";

const FAELLE = ["essig", "stark", "ammoniak", "lauge"].map(id => PAARUNGEN.find(p => p.id === id)!);
const WAHL: IndikatorId[] = ["methyl", "btb", "phenol"];

function Kolben({ farbe: f, name, unten }: { farbe: string; name: string; unten: string }) {
  return (
    <figure className="flex flex-col items-center gap-1 text-xs text-center">
      <svg viewBox="0 0 80 90" className="w-20" aria-hidden>
        <rect width={80} height={90} rx={10} fill="#f6f9fb" />
        <path d="M 22 54 L 58 54 L 69 78 Q 70 82 65 82 L 15 82 Q 10 82 11 78 Z" style={{ fill: f }} opacity={0.92} />
        <ellipse cx={40} cy={54} rx={18} ry={3} fill="#fff" opacity={0.4} />
        <path d="M 32 8 V 32 L 10 78 Q 9 83 15 83 H 65 Q 71 83 70 78 L 48 32 V 8" fill="none" stroke="#7f9cae" strokeWidth={2} />
        <path d="M 29 40 L 17 66" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.8} />
        <ellipse cx={40} cy={8} rx={10} ry={2.4} fill="none" stroke="#7f9cae" strokeWidth={2} />
      </svg>
      <figcaption><b className="block">{name}</b><span className="text-muted">{unten}</span></figcaption>
    </figure>
  );
}

function erklaere(x: Paarung, ind: IndikatorId): string {
  const u = umschlagMl(x, ind), e = aequivalenz(x)[0], name = INDIKATOREN[ind].name;
  if (u === null) return `${name} ändert seine Farbe hier gar nicht.`;
  if (passt(x, ind)) return `${name} schlägt bei ${mlText(u)} um. Aufgebraucht ist alles bei ${mlText(e)}. Das ist höchstens zwei Tropfen daneben.`;
  if (Math.abs(u - e) < 0.5) {
    const i = INDIKATOREN[ind], a = mlBei(x, i.von) ?? 0, b = mlBei(x, i.bis) ?? 0;
    return `Die Farbe wechselt nicht auf einen Schlag, sondern schleichend von ${mlText(Math.min(a, b), 1)} bis ${mlText(Math.max(a, b), 1)}. Du könntest nicht sagen, welcher Tropfen der richtige war.`;
  }
  return `${name} schlägt schon bei ${mlText(u)} um. Aufgebraucht ist alles erst bei ${mlText(e)}: Du hättest viel zu früh aufgehört.`;
}

export function Welcher() {
  const [nr, setNr] = useState(0);
  const [wahl, setWahl] = useState<IndikatorId | null>(null);
  const melden = useSimMelden();
  const x = FAELLE[nr], e = aequivalenz(x)[0];
  const waehle = (id: IndikatorId) => {
    if (!wahl) melden.geloest("umschlag", passt(x, id), `${x.titel}: ${INDIKATOREN[id].name}`);
    setWahl(id);
  };
  const gut = wahl && passt(x, wahl), alle = WAHL.filter(i => passt(x, i));
  const u = wahl ? umschlagMl(x, wahl) : null;
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Titration" className="flex flex-wrap gap-1.5">
        {FAELLE.map((f, i) => (
          <button key={f.id} type="button" aria-pressed={i === nr} className={`chip ${i === nr ? "chip-on" : ""}`} onClick={() => { setNr(i); setWahl(null); }}>{f.titel}</button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] items-start">
        <section className="card p-4 flex flex-col gap-3">
          <h2 className="font-black">Welcher Indikator passt zu dieser Titration?</h2>
          <p className="text-sm">Er soll seine Farbe genau dann ändern, wenn nichts mehr übrig ist. Vergleiche den Umschlagbereich mit dem Sprung der Kurve.</p>
          <div className="flex flex-col gap-2">
            {WAHL.map(id => (
              <button key={id} type="button" onClick={() => waehle(id)} aria-pressed={wahl === id}
                className={`flex items-center gap-3 rounded-xl border p-2.5 text-left ${wahl === id ? "border-accent bg-accent/10" : "border-line hover:border-line-active"}`}>
                <span aria-hidden className="inline-flex overflow-hidden rounded-full border border-line">
                  <span className="block h-7 w-5" style={{ background: css(farbe(id, INDIKATOREN[id].von - 1)) }} />
                  <span className="block h-7 w-5" style={{ background: css(farbe(id, INDIKATOREN[id].bis + 1)) }} />
                </span>
                <span className="text-sm"><b className="block">{INDIKATOREN[id].name}</b>
                  <span className="text-muted">Umschlag bei pH {String(INDIKATOREN[id].von).replace(".", ",")} bis {String(INDIKATOREN[id].bis).replace(".", ",")}</span></span>
              </button>
            ))}
          </div>
          {wahl && (
            <div role="status" className="flex flex-col gap-2 text-sm">
              <p><b className={gut ? "text-ok" : "text-bad"}>{gut ? "Passt." : u !== null && Math.abs(u - e) < 0.5 ? "Nur ungefähr." : "Passt nicht."}</b> {erklaere(x, wahl)}</p>
              {gut && alle.length > 1 && <p className="text-muted">Hier gehen alle drei: Der Sprung ist so steil, dass er durch jeden der Bereiche läuft.</p>}
              {gut && alle.length === 1 && <p className="text-muted">Hier geht nur dieser. Bei schwachen Säuren und Basen ist der Sprung kleiner und liegt nicht mehr in der Mitte.</p>}
            </div>
          )}
        </section>
        <section className="card p-3 flex flex-col gap-3" aria-label="Kurve">
          <Kurve x={x} ml={wahl ? 50 : 0} ph={pH(nach(x, wahl ? 50 : 0))} ind={wahl ?? "phenol"} ganz marken={u !== null ? [{ ml: u, text: "Farbwechsel" }] : undefined} />
          {wahl && (
            <div className="flex justify-around gap-2">
              {[{ ml: e / 2, name: "Halber Weg" }, { ml: e - 1, name: "1 mL davor" }, { ml: e + 0.15, name: "3 Tropfen danach" }].map(k => {
                const ph = pH(nach(x, k.ml));
                return <Kolben key={k.name} farbe={css(farbe(wahl, ph))} name={k.name} unten={farbName(wahl, ph)} />;
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
