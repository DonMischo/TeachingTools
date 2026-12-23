"use client";
/** Blatt »Fälle«: Aufgaben, bei denen nur eine echte Formel besteht, weil Prüfen die Zahlen ändert. */
import { useMemo, useRef, useState } from "react";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { Tipp } from "@/components/begleiterin/Tipp";
import { Chips } from "@/components/bausteine/ui";
import { useBegleiterin } from "@/contexts/BegleiterinContext";
import { useSimMelden } from "@/hooks/useSimStand";
import type { Adresse } from "@/lib/tabelle/adresse";
import { FAELLE } from "@/lib/tabelle/faelle";
import { erklaere, geschafft, gesperrt, pruefe, type Befund, type Fall } from "@/lib/tabelle/pruefen";
import type { Blatt } from "@/lib/tabelle/rechnen";
import type { Marke } from "./Gitter";
import Rechenblatt, { type RechenblattGriff } from "./Rechenblatt";
import { unterschiede, useBlatt, useMeldungen } from "./useBlatt";

/** Das Blatt mit diesen Zellen; "" leert eine Zelle. */
function mit(blatt: Blatt, aenderung: Blatt): Blatt {
  return Object.fromEntries(Object.entries({ ...blatt, ...aenderung }).filter(([, v]) => v !== ""));
}

function EinFall({ fall, blatt, setze, geschafftMelden, weiter }: {
  fall: Fall; blatt: Blatt; setze: (b: Blatt) => void; geschafftMelden: () => void; weiter: (() => void) | null;
}) {
  const b = useBlatt(blatt, setze);
  const zu = useMemo(() => gesperrt(fall), [fall]);
  const meldungen = useMeldungen();
  const melden = useSimMelden();
  const { zeige } = useBegleiterin();
  const griff = useRef<RechenblattGriff>(null);
  const [befunde, setBefunde] = useState<Record<Adresse, Befund> | null>(null);
  const [fehlversuche, setFehlversuche] = useState(0);
  const [tipp, setTipp] = useState<Adresse | null>(null);

  const fertig = !!befunde && geschafft(befunde);
  const offen = befunde ? fall.ziele.find(z => befunde[z.adresse].art !== "richtig") : undefined;
  const befund = offen && befunde![offen.adresse];
  const erklaerung = offen && befund ? erklaere(fall, offen, befund) : null;
  const markiert = new Map<Adresse, Marke>(fall.ziele.map(z =>
    [z.adresse, !befunde ? "offen" : befunde[z.adresse].art === "richtig" ? "richtig" : "nochnicht"]));

  // Nur »Zeig’s mir« und »↺ Startzahlen« lassen die Befunde stehen
  const eigene = {
    ...b,
    aendere: (neu: Blatt, geaendert: readonly Adresse[]) => { setBefunde(null); b.aendere(neu, geaendert); },
    zurueck: () => { setBefunde(null); b.zurueck(); },
  };

  const pruefen = () => {
    // Eine offene Formel zählt mit; ist sie noch nicht fertig, sagt das Blatt, was fehlt
    const jetzt = griff.current!.uebernimm();
    if (!jetzt) return;
    const neu = pruefe(fall, jetzt);
    const ok = geschafft(neu);
    const richtig = fall.ziele.filter(z => neu[z.adresse].art === "richtig").length;
    setBefunde(neu);
    melden.geloest(fall.id, ok, `${fall.titel}: ${richtig} von ${fall.ziele.length} Zellen richtig`);
    if (ok) { geschafftMelden(); zeige("freuen"); }
    else setFehlversuche(n => n + 1);
  };

  useHilfeAngebot({
    wann: fehlversuche >= 3 && !!offen,
    schluessel: `${fall.id}-${offen?.adresse}`,
    text: `Soll ich dir einen Tipp zu ${offen?.adresse} geben?`,
    ja: "💡 Ja, zeig den Tipp",
    onJa: () => setTipp(offen?.adresse ?? null),
  });

  const start: Blatt = Object.fromEntries(fall.eingaben.map(e => [e.adresse, fall.start[e.adresse] ?? ""]));
  const zurueckZumStart = mit(blatt, start);
  const verstellt = unterschiede(blatt, zurueckZumStart);
  const zeigMir = befund?.art === "starr" ? befund.aenderung : null;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm max-w-3xl">{fall.geschichte}</p>
      <ol className="card flex flex-col divide-y divide-line p-2">
        {fall.ziele.map(z => {
          const art = befunde?.[z.adresse].art;
          return (
            <li key={z.adresse} className="flex flex-col gap-1 py-1.5 text-sm">
              <div className="flex items-start gap-2">
                <button type="button" className="chip font-black" onClick={() => griff.current?.waehle(z.adresse)}>{z.adresse}</button>
                <span className="flex-1"><b>{z.titel}</b> <span className="text-muted">{z.auftrag}</span></span>
                <span role="img" aria-label={!art ? "offen" : art === "richtig" ? "richtig" : "noch nicht"}
                  className={art === "richtig" ? "text-ok" : art ? "text-warn" : "text-muted"}>
                  {!art ? "○" : art === "richtig" ? "✔" : "✋"}
                </span>
                <button type="button" className="chip" aria-expanded={tipp === z.adresse}
                  onClick={() => setTipp(t => (t === z.adresse ? null : z.adresse))}>💡 Tipp</button>
              </div>
              {tipp === z.adresse && <Tipp text={z.tipp}><p className="text-info">💡 {z.tipp}</p></Tipp>}
            </li>
          );
        })}
      </ol>

      <Rechenblatt ref={griff} b={eigene} blatt={blatt} spalten={fall.spalten} zeilen={fall.zeilen} format={fall.format}
        gesperrt={zu} markiert={markiert} startwahl={fall.ziele[0].adresse} {...meldungen} />

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={pruefen}>Prüfen</button>
        {zeigMir && (
          <button type="button" className="btn-secondary" onClick={() => {
            const neu = mit(blatt, zeigMir);
            // Holt das Blatt ins Bild und zeigt, was die starre Zelle liest
            griff.current?.waehle(offen!.adresse);
            b.aendere(neu, unterschiede(blatt, neu));
          }}>
            👀 Zeig’s mir: {Object.entries(zeigMir).map(([a, v]) => `${a} auf ${v || "leer"}`).join(" und ")}
          </button>
        )}
        {verstellt.length > 0 && (
          <button type="button" className="btn-secondary" onClick={() => b.aendere(zurueckZumStart, verstellt)}>↺ Startzahlen</button>
        )}
      </div>
      <p className="text-xs text-muted">Beim Prüfen ändere ich deine Zahlen und schaue, ob dein Blatt mitrechnet.</p>

      <Tipp text={erklaerung} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">{erklaerung}</p></Tipp>
      {fertig && (
        <div className="card flex flex-col items-start gap-2 border-ok/40 bg-ok/10 p-3">
          <p className="font-bold text-ok">Geschafft! Dein Blatt rechnet auch mit anderen Zahlen richtig.</p>
          {weiter && <button type="button" className="btn-primary" onClick={weiter}>Zum nächsten Fall</button>}
        </div>
      )}
    </div>
  );
}

export default function Faelle({ fest, blaetter, erledigt, setze, erledige }: {
  /** Fester Fall aus der Vorgabe. */
  fest?: string; blaetter: Record<string, Blatt>; erledigt: string[];
  setze: (id: string, b: Blatt) => void; erledige: (id: string) => void;
}) {
  const [gewaehlt, setGewaehlt] = useState(FAELLE[0].id);
  const fall = FAELLE.find(f => f.id === (fest ?? gewaehlt)) ?? FAELLE[0];
  const naechster = fest ? undefined : FAELLE.find(f => f.id !== fall.id && !erledigt.includes(f.id));
  return (
    <div className="flex flex-col gap-3">
      {!fest && (
        <Chips wahl={fall.id} setze={setGewaehlt}
          optionen={FAELLE.map(f => ({ id: f.id, label: `${f.icon} ${f.titel}${erledigt.includes(f.id) ? " ✔" : ""}` }))} />
      )}
      <EinFall key={fall.id} fall={fall} blatt={blaetter[fall.id] ?? fall.start} setze={b => setze(fall.id, b)}
        geschafftMelden={() => erledige(fall.id)} weiter={naechster ? () => setGewaehlt(naechster.id) : null} />
    </div>
  );
}
