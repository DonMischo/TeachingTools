"use client";
/**
 * Spiel »Wo bin ich?«: ein Klimadiagramm ohne Namen. Drei Fragen grenzen den Globus ein, dann wird getippt.
 * Regeln und Punkte: lib/klima/raten.ts. Die Karte dazu (Klimatyp und Meeresnähe je Feld) kommt aus raster.ts.
 */
import { useEffect, useMemo, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { ortText, type Ort } from "@/lib/karten/gradnetz";
import { KLIMA_TYPEN } from "@/lib/karten/koeppen";
import { MONATE } from "@/lib/klima/diagramm";
import { ladeRaster, type Raster } from "@/lib/klima/raster";
import { begruendung, FRAGEN, JE_FRAGE, maske, richtig, RUNDEN, werte, ziehe, type FrageId, type Wertung } from "@/lib/klima/raten";
import type { BlattProps } from "@/lib/klima/sitzung";
import { artikel, STATIONEN_QUELLE, type Station } from "@/lib/klima/stationen";
import { Globus, type Marke } from "./Globus";
import { Klimadiagramm } from "./Klimadiagramm";

type Gegeben = { frage: FrageId; antwort: string; ok: boolean };
const klimaName = (id: string | null) => KLIMA_TYPEN.find(k => k.id === id)?.name.replace(/^\w+ – /, "") ?? "Meer";
const sterne = (p: number) => (p >= 80 ? 3 : p >= 60 ? 2 : p >= 35 ? 1 : 0);

export default function Raten({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [raster, setRaster] = useState<Raster | null>(null), [fehler, setFehler] = useState(false), [versuch, setVersuch] = useState(0);
  const [orte, setOrte] = useState<Station[] | null>(null), [runde, setRunde] = useState(0), [punkte, setPunkte] = useState<number[]>([]);
  const [gegeben, setGegeben] = useState<Gegeben[]>([]), [tipp, setTipp] = useState<Ort | null>(null), [wertung, setWertung] = useState<Wertung | null>(null);
  const [monat, setMonat] = useState<number | null>(null), [hilfe, setHilfe] = useState(false);

  useEffect(() => {
    let da = true;
    ladeRaster().then(r => { if (da) setRaster(r); }, () => { if (da) setFehler(true); });
    return () => { da = false; };
  }, [versuch]);

  const ort = orte?.[runde] ?? null, offen = ort ? FRAGEN[gegeben.length] ?? null : null, fertig = !!orte && runde >= orte.length;
  const eng = useMemo(() => (raster && ort && gegeben.length ? maske(raster, ort, gegeben.map(g => g.frage)) : null), [raster, ort, gegeben]);
  const gesamt = punkte.length ? Math.round(punkte.reduce((a, b) => a + b, 0) / punkte.length) : 0;

  const starte = () => { setOrte(ziehe(Math.random)); setRunde(0); setPunkte([]); setGegeben([]); setTipp(null); setWertung(null); };
  const antworte = (antwort: string) => {
    if (!ort || !offen) return;
    setHilfe(false);
    setGegeben([...gegeben, { frage: offen.id, antwort, ok: antwort === richtig(ort, offen.id) }]);
  };
  const setze = (o: Ort) => { if (ort && !offen && !wertung) setTipp(o); };
  const abgeben = () => {
    if (!ort || !tipp || !raster) return;
    const w = werte(ort, tipp, raster, gegeben.filter(g => g.ok).length);
    setWertung(w); setPunkte([...punkte, w.gesamt]);
  };
  const weiter = () => {
    const n = runde + 1;
    setRunde(n); setGegeben([]); setTipp(null); setWertung(null); setMonat(null);
    if (n < orte!.length) return;
    melden.gespielt("raten", gesamt, `${gesamt} von 100 im Mittel über ${orte!.length} Orte`);
    aendere(f => ({ ...f, raten: Math.max(f.raten, gesamt) }));
  };

  if (!orte || fertig) return (
    <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
      <Globus drehen className="h-[min(62vh,34rem)] min-h-72" label="Die Erde dreht sich." />
      <section className="card flex flex-col items-start gap-3 p-5">
        {fertig ? <>
          <h2 className="text-xl font-black">{gesamt} von 100 Punkten <span className="text-warn" aria-label={`${sterne(gesamt)} von 3 Sternen`}>{"★".repeat(sterne(gesamt))}{"☆".repeat(3 - sterne(gesamt))}</span></h2>
          <ul className="w-full divide-y divide-line text-sm">
            {orte!.map((s, i) => <li key={s.id} className="flex justify-between gap-3 py-1.5"><span><strong>{s.name}</strong>, {s.land}</span><span className="font-bold tabular-nums">{punkte[i]}</span></li>)}
          </ul>
        </> : <>
          <h2 className="text-xl font-black">Du wachst auf und weißt nicht, wo du bist.</h2>
          <p>In deiner Tasche steckt nur ein Klimadiagramm. Lies es: Drei Fragen grenzen den Globus ein. Dann tippst du auf die Stelle, an der du sein könntest.</p>
          <ul className="list-disc pl-5 text-sm">
            <li>Jede richtige Antwort: {JE_FRAGE} Punkte</li><li>Dein Tipp liegt im gleichen Klima: 40 Punkte, auch wenn die Stadt eine andere ist</li><li>Nah dran: bis zu 30 Punkte</li>
          </ul>
        </>}
        {fehler ? <p className="font-bold text-bad" role="alert">Die Klimakarte lädt nicht. <button type="button" className="btn-secondary ml-2" onClick={() => { setFehler(false); setVersuch(versuch + 1); }}>Noch einmal versuchen</button></p>
          : <button type="button" className="btn-primary" disabled={!raster} onClick={starte} data-lexi="los">{!raster ? "Die Karte lädt …" : fertig ? "Noch einmal, neue Orte" : `Los, ${RUNDEN} Orte`}</button>}
        {fortschritt.raten > 0 && <p className="text-sm text-muted">Dein bestes Ergebnis: {fortschritt.raten} von 100</p>}
      </section>
    </div>
  );

  const s = ort!, letzte = gegeben[gegeben.length - 1];
  const marken: Marke[] = [
    ...(tipp ? [{ ...tipp, id: "tipp", zeichen: "📍", name: wertung ? "Dein Tipp" : "Dein Tipp, noch nicht abgegeben", farbe: "#fbbf24" }] : []),
    ...(wertung ? [{ breite: s.breite, laenge: s.laenge, id: "ziel", zeichen: "★", name: s.name, farbe: "#34d399", mitName: true }] : []),
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
      <div className="flex min-w-0 flex-col gap-2">
        <Globus className="h-[19rem] sm:h-[26rem] lg:h-[min(74vh,42rem)] min-h-80" label="Globus. Dunkel ist, was nicht mehr in Frage kommt." maske={eng} land={raster?.typ ?? null} marken={marken} onOrt={setze}
          bogen={wertung && tipp ? [tipp, s] : null} blick={wertung ? s : null}>
          <p className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-sm font-bold text-white">Ort {runde + 1} von {orte.length}</p>
          {!offen && !wertung && (
            <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-center gap-2" data-lexi="tippen">
              <span className="rounded-full bg-black/70 px-3 py-1.5 text-sm font-bold text-white">{tipp ? ortText(tipp) : "Dreh den Globus und tippe auf eine Stelle."}</span>
              {tipp && <button type="button" className="btn-primary" onClick={abgeben}>Hier bin ich!</button>}
            </div>
          )}
        </Globus>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <section className="card p-3" data-lexi="diagramm">
          <Klimadiagramm werte={s} titel={wertung ? `${s.name}, ${s.land}` : "Wo ist das?"} monat={monat} onMonat={setMonat} trocken={!!wertung || gegeben.some(g => g.frage === "klima")} className="max-h-[19rem]" />
          <p className="min-h-5 text-center text-sm text-muted">{monat === null ? "Fahre über einen Monat, um die Werte zu lesen." : `${MONATE[monat]}: ${z(s.t[monat], 1)} °C, ${z(s.p[monat], 1)} mm`}</p>
        </section>
        {letzte && !wertung && (
          <p className={`rounded-xl border border-line bg-surface px-3 py-2 text-sm ${letzte.ok ? "text-ok" : "text-bad"}`} role="status">
            <strong>{letzte.ok ? `Richtig, ${JE_FRAGE} Punkte.` : "Nein."}</strong> <span className="text-fg">{begruendung(s, letzte.frage)}</span>
          </p>
        )}
        {offen && (
          <section className="card flex flex-col gap-2 p-3" data-lexi="fragen">
            <h2 className="font-black">{gegeben.length + 1}. {offen.text}</h2>
            <div className="grid gap-1.5">{offen.antworten.map(a => <button key={a.id} type="button" className="rounded-lg border border-line bg-surface px-3 py-1.5 text-left text-sm font-bold hover:border-accent" onClick={() => antworte(a.id)}>{a.text}</button>)}</div>
            {hilfe ? <Tipp text={offen.hilfe} titel="💡 Darauf achten" /> : <button type="button" className="self-start text-sm font-bold text-muted underline" onClick={() => setHilfe(true)}>💡 Worauf soll ich achten?</button>}
          </section>
        )}
        {!offen && !wertung && <p className="card p-3 text-sm">Hell ist, was noch in Frage kommt. Es kann mehrere passende Gegenden geben: Welche Seite eines Kontinents passt zu deinem Regen?</p>}
        {wertung && (
          <section className="card flex flex-col gap-2 p-3" role="status">
            <h2 className="text-lg font-black">{wertung.gesamt} Punkte. Es ist {s.name}, {s.land}.</h2>
            <ul className="text-sm">
              <li>Fragen: <strong>{wertung.punkteFragen}</strong></li>
              <li>Klima an deinem Tipp: <strong>{wertung.punkteKlima}</strong> ({wertung.klima === "meer" ? "das ist mitten im Meer" : `${wertung.klima === "gleich" ? "dasselbe" : wertung.klima === "aehnlich" ? "ähnlich" : "anders"}: ${klimaName(wertung.typDort)}`})</li>
              <li>Entfernung: <strong>{wertung.punkteOrt}</strong> ({z(Math.round(wertung.km / 10) * 10, 0)} km)</li>
            </ul>
            <p className="text-sm">{s.warum}</p>
            <p className="text-sm text-muted">Dort wächst: {s.vegetation}. Höhe: {z(s.hoehe, 0)} m. <a className="underline" href={artikel(s)} target="_blank" rel="noreferrer">Werte: Wikipedia</a>, {STATIONEN_QUELLE.lizenz}</p>
            <button type="button" className="btn-primary self-start" onClick={weiter}>{runde + 1 < orte.length ? "Nächster Ort" : "Auswertung"}</button>
          </section>
        )}
      </div>
    </div>
  );
}
