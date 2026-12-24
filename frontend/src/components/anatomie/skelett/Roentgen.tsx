"use client";
/** Blatt »Röntgen-Detektiv«: ein Schattenbild am Leuchtkasten, erst den Knochen oder das Organ erraten, dann die Blickrichtung. */
import { useEffect, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { fall, type Blick } from "@/lib/anatomie/roentgen/faelle";
import { beginne, maximum, moeglich, punkte, rate, schaue, weiter, type Aufgabe } from "@/lib/anatomie/roentgen/runde";
import { Blatt } from "../auge/bedienung";
import { useEinstellungen } from "../Einstellungen";
import { Film, Lage } from "./roentgen/Bilder";

const BLICKE: Record<Blick, { knopf: string; sieht: string }> = {
  vorn: { knopf: "von vorn", sieht: "Rechts und links sind getrennt, vorn und hinten fallen in einem Schatten zusammen." },
  seite: { knopf: "von der Seite", sieht: "Vorn und hinten sind getrennt, rechts und links fallen in einem Schatten zusammen." },
  oben: { knopf: "von oben", sieht: "Rechts, links, vorn und hinten sind getrennt, oben und unten fallen in einem Schatten zusammen." },
};
const ORT: Record<string, string> = {
  "hals-seite": "Der Hals von der linken Seite, vorn liegt links im Bild.",
  "wirbelsaeule-seite": "Von der linken Seite, der Bauch liegt links im Bild.",
  "fuss-aussen": "Der linke Fuß von außen.",
  "gehirn-links-1": "Das Gehirn von der linken Seite, die Stirn liegt links im Bild.",
};
const VON_VORN = "Von vorn gesehen: Die linke Körperseite liegt rechts im Bild.";

const komma = (n: number) => String(n).replace(".", ",");

function Loesung({ id }: { id: string }) {
  const { namen } = useEinstellungen();
  const f = fall(id);
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xl font-black">
        {f.name[namen]}
        <span className="block text-sm font-normal text-muted">{namen === "fach" ? f.name.alltag : <i lang="la">{f.name.fach}</i>}</span>
      </h3>
      <p className="text-sm">{f.merkmal}</p>
      <p className="text-sm font-bold">Hier sitzt es (pink umrandet):</p>
      <Lage id={id} />
      <p className="text-xs text-muted">{ORT[f.lage.ort] ?? VON_VORN}</p>
    </div>
  );
}

export default function Roentgen() {
  // Andere Klasse = andere Fälle: neue Runde.
  const { klasse } = useEinstellungen();
  return (
    <div className="flex flex-col gap-4">
      <Spiel key={klasse} />
      <p className="text-xs text-muted">Vereinfacht: Jedes Teil ist allein durchleuchtet und die Helligkeit angepasst. In einem echten Röntgenbild liegt alles übereinander.</p>
      <details className="card p-4 text-sm">
        <summary className="font-black cursor-pointer min-h-10">Wie entsteht ein Röntgenbild?</summary>
        <div className="flex flex-col gap-2 pt-2">
          <p>Röntgenstrahlen gehen durch den Körper und treffen dahinter auf einen Film oder Sensor. Knochen enthalten viel Kalk. Sie und dicke Stellen halten mehr Strahlen zurück, dort bleibt der Film hell.</p>
          <p>Die Ränder von Knochen leuchten besonders: Dort läuft der Strahl lange durch die feste äußere Schicht.</p>
          <p>Von vorn und von hinten ist der Schatten gleich, nur gespiegelt.</p>
          <p>Weiche Organe sieht man in einem echten Röntgenbild kaum. Die Lunge voller Luft sieht dort sogar dunkel aus.</p>
          <p>Ärztinnen und Ärzte röntgen nur so oft wie nötig, weil die Strahlen Zellen schädigen können.</p>
        </div>
      </details>
    </div>
  );
}

function Spiel() {
  const { namen, klasse } = useEinstellungen();
  const melden = useSimMelden();
  const [runde, setRunde] = useState(() => beginne(klasse, Math.random));
  /** Am Ende zum Nachsehen angetippt */
  const [gezeigt, setGezeigt] = useState<Aufgabe | null>(null);
  const knopf = useRef<HTMLButtonElement>(null);
  const kopf = useRef<HTMLHeadingElement>(null);
  const gewandert = useRef(false);

  const { aufgaben, nr, stufe, falsch, tipp } = runde;
  const ende = nr >= aufgaben.length;
  const aufgabe = aufgaben[nr];

  // »Weiter« bekommt den Fokus, damit die Eingabetaste reicht; sonst die neue Überschrift.
  useEffect(() => {
    if (stufe === "loesung") knopf.current?.focus({ preventScroll: true });
    else if (stufe === "blick" || gewandert.current) kopf.current?.focus();
  }, [stufe, nr]);

  const naechste = () => {
    const neu = weiter(runde);
    gewandert.current = true;
    setRunde(neu);
    if (neu.nr < neu.aufgaben.length) return;
    const p = punkte(neu), max = maximum(neu);
    const verfehlt = neu.aufgaben.filter(a => !a.punkte).map(a => fall(a.fall).name[namen]);
    melden.geloest("roentgen", p >= 0.7 * max,
      `Röntgen-Detektiv: ${komma(p)} von ${max} Punkten${verfehlt.length ? `, verfehlt: ${verfehlt.join(", ")}` : ""}`);
  };

  if (ende) {
    return (
      <div className="card p-3 sm:p-4 flex flex-col gap-3">
        <h2 ref={kopf} tabIndex={-1} className="text-2xl font-black">{komma(punkte(runde))} von {maximum(runde)} Punkten</h2>
        <p className="text-sm text-muted">✓ alles richtig, ½ zum Teil, ✗ nichts. Tippe einen Fall an, um ihn nochmal zu sehen.</p>
        <div className="flex flex-wrap gap-2">
          {aufgaben.map(a => {
            const p = a.punkte + a.blickPunkte;
            return (
              <button key={a.fall} type="button" aria-pressed={gezeigt?.fall === a.fall} onClick={() => setGezeigt(a)}
                className={`chip min-h-10 ${gezeigt?.fall === a.fall ? "chip-on" : ""}`}>
                {p === moeglich(a) ? "✓" : p ? "½" : "✗"} {fall(a.fall).name[namen]}
              </button>
            );
          })}
        </div>
        <button type="button" className="btn-primary self-start min-h-10"
          onClick={() => { setRunde(beginne(klasse, Math.random)); setGezeigt(null); }}>
          Neue Runde
        </button>
        {gezeigt && (
          <div className="grid gap-4 items-start lg:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Film id={gezeigt.fall} blick={gezeigt.blick} />
              <p className="text-sm text-muted">Aufgenommen {BLICKE[gezeigt.blick].knopf}.</p>
            </div>
            <div className="min-w-0"><Loesung id={gezeigt.fall} /></div>
          </div>
        )}
      </div>
    );
  }

  const gesucht = fall(aufgabe.fall);
  const letzter = falsch.length ? fall(falsch[falsch.length - 1]) : null;
  return (
    <Blatt bild={<Film id={aufgabe.fall} blick={aufgabe.blick} />}>
      <div className="flex items-end justify-between gap-2">
        <h2 ref={kopf} tabIndex={-1} className="text-2xl font-black">{stufe === "blick" ? "Von wo schaust du?" : "Was hängt hier?"}</h2>
        <p className="text-sm text-muted whitespace-nowrap">{nr + 1} von {aufgaben.length} · {komma(punkte(runde))} Punkte</p>
      </div>

      {stufe === "name" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {aufgabe.wahl.map(id => (
            <button key={id} type="button" disabled={falsch.includes(id)} onClick={() => setRunde(rate(runde, id))}
              className="btn-secondary min-h-10 disabled:opacity-50">
              {falsch.includes(id) && "✗ "}{fall(id).name[namen]}
            </button>
          ))}
        </div>
      )}
      {stufe === "blick" && (
        <>
          <p role="status" className="text-sm font-bold text-ok">✓ Richtig: {gesucht.name[namen]}.</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(BLICKE) as Blick[]).map(b => (
              <button key={b} type="button" className="btn-secondary min-h-10" onClick={() => setRunde(schaue(runde, b))}>{BLICKE[b].knopf}</button>
            ))}
          </div>
        </>
      )}
      {stufe === "name" && letzter && (
        <p role="status" className="text-sm"><strong className="text-bad">✗ Noch nicht. »{letzter.name[namen]}« sieht anders aus.</strong> {letzter.merkmal}</p>
      )}

      {stufe === "loesung" && (
        <>
          <p role="status" className={`text-sm font-bold ${aufgabe.punkte ? "text-ok" : "text-bad"}`}>
            {aufgabe.punkte ? "✓ Richtig erkannt." : "✗ Nicht erkannt. Hier ist die Lösung."}
          </p>
          {tipp && (
            <p className="text-sm">
              <strong className={aufgabe.blickPunkte ? "text-ok" : "text-bad"}>
                {aufgabe.blickPunkte ? "✓ Ja," : "✗ Nein,"} du schaust {BLICKE[aufgabe.blick].knopf}.
              </strong> {BLICKE[aufgabe.blick].sieht}
            </p>
          )}
          <button ref={knopf} type="button" className="btn-primary min-h-10" onClick={naechste}>Weiter</button>
          <Loesung id={aufgabe.fall} />
        </>
      )}
    </Blatt>
  );
}
