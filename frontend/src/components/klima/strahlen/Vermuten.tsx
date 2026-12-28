"use client";
/** Erst vermuten: antworten, dann schickt die Bühne 20 Teilchen zur Probe. */
import { useRef, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useSimMelden } from "@/hooks/useSimStand";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { STOFFE, STRAHLEN } from "@/lib/klima/strahlen";
import { FRAGEN } from "./fragen";
import { Buehne, Ergebnis, RAHMEN } from "./teile";
import { useBuehne } from "./useBuehne";

export function Vermuten({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [nr, setNr] = useState(0);
  const [wahl, setWahl] = useState<string | null>(null);
  const [fertig, setFertig] = useState(false);
  const [fehler, setFehler] = useState(0);
  const [erklaert, setErklaert] = useState(false);
  const offen = useRef<string | null>(null);
  const gemeldet = useRef(new Set<string>());
  const frage = FRAGEN[nr];
  const richtig = fertig && wahl === frage.richtig;

  const { leinwand, zaehler, leere, schicke } = useBuehne(FRAGEN[0].an, neu => {
    const antwort = offen.current;
    const alle = frage.strahlen.every(s => { const c = neu[s]; return c && c.durch + c.gestreut + c.aufgenommen >= 20; });
    if (!antwort || !alle) return;
    offen.current = null;
    const ok = antwort === frage.richtig;
    setFertig(true);
    if (!ok) setFehler(f => f + 1);
    if (!gemeldet.current.has(frage.id)) {
      gemeldet.current.add(frage.id);
      melden.geloest("strahl", ok, `${frage.titel}: ${frage.antworten.find(a => a.id === antwort)!.name}`);
    }
    if (ok) aendere(f => ({ ...f, geloest: dazu(f.geloest, `strahl:${frage.id}`) }));
  });

  const gehe = (i: number) => {
    setNr(i); setWahl(null); setFertig(false); setFehler(0); setErklaert(false);
    offen.current = null;
    leere(FRAGEN[i].an);
  };
  const antworte = (id: string) => {
    setWahl(id); setFertig(false);
    offen.current = id;
    leere(frage.an);
    frage.strahlen.forEach(s => schicke(s, 20));
  };

  useHilfeAngebot({
    wann: fehler >= 2 && !richtig && !erklaert,
    schluessel: `strahl:${frage.id}`,
    text: "Soll ich dir erklären, was hier passiert?",
    ja: "Ja, erklär es mir",
    onJa: () => setErklaert(true),
  });

  const geloest = FRAGEN.filter(f => fortschritt.geloest.includes(`strahl:${f.id}`)).length;
  const luft = STOFFE.filter(s => frage.an.includes(s.id)).map(s => s.name).join(", ");
  const prueft = wahl !== null && !fertig;

  return (
    <section className={RAHMEN}>
      <Buehne leinwand={leinwand} name={`Luftsäule zur Frage »${frage.titel}«`} />
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Frage wählen">
          {FRAGEN.map((f, i) => (
            <button key={f.id} type="button" aria-pressed={i === nr} aria-label={`Frage ${i + 1}`} onClick={() => gehe(i)}
              className={`chip ${i === nr ? "chip-on" : ""}`}>
              {i + 1}{fortschritt.geloest.includes(`strahl:${f.id}`) ? " ✓" : ""}
            </button>
          ))}
          <span className="text-sm text-muted">{geloest} von {FRAGEN.length}</span>
        </div>
        <div>
          <h3 className="font-extrabold">{frage.titel}</h3>
          <p className="text-sm">{frage.frage}</p>
          <p className="text-xs text-muted">{frage.strahlen.map(id => STRAHLEN.find(s => s.id === id)!.name).join(" und ")}. In der Luft: {luft}.</p>
        </div>
        <div data-lexi="schicken" role="group" aria-label="Deine Vermutung" className="flex flex-wrap gap-2">
          {frage.antworten.map(a => (
            <button key={a.id} type="button" aria-pressed={wahl === a.id} disabled={prueft || richtig} onClick={() => antworte(a.id)}
              className={wahl === a.id ? "btn-primary" : "btn-secondary"}>
              {a.name}
            </button>
          ))}
        </div>
        <p role="status" className={`text-sm font-extrabold ${richtig ? "text-ok" : fertig ? "text-bad" : "text-muted"}`}>
          {prueft ? "Die Probe läuft …" : richtig ? "Richtig!" : fertig ? "Noch nicht. Versuch es noch einmal." : "Vermute zuerst. Dann fliegen 20 Teilchen."}
        </p>
        {fertig && !richtig && <p className="text-xs text-muted">20 Teilchen sind eine kleine Probe. Der Zufall kann täuschen.</p>}
        <Tipp text={fertig && !richtig ? frage.falsch : null} titel="✋ Noch nicht" />
        {(richtig || erklaert) && <p className="rounded-xl border border-ok/40 bg-ok/10 p-3 text-sm">{frage.erklaerung}</p>}
        <div data-lexi="ergebnis" className="flex flex-col gap-2">
          {frage.strahlen.map(s => <Ergebnis key={s} strahl={s} an={frage.an} zaehl={zaehler[s]} rechne={richtig} />)}
          {richtig && <p className="text-xs text-muted">Gezählt sind 20 zufällige Teilchen. Darum weicht das Ergebnis etwas von der Rechnung ab.</p>}
        </div>
        {richtig && nr < FRAGEN.length - 1 && <button type="button" className="btn-primary self-start" onClick={() => gehe(nr + 1)}>Nächste Frage</button>}
      </div>
    </section>
  );
}
