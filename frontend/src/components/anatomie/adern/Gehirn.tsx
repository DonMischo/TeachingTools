"use client";
/** Blatt »Gehirn«: welche Stellen bei einer Tätigkeit arbeiten, die Karte zum Fühlen und Bewegen, und die Verpackung. */
import { useEffect, useRef, useState } from "react";
import { Blatt, Chips, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Fragen } from "@/components/anatomie/Fragen";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import {
  GEWICHT_IM_WASSER, handZuRumpf, HIRN_GRAMM, SITUATIONEN, stoss, STUECKE, TAETIGKEITEN, type Aufgabe, type Blick,
} from "@/lib/anatomie/gehirn/arbeit";
import { mitArealen, zeigeStation } from "@/lib/anatomie/gehirn/bildGehirn";
import { SPIEL, zeichneKopf, zeichneSchichten } from "@/lib/anatomie/gehirn/bildHuellen";
import { markiere, zeichneKreuzung, zeichneRinde, type Stueck } from "@/lib/anatomie/gehirn/bildRinde";
import { FRAGEN } from "@/lib/anatomie/gehirn/fragen";
import { ORGAN_SAMMLUNG } from "@/lib/anatomie/organe/ansichten";
import { name, teil } from "@/lib/anatomie/teile";
import type { PixelBild, TeilImBild } from "@/lib/anatomie/typen";

const STUFEN = [["wer", "1 Wer macht was?"], ["karte", "2 Fühlen und Bewegen"], ["huelle", "3 Gut verpackt"]] as const;
type Stufe = (typeof STUFEN)[number][0];
/** Stellen, die man im Spiel auch über die Liste wählen kann. */
const STELLEN = ["area-broca", "gyrus-praecentralis", "cortex-auditivus", "cerebellum", "gyrus-postcentralis", "lobus-parietalis", "cortex-visualis", "area-wernicke"];
const HUELLEN = ["integumentum-capitis", "calvaria", "dura-mater", "arachnoidea-mater", "liquor-cerebrospinalis", "pia-mater", "cortex-cerebri", "substantia-alba"];
/** Sekunden, die eine Station beim Abspielen stehen bleibt. */
const DAUER = 3;

export default function Gehirn() {
  const { namen } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [stufe, setStufe] = useState<Stufe>("wer");
  const [ansichten, setAnsichten] = useState<Record<Blick | "roh", PixelBild> | null>(null);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const [still] = useState(wenigBewegung);

  const [was, setWas] = useState(TAETIGKEITEN[0].id);
  const [lauf, setLauf] = useState({ schritt: 0, zeit: 0, spielt: false });
  const [spiel, setSpiel] = useState<{ nr: number; fehler: number; sage: string } | null>(null);

  const [aufgabe, setAufgabe] = useState<Aufgabe>("fuehlen");
  const [stueck, setStueck] = useState(4);

  const [wasser, setWasser] = useState(true);
  const [ruck, setRuck] = useState<{ takt: number; laeuft: boolean } | null>(null);

  useEffect(() => {
    let da = true;
    void Promise.all([ORGAN_SAMMLUNG.lade("gehirn-links"), ORGAN_SAMMLUNG.lade("gehirn-mitte")]).then(([l, m]) => {
      if (da) setAnsichten({ roh: l[0].bild, links: mitArealen(l[0].bild, "links"), mitte: mitArealen(m[0].bild, "mitte") });
    });
    return () => { da = false; };
  }, []);

  const { stationen } = TAETIGKEITEN.find(t => t.id === was)!;
  const station = stationen[lauf.schritt];
  const vorher = lauf.schritt > 0 ? stationen[lauf.schritt - 1] : null;
  const verfolgt = useRef(false);
  const geheZu = (schritt: number, spielt: boolean) => {
    const ende = schritt === stationen.length - 1;
    setLauf(l => ({ ...l, schritt, spielt: spielt && !ende }));
    if (!ende || verfolgt.current) return;
    verfolgt.current = true;
    melden.erkundet("Gehirn bei der Arbeit verfolgt", "gehirn");
  };

  const weg = stoss(wasser);
  const seit = useRef(0);
  const ref = useTakt(s => {
    if (stufe === "wer") {
      if (!still) setLauf(l => ({ ...l, zeit: l.zeit + s }));
      if (!lauf.spielt) return;
      seit.current += s;
      if (seit.current < DAUER) return;
      seit.current = 0;
      geheZu(lauf.schritt + 1, true);
    } else {
      setRuck(r => r && (r.takt + 1 < weg.length ? { takt: r.takt + 1, laeuft: true } : { ...r, laeuft: false }));
    }
  }, stufe === "wer" ? !spiel && (!still || lauf.spielt) : stufe === "huelle" && !!ruck?.laeuft);

  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };

  const antworte = (id: string) => {
    if (!spiel || spiel.nr >= SITUATIONEN.length) return;
    const frage = SITUATIONEN[spiel.nr];
    if (id !== frage.teil) {
      setSpiel({ ...spiel, fehler: spiel.fehler + 1, sage: `Das ist eine andere Stelle. ${frage.hinweis}` });
      return;
    }
    const nr = spiel.nr + 1;
    setSpiel({ ...spiel, nr, sage: `Richtig: ${name(teil(id), namen)}.` });
    if (nr < SITUATIONEN.length) return;
    const ok = spiel.fehler <= 1;
    melden.geloest("gehirn", ok, ok ? "Stellen im Gehirn gefunden" : "Stellen im Gehirn gefunden, gern noch einmal versuchen");
  };

  const teileChips = (ids: string[], tippe: (id: string) => void, aktiv?: string) => (
    <div role="group" aria-label="Stellen und Teile" className="flex flex-wrap gap-2">
      {ids.map(id => (
        <button key={id} type="button" aria-pressed={aktiv === id} onClick={() => tippe(id)}
          className={`chip min-h-10 ${aktiv === id ? "chip-on" : ""}`}>{name(teil(id), namen)}</button>
      ))}
    </div>
  );

  const rinde = () => gemerkt(`gehirn-rinde-${aufgabe}`, () => zeichneRinde(aufgabe));
  const lage = ruck ? Math.round(weg[ruck.takt] * SPIEL) / SPIEL : 0;

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={STUFEN} gewaehlt={stufe} setze={s => {
        setStufe(s);
        setGewaehlt(null);
        setRuck(null);
        setLauf(l => ({ ...l, spielt: false }));
      }} />

      {stufe === "wer" && (
        <Blatt bild={!ansichten
          ? <p role="status" className="text-sm text-muted">Bild wird geladen …</p>
          : spiel
            ? <Buehne bild={ansichten.links} name="Gehirn von links, tippe die gefragte Stelle an" onTipp={t => t && antworte(t.teil)} />
            : <Buehne bild={zeigeStation(ansichten[station.blick], station, stationen.slice(0, lauf.schritt), vorher, still ? 1 : 0.5 + 0.5 * Math.sin(lauf.zeit * 3))}
                name={`Gehirn ${station.blick === "links" ? "von links" : "von innen"}, es leuchtet: ${name(teil(station.teil), namen)}`} onTipp={waehle} />
        }>
          {spiel ? (
            <>
              <h3 className="font-black">Welche Stelle ist gefragt?</h3>
              {spiel.nr < SITUATIONEN.length ? (
                <>
                  <p className="text-sm font-bold">{spiel.nr + 1} von {SITUATIONEN.length}: {SITUATIONEN[spiel.nr].text}</p>
                  <p className="text-xs text-muted">Tippe die Stelle im Bild an oder wähle sie hier.</p>
                  {teileChips(STELLEN, antworte)}
                </>
              ) : <p className="text-sm font-bold">Alle Stellen gefunden. Fehlversuche: {spiel.fehler}.</p>}
              <p role="status" className="text-sm">{spiel.sage}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary min-h-10" onClick={() => setSpiel({ nr: 0, fehler: 0, sage: "" })}>Neu anfangen</button>
                <button type="button" className="btn-secondary min-h-10" onClick={() => setSpiel(null)}>Zurück zu den Tätigkeiten</button>
              </div>
            </>
          ) : (
            <>
              <Chips wahl={TAETIGKEITEN.map(t => [t.id, t.name] as const)} gewaehlt={was} setze={id => {
                setWas(id);
                setLauf({ schritt: 0, zeit: 0, spielt: false });
                setGewaehlt(null);
              }} />
              <div role="status" className="text-sm">
                <p className="font-bold">Station {lauf.schritt + 1} von {stationen.length}: {name(teil(station.teil), namen)}{station.innen ? " (liegt innen)" : ""}</p>
                <p>{station.text}</p>
                {vorher && vorher.blick !== station.blick && (
                  <p className="text-muted">Die Ansicht wechselt: Jetzt siehst du das Gehirn {station.blick === "mitte" ? "von innen, in der Mitte geteilt" : "wieder von links"}.</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary min-h-10" disabled={lauf.schritt === 0} onClick={() => geheZu(lauf.schritt - 1, false)}>◀ Zurück</button>
                <button type="button" className="btn-primary min-h-10" disabled={lauf.schritt === stationen.length - 1} onClick={() => geheZu(lauf.schritt + 1, false)}>Weiter ▶</button>
                <button type="button" className="btn-secondary min-h-10" onClick={() => {
                  seit.current = 0;
                  setLauf(l => ({ ...l, spielt: !l.spielt, schritt: !l.spielt && l.schritt === stationen.length - 1 ? 0 : l.schritt }));
                }}>{lauf.spielt ? "⏸ Anhalten" : "⏵ Abspielen"}</button>
              </div>
              <button type="button" className="btn-primary min-h-10" onClick={() => { setSpiel({ nr: 0, fehler: 0, sage: "" }); setGewaehlt(null); }}>Spiel: Welche Stelle ist gefragt?</button>
              <p className="text-xs text-muted">Vereinfacht: Fast immer arbeitet das ganze Gehirn zusammen, gezeigt sind nur die Stellen, die am meisten gebraucht werden. Dass wir nur 10 % nutzen, stimmt nicht. Die Farben der Lappen dienen nur zur Unterscheidung.</p>
            </>
          )}
        </Blatt>
      )}

      {stufe === "karte" && (
        <Blatt bild={
          <Buehne bild={markiere(rinde(), stueck)} name={`Schnitt durch die linke Hirnhälfte, hervorgehoben: ${STUECKE[stueck].name}`} onTipp={t => {
            const k = (t as Stueck | null)?.abschnitt;
            if (k !== undefined) setStueck(k);
            waehle(t);
          }} />
        }>
          <Chips wahl={[["fuehlen", "Fühlen"], ["bewegen", "Bewegen"]] as const} gewaehlt={aufgabe} setze={a => { setAufgabe(a); setGewaehlt(null); }} />
          <Chips wahl={STUECKE.map((s, k) => [String(k), s.name] as const)} gewaehlt={String(stueck)} setze={k => {
            setStueck(Number(k));
            angesehen(aufgabe === "fuehlen" ? "gyrus-postcentralis" : "gyrus-praecentralis");
          }} />
          <div className="flex items-center gap-3">
            <div className="w-28 shrink-0"><Leinwand bild={gemerkt(`gehirn-kreuz-${stueck}`, () => zeichneKreuzung(stueck))} name={`Skizze: Die Bahn kreuzt von der linken Hirnhälfte zur rechten Körperseite, ${STUECKE[stueck].name}`} maxStufe={2} /></div>
            <p role="status" className="text-sm"><strong>{STUECKE[stueck].name}:</strong> Das gelbe Stück der <strong>linken</strong> Rinde gehört vor allem zur <strong>rechten</strong> Körperseite. Die Bahnen wechseln unterwegs die Seite, für Bewegungen zum größten Teil im verlängerten Mark.</p>
          </div>
          <p className="text-sm">Wo viele Fühler sitzen oder sehr genau bewegt wird, braucht es viel Rinde. Darum zählt nicht, wie groß ein Körperteil ist.</p>
          <div className="text-sm">
            <p className="font-bold">Hand, Finger und Daumen haben ungefähr {Math.round(handZuRumpf(aufgabe))}-mal so viel Rinde wie der ganze Rumpf.</p>
            {([["Hand bis Daumen", handZuRumpf(aufgabe)], ["Rumpf", 1]] as const).map(([wer, mal]) => (
              <div key={wer} className="flex items-center gap-2">
                <span className="w-32 shrink-0">{wer}</span>
                <span className="h-4 rounded-sm bg-accent" style={{ width: `${(mal / handZuRumpf(aufgabe)) * 55}%` }} />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted">Vereinfacht: Von hinten gesehen, die Mittelspalte liegt rechts. Die Grenzen sind fließend, die Anteile nur ungefähr. Bei Stirn, Zunge und Rachen helfen beide Hälften mit.</p>
        </Blatt>
      )}

      {stufe === "huelle" && (
        <Blatt bild={<>
          <Buehne bild={gemerkt("gehirn-huellen", zeichneSchichten)} name="Schnitt durch Kopfhaut, Schädeldach, Hirnhäute und Rinde" onTipp={waehle} />
          {ansichten
            ? <Buehne bild={gemerkt(`gehirn-kopf-${wasser}-${lage}`, () => zeichneKopf(ansichten.roh, wasser, lage))} maxStufe={2}
                name={`Kopf im Schnitt, das Gehirn ${wasser ? "schwimmt im Hirnwasser" : "liegt ohne Hirnwasser am Knochen auf"}`} onTipp={waehle} />
            : <p role="status" className="text-sm text-muted">Bild wird geladen …</p>}
        </>}>
          {teileChips(HUELLEN, id => waehle({ teil: id }), gewaehlt?.teil)}
          <p className="text-sm">Haut, Knochen und drei Hirnhäute liegen um das Gehirn. Dazwischen ist Hirnwasser: etwa 150 ml, und jeden Tag werden etwa 500 ml neu gebildet.</p>
          <Chips wahl={[["ja", "mit Hirnwasser"], ["nein", "ohne Hirnwasser"]] as const} gewaehlt={wasser ? "ja" : "nein"} setze={w => { setWasser(w === "ja"); setRuck(null); }} />
          <button type="button" className="btn-primary min-h-10" onClick={() => {
            // Ohne Bewegung gleich die weiteste Auslenkung zeigen.
            const weit = weg.reduce((m, x, i) => (Math.abs(x) > Math.abs(weg[m]) ? i : m), 0);
            setRuck(still ? { takt: weit, laeuft: false } : { takt: 0, laeuft: true });
          }}>Stoß</button>
          <p role="status" className="text-sm font-bold">
            {!ruck ? "Drücke »Stoß« und sieh auf das untere Bild." : wasser ? "Mit Hirnwasser bewegt sich das Gehirn nur wenig und langsam." : "Ohne Hirnwasser stößt das Gehirn an den Knochen."}
          </p>
          <div className="text-sm">
            <p className="font-bold">So schwer drückt das Gehirn auf den Schädelboden</p>
            {([["ohne Hirnwasser", HIRN_GRAMM, `${HIRN_GRAMM} g`], ["im Hirnwasser", GEWICHT_IM_WASSER, "etwa 50 g"]] as const).map(([wann, gramm, text]) => (
              <div key={wann}>
                <span>{wann}: {text}</span>
                <div className="h-4 rounded-sm bg-info" style={{ width: `${(gramm / HIRN_GRAMM) * 100}%` }} />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted">Vereinfachtes Modell: Die Schichten sind nicht maßstäblich, der Spalt um das Gehirn und die Bewegung sind vergrößert. »Ohne Hirnwasser« gibt es so nicht, es dient nur zum Vergleich.</p>
        </Blatt>
      )}

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      <section aria-label="Das Gehirn in Zahlen" className="card p-4 flex flex-col gap-1 text-sm">
        <h3 className="font-black text-base">Das Gehirn in Zahlen</h3>
        <p>Es wiegt rund {zahl(1.3)} bis {zahl(HIRN_GRAMM / 1000)} kg und hat rund 86 Milliarden Nervenzellen.</p>
        <p>Es macht etwa 2 % der Körpermasse aus, braucht aber rund 20 % der Energie.</p>
      </section>

      <Fragen id="gehirn-fragen" thema="zum Gehirn" fragen={FRAGEN} />
    </div>
  );
}
